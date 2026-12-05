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
import { flowMbps, summarize, type FlowSample, type MetricKey, type Packet, type Phase, type SpeedRun, type SpeedView } from './speedReport';

export interface SpeedLink {
  /** `count` ping al modem; null se non si può (web, app di prima, niente Wi-Fi) */
  modem(count: number): Promise<{ host: string; rtt: (number | null)[] } | null>;
  /** un pacchetto piccolo al collega: ms fino alla risposta, o null */
  probe(): Promise<number | null>;
  /** pezzi da `size` caratteri per `ms` ms; `onSample` a ogni pezzo tornato (ms dall'inizio del flusso, byte) */
  flow(dir: 'up' | 'down', o: { ms: number; size: number; inflight: number; max?: number; onSample: (s: { at: number; bytes: number }) => void }): Promise<{ lost: number; unsupported: boolean }>;
  /** `count` pacchetti piccoli che il dispositivo manda a sé stesso attraverso il cloud (5/12): misura il cloud anche
   *  senza colleghi. null se il cloud non è collegato qui. */
  cloud?(count: number): Promise<{ rtt: (number | null)[] } | null>;
  /** pezzi da `size` caratteri mandati a sé stessi attraverso il cloud, uno alla volta: una velocità sola, di andata e
   *  ritorno (`at`: ms dall'inizio, `bytes`: il pezzo tornato) */
  cloudFlow?(o: { size: number; max: number; onSample: (s: { at: number; bytes: number }) => void }): Promise<{ lost: number }>;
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

/** In più, da quando il cloud si misura da solo (5/12): i pacchetti piccoli che il dispositivo manda a sé stesso
 *  (a rete ferma e durante i flussi), andata e ritorno. Fino a 24 messaggi. */
export const AWAY_ECHO_BYTES = (() => { const p = SPEED_PLANS.away; return 200 * (p.ping.count + p.load.max * 2) * 2; })();
/** Senza colleghi da remoto: 12 pacchetti piccoli e 3 pezzi che vanno e tornano. 15 messaggi. */
export const AWAY_ALONE_BYTES = (() => { const p = SPEED_PLANS.away; return 200 * p.ping.count * 2 + Math.round(p.flow.size * (p.flow.max ?? 0) * 2); })();

export const UPDATE_MS = 120;
/** Chi non risponde ai primi pacchetti non risponderà agli altri: ci si ferma lì e lo si dice. */
export const DEAD_AFTER = 3;

/** Perché un numero manca, in parole (5/12, richiesta dell'utente: mai un «—» senza motivo). */
export const WHY = {
  noPeerShop: 'nessun collega collegato adesso sulla rete locale: misuro solo il modem',
  noPeerAway: 'nessun collega raggiungibile da remoto adesso',
  noModem: 'il modem non si può misurare da questo dispositivo',
  modemSilent: 'il modem non ha risposto a nessun pacchetto',
  cloudOff: 'il cloud non è collegato su questo dispositivo: internet è spento, sul dispositivo o nelle impostazioni del team',
  cloudSilent: 'il cloud non ha risposto a nessun pacchetto: internet non passa',
  dead: (who: string, view: SpeedView) => `${who} non ha risposto ${view === 'shop' ? 'sulla rete locale' : 'da remoto'} a ${DEAD_AFTER} pacchetti di fila: ha l'app chiusa o ${view === 'shop' ? 'è uscito dalla rete' : 'internet spento'}`,
  older: (who: string, dir: 'down' | 'up') => `${who} ha una versione precedente dell'app: ${dir === 'down' ? 'il download' : "l'upload"} non si misura`,
  noPieces: (who: string) => `${who} non ha rimandato nessun pezzo: la rete era ferma o l'app si è chiusa a metà`,
};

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
  const why: Partial<Record<MetricKey, string>> = {};
  const run: SpeedRun = { view: o.view, when: o.when ?? Date.now(), phases, samples, packets, peer: o.peer, peerName: o.peerName, modem: null, m: empty(), why };
  let phase = 0;
  let last = -Infinity;
  // un collega che non risponde non è una rete che perde pacchetti: i numeri restano vuoti, col motivo
  const sum = () => (run.dead ? empty() : summarize(phases, packets, samples));
  const update = (force = false) => {
    if (!o.onUpdate) return;
    const t = at();
    if (!force && t - last < UPDATE_MS) return;
    last = t;
    run.m = sum();
    o.onUpdate({ run, t, phase, label: phases[phase]?.label ?? '' });
  };
  const stop = () => !!o.cancelled?.();

