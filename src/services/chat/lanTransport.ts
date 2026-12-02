// Wi-Fi del negozio (ticket 36, NET3 minimo — 2 dicembre 2026): i telefoni del team si parlano direttamente sulla rete
// locale, anche quando il modem non ha internet. Le regole pure (stretta di mano, righe, indirizzi) stanno in
// `utils/chat/lan.ts`; qui ci sono le prese TCP (`react-native-tcp-socket`, già nell'app).
// - Ogni telefono ASCOLTA sulla porta `LAN_PORT` e CHIAMA i colleghi che non ha ancora: prima agli indirizzi che
//   conosce (dall'invito, dall'elenco del team, dai loro «ci sono»), poi, se mancano ancora, cercandoli sulla sua rete
//   (gli indirizzi da .1 a .254, al massimo una volta ogni 2 minuti).
// - Passano solo buste già chiuse dalla chat; la stretta di mano dimostra chi c'è dall'altra parte.
// - Non usa il vecchio centro (`src/services/meshServer.ts`, WebSocket fatto a mano con `require('crypto')`).
// Non va su web (lì non ci sono prese TCP): `createLanTransport` restituisce null.
import { Platform } from 'react-native';
import { Buffer } from 'buffer';
import type { RandomBytes } from '../../../utils/chat/crypto';
import { LineReader, checkProof, frameLine, isPrivateIp, makeHi, makeProof, parseFrame, splitAddr, subnetCandidates, type LanFrame } from '../../../utils/chat/lan';
import type { Envelope, PeerId } from '../../../utils/chat/types';
import { LANE, LaneQueue, type Lane } from '../../../utils/sync/lanes';
import { mono } from '../../../utils/sync/metrics';

export interface LanWanted { peer: PeerId; addrs: string[] }

export interface LanStatus {
  listening: boolean;
  /** il mio indirizzo sul Wi-Fi (null: non sono su una rete privata) */
  ip: string | null;
  port: number;
  /** colleghi collegati adesso sul Wi-Fi */
  linked: PeerId[];
  scanning: boolean;
  lastScanAt: number;
  error: string;
}

export interface LanTransport {
  start(): void;
  stop(): void;
  /** true se la busta è partita su un collegamento diretto e verificato con quel telefono (corsia 0, la chat) */
  send(peer: PeerId, envelope: Envelope): boolean;
  /** rete del team: busta dei dati o del ponte nella sua corsia; true se messa in coda su un collegamento verificato */
  sendSync(peer: PeerId, envelope: Envelope, lane: Lane): boolean;
  /** cornici in coda verso quel collega (per la schermata e le prove) */
  queued(peer: PeerId): number;
  /** cornici in coda per corsia (tutti i collegamenti, in uscita e in entrata) e attesa della più vecchia (ms) */
  queues(): { out: number[]; in: number[]; oldest: number };
  isLinked(peer: PeerId): boolean;
  /** cerca subito i colleghi mancanti (anche sulla rete, se è passato abbastanza tempo) */
  poke(scan?: boolean): void;
  /** il giro di controllo (ping, pulizia, chiamate) dato da fuori: con lo schermo spento il setInterval non parte */
  tick(): void;
  status(): LanStatus;
}

export interface LanConfig {
  myId: PeerId;
  secretKey: string;
  random: RandomBytes;
  port: number;
  /** il mio indirizzo sul Wi-Fi, o null */
  getIp: () => Promise<string | null>;
  /** chi cercare: i colleghi del team (e il titolare, mentre uso il suo invito) */
  wanted: () => LanWanted[];
  onEnvelope: (env: Envelope, from: PeerId) => void;
  /** rete del team: busta dei dati o del ponte (`arrived`: quando sono arrivati i byte, orologio `mono`) */
  onSync?: (env: Envelope, from: PeerId, arrived: number) => void;
  /** una cornice è partita: corsia, quanto ha aspettato in coda e quanto è durata la scrittura (ms) */
  onWrite?: (lane: Lane, waited: number, writeMs: number) => void;
  onLink: (peer: PeerId, up: boolean) => void;
  onStatus?: (s: LanStatus) => void;
  log?: (msg: string) => void;
}

