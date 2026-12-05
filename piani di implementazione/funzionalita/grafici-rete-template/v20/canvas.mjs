// Scrive ../canvas.json: le tavole 17-19 restano dove sono, la 20 (chiaro e scuro) va alla loro destra.
// Uso: node canvas.mjs <altezza della tavola 20>
import { readFileSync, writeFileSync } from 'node:fs';
const h = Number(process.argv[2] || 2400);
const c = JSON.parse(readFileSync('../canvas.json', 'utf8'));
for (const k of Object.keys(c.boards)) if (k.startsWith('V20')) delete c.boards[k];
c.order = c.order.filter((k) => !k.startsWith('V20'));
for (const k of ['t20', 't20s', 'n20']) delete c.notes[k];
c.boards['V20.dc.html'] = { x: 1790, y: 0, w: 390, h, title: '20 · Le schede scelte (chiaro)', is_interactive: true };
c.boards['V20-scuro.dc.html'] = { x: 2260, y: 0, w: 390, h, title: '20 · Le schede scelte (scuro)', is_interactive: true };
c.order.push('V20.dc.html', 'V20-scuro.dc.html');
c.notes.t20 = { x: 1790, y: -300, text: 'Variante 20: solo le schede scelte', kind: 'title1', maxW: 860 };
writeFileSync('../canvas.json', JSON.stringify(c));
console.log(Object.keys(c.boards).join(', '));
