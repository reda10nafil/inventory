// Moduli per categoria (MCAT, ticket 25). Funzioni pure: le usano Aggiungi, Modifica, Scheda, la scheda Modulo e (alla
// prossima unione) l'import CSV della fetta DATI. Forma dei dati (vincolo 3 di map-3): `byCategory` facoltativo nella
// chiave del layout, **non** nelle categorie; `version` resta 4.
// - Una categoria senza modulo usa quello della principale (`parentIdOf`, che regge cicli e genitori spariti), poi il
//   modulo «Tutte le categorie» (`fields`). Senza `byCategory` tutto è come prima: `formFor` dà `layout.fields`.
// - Le voci di categorie cancellate si ignorano (non si cancellano).
// - Obbligatori: dove la voce del modulo ha `required`, vale quello; dove manca, vale l'obbligatorio del campo. Un campo
//   obbligatorio del registro che il modulo della categoria non mostra non blocca il salvataggio.
import type { LayoutConfig, LayoutField } from '../constants/layout';
import type { CustomField } from '../types';
import { parentIdOf, type CategoryNode } from './categories';
import { isEmptyValue } from './formValidation';

type FormLayout = Pick<LayoutConfig, 'fields' | 'byCategory'>;

/**
 * Da dove viene il modulo di una categoria: l'id della categoria che ha il modulo (lei o una principale), oppure
 * `null` = «Tutte le categorie».
 */
export function formOwner(categoryId: string | undefined, libraries: readonly CategoryNode[], layout: FormLayout): string | null {
  const by = layout.byCategory;
  if (!categoryId || !by) return null;
  const known = new Set(libraries.map((c) => c.id));
  const seen = new Set<string>();
  for (let at: string | undefined = categoryId; at && !seen.has(at); at = parentIdOf(libraries, at)) {
    seen.add(at);
    if (known.has(at) && Array.isArray(by[at])) return at;
  }
  return null;
}

/** Il modulo di una categoria, con l'eredità dalla principale; senza categoria o senza `byCategory`, `layout.fields`. */
export function formFor(categoryId: string | undefined, libraries: readonly CategoryNode[], layout: FormLayout): LayoutField[] {
  const owner = formOwner(categoryId, libraries, layout);
  return owner ? (layout.byCategory as Record<string, LayoutField[]>)[owner] : layout.fields;
}

/** È obbligatorio in questo modulo? `required` della voce se c'è, altrimenti quello del campo. */
export function isRequiredIn(item: Pick<LayoutField, 'required'>, field: Pick<CustomField, 'required'>): boolean {
  return typeof item.required === 'boolean' ? item.required : !!field.required;
}

/**
 * Campi personalizzati obbligatori e vuoti del modulo (sostituisce `missingRequiredFields` per i moduli per categoria;
 * senza `required` nelle voci dà lo stesso risultato). Contano solo le voci personalizzate visibili del modulo.
 */
export function missingInForm(form: readonly LayoutField[], customFields: readonly CustomField[], values: Record<string, unknown>): CustomField[] {
  return form
    .filter((lf) => lf.type === 'custom' && lf.visible)
    .map((lf) => ({ lf, cf: customFields.find((cf) => cf.id === lf.id && !cf.deletedAt) }))
    .filter((x): x is { lf: LayoutField; cf: CustomField } => !!x.cf && isRequiredIn(x.lf, x.cf) && isEmptyValue(values[x.cf.id]))
    .map((x) => x.cf);
}

/**
 * Cambio di categoria in Aggiungi: i campi con un valore scritto che il modulo nuovo non mostra (si perderebbero). Se
 * l'elenco non è vuoto si chiede prima («Cambiare categoria?»); i valori dei campi che restano si tengono.
 */
export function lostOnChange(from: readonly LayoutField[], to: readonly LayoutField[], values: Record<string, unknown>): string[] {
  const shown = new Set(to.filter((f) => f.visible).map((f) => f.id));
  return from.filter((f) => f.type === 'custom' && f.visible && !shown.has(f.id) && !isEmptyValue(values[f.id])).map((f) => f.id);
}

/** Modulo con le voci di un modello: le voci date (in quell'ordine, visibili, con `required` del modello) dopo le voci Base. */
export function formFromTemplate(base: readonly LayoutField[], items: readonly { id: string; type: 'base' | 'custom'; required?: boolean }[]): LayoutField[] {
  const keep = base.filter((f) => f.type !== 'custom');
  const present = new Set(keep.map((f) => f.id));
  const added = items.filter((it) => !present.has(it.id) && (present.add(it.id), true)).map((it): LayoutField => ({
    id: it.id, type: it.type, size: 'medium', visible: true, ...(it.required !== undefined && { required: it.required }),
  }));
  // Le voci Base del modello già presenti diventano visibili
  const baseShown = new Set(items.filter((it) => it.type === 'base').map((it) => it.id));
  return [...keep.map((f) => (baseShown.has(f.id) ? { ...f, visible: true } : f)), ...added];
}

/** Toglie il modulo di una categoria («Come <principale>»): la categoria torna a ereditare. */
export function withoutCategoryForm<T extends FormLayout>(layout: T, categoryId: string): T {
  if (!layout.byCategory || !(categoryId in layout.byCategory)) return layout;
  const { [categoryId]: _gone, ...rest } = layout.byCategory;
  return { ...layout, byCategory: rest };
}

/** Dà a una categoria il suo modulo («Personalizza», «Parti da un modello»). */
export function withCategoryForm<T extends FormLayout>(layout: T, categoryId: string, fields: LayoutField[]): T {
  return { ...layout, byCategory: { ...(layout.byCategory ?? {}), [categoryId]: fields } };
}
