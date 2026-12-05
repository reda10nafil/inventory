// Rete del team (NET1, mappa 5): avvia il motore dei dati (`utils/sync/engine.ts`) accanto alla chat, con le sue
// stesse strade e lo stesso team. Sta qui e non in `contexts/ChatContext.tsx` perché la chat cambia spesso: lì restano
// poche righe (crea, passa le buste, battito, ferma).
// - Strade: prima il Wi-Fi del negozio (cornici 'sync' a corsie); internet solo tra due persone col permesso del
//   titolare (`netLink`) e se l'altro si è sentito da poco (se no la busta si perde nel vuoto: la recupera il giro).
// - Le foto e gli invii grossi (corsia 3) solo sul Wi-Fi.
// - Ingresso (decisione dell'utente del 2/12, mappa 6 A1): un team è un'azienda, un account con più telefoni. Il
//   titolare porta i suoi dati; chiunque altro prende quelli del team da solo (i suoi vanno prima in una copia di
//   riserva). Nessuna scelta da fare.
// - Uscita: chi viene tolto dal team perde i dati del team su questo telefono (`Hub.wipe`), copie di riserva comprese.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import * as ExpoFS from 'expo-file-system/legacy';
import { SyncEngine, nodeOf, type FileStream, type Route, type Via } from '../../../utils/sync/engine';
import { isAppFileUri } from '../../../utils/sync/wire';
import { isVideoUri } from '../../../utils/photos';
import { LANE, type Lane } from '../../../utils/sync/lanes';
import type { Patch } from '../../../utils/sync/replica';
import type { AnyEnvelope, Envelope, PeerId } from '../../../utils/chat/types';
import { wireEnvelope } from '../../../utils/chat/wire';
import { ONLINE_MS, type ChatEngine } from '../../../utils/chat/engine';
import { activeMembers, isActiveMember, isOwner, netLink } from '../../../utils/chat/team';
import { inboxTopic } from '../../../utils/chat/crypto';
import { systemRandom } from '../chat/identity';
import type { ChatTransport } from '../chat/broadcastTransport';
import type { LanTransport } from '../chat/lanTransport';
import { syncHub, type NetView } from './hub';
import { logEvent } from '../../../utils/activityLogCore';
import { phoneBench } from './phoneBench';
import { wifiLink } from './wifiInfo';
import { wireLinkOf } from '../../../utils/sync/speedReport';
import { shortId, viaText } from '../../../utils/sync/trace';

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
  receiveLan(env: AnyEnvelope, arrived?: number): void;
  /** ogni 30 s (col battito) e quando cambia qualcosa nel team o nelle strade */
  tick(): void;
  refresh(): void;
  /** internet si è (ri)collegato o l'app è tornata davanti: «ci sono» a tutto il team, subito */
  hello(): void;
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
/** Supabase conta una busta mandata in broadcast come 1 messaggio mandato più 1 per chi la riceve: ogni telefono ascolta
 *  solo il suo indirizzo, quindi ogni busta vale 2 (documentazione «Manage Realtime Messages usage», 2/12). */
const MSGS_PER_POST = 2;
/** Ogni quanto si misura l'andata e ritorno con la schermata della rete aperta. */
const MONITOR_PING_MS = 3_000;
/** Rete carica (mappa 6, S1): cornici in coda (schede, chat, recupero) o attesa della più vecchia oltre queste soglie. */
const BUSY_QUEUE = 200;
const BUSY_WAIT_MS = 1_000;

/** Cartella dell'app (`file:///data/user/0/<app>/`): le foto stanno sotto `files/` o `cache/`, uguale sui due telefoni. */
function appRoot(): string | null {
  const doc = (ExpoFS as { documentDirectory?: string | null }).documentDirectory;
  const m = typeof doc === 'string' ? /^(file:\/\/\/.+\/)files\/$/.exec(doc) : null;
  return m ? m[1] : null;
}

/**
 * Video (4/12): lettura e scrittura a pezzi con i `File` di expo-file-system 19 (byte, senza base64), così un video
 * non sta mai intero in memoria. Chi scrive usa «<file>.part» e lo sposta al suo posto quando ha tutti i pezzi.
 */
