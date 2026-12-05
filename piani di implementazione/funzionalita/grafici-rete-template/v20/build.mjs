// Genera le tavole della variante 20 nei due temi (chiaro e scuro) da un sorgente solo.
// Uso: node build.mjs [--dbg]   (dalla cartella v20). Scrive ../V20-N.dc.html e ../V20-N-scuro.dc.html.
// --dbg: mostra in cima a ogni tavola la sua altezza vera, per fissare l'altezza della cornice sulla tela.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const dbg = process.argv.includes('--dbg');

const THEMES = {
  chiaro: {
    sfx: '', bg: '#F3F1EC',
    page: 'radial-gradient(520px 420px at 15% 4%, rgba(212,175,55,0.30), transparent 70%), radial-gradient(480px 520px at 100% 38%, rgba(96,165,250,0.22), transparent 70%), radial-gradient(520px 520px at 0% 78%, rgba(244,114,182,0.18), transparent 70%), #F3F1EC',
    tx: '#15171C', sub: '#2F3541', mu: '#566070',
    cardBg: 'rgba(255,255,255,0.66)', cardBd: 'rgba(255,255,255,0.95)', cardSh: '0 12px 32px rgba(80,62,16,0.10)',
    insBg: 'rgba(21,23,28,0.045)', insBd: 'rgba(21,23,28,0.09)',
    track: 'rgba(21,23,28,0.10)', grid: 'rgba(21,23,28,0.16)', line: 'rgba(21,23,28,0.10)',
    tipBg: 'rgba(255,255,255,0.97)', tipBd: 'rgba(21,23,28,0.12)', tipSh: '0 10px 30px rgba(60,48,12,0.20)',
    acc: '#D4AF37', onAcc: '#15171C', accT: '#765900', accBg: 'rgba(212,175,55,0.24)',
    good: '#047857', mid: '#A8500A', bad: '#C01F1F', idle: '#566070',
    goodF: '#10B981', midF: '#F59E0B', badF: '#EF4444', idleF: '#A3ABB8',
    goodBg: 'rgba(16,185,129,0.15)', midBg: 'rgba(245,158,11,0.17)', badBg: 'rgba(239,68,68,0.13)', idleBg: 'rgba(86,96,112,0.12)',
    cMod: '#C99A1E', cChat: '#3B82F6', cFoto: '#EC4899', cVideo: '#8B5CF6', cRec: '#10B981', cCtrl: '#8A94A3', cP2p: '#0EA5A4',
    hand: '#15171C', handIn: '#FFFFFF',
  },
  scuro: {
    sfx: '-scuro', bg: '#0A0A0A',
    page: 'radial-gradient(520px 420px at 15% 4%, rgba(212,175,55,0.20), transparent 70%), radial-gradient(480px 520px at 100% 38%, rgba(125,180,245,0.14), transparent 70%), radial-gradient(520px 520px at 0% 78%, rgba(244,114,182,0.12), transparent 70%), #0A0A0A',
    tx: '#FFFFFF', sub: '#D5D9E0', mu: '#B8BEC9',
    cardBg: 'rgba(255,255,255,0.055)', cardBd: 'rgba(255,255,255,0.11)', cardSh: '0 0 0 rgba(0,0,0,0)',
    insBg: 'rgba(255,255,255,0.05)', insBd: 'rgba(255,255,255,0.10)',
    track: 'rgba(255,255,255,0.09)', grid: 'rgba(255,255,255,0.15)', line: 'rgba(255,255,255,0.10)',
    tipBg: 'rgba(18,18,20,0.95)', tipBd: 'rgba(255,255,255,0.16)', tipSh: '0 10px 30px rgba(0,0,0,0.5)',
    acc: '#D4AF37', onAcc: '#0A0A0A', accT: '#D4AF37', accBg: 'rgba(212,175,55,0.18)',
    good: '#34D399', mid: '#F5B544', bad: '#F87171', idle: '#B8BEC9',
    goodF: '#34D399', midF: '#F5B544', badF: '#F87171', idleF: '#6B7280',
    goodBg: 'rgba(52,211,153,0.14)', midBg: 'rgba(245,181,68,0.14)', badBg: 'rgba(248,113,113,0.14)', idleBg: 'rgba(156,163,175,0.14)',
    cMod: '#D4AF37', cChat: '#7DB4F5', cFoto: '#F472B6', cVideo: '#A78BFA', cRec: '#34D399', cCtrl: '#9CA3AF', cP2p: '#2DD4BF',
    hand: '#FFFFFF', handIn: '#0A0A0A',
  },
};

