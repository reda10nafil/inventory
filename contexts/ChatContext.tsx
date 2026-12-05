// Chat tra operatori (ticket 37, CHAT2 — prima versione del 2 dicembre 2026). Qui si mettono insieme i pezzi:
// - l'identità del telefono (`src/services/chat/identity.ts`) e il nome dal profilo di Accesso (minimo di OP1);
// - il motore (`utils/chat/engine.ts`): busta chiusa, fila d'uscita, niente doppi, stati;
// - due strade (ticket 36, 2/12): il Wi-Fi del negozio (`src/services/chat/lanTransport.ts`, anche senza internet) e
//   internet (`src/services/chat/broadcastTransport.ts`). Ogni busta prova prima il Wi-Fi; internet solo se il motore
//   dice che può (permesso del titolare, `utils/chat/team.ts`) e se internet non è spento su questo telefono;
// - il team del titolare (OP2): invito, elenco, ruoli, permessi da lontano, dentro il motore;
// - l'archivio unico (`utils/chat/storage.ts`), per spazio di lavoro.
// Vive sopra la navigazione: i messaggi arrivano anche con la Chat chiusa (finché l'app è aperta) e la Home mostra i
// non letti. Niente qui può fermare l'avvio dell'app: ogni errore porta a `status: 'unavailable'` con il motivo.
import React, { createContext, useCallback, useContext, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AppState, Dimensions, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import Constants from 'expo-constants';
import appConfig from '../app.json';
import { useAuth } from './AuthContext';
import { useProfile } from './ProfileContext';
import { BEAT_MS, ChatEngine, ONLINE_MS } from '../utils/chat/engine';
import { inboxTopic } from '../utils/chat/crypto';
import { LAN_PORT, activeMembers, isActiveMember } from '../utils/chat/team';
import { createSaver, loadSnapshot, type Saver } from '../utils/chat/storage';
import { presenceOf as presenceView, totalUnread, type Presence } from '../utils/chat/view';
import type { CodeCheck } from '../utils/chat/wire';
import type { ChatState, Conversation, DeviceKind, Message, PeerId, RemoteGrant, TeamRole } from '../utils/chat/types';

/** che dispositivo è questo (5/12, mappa della rete): computer sul web, tablet dal lato corto di 600 punti in su */
function thisDevice(): DeviceKind {
  if (Platform.OS === 'web') return 'pc';
  const { width, height } = Dimensions.get('screen');
  return Math.min(width, height) >= 600 ? 'tablet' : 'phone';
}
import type { EventAuthor } from '../types';
import { normalizePermissions, type Action, type Permissions } from '../utils/roles';
import { loadIdentity, systemRandom } from '../src/services/chat/identity';
import { DEFAULT_NET_RATE, createBroadcastTransport, type ChatTransport, type TransportStatus } from '../src/services/chat/broadcastTransport';
import { syncHub } from '../src/services/sync/hub';
import { createLanTransport, wifiIp, type LanStatus, type LanTransport } from '../src/services/chat/lanTransport';
import { enableNativeCrypto } from '../src/services/chat/nativeCrypto';
import { askNotificationPermission, onTeamLinkTick, resetHttp, startTeamLink, stopTeamLink, teamLinkAvailable } from '../src/services/chat/teamLink';
import { startTeamSync, type TeamSync } from '../src/services/sync/teamSync';
import { chatAlert, popupOf } from '../utils/chat/notify';
import { chatFront, clearMessagePopup, onChatFront, showMessagePopup } from '../src/services/chat/notify';
import { soundService } from '../services/SoundService';
import { logEvent } from '../utils/activityLogCore';

/** Byte della chat per i grafici della rete (4/12 notte): le buste della chat non passano dal motore della rete del
 *  team, quindi si contano qui, una volta all'invio e una all'arrivo. Il mittente di una busta arrivata è . */
function chatBytes(dir: 'out' | 'in', peer: string | null, via: 'lan' | 'net', env: unknown): void {
  try {
    const n = typeof env === 'string' ? env.length : JSON.stringify(env)?.length ?? 0;
    const from = peer ?? (env && typeof env === 'object' && typeof (env as { f?: unknown }).f === 'string' ? (env as { f: string }).f : '');
    syncHub.metrics.net.bytes('chat', dir, n);
    syncHub.metrics.net.packet('chat', dir, from, via, n);
  } catch { /* una busta strana non ferma la chat */ }
}

export type Route = 'lan' | 'net' | null;
const NET_KEY = 'device:v1:chat-internet';
/** «Raggiungibile con l'app chiusa» (servizio in primo piano, 2/12): acceso in partenza */
const STAY_KEY = 'device:v1:chat-background';
const NOTIF_ASKED_KEY = 'device:v1:chat-notif-asked';

export type ChatStatus = 'loading' | 'ready' | 'unavailable';

export interface ChatValue {
  status: ChatStatus;
  /** perché la chat non è disponibile, in parole */
  problem: string;
  /** collegamento al trasporto */
  link: TransportStatus;
  state: ChatState | null;
  /** il ruolo che il titolare mi ha dato nel team (vince su quello scelto a mano); null fuori da un team */
  teamRole: TeamRole | null;
  messages: Record<string, Message[]>;
  unread: number;
  /** la memoria del telefono non accetta più scritture */
  storageError: boolean;
  /** il profilo non ha ancora un nome: la Chat lo chiede prima di tutto */
  needsName: boolean;
  setName: (name: string) => void;
  /** Wi-Fi del negozio: in ascolto, mio indirizzo, colleghi collegati */
  lan: LanStatus | null;
  /** internet acceso su questo telefono (spento: solo Wi-Fi del negozio) */
  netEnabled: boolean;
  setNetEnabled: (on: boolean) => void;
  /** il servizio «Raggiungibile con l'app chiusa» esiste su questo telefono (solo Android, APK dal 2/12) */
  stayAvailable: boolean;
  /** restare raggiungibili dal team con l'app in secondo piano o lo schermo bloccato */
  stayReachable: boolean;
  setStayReachable: (on: boolean) => void;
  /** da quale strada arriverebbe adesso una busta per quella persona */
  routeOf: (peer: PeerId) => Route;
  /** senza strada diretta: il collega che fa da ponte verso questa persona (NET1), o null */
  bridgeOf: (peer: PeerId) => PeerId | null;
  photoOf: (id: string) => string | undefined;
  photoOfAuthor: (author: EventAuthor | undefined) => string | undefined;
  /** che dispositivo è (telefono, tablet, computer): il mio da qui, quello dei colleghi dal loro «ci sono»; undefined se non l'ha detto */
  devOf: (id: string) => DeviceKind | undefined;
  /** in linea adesso, o l'ultima volta che si è fatto sentire */
  presenceOf: (id: PeerId) => Presence;
  isOwner: boolean;
  /** si può scrivere a questa persona (siamo tutti e due nel team) */
  canTalk: (peer: PeerId) => boolean;
  /** almeno un collega raggiungibile adesso (Wi-Fi o internet) */
  reachable: boolean;
  createTeam: (name: string) => boolean;
  teamInvite: () => string;
  readInvite: (text: string) => CodeCheck;
  joinTeam: (text: string) => CodeCheck | { ok: false; reason: 'gia-nel-team' };
  /** il mio ruolo nel team può fare questa azione (tabella del titolare); il titolare sempre */
  mayDo: (action: Action) => boolean;
  /** ho chiesto un codice d'invito al titolare e aspetto */
  invitePending: boolean;
  /** cambia la tabella dei permessi del team (il titolare subito, chi ha «ruoli» la chiede al titolare) */
  setTeamPerms: (table: Permissions) => boolean;
  removeMember: (id: PeerId) => boolean;
  setRole: (id: PeerId, role: TeamRole) => boolean;
  setRemote: (id: PeerId, grant: RemoteGrant) => boolean;
  renameTeam: (name: string) => boolean;
  askRemote: () => boolean;
  /** cerca subito i colleghi sul Wi-Fi */
  findOnWifi: () => void;
  sendText: (convId: string, text: string, re?: string) => boolean;
  /** la conversazione a video (null quando si esce); `inBubble`: aperta nella bolla, non nell'app */
  setOpen: (convId: string | null, inBubble?: boolean) => void;
  createGroup: (name: string, members: PeerId[]) => Conversation | null;
  updateGroup: (gid: string, patch: { name?: string; members?: PeerId[] }) => boolean;
}

const ChatContext = createContext<ChatValue | undefined>(undefined);
// A parte: la Home legge solo questo numero e non si ridisegna a ogni messaggio
const UnreadContext = createContext(0);

const extra: Record<string, any> = Constants.expoConfig?.extra ?? (appConfig as any).expo?.extra ?? {};

const PROBLEMS = {
  lettura: 'La chat non riesce a leggere la sua chiave su questo telefono. Chiudi e riapri l’app; se resta così, scrivilo a chi segue l’app: non è stato cancellato niente.',
  scrittura: 'La chat non riesce a salvare la sua chiave su questo telefono.',
  archivio: 'La chat non riesce a leggere i messaggi salvati. Non è stato cancellato niente: chiudi e riapri l’app.',
  config: 'Manca l’indirizzo del servizio che porta i messaggi.',
  avvio: 'La chat non si è avviata.',
} as const;

export function ChatProvider({ children }: { children: React.ReactNode }) {
  const { organizationId } = useAuth();
  const space = organizationId || 'local';
  const { profile, loaded: profileLoaded, updateProfile, permissions, adoptPermissions, setChatPeer } = useProfile();
  const [lanStatus, setLanStatus] = useState<LanStatus | null>(null);
  const [netEnabled, setNetEnabledState] = useState(true);
  const [stayReachable, setStayReachableState] = useState(true);
  const netEnabledRef = useRef(true);
  const lanRef = useRef<LanTransport | null>(null);
  const netOnlineRef = useRef(false);
  const ipRef = useRef<string | null>(null);
  const displayName = (profile.name || profile.device || '').trim();
  const [status, setStatus] = useState<ChatStatus>('loading');
  const [problem, setProblem] = useState('');
  const [link, setLink] = useState<TransportStatus>('connecting');
  const [storageError, setStorageError] = useState(false);
  const [, setVersion] = useState(0);
  // ridisegna ogni tanto: «in linea» diventa «ultimo accesso» anche se non arriva niente
  const [, setClock] = useState(0);
  const engineRef = useRef<ChatEngine | null>(null);
  const transportRef = useRef<ChatTransport | null>(null);
  // rete del team per i dati (NET1): prodotti, Cronologia, impostazioni; fa anche da ponte per la chat
  const syncRef = useRef<TeamSync | null>(null);
  const saverRef = useRef<Saver | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // la conversazione a video. L'app e la bolla possono avere ognuna la sua aperta: conta quella davanti
  // (3/12: con la sola ultima aperta, chiudere la bolla lasciava l'app «senza chat a video» e i pop-up arrivavano)
  const openRef = useRef<string | null>(null);
  const openWhereRef = useRef<{ app: string | null; bubble: string | null; front: 'app' | 'bubble' }>({ app: null, bubble: null, front: 'app' });
  const applyOpen = useCallback((): string | null => {
    const o = openWhereRef.current;
    const shown = o.front === 'bubble' ? o.bubble : o.app;
    openRef.current = shown;
    engineRef.current?.setOpen(AppState.currentState === 'active' ? shown : null);
    return shown;
  }, []);
  const netStartRef = useRef<(() => void) | null>(null);
  const nameRef = useRef(displayName);
  nameRef.current = displayName;

  // Il prossimo momento in cui il motore ha qualcosa da mandare (riprova, «ci sei?»)
  const schedule = useCallback(() => {
    const engine = engineRef.current;
    if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null; }
    if (!engine) return;
    const due = engine.nextDue();
    if (due === undefined) return;
    const wait = Math.min(Math.max(due - Date.now(), 0) + 20, 120_000);
    timerRef.current = setTimeout(() => {
      timerRef.current = null;
      void engine.tick().then(schedule, schedule);
    }, wait);
  }, []);

  useEffect(() => {
    if (!profileLoaded) return undefined;
    let active = true;
    let subs: (() => void)[] = [];
    setStatus('loading');
    setProblem('');
    (async () => {
      try {
        if (!extra.supabaseUrl || !extra.supabasePublishableKey) { setProblem(PROBLEMS.config); setStatus('unavailable'); return; }
        const identity = await loadIdentity();
        if (!active) return;
        if (!identity.ok) { setProblem(PROBLEMS[identity.reason]); setStatus('unavailable'); return; }
        const loaded = await loadSnapshot(AsyncStorage, space, identity.id);
        if (!active) return;
        if (loaded.failed) { setProblem(PROBLEMS.archivio); setStatus('unavailable'); return; }

        const savedNet = await AsyncStorage.getItem(NET_KEY).catch(() => null);
        if (!active) return;
        netEnabledRef.current = savedNet !== 'off';
        setNetEnabledState(netEnabledRef.current);
        const savedStay = await AsyncStorage.getItem(STAY_KEY).catch(() => null);
        if (!active) return;
        setStayReachableState(savedStay !== 'off');

        const transport = createBroadcastTransport({
          url: extra.supabaseUrl,
          key: extra.supabasePublishableKey,
          // freno sotto il limite del piano Supabase, diviso tra i telefoni che usano internet (mappa 6)
          rate: () => syncRef.current?.netRate() ?? DEFAULT_NET_RATE,
          onPosted: (_n, ms, waited, lanes) => { for (const l of lanes) syncHub.metrics.addWrite(l, waited, ms, 'net'); },
          log: (m) => logEvent('team', m),
          resetHttp,
        });
        // prova di velocità: il dispositivo scrive a sé stesso attraverso il cloud, solo se internet è acceso qui
        syncHub.cloudEcho = (o) => (netEnabledRef.current && netOnlineRef.current ? transport.echo(o) : Promise.resolve(null));
        let lan: LanTransport | null = null;
        let saver: Saver | null = null;
        let saveFailing = false;
        const engine: ChatEngine = new ChatEngine({
          secretKey: identity.secretKey,
          now: Date.now,
          random: systemRandom,
          device: thisDevice(),
          log: (m) => logEvent('team', m),
          // prima il Wi-Fi del negozio; internet solo se il motore lo permette e se non è spento qui
          post: async (peer, envelope, net) => {
            syncHub.metrics.traffic('chat', 'out');
            if (lan?.send(peer, envelope)) { chatBytes('out', peer, 'lan', envelope); return true; }
            chatBytes('out', peer, 'net', envelope);
            const direct = net && netEnabledRef.current;
            // internet diretto se l'altro si sente da lì; se no un collega che lo raggiunge fa da ponte (NET1)
            if (direct && (syncRef.current?.netAlive(peer) ?? true)) return transport.post(inboxTopic(peer), envelope);
            if (await syncRef.current?.relay(peer, envelope, net)) return true;
            return direct ? transport.post(inboxTopic(peer), envelope) : false;
          },
          myAddrs: () => (ipRef.current && lanRef.current?.status().listening ? [`${ipRef.current}:${LAN_PORT}`] : []),
          // 3/12: la conferma di un messaggio ricevuto parte dopo la scrittura in memoria (messaggio perso sul Poco)
          // se la scrittura fallisce niente conferma: chi ha scritto riprova (`flush` non rifiuta mai, lo dice `onError`)
          persist: async () => {
            if (!saver) return;
            await saver.flush();
            if (saveFailing) throw new Error('chat non salvata');
          },
          changed: (what) => {
            saver?.mark(what);
            syncRef.current?.refresh();
            if (active) { setVersion((v) => v + 1); schedule(); }
          },
          // 3/12: messaggio nuovo di un collega → suono scelto in Suoni e notifiche › Chat e pop-up con la foto,
          // anche fuori dall'app (finché il motore è vivo: app aperta o «Raggiungibile con l'app chiusa»)
          incoming: (conv, message) => {
            const alert = chatAlert(conv, message, AppState.currentState === 'active', openRef.current);
            if (alert.sound) void soundService.play(alert.sound);
            if (alert.popup) void showMessagePopup(popupOf(engine.state, conv, message));
          },
        }, loaded.snapshot, nameRef.current);
        saver = createSaver(AsyncStorage, space, identity.id, () => engine.snapshot(), (failing) => { saveFailing = failing; if (active) setStorageError(failing); });
        if (nameRef.current) engine.setName(nameRef.current);
        engineRef.current = engine;
        transportRef.current = transport;
        saverRef.current = saver;

        lan = createLanTransport({
          myId: engine.id,
          secretKey: identity.secretKey,
          random: systemRandom,
          port: LAN_PORT,
          getIp: async () => { const ip = await wifiIp(); ipRef.current = ip; return ip; },
          // chi cercare sul Wi-Fi: il team, e il titolare mentre uso il suo invito
          wanted: () => {
            const st = engine.state;
            const out = activeMembers(st.team).filter((m) => m.id !== engine.id)
              .map((m) => ({ peer: m.id, addrs: [...(st.contacts[m.id]?.addrs ?? []), ...(m.addrs ?? [])] }));
            if (st.joining) out.push({ peer: st.joining.owner, addrs: st.joining.addrs });
            return out;
          },
          onEnvelope: (env) => { syncHub.metrics.traffic('chat', 'in'); chatBytes('in', null, 'lan', env); engine.receive(env, 'lan'); },
          onSync: (env, _from, arrived) => { syncRef.current?.receiveLan(env, arrived); },
          onWrite: (lane, waited, ms) => syncHub.metrics.addWrite(lane, waited, ms, 'lan'),
          onLink: (peer, up) => { logEvent('team', `Wi-Fi con ${peer.slice(0, 6)}: ${up ? 'collegato' : 'perso'}`); if (up) { engine.linkUp(peer); syncRef.current?.linkUp(peer); } if (active) { setVersion((v) => v + 1); schedule(); } },
          onStatus: (st) => { if (active) setLanStatus(st); },
          log: (m) => console.log(`[chat-lan] ${m}`),
          event: (m) => logEvent('team', m),
        });
        lanRef.current = lan;
        lan?.start();
        // 4/12: presa senza base64 e cifratura nativa (se ci sono): una riga nel registro per sapere che cosa gira
        const crypto = enableNativeCrypto();
        logEvent('team', `Wi-Fi: presa ${lan?.lib().name ?? 'assente'}, cifratura ${crypto.note}`);

        const startNet = () => {
          transport.start(inboxTopic(engine.id), (raw) => { syncHub.metrics.traffic('chat', 'in'); chatBytes('in', null, 'net', raw); syncRef.current?.heardNet(raw); engine.receive(raw, 'net'); }, (s) => {
            if (!active) return;
            netOnlineRef.current = s === 'online';
            logEvent('team', `internet: ${s === 'online' ? 'in ascolto' : s === 'connecting' ? 'mi collego' : 'non collegato'}`);
            setLink(s);
            if (s === 'online') { engine.online(); schedule(); syncRef.current?.hello(); }
          }, (raw) => { syncRef.current?.receiveNet(raw); });
        };
        if (netEnabledRef.current) startNet(); else setLink('offline');
        netStartRef.current = startNet;

        // rete del team per i dati: parte quando gli elenchi dell'app sono caricati
        void startTeamSync({
          secretKey: identity.secretKey,
          space,
          chat: engine,
          lan: () => lanRef.current,
          transport,
          netUsable: () => netEnabledRef.current && netOnlineRef.current,
          log: (m) => console.log(`[rete] ${m}`),
        }).then((sync) => { if (active) syncRef.current = sync; else sync?.stop(); }, (e) => console.log(`[rete] non partita: ${String(e)}`));

        const frontIs = (front: 'app' | 'bubble' | 'none') => {
          if (front === 'none') return;
          openWhereRef.current.front = front;
          const shown = applyOpen();
          if (shown && AppState.currentState === 'active') clearMessagePopup(shown);
        };
        const frontSub = onChatFront(frontIs);
        const app = AppState.addEventListener('change', (next) => {
          if (next === 'active') {
            engine.beat();
            // il sistema può aver fermato il servizio: si riaccende (solo da qui, con l'app davanti)
            if (stayWantedRef.current) void startTeamLink(stayTitleRef.current, stayTextRef.current);
            if (netEnabledRef.current) transport.wake();
            lan?.poke();
            // 3/12: il vettore a tutti subito (prima la strada verso il computer tornava solo col giro di 30 s)
            syncRef.current?.hello();
            // chi è tornato davanti, l'app o la bolla? La sua conversazione è quella a video; se è l'app, la bolla
            // della stessa chat si chiude (niente doppia chat)
            void chatFront().then(frontIs);
            void engine.tick().then(schedule, schedule);
          } else {
            // in secondo piano niente è «a video»: i messaggi che arrivano restano non letti
            engine.setOpen(null);
            engine.beat(true); // «app in secondo piano»: per i colleghi resto raggiungibile finché mi sentono
            void saver?.flush();
            void syncRef.current?.flush();
          }
        });
        let wasConnected: boolean | null = null;
        let lastNet: string | null = null;
        const net = NetInfo.addEventListener((info) => {
          const connected = info.isConnected !== false;
          // da Wi-Fi a dati (o un indirizzo nuovo): il collegamento a internet di prima è morto anche se il telefono
          // resta «connesso». Si rifà subito, se no quello che arriva va perso finché non se ne accorge da solo.
          const key = `${info.type}|${(info.details as { ipAddress?: string } | null)?.ipAddress ?? ''}`;
          const changed = lastNet !== null && key !== lastNet;
          lastNet = key;
          if (connected && changed) transport.netChanged();
          if (connected && changed && netEnabledRef.current) { transport.stop(); startNet(); }
          if (connected && (wasConnected === false || changed)) { if (netEnabledRef.current) transport.wake(); lan?.poke(true); engine.online(); schedule(); }
          wasConnected = connected;
        });
        // «ci sono» ai colleghi ogni 30 s. Con l'app in secondo piano il timer gira solo se c'è il servizio «Raggiungibile
        // con l'app chiusa» (teamLink): allora il battito dice «app in secondo piano». Senza servizio Android ferma i
        // timer e poco dopo l'app: i colleghi vedono «Ultimo accesso» (in linea / raggiungibile / ultimo accesso).
        let lastBeat = Date.now();
        const doBeat = () => {
          lastBeat = Date.now();
          const away = AppState.currentState !== 'active';
          engine.beat(away);
          syncRef.current?.tick();
          if (!away) setClock((c) => c + 1);
        };
        const beat = setInterval(doBeat, BEAT_MS);
        // Con lo schermo spento il setInterval qui sopra non parte (i timer di React Native vanno col ritmo dello
        // schermo), anche col processore sveglio: il colpo arriva dal servizio Android. Se il timer è appena partito
        // non si ripete.
        const stopTick = onTeamLinkTick(() => {
          if (Date.now() - lastBeat >= BEAT_MS - 5000) doBeat();
          lan?.tick();
          void engine.tick().then(schedule, schedule);
        });
        subs = [() => app.remove(), frontSub, () => net(), () => clearInterval(beat), stopTick];

        setStatus('ready');
        setVersion((v) => v + 1);
        schedule();
      } catch {
        if (active) { setProblem(PROBLEMS.avvio); setStatus('unavailable'); }
      }
    })();
    return () => {
      active = false;
      subs.forEach((off) => { try { off(); } catch { /* già tolto */ } });
      if (timerRef.current) { clearTimeout(timerRef.current); timerRef.current = null; }
      void saverRef.current?.flush();
      try { syncRef.current?.stop(); } catch { /* già fermo */ }
      syncRef.current = null;
      syncHub.cloudEcho = null;
      try { transportRef.current?.stop(); } catch { /* già fermo */ }
      try { lanRef.current?.stop(); } catch { /* già fermo */ }
      lanRef.current = null;
      netStartRef.current = null;
      engineRef.current = null;
      transportRef.current = null;
      saverRef.current = null;
    };
  }, [profileLoaded, space, schedule]);

  // Il nome del profilo cambiato in Accesso arriva al motore (e ai colleghi col messaggio successivo)
  useEffect(() => {
    if (status === 'ready' && displayName) engineRef.current?.setName(displayName);
  }, [status, displayName]);

  // La foto del profilo (Accesso) va ai colleghi del team
  useEffect(() => {
    if (status === 'ready') engineRef.current?.setPhoto(profile.photo || '');
  }, [status, profile.photo]);

  // 3/12: gli eventi nuovi portano l'id di chat di chi li fa, così la Cronologia trova la sua foto
  useEffect(() => {
    setChatPeer(status === 'ready' ? engineRef.current?.state.me.id ?? null : null);
  }, [status, setChatPeer]);

  /** Foto di una persona: la mia dal profilo, quella dei colleghi come l'hanno mandata loro. */
  const photoOf = useCallback((id: string): string | undefined => {
    const st = engineRef.current?.state;
    if (!st) return undefined;
    if (id === st.me.id) return profile.photo || undefined;
    return st.contacts[id]?.photo;
  }, [profile.photo]);
  const devOf = useCallback((id: string): DeviceKind | undefined => {
    const st = engineRef.current?.state;
    if (!st) return undefined;
    return id === st.me.id ? thisDevice() : st.contacts[id]?.dev;
  }, []);
  /** 3/12: foto di chi ha fatto un evento: dall'id di chat; per gli eventi senza, il mio profilo o un collega con lo stesso nome. */
  const photoOfAuthor = useCallback((author: EventAuthor | undefined): string | undefined => {
    if (!author) return undefined;
    if (author.peer) return photoOf(author.peer);
    if (author.id && author.id === profile.id) return profile.photo || undefined;
    const st = engineRef.current?.state;
    const name = author.name?.trim().toLocaleLowerCase('it-IT');
    if (!st || !name) return undefined;
    const match = Object.values(st.contacts).filter((c) => c.name?.trim().toLocaleLowerCase('it-IT') === name);
    return match.length === 1 ? match[0].photo : undefined;
  }, [photoOf, profile.id, profile.photo]);
  const presenceOf = useCallback((id: PeerId): Presence => {
    const st = engineRef.current?.state;
    if (!st) return { online: false };
    return presenceView(st.contacts[id], !!lanRef.current?.isLinked(id), Date.now(), ONLINE_MS);
  }, []);

  const setName = useCallback((name: string) => {
    const clean = name.trim();
    if (!clean) return;
    updateProfile({ name: clean });
    engineRef.current?.setName(clean);
  }, [updateProfile]);

  // Internet acceso o spento su questo telefono (spento: si parla solo sul Wi-Fi del negozio)
  const setNetEnabled = useCallback((on: boolean) => {
    netEnabledRef.current = on;
    setNetEnabledState(on);
    void AsyncStorage.setItem(NET_KEY, on ? 'on' : 'off').catch(() => {});
    if (on) netStartRef.current?.();
    else { try { transportRef.current?.stop(); } catch { /* già fermo */ } netOnlineRef.current = false; setLink('offline'); }
  }, []);

  // «Raggiungibile con l'app chiusa», acceso o spento su questo telefono
  const setStayReachable = useCallback((on: boolean) => {
    setStayReachableState(on);
    void AsyncStorage.setItem(STAY_KEY, on ? 'on' : 'off').catch(() => {});
  }, []);

  const routeOf = useCallback((peer: PeerId): Route => {
    const engine = engineRef.current;
    if (!engine) return null;
    if (lanRef.current?.isLinked(peer)) return 'lan';
    if (netEnabledRef.current && netOnlineRef.current && engine.netOk(peer, 'msg')) return 'net';
    return null;
  }, []);

  const bridgeOf = useCallback((peer: PeerId): PeerId | null => syncRef.current?.viaBridge(peer) ?? null, []);

  const createTeam = useCallback((name: string) => !!engineRef.current?.createTeam(name), []);
  const teamInvite = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return '';
    const addrs = ipRef.current && lanRef.current?.status().listening ? [`${ipRef.current}:${LAN_PORT}`] : [];
    return engine.teamInvite(addrs);
  }, []);
  const readInvite = useCallback((text: string): CodeCheck => engineRef.current?.readInvite(text) ?? { ok: false, reason: 'non-codice' }, []);
  const joinTeam = useCallback((text: string) => {
    const r = engineRef.current?.joinTeam(text) ?? { ok: false as const, reason: 'non-codice' as const };
    if (r.ok) lanRef.current?.poke(true);
    return r;
  }, []);
  const removeMember = useCallback((id: PeerId) => !!engineRef.current?.removeMember(id), []);
  const setRole = useCallback((id: PeerId, role: TeamRole) => !!engineRef.current?.setRole(id, role), []);
  const setRemote = useCallback((id: PeerId, grant: RemoteGrant) => !!engineRef.current?.setRemote(id, grant), []);
  const renameTeam = useCallback((name: string) => !!engineRef.current?.renameTeam(name), []);
  const askRemote = useCallback(() => !!engineRef.current?.askRemote(), []);
  const findOnWifi = useCallback(() => lanRef.current?.poke(true), []);
  const canTalk = useCallback((peer: PeerId) => !!engineRef.current?.canTalk(peer), []);
  const sendText = useCallback((convId: string, text: string, re?: string) => !!engineRef.current?.sendText(convId, text, re), []);
  const setOpen = useCallback((convId: string | null, inBubble = false) => {
    const o = openWhereRef.current;
    if (inBubble) o.bubble = convId; else o.app = convId;
    if (convId) o.front = inBubble ? 'bubble' : 'app';
    applyOpen();
    if (convId) clearMessagePopup(convId);
  }, [applyOpen]);
  const createGroup = useCallback((name: string, members: PeerId[]) => engineRef.current?.createGroup(name, members) ?? null, []);
  const updateGroup = useCallback((gid: string, patch: { name?: string; members?: PeerId[] }) => engineRef.current?.updateGroup(gid, patch) ?? false, []);

  const engine = status === 'ready' ? engineRef.current : null;

  // Operaio: il ruolo deciso dal titolare vale anche per i permessi di questo telefono
  const teamRole = engine?.state.team && !engine.state.team.left && isActiveMember(engine.state.team, engine.id)
    ? engine.state.team.members[engine.id].role : null;
  useEffect(() => {
    if (teamRole && teamRole !== profile.role) updateProfile({ role: teamRole });
  }, [teamRole, profile.role, updateProfile]);

  // 2/12: in un team la tabella dei permessi è quella del titolare (arriva con l'elenco) e vale su ogni telefono
  const teamPerms = teamRole ? engine?.state.team?.perms : undefined;
  const teamPermsKey = teamPerms ? JSON.stringify(teamPerms) : '';
  const permissionsRef = useRef(permissions);
  permissionsRef.current = permissions;
  useEffect(() => {
    const e = engineRef.current;
    if (!teamRole || !e || !profileLoaded) return;
    // titolare di un team nato senza tabella: la sua tabella diventa quella del team
    if (!teamPermsKey) { if (e.isOwner) e.setPerms(permissionsRef.current); return; }
    adoptPermissions(normalizePermissions(JSON.parse(teamPermsKey)));
  }, [teamRole, teamPermsKey, profileLoaded, adoptPermissions]);
  const mayDo = useCallback((action: Action) => !!engineRef.current?.mayDo(action), []);
  const setTeamPerms = useCallback((table: Permissions) => !!engineRef.current?.setPerms(table), []);

  // Servizio «Raggiungibile con l'app chiusa»: acceso solo se sono in un team con almeno un collega e l'interruttore
  // è acceso. Si avvia con l'app davanti (qui o al ritorno in primo piano), si ferma appena una condizione cade.
  const teamNow = engine?.state.team && !engine.state.team.left && isActiveMember(engine.state.team, engine.id)
    ? engine.state.team : null;
  const colleagues = teamNow ? activeMembers(teamNow).length - 1 : 0;
  const stayWanted = teamLinkAvailable && stayReachable && colleagues > 0;
  const stayTitle = 'Syncro Flow';
  const stayText = `Raggiungibile dal team «${teamNow?.name || 'Team'}»`;
  const stayWantedRef = useRef(false);
  const stayTitleRef = useRef(stayTitle);
  const stayTextRef = useRef(stayText);
  stayTitleRef.current = stayTitle;
  stayTextRef.current = stayText;
  useEffect(() => {
    stayWantedRef.current = stayWanted;
    if (!stayWanted) { void stopTeamLink(); return; }
    if (AppState.currentState === 'active') void startTeamLink(stayTitleRef.current, stayTextRef.current);
    // l'avviso fisso si vede solo col permesso delle notifiche (Android 13+): si chiede una volta sola
    void AsyncStorage.getItem(NOTIF_ASKED_KEY).then((v) => {
      if (v) return;
      void AsyncStorage.setItem(NOTIF_ASKED_KEY, '1').catch(() => {});
      void askNotificationPermission();
    }).catch(() => {});
  }, [stayWanted, stayText]);

  // Senza `useMemo`: il motore cambia i suoi dati sul posto e avvisa con `changed`, che fa ridisegnare qui
  const value: ChatValue = {
    status, problem, link,
    state: engine ? engine.state : null,
    teamRole,
    messages: engine ? engine.messages : EMPTY_MESSAGES,
    unread: engine ? totalUnread(engine.state) : 0,
    storageError,
    needsName: profileLoaded && !profile.name.trim(),
    setName, sendText, setOpen, createGroup, updateGroup,
    lan: lanStatus, netEnabled, setNetEnabled, routeOf, bridgeOf, photoOf, photoOfAuthor, devOf, presenceOf,
    stayAvailable: teamLinkAvailable, stayReachable, setStayReachable,
    isOwner: !!engine?.isOwner,
    canTalk,
    reachable: !!engine && activeMembers(engine.state.team).some((m) => m.id !== engine.id && routeOf(m.id) !== null),
    createTeam, teamInvite, readInvite, joinTeam, removeMember, setRole, setRemote, renameTeam, askRemote, findOnWifi,
    mayDo, setTeamPerms, invitePending: !!engine?.invitePending,
  };
  // La chat a bolla (3/12) legge questa stessa chat: nessuna seconda chat nello stesso telefono
  useEffect(() => { publishBridge(value); });
  useEffect(() => () => publishBridge(null), []);
  return <ChatContext.Provider value={value}><UnreadContext.Provider value={value.unread}>{children}</UnreadContext.Provider></ChatContext.Provider>;
}

