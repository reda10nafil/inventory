// Rete del team (NET1, 2 dicembre 2026): il motore che tiene uguali i dati dell'app tra i telefoni del team e fa da
// ponte per la chat. Come il motore della chat, non sa nulla di React, del telefono o di Supabase: riceve da fuori
// l'orologio, i numeri casuali, la chiave segreta, la copia (`Replica`) e una funzione che consegna una busta a un
// collega (la strada la sceglie chi la passa: Wi-Fi del negozio prima, internet col permesso). Si prova con Jest su
// una rete finta di tre telefoni (`__tests__/syncEngine.test.ts`).
//
// - SUBITO: ogni modifica fatta qui parte intera ai colleghi che raggiungo adesso; chi la riceve la applica e la gira
//   agli altri che raggiunge lui (mai indietro, mai due volte: il vettore dice se l'ha già vista). Così fa da ponte
//   per i dati senza fare niente di speciale (D6).
// - RECUPERO: ogni 30 s, e appena un collega si collega, gli dico il mio vettore (`have`). Se gli manca qualcosa che
//   ho io, gliela mando a pacchetti (`ops` con `pass`), poi `end` col mio vettore: se ha preso tutti i pacchetti, unisce
//   il vettore. Un pacchetto perso non fa danni: il giro dopo lo rimanda. Niente conferme per busta.
// - PONTE DELLA CHAT: nel `have` dico chi raggiungo. Se la chat non ha strada diretta verso qualcuno, il motore manda
//   la busta (già chiusa per lui) a un collega che lo raggiunge (`fw`), che gliela consegna (`fwd`). Se un tratto passa
//   da internet, vale il permesso tra chi scrive e chi legge (`chatNetOk`), come senza ponte.
// - CHI PUÒ SCRIVERE (D7): si applicano solo modifiche fatte da persone attive del team che possono scrivere.
// - PRIMA UNIONE (D8): finché questo telefono non ha scelto, non prende né manda dati (`enabled`); il ponte sì.
import { open, randomId, seal, sharedKey, utf8Bytes, type RandomBytes } from '../chat/crypto';
import { parseEnvelope } from '../chat/wire';
import type { Envelope, PeerId } from '../chat/types';
import { nodeOfHlc, type Op, type Patch, type Replica, type Vec } from './replica';
import { SYNC_LIMITS, batches, laneOf, parseSyncPayload, type Lane, type Reach, type SyncPayload } from './wire';

export type Via = 'lan' | 'net';
/** Strada diretta verso un collega adesso. */
export type Route = 'lan' | 'net' | null;

/** Nodo di un telefono nelle ore delle modifiche: i primi 11 caratteri della sua chiave pubblica. */
export const nodeOf = (peer: PeerId): string => peer.slice(0, 11);

/** Una foto chiesta senza pezzi nuovi da tanto si richiede (anche a un altro collega). */
const FILE_IDLE_MS = 60_000;
export const HAVE_MS = 30_000;
/** chi raggiunge chi vale per così tanto dopo l'ultimo `have` */
export const REACH_MS = 75_000;
const PASS_MS = 5 * 60_000;
/** un `have` di risposta non più di uno ogni tanto per collega */
const REPLY_MS = 3_000;
/** lo stesso giro di recupero non riparte prima di così */
const PASS_REPEAT_MS = 20_000;

/** Ordine del recupero: prima ciò che serve per leggere i prodotti, la Cronologia per ultima. */
export const COLL_ORDER = ['fields', 'libraries', 'locations', 'shelves', 'furtypes', 'contacts', 'layout', 'gs1', 'automations', 'deleted', 'products', 'timeline'] as const;

