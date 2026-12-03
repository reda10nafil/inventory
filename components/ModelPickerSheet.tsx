// Scelta dei modelli del modulo (30/11, rivista il 31/11), la stessa nel Layout Builder e in Aggiungi. Un elenco solo:
// i modelli dell'utente e, sotto, i modelli di settore non ancora usati. Ogni riga si sceglie, si rinomina e si
// elimina (un modello di settore eliminato sparisce dall'elenco). «Nuovo modello»: vuoto (solo Posizione) o copia.
import React, { useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { SECTORS, useFormModels } from '../hooks/useFormModels';
import { AppIcon } from './ui/AppIcon';
import { Sheet } from './ui/Sheet';
import { Text, TextInput } from './ui/Text';
import { makeStyles, useTheme } from '../contexts/ThemeContext';

import { confirm, toast } from '../utils/feedback';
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

type Naming = { kind: 'model' | 'sector' | 'new'; id: string | null; name: string };

export function ModelPickerSheet({ visible, onClose, manage = false, dirty = false, onApplied, onManage }: Props) {
  const styles = useStyles();
  const t = useTheme();
  const models = useFormModels();
  const [busy, setBusy] = useState(false);
  const [naming, setNaming] = useState<Naming | null>(null);

  const run = (job: () => Promise<unknown>, close = true) => {
    const go = async () => {
      setBusy(true);
      try { await job(); onApplied?.(); if (close) onClose(); } catch { toast.info('Modello', 'Non ci sono riuscito. Riprova.'); } finally { setBusy(false); }
    };
    if (!dirty) { go(); return; }
    void confirm({
      title: 'Cambiare modello?',
      message: 'Le modifiche al modulo non salvate si perdono.',
      confirmLabel: 'Cambia',
      destructive: true,
      onConfirm: go,
    });
  };

  const store = models.store;
  const sectors = store ? SECTORS.filter((s) => !store.models.some((m) => m.from === s.id) && !(store.hiddenSectors ?? []).includes(s.id)) : [];

  const askDelete = (name: string, onYes: () => void, active: boolean) => void confirm({
    title: `Eliminare «${name}»?`,
    message: active ? 'È il modello in uso: Aggiungi passa al primo degli altri. I campi e i prodotti restano.' : 'Si toglie solo il modello: i campi e i prodotti restano.',
    confirmLabel: 'Elimina',
    destructive: true,
    onConfirm: onYes,
  });

  const tools = (onRename: () => void, onDelete: (() => void) | null, label: string) => manage && (
    <>
      <Pressable style={styles.icon} onPress={onRename} accessibilityRole="button" accessibilityLabel={`Rinomina ${label}`}>
        <AppIcon name="edit" size={20} color={t.colors.textSecondary} />
      </Pressable>
      {onDelete ? (
        <Pressable style={styles.icon} onPress={onDelete} accessibilityRole="button" accessibilityLabel={`Elimina ${label}`}>
          <AppIcon name="delete-outline" size={20} color={t.colors.error} />
        </Pressable>
      ) : null}
    </>
  );

  const confirmName = () => {
    if (!naming) return;
    const n = naming;
    setNaming(null);
    if (n.kind === 'model' && n.id) models.rename(n.id, n.name);
    if (n.kind === 'sector' && n.id) models.renameSector(n.id, n.name);
  };

  return (
    <Sheet visible={visible} onClose={() => { setNaming(null); onClose(); }} title="Modelli del modulo">
      {!store || busy ? <ActivityIndicator style={{ marginVertical: 24 }} color={t.colors.accentInk} /> : (
        <>
          <Text style={styles.note}>Un modello è un modulo intero: campi, ordine, sezioni e grandezze. Quello scelto è il modulo di Aggiungi; «Salva» nel Layout Builder lo cambia.</Text>

          {manage && (naming?.kind === 'new' ? (
            <View style={styles.naming}>
              <TextInput style={styles.input} value={naming.name} onChangeText={(name) => setNaming({ ...naming, name })} placeholder="Nome del modello, es. Scarpe" placeholderTextColor={t.colors.placeholder} autoFocus accessibilityLabel="Nome del modello" />
              <Text style={styles.sub}>«Vuoto» parte senza campi (resta solo Posizione, che serve per salvare): li aggiungi tu con «+ Campo».</Text>
              <View style={styles.namingButtons}>
                <Pressable style={styles.button} onPress={() => setNaming(null)} accessibilityRole="button"><Text style={styles.buttonText}>Annulla</Text></Pressable>
                <Pressable style={styles.button} onPress={() => { const n = naming.name; setNaming(null); run(() => models.create(n, true)); }} accessibilityRole="button"><Text style={styles.buttonText}>Copia di questo</Text></Pressable>
                <Pressable style={[styles.button, styles.buttonOn]} onPress={() => { const n = naming.name; setNaming(null); run(() => models.create(n, false)); }} accessibilityRole="button"><Text style={styles.buttonTextOn}>Vuoto</Text></Pressable>
              </View>
            </View>
          ) : (
            <Pressable style={styles.row} onPress={() => setNaming({ kind: 'new', id: null, name: '' })} accessibilityRole="button">
              <View style={styles.rowMain}>
                <AppIcon name="add-circle-outline" size={22} color={t.colors.accentInk} />
                <Text style={[styles.rowText, { color: t.colors.accentInk }]}>Nuovo modello</Text>
              </View>
            </Pressable>
          ))}

          {naming && naming.kind !== 'new' && (
            <View style={styles.naming}>
              <TextInput style={styles.input} value={naming.name} onChangeText={(name) => setNaming({ ...naming, name })} autoFocus selectTextOnFocus accessibilityLabel="Nome del modello" />
              <View style={styles.namingButtons}>
                <Pressable style={styles.button} onPress={() => setNaming(null)} accessibilityRole="button"><Text style={styles.buttonText}>Annulla</Text></Pressable>
                <Pressable style={[styles.button, styles.buttonOn]} onPress={confirmName} accessibilityRole="button"><Text style={styles.buttonTextOn}>Rinomina</Text></Pressable>
              </View>
            </View>
          )}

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
                {tools(
                  () => setNaming({ kind: 'model', id: m.id, name: m.name }),
                  store.models.length > 1 ? () => askDelete(m.name, () => run(() => models.remove(m.id), false), on) : null,
                  m.name,
                )}
              </View>
            );
          })}

          {sectors.length > 0 && <Text style={styles.group}>Modelli di settore pronti</Text>}
          {sectors.map((s) => {
            const name = store.sectorNames?.[s.id] ?? s.name;
            return (
              <View key={s.id} style={styles.row}>
                <Pressable style={styles.rowMain} onPress={() => run(() => models.fromSector(s.id))} accessibilityRole="button">
                  <AppIcon name={s.icon} size={22} color={t.colors.textSecondary} />
                  <View style={{ flex: 1 }}>
                    <Text style={styles.rowText} numberOfLines={1}>{name}</Text>
                    <Text style={styles.sub} numberOfLines={1}>{s.description}</Text>
                  </View>
                </Pressable>
                {tools(
                  () => setNaming({ kind: 'sector', id: s.id, name }),
                  () => askDelete(name, () => { models.hideSector(s.id); }, false),
                  name,
                )}
              </View>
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
