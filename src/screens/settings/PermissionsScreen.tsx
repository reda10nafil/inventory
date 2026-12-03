// Permessi e autorizzazioni (3/12, richiesta dell'utente): per ogni telefono Android, tutto quello che serve a Syncro
// Flow per funzionare al meglio, con lo stato chiaro di ogni voce (attiva, non attiva, assente sul telefono) e un tasto
// che porta dritto alla pagina giusta: per accenderla o, se è già accesa, per cambiarla. Si apre da sola alla prima
// apertura dopo l'installazione o un aggiornamento, se manca qualcosa di importante (`PermissionsPrompt` in App.tsx), e
// resta in Impostazioni › Permessi e autorizzazioni. Tornando nell'app le righe si aggiornano da sole.
import React, { useCallback, useEffect, useState } from 'react';
import { AppState, BackHandler, Platform, Pressable, ScrollView, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppIcon } from '../../../components/ui/AppIcon';
import { Backdrop } from '../../../components/ui/Backdrop';
import { cardSurface } from '../../../components/ui/surfaces';
import { Text } from '../../../components/ui/Text';
import { makeStyles, useTheme } from '../../../contexts/ThemeContext';
import { useHardwareConfig } from '../../../contexts/HardwareConfigContext';
import { withAlpha } from '../../../utils/color';
import {
  askPermission,
  changePermission,
  isOn,
  markPermissionsSeen,
  missing,
  openAutostartSettings,
  readPermissions,
  shouldPromptPermissions,
  type PermKey,
  type PermState,
} from '../../services/permissions';

type Row = { key: PermKey | 'autostart' | 'photos'; icon: string; color: string; title: string; why: string };

const CHAT: Row[] = [
  { key: 'notifications', icon: 'notifications', color: '#EC4899', title: 'Notifiche', why: 'I messaggi dei colleghi e gli avvisi arrivano anche con l’app chiusa.' },
  { key: 'overlay', icon: 'chat-bubble', color: '#3B82F6', title: 'Chat a bolla', why: 'La bolla tonda della chat sopra le altre app («Mostra sopra le altre app»).' },
  { key: 'microphone', icon: 'mic', color: '#EF4444', title: 'Microfono', why: 'Per le chiamate audio e video e i messaggi vocali in chat.' },
  { key: 'localNetwork', icon: 'wifi', color: '#6366F1', title: 'Rete locale', why: 'Per parlare con i telefoni del team sullo stesso Wi-Fi del negozio, anche senza internet.' },
  { key: 'battery', icon: 'battery-charging-full', color: '#10B981', title: 'Batteria senza limiti', why: 'Il telefono non ferma Syncro Flow: messaggi e rete del team restano attivi.' },
  { key: 'autostart', icon: 'restart-alt', color: '#F97316', title: 'Avvio automatico', why: 'Su questo telefono va accesa anche qui, se no i messaggi si fermano dopo aver chiuso l’app dalle recenti.' },
];

const STOCK: Row[] = [
  { key: 'camera', icon: 'photo-camera', color: '#F59E0B', title: 'Fotocamera', why: 'Per leggere codici a barre e QR, fare le foto dei prodotti e le videochiamate.' },
  { key: 'photos', icon: 'photo-library', color: '#8B5CF6', title: 'Foto della galleria', why: 'Quando aggiungi una foto, Android apre la sua galleria e Syncro Flow riceve solo le foto che tocchi tu. Per questo non serve nessun permesso.' },
  { key: 'nfc', icon: 'nfc', color: '#06B6D4', title: 'NFC', why: 'Per leggere e scrivere le etichette NFC dei prodotti avvicinando il telefono.' },
];

/** Le voci che si possono accendere e leggere: contano nel riepilogo «x di y attive». */
const COUNTED: PermKey[] = ['notifications', 'overlay', 'microphone', 'localNetwork', 'battery', 'camera', 'nfc'];

type Status = 'on' | 'off' | 'none' | 'check' | 'free';

function statusOf(s: PermState, key: Row['key']): Status {
  if (key === 'photos') return 'free';
  if (key === 'autostart') return 'check';
  if (key === 'localNetwork' && s.localNetwork === null) return 'free'; // prima di Android 17 non si chiede
  const on = isOn(s, key);
  return on === null ? 'none' : on ? 'on' : 'off';
}

