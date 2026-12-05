import {
  agoText, boardDevices, cloudShare, connectedMap, laneRows, linkedCount, moveRows, moveScale, msText, nodeDetail, pairRtt, stateCounts, TEAM_HEARD_MS,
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
    // collegati = non fermi (5/12 sera)
    expect(linkedCount(devs)).toBe('4 su 6');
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
    const m = connectedMap(devs, { link: 780, where: 'lan' });
    const devNodes = m.nodes.filter((n) => n.kind === 'dev');
    expect(devNodes).toHaveLength(15);
    // il mio dispositivo sta con gli altri della rete locale, per primo
    const tu = m.nodes.find((n) => n.id === 'tu')!;
    expect(tu.kind).toBe('me');
    // sotto «Tu» nessun numero: il ping della prova di velocità sembrava dal vivo (5/12 sera)
    expect(tu.value).toBe('');
    expect(tu.y).toBe(devNodes[0].y);
    expect(m.nodes.find((n) => n.id === 'modem')!.name).toBe('Rete locale');
    const spots = new Set(m.nodes.map((n) => `${n.x}:${n.y}`));
    expect(spots.size).toBe(m.nodes.length);
    const rows = new Map<number, number>();
    devNodes.forEach((n) => rows.set(n.y, (rows.get(n.y) ?? 0) + 1));
    expect(Math.max(...rows.values())).toBeLessThanOrEqual(4);
    expect(Math.max(...m.nodes.map((n) => n.y))).toBeLessThan(m.height);
    expect(m.nodes.every((n) => n.x - n.r >= 0 && n.x + n.r <= 340)).toBe(true);
    const few = connectedMap(boardDevices([peer('a')], nameOf, now), { link: null, where: 'net' });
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
    const m = connectedMap(devs, { link: null, where: 'net' });
    const y = (id: string) => m.nodes.find((n) => n.id === id)!.y;
    expect(y('a')).toBeLessThan(y('cloud'));
    expect(y('b')).toBeGreaterThan(y('cloud'));
    expect(y('tu')).toBe(y('b'));
    const modem = nodeDetail('modem', { devs, peers: [], me: null, runs: { shop: null, away: null }, netRate: 40, now, nameOf });
    expect(modem.rows).toContainEqual(['Sulla rete locale', '1 dispositivo']);
  });
  it('ping della coppia: lo stesso numero su tutti e due i dispositivi', () => {
    // S25 (s) e Poco (p): ognuno ha detto all'altro il suo ping nell'ultimo conto
    const fromS = peer('p', { rttLan: 116, told: { ms: 116, via: 0, at: now - 8_000 }, stats: { q: [0], w: 0, at: now - 20_000, rt: [['s', 68, 0, 1]] } });
    const fromP = peer('s', { rttLan: 61, told: { ms: 68, via: 0, at: now - 20_000 }, stats: { q: [0], w: 0, at: now - 8_000, rt: [['p', 116, 0, 2]] } });
    const [onS] = boardDevices([fromS], nameOf, now, 's');
    const [onP] = boardDevices([fromP], nameOf, now, 'p');
    expect(onS.rtt).toBe(68);
    expect(onP.rtt).toBe(68);
    expect(onS.under).toBe(onP.under);
    expect(onS.pair).toBe(true);
    expect(nodeDetail('p', { devs: [onS], peers: [fromS], me: null, runs: { shop: null, away: null }, netRate: 40, now, nameOf }).rows)
      .toContainEqual(['Ping', '68,0 ms, lo stesso sui due dispositivi (il più basso delle due misure, ogni 30 s)']);
    // strada diversa, conto vecchio o niente da lui: la misura di qui
    expect(pairRtt({ ...fromS, route: 'net' }, 's', now)).toBeNull();
    expect(pairRtt({ ...fromS, told: { ms: 116, via: 0, at: now - 200_000 } }, 's', now)).toBeNull();
    const [alone] = boardDevices([peer('p', { rttLan: 116 })], nameOf, now, 's');
    expect([alone.rtt, alone.pair]).toEqual([116, false]);
    // il computer in secondo piano misura 2.016 ms (coda piena), il telefono 216: tutti e due vedono 216 e «bene»
    const pc = peer('c', { route: 'net', rttLan: null, rttNet: 216, told: { ms: 216, via: 1, at: now - 5_000 }, stats: { q: [0], w: 0, at: now - 5_000, rt: [['s', 2016, 1, 1]] } });
    const ph = peer('s', { route: 'net', rttLan: null, rttNet: 2016, told: { ms: 2016, via: 1, at: now - 5_000 }, stats: { q: [0], w: 0, at: now - 5_000, rt: [['c', 216, 1, 1]] } });
    const [onPhone] = boardDevices([pc], nameOf, now, 's');
    const [onPc] = boardDevices([ph], nameOf, now, 'c');
    expect([onPhone.rtt, onPhone.state, onPc.rtt, onPc.state]).toEqual([216, 'ok', 216, 'ok']);
  });

  it('fermo solo se nessuno del team lo sente: il conto di un collega basta', () => {
    // il computer non sente Mario (m) da 40 s, ma Sara (s) lo sente sulla rete locale e lo dice nel suo conto
    const sara = (at: number, age: number) => peer('s', { route: 'net', rttLan: null, rttNet: 200, stats: { q: [0], w: 0, at, rt: [['m', 60, 0, age]] } });
    const mario = peer('m', { route: 'net', rttLan: null, rttNet: 210, lastHeard: now - 40_000 });
    const [m1] = boardDevices([mario, sara(now - 10_000, 3)], nameOf, now);
    expect([m1.state, m1.seenBy]).toEqual(['ok', 's']);
    // nessuno lo sente: fermo
    expect(boardDevices([mario, sara(now - 10_000, 80)], nameOf, now)[0].state).toBe('down');
    // conto dell'app di prima (senza «da quanto»): non basta
    const old = peer('s', { stats: { q: [0], w: 0, at: now - 5_000, rt: [['m', 60, 0]] } });
    expect(boardDevices([mario, old], nameOf, now)[0].state).toBe('down');
    // nessuna strada da qui ma sentito da Sara: collegato, sulla rete locale
    const [m3] = boardDevices([peer('m', { route: null, rttLan: null, lastHeard: 0 }), sara(now - 5_000, 2)], nameOf, now);
    expect([m3.state, m3.place, m3.group]).toEqual(['ok', 'lan', 'off']);
    expect(linkedCount(boardDevices([peer('m', { route: null, rttLan: null, lastHeard: 0 }), sara(now - 5_000, 2)], nameOf, now))).toBe('2 su 2');
  });

  it('conti ogni 30 ± 5 s e il collega che lo sente ogni 30 s: mai fermo per sbaglio', () => {
    // per 10 minuti, un secondo alla volta: Sara manda il conto ogni 30 ± 5 s; lei sente Mario ogni 30 s
    let reportAt = 0; let reportAge = 0; let nextReport = 0; let heardBySara = 0; let k = 0;
    for (let t = 0; t <= 600_000; t += 1_000) {
      if (t % 30_000 === 0) heardBySara = t;
      if (t >= nextReport) { reportAt = t; reportAge = Math.round((t - heardBySara) / 1000); k += 1; nextReport = t + 30_000 + ((k % 3) - 1) * 5_000; }
      const at = now + t;
      const sara = peer('s', { route: 'net', rttLan: null, rttNet: 200, lastHeard: at - 1_000, stats: { q: [0], w: 0, at: now + reportAt, rt: [['m', 60, 0, reportAge]] } });
      const mario = peer('m', { route: 'net', rttLan: null, rttNet: 210, lastHeard: now - 3_600_000 });
      const [d] = boardDevices([mario, sara], nameOf, at);
      if (t > 1_000) expect(d.state).toBe('ok');
    }
    expect(TEAM_HEARD_MS).toBeGreaterThan(65_000);
  });
});
