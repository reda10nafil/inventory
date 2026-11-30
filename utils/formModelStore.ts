// Modelli del modulo nel Layout Builder (richiesta dell'utente del 30/11): un modello è un **modulo intero** (campi,
// ordine, sezioni, grandezze), non un elenco di campi da aggiungere in fondo. Se ne sceglie uno (diventa il modulo di
// Aggiungi), se ne crea uno nuovo (vuoto, copia di quello attivo o da un modello di settore) e lo si cambia nel Layout
// Builder: «Salva» scrive nel modello attivo. Funzioni pure; la memoria è `hooks/useFormModels.ts`.
import type { LayoutField } from '../constants/layout';

export interface FormModel {
  id: string;
  name: string;
  icon?: string;
  /** Modello di settore da cui è nato (pellicce, borse, store-abbigliamento…): sceglierlo di nuovo riapre questo. */
  from?: string;
  fields: LayoutField[];
}

export interface ModelStore {
  active: string;
  models: FormModel[];
  /** Modelli di settore tolti dall'elenco (31/11: anche quelli si eliminano) */
  hiddenSectors?: string[];
  /** Nomi dati dall'utente ai modelli di settore non ancora usati */
  sectorNames?: Record<string, string>;
}

export const MODEL_STORE_KEY = 'syncro_form_models';

const clone = (fields: readonly LayoutField[]) => fields.map((f) => ({ ...f }));

/** Primo avvio: il modulo salvato diventa il modello «Pellicce»; se in Aggiungi era scelto Borse, c'è anche Borse ed è attivo. */
export function initStore(saved: readonly LayoutField[], borse?: readonly LayoutField[] | null): ModelStore {
  const models: FormModel[] = [{ id: 'pellicce', name: 'Pellicce', icon: 'checkroom', from: 'pellicce', fields: clone(saved) }];
  if (borse && borse.length) models.push({ id: 'borse', name: 'Borse', icon: 'shopping-bag', from: 'borse', fields: clone(borse) });
  return { active: borse && borse.length ? 'borse' : 'pellicce', models };
}

/** Magazzino letto dalla memoria, o null se manca o è rotto. */
export function readModelStore(raw: unknown): ModelStore | null {
  if (!raw || typeof raw !== 'object') return null;
  const s = raw as Partial<ModelStore>;
  if (!Array.isArray(s.models)) return null;
  const models = s.models.filter((m): m is FormModel => !!m && typeof m.id === 'string' && typeof m.name === 'string' && Array.isArray(m.fields));
  if (!models.length) return null;
  const active = models.some((m) => m.id === s.active) ? (s.active as string) : models[0].id;
  return {
    active, models,
    hiddenSectors: Array.isArray(s.hiddenSectors) ? s.hiddenSectors.filter((x) => typeof x === 'string') : [],
    sectorNames: s.sectorNames && typeof s.sectorNames === 'object' ? s.sectorNames : {},
  };
}

export const activeModel = (store: ModelStore): FormModel => store.models.find((m) => m.id === store.active) ?? store.models[0];

/** «Salva» del Layout Builder: il modulo salvato va nel modello attivo. */
export const withActiveFields = (store: ModelStore, fields: readonly LayoutField[]): ModelStore => ({
  ...store,
  models: store.models.map((m) => (m.id === store.active ? { ...m, fields: clone(fields) } : m)),
});

/** Sceglie un modello: diventa quello attivo. Il modulo di prima resta salvato nel suo modello. */
export function chooseModel(store: ModelStore, id: string, currentFields?: readonly LayoutField[]): ModelStore {
  if (!store.models.some((m) => m.id === id)) return store;
  const kept = currentFields ? withActiveFields(store, currentFields) : store;
  return { ...kept, active: id };
}

/** Nome libero per un modello nuovo («Borse», «Borse 2»…). */
export function freeName(store: ModelStore, name: string): string {
  const base = name.trim() || 'Nuovo modello';
  const taken = new Set(store.models.map((m) => m.name.toLocaleLowerCase()));
  if (!taken.has(base.toLocaleLowerCase())) return base;
  for (let i = 2; ; i += 1) if (!taken.has(`${base} ${i}`.toLocaleLowerCase())) return `${base} ${i}`;
}

/** Aggiunge un modello (attivo subito) e tiene il modulo di prima nel suo modello. */
export function addModel(store: ModelStore, model: Omit<FormModel, 'id'> & { id?: string }, currentFields?: readonly LayoutField[]): ModelStore {
  const kept = currentFields ? withActiveFields(store, currentFields) : store;
  const id = model.id && !kept.models.some((m) => m.id === model.id) ? model.id : `model_${Date.now()}`;
  return { ...kept, active: id, models: [...kept.models, { ...model, id, name: freeName(kept, model.name), fields: clone(model.fields) }] };
}

export const renameModel = (store: ModelStore, id: string, name: string): ModelStore => ({
  ...store,
  models: store.models.map((m) => (m.id === id && name.trim() ? { ...m, name: name.trim() } : m)),
});

/** Elimina un modello (anche quello attivo: diventa attivo il primo degli altri). L'ultimo rimasto non si elimina. */
export function removeModel(store: ModelStore, id: string): ModelStore {
  if (store.models.length < 2 || !store.models.some((m) => m.id === id)) return store;
  const models = store.models.filter((m) => m.id !== id);
  return { ...store, models, active: store.active === id ? models[0].id : store.active };
}

/** Modello di settore ancora da usare: rinominato o tolto dall'elenco. */
export const renameSector = (store: ModelStore, sectorId: string, name: string): ModelStore =>
  name.trim() ? { ...store, sectorNames: { ...(store.sectorNames ?? {}), [sectorId]: name.trim() } } : store;
export const hideSector = (store: ModelStore, sectorId: string): ModelStore =>
  ({ ...store, hiddenSectors: [...new Set([...(store.hiddenSectors ?? []), sectorId])] });

/** Modello vuoto (31/11, richiesta dell'utente): solo Posizione, che serve per salvare un prodotto. Il resto lo aggiunge lui. */
export const EMPTY_MODEL_FIELDS: LayoutField[] = [{ id: 'location', type: 'base', size: 'full', visible: true }];
