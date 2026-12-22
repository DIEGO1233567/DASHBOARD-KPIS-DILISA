import * as XLSX from 'xlsx';
import {
  buildWorkbookFromSheetMatrices,
  normalizeText,
  parseIsrWorkbook,
  parseIvaWorkbook,
  type ParsedKpiUploadResult,
} from './kpiExcelParser';
import { parseCsvTextToRawRows } from '../../utils/excelParser';
import {
  KPI_PERIOD_OPTIONS,
  type IsrPeriodOverrideData,
  type IvaPeriodOverrideData,
  type KpiDatabaseState,
} from '../types/kpiDatabase';

export const IVA_SHEET_URL =
  'https://docs.google.com/spreadsheets/d/1pXUWprC3KEPv80vy5K8VlAcScisNpBRrsPNFxAT1OE8/edit?usp=sharing';
export const IVA_FILE_ID = '1pXUWprC3KEPv80vy5K8VlAcScisNpBRrsPNFxAT1OE8';

export const ISR_SHEET_URL =
  'https://docs.google.com/spreadsheets/d/1S9paXxMTBFgfWhd8qF5OmdHfIgf5WhcIC9bTGmNA0IE/edit?usp=sharing';
export const ISR_FILE_ID = '1S9paXxMTBFgfWhd8qF5OmdHfIgf5WhcIC9bTGmNA0IE';

export const KPI_DB_UPDATED_EVENT = 'kpi-db-updated';
const LOCAL_KPI_DB_STORAGE_KEY = 'liverpool_kpi_db_v2';

export type SupportedSheetKpiId = 'rubro-iva' | 'rubro-isr';
export type SheetsAuthFailureReason = 'missing_auth' | 'token_expired' | 'permission_denied';

export class KpiSheetsAuthRequiredError extends Error {
  reason: SheetsAuthFailureReason;
  constructor(message: string, reason: SheetsAuthFailureReason = 'missing_auth') {
    super(message);
    this.name = 'KpiSheetsAuthRequiredError';
    this.reason = reason;
  }
}

interface InspectedSheetTab {
  sheetId: number;
  title: string;
  hidden?: boolean;
  rowCount?: number;
  columnCount?: number;
  previewRows?: unknown[][];
}

export interface KpiSheetSyncResult {
  kpiId: SupportedSheetKpiId;
  periodsMap: Record<string, IvaPeriodOverrideData | IsrPeriodOverrideData>;
  sheetTitle: string;
  parsed: ParsedKpiUploadResult;
}

async function handleFetchErrorResponse(
  res: Response,
  hasToken: boolean,
  kpiLabel: string
): Promise<never> {
  const errJson = await res.json().catch(() => null);
  const details = errJson?.details || errJson?.error || `HTTP ${res.status}`;
  const authStatus = errJson?.authStatus;
  if (!hasToken && (res.status === 401 || res.status === 403 || authStatus === 401 || authStatus === 403)) {
    throw new KpiSheetsAuthRequiredError(
      'Inicia sesión una sola vez con tu cuenta de Google corporativa para acceder a todos los tableros.',
      'missing_auth'
    );
  }
  if (res.status === 401 || authStatus === 401 || (hasToken && String(details).includes('HTTP 401'))) {
    throw new KpiSheetsAuthRequiredError(
      'Tu sesión de Google expiró. Reconectando con tu cuenta corporativa...',
      'token_expired'
    );
  }
  if ((res.status === 403 || authStatus === 403) && !String(details).includes('exportSizeLimitExceeded')) {
    throw new KpiSheetsAuthRequiredError(
      `No se pudo acceder a la hoja de ${kpiLabel} (${details}).`,
      'permission_denied'
    );
  }
  throw new Error(`No se pudo descargar la hoja de Google Sheets de ${kpiLabel} (${details}).`);
}

const NON_DATA_TAB_TOKENS = [
  'estatus',
  'seguimiento',
  'aclaracion',
  'aclaraciones',
  'comentario',
  'comentarios',
  'bitacora',
  'catalogo',
  'plantilla',
];

