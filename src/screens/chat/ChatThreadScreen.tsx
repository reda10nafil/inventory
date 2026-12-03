// Chat (ticket 37, CHAT2): una conversazione, a due o di gruppo, come nelle app di messaggi.
// - Bolle: le mie a destra sul colore d'accento leggero, le altre a sinistra; nei gruppi il nome sopra il primo
//   messaggio di fila di una persona. Ora e spunte in basso a destra nella bolla.
// - Giorni separati («Oggi», «Ieri»…), righe di servizio al centro («Hai creato il gruppo»).
// - Tenere premuto un messaggio: «Rispondi» (la citazione va sopra lo scritto) o «Copia».
// - L'elenco è capovolto: si apre sull'ultimo messaggio e la tastiera non lo copre.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, KeyboardAvoidingView, Linking, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from '../../navigation/compat';
import { AppIcon } from '../../../components/ui/AppIcon';
import { Avatar } from '../../../components/ui/Avatar';
import { Backdrop } from '../../../components/ui/Backdrop';
import { Sheet } from '../../../components/ui/Sheet';
import { Text, TextInput } from '../../../components/ui/Text';
import { makeStyles, useTheme } from '../../../contexts/ThemeContext';
import { useChat } from '../../../contexts/ChatContext';
import { withAlpha } from '../../../utils/color';
import { setStringAsync } from '../../lib/clipboard';
import { clock, contactName, presenceLabel, statusLabel, threadItems, threadSubtitle, titleOf, type ThreadItem } from '../../../utils/chat/view';
import { LIMITS } from '../../../utils/chat/wire';
import type { Message } from '../../../utils/chat/types';
import { StatusTicks } from './StatusTicks';
import { bubblesAvailable, chatHeadOpened, openChatBubble, openOverlaySettings, type BubbleResult } from '../../services/chat/notify';
import { popupOf } from '../../../utils/chat/notify';
import { useInBubble } from './bubbleMode';

