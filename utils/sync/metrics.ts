// Rete del team (mappa 6, V1 e S1): le misure della rete su questo telefono, per i tempi per tappa e per la schermata
// del titolare. Funzioni pure: l'ora arriva da fuori.
//
// Come si misura (mappa 6, «Come si misura»): ogni tappa è una durata sull'orologio di UN dispositivo. Chi fa la
// modifica misura dal tocco a quando la busta parte (`d`, viaggia nella busta) e quanto aspetta in coda e a scriversi;
// chi la riceve misura dall'arrivo dei byte a quando l'elenco a video la mostra; il tratto di rete è metà
// dell'andata e ritorno misurata sullo stesso collegamento. Niente orologi di due telefoni sottratti tra loro.
import type { Lane } from './lanes';

export type Via = 'lan' | 'net';

/** Orologio per le durate: `performance.now()` dove c'è (non salta se cambia l'ora del telefono), se no `Date.now()`. */
export const mono = (): number => {
  const p = (globalThis as { performance?: { now?: () => number } }).performance;
  return typeof p?.now === 'function' ? p.now() : Date.now();
};

/** Una modifica arrivata, tappa per tappa (ms). */
export interface Arrival {
  at: number;
  peer: string;
  via: Via;
  /** dal tocco a quando è partita, misurato da chi l'ha fatta */
  sender: number;
  /** metà dell'andata e ritorno con quel collega su quella strada (null: non ancora misurata) */
  net: number | null;
  /** dall'arrivo dei byte a quando si apre (attesa in coda di chi riceve) */
  wait: number;
  /** apertura della busta e lettura */
  open: number;
  /** scrittura nella copia */
  apply: number;
  /** dall'elenco cambiato a quando la schermata lo mostra (React) */
  screen: number;
  /** somma: dal tocco là allo schermo qui (stima; `net` mancante conta 0) */
  total: number;
  /** quante modifiche c'erano nella busta */
  n: number;
}

export interface Summary { n: number; p50: number; p95: number; max: number }

export function percentile(sorted: readonly number[], p: number): number {
  if (!sorted.length) return 0;
  const i = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[i];
}

export function summary(values: readonly number[]): Summary {
  const s = values.filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
  return { n: s.length, p50: Math.round(percentile(s, 50) * 10) / 10, p95: Math.round(percentile(s, 95) * 10) / 10, max: s.length ? Math.round(s[s.length - 1] * 10) / 10 : 0 };
}

const RTT_KEEP = 12;
const SERIES_SEC = 120;
const MINUTES_KEEP = 60;
const ARRIVALS_KEEP = 200;
const WRITES_KEEP = 300;

/**
 * Cosa passa sulla rete, per la schermata del titolare (richiesta dell'utente del 3/12: «creazione del prodotto,
 * immagini, traffico di messaggi»). Le schede e la Cronologia contano le modifiche (un campo cambiato di una riga);
 * chat, foto e controllo contano i pacchetti.
 */
export type Traffic = 'products' | 'timeline' | 'settings' | 'chat' | 'photos' | 'control';
export const TRAFFIC: readonly Traffic[] = ['products', 'timeline', 'settings', 'chat', 'photos', 'control'];
export const TRAFFIC_NAMES: Record<Traffic, { name: string; what: string }> = {
  products: { name: 'Prodotti', what: 'schede create, modificate, vendute, spostate' },
  timeline: { name: 'Cronologia', what: 'una voce per ogni cosa fatta su un prodotto' },
  settings: { name: 'Impostazioni', what: 'posizioni, scaffali, campi, modelli, automazioni' },
  chat: { name: 'Chat', what: 'messaggi, conferme di lettura, presenze' },
  photos: { name: 'Foto', what: 'pezzi di foto dei prodotti' },
  control: { name: 'Controllo', what: 'misure, «cosa ti manca», recupero' },
};
/** La raccolta di una modifica → tipo di traffico. */
export const trafficOf = (collection: string): Traffic =>
  collection === 'products' || collection === 'deleted' ? 'products' : collection === 'timeline' ? 'timeline' : 'settings';

