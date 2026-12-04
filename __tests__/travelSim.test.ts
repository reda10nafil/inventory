import { kindOf, stateOf, travelSim, TRAVEL_CHUNK, TRAVEL_NET, TRAVEL_SEAL, TRAVEL_WIFI, TRAVEL_WINDOW, whoUnit, fmtMs, fmtBytes } from '../utils/sync/travelSim';

const ok = TRAVEL_WIFI[0];

describe('travelSim (schermata 16)', () => {
  it('una modifica da sola parte subito e arriva in pochi ms', () => {
    const r = travelSim([kindOf('mod')], ok, false);
    const it = r.items[0];
    const u = it.units[0];
    expect(u.tw).toBeCloseTo(1.2, 3);
    expect(u.wait).toBe(0);
    expect(u.ta).toBeCloseTo(1.2 + 420 / ok.rate + ok.lat, 5);
    expect(u.tx).toBeCloseTo(u.ta + 2, 5);
    expect(stateOf(u, 0)).toBe(0);
    expect(stateOf(u, u.tw + 0.01)).toBe(2);
    expect(stateOf(u, u.tx + 1)).toBe(4);
  });

  it('un video va a pezzi del motore, con la finestra, e la modifica aspetta al massimo un pezzo', () => {
    const r = travelSim([kindOf('video'), kindOf('mod')], ok, false);
    const v = r.items[0];
    expect(v.units).toHaveLength(Math.ceil(7_000_000 / TRAVEL_CHUNK));
    expect(v.units[0].size).toBe(TRAVEL_CHUNK + TRAVEL_SEAL);
    // il pezzo 49 non parte prima che il primo sia sul Wi-Fi
    expect(v.units[TRAVEL_WINDOW].ready).toBeGreaterThanOrEqual(v.units[0].tw);
    const m = r.items[1].units[0];
    expect(m.wait).toBeLessThanOrEqual((TRAVEL_CHUNK + TRAVEL_SEAL) / ok.rate + 1e-6);
    expect(m.tx).toBeLessThan(v.tx1);
    expect(v.letPass).toBeGreaterThan(0);
    expect(v.sigPass).toBeGreaterThan(0);
    expect(r.end).toBeGreaterThanOrEqual(v.done);
  });

  it('la corsia più bassa passa prima: la modifica prima della chat partita insieme', () => {
    const r = travelSim([kindOf('chat'), kindOf('mod')], TRAVEL_WIFI[2], false);
    const chat = r.items[0].units[0];
    const mod = r.items[1].units[0];
    expect(chat.lane).toBeGreaterThan(mod.lane);
    expect(r.items.every((it) => Number.isFinite(it.tx1))).toBe(true);
  });

  it('da fuori le foto non partono e le buste passano dal cloud', () => {
    const r = travelSim([kindOf('foto'), kindOf('mod'), kindOf('call')], ok, true);
    expect(r.items).toHaveLength(2);
    expect(r.items[0].blocked).toBe(true);
    expect(r.items[0].units).toHaveLength(0);
    expect(r.items[1].units[0].ta).toBeGreaterThan(TRAVEL_NET.lat);
  });

  it('parole e numeri in italiano', () => {
    const r = travelSim([kindOf('big')], ok, false);
    expect(whoUnit(r.items[0].units[2])).toBe('il pezzo 3 della foto grande');
    expect(whoUnit(r.ctl[0])).toBe('un segnale di controllo');
    expect(fmtMs(0.5)).toBe('0,50 ms');
    expect(fmtMs(1500)).toBe('1,50 s');
    expect(fmtBytes(1_800_000)).toBe('1,8 MB');
  });
});
