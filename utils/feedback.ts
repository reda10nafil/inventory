// Avvisi dell'app (ticket 34, R13): al posto di `Alert.alert` di React Native, che su Android disegna la finestra
// bianca di sistema e sul web non c'è. Tre forme, una per ogni caso:
// - `confirm` / `choose` / `inform`: una finestra dal basso nello stile scelto, solo quando serve una decisione
//   (eliminare, ripristinare, uscire) o una spiegazione da leggere prima di andare avanti;
// - `toast`: un messaggio breve in cima che sparisce da solo, per «fatto» e per gli errori passeggeri, con «Annulla»
//   quando l'azione si può disfare;
// - gli errori di un modulo stanno nel modulo (`InlineNotice` in `components/ui/`), non qui.
// Qui c'è solo la logica, senza React Native: coda, stati del pulsante (in corso, errore), tempi e chi disegna.
// Il disegno è in `components/ui/Feedback.tsx`.

import { logEvent } from './activityLogCore';

export type ToastTone = 'success' | 'error' | 'info' | 'warning';

export interface ToastAction {
  label: string;
  onPress: () => void | Promise<unknown>;
}

export interface ToastInput {
  tone?: ToastTone;
  title: string;
  message?: string;
  action?: ToastAction;
  /** Millisecondi prima che sparisca; senza, dipende dalla lunghezza del testo (`toastDuration`). */
  duration?: number;
  /** Lo stesso messaggio ripetuto (lettore che rilegge lo stesso codice) aggiorna quello a vista invece di sostituirlo. */
  key?: string;
}

export interface Toast {
  id: number;
  tone: ToastTone;
  title: string;
  message?: string;
  action?: ToastAction;
  duration: number;
  key?: string;
  /** Quante volte è arrivato lo stesso `key` mentre era a vista. */
  count: number;
}

export type ActionTone = 'primary' | 'destructive' | 'neutral';

export interface DialogAction {
  key: string;
  label: string;
  tone?: ActionTone;
  /** Riga sotto l'etichetta, nelle scelte (`choose`). */
  description?: string;
  /** Lavoro da fare prima di chiudere: se è una promessa il pulsante gira finché finisce; se fallisce, l'errore
   *  compare nella finestra e la finestra resta aperta. */
  run?: () => void | Promise<unknown>;
}

export type DialogTone = 'default' | 'destructive' | 'warning';

export interface DialogInput {
  title: string;
  message?: string;
  actions: DialogAction[];
  /** Etichetta del pulsante che chiude senza fare nulla; `null` = nessuno (allora si chiude solo con un'azione). */
  cancelLabel?: string | null;
  tone?: DialogTone;
}

export interface OpenDialog {
  id: number;
  title: string;
  message?: string;
  actions: DialogAction[];
  cancelLabel: string | null;
  tone: DialogTone;
  /** Azione in corso (pulsante che gira); intanto la finestra non si chiude. */
  busy: string | null;
  /** Errore dell'ultima azione, mostrato nella finestra. */
  error: string | null;
  /** Scelta fatta: la finestra si sta chiudendo (`finish` la toglie e risponde a chi aspetta). */
  closing: { key: string | null } | null;
}

export interface FeedbackState {
  dialog: OpenDialog | null;
  toast: Toast | null;
  /** Il punto che disegna i toast: l'ultimo montato (dentro una finestra aperta, altrimenti la radice). */
  outlet: number | null;
  /** Quante finestre dei dialoghi sono montate; senza, un dialogo risponde subito «annulla». */
  hosts: number;
}

type Timers = {
  set: (fn: () => void, ms: number) => unknown;
  clear: (handle: unknown) => void;
};

const defaultTimers: Timers = {
  set: (fn, ms) => setTimeout(fn, ms),
  clear: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
};

/** Tempo a vista di un toast: abbastanza per leggerlo (circa 45 ms a carattere), da 3 a 8 secondi. Con un'azione
 *  («Annulla») almeno 5 secondi, un errore almeno 4. */
export function toastDuration(text: string, opts: { action?: boolean; tone?: ToastTone } = {}): number {
  let ms = Math.min(8000, Math.max(3000, 2200 + text.length * 45));
  if (opts.tone === 'error') ms = Math.max(ms, 4000);
  if (opts.action) ms = Math.max(ms, 5000);
  return ms;
}

/** Testo di un errore qualsiasi, per la finestra o il toast. */
export function errorText(e: unknown, fallback = 'Qualcosa non ha funzionato. Riprova.'): string {
  if (e instanceof Error && e.message) return e.message;
  if (typeof e === 'string' && e.trim()) return e;
  return fallback;
}

