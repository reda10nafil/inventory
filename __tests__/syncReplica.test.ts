// Rete del team (NET1, mappa 5): orologio ibrido, copia condivisa con versione per campo, vettori, giacenze dai
// movimenti. Funzioni pure.
import { HlcClock, baseHlc, hlcText, parseHlc } from '../utils/sync/hlc';
import { Replica, cleanRow, type Op } from '../utils/sync/replica';
import { restock } from '../utils/sync/stockMerge';
import { batches, parseSyncPayload, parseOp } from '../utils/sync/wire';
import type { Product, TimelineEvent } from '../types';

const idOf = (r: Record<string, unknown>) => r.id as string;

describe('orologio ibrido', () => {
  it('cresce anche con lo stesso millisecondo e si confronta come testo', () => {
    let t = 1000;
    const c = new HlcClock('nodoA', () => t);
    const a = c.tick();
    const b = c.tick();
    expect(b > a).toBe(true);
    t = 2000;
    expect(c.tick() > b).toBe(true);
    expect(parseHlc(a)).toEqual({ ms: 1000, c: 0, node: 'nodoA' });
  });

  it('dopo aver visto un\'ora più avanti, la mia prossima vince su quella', () => {
    const c = new HlcClock('nodoA', () => 1000);
    const remote = hlcText(5000, 3, 'nodoB');
    c.see(remote);
    expect(c.tick() > remote).toBe(true);
  });

  it('un\'ora assurda (giorni avanti) non sposta l\'orologio', () => {
    const c = new HlcClock('nodoA', () => 1000);
    c.see(hlcText(1000 + 3 * 86_400_000, 0, 'nodoB'));
    expect(parseHlc(c.tick())!.ms).toBe(1000);
  });

  it('le ore di base stanno sotto ogni ora vera', () => {
    expect(baseHlc('nodoZ', 1) < hlcText(1, 0, 'nodoA')).toBe(false);
    expect(baseHlc('nodoZ', 1) < hlcText(1_700_000_000_000, 0, 'nodoA')).toBe(true);
  });
});

