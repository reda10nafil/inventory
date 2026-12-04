// Rete del team (NET1, mappa 5; mappa 6 del 2/12): la scheda «Dati del team» nella pagina Team.
// - Ingresso automatico (decisione dell'utente del 2/12): nessuna scelta, niente conteggi tecnici. Chi entra prende i
//   dati del team da solo; il titolare porta i suoi.
// - Tutti: una riga sola, «I dati del team sono su questo telefono · ultimo aggiornamento …».
// - Tutti (richiesta dell'utente del 4/12 notte): «Rete del team», con grafici, prova di velocità e «Come viaggia».
// - Titolare: le copie di riserva («Ripristina» rimette
//   prodotti e Cronologia di quella copia senza togliere niente; nel team diventano modifiche nuove).
import React, { useEffect, useState } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { AppIcon } from '../../../components/ui/AppIcon';
import { cardSurface } from '../../../components/ui/surfaces';
import { Text } from '../../../components/ui/Text';
import { makeStyles, useTheme } from '../../../contexts/ThemeContext';
import { syncHub, type BackupInfo, type HubStatus } from '../../services/sync/hub';
import { useRouter } from '../../navigation/compat';
import { SPECS } from '../../../utils/sync/collections';

import { confirm, toast } from '../../../utils/feedback';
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
  void confirm({
    title: title,
    message: body,
    confirmLabel: ok,
    onConfirm: onOk,
  });
}

function tell(title: string, body: string): void {
  if (Platform.OS === 'web') globalThis.alert?.(`${title}

${body}`);
  else toast.info(title, body);
}

export function TeamDataCard({ isOwner }: { isOwner: boolean }) {
  const t = useTheme();
  const styles = useStyles();
  const router = useRouter();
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

  const restore = (b: BackupInfo) => {
    ask(
      'Ripristina questa copia',
      `Rimetto i prodotti e la Cronologia della copia (${when(b.at)}); quelli che ci sono adesso restano. Prima faccio una copia di com'è adesso. I prodotti rimessi arrivano anche ai colleghi.`,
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

  const last = Math.max(st.lastIn, st.lastOut);
  return (
    <View style={styles.card} testID="team-dati">
      <Text style={styles.title}>Dati del team</Text>
      <Text style={styles.note} testID="team-dati-stato">
        {st.choice
          ? `I dati del team sono su questo telefono e si aggiornano da soli${last ? ` · ultimo aggiornamento ${when(last)}` : ''}.`
          : 'Sto preparando i dati del team su questo telefono…'}
      </Text>
      <Pressable style={styles.secondaryBtn} onPress={() => router.push('/team/rete')} accessibilityRole="button" testID="team-rete">
        <AppIcon name="insights" size={18} color={t.colors.onButtonSecondary} />
        <Text style={styles.secondaryText}>Rete del team</Text>
      </Pressable>
      {isOwner && st.backups.length > 0 && (
        <>
          <Text style={styles.label}>Copie di riserva</Text>
          {st.backups.slice(0, 5).map((b) => (
            <View key={b.key} style={styles.row}>
              <View style={styles.rowText}>
                <Text style={styles.rowTitle}>{b.why}</Text>
                <Text style={styles.rowSub}>{when(b.at)}</Text>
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
