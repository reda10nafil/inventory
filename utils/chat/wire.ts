// Chat (ticket 37): ciò che arriva da fuori si controlla e si taglia qui, prima di usarlo. Funzioni pure.
// - la busta del trasporto (`Envelope`), il contenuto aperto (`Payload`);
// - il codice d'invito nel team (QR, testo o link): `SFTEAM1.<chiave del titolare>.<invito>.<team>.<titolare>.<indirizzi>`;
// - gli indirizzi sul Wi-Fi del negozio (`ip:porta`, solo reti private).
// Il codice `SFCHAT1` della prima versione (collegamento a due col QR) non si legge più: dal 2/12 si entra nel team.
import { Buffer } from 'buffer';
import { b64, isPeerId, unb64, utf8Bytes } from './crypto';
import { isTeamRole } from './team';
import { cleanProto } from './proto';
import { normalizePermissions } from '../roles';
import type { AnyEnvelope, BinEnvelope, Envelope, Payload, PeerId, RemoteGrant, TeamMember, TeamPerms, TeamRequest, TeamWire } from './types';

export const LIMITS = {
  text: 4000,
  name: 40,
  groupName: 40,
  /** caratteri della busta (un testo di 4000 caratteri cifrato sta sotto i 25.000; una foto di 44.000 sotto i 60.000);
   *  sta in una riga del Wi-Fi (`MAX_LINE` di `lan.ts`, 64.000) */
  envelope: 62_000,
  /** foto del profilo che viaggia (ci sta in una busta); più grande resta solo sul suo telefono */
  photo: 44_000,
  members: 100,
  ids: 500,
  /** messaggi tenuti per conversazione su questo telefono */
  perConversation: 1000,
  inviteMs: 24 * 60 * 60 * 1000,
  teamName: 40,
  /** indirizzi sul Wi-Fi di un telefono */
  addrs: 4,
} as const;

const ID = /^[A-Za-z0-9_-]{6,64}$/;
const isId = (v: unknown): v is string => typeof v === 'string' && ID.test(v);
/** Foto del profilo che può viaggiare: `data:image/jpeg|png|webp;base64,…` entro `LIMITS.photo`. */
export const isWirePhoto = (v: unknown): v is string =>
  typeof v === 'string' && v.length <= LIMITS.photo && /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(v);
const isTime = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0;

/** Nome pulito: senza caratteri di controllo, spazi doppi, a capo; tagliato. */
export function cleanName(v: unknown, max: number = LIMITS.name): string {
  if (typeof v !== 'string') return '';
  // eslint-disable-next-line no-control-regex
  return v.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
}

/** Testo di un messaggio: senza spazi ai bordi, tagliato; '' se non è testo. */
export function cleanText(v: unknown): string {
  if (typeof v !== 'string') return '';
  // eslint-disable-next-line no-control-regex
  return v.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim().slice(0, LIMITS.text);
}

export function parseEnvelope(raw: unknown): Envelope | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  if (r.v !== 1 || !isPeerId(r.f)) return null;
  if (typeof r.n !== 'string' || typeof r.c !== 'string') return null;
  if (r.n.length > 64 || r.c.length > LIMITS.envelope) return null;
  return { v: 1, f: r.f, n: r.n, c: r.c };
}

/** Byte del cifrato di una busta in byte al massimo (come `LIMITS.envelope` in base64: 62.000 × 3/4). */
export const BIN_ENVELOPE_MAX = Math.floor((LIMITS.envelope * 3) / 4);

export const isBinEnvelope = (e: AnyEnvelope): e is BinEnvelope => e.c instanceof Uint8Array;

/** La busta come viaggia in JSON (internet, app di prima): byte → base64url. */
export function wireEnvelope(e: AnyEnvelope): Envelope {
  return isBinEnvelope(e) ? { v: 1, f: e.f, n: b64(e.n), c: b64(e.c) } : e;
}

