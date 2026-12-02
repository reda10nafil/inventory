// Chat (ticket 37): ciò che le schermate mostrano, in funzioni pure. Ore e date scritte a mano, senza la lingua del
// sistema (come `utils/storeNetwork.ts`, AR08).
import type { ChatState, Contact, Conversation, Message, MsgStatus, PeerId } from './types';

const RANK: Record<MsgStatus, number> = { pending: 0, sent: 1, delivered: 2, read: 3 };
const ORDER: MsgStatus[] = ['pending', 'sent', 'delivered', 'read'];

/** Stato di un mio messaggio: quello del destinatario più indietro (in un gruppo «letto» vuol dire letto da tutti). */
export function statusOf(m: Message): MsgStatus | null {
  if (!m.to) return null;
  const all = Object.values(m.to);
  if (!all.length) return 'sent';
  return ORDER[Math.min(...all.map((s) => RANK[s] ?? 0))];
}

export function statusLabel(s: MsgStatus): string {
  if (s === 'pending') return 'In attesa di partire';
  if (s === 'sent') return 'Inviato';
  if (s === 'delivered') return 'Consegnato';
  return 'Letto';
}

export function contactName(contacts: Record<PeerId, Contact>, id: PeerId, myId?: PeerId): string {
  if (id && id === myId) return 'Tu';
  return contacts[id]?.name || 'Collega';
}

export function titleOf(conv: Conversation, contacts: Record<PeerId, Contact>): string {
  return conv.kind === 'group' ? conv.name || 'Gruppo' : contactName(contacts, conv.id);
}

/** Iniziali per l'avatar: «Mario Rossi» → MR, «Banco 1» → B1, vuoto → «?». */
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '?';
  const first = [...words[0]][0] ?? '';
  const second = words.length > 1 ? [...words[words.length - 1]][0] ?? '' : '';
  return (first + second).toUpperCase() || '?';
}

/** Colori degli avatar: dati, uguali in tutti gli stili (testo bianco sopra). */
export const AVATAR_COLORS = ['#0F766E', '#B45309', '#1D4ED8', '#9D174D', '#4D7C0F', '#6D28D9', '#B91C1C', '#0E7490'] as const;

/** Colore stabile per una persona o un gruppo, dal suo id. */
export function avatarColor(id: string): string {
  let h = 0;
  for (let i = 0; i < id.length; i += 1) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return AVATAR_COLORS[h % AVATAR_COLORS.length];
}

const two = (n: number) => String(n).padStart(2, '0');
const DAYS = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'];
const MONTHS = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const startOfDay = (ts: number) => { const d = new Date(ts); return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(); };
const daysBetween = (ts: number, now: number) => Math.round((startOfDay(now) - startOfDay(ts)) / 86_400_000);

/** Ora di un messaggio: «09:05». */
export function clock(ts: number): string {
  const d = new Date(ts);
  return `${two(d.getHours())}:${two(d.getMinutes())}`;
}

/** Elenco delle conversazioni: oggi l'ora, ieri «Ieri», in settimana il giorno, poi la data corta. */
export function listTime(ts: number, now: number): string {
  const days = daysBetween(ts, now);
  if (days <= 0) return clock(ts);
  if (days === 1) return 'Ieri';
  if (days < 7) return DAYS[new Date(ts).getDay()];
  const d = new Date(ts);
  return `${two(d.getDate())}/${two(d.getMonth() + 1)}/${String(d.getFullYear()).slice(2)}`;
}

