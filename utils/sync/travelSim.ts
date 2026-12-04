// «Come viaggia ogni dato» (schermata 16, 4/12/2026 notte): la simulazione della tavola V16 approvata dall'utente,
// portata qui come funzione pura e provata. Un solo Wi-Fi: passa prima la corsia col numero più basso, un pezzo già
// partito finisce il suo viaggio, i segnali di controllo partono ogni 40 ms. Le regole e le grandezze vengono dal
// motore vero (corsie di `lanes.ts`, pezzi da `SYNC_LIMITS.binChunk`, finestra `VIDEO_WINDOW`); i pesi dentro le buste
// sono indicativi (decisione da rivedere). I tempi sono in millisecondi «veri», la schermata li rallenta.
import { VIDEO_WINDOW } from './engine';
import { LANE, LIVE_STALE_MS, type Lane } from './lanes';
import { SYNC_LIMITS } from './wire';

export const TRAVEL_CHUNK = SYNC_LIMITS.binChunk;
export const TRAVEL_WINDOW = VIDEO_WINDOW;
/** byte che la chiusura aggiunge a ogni pezzo di file */
export const TRAVEL_SEAL = 40;
export const CALL_STALE_MS = LIVE_STALE_MS;

export type KindKey = 'foto' | 'big' | 'video' | 'mod' | 'nuovo' | 'move' | 'nfc' | 'auto' | 'chat' | 'call';

export interface TravelKind {
  k: KindKey;
  n: string;
  kind: 'file' | 'env' | 'none';
  bytes: number;
  lane: Lane;
  /** ms che il collega impiega a scrivere la busta */
  write: number;
  what: string;
  /** che cosa vede il collega quando è scritta */
  show?: string;
  /** dentro la busta: [parte, che cosa, byte indicativi] */
  inside?: [string, string, number][];
}

export const TRAVEL_KINDS: TravelKind[] = [
  { k: 'foto', n: 'Foto', kind: 'file', bytes: 120_000, lane: LANE.media, write: 3, what: 'Una foto normale del prodotto, 120 KB.' },
  { k: 'big', n: 'Foto grande', kind: 'file', bytes: 1_800_000, lane: LANE.media, write: 3, what: 'Una foto a piena risoluzione, 1,8 MB.' },
  { k: 'video', n: 'Video', kind: 'file', bytes: 7_000_000, lane: LANE.media, write: 3, what: 'Un video del prodotto di 30 secondi, 7 MB.' },
  { k: 'mod', n: 'Modifica', kind: 'env', bytes: 420, lane: LANE.data, write: 2, what: 'Cambi il prezzo nella scheda: viaggia solo il campo cambiato.', show: 'Il prezzo cambia nella scheda del collega',
    inside: [['Prodotto', 'il campo prezzo e l’ora del cambio', 170], ['Chi e quando', 'mittente, numero, ora', 110], ['Chiusura', 'chiave del team e numero unico', 140]] },
  { k: 'nuovo', n: 'Prodotto nuovo', kind: 'env', bytes: 2_600, lane: LANE.data, write: 4, what: 'Salvi un prodotto nuovo: viaggia la riga intera, le foto partono dopo, a parte.', show: 'Il prodotto compare in cima all’elenco',
    inside: [['Prodotto', 'nome, codici, posto, quantità, campi', 1_900], ['Cronologia', 'una riga «carico»', 360], ['Chi e quando', 'mittente, numeri, ore', 200], ['Chiusura', 'chiave del team', 140]] },
  { k: 'move', n: 'Spostamento', kind: 'env', bytes: 820, lane: LANE.data, write: 3, what: 'Sposti 2 pezzi in magazzino: posto, quantità e una riga in Cronologia.', show: 'Il collega vede le quantità nei due posti',
    inside: [['Prodotto', 'posto e quantità per posto', 230], ['Cronologia', 'da dove, a dove, quanti', 340], ['Chi e quando', 'mittente, numeri, ore', 110], ['Chiusura', 'chiave del team', 140]] },
  { k: 'nfc', n: 'Tag NFC', kind: 'env', bytes: 560, lane: LANE.data, write: 2, what: 'Appoggi un tag e lo registri sul prodotto.', show: 'Il collega può leggere lo stesso tag',
    inside: [['Prodotto', 'il codice del tag', 160], ['Cronologia', 'una riga col tag', 150], ['Chi e quando', 'mittente, numeri, ore', 110], ['Chiusura', 'chiave del team', 140]] },
  { k: 'auto', n: 'Automazione', kind: 'env', bytes: 1_300, lane: LANE.data, write: 4, what: 'Un’automazione sposta e vende un prodotto. Gira sul tuo dispositivo: al collega arrivano solo i risultati.', show: 'Il collega vede il prodotto venduto',
    inside: [['Prodotto', 'posto nuovo e stato «venduto»', 260], ['Cronologia', 'lo spostamento e la vendita', 680], ['Chi e quando', 'mittente, numeri, ore', 120], ['Chiusura', 'chiave del team', 140]] },
  { k: 'chat', n: 'Chat', kind: 'env', bytes: 380, lane: LANE.chat, write: 1, what: 'Scrivi un messaggio. Ha la sua corsia: dopo le schede, prima di foto e video.', show: 'Il messaggio compare nella chat del collega',
    inside: [['Messaggio', 'testo, chi lo manda, ora', 200], ['Gruppo', 'a chi va', 40], ['Chiusura', 'chiave del team', 140]] },
  { k: 'call', n: 'Chiamate e videochiamate', kind: 'none', bytes: 0, lane: LANE.live, write: 0, what: '' },
];
export const kindOf = (k: KindKey) => TRAVEL_KINDS.find((x) => x.k === k)!;

