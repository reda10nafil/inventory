// Tratti di tempo dei grafici del traffico della rete del team (4/12/2026, varianti 1, 4 e 5 scelte dall'utente in
// Claude Design): 30 s, 5 min, 1 ora, 24 ore, 7 giorni, 30 giorni, 1 anno. Funzioni pure: l'ora arriva da fuori.
//
// Da dove vengono i punti:
// - 30 s e 5 min: secondo per secondo, dalla memoria (`NetTraffic.seconds`, ultima ora; dopo un riavvio è vuota);
// - 1 ora (un punto al minuto) e 24 ore (un punto ogni 15 minuti): dai minuti salvati sul telefono (ultimi 2 giorni),
//   così si vedono anche dopo un riavvio;
// - 7 giorni (ogni 2 ore), 30 giorni (ogni giorno del calendario), 1 anno (ogni settimana, da lunedì): dallo storico
//   dei picchi (`PeakHistory`), che tiene i byte per ora (31 giorni) e per giorno (3 anni).
// Ogni punto: byte al secondo medi del tratto (`bps`), il secondo più carico (`peak`), i byte al secondo per tipo
// (`k`) e se nel tratto c'erano misure (`has`: falso dove l'app era chiusa o lo storico non aveva ancora i byte).
import { NET_KINDS, type KindBytes, type TrafficPoint } from './netTraffic';

export type RangeKey = '30s' | '5m' | '1h' | '24h' | '7g' | '30g' | '1a';
type Src = 'sec' | 'min' | 'peak';
export interface NetRange {
  key: RangeKey;
  label: string;
  /** «30 s fa», «1 ora fa»: l'inizio dell'asse */
  ago: string;
  count: number;
  src: Src;
  /** durata di un tratto (ms); per giorni e settimane è quella nominale, i confini veri seguono il calendario */
  slot: number;
}

const MIN = 60_000;
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

export const NET_RANGES: readonly NetRange[] = [
  { key: '30s', label: '30 s', ago: '30 s fa', count: 30, src: 'sec', slot: 1_000 },
  { key: '5m', label: '5 min', ago: '5 min fa', count: 300, src: 'sec', slot: 1_000 },
  { key: '1h', label: '1 ora', ago: '1 ora fa', count: 60, src: 'min', slot: MIN },
  { key: '24h', label: '24 ore', ago: '24 ore fa', count: 96, src: 'min', slot: 15 * MIN },
  { key: '7g', label: '7 giorni', ago: '7 giorni fa', count: 84, src: 'peak', slot: 2 * HOUR },
  { key: '30g', label: '30 giorni', ago: '30 giorni fa', count: 30, src: 'peak', slot: DAY },
  { key: '1a', label: '1 anno', ago: '1 anno fa', count: 52, src: 'peak', slot: 7 * DAY },
];
export const rangeOf = (key: RangeKey): NetRange => NET_RANGES.find((r) => r.key === key) ?? NET_RANGES[0];

export interface RangePoint { t: number; bps: number; peak: number; k: KindBytes; has: boolean }

export interface RangeSources {
  seconds(sec: number): TrafficPoint[];
  minutes(min: number): TrafficPoint[];
  trafficSlots(slots: readonly { start: number; end: number }[]): RangePoint[];
}

const zero = (): KindBytes => ({ mod: 0, foto: 0, video: 0, chat: 0, ctrl: 0 });
const startOfDay = (t: number) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const addDays = (t: number, n: number) => { const d = new Date(t); d.setDate(d.getDate() + n); return d.getTime(); };
/** lunedì della settimana di `t`, a mezzanotte */
const startOfWeek = (t: number) => { const d = startOfDay(t); return addDays(d, -((new Date(d).getDay() + 6) % 7)); };

/** I confini dei tratti dei grafici lunghi (dallo storico), il più vecchio per primo; l'ultimo contiene `now`. */
export function rangeSlots(key: RangeKey, now: number): { start: number; end: number }[] {
  const r = rangeOf(key);
  if (key === '30g') {
    const today = startOfDay(now);
    return Array.from({ length: r.count }, (_, i) => { const start = addDays(today, i - (r.count - 1)); return { start, end: addDays(start, 1) }; });
  }
  if (key === '1a') {
    const week = startOfWeek(now);
    return Array.from({ length: r.count }, (_, i) => { const start = addDays(week, 7 * (i - (r.count - 1))); return { start, end: addDays(start, 7) }; });
  }
  // a tempo fisso, allineati all'ora (i secchi delle ore partono all'ora esatta)
  const last = Math.floor(now / r.slot) * r.slot;
  return Array.from({ length: r.count }, (_, i) => { const start = last - (r.count - 1 - i) * r.slot; return { start, end: start + r.slot }; });
}

/** Unisce punti di fila in uno: media dei byte al secondo, il secondo più carico, media per tipo. */
function group(part: readonly TrafficPoint[]): RangePoint {
  const n = Math.max(1, part.length);
  const k = zero();
  for (const p of part) for (const x of NET_KINDS) k[x] += p.k[x] / n;
  return { t: part[0]?.t ?? 0, bps: part.reduce((a, p) => a + p.bps, 0) / n, peak: part.reduce((m, p) => Math.max(m, p.peak), 0), k, has: true };
}

/** I punti di un tratto, il più vecchio per primo. */
export function rangeSeries(key: RangeKey, src: RangeSources, now: number): RangePoint[] {
  const r = rangeOf(key);
  if (r.src === 'sec') return src.seconds(r.count).map((p) => ({ t: p.t, bps: p.bps, peak: p.peak, k: p.k, has: true }));
  if (r.src === 'min') {
    const per = r.slot / MIN;
    // quarti d'ora interi (00, 15, 30, 45), così i punti non saltano a ogni minuto; l'ultimo è quello in corso
    const cur = Math.floor(now / MIN) % per;
    const total = (r.count - 1) * per + cur + 1;
    const mins = src.minutes(total);
    return Array.from({ length: r.count }, (_, g) => group(mins.slice(g * per, g === r.count - 1 ? total : (g + 1) * per)));
  }
  return src.trafficSlots(rangeSlots(key, now));
}

/** Il punto più alto di una serie (byte al secondo; per i tratti lunghi il secondo più carico). */
export const seriesPeak = (pts: readonly RangePoint[], useSecondPeak: boolean): number =>
  pts.reduce((m, p) => Math.max(m, useSecondPeak ? p.peak : p.bps), 0);

/** «12:04:31» per i secondi, «12:04» per minuti e quarti d'ora, «lun 3 dic, 14:00» per le ore, «3 dic» per i
 *  giorni, «settimana del 2 dic» per le settimane. */
const MONTHS = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];
const DAYS = ['dom', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab'];
const two = (n: number) => String(n).padStart(2, '0');
export function pointTime(key: RangeKey, t: number): string {
  const d = new Date(t);
  const hm = `${two(d.getHours())}:${two(d.getMinutes())}`;
  if (key === '30s' || key === '5m') return `${hm}:${two(d.getSeconds())}`;
  if (key === '1h' || key === '24h') return hm;
  if (key === '7g') return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}, ${hm}`;
  if (key === '30g') return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
  return `settimana del ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}
