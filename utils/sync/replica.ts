// Rete del team (NET1, 2 dicembre 2026): la copia condivisa dei dati dell'app su questo telefono. Funzioni pure, provate
// con Jest (`__tests__/syncReplica.test.ts`); niente React, niente rete, niente memoria del telefono.
//
// - RACCOLTE E RIGHE: ogni elenco condiviso (prodotti, Cronologia, categorie, posizioni…) è una raccolta di righe con un
//   id. Un'impostazione a oggetto unico (layout, GS1) è una raccolta con una riga sola.
// - VERSIONE PER CAMPO (D2): per ogni campo di ogni riga si sa l'ora (HLC, `utils/sync/hlc.ts`) e il numero della
//   modifica di chi l'ha fatto (`s`); chi l'ha fatto è il telefono scritto in fondo all'ora. Vince l'ora più alta, campo
//   per campo. Un campo tolto vale `null`. Una riga tolta ha il campo `_del: true` e si può ricreare.
// - MODIFICHE (`Op`): una modifica è «questa riga, questi campi, quest'ora, questo numero». Il numero cresce di uno a
//   ogni modifica fatta su questo telefono: `telefono:numero` è l'id della modifica, in tutta la rete.
// - VETTORE (D3): per ogni telefono, fino a che numero ho già tutto (`vec`); i numeri arrivati in disordine aspettano in
//   `ahead`. A un collega che mi dice il suo vettore mando i campi più nuovi (`since`), poi il mio vettore: se ha preso
//   tutto, lo unisce al suo (`mergeVec`).
// - REGISTRO (`journal`): le ultime modifiche, con id, raccolta, riga, campi e chi le ha fatte, da leggere.
import { HlcClock, baseHlc, parseHlc } from './hlc';

export type Row = Record<string, unknown>;
/** Ora e numero della modifica che ha scritto un campo. */
export interface Meta { h: string; s: number }
/** Una riga: valori (con `_del`), versione di partenza di tutti i campi (`M`) e quelle diverse (`m`). */
export interface Rec { v: Row; M: Meta; m?: Record<string, Meta> }
/** Una modifica (o un pezzo: solo i campi che hanno ancora quel valore). Chi l'ha fatta: il telefono in fondo a `h`. */
export interface Op { s: number; h: string; c: string; r: string; f: Row }
export type Vec = Record<string, number>;

export interface JournalItem {
  /** `telefono:numero` */
  id: string;
  c: string;
  r: string;
  /** campi cambiati (`_del`: riga tolta o rimessa) */
  f: string[];
  /** ora della modifica (millisecondi) */
  at: number;
  /** fatta qui o arrivata */
  mine: boolean;
}

export interface ReplicaState {
  v: 1;
  node: string;
  /** numero dell'ultima modifica fatta qui */
  seq: number;
  /** ultima ora data dall'orologio */
  clock: string;
  vec: Vec;
  ahead: Record<string, number[]>;
  colls: Record<string, Record<string, Rec>>;
  journal: JournalItem[];
}

/** Che cosa cambia in una raccolta dopo una modifica arrivata: da passare alla schermata. */
export interface Patch {
  c: string;
  r: string;
  /** campi nuovi (senza quelli tolti) */
  set: Row;
  /** campi tolti */
  unset: string[];
  /** la riga adesso non c'è (tolta) */
  del: boolean;
  /** la riga intera com'è adesso (null se tolta) */
  row: Row | null;
}

export const DEL = '_del';
export const JOURNAL_MAX = 500;

export const nodeOfHlc = (h: string): string => parseHlc(h)?.node ?? '';

const same = (a: unknown, b: unknown): boolean => {
  if (a === b) return true;
  if ((a ?? null) === null && (b ?? null) === null) return true;
  return JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
};

/** Ordine delle versioni: prima l'ora, poi (stessa ora, mai dallo stesso telefono) il numero. */
export function newer(a: Meta, b: Meta): boolean {
  if (a.h !== b.h) return a.h > b.h;
  return a.s > b.s;
}

/** La riga per la schermata: senza `_del` e senza i campi a `null`. */
export function cleanRow(v: Row): Row {
  const out: Row = {};
  for (const [k, x] of Object.entries(v)) if (k !== DEL && x !== null && x !== undefined) out[k] = x;
  return out;
}

