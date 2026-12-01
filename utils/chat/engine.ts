// Motore della chat (ticket 37, CHAT2 — prima versione del 2 dicembre 2026). Non sa nulla di React, del telefono o di
// Supabase: riceve da fuori l'orologio, i numeri casuali, la chiave segreta e una funzione che consegna una busta al
// trasporto. Così si prova con Jest (rete finta) e dal computer contro il trasporto vero, senza costruire l'app.
//
// Che cosa fa:
// - BUSTA CHIUSA: ogni cosa che parte è cifrata per UN destinatario (`nacl.box`). In un gruppo parte una busta per
//   ogni membro. Sul trasporto passano solo la chiave pubblica di chi manda e il cifrato: nome, testo, conversazione,
//   conferme e inviti stanno dentro. Dentro la busta ci sono anche chi manda e per chi è (`s`, `r`), controllati
//   all'apertura: una busta rimandata indietro o girata a un altro non vale.
// - FILA D'USCITA: ogni busta che conta (messaggio, «letto», invito, gruppo) resta in fila finché l'altro telefono non
//   la conferma (`ack`). Il trasporto di oggi non conserva niente: se l'altro è spento la busta va persa, quindi si
//   riprova (4 s, 12 s, 30 s), poi si aspetta di risentire quel telefono (un «ci sei?» al minuto) e si rimanda tutto.
// - NIENTE DOPPI: chi riceve riconosce un messaggio dall'id e lo tiene una volta sola, ma conferma sempre.
// - STATI del messaggio: in attesa → inviato (preso dal trasporto) → consegnato (confermato dal telefono) → letto.
// - SCONOSCIUTI: una busta di chi non è tra i contatti si ignora, a meno che porti un invito valido (QR).
import { inboxTopic, open, publicFromSecret, randomId, seal, sharedKey, type RandomBytes } from './crypto';
import { LIMITS, buildCode, cleanName, cleanText, parseEnvelope, parsePayload, readCode, type CodeCheck } from './wire';
import type {
  ChatSnapshot, ChatState, Contact, Conversation, Envelope, Message, MsgStatus, OutItem, Payload, PeerId, ReliablePayload,
} from './types';

export interface Changed { meta: boolean; convs: string[] }

export interface EngineDeps {
  /** chiave segreta di questo telefono (base64url) */
  secretKey: string;
  now: () => number;
  random: RandomBytes;
  /** consegna una busta alla casella di un telefono: true se il trasporto l'ha presa */
  post: (topic: string, envelope: Envelope) => Promise<boolean>;
  /** qualcosa è cambiato: da salvare e da ridisegnare */
  changed?: (what: Changed) => void;
  /** è arrivato un messaggio nuovo di un'altra persona */
  incoming?: (conv: Conversation, message: Message) => void;
}

const RETRY_MS = [4000, 12000, 30000];
const FAIL_MS = [3000, 8000, 20000, 60000];
export const PROBE_MS = 60_000;
/** Busta mandata tre volte senza conferma: ferma finché non si risente quel telefono. */
export const PARKED = Number.MAX_SAFE_INTEGER;
const RANK: Record<MsgStatus, number> = { pending: 0, sent: 1, delivered: 2, read: 3 };
const NO_NAME = 'Collega';

type Body<P> = P extends unknown ? Omit<P, 's' | 'r'> : never;

export function emptyState(id: PeerId, name = ''): ChatState {
  return { v: 1, me: { id, name: cleanName(name) }, contacts: {}, convs: {}, outbox: [], invites: [] };
}

export class ChatEngine {
  readonly id: PeerId;
  state: ChatState;
  messages: Record<string, Message[]>;
  private readonly d: EngineDeps;
  private readonly keys = new Map<PeerId, Uint8Array>();
  private readonly topics = new Map<PeerId, string>();
  private readonly probed = new Map<PeerId, number>();
  private readonly busy = new Set<PeerId>();
  private readonly running = new Set<Promise<void>>();
  private openConv: string | null = null;
  private dirtyMeta = false;
  private readonly dirtyConvs = new Set<string>();
  private netFails = 0;
  private netRetryAt = 0;

