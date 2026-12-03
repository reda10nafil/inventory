// Rete del team (mappa 6): la coda verso internet. Corsie, buste insieme in una richiesta, freno sotto il limite del
// piano Supabase, misure.
import { NetQueue, NET_BATCH, type NetMessage } from '../utils/sync/netQueue';
import { NetMetrics, summary, trafficOf } from '../utils/sync/metrics';

function setup(rate = 50, auto = false) {
  let now = 0;
  const timers: { at: number; fn: () => void }[] = [];
  const posts: NetMessage[][] = [];
  const resolvers: ((ok: boolean) => void)[] = [];
  const q = new NetQueue({
    rate: () => rate,
    now: () => now,
    later: (fn, ms) => { timers.push({ at: now + ms, fn }); },
    postMany: (msgs) => { posts.push(msgs); return auto ? Promise.resolve(true) : new Promise((r) => resolvers.push(r)); },
  });
  const run = async (until: number) => {
    for (;;) {
      timers.sort((a, b) => a.at - b.at);
      const t = timers[0];
      if (!t || t.at > until) { now = until; return; }
      timers.shift();
      now = Math.max(now, t.at);
      t.fn();
      for (let i = 0; i < 5; i += 1) await Promise.resolve();
    }
  };
  const answer = async (ok = true) => { resolvers.splice(0).forEach((r) => r(ok)); for (let i = 0; i < 5; i += 1) await Promise.resolve(); };
  return { q, posts, run, answer, setNow: (n: number) => { now = n; } };
}

const msg = (i: number | string): NetMessage => ({ topic: 't', event: 'sync', payload: { i } });

describe('coda verso internet', () => {
  it('le buste pronte insieme partono in una richiesta, per corsia', async () => {
    const { q, posts, run, answer } = setup();
    const done = [q.push(5, msg('foto')), q.push(3, msg('chat')), q.push(2, msg('scheda')), q.push(0, msg('have'))];
    await run(0);
    expect(posts).toHaveLength(1);
    expect(posts[0].map((m) => (m.payload as { i: string }).i)).toEqual(['have', 'scheda', 'chat', 'foto']);
    await answer(true);
    expect(await Promise.all(done)).toEqual([true, true, true, true]);
    expect(q.sent).toBe(4);
  });

  it('il freno trattiene oltre `rate` buste al secondo e la rete risulta satura', async () => {
    const { q, posts, run } = setup(10, true);
    for (let i = 0; i < 25; i += 1) void q.push(2, msg(i));
    await run(0);
    expect(posts.flat()).toHaveLength(10);
    expect(q.saturated()).toBe(true);
    await run(1000);
    expect(posts.flat()).toHaveLength(20);
    // 25 buste a 10 al secondo: 10 subito, poi una ogni 100 ms
    await run(1500);
    expect(posts.flat()).toHaveLength(25);
    await run(8000);
    expect(q.saturated()).toBe(false);
  });

  it('al massimo `NET_BATCH.msgs` buste per richiesta e qualche richiesta in volo', async () => {
    const { q, posts, run } = setup(1000);
    for (let i = 0; i < 200; i += 1) void q.push(2, msg(i));
    await run(0);
    expect(posts).toHaveLength(NET_BATCH.inflight);
    expect(posts.every((p) => p.length === NET_BATCH.msgs)).toBe(true);
  });

  it('una richiesta fallita dice false a chi aspetta (il recupero rimanda)', async () => {
    const { q, run, answer } = setup();
    const p = q.push(2, msg(1));
    await run(0);
    await answer(false);
    expect(await p).toBe(false);
    expect(q.failed).toBe(1);
  });
});

describe('misure della rete', () => {
  it('mediana e 95° percentile', () => {
    expect(summary([5, 1, 3, 2, 4, 100])).toEqual({ n: 6, p50: 3, p95: 100, max: 100 });
    expect(summary([])).toEqual({ n: 0, p50: 0, p95: 0, max: 0 });
  });

  it('modifiche al secondo negli ultimi 60 s e tappe di una modifica arrivata', () => {
    let now = 1_000_000;
    const m = new NetMetrics(() => now);
    m.countOut(3);
    now += 1000;
    m.countIn(2, 'p');
    const s = m.series(5);
    expect(s.out).toEqual([0, 0, 0, 3, 0]);
    expect(s.in).toEqual([0, 0, 0, 0, 2]);
    m.addRtt('p', 'lan', 10);
    m.addRtt('p', 'lan', 30);
    m.addRtt('p', 'lan', 20);
    expect(m.rtt('p', 'lan')).toBe(20);
    const a = m.addArrival({ peer: 'p', via: 'lan', sender: 12, net: 10, wait: 1, open: 2, apply: 3, screen: 40, n: 1 });
    expect(a.total).toBe(68);
    expect(m.stages().total.p50).toBe(68);
  });

  it('traffico per tipo: ultimo minuto (per secondo) e ultima ora (per minuto)', () => {
    let now = 6_000_000;
    const m = new NetMetrics(() => now);
    m.traffic('products', 'out', 2);
    m.traffic('timeline', 'out');
    now += 1000;
    m.traffic('chat', 'in', 3);
    m.traffic('photos', 'in', 0);
    const minute = m.trafficSeries('minute');
    expect(minute.points[58]).toMatchObject({ products: 2, timeline: 1, chat: 0 });
    expect(minute.points[59]).toMatchObject({ chat: 3, photos: 0 });
    expect(minute.totals.products).toEqual({ out: 2, in: 0 });
    expect(minute.totals.chat).toEqual({ out: 0, in: 3 });
    now += 5 * 60_000;
    expect(m.trafficSeries('minute').totals.products).toEqual({ out: 0, in: 0 });
    const hour = m.trafficSeries('hour');
    expect(hour.totals.products).toEqual({ out: 2, in: 0 });
    expect(hour.points[54].chat + hour.points[54].products).toBe(5);
    expect([trafficOf('products'), trafficOf('deleted'), trafficOf('timeline'), trafficOf('locations')]).toEqual(['products', 'products', 'timeline', 'settings']);
  });
});
