// Rete del team (NET1, mappa 5): un contesto rende condiviso il suo elenco con una riga:
//   useShared('locations', locations, setLocations, !loading, saveLocations)
// - ogni cambio dell'elenco va al punto d'incontro (`./hub.ts`), che lo manda ai colleghi;
// - le modifiche dei colleghi tornano con `setValue` (solo i campi arrivati) e, se il contesto salva a mano, con
//   `persist` appena l'elenco nuovo è a video.
import { useEffect, useRef } from 'react';
import { syncHub } from './hub';
import type { Patch } from '../../../utils/sync/replica';

export function useShared<T>(
  name: string,
  value: T,
  setValue: (fn: (cur: T) => T) => void,
  ready: boolean,
  persist?: (value: T) => void,
  after?: (patches: Patch[]) => void,
): void {
  const remote = useRef(false);
  const setRef = useRef(setValue);
  setRef.current = setValue;
  const persistRef = useRef(persist);
  persistRef.current = persist;
  const afterRef = useRef(after);
  afterRef.current = after;

  useEffect(() => syncHub.register(
    name,
    (fn) => { remote.current = true; setRef.current((cur) => fn(cur) as T); },
    (patches) => afterRef.current?.(patches),
  ), [name]);

  useEffect(() => {
    if (remote.current && ready) {
      remote.current = false;
      try { persistRef.current?.(value); } catch { /* il prossimo salvataggio lo rifà */ }
    }
    syncHub.update(name, value, ready);
  }, [name, value, ready]);
}