export function emptyReplica(node: string): ReplicaState {
  return { v: 1, node, seq: 0, clock: baseHlc(node), vec: {}, ahead: {}, colls: {}, journal: [] };
}

export class Replica {
  readonly state: ReplicaState;
  private readonly clock: HlcClock;
  /** per raccolta: id → l'oggetto riga visto l'ultima volta uguale alla copia (si salta senza confrontare) */
  private readonly seen = new Map<string, Map<string, object>>();
  /** per raccolta: quante righe non tolte (si conta la prima volta che serve, poi si tiene aggiornato in `write`) */
  private readonly live = new Map<string, number>();
  /** raccolte cambiate da salvare; `meta`: vettore, numero, registro */
  readonly dirty = new Set<string>();
  dirtyMeta = false;

  constructor(node: string, private readonly now: () => number, saved?: ReplicaState | null) {
    this.state = saved && saved.v === 1 && saved.node === node ? saved : emptyReplica(node);
    this.state.vec ??= {};
    this.state.ahead ??= {};
    this.state.colls ??= {};
    this.state.journal = Array.isArray(this.state.journal) ? this.state.journal : [];
    this.clock = new HlcClock(node, now, this.state.clock);
  }

  get node(): string { return this.state.node; }
  vector(): Vec { return { ...this.state.vec }; }

  /** Le righe di una raccolta come le vede la schermata (senza quelle tolte). */
  rows(c: string): Row[] {
    return Object.values(this.state.colls[c] ?? {}).filter((r) => r.v[DEL] !== true).map((r) => cleanRow(r.v));
  }

  row(c: string, id: string): Row | null {
    const r = this.state.colls[c]?.[id];
    return r && r.v[DEL] !== true ? cleanRow(r.v) : null;
  }

  /** Quante righe (non tolte) ha una raccolta. */
  count(c: string): number { return this.rows(c).length; }

  metaOf(rec: Rec, k: string): Meta { return rec.m?.[k] ?? rec.M; }

  // -------------------------------------------------------------------------
  // Modifiche fatte qui
  // -------------------------------------------------------------------------
  /**
   * L'elenco di adesso di una raccolta, come ce l'ha la schermata: quello che è diverso dalla copia diventa una modifica
   * (una per riga cambiata). `base`: righe di prima dell'unione, con l'ora più bassa (`rank`: chi vince tra due basi).
   */
  local(c: string, list: readonly Row[], idOf: (row: Row) => string | undefined, base?: { rank: number }): Op[] {
    const coll = (this.state.colls[c] ??= {});
    const seen = this.seen.get(c) ?? new Map<string, object>();
    this.seen.set(c, seen);
    const ops: Op[] = [];
    const present = new Set<string>();
    for (const row of list) {
      if (!row || typeof row !== 'object') continue;
      const id = idOf(row);
      if (typeof id !== 'string' || !id) continue;
      present.add(id);
      if (seen.get(id) === row && coll[id] && coll[id].v[DEL] !== true) continue;
      const rec = coll[id];
      const f: Row = {};
      if (!rec || rec.v[DEL] === true) {
        for (const [k, x] of Object.entries(row)) if (k !== DEL && x !== undefined) f[k] = x;
        if (rec) {
          for (const k of Object.keys(rec.v)) if (k !== DEL && !(k in f) && rec.v[k] !== null) f[k] = null;
          f[DEL] = false;
        }
      } else {
        for (const [k, x] of Object.entries(row)) if (k !== DEL && !same(x, rec.v[k])) f[k] = x === undefined ? null : x;
        for (const k of Object.keys(rec.v)) if (k !== DEL && !(k in row) && rec.v[k] !== null) f[k] = null;
      }
      seen.set(id, row);
      if (Object.keys(f).length) ops.push(this.make(c, id, f, base));
    }
    // righe tolte dall'elenco: si cercano solo se l'elenco ne ha meno della copia (mappa 6: con 5.000 prodotti
    // scorrere tutta la copia a ogni modifica costava più di tutto il resto)
    if (present.size !== this.liveCount(c)) {
      for (const id in coll) {
        const rec = coll[id];
        if (present.has(id) || rec.v[DEL] === true) continue;
        seen.delete(id);
        ops.push(this.make(c, id, { [DEL]: true }, base));
      }
    }
    return ops;
  }