function videoStream(ok: (u: unknown) => u is string): FileStream | undefined {
  let FileClass: any = null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    FileClass = require('expo-file-system').File;
  } catch { return undefined; }
  if (typeof FileClass !== 'function') return undefined;
  return {
    openRead: async (u) => {
      if (!ok(u)) return null;
      try {
        const file = new FileClass(u);
        if (!file.exists) return null;
        const handle = file.open();
        const size = typeof handle.size === 'number' ? handle.size : file.size;
        return { size, read: (length: number) => handle.readBytes(length), close: () => { try { handle.close(); } catch { /* già chiuso */ } } };
      } catch { return null; }
    },
    openWrite: async (u) => {
      if (!ok(u)) return null;
      try {
        await ExpoFS.makeDirectoryAsync(u.slice(0, u.lastIndexOf('/')), { intermediates: true }).catch(() => undefined);
        const temp = new FileClass(`${u}.part`);
        if (temp.exists) temp.delete();
        temp.create();
        const handle = temp.open();
        let closed = false;
        const close = () => { if (!closed) { closed = true; try { handle.close(); } catch { /* già chiuso */ } } };
        return {
          write: (bytes: Uint8Array) => handle.writeBytes(bytes),
          finish: async () => {
            close();
            try {
              const dest = new FileClass(u);
              if (dest.exists) dest.delete();
              temp.move(dest);
              return true;
            } catch { return false; }
          },
          abort: () => { close(); try { if (temp.exists) temp.delete(); } catch { /* niente */ } },
        };
      } catch { return null; }
    },
  };
}

