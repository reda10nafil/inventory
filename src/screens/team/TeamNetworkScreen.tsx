// Rete del team (mappa 6, S1): la schermata della rete per il titolare. Team › Dati del team › «Rete del team».
// Rifatta il 4/12/2026 su richiesta dell'utente («grafici incomprensibili e datati, voglio vedere la linea del
// traffico leggero, quella del traffico medio e la linea rossa del collo di bottiglia, animati dal vivo»):
// - «Come va la rete»: una parola e un colore, poi il grafico dal vivo del carico (Victory Native XL su Skia, vedi
//   `NetLoadChart.tsx`) con le tre fasce scritte e la linea rossa del freno delle foto. Le soglie e il perché sono in
//   `utils/sync/metrics.ts` («Carico della rete»).
// - «Corsie»: lo stesso grafico, piccolo, per ogni corsia.
// - «Colleghi»: Bene / Lento / Fermo, la strada usata e l'andata e ritorno in parole; i numeri sotto «Dettagli».
// - Prova di velocità (`SpeedTestCard`), poi i numeri per chi vuole capire di più, chiusi.
// Si aggiorna una volta al secondo; con la schermata aperta l'andata e ritorno si misura ogni 3 s.
import React, { useEffect, useRef, useState } from 'react';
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
import {
  LoadHistory, NET_BAND_NAMES, PEER_STATE_NAMES, TRAFFIC, TRAFFIC_NAMES, bandOf, laneLoad, netLoad, peerHealth,
  type NetBand, type PeerState,
} from '../../../utils/sync/metrics';
import { NetLoadChartHost, type LoadKey } from './NetLoadChartHost';
import { SpeedTestCard } from './SpeedTestCard';
import { DEMO_NAMES, demoView } from './netDemo';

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
  if (p.route === 'lan') return 'Wi-Fi del negozio';
  if (p.route === 'net') return 'Internet';
  if (p.bridge) return `Ponte: passa da ${nameOf(p.bridge)}`;
  return 'Nessuna strada';
}

/** Cosa vuol dire la fascia, in una frase. */
const BAND_SENTENCE: Record<NetBand, string> = {
  light: 'Le modifiche passano subito, foto comprese.',
  medium: 'Le code si allungano: la chat passa davanti, le foto vanno ancora.',
  jam: 'Le foto aspettano: rete carica. Prodotti e Cronologia passano per primi, poi la chat.',
};

/** Corsie mostrate, dalla più urgente. La corsia delle chiamate esiste ma le chiamate non ancora. */
const LANES_SHOWN: Lane[] = [0, 2, 3, 4, 5, 1];
const LANE_HELP: Record<Lane, string> = {
  0: 'misure e segnali piccolissimi',
  1: 'voce e video: le chiamate non ci sono ancora',
  2: 'schede prodotto, Cronologia, impostazioni',
  3: 'messaggi',
  4: 'modifiche vecchie per chi era via, anteprime',
  5: 'foto intere: aspettano tutto il resto',
};

