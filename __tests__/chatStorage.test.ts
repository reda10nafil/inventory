// Chat (ticket 37, CHAT2): archivio unico su questo telefono (`utils/chat/storage.ts`).
import { convKey, createSaver, loadSnapshot, metaKey, type KeyValue } from '../utils/chat/storage';
import { emptyState } from '../utils/chat/engine';
import type { ChatSnapshot } from '../utils/chat/types';

class Mem implements KeyValue {
  data = new Map<string, string>();
  fail = false;
  writes: string[] = [];
  async getItem(k: string) { if (this.fail) throw new Error('rotto'); return this.data.get(k) ?? null; }
  async setItem(k: string, v: string) { if (this.fail) throw new Error('pieno'); this.writes.push(k); this.data.set(k, v); }
}

const ID = 'A'.repeat(43);
const snap = (): ChatSnapshot => {
  const state = emptyState(ID, 'Anna');
  state.convs.c1 = { id: 'c1', kind: 'direct', name: '', members: [], rev: 0, createdAt: 1, unread: 0 };
  return { state, messages: { c1: [{ id: 'm1', conv: 'c1', from: ID, kind: 'text', text: 'ciao', at: 1, arrivedAt: 1 }] } };
};
const wait = (ms = 5) => new Promise((r) => setTimeout(r, ms));

describe('archivio della chat', () => {
  it('chiavi nuove per spazio e identità, separate dalle vecchie `chat_messages`', () => {
    expect(metaKey('local', ID)).toBe('chat:v2:local:AAAAAAAAAAAAAAAA:meta');
    expect(convKey('org-1', ID, 'c1')).toBe('chat:v2:org-1:AAAAAAAAAAAAAAAA:m:c1');
    expect(metaKey('', ID)).toBe(metaKey('local', ID));
  });

  it('prima volta: niente da leggere, nessun errore', async () => {
    expect(await loadSnapshot(new Mem(), 'local', ID)).toEqual({ snapshot: null, failed: false });
  });

  it('scrive solo i pezzi cambiati e li rilegge uguali', async () => {
    const store = new Mem();
    const s = snap();
    const saver = createSaver(store, 'local', ID, () => s, () => {}, 1);
    saver.mark({ meta: true, convs: ['c1'] });
    await wait();
    await saver.flush();
    expect(store.writes).toEqual([convKey('local', ID, 'c1'), metaKey('local', ID)]);
    const back = await loadSnapshot(store, 'local', ID);
    expect(back.failed).toBe(false);
    expect(back.snapshot).toEqual(s);
    store.writes = [];
    saver.mark({ meta: false, convs: ['c1'] });
    await saver.flush();
    expect(store.writes).toEqual([convKey('local', ID, 'c1')]);
  });

  it('lettura rotta o di un’altra identità: `failed`, per non scriverci sopra', async () => {
    const store = new Mem();
    store.data.set(metaKey('local', ID), '{rotto');
    expect((await loadSnapshot(store, 'local', ID)).failed).toBe(true);
    store.data.set(metaKey('local', ID), JSON.stringify(emptyState('B'.repeat(43))));
    expect((await loadSnapshot(store, 'local', ID)).failed).toBe(true);
    store.fail = true;
    expect((await loadSnapshot(store, 'local', ID)).failed).toBe(true);
  });

  it('memoria piena: lo dice, tiene segnato e riprova; poi lo dice di nuovo quando torna a funzionare', async () => {
    const store = new Mem();
    const s = snap();
    const errors: boolean[] = [];
    const saver = createSaver(store, 'local', ID, () => s, (f) => errors.push(f), 1);
    store.fail = true;
    saver.mark({ meta: true, convs: ['c1'] });
    await saver.flush();
    expect(errors).toEqual([true]);
    store.fail = false;
    await saver.flush();
    expect(errors).toEqual([true, false]);
    expect((await loadSnapshot(store, 'local', ID)).snapshot).toEqual(s);
  });
});
