// FurInventory Pro - Add Product Screen
import React, { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useFormModels } from '../../../hooks/useFormModels';
import { ModelPickerSheet } from '../../../components/ModelPickerSheet';
import { View, Pressable, ScrollView, KeyboardAvoidingView, Platform, Alert, useWindowDimensions } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from '../../navigation/compat';
import * as ImagePicker from '../../lib/imagePicker';
import * as DocumentPicker from '../../lib/documentPicker';
import { ActionSheetIOS } from 'react-native';
import { useInventory } from '../../../contexts/InventoryContext';
import { parseNumber } from '../../../utils/number';
import { useLocations } from '../../../contexts/LocationsContext';
import { useFurTypes } from '../../../contexts/FurTypesContext';
import { CategoryPicker } from '../../../components/CategoryPicker';
import { useCustomFields } from '../../../contexts/CustomFieldsContext';
import { missingRequiredFields } from '../../../utils/formValidation';
import { useLayout, LayoutField, sectionLabel } from '../../../contexts/LayoutContext';
import { useGS1Config } from '../../../contexts/GS1ConfigContext';
import { generateGS1DigitalLink } from '../../../utils/gs1';
import { AppIcon } from '../../../components/ui/AppIcon';
import { Backdrop } from '../../../components/ui/Backdrop';
import { GradientFill } from '../../../components/ui/GradientFill';
import { Text, TextInput } from '../../../components/ui/Text';
import { formStyles } from '../../../components/ui/formStyles';
import { ProductFormRows, type FormFieldContext } from '../../../components/ProductFormField';
import { ChoicePicker } from '../../../components/ChoicePicker';
import { useFieldOptions } from '../../../hooks/useFieldOptions';
import { baseLook, baseMeasureField, choiceRowSize, fieldError, initialValues, invalidNumberFields, isChoiceField, MEASURE_PLACEHOLDERS, measureText, NO_FLAGS, savedValue, valueText, type FlaggedFields } from '../../../utils/fieldValues';
import { PhotoGallery } from '../../../components/PhotoGallery';
import { makeStyles, useTheme } from '../../../contexts/ThemeContext';
import { DEFAULT_UNIT, parseQty, UNITS } from '../../../utils/stock';
import { parseMinStock } from '../../../utils/alerts';
import { useShelves } from '../../../contexts/ShelvesContext';
import { fillLevel, shelfKind, shelfLoad, shelvesFor } from '../../../utils/shelves';
import { ShelfPicker } from '../../../components/ShelfPicker';
// S3 (ticket 15): avviso e blocco del carico
import { useLoadCheck } from '../../../hooks/useLoadCheck';
import { useLoadBlock } from '../../../components/LoadBlockSheet';
import { LoadNotice } from '../../../components/LoadNotice';
import { Dimmed, PermissionNote } from '../../../components/PermissionNote';
import { usePermission } from '../../../contexts/ProfileContext';
import { stockKey } from '../../../utils/stock';
import { useTagOffer } from '../../../hooks/useTagOffer'; // N1: «Proponi di scrivere il tag» di Scanner e NFC
import { toWebFormat } from '../../../utils/photoCloud';


