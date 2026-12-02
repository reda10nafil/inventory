// Rete del team (NET1, mappa 5): la scheda «Dati del team» nella pagina Team.
// - Prima unione (D8): chi entra con dati suoi sceglie se prendere quelli del team (i suoi vanno in una copia di
//   riserva) o portarli nel team. Il titolare porta i suoi da solo; chi ha l'inventario vuoto prende da solo.
// - Dopo: quanti prodotti e movimenti, quando è arrivata e partita l'ultima modifica.
// - Copie di riserva (fatte prima di ogni unione o ripristino): «Ripristina» rimette prodotti e Cronologia di quella
//   copia senza togliere niente; nel team diventano modifiche nuove e arrivano anche ai colleghi.
import React, { useEffect, useState } from 'react';
import { Alert, Platform, Pressable, View } from 'react-native';
import { AppIcon } from '../../../components/ui/AppIcon';
import { cardSurface } from '../../../components/ui/surfaces';
import { Text } from '../../../components/ui/Text';
import { makeStyles, useTheme } from '../../../contexts/ThemeContext';
import { syncHub, type BackupInfo, type HubStatus } from '../../services/sync/hub';
import { SPECS } from '../../../utils/sync/collections';

const INVENTORY = Object.values(SPECS).filter((s) => s.group === 'inventory').map((s) => s.name);

function when(at: number): string {
  if (!at) return 'mai';
  const d = new Date(at);
  const today = new Date().toDateString() === d.toDateString();
  return today ? `alle ${d.toTimeString().slice(0, 5)}` : `${d.toLocaleDateString('it-IT')} ${d.toTimeString().slice(0, 5)}`;
}

/** Conferma: sul telefono la finestra di sistema; nel browser `Alert` non c'è, si usa `confirm`. */
function ask(title: string, body: string, ok: string, onOk: () => void): void {
  if (Platform.OS === 'web') { if (globalThis.confirm?.(`${title}

${body}`)) onOk(); return; }
  Alert.alert(title, body, [{ text: 'Annulla', style: 'cancel' }, { text: ok, onPress: onOk }]);
}

function tell(title: string, body: string): void {
  if (Platform.OS === 'web') globalThis.alert?.(`${title}

${body}`);
  else Alert.alert(title, body);
}

const count = (n: number | undefined, one: string, many: string) => `${n ?? 0} ${(n ?? 0) === 1 ? one : many}`;