/** Leggere e scrivere le foto dell'app (T9). Sul web non ci sono file del telefono. */
function appFiles(): { read(u: string): Promise<string | null>; write(u: string, d: string): Promise<boolean>; has(u: string): Promise<boolean>; ok(u: unknown): u is string; stream?: FileStream } | undefined {
  const root = Platform.OS === 'web' ? null : appRoot();
  if (!root) return undefined;
  const ok = (u: unknown): u is string => isAppFileUri(u) && u.startsWith(root);
  const has = async (u: string) => { try { return !!(await ExpoFS.getInfoAsync(u)).exists; } catch { return false; } };
  return {
    ok,
    has,
    stream: videoStream(ok),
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

  /** La rete è carica? Code di schede, chat e recupero lunghe, o il freno di internet che trattiene. */
  const busy = (): { on: boolean; reason: string } => {
    const lanQ = d.lan()?.queues();
    const netQ = d.transport.queue.sizes();
    const urgent = [0, 1, 2, 3, 4].reduce((n, i) => n + (lanQ?.out[i] ?? 0) + (lanQ?.in[i] ?? 0) + (netQ[i] ?? 0), 0);
    const oldest = Math.max(lanQ?.oldest ?? 0, d.transport.queue.oldest());
    if (d.transport.queue.saturated()) return { on: true, reason: 'internet al limite di velocità: le buste aspettano il loro turno' };
    if (urgent > BUSY_QUEUE) return { on: true, reason: `${urgent} pacchetti in coda` };
    if (oldest > BUSY_WAIT_MS) return { on: true, reason: `un pacchetto aspetta da ${(oldest / 1000).toFixed(1)} s` };
    return { on: false, reason: '' };
  };

  const files = appFiles();
  // foto che mancano qui: si chiedono sul Wi-Fi (una volta per apertura; il motore riprova da solo)
  const checked = new Set<string>();
  // `from`: chi ha mandato il prodotto (di solito ha la foto, si chiede prima a lui)
  const checkPhotos = (uris: string[], from?: PeerId) => {
    if (!files) return;
    for (const u of uris) {
      if (checked.has(u) || !files.ok(u)) continue;
      checked.add(u);
      void files.has(u).then((there) => { if (!there && !stopped) engine.wantFile(u, from); });
    }
  };
  const onPatches = (p: Patch[], info?: Parameters<typeof syncHub.patches>[1]) => {
    syncHub.patches(p, info);
    checkPhotos(photosOf(p.filter((x) => x.c === 'products').map((x) => x.set)), info?.peer);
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
    send: (peer: PeerId, env: AnyEnvelope, lane: Lane) => {
      if (d.lan()?.sendSync(peer, env, lane)) return true;
      // le foto intere da internet passano dall'archivio online, non da qui
      if (lane === LANE.media || !d.netUsable() || !chat.netOk(peer, 'msg')) return false;
      return d.transport.post(inboxTopic(peer), wireEnvelope(env), 'sync', lane);
    },
    // prova di velocità (3/12): solo sulla strada chiesta
    sendVia: (peer: PeerId, env: AnyEnvelope, lane: Lane, via: Via, http?: boolean) => {
      if (via === 'lan') return !!d.lan()?.sendSync(peer, env, lane);
      if (!d.netUsable() || !chat.netOk(peer, 'msg')) return false;
      return d.transport.post(inboxTopic(peer), wireEnvelope(env), 'sync', lane, http);
    },
    metrics: syncHub.metrics,
    stats: () => {
      const lanQ = d.lan()?.queues();
      const netQ = d.transport.queue.sizes();
      const q = [0, 1, 2, 3, 4, 5].map((i) => (lanQ?.out[i] ?? 0) + (lanQ?.in[i] ?? 0) + (netQ[i] ?? 0));
      // il mio collegamento Wi-Fi, per la prova di velocità dei colleghi (4/12 notte; le app di prima lo ignorano)
      const wl = wireLinkOf(wifiLink());
      return { q, w: Math.round(Math.max(lanQ?.oldest ?? 0, d.transport.queue.oldest())), ...(wl && { wl }) };
    },
    // rete carica: le foto aspettano (alleggerimento automatico, mappa 6)
    busy: () => busy().on,
    // le modifiche fatte nello stesso giro di React (scheda e Cronologia) partono in una busta sola
    defer: (fn) => { if (typeof queueMicrotask === 'function') queueMicrotask(fn); else void Promise.resolve().then(fn); },
    chatNetOk: (a, b) => netLink(chat.state.team, a, b, Date.now()),
    onPatches,
    files,
    // pezzi in coda nella corsia delle foto del Wi-Fi: un video si legge dal disco solo quando c'è posto (4/12)
    mediaBacklog: () => d.lan()?.queues().out[LANE.media] ?? 0,
    onFile: (u) => d.log?.(`${isVideoUri(u) ? 'video' : 'foto'} arrivato sul Wi-Fi: ${u.slice(-32)}`),
    onChat: (env, via: Via) => chat.receive(env, via),
    changed: () => syncHub.scheduleSave(),
    log: d.log,
    // registro attività (3/12): cambi che partono e che arrivano, con dispositivo, strada e ritardo
    trace: (m) => logEvent('team', m),
    // prova di velocità di un collega: quanto costa una busta qui (4/12)
    bench: phoneBench,
  });

  // strade di prima: chi è appena diventato raggiungibile riceve subito il «cosa hai?»
  const routes = new Map<PeerId, Route>();
  /** registro: la strada verso un collega è cambiata (anche la prima volta) */
  const noteRoute = (peer: PeerId, r: Route) => {
    if (routes.has(peer) ? routes.get(peer) === r : r === null) return;
    logEvent('team', `strada verso ${shortId(peer)}: ${viaText(routes.get(peer) ?? null)} → ${viaText(r)}`);
  };
  let refreshedAt = 0;
  const refresh = (force = false) => {
    if (stopped) return;
    const now = Date.now();
    if (!force && now - refreshedAt < 2_000) return;
    refreshedAt = now;
    for (const peer of members()) {
      const r = route(peer);
      noteRoute(peer, r);
      if (r && routes.get(peer) !== r) engine.linkUp(peer);
      routes.set(peer, r);
    }
  };

  // Ingresso automatico (anche più tardi: il team può nascere dopo l'avvio). Uscita: tolto dal team dal titolare
  // (`team.left`, segnale esplicito del suo elenco) → i dati del team escono da questo telefono.
  let choosing = false;
  const autoChoose = async () => {
    if (stopped || choosing || !syncHub.status().ready) return;
    const team = chat.state.team;
    if (syncHub.choice && team?.left && team.owner !== chat.id) {
      choosing = true;
      try { d.log?.('tolto dal team: i dati del team escono da questo telefono'); await syncHub.wipe(); } finally { choosing = false; }
      return;
    }
    if (syncHub.choice || !team || !isActiveMember(team, chat.id)) return;
    choosing = true;
    try {
      await syncHub.choose(isOwner(team, chat.id) ? 'porta' : 'prendi');
    } finally { choosing = false; }
  };

  const ready = await syncHub.whenReady(60_000);
  if (stopped) return null;
  if (!ready) d.log?.('elenchi non pronti: la rete dei dati parte appena lo sono');
  syncHub.attach(engine);
  await autoChoose();
  // «ci sono» a tutti subito: chi mi sente da internet risponde, e la strada c'è senza aspettare il giro di 30 s
  engine.hello();
  refresh(true);
  checkPhotos(photosOf(syncHub.valueOf('products')));

  const api: TeamSync = {
    receiveNet: (raw) => { if (stopped) return; heardNet(raw); engine.receive(raw, 'net'); },
    heardNet,
    receiveLan: (env, arrived) => { if (!stopped) engine.receive(env, 'lan', arrived); },
    tick: () => { if (stopped) return; void autoChoose(); refresh(true); engine.tick(); },
    refresh: () => refresh(false),
    hello: () => { if (stopped) return; logEvent('team', 'ci sono: vettore a tutto il team'); engine.hello(); refresh(true); },
    linkUp: (peer) => { if (stopped) return; const r = route(peer); noteRoute(peer, r); routes.set(peer, r); engine.linkUp(peer); },
    flush: () => syncHub.flush(),
    relay: (peer, env, chatNet) => (stopped ? Promise.resolve(false) : engine.relay(peer, env, chatNet)),
    netAlive,
    viaBridge: (peer) => (stopped ? null : engine.viaBridge(peer)),
    netRate: () => {
      // il margine del piano si divide tra i telefoni del team che usano internet adesso (io compreso)
      const onNet = 1 + members().filter((p) => route(p) === 'net').length;
      return Math.max(5, Math.floor((PLAN_MSGS_PER_SEC * NET_SHARE) / MSGS_PER_POST / onNet));
    },
    setMonitor: (on) => {
      if (monitor) { clearInterval(monitor); monitor = null; }
      if (on && !stopped) { engine.ping(); monitor = setInterval(() => { if (!stopped) engine.ping(); }, MONITOR_PING_MS); }
    },
    routeOf: (peer) => route(peer),
    stop: () => {
      stopped = true;
      if (monitor) clearInterval(monitor);
      monitor = null;
      syncHub.view = null;
      syncHub.monitor = null;
      syncHub.detach();
    },
  };
  syncHub.view = (): NetView => {
    const m = syncHub.metrics;
    const lanQ = d.lan()?.queues();
    const netQ = d.transport.queue.sizes();
    const b = busy();
    return {
      peers: members().map((id) => {
        const r = route(id);
        const ps = m.peerStats.get(id);
        return {
          id, route: r, bridge: r ? null : engine.viaBridge(id),
          rttLan: m.rtt(id, 'lan'), rttNet: m.rtt(id, 'net'),
          net: d.netUsable() && chat.netOk(id, 'msg'),
          netLive: netAlive(id),
          lastHeard: m.lastHeard.get(id) ?? 0, lastData: m.lastData.get(id) ?? 0,
          stats: ps ? { ...ps.st, at: ps.at } : null,
          told: m.told.get(id) ?? null,
        };
      }),
      queues: [0, 1, 2, 3, 4, 5].map((i) => (lanQ?.out[i] ?? 0) + (lanQ?.in[i] ?? 0) + (netQ[i] ?? 0)),
      oldest: Math.max(lanQ?.oldest ?? 0, d.transport.queue.oldest()),
      netQueue: netQ,
      netRate: api.netRate(),
      planRate: PLAN_MSGS_PER_SEC,
      netHeld: d.transport.queue.saturated(),
      photosWaiting: engine.filesWanted,
      saturated: b.on,
      reason: b.reason,
    };
  };
  syncHub.monitor = (on) => api.setMonitor(on);
  return api;
}
