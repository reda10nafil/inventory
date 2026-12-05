// Rete del team (NET1, 2 dicembre 2026): ciò che viaggia tra i telefoni per tenere uguali i dati dell'app e per fare da
// ponte. Ogni cosa parte chiusa in una busta `nacl.box` per UN collega (la stessa della chat, `utils/chat/crypto.ts`):
// sul trasporto si vedono solo la chiave pubblica di chi manda e il cifrato. Qui si controlla e si taglia quello che
// arriva, prima di usarlo. Funzioni pure.
import { isPeerId, utf8Text } from '../chat/crypto';
import { parseEnvelope } from '../chat/wire';
import type { Envelope, PeerId } from '../chat/types';
import { isHlc } from './hlc';
import type { Op, Vec } from './replica';
import { LANE, type Lane } from './lanes';
import { parseBench, type BenchResult } from './bench';
import { isVideoUri } from '../photos';

export type { Lane };

/** Un collega che raggiungo direttamente (`n`: da internet). */
export interface Reach { p: PeerId; n?: 1 }

/**
 * Come sta un telefono, detto da lui ai colleghi nel `have` (la schermata della rete del titolare): cornici in coda per
 * corsia, attesa della più vecchia, modifiche al minuto mandate e arrivate, andata e ritorno verso chi raggiunge
 * (`[primi 11 caratteri del collega, ms, 1 se da internet, secondi da quando l'ho sentito io direttamente]`; il quarto
 * dal 5/12 sera, chi ha l'app di prima non lo manda).
 */
/** `wl` (4/12 notte): il collegamento Wi-Fi di chi manda, per la prova di velocità: [standard, Mbit/s del collegamento,
 *  massimo del collegamento, MHz, segnale 0-100, standard migliore che il dispositivo sa fare]; -1 dove non si sa. */
export type WireLink = [number, number, number, number, number, number];
export interface PeerStats { q: number[]; w: number; o: number; i: number; rt: [string, number, 0 | 1, number?][]; wl?: WireLink }

interface Base { s: PeerId; r: PeerId }
export type SyncPayload = Base & (
  /** il mio vettore e chi raggiungo; `off`: non prendo ancora dati (prima unione non scelta); `re`: è una risposta */
  | { t: 'have'; vec: Vec; reach: Reach[]; off?: 1; re?: 1; st?: PeerStats }
  /** modifiche: intere (`whole`, appena fatte o girate) o pezzi di un giro di recupero (`pass`); `d`: ms dal tocco a
   *  quando sono partite, misurati da chi le ha fatte (per i tempi per tappa) */
  | { t: 'ops'; ops: Op[]; whole?: 1; pass?: string; d?: number }
  /** misura dell'andata e ritorno: `a` è l'ora di chi chiede, torna uguale nella risposta `po` */
  | { t: 'pi'; a: number }
  | { t: 'po'; a: number }
  /** fine del giro di recupero `pass`: erano `n` pacchetti; chi li ha presi tutti unisce `vec` al suo */
  | { t: 'end'; pass: string; n: number; vec: Vec }
  /** ponte, a chi gira: consegna questa busta della chat a `to` (`net`: un tratto è già passato da internet) */
  | { t: 'fw'; to: PeerId; e: Envelope; net?: 1 }
  /** ponte, a chi riceve: una busta della chat girata da questo collega */
  | { t: 'fwd'; e: Envelope; net?: 1 }
  /** foto (T9, solo Wi-Fi): mi manca il file `u` (stesso percorso nell'app dei due telefoni). `b`: so leggere i pezzi in
   *  binario (`fbin`, 3/12); `h`: quante volte mi hanno già mandato da un altro collega (`fgo`) */
  | { t: 'fget'; u: string; b?: 1; h?: number; v?: 1 }
  /** foto: pezzo `i` di `n` del file `u`, in base64 (corsia 3) */
  | { t: 'fpart'; u: string; i: number; n: number; d: string }
  /** foto: non ce l'ho */
  | { t: 'fno'; u: string }
  /** foto in binario (3/12): pezzo `i` di `n`, byte veri (busta chiusa una volta sola, vedi `parseFileBin`) */
  | { t: 'fbin'; u: string; i: number; n: number; d: Uint8Array }
  /** foto: l'ho presa tutta e scritta (chi me l'ha data può mandare altri da me) */
  | { t: 'fok'; u: string }
  /** foto: sono occupato a darla, chiedila a `to`, che ce l'ha già */
  | { t: 'fgo'; u: string; to: PeerId }
  /** prova di velocità (3/12): `a` numero della prova, `k` strada su cui rispondere, `z` riempitivo (per la velocità) */
  /** `w` (4/12 notte): rispondimi con un riempitivo di `w` caratteri (velocità in arrivo; le app di prima non lo fanno) */
  | { t: 'sp'; a: number; k: 'lan' | 'net'; z?: string; h?: 1; w?: number }
  /** risposta alla prova: stessa `a`, byte del riempitivo arrivati; `z`: il riempitivo chiesto con `w` */
  | { t: 'sq'; a: number; b: number; z?: string }
  /** prova di velocità (4/12): misura sul tuo telefono quanto costa una busta (`utils/sync/bench.ts`) e dimmelo */
  | { t: 'bq'; a: number }
  /** risposta: i numeri della misura (le app di prima non rispondono) */
  | { t: 'br'; a: number; m: BenchResult }
);

