// Rete del team (NET1, mappa 5): elenchi dell'app come righe, modifiche arrivate dentro l'elenco, coda a corsie e punto
// d'incontro (prima unione, copia di riserva, ripristino, salvataggio della copia).
import { SPECS, applyPatches, toRows, DOC_ID } from '../utils/sync/collections';
import { LaneQueue, LANE_CAP } from '../utils/sync/lanes';
import type { Op, Patch } from '../utils/sync/replica';
import { Hub, type KeyValue } from '../src/services/sync/hub';
import type { SyncEngine } from '../utils/sync/engine';

const patch = (r: string, set: Record<string, unknown> = {}, extra: Partial<Patch> = {}): Patch =>
  ({ c: 'x', r, set, unset: [], del: false, ...extra });

describe('elenchi come righe', () => {
  it('list, set e doc', () => {
    expect(toRows('list', [{ id: 'a' }, { nome: 'senza id' }, null, { id: 3 }])).toEqual([{ id: 'a' }, { id: 3 }]);
    expect(toRows('set', ['p1', '', 5, 'p2'])).toEqual([{ id: 'p1' }, { id: 'p2' }]);
    expect(toRows('doc', { prefix: '80' })).toEqual([{ prefix: '80', id: DOC_ID }]);
    expect(toRows('doc', [1])).toEqual([]);
  });

  it('una modifica arrivata cambia solo i suoi campi, quelli fatti qui restano', () => {
    const current = [{ id: 'a', name: 'Visone', note: 'scritta qui adesso' }];
    const next = applyPatches(SPECS.products, current, [patch('a', { name: 'Visone lungo' })]);
    expect(next).toEqual([{ id: 'a', name: 'Visone lungo', note: 'scritta qui adesso' }]);
  });

  it('righe nuove in cima (prodotti) o in fondo (posizioni); campi tolti; righe eliminate', () => {
    const row = { id: 'n', name: 'Nuovo' };
    expect(applyPatches(SPECS.products, [{ id: 'a' }], [patch('n', row, { row })])).toEqual([row, { id: 'a' }]);
    expect(applyPatches(SPECS.locations, [{ id: 'a' }], [patch('n', row, { row })])).toEqual([{ id: 'a' }, row]);
    expect(applyPatches(SPECS.products, [{ id: 'a', x: 1, y: 2 }], [patch('a', {}, { unset: ['y'] })])).toEqual([{ id: 'a', x: 1 }]);
    expect(applyPatches(SPECS.products, [{ id: 'a' }, { id: 'b' }], [patch('a', {}, { del: true })])).toEqual([{ id: 'b' }]);
  });

  it('elenco di testi e oggetto unico', () => {
    expect(applyPatches(SPECS.deleted, ['p1'], [patch('p2', {}, { row: { id: 'p2' } }), patch('p1', {}, { del: true })])).toEqual(['p2']);
    expect(applyPatches(SPECS.gs1, { prefix: '80', domain: 'x' }, [patch(DOC_ID, { prefix: '81' }, { unset: ['domain'] })])).toEqual({ prefix: '81' });
  });
});

describe('coda a corsie', () => {
  it('la chat (corsia 0) passa davanti alle foto anche se arriva dopo', () => {
    const q = new LaneQueue<string>();
    for (let i = 0; i < 5; i += 1) q.push(3, `foto${i}`);
    q.push(2, 'cronologia');
    q.push(0, 'ciao');
    expect(q.shift()).toEqual({ lane: 0, item: 'ciao' });
    expect(q.shift()).toEqual({ lane: 2, item: 'cronologia' });
    expect(q.shift()?.lane).toBe(3);
    expect(q.size()).toBe(4);
  });

  it('una corsia piena lascia perdere le cornici più vecchie', () => {
    const q = new LaneQueue<number>();
    for (let i = 0; i < LANE_CAP[3] + 3; i += 1) q.push(3, i);
    expect(q.size(3)).toBe(LANE_CAP[3]);
    expect(q.shift()?.item).toBe(3);
    expect(q.dropped).toBe(3);
    q.clear();
    expect(q.shift()).toBeUndefined();
  });
});

class MemStore implements KeyValue {
  data = new Map<string, string>();
  async getItem(k: string) { return this.data.get(k) ?? null; }
  async setItem(k: string, v: string) { this.data.set(k, v); }
  async removeItem(k: string) { this.data.delete(k); }
}

function fakeEngine() {
  const sent: Op[] = [];
  const engine = { enabled: false, enable() { this.enabled = true; }, pushLocal(ops: Op[]) { sent.push(...ops); } };
  return { engine: engine as unknown as SyncEngine & { enabled: boolean }, sent };
}

