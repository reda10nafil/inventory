// Rete del team senza base64 (4/12): cornici binarie sul Wi-Fi, cifratura intercambiabile (tweetnacl o libsodium con
// gli stessi byte), busta in byte e compatibilità con le app di prima (righe JSON). Tutto senza rete vera.
import { randomBytes } from 'crypto';
import nacl from 'tweetnacl';
import { checkSecretBox, newKeyPair, open, openBytes, seal, sealRaw, secretBoxName, sharedKey, tweetSecretBox, useSecretBox, type SecretBox } from '../utils/chat/crypto';
import { FrameReader, MAX_BIN, MAX_LINE, binSyncFrame, frameLine, makeHi, parseBinSync, parseFrame, peerKeyBytes, type ReadItem } from '../utils/chat/lan';
import { BIN_ENVELOPE_MAX, parseAnyEnvelope, wireEnvelope } from '../utils/chat/wire';
import { benchEnvelope, benchText, parseBench } from '../utils/sync/bench';
import { parseSyncPayload } from '../utils/sync/wire';
import { LANE } from '../utils/sync/lanes';
import type { BinEnvelope } from '../utils/chat/types';

const random = (n: number) => new Uint8Array(randomBytes(n));
const a = newKeyPair(random);
const b = newKeyPair(random);
const key = sharedKey(b.publicKey, a.secretKey)!;
const keyB = sharedKey(a.publicKey, b.secretKey)!;
const enc = (s: string) => new Uint8Array(Buffer.from(s, 'utf8'));

function env(plain: Uint8Array): BinEnvelope {
  const { n, c } = sealRaw(plain, key, random);
  return { v: 1, f: a.publicKey, n, c };
}

/** la stessa presa, tagliata in pezzi a caso */
function feed(r: FrameReader, bytes: Uint8Array, cuts: number[]): ReadItem[] {
  const out: ReadItem[] = [];
  let at = 0;
  for (const cut of [...cuts, bytes.length]) { out.push(...r.push(bytes.subarray(at, cut))); at = cut; }
  return out;
}

describe('cifratura intercambiabile (4/12)', () => {
  afterEach(() => useSecretBox(null));

  it('nacl.box.after è nacl.secretbox: la busta di prima si apre con la cifratura nuova e viceversa', () => {
    const plain = enc('ciao dal Wi-Fi');
    const nonce = random(24);
    expect(Buffer.from(nacl.box.after(plain, nonce, key))).toEqual(Buffer.from(tweetSecretBox.seal(plain, nonce, key)));
    const old = seal('testo', key, random);
    expect(open(old.n, old.c, keyB)).toBe('testo');
  });

  it('una cifratura che dà gli stessi byte si accende; una diversa o che lancia errori no', () => {
    const same: SecretBox = { name: 'copia', seal: (m, n, k) => nacl.secretbox(m, n, k), open: (c, n, k) => nacl.secretbox.open(c, n, k) };
    expect(checkSecretBox(same)).toBe(true);
    const wrong: SecretBox = { ...same, seal: (m, n, k) => { const x = nacl.secretbox(m, n, k); x[0] ^= 1; return x; } };
    expect(checkSecretBox(wrong)).toBe(false);
    const lax: SecretBox = { ...same, open: (c) => c.subarray(16) };
    expect(checkSecretBox(lax)).toBe(false);
    const throws: SecretBox = { ...same, seal: () => { throw new Error('no'); } };
    expect(useSecretBox(throws)).toBe(false);
    expect(secretBoxName()).toBe('tweetnacl');
    expect(useSecretBox(same)).toBe(true);
    expect(secretBoxName()).toBe('copia');
    // le buste chiuse con la cifratura accesa si aprono con tweetnacl
    const e = env(enc('dati'));
    useSecretBox(null);
    expect(Buffer.from(openBytes(e.n, e.c, keyB)!).toString()).toBe('dati');
  });

  it('openBytes accetta numero e cifrato in byte o in base64url', () => {
    const e = env(enc('byte'));
    const w = wireEnvelope(e);
    expect(typeof w.c).toBe('string');
    expect(Buffer.from(openBytes(e.n, e.c, keyB)!).toString()).toBe('byte');
    expect(Buffer.from(openBytes(w.n, w.c, keyB)!).toString()).toBe('byte');
  });
});

describe('busta in byte', () => {
  it('parseAnyEnvelope: byte o JSON; controlla misure e chiave', () => {
    const e = env(enc('x'));
    expect(parseAnyEnvelope(e)).toEqual(e);
    expect(parseAnyEnvelope(JSON.parse(JSON.stringify(wireEnvelope(e))))).toEqual(wireEnvelope(e));
    expect(parseAnyEnvelope({ ...e, n: e.n.subarray(1) })).toBeNull();
    expect(parseAnyEnvelope({ ...e, c: new Uint8Array(BIN_ENVELOPE_MAX + 1) })).toBeNull();
    expect(parseAnyEnvelope({ ...e, f: 'nessuno' })).toBeNull();
    expect(parseAnyEnvelope({ ...e, c: 'misto' })).toBeNull();
  });
});