/** Busta della rete del team, in JSON (base64url) o già in byte (Wi-Fi, 4/12); null se non torna. */
export function parseAnyEnvelope(raw: unknown): AnyEnvelope | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  if (r.n instanceof Uint8Array || r.c instanceof Uint8Array) {
    if (r.v !== 1 || !isPeerId(r.f) || !(r.n instanceof Uint8Array) || !(r.c instanceof Uint8Array)) return null;
    if (r.n.length !== 24 || r.c.length < 16 || r.c.length > BIN_ENVELOPE_MAX) return null;
    return { v: 1, f: r.f, n: r.n, c: r.c };
  }
  return parseEnvelope(raw);
}

export function parsePayload(json: string): Payload | null {
  let r: Record<string, unknown>;
  try {
    const parsed = JSON.parse(json);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    r = parsed;
  } catch { return null; }
  if (!isPeerId(r.s) || !isPeerId(r.r)) return null;
  const base = { s: r.s, r: r.r };
  switch (r.t) {
    case 'msg': {
      const text = cleanText(r.text);
      if (!isId(r.eid) || !isId(r.id) || !text || !isTime(r.at)) return null;
      if (r.conv !== '' && !isId(r.conv)) return null;
      return { ...base, t: 'msg', eid: r.eid, id: r.id, conv: r.conv as string, text, at: r.at, name: cleanName(r.name), ...(isId(r.re) && { re: r.re }) };
    }
    case 'read': {
      if (!isId(r.eid) || !Array.isArray(r.ids) || r.ids.length > LIMITS.ids || !r.ids.every(isId)) return null;
      if (r.conv !== '' && !isId(r.conv)) return null;
      return { ...base, t: 'read', eid: r.eid, conv: r.conv as string, ids: r.ids as string[] };
    }
    case 'pair':
      if (!isId(r.eid) || !isId(r.token)) return null;
      return { ...base, t: 'pair', eid: r.eid, token: r.token, name: cleanName(r.name) };
    case 'group': {
      if (!isId(r.eid) || !isId(r.gid) || !isPeerId(r.admin) || typeof r.rev !== 'number' || !Number.isInteger(r.rev) || r.rev < 1) return null;
      if (!Array.isArray(r.members) || r.members.length > LIMITS.members) return null;
      const members: { id: PeerId; name: string }[] = [];
      for (const m of r.members as unknown[]) {
        if (!m || typeof m !== 'object') return null;
        const id = (m as Record<string, unknown>).id;
        if (!isPeerId(id)) return null;
        if (!members.some((x) => x.id === id)) members.push({ id, name: cleanName((m as Record<string, unknown>).name) });
      }
      return { ...base, t: 'group', eid: r.eid, gid: r.gid, name: cleanName(r.name, LIMITS.groupName), admin: r.admin, members, rev: r.rev };
    }
    case 'ack':
      if (!Array.isArray(r.eids) || r.eids.length > LIMITS.ids || !r.eids.every(isId)) return null;
      return { ...base, t: 'ack', eids: r.eids as string[] };
    case 'hello': {
      const addrs = cleanAddrs(r.addrs);
      // `pv` rotto: come assente (il «ci sono» resta buono)
      const pv = cleanProto(r.pv);
      return { ...base, t: 'hello', name: cleanName(r.name), ...(r.back === true && { back: true }), ...(r.away === true && { away: true }), ...(addrs.length && { addrs }), ...(pv !== undefined && { pv }), ...((r.dev === 'phone' || r.dev === 'tablet' || r.dev === 'pc') && { dev: r.dev }) };
    }
    case 'join': {
      if (!isId(r.eid) || !isId(r.token)) return null;
      const addrs = cleanAddrs(r.addrs);
      return { ...base, t: 'join', eid: r.eid, token: r.token, name: cleanName(r.name), ...(addrs.length && { addrs }) };
    }
    case 'ask':
      if (!isId(r.eid)) return null;
      return { ...base, t: 'ask', eid: r.eid, name: cleanName(r.name) };
    case 'req': {
      const req = parseTeamRequest(r.req);
      if (!isId(r.eid) || !req) return null;
      return { ...base, t: 'req', eid: r.eid, req };
    }
    case 'code':
      if (!isId(r.eid) || !isId(r.token) || !isTime(r.exp)) return null;
      return { ...base, t: 'code', eid: r.eid, token: r.token, exp: r.exp };
    case 'photo': {
      if (!isId(r.eid) || !isTime(r.at) || typeof r.photo !== 'string') return null;
      if (r.photo !== '' && !isWirePhoto(r.photo)) return null;
      return { ...base, t: 'photo', eid: r.eid, photo: r.photo, at: r.at };
    }
    case 'roster': {
      const team = parseTeamWire(r.team);
      if (!isId(r.eid) || !team) return null;
      return { ...base, t: 'roster', eid: r.eid, team };
    }
    default:
      return null;
  }
}

