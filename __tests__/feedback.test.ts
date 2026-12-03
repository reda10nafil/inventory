import {
  appAlert,
  choose,
  CLOSE_FALLBACK_MS,
  confirm,
  createFeedback,
  errorText,
  inform,
  routeAlert,
  toastDuration,
  toneOfTitle,
} from '../utils/feedback';

// Timer finti: si fanno scattare a mano
function fakeTimers() {
  let seq = 0;
  const pending = new Map<number, { fn: () => void; at: number }>();
  let now = 0;
  return {
    timers: {
      set: (fn: () => void, ms: number) => { const id = ++seq; pending.set(id, { fn, at: now + ms }); return id; },
      clear: (h: unknown) => { pending.delete(h as number); },
    },
    advance(ms: number) {
      now += ms;
      [...pending.entries()].filter(([, p]) => p.at <= now).forEach(([id, p]) => { pending.delete(id); p.fn(); });
    },
  };
}

const flush = () => new Promise((r) => setTimeout(r, 0));

function withHost() {
  const clock = fakeTimers();
  const store = createFeedback(clock.timers);
  store.registerHost();
  return { store, clock };
}

describe('toastDuration', () => {
  it('cresce col testo tra 3 e 8 secondi', () => {
    expect(toastDuration('Fatto')).toBe(3000);
    expect(toastDuration('x'.repeat(60))).toBe(2200 + 60 * 45);
    expect(toastDuration('x'.repeat(500))).toBe(8000);
  });
  it('con «Annulla» almeno 5 secondi, un errore almeno 4', () => {
    expect(toastDuration('Fatto', { action: true })).toBe(5000);
    expect(toastDuration('No', { tone: 'error' })).toBe(4000);
  });
});

describe('toast', () => {
  it('sparisce da solo dopo il suo tempo', () => {
    const { store, clock } = withHost();
    store.toast({ tone: 'success', title: 'Salvato', duration: 3000 });
    expect(store.getState().toast?.title).toBe('Salvato');
    clock.advance(2999);
    expect(store.getState().toast).not.toBeNull();
    clock.advance(1);
    expect(store.getState().toast).toBeNull();
  });

  it('uno nuovo sostituisce quello a vista e riparte il tempo', () => {
    const { store, clock } = withHost();
    store.toast({ title: 'Primo', duration: 3000 });
    clock.advance(2000);
    store.toast({ title: 'Secondo', duration: 3000 });
    clock.advance(2000);
    expect(store.getState().toast?.title).toBe('Secondo');
  });

  it('lo stesso key aggiorna quello a vista e conta le ripetizioni', () => {
    const { store } = withHost();
    const a = store.toast({ title: 'Già scansionato', key: 'dup' });
    const b = store.toast({ title: 'Già scansionato', key: 'dup' });
    expect(a).toBe(b);
    expect(store.getState().toast?.count).toBe(2);
  });

  it('«Annulla» parte una volta e chiude il toast', async () => {
    const { store } = withHost();
    const undo = jest.fn();
    const id = store.toast({ title: 'Nel cestino', action: { label: 'Annulla', onPress: undo } });
    await store.pressToastAction(id);
    await store.pressToastAction(id);
    expect(undo).toHaveBeenCalledTimes(1);
    expect(store.getState().toast).toBeNull();
  });

  it('se «Annulla» fallisce lo dice con un toast di errore', async () => {
    const { store } = withHost();
    const id = store.toast({ title: 'Spostati', action: { label: 'Annulla', onPress: () => Promise.reject(new Error('Rete giù')) } });
    await store.pressToastAction(id);
    expect(store.getState().toast).toMatchObject({ tone: 'error', title: '«Annulla» non riuscito', message: 'Rete giù' });
  });
});

