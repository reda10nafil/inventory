// Una voce del modulo (layout) disegnata come in Aggiungi: **un disegnatore solo** per Aggiungi, Modifica e l'anteprima
// della scheda Modulo (MOD1, ticket 24: Modifica segue il modulo, CAM-L6; l'anteprima mostra la bozza). Era
// `renderDynamicField` di AddScreen, spostato qui senza cambiare il disegno di Aggiungi. Le differenze per schermata
// stanno in `mode` e nelle parti date dalla schermata (`renderImages`, `renderLocation`): la galleria, la posizione di un
// articolo a quantità in sola lettura. Magazzino, Scaffale, avvisi del carico e permessi restano nelle schermate.
import React from 'react';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import type { CustomField } from '../types';
import type { Library } from '../contexts/InventoryContext';
import type { FieldSize, LayoutField } from '../constants/layout';
import { sectionLabel } from '../constants/layout';
import { CategoryPicker } from './CategoryPicker';
import { ChoicePicker } from './ChoicePicker';
import { FieldInput, fieldIcon } from './FieldInput';
import { AppIcon } from './ui/AppIcon';
import { Sheet } from './ui/Sheet';
import { Text, TextInput } from './ui/Text';
import { formStyles } from './ui/formStyles';
import { makeStyles, useTheme } from '../contexts/ThemeContext';
import { baseLook, baseMeasureField, fieldError, MEASURE_PLACEHOLDERS, measureText, type FlaggedFields } from '../utils/fieldValues';

export type BaseFormData = {
  sku: string; furType: string; location: string; purchasePrice: string; sellPrice: string;
  length: string; width: string; weight: string; height: string; technicalNotes: string; libraryId: string;
};

export interface FormFieldContext {
  mode: 'add' | 'edit' | 'preview';
  /** Il modulo che si disegna (per l'etichetta e l'icona scelte nel Modulo). */
  items: readonly LayoutField[];
  customFields: readonly CustomField[];
  formData: BaseFormData;
  updateField: (key: keyof BaseFormData, value: string) => void;
  values: Record<string, unknown>;
  setValue: (fieldId: string, value: unknown) => void;
  furTypes: readonly { id: string; label: string; color?: string }[];
  locations: readonly { id: string; label: string; color?: string }[];
  libraries: Library[];
  tileWidth: number;
  flagged?: FlaggedFields;
  /** Modifica: la copia del campo salvata col prodotto (VAL). */
  snapshotOf?: (fieldId: string) => CustomField | undefined;
  /** Aggiungi: lo SKU proposto se resta vuoto. */
  generateSKU?: () => string;
  renderImages?: (size?: FieldSize) => React.ReactNode;
  /** Magazzino di Aggiungi (quantità, unità, scaffale): voce «stock» del modulo (31/11) */
  renderStock?: () => React.ReactNode;
  /** Scaffale di Aggiungi: voce «shelf» del modulo (31/11) */
  renderShelf?: () => React.ReactNode;
  /** Modifica di un articolo a quantità: posizione e giacenza in sola lettura al posto della scelta. */
  renderLocation?: () => React.ReactNode;
}

// Larghezze delle colonne (12 px tra l'una e l'altra)
export const sizeStyle = (size: FieldSize) => {
  switch (size) {
    case 'small': return { width: '31%' as const }; // 31*3=93% +2*gap ~98%
    case 'medium': return { width: '48%' as const }; // 48*2=96% +gap ~100%
    case 'large': return { width: '65%' as const }; // 2/3 (31/11): 65% + 31% + gap
    case 'full': return { width: '100%' as const };
  }
};