/** Etichetta del giorno tra i messaggi: «Oggi», «Ieri», «lunedì», «12 dicembre 2026». */
export function dayLabel(ts: number, now: number): string {
  const days = daysBetween(ts, now);
  if (days <= 0) return 'Oggi';
  if (days === 1) return 'Ieri';
  if (days < 7) return DAYS[new Date(ts).getDay()];
  const d = new Date(ts);
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/** Tre stati (2/12, richiesta dell'utente). `online`: il telefono risponde adesso (collegato sulla stessa rete Wi-Fi o
 *  sentito da poco); `away`: ha l'app in secondo piano o lo schermo bloccato. Né l'uno né l'altro: spento o
 *  irraggiungibile, con l'ora dell'ultimo contatto (`seenAt`). */
export interface Presence { online: boolean; away?: boolean; seenAt?: number; since?: number }

/** Dagli indizi, mai dal solo «esco»: raggiungibile se collegato sul Wi-Fi o sentito negli ultimi `onlineMs`; con
 *  l'ultimo «esco» non smentito l'app è in secondo piano. Un telefono che tace del tutto passa a «Ultimo accesso». */
export function presenceOf(c: Contact | undefined, linked: boolean, now: number, onlineMs = 75_000): Presence {
  if (!c) return { online: false };
  const recent = c.seenAt !== undefined && now - c.seenAt < onlineMs;
  const online = linked || recent;
  const since = online && c.since !== undefined && c.since <= now ? c.since : undefined;
  return { online, ...(online && c.away && { away: true }), seenAt: c.seenAt, ...(since !== undefined && { since }) };
}

/** Quanto tempo: «poco», «12 min», «3 h», «2 giorni». */
function span(ms: number): string {
  const min = Math.floor(ms / 60_000);
  if (min < 1) return 'poco';
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} h`;
  const d = Math.floor(h / 24);
  return d === 1 ? '1 giorno' : `${d} giorni`;
}

/** «In linea da 12 min» (app aperta), «Raggiungibile da 3 h» (app in secondo piano o schermo bloccato), «Ultimo
 *  accesso 5 min fa» (entro l'ora), «… oggi alle 09:12», «… ieri alle 18:40», «… il 28/11 alle 10:02»; «Non ancora
 *  collegato» solo se il suo telefono non si è mai fatto sentire da questo. */
export function presenceLabel(p: Presence, now: number): string {
  if (p.online) {
    const state = p.away ? 'Raggiungibile' : 'In linea';
    return p.since !== undefined ? `${state} da ${span(now - p.since)}` : state;
  }
  if (p.seenAt === undefined) return 'Non ancora collegato';
  const ago = now - p.seenAt;
  if (ago >= 0 && ago < 3_600_000) return ago < 60_000 ? 'Ultimo accesso poco fa' : `Ultimo accesso ${span(ago)} fa`;
  const days = daysBetween(p.seenAt, now);
  const d = new Date(p.seenAt);
  const day = days <= 0 ? 'oggi' : days === 1 ? 'ieri' : `il ${two(d.getDate())}/${two(d.getMonth() + 1)}`;
  return `Ultimo accesso ${day} alle ${clock(p.seenAt)}`;
}

export interface ConversationRow {
  id: string;
  kind: Conversation['kind'];
  title: string;
  /** ultima riga: «Tu: …», in un gruppo «Mario: …» */
  preview: string;
  time: number;
  unread: number;
  /** stato dell'ultimo messaggio se è mio */
  status: MsgStatus | null;
  left: boolean;
  pending: boolean;
}

/** Righe dell'elenco delle conversazioni, la più recente in alto. */
export function conversationRows(state: ChatState, messages: Record<string, Message[]>): ConversationRow[] {
  return Object.values(state.convs)
    .map((conv) => {
      const list = messages[conv.id] ?? [];
      const last = list[list.length - 1];
      let preview = '';
      let status: MsgStatus | null = null;
      if (last) {
        if (last.kind === 'system') preview = last.text;
        else if (last.from === state.me.id) { preview = last.text; status = statusOf(last); }
        else preview = conv.kind === 'group' ? `${contactName(state.contacts, last.from)}: ${last.text}` : last.text;
      }
      return {
        id: conv.id,
        kind: conv.kind,
        title: titleOf(conv, state.contacts),
        preview: preview.replace(/\s+/g, ' '),
        time: last?.arrivedAt ?? conv.createdAt,
        unread: conv.unread,
        status,
        left: !!conv.left,
        pending: conv.kind === 'direct' && state.contacts[conv.id]?.state === 'pending',
      };
    })
    .sort((a, b) => b.time - a.time);
}

export function totalUnread(state: ChatState | null | undefined): number {
  if (!state) return 0;
  return Object.values(state.convs).reduce((n, c) => n + (c.unread || 0), 0);
}

/** Numero sul pallino: oltre 99 «99+». */
export const badgeText = (n: number): string => (n > 99 ? '99+' : String(n));

export type ThreadItem =
  | { type: 'day'; key: string; label: string }
  | { type: 'system'; key: string; text: string }
  | { type: 'msg'; key: string; message: Message; mine: boolean; status: MsgStatus | null; showName: boolean; tail: boolean; quote?: { name: string; text: string } };

/** Righe di una conversazione, dalla più vecchia: separatori dei giorni, righe di servizio, bolle. */
export function threadItems(conv: Conversation, list: Message[], state: ChatState, now: number): ThreadItem[] {
  const items: ThreadItem[] = [];
  const byId = new Map(list.map((m) => [m.id, m]));
  let day = -1;
  let prev: Message | undefined;
  for (const m of list) {
    const d = startOfDay(m.at);
    if (d !== day) { day = d; items.push({ type: 'day', key: `d${d}`, label: dayLabel(m.at, now) }); prev = undefined; }
    if (m.kind === 'system') { items.push({ type: 'system', key: m.id, text: m.text }); prev = undefined; continue; }
    const mine = m.from === state.me.id;
    const first = !prev || prev.from !== m.from;
    const quoted = m.re ? byId.get(m.re) : undefined;
    items.push({
      type: 'msg', key: m.id, message: m, mine, status: mine ? statusOf(m) : null,
      showName: conv.kind === 'group' && !mine && first,
      tail: first,
      ...(quoted && quoted.kind === 'text' && { quote: { name: contactName(state.contacts, quoted.from, state.me.id), text: quoted.text } }),
    });
    prev = m;
  }
  return items;
}

/** Sottotitolo dell'intestazione di una conversazione. */
export function threadSubtitle(conv: Conversation, state: ChatState): string {
  if (conv.kind === 'group') {
    if (conv.left) return 'Non fai più parte del gruppo';
    const names = conv.members.map((m) => contactName(state.contacts, m, state.me.id));
    return names.join(', ');
  }
  return state.contacts[conv.id]?.state === 'pending' ? 'In attesa che confermi il collegamento' : 'Cifrata da telefono a telefono';
}
