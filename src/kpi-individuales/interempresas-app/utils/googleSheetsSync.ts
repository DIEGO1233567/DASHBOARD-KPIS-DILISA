import { ColumnMapping, IntercoRecord } from '../types';
import {
  parseExcelWorkbook,
  parseRawMatrixToRecords,
  parseCsvTextToMatrix,
  detectColumns,
  transformRawDataToRecords,
} from './excelParser';

export const INTEREMPRESAS_SHEET_URL =
  'https://docs.google.com/spreadsheets/d/1P_zbzyIvifYm900R8WyQr2yzWnkZaa71_xg8r6Fh1Bc/edit?usp=sharing';
export const INTEREMPRESAS_FILE_ID = '1P_zbzyIvifYm900R8WyQr2yzWnkZaa71_xg8r6Fh1Bc';

export type SheetsAuthFailureReason = 'missing_auth' | 'token_expired' | 'permission_denied';

export class InterempresasAuthRequiredError extends Error {
  reason: SheetsAuthFailureReason;
  constructor(message: string, reason: SheetsAuthFailureReason = 'missing_auth') {
    super(message);
    this.name = 'InterempresasAuthRequiredError';
    this.reason = reason;
  }
}

export interface InterempresasSyncResult {
  records: IntercoRecord[];
  sheetName: string;
  totalRows: number;
  mapping: ColumnMapping;
}

function buildInterempresasMapping(headers: string[]): ColumnMapping {
  const autoMapping = { ...detectColumns(headers) };
  const foundKpi =
    headers.find((h) => {
      const s = h.trim().replace(/\s+/g, ' ').toLowerCase();
      return (
        s === 'kpi num' ||
        s === 'kpi_num' ||
        s === 'kpinum' ||
        s === 'kpi' ||
        s.includes('kpi num') ||
        s.includes('promedio de kpi') ||
        s.includes('average of kpi') ||
        s.includes('calificacion')
      );
    }) ||
    (headers.length > 29 ? headers[29] : autoMapping.kpiNumCol || 'KPI NUM');
  autoMapping.kpiNumCol = foundKpi;
  return autoMapping;
}

function scoreInterempresasHeaders(sheetName: string, headers: string[], rowCountHint: number, hidden = false): { mapping: ColumnMapping; score: number } {
  const mapping = buildInterempresasMapping(headers);
  const normHeaders = headers.map((h) =>
    h
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
  );

  let score = 0;
  if (mapping.sociedadCol && normHeaders.some((h) => h.includes('soc'))) score += 3;
  if (mapping.contralorCol && normHeaders.some((h) => h.includes('contralor') || h.includes('responsable'))) score += 3;
  if (mapping.importeMLCol && normHeaders.some((h) => h.includes('importe') || h.includes('saldo') || h.includes('monto'))) score += 3;
  if (mapping.kpiNumCol && normHeaders.some((h) => h.includes('kpi'))) score += 3;
  if (mapping.periodoCol) score += 2;
  if (mapping.trimestreCol) score += 2;
  if (mapping.ejercicioCol) score += 2;
  if (mapping.tipoCol) score += 2;

  const nameNorm = sheetName
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
  if (nameNorm.includes('inter') || nameNorm.includes('base') || nameNorm.includes('datos') || nameNorm.includes('detalle')) {
    score += 3;
  }
  if (!hidden) score += 0.5;
  if (rowCountHint > 10) score += 0.5;

  return { mapping, score };
}

/**
 * Picks the best sheet containing Interempresas (PA Intercos) data
 * when parsing a binary workbook with multiple tabs.
 */
function rankInterempresasSheets(
  sheetNames: string[],
  recordsBySheet: Record<string, any[]>
): Array<{ sheetName: string; rows: any[]; mapping: ColumnMapping; score: number }> {
  const candidates: Array<{ sheetName: string; rows: any[]; mapping: ColumnMapping; score: number }> = [];

  for (const name of sheetNames) {
    const rows = recordsBySheet[name] || [];
    if (rows.length === 0) continue;

    const headers = Object.keys(rows[0] || {});
    if (headers.length === 0) continue;

    const { mapping, score } = scoreInterempresasHeaders(name, headers, rows.length, false);
    candidates.push({ sheetName: name, rows, mapping, score });
  }

  candidates.sort((a, b) => b.score - a.score || b.rows.length - a.rows.length);

  if (candidates.length === 0) {
    throw new Error('La hoja de Google Sheets no contiene registros válidos.');
  }

  return candidates;
}

async function handleFetchErrorResponse(res: Response, hasToken: boolean): Promise<never> {
  const errJson = await res.json().catch(() => null);
  const details = errJson?.details || errJson?.error || `HTTP ${res.status}`;
  const authStatus = errJson?.authStatus;
  if (!hasToken && (res.status === 401 || res.status === 403 || authStatus === 401 || authStatus === 403)) {
    throw new InterempresasAuthRequiredError(
      'Inicia sesión una sola vez con tu cuenta de Google corporativa para acceder a todos los tableros.',
      'missing_auth'
    );
  }
  if (res.status === 401 || authStatus === 401 || (hasToken && String(details).includes('HTTP 401'))) {
    throw new InterempresasAuthRequiredError(
      'Tu sesión de Google expiró. Reconectando con tu cuenta corporativa...',
      'token_expired'
    );
  }
  if ((res.status === 403 || authStatus === 403) && !String(details).includes('exportSizeLimitExceeded')) {
    throw new InterempresasAuthRequiredError(
      `No se pudo acceder a la hoja de Interempresas (${details}).`,
      'permission_denied'
    );
  }
  throw new Error(`No se pudo descargar la hoja de Google Sheets (${details}).`);
}

