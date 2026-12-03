// Chat (ticket 37, CHAT2): elenco delle conversazioni, come nelle app di messaggi. Si apre dalla Home.
// - Prima di tutto il nome (minimo di OP1): senza, i colleghi non saprebbero chi scrive.
// - Una riga per conversazione: avatar, nome, ultima riga con le spunte se è mia, ora, pallino dei non letti.
// - Il pulsante in basso apre «Nuova conversazione»: collega un collega (QR), nuovo gruppo, o un collega già collegato.
// - Senza collegamento lo dice in una riga: i messaggi scritti restano in attesa e partono da soli.
import React, { useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from '../../navigation/compat';
import { AppIcon } from '../../../components/ui/AppIcon';
import { Avatar } from '../../../components/ui/Avatar';
import { Backdrop } from '../../../components/ui/Backdrop';
import { GradientFill } from '../../../components/ui/GradientFill';
import { Sheet } from '../../../components/ui/Sheet';
import { cardSurface } from '../../../components/ui/surfaces';
import { Text, TextInput } from '../../../components/ui/Text';
import { makeStyles, useTheme } from '../../../contexts/ThemeContext';
import { useChat } from '../../../contexts/ChatContext';
import { badgeText, conversationRows, listTime, statusLabel, type ConversationRow } from '../../../utils/chat/view';
import { StatusTicks } from './StatusTicks';
import { useInBubble } from './bubbleMode';

export default function ChatListScreen() {
  const t = useTheme();
  const styles = useStyles();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const chat = useChat();
  // nella chat a bolla: solo conversazioni e colleghi (Team e gruppi stanno nell'app)
  const inBubble = useInBubble();
  const [menu, setMenu] = useState(false);
  const [name, setName] = useState('');
  const now = Date.now();

  const rows = chat.state ? conversationRows(chat.state, chat.messages) : [];
  // solo i colleghi del team (i collegamenti col QR di prima restano nella storia, non per scrivere)
  const contacts = chat.state ? Object.values(chat.state.contacts).filter((c) => chat.canTalk(c.id)).sort((a, b) => a.name.localeCompare(b.name, 'it')) : [];
  const open = (id: string) => router.push({ pathname: '/chat/thread', params: { id } });
  const go = (path: string) => { setMenu(false); setTimeout(() => router.push(path), 0); };

  const header = (
    <View style={styles.header}>
      {!inBubble && (
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.headerBtn} accessibilityRole="button" accessibilityLabel="Indietro">
          <AppIcon name="arrow-back" size={24} color={t.colors.textPrimary} />
        </Pressable>
      )}
      <Text style={styles.headerTitle} accessibilityRole="header">Chat</Text>
      {chat.status === 'ready' && !chat.needsName && !inBubble && (
        <Pressable onPress={() => router.push('/team')} hitSlop={8} style={styles.headerBtn} accessibilityRole="button" accessibilityLabel="Team e collegamento">
          <AppIcon name="connect-without-contact" size={24} color={t.colors.accentInk} />
        </Pressable>
      )}
    </View>
  );

  if (chat.status !== 'ready') {
    return (
      <SafeAreaView edges={['top', 'bottom']} style={styles.container}>
        <Backdrop />
        {header}
        <View style={styles.center}>
          <AppIcon name={chat.status === 'loading' ? 'hourglass-empty' : 'error-outline'} size={40} color={t.colors.textMuted} />
          <Text style={styles.emptyTitle}>{chat.status === 'loading' ? 'Apro la chat…' : 'La chat non è disponibile'}</Text>
          {!!chat.problem && <Text style={styles.emptyText}>{chat.problem}</Text>}
        </View>
      </SafeAreaView>
    );
  }

  if (chat.needsName) {
    const ready = name.trim().length > 0;
    return (
      <SafeAreaView edges={['top', 'bottom']} style={styles.container}>
        <Backdrop />
        {header}
        <View style={styles.nameWrap}>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Come ti chiami?</Text>
            <Text style={styles.cardText}>È il nome che i colleghi vedono accanto ai tuoi messaggi. Lo puoi cambiare in Impostazioni › Accesso.</Text>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Per esempio: Mario"
              placeholderTextColor={t.colors.placeholder}
              style={styles.input}
              maxLength={40}
              autoFocus
              returnKeyType="done"
              onSubmitEditing={() => ready && chat.setName(name)}
              accessibilityLabel="Il tuo nome"
            />
            <Pressable
              style={[styles.primaryBtn, !ready && styles.off]}
              disabled={!ready}
              onPress={() => chat.setName(name)}
              accessibilityRole="button"
              accessibilityLabel="Continua"
            >
              <GradientFill gradient={t.gradients.button} style={{ borderRadius: t.radius.button }} />
              <Text style={styles.primaryBtnText}>Continua</Text>
            </Pressable>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  const renderRow = ({ item }: { item: ConversationRow }) => (
    <Pressable
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
      onPress={() => open(item.id)}
      accessibilityRole="button"
      accessibilityLabel={`${item.title}. ${item.unread ? `${item.unread} non letti. ` : ''}${item.status ? `${statusLabel(item.status)}. ` : ''}${item.preview}`}
    >
      <Avatar
        id={item.id}
        photo={item.kind === 'group' ? undefined : chat.photoOf(item.id)}
        online={item.kind === 'group' || !chat.canTalk(item.id) ? undefined : chat.presenceOf(item.id).online}
        away={item.kind === 'group' ? undefined : chat.presenceOf(item.id).away}
        name={item.title}
        group={item.kind === 'group'}
        size={50}
      />
      <View style={styles.rowBody}>
        <View style={styles.rowTop}>
          <Text style={styles.rowTitle} numberOfLines={1}>{item.title}</Text>
          <Text style={[styles.rowTime, item.unread > 0 && styles.rowTimeUnread]}>{listTime(item.time, now)}</Text>
        </View>
        <View style={styles.rowBottom}>
          {item.status && <StatusTicks status={item.status} size={16} />}
          <Text style={[styles.rowPreview, item.unread > 0 && styles.rowPreviewUnread]} numberOfLines={1}>
            {item.pending && !item.preview ? 'In attesa che confermi' : item.preview || 'Nessun messaggio'}
          </Text>
          {item.unread > 0 && (
            <View style={styles.badge}><Text style={styles.badgeText}>{badgeText(item.unread)}</Text></View>
          )}
        </View>
      </View>
    </Pressable>
  );

  return (
    <SafeAreaView edges={['top']} style={styles.container}>
      <Backdrop />
      {header}
      {contacts.length > 0 && !chat.reachable && (
        <View style={styles.strip} accessibilityRole="alert">
          <AppIcon name="cloud-off" size={16} color={t.colors.onWarningSurface} />
          <Text style={styles.stripText}>Nessun collega raggiungibile adesso: ciò che scrivi parte appena vi collegate (stessa rete Wi-Fi o internet).</Text>
        </View>
      )}
      {chat.storageError && (
        <View style={styles.strip} accessibilityRole="alert">
          <AppIcon name="sd-storage" size={16} color={t.colors.onWarningSurface} />
          <Text style={styles.stripText}>Memoria del telefono piena: i messaggi nuovi potrebbero non restare salvati.</Text>
        </View>
      )}
      {rows.length === 0 ? (
        <View style={styles.center}>
          <View style={styles.emptyIcon}><AppIcon name="forum" size={34} color={t.colors.accentInk} /></View>
          <Text style={styles.emptyTitle}>Qui parli coi colleghi</Text>
          <Text style={styles.emptyText}>
            I colleghi del team compaiono qui da soli. Il titolare (o chi ha il permesso) invita gli operatori dal Team; i messaggi li leggete solo voi.
          </Text>
          {!inBubble && <Pressable style={styles.primaryBtn} onPress={() => router.push('/team')} accessibilityRole="button">
            <GradientFill gradient={t.gradients.button} style={{ borderRadius: t.radius.button }} />
            <AppIcon name="groups" size={20} color={t.colors.onButton} />
            <Text style={styles.primaryBtnText}>{chat.state?.team && !chat.state.team.left ? 'Invita nel team' : 'Team e inviti'}</Text>
          </Pressable>}
        </View>
      ) : (
        <FlatList
          data={rows}
          keyExtractor={(r) => r.id}
          renderItem={renderRow}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
          contentContainerStyle={{ paddingBottom: insets.bottom + 96 }}
        />
      )}

      {rows.length > 0 && (
        <Pressable
          style={[styles.fab, { bottom: insets.bottom + 20 }]}
          onPress={() => setMenu(true)}
          accessibilityRole="button"
          accessibilityLabel="Nuova conversazione"
        >
          <GradientFill gradient={t.gradients.button} style={{ borderRadius: 28 }} />
          <AppIcon name="add-comment" size={24} color={t.colors.onButton} />
        </Pressable>
      )}

      <Sheet visible={menu} onClose={() => setMenu(false)} title="Nuova conversazione">
        {!inBubble && <>
        <Pressable style={styles.menuRow} onPress={() => go('/team')} accessibilityRole="button">
          <View style={styles.menuIcon}><AppIcon name="person-add-alt-1" size={22} color={t.colors.accentInk} /></View>
          <View style={styles.rowBody}>
            <Text style={styles.menuTitle}>{chat.isOwner || chat.mayDo('invitare') ? 'Invita un operatore' : 'Team e collegamento'}</Text>
            <Text style={styles.menuSub}>{chat.isOwner || chat.mayDo('invitare') ? 'Col QR, un codice o un link' : 'Chi c’è e come vi collegate'}</Text>
          </View>
        </Pressable>
        <Pressable style={styles.menuRow} onPress={() => go('/chat/group')} accessibilityRole="button">
          <View style={styles.menuIcon}><AppIcon name="group-add" size={22} color={t.colors.accentInk} /></View>
          <View style={styles.rowBody}>
            <Text style={styles.menuTitle}>Nuovo gruppo</Text>
            <Text style={styles.menuSub}>Un reparto, un turno, un lavoro</Text>
          </View>
        </Pressable>
        </>}
        {contacts.length > 0 && <Text style={styles.menuSection}>Colleghi</Text>}
        {contacts.map((c) => (
          <Pressable
            key={c.id}
            style={styles.menuRow}
            onPress={() => { setMenu(false); setTimeout(() => open(c.id), 0); }}
            accessibilityRole="button"
          >
            <Avatar id={c.id} photo={chat.photoOf(c.id)} name={c.name} size={40} />
            <View style={styles.rowBody}>
              <Text style={styles.menuTitle}>{c.name}</Text>
              {c.state === 'pending' && <Text style={styles.menuSub}>In attesa che confermi</Text>}
            </View>
          </Pressable>
        ))}
      </Sheet>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((t) => ({
  container: { flex: 1, backgroundColor: t.colors.background },
  header: {
    flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 56,
    paddingHorizontal: Math.max(t.spacing.screenPadding - 8, 4),
    borderBottomWidth: 1, borderBottomColor: t.colors.borderLight,
  },
  headerBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22 },
  headerTitle: { flex: 1, fontSize: t.title.size > 26 ? 24 : 22, fontWeight: t.title.weight, color: t.colors.textPrimary, letterSpacing: t.title.tracking },
  strip: {
    flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: t.spacing.screenPadding, paddingVertical: 8,
    backgroundColor: t.colors.warningSurface, borderBottomWidth: 1, borderBottomColor: t.colors.warningSurfaceBorder,
  },
  stripText: { flex: 1, fontSize: 13, lineHeight: 18, color: t.colors.onWarningSurface },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 76, paddingHorizontal: t.spacing.screenPadding, paddingVertical: 12 },
  rowPressed: { backgroundColor: t.colors.accentSoft },
  rowBody: { flex: 1, minWidth: 0 },
  rowTop: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  rowTitle: { flex: 1, fontSize: 16, lineHeight: 22, fontWeight: t.weights.strong, color: t.colors.textPrimary },
  rowTime: { fontSize: 12, lineHeight: 16, color: t.colors.textMuted },
  rowTimeUnread: { color: t.colors.accentInk, fontWeight: '600' },
  rowBottom: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  rowPreview: { flex: 1, fontSize: 14, lineHeight: 20, color: t.colors.textSecondary },
  rowPreviewUnread: { color: t.colors.textPrimary, fontWeight: '500' },
  badge: { minWidth: 22, height: 22, borderRadius: 11, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: t.colors.accent, marginLeft: 6 },
  badgeText: { fontSize: 12, lineHeight: 16, fontWeight: '700', color: t.colors.onAccent },
  separator: { height: 1, backgroundColor: t.colors.borderLight, marginLeft: t.spacing.screenPadding + 64 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 32, gap: 12 },
  emptyIcon: { width: 72, height: 72, borderRadius: 36, alignItems: 'center', justifyContent: 'center', backgroundColor: t.colors.accentSoft },
  emptyTitle: { fontSize: 19, lineHeight: 26, fontWeight: t.weights.strong, color: t.colors.textPrimary, textAlign: 'center' },
  emptyText: { fontSize: 15, lineHeight: 22, color: t.colors.textSecondary, textAlign: 'center', marginBottom: 8 },
  nameWrap: { padding: t.spacing.screenPadding },
  card: { ...cardSurface(t), padding: 16, gap: 10 },
  cardTitle: { fontSize: 19, lineHeight: 26, fontWeight: t.weights.strong, color: t.colors.textPrimary },
  cardText: { fontSize: 14, lineHeight: 20, color: t.colors.textSecondary },
  input: {
    minHeight: t.input.height, color: t.colors.inputText, backgroundColor: t.colors.input, borderRadius: t.radius.input,
    borderWidth: 1, borderColor: t.colors.inputBorder === t.colors.input ? t.colors.border : t.colors.inputBorder,
    paddingHorizontal: 14, fontSize: 16,
  },
  primaryBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 48, alignSelf: 'stretch',
    backgroundColor: t.colors.button, borderRadius: t.radius.button, overflow: 'hidden', paddingHorizontal: 20,
  },
  primaryBtnText: { color: t.colors.onButton, fontWeight: '600', fontSize: 15 },
  off: { opacity: 0.45 },
  fab: {
    position: 'absolute', right: 20, width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center',
    backgroundColor: t.colors.button, overflow: 'hidden', ...t.shadows.button,
  },
  menuRow: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 60, paddingVertical: 8 },
  menuIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: t.colors.accentSoft },
  menuTitle: { fontSize: 16, lineHeight: 22, fontWeight: t.weights.strong, color: t.colors.textPrimary },
  menuSub: { fontSize: 13, lineHeight: 18, color: t.colors.textSecondary },
  menuSection: { ...t.typography.sectionHeader, marginTop: 12, marginBottom: 4 },
}));
