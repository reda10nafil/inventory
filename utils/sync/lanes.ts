// Rete del team: le corsie di un collegamento (D5 della mappa 5, riviste il 2/12 nella mappa 6). Ogni cosa che parte
// ha una corsia; si scrive una cornice per volta, di solito la prima della corsia più alta. Funzioni pure.
//
// Ordine (deciso il 2/12, pensando anche a chiamate, audio, video e documenti che arriveranno nella chat):
//   0 controllo   segnali piccolissimi: «cosa hai?» (vettori), fine di un recupero, misure di andata e ritorno
//   1 tempo reale riservata a voce e video delle chiamate: passa subito, ma un pezzo in ritardo si butta
//   2 schede      le modifiche appena fatte: schede prodotto, automazioni, impostazioni, Cronologia, richieste di foto
//   3 chat        i messaggi (e quelli girati da un ponte)
//   4 recupero    le modifiche vecchie mandate a chi era via, le anteprime delle foto, i documenti
//   5 foto        le foto intere e gli invii grossi: aspettano tutto il resto
// Perché nessuno resti fermo per sempre sotto un carico continuo, una cornice che aspetta da troppo passa davanti alle
// corsie 2-5 (mai a controllo e tempo reale): la chat dopo 300 ms, il recupero dopo 2 s. Le foto aspettano.

export type Lane = 0 | 1 | 2 | 3 | 4 | 5;
export const LANES: readonly Lane[] = [0, 1, 2, 3, 4, 5];
export const LANE = { control: 0, live: 1, data: 2, chat: 3, bulk: 4, media: 5 } as const satisfies Record<string, Lane>;
export const LANE_NAMES: Record<Lane, string> = { 0: 'Controllo', 1: 'Chiamate', 2: 'Schede e Cronologia', 3: 'Chat', 4: 'Recupero e anteprime', 5: 'Foto' };
export const isLane = (l: unknown): l is Lane => l === 0 || l === 1 || l === 2 || l === 3 || l === 4 || l === 5;

/** Cornici in attesa oltre le quali una corsia lascia perdere le più vecchie (il recupero le rimanda). */
export const LANE_CAP: Record<Lane, number> = { 0: 5_000, 1: 200, 2: 3_000, 3: 5_000, 4: 3_000, 5: 400 };
/** Dopo quest'attesa (ms) la cornice passa davanti alle corsie 2-5. */
export const LANE_MAX_WAIT: Partial<Record<Lane, number>> = { 3: 300, 4: 2_000 };
/** Tempo reale: un pezzo più vecchio di così non serve più (voce e video vanno avanti). */
export const LIVE_STALE_MS = 400;

interface Item<T> { item: T; at: number }

export class LaneQueue<T> {
  private readonly q: Item<T>[][] = LANES.map(() => []);
  /** cornici buttate perché la corsia era piena (o, in tempo reale, in ritardo) */
  dropped = 0;

  constructor(private readonly now: () => number = Date.now) {}

  push(lane: Lane, item: T): void {
    const list = this.q[lane] ?? this.q[5];
    list.push({ item, at: this.now() });
    const cap = LANE_CAP[lane] ?? LANE_CAP[5];
    if (list.length > cap) { this.dropped += list.length - cap; list.splice(0, list.length - cap); }
  }

  /** Rimette davanti nella sua corsia una cornice appena presa (non è partita), con la sua attesa. */
  unshift(lane: Lane, item: T, waited = 0): void {
    (this.q[lane] ?? this.q[5]).unshift({ item, at: this.now() - waited });
  }

  /** La prossima da scrivere, con quanto ha aspettato. */
  shift(): { lane: Lane; item: T; waited: number } | undefined {
    const now = this.now();
    const live = this.q[1];
    while (live.length && now - live[0].at > LIVE_STALE_MS) { live.shift(); this.dropped += 1; }
    let pick: Lane | undefined;
    if (this.q[0].length) pick = 0;
    else if (live.length) pick = 1;
    else {
      // una corsia che aspetta da troppo passa davanti (la più alta tra quelle in ritardo)
      for (const lane of [3, 4] as Lane[]) {
        const max = LANE_MAX_WAIT[lane];
        const head = this.q[lane][0];
        if (max !== undefined && head && now - head.at >= max) { pick = lane; break; }
      }
      if (pick === undefined) pick = LANES.find((l) => this.q[l].length > 0);
    }
    if (pick === undefined) return undefined;
    const it = this.q[pick].shift()!;
    return { lane: pick, item: it.item, waited: now - it.at };
  }

  size(lane?: Lane): number {
    return lane === undefined ? this.q.reduce((n, l) => n + l.length, 0) : this.q[lane].length;
  }

  /** Quante cornici per corsia (per la schermata della rete). */
  sizes(): number[] { return this.q.map((l) => l.length); }

  /** Da quanto aspetta la più vecchia (ms, 0 se vuota). */
  oldest(): number {
    const now = this.now();
    return this.q.reduce((m, l) => (l.length ? Math.max(m, now - l[0].at) : m), 0);
  }

  clear(): void { for (const l of this.q) l.length = 0; }
}
