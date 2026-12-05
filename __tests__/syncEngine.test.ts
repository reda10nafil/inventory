// Rete del team (NET1, mappa 5): il motore su una rete finta di tre telefoni. S = titolare in negozio, P = operaio in
// negozio, C = collega fuori. Subito, recupero dopo buste perse, ponte dei dati e della chat, prima unione, permessi.
import { randomBytes } from 'crypto';
import { newKeyPair, open, seal, sharedKey } from '../utils/chat/crypto';
import type { Envelope } from '../utils/chat/types';
import { wireEnvelope } from '../utils/chat/wire';
import { Replica, type Patch } from '../utils/sync/replica';
import { SyncEngine, nodeOf, type Route, type Via } from '../utils/sync/engine';
import { isAppFileUri, type Lane } from '../utils/sync/wire';
import { NetMetrics } from '../utils/sync/metrics';

const random = (n: number) => new Uint8Array(randomBytes(n));
const idOf = (r: Record<string, unknown>) => r.id as string;

interface Phone { name: string; id: string; secret: string; replica: Replica; engine: SyncEngine; patches: Patch[]; chat: { env: Envelope; via: Via }[]; files: Map<string, string>; metrics: NetMetrics }

class Net {
  now = 1_764_662_400_000;
  phones = new Map<string, Phone>();
  routes = new Map<string, Route>();
  queue: (() => void)[] = [];
  /** false: la busta si perde */
  filter: (from: string, to: string, lane: Lane) => boolean = () => true;
  readOnly = new Set<string>();
  chatNet = true;
  lanes: { from: string; to: string; lane: Lane }[] = [];
  /** pezzi della corsia 5 partiti e non ancora consegnati (la «coda» del Wi-Fi per i video), e il massimo visto */
  media = 0;
  mediaMax = 0;

  add(name: string): Phone {
    const kp = newKeyPair(random);
    const replica = new Replica(nodeOf(kp.publicKey), () => this.now);
    const phone = { name, id: kp.publicKey, secret: kp.secretKey, replica, patches: [], chat: [], files: new Map(), metrics: new NetMetrics(() => this.now) } as unknown as Phone;
    phone.engine = new SyncEngine({
      secretKey: kp.secretKey,
      myId: kp.publicKey,
      now: () => this.now,
      random,
      replica,
      members: () => [...this.phones.values()].filter((p) => p !== phone).map((p) => p.id),
      canWrite: (peer) => !this.readOnly.has(this.byId(peer).name),
      route: (peer) => this.route(name, this.byId(peer).name),
      send: (peer, env, lane) => {
        const to = this.byId(peer);
        const via = this.route(name, to.name);
        if (!via) return false;
        this.lanes.push({ from: name, to: to.name, lane });
        // su internet la busta viaggia in JSON (base64); sul Wi-Fi in byte (4/12)
        if (lane === 5) { this.media += 1; this.mediaMax = Math.max(this.mediaMax, this.media); }
        const deliver = () => { if (lane === 5) this.media -= 1; to.engine.receive(via === 'net' ? JSON.parse(JSON.stringify(wireEnvelope(env))) : env, via); };
        if (this.filter(name, to.name, lane)) this.queue.push(deliver); else if (lane === 5) this.media -= 1;
        return true;
      },
      sendVia: (peer, env, lane, via) => {
        const to = this.byId(peer);
        if (this.route(name, to.name) !== via) return false;
        this.lanes.push({ from: name, to: to.name, lane });
        this.queue.push(() => to.engine.receive(via === 'net' ? JSON.parse(JSON.stringify(wireEnvelope(env))) : env, via));
        return true;
      },
      chatNetOk: () => this.chatNet,
      metrics: phone.metrics,
      stats: () => ({ q: [0, 0, 0, 0, 0, 0], w: 0 }),
      onPatches: (p) => { phone.patches.push(...p); },
      onChat: (env, via) => { phone.chat.push({ env, via }); },
      files: {
        read: async (u) => phone.files.get(u) ?? null,
        write: async (u, d) => { phone.files.set(u, d); return true; },
        // video (4/12): a pezzi, sopra la stessa mappa (base64 solo qui nel test)
        stream: {
          openRead: async (u) => {
            const b64 = phone.files.get(u);
            if (b64 === undefined) return null;
            const all = Buffer.from(b64, 'base64');
            let at = 0;
            return { size: all.length, read: (n: number) => { const out = new Uint8Array(all.subarray(at, at + n)); at += out.length; return out; }, close: () => undefined };
          },
          openWrite: async (u) => {
            const parts: Buffer[] = [];
            return {
              write: (b: Uint8Array) => { parts.push(Buffer.from(b)); },
              finish: async () => { phone.files.set(u, Buffer.concat(parts).toString('base64')); return true; },
              abort: () => undefined,
            };
          },
        },
      },
      mediaBacklog: () => this.media,
    });
    this.phones.set(name, phone);
    return phone;
  }