const isPromise = (value: unknown): value is Promise<unknown> =>
  !!value && typeof (value as { then?: unknown }).then === 'function';

/** Tempo massimo che la finestra aspetta l'animazione di chiusura prima di rispondere comunque. */
export const CLOSE_FALLBACK_MS = 700;

export function createFeedback(timers: Timers = defaultTimers) {
  let state: FeedbackState = { dialog: null, toast: null, outlet: null, hosts: 0 };
  const listeners = new Set<() => void>();
  let nextId = 1;
  const outlets: number[] = [];
  const queue: { dialog: OpenDialog; resolve: (key: string | null) => void }[] = [];
  let resolveCurrent: ((key: string | null) => void) | null = null;
  let toastTimer: unknown = null;
  let closeTimer: unknown = null;

  const set = (patch: Partial<FeedbackState>) => {
    state = { ...state, ...patch };
    listeners.forEach((l) => l());
  };
  const patchDialog = (id: number, patch: Partial<OpenDialog>) => {
    if (state.dialog?.id !== id) return;
    set({ dialog: { ...state.dialog, ...patch } });
  };

  // ---- Toast ----
  const armToast = (toast: Toast) => {
    if (toastTimer != null) timers.clear(toastTimer);
    toastTimer = timers.set(() => {
      toastTimer = null;
      if (state.toast?.id === toast.id) set({ toast: null });
    }, toast.duration);
  };

  function toast(input: ToastInput): number {
    logEvent('toast', `${input.tone ?? 'info'}: ${input.title}${input.message ? ` — ${input.message}` : ''}`);
    const tone = input.tone ?? 'info';
    const text = `${input.title} ${input.message ?? ''}`;
    const duration = input.duration ?? toastDuration(text, { action: !!input.action, tone });
    const current = state.toast;
    if (input.key && current?.key === input.key) {
      const same = { ...current, title: input.title, message: input.message, tone, action: input.action, duration, count: current.count + 1 };
      set({ toast: same });
      armToast(same);
      return same.id;
    }
    const next: Toast = { id: nextId++, tone, title: input.title, message: input.message, action: input.action, duration, key: input.key, count: 1 };
    set({ toast: next });
    armToast(next);
    return next.id;
  }

  function dismissToast(id?: number) {
    if (!state.toast || (id != null && state.toast.id !== id)) return;
    if (toastTimer != null) { timers.clear(toastTimer); toastTimer = null; }
    set({ toast: null });
  }

  /** Tocco sull'azione del toast: la esegue una volta sola e chiude; se fallisce lo dice con un altro toast. */
  async function pressToastAction(id: number): Promise<void> {
    const current = state.toast;
    if (!current || current.id !== id || !current.action) return;
    const action = current.action;
    dismissToast(id);
    try {
      await action.onPress();
    } catch (e) {
      toast({ tone: 'error', title: `«${action.label}» non riuscito`, message: errorText(e) });
    }
  }

  // ---- Dialoghi ----
  const showNext = () => {
    const next = queue.shift();
    if (!next) { resolveCurrent = null; set({ dialog: null }); return; }
    resolveCurrent = next.resolve;
    set({ dialog: next.dialog });
  };

  /** Apre una finestra; risponde con la chiave dell'azione scelta, `null` se chiusa senza scegliere. Una finestra
   *  chiesta mentre un'altra è aperta aspetta il suo turno. Senza nessuna finestra montata risponde subito `null`. */
  function open(input: DialogInput): Promise<string | null> {
    if (state.hosts === 0) return Promise.resolve(null);
    const dialog: OpenDialog = {
      id: nextId++,
      title: input.title,
      message: input.message,
      actions: input.actions,
      cancelLabel: input.cancelLabel === undefined ? 'Annulla' : input.cancelLabel,
      tone: input.tone ?? 'default',
      busy: null,
      error: null,
      closing: null,
    };
    return new Promise((resolve) => {
      if (!state.dialog) { resolveCurrent = resolve; set({ dialog }); }
      else queue.push({ dialog, resolve });
    });
  }

  const close = (id: number, key: string | null) => {
    patchDialog(id, { closing: { key }, busy: null });
    if (closeTimer != null) timers.clear(closeTimer);
    closeTimer = timers.set(() => finish(id), CLOSE_FALLBACK_MS);
  };

  /** La finestra ha finito di chiudersi (animazione): risponde a chi aspettava e passa alla prossima. */
  function finish(id: number) {
    const d = state.dialog;
    if (!d || d.id !== id || !d.closing) return;
    if (closeTimer != null) { timers.clear(closeTimer); closeTimer = null; }
    const resolve = resolveCurrent;
    const key = d.closing.key;
    showNext();
    resolve?.(key);
  }

  /** Tocco su un'azione della finestra. */
  async function press(id: number, key: string): Promise<void> {
    const d = state.dialog;
    if (!d || d.id !== id || d.busy || d.closing) return;
    const action = d.actions.find((a) => a.key === key);
    if (!action) return;
    let result: unknown;
    try {
      result = action.run?.();
    } catch (e) {
      patchDialog(id, { error: errorText(e) });
      return;
    }
    if (!isPromise(result)) { close(id, key); return; }
    patchDialog(id, { busy: key, error: null });
    try {
      await result;
      close(id, key);
    } catch (e) {
      patchDialog(id, { busy: null, error: errorText(e) });
    }
  }

  /** Chiusura senza scelta (Annulla, velatura, tasto Indietro). Non mentre un'azione è in corso. */
  function cancel(id: number) {
    const d = state.dialog;
    if (!d || d.id !== id || d.busy || d.closing) return;
    close(id, null);
  }

  // ---- Chi disegna ----
  function registerOutlet(): number {
    const id = nextId++;
    outlets.push(id);
    set({ outlet: id });
    return id;
  }
  function unregisterOutlet(id: number) {
    const i = outlets.indexOf(id);
    if (i >= 0) outlets.splice(i, 1);
    set({ outlet: outlets.length ? outlets[outlets.length - 1] : null });
  }
  function registerHost(): () => void {
    set({ hosts: state.hosts + 1 });
    let done = false;
    return () => {
      if (done) return;
      done = true;
      set({ hosts: state.hosts - 1 });
      // Senza più finestre nessuno risponderebbe: chi aspetta riceve «annulla»
      if (state.hosts === 0) {
        const pending = [resolveCurrent, ...queue.splice(0).map((q) => q.resolve)];
        resolveCurrent = null;
        set({ dialog: null });
        pending.forEach((r) => r?.(null));
      }
    };
  }

  return {
    getState: () => state,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    toast,
    dismissToast,
    pressToastAction,
    open,
    press,
    cancel,
    finish,
    registerOutlet,
    unregisterOutlet,
    registerHost,
  };
}

