import type { AsociadoRecord } from '../kpi-individuales/asociados-app/types';
import type { IntercoRecord } from '../kpi-individuales/interempresas-app/types';
import type { SocRecord } from '../kpi-individuales/imss-app/data/imssData';

export const LINKED_SHEETS_UPDATED_EVENT = 'kpi-linked-sheets-updated';

const DB_NAME = 'kpi_linked_sheets_cache_v1';
const DB_VERSION = 1;
const STORE_NAME = 'sheets_cache';

export type LinkedSheetCacheKey = 'asociados' | 'interempresas' | 'imss';

export interface CachedSheetDataset<T> {
  key: LinkedSheetCacheKey;
  records: T[];
  sheetName: string;
  syncedAt: string;
}

const memoryCache: {
  asociados?: CachedSheetDataset<AsociadoRecord>;
  interempresas?: CachedSheetDataset<IntercoRecord>;
  imss?: CachedSheetDataset<SocRecord>;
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
  if (memoryCache.asociados && memoryCache.asociados.records.length > 0) {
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
    if (res && res.records?.length > 0) {
      memoryCache.asociados = res;
      return res;
    }
    return null;
  } catch {
    return memoryCache.asociados || null;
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
  if (memoryCache.interempresas && memoryCache.interempresas.records.length > 0) {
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
    if (res && res.records?.length > 0) {
      memoryCache.interempresas = res;
      return res;
    }
    return null;
  } catch {
    return memoryCache.interempresas || null;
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
  if (memoryCache.imss && memoryCache.imss.records.length > 0) {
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
    if (res && res.records?.length > 0) {
      memoryCache.imss = res;
      return res;
    }
    return null;
  } catch {
    return memoryCache.imss || null;
  }
}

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
