// FurInventory Pro - Edit Product Screen
import React, { useState } from 'react';
import { View, Pressable, ScrollView, KeyboardAvoidingView, Platform, useWindowDimensions } from 'react-native';
import { Button } from '../../../components/ui/Button';
import { InlineNotice } from '../../../components/ui/InlineNotice';
import type { Notice } from '../../../components/ui/InlineNotice';
import { confirm, toast } from '../../../utils/feedback';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter, useLocalSearchParams } from '../../navigation/compat';
import { ProductNotFound } from '../../components/ProductNotFound';
import { useInventory } from '../../../contexts/InventoryContext';
import { formatNumberInput, parseNumber } from '../../../utils/number';
import { DEFAULT_UNIT, formatQty, isStocked, stockOf, totalStock } from '../../../utils/stock';
import { parseMinStock } from '../../../utils/alerts';
import { useLocations } from '../../../contexts/LocationsContext';
import { useFurTypes } from '../../../contexts/FurTypesContext';
import { CategoryPicker } from '../../../components/CategoryPicker';
import { useCustomFields } from '../../../contexts/CustomFieldsContext';
import { useLayout } from '../../../contexts/LayoutContext';
import { editLayout } from '../../../utils/layoutOrder';
import { modelLayout } from '../../../constants/formModels';
import { productFormFields, type FormCandidate } from '../../../utils/productForm';
import { useFormModels } from '../../../hooks/useFormModels';
import type { Product } from '../../../types';
import { AppIcon } from '../../../components/ui/AppIcon';
import { Backdrop } from '../../../components/ui/Backdrop';
import { Glass } from '../../../components/ui/Glass';
import { GradientFill } from '../../../components/ui/GradientFill';
import { Text, TextInput } from '../../../components/ui/Text';
import { formStyles } from '../../../components/ui/formStyles';
import { ProductFormRows, type FormFieldContext } from '../../../components/ProductFormField';
import { missingRequiredFields } from '../../../utils/formValidation';
import { ChoicePicker } from '../../../components/ChoicePicker';
import { baseLook, baseMeasureField, fieldError, formValue, invalidNumberFields, MEASURE_PLACEHOLDERS, measureText, NO_FLAGS, savedValue, type FlaggedFields } from '../../../utils/fieldValues';
import { makeStyles, useTheme } from '../../../contexts/ThemeContext';
import { useShelves } from '../../../contexts/ShelvesContext';
import { usePlaceLabel } from '../../../hooks/usePlaceLabel';
import { shelvesFor } from '../../../utils/shelves';
import { ShelfPicker } from '../../../components/ShelfPicker';
// S3 (ticket 15): avviso e blocco cambiando scaffale
import { useLoadCheck } from '../../../hooks/useLoadCheck';
import { useLoadBlock } from '../../../components/LoadBlockSheet';
import { LoadNotice } from '../../../components/LoadNotice';
import { stockKey } from '../../../utils/stock';
import { PhotoField } from '../../../components/PhotoField';
import { photosPatch, type Photos } from '../../../utils/photos';

// Il modulo nasce solo quando il prodotto c'è. Aperta dall'indirizzo o ricaricata, la schermata partiva prima
// che i prodotti fossero letti e il modulo restava vuoto: salvando si sovrascriveva il prodotto (P04).
export default function EditProductScreen() {
  const { id } = useLocalSearchParams();
  const { getProductById } = useInventory();
  const product = getProductById(id as string);

  // IND-P6 (ticket 28): con «Torna all'inventario», non più una pagina senza uscita
  if (!product) return <ProductNotFound />;
  return <EditProductForm key={product.id} product={product} />;
}

