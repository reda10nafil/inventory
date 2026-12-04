// Timer che non si fermano a schermo spento (4/12): l'elenco dei timer dell'app, mosso sia dai timer veri di React
// Native sia dal colpo di Android (`pump`). Qui i timer veri sono finti e si possono «fermare» come a schermo spento.
import { ID_BASE, createBgTimers } from '../utils/bgTimers';

function world() {
  let t = 1_000;
  let frozen = false;
  let seq = 0;
  const real = new Map<number, { fn: () => void; at: number }>();
  const timers = createBgTimers(
    { setTimeout: (fn, ms) => { real.set(seq += 1, { fn, at: t + ms }); return seq; }, clearTimeout: (h) => { real.delete(h as number); } },
    () => t,
  );
  /** avanza l'orologio; i timer veri partono solo se non sono «fermi» (schermo spento) */
  const advance = (ms: number) => {
    const end = t + ms;
    for (;;) {
      const next = frozen ? undefined : [...real.entries()].filter(([, r]) => r.at <= end).sort((a, b) => a[1].at - b[1].at)[0];
      if (!next) break;
      t = Math.max(t, next[1].at);
      real.delete(next[0]);
      next[1].fn();
    }
    t = end;
  };
  return { timers, advance, freeze: (on: boolean) => { frozen = on; }, realCount: () => real.size };
}

describe('timer dell\'app', () => {
  it('con lo schermo acceso partono dal timer vero, una volta sola, con i loro argomenti', () => {
    const w = world();
    const seen: unknown[] = [];
    const id = w.timers.setTimeout((a: number, b: string) => seen.push([a, b]), 100, 7, 'x');
    expect(id).toBeGreaterThan(ID_BASE);
    w.advance(99);
    expect(seen).toEqual([]);
    w.advance(1);
    expect(seen).toEqual([[7, 'x']]);
    expect(w.timers.pump()).toBe(0);
    expect(w.timers.size()).toBe(0);
  });

  it('con i timer veri fermi (schermo spento) partono dal colpo di Android, nell\'ordine della scadenza', () => {
    const w = world();
    const seen: string[] = [];
    w.freeze(true);
    w.timers.setTimeout(() => seen.push('b'), 300);
    w.timers.setTimeout(() => seen.push('a'), 100);
    w.timers.setTimeout(() => seen.push('tardi'), 5_000);
    w.advance(250);
    expect(seen).toEqual([]);
    expect(w.timers.pump()).toBe(1);
    expect(seen).toEqual(['a']);
    w.advance(200);
    expect(w.timers.pump()).toBe(1);
    expect(seen).toEqual(['a', 'b']);
    // lo schermo si riaccende: i timer veri di quelli già partiti non li fanno ripartire
    w.freeze(false);
    w.advance(10_000);
    expect(seen).toEqual(['a', 'b', 'tardi']);
    expect(w.timers.takePumped()).toBe(2);
    expect(w.timers.takePumped()).toBe(0);
  });

  it('setTimeout(…, 0) dentro una risposta di rete (come fa fetch) parte al primo colpo', () => {
    const w = world();
    w.freeze(true);
    let resolved = false;
    w.timers.setTimeout(() => { resolved = true; }, 0);
    w.timers.pump();
    expect(resolved).toBe(true);
  });

  it('un intervallo continua a schermo spento e non raddoppia quando lo schermo torna', () => {
    const w = world();
    let n = 0;
    const id = w.timers.setInterval(() => { n += 1; }, 1_000);
    w.advance(3_000);
    expect(n).toBe(3);
    w.freeze(true);
    for (let i = 0; i < 20; i += 1) { w.advance(200); w.timers.pump(); }
    expect(n).toBe(7);
    w.freeze(false);
    w.advance(3_000);
    expect(n).toBe(10);
    w.timers.clear(id);
    w.advance(5_000);
    expect(n).toBe(10);
    expect(w.realCount()).toBe(0);
  });

  it('clear ferma il timer, anche da dentro un altro timer, e non tocca i timer degli altri', () => {
    const w = world();
    const seen: string[] = [];
    w.freeze(true);
    const b = w.timers.setTimeout(() => seen.push('b'), 100);
    w.timers.setTimeout(() => { seen.push('a'); w.timers.clear(b); }, 50);
    w.advance(200);
    w.timers.pump();
    expect(seen).toEqual(['a']);
    // un numero già usato o non nostro non fa danni
    w.timers.clear(b);
    w.timers.clear(undefined);
    w.timers.clear(12);
    expect(w.timers.size()).toBe(0);
  });

  it('un timer che lancia un errore dal colpo non ferma gli altri', () => {
    let t = 0;
    const errors: unknown[] = [];
    const timers = createBgTimers({ setTimeout: () => 0, clearTimeout: () => {} }, () => t, (e) => errors.push(e));
    const seen: string[] = [];
    timers.setTimeout(() => { throw new Error('rotto'); }, 10);
    timers.setTimeout(() => seen.push('dopo'), 20);
    t = 100;
    expect(timers.pump()).toBe(2);
    expect(seen).toEqual(['dopo']);
    expect(errors).toHaveLength(1);
  });

  it('millisecondi mancanti, negativi o strani valgono zero', () => {
    const w = world();
    let n = 0;
    w.timers.setTimeout(() => { n += 1; });
    w.timers.setTimeout(() => { n += 1; }, -5);
    w.timers.setTimeout(() => { n += 1; }, NaN as any);
    w.advance(0);
    expect(n).toBe(3);
  });
});
