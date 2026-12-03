// FurInventory Pro - Type Definitions

export interface Product {
  id: string;
  sku: string;
  furType: string;
  location: string;
  status: 'available' | 'sold' | 'archived';
  images: string[];
  /** Private Google Drive links created for photo backup; kept separate from local image sources. */
  backupImageLinks?: string[];
  /** Organization-scoped private Supabase Storage paths, aligned with `images`. */
  storageImagePaths?: string[];
  /** Storage object paths for custom document/image fields, keyed by custom field id. */
  storageCustomDataPaths?: Record<string, string[]>;
  /** Private Drive backup links for custom document/image fields, keyed by custom field id. */
  backupCustomDataLinks?: Record<string, string[]>;
  purchasePrice?: number;
  sellPrice?: number;
  length?: number;
  width?: number;
  weight?: number;
  /** Altezza in cm (S2, ticket 14), facoltativa: con lunghezza e larghezza dà il volume per gli scaffali. */
  height?: number;
  productionDate?: string;
  technicalNotes?: string;
  customData: ProductCustomData[];
  createdAt: string;
  updatedAt: string;
  lastScannedAt?: string;
  soldAt?: string;
  deletedAt?: string;
  /** ID of the library/folder this product belongs to (slug format for Google Sheets) */
  libraryId?: string;
  /** GS1 Digital Link URI generated at save time */
  gs1DigitalLink?: string;
  /** Whether the product is marked as fragile */
  isFragile?: boolean;
  /** Unità di misura degli articoli a quantità («pz», «kg», «m», «l», «conf.»). M02, ticket 01. */
  unit?: string;
  /**
   * Giacenza per posizione (id posizione → quantità, fino a 3 decimali). C'è solo negli articoli a quantità:
   * i prodotti senza `stock` sono pezzi unici. Si legge con `stockOf` e si scrive solo con `applyMovement`
   * (`utils/stock.ts`). La posizione principale (`location`) resta anche a 0.
   */
  stock?: Record<string, number>;
  /** Scorta minima per l'avviso di riordino (ticket 05). */
  minStock?: number;
  /**
   * Scaffale dentro la posizione (S1a, ticket 13): id di `utils/shelves.ts`, facoltativo e **solo per i pezzi unici**.
   * Si legge con `productShelfId` (uno scaffale che non torna si ignora) e si scrive passando da `keptShelfId`.
   */
  shelfId?: string;
  /**
   * Modulo con cui il prodotto è nato in Aggiungi (31/11, richiesta dell'utente): modello scelto allora e copia delle
   * sue voci visibili. Modifica disegna questo, qualunque modello sia attivo adesso; Modifica non lo riscrive mai.
   * Assente nei prodotti salvati prima: `utils/productForm.ts` sceglie il modulo più vicino.
   */
  form?: ProductForm;
}

/** Copia del modulo salvata col prodotto (`utils/productForm.ts`). */
export interface ProductForm {
  modelId?: string;
  modelName?: string;
  fields: import('../constants/layout').LayoutField[];
}

export interface ProductCustomData {
  value: any;
  fieldSnapshot: CustomField;
}

export type FieldUIType = 'grid' | 'stepper' | 'segmented' | 'text' | 'gps-link' | 'date' | 'images' | 'picker' | 'modal_list' | 'document';

/** Chi ha fatto un evento (ACC1): istantanea del profilo di questo telefono quando l'evento nasce. Facoltativo: gli
 *  eventi di prima non ce l'hanno e restano così (nessuna riscrittura). */
export interface EventAuthor {
  /** id del profilo del telefono (`device:v1:profile`), per riconoscere i telefoni quando gli eventi viaggeranno (RETE2a) */
  id: string;
  /** nome dell'operatore, se scritto */
  name?: string;
  /** nome del telefono («Banco 1»), se scritto */
  device?: string;
  /** 3/12: id della persona nella chat del team, per mostrare la sua foto in Cronologia (assente prima della chat) */
  peer?: string;
}

