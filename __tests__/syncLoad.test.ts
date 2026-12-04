// Rete del team (mappa 6, L1): prove di carico con N telefoni finti. Ogni telefono ha il motore VERO, la copia VERA e
// il punto d'incontro VERO (`Hub`, con il controllo delle modifiche arrivate), cifratura compresa; la rete è in memoria
// (nessun servizio vero). Misura: buste per modifica, tempo di calcolo per modifica arrivata (su questo computer, non
// sul telefono), che tutti finiscano uguali.
// Di solito girano 10 e 25 telefoni; con LOAD=1 anche 50 e 100 (più lente):
//   LOAD=1 npx jest@29.7.0 --config jest.config.js __tests__/syncLoad
import { randomBytes } from 'crypto';
import { newKeyPair } from '../utils/chat/crypto';
import type { AnyEnvelope } from '../utils/chat/types';
import { isBinEnvelope } from '../utils/chat/wire';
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
  /** caratteri mandati da ogni telefono (per vedere se uno solo porta tutto) */
  bytesBy = new Map<number, number>();
  /** caratteri delle buste chiuse che passano sulla rete (circa i byte sul filo) */
  bytes = 0;
  /** foto per telefono (uri → base64), per la prova dei MB */
  files: Map<string, string>[] = [];
  byLane: Record<number, number> = {};
  /** chi raggiunge chi: null = tutti sullo stesso Wi-Fi */
  reach: ((a: number, b: number) => boolean) | null = null;

  async add(n: number, products: Record<string, unknown>[]): Promise<void> {
    for (let i = 0; i < n; i += 1) {
      const kp = newKeyPair(random);
      const hub = new Hub();
      const files = new Map<string, string>();
      this.files.push(files);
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
        send: (peer: string, env: AnyEnvelope, lane: Lane) => {
          const to = this.byId.get(peer)!;
          if (!this.ok(phone, to)) return false;
          this.sent += 1;
          // sul filo: cornice binaria (4/12: 5 + 2 + 32 + 24 byte di testa e il cifrato) o riga JSON (internet, app di prima)
          const size = isBinEnvelope(env) ? 63 + env.c.length : JSON.stringify(env).length;
          this.bytes += size;
          this.bytesBy.set(phone.i, (this.bytesBy.get(phone.i) ?? 0) + size);
          this.byLane[lane] = (this.byLane[lane] ?? 0) + 1;
          this.queue.push(() => to.engine.receive(env, 'lan'));
          return true;
        },
        chatNetOk: () => true,
        files: {
          read: async (uri) => files.get(uri) ?? null,
          write: async (uri, b64) => { files.set(uri, b64); return true; },
        },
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

  /** Come `flush`, ma lascia girare anche i lavori che aspettano (l'invio di una foto si ferma ogni 8 pezzi). */
  async settle(): Promise<void> {
    for (let i = 0; i < 10_000; i += 1) {
      await new Promise((r) => setTimeout(r, 0));
      if (!this.queue.length) { await new Promise((r) => setTimeout(r, 0)); if (!this.queue.length) return; }
      this.flush();
    }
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
const loadNotes: string[] = [];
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
      ...rows.map((r) => `${r.phones} | ${r.products} | ${r.joinMs} | ${r.joinMsgs} | ${r.edits} | ${r.msgsPerEdit} | ${r.msPerEdit} | ${r.msPerArrival}/${r.arrivalP95} | ${r.renderPerArrival} | ${r.same}`), ...loadNotes].join('\n'));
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

  it('15 telefoni in magazzino: tutti modificano insieme, 1.500 modifiche', async () => {
    const r = await scenario(15, 500, 100);
    expect(r.same).toBe(true);
    expect(r.msgsPerEdit).toBeLessThanOrEqual(2 * 14 + 1);
  });

  it('15 telefoni, un collega importa 3.000 prodotti (qualche MB): arrivano a tutti', async () => {
    const shop = new Shop();
    await shop.add(15, catalog(20));
    shop.tick();
    shop.tick();
    shop.sent = 0;
    shop.bytes = 0;
    const big = Array.from({ length: 3000 }, (_, i) => ({
      id: `imp${i}`, name: `Pelliccia importata ${i}`, sku: `IMP-2026-${i}`, stock: 1, images: [] as string[],
      description: `Visone lavorato a mano, taglia ${i % 6}, colore ${i % 9}. `.repeat(12),
    }));
    const raw = JSON.stringify(big).length;
    const t = performance.now();
    const p0 = shop.phones[0];
    p0.lists.products = [...(p0.lists.products as unknown[]), ...big];
    p0.hub.update('products', p0.lists.products, true);
    shop.flush();
    const ms = performance.now() - t;
    for (const p of shop.phones) expect((p.lists.products as unknown[]).length).toBe(3020);
    loadNotes.push(`importazione: ${(raw / 1e6).toFixed(2)} MB di prodotti, ${shop.sent} buste, ${(shop.bytes / 1e6).toFixed(1)} MB sulla rete (14 colleghi), ${Math.round(ms)} ms di calcolo in tutto (cifratura, copia, elenchi di 15 telefoni)`);
  });

  it('10 foto WebP da 300 KB (una galleria) passano dal telefono 0 agli altri 14 sul Wi-Fi', async () => {
    // in app le foto diventano WebP al massimo 1920×1080, qualità 0,75 (`src/services/mediaCompressor.ts`): 150-400 KB
    const shop = new Shop();
    await shop.add(15, catalog(5));
    shop.tick();
    shop.tick();
    const uris = Array.from({ length: 10 }, (_, i) => `file:///data/user/0/app/files/foto/pelliccia-${i}.webp`);
    const photos = uris.map(() => Buffer.from(randomBytes(300_000)).toString('base64'));
    uris.forEach((u, i) => shop.files[0].set(u, photos[i]));
    shop.sent = 0;
    shop.bytes = 0;
    shop.bytesBy.clear();
    const t = performance.now();
    // come nell'app: chi riceve il prodotto chiede la foto prima a chi gliel'ha mandato (il telefono 0)
    for (const p of shop.phones.slice(1)) for (const u of uris) p.engine.wantFile(u, shop.phones[0].id);
    await shop.settle();
    const ms = performance.now() - t;
    for (const f of shop.files.slice(1)) uris.forEach((u, i) => expect(f.get(u)).toBe(photos[i]));
    const mb = (3_000_000 / 1e6).toFixed(1);
    const top = Math.max(...shop.bytesBy.values());
    const from0 = shop.bytesBy.get(0) ?? 0;
    loadNotes.push(`foto: 10 WebP da 300 KB (${mb} MB) a 14 colleghi, ${shop.sent} buste (${Math.round(shop.sent / 14)} per collega), ${(shop.bytes / 1e6).toFixed(1)} MB sulla rete (${(shop.bytes / 14e6).toFixed(1)} per collega), dal telefono 0 ${(from0 / 1e6).toFixed(1)} MB, il più carico ${(top / 1e6).toFixed(1)} MB, ${Math.round(ms)} ms di calcolo in tutto (${Math.round(ms / 14)} ms per collega)`);
    // 3/12: una sola base64 (prima 75,6 MB) e chi ha la foto la passa (prima il telefono 0 mandava tutto); 4/12: cornici
    // binarie sul Wi-Fi, niente base64 (4,0 → 3,0 MB per collega)
    expect(shop.bytes / 14e6).toBeLessThan(3.3);
    expect(from0).toBeLessThan(shop.bytes / 3);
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