export type FeedbackStore = ReturnType<typeof createFeedback>;

/** L'unico archivio degli avvisi dell'app. */
export const feedback = createFeedback();

// ---- Forme pronte, da usare nelle schermate ----

export interface ConfirmOptions {
  title: string;
  message?: string;
  /** Pulsante che conferma (verbo dell'azione: «Elimina», «Ripristina»). */
  confirmLabel: string;
  cancelLabel?: string;
  /** Azione che toglie qualcosa: pulsante rosso. */
  destructive?: boolean;
  /** Lavoro fatto con la finestra aperta (pulsante che gira, errore nella finestra se fallisce). */
  onConfirm?: () => void | Promise<unknown>;
}

/** Chiede una conferma; `true` se confermata. Risponde dopo che la finestra si è chiusa (si può cambiare schermata). */
export async function confirm(opts: ConfirmOptions, store: FeedbackStore = feedback): Promise<boolean> {
  const key = await store.open({
    title: opts.title,
    message: opts.message,
    tone: opts.destructive ? 'destructive' : 'default',
    cancelLabel: opts.cancelLabel ?? 'Annulla',
    actions: [{ key: 'confirm', label: opts.confirmLabel, tone: opts.destructive ? 'destructive' : 'primary', run: opts.onConfirm }],
  });
  return key === 'confirm';
}

export interface ChoiceOption<K extends string = string> {
  key: K;
  label: string;
  description?: string;
  tone?: ActionTone;
  run?: () => void | Promise<unknown>;
}

/** Fa scegliere tra più strade; risponde con la chiave scelta, `null` se annullato. */
export async function choose<K extends string>(
  opts: { title: string; message?: string; options: ChoiceOption<K>[]; cancelLabel?: string | null; tone?: DialogTone },
  store: FeedbackStore = feedback,
): Promise<K | null> {
  const key = await store.open({
    title: opts.title,
    message: opts.message,
    tone: opts.tone,
    cancelLabel: opts.cancelLabel === undefined ? 'Annulla' : opts.cancelLabel,
    actions: opts.options.map((o, i) => ({ ...o, tone: o.tone ?? (i === 0 ? 'primary' : 'neutral') })),
  });
  return key as K | null;
}