// ── Ponte per la chat a bolla (3/12) ──
// La bolla è un'altra finestra di Android (BubbleActivity) con un'altra radice React nello stesso processo. Se montasse
// un suo ChatProvider partirebbe una seconda chat: un secondo motore, una seconda presa sulla porta del Wi-Fi e un
// secondo salvataggio sugli stessi dati. Invece la radice della bolla legge da qui il valore di quella dell'app.
let bridged: ChatValue | null = null;
const bridgeListeners = new Set<() => void>();
function publishBridge(v: ChatValue | null): void {
  bridged = v;
  bridgeListeners.forEach((l) => l());
}
function subscribeBridge(l: () => void): () => void {
  bridgeListeners.add(l);
  return () => { bridgeListeners.delete(l); };
}

/** Per la radice della bolla: la chat dell'app aperta; `fallback` se l'app non è aperta (nessuna chat da leggere). */
export function ChatBridgeProvider({ children, fallback }: { children: React.ReactNode; fallback: React.ReactNode }) {
  const value = useSyncExternalStore(subscribeBridge, () => bridged, () => bridged);
  if (!value || value.status !== 'ready') return <>{fallback}</>;
  return <ChatContext.Provider value={value}><UnreadContext.Provider value={value.unread}>{children}</UnreadContext.Provider></ChatContext.Provider>;
}

const EMPTY_MESSAGES: Record<string, Message[]> = {};

export function useChat(): ChatValue {
  const context = useContext(ChatContext);
  if (!context) throw new Error('useChat must be used within ChatProvider');
  return context;
}

/** Non letti per il pallino in Home (0 se la chat non c'è). */
export function useChatUnread(): number {
  return useContext(UnreadContext);
}
