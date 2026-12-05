// Rete del team (NET1, mappa 5): il punto d'incontro tra gli elenchi dell'app (nei contesti React) e il motore della
// rete (`utils/sync/engine.ts`). I contesti stanno sopra la chat nell'albero dell'app, quindi si parlano attraverso
// questo oggetto unico invece che con un contesto React:
// - ogni contesto registra il suo elenco con `useShared` (`./useShared.ts`): il valore di adesso e come cambiarlo;
// - ogni volta che l'elenco cambia qui, la differenza con la copia diventa modifiche che partono (`Replica.local`);
// - le modifiche arrivate dai colleghi tornano nell'elenco del contesto (solo i campi arrivati).
// Il motore lo avvia la chat (`contexts/ChatContext.tsx`), che ha le strade (Wi-Fi e internet) e il team.
// PRIMA UNIONE (D8): finché questo telefono non ha scelto, niente entra e niente esce. Prima di unire, copia di riserva
// di tutti gli elenchi (si può ripristinare dal Team).
import { Replica, type Patch, type ReplicaState, type Row } from '../../../utils/sync/replica';
import type { ArrivalInfo, SyncEngine } from '../../../utils/sync/engine';
import type { WireLink } from '../../../utils/sync/wire';
import { NetMetrics, mono } from '../../../utils/sync/metrics';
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
  /**
   * Modifiche arrivate (o righe rimesse dalla copia) che l'elenco del contesto forse non ha ancora: React le mette al
   * render dopo, e intanto può arrivare l'elenco di un render di prima. La differenza le riapplica (è idempotente),
   * così una riga appena arrivata non sembra tolta qui e non parte come cancellazione verso il team.
   */
  pending: Pending[];
}

/** L'ultimo tocco sullo schermo (orologio `mono`): da lì parte la misura «dal tocco allo schermo» (mappa 6, V1). */
let lastTouch = 0;
export const markTouch = (): void => { lastTouch = mono(); };
/** Il tocco che ha portato a questa modifica, se è di poco fa. */
const touchMark = (now: number): number => (lastTouch && now - lastTouch < 3_000 ? lastTouch : now);

/** Una busta arrivata da misurare finché tutti i suoi elenchi la mostrano. */
interface Tracking { info: ArrivalInfo; setAt: number; left: number }

/** Quanto resta una modifica arrivata sotto controllo (in attesa nell'elenco, o tolta da un elenco vecchio). */
const PENDING_MS = 10_000;

interface Pending {
  patches: Patch[];
  until: number;
  /** l'elenco del contesto l'ha già mostrata */
  landed: boolean;
  /** la riga di prima (lo stesso oggetto): se torna lei, è un elenco vecchio, non una modifica fatta qui */
  before: Map<string, unknown>;
  /** misura della busta arrivata (una per busta, anche se tocca più elenchi) */
  track?: Tracking;
}

/** Indice dell'elenco (id → riga), fatto una volta per controllo: prima ogni modifica in attesa cercava la sua riga
 *  scorrendo tutto l'elenco (mappa 6, sospetto 6: con 5.000 prodotti e un carico continuo era il costo maggiore). */
type Index = Map<string, unknown>;
function indexOf(spec: CollSpec, value: unknown): Index {
  const m: Index = new Map();
  if (spec.shape === 'set') { if (Array.isArray(value)) for (const x of value) if (typeof x === 'string') m.set(x, x); }
  else if (spec.shape === 'list' && Array.isArray(value)) for (const r of value as Row[]) { const id = r ? rowId(r) : undefined; if (id && !m.has(id)) m.set(id, r); }
  return m;
}

/** La riga (o il testo, o l'oggetto unico) `id` nell'elenco, lo stesso oggetto. */
function rowIn(spec: CollSpec, value: unknown, id: string, index?: Index): unknown {
  if (spec.shape === 'doc') return value;
  if (index) return index.get(id);
  if (spec.shape === 'set') return Array.isArray(value) && value.includes(id) ? id : undefined;
  return Array.isArray(value) ? (value as Row[]).find((r) => r && rowId(r) === id) : undefined;
}

