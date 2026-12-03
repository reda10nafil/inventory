// FurInventory Pro - Inventory Context
import React, { createContext, useContext, useState, useEffect, useRef, ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Product, TimelineEvent, Alert } from '../types';
import { isDormant, needsPromotion } from '../services/mockData';
import { useAuth } from './AuthContext';
import { useShelves } from './ShelvesContext';
import { useFurTypes } from './FurTypesContext';
import { useEventAuthor } from './ProfileContext';
import { supabase } from '../backend-auth/supabase/client';
import { ensureOrganizationDriveFolder, uploadDriveFile } from '../backend-auth/google/driveApi';
import { isRemote, uploadPhoto } from '../utils/photoCloud';
import { driveBackupDue, lastDriveBackup, runDriveBackup } from '../utils/driveBackup';
import { productCsvRows } from '../utils/productCsv';
import { usage } from '../utils/productRules';
import { childrenOf } from '../utils/categories';
import { describeChanges } from '../utils/productChanges';
import { countOf, editableUpdates, moveOf, movementOf, saleOf, withInitialStock, withStartingStock, type CountResult } from '../utils/inventoryOps';
import { lowStockAlert, mergeAlerts } from '../utils/alerts';
import { shelfPatch, shelvesOfCategory, withKeptShelf, withShelfRead } from '../utils/shelves';
import type { Movement, MovementError } from '../utils/stock';
import { useShared } from '../src/services/sync/useShared';
import { syncHub } from '../src/services/sync/hub';
import { SPECS, applyPatches } from '../utils/sync/collections';
import { restock } from '../utils/sync/stockMerge';
import type { Patch } from '../utils/sync/replica';

/** Categoria dei prodotti (C1: la cartella di prima) - ID uses slug format for Google Sheets compatibility */
export interface Library {
  id: string; // slug format, e.g., 'pellicce', 'accessori'
  /** C1: categoria principale di cui questa è una sottocategoria; assente = principale (le cartelle di prima) */
  parentId?: string;
  name: string;
  icon: string;
  createdAt: string;
  updatedAt?: string;
  barcode?: string;
  nfcTag?: string;
}

const DEFAULT_LIBRARIES: Library[] = [
  { id: 'pellicce', name: 'Pellicce', icon: 'inventory', createdAt: new Date().toISOString() },
];

async function hydrateSharedProductImages(items: Product[]): Promise<Product[]> {
  return Promise.all(items.map(async (product) => {
    const paths = product.storageImagePaths || [];
    const customPaths = product.storageCustomDataPaths || {};
    if (!paths.some(Boolean) && !Object.values(customPaths).some((items) => items.some(Boolean))) return product;
    const images = [...(product.images || [])];
    await Promise.all(paths.map(async (path, index) => {
      if (!path) return;
      const { data, error } = await supabase.storage.from('organization-media').createSignedUrl(path, 60 * 60 * 24 * 7);
      if (!error && data?.signedUrl) images[index] = data.signedUrl;
    }));
    const customData = await Promise.all((product.customData || []).map(async (entry) => {
      const fieldId = entry.fieldSnapshot?.id;
      const documentPaths = fieldId ? customPaths[fieldId] || [] : [];
      if (!documentPaths.length || !Array.isArray(entry.value)) return entry;
      const values = [...entry.value];
      await Promise.all(documentPaths.map(async (path, index) => {
        if (!path) return;
        const { data, error } = await supabase.storage.from('organization-media').createSignedUrl(path, 60 * 60 * 24 * 7);
        if (!error && data?.signedUrl) values[index] = data.signedUrl;
      }));
      return { ...entry, value: values };
    }));
    return { ...product, images, customData };
  }));
}

