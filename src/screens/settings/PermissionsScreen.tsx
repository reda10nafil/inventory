// Permessi del telefono (3/12, richiesta dell'utente): cosa serve a Syncro Flow per funzionare al meglio, con un tasto
// «Consenti» per riga che porta dritto alla pagina giusta del telefono. Si apre da sola alla prima apertura dopo
// l'installazione o un aggiornamento, se manca qualcosa di importante (`PermissionsPrompt` in App.tsx), e resta in
// Impostazioni › Permessi del telefono. Tornando nell'app le righe si aggiornano da sole.
import React, { useCallback, useEffect, useState } from 'react';
import { AppState, BackHandler, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AppIcon } from '../../../components/ui/AppIcon';
import { Backdrop } from '../../../components/ui/Backdrop';
import { cardSurface } from '../../../components/ui/surfaces';
import { Text } from '../../../components/ui/Text';
import { makeStyles, useTheme } from '../../../contexts/ThemeContext';
import {
  askPermission,
  markPermissionsSeen,
  missing,
  openAutostartSettings,
  readPermissions,
  shouldPromptPermissions,
  type PermKey,
  type PermState,
} from '../../services/permissions';

const ROWS: { key: PermKey; icon: string; color: string; title: string; why: string }[] = [
  { key: 'notifications', icon: 'notifications', color: '#EC4899', title: 'Notifiche', why: 'I messaggi dei colleghi e gli avvisi arrivano anche con l’app chiusa.' },
  { key: 'overlay', icon: 'chat-bubble', color: '#3B82F6', title: 'Chat a bolla', why: 'La bolla tonda della chat sopra le altre app («Mostra sopra le altre app»).' },
  { key: 'battery', icon: 'battery-charging-full', color: '#10B981', title: 'Batteria senza limiti', why: 'Il telefono non ferma Syncro Flow: messaggi e rete del team restano attivi.' },
  { key: 'camera', icon: 'photo-camera', color: '#F59E0B', title: 'Fotocamera', why: 'Per leggere codici e QR e fare le foto dei prodotti.' },
];

export function PermissionsPanel({ first, onDone }: { first?: boolean; onDone?: () => void }) {
  const styles = useStyles();
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const [state, setState] = useState<PermState | null>(null);
  const [loaded, setLoaded] = useState(false);

  const refresh = useCallback(() => { void readPermissions().then((s) => { setState(s); setLoaded(true); }); }, []);
  useEffect(() => {
    refresh();
    // dalla pagina del telefono si torna qui: si rilegge cosa è acceso
    const sub = AppState.addEventListener('change', (s) => { if (s === 'active') refresh(); });
    return () => sub.remove();
  }, [refresh]);

  const left = state ? missing(state, ROWS.map((r) => r.key)).length : 0;
  // «Più tardi» anche prima che lo stato sia letto: si segna lo stesso come vista
  const finish = () => { void (state ? markPermissionsSeen(state) : readPermissions().then(markPermissionsSeen)); onDone?.(); };
  useEffect(() => {
    if (!first) return;
    // Indietro sulla schermata d'avvio vale «Più tardi» (sotto c'è la navigazione dell'app)
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { finish(); return true; });
    return () => sub.remove();
  });

  return (
    <View style={styles.container}>
      <Backdrop />
      <ScrollView contentContainerStyle={{ padding: t.spacing.screenPadding, paddingTop: first ? insets.top + 24 : t.spacing.screenPadding, paddingBottom: insets.bottom + 24 }}>
        {first && <Text style={styles.title}>Prima di iniziare</Text>}
        <Text style={styles.intro}>
          Per funzionare al meglio Syncro Flow ha bisogno di questi permessi. Tocca «Consenti»: si apre la pagina giusta
          del telefono, accendi e torna qui.
        </Text>

        {loaded && !state && <Text style={styles.note}>Su questo dispositivo non ci sono permessi da dare.</Text>}

        {state && ROWS.map((r) => {
          const on = state[r.key];
          return (
            <View key={r.key} style={styles.row}>
              <View style={[styles.icon, { backgroundColor: r.color }]}>
                <AppIcon name={r.icon as never} size={22} color={t.colors.onData} />
              </View>
              <View style={styles.texts}>
                <Text style={styles.name}>{r.title}</Text>
                <Text style={styles.why}>{r.why}</Text>
              </View>
              {on ? (
                <View style={styles.done} accessibilityLabel={`${r.title}: attivo`}>
                  <AppIcon name="check-circle" size={20} color={t.colors.success} />
                  <Text style={[styles.doneText, { color: t.colors.success }]}>Attivo</Text>
                </View>
              ) : (
                <Pressable
                  style={styles.button}
                  onPress={() => void askPermission(r.key, state).then(refresh)}
                  accessibilityRole="button"
                  accessibilityLabel={`Consenti ${r.title}`}
                >
                  <Text style={styles.buttonText}>Consenti</Text>
                </Pressable>
              )}
            </View>
          );
        })}

        {state?.miui && (
          <View style={styles.row}>
            <View style={[styles.icon, { backgroundColor: '#F97316' }]}>
              <AppIcon name="restart-alt" size={22} color={t.colors.onData} />
            </View>
            <View style={styles.texts}>
              <Text style={styles.name}>Avvio automatico (Xiaomi)</Text>
              <Text style={styles.why}>Accendi Syncro Flow nella lista, così i messaggi arrivano anche dopo averla chiusa dalle app recenti.</Text>
            </View>
            <Pressable style={styles.buttonGhost} onPress={openAutostartSettings} accessibilityRole="button" accessibilityLabel="Apri l'avvio automatico">
              <Text style={styles.buttonGhostText}>Apri</Text>
            </Pressable>
          </View>
        )}

        {first && (
          <Pressable style={styles.primary} onPress={finish} accessibilityRole="button">
            <Text style={styles.primaryText}>{left === 0 ? 'Continua' : 'Più tardi'}</Text>
          </Pressable>
        )}
        {first && left > 0 && <Text style={styles.note}>Puoi tornare qui da Impostazioni › Permessi del telefono.</Text>}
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
  done: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  doneText: { fontSize: 13, fontWeight: '600' },
  button: { backgroundColor: t.colors.button, borderRadius: t.radius.button, paddingHorizontal: 14, paddingVertical: 8 },
  buttonText: { ...t.typography.buttonPrimary, color: t.colors.onButton, fontSize: 14 },
  buttonGhost: { borderWidth: 1, borderColor: t.colors.buttonSecondaryBorder, borderRadius: t.radius.button, paddingHorizontal: 14, paddingVertical: 8 },
  buttonGhostText: { ...t.typography.buttonSecondary, color: t.colors.onButtonSecondary, fontSize: 14 },
  primary: { backgroundColor: t.colors.button, borderRadius: t.radius.button, paddingVertical: 14, alignItems: 'center', marginTop: 12 },
  primaryText: { ...t.typography.buttonPrimary, color: t.colors.onButton },
}));
