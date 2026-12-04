// Traffico della rete del team in byte (4/12/2026, grafici in tempo reale della schermata «Rete del team»).
// Richiesta dell'utente: vedere il traffico secondo per secondo (un video pesante che passa), con un filtro del tempo
// dai secondi agli anni, e una cronologia di che cosa è passato (modifica, foto, video, chat), quanto pesava e quanto
// ci ha messo. Funzioni pure: l'ora arriva da fuori.
//
// - Byte per secondo e per tipo, mandati e arrivati: l'ultima ora secondo per secondo (in memoria), gli ultimi 2
//   giorni minuto per minuto (salvati sul telefono). Ore e giorni stanno nello storico dei picchi (`PeakHistory`).
//   In arrivo si contano quando la busta si apre; in partenza quando la busta va al trasporto. Per i video il motore
//   tiene al massimo `VIDEO_WINDOW` pezzi in coda, quindi «dato al trasporto» è quasi «scritto sul Wi-Fi».
// - Eventi: ogni cosa passata, con tipo, collega, strada, peso, inizio e fine. Foto e video hanno inizio e fine veri
//   (il primo pezzo, il `fok` di chi lo riceve o il file scritto); modifiche e chat sono buste singole, unite in un
//   evento se arrivano entro un secondo dallo stesso collega.
// - Volume: quattro fasce per i colori (tranquillo, leggero, medio, pesante) in byte al secondo.

export type NetKind = 'mod' | 'foto' | 'video' | 'chat' | 'ctrl';
export const NET_KINDS: readonly NetKind[] = ['video', 'foto', 'mod', 'chat', 'ctrl'];
export const NET_KIND_NAMES: Record<NetKind, string> = { mod: 'Modifiche', foto: 'Foto', video: 'Video', chat: 'Chat', ctrl: 'Controllo' };
export type NetDir = 'out' | 'in';

export type VolumeBand = 'quiet' | 'light' | 'medium' | 'heavy';
/** Confini delle fasce in byte al secondo. Un video sul Wi-Fi va a 2-5 MB/s (misure del 4/12), una foto a qualche
 *  centinaio di KB/s, le modifiche e la chat a pochi KB/s. */
export const VOLUME_LIMITS = { light: 10_000, medium: 500_000, heavy: 3_000_000 } as const;
export const VOLUME_NAMES: Record<VolumeBand, string> = { quiet: 'Tranquillo', light: 'Leggero', medium: 'Medio', heavy: 'Pesante' };
export const volumeOf = (bps: number): VolumeBand =>
  bps >= VOLUME_LIMITS.heavy ? 'heavy' : bps >= VOLUME_LIMITS.medium ? 'medium' : bps >= VOLUME_LIMITS.light ? 'light' : 'quiet';
/** Tetto della scala a logaritmo (20 MB/s): sopra si disegna sul bordo. */
export const VOLUME_TOP = 20_000_000;
/** Posizione 0-1 di un valore sulla scala a logaritmo: le modifiche (centinaia di byte) non spariscono accanto ai video. */
export const volumeScale = (bps: number): number => Math.min(1, Math.log10(1 + Math.max(0, bps)) / Math.log10(1 + VOLUME_TOP));

/** «1,2 MB», «340 KB», «820 B». */
export function bytesText(b: number): string {
  const n = (v: number, d: number) => v.toFixed(d).replace('.', ',');
  if (b < 1_000) return `${Math.round(b)} B`;
  if (b < 1_000_000) return `${n(b / 1_000, b < 10_000 ? 1 : 0)} KB`;
  if (b < 1_000_000_000) return `${n(b / 1_000_000, b < 100_000_000 ? 1 : 0)} MB`;
  return `${n(b / 1_000_000_000, 1)} GB`;
}

export type KindBytes = Record<NetKind, number>;
const zero = (): KindBytes => ({ mod: 0, foto: 0, video: 0, chat: 0, ctrl: 0 });
const sumOf = (k: KindBytes): number => k.mod + k.foto + k.video + k.chat + k.ctrl;

/** Un punto del grafico: inizio (ms), byte al secondo (media del tratto), il secondo più carico del tratto, per tipo. */
export interface TrafficPoint { t: number; bps: number; peak: number; out: number; in: number; k: KindBytes }

