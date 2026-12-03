// Rete del team (mappa 6, S1): la schermata della rete per il titolare. Team › Dati del team › «Rete del team».
// Rifatta il 3/12 su richiesta dell'utente («grafici più chiari, una dashboard che posso capire, con i dati per quello
// che si fa davvero: prodotti, foto, messaggi»):
// - in alto tre numeri: quanto ci mette una modifica, colleghi collegati, modifiche dell'ultimo minuto;
// - «Cosa passa sulla rete»: barre impilate per tipo (prodotti, Cronologia, impostazioni, chat, foto, controllo),
//   ultimo minuto o ultima ora; un tocco su una barra dice i numeri di quel momento; sotto la tabella per tipo;
// - «Quanto regge»: Wi-Fi e internet con il limite del piano Supabase;
// - dispositivi, tempi di una modifica (barra a tappe) e corsie.
// Colori: palette categoriale collaudata per daltonici (skill dataviz, `references/palette.md`), ordine fisso per tipo.
// Si aggiorna una volta al secondo; con la schermata aperta l'andata e ritorno si misura ogni 3 s.
import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Line, Rect } from 'react-native-svg';
import { useRouter } from '../../navigation/compat';
import { AppIcon } from '../../../components/ui/AppIcon';
import { Backdrop } from '../../../components/ui/Backdrop';
import { cardSurface } from '../../../components/ui/surfaces';
import { Text } from '../../../components/ui/Text';
import { makeStyles, useTheme } from '../../../contexts/ThemeContext';
import { useChat } from '../../../contexts/ChatContext';
import { syncHub, type NetPeerView, type NetView } from '../../services/sync/hub';
import { LANE_NAMES, type Lane } from '../../../utils/sync/lanes';
import { TRAFFIC, TRAFFIC_NAMES, type Summary, type Traffic } from '../../../utils/sync/metrics';
import { SpeedTestCard } from './SpeedTestCard';

/** Palette categoriale (dataviz, slot 1-6), passi diversi per fondo chiaro e scuro. */
const SERIES: Record<Traffic, [string, string]> = {
  products: ['#257de0', '#338ced'],
  timeline: ['#f47230', '#e76624'],
  settings: ['#00b894', '#00a888'],
  chat: ['#f2a600', '#d28e05'],
  photos: ['#ee7fac', '#e24d8b'],
  control: ['#008a17', '#0aac23'],
};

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

type StageKey = 'sender' | 'net' | 'wait' | 'open' | 'apply' | 'screen';
const STAGES: { key: StageKey; label: string; where: string }[] = [
  { key: 'sender', label: 'Partenza', where: 'sul telefono che fa la modifica, dal tocco a quando parte' },
  { key: 'net', label: 'Viaggio', where: 'sul Wi-Fi o su internet' },
  { key: 'wait', label: 'Attesa', where: 'in coda su questo telefono' },
  { key: 'open', label: 'Apertura', where: 'la busta cifrata si apre' },
  { key: 'apply', label: 'Scrittura', where: 'nei dati di questo telefono' },
  { key: 'screen', label: 'Schermo', where: 'finché la schermata la mostra' },
];

/** Una scala «tonda» per l'asse: 1, 2, 5, 10, 20, 50... */
function niceMax(v: number): number {
  if (v <= 4) return 4;
  const p = 10 ** Math.floor(Math.log10(v));
  for (const m of [1, 2, 5, 10]) if (m * p >= v) return m * p;
  return 10 * p;
}