describe('copia condivisa', () => {
  let t = 1_764_662_400_000;
  const now = () => t;
  beforeEach(() => { t = 1_764_662_400_000; });

  it('una riga nuova, cambiata e tolta diventa una modifica per volta', () => {
    const a = new Replica('nodoA', now);
    let ops = a.local('products', [{ id: 'p1', sku: 'A', price: 10 }], idOf);
    expect(ops).toHaveLength(1);
    expect(ops[0].f).toEqual({ id: 'p1', sku: 'A', price: 10 });
    t += 1;
    ops = a.local('products', [{ id: 'p1', sku: 'A', price: 12 }], idOf);
    expect(ops[0].f).toEqual({ price: 12 });
    ops = a.local('products', [{ id: 'p1', sku: 'A', price: 12 }], idOf);
    expect(ops).toHaveLength(0);
    t += 1;
    ops = a.local('products', [], idOf);
    expect(ops[0].f).toEqual({ _del: true });
    expect(a.rows('products')).toEqual([]);
    expect(a.state.seq).toBe(3);
    expect(a.vector()).toEqual({ nodoA: 3 });
  });

  it('due persone su campi diversi dello stesso prodotto: restano tutti e due', () => {
    const a = new Replica('nodoA', now);
    const b = new Replica('nodoB', now);
    const [create] = a.local('products', [{ id: 'p1', price: 10, note: '' }], idOf);
    b.apply(create, true);
    b.local('products', b.rows('products'), idOf);
    t += 10;
    const [pa] = a.local('products', [{ id: 'p1', price: 15, note: '' }], idOf);
    const [pb] = b.local('products', [{ id: 'p1', price: 10, note: 'pelliccia lunga' }], idOf);
    a.apply(pb, true);
    b.apply(pa, true);
    expect(a.row('products', 'p1')).toEqual({ id: 'p1', price: 15, note: 'pelliccia lunga' });
    expect(b.row('products', 'p1')).toEqual(a.row('products', 'p1'));
  });

  it('stesso campo: vince l\'ora più alta, in qualunque ordine arrivino', () => {
    const a = new Replica('nodoA', now);
    const b = new Replica('nodoB', now);
    const c = new Replica('nodoC', now);
    const [create] = a.local('p', [{ id: 'x', v: 1 }], idOf);
    b.apply(create, true);
    c.apply(create, true);
    t += 5;
    const [ob] = b.local('p', [{ id: 'x', v: 2 }], idOf);
    t += 5;
    const [oc] = c.local('p', [{ id: 'x', v: 3 }], idOf);
    a.apply(oc, true); a.apply(ob, true);
    b.apply(oc, true);
    c.apply(ob, true);
    for (const r of [a, b, c]) expect(r.row('p', 'x')).toEqual({ id: 'x', v: 3 });
  });

  it('applicare due volte la stessa modifica non cambia niente', () => {
    const a = new Replica('nodoA', now);
    const b = new Replica('nodoB', now);
    const [op] = a.local('p', [{ id: 'x', v: 1 }], idOf);
    expect(b.apply(op, true)).not.toBeNull();
    expect(b.apply(op, true)).toBeNull();
    expect(b.rows('p')).toHaveLength(1);
  });

  it('una riga tolta e poi ricreata torna con i campi nuovi', () => {
    const a = new Replica('nodoA', now);
    a.local('p', [{ id: 'x', v: 1, old: 'si' }], idOf);
    t += 1;
    a.local('p', [], idOf);
    t += 1;
    const [op] = a.local('p', [{ id: 'x', v: 2 }], idOf);
    expect(op.f).toEqual({ id: 'x', v: 2, old: null, _del: false });
    expect(a.rows('p')).toEqual([{ id: 'x', v: 2 }]);
  });

  it('il vettore e il recupero: manda solo quello che manca, poi unisce', () => {
    const a = new Replica('nodoA', now);
    const b = new Replica('nodoB', now);
    a.local('p', [{ id: '1', v: 1 }], idOf);
    t += 1;
    a.local('p', [{ id: '1', v: 2 }, { id: '2', v: 1 }], idOf);
    t += 1;
    a.local('p', [{ id: '1', v: 3 }, { id: '2', v: 1 }], idOf);
    // il campo v della riga 1 è stato scritto 3 volte: si manda solo l'ultimo
    const missing = a.since(b.vector());
    const row1 = missing.filter((o) => o.r === '1').map((o) => o.f);
    expect(row1).toHaveLength(2);
    expect(row1).toEqual(expect.arrayContaining([{ id: '1' }, { v: 3 }]));
    for (const op of missing) b.apply(op, false);
    b.mergeVec(a.vector());
    expect(b.vector()).toEqual({ nodoA: 4 }); // una modifica per riga cambiata
    expect(b.rows('p')).toEqual(a.rows('p'));
    expect(a.since(b.vector())).toEqual([]);
  });

  it('i numeri arrivati in disordine aspettano e poi si attaccano', () => {
    const r = new Replica('nodoB', now);
    r.markSeen('nodoA', 2);
    expect(r.vector()).toEqual({});
    r.markSeen('nodoA', 3);
    r.markSeen('nodoA', 1);
    expect(r.vector()).toEqual({ nodoA: 3 });
    expect(r.has('nodoA', 2)).toBe(true);
  });

  it('prima unione: le righe di base perdono contro ogni modifica vera; tra due basi vince il rango più alto', () => {
    const s25 = new Replica('nodoS', now);
    const poco = new Replica('nodoP', now);
    const [keep] = s25.local('layout', [{ id: '_', mode: 'grande' }], idOf, { rank: 1 });
    const [lose] = poco.local('layout', [{ id: '_', mode: 'piccolo' }], idOf, { rank: 0 });
    s25.apply(lose, true);
    poco.apply(keep, true);
    expect(s25.row('layout', '_')).toEqual({ id: '_', mode: 'grande' });
    expect(poco.row('layout', '_')).toEqual({ id: '_', mode: 'grande' });
    t += 1;
    const [real] = poco.local('layout', [{ id: '_', mode: 'medio' }], idOf);
    s25.apply(real, true);
    expect(s25.row('layout', '_')!.mode).toBe('medio');
  });

  it('salvata e riletta continua coi suoi numeri', () => {
    const a = new Replica('nodoA', now);
    a.local('p', [{ id: '1', v: 1 }], idOf);
    const again = new Replica('nodoA', now, JSON.parse(JSON.stringify(a.state)));
    t += 1;
    const [op] = again.local('p', [{ id: '1', v: 2 }], idOf);
    expect(op.s).toBe(2);
    expect(op.h > a.state.clock).toBe(true);
    expect(again.local('p', [{ id: '1', v: 2 }], idOf)).toEqual([]);
  });

  it('il registro tiene chi ha cambiato cosa', () => {
    const a = new Replica('nodoA', now);
    const b = new Replica('nodoB', now);
    const [op] = a.local('products', [{ id: 'p', price: 1 }], idOf);
    b.apply(op, true);
    expect(b.state.journal[0]).toMatchObject({ id: 'nodoA:1', c: 'products', r: 'p', mine: false });
    expect(b.state.journal[0].f.sort()).toEqual(['id', 'price']);
  });

  it('cleanRow toglie _del e i campi a null', () => {
    expect(cleanRow({ id: 'x', a: null, _del: false, b: 0 })).toEqual({ id: 'x', b: 0 });
  });
});

