// Avvisi dei messaggi (3 dicembre 2026, richiesta dell'utente): suono scelto in Suoni e notifiche › Chat e pop-up
// fuori dall'app con la foto di chi scrive (come WhatsApp). Funzioni pure: il pop-up lo fa `src/services/chat/notify.ts`
// (modulo Android `SyncroNotify`), il suono `services/SoundService.ts`.
import { avatarColor, contactName, initials, titleOf } from './view';
import type { ChatState, Conversation, Message } from './types';

export interface ChatAlert {
  /** evento di Suoni e notifiche da suonare, o null */
  sound: 'chat.message' | 'chat.group' | null;
  /** pop-up di sistema (si vede anche fuori dall'app) */
  popup: boolean;
}

/** Cosa fare quando arriva un messaggio: niente se sto guardando proprio quella conversazione con l'app davanti;
 *  altrimenti suono e pop-up, anche con l'app aperta su un'altra schermata. */
export function chatAlert(conv: Conversation, message: Message, appActive: boolean, openConv: string | null): ChatAlert {
  if (message.kind !== 'text') return { sound: null, popup: false };
  if (appActive && openConv === conv.id) return { sound: null, popup: false };
  return { sound: conv.kind === 'group' ? 'chat.group' : 'chat.message', popup: true };
}

export interface ChatPopup {
  /** una notifica per conversazione: i messaggi nuovi si aggiungono a quella */
  convId: string;
  /** nome del gruppo, vuoto a due */
  group: string;
  senderId: string;
  senderName: string;
  /** `data:image/…` piccola, o vuoto (Android mette le iniziali) */
  senderPhoto: string;
  text: string;
  at: number;
  /** la faccia senza foto, come l'avatar dell'app: colore, iniziali (vuote per un gruppo) e se è un gruppo.
   *  La usa la bolla tonda dell'app (`ChatHeads.kt`). */
  faceColor?: string;
  faceText?: string;
  faceGroup?: boolean;
}

export const POPUP_TEXT_MAX = 400;

export function popupOf(state: ChatState, conv: Conversation, message: Message): ChatPopup {
  const text = message.text.length > POPUP_TEXT_MAX ? `${message.text.slice(0, POPUP_TEXT_MAX - 1)}…` : message.text;
  return {
    convId: conv.id,
    group: conv.kind === 'group' ? titleOf(conv, state.contacts) : '',
    senderId: message.from,
    senderName: contactName(state.contacts, message.from),
    senderPhoto: state.contacts[message.from]?.photo ?? '',
    text,
    at: message.at,
    faceColor: avatarColor(conv.kind === 'group' ? conv.id : message.from),
    faceText: conv.kind === 'group' ? '' : initials(contactName(state.contacts, message.from)),
    faceGroup: conv.kind === 'group',
  };
}