export const SYNC_LIMITS = {
  /** byte del testo dentro una busta (la busta chiusa resta sotto i 62.000 caratteri di `LIMITS.envelope`) */
  payload: 40_000,
  ops: 2_000,
  reach: 100,
  vec: 200,
  coll: 40,
  row: 200,
  /** caratteri base64 di un pezzo di foto (la busta chiusa resta sotto il limite) */
  chunk: 24_000,
  /** pezzi di una foto al massimo (circa 6 MB) */
  parts: 340,
  /** byte di un pezzo di foto in binario (multiplo di 3; la busta chiusa resta sotto i 62.000 caratteri) */
  binChunk: 45_000,
  /** pezzi in binario al massimo (circa 6 MB) */
  binParts: 140,
  /** pezzi in binario al massimo per un video (4/12, circa 45 MB): letti e scritti a pezzi sul disco (`engine.ts`) */
  videoParts: 1_000,
  /** quante volte una richiesta di foto si manda avanti (`fgo`) */
  hops: 3,
  uri: 400,
} as const;

/** Un file dell'app (foto): `file://`, senza `..`, senza parametri. */
export const isAppFileUri = (u: unknown): u is string =>
  typeof u === 'string' && u.length <= SYNC_LIMITS.uri && /^file:\/\/\/[^?#\\]+$/.test(u) && !u.split('/').includes('..');
const B64 = /^[A-Za-z0-9+/]*={0,2}$/;

const COLL = /^[a-z][a-z0-9_]{0,39}$/;
const PASS = /^[A-Za-z0-9_-]{6,40}$/;
const NODE = /^[A-Za-z0-9_-]{4,16}$/;

export function parseVec(v: unknown): Vec | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const out: Vec = {};
  const entries = Object.entries(v as Record<string, unknown>);
  if (entries.length > SYNC_LIMITS.vec) return null;
  for (const [node, s] of entries) {
    if (!NODE.test(node) || typeof s !== 'number' || !Number.isInteger(s) || s < 0) return null;
    if (s > 0) out[node] = s;
  }
  return out;
}

export function parseOp(v: unknown): Op | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const o = v as Record<string, unknown>;
  if (typeof o.s !== 'number' || !Number.isInteger(o.s) || o.s < 1 || !isHlc(o.h)) return null;
  if (typeof o.c !== 'string' || !COLL.test(o.c)) return null;
  if (typeof o.r !== 'string' || !o.r || o.r.length > SYNC_LIMITS.row) return null;
  if (!o.f || typeof o.f !== 'object' || Array.isArray(o.f)) return null;
  const f = o.f as Record<string, unknown>;
  if (!Object.keys(f).length || Object.keys(f).some((k) => k === '__proto__' || k === 'constructor' || k === 'prototype')) return null;
  if ('_del' in f && typeof f._del !== 'boolean') return null;
  return { s: o.s, h: o.h as string, c: o.c, r: o.r, f };
}

const num = (x: unknown, max: number): number | null => (typeof x === 'number' && Number.isFinite(x) && x >= 0 && x <= max ? x : null);

export function parseStats(v: unknown): PeerStats | undefined {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return undefined;
  const o = v as Record<string, unknown>;
  const q = Array.isArray(o.q) ? o.q.slice(0, 6).map((x) => num(x, 1e7) ?? 0) : [];
  const rt: PeerStats['rt'] = [];
  if (Array.isArray(o.rt)) {
    for (const x of o.rt.slice(0, SYNC_LIMITS.reach)) {
      if (!Array.isArray(x) || typeof x[0] !== 'string' || !NODE.test(x[0])) continue;
      const ms = num(x[1], 600_000);
      if (ms === null) continue;
      const age = num(x[3], 86_400);
      rt.push(age === null ? [x[0], Math.round(ms), x[2] === 1 ? 1 : 0] : [x[0], Math.round(ms), x[2] === 1 ? 1 : 0, Math.round(age)]);
    }
  }
  const wl = Array.isArray(o.wl) && o.wl.length === 6 && o.wl.every((x) => typeof x === 'number' && Number.isFinite(x) && x >= -1 && x <= 100_000)
    ? o.wl.map((x) => Math.round(x as number)) as WireLink : undefined;
  return { q, w: Math.round(num(o.w, 1e9) ?? 0), o: Math.round(num(o.o, 1e9) ?? 0), i: Math.round(num(o.i, 1e9) ?? 0), rt, ...(wl && { wl }) };
}

