// Ticket 59: copie del backup sul telefono, come file nella cartella privata dell'app (`backup/`), fuori da AsyncStorage
// (su Android AsyncStorage ha 6 MB in tutto, condivisi con l'inventario). Si tengono le ultime COPIES_KEPT.
// Si perdono se l'app viene disinstallata: per questo c'è anche Google Drive e il file da scaricare.
// Qui anche il ripristino «in attesa»: il file scelto si mette da parte e si applica alla riapertura dell'app,
// prima che i dati vengano caricati (`App.tsx`). Sul web: `backupCopies.web.ts`.
import * as ExpoFS from 'expo-file-system/legacy';
import { backupDateFromName } from './fullBackup';

export const COPIES_KEPT = 5;
const FS = ExpoFS as any;
const dir = () => `${FS.documentDirectory}backup/`;
const PENDING = 'pending-restore.json';

export interface LocalCopy { name: string; at: number; size?: number }

async function ensureDir() {
  const info = await FS.getInfoAsync(dir());
  if (!info.exists) await FS.makeDirectoryAsync(dir(), { intermediates: true });
}

export async function listLocalCopies(): Promise<LocalCopy[]> {
  try {
    await ensureDir();
    const names: string[] = await FS.readDirectoryAsync(dir());
    const copies: LocalCopy[] = [];
    for (const name of names) {
      const date = backupDateFromName(name);
      if (!date) continue;
      let size: number | undefined;
      try { size = (await FS.getInfoAsync(dir() + name, { size: true })).size; } catch { /* senza dimensione */ }
      copies.push({ name, at: date.getTime(), size });
    }
    return copies.sort((a, b) => b.at - a.at);
  } catch { return []; }
}

export async function saveLocalCopy(name: string, text: string): Promise<void> {
  await ensureDir();
  await FS.writeAsStringAsync(dir() + name, text, { encoding: FS.EncodingType?.UTF8 ?? 'utf8' });
  const all = await listLocalCopies();
  for (const old of all.slice(COPIES_KEPT)) await FS.deleteAsync(dir() + old.name, { idempotent: true }).catch(() => undefined);
}

export async function readLocalCopy(name: string): Promise<string> {
  return FS.readAsStringAsync(dir() + name, { encoding: FS.EncodingType?.UTF8 ?? 'utf8' });
}

export async function stagePendingRestore(text: string): Promise<void> {
  await ensureDir();
  await FS.writeAsStringAsync(dir() + PENDING, text, { encoding: FS.EncodingType?.UTF8 ?? 'utf8' });
}

export async function readPendingRestore(): Promise<string | null> {
  try {
    const info = await FS.getInfoAsync(dir() + PENDING);
    if (!info.exists) return null;
    return await FS.readAsStringAsync(dir() + PENDING, { encoding: FS.EncodingType?.UTF8 ?? 'utf8' });
  } catch { return null; }
}

export async function clearPendingRestore(): Promise<void> {
  await FS.deleteAsync(dir() + PENDING, { idempotent: true }).catch(() => undefined);
}

/** Su Android si salva in un file e si apre «Condividi» (Drive, Files, mail…). */
export async function downloadText(name: string, text: string): Promise<string> {
  const uri = `${FS.cacheDirectory ?? FS.documentDirectory}${name}`;
  await FS.writeAsStringAsync(uri, text, { encoding: FS.EncodingType?.UTF8 ?? 'utf8' });
  return uri;
}
