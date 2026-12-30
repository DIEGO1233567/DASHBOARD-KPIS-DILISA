import type { AsociadoRecord } from '../kpi-individuales/asociados-app/types';
import type { IntercoRecord } from '../kpi-individuales/interempresas-app/types';
import type { SocRecord } from '../kpi-individuales/imss-app/data/imssData';
import type { ColumnMappingConfig, RawCuentasMayorRecord } from '../kpi-individuales/cuentas-mayor-app/types';
import type { SheetMetadata } from '../kpi-individuales/cuentas-mayor-app/utils/excelParser';

import type {
  CarteraCreditoSheetData,
  InventarioCtoVtasSheetData,
  LigadoSheetData,
  MercaderiasSheetData,
  OperativosSheetsBundle,
  ProveedoresSheetData,
} from '../kpi-individuales/utils/rubrosSheetsSync';

export const LINKED_SHEETS_UPDATED_EVENT = 'kpi-linked-sheets-updated';

const DB_NAME = 'kpi_linked_sheets_cache_v1';
const DB_VERSION = 1;
const STORE_NAME = 'sheets_cache';

export type LinkedSheetCacheKey =
  | 'asociados'
  | 'interempresas'
  | 'imss'
  | 'cuentas-mayor'
  | 'credito'
  | 'inventario'
  | 'proveedores'
  | 'ligado'
  | 'mercaderias';

export interface CachedSheetDataset<T> {
  key: LinkedSheetCacheKey;
  records: T[];
  sheetName: string;
  syncedAt: string;
  schemaVersion?: number;
}

export interface CuentasMayorCachedDataset extends CachedSheetDataset<RawCuentasMayorRecord> {
  activeMapping?: ColumnMappingConfig;
  sheetsData?: Record<string, SheetMetadata>;
  sheetNames?: string[];
}

export interface SinglePayloadCachedDataset<T> {
  key: LinkedSheetCacheKey;
  data: T;
  sheetName: string;
  syncedAt: string;
  schemaVersion?: number;
}

const DATASET_CACHE_SCHEMA_VERSION = 2;
const SINGLE_PAYLOAD_SCHEMA_VERSIONS: Record<
  'credito' | 'inventario' | 'proveedores' | 'ligado' | 'mercaderias',
  number
> = {
  credito: 3,
  inventario: 1,
  proveedores: 2,
  ligado: 4,
  mercaderias: 2,
};

const memoryCache: {
  asociados?: CachedSheetDataset<AsociadoRecord>;
  interempresas?: CachedSheetDataset<IntercoRecord>;
  imss?: CachedSheetDataset<SocRecord>;
  cuentasMayor?: CuentasMayorCachedDataset;
  credito?: SinglePayloadCachedDataset<CarteraCreditoSheetData>;
  inventario?: SinglePayloadCachedDataset<InventarioCtoVtasSheetData>;
  proveedores?: SinglePayloadCachedDataset<ProveedoresSheetData>;
  ligado?: SinglePayloadCachedDataset<LigadoSheetData>;
  mercaderias?: SinglePayloadCachedDataset<MercaderiasSheetData>;
} = {};

function openCacheDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = (e.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'key' });
      }
    };
    req.onsuccess = (e) => resolve((e.target as IDBOpenDBRequest).result);
    req.onerror = (e) => reject((e.target as IDBOpenDBRequest).error);
  });
}

export async function saveCachedAsociados(
  records: AsociadoRecord[],
  sheetName: string
): Promise<CachedSheetDataset<AsociadoRecord>> {
  const entry: CachedSheetDataset<AsociadoRecord> = {
    key: 'asociados',
    records,
    sheetName,
    syncedAt: new Date().toISOString(),
    schemaVersion: DATASET_CACHE_SCHEMA_VERSION,
  };
  memoryCache.asociados = entry;

  try {
    const db = await openCacheDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(entry);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Fallback cleanly to in-memory cache
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(LINKED_SHEETS_UPDATED_EVENT, { detail: { key: 'asociados' } })
    );
  }
  return entry;
}

