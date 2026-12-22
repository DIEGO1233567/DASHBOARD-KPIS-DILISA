import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import {
  KPI_PERIOD_OPTIONS,
  type IsrPeriodOverrideData,
  type IvaPeriodOverrideData,
  type KpiAuditHistoryEntry,
  type KpiDatabaseState,
  type KpiId,
  type KpiPeriodPayload,
} from '../types/kpiDatabase';
import { isKpiPeriodsAllZero } from '../utils/ivaIsrSheetsSync';

const LOCAL_KPI_DB_STORAGE_KEY = 'liverpool_kpi_db_v2';
const LEGACY_LOCAL_ISR_DB_STORAGE_KEY = 'liverpool_isr_kpi_db_v1';
const ENABLED_DB_KPIS: ReadonlySet<KpiId> = new Set<KpiId>(['rubro-iva', 'rubro-isr']);

const ENABLED_KPI_LABELS: Record<string, string> = {
  'rubro-iva': 'IVA (Impuesto al Valor Agregado)',
  'rubro-isr': 'ISR (Impuesto Sobre la Renta)',
};

export type BatchPeriodPayload = IsrPeriodOverrideData | IvaPeriodOverrideData;

interface KpiDatabaseContextValue {
  dbState: KpiDatabaseState;
  loading: boolean;
  saving: boolean;
  error: string | null;
  refreshDb: () => Promise<void>;
  saveKpiPeriodData: (
    kpiId: KpiId,
    periodKey: string,
    payload: KpiPeriodPayload
  ) => Promise<KpiDatabaseState>;
  saveKpiBatchPeriods: (
    kpiId: KpiId,
    periods: Record<string, BatchPeriodPayload>,
    replaceAll?: boolean
  ) => Promise<KpiDatabaseState>;
  saveIsrBatchPeriods: (
    periods: Record<string, IsrPeriodOverrideData>,
    replaceAll?: boolean
  ) => Promise<KpiDatabaseState>;
  deleteKpiPeriodData: (kpiId: KpiId, periodKey: string) => Promise<KpiDatabaseState>;
  resetKpiData: (kpiId: KpiId) => Promise<KpiDatabaseState>;
  isUploadModalOpen: boolean;
  selectedModalKpiId: KpiId;
  selectedModalPeriod: string;
  openUploadModal: (kpiId?: KpiId, periodKey?: string) => void;
  closeUploadModal: () => void;
  setSelectedModalKpiId: (id: KpiId) => void;
  setSelectedModalPeriod: (period: string) => void;
}

const EMPTY_DB_STATE: KpiDatabaseState = {
  version: 1,
  updatedAt: '',
  kpis: {},
  history: [],
};

class NonJsonResponseError extends Error {
  status: number;
  htmlTitle: string;

  constructor(status: number, htmlTitle: string) {
    const detail = htmlTitle ? ` (${htmlTitle})` : '';
    super(`El servidor devolvió una respuesta HTML inesperada (HTTP ${status}${detail}).`);
    this.name = 'NonJsonResponseError';
    this.status = status;
    this.htmlTitle = htmlTitle;
  }
}

