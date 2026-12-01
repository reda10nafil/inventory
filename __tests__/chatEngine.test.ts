// Chat (ticket 37, CHAT2): il motore (`utils/chat/engine.ts`) con una rete finta. Stati del messaggio, niente doppi,
// fila d'uscita (senza rete, altro telefono spento, conferme perse, riapertura dell'app), busta chiusa, gruppi.
import { randomBytes } from 'crypto';
import { ChatEngine, PARKED, PROBE_MS } from '../utils/chat/engine';
import { inboxTopic, newKeyPair, open, sharedKey } from '../utils/chat/crypto';
import { statusOf } from '../utils/chat/view';
import type { ChatSnapshot, Envelope, Message } from '../utils/chat/types';

const random = (n: number) => new Uint8Array(randomBytes(n));
const copy = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

/** Rete finta: caselle per telefono; si può staccare la rete a chi manda, spegnere chi riceve, perdere le conferme. */
class Net {
  now = new Date(2026, 11, 2, 9, 0).getTime();
  phones = new Map<string, { engine: ChatEngine; secretKey: string; name: string }>();
  /** nomi dei telefoni senza rete: le loro consegne falliscono */
  noNetwork = new Set<string>();
  /** nomi dei telefoni spenti: le buste per loro si perdono (il trasporto dice comunque «presa») */
  off = new Set<string>();
  /** tutto ciò che è passato sul trasporto */
  wire: { from: string; topic: string; env: Envelope }[] = [];
  /** filtro: false = la busta si perde per strada */
  filter: (from: string, to: string, env: Envelope) => boolean = () => true;
  incoming: string[] = [];

  add(name: string, snapshot?: ChatSnapshot | null, secretKey = newKeyPair(random).secretKey): ChatEngine {
    const engine = new ChatEngine({
      secretKey,
      now: () => this.now,
      random,
      post: async (topic, env) => {
        if (this.noNetwork.has(name)) return false;
        this.wire.push({ from: name, topic, env: copy(env) });
        const target = [...this.phones.entries()].find(([, p]) => inboxTopic(p.engine.id) === topic);
        if (target && !this.off.has(target[0]) && this.filter(name, target[0], env)) {
          const wireCopy = copy(env);
          setImmediate(() => { if (!this.off.has(target[0])) this.phones.get(target[0])!.engine.receive(wireCopy); });
        }
        return true;
      },
      incoming: (conv, m) => this.incoming.push(`${name}<${m.text}`),
    }, snapshot, name);
    this.phones.set(name, { engine, secretKey, name });
    return engine;
  }

  /** Aspetta che tutto ciò che è in viaggio arrivi e venga confermato. */
  async settle(): Promise<void> {
    for (let i = 0; i < 12; i += 1) {
      await Promise.all([...this.phones.values()].map((p) => p.engine.idle()));
      await new Promise((r) => setImmediate(r));
    }
  }

  async pass(ms: number): Promise<void> {
    this.now += ms;
    await Promise.all([...this.phones.values()].map((p) => p.engine.tick()));
    await this.settle();
  }

  /** Apre una busta passata sul trasporto con la chiave di chi la riceve (per guardare che cosa conteneva). */
  peek(entry: { from: string; topic: string; env: Envelope }): any {
    const to = [...this.phones.values()].find((p) => inboxTopic(p.engine.id) === entry.topic)!;
    const plain = open(entry.env.n, entry.env.c, sharedKey(entry.env.f, to.secretKey)!);
    return plain ? JSON.parse(plain) : null;
  }
}

async function pair(net: Net, a: ChatEngine, b: ChatEngine) {
  expect(b.acceptCode(a.invite()).ok).toBe(true);
  await net.settle();
}

const texts = (e: ChatEngine, conv: string) => (e.messages[conv] ?? []).filter((m) => m.kind === 'text').map((m) => m.text);
const last = (e: ChatEngine, conv: string): Message => { const l = e.messages[conv]; return l[l.length - 1]; };

