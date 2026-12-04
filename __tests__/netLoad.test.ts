// Carico della rete e stato dei colleghi per la schermata «Rete del team» (4/12/2026).
import {
  LoadHistory, NET_BRAKE_QUEUE, NET_MEDIUM, NET_SAMPLES, NET_TOP, PEER_SILENT_MS, bandOf, laneLoad, netLoad, peerHealth,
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
