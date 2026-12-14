import { ColumnMapping, IntercoRecord } from '../types';
import {
  parseExcelWorkbook,
  detectColumns,
  transformRawDataToRecords,
} from './excelParser';

export const INTEREMPRESAS_SHEET_URL =
  'https://docs.google.com/spreadsheets/d/1P_zbzyIvifYm900R8WyQr2yzWnkZaa71_xg8r6Fh1Bc/edit?usp=sharing';
export const INTEREMPRESAS_FILE_ID = '1P_zbzyIvifYm900R8WyQr2yzWnkZaa71_xg8r6Fh1Bc';

export class InterempresasAuthRequiredError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InterempresasAuthRequiredError';
  }
}

export interface InterempresasSyncResult {
  records: IntercoRecord[];
  sheetName: string;
  totalRows: number;
  mapping: ColumnMapping;
}

/**
 * Picks the best sheet containing Interempresas (PA Intercos) data
 * when the Google Sheet has multiple tabs.
 */
function pickBestInterempresasSheet(
  sheetNames: string[],
  recordsBySheet: Record<string, any[]>
): { sheetName: string; rows: any[]; mapping: ColumnMapping } {
  let best: { sheetName: string; rows: any[]; mapping: ColumnMapping; score: number } | null = null;

  for (const name of sheetNames) {
    const rows = recordsBySheet[name] || [];
    if (rows.length === 0) continue;

    const headers = Object.keys(rows[0] || {});
    if (headers.length === 0) continue;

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

    const normHeaders = headers.map((h) =>
      h
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
    );

    let score = 0;
    if (autoMapping.sociedadCol && normHeaders.some((h) => h.includes('soc'))) score += 3;
    if (autoMapping.contralorCol && normHeaders.some((h) => h.includes('contralor') || h.includes('responsable'))) score += 3;
    if (autoMapping.importeMLCol && normHeaders.some((h) => h.includes('importe') || h.includes('saldo') || h.includes('monto'))) score += 3;
    if (autoMapping.kpiNumCol && normHeaders.some((h) => h.includes('kpi'))) score += 3;
    if (autoMapping.periodoCol) score += 2;
    if (autoMapping.trimestreCol) score += 2;
    if (autoMapping.ejercicioCol) score += 2;
    if (autoMapping.tipoCol) score += 2;

    const nameNorm = name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    if (nameNorm.includes('inter') || nameNorm.includes('base') || nameNorm.includes('datos') || nameNorm.includes('detalle')) {
      score += 3;
    }

    if (
      !best ||
      score > best.score ||
      (score === best.score && rows.length > best.rows.length)
    ) {
      best = { sheetName: name, rows, mapping: autoMapping, score };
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
 * Fetches live Interempresas data exclusively from the configured Google Sheet.
 */
export async function syncInterempresasFromGoogleSheets(
  accessToken?: string
): Promise<InterempresasSyncResult> {
  const ts = Date.now();
  const headers: Record<string, string> = {
    'Cache-Control': 'no-cache, no-store',
    Pragma: 'no-cache',
  };
  if (accessToken && accessToken.trim() !== '') {
    headers['Authorization'] = `Bearer ${accessToken.trim()}`;
  }

  const res = await fetch(
    `/api/drive/download?fileId=${encodeURIComponent(INTEREMPRESAS_FILE_ID)}&allSheets=1&_t=${ts}`,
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
      throw new InterempresasAuthRequiredError(
        'Inicia sesión con tu cuenta de Google para acceder a la hoja corporativa de Interempresas.'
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

  const { sheetName, rows, mapping } = pickBestInterempresasSheet(
    parsed.sheetNames,
    parsed.recordsBySheet
  );

  const records = transformRawDataToRecords(rows, mapping);
  if (records.length === 0) {
    throw new Error(
      `La pestaña "${sheetName}" no produjo registros válidos de Interempresas.`
    );
  }

  return {
    records,
    sheetName,
    totalRows: records.length,
    mapping,
  };
}
