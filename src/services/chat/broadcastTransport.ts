// Trasporto della chat (ticket 37, CHAT2 — scelta del 2 dicembre 2026 dopo le prove di NET0): Supabase Realtime
// «broadcast» su canali pubblici, con la sola chiave pubblica già nell'app. Nessuna tabella, funzione o impostazione
// sul progetto remoto.
// - Ogni telefono ASCOLTA la sua casella (un canale col nome ricavato dalla sua chiave pubblica) su un websocket.
// - Per MANDARE si fa una richiesta HTTP alla casella dell'altro: risposta 202 = «presa dal trasporto».
// - 3/12: tra due telefoni che si sono già sentiti si manda sul websocket aperto, nel canale della coppia
//   (`utils/sync/pairs.ts`): niente richiesta HTTP per ogni invio. «Presa» = il servizio ha risposto sul websocket.
// - Il trasporto NON conserva niente: se l'altro telefono non è in ascolto la busta si perde. Per questo il motore
//   (`utils/chat/engine.ts`) tiene la fila e riprova finché non arriva la conferma dell'altro telefono.
// - Passano solo buste chiuse (`Envelope`): chi trasporta non può leggerle.
// Sta dietro `ChatTransport`: quando arriveranno le strade comuni (NET1-3, ticket 36) si sostituisce questo file.
// Usa un client Realtime tutto suo, senza sessione: l'accesso con Google e il canale dell'inventario non lo toccano.
import { RealtimeClient, type RealtimeChannel } from '@supabase/supabase-js';
import type { Envelope } from '../../../utils/chat/types';
import { LANE, type Lane } from '../../../utils/sync/lanes';
import { NetQueue, type NetMessage } from '../../../utils/sync/netQueue';
import { PairBook, pairTopic } from '../../../utils/sync/pairs';

export type TransportStatus = 'connecting' | 'online' | 'offline';

export interface ChatTransport {
  /** Comincia ad ascoltare la mia casella. `onSync`: le buste della rete del team (dati, NET1) sulla stessa casella. */
  start(topic: string, onEnvelope: (raw: unknown) => void, onStatus: (status: TransportStatus) => void, onSync?: (raw: unknown) => void): void;
  /** Consegna una busta alla casella di un altro telefono: true se il trasporto l'ha presa. `kind` 'sync': dati del team.
   *  `lane`: la corsia (mappa 6); la chat va nella sua. Le buste pronte insieme partono in una richiesta sola. */
  post(topic: string, envelope: Envelope, kind?: 'chat' | 'sync', lane?: Lane, http?: boolean): Promise<boolean>;
  /** la coda verso internet (per la schermata della rete) */
  readonly queue: NetQueue;
  /** L'app torna in primo piano o torna la rete: ricollega se serve. */
  wake(): void;
  /** La rete del telefono è cambiata: le connessioni HTTP di prima non valgono più (4/12). */
  netChanged(): void;
  /** Prova di velocità (5/12): `count` pacchetti che questo dispositivo manda a sé stesso attraverso il cloud, uno
   *  alla volta; `size` caratteri di riempimento per pacchetto (0: pacchetto piccolo). Torna i ms di andata e ritorno
   *  (null: non tornato), oppure null se il cloud non è collegato. Solo su richiesta: non parte mai da solo. */
  echo(o: { count: number; size?: number; timeoutMs?: number; onEach?: (rtt: number | null) => void }): Promise<(number | null)[] | null>;
  stop(): void;
}

export interface BroadcastConfig {
  url: string;
  key: string;
  fetch?: typeof fetch;
  /** fuori dal telefono e dal browser (prove in Node): il costruttore di WebSocket da usare */
  webSocket?: unknown;
  timeoutMs?: number;
  /** buste al secondo al massimo da questo telefono (freno sotto il limite del piano Supabase) */
  rate?: () => number;
  /** una richiesta è finita (per le misure) */
  onPosted?: (n: number, ms: number, waited: number, lanes: Lane[]) => void;
  /** registro: canali di coppia aperti, chiusi, sentiti */
  log?: (msg: string) => void;
  /** butta le connessioni HTTP ferme del telefono (4/12): chiamata dopo invii HTTP senza risposta di fila */
  resetHttp?: (why: string) => void;
}

/** Buste al secondo di un telefono se non si sa altro: metà dei 100 del piano Free (mappa 6). */
export const DEFAULT_NET_RATE = 50;

