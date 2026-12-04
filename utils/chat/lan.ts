// Stessa rete Wi-Fi (ticket 36, NET3 minimo — 2 dicembre 2026): le regole del collegamento diretto tra due telefoni,
// senza rete vera (la parte con le prese TCP sta in `src/services/chat/lanTransport.ts`). Funzioni pure, provate con Jest.
//
// Sul filo passano righe di testo JSON, una per riga.
// 1. STRETTA DI MANO. Ognuno manda `{t:'hi', v:1, k: chiave pubblica, n: numero casuale}`. Poi ognuno dimostra di avere
//    la chiave segreta di quella pubblica: manda `{t:'proof', n, c}`, cioè una busta `nacl.box` (la stessa della chat)
//    che contiene «sf-lan-v1|chi prova|per chi|il mio numero|il tuo numero». Solo chi ha la chiave segreta può fare una
//    busta che si apre con la chiave comune tra i due. Dentro c'è chi prova e per chi: una prova rimandata indietro
//    (riflessa) o girata su un altro collegamento non torna.
// 2. Poi passano le buste della chat già chiuse (`{t:'env', e: busta}`), e un `{t:'ping'}` ogni tanto. Chi riceve un
//    ping risponde subito `{t:'ping', r:1}` (2/12): così un telefono con l'app in secondo piano, che non ha i suoi
//    timer ma sente ancora la presa, resta collegato. Le versioni di prima leggono la risposta come un ping qualsiasi.
// 3. Rete del team (2/12, mappa 5): `{t:'sync', l: corsia, e: busta}` porta i dati dell'app e il ponte della chat.
//    Chi scrive tiene una coda a corsie per collegamento (`utils/sync/lanes.ts`): una cornice per volta.
// 4. Cornici binarie (4/12): chi ha l'app nuova lo dice nel suo `hi` con `b:1` (le versioni di prima ignorano il campo).
//    Dopo la stretta di mano, verso chi ha detto `b:1`, le buste della rete del team passano come byte:
//    `[0][lunghezza, 4 byte][1][corsia][chiave di chi manda, 32 byte][numero, 24 byte][cifrato]`. Il primo byte 0 non
//    può cominciare una riga JSON (comincia con `{`): chi legge (`FrameReader`) riconosce le due cose nella stessa presa.
//    Verso un'app di prima tutto resta in righe JSON come allora.
// 5. Versione del protocollo (4/12, settima prova): nel `hi` c'è anche `p`, il livello di chi manda (`proto.ts`). I due
//    usano il più basso. `v` resta 1 per sempre: le app di prima rifiutano un `hi` con un altro `v`.
// Chi è dall'altra parte non è ancora detto che sia del team: lo decide il motore della chat aprendo le buste.
import { Buffer } from 'buffer';
import { isLane, type Lane } from '../sync/lanes';
import { keyBytes, open, randomId, seal, sharedKey, type RandomBytes } from './crypto';
import { BIN_ENVELOPE_MAX, parseEnvelope } from './wire';
import type { BinEnvelope, Envelope, PeerId } from './types';
import { isPeerId } from './crypto';
import { NET_PROTO, cleanProto } from './proto';

export const LAN_VERSION = 1;
/** una riga più lunga di così chiude il collegamento */
export const MAX_LINE = 64_000;

export type LanFrame =
  /** `b`: so leggere le cornici binarie (4/12); `p`: il mio livello del protocollo (`proto.ts`), assente nelle app di prima */
  | { t: 'hi'; v: number; k: PeerId; n: string; b?: 1; p?: number }
  | { t: 'proof'; n: string; c: string }
  | { t: 'env'; e: Envelope }
  /** rete del team (mappa 5, 2/12): busta dei dati o del ponte, con la sua corsia (0-5, `utils/sync/lanes.ts`); le
   *  versioni di prima la ignorano */
  | { t: 'sync'; l: Lane; e: Envelope }
  | { t: 'ping'; r?: 1 };

const NONCE = /^[A-Za-z0-9_-]{16,64}$/;

/** Legge una riga; null se non è una cornice valida. */
export function parseFrame(line: string): LanFrame | null {
  let r: Record<string, unknown>;
  try {
    const v = JSON.parse(line);
    if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
    r = v;
  } catch { return null; }
  if (r.t === 'hi') {
    if (r.v !== LAN_VERSION || !isPeerId(r.k) || typeof r.n !== 'string' || !NONCE.test(r.n)) return null;
    // `p` rotto o strano: come assente, il saluto resta buono
    const p = cleanProto(r.p);
    return { t: 'hi', v: LAN_VERSION, k: r.k, n: r.n, ...(r.b === 1 && { b: 1 as const }), ...(p !== undefined && { p }) };
  }
  if (r.t === 'proof') {
    if (typeof r.n !== 'string' || typeof r.c !== 'string' || r.n.length > 64 || r.c.length > 1000) return null;
    return { t: 'proof', n: r.n, c: r.c };
  }
  if (r.t === 'env') {
    const e = parseEnvelope(r.e);
    return e ? { t: 'env', e } : null;
  }
  if (r.t === 'sync') {
    const e = parseEnvelope(r.e);
    const l = r.l;
    return e && isLane(l) ? { t: 'sync', l, e } : null;
  }
  if (r.t === 'ping') return r.r === 1 ? { t: 'ping', r: 1 } : { t: 'ping' };
  return null;
}