/** Un contesto finto per ogni elenco: tiene il valore e lo rimanda al punto d'incontro come fa `useShared`. */
function contexts(hub: Hub, init: Record<string, unknown>) {
  const values: Record<string, unknown> = {};
  for (const name of Object.keys(SPECS)) {
    values[name] = init[name] ?? (SPECS[name].shape === 'doc' ? {} : []);
    hub.register(name, (fn) => { values[name] = fn(values[name]); hub.update(name, values[name], true); });
  }
  for (const name of Object.keys(SPECS)) hub.update(name, values[name], true);
  return {
    values,
    edit(name: string, value: unknown) { values[name] = value; hub.update(name, value, true); },
  };
}

describe('punto d\'incontro', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('prima della scelta niente parte; «prendi» mette da parte prodotti e Cronologia e tiene le impostazioni', async () => {
    const hub = new Hub();
    const store = new MemStore();
    await hub.load(store, 'local', 'nodoPoco001', () => 1_764_662_400_000);
    const ctx = contexts(hub, {
      products: [{ id: 'p1', name: 'Mio' }],
      timeline: [{ id: 'e1', productId: 'p1' }],
      locations: [{ id: 'magazzino', label: 'Magazzino' }],
    });
    const { engine, sent } = fakeEngine();
    hub.attach(engine);
    expect(await hub.whenReady(10)).toBe(true);
    ctx.edit('products', [{ id: 'p1', name: 'Mio cambiato' }]);
    expect(sent).toHaveLength(0);
    expect(engine.enabled).toBe(false);

    expect(await hub.choose('prendi')).toBe(true);
    expect(engine.enabled).toBe(true);
    expect(ctx.values.products).toEqual([]);
    expect(ctx.values.timeline).toEqual([]);
    expect(ctx.values.locations).toEqual([{ id: 'magazzino', label: 'Magazzino' }]);
    // la copia di riserva ha i prodotti messi da parte
    const [b] = hub.status().backups;
    expect(b.counts.products).toBe(1);
    expect(JSON.parse(store.data.get(b.key)!).colls.products).toEqual([{ id: 'p1', name: 'Mio cambiato' }]);
    expect(store.data.get('sync:v1:local:choice')).toBe('prendi');
    expect(await hub.choose('porta')).toBe(false);

    // dopo la scelta una modifica parte
    ctx.edit('products', [{ id: 'p9', name: 'Nuovo' }]);
    expect(sent.some((o) => o.c === 'products' && o.r === 'p9')).toBe(true);
  });

  it('modifiche arrivate entrano nell\'elenco senza ripartire; ripristino di una copia di riserva', async () => {
    const hub = new Hub();
    const store = new MemStore();
    await hub.load(store, 'local', 'nodoS250001', () => 1_764_662_400_000);
    const ctx = contexts(hub, { products: [{ id: 'a', name: 'A' }] });
    const { engine, sent } = fakeEngine();
    hub.attach(engine);
    await hub.choose('porta');
    expect(ctx.values.products).toEqual([{ id: 'a', name: 'A' }]);
    const before = sent.length;

    hub.patches([{ c: 'products', r: 'b', set: { id: 'b', name: 'B' }, unset: [], del: false, row: { id: 'b', name: 'B' } }]);
    expect(ctx.values.products).toEqual([{ id: 'b', name: 'B' }, { id: 'a', name: 'A' }]);
    expect(hub.status().changesIn).toBe(1);

    const key = hub.status().backups[0].key;
    ctx.edit('products', []);
    expect(await hub.restore(key, ['products'])).toBe(true);
    expect(ctx.values.products).toEqual([{ id: 'a', name: 'A' }]);
    // il ripristino è una modifica nuova: parte verso i colleghi
    expect(sent.length).toBeGreaterThan(before);
    expect(hub.status().backups[0].why).toBe('Prima del ripristino');
  });

  it('la copia si salva e si rilegge: dopo un riavvio niente riparte due volte', async () => {
    const store = new MemStore();
    const hub = new Hub();
    await hub.load(store, 'local', 'nodoS250001', () => 1_764_662_400_000);
    contexts(hub, { products: [{ id: 'a', name: 'A' }], gs1: { prefix: '80' } });
    hub.attach(fakeEngine().engine);
    await hub.choose('porta');
    await hub.flush();
    expect(store.data.has('sync:v1:local:c:products')).toBe(true);

    const again = new Hub();
    await again.load(store, 'local', 'nodoS250001', () => 1_764_662_401_000);
    expect(again.choice).toBe('porta');
    expect(again.replica!.rows('products')).toEqual([{ id: 'a', name: 'A' }]);
    expect(again.replica!.rows('gs1')).toEqual([{ prefix: '80', id: DOC_ID }]);
    contexts(again, { products: [{ id: 'a', name: 'A' }], gs1: { prefix: '80' } });
    const { engine, sent } = fakeEngine();
    again.attach(engine);
    expect(engine.enabled).toBe(true);
    expect(sent).toHaveLength(0);
  });
});