const EVENT = 'env';
/** buste della rete del team (dati): stessa casella, evento diverso, così la chat non le vede */
const SYNC_EVENT = 'sync';
/** «ci sono» sul canale di una coppia */
const PAIR_HELLO = 'hi';
/** il pacchetto della prova di velocità che il dispositivo manda a sé stesso (5/12) */
const ECHO_EVENT = 'eco';
/** invii HTTP senza risposta di fila prima di rifare le connessioni (4/12) */
export const HTTP_FAILS_RESET = 2;
/** non più di una volta ogni tanto */
export const HTTP_RESET_MS = 15_000;

export function createBroadcastTransport(cfg: BroadcastConfig): ChatTransport {
  const base = cfg.url.replace(/\/+$/, '');
  const doFetch = cfg.fetch ?? fetch;
  const timeoutMs = cfg.timeoutMs ?? 10_000;
  let client: RealtimeClient | null = null;
  let channel: RealtimeChannel | null = null;
  let stopped = false;
  // ogni avvio ha il suo numero: le risposte tardive di un collegamento già chiuso non contano più
  let generation = 0;
  let myTopic = '';
  let handlers: { env: (raw: unknown) => void; sync?: (raw: unknown) => void } | null = null;
  const book = new PairBook();
  /** canali di coppia: casella dell'altro → canale */
  const pairChannels = new Map<string, RealtimeChannel>();
  const log = cfg.log ?? (() => {});

  /** Entra nel canale della coppia con questa casella (una volta; poi Supabase lo riapre da solo se cade). */
  const joinPair = (inbox: string): void => {
    if (!client || !myTopic || !handlers || inbox === myTopic || !book.shouldJoin(inbox)) return;
    book.joining(inbox);
    const gen = generation;
    const live = () => !stopped && gen === generation;
    const ch = client.channel(pairTopic(myTopic, inbox), { config: { broadcast: { self: false, ack: true } } });
    const h = handlers;
    const sayHello = () => { if (book.hello(inbox)) void ch.send({ type: 'broadcast', event: PAIR_HELLO, payload: {} }).catch(() => undefined); };
    ch.on('broadcast', { event: PAIR_HELLO }, () => { if (!live()) return; book.heard(inbox); sayHello(); });
    ch.on('broadcast', { event: EVENT }, (m) => { if (!live()) return; book.heard(inbox); try { h.env(m?.payload); } catch { /* niente */ } });
    ch.on('broadcast', { event: SYNC_EVENT }, (m) => { if (!live()) return; book.heard(inbox); try { h.sync?.(m?.payload); } catch { /* niente */ } });
    ch.subscribe((status) => {
      if (!live()) return;
      const up = status === 'SUBSCRIBED';
      book.setJoined(inbox, up);
      log(`internet: canale della coppia con ${inbox.slice(5, 11)} ${up ? 'aperto' : `chiuso (${status})`}`);
      if (up) sayHello();
    });
    pairChannels.set(inbox, ch);
  };

  // ── prova di velocità: un canale a parte dove il dispositivo sente anche sé stesso; si chiude da solo dopo 8 s ──
  const mono = () => (typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now());
  let probe: { ch: RealtimeChannel; ready: Promise<boolean>; wait: Map<number, () => void>; gen: number } | null = null;
  let probeIdle: ReturnType<typeof setTimeout> | null = null;
  let probeSeq = 0;
  const closeProbe = (): void => {
    if (probeIdle) { clearTimeout(probeIdle); probeIdle = null; }
    const p = probe;
    probe = null;
    if (p && client && p.gen === generation) { try { void client.removeChannel(p.ch).catch(() => undefined); } catch { /* già chiuso */ } }
  };
  const openProbe = (): NonNullable<typeof probe> | null => {
    if (!client || !myTopic || stopped) return null;
    if (probe && probe.gen === generation) return probe;
    const ch = client.channel(`${myTopic}-prova`, { config: { broadcast: { self: true, ack: false } } });
    const wait = new Map<number, () => void>();
    ch.on('broadcast', { event: ECHO_EVENT }, (m) => { const n = (m?.payload as { n?: unknown } | undefined)?.n; if (typeof n === 'number') wait.get(n)?.(); });
    const ready = new Promise<boolean>((resolve) => {
      const timer = setTimeout(() => resolve(false), 6_000);
      ch.subscribe((status) => {
        if (status === 'SUBSCRIBED') { clearTimeout(timer); resolve(true); }
        else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') { clearTimeout(timer); resolve(false); }
      });
    });
    probe = { ch, ready, wait, gen: generation };
    log('internet: canale della prova di velocità aperto');
    return probe;
  };
  /** riempimento che non si comprime (lettere a caso): se no il viaggio compresso darebbe una velocità finta */
  const padding = (size: number): string => {
    const abc = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
    let s = '';
    for (let i = 0; i < size; i++) s += abc[Math.floor(Math.random() * 64)];
    return s;
  };

  const pokePair = (inbox: string): void => {
    const ch = pairChannels.get(inbox);
    if (ch && book.hello(inbox)) void ch.send({ type: 'broadcast', event: PAIR_HELLO, payload: {} }).catch(() => undefined);
  };

  /** Sul websocket, nel canale della coppia: true se il servizio l'ha presa. */
  const pushWs = async (m: NetMessage): Promise<boolean> => {
    const ch = pairChannels.get(m.topic);
    if (!ch) return false;
    try { return (await ch.send({ type: 'broadcast', event: m.event, payload: m.payload }, { timeout: timeoutMs })) === 'ok'; } catch { return false; }
  };

  // Connessioni HTTP morte (4/12, ottava prova): dopo un guasto della rete del negozio l'S25 ha rimesso ogni invio
  // sulla stessa connessione morta per 16 minuti (tutti «Aborted» dopo 10 s, websocket a posto). Due invii di fila
  // senza risposta (annullati o falliti, non una risposta d'errore del servizio) → si buttano le connessioni ferme e
  // il prossimo invio ne apre una nuova. Su Android c'è anche il ping HTTP/2 (`HttpHealth.kt`).
  let httpFails = 0;
  let resetAt = -Infinity;
  const resetHttp = (why: string): void => {
    if (!cfg.resetHttp || Date.now() - resetAt < HTTP_RESET_MS) return;
    resetAt = Date.now();
    log(`internet: connessioni HTTP rifatte (${why})`);
    try { cfg.resetHttp(why); } catch { /* niente */ }
  };
  const postHttp = async (messages: NetMessage[]): Promise<boolean> => {
    const abort = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = setTimeout(() => abort?.abort(), timeoutMs);
    try {
      const res = await doFetch(`${base}/realtime/v1/api/broadcast`, {
        method: 'POST',
        headers: { apikey: cfg.key, Authorization: `Bearer ${cfg.key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages }),
        ...(abort && { signal: abort.signal }),
      });
      httpFails = 0;
      return res.status >= 200 && res.status < 300;
    } catch {
      httpFails += 1;
      if (httpFails >= HTTP_FAILS_RESET) resetHttp(`${httpFails} invii senza risposta di fila`);
      return false;
    } finally {
      clearTimeout(timer);
    }
  };
  const postMany = async (messages: NetMessage[]): Promise<boolean> => {
    const ws: NetMessage[] = [];
    const http: NetMessage[] = [];
    for (const m of messages) {
      joinPair(m.topic);
      if (!m.http && book.live(m.topic)) { ws.push(m); continue; }
      http.push(m);
      // canale aperto ma l'altro non si sente da un po': «ci sono», così risponde e i prossimi vanno sul websocket
      pokePair(m.topic);
    }
    const all = await Promise.all([...ws.map(pushWs), ...(http.length ? [postHttp(http.map(({ http: _h, ...m }) => m))] : [])]);
    count(ws.length, all.slice(0, ws.length).filter((x) => !x).length, http.length, http.length ? (all[ws.length] ? 0 : 1) : 0);
    return all.every(Boolean);
  };

  // Registro (4/12): quante buste sono partite sul websocket del canale della coppia e quante con la richiesta HTTP.
  // Una riga `[team]` al massimo ogni 5 s, con i numeri di quei secondi e il totale dall'avvio.
  const sent = { ws: 0, wsFail: 0, http: 0, httpReq: 0, httpFail: 0 };
  const total = { ws: 0, http: 0 };
  let countTimer: ReturnType<typeof setTimeout> | null = null;
  let countFrom = 0;
  const flushCount = () => {
    countTimer = null;
    if (!sent.ws && !sent.http) return;
    const secs = Math.max(1, Math.round((Date.now() - countFrom) / 1000));
    log(`internet: invii negli ultimi ${secs} s: websocket ${sent.ws} buste${sent.wsFail ? ` (${sent.wsFail} non prese)` : ''}, HTTP ${sent.http} buste in ${sent.httpReq} richieste${sent.httpFail ? ` (${sent.httpFail} non riuscite)` : ''}; dall'avvio websocket ${total.ws}, HTTP ${total.http}`);
    sent.ws = 0; sent.wsFail = 0; sent.http = 0; sent.httpReq = 0; sent.httpFail = 0;
  };
  const count = (ws: number, wsFail: number, http: number, httpFail: number) => {
    if (!sent.ws && !sent.http && !countTimer) countFrom = Date.now();
    sent.ws += ws; sent.wsFail += wsFail; total.ws += ws;
    if (http) { sent.http += http; sent.httpReq += 1; sent.httpFail += httpFail; total.http += http; }
    if (!countTimer) countTimer = setTimeout(flushCount, 5_000);
  };
  const queue = new NetQueue({ postMany, rate: cfg.rate ?? (() => DEFAULT_NET_RATE), onPosted: cfg.onPosted });

  return {
    queue,
    start(topic, onEnvelope, onStatus, onSync) {
      stopped = false;
      const gen = ++generation;
      const live = () => !stopped && gen === generation;
      myTopic = topic;
      handlers = { env: onEnvelope, sync: onSync };
      book.clear();
      pairChannels.clear();
      onStatus('connecting');
      client = new RealtimeClient(`${base.replace(/^http/, 'ws')}/realtime/v1`, {
        params: { apikey: cfg.key },
        ...(cfg.webSocket ? { transport: cfg.webSocket as any } : {}),
      });
      channel = client.channel(topic, { config: { broadcast: { self: false, ack: false } } });
      channel.on('broadcast', { event: EVENT }, (message) => {
        if (!live()) return;
        try { onEnvelope(message?.payload); } catch { /* una busta rotta non ferma l'ascolto */ }
      });
      if (onSync) {
        channel.on('broadcast', { event: SYNC_EVENT }, (message) => {
          if (!live()) return;
          try { onSync(message?.payload); } catch { /* una busta rotta non ferma l'ascolto */ }
        });
      }
      channel.subscribe((status) => {
        if (!live()) return;
        onStatus(status === 'SUBSCRIBED' ? 'online' : 'offline');
      });
    },

    post(topic, envelope, kind = 'chat', lane, http) {
      return queue.push(lane ?? LANE.chat, { topic, event: kind === 'sync' ? SYNC_EVENT : EVENT, payload: envelope, ...(http && { http: true }) });
    },

    wake() {
      if (stopped || !client) return;
      try { if (!client.isConnected()) client.connect(); } catch { /* riprova da solo */ }
    },

    netChanged() {
      httpFails = 0;
      resetHttp('rete cambiata');
    },

    async echo(o) {
      const p = openProbe();
      if (!p) return null;
      if (probeIdle) { clearTimeout(probeIdle); probeIdle = null; }
      if (!(await p.ready)) { closeProbe(); return null; }
      const out: (number | null)[] = [];
      const pad = o.size ? padding(o.size) : undefined;
      for (let i = 0; i < o.count && probe === p && !stopped; i++) {
        const n = ++probeSeq;
        const rtt = await new Promise<number | null>((resolve) => {
          const t0 = mono();
          const timer = setTimeout(() => { p.wait.delete(n); resolve(null); }, o.timeoutMs ?? 4_000);
          p.wait.set(n, () => { clearTimeout(timer); p.wait.delete(n); resolve(Math.round((mono() - t0) * 10) / 10); });
          void p.ch.send({ type: 'broadcast', event: ECHO_EVENT, payload: { n, ...(pad && { pad }) } }).catch(() => undefined);
        });
        out.push(rtt);
        o.onEach?.(rtt);
      }
      if (probe === p) probeIdle = setTimeout(closeProbe, 8_000);
      return out;
    },

    stop() {
      stopped = true;
      closeProbe();
      if (countTimer) { clearTimeout(countTimer); flushCount(); }
      generation += 1;
      const c = client;
      client = null;
      channel = null;
      book.clear();
      pairChannels.clear();
      if (c) {
        try { void c.removeAllChannels().catch(() => {}); } catch { /* già chiuso */ }
        try { void c.disconnect().catch(() => {}); } catch { /* già chiuso */ }
      }
    },
  };
}
