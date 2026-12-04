// Prova di velocità della rete del team (3 dicembre 2026), nella schermata «Rete del team»: andata e ritorno e
// velocità verso ogni collega, sul Wi-Fi e su internet, e andata e ritorno verso il modem con la velocità del
// collegamento Wi-Fi. Componenti da libreria: la scelta della strada è `@react-native-segmented-control`, il pulsante
// è `Button` (pressto), l'esito è un toast (sonner-native, da `utils/feedback`).
// - Wi-Fi: 10 pacchetti minuscoli uno dopo l'altro, poi 8 pacchetti da 30.000 caratteri insieme (circa 320 KB).
// - Internet: 5 pacchetti minuscoli e 3 da 30.000 caratteri: passano dal cloud (circa 16 messaggi e 120 KB per
//   collega), per questo la scelta va fatta apposta.
// Dal 4/12 notte è la «prova tecnica» dentro «Numeri per chi vuole capire di più»: la prova per tutti è la 13
// (`SpeedTestScreen.tsx`). Qui restano il costo di una busta sui telefoni e il confronto websocket/HTTP.
// - Modem: il telefono chiede ad Android l'indirizzo del modem e lo «pinga» 10 volte; sul web e con l'APK di prima
//   non si può.
import React, { useState } from 'react';
import { Platform, View } from 'react-native';
import SegmentedControl from '@react-native-segmented-control/segmented-control';
import { Button } from '../../../components/ui/Button';
import { Text } from '../../../components/ui/Text';
import { cardSurface } from '../../../components/ui/surfaces';
import { makeStyles, useTheme } from '../../../contexts/ThemeContext';
import { toast } from '../../../utils/feedback';
import { summary } from '../../../utils/sync/metrics';
import type { Via } from '../../../utils/sync/engine';
import { syncHub, type NetPeerView } from '../../services/sync/hub';
import { pingGateway } from '../../services/chat/teamLink';
import { logEvent } from '../../../utils/activityLogCore';
import { benchText, type BenchResult } from '../../../utils/sync/bench';
import { phoneBench } from '../../services/sync/phoneBench';
import { useChat } from '../../../contexts/ChatContext';
import { answersBench, noAnswerNote } from '../../../utils/chat/proto';

/** Riga corta per la scheda: costo di una busta prima e adesso. */
const benchNote = (b: BenchResult): string =>
  `busta da ${b.kb} KB: prima circa ${b.before} ms (tweetnacl e base64), adesso circa ${b.after} ms (${b.impl}, ${b.lib || 'presa non detta'})`;

type Pick = 'lan' | 'net' | 'both';
const PICKS: { id: Pick; label: string }[] = [
  { id: 'lan', label: 'Wi-Fi' },
  { id: 'net', label: 'Internet' },
  { id: 'both', label: 'Tutte e due' },
];
const PLAN: Record<Via, { count: number; bulk: number; size: number; burst: number }> = {
  lan: { count: 10, bulk: 8, size: 30_000, burst: 50 },
  net: { count: 5, bulk: 3, size: 30_000, burst: 0 },
};

interface Result { id: string; name: string; via: Via | 'modem'; http?: boolean; p50: number | null; max: number | null; lost: number; mbps: number | null; p95?: number | null; burstText?: string; note?: string }

const msText = (x: number | null) => (x === null ? '—' : x < 10 ? `${x.toFixed(1)} ms` : `${Math.round(x)} ms`);

/** Velocità del collegamento Wi-Fi detta da Android (NetInfo), se c'è. */
async function wifiLink(): Promise<string | null> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const NetInfo = require('@react-native-community/netinfo').default;
    const s = await NetInfo.fetch();
    const d = s?.details ?? {};
    if (s?.type !== 'wifi') return null;
    const parts = [
      typeof d.linkSpeed === 'number' && `collegamento ${d.linkSpeed} Mbit/s`,
      typeof d.rxLinkSpeed === 'number' && `in arrivo ${d.rxLinkSpeed}`,
      typeof d.txLinkSpeed === 'number' && `in partenza ${d.txLinkSpeed}`,
      typeof d.frequency === 'number' && `${(d.frequency / 1000).toFixed(1)} GHz`,
      typeof d.strength === 'number' && `segnale ${d.strength}%`,
    ].filter(Boolean);
    return parts.length ? parts.join(' · ') : null;
  } catch { return null; }
}