  constructor(deps: EngineDeps, snapshot?: ChatSnapshot | null, name = '') {
    const id = publicFromSecret(deps.secretKey);
    if (!id) throw new Error('Chiave della chat non valida');
    this.id = id;
    this.d = deps;
    // Un archivio salvato da un'altra identità non si usa (e non si tocca: chi salva usa chiavi diverse)
    const mine = snapshot && snapshot.state && snapshot.state.v === 1 && snapshot.state.me?.id === id ? snapshot : null;
    this.state = mine ? mine.state : emptyState(id, name);
    this.messages = mine ? { ...mine.messages } : {};
    this.state.contacts ??= {};
    this.state.convs ??= {};
    this.state.outbox = Array.isArray(this.state.outbox) ? this.state.outbox : [];
    this.state.invites = Array.isArray(this.state.invites) ? this.state.invites : [];
    // Dopo una riapertura la fila riparte da capo
    for (const o of this.state.outbox) { o.nextAt = 0; o.tries = 0; o.fails = 0; }
    if (name && !this.state.me.name) this.state.me.name = cleanName(name);
  }

  snapshot(): ChatSnapshot { return { state: this.state, messages: this.messages }; }

  /** Aspetta che le consegne in corso finiscano (per le prove). */
  async idle(): Promise<void> {
    while (this.running.size) await Promise.all([...this.running]);
  }

  // -------------------------------------------------------------------------
  // Io
  // -------------------------------------------------------------------------
  setName(name: string): void {
    const next = cleanName(name);
    if (next === this.state.me.name) return;
    this.state.me.name = next;
    this.dirtyMeta = true;
    this.commit();
  }

  /** La conversazione che l'utente sta guardando (null: nessuna, o app in secondo piano): si legge da sola. */
  setOpen(convId: string | null): void {
    this.openConv = convId;
    if (convId) this.markRead(convId);
  }

  // -------------------------------------------------------------------------
  // Collegarsi a un collega
  // -------------------------------------------------------------------------
  /** Il mio codice (per il QR). L'invito dentro vale 24 ore e una volta sola. */
  invite(): string {
    const now = this.d.now();
    const live = this.state.invites.filter((i) => i.exp > now).slice(-10);
    if (live.length !== this.state.invites.length) { this.state.invites = live; this.dirtyMeta = true; }
    let current = live[live.length - 1];
    if (!current) {
      current = { token: randomId(this.d.random, 12), exp: now + LIMITS.inviteMs };
      this.state.invites.push(current);
      this.dirtyMeta = true;
    }
    this.commit();
    return buildCode({ id: this.id, token: current.token, name: this.state.me.name });
  }

  /** Ho letto (o scritto) il codice di un collega: lo aggiungo e gli mando la mia richiesta, cifrata per lui. */
  acceptCode(text: unknown): CodeCheck {
    const check = readCode(text, this.id);
    if (!check.ok) return check;
    const { id: peer, token, name } = check.code;
    const now = this.d.now();
    const known = this.state.contacts[peer];
    if (!known) this.state.contacts[peer] = { id: peer, name: name || NO_NAME, addedAt: now, via: 'qr', state: 'pending' };
    else if (known.state !== 'ok' || known.via !== 'qr') this.state.contacts[peer] = { ...known, name: known.name || name || NO_NAME, via: 'qr', state: 'pending' };
    this.ensureDirect(peer);
    if (this.state.contacts[peer].state !== 'ok') {
      // una sola richiesta per collega, davanti a ciò che è già in fila per lui
      this.state.outbox = this.state.outbox.filter((o) => !(o.to === peer && o.p.t === 'pair'));
      const item = this.item(peer, { t: 'pair', eid: randomId(this.d.random), token, name: this.state.me.name });
      const first = this.state.outbox.findIndex((o) => o.to === peer);
      if (first < 0) this.state.outbox.push(item); else this.state.outbox.splice(first, 0, item);
    }
    this.dirtyMeta = true;
    this.commit();
    this.kick();
    return check;
  }

