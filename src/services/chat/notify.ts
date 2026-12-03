// Pop-up dei messaggi (3/12): il modulo Android `SyncroNotify` (`android/.../notify/NotifyModule.kt`).
// Senza il modulo (web, iOS, APK vecchio) non fa niente.
import { DeviceEventEmitter, NativeModules, Platform } from 'react-native';
import type { ChatPopup } from '../../../utils/chat/notify';

const mod: {
  showMessage(p: ChatPopup): Promise<boolean>;
  clear(convId: string): void;
  status(): Promise<boolean>;
  openSettings(): void;
  showInfo(tag: string, title: string, text: string): Promise<boolean>;
  bubble(p: ChatPopup & { square?: boolean }): Promise<BubbleResult>;
  openOverlaySettings?(): void;
  headOpened?(p: ChatPopup): void;
  bubbleStatus(convId: string): Promise<BubbleResult>;
  front?(): Promise<'app' | 'bubble' | 'none'>;
  /** false sotto Android 11 (niente bolle) */
  bubbles?: boolean;
} | undefined = Platform.OS === 'android' ? NativeModules.SyncroNotify : undefined;

export const popupsAvailable = !!mod;

/** `ok`: la bolla si è aperta; `off`: le bolle sono spente per l'app (si aprono le impostazioni); `unsupported`:
 *  Android troppo vecchio o APK senza bolle; `overlay`: su questo telefono la bolla tonda la disegna l'app e manca il
 *  permesso «Mostra sopra le altre app» (la chat lo chiede, o si usa la bolla quadrata del telefono). */
export type BubbleResult = 'ok' | 'off' | 'unsupported' | 'error' | 'overlay';

export const bubblesAvailable = !!mod && Platform.OS === 'android' && (Platform.Version as number) >= 30 && mod.bubbles !== false;

/** Il tasto bolla dentro una conversazione: la chat diventa la finestrella rotonda sopra le altre app. */
export async function openChatBubble(p: ChatPopup, square = false): Promise<BubbleResult> {
  if (!mod?.bubble || !bubblesAvailable) return 'unsupported';
  try { return await mod.bubble(square ? { ...p, square } : p); } catch { return 'error'; }
}

/** Bolla tonda dell'app (Poco): la chat aperta nella chat piccola diventa una testa della fila. Altrove non fa niente. */
export function chatHeadOpened(p: ChatPopup): void {
  try { mod?.headOpened?.(p); } catch { /* niente */ }
}

/** La pagina del telefono dove si permette a Syncro Flow di comparire sopra le altre app (bolla tonda). */
export function openOverlaySettings(): void {
  try { mod?.openOverlaySettings?.(); } catch { /* niente */ }
}

export async function showMessagePopup(p: ChatPopup): Promise<boolean> {
  if (!mod) return false;
  try { return !!(await mod.showMessage(p)); } catch { return false; }
}

/** Chi è davanti adesso: l'app o la bolla (fuori da Android, o con un APK vecchio: l'app). */
export async function chatFront(): Promise<'app' | 'bubble' | 'none'> {
  if (!mod?.front) return 'app';
  try { return await mod.front(); } catch { return 'app'; }
}

/** Avvisa quando davanti passa l'app o la bolla (aprirle una sopra l'altra non sempre cambia AppState). */
export function onChatFront(cb: (front: 'app' | 'bubble' | 'none') => void): () => void {
  if (!mod?.front) return () => undefined;
  const sub = DeviceEventEmitter.addListener('syncroFront', cb);
  return () => sub.remove();
}

/** Toglie il pop-up della conversazione aperta; se è aperta nell'app (non nella bolla) chiude anche la sua bolla. */
export function clearMessagePopup(convId: string): void {
  try { mod?.clear(convId); } catch { /* niente da togliere */ }
}

/** true se i pop-up possono comparire (permesso e canale accesi). */
export async function popupsAllowed(): Promise<boolean> {
  if (!mod) return false;
  try { return !!(await mod.status()); } catch { return false; }
}

export function openPopupSettings(): void {
  try { mod?.openSettings(); } catch { /* niente */ }
}

/** Avviso del telefono tra le notifiche (canale «Avvisi», muto: il suono lo fa l'app). Oggi: batteria bassa. */
export async function showInfoNotice(tag: string, title: string, text: string): Promise<boolean> {
  if (!mod?.showInfo) return false;
  try { return !!(await mod.showInfo(tag, title, text)); } catch { return false; }
}