type Counts = Partial<Record<Traffic, [number, number]>>;
interface Bucket { sec: number; out: number; in: number; k: Counts }
interface MinuteBucket { min: number; k: Counts }

export class NetMetrics {
  /** andata e ritorno per collega e strada (ultimi valori, ms) */
  private readonly rtts = new Map<string, { lan: number[]; net: number[]; at: number }>();
  /** ultima volta che è arrivato qualcosa da un collega (ora del telefono) */
  readonly lastHeard = new Map<string, number>();
  /** ultima modifica arrivata da un collega */
  readonly lastData = new Map<string, number>();
  /** come stanno gli altri, detto da loro */
  readonly peerStats = new Map<string, { st: import('./wire').PeerStats; at: number }>();
  private readonly buckets: Bucket[] = [];
  private readonly minutes: MinuteBucket[] = [];
  readonly arrivals: Arrival[] = [];
  /** cornici scritte: corsia, attesa in coda, durata della scrittura (ms) */
  readonly writes: { lane: Lane; wait: number; write: number; at: number; via: Via }[] = [];
  /** dal tocco a quando la busta parte, qui (ms) */
  readonly sends: { at: number; d: number }[] = [];

  constructor(private readonly now: () => number = Date.now) {}

  addRtt(peer: string, via: Via, ms: number): void {
    let r = this.rtts.get(peer);
    if (!r) { r = { lan: [], net: [], at: 0 }; this.rtts.set(peer, r); }
    const list = r[via];
    list.push(ms);
    if (list.length > RTT_KEEP) list.splice(0, list.length - RTT_KEEP);
    r.at = this.now();
  }

  /** Andata e ritorno tipica (mediana degli ultimi) con un collega su una strada, o null. */
  rtt(peer: string, via: Via): number | null {
    const list = this.rtts.get(peer)?.[via];
    if (!list?.length) return null;
    return percentile([...list].sort((a, b) => a - b), 50);
  }

  rttPeers(): string[] { return [...this.rtts.keys()]; }

  heard(peer: string): void { this.lastHeard.set(peer, this.now()); }

  private bucket(): Bucket {
    const sec = Math.floor(this.now() / 1000);
    let b = this.buckets[this.buckets.length - 1];
    if (!b || b.sec !== sec) {
      b = { sec, out: 0, in: 0, k: {} };
      this.buckets.push(b);
      const keepFrom = sec - SERIES_SEC;
      while (this.buckets.length && this.buckets[0].sec <= keepFrom) this.buckets.shift();
    }
    return b;
  }

  private minute(): MinuteBucket {
    const min = Math.floor(this.now() / 60_000);
    let b = this.minutes[this.minutes.length - 1];
    if (!b || b.min !== min) {
      b = { min, k: {} };
      this.minutes.push(b);
      while (this.minutes.length && this.minutes[0].min <= min - MINUTES_KEEP) this.minutes.shift();
    }
    return b;
  }

  /** Traffico di un tipo, mandato (`out`) o arrivato (`in`). */
  traffic(kind: Traffic, dir: 'out' | 'in', n = 1): void {
    if (n <= 0) return;
    const i = dir === 'out' ? 0 : 1;
    for (const k of [this.bucket().k, this.minute().k]) { const c = (k[kind] ??= [0, 0]); c[i] += n; }
  }

  /** Il traffico di ogni tipo: per secondo (ultimi `sec` secondi) o per minuto (ultimi `min` minuti), mandato+arrivato,
   *  il più vecchio per primo; e i totali della finestra. */
  trafficSeries(span: 'minute' | 'hour'): { points: Record<Traffic, number>[]; totals: Record<Traffic, { out: number; in: number }> } {
    const empty = (): Record<Traffic, number> => ({ products: 0, timeline: 0, settings: 0, chat: 0, photos: 0, control: 0 });
    const totals = {} as Record<Traffic, { out: number; in: number }>;
    for (const k of TRAFFIC) totals[k] = { out: 0, in: 0 };
    const len = 60;
    const points = Array.from({ length: len }, empty);
    const unit = span === 'minute' ? 1000 : 60_000;
    const nowU = Math.floor(this.now() / unit);
    const list: { at: number; k: Counts }[] = span === 'minute' ? this.buckets.map((b) => ({ at: b.sec, k: b.k })) : this.minutes.map((b) => ({ at: b.min, k: b.k }));
    for (const b of list) {
      const i = len - 1 - (nowU - b.at);
      if (i < 0 || i >= len) continue;
      for (const k of TRAFFIC) {
        const c = b.k[k];
        if (!c) continue;
        points[i][k] += c[0] + c[1];
        totals[k].out += c[0];
        totals[k].in += c[1];
      }
    }
    return { points, totals };
  }

