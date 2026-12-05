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
import { Buffer } from 'buffer';
import { openBytes, randomId, sealRaw, sharedKey, utf8Bytes, utf8Text, type RandomBytes } from '../chat/crypto';
import { parseAnyEnvelope } from '../chat/wire';
import type { AnyEnvelope, Envelope, PeerId } from '../chat/types';
import { nodeOfHlc, type Op, type Patch, type Replica, type Vec } from './replica';
import { BIN_MAGIC, SYNC_LIMITS, batches, fileBinBytes, parseFileBin, parseSyncPayload, type PeerStats, type Reach, type SyncPayload } from './wire';
import { LANE, type Lane } from './lanes';
import { mono, trafficOf, type NetMetrics, type Traffic } from './metrics';
import { netKindOfPacket } from './netTraffic';
import { lagText, msText, opsText, shortId, viaText } from './trace';
import type { BenchResult } from './bench';
import { isVideoUri } from '../photos';

export type Via = 'lan' | 'net';
/** Strada diretta verso un collega adesso. */
export type Route = 'lan' | 'net' | null;

/** Nodo di un telefono nelle ore delle modifiche: i primi 11 caratteri della sua chiave pubblica. */
export const nodeOf = (peer: PeerId): string => peer.slice(0, 11);

/** Una foto chiesta senza pezzi nuovi da tanto si richiede (anche a un altro collega). */
const FILE_IDLE_MS = 60_000;
/** quante volte la stessa foto parte insieme da questo telefono; gli altri aspettano o vanno da chi ce l'ha già */
const FILE_SLOTS = 2;
/** video (4/12): pezzi al massimo nella corsia delle foto del Wi-Fi prima di leggerne altri dal disco (circa 1 MB) */
export const VIDEO_WINDOW = 48;
/** ms di lavoro di fila sul video prima di lasciare passare il resto dell'app (5/12: prima si fermava ogni 4 pezzi) */
const VIDEO_SLICE_MS = 12;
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
  /** la busta è in byte (4/12): il Wi-Fi la manda così, internet la passa in base64 (`wireEnvelope`) */
  send: (peer: PeerId, env: AnyEnvelope, lane: Lane) => Promise<boolean> | boolean;
  /** come `send`, ma solo su quella strada (prova di velocità); assente: la prova non si fa */
  sendVia?: (peer: PeerId, env: AnyEnvelope, lane: Lane, via: Via, http?: boolean) => Promise<boolean> | boolean;
  /** la chat può passare da internet tra queste due persone (regola del ponte per la chat, D6) */
  chatNetOk: (a: PeerId, b: PeerId) => boolean;
  /** modifiche arrivate da mettere nella schermata (`info`: da chi, da dove e i tempi di chi riceve, per le misure) */
  onPatches?: (patches: Patch[], info: ArrivalInfo) => void;
  /** misure della rete (andata e ritorno, modifiche al secondo, come stanno gli altri) */
  metrics?: NetMetrics;
  /** come sto io, da dire ai colleghi nel `have` (code, attese) */
  stats?: () => Omit<PeerStats, 'rt' | 'o' | 'i'>;
  /** la rete è carica: le foto aspettano (alleggerimento automatico, mappa 6) */
  busy?: () => boolean;
  /** raccoglie le modifiche fatte nello stesso momento in una busta sola per collega (l'app: a fine giro; prove: subito) */
  defer?: (fn: () => void) => void;
  /** una busta della chat girata da un ponte, per il motore della chat */
  onChat?: (env: Envelope, via: Via) => void;
  /** misura di una busta su questo telefono, per la prova di velocità di un collega (`bq`, 4/12) */
  bench?: () => BenchResult;
  /** qualcosa da salvare (copia, vettore) */
  changed?: () => void;
  /** foto sul Wi-Fi (T9): leggere e scrivere un file dell'app in base64 (null / false: non c'è, non si può) */
  files?: { read(uri: string): Promise<string | null>; write(uri: string, base64: string): Promise<boolean>; stream?: FileStream };
  /** pezzi in coda nella corsia delle foto del Wi-Fi (per non leggere tutto un video in memoria, 4/12) */
  mediaBacklog?: () => number;
  /** una foto è arrivata ed è scritta */
  onFile?: (uri: string) => void;
  log?: (msg: string) => void;
  /** registro attività (categoria `team`): cambi che partono e che arrivano, con strada e ritardo (`./trace.ts`) */
  trace?: (msg: string) => void;
}

/**
 * Video (4/12): letti e scritti a pezzi sul disco, mai interi in memoria (una foto sta in 6 MB, un video in 45). Chi
 * legge dà i pezzi in ordine; chi scrive li mette in un file a parte e lo sposta al suo posto quando è completo.
 */
export interface FileStream {
  openRead(uri: string): Promise<{ size: number; read(length: number): Uint8Array; close(): void } | null>;
  openWrite(uri: string): Promise<{ write(bytes: Uint8Array): void; finish(): Promise<boolean>; abort(): void } | null>;
}

type FileWriter = NonNullable<Awaited<ReturnType<FileStream['openWrite']>>>;
/** un video in arrivo: pezzi scritti fino a `next`, quelli arrivati prima del turno in `pending` */
interface VideoIn { from: PeerId; n: number; next: number; pending: Map<number, Uint8Array>; writer: FileWriter | null; dead: boolean; chain: Promise<void>; bytes: number; at: number; t0: number; writeMs: number; finishMs: number }

/** «video» o «foto», per le righe del registro */
const kindOf = (uri: string): string => (isVideoUri(uri) ? 'video' : 'foto');