export default function AddProductScreen() {
  const t = useTheme();
  const styles = useStyles();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { addProduct, products, libraries } = useInventory();
  const { locations } = useLocations();
  const { furTypes } = useFurTypes();
  const { customFields, addField } = useCustomFields();
  // Modelli del modulo (30/11): quello scelto è il modulo salvato; si cambia qui o nel Layout Builder
  const formModels = useFormModels();
  const [modelsOpen, setModelsOpen] = useState(false);
  const { layout, getVisibleFields: getLayoutFields } = useLayout();
  const getVisibleFields = (): LayoutField[] => getLayoutFields();
  const { gs1Config } = useGS1Config();

  const [customFieldValues, setCustomFieldValues] = useState<Record<string, any>>({});
  // Campi segnati dall'ultimo salvataggio rifiutato (riga rossa sotto il campo)
  const [flagged, setFlagged] = useState<FlaggedFields>(NO_FLAGS);
  const optionsOf = useFieldOptions();

  const [formData, setFormData] = useState({
    sku: '',
    furType: '',
    location: '',
    purchasePrice: '',
    sellPrice: '',
    length: '',
    width: '',
    weight: '',
    height: '', // S2
    technicalNotes: '',
    libraryId: '',
  });

  // Magazzino (M03): quantità facoltativa (vuota = pezzo unico) e unità. Fuori dal layout del modulo.
  const [qtyText, setQtyText] = useState('');
  const [unit, setUnit] = useState<string>(DEFAULT_UNIT);
  // Scorta minima (M06): solo per gli articoli a quantità, compare quando c'è una quantità
  const [minText, setMinText] = useState('');
  // Scaffale (S1a), tra quelli della posizione e della categoria scelte: per un pezzo unico è il suo scaffale, con una
  // quantità (S1b) è dove va la giacenza iniziale (`withInitialStock`, chiave `posizione/scaffale`)
  const { shelves } = useShelves();
  const tagOffer = useTagOffer(); // N1
  const [shelfId, setShelfId] = useState('');
  const shelfChoices = shelvesFor(shelves, libraries, { location: formData.location, libraryId: formData.libraryId || undefined });
  const chosenShelf = shelfChoices.some((s) => s.id === shelfId) ? shelfId : '';
  // Scaffali della posizione riservati ad altre categorie: lo Scaffale lo dice invece di sembrare vuoto
  const otherShelves = formData.location && !shelfChoices.length ? shelves.filter((s) => s.locationId === formData.location) : [];

  // S3 (ticket 15): il carico iniziale (la quantità, o 1 per un pezzo unico) sullo scaffale scelto o nella posizione
  // con capienza: avviso in linea sotto lo Scaffale, blocco al salvataggio con la proposta
  const { check: checkLoad } = useLoadCheck();
  const load = useLoadBlock();
  const loadCheck = (() => {
    const qty = qtyText.trim() ? parseQty(qtyText) : 1;
    if (!formData.location || qty == null || !(qty > 0)) return null;
    const draft = {
      length: parseNumber(formData.length), width: parseNumber(formData.width), height: parseNumber(formData.height),
      weight: parseNumber(formData.weight), libraryId: formData.libraryId || undefined, ...(qtyText.trim() && { unit }),
    };
    return checkLoad(draft, stockKey(formData.location, chosenShelf || undefined), [{ qty }]);
  })();

  const [images, setImages] = useState<string[]>([]);
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const { width: screenWidth } = useWindowDimensions();
  const imageWidth = Math.max(1, screenWidth - insets.left - insets.right - t.spacing.screenPadding * 2);
  // Riquadri delle scelte: tre per riga, 10 px tra l'uno e l'altro (le scelte a riquadri sono sempre a larghezza intera)
  const tileWidth = Math.floor((imageWidth - 20) / 3);

  // Auto-generate SKU if empty — logistica universale
  const generateSKU = (): string => {
    const year = new Date().getFullYear();
    const prefix = `LOG-${year}-`;
    const existingSKUs = products
      .map((p) => p.sku)
      .filter((sku) => sku.startsWith(prefix));

    let nextNumber = 1;
    if (existingSKUs.length > 0) {
      const numbers = existingSKUs.map((sku) => {
        const match = sku.match(/LOG-\d{4}-(\d+)/);
        return match ? parseInt(match[1], 10) : 0;
      });
      nextNumber = Math.max(...numbers) + 1;
    }

    return `LOG-${year}-${String(nextNumber).padStart(3, '0')}`;
  };

  const updateField = (field: string, value: string) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const showImageSourcePicker = () => {
    if (Platform.OS === 'ios') {
      ActionSheetIOS.showActionSheetWithOptions(
        {
          options: ['Annulla', 'Galleria Foto', 'Scatta Foto', 'Sfoglia File'],
          cancelButtonIndex: 0,
          title: 'Seleziona Origine Immagine',
          message: 'Scegli da dove importare le immagini',
        },
        (buttonIndex) => {
          if (buttonIndex === 1) pickImages();
          else if (buttonIndex === 2) takePhoto();
          else if (buttonIndex === 3) pickFromFiles();
        }
      );
    } else {
      // Android - use Alert as ActionSheet
      Alert.alert(
        'Seleziona Origine Immagine',
        'Scegli da dove importare le immagini',
        [
          { text: 'Galleria Foto', onPress: pickImages },
          { text: 'Scatta Foto', onPress: takePhoto },
          { text: 'Sfoglia File', onPress: pickFromFiles },
          { text: 'Annulla', style: 'cancel' },
        ]
      );
    }
  };

  const pickImages = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permesso Negato', 'Abilita accesso alla galleria nelle impostazioni');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      allowsMultipleSelection: true,
      quality: 0.8,
      selectionLimit: 10 - images.length,
    });

    if (!result.canceled) {
      const newImages = await toWebFormat(result.assets.map((asset) => asset.uri)); // 26/11: WebP subito
      setImages((prev) => [...prev, ...newImages].slice(0, 10));
    }
  };

  const pickFromFiles = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'image/*',
        multiple: true,
        copyToCacheDirectory: true,
      });

      if (!result.canceled && result.assets) {
        const newImages = await toWebFormat(result.assets.map((asset) => asset.uri)); // 26/11: WebP subito
        setImages((prev) => [...prev, ...newImages].slice(0, 10));
      }
    } catch (error) {
      console.error('Error picking files:', error);
      Alert.alert('Errore', 'Impossibile selezionare i file');
    }
  };

  const takePhoto = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permesso Negato', 'Abilita accesso alla fotocamera nelle impostazioni');
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      quality: 0.8,
    });

    if (!result.canceled) {
      const [photo] = await toWebFormat([result.assets[0].uri]); // 26/11: WebP subito
      setImages((prev) => [...prev, photo].slice(0, 10));
    }
  };


  const [isSubmitting, setIsSubmitting] = useState(false);
  // ACC1 (ticket 32): «Aggiungi all'Inventario» spento col motivo per un ruolo che non aggiunge (blocco a sé)
  const addPerm = usePermission('aggiungere');

  // Valori dei campi personalizzati: quelli scritti più il minimo dei contatori visibili non toccati, che è il valore
  // vero e si salva (VAL, CAM-F3), e il valore predefinito dei campi che ne hanno uno (EDC). Calcolato a ogni disegno,
  // così vale anche dopo lo svuotamento (D22) e quando i campi arrivano dopo la schermata.
  const visibleCustom = getVisibleFields()
    .filter((f) => f.type === 'custom')
    .map((f) => customFields.find((cf) => cf.id === f.id))
    .filter((cf): cf is NonNullable<typeof cf> => !!cf);
  const values: Record<string, any> = { ...initialValues(visibleCustom), ...customFieldValues };

  const handleSubmit = () => {
    if (isSubmitting) return;
    if (!addPerm.allowed) return; // ACC1: il motivo è scritto sopra il pulsante

    // D23: lo SKU vuoto si genera da solo al salvataggio (come dicono il suggerimento e la nota)
    // C1: il tipo di pelle è facoltativo (un prodotto che non è una pelliccia non ne ha uno)
    if (!formData.location) {
      Alert.alert('Campi obbligatori', 'Compila almeno la Posizione');
      return;
    }

    // Quantità scritta ma non valida: si dice, non si crea un pezzo unico al suo posto (M03)
    if (qtyText.trim() && parseQty(qtyText) === undefined) {
      Alert.alert('Quantità non valida', 'Scrivi un numero maggiore o uguale a zero, per esempio 12 o 2,5. Vuota = pezzo unico.');
      return;
    }
    if (qtyText.trim() && parseMinStock(minText) === null) {
      Alert.alert('Scorta minima non valida', 'Scrivi un numero maggiore o uguale a zero, per esempio 5 o 2,5. Vuota = nessun avviso.');
      return;
    }

    // D24: anche i campi personalizzati segnati come obbligatori
    // 31/11: anche le voci Base segnate «Obbligatorio» nel Layout Builder
    const baseValues: Record<string, unknown> = {
      images: images.length ? images : undefined, sku: formData.sku, furType: formData.furType, location: formData.location,
      folder: formData.libraryId, purchasePrice: formData.purchasePrice, sellPrice: formData.sellPrice, length: formData.length,
      width: formData.width, weight: formData.weight, height: formData.height, technicalNotes: formData.technicalNotes,
      stock: qtyText, shelf: shelfId,
    };
    const missing = missingRequiredFields(getVisibleFields(), customFields, values, baseValues);
    if (missing.length > 0) {
      setFlagged({ missing: missing.map((f) => f.id), wrong: [] });
      Alert.alert('Campi obbligatori', `Compila anche: ${missing.map((f) => f.name).join(', ')}`);
      return;
    }
    // VAL (CAM-F2): i numeri si salvano come numero; un testo che non è un numero si dice
    const wrong = invalidNumberFields(customFields, values);
    if (wrong.length > 0) {
      setFlagged({ missing: [], wrong: wrong.map((f) => f.id) });
      Alert.alert('Numero non valido', `Scrivi un numero in: ${wrong.map((f) => f.name).join(', ')} (per esempio 12,5).`);
      return;
    }
    setFlagged(NO_FLAGS);

    // S3: con il blocco non si salva nulla; il tocco sulla proposta salva nel posto proposto
    if (loadCheck?.level === 'blocco') {
      load.show({ check: loadCheck, onUse: (p) => confirmPhotos({ location: p.locationId, shelfId: p.shelfId ?? '' }) });
      return;
    }
    confirmPhotos();
  };

  /** `place`: il posto proposto dalla finestra del blocco (S3); senza, quelli scelti nel modulo. */
  const confirmPhotos = (place?: { location: string; shelfId: string }) => {
    if (images.length === 0) {
      Alert.alert('Attenzione', 'Aggiungi almeno una foto del prodotto', [
        { text: 'Continua Senza Foto', onPress: () => submitProduct(place) },
        { text: 'Aggiungi Foto', style: 'cancel' },
      ]);
      return;
    }

    submitProduct(place);
  };

  const submitProduct = async (place?: { location: string; shelfId: string }) => {
    const location = place?.location ?? formData.location; // S3
    const savedShelf = place ? place.shelfId : chosenShelf; // S3
    setIsSubmitting(true);
    try {
      const finalSKU = formData.sku.trim() || generateSKU();

      // GS1 Digital Link generation
      let gs1DigitalLink: string | undefined;
      if (gs1Config.baseUrl) {
        // Il lotto è il testo del campo: per una scelta il nome dell'opzione, non il suo id (VAL)
        const lotField = gs1Config.enableLotto && gs1Config.lottoFieldId ? customFields.find((f) => f.id === gs1Config.lottoFieldId) : undefined;
        const lotRaw = gs1Config.enableLotto && gs1Config.lottoFieldId ? values[gs1Config.lottoFieldId] : undefined;
        const lottoValue = lotField && isChoiceField(lotField)
          ? valueText(lotField, lotRaw, { options: optionsOf(lotField) }) || undefined
          : lotRaw?.toString();
        gs1DigitalLink = generateGS1DigitalLink(
          gs1Config,
          finalSKU,
          products.length,
          lottoValue,
        );
      }

      const qty = qtyText.trim() ? parseQty(qtyText) : undefined;
      const minStock = qty != null ? parseMinStock(minText) : undefined;
      const height = parseNumber(formData.height); // S2 (ticket 14)
      const added = addProduct({
        sku: finalSKU,
        furType: formData.furType,
        location,
        status: 'available',
        ...(qty != null && { unit }),
        ...(minStock != null && { minStock }),
        ...(savedShelf && { shelfId: savedShelf }), // con la quantità il contesto lo mette nella chiave della giacenza
        images, // senza foto resta vuoto: le schermate mostrano un riquadro (D18, prima un'immagine d'esempio da internet)
        purchasePrice: parseNumber(formData.purchasePrice),
        sellPrice: parseNumber(formData.sellPrice),
        length: parseNumber(formData.length),
        width: parseNumber(formData.width),
        weight: parseNumber(formData.weight),
        ...(height != null && { height }), // S2: senza altezza il campo non c'è
        technicalNotes: formData.technicalNotes || undefined,
        libraryId: formData.libraryId || undefined,
        gs1DigitalLink,
        // VAL: scelte con l'id dell'opzione, numeri come numero (un numero vuoto non si salva), contatori col minimo
        customData: Object.keys(values)
          .filter((fieldId) => visibleCustom.some((cf) => cf.id === fieldId)) // solo i campi del modulo
          .map(fieldId => {
            const field = customFields.find(f => f.id === fieldId);
            if (!field) return null;
            const saved = savedValue(field, values[fieldId]);
            return saved.ok && saved.value !== undefined ? { value: saved.value, fieldSnapshot: field } : null;
          }).filter(Boolean) as any,
      }, qty != null ? { qty } : undefined);
      if (!added) {
        setIsSubmitting(false);
        Alert.alert('Quantità non valida', 'Il prodotto non è stato aggiunto: controlla la quantità.');
        return;
      }

      // Small delay to prevent double tapping and allow UI update
      await new Promise(resolve => setTimeout(resolve, 500));

      Alert.alert(
        'Prodotto Aggiunto',
        `${formData.sku || finalSKU} è stato aggiunto all'inventario`,
        tagOffer.withTagOffer(finalSKU, [
          {
            text: 'OK',
            onPress: () => {
              // Reset form
              setFormData({
                sku: '',
                furType: '',
                location: '',
                purchasePrice: '',
                sellPrice: '',
                length: '',
                width: '',
                weight: '',
                height: '', // S2
                technicalNotes: '',
                libraryId: '',
              });
              setImages([]);
              setCurrentImageIndex(0);
              setQtyText('');
              setUnit(DEFAULT_UNIT);
              setMinText('');
              setShelfId('');
              // D22: si svuotano anche i campi personalizzati, così il prodotto successivo non eredita i valori
              setCustomFieldValues({});
              setIsSubmitting(false);
              router.push('/(tabs)');
            },
          },
        ])
      );
    } catch (error) {
      setIsSubmitting(false);
      Alert.alert('Errore', 'Si è verificato un errore durante il salvataggio');
    }
  };

  // Map location IDs to display objects
  const locationOptions = locations.map(loc => ({
    id: loc.id,
    label: loc.label,
    color: loc.color,
  }));

  // MOD1 (ticket 24): le voci del modulo salvato con lo stesso disegnatore di Modifica e dell'anteprima del Modulo
  const visibleFields = getVisibleFields();
  const formCtx: FormFieldContext = {
    mode: 'add',
    items: layout.fields,
    customFields,
    formData,
    updateField: (key, value) => updateField(key, value),
    values,
    setValue: (fieldId, value) => setCustomFieldValues(prev => ({ ...prev, [fieldId]: value })),
    furTypes,
    locations: locationOptions,
    libraries,
    tileWidth,
    flagged,
    generateSKU,
    // 31/11: Magazzino (quantità, unità, scorta, scaffale) è una voce del modulo: si sposta e si toglie nel Layout Builder
    renderStock: () => (
    <View style={[styles.stockBlock, { marginTop: 0 }]}>
                <View style={[styles.section, styles.sectionItem]}>
                  <Text style={styles.sectionTitle}>Magazzino</Text>
                </View>
                <View>
                  <Text style={styles.label}>Quantità</Text>
                  <View style={styles.inputBox}>
                    <AppIcon name="inventory" size={18} color={t.colors.fieldIcon} />
                    <TextInput
                      style={styles.inputText}
                      placeholder="Vuota = pezzo unico"
                      placeholderTextColor={t.colors.placeholder}
                      keyboardType="numeric"
                      value={qtyText}
                      onChangeText={setQtyText}
                      accessibilityLabel="Quantità"
                    />
                    <Text style={styles.unit}>{unit}</Text>
                  </View>
                  <Text style={styles.stockHint}>
                    Con una quantità il prodotto diventa articolo a quantità: la giacenza parte da qui, nella posizione scelta.
                  </Text>
                </View>
                <View>
                  <Text style={styles.label}>Unità</Text>
                  <View style={styles.chipWrap}>
                    {UNITS.map((u) => {
                      const active = unit === u;
                      return (
                        <Pressable
                          key={u}
                          style={[styles.chip, styles.chipSmall, active && styles.chipActive]}
                          onPress={() => setUnit(u)}
                          accessibilityLabel={`Unità ${u}`}
                        >
                          {active && <GradientFill gradient={t.gradients.chipActive} style={{ borderRadius: t.radius.chip }} />}
                          <Text style={[styles.chipText, styles.chipTextSmall, active && styles.chipTextActive]}>{u}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
                {qtyText.trim() ? (
                  <View>
                    <Text style={styles.label}>Scorta minima</Text>
                    <View style={styles.inputBox}>
                      <AppIcon name="warning" size={18} color={t.colors.fieldIcon} />
                      <TextInput
                        style={styles.inputText}
                        placeholder="Vuota = nessun avviso"
                        placeholderTextColor={t.colors.placeholder}
                        keyboardType="numeric"
                        value={minText}
                        onChangeText={setMinText}
                        accessibilityLabel="Scorta minima"
                      />
                      <Text style={styles.unit}>{unit}</Text>
                    </View>
                    <Text style={styles.stockHint}>
                      Sotto questa quantità il prodotto finisce tra quelli che richiedono attenzione.
                    </Text>
                  </View>
                ) : null}
          </View>
    ),
    // 31/11: Scaffale è una voce del modulo (grandezza e posto nel Layout Builder); c'è se la posizione ne ha
    // Scaffale (S1a): se la posizione scelta ne ha di adatti; con una quantità (S1b) la giacenza parte da lì
    // 31/11: lo Scaffale si vede sempre (era nascosto se la posizione non ne aveva): senza scaffali lo dice e porta a crearli
    renderShelf: (shelfBleed?: number) => (
                  <View>
                    <Text style={styles.label}>Scaffale</Text>
                    {shelfChoices.length > 0 ? (
                      <>
                        <ShelfPicker shelves={shelfChoices} categories={libraries} value={chosenShelf} onChange={setShelfId} bleed={shelfBleed} fillOf={(sh) => fillLevel(sh, shelfLoad(sh, products))} />
                        <Text style={styles.stockHint}>
                          {qtyText.trim()
                            ? 'Facoltativo: la quantità iniziale va sullo scaffale scelto, generico o della categoria scelta.'
                            : 'Facoltativo: gli scaffali di questa posizione generici o della categoria scelta.'}
                        </Text>
                      </>
                    ) : (
                      <Pressable onPress={() => router.push('/settings/shelves')} accessibilityRole="button" style={[styles.inputBox, { justifyContent: 'space-between', height: 'auto', minHeight: 52, paddingVertical: 8 }]}>
                        <Text style={[styles.stockHint, { flex: 1 }]} numberOfLines={4}>
                          {!formData.location ? 'Scegli prima la posizione.'
                            : otherShelves.length ? `Gli scaffali di questa posizione sono per la categoria ${[...new Set(otherShelves.map((x) => shelfKind(x, libraries)))].join(', ')}: scegli la categoria.`
                              : 'Questa posizione non ha scaffali: tocca per crearli.'}
                        </Text>
                        {formData.location && !otherShelves.length ? <AppIcon name="add-circle-outline" size={20} color={t.colors.accentInk} /> : null}
                      </Pressable>
                    )}
                    {/* S3 (31/11 sotto lo Scaffale): «Rex sarà pieno all'85%», con «Usa …» se c'è un posto più libero; al
                        salvataggio uno scaffale pieno blocca e propone un altro posto */}
                    <LoadNotice
                      showBlock
                      check={loadCheck}
                      onUseProposal={(p) => { if (p.locationId !== formData.location) updateField('location', p.locationId); setShelfId(p.shelfId ?? ''); }}
                    />
                  </View>
    ),
    renderImages: (size) => (
      <>
        <Text style={styles.label}>
          Foto prodotto <Text style={styles.labelMuted}>{images.length}/10</Text>
        </Text>
        {/* Galleria (GAL): la miniatura porta alla foto; Sposta, principale ed Elimina valgono per la foto scelta
            (prima il cestino su ogni foto cancellava quella che si vedeva, CSV-G1) */}
        <PhotoGallery
          variant="modulo"
          images={images}
          index={currentImageIndex}
          onIndexChange={setCurrentImageIndex}
          width={Math.floor(imageWidth * (size === 'small' ? 0.32 : size === 'medium' ? 0.48 : size === 'large' ? 0.65 : 1))}
          height={280}
          edit={{ onChange: (next, index) => { setImages(next.images); setCurrentImageIndex(index); } }}
          thumbnails
          thumbnailsExtra={images.length < 10 && (
            <Pressable style={styles.photoAdd} onPress={showImageSourcePicker}>
              <AppIcon name="add-a-photo" size={26} color={t.colors.accentInk} />
              <Text style={styles.photoAddText}>Importa</Text>
            </Pressable>
          )}
        />
      </>
    ),
  };

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.container}>
      <Backdrop />
      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 20}
      >
        <ScrollView
          contentContainerStyle={{
            paddingHorizontal: t.spacing.screenPadding,
            paddingBottom: insets.bottom + 24,
          }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.headerTitle}>Aggiungi prodotto</Text>
            <Pressable
              onPress={() => setModelsOpen(true)}
              accessibilityRole="button"
              accessibilityLabel={`Modello del modulo: ${formModels.active?.name ?? ''}`}
              hitSlop={8}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 16, borderWidth: 1, borderColor: t.colors.accentInk }}
            >
              <AppIcon name="dashboard-customize" size={18} color={t.colors.accentInk} />
              <Text style={{ color: t.colors.accentInk, fontWeight: '600' }} numberOfLines={1}>{formModels.active?.name ?? 'Modello'}</Text>
              <AppIcon name="expand-more" size={18} color={t.colors.accentInk} />
            </Pressable>
          </View>

          {/* Dynamic Form Fields - Rendered based on Layout Configuration */}
          <ProductFormRows items={visibleFields} ctx={formCtx} />

          {load.sheet}

          {/* Submit Button */}
          <PermissionNote text={addPerm.reason} style={{ marginTop: 16, marginBottom: 0 }} />
          <Dimmed off={!addPerm.allowed}>
          <Pressable
            style={[styles.primaryButton, styles.submitButton, isSubmitting && styles.submitButtonDisabled]}
            onPress={handleSubmit}
            disabled={isSubmitting}
          >
            {!isSubmitting && <GradientFill gradient={t.gradients.button} style={{ borderRadius: t.radius.button }} />}
            <AppIcon name="check-circle" size={20} color={isSubmitting ? t.colors.textSecondary : t.colors.onButton} />
            <Text style={styles.primaryButtonText}>
              {isSubmitting ? 'Salvataggio...' : "Aggiungi all'Inventario"}
            </Text>
          </Pressable>
          </Dimmed>

          <Text style={styles.footNote}>
            <Text style={styles.required}>*</Text> Campi obbligatori: Posizione (SKU auto-generato se vuoto)
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>

      {tagOffer.sheet}
      <ModelPickerSheet visible={modelsOpen} onClose={() => setModelsOpen(false)} onManage={() => router.push('/settings/layout-builder')} />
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
  // Campi del layout in righe che vanno a capo: 12 px tra le colonne, 16 tra le righe
  dynamicFieldsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: 12,
    rowGap: 16,
    paddingTop: 4,
    marginBottom: 24,
  },
  // Titolo di sezione: 24 px sopra (16 della riga + 8)
  sectionItem: {
    width: '100%',
    marginTop: 8,
  },
  stockBlock: {
    marginTop: 16,
    gap: 16,
  },
  stockHint: {
    marginTop: 6,
    fontSize: 12,
    lineHeight: 16,
    color: t.colors.textSecondary,
  },
  submitButton: {
    height: 54,
  },
  submitButtonDisabled: {
    backgroundColor: t.colors.border,
    opacity: 0.7,
  },
  footNote: {
    fontSize: 12,
    lineHeight: 17,
    color: t.colors.textSecondary,
    textAlign: 'center',
    marginTop: 10,
  },
}));
