import type { CustomField, ProductCustomData } from '../types';
import { DEFAULT_LAYOUT, LAYOUT_VERSION, type FieldSize, type LayoutConfig, type LayoutField } from '../constants/layout';
import { baseLook, choiceLook, isChoiceField } from './fieldValues';
import { LATE_BASE_FIELD_IDS, withLateBaseFields } from './templateFields';

// D03: in Modifica i campi personalizzati da mostrare sono quelli che il modulo Aggiungi mostra (nel layout e
// visibili) più quelli che il prodotto ha già (anche se tolti dal layout dopo), nell'ordine del layout.
// Prima comparivano solo i campi già compilati: un campo vuoto o creato dopo non si poteva più compilare.
export function editableFields<F extends Pick<CustomField, 'id'>>(
  activeFields: readonly F[],
  layoutFields: readonly { id: string; type: string; visible: boolean }[],
  productFieldIds: readonly string[],
): F[] {
  const position = new Map(layoutFields.map((f, i) => [f.id, i]));
  const shown = new Set(layoutFields.filter((f) => f.type === 'custom' && f.visible).map((f) => f.id));
  const has = new Set(productFieldIds);
  return activeFields
    .map((field, i) => ({ field, i, at: position.get(field.id) ?? Number.MAX_SAFE_INTEGER }))
    .filter(({ field }) => shown.has(field.id) || has.has(field.id))
    .sort((a, b) => a.at - b.at || a.i - b.i)
    .map(({ field }) => field);
}

// D04: i campi personalizzati della Scheda nell'ordine del layout di Aggiungi, non in quello in cui sono stati
// compilati. I campi che il layout non contiene (tolti o nascosti dopo) vanno in fondo, nell'ordine di prima.
export function orderByLayout(customData: ProductCustomData[], layoutIds: string[]): ProductCustomData[] {
  const position = new Map(layoutIds.map((id, i) => [id, i]));
  return customData
    .map((item, i) => ({ item, i, at: position.get(item.fieldSnapshot?.id) ?? Number.MAX_SAFE_INTEGER }))
    .sort((a, b) => a.at - b.at || a.i - b.i)
    .map(({ item }) => item);
}

// ── MOD1 (ticket 24): regole del modulo, pure. La scheda Modulo lavora su una bozza e le usa; il contesto le usa per
// leggere. Vincoli di map-3: `version` resta 4, gli id non cambiano, le chiavi che non si conoscono restano. ──────────

/** Voci che Aggiungi chiede sempre: sempre visibili, non si nascondono (CAM-L3: senza Posizione non si salva). */
export const ALWAYS_VISIBLE: readonly string[] = ['location'];

const isItem = (f: unknown): f is LayoutField =>
  !!f && typeof f === 'object' && typeof (f as LayoutField).id === 'string' && ['base', 'custom', 'section'].includes((f as LayoutField).type);

/**
 * Layout letto dalla memoria (CAM-L11). Con una `version` vecchia **non si sostituisce** col predefinito: si tengono le
 * voci dell'utente (con le loro chiavi) e si mettono in fondo, nascoste, le voci predefinite che mancano (le sezioni
 * no); Posizione visibile. Solo in memoria: la forma salvata cambia al prossimo «Salva». Le chiavi sconosciute restano.
 */
export function migrateLayout(stored: unknown, defaults: LayoutConfig = DEFAULT_LAYOUT): LayoutConfig {
  if (!stored || typeof stored !== 'object') return defaults;
  const s = stored as Partial<LayoutConfig> & Record<string, unknown>;
  if (!Array.isArray(s.fields)) return { ...s, fields: defaults.fields, version: LAYOUT_VERSION, lateFields: defaults.lateFields } as LayoutConfig;
  const seen = new Set<string>();
  const kept = s.fields.filter(isItem).filter((f) => (seen.has(f.id) ? false : (seen.add(f.id), true)));
  if (typeof s.version === 'number' && s.version >= LAYOUT_VERSION) {
    return (kept.length === s.fields.length ? s : { ...s, fields: kept }) as LayoutConfig;
  }
  const missing = defaults.fields
    .filter((f) => f.type !== 'section' && !seen.has(f.id))
    .map((f) => ({ ...f, visible: ALWAYS_VISIBLE.includes(f.id) }));
  return { ...s, fields: [...kept, ...missing], version: LAYOUT_VERSION } as LayoutConfig;
}

/**
 * Le voci sempre visibili (Posizione) lette visibili anche se un layout salvato le nasconde, e rimesse se mancano (dopo
 * lo SKU, o in cima dopo le foto). Solo in lettura: il layout salvato cambia al prossimo «Salva». Stesso array se va bene.
 */
