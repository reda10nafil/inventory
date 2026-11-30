// Modulo di Modifica (31/11, richiesta dell'utente): Modifica mostra il modulo con cui il prodotto è stato salvato,
// anche i campi lasciati vuoti, qualunque modello sia scelto adesso in Aggiungi. Aggiungi salva col prodotto la copia
// delle voci visibili e il modello (`snapshotForm`); per i prodotti di prima, che non l'hanno, `productFormFields`
// sceglie il modello con più campi del prodotto, poi «Pellicce» (il modulo di prima dei modelli), poi quello attuale.
// In ogni caso le voci Base con un valore e la Posizione ci sono sempre: nessun dato sparisce da Modifica.
// Funzioni pure, senza React.
import type { Product, ProductForm } from '../types';
import { DEFAULT_LAYOUT, type LayoutField } from '../constants/layout';

/** Copia leggera di una voce: solo quello che serve a disegnarla (tutti i prodotti stanno in un valore solo). */
const lean = (f: LayoutField): LayoutField => ({
  id: f.id, type: f.type, size: f.size, visible: true,
  ...(f.label ? { label: f.label } : null),
  ...(f.icon ? { icon: f.icon } : null),
  ...(typeof f.required === 'boolean' ? { required: f.required } : null),
});

/** Modulo da salvare col prodotto in Aggiungi: le voci visibili, nell'ordine, e il modello scelto. */
export function snapshotForm(fields: readonly LayoutField[], model?: { id: string; name: string } | null): ProductForm {
  return {
    ...(model ? { modelId: model.id, modelName: model.name } : null),
    fields: fields.filter((f) => f.visible).map(lean),
  };
}

export interface FormCandidate {
  id: string;
  name: string;
  fields: readonly LayoutField[];
}

export type FormSource = 'saved' | 'model' | 'pellicce' | 'current';

/** Voci Base del modulo di sempre (per rimettere quelle con un valore che il modulo scelto non ha). */
const BASE_ITEMS = DEFAULT_LAYOUT.fields.filter((f) => f.type === 'base');

/**
 * Voci da cui parte Modifica (poi `editLayout` aggiunge i campi personalizzati del prodotto che non ci sono).
 * - `saved`: il modulo salvato col prodotto;
 * - `model`: prodotto di prima, il modello (dell'utente o di settore) con più campi personalizzati del prodotto;
 * - `pellicce`: prodotto di prima senza campi di un modello, il modello «Pellicce» (il modulo di prima dei modelli);
 * - `current`: il modulo attivo adesso.
 * `hasBaseValue` dice quali voci Base hanno un valore: se il modulo non le ha vanno in fondo, a riga intera.
 */
export function productFormFields(
  product: Pick<Product, 'form' | 'customData'>,
  opts: { current: readonly LayoutField[]; models: readonly FormCandidate[]; hasBaseValue: (id: string) => boolean },
): { fields: LayoutField[]; source: FormSource; modelName?: string } {
  const pick = (): { fields: readonly LayoutField[]; source: FormSource; modelName?: string } => {
    const saved = product.form?.fields;
    if (Array.isArray(saved) && saved.length) return { fields: saved, source: 'saved', modelName: product.form?.modelName };
    const ids = new Set((product.customData || []).map((d) => d.fieldSnapshot?.id).filter((id): id is string => !!id));
    let best: FormCandidate | null = null;
    let bestScore = 0;
    for (const m of opts.models) {
      const score = m.fields.filter((f) => f.type === 'custom' && f.visible && ids.has(f.id)).length;
      if (score > bestScore) { best = m; bestScore = score; }
    }
    if (best) return { fields: best.fields, source: 'model', modelName: best.name };
    const pellicce = opts.models.find((m) => m.id === 'pellicce');
    if (pellicce) return { fields: pellicce.fields, source: 'pellicce', modelName: pellicce.name };
    return { fields: opts.current, source: 'current' };
  };
  const chosen = pick();
  const fields = chosen.fields.map((f) => ({ ...f }));
  const present = new Set(fields.map((f) => f.id));
  // La Posizione serve per salvare; le altre voci Base solo se il prodotto ha un valore
  const missing = BASE_ITEMS.filter((b) => !present.has(b.id) && (b.id === 'location' || opts.hasBaseValue(b.id)))
    .map((b): LayoutField => ({ id: b.id, type: 'base', size: 'full', visible: true }));
  return { fields: [...fields, ...missing], source: chosen.source, ...(chosen.modelName ? { modelName: chosen.modelName } : null) };
}
