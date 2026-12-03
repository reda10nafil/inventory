// Chat (ticket 37, CHAT2): il motore (`utils/chat/engine.ts`) con una rete finta. Stati del messaggio, niente doppi,
// fila d'uscita (senza rete, altro telefono spento, conferme perse, riapertura dell'app), busta chiusa, gruppi.
import { randomBytes } from 'crypto';
import { ChatEngine, ONLINE_MS, PARKED, PROBE_MS, type Via } from '../utils/chat/engine';
import { endOfDay, grantLabel } from '../utils/chat/team';
import { inboxTopic, newKeyPair, open, sharedKey } from '../utils/chat/crypto';
import { clock, presenceLabel, presenceOf, statusOf } from '../utils/chat/view';
import { LIMITS } from '../utils/chat/wire';
import { MAX_LINE } from '../utils/chat/lan';
import type { ChatSnapshot, Envelope, Message } from '../utils/chat/types';

const random = (n: number) => new Uint8Array(randomBytes(n));
const copy = <T,>(v: T): T => JSON.parse(JSON.stringify(v));

/** Rete finta: caselle per telefono; si può staccare la rete a chi manda, spegnere chi riceve, perdere le conferme.
 *  Di solito tutti sono «sullo stesso Wi-Fi» (`lan`): ogni busta passa. Con `internetOnly` i telefoni sono lontani: passa
 *  solo ciò che il motore dice che può andare su internet; `rogue` sono telefoni che ci provano lo stesso. */
class Net {
  now = new Date(2026, 11, 2, 9, 0).getTime();
  phones = new Map<string, { engine: ChatEngine; secretKey: string; name: string }>();
  /** nomi dei telefoni senza rete: le loro consegne falliscono */
  noNetwork = new Set<string>();
  /** nomi dei telefoni spenti: le buste per loro si perdono (il trasporto dice comunque «presa») */
  off = new Set<string>();
  internetOnly = false;
  rogue = new Set<string>();
  /** tutto ciò che è passato sul trasporto */
  wire: { from: string; topic: string; env: Envelope; via: Via }[] = [];
  /** filtro: false = la busta si perde per strada */
  filter: (from: string, to: string, env: Envelope) => boolean = () => true;
  incoming: string[] = [];
  addrs = new Map<string, string[]>();
  /** 3/12: scrittura in memoria del telefono (se c'è, la conferma aspetta lei) */
  persists = new Map<string, () => Promise<void>>();

  add(name: string, snapshot?: ChatSnapshot | null, secretKey = newKeyPair(random).secretKey): ChatEngine {
    const engine = new ChatEngine({
      secretKey,
      now: () => this.now,
      random,
      post: async (peer, env, netOk) => {
        if (this.noNetwork.has(name)) return false;
        const via: Via = this.internetOnly ? 'net' : 'lan';
        if (via === 'net' && !netOk && !this.rogue.has(name)) return false;
        const topic = inboxTopic(peer);
        this.wire.push({ from: name, topic, env: copy(env), via });
        const target = [...this.phones.entries()].find(([, p]) => p.engine.id === peer);
        if (target && !this.off.has(target[0]) && this.filter(name, target[0], env)) {
          const wireCopy = copy(env);
          setImmediate(() => { if (!this.off.has(target[0])) this.phones.get(target[0])!.engine.receive(wireCopy, via); });
        }
        return true;
      },
      myAddrs: () => this.addrs.get(name) ?? [],
      incoming: (conv, m) => this.incoming.push(`${name}<${m.text}`),
      ...(this.persists.has(name) && { persist: () => this.persists.get(name)!() }),
    }, snapshot, name);
    this.phones.set(name, { engine, secretKey, name });
    return engine;
  }