export interface SyncDeps {
  secretKey: string;
  myId: PeerId;
  now: () => number;
  random: RandomBytes;
  replica: Replica;
  /** colleghi del team adesso (io escluso) */
  members: () => PeerId[];
  /** questa persona può cambiare i dati (attiva nel team, ruolo diverso da «Solo lettura») */
  canWrite: (peer: PeerId) => boolean;
  /** strada diretta verso un collega adesso (Wi-Fi o internet col permesso) */
  route: (peer: PeerId) => Route;
  /** consegna una busta a un collega sulla sua strada diretta, nella corsia data; true se partita */
  send: (peer: PeerId, env: Envelope, lane: Lane) => Promise<boolean> | boolean;
  /** la chat può passare da internet tra queste due persone (regola del ponte per la chat, D6) */
  chatNetOk: (a: PeerId, b: PeerId) => boolean;
  /** modifiche arrivate da mettere nella schermata */
  onPatches?: (patches: Patch[]) => void;
  /** una busta della chat girata da un ponte, per il motore della chat */
  onChat?: (env: Envelope, via: Via) => void;
  /** qualcosa da salvare (copia, vettore) */
  changed?: () => void;
  /** foto sul Wi-Fi (T9): leggere e scrivere un file dell'app in base64 (null / false: non c'è, non si può) */
  files?: { read(uri: string): Promise<string | null>; write(uri: string, base64: string): Promise<boolean> };
  /** una foto è arrivata ed è scritta */
  onFile?: (uri: string) => void;
  log?: (msg: string) => void;
}

interface PeerInfo {
  vec?: Vec;
  off?: boolean;
  reach: Reach[];
  reachAt: number;
  haveSentAt: number;
  replyAt: number;
  heardAt: number;
  /** ultimo giro di recupero mandato e per quale vettore */
  passAt: number;
  passVec: string;
}

type Body<P> = P extends unknown ? Omit<P, 's' | 'r'> : never;

interface PassIn { got: number; n?: number; vec?: Vec; at: number }

export class SyncEngine {
  enabled = false;
  private readonly d: SyncDeps;
  private readonly peers = new Map<PeerId, PeerInfo>();
  private readonly keys = new Map<PeerId, Uint8Array>();
  private readonly passes = new Map<string, PassIn>();
  /** quante modifiche troppo grandi non sono partite */
  tooBig = 0;
  /** buste girate come ponte (per il resoconto) */
  relayed = 0;
  /** foto mandate e ricevute sul Wi-Fi */
  filesOut = 0;
  filesIn = 0;
  private readonly wants = new Map<string, { tried: Set<PeerId>; at: number; asked: PeerId | null }>();
  private readonly incoming = new Map<string, { from: PeerId; n: number; parts: (string | undefined)[]; got: number; at: number }>();

  constructor(deps: SyncDeps) { this.d = deps; }

  get replica(): Replica { return this.d.replica; }

  /** La prima unione è scelta: da adesso si prendono e si mandano i dati. */
  enable(): void {
    if (this.enabled) return;
    this.enabled = true;
    for (const p of this.d.members()) this.sendHave(p, false);
  }

  // -------------------------------------------------------------------------
  // Modifiche fatte qui
  // -------------------------------------------------------------------------
  /** Modifiche appena fatte su questo telefono (da `Replica.local`): partono subito a chi raggiungo. */
  pushLocal(ops: readonly Op[]): void {
    if (!this.enabled || !ops.length) return;
    this.d.changed?.();
    for (const peer of this.d.members()) {
      if (!this.d.route(peer) || this.peers.get(peer)?.off) continue;
      this.sendOps(peer, ops, { whole: true });
    }
  }

  // -------------------------------------------------------------------------
  // Giro di controllo
  // -------------------------------------------------------------------------
  /** Ogni tanto (30 s): `have` ai colleghi raggiungibili; pulizia dei giri di recupero vecchi. */
  tick(): void {
    const now = this.d.now();
    for (const [k, p] of this.passes) if (now - p.at > PASS_MS) this.passes.delete(k);
    this.fileTick(now);
    for (const peer of this.d.members()) {
      const info = this.info(peer);
      if (this.d.route(peer) && now - info.haveSentAt >= HAVE_MS - 2_000) this.sendHave(peer, false);
    }
  }