  // -------------------------------------------------------------------------
  // Messaggi
  // -------------------------------------------------------------------------
  sendText(convId: string, rawText: string, re?: string): Message | null {
    const conv = this.state.convs[convId];
    const text = cleanText(rawText);
    if (!conv || conv.left || !text) return null;
    const now = this.d.now();
    const recipients = conv.kind === 'group' ? conv.members.filter((m) => m !== this.id) : [conv.id];
    const to: Record<PeerId, MsgStatus> = {};
    for (const r of recipients) to[r] = 'pending';
    const message: Message = { id: randomId(this.d.random), conv: convId, from: this.id, kind: 'text', text, at: now, arrivedAt: now, to, ...(re && { re }) };
    this.append(convId, message);
    for (const r of recipients) {
      this.state.outbox.push(this.item(r, {
        t: 'msg', eid: randomId(this.d.random), id: message.id, conv: conv.kind === 'group' ? convId : '', text, at: now,
        name: this.state.me.name, ...(re && { re }),
      }));
    }
    this.dirtyMeta = true;
    this.commit();
    this.kick();
    return message;
  }

  /** Segna letti i messaggi ricevuti di una conversazione e lo dice a chi li ha mandati. */
  markRead(convId: string): void {
    const conv = this.state.convs[convId];
    if (!conv) return;
    const bySender = new Map<PeerId, string[]>();
    const list = this.messages[convId] ?? [];
    let touched = false;
    const next = list.map((m) => {
      if (m.kind !== 'text' || !m.from || m.from === this.id || m.seen) return m;
      touched = true;
      bySender.set(m.from, [...(bySender.get(m.from) ?? []), m.id]);
      return { ...m, seen: true };
    });
    if (touched) {
      this.messages[convId] = next;
      this.dirtyConvs.add(convId);
      for (const [sender, ids] of bySender) {
        for (let i = 0; i < ids.length; i += 200) {
          this.state.outbox.push(this.item(sender, { t: 'read', eid: randomId(this.d.random), conv: conv.kind === 'group' ? convId : '', ids: ids.slice(i, i + 200) }));
        }
      }
      this.dirtyMeta = true;
    }
    if (conv.unread) { conv.unread = 0; this.dirtyMeta = true; }
    if (this.dirtyMeta) { this.commit(); this.kick(); }
  }

  // -------------------------------------------------------------------------
  // Gruppi: chi crea il gruppo presenta i membri tra loro (manda a ognuno nomi e chiavi di tutti)
  // -------------------------------------------------------------------------
  createGroup(rawName: string, memberIds: PeerId[]): Conversation | null {
    const name = cleanName(rawName, LIMITS.groupName);
    const others = [...new Set(memberIds)].filter((m) => m !== this.id && this.state.contacts[m]).slice(0, LIMITS.members - 1);
    if (!name || !others.length) return null;
    const now = this.d.now();
    const conv: Conversation = { id: `g${randomId(this.d.random)}`, kind: 'group', name, members: [this.id, ...others], admin: this.id, rev: 1, createdAt: now, unread: 0 };
    this.state.convs[conv.id] = conv;
    this.system(conv.id, `Hai creato il gruppo «${name}»`);
    this.announce(conv, others);
    this.dirtyMeta = true;
    this.commit();
    this.kick();
    return conv;
  }

