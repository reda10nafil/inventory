// Versioni diverse dell'app nello stesso team (settima prova, 4/12): ogni coppia di livelli del protocollo si parla
// alla forma comune più alta, senza perdere né sbagliare niente. Il trasporto del Wi-Fi vero (`createLanTransport`) gira
// qui su una presa finta; dall'altra parte c'è un telefono «a copione» che si comporta come l'app di quel livello:
//   0 = app fino al 3/12 (saluto senza `b` e senza `p`, legge solo righe JSON)
//   1 = app del 4/12 mattina (`b:1`, legge righe e cornici binarie)
//   2 = questa app (`b:1`, `p:2`)
//   3 = un'app futura (`p:3`): con questa parla al livello 2
import { randomBytes } from 'crypto';
import { newKeyPair, openBytes, sealRaw, sharedKey } from '../utils/chat/crypto';
import { FrameReader, LineReader, binSyncFrame, frameLine, makeProof, parseBinSync, parseFrame, peerKeyBytes, type LanFrame } from '../utils/chat/lan';
import { NET_PROTO, answersBench, cleanProto, commonProto, hiProto, isOlderApp, noAnswerNote, olderAppNote, protoForms } from '../utils/chat/proto';
import { parsePayload, wireEnvelope } from '../utils/chat/wire';
import { LANE } from '../utils/sync/lanes';
import type { AnyEnvelope, BinEnvelope } from '../utils/chat/types';

type Sock = { data: (b: Uint8Array) => void; close: () => void; sent: (Uint8Array | string)[] };
const mockSocks: { onSocket?: (s: any, addr: string) => void; all: Sock[] } = { all: [] };

jest.mock('../src/services/chat/sfSocket', () => ({
  loadSocketLib: () => ({
    name: 'sf-socket',
    listen: (_port: number, onSocket: (s: any, addr: string) => void, onListening: () => void) => { mockSocks.onSocket = onSocket; onListening(); return { close() {} }; },
    connect: () => ({ onData() {}, onClose() {}, write() {}, destroy() {} }),
  }),
}));

// eslint-disable-next-line import/first
import { createLanTransport, type LanTransport } from '../src/services/chat/lanTransport';

const random = (n: number) => new Uint8Array(randomBytes(n));
const enc = (s: string) => new Uint8Array(Buffer.from(s, 'utf8'));
const me = newKeyPair(random);

/** Il saluto che manda un'app di quel livello (o un saluto con un `p` rotto). */
function hiOf(level: number | 'rotto', k: string, n: string): Record<string, unknown> {
  const base = { t: 'hi', v: 1, k, n };
  if (level === 'rotto') return { ...base, b: 1, p: 'due' };
  if (level === 0) return base;
  if (level === 1) return { ...base, b: 1 };
  return { ...base, b: 1, p: level };
}

/** Apre un collegamento col trasporto vero e fa la stretta di mano come un'app di quel livello. */
function link(level: number | 'rotto', slow = false) {
  const peer = newKeyPair(random);
  const got: { env: AnyEnvelope; from: string }[] = [];
  const events: string[] = [];
  const lan = createLanTransport({
    myId: me.publicKey, secretKey: me.secretKey, random, port: 47_000,
    getIp: async () => null, wanted: () => [],
    onEnvelope: () => {}, onSync: (env, from) => { got.push({ env, from }); },
    onLink: () => {}, event: (m) => events.push(m),
  }) as LanTransport;
  lan.start();
  const sock: Sock & { pending: ((e?: Error) => void)[] } = { data: () => {}, close: () => {}, sent: [], pending: [] };
  mockSocks.onSocket!({
    onData(fn: (b: Uint8Array) => void) { sock.data = fn; },
    onClose(fn: () => void) { sock.close = fn; },
    // `slow`: la scrittura dice «partita» solo quando la prova chiama `pending` (come Android, che risponde dopo)
    write(d: Uint8Array | string, done?: (e?: Error) => void) { sock.sent.push(d); if (slow && done) sock.pending.push(done); else done?.(); },
    destroy() {},
  }, '192.168.1.50');
  // il trasporto saluta per primo: prendo il suo numero
  const hisHi = parseFrame(String(sock.sent[0]).trim()) as Extract<LanFrame, { t: 'hi' }>;
  const myNonce = 'abcdefghijklmnopqrstuvwx';
  sock.data(enc(`${JSON.stringify(hiOf(level, peer.publicKey, myNonce))}\n`));
  sock.data(enc(frameLine(makeProof(peer.publicKey, peer.secretKey, me.publicKey, myNonce, hisHi.n, random)!)));
  const key = sharedKey(me.publicKey, peer.secretKey)!;
  return { lan, peer, sock, got, events, key, hisHi, stop: () => lan.stop() };
}

