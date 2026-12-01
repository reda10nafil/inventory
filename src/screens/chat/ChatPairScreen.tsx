// Chat (ticket 37, CHAT2): collegare il telefono di un collega. Basta UNA lettura: uno mostra il suo codice, l'altro lo
// legge; il secondo manda al primo una richiesta cifrata e i due restano collegati. Il codice contiene la chiave
// pubblica, un invito che vale 24 ore e una volta sola, e il nome.
// - «Il mio codice»: QR grande e lo stesso codice in lettere (si può mandare per messaggio o copiare).
// - «Leggi il codice del collega»: fotocamera; oppure «Scrivi o incolla il codice».
// - Arriva anche da un link `syncroflow://chat/pair?code=…`: il codice è già scritto, si conferma col pulsante.
import React, { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, Share, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import QRCode from 'react-native-qrcode-svg';
import { useLocalSearchParams, useRouter } from '../../navigation/compat';
import BarcodeScanner from '../../../components/BarcodeScanner';
import { AppIcon } from '../../../components/ui/AppIcon';
import { Avatar } from '../../../components/ui/Avatar';
import { Backdrop } from '../../../components/ui/Backdrop';
import { GradientFill } from '../../../components/ui/GradientFill';
import { cardSurface } from '../../../components/ui/surfaces';
import { Text, TextInput } from '../../../components/ui/Text';
import { makeStyles, useTheme } from '../../../contexts/ThemeContext';
import { useChat } from '../../../contexts/ChatContext';
import { setStringAsync } from '../../lib/clipboard';
import { codeError, readCode } from '../../../utils/chat/wire';

export default function ChatPairScreen() {
  const t = useTheme();
  const styles = useStyles();
  const router = useRouter();
  const params = useLocalSearchParams<{ code?: string }>();
  const chat = useChat();
  const [scanning, setScanning] = useState(false);
  const [typing, setTyping] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const ready = chat.status === 'ready';
  const { invite } = chat;
  const myId = chat.state?.me.id;
  const myCode = useMemo(() => (ready ? invite() : ''), [ready, invite, chat.state?.me.name]);

  // Codice arrivato da un link: scritto nella casella, da confermare
  useEffect(() => {
    if (typeof params.code === 'string' && params.code) { setTyping(true); setText(params.code); }
  }, [params.code]);

  const candidate = text.trim() ? readCode(text, myId) : null;

  const accept = (value: string) => {
    const r = chat.acceptCode(value);
    if (!r.ok) { setError(codeError(r.reason)); return; }
    setError('');
    router.replace({ pathname: '/chat/thread', params: { id: r.code.id } });
  };

  const share = async () => {
    try { await Share.share({ message: `Codice per la chat di Syncro Flow:\n${myCode}` }); } catch { /* chiusa */ }
  };
  const copy = async () => {
    try { await setStringAsync(myCode); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* niente */ }
  };

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.container}>
      <Backdrop />
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={12} style={styles.headerBtn} accessibilityRole="button" accessibilityLabel="Indietro">
          <AppIcon name="arrow-back" size={24} color={t.colors.textPrimary} />
        </Pressable>
        <Text style={styles.headerTitle} accessibilityRole="header">Collega un collega</Text>
      </View>

      {!ready ? (
        <View style={styles.center}><Text style={styles.note}>{chat.problem || 'Apro la chat…'}</Text></View>
      ) : (
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Il mio codice</Text>
            <Text style={styles.note}>Fallo leggere al collega con «Leggi il codice» nella sua Chat.</Text>
            <View style={styles.qrWrap}>
              <View style={styles.qrBox}>
                <QRCode value={myCode} size={220} color={t.colors.qrInk} backgroundColor={t.colors.qrPaper} ecl="M" />
              </View>
              <View style={styles.me}>
                <Avatar id={myId ?? ''} name={chat.state?.me.name ?? ''} size={28} />
                <Text style={styles.meName}>{chat.state?.me.name}</Text>
              </View>
            </View>
            <Text style={styles.codeLabel}>Il codice in lettere</Text>
            <Text style={styles.code} selectable testID="chat-mio-codice">{myCode}</Text>
            <View style={styles.buttons}>
              <Pressable style={styles.secondaryBtn} onPress={copy} accessibilityRole="button">
                <AppIcon name={copied ? 'check' : 'content-copy'} size={18} color={t.colors.onButtonSecondary} />
                <Text style={styles.secondaryBtnText}>{copied ? 'Copiato' : 'Copia'}</Text>
              </Pressable>
              <Pressable style={styles.secondaryBtn} onPress={share} accessibilityRole="button">
                <AppIcon name="share" size={18} color={t.colors.onButtonSecondary} />
                <Text style={styles.secondaryBtnText}>Manda</Text>
              </Pressable>
            </View>
            <Text style={styles.hint}>Vale 24 ore e per un solo collega: dopo se ne crea uno nuovo da solo.</Text>
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>Il codice del collega</Text>
            <Pressable style={styles.primaryBtn} onPress={() => { setError(''); setScanning(true); }} accessibilityRole="button">
              <GradientFill gradient={t.gradients.button} style={{ borderRadius: t.radius.button }} />
              <AppIcon name="qr-code-scanner" size={20} color={t.colors.onButton} />
              <Text style={styles.primaryBtnText}>Leggi il codice del collega</Text>
            </Pressable>
            {!typing ? (
              <Pressable onPress={() => setTyping(true)} accessibilityRole="button" style={styles.linkWrap}>
                <Text style={styles.link}>Scrivi o incolla il codice</Text>
              </Pressable>
            ) : (
              <View style={styles.typeBox}>
                <TextInput
                  value={text}
                  onChangeText={(v) => { setText(v); setError(''); }}
                  placeholder="SFCHAT1…"
                  placeholderTextColor={t.colors.placeholder}
                  style={styles.input}
                  autoCapitalize="none"
                  autoCorrect={false}
                  multiline
                  accessibilityLabel="Codice del collega"
                  testID="chat-codice-collega"
                />
                {candidate?.ok && (
                  <View style={styles.found}>
                    <Avatar id={candidate.code.id} name={candidate.code.name} size={36} />
                    <Text style={styles.foundText}>Collegarti con <Text style={styles.bold}>{candidate.code.name || 'questo collega'}</Text>?</Text>
                  </View>
                )}
                <Pressable
                  style={[styles.primaryBtn, !text.trim() && styles.off]}
                  disabled={!text.trim()}
                  onPress={() => accept(text)}
                  accessibilityRole="button"
                  testID="chat-collegati"
                >
                  <GradientFill gradient={t.gradients.button} style={{ borderRadius: t.radius.button }} />
                  <Text style={styles.primaryBtnText}>Collegati</Text>
                </Pressable>
              </View>
            )}
            {!!error && <Text style={styles.error} accessibilityRole="alert">{error}</Text>}
          </View>
        </ScrollView>
      )}

      <Modal visible={scanning} animationType="slide" onRequestClose={() => setScanning(false)}>
        {scanning ? (
          <BarcodeScanner
            onScan={({ data }) => { setScanning(false); accept(data); }}
            onClose={() => setScanning(false)}
          />
        ) : null}
      </Modal>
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
  scroll: { padding: t.spacing.screenPadding, gap: 12 },
  card: { ...cardSurface(t), padding: 16, gap: 10 },
  cardTitle: { fontSize: 17, lineHeight: 22, fontWeight: t.weights.strong, color: t.colors.textPrimary },
  note: { fontSize: 14, lineHeight: 20, color: t.colors.textSecondary },
  qrWrap: { alignItems: 'center', gap: 10, paddingVertical: 6 },
  qrBox: { backgroundColor: t.colors.qrPaper, padding: 14, borderRadius: t.radius.tile },
  me: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  meName: { fontSize: 15, fontWeight: t.weights.strong, color: t.colors.textPrimary },
  codeLabel: { ...t.typography.cardLabel, fontSize: 12, marginTop: 4 },
  code: { fontSize: 11.5, lineHeight: 16, color: t.colors.textSecondary, fontFamily: 'monospace' },
  buttons: { flexDirection: 'row', gap: 10 },
  secondaryBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 44,
    backgroundColor: t.colors.buttonSecondary, borderWidth: 1, borderColor: t.colors.buttonSecondaryBorder, borderRadius: t.radius.button,
  },
  secondaryBtnText: { color: t.colors.onButtonSecondary, fontWeight: '600', fontSize: 15 },
  hint: { fontSize: 12.5, lineHeight: 17, color: t.colors.textMuted },
  primaryBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 48,
    backgroundColor: t.colors.button, borderRadius: t.radius.button, overflow: 'hidden', paddingHorizontal: 16,
  },
  primaryBtnText: { color: t.colors.onButton, fontWeight: '600', fontSize: 15 },
  off: { opacity: 0.45 },
  linkWrap: { alignSelf: 'center', paddingVertical: 8 },
  link: { fontSize: 15, fontWeight: t.weights.strong, color: t.colors.accentInk },
  typeBox: { gap: 10 },
  input: {
    minHeight: 72, color: t.colors.inputText, backgroundColor: t.colors.input, borderRadius: t.radius.input, borderWidth: 1,
    borderColor: t.colors.inputBorder === t.colors.input ? t.colors.border : t.colors.inputBorder, padding: 12, fontSize: 13, textAlignVertical: 'top',
  },
  found: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  foundText: { flex: 1, fontSize: 15, lineHeight: 21, color: t.colors.textPrimary },
  bold: { fontWeight: '700' },
  error: { fontSize: 14, lineHeight: 20, color: t.colors.error },
}));
