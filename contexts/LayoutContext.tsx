// FurInventory Pro - Layout Context
// Il modulo (layout) di Aggiungi, Modifica e Scheda. MOD1 (ticket 24): il contesto ha **il modulo salvato**; la scheda
// Modulo lavora su una bozza sua e lo cambia solo con «Salva» (`saveLayoutConfig`), così nulla vale in Aggiungi senza
// salvare (P12, CAM-L1). Un layout con una `version` vecchia si migra, non si sostituisce (CAM-L11); Posizione si legge
// sempre visibile (CAM-L3). Le chiavi che il codice non conosce restano.
import React, { createContext, useContext, useState, useEffect, ReactNode, useRef, useMemo } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuth } from './AuthContext';
import { useShared } from '../src/services/sync/useShared';
import { appendLayoutFields } from '../utils/templateFields';
import { hideBaseTwins, readLayout, withRequiredVisible } from '../utils/layoutOrder';
import { useCustomFields } from './CustomFieldsContext';
import { DEFAULT_LAYOUT, type FieldSize, type LayoutConfig, type LayoutField } from '../constants/layout';

export { DEFAULT_LAYOUT, sectionLabel } from '../constants/layout';
export type { FieldSize, LayoutConfig, LayoutField } from '../constants/layout';

const STORAGE_KEY = 'furinventory_layout_config';
/** 3/12: il layout è stato salvato dal costruttore dopo la regola dei «doppioni» (vedi `hideBaseTwins`) */
const TWINS_DECIDED = 'twins@5';

// Context Interface
interface LayoutContextType {
    /** Il modulo salvato. */
    layout: LayoutConfig;
    loading: boolean;
    /** Salva il modulo intero (la bozza della scheda Modulo, «Ripristina»): l'unico modo di cambiarlo, con `appendToLayout`. */
    saveLayoutConfig: (next: LayoutConfig) => Promise<void>;
    /** Campi nuovi e modelli: in fondo al modulo **salvato**, salvato subito (CAM-L2: non tocca la bozza). */
    appendToLayout: (ids: string[], size?: FieldSize, baseIds?: string[]) => Promise<LayoutField[]>;
    getVisibleFields: () => LayoutField[];
    /** Solo per i residui di `app/` (expo-router, non più usati): cambiano il modulo in memoria come prima di MOD1. */
    updateFieldOrder: (fields: LayoutField[]) => void;
    updateFieldSize: (fieldId: string, size: FieldSize) => void;
    toggleFieldVisibility: (fieldId: string) => void;
    addFieldToLayout: (field: LayoutField) => void;
    removeFieldFromLayout: (fieldId: string) => void;
    applyTemplate: (templateFields: LayoutField[]) => void;
    addSectionHeader: (label: string) => void;
    removeSectionHeader: (sectionId: string) => void;
    updateSectionLabel: (sectionId: string, label: string) => void;
    updateFieldIcon: (fieldId: string, icon: string) => void;
    saveLayout: () => Promise<void>;
}

const LayoutContext = createContext<LayoutContextType | undefined>(undefined);