export function withRequiredVisible(fields: LayoutField[]): LayoutField[] {
  let out = fields;
  for (const id of ALWAYS_VISIBLE) {
    const at = out.findIndex((f) => f.id === id);
    if (at >= 0) {
      if (!out[at].visible) out = out.map((f, i) => (i === at ? { ...f, visible: true } : f));
      continue;
    }
    const def = DEFAULT_LAYOUT.fields.find((f) => f.id === id);
    const item: LayoutField = def ? { ...def, visible: true } : { id, type: 'base', size: 'medium', visible: true };
    const after = out.findIndex((f) => f.id === 'sku');
    const pos = after >= 0 ? after + 1 : out[0]?.id === 'images' ? 1 : 0;
    out = [...out.slice(0, pos), item, ...out.slice(pos)];
  }
  return out;
}

/**
 * Layout come si legge dalla memoria: migrato se vecchio, con l'Altezza di S2 (`lateFields`) e con Posizione visibile.
 * Solo in memoria: la forma salvata cambia al prossimo «Salva».
 */
export function readLayout(parsed: unknown): LayoutConfig {
    const migrated = migrateLayout(parsed);
    // S2 (ticket 14): «Altezza» anche nei layout salvati prima; `lateFields` ricorda che è stata proposta: tolta
    // dall'utente non torna (revisore di S2)
    const offered: string[] = Array.isArray(migrated.lateFields) ? migrated.lateFields : [];
    const late = withLateBaseFields(migrated.fields, offered);
    const fields = withRequiredVisible(late);
    const allOffered = LATE_BASE_FIELD_IDS.every((id) => offered.includes(id));
    if (fields === migrated.fields && allOffered) return migrated;
    return { ...migrated, fields, lateFields: [...new Set([...offered, ...LATE_BASE_FIELD_IDS])] };
}

/** Si può nascondere? Tutte le voci tranne quelle sempre visibili (SKU e Foto sì, CAM-L3). */
export const canHide = (id: string) => !ALWAYS_VISIBLE.includes(id);

/** Nasconde o mostra una voce (l'unico modo di toglierla, CAM-L8: il campo resta nel registro). */
export function setHidden(fields: readonly LayoutField[], id: string, hidden: boolean): LayoutField[] {
  if (hidden && !canHide(id)) return [...fields];
  return fields.map((f) => (f.id === id ? { ...f, visible: !hidden } : f));
}

export function setSize(fields: readonly LayoutField[], id: string, size: FieldSize): LayoutField[] {
  return fields.map((f) => (f.id === id ? { ...f, size } : f));
}

/** Cambia una o più chiavi di una voce (titolo della sezione, icona, «parte chiusa», «Essenziale», obbligatorio). */
export function patchItem(fields: readonly LayoutField[], id: string, patch: Partial<LayoutField>): LayoutField[] {
  return fields.map((f) => (f.id === id ? { ...f, ...patch } : f));
}

/** «Sposta in cima» / «Sposta in fondo» (CAM-L4: prima un passo per tocco). */
export function moveTo(fields: readonly LayoutField[], id: string, where: 'top' | 'bottom'): LayoutField[] {
  const item = fields.find((f) => f.id === id);
  if (!item) return [...fields];
  const rest = fields.filter((f) => f.id !== id);
  return where === 'top' ? [item, ...rest] : [...rest, item];
}

/** Un passo su o giù (le frecce della riga). */
export function moveStep(fields: readonly LayoutField[], id: string, delta: -1 | 1): LayoutField[] {
  const i = fields.findIndex((f) => f.id === id);
  const j = i + delta;
  if (i < 0 || j < 0 || j >= fields.length) return [...fields];
  const out = [...fields];
  [out[i], out[j]] = [out[j], out[i]];
  return out;
}

/** «Sposta sotto la sezione…»: la voce va in fondo a quella sezione (prima della sezione dopo). */
export function moveBelowSection(fields: readonly LayoutField[], id: string, sectionId: string): LayoutField[] {
  const item = fields.find((f) => f.id === id);
  if (!item || id === sectionId) return [...fields];
  const rest = fields.filter((f) => f.id !== id);
  const s = rest.findIndex((f) => f.id === sectionId);
  if (s < 0) return [...fields];
  let end = s + 1;
  while (end < rest.length && rest[end].type !== 'section') end += 1;
  return [...rest.slice(0, end), item, ...rest.slice(end)];
}

/** Sezione nuova: in fondo, oppure subito sotto la voce scelta (CAM-L4: prima nasceva in cima, sopra le foto). */
export function addSection(fields: readonly LayoutField[], label: string, id: string, afterId?: string): LayoutField[] {
  const section: LayoutField = { id, type: 'section', size: 'full', visible: true, label };
  const at = afterId ? fields.findIndex((f) => f.id === afterId) : -1;
  return at < 0 ? [...fields, section] : [...fields.slice(0, at + 1), section, ...fields.slice(at + 1)];
}

