// Il collegamento Wi-Fi di questo dispositivo, dal modulo nativo `modules/sf-wifi` (4/12/2026 notte, prova di
// velocità 13). Sul web, con l'APK di prima o fuori dal Wi-Fi: null.
import { Platform } from 'react-native';
import { requireOptionalNativeModule } from 'expo-modules-core';
import type { WifiLink } from '../../../utils/sync/speedReport';

interface Native { info(): Record<string, unknown> | null }

let mod: Native | null | undefined;
const native = (): Native | null => {
  if (mod === undefined) mod = Platform.OS === 'android' ? requireOptionalNativeModule<Native>('SfWifi') : null;
  return mod;
};

const num = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? v : null);

/** Il collegamento adesso, o null. */
export function wifiLink(): WifiLink | null {
  try {
    const r = native()?.info();
    if (!r) return null;
    const level = num(r.level);
    const levels = num(r.levels);
    return {
      std: num(r.std),
      link: num(r.link),
      tx: num(r.tx),
      rx: num(r.rx),
      maxTx: num(r.maxTx),
      maxRx: num(r.maxRx),
      freq: num(r.freq),
      rssi: typeof r.rssi === 'number' ? r.rssi : null,
      signal: level !== null && levels ? Math.round((level / levels) * 100) : null,
      can: Array.isArray(r.can) ? (r.can as unknown[]).filter((x): x is number => typeof x === 'number') : [],
      g5: r.g5 === true,
      g6: r.g6 === true,
    };
  } catch {
    return null;
  }
}

/** C'è il modulo nativo (APK nuovo su Android)? */
export const hasWifiModule = (): boolean => native() !== null;