function isIvaPayloadAllZero(payload: IvaPeriodOverrideData | undefined): boolean {
  if (!payload) return false;
  const rows = payload.sociedadRows || [];
  const cRows = payload.contralorRows || [];
  if (rows.length === 0 && cRows.length === 0) return false;
  const socAllZero = rows.every(
    (r) =>
      Number(r.cuenta22000011 || 0) === 0 &&
      Number(r.declaracionMensual || 0) === 0 &&
      Number(r.movimientosConciliacion || 0) === 0 &&
      Number(r.diferenciaReal || 0) === 0 &&
      Number(r.kpi || 0) === 0
  );
  const conAllZero = cRows.every(
    (r) =>
      Number(r.cuenta22000011 || 0) === 0 &&
      Number(r.declaracionMensual || 0) === 0 &&
      Number(r.movimientosConciliacion || 0) === 0 &&
      Number(r.diferenciaReal || 0) === 0 &&
      Number(r.kpi || 0) === 0
  );
  return socAllZero && conAllZero;
}

function isIsrPayloadAllZero(payload: IsrPeriodOverrideData | undefined): boolean {
  if (!payload) return false;
  const rows = payload.sociedadRows || [];
  const cRows = payload.contralorRows || [];
  if (rows.length === 0 && cRows.length === 0) return false;
  const socAllZero = rows.every(
    (r) =>
      Number(r.sdo22000001 || 0) === 0 &&
      Number(r.provisionIsrAnual || 0) === 0 &&
      Number(r.movimientosConciliacion || 0) === 0 &&
      Number(r.totalMovConciliados || 0) === 0 &&
      Number(r.provPpIsr || 0) === 0 &&
      Number(r.declaracion || 0) === 0 &&
      Number(r.diferencia || 0) === 0 &&
      Number(r.kpi || 0) === 0
  );
  const conAllZero = cRows.every(
    (r) =>
      Number(r.sdo22000001 || 0) === 0 &&
      Number(r.provisionIsrAnual || 0) === 0 &&
      Number(r.movimientosConciliacion || 0) === 0 &&
      Number(r.totalMovConciliados || 0) === 0 &&
      Number(r.provPpIsr || 0) === 0 &&
      Number(r.declaracion || 0) === 0 &&
      Number(r.diferencia || 0) === 0 &&
      Number(r.kpi || 0) === 0
  );
  return socAllZero && conAllZero;
}

export function isKpiPeriodsAllZero(
  kpiId: SupportedSheetKpiId,
  periods: Record<string, unknown> | undefined
): boolean {
  if (!periods || typeof periods !== 'object') return false;
  const vals = Object.values(periods).filter(Boolean);
  if (vals.length === 0) return false;
  if (kpiId === 'rubro-iva') {
    return vals.every((p) => isIvaPayloadAllZero(p as IvaPeriodOverrideData));
  }
  return vals.every((p) => isIsrPayloadAllZero(p as IsrPeriodOverrideData));
}

function scoreIvaTab(tab: InspectedSheetTab): number {
  const n = normalizeText(tab.title);
  let score = 0;
  if (n === 'base' || n === 'base iva') score += 50;
  else if (n === 'base tablero' || n === 'base tablero iva' || n === 'basetablero') score += 45;
  else if (n.includes('base')) score += 20;
  else if (n.includes('iva')) score += 10;

  if (!n.includes('base') && NON_DATA_TAB_TOKENS.some((tok) => n.includes(tok))) {
    score -= 40;
  }

  const previewText = (tab.previewRows || [])
    .slice(0, 6)
    .flat()
    .map((c) => normalizeText(c))
    .join(' ');
  if (previewText.includes('22000011')) score += 25;
  if (previewText.includes('declaracion')) score += 12;
  if (previewText.includes('sociedad') || previewText.includes('razon social')) score += 10;
  if (previewText.includes('contralor')) score += 8;
  if (previewText.includes('kpi')) score += 5;
  if (!tab.hidden) score += 2;
  if ((tab.rowCount || 0) > 2) score += 2;
  return score;
}