describe('collegarsi con il codice (QR)', () => {
  it('una lettura sola collega i due telefoni, coi nomi', async () => {
    const net = new Net();
    const anna = net.add('Anna');
    const bruno = net.add('Bruno');
    const code = anna.invite();
    expect(anna.invite()).toBe(code); // finché non è usato resta lo stesso
    expect(bruno.acceptCode(code).ok).toBe(true);
    expect(bruno.state.contacts[anna.id]).toMatchObject({ name: 'Anna', state: 'pending', via: 'qr' });
    await net.settle();
    expect(bruno.state.contacts[anna.id].state).toBe('ok');
    expect(anna.state.contacts[bruno.id]).toMatchObject({ name: 'Bruno', state: 'ok', via: 'qr' });
    expect(anna.state.convs[bruno.id].kind).toBe('direct');
    expect(bruno.state.convs[anna.id].kind).toBe('direct');
    expect(bruno.state.outbox).toHaveLength(0);
    // l'invito è usato: il codice mostrato dopo è nuovo
    expect(anna.invite()).not.toBe(code);
  });

  it('l’invito vale una volta: un terzo con lo stesso codice non entra', async () => {
    const net = new Net();
    const anna = net.add('Anna');
    const bruno = net.add('Bruno');
    const carla = net.add('Carla');
    const code = anna.invite();
    await pair(net, anna, bruno);
    expect(carla.acceptCode(code).ok).toBe(true);
    await net.settle();
    await net.pass(60_000);
    expect(anna.state.contacts[carla.id]).toBeUndefined();
    expect(carla.state.contacts[anna.id].state).toBe('pending');
    // e ciò che Carla scrive ad Anna non le arriva
    carla.sendText(anna.id, 'mi leggi?');
    await net.settle();
    expect(anna.state.convs[carla.id]).toBeUndefined();
  });

  it('un invito scaduto non vale; il proprio codice si rifiuta', async () => {
    const net = new Net();
    const anna = net.add('Anna');
    const bruno = net.add('Bruno');
    const code = anna.invite();
    expect(anna.acceptCode(code)).toEqual({ ok: false, reason: 'mio' });
    net.now += 25 * 60 * 60 * 1000;
    bruno.acceptCode(code);
    await net.settle();
    expect(anna.state.contacts[bruno.id]).toBeUndefined();
  });

  it('due telefoni che si leggono a vicenda restano collegati una volta sola', async () => {
    const net = new Net();
    const anna = net.add('Anna');
    const bruno = net.add('Bruno');
    bruno.acceptCode(anna.invite());
    anna.acceptCode(bruno.invite());
    await net.settle();
    expect(anna.state.contacts[bruno.id].state).toBe('ok');
    expect(bruno.state.contacts[anna.id].state).toBe('ok');
    expect(anna.state.outbox).toHaveLength(0);
    expect(bruno.state.outbox).toHaveLength(0);
    expect(Object.keys(anna.state.convs)).toEqual([bruno.id]);
  });
});

