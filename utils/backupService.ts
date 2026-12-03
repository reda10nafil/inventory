// Ticket 59 (3/12): backup completo (vedi `fullBackup.ts`), copie sul telefono, Google Drive, intervallo e ripristino.
// - Un backup: tutte le chiavi dello spazio in un JSON → copia sul telefono (sempre) e su Google Drive (se questo
//   telefono ha fatto «Accedi con Google»; cartella «Syncro Flow», come il CSV di prima).
// - Automatico: all'apertura dell'app e al ritorno in primo piano, se è passato l'intervallo scelto (`AutoBackup`).
// - Ripristino: il file si controlla, si salva una copia di com'è adesso («Prima del ripristino»), si mette da parte e
//   l'app riparte (sul web la pagina si ricarica); alla partenza, PRIMA che i dati vengano caricati, le chiavi del file
//   prendono il posto di quelle di adesso (`applyPendingRestore`, da `App.tsx`). Così nessun contesto aperto riscrive
//   sopra i dati ripristinati.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import {
  BackupError, SPACE_TOKEN, backupDue, backupFileName, buildBackup, parseBackup, restorePlan, summarize,
  type BackupEvery, type BackupFile, type BackupSummary,
} from './fullBackup';
import * as Copies from './backupCopies';
import { googleAccessToken } from './googleAccount';
import { downloadDriveText, ensureOrganizationDriveFolder, listDriveFiles, uploadDriveFile, type DriveFileInfo } from '../backend-auth/google/driveApi';
import { restartApp } from './appRestart';
import { restoredProductsKey } from '../src/services/sync/hub';

const SETTINGS_KEY = 'backup:v1:settings';
const RESTORED_KEY = 'backup:v1:restored';
const lastKey = (space: string) => `backup:v1:last:${space}`;
export const DEFAULT_EVERY: BackupEvery = 'day';

export interface LastBackup {
  at: string;
  name: string;
  reason: string;
  summary: BackupSummary;
  /** 'ok', 'no-account' (nessun accesso Google su questo telefono) o il messaggio d'errore */
  drive: string;
}

export interface RestoredInfo {
  at: string;
  /** data del backup ripristinato */
  from?: string;
  summary?: BackupSummary;
  written?: number;
  removed?: number;
  error?: string;
}

const readJson = async <T,>(key: string): Promise<T | null> => {
  try { const raw = await AsyncStorage.getItem(key); return raw ? JSON.parse(raw) as T : null; } catch { return null; }
};

export async function getBackupEvery(): Promise<BackupEvery> {
  const s = await readJson<{ every?: BackupEvery }>(SETTINGS_KEY);
  return s?.every === 'day' || s?.every === 'week' || s?.every === 'month' || s?.every === 'manual' ? s.every : DEFAULT_EVERY;
}

export async function setBackupEvery(every: BackupEvery): Promise<void> {
  await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify({ every }));
}

export const getLastBackup = (space: string) => readJson<LastBackup>(lastKey(space));
export const getRestoredInfo = () => readJson<RestoredInfo>(RESTORED_KEY);

/** Tutte le chiavi da mettere nel backup, lette una alla volta (su Android una lettura multipla di testi grandi può fallire). */
export async function collectBackup(space: string, reason: string): Promise<{ file: BackupFile; text: string }> {
  const keys = await AsyncStorage.getAllKeys();
  const entries: [string, string | null][] = [];
  for (const key of keys) entries.push([key, await AsyncStorage.getItem(key)]);
  const file = buildBackup(entries, space, { reason, platform: Platform.OS });
  return { file, text: JSON.stringify(file) };
}

let running: Promise<LastBackup> | null = null;

/** Un backup adesso: copia sul telefono e, con l'accesso Google, su Drive. Uno alla volta. */
export function runBackup(space: string, reason: string, opts: { drive?: boolean } = {}): Promise<LastBackup> {
  if (running) return running;
  running = (async () => {
    const { file, text } = await collectBackup(space, reason);
    const name = backupFileName(new Date(file.createdAt));
    try { await Copies.saveLocalCopy(name, text); } catch (e) {
      throw new BackupError(`La copia sul telefono non si è potuta salvare (memoria piena?): ${e instanceof Error ? e.message : String(e)}`);
    }
    let drive = 'no-account';
    if (opts.drive !== false) {
      const token = await googleAccessToken().catch(() => null);
      if (token) {
        try {
          const folderId = await ensureOrganizationDriveFolder(token, space);
          await uploadDriveFile(token, folderId, name, new Blob([text], { type: 'application/json' }), 'application/json');
          drive = 'ok';
        } catch (e) { drive = e instanceof Error ? e.message : String(e); }
      }
    }
    const info: LastBackup = { at: file.createdAt, name, reason, summary: summarize(file), drive };
    // l'orario dell'ultimo backup conta solo per quelli completi: la copia «Prima del ripristino» non sposta il programma
    if (reason !== 'Prima del ripristino') await AsyncStorage.setItem(lastKey(space), JSON.stringify(info)).catch(() => undefined);
    return info;
  })();
  const done = running;
  done.finally(() => { if (running === done) running = null; }).catch(() => undefined);
  return done;
}