  /** Un collega è appena raggiungibile (Wi-Fi collegato, o sentito da internet dopo un po'): ci si scambia il vettore. */
  linkUp(peer: PeerId): void {
    if (!this.d.members().includes(peer)) return;
    this.sendHave(peer, false);
    // chi raggiungo è cambiato: lo dico anche agli altri (servono a sapere che posso fare da ponte)
    const now = this.d.now();
    for (const other of this.d.members()) {
      if (other === peer || !this.d.route(other) || now - this.info(other).haveSentAt < REPLY_MS) continue;
      this.sendHave(other, false);
    }
  }

  /** Chi raggiungo io direttamente (va nel `have`). */
  private myReach(): Reach[] {
    const out: Reach[] = [];
    for (const p of this.d.members()) {
      const r = this.d.route(p);
      if (r) out.push(r === 'net' ? { p, n: 1 } : { p });
    }
    return out;
  }

  private sendHave(peer: PeerId, reply: boolean): void {
    const info = this.info(peer);
    const now = this.d.now();
    if (reply && now - info.replyAt < REPLY_MS) return;
    if (reply) info.replyAt = now;
    info.haveSentAt = now;
    void this.post(peer, {
      t: 'have', vec: this.enabled ? this.d.replica.vector() : {}, reach: this.myReach(),
      ...(!this.enabled && { off: 1 as const }), ...(reply && { re: 1 as const }),
    }, 0);
  }

  // -------------------------------------------------------------------------
  // Ponte della chat
  // -------------------------------------------------------------------------
  /** Chi può portare una busta a `to` adesso: un collega che raggiungo e che lo raggiunge (prima il Wi-Fi). */
  bridgeFor(to: PeerId, chatNet: boolean): PeerId | null {
    const now = this.d.now();
    let best: { peer: PeerId; score: number } | null = null;
    for (const [peer, info] of this.peers) {
      if (peer === to || now - info.reachAt > REACH_MS) continue;
      const first = this.d.route(peer);
      if (!first) continue;
      const second = info.reach.find((r) => r.p === to);
      if (!second) continue;
      const anyNet = first === 'net' || second.n === 1;
      if (anyNet && !chatNet) continue;
      const score = (first === 'lan' ? 0 : 1) + (second.n ? 1 : 0);
      if (!best || score < best.score) best = { peer, score };
    }
    return best?.peer ?? null;
  }

  /** La chat non ha strada diretta verso `to`: la busta (già chiusa per lui) va a un ponte. true se è partita. */
  async relay(to: PeerId, env: Envelope, chatNet: boolean): Promise<boolean> {
    const bridge = this.bridgeFor(to, chatNet);
    if (!bridge) return false;
    const first = this.d.route(bridge);
    return this.post(bridge, { t: 'fw', to, e: env, ...(first === 'net' && { net: 1 as const }) }, 0);
  }

  /** Strada per la schermata: un collega raggiungibile tramite ponte (il suo id), o null. */
  viaBridge(to: PeerId): PeerId | null {
    return this.d.route(to) ? null : this.bridgeFor(to, true);
  }

  // -------------------------------------------------------------------------
  // Dal trasporto
  // -------------------------------------------------------------------------
  /** Una busta della rete del team arrivata da un collega (dal Wi-Fi o da internet). */
  receive(raw: unknown, via: Via): void {
    const env = parseEnvelope(raw);
    if (!env || env.f === this.d.myId) return;
    const from = env.f;
    if (!this.d.members().includes(from)) return;
    const key = this.key(from);
    if (!key) return;
    const plain = open(env.n, env.c, key);
    if (plain === null) return;
    const p = parseSyncPayload(plain);
    if (!p || p.s !== from || p.r !== this.d.myId) return;
    const info = this.info(from);
    const first = this.d.now() - info.heardAt > REACH_MS;
    info.heardAt = this.d.now();
    switch (p.t) {
      case 'have': this.onHave(from, p); break;
      case 'ops': this.onOps(from, p); break;
      case 'end': this.onEnd(from, p); break;
      case 'fw': this.onForward(from, p, via); break;
      case 'fwd': this.d.onChat?.(p.e, via === 'net' || p.net ? 'net' : 'lan'); break;
      case 'fget': void this.onFileGet(from, p.u, via); break;
      case 'fpart': this.onFilePart(from, p); break;
      case 'fno': if (this.wants.get(p.u)?.asked === from) this.askFile(p.u); break;
    }
    if (first && p.t !== 'have') this.sendHave(from, true);
  }

