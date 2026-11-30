// Forma del modulo (layout di Aggiungi, Modifica e Scheda) e modulo predefinito. Spostati qui da `LayoutContext` (MOD1,
// ticket 24) perché le funzioni pure di `utils/layoutOrder.ts` e i test li usano senza il contesto React.
// Vincoli 1-3 di map-3: la `version` resta 4, gli id non si rinumerano, i moduli per categoria stanno qui (`byCategory`).
import { LATE_BASE_FIELD_IDS } from '../utils/templateFields';

export type FieldSize = 'small' | 'medium' | 'large' | 'full'; // 33%, 50%, 67% (31/11), 100%

export interface LayoutField {
    id: string;           // e.g. 'sku', 'furType', 'field_xxx' (custom), 'section_xxx'
    type: 'base' | 'custom' | 'section';
    size: FieldSize;
    visible: boolean;
    label?: string; // For section headers or overriding base labels
    icon?: string; // Custom icon override
    /** MOD2: sezione che in Aggiungi parte chiusa (facoltativa: assente = aperta come prima). */
    collapsed?: boolean;
    /** MOD2: voce che sta anche nel gruppo «Essenziale» in cima ad Aggiungi (facoltativa). */
    pinned?: boolean;
    /** MCAT (ticket 25): obbligatorio in questo modulo; assente = vale l'obbligatorio del campo. */
    required?: boolean;
}

export interface LayoutConfig {
    fields: LayoutField[];
    version: number;
    /** S2: campi Base nati dopo già proposti a questo layout (`withLateBaseFields`): tolti dall'utente non tornano. */
    lateFields?: string[];
    /** MCAT (ticket 25): modulo di una categoria (id della categoria); assente = quello della principale, poi `fields`. */
    byCategory?: Record<string, LayoutField[]>;
    /** MSET (ticket 31): modello di settore applicato al modulo di una categoria (solo per mostrarne il nome). */
    templateOf?: Record<string, string>;
}

/** Versione del layout: **non si alza** (vincolo 1 di map-3: prima un aumento sostituiva il modulo dell'utente). */
export const LAYOUT_VERSION = 4;

// Default layout configuration with predefined sections
export const DEFAULT_LAYOUT: LayoutConfig = {
    fields: [
        // Foto prima di tutto
        { id: 'images', type: 'base', size: 'full', visible: true },

        // Sezione Dati Prodotto
        { id: 'section_prodotto', type: 'section', size: 'full', visible: true, label: 'DATI PRODOTTO' },
        { id: 'sku', type: 'base', size: 'full', visible: true },
        { id: 'furType', type: 'base', size: 'full', visible: true },
        { id: 'location', type: 'base', size: 'medium', visible: true },
        { id: 'folder', type: 'base', size: 'medium', visible: true },
        { id: 'shelf', type: 'base', size: 'full', visible: true },

        // Sezione Dati Economici
        { id: 'section_economici', type: 'section', size: 'full', visible: true, label: 'DATI ECONOMICI' },
        { id: 'purchasePrice', type: 'base', size: 'medium', visible: true },
        { id: 'sellPrice', type: 'base', size: 'medium', visible: true },

        // Sezione Misure
        { id: 'section_misure', type: 'section', size: 'full', visible: true, label: 'MISURE' },
        { id: 'length', type: 'base', size: 'small', visible: true },
        { id: 'width', type: 'base', size: 'small', visible: true },
        { id: 'weight', type: 'base', size: 'small', visible: true },
        // S2 (ticket 14): «Altezza» in fondo alle misure; nei layout salvati prima la mette `withLateBaseFields`
        { id: 'height', type: 'base', size: 'small', visible: true },

        // Sezione Note
        { id: 'section_note', type: 'section', size: 'full', visible: true, label: 'NOTE' },
        { id: 'technicalNotes', type: 'base', size: 'full', visible: true },
        // 31/11: Magazzino (quantità, unità di misura, scorta minima, scaffale) è una voce del modulo
        { id: 'stock', type: 'base', size: 'full', visible: true },
    ],
    version: LAYOUT_VERSION, // Fix sku full per banda nera in Add
    lateFields: [...LATE_BASE_FIELD_IDS], // S2: l'Altezza c'è già qui sopra
};

// Titoli delle sezioni predefinite con l'iniziale maiuscola (ritocco del ticket 08), solo quando si mostrano: i dati
// salvati non cambiano e i titoli scritti dall'utente restano come li ha scritti. Ardesia li rimette in maiuscolo
// con `textTransform` del suo tema.
const DEFAULT_SECTION_LABELS: Record<string, string> = {
    'DATI PRODOTTO': 'Dati prodotto',
    'DATI ECONOMICI': 'Dati economici',
    'MISURE': 'Misure',
    'NOTE': 'Note',
};

export function sectionLabel(label: string | undefined): string {
    return (label && DEFAULT_SECTION_LABELS[label]) || label || '';
}