function readLocalKpiDb(): KpiDatabaseState | null {
  try {
    const raw =
      localStorage.getItem(LOCAL_KPI_DB_STORAGE_KEY) ||
      localStorage.getItem(LEGACY_LOCAL_ISR_DB_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<KpiDatabaseState>;
    if (!parsed || typeof parsed !== 'object') return null;
    const kpis: Partial<Record<KpiId, KpiDatabaseState['kpis'][KpiId]>> = {};
    if (parsed.kpis && typeof parsed.kpis === 'object') {
      const ivaRec = parsed.kpis['rubro-iva'];
      if (ivaRec && !isKpiPeriodsAllZero('rubro-iva', ivaRec.periods)) {
        kpis['rubro-iva'] = ivaRec;
      }
      const isrRec = parsed.kpis['rubro-isr'];
      if (isrRec && !isKpiPeriodsAllZero('rubro-isr', isrRec.periods)) {
        kpis['rubro-isr'] = isrRec;
      }
    }
    return {
      version: typeof parsed.version === 'number' ? parsed.version : 1,
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
      kpis,
      history: Array.isArray(parsed.history)
        ? parsed.history.filter((h) => ENABLED_DB_KPIS.has(h.kpiId))
        : [],
    };
  } catch {
    return null;
  }
}

function writeLocalKpiDb(state: KpiDatabaseState): void {
  try {
    // Persistir únicamente IVA e ISR para conservar intactos los demás 10 KPIs
    const filteredKpis: Partial<Record<KpiId, KpiDatabaseState['kpis'][KpiId]>> = {};
    if (state.kpis['rubro-iva']) filteredKpis['rubro-iva'] = state.kpis['rubro-iva'];
    if (state.kpis['rubro-isr']) filteredKpis['rubro-isr'] = state.kpis['rubro-isr'];

    const filtered: KpiDatabaseState = {
      version: state.version || 1,
      updatedAt: state.updatedAt || new Date().toISOString(),
      kpis: filteredKpis,
      history: (state.history || []).filter((h) => ENABLED_DB_KPIS.has(h.kpiId)).slice(0, 100),
    };
    localStorage.setItem(LOCAL_KPI_DB_STORAGE_KEY, JSON.stringify(filtered));
  } catch {
    // Ignorar si el almacenamiento del navegador está lleno o restringido
  }
}

async function parseJsonSafely<T>(res: Response): Promise<T> {
  const text = await res.text();
  const trimmed = text.trim();
  const contentType = (res.headers.get('content-type') || '').toLowerCase();

  if (
    trimmed.startsWith('<') ||
    (!contentType.includes('application/json') && !trimmed.startsWith('{') && !trimmed.startsWith('['))
  ) {
    const titleMatch = trimmed.match(/<title[^>]*>([^<]+)<\/title>/i);
    const htmlTitle = titleMatch ? titleMatch[1].trim() : '';
    throw new NonJsonResponseError(res.status, htmlTitle);
  }

  try {
    return JSON.parse(trimmed) as T;
  } catch {
    throw new NonJsonResponseError(res.status, 'JSON incompleto');
  }
}

async function fetchJsonWithRetry<T>(
  url: string,
  init: RequestInit,
  retries = 2
): Promise<{ res: Response; body: T }> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, {
        credentials: 'same-origin',
        cache: 'no-store',
        ...init,
      });
      const body = await parseJsonSafely<T>(res);
      return { res, body };
    } catch (err) {
      lastError = err;
      const isRetryable =
        err instanceof NonJsonResponseError &&
        (err.status === 0 || err.status === 502 || err.status === 503 || err.status === 504 || err.status >= 500);
      const isNetworkErr = err instanceof TypeError;
      if (attempt < retries && (isRetryable || isNetworkErr)) {
        await new Promise((resolve) => setTimeout(resolve, 600 * (attempt + 1)));
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

function getPeriodLabel(key: string): string {
  return KPI_PERIOD_OPTIONS.find((p) => p.key === key)?.label || key;
}

function summarizePayloadCounts(kpiId: KpiId, payload: KpiPeriodPayload): string {
  if (kpiId === 'rubro-iva') {
    const p = payload as IvaPeriodOverrideData;
    const parts: string[] = [];
    if (p.contralorRows?.length) parts.push(`${p.contralorRows.length} Contralores`);
    if (p.sociedadRows?.length) parts.push(`${p.sociedadRows.length} Sociedades`);
    if (p.movimientosRows?.length) parts.push(`${p.movimientosRows.length} Movimientos`);
    return parts.join(' • ') || 'Base IVA actualizada';
  }
  const p = payload as IsrPeriodOverrideData;
  return `${p.contralorRows?.length || 0} Contralores • ${p.sociedadRows?.length || 0} Sociedades`;
}

function buildLocalUpdatedState(
  prev: KpiDatabaseState,
  kpiId: KpiId,
  updater: (currentPeriods: Record<string, KpiPeriodPayload>) => {
    nextPeriods: Record<string, KpiPeriodPayload>;
    historyEntry: KpiAuditHistoryEntry;
  }
): KpiDatabaseState {
  const now = new Date().toISOString();
  const existingPeriods = { ...(prev.kpis[kpiId]?.periods || {}) };
  const { nextPeriods, historyEntry } = updater(existingPeriods);
  const nextKpis: Partial<Record<KpiId, KpiDatabaseState['kpis'][KpiId]>> = { ...prev.kpis };

  if (Object.keys(nextPeriods).length > 0) {
    nextKpis[kpiId] = {
      kpiId,
      updatedAt: now,
      periods: nextPeriods,
    };
  } else {
    delete nextKpis[kpiId];
  }

  return {
    version: prev.version || 1,
    updatedAt: now,
    kpis: nextKpis,
    history: [historyEntry, ...(prev.history || [])].slice(0, 100),
  };
}

const KpiDatabaseContext = createContext<KpiDatabaseContextValue | undefined>(undefined);

export const KpiDatabaseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [dbState, setDbState] = useState<KpiDatabaseState>(() => readLocalKpiDb() || EMPTY_DB_STATE);
  const dbStateRef = useRef<KpiDatabaseState>(dbState);
  dbStateRef.current = dbState;

  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [isUploadModalOpen, setIsUploadModalOpen] = useState<boolean>(false);
  const [selectedModalKpiId, setSelectedModalKpiIdState] = useState<KpiId>('rubro-isr');
  const [selectedModalPeriod, setSelectedModalPeriod] = useState<string>('acumulado');

  const setSelectedModalKpiId = useCallback((id: KpiId) => {
    if (ENABLED_DB_KPIS.has(id)) {
      setSelectedModalKpiIdState(id);
    }
  }, []);

  const refreshDb = useCallback(async () => {
    try {
      setError(null);
      const { res, body } = await fetchJsonWithRetry<KpiDatabaseState>(
        '/api/kpi-db',
        { headers: { Accept: 'application/json' } },
        1
      );
      if (!res.ok) {
        throw new Error(`Error al consultar la base de datos (${res.status})`);
      }

      const localBackup = readLocalKpiDb();
      const mergedKpis: Partial<Record<KpiId, KpiDatabaseState['kpis'][KpiId]>> = {};

      for (const kpiId of ['rubro-iva', 'rubro-isr'] as const) {
        const rawServerRec = body?.kpis?.[kpiId];
        const rawLocalRec = localBackup?.kpis?.[kpiId];
        const serverRec =
          rawServerRec && !isKpiPeriodsAllZero(kpiId, rawServerRec.periods) ? rawServerRec : undefined;
        const localRec =
          rawLocalRec && !isKpiPeriodsAllZero(kpiId, rawLocalRec.periods) ? rawLocalRec : undefined;
        const serverHas = Boolean(serverRec?.periods && Object.keys(serverRec.periods).length > 0);
        const localHas = Boolean(localRec?.periods && Object.keys(localRec.periods).length > 0);

        if (serverHas && localHas) {
          const serverTime = Date.parse(serverRec?.updatedAt || '') || 0;
          const localTime = Date.parse(localRec?.updatedAt || '') || 0;
          mergedKpis[kpiId] = localTime > serverTime ? localRec : serverRec;
        } else if (serverHas) {
          mergedKpis[kpiId] = serverRec;
        } else if (localHas) {
          mergedKpis[kpiId] = localRec;
        }
      }

      const mergedHistory =
        body.history?.length > 0
          ? body.history.filter((h) => ENABLED_DB_KPIS.has(h.kpiId))
          : (localBackup?.history || []).filter((h) => ENABLED_DB_KPIS.has(h.kpiId));

      const mergedState: KpiDatabaseState = {
        version: body.version || 1,
        updatedAt: body.updatedAt || localBackup?.updatedAt || '',
        kpis: mergedKpis,
        history: mergedHistory,
      };

      setDbState(mergedState);
      writeLocalKpiDb(mergedState);
    } catch (err) {
      console.error('[KpiDatabaseContext] fetch error:', err);
      const localBackup = readLocalKpiDb();
      if (localBackup) {
        setDbState(localBackup);
      }
      setError(err instanceof Error ? err.message : 'No se pudo cargar la base de datos');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshDb();
  }, [refreshDb]);

  useEffect(() => {
    const syncFromLocal = (evt?: Event) => {
      const customEvt = evt as CustomEvent<{ state?: KpiDatabaseState }> | undefined;
      if (customEvt?.detail?.state && customEvt.detail.state.kpis) {
        setDbState(customEvt.detail.state);
        return;
      }
      const local = readLocalKpiDb();
      if (local) {
        setDbState(local);
      }
    };
    const handleStorage = (e: StorageEvent) => {
      if (e.key === LOCAL_KPI_DB_STORAGE_KEY) {
        syncFromLocal();
      }
    };
    window.addEventListener('kpi-db-updated', syncFromLocal);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('kpi-db-updated', syncFromLocal);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  const saveKpiPeriodData = useCallback(
    async (kpiId: KpiId, periodKey: string, payload: KpiPeriodPayload) => {
      if (!ENABLED_DB_KPIS.has(kpiId)) {
        throw new Error('Por el momento únicamente los KPIs de IVA e ISR están habilitados para base de datos.');
      }
      setSaving(true);
      setError(null);
      const normPeriod = periodKey.toLowerCase();
      try {
        const { res, body } = await fetchJsonWithRetry<KpiDatabaseState & { error?: string }>(
          `/api/kpi-db/${encodeURIComponent(kpiId)}/period/${encodeURIComponent(normPeriod)}`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'X-Requested-With': 'KpiDashboardClient',
            },
            body: JSON.stringify(payload),
          },
          2
        );
        if (!res.ok) {
          throw new Error(body?.error || `Error al guardar en base de datos (${res.status})`);
        }
        setDbState(body as KpiDatabaseState);
        writeLocalKpiDb(body as KpiDatabaseState);
        return body as KpiDatabaseState;
      } catch (err) {
        if (err instanceof NonJsonResponseError || err instanceof TypeError) {
          const now = new Date().toISOString();
          const nextState = buildLocalUpdatedState(dbStateRef.current, kpiId, (currentPeriods) => ({
            nextPeriods: {
              ...currentPeriods,
              [normPeriod]: payload,
            },
            historyEntry: {
              id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
              kpiId,
              kpiNombre: ENABLED_KPI_LABELS[kpiId] || kpiId,
              periodKey: normPeriod,
              periodLabel: getPeriodLabel(normPeriod),
              filename: payload.meta?.filename || `Base_Tablero_${kpiId === 'rubro-iva' ? 'IVA' : 'ISR'}.xlsx`,
              uploadedBy: payload.meta?.uploadedBy || 'Usuario Tablero',
              updatedAt: now,
              rowCountSummary: summarizePayloadCounts(kpiId, payload),
              action: 'upload',
            },
          }));
          setDbState(nextState);
          writeLocalKpiDb(nextState);
          return nextState;
        }
        const msg = err instanceof Error ? err.message : 'Error al guardar base de datos';
        setError(msg);
        throw err;
      } finally {
        setSaving(false);
      }
    },
    []
  );

  const saveKpiBatchPeriods = useCallback(
    async (
      kpiId: KpiId,
      periods: Record<string, BatchPeriodPayload>,
      replaceAll = false
    ) => {
      if (!ENABLED_DB_KPIS.has(kpiId)) {
        throw new Error('Por el momento únicamente los KPIs de IVA e ISR están habilitados para base de datos.');
      }
      setSaving(true);
      setError(null);

      // Ordenar meses primero y dejar 'acumulado' al final para envío progresivo ligero (evita 413 en proxies)
      const entries = Object.entries(periods).sort(([a], [b]) => {
        if (a === 'acumulado') return 1;
        if (b === 'acumulado') return -1;
        const idxA = KPI_PERIOD_OPTIONS.findIndex((p) => p.key === a);
        const idxB = KPI_PERIOD_OPTIONS.findIndex((p) => p.key === b);
        return idxA - idxB;
      });

      if (entries.length === 0) {
        setSaving(false);
        throw new Error('No se encontraron periodos para guardar.');
      }

      const monthKeys = entries.map(([k]) => k).filter((k) => k !== 'acumulado');
      const summaryLabel =
        monthKeys.length > 0
          ? `${monthKeys.map((k) => getPeriodLabel(k)).join(', ')}${periods.acumulado ? ' + Acumulado' : ''}`
          : getPeriodLabel(entries[0][0]);

      try {
        let latestDb: KpiDatabaseState | null = null;

        for (let i = 0; i < entries.length; i++) {
          const [pKey, pPayload] = entries[i];
          const isFirst = i === 0;
          const isLast = i === entries.length - 1;

          const { res, body } = await fetchJsonWithRetry<KpiDatabaseState & { error?: string }>(
            `/api/kpi-db/${encodeURIComponent(kpiId)}/batch`,
            {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'X-Requested-With': 'KpiDashboardClient',
              },
              body: JSON.stringify({
                periods: { [pKey]: pPayload },
                replaceAll: isFirst ? replaceAll : false,
                skipHistory: !isLast,
                summaryLabel: isLast ? summaryLabel : undefined,
                totalPeriods: isLast ? entries.length : undefined,
              }),
            },
            2
          );

          if (!res.ok) {
            throw new Error(body?.error || `Error al guardar periodo ${getPeriodLabel(pKey)} (${res.status})`);
          }
          latestDb = body as KpiDatabaseState;
        }

        if (!latestDb) {
          throw new Error('No se recibió respuesta del servidor.');
        }
        setDbState(latestDb);
        writeLocalKpiDb(latestDb);
        return latestDb;
      } catch (err) {
        if (err instanceof NonJsonResponseError || err instanceof TypeError) {
          const now = new Date().toISOString();
          const acumPayload = periods.acumulado || entries[0][1];
          const nextState = buildLocalUpdatedState(dbStateRef.current, kpiId, (currentPeriods) => ({
            nextPeriods: replaceAll ? { ...periods } : { ...currentPeriods, ...periods },
            historyEntry: {
              id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
              kpiId,
              kpiNombre: ENABLED_KPI_LABELS[kpiId] || kpiId,
              periodKey: entries.length > 1 ? 'lote' : entries[0][0],
              periodLabel: summaryLabel,
              filename:
                acumPayload.meta?.filename ||
                `Base_Tablero_${kpiId === 'rubro-iva' ? 'IVA' : 'ISR'}.xlsx`,
              uploadedBy: acumPayload.meta?.uploadedBy || 'Usuario Tablero',
              updatedAt: now,
              rowCountSummary: `${entries.length} periodo(s) • ${summarizePayloadCounts(kpiId, acumPayload)}`,
              action: 'upload',
            },
          }));
          setDbState(nextState);
          writeLocalKpiDb(nextState);
          return nextState;
        }
        const msg = err instanceof Error ? err.message : 'Error al guardar lote en base de datos';
        setError(msg);
        throw err;
      } finally {
        setSaving(false);
      }
    },
    []
  );

  const saveIsrBatchPeriods = useCallback(
    (periods: Record<string, IsrPeriodOverrideData>, replaceAll = false) =>
      saveKpiBatchPeriods('rubro-isr', periods, replaceAll),
    [saveKpiBatchPeriods]
  );

  const deleteKpiPeriodData = useCallback(async (kpiId: KpiId, periodKey: string) => {
    if (!ENABLED_DB_KPIS.has(kpiId)) {
      throw new Error('Por el momento únicamente los KPIs de IVA e ISR están habilitados en la base de datos.');
    }
    setSaving(true);
    setError(null);
    const normPeriod = periodKey.toLowerCase();
    try {
      const { res, body } = await fetchJsonWithRetry<KpiDatabaseState & { error?: string }>(
        `/api/kpi-db/${encodeURIComponent(kpiId)}/period/${encodeURIComponent(normPeriod)}`,
        {
          method: 'DELETE',
          headers: {
            'X-Requested-With': 'KpiDashboardClient',
          },
        },
        1
      );
      if (!res.ok) {
        throw new Error(body?.error || `Error al restablecer el periodo (${res.status})`);
      }
      setDbState(body as KpiDatabaseState);
      writeLocalKpiDb(body as KpiDatabaseState);
      return body as KpiDatabaseState;
    } catch (err) {
      if (err instanceof NonJsonResponseError || err instanceof TypeError) {
        const now = new Date().toISOString();
        const nextState = buildLocalUpdatedState(dbStateRef.current, kpiId, (currentPeriods) => {
          const updated = { ...currentPeriods };
          delete updated[normPeriod];
          return {
            nextPeriods: updated,
            historyEntry: {
              id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
              kpiId,
              kpiNombre: ENABLED_KPI_LABELS[kpiId] || kpiId,
              periodKey: normPeriod,
              periodLabel: getPeriodLabel(normPeriod),
              filename: 'Restablecer periodo',
              uploadedBy: 'Usuario Tablero',
              updatedAt: now,
              rowCountSummary: 'Restablecido a base oficial',
              action: 'delete_period',
            },
          };
        });
        setDbState(nextState);
        writeLocalKpiDb(nextState);
        return nextState;
      }
      const msg = err instanceof Error ? err.message : 'Error al eliminar periodo';
      setError(msg);
      throw err;
    } finally {
      setSaving(false);
    }
  }, []);

  const resetKpiData = useCallback(async (kpiId: KpiId) => {
    if (!ENABLED_DB_KPIS.has(kpiId)) {
      throw new Error('Por el momento únicamente los KPIs de IVA e ISR están habilitados en la base de datos.');
    }
    setSaving(true);
    setError(null);
    try {
      const { res, body } = await fetchJsonWithRetry<KpiDatabaseState & { error?: string }>(
        `/api/kpi-db/${encodeURIComponent(kpiId)}`,
        {
          method: 'DELETE',
          headers: {
            'X-Requested-With': 'KpiDashboardClient',
          },
        },
        1
      );
      if (!res.ok) {
        throw new Error(body?.error || `Error al restablecer KPI (${res.status})`);
      }
      setDbState(body as KpiDatabaseState);
      writeLocalKpiDb(body as KpiDatabaseState);
      return body as KpiDatabaseState;
    } catch (err) {
      if (err instanceof NonJsonResponseError || err instanceof TypeError) {
        const now = new Date().toISOString();
        const nextState = buildLocalUpdatedState(dbStateRef.current, kpiId, () => ({
          nextPeriods: {},
          historyEntry: {
            id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
            kpiId,
            kpiNombre: ENABLED_KPI_LABELS[kpiId] || kpiId,
            periodKey: 'todos',
            periodLabel: 'Todos los periodos',
            filename: 'Restablecer KPI',
            uploadedBy: 'Usuario Tablero',
            updatedAt: now,
            rowCountSummary: 'KPI completo restablecido a base oficial',
            action: 'reset_kpi',
          },
        }));
        setDbState(nextState);
        writeLocalKpiDb(nextState);
        return nextState;
      }
      const msg = err instanceof Error ? err.message : 'Error al restablecer KPI';
      setError(msg);
      throw err;
    } finally {
      setSaving(false);
    }
  }, []);

  const openUploadModal = useCallback((kpiId?: KpiId, periodKey?: string) => {
    if (kpiId && ENABLED_DB_KPIS.has(kpiId)) {
      setSelectedModalKpiIdState(kpiId);
    }
    if (periodKey) setSelectedModalPeriod(periodKey.toLowerCase());
    setIsUploadModalOpen(true);
  }, []);

  const closeUploadModal = useCallback(() => {
    setIsUploadModalOpen(false);
  }, []);

  return (
    <KpiDatabaseContext.Provider
      value={{
        dbState,
        loading,
        saving,
        error,
        refreshDb,
        saveKpiPeriodData,
        saveKpiBatchPeriods,
        saveIsrBatchPeriods,
        deleteKpiPeriodData,
        resetKpiData,
        isUploadModalOpen,
        selectedModalKpiId,
        selectedModalPeriod,
        openUploadModal,
        closeUploadModal,
        setSelectedModalKpiId,
        setSelectedModalPeriod,
      }}
    >
      {children}
    </KpiDatabaseContext.Provider>
  );
};

export function useKpiDatabase(): KpiDatabaseContextValue {
  const ctx = useContext(KpiDatabaseContext);
  if (!ctx) {
    throw new Error('useKpiDatabase must be used inside KpiDatabaseProvider');
  }
  return ctx;
}
