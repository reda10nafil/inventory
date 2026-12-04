// Registro attività (3/12, richiesta dell'utente): tutto quello che fa l'app, una riga per fatto, con l'ora al
// millisecondo e una categoria fissa. Sul telefono le righe vanno al modulo nativo `SyncroLog`
// (`android/.../log/SyncroLog.kt`): logcat col tag `SyncroLog` e file `Android/data/<app>/files/registro/registro.txt`.
// Dal PC: `scripts/registro-poco.ps1` segue il registro e lo salva in un file per ogni sessione di prova.
// Sul web le righe vanno nella console del browser.
//
// Che cosa entra (installato in `index.js`, prima di tutto il resto):
// - errori JS non gestiti e promesse rifiutate senza `catch`;
// - stato dell'app (attiva, in secondo piano) e link in arrivo (anche quelli dei tag NFC);
// - chiamate di rete: metodo, host e percorso senza parametri, esito e durata;
// - un battito ogni secondo che scrive solo se arriva in ritardo (timer JS fermi, NFC 3/12).
// Il resto lo scrivono i punti dell'app: tocchi e cambi di pagina (`App.tsx`), toast (`utils/feedback.ts`), NFC.
import { AppState, Linking, NativeModules, Platform } from 'react-native';
import { brief, logEvent, safeUrl, setLogSink } from './activityLogCore';
import { bgTimers, realTimers } from './installBgTimers';

export { logEvent } from './activityLogCore';

type NativeLog = { write: (category: string, message: string, atMs: number) => void; path: () => Promise<string | null> };
const Native: NativeLog | undefined = Platform.OS === 'android' ? (NativeModules as any).SyncroLog : undefined;

let installed = false;

export function installActivityLog(): void {
  if (installed) return;
  installed = true;
  setLogSink((category, message, atMs) => {
    if (Native) Native.write(category, message, atMs);
    else console.log(`[registro] ${new Date(atMs).toISOString()} [${category}] ${message}`);
  });
  logEvent('app', `parte JS avviata (${Platform.OS})`);

  // errori non gestiti: si scrivono e poi passano al gestore di prima (che in release chiude l'app)
  const errorUtils = (globalThis as any).ErrorUtils;
  if (errorUtils?.getGlobalHandler) {
    const previous = errorUtils.getGlobalHandler();
    errorUtils.setGlobalHandler((error: any, isFatal?: boolean) => {
      logEvent('errore', `${isFatal ? 'FATALE ' : ''}${error?.name ?? 'Errore'}: ${brief(error?.message ?? error, 300)} @ ${brief(String(error?.stack ?? '').split('\n').slice(0, 3).join(' | '), 300)}`);
      previous?.(error, isFatal);
    });
  }
  // promesse rifiutate senza nessuno che le gestisca (Hermes)
  const hermes = (globalThis as any).HermesInternal;
  if (hermes?.enablePromiseRejectionTracker) {
    try {
      hermes.enablePromiseRejectionTracker({
        allRejections: true,
        onUnhandled: (id: number, error: any) => logEvent('errore', `promessa rifiutata #${id}: ${brief(error?.message ?? error, 300)}`),
        onHandled: (id: number) => logEvent('errore', `promessa #${id} gestita dopo`),
      });
    } catch { /* tracker già preso (sviluppo): resta quello di React Native */ }
  }

  logEvent('stato', `app ${AppState.currentState}`);
  AppState.addEventListener('change', (state) => logEvent('stato', `app ${state}`));
  void Linking.getInitialURL().then((url) => logEvent('link', `iniziale ${url ? linkText(url) : 'nessuno'}`)).catch(() => {});
  Linking.addEventListener('url', ({ url }) => logEvent('link', `arrivato ${linkText(url)}`));

  wrapFetch();

  // battito: un intervallo di 1 s che arriva con più di mezzo secondo di ritardo vuol dire timer di React Native fermi.
  // Gira apposta sui timer VERI (4/12): quelli dell'app adesso partono anche dal colpo di Android (`bgTimers.ts`), e
  // qui si scrive quanti ne sono partiti da lì mentre quelli veri erano fermi.
  let last = Date.now();
  realTimers.setInterval(() => {
    const now = Date.now();
    const late = now - last - 1000;
    if (late > 500) logEvent('battito', `timer JS in ritardo di ${late} ms (app ${AppState.currentState})${bgTimers ? `; intanto ${bgTimers.takePumped()} timer partiti dal colpo di Android` : ''}`);
    last = now;
  }, 1000);
}

/** Dov'è il file del registro sul telefono (per dirlo all'utente), o null. */
export async function activityLogPath(): Promise<string | null> {
  try { return (await Native?.path()) ?? null; } catch { return null; }
}

/** Link per il registro: quelli dei tag interi (codici dell'inventario), gli altri senza i valori (inviti, chiavi). */
function linkText(url: string): string {
  if (url.startsWith('syncroflow://nfc')) return url;
  const [base, query] = url.split('?');
  if (!query) return base;
  const keys = query.split('&').map((pair) => pair.split('=')[0]).join(',');
  return `${base} campi=${keys}`;
}

function wrapFetch(): void {
  const original = globalThis.fetch;
  if (typeof original !== 'function') return;
  globalThis.fetch = (async (input: any, init?: any) => {
    const url = typeof input === 'string' ? input : input?.url ?? String(input);
    const method = (init?.method ?? input?.method ?? 'GET').toUpperCase();
    const started = Date.now();
    try {
      const response = await original(input, init);
      logEvent('rete', `${method} ${safeUrl(url)} -> ${response.status} in ${Date.now() - started} ms`);
      return response;
    } catch (e: any) {
      logEvent('rete', `${method} ${safeUrl(url)} -> ERRORE ${brief(e?.message ?? e, 120)} in ${Date.now() - started} ms`);
      throw e;
    }
  }) as typeof fetch;
}

let page: string | undefined;

/** Un tocco sullo schermo (dalla radice dell'app): coordinate e pagina, mai il testo scritto. */
export function logTouch(x: number, y: number): void {
  logEvent('tocco', `x=${Math.round(x)} y=${Math.round(y)} pagina=${page ?? '?'}`);
}

/** Cambio di pagina di React Navigation (la pagina più interna): nome e parametri (codici dell'inventario, tagliati).
 *  `fresh` = navigazione appena montata (app riaperta): si scrive anche se è uguale all'ultima pagina scritta. */
export function logPage(state: any, fresh = false): void {
  if (fresh) { page = undefined; lastParams = ''; }
  let route = state?.routes?.[state?.index ?? 0];
  while (route?.state?.routes) route = route.state.routes[route.state.index ?? 0];
  const name: string | undefined = route?.name;
  const params = route?.params;
  const key = `${name}|${brief(params, 200)}`;
  if (key === page + '|' + lastParams) return;
  page = name;
  lastParams = brief(params, 200);
  logEvent('pagina', `${name ?? '?'}${params && Object.keys(params).length ? ` ${lastParams}` : ''}`);
}
let lastParams = '';
