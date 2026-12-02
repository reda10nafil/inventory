// FurInventory Pro - Custom Fields Context with AsyncStorage persistence
import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode, useMemo, useRef } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from './AuthContext';
import { useShared } from '../src/services/sync/useShared';
import { CustomField, FieldUIType } from '../types';
import { withSystemFieldNames } from '../utils/furTypes';
import { appendOption, fieldOptions, newOptionId, normalizeField, restoredField, type FieldOption } from '../utils/fieldValues';

const STORAGE_KEY = 'furinventory_custom_fields';

export type FieldType = CustomField['type'];

export interface CustomFieldOption {
    id: string;
    label: string;
}

export const SYSTEM_FIELDS: CustomField[] = [
    { id: 'images', name: 'Foto Prodotto', type: 'images', uiType: 'images', required: false, order: 0, isSystem: true, icon: 'add-photo-alternate' },
    { id: 'sku', name: 'SKU / Codice', type: 'text_short', uiType: 'text', required: true, order: 1, isSystem: true, icon: 'qr-code' },
    // C1: «Tipo di pelle» facoltativo (in M01 «Categoria»); la categoria è il campo `folder` (la cartella di prima)
    { id: 'furType', name: 'Tipo di pelle', type: 'text_short', uiType: 'text', required: false, order: 2, isSystem: true, icon: 'category' },
    { id: 'location', name: 'Posizione', type: 'text_short', uiType: 'text', required: true, order: 3, isSystem: true, icon: 'place' },
    { id: 'folder', name: 'Categoria', type: 'text_short', uiType: 'text', required: false, order: 4, isSystem: true, icon: 'folder' },
    // 31/11: lo Scaffale è un campo Base come Posizione e Categoria (gli scaffali si creano in Impostazioni › Scaffali)
    { id: 'shelf', name: 'Scaffale', type: 'text_short', uiType: 'text', required: false, order: 4.5, isSystem: true, icon: 'shelves' },
    { id: 'purchasePrice', name: 'Prezzo Acquisto', type: 'currency', uiType: 'text', required: false, order: 5, isSystem: true, icon: 'shopping-cart' },
    { id: 'sellPrice', name: 'Prezzo Vendita', type: 'currency', uiType: 'text', required: false, order: 6, isSystem: true, icon: 'sell' },
    { id: 'length', name: 'Lunghezza', type: 'number', uiType: 'text', required: false, order: 7, isSystem: true, icon: 'straighten', unit: 'cm' },
    { id: 'width', name: 'Larghezza', type: 'number', uiType: 'text', required: false, order: 8, isSystem: true, icon: 'straighten', unit: 'cm' },
    { id: 'weight', name: 'Peso', type: 'number', uiType: 'text', required: false, order: 9, isSystem: true, icon: 'fitness-center', unit: 'kg' },
    // S2 (ticket 14): altezza del prodotto per gli scaffali; ordine tra Peso e Note senza rinumerare i campi salvati
    { id: 'height', name: 'Altezza', type: 'number', uiType: 'text', required: false, order: 9.5, isSystem: true, icon: 'height', unit: 'cm' },
    { id: 'technicalNotes', name: 'Note Tecniche', type: 'text_long', uiType: 'text', required: false, order: 10, isSystem: true, icon: 'notes' },
];

// Default custom fields
const DEFAULT_CUSTOM_FIELDS: CustomField[] = [...SYSTEM_FIELDS];

interface CustomFieldsContextType {
    customFields: CustomField[];
    allFieldsIncludingDeleted: CustomField[];
    loading: boolean;
    addField: (field: Omit<CustomField, 'id' | 'order'>) => Promise<CustomField>;
    updateField: (id: string, updates: Partial<CustomField>) => Promise<void>;
    /** «Scelgo o scrivo» (EDC): aggiunge in fondo un'opzione col nome scritto, dopo la conferma; dà l'opzione nuova. */
    addOption: (fieldId: string, label: string) => Promise<FieldOption | undefined>;
    deleteField: (id: string) => Promise<void>;
    restoreField: (id: string) => Promise<void>;
    permanentlyDeleteField: (id: string) => Promise<void>;
    getDeletedFields: () => CustomField[];
    reorderFields: (orderedIds: string[]) => Promise<void>;
    getField: (id: string) => CustomField | undefined;
    resetToDefaults: () => Promise<void>;
    reloadFields: () => Promise<void>;
}

const CustomFieldsContext = createContext<CustomFieldsContextType | undefined>(undefined);