function scoreIsrTab(tab: InspectedSheetTab): number {
  const n = normalizeText(tab.title);
  let score = 0;
  if (n === 'base tablero' || n === 'basetablero' || n === 'base tablero isr') score += 50;
  else if (n.includes('base tablero')) score += 45;
  else if (n === 'base' || n === 'base isr') score += 42;
  else if (n.includes('base')) score += 26;
  else if (n.includes('sociedad')) score += 18;
  else if (n.includes('contralor')) score += 16;

  if (!n.includes('base') && NON_DATA_TAB_TOKENS.some((tok) => n.includes(tok))) {
    score -= 40;
  }

  const previewText = (tab.previewRows || [])
    .slice(0, 8)
    .flat()
    .map((c) => normalizeText(c))
    .join(' ');
  if (previewText.includes('22000001')) score += 25;
  if (previewText.includes('provision')) score += 12;
  if (previewText.includes('declaracion')) score += 10;
  if (previewText.includes('sociedad') || previewText.includes('razon social') || previewText.includes('soc')) score += 10;
  if (previewText.includes('contralor')) score += 8;
  if (previewText.includes('mes') || previewText.includes('periodo')) score += 12;
  if (previewText.includes('kpi')) score += 5;
  if (!tab.hidden) score += 2;
  if ((tab.rowCount || 0) > 2) score += 2;
  return score;
}

async function fetchTabValuesMatrix(
  fileId: string,
  tab: InspectedSheetTab,
  headers: Record<string, string>,
  hasToken: boolean,
  kpiLabel: string
): Promise<unknown[][]> {
  const tabRes = await fetch(
    `/api/sheets/tab-values?fileId=${encodeURIComponent(fileId)}&title=${encodeURIComponent(tab.title)}&sheetId=${encodeURIComponent(String(tab.sheetId ?? ''))}&rowCount=${encodeURIComponent(String(tab.rowCount || 0))}&columnCount=${encodeURIComponent(String(tab.columnCount || 0))}&_t=${Date.now()}`,
    { headers, cache: 'no-store' }
  );

  if (!tabRes.ok) {
    if (tabRes.status === 401 || tabRes.status === 403) {
      await handleFetchErrorResponse(tabRes, hasToken, kpiLabel);
    }
    const errJson = await tabRes.json().catch(() => null);
    throw new Error(errJson?.details || errJson?.error || `HTTP ${tabRes.status}`);
  }

  const tabJson = await tabRes.json();
  if (Array.isArray(tabJson?.values)) {
    return tabJson.values as unknown[][];
  }
  if (typeof tabJson?.csv === 'string') {
    return parseCsvTextToRawRows(tabJson.csv) as unknown[][];
  }
  return [];
}

function normalizeParsedToPeriodsMap(
  parsed: ParsedKpiUploadResult
): Record<string, IvaPeriodOverrideData | IsrPeriodOverrideData> {
  const out: Record<string, IvaPeriodOverrideData | IsrPeriodOverrideData> = {};

  if (parsed.batchPeriods && Object.keys(parsed.batchPeriods).length > 0) {
    for (const [key, val] of Object.entries(parsed.batchPeriods)) {
      if (val) {
        out[key.toLowerCase()] = val;
      }
    }
  } else if (parsed.payload) {
    const pKey = (parsed.periodKey || 'acumulado').toLowerCase();
    const typedPayload = parsed.payload as IvaPeriodOverrideData | IsrPeriodOverrideData;
    out[pKey] = typedPayload;
    if (pKey !== 'acumulado' && !out.acumulado) {
      out.acumulado = {
        ...typedPayload,
        meta: {
          ...typedPayload.meta,
          periodKey: 'acumulado',
          periodLabel: 'Acumulado (Todos los meses)',
        },
      };
    }
  }

  return out;
}

const inFlightKpiSyncs = new Map<string, Promise<KpiSheetSyncResult>>();

/**
 * Fetches live IVA or ISR data directly from its configured Google Sheet via JSON API.
 * Uses binary download only if the Drive file is an uploaded .xlsx/.xls/.csv binary (`kind === 'binary'`).
 */
