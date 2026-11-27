// Modelli di settore modificabili e creabili (MSET, ticket 31). Funzioni pure sul magazzino dei modelli dello spazio:
// - i pronti (`SECTOR_TEMPLATES`) non si cambiano: una modifica ne fa una **copia nello spazio** (`edited`), che
//   «Ripristina il modello originale» toglie; un pronto non si elimina, **si nasconde** (`hidden`);
// - i modelli dell'utente (`custom`) si creano da zero, si duplicano, si rinominano, si eliminano;
// - la chiave è per spazio (`furinventory_user_templates:{org}`); quella vecchia senza spazio (un elenco di modelli,
//   «Salva Campi Attuali come Modello» di prima) si legge come modelli dell'utente e non si cancella.
// Cambiare un modello non cambia i moduli delle categorie che l'hanno già usato: si riapplica a mano.
import type { CustomField } from '../types';

export type TemplateField = Omit<CustomField, 'id' | 'order' | 'isSystem'>;

export interface SectorTemplate {
  id: string;
  name: string;
  /** Icona Material (MSET: al posto dell'emoji nell'elenco). */
  icon?: string;
  emoji?: string;
  description: string;
  color?: string;
  fields: TemplateField[];
}

export interface TemplateStore {
  custom: SectorTemplate[];
  edited: Record<string, SectorTemplate>;
  hidden: string[];
}

export const EMPTY_STORE: TemplateStore = { custom: [], edited: {}, hidden: [] };

/** Lettura del magazzino: quello per spazio, oppure (se manca) l'elenco vecchio senza spazio come modelli dell'utente. */
export function readStore(scoped: unknown, legacy: unknown): TemplateStore {
  if (scoped && typeof scoped === 'object' && !Array.isArray(scoped)) {
    const s = scoped as Partial<TemplateStore>;
    return { custom: Array.isArray(s.custom) ? s.custom : [], edited: s.edited && typeof s.edited === 'object' ? s.edited : {}, hidden: Array.isArray(s.hidden) ? s.hidden : [] };
  }
  return { ...EMPTY_STORE, custom: Array.isArray(legacy) ? (legacy as SectorTemplate[]).filter((t) => t && t.id && Array.isArray(t.fields)) : [] };
}

export interface ListedTemplate extends SectorTemplate {
  builtIn: boolean;
  /** Pronto cambiato in questo spazio. */
  edited: boolean;
  hidden: boolean;
}

/** Elenco unico dei modelli: i pronti (con la copia dello spazio se c'è), poi quelli dell'utente. `all` mostra i nascosti. */
export function listTemplates(builtIns: readonly SectorTemplate[], store: TemplateStore, all = false): ListedTemplate[] {
  const ready = builtIns.map((b) => ({ ...(store.edited[b.id] ?? b), id: b.id, builtIn: true, edited: !!store.edited[b.id], hidden: store.hidden.includes(b.id) }));
  const mine = store.custom.map((c) => ({ ...c, builtIn: false, edited: false, hidden: false }));
  return [...ready, ...mine].filter((t) => all || !t.hidden);
}

const isBuiltIn = (builtIns: readonly SectorTemplate[], id: string) => builtIns.some((b) => b.id === id);

/** Salva un modello cambiato: un pronto come copia nello spazio, uno dell'utente al suo posto (o in fondo se nuovo). */
export function saveTemplate(builtIns: readonly SectorTemplate[], store: TemplateStore, tpl: SectorTemplate): TemplateStore {
  const clean: SectorTemplate = { id: tpl.id, name: tpl.name, icon: tpl.icon, emoji: tpl.emoji, description: tpl.description, color: tpl.color, fields: tpl.fields };
  if (isBuiltIn(builtIns, tpl.id)) return { ...store, edited: { ...store.edited, [tpl.id]: clean } };
  const at = store.custom.findIndex((c) => c.id === tpl.id);
  return { ...store, custom: at < 0 ? [...store.custom, clean] : store.custom.map((c, i) => (i === at ? clean : c)) };
}

/** «+ Nuovo modello»: vuoto, con un nome che non c'è già. */
export function newTemplate(existing: readonly { name: string }[], id: string, name = 'Nuovo modello'): SectorTemplate {
  return { id, name: uniqueName(existing, name), icon: 'dashboard-customize', description: '', fields: [] };
}

/** Duplica: copia dell'utente col nome «… (copia)». */
export function duplicateTemplate(existing: readonly { name: string }[], tpl: SectorTemplate, id: string): SectorTemplate {
  return { ...tpl, id, name: uniqueName(existing, `${tpl.name} (copia)`), fields: tpl.fields.map((f) => ({ ...f })) };
}

/** Elimina: un modello dell'utente sparisce; un pronto si nasconde (la copia dello spazio resta per «Mostra»). */
export function deleteTemplate(builtIns: readonly SectorTemplate[], store: TemplateStore, id: string): TemplateStore {
  if (isBuiltIn(builtIns, id)) return store.hidden.includes(id) ? store : { ...store, hidden: [...store.hidden, id] };
  return { ...store, custom: store.custom.filter((c) => c.id !== id) };
}

/** Rimostra un pronto nascosto. */
export function unhideTemplate(store: TemplateStore, id: string): TemplateStore {
  return { ...store, hidden: store.hidden.filter((h) => h !== id) };
}

/** «Ripristina il modello originale»: toglie la copia dello spazio di un pronto. */
export function restoreTemplate(store: TemplateStore, id: string): TemplateStore {
  if (!(id in store.edited)) return store;
  const { [id]: _gone, ...edited } = store.edited;
  return { ...store, edited };
}

function uniqueName(existing: readonly { name: string }[], name: string): string {
  const taken = new Set(existing.map((e) => e.name.trim().toLocaleLowerCase()));
  if (!taken.has(name.trim().toLocaleLowerCase())) return name;
  for (let n = 2; ; n += 1) if (!taken.has(`${name} ${n}`.toLocaleLowerCase())) return `${name} ${n}`;
}

/** Nome del modello già usato da un altro (per rinominare). */
export function templateNameError(existing: readonly { id: string; name: string }[], id: string, name: string): string | null {
  const n = name.trim();
  if (!n) return 'Scrivi il nome del modello.';
  if (existing.some((e) => e.id !== id && e.name.trim().toLocaleLowerCase() === n.toLocaleLowerCase())) return `C'è già un modello «${n}».`;
  return null;
}

/**
 * CAM-L10: campi del modello con lo stesso nome di un campo attivo ma un tipo diverso. Il campo che c'è non si cambia:
 * si sceglie se usare quello o crearne uno nuovo con un altro nome.
 */
export function typeConflicts(fields: readonly Pick<TemplateField, 'name' | 'type'>[], existing: readonly Pick<CustomField, 'id' | 'name' | 'type' | 'deletedAt'>[]): { name: string; want: string; have: string; existingId: string }[] {
  const byName = new Map(existing.filter((f) => !f.deletedAt).map((f) => [f.name.trim().toLocaleLowerCase(), f]));
  return fields.flatMap((f) => {
    const have = byName.get(f.name.trim().toLocaleLowerCase());
    return have && have.type !== f.type ? [{ name: f.name, want: f.type, have: have.type, existingId: have.id }] : [];
  });
}

/** Il nome libero per un campo nuovo che non deve prendere quello di un campo diverso («Condizione 2»). */
export function freeFieldName(existing: readonly Pick<CustomField, 'name' | 'deletedAt'>[], name: string): string {
  return uniqueName(existing.filter((f) => !f.deletedAt), name);
}