  private onHave(from: PeerId, p: Extract<SyncPayload, { t: 'have' }>): void {
    const info = this.info(from);
    info.reach = p.reach.filter((r) => r.p !== this.d.myId);
    info.reachAt = this.d.now();
    info.off = !!p.off;
    if (!this.enabled) { if (!p.re) this.sendHave(from, true); return; }
    if (p.off) return;
    info.vec = p.vec;
    const mine = this.d.replica;
    // gli manca qualcosa: giro di recupero
    if (mine.ahead(p.vec)) this.catchUp(from, p.vec);
    // manca qualcosa a me: gli dico il mio vettore (lui mi manderà il suo giro)
    const behind = Object.entries(p.vec).some(([node, s]) => s > (mine.state.vec[node] ?? 0));
    if (behind || !p.re) this.sendHave(from, true);
  }

  /** Giro di recupero verso un collega col vettore `vec`. */
  private catchUp(peer: PeerId, vec: Vec): void {
    // lo stesso giro appena mandato non si ripete (arriva il `have` di prima che lo avesse preso)
    const info = this.info(peer);
    const key = JSON.stringify(vec) + JSON.stringify(this.d.replica.vector());
    if (info.passVec === key && this.d.now() - info.passAt < PASS_REPEAT_MS) return;
    info.passVec = key;
    info.passAt = this.d.now();
    const ops = this.d.replica.since(vec, COLL_ORDER).filter((op) => this.authorOk(op));
    const pass = randomId(this.d.random, 9);
    const { groups, tooBig } = batches(ops, (op) => utf8Bytes(JSON.stringify(op)).length);
    this.tooBig += tooBig;
    for (const g of groups) void this.post(peer, { t: 'ops', ops: g, pass }, this.laneOfBatch(g));
    void this.post(peer, { t: 'end', pass, n: groups.length, vec: this.d.replica.vector() }, groups.length ? this.laneOfBatch(groups[groups.length - 1]) : 0);
    this.d.log?.(`recupero per ${peer.slice(0, 6)}: ${ops.length} modifiche in ${groups.length} pacchetti`);
  }

  private onOps(from: PeerId, p: Extract<SyncPayload, { t: 'ops' }>): void {
    // chi gira può essere chiunque del team: conta chi ha fatto ogni modifica (`authorOk`)
    if (!this.enabled) return;
    const replica = this.d.replica;
    const patches: Patch[] = [];
    const fresh: Op[] = [];
    for (const op of p.ops) {
      if (!this.authorOk(op)) continue;
      const author = nodeOfHlc(op.h);
      const known = p.whole ? replica.has(author, op.s) : false;
      if (known) continue;
      const patch = replica.apply(op, !!p.whole);
      if (patch) patches.push(patch);
      if (p.whole) fresh.push(op);
    }
    if (p.pass) {
      const k = `${from}|${p.pass}`;
      const pin = this.passes.get(k) ?? { got: 0, at: this.d.now() };
      pin.got += 1;
      this.passes.set(k, pin);
      this.finishPass(k);
    }
    if (patches.length) this.d.onPatches?.(patches);
    if (patches.length || fresh.length || p.pass) this.d.changed?.();
    // le modifiche intere nuove vanno avanti agli altri che raggiungo (ponte dei dati)
    if (fresh.length) {
      for (const peer of this.d.members()) {
        if (peer === from || !this.d.route(peer) || this.peers.get(peer)?.off) continue;
        const ops = fresh.filter((op) => nodeOfHlc(op.h) !== nodeOf(peer));
        if (ops.length) this.sendOps(peer, ops, { whole: true });
      }
    }
  }

