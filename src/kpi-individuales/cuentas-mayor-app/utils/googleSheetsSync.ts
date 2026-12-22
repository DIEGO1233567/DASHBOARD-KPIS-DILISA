import * as XLSX from 'xlsx';
import { ColumnMappingConfig, RawCuentasMayorRecord } from '../types';
import {
  aggregateCuentasMayorData,
  getSavedPresetConfig,
  getWorkbookSheetsInfo,
  parseRowsWithCustomMapping,
  SheetMetadata,
} from './excelParser';

export const CUENTAS_MAYOR_SHEET_URL =
  'https://docs.google.com/spreadsheets/d/1n7iKz_11r0jHN4HpNbkg3iTl9FJo2Qvr5wdDu2La5v0/edit?usp=sharing';
export const CUENTAS_MAYOR_FILE_ID = '1n7iKz_11r0jHN4HpNbkg3iTl9FJo2Qvr5wdDu2La5v0';

export type SheetsAuthFailureReason = 'missing_auth' | 'token_expired' | 'permission_denied';

export class CuentasMayorAuthRequiredError extends Error {
  reason: SheetsAuthFailureReason;
  constructor(message: string, reason: SheetsAuthFailureReason = 'missing_auth') {
    super(message);
    this.name = 'CuentasMayorAuthRequiredError';
    this.reason = reason;
  }
}

export interface CuentasMayorSyncResult {
  rawRecords: RawCuentasMayorRecord[];
  aggregated: ReturnType<typeof aggregateCuentasMayorData>;
  sheetsData: Record<string, SheetMetadata>;
  sheetNames: string[];
  activeMapping: ColumnMappingConfig;
  sheetName: string;
  totalRows: number;
}