  byId(id: string): ChatEngine { return [...this.phones.values()].find((p) => p.engine.id === id)!.engine; }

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

/** Mette `b` nel team di `a` (o del titolare del team di `a`), con l'invito. */
async function pair(net: Net, a: ChatEngine, b: ChatEngine) {
  const owner = a.team && !a.team.left ? net.byId(a.team.owner) : a;
  if (!owner.team) expect(owner.createTeam('Negozio')).toBe(true);
  if (b.team && !b.team.left && b.team.id === owner.team!.id) return;
  expect(b.joinTeam(owner.teamInvite()).ok).toBe(true);
  await net.settle();
}

const texts = (e: ChatEngine, conv: string) => (e.messages[conv] ?? []).filter((m) => m.kind === 'text').map((m) => m.text);
const last = (e: ChatEngine, conv: string): Message => { const l = e.messages[conv]; return l[l.length - 1]; };
const systems = (e: ChatEngine, conv: string) => (e.messages[conv] ?? []).filter((m) => m.kind === 'system').map((m) => m.text);

describe('entrare nel team con l’invito del titolare', () => {
  it('una lettura sola: l’operaio entra, i due telefoni si conoscono coi nomi e il ruolo', async () => {
    const net = new Net();
    const anna = net.add('Anna');
    const bruno = net.add('Bruno');
    expect(anna.createTeam('Pellicce Verdi')).toBe(true);
    const code = anna.teamInvite();
    expect(anna.teamInvite()).toBe(code); // finché non è usato resta lo stesso
    expect(bruno.readInvite(code)).toMatchObject({ ok: true, code: { team: 'Pellicce Verdi', ownerName: 'Anna' } });
    expect(bruno.joinTeam(code).ok).toBe(true);
    expect(bruno.state.contacts[anna.id]).toMatchObject({ name: 'Anna', state: 'pending', via: 'team' });
    expect(bruno.canTalk(anna.id)).toBe(false); // non ancora dentro
    await net.settle();
    expect(bruno.team).toMatchObject({ name: 'Pellicce Verdi', owner: anna.id });
    expect(bruno.team!.members[bruno.id]).toMatchObject({ name: 'Bruno', role: 'operatore', remote: 'no' });
    expect(bruno.state.joining).toBeUndefined();
    expect(bruno.state.contacts[anna.id]).toMatchObject({ state: 'ok', via: 'team' });
    expect(anna.state.contacts[bruno.id]).toMatchObject({ name: 'Bruno', state: 'ok', via: 'team' });
    expect(anna.canTalk(bruno.id) && bruno.canTalk(anna.id)).toBe(true);
    expect(anna.state.convs[bruno.id].kind).toBe('direct');
    expect(bruno.state.convs[anna.id].kind).toBe('direct');
    expect(systems(bruno, anna.id)).toContain('Sei entrato nel team «Pellicce Verdi» di Anna');
    expect(anna.state.outbox).toHaveLength(0);
    expect(bruno.state.outbox).toHaveLength(0);
    // l'invito è usato: quello mostrato dopo è nuovo
    expect(anna.teamInvite()).not.toBe(code);
  });

  it('i colleghi compaiono da soli: chi entra conosce tutti quelli che c’erano', async () => {
    const net = new Net();
    const anna = net.add('Anna');
    const bruno = net.add('Bruno');
    const carla = net.add('Carla');
    await pair(net, anna, bruno);
    await pair(net, anna, carla);
    expect(bruno.state.contacts[carla.id]).toMatchObject({ name: 'Carla', via: 'team', state: 'ok' });
    expect(carla.state.contacts[bruno.id]).toMatchObject({ name: 'Bruno', via: 'team', state: 'ok' });
    expect(Object.keys(bruno.state.convs).sort()).toEqual([anna.id, carla.id].sort());
    bruno.sendText(carla.id, 'ciao Carla');
    await net.settle();
    expect(texts(carla, bruno.id)).toEqual(['ciao Carla']);
  });

  it('l’invito vale una volta: un terzo con lo stesso codice non entra e non può scrivere', async () => {
    const net = new Net();
    const anna = net.add('Anna');
    const bruno = net.add('Bruno');
    const carla = net.add('Carla');
    anna.createTeam('Negozio');
    const code = anna.teamInvite();
    bruno.joinTeam(code);
    await net.settle();
    expect(carla.joinTeam(code).ok).toBe(true);
    await net.settle();
    await net.pass(60_000);
    expect(anna.team!.members[carla.id]).toBeUndefined();
    expect(anna.state.contacts[carla.id]).toBeUndefined();
    expect(carla.team).toBeUndefined();
    expect(carla.state.contacts[anna.id].state).toBe('pending');
    expect(carla.sendText(anna.id, 'mi leggi?')).toBeNull();
  });

  it('un invito scaduto non vale; il proprio si rifiuta; il codice della chat di prima si riconosce', async () => {
    const net = new Net();
    const anna = net.add('Anna');
    const bruno = net.add('Bruno');
    anna.createTeam('Negozio');
    const code = anna.teamInvite();
    expect(anna.joinTeam(code)).toEqual({ ok: false, reason: 'mio' });
    expect(bruno.joinTeam(`SFCHAT1.${anna.id}.abcdefghijkl.QQ`)).toEqual({ ok: false, reason: 'vecchio' });
    expect(bruno.joinTeam('ciao')).toEqual({ ok: false, reason: 'non-codice' });
    net.now += 25 * 60 * 60 * 1000;
    bruno.joinTeam(code);
    await net.settle();
    expect(anna.team!.members[bruno.id]).toBeUndefined();
    expect(bruno.team).toBeUndefined();
  });

  it('il link con il codice dentro vale come il codice', async () => {
    const net = new Net();
    const anna = net.add('Anna');
    const bruno = net.add('Bruno');
    anna.createTeam('Negozio');
    expect(bruno.joinTeam(`syncroflow://team/join?code=${encodeURIComponent(anna.teamInvite())}`).ok).toBe(true);
    await net.settle();
    expect(bruno.team?.owner).toBe(anna.id);
  });

  it('conferma e elenco persi: la richiesta ripetuta (invito già usato) fa ripartire l’elenco', async () => {
    const net = new Net();
    const anna = net.add('Anna');
    const bruno = net.add('Bruno');
    anna.createTeam('Negozio');
    net.filter = (from) => from !== 'Anna'; // tutto ciò che parte da Anna si perde
    bruno.joinTeam(anna.teamInvite());
    await net.settle();
    expect(anna.team!.members[bruno.id]).toBeDefined();
    expect(bruno.team).toBeUndefined();
    net.filter = () => true;
    // Anna riprova da sola l'elenco; e anche Bruno rimanda la richiesta
    await net.pass(5000);
    await net.pass(13_000);
    expect(bruno.team?.owner).toBe(anna.id);
    expect(bruno.state.outbox).toHaveLength(0);
    expect(Object.values(anna.team!.members).filter((m) => m.id === bruno.id)).toHaveLength(1);
  });

  it('la richiesta ripetuta da chi è già dentro riceve di nuovo l’elenco', async () => {
    const net = new Net();
    const anna = net.add('Anna');
    const bruno = net.add('Bruno');
    anna.createTeam('Negozio');
    const code = anna.teamInvite();
    bruno.joinTeam(code);
    await net.settle();
    const rev = anna.team!.rev;
    // Bruno perde il team (per esempio un archivio vecchio) e rimanda la stessa richiesta: l'invito è già usato
    bruno.state.team = undefined;
    bruno.joinTeam(code);
    await net.settle();
    expect(bruno.team?.owner).toBe(anna.id);
    expect(anna.team!.rev).toBe(rev);
  });

  it('non si entra in un altro team se si è già in un team con altre persone', async () => {
    const net = new Net();
    const anna = net.add('Anna');
    const bruno = net.add('Bruno');
    const dario = net.add('Dario');
    await pair(net, anna, bruno);
    dario.createTeam('Altro');
    expect(bruno.joinTeam(dario.teamInvite())).toEqual({ ok: false, reason: 'gia-nel-team' });
    expect(anna.createTeam('Di nuovo')).toBe(false);
  });
});

describe('il titolare gestisce il team', () => {
  it('toglie un operaio: lo sa, non scrive e non riceve più; gli altri smettono di parlargli', async () => {
    const net = new Net();
    const anna = net.add('Anna');
    const bruno = net.add('Bruno');
    const carla = net.add('Carla');
    await pair(net, anna, bruno);
    await pair(net, anna, carla);
    expect(anna.removeMember(bruno.id)).toBe(true);
    await net.settle();
    expect(bruno.team?.left).toBe(true);
    expect(systems(bruno, anna.id)).toContain('Anna ti ha tolto dal team');
    expect(carla.team!.members[bruno.id].removed).toBe(true);
    expect(carla.canTalk(bruno.id)).toBe(false);
    expect(bruno.sendText(anna.id, 'ancora qui?')).toBeNull();
    expect(carla.sendText(bruno.id, 'ciao')).toBeNull();
    // anche un messaggio fatto a mano da Bruno non entra più
    const before = texts(anna, bruno.id).length;
    bruno.state.team = { ...bruno.team!, left: undefined, members: { ...bruno.team!.members, [bruno.id]: { ...bruno.team!.members[bruno.id], removed: undefined } } };
    bruno.sendText(anna.id, 'fammi rientrare');
    await net.settle();
    expect(texts(anna, bruno.id)).toHaveLength(before);
    // la storia resta
    expect(anna.state.convs[bruno.id]).toBeDefined();
  });

  it('ruolo e permesso cambiati arrivano a tutti', async () => {
    const net = new Net();
    const anna = net.add('Anna');
    const bruno = net.add('Bruno');
    const carla = net.add('Carla');
    await pair(net, anna, bruno);
    await pair(net, anna, carla);
    expect(anna.setRole(bruno.id, 'responsabile')).toBe(true);
    expect(anna.setRole(bruno.id, 'titolare')).toBe(false);
    expect(anna.setRemote(carla.id, 'always')).toBe(true);
    await net.settle();
    expect(bruno.team!.members[bruno.id].role).toBe('responsabile');
    expect(carla.team!.members[bruno.id].role).toBe('responsabile');
    expect(bruno.team!.members[carla.id].remote).toBe('always');
    // solo il titolare cambia il team
    expect(bruno.removeMember(carla.id)).toBe(false);
    expect(bruno.setRemote(bruno.id, 'always')).toBe(false);
  });

  it('un elenco più vecchio, o mandato da chi non è il titolare, non vale', async () => {
    const net = new Net();
    const anna = net.add('Anna');
    const bruno = net.add('Bruno');
    const carla = net.add('Carla');
    await pair(net, anna, bruno);
    await pair(net, anna, carla);
    const old = net.wire.filter((w) => w.from === 'Anna' && net.peek(w)?.t === 'roster' && w.topic === inboxTopic(bruno.id)).shift()!.env;
    anna.setRole(bruno.id, 'lettura');
    await net.settle();
    bruno.receive(copy(old));
    await net.settle();
    expect(bruno.team!.members[bruno.id].role).toBe('lettura');
    expect(bruno.team!.members[carla.id]).toBeDefined();
  });

  it('il nome nuovo del titolare arriva nell’elenco', async () => {
    const net = new Net();
    const anna = net.add('Anna');
    const bruno = net.add('Bruno');
    await pair(net, anna, bruno);
    anna.setName('Anna Verdi');
    await net.settle();
    expect(bruno.team!.members[anna.id].name).toBe('Anna Verdi');
  });
});

describe('permessi del team decisi dal titolare (2/12)', () => {
  it('il Responsabile invita: chiede il codice al titolare, un terzo telefono entra col codice', async () => {
    const net = new Net();
    const anna = net.add('Anna');
    const bruno = net.add('Bruno');
    const dario = net.add('Dario');
    await pair(net, anna, bruno);
    // da Operatore non può
    expect(bruno.mayDo('invitare')).toBe(false);
    expect(bruno.teamInvite()).toBe('');
    expect(bruno.invitePending).toBe(false);
    anna.setRole(bruno.id, 'responsabile');
    await net.settle();
    expect(bruno.mayDo('invitare')).toBe(true);
    expect(bruno.teamInvite()).toBe(''); // il codice arriva dal titolare
    expect(bruno.invitePending).toBe(true);
    await net.settle();
    const code = bruno.teamInvite();
    expect(code).not.toBe('');
    expect(bruno.teamInvite()).toBe(code);
    // il codice del titolare resta un altro
    expect(anna.teamInvite()).not.toBe(code);
    expect(dario.readInvite(code)).toMatchObject({ ok: true, code: { ownerName: 'Anna' } });
    expect(dario.joinTeam(code).ok).toBe(true);
    await net.settle();
    expect(dario.team?.owner).toBe(anna.id);
    expect(bruno.team!.members[dario.id]).toBeDefined();
    // è entrato qualcuno: il prossimo codice si richiede
    expect(bruno.state.delegated).toBeUndefined();
  });

  it('il titolare concede «persone» e «ruoli»: il collega toglie, cambia ruolo e permesso da remoto (non al titolare)', async () => {
    const net = new Net();
    const anna = net.add('Anna');
    const bruno = net.add('Bruno');
    const carla = net.add('Carla');
    const dario = net.add('Dario');
    await pair(net, anna, bruno);
    await pair(net, anna, carla);
    await pair(net, anna, dario);
    expect(bruno.setRole(carla.id, 'lettura')).toBe(false);
    expect(bruno.removeMember(dario.id)).toBe(false);
    const perms = copy(anna.perms);
    perms.operatore.ruoli = true;
    perms.operatore.persone = true;
    expect(anna.setPerms(perms)).toBe(true);
    await net.settle();
    expect(bruno.team!.perms).toBeDefined();
    expect(bruno.mayDo('ruoli') && bruno.mayDo('persone')).toBe(true);
    expect(bruno.setRole(carla.id, 'responsabile')).toBe(true);
    expect(bruno.setRemote(carla.id, 'always')).toBe(true);
    expect(bruno.removeMember(dario.id)).toBe(true);
    await net.settle();
    expect(carla.team!.members[carla.id]).toMatchObject({ role: 'responsabile', remote: 'always' });
    expect(dario.team?.left).toBe(true);
    expect(systems(anna, bruno.id)).toEqual(expect.arrayContaining([
      'Bruno ha dato a Carla il ruolo Responsabile', 'Bruno ha tolto Dario dal team',
    ]));
    // mai sul titolare, mai su sé stessi, mai «titolare»
    expect(bruno.setRole(anna.id, 'lettura')).toBe(false);
    expect(bruno.removeMember(anna.id)).toBe(false);
    expect(bruno.setRole(bruno.id, 'responsabile')).toBe(false);
    expect(bruno.setRole(carla.id, 'titolare')).toBe(false);
  });

  it('una richiesta fatta a mano senza permesso: il titolare non la esegue', async () => {
    const net = new Net();
    const anna = net.add('Anna');
    const bruno = net.add('Bruno');
    const carla = net.add('Carla');
    await pair(net, anna, bruno);
    await pair(net, anna, carla);
    // Bruno (Operatore) finge di avere il permesso sul suo telefono
    bruno.state.team!.perms = { ...copy(anna.perms), operatore: { ...anna.perms.operatore, persone: true } };
    expect(bruno.removeMember(carla.id)).toBe(true); // la chiede
    await net.settle();
    expect(anna.team!.members[carla.id].removed).toBeUndefined();
    expect(carla.team?.left).toBeUndefined();
  });

  it('chi ha «ruoli» cambia la tabella; la tabella arriva a tutti', async () => {
    const net = new Net();
    const anna = net.add('Anna');
    const bruno = net.add('Bruno');
    const carla = net.add('Carla');
    await pair(net, anna, bruno);
    await pair(net, anna, carla);
    anna.setRole(bruno.id, 'responsabile');
    const perms = copy(anna.perms);
    perms.responsabile.ruoli = true;
    anna.setPerms(perms);
    await net.settle();
    const next = copy(bruno.perms);
    next.operatore.eliminare = true;
    expect(bruno.setPerms(next)).toBe(true);
    await net.settle();
    expect(anna.perms.operatore.eliminare).toBe(true);
    expect(carla.perms.operatore.eliminare).toBe(true);
    expect(systems(anna, bruno.id)).toContain('Bruno ha cambiato i permessi dei ruoli');
    // la riga del titolare non si tocca
    next.titolare.eliminare = false;
    bruno.setPerms(next);
    await net.settle();
    expect(anna.perms.titolare.eliminare).toBe(true);
  });
});

describe('da lontano: internet solo col permesso del titolare', () => {
  async function far() {
    const net = new Net();
    const anna = net.add('Anna');
    const bruno = net.add('Bruno');
    await pair(net, anna, bruno); // l'invito sul Wi-Fi del negozio
    net.internetOnly = true; // poi Bruno va a casa
    return { net, anna, bruno };
  }

  it('senza permesso nessun messaggio passa da internet, in nessuno dei due versi', async () => {
    const { net, anna, bruno } = await far();
    anna.sendText(bruno.id, 'ci sei?');
    bruno.sendText(anna.id, 'sono a casa');
    await net.pass(5000);
    expect(texts(bruno, anna.id)).toEqual(['sono a casa']);
    expect(texts(anna, bruno.id)).toEqual(['ci sei?']);
    expect(statusOf(last(anna, bruno.id))).toBe('pending');
    expect(net.wire.filter((w) => w.via === 'net' && ['msg', 'hello', 'read'].includes(net.peek(w)?.t))).toEqual([]);
  });

  it('un telefono che ci prova lo stesso viene scartato da chi riceve', async () => {
    const { net, anna, bruno } = await far();
    net.rogue.add('Bruno');
    bruno.sendText(anna.id, 'passo lo stesso');
    await net.pass(5000);
    expect(texts(anna, bruno.id)).toEqual([]);
    expect(statusOf(last(bruno, anna.id))).toBe('sent'); // partito, ma nessuno lo conferma
  });

  it('l’operaio chiede, il titolare dice «sì, per oggi»: i messaggi passano; a fine giornata di nuovo no', async () => {
    const { net, anna, bruno } = await far();
    bruno.sendText(anna.id, 'posso lavorare da casa?');
    expect(bruno.askRemote()).toBe(true);
    await net.settle();
    expect(Object.keys(anna.team!.asks ?? {})).toEqual([bruno.id]);
    expect(anna.setRemote(bruno.id, endOfDay(net.now))).toBe(true);
    expect(anna.team!.asks?.[bruno.id]).toBeUndefined();
    await net.settle();
    expect(grantLabel(bruno.team!.members[bruno.id].remote, net.now)).toBe('Fino alle 23:59');
    // la fila di Bruno riparte (al prossimo giro) e il messaggio arriva da internet
    await net.pass(20_000);
    expect(texts(anna, bruno.id)).toEqual(['posso lavorare da casa?']);
    anna.sendText(bruno.id, 'sì, per oggi');
    await net.settle();
    expect(texts(bruno, anna.id)).toContain('sì, per oggi');
    // il giorno dopo il permesso non vale più
    net.now = endOfDay(net.now) + 60_000;
    anna.sendText(bruno.id, 'buongiorno');
    await net.pass(5000);
    expect(texts(bruno, anna.id)).not.toContain('buongiorno');
  });

  it('anche un «no» arriva all’operaio: lo leggono tutti e due nella chat e la richiesta si chiude', async () => {
    const { net, anna, bruno } = await far();
    expect(bruno.askRemote()).toBe(true);
    expect(bruno.state.askedAt).toBeDefined();
    await net.settle();
    // il permesso era già «no»: prima la risposta non partiva
    expect(anna.setRemote(bruno.id, 'no')).toBe(true);
    await net.settle();
    expect(anna.team!.asks?.[bruno.id]).toBeUndefined();
    expect(bruno.state.askedAt).toBeUndefined();
    expect(bruno.team!.members[bruno.id].answeredAt).toBeDefined();
    expect(systems(bruno, anna.id)).toContain('Anna ha risposto no: ti colleghi solo sulla stessa rete Wi-Fi');
    expect(systems(anna, bruno.id)).toContain('Hai detto a Bruno di collegarsi solo sulla stessa rete Wi-Fi');
    // senza una richiesta, rimettere lo stesso permesso non manda niente
    expect(anna.setRemote(bruno.id, 'no')).toBe(false);
    // poi «sempre»: la nuova risposta arriva anche senza domanda
    expect(anna.setRemote(bruno.id, 'always')).toBe(true);
    await net.pass(20_000);
    expect(systems(bruno, anna.id)).toContain('Anna ti ha permesso di collegarti anche da remoto, sempre');
  });

  it('una strada chiusa verso un collega non ferma gli altri', async () => {
    const net = new Net();
    const anna = net.add('Anna');
    const bruno = net.add('Bruno');
    const carla = net.add('Carla');
    await pair(net, anna, bruno);
    await pair(net, anna, carla);
    anna.setRemote(bruno.id, 'always');
    await net.settle();
    net.internetOnly = true; // Carla senza permesso
    anna.sendText(carla.id, 'per Carla');
    await net.settle();
    anna.sendText(bruno.id, 'per Bruno');
    await net.settle();
    expect(texts(bruno, anna.id)).toEqual(['per Bruno']);
    expect(texts(carla, anna.id)).toEqual([]);
    // Carla torna in negozio: sul Wi-Fi parte subito
    net.internetOnly = false;
    anna.linkUp(carla.id);
    await net.settle();
    expect(texts(carla, anna.id)).toEqual(['per Carla']);
  });

  it('il titolare impara l’indirizzo sul Wi-Fi dell’operaio dal suo «ci sono»', async () => {
    const net = new Net();
    const anna = net.add('Anna');
    const bruno = net.add('Bruno');
    net.addrs.set('Bruno', ['192.168.8.115:47821', '8.8.8.8:47821']);
    await pair(net, anna, bruno);
    expect(anna.state.contacts[bruno.id].addrs).toEqual(['192.168.8.115:47821']);
    expect(anna.team!.members[bruno.id].addrs).toEqual(['192.168.8.115:47821']);
    anna.setRole(bruno.id, 'lettura');
    await net.settle();
    net.addrs.set('Bruno', ['192.168.8.120:47821']);
    bruno.online();
    await net.settle();
    expect(anna.state.contacts[bruno.id].addrs).toEqual(['192.168.8.120:47821']);
  });
});

describe('foto del profilo nel team', () => {
  const FOTO_A = 'data:image/jpeg;base64,QUFBQQ==';
  const FOTO_B = 'data:image/png;base64,QkJCQg==';

  it('chi entra riceve la foto del titolare, e la sua arriva al titolare', async () => {
    const net = new Net();
    const anna = net.add('Anna');
    const bruno = net.add('Bruno');
    anna.setPhoto(FOTO_A);
    bruno.setPhoto(FOTO_B); // prima di entrare: non ha ancora nessuno a cui mandarla
    await pair(net, anna, bruno);
    await net.pass(20_000);
    expect(bruno.state.contacts[anna.id].photo).toBe(FOTO_A);
    expect(anna.state.contacts[bruno.id].photo).toBe(FOTO_B);
  });

  it('una foto cambiata o tolta arriva ai colleghi; una troppo grande resta sul telefono', async () => {
    const net = new Net();
    const anna = net.add('Anna');
    const bruno = net.add('Bruno');
    await pair(net, anna, bruno);
    anna.setPhoto(FOTO_A);
    await net.settle();
    expect(bruno.state.contacts[anna.id].photo).toBe(FOTO_A);
    anna.setPhoto('');
    await net.settle();
    expect(bruno.state.contacts[anna.id].photo).toBeUndefined();
    anna.setPhoto(`data:image/jpeg;base64,${'A'.repeat(LIMITS.photo)}`);
    await net.settle();
    expect(bruno.state.contacts[anna.id].photo).toBeUndefined();
  });

  it('una foto al limite (320 px) arriva e la sua busta sta in una riga del Wi-Fi', async () => {
    const net = new Net();
    const anna = net.add('Anna');
    const bruno = net.add('Bruno');
    await pair(net, anna, bruno);
    const big = `data:image/jpeg;base64,${'A'.repeat(LIMITS.photo - 23)}`;
    expect(big.length).toBe(LIMITS.photo);
    anna.setPhoto(big);
    await net.settle();
    expect(bruno.state.contacts[anna.id].photo).toBe(big);
    const longest = Math.max(...net.wire.map((w) => JSON.stringify(w.env).length));
    expect(longest).toBeLessThan(MAX_LINE);
  });

  it('chi rientra dopo essere stato tolto riparte senza permesso fuori dal negozio', async () => {
    const net = new Net();
    const anna = net.add('Anna');
    const bruno = net.add('Bruno');
    await pair(net, anna, bruno);
    anna.setRemote(bruno.id, 'always');
    anna.removeMember(bruno.id);
    await net.settle();
    await pair(net, anna, bruno);
    expect(anna.team!.members[bruno.id].remote).toBe('no');
    expect(anna.team!.members[bruno.id].removed).toBeUndefined();
  });
});

describe('telefoni della prima versione (collegati col QR della chat)', () => {
  it('l’archivio di prima, senza team, si apre intatto; si legge ma non si scrive', () => {
    const net = new Net();
    const sara = newKeyPair(random);
    const mario = newKeyPair(random);
    const t0 = net.now - 3600_000;
    const old: ChatSnapshot = {
      state: {
        v: 1, me: { id: sara.publicKey, name: 'Sara' },
        contacts: { [mario.publicKey]: { id: mario.publicKey, name: 'Mario', addedAt: t0, via: 'qr', state: 'ok' } },
        convs: { [mario.publicKey]: { id: mario.publicKey, kind: 'direct', name: '', members: [], rev: 0, createdAt: t0, unread: 1 } },
        outbox: [{ eid: 'eid-vecchio-1', to: mario.publicKey, p: { t: 'pair', eid: 'eid-vecchio-1', token: 'tokentoken12', name: 'Sara', s: sara.publicKey, r: mario.publicKey } as any, state: 'queued', tries: 0, fails: 0, nextAt: 0 }],
        invites: [{ token: 'vecchioinvito', exp: net.now + 1000 }],
      },
      messages: { [mario.publicKey]: [{ id: 'm1abcdef', conv: mario.publicKey, from: mario.publicKey, kind: 'text', text: 'Ciao', at: t0, arrivedAt: t0 }] },
    };
    const engine = net.add('Sara', copy(old), sara.secretKey);
    expect(engine.state.contacts[mario.publicKey]).toMatchObject({ name: 'Mario', via: 'qr' });
    expect(texts(engine, mario.publicKey)).toEqual(['Ciao']);
    expect(engine.state.outbox).toEqual([]); // la richiesta col QR non parte più
    expect(engine.team).toBeUndefined();
    expect(engine.canTalk(mario.publicKey)).toBe(false);
    expect(engine.sendText(mario.publicKey, 'ci sei?')).toBeNull();
  });

  it('Mario entra nel team di Sara con la stessa chiave: la stessa conversazione continua', async () => {
    const net = new Net();
    const sara = newKeyPair(random);
    const mario = newKeyPair(random);
    const t0 = net.now - 3600_000;
    const saraOld: ChatSnapshot = {
      state: { v: 1, me: { id: sara.publicKey, name: 'Sara' }, contacts: { [mario.publicKey]: { id: mario.publicKey, name: 'Mario', addedAt: t0, via: 'qr', state: 'ok' } },
        convs: { [mario.publicKey]: { id: mario.publicKey, kind: 'direct', name: '', members: [], rev: 0, createdAt: t0, unread: 0 } }, outbox: [], invites: [] },
      messages: { [mario.publicKey]: [{ id: 'm1abcdef', conv: mario.publicKey, from: mario.publicKey, kind: 'text', text: 'Ciao', at: t0, arrivedAt: t0 }] },
    };
    const marioOld: ChatSnapshot = {
      state: { v: 1, me: { id: mario.publicKey, name: 'Mario' }, contacts: { [sara.publicKey]: { id: sara.publicKey, name: 'Sara', addedAt: t0, via: 'qr', state: 'ok' } },
        convs: { [sara.publicKey]: { id: sara.publicKey, kind: 'direct', name: '', members: [], rev: 0, createdAt: t0, unread: 0 } }, outbox: [], invites: [] },
      messages: { [sara.publicKey]: [{ id: 'm1abcdef', conv: sara.publicKey, from: mario.publicKey, kind: 'text', text: 'Ciao', at: t0, arrivedAt: t0, to: { [sara.publicKey]: 'read' } }] },
    };
    const s = net.add('Sara', saraOld, sara.secretKey);
    const m = net.add('Mario', marioOld, mario.secretKey);
    s.createTeam('Negozio');
    expect(m.joinTeam(s.teamInvite()).ok).toBe(true);
    await net.settle();
    expect(s.state.contacts[mario.publicKey].via).toBe('team');
    expect(Object.keys(s.state.convs)).toEqual([mario.publicKey]);
    m.sendText(sara.publicKey, 'eccomi nel team');
    await net.settle();
    expect(texts(s, mario.publicKey)).toEqual(['Ciao', 'eccomi nel team']);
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

  it('3/12: la conferma parte solo dopo la scrittura in memoria di chi riceve (messaggio perso sul Poco)', async () => {
    const net = new Net();
    let release: () => void = () => {};
    let saves = 0;
    net.persists.set('Bruno', () => { saves += 1; return saves === 1 ? Promise.resolve() : new Promise<void>((r) => { release = r; }); });
    const anna = net.add('Anna');
    const bruno = net.add('Bruno');
    await pair(net, anna, bruno);
    saves = 1; // da qui ogni scrittura aspetta
    anna.sendText(bruno.id, 'salvato prima di confermare');
    await net.settle();
    expect(texts(bruno, anna.id)).toEqual(['salvato prima di confermare']);
    expect(statusOf(last(anna, bruno.id))).toBe('sent');
    release();
    await net.settle();
    expect(statusOf(last(anna, bruno.id))).toBe('delivered');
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
    expect(bruno.state.contacts[carla.id]).toMatchObject({ name: 'Carla', via: 'team' });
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

describe('in linea e ultimo accesso', () => {
  it('chi batte è in linea; chi dice «esco» resta raggiungibile finché si sente; poi resta l’ora dell’ultimo contatto', async () => {
    const net = new Net();
    const anna = net.add('Anna');
    const bruno = net.add('Bruno');
    await pair(net, anna, bruno);
    net.now += 5 * 60_000;
    bruno.beat();
    await net.settle();
    const seen = anna.state.contacts[bruno.id].seenAt;
    expect(seen).toBe(net.now);
    expect(presenceOf(anna.state.contacts[bruno.id], false, net.now, ONLINE_MS).online).toBe(true);
    expect(presenceLabel(presenceOf(anna.state.contacts[bruno.id], false, net.now, ONLINE_MS), net.now)).toBe('In linea da poco');

    // battito senza risposta: Bruno non riceve un «ci sei?» indietro
    const before = net.wire.length;
    bruno.beat();
    await net.settle();
    expect(net.wire.length - before).toBe(1);

    net.now += 60_000;
    bruno.beat(true);
    await net.settle();
    const c = anna.state.contacts[bruno.id];
    expect(c.away).toBe(true);
    // «esco» con il Wi-Fi ancora collegato: raggiungibile, app in secondo piano (non «fuori linea»)
    const p = presenceOf(c, true, net.now, ONLINE_MS);
    expect(p).toMatchObject({ online: true, away: true });
    expect(presenceLabel(p, net.now)).toBe('Raggiungibile da poco');
    // e finché il suo ultimo segnale è recente, anche senza Wi-Fi
    expect(presenceLabel(presenceOf(c, false, net.now + 10_000, ONLINE_MS), net.now)).toBe('Raggiungibile da poco');
    // poi tace del tutto (telefono spento, o l'app fermata dal sistema): ultimo accesso
    const gone = presenceOf(c, false, net.now + ONLINE_MS, ONLINE_MS);
    expect(gone.online).toBe(false);
    expect(gone.away).toBeUndefined();
    expect(presenceLabel(gone, net.now + ONLINE_MS)).toBe('Ultimo accesso 1 min fa');
    expect(presenceLabel(gone, net.now + 2 * 3_600_000)).toBe(`Ultimo accesso oggi alle ${clock(net.now)}`);

    net.now += 30_000;
    bruno.beat();
    await net.settle();
    expect(anna.state.contacts[bruno.id].away).toBeUndefined();
    expect(presenceOf(anna.state.contacts[bruno.id], false, net.now, ONLINE_MS).online).toBe(true);
    expect(presenceOf(anna.state.contacts[bruno.id], false, net.now + ONLINE_MS, ONLINE_MS).online).toBe(false);
  });

  it('chi è dietro resta «Raggiungibile» anche quando risponde o scrive: lo dice ogni suo «ci sono»', async () => {
    const net = new Net();
    const anna = net.add('Anna');
    const bruno = net.add('Bruno');
    await pair(net, anna, bruno);
    net.now += 5 * 60_000;
    bruno.beat(true); // app di Bruno in secondo piano
    await net.settle();
    expect(anna.state.contacts[bruno.id].away).toBe(true);
    // Anna si riaccende e chiede «ci sei?» a tutti: la risposta di Bruno dice ancora «dietro»
    net.now += 30_000;
    anna.online();
    await net.settle();
    expect(anna.state.contacts[bruno.id].away).toBe(true);
    expect(anna.state.contacts[bruno.id].seenAt).toBe(net.now);
    // un messaggio di Bruno (da dietro, per esempio dal servizio) aggiorna l'ora ma non lo fa tornare «In linea»
    net.now += 30_000;
    bruno.sendText(anna.id, 'arrivo');
    await net.settle();
    expect(anna.state.contacts[bruno.id].away).toBe(true);
    expect(anna.state.contacts[bruno.id].seenAt).toBe(net.now);
    // Bruno riapre l'app: In linea
    net.now += 30_000;
    bruno.beat();
    await net.settle();
    expect(anna.state.contacts[bruno.id].away).toBeUndefined();
    anna.online();
    await net.settle();
    expect(anna.state.contacts[bruno.id].away).toBeUndefined();
  });

  it('da internet il battito passa solo col permesso, come i messaggi', async () => {
    const net = new Net();
    const anna = net.add('Anna');
    const bruno = net.add('Bruno');
    await pair(net, anna, bruno);
    const seen = anna.state.contacts[bruno.id].seenAt;
    net.internetOnly = true;
    net.now += 5 * 60_000;
    bruno.beat();
    await net.settle();
    expect(anna.state.contacts[bruno.id].seenAt).toBe(seen);
    anna.setRemote(bruno.id, 'always');
    await net.settle();
    net.now += 60_000;
    bruno.beat();
    await net.settle();
    expect(anna.state.contacts[bruno.id].seenAt).toBe(net.now);
  });

  it('«da quando» resta finché si sente; l’elenco nuovo del titolare non cancella l’ultimo accesso (2/12)', async () => {
    const net = new Net();
    const anna = net.add('Anna');
    const bruno = net.add('Bruno');
    const carla = net.add('Carla');
    await pair(net, anna, bruno);
    await pair(net, anna, carla);
    anna.setRemote(carla.id, 'always');
    anna.setRemote(bruno.id, 'always');
    await net.settle();
    net.now += 5 * 60_000;
    carla.beat();
    await net.settle();
    const start = net.now;
    for (let i = 0; i < 24; i++) { net.now += 30_000; carla.beat(); await net.settle(); }
    const on = presenceOf(bruno.state.contacts[carla.id], false, net.now, ONLINE_MS);
    expect(on.since).toBe(start);
    expect(presenceLabel(on, net.now)).toBe('In linea da 12 min');
    // Carla si stacca; poi il titolare cambia il team (elenco nuovo a tutti)
    net.now += 10 * 60_000;
    anna.setRole(bruno.id, 'responsabile');
    await net.settle();
    const off = presenceOf(bruno.state.contacts[carla.id], false, net.now, ONLINE_MS);
    expect(off.online).toBe(false);
    expect(presenceLabel(off, net.now)).toBe('Ultimo accesso 10 min fa');
    // torna: «da quando» riparte
    carla.beat();
    await net.settle();
    expect(presenceLabel(presenceOf(bruno.state.contacts[carla.id], false, net.now, ONLINE_MS), net.now)).toBe('In linea da poco');
  });

  it('scritte: ieri, giorni prima, mai', () => {
    const now = new Date(2026, 11, 2, 9, 0).getTime();
    const ieri = new Date(2026, 11, 1, 18, 40).getTime();
    const prima = new Date(2026, 10, 28, 10, 2).getTime();
    expect(presenceLabel({ online: false, seenAt: ieri }, now)).toBe('Ultimo accesso ieri alle 18:40');
    expect(presenceLabel({ online: false, seenAt: prima }, now)).toBe('Ultimo accesso il 28/11 alle 10:02');
    expect(presenceLabel({ online: false }, now)).toBe('Non ancora collegato');
    expect(presenceLabel({ online: false, seenAt: now - 30_000 }, now)).toBe('Ultimo accesso poco fa');
    expect(presenceLabel({ online: false, seenAt: now - 12 * 60_000 }, now)).toBe('Ultimo accesso 12 min fa');
    expect(presenceLabel({ online: true, since: now - 3 * 3_600_000 }, now)).toBe('In linea da 3 h');
    expect(presenceLabel({ online: true, away: true, since: now - 25 * 60_000 }, now)).toBe('Raggiungibile da 25 min');
    expect(presenceLabel({ online: true }, now)).toBe('In linea');
    expect(presenceOf(undefined, true, now).online).toBe(false);
  });
});
