// Trasporto della chat (ticket 37, CHAT2 — scelta del 2 dicembre 2026 dopo le prove di NET0): Supabase Realtime
// «broadcast» su canali pubblici, con la sola chiave pubblica già nell'app. Nessuna tabella, funzione o impostazione
// sul progetto remoto.
// - Ogni telefono ASCOLTA la sua casella (un canale col nome ricavato dalla sua chiave pubblica) su un websocket.
// - Per MANDARE si fa una richiesta HTTP alla casella dell'altro: risposta 202 = «presa dal trasporto».
// - Il trasporto NON conserva niente: se l'altro telefono non è in ascolto la busta si perde. Per questo il motore
//   (`utils/chat/engine.ts`) tiene la fila e riprova finché non arriva la conferma dell'altro telefono.
// - Passano solo buste chiuse (`Envelope`): chi trasporta non può leggerle.
// Sta dietro `ChatTransport`: quando arriveranno le strade comuni (NET1-3, ticket 36) si sostituisce questo file.
// Usa un client Realtime tutto suo, senza sessione: l'accesso con Google e il canale dell'inventario non lo toccano.
import { RealtimeClient, type RealtimeChannel } from '@supabase/supabase-js';
import type { Envelope } from '../../../utils/chat/types';
import { LANE, type Lane } from '../../../utils/sync/lanes';
import { NetQueue, type NetMessage } from '../../../utils/sync/netQueue';

export type TransportStatus = 'connecting' | 'online' | 'offline';

export interface ChatTransport {
  /** Comincia ad ascoltare la mia casella. `onSync`: le buste della rete del team (dati, NET1) sulla stessa casella. */
  start(topic: string, onEnvelope: (raw: unknown) => void, onStatus: (status: TransportStatus) => void, onSync?: (raw: unknown) => void): void;
  /** Consegna una busta alla casella di un altro telefono: true se il trasporto l'ha presa. `kind` 'sync': dati del team.
   *  `lane`: la corsia (mappa 6); la chat va nella sua. Le buste pronte insieme partono in una richiesta sola. */
  post(topic: string, envelope: Envelope, kind?: 'chat' | 'sync', lane?: Lane): Promise<boolean>;
  /** la coda verso internet (per la schermata della rete) */
  readonly queue: NetQueue;
  /** L'app torna in primo piano o torna la rete: ricollega se serve. */
  wake(): void;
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
}

/** Buste al secondo di un telefono se non si sa altro: metà dei 100 del piano Free (mappa 6). */
export const DEFAULT_NET_RATE = 50;

const EVENT = 'env';
/** buste della rete del team (dati): stessa casella, evento diverso, così la chat non le vede */
const SYNC_EVENT = 'sync';

export function createBroadcastTransport(cfg: BroadcastConfig): ChatTransport {
  const base = cfg.url.replace(/\/+$/, '');
  const doFetch = cfg.fetch ?? fetch;
  const timeoutMs = cfg.timeoutMs ?? 10_000;
  let client: RealtimeClient | null = null;
  let channel: RealtimeChannel | null = null;
  let stopped = false;
  // ogni avvio ha il suo numero: le risposte tardive di un collegamento già chiuso non contano più
  let generation = 0;

  const postMany = async (messages: NetMessage[]): Promise<boolean> => {
    const abort = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = setTimeout(() => abort?.abort(), timeoutMs);
    try {
      const res = await doFetch(`${base}/realtime/v1/api/broadcast`, {
        method: 'POST',
        headers: { apikey: cfg.key, Authorization: `Bearer ${cfg.key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages }),
        ...(abort && { signal: abort.signal }),
      });
      return res.status >= 200 && res.status < 300;
    } catch {
      return false;
    } finally {
      clearTimeout(timer);
    }
  };
  const queue = new NetQueue({ postMany, rate: cfg.rate ?? (() => DEFAULT_NET_RATE), onPosted: cfg.onPosted });

  return {
    queue,
    start(topic, onEnvelope, onStatus, onSync) {
      stopped = false;
      const gen = ++generation;
      const live = () => !stopped && gen === generation;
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

    post(topic, envelope, kind = 'chat', lane) {
      return queue.push(lane ?? LANE.chat, { topic, event: kind === 'sync' ? SYNC_EVENT : EVENT, payload: envelope });
    },

    wake() {
      if (stopped || !client) return;
      try { if (!client.isConnected()) client.connect(); } catch { /* riprova da solo */ }
    },

    stop() {
      stopped = true;
      generation += 1;
      const c = client;
      client = null;
      channel = null;
      if (c) {
        try { void c.removeAllChannels().catch(() => {}); } catch { /* già chiuso */ }
        try { void c.disconnect().catch(() => {}); } catch { /* già chiuso */ }
      }
    },
  };
}