function normalizeText(val: unknown): string {
  return String(val ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

async function handleFetchErrorResponse(res: Response, hasToken: boolean): Promise<never> {
  const errJson = await res.json().catch(() => null);
  const details = errJson?.details || errJson?.error || `HTTP ${res.status}`;
  const authStatus = errJson?.authStatus;
  if (!hasToken && (res.status === 401 || res.status === 403 || authStatus === 401 || authStatus === 403)) {
    throw new CuentasMayorAuthRequiredError(
      'Inicia sesión una sola vez con tu cuenta de Google corporativa para acceder a todos los tableros.',
      'missing_auth'
    );
  }
  if (res.status === 401 || authStatus === 401 || (hasToken && String(details).includes('HTTP 401'))) {
    throw new CuentasMayorAuthRequiredError(
      'Tu sesión de Google expiró. Reconectando con tu cuenta corporativa...',
      'token_expired'
    );
  }
  if ((res.status === 403 || authStatus === 403) && !String(details).includes('exportSizeLimitExceeded')) {
    throw new CuentasMayorAuthRequiredError(
      `No se pudo acceder a la hoja de Cuentas de Mayor (${details}).`,
      'permission_denied'
    );
  }
  throw new Error(`No se pudo descargar la hoja de Google Sheets (${details}).`);
}

function scoreCuentasMayorTabPreview(
  title: string,
  previewRows: unknown[][],
  rowCount: number,
  hidden: boolean,
  preferredSheetName: string
): { score: number; hasHeaderMatch: boolean } {
  let score = 0;
  if (hidden) score -= 500;

  const upperTitle = title.trim().toUpperCase();
  const preferredUpper = preferredSheetName.trim().toUpperCase();

  if (preferredUpper && upperTitle === preferredUpper) score += 260;
  else if (upperTitle === 'BASE') score += 240;
  else if (preferredUpper && upperTitle.includes(preferredUpper)) score += 140;
  else if (upperTitle.includes('BASE')) score += 120;
  else if (upperTitle.includes('DATOS')) score += 80;

  let bestRowMatches = 0;
  for (let i = 0; i < Math.min(previewRows.length, 25); i++) {
    const row = previewRows[i];
    if (!Array.isArray(row)) continue;
    const normCells = row
      .map((cell) => normalizeText(cell))
      .filter(Boolean);
    if (normCells.length < 3) continue;

    let matches = 0;
    if (normCells.some((c) => c.includes('sociedad') || c === 'soc' || c.includes('bukrs') || c.includes('empresa'))) matches++;
    if (normCells.some((c) => c.includes('area') || c.includes('responsable'))) matches++;
    if (normCells.some((c) => c.includes('contralor') || c.includes('controlador'))) matches++;
    if (normCells.some((c) => c.includes('cuenta') || c.includes('mayor') || c.includes('hkont'))) matches++;
    if (normCells.some((c) => c.includes('antiguedad') || c.includes('tramo') || c.includes('dias'))) matches++;
    if (normCells.some((c) => c.includes('partida') || c.includes('items'))) matches++;
    if (normCells.some((c) => c.includes('suma total') || c.includes('importe') || c.includes('saldo') || c.includes('monto'))) matches++;
    if (normCells.some((c) => c.includes('calificacion') || c.includes('kpi') || c.includes('score'))) matches++;
    if (normCells.some((c) => c.includes('ano') || c.includes('ejercicio') || c.includes('year'))) matches++;
    if (normCells.some((c) => c.includes('periodo') || c.includes('trimestre'))) matches++;

    if (matches > bestRowMatches) {
      bestRowMatches = matches;
    }
  }

  score += bestRowMatches * 25;
  score += Math.min(rowCount, 200);

  return {
    score,
    hasHeaderMatch: bestRowMatches >= 2 || previewRows.length === 0,
  };
}

function parseCsvToMatrix(csvText: string): unknown[][] {
  const wb = XLSX.read(csvText, { type: 'string' });
  const firstSheet = wb.SheetNames[0];
  if (!firstSheet || !wb.Sheets[firstSheet]) return [];
  return XLSX.utils.sheet_to_json(wb.Sheets[firstSheet], { header: 1, defval: '' }) as unknown[][];
}

function hasMeaningfulColumnMatch(mapping: ColumnMappingConfig): boolean {
  const matched = [
    mapping.sociedadCol,
    mapping.sumaTotalCol,
    mapping.antiguedadCol,
    mapping.cuentaMayorCol,
    mapping.partidasCol,
    mapping.contralorCol,
    mapping.areaResponsableCol,
  ].filter((c) => Boolean(c && c.trim() !== ''));
  return matched.length >= 2;
}

/**
 * Fetches live Cuentas de Mayor data from the configured Google Sheet.
 */
export async function syncCuentasMayorFromGoogleSheets(
  accessToken?: string
): Promise<CuentasMayorSyncResult> {
  const ts = Date.now();
  const hasToken = Boolean(accessToken && accessToken.trim() !== '');
  const headers: Record<string, string> = {
    'Cache-Control': 'no-cache, no-store',
    Pragma: 'no-cache',
  };
  if (hasToken) {
    headers['Authorization'] = `Bearer ${accessToken!.trim()}`;
  }

  const preset = getSavedPresetConfig();

  // 1. Inspect file type & tab header previews
  const inspectRes = await fetch(
    `/api/sheets/inspect?fileId=${encodeURIComponent(CUENTAS_MAYOR_FILE_ID)}&_t=${ts}`,
    { headers, cache: 'no-store' }
  );

  if (!inspectRes.ok) {
    await handleFetchErrorResponse(inspectRes, hasToken);
  }

  const inspectData = await inspectRes.json();

  // 2A. Binary Excel/CSV stored on Google Drive
  if (inspectData?.kind === 'binary') {
    const res = await fetch(
      `/api/drive/download?fileId=${encodeURIComponent(CUENTAS_MAYOR_FILE_ID)}&_t=${Date.now()}`,
      { headers, cache: 'no-store' }
    );
    if (!res.ok) {
      await handleFetchErrorResponse(res, hasToken);
    }
    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    if (contentType.includes('application/json')) {
      const errJson = await res.json().catch(() => null);
      throw new Error(errJson?.details || errJson?.error || 'Respuesta inesperada al descargar Google Sheets.');
    }
    const buffer = await res.arrayBuffer();
    if (!buffer || buffer.byteLength < 64) {
      throw new Error('El archivo recibido desde Google Drive está vacío.');
    }

    const wb = XLSX.read(buffer, { type: 'array' });
    if (!wb.SheetNames || wb.SheetNames.length === 0) {
      throw new Error('No se encontraron pestañas con datos en el archivo.');
    }

    const info = getWorkbookSheetsInfo(wb, preset);
    const orderedSheets = [
      info.recommendedSheet,
      ...info.sheetNames.filter((n) => n !== info.recommendedSheet),
    ];

    for (const candidateName of orderedSheets) {
      const meta = info.sheetsData[candidateName];
      if (!meta || !meta.rawJson || meta.rawJson.length === 0) continue;
      if (!hasMeaningfulColumnMatch(meta.defaultMapping)) continue;

      const rawRecords = parseRowsWithCustomMapping(meta.rawJson, meta.defaultMapping);
      if (rawRecords.length > 0) {
        const aggregated = aggregateCuentasMayorData(rawRecords);
        return {
          rawRecords,
          aggregated,
          sheetsData: info.sheetsData,
          sheetNames: info.sheetNames,
          activeMapping: meta.defaultMapping,
          sheetName: candidateName,
          totalRows: rawRecords.length,
        };
      }
    }

    throw new Error('La hoja de Google Sheets no produjo registros válidos de Cuentas de Mayor.');
  }

  // 2B. Native Google Sheet: rank tabs by header previews, then fetch the best tab
  const inspectedSheets: Array<{
    sheetId: number;
    title: string;
    hidden?: boolean;
    rowCount?: number;
    columnCount?: number;
    previewRows?: unknown[][];
  }> = Array.isArray(inspectData?.sheets) ? inspectData.sheets : [];

  if (inspectedSheets.length === 0) {
    throw new Error('No se encontraron pestañas en la hoja de Google Sheets.');
  }

  const rankedTabs = inspectedSheets
    .map((tab) => {
      const { score, hasHeaderMatch } = scoreCuentasMayorTabPreview(
        tab.title,
        tab.previewRows || [],
        tab.rowCount || 0,
        Boolean(tab.hidden),
        preset.sheetName || 'BASE'
      );
      return {
        tab,
        score: hasHeaderMatch ? score : score - 150,
      };
    })
    .sort((a, b) => b.score - a.score || (b.tab.rowCount || 0) - (a.tab.rowCount || 0));

  let lastTabError: string | null = null;

  for (const candidate of rankedTabs) {
    const { tab } = candidate;
    const tabRes = await fetch(
      `/api/sheets/tab-values?fileId=${encodeURIComponent(CUENTAS_MAYOR_FILE_ID)}&title=${encodeURIComponent(tab.title)}&sheetId=${encodeURIComponent(String(tab.sheetId ?? ''))}&rowCount=${encodeURIComponent(String(tab.rowCount || 0))}&columnCount=${encodeURIComponent(String(tab.columnCount || 0))}&_t=${Date.now()}`,
      { headers, cache: 'no-store' }
    );

    if (!tabRes.ok) {
      if (tabRes.status === 401 || tabRes.status === 403) {
        await handleFetchErrorResponse(tabRes, hasToken);
      }
      const errJson = await tabRes.json().catch(() => null);
      lastTabError = errJson?.details || errJson?.error || `HTTP ${tabRes.status}`;
      continue;
    }

    const tabJson = await tabRes.json();
    const matrix: unknown[][] = Array.isArray(tabJson?.values)
      ? tabJson.values
      : typeof tabJson?.csv === 'string'
      ? parseCsvToMatrix(tabJson.csv)
      : [];

    if (matrix.length === 0) continue;

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet(matrix);
    XLSX.utils.book_append_sheet(wb, ws, tab.title);

    const info = getWorkbookSheetsInfo(wb, { ...preset, sheetName: tab.title });
    const meta = info.sheetsData[tab.title];
    if (!meta || !meta.rawJson || meta.rawJson.length === 0) continue;
    if (!hasMeaningfulColumnMatch(meta.defaultMapping)) continue;

    const rawRecords = parseRowsWithCustomMapping(meta.rawJson, meta.defaultMapping);
    if (rawRecords.length > 0) {
      const aggregated = aggregateCuentasMayorData(rawRecords);
      return {
        rawRecords,
        aggregated,
        sheetsData: info.sheetsData,
        sheetNames: info.sheetNames,
        activeMapping: meta.defaultMapping,
        sheetName: tab.title,
        totalRows: rawRecords.length,
      };
    }
  }

  throw new Error(
    lastTabError
      ? `No se pudo descargar la hoja de Google Sheets (${lastTabError}).`
      : `La pestaña "${rankedTabs[0].tab.title}" no produjo registros válidos de Cuentas de Mayor.`
  );
}