const sealFor = (key: Uint8Array, from: string, text: string): BinEnvelope => {
  const { n, c } = sealRaw(enc(text), key, random);
  return { v: 1, f: from, n, c };
};

describe('saluto: il numero di versione non fa mai rifiutare nessuno', () => {
  it('il mio saluto: v resta 1 (le app di prima rifiutano un altro v), b:1 per il livello 1, p per i nuovi', () => {
    const l = link(2);
    expect(l.hisHi).toMatchObject({ t: 'hi', v: 1, b: 1, p: NET_PROTO });
    l.stop();
  });

  it('p rotto, negativo, a virgola, enorme o di un altro tipo: come assente, il saluto resta buono', () => {
    for (const p of ['due', -1, 0, 1.5, 1e9, null, {}, [2], true]) {
      expect(cleanProto(p)).toBeUndefined();
      const f = parseFrame(JSON.stringify({ t: 'hi', v: 1, k: me.publicKey, n: 'abcdefghijklmnopqrstuvwx', b: 1, p }));
      expect(f).toMatchObject({ t: 'hi', b: 1 });
      expect(f).not.toHaveProperty('p');
      expect(hiProto(f as any)).toBe(1);
    }
    expect(hiProto({})).toBe(0);
    expect(hiProto({ b: 1 })).toBe(1);
    expect(hiProto({ b: 1, p: 2 })).toBe(2);
    expect(hiProto({ p: 7 })).toBe(7);
  });

  it('il livello comune è il più basso; le cornici binarie solo dal livello 1', () => {
    for (const a of [0, 1, 2, 3, 9]) for (const b of [0, 1, 2, 3, 9]) {
      expect(commonProto(a, b)).toBe(Math.min(a, b));
      expect(commonProto(a, b)).toBe(commonProto(b, a));
      expect(protoForms(commonProto(a, b)).bin).toBe(a >= 1 && b >= 1);
    }
  });
});

describe.each([[0, false], [1, true], [2, true], [3, true], ['rotto', true]] as const)('questa app (livello 2) con un telefono di livello %s', (level, bin) => {
  it('gli manda la forma che sa leggere, e legge la sua (anche spezzata in più letture)', () => {
    const l = link(level);
    expect(l.lan.isLinked(l.peer.publicKey)).toBe(true);
    const their = level === 'rotto' ? 1 : level;
    expect(l.lan.protoOf(l.peer.publicKey)).toBe(their);
    expect(l.lan.lib().binLinks).toBe(bin ? 1 : 0);
    // il registro dice la differenza di versione solo se c'è
    expect(l.events.some((e) => e.includes('livello'))).toBe(their !== NET_PROTO);

    // DA QUESTA APP A LUI: una busta piccola e una da 40 KB
    const before = l.sock.sent.length;
    for (const text of ['{"t":"have"}', 'x'.repeat(40_000)]) {
      expect(l.lan.sendSync(l.peer.publicKey, sealFor(l.key, me.publicKey, text), LANE.data)).toBe(true);
    }
    const out = l.sock.sent.slice(before);
    expect(out).toHaveLength(2);
    const texts: string[] = [];
    if (bin) {
      // un'app dal livello 1 in su legge le cornici binarie
      const r = new FrameReader();
      for (const w of out) {
        expect(w).toBeInstanceOf(Uint8Array);
        for (const item of r.push(w as Uint8Array)) {
          const p = parseBinSync((item as { bin: Uint8Array }).bin, me.publicKey, peerKeyBytes(me.publicKey)!)!;
          texts.push(Buffer.from(openBytes(p.env.n, p.env.c, l.key)!).toString('utf8'));
        }
      }
    } else {
      // un'app di prima legge solo righe di testo (il suo `LineReader`) con la busta in base64
      const r = new LineReader();
      for (const w of out) {
        expect(typeof w).toBe('string');
        for (const line of r.push(w as string)) {
          const f = parseFrame(line) as Extract<LanFrame, { t: 'sync' }>;
          expect(f.t).toBe('sync');
          expect(typeof f.e.c).toBe('string');
          texts.push(Buffer.from(openBytes(f.e.n, f.e.c, l.key)!).toString('utf8'));
        }
      }
    }
    expect(texts).toEqual(['{"t":"have"}', 'x'.repeat(40_000)]);

    // DA LUI A QUESTA APP: nella sua forma, a pezzi da 1448 byte, dopo righe più lunghe e più corte
    const sent = ['prima', 'y'.repeat(30_000), 'corta', 'z'.repeat(9_000), 'ultima'];
    for (const text of sent) {
      const env = sealFor(l.key, l.peer.publicKey, text);
      const wire = bin ? binSyncFrame(LANE.data, peerKeyBytes(l.peer.publicKey)!, env) : enc(frameLine({ t: 'sync', l: LANE.data, e: wireEnvelope(env) }));
      for (let at = 0; at < wire.length; at += 1448) l.sock.data(wire.subarray(at, at + 1448));
      l.sock.data(enc(frameLine({ t: 'ping' })));
    }
    expect(l.got.map((g) => Buffer.from(openBytes(g.env.n as any, g.env.c as any, l.key)!).toString('utf8'))).toEqual(sent);
    expect(l.got.every((g) => g.from === l.peer.publicKey)).toBe(true);
    // niente lettura rotta, collegamento ancora in piedi
    expect(l.events.some((e) => e.includes('lettura rotta'))).toBe(false);
    expect(l.lan.isLinked(l.peer.publicKey)).toBe(true);
    l.stop();
  });
});