const HANDSHAKE_MS = 8_000;
// un telefono che esce dal Wi-Fi si dà per perso dopo ~30 s: poi i messaggi passano da internet (se permesso)
const PING_MS = 10_000;
const SILENCE_MS = 30_000;
const LOOP_MS = 10_000;
const SCAN_EVERY_MS = 120_000;
const SCAN_STUCK_MS = 90_000;
const CONNECT_MS = 2_500;
const SCAN_CONNECT_MS = 900;
const SCAN_PARALLEL = 24;
const MAX_CONNS = 60;
const WRITE_STUCK_MS = 10_000;
/** lavoro di fila sulle buste arrivate prima di lasciar respirare lo schermo (ms) */
const SLICE_MS = 8;

interface Conn {
  socket: any;
  out: boolean;
  addr: string;
  reader: LineReader;
  myNonce: string;
  theirId?: PeerId;
  theirNonce?: string;
  proven: boolean;
  openedAt: number;
  lastSeen: number;
  closed: boolean;
  /** coda a corsie (dopo la stretta di mano): una cornice per volta, prima la corsia più alta */
  queue: LaneQueue<string>;
  /** una cornice sta partendo (da quando) */
  writing: number;
}

function loadTcp(): any | null {
  if (Platform.OS === 'web') return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const mod = require('react-native-tcp-socket');
    const tcp = mod?.default ?? mod;
    return tcp && typeof tcp.createServer === 'function' && typeof tcp.createConnection === 'function' ? tcp : null;
  } catch { return null; }
}

