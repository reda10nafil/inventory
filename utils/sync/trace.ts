// Rete del team: le frasi del registro attività (categoria `team`, 3/12) per i cambi che partono e che arrivano.
// Servono a rispondere a «quanto ci ha messo e da dove è passato» leggendo il registro di due dispositivi: lo stesso
// cambio ha lo stesso nome sui due (`telefono:numero`, i primi 6 caratteri della chiave pubblica e il suo contatore).
// Niente dati personali: solo quei nomi, i tipi di elenco e i tempi. Funzioni pure.
import { parseHlc } from './hlc';
import type { Op } from './replica';

/** Un dispositivo nel registro: i primi 6 caratteri della sua chiave pubblica (come nei messaggi `[rete]`). */
export const shortId = (peer: string): string => peer.slice(0, 6);

export const viaText = (route: 'lan' | 'net' | null): string => (route === 'lan' ? 'Wi-Fi' : route === 'net' ? 'internet' : 'nessuna strada');

/** Un tempo corto in parole: «143 ms», «12,4 s», «3 min». */
export function msText(ms: number): string {
  const v = Math.max(0, ms);
  if (v < 10_000) return `${Math.round(v)} ms`;
  if (v < 120_000) return `${(v / 1000).toFixed(1).replace('.', ',')} s`;
  return `${Math.round(v / 60_000)} min`;
}

/** «2 cambi (products 1, timeline 1) [AbC123:41-42]»: quanti, di che tipo, e i loro nomi per autore. */
export function opsText(ops: readonly Op[]): string {
  const colls = new Map<string, number>();
  const ids = new Map<string, { min: number; max: number }>();
  for (const op of ops) {
    colls.set(op.c, (colls.get(op.c) ?? 0) + 1);
    const node = shortId(parseHlc(op.h)?.node ?? '?');
    const r = ids.get(node);
    if (!r) ids.set(node, { min: op.s, max: op.s });
    else { r.min = Math.min(r.min, op.s); r.max = Math.max(r.max, op.s); }
  }
  const kinds = [...colls].map(([c, n]) => `${c} ${n}`).join(', ');
  const names = [...ids].map(([node, r]) => `${node}:${r.min === r.max ? r.min : `${r.min}-${r.max}`}`).join(' ');
  return `${ops.length} ${ops.length === 1 ? 'cambio' : 'cambi'} (${kinds}) [${names}]`;
}

/** Le righe che c'erano prima dell'unione hanno un'ora finta (vicina a zero): non contano per il ritardo. */
const REAL_MS = 1_000_000_000_000;

/**
 * Ritardo rispetto all'ora del cambio (l'ora è dell'orologio di chi l'ha fatto: se i due orologi non sono allineati
 * il numero porta quella differenza). Con più cambi: dal più nuovo al più vecchio.
 */
export function lagText(ops: readonly Op[], now: number): string {
  let newest = 0;
  let oldest = Infinity;
  for (const op of ops) {
    const ms = parseHlc(op.h)?.ms ?? 0;
    if (ms < REAL_MS) continue;
    newest = Math.max(newest, ms);
    oldest = Math.min(oldest, ms);
  }
  if (!newest) return 'ritardo non misurabile (righe di prima dell\'unione)';
  const a = now - newest;
  const b = now - oldest;
  const sign = a < 0 ? ' (orologio dell\'altro avanti)' : '';
  return b - a > 1_000 ? `ritardo ${msText(a)} (il più vecchio ${msText(b)})${sign}` : `ritardo ${msText(a)}${sign}`;
}