/** La modifica arrivata si vede già nell'elenco del contesto. */
function landed(spec: CollSpec, value: unknown, p: Patch, index?: Index): boolean {
  const same = (row: Row | undefined) => !!row
    && Object.keys(p.set).every((k) => k === 'id' || row[k] === p.set[k]) && p.unset.every((k) => !(k in row));
  if (spec.shape === 'doc') return p.del || same(value && typeof value === 'object' ? value as Row : undefined);
  if (spec.shape === 'set') return (index ? index.has(p.r) : Array.isArray(value) && value.includes(p.r)) !== p.del;
  const row = rowIn(spec, value, p.r, index) as Row | undefined;
  return p.del ? !row : same(row);
}

const rowPatch = (c: string, row: Row): Patch => ({ c, r: rowId(row)!, set: { ...row }, unset: [], del: false, row: { ...row } });

/** Come sta la rete adesso, per la schermata del titolare (dal motore avviato, `teamSync.ts`). */
export interface NetPeerView {
  id: string;
  /** strada diretta adesso, o il collega che fa da ponte */
  route: 'lan' | 'net' | null;
  bridge: string | null;
  rttLan: number | null;
  rttNet: number | null;
  /** si può provare dal cloud: internet acceso qui e il collega lo accetta, anche se adesso è sulla rete locale */
  net?: boolean;
  /** sentito dal cloud direttamente da lui nell'ultimo minuto: la prova dal cloud ha con chi parlare (5/12) */
  netLive?: boolean;
  lastHeard: number;
  lastData: number;
  /** come sta lui, detto da lui (ogni 30 s) */
  stats: { q: number[]; w: number; o: number; i: number; rt: [string, number, 0 | 1, number?][]; at: number; wl?: WireLink } | null;
  /** il ping verso di lui che gli ho detto nell'ultimo `have` (per il ping della coppia) */
  told?: { ms: number; via: 0 | 1; at: number } | null;
}
export interface NetView {
  peers: NetPeerView[];
  /** cornici in coda qui per corsia (Wi-Fi in uscita e in entrata, internet) e attesa della più vecchia */
  queues: number[];
  oldest: number;
  netQueue: number[];
  /** buste al secondo al massimo da internet per questo telefono, e il limite del piano per tutto il team */
  netRate: number;
  planRate: number;
  /** il freno di internet sta trattenendo buste */
  netHeld: boolean;
  /** foto che aspettano perché la rete è carica */
  photosWaiting: number;
  saturated: boolean;
  /** perché è satura, in parole */
  reason: string;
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
  restored: `sync:v1:${space}:restored`,
});

/** Ticket 59: chiave scritta dal ripristino di un backup completo (id dei prodotti del backup). */
export const restoredProductsKey = (space: string) => k(space).restored;

/** Base delle righe di prima dell'unione: «porta» vince su «prendi» (D8). */
const RANK: Record<Choice, number> = { porta: 1, prendi: 0 };

export class Hub {
  private readonly entries = new Map<string, Entry>();
  private readonly listeners = new Set<() => void>();
  /** elenchi già confrontati con la copia dopo l'avvio (righe della copia che mancano nell'elenco: si rimettono) */
  private readonly reconciled = new Set<string>();
  private readyWaiters: (() => void)[] = [];
  private store: KeyValue | null = null;
  private space = 'local';
  replica: Replica | null = null;
  engine: SyncEngine | null = null;
  /** prova di velocità (5/12): pacchetti che questo dispositivo manda a sé stesso attraverso il cloud; la mette la
   *  chat quando il cloud è collegato. Torna null se internet è spento qui. */
  cloudEcho: ((o: { count: number; size?: number; onEach?: (rtt: number | null) => void }) => Promise<(number | null)[] | null>) | null = null;
  choice: Choice | null = null;
  private backups: BackupInfo[] = [];
  /** ticket 59: prodotti appena rimessi da un backup completo: al primo confronto non tornano tra gli eliminati */
  private restoredIds = new Set<string>();
  private saveTimer: ReturnType<typeof setTimeout> | null = null;
  private lastIn = 0;
  private lastOut = 0;
  private changesIn = 0;
  private changesOut = 0;
  /** misure della rete su questo telefono (tempi per tappa, andata e ritorno, modifiche al secondo) */
  readonly metrics = new NetMetrics();
  /** come sta la rete adesso (null: motore fermo) e schermata della rete aperta o chiusa (misure più fitte) */
  view: (() => NetView) | null = null;
  monitor: ((on: boolean) => void) | null = null;
  log: (m: string) => void = () => {};

