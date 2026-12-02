// Chat (ticket 37, CHAT2): nuovo gruppo, o le informazioni di un gruppo.
// - Senza `id`: nome del gruppo e colleghi da mettere dentro (fra quelli già collegati) → «Crea il gruppo».
// - Con `id`: chi l'ha creato cambia nome e membri; gli altri vedono solo chi c'è.
// Chi crea il gruppo presenta i membri tra loro: non serve che si siano letti il codice a vicenda.
import React, { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from '../../navigation/compat';
import { AppIcon } from '../../../components/ui/AppIcon';
import { Avatar } from '../../../components/ui/Avatar';
import { Backdrop } from '../../../components/ui/Backdrop';
import { GradientFill } from '../../../components/ui/GradientFill';
import { cardSurface } from '../../../components/ui/surfaces';
import { Text, TextInput } from '../../../components/ui/Text';
import { makeStyles, useTheme } from '../../../contexts/ThemeContext';
import { useChat } from '../../../contexts/ChatContext';
import { contactName } from '../../../utils/chat/view';
import { LIMITS } from '../../../utils/chat/wire';
import type { PeerId } from '../../../utils/chat/types';

export default function ChatGroupScreen() {
  const t = useTheme();
  const styles = useStyles();
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const chat = useChat();
  const state = chat.state;
  const existing = typeof id === 'string' && state ? state.convs[id] : undefined;
  const editable = !existing || (existing.admin === state?.me.id && !existing.left);
  const [name, setName] = useState(existing?.name ?? '');
  const [chosen, setChosen] = useState<PeerId[]>(() => existing ? existing.members.filter((m) => m !== state?.me.id) : []);

  const contacts = state ? Object.values(state.contacts).filter((c) => chat.canTalk(c.id)).sort((a, b) => a.name.localeCompare(b.name, 'it')) : [];
  const toggle = (peer: PeerId) => setChosen((c) => (c.includes(peer) ? c.filter((x) => x !== peer) : [...c, peer]));
  const valid = name.trim().length > 0 && chosen.length > 0;

  const save = () => {
    if (!valid) return;
    if (existing) {
      chat.updateGroup(existing.id, { name, members: chosen });
      router.back();
    } else {
      const g = chat.createGroup(name, chosen);
      if (g) router.replace({ pathname: '/chat/thread', params: { id: g.id } });
    }
  };

  const title = existing ? (editable ? 'Modifica il gruppo' : 'Gruppo') : 'Nuovo gruppo';

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.container}>
      <Backdrop />
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.headerBtn} accessibilityRole="button" accessibilityLabel="Indietro">
          <AppIcon name="arrow-back" size={24} color={t.colors.textPrimary} />
        </Pressable>
        <Text style={styles.headerTitle} accessibilityRole="header">{title}</Text>
      </View>
      {!state ? (
        <View style={styles.center}><Text style={styles.note}>{chat.problem || 'Apro la chat…'}</Text></View>
      ) : !editable && existing ? (
        <ScrollView contentContainerStyle={styles.scroll}>
          <View style={styles.card}>
            <View style={styles.groupHead}>
              <Avatar id={existing.id} name={existing.name} group size={56} />
              <Text style={styles.groupName}>{existing.name}</Text>
            </View>
            <Text style={styles.note}>
              {existing.left ? 'Non fai più parte di questo gruppo.' : `Lo ha creato ${contactName(state.contacts, existing.admin ?? '', state.me.id)}: solo lui o lei lo può cambiare.`}
            </Text>
          </View>
          <Text style={styles.section}>{existing.members.length} persone</Text>
          <View style={styles.card}>
            {existing.members.map((m, i) => (
              <View key={m} style={[styles.person, i > 0 && styles.personLine]}>
                <Avatar id={m} photo={chat.photoOf(m)} zoom name={contactName(state.contacts, m, state.me.id)} size={40} />
                <Text style={styles.personName}>{contactName(state.contacts, m, state.me.id)}</Text>
                {m === existing.admin && <Text style={styles.tag}>Ha creato il gruppo</Text>}
              </View>
            ))}
          </View>
        </ScrollView>
      ) : (
        <>
          <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
            <View style={styles.card}>
              <Text style={styles.label}>Nome del gruppo</Text>
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="Per esempio: Magazzino, Turno mattina"
                placeholderTextColor={t.colors.placeholder}
                style={styles.input}
                maxLength={LIMITS.groupName}
                accessibilityLabel="Nome del gruppo"
              />
            </View>
            <Text style={styles.section}>Chi c'è nel gruppo ({chosen.length + 1})</Text>
            {contacts.length === 0 ? (
              <View style={styles.card}>
                <Text style={styles.note}>Nel team non c'è ancora nessun collega: il titolare li invita dal Team.</Text>
                <Pressable onPress={() => router.replace('/team')} accessibilityRole="button"><Text style={styles.link}>Team e inviti</Text></Pressable>
              </View>
            ) : (
              <View style={styles.card}>
                {contacts.map((c, i) => {
                  const on = chosen.includes(c.id);
                  return (
                    <Pressable
                      key={c.id}
                      style={[styles.person, i > 0 && styles.personLine]}
                      onPress={() => toggle(c.id)}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: on }}
                      accessibilityLabel={c.name}
                    >
                      <Avatar id={c.id} photo={chat.photoOf(c.id)} name={c.name} size={40} />
                      <Text style={styles.personName}>{c.name}</Text>
                      <View style={[styles.check, on && styles.checkOn]}>
                        {on && <AppIcon name="check" size={18} color={t.colors.onAccent} />}
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            )}
            <Text style={styles.hint}>
              Ogni membro riceve i nomi e le chiavi degli altri: i messaggi del gruppo restano cifrati per ciascuno.
              {existing ? ' Chi togli non riceve più niente da quel momento.' : ''}
            </Text>
          </ScrollView>
          <View style={styles.footer}>
            <Pressable style={[styles.primaryBtn, !valid && styles.off]} disabled={!valid} onPress={save} accessibilityRole="button">
              <GradientFill gradient={t.gradients.button} style={{ borderRadius: t.radius.button }} />
              <Text style={styles.primaryBtnText}>{existing ? 'Salva' : 'Crea il gruppo'}</Text>
            </Pressable>
          </View>
        </>
      )}
    </SafeAreaView>
  );
}