  /** Solo chi ha creato il gruppo: nuovo nome e/o nuovo elenco dei membri (senza di me). */
  updateGroup(gid: string, patch: { name?: string; members?: PeerId[] }): boolean {
    const conv = this.state.convs[gid];
    if (!conv || conv.kind !== 'group' || conv.admin !== this.id || conv.left) return false;
    const name = patch.name === undefined ? conv.name : cleanName(patch.name, LIMITS.groupName) || conv.name;
    const before = conv.members.filter((m) => m !== this.id);
    const others = patch.members === undefined ? before
      : [...new Set(patch.members)].filter((m) => m !== this.id && this.state.contacts[m]).slice(0, LIMITS.members - 1);
    const added = others.filter((m) => !before.includes(m));
    const removed = before.filter((m) => !others.includes(m));
    if (name === conv.name && !added.length && !removed.length) return false;
    if (name !== conv.name) this.system(gid, `Hai cambiato il nome in «${name}»`);
    for (const m of added) this.system(gid, `Hai aggiunto ${this.nameOf(m)}`);
    for (const m of removed) this.system(gid, `Hai tolto ${this.nameOf(m)}`);
    conv.name = name;
    conv.members = [this.id, ...others];
    conv.rev += 1;
    // chi è stato tolto riceve l'elenco nuovo (senza di lui) e da lì nessuno gli scrive più
    this.announce(conv, [...others, ...removed]);
    this.dirtyMeta = true;
    this.commit();
    this.kick();
    return true;
  }

  // -------------------------------------------------------------------------
  // Dal trasporto
  // -------------------------------------------------------------------------
  /** Una busta arrivata nella mia casella. Tutto ciò che non si apre o non torna si ignora in silenzio. */
  receive(raw: unknown): void {
    const env = parseEnvelope(raw);
    if (!env || env.f === this.id) return;
    const known = this.state.contacts[env.f];
    const key = known ? this.key(env.f) : sharedKey(env.f, this.d.secretKey);
    if (!key) return;
    const plain = open(env.n, env.c, key);
    if (plain === null) return;
    const p = parsePayload(plain);
    if (!p || p.s !== env.f || p.r !== this.id) return;
    const from = env.f;
    if (p.t === 'pair') this.onPair(from, p);
    else if (known) {
      if ((p.t === 'msg' || p.t === 'hello') && p.name && p.name !== known.name) {
        this.state.contacts[from] = { ...known, name: p.name };
        this.dirtyMeta = true;
      }
      if (p.t === 'msg') this.onMsg(from, p);
      else if (p.t === 'read') this.onRead(from, p);
      else if (p.t === 'group') this.onGroup(from, p);
      else if (p.t === 'ack') this.onAck(from, p);
      else if (p.t === 'hello' && !p.back) this.sendNow(from, { t: 'hello', name: this.state.me.name, back: true });
      // un «ci sono» vuol dire che si è appena (ri)acceso: ciò che aspettava la sua conferma riparte subito
      this.heard(from, p.t === 'hello' && !p.back);
    }
    this.commit();
  }

  /** Il trasporto è (di nuovo) collegato: «ci sono» a tutti i contatti e fila da capo. */
  online(): void {
    this.netFails = 0;
    this.netRetryAt = 0;
    for (const o of this.state.outbox) if (o.nextAt === PARKED) { o.nextAt = 0; o.tries = 0; }
    const now = this.d.now();
    for (const c of Object.values(this.state.contacts)) {
      if (c.state !== 'ok') continue;
      this.probed.set(c.id, now);
      this.sendNow(c.id, { t: 'hello', name: this.state.me.name });
    }
    this.kick();
  }

  /** Manda ciò che è pronto. Si chiama quando scatta `nextDue()` e dopo ogni novità. */
  async tick(): Promise<void> {
    const now = this.d.now();
    if (now < this.netRetryAt) return;
    const due = new Set<PeerId>();
    const waiting = new Set<PeerId>();
    for (const o of this.state.outbox) {
      if (o.nextAt <= now) due.add(o.to);
      else if (o.nextAt === PARKED) waiting.add(o.to);
    }
    for (const peer of waiting) {
      if (due.has(peer) || now - (this.probed.get(peer) ?? -PROBE_MS) < PROBE_MS) continue;
      this.probed.set(peer, now);
      this.sendNow(peer, { t: 'hello', name: this.state.me.name });
    }
    await Promise.all([...due].map((peer) => this.pump(peer)));
    this.commit();
  }

  /** Quando richiamare `tick()`; undefined se non c'è nulla da mandare. */
  nextDue(): number | undefined {
    let next: number | undefined;
    const consider = (t: number) => { if (next === undefined || t < next) next = t; };
    for (const o of this.state.outbox) {
      if (o.nextAt === PARKED) consider((this.probed.get(o.to) ?? -PROBE_MS) + PROBE_MS);
      else consider(o.nextAt);
    }
    return next === undefined ? undefined : Math.max(next, this.netRetryAt);
  }