  // 1. a rete ferma: il modem nel negozio (o il collega se il modem non si può pingare), il collega da fuori
  phases[0].a = at();
  update(true);
  const gw = o.view === 'shop' ? await o.link.modem(plan.ping.count) : null;
  // da remoto: prima il cloud da solo (il dispositivo scrive a sé stesso), così c'è un numero anche senza colleghi
  const cl = o.view === 'away' && o.link.cloud ? await o.link.cloud(plan.ping.count) : null;
  const cloudUp = !!cl && cl.rtt.some((x) => x !== null);
  // il collega da remoto non risponde: i numeri del cloud restano, download e upload no
  let peerDead = false;
  if (cl) {
    run.cloud = true;
    phases[0] = { ...phases[0], label: 'Ping al cloud…' };
    const span = Math.max(1, at() - phases[0].a);
    cl.rtt.forEach((rtt, i) => packets.push({ i: packets.length, at: phases[0].a + ((i + 0.5) * span) / cl.rtt.length, phase: 0, rtt }));
    if (!cloudUp) { why.rtt = WHY.cloudSilent; why.jit = WHY.cloudSilent; }
    else if (o.peer) {
      let heard = false;
      for (let i = 0; i < DEAD_AFTER && !heard && !stop(); i++) heard = (await o.link.probe()) !== null;
      peerDead = !heard;
    }
    update(true);
  } else if (gw) {
    run.modem = gw.host;
    const span = Math.max(1, at() - phases[0].a);
    gw.rtt.forEach((rtt, i) => packets.push({ i: packets.length, at: phases[0].a + ((i + 0.5) * span) / gw.rtt.length, phase: 0, rtt }));
    if (gw.rtt.every((x) => x === null)) { why.rtt = WHY.modemSilent; why.jit = WHY.modemSilent; }
  } else if (o.peer) {
    if (o.view === 'shop') phases[0] = { ...phases[0], label: `Ping ${who.startsWith('il ') ? `al ${who.slice(3)}` : `a ${who}`}…` };
    for (let i = 0; i < plan.ping.count && !stop(); i++) {
      const sent = at();
      const rtt = await o.link.probe();
      packets.push({ i: packets.length, at: sent, phase: 0, rtt });
      if (packets.length >= DEAD_AFTER && packets.every((p) => p.rtt === null)) { run.dead = true; break; }
      update();
    }
  } else {
    phases[0] = { ...phases[0], skipped: true };
    for (const k of ['rtt', 'jit', 'lost'] as const) why[k] = o.view === 'shop' ? WHY.noModem : WHY.cloudOff;
  }
  phases[0].b = at();
  const flowOff = !o.peer || !!run.dead || peerDead || (!!cl && !cloudUp);
  if (run.dead) for (const k of ['down', 'up', 'rtt', 'load', 'jit', 'lost'] as const) why[k] = WHY.dead(cap(who), o.view);
  else if (cl && !cloudUp) for (const k of ['down', 'up', 'load'] as const) why[k] = WHY.cloudSilent;
  else if (peerDead) for (const k of ['down', 'up', 'load'] as const) why[k] = WHY.dead(cap(who), o.view);
  else if (!o.peer) for (const k of ['down', 'up', 'load'] as const) why[k] = o.view === 'shop' ? WHY.noPeerShop : WHY.noPeerAway;
  // i pacchetti piccoli durante i flussi: sulla stessa strada della fase a rete ferma, se no il confronto non vale
  const small = cl ? async () => (await o.link.cloud!(1))?.rtt[0] ?? null : () => o.link.probe();