const useStyles = makeStyles((t) => ({
  container: { flex: 1, backgroundColor: t.colors.background },
  header: {
    flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 56, paddingHorizontal: 4,
    borderBottomWidth: 1, borderBottomColor: t.colors.borderLight,
  },
  headerBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22 },
  headerTitle: { flex: 1, fontSize: 20, fontWeight: t.weights.strong, color: t.colors.textPrimary },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  scroll: { padding: t.spacing.screenPadding, gap: 10, paddingBottom: 24 },
  card: { ...cardSurface(t), paddingHorizontal: 16, paddingVertical: 12, gap: 8 },
  label: { ...t.typography.cardLabel, fontSize: 13 },
  input: {
    minHeight: t.input.height, color: t.colors.inputText, backgroundColor: t.colors.input, borderRadius: t.radius.input, borderWidth: 1,
    borderColor: t.colors.inputBorder === t.colors.input ? t.colors.border : t.colors.inputBorder, paddingHorizontal: 14, fontSize: 16,
  },
  section: { ...t.typography.sectionHeader, marginTop: 8 },
  person: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56 },
  personLine: { borderTopWidth: 1, borderTopColor: t.colors.borderLight },
  personName: { flex: 1, fontSize: 16, fontWeight: '500', color: t.colors.textPrimary },
  tag: { fontSize: 12, color: t.colors.accentInk, fontWeight: '600' },
  check: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: t.colors.checkRing, alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: t.colors.accent, borderColor: t.colors.accent },
  groupHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  groupName: { flex: 1, fontSize: 19, fontWeight: t.weights.strong, color: t.colors.textPrimary },
  note: { fontSize: 14, lineHeight: 20, color: t.colors.textSecondary },
  hint: { fontSize: 12.5, lineHeight: 18, color: t.colors.textMuted, paddingHorizontal: 4 },
  link: { fontSize: 15, fontWeight: t.weights.strong, color: t.colors.accentInk, paddingVertical: 6 },
  footer: { padding: t.spacing.screenPadding, borderTopWidth: 1, borderTopColor: t.colors.borderLight },
  primaryBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 50,
    backgroundColor: t.colors.button, borderRadius: t.radius.button, overflow: 'hidden', paddingHorizontal: 16,
  },
  primaryBtnText: { color: t.colors.onButton, fontWeight: '600', fontSize: 16 },
  off: { opacity: 0.45 },
}));