  // -------------------------------------------------------------------------
  // Dai contesti
  // -------------------------------------------------------------------------
  register(name: string, set: Entry['set'], after?: Entry['after']): () => void {
    const spec = SPECS[name];
    if (!spec) return () => {};
    const prev = this.entries.get(name);
    const entry: Entry = { spec, value: prev?.value, ready: false, set, after, pending: prev?.pending ?? [] };
    this.entries.set(name, entry);
    return () => { if (this.entries.get(name) === entry) this.entries.delete(name); };
  }

  /** L'elenco di un contesto è cambiato (o si è appena caricato). */
  update(name: string, value: unknown, ready: boolean): void {
    const e = this.entries.get(name);
    if (!e) return;
    e.value = value;
    if (e.pending.length) this.watchPending(e, value);
    const was = e.ready;
    e.ready = ready;
    if (ready && !was) this.checkReady();
    if (ready) this.diff(name);
  }

  /**
   * Una modifica appena fatta qui (salva, vendi, sposta...) parte subito, senza aspettare che React ridisegni e che
   * l'effetto di `useShared` porti l'elenco nuovo (mappa 6, V2: sul Poco erano 139 ms su 228). Quando poi l'effetto
   * arriva con lo stesso elenco, la copia ha già tutto e non riparte niente. Solo se l'elenco è già pronto.
   */
  now(name: string, value: unknown): void {
    if (this.entries.get(name)?.ready) this.update(name, value, true);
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
    if (!fresh && !this.reconciled.has(name)) this.reconcile(name, e, replica);
    const value = e.pending.length ? applyPatches(e.spec, e.value, e.pending.flatMap((b) => b.patches)) : e.value;
    const t0 = mono();
    const ops = replica.local(name, toRows(e.spec.shape, value), rowId, fresh ? { rank: RANK[this.choice] } : undefined);
    if (!ops.length) return;
    this.changesOut += ops.length;
    this.lastOut = Date.now();
    this.engine.pushLocal(ops, touchMark(t0));
    this.scheduleSave();
    this.emit();
  }

  /**
   * Primo confronto dopo l'avvio: righe che la copia ha e l'elenco no (l'app chiusa dopo aver salvato la copia e prima
   * dell'elenco) tornano nell'elenco invece di partire come cancellazioni.
   */
  private reconcile(name: string, e: Entry, replica: Replica): void {
    this.reconciled.add(name);
    if (e.spec.shape === 'doc') return;
    const have = new Set(toRows(e.spec.shape, e.value).map(rowId));
    let missing = replica.rows(name).filter((r) => !have.has(rowId(r)));
    // ticket 59: dopo il ripristino di un backup completo i prodotti del backup escono dagli «eliminati per sempre»
    // (come fa `restore`): la differenza li toglie anche ai colleghi, invece di rimetterli qui dalla copia
    if (name === 'deleted' && this.restoredIds.size) {
      missing = missing.filter((r) => !this.restoredIds.has(rowId(r) ?? ''));
      this.restoredIds.clear();
      void this.store?.removeItem?.(k(this.space).restored).catch(() => undefined);
    }
    if (!missing.length) return;
    this.log(`${name}: ${missing.length} righe della copia rimesse nell'elenco`);
    this.applyRemote(e, missing.map((r) => rowPatch(name, r)));
  }