/** Una spiegazione da leggere prima di andare avanti (un'azione rifiutata e il perché). Un solo pulsante. */
export async function inform(
  opts: { title: string; message?: string; label?: string; tone?: DialogTone },
  store: FeedbackStore = feedback,
): Promise<void> {
  await store.open({
    title: opts.title,
    message: opts.message,
    tone: opts.tone ?? 'warning',
    cancelLabel: null,
    actions: [{ key: 'ok', label: opts.label ?? 'Ho capito', tone: 'primary' }],
  });
}

type ToastOpts = Omit<ToastInput, 'tone' | 'title' | 'message'>;
const toastOf = (tone: ToastTone) => (title: string, message?: string, opts: ToastOpts = {}) =>
  feedback.toast({ ...opts, tone, title, message });

/** Messaggi brevi: `toast.success('Contatto creato')`, `toast.error('Backup non riuscito', errorText(e))`. */
export const toast = {
  success: toastOf('success'),
  error: toastOf('error'),
  warning: toastOf('warning'),
  info: toastOf('info'),
};

// ---- Passaggio dalle chiamate di prima ----

export type AlertButton = {
  text?: string;
  onPress?: (value?: string) => void;
  style?: 'default' | 'cancel' | 'destructive';
};

/** Tono di un messaggio dal suo titolo (per i testi che arrivano da fuori, come `pickPhotos`). */
export function toneOfTitle(title: string): ToastTone {
  const t = title.toLocaleLowerCase('it');
  if (/errore|non riuscit|impossibile|negato|non valid|non salvat|non spostat|non vendut|non registrat|non letto|non pronto|sconosciut|non si è|non c'è riuscit/.test(t)) return 'error';
  if (/attenzione|manca|obbligator|da correggere|nel cestino|non trovat/.test(t)) return 'warning';
  if (/fatto|successo|salvat|creat|copiat|spostat|registrat|completat|aggiornat|vendut|importat/.test(t)) return 'success';
  return 'info';
}

export type AlertRoute =
  | { kind: 'toast'; toast: ToastInput; after?: () => void }
  | { kind: 'dialog'; dialog: DialogInput; handlers: Record<string, (() => void) | undefined>; onCancel?: () => void };

/** Da `Alert.alert(titolo, testo, pulsanti)` alla forma giusta: senza scelte è un toast (e l'eventuale «OK» con
 *  un'azione parte subito), con «Annulla» e un'azione è una conferma, con più azioni è una scelta. */
export function routeAlert(title: string, message?: string, buttons: AlertButton[] = []): AlertRoute {
  const cancel = buttons.find((b) => b.style === 'cancel');
  const actions = buttons.filter((b) => b !== cancel);
  if (actions.length === 0 || (actions.length === 1 && !cancel)) {
    const only = actions[0] ?? cancel;
    return { kind: 'toast', toast: { tone: toneOfTitle(title), title, message }, after: only?.onPress ? () => only.onPress?.() : undefined };
  }
  const handlers: Record<string, (() => void) | undefined> = {};
  const list: DialogAction[] = actions.map((b, i) => {
    const key = `a${i}`;
    handlers[key] = b.onPress ? () => b.onPress?.() : undefined;
    return { key, label: b.text ?? 'OK', tone: b.style === 'destructive' ? 'destructive' : i === 0 ? 'primary' : 'neutral' };
  });
  return {
    kind: 'dialog',
    dialog: {
      title,
      message,
      actions: list,
      cancelLabel: cancel ? cancel.text ?? 'Annulla' : null,
      tone: actions.some((b) => b.style === 'destructive') ? 'destructive' : 'default',
    },
    handlers,
    onCancel: cancel?.onPress ? () => cancel.onPress?.() : undefined,
  };
}

/** Stessa firma di `Alert.alert`, per i testi che arrivano da fuori (librerie, `pickPhotos`). Nelle schermate si usano
 *  `confirm`, `choose`, `inform` e `toast`, scelti caso per caso. */
export function appAlert(title: string, message?: string, buttons?: AlertButton[], store: FeedbackStore = feedback): void {
  const route = routeAlert(title, message, buttons);
  if (route.kind === 'toast') {
    store.toast(route.toast);
    route.after?.();
    return;
  }
  void store.open(route.dialog).then((key) => {
    if (key == null) route.onCancel?.();
    else route.handlers[key]?.();
  });
}
