// Registro attività (3/12, richiesta dell'utente), parte senza React Native: chiunque può scrivere una riga con
// `logEvent('categoria', 'testo')`, anche i moduli di sola logica (`feedback.ts`) e i test. Dove finisce la riga lo
// decide `utils/activityLog.ts` all'avvio (sul telefono: logcat `SyncroLog` e file del registro). Prima di allora,
// e nei test, le righe non vanno da nessuna parte.
// Regola: niente dati personali. Codici e nomi dell'inventario sì; testi della chat, PIN, chiavi e token mai.

export type LogSink = (category: string, message: string, atMs: number) => void;

let sink: LogSink | null = null;

export function setLogSink(next: LogSink | null): void {
  sink = next;
}

/** Una riga del registro. `category` è una parola fissa (tocco, pagina, link, stato, rete, toast, errore, nfc…). */
export function logEvent(category: string, message: string): void {
  if (!sink) return;
  try { sink(category, message, Date.now()); } catch { /* il registro non deve mai far cadere l'app */ }
}

/** Taglia un valore per il registro: stringhe corte, oggetti in JSON breve. */
export function brief(value: unknown, max = 160): string {
  let text: string;
  if (typeof value === 'string') text = value;
  else {
    try { text = JSON.stringify(value) ?? String(value); } catch { text = String(value); }
  }
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

/** Un indirizzo di rete senza parametri né frammento (lì possono stare chiavi o token): `GET host/percorso`. */
export function safeUrl(url: string): string {
  const cut = url.split(/[?#]/)[0];
  return cut.replace(/^https?:\/\//, '');
}
