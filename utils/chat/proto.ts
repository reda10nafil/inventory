// Versione del protocollo della rete del team (4/12/2026, settima prova). In magazzino un telefono può restare indietro
// di una versione dell'app per ore: i due telefoni si dicono il loro numero e usano la forma comune più alta, così
// nessuno riceve cose che non sa leggere e niente va ritrasmesso per una differenza di versione.
//
// Livelli (sul Wi-Fi il numero sta nel saluto `hi`, campo `p`; nel «ci sono» della chat, campo `pv`):
//   0  app fino al 3/12: niente `b`, niente `p`. Solo righe JSON.
//   1  app del 4/12 mattina (`rete7`): `b:1` senza `p`. Buste della rete del team in cornici binarie.
//   2  da questa versione: `p:2` (e ancora `b:1`, per le app di livello 1). Stesse forme del livello 1.
// Un numero più alto del mio (un'app più nuova) vale come il mio: si parla alla forma comune. Un numero rotto vale
// come assente: una differenza di versione non deve mai far rifiutare un saluto.
// Le app di prima ignorano i campi che non conoscono (`parseFrame` e `parsePayload` copiano solo i loro).

/** il livello di questa app */
export const NET_PROTO = 2;
const PROTO_MAX = 9_999;

/** Il numero dichiarato dall'altro, se è un numero buono; altrimenti undefined (come se non l'avesse detto). */
export function cleanProto(x: unknown): number | undefined {
  return typeof x === 'number' && Number.isInteger(x) && x >= 1 && x <= PROTO_MAX ? x : undefined;
}

/** Il livello di chi ha mandato un saluto `hi` (campi `p` e `b` come arrivati). */
export function hiProto(hi: { p?: unknown; b?: unknown }): number {
  return cleanProto(hi.p) ?? (hi.b === 1 ? 1 : 0);
}

/** Il livello a cui si parlano due telefoni: il più basso dei due. */
export function commonProto(mine: number, theirs: number): number {
  return Math.max(0, Math.min(mine, theirs));
}

/** Che cosa si può mandare a quel livello. */
export function protoForms(level: number): { bin: boolean } {
  return { bin: level >= 1 };
}

/** Il collega ha un'app più vecchia della mia? (`pv`: l'ultimo livello che ha detto; undefined = non si è ancora sentito) */
export function isOlderApp(pv: number | undefined, mine = NET_PROTO): boolean {
  return pv !== undefined && pv < mine;
}

/** La frase per il titolare nella schermata del team; '' se il collega ha la mia versione, una più nuova, o non si sa. */
export function olderAppNote(name: string, pv: number | undefined, mine = NET_PROTO): string {
  if (!isOlderApp(pv, mine)) return '';
  // livello 0: solo righe JSON, più lente delle cornici binarie
  return protoForms(pv!).bin === protoForms(mine).bin
    ? `${name} ha una versione precedente dell'app: funziona, ma conviene aggiornarla.`
    : `${name} ha una versione precedente dell'app: funziona, ma più lenta.`;
}

/** Dal livello 1 l'app sa rispondere alla misura «quanto costa una busta sul telefono» della prova di velocità. */
export const answersBench = (pv: number | undefined): boolean => pv === undefined || pv >= 1;

/**
 * Perché un collega non ha risposto alla prova di velocità, in parole (4/12, richiesta dell'utente: prima c'era una
 * frase sola per tre cause diverse). `what`: la misura sul suo telefono, o una strada.
 */
export function noAnswerNote(name: string, what: 'bench' | 'lan' | 'net', pv: number | undefined, tries = 3): string {
  if (what === 'bench') {
    return pv === 0
      ? `${name} ha una versione precedente dell'app, che non sa fare questa misura. Il resto funziona.`
      : `Il telefono di ${name} non ha risposto: è fuori rete o l'app è chiusa.`;
  }
  const older = isOlderApp(pv) ? ` (${name} ha una versione precedente dell'app: questo di solito non c'entra)` : '';
  return what === 'lan'
    ? `${name} non ha risposto sul Wi-Fi a ${tries} pacchetti di fila: il suo telefono non è su questa rete o l'app è chiusa${older}.`
    : `${name} non ha risposto su internet a ${tries} pacchetti di fila: il suo telefono è senza connessione, l'app è chiusa o il suo «da remoto» è spento${older}.`;
}