// ---------------------------------------------------------------------------
// Indirizzi sul Wi-Fi del negozio
// ---------------------------------------------------------------------------
const ADDR = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3}):(\d{2,5})$/;

/** Un indirizzo `ip:porta` di una rete privata (10.x, 172.16-31.x, 192.168.x); null altrimenti. Un telefono non si
 *  collega mai a un indirizzo di internet letto da una busta o da un codice. */
export function cleanAddr(v: unknown): string | null {
  if (typeof v !== 'string') return null;
  const m = ADDR.exec(v.trim());
  if (!m) return null;
  const [a, b, c, d, port] = m.slice(1).map(Number);
  if ([a, b, c, d].some((x) => x > 255) || port < 1024 || port > 65535) return null;
  const isPrivate = a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
  if (!isPrivate || d === 0 || d === 255) return null;
  return `${a}.${b}.${c}.${d}:${port}`;
}

export function cleanAddrs(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  const out: string[] = [];
  for (const x of v) {
    const a = cleanAddr(x);
    if (a && !out.includes(a)) out.push(a);
    if (out.length >= LIMITS.addrs) break;
  }
  return out;
}

const isGrant = (v: unknown): v is RemoteGrant => v === 'no' || v === 'always' || isTime(v);

/** Tabella dei permessi che arriva da fuori: solo ruoli e azioni conosciuti, sì/no (il resto di partenza). */
export function cleanPerms(v: unknown): TeamPerms | undefined {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return undefined;
  return normalizePermissions(v) as unknown as TeamPerms;
}

export function parseTeamRequest(v: unknown): TeamRequest | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const r = v as Record<string, unknown>;
  switch (r.op) {
    case 'invite': return { op: 'invite' };
    case 'role': return isPeerId(r.id) && isTeamRole(r.role) && r.role !== 'titolare' ? { op: 'role', id: r.id, role: r.role } : null;
    case 'remove': return isPeerId(r.id) ? { op: 'remove', id: r.id } : null;
    case 'remote': return isPeerId(r.id) && isGrant(r.grant) ? { op: 'remote', id: r.id, grant: r.grant } : null;
    case 'perms': { const perms = cleanPerms(r.perms); return perms ? { op: 'perms', perms } : null; }
    default: return null;
  }
}