export interface TimelineEvent {
  id: string;
  productId: string;
  type: 'created' | 'moved' | 'modified' | 'sold' | 'scanned' | 'photo_added' | 'deleted' | 'restored' | 'stock';
  timestamp: string;
  /** ACC1: chi l'ha fatto; assente negli eventi di prima («—» in Cronologia) */
  author?: EventAuthor;
  details: {
    from?: string;
    to?: string;
    field?: string;
    oldValue?: any;
    newValue?: any;
    finalPrice?: number;
    photoCount?: number;
    changes?: string[];
    // Movimenti di magazzino (`type: 'stock'`, ticket 02): `qty` sempre positiva, tolta da `from` e/o
    // aggiunta a `to`; `before`/`after` = giacenza totale. Per la vendita `finalPrice` è il prezzo per unità.
    // `contactId` (M10): fornitore o cliente di un carico o di uno scarico, id di `utils/contacts.ts`.
    movement?: MovementKind;
    qty?: number;
    reason?: MovementReason;
    note?: string;
    before?: number;
    after?: number;
    contactId?: string;
  };
}

export type MovementKind = 'carico' | 'scarico' | 'trasferimento' | 'rettifica';
export type MovementReason = 'iniziale' | 'acquisto' | 'reso' | 'vendita' | 'uso_interno' | 'danno' | 'conta' | 'altro';

export interface Library {
  id: string;
  name: string;
  icon: string;
  fields: CustomField[];
  createdAt: string;
}

export interface CustomField {
  id: string;
  name: string;
  /** `boolean` = Sì/No (EDC, ticket 23): si salva `true` o `false`. */
  type: 'number' | 'currency' | 'date' | 'text_short' | 'text_long' | 'images' | 'single_choice' | 'multi_choice' | 'document' | 'boolean';
  uiType: FieldUIType;
  dataset?: any;
  unit?: string;
  icon?: string;
  options?: any[];
  required: boolean;
  order: number;
  isSystem?: boolean;
  deletedAt?: string;

  // Advanced Inteligence Features
  isBarcode?: boolean; // If true, show barcode scanner button
  linkTo?: 'locations' | 'libraries' | 'furType'; // Dynamically link options to app libraries

  // EDC (ticket 23): tutte facoltative, un campo senza si disegna e si legge come prima (`utils/fieldValues.ts`).
  /** Come si compila, oltre a quello che dicono `type` e `uiType`: «Scelgo o scrivo» (scelta singola) o «Ruota» (numero,
   *  limiti e passo in `dataset` come il contatore; `uiType` resta `text`). */
  input?: 'choose_or_write' | 'wheel' | 'code';
  /** Campo «codice» (27/11, `input: 'code'` su un testo breve): il campo crea il codice (prefisso + cifre) o lo legge, e
   *  lo mostra come QR o codice a barre (Code 128). Il valore salvato resta il testo del codice. */
  code?: { kind: 'qr' | 'barcode'; prefix?: string; digits?: number };
  /** Come si vede una scelta, oltre a riquadri ed elenco dal basso: binario orizzontale (`chips`), a capo (`wrap`),
   *  elenco verticale (`list`) con `uiType` `grid`; menu a tendina (`dropdown`) e ruota (`wheel`) con `uiType`
   *  `picker`, così tornando indietro il campo si disegna ancora. Nei campi Base Posizione e Tipo di pelle: assente =
   *  binario orizzontale. */
  look?: 'chips' | 'wrap' | 'list' | 'dropdown' | 'wheel';
  /** Valore proposto in Aggiungi, nella forma salvata (testo, numero, `true`/`false`, id dell'opzione). */
  defaultValue?: string | number | boolean;
  /** Il valore si vede anche nella card dell'Inventario (al massimo 2 campi, `cardFields`). */
  showInCard?: boolean;
}

export interface Alert {
  id: string;
  productId: string;
  /** `low_stock`: articolo a quantità sotto la scorta minima (M06, ticket 05). */
  type: 'dormant' | 'promotion_suggestion' | 'low_stock';
  message: string;
  createdAt: string;
  updatedAt?: string;
  dismissed: boolean;
}
