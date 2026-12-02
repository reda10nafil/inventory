// Rete del team (NET1, mappa 5): come ogni elenco dell'app diventa una raccolta di righe e come le modifiche arrivate
// tornano nell'elenco. Funzioni pure.
// - `list`: un elenco di oggetti con `id` (prodotti, Cronologia, posizioni, campi…);
// - `set`: un elenco di testi (gli id dei prodotti eliminati per sempre): ogni testo è una riga `{id}`;
// - `doc`: un oggetto unico (layout, GS1): una riga sola, id `_`.
// Le modifiche arrivate cambiano solo i campi arrivati: un campo cambiato qui nello stesso istante non si perde.
import type { Patch, Row } from './replica';

export type Shape = 'list' | 'set' | 'doc';
export type Group = 'inventory' | 'settings';

export interface CollSpec {
  name: string;
  shape: Shape;
  /** `inventory`: con «Metti da parte i miei» si svuota e arriva quella del team; `settings`: si tiene, vince il team */
  group: Group;
  /** le righe nuove arrivate vanno in cima (prodotti, Cronologia) o in fondo */
  insert: 'start' | 'end';
}

export const SPECS: Record<string, CollSpec> = {
  products: { name: 'products', shape: 'list', group: 'inventory', insert: 'start' },
  timeline: { name: 'timeline', shape: 'list', group: 'inventory', insert: 'start' },
  libraries: { name: 'libraries', shape: 'list', group: 'inventory', insert: 'end' },
  deleted: { name: 'deleted', shape: 'set', group: 'inventory', insert: 'end' },
  locations: { name: 'locations', shape: 'list', group: 'settings', insert: 'end' },
  shelves: { name: 'shelves', shape: 'list', group: 'settings', insert: 'end' },
  fields: { name: 'fields', shape: 'list', group: 'settings', insert: 'end' },
  layout: { name: 'layout', shape: 'doc', group: 'settings', insert: 'end' },
  automations: { name: 'automations', shape: 'list', group: 'settings', insert: 'end' },
  contacts: { name: 'contacts', shape: 'list', group: 'settings', insert: 'end' },
  furtypes: { name: 'furtypes', shape: 'list', group: 'settings', insert: 'end' },
  gs1: { name: 'gs1', shape: 'doc', group: 'settings', insert: 'end' },
};

export const DOC_ID = '_';
export const rowId = (r: Row): string | undefined => (typeof r.id === 'string' && r.id ? r.id : typeof r.id === 'number' ? String(r.id) : undefined);

/** L'elenco dell'app come righe. */
export function toRows(shape: Shape, value: unknown): Row[] {
  if (shape === 'set') return Array.isArray(value) ? value.filter((x): x is string => typeof x === 'string' && !!x).map((id) => ({ id })) : [];
  if (shape === 'doc') return value && typeof value === 'object' && !Array.isArray(value) ? [{ ...(value as Row), id: DOC_ID }] : [];
  return Array.isArray(value) ? value.filter((x): x is Row => !!x && typeof x === 'object' && !!rowId(x as Row)) : [];
}

/** Le modifiche arrivate dentro l'elenco di adesso (che può avere cambi fatti qui non ancora visti dalla copia). */
export function applyPatches(spec: Pick<CollSpec, 'shape' | 'insert'>, current: unknown, patches: readonly Patch[]): unknown {
  if (!patches.length) return current;
  if (spec.shape === 'doc') {
    let doc: Row = current && typeof current === 'object' && !Array.isArray(current) ? { ...(current as Row) } : {};
    for (const p of patches) {
      if (p.del) continue;
      doc = { ...doc, ...p.set };
      for (const k of p.unset) delete doc[k];
    }
    delete doc.id;
    return doc;
  }
  if (spec.shape === 'set') {
    const list = Array.isArray(current) ? [...(current as string[])] : [];
    for (const p of patches) {
      const i = list.indexOf(p.r);
      if (p.del) { if (i >= 0) list.splice(i, 1); } else if (i < 0) list.push(p.r);
    }
    return list;
  }
  const list: Row[] = Array.isArray(current) ? [...(current as Row[])] : [];
  const index = new Map<string, number>();
  list.forEach((r, i) => { const id = rowId(r); if (id) index.set(id, i); });
  const added: Row[] = [];
  const removed = new Set<number>();
  for (const p of patches) {
    const i = index.get(p.r);
    if (p.del) { if (i !== undefined) removed.add(i); continue; }
    if (i !== undefined && !removed.has(i)) {
      const next: Row = { ...list[i], ...p.set };
      for (const k of p.unset) delete next[k];
      list[i] = next;
    } else if (p.row) {
      const j = added.findIndex((r) => rowId(r) === p.r);
      if (j >= 0) added[j] = { ...p.row };
      else added.push({ ...p.row });
      if (i !== undefined) removed.delete(i);
    }
  }
  const kept = list.filter((_, i) => !removed.has(i));
  return spec.insert === 'start' ? [...added.reverse(), ...kept] : [...kept, ...added];
}

/** Un elenco vuoto della stessa forma (scelta «Metti da parte i miei»). */
export const emptyOf = (shape: Shape): unknown => (shape === 'doc' ? {} : []);