function EditProductForm({ product }: { product: Product }) {
  const styles = useStyles();
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const id = product.id;
  const { updateProduct, libraries } = useInventory();
  const { locations } = useLocations();
  const { furTypes } = useFurTypes();
  // Articolo a quantità (M03): posizione e giacenza non si modificano qui
  const stocked = isStocked(product);
  // S1b: «Magazzino › A1» per la giacenza sugli scaffali (la posizione che non c'è più resta col suo id)
  const placeLabel = usePlaceLabel();

  const { customFields } = useCustomFields();
  const { layout } = useLayout();
  // 31/11: i modelli del modulo, per i prodotti salvati prima che il modulo si salvasse col prodotto
  const formModels = useFormModels();

  // Valori dei campi personalizzati nel modulo (i numeri salvati scritti con la virgola, il resto com'è) e quelli di
  // partenza: un campo che non si tocca resta com'era, valore e copia del campo (VAL: nessuna riscrittura dei prodotti)
  const [initialValues] = useState<Record<string, any>>(() =>
    (product.customData || []).reduce((acc: Record<string, any>, entry) => {
      if (entry.fieldSnapshot?.id) acc[entry.fieldSnapshot.id] = formValue(entry.fieldSnapshot, entry.value);
      return acc;
    }, {})
  );
  const [customFieldValues, setCustomFieldValues] = useState<Record<string, any>>(initialValues);
  // Campi segnati dall'ultimo salvataggio rifiutato (riga rossa sotto il campo)
  const [flagged, setFlagged] = useState<FlaggedFields>(NO_FLAGS);
  // Perché non si salva: sopra i pulsanti in basso, non in una finestra (ticket 34)
  const [saveError, setSaveError] = useState<Notice | null>(null);

  const [formData, setFormData] = useState({
    sku: product?.sku || '',
    furType: product?.furType || '',
    location: product?.location || '',
    purchasePrice: formatNumberInput(product?.purchasePrice),
    sellPrice: formatNumberInput(product?.sellPrice),
    length: formatNumberInput(product?.length),
    width: formatNumberInput(product?.width),
    weight: formatNumberInput(product?.weight),
    height: formatNumberInput(product?.height), // S2
    technicalNotes: product?.technicalNotes || '',
    libraryId: product?.libraryId || '',
    minStock: formatNumberInput(product?.minStock),
  });

  // Scaffale (S1a): solo per i pezzi unici, tra quelli della posizione e della categoria scelte (più quello di adesso)
  const { shelves, loading: shelvesLoading } = useShelves();
  const [shelfId, setShelfId] = useState(product.shelfId ?? '');
  const shelfChoices = stocked ? [] : shelvesFor(shelves, libraries, { location: formData.location, libraryId: formData.libraryId || undefined }, product.shelfId);
  const chosenShelf = shelfChoices.some((s) => s.id === shelfId) ? shelfId : '';
  // Uno scaffale che questo dispositivo non conosce (o l'elenco non ancora letto) non si tocca da qui: decide il contesto
  const shelfKnown = !shelvesLoading && (!product.shelfId || shelves.some((s) => s.id === product.shelfId));

  // S3 (ticket 15): solo cambiando scaffale (o posizione) di un pezzo unico disponibile: avviso in linea e blocco al
  // salvataggio con la proposta. Un prodotto che resta dov'è si salva sempre, anche su uno scaffale già oltre il limite
  const { check: checkLoad } = useLoadCheck();
  const load = useLoadBlock();
  const editLoad = (() => {
    const from = stockKey(product.location, product.shelfId);
    const to = stockKey(formData.location, chosenShelf || undefined);
    if (stocked || product.status !== 'available' || product.deletedAt || !formData.location || to === from) return null;
    const edited = {
      ...product, length: parseNumber(formData.length), width: parseNumber(formData.width), height: parseNumber(formData.height),
      weight: parseNumber(formData.weight), libraryId: formData.libraryId || undefined,
    };
    return checkLoad(edited, to, [{ from, qty: 1 }]);
  })();

  // Foto con i loro percorsi cloud, se ci sono: ordine ed eliminazioni li spostano insieme (GAL, CSV-G6)
  const [photos, setPhotos] = useState<Photos>({
    images: product.images || [],
    ...(product.storageImagePaths && { storageImagePaths: product.storageImagePaths }),
  });
  const images = photos.images;
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const { width: screenWidth } = useWindowDimensions();
  const imageWidth = Math.max(1, screenWidth - 32);
  // Riquadri delle scelte: tre per riga, 10 px tra l'uno e l'altro, come in Aggiungi
  const tileWidth = Math.floor((imageWidth - 20) / 3);
  // Misure: tre per riga con 12 px tra l'una e l'altra (come `row`), la quarta (Altezza) a capo alla stessa larghezza
  const measureWidth = Math.floor((imageWidth - 24) / 3);

  const updateField = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  // `withoutPhoto === true` solo dalla conferma qui sotto (onPress passa l'evento, che non è `true`)
  // S3: `place` è il posto proposto dalla finestra del blocco
  const handleSave = (withoutPhoto?: unknown, place?: { location: string; shelfId: string }) => {
    // C1: il tipo di pelle è facoltativo
    if (!formData.sku || !formData.location) {
      setSaveError({ title: 'Mancano SKU o posizione', message: 'Compila almeno SKU e Posizione.' });
      return;
    }

    // Scorta minima (M06): solo per gli articoli a quantità; scritta ma non valida → si dice
    const minStock = stocked ? parseMinStock(formData.minStock) : undefined;
    if (minStock === null) {
      setSaveError({ title: 'Scorta minima non valida', message: 'Scrivi un numero maggiore o uguale a zero, per esempio 5 o 2,5. Vuota = nessun avviso.' });
      return;
    }

    // Un campo nel cestino non è più tra i campi attivi: il suo valore resta con la sua scheda di prima (P02).
    // Un campo non toccato resta com'era (valore e copia); uno toccato si salva nella forma di VAL (id, numero)
    const previous = new Map((product.customData || []).map((entry) => [entry.fieldSnapshot?.id, entry]));
    const untouched = (fieldId: string) => previous.has(fieldId) && JSON.stringify(customFieldValues[fieldId]) === JSON.stringify(initialValues[fieldId]);

    // VAL (CAM-F4): gli obbligatori come in Aggiungi, sui campi personalizzati che il modulo mostra. 31/11: il modulo
    // del prodotto (`editItems`), non quello scelto adesso in Aggiungi, che poteva chiedere campi che qui non ci sono
    const missing = missingRequiredFields(editItems, customFields, customFieldValues);
    if (missing.length > 0) {
      setFlagged({ missing: missing.map((f) => f.id), wrong: [] });
      setSaveError({ title: 'Campi obbligatori', message: `Compila anche: ${missing.map((f) => f.name).join(', ')}.` });
      return;
    }
    // VAL (CAM-F2): i numeri si salvano come numero; un testo che non è un numero si dice. Solo nei campi toccati: un
    // valore scritto prima di VAL che non è un numero resta com'era e non blocca il salvataggio
    const wrong = invalidNumberFields(customFields, customFieldValues).filter((f) => !untouched(f.id));
    if (wrong.length > 0) {
      setFlagged({ missing: [], wrong: wrong.map((f) => f.id) });
      setSaveError({ title: 'Numero non valido', message: `Scrivi un numero in: ${wrong.map((f) => f.name).join(', ')} (per esempio 12,5).` });
      return;
    }
    // solo se serve: un setState qui metterebbe il ridisegno in coda prima della busta per i colleghi (mappa 6, V2)
    if (flagged !== NO_FLAGS) setFlagged(NO_FLAGS);
    setSaveError(null);

    // S3: con il blocco non si salva nulla; il tocco sulla proposta salva nel posto proposto
    if (!place && editLoad?.level === 'blocco') {
      load.show({ check: editLoad, onUse: (p) => handleSave(withoutPhoto, { location: p.locationId, shelfId: p.shelfId ?? '' }) });
      return;
    }

    // Foto facoltativa come in Aggiungi: un prodotto senza foto si deve poter modificare (D18)
    if (images.length === 0 && withoutPhoto !== true) {
      void confirm({
        title: 'Il prodotto non ha foto',
        message: 'Puoi salvarlo lo stesso e aggiungere le foto più tardi.',
        confirmLabel: 'Salva senza foto',
        cancelLabel: 'Aggiungi una foto',
      }).then((ok) => { if (ok) handleSave(true, place); });
      return;
    }

    // Link GS1 (COD, NG02 e NG27, vincolo 5 di map-3): la Modifica non lo crea e non lo riscrive mai, nemmeno con un
    // lotto o uno SKU nuovi; etichette e tag già fatti restano validi e il lettore unico (`utils/codes.ts`) li riconosce.
    // Il link non è tra i campi salvati qui: resta quello che c'è.

    updateProduct(id as string, {
      sku: formData.sku.trim(),
      furType: formData.furType,
      // Articolo a quantità: la posizione cambia solo con i movimenti (M03; il contesto la ignora comunque).
      // Pezzo unico: lo scaffale scelto, che il contesto tiene solo se è in quella posizione (S1a)
      ...(stocked ? { minStock } : place
        ? { location: place.location, shelfId: place.shelfId || undefined } // S3: il posto proposto
        : { location: formData.location, ...(shelfKnown && { shelfId: chosenShelf || undefined }) }),
      ...photosPatch(product, photos),
      purchasePrice: parseNumber(formData.purchasePrice),
      sellPrice: parseNumber(formData.sellPrice),
      length: parseNumber(formData.length),
      width: parseNumber(formData.width),
      weight: parseNumber(formData.weight),
      height: parseNumber(formData.height), // S2 (ticket 14)
      technicalNotes: formData.technicalNotes || undefined,
      libraryId: formData.libraryId || undefined,
      customData: Object.keys(customFieldValues)
        .map(fieldId => {
          if (untouched(fieldId)) return previous.get(fieldId);
          const field = customFields.find(f => f.id === fieldId) ?? previous.get(fieldId)?.fieldSnapshot;
          if (!field) return null;
          const saved = savedValue(field, customFieldValues[fieldId]);
          return saved.ok && saved.value !== undefined ? { value: saved.value, fieldSnapshot: field } : null;
        }).filter(Boolean) as any,
    });

    toast.success('Modifiche salvate', formData.sku);
    router.back();
  };

  // Etichetta del campo, al massimo due righe
  const renderLabel = (label: string, required?: boolean) => (
    <Text style={styles.label} numberOfLines={2}>
      {label}{required && <Text style={styles.required}> *</Text>}
    </Text>
  );

  // Campo a una riga senza icona (campi di base); `small` per i tre campi delle misure
  const renderInput = (props: { placeholder: string; value: string; onChangeText: (v: string) => void; numeric?: boolean; small?: boolean }) => (
    <View style={[styles.inputBox, props.small && styles.inputBoxSmall]}>
      <TextInput
        style={styles.inputText}
        placeholder={props.placeholder}
        placeholderTextColor={t.colors.placeholder}
        keyboardType={props.numeric ? 'numeric' : 'default'}
        value={props.value}
        onChangeText={props.onChangeText}
      />
    </View>
  );

  // MOD1: che cosa ha già il prodotto (le voci nascoste con un valore restano in Modifica)
  const entries = new Map((product.customData || []).map((d) => [d.fieldSnapshot?.id, d]));
  const active = new Set(customFields.map((f) => f.id));
  const baseValue: Record<string, unknown> = {
    images: images.length ? 1 : undefined, sku: product.sku, furType: product.furType, folder: product.libraryId,
    purchasePrice: product.purchasePrice, sellPrice: product.sellPrice, length: product.length, width: product.width,
    weight: product.weight, height: product.height, technicalNotes: product.technicalNotes, location: product.location,
  };
  const hasValue = (fieldId: string) => (entries.has(fieldId) ? true : baseValue[fieldId] != null && baseValue[fieldId] !== '');
  // 31/11 (richiesta dell'utente): il modulo con cui il prodotto è stato salvato, anche i campi vuoti, qualunque modello
  // sia scelto adesso in Aggiungi. Per i prodotti di prima il modello con più campi del prodotto (anche Borse, 27/11),
  // poi «Pellicce», poi il modulo attuale (`utils/productForm.ts`). Le voci Base con un valore ci sono sempre
  const productIds = [...entries.keys()].filter((fid): fid is string => !!fid);
  const storeModels = formModels.store?.models ?? [];
  const activeId = formModels.store?.active;
  const borse = storeModels.some((m) => m.from === 'borse') ? null : modelLayout('borse', customFields);
  const candidates: FormCandidate[] = [
    ...[...storeModels].sort((a, b) => Number(b.id === activeId) - Number(a.id === activeId)),
    // Borse del 27/11 (prima dei modelli): coi campi Base del modulo attuale che non elenca, in fondo
    ...(borse ? [{ id: 'borse-27-11', name: 'Borse', fields: [...borse, ...layout.fields.filter((f) => f.type === 'base' && !borse.some((b) => b.id === f.id))] }] : []),
  ];
  const productForm = productFormFields(product, { current: layout.fields, models: candidates, hasBaseValue: (fid) => baseValue[fid] != null && baseValue[fid] !== '' });
  const editItems = editLayout(productForm.fields, hasValue, productIds.filter((fid) => active.has(fid)))
    // Un campo nel cestino non è più tra i campi attivi: il suo valore resta con la sua scheda di prima (P02)
    .filter((f) => f.type !== 'custom' || active.has(f.id));
  const shelfInForm = editItems.some((f) => f.id === 'shelf');

  // Scaffale (S1a) e avviso del carico (S3): al suo posto nel modulo, se il modulo ha la voce, altrimenti sotto
  const shelfBlock = shelfChoices.length > 0 ? (
    <View>
      {renderLabel('Scaffale (facoltativo)')}
      <ShelfPicker shelves={shelfChoices} categories={libraries} value={chosenShelf} onChange={setShelfId} />
      <LoadNotice
        check={editLoad}
        onUseProposal={(p) => { if (p.locationId !== formData.location) updateField('location', p.locationId); setShelfId(p.shelfId ?? ''); }}
      />
    </View>
  ) : (
    <LoadNotice
      check={editLoad}
      onUseProposal={(p) => { if (p.locationId !== formData.location) updateField('location', p.locationId); setShelfId(p.shelfId ?? ''); }}
    />
  );

  const formCtx: FormFieldContext = {
    mode: 'edit',
    items: editItems,
    customFields,
    formData,
    updateField: (key, value) => updateField(key, value),
    values: customFieldValues,
    setValue: (fieldId, value) => setCustomFieldValues(prev => ({ ...prev, [fieldId]: value })),
    furTypes,
    locations: locations.map((l) => ({ id: l.id, label: l.label, color: l.color })),
    libraries,
    tileWidth,
    flagged,
    snapshotOf: (fieldId) => entries.get(fieldId)?.fieldSnapshot,
    // 31/11: la stessa parte foto di Aggiungi (`PhotoField`): Galleria, Fotocamera, Foto principale
    renderImages: () => (
      <PhotoField
        photos={photos}
        onChange={setPhotos}
        index={currentImageIndex}
        onIndexChange={setCurrentImageIndex}
        width={imageWidth}
      />
    ),
    ...(shelfInForm && { renderShelf: () => shelfBlock }),
    // Articolo a quantità (M03): posizione e giacenza in sola lettura, con la scorta minima
    renderLocation: stocked ? () => (
      <>
        {renderLabel('Posizione e giacenza')}
        <View style={[styles.area, styles.readonlyBox]}>
          <Text style={styles.readonlyText}>
            {placeLabel(product.location)} (principale) · totale {formatQty(totalStock(product), product.unit)}
          </Text>
          {Object.entries(stockOf(product)).sort((x, y) => y[1] - x[1]).map(([place, qty]) => (
            <Text key={place} style={styles.readonlyText}>{placeLabel(place)}: {formatQty(qty, product.unit)}</Text>
          ))}
          <Text style={styles.readonlyNote}>
            Posizione e quantità cambiano solo con i movimenti: usa «Movimenta» nella Scheda.
          </Text>
        </View>
        <View style={styles.minStockGroup}>
          {renderLabel(`Scorta minima (${product.unit || DEFAULT_UNIT})`)}
          {renderInput({ placeholder: 'Vuota = nessun avviso', value: formData.minStock, onChangeText: (v) => updateField('minStock', v), numeric: true })}
        </View>
      </>
    ) : undefined,
  };

  return (
    <SafeAreaView edges={['top']} style={styles.container}>
      <Backdrop />
      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
      >
        <ScrollView
          contentContainerStyle={{
            paddingHorizontal: t.spacing.screenPadding,
            paddingBottom: insets.bottom + 96,
          }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.headerTitle}>Modifica prodotto</Text>
            <AppIcon name="edit" size={26} color={t.colors.accentInk} />
          </View>

          {/* MOD1 (ticket 24, CAM-L6): le voci del modulo salvato, con il suo ordine, le sue sezioni e le sue dimensioni e lo
              stesso disegnatore di Aggiungi; in più le voci nascoste che il prodotto ha già e i campi che il modulo non ha
              (`editLayout`), così nessun valore si perde. Scaffale e avviso del carico sotto il modulo */}
          <ProductFormRows items={editItems} ctx={formCtx} />

          {/* Scaffale e avviso del carico sotto il modulo, se il modulo non ha la voce Scaffale */}
          {!shelfInForm && <View style={styles.inputGroup}>{shelfBlock}</View>}
          {load.sheet}
        </ScrollView>

        <InlineNotice message={saveError} onClose={() => setSaveError(null)} style={{ marginHorizontal: 16, marginBottom: 8 }} />
        {/* Bottom Actions */}
        <View style={[styles.bottomActions, { paddingBottom: insets.bottom + 16 }]}>
          <Glass />
          <Button label="Annulla" variant="secondary" onPress={() => router.back()} haptic={false} style={{ flex: 1 }} />
          <Button label="Salva modifiche" icon="save" onPress={() => handleSave()} style={{ flex: 1.6 }} />
        </View>
      </KeyboardAvoidingView>

    </SafeAreaView>
  );
}