describe('messaggi a due: stati, non letti, nomi', () => {
  it('il testo arriva nei due versi col nome di chi scrive', async () => {
    const net = new Net();
    const anna = net.add('Anna');
    const bruno = net.add('Bruno');
    await pair(net, anna, bruno);
    anna.sendText(bruno.id, 'Ciao Bruno, sei in magazzino?');
    await net.settle();
    bruno.sendText(anna.id, 'Sì, dimmi');
    await net.settle();
    expect(texts(bruno, anna.id)).toEqual(['Ciao Bruno, sei in magazzino?', 'Sì, dimmi']);
    expect(texts(anna, bruno.id)).toEqual(['Ciao Bruno, sei in magazzino?', 'Sì, dimmi']);
    expect(last(anna, bruno.id).from).toBe(bruno.id);
    expect(anna.state.contacts[last(anna, bruno.id).from].name).toBe('Bruno');
    expect(net.incoming).toEqual(['Bruno<Ciao Bruno, sei in magazzino?', 'Anna<Sì, dimmi']);
  });

  it('in attesa → inviato → consegnato → letto', async () => {
    const net = new Net();
    const anna = net.add('Anna');
    const bruno = net.add('Bruno');
    await pair(net, anna, bruno);
    net.noNetwork.add('Anna');
    const sent = anna.sendText(bruno.id, 'uno')!;
    await net.settle();
    expect(statusOf(last(anna, bruno.id))).toBe('pending');
    net.noNetwork.delete('Anna');
    net.off.add('Bruno');
    await net.pass(5000);
    expect(statusOf(last(anna, bruno.id))).toBe('sent');
    net.off.delete('Bruno');
    await net.pass(5000);
    expect(statusOf(last(anna, bruno.id))).toBe('delivered');
    expect(bruno.state.convs[anna.id].unread).toBe(1);
    bruno.markRead(anna.id);
    await net.settle();
    expect(bruno.state.convs[anna.id].unread).toBe(0);
    expect(statusOf(last(anna, bruno.id))).toBe('read');
    expect(last(anna, bruno.id).id).toBe(sent.id);
    expect(anna.state.outbox).toHaveLength(0);
    expect(bruno.state.outbox).toHaveLength(0);
  });

  it('una conversazione aperta si legge da sola; chiusa conta i non letti', async () => {
    const net = new Net();
    const anna = net.add('Anna');
    const bruno = net.add('Bruno');
    await pair(net, anna, bruno);
    anna.sendText(bruno.id, 'uno');
    anna.sendText(bruno.id, 'due');
    await net.settle();
    expect(bruno.state.convs[anna.id].unread).toBe(2);
    expect(statusOf(last(anna, bruno.id))).toBe('delivered');
    bruno.setOpen(anna.id);
    await net.settle();
    expect(bruno.state.convs[anna.id].unread).toBe(0);
    anna.sendText(bruno.id, 'tre');
    await net.settle();
    expect(bruno.state.convs[anna.id].unread).toBe(0);
    expect((anna.messages[bruno.id] ?? []).filter((m) => m.kind === 'text').map(statusOf)).toEqual(['read', 'read', 'read']);
    bruno.setOpen(null);
    anna.sendText(bruno.id, 'quattro');
    await net.settle();
    expect(bruno.state.convs[anna.id].unread).toBe(1);
  });

  it('testo vuoto o conversazione che non c’è: non parte nulla', () => {
    const net = new Net();
    const anna = net.add('Anna');
    expect(anna.sendText('nessuno', 'ciao')).toBeNull();
    expect(anna.state.outbox).toHaveLength(0);
  });

  it('il nome cambiato arriva col messaggio successivo', async () => {
    const net = new Net();
    const anna = net.add('Anna');
    const bruno = net.add('Bruno');
    await pair(net, anna, bruno);
    anna.setName('Anna Rossi');
    anna.sendText(bruno.id, 'ho cambiato nome');
    await net.settle();
    expect(bruno.state.contacts[anna.id].name).toBe('Anna Rossi');
  });

  it('una risposta porta il riferimento al messaggio', async () => {
    const net = new Net();
    const anna = net.add('Anna');
    const bruno = net.add('Bruno');
    await pair(net, anna, bruno);
    const q = anna.sendText(bruno.id, 'A che ora chiudi?')!;
    await net.settle();
    bruno.sendText(anna.id, 'Alle 19', q.id);
    await net.settle();
    expect(last(anna, bruno.id).re).toBe(q.id);
  });
});