  /**
   * L'elenco del contesto è cambiato mentre ci sono modifiche arrivate sotto controllo:
   * - se le mostra, sono a posto (restano sotto controllo fino alla scadenza);
   * - se le aveva mostrate e adesso c'è di nuovo la riga di prima (lo stesso oggetto) o la riga manca, è un elenco
   *   vecchio (un salvataggio partito da una copia di prima): si rimettono, invece di mandare al team il passo indietro;
   * - se la riga è un oggetto nuovo, è una modifica fatta qui dopo: vince lei.
   */
  private watchPending(e: Entry, value: unknown): void {
    const now = Date.now();
    const heal: Patch[] = [];
    let idx: Index | undefined;
    const index = () => (idx ??= indexOf(e.spec, value));
    e.pending = e.pending.filter((b) => {
      if (now >= b.until) return false;
      const all = b.patches.every((p) => landed(e.spec, value, p, index()));
      if (all) {
        if (!b.landed && b.track) this.measured(b.track);
        b.landed = true;
        return true;
      }
      if (!b.landed) return true;
      b.patches = b.patches.filter((p) => {
        if (landed(e.spec, value, p, index())) return true;
        const cur = rowIn(e.spec, value, p.r, index());
        const stale = p.del ? cur !== undefined && cur === b.before.get(p.r) : cur === undefined || cur === b.before.get(p.r);
        if (stale) heal.push(p);
        return stale;
      });
      return b.patches.length > 0;
    });
    if (!heal.length) return;
    this.log(`${e.spec.name}: ${heal.length} modifiche del team rimesse (elenco vecchio)`);
    e.value = applyPatches(e.spec, value, heal);
    e.set((cur) => applyPatches(e.spec, cur, heal));
  }

  /** Una busta arrivata è a video in tutti i suoi elenchi: tappe misurate (mappa 6, V1). */
  private measured(t: Tracking): void {
    t.left -= 1;
    if (t.left > 0) return;
    const { info } = t;
    const rtt = this.metrics.rtt(info.peer, info.via);
    this.metrics.addArrival({
      peer: info.peer, via: info.via, sender: info.sender, net: rtt === null ? null : rtt / 2,
      wait: info.started - info.arrived, open: info.opened - info.started, apply: info.applied - info.opened, screen: mono() - t.setAt, n: info.n,
    });
  }

  /** Modifiche nell'elenco del contesto (non partono: la copia le ha già). */
  private applyRemote(e: Entry, ps: Patch[], track?: Tracking): void {
    const before = new Map<string, unknown>();
    for (const p of ps) if (!before.has(p.r)) before.set(p.r, rowIn(e.spec, e.value, p.r));
    e.pending.push({ patches: ps, until: Date.now() + PENDING_MS, landed: false, before, track });
    e.value = applyPatches(e.spec, e.value, ps);
    e.set((cur) => applyPatches(e.spec, cur, ps));
  }