export function PermissionsPanel({ first, onDone }: { first?: boolean; onDone?: () => void }) {
  const styles = useStyles();
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const [state, setState] = useState<PermState | null>(null);
  const [loaded, setLoaded] = useState(false);
  const { hwConfig, updateHwConfig } = useHardwareConfig();

  const refresh = useCallback(() => { void readPermissions().then((s) => { setState(s); setLoaded(true); }); }, []);
  useEffect(() => {
    refresh();
    // dalla pagina del telefono si torna qui: si rilegge cosa è acceso
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') refresh(); });
    return () => sub.remove();
  }, [refresh]);

  const left = state ? missing(state).length : 0;
  const counted = state ? COUNTED.filter((k) => isOn(state, k) !== null) : [];
  const active = state ? counted.filter((k) => isOn(state, k)).length : 0;
  // «Più tardi» anche prima che lo stato sia letto: si segna lo stesso come vista
  const finish = () => { void (state ? markPermissionsSeen(state) : readPermissions().then(markPermissionsSeen)); onDone?.(); };
  useEffect(() => {
    if (!first) return;
    // Indietro sulla schermata d'avvio vale «Più tardi» (sotto c'è la navigazione dell'app)
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { finish(); return true; });
    return () => sub.remove();
  });

  const press = (r: Row, st: Status) => {
    if (!state) return;
    if (r.key === 'autostart') { openAutostartSettings(); return; }
    if (r.key === 'photos' || st === 'none') return;
    if (st === 'on') changePermission(r.key);
    else void askPermission(r.key, state).then(refresh);
  };

  const label: Record<Status, { text: string; color: string }> = {
    on: { text: 'Attivo', color: t.colors.success },
    off: { text: 'Non attivo', color: t.colors.error },
    none: { text: 'Non presente su questo telefono', color: t.colors.textMuted },
    check: { text: 'Da controllare: il telefono non lo dice', color: t.colors.warning },
    free: { text: 'Sempre disponibile', color: t.colors.success },
  };

  const renderRow = (r: Row) => {
    if (!state) return null;
    if (r.key === 'autostart' && !state.autostart) return null;
    const st = statusOf(state, r.key);
    const action = st === 'off' ? (r.key === 'nfc' ? 'Attiva' : 'Consenti') : st === 'on' ? 'Modifica' : st === 'check' ? 'Apri' : null;
    return (
      <View key={r.key} style={styles.row}>
        <View style={[styles.icon, { backgroundColor: r.color }, st === 'none' && styles.iconOff]}>
          <AppIcon name={r.icon as never} size={22} color={t.colors.onData} />
        </View>
        <View style={styles.texts}>
          <Text style={styles.name}>{r.title}</Text>
          <View style={styles.status}>
            <AppIcon
              name={(st === 'on' || st === 'free' ? 'check-circle' : st === 'off' ? 'cancel' : st === 'check' ? 'help' : 'remove-circle-outline') as never}
              size={14}
              color={label[st].color}
            />
            <Text style={[styles.statusText, { color: label[st].color }]}>{label[st].text}</Text>
          </View>
          <Text style={styles.why}>{r.why}</Text>
        </View>
        {action && (
          <Pressable
            style={st === 'off' ? styles.button : styles.buttonGhost}
            onPress={() => press(r, st)}
            accessibilityRole="button"
            accessibilityLabel={`${action} ${r.title}`}
          >
            <Text style={st === 'off' ? styles.buttonText : styles.buttonGhostText}>{action}</Text>
          </Pressable>
        )}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <Backdrop />
      <ScrollView contentContainerStyle={{ padding: t.spacing.screenPadding, paddingTop: first ? insets.top + 24 : t.spacing.screenPadding, paddingBottom: insets.bottom + 24 }}>
        {first && <Text style={styles.title}>Prima di iniziare</Text>}
        <Text style={styles.intro}>
          Per funzionare al meglio Syncro Flow usa queste autorizzazioni del telefono. Tocca «Consenti»: si apre la pagina
          giusta, accendi e torna qui. Con «Modifica» puoi cambiarle quando vuoi.
        </Text>

        {loaded && !state && <Text style={styles.note}>Su questo dispositivo non ci sono permessi da dare.</Text>}

        {state && (
          <View style={styles.summary} accessibilityLabel={`${active} autorizzazioni attive su ${counted.length}`}>
            <AppIcon name={(active === counted.length ? 'verified-user' : 'shield') as never} size={20} color={active === counted.length ? t.colors.success : t.colors.warning} />
            <Text style={styles.summaryText}>
              {active === counted.length ? 'Tutto attivo' : `${active} di ${counted.length} attive`}
            </Text>
          </View>
        )}

        {state && <Text style={styles.section}>Messaggi e chat</Text>}
        {CHAT.map(renderRow)}
        {state && <Text style={styles.section}>Prodotti e magazzino</Text>}
        {STOCK.map(renderRow)}
        {/* 3/12 (utente): lo stesso interruttore di Scanner e NFC › Avanzate, anche qui. Acceso di serie: con l'app
            aperta un tag lo legge solo lo Scanner e lo scrive solo il campo che lo chiede, mai il telefono (MIUI) */}
        {state && Platform.OS === 'android' && isOn(state, 'nfc') !== null ? (
          <View style={styles.row}>
            <View style={[styles.icon, { backgroundColor: '#0EA5E9' }]}>
              <AppIcon name={'nfc' as never} size={22} color={t.colors.onData} />
            </View>
            <View style={styles.texts}>
              <Text style={styles.name}>NFC solo dentro l’app</Text>
              <Text style={styles.why}>
                Con l’app aperta un tag lo legge solo lo Scanner e lo scrive solo il campo che lo chiede: il telefono non
                apre finestre né fa il suo suono. Intanto il telefono non paga con l’NFC.
              </Text>
            </View>
            <Switch
              value={!!hwConfig.silenceAndroid}
              onValueChange={(value) => updateHwConfig({ silenceAndroid: value })}
              accessibilityLabel="NFC solo dentro l’app"
              trackColor={{ false: t.colors.checkRing, true: withAlpha(t.colors.accent, 0.502) }}
              thumbColor={hwConfig.silenceAndroid ? t.colors.accent : t.colors.textMuted}
            />
          </View>
        ) : null}

        {first && (
          <Pressable style={styles.primary} onPress={finish} accessibilityRole="button">
            <Text style={styles.primaryText}>{left === 0 ? 'Continua' : 'Più tardi'}</Text>
          </Pressable>
        )}
        {first && left > 0 && <Text style={styles.note}>Puoi tornare qui da Impostazioni › Permessi e autorizzazioni.</Text>}
      </ScrollView>
    </View>
  );
}

