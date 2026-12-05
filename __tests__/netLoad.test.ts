// Carico della rete e stato dei colleghi per la schermata «Rete del team» (4/12/2026).
import {
  LoadHistory, NET_BRAKE_QUEUE, NET_MEDIUM, NET_SAMPLES, NET_TOP, PEAK_DAYS_KEEP_MS, PEAK_KEEP_MS, PEER_SILENT_MS, PeakHistory, bandOf, causeLines, chartTop,
  detailOf, laneLoad, laneLoads, netLoad, peerHealth,
} from '../utils/sync/metrics';
import { DEMO_CYCLE_S, demoView } from '../src/screens/team/netDemo';

const q = (urgent: number, photos = 0) => [0, 0, urgent, 0, 0, photos];

describe('carico della rete', () => {
  it('le fasce: leggero sotto 0,3, medio fino a 1, collo di bottiglia da 1', () => {
    expect(bandOf(0)).toBe('light');
    expect(bandOf(NET_MEDIUM - 0.01)).toBe('light');
    expect(bandOf(NET_MEDIUM)).toBe('medium');
    expect(bandOf(0.99)).toBe('medium');
    expect(bandOf(1)).toBe('jam');
  });

  it('prende il più alto tra coda e attesa; le foto non contano', () => {
    expect(netLoad({ queues: q(60, 400), oldest: 0, saturated: false })).toBeCloseTo(0.3);
    expect(netLoad({ queues: q(0), oldest: 500, saturated: false })).toBeCloseTo(0.5);
    expect(netLoad({ queues: q(20), oldest: 100, saturated: false })).toBeCloseTo(0.1);
  });

  it('il freno decide la linea rossa: acceso sta sopra, spento sta sotto', () => {
    // freno di internet con code corte: comunque collo di bottiglia
    expect(netLoad({ queues: q(5), oldest: 10, saturated: true })).toBe(1);
    expect(netLoad({ queues: q(300), oldest: 0, saturated: true })).toBeCloseTo(1.5);
    // al limite esatto il freno non scatta (in teamSync è «>»): resta sotto la linea
    expect(netLoad({ queues: q(NET_BRAKE_QUEUE), oldest: 0, saturated: false })).toBeLessThan(1);
  });

  it('corsie: 0-4 rispetto al freno, foto rispetto al loro tetto', () => {
    expect(laneLoad(2, 100)).toBeCloseTo(0.5);
    expect(laneLoad(5, 200)).toBeCloseTo(0.5);
  });
});

describe('LoadHistory', () => {
  it('tiene un campione al secondo, gli ultimi NET_SAMPLES, il più vecchio per primo', () => {
    const h = new LoadHistory();
    for (let s = 0; s < 70; s++) h.push({ at: s * 1000, total: s / 100, lanes: [0, 0, s, 0, 0, 0] });
    h.push({ at: 69_500, total: 2, lanes: [] }); // stesso secondo: sostituisce
    expect(h.size).toBe(NET_SAMPLES);
    const p = h.points();
    expect(p).toHaveLength(NET_SAMPLES);
    expect(p[0].x).toBe(-(NET_SAMPLES - 1));
    expect(p[p.length - 1].x).toBe(0);
    expect(p[0].total).toBeCloseTo(0.09);
    expect(p[p.length - 1].total).toBe(NET_TOP); // 2 tagliato al tetto
  });

  it('dove non ci sono ancora dati mette null', () => {
    const h = new LoadHistory();
    h.push({ at: 0, total: 0.2, lanes: [0, 0, 0.1, 0, 0, 0] });
    const p = h.points();
    expect(p[0].total).toBeNull();
    expect(p[p.length - 1]).toMatchObject({ total: 0.2, l2: 0.1 });
  });
});

