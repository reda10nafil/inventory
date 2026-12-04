// Dati simulati per la schermata «Rete del team» (4/12/2026): servono a provarla sul computer, dove non c'è un team.
// Si accendono solo nella versione di sviluppo (`__DEV__`). Un giro di 48 s: traffico leggero, medio, collo di
// bottiglia con il freno delle foto acceso, poi di nuovo leggero. Funzione pura: il tempo arriva da fuori.
import type { NetView } from '../../services/sync/hub';
import type { LoadDetail, Traffic } from '../../../utils/sync/metrics';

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

export function demoPeaks(add: (at: number, load: number, jam: boolean, seconds: number, detail?: LoadDetail, work?: number) => void, now: number): void {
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
    add(at, load * season, load * season >= 1, step / 1000, demoDetail(load * season, Math.floor(at / step)), Math.round(load * season * 40 * (step / 60_000)));
  }
}
