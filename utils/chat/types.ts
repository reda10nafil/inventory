// Chat tra operatori (ticket 37, fetta CHAT2 — prima versione del 2 dicembre 2026). Tipi comuni.
//
// Chi è chi: ogni telefono ha una coppia di chiavi (libreria `tweetnacl`, `utils/chat/crypto.ts`). L'identità di un
// telefono nella chat È la sua chiave pubblica (testo base64url di 43 caratteri): non c'è un id da tenere allineato a
// una chiave. Il nome viaggia dentro le buste cifrate, mai fuori.

/** Chiave pubblica del telefono, base64url: è anche l'id della persona nella chat. */
/** tipo di dispositivo detto nel «ci sono» (5/12, tavola 20): telefono, tablet o computer */
export type DeviceKind = 'phone' | 'tablet' | 'pc';

export type PeerId = string;

export type MsgStatus = 'pending' | 'sent' | 'delivered' | 'read';

export interface Contact {
  id: PeerId;
  name: string;
  addedAt: number;
  /** `team`: collega del team (dall'elenco del titolare); `qr` e `group`: collegamenti della prima versione (2/12),
   *  restano per leggere la storia. */
  via: 'qr' | 'group' | 'team';
  /** `pending`: ho letto il suo codice ma non ha ancora confermato. */
  state: 'ok' | 'pending';
  /** dove trovarlo sul Wi-Fi (`ip:porta`), come l'ha detto lui l'ultima volta */
  addrs?: string[];
  /** la sua foto del profilo (`data:image/…`, piccola) e quando l'ha cambiata */
  photo?: string;
  photoAt?: number;
  /** che dispositivo è (detto nel suo «ci sono», 5/12): per il simbolo nella mappa della rete; assente con le app di prima */
  dev?: DeviceKind;
  /** l'ultima volta che il suo telefono si è fatto sentire (qualunque busta, Wi-Fi o internet) */
  seenAt?: number;
  /** ha detto «esco» (app chiusa o in secondo piano): non è in linea finché non si rifà sentire */
  away?: boolean;
  /** da quando è in linea o raggiungibile senza interruzioni (per «In linea da 12 min») */
  since?: number;
  /** il livello del protocollo detto nel suo ultimo «ci sono» (`proto.ts`): 0 se non l'ha detto (app di prima),
   *  assente finché non si è fatto sentire con questa versione dell'app */
  pv?: number;
}

export interface Conversation {
  /** a due: l'id dell'altra persona; gruppo: `g` + caratteri casuali */
  id: string;
  kind: 'direct' | 'group';
  /** nome del gruppo (a due: vuoto, vale il nome del contatto) */
  name: string;
  /** gruppo: tutti, me compreso; a due: vuoto */
  members: PeerId[];
  /** gruppo: chi l'ha creato e lo può cambiare */
  admin?: PeerId;
  /** gruppo: numero della versione dell'elenco (vale la più alta) */
  rev: number;
  createdAt: number;
  unread: number;
  /** gruppo da cui sono stato tolto: resta la storia, non si scrive più */
  left?: boolean;
}

export interface Message {
  id: string;
  conv: string;
  /** '' per le righe di servizio («Hai creato il gruppo») */
  from: PeerId;
  kind: 'text' | 'system';
  text: string;
  /** ora di chi l'ha scritto (si mostra) */
  at: number;
  /** ora in cui è entrato in questo telefono (ordina l'elenco delle conversazioni) */
  arrivedAt: number;
  /** id del messaggio a cui risponde */
  re?: string;
  /** solo i miei: a che punto è con ogni destinatario */
  to?: Record<PeerId, MsgStatus>;
  /** solo quelli ricevuti: la conferma di lettura è già in fila */
  seen?: boolean;
}

// ---------------------------------------------------------------------------
// Ciò che viaggia
// ---------------------------------------------------------------------------

/** Busta sul trasporto: fuori ci sono solo la chiave pubblica di chi manda e il testo cifrato. */
export interface Envelope { v: 1; f: PeerId; n: string; c: string }
/** Busta della rete del team in byte (4/12): sul Wi-Fi passa così (cornice binaria); verso internet e verso le app di
 *  prima diventa un `Envelope` (`wireEnvelope` di `wire.ts`). Tipo a parte: un `Uint8Array` in `JSON.stringify` darebbe
 *  un oggetto di numeri senza errore. */
export interface BinEnvelope { v: 1; f: PeerId; n: Uint8Array; c: Uint8Array }
export type AnyEnvelope = Envelope | BinEnvelope;