  // -------------------------------------------------------------------------
  // Dentro
  // -------------------------------------------------------------------------
  private key(peer: PeerId): Uint8Array | null {
    let k = this.keys.get(peer) ?? null;
    if (!k) { k = sharedKey(peer, this.d.secretKey); if (k) this.keys.set(peer, k); }
    return k;
  }

  private nameOf(peer: PeerId): string {
    return peer === this.id ? 'Tu' : this.state.contacts[peer]?.name || NO_NAME;
  }

  private item(to: PeerId, body: Body<ReliablePayload>): OutItem {
    return { eid: body.eid, to, p: { ...body, s: this.id, r: to } as ReliablePayload, state: 'queued', tries: 0, fails: 0, nextAt: 0 };
  }

  private async post(peer: PeerId, payload: Payload): Promise<boolean> {
    const key = this.key(peer);
    if (!key) return false;
    let topic = this.topics.get(peer);
    if (!topic) { topic = inboxTopic(peer); this.topics.set(peer, topic); }
    try {
      const { n, c } = seal(JSON.stringify(payload), key, this.d.random);
      return (await this.d.post(topic, { v: 1, f: this.id, n, c })) === true;
    } catch { return false; }
  }

  private track(p: Promise<void>): void {
    this.running.add(p);
    void p.finally(() => this.running.delete(p));
  }

  private kick(): void { this.track(this.tick().catch(() => {})); }

  /** Busta che non si conferma e non si ripete (conferme, «ci sei?»). */
  private sendNow(peer: PeerId, body: Body<Extract<Payload, { t: 'ack' | 'hello' }>>): void {
    this.track(this.post(peer, { ...body, s: this.id, r: peer } as Payload).then(() => {}, () => {}));
  }

  private async pump(peer: PeerId): Promise<void> {
    if (this.busy.has(peer)) return;
    this.busy.add(peer);
    try {
      for (;;) {
        const now = this.d.now();
        if (now < this.netRetryAt) return;
        const item = this.state.outbox.find((o) => o.to === peer && o.nextAt <= now);
        if (!item) return;
        // prenotata: una conferma che arriva mentre parte non la fa ripartire subito
        item.nextAt = now + RETRY_MS[0];
        const ok = await this.post(peer, item.p);
        const after = this.d.now();
        if (!ok) {
          item.nextAt = 0;
          this.netFails += 1;
          this.netRetryAt = after + FAIL_MS[Math.min(this.netFails, FAIL_MS.length) - 1];
          return;
        }
        this.netFails = 0;
        if (!this.state.outbox.includes(item)) continue; // confermata mentre partiva
        item.tries += 1;
        item.nextAt = item.tries > RETRY_MS.length ? PARKED : after + RETRY_MS[item.tries - 1];
        if (item.state === 'queued') {
          item.state = 'posted';
          if (item.p.t === 'msg') this.setStatus(item.p.conv === '' ? peer : item.p.conv, item.p.id, peer, 'sent');
        }
        this.dirtyMeta = true;
      }
    } finally {
      this.busy.delete(peer);
    }
  }

  /** Ho sentito quel telefono: le buste ferme per lui ripartono (`fresh`: anche quelle in attesa di conferma). */
  private heard(peer: PeerId, fresh = false): void {
    let woke = false;
    for (const o of this.state.outbox) {
      if (o.to !== peer || !(o.nextAt === PARKED || (fresh && o.state === 'posted'))) continue;
      o.nextAt = 0;
      o.tries = 0;
      woke = true;
    }
    if (woke) this.kick();
  }

  private commit(): void {
    if (!this.dirtyMeta && !this.dirtyConvs.size) return;
    const what = { meta: this.dirtyMeta, convs: [...this.dirtyConvs] };
    this.dirtyMeta = false;
    this.dirtyConvs.clear();
    this.d.changed?.(what);
  }

