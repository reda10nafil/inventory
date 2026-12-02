// PROVA VERA dal computer (NET0, ticket 36 e 37): due motori della chat che si parlano attraverso il progetto
// Supabase vero, col trasporto dell'app (`src/services/chat/broadcastTransport.ts`), più un «curioso» in ascolto sulle
// due caselle che registra tutto ciò che passa. Non fa parte dei test di tutti i giorni (usa internet):
//
//   npx jest@29.7.0 --config jest.config.js --rootDir . --roots scripts --testPathPattern chat-prova-supabase --forceExit
//
// Non scrive niente sul progetto remoto: solo messaggi «broadcast» che spariscono.
// Dal 2/12 (team): B entra col codice dell'invito di A; da internet i messaggi passano solo dopo il permesso del
// titolare (qui non c'è il Wi-Fi del negozio: ogni busta va su internet o non parte).
import { randomBytes } from 'crypto';
import { RealtimeClient } from '@supabase/supabase-js';
import appConfig from '../app.json';
import { ChatEngine } from '../utils/chat/engine';
import { inboxTopic, newKeyPair } from '../utils/chat/crypto';
import { statusOf } from '../utils/chat/view';
import { createBroadcastTransport, type ChatTransport, type TransportStatus } from '../src/services/chat/broadcastTransport';

jest.setTimeout(90_000);

const { supabaseUrl: url, supabasePublishableKey: key } = (appConfig as any).expo.extra;
const random = (n: number) => new Uint8Array(randomBytes(n));
const log = (...a: unknown[]) => process.stdout.write(`${a.map(String).join(' ')}\n`);

function phone(name: string) {
  const { secretKey } = newKeyPair(random);
  let transport: ChatTransport = createBroadcastTransport({ url, key });
  let status: TransportStatus = 'connecting';
  const engine: ChatEngine = new ChatEngine({ secretKey, now: Date.now, random, post: (peer, env, net) => (net ? transport.post(inboxTopic(peer), env) : Promise.resolve(false)) }, null, name);
  const start = () => transport.start(inboxTopic(engine.id), (raw) => engine.receive(raw, 'net'), (s) => { status = s; if (s === 'online') engine.online(); });
  const timer = setInterval(() => { void engine.tick(); }, 300);
  return {
    name, engine, start,
    status: () => status,
    off: () => { transport.stop(); status = 'offline'; },
    on: () => { transport = createBroadcastTransport({ url, key }); start(); },
    close: () => { clearInterval(timer); transport.stop(); },
  };
}

async function until(what: string, check: () => boolean, ms = 20_000): Promise<number> {
  const t0 = Date.now();
  while (!check()) {
    if (Date.now() - t0 > ms) throw new Error(`Tempo scaduto: ${what}`);
    await new Promise((r) => setTimeout(r, 50));
  }
  const took = Date.now() - t0;
  log(`  ok (${took} ms): ${what}`);
  return took;
}

const texts = (e: ChatEngine, conv: string) => (e.messages[conv] ?? []).filter((m) => m.kind === 'text').map((m) => m.text);
/** Solo i testi scritti da una persona. */
const from = (e: ChatEngine, conv: string, who: string) => (e.messages[conv] ?? []).filter((m) => m.kind === 'text' && m.from === who).map((m) => m.text);
const lastStatus = (e: ChatEngine, conv: string) => { const l = e.messages[conv] ?? []; return statusOf(l[l.length - 1]); };

