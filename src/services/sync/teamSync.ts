// Rete del team (NET1, mappa 5): avvia il motore dei dati (`utils/sync/engine.ts`) accanto alla chat, con le sue
// stesse strade e lo stesso team. Sta qui e non in `contexts/ChatContext.tsx` perché la chat cambia spesso: lì restano
// poche righe (crea, passa le buste, battito, ferma).
// - Strade: prima il Wi-Fi del negozio (cornici 'sync' a corsie); internet solo tra due persone col permesso del
//   titolare (`netLink`) e se l'altro si è sentito da poco (se no la busta si perde nel vuoto: la recupera il giro).
// - Le foto e gli invii grossi (corsia 3) solo sul Wi-Fi.
// - Prima unione (D8): il titolare porta i suoi dati; chi entra con l'inventario vuoto prende quello del team; gli
//   altri scelgono dalla scheda Team.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import * as ExpoFS from 'expo-file-system/legacy';
import { SyncEngine, nodeOf, type Route, type Via } from '../../../utils/sync/engine';
import { isAppFileUri } from '../../../utils/sync/wire';
import { LANE, type Lane } from '../../../utils/sync/lanes';
import type { Patch } from '../../../utils/sync/replica';
import type { Envelope, PeerId } from '../../../utils/chat/types';
import { ONLINE_MS, type ChatEngine } from '../../../utils/chat/engine';
import { activeMembers, isActiveMember, isOwner, netLink } from '../../../utils/chat/team';
import { inboxTopic } from '../../../utils/chat/crypto';
import { systemRandom } from '../chat/identity';
import type { ChatTransport } from '../chat/broadcastTransport';
import type { LanTransport } from '../chat/lanTransport';
import { syncHub } from './hub';

export interface TeamSyncDeps {
  secretKey: string;
  space: string;
  chat: ChatEngine;
  lan: () => LanTransport | null;
  transport: ChatTransport;
  /** internet acceso su questo telefono e collegato adesso */
  netUsable: () => boolean;
  log?: (m: string) => void;
}

export interface TeamSync {
  /** una busta 'sync' arrivata da internet */
  receiveNet(raw: unknown): void;
  /** una busta della chat arrivata da internet (conta per «si sente da internet») */
  heardNet(raw: unknown): void;
  /** una cornice 'sync' arrivata dal Wi-Fi (`arrived`: quando sono arrivati i byte, orologio `mono`) */
  receiveLan(env: Envelope, arrived?: number): void;
  /** ogni 30 s (col battito) e quando cambia qualcosa nel team o nelle strade */
  tick(): void;
  refresh(): void;
  /** il Wi-Fi verso un collega si è appena aperto */
  linkUp(peer: PeerId): void;
  /** salva subito la copia (app in secondo piano) */
  flush(): Promise<void>;
  /** strada per la chat quando la diretta manca: true se la busta è partita verso un ponte */
  relay(peer: PeerId, env: Envelope, chatNet: boolean): Promise<boolean>;
  /** il collega si è sentito su internet da poco */
  netAlive(peer: PeerId): boolean;
  /** un collega raggiungibile solo tramite ponte: chi fa da ponte */
  viaBridge(peer: PeerId): PeerId | null;
  /** buste al secondo che questo telefono può mandare da internet adesso (freno sotto il limite del piano) */
  netRate(): number;
  /** schermata della rete aperta: misure di andata e ritorno ogni pochi secondi (chiusa: col giro di 30 s) */
  setMonitor(on: boolean): void;
  /** strada diretta adesso verso un collega */
  routeOf(peer: PeerId): Route;
  stop(): void;
}

/** Messaggi al secondo di Supabase Realtime per tutto il progetto, piano Free (documentazione, 2/12), e la parte che
 *  la rete del team si prende (il resto resta di margine). */
export const PLAN_MSGS_PER_SEC = 100;
const NET_SHARE = 0.8;
/** Ogni quanto si misura l'andata e ritorno con la schermata della rete aperta. */
const MONITOR_PING_MS = 3_000;

/** Cartella dell'app (`file:///data/user/0/<app>/`): le foto stanno sotto `files/` o `cache/`, uguale sui due telefoni. */
function appRoot(): string | null {
  const doc = (ExpoFS as { documentDirectory?: string | null }).documentDirectory;
  const m = typeof doc === 'string' ? /^(file:\/\/\/.+\/)files\/$/.exec(doc) : null;
  return m ? m[1] : null;
}

