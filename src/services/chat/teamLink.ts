// «Raggiungibile con l'app chiusa» (2 dicembre 2026): il servizio Android in primo piano `TeamLinkService.kt`.
// Senza il modulo (web, iOS, APK vecchio) non fa niente e lo dice con `teamLinkAvailable`.
import { DeviceEventEmitter, NativeModules, PermissionsAndroid, Platform } from 'react-native';

const mod: { start(title: string, text: string): Promise<boolean>; stop(): Promise<boolean>; gateway?(): Promise<string | null>; pingHost?(host: string, count: number): Promise<number[]>; resetHttp?(why: string): void } | undefined =
  Platform.OS === 'android' ? NativeModules.SyncroTeamLink : undefined;

export const teamLinkAvailable = !!mod;

/** Avvia il servizio (solo con l'app aperta: Android 12+ non lo permette da dietro). true se è partito. */
export async function startTeamLink(title: string, text: string): Promise<boolean> {
  if (!mod) return false;
  try { return !!(await mod.start(title, text)); } catch { return false; }
}

/** Il colpo del battito che il servizio dà ogni 30 s da Android: con lo schermo spento i timer JS (setInterval) non
 *  partono, un evento da Android sì. Restituisce la funzione per smettere di ascoltare. */
export function onTeamLinkTick(cb: () => void): () => void {
  if (!mod) return () => {};
  const sub = DeviceEventEmitter.addListener('SyncroTeamLinkTick', cb);
  return () => sub.remove();
}

/** Internet (4/12, ottava prova): butta le connessioni HTTP ferme (una connessione morta dopo un guasto di rete
 *  teneva bloccati gli invii a Supabase per 16 minuti). Senza il modulo (web, APK di prima) non fa niente. */
export function resetHttp(why: string): void {
  try { mod?.resetHttp?.(why); } catch { /* APK di prima */ }
}

export async function stopTeamLink(): Promise<void> {
  if (!mod) return;
  try { await mod.stop(); } catch { /* già fermo */ }
}

/** Da Android 13 l'avviso fisso del servizio si vede solo col permesso delle notifiche. Il servizio funziona anche
 *  senza: qui si chiede una volta, quando si accende la prima volta. */
export async function askNotificationPermission(): Promise<void> {
  if (Platform.OS !== 'android' || (Platform.Version as number) < 33) return;
  try {
    const perm = PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS;
    if (perm && !(await PermissionsAndroid.check(perm))) await PermissionsAndroid.request(perm);
  } catch { /* niente avviso, il servizio va lo stesso */ }
}

/** Prova di velocità verso il modem (3/12): indirizzo e andate e ritorno in ms (null: non risponde). Senza il modulo
 *  (web, APK di prima) null. */
export async function pingGateway(count: number): Promise<{ host: string; rtt: (number | null)[] } | null> {
  if (!mod?.gateway || !mod.pingHost) return null;
  try {
    const host = await mod.gateway();
    if (!host) return null;
    const out = await mod.pingHost(host, count);
    return { host, rtt: out.map((x) => (x < 0 ? null : x)) };
  } catch { return null; }
}