it('due motori si collegano, si scrivono nei due versi, recuperano dopo uno spegnimento, e sul trasporto non passa testo in chiaro', async () => {
  const a = phone('Anna Prova');
  const b = phone('Bruno Prova');
  const seen: string[] = [];
  const spy = new RealtimeClient(`${String(url).replace(/^http/, 'ws')}/realtime/v1`, { params: { apikey: key } });
  for (const topic of [inboxTopic(a.engine.id), inboxTopic(b.engine.id)]) {
    spy.channel(topic, { config: { broadcast: { self: false } } }).on('broadcast', { event: 'env' }, (m) => seen.push(JSON.stringify(m))).subscribe();
  }
  try {
    a.start();
    b.start();
    await until('i due telefoni sono in ascolto', () => a.status() === 'online' && b.status() === 'online');
    await new Promise((r) => setTimeout(r, 800)); // il curioso si iscrive

    expect(a.engine.createTeam('Negozio Di Prova')).toBe(true);
    expect(b.engine.joinTeam(a.engine.teamInvite()).ok).toBe(true);
    await until('B entra nel team col codice dell’invito', () => b.engine.team?.owner === a.engine.id && a.engine.canTalk(b.engine.id));
    expect(a.engine.state.contacts[b.engine.id].name).toBe('Bruno Prova');

    // senza permesso da lontano, da internet non passa niente
    b.engine.sendText(a.engine.id, 'prima del permesso 5520');
    await new Promise((r) => setTimeout(r, 3000));
    expect(from(a.engine, b.engine.id, b.engine.id)).toEqual([]);
    expect(b.engine.askRemote()).toBe(true);
    await until('A riceve la richiesta di B', () => !!a.engine.team?.asks?.[b.engine.id]);
    a.engine.setRemote(b.engine.id, 'always');
    await until('B sa che ha il permesso', () => b.engine.team?.members[b.engine.id].remote === 'always');
    await until('il messaggio di prima arriva', () => from(a.engine, b.engine.id, b.engine.id).length === 1, 40_000);

    a.engine.sendText(b.engine.id, 'Messaggio segretissimo numero 7781234');
    await until('A → B arrivato', () => texts(b.engine, a.engine.id).length === 1);
    await until('A vede «consegnato»', () => lastStatus(a.engine, b.engine.id) === 'delivered');
    b.engine.setOpen(a.engine.id);
    await until('A vede «letto»', () => lastStatus(a.engine, b.engine.id) === 'read');
    b.engine.sendText(a.engine.id, 'Risposta riservata 9905512');
    await until('B → A arrivato', () => from(a.engine, b.engine.id, b.engine.id).length === 2);
    b.engine.setOpen(null);

    // B si spegne: i messaggi restano «inviato», poi arrivano quando si riaccende, una volta sola
    b.off();
    await new Promise((r) => setTimeout(r, 500));
    a.engine.sendText(b.engine.id, 'scritto mentre eri spento 1');
    a.engine.sendText(b.engine.id, 'scritto mentre eri spento 2');
    await until('A vede «inviato» (preso dal trasporto, non consegnato)', () => lastStatus(a.engine, b.engine.id) === 'sent');
    await new Promise((r) => setTimeout(r, 6000));
    expect(lastStatus(a.engine, b.engine.id)).toBe('sent');
    expect(from(b.engine, a.engine.id, a.engine.id)).toHaveLength(1);
    b.on();
    await until('B riacceso riceve tutto', () => from(b.engine, a.engine.id, a.engine.id).length === 3);
    await until('fila di A vuota', () => a.engine.state.outbox.length === 0);
    expect(from(b.engine, a.engine.id, a.engine.id)).toEqual(['Messaggio segretissimo numero 7781234', 'scritto mentre eri spento 1', 'scritto mentre eri spento 2']);
    expect(b.engine.state.convs[a.engine.id].unread).toBe(2);

    // gruppo a due (creatore + un membro)
    const g = a.engine.createGroup('Gruppo Di Prova', [b.engine.id])!;
    await until('B ha il gruppo', () => !!b.engine.state.convs[g.id]);
    b.engine.sendText(g.id, 'testo nel gruppo 4417700');
    await until('A riceve nel gruppo', () => texts(a.engine, g.id).length === 1);

    await new Promise((r) => setTimeout(r, 500));
    const raw = seen.join('\n');
    log(`  il curioso ha visto ${seen.length} buste (${raw.length} caratteri)`);
    log(`  esempio di ciò che passa: ${seen[0]?.slice(0, 260)}`);
    expect(seen.length).toBeGreaterThan(8);
    for (const secret of ['segretissimo', '7781234', '5520', 'Negozio', 'riservata', '9905512', 'spento', 'Prova', 'Gruppo', '4417700', g.id]) expect(raw).not.toContain(secret);
  } finally {
    a.close();
    b.close();
    await spy.removeAllChannels().catch(() => {});
    await spy.disconnect().catch(() => {});
  }
});