function inferMediaType(uri: string, detectedType?: string) {
  if (detectedType) return detectedType;
  const extension = uri.match(/\.([a-z0-9]{2,8})(?:[?#]|$)/i)?.[1]?.toLowerCase();
  const known: Record<string, string> = {
    jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', heic: 'image/heic',
    mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm', pdf: 'application/pdf',
    csv: 'text/csv', xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  };
  return (extension && known[extension]) || 'application/octet-stream';
}

interface InventoryContextType {
  products: Product[];
  timeline: TimelineEvent[];
  alerts: Alert[];
  libraries: Library[];
  /** Con `qty` il prodotto nasce articolo a quantità (carico iniziale nella sua posizione), con `stock` con la giacenza
   *  per posizione (import CSV, un carico iniziale per posizione); false se la quantità non va. */
  addProduct: (product: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>, options?: { qty?: number; stock?: Record<string, number> }) => boolean;
  updateProduct: (id: string, updates: Partial<Product>) => void;
  deleteProduct: (id: string) => void;
  restoreProduct: (id: string) => void;
  permanentlyDeleteProduct: (id: string) => void;
  /** `newLocation`: una posizione, oppure `posizione/idScaffale` (S3: il prodotto va su quello scaffale). */
  moveProduct: (id: string, newLocation: string) => boolean;
  /** Pezzo unico: «venduto». Articolo a quantità: scarico di `qty` (predefinita 1) con causale vendita. */
  sellProduct: (id: string, finalPrice?: number, qty?: number) => boolean;
  /** Movimento di magazzino dalla Scheda (M04): carico, scarico, trasferimento, rettifica; il motivo se rifiutato. */
  moveStock: (id: string, movement: Movement) => { ok: true } | { ok: false; error: MovementError; available?: number };
  /** Conferma della Conta (M07): id → quantità contata (solo quelle scritte); rettifiche «conta» in un solo aggiornamento. */
  countStock: (at: string, counts: Record<string, number>) => Pick<CountResult, 'adjusted' | 'unchanged' | 'refused'>;
  scanProduct: (id: string) => void;
  dismissAlert: (alertId: string) => void;
  getProductById: (id: string) => Product | undefined;
  /** La copia più recente, con le scritture appena fatte (ESE): per chi scrive più volte di fila sullo stesso prodotto
   *  nello stesso istante, come i passi in fila di un'automazione (due note non si cancellano, AU-V02). */
  latestProduct: (id: string) => Product | undefined;
  /** Tutti i prodotti nella copia più recente (S3): il carico di uno scaffale contato a ogni articolo, anche con due
   *  letture nello stesso istante. */
  latestProducts: () => Product[];
  getTimelineForProduct: (productId: string) => TimelineEvent[];
  filterProducts: (filter: 'all' | 'available' | 'sold' | 'alert' | 'trash') => Product[];
  getTrashProducts: () => Product[];
  /** Con `parentId` la categoria nasce sottocategoria (C1). */
  addLibrary: (name: string, icon: string, parentId?: string) => Library;
  updateLibrary: (id: string, updates: Partial<Library>) => void;
  deleteLibrary: (id: string) => boolean;
  getProductBySku: (sku: string) => Product | undefined;
}

const InventoryContext = createContext<InventoryContextType | undefined>(undefined);

export const useInventory = () => {
  const context = useContext(InventoryContext);
  if (!context) {
    throw new Error('useInventory must be used within InventoryProvider');
  }
  return context;
};

export const InventoryProvider = ({ children }: { children: ReactNode }) => {
  const { organizationId, session, user, cloudOrganizationId } = useAuth();
  // Senza account l'inventario resta solo sul telefono. Con l'account Google (facoltativo, 26/11) i dati restano nello
  // spazio del telefono e il cloud dell'account (`cloudOrganizationId`) ne riceve la copia e li tiene in sincronia.
  const cloudEnabled = !!session && !!cloudOrganizationId;
  const [products, setProducts] = useState<Product[]>([]);
  const [timeline, setTimeline] = useState<TimelineEvent[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [libraries, setLibraries] = useState<Library[]>(DEFAULT_LIBRARIES);
  const [deletedProductIds, setDeletedProductIds] = useState<string[]>([]);
  // Copia dei prodotti aggiornata subito (M03): due operazioni nello stesso istante (un'automazione che sposta e
  // poi vende) devono vedere l'una il risultato dell'altra. Si legge da qui, non da `products`; ogni scrittura
  // cambia nello stato solo i campi del prodotto toccato (`patchProduct`), così non cancella le altre in coda.
  const productsRef = useRef<Product[]>(products);
  productsRef.current = products;
  const timelineRef = useRef<TimelineEvent[]>(timeline);
  timelineRef.current = timeline;
  // Rete del team (NET1, mappa 5): l'inventario caricato per questo spazio (`loadedOrganization` è un ref e non fa
  // ridisegnare). Prima di così niente va ai colleghi.
  const [loadedSpace, setLoadedSpace] = useState<string | null>(null);
  // Scaffali (S1a): ogni scrittura tiene lo scaffale del prodotto dentro la sua posizione (`shelfPatch`)
  const { shelves } = useShelves();
  const shelvesRef = useRef(shelves);
  shelvesRef.current = shelves;
  // Tipi di pelle (VAL): un campo collegato salva l'id del tipo, la Cronologia ne scrive il nome
  const { furTypes } = useFurTypes();
  const furTypesRef = useRef(furTypes);
  furTypesRef.current = furTypes;
  // ACC1 (ticket 32): ogni evento nuovo porta chi l'ha fatto (il profilo di questo telefono); i vecchi restano senza
  const stampAuthor = useEventAuthor();
  const stampAuthorRef = useRef(stampAuthor);
  stampAuthorRef.current = stampAuthor;
  const loadedOrganization = useRef<string | null>(null);
  const lastRemoteUpdate = useRef<string | null>(null);
  const uploadingMedia = useRef(new Set<string>());
  const backedUpMedia = useRef(new Set<string>());
  const uploadingPhotos = useRef(new Set<string>());
  const failedPhotos = useRef(new Set<string>());

  // Local state is keyed by organization; no operator can read another account's cache.
  useEffect(() => {
    let active = true;
    loadedOrganization.current = null;
    lastRemoteUpdate.current = null;
    backedUpMedia.current.clear();
    if (!organizationId) {
      setProducts([]); setTimeline([]); setAlerts([]); setLibraries(DEFAULT_LIBRARIES); setDeletedProductIds([]);
      setLoadedSpace(null);
      return;
    }
    void loadData(organizationId, cloudEnabled ? cloudOrganizationId : null).then(() => {
      if (active) { loadedOrganization.current = organizationId; setLoadedSpace(organizationId); }
    });
    return () => { active = false; };
  }, [organizationId, cloudEnabled, cloudOrganizationId]);

  // Rete del team (NET1, mappa 5): prodotti, Cronologia, categorie ed eliminati passano ai colleghi del team. Il
  // salvataggio qui sotto (effetto su questi elenchi) salva anche quello che arriva. Dopo le modifiche arrivate la
  // giacenza degli articoli a quantità si rifà dai movimenti (D4: due vendite insieme danno −2).
  const sharedReady = !!organizationId && loadedSpace === organizationId;
  const restockFrom = (ids: Set<string>, nextTimeline: TimelineEvent[]) => {
    if (!ids.size) return;
    setProducts((cur) => {
      const changed = restock(cur, nextTimeline, ids);
      if (!changed.size) return cur;
      const next = cur.map((p) => changed.get(p.id) ?? p);
      productsRef.current = next;
      return next;
    });
  };
  useShared('products', products, setProducts, sharedReady, undefined, (patches: Patch[]) => {
    restockFrom(new Set(patches.filter((p) => 'stock' in p.set).map((p) => p.r)), timelineRef.current);
  });
  useShared('timeline', timeline, setTimeline, sharedReady, undefined, (patches: Patch[]) => {
    const next = applyPatches(SPECS.timeline, timelineRef.current, patches) as TimelineEvent[];
    timelineRef.current = next;
    const ids = new Set(patches.map((p) => p.row as TimelineEvent | null).filter((e): e is TimelineEvent => !!e && e.type === 'stock').map((e) => e.productId));
    restockFrom(ids, next);
  });
  useShared('libraries', libraries, setLibraries, sharedReady);
  useShared('deleted', deletedProductIds, setDeletedProductIds, sharedReady);

  // Mappa 6 (V2): le modifiche fatte qui (sotto) partono subito con `syncHub.now`, dalla copia aggiornata nei ref,
  // senza aspettare il ridisegno; l'effetto di `useShared` poi porta lo stesso elenco e non riparte niente.
  // `syncHub.now` va PRIMA del setState: React ridisegna in un microtask messo in coda al primo setState, e la busta
  // parte nel microtask del motore (`defer`): passa prima chi è in coda prima. Misurato sul Poco: con il setState
  // prima, la busta aspettava il ridisegno (130-150 ms).

  // Persist offline immediately and coalesce cloud writes while editing.
  // Mappa 6 (sospetto 3): si riscrive solo l'elenco cambiato. Prima ogni cambio (anche una sola voce di Cronologia
  // arrivata dal team) riscriveva tutti e cinque gli elenchi: con migliaia di prodotti, megabyte a ogni modifica.
  const savedLists = useRef<{ prefix: string; values: Record<string, unknown> }>({ prefix: '', values: {} });
  useEffect(() => {
    if (!organizationId || loadedOrganization.current !== organizationId) return;
    const prefix = `inventory:v1:${organizationId}`;
    const serialized: Record<string, unknown> = { products, timeline, alerts, libraries, deleted_product_ids: deletedProductIds };
    if (savedLists.current.prefix !== prefix) savedLists.current = { prefix, values: {} };
    const last = savedLists.current.values;
    void Promise.all(Object.entries(serialized).filter(([key, value]) => last[key] !== value).map(([key, value]) => {
      last[key] = value;
      return AsyncStorage.setItem(`${prefix}:${key}`, JSON.stringify(value));
    }));
    if (!cloudEnabled) return;

    const timer = setTimeout(() => {
      void (supabase as any).rpc('merge_inventory_snapshot', {
        target_organization_id: cloudOrganizationId,
        incoming_products: products,
        incoming_timeline: timeline,
        incoming_alerts: alerts,
        incoming_libraries: libraries,
        incoming_deleted_product_ids: deletedProductIds,
      }).then(({ data, error }: { data: any; error: unknown }) => {
          if (error) console.warn('Inventario salvato sul dispositivo; sincronizzazione cloud non riuscita.', error);
          else if (data) {
            lastRemoteUpdate.current = data.updated_at;
            // con la rete del team gli elenchi li tiene lei: il cloud resta una copia (niente elenchi interi riscritti)
            if (syncHub.ownsLists()) return;
            if (JSON.stringify(data.products) !== JSON.stringify(products)) setProducts(data.products || []);
            if (JSON.stringify(data.timeline) !== JSON.stringify(timeline)) setTimeline(data.timeline || []);
            if (JSON.stringify(data.alerts) !== JSON.stringify(alerts)) setAlerts(data.alerts || []);
            if (JSON.stringify(data.libraries) !== JSON.stringify(libraries)) setLibraries(data.libraries || DEFAULT_LIBRARIES);
            if (JSON.stringify(data.deleted_product_ids) !== JSON.stringify(deletedProductIds)) setDeletedProductIds(data.deleted_product_ids || []);
          }
        });
    }, 900);
    return () => clearTimeout(timer);
  }, [organizationId, cloudEnabled, cloudOrganizationId, products, timeline, alerts, libraries, deletedProductIds]);

  // Realtime propagation keeps operator profiles in the same organization in sync.
  useEffect(() => {
    if (!organizationId || !cloudEnabled || !cloudOrganizationId) return;
    const channel = supabase.channel(`inventory:${cloudOrganizationId}`)
      .on('postgres_changes', {
        event: '*', schema: 'public', table: 'organization_inventory_snapshots',
        filter: `organization_id=eq.${cloudOrganizationId}`,
      }, (payload: any) => {
        if (payload.eventType === 'DELETE' || !payload.new) return;
        const incoming = payload.new;
        if (incoming.updated_by === user?.id) return;
        if (lastRemoteUpdate.current && incoming.updated_at <= lastRemoteUpdate.current) return;
        lastRemoteUpdate.current = incoming.updated_at;
        if (syncHub.ownsLists()) return;
        loadedOrganization.current = organizationId;
        void hydrateSharedProductImages(Array.isArray(incoming.products) ? incoming.products : []).then(setProducts);
        setTimeline(Array.isArray(incoming.timeline) ? incoming.timeline : []);
        setAlerts(Array.isArray(incoming.alerts) ? incoming.alerts : []);
        setLibraries(Array.isArray(incoming.libraries) && incoming.libraries.length ? incoming.libraries : DEFAULT_LIBRARIES);
        setDeletedProductIds(Array.isArray(incoming.deleted_product_ids) ? incoming.deleted_product_ids : []);
      }).subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [organizationId, cloudEnabled, cloudOrganizationId, user?.id]);

  // 26/11: le foto del prodotto vanno online da sole, con o senza account (archivio pubblico «product-photos»,
  // `utils/photoCloud.ts`): il link permanente prende il posto del file del telefono, così il CSV lo porta e gli
  // altri telefoni lo vedono. Una alla volta; una non riuscita si riprova alla prossima apertura dell'app.
  useEffect(() => {
    if (!organizationId || loadedOrganization.current !== organizationId) return;
    const pending = products.flatMap((product) => (product.images || []).map((uri, index) => ({ product, uri, index })))
      .filter(({ uri }) => !!uri && !isRemote(uri) && !uploadingPhotos.current.has(uri) && !failedPhotos.current.has(uri));
    if (!pending.length) return;
    pending.forEach(({ uri }) => uploadingPhotos.current.add(uri));
    const folder = cloudEnabled ? cloudOrganizationId : null;
    void (async () => {
      for (const { product, uri, index } of pending) {
        try {
          const url = await uploadPhoto(uri, product.id, index, folder);
          setProducts((current) => current.map((item) => item.id !== product.id ? item : {
            ...item, images: (item.images || []).map((image) => image === uri ? url : image),
          }));
        } catch (error) {
          failedPhotos.current.add(uri);
          console.warn(`Foto di ${product.sku} non caricata online: si riprova alla prossima apertura.`, error);
        } finally {
          uploadingPhotos.current.delete(uri);
        }
      }
    })();
  }, [organizationId, cloudEnabled, cloudOrganizationId, products]);

  // 26/11: backup su Google Drive da solo, una volta al giorno (come WhatsApp), con l'account Google attivo. Parte
  // 30 s dopo il caricamento, una volta per apertura dell'app; un errore si riprova all'apertura dopo.
  const autoBackupTried = useRef<string | null>(null);
  useEffect(() => {
    // Niente controllo su `loadedOrganization` (è un ref: dopo il caricamento non fa ripartire l'effetto e il backup
    // non partiva mai); bastano i prodotti caricati, e il callback legge quelli del momento da `productsRef`
    if (!cloudEnabled || !cloudOrganizationId || !products.length) return;
    if (autoBackupTried.current === cloudOrganizationId) return;
    const org = cloudOrganizationId;
    const timer = setTimeout(() => {
      autoBackupTried.current = org;
      void lastDriveBackup(org).then((last) => {
        if (!driveBackupDue(last)) return;
        return runDriveBackup(org, productCsvRows(productsRef.current, libraries, shelvesRef.current));
      }).catch((error) => console.warn('Backup automatico su Drive non riuscito: si riprova alla prossima apertura.', error));
    }, 30000);
    return () => clearTimeout(timer);
  }, [cloudEnabled, cloudOrganizationId, products.length > 0]);

  // Allegati dei campi personalizzati: nello Storage privato del team (con l'accesso); copia anche su Drive se autorizzato.
  // Le foto del prodotto non passano più di qui (sopra, link pubblico permanente).
  useEffect(() => {
    const token = (session as any)?.provider_token as string | undefined;
    if (!organizationId || !cloudEnabled || !products.length) return;
    const localAssets = products.flatMap((product) => [
      ...(product.customData || []).flatMap((entry) => {
        const fieldId = entry.fieldSnapshot?.id;
        const fieldType = entry.fieldSnapshot?.type;
        if (!fieldId || (fieldType !== 'images' && fieldType !== 'document') || !Array.isArray(entry.value)) return [];
        return entry.value.map((uri: string, index: number) => ({ product, uri, index, fieldId }));
      }),
    ]).filter(({ uri }) => typeof uri === 'string' && !/^https?:\/\//i.test(uri) && !uploadingMedia.current.has(uri) && !backedUpMedia.current.has(uri));
    if (!localAssets.length) return;
    let cancelled = false;
    const cloudOrg = cloudOrganizationId!;
    void (token ? ensureOrganizationDriveFolder(token, cloudOrg).catch((error) => {
      console.warn('Cartella Google Drive non disponibile; salvo comunque le foto nel cloud del team.', error);
      return null;
    }) : Promise.resolve(null)).then(async (folderId) => {
      await Promise.all(localAssets.map(async ({ product, uri, index, fieldId }) => {
        uploadingMedia.current.add(uri);
        try {
          const extension = uri.match(/\.([a-z0-9]{2,5})(?:[?#]|$)/i)?.[1] || 'jpg';
          const response = await fetch(uri);
          if (!response.ok) throw new Error('Il file locale non è leggibile.');
          const blob = await response.blob();
          const path = `${cloudOrg}/${product.id}/${Date.now()}_${index + 1}.${extension}`;
          const contentType = inferMediaType(uri, blob.type);
          const [storageResult, driveResult] = await Promise.all([
            supabase.storage.from('organization-media').upload(path, blob, {
              contentType, upsert: true,
            }).then(async ({ error }) => {
              if (error) throw error;
              const { data, error: signedError } = await supabase.storage.from('organization-media').createSignedUrl(path, 60 * 60 * 24 * 7);
              if (signedError) throw signedError;
              return { path, url: data.signedUrl };
            }).catch((error) => ({ error })),
            folderId && token
              ? uploadDriveFile(token, folderId, `${product.sku}_${index + 1}.${extension}`, blob, contentType)
                .then((file) => ({ link: file.webViewLink }))
                .catch((error) => ({ error }))
              : Promise.resolve({ link: undefined }),
          ]);
          if (cancelled) return;
          const shared = 'url' in storageResult ? storageResult : null;
          const driveLink = 'link' in driveResult ? driveResult.link : undefined;
          if (!shared && !driveLink) throw new Error('Nessun backup cloud è riuscito per questa foto.');
          if (shared) backedUpMedia.current.add(uri);
          setProducts((current) => current.map((item) => item.id !== product.id ? item : {
            ...item,
            ...(fieldId ? {
              customData: item.customData.map((entry) => entry.fieldSnapshot?.id !== fieldId || !Array.isArray(entry.value) ? entry : {
                ...entry, value: entry.value.map((value: string) => value === uri && shared ? shared.url : value),
              }),
              storageCustomDataPaths: shared ? {
                ...(item.storageCustomDataPaths || {}),
                [fieldId]: (item.customData.find((entry) => entry.fieldSnapshot?.id === fieldId)?.value || []).map((_: unknown, dataIndex: number) =>
                  dataIndex === index ? shared.path : item.storageCustomDataPaths?.[fieldId]?.[dataIndex] || ''),
              } : item.storageCustomDataPaths,
              backupCustomDataLinks: driveLink ? {
                ...(item.backupCustomDataLinks || {}),
                [fieldId]: Array.from(new Set([...(item.backupCustomDataLinks?.[fieldId] || []), driveLink])),
              } : item.backupCustomDataLinks,
            } : {
              images: item.images.map((image) => image === uri && shared ? shared.url : image),
              storageImagePaths: shared ? item.images.map((_, imageIndex) => imageIndex === index ? shared.path : item.storageImagePaths?.[imageIndex] || '') : item.storageImagePaths,
              backupImageLinks: driveLink ? Array.from(new Set([...(item.backupImageLinks || []), driveLink])) : item.backupImageLinks,
            }),
            updatedAt: new Date().toISOString(),
          }));
        } catch (error) {
          console.warn(`Backup Drive non riuscito per ${product.sku}.`, error);
        } finally {
          uploadingMedia.current.delete(uri);
        }
      }));
    }).catch((error) => console.warn('Backup foto cloud non riuscito.', error));
    return () => { cancelled = true; };
  }, [organizationId, cloudOrganizationId, session, products]);

  // Generate alerts for dormant products and promotion suggestions
  useEffect(() => {
    generateAlerts();
  }, [products]);

  const loadData = async (orgId: string, cloudOrgId: string | null) => {
    try {
      const prefix = `inventory:v1:${orgId}`;
      const keys = ['products', 'timeline', 'alerts', 'libraries', 'deleted_product_ids'] as const;
      let localValues = await Promise.all(keys.map((key) => AsyncStorage.getItem(`${prefix}:${key}`)));

      // Move the pre-tenant local inventory to the first authenticated workspace once.
      const migrationKey = `inventory:migrated:${orgId}`;
      if (localValues.every((value) => value == null) && await AsyncStorage.getItem(migrationKey) !== 'yes') {
        const legacy = await Promise.all(keys.slice(0, 4).map((key) => AsyncStorage.getItem(key)));
        if (legacy.some((value) => value != null)) {
          await Promise.all(keys.slice(0, 4).map((key, index) => legacy[index] == null
            ? Promise.resolve()
            : AsyncStorage.setItem(`${prefix}:${key}`, legacy[index]!)));
          await Promise.all(keys.slice(0, 4).map((key) => AsyncStorage.removeItem(key)));
          localValues = legacy;
        }
        await AsyncStorage.setItem(migrationKey, 'yes');
      }

      // Con l'account: i dati del telefono si uniscono a quelli del cloud (nessuno si perde: per prodotto vince il più
      // recente, gli eliminati restano eliminati) e il risultato torna qui. Prima il cloud sostituiva il telefono.
      const local = localValues.map((value) => { try { return value ? JSON.parse(value) : null; } catch { return null; } });
      const list = (value: unknown) => (Array.isArray(value) ? value : []);
      const { data: cloud, error: cloudError } = cloudOrgId
        ? await (supabase as any).rpc('merge_inventory_snapshot', {
          target_organization_id: cloudOrgId,
          incoming_products: list(local[0]),
          incoming_timeline: list(local[1]),
          incoming_alerts: list(local[2]),
          incoming_libraries: list(local[3]),
          incoming_deleted_product_ids: list(local[4]),
        })
        : { data: null, error: null };
      if (cloudError) console.warn('Uso i dati locali: il backup cloud non è raggiungibile.', cloudError);

      if (cloud) {
        lastRemoteUpdate.current = cloud.updated_at;
        const cloudProducts = await hydrateSharedProductImages(Array.isArray(cloud.products) ? cloud.products : []);
        setProducts(cloudProducts);
        setTimeline(Array.isArray(cloud.timeline) ? cloud.timeline : []);
        setAlerts(Array.isArray(cloud.alerts) ? cloud.alerts : []);
        setLibraries(Array.isArray(cloud.libraries) && cloud.libraries.length ? cloud.libraries : DEFAULT_LIBRARIES);
        setDeletedProductIds(Array.isArray(cloud.deleted_product_ids) ? cloud.deleted_product_ids : []);
        await Promise.all(keys.map((key) => AsyncStorage.setItem(`${prefix}:${key}`, JSON.stringify(key === 'products' ? cloudProducts : cloud[key] ?? []))));
      } else {
        const parsed = localValues.map((value) => value ? JSON.parse(value) : null);
        setProducts(await hydrateSharedProductImages(Array.isArray(parsed[0]) ? parsed[0] : []));
        setTimeline(Array.isArray(parsed[1]) ? parsed[1] : []);
        setAlerts(Array.isArray(parsed[2]) ? parsed[2] : []);
        setLibraries(Array.isArray(parsed[3]) ? parsed[3] : DEFAULT_LIBRARIES);
        setDeletedProductIds(Array.isArray(parsed[4]) ? parsed[4] : []);
      }
    } catch (error) {
      console.error('Error loading data:', error);
      setProducts([]);
      setTimeline([]);
      setAlerts([]);
      setLibraries(DEFAULT_LIBRARIES);
      setDeletedProductIds([]);
    }
  };

  const generateAlerts = () => {
    const newAlerts: Alert[] = [];

    products.forEach((product) => {
      if (product.status === 'available' && !product.deletedAt) {
        // Check for dormant products
        if (isDormant(product)) {
          newAlerts.push({
            id: `alert-dormant-${product.id}`,
            productId: product.id,
            type: 'dormant',
            message: `${product.sku} non viene mosso da oltre 6 mesi`,
            createdAt: new Date().toISOString(),
            dismissed: false,
          });
        }

        // Check for promotion suggestions
        if (needsPromotion(product)) {
          newAlerts.push({
            id: `alert-promo-${product.id}`,
            productId: product.id,
            type: 'promotion_suggestion',
            message: `${product.sku} in magazzino da 3+ mesi. Considera di spostarlo in vetrina`,
            createdAt: new Date().toISOString(),
            dismissed: false,
          });
        }

        // Articolo a quantità sotto la scorta minima (M06)
        const low = lowStockAlert(product, new Date().toISOString());
        if (low) newAlerts.push(low);
      }
    });

    // Quelli scartati restano scartati (quello di scorta finché il prodotto non torna sopra la scorta minima)
    setAlerts(mergeAlerts(newAlerts, alerts));
  };

  const generateSKU = (): string => {
    const year = new Date().getFullYear();
    const prefix = `LOG-${year}-`;
    const existingSKUs = products
      .filter((p) => !p.deletedAt)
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

  /** Cambia solo i campi `patch` del prodotto `id`, nella copia subito e nello stato in coda. Lo scaffale resta solo
   *  se è nella posizione del prodotto (S1a, `keptShelfId`): vale per spostamenti, vendite, movimenti e Modifica. */
  const patchProduct = (id: string, patch: Partial<Product>) => {
    const checked = shelfPatch(productsRef.current.find((p) => p.id === id), patch, shelvesRef.current);
    const apply = (list: Product[]) => list.map((p) => (p.id === id ? { ...p, ...checked } : p));
    productsRef.current = apply(productsRef.current);
    syncHub.now('products', productsRef.current);
    setProducts(apply);
  };

  const addProduct = (productData: Omit<Product, 'id' | 'createdAt' | 'updatedAt'>, options?: { qty?: number; stock?: Record<string, number> }): boolean => {
    const sku = productData.sku || generateSKU();
    const now = new Date().toISOString();

    let newProduct: Product = {
      ...productData,
      sku,
      id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
      createdAt: now,
      updatedAt: now,
    };
    // Scaffale (S1a) solo se è nella posizione del prodotto; con una quantità (S1b) è dove va il carico iniziale
    newProduct = withKeptShelf(newProduct, shelvesRef.current);
    // Quantità scritta in Aggiungi (M03) o giacenza per posizione dall'import CSV (M08): articolo a quantità,
    // con un carico iniziale come evento per ogni posizione (o scaffale, chiave `posizione/scaffale`)
    let stockEvents: Omit<TimelineEvent, 'id'>[] = [];
    if (options?.stock != null || options?.qty != null) {
      const r = options.stock != null
        ? withStartingStock(newProduct, options.stock, now)
        : withInitialStock(newProduct, options.qty ?? 0, now);
      if (!r.ok) return false;
      newProduct = r.product;
      stockEvents = r.events;
    }
    // `shelfId` resta solo a un pezzo unico (un articolo a quantità ha lo scaffale nella chiave della giacenza)
    newProduct = withKeptShelf(newProduct, shelvesRef.current);

    productsRef.current = [newProduct, ...productsRef.current];
    syncHub.now('products', productsRef.current);
    setProducts((prev) => [newProduct, ...prev]);

    addTimelineEvent({
      productId: newProduct.id,
      type: 'created',
      timestamp: now,
      details: {},
    });
    stockEvents.forEach(addTimelineEvent);
    return true;
  };

  const updateProduct = (id: string, allUpdates: Partial<Product>) => {
    const product = productsRef.current.find((p) => p.id === id);
    if (!product) return;
    // Articolo a quantità: posizione e giacenza cambiano solo con i movimenti, non da Modifica (M03); lo scaffale
    // resta solo se è nella posizione scelta (S1a)
    const updates = shelfPatch(product, editableUpdates(product, allUpdates), shelvesRef.current);

    // Tutto ciò che cambia davvero, compresi peso, misure, SKU, tipo, cartella e campi personalizzati (P13); lo
    // scaffale col suo nome (l'id è opaco)
    const shelfName = (shelfId: string) => shelvesRef.current.find((s) => s.id === shelfId)?.name ?? 'sconosciuto';
    const changes = describeChanges(product, updates, {
      shelf: shelfName,
      options: (field) => (field.linkTo === 'furType' ? furTypesRef.current : undefined),
    });
    if (updates.images && updates.images.length > product.images.length) {
      const newPhotos = updates.images.length - product.images.length;
      changes.push(`${newPhotos} foto aggiunte`);

      // Add photo timeline event
      addTimelineEvent({
        productId: id,
        type: 'photo_added',
        timestamp: new Date().toISOString(),
        details: { photoCount: newPhotos },
      });
    }

    patchProduct(id, { ...updates, updatedAt: new Date().toISOString() });

    // Add timeline event with details
    if (changes.length > 0) {
      addTimelineEvent({
        productId: id,
        type: 'modified',
        timestamp: new Date().toISOString(),
        details: { changes },
      });
    }
  };

  const deleteProduct = (id: string) => {
    patchProduct(id, { deletedAt: new Date().toISOString() });

    addTimelineEvent({
      productId: id,
      type: 'deleted',
      timestamp: new Date().toISOString(),
      details: {},
    });
  };

  const restoreProduct = (id: string) => {
    patchProduct(id, { deletedAt: undefined });

    addTimelineEvent({
      productId: id,
      type: 'restored',
      timestamp: new Date().toISOString(),
      details: {},
    });
  };

  const permanentlyDeleteProduct = (id: string) => {
    productsRef.current = productsRef.current.filter((p) => p.id !== id);
    syncHub.now('products', productsRef.current);
    setProducts((prev) => prev.filter((p) => p.id !== id));
    setDeletedProductIds((prev) => prev.includes(id) ? prev : [...prev, id]);
  };

  // Restituisce false se non sposta: prodotto inesistente o nel cestino, già in quella posizione, oppure
  // articolo a quantità esaurito. Pezzo unico: evento «spostato»; articolo a quantità: trasferimento di tutta la
  // giacenza della posizione principale, scaffali compresi (S1b), eventi `stock` (M03, `utils/inventoryOps.ts`).
  // S3: `newLocation` può essere `posizione/idScaffale` (lo scaffale come destinazione, `moveOf`)
  const moveProduct = (id: string, newLocation: string): boolean => {
    const shelfName = (shelfId: string) => shelvesRef.current.find((s) => s.id === shelfId)?.name ?? 'sconosciuto';
    const result = moveOf(productsRef.current.find((p) => p.id === id), newLocation, new Date().toISOString(), shelfName);
    if (!result.ok) return false;
    patchProduct(id, result.patch);
    result.events.forEach(addTimelineEvent);
    return true;
  };

  // Restituisce false se non vende: prodotto inesistente, nel cestino o già venduto (P05, P06), oppure articolo
  // a quantità senza giacenza sufficiente. Articolo a quantità: scarico con causale vendita, resta disponibile.
  const sellProduct = (id: string, finalPrice?: number, qty = 1): boolean => {
    const result = saleOf(productsRef.current.find((p) => p.id === id), finalPrice, qty, new Date().toISOString());
    if (!result.ok) return false;
    patchProduct(id, result.patch);
    result.events.forEach(addTimelineEvent);
    return true;
  };

  // Movimento dalla Scheda (M04): calcolato sulla copia più recente, nello stato solo i campi del movimento.
  const moveStock = (id: string, movement: Movement): { ok: true } | { ok: false; error: MovementError; available?: number } => {
    // Un pezzo unico con uno scaffale che non torna parte dalla sua posizione (S1b, `withShelfRead`)
    const found = productsRef.current.find((p) => p.id === id);
    const result = movementOf(found && withShelfRead(found, shelvesRef.current), movement, new Date().toISOString());
    if (!result.ok) return result;
    patchProduct(id, result.patch);
    result.events.forEach(addTimelineEvent);
    return { ok: true };
  };

  // Conta (M07): tutte le rettifiche calcolate sulla copia più recente e scritte con un solo aggiornamento, così
  // nessuna si perde e `before`/`after` sono giusti; nello stato solo i campi dei movimenti.
  const countStock = (at: string, counts: Record<string, number>) => {
    const { patches, events, adjusted, unchanged, refused } = countOf(productsRef.current, at, counts, new Date().toISOString());
    if (patches.length > 0) {
      const byId = new Map(patches.map((x) => [x.id, x.patch]));
      const apply = (list: Product[]) => list.map((p) => (byId.has(p.id) ? { ...p, ...byId.get(p.id) } : p));
      productsRef.current = apply(productsRef.current);
      syncHub.now('products', productsRef.current);
      setProducts(apply);
      events.forEach(addTimelineEvent);
    }
    return { adjusted, unchanged, refused };
  };

  const scanProduct = (id: string) => {
    patchProduct(id, { lastScannedAt: new Date().toISOString() });

    // Add timeline event
    addTimelineEvent({
      productId: id,
      type: 'scanned',
      timestamp: new Date().toISOString(),
      details: {},
    });
  };

  const addTimelineEvent = (event: Omit<TimelineEvent, 'id'>) => {
    const author = event.author ?? stampAuthorRef.current();
    const newEvent: TimelineEvent = {
      ...event,
      ...(author && { author }),
      id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    };
    // Mappa 6 (V2): la voce parte subito ai colleghi, insieme alla scheda cambiata nello stesso tocco (una busta)
    timelineRef.current = [newEvent, ...timelineRef.current];
    syncHub.now('timeline', timelineRef.current);
    setTimeline((prev) => [newEvent, ...prev]);
  };

  const dismissAlert = (alertId: string) => {
    setAlerts((prev) =>
      prev.map((a) => (a.id === alertId ? { ...a, dismissed: true, updatedAt: new Date().toISOString() } : a))
    );
  };

  const getProductById = (id: string) => {
    return products.find((p) => p.id === id);
  };

  const latestProduct = (id: string) => productsRef.current.find((p) => p.id === id);
  const latestProducts = () => productsRef.current;

  const getProductBySku = (sku: string) => {
    return products.find((p) => p.sku === sku);
  };

  const getTimelineForProduct = (productId: string) => {
    // più recente in alto, come la Cronologia: l'ordine dell'elenco cambia da telefono a telefono con la rete del team
    const at = (t: TimelineEvent) => new Date(t.timestamp).getTime() || 0;
    return timeline.filter((t) => t.productId === productId).sort((a, b) => at(b) - at(a));
  };

  const filterProducts = (filter: 'all' | 'available' | 'sold' | 'alert' | 'trash') => {
    if (filter === 'trash') {
      return products.filter((p) => p.deletedAt);
    }

    const activeProducts = products.filter((p) => !p.deletedAt);

    switch (filter) {
      case 'all':
        return activeProducts;
      case 'available':
        return activeProducts.filter((p) => p.status === 'available');
      case 'sold':
        return activeProducts.filter((p) => p.status === 'sold');
      case 'alert':
        return activeProducts.filter((p) => {
          return alerts.some((a) => a.productId === p.id && !a.dismissed);
        });
      default:
        return activeProducts;
    }
  };

  const getTrashProducts = () => {
    return products.filter((p) => p.deletedAt);
  };

  /** Generate a slug from name (lowercase, no spaces, no special chars) */
  const generateSlug = (name: string): string => {
    return name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '') // Remove accents
      .replace(/[^a-z0-9]+/g, '-') // Replace non-alphanumeric with dash
      .replace(/^-+|-+$/g, ''); // Trim leading/trailing dashes
  };

  const addLibrary = (name: string, icon: string, parentId?: string) => {
    const slug = generateSlug(name);
    // Ensure unique ID
    let uniqueSlug = slug;
    let counter = 1;
    while (libraries.some((l) => l.id === uniqueSlug)) {
      uniqueSlug = `${slug}-${counter}`;
      counter++;
    }

    const newLibrary: Library = {
      id: uniqueSlug,
      name,
      icon,
      createdAt: new Date().toISOString(),
      ...(parentId && { parentId }),
    };
    setLibraries((prev) => [...prev, newLibrary]);
    return newLibrary;
  };

  const updateLibrary = (id: string, updates: Partial<Library>) => {
    setLibraries((prev) =>
      prev.map((l) => (l.id === id ? { ...l, ...updates, updatedAt: new Date().toISOString() } : l))
    );
  };

  const deleteLibrary = (id: string): boolean => {
    // Una categoria con sottocategorie (C1), con prodotti o usata da uno scaffale (S1a) non si elimina
    if (childrenOf(libraries, id).length > 0 || usage(productsRef.current, { libraryId: id }).active > 0 || shelvesOfCategory(shelvesRef.current, id) > 0) {
      return false; // Cannot delete, has products
    }
    // I prodotti nel cestino perdono la cartella: ripristinati, non puntano a una cartella che non c'è più (P09)
    const clear = (list: Product[]) => list.map((p) => (p.libraryId === id ? { ...p, libraryId: undefined } : p));
    productsRef.current = clear(productsRef.current);
    syncHub.now('products', productsRef.current);
    setProducts(clear);
    setLibraries((prev) => prev.filter((l) => l.id !== id));
    return true;
  };

  return (
    <InventoryContext.Provider
      value={{
        products,
        timeline,
        alerts,
        libraries,
        addProduct,
        updateProduct,
        deleteProduct,
        moveProduct,
        sellProduct,
        moveStock,
        countStock,
        scanProduct,
        dismissAlert,
        getProductById,
        latestProduct,
        latestProducts,
        getProductBySku,
        getTimelineForProduct,
        filterProducts,
        restoreProduct,
        permanentlyDeleteProduct,
        getTrashProducts,
        addLibrary,
        updateLibrary,
        deleteLibrary,
      }}
    >
      {children}
    </InventoryContext.Provider>
  );
};
