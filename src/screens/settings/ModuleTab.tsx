// Scheda «Modulo» di Impostazioni › Campi (MOD1, ticket 24; era «Configura Layout Aggiungi», LayoutBuilderScreen).
// Lavora sulla **bozza** che le passa `FieldsTabsScreen`: il modulo salvato cambia solo con «Salva» (P12, CAM-L1),
// «Annulla» torna al salvato, uscendo con modifiche c'è la domanda (la fa la schermata). Regole (CAM-L3…L8): Posizione
// sempre visibile; 31/11: «Togli dal modulo» (anche più voci con «Seleziona») al posto di «Nascondi»; la sezione nuova
// in fondo o sotto la voce scelta; «Sposta» in cima, in fondo, sotto una sezione; la dimensione solo dove Aggiungi la
// rispetta; «Ripristina il modulo predefinito». Anteprima con lo stesso disegnatore di Aggiungi, sulla bozza.
// MCAT mette qui in cima il selettore della categoria («Modulo per: …»).
import React, { useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Alert, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { GestureHandlerRootView, ScrollView as GestureScrollView } from 'react-native-gesture-handler';
import { useCustomFields } from '../../../contexts/CustomFieldsContext';
import { useFurTypes } from '../../../contexts/FurTypesContext';
import { useInventory } from '../../../contexts/InventoryContext';
import { useLocations } from '../../../contexts/LocationsContext';
import { DEFAULT_LAYOUT, sectionLabel, type FieldSize, type LayoutField } from '../../../constants/layout';
import { useFormModels } from '../../../hooks/useFormModels';
import { ModelPickerSheet } from '../../../components/ModelPickerSheet';
import {
  addItem, addSection, canHide, moveBelowSection, moveItem, removeItems, moveStep, moveTo, rowsOf, patchItem, removeSection, sectionsOf, setHidden, setSize, sizeRule,
} from '../../../utils/layoutOrder';
import { LayoutCanvas } from '../../../components/LayoutCanvas';
import { BASE_LOOK_FIELDS, baseLook, choiceLook, inputMode, isChoiceField } from '../../../utils/fieldValues';
import { ProductFormRows, type BaseFormData, type FormFieldContext } from '../../../components/ProductFormField';
import { AppIcon } from '../../../components/ui/AppIcon';
import { BarButton, BottomBar } from '../../../components/ui/BottomBar';
import { GradientFill } from '../../../components/ui/GradientFill';
import { Segmented } from '../../../components/ui/Segmented';
import { Sheet } from '../../../components/ui/Sheet';
import { cardSurface, tileSurface } from '../../../components/ui/surfaces';
import { Text, TextInput } from '../../../components/ui/Text';
import { makeStyles, useTheme } from '../../../contexts/ThemeContext';

const SIZES: { id: FieldSize; label: string }[] = [
  { id: 'small', label: '1/3' },
  { id: 'medium', label: '1/2' },
  { id: 'large', label: '2/3' },
  { id: 'full', label: 'Intera' },
];
const SIZE_TEXT: Record<FieldSize, string> = { small: 'Un terzo di riga', medium: 'Metà riga', large: 'Due terzi di riga', full: 'Riga intera' };

// Icone proposte per una voce (l'icona del modulo vale in Aggiungi, Modifica e Scheda: CAM-L7)
const ICONS = [
  'qr-code-2', 'inventory-2', 'category', 'sell', 'local-offer', 'shopping-bag', 'warehouse', 'straighten', 'height',
  'scale', 'monitor-weight', 'euro', 'paid', 'receipt-long', 'place', 'location-on', 'folder', 'notes', 'description',
  'text-fields', 'edit-note', 'image', 'photo-library', 'local-shipping', 'event', 'schedule', 'check-circle', 'verified',
  'star', 'label', 'tag', 'person', 'badge', 'palette', 'brush', 'diamond', 'eco', 'ac-unit', 'tune', 'info',
];

const EMPTY_FORM: BaseFormData = {
  sku: '', furType: '', location: '', purchasePrice: '', sellPrice: '', length: '', width: '', weight: '', height: '',
  technicalNotes: '', libraryId: '',
};

interface Props {
  fields: LayoutField[];
  onChange: (fields: LayoutField[]) => void;
  dirty: boolean;
  onSave: () => void;
  onCancel: () => void;
  /** «Crea un campo nuovo»: apre l'editor dei campi e poi torna qui (il campo nuovo è già in fondo al modulo) */
  onCreateField?: () => void;
}

export function ModuleTab({ fields, onChange, dirty, onSave, onCancel, onCreateField }: Props) {
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const t = useTheme();
  const { customFields } = useCustomFields();
  const formModels = useFormModels();
  const [open, setOpen] = useState<string | null>(null);
  const [moving, setMoving] = useState<LayoutField | null>(null);
  const [adding, setAdding] = useState(false);
  const [templates, setTemplates] = useState(false);
  const [preview, setPreview] = useState(false);
  // Voce scelta nella griglia (27/11): si sposta con le frecce e si allarga con 1/3, 1/2, Intera
  const [picked, setPicked] = useState<string | null>(null);
  // Selezione multipla (31/11): «Seleziona», tocchi le voci, «Togli dal modulo»
  const [marked, setMarked] = useState<Set<string> | null>(null);

  const fieldOf = (id: string) => customFields.find((cf) => cf.id === id);
  // Voci Base che non sono nel registro dei campi (31/11: il Magazzino era fuori dal modulo)
  const EXTRA: Record<string, { name: string; icon: string }> = {
    stock: { name: 'Magazzino (quantità e unità)', icon: 'inventory' },
    shelf: { name: 'Scaffale', icon: 'shelves' },
  };
  const labelOf = (item: LayoutField) => (item.type === 'section' ? sectionLabel(item.label) || 'Sezione' : item.label || fieldOf(item.id)?.name || EXTRA[item.id]?.name || item.id);
  const iconOf = (item: LayoutField) => item.icon || fieldOf(item.id)?.icon || EXTRA[item.id]?.icon || 'tune';
  const sections = sectionsOf(fields);
  // Campi del registro che il modulo non mostra (assenti o nascosti): «+ Campo» li rimette
  const addable = [
    ...customFields.filter((cf) => !cf.deletedAt && !fields.some((f) => f.id === cf.id && f.visible)),
    ...Object.entries(EXTRA).filter(([id]) => !fields.some((f) => f.id === id && f.visible)).map(([id, x]) => ({ id, name: x.name, icon: x.icon, isSystem: true })),
  ];

  const move = (fn: (fs: LayoutField[]) => LayoutField[]) => { onChange(fn(fields)); setMoving(null); };
  /** Larghezza vera in Aggiungi: la grandezza scelta solo dove Aggiungi la rispetta, altrimenti la riga intera. */
  const widthOf = (item: LayoutField): FieldSize => (item.type !== 'section' && sizeRule(item, fieldOf(item.id)) === 'respected' ? item.size : 'full');
  const rows = rowsOf(fields, widthOf);
  const hiddenItems = fields.filter((f) => !f.visible && f.type !== 'section');
  const pickedItem = fields.find((f) => f.id === picked && f.visible) ?? null;

  const [scrollOn, setScrollOn] = useState(true);
  const scrollRef = useRef<ScrollView>(null);
  const scrollY = useRef(0);
  const [iconsFor, setIconsFor] = useState<LayoutField | null>(null);

  /** Che controllo ha il campo, scritto nella casella finta della tela (riferimento visivo). */
  const hintOf = (item: LayoutField): string | undefined => {
    const f = fieldOf(item.id);
    if (item.id === 'images') return 'foto';
    if (item.id === 'folder') return '‹ scorri ›';
    if (item.id === 'stock') return 'quantità · unità';
    if (item.id === 'shelf') return '‹ scorri ›';
    if (!f) return undefined;
    if (isChoiceField(f) || BASE_LOOK_FIELDS.includes(f.id)) {
      const look = f.isSystem ? baseLook(f) : choiceLook(f);
      return ({ chips: '‹ scorri ›', wrap: 'pulsanti', tiles: 'pulsanti', list: 'elenco ↕', dropdown: 'tendina ▾', sheet: 'scheda ▴', wheel: 'rotella ⟳' } as Record<string, string>)[look];
    }
    const mode = inputMode(f);
    if (mode === 'wheel') return 'rotella ⟳';
    if (mode === 'stepper') return '−  +';
    if (mode === 'code') return f.code?.kind === 'barcode' ? 'codice a barre' : 'QR';
    if (f.type === 'date') return 'gg/mm/aaaa';
    if (f.type === 'boolean') return 'Sì · No';
    if (f.type === 'document') return 'documento';
    if (f.type === 'images') return 'foto';
    if (f.type === 'currency') return '€';
    return f.unit ? `… ${f.unit}` : 'scrivi…';
  };

  /** Sezione nuova subito (30/11): sopra il campo scelto, altrimenti in fondo; si sceglie per darle il nome. */
  const newSection = (aboveId?: string | null) => {
    const id = `section_${Date.now()}`;
    let next = addSection(fields, 'Nuova sezione', id);
    if (aboveId && aboveId !== id) next = moveItem(next, id, aboveId, 'before');
    onChange(next);
    setPicked(id);
  };

  /** Barra della voce scelta, fissa sopra Salva: grandezza e azioni senza scendere in fondo alla pagina. */
  const renderBar = (item: LayoutField) => {
    const label = labelOf(item);
    const rule = sizeRule(item, fieldOf(item.id));
    return (
      <View style={styles.bar}>
        <View style={styles.panelHead}>
          {item.type === 'section' ? (
            <TextInput
              style={[styles.sectionInput, { flex: 1 }]}
              value={sectionLabel(item.label)}
              onChangeText={(text) => onChange(patchItem(fields, item.id, { label: text }))}
              placeholder="Nome della sezione"
              placeholderTextColor={t.colors.placeholder}
              accessibilityLabel="Nome della sezione"
              autoFocus={item.label === 'Nuova sezione'}
              selectTextOnFocus
            />
          ) : (
            <Text style={styles.panelTitle} numberOfLines={1}>{label}</Text>
          )}
          <Pressable style={styles.rowButton} onPress={() => setPicked(null)} accessibilityRole="button" accessibilityLabel="Chiudi">
            <AppIcon name="close" size={20} color={t.colors.textSecondary} />
          </Pressable>
        </View>
        {item.type !== 'section' && (rule === 'respected' ? (
          <Segmented items={SIZES} value={item.size} onChange={(size) => onChange(setSize(fields, item.id, size))} label={`Grandezza di ${label}`} small />
        ) : (
          <Text style={styles.detailNote}>{item.id === 'stock' ? 'Il Magazzino ha più caselle una sotto l\'altra (quantità, unità, scorta minima): occupa tutta la riga.' : 'Foto e documenti dei campi personalizzati occupano tutta la riga.'}</Text>
        ))}
        {item.type !== 'section' && (() => {
          // 31/11: «Obbligatorio» nel Layout Builder (vale per questo modello; Posizione lo è sempre)
          const field = fieldOf(item.id);
          const always = item.id === 'location';
          const on = always || (typeof item.required === 'boolean' ? item.required : !!field?.required);
          return (
            <Pressable
              style={styles.requiredRow}
              disabled={always}
              onPress={() => onChange(patchItem(fields, item.id, { required: !on }))}
              accessibilityRole="switch"
              accessibilityState={{ checked: on, disabled: always }}
              accessibilityLabel={`Obbligatorio: ${label}`}
            >
              <AppIcon name={on ? 'check-box' : 'check-box-outline-blank'} size={22} color={on ? t.colors.accentInk : t.colors.textSecondary} />
              <Text style={styles.panelActionText}>{always ? 'Obbligatorio (sempre: serve per salvare)' : 'Obbligatorio'}</Text>
            </Pressable>
          );
        })()}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.barActions} keyboardShouldPersistTaps="handled">
          {item.type === 'section' ? (
            <Pressable style={styles.panelAction} onPress={() => { onChange(removeSection(fields, item.id)); setPicked(null); }} accessibilityRole="button">
              <AppIcon name="delete-outline" size={20} color={t.colors.error} />
              <Text style={[styles.panelActionText, { color: t.colors.error }]}>Togli la sezione</Text>
            </Pressable>
          ) : (
            <>
              <Pressable style={styles.panelAction} onPress={() => newSection(item.id)} accessibilityRole="button">
                <AppIcon name="playlist-add" size={20} color={t.colors.accentInk} />
                <Text style={styles.panelActionText}>Sezione sopra</Text>
              </Pressable>
              <Pressable style={styles.panelAction} onPress={() => setIconsFor(item)} accessibilityRole="button">
                <AppIcon name={iconOf(item)} size={20} color={t.colors.accentInk} />
                <Text style={styles.panelActionText}>Icona</Text>
              </Pressable>
              {canHide(item.id) ? (
                <Pressable style={styles.panelAction} onPress={() => { onChange(removeItems(fields, [item.id])); setPicked(null); }} accessibilityRole="button">
                  <AppIcon name="remove-circle-outline" size={20} color={t.colors.error} />
                  <Text style={[styles.panelActionText, { color: t.colors.error }]}>Togli dal modulo</Text>
                </Pressable>
              ) : (
                <Text style={styles.panelActionText}>Sempre presente</Text>
              )}
            </>
          )}
        </ScrollView>
      </View>
    );
  };

  const restore = () => {
    Alert.alert(
      'Ripristinare il modulo predefinito?',
      'Ordine, sezioni, dimensioni e voci nascoste tornano come all\'inizio; i campi personalizzati restano in fondo. Vale con «Salva».',
      [
        { text: 'Annulla', style: 'cancel' },
        {
          text: 'Ripristina',
          style: 'destructive',
          onPress: () => onChange([...DEFAULT_LAYOUT.fields.map((f) => ({ ...f })), ...fields.filter((f) => f.type === 'custom')]),
        },
      ],
    );
  };

  const pill = (label: string, icon: string, onPress: () => void, active = false) => (
    <Pressable key={label} onPress={onPress} style={[styles.chip, active && styles.chipActive]} accessibilityRole="button">
      {active && <GradientFill gradient={t.gradients.chipActive} style={{ borderRadius: t.radius.chip }} />}
      <AppIcon name={icon} size={18} color={active ? t.colors.chipActiveText : t.colors.textSecondary} />
      <Text style={[styles.chipText, active && styles.chipTextActive]}>{label}</Text>
    </Pressable>
  );

  const renderRow = (item: LayoutField) => {
    const label = labelOf(item);
    if (item.type === 'section') {
      return (
        <View key={item.id} style={[styles.row, styles.sectionRow]}>
          <AppIcon name="segment" size={20} color={t.colors.textSecondary} />
          <TextInput
            style={styles.sectionInput}
            value={sectionLabel(item.label)}
            onChangeText={(text) => onChange(patchItem(fields, item.id, { label: text }))}
            placeholder="Nome sezione"
            placeholderTextColor={t.colors.placeholder}
            accessibilityLabel={`Nome della sezione ${label}`}
          />
          <Pressable style={styles.rowButton} onPress={() => setMoving(item)} accessibilityRole="button" accessibilityLabel={`Sposta ${label}`}>
            <AppIcon name="more-horiz" size={22} color={t.colors.textSecondary} />
          </Pressable>
          <Pressable
            style={styles.rowButton}
            onPress={() => onChange(removeSection(fields, item.id))}
            accessibilityRole="button"
            accessibilityLabel={`Togli la sezione ${label}`}
          >
            <AppIcon name="delete-outline" size={20} color={t.colors.error} />
          </Pressable>
        </View>
      );
    }
    const field = fieldOf(item.id);
    const rule = sizeRule(item, field);
    const isOpen = open === item.id;
    const hideable = canHide(item.id);
    return (
      <View key={item.id} style={[styles.rowBox, isOpen && styles.rowBoxOpen]}>
        <View style={[styles.row, !item.visible && styles.rowHidden]}>
          <Pressable style={styles.rowMain} onPress={() => setOpen(isOpen ? null : item.id)} accessibilityRole="button" accessibilityState={{ expanded: isOpen }}>
            <AppIcon name={iconOf(item)} size={20} color={item.visible ? t.colors.accentInk : t.colors.textMuted} />
            <View style={styles.rowText}>
              <Text style={[styles.rowTitle, !item.visible && styles.rowTitleHidden]} numberOfLines={1}>{label}</Text>
              <Text style={styles.rowSub} numberOfLines={1}>
                {!item.visible ? 'Nascosto' : rule === 'respected' ? SIZE_TEXT[item.size] : 'Riga intera'}{!hideable ? ' · sempre visibile' : ''}
              </Text>
            </View>
          </Pressable>
          {hideable ? (
            <Pressable
              style={styles.rowButton}
              onPress={() => onChange(setHidden(fields, item.id, item.visible))}
              accessibilityRole="button"
              accessibilityLabel={`${item.visible ? 'Nascondi' : 'Mostra'} ${label}`}
            >
              <AppIcon name={item.visible ? 'visibility' : 'visibility-off'} size={20} color={item.visible ? t.colors.accentInk : t.colors.textMuted} />
            </Pressable>
          ) : (
            <View style={styles.rowButton} accessibilityLabel={`${label} è sempre visibile`}>
              <AppIcon name="lock" size={18} color={t.colors.textMuted} />
            </View>
          )}
          <Pressable style={styles.rowButton} onPress={() => setMoving(item)} accessibilityRole="button" accessibilityLabel={`Sposta ${label}`}>
            <AppIcon name="more-horiz" size={22} color={t.colors.textSecondary} />
          </Pressable>
        </View>
        {isOpen && (
          <View style={styles.details}>
            <Text style={styles.detailLabel}>Dimensione in Aggiungi</Text>
            {rule === 'respected' ? (
              <Segmented items={SIZES} value={item.size} onChange={(size) => onChange(setSize(fields, item.id, size))} label={`Dimensione di ${label}`} small />
            ) : (
              <Text style={styles.detailNote}>
                {rule === 'rail' ? 'Prende la riga intera perché è un binario.' : 'Prende sempre la riga intera.'}
              </Text>
            )}
            <Text style={[styles.detailLabel, { marginTop: 14 }]}>Icona:</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {ICONS.map((icon) => (
                <Pressable
                  key={icon}
                  onPress={() => onChange(patchItem(fields, item.id, { icon }))}
                  style={[styles.iconTile, iconOf(item) === icon && styles.iconTileSelected]}
                  accessibilityRole="button"
                  accessibilityLabel={`Icona ${icon}`}
                >
                  <AppIcon name={icon} size={20} color={iconOf(item) === icon ? t.colors.tileSelectedText : t.colors.textSecondary} />
                </Pressable>
              ))}
            </ScrollView>
          </View>
        )}
      </View>
    );
  };

  return (
    <GestureHandlerRootView style={styles.container}>
      <GestureScrollView
        ref={scrollRef}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]}
        keyboardShouldPersistTaps="handled"
        scrollEnabled={scrollOn}
        onScroll={(e) => { scrollY.current = e.nativeEvent.contentOffset.y; }}
        scrollEventThrottle={16}
      >
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.actions}>
          {pill(`Modello: ${formModels.active?.name ?? '…'}`, 'dashboard-customize', () => setTemplates(true), true)}
          {pill('Sezione', 'playlist-add', () => newSection(picked))}
          {pill('Campo', 'add', () => setAdding(true))}
          {pill(marked ? 'Fine selezione' : 'Seleziona', 'checklist', () => { setMarked(marked ? null : new Set()); setPicked(null); }, !!marked)}
          {pill('Anteprima', 'visibility', () => setPreview(true))}
        </ScrollView>

        <Text style={styles.gridHint}>Tocca un campo per la grandezza. Tienilo premuto e trascinalo dove vuoi: la linea colorata dice dove va. Le modifiche valgono con «Salva».</Text>
        <LayoutCanvas
          rows={rows}
          widthOf={widthOf}
          labelOf={labelOf}
          iconOf={iconOf}
          hintOf={hintOf}
          selected={marked ? null : picked}
          marked={marked ?? undefined}
          onTap={(id) => {
            if (!marked) { setPicked(picked === id ? null : id); return; }
            const next = new Set(marked);
            if (next.has(id)) next.delete(id); else next.add(id);
            setMarked(next);
          }}
          onDrop={(id, targetId, where) => { onChange(moveItem(fields, id, targetId, where)); setPicked(id); }}
          scrollRef={scrollRef}
          scrollY={scrollY}
          setScrollEnabled={setScrollOn}
        />

        <Pressable style={styles.restore} onPress={restore} accessibilityRole="button">
          <AppIcon name="restore" size={20} color={t.colors.error} />
          <Text style={styles.restoreText}>Ripristina il modulo predefinito</Text>
        </Pressable>
      </GestureScrollView>

      {marked ? (
        <View style={styles.bar}>
          <View style={styles.panelHead}>
            <Text style={styles.panelTitle}>{marked.size ? `${marked.size} scelti` : 'Tocca i campi da togliere'}</Text>
            <Pressable style={styles.rowButton} onPress={() => setMarked(null)} accessibilityRole="button" accessibilityLabel="Fine selezione">
              <AppIcon name="close" size={20} color={t.colors.textSecondary} />
            </Pressable>
          </View>
          <View style={styles.barActions}>
            <Pressable
              style={styles.panelAction}
              disabled={!marked.size}
              onPress={() => { onChange(removeItems(fields, [...marked])); setMarked(null); }}
              accessibilityRole="button"
            >
              <AppIcon name="remove-circle-outline" size={20} color={marked.size ? t.colors.error : t.colors.textMuted} />
              <Text style={[styles.panelActionText, { color: marked.size ? t.colors.error : t.colors.textMuted }]}>Togli dal modulo</Text>
            </Pressable>
          </View>
          <Text style={styles.detailNote}>I campi tolti restano in Campi: li rimetti con «+ Campo». Posizione resta sempre.</Text>
        </View>
      ) : pickedItem ? renderBar(pickedItem) : null}
      {/* R11: Salva e Annulla nella barra fissa in basso */}
      <BottomBar note={dirty ? 'Modifiche non salvate' : undefined}>
        <BarButton label="Annulla" onPress={onCancel} disabled={!dirty} />
        <BarButton label="Salva" onPress={onSave} disabled={!dirty} primary flex={2} icon="save" />
      </BottomBar>

      {/* «Sposta»: in cima, in fondo, di un passo, sotto una sezione; per una voce anche una sezione nuova sotto */}
      <Sheet visible={!!moving} onClose={() => setMoving(null)} title={moving ? `Sposta «${labelOf(moving)}»` : ''}>
        {moving && (
          <>
            {([
              ['In cima', 'vertical-align-top', () => move((fs) => moveTo(fs, moving.id, 'top'))],
              ['Su di uno', 'keyboard-arrow-up', () => move((fs) => moveStep(fs, moving.id, -1))],
              ['Giù di uno', 'keyboard-arrow-down', () => move((fs) => moveStep(fs, moving.id, 1))],
              ['In fondo', 'vertical-align-bottom', () => move((fs) => moveTo(fs, moving.id, 'bottom'))],
              ...(moving.type !== 'section'
                ? [['Nuova sezione qui sotto', 'playlist-add', () => move((fs) => addSection(fs, 'Nuova sezione', `section_${Date.now()}`, moving.id))] as const]
                : []),
            ] as const).map(([label, icon, onPress]) => (
              <Pressable key={label} style={styles.sheetRow} onPress={onPress} accessibilityRole="button">
                <AppIcon name={icon} size={20} color={t.colors.accentInk} />
                <Text style={styles.sheetRowText}>{label}</Text>
              </Pressable>
            ))}
            {moving.type !== 'section' && sections.length > 0 && (
              <>
                <Text style={styles.sheetGroup}>Sotto la sezione…</Text>
                {sections.map((s) => (
                  <Pressable key={s.id} style={styles.sheetRow} onPress={() => move((fs) => moveBelowSection(fs, moving.id, s.id))} accessibilityRole="button">
                    <AppIcon name="subdirectory-arrow-right" size={20} color={t.colors.textSecondary} />
                    <Text style={styles.sheetRowText}>{sectionLabel(s.label) || 'Sezione'}</Text>
                  </Pressable>
                ))}
              </>
            )}
          </>
        )}
      </Sheet>

      <Sheet visible={adding} onClose={() => setAdding(false)} title="Aggiungi un campo al modulo">
        {onCreateField && (
          <Pressable style={styles.sheetRow} onPress={() => { setAdding(false); onCreateField(); }} accessibilityRole="button">
            <AppIcon name="add-box" size={22} color={t.colors.accentInk} />
            <Text style={[styles.sheetRowText, { color: t.colors.accentInk, fontWeight: '700' }]}>Crea un campo nuovo</Text>
            <AppIcon name="chevron-right" size={22} color={t.colors.accentInk} />
          </Pressable>
        )}
        <Text style={styles.sheetGroup}>Campi che hai già</Text>
        {addable.length === 0 ? (
          <Text style={styles.detailNote}>Tutti i campi sono già nel modulo.</Text>
        ) : addable.map((cf) => (
          <Pressable
            key={cf.id}
            style={styles.sheetRow}
            onPress={() => { onChange(addItem(fields, { id: cf.id, type: cf.isSystem ? 'base' : 'custom', size: 'medium', visible: true })); setAdding(false); }}
            accessibilityRole="button"
          >
            <AppIcon name={cf.icon || 'text-fields'} size={20} color={t.colors.accentInk} />
            <Text style={styles.sheetRowText}>{cf.name}</Text>
            <AppIcon name="add-circle-outline" size={22} color={t.colors.accentInk} />
          </Pressable>
        ))}
      </Sheet>

      <ModelPickerSheet visible={templates} onClose={() => setTemplates(false)} manage dirty={dirty} onApplied={onCancel} />

      <Sheet visible={!!iconsFor} onClose={() => setIconsFor(null)} title={iconsFor ? `Icona di «${labelOf(iconsFor)}»` : ''}>
        <View style={styles.iconGrid}>
          {iconsFor && ICONS.map((icon) => (
            <Pressable key={icon} onPress={() => { onChange(patchItem(fields, iconsFor.id, { icon })); setIconsFor(null); }} style={[styles.iconTile, iconOf(iconsFor) === icon && styles.iconTileSelected]} accessibilityRole="button" accessibilityLabel={`Icona ${icon}`}>
              <AppIcon name={icon} size={22} color={iconOf(iconsFor) === icon ? t.colors.tileSelectedText : t.colors.textSecondary} />
            </Pressable>
          ))}
        </View>
      </Sheet>

      <ModulePreview visible={preview} onClose={() => setPreview(false)} fields={fields} />
    </GestureHandlerRootView>
  );
}

