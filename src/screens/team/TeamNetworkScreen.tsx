// Rete del team (mappa 6, S1): la schermata della rete per il titolare. Team › Dati del team › «Rete del team».
// - Stato: rete libera o carica (e perché); quando è carica le foto aspettano da sole.
// - Grafico: modifiche al secondo nell'ultimo minuto (mandate e arrivate).
// - Per ogni dispositivo: strada (stessa rete Wi-Fi, internet, tramite un collega), tempo di andata e ritorno misurato,
//   ultima sincronizzazione, la sua coda (detta da lui ogni 30 s).
// - Tempi per tappa delle modifiche arrivate qui (ultimi 10 minuti): mediana e 95 su 100.
// - Code per corsia e limite di velocità di internet (piano di Supabase).
// Si aggiorna una volta al secondo; con la schermata aperta l'andata e ritorno si misura ogni 3 s.
import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from '../../navigation/compat';
import { AppIcon } from '../../../components/ui/AppIcon';
import { Backdrop } from '../../../components/ui/Backdrop';
import { cardSurface } from '../../../components/ui/surfaces';
import { Text } from '../../../components/ui/Text';
import { makeStyles, useTheme } from '../../../contexts/ThemeContext';
import { useChat } from '../../../contexts/ChatContext';
import { syncHub, type NetPeerView, type NetView } from '../../services/sync/hub';
import { LANE_NAMES, type Lane } from '../../../utils/sync/lanes';
import type { Summary } from '../../../utils/sync/metrics';

const ms = (x: number | null | undefined): string => (x === null || x === undefined ? '—' : x < 10 ? `${x.toFixed(1)} ms` : `${Math.round(x)} ms`);

function ago(at: number, now: number): string {
  if (!at) return 'mai';
  const s = Math.max(0, Math.round((now - at) / 1000));
  if (s < 2) return 'adesso';
  if (s < 60) return `${s} s fa`;
  if (s < 3600) return `${Math.round(s / 60)} min fa`;
  return new Date(at).toTimeString().slice(0, 5);
}

function routeText(p: NetPeerView, nameOf: (id: string) => string): string {
  if (p.route === 'lan') return 'Stessa rete Wi-Fi';
  if (p.route === 'net') return 'Internet';
  if (p.bridge) return `Tramite ${nameOf(p.bridge)}`;
  return 'Non collegato';
}

const STAGES: { key: 'sender' | 'net' | 'wait' | 'open' | 'apply' | 'screen' | 'total'; label: string }[] = [
  { key: 'sender', label: 'Dal tocco alla partenza (là)' },
  { key: 'net', label: 'Viaggio (metà andata e ritorno)' },
  { key: 'wait', label: 'Attesa in coda (qui)' },
  { key: 'open', label: 'Apertura della busta' },
  { key: 'apply', label: 'Scrittura nei dati' },
  { key: 'screen', label: 'Fino allo schermo' },
  { key: 'total', label: 'Totale, dal tocco allo schermo' },
];