export function LayoutProvider({ children }: { children: ReactNode }) {
    const { organizationId } = useAuth();
    const [layout, setLayout] = useState<LayoutConfig>(DEFAULT_LAYOUT);
    const [loading, setLoading] = useState(true);
    const layoutRef = useRef(layout);
    layoutRef.current = layout;

    // Rete del team (NET1): il layout della scheda prodotto è condiviso (un oggetto unico)
    useShared('layout', layout, setLayout, !!organizationId && !loading, (v) => {
        if (organizationId) AsyncStorage.setItem(`${STORAGE_KEY}:${organizationId}`, JSON.stringify(v)).catch(() => undefined);
    });

    // Load saved layout on mount
    useEffect(() => {
        if (organizationId) loadLayout();
        else { setLayout(DEFAULT_LAYOUT); setLoading(false); }
    }, [organizationId]);

    const loadLayout = async () => {
        try {
            if (!organizationId) return;
            const stored = await AsyncStorage.getItem(`${STORAGE_KEY}:${organizationId}`);
            if (stored) setLayout(readLayout(JSON.parse(stored)));
        } catch (error) {
            console.error('Error loading layout:', error);
        } finally {
            setLoading(false);
        }
    };

    const saveLayoutConfig = async (next: LayoutConfig) => {
        const lateFields = [...new Set([...(next.lateFields ?? []), TWINS_DECIDED])];
        const shown = { ...next, lateFields, fields: withRequiredVisible(next.fields) };
        layoutRef.current = shown;
        setLayout(shown);
        if (organizationId) await AsyncStorage.setItem(`${STORAGE_KEY}:${organizationId}`, JSON.stringify(shown));
    };

    // Mette in fondo al layout i campi che mancano e lo salva subito (campi nuovi e modelli: D12, P11).
    // Parte dal layout salvato più recente (`layoutRef`), così più chiamate di seguito non si sovrascrivono.
    const appendToLayout = async (ids: string[], size: FieldSize = 'medium', baseIds: string[] = []) => {
        const next = { ...layoutRef.current, fields: appendLayoutFields(layoutRef.current.fields, ids, size, baseIds) };
        layoutRef.current = next;
        setLayout(next);
        if (organizationId) await AsyncStorage.setItem(`${STORAGE_KEY}:${organizationId}`, JSON.stringify(next));
        return next.fields;
    };

    // 3/12: due «Altezza» (Arredamento di prima + Altezza Base): quella Base si legge nascosta (`hideBaseTwins`)
    const { customFields } = useCustomFields();
    const shownLayout = useMemo(() => {
        // dopo un «Salva» del costruttore vale la scelta dell'utente (chiave `twins@5` in `lateFields`)
        if (layout.lateFields?.includes(TWINS_DECIDED)) return layout;
        const fields = hideBaseTwins(layout.fields, customFields);
        return fields === layout.fields ? layout : { ...layout, fields };
    }, [layout, customFields]);
    const getVisibleFields = (): LayoutField[] => shownLayout.fields.filter(f => f.visible);

    // Residui di `app/` (non usati dalle schermate di `src/`)
    const edit = (fn: (fields: LayoutField[]) => LayoutField[]) => setLayout((prev) => ({ ...prev, fields: fn(prev.fields) }));
    const legacy = {
        updateFieldOrder: (fields: LayoutField[]) => edit(() => fields),
        updateFieldSize: (id: string, size: FieldSize) => edit((fs) => fs.map((f) => (f.id === id ? { ...f, size } : f))),
        toggleFieldVisibility: (id: string) => edit((fs) => fs.map((f) => (f.id === id ? { ...f, visible: !f.visible } : f))),
        addFieldToLayout: (field: LayoutField) => edit((fs) => (fs.some((f) => f.id === field.id) ? fs : [...fs, field])),
        removeFieldFromLayout: (id: string) => edit((fs) => fs.filter((f) => f.id !== id)),
        applyTemplate: (fields: LayoutField[]) => edit(() => fields),
        addSectionHeader: (label: string) => edit((fs) => [...fs, { id: `section_${Date.now()}`, type: 'section', size: 'full', visible: true, label }]),
        removeSectionHeader: (id: string) => edit((fs) => fs.filter((f) => f.id !== id)),
        updateSectionLabel: (id: string, label: string) => edit((fs) => fs.map((f) => (f.id === id ? { ...f, label } : f))),
        updateFieldIcon: (id: string, icon: string) => edit((fs) => fs.map((f) => (f.id === id ? { ...f, icon } : f))),
        saveLayout: () => saveLayoutConfig(layoutRef.current),
    };

    return (
        <LayoutContext.Provider value={{ layout: shownLayout, loading, saveLayoutConfig, appendToLayout, getVisibleFields, ...legacy }}>
            {children}
        </LayoutContext.Provider>
    );
}

export function useLayout() {
    const context = useContext(LayoutContext);
    if (context === undefined) {
        throw new Error('useLayout must be used within a LayoutProvider');
    }
    return context;
}