export function ProductFormField({ field, ctx }: { field: LayoutField; ctx: FormFieldContext }) {
  const t = useTheme();
  const styles = useStyles();
  const { mode, formData, updateField, customFields } = ctx;
  const edit = mode === 'edit';
  const style = sizeStyle(field.size);
  // Campo a 1/3 (circa 106 px a 375): raggio piccolo, unità a destra, icone tolte dove manca spazio.
  // I segnaposto lunghi solo a larghezza intera, altrimenti finirebbero tagliati.
  const small = field.size === 'small';
  const full = field.size === 'full';

  // Section Header
  if (field.type === 'section') {
    return (
      <View style={[styles.section, styles.sectionItem]}>
        <Text style={styles.sectionTitle}>{sectionLabel(field.label) || 'Sezione'}</Text>
      </View>
    );
  }

  const item = (fId: string) => ctx.items.find((f) => f.id === fId);
  const getFieldLabel = (fId: string) => item(fId)?.label || customFields.find((c) => c.id === fId)?.name || fId;
  const getFieldIcon = (fId: string) => item(fId)?.icon || customFields.find((c) => c.id === fId)?.icon || 'tune';

  // Etichetta sopra il controllo, al massimo due righe
  const renderLabel = (labelOverride?: string, required?: boolean) => (
    <Text style={styles.label} numberOfLines={2}>
      {labelOverride || getFieldLabel(field.id)}{required && <Text style={styles.required}> *</Text>}
    </Text>
  );

  // Campo a una riga con l'icona dentro a sinistra e l'unità a destra, spinto in basso nella riga
  const renderInputWithIcon = (p: { placeholder: string; value: string; onChangeText: (v: string) => void; keyboardType?: 'default' | 'numeric'; unit?: string }) => (
    <View style={[styles.inputBox, small && styles.inputBoxSmall, styles.bottom]}>
      <AppIcon name={getFieldIcon(field.id)} size={small ? 17 : 18} color={t.colors.fieldIcon} />
      <TextInput
        style={styles.inputText}
        placeholder={p.placeholder}
        placeholderTextColor={t.colors.placeholder}
        keyboardType={p.keyboardType || 'default'}
        value={p.value}
        onChangeText={p.onChangeText}
      />
      {p.unit ? <Text style={[styles.unit, small && styles.unitSmall]}>{p.unit}</Text> : null}
    </View>
  );

  // Campo personalizzato: `components/FieldInput.tsx` (VAL)
  if (field.type === 'custom') {
    const customField = customFields.find((cf) => cf.id === field.id) ?? ctx.snapshotOf?.(field.id);
    if (!customField) return null;
    return (
      <FieldInput
        field={customField}
        value={ctx.values[field.id]}
        onChange={(value) => ctx.setValue(field.id, value)}
        snapshot={ctx.snapshotOf?.(field.id)}
        size={field.size}
        icon={fieldIcon(customField, field.icon)}
        tileWidth={ctx.tileWidth}
        style={sizeStyle(field.size)}
        error={ctx.flagged ? fieldError(customField, ctx.values[field.id], ctx.flagged) : undefined}
      />
    );
  }

  switch (field.id) {
    case 'images':
      return ctx.renderImages ? <View style={style}>{ctx.renderImages(field.size)}</View> : null;

    case 'shelf': {
      const shelfNode = ctx.renderShelf?.();
      return shelfNode ? <View style={style}>{shelfNode}</View> : null;
    }

    case 'stock':
      return ctx.renderStock ? <View style={{ width: '100%' }}>{ctx.renderStock()}</View> : null;

    case 'sku': {
      const input = (
        <TextInput
          style={styles.inputText}
          placeholder={edit ? 'es: VIS-001-2024' : full && ctx.generateSKU ? `Auto: ${ctx.generateSKU()}` : 'Auto'}
          placeholderTextColor={t.colors.placeholder}
          value={formData.sku}
          onChangeText={(value) => updateField('sku', value)}
        />
      );
      const generate = () => ctx.generateSKU && updateField('sku', ctx.generateSKU());
      return (
        <View style={style}>
          {renderLabel(undefined, edit)}
          {edit ? (
            <View style={[styles.inputBox, small && styles.inputBoxSmall, styles.bottom]}>
              <AppIcon name={getFieldIcon('sku')} size={18} color={t.colors.fieldIcon} />
              {input}
            </View>
          ) : small ? (
            // A 1/3 non c'è posto per il riquadro a parte: il pulsante diventa un'icona dentro il campo
            <View style={[styles.inputBox, styles.inputBoxSmall, styles.bottom]}>
              {input}
              <Pressable onPress={generate} hitSlop={10}>
                <AppIcon name="qr-code-2" size={20} color={t.colors.accentInk} />
              </Pressable>
            </View>
          ) : (
            <View style={[styles.inputRow, styles.bottom]}>
              <View style={[styles.inputBox, styles.inputFill]}>
                <AppIcon name={getFieldIcon('sku')} size={18} color={t.colors.fieldIcon} />
                {input}
              </View>
              <Pressable style={styles.sideButton} onPress={generate}>
                <AppIcon name="qr-code-2" size={22} color={t.colors.accentInk} />
              </Pressable>
            </View>
          )}
          {!edit && !formData.sku && (
            <View style={styles.helper}>
              <AppIcon name="lightbulb-outline" size={15} color={t.colors.textMuted} />
              <Text style={styles.helperText}>Generato automaticamente se vuoto</Text>
            </View>
          )}
        </View>
      );
    }

    // Tipo di pelle e Posizione nell'aspetto scelto in Campi (`baseLook`), di solito il binario orizzontale. UX1-0: col
    // binario Posizione prende la riga intera anche se nel modulo sta in una colonna (`choiceRowSize`)
    case 'furType': {
      const furTypeField = customFields.find((c) => c.id === 'furType');
      const chosen = ctx.furTypes.find((ft) => ft.id === formData.furType);
      return (
        <View style={style}>
          {renderLabel()}
          {/* Tipo di pelle (M01, C1): facoltativo, il secondo tocco toglie la scelta (anche in Modifica, MOD).
              31/11: della grandezza scelta; in colonna il controllo si apre con un tocco */}
          <ChoicePicker
            small={field.size === 'small'}
            narrow={field.size !== 'full'}
            name={getFieldLabel('furType')}
            look={baseLook(furTypeField)}
            options={ctx.furTypes as { id: string; label: string; color?: string }[]}
            selected={(o) => formData.furType === o.id}
            onPick={(o) => updateField('furType', formData.furType === o.id ? '' : o.id)}
            onClear={() => updateField('furType', '')}
            icon={getFieldIcon('furType')}
            shown={chosen?.label ?? (edit ? 'Nessuno' : 'Seleziona...')}
            empty={!chosen}
            tileWidth={ctx.tileWidth}
          />
        </View>
      );
    }

    case 'location': {
      if (ctx.renderLocation) return <View style={{ width: '100%' }}>{ctx.renderLocation()}</View>;
      const look = baseLook(customFields.find((c) => c.id === 'location'));
      const drawn = field.size;
      const chosen = ctx.locations.find((l) => l.id === formData.location);
      return (
        <View style={sizeStyle(drawn)}>
          {renderLabel(undefined, true)}
          <ChoicePicker
            name={getFieldLabel('location')}
            look={look}
            options={ctx.locations as { id: string; label: string; color?: string }[]}
            selected={(o) => formData.location === o.id}
            onPick={(o) => updateField('location', o.id)}
            onClear={() => updateField('location', '')}
            icon={getFieldIcon('location')}
            shown={chosen?.label ?? (drawn === 'small' ? 'Scegli' : 'Seleziona...')}
            empty={!chosen}
            small={drawn === 'small'}
            narrow={drawn !== 'full'}
            tileWidth={ctx.tileWidth}
          />
        </View>
      );
    }

    case 'folder':
      // 31/11: della grandezza scelta; a 1/3, 1/2 o 2/3 una casella che apre le categorie in una scheda dal basso
      return <FolderField size={field.size} label={renderLabel()} ctx={ctx} edit={edit} />;

    case 'purchasePrice':
    case 'sellPrice':
      // Prezzi uguali in Aggiungi e Modifica: «€» dentro il campo (MOD, punto 6 di UX0)
      return (
        <View style={style}>
          {renderLabel()}
          {renderInputWithIcon({
            placeholder: field.id === 'purchasePrice' ? '2500' : '4200',
            value: formData[field.id],
            onChangeText: (value) => updateField(field.id as 'purchasePrice' | 'sellPrice', value),
            keyboardType: 'numeric',
            unit: '€',
          })}
        </View>
      );

    // Misure Base (EDC, ticket 23 punto 4): scritte o con la ruota se il campo Base lo dice. L'Altezza (S2) come le altre
    case 'length':
    case 'width':
    case 'weight':
    case 'height': {
      const key = field.id as 'length' | 'width' | 'weight' | 'height';
      return (
        <FieldInput
          field={baseMeasureField([...customFields], key)}
          value={formData[key]}
          onChange={(value) => updateField(key, measureText(value))}
          size={field.size}
          icon={getFieldIcon(key)}
          label={getFieldLabel(key)}
          placeholder={MEASURE_PLACEHOLDERS[key]}
          tileWidth={ctx.tileWidth}
          style={style}
        />
      );
    }

    case 'technicalNotes':
      return (
        <View style={style}>
          {renderLabel()}
          <View style={[styles.area, styles.bottom]}>
            <AppIcon name={getFieldIcon('technicalNotes')} size={18} color={t.colors.fieldIcon} style={styles.areaIcon} />
            <TextInput
              style={styles.areaText}
              placeholder={edit ? 'Inserisci dettagli tecnici, tipo di cucitura, caratteristiche speciali...' : 'Inserisci dettagli tecnici...'}
              placeholderTextColor={t.colors.placeholder}
              multiline
              numberOfLines={4}
              textAlignVertical="top"
              value={formData.technicalNotes}
              onChangeText={(value) => updateField('technicalNotes', value)}
            />
          </View>
        </View>
      );

    default:
      return null;
  }
}

