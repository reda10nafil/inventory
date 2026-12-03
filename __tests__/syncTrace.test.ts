// Rete del team: le righe del registro attività (categoria `team`, 3/12). Tre telefoni finti col motore vero:
// la riga «partiti» di chi fa il cambio e la riga «arrivo» di chi lo riceve portano lo stesso nome del cambio.
import { randomBytes } from 'crypto';
import { newKeyPair } from '../utils/chat/crypto';
import { Replica } from '../utils/sync/replica';
import { SyncEngine, nodeOf, type Route } from '../utils/sync/engine';
import { lagText, msText, opsText, shortId } from '../utils/sync/trace';
import { hlcText } from '../utils/sync/hlc';

const random = (n: number) => new Uint8Array(randomBytes(n));
const idOf = (r: Record<string, unknown>) => r.id as string;

interface Phone { name: string; id: string; replica: Replica; engine: SyncEngine; lines: string[] }

function makeNet() {
  const state = { now: 1_764_662_400_000 };
  const phones = new Map<string, Phone>();
  const routes = new Map<string, Route>();
  const queue: (() => void)[] = [];
  const route = (a: string, b: string): Route => routes.get([a, b].sort().join('|')) ?? null;
  const byId = (id: string) => [...phones.values()].find((p) => p.id === id)!;
  const add = (name: string): Phone => {
    const kp = newKeyPair(random);
    const replica = new Replica(nodeOf(kp.publicKey), () => state.now);
    const phone = { name, id: kp.publicKey, replica, lines: [] } as unknown as Phone;
    phone.engine = new SyncEngine({
      secretKey: kp.secretKey, myId: kp.publicKey, now: () => state.now, random, replica,
      members: () => [...phones.values()].filter((p) => p !== phone).map((p) => p.id),
      canWrite: () => true,
      route: (peer) => route(name, byId(peer).name),
      send: (peer, env) => {
        const to = byId(peer);
        const via = route(name, to.name);
        if (!via) return false;
        queue.push(() => to.engine.receive(env, via));
        return true;
      },
      chatNetOk: () => true,
      trace: (m) => { phone.lines.push(m); },
    });
    phones.set(name, phone);
    return phone;
  };
  const flush = async () => {
    for (let i = 0; i < 50; i += 1) {
      while (queue.length) queue.shift()!();
      await Promise.resolve(); await Promise.resolve(); await Promise.resolve();
      if (!queue.length) break;
    }
  };
  const edit = (p: Phone, coll: string, rows: Record<string, unknown>[]) => { state.now += 1; p.engine.pushLocal(p.replica.local(coll, rows, idOf)); };
  const link = (a: string, b: string, r: Route) => { routes.set([a, b].sort().join('|'), r); };
  return { state, add, flush, edit, link };
}

describe('frasi del registro', () => {
  test('tempi in parole', () => {
    expect(msText(143.4)).toBe('143 ms');
    expect(msText(12_400)).toBe('12,4 s');
    expect(msText(180_000)).toBe('3 min');
  });

  test('cambi: quanti, di che tipo, nomi per autore', () => {
    const h = (ms: number, node: string) => hlcText(ms, 0, node);
    const ops = [
      { s: 41, h: h(1_764_662_400_000, 'AbC123xyz00'), c: 'products', r: 'p1', f: {} },
      { s: 42, h: h(1_764_662_400_001, 'AbC123xyz00'), c: 'timeline', r: 't1', f: {} },
    ];
    expect(opsText(ops)).toBe('2 cambi (products 1, timeline 1) [AbC123:41-42]');
    expect(opsText(ops.slice(0, 1))).toBe('1 cambio (products 1) [AbC123:41]');
    expect(lagText(ops, 1_764_662_400_144)).toBe('ritardo 143 ms');
    // le righe di prima dell'unione (ora finta) non contano
    expect(lagText([{ ...ops[0], h: h(3, 'AbC123xyz00') }], 1_764_662_400_144)).toMatch(/non misurabile/);
    // un cambio vecchio insieme a uno nuovo: si vedono tutti e due
    expect(lagText([{ ...ops[0], h: h(1_764_662_340_000, 'AbC123xyz00') }, ops[1]], 1_764_662_400_144)).toBe('ritardo 143 ms (il più vecchio 60,1 s)');
  });
});

