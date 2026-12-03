// Ticket 59, versione web di `backupCopies.ts`: le copie stanno nella memoria del browser (chiavi `backup:v1:copy:*`,
// escluse dal backup stesso), le ultime COPIES_KEPT. Il web serve per le prove: la memoria del browser è piccola.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { backupDateFromName } from './fullBackup';

export const COPIES_KEPT = 3;
const COPY = 'backup:v1:copy:';
const PENDING = 'backup:v1:pending-restore';

export interface LocalCopy { name: string; at: number; size?: number }

export async function listLocalCopies(): Promise<LocalCopy[]> {
  try {
    const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith(COPY));
    const copies: LocalCopy[] = [];
    for (const key of keys) {
      const name = key.slice(COPY.length);
      const date = backupDateFromName(name);
      if (!date) continue;
      const value = await AsyncStorage.getItem(key);
      copies.push({ name, at: date.getTime(), size: value?.length });
    }
    return copies.sort((a, b) => b.at - a.at);
  } catch { return []; }
}

export async function saveLocalCopy(name: string, text: string): Promise<void> {
  // prima si fa posto: la memoria del browser è di pochi MB
  const before = await listLocalCopies();
  for (const old of before.slice(COPIES_KEPT - 1)) await AsyncStorage.removeItem(COPY + old.name).catch(() => undefined);
  await AsyncStorage.setItem(COPY + name, text);
}

export async function readLocalCopy(name: string): Promise<string> {
  const text = await AsyncStorage.getItem(COPY + name);
  if (text == null) throw new Error('La copia non c\'è più.');
  return text;
}

export async function stagePendingRestore(text: string): Promise<void> {
  await AsyncStorage.setItem(PENDING, text);
}

export async function readPendingRestore(): Promise<string | null> {
  try { return await AsyncStorage.getItem(PENDING); } catch { return null; }
}

export async function clearPendingRestore(): Promise<void> {
  await AsyncStorage.removeItem(PENDING).catch(() => undefined);
}

/** Sul web il file si scarica dal browser. */
export async function downloadText(name: string, text: string): Promise<string> {
  const blob = new Blob([text], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return name;
}
