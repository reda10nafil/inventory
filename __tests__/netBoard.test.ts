import {
  agoText, boardDevices, cloudShare, connectedMap, laneRows, linkedCount, moveRows, moveScale, msText, nodeDetail, stateCounts,
  type BoardPeer,
} from '../utils/sync/netBoard';
import type { Arrival } from '../utils/sync/metrics';

const now = 1_000_000_000;
const names: Record<string, string> = { a: 'Anna', b: 'Bruno', c: 'Chiara', d: 'Davide' };
const nameOf = (id: string) => names[id] ?? `Collega ${id}`;
const peer = (id: string, o: Partial<BoardPeer> = {}): BoardPeer => ({ id, route: 'lan', bridge: null, rttLan: 9.1, rttNet: null, lastHeard: now - 1000, lastData: now - 40_000, stats: null, ...o });

describe('tavola 20: numeri delle schede', () => {
  it('millisecondi con la virgola e «—» se manca', () => {
    expect(msText(2.84)).toBe('2,8 ms');
    expect(msText(39.04)).toBe('39,0 ms');
    expect(msText(142.4)).toBe('142 ms');
    expect(msText(1234)).toBe('1.234 ms');
    expect(msText(null)).toBe('—');
    expect(msText(0)).toBe('0,0 ms');
  });

  it('quanto tempo fa', () => {
    expect(agoText(0, now)).toBe('mai');
    expect(agoText(now - 500, now)).toBe('adesso');
    expect(agoText(now - 12_000, now)).toBe('12 s fa');
    expect(agoText(now - 180_000, now)).toBe('3 min fa');
    expect(agoText(now - 3_600_000, now)).toBe('1 ora fa');
  });

  it('chi è collegato: gruppi, stato vero, ping sotto il nome', () => {
    const devs = boardDevices([
      peer('a'),
      peer('b', { route: 'net', rttLan: null, rttNet: 231 }),
      peer('c', { route: null, bridge: 'a', rttLan: null }),
      peer('d', { route: null, rttLan: null, lastHeard: now - 7_200_000 }),
      peer('e', { rttLan: 186 }),
      peer('f', { lastHeard: now - 20_000 }),
    ], nameOf, now);
    expect(devs.map((d) => [d.group, d.state, d.under])).toEqual([
      ['lan', 'ok', '9,1 ms'], ['net', 'ok', '231 ms'], ['bridge', 'ok', 'ponte'], ['off', 'down', 'fermo'], ['lan', 'slow', '186 ms'], ['lan', 'down', 'fermo'],
    ]);
    expect(linkedCount(devs)).toBe('5 su 6');
    expect(stateCounts(devs).map((s) => s.text)).toEqual(['3 bene', '1 lento', '2 fermo']);
  });

  it('il Wi-Fi di un collega vale solo se il suo conto è recente', () => {
    const wl: [number, number, number, number, number, number] = [5, 866, 866, 5180, 82, 5];
    const [fresh, old] = boardDevices([peer('a', { stats: { q: [0], w: 0, at: now - 10_000, wl } }), peer('b', { stats: { q: [0], w: 0, at: now - 200_000, wl } })], nameOf, now);
    expect(fresh.link).toBe(866);
    expect(old.link).toBeNull();
  });

  it('la mappa regge dieci e più dispositivi: quattro per riga, nessun punto sopra un altro', () => {
    const many = Array.from({ length: 14 }, (_, i) => peer(`p${i}`, i >= 9 ? { route: 'net', rttNet: 200 } : {}));
    many.push(peer('off1', { route: null, rttLan: null }));
    const devs = boardDevices(many, nameOf, now);
    const m = connectedMap(devs, { link: 780, ping: '2,8 ms', cloud: '—', where: 'lan' });
    const devNodes = m.nodes.filter((n) => n.kind === 'dev');
    expect(devNodes).toHaveLength(15);
    // il mio dispositivo sta con gli altri della rete locale, per primo
    const tu = m.nodes.find((n) => n.id === 'tu')!;
    expect(tu.kind).toBe('me');
    expect(tu.y).toBe(devNodes[0].y);
    expect(m.nodes.find((n) => n.id === 'modem')!.name).toBe('Rete locale');
    const spots = new Set(m.nodes.map((n) => `${n.x}:${n.y}`));
    expect(spots.size).toBe(m.nodes.length);
    const rows = new Map<number, number>();
    devNodes.forEach((n) => rows.set(n.y, (rows.get(n.y) ?? 0) + 1));
    expect(Math.max(...rows.values())).toBeLessThanOrEqual(4);
    expect(Math.max(...m.nodes.map((n) => n.y))).toBeLessThan(m.height);
    expect(m.nodes.every((n) => n.x - n.r >= 0 && n.x + n.r <= 340)).toBe(true);
    const few = connectedMap(boardDevices([peer('a')], nameOf, now), { link: null, ping: '—', cloud: '—', where: 'net' });
    expect(few.height).toBeLessThan(m.height);
  });

  it('il modem: standard e massimo dai collegamenti letti, ping solo dalla prova di velocità', () => {
    const wl: [number, number, number, number, number, number] = [5, 866, 866, 5180, 82, 5];
    const peers = [peer('a', { stats: { q: [0], w: 0, at: now - 1000, wl } })];
    const devs = boardDevices(peers, nameOf, now);
    const none = nodeDetail('modem', { devs, peers, me: null, runs: { shop: null, away: null }, netRate: 40, now, nameOf });
    expect(none.rows).toContainEqual(['Massimo visto', '866 Mbit/s, 5 GHz']);
    expect(none.rows).toContainEqual(['Ping al modem', '— fai la prova di velocità']);
    const run = { when: now - 120_000, m: { down: 6.7, up: 11, rtt: 4.7, load: 96, jit: 1.5, lost: 0 }, peerName: 'Anna' };
    const withRun = nodeDetail('modem', { devs, peers, me: null, runs: { shop: run, away: null }, netRate: 40, now, nameOf });
    expect(withRun.rows).toContainEqual(['Ping al modem', '4,7 ms (prova di velocità, 2 min fa)']);
    const cloud = nodeDetail('cloud', { devs, peers, me: null, runs: { shop: null, away: { ...run, m: { ...run.m, rtt: 225 } } }, netRate: 40, now, nameOf });
    expect(cloud.rows[0]).toEqual(['Ping dal cloud', '— fai la prova dal cloud']);
  });

  it('quota del cloud: 100 × 0,8 / 2 / dispositivi sul cloud, contata due messaggi a pacchetto', () => {
    expect(cloudShare(20, 100)).toBeCloseTo(0.4);
    expect(cloudShare(40, 100)).toBeCloseTo(0.8);
    expect(cloudShare(5, 0)).toBe(0);
  });

  it('corsie: parole dell\'app e attesa «—» se negli ultimi 10 minuti non è passato niente', () => {
    const rows = laneRows([0, 0, 3, 0, 0, 7], [{ lane: 2, wait: { n: 4, p50: 12.3, p95: 40, max: 50 } }], true);
    expect(rows.map((r) => [r.name, r.word, r.wait])).toEqual([
      ['Controllo', 'libera', '—'], ['Schede e Cronologia', '3 in coda', '12,3 ms'], ['Chat', 'libera', '—'], ['Recupero', 'libera', '—'], ['Foto e video', 'aspettano', '—'],
    ]);
  });

  it('come viaggia: le modifiche vere arrivate, tappa per tappa, dalla più nuova', () => {
    const a = (at: number, over: Partial<Arrival> = {}): Arrival => ({ at, peer: 'a', via: 'lan', sender: 15, net: 20, wait: 2, open: 1, apply: 6, screen: 10, total: 54, n: 1, ...over });
    const rows = moveRows([a(1), a(2, { via: 'net', net: null, total: 380, n: 3 })], nameOf);
    expect(rows[0].title).toBe('3 modifiche da Anna');
    expect(rows[0].road).toBe('Cloud');
    expect(rows[0].stages[1].text).toBe('—');
    expect(rows[0].note).toContain('non è ancora misurato');
    expect(rows[1].stages.map((s) => s.from)).toEqual([0, 15, 35, 37, 38, 44]);
    expect(rows[1].fast).toBe(true);
    expect(moveScale(rows)).toBe(400);
    expect(moveScale([])).toBe(200);
  });
  it('dove sta davvero: un telefono del negozio resta nella rete locale anche se io lo sento dal cloud', () => {
    const devs = boardDevices([
      peer('a', { route: 'net', rttLan: null, rttNet: 298, stats: { q: [0], w: 0, at: now - 5_000, rt: [['x', 60, 0], ['me', 298, 1]] } }),
      peer('b', { route: 'net', rttLan: null, rttNet: 250, stats: { q: [0], w: 0, at: now - 5_000, rt: [['me', 250, 1]] } }),
      peer('c', { route: 'net', rttLan: null, rttNet: 250, stats: { q: [0], w: 0, at: now - 200_000, rt: [['x', 60, 0]] } }),
    ], nameOf, now);
    expect(devs.map((d) => [d.group, d.place])).toEqual([['net', 'lan'], ['net', 'net'], ['net', 'net']]);
    const m = connectedMap(devs, { link: null, ping: '—', cloud: '—', where: 'net' });
    const y = (id: string) => m.nodes.find((n) => n.id === id)!.y;
    expect(y('a')).toBeLessThan(y('cloud'));
    expect(y('b')).toBeGreaterThan(y('cloud'));
    expect(y('tu')).toBe(y('b'));
    const modem = nodeDetail('modem', { devs, peers: [], me: null, runs: { shop: null, away: null }, netRate: 40, now, nameOf });
    expect(modem.rows).toContainEqual(['Sulla rete locale', '1 dispositivo']);
  });
});
