// Motore della prova di velocità 13 con un collegamento finto: fasi, pacchetti, campioni, costo da fuori.
import { AWAY_ALONE_BYTES, AWAY_BYTES, AWAY_ECHO_BYTES, DEAD_AFTER, WHY, peerLap, runSpeed, type SpeedLink } from '../utils/sync/speedRun';
import { pushHistory, sameKind } from '../utils/sync/speedReport';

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
    // il motivo è scritto, e le fasi saltate sono segnate
    expect(r.why?.down).toBe(WHY.noPeerShop);
    expect(r.why?.up).toBe(WHY.noPeerShop);
    expect(r.why?.rtt).toBeUndefined();
    expect(r.phases.map((p) => !!p.skipped)).toEqual([false, true, true]);
  });

  it('un collega che non risponde ferma la prova dopo 3 pacchetti e non conta come pacchetti persi', async () => {
    const link = { ...fake({ modem: false }), probes: 0, probe: async () => { link.probes += 1; return null; } };
    const r = await runSpeed({ view: 'away', link, peer: 'm', peerName: 'dispositivo di Marco' });
    expect(link.probes).toBe(DEAD_AFTER);
    expect(r.dead).toBe(true);
    expect(r.m.lost).toBeNull();
    expect(r.m.rtt).toBeNull();
    expect(r.samples).toHaveLength(0);
    expect(r.why?.lost).toBe("Il dispositivo di Marco non ha risposto da remoto a 3 pacchetti di fila: ha l'app chiusa o internet spento");
    expect(r.phases[1].skipped && r.phases[2].skipped).toBe(true);
  });

  it('senza modem e senza collega dice perché manca il ping', async () => {
    const r = await runSpeed({ view: 'shop', link: fake({ modem: false }), peer: null, peerName: null });
    expect(r.m.rtt).toBeNull();
    expect(r.why?.rtt).toBe(WHY.noModem);
    expect(r.phases[0].skipped).toBe(true);
  });

  it("con l'app di prima il motivo del download mancante è scritto", async () => {
    const r = await runSpeed({ view: 'shop', link: fake({ unsupported: true }), peer: 'a', peerName: 'Anna' });
    expect(r.why?.down).toBe("Anna ha una versione precedente dell'app: il download non si misura");
  });
});