  // -------------------------------------------------------------------------
  // Dal motore
  // -------------------------------------------------------------------------
  /** Modifiche arrivate: nell'elenco del contesto, solo i campi arrivati. `info`: per misurare le tappe. */
  patches(list: Patch[], info?: ArrivalInfo): void {
    const by = new Map<string, Patch[]>();
    for (const p of list) { const l = by.get(p.c) ?? []; l.push(p); by.set(p.c, l); }
    const names = [...by.keys()].filter((n) => this.entries.has(n));
    const track: Tracking | undefined = info && names.length ? { info, setAt: mono(), left: names.length } : undefined;
    for (const [name, ps] of by) {
      const e = this.entries.get(name);
      if (!e) continue;
      // la copia ha già i valori nuovi: l'elenco del contesto li prende, la differenza dopo non trova niente da mandare
      this.applyRemote(e, ps, track);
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
    this.reconciled.clear();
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
    try {
      const r = await store.getItem(keys.restored);
      const ids = r ? JSON.parse(r) : [];
      this.restoredIds = new Set(Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string') : []);
    } catch { this.restoredIds = new Set(); }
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
    // senza copia di riserva non si unisce niente (con «prendi» i miei prodotti sparirebbero)
    if (!await this.backup(choice === 'porta' ? 'Prima dell\'unione col team' : 'Messi da parte all\'ingresso nel team')) return false;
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

  /**
   * Uscita dal team (decisione dell'utente del 2/12): i dati del team escono da questo telefono. Si svuotano gli elenchi
   * condivisi (prodotti, Cronologia, librerie, eliminati, posizioni, scaffali, campi, automazioni, contatti, tipi di
   * pelle); layout e GS1 restano com'erano (sono le impostazioni dello schermo, svuotarle romperebbe l'app). Via anche
   * la copia della rete, la scelta e le copie di riserva (contengono i dati del team).
   */
  async wipe(): Promise<void> {
    // prima si ferma tutto: gli elenchi svuotati non devono partire verso il team come cancellazioni
    if (this.engine) this.engine.enabled = false;
    this.choice = null;
    for (const e of this.entries.values()) {
      if (e.spec.shape === 'doc') continue;
      const empty = emptyOf(e.spec.shape);
      e.pending = [];
      e.value = empty;
      e.set(() => empty);
    }
    const replica = this.replica;
    if (replica) {
      for (const c of Object.keys(replica.state.colls)) replica.clear(c);
      replica.state.vec = {};
      replica.state.ahead = {};
      replica.state.journal = [];
      replica.dirtyMeta = true;
    }
    const store = this.store;
    if (store) {
      const keys = k(this.space);
      await store.removeItem?.(keys.choice).catch(() => undefined);
      for (const b of this.backups) await store.removeItem?.(b.key).catch(() => undefined);
      await store.removeItem?.(keys.backups).catch(() => undefined);
    }
    this.backups = [];
    await this.flush();
    this.emit();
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
      const all = [info, ...this.backups];
      this.backups = all.slice(0, 10);
      await this.store.setItem(k(this.space).backups, JSON.stringify(this.backups));
      for (const old of all.slice(10)) await this.store.removeItem?.(old.key).catch(() => undefined);
      this.emit();
      return info;
    } catch (e) {
      this.log(`copia di riserva non riuscita: ${String(e)}`);
      return null;
    }
  }

  /**
   * Rimette le righe di una copia di riserva, SENZA togliere niente: le righe della copia tornano (coi loro campi), quelle
   * che ci sono adesso e non erano nella copia restano. Nel team diventano modifiche nuove: arrivano anche ai colleghi.
   * I prodotti rimessi escono dagli «eliminati per sempre». `only`: solo questi elenchi (di solito l'inventario).
   * Prima, una copia di riserva di com'è adesso (se non riesce, niente ripristino).
   */
  async restore(key: string, only?: readonly string[]): Promise<boolean> {
    if (!this.store) return false;
    try {
      const raw = await this.store.getItem(key);
      if (!raw) return false;
      const saved = JSON.parse(raw) as { colls: Record<string, unknown> };
      if (!await this.backup('Prima del ripristino')) return false;
      const back = new Set<string>();
      for (const [name, value] of Object.entries(saved.colls ?? {})) {
        if (only && !only.includes(name)) continue;
        const e = this.entries.get(name);
        if (!e || value === undefined || e.spec.shape !== 'list') continue;
        const ps = toRows('list', value).map((r) => rowPatch(name, r));
        if (!ps.length) continue;
        if (name === 'products') ps.forEach((p) => back.add(p.r));
        // modifiche fatte qui: l'elenco cambia e la differenza le manda al team
        e.set((cur) => applyPatches(e.spec, cur, ps));
      }
      const del = this.entries.get('deleted');
      if (del && back.size) del.set((cur) => (Array.isArray(cur) ? cur.filter((id) => !back.has(id as string)) : cur));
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

  /** L'elenco di un contesto com'è adesso (per cercare le foto che mancano). */
  valueOf(name: string): unknown { return this.entries.get(name)?.value; }

  /**
   * La rete del team tiene gli elenchi (motore avviato e scelta fatta): il vecchio cloud dell'inventario continua a
   * ricevere la copia ma non riscrive più gli elenchi interi, sennò una sua copia vecchia diventa una modifica nuova.
   */
  ownsLists(): boolean { return !!this.engine && !!this.choice; }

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
