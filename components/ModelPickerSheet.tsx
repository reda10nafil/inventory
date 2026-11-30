// Scelta dei modelli del modulo (30/11), la stessa nel Layout Builder e in Aggiungi: i modelli dell'utente (scegli,
// rinomina, elimina), «Nuovo modello» (vuoto o copia di quello attivo) e i modelli di settore da cui partire.
// Scegliere un modello lo rende il modulo di Aggiungi; i campi nuovi si aggiungono dal Layout Builder.
import React, { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, View } from 'react-native';
import { SECTORS, useFormModels } from '../hooks/useFormModels';
import { AppIcon } from './ui/AppIcon';
import { Sheet } from './ui/Sheet';
import { Text, TextInput } from './ui/Text';
import { makeStyles, useTheme } from '../contexts/ThemeContext';

interface Props {
  visible: boolean;
  onClose: () => void;
  /** Layout Builder: anche crea, rinomina, elimina */
  manage?: boolean;
  /** Bozza del Layout Builder non salvata: scegliere un altro modello la perde (lo si chiede) */
  dirty?: boolean;
  /** Dopo la scelta (il Layout Builder rimette la bozza al modulo salvato) */
  onApplied?: () => void;
  /** Aggiungi: «Cambia i modelli nel Layout Builder» */
  onManage?: () => void;
}

export function ModelPickerSheet({ visible, onClose, manage = false, dirty = false, onApplied, onManage }: Props) {
  const styles = useStyles();
  const t = useTheme();
  const models = useFormModels();
  const [busy, setBusy] = useState(false);
  const [naming, setNaming] = useState<{ id: string | null; name: string } | null>(null);

  const run = (job: () => Promise<unknown>) => {
    const go = async () => {
      setBusy(true);
      try { await job(); onApplied?.(); onClose(); } catch { Alert.alert('Modello', 'Non ci sono riuscito. Riprova.'); } finally { setBusy(false); }
    };
    if (!dirty) { go(); return; }
    Alert.alert('Cambiare modello?', 'Le modifiche al modulo non salvate si perdono.', [
      { text: 'Annulla', style: 'cancel' },
      { text: 'Cambia', style: 'destructive', onPress: go },
    ]);
  };

  const store = models.store;
  return (
    <Sheet visible={visible} onClose={() => { setNaming(null); onClose(); }} title="Modelli del modulo">
      {!store || busy ? <ActivityIndicator style={{ marginVertical: 24 }} color={t.colors.accentInk} /> : (
        <>
          <Text style={styles.note}>Un modello è un modulo intero: campi, ordine, sezioni e grandezze. Quello scelto è il modulo di Aggiungi; «Salva» nel Layout Builder lo cambia.</Text>
          <Text style={styles.group}>I tuoi modelli</Text>
          {store.models.map((m) => {
            const on = m.id === store.active;
            return (
              <View key={m.id} style={styles.row}>
                <Pressable style={styles.rowMain} onPress={() => (on ? onClose() : run(() => models.choose(m.id)))} accessibilityRole="button" accessibilityState={{ selected: on }}>
                  <AppIcon name={m.icon || 'dashboard-customize'} size={22} color={t.colors.accentInk} />
                  <Text style={[styles.rowText, on && styles.rowTextOn]} numberOfLines={1}>{m.name}</Text>
                  {on && <AppIcon name="check-circle" size={22} color={t.colors.accentInk} />}
                </Pressable>
                {manage && (
                  <Pressable style={styles.icon} onPress={() => setNaming({ id: m.id, name: m.name })} accessibilityRole="button" accessibilityLabel={`Rinomina ${m.name}`}>
                    <AppIcon name="edit" size={20} color={t.colors.textSecondary} />
                  </Pressable>
                )}
                {manage && !on && (
                  <Pressable
                    style={styles.icon}
                    onPress={() => Alert.alert(`Eliminare «${m.name}»?`, 'Si toglie solo il modello: i campi e i prodotti restano.', [
                      { text: 'Annulla', style: 'cancel' },
                      { text: 'Elimina', style: 'destructive', onPress: () => { models.remove(m.id); } },
                    ])}
                    accessibilityRole="button"
                    accessibilityLabel={`Elimina ${m.name}`}
                  >
                    <AppIcon name="delete-outline" size={20} color={t.colors.error} />
                  </Pressable>
                )}
              </View>
            );
          })}

          {manage && (naming ? (
            <View style={styles.naming}>
              <TextInput
                style={styles.input}
                value={naming.name}
                onChangeText={(name) => setNaming({ ...naming, name })}
                placeholder="Nome del modello, es. Scarpe"
                placeholderTextColor={t.colors.placeholder}
                autoFocus
                accessibilityLabel="Nome del modello"
              />
              <View style={styles.namingButtons}>
                <Pressable style={styles.button} onPress={() => setNaming(null)} accessibilityRole="button"><Text style={styles.buttonText}>Annulla</Text></Pressable>
                {naming.id ? (
                  <Pressable style={[styles.button, styles.buttonOn]} onPress={() => { models.rename(naming.id!, naming.name); setNaming(null); }} accessibilityRole="button"><Text style={styles.buttonTextOn}>Rinomina</Text></Pressable>
                ) : (
                  <>
                    <Pressable style={styles.button} onPress={() => { const n = naming.name; setNaming(null); run(() => models.create(n, false)); }} accessibilityRole="button"><Text style={styles.buttonText}>Vuoto</Text></Pressable>
                    <Pressable style={[styles.button, styles.buttonOn]} onPress={() => { const n = naming.name; setNaming(null); run(() => models.create(n, true)); }} accessibilityRole="button"><Text style={styles.buttonTextOn}>Copia di questo</Text></Pressable>
                  </>
                )}
              </View>
            </View>
          ) : (
            <Pressable style={styles.row} onPress={() => setNaming({ id: null, name: '' })} accessibilityRole="button">
              <View style={styles.rowMain}>
                <AppIcon name="add-circle-outline" size={22} color={t.colors.accentInk} />
                <Text style={[styles.rowText, { color: t.colors.accentInk }]}>Nuovo modello</Text>
              </View>
            </Pressable>
          ))}

          <Text style={styles.group}>Parti da un modello di settore</Text>
          {SECTORS.map((s) => {
            const made = store.models.find((m) => m.from === s.id);
            return (
              <Pressable key={s.id} style={styles.row} onPress={() => run(() => models.fromSector(s.id))} accessibilityRole="button">
                <View style={styles.rowMain}>
                  <AppIcon name={s.icon} size={22} color={t.colors.textSecondary} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowText} numberOfLines={1}>{s.name}</Text>
                    <Text style={styles.sub} numberOfLines={1}>{made ? `Già tra i tuoi: «${made.name}»` : s.description}</Text>
                  </View>
                </View>
              </Pressable>
            );
          })}
          {onManage && (
            <Pressable style={[styles.row, { marginTop: 8 }]} onPress={() => { onClose(); onManage(); }} accessibilityRole="button">
              <View style={styles.rowMain}>
                <AppIcon name="dashboard-customize" size={22} color={t.colors.accentInk} />
                <Text style={[styles.rowText, { color: t.colors.accentInk }]}>Crea o cambia i modelli nel Layout Builder</Text>
              </View>
            </Pressable>
          )}
        </>
      )}
    </Sheet>
  );
}