const useStyles = makeStyles((t) => ({
  ...formStyles(t),
  container: {
    flex: 1,
    backgroundColor: t.colors.background,
  },
  keyboardView: {
    flex: 1,
  },
  // Sezioni fisse: 24 px sopra il titolo (16 del campo precedente + 8), 16 sotto
  sectionBlock: {
    marginTop: 8,
    marginBottom: 16,
  },
  inputGroup: {
    marginBottom: 16,
  },
  // Posizione e giacenza di un articolo a quantità: riquadro del modulo, solo testo (M03)
  readonlyBox: {
    minHeight: 0,
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: 4,
  },
  readonlyText: {
    fontSize: 15,
    lineHeight: 20,
    color: t.colors.textPrimary,
  },
  readonlyNote: {
    marginTop: 4,
    fontSize: 12,
    lineHeight: 16,
    color: t.colors.textSecondary,
  },
  minStockGroup: {
    marginTop: 16,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  measureRow: {
    flexWrap: 'wrap',
    rowGap: 0,
  },
  halfWidth: {
    flex: 1,
  },
  // Barra fissa Annulla / Salva (regola 9): vetro, filetto in alto
  bottomActions: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: t.spacing.screenPadding,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: t.colors.border,
  },
  actionButtonSecondary: {
    flex: 1,
    paddingVertical: 14,
  },
  actionButtonPrimary: {
    flex: 2,
    paddingVertical: 14,
  },
}));
