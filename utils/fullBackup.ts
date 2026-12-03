// Ticket 59 (3/12): backup completo dello spazio di lavoro in un file JSON con un numero di versione.
// Scelta dell'utente: «l'intero setup dell'applicazione», anche le funzioni future. Per questo il file prende TUTTE le
// chiavi della memoria dell'app (AsyncStorage; sul web la memoria del browser) tranne quelle di questo elenco:
// - segreti di accesso: chiave segreta della chat, sessione di Supabase, qualunque chiave con token/secret/password;
// - la rete del team (`sync:`): la copia interna è legata al telefono (numero delle modifiche): rimetterne una vecchia
//   farebbe ignorare ai colleghi le modifiche nuove di questo telefono;
// - i conti dei backup stessi (`backup:`, `driveBackup:`), l'account attivo (`auth:`), la cartella delle foto di questo
//   telefono (`photoCloud:`), la bozza dell'import e l'ultima sincronizzazione del vecchio database;
// - le chiavi degli altri spazi di lavoro (un segmento `local` o un UUID diverso dallo spazio di adesso).
// Una funzione nuova che salva una chiave sua entra nel backup da sola.
// Nel file lo spazio è scritto `{spazio}`: il backup si ripristina anche in uno spazio con un altro nome.
// Qui solo funzioni pure (provate in `__tests__/fullBackup.test.ts`); la memoria e i file stanno in `backupService.ts`.

export const BACKUP_FORMAT = 'syncro-flow-backup';
export const BACKUP_VERSION = 1;
export const SPACE_TOKEN = '{spazio}';

export interface BackupFile {
  format: typeof BACKUP_FORMAT;
  version: number;
  createdAt: string;
  /** perché è stato fatto: «A mano», «Automatico», «Prima del ripristino» */
  reason: string;
  /** spazio di lavoro da cui viene (solo per mostrarlo) */
  space: string;
  platform: string;
  /** chiave (con `{spazio}`) → testo salvato, così com'era */
  keys: Record<string, string>;
}

const DENY_PREFIXES = [
  'sync:', 'backup:', 'driveBackup:', 'auth:', 'photoCloud:', 'sb-', 'supabase.',
  '@syncroflow_last_pulled_at', 'furinventory_import_draft', 'syncroflow_chat_identity',
];
const SECRET = /token|secret|password|passwd|private[-_]?key/i;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const isSpaceLike = (segment: string) => segment === 'local' || UUID.test(segment);

/** La chiave va nel backup (e un ripristino la può scrivere o togliere). */
export function isBackupKey(key: string, space: string): boolean {
  if (!key) return false;
  if (DENY_PREFIXES.some((p) => key.startsWith(p))) return false;
  if (SECRET.test(key)) return false;
  const segments = key.split(':');
  // di un altro spazio: ha un segmento che sembra uno spazio e nessuno è quello di adesso
  if (segments.some(isSpaceLike) && !segments.includes(space)) return false;
  return true;
}

export const toPortable = (key: string, space: string) => key.split(':').map((s) => (s === space ? SPACE_TOKEN : s)).join(':');
export const fromPortable = (key: string, space: string) => key.split(':').map((s) => (s === SPACE_TOKEN ? space : s)).join(':');

/** Segreti dentro i valori: i codici d'invito al team (con quelli si entra nel team) non vanno nel file. */
const CHAT_META = /^chat:v2:.+:meta$/;
function withoutSecrets(key: string, value: string): string {
  if (!CHAT_META.test(key)) return value;
  try {
    const meta = JSON.parse(value);
    if (meta && typeof meta === 'object' && Array.isArray(meta.invites) && meta.invites.length) return JSON.stringify({ ...meta, invites: [] });
  } catch { /* lasciato com'è */ }
  return value;
}