interface Base { s: PeerId; r: PeerId }
/** Contenuto della busta (cifrato). `s` e `r` (chi manda, per chi) si controllano all'apertura. */
export type Payload = Base & (
  | { t: 'msg'; eid: string; id: string; conv: string; text: string; at: number; name: string; re?: string }
  | { t: 'read'; eid: string; conv: string; ids: string[] }
  | { t: 'pair'; eid: string; token: string; name: string }
  | { t: 'group'; eid: string; gid: string; name: string; admin: PeerId; members: { id: PeerId; name: string }[]; rev: number }
  | { t: 'ack'; eids: string[] }
  /** «ci sei?» (`back`: risposta, non chiede risposta); `away`: «esco», l'app va in secondo piano */
  | { t: 'hello'; name: string; back?: boolean; addrs?: string[]; away?: boolean; pv?: number; dev?: DeviceKind }
  | { t: 'join'; eid: string; token: string; name: string; addrs?: string[] }
  | { t: 'roster'; eid: string; team: TeamWire }
  | { t: 'ask'; eid: string; name: string }
  /** al titolare: fai tu questa cosa per me (2/12), se il mio ruolo ha il permesso nella sua tabella */
  | { t: 'req'; eid: string; req: TeamRequest }
  /** dal titolare: un codice d'invito per chi me l'ha chiesto (vale come i suoi: 24 ore, una volta) */
  | { t: 'code'; eid: string; token: string; exp: number }
  /** la mia foto del profilo ai colleghi del team (`''`: tolta) */
  | { t: 'photo'; eid: string; photo: string; at: number }
);
export type ReliablePayload = Extract<Payload, { eid: string }>;

/** Una busta da consegnare: resta in fila finché l'altro telefono non conferma (`ack`). */
export interface OutItem {
  eid: string;
  to: PeerId;
  p: ReliablePayload;
  /** `queued`: mai partita; `posted`: consegnata al trasporto, in attesa della conferma */
  state: 'queued' | 'posted';
  tries: number;
  fails: number;
  nextAt: number;
}

/** `by`: chiesto da un collega che può invitare (il codice è suo, non lo riuso io) */
export interface Invite { token: string; exp: number; by?: PeerId }

// ---------------------------------------------------------------------------
// Team del titolare (OP2, ticket 35 — 2 dicembre 2026)
// ---------------------------------------------------------------------------
export type TeamRole = 'titolare' | 'responsabile' | 'operatore' | 'lettura';
/** Permesso di collegarsi da lontano (da internet): mai, sempre, o fino a un'ora (millisecondi). */
export type RemoteGrant = 'no' | 'always' | number;

export interface TeamMember {
  id: PeerId;
  name: string;
  role: TeamRole;
  remote: RemoteGrant;
  joinedAt: number;
  /** tolto dal team: resta per la storia, nessuno gli scrive più */
  removed?: boolean;
  addrs?: string[];
  /** quando il titolare ha risposto o cambiato il permesso da lontano: chi lo riceve lo dice in chat */
  answeredAt?: number;
}

/** Tabella dei permessi del titolare: ruolo → azione → sì/no (come `Permissions` di `utils/roles.ts`). */
export type TeamPerms = Record<string, Record<string, boolean>>;

/** Cosa si chiede al titolare (2/12): lo fa il suo telefono, se il ruolo di chi chiede ha il permesso. */
export type TeamRequest =
  | { op: 'invite' }
  | { op: 'role'; id: PeerId; role: TeamRole }
  | { op: 'remove'; id: PeerId }
  | { op: 'remote'; id: PeerId; grant: RemoteGrant }
  | { op: 'perms'; perms: TeamPerms };

/** Il team come viaggia nell'elenco del titolare. */
export interface TeamWire { id: string; name: string; owner: PeerId; rev: number; members: TeamMember[]; perms?: TeamPerms }

export interface Team {
  id: string;
  name: string;
  owner: PeerId;
  /** versione dell'elenco: vale la più alta */
  rev: number;
  members: Record<PeerId, TeamMember>;
  /** solo sul telefono del titolare: richieste di collegarsi da lontano in attesa (chi → quando) */
  asks?: Record<PeerId, number>;
  /** solo su un operaio: il titolare mi ha tolto */
  left?: boolean;
  /** la tabella dei permessi del titolare (2/12): vale per tutti nel team */
  perms?: TeamPerms;
}

/** Sul telefono dell'operaio, tra la lettura dell'invito e l'arrivo dell'elenco. */
export interface Joining { owner: PeerId; token: string; team: string; ownerName: string; addrs: string[]; at: number }

export interface ChatState {
  v: 1;
  me: { id: PeerId; name: string; photo?: string; photoAt?: number };
  contacts: Record<PeerId, Contact>;
  convs: Record<string, Conversation>;
  outbox: OutItem[];
  invites: Invite[];
  team?: Team;
  joining?: Joining;
  /** operaio: quando ho chiesto di collegarmi da lontano (finché il titolare non risponde) */
  askedAt?: number;
  /** chi non è titolare ma può invitare: il codice ricevuto dal titolare (finché non entra qualcuno o scade) */
  delegated?: Invite;
}

export interface ChatSnapshot { state: ChatState; messages: Record<string, Message[]> }
