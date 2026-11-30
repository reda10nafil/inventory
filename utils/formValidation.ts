import type { CustomField } from '../types';
import type { LayoutField } from '../constants/layout';

// D24: «Obbligatorio» sui campi personalizzati controllato davvero al salvataggio di Aggiungi.
// Contano solo i campi che il modulo mostra (nel layout e visibili): un campo obbligatorio che l'utente non vede non
// può bloccare il salvataggio. Un numero vale anche se è 0; testo vuoto, elenco vuoto o nessun valore no.
export function isEmptyValue(value: unknown): boolean {
  if (value === undefined || value === null) return true;
  if (typeof value === 'string') return value.trim() === '';
  if (Array.isArray(value)) return value.length === 0;
  if (typeof value === 'number') return Number.isNaN(value);
  return false;
}

/**
 * 31/11: «Obbligatorio» si sceglie anche nel Layout Builder (`required` della voce): se c'è vale quello, altrimenti
 * quello del campo. Con `baseValues` (Aggiungi) contano anche le voci Base segnate obbligatorie.
 */
export function missingRequiredFields(
  layoutFields: Pick<LayoutField, 'id' | 'type' | 'visible' | 'required'>[],
  customFields: CustomField[],
  values: Record<string, unknown>,
  baseValues?: Record<string, unknown>,
): CustomField[] {
  const out: CustomField[] = [];
  for (const lf of layoutFields) {
    if (!lf.visible || lf.type === 'section') continue;
    const cf = customFields.find((c) => c.id === lf.id && !c.deletedAt);
    if (!cf) continue;
    const required = typeof lf.required === 'boolean' ? lf.required : cf.required;
    if (lf.type === 'custom') { if (required && isEmptyValue(values[cf.id])) out.push(cf); continue; }
    // Base: solo quelle segnate nel Layout Builder (gli obbligatori di sempre, come Posizione, li controlla Aggiungi)
    if (baseValues && lf.required === true && isEmptyValue(baseValues[lf.id])) out.push(cf);
  }
  return out;
}
