// Chat tra operatori (ticket 37, fetta CHAT2 — prima versione del 2 dicembre 2026). Tipi comuni.
//
// Chi è chi: ogni telefono ha una coppia di chiavi (libreria `tweetnacl`, `utils/chat/crypto.ts`). L'identità di un
// telefono nella chat È la sua chiave pubblica (testo base64url di 43 caratteri): non c'è un id da tenere allineato a
// una chiave. Il nome viaggia dentro le buste cifrate, mai fuori.

/** Chiave pubblica del telefono, base64url: è anche l'id della persona nella chat. */
export type PeerId = string;

export type MsgStatus = 'pending' | 'sent' | 'delivered' | 'read';

export interface Contact {
  id: PeerId;
  name: string;
  addedAt: number;
  /** `qr`: collegato leggendo il codice; `group`: presentato da chi ha creato un gruppo. */
  via: 'qr' | 'group';
  /** `pending`: ho letto il suo codice ma non ha ancora confermato. */
  state: 'ok' | 'pending';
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

interface Base { s: PeerId; r: PeerId }
/** Contenuto della busta (cifrato). `s` e `r` (chi manda, per chi) si controllano all'apertura. */
export type Payload = Base & (
  | { t: 'msg'; eid: string; id: string; conv: string; text: string; at: number; name: string; re?: string }
  | { t: 'read'; eid: string; conv: string; ids: string[] }
  | { t: 'pair'; eid: string; token: string; name: string }
  | { t: 'group'; eid: string; gid: string; name: string; admin: PeerId; members: { id: PeerId; name: string }[]; rev: number }
  | { t: 'ack'; eids: string[] }
  | { t: 'hello'; name: string; back?: boolean }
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

export interface Invite { token: string; exp: number }

export interface ChatState {
  v: 1;
  me: { id: PeerId; name: string };
  contacts: Record<PeerId, Contact>;
  convs: Record<string, Conversation>;
  outbox: OutItem[];
  invites: Invite[];
}

export interface ChatSnapshot { state: ChatState; messages: Record<string, Message[]> }