export async function loadCachedAsociados(): Promise<CachedSheetDataset<AsociadoRecord> | null> {
  if (
    memoryCache.asociados &&
    memoryCache.asociados.records.length > 0 &&
    memoryCache.asociados.schemaVersion === DATASET_CACHE_SCHEMA_VERSION
  ) {
    return memoryCache.asociados;
  }
  try {
    const db = await openCacheDb();
    const res = await new Promise<CachedSheetDataset<AsociadoRecord> | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get('asociados');
      req.onsuccess = () =>
        resolve((req.result as CachedSheetDataset<AsociadoRecord> | undefined) || null);
      req.onerror = () => reject(req.error);
    });
    if (res && res.records?.length > 0 && res.schemaVersion === DATASET_CACHE_SCHEMA_VERSION) {
      memoryCache.asociados = res;
      return res;
    }
    return null;
  } catch {
    if (memoryCache.asociados?.schemaVersion === DATASET_CACHE_SCHEMA_VERSION) {
      return memoryCache.asociados;
    }
    return null;
  }
}

export async function saveCachedInterempresas(
  records: IntercoRecord[],
  sheetName: string
): Promise<CachedSheetDataset<IntercoRecord>> {
  const entry: CachedSheetDataset<IntercoRecord> = {
    key: 'interempresas',
    records,
    sheetName,
    syncedAt: new Date().toISOString(),
    schemaVersion: DATASET_CACHE_SCHEMA_VERSION,
  };
  memoryCache.interempresas = entry;

  try {
    const db = await openCacheDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(entry);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Fallback cleanly to in-memory cache
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(LINKED_SHEETS_UPDATED_EVENT, { detail: { key: 'interempresas' } })
    );
  }
  return entry;
}

export async function loadCachedInterempresas(): Promise<CachedSheetDataset<IntercoRecord> | null> {
  if (
    memoryCache.interempresas &&
    memoryCache.interempresas.records.length > 0 &&
    memoryCache.interempresas.schemaVersion === DATASET_CACHE_SCHEMA_VERSION
  ) {
    return memoryCache.interempresas;
  }
  try {
    const db = await openCacheDb();
    const res = await new Promise<CachedSheetDataset<IntercoRecord> | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get('interempresas');
      req.onsuccess = () =>
        resolve((req.result as CachedSheetDataset<IntercoRecord> | undefined) || null);
      req.onerror = () => reject(req.error);
    });
    if (res && res.records?.length > 0 && res.schemaVersion === DATASET_CACHE_SCHEMA_VERSION) {
      memoryCache.interempresas = res;
      return res;
    }
    return null;
  } catch {
    if (memoryCache.interempresas?.schemaVersion === DATASET_CACHE_SCHEMA_VERSION) {
      return memoryCache.interempresas;
    }
    return null;
  }
}

export async function saveCachedImss(
  records: SocRecord[],
  sheetName: string
): Promise<CachedSheetDataset<SocRecord>> {
  const entry: CachedSheetDataset<SocRecord> = {
    key: 'imss',
    records,
    sheetName,
    syncedAt: new Date().toISOString(),
    schemaVersion: DATASET_CACHE_SCHEMA_VERSION,
  };
  memoryCache.imss = entry;

  try {
    const db = await openCacheDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(entry);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Fallback cleanly to in-memory cache
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(LINKED_SHEETS_UPDATED_EVENT, { detail: { key: 'imss' } })
    );
  }
  return entry;
}