describe('stato dei colleghi', () => {
  const now = 1_000_000;
  const base = { route: 'lan' as const, bridge: null, rttLan: 30, rttNet: 250, lastHeard: now - 1000, stats: null };

  it('bene sul Wi-Fi a 30 ms e su internet a 300 ms', () => {
    expect(peerHealth(base, now).state).toBe('ok');
    expect(peerHealth({ ...base, route: 'net', rttNet: 300 }, now).state).toBe('ok');
  });

  it('lento: soglia diversa per strada', () => {
    expect(peerHealth({ ...base, rttLan: 200 }, now).state).toBe('slow');
    expect(peerHealth({ ...base, route: 'net', rttNet: 900 }, now).state).toBe('slow');
  });

  it('lento se il suo dispositivo ha la coda lunga', () => {
    const stats = { q: [0, 0, 250, 0, 0, 0], w: 0, at: now - 5000 };
    expect(peerHealth({ ...base, stats }, now)).toMatchObject({ state: 'slow', why: 'il suo dispositivo ha la coda lunga' });
    // conto vecchio: non vale
    expect(peerHealth({ ...base, stats: { ...stats, at: now - 200_000 } }, now).state).toBe('ok');
  });

  it('fermo se non è collegato o non risponde', () => {
    expect(peerHealth({ ...base, route: null }, now).state).toBe('down');
    expect(peerHealth({ ...base, lastHeard: now - PEER_SILENT_MS - 1 }, now).state).toBe('down');
    expect(peerHealth({ ...base, route: null, bridge: 'x', rttNet: 400 }, now).state).toBe('ok');
  });
});

describe('dati simulati', () => {
  it('in un giro passano tutte e tre le fasce, e il rosso solo con il freno acceso', () => {
    const seen = new Set<string>();
    for (let s = 0; s < DEMO_CYCLE_S; s++) {
      const v = demoView(s * 1000);
      const l = netLoad(v);
      seen.add(bandOf(l));
      expect(bandOf(l) === 'jam').toBe(v.saturated);
      if (v.saturated) expect(v.photosWaiting).toBeGreaterThan(0);
    }
    expect([...seen].sort()).toEqual(['jam', 'light', 'medium']);
  });
});

describe('corsie e cause', () => {
  it('con il freno acceso la corsia delle foto sta sopra la linea rossa', () => {
    expect(laneLoads({ queues: [0, 0, 0, 0, 0, 2], saturated: true })[5]).toBe(1);
    expect(laneLoads({ queues: [0, 0, 0, 0, 0, 2], saturated: false })[5]).toBeLessThan(1);
  });

  it('le cause dicono freno, code, attesa, foto e cosa passava', () => {
    const d = detailOf({ queues: [0, 0, 150, 60, 0, 2], oldest: 1200, saturated: true, reason: '210 pacchetti in coda', photosWaiting: 12 },
      { products: 40, chat: 3 });
    const l = causeLines(d);
    expect(l[0]).toBe('Freno delle foto acceso: 210 pacchetti in coda.');
    expect(l[1]).toMatch(/^In coda 210 pacchetti \(105% del freno\)/);
    expect(l.join(' ')).toMatch(/1,2 s/);
    expect(l).toContain('Foto in attesa: 12.');
    expect(l[l.length - 1]).toMatch(/^Passavano: /);
  });

  it('rete ferma: code vuote', () => {
    expect(causeLines(detailOf({ queues: [0, 0, 0, 0, 0, 0], oldest: 0, saturated: false, reason: '', photosWaiting: 0 }, {})))
      .toEqual(['Code vuote: tutto partiva subito.', 'Sulla rete non passava niente.']);
  });
});