/** Leggere e scrivere le foto dell'app (T9). Sul web non ci sono file del telefono. */
function appFiles(): { read(u: string): Promise<string | null>; write(u: string, d: string): Promise<boolean>; has(u: string): Promise<boolean>; ok(u: unknown): u is string } | undefined {
  const root = Platform.OS === 'web' ? null : appRoot();
  if (!root) return undefined;
  const ok = (u: unknown): u is string => isAppFileUri(u) && u.startsWith(root);
  const has = async (u: string) => { try { return !!(await ExpoFS.getInfoAsync(u)).exists; } catch { return false; } };
  return {
    ok,
    has,
    read: async (u) => (ok(u) && await has(u) ? ExpoFS.readAsStringAsync(u, { encoding: ExpoFS.EncodingType.Base64 }) : null),
    write: async (u, d) => {
      if (!ok(u)) return false;
      try {
        await ExpoFS.makeDirectoryAsync(u.slice(0, u.lastIndexOf('/')), { intermediates: true }).catch(() => undefined);
        await ExpoFS.writeAsStringAsync(u, d, { encoding: ExpoFS.EncodingType.Base64 });
        return true;
      } catch { return false; }
    },
  };
}

/** Le foto (file dell'app) di un elenco di prodotti. */
function photosOf(products: unknown): string[] {
  if (!Array.isArray(products)) return [];
  const out: string[] = [];
  for (const p of products) {
    const images = p && typeof p === 'object' ? (p as { images?: unknown }).images : undefined;
    if (Array.isArray(images)) for (const u of images) if (typeof u === 'string' && u.startsWith('file:')) out.push(u);
  }
  return out;
}

/** Inventario vuoto qui: niente da perdere, si prende quello del team. */
function inventoryEmpty(): boolean {
  const c = syncHub.status().counts;
  return !c.products && !c.timeline;
}

