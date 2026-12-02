// Rete del team (NET1, mappa 5): il punto d'incontro tra gli elenchi dell'app (nei contesti React) e il motore della
// rete (`utils/sync/engine.ts`). I contesti stanno sopra la chat nell'albero dell'app, quindi si parlano attraverso
// questo oggetto unico invece che con un contesto React:
// - ogni contesto registra il suo elenco con `useShared` (`./useShared.ts`): il valore di adesso e come cambiarlo;
// - ogni volta che l'elenco cambia qui, la differenza con la copia diventa modifiche che partono (`Replica.local`);
// - le modifiche arrivate dai colleghi tornano nell'elenco del contesto (solo i campi arrivati).
// Il motore lo avvia la chat (`contexts/ChatContext.tsx`), che ha le strade (Wi-Fi e internet) e il team.
// PRIMA UNIONE (D8): finché questo telefono non ha scelto, niente entra e niente esce. Prima di unire, copia di riserva
// di tutti gli elenchi (si può ripristinare dal Team).
import { Replica, type Patch, type ReplicaState } from '../../../utils/sync/replica';
import type { SyncEngine } from '../../../utils/sync/engine';
import { SPECS, applyPatches, emptyOf, rowId, toRows, type CollSpec } from '../../../utils/sync/collections';

export type Choice = 'porta' | 'prendi';

export interface KeyValue {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem?(key: string): Promise<void>;
}

interface Entry {
  spec: CollSpec;
  value: unknown;
  ready: boolean;
  /** cambia l'elenco del contesto partendo da quello di adesso */
  set: (fn: (cur: unknown) => unknown) => void;
  /** dopo modifiche arrivate (giacenze dai movimenti) */
  after?: (patches: Patch[]) => void;
}

export interface BackupInfo { key: string; at: number; counts: Record<string, number>; why: string }

export interface HubStatus {
  /** il motore c'è (sono in un team con colleghi) */
  running: boolean;
  choice: Choice | null;
  /** tutti gli elenchi sono pronti per scegliere */
  ready: boolean;
  counts: Record<string, number>;
  backups: BackupInfo[];
  lastIn: number;
  lastOut: number;
  changesIn: number;
  changesOut: number;
}

const k = (space: string) => ({
  meta: `sync:v1:${space}:meta`,
  coll: (c: string) => `sync:v1:${space}:c:${c}`,
  choice: `sync:v1:${space}:choice`,
  backups: `sync:backups:${space}`,
});

/** Base delle righe di prima dell'unione: «porta» vince su «prendi» (D8). */
const RANK: Record<Choice, number> = { porta: 1, prendi: 0 };

export class Hub {
  private readonly entries = new Map<string, Entry>();
  private readonly listeners = new Set<() => void>();
  private readyWaiters: (() => void)[] = [];
  private store: KeyValue | null = null;
  private space = 'local';
  replica: Replica | null = null;
  engine: SyncEngine | null = null;
  choice: Choice | null = null;
  private backups: BackupInfo[] = [];
  private saveTimer: ReturnType<typeof setTimeout> | null = null;
  private lastIn = 0;
  private lastOut = 0;
  private changesIn = 0;
  private changesOut = 0;
  /** elenchi in cui la modifica arrivata è appena stata messa: la prossima differenza non riparte da qui */
  log: (m: string) => void = () => {};

  // -------------------------------------------------------------------------
  // Dai contesti
  // -------------------------------------------------------------------------
  register(name: string, set: Entry['set'], after?: Entry['after']): () => void {
    const spec = SPECS[name];
    if (!spec) return () => {};
    const prev = this.entries.get(name);
    const entry: Entry = { spec, value: prev?.value, ready: false, set, after };
    this.entries.set(name, entry);
    return () => { if (this.entries.get(name) === entry) this.entries.delete(name); };
  }

  /** L'elenco di un contesto è cambiato (o si è appena caricato). */
  update(name: string, value: unknown, ready: boolean): void {
    const e = this.entries.get(name);
    if (!e) return;
    e.value = value;
    const was = e.ready;
    e.ready = ready;
    if (ready && !was) this.checkReady();
    if (ready) this.diff(name);
  }

  private allReady(): boolean {
    return Object.keys(SPECS).every((n) => this.entries.get(n)?.ready);
  }

  private checkReady(): void {
    if (!this.allReady()) return;
    // il motore c'era già e la scelta pure: parte adesso che gli elenchi sono pronti
    if (this.engine && this.choice && !this.engine.enabled) {
      this.engine.enable();
      for (const name of Object.keys(SPECS)) this.diff(name);
    }
    const w = this.readyWaiters;
    this.readyWaiters = [];
    w.forEach((f) => f());
    this.emit();
  }