export default function TeamNetworkScreen() {
  const t = useTheme();
  const styles = useStyles();
  const router = useRouter();
  const chat = useChat();
  const [demo, setDemo] = useState(false);
  const [view, setView] = useState<NetView | null>(() => syncHub.view?.() ?? null);
  const [now, setNow] = useState(Date.now());
  const [tick, setTick] = useState(0);
  const [openPeer, setOpenPeer] = useState<string | null>(null);
  const [details, setDetails] = useState(false);
  const history = useRef(new LoadHistory());

  useEffect(() => {
    history.current = new LoadHistory();
    syncHub.monitor?.(true);
    const step = () => {
      const v = demo ? demoView(Date.now()) : syncHub.view?.() ?? null;
      const at = Date.now();
      if (v) {
        history.current.push({ at, total: netLoad(v), lanes: v.queues.map((q, i) => laneLoad(i as Lane, q)) });
        setTick((n) => n + 1);
      }
      setView(v);
      setNow(at);
    };
    step();
    const i = setInterval(step, 1_000);
    return () => { clearInterval(i); syncHub.monitor?.(false); };
  }, [demo]);

  const team = chat.state?.team;
  const nameOf = (id: string) => (demo ? DEMO_NAMES[id] : undefined) || team?.members[id]?.name || 'Collega';
  const bandColor: Record<NetBand, string> = {
    light: t.colors.success ?? '#10b981',
    medium: t.colors.warning ?? '#f59e0b',
    jam: t.colors.error ?? '#ef4444',
  };
  const stateColor: Record<PeerState, string> = { ok: bandColor.light, slow: bandColor.medium, down: bandColor.jam };
  const chartColors = { light: bandColor.light, medium: bandColor.medium, jam: bandColor.jam, text: t.colors.textSecondary, grid: t.colors.borderLight,
    labelBg: t.dark ? 'rgba(20,20,22,0.72)' : 'rgba(255,255,255,0.8)' };

  const header = (
    <View style={styles.header}>
      <Pressable onPress={() => router.back()} hitSlop={12} style={styles.headerBtn} accessibilityRole="button" accessibilityLabel="Indietro">
        <AppIcon name="arrow-back" size={24} color={t.colors.textPrimary} />
      </Pressable>
      <Text style={styles.headerTitle} accessibilityRole="header" numberOfLines={1}>Rete del team</Text>
    </View>
  );

  if (!view) {
    return (
      <SafeAreaView edges={['top', 'bottom']} style={styles.container}>
        <Backdrop />
        {header}
        <View style={styles.center}>
          <Text style={styles.note}>La rete del team parte quando ci sono colleghi nel team.</Text>
          {__DEV__ && (
            <Pressable onPress={() => setDemo(true)} style={styles.demoBtn} accessibilityRole="button" testID="rete-esempio">
              <Text style={styles.demoText}>Mostra un esempio con dati simulati</Text>
            </Pressable>
          )}
        </View>
      </SafeAreaView>
    );
  }

  const points = history.current.points();
  const load = history.current.last()?.total ?? netLoad(view);
  const band: NetBand = view.saturated ? 'jam' : bandOf(load);
  const pct = Math.round(load * 100);
  const m = syncHub.metrics;
  const perMin = m.perMinute();
  const stages = m.stages();
  const traffic = m.trafficSeries('minute');
  const linked = view.peers.filter((p) => p.route || p.bridge).length;

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.container}>
      <Backdrop />
      {header}
      <ScrollView contentContainerStyle={styles.scroll}>
        {demo && (
          <View style={styles.demoBar}>
            <Text style={styles.hint}>Dati simulati: un giro di 48 secondi tra traffico leggero, medio e collo di bottiglia.</Text>
            <Pressable onPress={() => setDemo(false)} hitSlop={8} accessibilityRole="button"><Text style={styles.link}>Chiudi</Text></Pressable>
          </View>
        )}

        <View style={[styles.card, band === 'jam' && { borderWidth: 1, borderColor: bandColor.jam }]} testID="rete-stato">
          <Text style={styles.kicker}>Come va la rete adesso</Text>
          <View style={styles.row}>
            <View style={[styles.dot, { backgroundColor: bandColor[band] }]} />
            <Text style={[styles.big, { color: band === 'light' ? t.colors.textPrimary : bandColor[band] }]} numberOfLines={1} adjustsFontSizeToFit>
              {NET_BAND_NAMES[band]}
            </Text>
          </View>
          <Text style={styles.note}>{BAND_SENTENCE[band]}</Text>
          {view.saturated && (
            <View style={[styles.alert, { backgroundColor: bandColor.jam + '1f' }]} accessibilityRole="alert">
              <AppIcon name="image" size={18} color={bandColor.jam} />
              <View style={{ flex: 1 }}>
                <Text style={[styles.alertTitle, { color: bandColor.jam }]}>Le foto aspettano: rete carica</Text>
                <Text style={styles.hint}>{`${view.reason}${view.photosWaiting ? ` · ${view.photosWaiting} foto in attesa` : ''}. Ripartono da sole quando la linea scende.`}</Text>
              </View>
            </View>
          )}

          <NetLoadChartHost
            points={points}
            yKey="total"
            tick={tick}
            height={200}
            colors={chartColors}
            label={`Carico della rete: ${pct}% del punto in cui le foto aspettano. ${NET_BAND_NAMES[band]}.`}
          />
          <View style={styles.rowBetween}>
            <Text style={styles.axis}>1 minuto fa</Text>
            <Text style={styles.axis}>{`adesso · ${pct}%`}</Text>
          </View>
          <Text style={styles.hint}>
            La linea è il carico della rete su questo telefono. 100% è la linea rossa: lì l'app fa aspettare le foto perché
            prodotti, Cronologia e chat passino prima.
          </Text>
          <View style={styles.tiles}>
            <Tile value={`${linked} su ${view.peers.length}`} label="colleghi collegati" styles={styles} />
            <Tile value={`${perMin.out + perMin.in}`} label="modifiche nell'ultimo minuto" styles={styles} />
            <Tile value={stages.total.n ? ms(stages.total.p50) : '—'} label="per arrivare qui" styles={styles} />
          </View>
        </View>

        <View style={styles.card} testID="rete-corsie">
          <Text style={styles.cardTitle}>Corsie</Text>
          <Text style={styles.hint}>Ogni tipo di dato ha la sua corsia; passa prima quella più in alto. Stesse fasce del grafico grande.</Text>
          {LANES_SHOWN.map((lane) => {
            const q = view.queues[lane] ?? 0;
            const l = laneLoad(lane, q);
            const b = bandOf(l);
            const photosHeld = lane === 5 && view.saturated;
            const word = lane === 1 ? 'non ancora in uso' : photosHeld ? 'aspettano' : q === 0 ? 'libera' : `${q} in coda`;
            return (
              <View key={lane} style={[styles.lane, lane === 1 && { opacity: 0.55 }]}>
                <View style={styles.rowBetween}>
                  <View style={[styles.row, { flex: 1 }]}>
                    <View style={[styles.dotSmall, { backgroundColor: photosHeld ? bandColor.jam : bandColor[b] }]} />
                    <Text style={styles.rowTitle} numberOfLines={1}>{LANE_NAMES[lane]}</Text>
                  </View>
                  <Text style={[styles.rowSub, (photosHeld || b !== 'light') && { color: photosHeld ? bandColor.jam : bandColor[b] }]} numberOfLines={1}>{word}</Text>
                </View>
                <Text style={styles.hint}>{LANE_HELP[lane]}</Text>
                {lane !== 1 && (
                  <NetLoadChartHost
                    points={points}
                    yKey={`l${lane}` as LoadKey}
                    tick={tick}
                    height={44}
                    compact
                    colors={chartColors}
                    label={`${LANE_NAMES[lane]}: ${word}`}
                  />
                )}
              </View>
            );
          })}
        </View>

        <View style={styles.card} testID="rete-colleghi">
          <Text style={styles.cardTitle}>Colleghi</Text>
          {view.peers.length === 0 && <Text style={styles.note}>Nessun collega nel team.</Text>}
          {view.peers.length === 0 && __DEV__ && !demo && (
            <Pressable onPress={() => setDemo(true)} style={styles.demoBtn} accessibilityRole="button" testID="rete-esempio">
              <Text style={styles.demoText}>Mostra un esempio con dati simulati</Text>
            </Pressable>
          )}
          {view.peers.map((p) => {
            const h = peerHealth(p, now);
            const open = openPeer === p.id;
            const line = h.state === 'down' && !p.route && !p.bridge
              ? `Fermo: ${h.why}${p.lastHeard ? `, sentito ${ago(p.lastHeard, now)}` : ''}`
              : `${routeText(p, nameOf)} · risponde in ${ms(h.rtt)}${h.why ? ` · ${h.why}` : ''}`;
            return (
              <Pressable key={p.id} onPress={() => setOpenPeer(open ? null : p.id)} style={styles.peer}
                accessibilityRole="button" accessibilityState={{ expanded: open }}
                accessibilityLabel={`${nameOf(p.id)}: ${PEER_STATE_NAMES[h.state]}. ${line}`}>
                <View style={styles.rowBetween}>
                  <View style={[styles.row, { flex: 1 }]}>
                    <View style={[styles.avatar, { borderColor: stateColor[h.state] }]}>
                      <Text style={styles.avatarText}>{nameOf(p.id).slice(0, 1).toUpperCase()}</Text>
                    </View>
                    <Text style={styles.rowTitle} numberOfLines={1}>{nameOf(p.id)}</Text>
                  </View>
                  <View style={[styles.pill, { backgroundColor: stateColor[h.state] + '22' }]}>
                    <View style={[styles.dotSmall, { backgroundColor: stateColor[h.state] }]} />
                    <Text style={[styles.pillText, { color: h.state === 'ok' ? t.colors.textPrimary : stateColor[h.state] }]}>{PEER_STATE_NAMES[h.state]}</Text>
                  </View>
                </View>
                <View style={styles.row}>
                  <AppIcon name={p.route === 'lan' ? 'wifi' : p.route === 'net' ? 'cloud' : p.bridge ? 'call-split' : 'cloud-off'} size={16} color={t.colors.textMuted} />
                  <Text style={[styles.note, { flex: 1 }]}>{line}</Text>
                  <AppIcon name={open ? 'expand-less' : 'expand-more'} size={16} color={t.colors.textMuted} />
                </View>
                {open && (
                  <View style={styles.detail}>
                    <Text style={styles.hint}>{`Andata e ritorno: Wi-Fi ${ms(p.rttLan)}, internet ${ms(p.rttNet)}. Normale: Wi-Fi 20-40 ms, internet 200-350 ms.`}</Text>
                    <Text style={styles.hint}>{`Ultima modifica da lui ${ago(p.lastData, now)} · sentito ${ago(p.lastHeard, now)}`}</Text>
                    {p.stats && <Text style={styles.hint}>{`Sul suo telefono: ${p.stats.q.reduce((a, b) => a + b, 0)} pacchetti da mandare · ${p.stats.o} modifiche mandate nell'ultimo minuto`}</Text>}
                  </View>
                )}
              </Pressable>
            );
          })}
        </View>

        <SpeedTestCard peers={view.peers} nameOf={nameOf} />

        <View style={styles.card} testID="rete-dettagli">
          <Pressable onPress={() => setDetails(!details)} style={styles.rowBetween} accessibilityRole="button" accessibilityState={{ expanded: details }}>
            <Text style={styles.cardTitle}>Numeri per chi vuole capire di più</Text>
            <AppIcon name={details ? 'expand-less' : 'expand-more'} size={20} color={t.colors.textMuted} />
          </Pressable>
          {details && (
            <View style={{ gap: 10 }}>
              <Text style={styles.rowTitle}>Cosa è passato nell'ultimo minuto</Text>
              {TRAFFIC.map((k) => (
                <View key={k} style={styles.rowBetween}>
                  <Text style={[styles.note, { flex: 1 }]}>{`${TRAFFIC_NAMES[k].name}: ${TRAFFIC_NAMES[k].what}`}</Text>
                  <Text style={styles.note}>{`${traffic.totals[k].out} mandate · ${traffic.totals[k].in} arrivate`}</Text>
                </View>
              ))}
              <Text style={styles.rowTitle}>Quanto ci mette una modifica ad arrivare qui</Text>
              <Text style={styles.note}>{stages.total.n
                ? `Ultimi 10 minuti, ${stages.total.n} modifiche: metà entro ${ms(stages.total.p50)}, 95 su 100 entro ${ms(stages.total.p95)}. Partenza ${ms(stages.sender.p50)}, viaggio ${ms(stages.net.p50)}, attesa ${ms(stages.wait.p50)}, apertura ${ms(stages.open.p50)}, scrittura ${ms(stages.apply.p50)}, schermo ${ms(stages.screen.p50)}.`
                : 'Nessuna modifica arrivata negli ultimi 10 minuti.'}</Text>
              <Text style={styles.rowTitle}>Quanto regge</Text>
              <Text style={styles.note}>Stesso Wi-Fi: nessun limite del piano, il limite è il Wi-Fi del negozio.</Text>
              <Text style={styles.note}>{`Internet: ${view.netRate} pacchetti al secondo da questo telefono${view.netHeld ? ' (adesso al limite)' : ''}. Il piano gratuito di Supabase regge ${view.planRate} messaggi al secondo per tutto il team; oltre, le modifiche aspettano in coda, non si perdono.`}</Text>
              <Text style={styles.note}>{`Il più vecchio in coda aspetta da ${ms(view.oldest)}.`}</Text>
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function Tile({ value, label, styles }: { value: string; label: string; styles: ReturnType<typeof useStyles> }) {
  return (
    <View style={styles.tile}>
      <Text style={styles.tileValue} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
      <Text style={styles.tileLabel}>{label}</Text>
    </View>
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
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 16 },
  scroll: { padding: t.spacing.screenPadding, gap: 12, paddingBottom: 40, width: '100%', maxWidth: 760, alignSelf: 'center' },
  card: { ...cardSurface(t), padding: 16, gap: 10 },
  kicker: { fontSize: 13, color: t.colors.textMuted },
  big: { fontSize: 26, lineHeight: 32, fontWeight: t.weights.strong, flexShrink: 1 },
  cardTitle: { fontSize: 17, lineHeight: 22, fontWeight: t.weights.strong, color: t.colors.textPrimary, flexShrink: 1 },
  note: { fontSize: 14, lineHeight: 20, color: t.colors.textSecondary, flexShrink: 1 },
  hint: { fontSize: 12.5, lineHeight: 17, color: t.colors.textMuted, flexShrink: 1 },
  axis: { fontSize: 11.5, color: t.colors.textMuted },
  link: { fontSize: 13, fontWeight: t.weights.strong, color: t.colors.textPrimary, textDecorationLine: 'underline' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  dot: { width: 14, height: 14, borderRadius: 7 },
  dotSmall: { width: 8, height: 8, borderRadius: 4 },
  alert: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', padding: 12, borderRadius: 12 },
  alertTitle: { fontSize: 15, lineHeight: 20, fontWeight: t.weights.strong },
  tiles: { flexDirection: 'row', gap: 8, marginTop: 2 },
  tile: { flex: 1, minWidth: 0, padding: 10, borderRadius: 12, backgroundColor: t.colors.borderLight, gap: 2 },
  tileValue: { fontSize: 18, lineHeight: 24, fontWeight: t.weights.strong, color: t.colors.textPrimary },
  tileLabel: { fontSize: 11.5, lineHeight: 15, color: t.colors.textSecondary },
  lane: { gap: 4, paddingTop: 8, borderTopWidth: 1, borderTopColor: t.colors.borderLight },
  peer: { gap: 6, paddingVertical: 10, borderTopWidth: 1, borderTopColor: t.colors.borderLight },
  avatar: { width: 32, height: 32, borderRadius: 16, borderWidth: 2, alignItems: 'center', justifyContent: 'center', backgroundColor: t.colors.borderLight },
  avatarText: { fontSize: 14, fontWeight: t.weights.strong, color: t.colors.textPrimary },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  pillText: { fontSize: 13, fontWeight: t.weights.strong },
  detail: { gap: 2, paddingLeft: 40 },
  rowTitle: { fontSize: 15, fontWeight: t.weights.strong, color: t.colors.textPrimary, flexShrink: 1 },
  rowSub: { fontSize: 13, color: t.colors.textSecondary },
  demoBtn: { paddingHorizontal: 16, minHeight: 44, justifyContent: 'center', borderRadius: 12, backgroundColor: t.colors.borderLight },
  demoText: { fontSize: 14, fontWeight: t.weights.strong, color: t.colors.textPrimary },
  demoBar: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 12, backgroundColor: t.colors.borderLight },
}));