export function syncKpiFromGoogleSheets(
  kpiId: SupportedSheetKpiId,
  accessToken?: string,
  uploadedBy = 'Google Sheets'
): Promise<KpiSheetSyncResult> {
  const dedupeKey = `${kpiId}:${accessToken?.trim() || ''}`;
  const existing = inFlightKpiSyncs.get(dedupeKey);
  if (existing) {
    return existing;
  }

  const run = runSyncKpiFromGoogleSheets(kpiId, accessToken, uploadedBy).finally(() => {
    if (inFlightKpiSyncs.get(dedupeKey) === run) {
      inFlightKpiSyncs.delete(dedupeKey);
    }
  });
  inFlightKpiSyncs.set(dedupeKey, run);
  return run;
}

async function runSyncKpiFromGoogleSheets(
  kpiId: SupportedSheetKpiId,
  accessToken?: string,
  uploadedBy = 'Google Sheets'
): Promise<KpiSheetSyncResult> {
  const fileId = kpiId === 'rubro-iva' ? IVA_FILE_ID : ISR_FILE_ID;
  const kpiLabel = kpiId === 'rubro-iva' ? 'IVA' : 'ISR';
  const defaultFilename = kpiId === 'rubro-iva' ? 'Google Sheets IVA' : 'Google Sheets ISR';
  const parseFn = kpiId === 'rubro-iva' ? parseIvaWorkbook : parseIsrWorkbook;
  const scoreFn = kpiId === 'rubro-iva' ? scoreIvaTab : scoreIsrTab;

  const ts = Date.now();
  const hasToken = Boolean(accessToken && accessToken.trim() !== '');
  const headers: Record<string, string> = {
    'Cache-Control': 'no-cache, no-store',
    Pragma: 'no-cache',
  };
  if (hasToken) {
    headers['Authorization'] = `Bearer ${accessToken!.trim()}`;
  }

  const inspectRes = await fetch(
    `/api/sheets/inspect?fileId=${encodeURIComponent(fileId)}&_t=${ts}`,
    { headers, cache: 'no-store' }
  );

  if (!inspectRes.ok) {
    await handleFetchErrorResponse(inspectRes, hasToken, kpiLabel);
  }

  const inspectData = await inspectRes.json();
  const sheetTitle = String(inspectData?.title || defaultFilename);

  // 1. Binary file fallback only if Drive item is actually a binary Excel/CSV file
  if (inspectData?.kind === 'binary') {
    const res = await fetch(
      `/api/drive/download?fileId=${encodeURIComponent(fileId)}&_t=${Date.now()}`,
      { headers, cache: 'no-store' }
    );
    if (!res.ok) {
      await handleFetchErrorResponse(res, hasToken, kpiLabel);
    }
    const buffer = await res.arrayBuffer();
    if (!buffer || buffer.byteLength < 64) {
      throw new Error(`El archivo de ${kpiLabel} recibido desde Google Drive está vacío.`);
    }
    const wb = XLSX.read(buffer, { type: 'array' });
    const parsed = parseFn(wb, sheetTitle, 'acumulado', 'Acumulado (Todos los meses)', uploadedBy);
    const periodsMap = normalizeParsedToPeriodsMap(parsed);
    if (Object.keys(periodsMap).length === 0 || isKpiPeriodsAllZero(kpiId, periodsMap)) {
      throw new Error(`No se encontraron registros numéricos válidos en la hoja de ${kpiLabel}.`);
    }
    return { kpiId, periodsMap, sheetTitle, parsed };
  }

  // 2. Native Google Sheet: rank candidate tabs and stream JSON matrices via /api/sheets/tab-values
  const inspectedSheets: InspectedSheetTab[] = Array.isArray(inspectData?.sheets)
    ? inspectData.sheets
    : [];

  if (inspectedSheets.length === 0) {
    throw new Error(`No se encontraron pestañas en el Google Sheet de ${kpiLabel}.`);
  }

  const rankedTabs = [...inspectedSheets].sort(
    (a, b) => scoreFn(b) - scoreFn(a) || (b.rowCount || 0) - (a.rowCount || 0)
  );

  // Fast path: try parsing the top-ranked Base/Base Tablero sheet first (with 1 transient retry)
  const topTab = rankedTabs[0];
  const fetchedMatrices: Array<{ title: string; values: unknown[][] }> = [];
  let lastError: unknown = null;

  if (topTab) {
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const values = await fetchTabValuesMatrix(fileId, topTab, headers, hasToken, kpiLabel);
        if (values.length > 0) {
          fetchedMatrices.push({ title: topTab.title, values });
          const singleWb = buildWorkbookFromSheetMatrices(fetchedMatrices);
          const parsed = parseFn(
            singleWb,
            sheetTitle,
            'acumulado',
            'Acumulado (Todos los meses)',
            uploadedBy
          );
          const periodsMap = normalizeParsedToPeriodsMap(parsed);
          const hasMonthlyPeriods = Object.keys(periodsMap).some((k) => k !== 'acumulado');
          if (
            Object.keys(periodsMap).length > 0 &&
            !isKpiPeriodsAllZero(kpiId, periodsMap) &&
            (hasMonthlyPeriods || rankedTabs.length <= 1)
          ) {
            return { kpiId, periodsMap, sheetTitle, parsed };
          }
        }
        break;
      } catch (err) {
        if (err instanceof KpiSheetsAuthRequiredError) throw err;
        lastError = err;
        if (attempt === 0) {
          await new Promise((resolve) => setTimeout(resolve, 650));
        }
      }
    }
  }

  // Fallback path: fetch remaining non-empty tabs (e.g. Base tab, monthly tabs, or 2-sheet Contralor + Sociedad) and combine
  const remainingTabs = rankedTabs.slice(1, 16).filter((t) => (t.rowCount ?? 1) > 0);
  const restResults = await Promise.allSettled(
    remainingTabs.map(async (tab) => {
      const values = await fetchTabValuesMatrix(fileId, tab, headers, hasToken, kpiLabel);
      return { title: tab.title, values };
    })
  );

  for (const res of restResults) {
    if (res.status === 'rejected') {
      if (res.reason instanceof KpiSheetsAuthRequiredError) throw res.reason;
      lastError = res.reason;
    } else if (res.value.values.length > 0) {
      fetchedMatrices.push(res.value);
    }
  }

  if (fetchedMatrices.length === 0) {
    if (lastError instanceof Error) throw lastError;
    throw new Error(`La hoja de Google Sheets de ${kpiLabel} no contiene datos legibles.`);
  }

  const combinedWb = buildWorkbookFromSheetMatrices(fetchedMatrices);
  const parsed = parseFn(
    combinedWb,
    sheetTitle,
    'acumulado',
    'Acumulado (Todos los meses)',
    uploadedBy
  );
  const periodsMap = normalizeParsedToPeriodsMap(parsed);
  if (Object.keys(periodsMap).length === 0 || isKpiPeriodsAllZero(kpiId, periodsMap)) {
    throw new Error(`No se encontraron importes válidos en la hoja de Google Sheets de ${kpiLabel}.`);
  }

  return { kpiId, periodsMap, sheetTitle, parsed };
}

