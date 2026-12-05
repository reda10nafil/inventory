// Rete del team, tavola 20 (5/12/2026, scelta dell'utente in Claude Design): i numeri delle sette schede, calcolati
// qui da quello che il motore misura davvero. Funzioni pure: le schermate solo disegnano, i test controllano.
// Fonte di ogni numero: «Variante 20: da dove viene ogni dato» in
// `piani di implementazione/funzionalita/grafici-rete-scelta-5-dicembre.md`. Dove un valore manca: «—» e il motivo.
import { LANE_NAMES, type Lane } from './lanes';
import { NET_MEDIUM, peerHealth, PEER_STATE_NAMES, type Arrival, type PeerState, type Summary } from './metrics';
import {
  bandOfFreq, linkNow, linkOfWire, METRICS, modemPower, stdName, type Device, type PastRun, type WifiLink,
} from './speedReport';
import type { WireLink } from './wire';

/** Millisecondi con la virgola: «2,8 ms», «39,0 ms», «142 ms»; null → «—». */
export function msText(x: number | null | undefined): string {
  if (x === null || x === undefined || !Number.isFinite(x)) return '—';
  // niente toLocaleString: Hermes senza Intl non mette il punto delle migliaia
  return x >= 100 ? `${String(Math.round(x)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')} ms` : `${x.toFixed(1).replace('.', ',')} ms`;
}

/** Sotto un punto della mappa c'è poco posto: da 10 ms in su senza decimali («29 ms»), sotto con la virgola. */
export const msShort = (x: number | null | undefined): string =>
  (x === null || x === undefined || !Number.isFinite(x) ? '—' : x >= 10 ? `${String(Math.round(x)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')} ms` : msText(x));

/** Quanto tempo fa, in parole: «adesso», «12 s fa», «3 min fa», «2 ore fa»; 0 → «mai». */
export function agoText(at: number, now: number): string {
  if (!at) return 'mai';
  const s = Math.max(0, Math.round((now - at) / 1000));
  if (s < 2) return 'adesso';
  if (s < 60) return `${s} s fa`;
  if (s < 3600) return `${Math.round(s / 60)} min fa`;
  const h = Math.round(s / 3600);
  return h < 48 ? `${h} ${h === 1 ? 'ora' : 'ore'} fa` : `${Math.round(h / 24)} giorni fa`;
}

