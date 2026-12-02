// Rete del team (NET1, D4 della mappa 5): dopo un'unione la giacenza di un articolo a quantità si ricalcola dai suoi
// movimenti (gli eventi `stock` della Cronologia, `replayStock`). Due telefoni che vendono insieme un pezzo ciascuno
// danno −2, non −1: con «vince l'ultima» uno dei due movimenti andrebbe perso. Sotto zero (lo stesso pezzo venduto due
// volte) la giacenza resta 0 e le due vendite restano in Cronologia. Funzione pura.
import type { Product, TimelineEvent } from '../../types';
import { isStocked, mainLocation, placeOfKey, replayStock } from '../stock';

const positive = (stock: Record<string, number> | undefined): string =>
  JSON.stringify(Object.entries(stock ?? {}).filter(([, q]) => q > 0).sort(([a], [b]) => a.localeCompare(b)));

/**
 * Prodotti `ids` da rifare: quelli a quantità con eventi `stock` prendono la giacenza dei movimenti. Restituisce i
 * prodotti cambiati (id → prodotto nuovo); vuoto se tutto torna già.
 */
export function restock(products: readonly Product[], timeline: readonly TimelineEvent[], ids: ReadonlySet<string>): Map<string, Product> {
  const out = new Map<string, Product>();
  if (!ids.size) return out;
  const events = new Map<string, TimelineEvent[]>();
  for (const e of timeline) {
    if (e.type !== 'stock' || !ids.has(e.productId)) continue;
    const list = events.get(e.productId) ?? [];
    list.push(e);
    events.set(e.productId, list);
  }
  for (const p of products) {
    if (!ids.has(p.id) || !isStocked(p)) continue;
    const list = events.get(p.id);
    if (!list?.length) continue;
    const replayed = replayStock(list);
    const stock: Record<string, number> = {};
    for (const [k, q] of Object.entries(replayed)) if (q > 0) stock[k] = q;
    if (positive(stock) === positive(p.stock)) continue;
    const location = mainLocation(stock, p.location);
    if (!Object.keys(stock).some((k) => placeOfKey(k) === location)) stock[location] = 0;
    out.set(p.id, { ...p, stock, location });
  }
  return out;
}