/** Toglie una sezione (solo il titolo: le voci sotto restano dove sono). */
export function removeSection(fields: readonly LayoutField[], id: string): LayoutField[] {
  return fields.filter((f) => !(f.id === id && f.type === 'section'));
}

/** Aggiunge al modulo una voce che non c'è (in fondo, visibile); se c'è ma è nascosta, la mostra. */
export function addItem(fields: readonly LayoutField[], item: LayoutField): LayoutField[] {
  if (fields.some((f) => f.id === item.id)) return fields.map((f) => (f.id === item.id ? { ...f, visible: true } : f));
  return [...fields, item];
}

/** Sezioni del modulo, per «Sposta sotto la sezione…». */
export const sectionsOf = (fields: readonly LayoutField[]) => fields.filter((f) => f.type === 'section');

/**
 * Se Aggiungi rispetta la dimensione della voce (CAM-L5): `respected`; `rail` per una scelta col binario (prende la
 * riga intera, UX1-0); `wide` per quello che è sempre a tutta riga (foto, Tipo di pelle, note, riquadri, foto e
 * documenti personalizzati, sezioni).
 */
export function sizeRule(item: Pick<LayoutField, 'id' | 'type'>, field?: CustomField): 'respected' | 'rail' | 'wide' {
  // 31/11 (richiesta dell'utente): tutte le voci hanno la grandezza scelta, anche Tipo di pelle, Posizione, Categoria e
  // le scelte; in una colonna stretta il controllo si apre con un tocco. Restano larghe solo le sezioni, il blocco
  // Magazzino (più righe) e foto/documenti dei campi personalizzati.
  if (item.type === 'section') return 'wide';
  if (item.type === 'base') return item.id === 'stock' ? 'wide' : 'respected';
  if (!field) return 'respected';
  if (field.type === 'images' || field.type === 'document' || field.uiType === 'document') return 'wide';
  return 'respected';
}

/**
 * Voci che Modifica disegna (CAM-L6): quelle visibili del modulo, nell'ordine e con le sezioni del modulo, più le voci
 * nascoste che il prodotto ha già (`hasValue`: così un valore non si perde) e, in fondo, i campi del prodotto che il
 * modulo non ha. Le sezioni nascoste no.
 */
export function editLayout(fields: readonly LayoutField[], hasValue: (id: string) => boolean, extraIds: readonly string[] = []): LayoutField[] {
  const shown = fields.filter((f) => f.visible || (f.type !== 'section' && hasValue(f.id)));
  const present = new Set(fields.map((f) => f.id));
  const extra = [...new Set(extraIds)].filter((id) => !present.has(id))
    .map((id): LayoutField => ({ id, type: 'custom', size: 'full', visible: true }));
  return [...shown, ...extra];
}

/** Bozza diversa dal salvato? (confronto della forma intera, chiavi sconosciute comprese) */
export const sameLayout = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

// ── Righe del modulo (27/11, richiesta dell'utente: «dove, a che altezza, che grandezza») ─────────────────────────
// Aggiungi mette i campi visibili uno dopo l'altro e va a capo quando la riga è piena (1/3, 1/2, intera). Queste
// funzioni pure ricostruiscono le righe e spostano una voce a sinistra, a destra, nella riga sopra o sotto.

const SIZE_PART: Record<FieldSize, number> = { small: 1 / 3, medium: 1 / 2, large: 2 / 3, full: 1 };

/** Righe delle voci visibili come le disegna Aggiungi. `widthOf` = la larghezza vera della voce (una sezione o un
 *  campo a tutta riga danno `full`). */
export function rowsOf<T extends Pick<LayoutField, 'id' | 'type' | 'size' | 'visible'>>(fields: readonly T[], widthOf: (item: T) => FieldSize = (i) => i.size): T[][] {
  const rows: T[][] = [];
  let row: T[] = [];
  let used = 0;
  for (const item of fields) {
    if (!item.visible) continue;
    const part = item.type === 'section' ? 1 : SIZE_PART[widthOf(item)] ?? 1;
    if (row.length && used + part > 1 + 1e-6) { rows.push(row); row = []; used = 0; }
    row.push(item);
    used += part;
    if (item.type === 'section') { rows.push(row); row = []; used = 0; }
  }
  if (row.length) rows.push(row);
  return rows;
}

/** Sposta la voce `id` subito prima (`before`) o subito dopo la voce `targetId`, nell'elenco intero. */
function placeNear(fields: readonly LayoutField[], id: string, targetId: string, where: 'before' | 'after'): LayoutField[] {
  const item = fields.find((f) => f.id === id);
  if (!item || id === targetId) return [...fields];
  const rest = fields.filter((f) => f.id !== id);
  const at = rest.findIndex((f) => f.id === targetId);
  if (at < 0) return [...fields];
  const pos = where === 'before' ? at : at + 1;
  return [...rest.slice(0, pos), item, ...rest.slice(pos)];
}