const mb = (x: number) => (x >= 100 ? String(Math.round(x)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') : x >= 10 ? x.toFixed(0) : x.toFixed(1).replace('.', ','));

// ── 1. Chi è collegato ──────────────────────────────────────────────────────────────────────────────────────────────

/** Un collega come lo vede la scheda (sottoinsieme di `NetPeerView`, così i test non dipendono dal servizio). */
export interface BoardPeer {
  id: string;
  route: 'lan' | 'net' | null;
  bridge: string | null;
  rttLan: number | null;
  rttNet: number | null;
  lastHeard: number;
  lastData: number;
  /** `rt` (dal 5/12 usato qui): le strade del collega verso gli altri, [id, ms, 0 rete locale / 1 cloud, secondi da
   *  quando lui l'ha sentito direttamente] */
  stats: { q: number[]; w: number; at: number; wl?: WireLink; rt?: readonly (readonly [string, number, 0 | 1, number?])[] } | null;
  /** il ping verso di lui che gli ho detto nell'ultimo `have` (5/12 sera) */
  told?: { ms: number; via: 0 | 1; at: number } | null;
}

export type Group = 'lan' | 'bridge' | 'net' | 'off';
/** dove sta un dispositivo: sulla rete locale del negozio, solo dal cloud, o da nessuna parte */
export type MyPlace = 'lan' | 'net' | 'off';
const dispositivi = (n: number) => `${n} ${n === 1 ? 'dispositivo' : 'dispositivi'}`;

export interface BoardDevice {
  id: string;
  name: string;
  /** come lo raggiungo io */
  group: Group;
  /** dove sta davvero (5/12, utente): sulla rete locale se io lo sento da lì, se passa da un ponte o se lui dice di
   *  sentire qualcuno dalla rete locale; se no dal cloud. Dal computer (che passa dal cloud) un telefono del negozio
   *  resta nella rete locale. */
  place: MyPlace;
  state: PeerState;
  why: string;
  rtt: number | null;
  /** Mbit/s del suo Wi-Fi verso il modem, dal suo `have` (null: non letto o vecchio) */
  link: number | null;
  wifi: WifiLink | null;
  /** la parola sotto il nome: il ping, «ponte», «fermo» o «—» */
  under: string;
  /** `rtt` è il ping della coppia (uguale da lui e da me), non solo la misura di qui */
  pair: boolean;
  /** ultima volta che qualcuno del team (io o un collega) l'ha sentito direttamente, e chi (null: io) */
  seen: number;
  seenBy: string | null;
}

/** Il conto dei colleghi che manda ognuno (`have`) arriva ogni 30 s: più vecchio di così non vale. */
const STATS_FRESH_MS = 75_000;

/** Gli id nel conto `rt` sono i primi 11 caratteri (`nodeOf` del motore). */
const nodeId = (id: string): string => id.slice(0, 11);

/**
 * Il ping di una coppia A–B, uguale sui due dispositivi (5/12 sera, utente): il più basso fra quello che io ho detto
 * a lui nel mio ultimo conto e quello che lui ha detto a me nel suo, sulla stessa strada di adesso. I due conti partono
 * ogni 30 s: A e B guardano gli stessi due numeri. Il più basso e non la media: un dispositivo con la coda piena
 * (scheda del computer in secondo piano) misura anche la sua attesa e farebbe sembrare lento il collega; la coda
 * lunga la dice già lo stato. null se manca uno dei due (i primi 30 s, app di prima).
 */
export function pairRtt(p: BoardPeer, myId: string | undefined, now: number): number | null {
  if (!myId || !p.route || !p.told || now - p.told.at >= STATS_FRESH_MS) return null;
  const via = p.route === 'net' ? 1 : 0;
  if (p.told.via !== via) return null;
  const st = p.stats && now - p.stats.at < STATS_FRESH_MS ? p.stats : null;
  const his = st?.rt?.find((r) => r[0] === nodeId(myId) && r[2] === via);
  return his ? Math.min(p.told.ms, his[1]) : null;
}

/**
 * Chi è sentito da un collega resta collegato per così tanto (5/12 sera, utente: lo stato viene da tutto il team). Il
 * collega lo sente almeno ogni 30 s (il suo giro) e il suo conto arriva ogni 30 s: 30 + 30 + 10 di margine.
 */
export const TEAM_HEARD_MS = 70_000;

/** L'ultima volta che un collega (non io) ha sentito `id` direttamente, chi e da dove; null se nessuno lo dice. Valgono
 *  solo i conti che dicono da quanto (l'app di prima non lo dice). */
export function teamHeard(id: string, peers: readonly BoardPeer[], now: number): { at: number; by: string; via: 0 | 1 } | null {
  let best: { at: number; by: string; via: 0 | 1 } | null = null;
  for (const q of peers) {
    if (q.id === id || !q.stats || now - q.stats.at >= STATS_FRESH_MS) continue;
    const e = q.stats.rt?.find((r) => r[0] === nodeId(id));
    if (!e || e[3] === undefined) continue;
    const at = q.stats.at - e[3] * 1000;
    if (!best || at > best.at) best = { at, by: q.id, via: e[2] };
  }
  return best;
}

export function boardDevices(peers: readonly BoardPeer[], nameOf: (id: string) => string, now: number, myId?: string): BoardDevice[] {
  return peers.map((p) => {
    const pair = pairRtt(p, myId, now);
    const mine = pair !== null ? { ...p, rttLan: p.route === 'lan' ? pair : p.rttLan, rttNet: p.route === 'net' ? pair : p.rttNet } : p;
    const team = teamHeard(p.id, peers, now);
    const byTeam = !!team && now - team.at < TEAM_HEARD_MS;
    // fermo solo se nessuno del team lo sente da poco: io (15 s) o un collega (70 s); se un collega lo sente, il mio
    // silenzio non conta (il resto sì: ping alto, coda lunga)
    const h0 = peerHealth(byTeam ? { ...mine, lastHeard: now } : mine, now);
    const h = h0.state === 'down' && byTeam ? { state: 'ok' as PeerState, why: '', rtt: h0.rtt } : h0;
    const group: Group = p.route === 'lan' ? 'lan' : p.route === 'net' ? 'net' : p.bridge ? 'bridge' : 'off';
    const fresh = p.stats && now - p.stats.at < STATS_FRESH_MS ? p.stats : null;
    const wifi = group === 'lan' && fresh ? linkOfWire(fresh.wl) : null;
    const under = h.state === 'down' ? 'fermo' : group === 'bridge' ? 'ponte' : msShort(h.rtt);
    const onShop = !!fresh?.rt?.some((r) => r[2] === 0);
    // senza strada da qui ma sentito da un collega: sta dove lo sente lui
    const place: MyPlace = group === 'off' ? (byTeam ? (team!.via === 0 ? 'lan' : 'net') : 'off')
      : group === 'lan' || group === 'bridge' || onShop ? 'lan' : 'net';
    const teamLater = !!team && team.at > p.lastHeard;
    const seen = teamLater ? team!.at : p.lastHeard;
    return {
      id: p.id, name: nameOf(p.id), group, place, state: h.state, why: h.why, rtt: h.rtt, link: wifi ? linkNow(wifi) : null, wifi, under,
      pair: pair !== null && h.rtt === pair, seen, seenBy: teamLater ? team!.by : null,
    };
  });
}

export interface MapNode { id: string; x: number; y: number; r: number; label: string; name: string; value: string; kind: 'me' | 'modem' | 'cloud' | 'dev'; state?: PeerState; group?: Group }
export interface MapEdge { x1: number; y1: number; x2: number; y2: number; kind: 'lan' | 'net' | 'bridge' | 'internet'; width: number; state?: PeerState }
export interface MapTag { x: number; y: number; text: string; kind: 'lan' | 'net' | 'off' }

/** Disegno della mappa in una tela larga 340: a sinistra la rete locale (il modem del negozio) e sotto il cloud; una
 *  linea principale per riga e un ramo per dispositivo, quattro per riga (regge dieci e più senza incroci). Il tuo
 *  dispositivo sta nel gruppo dove sei davvero, per primo (5/12, utente: prima stava a parte accanto al modem). In
 *  fondo i non collegati. */
export const MAP_W = 340;
const COLS = [156, 202, 248, 294];
const ROW = 72;
const BUS = 24;
const MX = 58;
const BX = 116;
/** spessore del ramo: 1,4 senza Wi-Fi letto, fino a 4,6 per il collegamento più veloce visto (866 Mbit/s) */
export const linkWidth = (mbit: number | null): number => (mbit === null ? 1.4 : 1.2 + 3.4 * Math.min(1, mbit / 866));


export function connectedMap(devs: readonly BoardDevice[], me: { link: number | null; where: MyPlace }): { height: number; nodes: MapNode[]; edges: MapEdge[]; tags: MapTag[] } {
  // sotto «Tu» nessun numero (5/12 sera, utente): il ping al modem dell'ultima prova di velocità sembrava un ping dal
  // vivo; resta, con la data della prova, nel riquadro del tuo dispositivo
  const self: BoardDevice = {
    id: 'tu', name: 'Tu', group: me.where, place: me.where, state: me.where === 'off' ? 'down' : 'ok', why: '', rtt: null, link: me.where === 'lan' ? me.link : null, wifi: null,
    under: me.where === 'off' ? 'fuori rete' : '', pair: false, seen: 0, seenBy: null,
  };
  const lanD = [...(me.where === 'lan' ? [self] : []), ...devs.filter((d) => d.place === 'lan')];
  const netD = [...(me.where === 'net' ? [self] : []), ...devs.filter((d) => d.place === 'net')];
  const offD = [...(me.where === 'off' ? [self] : []), ...devs.filter((d) => d.place === 'off')];
  const rowsOf = (n: number) => Math.max(1, Math.ceil(n / 4));
  const place = (list: readonly BoardDevice[], y0: number) => list.map((d, k) => ({ d, x: COLS[k % 4], y: y0 + Math.floor(k / 4) * ROW }));
  const lanRows = rowsOf(lanD.length);
  const lanP = place(lanD, 58);
  const yM = 58 - BUS;
  const netTop = 58 + lanRows * ROW + 24;
  const netRows = rowsOf(netD.length);
  const netP = place(netD, netTop);
  const yC = netTop - BUS;
  const offTop = netTop + netRows * ROW - 26;
  const offP = place(offD, offTop + 30);

  const edges: MapEdge[] = [{ x1: MX, y1: yM + 21, x2: MX, y2: yC - 21, kind: 'internet', width: 1.6 }];
  const trunk = (hy: number, list: { d: BoardDevice; x: number; y: number }[], rows: number, kind: 'lan' | 'net') => {
    if (!list.length) return;
    // la linea principale è accesa se almeno uno ci passa davvero: grigia solo se sono tutti fermi (5/12, utente:
    // grigia sembrava spenta anche con i colleghi collegati)
    const best = (rowList: readonly { d: BoardDevice }[]): PeerState =>
      rowList.some((p) => p.d.state === 'ok') ? 'ok' : rowList.some((p) => p.d.state === 'slow') ? 'slow' : 'down';
    edges.push({ x1: MX + 21, y1: hy, x2: BX, y2: hy, kind, width: 2, state: best(list) });
    if (rows > 1) edges.push({ x1: BX, y1: hy, x2: BX, y2: hy + (rows - 1) * ROW, kind, width: 2, state: best(list.filter((p) => p.y > hy + BUS)) });
    for (let r = 0; r < rows; r++) {
      const inRow = list.filter((p) => p.y === hy + BUS + r * ROW);
      if (inRow.length) edges.push({ x1: BX, y1: hy + r * ROW, x2: inRow[inRow.length - 1].x, y2: hy + r * ROW, kind, width: 2, state: best(inRow) });
    }
    for (const p of list) {
      const bridge = p.d.group === 'bridge';
      edges.push({ x1: p.x, y1: p.y - BUS, x2: p.x, y2: p.y - 15, kind: bridge ? 'bridge' : kind, width: kind === 'lan' && !bridge ? linkWidth(p.d.link) : 1.6, state: p.d.state });
    }
  };
  trunk(yM, lanP, lanRows, 'lan');
  trunk(yC, netP, netRows, 'net');

  const dev = (p: { d: BoardDevice; x: number; y: number }): MapNode => ({
    id: p.d.id, x: p.x, y: p.y, r: 15, label: p.d.id === 'tu' ? 'Tu' : initial(p.d.name), name: p.d.name, value: p.d.under,
    kind: p.d.id === 'tu' ? 'me' : 'dev', state: p.d.state, group: p.d.group,
  });
  const nodes: MapNode[] = [
    { id: 'modem', x: MX, y: yM, r: 21, label: 'Rete locale', name: 'Rete locale', value: '', kind: 'modem' },
    { id: 'cloud', x: MX, y: yC, r: 21, label: 'Cloud', name: 'Cloud', value: '', kind: 'cloud' },
    ...lanP.map(dev), ...netP.map(dev), ...offP.map(dev),
  ];
  const tags: MapTag[] = [
    { x: MX + 6, y: (yM + yC) / 2 + 3, text: 'internet', kind: 'net' },
    ...(netD.length ? [{ x: BX + 4, y: yC - 5, text: 'dal cloud', kind: 'net' as const }] : []),
    ...(offD.length ? [{ x: 0, y: offTop + 34, text: 'Non collegati', kind: 'off' as const }] : []),
  ];
  // fin sotto l'ultimo punto, con lo spazio per nome e ping
  const height = Math.max(...nodes.map((n) => n.y + n.r)) + 30;
  return { height, nodes, edges, tags };
}

/** La lettera nel cerchio: la prima del nome, senza «dispositivo di». */
export const initial = (name: string): string => (name.replace(/^dispositivo di /i, '').trim().charAt(0) || '?').toUpperCase();

export function stateCounts(devs: readonly BoardDevice[]): { state: PeerState; n: number; text: string }[] {
  return (['ok', 'slow', 'down'] as PeerState[])
    .map((s) => ({ state: s, n: devs.filter((d) => d.state === s).length }))
    .filter((x) => x.n > 0)
    .map((x) => ({ ...x, text: `${x.n} ${PEER_STATE_NAMES[x.state].toLowerCase()}` }));
}

/** Collegati = non fermi, cioè sentiti da poco da qualcuno del team (5/12 sera): lo stesso numero su ogni dispositivo. */
export const linkedCount = (devs: readonly BoardDevice[]): string => `${devs.filter((d) => d.state !== 'down').length} su ${devs.length}`;

/** Ultima prova di velocità salvata (rete locale e cloud), per il ping al modem e al cloud. */
export interface LastRuns { shop: PastRun | null; away: PastRun | null }

/** Ping al modem dall'ultima prova sulla rete locale, ping del cloud dall'ultima prova dal cloud (solo se misurava il
 *  cloud da solo). Non c'è un'altra misura continua: senza prova, «—». */
export const modemPing = (r: LastRuns): number | null => r.shop?.m.rtt ?? null;
export const cloudPing = (r: LastRuns): number | null => (r.away?.cloud ? r.away.m.rtt ?? null : null);

export interface NodeDetail { title: string; sub: string; rows: [string, string][] }

/** Il riquadro sotto la mappa, per il punto toccato (come «Dove passa la prova»). */
export function nodeDetail(node: string, ctx: {
  devs: readonly BoardDevice[]; peers: readonly BoardPeer[]; me: WifiLink | null; runs: LastRuns; netRate: number; now: number; nameOf: (id: string) => string;
}): NodeDetail {
  const { devs, me, runs, now } = ctx;
  const mp = modemPing(runs);
  const pingNote = (r: PastRun | null) => (r ? ` (prova di velocità, ${agoText(r.when, now)})` : '');
  if (node === 'tu') {
    if (!me) return { title: 'Il tuo dispositivo', sub: 'Il collegamento Wi-Fi non si legge su questo dispositivo (su un computer o senza Wi-Fi).', rows: [['Ping al modem', mp !== null ? msText(mp) + pingNote(runs.shop) : '— fai la prova di velocità']] };
    const band = bandOfFreq(me.freq);
    const link = linkNow(me);
    return {
      title: 'Il tuo dispositivo', sub: band ? `Collegato al modem sui ${band}.` : 'Collegato al modem.',
      rows: [['Collegato a', link !== null ? `${mb(link)} Mbit/s` : '—'], ['Standard', `${stdName(me.std) ?? '—'}${band ? `, ${band}` : ''}`],
        ['Segnale', me.signal !== null ? `${me.signal} %` : '—'], ['Ping al modem', mp !== null ? msText(mp) + pingNote(runs.shop) : '— fai la prova di velocità']],
    };
  }
  if (node === 'modem') {
    const list: Device[] = [...(me ? [{ id: 'me', name: 'Il tuo dispositivo', me: true, link: me }] : []),
      ...devs.filter((d) => d.wifi).map((d) => ({ id: d.id, name: d.name, me: false, link: d.wifi! }))];
    const m = modemPower(list);
    const rows: [string, string][] = [
      ['Standard', m.std ? `${stdName(m.std)}` : '— nessun dispositivo ha detto il suo Wi-Fi'],
      ['Massimo visto', m.max ? `${mb(m.max)} Mbit/s${m.band ? `, ${m.band}` : ''}` : '—'],
      // per banda solo le altre: quella del massimo è già nella riga sopra
      ...Object.entries(m.byBand).filter(([b]) => b !== m.band).map(([b, v]) => [`Massimo sui ${b}`, `${mb(v as number)} Mbit/s`] as [string, string]),
      ['Ping al modem', mp !== null ? msText(mp) + pingNote(runs.shop) : '— fai la prova di velocità'],
      ['Sulla rete locale', dispositivi(devs.filter((d) => d.place === 'lan').length + (me ? 1 : 0))],
    ];
    return { title: 'La rete locale del negozio', sub: 'Il Wi-Fi del negozio: tutto quello che passa tra i dispositivi qui dentro passa dal modem. Standard e velocità li leggono i dispositivi dal loro collegamento.', rows };
  }
  if (node === 'cloud') {
    const cp = cloudPing(runs);
    return {
      title: 'Il cloud', sub: 'Di riserva: lo usa chi non è sulla rete locale del negozio, solo col permesso. Foto e video non passano da qui.',
      rows: [['Ping dal cloud', cp !== null ? `${msText(cp)} (veloce sotto ${METRICS.rtt.th.away[0]} ms)${pingNote(runs.away)}` : '— fai la prova dal cloud'],
        ['Colleghi dal cloud', String(devs.filter((d) => d.place === 'net').length)], ['Quota di questo dispositivo', `${ctx.netRate} pacchetti al secondo`]],
    };
  }
  const d = devs.find((x) => x.id === node);
  if (!d) return { title: 'Nessuno qui', sub: '', rows: [] };
  return peerDetail(d, ctx.peers.find((p) => p.id === d.id) ?? null, ctx.nameOf, now);
}

/** Il riquadro di un collega. */
export function peerDetail(d: BoardDevice, p: BoardPeer | null, nameOf: (id: string) => string, now: number): NodeDetail {
  const road = d.group === 'lan' ? `Rete locale${d.wifi && bandOfFreq(d.wifi.freq) ? `, ${bandOfFreq(d.wifi.freq)}` : ''}`
    : d.group === 'net' ? (d.place === 'lan' ? 'Sta sulla rete locale del negozio; da qui passa dal cloud' : 'Cloud, da internet') : d.group === 'bridge' && p?.bridge ? `Ponte: passa dal dispositivo di ${nameOf(p.bridge)}`
      : d.state !== 'down' && d.seenBy ? `Nessuna da qui; lo sente il dispositivo di ${nameOf(d.seenBy)}` : 'Nessuna strada';
  const rows: [string, string][] = [['Stato', `${PEER_STATE_NAMES[d.state]}${d.why ? `: ${d.why}` : ''}`], ['Strada', road]];
  if (d.state !== 'down' || d.rtt !== null) {
    rows.push(['Ping', d.rtt === null ? '— non ancora misurato' : `${msText(d.rtt)}${d.pair ? ', lo stesso sui due dispositivi (il più basso delle due misure, ogni 30 s)' : ', misurato da qui'}`]);
  }
  if (d.group === 'lan') {
    rows.push(['Collegato al modem', d.wifi && d.link !== null
      ? `${mb(d.link)} Mbit/s${stdName(d.wifi.std) ? `, ${stdName(d.wifi.std)}` : ''}${d.wifi.signal !== null ? `, segnale ${d.wifi.signal} %` : ''}`
      : '— il suo Wi-Fi non è arrivato (app di prima o computer)']);
  }
  if (d.group === 'net') rows.push(['Foto e video', 'solo sulla rete locale del negozio']);
  if (p) {
    rows.push(['Ultima modifica da lui', agoText(p.lastData, now)],
      ['Sentito', d.seenBy ? `${agoText(d.seen, now)} dal dispositivo di ${nameOf(d.seenBy)}${p.lastHeard ? `; da qui ${agoText(p.lastHeard, now)}` : ''}` : agoText(p.lastHeard, now)]);
    const fresh = p.stats && now - p.stats.at < STATS_FRESH_MS ? p.stats : null;
    if (fresh) rows.push(['Ha in coda', `${fresh.q.reduce((a, b) => a + b, 0)} pacchetti da mandare`]);
  }
  return { title: `Dispositivo di ${d.name}`, sub: '', rows };
}

// ── 3. Proprio ora ──────────────────────────────────────────────────────────────────────────────────────────────────

/** Messaggi del cloud per pacchetto (`MSGS_PER_POST` in `teamSync.ts`: la busta e la sua consegna). */
export const CLOUD_MSGS_PER_POST = 2;

/** Parte del limite del team usata al massimo da questo dispositivo: quota × 2 / limite (0-1). */
export const cloudShare = (netRate: number, planRate: number): number => (planRate > 0 ? Math.min(1, (netRate * CLOUD_MSGS_PER_POST) / planRate) : 0);

// ── 5. Prova di velocità ────────────────────────────────────────────────────────────────────────────────────────────

export interface SpeedTile { key: string; title: string; letter: string; value: string; unit: string; sub: string; tone: 'acc' | 'net' | 'peer' | 'off' }

/** I riquadri della prova: modem e cloud dall'ultima prova salvata, i colleghi col ping di adesso. */
export function speedTiles(devs: readonly BoardDevice[], runs: LastRuns, myLink: number | null): SpeedTile[] {
  const mp = runs.shop?.m.rtt ?? null;
  const cp = runs.away?.cloud ? runs.away.m.rtt ?? null : null;
  const th = METRICS.rtt.th;
  const peerRun = runs.shop?.peerName ?? null;
  const on = devs.filter((d) => d.group !== 'off');
  const off = devs.filter((d) => d.group === 'off');
  return [
    { key: 'modem', title: 'Modem', letter: 'M', value: mp !== null ? msText(mp).replace(' ms', '') : '—', unit: mp !== null ? 'ms' : '', tone: 'acc',
      sub: `${myLink !== null ? `collegamento ${myLink} Mbit/s · ` : ''}${mp !== null ? `veloce sotto ${th.shop[0]} ms` : runs.shop ? 'il modem non ha risposto nell’ultima prova' : 'ping: fai la prova'}` },
    { key: 'cloud', title: 'Cloud', letter: 'C', value: cp !== null ? msText(cp).replace(' ms', '') : '—', unit: cp !== null ? 'ms' : '', tone: 'net',
      sub: cp !== null ? `veloce sotto ${th.away[0]} ms` : runs.away ? 'l’ultima prova dal cloud non l’ha misurato' : 'ping: fai la prova dal cloud' },
    ...[...on, ...off].slice(0, 6).map((d): SpeedTile => {
      const short = d.name.replace(/^dispositivo di /i, '');
      const runWith = runs.shop && peerRun && (peerRun === short || peerRun === d.name) ? runs.shop : null;
      if (d.group === 'off' || d.state === 'down') return { key: d.id, title: `Dispositivo di ${short}`, letter: short.charAt(0).toUpperCase(), value: '—', unit: '', tone: 'off', sub: d.group === 'off' ? 'non collegato adesso: app chiusa o fuori rete' : `fermo: ${d.why}` };
      const fmt = (x: number | null) => (x === null ? '—' : x >= 10 ? x.toFixed(0) : x.toFixed(1).replace('.', ','));
      return {
        key: d.id, title: `Dispositivo di ${short}`, letter: short.charAt(0).toUpperCase(), value: d.rtt !== null ? msText(d.rtt).replace(' ms', '') : '—', unit: d.rtt !== null ? 'ms' : '', tone: 'peer',
        sub: runWith ? `Download ${fmt(runWith.m.down)} · Upload ${fmt(runWith.m.up)} Mbit/s` : d.group === 'net' ? 'ping dal cloud adesso' : d.group === 'bridge' ? 'passa da un ponte: nessuna prova' : 'download e upload: fai la prova con lui',
      };
    }),
  ];
}

// ── 6. Le corsie, adesso ────────────────────────────────────────────────────────────────────────────────────────────

export const BOARD_LANES: readonly Lane[] = [0, 2, 3, 4, 5];
export const LANE_RULE: Record<Lane, string> = {
  0: 'misure e segnali piccolissimi · passa per primo',
  1: 'voce e video: le chiamate non ci sono ancora',
  2: `schede, Cronologia, impostazioni · leggero sotto ${Math.round(NET_MEDIUM * 1000)} ms`,
  3: 'messaggi · passa davanti dopo 300 ms',
  4: 'modifiche vecchie per chi era via · passa davanti dopo 2 s',
  5: 'foto e video interi, a pezzi · aspettano tutto il resto',
};

export interface LaneRow { lane: Lane; name: string; rule: string; queued: number; word: string; held: boolean; wait: string; waitMs: number | null }

/** Una riga per corsia: buste in coda adesso e attesa in coda (mediana degli ultimi 10 minuti). */
export function laneRows(queues: readonly number[], waits: readonly { lane: Lane; wait: Summary }[], saturated: boolean): LaneRow[] {
  return BOARD_LANES.map((lane) => {
    const queued = queues[lane] ?? 0;
    const held = lane === 5 && saturated;
    const w = waits.find((x) => x.lane === lane);
    return {
      lane, name: lane === 5 ? 'Foto e video' : lane === 4 ? 'Recupero' : LANE_NAMES[lane], rule: LANE_RULE[lane], queued, held,
      word: held ? 'aspettano' : queued === 0 ? 'libera' : `${queued} in coda`,
      waitMs: w ? w.wait.p50 : null, wait: w ? msText(w.wait.p50) : '—',
    };
  });
}

// ── 7. Come viaggia ogni dato ───────────────────────────────────────────────────────────────────────────────────────

export const STAGE_NAMES = ['Partenza, da chi l’ha fatta', 'Viaggio (circa)', 'Attesa qui', 'Apertura', 'Scrittura', 'A schermo'] as const;
export const STAGE_SHORT = ['Partenza', 'Viaggio', 'Attesa', 'Apertura', 'Scrittura', 'Schermo'] as const;

export interface MoveStage { name: string; ms: number | null; text: string; from: number }
export interface MoveRow { key: string; title: string; road: string; via: 'lan' | 'net'; total: number; totalText: string; fast: boolean; stages: MoveStage[]; note: string; at: number }

/** Sotto questi tempi una modifica è veloce (dal tocco là allo schermo qui): rete locale e cloud. */
export const MOVE_FAST_MS = { lan: 150, net: 800 } as const;

/** Le ultime modifiche arrivate qui, dalla più nuova. */
export function moveRows(arrivals: readonly Arrival[], nameOf: (id: string) => string, max = 6): MoveRow[] {
  return arrivals.slice(-max).reverse().map((a, i) => {
    const vals = [a.sender, a.net, a.wait, a.open, a.apply, a.screen];
    let at = 0;
    const stages = vals.map((v, q) => { const s = { name: STAGE_NAMES[q], ms: v, text: msText(v), from: at }; at += v ?? 0; return s; });
    const who = nameOf(a.peer);
    return {
      key: `${a.at}-${i}`, title: `${a.n > 1 ? `${a.n} modifiche` : 'Modifica'} da ${who}`, road: a.via === 'lan' ? 'Rete locale' : 'Cloud', via: a.via,
      total: a.total, totalText: msText(a.total), fast: a.total < MOVE_FAST_MS[a.via], stages, at: a.at,
      note: `${a.n > 1 ? `${a.n} modifiche nella stessa busta` : 'Una modifica nella busta'}${a.net === null ? ` · viaggio «—»: il ping con ${who} non è ancora misurato, conta 0` : ''}`,
    };
  });
}

/** Fondo scala della barra delle tappe: 200 ms, o di più se una modifica ci mette di più (a passi di 100). */
export const moveScale = (rows: readonly MoveRow[]): number => Math.max(200, Math.ceil(Math.max(0, ...rows.map((r) => r.total)) / 100) * 100);