/** Il backup automatico, se è il momento (intervallo scelto). null: non toccava. */
export async function runAutoBackupIfDue(space: string, now = Date.now()): Promise<LastBackup | null> {
  const every = await getBackupEvery();
  const last = await getLastBackup(space);
  if (!backupDue(last?.at, every, now)) return null;
  return runBackup(space, 'Automatico');
}

/** I backup su Drive (null: nessun accesso Google su questo telefono). */
export async function listDriveBackups(space: string): Promise<DriveFileInfo[] | null> {
  const token = await googleAccessToken().catch(() => null);
  if (!token) return null;
  const folderId = await ensureOrganizationDriveFolder(token, space);
  return listDriveFiles(token, folderId, 'syncroflow-backup_');
}

export async function readDriveBackup(fileId: string): Promise<string> {
  const token = await googleAccessToken().catch(() => null);
  if (!token) throw new BackupError('Accedi con Google per leggere i backup su Drive.');
  return downloadDriveText(token, fileId);
}

/**
 * Avvia il ripristino: controlla il file, salva com'è adesso (se `safetyCopy`), mette da parte il file e fa ripartire
 * l'app. Errore (senza toccare niente) se il file non va bene o se la copia di adesso non si salva.
 */
export async function startRestore(text: string, space: string, opts: { safetyCopy: boolean }): Promise<void> {
  const backup = parseBackup(text);
  if (opts.safetyCopy) await runBackup(space, 'Prima del ripristino', { drive: false });
  await Copies.stagePendingRestore(JSON.stringify({ v: 1, space, text: JSON.stringify(backup) }));
  restartApp();
}

/**
 * Alla partenza dell'app, prima di caricare i dati: se c'è un ripristino in attesa, le chiavi del file prendono il
 * posto di quelle di adesso (prima si tolgono quelle in più, così la memoria piccola del browser basta). Il risultato
 * resta in `backup:v1:restored` per la schermata del backup.
 */
export async function applyPendingRestore(): Promise<RestoredInfo | null> {
  const raw = await Copies.readPendingRestore();
  if (!raw) return null;
  let info: RestoredInfo;
  try {
    const env = JSON.parse(raw) as { space?: string; text?: string };
    if (!env.space || !env.text) throw new BackupError('Ripristino in attesa illeggibile.');
    const backup = parseBackup(env.text);
    const plan = restorePlan(backup, await AsyncStorage.getAllKeys(), env.space);
    for (const key of plan.remove) await AsyncStorage.removeItem(key);
    for (const [key, value] of plan.set) await AsyncStorage.setItem(key, value);
    // nel team: i prodotti del backup non devono tornare tra gli «eliminati per sempre» dalla copia della rete
    if (await AsyncStorage.getItem(`sync:v1:${env.space}:meta`)) {
      const products = backup.keys[`inventory:v1:${SPACE_TOKEN}:products`];
      let ids: string[] = [];
      try { ids = (JSON.parse(products ?? '[]') as { id?: unknown }[]).map((p) => p?.id).filter((id): id is string => typeof id === 'string'); } catch { /* nessun prodotto */ }
      await AsyncStorage.setItem(restoredProductsKey(env.space), JSON.stringify(ids));
    }
    info = { at: new Date().toISOString(), from: backup.createdAt, summary: summarize(backup), written: plan.set.length, removed: plan.remove.length };
  } catch (e) {
    info = { at: new Date().toISOString(), error: e instanceof Error ? e.message : String(e) };
  }
  await Copies.clearPendingRestore();
  await AsyncStorage.setItem(RESTORED_KEY, JSON.stringify(info)).catch(() => undefined);
  return info;
}

export { Copies };