  private ensureDirect(peer: PeerId): Conversation {
    let conv = this.state.convs[peer];
    if (!conv) {
      conv = { id: peer, kind: 'direct', name: '', members: [], rev: 0, createdAt: this.d.now(), unread: 0 };
      this.state.convs[peer] = conv;
      this.system(peer, 'I messaggi di questa chat sono cifrati: li leggete solo voi due.');
      this.dirtyMeta = true;
    }
    return conv;
  }

  private system(convId: string, text: string): void {
    const now = this.d.now();
    this.append(convId, { id: randomId(this.d.random), conv: convId, from: '', kind: 'system', text, at: now, arrivedAt: now });
  }

  private append(convId: string, m: Message): void {
    const list = this.messages[convId] ?? [];
    // i messaggi della stessa persona restano nel suo ordine anche se uno arriva in ritardo (orologi diversi tra
    // persone non si confrontano: tra persone vale l'ordine d'arrivo)
    let i = list.length;
    if (m.from && m.from !== this.id) while (i > 0 && list[i - 1].from === m.from && list[i - 1].at > m.at) i -= 1;
    const next = [...list.slice(0, i), m, ...list.slice(i)];
    this.messages[convId] = next.length > LIMITS.perConversation ? next.slice(next.length - LIMITS.perConversation) : next;
    this.dirtyConvs.add(convId);
  }

  private setStatus(convId: string, msgId: string, peer: PeerId, status: MsgStatus): void {
    const list = this.messages[convId];
    if (!list) return;
    const i = list.findIndex((m) => m.id === msgId && m.from === this.id);
    if (i < 0) return;
    const current = list[i].to?.[peer];
    if (current === undefined || RANK[current] >= RANK[status]) return;
    const next = list.slice();
    next[i] = { ...list[i], to: { ...list[i].to, [peer]: status } };
    this.messages[convId] = next;
    this.dirtyConvs.add(convId);
  }

  private announce(conv: Conversation, recipients: PeerId[]): void {
    const members = conv.members.map((m) => ({ id: m, name: m === this.id ? this.state.me.name : this.state.contacts[m]?.name ?? '' }));
    for (const r of new Set(recipients)) {
      // vale solo l'ultimo elenco: quelli di prima ancora in fila si tolgono
      this.state.outbox = this.state.outbox.filter((o) => !(o.to === r && o.p.t === 'group' && o.p.gid === conv.id));
      this.state.outbox.push(this.item(r, { t: 'group', eid: randomId(this.d.random), gid: conv.id, name: conv.name, admin: this.id, members, rev: conv.rev }));
    }
  }

  private onPair(from: PeerId, p: Extract<Payload, { t: 'pair' }>): void {
    const now = this.d.now();
    const known = this.state.contacts[from];
    const invite = this.state.invites.findIndex((i) => i.token === p.token && i.exp > now);
    // senza un mio invito valido vale solo chi ho già aggiunto io col suo codice
    if (invite < 0 && !(known && known.via === 'qr')) return;
    if (invite >= 0) this.state.invites.splice(invite, 1);
    this.state.contacts[from] = { id: from, name: p.name || known?.name || NO_NAME, addedAt: known?.addedAt ?? now, via: 'qr', state: 'ok' };
    // la mia richiesta verso di lui non serve più
    this.state.outbox = this.state.outbox.filter((o) => !(o.to === from && o.p.t === 'pair'));
    this.ensureDirect(from);
    this.dirtyMeta = true;
    this.sendNow(from, { t: 'ack', eids: [p.eid] });
    this.heard(from);
  }

