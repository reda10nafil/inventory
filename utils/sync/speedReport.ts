// Prova di velocità 13 «tachimetro» (scelta dall'utente il 4/12/2026 in Claude Design): i conti, senza schermata.
// Funzioni pure: le misure arrivano da fuori (motore della rete, modulo nativo `sf-wifi`).
//
// Due prove:
// - «Nel negozio»: il modem (10 pacchetti piccoli), poi 3 s di pezzi da 45 KB in arrivo da un collega sul Wi-Fi e 3 s in
//   partenza verso di lui; intanto un pacchetto piccolo ogni 75 ms misura la risposta «sotto carico». Non usa internet.
// - «Da fuori»: la strada del collega che lavora da casa verso il negozio, attraverso il cloud: 12 pacchetti piccoli,
//   poi al massimo 3 pacchetti da 20 KB in arrivo e 3 in partenza (circa 120 KB per collega), solo dopo una conferma.
// Le soglie dei colori sono quelle approvate sulla tavola 13.
import type { WireLink } from './wire';

// ── il collegamento Wi-Fi di un dispositivo ──

export interface WifiLink {
  /** standard di Android: 1 vecchi, 4 Wi-Fi 4 (n), 5 Wi-Fi 5 (ac), 6 Wi-Fi 6 (ax), 8 Wi-Fi 7 (be) */
  std: number | null;
  /** Mbit/s del collegamento adesso, in partenza e in arrivo */
  link: number | null;
  tx: number | null;
  rx: number | null;
  /** il massimo che il collegamento con questo modem permette */
  maxTx: number | null;
  maxRx: number | null;
  /** MHz */
  freq: number | null;
  rssi: number | null;
  /** segnale 0-100 */
  signal: number | null;
  /** standard che il dispositivo sa fare */
  can: number[];
  g5: boolean;
  g6: boolean;
}

const STD: Record<number, string> = { 1: 'Wi-Fi vecchio', 4: 'Wi-Fi 4', 5: 'Wi-Fi 5', 6: 'Wi-Fi 6', 7: 'Wi-Fi 60 GHz', 8: 'Wi-Fi 7' };
export const stdName = (s: number | null | undefined): string | null => (s && s > 0 ? STD[s] ?? null : null);
/** sigla tecnica dello standard */
export const stdCode = (s: number | null | undefined): string | null => (s === 4 ? '802.11n' : s === 5 ? '802.11ac' : s === 6 ? '802.11ax' : s === 8 ? '802.11be' : null);
export type Band = '2,4 GHz' | '5 GHz' | '6 GHz';
export const bandOfFreq = (mhz: number | null | undefined): Band | null => (!mhz || mhz <= 0 ? null : mhz >= 5925 ? '6 GHz' : mhz >= 4900 ? '5 GHz' : '2,4 GHz');
/** Il massimo che un dispositivo con quello standard arriva a fare di solito (2 antenne, canale più largo comune). */
export const STD_TYPICAL_MAX: Record<number, number> = { 4: 300, 5: 866, 6: 1201, 8: 2882 };

const best = (l: WifiLink): number | null => {
  const v = [l.maxRx, l.maxTx, l.rx, l.tx, l.link].filter((x): x is number => x !== null && x > 0);
  return v.length ? Math.max(...v) : null;
};
export const linkNow = (l: WifiLink): number | null => l.rx ?? l.link ?? l.tx ?? null;

/** Il collegamento in forma corta per i colleghi (`PeerStats.wl`). */
export function wireLinkOf(l: WifiLink | null): WireLink | undefined {
  if (!l) return undefined;
  const can = l.can.length ? Math.max(...l.can) : -1;
  return [l.std ?? -1, linkNow(l) ?? -1, best(l) ?? -1, l.freq ?? -1, l.signal ?? -1, can];
}

/** Il collegamento di un collega, da `PeerStats.wl`. */
export function linkOfWire(w: WireLink | undefined): WifiLink | null {
  if (!w) return null;
  const v = (x: number) => (x >= 0 ? x : null);
  return { std: v(w[0]), link: v(w[1]), rx: null, tx: null, maxRx: v(w[2]), maxTx: null, freq: v(w[3]), rssi: null, signal: v(w[4]), can: w[5] >= 0 ? [w[5]] : [], g5: w[5] >= 5, g6: w[5] >= 8 };
}

export interface Device { id: string; name: string; me: boolean; link: WifiLink }

