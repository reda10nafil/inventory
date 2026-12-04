// Motore della prova di velocità 13 (4/12/2026 notte), separato dalla schermata e dal motore della rete: riceve un
// «collegamento» (`SpeedLink`) che sa fare tre cose — pingare il modem, mandare un pacchetto piccolo a un collega e far
// scorrere un flusso di pezzi in arrivo o in partenza — e ne tira fuori le fasi, i pacchetti e i campioni di
// `speedReport.ts`. Il collegamento vero sta in `src/services/sync/speedLink.ts`; nei test e con i dati simulati se ne
// passa uno finto. La schermata riceve un aggiornamento al massimo ogni `UPDATE_MS` (non a ogni pacchetto).
//
// Nel negozio: modem (10 pacchetti, oppure 10 al collega se il modem non si può pingare), poi 3 s di pezzi da 45 KB in
// arrivo e 3 s in partenza con 6 in viaggio insieme, e intanto un pacchetto piccolo ogni 150 ms (la risposta sotto
// carico). Da fuori: 12 pacchetti piccoli, poi al massimo 3 pezzi da circa 19 KB (busta chiusa) per verso e 6 pacchetti piccoli per verso:
// circa 120 KB per collega, solo dopo la conferma.
import { summarize, type FlowSample, type MetricKey, type Packet, type Phase, type SpeedRun, type SpeedView } from './speedReport';

export interface SpeedLink {
  /** `count` ping al modem; null se non si può (web, app di prima, niente Wi-Fi) */
  modem(count: number): Promise<{ host: string; rtt: (number | null)[] } | null>;
  /** un pacchetto piccolo al collega: ms fino alla risposta, o null */
  probe(): Promise<number | null>;
  /** pezzi da `size` caratteri per `ms` ms; `onSample` a ogni pezzo tornato (ms dall'inizio del flusso, byte) */
  flow(dir: 'up' | 'down', o: { ms: number; size: number; inflight: number; max?: number; onSample: (s: { at: number; bytes: number }) => void }): Promise<{ lost: number; unsupported: boolean }>;
}

export interface SpeedPlan {
  ping: { count: number; label: string; short: string };
  flow: { ms: number; size: number; inflight: number; max?: number };
  /** pacchetti piccoli durante ogni flusso: intervallo e quanti al massimo */
  load: { every: number; max: number };
}

export const SPEED_PLANS: Record<SpeedView, SpeedPlan> = {
  shop: { ping: { count: 10, label: 'Ping al modem…', short: 'Ping' }, flow: { ms: 3_000, size: 45_000, inflight: 6 }, load: { every: 150, max: 20 } },
  away: { ping: { count: 12, label: 'Ping attraverso il cloud…', short: 'Ping' }, flow: { ms: 1_500, size: 14_000, inflight: 1, max: 3 }, load: { every: 250, max: 6 } },
};

/** Byte che la prova da fuori usa per un collega (buste chiuse, circa 4/3 del testo): per il testo della conferma. */
export const AWAY_BYTES = (() => {
  const p = SPEED_PLANS.away;
  const small = 200;
  return Math.round((p.flow.size * 4 / 3) * (p.flow.max ?? 0) * 2 + small * (p.ping.count + p.load.max * 2) * 2);
})();

export const UPDATE_MS = 120;

export interface SpeedProgress { run: SpeedRun; t: number; phase: number; label: string }

const now = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/**
 * La prova intera. `peer`/`peerName`: il collega con cui si misura in arrivo e in partenza (null: nel negozio si fa
 * solo il modem). `names`: le parole delle fasi («In arrivo dal dispositivo di Anna…»).
 */