/** Una busta di modifiche arrivata: da chi, da dove, e le tappe misurate qui (orologio `mono`). */
export interface ArrivalInfo {
  peer: PeerId;
  via: Via;
  /** dal tocco a quando è partita, misurato da chi l'ha fatta (0 se non lo dice) */
  sender: number;
  /** byte arrivati, busta presa dalla coda, busta aperta, modifiche scritte nella copia */
  arrived: number;
  started: number;
  opened: number;
  applied: number;
  /** quante modifiche nella busta */
  n: number;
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
  private readonly wants = new Map<string, { tried: Set<PeerId>; at: number; asked: PeerId | null; hint: PeerId | null; h: number }>();
  private readonly incoming = new Map<string, { from: PeerId; n: number; bin: boolean; parts: (string | Uint8Array | undefined)[]; got: number; at: number; t0: number }>();
  /** foto che do (3/12): a chi sta andando (fino al suo `fok`), chi aspetta, chi l'ha già presa da me (`fok`) */
  private readonly serving = new Map<string, { active: Map<PeerId, number>; queue: { peer: PeerId; h: number }[]; holders: PeerId[]; next: number; at: number }>();
  /** video in arrivo, scritti a pezzi sul disco nell'ordine (4/12) */
  private readonly streams = new Map<string, VideoIn>();
  /** byte delle foto che sto dando (letti una volta, non a ogni collega) */
  private readonly fileCache = new Map<string, { data: Uint8Array; at: number }>();
  /** modifiche fatte qui che aspettano la fine del giro per partire insieme (`defer`) */
  private outbox: { ops: Op[]; mark: number } | null = null;
  /** misure di andata e ritorno in viaggio: ora di partenza → strada */
  private readonly pings = new Map<number, Via>();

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
  /**
   * Modifiche appena fatte su questo telefono (da `Replica.local`): partono subito a chi raggiungo. `mark`: quando è
   * cominciata (il tocco, orologio `mono`), per misurare il tempo fino a quando la busta parte.
   */
  pushLocal(ops: readonly Op[], mark?: number): void {
    if (!ops.length) return;
    if (!this.enabled) { this.d.trace?.(`non parte: ${opsText(ops)}, la prima unione col team non è ancora fatta`); return; }
    this.d.changed?.();
    this.d.metrics?.countOut(ops.length);
    this.countOps(ops, 'out');
    if (!this.d.defer) { this.sendLocal(ops, mark ?? mono()); return; }
    // le modifiche fatte nello stesso giro (scheda e Cronologia di una vendita) partono in una busta sola
    if (this.outbox) { this.outbox.ops.push(...ops); return; }
    this.outbox = { ops: [...ops], mark: mark ?? mono() };
    this.d.defer(() => {
      const box = this.outbox;
      this.outbox = null;
      if (box) this.sendLocal(box.ops, box.mark);
    });
  }

  private sendLocal(ops: readonly Op[], mark: number): void {
    const members = this.d.members();
    if (!members.length) this.d.trace?.(`non parte: ${opsText(ops)}, nessun collega nel team`);
    for (const peer of members) {
      // chi non è raggiungibile adesso lo prende dopo, col recupero (il `have` appena si risente)
      if (!this.d.route(peer)) { this.d.trace?.(`non parte: ${opsText(ops)} → ${shortId(peer)}: nessuna strada adesso, lo prenderà col recupero`); continue; }
      if (this.peers.get(peer)?.off) { this.d.trace?.(`non parte: ${opsText(ops)} → ${shortId(peer)}: non ha ancora fatto la prima unione`); continue; }
      this.sendOps(peer, ops, { whole: true, mark });
    }
  }

  // -------------------------------------------------------------------------
  // Giro di controllo
  // -------------------------------------------------------------------------
  /** Ogni tanto (30 s): `have` ai colleghi raggiungibili; pulizia dei giri di recupero vecchi. */
  tick(): void {
    const now = this.d.now();
    for (const [k, p] of this.passes) if (now - p.at > PASS_MS) this.passes.delete(k);
    for (const [a] of this.pings) if (now - a > 60_000) this.pings.delete(a);
    this.fileTick(now);
    this.ping();
    for (const peer of this.d.members()) {
      const info = this.info(peer);
      if (this.d.route(peer) && now - info.haveSentAt >= HAVE_MS - 2_000) this.sendHave(peer, false);
    }
  }

  /**
   * «Ci sono»: il mio vettore a tutti i colleghi, anche a chi non ha ancora una strada (3/12). Da chiamare quando
   * internet si (ri)collega e quando l'app torna davanti: chi lo riceve da internet mi sente subito e risponde col suo,
   * così la strada c'è in meno di un secondo invece di aspettare il giro di 30 s (misurato sul Poco: 25-30 s senza
   * strada verso il computer dopo ogni riapertura). Al massimo uno ogni 2 s.
   */
  hello(): void {
    const now = this.d.now();
    if (now - this.helloAt < 2_000) return;
    this.helloAt = now;
    for (const peer of this.d.members()) this.sendHave(peer, false);
  }
  private helloAt = -Infinity;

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

  /** Misura l'andata e ritorno con ogni collega raggiungibile (corsia di controllo; la risposta torna subito). */
  ping(): void {
    const now = this.d.now();
    for (const peer of this.d.members()) {
      const r = this.d.route(peer);
      if (!r) continue;
      // ora con i decimali: due misure nello stesso millisecondo non si confondono
      const a = now + (this.pings.size % 1000) / 1000;
      this.pings.set(a, r);
      void this.post(peer, { t: 'pi', a }, LANE.control);
    }
  }

  /** Come sto io: code (da fuori), modifiche al minuto, andata e ritorno verso chi raggiungo. */
  private myStats(): PeerStats | undefined {
    const m = this.d.metrics;
    if (!m || !this.d.stats) return undefined;
    const rt: PeerStats['rt'] = [];
    for (const p of this.d.members()) {
      const r = this.d.route(p);
      if (!r) continue;
      const ms = m.rtt(p, r);
      if (ms === null) continue;
      // quanto tempo fa l'ho sentito io, direttamente (5/12 sera): gli altri sanno così se è collegato anche quando loro
      // non lo sentono (lo stato «fermo» viene da tutto il team)
      const heard = m.lastHeard.get(p);
      const age = heard ? Math.min(86_400, Math.max(0, Math.round((this.d.now() - heard) / 1000))) : null;
      rt.push(age === null ? [nodeOf(p), Math.round(ms), r === 'net' ? 1 : 0] : [nodeOf(p), Math.round(ms), r === 'net' ? 1 : 0, age]);
    }
    const pm = m.perMinute();
    return { ...this.d.stats(), o: pm.out, i: pm.in, rt };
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
    const st = this.myStats();
    // il ping verso di lui che gli dico adesso: con quello che lui dice a me fa il ping della coppia, uguale sui due
    // dispositivi (5/12 sera, utente: S25→Mario e Poco→S25 non coincidevano)
    const mine = st?.rt.find((x) => x[0] === nodeOf(peer));
    if (mine) this.d.metrics?.told.set(peer, { ms: mine[1], via: mine[2], at: now });
    else this.d.metrics?.told.delete(peer);
    void this.post(peer, {
      t: 'have', vec: this.enabled ? this.d.replica.vector() : {}, reach: this.myReach(),
      ...(!this.enabled && { off: 1 as const }), ...(reply && { re: 1 as const }), ...(st && { st }),
    }, LANE.control);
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
    return this.post(bridge, { t: 'fw', to, e: env, ...(first === 'net' && { net: 1 as const }) }, LANE.chat);
  }

  /** Strada per la schermata: un collega raggiungibile tramite ponte (il suo id), o null. */
  viaBridge(to: PeerId): PeerId | null {
    return this.d.route(to) ? null : this.bridgeFor(to, true);
  }