describe('cloud da soli', () => {
  const cloud = (o: { silent?: boolean; peer?: 'ok' | 'dead' } = {}): SpeedLink & { echoes: number } => {
    const l = {
      echoes: 0,
      modem: async () => null,
      probe: async () => (o.peer === 'ok' ? 180 : null),
      flow: async (_d: 'up' | 'down', f: { max?: number; onSample: (s: { at: number; bytes: number }) => void }) => { for (let i = 0; i < (f.max ?? 3); i++) f.onSample({ at: (i + 1) * 40, bytes: 19_000 }); return { lost: 0, unsupported: false }; },
      cloud: async (n: number) => { l.echoes += n; return { rtt: Array.from({ length: n }, (_, i) => (o.silent ? null : 60 + i)) }; },
      cloudFlow: async (f: { size: number; max: number; onSample: (s: { at: number; bytes: number }) => void }) => { for (let i = 0; i < f.max; i++) f.onSample({ at: (i + 1) * 100, bytes: f.size }); return { lost: 0 }; },
    };
    return l;
  };

  it('senza colleghi misura il cloud: ping pieno e una velocità di andata e ritorno', async () => {
    const r = await runSpeed({ view: 'away', link: cloud(), peer: null, peerName: null });
    expect(r.cloud).toBe(true);
    expect(r.phases[0].skipped).toBeUndefined();
    expect(r.m.rtt).not.toBeNull();
    expect(r.m.lost).toBe(0);
    expect(r.echoMbps).toBeGreaterThan(0);
    expect(r.m.down).toBeNull();
    expect(r.why?.down).toBe(WHY.noPeerAway);
    expect(r.phases[1].short).toBe('Cloud');
    expect(r.phases[2].skipped).toBe(true);
  });

  it('un collega da remoto che non risponde non svuota i numeri del cloud', async () => {
    const r = await runSpeed({ view: 'away', link: cloud({ peer: 'dead' }), peer: 'm', peerName: 'dispositivo di Marco' });
    expect(r.dead).toBeUndefined();
    expect(r.m.rtt).not.toBeNull();
    expect(r.m.lost).toBe(0);
    expect(r.why?.down).toBe(WHY.dead('Il dispositivo di Marco', 'away'));
    expect(r.phases[1].skipped).toBe(true);
    expect(r.echoMbps).toBeUndefined();
  });

  it('col collega da remoto misura download e upload, e i pacchetti piccoli restano sul cloud', async () => {
    const link = cloud({ peer: 'ok' });
    const r = await runSpeed({ view: 'away', link, peer: 'm', peerName: 'dispositivo di Marco' });
    expect(r.m.down).not.toBeNull();
    expect(r.m.up).not.toBeNull();
    expect(r.why?.down).toBeUndefined();
  });

  it('lo storico ricorda che il ping è quello del cloud: non si confronta con le prove di prima', async () => {
    const r = await runSpeed({ view: 'away', link: cloud(), peer: null, peerName: null });
    const h = pushHistory([{ when: 1, m: r.m, peerName: 'dispositivo di Anna' }], r);
    expect(h[1].cloud).toBe(true);
    expect(sameKind(h[0], r)).toBe(false);
    expect(sameKind(h[1], r)).toBe(true);
    // costo detto nella conferma: da soli meno di 100 KB, con un collega circa 10 KB in più di prima
    expect(AWAY_ALONE_BYTES).toBeLessThan(100_000);
    expect(AWAY_ECHO_BYTES).toBeLessThan(12_000);
    expect(AWAY_BYTES + AWAY_ECHO_BYTES).toBeLessThan(140_000);
  });

  it('cloud muto o spento: lo dice e salta il resto', async () => {
    const r = await runSpeed({ view: 'away', link: cloud({ silent: true }), peer: null, peerName: null });
    expect(r.m.rtt).toBeNull();
    expect(r.why?.rtt).toBe(WHY.cloudSilent);
    expect(r.why?.down).toBe(WHY.cloudSilent);
    expect(r.phases[1].skipped).toBe(true);
    const off = await runSpeed({ view: 'away', link: { modem: async () => null, probe: async () => null, flow: async () => ({ lost: 0, unsupported: false }) }, peer: null, peerName: null });
    expect(off.why?.rtt).toBe(WHY.cloudOff);
  });
});

describe('giro dei colleghi', () => {
  it('ping di mezzo e peggiore, download e upload sulla rete locale', async () => {
    const seq = [9, 30, 7, null, 12];
    let n = 0;
    const link = { ...fake(), probe: async () => (n < seq.length ? seq[n++] : 8) };
    const lap = await peerLap({ link, view: 'shop', name: 'dispositivo di Anna', flowMs: 1000 });
    expect(lap).toMatchObject({ rtt: 12, worst: 30, sent: 5, lost: 1, why: null });
    expect(lap.down).not.toBeNull();
    expect(lap.up).not.toBeNull();
  });

  it('da remoto solo il ping; chi non risponde si lascia dopo 3 pacchetti, col motivo', async () => {
    const link = fake();
    const a = await peerLap({ link, view: 'away', name: 'Marco' });
    expect(a.rtt).toBe(8);
    expect(a.down).toBeNull();
    expect(link.pieces).toBe(0);
    let tries = 0;
    const b = await peerLap({ link: { ...fake(), probe: async () => { tries += 1; return null; } }, view: 'shop', name: 'dispositivo di Marco' });
    expect(tries).toBe(DEAD_AFTER);
    expect(b.why).toBe("Il dispositivo di Marco non ha risposto sulla rete locale a 3 pacchetti di fila: ha l'app chiusa o è uscito dalla rete");
  });
});