export default function TeamNetworkScreen() {
  const t = useTheme();
  const styles = useStyles();
  const router = useRouter();
  const chat = useChat();
  const [view, setView] = useState<NetView | null>(() => syncHub.view?.() ?? null);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    syncHub.monitor?.(true);
    const i = setInterval(() => { setView(syncHub.view?.() ?? null); setNow(Date.now()); }, 1_000);
    return () => { clearInterval(i); syncHub.monitor?.(false); };
  }, []);

  const team = chat.state?.team;
  const nameOf = (id: string) => team?.members[id]?.name || 'Collega';
  const m = syncHub.metrics;
  const series = m.series(60);
  const top = Math.max(1, ...series.out, ...series.in);
  const perMin = m.perMinute();
  const stages = m.stages();
  const writes = m.writeStages();

  const header = (
    <View style={styles.header}>
      <Pressable onPress={() => router.back()} hitSlop={12} style={styles.headerBtn} accessibilityRole="button" accessibilityLabel="Indietro">
        <AppIcon name="arrow-back" size={24} color={t.colors.textPrimary} />
      </Pressable>
      <Text style={styles.headerTitle} accessibilityRole="header">Rete del team</Text>
    </View>
  );

  if (!view) {
    return (
      <SafeAreaView edges={['top', 'bottom']} style={styles.container}>
        <Backdrop />
        {header}
        <View style={styles.center}><Text style={styles.note}>La rete del team parte quando ci sono colleghi nel team.</Text></View>
      </SafeAreaView>
    );
  }

  const peerRtt = (p: NetPeerView) => (p.route === 'net' ? p.rttNet : p.rttLan ?? p.rttNet);
  const maxRtt = Math.max(50, ...view.peers.map((p) => peerRtt(p) ?? 0));

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.container}>
      <Backdrop />
      {header}
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={[styles.card, view.saturated && styles.warn]} testID="rete-stato">
          <View style={styles.row}>
            <View style={[styles.dot, { backgroundColor: view.saturated ? (t.colors.warning ?? '#d97706') : (t.colors.success ?? '#16a34a') }]} />
            <Text style={styles.cardTitle}>{view.saturated ? 'Rete carica' : 'Rete libera'}</Text>
          </View>
          <Text style={styles.note}>
            {view.saturated
              ? `${view.reason}. Schede e Cronologia passano per prime, poi la chat; le foto aspettano.`
              : 'Le modifiche passano subito. Schede e Cronologia per prime, poi la chat, poi le foto.'}
          </Text>
          {view.photosWaiting > 0 && <Text style={styles.hint}>{`Foto in arrivo: ${view.photosWaiting}`}</Text>}
        </View>

        <View style={styles.card} testID="rete-grafico">
          <Text style={styles.cardTitle}>Modifiche al secondo, ultimo minuto</Text>
          <View style={styles.chart} accessibilityLabel={`Ultimo minuto: ${perMin.out} mandate, ${perMin.in} arrivate`}>
            {series.out.map((o, i) => (
              <View key={i} style={styles.barSlot}>
                <View style={[styles.bar, { height: `${(series.in[i] / top) * 100}%`, backgroundColor: t.colors.accent }]} />
                <View style={[styles.bar, { height: `${(o / top) * 100}%`, backgroundColor: t.colors.textMuted }]} />
              </View>
            ))}
          </View>
          <View style={styles.legend}>
            <View style={[styles.swatch, { backgroundColor: t.colors.accent }]} /><Text style={styles.hint}>{`arrivate (${perMin.in} al minuto)`}</Text>
            <View style={[styles.swatch, { backgroundColor: t.colors.textMuted }]} /><Text style={styles.hint}>{`mandate (${perMin.out} al minuto)`}</Text>
          </View>
          <Text style={styles.hint}>{`Picco: ${top} al secondo`}</Text>
        </View>

        <View style={styles.card} testID="rete-dispositivi">
          <Text style={styles.cardTitle}>Dispositivi</Text>
          {view.peers.length === 0 && <Text style={styles.note}>Nessun collega nel team.</Text>}
          {view.peers.map((p) => {
            const rtt = peerRtt(p);
            return (
              <View key={p.id} style={styles.peer}>
                <View style={styles.rowBetween}>
                  <Text style={styles.rowTitle}>{nameOf(p.id)}</Text>
                  <Text style={styles.rowSub}>{routeText(p, nameOf)}</Text>
                </View>
                <View style={styles.track}>
                  <View style={[styles.fill, { width: `${Math.min(100, ((rtt ?? 0) / maxRtt) * 100)}%`, backgroundColor: (rtt ?? 0) > 300 ? (t.colors.warning ?? '#d97706') : t.colors.accent }]} />
                </View>
                <Text style={styles.hint}>
                  {`Andata e ritorno: Wi-Fi ${ms(p.rttLan)} · internet ${ms(p.rttNet)}`}
                </Text>
                <Text style={styles.hint}>
                  {`Ultima modifica arrivata: ${ago(p.lastData, now)} · sentito ${ago(p.lastHeard, now)}`}
                  {p.stats ? ` · in coda da lui: ${p.stats.q.reduce((a, b) => a + b, 0)} · ${p.stats.o} mandate al minuto` : ''}
                </Text>
              </View>
            );
          })}
        </View>

        <View style={styles.card} testID="rete-tappe">
          <Text style={styles.cardTitle}>Tempi delle modifiche arrivate qui</Text>
          <Text style={styles.hint}>{`Ultimi 10 minuti, ${stages.total.n} buste. Metà delle volte entro / 95 volte su 100 entro.`}</Text>
          {STAGES.map((s) => {
            const v: Summary = stages[s.key];
            return (
              <View key={s.key} style={styles.rowBetween}>
                <Text style={[styles.note, s.key === 'total' && styles.strong]}>{s.label}</Text>
                <Text style={[styles.note, s.key === 'total' && styles.strong]}>{v.n ? `${ms(v.p50)} / ${ms(v.p95)}` : '—'}</Text>
              </View>
            );
          })}
        </View>

        <View style={styles.card} testID="rete-corsie">
          <Text style={styles.cardTitle}>Corsie</Text>
          {([0, 1, 2, 3, 4, 5] as Lane[]).map((lane) => {
            const w = writes.find((x) => x.lane === lane);
            return (
              <View key={lane} style={styles.rowBetween}>
                <Text style={styles.note}>{`${lane + 1}. ${LANE_NAMES[lane]}`}</Text>
                <Text style={styles.note}>{`${view.queues[lane] ?? 0} in coda${w ? ` · attesa ${ms(w.wait.p50)}` : ''}`}</Text>
              </View>
            );
          })}
          <Text style={styles.hint}>
            {`Internet: al massimo ${view.netRate} pacchetti al secondo da questo telefono${view.netHeld ? ' (adesso al limite)' : ''}. Il piano gratuito di Supabase regge ${view.planRate} messaggi al secondo per tutto il team (ogni pacchetto ne conta due, chi manda e chi riceve); il Wi-Fi non ha questo limite.`}
          </Text>
        </View>
      </ScrollView>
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
  scroll: { padding: t.spacing.screenPadding, gap: 12, paddingBottom: 40 },
  card: { ...cardSurface(t), padding: 16, gap: 8 },
  warn: { borderWidth: 1, borderColor: t.colors.warning ?? t.colors.border },
  cardTitle: { fontSize: 17, lineHeight: 22, fontWeight: t.weights.strong, color: t.colors.textPrimary },
  note: { fontSize: 14, lineHeight: 20, color: t.colors.textSecondary, flexShrink: 1 },
  strong: { fontWeight: t.weights.strong, color: t.colors.textPrimary },
  hint: { fontSize: 12.5, lineHeight: 17, color: t.colors.textMuted },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  dot: { width: 12, height: 12, borderRadius: 6 },
  chart: { flexDirection: 'row', alignItems: 'flex-end', height: 96, gap: 1 },
  barSlot: { flex: 1, height: '100%', flexDirection: 'row', alignItems: 'flex-end', gap: 0 },
  bar: { flex: 1, minHeight: 0, borderTopLeftRadius: 1, borderTopRightRadius: 1 },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  swatch: { width: 10, height: 10, borderRadius: 2 },
  peer: { gap: 4, paddingVertical: 6, borderTopWidth: 1, borderTopColor: t.colors.borderLight },
  rowTitle: { fontSize: 15, fontWeight: t.weights.strong, color: t.colors.textPrimary },
  rowSub: { fontSize: 13, color: t.colors.textSecondary },
  track: { height: 6, borderRadius: 3, backgroundColor: t.colors.borderLight, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
}));