function parseReach(v: unknown): Reach[] {
  if (!Array.isArray(v)) return [];
  const out: Reach[] = [];
  for (const x of v.slice(0, SYNC_LIMITS.reach)) {
    if (!x || typeof x !== 'object') continue;
    const p = (x as Record<string, unknown>).p;
    if (isPeerId(p) && !out.some((r) => r.p === p)) out.push((x as Record<string, unknown>).n === 1 ? { p, n: 1 } : { p });
  }
  return out;
}

export function parseSyncPayload(json: string): SyncPayload | null {
  let r: Record<string, unknown>;
  try {
    const parsed = JSON.parse(json);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    r = parsed;
  } catch { return null; }
  if (!isPeerId(r.s) || !isPeerId(r.r)) return null;
  const base = { s: r.s, r: r.r };
  switch (r.t) {
    case 'have': {
      const vec = parseVec(r.vec);
      if (!vec) return null;
      const st = parseStats(r.st);
      return { ...base, t: 'have', vec, reach: parseReach(r.reach), ...(r.off === 1 && { off: 1 as const }), ...(r.re === 1 && { re: 1 as const }), ...(st && { st }) };
    }
    case 'ops': {
      if (!Array.isArray(r.ops) || r.ops.length > SYNC_LIMITS.ops) return null;
      const ops: Op[] = [];
      for (const x of r.ops) { const op = parseOp(x); if (op) ops.push(op); }
      if (r.pass !== undefined && (typeof r.pass !== 'string' || !PASS.test(r.pass))) return null;
      const d = num(r.d, 600_000);
      return { ...base, t: 'ops', ops, ...(r.whole === 1 && { whole: 1 as const }), ...(typeof r.pass === 'string' && { pass: r.pass }), ...(d !== null && { d }) };
    }
    case 'pi':
    case 'po': {
      const a = num(r.a, Number.MAX_SAFE_INTEGER);
      return a === null ? null : { ...base, t: r.t, a };
    }
    case 'end': {
      const vec = parseVec(r.vec);
      if (!vec || typeof r.pass !== 'string' || !PASS.test(r.pass) || typeof r.n !== 'number' || !Number.isInteger(r.n) || r.n < 0) return null;
      return { ...base, t: 'end', pass: r.pass, n: r.n, vec };
    }
    case 'fw': {
      const e = parseEnvelope(r.e);
      if (!e || !isPeerId(r.to)) return null;
      return { ...base, t: 'fw', to: r.to, e, ...(r.net === 1 && { net: 1 as const }) };
    }
    case 'fwd': {
      const e = parseEnvelope(r.e);
      if (!e) return null;
      return { ...base, t: 'fwd', e, ...(r.net === 1 && { net: 1 as const }) };
    }
    case 'fget': {
      if (!isAppFileUri(r.u)) return null;
      const h = typeof r.h === 'number' && Number.isInteger(r.h) && r.h > 0 && r.h <= SYNC_LIMITS.hops ? r.h : undefined;
      return { ...base, t: 'fget', u: r.u, ...(r.b === 1 && { b: 1 as const }), ...(h !== undefined && { h }), ...(r.v === 1 && { v: 1 as const }) };
    }
    case 'fno':
    case 'fok':
      return isAppFileUri(r.u) ? { ...base, t: r.t, u: r.u } : null;
    case 'fgo':
      return isAppFileUri(r.u) && isPeerId(r.to) ? { ...base, t: 'fgo', u: r.u, to: r.to } : null;
    case 'sp': {
      const a = num(r.a, Number.MAX_SAFE_INTEGER);
      if (a === null || (r.k !== 'lan' && r.k !== 'net') || (r.z !== undefined && (typeof r.z !== 'string' || r.z.length > SYNC_LIMITS.payload))) return null;
      const w = num(r.w, SYNC_LIMITS.payload - 1_000);
      return { ...base, t: 'sp', a, k: r.k, ...(typeof r.z === 'string' && { z: r.z }), ...(r.h === 1 && { h: 1 as const }), ...(w !== null && w > 0 && { w: Math.round(w) }) };
    }
    case 'bq': {
      const a = num(r.a, Number.MAX_SAFE_INTEGER);
      return a === null ? null : { ...base, t: 'bq', a };
    }
    case 'br': {
      const a = num(r.a, Number.MAX_SAFE_INTEGER);
      const m = parseBench(r.m);
      return a === null || !m ? null : { ...base, t: 'br', a, m };
    }
    case 'sq': {
      const a = num(r.a, Number.MAX_SAFE_INTEGER);
      const b = num(r.b, 1e7);
      if (r.z !== undefined && (typeof r.z !== 'string' || r.z.length > SYNC_LIMITS.payload)) return null;
      return a === null || b === null ? null : { ...base, t: 'sq', a, b, ...(typeof r.z === 'string' && { z: r.z }) };
    }
    case 'fpart': {
      const { i, n, d } = r;
      if (!isAppFileUri(r.u) || typeof d !== 'string' || d.length > SYNC_LIMITS.chunk || !B64.test(d)) return null;
      if (typeof n !== 'number' || !Number.isInteger(n) || n < 1 || n > SYNC_LIMITS.parts) return null;
      if (typeof i !== 'number' || !Number.isInteger(i) || i < 0 || i >= n) return null;
      return { ...base, t: 'fpart', u: r.u, i, n, d };
    }
    default:
      return null;
  }
}

