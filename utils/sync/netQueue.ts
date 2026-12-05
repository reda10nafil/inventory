// Rete del team (mappa 6, C2 e S1): la coda delle buste che partono da internet (Supabase Realtime, broadcast).
// Prima ogni busta era una richiesta a parte, senza ordine e senza freno (sospetto 5 della mappa 6). Adesso:
// - stesse corsie del Wi-Fi (`./lanes.ts`): controllo, schede, chat, recupero; le foto da internet non passano di qui;
// - le buste pronte nello stesso momento partono in UNA richiesta (il servizio accetta più messaggi per richiesta);
// - un freno: al massimo `rate()` buste al secondo da questo telefono. Il piano Free di Supabase regge 100 messaggi al
//   secondo per tutto il progetto e, oltre, chiude i collegamenti: il freno divide il margine tra i telefoni che
//   usano internet. Quando il freno trattiene qualcosa la rete è «satura» e la schermata lo dice.
// Funzioni pure: l'ora, i timer e la richiesta arrivano da fuori.
import { LaneQueue, type Lane } from './lanes';

/** `http`: solo con la richiesta HTTP, mai sul websocket (prova di velocità «come prima», 3/12) */
export interface NetMessage { topic: string; event: string; payload: unknown; http?: boolean }

export interface NetQueueDeps {
  /** manda una richiesta con questi messaggi: true se il servizio li ha presi */
  postMany: (msgs: NetMessage[]) => Promise<boolean>;
  /** buste al secondo al massimo da questo telefono adesso */
  rate: () => number;
  now?: () => number;
  /** timer (per le prove si può dare il proprio) */
  later?: (fn: () => void, ms: number) => void;
  /** una richiesta è finita: quante buste, quanto è durata, quanto hanno aspettato in coda (la più vecchia) */
  onPosted?: (n: number, ms: number, waited: number, lanes: Lane[]) => void;
}

/** Messaggi al massimo in una richiesta, e byte (il piano Free accetta fino a 256 KB per messaggio). */
export const NET_BATCH = { msgs: 20, bytes: 200_000, inflight: 4 } as const;

interface Pending { msg: NetMessage; size: number; done: (ok: boolean) => void }

/**
 * «Adesso» senza timer dove si può (5/12 sera): in una scheda del browser in secondo piano i timer vanno al massimo una
 * volta al secondo, e dopo qualche minuto una volta al minuto; le risposte ai ping aspettavano lì e i telefoni
 * misuravano il computer a 12.000 ms. Un messaggio di `MessageChannel` non è rallentato e lascia comunque insieme le
 * buste messe in coda nello stesso giro. Sul telefono (Hermes, senza `MessageChannel`) resta `setTimeout`.
 */
const channel = typeof MessageChannel !== 'undefined' && typeof document !== 'undefined' ? new MessageChannel() : null;
const waiting: (() => void)[] = [];
if (channel) channel.port1.onmessage = () => { const fns = waiting.splice(0); fns.forEach((f) => f()); };
function soon(fn: () => void, ms: number): void {
  if (ms <= 0 && channel) { waiting.push(fn); channel.port2.postMessage(0); return; }
  setTimeout(fn, ms);
}

export class NetQueue {
  private readonly q: LaneQueue<Pending>;
  private readonly now: () => number;
  private readonly later: (fn: () => void, ms: number) => void;
  private tokens: number;
  private refillAt: number;
  private inflight = 0;
  private scheduled = false;
  /** buste trattenute dal freno almeno una volta (per «satura») e l'ultima volta che è successo */
  held = 0;
  heldAt = 0;
  sent = 0;
  requests = 0;
  failed = 0;

  constructor(private readonly d: NetQueueDeps) {
    this.now = d.now ?? Date.now;
    this.later = d.later ?? soon;
    this.q = new LaneQueue<Pending>(this.now);
    this.tokens = Math.max(1, d.rate());
    this.refillAt = this.now();
  }

  /** Mette in coda una busta nella sua corsia; la promessa dice se il servizio l'ha presa. */
  push(lane: Lane, msg: NetMessage): Promise<boolean> {
    return new Promise((resolve) => {
      let size = 0;
      try { size = JSON.stringify(msg.payload).length; } catch { resolve(false); return; }
      this.q.push(lane, { msg, size, done: resolve });
      this.schedule(0);
    });
  }

  sizes(): number[] { return this.q.sizes(); }
  oldest(): number { return this.q.oldest(); }
  get dropped(): number { return this.q.dropped; }

  /** Il freno sta trattenendo buste (adesso o negli ultimi 5 s). */
  saturated(): boolean { return this.q.size() > 0 && this.tokens < 1 || this.now() - this.heldAt < 5_000; }

  private refill(): void {
    const now = this.now();
    const rate = Math.max(1, this.d.rate());
    this.tokens = Math.min(rate, this.tokens + ((now - this.refillAt) / 1000) * rate);
    this.refillAt = now;
  }

  private schedule(ms: number): void {
    if (this.scheduled) return;
    this.scheduled = true;
    this.later(() => { this.scheduled = false; this.pump(); }, ms);
  }

  private pump(): void {
    while (this.inflight < NET_BATCH.inflight && this.q.size()) {
      this.refill();
      if (this.tokens < 1) {
        this.held += 1;
        this.heldAt = this.now();
        const rate = Math.max(1, this.d.rate());
        this.schedule(Math.ceil(((1 - this.tokens) / rate) * 1000));
        return;
      }
      const batch: Pending[] = [];
      const lanes: Lane[] = [];
      let bytes = 0;
      let waited = 0;
      while (batch.length < NET_BATCH.msgs && this.tokens >= 1 && this.q.size()) {
        const next = this.q.shift()!;
        if (batch.length && bytes + next.item.size > NET_BATCH.bytes) {
          // non ci sta: torna davanti nella sua corsia e parte con la prossima richiesta
          this.q.unshift(next.lane, next.item, next.waited);
          break;
        }
        batch.push(next.item);
        lanes.push(next.lane);
        bytes += next.item.size;
        waited = Math.max(waited, next.waited);
        this.tokens -= 1;
      }
      if (!batch.length) return;
      this.inflight += 1;
      this.requests += 1;
      const t0 = this.now();
      void this.d.postMany(batch.map((b) => b.msg)).then((ok) => ok, () => false).then((ok) => {
        this.inflight -= 1;
        if (ok) this.sent += batch.length; else this.failed += batch.length;
        try { this.d.onPosted?.(batch.length, this.now() - t0, waited, lanes); } catch { /* solo una misura */ }
        batch.forEach((b) => b.done(ok));
        if (this.q.size()) this.schedule(0);
      });
    }
  }
}
