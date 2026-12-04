// Storico dei picchi della rete del team (4/12/2026): ogni 5 s, se la rete del team è accesa, si prende il carico
// (`netLoad` di `utils/sync/metrics.ts`) e lo si mette nel secchio dell'ora, con il lavoro passato in quei 5 s e i
// byte per tipo (dal 4/12 notte, per i grafici del traffico da 7 giorni a 1 anno); ogni minuto lo storico si salva sul
// telefono (31 giorni ora per ora, poi 3 anni giorno per giorno; pochi KB). Si salvano anche i minuti del traffico
// degli ultimi 2 giorni e gli ultimi 100 trasferimenti (`NetTraffic`), così i grafici di 1 ora e 24 ore e la scheda
// dei trasferimenti restano dopo un riavvio. Si misura solo mentre l'app è aperta o tenuta sveglia dal servizio
// «Raggiungibile».
import { useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { PeakHistory, detailOf, netLoad } from '../../../utils/sync/metrics';
import { syncHub } from './hub';

const KEY = '@syncro/rete-picchi';
const TRAFFIC_KEY = '@syncro/rete-traffico';
const STEP_MS = 5_000;
const SAVE_MS = 60_000;

export const peakHistory = new PeakHistory();
let loaded: Promise<void> | null = null;

/** Carica lo storico e il traffico salvati (una volta sola: `restore` somma, una seconda volta conterebbe doppio). */
export function loadPeakHistory(): Promise<void> {
  loaded ??= Promise.all([
    AsyncStorage.getItem(KEY).then((raw) => { if (raw) peakHistory.restore(JSON.parse(raw), Date.now()); }).catch(() => {}),
    AsyncStorage.getItem(TRAFFIC_KEY).then((raw) => { if (raw) syncHub.metrics.net.restore(JSON.parse(raw)); }).catch(() => {}),
  ]).then(() => {});
  return loaded;
}

/** Va messo una volta nell'albero dell'app: misura e salva finché l'app è viva. */
export function NetHistoryRecorder() {
  useEffect(() => {
    let dirty = false;
    // ultimo secondo del traffico già messo nello storico: ogni giro prende i secondi finiti dopo (vedi `completedSince`)
    let upTo = Math.floor(Date.now() / 1000) - 6;
    void loadPeakHistory();
    const probe = setInterval(() => {
      const net = syncHub.metrics.net;
      const bytes = net.completedSince(upTo);
      upTo = bytes.upTo;
      const v = syncHub.view?.();
      if (!v) return;
      const traffic = syncHub.metrics.recentTraffic(STEP_MS / 1000);
      // lavoro: modifiche, chat e foto (i controlli no)
      const work = Object.entries(traffic).reduce((a, [k, n]) => (k === 'control' ? a : a + (n ?? 0)), 0);
      peakHistory.add(Date.now(), netLoad(v), v.saturated, STEP_MS / 1000, detailOf(v, traffic), work, { bytes: bytes.bytes, peak: bytes.peak, k: bytes.k });
      dirty = true;
    }, STEP_MS);
    const save = () => {
      if (!dirty) return;
      dirty = false;
      void loadPeakHistory().then(() => AsyncStorage.multiSet([
        [KEY, JSON.stringify(peakHistory.toJSON())],
        [TRAFFIC_KEY, JSON.stringify(syncHub.metrics.net.toJSON())],
      ])).catch(() => {});
    };
    const saver = setInterval(save, SAVE_MS);
    return () => { clearInterval(probe); clearInterval(saver); save(); };
  }, []);
  return null;
}
