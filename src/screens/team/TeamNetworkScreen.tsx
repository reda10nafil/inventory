// Rete del team (mappa 6, S1): la schermata della rete, per tutti i membri del team (dal 4/12 notte; prima solo il titolare). Team › Dati del team › «Rete del team».
// Rifatta il 4/12/2026 su richiesta dell'utente («grafici incomprensibili e datati, voglio vedere la linea del
// traffico leggero, quella del traffico medio e la linea rossa del collo di bottiglia, animati dal vivo»):
// - «Come va la rete»: una parola e un colore, poi il grafico dal vivo del carico (Victory Native XL su Skia, vedi
//   `NetLoadChart.tsx`) con le tre fasce scritte e la linea rossa del freno delle foto. Le soglie e il perché sono in
//   `utils/sync/metrics.ts` («Carico della rete»).
// - «Corsie»: lo stesso grafico, piccolo, per ogni corsia.
// - «Colleghi»: Bene / Lento / Fermo, la strada usata e l'andata e ritorno in parole; i numeri sotto «Dettagli».
// - Traffico (grafici 1, 4 e 5, `TrafficCards.tsx`), Prova di velocità (13, `SpeedTestScreen.tsx`, schermata sua), poi i numeri per
//   chi vuole capire di più, chiusi (con la prova tecnica di prima, `SpeedTestCard`).
// Si aggiorna una volta al secondo; con la schermata aperta l'andata e ritorno si misura ogni 3 s.
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import SegmentedControl from '@react-native-segmented-control/segmented-control';
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';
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
  LoadHistory, NET_BAND_NAMES, PEER_STATE_NAMES, PeakHistory, TRAFFIC, TRAFFIC_NAMES, bandOf, laneLoad, laneLoads, netLoad,
  causeLines, detailOf, peerHealth, type LoadDetail, type LoadSample, type NetBand, type PeakBar, type PeakSpan, type PeerState,
} from '../../../utils/sync/metrics';
import { NetLoadChartHost, PeakChartHost, type LoadKey, type LoadPoint } from './NetLoadChartHost';
import { loadPeakHistory, peakHistory } from '../../services/sync/netHistory';
import { SpeedTestCard } from './SpeedTestCard';
import { DEMO_NAMES, demoLoad, demoNet, demoNetSecond, demoPeaks, demoTraffic, demoView } from './netDemo';
import { LayersCard, TrafficFlowCard, TransfersCard } from './TrafficCards';
import type { NetTraffic } from '../../../utils/sync/netTraffic';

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
  const [span, setSpan] = useState<PeakSpan>('day');
  // momento scelto toccando un grafico dal vivo: i grafici si fermano su quella fotografia finché non si chiude
  const [pick, setPick] = useState<{ key: LoadKey; index: number; points: LoadPoint[]; sample?: LoadSample } | null>(null);
  const frozen = useRef<(LoadSample | undefined)[] | null>(null);
  const choose = (key: LoadKey) => (index: number) => setPick((old) => {
    if (!old) frozen.current = history.current.points().map((_, i) => history.current.sampleAt(i));
    const points = old?.points ?? history.current.points();
    return { key, index, points, sample: frozen.current?.[index] };
  });
  const [peaksReady, setPeaksReady] = useState(false);
  useEffect(() => { void loadPeakHistory().then(() => setPeaksReady(true)); }, []);
  // con i dati simulati, uno storico finto di 30 giorni
  const demoPeakHistory = useMemo(() => {
    if (!demo) return null;
    const h = new PeakHistory();
    demoPeaks((at, l, j, sec, d, w, b) => h.add(at, l, j, sec, d, w, b), Date.now());
    return h;
  }, [demo]);
  const history = useRef(new LoadHistory());
  // con i dati simulati, anche il traffico in byte: l'ultima ora piena e un secondo nuovo a ogni giro
  const demoNetRef = useRef<{ net: NetTraffic; s: number } | null>(null);
  if (demo && !demoNetRef.current) demoNetRef.current = { net: demoNet(Date.now()), s: Math.floor(Date.now() / 1000) };
  if (!demo) demoNetRef.current = null;

  useEffect(() => {
    history.current = new LoadHistory();
    syncHub.monitor?.(true);
    const step = () => {
      const v = demo ? demoView(Date.now()) : syncHub.view?.() ?? null;
      const at = Date.now();
      const dn = demoNetRef.current;
      if (dn) for (let s = dn.s + 1; s <= Math.floor(at / 1000); s += 1) { demoNetSecond(dn.net, s, demoLoad(s)); dn.s = s; }
      if (v) {
        // il grafico scorre solo con un campione nuovo (non con uno dello stesso secondo)
        const total = netLoad(v);
        const k = demo ? demoTraffic(total, Math.floor(at / 1000)) : syncHub.metrics.recentTraffic(2);
        if (history.current.push({ at, total, lanes: laneLoads(v), detail: detailOf(v, k) })) setTick((n) => n + 1);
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

  const points = pick?.points ?? history.current.points();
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

          <Text style={styles.hint}>Tocca il grafico, o tieni premuto e scorri, per vedere un momento e il suo perché.</Text>
          <NetLoadChartHost
            points={points}
            yKey="total"
            tick={tick}
            height={200}
            colors={chartColors}
            label={`Carico della rete: ${pct}% del punto in cui le foto aspettano. ${NET_BAND_NAMES[band]}.`}
            selected={pick?.index ?? null}
            onSelect={choose('total')}
          />
          <View style={styles.rowBetween}>
            <Text style={styles.axis}>1 minuto fa</Text>
            <Text style={styles.axis}>{pick ? 'fermo sul momento scelto' : `adesso · ${pct}%`}</Text>
          </View>
          {pick?.key === 'total' && pick.sample && (
            <MomentPanel sample={pick.sample} lane={null} now={now} colors={bandColor} styles={styles} onClose={() => setPick(null)} />
          )}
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

        <TrafficFlowCard net={demoNetRef.current?.net ?? m.net} peaks={demoPeakHistory ?? peakHistory} now={now} nameOf={nameOf} />
        <TransfersCard net={demoNetRef.current?.net ?? m.net} now={now} nameOf={nameOf} />
        <LayersCard net={demoNetRef.current?.net ?? m.net} now={now} />

        <View style={styles.card} testID="rete-corsie">
          <Text style={styles.cardTitle}>Corsie</Text>
          <Text style={styles.hint}>Ogni tipo di dato ha la sua corsia; passa prima quella più in alto. Stesse fasce del grafico grande.</Text>
          {LANES_SHOWN.map((lane) => {
            const q = view.queues[lane] ?? 0;
            const l = history.current.last()?.lanes[lane] ?? laneLoad(lane, q);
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
                    selected={pick?.index ?? null}
                    onSelect={choose(`l${lane}` as LoadKey)}
                  />
                )}
                {pick?.key === `l${lane}` && pick.sample && (
                  <MomentPanel sample={pick.sample} lane={lane} now={now} colors={bandColor} styles={styles} onClose={() => setPick(null)} />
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

        <PeaksCard history={demoPeakHistory ?? peakHistory} ready={peaksReady || demo} span={span} setSpan={setSpan} now={now}
          colors={{ ...chartColors, empty: t.colors.borderLight }} styles={styles} demo={demo} />

        <View style={styles.card} testID="rete-velocita">
          <Text style={styles.cardTitle}>Prova di velocità</Text>
          <Text style={styles.hint}>Il Wi-Fi del negozio, il modem, i dispositivi e chi lavora da fuori: un tachimetro dal vivo e il perché di ogni numero.</Text>
          <Pressable onPress={() => router.push(demo ? '/team/velocita?demo=1' : '/team/velocita')} style={styles.demoBtn} accessibilityRole="button" testID="rete-apri-velocita">
            <Text style={styles.demoText}>Apri la prova di velocità</Text>
          </Pressable>
        </View>

        <View style={styles.card} testID="rete-viaggio">
          <Text style={styles.cardTitle}>Come viaggia ogni dato</Text>
          <Text style={styles.hint}>Foto, video, modifiche, chat: scegli che cosa parte e guarda chi passa prima, corsia per corsia, rallentato.</Text>
          <Pressable onPress={() => router.push(demo ? '/team/viaggio?demo=1' : '/team/viaggio')} style={styles.demoBtn} accessibilityRole="button" testID="rete-apri-viaggio">
            <Text style={styles.demoText}>Guarda come viaggia</Text>
          </Pressable>
        </View>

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
              <Text style={styles.note}>Stesso Wi-Fi: nessun limite, il limite è il Wi-Fi del negozio.</Text>
              <Text style={styles.note}>{`Internet: ${view.netRate} pacchetti al secondo da questo dispositivo${view.netHeld ? ' (adesso al limite)' : ''}. Il cloud regge ${view.planRate} messaggi al secondo per tutto il team; oltre, le modifiche aspettano in coda, non si perdono.`}</Text>
              <Text style={styles.note}>{`Il più vecchio in coda aspetta da ${ms(view.oldest)}.`}</Text>
              <SpeedTestCard peers={view.peers} nameOf={nameOf} />
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const DAYS = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'];
const DAYS_SHORT = ['dom', 'lun', 'mar', 'mer', 'gio', 'ven', 'sab'];
const MONTHS = ['gen', 'feb', 'mar', 'apr', 'mag', 'giu', 'lug', 'ago', 'set', 'ott', 'nov', 'dic'];
const hhmm = (t: number) => { const d = new Date(t); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
const dayText = (t: number, now: number) => {
  const d = new Date(t);
  const today = new Date(now); today.setHours(0, 0, 0, 0);
  const diff = Math.round((today.getTime() - new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()) / 86_400_000);
  if (diff === 0) return 'oggi';
  if (diff === 1) return 'ieri';
  return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
};
const SPANS: { id: PeakSpan; label: string }[] = [{ id: 'day', label: 'Oggi' }, { id: 'week', label: 'Settimana' }, { id: 'month', label: 'Mese' }, { id: 'year', label: 'Anno' }];
const MONTHS_FULL = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const SPAN_TITLE: Record<PeakSpan, string> = { day: 'di oggi', week: 'della settimana', month: 'del mese', year: "dell'anno" };
const SPAN_UNIT: Record<PeakSpan, string> = { day: "ogni barra è un'ora di oggi", week: 'ogni barra è un giorno', month: 'ogni barra è un giorno', year: 'ogni barra è un mese' };
const monthText = (t: number) => { const d = new Date(t); return `${MONTHS_FULL[d.getMonth()]} ${d.getFullYear()}`; };
/** buste di lavoro (modifiche, chat, foto) in parole */
const workText = (w: number) => (w >= 1 ? `${Math.round(w).toLocaleString('it-IT')} buste di lavoro` : 'nessuna busta di lavoro');

/** Picchi della rete: un'ora (oggi), un giorno (settimana, mese) o un mese (anno) per barra, e i tre più alti con
 *  giorno e ora. Nel mese e nell'anno anche il giorno della settimana con più lavoro (8ª prova, 4/12). */
function PeaksCard({ history, ready, span, setSpan, now, colors, styles, demo }: {
  history: PeakHistory; ready: boolean; span: PeakSpan; setSpan: (s: PeakSpan) => void; now: number; demo: boolean;
  colors: { light: string; medium: string; jam: string; text: string; labelBg: string; empty: string };
  styles: ReturnType<typeof useStyles>;
}) {
  const bars = history.bars(span, now);
  const top = history.top(span, now, 3);
  const [chosen, setChosen] = useState<number | null>(null);
  useEffect(() => setChosen(null), [span]);
  const chosenBar = chosen !== null && bars[chosen]?.has ? bars[chosen] : null;
  const jamMin = Math.round(bars.reduce((a, b) => a + b.jam, 0) / 60);
  const n = bars.length;
  const ticks = span === 'day'
    ? [0, 6, 12, 18, 23].map((h) => ({ at: h / (n - 1), text: `${h}:00` }))
    : span === 'week'
      ? bars.map((b, i) => ({ at: i / (n - 1), text: i === n - 1 ? 'oggi' : DAYS_SHORT[new Date(b.start).getDay()] }))
      : span === 'month'
        ? [0, 10, 20, 29].map((i) => { const d = new Date(bars[i].start); return { at: i / (n - 1), text: i === n - 1 ? 'oggi' : `${d.getDate()} ${MONTHS[d.getMonth()]}` }; })
        : [0, 3, 6, 9, 11].map((i) => { const d = new Date(bars[i].start); return { at: i / (n - 1), text: MONTHS[d.getMonth()] }; });
  const empty = !bars.some((b) => b.has) || top.length === 0;
  const unit = SPAN_UNIT[span];
  const workTotal = bars.reduce((a, b) => a + b.w, 0);
  const week = span === 'month' || span === 'year' ? history.weekdays(span, now) : null;
  const busiest = week ? week.avg.reduce((m, v, i) => (v > week.avg[m] ? i : m), 0) : -1;
  return (
    <View style={styles.card} testID="rete-picchi">
      <Text style={styles.cardTitle}>Picchi</Text>
      <SegmentedControl
        values={SPANS.map((x) => x.label)}
        selectedIndex={SPANS.findIndex((x) => x.id === span)}
        onChange={(e) => setSpan(SPANS[e.nativeEvent.selectedSegmentIndex]?.id ?? 'day')}
      />
      <Text style={styles.hint}>{`Il carico più alto, ${unit}. Sopra la linea rossa le foto hanno aspettato. Tocca una barra per sapere quando e perché.`}</Text>
      {!ready ? <View style={{ height: 150 }} /> : (
        <PeakChartHost
          bars={bars.map((b) => ({ x: b.key, peak: b.peak }))}
          height={150}
          colors={colors}
          ticks={ticks}
          label={empty ? 'Nessun dato nel periodo' : `Picco più alto ${Math.round((top[0]?.peak ?? 0) * 100)}%`}
          selected={chosen}
          onSelect={setChosen}
        />
      )}
      {chosenBar && <PeakPanel bar={chosenBar} span={span} now={now} colors={colors} styles={styles} onClose={() => setChosen(null)} />}
      {chosen !== null && !chosenBar && <Text style={styles.hint}>Nessuna misura in quel momento: l'app era chiusa o la rete del team spenta.</Text>}
      {empty ? (
        <Text style={styles.note}>{bars.some((b) => b.has) ? 'Nessun picco: la rete è rimasta ferma in questo periodo.' : "Ancora nessun dato: lo storico si riempie da solo mentre l'app è aperta e la rete del team è accesa."}</Text>
      ) : (
        <View style={{ gap: 6 }}>
          <Text style={styles.rowTitle}>{`I momenti più carichi ${SPAN_TITLE[span]}`}</Text>
          {top.map((b, i) => {
            const band = bandOf(b.peak);
            return (
              <View key={b.h} style={styles.peakRow}>
                <View style={[styles.peakRank, { backgroundColor: colors[band] + '26' }]}>
                  <Text style={[styles.peakRankText, { color: colors[band] }]}>{i + 1}</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.rowTitle}>{`${dayText(b.at, now)}, alle ${hhmm(b.at)}`}</Text>
                  <Text style={[styles.note, band !== 'light' && { color: colors[band] }]}>{`${Math.round(b.peak * 100)}% · ${NET_BAND_NAMES[band].toLowerCase()}`}</Text>
                </View>
              </View>
            );
          })}
          <Text style={styles.hint}>{jamMin > 0 ? `In tutto ${jamMin} minuti sopra la linea rossa in questo periodo.` : 'Mai sopra la linea rossa in questo periodo.'}</Text>
          {workTotal >= 1 && <Text style={styles.hint}>{`Lavoro passato dalla rete del team: ${workTotal >= 1 ? workText(workTotal) : ''}.`}</Text>}
          {week && busiest >= 0 && week.avg[busiest] >= 1 && (
            <Text style={styles.hint}>{`Giorno con più lavoro: ${DAYS[busiest]} (in media ${workText(week.avg[busiest])}, su ${week.days[busiest]} ${week.days[busiest] === 1 ? 'giorno misurato' : 'giorni misurati'}).`}</Text>
          )}
        </View>
      )}
      <Text style={styles.hint}>Si misura su questo telefono mentre l'app è aperta; si tengono 31 giorni ora per ora e 3 anni giorno per giorno.</Text>
    </View>
  );
}

/** tempo misurato da `n` campioni di 5 s */
const measured = (n: number) => { const min = Math.round((n * 5) / 60); return min >= 90 ? `${Math.round(min / 6) / 10} ore`.replace('.', ',') : `${min} minuti`; };

const hhmmss = (t: number) => { const d = new Date(t); return `${hhmm(t)}:${String(d.getSeconds()).padStart(2, '0')}`; };

/** Riquadro del momento scelto in un grafico dal vivo: quanto, quando, perché. */
function MomentPanel({ sample, lane, now, colors, styles, onClose }: {
  sample: LoadSample; lane: Lane | null; now: number; colors: Record<NetBand, string>; styles: ReturnType<typeof useStyles>; onClose: () => void;
}) {
  const v = lane === null ? sample.total : sample.lanes[lane] ?? 0;
  const band = bandOf(v);
  const ago = Math.max(0, Math.round((now - sample.at) / 1000));
  const lines = sample.detail ? causeLines(sample.detail) : [];
  const laneLine = lane !== null && sample.detail ? `${LANE_NAMES[lane]}: ${sample.detail.q[lane] ?? 0} in coda in quel momento.` : null;
  return (
    <Animated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(120)} layout={LinearTransition}
      style={[styles.panel, { borderColor: colors[band] }]} accessibilityLiveRegion="polite">
      <View style={styles.rowBetween}>
        <View style={{ flex: 1 }}>
          <Text style={styles.kicker}>{`alle ${hhmmss(sample.at)} · ${ago} s fa`}</Text>
          <Text style={[styles.panelValue, { color: band === 'light' ? undefined : colors[band] }]}>{`${Math.round(v * 100)}% · ${NET_BAND_NAMES[band]}`}</Text>
        </View>
        <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button" style={styles.closeBtn}>
          <Text style={styles.link}>Torna al vivo</Text>
        </Pressable>
      </View>
      {laneLine && <Text style={styles.note}>{laneLine}</Text>}
      <Text style={styles.rowTitle}>Perché</Text>
      {lines.map((l) => (
        <View key={l} style={styles.causeRow}>
          <View style={[styles.causeDot, { backgroundColor: colors[band] }]} />
          <Text style={[styles.note, { flex: 1 }]}>{l}</Text>
        </View>
      ))}
    </Animated.View>
  );
}

/** Riquadro della barra scelta tra i picchi: il momento del picco, la media, i minuti sopra la linea rossa, il perché. */
function PeakPanel({ bar, span, now, colors, styles, onClose }: {
  bar: PeakBar; span: PeakSpan; now: number; styles: ReturnType<typeof useStyles>; onClose: () => void;
  colors: { light: string; medium: string; jam: string };
}) {
  const band = bandOf(bar.peak);
  const when = span === 'day'
    ? `dalle ${hhmm(bar.start)} alle ${hhmm(bar.start + 3_600_000)}`
    : span === 'year' ? monthText(bar.start) : dayText(bar.start, now);
  const jamMin = Math.round(bar.jam / 60);
  const lines = bar.c ? causeLines(bar.c as LoadDetail) : ['Il perché di questo picco non è stato salvato.'];
  return (
    <Animated.View entering={FadeIn.duration(180)} exiting={FadeOut.duration(120)} layout={LinearTransition}
      style={[styles.panel, { borderColor: colors[band] }]} accessibilityLiveRegion="polite">
      <View style={styles.rowBetween}>
        <View style={{ flex: 1 }}>
          <Text style={styles.kicker}>{when}</Text>
          <Text style={[styles.panelValue, { color: band === 'light' ? undefined : colors[band] }]}>{`Picco ${Math.round(bar.peak * 100)}% alle ${hhmm(bar.at)}`}</Text>
        </View>
        <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button" style={styles.closeBtn}>
          <Text style={styles.link}>Chiudi</Text>
        </Pressable>
      </View>
      <Text style={styles.note}>{`Media ${Math.round(bar.avg * 100)}% · ${jamMin > 0 ? `${jamMin} minuti sopra la linea rossa` : 'mai sopra la linea rossa'}`}</Text>
      <Text style={styles.note}>{`${workText(bar.w)} · misurato per ${measured(bar.n)}`}</Text>
      <Text style={styles.rowTitle}>Perché, nel momento del picco</Text>
      {lines.map((l) => (
        <View key={l} style={styles.causeRow}>
          <View style={[styles.causeDot, { backgroundColor: colors[band] }]} />
          <Text style={[styles.note, { flex: 1 }]}>{l}</Text>
        </View>
      ))}
    </Animated.View>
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
  panel: { gap: 6, padding: 12, borderRadius: 14, borderWidth: 1, backgroundColor: t.colors.borderLight },
  panelValue: { fontSize: 18, lineHeight: 24, fontWeight: t.weights.strong, color: t.colors.textPrimary },
  closeBtn: { minHeight: 32, justifyContent: 'center' },
  causeRow: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  causeDot: { width: 6, height: 6, borderRadius: 3, marginTop: 7 },
  peakRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  peakRank: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  peakRankText: { fontSize: 13, fontWeight: t.weights.strong },
  rowTitle: { fontSize: 15, fontWeight: t.weights.strong, color: t.colors.textPrimary, flexShrink: 1 },
  rowSub: { fontSize: 13, color: t.colors.textSecondary },
  demoBtn: { paddingHorizontal: 16, minHeight: 44, justifyContent: 'center', borderRadius: 12, backgroundColor: t.colors.borderLight },
  demoText: { fontSize: 14, fontWeight: t.weights.strong, color: t.colors.textPrimary },
  demoBar: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 12, backgroundColor: t.colors.borderLight },
}));
