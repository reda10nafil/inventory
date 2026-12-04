// Tratti di tempo dei grafici del traffico (4/12 notte) e conteggio dei byte nello storico senza perdite ai bordi.
import { NET_RANGES, pointTime, rangeOf, rangeSeries, rangeSlots, type RangeSources } from '../utils/sync/netRanges';
import { NetTraffic } from '../utils/sync/netTraffic';
import { PeakHistory } from '../utils/sync/metrics';

const HOUR = 3_600_000;
const at = (y: number, mo: number, d: number, h = 0, mi = 0, s = 0) => new Date(y, mo, d, h, mi, s).getTime();

function sources(traffic: NetTraffic, peaks: PeakHistory): RangeSources {
  return { seconds: (n) => traffic.seconds(n), minutes: (n) => traffic.minutes(n), trafficSlots: (s) => peaks.trafficSlots(s) };
}

describe('tratti di tempo', () => {
  it('ci sono i sette tratti, ognuno con il suo numero di punti', () => {
    expect(NET_RANGES.map((r) => `${r.key}:${r.count}`)).toEqual(['30s:30', '5m:300', '1h:60', '24h:96', '7g:84', '30g:30', '1a:52']);
  });

  it('30 s e 5 min: secondo per secondo, l\'ultimo è adesso', () => {
    let now = at(2026, 11, 4, 10, 0, 0);
    const tr = new NetTraffic(() => now);
    tr.bytes('video', 'out', 3_000_000);
    now += 1000;
    tr.bytes('mod', 'in', 400);
    const pts = rangeSeries('30s', sources(tr, new PeakHistory()), now);
    expect(pts).toHaveLength(30);
    expect(pts[29].bps).toBe(400);
    expect(pts[28].k.video).toBe(3_000_000);
    expect(pts[29].t).toBe(now);
    expect(rangeSeries('5m', sources(tr, new PeakHistory()), now)).toHaveLength(300);
  });

  it('1 ora: un punto al minuto dai minuti (restano dopo un riavvio)', () => {
    let now = at(2026, 11, 4, 10, 30, 10);
    const tr = new NetTraffic(() => now);
    tr.bytes('foto', 'out', 600_000); // 10 KB/s nel minuto
    const saved = tr.toJSON();
    now += 5 * 60_000;
    const after = new NetTraffic(() => now);
    after.restore(JSON.parse(JSON.stringify(saved)));
    const pts = rangeSeries('1h', sources(after, new PeakHistory()), now);
    expect(pts).toHaveLength(60);
    expect(pts[54].bps).toBe(10_000);
    expect(pts[54].k.foto).toBe(10_000);
  });

  it('24 ore: quarti d\'ora interi, l\'ultimo è quello in corso', () => {
    let now = at(2026, 11, 4, 10, 7, 0);
    const tr = new NetTraffic(() => now);
    tr.bytes('mod', 'out', 60_000); // minuto 10:07: 1.000 B/s
    now = at(2026, 11, 4, 10, 2, 0);
    tr.bytes('mod', 'out', 0);
    now = at(2026, 11, 4, 10, 7, 30);
    const pts = rangeSeries('24h', sources(tr, new PeakHistory()), now);
    expect(pts).toHaveLength(96);
    // l'ultimo quarto (10:00-10:07) dura 8 minuti finora: 1.000 B/s per un minuto su 8
    expect(pts[95].t).toBe(at(2026, 11, 4, 10, 0, 0));
    expect(pts[95].bps).toBeCloseTo(1_000 / 8);
    expect(pts[95].peak).toBe(60_000); // il secondo più carico: tutti i 60 KB in un secondo
    expect(pts[94].t).toBe(at(2026, 11, 4, 9, 45, 0));
  });

  it('7 giorni: tratti da 2 ore allineati all\'ora, dallo storico', () => {
    const now = at(2026, 11, 4, 15, 20);
    const h = new PeakHistory();
    // un campione ogni 5 s per un minuto alle 14:10 con 50.000 byte ogni 5 s: 10.000 B/s
    for (let i = 0; i < 12; i++) h.add(at(2026, 11, 4, 14, 10, i * 5), 0.1, false, 5, undefined, 0, { bytes: 50_000, peak: 20_000, k: { mod: 0, foto: 50_000, video: 0, chat: 0, ctrl: 0 } });
    const slots = rangeSlots('7g', now);
    expect(slots).toHaveLength(84);
    expect(slots[83].start % (2 * HOUR)).toBe(0);
    const pts = rangeSeries('7g', sources(new NetTraffic(() => now), h), now);
    const hit = pts.filter((p) => p.has);
    expect(hit).toHaveLength(1);
    expect(hit[0].bps).toBe(10_000);
    expect(hit[0].peak).toBe(20_000);
    expect(hit[0].k.foto).toBe(10_000);
  });

  it('30 giorni e 1 anno: giorni e settimane del calendario (da lunedì)', () => {
    const now = at(2026, 11, 4, 15, 0); // venerdì 4 dicembre
    const days = rangeSlots('30g', now);
    expect(days).toHaveLength(30);
    expect(days[29].start).toBe(at(2026, 11, 4));
    expect(days[29].end).toBe(at(2026, 11, 5));
    const weeks = rangeSlots('1a', now);
    expect(weeks).toHaveLength(52);
    expect(weeks[51].start).toBe(at(2026, 10, 30)); // lunedì 30 novembre
    expect(new Date(weeks[0].start).getDay()).toBe(1);
  });

  it('un secchio di giorno (più vecchio di 31 giorni) finisce nella sua settimana', () => {
    const now = at(2026, 11, 4, 15, 0);
    const h = new PeakHistory();
    h.add(at(2026, 9, 7, 11, 0), 0.2, false, 5, undefined, 0, { bytes: 5_000, peak: 1_000, k: { mod: 5_000, foto: 0, video: 0, chat: 0, ctrl: 0 } });
    h.add(now, 0.1, false, 5); // invecchia il primo: diventa un secchio di giorno
    expect(h.daySize).toBe(1);
    const pts = rangeSeries('1a', sources(new NetTraffic(() => now), h), now);
    const hit = pts.filter((p) => p.has);
    expect(hit).toHaveLength(1);
    expect(hit[0].t).toBe(at(2026, 9, 5)); // lunedì 5 ottobre
    expect(hit[0].bps).toBe(1_000);
  });

  it('le ore del punto toccato, per tratto', () => {
    const t = at(2026, 11, 4, 9, 5, 7);
    expect(pointTime('30s', t)).toBe('09:05:07');
    expect(pointTime('24h', t)).toBe('09:05');
    expect(pointTime('30g', t)).toBe('ven 4 dic');
    expect(pointTime('1a', t)).toBe('settimana del 4 dic');
    expect(rangeOf('1h').label).toBe('1 ora');
  });
});