describe('fila d’uscita (offline first) e niente doppi', () => {
  it('scritto senza rete: resta in attesa e parte da solo quando torna', async () => {
    const net = new Net();
    const anna = net.add('Anna');
    const bruno = net.add('Bruno');
    await pair(net, anna, bruno);
    net.noNetwork.add('Anna');
    anna.sendText(bruno.id, 'uno');
    anna.sendText(bruno.id, 'due');
    await net.settle();
    await net.pass(10_000);
    expect(texts(bruno, anna.id)).toEqual([]);
    expect(anna.state.outbox).toHaveLength(2);
    expect(anna.nextDue()).toBeGreaterThan(net.now);
    net.noNetwork.delete('Anna');
    anna.online();
    await net.settle();
    expect(texts(bruno, anna.id)).toEqual(['uno', 'due']);
    expect(anna.state.outbox).toHaveLength(0);
    expect((anna.messages[bruno.id] ?? []).filter((m) => m.kind === 'text').map(statusOf)).toEqual(['delivered', 'delivered']);
  });

  it('altro telefono spento: si riprova, poi si aspetta; quando si riaccende arriva tutto, una volta sola', async () => {
    const net = new Net();
    const anna = net.add('Anna');
    const bruno = net.add('Bruno');
    await pair(net, anna, bruno);
    net.off.add('Bruno');
    anna.sendText(bruno.id, 'uno');
    await net.settle();
    expect(statusOf(last(anna, bruno.id))).toBe('sent');
    for (const ms of [4000, 12_000, 30_000]) await net.pass(ms);
    expect(anna.state.outbox[0].nextAt).toBe(PARKED);
    const before = net.wire.length;
    await net.pass(10_000);
    // ferma: non rimanda il messaggio, al massimo un «ci sei?» al minuto
    expect(net.wire.slice(before).map((w) => net.peek(w)?.t).filter((t) => t === 'msg')).toEqual([]);
    expect(anna.nextDue()).toBeLessThanOrEqual(net.now + PROBE_MS);
    anna.sendText(bruno.id, 'due');
    await net.settle();
    net.off.delete('Bruno');
    bruno.online(); // si riaccende: «ci sono» ai contatti
    await net.settle();
    expect(texts(bruno, anna.id)).toEqual(['uno', 'due']);
    expect(anna.state.outbox).toHaveLength(0);
    expect(bruno.state.convs[anna.id].unread).toBe(2);
  });

  it('un «ci sei?» al minuto sveglia la fila quando l’altro risponde', async () => {
    const net = new Net();
    const anna = net.add('Anna');
    const bruno = net.add('Bruno');
    await pair(net, anna, bruno);
    net.off.add('Bruno');
    anna.sendText(bruno.id, 'uno');
    await net.settle();
    for (const ms of [4000, 12_000, 30_000]) await net.pass(ms);
    net.off.delete('Bruno'); // riacceso, ma non manda nulla da sé
    await net.pass(PROBE_MS);
    expect(texts(bruno, anna.id)).toEqual(['uno']);
    expect(anna.state.outbox).toHaveLength(0);
  });

  it('la stessa busta ricevuta due volte dà un messaggio solo', async () => {
    const net = new Net();
    const anna = net.add('Anna');
    const bruno = net.add('Bruno');
    await pair(net, anna, bruno);
    anna.sendText(bruno.id, 'una volta sola');
    await net.settle();
    const env = net.wire.filter((w) => w.from === 'Anna' && net.peek(w)?.t === 'msg').pop()!.env;
    bruno.receive(copy(env));
    bruno.receive(copy(env));
    await net.settle();
    expect(texts(bruno, anna.id)).toEqual(['una volta sola']);
    expect(bruno.state.convs[anna.id].unread).toBe(1);
    expect(net.incoming).toEqual(['Bruno<una volta sola']);
  });

  it('conferma persa: il messaggio riparte, chi riceve lo tiene una volta e conferma di nuovo', async () => {
    const net = new Net();
    const anna = net.add('Anna');
    const bruno = net.add('Bruno');
    await pair(net, anna, bruno);
    net.filter = (from, to, env) => !(from === 'Bruno' && net.peek({ from, topic: inboxTopic(anna.id), env })?.t === 'ack');
    anna.sendText(bruno.id, 'mi hai sentito?');
    await net.settle();
    expect(texts(bruno, anna.id)).toEqual(['mi hai sentito?']);
    expect(statusOf(last(anna, bruno.id))).toBe('sent');
    net.filter = () => true;
    await net.pass(4000);
    expect(texts(bruno, anna.id)).toEqual(['mi hai sentito?']);
    expect(statusOf(last(anna, bruno.id))).toBe('delivered');
    expect(anna.state.outbox).toHaveLength(0);
  });

  it('app chiusa e riaperta: la fila salvata riparte e non duplica', async () => {
    const net = new Net();
    const anna = net.add('Anna');
    const bruno = net.add('Bruno');
    await pair(net, anna, bruno);
    net.noNetwork.add('Anna');
    anna.sendText(bruno.id, 'scritto prima di chiudere');
    await net.settle();
    const saved = copy(anna.snapshot());
    const key = net.phones.get('Anna')!.secretKey;
    net.noNetwork.delete('Anna');
    const again = net.add('Anna', saved, key);
    expect(again.id).toBe(anna.id);
    expect(texts(again, bruno.id)).toEqual(['scritto prima di chiudere']);
    again.online();
    await net.settle();
    expect(texts(bruno, anna.id)).toEqual(['scritto prima di chiudere']);
    expect(again.state.outbox).toHaveLength(0);
    expect(statusOf(last(again, bruno.id))).toBe('delivered');
  });

  it('un archivio salvato da un’altra identità non si usa', () => {
    const net = new Net();
    const anna = net.add('Anna');
    const other = net.add('Anna2', copy(anna.snapshot()));
    expect(other.id).not.toBe(anna.id);
    expect(other.state.me.id).toBe(other.id);
    expect(Object.keys(other.state.convs)).toEqual([]);
  });

  it('i messaggi della stessa persona restano nel suo ordine anche se uno arriva in ritardo', async () => {
    const net = new Net();
    const anna = net.add('Anna');
    const bruno = net.add('Bruno');
    await pair(net, anna, bruno);
    let dropped = false;
    net.filter = (from, to, env) => {
      const p = net.peek({ from, topic: inboxTopic(bruno.id), env });
      if (from === 'Anna' && p?.t === 'msg' && p.text === 'primo' && !dropped) { dropped = true; return false; }
      return true;
    };
    anna.sendText(bruno.id, 'primo');
    net.now += 10;
    anna.sendText(bruno.id, 'secondo');
    await net.settle();
    expect(texts(bruno, anna.id)).toEqual(['secondo']);
    await net.pass(4000);
    expect(texts(bruno, anna.id)).toEqual(['primo', 'secondo']);
  });
});