/**
 * Fetches live Interempresas data from the configured Google Sheet.
 */
export async function syncInterempresasFromGoogleSheets(
  accessToken?: string
): Promise<InterempresasSyncResult> {
  const ts = Date.now();
  const hasToken = Boolean(accessToken && accessToken.trim() !== '');
  const headers: Record<string, string> = {
    'Cache-Control': 'no-cache, no-store',
    Pragma: 'no-cache',
  };
  if (hasToken) {
    headers['Authorization'] = `Bearer ${accessToken!.trim()}`;
  }

  // 1. Inspect file type & tab header previews (fast, lightweight)
  const inspectRes = await fetch(
    `/api/sheets/inspect?fileId=${encodeURIComponent(INTEREMPRESAS_FILE_ID)}&_t=${ts}`,
    { headers, cache: 'no-store' }
  );

  if (!inspectRes.ok) {
    await handleFetchErrorResponse(inspectRes, hasToken);
  }

  const inspectData = await inspectRes.json();

  // 2A. If it's a binary Excel/CSV file stored on Google Drive, download it directly
  if (inspectData?.kind === 'binary') {
    const res = await fetch(
      `/api/drive/download?fileId=${encodeURIComponent(INTEREMPRESAS_FILE_ID)}&_t=${Date.now()}`,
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
    const parsed = parseExcelWorkbook(buffer);
    if (parsed.sheetNames.length === 0) {
      throw new Error('No se encontraron pestañas con datos en el archivo.');
    }
    const candidates = rankInterempresasSheets(parsed.sheetNames, parsed.recordsBySheet);
    for (const candidate of candidates) {
      const records = transformRawDataToRecords(candidate.rows, candidate.mapping);
      if (records.length > 0) {
        return {
          records,
          sheetName: candidate.sheetName,
          totalRows: records.length,
          mapping: candidate.mapping,
        };
      }
    }
    throw new Error(`La pestaña "${candidates[0].sheetName}" no produjo registros válidos de Interempresas.`);
  }

  // 2B. Native Google Sheet: rank tabs using header previews, then stream only the best tab
  const inspectedSheets: Array<{
    sheetId: number;
    title: string;
    hidden?: boolean;
    rowCount?: number;
    columnCount?: number;
    previewRows?: any[][];
  }> = Array.isArray(inspectData?.sheets) ? inspectData.sheets : [];

  if (inspectedSheets.length === 0) {
    throw new Error('No se encontraron pestañas en la hoja de Google Sheets.');
  }

  const rankedTabs = inspectedSheets
    .map((tab) => {
      const preview = parseRawMatrixToRecords(tab.previewRows || []);
      const { mapping, score } = scoreInterempresasHeaders(
        tab.title,
        preview.headers,
        tab.rowCount || 0,
        Boolean(tab.hidden)
      );
      return {
        tab,
        mapping,
        score: preview.headers.length > 0 ? score : -1,
      };
    })
    .sort((a, b) => b.score - a.score || (b.tab.rowCount || 0) - (a.tab.rowCount || 0));

  let lastTabError: string | null = null;

  for (const candidate of rankedTabs) {
    const { tab } = candidate;
    const tabRes = await fetch(
      `/api/sheets/tab-values?fileId=${encodeURIComponent(INTEREMPRESAS_FILE_ID)}&title=${encodeURIComponent(tab.title)}&sheetId=${encodeURIComponent(String(tab.sheetId ?? ''))}&rowCount=${encodeURIComponent(String(tab.rowCount || 0))}&columnCount=${encodeURIComponent(String(tab.columnCount || 0))}&_t=${Date.now()}`,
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
    const matrix: any[][] = Array.isArray(tabJson?.values)
      ? tabJson.values
      : typeof tabJson?.csv === 'string'
      ? parseCsvTextToMatrix(tabJson.csv)
      : [];

    if (matrix.length === 0) continue;

    const { headers: parsedHeaders, records: rawRows } = parseRawMatrixToRecords(matrix);
    if (rawRows.length === 0) continue;

    const finalMapping = buildInterempresasMapping(parsedHeaders);
    const records = transformRawDataToRecords(rawRows, finalMapping);
    if (records.length > 0) {
      return {
        records,
        sheetName: tab.title,
        totalRows: records.length,
        mapping: finalMapping,
      };
    }
  }

  throw new Error(
    lastTabError
      ? `No se pudo descargar la hoja de Google Sheets (${lastTabError}).`
      : `La pestaña "${rankedTabs[0].tab.title}" no produjo registros válidos de Interempresas.`
  );
}