/** Primo byte di una busta in binario (un testo JSON comincia con `{`). */
export const BIN_MAGIC = 1;

/**
 * Pezzo di foto in binario (3/12): prima c'erano due base64 uno dentro l'altro (la foto, poi la busta), 1,8 volte il
 * peso. Ora dentro la busta ci sono `[1][lunghezza testata, 2 byte][testata JSON][byte della foto]`.
 */
export function fileBinBytes(header: object, data: Uint8Array, utf8: (s: string) => Uint8Array): Uint8Array {
  const h = utf8(JSON.stringify(header));
  const out = new Uint8Array(3 + h.length + data.length);
  out[0] = BIN_MAGIC;
  out[1] = (h.length >> 8) & 255;
  out[2] = h.length & 255;
  out.set(h, 3);
  out.set(data, 3 + h.length);
  return out;
}

/** Legge un pezzo di foto in binario già aperto; null se non torna. */
export function parseFileBin(raw: Uint8Array): Extract<SyncPayload, { t: 'fbin' }> | null {
  if (raw.length < 3 || raw[0] !== BIN_MAGIC) return null;
  const len = (raw[1] << 8) | raw[2];
  if (len < 2 || 3 + len > raw.length) return null;
  let r: Record<string, unknown>;
  try {
    const v = JSON.parse(utf8Text(raw.subarray(3, 3 + len)));
    if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
    r = v;
  } catch { return null; }
  const d = raw.subarray(3 + len);
  const { i, n } = r;
  if (r.t !== 'fbin' || !isPeerId(r.s) || !isPeerId(r.r) || !isAppFileUri(r.u) || d.length > SYNC_LIMITS.binChunk) return null;
  const most = isVideoUri(r.u) ? SYNC_LIMITS.videoParts : SYNC_LIMITS.binParts;
  if (typeof n !== 'number' || !Number.isInteger(n) || n < 1 || n > most) return null;
  if (typeof i !== 'number' || !Number.isInteger(i) || i < 0 || i >= n) return null;
  return { s: r.s, r: r.r, t: 'fbin', u: r.u, i, n, d };
}

/** Corsia delle modifiche appena fatte: tutte nella corsia delle schede (anche la Cronologia, leggera e importante). */
export const laneOf = (_coll: string): Lane => LANE.data;

/** Divide le modifiche in pacchetti che stanno in una busta (`size`: byte di una modifica scritta). Una modifica troppo
 *  grande da sola non parte (si conta in `tooBig`). */
export function batches(ops: readonly Op[], size: (op: Op) => number, max = SYNC_LIMITS.payload - 600): { groups: Op[][]; tooBig: number } {
  const groups: Op[][] = [];
  let cur: Op[] = [];
  let used = 0;
  let tooBig = 0;
  for (const op of ops) {
    const n = size(op) + 1;
    if (n > max) { tooBig += 1; continue; }
    if (cur.length && (used + n > max || cur.length >= SYNC_LIMITS.ops)) { groups.push(cur); cur = []; used = 0; }
    cur.push(op);
    used += n;
  }
  if (cur.length) groups.push(cur);
  return { groups, tooBig };
}

export type { Envelope, PeerId };
