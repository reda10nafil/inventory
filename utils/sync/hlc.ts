// Rete del team (NET1, 2 dicembre 2026): orologio ibrido (HLC). Ogni modifica porta un'ora che si confronta come testo:
// millisecondi (9 cifre base 36) . contatore (4 cifre base 36) . telefono. Se due telefoni hanno l'orologio un po'
// diverso, l'ora di chi riceve non torna mai indietro rispetto a quello che ha già visto: una modifica fatta dopo averne
// ricevuta un'altra vince sempre su quella. A parità di ora decide il telefono (sempre lo stesso ordine ovunque).
// Funzioni pure: l'ora del telefono arriva da fuori.

/** Un'ora arrivata da un altro telefono più avanti di così non sposta il mio orologio (telefono con la data sbagliata). */
export const MAX_DRIFT_MS = 24 * 60 * 60 * 1000;

const MS_LEN = 9;
const C_LEN = 4;
const HLC = /^([0-9a-z]{9})\.([0-9a-z]{4})\.([A-Za-z0-9_-]{4,16})$/;

export const hlcText = (ms: number, c: number, node: string): string =>
  `${Math.max(0, Math.floor(ms)).toString(36).padStart(MS_LEN, '0')}.${c.toString(36).padStart(C_LEN, '0')}.${node}`;

export function parseHlc(h: unknown): { ms: number; c: number; node: string } | null {
  if (typeof h !== 'string') return null;
  const m = HLC.exec(h);
  if (!m) return null;
  return { ms: parseInt(m[1], 36), c: parseInt(m[2], 36), node: m[3] };
}

export const isHlc = (h: unknown): h is string => parseHlc(h) !== null;

/** Ora più piccola possibile di un telefono: le righe che c'erano prima dell'unione (D8 della mappa 5). */
export const baseHlc = (node: string, rank = 0): string => hlcText(rank, 0, node);

export class HlcClock {
  private ms = 0;
  private c = 0;
  constructor(readonly node: string, private readonly now: () => number, last?: string) {
    const p = parseHlc(last);
    if (p) { this.ms = p.ms; this.c = p.c; }
  }

  /** L'ora per una modifica fatta qui adesso. */
  tick(): string {
    const t = this.now();
    if (t > this.ms) { this.ms = t; this.c = 0; } else this.c += 1;
    return hlcText(this.ms, this.c, this.node);
  }

  /** Ho visto un'ora di un altro telefono: la mia prossima sarà dopo (se non è assurda). */
  see(h: string): void {
    const p = parseHlc(h);
    if (!p || p.ms > this.now() + MAX_DRIFT_MS) return;
    if (p.ms > this.ms) { this.ms = p.ms; this.c = p.c; } else if (p.ms === this.ms && p.c > this.c) this.c = p.c;
  }

  /** L'ultima ora data (per salvarla). */
  last(): string { return hlcText(this.ms, this.c, this.node); }
}