const useStyles = makeStyles((t) => ({
  note: { fontSize: 13, lineHeight: 18, color: t.colors.textSecondary, marginBottom: 4 },
  group: { ...t.typography.sectionHeader, marginTop: 16, marginBottom: 4 },
  row: { minHeight: 52, flexDirection: 'row', alignItems: 'center', borderBottomWidth: 1, borderBottomColor: t.colors.border },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  rowText: { flex: 1, fontSize: 15, color: t.colors.textPrimary },
  rowTextOn: { fontWeight: '700', color: t.colors.accentInk },
  sub: { fontSize: 12, color: t.colors.textSecondary },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  naming: { paddingVertical: 10, gap: 10 },
  input: { borderWidth: 1, borderColor: t.colors.border, borderRadius: 12, paddingHorizontal: 12, height: 48, fontSize: 15, color: t.colors.textPrimary },
  namingButtons: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  button: { paddingHorizontal: 14, height: 40, borderRadius: 20, borderWidth: 1, borderColor: t.colors.border, justifyContent: 'center' },
  buttonOn: { backgroundColor: t.colors.accent, borderColor: t.colors.accent },
  buttonText: { fontSize: 14, fontWeight: '600', color: t.colors.textPrimary },
  buttonTextOn: { fontSize: 14, fontWeight: '700', color: t.colors.onButton },
}));