  byId(id: string): Phone { return [...this.phones.values()].find((p) => p.id === id)!; }
  link(a: string, b: string, r: Route): void { this.routes.set([a, b].sort().join('|'), r); }
  route(a: string, b: string): Route { return this.routes.get([a, b].sort().join('|')) ?? null; }
  /** consegna tutto quello che è in viaggio (e quello che ne nasce) */
  flush(): void { for (let i = 0; i < 10_000 && this.queue.length; i += 1) this.queue.shift()!(); }
  edit(name: string, coll: string, rows: Record<string, unknown>[]): void {
    const p = this.phones.get(name)!;
    this.now += 1;
    p.engine.pushLocal(p.replica.local(coll, rows, idOf));
  }
}

function three(): { net: Net; S: Phone; P: Phone; C: Phone } {
  const net = new Net();
  const S = net.add('S');
  const P = net.add('P');
  const C = net.add('C');
  for (const p of [S, P, C]) p.engine.enable();
  net.flush();
  return { net, S, P, C };
}

describe('motore della rete del team', () => {
  it('un prodotto creato su un telefono compare subito sull\'altro (Wi-Fi)', () => {
    const { net, S, P } = three();
    net.link('S', 'P', 'lan');
    net.edit('S', 'products', [{ id: 'p1', name: 'Visone' }]);
    net.flush();
    expect(P.replica.rows('products')).toEqual([{ id: 'p1', name: 'Visone' }]);
    expect(P.patches.map((x) => x.r)).toEqual(['p1']);
  });

  it('ponte dei dati: P sul Wi-Fi con S, S da internet con C, P e C non si vedono', () => {
    const { net, S, P, C } = three();
    net.link('S', 'P', 'lan');
    net.link('S', 'C', 'net');
    net.edit('P', 'products', [{ id: 'p2', name: 'Cappotto' }]);
    net.flush();
    expect(C.replica.rows('products')).toEqual([{ id: 'p2', name: 'Cappotto' }]);
    expect(S.replica.rows('products')).toEqual(C.replica.rows('products'));
    // e indietro: C cambia, arriva a P passando da S
    net.edit('C', 'products', [{ id: 'p2', name: 'Cappotto lungo' }]);
    net.flush();
    expect(P.replica.row('products', 'p2')).toEqual({ id: 'p2', name: 'Cappotto lungo' });
  });

  it('buste perse: il giro di recupero rimette tutto a posto, e i vettori si allineano', () => {
    const { net, S, P } = three();
    net.link('S', 'P', 'lan');
    net.filter = () => false;
    net.edit('S', 'products', [{ id: 'a', v: 1 }, { id: 'b', v: 1 }]);
    net.edit('S', 'timeline', [{ id: 'e1', productId: 'a' }]);
    net.flush();
    expect(P.replica.rows('products')).toEqual([]);
    net.filter = () => true;
    net.now += 31_000;
    S.engine.tick();
    P.engine.tick();
    net.flush();
    expect(P.replica.rows('products')).toHaveLength(2);
    expect(P.replica.rows('timeline')).toHaveLength(1);
    expect(P.replica.vector()).toEqual(S.replica.vector());
  });

  it('telefono che si ricollega dopo ore: riceve quello che è successo, una volta sola', () => {
    const { net, S, P } = three();
    net.edit('S', 'products', [{ id: 'a', v: 1 }]);
    net.edit('S', 'products', [{ id: 'a', v: 2 }]);
    net.flush();
    expect(P.replica.rows('products')).toEqual([]);
    net.link('S', 'P', 'lan');
    P.engine.linkUp(S.id);
    net.flush();
    expect(P.replica.rows('products')).toEqual([{ id: 'a', v: 2 }]);
    const before = P.patches.length;
    net.now += 31_000;
    S.engine.tick(); P.engine.tick();
    net.flush();
    expect(P.patches.length).toBe(before);
  });

  it('prima unione non scelta: niente entra e niente esce; dopo la scelta arriva tutto', () => {
    const net = new Net();
    const S = net.add('S');
    const P = net.add('P');
    S.engine.enable();
    net.link('S', 'P', 'lan');
    net.edit('S', 'products', [{ id: 'a', v: 1 }]);
    P.replica.local('products', [{ id: 'mio', v: 9 }], idOf);
    net.flush();
    S.engine.tick(); P.engine.tick();
    net.flush();
    expect(P.replica.rows('products')).toEqual([{ id: 'mio', v: 9 }]);
    expect(S.replica.rows('products')).toEqual([{ id: 'a', v: 1 }]);
    P.engine.enable();
    net.flush();
    expect(P.replica.rows('products')).toHaveLength(2);
    expect(S.replica.rows('products')).toHaveLength(2);
  });

  it('modifiche di chi è «Solo lettura» non entrano, nemmeno girate da un altro', () => {
    const { net, S, P, C } = three();
    net.link('S', 'P', 'lan');
    net.link('S', 'C', 'lan');
    net.readOnly.add('P');
    net.edit('P', 'products', [{ id: 'x', v: 1 }]);
    net.flush();
    expect(S.replica.rows('products')).toEqual([]);
    expect(C.replica.rows('products')).toEqual([]);
  });

  it('corsie: prodotti e Cronologia nella corsia delle schede (2), il controllo nella 0', () => {
    const { net } = three();
    net.link('S', 'P', 'lan');
    net.lanes = [];
    net.edit('S', 'products', [{ id: 'a' }]);
    net.edit('S', 'timeline', [{ id: 'e' }]);
    expect(net.lanes.map((l) => l.lane)).toEqual([2, 2]);
    net.flush();
    expect(net.lanes.some((l) => l.lane === 0)).toBe(true);
  });

  describe('foto sul Wi-Fi', () => {
    const uri = 'file:///data/user/0/app/cache/ImagePicker/foto.jpeg';
    const settle = async (net: Net) => { for (let k = 0; k < 20; k += 1) { net.flush(); await new Promise((r) => setTimeout(r, 1)); } };

    it('la foto che manca arriva a pezzi nella corsia delle foto (5), dietro a tutto', async () => {
      const { net, S, P } = three();
      net.link('S', 'P', 'lan');
      // 3/12: pezzi in binario da 45.000 byte (prima base64 da 24.000 caratteri)
      const photo = Buffer.from(Array.from({ length: 100_000 }, (_, i) => (i * 7) % 256)).toString('base64');
      S.files.set(uri, photo);
      net.lanes = [];
      P.engine.wantFile(uri);
      await settle(net);
      expect(P.files.get(uri)).toBe(photo);
      expect(net.lanes.filter((l) => l.lane === 5 && l.from === 'S')).toHaveLength(3);
      expect(P.engine.filesIn).toBe(1);
      expect(P.engine.filesWanted).toBe(0);
      // grafici in tempo reale (4/12): la foto è un evento finito da tutte e due le parti, con il suo peso
      const got = P.metrics.net.events().find((e) => e.kind === 'foto');
      expect(got).toMatchObject({ dir: 'in', state: 'done', peer: S.id, parts: 3, of: 3, uri });
      expect(got!.bytes).toBeGreaterThan(100_000);
      expect(S.metrics.net.events().find((e) => e.kind === 'foto')).toMatchObject({ dir: 'out', state: 'done', total: 100_000, bytes: 100_000, parts: 3, of: 3 });
      expect(P.metrics.net.recent(5).k.foto).toBeGreaterThan(100_000);
    });

    it('un video oltre i 6 MB delle foto arriva intero, letto e scritto a pezzi, con la coda dei pezzi limitata', async () => {
      const { net, S, P } = three();
      net.link('S', 'P', 'lan');
      const video = 'file:///data/user/0/app/files/video/1764662400000_42.mp4';
      const bytes = Buffer.from(Array.from({ length: 7_000_000 }, (_, i) => (i * 13) % 251));
      S.files.set(video, bytes.toString('base64'));
      net.lanes = [];
      P.engine.wantFile(video);
      for (let k = 0; k < 4_000 && P.engine.filesWanted; k += 1) { net.flush(); await new Promise((r) => setTimeout(r, 1)); }
      expect(P.files.get(video)).toBe(bytes.toString('base64'));
      expect(net.lanes.filter((l) => l.lane === 5 && l.from === 'S')).toHaveLength(Math.ceil(7_000_000 / 45_000));
      expect(net.mediaMax).toBeLessThanOrEqual(48 + 4);
      expect(P.engine.filesIn).toBe(1);
      expect(P.metrics.net.events().find((e) => e.kind === 'video')).toMatchObject({ dir: 'in', state: 'done', parts: 156, of: 156 });
      for (let k = 0; k < 5; k += 1) { net.flush(); await new Promise((r) => setTimeout(r, 1)); } // torna il `fok`
      expect(S.metrics.net.events().find((e) => e.kind === 'video')).toMatchObject({ dir: 'out', state: 'done', total: 7_000_000, parts: 156, of: 156 });
    }, 120_000); // 156 pezzi chiusi e aperti in JS: lento in jest

    it('un video non va alle app di prima (né in base64 né in binario senza `v`)', async () => {
      const { net, S, P } = three();
      net.link('S', 'P', 'lan');
      const video = 'file:///data/user/0/app/files/video/vecchio.mp4';
      S.files.set(video, Buffer.from('abc').toString('base64'));
      net.lanes = [];
      // richiesta senza `b` (app di prima): risponde «no»
      (P.engine as any).post(S.id, { t: 'fget', u: video }, 2);
      await settle(net);
      expect(net.lanes.filter((l) => l.lane === 5)).toHaveLength(0);
      // in binario ma senza `v` (app di prima, che scarterebbe i pezzi oltre il 140°): ancora «no»
      (P.engine as any).post(S.id, { t: 'fget', u: video, b: 1 }, 2);
      await settle(net);
      expect(net.lanes.filter((l) => l.lane === 5)).toHaveLength(0);
    });

    it("chi non ce l'ha risponde «no» e si chiede al prossimo; su internet le foto non passano", async () => {
      const { net, S, P, C } = three();
      net.link('S', 'P', 'lan');
      net.link('P', 'C', 'lan');
      const photo = 'B'.repeat(100);
      C.files.set(uri, photo);
      P.engine.wantFile(uri);
      await settle(net);
      expect(P.files.get(uri)).toBe(photo);

      const far = 'file:///data/user/0/app/cache/x.jpg';
      S.files.set(far, photo);
      net.routes.clear();
      net.link('S', 'C', 'net');
      C.engine.wantFile(far);
      await settle(net);
      expect(C.files.has(far)).toBe(false);
    });

    it('prova di velocità: andata e ritorno e velocità sulla strada chiesta; senza quella strada niente', async () => {
      const { net, S, P } = three();
      net.link('S', 'P', 'lan');
      const run = S.engine.speedTest(P.id, 'lan', { count: 4, bulk: 3, size: 30_000, timeoutMs: 500, burst: 6 });
      let done = false;
      void run.then(() => { done = true; });
      for (let k = 0; k < 200 && !done; k += 1) { net.flush(); await new Promise((r) => setTimeout(r, 1)); }
      const r = await run;
      expect(r.rtt).toHaveLength(4);
      expect(r.lost).toBe(0);
      expect(r.mbps).toBeGreaterThan(0);
      expect(r.burst).toHaveLength(6);
      expect(r.burstLost).toBe(0);
      const none = await S.engine.speedTest(P.id, 'net', { count: 2, bulk: 1, size: 1_000, timeoutMs: 50 });
      expect(none).toEqual({ rtt: [], lost: 2, mbps: null, gaveUp: true });
      // chi non risponde ai primi tre pacchetti non fa aspettare gli altri (4/12)
      const t0 = Date.now();
      const gone = await S.engine.speedTest(P.id, 'net', { count: 10, bulk: 3, size: 1_000, timeoutMs: 50, warm: 2 });
      expect(gone).toEqual({ rtt: [], lost: 1, mbps: null, gaveUp: true });
      expect(Date.now() - t0).toBeLessThan(2_000);
    });

    it('percorsi non validi non si chiedono né si scrivono', () => {
      expect(isAppFileUri('file:///data/user/0/app/../../etc/x')).toBe(false);
      expect(isAppFileUri('https://x.y/foto.jpg')).toBe(false);
      expect(isAppFileUri(uri)).toBe(true);
    });
  });

  describe('ponte della chat', () => {
    const chatEnv = (from: Phone, to: Phone, text: string): Envelope => {
      const { n, c } = seal(text, sharedKey(to.id, from.secret)!, random);
      return { v: 1, f: from.id, n, c };
    };

    it('P non vede C: la busta passa da S, chiusa, e C la apre', async () => {
      const { net, S, P, C } = three();
      net.link('S', 'P', 'lan');
      net.link('S', 'C', 'net');
      net.now += 5_000; S.engine.linkUp(C.id); net.flush();
      expect(P.engine.viaBridge(C.id)).toBe(S.id);
      const env = chatEnv(P, C, 'ciao da P');
      expect(await P.engine.relay(C.id, env, true)).toBe(true);
      net.flush();
      expect(C.chat).toHaveLength(1);
      expect(C.chat[0].via).toBe('net');
      expect(open(C.chat[0].env.n, C.chat[0].env.c, sharedKey(P.id, C.secret)!)).toBe('ciao da P');
      expect(S.engine.relayed).toBe(1);
    });

    it('se la chat tra P e C non può passare da internet, il ponte non la gira', async () => {
      const { net, S, P, C } = three();
      net.link('S', 'P', 'lan');
      net.link('S', 'C', 'net');
      net.now += 5_000; S.engine.linkUp(C.id); net.flush();
      expect(await P.engine.relay(C.id, chatEnv(P, C, 'x'), false)).toBe(false);
      net.chatNet = false; // anche se P ci prova, S rifiuta
      await P.engine.relay(C.id, chatEnv(P, C, 'x'), true);
      net.flush();
      expect(C.chat).toHaveLength(0);
    });

    it('tutto sul Wi-Fi (nodi diversi): il ponte vale anche senza permesso di internet', async () => {
      const { net, S, P, C } = three();
      net.chatNet = false;
      net.link('S', 'P', 'lan');
      net.link('S', 'C', 'lan');
      net.now += 5_000; S.engine.linkUp(C.id); net.flush();
      expect(await P.engine.relay(C.id, chatEnv(P, C, 'y'), false)).toBe(true);
      net.flush();
      expect(C.chat[0].via).toBe('lan');
    });

    it('una busta non scritta da chi la dà al ponte non si gira', () => {
      const { net, S, P, C } = three();
      net.link('S', 'P', 'lan');
      net.link('S', 'C', 'lan');
      const forged = chatEnv(C, S, 'falsa');
      // P chiede a S di girare a C una busta che non è sua
      const { n, c } = seal(JSON.stringify({ t: 'fw', to: C.id, e: forged, s: P.id, r: S.id }), sharedKey(S.id, P.secret)!, random);
      S.engine.receive({ v: 1, f: P.id, n, c }, 'lan');
      net.flush();
      expect(C.chat).toHaveLength(0);
    });
  });
});

