// Grandezze vere delle buste della rete del team (5/12/2026): le modifiche di esempio passano dalla copia vera
// (`Replica.local`) e si misurano come le misura il motore (`engine.post`: testo JSON con mittente e destinatario, più
// i 16 byte della chiusura). Servono all'elenco in `piani di implementazione/funzionalita/rete-dati-reali.md`: se una
// grandezza cambia molto, il documento va aggiornato.
import { Replica, type Op, type Row } from '../utils/sync/replica';
import { rowId } from '../utils/sync/collections';

const PEER = 'A'.repeat(43);
const ME = 'B'.repeat(43);
/** byte del contenuto di una busta di modifiche, come li conta `netOut` */
const wire = (ops: Op[]) => Buffer.byteLength(JSON.stringify({ t: 'ops', ops, whole: 1, d: 12.3, s: ME, r: PEER }), 'utf8');

const product = (o: Partial<Row> = {}): Row => ({
  id: 'p-1701770000000-ab12', sku: 'LOG-2026-41', furType: 'Giacca', location: 'loc-magazzino', status: 'available',
  images: ['file:///data/user/0/com.syncroflow/files/photos/p-1701770000000-ab12_0.webp'], customData: [{ fieldId: 'f-colore', value: 'Blu notte' }, { fieldId: 'f-taglia', value: 'M' }],
  purchasePrice: 120, sellPrice: 249.9, technicalNotes: 'Arrivata con il carico di novembre.', createdAt: '2026-12-05T08:00:00.000Z', updatedAt: '2026-12-05T08:00:00.000Z',
  libraryId: 'abbigliamento', gs1DigitalLink: 'https://id.gs1.org/01/08012345678905/21/LOG-2026-41', unit: 'pz', stock: { 'loc-magazzino': 4 }, minStock: 1, ...o,
});
const event = (o: Partial<Row> = {}): Row => ({
  id: 'e-1701770000001-cd34', productId: 'p-1701770000000-ab12', type: 'created', timestamp: '2026-12-05T08:00:00.000Z',
  author: { id: 'op-1', name: 'Sara', role: 'titolare' }, details: {}, ...o,
});

function setup() {
  let t = 1_765_000_000_000;
  const r = new Replica('BBBBBBBBBBB', () => (t += 5));
  r.local('products', [], rowId);
  r.local('timeline', [], rowId);
  return r;
}

describe('grandezze vere delle buste', () => {
  it('prodotto nuovo, modifica, spostamento, vendita, impostazioni', () => {
    const r = setup();
    const p0 = product();
    const e0 = event();
    const nuovo = [...r.local('products', [p0], rowId), ...r.local('timeline', [e0], rowId)];
    const p1 = { ...p0, sellPrice: 229.9, updatedAt: '2026-12-05T08:05:00.000Z' };
    const e1 = event({ id: 'e-2', type: 'modified', details: { field: 'sellPrice', oldValue: 249.9, newValue: 229.9, changes: ['Prezzo di vendita'] } });
    const modifica = [...r.local('products', [p1], rowId), ...r.local('timeline', [e1, e0], rowId)];
    const p2 = { ...p1, stock: { 'loc-magazzino': 2, 'loc-negozio': 2 }, updatedAt: '2026-12-05T08:06:00.000Z' };
    const e2 = event({ id: 'e-3', type: 'stock', details: { movement: 'trasferimento', qty: 2, from: 'loc-magazzino', to: 'loc-negozio', before: 4, after: 4 } });
    const spostamento = [...r.local('products', [p2], rowId), ...r.local('timeline', [e2, e1, e0], rowId)];
    const p3 = { ...p2, stock: { 'loc-magazzino': 2, 'loc-negozio': 1 }, updatedAt: '2026-12-05T08:07:00.000Z' };
    const e3 = event({ id: 'e-4', type: 'stock', details: { movement: 'scarico', reason: 'vendita', qty: 1, from: 'loc-negozio', finalPrice: 229.9, before: 4, after: 3 } });
    const vendita = [...r.local('products', [p3], rowId), ...r.local('timeline', [e3, e2, e1, e0], rowId)];
    r.local('locations', [], rowId);
    const posizione = r.local('locations', [{ id: 'loc-negozio', name: 'Negozio', color: '#D4AF37', icon: 'store' }], rowId);
    const sizes = { nuovo: wire(nuovo), modifica: wire(modifica), spostamento: wire(spostamento), vendita: wire(vendita), posizione: wire(posizione) };
    // eslint-disable-next-line no-console
    console.log('grandezze vere (byte):', JSON.stringify(sizes));
    expect(nuovo).toHaveLength(2);
    // una modifica porta solo i campi cambiati: molto più piccola del prodotto intero
    expect(sizes.modifica).toBeLessThan(sizes.nuovo);
    expect(sizes.nuovo).toBeGreaterThan(900);
    expect(sizes.nuovo).toBeLessThan(2_500);
    expect(sizes.modifica).toBeLessThan(900);
    expect(sizes.spostamento).toBeLessThan(900);
    expect(sizes.posizione).toBeLessThan(500);
  });
});