/** Le voci del modulo in righe che vanno a capo (12 px tra le colonne, 16 tra le righe). */
export function ProductFormRows({ items, ctx, style }: { items: readonly LayoutField[]; ctx: FormFieldContext; style?: StyleProp<ViewStyle> }) {
  const styles = useStyles();
  return (
    <View style={[styles.rows, style]}>
      {items.map((field) => <ProductFormField key={field.id} field={field} ctx={ctx} />)}
    </View>
  );
}

const useStyles = makeStyles((t) => ({
  ...formStyles(t),
  rows: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 16, paddingTop: 4, marginBottom: 24 },
  // Titolo di sezione: 24 px sopra (16 della riga + 8)
  sectionItem: { width: '100%', marginTop: 8 },
}));

/** Categoria del modulo: a tutta riga le pillole di sempre; in colonna una casella con la scelta, che apre le pillole in
 *  una scheda dal basso (31/11, richiesta dell'utente: grandezza scelta anche per la Categoria). */
function FolderField({ size, label, ctx, edit }: { size: FieldSize; label: React.ReactNode; ctx: FormFieldContext; edit: boolean }) {
  const t = useTheme();
  const [open, setOpen] = React.useState(false);
  const picker = (
    <CategoryPicker categories={ctx.libraries} value={ctx.formData.libraryId} onChange={(id) => { ctx.updateField('libraryId', id); setOpen(false); }} showNone={edit} />
  );
  if (size === 'full') return <View style={sizeStyle(size)}>{label}{picker}</View>;
  const chosen = ctx.libraries.find((l: { id: string }) => l.id === ctx.formData.libraryId) as { id: string; name?: string; label?: string } | undefined;
  const text = chosen ? chosen.name ?? chosen.label ?? '' : (size === 'small' ? 'Scegli' : 'Seleziona...');
  return (
    <View style={sizeStyle(size)}>
      {label}
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={`Categoria: ${text}`}
        style={{ minHeight: 48, borderRadius: t.radius.input ?? 12, borderWidth: 1, borderColor: t.colors.border, flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, gap: 6 }}
      >
        <Text style={{ flex: 1, fontSize: size === 'small' ? 13 : 15, color: chosen ? t.colors.textPrimary : t.colors.placeholder }} numberOfLines={1}>{text}</Text>
        <AppIcon name="keyboard-arrow-down" size={20} color={t.colors.textMuted} />
      </Pressable>
      <Sheet title="Categoria" visible={open} onClose={() => setOpen(false)}>{picker}</Sheet>
    </View>
  );
}
