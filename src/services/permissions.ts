// Permessi e autorizzazioni (3/12, richiesta dell'utente): per ogni telefono Android l'app mostra tutto quello che le
// serve per funzionare al meglio, cosa è acceso e cosa no, e ogni tasto porta dritto alla pagina giusta del telefono.
// Stato e pagine vengono dal modulo Android `SyncroNotify` (`android/.../notify/NotifyModule.kt`); fuori da Android non
// c'è niente. Solo quello che l'app usa o userà a breve: il microfono serve per chiamate e messaggi vocali in chat;
// posizione e contatti non servono e non si chiedono.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Linking, NativeModules, PermissionsAndroid, Platform } from 'react-native';
import { openOverlaySettings, openPopupSettings, popupsAllowed } from './chat/notify';

type Native = {
  permissions?(): Promise<{ notifApp: boolean; overlay: boolean; battery: boolean; nfc: NfcState; autostart: boolean; updated: number }>;
  openBatterySettings?(): void;
  openAppNotificationSettings?(): void;
  openAutostartSettings?(): void;
  openNfcSettings?(): void;
  openAppSettings?(): void;
};

const mod: Native | undefined = Platform.OS === 'android' ? NativeModules.SyncroNotify : undefined;

export type PermKey = 'notifications' | 'overlay' | 'battery' | 'camera' | 'microphone' | 'photos' | 'localNetwork' | 'nfc';
export type NfcState = 'on' | 'off' | 'none';

export type PermState = {
  /** notifiche dell'app e pop-up della chat */
  notifications: boolean;
  /** «Mostra sopra le altre app»: la bolla tonda della chat */
  overlay: boolean;
  /** fuori dal risparmio batteria: messaggi e rete del team con l'app chiusa */
  battery: boolean;
  camera: boolean;
  /** chiamate audio e video e messaggi vocali della chat */
  microphone: boolean;
  /** foto e video del telefono (Android 13+: «Foto e video», anche solo quelli scelti; fino ad Android 12: «Archivio») */
  photos: boolean;
  /** Rete locale (Android 17 e oltre): parlare con i telefoni del team sullo stesso Wi-Fi. `null` dove Android non la
   *  chiede (è sempre permessa) */
  localNetwork: boolean | null;
  /** NFC per le etichette: acceso, spento o assente sul telefono */
  nfc: NfcState;
  /** il telefono ha una sua pagina «Avvio automatico» (non si può leggere se è accesa) */
  autostart: boolean;
  /** installazione o ultimo aggiornamento dell'app (ms) */
  updated: number;
};

/** Quelli che fanno ricomparire la schermata all'avvio; la fotocamera si chiede anche quando si apre lo scanner. */
export const IMPORTANT: PermKey[] = ['notifications', 'overlay', 'battery'];

const SEEN_KEY = '@syncro/permessi-visti';

/** Il permesso «Rete locale» (gruppo «Dispositivi nelle vicinanze») arriva con Android 17 (API 37). */
const LOCAL_NETWORK = 'android.permission.ACCESS_LOCAL_NETWORK';
const LOCAL_NETWORK_SDK = 37;

/** Foto e video: da Android 13 (API 33) due permessi separati, prima l'archivio. */
const MEDIA_SDK = 33;
// sul web `PermissionsAndroid` non ha le costanti: oggetto vuoto, le funzioni sotto escono prima su web
const P = (PermissionsAndroid?.PERMISSIONS ?? {}) as typeof PermissionsAndroid.PERMISSIONS;
const mediaPerms = () => ((Platform.Version as number) >= MEDIA_SDK
  ? [P.READ_MEDIA_IMAGES, P.READ_MEDIA_VIDEO]
  : [P.READ_EXTERNAL_STORAGE]).filter(Boolean);

async function photosGranted(): Promise<boolean> {
  const check = (p: string) => PermissionsAndroid.check(p as never).catch(() => false);
  if ((Platform.Version as number) >= MEDIA_SDK) {
    // «Consenti accesso limitato» (Android 14+) vale come dato: l'app vede le foto scelte dall'utente
    return (await check(P.READ_MEDIA_IMAGES)) || (await check('android.permission.READ_MEDIA_VISUAL_USER_SELECTED'));
  }
  return check(P.READ_EXTERNAL_STORAGE);
}

export const permissionsAvailable = !!mod?.permissions;

export async function readPermissions(): Promise<PermState | null> {
  if (!mod?.permissions) return null;
  try {
    const n = await mod.permissions();
    const camera = await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.CAMERA).catch(() => false);
    const microphone = await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO).catch(() => false);
    const photos = await photosGranted();
    const localNetwork = (Platform.Version as number) >= LOCAL_NETWORK_SDK
      ? await PermissionsAndroid.check(LOCAL_NETWORK as never).catch(() => true)
      : null;
    const notifications = n.notifApp && (await popupsAllowed());
    return { notifications, overlay: n.overlay, battery: n.battery, camera, microphone, photos, localNetwork, nfc: n.nfc ?? 'none', autostart: !!n.autostart, updated: n.updated };
  } catch {
    return null;
  }
}

/** Acceso? `null` se il telefono non ce l'ha (NFC) o Android non lo chiede (rete locale). */
export function isOn(s: PermState, k: PermKey): boolean | null {
  if (k === 'nfc') return s.nfc === 'none' ? null : s.nfc === 'on';
  if (k === 'localNetwork') return s.localNetwork;
  return s[k];
}

