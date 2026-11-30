// Campi dei modelli (Layout builder › MODELLI, Modelli di settore) e dei campi nuovi da mettere nel layout.
// D12: il modello salvava un solo campo e non lo metteva nel layout; P11: un campo nuovo non compariva in Aggiungi.
import type { CustomField } from '../types';
import type { FieldSize, LayoutField } from '../constants/layout';

const key = (name: string) => name.trim().toLocaleLowerCase();

/** Per ogni campo del modello: il campo attivo con lo stesso nome se c'è già, altrimenti da creare. */
export function matchTemplateFields<T extends { name: string }>(
  templateFields: readonly T[],
  existing: readonly Pick<CustomField, 'id' | 'name' | 'deletedAt'>[],
): { field: T; existingId?: string }[] {
  const byName = new Map(existing.filter((f) => !f.deletedAt).map((f) => [key(f.name), f.id]));
  const seen = new Set<string>();
  return templateFields
    .filter((f) => (seen.has(key(f.name)) ? false : (seen.add(key(f.name)), true)))
    .map((field) => ({ field, existingId: byName.get(key(field.name)) }));
}

/**
 * Aggiunge in fondo al layout i campi che non ci sono già, visibili e della misura data. `baseIds`: i campi di sistema
 * (un modello che abbina per nome «Altezza» o «Peso» a un campo Base lo mette come Base, non come personalizzato:
 * altrimenti Aggiungi lo salverebbe nei dati personalizzati e non nel campo del prodotto).
 */
export function appendLayoutFields(current: readonly LayoutField[], ids: readonly string[], size: FieldSize = 'medium', baseIds: readonly string[] = []): LayoutField[] {
  const present = new Set(current.map((f) => f.id));
  const added = [...new Set(ids)].filter((id) => !present.has(id))
    .map((id) => ({ id, type: baseIds.includes(id) ? 'base' as const : 'custom' as const, size, visible: true }));
  return [...current, ...added];
}

/**
 * Campi Base nati dopo i layout già salvati (S2, ticket 14: «Altezza»): vanno subito dopo l'ultima delle misure che ci
 * sono (lunghezza, larghezza, peso). Un layout senza nessuna di quelle (misure tolte dall'utente) resta com'è.
 */
const LATE_BASE_FIELDS: { id: string; key?: string; move?: boolean; after: readonly string[]; size: FieldSize }[] = [
  { id: 'height', after: ['length', 'width', 'weight'], size: 'small' },
  // 31/11: lo Scaffale era dentro il Magazzino; ora è una voce sua, subito dopo
  // 31/11 (seconda volta, `shelf@2`): una versione di prima lo segnava proposto senza metterlo; ora va accanto a Posizione e
  // Categoria, visibile, anche se c'era già altrove o nascosto. Tolto dopo dall'utente, non torna.
  { id: 'shelf', key: 'shelf@2', move: true, after: ['location', 'folder'], size: 'medium' },
];
/** Id dei campi Base nati dopo: il layout li ricorda in `lateFields` una volta proposti. */
/** Chiave del gruppo Posizione · Categoria · Scaffale · Tipo di pelle (31/11) */
export const PLACE_GROUP_KEY = 'group@3';
/** 31/11 (richiesta dell'utente): il blocco Magazzino (quantità, unità) non era richiesto: esce dai moduli una volta e
 *  resta da aggiungere nel Layout Builder con «+ Campo». `stock` resta tra le chiavi perché non torni da solo. */
export const STOCK_OFF_KEY = 'stock-off@4';
/** Chiavi che sono un'azione fatta una volta (non un campo da proporre): restano anche cambiando modello. */
export const ONE_TIME_KEYS: readonly string[] = [PLACE_GROUP_KEY, STOCK_OFF_KEY];
export const LATE_BASE_FIELD_IDS: readonly string[] = [...LATE_BASE_FIELDS.map((f) => f.key ?? f.id), 'stock', ...ONE_TIME_KEYS];

/**
 * Layout letto con i campi Base nuovi, **solo in memoria**: chi lo chiama non lo riscrive e la `version` non cambia
 * (vincolo 1 di map-3, che sostituirebbe il modulo dell'utente). Stesso array se non manca niente.
 * `offered`: campi già proposti a questo layout (`lateFields` salvato): un campo che l'utente ha tolto non torna.
 * Il campo nuovo è visibile se lo è almeno una delle misure accanto (misure tutte nascoste: nascosto anche lui).
 */
const PART_OF: Record<FieldSize, number> = { small: 1 / 3, medium: 1 / 2, large: 2 / 3, full: 1 };

/** Quanto resta della riga dopo la voce `index` (voci visibili, a capo come Aggiungi; una sezione chiude la riga). */
function rowRest(fields: readonly LayoutField[], index: number): number {
  let used = 0;
  for (let i = 0; i <= index; i += 1) {
    const f = fields[i];
    if (!f.visible) continue;
    if (f.type === 'section') { used = 0; continue; }
    const part = PART_OF[f.size] ?? 1;
    if (used + part > 1 + 1e-6) used = 0;
    used += part;
    if (used >= 1 - 1e-6) used = 0;
  }
  return used === 0 ? 0 : 1 - used;
}
const sizeFor = (rest: number): FieldSize => (rest > 0.6 ? 'large' : rest > 0.4 ? 'medium' : rest > 0.2 ? 'small' : 'full');

/**
 * 31/11 (richiesta dell'utente): Posizione, Categoria, Scaffale e Tipo di pelle stanno insieme. In un modulo che ne ha
 * qualcuno ma non tutti (un modello nato vuoto), quelli che mancano vanno subito dopo gli altri, della grandezza che
 * completa la riga, così le voci sotto non cambiano posto. Una volta sola (chiave `group@3`).
 */
function withPlaceGroup(fields: LayoutField[]): LayoutField[] {
  const group = ['location', 'folder', 'shelf', 'furType'];
  if (!fields.some((f) => group.includes(f.id))) return fields;
  let out = fields;
  for (const id of group) {
    if (out.some((f) => f.id === id)) continue;
    let at = -1;
    out.forEach((f, i) => { if (group.includes(f.id)) at = i; });
    const rest = rowRest(out, at);
    out = [...out.slice(0, at + 1), { id, type: 'base', size: sizeFor(rest), visible: true }, ...out.slice(at + 1)];
  }
  return out;
}

export function withLateBaseFields(fields: LayoutField[], offered: readonly string[] = []): LayoutField[] {
  let out = fields;
  if (!offered.includes(STOCK_OFF_KEY) && out.some((f) => f.id === 'stock')) out = out.filter((f) => f.id !== 'stock');
  if (!offered.includes(PLACE_GROUP_KEY)) out = withPlaceGroup(out);
  for (const late of LATE_BASE_FIELDS) {
    if (offered.includes(late.key ?? late.id)) continue;
    if (out.some((f) => f.id === late.id)) {
      if (!late.move) continue;
      out = out.filter((f) => f.id !== late.id);
    }
    let at = -1;
    out.forEach((f, i) => { if (late.after.includes(f.id)) at = i; });
    if (at < 0) continue;
    const visible = late.move ? true : out.some((f) => late.after.includes(f.id) && f.visible);
    out = [...out.slice(0, at + 1), { id: late.id, type: 'base', size: late.size, visible }, ...out.slice(at + 1)];
  }
  return out;
}