  countOut(n: number): void { if (n > 0) this.bucket().out += n; }
  countIn(n: number, peer?: string): void {
    if (n <= 0) return;
    this.bucket().in += n;
    if (peer) this.lastData.set(peer, this.now());
  }

  /** Modifiche al secondo, per gli ultimi `sec` secondi (il più vecchio per primo). */
  series(sec = 60): { out: number[]; in: number[] } {
    const now = Math.floor(this.now() / 1000);
    const out: number[] = new Array(sec).fill(0);
    const inn: number[] = new Array(sec).fill(0);
    for (const b of this.buckets) {
      const i = sec - 1 - (now - b.sec);
      if (i >= 0 && i < sec) { out[i] = b.out; inn[i] = b.in; }
    }
    return { out, in: inn };
  }

  /** Modifiche al minuto (ultimi 60 s). */
  perMinute(): { out: number; in: number } {
    const s = this.series(60);
    return { out: s.out.reduce((a, b) => a + b, 0), in: s.in.reduce((a, b) => a + b, 0) };
  }

  addArrival(a: Omit<Arrival, 'total' | 'at'>): Arrival {
    const total = a.sender + (a.net ?? 0) + a.wait + a.open + a.apply + a.screen;
    const full: Arrival = { ...a, total, at: this.now() };
    this.arrivals.push(full);
    if (this.arrivals.length > ARRIVALS_KEEP) this.arrivals.splice(0, this.arrivals.length - ARRIVALS_KEEP);
    return full;
  }

  addWrite(lane: Lane, wait: number, write: number, via: Via): void {
    this.writes.push({ lane, wait, write, at: this.now(), via });
    if (this.writes.length > WRITES_KEEP) this.writes.splice(0, this.writes.length - WRITES_KEEP);
  }

  addSend(d: number): void {
    this.sends.push({ at: this.now(), d });
    if (this.sends.length > ARRIVALS_KEEP) this.sends.splice(0, this.sends.length - ARRIVALS_KEEP);
  }

  /** Tappe delle modifiche arrivate negli ultimi `ms` (mediana e 95° percentile). */
  stages(ms = 10 * 60_000): Record<'sender' | 'net' | 'wait' | 'open' | 'apply' | 'screen' | 'total', Summary> {
    const from = this.now() - ms;
    const a = this.arrivals.filter((x) => x.at >= from);
    const pick = (f: (x: Arrival) => number | null) => summary(a.map(f).filter((x): x is number => x !== null));
    return {
      sender: pick((x) => x.sender), net: pick((x) => x.net), wait: pick((x) => x.wait), open: pick((x) => x.open),
      apply: pick((x) => x.apply), screen: pick((x) => x.screen), total: pick((x) => x.total),
    };
  }

  /** Attesa in coda e scrittura delle cornici mandate da qui, per corsia. */
  writeStages(ms = 10 * 60_000): { lane: Lane; wait: Summary; write: Summary }[] {
    const from = this.now() - ms;
    const out: { lane: Lane; wait: Summary; write: Summary }[] = [];
    for (const lane of [0, 1, 2, 3, 4, 5] as Lane[]) {
      const w = this.writes.filter((x) => x.lane === lane && x.at >= from);
      if (w.length) out.push({ lane, wait: summary(w.map((x) => x.wait)), write: summary(w.map((x) => x.write)) });
    }
    return out;
  }
}
