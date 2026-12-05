// Rete del team (mappa 6, V1 e S1): le misure della rete su questo telefono, per i tempi per tappa e per la schermata
// del titolare. Funzioni pure: l'ora arriva da fuori.
//
// Come si misura (mappa 6, «Come si misura»): ogni tappa è una durata sull'orologio di UN dispositivo. Chi fa la
// modifica misura dal tocco a quando la busta parte (`d`, viaggia nella busta) e quanto aspetta in coda e a scriversi;
// chi la riceve misura dall'arrivo dei byte a quando l'elenco a video la mostra; il tratto di rete è metà
// dell'andata e ritorno misurata sullo stesso collegamento. Niente orologi di due telefoni sottratti tra loro.
import { LANE_CAP, LANE_NAMES, type Lane } from './lanes';
import { NET_KINDS, NetTraffic, type KindBytes } from './netTraffic';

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
  /** il ping verso ogni collega che gli ho detto nell'ultimo `have` (arrotondato come sul filo) */
  readonly told = new Map<string, { ms: number; via: 0 | 1; at: number }>();
  private readonly buckets: Bucket[] = [];
  private readonly minutes: MinuteBucket[] = [];
  readonly arrivals: Arrival[] = [];
  /** cornici scritte: corsia, attesa in coda, durata della scrittura (ms) */
  readonly writes: { lane: Lane; wait: number; write: number; at: number; via: Via }[] = [];
  /** dal tocco a quando la busta parte, qui (ms) */
  readonly sends: { at: number; d: number }[] = [];

  /** byte al secondo per tipo ed eventi (foto, video, modifiche, chat), per i grafici in tempo reale (4/12) */
  readonly net: NetTraffic;

  constructor(private readonly now: () => number = Date.now) { this.net = new NetTraffic(now); }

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

  /** Quanto è passato per tipo negli ultimi `sec` secondi (mandato + arrivato), per spiegare un momento. */
  recentTraffic(sec = 5): Partial<Record<Traffic, number>> {
    const pts = this.trafficSeries('minute').points.slice(-Math.max(1, sec));
    const out: Partial<Record<Traffic, number>> = {};
    for (const k of TRAFFIC) { const n = pts.reduce((a, p) => a + p[k], 0); if (n) out[k] = n; }
    return out;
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

// ─────────────────────────────────────────────────────────────────────────────
// Carico della rete per la schermata del titolare (4/12/2026, grafici con le fasce). Funzioni pure.
//
// Il carico è un numero: 1 (100%) è il punto in cui l'app frena le foto (`busy()` in `src/services/sync/teamSync.ts`):
// più di BUSY_QUEUE pacchetti in coda sulle corsie 0-4, oppure il più vecchio che aspetta più di BUSY_WAIT_MS, oppure
// il freno di internet che trattiene le buste. Il carico è il più alto dei due rapporti; con il freno acceso è almeno 1.
// Fasce:
//   traffico leggero   sotto 0,3: in coda meno di 60 pacchetti e nessuno aspetta più di 300 ms. A 300 ms la chat
//                      comincia a passare davanti alle schede (`LANE_MAX_WAIT[3]` in `lanes.ts`): fin lì le corsie
//                      vanno nel loro ordine e nessuno se ne accorge.
//   traffico medio     da 0,3 a 1: le code si allungano, la chat scavalca, ma le foto passano ancora.
//   collo di bottiglia da 1 in su (linea rossa): le foto aspettano.
// La corsia delle foto (5) non entra nel freno: per lei il 100% è `LANE_CAP[5]`, oltre il quale le foto più vecchie
// vengono lasciate e richieste dopo.

/** Copia di `BUSY_QUEUE` e `BUSY_WAIT_MS` di `teamSync.ts` (non esportati): se cambiano là, cambiarli anche qui. */
export const NET_BRAKE_QUEUE = 200;
export const NET_BRAKE_WAIT_MS = 1_000;
/** Confine tra traffico leggero e medio (frazione del freno): 300 ms di attesa, 60 pacchetti in coda. */
export const NET_MEDIUM = 0.3;
/** Tetto del grafico (150%): sopra si disegna sul bordo. */
export const NET_TOP = 1.5;
/** Campioni tenuti per il grafico dal vivo (uno al secondo, più quello che entra da destra). */
export const NET_SAMPLES = 61;

export type NetBand = 'light' | 'medium' | 'jam';
export const NET_BAND_NAMES: Record<NetBand, string> = { light: 'Traffico leggero', medium: 'Traffico medio', jam: 'Collo di bottiglia' };

export const bandOf = (load: number): NetBand => (load >= 1 ? 'jam' : load >= NET_MEDIUM ? 'medium' : 'light');

/** Carico di tutta la rete da quello che dice `syncHub.view()`. `saturated` è la verità del freno: decide la fascia
 *  rossa (sopra o sotto 1), così grafico e frase non si contraddicono. */
export function netLoad(v: { queues: readonly number[]; oldest: number; saturated: boolean }): number {
  const urgent = [0, 1, 2, 3, 4].reduce((n, i) => n + (v.queues[i] ?? 0), 0);
  const x = Math.max(urgent / NET_BRAKE_QUEUE, Math.max(0, v.oldest) / NET_BRAKE_WAIT_MS);
  return v.saturated ? Math.max(1, x) : Math.min(0.98, x);
}

/** Carico di una corsia: i pacchetti in coda rispetto al freno (corsie 0-4) o al tetto delle foto (corsia 5). */
export function laneLoad(lane: Lane, queue: number): number {
  const cap = lane === 5 ? LANE_CAP[5] : NET_BRAKE_QUEUE;
  return Math.max(0, queue) / cap;
}

/** Carico di ogni corsia per il grafico. Con il freno acceso le foto non entrano nella loro corsia (il motore non le
 *  chiede: `busy` in `engine.ts`), quindi la corsia delle foto si mette sopra la linea rossa: «aspettano». */
export function laneLoads(v: { queues: readonly number[]; saturated: boolean }): number[] {
  return [0, 1, 2, 3, 4, 5].map((i) => {
    const l = laneLoad(i as Lane, v.queues[i] ?? 0);
    return i === 5 && v.saturated ? Math.max(1, l) : l;
  });
}

/** Perché la rete era carica in un momento: code per corsia, attesa del più vecchio, freno, foto ferme, cosa passava. */
export interface LoadDetail {
  /** pacchetti in coda per corsia */
  q: number[];
  /** attesa del più vecchio (ms) */
  w: number;
  /** freno delle foto acceso e perché */
  sat: boolean;
  r: string;
  /** foto in attesa */
  f: number;
  /** cosa passava negli ultimi secondi, per tipo */
  k?: Partial<Record<Traffic, number>>;
}

export const detailOf = (v: { queues: readonly number[]; oldest: number; saturated: boolean; reason: string; photosWaiting: number }, k?: Partial<Record<Traffic, number>>): LoadDetail =>
  ({ q: [...v.queues], w: Math.round(v.oldest), sat: v.saturated, r: v.reason, f: v.photosWaiting, k });

const secText = (ms: number) => (ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(1).replace('.', ',')} s`);

/** Le cause di un momento, in frasi brevi, dalla più importante. */
export function causeLines(d: LoadDetail): string[] {
  const out: string[] = [];
  const urgent = [0, 1, 2, 3, 4].reduce((n, i) => n + (d.q[i] ?? 0), 0);
  const qPct = Math.round((urgent / NET_BRAKE_QUEUE) * 100);
  const wPct = Math.round((d.w / NET_BRAKE_WAIT_MS) * 100);
  if (d.sat) out.push(`Freno delle foto acceso${d.r ? `: ${d.r}` : ''}.`);
  if (urgent > 0) {
    const lanes = [0, 1, 2, 3, 4, 5]
      .map((i) => ({ i, n: d.q[i] ?? 0 })).filter((x) => x.n > 0).sort((a, b) => b.n - a.n).slice(0, 3)
      .map((x) => `${LANE_NAMES[x.i as Lane]} ${x.n}`);
    out.push(`In coda ${urgent} pacchetti (${qPct}% del freno): ${lanes.join(', ')}.`);
  } else out.push('Code vuote: tutto partiva subito.');
  if (d.w > 0) out.push(`Il più vecchio aspettava da ${secText(d.w)} (${wPct}% del freno, che scatta a 1 s).`);
  if (d.f > 0) out.push(`Foto in attesa: ${d.f}.`);
  const k = d.k ? TRAFFIC.filter((t) => (d.k?.[t] ?? 0) > 0).sort((a, b) => (d.k?.[b] ?? 0) - (d.k?.[a] ?? 0)) : [];
  if (d.k) {
    out.push(k.length
      ? `Passavano: ${k.slice(0, 4).map((t) => `${TRAFFIC_NAMES[t].name.toLowerCase()} ${d.k?.[t]}`).join(', ')}.`
      : 'Sulla rete non passava niente.');
  }
  return out;
}

export interface LoadSample { at: number; total: number; lanes: number[]; detail?: LoadDetail }

/** Gli ultimi campioni del carico, uno al secondo, per il grafico che scorre. */
export class LoadHistory {
  private readonly list: LoadSample[] = [];
  constructor(private readonly keep = NET_SAMPLES) {}

  /** Aggiunge un campione; `false` se era dello stesso secondo dell'ultimo (lo sostituisce, il grafico non scorre). */
  push(s: LoadSample): boolean {
    const last = this.list[this.list.length - 1];
    if (last && Math.floor(last.at / 1000) === Math.floor(s.at / 1000)) { this.list[this.list.length - 1] = s; return false; }
    this.list.push(s);
    if (this.list.length > this.keep) this.list.splice(0, this.list.length - this.keep);
    return true;
  }

  get size(): number { return this.list.length; }
  last(): LoadSample | undefined { return this.list[this.list.length - 1]; }
  /** Il campione dietro il punto `i` di `points()` (undefined dove non c'è). */
  sampleAt(i: number): LoadSample | undefined { return this.list[i - (this.keep - this.list.length)]; }

  /** `keep` punti, il più vecchio per primo; `x` va da -(keep-1) a 0 (secondi fa). Dove manca il dato: null. */
  points(): { x: number; total: number | null; l0: number | null; l1: number | null; l2: number | null; l3: number | null; l4: number | null; l5: number | null }[] {
    const pad = this.keep - this.list.length;
    return Array.from({ length: this.keep }, (_, i) => {
      const s = i >= pad ? this.list[i - pad] : undefined;
      const c = (v: number | undefined) => (v === undefined ? null : Math.min(NET_TOP, v));
      return { x: i - (this.keep - 1), total: c(s?.total), l0: c(s?.lanes[0]), l1: c(s?.lanes[1]), l2: c(s?.lanes[2]), l3: c(s?.lanes[3]), l4: c(s?.lanes[4]), l5: c(s?.lanes[5]) };
    });
  }

  /** Il punto più alto degli ultimi `n` campioni (0 se non ce ne sono). */
  peak(n = this.keep): number { return this.list.slice(-n).reduce((m, s) => Math.max(m, s.total), 0); }
}

// ── Come sta un collega, in una parola ──

/** Andata e ritorno oltre la quale un collega è «lento», per strada. Normali misurate (Area 15, 2-4/12): Wi-Fi tra
 *  telefoni 22-35 ms, internet 210-330 ms. Il limite è circa cinque volte il normale del Wi-Fi e poco più del doppio
 *  di internet (che varia di più). Il ponte somma due tratti. */
export const PEER_SLOW_MS = { lan: 150, net: 800, bridge: 1_200 } as const;
/** Senza notizie da così tanto un collega è «fermo» (con la schermata aperta si misura ogni 3 s). */
export const PEER_SILENT_MS = 15_000;
/** Il conto che manda ogni collega arriva ogni 30 s: più vecchio di così non vale. */
const PEER_STATS_FRESH_MS = 75_000;

export type PeerState = 'ok' | 'slow' | 'down';
export const PEER_STATE_NAMES: Record<PeerState, string> = { ok: 'Bene', slow: 'Lento', down: 'Fermo' };

export interface PeerHealthInput {
  route: 'lan' | 'net' | null;
  bridge: string | null;
  rttLan: number | null;
  rttNet: number | null;
  lastHeard: number;
  stats: { q: number[]; w: number; at: number } | null;
}

/** Stato di un collega, la ragione in parole e l'andata e ritorno usata. */
export function peerHealth(p: PeerHealthInput, now: number): { state: PeerState; why: string; rtt: number | null } {
  const rtt = p.route === 'lan' ? p.rttLan ?? p.rttNet : p.route === 'net' ? p.rttNet : p.rttNet ?? p.rttLan;
  if (!p.route && !p.bridge) return { state: 'down', why: 'non collegato', rtt: null };
  if (p.lastHeard && now - p.lastHeard > PEER_SILENT_MS) {
    return { state: 'down', why: `non risponde da ${Math.round((now - p.lastHeard) / 1000)} s`, rtt };
  }
  const limit = p.route ? PEER_SLOW_MS[p.route] : PEER_SLOW_MS.bridge;
  if (rtt !== null && rtt > limit) return { state: 'slow', why: 'ping alto', rtt };
  const st = p.stats && now - p.stats.at < PEER_STATS_FRESH_MS ? p.stats : null;
  if (st) {
    const urgent = st.q.slice(0, 5).reduce((a, b) => a + b, 0);
    if (urgent > NET_BRAKE_QUEUE || st.w > NET_BRAKE_WAIT_MS) return { state: 'slow', why: 'il suo dispositivo ha la coda lunga', rtt };
  }
  return { state: 'ok', why: '', rtt };
}

// ── Storico dei picchi (4/12/2026, richiesta dell'utente: «vedere i maggiori picchi della giornata, della settimana,
// del mese», con l'ora) ──
// Un secchio per ora: picco del carico con il suo momento, media, secondi sopra la linea rossa, lavoro passato. Le
// ore degli ultimi 31 giorni restano una per una (744 secchi); quelle più vecchie si riassumono in un secchio per
// giorno, tenuto 3 anni (ottava prova, 4/12: «mesi e oltre», per vedere in quali giorni, settimane e mesi si lavora
// di più e meglio). Pochi KB salvati sul telefono. Si misura solo mentre l'app è aperta (o tenuta sveglia dal servizio).

export interface HourBucket {
  /** ora (ms dell'inizio dell'ora); nei secchi di un giorno, l'inizio del giorno */
  h: number;
  /** carico più alto e quando */
  peak: number;
  at: number;
  /** somma e numero dei campioni, per la media (un campione ogni 5 s: n × 5 s = tempo misurato) */
  sum: number;
  n: number;
  /** secondi con il freno delle foto acceso */
  jam: number;
  /** lavoro: buste di modifiche, chat e foto passate dalla rete del team (non i controlli). Assente prima dell'8ª prova. */
  w?: number;
  /** perché, al momento del picco */
  c?: LoadDetail;
  /** byte passati (mandati e arrivati), il secondo più carico in byte al secondo e i byte per tipo (dal 4/12 sera,
   *  per i grafici del traffico da 7 giorni a 1 anno); assenti prima */
  b?: number;
  bp?: number;
  bk?: KindBytes;
}
export const PEAK_KEEP_MS = 31 * 24 * 3_600_000;
/** i secchi di un giorno: 3 anni */
export const PEAK_DAYS_KEEP_MS = 3 * 366 * 24 * 3_600_000;
export type PeakSpan = 'day' | 'week' | 'month' | 'year';
export interface PeakBar { key: number; start: number; peak: number; at: number; avg: number; jam: number; w: number; n: number; has: boolean; c?: LoadDetail }

const HOUR = 3_600_000;
const startOfDay = (t: number) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const addDays = (t: number, n: number) => { const d = new Date(t); d.setDate(d.getDate() + n); return d.getTime(); };
const startOfMonth = (t: number) => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(1); return d.getTime(); };
const addMonths = (t: number, n: number) => { const d = new Date(t); d.setMonth(d.getMonth() + n); return d.getTime(); };

/** Unisce due secchi dello stesso periodo: il picco più alto col suo momento, somme e lavoro insieme. */
function mergeBucket(h: number, a: HourBucket, b: HourBucket): HourBucket {
  const top = b.peak > a.peak ? b : a;
  const w = (a.w ?? 0) + (b.w ?? 0);
  const bytes = a.b !== undefined || b.b !== undefined
    ? { b: (a.b ?? 0) + (b.b ?? 0), bp: Math.max(a.bp ?? 0, b.bp ?? 0), bk: addKinds(a.bk, b.bk) } : {};
  return { h, peak: top.peak, at: top.at, sum: a.sum + b.sum, n: a.n + b.n, jam: a.jam + b.jam, ...(w || a.w !== undefined || b.w !== undefined ? { w } : {}), ...(top.c ? { c: top.c } : {}), ...bytes };
}

const addKinds = (a?: KindBytes, b?: KindBytes): KindBytes => {
  const out = { mod: 0, foto: 0, video: 0, chat: 0, ctrl: 0 };
  for (const k of NET_KINDS) out[k] = (a?.[k] ?? 0) + (b?.[k] ?? 0);
  return out;
};

export class PeakHistory {
  private list: HourBucket[] = [];
  /** giorni più vecchi di 31 giorni, uno per giorno */
  private days: HourBucket[] = [];

  /** Un campione del carico; `seconds`: quanto tempo rappresenta (per i secondi sopra la linea rossa); `work`: buste
   *  di lavoro passate in quel tempo. */
  add(at: number, load: number, jam: boolean, seconds: number, detail?: LoadDetail, work = 0, bytes?: { bytes: number; peak: number; k: KindBytes }): void {
    const h = Math.floor(at / HOUR) * HOUR;
    let b = this.list[this.list.length - 1];
    if (!b || b.h !== h) {
      if (b && b.h > h) return; // l'orologio è tornato indietro: si ignora
      b = { h, peak: 0, at, sum: 0, n: 0, jam: 0, w: 0 };
      this.list.push(b);
      this.age(at);
    }
    if (load > b.peak || b.n === 0) { b.peak = load; b.at = at; b.c = detail; }
    b.sum += load;
    b.n += 1;
    b.w = (b.w ?? 0) + Math.max(0, work);
    if (jam) b.jam += seconds;
    if (bytes) {
      b.b = (b.b ?? 0) + Math.max(0, bytes.bytes);
      b.bp = Math.max(b.bp ?? 0, bytes.peak);
      b.bk = addKinds(b.bk, bytes.k);
    }
  }

  /** Byte al secondo per tratti di `slot` ms a partire da `from` (`count` tratti): media sul tempo misurato (un campione
   *  ogni 5 s), il secondo più carico, i byte per tipo. Tratti senza misure dei byte: `has` falso. */
  traffic(from: number, slot: number, count: number): { t: number; bps: number; peak: number; k: KindBytes; has: boolean }[] {
    return this.trafficSlots(Array.from({ length: count }, (_, i) => ({ start: from + i * slot, end: from + (i + 1) * slot })));
  }

  /** Come `traffic`, per tratti qualsiasi (giorni e settimane del calendario, che non durano sempre uguale). */
  trafficSlots(slots: readonly { start: number; end: number }[]): { t: number; bps: number; peak: number; k: KindBytes; has: boolean }[] {
    if (!slots.length) return [];
    const all = this.between(slots[0].start, slots[slots.length - 1].end).filter((x) => x.b !== undefined);
    return slots.map(({ start: t, end }) => {
      const inside = all.filter((x) => x.h >= t && x.h < end);
      const sec = inside.reduce((a, x) => a + x.n * 5, 0);
      if (!inside.length || !sec) return { t, bps: 0, peak: 0, k: addKinds(), has: false };
      const k = inside.reduce((acc, x) => addKinds(acc, x.bk), addKinds());
      for (const x of NET_KINDS) k[x] /= sec;
      return { t, bps: inside.reduce((a, x) => a + (x.b ?? 0), 0) / sec, peak: Math.max(...inside.map((x) => x.bp ?? 0)), k, has: true };
    });
  }

  /** Le ore più vecchie di 31 giorni diventano giorni; i giorni più vecchi di 3 anni se ne vanno. */
  private age(now: number): void {
    const from = now - PEAK_KEEP_MS;
    while (this.list.length && this.list[0].h < from) this.fold(this.list.shift()!);
    const fromDays = now - PEAK_DAYS_KEEP_MS;
    while (this.days.length && this.days[0].h < fromDays) this.days.shift();
  }

  private fold(b: HourBucket): void {
    const d = startOfDay(b.h);
    const i = this.days.findIndex((x) => x.h === d);
    const day = { ...b, h: d };
    if (i >= 0) this.days[i] = mergeBucket(d, this.days[i], day);
    else { this.days.push(day); this.days.sort((x, y) => x.h - y.h); }
  }

  /** secchi delle ore (ultimi 31 giorni) */
  get size(): number { return this.list.length; }
  /** secchi dei giorni (più vecchi di 31 giorni) */
  get daySize(): number { return this.days.length; }
  toJSON(): { v: 2; hours: HourBucket[]; days: HourBucket[] } { return { v: 2, hours: this.list, days: this.days }; }

  /** Riprende i secchi salvati (formato di prima: solo le ore; adesso ore e giorni), unendoli a quelli di adesso.
   *  Scarta quelli rotti; le ore troppo vecchie diventano giorni. */
  restore(saved: unknown, now: number): void {
    const raw = saved as { hours?: unknown; days?: unknown } | null;
    const hours = Array.isArray(saved) ? saved : Array.isArray(raw?.hours) ? raw!.hours as unknown[] : null;
    if (!hours) return;
    const savedDays = !Array.isArray(saved) && Array.isArray(raw?.days) ? raw!.days as unknown[] : [];
    const ok = (b: any): b is HourBucket => b && [b.h, b.peak, b.at, b.sum, b.n, b.jam].every((x) => typeof x === 'number' && Number.isFinite(x))
      && (b.w === undefined || (typeof b.w === 'number' && Number.isFinite(b.w)))
      && (b.b === undefined || (typeof b.b === 'number' && Number.isFinite(b.b)));
    const map = new Map<number, HourBucket>();
    const old: HourBucket[] = [];
    for (const b of hours) {
      if (!ok(b) || b.h > now || b.h < now - PEAK_DAYS_KEEP_MS) continue;
      if (b.h < now - PEAK_KEEP_MS) old.push({ ...b }); else map.set(b.h, { ...b });
    }
    for (const b of this.list) {
      const o = map.get(b.h);
      map.set(b.h, o ? mergeBucket(b.h, o, b) : b);
    }
    this.list = [...map.values()].sort((a, b) => a.h - b.h);
    const dayMap = new Map<number, HourBucket>();
    for (const b of [...savedDays, ...this.days]) {
      if (!ok(b) || b.h < now - PEAK_DAYS_KEEP_MS || b.h > now) continue;
      const d = startOfDay(b.h);
      const o = dayMap.get(d);
      dayMap.set(d, o ? mergeBucket(d, o, { ...b, h: d }) : { ...b, h: d });
    }
    this.days = [...dayMap.values()].sort((a, b) => a.h - b.h);
    for (const b of old) this.fold(b);
    this.age(now);
  }

  /** tutti i secchi (giorni vecchi e ore) tra `from` e `to` */
  private between(from: number, to: number): HourBucket[] {
    return [...this.days, ...this.list].filter((b) => b.h >= from && b.h < to);
  }

  /** Barre: «day» le 24 ore di oggi, «week» gli ultimi 7 giorni, «month» gli ultimi 30 giorni (un giorno per barra),
   *  «year» gli ultimi 12 mesi (un mese per barra). */
  bars(span: PeakSpan, now: number): PeakBar[] {
    const today = startOfDay(now);
    const month = startOfMonth(now);
    const slots: { start: number; end: number }[] = span === 'day'
      ? Array.from({ length: 24 }, (_, i) => ({ start: today + i * HOUR, end: today + (i + 1) * HOUR }))
      : span === 'year'
        ? Array.from({ length: 12 }, (_, i) => { const start = addMonths(month, i - 11); return { start, end: addMonths(start, 1) }; })
        : Array.from({ length: span === 'week' ? 7 : 30 }, (_, i) => {
          const start = addDays(today, i - ((span === 'week' ? 7 : 30) - 1));
          return { start, end: addDays(start, 1) };
        });
    return slots.map((sl, key) => {
      const inside = this.between(sl.start, sl.end);
      if (!inside.length) return { key, start: sl.start, peak: 0, at: 0, avg: 0, jam: 0, w: 0, n: 0, has: false };
      const top = inside.reduce((m, b) => (b.peak > m.peak ? b : m));
      const n = inside.reduce((a, b) => a + b.n, 0);
      return {
        key, start: sl.start, peak: top.peak, at: top.at, has: true, c: top.c, n,
        avg: n ? inside.reduce((a, b) => a + b.sum, 0) / n : 0,
        jam: inside.reduce((a, b) => a + b.jam, 0),
        w: inside.reduce((a, b) => a + (b.w ?? 0), 0),
      };
    });
  }

  /** I picchi più alti nel periodo, ognuno con il suo momento: oggi al massimo uno per ora, nella settimana e nel
   *  mese al massimo uno per giorno, nell'anno al massimo uno per mese (così si vedono giorni e mesi diversi). */
  top(span: PeakSpan, now: number, n = 3): HourBucket[] {
    const from = span === 'day' ? startOfDay(now)
      : span === 'year' ? addMonths(startOfMonth(now), -11)
        : addDays(startOfDay(now), span === 'week' ? -6 : -29);
    const sorted = this.between(from, Infinity).filter((b) => b.n > 0 && b.peak > 0).sort((a, b) => b.peak - a.peak || b.at - a.at);
    if (span === 'day') return sorted.slice(0, n);
    const seen = new Set<number>();
    const out: HourBucket[] = [];
    for (const b of sorted) {
      const k = span === 'year' ? startOfMonth(b.at) : startOfDay(b.at);
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(b);
      if (out.length === n) break;
    }
    return out;
  }

  /** Lavoro medio per giorno della settimana (0 = domenica) nel periodo, contando solo i giorni con misure; e quanti
   *  giorni misurati. Per «in quali giorni si lavora di più». */
  weekdays(span: PeakSpan, now: number): { avg: number[]; days: number[] } {
    const from = span === 'year' ? addMonths(startOfMonth(now), -11) : addDays(startOfDay(now), span === 'month' ? -29 : span === 'week' ? -6 : 0);
    const perDay = new Map<number, number>();
    for (const b of this.between(from, Infinity)) {
      if (!b.n) continue;
      const d = startOfDay(b.h);
      perDay.set(d, (perDay.get(d) ?? 0) + (b.w ?? 0));
    }
    const sum = Array(7).fill(0);
    const days = Array(7).fill(0);
    for (const [d, w] of perDay) { const k = new Date(d).getDay(); sum[k] += w; days[k] += 1; }
    return { avg: sum.map((s, i) => (days[i] ? s / days[i] : 0)), days };
  }
}

/** Grafico dei picchi (8ª prova, 4/12): fin dove arriva la scala. Il picco più alto con un po' di spazio sopra, tra il
 *  10% e il 150%; se il picco è vicino alla linea rossa (100%) la scala la comprende. Senza dati: 150%. */
export function chartTop(peaks: readonly number[]): number {
  const max = Math.max(0, ...peaks);
  if (max <= 0) return NET_TOP;
  const want = max >= 0.8 ? Math.max(max * 1.3, 1.15) : max * 1.3;
  return Math.min(NET_TOP, Math.max(0.1, want));
}