describe('rete del team, seconda parte (mappa 6)', () => {
  it('tutti sullo stesso Wi-Fi: una modifica costa una busta per collega, non N² (sospetto 1)', () => {
    const net = new Net();
    const names = ['A', 'B', 'C', 'D', 'E', 'F'];
    for (const n of names) net.add(n);
    for (const a of names) for (const b of names) if (a < b) net.link(a, b, 'lan');
    for (const p of net.phones.values()) p.engine.enable();
    net.flush();
    // si sanno chi raggiunge chi (`have`)
    for (const p of net.phones.values()) p.engine.tick();
    net.flush();
    net.lanes = [];
    net.edit('A', 'products', [{ id: 'p1', name: 'Visone' }]);
    net.flush();
    const data = net.lanes.filter((l) => l.lane === 2);
    expect(data).toHaveLength(names.length - 1);
    for (const n of names.slice(1)) expect(net.phones.get(n)!.replica.rows('products')).toEqual([{ id: 'p1', name: 'Visone' }]);
  });

  it('chi non è raggiunto da chi ha fatto la modifica la riceve ancora tramite ponte', () => {
    const { net, S, P, C } = three();
    net.link('S', 'P', 'lan');
    net.link('P', 'C', 'net');
    for (const p of [S, P, C]) p.engine.tick();
    net.flush();
    net.edit('S', 'products', [{ id: 'p2', name: 'Lince' }]);
    net.flush();
    expect(C.replica.rows('products')).toEqual([{ id: 'p2', name: 'Lince' }]);
  });

  it('andata e ritorno misurata per collega e strada; come sto io arriva ai colleghi nel «have»', () => {
    const { net, S, P } = three();
    net.link('S', 'P', 'lan');
    S.engine.ping();
    net.now += 0; // la rete finta consegna subito: andata e ritorno 0 ms
    net.flush();
    expect(S.metrics.rtt(P.id, 'lan')).toBe(0);
    S.engine.tick();
    net.flush();
    // il quarto numero: da quanti secondi S ha sentito P direttamente (5/12 sera)
    expect(P.metrics.peerStats.get(S.id)?.st.rt).toEqual([[nodeOf(P.id), 0, 0, 0]]);
    // e S ricorda il ping che ha detto a P, per il ping della coppia
    expect(S.metrics.told.get(P.id)).toEqual({ ms: 0, via: 0, at: net.now });
  });

  it('le modifiche fatte nello stesso giro partono in una busta sola (`defer`)', () => {
    const net = new Net();
    const A = net.add('A');
    const B = net.add('B');
    const later: (() => void)[] = [];
    // stesso motore ma con `defer`: ricreato con le stesse dipendenze più il rinvio
    const deps = (A.engine as unknown as { d: ConstructorParameters<typeof SyncEngine>[0] }).d;
    A.engine = new SyncEngine({ ...deps, defer: (fn) => later.push(fn) });
    A.engine.enable();
    B.engine.enable();
    net.link('A', 'B', 'lan');
    net.flush();
    net.lanes = [];
    net.edit('A', 'products', [{ id: 'x' }]);
    net.edit('A', 'timeline', [{ id: 'e1' }]);
    expect(net.lanes).toHaveLength(0);
    later.splice(0).forEach((f) => f());
    expect(net.lanes.filter((l) => l.lane === 2)).toHaveLength(1);
    net.flush();
    expect(B.replica.rows('timeline')).toEqual([{ id: 'e1' }]);
    expect(B.metrics.perMinute().in).toBe(2);
    expect(B.metrics.net.events().filter((e) => e.kind === 'mod' && e.dir === 'in').reduce((n, e) => n + e.count, 0)).toBe(2);
  });
});