describe('registro dei cambi del team', () => {
  test('dal vivo: «partiti» e «arrivo» con lo stesso nome, strada e ritardo', async () => {
    const net = makeNet();
    const A = net.add('A');
    const B = net.add('B');
    net.link('A', 'B', 'net');
    A.engine.enable(); B.engine.enable();
    await net.flush();
    A.lines.length = 0; B.lines.length = 0;

    net.edit(A, 'shelves', [{ id: 's1', name: 'Scaffale', nfcTag: '04:A2' }]);
    net.state.now += 120;
    await net.flush();

    const name = `${shortId(A.id)}:1`;
    const out = A.lines.find((l) => l.startsWith('partiti:'))!;
    expect(out).toContain(`1 cambio (shelves 1) [${name}] → ${shortId(B.id)} via internet`);
    const arrived = B.lines.find((l) => l.startsWith('arrivo:'))!;
    expect(arrived).toContain(`1 cambio (shelves 1) [${name}] da ${shortId(A.id)} via internet, dal vivo, ritardo 120 ms, nuovi 1`);
    // niente dati dell'inventario nelle righe
    expect([...A.lines, ...B.lines].join('\n')).not.toMatch(/Scaffale|04:A2/);
  });

  test('senza strada: lo dice, e dopo arriva col recupero', async () => {
    const net = makeNet();
    const A = net.add('A');
    const B = net.add('B');
    A.engine.enable(); B.engine.enable();
    await net.flush();
    A.lines.length = 0; B.lines.length = 0;

    net.edit(A, 'products', [{ id: 'p1', note: 'x' }]);
    await net.flush();
    expect(A.lines.join('\n')).toContain(`→ ${shortId(B.id)}: nessuna strada adesso, lo prenderà col recupero`);
    expect(B.lines.some((l) => l.startsWith('arrivo:'))).toBe(false);

    net.state.now += 60_000;
    net.link('A', 'B', 'lan');
    A.engine.linkUp(B.id);
    await net.flush();
    expect(B.lines.join('\n')).toContain('a me manca qualcosa');
    expect(A.lines.some((l) => l.startsWith(`recupero → ${shortId(B.id)} via Wi-Fi: 1 cambio (products 1)`))).toBe(true);
    const arrived = B.lines.find((l) => l.startsWith('arrivo:'))!;
    expect(arrived).toContain(`da ${shortId(A.id)} via Wi-Fi, recupero, ritardo 60,0 s, nuovi 1`);
    expect(B.lines.some((l) => l.startsWith(`recupero da ${shortId(A.id)} finito`))).toBe(true);
  });

  test('ponte: chi gira lo scrive, chi riceve vede da chi è passato', async () => {
    const net = makeNet();
    const A = net.add('A');
    const S = net.add('S');
    const B = net.add('B');
    net.link('A', 'S', 'net');
    net.link('S', 'B', 'lan');
    for (const p of [A, S, B]) p.engine.enable();
    await net.flush();
    for (const p of [A, S, B]) p.lines.length = 0;

    net.edit(A, 'products', [{ id: 'p1', note: 'x' }]);
    await net.flush();
    expect(A.lines.join('\n')).toContain(`→ ${shortId(B.id)}: nessuna strada adesso`);
    expect(S.lines.some((l) => l.startsWith('girati (ponte):') && l.includes(`→ ${shortId(B.id)} via Wi-Fi`))).toBe(true);
    const arrived = B.lines.find((l) => l.startsWith('arrivo:'))!;
    expect(arrived).toContain(`[${shortId(A.id)}:1] da ${shortId(S.id)} via Wi-Fi, dal vivo, girato da lui (ponte)`);
  });

  test('prima unione non fatta: il cambio non parte e il registro lo dice', async () => {
    const net = makeNet();
    const A = net.add('A');
    net.add('B');
    net.edit(A, 'products', [{ id: 'p1', note: 'x' }]);
    expect(A.lines[0]).toMatch(/^non parte: .*prima unione/);
  });

  test('«ci sono» (hello): il vettore va anche a chi non ha ancora una strada', async () => {
    const net = makeNet();
    const A = net.add('A');
    const B = net.add('B');
    A.engine.enable(); B.engine.enable();
    // B ha un cambio che A non ha; A non ha strada verso B ma la busta passa (internet col permesso, appena collegato)
    net.edit(B, 'products', [{ id: 'p1', note: 'x' }]);
    net.link('A', 'B', 'net');
    await net.flush();
    A.lines.length = 0; B.lines.length = 0;
    A.engine.hello();
    A.engine.hello();
    await net.flush();
    expect(B.lines.filter((l) => l.startsWith('confronto con')).length).toBeGreaterThan(0);
    expect(A.lines.some((l) => l.startsWith('arrivo:') && l.includes('recupero'))).toBe(true);
  });
});

describe('ponte sul Wi-Fi quando chi manda arriva solo da internet (3/12)', () => {
  test("il computer raggiunge il Poco da internet, l'S25 sul Wi-Fi: l'S25 gira lo stesso", async () => {
    const net = makeNet();
    const C = net.add('C');
    const S = net.add('S');
    const P = net.add('P');
    net.link('C', 'S', 'net');
    net.link('C', 'P', 'net');
    net.link('S', 'P', 'lan');
    for (const p of [C, S, P]) p.engine.enable();
    await net.flush();
    // il «raggiungo» di C (con P via internet) arriva a S
    C.engine.tick(); S.engine.tick(); P.engine.tick();
    await net.flush();
    for (const p of [C, S, P]) p.lines.length = 0;

    net.edit(C, 'products', [{ id: 'p1', note: 'x' }]);
    await net.flush();
    expect(S.lines.some((l) => l.startsWith('girati (ponte):') && l.includes(`→ ${shortId(P.id)} via Wi-Fi`))).toBe(true);
    // a P arriva una volta sola come nuovo (il doppione si scarta)
    const fresh = P.lines.filter((l) => l.startsWith('arrivo:') && l.includes('nuovi 1'));
    expect(fresh.length).toBe(1);
    // verso chi C raggiunge da internet e S pure da internet, S non gira (niente doppioni su internet)
    expect(S.lines.some((l) => l.startsWith('girati (ponte):') && l.includes(`→ ${shortId(C.id)}`))).toBe(false);
  });
});

