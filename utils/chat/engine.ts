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
// - TEAM (dal 2/12, OP2): si parla solo tra persone del team del titolare. Il titolare crea un invito (QR, testo o
//   link); chi lo apre manda la sua richiesta cifrata (`join`) e riceve l'elenco del team (`roster`), da cui tutti i
//   colleghi diventano contatti da soli. Il titolare toglie qualcuno, cambia ruoli e permessi mandando un elenco nuovo.
//   Il collegamento a due col QR della prima versione non c'è più: i contatti di prima restano per leggere la storia.
// - PERMESSI DEL TEAM (2/12): la tabella dei permessi è del titolare e viaggia nell'elenco (`perms`). Chi ha il permesso
//   (invitare, gestire le persone, ruoli e permessi) chiede al telefono del titolare (`req`), che controlla la tabella
//   e lo fa lui; un invito chiesto così torna con `code` ed è un invito del titolare (24 ore, una volta).
// - DUE STRADE (`utils/chat/team.ts`): ogni busta dice al trasporto se può passare da internet; il Wi-Fi del negozio
//   va sempre bene. Una busta arrivata da internet che non poteva passarci si scarta.
// - SCONOSCIUTI: una busta di chi non è nel team si ignora, a meno che porti un invito valido.
import { open, publicFromSecret, randomId, seal, sharedKey, type RandomBytes } from './crypto';
import { LIMITS, buildTeamCode, cleanName, cleanPerms, cleanText, isWirePhoto, parseEnvelope, parsePayload, readTeamCode, type CodeCheck } from './wire';
import { NET_PROTO } from './proto';
import { canTalk, isActiveMember, isOwner, netLink, remoteAnswerText, roleLabel } from './team';
import { can, normalizePermissions, type Action, type Permissions } from '../roles';
import type {
  ChatSnapshot, ChatState, Contact, Conversation, DeviceKind, Envelope, Message, MsgStatus, OutItem, Payload, PeerId, ReliablePayload,
  RemoteGrant, Team, TeamMember, TeamPerms, TeamRequest, TeamRole, TeamWire,
} from './types';

/** Strada da cui è arrivata una busta. */
export type Via = 'lan' | 'net';

export interface Changed { meta: boolean; convs: string[] }

export interface EngineDeps {
  /** chiave segreta di questo telefono (base64url) */
  secretKey: string;
  now: () => number;
  random: RandomBytes;
  /** consegna una busta a un telefono: prima il Wi-Fi del negozio; internet solo se `net` è vero. true se presa */
  post: (peer: PeerId, envelope: Envelope, net: boolean) => Promise<boolean>;
  /** i miei indirizzi sul Wi-Fi del negozio (`ip:porta`), da dire ai colleghi */
  myAddrs?: () => string[];
  /** che dispositivo è questo (telefono, tablet, computer), da dire ai colleghi nel «ci sono» */
  device?: DeviceKind;
  /** qualcosa è cambiato: da salvare e da ridisegnare */
  changed?: (what: Changed) => void;
  /** è arrivato un messaggio nuovo di un'altra persona */
  incoming?: (conv: Conversation, message: Message) => void;
  /**
   * 3/12 (messaggio perso sul Poco): scrive subito in memoria ciò che è cambiato. Se c'è, la conferma di un messaggio
   * ricevuto parte solo dopo la scrittura: prima partiva subito e la scrittura 250 ms dopo, così un'app chiusa in
   * quell'istante perdeva il messaggio che l'altro telefono credeva consegnato.
   */
  persist?: () => Promise<void>;
  /** righe per il registro (mai il testo dei messaggi): arrivo di un messaggio, conferma con il tempo impiegato */
  log?: (msg: string) => void;
}