describe('cornici binarie sul Wi-Fi', () => {
  const fromKey = peerKeyBytes(a.publicKey)!;

  it('il «hi» nuovo dice b:1, quello di prima no; il parser di prima ignora il campo', () => {
    const hi = makeHi(a.publicKey, random).frame;
    expect(hi).toMatchObject({ t: 'hi', v: 1, b: 1 });
    const back = parseFrame(frameLine(hi).trim());
    expect(back).toMatchObject({ t: 'hi', b: 1 });
    const old = parseFrame(JSON.stringify({ t: 'hi', v: 1, k: a.publicKey, n: 'abcdefghijklmnopqrstuvwx' }));
    expect(old).not.toHaveProperty('b');
  });

  it('righe JSON e cornici binarie mescolate, tagliate in pezzi qualsiasi, tornano nell\'ordine', () => {
    const big = env(random(45_000));
    const small = env(enc('{"t":"have"}'));
    const parts = [
      enc(frameLine({ t: 'ping' })),
      binSyncFrame(LANE.media, fromKey, big),
      enc('\n'),
      binSyncFrame(LANE.control, fromKey, small),
      enc(frameLine({ t: 'sync', l: LANE.data, e: wireEnvelope(small) })),
    ];
    const all = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
    let at = 0;
    for (const p of parts) { all.set(p, at); at += p.length; }
    for (const cuts of [[], [1], [3, 4, 5, 6], [100, 20_000, 45_100], Array.from({ length: 60 }, (_, i) => i * 800 + 7)]) {
      const r = new FrameReader();
      const items = feed(r, all, cuts.filter((c) => c < all.length).sort((x, y) => x - y));
      expect(r.overflow).toBe(false);
      expect(items.map((i) => ('bin' in i ? 'bin' : 'line'))).toEqual(['line', 'bin', 'bin', 'line']);
      const got = parseBinSync((items[1] as { bin: Uint8Array }).bin, a.publicKey, fromKey)!;
      expect(got.lane).toBe(LANE.media);
      expect(Buffer.from(got.env.c)).toEqual(Buffer.from(big.c));
      expect(Buffer.from(openBytes(got.env.n, got.env.c, keyB)!)).toEqual(Buffer.from(openBytes(big.n, big.c, keyB)!));
      expect(parseFrame((items[3] as { line: string }).line)).toMatchObject({ t: 'sync', l: LANE.data });
    }
  });

  it('una cornice binaria di un altro (chiave diversa) o con corsia sbagliata non passa', () => {
    const e = env(enc('x'));
    const frame = binSyncFrame(LANE.data, fromKey, e);
    const body = frame.subarray(5);
    expect(parseBinSync(body, b.publicKey, peerKeyBytes(b.publicKey)!)).toBeNull();
    const bad = body.slice();
    bad[1] = 9;
    expect(parseBinSync(bad, a.publicKey, fromKey)).toBeNull();
  });

  it('una lunghezza dichiarata troppo grande chiude subito, senza aspettare i byte', () => {
    const r = new FrameReader();
    const head = new Uint8Array([0, 0x7f, 0xff, 0xff, 0xff]);
    expect(r.push(head)).toEqual([]);
    expect(r.overflow).toBe(true);
    expect(MAX_BIN).toBeLessThan(70_000);
    const r2 = new FrameReader();
    r2.push(new Uint8Array(MAX_LINE + 2).fill(65));
    expect(r2.overflow).toBe(true);
  });

  it('app di prima: la stessa busta in riga JSON (base64) arriva uguale', () => {
    const e = env(random(30_000));
    const line = frameLine({ t: 'sync', l: LANE.data, e: wireEnvelope(e) });
    expect(line.length).toBeLessThan(MAX_LINE);
    const items = new FrameReader().push(enc(line));
    const f = parseFrame((items[0] as { line: string }).line)!;
    expect(f.t).toBe('sync');
    const w = (f as { e: { n: string; c: string } }).e;
    expect(Buffer.from(openBytes(w.n, w.c, keyB)!)).toEqual(Buffer.from(openBytes(e.n, e.c, keyB)!));
  });
});

describe('misura della busta', () => {
  it('numeri di prima e di adesso; i numeri di un collega passano dal controllo', () => {
    const m = benchEnvelope(4_500, 1, { echo: (x) => x.slice(), lib: 'sf-socket' });
    expect(m.impl).toBe('tweetnacl');
    expect(m.bridge).toBeGreaterThanOrEqual(0);
    expect(benchText(m, 'sul telefono')).toMatch(/PRIMA .* ADESSO .*sf-socket/);
    expect(parseBench(JSON.parse(JSON.stringify(m)))).toEqual(m);
    expect(parseBench({ ...m, impl: 'x'.repeat(30) })).toBeNull();
    const s = a.publicKey;
    expect(parseSyncPayload(JSON.stringify({ t: 'br', a: 3, m, s, r: b.publicKey }))).toMatchObject({ t: 'br', a: 3 });
    expect(parseSyncPayload(JSON.stringify({ t: 'br', a: 3, m: { ...m, seal: 'x' }, s, r: b.publicKey }))).toBeNull();
    expect(parseSyncPayload(JSON.stringify({ t: 'bq', a: 4, s, r: b.publicKey }))).toMatchObject({ t: 'bq', a: 4 });
  });
});