interface Slot { u: number; out: KindBytes; in: KindBytes; peak: number }

export const SECONDS_KEEP = 3_600;
export const MINUTES_KEEP = 2 * 24 * 60;
export const EVENTS_KEEP = 300;
/** Un trasferimento fermo da così tanto smette di essere «in corso». */
export const EVENT_IDLE_MS = 30_000;
/** Buste di modifiche o chat dallo stesso collega entro questo tempo: un evento solo. */
const MERGE_MS = 1_000;

export type NetEventState = 'live' | 'done' | 'sent' | 'stopped';
export interface NetEvent {
  id: number;
  kind: NetKind;
  dir: NetDir;
  peer: string;
  via: 'lan' | 'net' | null;
  /** byte passati finora */
  bytes: number;
  /** byte in tutto, se si sa (foto e video in uscita) */
  total?: number;
  /** pezzi passati e pezzi in tutto (foto e video in arrivo: il peso si sa solo alla fine) */
  parts?: number;
  of?: number;
  /** quante modifiche o messaggi (buste unite) */
  count: number;
  start: number;
  /** ultimo pezzo passato */
  last: number;
  end?: number;
  state: NetEventState;
  /** il file (foto e video), per trovare il prodotto */
  uri?: string;
}

export class NetTraffic {
  private readonly secs: Slot[] = [];
  private mins: Slot[] = [];
  private list: NetEvent[] = [];
  private readonly open = new Map<string, NetEvent>();
  private seq = 0;
  /** cresce a ogni evento nuovo o cambiato: la schermata sa quando ridisegnare la cronologia */
  version = 0;

  constructor(private readonly now: () => number = Date.now) {}

  private slot(list: Slot[], unit: number, keep: number): Slot {
    const u = Math.floor(this.now() / unit);
    let s = list[list.length - 1];
    if (!s || s.u !== u) {
      if (s && s.u > u) return s; // l'orologio è tornato indietro: si somma all'ultimo
      s = { u, out: zero(), in: zero(), peak: 0 };
      list.push(s);
      while (list.length && list[0].u <= u - keep) list.shift();
    }
    return s;
  }

  /** Byte passati adesso. */
  bytes(kind: NetKind, dir: NetDir, n: number): void {
    if (!(n > 0)) return;
    const s = this.slot(this.secs, 1_000, SECONDS_KEEP);
    s[dir][kind] += n;
    const m = this.slot(this.mins, 60_000, MINUTES_KEEP);
    m[dir][kind] += n;
    const tot = sumOf(s.out) + sumOf(s.in);
    if (tot > m.peak) m.peak = tot;
  }

  /** Byte al secondo degli ultimi `sec` secondi, il più vecchio per primo (zero dove non è passato niente). */
  seconds(sec: number): TrafficPoint[] {
    return this.series(this.secs, 1_000, Math.min(sec, SECONDS_KEEP), 1);
  }

  /** Byte al secondo per minuto degli ultimi `min` minuti (media del minuto; `peak`: il secondo più carico). */
  minutes(min: number): TrafficPoint[] {
    return this.series(this.mins, 60_000, Math.min(min, MINUTES_KEEP), 60);
  }

  private series(list: Slot[], unit: number, len: number, per: number): TrafficPoint[] {
    const nowU = Math.floor(this.now() / unit);
    const out: TrafficPoint[] = Array.from({ length: len }, (_, i) => ({ t: (nowU - (len - 1) + i) * unit, bps: 0, peak: 0, out: 0, in: 0, k: zero() }));
    for (const s of list) {
      const i = len - 1 - (nowU - s.u);
      if (i < 0 || i >= len) continue;
      const p = out[i];
      for (const k of NET_KINDS) p.k[k] = (s.out[k] + s.in[k]) / per;
      p.out = sumOf(s.out) / per;
      p.in = sumOf(s.in) / per;
      p.bps = p.out + p.in;
      p.peak = per === 1 ? p.bps : Math.max(s.peak, p.bps);
    }
    return out;
  }