export default function TeamNetworkScreen() {
  const t = useTheme();
  const styles = useStyles();
  const router = useRouter();
  const chat = useChat();
  const { width } = useWindowDimensions();
  const [view, setView] = useState<NetView | null>(() => syncHub.view?.() ?? null);
  const [now, setNow] = useState(Date.now());
  const [span, setSpan] = useState<'minute' | 'hour'>('minute');
  const [picked, setPicked] = useState<number | null>(null);

  useEffect(() => {
    syncHub.monitor?.(true);
    const i = setInterval(() => { setView(syncHub.view?.() ?? null); setNow(Date.now()); }, 1_000);
    return () => { clearInterval(i); syncHub.monitor?.(false); };
  }, []);

  const color = (k: Traffic) => SERIES[k][t.dark ? 1 : 0];
  const team = chat.state?.team;
  const nameOf = (id: string) => team?.members[id]?.name || 'Collega';
  const m = syncHub.metrics;
  const perMin = m.perMinute();
  const stages = m.stages();
  const writes = m.writeStages();
  const traffic = m.trafficSeries(span);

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

  const linked = view.peers.filter((p) => p.route || p.bridge).length;
  const peerRtt = (p: NetPeerView) => (p.route === 'net' ? p.rttNet : p.rttLan ?? p.rttNet);
  const good = t.colors.success ?? '#16a34a';
  const warn = t.colors.warning ?? '#d97706';

  // ── grafico a barre impilate ──
  const chartW = Math.max(200, width - 2 * (t.spacing.screenPadding + 16) - 32);
  const chartH = 140;
  const sums = traffic.points.map((p) => TRAFFIC.reduce((a, k) => a + p[k], 0));
  const top = niceMax(Math.max(...sums, 1));
  const slot = chartW / traffic.points.length;
  const barW = Math.max(2, slot - 2);
  const unit = span === 'minute' ? 's' : 'min';
  const sel = picked !== null && picked < traffic.points.length ? picked : null;
  const selText = sel === null
    ? 'Tocca una barra per vedere i numeri di quel momento.'
    : `${traffic.points.length - 1 - sel === 0 ? 'Adesso' : `${traffic.points.length - 1 - sel} ${unit} fa`}: ${
      TRAFFIC.filter((k) => traffic.points[sel][k] > 0).map((k) => `${TRAFFIC_NAMES[k].name} ${traffic.points[sel][k]}`).join(' · ') || 'niente'}`;
  const totalOf = (k: Traffic) => traffic.totals[k].out + traffic.totals[k].in;
  const biggest = Math.max(1, ...TRAFFIC.map(totalOf));

  // ── barra a tappe ──
  const stageVals = STAGES.map((s) => ({ ...s, v: stages[s.key].n ? stages[s.key].p50 : 0 }));
  const stageSum = stageVals.reduce((a, s) => a + s.v, 0);
  const stageColors = [SERIES.products, SERIES.timeline, SERIES.settings, SERIES.chat, SERIES.photos, SERIES.control].map((c) => c[t.dark ? 1 : 0]);
  const total: Summary = stages.total;

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.container}>
      <Backdrop />
      {header}
      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={[styles.card, view.saturated && styles.warn]} testID="rete-stato">
          <View style={styles.row}>
            <View style={[styles.dot, { backgroundColor: view.saturated ? warn : good }]} />
            <Text style={styles.cardTitle}>{view.saturated ? 'Rete carica' : 'Rete libera'}</Text>
          </View>
          <Text style={styles.note}>
            {view.saturated
              ? `${view.reason}. Prodotti e Cronologia passano per primi, poi la chat; le foto aspettano.`
              : 'Le modifiche passano subito. Prodotti e Cronologia per primi, poi la chat, poi le foto.'}
          </Text>
          {view.photosWaiting > 0 && <Text style={styles.hint}>{`Foto in attesa: ${view.photosWaiting}`}</Text>}
          <View style={styles.tiles}>
            <View style={styles.tile}>
              <Text style={styles.tileValue}>{total.n ? ms(total.p50) : '—'}</Text>
              <Text style={styles.tileLabel}>una modifica, dal tocco allo schermo</Text>
            </View>
            <View style={styles.tile}>
              <Text style={styles.tileValue}>{`${linked} su ${view.peers.length}`}</Text>
              <Text style={styles.tileLabel}>colleghi collegati</Text>
            </View>
            <View style={styles.tile}>
              <Text style={styles.tileValue}>{`${perMin.out + perMin.in}`}</Text>
              <Text style={styles.tileLabel}>{`modifiche nell'ultimo minuto (${perMin.out} mandate)`}</Text>
            </View>
          </View>
        </View>

        <View style={styles.card} testID="rete-grafico">
          <View style={styles.rowBetween}>
            <Text style={styles.cardTitle}>Cosa passa sulla rete</Text>
            <View style={styles.segment} accessibilityRole="tablist">
              {(['minute', 'hour'] as const).map((s) => (
                <Pressable key={s} onPress={() => { setSpan(s); setPicked(null); }} style={[styles.segBtn, span === s && styles.segOn]}
                  accessibilityRole="tab" accessibilityState={{ selected: span === s }}>
                  <Text style={[styles.segText, span === s && styles.segTextOn]}>{s === 'minute' ? 'Minuto' : 'Ora'}</Text>
                </Pressable>
              ))}
            </View>
          </View>
          <Text style={styles.hint}>{span === 'minute' ? 'Ogni barra è un secondo dell\'ultimo minuto.' : 'Ogni barra è un minuto dell\'ultima ora.'}</Text>
          <View style={styles.chartRow}>
            <View style={[styles.axis, { height: chartH }]}>
              <Text style={styles.axisText}>{top}</Text>
              <Text style={styles.axisText}>{top / 2}</Text>
              <Text style={styles.axisText}>0</Text>
            </View>
            <Pressable
              onPress={(e) => setPicked(Math.max(0, Math.min(traffic.points.length - 1, Math.floor(e.nativeEvent.locationX / slot))))}
              accessibilityLabel={`Ultimo ${span === 'minute' ? 'minuto' : 'ora'}: ${TRAFFIC.map((k) => `${TRAFFIC_NAMES[k].name} ${totalOf(k)}`).join(', ')}`}
            >
              <Svg width={chartW} height={chartH}>
                {[0, 0.5, 1].map((f) => (
                  <Line key={f} x1={0} x2={chartW} y1={chartH * f} y2={chartH * f} stroke={t.colors.borderLight} strokeWidth={1} />
                ))}
                {traffic.points.map((p, i) => {
                  let y = chartH;
                  const x = i * slot + (slot - barW) / 2;
                  return (
                    <React.Fragment key={i}>
                      {sel === i && <Rect x={i * slot} y={0} width={slot} height={chartH} fill={t.colors.borderLight} opacity={0.6} />}
                      {TRAFFIC.map((k) => {
                        if (!p[k]) return null;
                        const h = Math.max(1, (p[k] / top) * chartH);
                        y -= h;
                        // 1 px di fondo tra i pezzi impilati
                        return <Rect key={k} x={x} y={y + 0.5} width={barW} height={Math.max(0.5, h - 1)} rx={barW > 4 ? 1.5 : 0} fill={color(k)} />;
                      })}
                    </React.Fragment>
                  );
                })}
              </Svg>
            </Pressable>
          </View>
          <View style={[styles.rowBetween, { paddingLeft: 32 }]}>
            <Text style={styles.axisText}>{span === 'minute' ? '60 s fa' : '60 min fa'}</Text>
            <Text style={styles.axisText}>adesso</Text>
          </View>
          <Text style={styles.pickText}>{selText}</Text>

          <View style={styles.table} accessibilityRole="summary">
            <View style={styles.tableHead}>
              <Text style={[styles.th, { flex: 1 }]}>{span === 'minute' ? 'Ultimo minuto' : 'Ultima ora'}</Text>
              <Text style={[styles.th, styles.num]}>mandate</Text>
              <Text style={[styles.th, styles.num]}>arrivate</Text>
            </View>
            {TRAFFIC.map((k) => (
              <View key={k} style={styles.tr}>
                <View style={styles.trTop}>
                  <View style={[styles.swatch, { backgroundColor: color(k) }]} />
                  <Text style={[styles.rowTitle, { flex: 1 }]}>{TRAFFIC_NAMES[k].name}</Text>
                  <Text style={[styles.note, styles.num]}>{traffic.totals[k].out}</Text>
                  <Text style={[styles.note, styles.num]}>{traffic.totals[k].in}</Text>
                </View>
                <View style={styles.track}>
                  <View style={[styles.fill, { width: `${(totalOf(k) / biggest) * 100}%`, backgroundColor: color(k) }]} />
                </View>
                <Text style={styles.hint}>{TRAFFIC_NAMES[k].what}</Text>
              </View>
            ))}
            <Text style={styles.hint}>Prodotti, Cronologia e impostazioni contano le modifiche (un campo di una scheda); chat, foto e controllo contano i pacchetti.</Text>
          </View>
        </View>

        <SpeedTestCard peers={view.peers} nameOf={nameOf} />

        <View style={[styles.card, view.netHeld && styles.warn]} testID="rete-capacita">
          <Text style={styles.cardTitle}>Quanto regge</Text>
          <View style={styles.capRow}>
            <AppIcon name="wifi" size={20} color={good} />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Stesso Wi-Fi</Text>
              <Text style={styles.hint}>Nessun limite del piano: le modifiche vanno da telefono a telefono. Il limite è il Wi-Fi del negozio.</Text>
            </View>
          </View>
          <View style={styles.capRow}>
            <AppIcon name="cloud" size={20} color={view.netHeld ? warn : good} />
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>{`Internet: ${view.netRate} pacchetti al secondo da questo telefono${view.netHeld ? ' (adesso al limite)' : ''}`}</Text>
              <Text style={styles.hint}>{`Il piano gratuito di Supabase regge ${view.planRate} messaggi al secondo per tutto il team e 2 milioni al mese; ogni pacchetto ne conta due (chi manda e chi riceve). Oltre il limite le modifiche aspettano in coda, non si perdono.`}</Text>
            </View>
          </View>
        </View>

        <View style={styles.card} testID="rete-dispositivi">
          <Text style={styles.cardTitle}>Dispositivi</Text>
          {view.peers.length === 0 && <Text style={styles.note}>Nessun collega nel team.</Text>}
          {view.peers.map((p) => {
            const rtt = peerRtt(p);
            const on = !!(p.route || p.bridge);
            return (
              <View key={p.id} style={styles.peer}>
                <View style={styles.rowBetween}>
                  <View style={styles.row}>
                    <View style={[styles.dotSmall, { backgroundColor: on ? good : t.colors.textMuted }]} />
                    <Text style={styles.rowTitle}>{nameOf(p.id)}</Text>
                  </View>
                  <Text style={styles.rowSub}>{routeText(p, nameOf)}</Text>
                </View>
                <Text style={styles.hint}>
                  {`Risponde in ${ms(rtt)}${p.rttLan !== null && p.rttNet !== null ? ` (Wi-Fi ${ms(p.rttLan)}, internet ${ms(p.rttNet)})` : ''} · ultima modifica da lui ${ago(p.lastData, now)} · sentito ${ago(p.lastHeard, now)}`}
                </Text>
                {p.stats && <Text style={styles.hint}>{`Da mandare sul suo telefono: ${p.stats.q.reduce((a, b) => a + b, 0)} · ${p.stats.o} modifiche mandate nell'ultimo minuto`}</Text>}
              </View>
            );
          })}
        </View>

        <View style={styles.card} testID="rete-tappe">
          <Text style={styles.cardTitle}>Quanto ci mette una modifica ad arrivare qui</Text>
          <Text style={styles.hint}>{total.n ? `Ultimi 10 minuti, ${total.n} modifiche arrivate. Metà delle volte entro ${ms(total.p50)}, quasi sempre (95 su 100) entro ${ms(total.p95)}.` : 'Nessuna modifica arrivata negli ultimi 10 minuti.'}</Text>
          {stageSum > 0 && (
            <View style={styles.stack}>
              {stageVals.map((s, i) => (s.v > 0 ? <View key={s.key} style={{ flex: s.v, backgroundColor: stageColors[i], height: 14 }} /> : null))}
            </View>
          )}
          {stageVals.map((s, i) => (
            <View key={s.key} style={styles.rowBetween}>
              <View style={[styles.row, { flex: 1 }]}>
                <View style={[styles.swatch, { backgroundColor: stageColors[i] }]} />
                <Text style={styles.note}>{`${s.label}: ${s.where}`}</Text>
              </View>
              <Text style={styles.note}>{stages[s.key].n ? ms(stages[s.key].p50) : '—'}</Text>
            </View>
          ))}
        </View>

        <View style={styles.card} testID="rete-corsie">
          <Text style={styles.cardTitle}>Corsie (chi passa per primo)</Text>
          {([0, 1, 2, 3, 4, 5] as Lane[]).map((lane) => {
            const w = writes.find((x) => x.lane === lane);
            const q = view.queues[lane] ?? 0;
            return (
              <View key={lane} style={styles.rowBetween}>
                <Text style={styles.note}>{`${lane + 1}. ${LANE_NAMES[lane]}`}</Text>
                <Text style={[styles.note, q > 0 && { color: warn }]}>{`${q ? `${q} in coda` : 'libera'}${w ? ` · attesa ${ms(w.wait.p50)}` : ''}`}</Text>
              </View>
            );
          })}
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
  cardTitle: { fontSize: 17, lineHeight: 22, fontWeight: t.weights.strong, color: t.colors.textPrimary, flexShrink: 1 },
  note: { fontSize: 14, lineHeight: 20, color: t.colors.textSecondary, flexShrink: 1 },
  hint: { fontSize: 12.5, lineHeight: 17, color: t.colors.textMuted },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  dot: { width: 12, height: 12, borderRadius: 6 },
  dotSmall: { width: 8, height: 8, borderRadius: 4 },
  tiles: { flexDirection: 'row', gap: 8, marginTop: 4 },
  tile: { flex: 1, padding: 10, borderRadius: 12, backgroundColor: t.colors.borderLight, gap: 2 },
  tileValue: { fontSize: 20, lineHeight: 26, fontWeight: t.weights.strong, color: t.colors.textPrimary },
  tileLabel: { fontSize: 11.5, lineHeight: 15, color: t.colors.textSecondary },
  segment: { flexDirection: 'row', borderRadius: 10, backgroundColor: t.colors.borderLight, padding: 2 },
  segBtn: { paddingHorizontal: 12, minHeight: 32, justifyContent: 'center', borderRadius: 8 },
  segOn: { backgroundColor: t.colors.surface ?? t.colors.background },
  segText: { fontSize: 13, color: t.colors.textSecondary },
  segTextOn: { color: t.colors.textPrimary, fontWeight: t.weights.strong },
  chartRow: { flexDirection: 'row', gap: 4, marginTop: 4 },
  axis: { width: 28, justifyContent: 'space-between', alignItems: 'flex-end' },
  axisText: { fontSize: 11, color: t.colors.textMuted },
  pickText: { fontSize: 13, lineHeight: 18, color: t.colors.textPrimary, minHeight: 36 },
  table: { gap: 8, marginTop: 4 },
  tableHead: { flexDirection: 'row', gap: 8, paddingBottom: 4, borderBottomWidth: 1, borderBottomColor: t.colors.borderLight },
  th: { fontSize: 12, color: t.colors.textMuted },
  num: { width: 64, textAlign: 'right' },
  tr: { gap: 4 },
  trTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  swatch: { width: 10, height: 10, borderRadius: 3 },
  capRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', paddingVertical: 4 },
  peer: { gap: 4, paddingVertical: 6, borderTopWidth: 1, borderTopColor: t.colors.borderLight },
  rowTitle: { fontSize: 15, fontWeight: t.weights.strong, color: t.colors.textPrimary },
  rowSub: { fontSize: 13, color: t.colors.textSecondary },
  track: { height: 6, borderRadius: 3, backgroundColor: t.colors.borderLight, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
  stack: { flexDirection: 'row', gap: 2, borderRadius: 4, overflow: 'hidden', marginVertical: 4 },
}));
