// Rete del team (NET1, mappa 5): il motore su una rete finta di tre telefoni. S = titolare in negozio, P = operaio in
// negozio, C = collega fuori. Subito, recupero dopo buste perse, ponte dei dati e della chat, prima unione, permessi.
import { randomBytes } from 'crypto';
import { newKeyPair, open, seal, sharedKey } from '../utils/chat/crypto';
import type { Envelope } from '../utils/chat/types';
import { Replica, type Patch } from '../utils/sync/replica';
import { SyncEngine, nodeOf, type Route, type Via } from '../utils/sync/engine';
import { isAppFileUri, type Lane } from '../utils/sync/wire';

const random = (n: number) => new Uint8Array(randomBytes(n));
const idOf = (r: Record<string, unknown>) => r.id as string;

interface Phone { name: string; id: string; secret: string; replica: Replica; engine: SyncEngine; patches: Patch[]; chat: { env: Envelope; via: Via }[]; files: Map<string, string> }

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

  add(name: string): Phone {
    const kp = newKeyPair(random);
    const replica = new Replica(nodeOf(kp.publicKey), () => this.now);
    const phone = { name, id: kp.publicKey, secret: kp.secretKey, replica, patches: [], chat: [], files: new Map() } as unknown as Phone;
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
        if (this.filter(name, to.name, lane)) this.queue.push(() => to.engine.receive(env, via));
        return true;
      },
      chatNetOk: () => this.chatNet,
      onPatches: (p) => { phone.patches.push(...p); },
      onChat: (env, via) => { phone.chat.push({ env, via }); },
      files: {
        read: async (u) => phone.files.get(u) ?? null,
        write: async (u, d) => { phone.files.set(u, d); return true; },
      },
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

  it('corsie: la Cronologia parte nella corsia 2, i prodotti nella 1, il controllo nella 0', () => {
    const { net } = three();
    net.link('S', 'P', 'lan');
    net.lanes = [];
    net.edit('S', 'products', [{ id: 'a' }]);
    net.edit('S', 'timeline', [{ id: 'e' }]);
    expect(net.lanes.map((l) => l.lane)).toEqual([1, 2]);
    net.flush();
    expect(net.lanes.some((l) => l.lane === 0)).toBe(true);
  });

  describe('foto sul Wi-Fi', () => {
    const uri = 'file:///data/user/0/app/cache/ImagePicker/foto.jpeg';
    const settle = async (net: Net) => { for (let k = 0; k < 20; k += 1) { net.flush(); await new Promise((r) => setTimeout(r, 1)); } };

    it('la foto che manca arriva a pezzi nella corsia 3, dietro la chat', async () => {
      const { net, S, P } = three();
      net.link('S', 'P', 'lan');
      const photo = 'A'.repeat(24_000 * 3 + 10);
      S.files.set(uri, photo);
      net.lanes = [];
      P.engine.wantFile(uri);
      await settle(net);
      expect(P.files.get(uri)).toBe(photo);
      expect(net.lanes.filter((l) => l.lane === 3 && l.from === 'S')).toHaveLength(4);
      expect(P.engine.filesIn).toBe(1);
      expect(P.engine.filesWanted).toBe(0);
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