describe('una lettura che si rompe', () => {
  it('chiude il collegamento e lo scrive nel registro, invece di restare aperto e sordo', () => {
    const l = link(2);
    const push = jest.spyOn(FrameReader.prototype, 'push').mockImplementation(() => { throw new RangeError('offset is out of bounds'); });
    l.sock.data(enc(frameLine({ t: 'ping' })));
    push.mockRestore();
    expect(l.lan.isLinked(l.peer.publicKey)).toBe(false);
    expect(l.events.some((e) => e.includes('lettura rotta'))).toBe(true);
    l.stop();
  });
});

describe('«ci sono» della chat: il livello dell\'app arriva anche a chi è solo su internet', () => {
  const hello = (extra: Record<string, unknown>) => parsePayload(JSON.stringify({ v: 1, t: 'hello', s: me.publicKey, r: me.publicKey, name: 'Mario', ...extra }));

  it('pv buono resta, pv rotto sparisce, senza pv il messaggio è quello di un\'app di prima', () => {
    expect(hello({ pv: 2 })).toMatchObject({ t: 'hello', pv: 2 });
    expect(hello({ pv: 'x' })).toMatchObject({ t: 'hello', name: 'Mario' });
    expect(hello({ pv: 'x' })).not.toHaveProperty('pv');
    expect(hello({})).not.toHaveProperty('pv');
  });

  it('la frase per il titolare: solo se il collega è indietro', () => {
    expect(isOlderApp(undefined)).toBe(false);
    expect(isOlderApp(0)).toBe(true);
    expect(isOlderApp(1)).toBe(true);
    expect(isOlderApp(2)).toBe(false);
    expect(isOlderApp(3)).toBe(false);
    expect(olderAppNote('Mario', undefined)).toBe('');
    expect(olderAppNote('Mario', 2)).toBe('');
    expect(olderAppNote('Mario', 3)).toBe('');
    expect(olderAppNote('Mario', 0)).toBe('Mario ha una versione precedente dell\'app: funziona, ma più lenta.');
    expect(olderAppNote('Mario', 1)).toBe('Mario ha una versione precedente dell\'app: funziona, ma conviene aggiornarla.');
  });

  it('prova di velocità: la frase dice quale delle tre cause è vera', () => {
    expect(answersBench(0)).toBe(false);
    expect(answersBench(1)).toBe(true);
    expect(answersBench(undefined)).toBe(true);
    expect(noAnswerNote('Mario', 'bench', 0)).toBe("Mario ha una versione precedente dell'app, che non sa fare questa misura. Il resto funziona.");
    expect(noAnswerNote('Mario', 'bench', 2)).toBe("Il telefono di Mario non ha risposto: è fuori rete o l'app è chiusa.");
    expect(noAnswerNote('Mario', 'lan', 2)).toBe("Mario non ha risposto sul Wi-Fi a 3 pacchetti di fila: il suo telefono non è su questa rete o l'app è chiusa.");
    expect(noAnswerNote('Mario', 'net', 2)).toContain('su internet a 3 pacchetti di fila');
    expect(noAnswerNote('Mario', 'net', 0)).toContain('versione precedente');
  });
});

