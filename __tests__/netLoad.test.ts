// Carico della rete e stato dei colleghi per la schermata «Rete del team» (4/12/2026).
import {
  LoadHistory, NET_BRAKE_QUEUE, NET_MEDIUM, NET_SAMPLES, NET_TOP, PEAK_KEEP_MS, PEER_SILENT_MS, PeakHistory, bandOf, causeLines,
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

  it('lento se il suo telefono ha la coda lunga', () => {
    const stats = { q: [0, 0, 250, 0, 0, 0], w: 0, at: now - 5000 };
    expect(peerHealth({ ...base, stats }, now)).toMatchObject({ state: 'slow', why: 'il suo telefono ha la coda lunga' });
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

  it('salvato e ripreso: unisce i secchi, scarta i rotti e quelli troppo vecchi', () => {
    const a = new PeakHistory();
    a.add(at(0, 10), 0.9, false, 5, det(180));
    const saved = JSON.parse(JSON.stringify(a.toJSON()));
    const b = new PeakHistory();
    b.add(at(0, 10, 30), 0.3, false, 5);
    b.restore([...saved, { h: 'rotto' }, { h: at(0, 10) - PEAK_KEEP_MS - 3_600_000, peak: 1, at: 0, sum: 1, n: 1, jam: 0 }], at(0, 18));
    expect(b.size).toBe(1);
    const bar = b.bars('day', at(0, 18))[10];
    expect(bar).toMatchObject({ peak: 0.9, at: at(0, 10) });
    expect(bar.avg).toBeCloseTo(0.6);
    expect(bar.c?.q[2]).toBe(180);
  });
});