describe('giacenze dai movimenti (D4)', () => {
  const base: Product = {
    id: 'p1', sku: 'S', name: 'Guanti', location: 'magazzino', status: 'available', stock: { magazzino: 5 },
    images: [], customData: [], createdAt: '', updatedAt: '',
  } as unknown as Product;
  const ev = (id: string, details: TimelineEvent['details']): TimelineEvent =>
    ({ id, productId: 'p1', type: 'stock', timestamp: '2026-12-02T10:00:00Z', details });

  it('due vendite fatte insieme su due telefoni: −2, non −1', () => {
    const timeline = [
      ev('e0', { movement: 'carico', qty: 5, to: 'magazzino', reason: 'iniziale' }),
      ev('e1', { movement: 'scarico', qty: 1, from: 'magazzino', reason: 'vendita' }),
      ev('e2', { movement: 'scarico', qty: 1, from: 'magazzino', reason: 'vendita' }),
    ];
    // ognuno dei due telefoni aveva salvato 4 (la sua vendita sola)
    const out = restock([{ ...base, stock: { magazzino: 4 } }], timeline, new Set(['p1']));
    expect(out.get('p1')!.stock).toEqual({ magazzino: 3 });
  });

  it('lo stesso pezzo venduto due volte resta a 0', () => {
    const timeline = [
      ev('e0', { movement: 'carico', qty: 1, to: 'magazzino' }),
      ev('e1', { movement: 'scarico', qty: 1, from: 'magazzino' }),
      ev('e2', { movement: 'scarico', qty: 1, from: 'magazzino' }),
    ];
    const out = restock([{ ...base, stock: { magazzino: 1 } }], timeline, new Set(['p1']));
    expect(out.get('p1')!.stock).toEqual({ magazzino: 0 });
  });

  it('se torna già, niente da cambiare; i pezzi unici non si toccano', () => {
    const timeline = [ev('e0', { movement: 'carico', qty: 5, to: 'magazzino' })];
    expect(restock([base], timeline, new Set(['p1'])).size).toBe(0);
    expect(restock([{ ...base, stock: undefined }], timeline, new Set(['p1'])).size).toBe(0);
  });
});

describe('formato', () => {
  it('pacchetti sotto il limite e modifiche troppo grandi tenute fuori', () => {
    const op = (n: number): Op => ({ s: n, h: hlcText(n, 0, 'nodoA'), c: 'p', r: String(n), f: { x: 'a'.repeat(n) } });
    const { groups, tooBig } = batches([op(10), op(20), op(5000)], (o) => JSON.stringify(o).length, 200);
    expect(groups).toHaveLength(1);
    expect(tooBig).toBe(1);
  });

  it('una modifica con campi pericolosi o raccolta strana si scarta', () => {
    const h = hlcText(1, 0, 'nodoA');
    expect(parseOp({ s: 1, h, c: 'products', r: 'x', f: { a: 1 } })).not.toBeNull();
    expect(parseOp({ s: 1, h, c: '../x', r: 'x', f: { a: 1 } })).toBeNull();
    expect(parseOp(JSON.parse(`{"s":1,"h":"${h}","c":"p","r":"x","f":{"__proto__":{"a":1}}}`))).toBeNull();
    expect(parseOp({ s: 0, h, c: 'p', r: 'x', f: { a: 1 } })).toBeNull();
    expect(parseOp({ s: 1, h, c: 'p', r: 'x', f: { _del: 'si' } })).toBeNull();
  });

  it('un payload senza mittente o destinatario si scarta', () => {
    expect(parseSyncPayload('{"t":"have","vec":{}}')).toBeNull();
    expect(parseSyncPayload('non json')).toBeNull();
  });
});