export function TeamDataCard({ ownerName }: { ownerName: string }) {
  const t = useTheme();
  const styles = useStyles();
  const [st, setSt] = useState<HubStatus>(() => syncHub.status());
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const refresh = () => setSt(syncHub.status());
    refresh();
    const off = syncHub.subscribe(refresh);
    const i = setInterval(refresh, 10_000);
    return () => { off(); clearInterval(i); };
  }, []);

  if (!st.running) return null;

  const choose = (choice: 'porta' | 'prendi') => {
    const mine = count(st.counts.products, 'prodotto', 'prodotti');
    const [title, body] = choice === 'prendi'
      ? ['Prendi i dati del team', `I tuoi ${mine} e la tua Cronologia vanno in una copia di riserva su questo telefono, poi arrivano quelli del team. Le impostazioni restano, ma vincono quelle del team.`]
      : ['Porta i tuoi dati nel team', `I tuoi ${mine} e la tua Cronologia si uniscono a quelli del team e arrivano a tutti. Prima si fa una copia di riserva.`];
    ask(title, body, choice === 'prendi' ? 'Prendi' : 'Porta', () => {
      setBusy(true);
      void syncHub.choose(choice).then((ok) => {
        setBusy(false);
        if (!ok) tell('Non ancora', 'I dati dell'app si stanno ancora caricando, o la copia di riserva non si è salvata: riprova tra qualche secondo.');
      });
    });
  };

  const restore = (b: BackupInfo) => {
    ask(
      'Ripristina questa copia',
      `Rimetto ${count(b.counts.products, 'prodotto', 'prodotti')} e ${count(b.counts.timeline, 'movimento', 'movimenti')} della copia (${when(b.at)}); quelli che ci sono adesso restano. Prima faccio una copia di com'è adesso.${st.choice ? ' I prodotti rimessi arrivano anche ai colleghi.' : ''}`,
      'Ripristina',
      () => {
        setBusy(true);
        void syncHub.restore(b.key, INVENTORY).then((ok) => {
          setBusy(false);
          tell(ok ? 'Ripristinata' : 'Non riuscito', ok ? 'Prodotti e Cronologia della copia sono di nuovo qui.' : 'La copia non si legge più.');
        });
      },
    );
  };

  return (
    <View style={[styles.card, !st.choice && styles.warn]} testID="team-dati">
      <Text style={styles.title}>Dati del team</Text>
      {!st.choice ? (
        <>
          <Text style={styles.note}>
            {`Su questo telefono hai ${count(st.counts.products, 'prodotto', 'prodotti')} e ${count(st.counts.timeline, 'movimento', 'movimenti')}. Prima di sincronizzarti col team scegli cosa farne.`}
          </Text>
          <Pressable style={[styles.primaryBtn, (busy || !st.ready) && styles.off]} disabled={busy || !st.ready} onPress={() => choose('prendi')} accessibilityRole="button" testID="team-dati-prendi">
            <AppIcon name="download" size={18} color={t.colors.onButton} />
            <Text style={styles.primaryText}>{`Prendi quelli del team${ownerName ? ` (di ${ownerName})` : ''}`}</Text>
          </Pressable>
          <Pressable style={[styles.secondaryBtn, (busy || !st.ready) && styles.off]} disabled={busy || !st.ready} onPress={() => choose('porta')} accessibilityRole="button" testID="team-dati-porta">
            <AppIcon name="upload" size={18} color={t.colors.onButtonSecondary} />
            <Text style={styles.secondaryText}>Porta i miei nel team</Text>
          </Pressable>
          <Text style={styles.hint}>In tutti e due i casi prima si fa una copia di riserva, che puoi ripristinare da qui.</Text>
        </>
      ) : (
        <>
          <Text style={styles.note} testID="team-dati-stato">
            {`Sincronizzati: ${count(st.counts.products, 'prodotto', 'prodotti')}, ${count(st.counts.timeline, 'movimento', 'movimenti')}. Le modifiche arrivano subito sulla stessa rete Wi-Fi, da internet a chi ha il permesso.`}
          </Text>
          <Text style={styles.hint} testID="team-dati-ultime">
            {`Ultima modifica arrivata: ${when(st.lastIn)} · mandata: ${when(st.lastOut)}`}
          </Text>
        </>
      )}
      {st.backups.length > 0 && (
        <>
          <Text style={styles.label}>Copie di riserva</Text>
          {st.backups.slice(0, 5).map((b) => (
            <View key={b.key} style={styles.row}>
              <View style={styles.rowText}>
                <Text style={styles.rowTitle}>{b.why}</Text>
                <Text style={styles.rowSub}>{`${when(b.at)} · ${count(b.counts.products, 'prodotto', 'prodotti')}`}</Text>
              </View>
              <Pressable style={[styles.smallBtn, busy && styles.off]} disabled={busy} onPress={() => restore(b)} accessibilityRole="button" testID="team-dati-ripristina">
                <Text style={styles.smallText}>Ripristina</Text>
              </Pressable>
            </View>
          ))}
        </>
      )}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  card: { ...cardSurface(t), padding: 16, gap: 10 },
  warn: { borderWidth: 1, borderColor: t.colors.warning ?? t.colors.border },
  title: { fontSize: 17, lineHeight: 22, fontWeight: t.weights.strong, color: t.colors.textPrimary },
  note: { fontSize: 14, lineHeight: 20, color: t.colors.textSecondary },
  hint: { fontSize: 12.5, lineHeight: 17, color: t.colors.textMuted },
  label: { ...t.typography.cardLabel, fontSize: 12, marginTop: 4 },
  primaryBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 48,
    backgroundColor: t.colors.button, borderRadius: t.radius.button, paddingHorizontal: 16,
  },
  primaryText: { color: t.colors.onButton, fontWeight: '600', fontSize: 15 },
  secondaryBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 44, paddingHorizontal: 12,
    backgroundColor: t.colors.buttonSecondary, borderWidth: 1, borderColor: t.colors.buttonSecondaryBorder, borderRadius: t.radius.button,
  },
  secondaryText: { color: t.colors.onButtonSecondary, fontWeight: '600', fontSize: 15 },
  off: { opacity: 0.45 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { fontSize: 15, fontWeight: t.weights.strong, color: t.colors.textPrimary },
  rowSub: { fontSize: 13, color: t.colors.textSecondary },
  smallBtn: { paddingHorizontal: 14, minHeight: 40, justifyContent: 'center', borderRadius: 20, borderWidth: 1, borderColor: t.colors.border },
  smallText: { fontSize: 14, fontWeight: '600', color: t.colors.textPrimary },
}));
