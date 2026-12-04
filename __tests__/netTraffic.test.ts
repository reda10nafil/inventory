import { EVENT_IDLE_MS, NetTraffic, bytesText, netKindOfPacket, volumeOf, volumeScale } from '../utils/sync/netTraffic';

const clock = (start = 1_700_000_000_000) => { let t = start; return { now: () => t, go: (ms: number) => { t += ms; } }; };

describe('NetTraffic: byte al secondo', () => {
  test('somma per secondo e per tipo, mandati e arrivati', () => {
    const c = clock();
    const n = new NetTraffic(c.now);
    n.bytes('video', 'out', 2_000_000);
    n.bytes('mod', 'in', 500);
    c.go(1_000);
    n.bytes('video', 'out', 3_000_000);
    const s = n.seconds(3);
    expect(s).toHaveLength(3);
    expect(s[1]).toMatchObject({ bps: 2_000_500, out: 2_000_000, in: 500 });
    expect(s[1].k.video).toBe(2_000_000);
    expect(s[2].bps).toBe(3_000_000);
    expect(s[0].bps).toBe(0);
  });

  test('i minuti danno la media al secondo e il secondo più carico', () => {
    const c = clock(60_000 * 1000);
    const n = new NetTraffic(c.now);
    n.bytes('foto', 'in', 600_000);
    c.go(1_000);
    n.bytes('foto', 'in', 60_000);
    const m = n.minutes(2);
    expect(m[1].bps).toBeCloseTo(11_000);
    expect(m[1].peak).toBe(600_000);
  });

  test('tiene solo l\'ultima ora di secondi', () => {
    const c = clock();
    const n = new NetTraffic(c.now);
    n.bytes('chat', 'out', 100);
    c.go(3_601_000);
    n.bytes('chat', 'out', 100);
    expect(n.recent(3_600).bytes).toBe(100);
  });

  test('salva e riprende i minuti, scartando quelli rotti', () => {
    const c = clock(60_000 * 1000);
    const a = new NetTraffic(c.now);
    a.bytes('video', 'out', 1_200_000);
    const saved = JSON.parse(JSON.stringify(a.toJSON()));
    saved.mins.push({ u: 'x', out: {}, in: {} });
    const b = new NetTraffic(c.now);
    b.bytes('video', 'out', 600_000);
    b.restore(saved);
    expect(b.minutes(1)[0].bps).toBeCloseTo(30_000);
    b.restore({ v: 9 });
    b.restore(null);
    expect(b.minutes(1)[0].bps).toBeCloseTo(30_000);
  });
});

describe('NetTraffic: eventi', () => {
  test('un video in uscita: inizio, pezzi, conferma', () => {
    const c = clock();
    const n = new NetTraffic(c.now);
    n.begin('out:v:p', { kind: 'video', dir: 'out', peer: 'p', via: 'lan', total: 9_000_000, uri: 'v.mp4' });
    expect(n.has('out:v:p')).toBe(true);
    c.go(1_000); n.progress('out:v:p', 4_500_000);
    c.go(1_000); n.progress('out:v:p', 4_500_000);
    expect(n.heaviest()?.state).toBe('live');
    c.go(500); n.finish('out:v:p');
    const e = n.events()[0];
    expect(e).toMatchObject({ kind: 'video', state: 'done', bytes: 9_000_000, total: 9_000_000 });
    expect((e.end ?? 0) - e.start).toBe(2_500);
  });

  test('senza conferma (app di prima): «mandato» se è partito tutto, se no «interrotto»', () => {
    const c = clock();
    const n = new NetTraffic(c.now);
    n.begin('a', { kind: 'foto', dir: 'out', peer: 'p', via: 'lan', total: 100 });
    n.progress('a', 100);
    n.begin('b', { kind: 'video', dir: 'in', peer: 'p', via: 'lan', of: 10 });
    n.progress('b', 45_000, 1);
    c.go(EVENT_IDLE_MS + 1);
    const [a, b] = n.events();
    expect(a.state).toBe('sent');
    expect(b.state).toBe('stopped');
    expect(b.parts).toBe(1);
  });

  test('le buste di modifiche dallo stesso collega entro un secondo diventano un evento', () => {
    const c = clock();
    const n = new NetTraffic(c.now);
    n.packet('mod', 'in', 'p', 'lan', 400, 3);
    c.go(500); n.packet('mod', 'in', 'p', 'lan', 400, 2);
    c.go(2_000); n.packet('mod', 'in', 'p', 'lan', 400, 1);
    n.packet('chat', 'in', 'p', 'lan', 900);
    const ev = n.events();
    expect(ev.map((e) => [e.kind, e.count])).toEqual([['mod', 5], ['mod', 1], ['chat', 1]]);
    expect(n.events(c.now() - 100)).toHaveLength(2);
  });

  test('gli eventi in corso salvati tornano come interrotti', () => {
    const c = clock();
    const a = new NetTraffic(c.now);
    a.begin('x', { kind: 'video', dir: 'in', peer: 'p', via: 'lan', of: 4 });
    a.packet('chat', 'out', 'p', 'net', 300);
    const b = new NetTraffic(c.now);
    b.restore(JSON.parse(JSON.stringify(a.toJSON())));
    expect(b.events().map((e) => e.state)).toEqual(['stopped', 'done']);
  });
});

describe('volume', () => {
  test('fasce e scala', () => {
    expect(volumeOf(0)).toBe('quiet');
    expect(volumeOf(10_000)).toBe('light');
    expect(volumeOf(500_000)).toBe('medium');
    expect(volumeOf(3_000_000)).toBe('heavy');
    expect(volumeScale(0)).toBe(0);
    expect(volumeScale(1e9)).toBe(1);
    expect(volumeScale(1_000)).toBeGreaterThan(0.3); // le modifiche si vedono
    expect(bytesText(1_234_567)).toBe('1,2 MB');
    expect(bytesText(340_000)).toBe('340 KB');
    expect(netKindOfPacket('fbin', 'a.mp4', (u) => u.endsWith('.mp4'))).toBe('video');
    expect(netKindOfPacket('fbin', 'a.webp', (u) => u.endsWith('.mp4'))).toBe('foto');
    expect(netKindOfPacket('have')).toBe('ctrl');
  });
});