  /** Aspetta che tutti gli elenchi siano caricati (al massimo `ms`). */
  whenReady(ms = 15_000): Promise<boolean> {
    if (this.allReady()) return Promise.resolve(true);
    return new Promise((resolve) => {
      const t = setTimeout(() => resolve(this.allReady()), ms);
      this.readyWaiters.push(() => { clearTimeout(t); resolve(true); });
    });
  }

  /** La differenza tra l'elenco e la copia diventa modifiche che partono. */
  private diff(name: string): void {
    const e = this.entries.get(name);
    const replica = this.replica;
    if (!e || !e.ready || !replica || !this.choice || !this.engine?.enabled) return;
    const fresh = !replica.state.colls[name];
    const ops = replica.local(name, toRows(e.spec.shape, e.value), rowId, fresh ? { rank: RANK[this.choice] } : undefined);
    if (!ops.length) return;
    this.changesOut += ops.length;
    this.lastOut = Date.now();
    this.engine.pushLocal(ops);
    this.scheduleSave();
    this.emit();
  }

  // -------------------------------------------------------------------------
  // Dal motore
  // -------------------------------------------------------------------------
  /** Modifiche arrivate: nell'elenco del contesto, solo i campi arrivati. */
  patches(list: Patch[]): void {
    const by = new Map<string, Patch[]>();
    for (const p of list) { const l = by.get(p.c) ?? []; l.push(p); by.set(p.c, l); }
    for (const [name, ps] of by) {
      const e = this.entries.get(name);
      if (!e) continue;
      // la copia ha già i valori nuovi: l'elenco del contesto li prende, la differenza dopo non trova niente da mandare
      e.value = applyPatches(e.spec, e.value, ps);
      e.set((cur) => applyPatches(e.spec, cur, ps));
      try { e.after?.(ps); } catch { /* solo un ricalcolo */ }
    }
    this.changesIn += list.length;
    this.lastIn = Date.now();
    this.scheduleSave();
    this.emit();
  }

  // -------------------------------------------------------------------------
  // Avvio e scelta (dalla chat)
  // -------------------------------------------------------------------------
  /** Legge copia, scelta e copie di riserva di questo spazio. */
  async load(store: KeyValue, space: string, node: string, now: () => number): Promise<Replica> {
    this.store = store;
    this.space = space;
    const keys = k(space);
    let saved: ReplicaState | null = null;
    try {
      const meta = await store.getItem(keys.meta);
      if (meta) {
        const m = JSON.parse(meta) as Omit<ReplicaState, 'colls'> & { colls?: string[] };
        const colls: ReplicaState['colls'] = {};
        for (const c of m.colls ?? []) {
          const raw = await store.getItem(keys.coll(c));
          if (raw) colls[c] = JSON.parse(raw);
        }
        saved = { ...(m as unknown as ReplicaState), colls };
      }
    } catch (e) { this.log(`copia non letta: ${String(e)}`); saved = null; }
    this.replica = new Replica(node, now, saved);
    try {
      const c = await store.getItem(keys.choice);
      this.choice = c === 'porta' || c === 'prendi' ? c : null;
      const b = await store.getItem(keys.backups);
      this.backups = b ? JSON.parse(b) : [];
    } catch { this.choice = null; this.backups = []; }
    this.emit();
    return this.replica;
  }

  attach(engine: SyncEngine | null): void {
    this.engine = engine;
    if (engine && this.choice && this.allReady()) {
      engine.enable();
      for (const name of Object.keys(SPECS)) this.diff(name);
    }
    this.emit();
  }

  /** Il motore si ferma (uscita dal team, cambio di spazio, app chiusa). */
  detach(): void {
    void this.flush();
    this.engine = null;
    this.replica = null;
    this.emit();
  }

  /**
   * Prima unione: «porta» (i miei dati entrano nel team) o «prendi» (i miei prodotti e la Cronologia vanno nella copia
   * di riserva e arrivano quelli del team; le impostazioni restano, ma vincono quelle del team). Prima, sempre, la copia
   * di riserva di tutto. false se gli elenchi non sono ancora pronti o se ho già scelto.
   */
  async choose(choice: Choice): Promise<boolean> {
    if (this.choice || !this.store || !this.replica || !this.allReady()) return false;
    await this.backup(choice === 'porta' ? 'Prima dell\'unione col team' : 'Messi da parte all\'ingresso nel team');
    if (choice === 'prendi') {
      for (const [name, e] of this.entries) {
        if (e.spec.group !== 'inventory') continue;
        const empty = emptyOf(e.spec.shape);
        e.value = empty;
        e.set(() => empty);
      }
    }
    this.choice = choice;
    await this.store.setItem(k(this.space).choice, choice).catch(() => {});
    if (this.engine) {
      for (const name of Object.keys(SPECS)) this.forceDiff(name, choice);
      this.engine.enable();
    }
    this.scheduleSave();
    this.emit();
    return true;
  }