/** La potenza del modem: lo standard e il massimo più alti visti da un dispositivo del team, per banda. Android dà il
 *  collegamento di ogni dispositivo, non il modem: il modem fa almeno quello che il migliore ha visto. */
export function modemPower(devs: readonly Device[]): { std: number | null; band: Band | null; max: number | null; maxBy: string | null; byBand: Partial<Record<Band, number>> } {
  let top: { v: number; d: Device } | null = null;
  let std: number | null = null;
  const byBand: Partial<Record<Band, number>> = {};
  for (const d of devs) {
    const b = bandOfFreq(d.link.freq);
    const v = best(d.link);
    if (d.link.std && d.link.std !== 7) std = Math.max(std ?? 0, d.link.std);
    if (!v) continue;
    if (b) byBand[b] = Math.max(byBand[b] ?? 0, v);
    if (!top || v > top.v) top = { v, d };
  }
  return { std, band: top ? bandOfFreq(top.d.link.freq) : null, max: top?.v ?? null, maxBy: top?.d.id ?? null, byBand };
}

/** Quanto potrebbe andare un dispositivo sui 5 GHz (stima): quello che sa fare, ma non più del modem visto sui 5 GHz. */
export function fiveGhzGuess(d: Device, modem: ReturnType<typeof modemPower>): number | null {
  const can = d.link.can.length ? Math.max(...d.link.can) : d.link.std;
  if (!can || can < 5) return null;
  const typical = STD_TYPICAL_MAX[can] ?? null;
  const cap = modem.byBand['5 GHz'];
  return typical === null ? null : cap ? Math.min(typical, cap) : typical;
}

// ── i sei numeri della prova ──

export type SpeedView = 'shop' | 'away';
export type MetricKey = 'down' | 'up' | 'rtt' | 'load' | 'jit' | 'lost';
export const METRIC_KEYS: readonly MetricKey[] = ['down', 'up', 'rtt', 'load', 'jit', 'lost'];
/** [verde fino a, giallo fino a, massimo della scala, più alto è meglio] */
type Th = [number, number, number, boolean];
export const METRICS: Record<MetricKey, { name: string; unit: string; th: Record<SpeedView, Th>; what: string; from: Record<SpeedView, string> }> = {
  down: { name: 'Download', unit: 'Mbit/s', th: { shop: [10, 3, 30, true], away: [2, 0.5, 6, true] }, what: 'Quanti dati riceve il tuo dispositivo al secondo, da un collega verso di te.', from: { shop: '3 secondi di pezzi da 45 KB mandati da un collega sulla rete locale, come una foto vera', away: 'pezzi da 20 KB mandati da un collega attraverso il cloud' } },
  up: { name: 'Upload', unit: 'Mbit/s', th: { shop: [10, 3, 30, true], away: [1, 0.3, 4, true] }, what: 'Quanti dati manda il tuo dispositivo al secondo, da te verso un collega.', from: { shop: '3 secondi di pezzi da 45 KB mandati a un collega sulla rete locale', away: 'pezzi da 20 KB mandati a un collega attraverso il cloud' } },
  rtt: { name: 'Ping', unit: 'ms', th: { shop: [20, 80, 150, false], away: [300, 800, 1000, false] }, what: 'Il tempo di andata e ritorno di un pacchetto piccolo, a rete ferma. Più è basso, prima arriva una modifica.', from: { shop: '10 pacchetti verso il modem: il valore di mezzo', away: '12 pacchetti che il dispositivo manda a sé stesso attraverso il cloud: il valore di mezzo' } },
  load: { name: 'Ping sotto carico', unit: 'ms', th: { shop: [30, 100, 150, false], away: [400, 900, 1000, false] }, what: 'Il ping mentre passano download e upload. Se sale molto, il modem mette tutto in coda e anche le modifiche aspettano.', from: { shop: 'i pacchetti piccoli mandati durante download e upload', away: 'i pacchetti piccoli mandati durante download e upload' } },
  jit: { name: 'Jitter', unit: 'ms', th: { shop: [5, 20, 40, false], away: [30, 80, 120, false] }, what: 'Quanto cambia il ping da un pacchetto all’altro. Un jitter basso vuol dire una rete regolare.', from: { shop: 'la differenza media tra due pacchetti di fila, a rete ferma', away: 'la differenza media tra due pacchetti di fila' } },
  lost: { name: 'Pacchetti persi', unit: '%', th: { shop: [1, 3, 6, false], away: [1, 3, 6, false] }, what: 'Pacchetti partiti e mai tornati. L’app li rimanda da sola, ma ogni perdita costa tempo.', from: { shop: 'tutti i pacchetti della prova', away: 'tutti i pacchetti della prova' } },
};