export interface WifiPreset { k: 'ok' | 'mid' | 'bad'; t: string; /** byte per ms */ rate: number; /** ms di latenza */ lat: number }
export const TRAVEL_WIFI: WifiPreset[] = [
  { k: 'ok', t: 'buono', rate: 3_600, lat: 6 },
  { k: 'mid', t: 'medio', rate: 1_300, lat: 18 },
  { k: 'bad', t: 'scarso', rate: 350, lat: 60 },
];
/** da fuori, attraverso il cloud */
export const TRAVEL_NET = { rate: 200, lat: 190 };
export const TRAVEL_SLOW = [500, 100, 20] as const;

export const TRAVEL_LANES: [Lane, string, string][] = [
  [0, 'Controllo', 'segnali piccolissimi: «cosa hai?», misure, conferme'],
  [1, 'Chiamate', 'tenuta libera: le chiamate non ci sono'],
  [2, 'Schede e Cronologia', 'modifiche, prodotti nuovi, spostamenti, tag, automazioni'],
  [3, 'Chat', 'i messaggi, anche girati da un collega che fa da ponte'],
  [4, 'Recupero', 'modifiche vecchie per chi era via, anteprime'],
  [5, 'Foto e video', `i file, a pezzi da ${TRAVEL_CHUNK.toLocaleString('it-IT')} byte: lasciano passare tutto il resto`],
];

export interface TravelUnit {
  item: TravelItem | null;
  ctl: boolean;
  j: number;
  size: number;
  lane: Lane;
  /** pronto a partire */
  ready: number;
  /** sul Wi-Fi da… per… */
  tw: number;
  dur: number;
  /** arrivato */
  ta: number;
  /** scritto dal collega */
  tx: number;
  wait: number;
  behind: TravelUnit | null;
}

export interface TravelItem {
  k: TravelKind;
  /** quando parte dal tuo dispositivo */
  st: number;
  units: TravelUnit[];
  blocked: boolean;
  tw0: number;
  ta1: number;
  tx1: number;
  done: number;
  wait: number;
  letPass: number;
  sigPass: number;
}

export interface TravelRun { items: TravelItem[]; ctl: TravelUnit[]; R: number; L: number; end: number }