export function buildBackup(
  entries: readonly (readonly [string, string | null])[], space: string,
  meta: { reason: string; platform: string; now?: Date },
): BackupFile {
  const keys: Record<string, string> = {};
  for (const [key, value] of entries) {
    if (value == null || !isBackupKey(key, space)) continue;
    keys[toPortable(key, space)] = withoutSecrets(key, value);
  }
  return {
    format: BACKUP_FORMAT, version: BACKUP_VERSION, createdAt: (meta.now ?? new Date()).toISOString(),
    reason: meta.reason, space, platform: meta.platform, keys,
  };
}

export class BackupError extends Error {}

/** Legge e controlla un file di backup; errore chiaro se non lo è o se viene da una versione più nuova dell'app. */
export function parseBackup(text: string): BackupFile {
  let data: any;
  try { data = JSON.parse(text.replace(/^\uFEFF/, '')); } catch { throw new BackupError('Il file non è un backup di Syncro Flow (non è un JSON leggibile).'); }
  if (!data || typeof data !== 'object' || data.format !== BACKUP_FORMAT) throw new BackupError('Il file non è un backup di Syncro Flow.');
  if (!Number.isInteger(data.version) || data.version < 1) throw new BackupError('Il backup non ha un numero di versione valido.');
  if (data.version > BACKUP_VERSION) throw new BackupError(`Il backup viene da una versione più nuova dell'app (formato ${data.version}): aggiorna Syncro Flow e riprova.`);
  if (!data.keys || typeof data.keys !== 'object' || Array.isArray(data.keys)) throw new BackupError('Il backup non contiene dati.');
  for (const [key, value] of Object.entries(data.keys)) {
    if (typeof value !== 'string') throw new BackupError(`Il backup è rovinato (valore non valido per «${key}»).`);
  }
  return {
    format: BACKUP_FORMAT, version: data.version, createdAt: String(data.createdAt ?? ''), reason: String(data.reason ?? ''),
    space: String(data.space ?? ''), platform: String(data.platform ?? ''), keys: data.keys,
  };
}

const CHAT = /^chat:v2:([^:]+):([^:]+):/;

/**
 * Che cosa scrivere e che cosa togliere per tornare esattamente al backup in questo spazio.
 * - Si scrivono tutte le chiavi del file (con lo spazio di adesso al posto di `{spazio}`).
 * - Si tolgono le chiavi del backup di adesso che nel file non ci sono (un prodotto, un campo, un'impostazione aggiunti
 *   dopo il backup), tranne la chat di un'identità che nel file non c'è: la chat è legata alla chiave segreta del
 *   telefono, che non viaggia; un backup di un altro telefono non cancella la chat di questo.
 * - Le chiavi escluse dal backup (segreti, rete del team, altri spazi) non si toccano mai.
 */
export function restorePlan(backup: BackupFile, currentKeys: readonly string[], space: string): { set: [string, string][]; remove: string[] } {
  const set = Object.entries(backup.keys)
    .map(([key, value]) => [fromPortable(key, space), value] as [string, string])
    .filter(([key]) => isBackupKey(key, space));
  const incoming = new Set(set.map(([key]) => key));
  const chatIds = new Set(set.map(([key]) => CHAT.exec(key)?.[2]).filter(Boolean));
  const remove = currentKeys.filter((key) => {
    if (!isBackupKey(key, space) || incoming.has(key)) return false;
    const chat = CHAT.exec(key);
    if (chat && !chatIds.has(chat[2])) return false;
    return true;
  });
  return { set, remove };
}

export interface BackupSummary { products: number; timeline: number; chatMessages: number; fields: number; automations: number; locations: number; shelves: number; keys: number }

const listLength = (text: string | undefined) => {
  if (!text) return 0;
  try { const v = JSON.parse(text); return Array.isArray(v) ? v.length : 0; } catch { return 0; }
};

