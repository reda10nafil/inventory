// Rete del team (mappa 6, L1): prove di carico con N telefoni finti. Ogni telefono ha il motore VERO, la copia VERA e
// il punto d'incontro VERO (`Hub`, con il controllo delle modifiche arrivate), cifratura compresa; la rete è in memoria
// (nessun servizio vero). Misura: buste per modifica, tempo di calcolo per modifica arrivata (su questo computer, non
// sul telefono), che tutti finiscano uguali.
// Di solito girano 10 e 25 telefoni; con LOAD=1 anche 50 e 100 (più lente):
//   LOAD=1 npx jest@29.7.0 --config jest.config.js __tests__/syncLoad
import { randomBytes } from 'crypto';
import { newKeyPair } from '../utils/chat/crypto';
import type { Envelope } from '../utils/chat/types';
import { SyncEngine, nodeOf } from '../utils/sync/engine';
import { Hub, type KeyValue } from '../src/services/sync/hub';
import { SPECS, emptyOf } from '../utils/sync/collections';
import { summary } from '../utils/sync/metrics';
import type { Lane } from '../utils/sync/lanes';

const random = (n: number) => new Uint8Array(randomBytes(n));

class Store implements KeyValue {
  m = new Map<string, string>();
  async getItem(k: string) { return this.m.get(k) ?? null; }
  async setItem(k: string, v: string) { this.m.set(k, v); }
  async removeItem(k: string) { this.m.delete(k); }
}

interface Phone { i: number; id: string; hub: Hub; engine: SyncEngine; lists: Record<string, unknown>; dirty: Set<string> }

class Shop {
  phones: Phone[] = [];
  byId = new Map<string, Phone>();
  queue: (() => void)[] = [];
  sent = 0;
  byLane: Record<number, number> = {};
  /** chi raggiunge chi: null = tutti sullo stesso Wi-Fi */
  reach: ((a: number, b: number) => boolean) | null = null;

  async add(n: number, products: Record<string, unknown>[]): Promise<void> {
    for (let i = 0; i < n; i += 1) {
      const kp = newKeyPair(random);
      const hub = new Hub();
      const phone = { i, id: kp.publicKey, hub, lists: {}, dirty: new Set<string>() } as unknown as Phone;
      for (const name of Object.keys(SPECS)) {
        phone.lists[name] = name === 'products' && i === 0 ? products : emptyOf(SPECS[name].shape);
        hub.register(name, (fn) => { phone.lists[name] = fn(phone.lists[name]); phone.dirty.add(name); });
      }
      const replica = await hub.load(new Store(), 'prova', nodeOf(kp.publicKey), Date.now);
      phone.engine = new SyncEngine({
        secretKey: kp.secretKey,
        myId: kp.publicKey,
        now: Date.now,
        random,
        replica,
        members: () => this.phones.filter((p) => p !== phone).map((p) => p.id),
        canWrite: () => true,
        route: (peer) => (this.ok(phone, this.byId.get(peer)!) ? 'lan' : null),
        send: (peer: string, env: Envelope, lane: Lane) => {
          const to = this.byId.get(peer)!;
          if (!this.ok(phone, to)) return false;
          this.sent += 1;
          this.byLane[lane] = (this.byLane[lane] ?? 0) + 1;
          this.queue.push(() => to.engine.receive(env, 'lan'));
          return true;
        },
        chatNetOk: () => true,
        metrics: hub.metrics,
        onPatches: (p, info) => hub.patches(p, info),
      });
      this.phones.push(phone);
      this.byId.set(phone.id, phone);
      hubs.push(hub);
    }
    for (const p of this.phones) for (const name of Object.keys(SPECS)) p.hub.update(name, p.lists[name], true);
    for (const p of this.phones) {
      p.hub.attach(p.engine);
      expect(await p.hub.choose(p.i === 0 ? 'porta' : 'prendi')).toBe(true);
    }
    this.render();
  }

  ok(a: Phone, b: Phone): boolean { return !this.reach || this.reach(a.i, b.i); }

  /** «React»: gli elenchi cambiati tornano al punto d'incontro (come l'effetto di `useShared`). */
  renderMs = 0;
  render(): void {
    const t = performance.now();
    for (const p of this.phones) {
      const names = [...p.dirty];
      p.dirty.clear();
      for (const name of names) p.hub.update(name, p.lists[name], true);
    }
    this.renderMs += performance.now() - t;
  }

  /** Consegna tutto, con un giro di «React» ogni tanto. */
  flush(limit = 50_000_000): number {
    let n = 0;
    while (this.queue.length && n < limit) {
      const batch = this.queue.splice(0, 500);
      for (const job of batch) { job(); n += 1; }
      this.render();
    }
    this.render();
    return n;
  }

  /** Un giro di controllo per tutti (si dicono chi raggiungono). */
  tick(): void { for (const p of this.phones) p.engine.tick(); this.flush(); }

  edit(p: Phone, k: number): void {
    const list = p.lists.products as Record<string, unknown>[];
    const at = k % list.length;
    const next = list.slice();
    next[at] = { ...list[at], note: `nota ${p.i}-${k}` };
    p.lists.products = next;
    // vendita: una voce nuova nella Cronologia insieme
    p.lists.timeline = [{ id: `e-${p.i}-${k}`, productId: list[at].id, type: 'note', at: k }, ...(p.lists.timeline as unknown[])];
    p.hub.update('products', p.lists.products, true);
    p.hub.update('timeline', p.lists.timeline, true);
  }
}