  private liveCount(c: string): number {
    let n = this.live.get(c);
    if (n === undefined) {
      n = 0;
      const coll = this.state.colls[c] ?? {};
      for (const id in coll) if (coll[id].v[DEL] !== true) n += 1;
      this.live.set(c, n);
    }
    return n;
  }

  /** La modifica fatta qui: numero nuovo, ora nuova (o di base), scritta nella copia e nel registro. */
  private make(c: string, r: string, f: Row, base?: { rank: number }): Op {
    this.state.seq += 1;
    const h = base ? baseHlc(this.node, base.rank) : this.clock.tick();
    const op: Op = { s: this.state.seq, h, c, r, f };
    this.write(op);
    this.markSeen(this.node, op.s);
    this.note(op, true);
    if (!base) this.state.clock = this.clock.last();
    this.dirtyMeta = true;
    return op;
  }

  // -------------------------------------------------------------------------
  // Modifiche arrivate
  // -------------------------------------------------------------------------
  /**
   * Applica una modifica arrivata (di qualunque telefono, anche girata da un collega). Vincono solo i campi più nuovi
   * di quelli che ho. `whole`: è la modifica intera come l'ha fatta chi l'ha fatta (non un pezzo): allora la segno come
   * vista nel vettore. Restituisce che cosa è cambiato per la schermata (null: niente).
   */
  apply(op: Op, whole: boolean): Patch | null {
    const author = nodeOfHlc(op.h);
    if (!author || !Number.isInteger(op.s) || op.s < 1) return null;
    this.clock.see(op.h);
    this.state.clock = this.clock.last();
    const patch = this.write(op);
    if (whole) this.markSeen(author, op.s);
    if (patch) this.note(op, author === this.node, Object.keys(patch.set).concat(patch.unset, patch.del ? [DEL] : []));
    this.dirtyMeta = true;
    return patch;
  }

  /** Scrive i campi vincenti nella copia. */
  private write(op: Op): Patch | null {
    const coll = (this.state.colls[op.c] ??= {});
    const meta: Meta = { h: op.h, s: op.s };
    let rec = coll[op.r];
    const wasDel = !rec || rec.v[DEL] === true;
    const changed: string[] = [];
    if (!rec) {
      rec = { v: {}, M: meta };
      coll[op.r] = rec;
      for (const [k, x] of Object.entries(op.f)) { rec.v[k] = x ?? null; changed.push(k); }
      // una riga che arriva senza `_del` esiste
    } else {
      for (const [k, x] of Object.entries(op.f)) {
        const cur = this.metaOf(rec, k);
        // un campo mai scritto prima su questa riga ha la versione di partenza della riga, che può essere più nuova
        // (un campo mai scritto prima entra sempre: nessuno l'aveva mai cambiato)
        const known = k in rec.v || !!(rec.m && k in rec.m);
        if (known && !newer(meta, cur)) continue;
        rec.v[k] = x ?? null;
        (rec.m ??= {})[k] = meta;
        changed.push(k);
      }
      this.compact(rec);
    }
    if (!changed.length) return null;
    this.dirty.add(op.c);
    this.seen.get(op.c)?.delete(op.r);
    const isDel = rec.v[DEL] === true;
    const n = this.live.get(op.c);
    if (n !== undefined && wasDel !== isDel) this.live.set(op.c, n + (isDel ? -1 : 1));
    if (isDel && wasDel) return null;
    const set: Row = {};
    const unset: string[] = [];
    for (const k of changed) {
      if (k === DEL) continue;
      if (rec.v[k] === null) unset.push(k); else set[k] = rec.v[k];
    }
    return { c: op.c, r: op.r, set: wasDel && !isDel ? cleanRow(rec.v) : set, unset, del: isDel, row: isDel ? null : cleanRow(rec.v) };
  }