export default function PermissionsScreen() {
  return <PermissionsPanel />;
}

/** All'avvio: se manca un permesso importante e la schermata non è già stata vista per questa installazione o questo
 *  aggiornamento, copre l'app finché l'utente non tocca «Continua» o «Più tardi». */
export function PermissionsPrompt() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    let alive = true;
    void shouldPromptPermissions().then((s) => { if (alive && s) setShow(true); });
    return () => { alive = false; };
  }, []);
  if (!show) return null;
  return (
    <View style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}>
      <PermissionsPanel first onDone={() => setShow(false)} />
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  container: { flex: 1, backgroundColor: t.colors.background },
  title: { ...t.typography.h2, marginBottom: 8 },
  intro: { ...t.typography.bodySecondary, marginBottom: 16 },
  note: { ...t.typography.caption, marginTop: 12, textAlign: 'center' },
  row: { ...cardSurface(t), flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, marginBottom: 10 },
  icon: { width: 40, height: 40, borderRadius: t.radius.iconWrap, alignItems: 'center', justifyContent: 'center' },
  texts: { flex: 1, gap: 2 },
  name: { ...t.typography.cardTitle, fontSize: 15 },
  why: { ...t.typography.caption },
  iconOff: { opacity: 0.35 },
  status: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  statusText: { fontSize: 12, fontWeight: '600' },
  section: { ...t.typography.sectionHeader, marginTop: 8, marginBottom: 8 },
  summary: { ...cardSurface(t), flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 10, marginBottom: 12 },
  summaryText: { ...t.typography.cardTitle, fontSize: 15 },
  button: { backgroundColor: t.colors.button, borderRadius: t.radius.button, paddingHorizontal: 14, paddingVertical: 8 },
  buttonText: { ...t.typography.buttonPrimary, color: t.colors.onButton, fontSize: 14 },
  buttonGhost: { borderWidth: 1, borderColor: t.colors.buttonSecondaryBorder, borderRadius: t.radius.button, paddingHorizontal: 14, paddingVertical: 8 },
  buttonGhostText: { ...t.typography.buttonSecondary, color: t.colors.onButtonSecondary, fontSize: 14 },
  primary: { backgroundColor: t.colors.button, borderRadius: t.radius.button, paddingVertical: 14, alignItems: 'center', marginTop: 12 },
  primaryText: { ...t.typography.buttonPrimary, color: t.colors.onButton },
}));