  /** La prima differenza dopo la scelta, anche se il motore non è ancora acceso (righe di base). */
  private forceDiff(name: string, choice: Choice): void {
    const e = this.entries.get(name);
    const replica = this.replica;
    if (!e || !replica || replica.state.colls[name]) return;
    replica.local(name, toRows(e.spec.shape, e.value), rowId, { rank: RANK[choice] });
  }

  /** Copia di riserva di tutti gli elenchi condivisi. */
  async backup(why: string): Promise<BackupInfo | null> {
    if (!this.store) return null;
    const at = Date.now();
    const key = `sync:backup:${this.space}:${at}`;
    const colls: Record<string, unknown> = {};
    const counts: Record<string, number> = {};
    for (const [name, e] of this.entries) {
      colls[name] = e.value;
      counts[name] = toRows(e.spec.shape, e.value).length;
    }
    try {
      await this.store.setItem(key, JSON.stringify({ at, why, colls }));
      const info = { key, at, counts, why };
      this.backups = [info, ...this.backups].slice(0, 10);
      await this.store.setItem(k(this.space).backups, JSON.stringify(this.backups));
      this.emit();
      return info;
    } catch (e) {
      this.log(`copia di riserva non riuscita: ${String(e)}`);
      return null;
    }
  }

  /**
   * Rimette gli elenchi di una copia di riserva. Nel team diventano modifiche nuove: arrivano anche ai colleghi.
   * `only`: solo questi elenchi (di solito l'inventario). Prima, una copia di riserva di com'è adesso.
   */
  async restore(key: string, only?: readonly string[]): Promise<boolean> {
    if (!this.store) return false;
    try {
      const raw = await this.store.getItem(key);
      if (!raw) return false;
      const saved = JSON.parse(raw) as { colls: Record<string, unknown> };
      await this.backup('Prima del ripristino');
      for (const [name, value] of Object.entries(saved.colls ?? {})) {
        if (only && !only.includes(name)) continue;
        const e = this.entries.get(name);
        if (!e || value === undefined) continue;
        e.set(() => value);
      }
      return true;
    } catch { return false; }
  }

  // -------------------------------------------------------------------------
  // Salvataggio e stato
  // -------------------------------------------------------------------------
  scheduleSave(): void {
    if (this.saveTimer) return;
    this.saveTimer = setTimeout(() => { this.saveTimer = null; void this.flush(); }, 1_500);
  }

  async flush(): Promise<void> {
    const replica = this.replica;
    const store = this.store;
    if (!replica || !store) return;
    if (this.saveTimer) { clearTimeout(this.saveTimer); this.saveTimer = null; }
    const keys = k(this.space);
    const dirty = [...replica.dirty];
    replica.dirty.clear();
    try {
      for (const c of dirty) {
        const coll = replica.state.colls[c];
        if (coll) await store.setItem(keys.coll(c), JSON.stringify(coll));
        else await store.removeItem?.(keys.coll(c));
      }
      const { colls, ...meta } = replica.state;
      await store.setItem(keys.meta, JSON.stringify({ ...meta, colls: Object.keys(colls) }));
      replica.dirtyMeta = false;
    } catch (e) {
      dirty.forEach((c) => replica.dirty.add(c));
      this.log(`copia non salvata: ${String(e)}`);
    }
  }

  status(): HubStatus {
    const counts: Record<string, number> = {};
    for (const [name, e] of this.entries) counts[name] = toRows(e.spec.shape, e.value).length;
    return {
      running: !!this.engine, choice: this.choice, ready: this.allReady(), counts, backups: this.backups,
      lastIn: this.lastIn, lastOut: this.lastOut, changesIn: this.changesIn, changesOut: this.changesOut,
    };
  }

  subscribe(f: () => void): () => void { this.listeners.add(f); return () => { this.listeners.delete(f); }; }
  private emit(): void { this.listeners.forEach((f) => { try { f(); } catch { /* niente */ } }); }
}

export const syncHub = new Hub();