/** ← / →: scambia la voce con la voce visibile prima o dopo (le nascoste non contano). */
export function moveSide(fields: readonly LayoutField[], id: string, delta: -1 | 1): LayoutField[] {
  const visible = fields.filter((f) => f.visible);
  const i = visible.findIndex((f) => f.id === id);
  const other = visible[i + delta];
  if (i < 0 || !other) return [...fields];
  return placeNear(fields, id, other.id, delta < 0 ? 'before' : 'after');
}

/** ↑ / ↓: la voce va all'inizio della riga sopra o in fondo alla riga sotto. */
export function moveRow(fields: readonly LayoutField[], id: string, delta: -1 | 1, widthOf?: (item: LayoutField) => FieldSize): LayoutField[] {
  const rows = rowsOf(fields, widthOf);
  const r = rows.findIndex((row) => row.some((f) => f.id === id));
  if (r < 0) return [...fields];
  if (delta < 0) {
    const target = rows[r - 1];
    if (!target) return [...fields];
    return placeNear(fields, id, target[0].id, 'before');
  }
  const target = rows[r + 1];
  if (!target) return [...fields];
  return placeNear(fields, id, target[target.length - 1].id, 'after');
}

/** Blocco che si sposta trascinando: una voce, oppure una sezione con le voci sotto (fino alla sezione dopo). */
function blockOf(fields: readonly LayoutField[], id: string): LayoutField[] {
  const at = fields.findIndex((f) => f.id === id);
  if (at < 0) return [];
  if (fields[at].type !== 'section') return [fields[at]];
  let end = at + 1;
  while (end < fields.length && fields[end].type !== 'section') end += 1;
  return fields.slice(at, end);
}

/**
 * Trascinamento del Layout Builder (30/11): la voce `id` va subito prima o subito dopo `targetId`. Una sezione porta con
 * sé le sue voci; lasciarla dentro se stessa non cambia nulla. Le voci nascoste restano dove sono rispetto alle altre.
 */
export function moveItem(fields: readonly LayoutField[], id: string, targetId: string, where: 'before' | 'after'): LayoutField[] {
  const block = blockOf(fields, id);
  if (!block.length || block.some((f) => f.id === targetId)) return [...fields];
  const moving = new Set(block.map((f) => f.id));
  const rest = fields.filter((f) => !moving.has(f.id));
  let at = rest.findIndex((f) => f.id === targetId);
  if (at < 0) return [...fields];
  // Dopo una sezione chiusa da un'altra sezione: «dopo» la sezione vuol dire in cima alle sue voci
  if (where === 'after') at += 1;
  return [...rest.slice(0, at), ...block, ...rest.slice(at)];
}

/** «Togli dal modulo» (31/11, al posto di «Nascondi»): le voci escono dal modulo; il campo resta in Campi e si rimette
 *  con «+ Campo». Posizione non si toglie (serve per salvare); una sezione tolta lascia i suoi campi dove sono. */
export function removeItems(fields: readonly LayoutField[], ids: readonly string[]): LayoutField[] {
  const out = new Set(ids.filter((id) => canHide(id)));
  return fields.filter((f) => !out.has(f.id));
}

/**
 * 3/12 (difetto «due campi Altezza»): chi aveva già il modello Arredamento ha un campo suo «Altezza»; dal 24/11 il
 * layout gli aggiunge anche l'«Altezza» Base, e in Aggiungi ne vedeva due. Se una voce personalizzata visibile ha lo
 * stesso nome di un campo di sistema visibile, quella di sistema si legge nascosta. Solo in memoria (nessun dato
 * cambia, il valore Base già salvato resta nel prodotto); il costruttore la può rimostrare. Stesso array se va bene.
 */
export function hideBaseTwins(
  fields: LayoutField[],
  registry: readonly { id: string; name: string; isSystem?: boolean }[],
): LayoutField[] {
  const norm = (s: string) => s.trim().toLocaleLowerCase('it-IT');
  const byId = new Map(registry.map((f) => [f.id, f]));
  const customNames = new Set(fields
    .filter((f) => f.type === 'custom' && f.visible)
    .map((f) => byId.get(f.id))
    .filter((f): f is { id: string; name: string; isSystem?: boolean } => !!f && !f.isSystem)
    .map((f) => norm(f.name)));
  if (!customNames.size) return fields;
  let changed = false;
  const out = fields.map((f) => {
    if (f.type !== 'base' || !f.visible || !canHide(f.id)) return f;
    const system = byId.get(f.id);
    if (!system?.isSystem || !customNames.has(norm(system.name))) return f;
    changed = true;
    return { ...f, visible: false };
  });
  return changed ? out : fields;
}
