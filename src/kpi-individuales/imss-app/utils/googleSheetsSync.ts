import { SocRecord } from '../data/imssData';
import {
  parseCsvTextToMatrix,
  parseExcelWorkbookMatrices,
  parseImssMatrixToRecords,
  scoreImssMatrixPreview,
} from './imssParser';

export const IMSS_SHEET_URL =
  'https://docs.google.com/spreadsheets/d/1lUucSrfIs843au-km7THkZEYMqvNM_sik_iWtZs62Pc/edit?usp=sharing';
export const IMSS_FILE_ID = '1lUucSrfIs843au-km7THkZEYMqvNM_sik_iWtZs62Pc';

export type SheetsAuthFailureReason = 'missing_auth' | 'token_expired' | 'permission_denied';

export class ImssAuthRequiredError extends Error {
  reason: SheetsAuthFailureReason;
  constructor(message: string, reason: SheetsAuthFailureReason = 'missing_auth') {
    super(message);
    this.name = 'ImssAuthRequiredError';
    this.reason = reason;
  }
}

export interface ImssSyncResult {
  records: SocRecord[];
  sheetName: string;
  totalRows: number;
}

async function handleFetchErrorResponse(res: Response, hasToken: boolean): Promise<never> {
  const errJson = await res.json().catch(() => null);
  const details = errJson?.details || errJson?.error || `HTTP ${res.status}`;
  const authStatus = errJson?.authStatus;
  if (!hasToken && (res.status === 401 || res.status === 403 || authStatus === 401 || authStatus === 403)) {
    throw new ImssAuthRequiredError(
      'Inicia sesión una sola vez con tu cuenta de Google corporativa para acceder a todos los tableros.',
      'missing_auth'
    );
  }
  if (res.status === 401 || authStatus === 401 || (hasToken && String(details).includes('HTTP 401'))) {
    throw new ImssAuthRequiredError(
      'Tu sesión de Google expiró. Reconectando con tu cuenta corporativa...',
      'token_expired'
    );
  }
  if ((res.status === 403 || authStatus === 403) && !String(details).includes('exportSizeLimitExceeded')) {
    throw new ImssAuthRequiredError(
      `No se pudo acceder a la hoja de IMSS, SAR e Infonavit (${details}).`,
      'permission_denied'
    );
  }
  throw new Error(`No se pudo descargar la hoja de Google Sheets (${details}).`);
}

/**
 * Fetches live IMSS, SAR e Infonavit data from the configured Google Sheet.
 */
export async function syncImssFromGoogleSheets(
  accessToken?: string
): Promise<ImssSyncResult> {
  const ts = Date.now();
  const hasToken = Boolean(accessToken && accessToken.trim() !== '');
  const headers: Record<string, string> = {
    'Cache-Control': 'no-cache, no-store',
    Pragma: 'no-cache',
  };
  if (hasToken) {
    headers['Authorization'] = `Bearer ${accessToken!.trim()}`;
  }

  // 1. Inspect file type & tab header previews
  const inspectRes = await fetch(
    `/api/sheets/inspect?fileId=${encodeURIComponent(IMSS_FILE_ID)}&_t=${ts}`,
    { headers, cache: 'no-store' }
  );

  if (!inspectRes.ok) {
    await handleFetchErrorResponse(inspectRes, hasToken);
  }

  const inspectData = await inspectRes.json();

  // 2A. Binary Excel/CSV stored on Google Drive
  if (inspectData?.kind === 'binary') {
    const res = await fetch(
      `/api/drive/download?fileId=${encodeURIComponent(IMSS_FILE_ID)}&_t=${Date.now()}`,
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
    const parsed = parseExcelWorkbookMatrices(buffer);
    if (parsed.sheetNames.length === 0) {
      throw new Error('No se encontraron pestañas con datos en el archivo.');
    }
    const candidates = parsed.sheetNames
      .map((name) => {
        const matrix = parsed.matricesBySheet[name] || [];
        const { score } = scoreImssMatrixPreview(name, matrix.slice(0, 25), matrix.length, false);
        return { name, matrix, score };
      })
      .filter((c) => c.matrix.length > 0)
      .sort((a, b) => b.score - a.score || b.matrix.length - a.matrix.length);

    for (const candidate of candidates) {
      const { records } = parseImssMatrixToRecords(candidate.matrix);
      if (records.length > 0) {
        return {
          records,
          sheetName: candidate.name,
          totalRows: records.length,
        };
      }
    }
    throw new Error('La hoja de Google Sheets no produjo registros válidos de IMSS, SAR e Infonavit.');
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
      const { score, headers: previewHeaders } = scoreImssMatrixPreview(
        tab.title,
        tab.previewRows || [],
        tab.rowCount || 0,
        Boolean(tab.hidden)
      );
      return {
        tab,
        score: previewHeaders.length > 0 ? score : -1,
      };
    })
    .sort((a, b) => b.score - a.score || (b.tab.rowCount || 0) - (a.tab.rowCount || 0));

  let lastTabError: string | null = null;

  for (const candidate of rankedTabs) {
    const { tab } = candidate;
    const tabRes = await fetch(
      `/api/sheets/tab-values?fileId=${encodeURIComponent(IMSS_FILE_ID)}&title=${encodeURIComponent(tab.title)}&sheetId=${encodeURIComponent(String(tab.sheetId ?? ''))}&rowCount=${encodeURIComponent(String(tab.rowCount || 0))}&columnCount=${encodeURIComponent(String(tab.columnCount || 0))}&_t=${Date.now()}`,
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
      ? parseCsvTextToMatrix(tabJson.csv)
      : [];

    if (matrix.length === 0) continue;

    const { records } = parseImssMatrixToRecords(matrix);
    if (records.length > 0) {
      return {
        records,
        sheetName: tab.title,
        totalRows: records.length,
      };
    }
  }

  throw new Error(
    lastTabError
      ? `No se pudo descargar la hoja de Google Sheets (${lastTabError}).`
      : `La pestaña "${rankedTabs[0].tab.title}" no produjo registros válidos de IMSS, SAR e Infonavit.`
  );
}