export type Judge = 'good' | 'mid' | 'bad';
export function judge(k: MetricKey, view: SpeedView, v: number): Judge {
  const [g, m, , hi] = METRICS[k].th[view];
  return hi ? (v >= g ? 'good' : v >= m ? 'mid' : 'bad') : (v <= g ? 'good' : v <= m ? 'mid' : 'bad');
}

const nf = (x: number, d: number) => x.toFixed(d).replace('.', ',');
/** «1.201», «14», «2,4» */
export const mbText = (x: number): string => (x >= 100 ? String(Math.round(x)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') : x >= 10 ? nf(x, 0) : nf(x, 1));
export const msText = (x: number): string => (x >= 100 ? String(Math.round(x)) : nf(x, 1));
export const metricText = (k: MetricKey, v: number): string => (k === 'lost' ? nf(v, 1) : k === 'down' || k === 'up' ? mbText(v) : msText(v));

/** Confronto con la prova di prima: «+1,4 da prima», «come prima»; `better` null se uguale. */
export function delta(k: MetricKey, view: SpeedView, v: number, prev: number | null | undefined): { text: string; better: boolean | null } {
  if (prev === null || prev === undefined) return { text: 'prima prova', better: null };
  const d = v - prev;
  if (Math.abs(d) < (k === 'lost' ? 0.05 : 0.05 * Math.max(1, Math.abs(prev)))) return { text: 'come prima', better: null };
  const hi = METRICS[k].th[view][3];
  return { text: `${d > 0 ? '+' : '−'}${metricText(k, Math.abs(d))} da prima`, better: hi ? d > 0 : d < 0 };
}

// ── la prova ──

export interface Phase { key: 'modem' | 'ping' | 'down' | 'up'; label: string; short: string; a: number; b: number; /** fase non fatta (nessun collega, collega che non risponde) */ skipped?: boolean }
export interface Packet { i: number; at: number; phase: number; rtt: number | null }
export interface FlowSample { at: number; bytes: number; dn: boolean }

export interface SpeedRun {
  view: SpeedView;
  /** quando (ora del telefono) */
  when: number;
  phases: Phase[];
  samples: FlowSample[];
  packets: Packet[];
  /** con chi (id del collega) e il suo nome detto in quel momento */
  peer: string | null;
  peerName: string | null;
  /** il modem ha risposto (nel negozio) */
  modem: string | null;
  m: Record<MetricKey, number | null>;
  /** perché un numero manca, in parole (5/12): «nessun collega collegato adesso…» */
  why?: Partial<Record<MetricKey, string>>;
  /** il collega non ha risposto ai primi pacchetti: la prova si è fermata lì */
  dead?: boolean;
  /** la fase a rete ferma è il dispositivo che scrive a sé stesso attraverso il cloud (5/12), non un collega */
  cloud?: boolean;
  /** senza colleghi da remoto: Mbit/s di andata e ritorno col cloud (una velocità sola, non download e upload) */
  echoMbps?: number | null;
}

const median = (v: readonly number[]): number | null => {
  if (!v.length) return null;
  const s = [...v].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};

/** Mbit/s di un flusso: byte passati diviso il tempo dal primo pacchetto partito all'ultimo tornato. */
export function flowMbps(samples: readonly FlowSample[], dn: boolean, from: number): number | null {
  const s = samples.filter((x) => x.dn === dn);
  if (!s.length) return null;
  const end = s[s.length - 1].at;
  const bytes = s.reduce((a, x) => a + x.bytes, 0);
  const secs = Math.max(0.05, (end - from) / 1000);
  return Math.round(((bytes * 8) / secs / 1e6) * 10) / 10;
}

/** I sei numeri da pacchetti e campioni. `phases[0]` è a rete ferma (modem o risposta), 1 in arrivo, 2 in partenza. */
export function summarize(phases: readonly Phase[], packets: readonly Packet[], samples: readonly FlowSample[]): Record<MetricKey, number | null> {
  const idle = packets.filter((p) => p.phase === 0 && p.rtt !== null).map((p) => p.rtt as number);
  const load = packets.filter((p) => p.phase > 0 && p.rtt !== null).map((p) => p.rtt as number);
  let jit: number | null = null;
  if (idle.length > 1) { let s = 0; for (let i = 1; i < idle.length; i++) s += Math.abs(idle[i] - idle[i - 1]); jit = Math.round((s / (idle.length - 1)) * 10) / 10; }
  const lost = packets.length ? Math.round((packets.filter((p) => p.rtt === null).length / packets.length) * 1000) / 10 : null;
  const r = (x: number | null) => (x === null ? null : Math.round(x * 10) / 10);
  return {
    down: phases[1] ? flowMbps(samples, true, phases[1].a) : null,
    up: phases[2] ? flowMbps(samples, false, phases[2].a) : null,
    rtt: r(median(idle)), load: r(median(load)), jit, lost,
  };
}

/** Mbit/s nel tempo per il grafico «secondo per secondo»: finestra mobile di `win` ms, un punto ogni `step` ms. */
export function speedSeries(samples: readonly FlowSample[], from: number, to: number, step = 100, win = 500): { at: number; dn: boolean; v: number }[] {
  const out: { at: number; dn: boolean; v: number }[] = [];
  for (const dn of [true, false]) {
    const s = samples.filter((x) => x.dn === dn);
    if (!s.length) continue;
    const a = s[0].at;
    const b = Math.min(to, s[s.length - 1].at);
    for (let t = Math.max(from, a); t <= b; t += step) {
      const inside = s.filter((x) => x.at > t - win && x.at <= t).reduce((m, x) => m + x.bytes, 0);
      const span = Math.min(win, Math.max(step, t - a + step));
      out.push({ at: t, dn, v: Math.round(((inside * 8) / (span / 1000) / 1e6) * 10) / 10 });
    }
  }
  return out.sort((x, y) => x.at - y.at);
}

/** Secondi per mandare `bytes` a una certa velocità (Mbit/s), o null. */
export const transferSecs = (bytes: number, mbps: number | null | undefined): number | null => (mbps && mbps > 0 ? (bytes * 8) / (mbps * 1e6) : null);

// ── storico delle prove (le ultime 8 per strada) ──

export interface PastRun { when: number; m: Record<MetricKey, number | null>; peerName: string | null; /** il ping è quello del cloud da solo (dal 5/12), non quello fino a un collega: i due non si confrontano */ cloud?: boolean }
/** Due prove si confrontano («da prima») solo se il loro ping misura la stessa cosa. */
export const sameKind = (a: { cloud?: boolean } | null | undefined, b: { cloud?: boolean } | null | undefined): boolean => !!a?.cloud === !!b?.cloud;
export const HISTORY_KEEP = 8;
export function pushHistory(list: readonly PastRun[], run: SpeedRun): PastRun[] {
  return [...list, { when: run.when, m: run.m, peerName: run.peerName, ...(run.cloud && { cloud: true }) }].slice(-HISTORY_KEEP);
}
export function parseHistory(v: unknown): PastRun[] {
  if (!Array.isArray(v)) return [];
  return v.filter((x) => x && typeof x.when === 'number' && x.m && typeof x.m === 'object').slice(-HISTORY_KEEP) as PastRun[];
}

// ── consigli ──

export interface Advice { key: string; tone: Judge; title: string; what: string; rows: [string, string][]; go: { kind: 'node' | 'guess'; id: string; text: string } }

const VIDEO = 7_000_000;
const secsText = (s: number | null) => (s === null ? '—' : s < 1 ? 'meno di 1 s' : `circa ${Math.round(s)} s`);

/** Consigli dalle misure vere: banda, segnale, modem, coda sotto carico, strada da fuori. Il primo è il più utile. */
export function advice(o: { shop: SpeedRun | null; away: SpeedRun | null; devices: readonly Device[] }): Advice[] {
  const out: Advice[] = [];
  const modem = modemPower(o.devices);
  const mine = o.devices.find((d) => d.me);
  for (const d of o.devices) {
    const band = bandOfFreq(d.link.freq);
    const guess = fiveGhzGuess(d, modem);
    const now = linkNow(d.link);
    if (band === '2,4 GHz' && guess && now && guess > now * 2) {
      const down = o.shop?.m.down ?? null;
      out.push({
        key: `band-${d.id}`, tone: 'mid', title: `Porta ${d.me ? 'il tuo dispositivo' : `il ${d.name}`} sui 5 GHz`,
        what: `È sui 2,4 GHz a ${mbText(now)} Mbit/s${modem.max ? `, il ${Math.round((now / modem.max) * 100)} % del modem` : ''}. Sui 5 GHz arriverebbe fino a circa ${mbText(guess)} Mbit/s (stima).`,
        rows: [['Collegato a', `${mbText(now)} Mbit/s, 2,4 GHz`], ...(modem.max ? [['Massimo visto col modem', `${mbText(modem.max)} Mbit/s${modem.band ? `, ${modem.band}` : ''}`] as [string, string]] : []),
          ['Il dispositivo sa fare', `${stdName(Math.max(...(d.link.can.length ? d.link.can : [d.link.std ?? 0]))) ?? '—'}`], ...(down ? [['Video da 7 MB, oggi', secsText(transferSecs(VIDEO, down))] as [string, string]] : [])],
        go: { kind: 'guess', id: d.id, text: 'Prova a vedere come cambia' },
      });
    }
    if (d.link.signal !== null && d.link.signal < 50) {
      out.push({
        key: `near-${d.id}`, tone: 'mid', title: `Avvicina ${d.me ? 'il tuo dispositivo' : `il ${d.name}`} al modem`,
        what: `Il segnale è al ${d.link.signal} %: il modem gli risponde più piano e i file con lui vanno più lenti.`,
        rows: [['Segnale', `${d.link.signal} %`], ...(mine && !d.me && mine.link.signal !== null ? [['Il tuo segnale', `${mine.link.signal} %`] as [string, string]] : [])],
        go: { kind: 'node', id: d.id, text: 'Mostralo sulla mappa' },
      });
    }
  }
  const s = o.shop?.m;
  if (s && s.rtt !== null && s.load !== null && s.load > Math.max(3 * s.rtt, METRICS.load.th.shop[0])) {
    out.push({
      key: 'queue', tone: judge('load', 'shop', s.load), title: 'Il modem mette in coda mentre passano i file',
      what: `Ping a rete ferma ${msText(s.rtt)} ms, mentre passano i dati ${msText(s.load)} ms. Le modifiche passano comunque davanti alle foto nell'app, ma il modem le fa aspettare.`,
      rows: [['Risposta a rete ferma', `${msText(s.rtt)} ms`], ['Sotto carico', `${msText(s.load)} ms`]],
      go: { kind: 'node', id: 'modem', text: 'Mostra il modem sulla mappa' },
    });
  }
  if (s && s.rtt !== null && judge('rtt', 'shop', s.rtt) === 'good' && !out.some((a) => a.key === 'queue')) {
    out.push({
      key: 'modem', tone: 'good', title: 'Il modem va bene, non serve cambiarlo',
      what: `Ping ${msText(s.rtt)} ms.${modem.std ? ` Il collegamento migliore visto è ${stdName(modem.std)}${modem.max ? ` a ${mbText(modem.max)} Mbit/s` : ''}.` : ''}`,
      rows: [['Risposta', `${msText(s.rtt)} ms (veloce sotto 20 ms)`], ...(modem.std ? [['Standard visto', `${stdName(modem.std)}${modem.band ? `, ${modem.band}` : ''}`] as [string, string]] : [])],
      go: { kind: 'node', id: 'modem', text: 'Mostra il modem sulla mappa' },
    });
  }
  const a = o.away?.m;
  if (a && a.rtt !== null) {
    const ok = judge('rtt', 'away', a.rtt) !== 'bad';
    out.push({
      key: 'away', tone: ok ? 'good' : 'bad', title: ok ? 'Il cloud va bene per modifiche e chat' : 'La strada dal cloud è lenta',
      what: `Una modifica arriva a chi è fuori in circa ${nf(a.rtt / 2000 + 0.05, 1)} secondi. Foto e video non passano dal cloud: aspettano la rete locale del negozio.`,
      rows: [['Ping dal cloud', `${msText(a.rtt)} ms (veloce sotto 300 ms)`], ['Download / upload', `${a.down !== null ? mbText(a.down) : '—'} / ${a.up !== null ? mbText(a.up) : '—'} Mbit/s`], ['Strada', 'internet, attraverso il cloud']],
      go: { kind: 'node', id: o.away?.peer ?? 'cloud', text: 'Mostra sulla mappa' },
    });
  }
  return out;
}