/** Anteprima della bozza con lo stesso disegnatore di Aggiungi (i valori scritti qui non si salvano). */
function ModulePreview({ visible, onClose, fields }: { visible: boolean; onClose: () => void; fields: LayoutField[] }) {
  const { customFields } = useCustomFields();
  const { furTypes } = useFurTypes();
  const { locations } = useLocations();
  const { libraries } = useInventory();
  const t = useTheme();
  const { width } = useWindowDimensions();
  const [formData, setFormData] = useState<BaseFormData>(EMPTY_FORM);
  const [values, setValues] = useState<Record<string, unknown>>({});
  const tileWidth = Math.floor((Math.max(1, width - 36) - 20) / 3);
  const ctx: FormFieldContext = {
    mode: 'preview',
    items: fields,
    customFields,
    formData,
    updateField: (key, value) => setFormData((prev) => ({ ...prev, [key]: value })),
    values,
    setValue: (id, value) => setValues((prev) => ({ ...prev, [id]: value })),
    furTypes,
    locations: locations.map((l) => ({ id: l.id, label: l.label, color: l.color })),
    libraries,
    tileWidth,
    renderImages: () => (
      <View style={{ height: 120, borderRadius: t.radius.tile, borderWidth: 1, borderColor: t.colors.border, alignItems: 'center', justifyContent: 'center' }}>
        <AppIcon name="add-a-photo" size={26} color={t.colors.textMuted} />
        <Text style={{ color: t.colors.textSecondary, marginTop: 6 }}>Foto prodotto</Text>
      </View>
    ),
  };
  return (
    <Sheet visible={visible} onClose={onClose} title="Anteprima di Aggiungi">
      <ProductFormRows items={fields.filter((f) => f.visible)} ctx={ctx} />
    </Sheet>
  );
}

