// Memoria dei modelli del modulo (`utils/formModelStore.ts`, 30/11): Layout Builder e Aggiungi li leggono da qui.
// Scegliere un modello salva subito il suo modulo come modulo di Aggiungi; i modelli di settore (Pellicce, Borse,
// Abbigliamento…) creano i campi che mancano e diventano un modello dell'utente, da cambiare nel Layout Builder.
import { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useLayout } from '../contexts/LayoutContext';
import { useCustomFields } from '../contexts/CustomFieldsContext';
import { DEFAULT_LAYOUT, type LayoutField } from '../constants/layout';
import { missingModelFields, modelLayout } from '../constants/formModels';
import { PREDEFINED_TEMPLATES } from '../lib/templates';
import { LATE_BASE_FIELD_IDS, matchTemplateFields, ONE_TIME_KEYS, withLateBaseFields } from '../utils/templateFields';
import {
  activeModel, addModel, chooseModel, EMPTY_MODEL_FIELDS, hideSector, initStore, MODEL_STORE_KEY, readModelStore, removeModel, renameModel, renameSector,
  withActiveFields, type ModelStore,
} from '../utils/formModelStore';
import type { CustomField } from '../types';

/** Modelli di settore da cui partire. */
export const SECTORS: { id: string; name: string; icon: string; description: string }[] = [
  { id: 'pellicce', name: 'Pellicce', icon: 'checkroom', description: 'Il modulo di sempre: tipo di pelle, prezzi, misure, note.' },
  { id: 'borse', name: 'Borse', icon: 'shopping-bag', description: 'Materiali, chiusure, tracolla, scomparti, colori.' },
  ...PREDEFINED_TEMPLATES.map((t) => ({ id: t.id, name: t.name, icon: t.icon, description: t.description })),
];

const LEGACY_MODEL_KEY = 'syncro_add_form_model';

// Un magazzino solo per tutta l'app: Layout Builder, la sua finestra dei modelli e Aggiungi vedono lo stesso modello
let shared: ModelStore | null = null;
const listeners = new Set<(s: ModelStore) => void>();
const publish = (s: ModelStore) => { shared = s; listeners.forEach((l) => l(s)); };

export function useFormModels() {
  const { layout, saveLayoutConfig } = useLayout();
  const { customFields, addField } = useCustomFields();
  const [store, setStore] = useState<ModelStore | null>(shared);
  useEffect(() => { listeners.add(setStore); return () => { listeners.delete(setStore); }; }, []);

  const persist = async (next: ModelStore) => {
    await AsyncStorage.setItem(MODEL_STORE_KEY, JSON.stringify(next));
    publish(next);
    return next;
  };

  const load = async (): Promise<ModelStore> => {
    let raw: unknown = null;
    try { raw = JSON.parse((await AsyncStorage.getItem(MODEL_STORE_KEY)) || 'null'); } catch { raw = null; }
    const found = readModelStore(raw);
    if (found) return found;
    // Primo avvio: il modulo salvato è «Pellicce»; Borse scelto in Aggiungi (27/11) diventa il modello attivo
    const legacy = await AsyncStorage.getItem(LEGACY_MODEL_KEY).catch(() => null);
    const borse = legacy === 'borse' ? modelLayout('borse', customFields) : null;
    const init = initStore(layout.fields, borse);
    if (borse) await saveLayoutConfig({ ...layout, fields: borse });
    await AsyncStorage.removeItem(LEGACY_MODEL_KEY).catch(() => undefined);
    return persist(init);
  };

  useEffect(() => { load().then(publish).catch(() => undefined); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  /** Rende attivo il modello e ne salva il modulo come modulo di Aggiungi. */
  const apply = async (next: ModelStore) => {
    // Le voci Base nate dopo (Magazzino, Scaffale) entrano anche nei modelli salvati prima, una volta: per questo
    // modello contano come già proposte solo quelle che ci sono (la chiave `shelf@2` è dello Scaffale)
    const modelFields = activeModel(next).fields;
    const offered = (layout.lateFields ?? []).filter((key) => !LATE_BASE_FIELD_IDS.includes(key) || ONE_TIME_KEYS.includes(key) || key === 'stock' || modelFields.some((f) => f.id === key.split('@')[0]));
    const fields = withLateBaseFields(modelFields, offered);
    await saveLayoutConfig({ ...layout, fields, lateFields: [...new Set([...offered, ...LATE_BASE_FIELD_IDS])] });
    return persist(next);
  };

  /** Campi di un modello di settore: crea quelli che mancano, poi il modulo. */
  const sectorFields = async (sectorId: string): Promise<LayoutField[]> => {
    if (sectorId === 'pellicce') return DEFAULT_LAYOUT.fields.map((f) => ({ ...f }));
    if (sectorId === 'borse') {
      const created: CustomField[] = [];
      for (const def of missingModelFields('borse', customFields)) created.push(await addField(def));
      return modelLayout('borse', [...customFields, ...created]) ?? [];
    }
    const template = PREDEFINED_TEMPLATES.find((t) => t.id === sectorId);
    if (!template) return [];
    const items: LayoutField[] = [];
    for (const { field, existingId } of matchTemplateFields(template.customFields, customFields)) {
      const id = existingId ?? (await addField(field)).id;
      const system = customFields.some((f) => f.id === id && f.isSystem);
      items.push({ id, type: system ? 'base' : 'custom', size: 'medium', visible: true });
    }
    const base = DEFAULT_LAYOUT.fields.filter((f) => ['images', 'sku', 'location', 'folder', 'purchasePrice', 'sellPrice'].includes(f.id) && !items.some((i) => i.id === f.id));
    return [...base.map((f) => ({ ...f })), { id: `section_${Date.now()}`, type: 'section', size: 'full', visible: true, label: template.name }, ...items];
  };

  return {
    store,
    active: store ? activeModel(store) : null,
    /** Sceglie un modello esistente. */
    choose: async (id: string) => apply(chooseModel(await load(), id, layout.fields)),
    /** Modello di settore: se c'è già uno nato da lì si sceglie quello, altrimenti se ne crea uno. */
    fromSector: async (sectorId: string) => {
      const s = await load();
      const existing = s.models.find((m) => m.from === sectorId);
      if (existing) return apply(chooseModel(s, existing.id, layout.fields));
      const sector = SECTORS.find((x) => x.id === sectorId);
      const fields = await sectorFields(sectorId);
      return apply(addModel(s, { name: s.sectorNames?.[sectorId] ?? sector?.name ?? 'Modello', icon: sector?.icon, from: sectorId, fields }, layout.fields));
    },
    /** Modello nuovo, vuoto o copia di quello attivo. */
    create: async (name: string, copy: boolean) => {
      const s = await load();
      return apply(addModel(s, { name, icon: 'dashboard-customize', fields: copy ? layout.fields : EMPTY_MODEL_FIELDS }, layout.fields));
    },
    rename: async (id: string, name: string) => persist(renameModel(await load(), id, name)),
    /** Elimina un modello; se era quello attivo, il modulo di Aggiungi diventa il primo degli altri. */
    remove: async (id: string) => {
      const s = await load();
      const next = removeModel(s, id);
      return next.active !== s.active ? apply(next) : persist(next);
    },
    renameSector: async (sectorId: string, name: string) => persist(renameSector(await load(), sectorId, name)),
    hideSector: async (sectorId: string) => persist(hideSector(await load(), sectorId)),
    /** Dopo «Salva» del Layout Builder: il modulo va nel modello attivo. */
    syncActive: async (fields: LayoutField[]) => persist(withActiveFields(await load(), fields)),
  };
}