export function CustomFieldsProvider({ children }: { children: ReactNode }) {
    const { organizationId } = useAuth();
    const [allFields, setAllFields] = useState<CustomField[]>(DEFAULT_CUSTOM_FIELDS);
    const [loading, setLoading] = useState(true);
    const fieldsRef = useRef(allFields);
    fieldsRef.current = allFields;

    // Rete del team (NET1): i campi sono condivisi con i colleghi
    useShared('fields', allFields, setAllFields, !!organizationId && !loading, (v) => { void saveFields(v); });

    // Active (non-deleted) fields
    const customFields = useMemo(() =>
        allFields.filter(f => !f.deletedAt).sort((a, b) => a.order - b.order),
        [allFields]
    );

    // Load custom fields from AsyncStorage on mount
    useEffect(() => {
        if (organizationId) loadFields();
        else { setAllFields(DEFAULT_CUSTOM_FIELDS); setLoading(false); }
    }, [organizationId]);

    const loadFields = async () => {
        try {
            setLoading(true);
            if (!organizationId) return;
            const stored = await AsyncStorage.getItem(`${STORAGE_KEY}:${organizationId}`);
            if (stored) {
                const parsed = JSON.parse(stored);
                if (Array.isArray(parsed)) {
                    // Merge system fields that might be missing (e.g., if we add new system fields in updates)
                    const existingIds = parsed.map((p: any) => p.id);
                    const missingSystemFields = SYSTEM_FIELDS.filter(sf => !existingIds.includes(sf.id));

                    // C1: i campi di sistema salvati prima («Tipo Pelle» o «Categoria» per il tipo di pelle, «Cartella»)
                    // si leggono coi nomi nuovi, e il tipo di pelle non obbligatorio, senza riscrivere nulla
                    const merged = withSystemFieldNames([...parsed, ...missingSystemFields]);

                    // VAL (CAM-F1): le opzioni dei campi a scelta diventano la fonte, con gli id di sempre (mai
                    // rinumerati); un campo che aveva solo le etichette riceve gli id una volta, e il registro si salva
                    // solo allora (i prodotti non si toccano)
                    const normalized = merged.map(normalizeField);
                    const sorted = normalized.sort((a: CustomField, b: CustomField) => a.order - b.order);
                    fieldsRef.current = sorted;
                    setAllFields(sorted);
                    if (normalized.some((f: CustomField) => !merged.includes(f))) saveFields(sorted);
                } else {
                    setAllFields(DEFAULT_CUSTOM_FIELDS);
                    saveFields(DEFAULT_CUSTOM_FIELDS);
                }
            } else {
                setAllFields(DEFAULT_CUSTOM_FIELDS);
                saveFields(DEFAULT_CUSTOM_FIELDS);
            }
        } catch (error) {
            console.error('Error loading custom fields:', error);
        } finally {
            setLoading(false);
        }
    };

    // Save custom fields to AsyncStorage
    const saveFields = async (fields: CustomField[]) => {
        try {
            if (organizationId) await AsyncStorage.setItem(`${STORAGE_KEY}:${organizationId}`, JSON.stringify(fields));
        } catch (error) {
            console.error('Error saving custom fields:', error);
        }
    };

    // Generate unique ID
    const generateId = () => `field_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;

    // Add a new field. Parte dall'elenco più recente (`fieldsRef`), non da quello letto quando la schermata
    // è stata disegnata: chiamata più volte di seguito (i modelli) salvava solo l'ultimo campo (D12).
    const addField = useCallback(async (field: Omit<CustomField, 'id' | 'order'>) => {
        const current = fieldsRef.current;
        const newField: CustomField = {
            ...field,
            id: generateId(),
            order: current.filter(f => !f.deletedAt).length,
            isSystem: false,
        };
        const newFields = [...current, newField];
        fieldsRef.current = newFields;
        setAllFields(newFields);
        await saveFields(newFields);
        return newField;
    }, [organizationId]); // saveFields scrive nella chiave dello spazio attivo

    // Scrittura del registro dall'elenco più recente (`fieldsRef`), come `addField` (D12): chiamate di seguito non
    // perdono la modifica di quella prima (CAM-F11, VAL)
    const writeFields = async (change: (current: CustomField[]) => CustomField[]) => {
        const newFields = change(fieldsRef.current);
        fieldsRef.current = newFields;
        setAllFields(newFields);
        await saveFields(newFields);
    };

    // Update an existing field
    const updateField = useCallback(async (id: string, updates: Partial<CustomField>) => {
        await writeFields((current) => current.map((f) => (f.id === id ? { ...f, ...updates } : f)));
    }, [organizationId]);

    // Opzione nuova da «Scelgo o scrivo» (EDC): dall'elenco più recente, id nuovo (mai una posizione), gli altri restano
    const addOption = useCallback(async (fieldId: string, label: string) => {
        let created: FieldOption | undefined;
        await writeFields((current) => current.map((f) => {
            if (f.id !== fieldId) return f;
            const id = newOptionId(fieldOptions(f));
            created = { id, label: label.trim() };
            return appendOption(f, label, id);
        }));
        return created;
    }, [organizationId]);

    // Soft-delete a field (move to trash)
    const deleteField = useCallback(async (id: string) => {
        const deletedAt = new Date().toISOString();
        await writeFields((current) => current.map((f) => (f.id === id ? { ...f, deletedAt } : f)));
    }, [organizationId]);

    // Restore a soft-deleted field
    const restoreField = useCallback(async (id: string) => {
        // EDC: se la card ha già 2 campi accesi, il campo ripristinato torna senza «Mostra nella card»
        await writeFields((current) => current.map((f) => (f.id === id ? restoredField(current, f) : f)));
    }, [organizationId]);

    // Permanently delete a field
    const permanentlyDeleteField = useCallback(async (id: string) => {
        await writeFields((current) => current.filter((f) => f.id !== id));
    }, [organizationId]);

    // Get deleted fields
    const getDeletedFields = useCallback(() => {
        return allFields.filter(f => f.deletedAt && !f.isSystem);
    }, [allFields]);

    // Reorder fields
    const reorderFields = useCallback(async (orderedIds: string[]) => {
        await writeFields((current) => {
            const reordered = orderedIds.map((id, index) => {
                const field = current.find((f) => f.id === id);
                return field ? { ...field, order: index } : null;
            }).filter(Boolean) as CustomField[];
            // Keep deleted fields as-is
            const deletedFields = current.filter(f => f.deletedAt && !orderedIds.includes(f.id));
            return [...reordered, ...deletedFields];
        });
    }, [organizationId]);

    // Get field by ID
    const getField = useCallback((id: string) => {
        return allFields.find((f) => f.id === id);
    }, [allFields]);

    // Reset to defaults
    const resetToDefaults = useCallback(async () => {
        await writeFields(() => DEFAULT_CUSTOM_FIELDS);
    }, [organizationId]);

    return (
        <CustomFieldsContext.Provider
            value={{
                customFields,
                allFieldsIncludingDeleted: allFields,
                loading,
                addField,
                updateField,
                addOption,
                deleteField,
                restoreField,
                permanentlyDeleteField,
                getDeletedFields,
                reorderFields,
                getField,
                resetToDefaults,
                reloadFields: loadFields,
            }}
        >
            {children}
        </CustomFieldsContext.Provider>
    );
}

export function useCustomFields() {
    const context = useContext(CustomFieldsContext);
    if (context === undefined) {
        throw new Error('useCustomFields must be used within a CustomFieldsProvider');
    }
    return context;
}

// Che cosa contiene un campo (prima domanda dell'editor, EDC): nomi in italiano semplice (CAM-F9). «Max 100 caratteri»
// del testo breve ora è vero (`SHORT_TEXT_MAX` in `utils/fieldValues.ts`).
export const FIELD_TYPE_INFO: Record<FieldType, { label: string; icon: string; description: string }> = {
    text_short: { label: 'Testo breve', icon: 'short-text', description: 'Max 100 caratteri' },
    text_long: { label: 'Testo lungo', icon: 'notes', description: 'Note su più righe' },
    number: { label: 'Numero o misura', icon: 'pin', description: 'Con l\'unità che vuoi: cm, kg, pezzi' },
    currency: { label: 'Prezzo', icon: 'euro', description: 'Prezzi e costi in euro' },
    date: { label: 'Data', icon: 'calendar-today', description: 'Si sceglie dal calendario' },
    boolean: { label: 'Sì/No', icon: 'toggle-on', description: 'Una risposta: sì oppure no' },
    single_choice: { label: 'Scelta da un elenco', icon: 'radio-button-checked', description: 'Un valore tra quelli pronti' },
    multi_choice: { label: 'Più scelte da un elenco', icon: 'check-box', description: 'Uno o più valori tra quelli pronti' },
    images: { label: 'Foto', icon: 'collections', description: 'Fino a 10 foto' },
    document: { label: 'Documento', icon: 'description', description: 'PDF, Excel o altri file' },
};

// Re-export CustomField type from types for backward compatibility
export type { CustomField } from '../types';
