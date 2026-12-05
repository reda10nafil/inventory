// Rete del team (mappa 6, S1): la schermata della rete, per tutti i membri del team. Team › Dati del team › «Rete del team».
// Tavola 20 (5/12/2026, scelta dell'utente in Claude Design, ricomposta dalle schede delle varianti 17, 18 e 19), in
// quest'ordine e nient'altro:
//   1. Chi è collegato   tutti i dispositivi, rete locale, cloud, ponte, non collegati; tocco su un punto → riquadro
//   2. Traffico          sette periodi, quattro tipi (`TrafficCards.tsx`)
//   3. Proprio ora       modifiche dell'ultimo minuto e quota del cloud
//   4. Carico della rete come la variante 18 «linea e soglia» (`LoadCard` in BoardCards.tsx): soglie al 30 e al 100 %, fino al 150 %
//   5. Prova di velocità riquadri dell'ultima prova e «Prova adesso» (la prova vera è `SpeedTestScreen.tsx`)
//   6. Le corsie, adesso buste in coda e attesa per corsia
//   7. Come viaggia      le modifiche vere arrivate qui, tappa per tappa
// Ogni numero viene da `utils/sync/netBoard.ts`; la fonte di ciascuno è la tabella «Variante 20: da dove viene ogni
// dato» in `grafici-rete-scelta-5-dicembre.md`. Tolte il 5/12 perché ripetevano le stesse cose: Colleghi, Corsie coi
// grafici piccoli, In viaggio adesso, Che cosa occupa la rete, Picchi, Numeri per chi vuole capire di più, i rimandi a
// «Come viaggia» simulato, i dati simulati (vedi DECISIONI_DA_RIVEDERE, 5/12).
// Si aggiorna una volta al secondo; con la schermata aperta il ping si misura ogni 3 s. Ogni 5 s una riga «[rete]»
// nel registro attività con i numeri a schermo, per confrontarli con le misure del motore.
import React, { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from '../../navigation/compat';
import { AppIcon } from '../../../components/ui/AppIcon';
import { Backdrop } from '../../../components/ui/Backdrop';
import { cardSurface } from '../../../components/ui/surfaces';
import { Text } from '../../../components/ui/Text';
import { makeStyles, useTheme } from '../../../contexts/ThemeContext';
import { useChat } from '../../../contexts/ChatContext';
import { logEvent } from '../../../utils/activityLogCore';
import { syncHub, type NetView } from '../../services/sync/hub';
import { wifiLink } from '../../services/sync/wifiInfo';
import {
  LoadHistory, bandOf, detailOf, laneLoads, netLoad,
  type NetBand,
} from '../../../utils/sync/metrics';
import {
  boardDevices, connectedMap, laneRows, linkedCount, moveRows, msText, nodeDetail, speedTiles, stateCounts,
  type LastRuns, type MyPlace,
} from '../../../utils/sync/netBoard';
import { linkNow, parseHistory } from '../../../utils/sync/speedReport';
import { loadPeakHistory, peakHistory } from '../../services/sync/netHistory';
import { TrafficCard } from './TrafficCards';
import { ConnectedCard, LanesCard, LoadCard, MovesCard, NowCard, SpeedCard } from './BoardCards';

/** Dove la Prova di velocità salva le ultime prove (`SpeedTestScreen.tsx`). */
const SPEED_HISTORY_KEY = '@syncro/prova-velocita';

async function readRuns(): Promise<LastRuns> {
  try {
    const s = await AsyncStorage.getItem(SPEED_HISTORY_KEY);
    if (!s) return { shop: null, away: null };
    const v = JSON.parse(s);
    const shop = parseHistory(v?.shop); const away = parseHistory(v?.away);
    return { shop: shop[shop.length - 1] ?? null, away: away[away.length - 1] ?? null };
  } catch { return { shop: null, away: null }; }
}

export default function TeamNetworkScreen() {
  const t = useTheme();
  const styles = useStyles();
  const router = useRouter();
  const chat = useChat();
  const [view, setView] = useState<NetView | null>(() => syncHub.view?.() ?? null);
  const [now, setNow] = useState(Date.now());
  const [node, setNode] = useState('modem');
  const [runs, setRuns] = useState<LastRuns>({ shop: null, away: null });
  const history = useRef(new LoadHistory());
  useEffect(() => { void loadPeakHistory(); }, []);

  useEffect(() => {
    history.current = new LoadHistory();
    syncHub.monitor?.(true);
    let n = 0;
    const step = () => {
      const v = syncHub.view?.() ?? null;
      const at = Date.now();
      if (v) {
        // il grafico scorre solo con un campione nuovo (non con uno dello stesso secondo)
        const total = netLoad(v);
        history.current.push({ at, total, lanes: laneLoads(v), detail: detailOf(v, syncHub.metrics.recentTraffic(2)) });
      }
      // l'ultima prova di velocità: all'apertura e ogni 10 s (si torna qui dalla prova)
      if (n % 10 === 0) void readRuns().then(setRuns);
      n += 1;
      setView(v);
      setNow(at);
    };
    step();
    const i = setInterval(step, 1_000);
    return () => { clearInterval(i); syncHub.monitor?.(false); };
  }, []);

  const team = chat.state?.team;
  const nameOf = (id: string) => team?.members[id]?.name || 'Collega';
  const bandColor: Record<NetBand, string> = {
    light: t.colors.success ?? '#10b981',
    medium: t.colors.warning ?? '#f59e0b',
    jam: t.colors.error ?? '#ef4444',
  };

  const header = (
    <View style={styles.header}>
      <Pressable onPress={() => router.back()} hitSlop={12} style={styles.headerBtn} accessibilityRole="button" accessibilityLabel="Indietro">
        <AppIcon name="arrow-back" size={24} color={t.colors.textPrimary} />
      </Pressable>
      <Text style={styles.headerTitle} accessibilityRole="header" numberOfLines={1}>Rete del team</Text>
    </View>
  );

  // i numeri delle schede, calcolati una volta per giro
  const m = syncHub.metrics;
  const me = view ? wifiLink() : null;
  const myLink = me ? linkNow(me) : null;
  const myId = chat.state?.me.id;
  const devs = view ? boardDevices(view.peers, nameOf, now, myId) : [];
  // dove sono io: sulla rete locale se il Wi-Fi del negozio è acceso qui o un collega mi sente da lì; se no dal cloud
  const myPlace: MyPlace = view?.peers.some((p) => p.route === 'lan') || (chat.lan?.listening && chat.lan.ip) ? 'lan' : chat.netEnabled ? 'net' : 'off';
  const map = connectedMap(devs, { link: myLink, where: myPlace });
  const look = (id: string) => { const cid = id === 'tu' ? myId : id; return cid ? { photo: chat.photoOf(cid), dev: chat.devOf(cid) } : {}; };
  const detail = nodeDetail(node, { devs, peers: view?.peers ?? [], me, runs, netRate: view?.netRate ?? 0, now, nameOf });
  const perMin = view ? m.perMinute() : { out: 0, in: 0 };
  const series = view ? m.series(60) : { out: [], in: [] };
  const perSec = series.out.map((o, i) => o + (series.in[i] ?? 0));
  const lanes = view ? laneRows(view.queues, m.writeStages(), view.saturated) : [];
  const moves = view ? moveRows(m.arrivals, nameOf) : [];
  const tiles = speedTiles(devs, runs, myLink);
  const lastRun = Math.max(runs.shop?.when ?? 0, runs.away?.when ?? 0) || null;

  const waiting = view ? view.queues.reduce((a, b) => a + b, 0) > 0 : false;
  const load = history.current.last()?.total ?? (view ? netLoad(view) : 0);
  const band: NetBand = view?.saturated ? 'jam' : bandOf(load);
  // luci di rete locale e cloud (5/12, utente): accese se qualcuno ci passa adesso, colore dal carico; il cloud è rosso
  // anche quando la quota trattiene i pacchetti
  const alive = (g: 'lan' | 'net') => myPlace === g || devs.some((d) => d.place === g && d.state !== 'down');
  const hubs = { modem: { on: alive('lan'), band }, cloud: { on: alive('net'), band: view?.netHeld ? 'jam' as const : band } };
  const pct = Math.round(load * 100);

  // ogni 5 s, nel registro, i numeri che si vedono: si confrontano con le righe del motore
  const logged = useRef(0);
  useEffect(() => {
    if (!view || now - logged.current < 5_000) return;
    logged.current = now;
    const short = (id: string) => id.slice(0, 6);
    logEvent('rete', `schermo: collegati ${linkedCount(devs)}; ${devs.map((d) => `${short(d.id)} ${d.group} ${d.state} ${d.under}${d.rtt !== null ? (d.pair ? ' coppia' : ' qui') : ''}${d.seenBy ? ` sentito da ${short(d.seenBy)}` : ''}${d.state === 'slow' ? ` (${d.why})` : ''}`).join(', ') || 'nessun collega'}; `
      + `modifiche/min ${perMin.out + perMin.in} (${perMin.out} mandate, ${perMin.in} arrivate); quota cloud ${view.netRate}/s su ${view.planRate}; `
      + `carico ${pct}% ${band}; più vecchio ${msText(view.oldest)}; code ${view.queues.join('/')}; `
      + `attese ${lanes.map((l) => `${l.lane}:${l.wait}`).join(' ')}; `
      + `ultima arrivata ${moves[0] ? `${moves[0].totalText} (${moves[0].stages.map((s) => s.text).join(' + ')}, ${moves[0].road})` : '—'}`);
  });

  if (!view) {
    return (
      <SafeAreaView edges={['top', 'bottom']} style={styles.container}>
        <Backdrop />
        {header}
        <View style={styles.center}>
          <Text style={styles.note}>La rete del team parte quando ci sono colleghi nel team.</Text>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.container}>
      <Backdrop />
      {header}
      <ScrollView contentContainerStyle={styles.scroll}>
        <ConnectedCard map={map} look={look} hubs={hubs} counts={stateCounts(devs)} linked={linkedCount(devs)} detail={detail} selected={node} onPick={setNode} />

        <TrafficCard net={m.net} peaks={peakHistory} now={now} />

        <NowCard perMin={perMin.out + perMin.in} perSec={perSec} netRate={view.netRate} planRate={view.planRate} netHeld={view.netHeld} />

        <LoadCard values={history.current.points().map((q) => q.total)} band={band} colors={bandColor}
          wait={waiting ? `il più vecchio aspetta ${msText(view.oldest)}` : 'nessuno in coda'} />

        <SpeedCard tiles={tiles} last={lastRun} now={now} onRun={() => router.push('/team/velocita?prova=1')} />

        <LanesCard rows={lanes} />

        <MovesCard rows={moves} />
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
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 16 },
  scroll: { padding: t.spacing.screenPadding, gap: 16, paddingBottom: 40, width: '100%', maxWidth: 760, alignSelf: 'center' },
  card: { ...cardSurface(t), padding: 16, gap: 12 },
  kicker: { fontSize: 13, color: t.colors.textMuted },
  big: { fontSize: 26, lineHeight: 32, fontWeight: t.weights.strong, flexShrink: 1 },
  cardTitle: { fontSize: 17, lineHeight: 22, fontWeight: t.weights.strong, color: t.colors.textPrimary, flexShrink: 1 },
  note: { fontSize: 14, lineHeight: 20, color: t.colors.textSecondary, flexShrink: 1 },
  hint: { fontSize: 12, lineHeight: 16, color: t.colors.textMuted, flexShrink: 1 },
  axis: { fontSize: 11, lineHeight: 16, color: t.colors.textMuted, fontVariant: ['tabular-nums'] },
  link: { fontSize: 13, fontWeight: t.weights.strong, color: t.colors.textPrimary, textDecorationLine: 'underline' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  dot: { width: 14, height: 14, borderRadius: 7 },
  dotSmall: { width: 8, height: 8, borderRadius: 4 },
  alert: { flexDirection: 'row', gap: 12, alignItems: 'flex-start', padding: 12, borderRadius: 12 },
  alertTitle: { fontSize: 15, lineHeight: 20, fontWeight: t.weights.strong },
  bandBar: { position: 'relative', flexDirection: 'row', gap: 3, height: 10, marginVertical: 6 },
  bandPart: { height: 10, borderRadius: 5, opacity: 0.75 },
  bandHand: { position: 'absolute', top: -6, width: 4, height: 22, marginLeft: -2, borderRadius: 2 },
  tiles: { flexDirection: 'row', gap: 8 },
  tile: { flex: 1, minWidth: 0, padding: 12, borderRadius: 12, backgroundColor: t.colors.borderLight, gap: 4 },
  tileValue: { fontSize: 18, lineHeight: 24, fontWeight: t.weights.strong, color: t.colors.textPrimary, fontVariant: ['tabular-nums'] },
  tileLabel: { fontSize: 12, lineHeight: 16, color: t.colors.textSecondary },
  lane: { gap: 4, paddingTop: 8, borderTopWidth: 1, borderTopColor: t.colors.borderLight },
  peer: { gap: 8, paddingVertical: 12, borderTopWidth: 1, borderTopColor: t.colors.borderLight },
  avatar: { width: 32, height: 32, borderRadius: 16, borderWidth: 2, alignItems: 'center', justifyContent: 'center', backgroundColor: t.colors.borderLight },
  avatarText: { fontSize: 14, fontWeight: t.weights.strong, color: t.colors.textPrimary },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  pillText: { fontSize: 13, fontWeight: t.weights.strong },
  detail: { gap: 4, paddingLeft: 40 },
  panel: { gap: 8, padding: 12, borderRadius: 12, borderWidth: 1, backgroundColor: t.colors.borderLight },
  panelValue: { fontSize: 18, lineHeight: 24, fontWeight: t.weights.strong, color: t.colors.textPrimary },
  closeBtn: { minHeight: 32, justifyContent: 'center' },
  causeRow: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  causeDot: { width: 6, height: 6, borderRadius: 3, marginTop: 7 },
  peakRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  peakRank: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  peakRankText: { fontSize: 13, fontWeight: t.weights.strong },
  rowTitle: { fontSize: 15, lineHeight: 20, fontWeight: t.weights.strong, color: t.colors.textPrimary, flexShrink: 1 },
  rowSub: { fontSize: 13, lineHeight: 20, color: t.colors.textSecondary },
  demoBtn: { paddingHorizontal: 16, minHeight: 44, justifyContent: 'center', borderRadius: 12, backgroundColor: t.colors.borderLight },
  demoText: { fontSize: 14, fontWeight: t.weights.strong, color: t.colors.textPrimary },
  demoBar: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 12, backgroundColor: t.colors.borderLight },
}));