export async function runSpeed(o: {
  view: SpeedView; link: SpeedLink; peer: string | null; peerName: string | null; when?: number;
  onUpdate?: (p: SpeedProgress) => void; cancelled?: () => boolean;
}): Promise<SpeedRun> {
  const plan = SPEED_PLANS[o.view];
  const t0 = now();
  const at = () => now() - t0;
  // «dispositivo di Anna» → «il dispositivo di Anna», per dire «dal dispositivo» e «verso il dispositivo»
  const who = o.peerName ? (/^(dispositivo|PC) /.test(o.peerName) ? `il ${o.peerName}` : o.peerName) : 'il collega';
  const phases: Phase[] = [
    { key: o.view === 'shop' ? 'modem' : 'ping', label: plan.ping.label, short: plan.ping.short, a: 0, b: 0 },
    { key: 'down', label: `Download: ${who.startsWith('il ') ? `dal ${who.slice(3)}` : `da ${who}`} a te…`, short: 'Download', a: 0, b: 0 },
    { key: 'up', label: `Upload: da te verso ${who}…`, short: 'Upload', a: 0, b: 0 },
  ];
  const packets: Packet[] = [];
  const samples: FlowSample[] = [];
  const run: SpeedRun = { view: o.view, when: o.when ?? Date.now(), phases, samples, packets, peer: o.peer, peerName: o.peerName, modem: null, m: empty() };
  let phase = 0;
  let last = -Infinity;
  const update = (force = false) => {
    if (!o.onUpdate) return;
    const t = at();
    if (!force && t - last < UPDATE_MS) return;
    last = t;
    run.m = summarize(phases, packets, samples);
    o.onUpdate({ run, t, phase, label: phases[phase]?.label ?? '' });
  };
  const stop = () => !!o.cancelled?.();

  // 1. a rete ferma: il modem nel negozio (o il collega se il modem non si può pingare), il collega da fuori
  phases[0].a = at();
  update(true);
  const gw = o.view === 'shop' ? await o.link.modem(plan.ping.count) : null;
  if (gw) {
    run.modem = gw.host;
    const span = Math.max(1, at() - phases[0].a);
    gw.rtt.forEach((rtt, i) => packets.push({ i: packets.length, at: phases[0].a + ((i + 0.5) * span) / gw.rtt.length, phase: 0, rtt }));
  } else if (o.peer) {
    if (o.view === 'shop') phases[0] = { ...phases[0], label: `Ping ${who.startsWith('il ') ? `al ${who.slice(3)}` : `a ${who}`}…` };
    for (let i = 0; i < plan.ping.count && !stop(); i++) {
      const sent = at();
      const rtt = await o.link.probe();
      packets.push({ i: packets.length, at: sent, phase: 0, rtt });
      update();
    }
  }
  phases[0].b = at();

  // 2-3. in arrivo e in partenza, con i pacchetti piccoli intanto
  for (const [k, dir] of [[1, 'down'], [2, 'up']] as const) {
    phase = k;
    phases[k].a = at();
    update(true);
    if (o.peer && !stop()) {
      let flowing = true;
      const loads = (async () => {
        for (let n = 0; n < plan.load.max && flowing && !stop(); n++) {
          await wait(plan.load.every);
          if (!flowing) break;
          const sent = at();
          const rtt = await o.link.probe();
          packets.push({ i: packets.length, at: sent, phase: k, rtt });
          update();
        }
      })();
      const start = at();
      const r = await o.link.flow(dir, { ...plan.flow, onSample: (s) => { samples.push({ at: start + s.at, bytes: s.bytes, dn: dir === 'down' }); update(); } });
      flowing = false;
      await loads;
      if (r.unsupported) phases[k] = { ...phases[k], label: `${cap(who)} ha l'app di prima: ${dir === 'down' ? 'il download' : "l'upload"} non si misura` };
    }
    phases[k].b = at();
  }
  packets.sort((a, b) => a.at - b.at).forEach((p, i) => { p.i = i; });
  samples.sort((a, b) => a.at - b.at);
  run.m = summarize(phases, packets, samples);
  phase = 3;
  o.onUpdate?.({ run, t: at(), phase, label: '' });
  return run;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const empty = (): Record<MetricKey, number | null> => ({ down: null, up: null, rtt: null, load: null, jit: null, lost: null });