// Stili che si ripetono: scritti una volta, messi in linea in ogni tavola.
const STYLES = (t) => ({
  card: `border-radius: 24px; padding: 18px 16px; background: ${t.cardBg}; border: 1px solid ${t.cardBd}; box-shadow: ${t.cardSh}; display: flex; flex-direction: column; gap: 12px`,
  inset: `border-radius: 16px; padding: 12px; background: ${t.insBg}; border: 1px solid ${t.insBd}`,
  h2: `margin: 0; font-size: 17px; font-weight: 600; color: ${t.tx}`,
  h3: `margin: 0; font-size: 14px; font-weight: 600; color: ${t.tx}`,
  p: `margin: 0; font-size: 13px; line-height: 18px; color: ${t.mu}`,
  small: `font-size: 11.5px; line-height: 15px; color: ${t.mu}`,
  help: `margin: 2px 0 0; font-size: 13px; line-height: 18px; color: ${t.mu}`,
  hb: `font-weight: 600; color: ${t.sub}`,
  row: 'display: flex; align-items: center; gap: 10px',
  between: 'display: flex; justify-content: space-between; align-items: center; gap: 10px',
  col: 'display: flex; flex-direction: column',
  btn: `min-height: 48px; border: 0; border-radius: 14px; background: ${t.acc}; color: ${t.onAcc}; font-size: 15px; font-weight: 700`,
  ghost: `min-height: 48px; border-radius: 14px; border: 1px solid ${t.insBd}; background: ${t.insBg}; color: ${t.tx}; font-size: 14px; font-weight: 600`,
  seg: `display: flex; padding: 4px; border-radius: 16px; background: ${t.insBg}; border: 1px solid ${t.insBd}`,
  tip: `padding: 10px 12px; border-radius: 14px; background: ${t.tipBg}; border: 1px solid ${t.tipBd}; box-shadow: ${t.tipSh}`,
  pill: `position: absolute; transform: translateX(-50%); padding: 4px 10px; border-radius: 999px; background: ${t.hand}; color: ${t.handIn}; font-size: 12px; font-weight: 700; white-space: nowrap; pointer-events: none`,
  bar: `height: 8px; border-radius: 4px; background: ${t.track}; overflow: hidden`,
  link: `display: flex; align-items: center; justify-content: space-between; gap: 10px; min-height: 48px; padding: 0 14px; border-radius: 14px; border: 1px solid ${t.insBd}; background: ${t.insBg}; color: ${t.tx}; font-size: 14px; font-weight: 600; text-decoration: none`,
});

// La riga dei filtri: un bottone per filtro, al tocco si aprono le scelte sotto.
const CHIPS = (name, t) => `<div style="display: flex; flex-direction: column; gap: 8px">
      <div class="hs" style="display: flex; gap: 6px; overflow-x: auto; padding-bottom: 2px">
        <sc-for list="{{${name}.chips}}" as="c" hint-placeholder-count="4">
          <button onClick="{{ c.tap }}" style="flex: none; min-height: 40px; padding: 6px 10px; border-radius: 12px; border: 1px solid {{c.bd}}; background: {{c.bg}}; color: ${t.tx}; font-size: 12px; white-space: nowrap; display: inline-flex; align-items: center; gap: 5px"><span style="color: ${t.mu}">{{c.k}}</span><b style="font-weight: 600">{{c.v}}</b></button>
        </sc-for>
      </div>
      <sc-if value="{{${name}.isOpen}}" hint-placeholder-val="{{ false }}">
        <div class="in" style="display: flex; flex-wrap: wrap; gap: 6px; padding: 10px; border-radius: 14px; background: ${t.insBg}; border: 1px solid ${t.insBd}">
          <sc-for list="{{${name}.opts}}" as="o" hint-placeholder-count="5">
            <button onClick="{{ o.pick }}" style="min-height: 44px; padding: 0 12px; border-radius: 12px; border: 1px solid {{o.bd}}; background: {{o.bg}}; color: {{o.fg}}; font-size: 12.5px; font-weight: 600">{{o.t}}</button>
          </sc-for>
        </div>
      </sc-if>
    </div>`;

