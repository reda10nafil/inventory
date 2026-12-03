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

export type PermKey = 'notifications' | 'overlay' | 'battery' | 'camera' | 'microphone' | 'nfc';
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

export const permissionsAvailable = !!mod?.permissions;

export async function readPermissions(): Promise<PermState | null> {
  if (!mod?.permissions) return null;
  try {
    const n = await mod.permissions();
    const camera = await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.CAMERA).catch(() => false);
    const microphone = await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.RECORD_AUDIO).catch(() => false);
    const notifications = n.notifApp && (await popupsAllowed());
    return { notifications, overlay: n.overlay, battery: n.battery, camera, microphone, nfc: n.nfc ?? 'none', autostart: !!n.autostart, updated: n.updated };
  } catch {
    return null;
  }
}

/** Acceso? `null` se il telefono non ce l'ha (NFC). */
export function isOn(s: PermState, k: PermKey): boolean | null {
  if (k === 'nfc') return s.nfc === 'none' ? null : s.nfc === 'on';
  return s[k];
}

export function missing(s: PermState, keys: PermKey[] = IMPORTANT): PermKey[] {
  return keys.filter((k) => isOn(s, k) === false);
}

/** All'avvio: la schermata si mostra se manca qualcosa di importante e non è già stata vista per questa installazione
 *  o questo aggiornamento (su MIUI un aggiornamento spegne di nuovo la bolla). */
export async function shouldPromptPermissions(): Promise<PermState | null> {
  const s = await readPermissions();
  if (!s || missing(s).length === 0) return null;
  const seen = await AsyncStorage.getItem(SEEN_KEY).catch(() => null);
  return seen === String(s.updated) ? null : s;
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
        if (r === 'denied') return; // il riquadro c'è stato: si può riprovare
        try { mod?.openAppNotificationSettings?.(); } catch { /* niente */ }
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
      const r = await requestRuntime(key === 'camera' ? PermissionsAndroid.PERMISSIONS.CAMERA : PermissionsAndroid.PERMISSIONS.RECORD_AUDIO);
      if (r === 'never_ask_again') openAppSettings();
      return;
    }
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
    case 'microphone': openAppSettings(); return;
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

async function requestRuntime(perm: (typeof PermissionsAndroid.PERMISSIONS)[keyof typeof PermissionsAndroid.PERMISSIONS] | undefined) {
  if (!perm) return 'never_ask_again' as const;
  try { return await PermissionsAndroid.request(perm); } catch { return 'never_ask_again' as const; }
}