export function createLanTransport(cfg: LanConfig): LanTransport | null {
  const tcp = loadTcp();
  if (!tcp) return null;
  const log = cfg.log ?? (() => {});
  const conns = new Set<Conn>();
  const links = new Map<PeerId, Conn>();
  // indirizzo → quando è partita la chiamata. Con l'ora e non solo col «sì/no»: se i timer JS si fermano (schermo
  // spento) una chiamata può non finire mai, e prima quell'indirizzo restava bloccato per sempre.
  const dialing = new Map<string, number>();
  let server: any = null;
  let loop: ReturnType<typeof setInterval> | null = null;
  let running = false;
  let ip: string | null = null;
  let listening = false;
  let scanning = false;
  let lastScanAt = 0;
  let error = '';
  // Buste dei dati arrivate: si aprono per corsia (prima le schede, poi la chat girata, poi recupero e foto), subito,
  // finché il lavoro sta sotto `SLICE_MS`; poi si lascia respirare lo schermo e si riprende. Prima (mappa 5) ogni busta
  // aspettava un giro del timer (su Android circa un fotogramma, 16 ms; due per la prima): sospetto 2 della mappa 6.
  const syncIn = new LaneQueue<() => void>();
  let syncDraining = false;
  function drainSync(): void {
    if (syncDraining) return;
    syncDraining = true;
    const start = mono();
    try {
      for (let next = syncIn.shift(); next; next = syncIn.shift()) {
        try { next.item(); } catch { /* un pacchetto rotto non ferma gli altri */ }
        if (mono() - start > SLICE_MS && syncIn.size()) { setTimeout(() => { syncDraining = false; drainSync(); }, 0); return; }
      }
    } finally { if (!syncIn.size()) syncDraining = false; }
  }

  const status = (): LanStatus => ({ listening, ip, port: cfg.port, linked: [...links.keys()], scanning, lastScanAt, error });
  const report = () => { try { cfg.onStatus?.(status()); } catch { /* solo un avviso */ } };

  function write(c: Conn, f: LanFrame): void {
    if (c.closed) return;
    try { c.socket.write(frameLine(f)); } catch { close(c); }
  }

  /** Mette in coda una cornice e scrive la prossima, se non ce n'è già una che parte. */
  function enqueue(c: Conn, f: LanFrame, lane: Lane): boolean {
    if (c.closed) return false;
    c.queue.push(lane, frameLine(f));
    pump(c);
    return !c.closed;
  }

  function pump(c: Conn): void {
    if (c.closed) return;
    // una scrittura che non dice mai «partita» (timer fermi, presa strana) non blocca la coda per sempre
    if (c.writing && Date.now() - c.writing < WRITE_STUCK_MS) return;
    const next = c.queue.shift();
    if (!next) { c.writing = 0; return; }
    c.writing = Date.now();
    const t0 = mono();
    let done = false;
    const after = (err?: Error) => {
      if (done) return;
      done = true;
      c.writing = 0;
      if (err) { close(c); return; }
      try { cfg.onWrite?.(next.lane, next.waited, mono() - t0); } catch { /* solo una misura */ }
      pump(c);
    };
    try {
      c.socket.write(next.item, 'utf8', after);
    } catch { close(c); }
  }

  function close(c: Conn): void {
    if (c.closed) return;
    c.closed = true;
    c.queue.clear();
    conns.delete(c);
    try { c.socket.destroy(); } catch { /* già chiusa */ }
    if (c.theirId && links.get(c.theirId) === c) {
      links.delete(c.theirId);
      log(`collegamento chiuso con ${c.theirId.slice(0, 6)}`);
      try { cfg.onLink(c.theirId, false); } catch { /* niente */ }
      report();
    }
  }

  function onFrame(c: Conn, f: LanFrame): void {
    if (f.t === 'hi') {
      if (c.theirId || f.k === cfg.myId) { close(c); return; }
      c.theirId = f.k;
      c.theirNonce = f.n;
      const proof = makeProof(cfg.myId, cfg.secretKey, f.k, c.myNonce, f.n, cfg.random);
      if (!proof) { close(c); return; }
      write(c, proof);
      return;
    }
    if (f.t === 'proof') {
      if (!c.theirId || !c.theirNonce || c.proven) { close(c); return; }
      if (!checkProof(f, cfg.myId, cfg.secretKey, c.theirId, c.myNonce, c.theirNonce)) { log(`prova sbagliata da ${c.addr}`); close(c); return; }
      c.proven = true;
      const before = links.get(c.theirId);
      links.set(c.theirId, c);
      // due collegamenti con lo stesso telefono (ci siamo chiamati insieme): resta il più nuovo
      if (before && before !== c) { before.theirId = undefined; close(before); }
      log(`collegato sul Wi-Fi con ${c.theirId.slice(0, 6)} (${c.addr})`);
      try { cfg.onLink(c.theirId, true); } catch { /* niente */ }
      report();
      return;
    }
    if (!c.proven) { close(c); return; }
    // risposta immediata al ping (non a una risposta): tiene vivo il collegamento anche quando l'altro telefono ha l'app
    // in secondo piano e i suoi timer sono fermi
    if (f.t === 'ping') { if (!f.r) write(c, { t: 'ping', r: 1 }); return; }
    if (f.t === 'env') {
      // la busta deve venire da chi ha fatto la stretta di mano
      if (f.e.f !== c.theirId) return;
      try { cfg.onEnvelope(f.e, c.theirId!); } catch { /* una busta rotta non ferma il collegamento */ }
      return;
    }
    if (f.t === 'sync') {
      if (f.e.f !== c.theirId) return;
      const from = c.theirId!;
      const arrived = mono();
      // corsia di controllo (vettori, misure) subito; il resto in coda per corsia (`drainSync`)
      if (f.l === LANE.control) { try { cfg.onSync?.(f.e, from, arrived); } catch { /* niente */ } return; }
      syncIn.push(f.l, () => cfg.onSync?.(f.e, from, arrived));
      drainSync();
    }
  }

  /** Chiude le prese a metà (stretta di mano mai finita) e quelle mute: senza timer non le chiude nessun altro. */
  function prune(now: number): void {
    for (const c of [...conns]) {
      if (!c.proven && now - c.openedAt > HANDSHAKE_MS + CONNECT_MS) close(c);
      else if (c.proven && now - c.lastSeen > SILENCE_MS) close(c);
    }
  }

  function attach(socket: any, out: boolean, addr: string): Conn | null {
    const now = Date.now();
    if (conns.size >= MAX_CONNS) prune(now);
    if (conns.size >= MAX_CONNS) {
      log(`troppe prese aperte (${conns.size}): rifiuto ${addr}`);
      try { socket.destroy(); } catch { /* niente */ }
      return null;
    }
    const { nonce } = makeHi(cfg.myId, cfg.random);
    const c: Conn = { socket, out, addr, reader: new LineReader(), myNonce: nonce, proven: false, openedAt: now, lastSeen: now, closed: false, queue: new LaneQueue<string>(), writing: 0 };
    conns.add(c);
    socket.on('data', (data: Buffer | string) => {
      if (c.closed) return;
      c.lastSeen = Date.now();
      const lines = c.reader.push(typeof data === 'string' ? data : Buffer.from(data).toString('latin1'));
      if (c.reader.overflow) { close(c); return; }
      for (const line of lines) {
        const f = parseFrame(line);
        if (!f) { if (!c.proven) { close(c); return; } continue; }
        onFrame(c, f);
        if (c.closed) return;
      }
    });
    socket.on('error', () => close(c));
    socket.on('close', () => close(c));
    return c;
  }

  function startServer(): void {
    try {
      server = tcp.createServer({ noDelay: true, keepAlive: true }, (socket: any) => {
        const addr = `${socket.remoteAddress ?? '?'}`;
        const c = attach(socket, false, addr);
        if (c) write(c, makeHiFor(c));
      });
      server.on('error', (e: any) => { listening = false; error = String(e?.message ?? e); log(`ascolto fallito: ${error}`); report(); });
      server.listen({ port: cfg.port, host: '0.0.0.0', reuseAddress: true }, () => { listening = true; error = ''; log(`in ascolto sulla porta ${cfg.port}`); report(); });
    } catch (e: any) {
      error = String(e?.message ?? e);
      log(`ascolto non partito: ${error}`);
    }
  }

  // la cornice «hi» con il numero già scelto per quel collegamento
  function makeHiFor(c: Conn): LanFrame { return { t: 'hi', v: 1, k: cfg.myId, n: c.myNonce }; }

  function dial(addr: string, timeoutMs: number): Promise<boolean> {
    const target = splitAddr(addr);
    if (!target || !running) return Promise.resolve(false);
    const since = dialing.get(addr);
    if (since !== undefined && Date.now() - since < timeoutMs + HANDSHAKE_MS + 1_000) return Promise.resolve(false);
    if (ip && target.host === ip) return Promise.resolve(false);
    dialing.set(addr, Date.now());
    return new Promise((resolve) => {
      let done = false;
      let connected = false;
      let c: Conn | null = null;
      const finish = (ok: boolean) => { if (done) return; done = true; dialing.delete(addr); clearTimeout(timer); resolve(ok); };
      // 2/12: chi non risponde entro `timeoutMs` è lasciato subito (prima si aspettava anche la stretta di mano, 8 s per
      // ogni indirizzo vuoto: una ricerca su tutta la rete durava più di un minuto e teneva fermo il pulsante «Cerca»).
      // La stretta di mano ha i suoi `HANDSHAKE_MS` solo se la presa si è aperta.
      let timer = setTimeout(() => {
        if (connected) {
          timer = setTimeout(() => {
            if (c && !c.proven) { log(`stretta di mano non finita con ${addr}`); close(c); }
            finish(false);
          }, HANDSHAKE_MS);
          return;
        }
        if (c) close(c);
        finish(false);
      }, timeoutMs);
      try {
        const socket = tcp.createConnection({ host: target.host, port: target.port, connectTimeout: timeoutMs }, () => {
          connected = true;
          if (c) write(c, makeHiFor(c));
        });
        c = attach(socket, true, addr);
        if (!c) { finish(false); return; }
        const conn = c;
        socket.on('error', () => finish(false));
        socket.on('close', () => finish(conn.proven));
        // finito quando la stretta di mano è fatta (o fallita)
        const check = setInterval(() => {
          if (conn.proven) { clearInterval(check); finish(true); } else if (conn.closed || done) { clearInterval(check); finish(false); }
        }, 100);
      } catch { finish(false); }
    });
  }

  async function refreshIp(): Promise<void> {
    try {
      const next = await cfg.getIp();
      if (next !== ip) { ip = next; log(`indirizzo sul Wi-Fi: ${ip ?? 'nessuno'}`); report(); }
    } catch { /* resta quello di prima */ }
  }

  /** Chiama i colleghi mancanti agli indirizzi conosciuti. */
  async function dialKnown(): Promise<void> {
    const missing = cfg.wanted().filter((w) => !links.has(w.peer));
    const addrs = new Set<string>();
    for (const w of missing) for (const a of w.addrs) addrs.add(a);
    await Promise.all([...addrs].map((a) => dial(a, CONNECT_MS)));
  }

  /** Cerca sulla rete chi ascolta sulla nostra porta. */
  async function scan(): Promise<void> {
    // una ricerca rimasta appesa (timer fermi a schermo spento) non blocca le prossime
    if ((scanning && Date.now() - lastScanAt < SCAN_STUCK_MS) || !ip || !running) return;
    if (!cfg.wanted().some((w) => !links.has(w.peer))) return;
    scanning = true;
    lastScanAt = Date.now();
    report();
    const linkedHosts = new Set([...links.values()].map((c) => c.addr.split(':')[0]));
    const queue = subnetCandidates(ip).filter((h) => !linkedHosts.has(h)).map((h) => `${h}:${cfg.port}`);
    log(`cerco i colleghi sulla rete (${queue.length} indirizzi)`);
    const worker = async () => {
      while (queue.length && running && cfg.wanted().some((w) => !links.has(w.peer))) {
        const a = queue.shift()!;
        await dial(a, SCAN_CONNECT_MS);
      }
    };
    try { await Promise.all(Array.from({ length: SCAN_PARALLEL }, worker)); } finally {
      scanning = false;
      report();
    }
  }

  function housekeeping(): void {
    prune(Date.now());
    for (const c of [...conns]) if (c.proven) { write(c, { t: 'ping' }); pump(c); }
  }

  async function round(scanNow: boolean): Promise<void> {
    if (!running) return;
    await refreshIp();
    await dialKnown();
    if (scanNow || Date.now() - lastScanAt > SCAN_EVERY_MS) await scan();
  }

  let lastPing = 0;
  return {
    start() {
      if (running) return;
      running = true;
      startServer();
      void round(true);
      loop = setInterval(() => {
        if (Date.now() - lastPing >= PING_MS) { lastPing = Date.now(); housekeeping(); }
        void round(false);
      }, LOOP_MS);
    },
    stop() {
      running = false;
      if (loop) { clearInterval(loop); loop = null; }
      for (const c of [...conns]) close(c);
      try { server?.close(); } catch { /* già chiuso */ }
      server = null;
      listening = false;
      report();
    },
    send(peer, envelope) {
      const c = links.get(peer);
      if (!c || c.closed || !c.proven) return false;
      return enqueue(c, { t: 'env', e: envelope }, LANE.chat);
    },
    sendSync(peer, envelope, lane) {
      const c = links.get(peer);
      if (!c || c.closed || !c.proven) return false;
      return enqueue(c, { t: 'sync', l: lane, e: envelope }, lane);
    },
    queued(peer) { return links.get(peer)?.queue.size() ?? 0; },
    queues() {
      const out = [0, 0, 0, 0, 0, 0];
      let oldest = 0;
      for (const c of links.values()) {
        c.queue.sizes().forEach((n, i) => { out[i] += n; });
        oldest = Math.max(oldest, c.queue.oldest());
      }
      return { out, in: syncIn.sizes(), oldest };
    },
    isLinked: (peer) => links.has(peer),
    poke(scanNow = false) { void round(scanNow); },
    tick() {
      if (!running) return;
      lastPing = Date.now();
      housekeeping();
      void round(false);
    },
    status,
  };
}

/** Il mio indirizzo sul Wi-Fi: prima da NetInfo (solo se sono sul Wi-Fi), poi da expo-network. Solo reti private. */
export async function wifiIp(): Promise<string | null> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const NetInfo = require('@react-native-community/netinfo').default;
    const info = await NetInfo.fetch();
    const a = info?.details?.ipAddress;
    if (info?.type === 'wifi' && isPrivateIp(a)) return a;
  } catch { /* si prova l'altra strada */ }
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const Network = require('expo-network');
    const a = await Network.getIpAddressAsync();
    if (isPrivateIp(a)) return a;
  } catch { /* nessun indirizzo */ }
  return null;
}