export function parseTeamWire(v: unknown): TeamWire | null {
  if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
  const r = v as Record<string, unknown>;
  if (!isId(r.id) || !isPeerId(r.owner) || typeof r.rev !== 'number' || !Number.isInteger(r.rev) || r.rev < 1) return null;
  if (!Array.isArray(r.members) || r.members.length > LIMITS.members) return null;
  const members: TeamMember[] = [];
  for (const raw of r.members as unknown[]) {
    if (!raw || typeof raw !== 'object') return null;
    const m = raw as Record<string, unknown>;
    if (!isPeerId(m.id) || !isTeamRole(m.role) || !isGrant(m.remote)) return null;
    if (members.some((x) => x.id === m.id)) continue;
    const addrs = cleanAddrs(m.addrs);
    members.push({
      id: m.id, name: cleanName(m.name), role: m.role, remote: m.remote, joinedAt: isTime(m.joinedAt) ? m.joinedAt : 1,
      ...(m.removed === true && { removed: true }), ...(addrs.length && { addrs }),
      ...(isTime(m.answeredAt) && { answeredAt: m.answeredAt }),
    });
  }
  // il titolare è sempre nell'elenco, col suo ruolo
  const owner = members.find((m) => m.id === r.owner);
  if (!owner || owner.removed || owner.role !== 'titolare') return null;
  const perms = cleanPerms(r.perms);
  return { id: r.id, name: cleanName(r.name, LIMITS.teamName), owner: r.owner, rev: r.rev, members, ...(perms && { perms }) };
}

// ---------------------------------------------------------------------------
// Codice d'invito nel team (QR, testo o link)
// ---------------------------------------------------------------------------
const TEAM_PREFIX = 'SFTEAM1';
const text64 = (s: string) => b64(utf8Bytes(s || ' '));
function untext64(part: string, max: number): string | null {
  const bytes = unb64(part);
  if (!bytes || bytes.length > max) return null;
  return Buffer.from(bytes).toString('utf8');
}

export interface TeamCode { owner: PeerId; token: string; team: string; ownerName: string; addrs: string[] }
export type CodeProblem = 'vuoto' | 'non-codice' | 'mio' | 'vecchio';
export type CodeCheck = { ok: true; code: TeamCode } | { ok: false; reason: CodeProblem };

export function buildTeamCode(code: TeamCode): string {
  return [TEAM_PREFIX, code.owner, code.token, text64(cleanName(code.team, LIMITS.teamName)), text64(cleanName(code.ownerName)),
    text64(cleanAddrs(code.addrs).join(','))].join('.');
}

/** Il link che apre l'app sull'invito (lo stesso codice dentro). */
export const teamLink = (code: string) => `syncroflow://team/join?code=${encodeURIComponent(code)}`;

/** Legge un codice letto dal QR, incollato, o un link con il codice dentro; `myId` per rifiutare il proprio. */
export function readTeamCode(text: unknown, myId?: PeerId): CodeCheck {
  let raw = typeof text === 'string' ? text.trim() : '';
  const inLink = /[?&]code=([^&\s]+)/.exec(raw);
  if (inLink) { try { raw = decodeURIComponent(inLink[1]); } catch { return { ok: false, reason: 'non-codice' }; } }
  raw = raw.replace(/\s+/g, '');
  if (!raw) return { ok: false, reason: 'vuoto' };
  const parts = raw.split('.');
  if (parts[0] === 'SFCHAT1') return { ok: false, reason: 'vecchio' };
  if (parts.length !== 6 || parts[0] !== TEAM_PREFIX || !isPeerId(parts[1]) || !isId(parts[2])) return { ok: false, reason: 'non-codice' };
  const team = untext64(parts[3], 400);
  const ownerName = untext64(parts[4], 400);
  const addrs = untext64(parts[5], 400);
  if (team === null || ownerName === null || addrs === null) return { ok: false, reason: 'non-codice' };
  if (myId && parts[1] === myId) return { ok: false, reason: 'mio' };
  return {
    ok: true,
    code: { owner: parts[1], token: parts[2], team: cleanName(team, LIMITS.teamName), ownerName: cleanName(ownerName), addrs: cleanAddrs(addrs.split(',')) },
  };
}

export function codeError(reason: CodeProblem): string {
  if (reason === 'vuoto') return 'Scrivi o incolla il codice dell\'invito.';
  if (reason === 'mio') return 'Questo è il tuo invito: va aperto sul telefono di chi entra nel team.';
  if (reason === 'vecchio') return 'È un codice della chat di prima. Chiedi al titolare un invito nel team.';
  return 'Non è un invito di Syncro Flow. Chiedi al titolare di mostrarlo di nuovo.';
}