export const frameLine = (f: LanFrame): string => `${JSON.stringify(f)}\n`;

/** Raccoglie i pezzi che arrivano dalla presa e restituisce le righe intere. `overflow`: riga troppo lunga. */
export class LineReader {
  private buf = '';
  overflow = false;
  push(chunk: string): string[] {
    this.buf += chunk;
    const lines: string[] = [];
    let i = this.buf.indexOf('\n');
    while (i >= 0) {
      const line = this.buf.slice(0, i).trim();
      this.buf = this.buf.slice(i + 1);
      if (line.length > MAX_LINE) { this.overflow = true; return lines; }
      if (line) lines.push(line);
      i = this.buf.indexOf('\n');
    }
    if (this.buf.length > MAX_LINE) this.overflow = true;
    return lines;
  }
}

/** Il mio saluto: `b:1` per le app del 4/12 mattina, `p` per quelle da qui in poi. */
export const hiFrame = (myId: PeerId, nonce: string): LanFrame => ({ t: 'hi', v: LAN_VERSION, k: myId, n: nonce, b: 1, p: NET_PROTO });

export function makeHi(myId: PeerId, random: RandomBytes): { frame: LanFrame; nonce: string } {
  const nonce = randomId(random, 18);
  return { frame: hiFrame(myId, nonce), nonce };
}

// ---------------------------------------------------------------------------
// Cornici binarie (4/12)
// ---------------------------------------------------------------------------
/** primo byte di una cornice binaria (una riga JSON comincia con `{`) */
export const BIN_FRAME = 0;
/** tipo della cornice binaria: busta della rete del team */
export const BIN_SYNC = 1;
const BIN_HEAD = 5;
const SYNC_HEAD = 2 + 32 + 24;
/** byte di una cornice binaria al massimo (oltre si chiude il collegamento) */
export const MAX_BIN = SYNC_HEAD + BIN_ENVELOPE_MAX + 64;

/** Cornice binaria con una busta della rete del team. `from`: la mia chiave pubblica in byte (32). */
export function binSyncFrame(lane: Lane, from: Uint8Array, env: BinEnvelope): Uint8Array {
  const len = SYNC_HEAD + env.c.length;
  const out = new Uint8Array(BIN_HEAD + len);
  out[0] = BIN_FRAME;
  out[1] = (len >>> 24) & 255;
  out[2] = (len >>> 16) & 255;
  out[3] = (len >>> 8) & 255;
  out[4] = len & 255;
  out[5] = BIN_SYNC;
  out[6] = lane;
  out.set(from, 7);
  out.set(env.n, 7 + 32);
  out.set(env.c, 7 + 32 + 24);
  return out;
}

/** Legge il corpo di una cornice binaria (senza i 5 byte di testa). `from`: la chiave di chi è dall'altra parte, già
 *  verificata con la stretta di mano; la busta deve venire da lui. null se non torna. */
export function parseBinSync(body: Uint8Array, from: PeerId, fromKey: Uint8Array): { lane: Lane; env: BinEnvelope } | null {
  if (body.length < SYNC_HEAD + 16 || body[0] !== BIN_SYNC) return null;
  const lane = body[1];
  if (!isLane(lane) || fromKey.length !== 32) return null;
  for (let i = 0; i < 32; i += 1) if (body[2 + i] !== fromKey[i]) return null;
  const c = body.subarray(SYNC_HEAD);
  if (c.length > BIN_ENVELOPE_MAX) return null;
  return { lane, env: { v: 1, f: from, n: body.subarray(2 + 32, SYNC_HEAD), c } };
}

/** La chiave pubblica in byte (per le cornici binarie); null se non è una chiave. */
export const peerKeyBytes = (id: PeerId): Uint8Array | null => keyBytes(id);

/** Testo di una riga: quasi sempre ASCII (JSON con base64), letto senza passare da un decodificatore lento. */
function lineText(b: Uint8Array): string {
  let ascii = true;
  for (let i = 0; i < b.length; i += 1) if (b[i] > 127) { ascii = false; break; }
  if (!ascii) return Buffer.from(b.buffer as ArrayBuffer, b.byteOffset, b.length).toString('utf8');
  let out = '';
  for (let i = 0; i < b.length; i += 8192) out += String.fromCharCode.apply(null, b.subarray(i, i + 8192) as unknown as number[]);
  return out;
}

/** Posizione del byte `v` tra `from` (compreso) e `end` (escluso); -1 se non c'è. */
function indexOfByte(b: Uint8Array, v: number, from: number, end: number): number {
  const i = b.indexOf(v, from);
  return i >= 0 && i < end ? i : -1;
}

export type ReadItem = { line: string } | { bin: Uint8Array };