export async function loadCachedImss(): Promise<CachedSheetDataset<SocRecord> | null> {
  if (
    memoryCache.imss &&
    memoryCache.imss.records.length > 0 &&
    memoryCache.imss.schemaVersion === DATASET_CACHE_SCHEMA_VERSION
  ) {
    return memoryCache.imss;
  }
  try {
    const db = await openCacheDb();
    const res = await new Promise<CachedSheetDataset<SocRecord> | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get('imss');
      req.onsuccess = () =>
        resolve((req.result as CachedSheetDataset<SocRecord> | undefined) || null);
      req.onerror = () => reject(req.error);
    });
    if (res && res.records?.length > 0 && res.schemaVersion === DATASET_CACHE_SCHEMA_VERSION) {
      memoryCache.imss = res;
      return res;
    }
    return null;
  } catch {
    if (memoryCache.imss?.schemaVersion === DATASET_CACHE_SCHEMA_VERSION) {
      return memoryCache.imss;
    }
    return null;
  }
}

export async function saveCachedCuentasMayor(
  records: RawCuentasMayorRecord[],
  sheetName: string,
  extra?: {
    activeMapping?: ColumnMappingConfig;
    sheetsData?: Record<string, SheetMetadata>;
    sheetNames?: string[];
  }
): Promise<CuentasMayorCachedDataset> {
  const syncedAt = new Date().toISOString();
  const fullEntry: CuentasMayorCachedDataset = {
    key: 'cuentas-mayor',
    records,
    sheetName,
    syncedAt,
    schemaVersion: DATASET_CACHE_SCHEMA_VERSION,
    activeMapping: extra?.activeMapping,
    sheetsData: extra?.sheetsData,
    sheetNames: extra?.sheetNames,
  };
  memoryCache.cuentasMayor = fullEntry;

  // Store compact payload in IndexedDB (without duplicating rawJson inside sheetsData)
  const dbEntry: CuentasMayorCachedDataset = {
    key: 'cuentas-mayor',
    records,
    sheetName,
    syncedAt,
    schemaVersion: DATASET_CACHE_SCHEMA_VERSION,
    activeMapping: extra?.activeMapping,
    sheetNames: extra?.sheetNames,
  };

  try {
    const db = await openCacheDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(dbEntry);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Fallback cleanly to in-memory cache
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(LINKED_SHEETS_UPDATED_EVENT, { detail: { key: 'cuentas-mayor' } })
    );
  }
  return fullEntry;
}

export async function loadCachedCuentasMayor(): Promise<CuentasMayorCachedDataset | null> {
  if (
    memoryCache.cuentasMayor &&
    memoryCache.cuentasMayor.records.length > 0 &&
    memoryCache.cuentasMayor.schemaVersion === DATASET_CACHE_SCHEMA_VERSION
  ) {
    return memoryCache.cuentasMayor;
  }
  try {
    const db = await openCacheDb();
    const res = await new Promise<CuentasMayorCachedDataset | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get('cuentas-mayor');
      req.onsuccess = () =>
        resolve((req.result as CuentasMayorCachedDataset | undefined) || null);
      req.onerror = () => reject(req.error);
    });
    if (res && res.records?.length > 0 && res.schemaVersion === DATASET_CACHE_SCHEMA_VERSION) {
      memoryCache.cuentasMayor = res;
      return res;
    }
    return null;
  } catch {
    if (memoryCache.cuentasMayor?.schemaVersion === DATASET_CACHE_SCHEMA_VERSION) {
      return memoryCache.cuentasMayor;
    }
    return null;
  }
}

async function saveSinglePayloadCache<T>(
  key: 'credito' | 'inventario' | 'proveedores' | 'ligado' | 'mercaderias',
  data: T,
  sheetName: string
): Promise<SinglePayloadCachedDataset<T>> {
  const entry: SinglePayloadCachedDataset<T> = {
    key,
    data,
    sheetName,
    syncedAt: new Date().toISOString(),
    schemaVersion: SINGLE_PAYLOAD_SCHEMA_VERSIONS[key],
  };
  (memoryCache as Record<string, unknown>)[key] = entry;

  try {
    const db = await openCacheDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(entry);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Fallback cleanly to in-memory cache
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent(LINKED_SHEETS_UPDATED_EVENT, { detail: { key } })
    );
  }
  return entry;
}