describe('storico dei picchi', () => {
  const day = new Date(2026, 11, 4, 0, 0, 0).getTime();
  const at = (d: number, h: number, m = 0) => day + d * 86_400_000 + h * 3_600_000 + m * 60_000;
  const det = (n: number) => detailOf({ queues: [0, 0, n, 0, 0, 0], oldest: 0, saturated: false, reason: '', photosWaiting: 0 });

  it('un secchio per ora: picco con il suo momento e il perché, media e secondi sopra la linea rossa', () => {
    const p = new PeakHistory();
    p.add(at(0, 10, 5), 0.2, false, 5, det(40));
    p.add(at(0, 10, 25), 1.2, true, 5, det(240));
    p.add(at(0, 10, 40), 0.4, false, 5);
    const b = p.bars('day', at(0, 18))[10];
    expect(b).toMatchObject({ has: true, peak: 1.2, at: at(0, 10, 25), jam: 5 });
    expect(b.avg).toBeCloseTo(0.6);
    expect(b.c?.q[2]).toBe(240);
    expect(p.bars('day', at(0, 18))[9].has).toBe(false);
  });

  it('barre: 24 ore, 7 giorni, 30 giorni', () => {
    const p = new PeakHistory();
    const now = at(0, 18);
    expect(p.bars('day', now)).toHaveLength(24);
    expect(p.bars('week', now)).toHaveLength(7);
    expect(p.bars('month', now)).toHaveLength(30);
  });

  it('i picchi più alti: nella settimana uno per giorno', () => {
    const p = new PeakHistory();
    p.add(at(-2, 9), 0.9, false, 5);
    p.add(at(-2, 15), 0.8, false, 5);
    p.add(at(-1, 11), 0.5, false, 5);
    p.add(at(0, 10), 0.7, false, 5);
    const now = at(0, 18);
    expect(p.top('week', now).map((b) => b.peak)).toEqual([0.9, 0.7, 0.5]);
    expect(p.top('day', now).map((b) => b.peak)).toEqual([0.7]);
  });

  it('salvato e ripreso: unisce i secchi, scarta i rotti, le ore troppo vecchie diventano giorni', () => {
    const a = new PeakHistory();
    a.add(at(0, 10), 0.9, false, 5, det(180));
    const saved = JSON.parse(JSON.stringify(a.toJSON()));
    const b = new PeakHistory();
    b.add(at(0, 10, 30), 0.3, false, 5);
    b.restore([...saved.hours, { h: 'rotto' }, { h: at(0, 10) - PEAK_KEEP_MS - 3_600_000, peak: 1, at: 0, sum: 1, n: 1, jam: 0 }], at(0, 18));
    expect(b.size).toBe(1);
    expect(b.daySize).toBe(1);
    const bar = b.bars('day', at(0, 18))[10];
    expect(bar).toMatchObject({ peak: 0.9, at: at(0, 10) });
    expect(bar.avg).toBeCloseTo(0.6);
    expect(bar.c?.q[2]).toBe(180);
  });

  // 8ª prova (4/12): «mesi e oltre» — le ore più vecchie di 31 giorni diventano giorni, tenuti 3 anni; vista «Anno»
  it('le ore più vecchie di 31 giorni diventano un secchio per giorno, con picco, media e lavoro', () => {
    const p = new PeakHistory();
    p.add(at(-40, 9), 0.2, false, 5, det(10), 7);
    p.add(at(-40, 15), 0.9, true, 5, det(90), 3);
    p.add(at(-40, 15, 10), 0.1, false, 5, undefined, 2);
    expect(p.size).toBe(2);
    p.add(at(0, 10), 0.3, false, 5, undefined, 1);
    expect(p.size).toBe(1);
    expect(p.daySize).toBe(1);
    const bars = p.bars('year', at(0, 18));
    expect(bars).toHaveLength(12);
    const nov = bars[9];
    expect(new Date(nov.start).getMonth()).toBe(9); // ottobre: 40 giorni prima del 4 dicembre
    expect(nov).toMatchObject({ has: true, peak: 0.9, at: at(-40, 15), w: 12, n: 3, jam: 5 });
    expect(nov.avg).toBeCloseTo(0.4);
    expect(nov.c?.q[2]).toBe(90);
    expect(bars[11]).toMatchObject({ has: true, peak: 0.3, w: 1 });
  });

  it('i giorni più vecchi di 3 anni se ne vanno', () => {
    const p = new PeakHistory();
    p.add(at(-1200, 10), 0.5, false, 5);
    p.add(at(-1000, 10), 0.5, false, 5);
    p.add(at(0, 10), 0.5, false, 5);
    expect(p.daySize).toBe(1);
    expect(PEAK_DAYS_KEEP_MS).toBeGreaterThan(1000 * 86_400_000);
  });

  it("nell'anno i picchi più alti sono al massimo uno per mese", () => {
    const p = new PeakHistory();
    p.add(at(-100, 10), 0.8, false, 5);
    p.add(at(-99, 10), 0.7, false, 5);
    p.add(at(-40, 10), 0.6, false, 5);
    p.add(at(0, 10), 0.5, false, 5);
    const top = p.top('year', at(0, 18)).map((b) => b.peak);
    expect(top).toEqual([0.8, 0.6, 0.5]);
  });

  it('salvato e ripreso nel formato nuovo; il formato di prima (solo ore) si legge ancora', () => {
    const a = new PeakHistory();
    a.add(at(-50, 10), 0.4, false, 5, undefined, 20);
    a.add(at(0, 10), 0.6, false, 5, undefined, 5);
    const saved = JSON.parse(JSON.stringify(a.toJSON()));
    expect(saved.v).toBe(2);
    const b = new PeakHistory();
    b.restore(saved, at(0, 18));
    expect(b.size).toBe(1);
    expect(b.daySize).toBe(1);
    expect(b.bars('year', at(0, 18)).reduce((s, x) => s + x.w, 0)).toBe(25);
    // formato di prima: un array di ore; un'ora di 40 giorni fa diventa un giorno invece di sparire
    const c = new PeakHistory();
    c.restore([{ h: at(-40, 10), peak: 0.5, at: at(-40, 10), sum: 0.5, n: 1, jam: 0 }, { h: at(0, 9), peak: 0.2, at: at(0, 9), sum: 0.2, n: 1, jam: 0 }], at(0, 18));
    expect(c.size).toBe(1);
    expect(c.daySize).toBe(1);
    expect(c.bars("year", at(0, 18))[9]).toMatchObject({ has: true, peak: 0.5, w: 0 });
  });

  it('il giorno della settimana con più lavoro, in media sui giorni misurati', () => {
    const p = new PeakHistory();
    // tre settimane: il giorno «day+0» (venerdì 4/12) con più lavoro
    for (let wk = 2; wk >= 0; wk -= 1) {
      p.add(at(-7 * wk - 1, 10), 0.1, false, 5, undefined, 10);
      p.add(at(-7 * wk, 10), 0.1, false, 5, undefined, 50);
    }
    const w = p.weekdays('month', at(0, 18));
    const fri = new Date(at(0, 10)).getDay();
    expect(w.avg[fri]).toBe(50);
    expect(w.days[fri]).toBe(3);
    expect(w.avg.indexOf(Math.max(...w.avg))).toBe(fri);
  });

  it('la scala del grafico si adatta: picchi piccoli si vedono, vicino alla linea rossa la comprende', () => {
    expect(chartTop([])).toBe(NET_TOP);
    expect(chartTop([0.01, 0.07])).toBeCloseTo(0.1);
    expect(chartTop([0.2])).toBeCloseTo(0.26);
    expect(chartTop([0.85])).toBeGreaterThan(1);
    expect(chartTop([3])).toBe(NET_TOP);
  });
});

