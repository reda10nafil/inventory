// Motore della prova di velocità 13 con un collegamento finto: fasi, pacchetti, campioni, costo da fuori.
import { AWAY_BYTES, runSpeed, type SpeedLink } from '../utils/sync/speedRun';

const fake = (o: { modem?: boolean; unsupported?: boolean } = {}): SpeedLink & { probes: number; pieces: number } => {
  const l = {
    probes: 0, pieces: 0,
    modem: async (n: number) => (o.modem === false ? null : { host: '192.168.1.1', rtt: Array.from({ length: n }, (_, i) => (i === 3 ? null : 3 + (i % 3))) }),
    probe: async () => { l.probes += 1; await new Promise((r) => setTimeout(r, 2)); return 8; },
    flow: async (_dir: 'up' | 'down', f: { ms: number; max?: number; onSample: (s: { at: number; bytes: number }) => void }) => {
      if (o.unsupported) return { lost: 0, unsupported: true };
      const n = Math.min(f.max ?? 5, 5);
      for (let i = 0; i < n; i++) { await new Promise((r) => setTimeout(r, 5)); l.pieces += 1; f.onSample({ at: (i + 1) * 5, bytes: 60_000 }); }
      return { lost: 0, unsupported: false };
    },
  };
  return l;
};

describe('motore della prova 13', () => {
  it('nel negozio: modem, in arrivo, in partenza, numeri pieni', async () => {
    const link = fake();
    const updates: number[] = [];
    const r = await runSpeed({ view: 'shop', link, peer: 'a', peerName: 'il dispositivo di Anna', onUpdate: (p) => updates.push(p.phase) });
    expect(r.modem).toBe('192.168.1.1');
    expect(r.phases.map((p) => p.key)).toEqual(['modem', 'down', 'up']);
    expect(r.phases[1].label).toBe('Download: dal dispositivo di Anna a te…');
    expect(r.packets.filter((p) => p.phase === 0)).toHaveLength(10);
    expect(r.m.lost).toBeGreaterThan(0);
    expect(r.m.down).not.toBeNull();
    expect(r.m.up).not.toBeNull();
    expect(r.samples.every((s, i, a) => i === 0 || a[i - 1].at <= s.at)).toBe(true);
    expect(updates[updates.length - 1]).toBe(3);
  });

  it('senza modem si misura il collega; con l’app di prima in arrivo resta vuoto', async () => {
    const r = await runSpeed({ view: 'shop', link: fake({ modem: false, unsupported: true }), peer: 'a', peerName: 'Anna' });
    expect(r.modem).toBeNull();
    expect(r.phases[0].label).toBe('Ping a Anna…');
    expect(r.packets.filter((p) => p.phase === 0)).toHaveLength(10);
    expect(r.m.down).toBeNull();
    expect(r.phases[1].label).toContain("l'app di prima");
  });

  it('da fuori: al massimo 3 pezzi per verso, circa 120 KB', async () => {
    const link = fake();
    const r = await runSpeed({ view: 'away', link, peer: 'm', peerName: 'Marco' });
    expect(link.pieces).toBe(6);
    expect(r.packets.filter((p) => p.phase === 0)).toHaveLength(12);
    expect(AWAY_BYTES).toBeGreaterThan(100_000);
    expect(AWAY_BYTES).toBeLessThan(140_000);
  });

  it('senza collega nel negozio: solo il modem', async () => {
    const r = await runSpeed({ view: 'shop', link: fake(), peer: null, peerName: null });
    expect(r.m.rtt).not.toBeNull();
    expect(r.m.down).toBeNull();
    expect(r.samples).toHaveLength(0);
  });
});
