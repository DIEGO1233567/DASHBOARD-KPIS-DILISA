import { AsociadoRecord } from '../types';
import {
  parseExcelWorkbook,
  detectAsociadosColumns,
  transformRawDataToAsociados,
  AsociadosColumnMapping,
} from './excelParser';

export const ASOCIADOS_SHEET_URL =
  'https://docs.google.com/spreadsheets/d/1nerDZf9SBrlorgHmxOG_hosM0Ppy5S_pkEo6JdB73jk/edit?usp=sharing';
export const ASOCIADOS_FILE_ID = '1nerDZf9SBrlorgHmxOG_hosM0Ppy5S_pkEo6JdB73jk';

export class AsociadosAuthRequiredError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AsociadosAuthRequiredError';
  }
}

export interface AsociadosSyncResult {
  records: AsociadoRecord[];
  sheetName: string;
  totalRows: number;
  mapping: AsociadosColumnMapping;
}

/**
 * Scores candidate sheets so that if the Google Sheet has multiple tabs,
 * the tab containing the Asociados dataset is selected automatically.
 */
function pickBestAsociadosSheet(
  sheetNames: string[],
  recordsBySheet: Record<string, any[]>
): { sheetName: string; rows: any[]; mapping: AsociadosColumnMapping } {
  let best: { sheetName: string; rows: any[]; mapping: AsociadosColumnMapping; score: number } | null = null;

  for (const name of sheetNames) {
    const rows = recordsBySheet[name] || [];
    if (rows.length === 0) continue;

    const headers = Object.keys(rows[0] || {});
    if (headers.length === 0) continue;

    const mapping = detectAsociadosColumns(headers);
    const normHeaders = headers.map((h) =>
      h
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
    );

    let score = 0;
    if (mapping.areaResponsableCol && normHeaders.some((h) => h.includes('area'))) score += 3;
    if (mapping.contralorCol) score += 2;
    if (mapping.noAsocCol && normHeaders.some((h) => h.includes('asoc'))) score += 4;
    if (mapping.promedioFinalCol) score += 3;
    if (mapping.socCol) score += 2;
    if (mapping.tipoCol) score += 2;
    if (mapping.periodoCol) score += 2;
    if (mapping.saldoCol) score += 2;
    if (mapping.partidasCol) score += 2;

    const nameNorm = name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    if (nameNorm.includes('asociad')) score += 4;
    if (nameNorm.includes('base') || nameNorm.includes('datos') || nameNorm.includes('detalle')) score += 2;

    if (
      !best ||
      score > best.score ||
      (score === best.score && rows.length > best.rows.length)
    ) {
      best = { sheetName: name, rows, mapping, score };
    }
  }

  if (!best) {
    throw new Error('La hoja de Google Sheets no contiene registros válidos.');
  }

  return {
    sheetName: best.sheetName,
    rows: best.rows,
    mapping: best.mapping,
  };
}

/**
 * Fetches live Asociados data exclusively from the configured Google Sheet.
 */
export async function syncAsociadosFromGoogleSheets(
  accessToken?: string
): Promise<AsociadosSyncResult> {
  const ts = Date.now();
  const headers: Record<string, string> = {
    'Cache-Control': 'no-cache, no-store',
    Pragma: 'no-cache',
  };
  if (accessToken && accessToken.trim() !== '') {
    headers['Authorization'] = `Bearer ${accessToken.trim()}`;
  }

  const res = await fetch(
    `/api/drive/download?fileId=${encodeURIComponent(ASOCIADOS_FILE_ID)}&allSheets=1&_t=${ts}`,
    {
      headers,
      cache: 'no-store',
    }
  );

  if (!res.ok) {
    const errJson = await res.json().catch(() => null);
    const details = errJson?.details || errJson?.error || `HTTP ${res.status}`;
    if (
      res.status === 401 ||
      res.status === 403 ||
      String(details).includes('401') ||
      String(details).includes('403')
    ) {
      throw new AsociadosAuthRequiredError(
        'Inicia sesión con tu cuenta de Google para acceder a la hoja corporativa de Asociados.'
      );
    }
    throw new Error(`No se pudo descargar la hoja de Google Sheets (${details}).`);
  }

  const contentType = (res.headers.get('content-type') || '').toLowerCase();
  if (contentType.includes('application/json')) {
    const errJson = await res.json().catch(() => null);
    throw new Error(errJson?.error || 'Respuesta inesperada al descargar Google Sheets.');
  }

  const buffer = await res.arrayBuffer();
  if (!buffer || buffer.byteLength < 64) {
    throw new Error('El archivo recibido desde Google Sheets está vacío.');
  }

  const parsed = parseExcelWorkbook(buffer);
  if (parsed.sheetNames.length === 0) {
    throw new Error('No se encontraron pestañas con datos en el Google Sheet.');
  }

  const { sheetName, rows, mapping } = pickBestAsociadosSheet(
    parsed.sheetNames,
    parsed.recordsBySheet
  );

  const records = transformRawDataToAsociados(rows, mapping);
  if (records.length === 0) {
    throw new Error(
      `La pestaña "${sheetName}" no produjo registros válidos de Asociados.`
    );
  }

  return {
    records,
    sheetName,
    totalRows: records.length,
    mapping,
  };
}
