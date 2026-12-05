// Anteprima locale delle tavole, senza la tela: un piccolo motore che capisce il sottoinsieme del formato usato qui
// ({{buchi}}, sc-for, sc-if, onClick, onPointerDown, onPointerMove). Serve solo per guardare le tavole prima di pubblicarle.
// Uso: node preview.mjs <cartella di uscita>   → scrive <uscita>/index.html con tutte le tavole affiancate.
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
const outDir = process.argv[2];
mkdirSync(outDir, { recursive: true });
// Terzo argomento facoltativo: filtro sui nomi (es. "V19|V20-4") per mettere accanto le tavole di prima e quelle nuove.
const only = process.argv[3] ? new RegExp(process.argv[3]) : null;
const files = readdirSync(join(here, '..')).filter((f) => /^(V20(-.*)?|Main|V18|V19)\.dc\.html$/.test(f) && (only ? only.test(f) : f.startsWith('V20'))).sort((a, b) => (a.startsWith('V20') - b.startsWith('V20')) || (a.includes('scuro') - b.includes('scuro')) || a.localeCompare(b));
const boards = files.map((f) => {
  const s = readFileSync(join(here, '..', f), 'utf8');
  const x = s.match(/<x-dc>([\s\S]*?)<\/x-dc>/)[1];
  const helm = (x.match(/<helmet>([\s\S]*?)<\/helmet>/) || ['', ''])[1];
  const tpl = x.replace(/<helmet>[\s\S]*?<\/helmet>/, '');
  const js = s.match(/<script type="text\/x-dc"[^>]*>([\s\S]*?)<\/script>/)[1];
  const css = (helm.match(/<style>([\s\S]*?)<\/style>/) || ['', ''])[1].replace(/body\{[^}]*\}/, '');
  return { f, tpl, js, css };
});
const page = `<!doctype html><html lang="it"><head><meta charset="utf-8"><title>Anteprima variante 20</title>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>.in{animation:none!important}body{margin:0;background:#777;display:flex;gap:40px;padding:20px;align-items:flex-start;flex-wrap:wrap}.b{width:390px;box-shadow:0 0 0 1px #000}.n{font:12px monospace;color:#fff;padding:2px 0}</style>
<style>${[...new Set(boards.map((b) => b.css))].join(' ')}</style>
</head><body>
${boards.map((b, i) => `<div><div class="n" id="h${i}">${b.f}</div><div class="b" id="b${i}"></div><template id="t${i}">${b.tpl}</template></div>`).join('\n')}
<script>
class DCLogic { constructor(){ this.props = {}; } setState(u){ const p = typeof u === 'function' ? u(this.state) : u; this.state = Object.assign({}, this.state, p); this.__r && this.__r(); } forceUpdate(){ this.__r && this.__r(); } }
const get = (sc, p) => p.trim().split('.').reduce((o, k) => (o == null ? undefined : o[k]), sc);
const val = (sc, e) => { e = e.trim(); if (e === 'true') return true; if (e === 'false') return false; if (/^-?\\d+(\\.\\d+)?$/.test(e)) return Number(e); return get(sc, e); };
const EV = { onclick: 'click', onpointerdown: 'pointerdown', onpointermove: 'pointermove' };
function render(node, sc, out) {
  if (node.nodeType === 3) { out.appendChild(document.createTextNode(node.nodeValue.replace(/\\{\\{([^}]+)\\}\\}/g, (m, e) => { const v = val(sc, e); return v == null ? '' : String(v); }))); return; }
  if (node.nodeType !== 1) return;
  const tag = node.tagName.toLowerCase();
  if (tag === 'sc-for') { const list = val(sc, node.getAttribute('list').replace(/[{}]/g, '')) || []; const as = node.getAttribute('as'); list.forEach((it, i) => { const s2 = Object.assign({}, sc, { [as]: it, $index: i }); node.childNodes.forEach((c) => render(c, s2, out)); }); return; }
  if (tag === 'sc-if') { if (val(sc, node.getAttribute('value').replace(/[{}]/g, ''))) node.childNodes.forEach((c) => render(c, sc, out)); return; }
  const el = node.cloneNode(false);
  for (const a of Array.from(node.attributes)) {
    const m = a.value.match(/^\\{\\{([^}]+)\\}\\}$/);
    if (EV[a.name.toLowerCase()]) { el.removeAttribute(a.name); const fn = m && val(sc, m[1]); if (typeof fn === 'function') el.addEventListener(EV[a.name.toLowerCase()], fn); continue; }
    if (a.name.startsWith('hint-')) { el.removeAttribute(a.name); continue; }
    const v = a.value.replace(/\\{\\{([^}]+)\\}\\}/g, (mm, e) => { const x = val(sc, e); return x == null ? '' : String(x); });
    el.setAttribute(a.name, v);
  }
  node.childNodes.forEach((c) => render(c, sc, el));
  out.appendChild(el);
}
window.show = (k) => document.querySelectorAll('body>div').forEach((d, i) => { d.style.display = k === undefined || i === k ? '' : 'none'; });
window.check = (k) => {
  const host = document.getElementById('b' + k); const hr = host.getBoundingClientRect(); const bad = [];
  host.querySelectorAll('*').forEach((el) => {
    if (el.closest('svg')) return; const r = el.getBoundingClientRect(); if (!r.width) return;
    if (el.closest('.hs') && el.tagName !== 'DIV') return;
    if (r.right > hr.right + 0.5 || r.left < hr.left - 0.5) bad.push('fuori: ' + el.tagName + ' ' + el.textContent.trim().slice(0, 50));
    if (!el.children.length && el.scrollWidth > el.clientWidth + 1 && el.clientWidth) bad.push('tagliato: ' + el.textContent.trim().slice(0, 50));
  });
  host.querySelectorAll('svg text').forEach((t) => { const r = t.getBoundingClientRect(), s = t.ownerSVGElement.getBoundingClientRect(); if (r.left < s.left - 1 || r.right > s.right + 1) bad.push('svg: ' + t.textContent); });
  return bad.slice(0, 30);
};
const srcs = ${JSON.stringify(boards.map((b) => b.js))};
srcs.forEach((src, i) => {
  try {
    const C = new Function('DCLogic', src + '; return Component;')(DCLogic);
    const c = new C(); const host = document.getElementById('b' + i); const t = document.getElementById('t' + i);
    c.__r = () => { try { const v = c.renderVals(); const frag = document.createDocumentFragment(); t.content.childNodes.forEach((n) => render(n, v, frag)); host.replaceChildren(frag); } catch (e) { host.textContent = 'ERRORE: ' + e.message; } };
    c.__r(); c.componentDidMount && c.componentDidMount();
    setTimeout(() => { document.getElementById('h' + i).textContent += '  altezza ' + host.scrollHeight; }, 1500);
  } catch (e) { document.getElementById('b' + i).textContent = 'ERRORE: ' + e.message; }
});
</script></body></html>`;
writeFileSync(join(outDir, 'index.html'), page);
console.log('anteprima:', join(outDir, 'index.html'), files.length, 'tavole');