  /** Byte passati negli ultimi `sec` secondi e il secondo più carico (per lo storico delle ore). */
  recent(sec: number): { bytes: number; peak: number; k: KindBytes } {
    const pts = this.seconds(sec);
    const k = zero();
    for (const p of pts) for (const x of NET_KINDS) k[x] += p.k[x];
    return { bytes: pts.reduce((a, p) => a + p.bps, 0), peak: pts.reduce((m, p) => Math.max(m, p.bps), 0), k };
  }

  /** Byte dei secondi finiti dopo il secondo `after` (escluso) fino a quello prima di adesso, il secondo più carico e
   *  i byte per tipo; `upTo` è l'ultimo secondo contato, da ripassare la volta dopo. Così un registratore che gira ogni
   *  5 s non perde né conta due volte i byte ai bordi, anche se il timer ritarda (4/12 notte). `after` 0: solo
   *  l'ultimo secondo finito. */
  completedSince(after: number): { bytes: number; peak: number; k: KindBytes; upTo: number } {
    const upTo = Math.floor(this.now() / 1_000) - 1;
    const from = after > 0 ? after : upTo - 1;
    const k = zero();
    let bytes = 0;
    let peak = 0;
    for (const s of this.secs) {
      if (s.u <= from || s.u > upTo) continue;
      const tot = sumOf(s.out) + sumOf(s.in);
      for (const x of NET_KINDS) k[x] += s.out[x] + s.in[x];
      bytes += tot;
      if (tot > peak) peak = tot;
    }
    return { bytes, peak, k, upTo: Math.max(upTo, after) };
  }

  // ── eventi ──

  private push(e: Omit<NetEvent, 'id'>): NetEvent {
    const full = { ...e, id: ++this.seq };
    this.list.push(full);
    if (this.list.length > EVENTS_KEEP) this.list.splice(0, this.list.length - EVENTS_KEEP);
    this.version += 1;
    return full;
  }

  /** Una busta di modifiche o di chat: si unisce all'ultimo evento uguale dello stesso collega se è appena passato. */
  packet(kind: NetKind, dir: NetDir, peer: string, via: NetEvent['via'], bytes: number, count = 1): void {
    const now = this.now();
    for (let i = this.list.length - 1; i >= 0 && i >= this.list.length - 8; i -= 1) {
      const e = this.list[i];
      if (e.kind === kind && e.dir === dir && e.peer === peer && e.state === 'done' && now - e.last <= MERGE_MS) {
        e.bytes += bytes; e.count += count; e.last = now; e.end = now; this.version += 1;
        return;
      }
    }
    this.push({ kind, dir, peer, via, bytes, count, start: now, last: now, end: now, state: 'done' });
  }

  /** Comincia un trasferimento (foto o video). Se c'era già con la stessa chiave, riparte. */
  begin(key: string, e: { kind: NetKind; dir: NetDir; peer: string; via: NetEvent['via']; total?: number; of?: number; uri?: string }): void {
    const now = this.now();
    const old = this.open.get(key);
    if (old && old.state === 'live') { old.state = 'stopped'; old.end = old.last; }
    this.open.set(key, this.push({ ...e, bytes: 0, count: 1, start: now, last: now, state: 'live', ...(e.of !== undefined && { parts: 0 }) }));
  }

  /** Un pezzo del trasferimento è passato. */
  progress(key: string, bytes: number, parts = 0): void {
    const e = this.open.get(key);
    if (!e || e.state !== 'live') return;
    e.bytes += bytes;
    if (parts && e.parts !== undefined) e.parts += parts;
    e.last = this.now();
    this.version += 1;
  }

  has(key: string): boolean { return this.open.get(key)?.state === 'live'; }

  /** Il trasferimento è finito (`fok` di chi riceve, o il file scritto qui). */
  finish(key: string, ok = true): void {
    const e = this.open.get(key);
    if (!e) return;
    this.open.delete(key);
    if (e.state !== 'live') return;
    e.state = ok ? 'done' : 'stopped';
    e.end = this.now();
    if (ok && e.total === undefined) e.total = e.bytes;
    this.version += 1;
  }