  private onMsg(from: PeerId, p: Extract<Payload, { t: 'msg' }>): void {
    const convId = p.conv === '' ? from : p.conv;
    let conv = this.state.convs[convId];
    if (p.conv === '') conv = conv ?? this.ensureDirect(from);
    // gruppo che non conosco (l'elenco non è ancora arrivato) o di cui chi scrive non fa parte: niente conferma,
    // così chi scrive riprova
    else if (!conv || conv.kind !== 'group' || conv.left || !conv.members.includes(from)) return;
    this.sendNow(from, { t: 'ack', eids: [p.eid] });
    if ((this.messages[convId] ?? []).some((m) => m.id === p.id)) return; // già ricevuto: niente doppi
    const message: Message = { id: p.id, conv: convId, from, kind: 'text', text: p.text, at: p.at, arrivedAt: this.d.now(), ...(p.re && { re: p.re }) };
    this.append(convId, message);
    if (this.openConv === convId) this.markRead(convId);
    else { conv.unread += 1; this.dirtyMeta = true; }
    this.d.incoming?.(conv, message);
  }

  private onRead(from: PeerId, p: Extract<Payload, { t: 'read' }>): void {
    const convId = p.conv === '' ? from : p.conv;
    this.sendNow(from, { t: 'ack', eids: [p.eid] });
    for (const id of p.ids) this.setStatus(convId, id, from, 'read');
  }

  private onAck(from: PeerId, p: Extract<Payload, { t: 'ack' }>): void {
    for (const eid of p.eids) {
      const i = this.state.outbox.findIndex((o) => o.eid === eid && o.to === from);
      if (i < 0) continue;
      const [item] = this.state.outbox.splice(i, 1);
      this.dirtyMeta = true;
      if (item.p.t === 'msg') this.setStatus(item.p.conv === '' ? from : item.p.conv, item.p.id, from, 'delivered');
      else if (item.p.t === 'pair') {
        const c = this.state.contacts[from];
        if (c && c.state !== 'ok') this.state.contacts[from] = { ...c, state: 'ok' };
      }
    }
  }

  private onGroup(from: PeerId, p: Extract<Payload, { t: 'group' }>): void {
    if (p.admin !== from) return;
    const existing = this.state.convs[p.gid];
    if (existing && (existing.kind !== 'group' || existing.admin !== from)) return;
    this.sendNow(from, { t: 'ack', eids: [p.eid] });
    if (existing && p.rev <= existing.rev) return;
    const now = this.d.now();
    const inside = p.members.some((m) => m.id === this.id);
    if (!existing && !inside) return;
    for (const m of p.members) {
      if (m.id === this.id || this.state.contacts[m.id]) continue;
      const contact: Contact = { id: m.id, name: m.name || NO_NAME, addedAt: now, via: 'group', state: 'ok' };
      this.state.contacts[m.id] = contact;
    }
    const ids = p.members.map((m) => m.id);
    const admin = this.nameOf(from);
    if (!existing) {
      this.state.convs[p.gid] = { id: p.gid, kind: 'group', name: p.name || 'Gruppo', members: ids, admin: from, rev: p.rev, createdAt: now, unread: 0 };
      this.system(p.gid, `${admin} ti ha aggiunto al gruppo «${p.name || 'Gruppo'}»`);
    } else {
      if (p.name && p.name !== existing.name) this.system(p.gid, `${admin} ha cambiato il nome in «${p.name}»`);
      if (!inside && !existing.left) this.system(p.gid, `${admin} ti ha tolto dal gruppo`);
      else if (inside) {
        if (existing.left) this.system(p.gid, `${admin} ti ha aggiunto di nuovo al gruppo`);
        for (const m of ids) if (!existing.members.includes(m) && m !== this.id) this.system(p.gid, `${admin} ha aggiunto ${this.nameOf(m)}`);
        for (const m of existing.members) if (!ids.includes(m) && m !== this.id) this.system(p.gid, `${admin} ha tolto ${this.nameOf(m)}`);
      }
      this.state.convs[p.gid] = { ...existing, name: p.name || existing.name, members: inside ? ids : existing.members, rev: p.rev, left: !inside || undefined };
      if (!inside) {
        // tolto dal gruppo: ciò che avevo in fila per quel gruppo non parte più
        this.state.outbox = this.state.outbox.filter((o) => !((o.p.t === 'msg' || o.p.t === 'read') && o.p.conv === p.gid));
      }
    }
    this.dirtyMeta = true;
  }
}
