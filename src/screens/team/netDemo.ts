// Dati simulati per la schermata «Rete del team» (4/12/2026): servono a provarla sul computer, dove non c'è un team.
// Si accendono solo nella versione di sviluppo (`__DEV__`). Un giro di 48 s: traffico leggero, medio, collo di
// bottiglia con il freno delle foto acceso, poi di nuovo leggero. Funzione pura: il tempo arriva da fuori.
import type { NetView } from '../../services/sync/hub';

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
    Math.round(40 + level * 180),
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