  /** Trasferimenti fermi da `EVENT_IDLE_MS`: in uscita con tutto mandato diventano «mandati» (le app di prima non
   *  confermano con `fok`), gli altri «interrotti». */
  sweep(): void {
    const now = this.now();
    for (const [key, e] of this.open) {
      if (e.state !== 'live' || now - e.last < EVENT_IDLE_MS) continue;
      this.open.delete(key);
      e.state = e.dir === 'out' && e.total !== undefined && e.bytes >= e.total ? 'sent' : 'stopped';
      e.end = e.last;
      this.version += 1;
    }
  }

  /** Gli eventi dal più vecchio; `since`: solo quelli ancora in corso o finiti dopo. */
  events(since = 0): readonly NetEvent[] {
    this.sweep();
    return since ? this.list.filter((e) => e.state === 'live' || (e.end ?? e.last) >= since) : this.list;
  }

  /** Il trasferimento più pesante in corso, o l'ultimo foto o video finito. */
  heaviest(): NetEvent | undefined {
    this.sweep();
    const live = this.list.filter((e) => e.state === 'live' && (e.kind === 'video' || e.kind === 'foto'));
    if (live.length) return live.reduce((m, e) => ((e.total ?? e.bytes) > (m.total ?? m.bytes) ? e : m));
    for (let i = this.list.length - 1; i >= 0; i -= 1) if (this.list[i].kind === 'video' || this.list[i].kind === 'foto') return this.list[i];
    return undefined;
  }

  // ── salvataggio: minuti degli ultimi 2 giorni e gli ultimi 100 eventi ──

  toJSON(): { v: 1; mins: Slot[]; ev: NetEvent[] } {
    return { v: 1, mins: this.mins, ev: this.list.slice(-100).map((e) => (e.state === 'live' ? { ...e, state: 'stopped' as const, end: e.last } : e)) };
  }

  /** Riprende minuti ed eventi salvati, uniti a quelli presi da quando l'app è partita; scarta quelli rotti. */
  restore(saved: unknown): void {
    const raw = saved as { v?: unknown; mins?: unknown; ev?: unknown } | null;
    if (!raw || raw.v !== 1) return;
    const nowMin = Math.floor(this.now() / 60_000);
    const okK = (k: any) => k && NET_KINDS.every((x) => typeof k[x] === 'number' && Number.isFinite(k[x]) && k[x] >= 0);
    const map = new Map<number, Slot>();
    for (const s of Array.isArray(raw.mins) ? raw.mins as any[] : []) {
      if (!s || typeof s.u !== 'number' || !okK(s.out) || !okK(s.in) || s.u > nowMin || s.u <= nowMin - MINUTES_KEEP) continue;
      map.set(s.u, { u: s.u, out: { ...zero(), ...s.out }, in: { ...zero(), ...s.in }, peak: typeof s.peak === 'number' ? s.peak : 0 });
    }
    for (const s of this.mins) {
      const o = map.get(s.u);
      if (!o) { map.set(s.u, s); continue; }
      for (const k of NET_KINDS) { o.out[k] += s.out[k]; o.in[k] += s.in[k]; }
      o.peak = Math.max(o.peak, s.peak);
    }
    this.mins = [...map.values()].sort((a, b) => a.u - b.u);
    const ev = (Array.isArray(raw.ev) ? raw.ev as any[] : []).filter((e) => e && NET_KINDS.includes(e.kind) && (e.dir === 'in' || e.dir === 'out')
      && typeof e.bytes === 'number' && typeof e.start === 'number' && typeof e.last === 'number');
    const mine = this.list;
    const old = ev.map((e) => ({ ...e, state: e.state === 'live' ? 'stopped' : e.state })) as NetEvent[];
    this.list = [...old, ...mine].slice(-EVENTS_KEEP);
    let id = 0;
    for (const e of this.list) e.id = ++id;
    this.seq = id;
    this.version += 1;
  }
}

/** Tipo di traffico di una busta del motore della rete. */
export function netKindOfPacket(t: string, uri?: string, isVideo?: (u: string) => boolean): NetKind {
  if (t === 'ops') return 'mod';
  if (t === 'fpart' || t === 'fbin') return uri && isVideo?.(uri) ? 'video' : 'foto';
  return 'ctrl';
}
