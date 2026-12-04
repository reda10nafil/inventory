// Storico dei picchi della rete del team (4/12/2026): ogni 5 s, se la rete del team è accesa, si prende il carico
// (`netLoad` di `utils/sync/metrics.ts`) e lo si mette nel secchio dell'ora, con il lavoro passato in quei 5 s; ogni
// minuto lo storico si salva sul telefono (31 giorni ora per ora, poi 3 anni giorno per giorno; pochi KB). La
// schermata «Rete del team» ne mostra i picchi del giorno, della settimana, del mese e dell'anno con l'ora. Si misura solo mentre l'app è aperta o tenuta sveglia dal servizio «Raggiungibile».
import { useEffect } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { PeakHistory, detailOf, netLoad } from '../../../utils/sync/metrics';
import { syncHub } from './hub';

const KEY = '@syncro/rete-picchi';
const STEP_MS = 5_000;
const SAVE_MS = 60_000;

export const peakHistory = new PeakHistory();
let loaded: Promise<void> | null = null;

/** Carica lo storico salvato (una volta sola). */
export function loadPeakHistory(): Promise<void> {
  loaded ??= AsyncStorage.getItem(KEY)
    .then((raw) => { if (raw) peakHistory.restore(JSON.parse(raw), Date.now()); })
    .catch(() => {});
  return loaded;
}

/** Va messo una volta nell'albero dell'app: misura e salva finché l'app è viva. */
export function NetHistoryRecorder() {
  useEffect(() => {
    let dirty = false;
    void loadPeakHistory();
    const probe = setInterval(() => {
      const v = syncHub.view?.();
      if (!v) return;
      const traffic = syncHub.metrics.recentTraffic(STEP_MS / 1000);
      // lavoro: modifiche, chat e foto (i controlli no)
      const work = Object.entries(traffic).reduce((a, [k, n]) => (k === 'control' ? a : a + (n ?? 0)), 0);
      peakHistory.add(Date.now(), netLoad(v), v.saturated, STEP_MS / 1000, detailOf(v, traffic), work);
      dirty = true;
    }, STEP_MS);
    const save = () => {
      if (!dirty) return;
      dirty = false;
      void loadPeakHistory().then(() => AsyncStorage.setItem(KEY, JSON.stringify(peakHistory.toJSON()))).catch(() => {});
    };
    const saver = setInterval(save, SAVE_MS);
    return () => { clearInterval(probe); clearInterval(saver); save(); };
  }, []);
  return null;
}