describe('byte nello storico, senza perderli ai bordi', () => {
  it('il registratore con il timer che ritarda conta ogni byte una volta sola', () => {
    let now = at(2026, 11, 4, 10, 0, 0) + 300;
    const tr = new NetTraffic(() => now);
    const h = new PeakHistory();
    let fed = 0;
    let upTo = Math.floor(now / 1000) - 1;
    const tickAt = [5_000, 10_400, 14_900, 20_700, 26_100, 30_000];
    let next = 0;
    for (let ms = 0; ms <= 31_000; ms += 100) {
      now = at(2026, 11, 4, 10, 0, 0) + 300 + ms;
      if (ms % 300 === 0) { tr.bytes('video', 'out', 1_000); fed += 1_000; }
      if (next < tickAt.length && ms >= tickAt[next]) {
        const b = tr.completedSince(upTo);
        upTo = b.upTo;
        h.add(now, 0.1, false, 5, undefined, 0, { bytes: b.bytes, peak: b.peak, k: b.k });
        next += 1;
      }
    }
    // un ultimo giro dopo che l'ultimo secondo è finito
    now += 2_000;
    const b = tr.completedSince(upTo);
    h.add(now, 0.1, false, 5, undefined, 0, { bytes: b.bytes, peak: b.peak, k: b.k });
    const bucket = (h.toJSON().hours[0]);
    expect(bucket.b).toBe(fed);
    expect(bucket.bk?.video).toBe(fed);
  });

  it('il primo giro conta solo l\'ultimo secondo finito', () => {
    let now = at(2026, 11, 4, 10, 0, 0);
    const tr = new NetTraffic(() => now);
    tr.bytes('chat', 'in', 300);
    now += 1_000;
    tr.bytes('chat', 'in', 200);
    now += 1_000;
    const b = tr.completedSince(0);
    expect(b.bytes).toBe(200);
    expect(b.k.chat).toBe(200);
    expect(b.upTo).toBe(Math.floor(now / 1000) - 1);
  });
});