describe('busta chiusa sul trasporto', () => {
  it('sul trasporto non passa mai testo in chiaro: né messaggi, né nomi, né conversazioni', async () => {
    const net = new Net();
    const anna = net.add('Anna Verdini');
    const bruno = net.add('Bruno Bianchi');
    const carla = net.add('Carla Nerini');
    await pair(net, anna, bruno);
    await pair(net, anna, carla);
    const group = anna.createGroup('Magazzino Centrale', [bruno.id, carla.id])!;
    anna.sendText(bruno.id, 'La combinazione della cassaforte è 48215597');
    bruno.sendText(group.id, 'Arrivo tra dieci minuti');
    await net.settle();
    bruno.setOpen(anna.id);
    await net.settle();
    expect(net.wire.length).toBeGreaterThan(10);
    const raw = JSON.stringify(net.wire.map((w) => ({ topic: w.topic, env: w.env })));
    for (const secret of ['cassaforte', '48215597', 'Arrivo', 'Magazzino', 'Centrale', 'Verdini', 'Bianchi', 'Nerini', group.id, '"t"', '"text"', '"name"']) {
      expect(raw).not.toContain(secret);
    }
    for (const w of net.wire) {
      expect(Object.keys(w.env).sort()).toEqual(['c', 'f', 'n', 'v']);
      // nemmeno decodificando il cifrato
      expect(Buffer.from(w.env.c.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('latin1')).not.toMatch(/cassaforte|Arrivo|Magazzino/);
      // la casella non è l'id di chi riceve
      expect([anna.id, bruno.id, carla.id].some((id) => w.topic.includes(id))).toBe(false);
    }
  });

  it('una busta di uno sconosciuto si ignora', async () => {
    const net = new Net();
    const anna = net.add('Anna');
    const bruno = net.add('Bruno');
    const estraneo = net.add('Estraneo');
    await pair(net, anna, bruno);
    // l'estraneo conosce la chiave pubblica di Anna (per esempio da un vecchio QR) ma non ha un invito valido
    estraneo.state.contacts[anna.id] = { id: anna.id, name: 'Anna', addedAt: 1, via: 'qr', state: 'ok' };
    estraneo.state.convs[anna.id] = { id: anna.id, kind: 'direct', name: '', members: [], rev: 0, createdAt: 1, unread: 0 };
    estraneo.sendText(anna.id, 'fammi entrare');
    await net.settle();
    expect(anna.state.convs[estraneo.id]).toBeUndefined();
    expect(anna.state.contacts[estraneo.id]).toBeUndefined();
    expect(Object.keys(anna.messages)).toEqual([bruno.id]);
  });

  it('una busta toccata, girata a un altro o rimandata indietro non vale', async () => {
    const net = new Net();
    const anna = net.add('Anna');
    const bruno = net.add('Bruno');
    const carla = net.add('Carla');
    await pair(net, anna, bruno);
    await pair(net, anna, carla);
    await pair(net, bruno, carla);
    anna.sendText(bruno.id, 'solo per Bruno');
    await net.settle();
    const env = net.wire.filter((w) => w.from === 'Anna' && net.peek(w)?.t === 'msg').pop()!.env;
    // rimandata ad Anna fingendo che venga da Bruno (la chiave comune è la stessa nei due versi)
    anna.receive({ ...copy(env), f: bruno.id });
    // girata a Carla
    carla.receive(copy(env));
    carla.receive({ ...copy(env), f: bruno.id });
    // toccata
    bruno.receive({ ...copy(env), c: `${env.c.slice(0, -2)}AA` });
    await net.settle();
    expect(texts(anna, bruno.id)).toEqual(['solo per Bruno']);
    expect((anna.messages[bruno.id] ?? []).filter((m) => m.from === bruno.id)).toEqual([]);
    expect(texts(carla, anna.id)).toEqual([]);
    expect(texts(carla, bruno.id)).toEqual([]);
    expect(texts(bruno, anna.id)).toEqual(['solo per Bruno']);
    // robaccia
    for (const junk of [null, 42, 'ciao', {}, { v: 1 }, { v: 1, f: anna.id, n: 'x', c: 'y' }]) bruno.receive(junk);
    expect(texts(bruno, anna.id)).toEqual(['solo per Bruno']);
  });
});

describe('gruppi', () => {
  async function trio() {
    const net = new Net();
    const anna = net.add('Anna');
    const bruno = net.add('Bruno');
    const carla = net.add('Carla');
    await pair(net, anna, bruno);
    await pair(net, anna, carla);
    return { net, anna, bruno, carla };
  }

  it('chi crea il gruppo presenta i membri: Bruno e Carla si scrivono senza essersi mai letti il codice', async () => {
    const { net, anna, bruno, carla } = await trio();
    const g = anna.createGroup('Turno mattina', [bruno.id, carla.id])!;
    await net.settle();
    expect(bruno.state.convs[g.id]).toMatchObject({ kind: 'group', name: 'Turno mattina', admin: anna.id });
    expect(bruno.state.convs[g.id].members.sort()).toEqual([anna.id, bruno.id, carla.id].sort());
    expect(bruno.state.contacts[carla.id]).toMatchObject({ name: 'Carla', via: 'group' });
    bruno.sendText(g.id, 'Buongiorno a tutti');
    await net.settle();
    expect(texts(anna, g.id)).toEqual(['Buongiorno a tutti']);
    expect(texts(carla, g.id)).toEqual(['Buongiorno a tutti']);
    expect(last(carla, g.id).from).toBe(bruno.id);
    expect(carla.state.convs[g.id].unread).toBe(1);
    expect(statusOf(last(bruno, g.id))).toBe('delivered');
  });

  it('nel gruppo «letto» vuol dire letto da tutti', async () => {
    const { net, anna, bruno, carla } = await trio();
    const g = anna.createGroup('Turno', [bruno.id, carla.id])!;
    await net.settle();
    anna.sendText(g.id, 'riunione alle 10');
    await net.settle();
    bruno.markRead(g.id);
    await net.settle();
    expect(statusOf(last(anna, g.id))).toBe('delivered');
    carla.markRead(g.id);
    await net.settle();
    expect(statusOf(last(anna, g.id))).toBe('read');
  });

  it('un membro spento riceve tutto quando si riaccende, gli altri subito', async () => {
    const { net, anna, bruno, carla } = await trio();
    const g = anna.createGroup('Turno', [bruno.id, carla.id])!;
    await net.settle();
    net.off.add('Carla');
    bruno.sendText(g.id, 'uno');
    bruno.sendText(g.id, 'due');
    await net.settle();
    expect(texts(anna, g.id)).toEqual(['uno', 'due']);
    expect(statusOf(last(bruno, g.id))).toBe('sent');
    for (const ms of [4000, 12_000, 30_000]) await net.pass(ms);
    net.off.delete('Carla');
    carla.online();
    await net.settle();
    expect(texts(carla, g.id)).toEqual(['uno', 'due']);
    expect(texts(anna, g.id)).toEqual(['uno', 'due']);
    expect(statusOf(last(bruno, g.id))).toBe('delivered');
  });

  it('chi è tolto non riceve più e non può più scrivere; lo vede scritto', async () => {
    const { net, anna, bruno, carla } = await trio();
    const g = anna.createGroup('Turno', [bruno.id, carla.id])!;
    await net.settle();
    expect(anna.updateGroup(g.id, { members: [bruno.id] })).toBe(true);
    await net.settle();
    expect(carla.state.convs[g.id].left).toBe(true);
    expect(last(carla, g.id).text).toContain('ti ha tolto');
    expect(bruno.state.convs[g.id].members.sort()).toEqual([anna.id, bruno.id].sort());
    const wireBefore = net.wire.length;
    bruno.sendText(g.id, 'senza Carla');
    await net.settle();
    expect(texts(carla, g.id)).toEqual([]);
    expect(net.wire.slice(wireBefore).some((w) => w.topic === inboxTopic(carla.id))).toBe(false);
    expect(carla.sendText(g.id, 'ci sono ancora?')).toBeNull();
    // anche forzando, gli altri non accettano un messaggio di chi non è nel gruppo
    carla.state.convs[g.id].left = false;
    carla.sendText(g.id, 'forzato');
    await net.settle();
    expect(texts(anna, g.id)).toEqual(['senza Carla']);
    expect(texts(bruno, g.id)).toEqual(['senza Carla']);
  });

  it('solo chi l’ha creato cambia il gruppo; un elenco più vecchio non vale', async () => {
    const { net, anna, bruno, carla } = await trio();
    const g = anna.createGroup('Turno', [bruno.id])!;
    await net.settle();
    expect(bruno.updateGroup(g.id, { name: 'Mio' })).toBe(false);
    const old = net.wire.filter((w) => w.from === 'Anna' && net.peek(w)?.t === 'group').pop()!.env;
    anna.updateGroup(g.id, { name: 'Turno sera', members: [bruno.id, carla.id] });
    await net.settle();
    expect(bruno.state.convs[g.id]).toMatchObject({ name: 'Turno sera', rev: 2 });
    expect(carla.state.convs[g.id].name).toBe('Turno sera');
    bruno.receive(copy(old)); // elenco di prima rimandato
    await net.settle();
    expect(bruno.state.convs[g.id]).toMatchObject({ name: 'Turno sera', rev: 2 });
    expect(bruno.state.convs[g.id].members).toHaveLength(3);
  });

  it('un gruppo vuole un nome e almeno un collega già collegato', async () => {
    const { anna, bruno } = await trio();
    expect(anna.createGroup('', [bruno.id])).toBeNull();
    expect(anna.createGroup('Soli', [])).toBeNull();
    expect(anna.createGroup('Soli', ['sconosciuto'])).toBeNull();
  });
});
