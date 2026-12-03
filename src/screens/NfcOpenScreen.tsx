// 3/12 (richiesta dell'utente): un tag avvicinato con l'app chiusa la apre e apre la sua cosa, come lo Scanner.
// Android dà il tag a MainActivity, che lo passa qui come `syncroflow://nfc?uid=…&text=…`. Questa pagina aspetta che
// l'inventario sia caricato, legge il tag come lo Scanner (`readStep`: UID collegato, poi testo) e prende il posto di
// se stessa con la cosa letta (`replace`): Indietro non torna qui e il tag non si rilegge. Ad app aperta i tag restano
// zitti (MainActivity li scarta, il silenziatore di `nfcCore` li prende): si legge solo dallo Scanner.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, AppState, TouchableOpacity, View } from 'react-native';
import { useRoute } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from '../navigation/compat';
import { useInventory } from '../../contexts/InventoryContext';
import { useCodeReader } from '../../hooks/useCodeReader';
import { useCodeOpener } from '../../hooks/useCodeOpener';
import { launchTag, readStep } from '../../utils/nfcTag';
import { soundService } from '../../services/SoundService';
import { logEvent } from '../../utils/activityLogCore';
import { AppIcon } from '../../components/ui/AppIcon';
import { Backdrop } from '../../components/ui/Backdrop';
import { GradientFill } from '../../components/ui/GradientFill';
import { Text } from '../../components/ui/Text';
import { makeStyles, useTheme } from '../../contexts/ThemeContext';

/** Dopo che l'inventario è pronto, quanto aspettare posizioni, scaffali e automazioni prima di dire «sconosciuto». */
const SETTLE_MS = 1500;
/**
 * Con l'app in secondo piano il link del tag arriva a JS prima che Android rimetta l'app davanti: una pagina aperta
 * in quel momento si perde (resta la pagina di prima; provato sul Poco il 3/12, con l'app davanti invece si apre).
 * Si apre la cosa letta solo con l'app attiva, e un attimo dopo.
 */
const ACTIVE_DELAY_MS = 300;
const ACTIVE_FALLBACK_MS = 1200;

export default function NfcOpenScreen() {
  const t = useTheme();
  const styles = useStyles();
  const router = useRouter();
  const params = (useRoute().params ?? {}) as { uid?: string; text?: string; t?: string };
  const { ready } = useInventory();
  const { read, name, sources } = useCodeReader();
  const { answer } = useCodeOpener('replace');
  const done = useRef(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [active, setActive] = useState(AppState.currentState === 'active');
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => setActive(state === 'active'));
    // Riaperta dopo la chiusura dalle recenti (processo vivo) JS non riceve «attiva» (Poco, 3/12): dopo un po' l'app è
    // comunque davanti, si apre lo stesso
    const fallback = setTimeout(() => setActive(true), ACTIVE_FALLBACK_MS);
    return () => { sub.remove(); clearTimeout(fallback); };
  }, []);

  const step = useMemo(() => readStep(launchTag(params), sources), [params.uid, params.text, sources]);
  const goHome = () => router.push('/');

  // Log nel logcat (ReactNativeJS): per le prove sul telefono di che cosa arriva e che cosa si apre
  useEffect(() => { logEvent('nfc', `apri: pagina aperta: uid=${params.uid ?? '-'} testo=${params.text ?? '-'} t=${params.t ?? '-'}`); }, []);

  useEffect(() => {
    if (done.current) return;
    const result = step.kind === 'code' ? read(step.code) : null;
    logEvent('nfc', `apri: lettura: ${step.kind === 'code' ? step.code : 'niente'} -> ${result?.status ?? '-'} (inventario ${ready ? 'pronto' : 'in caricamento'}, app ${active ? 'attiva' : 'non ancora attiva'})`);
    // trovato o di più cose: si apre subito, come nello Scanner (chi annulla la scelta torna alla Home)
    if (result && (result.status === 'found' || result.status === 'ambiguous')) {
      if (!active) return;
      const opening = setTimeout(() => {
        if (done.current) return;
        done.current = true;
        logEvent('nfc', `apri: apro ${result.status === 'found' ? `${result.kind} ${result.id}` : 'la scelta tra più cose'}`);
        answer(result, 'nfc', goHome);
      }, ACTIVE_DELAY_MS);
      return () => clearTimeout(opening);
    }
    if (!ready || !active) return;
    // non ancora trovato: si aspetta che arrivino anche gli altri dati, poi lo si dice qui (niente pagina bloccata)
    const timer = setTimeout(() => {
      if (done.current) return;
      done.current = true;
      void soundService.play('scanner.unknown');
      if (step.kind === 'nothing') setProblem(step.text);
      else if (result?.status === 'trashed') setProblem(`${name(result)} è nel cestino: ripristinalo da Impostazioni › Cestino.`);
      else setProblem(`Tag letto: ${step.code}\n\nNessun prodotto, posizione, categoria o scaffale corrisponde a questo codice.`);
    }, SETTLE_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, ready, read, active]);

  return (
    <SafeAreaView style={styles.container}>
      <Backdrop />
      <View style={styles.content}>
        {problem ? (
          <>
            <AppIcon name="nfc" size={64} color={t.colors.accentInk} />
            <Text style={styles.title}>Tag non riconosciuto</Text>
            <Text style={styles.message}>{problem}</Text>
            <TouchableOpacity style={styles.homeButton} onPress={goHome} accessibilityRole="button">
              <GradientFill gradient={t.gradients.button} style={{ borderRadius: t.radius.button }} />
              <Text style={styles.homeButtonText}>Vai alla Home</Text>
            </TouchableOpacity>
          </>
        ) : (
          <>
            <ActivityIndicator size="large" color={t.colors.accent} />
            <Text style={styles.message}>Apro il tag…</Text>
          </>
        )}
      </View>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((t) => ({
  container: { flex: 1, backgroundColor: t.colors.background },
  content: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20 },
  title: { fontSize: 24, fontWeight: 'bold', color: t.colors.textPrimary, marginTop: 20, marginBottom: 10 },
  message: { fontSize: 16, color: t.colors.textSecondary, textAlign: 'center', marginTop: 16, marginBottom: 32, lineHeight: 22 },
  homeButton: {
    backgroundColor: t.colors.button,
    paddingHorizontal: 30,
    paddingVertical: 15,
    borderRadius: t.radius.button,
    overflow: 'hidden',
    ...t.shadows.button,
  },
  homeButtonText: { color: t.colors.onButton, fontWeight: '600', fontSize: 16 },
}));