describe('dialoghi', () => {
  it('confirm risponde true solo dopo che la finestra si è chiusa', async () => {
    const { store } = withHost();
    let answer: boolean | undefined;
    void confirm({ title: 'Eliminare?', confirmLabel: 'Elimina', destructive: true }, store).then((v) => { answer = v; });
    const d = store.getState().dialog!;
    expect(d.tone).toBe('destructive');
    expect(d.actions[0]).toMatchObject({ label: 'Elimina', tone: 'destructive' });
    await store.press(d.id, 'confirm');
    await flush();
    expect(answer).toBeUndefined();
    expect(store.getState().dialog?.closing).toEqual({ key: 'confirm' });
    store.finish(d.id);
    await flush();
    expect(answer).toBe(true);
    expect(store.getState().dialog).toBeNull();
  });

  it('annullare risponde false; senza animazione risponde dopo il tempo di riserva', async () => {
    const { store, clock } = withHost();
    let answer: boolean | undefined;
    void confirm({ title: 'Uscire?', confirmLabel: 'Esci' }, store).then((v) => { answer = v; });
    store.cancel(store.getState().dialog!.id);
    clock.advance(CLOSE_FALLBACK_MS);
    await flush();
    expect(answer).toBe(false);
  });

  it('un lavoro lungo fa girare il pulsante e blocca la chiusura', async () => {
    const { store } = withHost();
    let done!: () => void;
    const work = new Promise<void>((r) => { done = r; });
    void confirm({ title: 'Ripristinare?', confirmLabel: 'Ripristina', onConfirm: () => work }, store);
    const id = store.getState().dialog!.id;
    const pressing = store.press(id, 'confirm');
    expect(store.getState().dialog?.busy).toBe('confirm');
    store.cancel(id);
    expect(store.getState().dialog?.closing).toBeNull();
    done();
    await pressing;
    expect(store.getState().dialog?.closing).toEqual({ key: 'confirm' });
  });

  it('se il lavoro fallisce l\'errore resta nella finestra aperta', async () => {
    const { store } = withHost();
    let tries = 0;
    void confirm({ title: 'Ripristinare?', confirmLabel: 'Ripristina', onConfirm: async () => { tries += 1; if (tries === 1) throw new Error('File rovinato'); } }, store);
    const id = store.getState().dialog!.id;
    await store.press(id, 'confirm');
    expect(store.getState().dialog).toMatchObject({ busy: null, error: 'File rovinato', closing: null });
    // Un secondo tocco ritenta, toglie l'errore e chiude
    const retry = store.press(id, 'confirm');
    expect(store.getState().dialog?.error).toBeNull();
    await retry;
    expect(store.getState().dialog?.closing).toEqual({ key: 'confirm' });
  });

  it('le finestre chieste insieme arrivano una dopo l\'altra', async () => {
    const { store } = withHost();
    const answers: (string | null)[] = [];
    void store.open({ title: 'Una', actions: [{ key: 'x', label: 'X' }] }).then((k) => answers.push(k));
    void store.open({ title: 'Due', actions: [{ key: 'y', label: 'Y' }] }).then((k) => answers.push(k));
    expect(store.getState().dialog?.title).toBe('Una');
    const first = store.getState().dialog!.id;
    await store.press(first, 'x');
    store.finish(first);
    await flush();
    expect(store.getState().dialog?.title).toBe('Due');
    store.cancel(store.getState().dialog!.id);
    store.finish(store.getState().dialog!.id);
    await flush();
    expect(answers).toEqual(['x', null]);
  });

  it('choose risponde con la chiave scelta; inform ha un solo pulsante', async () => {
    const { store } = withHost();
    const picked = choose({ title: 'Codice usato da più cose', options: [{ key: 'p', label: 'Prodotto' }, { key: 's', label: 'Scaffale' }] }, store);
    const d = store.getState().dialog!;
    expect(d.actions.map((a) => a.tone)).toEqual(['primary', 'neutral']);
    await store.press(d.id, 's');
    store.finish(d.id);
    expect(await picked).toBe('s');

    void inform({ title: 'Non si può eliminare', message: 'Contiene 3 prodotti.' }, store);
    expect(store.getState().dialog).toMatchObject({ cancelLabel: null, tone: 'warning', actions: [{ label: 'Ho capito' }] });
  });

  it('senza finestre montate risponde subito «annulla» (niente attese infinite)', async () => {
    const store = createFeedback(fakeTimers().timers);
    expect(await confirm({ title: 'Eliminare?', confirmLabel: 'Elimina' }, store)).toBe(false);
  });

  it('se la finestra si smonta, chi aspetta riceve «annulla»', async () => {
    const store = createFeedback(fakeTimers().timers);
    const off = store.registerHost();
    const answer = confirm({ title: 'Eliminare?', confirmLabel: 'Elimina' }, store);
    off();
    expect(await answer).toBe(false);
    expect(store.getState().dialog).toBeNull();
  });
});

describe('punti che disegnano i toast', () => {
  it('disegna l\'ultimo montato; chiuso quello, torna al precedente', () => {
    const store = createFeedback(fakeTimers().timers);
    const root = store.registerOutlet();
    const sheet = store.registerOutlet();
    expect(store.getState().outlet).toBe(sheet);
    store.unregisterOutlet(sheet);
    expect(store.getState().outlet).toBe(root);
  });
});

describe('dalle chiamate di prima', () => {
  it('riconosce il tono dal titolo', () => {
    expect(toneOfTitle('Backup non riuscito')).toBe('error');
    expect(toneOfTitle('Permesso negato')).toBe('error');
    expect(toneOfTitle('Attenzione')).toBe('warning');
    expect(toneOfTitle('Contatto creato')).toBe('success');
    expect(toneOfTitle('Galleria')).toBe('info');
  });

  it('un messaggio senza scelte è un toast; l\'«OK» con un\'azione parte subito', () => {
    const go = jest.fn();
    const r = routeAlert('Salvato!', 'Aggiornata', [{ text: 'OK', onPress: go }]);
    expect(r.kind).toBe('toast');
    if (r.kind === 'toast') { expect(r.toast.tone).toBe('success'); r.after?.(); }
    expect(go).toHaveBeenCalled();
  });

  it('Annulla e un\'azione rossa è una conferma rossa', () => {
    const r = routeAlert('Elimina', 'Sicuro?', [{ text: 'Annulla', style: 'cancel' }, { text: 'Elimina', style: 'destructive' }]);
    expect(r.kind).toBe('dialog');
    if (r.kind === 'dialog') {
      expect(r.dialog.tone).toBe('destructive');
      expect(r.dialog.cancelLabel).toBe('Annulla');
      expect(r.dialog.actions).toEqual([{ key: 'a0', label: 'Elimina', tone: 'destructive' }]);
    }
  });

  it('appAlert esegue l\'azione scelta dopo la chiusura', async () => {
    const { store } = withHost();
    const pick = jest.fn();
    appAlert('Due strade', undefined, [{ text: 'Annulla', style: 'cancel' }, { text: 'Una', onPress: () => pick('una') }, { text: 'Due', onPress: () => pick('due') }], store);
    const d = store.getState().dialog!;
    await store.press(d.id, 'a1');
    store.finish(d.id);
    await flush();
    expect(pick).toHaveBeenCalledWith('due');
  });

  it('errorText legge errori e testi', () => {
    expect(errorText(new Error('Disco pieno'))).toBe('Disco pieno');
    expect(errorText('rete')).toBe('rete');
    expect(errorText(undefined)).toMatch(/Riprova/);
  });
});