function getPeriodLabel(key: string): string {
  return KPI_PERIOD_OPTIONS.find((p) => p.key === key)?.label || key;
}

function summarizePayload(
  kpiId: SupportedSheetKpiId,
  payload: IvaPeriodOverrideData | IsrPeriodOverrideData
): string {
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

function writeLocalKpiDbPeriods(
  kpiId: SupportedSheetKpiId,
  periodsMap: Record<string, IvaPeriodOverrideData | IsrPeriodOverrideData>
): void {
  const now = new Date().toISOString();
  let current: KpiDatabaseState = { version: 1, updatedAt: now, kpis: {}, history: [] };
  try {
    const raw = localStorage.getItem(LOCAL_KPI_DB_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<KpiDatabaseState>;
      if (parsed && typeof parsed === 'object') {
        current = {
          version: typeof parsed.version === 'number' ? parsed.version : 1,
          updatedAt: now,
          kpis: parsed.kpis && typeof parsed.kpis === 'object' ? { ...parsed.kpis } : {},
          history: Array.isArray(parsed.history) ? [...parsed.history] : [],
        };
      }
    }

    const entries = Object.entries(periodsMap);
    const acumPayload = periodsMap.acumulado || entries[0]?.[1];
    const monthKeys = entries.map(([k]) => k).filter((k) => k !== 'acumulado');
    const summaryLabel =
      monthKeys.length > 0
        ? `${monthKeys.map((k) => getPeriodLabel(k)).join(', ')}${periodsMap.acumulado ? ' + Acumulado' : ''}`
        : getPeriodLabel(entries[0]?.[0] || 'acumulado');

    current.kpis[kpiId] = {
      kpiId,
      updatedAt: now,
      periods: { ...periodsMap },
    };

    if (acumPayload) {
      current.history = [
        {
          id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          kpiId,
          kpiNombre:
            kpiId === 'rubro-iva'
              ? 'IVA (Impuesto al Valor Agregado)'
              : 'ISR (Impuesto Sobre la Renta)',
          periodKey: entries.length > 1 ? 'lote' : entries[0]?.[0] || 'acumulado',
          periodLabel: summaryLabel,
          filename:
            acumPayload.meta?.filename ||
            (kpiId === 'rubro-iva' ? 'Google Sheets IVA' : 'Google Sheets ISR'),
          uploadedBy: acumPayload.meta?.uploadedBy || 'Google Sheets',
          updatedAt: now,
          rowCountSummary: `${entries.length} periodo(s) • ${summarizePayload(kpiId, acumPayload)}`,
          action: 'upload' as const,
        },
        ...current.history,
      ].slice(0, 100);
    }

    localStorage.setItem(LOCAL_KPI_DB_STORAGE_KEY, JSON.stringify(current));
  } catch {
    // Asegurar que current.kpis[kpiId] quede disponible en memoria aunque localStorage falle por cuota
    if (!current.kpis[kpiId]) {
      current.kpis[kpiId] = { kpiId, updatedAt: now, periods: { ...periodsMap } };
    }
  }

  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(KPI_DB_UPDATED_EVENT, { detail: { kpiId, state: current } }));
  }
}