/**
 * Raccoglie i byte che arrivano dalla presa e restituisce righe intere e cornici binarie, nell'ordine. `overflow`: riga
 * o cornice troppo lunga (il collegamento va chiuso).
 */
export class FrameReader {
  private buf = new Uint8Array(0);
  private len = 0;
  overflow = false;
  push(chunk: Uint8Array): ReadItem[] {
    const items: ReadItem[] = [];
    if (this.overflow) return items;
    if (this.len + chunk.length > this.buf.length) {
      const next = new Uint8Array(Math.max(this.len + chunk.length, this.buf.length * 2, 4096));
      next.set(this.buf.subarray(0, this.len));
      this.buf = next;
    }
    this.buf.set(chunk, this.len);
    this.len += chunk.length;
    let at = 0;
    while (at < this.len) {
      const first = this.buf[at];
      if (first === 10 || first === 13 || first === 32 || first === 9) { at += 1; continue; }
      if (first === BIN_FRAME) {
        if (this.len - at < BIN_HEAD) break;
        const size = ((this.buf[at + 1] << 24) | (this.buf[at + 2] << 16) | (this.buf[at + 3] << 8) | this.buf[at + 4]) >>> 0;
        if (size > MAX_BIN) { this.overflow = true; return items; }
        if (this.len - at < BIN_HEAD + size) break;
        // copia: il buffer interno si riusa
        items.push({ bin: this.buf.slice(at + BIN_HEAD, at + BIN_HEAD + size) });
        at += BIN_HEAD + size;
        continue;
      }
      // solo tra i byte arrivati: oltre `len` il buffer (riusato) ha ancora i byte di prima
      const nl = indexOfByte(this.buf, 10, at, this.len);
      if (nl < 0) {
        if (this.len - at > MAX_LINE) { this.overflow = true; return items; }
        break;
      }
      if (nl - at > MAX_LINE) { this.overflow = true; return items; }
      const line = lineText(this.buf.subarray(at, nl)).trim();
      if (line) items.push({ line });
      at = nl + 1;
    }
    if (at > 0) {
      this.buf.copyWithin(0, at, this.len);
      this.len -= at;
    }
    return items;
  }
}

const proofText = (prover: PeerId, verifier: PeerId, proverNonce: string, verifierNonce: string) =>
  `sf-lan-v1|${prover}|${verifier}|${proverNonce}|${verifierNonce}`;

/** La mia prova per l'altro: `myNonce` è quello che gli ho mandato io, `theirNonce` quello che mi ha mandato lui. */
export function makeProof(myId: PeerId, mySecret: string, theirId: PeerId, myNonce: string, theirNonce: string, random: RandomBytes): LanFrame | null {
  const key = sharedKey(theirId, mySecret);
  if (!key) return null;
  const { n, c } = seal(proofText(myId, theirId, myNonce, theirNonce), key, random);
  return { t: 'proof', n, c };
}

/** La prova dell'altro è giusta? (`theirNonce`: quello che mi ha mandato lui; `myNonce`: quello che gli ho mandato io.) */
export function checkProof(proof: Extract<LanFrame, { t: 'proof' }>, myId: PeerId, mySecret: string, theirId: PeerId, myNonce: string, theirNonce: string): boolean {
  if (theirId === myId) return false;
  const key = sharedKey(theirId, mySecret);
  if (!key) return false;
  return open(proof.n, proof.c, key) === proofText(theirId, myId, theirNonce, myNonce);
}

// ---------------------------------------------------------------------------
// Dove cercare i colleghi sul Wi-Fi
// ---------------------------------------------------------------------------
const IPV4 = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;

/** Il mio indirizzo è di una rete privata? (Solo lì si cerca.) */
export function isPrivateIp(ip: unknown): ip is string {
  if (typeof ip !== 'string') return false;
  const m = IPV4.exec(ip);
  if (!m) return false;
  const [a, b, , d] = m.slice(1).map(Number);
  if (m.slice(1).some((x) => Number(x) > 255) || d === 0 || d === 255) return false;
  return a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
}

/** Gli altri indirizzi della mia rete (le ultime cifre da 1 a 254, me escluso), prima quelli vicini al mio. */
export function subnetCandidates(myIp: string): string[] {
  if (!isPrivateIp(myIp)) return [];
  const parts = myIp.split('.').map(Number);
  const base = parts.slice(0, 3).join('.');
  const mine = parts[3];
  const out: string[] = [];
  for (let step = 1; step < 254; step += 1) {
    for (const d of [mine - step, mine + step]) if (d >= 1 && d <= 254) out.push(`${base}.${d}`);
  }
  return out;
}

/** `ip:porta` → parti; null se non torna. */
export function splitAddr(addr: string): { host: string; port: number } | null {
  const i = addr.lastIndexOf(':');
  if (i <= 0) return null;
  const host = addr.slice(0, i);
  const port = Number(addr.slice(i + 1));
  if (!isPrivateIp(host) || !Number.isInteger(port) || port < 1024 || port > 65535) return null;
  return { host, port };
}