describe('raffica: più cornici in una scrittura sola (punto 3)', () => {
  /** Legge tutte le cornici binarie scritte e ne restituisce i testi, nell'ordine. */
  function readBin(l: ReturnType<typeof link>, writes: (Uint8Array | string)[]): string[] {
    const r = new FrameReader();
    const texts: string[] = [];
    for (const w of writes) {
      expect(w).toBeInstanceOf(Uint8Array);
      for (const item of r.push(w as Uint8Array)) {
        if (!('bin' in item)) continue;
        const p = parseBinSync((item as { bin: Uint8Array }).bin, me.publicKey, peerKeyBytes(me.publicKey)!)!;
        texts.push(Buffer.from(openBytes(p.env.n, p.env.c, l.key)!).toString('utf8'));
      }
    }
    return texts;
  }

  it("al livello 2: mentre una scrittura parte, le altre aspettano e poi partono insieme, nell'ordine delle corsie", () => {
    const l = link(2, true);
    while (l.sock.pending.length) l.sock.pending.shift()!();
    const before = l.sock.sent.length;
    // la prima parte subito; mentre è in volo arrivano 49 cambi e 3 pezzi di foto (corsia più bassa)
    l.lan.sendSync(l.peer.publicKey, sealFor(l.key, me.publicKey, 'c0'), LANE.data);
    for (let i = 0; i < 3; i++) l.lan.sendSync(l.peer.publicKey, sealFor(l.key, me.publicKey, `foto${i}`), LANE.files);
    for (let i = 1; i < 50; i++) l.lan.sendSync(l.peer.publicKey, sealFor(l.key, me.publicKey, `c${i}`), LANE.data);
    expect(l.sock.sent.length - before).toBe(1);
    while (l.sock.pending.length) l.sock.pending.shift()!();
    const writes = l.sock.sent.slice(before);
    // 1 + 52 cornici in poche scritture (al massimo 32 per volta), non 53
    expect(writes.length).toBeLessThanOrEqual(3);
    const texts = readBin(l, writes);
    expect(texts).toEqual(['c0', ...Array.from({ length: 49 }, (_, i) => `c${i + 1}`), 'foto0', 'foto1', 'foto2']);
    l.stop();
  });

  it('un blocco non supera 64 KB (salvo una cornice sola più grande) e tutto arriva', () => {
    const l = link(2, true);
    while (l.sock.pending.length) l.sock.pending.shift()!();
    const before = l.sock.sent.length;
    const big = Array.from({ length: 8 }, (_, i) => `${i}`.repeat(30_000));
    for (const t of big) l.lan.sendSync(l.peer.publicKey, sealFor(l.key, me.publicKey, t), LANE.files);
    while (l.sock.pending.length) l.sock.pending.shift()!();
    const writes = l.sock.sent.slice(before);
    for (const w of writes.slice(1)) expect((w as Uint8Array).length).toBeLessThanOrEqual(64 * 1024);
    expect(writes.length).toBeGreaterThan(2);
    expect(readBin(l, writes)).toEqual(big);
    l.stop();
  });

  it.each([0, 1] as const)("verso un'app di livello %s: una cornice per scrittura, come prima", (level) => {
    const l = link(level, true);
    while (l.sock.pending.length) l.sock.pending.shift()!();
    const before = l.sock.sent.length;
    for (let i = 0; i < 10; i++) l.lan.sendSync(l.peer.publicKey, sealFor(l.key, me.publicKey, `c${i}`), LANE.data);
    while (l.sock.pending.length) l.sock.pending.shift()!();
    expect(l.sock.sent.length - before).toBe(10);
    l.stop();
  });
});