  // -------------------------------------------------------------------------
  // Dal trasporto
  // -------------------------------------------------------------------------
  /** Una busta della rete del team arrivata da un collega (dal Wi-Fi o da internet). `arrived`: quando sono arrivati i
   *  byte (orologio `mono`), per misurare l'attesa prima di aprirla. */
  receive(raw: unknown, via: Via, arrived?: number): void {
    const started = mono();
    const t0 = arrived ?? started;
    const env = parseAnyEnvelope(raw);
    if (!env || env.f === this.d.myId) return;
    const from = env.f;
    if (!this.d.members().includes(from)) return;
    const key = this.key(from);
    if (!key) return;
    const plain = openBytes(env.n, env.c, key);
    if (!plain) return;
    // un pezzo di foto in binario comincia con 1, un testo JSON con «{»
    const p = plain[0] === BIN_MAGIC ? parseFileBin(plain) : parseSyncPayload(utf8Text(plain));
    if (!p || p.s !== from || p.r !== this.d.myId) return;
    const info = this.info(from);
    const first = this.d.now() - info.heardAt > REACH_MS;
    info.heardAt = this.d.now();
    this.d.metrics?.heard(from);
    if (p.t !== 'ops') this.d.metrics?.traffic(packetKind(p.t), 'in');
    this.netIn(from, p, plain.length, via);
    switch (p.t) {
      case 'have': this.onHave(from, p); break;
      case 'ops': this.onOps(from, p, { via, arrived: t0, started, opened: mono() }); break;
      case 'pi': void this.post(from, { t: 'po', a: p.a }, LANE.control); break;
      case 'po': {
        const sent = this.pings.get(p.a);
        if (sent === undefined) break;
        this.pings.delete(p.a);
        this.d.metrics?.addRtt(from, sent, Math.max(0, this.d.now() - p.a));
        break;
      }
      case 'end': this.onEnd(from, p); break;
      case 'fw': this.onForward(from, p, via); break;
      case 'fwd': this.d.onChat?.(p.e, via === 'net' || p.net ? 'net' : 'lan'); break;
      case 'fget': void this.onFileGet(from, p, via); break;
      case 'fpart': this.onFilePart(from, p); break;
      case 'fbin': this.onFilePart(from, p); break;
      case 'fno': if (this.wants.get(p.u)?.asked === from) this.askFile(p.u); break;
      case 'fok': this.onFileOk(from, p.u); break;
      case 'fgo': this.onFileGo(from, p.u, p.to); break;
      // prova di velocità: risposta subito, sulla stessa strada chiesta
      // `w` (4/12 notte): chi prova la velocità in arrivo vuole un riempitivo indietro, sulla corsia dei pacchetti grossi
      case 'sp': void this.post(from, { t: 'sq', a: p.a, b: p.z?.length ?? 0, ...(p.w && { z: 'x'.repeat(Math.min(p.w, SYNC_LIMITS.payload - 1_000)) }) }, p.w ? LANE.bulk : LANE.control, p.k, !!p.h); break;
      case 'sq': this.probes.get(p.a)?.(mono(), p.z?.length ?? 0); break;
      // misura di una busta sul mio telefono, chiesta dalla prova di velocità di un collega (4/12)
      case 'bq': {
        const m = this.d.bench?.();
        if (m) void this.post(from, { t: 'br', a: p.a, m }, LANE.control);
        break;
      }
      case 'br': this.benchWait.get(p.a)?.(p.m); break;
    }
    if (first && p.t !== 'have') this.sendHave(from, true);
  }

  private onHave(from: PeerId, p: Extract<SyncPayload, { t: 'have' }>): void {
    const info = this.info(from);
    info.reach = p.reach.filter((r) => r.p !== this.d.myId);
    info.reachAt = this.d.now();
    info.off = !!p.off;
    if (p.st) this.d.metrics?.peerStats.set(from, { st: p.st, at: this.d.now() });
    if (!this.enabled) { if (!p.re) this.sendHave(from, true); return; }
    if (p.off) return;
    info.vec = p.vec;
    const mine = this.d.replica;
    // gli manca qualcosa: giro di recupero
    const ahead = mine.ahead(p.vec);
    if (ahead) this.catchUp(from, p.vec);
    // manca qualcosa a me: gli dico il mio vettore (lui mi manderà il suo giro)
    const behind = Object.entries(p.vec).some(([node, s]) => s > (mine.state.vec[node] ?? 0));
    if (ahead || behind) this.d.trace?.(`confronto con ${shortId(from)}: ${[ahead && 'a lui manca qualcosa', behind && 'a me manca qualcosa'].filter(Boolean).join(', ')}`);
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
    // il recupero (modifiche vecchie) va nella sua corsia, dietro chat e modifiche nuove; la fine dietro ai pacchetti
    for (const g of groups) void this.post(peer, { t: 'ops', ops: g, pass }, LANE.bulk);
    void this.post(peer, { t: 'end', pass, n: groups.length, vec: this.d.replica.vector() }, groups.length ? LANE.bulk : LANE.control);
    this.d.log?.(`recupero per ${peer.slice(0, 6)}: ${ops.length} modifiche in ${groups.length} pacchetti`);
    this.d.trace?.(`recupero → ${shortId(peer)} via ${viaText(this.d.route(peer))}: ${ops.length ? opsText(ops) : 'niente da mandare'} in ${groups.length} pacchetti`);
  }