  private onEnd(from: PeerId, p: Extract<SyncPayload, { t: 'end' }>): void {
    if (!this.enabled) return;
    const k = `${from}|${p.pass}`;
    const pin = this.passes.get(k) ?? { got: 0, at: this.d.now() };
    pin.n = p.n;
    pin.vec = p.vec;
    this.passes.set(k, pin);
    this.finishPass(k);
  }

  private finishPass(k: string): void {
    const pin = this.passes.get(k);
    if (!pin || pin.n === undefined || !pin.vec || pin.got < pin.n) return;
    this.passes.delete(k);
    this.d.replica.mergeVec(pin.vec);
    this.d.changed?.();
  }

  /** Faccio da ponte: un collega mi chiede di consegnare una busta della chat. */
  private onForward(from: PeerId, p: Extract<SyncPayload, { t: 'fw' }>, via: Via): void {
    const to = p.to;
    if (to === this.d.myId || to === from || !this.d.members().includes(to)) return;
    if (p.e.f !== from) return; // giro solo buste scritte da chi me le dà
    const next = this.d.route(to);
    if (!next) return;
    const anyNet = via === 'net' || p.net === 1 || next === 'net';
    if (anyNet && !this.d.chatNetOk(from, to)) return;
    this.relayed += 1;
    void this.post(to, { t: 'fwd', e: p.e, ...((via === 'net' || p.net) && { net: 1 as const }) }, 0);
  }

  // -------------------------------------------------------------------------
  // Foto sul Wi-Fi (T9): il file è nello stesso percorso dell'app sui due telefoni; si chiede a un collega sul Wi-Fi
  // e arriva a pezzi nella corsia 3, dietro chat e modifiche. Su internet le foto passano dall'archivio online.
  // -------------------------------------------------------------------------
  /** Questo file manca qui: lo chiedo a un collega sul Wi-Fi (uno alla volta, poi il prossimo). */
  wantFile(uri: string): void {
    if (!this.d.files || this.wants.has(uri)) return;
    this.wants.set(uri, { tried: new Set(), at: 0, asked: null });
    this.askFile(uri);
  }

  /** Quante foto aspetto (per il resoconto). */
  get filesWanted(): number { return this.wants.size; }

  private askFile(uri: string): void {
    const w = this.wants.get(uri);
    if (!w) return;
    w.at = this.d.now();
    const peer = this.d.members().find((m) => !w.tried.has(m) && this.d.route(m) === 'lan' && !this.peers.get(m)?.off) ?? null;
    w.asked = peer;
    if (!peer) return; // nessuno sul Wi-Fi adesso: si riprova col giro
    w.tried.add(peer);
    void this.post(peer, { t: 'fget', u: uri }, 1);
  }

  private async onFileGet(from: PeerId, uri: string, via: Via): Promise<void> {
    const files = this.d.files;
    const data = via === 'lan' && files ? await files.read(uri).catch(() => null) : null;
    const size = SYNC_LIMITS.chunk;
    if (!data || data.length > size * SYNC_LIMITS.parts) { void this.post(from, { t: 'fno', u: uri }, 1); return; }
    const n = Math.max(1, Math.ceil(data.length / size));
    this.filesOut += 1;
    for (let i = 0; i < n; i += 1) {
      // ogni tanto si lascia spazio al resto dell'app (chiudere 6 MB tutti insieme fermerebbe lo schermo)
      if (i && i % 8 === 0) await new Promise((r) => setTimeout(r, 0));
      if (this.d.route(from) !== 'lan') return;
      void this.post(from, { t: 'fpart', u: uri, i, n, d: data.slice(i * size, (i + 1) * size) }, 3);
    }
  }