/** Quanti prodotti, eventi, messaggi… ci sono nel file (per l'elenco e la conferma). */
export function summarize(backup: Pick<BackupFile, 'keys'>): BackupSummary {
  const k = backup.keys;
  const at = (key: string) => k[key];
  let chatMessages = 0;
  for (const [key, value] of Object.entries(k)) if (/^chat:v2:[^:]+:[^:]+:m:/.test(key)) chatMessages += listLength(value);
  return {
    products: listLength(at(`inventory:v1:${SPACE_TOKEN}:products`)),
    timeline: listLength(at(`inventory:v1:${SPACE_TOKEN}:timeline`)),
    chatMessages,
    fields: listLength(at(`furinventory_custom_fields:${SPACE_TOKEN}`)),
    automations: listLength(at(`@furinventory_custom_automations:${SPACE_TOKEN}`)),
    locations: listLength(at(`furinventory_locations:${SPACE_TOKEN}`)),
    shelves: listLength(at(`furinventory_shelves:${SPACE_TOKEN}`)),
    keys: Object.keys(k).length,
  };
}

export function summaryText(s: BackupSummary): string {
  const parts = [`${s.products} prodotti`, `${s.timeline} eventi in Cronologia`];
  if (s.chatMessages) parts.push(`${s.chatMessages} messaggi di chat`);
  if (s.fields) parts.push(`${s.fields} campi`);
  if (s.automations) parts.push(`${s.automations} automazioni`);
  return parts.join(', ');
}

// ---------------------------------------------------------------------------------------------------------------------
// Ogni quanto (scelta dell'utente: giorno, settimana, mese o solo a mano). Senza codice nativo l'app non lavora da
// chiusa: il controllo si fa all'apertura e quando l'app torna in primo piano (decisione da rivedere, 3/12).
// I giorni sono quelli del calendario del telefono: «ogni giorno» vuol dire una volta per data, non ogni 24 ore
// (aperta alle 9:05 ieri e alle 9:00 oggi, il backup di oggi si fa lo stesso).
// ---------------------------------------------------------------------------------------------------------------------
export type BackupEvery = 'day' | 'week' | 'month' | 'manual';
export const BACKUP_EVERY: readonly BackupEvery[] = ['day', 'week', 'month', 'manual'];
export const EVERY_LABEL: Record<BackupEvery, string> = { day: 'Ogni giorno', week: 'Ogni settimana', month: 'Ogni mese', manual: 'Solo a mano' };

/** Quando tocca il prossimo backup automatico (ms), o null con «solo a mano». Mai fatto: subito. */
export function nextBackupAt(lastIso: string | null | undefined, every: BackupEvery): number | null {
  if (every === 'manual') return null;
  const last = lastIso ? new Date(lastIso) : null;
  if (!last || !Number.isFinite(last.getTime())) return 0;
  const y = last.getFullYear(); const m = last.getMonth(); const d = last.getDate();
  if (every === 'day') return new Date(y, m, d + 1).getTime();
  if (every === 'week') return new Date(y, m, d + 7).getTime();
  // mese: stesso giorno del mese dopo; il 31 gennaio diventa l'ultimo di febbraio
  const lastDayNext = new Date(y, m + 2, 0).getDate();
  return new Date(y, m + 1, Math.min(d, lastDayNext)).getTime();
}

export function backupDue(lastIso: string | null | undefined, every: BackupEvery, now = Date.now()): boolean {
  const next = nextBackupAt(lastIso, every);
  return next !== null && now >= next;
}

const pad = (n: number) => String(n).padStart(2, '0');
/** `syncroflow-backup_2026-12-03_14-05-09.json` (ora del telefono). */
export function backupFileName(at: Date): string {
  return `syncroflow-backup_${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}_${pad(at.getHours())}-${pad(at.getMinutes())}-${pad(at.getSeconds())}.json`;
}

/** Data dal nome del file (null se il nome non è dei nostri). */
export function backupDateFromName(name: string): Date | null {
  const m = /syncroflow-backup_(\d{4})-(\d{2})-(\d{2})_(\d{2})-(\d{2})-(\d{2})/.exec(name);
  if (!m) return null;
  return new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]);
}
