// Dati simulati per la schermata «Rete del team» (4/12/2026): servono a provarla sul computer, dove non c'è un team.
// Si accendono solo nella versione di sviluppo (`__DEV__`). Un giro di 48 s: traffico leggero, medio, collo di
// bottiglia con il freno delle foto acceso, poi di nuovo leggero. Funzione pura: il tempo arriva da fuori.
import type { NetView } from '../../services/sync/hub';
import type { LoadDetail, Traffic } from '../../../utils/sync/metrics';
import { NetTraffic, type KindBytes, type NetKind } from '../../../utils/sync/netTraffic';
import type { SpeedLink } from '../../../utils/sync/speedRun';

export const DEMO_NAMES: Record<string, string> = { 'demo-a': 'Marco', 'demo-b': 'Sara', 'demo-c': 'Luca', 'demo-d': 'Giulia' };
export const DEMO_CYCLE_S = 48;

/** Un'onda tra 0 e 1, sempre uguale per lo stesso secondo. */
const wave = (s: number, k: number) => 0.5 + 0.5 * Math.sin(s * k);

export function demoView(now: number): NetView {
  const s = Math.floor(now / 1000);
  const t = s % DEMO_CYCLE_S;
  // livello del giro: 0 leggero, 1 medio, 2 collo di bottiglia
  const level = t < 14 ? 0.1 + 0.12 * wave(s, 1.3)
    : t < 28 ? 0.4 + 0.35 * wave(s, 0.9)
    : t < 40 ? 1.15 + 0.2 * wave(s, 1.7)
    : Math.max(0.08, 1.1 - (t - 40) * 0.13);
  const urgent = Math.round(level * 200);
  const jam = level >= 1;
  const queues = [
    Math.round(urgent * 0.05),
    0,
    Math.round(urgent * 0.55),
    Math.round(urgent * 0.25),
    Math.round(urgent * 0.15),
    // con il freno acceso il motore non chiede le foto: la loro corsia resta quasi vuota
    jam ? 2 : Math.round(level * 30),
  ];
  const oldest = Math.round(level * 900 * (0.8 + 0.2 * wave(s, 2.1)));
  const ago = (ms: number) => now - ms;
  return {
    peers: [
      { id: 'demo-a', route: 'lan', bridge: null, rttLan: 26 + Math.round(6 * wave(s, 0.7)), rttNet: 240, lastHeard: ago(800), lastData: ago(4_000),
        stats: { q: [0, 0, 3, 1, 0, 2], w: 40, o: 18, i: 22, rt: [], at: ago(10_000) } },
      { id: 'demo-b', route: 'net', bridge: null, rttLan: null, rttNet: 940 + Math.round(120 * wave(s, 0.5)), lastHeard: ago(2_000), lastData: ago(30_000), stats: null },
      { id: 'demo-d', route: null, bridge: 'demo-a', rttLan: null, rttNet: 410, lastHeard: ago(3_000), lastData: ago(120_000), stats: null },
      { id: 'demo-c', route: null, bridge: null, rttLan: null, rttNet: null, lastHeard: ago(95_000), lastData: ago(600_000), stats: null },
    ],
    queues,
    oldest,
    netQueue: [0, 0, 0, 0, 0, 0],
    netRate: 20,
    planRate: 100,
    netHeld: false,
    photosWaiting: jam ? 12 : 0,
    saturated: jam,
    reason: jam ? `${urgent} pacchetti in coda` : '',
  };
}

/** Uno storico di 30 giorni finto per la scheda «Picchi»: più carico a metà mattina e a metà pomeriggio, il sabato
 *  il picco più alto. Un campione ogni 10 minuti. */
/** Cosa passa sulla rete nei dati simulati, in proporzione al carico. */
export function demoTraffic(load: number, s: number): Partial<Record<Traffic, number>> {
  return {
    products: Math.round(load * 60 * (0.6 + 0.4 * wave(s, 0.8))),
    timeline: Math.round(load * 40 * (0.6 + 0.4 * wave(s, 1.1))),
    photos: Math.round(load * 25 * wave(s, 0.6)),
    chat: Math.round(load * 12 * wave(s, 1.9)),
    control: 2,
  };
}