  private onOps(from: PeerId, p: Extract<SyncPayload, { t: 'ops' }>, t: { via: Via; arrived: number; started: number; opened: number }): void {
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
    if (patches.length || p.pass) {
      // registro: lo stesso nome (`telefono:numero`) sta nella riga «partiti» di chi l'ha fatto
      const bridged = p.ops.some((op) => nodeOfHlc(op.h) !== nodeOf(from));
      const how = p.pass ? 'recupero' : bridged ? 'dal vivo, girato da lui (ponte)' : 'dal vivo';
      this.d.trace?.(`arrivo: ${opsText(p.ops)} da ${shortId(from)} via ${viaText(t.via)}, ${how}, ${lagText(p.ops, this.d.now())}, nuovi ${patches.length}, coda ${msText(t.started - t.arrived)}`);
    }
    if (patches.length) {
      this.d.metrics?.countIn(patches.length, from);
      this.countOps(patches, 'in');
      this.d.onPatches?.(patches, { peer: from, via: t.via, sender: p.d ?? 0, arrived: t.arrived, started: t.started, opened: t.opened, applied: mono(), n: p.ops.length });
    }
    if (patches.length || fresh.length || p.pass) this.d.changed?.();
    // Le modifiche intere nuove vanno avanti agli altri che raggiungo (ponte dei dati), ma solo a chi non le ha già
    // avute da chi me le ha date: chi me le dà le manda a tutti quelli che raggiunge. Prima (mappa 5) si giravano a
    // tutti: con N telefoni sullo stesso Wi-Fi una modifica costava circa N² buste (mappa 6, sospetto 1).
    if (fresh.length) {
      const now = this.d.now();
      const fromInfo = this.peers.get(from);
      const fromReach = fromInfo && now - fromInfo.reachAt <= REACH_MS ? new Map(fromInfo.reach.map((r) => [r.p, r.n === 1 ? 'net' : 'lan'] as const)) : null;
      for (const peer of this.d.members()) {
        const mine = this.d.route(peer);
        if (peer === from || !mine || this.peers.get(peer)?.off) continue;
        // 3/12: se chi me le ha date arriva a lui solo da internet e io sul Wi-Fi, le giro lo stesso. Il suo «raggiungo»
        // può essere vecchio di un minuto (telefono in secondo piano col collegamento a internet caduto, Poco 3/12): sul
        // Wi-Fi il doppione non costa niente e chi le ha già le scarta. Sul Wi-Fi tutti con tutti resta una busta sola.
        const theirs = fromReach?.get(peer);
        if (theirs === 'lan' || (theirs === 'net' && mine === 'net')) continue;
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
    if (pin.n) this.d.trace?.(`recupero da ${shortId(k.slice(0, k.indexOf('|')))} finito: ${pin.n} pacchetti`);
    // Ho preso un recupero: chi è più indietro di me (e lo so dal suo vettore) lo riceve subito da me, senza aspettare
    // il giro di 30 s. Così dietro a un ponte l'ingresso non costa un giro per ogni tratto (mappa 6, L1).
    // Solo verso chi non è raggiunto da chi me l'ha dato (lui ci pensa da sé): se no tutti mandano a tutti.
    const from = k.slice(0, k.indexOf('|'));
    const fromInfo = this.peers.get(from);
    const fromReach = fromInfo && this.d.now() - fromInfo.reachAt <= REACH_MS ? new Set(fromInfo.reach.map((r) => r.p)) : null;
    if (!fromReach) return;
    for (const [peer, info] of this.peers) {
      if (peer === from || fromReach.has(peer) || !info.vec || info.off || !this.d.route(peer)) continue;
      if (this.d.replica.ahead(info.vec)) this.catchUp(peer, info.vec);
    }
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
    void this.post(to, { t: 'fwd', e: p.e, ...((via === 'net' || p.net) && { net: 1 as const }) }, LANE.chat);
  }

  // -------------------------------------------------------------------------
  // Foto sul Wi-Fi (T9): il file è nello stesso percorso dell'app sui due telefoni; si chiede a un collega sul Wi-Fi
  // e arriva a pezzi nella corsia 3, dietro chat e modifiche. Su internet le foto passano dall'archivio online.
  // -------------------------------------------------------------------------
  /**
   * Questo file manca qui: lo chiedo a un collega sul Wi-Fi (uno alla volta, poi il prossimo). `hint`: chi mi ha appena
   * mandato il prodotto (di solito ha la foto): si chiede prima a lui.
   */
  wantFile(uri: string, hint?: PeerId): void {
    if (!this.d.files || this.wants.has(uri)) return;
    this.wants.set(uri, { tried: new Set(), at: 0, asked: null, hint: hint ?? null, h: 0 });
    this.askFile(uri);
  }

  /** Quante foto aspetto (per il resoconto). */
  get filesWanted(): number { return this.wants.size; }

  private askFile(uri: string): void {
    const w = this.wants.get(uri);
    if (!w) return;
    w.at = this.d.now();
    w.h = 0;
    // rete carica: la foto aspetta il prossimo giro (schede, chat e recupero passano prima)
    if (this.d.busy?.()) { w.asked = null; w.at = 0; return; }
    const ok = (m: PeerId) => !w.tried.has(m) && this.d.route(m) === 'lan' && !this.peers.get(m)?.off;
    // prima chi mi ha mandato il prodotto, poi un collega a caso: così le richieste non cadono tutte sul primo
    const free = this.d.members().filter(ok);
    const peer = w.hint && ok(w.hint) ? w.hint : free.length ? free[this.d.random(1)[0] % free.length] : null;
    w.asked = peer;
    this.d.trace?.(`${kindOf(uri)} ${uri.slice(-24)}: la chiedo a ${peer ? shortId(peer) : 'nessuno (nessun collega sul Wi-Fi)'}`);
    if (!peer) return; // nessuno sul Wi-Fi adesso: si riprova col giro
    w.tried.add(peer);
    void this.post(peer, { t: 'fget', u: uri, b: 1, v: 1 }, LANE.data);
  }

  private async onFileGet(from: PeerId, p: Extract<SyncPayload, { t: 'fget' }>, via: Via): Promise<void> {
    const uri = p.u;
    const files = this.d.files;
    if (via !== 'lan' || !files) { void this.post(from, { t: 'fno', u: uri }, LANE.data); return; }
    // 4/12: un video va solo a chi sa riceverlo a pezzi sul disco (`v`); l'app di prima scarterebbe i pezzi oltre il
    // 140° e lo richiederebbe ogni minuto, rimandando tutto il file ogni volta
    if (isVideoUri(uri) && !p.v) { void this.post(from, { t: 'fno', u: uri }, LANE.data); return; }
    if (p.b) {
      // 3/12: pezzi in binario, al massimo `FILE_SLOTS` colleghi insieme per foto; gli altri aspettano qui o vanno da
      // chi l'ha già presa da me (`dispatch`)
      const s = this.serveOf(uri);
      if (!s.queue.some((q) => q.peer === from)) s.queue.push({ peer: from, h: p.h ?? 0 });
      this.dispatch(uri);
      return;
    }
    // telefono con l'app di prima: pezzi in base64 come allora (i video sono già esclusi sopra)
    const data = await files.read(uri).catch(() => null);
    const size = SYNC_LIMITS.chunk;
    if (!data || data.length > size * SYNC_LIMITS.parts) { void this.post(from, { t: 'fno', u: uri }, LANE.data); return; }
    const n = Math.max(1, Math.ceil(data.length / size));
    this.filesOut += 1;
    for (let i = 0; i < n; i += 1) {
      // ogni tanto si lascia spazio al resto dell'app (chiudere 6 MB tutti insieme fermerebbe lo schermo)
      if (i && i % 8 === 0) await new Promise((r) => setTimeout(r, 0));
      if (this.d.route(from) !== 'lan') return;
      void this.post(from, { t: 'fpart', u: uri, i, n, d: data.slice(i * size, (i + 1) * size) }, LANE.media);
    }
  }

  private serveOf(uri: string) {
    let s = this.serving.get(uri);
    if (!s) { s = { active: new Map(), queue: [], holders: [], next: 0, at: this.d.now() }; this.serving.set(uri, s); }
    s.at = this.d.now();
    return s;
  }

  /** Chi aspetta una foto da me: parte se c'è posto, se no va da un collega che l'ha già presa (`fgo`). */
  private dispatch(uri: string): void {
    const s = this.serving.get(uri);
    if (!s) return;
    while (s.queue.length) {
      if (s.active.size < FILE_SLOTS) {
        // uno a caso tra chi aspetta: se no per ogni foto partirebbero prima gli stessi colleghi, che poi farebbero da
        // ponte per tutte
        const [q] = s.queue.splice(this.d.random(1)[0] % s.queue.length, 1);
        void this.sendFile(uri, q.peer);
        continue;
      }
      const q = s.queue[0];
      const holders = s.holders.filter((h) => h !== q.peer && this.d.route(h) === 'lan');
      if (!holders.length || q.h >= SYNC_LIMITS.hops) return; // aspetta un posto libero qui
      s.queue.shift();
      const to = holders[s.next % holders.length];
      s.next += 1;
      this.d.trace?.(`${kindOf(uri)} ${uri.slice(-24)}: ${shortId(q.peer)} la prende da ${shortId(to)}, che ce l'ha già`);
      void this.post(q.peer, { t: 'fgo', u: uri, to }, LANE.data);
    }
  }

  private async fileBytes(uri: string): Promise<Uint8Array | null> {
    const c = this.fileCache.get(uri);
    if (c) { c.at = this.d.now(); return c.data; }
    const b64 = await this.d.files?.read(uri).catch(() => null);
    if (!b64) return null;
    const data = new Uint8Array(Buffer.from(b64, 'base64'));
    this.fileCache.set(uri, { data, at: this.d.now() });
    // al massimo 8 foto in memoria: un collega nuovo con centinaia di foto da prendere non le carica tutte insieme
    if (this.fileCache.size > 8) this.fileCache.delete([...this.fileCache.entries()].sort((x, y) => x[1].at - y[1].at)[0][0]);
    return data;
  }

  /**
   * Manda una foto intera a un collega, a pezzi in binario nella corsia delle foto. Il posto resta occupato finché lui
   * non dice `fok` (il trasporto prende i pezzi subito, in coda: la fine dell'invio qui non vuol dire arrivata).
   */
  private async sendFile(uri: string, peer: PeerId): Promise<void> {
    const s = this.serveOf(uri);
    s.active.set(peer, this.d.now());
    let ok = false;
    try {
      const stream = this.d.files?.stream;
      if (isVideoUri(uri)) {
        ok = stream ? await this.sendStream(uri, peer, stream) : false;
        if (!stream) void this.post(peer, { t: 'fno', u: uri }, LANE.data);
        return;
      }
      const data = await this.fileBytes(uri);
      const size = SYNC_LIMITS.binChunk;
      if (!data || data.length > size * SYNC_LIMITS.binParts) { void this.post(peer, { t: 'fno', u: uri }, LANE.data); return; }
      const n = Math.max(1, Math.ceil(data.length / size));
      this.filesOut += 1;
      this.d.metrics?.net.begin(`out:${uri}:${peer}`, { kind: 'foto', dir: 'out', peer, via: 'lan', total: data.length, of: n, uri });
      this.d.trace?.(`foto ${uri.slice(-24)} → ${shortId(peer)}: ${Math.round(data.length / 1000)} KB in ${n} pezzi in binario`);
      for (let i = 0; i < n; i += 1) {
        if (i && i % 4 === 0) await new Promise((r) => setTimeout(r, 0));
        if (this.d.route(peer) !== 'lan') return;
        void this.postBin(peer, { t: 'fbin', u: uri, i, n }, data.subarray(i * size, (i + 1) * size));
      }
      ok = true;
    } finally {
      if (!ok) { s.active.delete(peer); s.at = this.d.now(); this.dispatch(uri); }
    }
  }

  /**
   * Video a un collega (4/12): pezzi letti dal disco uno dopo l'altro, al massimo `VIDEO_WINDOW` in coda nella corsia
   * delle foto; true se sono partiti tutti (il posto resta occupato fino al suo `fok`).
   */
  private async sendStream(uri: string, peer: PeerId, stream: FileStream): Promise<boolean> {
    const r = await stream.openRead(uri).catch(() => null);
    const size = SYNC_LIMITS.binChunk;
    if (!r || r.size <= 0 || r.size > size * SYNC_LIMITS.videoParts) {
      r?.close();
      void this.post(peer, { t: 'fno', u: uri }, LANE.data);
      return false;
    }
    try {
      const n = Math.max(1, Math.ceil(r.size / size));
      this.filesOut += 1;
      this.d.metrics?.net.begin(`out:${uri}:${peer}`, { kind: 'video', dir: 'out', peer, via: 'lan', total: r.size, of: n, uri });
      const t0 = mono();
      // dove va il tempo (5/12): coda piena, pause per il resto dell'app, lettura dal disco, chiusura e consegna
      let waited = 0;
      let paused = 0;
      let pauses = 0;
      let reading = 0;
      let sealing = 0;
      let slice = mono();
      this.d.trace?.(`video ${uri.slice(-24)} → ${shortId(peer)}: ${Math.round(r.size / 1000)} KB in ${n} pezzi in binario, letti dal disco a pezzi`);
      for (let i = 0; i < n; i += 1) {
        // si lascia passare il resto dell'app (tocchi, chat) dopo `VIDEO_SLICE_MS` di lavoro, non a ogni giro: su
        // Android una pausa costa qualche millisecondo anche se è «a zero»
        if (mono() - slice >= VIDEO_SLICE_MS) {
          const p0 = mono();
          await new Promise((res) => setTimeout(res, 0));
          paused += mono() - p0;
          pauses += 1;
          slice = mono();
        }
        // la corsia è piena: si aspetta che il Wi-Fi ne porti via un po' (chat e schede intanto passano davanti)
        while ((this.d.mediaBacklog?.() ?? 0) > VIDEO_WINDOW) {
          if (this.d.route(peer) !== 'lan') return false;
          const w0 = mono();
          await new Promise((res) => setTimeout(res, 4));
          waited += mono() - w0;
          slice = mono();
        }
        if (this.d.route(peer) !== 'lan') return false;
        const r0 = mono();
        const chunk = r.read(Math.min(size, r.size - i * size));
        reading += mono() - r0;
        if (!chunk.length) return false;
        const s0 = mono();
        void this.postBin(peer, { t: 'fbin', u: uri, i, n }, chunk);
        sealing += mono() - s0;
      }
      this.d.trace?.(`video ${uri.slice(-24)} → ${shortId(peer)}: ${n} pezzi consegnati al trasporto in ${msText(mono() - t0)} (coda piena ${msText(waited)}, ${pauses} pause ${msText(paused)}, lettura ${msText(reading)}, chiusura e consegna ${msText(sealing)})`);
      return true;
    } finally {
      r.close();
    }
  }

  /** Pezzo di un video chiesto da qui: in ordine sul disco; quelli arrivati prima del loro turno aspettano in memoria. */
  private onStreamPart(from: PeerId, p: Extract<SyncPayload, { t: 'fbin' }>, stream: FileStream): void {
    let st = this.streams.get(p.u);
    if (!st || st.from !== from || st.n !== p.n) {
      if (st) { st.dead = true; st.writer?.abort(); }
      const fresh: VideoIn = { from, n: p.n, next: 0, pending: new Map(), writer: null, dead: false, chain: Promise.resolve(), bytes: 0, at: this.d.now(), t0: mono(), writeMs: 0, finishMs: 0 };
      fresh.chain = stream.openWrite(p.u).then((w) => { fresh.writer = w; if (!w) fresh.dead = true; }, () => { fresh.dead = true; });
      st = fresh;
      this.streams.set(p.u, st);
    }
    const s = st;
    s.at = this.d.now();
    if (s.dead || p.i < s.next || s.pending.has(p.i)) return;
    s.pending.set(p.i, new Uint8Array(p.d));
    s.chain = s.chain.then(() => this.flushStream(p.u, s));
  }

  private async flushStream(uri: string, s: VideoIn): Promise<void> {
    if (s.dead || !s.writer || this.streams.get(uri) !== s) return;
    try {
      for (let part = s.pending.get(s.next); part; part = s.pending.get(s.next)) {
        const w0 = mono();
        s.writer.write(part);
        s.writeMs += mono() - w0;
        s.bytes += part.length;
        s.pending.delete(s.next);
        s.next += 1;
      }
    } catch (error) {
      s.dead = true;
      s.writer.abort();
      this.streams.delete(uri);
      this.d.log?.(`video non scritto: ${uri.slice(-40)} (${error instanceof Error ? error.message : String(error)})`);
      return;
    }
    if (s.next < s.n) return;
    this.streams.delete(uri);
    const f0 = mono();
    const ok = await s.writer.finish().catch(() => false);
    s.finishMs = mono() - f0;
    if (!ok) { this.d.log?.(`video non scritto: ${uri.slice(-40)}`); return; }
    this.wants.delete(uri);
    this.filesIn += 1;
    this.d.metrics?.net.finish(`in:${uri}`);
    this.d.trace?.(`video arrivato: ${uri.slice(-24)} da ${shortId(s.from)}, ${Math.round(s.bytes / 1000)} KB in ${s.n} pezzi in binario, ${msText(mono() - s.t0)} dal primo pezzo (scrittura sul disco ${msText(s.writeMs)}, chiusura del file ${msText(s.finishMs)})`);
    this.d.onFile?.(uri);
    void this.post(s.from, { t: 'fok', u: uri }, LANE.data);
  }

  private onFilePart(from: PeerId, p: Extract<SyncPayload, { t: 'fpart' | 'fbin' }>): void {
    if (!this.wants.has(p.u) || !this.d.files) return; // solo foto chieste da qui
    const bin = p.t === 'fbin';
    if (isVideoUri(p.u)) {
      // un video arriva solo in binario e solo con la scrittura a pezzi (4/12)
      if (p.t === 'fbin' && this.d.files.stream) this.onStreamPart(from, p, this.d.files.stream);
      return;
    }
    let inc = this.incoming.get(p.u);
    if (!inc || inc.from !== from || inc.n !== p.n || inc.bin !== bin) {
      inc = { from, n: p.n, bin, parts: new Array(p.n).fill(undefined), got: 0, at: this.d.now(), t0: mono() };
      this.incoming.set(p.u, inc);
    }
    inc.at = this.d.now();
    if (inc.parts[p.i] === undefined) { inc.parts[p.i] = bin ? new Uint8Array(p.d as Uint8Array) : p.d; inc.got += 1; }
    if (inc.got < inc.n) return;
    this.incoming.delete(p.u);
    this.wants.delete(p.u);
    const data = bin ? Buffer.concat((inc.parts as Uint8Array[]).map((x) => Buffer.from(x))).toString('base64') : (inc.parts as string[]).join('');
    void this.d.files.write(p.u, data).then((ok) => {
      if (!ok) { this.d.log?.(`foto non scritta: ${p.u.slice(-40)}`); this.d.metrics?.net.finish(`in:${p.u}`, false); return; }
      this.filesIn += 1;
      this.d.metrics?.net.finish(`in:${p.u}`);
      this.d.trace?.(`foto arrivata: ${p.u.slice(-24)} da ${shortId(from)}, ${Math.round((data.length * 3) / 4000)} KB in ${inc.n} pezzi ${bin ? 'in binario' : 'in base64'}, ${msText(mono() - inc.t0)} dal primo pezzo`);
      this.d.onFile?.(p.u);
      // ora ce l'ho anch'io: chi me l'ha data può mandare altri da me
      if (bin) void this.post(from, { t: 'fok', u: p.u }, LANE.data);
    }, () => undefined);
  }

  /** Un collega ha preso tutta la foto da me: chi aspetta può andare anche da lui. */
  private onFileOk(from: PeerId, uri: string): void {
    this.d.metrics?.net.finish(`out:${uri}:${from}`);
    const s = this.serving.get(uri);
    if (!s) return;
    s.active.delete(from);
    s.at = this.d.now();
    if (!s.holders.includes(from)) s.holders.push(from);
    this.dispatch(uri);
  }

  /** Chi doveva darmi la foto è occupato e mi manda da `to`, che ce l'ha già. */
  private onFileGo(from: PeerId, uri: string, to: PeerId): void {
    const w = this.wants.get(uri);
    if (!w || w.asked !== from) return;
    if (to === this.d.myId || w.tried.has(to) || this.d.route(to) !== 'lan' || w.h >= SYNC_LIMITS.hops) { this.askFile(uri); return; }
    w.asked = to;
    w.at = this.d.now();
    w.h += 1;
    w.tried.add(to);
    void this.post(to, { t: 'fget', u: uri, b: 1, h: w.h, v: 1 }, LANE.data);
  }

  private fileTick(now: number): void {
    for (const [u, inc] of this.incoming) if (now - inc.at > FILE_IDLE_MS) this.incoming.delete(u);
    for (const [u, st] of this.streams) {
      if (now - st.at <= FILE_IDLE_MS) continue;
      st.dead = true;
      st.writer?.abort();
      this.streams.delete(u);
    }
    for (const [u, s] of this.serving) {
      // un collega che non ha mai detto `fok` (uscito dal Wi-Fi, app di prima) libera il posto
      for (const [peer, at] of s.active) if (now - at > FILE_IDLE_MS) s.active.delete(peer);
      if (!s.active.size && !s.queue.length && now - s.at > FILE_IDLE_MS) this.serving.delete(u); else this.dispatch(u);
    }
    for (const [u, c] of this.fileCache) if (now - c.at > FILE_IDLE_MS) this.fileCache.delete(u);
    for (const [u, w] of this.wants) {
      if (this.incoming.has(u) || this.streams.has(u) || now - w.at < FILE_IDLE_MS) continue;
      // nessuna risposta, o nessuno ce l'aveva: si ricomincia dal primo collega sul Wi-Fi
      if (!w.asked || ![...this.d.members()].some((m) => !w.tried.has(m) && this.d.route(m) === 'lan')) w.tried.clear();
      this.askFile(u);
    }
  }

  /** Pezzo di foto in binario: chiuso una volta sola, niente base64 dentro la busta (3/12). */
  private async postBin(peer: PeerId, header: { t: 'fbin'; u: string; i: number; n: number }, data: Uint8Array): Promise<boolean> {
    const key = this.key(peer);
    if (!key) return false;
    this.d.metrics?.traffic('photos', 'out');
    this.d.metrics?.net.bytes(isVideoUri(header.u) ? 'video' : 'foto', 'out', data.length);
    this.d.metrics?.net.progress(`out:${header.u}:${peer}`, data.length, 1);
    try {
      const { n, c } = sealRaw(fileBinBytes({ ...header, s: this.d.myId, r: peer }, data, utf8Bytes), key, this.d.random);
      return (await this.d.send(peer, { v: 1, f: this.d.myId, n, c }, LANE.media)) === true;
    } catch { return false; }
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

  private sendOps(peer: PeerId, ops: readonly Op[], o: { whole: boolean; mark?: number }): void {
    // tutte le modifiche nuove nella corsia delle schede (anche la Cronologia: leggera e importante)
    const { groups, tooBig } = batches(ops, (op) => utf8Bytes(JSON.stringify(op)).length);
    this.tooBig += tooBig;
    for (const g of groups) {
      // `d`: dal tocco a adesso, misurato qui (solo per le modifiche fatte qui)
      const d = o.mark !== undefined ? Math.max(0, Math.round((mono() - o.mark) * 10) / 10) : undefined;
      if (d !== undefined) this.d.metrics?.addSend(d);
      const sent = this.post(peer, { t: 'ops', ops: g, ...(o.whole && { whole: 1 as const }), ...(d !== undefined && { d }) }, LANE.data);
      if (this.d.trace) {
        // registro: «partiti» quando il trasporto li ha presi (su internet: coda più richiesta), o «NON partiti»
        const t0 = mono();
        const route = this.d.route(peer);
        const what = `${opsText(g)} → ${shortId(peer)} via ${viaText(route)}`;
        const local = d !== undefined;
        void sent.then((ok) => this.d.trace?.(ok
          ? `${local ? 'partiti' : 'girati (ponte)'}: ${what}${local ? `, ${msText(d)} dal tocco` : ''}, presi dal trasporto in ${msText(mono() - t0)}`
          : `NON partiti: ${what}: il trasporto non li ha presi, li prenderà col recupero`));
      }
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

  /** Modifiche per tipo (prodotti, Cronologia, impostazioni) per la schermata della rete. */
  private countOps(list: readonly { c: string }[], dir: 'out' | 'in'): void {
    const m = this.d.metrics;
    if (!m) return;
    const by = new Map<Traffic, number>();
    for (const x of list) { const k = trafficOf(x.c); by.set(k, (by.get(k) ?? 0) + 1); }
    for (const [k, n] of by) m.traffic(k, dir, n);
  }

  /** Byte ed eventi per i grafici in tempo reale (4/12): una busta mandata. */
  private netOut(peer: PeerId, body: Body<SyncPayload>, bytes: number, via?: Via): void {
    const m = this.d.metrics?.net;
    if (!m) return;
    const kind = netKindOfPacket(body.t, 'u' in body ? String(body.u) : undefined, isVideoUri);
    m.bytes(kind, 'out', bytes);
    if (body.t === 'ops') m.packet('mod', 'out', peer, via ?? this.d.route(peer), bytes, body.ops.length);
  }

  /** Byte ed eventi per i grafici in tempo reale (4/12): una busta arrivata (aperta). */
  private netIn(from: PeerId, p: SyncPayload, bytes: number, via: Via): void {
    const m = this.d.metrics?.net;
    if (!m) return;
    const uri = 'u' in p ? String(p.u) : undefined;
    const kind = netKindOfPacket(p.t, uri, isVideoUri);
    m.bytes(kind, 'in', bytes);
    if (p.t === 'ops') m.packet('mod', 'in', from, via, bytes, p.ops.length);
    else if ((p.t === 'fbin' || p.t === 'fpart') && uri && this.wants.has(uri)) {
      const key = `in:${uri}`;
      if (!m.has(key)) m.begin(key, { kind, dir: 'in', peer: from, via, of: p.n, uri });
      m.progress(key, bytes, 1);
    }
  }

  private async post(peer: PeerId, body: Body<SyncPayload>, lane: Lane, via?: Via, http?: boolean): Promise<boolean> {
    const key = this.key(peer);
    if (!key) return false;
    if (via && !this.d.sendVia) return false;
    if (body.t !== 'ops') this.d.metrics?.traffic(packetKind(body.t), 'out');
    try {
      const bytes = utf8Bytes(JSON.stringify({ ...body, s: this.d.myId, r: peer }));
      if (bytes.length > SYNC_LIMITS.payload + 2_000) return false;
      this.netOut(peer, body, bytes.length, via);
      const { n, c } = sealRaw(bytes, key, this.d.random);
      const env = { v: 1 as const, f: this.d.myId, n, c };
      return (await (via ? this.d.sendVia!(peer, env, lane, via, http) : this.d.send(peer, env, lane))) === true;
    } catch { return false; }
  }

  // -------------------------------------------------------------------------
  // Prova di velocità (3/12, schermata «Rete del team»)
  // -------------------------------------------------------------------------
  private readonly probes = new Map<number, (at: number, got: number) => void>();
  private probeSeq = 0;
  private readonly benchWait = new Map<number, (m: BenchResult) => void>();

  /** La misura di una busta sul telefono di un collega (4/12); null se non risponde (app di prima). */
  peerBench(peer: PeerId, timeoutMs = 8_000): Promise<BenchResult | null> {
    const a = ++this.probeSeq;
    return new Promise((resolve) => {
      const timer = setTimeout(() => { this.benchWait.delete(a); resolve(null); }, timeoutMs);
      this.benchWait.set(a, (m) => { clearTimeout(timer); this.benchWait.delete(a); resolve(m); });
      void this.post(peer, { t: 'bq', a }, LANE.control).then((ok) => {
        if (!ok) { clearTimeout(timer); this.benchWait.delete(a); resolve(null); }
      });
    });
  }

  /** Un pacchetto piccolo di prova (pubblico per la prova di velocità 13: le risposte «sotto carico»). */
  probe(peer: PeerId, via: Via, timeoutMs = 3_000): Promise<number | null> { return this.probeOnce(peer, via, '', timeoutMs); }

  /**
   * Flusso per la prova di velocità 13 (4/12 notte): per `ms` millisecondi tiene `inflight` pacchetti da `size`
   * caratteri in viaggio verso il collega (`up`, in partenza) o chiede che sia lui a mandarli (`down`, in arrivo, campo
   * `w`: le app di prima rispondono senza riempitivo e la prova in arrivo vale null). Ogni risposta è un campione: ms
   * dall'inizio e byte passati (busta chiusa, circa 4/3 del testo). `max`: pacchetti al massimo (da fuori, il costo).
   */
  async flow(peer: PeerId, via: Via, dir: 'up' | 'down', o: { ms: number; size: number; inflight: number; max?: number; timeoutMs?: number; onSample?: (s: { at: number; bytes: number }) => void }): Promise<{ samples: { at: number; bytes: number }[]; lost: number; unsupported: boolean }> {
    const size = Math.min(o.size, SYNC_LIMITS.payload - 1_000);
    const pad = dir === 'up' ? 'x'.repeat(size) : '';
    const wire = Math.ceil((size + 200) * 4 / 3);
    const t0 = mono();
    const samples: { at: number; bytes: number }[] = [];
    let lost = 0;
    let sent = 0;
    let unsupported = false;
    const one = async (): Promise<void> => {
      while (mono() - t0 < o.ms && sent < (o.max ?? Infinity) && !unsupported) {
        sent += 1;
        const r = await this.probeRaw(peer, via, pad, o.timeoutMs ?? 4_000, false, dir === 'down' ? size : 0);
        if (!r) { lost += 1; continue; }
        if (dir === 'down' && r.got < size) { unsupported = true; return; }
        const smp = { at: r.at - t0, bytes: wire };
        samples.push(smp);
        o.onSample?.(smp);
      }
    };
    await Promise.all(Array.from({ length: Math.max(1, o.inflight) }, one));
    samples.sort((a, b) => a.at - b.at);
    return { samples, lost, unsupported };
  }

  /** Un pacchetto di prova verso un collega su quella strada; ms fino alla risposta, o null se non torna in tempo. */
  private probeOnce(peer: PeerId, via: Via, pad: string, timeoutMs: number, http = false): Promise<number | null> {
    return this.probeRaw(peer, via, pad, timeoutMs, http, 0).then((r) => (r ? r.ms : null));
  }

  private probeRaw(peer: PeerId, via: Via, pad: string, timeoutMs: number, http: boolean, want: number): Promise<{ ms: number; at: number; got: number } | null> {
    const a = ++this.probeSeq;
    const t0 = mono();
    return new Promise((resolve) => {
      const timer = setTimeout(() => { this.probes.delete(a); resolve(null); }, timeoutMs);
      this.probes.set(a, (at, got) => { clearTimeout(timer); this.probes.delete(a); resolve({ ms: at - t0, at, got }); });
      void this.post(peer, { t: 'sp', a, k: via, ...(pad && { z: pad }), ...(http && { h: 1 as const }), ...(want > 0 && { w: want }) }, pad ? LANE.bulk : LANE.control, via, http).then((ok) => {
        if (!ok) { clearTimeout(timer); this.probes.delete(a); resolve(null); }
      });
    });
  }

  /**
   * Prova di velocità verso un collega su una strada: `count` andate e ritorno con un pacchetto minuscolo, poi `bulk`
   * pacchetti da `size` caratteri tutti insieme (velocità: byte cifrati sul filo ÷ tempo fino all'ultima risposta,
   * meno un'andata e ritorno). Un'app di prima non risponde: tutto null.
   */
  async speedTest(peer: PeerId, via: Via, o: { count: number; bulk: number; size: number; timeoutMs?: number; http?: boolean; warm?: number; burst?: number }): Promise<{ rtt: number[]; lost: number; mbps: number | null; burst?: number[]; burstLost?: number; bulkLost?: number; gaveUp?: boolean }> {
    const timeoutMs = o.timeoutMs ?? 3_000;
    const http = !!o.http;
    const rtt: number[] = [];
    let lost = 0;
    // giri di riscaldamento non contati (su internet: il canale della coppia si sveglia)
    // Chi non risponde ai primi tre pacchetti non risponderà agli altri: ci si ferma lì (4/12, richiesta dell'utente:
    // prima la prova aspettava ogni pacchetto fino in fondo, uno o due minuti per un telefono che non c'è).
    let tries = 0;
    let heard = false;
    const GIVE_UP = 3;
    for (let i = 0; i < (o.warm ?? 0) && (heard || tries < GIVE_UP); i += 1) {
      tries += 1;
      if ((await this.probeOnce(peer, via, '', timeoutMs, http)) !== null) heard = true;
      await new Promise((r) => setTimeout(r, 300));
    }
    for (let i = 0; i < o.count && (heard || tries < GIVE_UP); i += 1) {
      tries += 1;
      const r = await this.probeOnce(peer, via, '', timeoutMs, http);
      if (r === null) lost += 1; else { rtt.push(r); heard = true; }
    }
    if (!heard) return { rtt, lost, mbps: null, gaveUp: true };
    // raffica: tanti pacchetti minuscoli tutti insieme (come 10 colleghi che leggono codici nello stesso momento)
    let burst: number[] | undefined;
    let burstLost: number | undefined;
    if (rtt.length && o.burst) {
      const all = await Promise.all(Array.from({ length: o.burst }, () => this.probeOnce(peer, via, '', timeoutMs * 2, http)));
      burst = all.filter((x): x is number => x !== null);
      burstLost = all.length - burst.length;
    }
    const extra = burst ? { burst, burstLost } : {};
    if (!rtt.length || !o.bulk) return { rtt, lost, mbps: null, ...extra };
    const pad = 'x'.repeat(Math.min(o.size, SYNC_LIMITS.payload - 1_000));
    const done = await Promise.all(Array.from({ length: o.bulk }, () => this.probeOnce(peer, via, pad, timeoutMs * 4, http)));
    const ok = done.filter((x): x is number => x !== null);
    const bulkLost = done.length - ok.length;
    if (!ok.length) return { rtt, lost, mbps: null, ...extra, bulkLost };
    // la busta chiusa: base64 del testo cifrato, circa 4/3 del testo
    const wire = ok.length * Math.ceil((pad.length + 200) * 4 / 3);
    // Tempo fino all'ULTIMA risposta arrivata (partono tutti insieme), meno un'andata e ritorno. Prima (fino al 4/12)
    // si contava fino alla fine dell'attesa: con un solo pacchetto perso il tempo diventava quello scaduto (12 s) e la
    // velocità sembrava 0,2 Mbit/s. I persi si dichiarano a parte (`bulkLost`).
    const secs = Math.max(0.001, (Math.max(...ok) - Math.min(...rtt)) / 1000);
    return { rtt, lost, mbps: Math.round(((wire * 8) / secs / 1e6) * 10) / 10, ...extra, bulkLost };
  }
}

/** Un pacchetto della rete che non porta modifiche: pezzi di foto, chat passata da un ponte, o controllo. */
function packetKind(t: SyncPayload['t']): Traffic {
  if (t === 'fpart' || t === 'fbin') return 'photos';
  if (t === 'fw' || t === 'fwd') return 'chat';
  return 'control';
}
