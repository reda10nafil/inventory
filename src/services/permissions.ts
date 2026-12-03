// Permessi del telefono (3/12, richiesta dell'utente): all'installazione l'app mostra in una schermata tutto quello che
// le serve per funzionare al meglio, e ogni «Consenti» porta dritto alla pagina giusta del telefono. Stato e pagine
// vengono dal modulo Android `SyncroNotify` (`android/.../notify/NotifyModule.kt`); fuori da Android non c'è niente.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Linking, NativeModules, PermissionsAndroid, Platform } from 'react-native';
import { openOverlaySettings, openPopupSettings, popupsAllowed } from './chat/notify';

type Native = {
  permissions?(): Promise<{ notifApp: boolean; overlay: boolean; battery: boolean; miui: boolean; updated: number }>;
  openBatterySettings?(): void;
  openAppNotificationSettings?(): void;
  openAutostartSettings?(): void;
};

const mod: Native | undefined = Platform.OS === 'android' ? NativeModules.SyncroNotify : undefined;

export type PermKey = 'notifications' | 'overlay' | 'battery' | 'camera';

export type PermState = {
  /** notifiche dell'app e pop-up della chat */
  notifications: boolean;
  /** «Mostra sopra le altre app»: la bolla tonda della chat */
  overlay: boolean;
  /** fuori dal risparmio batteria: messaggi e rete del team con l'app chiusa */
  battery: boolean;
  camera: boolean;
  /** telefono Xiaomi: c'è anche l'avvio automatico, che non si può leggere */
  miui: boolean;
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
    const notifications = n.notifApp && (await popupsAllowed());
    return { notifications, overlay: n.overlay, battery: n.battery, camera, miui: n.miui, updated: n.updated };
  } catch {
    return null;
  }
}

export function missing(s: PermState, keys: PermKey[] = IMPORTANT): PermKey[] {
  return keys.filter((k) => !s[k]);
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
    case 'camera': {
      const r = await requestRuntime(PermissionsAndroid.PERMISSIONS.CAMERA);
      if (r === 'never_ask_again') void Linking.openSettings().catch(() => {});
      return;
    }
  }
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
