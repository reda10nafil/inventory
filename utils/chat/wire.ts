// Chat (ticket 37): ciò che arriva da fuori si controlla e si taglia qui, prima di usarlo. Funzioni pure.
// - la busta del trasporto (`Envelope`), il contenuto aperto (`Payload`);
// - il codice d'invito mostrato nel QR o scritto a mano: `SFCHAT1.<chiave pubblica>.<invito>.<nome>`.
import { Buffer } from 'buffer';
import { b64, isPeerId, unb64, utf8Bytes } from './crypto';
import type { Envelope, Payload, PeerId } from './types';

export const LIMITS = {
  text: 4000,
  name: 40,
  groupName: 40,
  /** caratteri della busta (un testo di 4000 caratteri cifrato sta sotto i 25.000) */
  envelope: 40_000,
  members: 100,
  ids: 500,
  /** messaggi tenuti per conversazione su questo telefono */
  perConversation: 1000,
  inviteMs: 24 * 60 * 60 * 1000,
} as const;

const ID = /^[A-Za-z0-9_-]{6,64}$/;
const isId = (v: unknown): v is string => typeof v === 'string' && ID.test(v);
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
    case 'hello':
      return { ...base, t: 'hello', name: cleanName(r.name), ...(r.back === true && { back: true }) };
    default:
      return null;
  }
}

// ---------------------------------------------------------------------------
// Codice d'invito (QR o scritto)
// ---------------------------------------------------------------------------
const CODE_PREFIX = 'SFCHAT1';

export interface InviteCode { id: PeerId; token: string; name: string }
export type CodeProblem = 'vuoto' | 'non-codice' | 'mio';
export type CodeCheck = { ok: true; code: InviteCode } | { ok: false; reason: CodeProblem };

export function buildCode(code: InviteCode): string {
  return [CODE_PREFIX, code.id, code.token, b64(utf8Bytes(cleanName(code.name) || ' '))].join('.');
}

/** Legge un codice letto dal QR o incollato; `myId` per rifiutare il proprio. */
export function readCode(text: unknown, myId?: PeerId): CodeCheck {
  const raw = typeof text === 'string' ? text.replace(/\s+/g, '') : '';
  if (!raw) return { ok: false, reason: 'vuoto' };
  const parts = raw.split('.');
  if (parts.length !== 4 || parts[0] !== CODE_PREFIX || !isPeerId(parts[1]) || !isId(parts[2])) return { ok: false, reason: 'non-codice' };
  const nameBytes = unb64(parts[3]);
  if (!nameBytes || nameBytes.length > 400) return { ok: false, reason: 'non-codice' };
  if (myId && parts[1] === myId) return { ok: false, reason: 'mio' };
  return { ok: true, code: { id: parts[1], token: parts[2], name: cleanName(Buffer.from(nameBytes).toString('utf8')) } };
}

export function codeError(reason: CodeProblem): string {
  if (reason === 'vuoto') return 'Scrivi o incolla il codice del collega.';
  if (reason === 'mio') return 'Questo è il tuo codice: serve quello del collega.';
  return 'Non è un codice della chat di Syncro Flow. Fattelo mostrare di nuovo dal collega.';
}
