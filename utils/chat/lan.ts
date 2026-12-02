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
// Chi è dall'altra parte non è ancora detto che sia del team: lo decide il motore della chat aprendo le buste.
import { isLane, type Lane } from '../sync/lanes';
import { open, randomId, seal, sharedKey, type RandomBytes } from './crypto';
import { parseEnvelope } from './wire';
import type { Envelope, PeerId } from './types';
import { isPeerId } from './crypto';

export const LAN_VERSION = 1;
/** una riga più lunga di così chiude il collegamento */
export const MAX_LINE = 64_000;

export type LanFrame =
  | { t: 'hi'; v: number; k: PeerId; n: string }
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
    return { t: 'hi', v: LAN_VERSION, k: r.k, n: r.n };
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

export function makeHi(myId: PeerId, random: RandomBytes): { frame: LanFrame; nonce: string } {
  const nonce = randomId(random, 18);
  return { frame: { t: 'hi', v: LAN_VERSION, k: myId, n: nonce }, nonce };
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
