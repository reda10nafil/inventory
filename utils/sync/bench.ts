// Dove se ne va il tempo di una busta sul telefono (3 dicembre 2026, rifatta il 4/12): la prova di velocità misura quanto
// costano, su questo telefono, i passaggi fatti per ogni busta da 45 KB, nella strada di PRIMA e in quella di ADESSO.
// - prima: cifratura tweetnacl in JavaScript, base64 della busta nei due versi, JSON della riga e la base64 della
//   libreria del Wi-Fi (`react-native-tcp-socket` codificava ogni scrittura e ogni arrivo: qui simulata in JavaScript);
// - adesso: cifratura attiva (libsodium nativa se accesa), cornice binaria scritta e letta, e il passaggio dei byte tra
//   JavaScript e Android del modulo `sf-socket` (andata e ritorno vera, `echo`), se c'è.
// Funzione pura: nessuna chiave vera (chiave e numeri casuali finti, la busta non va da nessuna parte).
import { Buffer } from 'buffer';
import { activeSecretBox, b64, secretBoxName, tweetSecretBox, unb64 } from '../chat/crypto';
import { FrameReader, binSyncFrame } from '../chat/lan';
import { LANE } from './lanes';

export interface BenchResult {
  kb: number;
  rounds: number;
  /** chi cifra adesso (`tweetnacl` o `libsodium`) e quale presa (`sf-socket`, `tcp-socket`, '' se non detto) */
  impl: string;
  lib: string;
  /** adesso: chiusura e apertura con la cifratura attiva, senza base64 */
  seal: number;
  open: number;
  /** prima: chiusura e apertura con tweetnacl */
  sealJs: number;
  openJs: number;
  /** prima: base64 della busta (avanti, indietro) e JSON della riga */
  b64enc: number;
  b64dec: number;
  json: number;
  /** prima: base64 della libreria del Wi-Fi, andata e ritorno (simulata) */
  tcp: number;
  /** adesso: cornice binaria scritta e letta */
  frame: number;
  /** adesso: byte da JavaScript ad Android e ritorno (`sf-socket`); -1 se il modulo non c'è */
  bridge: number;
  /** totali per busta (ms) */
  before: number;
  after: number;
}

const now = (): number => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());
const r1 = (x: number) => Math.round(x * 10) / 10;

/** Millisecondi per busta (media su `rounds`) di ogni passaggio, con un pezzo di `size` byte. */
export function benchEnvelope(size = 45_000, rounds = 5, o: { echo?: (b: Uint8Array) => Uint8Array; lib?: string } = {}): BenchResult {
  const key = new Uint8Array(32).fill(7);
  const nonce = new Uint8Array(24).fill(3);
  const plain = new Uint8Array(size);
  for (let i = 0; i < size; i += 1) plain[i] = (i * 31) & 255;
  const time = (f: () => void): number => { const t = now(); for (let i = 0; i < rounds; i += 1) f(); return (now() - t) / rounds; };
  const box = activeSecretBox();
  let sealed = box.seal(plain, nonce, key);
  const seal = time(() => { sealed = box.seal(plain, nonce, key); });
  const open = time(() => { box.open(sealed, nonce, key); });
  let sealedJs = tweetSecretBox.seal(plain, nonce, key);
  const sealJs = time(() => { sealedJs = tweetSecretBox.seal(plain, nonce, key); });
  const openJs = time(() => { tweetSecretBox.open(sealedJs, nonce, key); });
  const text = b64(sealedJs);
  const b64enc = time(() => { b64(sealedJs); });
  const b64dec = time(() => { unb64(text); });
  const line = { t: 'sync', l: LANE.media, e: { v: 1, f: 'x'.repeat(43), n: b64(nonce), c: text } };
  const json = time(() => { JSON.parse(JSON.stringify(line)); });
  // la libreria del Wi-Fi di prima passava ogni riga in base64 tra JavaScript e nativo, andata e arrivo
  const tcp = time(() => { Buffer.from(Buffer.from(JSON.stringify(line), 'utf8').toString('base64'), 'base64'); });
  const env = { v: 1 as const, f: 'x'.repeat(43), n: nonce, c: sealed };
  const from = new Uint8Array(32).fill(9);
  const frame = time(() => { new FrameReader().push(binSyncFrame(LANE.media, from, env)); });
  let bridge = -1;
  if (o.echo) {
    const bytes = binSyncFrame(LANE.media, from, env);
    try { o.echo(bytes); bridge = time(() => { o.echo!(bytes); }); } catch { bridge = -1; }
  }
  const before = sealJs + openJs + b64enc + b64dec + json + tcp;
  const after = seal + open + frame + Math.max(0, bridge);
  return {
    kb: Math.round(size / 1000), rounds, impl: secretBoxName(), lib: o.lib ?? '',
    seal: r1(seal), open: r1(open), sealJs: r1(sealJs), openJs: r1(openJs), b64enc: r1(b64enc), b64dec: r1(b64dec),
    json: r1(json), tcp: r1(tcp), frame: r1(frame), bridge: r1(bridge), before: Math.round(before), after: r1(after),
  };
}

/** La riga del registro (`[team]`) con i numeri di un telefono (`who`: «sul telefono» o il collega). */
export function benchText(b: BenchResult, who: string): string {
  return `prova di velocità: busta da ${b.kb} KB ${who}: PRIMA chiusura ${b.sealJs} ms, apertura ${b.openJs} ms (tweetnacl), base64 avanti ${b.b64enc} indietro ${b.b64dec} ms, JSON andata e ritorno ${b.json} ms, base64 della libreria Wi-Fi ${b.tcp} ms (totale circa ${b.before} ms per busta); ADESSO chiusura ${b.seal} ms, apertura ${b.open} ms (${b.impl}), cornice binaria ${b.frame} ms, passaggio JS-Android ${b.bridge < 0 ? '—' : `${b.bridge} ms`} (${b.lib || 'presa non detta'}) (totale circa ${b.after} ms per busta)`;
}

const NUM_KEYS = ['kb', 'rounds', 'seal', 'open', 'sealJs', 'openJs', 'b64enc', 'b64dec', 'json', 'tcp', 'frame', 'bridge', 'before', 'after'] as const;

/** I numeri arrivati da un collega (`br`); null se non tornano. */
export function parseBench(raw: unknown): BenchResult | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const k of NUM_KEYS) {
    const v = r[k];
    if (typeof v !== 'number' || !Number.isFinite(v) || v < -1 || v > 1e6) return null;
    out[k] = v;
  }
  for (const k of ['impl', 'lib'] as const) {
    const v = r[k];
    if (typeof v !== 'string' || v.length > 20 || !/^[a-z0-9-]*$/.test(v)) return null;
    out[k] = v;
  }
  return out as unknown as BenchResult;
}