describe('PeakHistory: byte per i grafici lunghi (4/12 sera)', () => {
  const k = (video: number) => ({ mod: 100, foto: 0, video, chat: 0, ctrl: 0 });
  it('tiene byte, secondo più carico e tipi, e li dà per tratti', () => {
    const h = new PeakHistory();
    const t0 = new Date(2026, 11, 4, 10, 0, 0).getTime();
    h.add(t0, 0.2, false, 5, undefined, 1, { bytes: 5_000_100, peak: 3_000_000, k: k(5_000_000) });
    h.add(t0 + 5_000, 0.1, false, 5, undefined, 0, { bytes: 100, peak: 100, k: k(0) });
    const [p, empty] = h.traffic(t0, 3_600_000, 2);
    expect(p.has).toBe(true);
    expect(p.bps).toBeCloseTo(5_000_200 / 10);
    expect(p.peak).toBe(3_000_000);
    expect(p.k.video).toBeCloseTo(500_000);
    expect(empty.has).toBe(false);
  });
  it('i byte sopravvivono al salvataggio e le ore vecchie senza byte restano valide', () => {
    const h = new PeakHistory();
    const t0 = new Date(2026, 11, 4, 10, 0, 0).getTime();
    h.add(t0, 0.2, false, 5, undefined, 1, { bytes: 1_000, peak: 1_000, k: k(0) });
    const back = new PeakHistory();
    back.restore(JSON.parse(JSON.stringify(h.toJSON())), t0 + 60_000);
    expect(back.traffic(t0, 3_600_000, 1)[0].bps).toBeCloseTo(200);
    const old = new PeakHistory();
    old.restore({ v: 2, hours: [{ h: t0, peak: 0.1, at: t0, sum: 0.1, n: 1, jam: 0 }], days: [] }, t0 + 60_000);
    expect(old.size).toBe(1);
    expect(old.traffic(t0, 3_600_000, 1)[0].has).toBe(false);
  });
});