export function travelSim(sel: TravelKind[], wifi: WifiPreset, net: boolean): TravelRun {
  const R = net ? TRAVEL_NET.rate : wifi.rate;
  const L = net ? TRAVEL_NET.lat : wifi.lat;
  const items: TravelItem[] = sel.filter((k) => k.kind !== 'none').map((k, i) => ({
    k, st: i * 10, units: [], blocked: net && k.kind === 'file', tw0: 0, ta1: 0, tx1: 0, done: 0, wait: 0, letPass: 0, sigPass: 0,
  }));
  const unit = (item: TravelItem | null, j: number, size: number, lane: Lane, ready: number): TravelUnit =>
    ({ item, ctl: !item, j, size, lane, ready, tw: NaN, dur: 0, ta: NaN, tx: NaN, wait: 0, behind: null });
  const env: TravelUnit[] = [];
  const files: { it: TravelItem; ptr: number }[] = [];
  const sent: TravelUnit[] = [];
  const ctl: TravelUnit[] = [];
  for (const it of items) {
    if (it.blocked) continue;
    if (it.k.kind === 'file') {
      const n = Math.ceil(it.k.bytes / TRAVEL_CHUNK);
      for (let j = 0; j < n; j++) it.units.push(unit(it, j, (j < n - 1 ? TRAVEL_CHUNK : it.k.bytes - TRAVEL_CHUNK * (n - 1)) + TRAVEL_SEAL, LANE.media, 0));
      files.push({ it, ptr: 0 });
    } else {
      const u = unit(it, 0, it.k.bytes, it.k.lane, it.st + 1.2);
      it.units.push(u);
      env.push(u);
    }
  }
  // un pezzo è pronto dopo la lettura (4 ms l'uno) e quando nella finestra c'è posto
  const fileReady = (f: { it: TravelItem; ptr: number }) => {
    const j = f.ptr;
    return Math.max(f.it.st + 1 + j * 4, j >= TRAVEL_WINDOW ? f.it.units[j - TRAVEL_WINDOW].tw : 0);
  };
  let w = 0;
  let nextCtl = 0;
  for (let guard = 0; guard < 6_000; guard++) {
    const c: { u?: TravelUnit; r: number; f?: { it: TravelItem; ptr: number }; ctl?: true }[] = [];
    for (const u of env) if (Number.isNaN(u.tw)) c.push({ u, r: u.ready });
    for (const f of files) if (f.ptr < f.it.units.length) c.push({ u: f.it.units[f.ptr], r: fileReady(f), f });
    if (!c.length) break;
    c.push({ ctl: true, r: nextCtl });
    const t0 = Math.max(w, Math.min(...c.map((x) => x.r)));
    const x = c.filter((y) => y.r <= t0).sort((a, b) => (a.ctl ? 0 : a.u!.lane) - (b.ctl ? 0 : b.u!.lane) || a.r - b.r)[0];
    const on = sent.find((v) => v.tw <= x.r && v.tw + v.dur > x.r) ?? null;
    if (x.ctl) {
      const u = unit(null, ctl.length, 60, LANE.control, x.r);
      u.tw = t0; u.dur = 60 / R; u.ta = t0 + u.dur + L; u.tx = u.ta;
      ctl.push(u); sent.push(u);
      w = t0 + u.dur;
      nextCtl += 40;
      continue;
    }
    const u = x.u!;
    u.ready = x.r; u.tw = t0; u.dur = u.size / R; u.ta = t0 + u.dur + L;
    u.tx = u.ta + (u.lane === LANE.media ? 3 : u.item!.k.write);
    u.wait = t0 - x.r;
    u.behind = u.wait > 0.001 ? on : null;
    sent.push(u);
    w = t0 + u.dur;
    if (x.f) x.f.ptr++;
  }
  for (const it of items) {
    if (!it.units.length) continue;
    it.tw0 = Math.min(...it.units.map((u) => u.tw));
    it.ta1 = Math.max(...it.units.map((u) => u.ta));
    it.tx1 = Math.max(...it.units.map((u) => u.tx));
    it.done = it.tx1 + (it.k.kind === 'file' ? L : 0);
    it.wait = it.units.reduce((a, u) => a + u.wait, 0);
    it.letPass = sent.filter((v) => !v.ctl && v.tw > it.tw0 && v.tw < it.ta1 && v.item !== it).length;
    it.sigPass = sent.filter((v) => v.ctl && v.tw > it.tw0 && v.tw < it.ta1).length;
  }
  const end = Math.max(30, ...items.filter((it) => it.units.length).map((it) => it.done));
  return { items, ctl, R, L, end };
}

/** 0 da leggere, 1 in coda, 2 sul Wi-Fi, 3 arrivato, 4 scritto */
export type UnitState = 0 | 1 | 2 | 3 | 4;
export const stateOf = (u: TravelUnit, t: number): UnitState => (t < u.ready ? 0 : t < u.tw ? 1 : t < u.ta ? 2 : t < u.tx ? 3 : 4);

export const whoUnit = (u: TravelUnit | null): string => {
  if (!u) return '';
  if (u.ctl || !u.item) return 'un segnale di controllo';
  const k = u.item.k.k;
  if (u.lane === LANE.media) return `il pezzo ${u.j + 1} ${k === 'video' ? 'del video' : k === 'big' ? 'della foto grande' : 'della foto'}`;
  return `la busta «${u.item.k.n.toLowerCase()}»`;
};

const it1 = (x: number, d: number) => x.toFixed(d).replace('.', ',');
export const fmtBytes = (b: number) => (b >= 1e6 ? `${it1(b / 1e6, 1)} MB` : b >= 1000 ? `${it1(b / 1000, 1)} KB` : `${Math.round(b)} byte`);
export const fmtMs = (ms: number) => (ms < 1 ? `${it1(ms, 2)} ms` : ms < 10 ? `${it1(ms, 1)} ms` : ms < 1000 ? `${Math.round(ms)} ms` : `${it1(ms / 1000, 2)} s`);