  private onFilePart(from: PeerId, p: Extract<SyncPayload, { t: 'fpart' }>): void {
    if (!this.wants.has(p.u) || !this.d.files) return; // solo foto chieste da qui
    let inc = this.incoming.get(p.u);
    if (!inc || inc.from !== from || inc.n !== p.n) {
      inc = { from, n: p.n, parts: new Array(p.n).fill(undefined), got: 0, at: this.d.now() };
      this.incoming.set(p.u, inc);
    }
    inc.at = this.d.now();
    if (inc.parts[p.i] === undefined) { inc.parts[p.i] = p.d; inc.got += 1; }
    if (inc.got < inc.n) return;
    this.incoming.delete(p.u);
    this.wants.delete(p.u);
    const data = inc.parts.join('');
    void this.d.files.write(p.u, data).then((ok) => {
      if (ok) { this.filesIn += 1; this.d.onFile?.(p.u); } else this.d.log?.(`foto non scritta: ${p.u.slice(-40)}`);
    }, () => undefined);
  }

  private fileTick(now: number): void {
    for (const [u, inc] of this.incoming) if (now - inc.at > FILE_IDLE_MS) this.incoming.delete(u);
    for (const [u, w] of this.wants) {
      if (this.incoming.has(u) || now - w.at < FILE_IDLE_MS) continue;
      // nessuna risposta, o nessuno ce l'aveva: si ricomincia dal primo collega sul Wi-Fi
      if (!w.asked || ![...this.d.members()].some((m) => !w.tried.has(m) && this.d.route(m) === 'lan')) w.tried.clear();
      this.askFile(u);
    }
  }

  // -------------------------------------------------------------------------
  // Dentro
  // -------------------------------------------------------------------------
  /** La modifica è di una persona del team che può scrivere (io sempre). */
  private authorOk(op: Op): boolean {
    const node = nodeOfHlc(op.h);
    if (node === nodeOf(this.d.myId)) return true;
    const who = this.d.members().find((m) => nodeOf(m) === node);
    return !!who && this.d.canWrite(who);
  }

  private laneOfBatch(ops: readonly Op[]): Lane {
    return ops.reduce<Lane>((lane, op) => (laneOf(op.c) > lane ? laneOf(op.c) : lane), 1);
  }

  private sendOps(peer: PeerId, ops: readonly Op[], o: { whole: boolean }): void {
    // stessa corsia insieme: la Cronologia non tiene ferme le modifiche piccole
    for (const lane of [1, 2] as Lane[]) {
      const part = ops.filter((op) => laneOf(op.c) === lane);
      if (!part.length) continue;
      const { groups, tooBig } = batches(part, (op) => utf8Bytes(JSON.stringify(op)).length);
      this.tooBig += tooBig;
      for (const g of groups) void this.post(peer, { t: 'ops', ops: g, ...(o.whole && { whole: 1 as const }) }, lane);
    }
  }

  private info(peer: PeerId): PeerInfo {
    let i = this.peers.get(peer);
    if (!i) { i = { reach: [], reachAt: 0, haveSentAt: 0, replyAt: 0, heardAt: 0, passAt: 0, passVec: '' }; this.peers.set(peer, i); }
    return i;
  }

  private key(peer: PeerId): Uint8Array | null {
    let k = this.keys.get(peer) ?? null;
    if (!k) { k = sharedKey(peer, this.d.secretKey); if (k) this.keys.set(peer, k); }
    return k;
  }

  private async post(peer: PeerId, body: Body<SyncPayload>, lane: Lane): Promise<boolean> {
    const key = this.key(peer);
    if (!key) return false;
    try {
      const text = JSON.stringify({ ...body, s: this.d.myId, r: peer });
      if (utf8Bytes(text).length > SYNC_LIMITS.payload + 2_000) return false;
      const { n, c } = seal(text, key, this.d.random);
      return (await this.d.send(peer, { v: 1, f: this.d.myId, n, c }, lane)) === true;
    } catch { return false; }
  }
}