  /** Se tutti i campi hanno la stessa versione, basta quella della riga. */
  private compact(rec: Rec): void {
    if (!rec.m) return;
    const keys = Object.keys(rec.v);
    const metas = keys.map((k) => this.metaOf(rec, k));
    if (metas.length && metas.every((x) => x.h === metas[0].h && x.s === metas[0].s)) { rec.M = metas[0]; delete rec.m; }
  }

  private note(op: Op, mine: boolean, fields: string[] = Object.keys(op.f)): void {
    const p = parseHlc(op.h);
    this.state.journal.push({ id: `${nodeOfHlc(op.h)}:${op.s}`, c: op.c, r: op.r, f: fields, at: p?.ms ?? 0, mine });
    if (this.state.journal.length > JOURNAL_MAX) this.state.journal.splice(0, this.state.journal.length - JOURNAL_MAX);
  }

  // -------------------------------------------------------------------------
  // Vettore
  // -------------------------------------------------------------------------
  has(node: string, s: number): boolean {
    return s <= (this.state.vec[node] ?? 0) || (this.state.ahead[node] ?? []).includes(s);
  }

  markSeen(node: string, s: number): void {
    const vec = this.state.vec;
    const cur = vec[node] ?? 0;
    if (s <= cur) return;
    if (s === cur + 1) {
      let next = s;
      const ahead = new Set(this.state.ahead[node] ?? []);
      while (ahead.has(next + 1)) { ahead.delete(next + 1); next += 1; }
      vec[node] = next;
      for (const x of [...ahead]) if (x <= next) ahead.delete(x);
      if (ahead.size) this.state.ahead[node] = [...ahead].sort((a, b) => a - b); else delete this.state.ahead[node];
    } else {
      const ahead = new Set(this.state.ahead[node] ?? []);
      ahead.add(s);
      // un buco che non si chiude non fa crescere la lista all'infinito: la ripara lo scambio dei vettori
      this.state.ahead[node] = [...ahead].sort((a, b) => a - b).slice(-200);
    }
    this.dirtyMeta = true;
  }

  /** Ho ricevuto tutto quello che aveva un collega col vettore `other`: il mio vettore sale fin lì. */
  mergeVec(other: Vec): void {
    for (const [node, s] of Object.entries(other)) {
      if (!Number.isInteger(s) || s < 1) continue;
      if (s > (this.state.vec[node] ?? 0)) {
        this.state.vec[node] = s;
        const rest = (this.state.ahead[node] ?? []).filter((x) => x > s);
        if (rest.length) this.state.ahead[node] = rest; else delete this.state.ahead[node];
        // i numeri subito dopo, già arrivati, si attaccano
        this.markSeen(node, s);
        this.dirtyMeta = true;
      }
    }
  }

  /** Il collega col vettore `other` ha meno di me? (Allora gli mando `since`.) */
  ahead(other: Vec): boolean {
    return Object.entries(this.state.vec).some(([node, s]) => s > (other[node] ?? 0));
  }

  /**
   * Quello che manca a chi ha il vettore `other`: i campi scritti da modifiche che non ha, raggruppati per modifica e
   * riga (pezzi: solo i campi che hanno ancora quel valore). Prima le raccolte in `order`.
   */
  since(other: Vec, order: readonly string[] = []): Op[] {
    const out: Op[] = [];
    const colls = [...order.filter((c) => this.state.colls[c]), ...Object.keys(this.state.colls).filter((c) => !order.includes(c))];
    for (const c of colls) {
      for (const [r, rec] of Object.entries(this.state.colls[c])) {
        const groups = new Map<string, Op>();
        for (const k of Object.keys(rec.v)) {
          const meta = this.metaOf(rec, k);
          if (meta.s <= (other[nodeOfHlc(meta.h)] ?? 0)) continue;
          const key = `${meta.h}|${meta.s}`;
          let op = groups.get(key);
          if (!op) { op = { s: meta.s, h: meta.h, c, r, f: {} }; groups.set(key, op); }
          op.f[k] = rec.v[k];
        }
        out.push(...groups.values());
      }
    }
    return out;
  }

  /** Toglie una raccolta intera dalla copia (scelta «Metti da parte i miei»: si riparte da quella del team). */
  clear(c: string): void {
    delete this.state.colls[c];
    this.seen.delete(c);
    this.live.delete(c);
    this.dirty.add(c);
  }
}