export async function startTeamSync(d: TeamSyncDeps): Promise<TeamSync | null> {
  const chat = d.chat;
  const replica = await syncHub.load(AsyncStorage, d.space, nodeOf(chat.id), Date.now);
  syncHub.log = (m) => d.log?.(m);
  let stopped = false;
  let monitor: ReturnType<typeof setInterval> | null = null;

  // «si sente da internet» solo se una busta è arrivata da internet direttamente da lui: chi arriva tramite un ponte
  // aggiorna «visto da poco» nella chat ma non è raggiungibile da internet (Poco con internet spento nell'app)
  const netHeard = new Map<PeerId, number>();
  const heardNet = (raw: unknown): void => {
    const f = raw && typeof raw === 'object' ? (raw as { f?: unknown }).f : undefined;
    if (typeof f === 'string' && f !== chat.id) netHeard.set(f, Date.now());
  };
  const netAlive = (peer: PeerId): boolean => {
    const heard = netHeard.get(peer);
    return !!heard && Date.now() - heard < ONLINE_MS;
  };
  const route = (peer: PeerId): Route => {
    if (d.lan()?.isLinked(peer)) return 'lan';
    if (d.netUsable() && chat.netOk(peer, 'msg') && netAlive(peer)) return 'net';
    return null;
  };
  const members = (): PeerId[] => {
    const team = chat.state.team;
    if (!isActiveMember(team, chat.id)) return [];
    return activeMembers(team).map((m) => m.id).filter((id) => id !== chat.id);
  };

  const files = appFiles();
  // foto che mancano qui: si chiedono sul Wi-Fi (una volta per apertura; il motore riprova da solo)
  const checked = new Set<string>();
  const checkPhotos = (uris: string[]) => {
    if (!files) return;
    for (const u of uris) {
      if (checked.has(u) || !files.ok(u)) continue;
      checked.add(u);
      void files.has(u).then((there) => { if (!there && !stopped) engine.wantFile(u); });
    }
  };
  const onPatches = (p: Patch[], info?: Parameters<typeof syncHub.patches>[1]) => {
    syncHub.patches(p, info);
    checkPhotos(photosOf(p.filter((x) => x.c === 'products').map((x) => x.set)));
  };

  const engine = new SyncEngine({
    secretKey: d.secretKey,
    myId: chat.id,
    now: Date.now,
    random: systemRandom,
    replica,
    members,
    canWrite: (peer) => {
      const team = chat.state.team;
      return isActiveMember(team, peer) && team!.members[peer].role !== 'lettura';
    },
    route,
    send: (peer: PeerId, env: Envelope, lane: Lane) => {
      if (d.lan()?.sendSync(peer, env, lane)) return true;
      // le foto intere da internet passano dall'archivio online, non da qui
      if (lane === LANE.media || !d.netUsable() || !chat.netOk(peer, 'msg')) return false;
      return d.transport.post(inboxTopic(peer), env, 'sync', lane);
    },
    metrics: syncHub.metrics,
    stats: () => {
      const lanQ = d.lan()?.queues();
      const netQ = d.transport.queue.sizes();
      const q = [0, 1, 2, 3, 4, 5].map((i) => (lanQ?.out[i] ?? 0) + (lanQ?.in[i] ?? 0) + (netQ[i] ?? 0));
      return { q, w: Math.round(Math.max(lanQ?.oldest ?? 0, d.transport.queue.oldest())) };
    },
    // le modifiche fatte nello stesso giro di React (scheda e Cronologia) partono in una busta sola
    defer: (fn) => { if (typeof queueMicrotask === 'function') queueMicrotask(fn); else void Promise.resolve().then(fn); },
    chatNetOk: (a, b) => netLink(chat.state.team, a, b, Date.now()),
    onPatches,
    files,
    onFile: (u) => d.log?.(`foto arrivata sul Wi-Fi: ${u.slice(-32)}`),
    onChat: (env, via: Via) => chat.receive(env, via),
    changed: () => syncHub.scheduleSave(),
    log: d.log,
  });

  // strade di prima: chi è appena diventato raggiungibile riceve subito il «cosa hai?»
  const routes = new Map<PeerId, Route>();
  let refreshedAt = 0;
  const refresh = (force = false) => {
    if (stopped) return;
    const now = Date.now();
    if (!force && now - refreshedAt < 2_000) return;
    refreshedAt = now;
    for (const peer of members()) {
      const r = route(peer);
      if (r && routes.get(peer) !== r) engine.linkUp(peer);
      routes.set(peer, r);
    }
  };

  // prima unione automatica dove non c'è niente da decidere (anche più tardi: il team può nascere dopo l'avvio)
  let choosing = false;
  const autoChoose = async () => {
    if (stopped || choosing || syncHub.choice || !syncHub.status().ready) return;
    const team = chat.state.team;
    if (!team || !isActiveMember(team, chat.id)) return;
    choosing = true;
    try {
      if (isOwner(team, chat.id)) await syncHub.choose('porta');
      else if (inventoryEmpty()) await syncHub.choose('prendi');
    } finally { choosing = false; }
  };

  const ready = await syncHub.whenReady(60_000);
  if (stopped) return null;
  if (!ready) d.log?.('elenchi non pronti: la rete dei dati parte appena lo sono');
  syncHub.attach(engine);
  await autoChoose();
  refresh(true);
  checkPhotos(photosOf(syncHub.valueOf('products')));

  return {
    receiveNet: (raw) => { if (stopped) return; heardNet(raw); engine.receive(raw, 'net'); },
    heardNet,
    receiveLan: (env, arrived) => { if (!stopped) engine.receive(env, 'lan', arrived); },
    tick: () => { if (stopped) return; void autoChoose(); refresh(true); engine.tick(); },
    refresh: () => refresh(false),
    linkUp: (peer) => { if (stopped) return; routes.set(peer, route(peer)); engine.linkUp(peer); },
    flush: () => syncHub.flush(),
    relay: (peer, env, chatNet) => (stopped ? Promise.resolve(false) : engine.relay(peer, env, chatNet)),
    netAlive,
    viaBridge: (peer) => (stopped ? null : engine.viaBridge(peer)),
    netRate: () => {
      // il margine del piano si divide tra i telefoni del team che usano internet adesso (io compreso)
      const onNet = 1 + members().filter((p) => route(p) === 'net').length;
      return Math.max(5, Math.floor((PLAN_MSGS_PER_SEC * NET_SHARE) / onNet));
    },
    setMonitor: (on) => {
      if (monitor) { clearInterval(monitor); monitor = null; }
      if (on && !stopped) { engine.ping(); monitor = setInterval(() => { if (!stopped) engine.ping(); }, MONITOR_PING_MS); }
    },
    routeOf: (peer) => route(peer),
    stop: () => { stopped = true; if (monitor) clearInterval(monitor); monitor = null; syncHub.detach(); },
  };
}