const BASE_JS = readFileSync(join(here, 'base.js'), 'utf8');
const CSS = (t) => `body{margin:0;background:${t.bg}}
button{font-family:inherit;cursor:pointer}
a{color:${t.accT}}a:hover{color:${t.tx}}
.sc{touch-action:pan-y;user-select:none;-webkit-user-select:none;cursor:crosshair}
.hs{scrollbar-width:none}.hs::-webkit-scrollbar{display:none}
.mv{transition:d .9s linear}
.gw{transition:width .6s ease,left .6s ease,height .5s ease,stroke-dasharray .8s ease}
.go{transition:left 1s linear}
@keyframes up{from{opacity:0;transform:translateY(-8px)}to{opacity:1;transform:none}}
.in{animation:up .4s ease both}
@keyframes run{from{left:-6%}to{left:104%}}
.bd{position:absolute;top:50%;width:14px;height:8px;margin-top:-4px;border-radius:4px;animation:run linear infinite}
@keyframes pu{0%,100%{opacity:1}50%{opacity:.35}}
.pu{animation:pu 1.6s ease-in-out infinite}
@keyframes dash{to{stroke-dashoffset:-16}}
.fl{animation:dash 1s linear infinite}
button:focus-visible,a:focus-visible{outline:2px solid ${t.accT};outline-offset:2px}
@media (prefers-reduced-motion: reduce){.mv,.gw,.go,.in,.pu,.fl,.bd{animation:none!important;transition:none}}`;

const fill = (s, t, st) => s
  .replace(/%%chips:(\w+)%%/g, (_, n) => CHIPS(n, t))
  .replace(/%%(\w+)%%/g, (m, k) => (k in st ? st[k] : k in t ? t[k] : (() => { throw new Error('segnaposto sconosciuto: ' + m); })()));

const out = [];
for (const f of readdirSync(join(here, 'src')).filter((n) => n.endsWith('.tpl.html')).sort()) {
  const raw = readFileSync(join(here, 'src', f), 'utf8').replace(/\r\n/g, '\n');
  const [head, rest] = raw.split('\n---body---\n');
  const [body, js] = rest.split('\n---js---\n');
  const meta = Object.fromEntries(head.split('\n').filter(Boolean).map((l) => { const i = l.indexOf(' '); return [l.slice(1, i), l.slice(i + 1).trim()]; }));
  for (const [name, t] of Object.entries(THEMES)) {
    const st = STYLES(t);
    const h = dbg ? 200 : Number(meta.h);
    const html = `<!doctype html>
<html lang="it">
<head>
<meta charset="utf-8">
<title>${meta.num} ${meta.title}, tema ${name}</title>
<script src="./support.js"></script>
</head>
<body>
<x-dc>
<helmet>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
${CSS(t)}
</style>
</helmet>
<div style="width: 390px; min-height: ${h}px; box-sizing: border-box; padding: 20px 14px 28px; display: flex; flex-direction: column; gap: 14px; font-family: Inter, system-ui, sans-serif; font-variant-numeric: tabular-nums; color: ${t.tx}; background: ${t.page}">
  <div style="display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 0 6px">
    <h1 style="margin: 0; font-size: 24px; font-weight: 700">${meta.title}</h1>
    <span style="flex: none; font-size: 12px; color: ${t.mu}">${meta.num} · dati di esempio</span>
  </div>
${fill(body, t, st)}
</div>
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{"$preview":{"width":390,"height":${Number(meta.h)}}}'>
class Component extends DCLogic {
${fill(BASE_JS, t, st)}
${fill(js, t, st)}
}
</script>
</body>
</html>
`;
    const file = `${meta.file}${t.sfx}.dc.html`;
    writeFileSync(join(here, '..', file), html);
    out.push(`${file}  ${html.length} byte  h ${meta.h}`);
  }
}
console.log(out.join('\n'));