const RETRY_MS = [4000, 12000, 30000];
const FAIL_MS = [3000, 8000, 20000, 60000];
export const PROBE_MS = 60_000;
/** «ci sono» ai colleghi mentre l'app è aperta; chi non si sente da `ONLINE_MS` non è più in linea */
export const BEAT_MS = 30_000;
export const ONLINE_MS = 75_000;
/** l'ora dell'ultimo contatto si salva al massimo ogni tanto (ogni busta cambierebbe il salvataggio) */
const SEEN_SAVE_MS = 20_000;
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
  private readonly probed = new Map<PeerId, number>();
  private readonly busy = new Set<PeerId>();
  private readonly running = new Set<Promise<void>>();
  private openConv: string | null = null;
  /** da dove è arrivata l'ultima busta (per il registro) */
  private lastVia: Via = 'net';
  /** la mia app è in secondo piano: lo dice ogni «ci sono» che mando, anche le risposte */
  private awayNow = false;
  private dirtyMeta = false;
  private readonly dirtyConvs = new Set<string>();
  /** consegne fallite di fila e quando riprovare, per telefono e per tipo di strada (`lane`): una strada chiusa verso
   *  un collega non ferma gli altri, e una busta che può andare solo sul Wi-Fi non ferma quelle che possono usare internet */
  private readonly fails = new Map<string, number>();
  private readonly retryAt = new Map<string, number>();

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
    // le richieste di collegamento col QR della prima versione non partono più
    this.state.outbox = this.state.outbox.filter((o) => (o.p.t as string) !== 'pair');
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
    const mine = this.isOwner ? this.state.team!.members[this.id] : undefined;
    if (mine && next) { mine.name = next; this.bumpRoster([]); return; }
    this.commit();
  }

  /** «Ci sono» (o, con `away`, «esco») a tutti i colleghi del team con cui posso parlare. Senza risposta: serve a
   *  far sapere agli altri che ho l'app aperta. Va per le strade di sempre (Wi-Fi; internet solo col permesso). */
  beat(away = false): void {
    this.awayNow = away;
    const team = this.state.team;
    if (!team || team.left) return;
    for (const m of Object.values(team.members)) {
      if (m.id === this.id || m.removed || !this.canTalk(m.id)) continue;
      this.sendNow(m.id, { t: 'hello', name: this.state.me.name, ...this.devField(), back: true, ...this.awayField() });
    }
  }

  /** La mia foto del profilo (`''`: nessuna). Se cambia la mando ai colleghi del team; troppo grande resta qui. */
  setPhoto(photo: string): void {
    const next = isWirePhoto(photo) ? photo : '';
    if (next === (this.state.me.photo ?? '')) return;
    this.state.me.photo = next || undefined;
    // sempre crescente, anche con due cambi nello stesso millisecondo: chi riceve tiene la più recente
    this.state.me.photoAt = Math.max(this.d.now(), (this.state.me.photoAt ?? 0) + 1);
    this.dirtyMeta = true;
    this.sharePhoto(this.teamPeers());
    this.commit();
    this.kick();
  }

  /** Colleghi del team a cui posso scrivere adesso. */
  private teamPeers(): PeerId[] {
    const team = this.state.team;
    if (!team || team.left) return [];
    return Object.keys(team.members).filter((id) => this.canTalk(id));
  }

  /** La mia foto a questi colleghi (vale solo l'ultima: quelle in fila prima si tolgono). */
  private sharePhoto(to: PeerId[]): void {
    const at = this.state.me.photoAt;
    if (!at) return;
    for (const r of new Set(to)) {
      this.state.outbox = this.state.outbox.filter((o) => !(o.to === r && o.p.t === 'photo'));
      this.state.outbox.push(this.item(r, { t: 'photo', eid: randomId(this.d.random), photo: this.state.me.photo ?? '', at }));
    }
    this.dirtyMeta = true;
  }

  /** La conversazione che l'utente sta guardando (null: nessuna, o app in secondo piano): si legge da sola. */
  setOpen(convId: string | null): void {
    this.openConv = convId;
    if (convId) this.markRead(convId);
  }

  // -------------------------------------------------------------------------
  // Team del titolare
  // -------------------------------------------------------------------------
  get team(): Team | undefined { return this.state.team; }
  get isOwner(): boolean { return isOwner(this.state.team, this.id); }

  /** La tabella dei permessi del team (del titolare); senza tabella, quella di partenza. */
  get perms(): Permissions { return normalizePermissions(this.state.team?.perms); }

  /** Questa persona del team (io, se non dico chi) può fare l'azione? Il titolare sempre; fuori dal team nessuno. */
  mayDo(action: Action, id: PeerId = this.id): boolean {
    const team = this.state.team;
    if (!team || team.left || !isActiveMember(team, id)) return false;
    if (isOwner(team, id)) return true;
    return can(team.members[id].role, action, this.perms);
  }

  /** Ho chiesto un invito al titolare e aspetto il codice. */
  get invitePending(): boolean {
    const owner = this.state.team?.owner;
    return !!owner && this.state.outbox.some((o) => o.to === owner && o.p.t === 'req' && o.p.req.op === 'invite');
  }

  /** Una persona su cui chi non è titolare può agire: nel team, non il titolare, non io. */
  private canTarget(id: PeerId): boolean {
    const team = this.state.team;
    return !!team && id !== team.owner && id !== this.id && isActiveMember(team, id);
  }

  /** Chiedo al titolare di fare una cosa per me (una richiesta uguale già in fila non si ripete). */
  private request(req: TeamRequest): boolean {
    const team = this.state.team;
    if (!team || this.isOwner || !isActiveMember(team, this.id)) return false;
    const same = JSON.stringify(req);
    if (this.state.outbox.some((o) => o.to === team.owner && o.p.t === 'req' && JSON.stringify(o.p.req) === same)) return true;
    this.state.outbox.push(this.item(team.owner, { t: 'req', eid: randomId(this.d.random), req }));
    this.dirtyMeta = true;
    this.commit();
    this.kick();
    return true;
  }

  /** Cambia la tabella dei permessi del team: il titolare la manda a tutti, chi ha «ruoli» la chiede al titolare. */
  setPerms(raw: TeamPerms | Permissions): boolean {
    const team = this.state.team;
    const perms = cleanPerms(raw);
    if (!team || !perms) return false;
    if (!this.isOwner) return this.mayDo('ruoli') && this.request({ op: 'perms', perms });
    if (team.perms && JSON.stringify(team.perms) === JSON.stringify(perms)) return false;
    team.perms = perms;
    this.bumpRoster([]);
    return true;
  }

  /** Divento titolare di un team nuovo. Non si può se sono già in un team con altre persone. */
  createTeam(rawName: string): boolean {
    const name = cleanName(rawName, LIMITS.teamName) || 'Il mio team';
    const team = this.state.team;
    if (team && !team.left && Object.values(team.members).some((m) => m.id !== this.id && !m.removed)) return false;
    const now = this.d.now();
    this.state.team = {
      id: `t${randomId(this.d.random)}`, name, owner: this.id, rev: 1,
      members: { [this.id]: { id: this.id, name: this.state.me.name, role: 'titolare', remote: 'always', joinedAt: now } },
    };
    this.state.joining = undefined;
    this.state.invites = [];
    this.dirtyMeta = true;
    this.commit();
    return true;
  }

  /** Il codice dell'invito (QR, testo, link). Vale 24 ore e una volta sola; finché non è usato resta lo stesso. */
  teamInvite(addrs: string[] = this.d.myAddrs?.() ?? []): string {
    const team = this.state.team;
    if (!team) return '';
    if (!this.isOwner) return this.delegatedInvite();
    const now = this.d.now();
    const live = this.state.invites.filter((i) => i.exp > now).slice(-10);
    if (live.length !== this.state.invites.length) { this.state.invites = live; this.dirtyMeta = true; }
    // i codici chiesti da un collega (`by`) sono suoi: il mio resta il mio
    let current = [...live].reverse().find((i) => !i.by);
    if (!current) {
      current = { token: randomId(this.d.random, 12), exp: now + LIMITS.inviteMs };
      this.state.invites.push(current);
      this.dirtyMeta = true;
    }
    this.commit();
    return buildTeamCode({ owner: this.id, token: current.token, team: team.name, ownerName: this.state.me.name, addrs });
  }

  /** Chi può invitare ma non è titolare: il codice avuto dal titolare; se non c'è (o è scaduto) lo chiedo e per ora ''. */
  private delegatedInvite(): string {
    const team = this.state.team!;
    if (!this.mayDo('invitare')) return '';
    const now = this.d.now();
    const d = this.state.delegated;
    if (d && d.exp > now) {
      const owner = team.members[team.owner];
      const addrs = [...new Set([...(owner?.addrs ?? []), ...(this.state.contacts[team.owner]?.addrs ?? [])])].slice(0, LIMITS.addrs);
      return buildTeamCode({ owner: team.owner, token: d.token, team: team.name, ownerName: owner?.name || this.nameOf(team.owner), addrs });
    }
    if (d) { this.state.delegated = undefined; this.dirtyMeta = true; }
    this.request({ op: 'invite' });
    return '';
  }

  /** Legge un invito senza usarlo (per far vedere a chi entra il nome del team e del titolare). */
  readInvite(text: unknown): CodeCheck { return readTeamCode(text, this.id); }

  /** Uso l'invito: mando la mia richiesta, cifrata per il titolare. Entro davvero quando arriva l'elenco del team. */
  joinTeam(text: unknown): CodeCheck | { ok: false; reason: 'gia-nel-team' } {
    const check = readTeamCode(text, this.id);
    if (!check.ok) return check;
    const { owner, token, team: teamName, ownerName, addrs } = check.code;
    const team = this.state.team;
    if (team && !team.left && team.owner !== owner && Object.values(team.members).some((m) => m.id !== this.id && !m.removed)) {
      return { ok: false, reason: 'gia-nel-team' };
    }
    const now = this.d.now();
    this.state.joining = { owner, token, team: teamName, ownerName, addrs, at: now };
    const known = this.state.contacts[owner];
    // `...known`: restano foto, ultimo contatto e «da quando» (2/12: prima si perdevano e diventava «Mai collegato»)
    this.state.contacts[owner] = {
      ...known, id: owner, name: known?.name || ownerName || NO_NAME, addedAt: known?.addedAt ?? now, via: 'team',
      state: known?.state === 'ok' && team?.owner === owner && !team.left ? 'ok' : 'pending', ...(addrs.length && { addrs }),
    };
    this.ensureDirect(owner);
    // una sola richiesta, davanti a ciò che è già in fila per lui
    this.state.outbox = this.state.outbox.filter((o) => !(o.to === owner && o.p.t === 'join'));
    const item = this.item(owner, { t: 'join', eid: randomId(this.d.random), token, name: this.state.me.name, ...this.addrsField() });
    const first = this.state.outbox.findIndex((o) => o.to === owner);
    if (first < 0) this.state.outbox.push(item); else this.state.outbox.splice(first, 0, item);
    this.dirtyMeta = true;
    this.commit();
    this.kick();
    return check;
  }

  /** Solo il titolare: togliere una persona dal team (resta nella storia, nessuno le scrive più). */
  removeMember(id: PeerId): boolean {
    if (!this.isOwner) return this.mayDo('persone') && this.canTarget(id) && this.request({ op: 'remove', id });
    return this.changeMember(id, (m) => (m.removed ? null : { ...m, removed: true }));
  }

  /** Ruolo di una persona: il titolare lo cambia, chi ha «ruoli» lo chiede al titolare. Titolare non si diventa. */
  setRole(id: PeerId, role: TeamRole): boolean {
    if (role === 'titolare') return false;
    if (!this.isOwner) return this.mayDo('ruoli') && this.canTarget(id) && this.state.team!.members[id].role !== role && this.request({ op: 'role', id, role });
    return this.changeMember(id, (m) => (m.role === role ? null : { ...m, role }));
  }

  /** Solo il titolare: permesso di collegarsi da lontano (`'no'`, `'always'` o fino a un'ora). Risponde anche a una richiesta. */
  setRemote(id: PeerId, grant: RemoteGrant): boolean {
    if (!this.isOwner) return this.mayDo('persone') && this.canTarget(id) && this.request({ op: 'remote', id, grant });
    const team = this.state.team;
    const asked = !!team?.asks?.[id];
    const before = team?.members[id];
    if (!team || !before || before.removed || (before.remote === grant && !asked)) return false;
    if (asked) delete team.asks![id];
    // la risposta va sempre all'operaio, anche un «no» uguale a prima: per lui è la risposta alla domanda
    const now = this.d.now();
    const changed = this.changeMember(id, (m) => ({ ...m, remote: grant, answeredAt: now }));
    if (changed) this.system(id, remoteAnswerText(grant, now, this.state.me.name, before.name || NO_NAME, true));
    return changed;
  }

  renameTeam(rawName: string): boolean {
    const team = this.state.team;
    const name = cleanName(rawName, LIMITS.teamName);
    if (!team || !this.isOwner || !name || name === team.name) return false;
    team.name = name;
    this.bumpRoster([]);
    return true;
  }

  /** Operaio: chiedo al titolare di potermi collegare da lontano. */
  askRemote(): boolean {
    const team = this.state.team;
    if (!team || this.isOwner || !isActiveMember(team, this.id)) return false;
    this.state.outbox = this.state.outbox.filter((o) => !(o.to === team.owner && o.p.t === 'ask'));
    this.state.outbox.push(this.item(team.owner, { t: 'ask', eid: randomId(this.d.random), name: this.state.me.name }));
    this.state.askedAt = this.d.now();
    this.dirtyMeta = true;
    this.commit();
    this.kick();
    return true;
  }

  private changeMember(id: PeerId, change: (m: TeamMember) => TeamMember | null): boolean {
    const team = this.state.team;
    if (!team || !this.isOwner || id === this.id) return false;
    const current = team.members[id];
    if (!current) return false;
    const next = change(current);
    if (!next) return false;
    team.members[id] = next;
    if (next.removed && !current.removed) {
      // a chi è tolto non parte più niente, salvo l'elenco nuovo che glielo dice
      this.state.outbox = this.state.outbox.filter((o) => o.to !== id || o.p.t === 'roster');
      if (team.asks?.[id]) delete team.asks[id];
      this.system(id, `Hai tolto ${current.name || NO_NAME} dal team`);
    }
    this.bumpRoster(next.removed && !current.removed ? [id] : []);
    return true;
  }

  /** Nuova versione dell'elenco: a tutti quelli del team (e a chi è appena stato tolto, perché lo sappia). */
  private bumpRoster(alsoTo: PeerId[]): void {
    const team = this.state.team!;
    team.rev += 1;
    const recipients = Object.values(team.members).filter((m) => m.id !== this.id && !m.removed).map((m) => m.id);
    this.sendRoster([...recipients, ...alsoTo]);
    this.dirtyMeta = true;
    this.commit();
    this.kick();
  }

  private sendRoster(recipients: PeerId[]): void {
    const team = this.state.team!;
    const wire: TeamWire = { id: team.id, name: team.name, owner: team.owner, rev: team.rev, members: Object.values(team.members), ...(team.perms && { perms: team.perms }) };
    for (const r of new Set(recipients)) {
      // vale solo l'ultimo elenco: quelli di prima ancora in fila si tolgono
      this.state.outbox = this.state.outbox.filter((o) => !(o.to === r && o.p.t === 'roster'));
      this.state.outbox.push(this.item(r, { t: 'roster', eid: randomId(this.d.random), team: wire }));
    }
  }

  /** che dispositivo sono, nel «ci sono» (5/12): le app di prima lo ignorano */
  private devField(): { dev?: DeviceKind } {
    return this.d.device ? { dev: this.d.device } : {};
  }

  private addrsField(): { addrs?: string[] } {
    const addrs = this.d.myAddrs?.() ?? [];
    return addrs.length ? { addrs: addrs.slice(0, LIMITS.addrs) } : {};
  }

  /** Questa busta può passare da internet tra me e quel telefono? (Il Wi-Fi del negozio va sempre bene.) */
  netOk(peer: PeerId, type: Payload['t']): boolean {
    if (type === 'ack' || type === 'join' || type === 'ask' || type === 'req' || type === 'code') return true;
    const team = this.state.team;
    if (type === 'roster') return this.isOwner || peer === team?.owner || peer === this.state.joining?.owner;
    return netLink(team, this.id, peer, this.d.now());
  }

  /** Si può scrivere a questa persona (siamo tutti e due nel team). */
  canTalk(peer: PeerId): boolean { return canTalk(this.state.team, this.id, peer); }

  // -------------------------------------------------------------------------
  // Messaggi
  // -------------------------------------------------------------------------
  sendText(convId: string, rawText: string, re?: string): Message | null {
    const conv = this.state.convs[convId];
    const text = cleanText(rawText);
    if (!conv || conv.left || !text) return null;
    const now = this.d.now();
    const recipients = (conv.kind === 'group' ? conv.members.filter((m) => m !== this.id) : [conv.id]).filter((m) => this.canTalk(m));
    if (!recipients.length) return null;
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
        if (!this.canTalk(sender)) continue;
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
    const others = [...new Set(memberIds)].filter((m) => this.canTalk(m)).slice(0, LIMITS.members - 1);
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
      : [...new Set(patch.members)].filter((m) => this.canTalk(m)).slice(0, LIMITS.members - 1);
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
  /** Una busta arrivata (dal Wi-Fi del negozio o da internet). Tutto ciò che non si apre o non torna si ignora in silenzio. */
  receive(raw: unknown, via: Via = 'net'): void {
    this.lastVia = via;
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
    // da internet passa solo ciò che poteva passarci (senza conferma: chi l'ha mandata riprova, magari dal Wi-Fi)
    if (via === 'net' && !this.netOk(from, p.t)) return;
    // solo un «ci sono» dice se l'app dell'altro è aperta o dietro; le altre buste aggiornano solo l'ora
    this.saw(from, p.t === 'hello' ? p.away === true : undefined);
    if (p.t === 'join') this.onJoin(from, p);
    else if (p.t === 'roster') this.onRoster(from, p.eid, p.team);
    else if (p.t === 'ask') this.onAsk(from, p);
    else if (p.t === 'req') this.onReq(from, p);
    else if (p.t === 'code') this.onCode(from, p);
    else if (p.t === 'ack') { if (known) this.onAck(from, p); }
    else if (known && this.canTalk(from)) {
      if ((p.t === 'msg' || p.t === 'hello') && p.name && p.name !== known.name) {
        this.state.contacts[from] = { ...this.state.contacts[from], name: p.name };
        // il titolare tiene il nome di adesso nell'elenco (parte col prossimo elenco)
        const member = this.isOwner ? this.state.team!.members[from] : undefined;
        if (member) member.name = p.name;
        this.dirtyMeta = true;
      }
      if (p.t === 'hello' && p.addrs) this.learnAddrs(from, p.addrs);
      if (p.t === 'hello' && p.dev && this.state.contacts[from].dev !== p.dev) {
        this.state.contacts[from] = { ...this.state.contacts[from], dev: p.dev };
        this.dirtyMeta = true;
      }
      // il livello della sua app: 0 se non lo dice (app di prima). Serve al titolare per vedere chi è rimasto indietro.
      if (p.t === 'hello' && (this.state.contacts[from].pv ?? -1) !== (p.pv ?? 0)) {
        this.state.contacts[from] = { ...this.state.contacts[from], pv: p.pv ?? 0 };
        this.dirtyMeta = true;
      }
      if (p.t === 'msg') this.onMsg(from, p);
      else if (p.t === 'read') this.onRead(from, p);
      else if (p.t === 'group') this.onGroup(from, p);
      else if (p.t === 'photo') this.onPhoto(from, p);
      else if (p.t === 'hello' && !p.back) this.sendNow(from, { t: 'hello', name: this.state.me.name, ...this.devField(), back: true, ...this.addrsField(), ...this.awayField() });
      // un «ci sono» vuol dire che si è appena (ri)acceso: ciò che aspettava la sua conferma riparte subito
      this.heard(from, p.t === 'hello' && !p.back);
    }
    this.commit();
  }

  /** Il trasporto è (di nuovo) collegato: «ci sono» a tutto il team e fila da capo. */
  online(): void {
    this.fails.clear();
    this.retryAt.clear();
    for (const o of this.state.outbox) if (o.nextAt === PARKED) { o.nextAt = 0; o.tries = 0; }
    const now = this.d.now();
    for (const c of Object.values(this.state.contacts)) {
      if (!this.canTalk(c.id)) continue;
      this.probed.set(c.id, now);
      this.sendNow(c.id, { t: 'hello', name: this.state.me.name, ...this.devField(), ...this.addrsField(), ...this.awayField() });
    }
    this.kick();
  }

  /** Il Wi-Fi del negozio ha appena collegato quel telefono: ciò che aspettava riparte subito da lì. */
  linkUp(peer: PeerId): void {
    for (const k of [`${peer}+`, `${peer}-`]) { this.fails.delete(k); this.retryAt.delete(k); }
    if (this.canTalk(peer)) {
      this.probed.set(peer, this.d.now());
      this.sendNow(peer, { t: 'hello', name: this.state.me.name, ...this.devField(), ...this.addrsField(), ...this.awayField() });
    }
    this.heard(peer, true);
    this.kick();
  }

  /** Manda ciò che è pronto. Si chiama quando scatta `nextDue()` e dopo ogni novità. */
  async tick(): Promise<void> {
    const now = this.d.now();
    const due = new Set<PeerId>();
    const waiting = new Set<PeerId>();
    for (const o of this.state.outbox) {
      if (now < (this.retryAt.get(this.lane(o)) ?? 0)) continue;
      if (o.nextAt <= now) due.add(o.to);
      else if (o.nextAt === PARKED) waiting.add(o.to);
    }
    for (const peer of waiting) {
      if (due.has(peer) || now - (this.probed.get(peer) ?? -PROBE_MS) < PROBE_MS || !this.canTalk(peer)) continue;
      this.probed.set(peer, now);
      this.sendNow(peer, { t: 'hello', name: this.state.me.name, ...this.devField(), ...this.addrsField(), ...this.awayField() });
    }
    await Promise.all([...due].map((peer) => this.pump(peer)));
    this.commit();
  }

  /** Quando richiamare `tick()`; undefined se non c'è nulla da mandare. */
  nextDue(): number | undefined {
    let next: number | undefined;
    const consider = (t: number) => { if (next === undefined || t < next) next = t; };
    for (const o of this.state.outbox) {
      const after = this.retryAt.get(this.lane(o)) ?? 0;
      if (o.nextAt === PARKED) consider(Math.max(after, (this.probed.get(o.to) ?? -PROBE_MS) + PROBE_MS));
      else consider(Math.max(after, o.nextAt));
    }
    return next;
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
    try {
      const { n, c } = seal(JSON.stringify(payload), key, this.d.random);
      return (await this.d.post(peer, { v: 1, f: this.id, n, c }, this.netOk(peer, payload.t))) === true;
    } catch { return false; }
  }

  /** telefono + «può usare internet» (`+`) o «solo Wi-Fi» (`-`) */
  private lane(o: OutItem): string { return `${o.to}${this.netOk(o.to, o.p.t) ? '+' : '-'}`; }

  private track(p: Promise<void>): void {
    this.running.add(p);
    void p.finally(() => this.running.delete(p));
  }

  private kick(): void { this.track(this.tick().catch(() => {})); }

  /** I campi di ogni «ci sono»: se l'app è dietro, e il livello del protocollo di questa app (`proto.ts`). */
  private awayField(): { away?: true; pv: number } { return { ...(this.awayNow && { away: true as const }), pv: NET_PROTO }; }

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
        const item = this.state.outbox.find((o) => o.to === peer && o.nextAt <= now && now >= (this.retryAt.get(this.lane(o)) ?? 0));
        if (!item) return;
        const lane = this.lane(item);
        // prenotata: una conferma che arriva mentre parte non la fa ripartire subito
        item.nextAt = now + RETRY_MS[0];
        const ok = await this.post(peer, item.p);
        const after = this.d.now();
        if (!ok) {
          // nessuna strada adesso verso quel telefono: si riprova più tardi, o appena si collega sul Wi-Fi
          item.nextAt = 0;
          const fails = (this.fails.get(lane) ?? 0) + 1;
          this.fails.set(lane, fails);
          this.retryAt.set(lane, after + FAIL_MS[Math.min(fails, FAIL_MS.length) - 1]);
          continue;
        }
        this.fails.delete(lane);
        this.retryAt.delete(lane);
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

  /** Quel telefono si è fatto sentire adesso: ora dell'ultimo contatto e «esco» (`undefined`: resta com'era). */
  private saw(peer: PeerId, said?: boolean): void {
    const c = this.state.contacts[peer];
    if (!c) return;
    const away = said ?? !!c.away;
    const now = this.d.now();
    if (!!c.away === away && c.seenAt !== undefined && now - c.seenAt < SEEN_SAVE_MS && now >= c.seenAt) return;
    // «da quando» è in linea (o raggiungibile): riparte se prima non si sentiva o se è passato da aperta a dietro
    const wasOn = c.seenAt !== undefined && now >= c.seenAt && now - c.seenAt < ONLINE_MS;
    const next: Contact = { ...c, seenAt: now, since: wasOn && !!c.away === away && c.since !== undefined ? c.since : now };
    if (away) next.away = true; else delete next.away;
    this.state.contacts[peer] = next;
    this.dirtyMeta = true;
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
    if (this.dirtyMeta || this.dirtyConvs.size) {
      const what = { meta: this.dirtyMeta, convs: [...this.dirtyConvs] };
      this.dirtyMeta = false;
      this.dirtyConvs.clear();
      this.d.changed?.(what);
    }
    this.releaseAcks();
  }

  /** Conferme dei messaggi ricevuti che aspettano la scrittura in memoria (`persist`). */
  private readonly heldAcks: { to: PeerId; eid: string }[] = [];
  private ackAfterSave(to: PeerId, eid: string): void {
    if (!this.d.persist) { this.sendNow(to, { t: 'ack', eids: [eid] }); return; }
    this.heldAcks.push({ to, eid });
  }
  private releaseAcks(): void {
    if (!this.heldAcks.length || !this.d.persist) return;
    const acks = this.heldAcks.splice(0);
    // non entra in `idle()`: la scrittura può durare; le conferme, quando partono, sono seguite da `sendNow`
    void this.d.persist().then(() => {
      for (const a of acks) this.sendNow(a.to, { t: 'ack', eids: [a.eid] });
    }, () => { /* niente conferma: chi ha scritto riprova e il messaggio arriva di nuovo */ });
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

  /** Titolare: qualcuno usa un mio invito. Con un invito valido entra; chi è già dentro riceve di nuovo l'elenco. */
  private onJoin(from: PeerId, p: Extract<Payload, { t: 'join' }>): void {
    const team = this.state.team;
    if (!team || !this.isOwner) return;
    const now = this.d.now();
    const member = team.members[from];
    if (member && !member.removed) {
      // richiesta ripetuta (la mia conferma si era persa): l'invito è già usato, l'elenco riparte
      this.sendNow(from, { t: 'ack', eids: [p.eid] });
      this.sendRoster([from]);
      this.dirtyMeta = true;
      this.kick();
      return;
    }
    const invite = this.state.invites.findIndex((i) => i.token === p.token && i.exp > now);
    if (invite < 0) return;
    this.state.invites.splice(invite, 1);
    const name = p.name || this.state.contacts[from]?.name || NO_NAME;
    team.members[from] = {
      id: from, name, role: member?.role && member.role !== 'titolare' ? member.role : 'operatore',
      // chi rientra dopo essere stato tolto riparte senza permesso fuori dal negozio
      remote: 'no',
      joinedAt: now, ...(p.addrs && { addrs: p.addrs }),
    };
    const known = this.state.contacts[from];
    this.state.contacts[from] = { ...known, id: from, name, addedAt: known?.addedAt ?? now, via: 'team', state: 'ok', ...(p.addrs && { addrs: p.addrs }) };
    this.ensureDirect(from);
    this.system(from, `${name} è entrato nel team`);
    this.sendNow(from, { t: 'ack', eids: [p.eid] });
    this.bumpRoster([]);
    this.sharePhoto([from]);
    this.heard(from);
  }

  /** L'elenco del team, solo dal titolare (o da chi mi ha dato l'invito che sto usando). */
  private onRoster(from: PeerId, eid: string, wire: TeamWire): void {
    const team = this.state.team;
    const joining = this.state.joining;
    const fromOwner = !!team && !this.isOwner && team.owner === from;
    const fromInviter = !!joining && joining.owner === from;
    if ((!fromOwner && !fromInviter) || wire.owner !== from) return;
    this.sendNow(from, { t: 'ack', eids: [eid] });
    const same = team && team.id === wire.id && team.owner === from;
    if (same && wire.rev <= team!.rev) return;
    const now = this.d.now();
    const me = wire.members.find((m) => m.id === this.id);
    const inside = !!me && !me.removed;
    // non ero nel team e non ci sono nemmeno adesso: non mi riguarda
    if (!same && !inside) return;
    const members: Record<PeerId, TeamMember> = {};
    for (const m of wire.members) members[m.id] = m;
    const wasLeft = !!team?.left;
    const oldMine = team?.members[this.id];
    // è entrato qualcuno: il codice che avevo dal titolare può essere stato usato, il prossimo lo richiedo
    if (this.state.delegated && wire.members.some((m) => !m.removed && (!team?.members[m.id] || team.members[m.id].removed))) this.state.delegated = undefined;
    this.state.team = { id: wire.id, name: wire.name, owner: wire.owner, rev: wire.rev, members, ...(!inside && { left: true }), ...(wire.perms && { perms: wire.perms }) };
    if (fromInviter && inside) this.state.joining = undefined;
    const newPeers: PeerId[] = [];
    for (const m of wire.members) {
      if (m.id === this.id || m.removed) continue;
      const known = this.state.contacts[m.id];
      // `...known`: foto, ultimo contatto e «da quando» restano anche quando arriva l'elenco nuovo (2/12: prima ogni
      // elenco li cancellava e chi si staccava risultava «Mai collegato»)
      this.state.contacts[m.id] = {
        ...known, id: m.id, name: known?.name || m.name || NO_NAME, addedAt: known?.addedAt ?? now, via: 'team', state: 'ok',
        ...((m.addrs ?? known?.addrs) && { addrs: m.addrs ?? known?.addrs }),
      };
      // collega nuovo per me (o team nuovo): gli mando la mia foto
      if (!same || !known || known.via !== 'team' || known.state !== 'ok') newPeers.push(m.id);
      const fresh = !this.state.convs[m.id];
      this.ensureDirect(m.id);
      if (fresh || !same) this.heard(m.id);
    }
    if (inside) this.sharePhoto(newPeers);
    const owner = this.nameOf(from);
    if (same && inside && me!.answeredAt && (me!.answeredAt !== oldMine?.answeredAt || me!.remote !== oldMine?.remote)) {
      // il titolare ha risposto alla mia richiesta (o ha cambiato il permesso): lo dico nella chat con lui
      this.system(from, remoteAnswerText(me!.remote, now, owner, this.state.me.name, false));
      this.state.askedAt = undefined;
    }
    if (!same && inside) this.system(from, `Sei entrato nel team «${wire.name || 'Team'}» di ${owner}`);
    if (!inside && !wasLeft) {
      this.system(from, `${owner} ti ha tolto dal team`);
      // fuori dal team: ciò che era in fila non parte più (restano le conferme)
      this.state.outbox = [];
    } else if (inside && wasLeft) this.system(from, `${owner} ti ha fatto rientrare nel team`);
    if (inside) {
      // colleghi tolti: niente più in fila per loro
      const gone = new Set(wire.members.filter((m) => m.removed).map((m) => m.id));
      this.state.outbox = this.state.outbox.filter((o) => !gone.has(o.to));
    }
    this.dirtyMeta = true;
  }

  /** Titolare: un collega mi chiede di fare una cosa per lui. La faccio solo se la mia tabella lo permette al suo ruolo. */
  private onReq(from: PeerId, p: Extract<Payload, { t: 'req' }>): void {
    const team = this.state.team;
    if (!team || !this.isOwner || !isActiveMember(team, from)) return;
    this.sendNow(from, { t: 'ack', eids: [p.eid] });
    const req = p.req;
    const who = team.members[from].name || NO_NAME;
    if (req.op === 'invite') {
      if (!this.mayDo('invitare', from)) return;
      const now = this.d.now();
      const invite = { token: randomId(this.d.random, 12), exp: now + LIMITS.inviteMs, by: from };
      this.state.invites = [...this.state.invites.filter((i) => i.exp > now).slice(-20), invite];
      this.state.outbox.push(this.item(from, { t: 'code', eid: randomId(this.d.random), token: invite.token, exp: invite.exp }));
      this.dirtyMeta = true;
      this.kick();
      return;
    }
    if (req.op === 'perms') {
      if (this.mayDo('ruoli', from) && this.setPerms(req.perms)) this.system(from, `${who} ha cambiato i permessi dei ruoli`);
      return;
    }
    // su chi si agisce: nel team, non il titolare, non chi chiede
    if (req.id === team.owner || req.id === from || !isActiveMember(team, req.id)) return;
    const target = team.members[req.id].name || NO_NAME;
    if (req.op === 'role') {
      if (this.mayDo('ruoli', from) && this.setRole(req.id, req.role)) this.system(from, `${who} ha dato a ${target} il ruolo ${roleLabel(req.role)}`);
    } else if (req.op === 'remove') {
      if (this.mayDo('persone', from) && this.removeMember(req.id)) this.system(from, `${who} ha tolto ${target} dal team`);
    } else if (req.op === 'remote') {
      if (this.mayDo('persone', from)) this.setRemote(req.id, req.grant);
    }
  }

  /** Dal titolare: il codice d'invito che gli avevo chiesto. */
  private onCode(from: PeerId, p: Extract<Payload, { t: 'code' }>): void {
    const team = this.state.team;
    if (!team || this.isOwner || team.owner !== from) return;
    this.sendNow(from, { t: 'ack', eids: [p.eid] });
    this.state.delegated = { token: p.token, exp: p.exp };
    this.dirtyMeta = true;
  }

  /** Titolare: un operaio chiede di potersi collegare da lontano. */
  private onAsk(from: PeerId, p: Extract<Payload, { t: 'ask' }>): void {
    const team = this.state.team;
    if (!team || !this.isOwner || !isActiveMember(team, from)) return;
    this.sendNow(from, { t: 'ack', eids: [p.eid] });
    team.asks = { ...team.asks, [from]: this.d.now() };
    this.dirtyMeta = true;
  }

  private learnAddrs(from: PeerId, addrs: string[]): void {
    const c = this.state.contacts[from];
    if (c && JSON.stringify(c.addrs ?? []) !== JSON.stringify(addrs)) { this.state.contacts[from] = { ...c, addrs }; this.dirtyMeta = true; }
    const m = this.isOwner ? this.state.team?.members[from] : undefined;
    if (m && JSON.stringify(m.addrs ?? []) !== JSON.stringify(addrs)) { m.addrs = addrs; this.dirtyMeta = true; }
  }

  private onMsg(from: PeerId, p: Extract<Payload, { t: 'msg' }>): void {
    const convId = p.conv === '' ? from : p.conv;
    let conv = this.state.convs[convId];
    if (p.conv === '') conv = conv ?? this.ensureDirect(from);
    // gruppo che non conosco (l'elenco non è ancora arrivato) o di cui chi scrive non fa parte: niente conferma,
    // così chi scrive riprova
    else if (!conv || conv.kind !== 'group' || conv.left || !conv.members.includes(from)) return;
    this.ackAfterSave(from, p.eid);
    if ((this.messages[convId] ?? []).some((m) => m.id === p.id)) return; // già ricevuto: niente doppi
    const message: Message = { id: p.id, conv: convId, from, kind: 'text', text: p.text, at: p.at, arrivedAt: this.d.now(), ...(p.re && { re: p.re }) };
    this.append(convId, message);
    this.d.log?.(`messaggio di ${this.nameOf(from)} arrivato ${this.lastVia === 'lan' ? 'dal Wi-Fi' : 'da internet'}`);
    if (this.openConv === convId) this.markRead(convId);
    else { conv.unread += 1; this.dirtyMeta = true; }
    this.d.incoming?.(conv, message);
  }

  private onPhoto(from: PeerId, p: Extract<Payload, { t: 'photo' }>): void {
    this.sendNow(from, { t: 'ack', eids: [p.eid] });
    const c = this.state.contacts[from];
    if (!c || (c.photoAt ?? 0) >= p.at) return;
    const { photo: _old, ...rest } = c;
    this.state.contacts[from] = { ...rest, photoAt: p.at, ...(p.photo && { photo: p.photo }) };
    this.dirtyMeta = true;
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
      if (item.p.t === 'msg') {
        this.setStatus(item.p.conv === '' ? from : item.p.conv, item.p.id, from, 'delivered');
        this.d.log?.(`messaggio a ${this.nameOf(from)} confermato ${this.lastVia === 'lan' ? 'dal Wi-Fi' : 'da internet'} dopo ${Math.max(0, this.d.now() - item.p.at)} ms (invii ${item.tries})`);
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
      if (m.id === this.id || this.state.contacts[m.id] || !this.canTalk(m.id)) continue;
      const contact: Contact = { id: m.id, name: m.name || NO_NAME, addedAt: now, via: 'team', state: 'ok' };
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