  // 2-3. in arrivo e in partenza, con i pacchetti piccoli intanto
  for (const [k, dir] of [[1, 'down'], [2, 'up']] as const) {
    phase = k;
    phases[k].a = at();
    update(true);
    if (flowOff) {
      // senza colleghi da remoto: pochi pezzi mandati a sé stessi attraverso il cloud, una velocità di andata e ritorno
      if (k === 1 && !o.peer && cloudUp && o.link.cloudFlow && !stop()) {
        phases[1] = { ...phases[1], label: 'Andata e ritorno col cloud…', short: 'Cloud' };
        update(true);
        const got: FlowSample[] = [];
        await o.link.cloudFlow({ size: plan.flow.size, max: plan.flow.max ?? 3, onSample: (s) => { got.push({ at: s.at, bytes: s.bytes, dn: true }); update(); } });
        run.echoMbps = flowMbps(got, true, 0);
      } else phases[k] = { ...phases[k], skipped: true };
    } else if (!stop()) {
      let flowing = true;
      const loads = (async () => {
        for (let n = 0; n < plan.load.max && flowing && !stop(); n++) {
          await wait(plan.load.every);
          if (!flowing) break;
          const sent = at();
          const rtt = await small();
          packets.push({ i: packets.length, at: sent, phase: k, rtt });
          update();
        }
      })();
      const start = at();
      const r = await o.link.flow(dir, { ...plan.flow, onSample: (s) => { samples.push({ at: start + s.at, bytes: s.bytes, dn: dir === 'down' }); update(); } });
      flowing = false;
      await loads;
      if (r.unsupported) { phases[k] = { ...phases[k], label: `${cap(who)} ha l'app di prima: ${dir === 'down' ? 'il download' : "l'upload"} non si misura`, skipped: true }; why[dir] = WHY.older(cap(who), dir); }
      else if (!samples.some((x) => x.dn === (dir === 'down'))) why[dir] = WHY.noPieces(cap(who));
    }
    phases[k].b = at();
  }
  packets.sort((a, b) => a.at - b.at).forEach((p, i) => { p.i = i; });
  samples.sort((a, b) => a.at - b.at);
  run.m = sum();
  if (!run.dead && o.peer && run.m.load === null && !why.load) why.load = WHY.noPieces(cap(who));
  phase = 3;
  o.onUpdate?.({ run, t: at(), phase, label: '' });
  return run;
}

// ── il giro dei colleghi ──

/** La misura con UN collega nel giro di tutti: ping (valore di mezzo e peggiore) e, sulla rete locale, un secondo di
 *  download e uno di upload. `why`: perché manca, in parole. */
export interface PeerLap { rtt: number | null; worst: number | null; sent: number; lost: number; down: number | null; up: number | null; why: string | null }

/**
 * Giro corto con un collega (5/12, dalla vecchia «prova tecnica» che li misurava tutti): `count` pacchetti piccoli, e se
 * `flowMs` > 0 un flusso in arrivo e uno in partenza. Si ferma dopo `DEAD_AFTER` pacchetti senza risposta.
 */
export async function peerLap(o: { link: SpeedLink; view: SpeedView; name: string; count?: number; flowMs?: number; cancelled?: () => boolean }): Promise<PeerLap> {
  const plan = SPEED_PLANS[o.view];
  const rtts: (number | null)[] = [];
  const who = cap(/^(dispositivo|PC) /.test(o.name) ? `il ${o.name}` : o.name);
  for (let i = 0; i < (o.count ?? 5) && !o.cancelled?.(); i++) {
    rtts.push(await o.link.probe());
    if (rtts.length >= DEAD_AFTER && rtts.every((x) => x === null)) return { rtt: null, worst: null, sent: rtts.length, lost: rtts.length, down: null, up: null, why: WHY.dead(who, o.view) };
  }
  const ok = rtts.filter((x): x is number => x !== null).sort((a, b) => a - b);
  const r1 = (x: number) => Math.round(x * 10) / 10;
  const lap: PeerLap = { rtt: ok.length ? r1(ok[Math.floor(ok.length / 2)]) : null, worst: ok.length ? r1(ok[ok.length - 1]) : null, sent: rtts.length, lost: rtts.length - ok.length, down: null, up: null, why: null };
  if (!ok.length || !(o.flowMs && o.flowMs > 0)) return lap;
  for (const dir of ['down', 'up'] as const) {
    if (o.cancelled?.()) break;
    const got: FlowSample[] = [];
    const r = await o.link.flow(dir, { ...plan.flow, ms: o.flowMs, onSample: (s) => got.push({ at: s.at, bytes: s.bytes, dn: dir === 'down' }) });
    if (r.unsupported) lap.why = WHY.older(who, dir);
    else lap[dir] = flowMbps(got, dir === 'down', 0);
  }
  return lap;
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const empty = (): Record<MetricKey, number | null> => ({ down: null, up: null, rtt: null, load: null, jit: null, lost: null });
