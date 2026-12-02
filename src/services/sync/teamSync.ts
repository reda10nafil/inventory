// Rete del team (NET1, mappa 5): avvia il motore dei dati (`utils/sync/engine.ts`) accanto alla chat, con le sue
// stesse strade e lo stesso team. Sta qui e non in `contexts/ChatContext.tsx` perché la chat cambia spesso: lì restano
// poche righe (crea, passa le buste, battito, ferma).
// - Strade: prima il Wi-Fi del negozio (cornici 'sync' a corsie); internet solo tra due persone col permesso del
//   titolare (`netLink`) e se l'altro si è sentito da poco (se no la busta si perde nel vuoto: la recupera il giro).
// - Le foto e gli invii grossi (corsia 3) solo sul Wi-Fi.
// - Prima unione (D8): il titolare porta i suoi dati; chi entra con l'inventario vuoto prende quello del team; gli
//   altri scelgono dalla scheda Team.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { SyncEngine, nodeOf, type Route, type Via } from '../../../utils/sync/engine';
import type { Lane } from '../../../utils/sync/wire';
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
  /** una cornice 'sync' arrivata dal Wi-Fi */
  receiveLan(env: Envelope): void;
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
  stop(): void;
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

  const netAlive = (peer: PeerId): boolean => {
    const seen = chat.state.contacts[peer]?.seenAt;
    return !!seen && Date.now() - seen < ONLINE_MS;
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
      if (lane === 3 || !d.netUsable() || !chat.netOk(peer, 'msg')) return false;
      return d.transport.post(inboxTopic(peer), env, 'sync');
    },
    chatNetOk: (a, b) => netLink(chat.state.team, a, b, Date.now()),
    onPatches: (p) => syncHub.patches(p),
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

  return {
    receiveNet: (raw) => { if (!stopped) engine.receive(raw, 'net'); },
    receiveLan: (env) => { if (!stopped) engine.receive(env, 'lan'); },
    tick: () => { if (stopped) return; void autoChoose(); refresh(true); engine.tick(); },
    refresh: () => refresh(false),
    linkUp: (peer) => { if (stopped) return; routes.set(peer, route(peer)); engine.linkUp(peer); },
    flush: () => syncHub.flush(),
    relay: (peer, env, chatNet) => (stopped ? Promise.resolve(false) : engine.relay(peer, env, chatNet)),
    netAlive,
    viaBridge: (peer) => (stopped ? null : engine.viaBridge(peer)),
    stop: () => { stopped = true; syncHub.detach(); },
  };
}
