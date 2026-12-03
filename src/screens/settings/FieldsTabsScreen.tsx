// Impostazioni › Campi con due schede, «Campi | Modulo» (MOD1, ticket 24; la voce «Configura Layout Aggiungi» non c'è
// più: l'indirizzo `settings/layout-builder` apre la scheda Modulo). La scheda Campi è `FieldsScreen` com'era; la scheda
// Modulo (`ModuleTab`) lavora su una bozza tenuta qui, così passare da una scheda all'altra non la perde.
// - Il modulo salvato cambia solo con «Salva» (`saveLayoutConfig`); «Annulla» torna al salvato.
// - Un campo creato nella scheda Campi o un modello applicato vanno in fondo al modulo **salvato** (`appendToLayout`,
//   CAM-L2); qui arrivano anche in fondo alla bozza, senza salvarla.
// - Uscendo con modifiche non salvate (freccia, tasto di sistema, tasto del browser) c'è la domanda, come nella Conta.
import React, { useEffect, useRef, useState } from 'react';
import { Platform, View } from 'react-native';
import { useNavigation, usePreventRemove, useRoute } from '@react-navigation/native';
import { useFormModels } from '../../../hooks/useFormModels';
import { TWINS_DECIDED, useLayout, type LayoutConfig } from '../../../contexts/LayoutContext';
import { sameLayout } from '../../../utils/layoutOrder';
import { Segmented } from '../../../components/ui/Segmented';
import { makeStyles } from '../../../contexts/ThemeContext';
import CustomFieldsScreen from './FieldsScreen';
import { ModuleTab } from './ModuleTab';

import { confirm, toast } from '../../../utils/feedback';
type Tab = 'fields' | 'module';
const TABS: { id: Tab; label: string }[] = [{ id: 'fields', label: 'Campi' }, { id: 'module', label: 'Layout Builder' }];

export default function FieldsTabsScreen() {
  const styles = useStyles();
  const route = useRoute();
  const navigation = useNavigation();
  const { layout, loading, saveLayoutConfig } = useLayout();
  const formModels = useFormModels();
  const [tab, setTab] = useState<Tab>(route.name === 'SettingsLayoutBuilder' ? 'module' : 'fields');
  const [draft, setDraft] = useState<LayoutConfig | null>(null);
  // «Crea un campo nuovo» del Layout Builder: apre l'editor dei campi; finito, si torna al Layout Builder
  const [createKey, setCreateKey] = useState(0);
  const current = draft ?? layout;
  const dirty = draft !== null && !sameLayout(draft, layout);

  // Voci nuove del modulo salvato (campo creato, modello applicato): anche in fondo alla bozza aperta
  const savedIds = useRef(new Set(layout.fields.map((f) => f.id)));
  useEffect(() => {
    const fresh = layout.fields.filter((f) => !savedIds.current.has(f.id));
    savedIds.current = new Set(layout.fields.map((f) => f.id));
    if (!fresh.length) return;
    setDraft((d) => (d ? { ...d, fields: [...d.fields, ...fresh.filter((f) => !d.fields.some((x) => x.id === f.id))] } : d));
  }, [layout]);

  usePreventRemove(dirty, ({ data }) => {
    // Sul web il tasto del browser ha già spostato l'indirizzo (azione RESET della storia): restando, lo si rimette avanti
    const stay = () => { if (Platform.OS === 'web' && data.action.type === 'RESET') window.history.forward(); };
    void confirm({
      title: 'Uscire senza salvare il modulo?',
      message: 'Le modifiche al modulo non salvate si perdono.',
      confirmLabel: 'Esci senza salvare',
      cancelLabel: 'Resta',
      destructive: true,
    }).then((ok) => (ok ? navigation.dispatch(data.action) : stay()));
  });

  const save = async () => {
    if (!draft) return;
    try {
      // 3/12: dal costruttore la scelta è dell'utente, anche se rimostra l'«Altezza» Base (`hideBaseTwins`)
      await saveLayoutConfig({ ...draft, lateFields: [...new Set([...(draft.lateFields ?? []), TWINS_DECIDED])] });
      await formModels.syncActive(draft.fields).catch(() => undefined);
      setDraft(null);
      toast.success('Salvato', 'Il modulo vale ora per Aggiungi, Modifica e Scheda.');
    } catch {
      toast.error('Impossibile salvare il modulo');
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.tabs}>
        <Segmented items={TABS} value={tab} onChange={setTab} label="Campi o Modulo" />
      </View>
      <View style={styles.body}>
        {tab === 'fields' ? (
          <CustomFieldsScreen openNewKey={createKey} onBuilderDone={() => setTab('module')} />
        ) : loading ? null : (
          <ModuleTab
            fields={current.fields}
            onChange={(fields) => setDraft({ ...current, fields })}
            dirty={dirty}
            onSave={save}
            onCancel={() => setDraft(null)}
            onCreateField={() => { setTab('fields'); setCreateKey((k) => k + 1); }}
          />
        )}
      </View>
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  container: { flex: 1, backgroundColor: t.colors.background },
  tabs: { paddingHorizontal: t.spacing.screenPadding, paddingTop: 12, paddingBottom: 4 },
  body: { flex: 1 },
}));
