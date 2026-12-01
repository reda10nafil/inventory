// Archivio della chat su questo telefono (ticket 37, CHAT2): UNO solo, al posto dei due di prima (`chat_messages` in
// AsyncStorage e la tabella `chat_messages` di WatermelonDB, che restano dove sono e non si leggono né si scrivono più).
// - Chiavi nuove, per spazio di lavoro e per identità: `chat:v2:{spazio}:{id}:meta` (contatti, conversazioni, fila
//   d'uscita, inviti) e `chat:v2:{spazio}:{id}:m:{conversazione}` (i messaggi di una conversazione, al più 1000).
//   Un'identità nuova non legge né tocca l'archivio di un'altra.
// - Si scrive solo ciò che è cambiato, a piccoli pezzi (mai un unico blocco che cresce): la memoria di AsyncStorage
//   su Android è condivisa con l'inventario (6 MB in tutto se non si alza il limite).
// - Lettura fallita o testo rovinato: `failed`, e chi chiama NON deve scrivere sopra.
// Lo storage arriva da fuori (`KeyValue`): AsyncStorage nell'app, una mappa nei test.
import type { ChatSnapshot, ChatState, Message } from './types';

export interface KeyValue {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

const prefix = (space: string, id: string) => `chat:v2:${space || 'local'}:${id.slice(0, 16)}`;
export const metaKey = (space: string, id: string) => `${prefix(space, id)}:meta`;
export const convKey = (space: string, id: string, conv: string) => `${prefix(space, id)}:m:${conv}`;

export interface Loaded { snapshot: ChatSnapshot | null; failed: boolean }

export async function loadSnapshot(store: KeyValue, space: string, id: string): Promise<Loaded> {
  let state: ChatState;
  try {
    const raw = await store.getItem(metaKey(space, id));
    if (!raw) return { snapshot: null, failed: false };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || parsed.v !== 1 || parsed.me?.id !== id || typeof parsed.convs !== 'object') return { snapshot: null, failed: true };
    state = parsed;
  } catch { return { snapshot: null, failed: true }; }
  const messages: Record<string, Message[]> = {};
  try {
    for (const conv of Object.keys(state.convs)) {
      const raw = await store.getItem(convKey(space, id, conv));
      const list = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(list)) return { snapshot: null, failed: true };
      messages[conv] = list;
    }
  } catch { return { snapshot: null, failed: true }; }
  return { snapshot: { state, messages }, failed: false };
}

export interface Saver {
  /** segna ciò che è cambiato; la scrittura parte poco dopo */
  mark(what: { meta: boolean; convs: string[] }): void;
  /** scrive subito (app in secondo piano) */
  flush(): Promise<void>;
}

/**
 * Scritture in fila, una alla volta, solo dei pezzi cambiati. `onError(true)` se una scrittura fallisce (memoria
 * piena), `onError(false)` quando tornano a riuscire; ciò che non è stato scritto resta segnato e si riprova.
 */
export function createSaver(
  store: KeyValue, space: string, id: string, get: () => ChatSnapshot, onError: (failing: boolean) => void, delayMs = 250,
): Saver {
  let meta = false;
  const convs = new Set<string>();
  let timer: ReturnType<typeof setTimeout> | null = null;
  let running: Promise<void> = Promise.resolve();
  let failing = false;

  const write = async () => {
    const snap = get();
    const jobs: [string, string, () => void][] = [];
    for (const conv of [...convs]) {
      jobs.push([convKey(space, id, conv), JSON.stringify(snap.messages[conv] ?? []), () => convs.delete(conv)]);
    }
    if (meta) jobs.push([metaKey(space, id), JSON.stringify(snap.state), () => { meta = false; }]);
    // prima i messaggi, poi l'elenco: un elenco che parla di una conversazione trova sempre i suoi messaggi
    meta = false;
    convs.clear();
    let failed = false;
    for (const [key, value, done] of jobs) {
      try { await store.setItem(key, value); done(); } catch { failed = true; if (key.endsWith(':meta')) meta = true; else convs.add(key.slice(key.indexOf(':m:') + 3)); }
    }
    if (failed !== failing) { failing = failed; onError(failed); }
  };

  const run = () => {
    if (timer) { clearTimeout(timer); timer = null; }
    running = running.then(write, write);
    return running;
  };

  return {
    mark(what) {
      if (what.meta) meta = true;
      for (const c of what.convs) convs.add(c);
      if (!timer && (meta || convs.size)) timer = setTimeout(() => { timer = null; void run(); }, delayMs);
    },
    flush: () => (meta || convs.size || timer ? run() : running),
  };
}
