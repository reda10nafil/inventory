// Timer che non si fermano a schermo spento (4/12/2026, settima prova).
//
// Misurato sul Poco (Android 12) e scritto nel resoconto: con lo schermo spento il processore resta sveglio (il
// servizio «Raggiungibile dal team» tiene il wake lock: `uptime` = `realtime`) e la presa del Wi-Fi risponde ancora,
// ma i timer di React Native non partono più, perché vanno col ritmo dei fotogrammi dello schermo. Senza timer:
// - `fetch` non finisce mai (la libreria consegna la risposta con un `setTimeout(…, 0)`): ogni richiesta a internet
//   resta appesa finché lo schermo si riaccende (viste richieste da 182 e 341 secondi);
// - il canale di internet non manda più il suo battito e dopo circa 65 s il server lo chiude;
// - tempi scaduti, ripetizioni e attese del motore della rete restano fermi.
// Per questo l'app sembrava rispondere solo quando il telefono si riaccendeva.
//
// Qui `setTimeout`, `setInterval` e i loro `clear` tengono un loro elenco: ogni timer parte col timer vero di React
// Native come prima, e in più `pump()` fa partire quelli scaduti. `pump()` è chiamato da un colpo che arriva da
// Android (`SyncroTimerTick`, ogni 200 ms, solo con l'app dietro o lo schermo spento: `TeamLinkService.kt`).
// Un timer parte una volta sola, da chi arriva prima. Funzioni pure, provate con Jest (`bgTimers.test.ts`).

export interface RealTimers {
  setTimeout(fn: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
}

interface Rec {
  id: number;
  fn: (...args: unknown[]) => void;
  args: unknown[];
  due: number;
  /** intervallo in ms, o null per un timer singolo */
  every: number | null;
  handle: unknown;
}

/** i numeri dei nostri timer partono da qui: quelli veri di React Native sono numeri piccoli e non si confondono */
export const ID_BASE = 1_000_000_000;

export interface BgTimers {
  setTimeout(fn: (...args: any[]) => void, ms?: number, ...args: unknown[]): number;
  setInterval(fn: (...args: any[]) => void, ms?: number, ...args: unknown[]): number;
  clear(id: unknown): void;
  /** fa partire i timer scaduti; restituisce quanti ne ha fatti partire */
  pump(): number;
  /** timer in attesa */
  size(): number;
  /** quanti timer sono partiti dal colpo di Android da quando è stato chiesto l'ultima volta (per il registro) */
  takePumped(): number;
}

export function createBgTimers(real: RealTimers, now: () => number, onError: (e: unknown) => void = () => {}): BgTimers {
  const live = new Map<number, Rec>();
  let seq = 0;
  let pumped = 0;

  const arm = (rec: Rec) => { rec.handle = real.setTimeout(() => run(rec), Math.max(0, rec.due - now())); };

  /** Fa partire un timer, se è ancora vivo ed è proprio quello (un `clear` o una partita precedente lo tolgono). */
  function run(rec: Rec): void {
    if (live.get(rec.id) !== rec) return;
    if (rec.every === null) live.delete(rec.id);
    else { rec.due = now() + rec.every; arm(rec); }
    rec.fn(...rec.args);
  }

  function add(fn: (...args: unknown[]) => void, ms: unknown, args: unknown[], repeat: boolean): number {
    const wait = typeof ms === 'number' && ms > 0 && Number.isFinite(ms) ? ms : 0;
    const rec: Rec = { id: ID_BASE + (seq += 1), fn, args, due: now() + wait, every: repeat ? Math.max(1, wait) : null, handle: undefined };
    live.set(rec.id, rec);
    arm(rec);
    return rec.id;
  }

  return {
    setTimeout: (fn, ms, ...args) => add(fn, ms, args, false),
    setInterval: (fn, ms, ...args) => add(fn, ms, args, true),
    clear(id) {
      if (typeof id === 'number' && id >= ID_BASE) {
        const rec = live.get(id);
        if (rec) { live.delete(id); real.clearTimeout(rec.handle); }
        return;
      }
      // un timer nato prima di noi (o `null`): a React Native
      real.clearTimeout(id);
    },
    pump() {
      const t = now();
      const due: Rec[] = [];
      for (const rec of live.values()) if (rec.due <= t) due.push(rec);
      if (!due.length) return 0;
      due.sort((a, b) => a.due - b.due || a.id - b.id);
      let n = 0;
      for (const rec of due) {
        if (live.get(rec.id) !== rec) continue;
        real.clearTimeout(rec.handle);
        n += 1;
        try { run(rec); } catch (e) { onError(e); }
      }
      pumped += n;
      return n;
    },
    size: () => live.size,
    takePumped() { const n = pumped; pumped = 0; return n; },
  };
}