export function SpeedTestCard({ peers, nameOf }: { peers: NetPeerView[]; nameOf: (id: string) => string }) {
  const t = useTheme();
  const styles = useStyles();
  const [pick, setPick] = useState<Pick>('lan');
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState<Result[]>([]);
  const [step, setStep] = useState('');
  const chat = useChat();
  /** il livello dell'app di un collega, dal suo ultimo «ci sono» (0: app di prima; undefined: non ancora sentito) */
  const pvOf = (id: string) => chat.state?.contacts[id]?.pv;

  const run = async () => {
    const engine = syncHub.engine;
    if (!engine) { toast.warning('Rete del team spenta', 'La prova parte quando la rete del team è accesa.'); return; }
    setRunning(true);
    const out: Result[] = [];
    setResults([]);
    try {
      const ways: Via[] = pick === 'both' ? ['lan', 'net'] : [pick];
      // quanto costa una busta da 45 KB su questo telefono, prima della rete
      setStep('Telefono…');
      await new Promise((r) => setTimeout(r, 50));
      const b = phoneBench();
      out.push({ id: 'cpu', name: 'Questo telefono', via: 'modem', p50: null, max: null, lost: 0, mbps: null, note: benchNote(b) });
      logEvent('team', benchText(b, 'sul telefono'));
      setResults([...out]);
      // la stessa misura sui telefoni dei colleghi raggiungibili (4/12; un'app di prima non risponde)
      for (const p of peers.filter((x) => x.route !== null)) {
        setStep(`${nameOf(p.id)}, telefono…`);
        // un'app di prima non sa fare questa misura: non si aspetta la sua risposta
        const m = answersBench(pvOf(p.id)) ? await engine.peerBench(p.id, 4_000) : null;
        out.push({ id: `cpu-${p.id}`, name: `Telefono di ${nameOf(p.id)}`, via: 'modem', p50: null, max: null, lost: 0, mbps: null, note: m ? benchNote(m) : noAnswerNote(nameOf(p.id), 'bench', pvOf(p.id)) });
        logEvent('team', m ? benchText(m, `su ${p.id.slice(0, 8)}`) : `prova di velocità: busta da 45 KB su ${p.id.slice(0, 8)}: nessuna risposta`);
        setResults([...out]);
      }
      if (ways.includes('lan')) {
        setStep('Modem…');
        const gw = await pingGateway(10);
        const link = await wifiLink();
        if (gw) {
          const ok = gw.rtt.filter((x): x is number => x !== null);
          const s = summary(ok);
          out.push({ id: 'modem', name: `Modem (${gw.host})`, via: 'modem', p50: ok.length ? s.p50 : null, max: ok.length ? s.max : null, lost: gw.rtt.length - ok.length, mbps: null, note: link ?? undefined });
          logEvent('team', `prova di velocità: modem ${gw.host} andata e ritorno ${ok.length ? msText(s.p50) : '—'} (peggiore ${ok.length ? msText(s.max) : '—'}), ${gw.rtt.length - ok.length} senza risposta${link ? `, ${link}` : ''}`);
        } else {
          out.push({ id: 'modem', name: 'Modem', via: 'modem', p50: null, max: null, lost: 0, mbps: null, note: Platform.OS === 'web' ? 'non disponibile sul computer' : 'non disponibile (serve l\'app aggiornata e il Wi-Fi)' });
        }
        setResults([...out]);
      }
      for (const via of ways) {
        // sul Wi-Fi chi è collegato adesso; su internet chiunque si senta (anche se ora passa dal Wi-Fi): se non c'è il
        // permesso la prova non parte e lo dice
        const targets = peers.filter((p) => (via === 'lan' ? p.route === 'lan' : p.route !== null || !!p.bridge));
        if (!targets.length) out.push({ id: `none-${via}`, name: via === 'lan' ? 'Nessun collega sul Wi-Fi' : 'Nessun collega su internet', via, p50: null, max: null, lost: 0, mbps: null });
        // su internet due giri: sul websocket del canale della coppia e con la richiesta HTTP di prima, per confrontarli
        const modes: boolean[] = via === 'net' ? [false, true] : [false];
        for (const p of targets) {
          for (const http of modes) {
            setStep(`${nameOf(p.id)}, ${via === 'lan' ? 'Wi-Fi' : http ? 'internet (HTTP)' : 'internet'}…`);
            const r = await engine.speedTest(p.id, via, { ...PLAN[via], http, warm: via === 'net' ? 2 : 0 });
            const s = summary(r.rtt);
            const bs = r.burst?.length ? summary(r.burst) : null;
            const burstText = r.burst ? `raffica di ${r.burst.length + (r.burstLost ?? 0)} insieme: mediana ${msText(bs?.p50 ?? null)}, p95 ${msText(bs?.p95 ?? null)}, peggiore ${msText(bs?.max ?? null)}${r.burstLost ? `, ${r.burstLost} senza risposta` : ''}` : undefined;
            out.push({
              id: `${p.id}-${via}${http ? '-http' : ''}`, name: nameOf(p.id), via, http, p50: r.rtt.length ? s.p50 : null, max: r.rtt.length ? s.max : null, p95: r.rtt.length ? s.p95 : null, burstText, lost: r.lost + (r.bulkLost ?? 0), mbps: r.mbps,
              ...(!r.rtt.length && { note: noAnswerNote(nameOf(p.id), via, pvOf(p.id), r.lost) }),
            });
            logEvent('team', `prova di velocità: ${p.id.slice(0, 8)} su ${via === 'lan' ? 'Wi-Fi' : http ? 'internet HTTP' : 'internet websocket'}: andata e ritorno ${r.rtt.map((x) => Math.round(x)).join('/') || '—'} ms, mediana ${r.rtt.length ? msText(s.p50) : '—'}, ${r.lost} senza risposta, ${r.mbps ?? '—'} Mbit/s${r.bulkLost ? ` (${r.bulkLost} pacchetti grossi senza risposta)` : ''}${burstText ? `; ${burstText} (${r.burst!.map((x) => Math.round(x)).join('/')})` : ''}`);
            setResults([...out]);
          }
        }
      }
      setResults([...out]);
      const answered = out.filter((r) => r.p50 !== null).length;
      const asked = out.filter((r) => !r.id.startsWith('cpu')).length;
      if (answered) toast.success('Prova finita', `${answered} risposte su ${asked}.`); else toast.warning('Nessuna risposta', ways.includes('lan') ? 'Nessun collega o modem ha risposto.' : 'Nessun collega ha risposto da internet.');
    } catch {
      toast.error('Prova non riuscita', 'Riprova tra poco.');
    } finally {
      setStep('');
      setRunning(false);
    }
  };

  const top = Math.max(1, ...results.map((r) => r.mbps ?? 0));
  return (
    <View style={styles.card} testID="rete-velocita">
      <Text style={styles.title}>Prova tecnica</Text>
      <Text style={styles.hint}>
        Andata e ritorno e velocità verso ogni collega e verso il modem, con il costo di una busta su ogni telefono. Su
        internet passa dal cloud (circa 40 messaggi e 240 KB per collega: due strade a confronto).
      </Text>
      <SegmentedControl
        values={PICKS.map((p) => p.label)}
        selectedIndex={PICKS.findIndex((p) => p.id === pick)}
        onChange={(e) => setPick(PICKS[e.nativeEvent.selectedSegmentIndex]?.id ?? 'lan')}
        enabled={!running}
        appearance={t.dark ? 'dark' : 'light'}
      />
      <Button label={running ? (step || 'Prova in corso…') : 'Avvia la prova'} icon="speed" onPress={run} loading={running} />
      {results.map((r) => (
        <View key={r.id} style={styles.row} accessible accessibilityLabel={`${r.name}, ${r.via === 'modem' ? 'modem' : r.via === 'lan' ? 'Wi-Fi' : 'internet'}: andata e ritorno ${msText(r.p50)}`}>
          <View style={styles.rowTop}>
            <Text style={styles.name} numberOfLines={1}>{r.name}</Text>
            <Text style={styles.tag}>{r.id === 'cpu' ? 'Calcolo' : r.via === 'modem' ? 'Modem' : r.via === 'lan' ? 'Wi-Fi' : r.http ? 'Internet (HTTP, come prima)' : 'Internet (websocket)'}</Text>
          </View>
          {r.p50 !== null ? (
            <Text style={styles.value}>
              {`andata e ritorno ${msText(r.p50)} (${r.p95 != null ? `p95 ${msText(r.p95)}, ` : ''}peggiore ${msText(r.max)})${r.lost ? `, ${r.lost} senza risposta` : ''}${r.mbps !== null ? ` · ${r.mbps} Mbit/s` : ''}`}
            </Text>
          ) : null}
          {r.burstText ? <Text style={styles.hint}>{r.burstText}</Text> : null}
          {r.mbps !== null && (
            <View style={styles.track}><View style={[styles.fill, { width: `${(r.mbps / top) * 100}%` }]} /></View>
          )}
          {r.note ? <Text style={styles.hint}>{r.note}</Text> : null}
        </View>
      ))}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  card: { ...cardSurface(t), padding: 16, gap: 10 },
  title: { fontSize: 17, lineHeight: 22, fontWeight: t.weights.strong, color: t.colors.textPrimary },
  hint: { fontSize: 12.5, lineHeight: 17, color: t.colors.textMuted },
  row: { gap: 4, paddingTop: 6 },
  rowTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  name: { flex: 1, fontSize: 15, fontWeight: t.weights.strong, color: t.colors.textPrimary },
  tag: { fontSize: 12.5, color: t.colors.textSecondary },
  value: { fontSize: 14, lineHeight: 20, color: t.colors.textSecondary },
  track: { height: 6, borderRadius: 3, backgroundColor: t.colors.borderLight, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3, backgroundColor: t.colors.accent },
}));