/** Le cause di un momento dei dati simulati, dal carico. */
export function demoDetail(load: number, s: number): LoadDetail {
  const urgent = Math.round(load * 200);
  const jam = load >= 1;
  return {
    q: [Math.round(urgent * 0.05), 0, Math.round(urgent * 0.55), Math.round(urgent * 0.25), Math.round(urgent * 0.15), jam ? 2 : Math.round(load * 30)],
    w: Math.round(load * 850), sat: jam, r: jam ? `${urgent} pacchetti in coda` : '', f: jam ? 12 : 0, k: demoTraffic(load, s),
  };
}

export function demoPeaks(add: (at: number, load: number, jam: boolean, seconds: number, detail?: LoadDetail, work?: number, bytes?: { bytes: number; peak: number; k: KindBytes }) => void, now: number): void {
  // 8ª prova (4/12): un anno intero, così si vede anche la vista «Anno»; prima del mese un campione all'ora
  for (let at = now - 365 * 86_400_000, step = 60 * 60_000; at <= now; at += step) {
    step = at < now - 30 * 86_400_000 ? 60 * 60_000 : 10 * 60_000;
    const d = new Date(at);
    const h = d.getHours() + d.getMinutes() / 60;
    if (h < 8 || h > 20) continue; // negozio chiuso
    const busyHours = Math.exp(-((h - 10.5) ** 2) / 1.5) * 0.9 + Math.exp(-((h - 16.5) ** 2) / 2) * 0.7;
    const day = d.getDay() === 6 ? 1.5 : d.getDay() === 0 ? 0.3 : 1;
    const load = Math.max(0.02, (0.08 + busyHours) * day * (0.85 + 0.3 * wave(Math.floor(at / step), 2.3)));
    // stagione: più lavoro a dicembre e a settembre, meno ad agosto
    const season = [0.9, 0.8, 0.9, 1, 1, 0.9, 0.8, 0.5, 1.2, 1, 1.1, 1.4][d.getMonth()];
    const l = load * season;
    const bps = demoBps(l);
    add(at, l, l >= 1, step / 1000, demoDetail(l, Math.floor(at / step)), Math.round(l * 40 * (step / 60_000)),
      { bytes: bps * (step / 1000), peak: bps * 3, k: demoKinds(bps * (step / 1000), Math.floor(at / step)) });
  }
}

/** Byte al secondo per un carico simulato: da qualche KB/s a rete ferma fino a 6-8 MB/s al collo di bottiglia. */
export const demoBps = (load: number): number => Math.round(2_000 * Math.pow(10, Math.min(1.3, load) * 2.8));

/** Come si dividono i byte tra i tipi: soprattutto foto e video, poi modifiche e chat. */
export function demoKinds(total: number, s: number): KindBytes {
  const v = wave(s, 0.37) > 0.6 ? 0.45 : 0.05;
  const f = 0.3 + 0.2 * wave(s, 0.71);
  const m = 0.12 + 0.08 * wave(s, 1.3);
  const c = 0.04 + 0.03 * wave(s, 2.1);
  const sum = v + f + m + c + 0.02;
  return { video: (total * v) / sum, foto: (total * f) / sum, mod: (total * m) / sum, chat: (total * c) / sum, ctrl: (total * 0.02) / sum };
}

const DEMO_PEERS = ['demo-a', 'demo-b', 'demo-c'];

