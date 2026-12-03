// Rete del team su internet (3 dicembre 2026): mandare sul websocket già aperto invece di una richiesta HTTP per ogni
// invio (100-200 ms ciascuna). Supabase Realtime manda sul websocket solo a un canale in cui si è entrati, e chi è nel
// canale riceve tutto: entrare nella casella di un collega vorrebbe dire ricevere anche le buste degli altri per lui
// (con 15 telefoni ogni busta consegnata 15 volte, e il conto dei messaggi del piano Supabase con lei).
// Quindi un canale per ogni COPPIA di telefoni (`pairTopic`): ci sono solo quei due, ogni busta arriva una volta.
// Si usa solo quando l'altro è stato sentito sul canale della coppia da poco: se no la busta andrebbe persa (lui non è
// ancora entrato), e si resta sulla richiesta HTTP alla sua casella, come prima. Funzioni pure.
import { b64, utf8Bytes } from '../chat/crypto';
import nacl from 'tweetnacl';

/** Canale di una coppia di caselle: uguale dai due lati, chi non conosce le due caselle non lo indovina. */
export function pairTopic(a: string, b: string): string {
  const [x, y] = a < b ? [a, b] : [b, a];
  return `sfp1-${b64(nacl.hash(utf8Bytes(`syncroflow-coppia-v1:${x}|${y}`))).slice(0, 40)}`;
}

/** L'altro si considera nel canale della coppia se l'ho sentito lì da meno di così. */
export const PAIR_FRESH_MS = 90_000;
/** canali di coppia al massimo per telefono (Supabase: 100 canali per collegamento); oltre, HTTP come prima */
export const PAIR_MAX = 60;
/** un «ci sono» sul canale della coppia non più di uno ogni tanto */
export const PAIR_HELLO_MS = 5_000;

interface Pair { joined: boolean; heardAt: number; helloAt: number }

/** Chi è nei canali di coppia: quando entrare, quando dire «ci sono», quando mandare sul websocket. */
export class PairBook {
  private readonly pairs = new Map<string, Pair>();
  constructor(private readonly now: () => number = Date.now) {}

  /** Devo entrare nel canale con questa casella? (Non ci sono ancora e c'è posto.) */
  shouldJoin(inbox: string): boolean { return !this.pairs.has(inbox) && this.pairs.size < PAIR_MAX; }
  /** Entrata chiesta (il canale si sta aprendo). */
  joining(inbox: string): void { if (!this.pairs.has(inbox)) this.pairs.set(inbox, { joined: false, heardAt: 0, helloAt: -Infinity }); }
  /** Il canale è aperto o chiuso. */
  setJoined(inbox: string, joined: boolean): void { const p = this.pairs.get(inbox); if (p) p.joined = joined; }
  /** Qualcosa è arrivato dall'altro sul canale della coppia. */
  heard(inbox: string): void { const p = this.pairs.get(inbox); if (p) p.heardAt = this.now(); }
  /** Dico «ci sono» adesso? (canale aperto, non detto da poco) */
  hello(inbox: string): boolean {
    const p = this.pairs.get(inbox);
    if (!p?.joined || this.now() - p.helloAt < PAIR_HELLO_MS) return false;
    p.helloAt = this.now();
    return true;
  }
  /** Mando questa busta sul websocket? Solo se il canale è aperto e l'altro c'è. */
  live(inbox: string): boolean {
    const p = this.pairs.get(inbox);
    return !!p && p.joined && this.now() - p.heardAt < PAIR_FRESH_MS;
  }
  get size(): number { return this.pairs.size; }
  clear(): void { this.pairs.clear(); }
}
