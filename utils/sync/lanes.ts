// Rete del team (NET1, D5 della mappa 5): coda a corsie di un collegamento. Si scrive una cornice per volta, sempre la
// prima della corsia più alta (0 chat e controllo, 1 modifiche piccole, 2 Cronologia, 3 foto e invii grossi). Un
// messaggio della chat aspetta al massimo la cornice che sta già partendo, mai la fila delle foto. Funzioni pure.
import type { Lane } from './wire';

/** Cornici in attesa oltre le quali una corsia lenta lascia perdere le più vecchie (il recupero le rimanda). */
export const LANE_CAP: Record<Lane, number> = { 0: 5_000, 1: 3_000, 2: 3_000, 3: 400 };

export class LaneQueue<T> {
  private readonly q: T[][] = [[], [], [], []];
  /** cornici buttate perché la corsia era piena */
  dropped = 0;

  push(lane: Lane, item: T): void {
    const list = this.q[lane] ?? this.q[3];
    list.push(item);
    const cap = LANE_CAP[lane] ?? LANE_CAP[3];
    if (list.length > cap) { list.splice(0, list.length - cap); this.dropped += 1; }
  }

  /** La prossima da scrivere: la prima della corsia più alta. */
  shift(): { lane: Lane; item: T } | undefined {
    for (let lane = 0 as Lane; lane <= 3; lane = (lane + 1) as Lane) {
      const list = this.q[lane];
      if (list.length) return { lane, item: list.shift()! };
    }
    return undefined;
  }

  size(lane?: Lane): number {
    return lane === undefined ? this.q.reduce((n, l) => n + l.length, 0) : this.q[lane].length;
  }

  clear(): void { for (const l of this.q) l.length = 0; }
}
