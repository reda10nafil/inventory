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
  it('ordine: controllo, schede, chat, recupero, foto, anche se arrivano al contrario', () => {
    const q = new LaneQueue<string>(() => 0);
    for (let i = 0; i < 5; i += 1) q.push(5, `foto${i}`);
    q.push(4, 'recupero');
    q.push(3, 'ciao');
    q.push(2, 'scheda');
    q.push(0, 'have');
    expect(q.shift()).toEqual({ lane: 0, item: 'have', waited: 0 });
    expect(q.shift()).toEqual({ lane: 2, item: 'scheda', waited: 0 });
    expect(q.shift()).toEqual({ lane: 3, item: 'ciao', waited: 0 });
    expect(q.shift()?.item).toBe('recupero');
    expect(q.shift()?.lane).toBe(5);
    expect(q.size()).toBe(4);
  });

  it('sotto un carico continuo di schede la chat aspetta al massimo 300 ms; le foto aspettano', () => {
    let now = 0;
    const q = new LaneQueue<string>(() => now);
    q.push(3, 'ciao');
    q.push(5, 'foto');
    for (let i = 0; i < 100; i += 1) q.push(2, `scheda${i}`);
    const order: string[] = [];
    for (let i = 0; i < 50; i += 1) { now += 10; order.push(q.shift()!.item); }
    // a 300 ms la chat passa davanti alle schede rimaste; la foto no
    expect(order.indexOf('ciao')).toBe(29);
    expect(order).not.toContain('foto');
  });

  it('tempo reale (chiamate): passa subito ma un pezzo in ritardo si butta', () => {
    let now = 0;
    const q = new LaneQueue<string>(() => now);
    q.push(1, 'voce-vecchia');
    now = 500;
    q.push(1, 'voce');
    q.push(2, 'scheda');
    expect(q.shift()?.item).toBe('voce');
    expect(q.dropped).toBe(1);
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
function contexts(hub: Hub, init: Record<string, unknown>, deferred = false) {
  const values: Record<string, unknown> = {};
  const queued: (() => void)[] = [];
  for (const name of Object.keys(SPECS)) {
    values[name] = init[name] ?? (SPECS[name].shape === 'doc' ? {} : []);
    hub.register(name, (fn) => {
      const run = () => { values[name] = fn(values[name]); hub.update(name, values[name], true); };
      if (deferred) queued.push(run); else run();
    });
  }
  for (const name of Object.keys(SPECS)) hub.update(name, values[name], true);
  return {
    values,
    edit(name: string, value: unknown) { values[name] = value; hub.update(name, value, true); },
    /** come React: le modifiche col setter arrivano al render dopo */
    render() { while (queued.length) queued.shift()!(); },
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
    jest.advanceTimersByTime(11_000); // più tardi l'utente svuota l'elenco
    ctx.edit('products', []);
    expect(await hub.restore(key, ['products'])).toBe(true);
    expect(ctx.values.products).toEqual([{ id: 'a', name: 'A' }]);
    // il ripristino è una modifica nuova: parte verso i colleghi
    expect(sent.length).toBeGreaterThan(before);
    expect(hub.status().backups[0].why).toBe('Prima del ripristino');
  });

  it('una modifica fatta qui parte subito (prima del ridisegno) e il render dopo non la rimanda', async () => {
    const hub = new Hub();
    await hub.load(new MemStore(), 'local', 'nodoPoco001', () => 1_764_662_400_000);
    // prima che l'elenco sia pronto non parte niente
    hub.now('products', [{ id: 'x', name: 'X' }]);
    const ctx = contexts(hub, { products: [{ id: 'a', name: 'A' }] });
    const { engine, sent } = fakeEngine();
    hub.attach(engine);
    await hub.choose('porta');
    const before = sent.length;
    hub.now('products', [{ id: 'a', name: 'A cambiato' }]);
    expect(sent.slice(before)).toHaveLength(1);
    expect(sent[sent.length - 1]).toMatchObject({ r: 'a', f: { name: 'A cambiato' } });
    // il render dopo porta lo stesso elenco (oggetti nuovi): niente riparte
    ctx.edit('products', [{ id: 'a', name: 'A cambiato' }]);
    expect(sent.slice(before)).toHaveLength(1);
    expect(sent.some((o) => o.r === 'x')).toBe(false);
  });

  it('un elenco vecchio arrivato dopo una modifica del team non la cancella', async () => {
    const hub = new Hub();
    await hub.load(new MemStore(), 'local', 'nodoPoco001', () => 1_764_662_400_000);
    const ctx = contexts(hub, { products: [{ id: 'a', name: 'A' }] }, true);
    const { engine, sent } = fakeEngine();
    hub.attach(engine);
    await hub.choose('porta');
    hub.patches([{ c: 'products', r: 'b', set: { id: 'b', name: 'B' }, unset: [], del: false, row: { id: 'b', name: 'B' } }]);
    // l'effetto di un render di prima porta l'elenco senza «b», con una modifica fatta qui
    hub.update('products', [{ id: 'a', name: 'A cambiato' }], true);
    expect(sent.some((o) => o.r === 'b' && o.f._del === true)).toBe(false);
    expect(sent.some((o) => o.r === 'a' && o.f.name === 'A cambiato')).toBe(true);
    // e dopo: «b» si vede; un salvataggio partito da un elenco vecchio (senza «b») la rimette invece di cancellarla
    ctx.render();
    expect((ctx.values.products as { id: string }[]).map((p) => p.id).sort()).toEqual(['a', 'b']);
    ctx.edit('products', [{ id: 'a', name: 'A cambiato' }]);
    ctx.render();
    expect((ctx.values.products as { id: string }[]).map((p) => p.id).sort()).toEqual(['a', 'b']);
    expect(sent.some((o) => o.r === 'b' && o.f._del === true)).toBe(false);
  });

  it('ripristino: rimette le righe della copia senza togliere quelle di adesso', async () => {
    const hub = new Hub();
    await hub.load(new MemStore(), 'local', 'nodoPoco001', () => 1_764_662_400_000);
    const ctx = contexts(hub, { products: [{ id: 'mio', name: 'Mio' }], deleted: [] });
    const { engine, sent } = fakeEngine();
    hub.attach(engine);
    await hub.choose('prendi');
    const key = hub.status().backups[0].key;
    hub.patches([{ c: 'products', r: 't1', set: { id: 't1', name: 'Del team' }, unset: [], del: false, row: { id: 't1', name: 'Del team' } }]);
    ctx.edit('deleted', ['mio']);
    expect(await hub.restore(key, ['products', 'timeline', 'deleted'])).toBe(true);
    expect((ctx.values.products as { id: string }[]).map((p) => p.id).sort()).toEqual(['mio', 't1']);
    expect(ctx.values.deleted).toEqual([]);
    expect(sent.some((o) => o.c === 'products' && o.f._del === true)).toBe(false);
  });

  it('senza copia di riserva la prima unione non parte', async () => {
    const hub = new Hub();
    const store = new MemStore();
    await hub.load(store, 'local', 'nodoPoco001', () => 1_764_662_400_000);
    const ctx = contexts(hub, { products: [{ id: 'mio' }] });
    hub.attach(fakeEngine().engine);
    store.setItem = async () => { throw new Error('memoria piena'); };
    expect(await hub.choose('prendi')).toBe(false);
    expect(ctx.values.products).toEqual([{ id: 'mio' }]);
    expect(hub.choice).toBeNull();
  });

  it('dopo un riavvio, righe della copia che mancano nell\'elenco tornano invece di partire come cancellazioni', async () => {
    const store = new MemStore();
    const hub = new Hub();
    await hub.load(store, 'local', 'nodoS250001', () => 1_764_662_400_000);
    contexts(hub, { products: [{ id: 'a' }] });
    hub.attach(fakeEngine().engine);
    await hub.choose('porta');
    hub.patches([{ c: 'products', r: 'b', set: { id: 'b' }, unset: [], del: false, row: { id: 'b' } }]);
    await hub.flush();
    // l'app si chiude prima di salvare l'elenco dei prodotti: al riavvio l'elenco ha solo «a»
    const again = new Hub();
    await again.load(store, 'local', 'nodoS250001', () => 1_764_662_401_000);
    const ctx = contexts(again, { products: [{ id: 'a' }] });
    const { engine, sent } = fakeEngine();
    again.attach(engine);
    expect((ctx.values.products as { id: string }[]).map((p) => p.id).sort()).toEqual(['a', 'b']);
    expect(sent.some((o) => o.f._del === true)).toBe(false);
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

describe('ripristino di un backup completo (ticket 59)', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('i prodotti del backup non tornano tra gli «eliminati per sempre» e tornano anche ai colleghi', async () => {
    const store = new MemStore();
    const hub = new Hub();
    await hub.load(store, 'local', 'nodoS250001', () => 1_764_662_400_000);
    const ctx = contexts(hub, { products: [{ id: 'a' }, { id: 'b' }] });
    hub.attach(fakeEngine().engine);
    await hub.choose('porta');
    // come nell'app: l'elenco torna dal contesto subito dopo l'unione (primo confronto), poi «b» eliminato per sempre
    ctx.edit('products', [{ id: 'a' }, { id: 'b' }]);
    ctx.edit('deleted', []);
    ctx.edit('products', [{ id: 'a' }]);
    ctx.edit('deleted', ['b']);
    await hub.flush();
    // il ripristino (all'avvio, prima della rete) rimette «b» e l'elenco degli eliminati del backup, e lascia il segno
    await store.setItem('sync:v1:local:restored', JSON.stringify(['a', 'b']));
    const again = new Hub();
    await again.load(store, 'local', 'nodoS250001', () => 1_764_662_401_000);
    const after = contexts(again, { products: [{ id: 'a' }, { id: 'b' }], deleted: [] });
    const { engine, sent } = fakeEngine();
    again.attach(engine);
    expect(after.values.deleted).toEqual([]);
    expect((after.values.products as { id: string }[]).map((p) => p.id)).toEqual(['a', 'b']);
    expect(sent.some((o) => o.c === 'products' && o.r === 'b' && o.f._del === false)).toBe(true);
    expect(sent.some((o) => o.c === 'deleted' && o.r === 'b' && o.f._del === true)).toBe(true);
    expect(store.data.has('sync:v1:local:restored')).toBe(false);
  });

  it('senza il segno, la copia rimette gli eliminati (come dopo un riavvio)', async () => {
    const store = new MemStore();
    const hub = new Hub();
    await hub.load(store, 'local', 'nodoS250001', () => 1_764_662_400_000);
    const ctx = contexts(hub, { products: [{ id: 'a' }] });
    hub.attach(fakeEngine().engine);
    await hub.choose('porta');
    ctx.edit('deleted', []);
    ctx.edit('deleted', ['b']);
    await hub.flush();
    const again = new Hub();
    await again.load(store, 'local', 'nodoS250001', () => 1_764_662_401_000);
    const after = contexts(again, { products: [{ id: 'a' }], deleted: [] });
    again.attach(fakeEngine().engine);
    expect(after.values.deleted).toEqual(['b']);
  });
});