const catalog = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `Prodotto ${i}`, sku: `LOG-2026-${i}`, stock: 1, images: [] as string[] }));

interface Row { phones: number; products: number; joinMs: number; joinMsgs: number; edits: number; msgsPerEdit: number; msPerEdit: number; msPerArrival: number; arrivalP95: number; renderPerArrival: number; same: boolean }
const rows: Row[] = [];
const hubs: Hub[] = [];

async function scenario(phones: number, products: number, editsPerPhone: number): Promise<Row> {
  const shop = new Shop();
  const t0 = Date.now();
  await shop.add(phones, catalog(products));
  shop.tick();
  shop.tick();
  const joinMs = Date.now() - t0;
  const joinMsgs = shop.sent;
  for (const p of shop.phones) expect((p.lists.products as unknown[]).length).toBe(products);

  shop.sent = 0;
  shop.renderMs = 0;
  for (const p of shop.phones) p.hub.metrics.arrivals.length = 0;
  const t1 = Date.now();
  let edits = 0;
  for (let k = 0; k < editsPerPhone; k += 1) {
    for (const p of shop.phones) { shop.edit(p, k); edits += 1; }
    shop.flush();
  }
  const ms = Date.now() - t1;
  const sig = (p: Phone) => JSON.stringify([(p.lists.products as { id: string; note?: string }[]).map((x) => `${x.id}:${x.note ?? ''}`).sort(), (p.lists.timeline as unknown[]).length]);
  const first = sig(shop.phones[0]);
  const same = shop.phones.every((p) => sig(p) === first);
  // calcolo di chi riceve, per busta arrivata: apertura + scrittura nella copia (motore), poi il punto d'incontro
  // (elenco aggiornato, controllo, differenza) misurato a parte
  const arrivals = shop.phones.flatMap((p) => p.hub.metrics.arrivals);
  const s = summary(arrivals.map((a) => (a.open + a.apply) * 100));
  const row: Row = {
    phones, products, joinMs, joinMsgs, edits,
    msgsPerEdit: Math.round((shop.sent / edits) * 10) / 10,
    msPerEdit: Math.round((ms / edits) * 100) / 100,
    msPerArrival: s.p50 / 100, arrivalP95: s.p95 / 100, same,
    renderPerArrival: Math.round((shop.renderMs / Math.max(1, arrivals.length)) * 100) / 100,
  };
  rows.push(row);
  return row;
}

const big = process.env.LOAD === '1';

describe('prove di carico della rete del team (telefoni finti, mappa 6 L1)', () => {
  jest.setTimeout(30 * 60_000);

  afterAll(async () => {
    // tabella per il resoconto
    console.log(['telefoni | prodotti | ingresso ms | buste ingresso | modifiche | buste/modifica | ms calcolo/modifica (tutta la rete) | ms apertura+copia per busta p50/p95 | ms elenco+differenza per busta | uguali',
      ...rows.map((r) => `${r.phones} | ${r.products} | ${r.joinMs} | ${r.joinMsgs} | ${r.edits} | ${r.msgsPerEdit} | ${r.msPerEdit} | ${r.msPerArrival}/${r.arrivalP95} | ${r.renderPerArrival} | ${r.same}`)].join('\n'));
    await Promise.all(hubs.map((h) => h.flush()));
    hubs.length = 0;
  });

  it('3 telefoni, 5.000 prodotti, 300 modifiche (inventario grande)', async () => {
    const r = await scenario(3, 5000, 100);
    expect(r.same).toBe(true);
  });

  it('10 telefoni, 300 prodotti, 1.000 modifiche: tutti uguali, una busta per collega', async () => {
    const r = await scenario(10, 300, 100);
    expect(r.same).toBe(true);
    // una modifica (scheda + Cronologia nella stessa busta? no: due differenze) arriva a 9 colleghi senza giri doppi
    expect(r.msgsPerEdit).toBeLessThanOrEqual(2 * 9 + 1);
  });

  it('25 telefoni, 200 prodotti, 500 modifiche', async () => {
    const r = await scenario(25, 200, 20);
    expect(r.same).toBe(true);
    expect(r.msgsPerEdit).toBeLessThanOrEqual(2 * 24 + 1);
  });

  (big ? it : it.skip)('50 telefoni, 100 prodotti, 500 modifiche', async () => {
    const r = await scenario(50, 100, 10);
    expect(r.same).toBe(true);
  });

  (big ? it : it.skip)('100 telefoni, 50 prodotti, 500 modifiche', async () => {
    const r = await scenario(100, 50, 5);
    expect(r.same).toBe(true);
  });

  it('un negozio con due Wi-Fi e un ponte: chi è dall\'altra parte riceve tutto', async () => {
    const shop = new Shop();
    // 0-4 sul Wi-Fi A, 5-9 sul Wi-Fi B; solo 4 e 5 si vedono (il ponte)
    shop.reach = (a, b) => (a < 5) === (b < 5) || (Math.min(a, b) === 4 && Math.max(a, b) === 5);
    await shop.add(10, catalog(50));
    shop.tick();
    shop.tick();
    for (let k = 0; k < 10; k += 1) { shop.edit(shop.phones[0], k); shop.edit(shop.phones[9], k + 100); shop.flush(); }
    const sig = (p: Phone) => JSON.stringify((p.lists.products as { id: string; note?: string }[]).map((x) => `${x.id}:${x.note ?? ''}`).sort());
    expect(new Set(shop.phones.map(sig)).size).toBe(1);
    expect((shop.phones[9].lists.timeline as unknown[]).length).toBe(20);
  });
});