import { choose, toast } from '../../../utils/feedback';
export default function ChatThreadScreen() {
  const t = useTheme();
  const styles = useStyles();
  const router = useRouter();
  const { id, bubble } = useLocalSearchParams<{ id?: string; bubble?: boolean | string }>();
  // dentro la chat a bolla (ChatBubble.tsx): niente schermate del gruppo, c'è «apri nell'app»; Indietro va alla lista
  const inBubbleCtx = useInBubble();
  const inBubble = inBubbleCtx || bubble === true || bubble === 'true';
  const chat = useChat();
  const [text, setText] = useState('');
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [picked, setPicked] = useState<Message | null>(null);
  const inputRef = useRef<TextInput>(null);
  const convId = typeof id === 'string' ? id : '';
  const conv = chat.state?.convs[convId];
  const list = chat.messages[convId];
  const { setOpen } = chat;

  // A video: i messaggi si leggono da soli finché la conversazione è aperta
  useEffect(() => {
    if (!conv) return undefined;
    setOpen(convId, inBubbleCtx);
    return () => setOpen(null, inBubbleCtx);
  }, [convId, !!conv, setOpen, inBubbleCtx]);

  // nella bolla tonda dell'app (Poco) una chat aperta dalla lista del «+» diventa una testa della fila
  useEffect(() => {
    if (inBubbleCtx && conv) { const p = facePopup(); if (p) chatHeadOpened(p); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [convId, !!conv, inBubbleCtx]);

  /** La bolla mostra la faccia dell'altra persona (o del gruppo): la notifica la prende dall'ultimo che ha scritto. */
  function facePopup() {
    const st = chat.state;
    if (!st || !conv) return null;
    const last = [...(list ?? [])].reverse().find((m) => m.kind === 'text' && m.from !== st.me.id);
    const from = conv.kind === 'direct' ? conv.id : last?.from ?? '';
    return popupOf(st, conv, { id: '', conv: conv.id, from, kind: 'text', text: '', at: Date.now(), arrivedAt: Date.now() });
  }

  const now = Date.now();
  const items = useMemo(() => (conv && chat.state ? threadItems(conv, list ?? [], chat.state, now).reverse() : []),
    [conv, list, chat.state?.contacts, Math.floor(now / 60_000)]);

  if (!conv || !chat.state) {
    return (
      <SafeAreaView edges={['top', 'bottom']} style={styles.container}>
        <Backdrop />
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} hitSlop={12} style={styles.headerBtn} accessibilityRole="button" accessibilityLabel="Indietro">
            <AppIcon name="arrow-back" size={24} color={t.colors.textPrimary} />
          </Pressable>
          <Text style={styles.headerTitle}>Chat</Text>
        </View>
        <View style={styles.center}>
          <Text style={styles.centerText}>{chat.status === 'ready' ? 'Questa conversazione non c’è su questo telefono.' : 'Apro la chat…'}</Text>
        </View>
      </SafeAreaView>
    );
  }

  const state = chat.state;
  const title = titleOf(conv, state.contacts);
  const pendingPair = conv.kind === 'direct' && state.contacts[conv.id]?.state === 'pending';
  // a due: solo con chi è nel team (i collegamenti col QR di prima restano da leggere)
  const directOk = conv.kind !== 'direct' || chat.canTalk(conv.id);
  const canWrite = !conv.left && directOk;
  const route = conv.kind === 'direct' ? chat.routeOf(conv.id) : null;
  const presence = chat.presenceOf(conv.id);
  const canSend = canWrite && text.trim().length > 0;
  const isAdmin = conv.kind === 'group' && conv.admin === state.me.id && !conv.left;

  const send = () => {
    if (!canSend) return;
    if (chat.sendText(convId, text, replyTo?.id)) {
      setText('');
      setReplyTo(null);
    }
  };

  const renderItem = ({ item }: { item: ThreadItem }) => {
    if (item.type === 'day') return <View style={styles.dayWrap}><Text style={styles.day}>{item.label}</Text></View>;
    if (item.type === 'system') return <View style={styles.dayWrap}><Text style={styles.system}>{item.text}</Text></View>;
    const m = item.message;
    const who = contactName(state.contacts, m.from, state.me.id);
    return (
      <View style={[styles.bubbleRow, item.mine ? styles.rowMine : styles.rowTheirs, item.tail && styles.rowFirst]}>
        <Pressable
          onLongPress={() => setPicked(m)}
          delayLongPress={300}
          style={[styles.bubble, item.mine ? styles.bubbleMine : styles.bubbleTheirs, item.tail && (item.mine ? styles.tailMine : styles.tailTheirs)]}
          accessibilityLabel={`${item.mine ? 'Tu' : who}: ${m.text}. ${clock(m.at)}${item.status ? `. ${statusLabel(item.status)}` : ''}`}
          accessibilityHint="Tieni premuto per rispondere o copiare"
        >
          {item.showName && <Text style={[styles.sender, { color: senderColor(m.from) }]} numberOfLines={1}>{who}</Text>}
          {item.quote && (
            <View style={styles.quote}>
              <Text style={styles.quoteName} numberOfLines={1}>{item.quote.name}</Text>
              <Text style={styles.quoteText} numberOfLines={2}>{item.quote.text}</Text>
            </View>
          )}
          <Text style={styles.body} selectable={false}>
            {m.text}
            {/* spazio per l'ora in basso a destra, come nelle app di messaggi */}
            <Text style={styles.spacer}>{item.mine ? '     ' : '   '}</Text>
          </Text>
          <View style={styles.meta}>
            <Text style={styles.time}>{clock(m.at)}</Text>
            {item.status && <StatusTicks status={item.status} size={15} />}
          </View>
        </Pressable>
      </View>
    );
  };

  const senderColor = (peer: string) => {
    const palette = [t.colors.accentInk, '#0F766E', '#B45309', '#1D4ED8', '#9D174D', '#6D28D9'];
    let h = 0;
    for (let i = 0; i < peer.length; i += 1) h = (h * 31 + peer.charCodeAt(i)) >>> 0;
    return palette[h % palette.length];
  };

  const toBubble = async () => {
    const base = facePopup();
    if (base) bubbleDone(await openChatBubble(base), base);
  };

  const bubbleDone = (r: BubbleResult, base: Parameters<typeof openChatBubble>[0]) => {
    // la chat passa nella bolla: nell'app si torna indietro, se no riaprendo l'app la stessa chat chiuderebbe la bolla
    if (r === 'ok') router.back();
    // 3/12: la bolla la disegna l'app (più chat insieme, il «+» per le altre): serve il permesso
    if (r === 'overlay') {
      void choose({
        title: 'Chat a bolla',
        message: 'Per la bolla tonda, con più chat insieme e il «+» per aprirne altre, Syncro Flow deve poter comparire sopra le altre app. Tocca «Consenti», accendi «Mostra sopra le altre app», poi torna qui e tocca di nuovo il tasto bolla.',
        options: [
          { key: 'allow', label: 'Consenti', description: 'Apre le impostazioni del telefono' },
          { key: 'system', label: 'Usa la bolla del telefono', tone: 'neutral' },
        ],
      }).then((key) => {
        if (key === 'allow') openOverlaySettings();
        else if (key === 'system') void openChatBubble(base, true).then((r2) => bubbleDone(r2, base));
      });
    }
    if (r === 'off') toast.warning('Bolle spente', 'Accendi le bolle per Syncro Flow: scegli «Tutte», torna qui e tocca di nuovo il tasto.');
    else if (r === 'unsupported') toast.warning('Bolle non disponibili', 'Questo telefono non ha le bolle (servono Android 11 o più recente).');
    else if (r === 'error') toast.error('La bolla non si è aperta', 'Controlla che le notifiche di Syncro Flow siano accese.');
  };

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.container}>
      <Backdrop />
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.headerBtn} accessibilityRole="button" accessibilityLabel={inBubble ? 'Tutte le chat' : 'Indietro'}>
          <AppIcon name="arrow-back" size={24} color={t.colors.textPrimary} />
        </Pressable>
        <Pressable
          style={styles.headerWho}
          disabled={conv.kind !== 'group' || inBubble}
          onPress={() => router.push({ pathname: '/chat/group', params: { id: conv.id } })}
          accessibilityRole={conv.kind === 'group' ? 'button' : 'header'}
          accessibilityLabel={conv.kind === 'group' ? `${title}, informazioni del gruppo` : title}
        >
          <Avatar
            id={conv.id}
            photo={conv.kind === 'group' ? undefined : chat.photoOf(conv.id)}
            online={conv.kind === 'direct' && directOk ? presence.online : undefined}
            away={presence.away}
            zoom
            name={title}
            group={conv.kind === 'group'}
            size={40}
          />
          <View style={styles.headerTexts}>
            <Text style={styles.headerName} numberOfLines={1}>{title}</Text>
            <Text style={styles.headerSub} numberOfLines={1}>
              {conv.kind === 'direct' && directOk
                ? presence.online
                  ? `${presenceLabel(presence, now)} · ${route === 'lan' ? 'stessa rete Wi-Fi' : route === 'net' ? 'da remoto, via internet' : 'i messaggi partono appena vi collegate'}`
                  : `${presenceLabel(presence, now)} · i messaggi partono appena si collega`
                : threadSubtitle(conv, state)}
            </Text>
          </View>
        </Pressable>
        {isAdmin && !inBubble && (
          <Pressable onPress={() => router.push({ pathname: '/chat/group', params: { id: conv.id } })} hitSlop={8} style={styles.headerBtn} accessibilityRole="button" accessibilityLabel="Modifica il gruppo">
            <AppIcon name="group-add" size={24} color={t.colors.accentInk} />
          </Pressable>
        )}
        {/* 3/12: la chat a bolla, come WhatsApp: la conversazione resta sopra le altre app mentre si lavora */}
        {!inBubble && bubblesAvailable && (
          <Pressable onPress={() => void toBubble()} hitSlop={8} style={styles.headerBtn} accessibilityRole="button" accessibilityLabel="Chat a bolla: resta sopra le altre app">
            <AppIcon name="picture-in-picture-alt" size={24} color={t.colors.accentInk} />
          </Pressable>
        )}
        {inBubble && (
          <Pressable onPress={() => void Linking.openURL(`syncroflow://chat/thread?id=${encodeURIComponent(conv.id)}`)} hitSlop={8} style={styles.headerBtn} accessibilityRole="button" accessibilityLabel="Apri nell'app">
            <AppIcon name="open-in-full" size={22} color={t.colors.accentInk} />
          </Pressable>
        )}
      </View>

      {/* 'padding' anche su Android: con lo schermo bordo a bordo (edgeToEdgeEnabled) la finestra non si accorcia più
          da sola quando sale la tastiera, e la casella del messaggio finiva sotto (S25 e Poco, 2/12) */}
      {/* nella bolla la tastiera la gestisce BubbleActivity.kt: qui il conto verrebbe sbagliato */}
      <KeyboardAvoidingView style={styles.flex} behavior={inBubble ? undefined : 'padding'} enabled={!inBubble}>
        <FlatList
          style={styles.flex}
          data={items}
          inverted
          keyExtractor={(i) => i.key}
          renderItem={renderItem}
          contentContainerStyle={styles.listContent}
          keyboardShouldPersistTaps="handled"
          ListFooterComponent={(
            <View style={styles.lockWrap}>
              <View style={styles.lock}>
                <AppIcon name="lock" size={14} color={t.colors.onWarningSurface} />
                <Text style={styles.lockText}>
                  {pendingPair
                    ? `Stai entrando nel team: aspetto la conferma dal telefono di ${title}.`
                    : 'I messaggi sono cifrati da telefono a telefono: chi li trasporta non li può leggere.'}
                </Text>
              </View>
            </View>
          )}
        />

        {canWrite ? (
          <View style={styles.composerWrap}>
            {replyTo && (
              <View style={styles.replyBar}>
                <View style={styles.replyAccent} />
                <View style={styles.flex}>
                  <Text style={styles.quoteName} numberOfLines={1}>{contactName(state.contacts, replyTo.from, state.me.id)}</Text>
                  <Text style={styles.quoteText} numberOfLines={1}>{replyTo.text}</Text>
                </View>
                <Pressable onPress={() => setReplyTo(null)} hitSlop={10} accessibilityRole="button" accessibilityLabel="Non rispondere">
                  <AppIcon name="close" size={20} color={t.colors.textSecondary} />
                </Pressable>
              </View>
            )}
            <View style={styles.composer}>
              <View style={styles.inputWrap}>
                <TextInput
                  ref={inputRef}
                  value={text}
                  onChangeText={setText}
                  placeholder="Messaggio"
                  placeholderTextColor={t.colors.placeholder}
                  style={styles.input}
                  multiline
                  maxLength={LIMITS.text}
                  accessibilityLabel="Scrivi un messaggio"
                />
              </View>
              <Pressable
                onPress={send}
                disabled={!canSend}
                style={[styles.sendBtn, !canSend && styles.sendOff]}
                accessibilityRole="button"
                accessibilityLabel="Invia"
                hitSlop={6}
              >
                <AppIcon name="send" size={22} color={t.colors.onAccent} />
              </Pressable>
            </View>
          </View>
        ) : (
          <View style={styles.leftBar}>
            <Text style={styles.leftText}>
              {conv.left ? 'Non fai più parte di questo gruppo.' : pendingPair ? 'Potrai scrivere appena il titolare ti fa entrare nel team.' : 'Questa persona non è nel tuo team.'}
            </Text>
          </View>
        )}
      </KeyboardAvoidingView>

      <Sheet visible={!!picked} onClose={() => setPicked(null)} title="Messaggio">
        {picked && (
          <>
            {picked.from === state.me.id && picked.to && (
              <View style={styles.detail}>
                {Object.entries(picked.to).map(([peer, st]) => (
                  <View key={peer} style={styles.detailRow}>
                    <StatusTicks status={st} size={18} />
                    <Text style={styles.detailText}>{contactName(state.contacts, peer)}: {statusLabel(st).toLowerCase()}</Text>
                  </View>
                ))}
              </View>
            )}
            {canWrite && (
              <Pressable
                style={styles.menuRow}
                onPress={() => { setReplyTo(picked); setPicked(null); setTimeout(() => inputRef.current?.focus(), 250); }}
                accessibilityRole="button"
              >
                <AppIcon name="reply" size={22} color={t.colors.accentInk} />
                <Text style={styles.menuText}>Rispondi</Text>
              </Pressable>
            )}
            <Pressable style={styles.menuRow} onPress={() => { void setStringAsync(picked.text); setPicked(null); }} accessibilityRole="button">
              <AppIcon name="content-copy" size={22} color={t.colors.accentInk} />
              <Text style={styles.menuText}>Copia il testo</Text>
            </Pressable>
          </>
        )}
      </Sheet>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((t) => {
  const mine = t.dark ? withAlpha(t.colors.accent, 0.28) : withAlpha(t.colors.accent, 0.16);
  return {
    container: { flex: 1, backgroundColor: t.colors.background },
    flex: { flex: 1 },
    header: {
      flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 60, paddingHorizontal: 4,
      borderBottomWidth: 1, borderBottomColor: t.colors.borderLight, backgroundColor: t.colors.background,
    },
    headerBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22 },
    headerTitle: { flex: 1, fontSize: 20, fontWeight: t.weights.strong, color: t.colors.textPrimary },
    headerWho: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 },
    headerTexts: { flex: 1, minWidth: 0 },
    headerName: { fontSize: 17, lineHeight: 22, fontWeight: t.weights.strong, color: t.colors.textPrimary },
    headerSub: { fontSize: 12.5, lineHeight: 17, color: t.colors.textSecondary },
    center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
    centerText: { fontSize: 15, lineHeight: 22, color: t.colors.textSecondary, textAlign: 'center' },
    listContent: { paddingHorizontal: 10, paddingVertical: 8 },
    lockWrap: { alignItems: 'center', paddingVertical: 10, paddingHorizontal: 24 },
    lock: {
      flexDirection: 'row', gap: 6, alignItems: 'flex-start', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10,
      backgroundColor: t.colors.warningSurface, borderWidth: 1, borderColor: t.colors.warningSurfaceBorder, maxWidth: 420,
    },
    lockText: { flexShrink: 1, fontSize: 12.5, lineHeight: 17, color: t.colors.onWarningSurface, textAlign: 'center' },
    dayWrap: { alignItems: 'center', marginVertical: 8 },
    day: {
      fontSize: 12.5, lineHeight: 16, fontWeight: '600', color: t.colors.textSecondary, overflow: 'hidden',
      backgroundColor: t.colors.surface, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 4, borderWidth: 1, borderColor: t.colors.borderLight,
    },
    system: { fontSize: 12.5, lineHeight: 17, color: t.colors.textSecondary, textAlign: 'center', paddingHorizontal: 24 },
    bubbleRow: { flexDirection: 'row', marginTop: 2 },
    rowFirst: { marginTop: 8 },
    rowMine: { justifyContent: 'flex-end', paddingLeft: 48 },
    rowTheirs: { justifyContent: 'flex-start', paddingRight: 48 },
    bubble: {
      maxWidth: '100%', borderRadius: 16, paddingHorizontal: 11, paddingTop: 7, paddingBottom: 7,
      ...t.shadows.small,
    },
    bubbleMine: { backgroundColor: mine, borderWidth: 1, borderColor: withAlpha(t.colors.accent, 0.25) },
    bubbleTheirs: { backgroundColor: t.colors.surface, borderWidth: 1, borderColor: t.colors.borderLight },
    tailMine: { borderTopRightRadius: 4 },
    tailTheirs: { borderTopLeftRadius: 4 },
    sender: { fontSize: 13, lineHeight: 18, fontWeight: '700', marginBottom: 2 },
    body: { fontSize: 16, lineHeight: 22, color: t.colors.textPrimary },
    spacer: { fontSize: 12, color: 'transparent' },
    meta: { position: 'absolute', right: 9, bottom: 5, flexDirection: 'row', alignItems: 'center', gap: 3 },
    time: { fontSize: 11, lineHeight: 14, color: t.colors.textMuted },
    quote: {
      borderLeftWidth: 3, borderLeftColor: t.colors.accent, backgroundColor: withAlpha(t.colors.textPrimary, 0.05),
      borderRadius: 6, paddingHorizontal: 8, paddingVertical: 4, marginBottom: 5,
    },
    quoteName: { fontSize: 13, lineHeight: 17, fontWeight: '700', color: t.colors.accentInk },
    quoteText: { fontSize: 13, lineHeight: 18, color: t.colors.textSecondary },
    composerWrap: { borderTopWidth: 1, borderTopColor: t.colors.borderLight, backgroundColor: t.colors.background, paddingTop: 6, paddingBottom: 8 },
    replyBar: {
      flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 10, marginBottom: 6, padding: 8, borderRadius: 10,
      backgroundColor: t.colors.surface, borderWidth: 1, borderColor: t.colors.borderLight,
    },
    replyAccent: { width: 3, alignSelf: 'stretch', borderRadius: 2, backgroundColor: t.colors.accent },
    composer: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingHorizontal: 10 },
    inputWrap: {
      flex: 1, minHeight: 48, justifyContent: 'center', backgroundColor: t.colors.input, borderRadius: 24, borderWidth: 1,
      borderColor: t.colors.inputBorder === t.colors.input ? t.colors.border : t.colors.inputBorder, paddingHorizontal: 16, paddingVertical: 6,
    },
    input: { color: t.colors.inputText, fontSize: 16, lineHeight: 21, maxHeight: 120, paddingVertical: 4 },
    sendBtn: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center', backgroundColor: t.colors.accent },
    sendOff: { opacity: 0.4 },
    leftBar: { padding: 16, alignItems: 'center', borderTopWidth: 1, borderTopColor: t.colors.borderLight },
    leftText: { fontSize: 14, color: t.colors.textSecondary },
    detail: { gap: 6, marginBottom: 8 },
    detailRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    detailText: { fontSize: 14, color: t.colors.textSecondary },
    menuRow: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 52 },
    menuText: { fontSize: 16, color: t.colors.textPrimary, fontWeight: '500' },
  };
});
