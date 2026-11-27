// Modelli di settore dello spazio (MCAT, MSET; ticket 25, 31): un solo elenco, i 15 pronti (`SECTOR_TEMPLATES`) più quelli
// dell'utente, con le copie dei pronti cambiati e i pronti nascosti (`utils/userTemplates.ts`). Chiave per spazio
// `furinventory_user_templates:{org}`; la chiave vecchia senza spazio si legge solo se quella nuova manca e non si cancella.
// Più `applyFields`: i campi di un modello nel registro (quelli che mancano si creano), **senza** toccare il modulo:
// chi chiama decide dove vanno (un modulo di categoria, il modulo di un prodotto). CAM-L10: con lo stesso nome e un
// tipo diverso si chiede se usare il campo che c'è o crearne uno nuovo con un altro nome; il campo vecchio non cambia.
import { useCallback, useEffect, useState } from 'react';
import { Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from '../contexts/AuthContext';
import { useCustomFields } from '../contexts/CustomFieldsContext';
import { SECTOR_TEMPLATES, USER_TEMPLATES_KEY } from '../constants/sectorTemplates';
import { EMPTY_STORE, freeFieldName, listTemplates, readStore, typeConflicts, type SectorTemplate, type TemplateField, type TemplateStore } from '../utils/userTemplates';
import { matchTemplateFields } from '../utils/templateFields';

export type TemplateItem = { id: string; type: 'base' | 'custom'; required?: boolean };

export function useTemplates() {
  const { organizationId } = useAuth();
  const { customFields, addField } = useCustomFields();
  const [store, setStore] = useState<TemplateStore>(EMPTY_STORE);
  const [loaded, setLoaded] = useState(false);
  const key = organizationId ? `${USER_TEMPLATES_KEY}:${organizationId}` : null;

  useEffect(() => {
    let alive = true;
    (async () => {
      if (!key) return;
      try {
        const [scoped, legacy] = await Promise.all([AsyncStorage.getItem(key), AsyncStorage.getItem(USER_TEMPLATES_KEY)]);
        if (alive) setStore(readStore(scoped ? JSON.parse(scoped) : null, legacy ? JSON.parse(legacy) : null));
      } catch (e) {
        console.warn('Modelli non letti', e);
      } finally {
        if (alive) setLoaded(true);
      }
    })();
    return () => { alive = false; };
  }, [key]);

  const save = useCallback(async (next: TemplateStore) => {
    setStore(next);
    if (key) await AsyncStorage.setItem(key, JSON.stringify(next));
  }, [key]);

  /** Chiede, per ogni campo del modello con un nome già usato da un campo di tipo diverso, che cosa fare (CAM-L10). */
  const askConflict = (c: { name: string; want: string; have: string }) => new Promise<'use' | 'new' | null>((resolve) => {
    Alert.alert(
      `«${c.name}» c'è già`,
      `Nel registro «${c.name}» è di un altro tipo. Il campo che c'è non cambia.`,
      [
        { text: 'Annulla', style: 'cancel', onPress: () => resolve(null) },
        { text: 'Usa il campo che c\'è', onPress: () => resolve('use') },
        { text: 'Crea un campo nuovo con un altro nome', onPress: () => resolve('new') },
      ],
    );
  });

  /**
   * Mette nel registro i campi del modello che mancano e dà le voci del modulo nell'ordine del modello (Base per i campi
   * di sistema), con l'obbligatorio del modello. `null` se l'utente annulla.
   */
  const applyFields = useCallback(async (fields: readonly TemplateField[]): Promise<TemplateItem[] | null> => {
    let list = [...fields];
    const conflicts = typeConflicts(list, customFields);
    for (const c of conflicts) {
      const answer = await askConflict(c);
      if (!answer) return null;
      if (answer === 'new') list = list.map((f) => (f.name === c.name ? { ...f, name: freeFieldName([...customFields, ...list], c.name) } : f));
    }
    const items: TemplateItem[] = [];
    for (const { field, existingId } of matchTemplateFields(list, customFields)) {
      const required = field.required ? true : undefined;
      if (existingId) {
        const sys = customFields.find((f) => f.id === existingId)?.isSystem;
        items.push({ id: existingId, type: sys ? 'base' : 'custom', ...(required && { required }) });
      } else {
        // L'obbligatorio del modello vale nel modulo dove si applica, non per tutto lo spazio (CAM-L9)
        const created = await addField({ ...field, required: false });
        items.push({ id: created.id, type: 'custom', ...(required && { required }) });
      }
    }
    return items;
  }, [customFields, addField]);

  return {
    loaded,
    store,
    save,
    templates: listTemplates(SECTOR_TEMPLATES, store),
    allTemplates: listTemplates(SECTOR_TEMPLATES, store, true),
    builtIns: SECTOR_TEMPLATES as readonly SectorTemplate[],
    applyFields,
  };
}