/**
 * Saves synchronized Google Sheet periods both to localStorage (immediate UI reactivity)
 * and to the backend `/api/kpi-db/:kpiId/batch` endpoint.
 */
export async function persistKpiPeriods(
  kpiId: SupportedSheetKpiId,
  periodsMap: Record<string, IvaPeriodOverrideData | IsrPeriodOverrideData>
): Promise<void> {
  const entries = Object.entries(periodsMap).sort(([a], [b]) => {
    if (a === 'acumulado') return 1;
    if (b === 'acumulado') return -1;
    const idxA = KPI_PERIOD_OPTIONS.findIndex((p) => p.key === a);
    const idxB = KPI_PERIOD_OPTIONS.findIndex((p) => p.key === b);
    return idxA - idxB;
  });

  if (entries.length === 0 || isKpiPeriodsAllZero(kpiId, periodsMap)) return;

  // Update local storage and notify context immediately
  writeLocalKpiDbPeriods(kpiId, periodsMap);

  const monthKeys = entries.map(([k]) => k).filter((k) => k !== 'acumulado');
  const summaryLabel =
    monthKeys.length > 0
      ? `${monthKeys.map((k) => getPeriodLabel(k)).join(', ')}${periodsMap.acumulado ? ' + Acumulado' : ''}`
      : getPeriodLabel(entries[0][0]);

  try {
    let latestState: KpiDatabaseState | null = null;
    for (let i = 0; i < entries.length; i++) {
      const [pKey, pPayload] = entries[i];
      const isFirst = i === 0;
      const isLast = i === entries.length - 1;
      const res = await fetch(`/api/kpi-db/${encodeURIComponent(kpiId)}/batch`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'KpiDashboardClient',
        },
        body: JSON.stringify({
          periods: { [pKey]: pPayload },
          replaceAll: isFirst,
          skipHistory: !isLast,
          summaryLabel: isLast ? summaryLabel : undefined,
          totalPeriods: isLast ? entries.length : undefined,
        }),
      });
      if (!res.ok) {
        return;
      }
      const text = await res.text();
      if (text.trim().startsWith('{')) {
        latestState = JSON.parse(text) as KpiDatabaseState;
      }
    }
    if (latestState) {
      try {
        localStorage.setItem(LOCAL_KPI_DB_STORAGE_KEY, JSON.stringify(latestState));
      } catch {
        // ignore storage quota errors
      }
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent(KPI_DB_UPDATED_EVENT, { detail: { kpiId, state: latestState } }));
      }
    }
  } catch {
    // Local cache already written cleanly above
  }
}