export function missing(s: PermState, keys: PermKey[] = IMPORTANT): PermKey[] {
  return keys.filter((k) => isOn(s, k) === false);
}

/** All'avvio: la schermata si mostra da sola una volta sola, alla prima apertura dopo l'installazione, se manca
 *  qualcosa di importante. Dopo un aggiornamento o a ogni riapertura no (5/12 sera, utente: l'app deve aprirsi sulla
 *  Home, non su Permessi e autorizzazioni); i permessi restano in Impostazioni › Permessi e autorizzazioni. */
export async function shouldPromptPermissions(): Promise<PermState | null> {
  const seen = await AsyncStorage.getItem(SEEN_KEY).catch(() => null);
  if (seen !== null) return null;
  const s = await readPermissions();
  if (!s || missing(s).length === 0) return null;
  return s;
}

export async function markPermissionsSeen(s: PermState | null): Promise<void> {
  if (!s) return;
  await AsyncStorage.setItem(SEEN_KEY, String(s.updated)).catch(() => {});
}

/** «Consenti» di una riga: il riquadro di Android se si può, altrimenti la pagina giusta delle impostazioni. */
export async function askPermission(key: PermKey, s: PermState): Promise<void> {
  switch (key) {
    case 'notifications': {
      if (!(await notificationsGranted())) {
        const r = await requestRuntime(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
        if (r === 'granted') { if (!(await popupsAllowed())) openPopupSettings(); return; }
        if (r === 'blocked') { try { mod?.openAppNotificationSettings?.(); } catch { /* niente */ } }
        return;
      }
      // permesso dato ma notifiche o canale della chat spenti a mano
      if (!s.notifications) {
        const appOn = (await mod?.permissions?.().catch(() => null))?.notifApp ?? true;
        if (!appOn) { try { mod?.openAppNotificationSettings?.(); } catch { /* niente */ } }
        else openPopupSettings();
      }
      return;
    }
    case 'overlay':
      openOverlaySettings();
      return;
    case 'battery':
      try { mod?.openBatterySettings?.(); } catch { /* niente */ }
      return;
    case 'camera':
    case 'microphone': {
      const perm = key === 'camera' ? PermissionsAndroid.PERMISSIONS.CAMERA : PermissionsAndroid.PERMISSIONS.RECORD_AUDIO;
      if ((await requestRuntime(perm)) === 'blocked') openAppSettings();
      return;
    }
    case 'photos': {
      // il riquadro di Android; se il telefono non lo mostra più, la pagina Autorizzazioni dell'app
      const r = await PermissionsAndroid.requestMultiple(mediaPerms() as never).catch(() => null);
      if (!r || Object.values(r).every((v) => v === 'never_ask_again')) openAppSettings();
      return;
    }
    case 'localNetwork':
      // non è dichiarata nel manifest (dichiararla la toglie con targetSdk 36): si riaccende dalla pagina dell'app
      openAppSettings();
      return;
    case 'nfc':
      try { mod?.openNfcSettings?.(); } catch { /* niente */ }
      return;
  }
}

/** Una riga già accesa: la pagina dove spegnerla o cambiarla (un permesso dato si toglie solo dal telefono). */
export function changePermission(key: PermKey): void {
  switch (key) {
    case 'notifications': try { mod?.openAppNotificationSettings?.(); } catch { /* niente */ } return;
    case 'overlay': openOverlaySettings(); return;
    case 'battery': try { mod?.openBatterySettings?.(); } catch { /* niente */ } return;
    case 'nfc': try { mod?.openNfcSettings?.(); } catch { /* niente */ } return;
    case 'camera':
    case 'microphone':
    case 'photos':
    case 'localNetwork': openAppSettings(); return;
  }
}

/** Le informazioni dell'app sul telefono (voce Autorizzazioni). */
export function openAppSettings(): void {
  try {
    if (mod?.openAppSettings) mod.openAppSettings();
    else void Linking.openSettings().catch(() => {});
  } catch { /* niente */ }
}

export function openAutostartSettings(): void {
  try { mod?.openAutostartSettings?.(); } catch { /* niente */ }
}

async function notificationsGranted(): Promise<boolean> {
  if ((Platform.Version as number) < 33) return true;
  return PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS).catch(() => true);
}

/** Il riquadro di Android. `blocked`: il telefono non l'ha nemmeno mostrato (rifiutato due volte, o «Non chiedere
 *  più»), quindi serve la pagina dell'app. Se invece il riquadro c'è stato e l'utente l'ha chiuso o ha detto no,
 *  Android risponde lo stesso «never_ask_again»: si distingue dal tempo, perché senza riquadro la risposta è immediata
 *  (sull'S25 il 3/12 chiudere il riquadro con Indietro portava alla pagina dell'app). */
async function requestRuntime(perm: (typeof PermissionsAndroid.PERMISSIONS)[keyof typeof PermissionsAndroid.PERMISSIONS] | undefined) {
  if (!perm) return 'blocked' as const;
  const t0 = Date.now();
  try {
    const r = await PermissionsAndroid.request(perm);
    if (r === 'never_ask_again') return Date.now() - t0 < 500 ? ('blocked' as const) : ('denied' as const);
    return r;
  } catch {
    return 'blocked' as const;
  }
}