/** Un secondo simulato di traffico: i byte per tipo e, ogni tanto, una foto o un video che parte o arriva. */
export function demoNetSecond(net: NetTraffic, s: number, load: number): void {
  const k = demoKinds(demoBps(load), s);
  for (const kind of ['video', 'foto', 'mod', 'chat', 'ctrl'] as NetKind[]) {
    const n = Math.round(k[kind]);
    if (n > 0) net.bytes(kind, s % 2 ? 'in' : 'out', n);
  }
  const peer = DEMO_PEERS[s % DEMO_PEERS.length];
  if (s % 4 === 0) net.packet('mod', 'out', peer, 'lan', 420 + (s % 5) * 300, 1 + (s % 3));
  if (s % 7 === 0) net.packet('chat', 'in', peer, 'lan', 380);
  const big = s % 24;
  const who = DEMO_PEERS[Math.floor(s / 24) % DEMO_PEERS.length];
  const key = `demo-${Math.floor(s / 24)}`;
  const kind: NetKind = Math.floor(s / 24) % 3 === 0 ? 'video' : 'foto';
  const total = kind === 'video' ? 38_000_000 : 2_400_000;
  if (big === 0) net.begin(key, { kind, dir: Math.floor(s / 24) % 2 ? 'in' : 'out', peer: who, via: 'lan', total });
  else if (big < 14) net.progress(key, Math.round(total / 13));
  else if (big === 14) net.finish(key);
}

/** Traffico simulato già pieno: l'ultima ora secondo per secondo, i due giorni prima minuto per minuto. */
export function demoNet(now: number): NetTraffic {
  let clock = now - 2 * 86_400_000;
  let live = false;
  const net = new NetTraffic(() => (live ? Date.now() : clock));
  const start = Math.floor(now / 1000);
  // prima dell'ultima ora: un secondo ogni 5 (il picco del minuto resta realistico, la media è più bassa)
  for (; clock < now - 3_600_000; clock += 5_000) {
    const s = Math.floor(clock / 1000);
    const h = new Date(clock).getHours();
    const k = demoKinds(demoBps(h < 8 || h > 20 ? 0.03 : demoLoad(s) * 0.7), s);
    for (const kind of ['video', 'foto', 'mod', 'chat', 'ctrl'] as NetKind[]) if (k[kind] > 0) net.bytes(kind, 'out', Math.round(k[kind]));
  }
  for (let s = start - 3_600; s <= start; s += 1) { clock = s * 1000; demoNetSecond(net, s, demoLoad(s)); }
  live = true;
  return net;
}

/** Il carico simulato di un secondo: lo stesso giro di 48 s della schermata. */
export const demoLoad = (s: number): number => {
  const p = ((s % DEMO_CYCLE_S) + DEMO_CYCLE_S) % DEMO_CYCLE_S;
  const base = p < 14 ? 0.25 : p < 26 ? 0.7 : p < 38 ? 1.15 : 0.3;
  return Math.max(0.02, base * (0.85 + 0.3 * wave(s, 1.7)));
};

/** Prova di velocità simulata (13): nel negozio circa 14 Mbit/s in arrivo e 11 in partenza, da fuori 2,4 e 1,6. */
export function demoSpeedLink(view: 'shop' | 'away'): SpeedLink {
  let i = 0;
  const jitter = () => { i += 1; return wave(i, 1.9); };
  const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
  return {
    modem: async (n) => { await sleep(1_400); return view === 'shop' ? { host: '192.168.1.1', rtt: Array.from({ length: n }, (_, k) => (k === 6 ? null : 3.1 + jitter() * 1.6)) } : null; },
    probe: async () => { const ms = view === 'shop' ? 7 + jitter() * 16 : 170 + jitter() * 60; await sleep(ms); return i % 29 === 0 ? null : ms; },
    flow: async (dir, o) => {
      const mbps = view === 'shop' ? (dir === 'down' ? 14.2 : 11.4) : dir === 'down' ? 2.4 : 1.6;
      const bytes = Math.ceil(((o.size + 200) * 4) / 3);
      const t0 = Date.now();
      let n = 0;
      while (Date.now() - t0 < o.ms && n < (o.max ?? Infinity)) {
        const ramp = Math.min(1, (Date.now() - t0) / 500);
        const v = mbps * (0.3 + 0.7 * ramp) * (0.86 + 0.28 * jitter());
        await sleep(((bytes * 8) / (v * 1e6)) * 1000);
        n += 1;
        o.onSample({ at: Date.now() - t0, bytes });
      }
      return { lost: 0, unsupported: false };
    },
  };
}
