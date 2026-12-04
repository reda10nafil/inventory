// Mette i timer di `bgTimers.ts` al posto di quelli di React Native, solo su Android. Va importato PRIMA di tutto il
// resto dell'app (prima riga di `index.js`): chi chiama `setTimeout` dopo prende i nostri. I timer veri restano in
// `realTimers` (il battito del registro li usa apposta: misura se quelli di React Native sono fermi).
import { AppState, DeviceEventEmitter, NativeModules, Platform } from 'react-native';
import { createBgTimers, type BgTimers } from './bgTimers';

const g = globalThis as any;

// legati a `globalThis`: sul web il browser rifiuta `setInterval` chiamato fuori da `window` («Illegal invocation»)
export const realTimers = {
  setTimeout: g.setTimeout.bind(g) as (fn: () => void, ms?: number) => unknown,
  clearTimeout: g.clearTimeout.bind(g) as (h: unknown) => void,
  setInterval: g.setInterval.bind(g) as (fn: () => void, ms?: number) => unknown,
  clearInterval: g.clearInterval.bind(g) as (h: unknown) => void,
};

/** i nostri timer, o null dove non servono (web, iOS) */
export let bgTimers: BgTimers | null = null;

if (Platform.OS === 'android' && !g.__sfBgTimers) {
  const timers = createBgTimers(
    { setTimeout: (fn, ms) => realTimers.setTimeout(fn, ms), clearTimeout: (h) => realTimers.clearTimeout(h) },
    () => Date.now(),
    (e) => { try { g.ErrorUtils?.reportError?.(e); } catch { /* niente */ } },
  );
  g.__sfBgTimers = timers;
  bgTimers = timers;
  g.setTimeout = timers.setTimeout;
  g.setInterval = timers.setInterval;
  g.clearTimeout = timers.clear;
  g.clearInterval = timers.clear;
  // il colpo di Android: ogni 200 ms con l'app dietro o lo schermo spento (`TeamLinkService.kt`)
  DeviceEventEmitter.addListener('SyncroTimerTick', () => { timers.pump(); });
  // e subito quando l'app torna davanti: i timer scaduti non aspettano il primo fotogramma
  const tell = (state: string) => { try { NativeModules.SyncroTeamLink?.appBehind?.(state !== 'active'); } catch { /* APK di prima */ } };
  AppState.addEventListener('change', (state) => { timers.pump(); tell(state); });
  tell(AppState.currentState);
}
