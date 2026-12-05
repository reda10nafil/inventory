// Prova di velocità 13 (4/12 notte): soglie, riassunto, potenza del modem, consigli, collegamento dei colleghi.
import {
  advice, bandOfFreq, delta, fiveGhzGuess, flowMbps, judge, linkOfWire, modemPower, parseHistory, pushHistory, speedSeries,
  stdName, summarize, wireLinkOf, type Device, type Phase, type SpeedRun, type WifiLink,
} from '../utils/sync/speedReport';
import { parseStats } from '../utils/sync/wire';

const link = (o: Partial<WifiLink>): WifiLink => ({ std: null, link: null, tx: null, rx: null, maxTx: null, maxRx: null, freq: null, rssi: null, signal: null, can: [], g5: false, g6: false, ...o });
const PH: Phase[] = [
  { key: 'modem', label: '', short: 'Modem', a: 0, b: 1500 },
  { key: 'down', label: '', short: 'In arrivo', a: 1500, b: 4500 },
  { key: 'up', label: '', short: 'In partenza', a: 4500, b: 7500 },
];

describe('prova di velocità 13', () => {
  it('colori con le soglie della tavola', () => {
    expect(judge('down', 'shop', 14)).toBe('good');
    expect(judge('down', 'shop', 5)).toBe('mid');
    expect(judge('down', 'shop', 2)).toBe('bad');
    expect(judge('rtt', 'shop', 3.8)).toBe('good');
    expect(judge('rtt', 'away', 900)).toBe('bad');
    expect(judge('lost', 'shop', 2)).toBe('mid');
  });

  it('confronto con la prova di prima', () => {
    expect(delta('down', 'shop', 14.2, 12.8)).toEqual({ text: '+1,4 da prima', better: true });
    expect(delta('rtt', 'shop', 5, 4)).toEqual({ text: '+1,0 da prima', better: false });
    expect(delta('up', 'shop', 11.4, 11.4).better).toBeNull();
    expect(delta('up', 'shop', 11.4, null).text).toBe('prima prova');
  });

  it('riassunto: mediana a rete ferma, sotto carico, variazione, persi, velocità', () => {
    const packets = [
      { i: 0, at: 100, phase: 0, rtt: 4 }, { i: 1, at: 200, phase: 0, rtt: 3 }, { i: 2, at: 300, phase: 0, rtt: 5 },
      { i: 3, at: 2000, phase: 1, rtt: 20 }, { i: 4, at: 2100, phase: 1, rtt: null }, { i: 5, at: 5000, phase: 2, rtt: 30 },
    ];
    // 1 MB in arrivo in 1 s dall'inizio della fase: 8 Mbit/s
    const samples = [{ at: 2000, bytes: 500_000, dn: true }, { at: 2500, bytes: 500_000, dn: true }, { at: 5500, bytes: 250_000, dn: false }];
    const m = summarize(PH, packets, samples);
    expect(m.rtt).toBe(4);
    expect(m.load).toBe(30);
    expect(m.jit).toBe(1.5);
    expect(m.lost).toBe(16.7);
    expect(m.down).toBe(8);
    expect(m.up).toBe(2);
    expect(flowMbps([], true, 0)).toBeNull();
  });

  it('la velocità nel tempo, per il grafico', () => {
    const s = Array.from({ length: 10 }, (_, i) => ({ at: 1600 + i * 100, bytes: 60_000, dn: true }));
    const pts = speedSeries(s, 1500, 4500);
    expect(pts.length).toBeGreaterThan(5);
    expect(pts.every((p) => p.dn)).toBe(true);
    expect(Math.max(...pts.map((p) => p.v))).toBeCloseTo(4.8, 1);
  });

  it('standard e banda', () => {
    expect(stdName(6)).toBe('Wi-Fi 6');
    expect(stdName(8)).toBe('Wi-Fi 7');
    expect(stdName(-1)).toBeNull();
    expect(bandOfFreq(2437)).toBe('2,4 GHz');
    expect(bandOfFreq(5180)).toBe('5 GHz');
    expect(bandOfFreq(6115)).toBe('6 GHz');
  });

  it('il collegamento viaggia corto e torna uguale, anche dentro le statistiche', () => {
    const l = link({ std: 6, rx: 1201, maxRx: 1201, freq: 5180, signal: 82, can: [8, 6, 5, 4] });
    const w = wireLinkOf(l)!;
    expect(w).toEqual([6, 1201, 1201, 5180, 82, 8]);
    const back = linkOfWire(w)!;
    expect(back.std).toBe(6);
    expect(back.maxRx).toBe(1201);
    expect(back.can).toEqual([8]);
    expect(parseStats({ q: [0], w: 0, o: 0, i: 0, rt: [], wl: w })?.wl).toEqual(w);
    expect(parseStats({ q: [0], w: 0, o: 0, i: 0, rt: [], wl: [1, 2] })?.wl).toBeUndefined();
    // da quanto l'ha sentito (5/12 sera): facoltativo, l'app di prima non lo manda
    expect(parseStats({ q: [0], w: 0, o: 0, i: 0, rt: [['abcdefghijk', 60, 0, 4], ['bcdefghijkl', 200, 1]] })?.rt).toEqual([['abcdefghijk', 60, 0, 4], ['bcdefghijkl', 200, 1]]);
  });

  it('potenza del modem: il migliore visto dal team, per banda', () => {
    const devs: Device[] = [
      { id: 'me', name: 'Tu', me: true, link: link({ std: 6, rx: 1201, maxRx: 1201, freq: 5180, signal: 82 }) },
      { id: 'a', name: 'dispositivo di Anna', me: false, link: link({ std: 4, link: 72, maxRx: 72, freq: 2437, signal: 41, can: [5] }) },
    ];
    const m = modemPower(devs);
    expect(m.max).toBe(1201);
    expect(m.std).toBe(6);
    expect(m.band).toBe('5 GHz');
    expect(m.byBand['2,4 GHz']).toBe(72);
    expect(fiveGhzGuess(devs[1], m)).toBe(866);
  });

  it('consigli dalle misure vere', () => {
    const devs: Device[] = [
      { id: 'me', name: 'Tu', me: true, link: link({ std: 6, rx: 1201, maxRx: 1201, freq: 5180, signal: 82 }) },
      { id: 'a', name: 'dispositivo di Anna', me: false, link: link({ std: 4, link: 72, freq: 2437, signal: 41, can: [5] }) },
    ];
    const run = (view: 'shop' | 'away', m: Partial<SpeedRun['m']>): SpeedRun => ({ view, when: 0, phases: PH, samples: [], packets: [], peer: 'a', peerName: 'Anna', modem: null, m: { down: null, up: null, rtt: null, load: null, jit: null, lost: null, ...m } });
    const adv = advice({ shop: run('shop', { rtt: 3.8, load: 12, down: 14 }), away: run('away', { rtt: 190, down: 2.4, up: 1.6 }), devices: devs });
    const keys = adv.map((a) => a.key);
    expect(keys).toEqual(['band-a', 'near-a', 'modem', 'away']);
    expect(adv[0].title).toBe('Porta il dispositivo di Anna sui 5 GHz');
    // risposta che sale molto sotto carico: niente «va bene», ma il consiglio della coda
    const q = advice({ shop: run('shop', { rtt: 4, load: 120 }), away: null, devices: [] });
    expect(q.map((a) => a.key)).toEqual(['queue']);
    expect(q[0].tone).toBe('bad');
  });

  it('storico: le ultime 8 prove', () => {
    let h = parseHistory('rotto');
    for (let i = 0; i < 10; i++) h = pushHistory(h, { view: 'shop', when: i, phases: [], samples: [], packets: [], peer: null, peerName: null, modem: null, m: { down: i, up: null, rtt: null, load: null, jit: null, lost: null } });
    expect(h).toHaveLength(8);
    expect(h[7].m.down).toBe(9);
    expect(parseHistory(JSON.parse(JSON.stringify(h)))).toHaveLength(8);
  });
});