async function loadSinglePayloadCache<T>(
  key: 'credito' | 'inventario' | 'proveedores' | 'ligado' | 'mercaderias'
): Promise<SinglePayloadCachedDataset<T> | null> {
  const expectedVersion = SINGLE_PAYLOAD_SCHEMA_VERSIONS[key];
  const mem = (memoryCache as Record<string, SinglePayloadCachedDataset<T> | undefined>)[key];
  if (mem && mem.data) {
    if (mem.schemaVersion !== expectedVersion) {
      return null;
    }
    return mem;
  }
  try {
    const db = await openCacheDb();
    const res = await new Promise<SinglePayloadCachedDataset<T> | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(key);
      req.onsuccess = () =>
        resolve((req.result as SinglePayloadCachedDataset<T> | undefined) || null);
      req.onerror = () => reject(req.error);
    });
    if (res && res.data) {
      if (res.schemaVersion !== expectedVersion) {
        return null;
      }
      (memoryCache as Record<string, unknown>)[key] = res;
      return res;
    }
    return null;
  } catch {
    if (mem?.schemaVersion !== expectedVersion) {
      return null;
    }
    return mem || null;
  }
}

export async function saveCachedOperativosBundle(bundle: OperativosSheetsBundle): Promise<void> {
  const tasks: Promise<unknown>[] = [];
  if (bundle.credito) {
    tasks.push(saveSinglePayloadCache('credito', bundle.credito, bundle.credito.sheetTitle));
  }
  if (bundle.inventario) {
    tasks.push(saveSinglePayloadCache('inventario', bundle.inventario, bundle.inventario.sheetTitle));
  }
  if (bundle.proveedores) {
    tasks.push(saveSinglePayloadCache('proveedores', bundle.proveedores, bundle.proveedores.sheetTitle));
  }
  if (bundle.ligado) {
    tasks.push(saveSinglePayloadCache('ligado', bundle.ligado, bundle.ligado.sheetTitle));
  }
  if (bundle.mercaderias) {
    tasks.push(saveSinglePayloadCache('mercaderias', bundle.mercaderias, bundle.mercaderias.sheetTitle));
  }
  await Promise.all(tasks);
}

export const saveCachedCredito = (data: CarteraCreditoSheetData) =>
  saveSinglePayloadCache('credito', data, data.sheetTitle);
export const loadCachedCredito = () =>
  loadSinglePayloadCache<CarteraCreditoSheetData>('credito');

export const saveCachedInventario = (data: InventarioCtoVtasSheetData) =>
  saveSinglePayloadCache('inventario', data, data.sheetTitle);
export const loadCachedInventario = () =>
  loadSinglePayloadCache<InventarioCtoVtasSheetData>('inventario');

export const saveCachedProveedores = (data: ProveedoresSheetData) =>
  saveSinglePayloadCache('proveedores', data, data.sheetTitle);
export const loadCachedProveedores = () =>
  loadSinglePayloadCache<ProveedoresSheetData>('proveedores');

export const saveCachedLigado = (data: LigadoSheetData) =>
  saveSinglePayloadCache('ligado', data, data.sheetTitle);
export const loadCachedLigado = () =>
  loadSinglePayloadCache<LigadoSheetData>('ligado');

export const saveCachedMercaderias = (data: MercaderiasSheetData) =>
  saveSinglePayloadCache('mercaderias', data, data.sheetTitle);
export const loadCachedMercaderias = () =>
  loadSinglePayloadCache<MercaderiasSheetData>('mercaderias');

export function subscribeLinkedSheetsCache(
  key: LinkedSheetCacheKey,
  listener: () => void
): () => void {
  if (typeof window === 'undefined') return () => {};
  const handler = (e: Event) => {
    const custom = e as CustomEvent<{ key?: string }>;
    if (!custom.detail?.key || custom.detail.key === key) {
      listener();
    }
  };
  window.addEventListener(LINKED_SHEETS_UPDATED_EVENT, handler);
  return () => {
    window.removeEventListener(LINKED_SHEETS_UPDATED_EVENT, handler);
  };
}