const useStyles = makeStyles((t) => ({
  container: { flex: 1 },
  content: { paddingHorizontal: t.spacing.screenPadding, paddingBottom: 24 },
  intro: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', paddingVertical: 12 },
  introText: { ...t.typography.caption, flex: 1, fontSize: 13, lineHeight: 18, color: t.colors.textSecondary },
  actions: { gap: 8, paddingBottom: 12 },
  chip: {
    flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingHorizontal: 12, borderRadius: t.radius.chip,
    backgroundColor: t.colors.chip, borderWidth: 1, borderColor: t.colors.chipBorder, overflow: 'hidden',
  },
  chipActive: { backgroundColor: t.colors.chipActive, borderColor: t.colors.chipActiveBorder },
  chipText: { fontSize: 14, fontWeight: '500', color: t.colors.chipText },
  chipTextActive: { fontWeight: '600', color: t.colors.chipActiveText },
  rowBox: { ...cardSurface(t), marginBottom: 8, overflow: 'hidden' },
  rowBoxOpen: { borderColor: t.colors.accent },
  row: { minHeight: 52, flexDirection: 'row', alignItems: 'center', paddingLeft: 14, paddingRight: 4, gap: 4 },
  rowHidden: { opacity: 0.6 },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 },
  rowText: { flex: 1, minWidth: 0 },
  rowTitle: { fontSize: 15, fontWeight: t.weights.strong, color: t.colors.textPrimary },
  rowTitleHidden: { color: t.colors.textMuted, textDecorationLine: 'line-through' },
  rowSub: { fontSize: 12, color: t.colors.textSecondary, marginTop: 1 },
  rowButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  sectionRow: { marginTop: 14, marginBottom: 8, paddingLeft: 4, borderBottomWidth: 1, borderBottomColor: t.colors.border },
  sectionInput: { flex: 1, ...t.typography.sectionHeader, paddingVertical: 8 },
  details: { paddingHorizontal: 14, paddingBottom: 14, paddingTop: 4 },
  detailLabel: { fontSize: t.label.size, fontWeight: t.label.weight, color: t.label.color, marginBottom: 8 },
  detailNote: { fontSize: 13, lineHeight: 18, color: t.colors.textSecondary, marginBottom: 8 },
  iconTile: { ...tileSurface(t), width: 40, height: 40, borderRadius: t.radius.iconWrap, justifyContent: 'center', alignItems: 'center' },
  iconTileSelected: { backgroundColor: t.colors.tileSelected, borderColor: t.colors.tileSelectedBorder },
  restore: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 16, marginTop: 8 },
  restoreText: { fontSize: 14, fontWeight: '600', color: t.colors.error },
  sheetRow: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 1, borderBottomColor: t.colors.border },
  sheetRowText: { flex: 1, fontSize: 15, color: t.colors.textPrimary },
  sheetGroup: { ...t.typography.sectionHeader, marginTop: 16, marginBottom: 4 },
  gridHint: { fontSize: 13, lineHeight: 18, color: t.colors.textSecondary, marginBottom: 8 },
  grid: { ...cardSurface(t), padding: 6 },
  gridRow: { flexDirection: 'row', alignItems: 'center' },
  gridRowNum: { width: 18, fontSize: 11, color: t.colors.textMuted, textAlign: 'center' },
  gridRowCells: { flex: 1, flexDirection: 'row', flexWrap: 'wrap' },
  gridCell: { ...tileSurface(t), minHeight: 64, padding: 8, borderRadius: t.radius.tile, justifyContent: 'space-between' },
  gridCellOn: { borderColor: t.colors.accent, borderWidth: 2 },
  gridCellText: { fontSize: 13, fontWeight: '600', color: t.colors.textPrimary, marginTop: 2 },
  gridCellSize: { fontSize: 11, color: t.colors.textMuted, marginTop: 2 },
  gridSection: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8, paddingHorizontal: 6, marginTop: 6, borderBottomWidth: 1, borderBottomColor: t.colors.border },
  gridSectionText: { ...t.typography.sectionHeader, flex: 1 },
  panel: { ...cardSurface(t), marginTop: 10, padding: 12, borderColor: t.colors.accent },
  panelHead: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  panelTitle: { flex: 1, fontSize: 16, fontWeight: t.weights.strong, color: t.colors.textPrimary },
  arrows: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  arrow: { ...tileSurface(t), width: 52, height: 48, borderRadius: t.radius.tile, alignItems: 'center', justifyContent: 'center' },
  panelActions: { marginTop: 12, flexDirection: 'row' },
  panelAction: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8 },
  panelActionText: { fontSize: 14, fontWeight: '600', color: t.colors.textSecondary },
  bar: { ...cardSurface(t), marginHorizontal: 8, marginBottom: 4, paddingHorizontal: 12, paddingTop: 8, paddingBottom: 4, borderColor: t.colors.accent },
  barActions: { gap: 16, paddingTop: 6 },
  requiredRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingTop: 8 },
  iconGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingVertical: 8 },
}));
