// Chat tra operatori (ticket 37, CHAT2 — prima versione del 2 dicembre 2026). Qui si mettono insieme i pezzi:
// - l'identità del telefono (`src/services/chat/identity.ts`) e il nome dal profilo di Accesso (minimo di OP1);
// - il motore (`utils/chat/engine.ts`): busta chiusa, fila d'uscita, niente doppi, stati;
// - il trasporto (`src/services/chat/broadcastTransport.ts`): la strada scelta per ora tra i telefoni;
// - l'archivio unico (`utils/chat/storage.ts`), per spazio di lavoro.
// Vive sopra la navigazione: i messaggi arrivano anche con la Chat chiusa (finché l'app è aperta) e la Home mostra i
// non letti. Niente qui può fermare l'avvio dell'app: ogni errore porta a `status: 'unavailable'` con il motivo.
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import Constants from 'expo-constants';
import appConfig from '../app.json';
import { useAuth } from './AuthContext';
import { useProfile } from './ProfileContext';
import { ChatEngine } from '../utils/chat/engine';
import { inboxTopic } from '../utils/chat/crypto';
import { createSaver, loadSnapshot, type Saver } from '../utils/chat/storage';
import { totalUnread } from '../utils/chat/view';
import type { CodeCheck } from '../utils/chat/wire';
import type { ChatState, Conversation, Message, PeerId } from '../utils/chat/types';
import { loadIdentity, systemRandom } from '../src/services/chat/identity';
import { createBroadcastTransport, type ChatTransport, type TransportStatus } from '../src/services/chat/broadcastTransport';

export type ChatStatus = 'loading' | 'ready' | 'unavailable';

export interface ChatValue {
  status: ChatStatus;
  /** perché la chat non è disponibile, in parole */
  problem: string;
  /** collegamento al trasporto */
  link: TransportStatus;
  state: ChatState | null;
  messages: Record<string, Message[]>;
  unread: number;
  /** la memoria del telefono non accetta più scritture */
  storageError: boolean;
  /** il profilo non ha ancora un nome: la Chat lo chiede prima di tutto */
  needsName: boolean;
  setName: (name: string) => void;
  invite: () => string;
  acceptCode: (text: string) => CodeCheck;
  sendText: (convId: string, text: string, re?: string) => boolean;
  /** la conversazione a video (null quando si esce) */
  setOpen: (convId: string | null) => void;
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
  const { profile, loaded: profileLoaded, updateProfile } = useProfile();
  const displayName = (profile.name || profile.device || '').trim();
  const [status, setStatus] = useState<ChatStatus>('loading');
  const [problem, setProblem] = useState('');
  const [link, setLink] = useState<TransportStatus>('connecting');
  const [storageError, setStorageError] = useState(false);
  const [, setVersion] = useState(0);
  const engineRef = useRef<ChatEngine | null>(null);
  const transportRef = useRef<ChatTransport | null>(null);
  const saverRef = useRef<Saver | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const openRef = useRef<string | null>(null);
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

        const transport = createBroadcastTransport({ url: extra.supabaseUrl, key: extra.supabasePublishableKey });
        let saver: Saver | null = null;
        const engine: ChatEngine = new ChatEngine({
          secretKey: identity.secretKey,
          now: Date.now,
          random: systemRandom,
          post: (topic, envelope) => transport.post(topic, envelope),
          changed: (what) => {
            saver?.mark(what);
            if (active) { setVersion((v) => v + 1); schedule(); }
          },
        }, loaded.snapshot, nameRef.current);
        saver = createSaver(AsyncStorage, space, identity.id, () => engine.snapshot(), (failing) => { if (active) setStorageError(failing); });
        if (nameRef.current) engine.setName(nameRef.current);
        engineRef.current = engine;
        transportRef.current = transport;
        saverRef.current = saver;

        transport.start(inboxTopic(engine.id), (raw) => { engine.receive(raw); }, (s) => {
          if (!active) return;
          setLink(s);
          if (s === 'online') { engine.online(); schedule(); }
        });

        const app = AppState.addEventListener('change', (next) => {
          if (next === 'active') {
            transport.wake();
            if (openRef.current) engine.setOpen(openRef.current);
            void engine.tick().then(schedule, schedule);
          } else {
            // in secondo piano niente è «a video»: i messaggi che arrivano restano non letti
            engine.setOpen(null);
            void saver?.flush();
          }
        });
        let wasConnected: boolean | null = null;
        const net = NetInfo.addEventListener((info) => {
          const connected = info.isConnected !== false;
          if (connected && wasConnected === false) { transport.wake(); engine.online(); schedule(); }
          wasConnected = connected;
        });
        subs = [() => app.remove(), () => net()];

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
      try { transportRef.current?.stop(); } catch { /* già fermo */ }
      engineRef.current = null;
      transportRef.current = null;
      saverRef.current = null;
    };
  }, [profileLoaded, space, schedule]);

  // Il nome del profilo cambiato in Accesso arriva al motore (e ai colleghi col messaggio successivo)
  useEffect(() => {
    if (status === 'ready' && displayName) engineRef.current?.setName(displayName);
  }, [status, displayName]);

  const setName = useCallback((name: string) => {
    const clean = name.trim();
    if (!clean) return;
    updateProfile({ name: clean });
    engineRef.current?.setName(clean);
  }, [updateProfile]);

  const invite = useCallback(() => engineRef.current?.invite() ?? '', []);
  const acceptCode = useCallback((text: string): CodeCheck => engineRef.current?.acceptCode(text) ?? { ok: false, reason: 'non-codice' }, []);
  const sendText = useCallback((convId: string, text: string, re?: string) => !!engineRef.current?.sendText(convId, text, re), []);
  const setOpen = useCallback((convId: string | null) => {
    openRef.current = convId;
    engineRef.current?.setOpen(AppState.currentState === 'active' ? convId : null);
  }, []);
  const createGroup = useCallback((name: string, members: PeerId[]) => engineRef.current?.createGroup(name, members) ?? null, []);
  const updateGroup = useCallback((gid: string, patch: { name?: string; members?: PeerId[] }) => engineRef.current?.updateGroup(gid, patch) ?? false, []);

  const engine = status === 'ready' ? engineRef.current : null;
  // Senza `useMemo`: il motore cambia i suoi dati sul posto e avvisa con `changed`, che fa ridisegnare qui
  const value: ChatValue = {
    status, problem, link,
    state: engine ? engine.state : null,
    messages: engine ? engine.messages : EMPTY_MESSAGES,
    unread: engine ? totalUnread(engine.state) : 0,
    storageError,
    needsName: profileLoaded && !profile.name.trim(),
    setName, invite, acceptCode, sendText, setOpen, createGroup, updateGroup,
  };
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
