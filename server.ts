import express from 'express';
import fs from 'fs';
import path from 'path';
import * as XLSX from 'xlsx';
import { createServer as createViteServer } from 'vite';

const app = express();
const PORT = 3000;

app.use(express.json({ limit: '100mb' }));
app.use(express.urlencoded({ extended: true, limit: '100mb' }));

// Health endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ============================================================================
// KPI Database API (/api/kpi-db) for KPI's Individuales (IVA & ISR persistence)
// ============================================================================
const KPI_DB_FILE = path.join(process.cwd(), '.kpi-db-cache.json');
const ENABLED_KPI_IDS = new Set(['rubro-iva', 'rubro-isr']);
const KPI_LABELS: Record<string, string> = {
  'rubro-iva': 'IVA (Impuesto al Valor Agregado)',
  'rubro-isr': 'ISR (Impuesto Sobre la Renta)',
};
const PERIOD_LABELS: Record<string, string> = {
  acumulado: 'Acumulado (Todos los meses)',
  enero: 'Enero',
  febrero: 'Febrero',
  marzo: 'Marzo',
  abril: 'Abril',
  mayo: 'Mayo',
  junio: 'Junio',
  julio: 'Julio',
  agosto: 'Agosto',
  septiembre: 'Septiembre',
  octubre: 'Octubre',
  noviembre: 'Noviembre',
  diciembre: 'Diciembre',
};

interface ServerKpiDbState {
  version: number;
  updatedAt: string;
  kpis: Record<string, { kpiId: string; updatedAt: string; periods: Record<string, any> }>;
  history: any[];
}

function isIvaPeriodAllZero(payload: any): boolean {
  const rows = Array.isArray(payload?.sociedadRows) ? payload.sociedadRows : [];
  const cRows = Array.isArray(payload?.contralorRows) ? payload.contralorRows : [];
  if (rows.length === 0 && cRows.length === 0) return false;
  const socAllZero = rows.every(
    (r: any) =>
      Number(r?.cuenta22000011 || 0) === 0 &&
      Number(r?.declaracionMensual || 0) === 0 &&
      Number(r?.movimientosConciliacion || 0) === 0 &&
      Number(r?.diferenciaReal || 0) === 0 &&
      Number(r?.kpi || 0) === 0
  );
  const conAllZero = cRows.every(
    (r: any) =>
      Number(r?.cuenta22000011 || 0) === 0 &&
      Number(r?.declaracionMensual || 0) === 0 &&
      Number(r?.movimientosConciliacion || 0) === 0 &&
      Number(r?.diferenciaReal || 0) === 0 &&
      Number(r?.kpi || 0) === 0
  );
  return socAllZero && conAllZero;
}

function isIsrPeriodAllZero(payload: any): boolean {
  const rows = Array.isArray(payload?.sociedadRows) ? payload.sociedadRows : [];
  const cRows = Array.isArray(payload?.contralorRows) ? payload.contralorRows : [];
  if (rows.length === 0 && cRows.length === 0) return false;
  const socAllZero = rows.every(
    (r: any) =>
      Number(r?.sdo22000001 || 0) === 0 &&
      Number(r?.provisionIsrAnual || 0) === 0 &&
      Number(r?.movimientosConciliacion || 0) === 0 &&
      Number(r?.totalMovConciliados || 0) === 0 &&
      Number(r?.provPpIsr || 0) === 0 &&
      Number(r?.declaracion || 0) === 0 &&
      Number(r?.diferencia || 0) === 0 &&
      Number(r?.kpi || 0) === 0
  );
  const conAllZero = cRows.every(
    (r: any) =>
      Number(r?.sdo22000001 || 0) === 0 &&
      Number(r?.provisionIsrAnual || 0) === 0 &&
      Number(r?.movimientosConciliacion || 0) === 0 &&
      Number(r?.totalMovConciliados || 0) === 0 &&
      Number(r?.provPpIsr || 0) === 0 &&
      Number(r?.declaracion || 0) === 0 &&
      Number(r?.diferencia || 0) === 0 &&
      Number(r?.kpi || 0) === 0
  );
  return socAllZero && conAllZero;
}

function isKpiPeriodsAllZero(kpiId: string, periods: Record<string, any> | undefined): boolean {
  if (!periods || typeof periods !== 'object') return false;
  const vals = Object.values(periods).filter(Boolean);
  if (vals.length === 0) return false;
  if (kpiId === 'rubro-iva') return vals.every((p) => isIvaPeriodAllZero(p));
  if (kpiId === 'rubro-isr') return vals.every((p) => isIsrPeriodAllZero(p));
  return false;
}

function loadKpiDbFromDisk(): ServerKpiDbState {
  try {
    if (fs.existsSync(KPI_DB_FILE)) {
      const raw = fs.readFileSync(KPI_DB_FILE, 'utf-8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        const rawKpis = parsed.kpis && typeof parsed.kpis === 'object' ? { ...parsed.kpis } : {};
        let cleaned = false;
        for (const kId of ['rubro-iva', 'rubro-isr']) {
          if (rawKpis[kId] && isKpiPeriodsAllZero(kId, rawKpis[kId]?.periods)) {
            delete rawKpis[kId];
            cleaned = true;
          }
        }
        const loaded: ServerKpiDbState = {
          version: typeof parsed.version === 'number' ? parsed.version : 1,
          updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
          kpis: rawKpis,
          history: Array.isArray(parsed.history) ? parsed.history : [],
        };
        if (cleaned) {
          saveKpiDbToDisk(loaded);
        }
        return loaded;
      }
    }
  } catch (err) {
    console.warn('Could not read KPI DB cache file:', err);
  }
  return { version: 1, updatedAt: '', kpis: {}, history: [] };
}

function saveKpiDbToDisk(state: ServerKpiDbState): void {
  try {
    fs.writeFileSync(KPI_DB_FILE, JSON.stringify(state), 'utf-8');
  } catch (err) {
    console.warn('Could not write KPI DB cache file:', err);
  }
}

let kpiDbState: ServerKpiDbState = loadKpiDbFromDisk();

function summarizeServerPayload(kpiId: string, payload: any): string {
  if (kpiId === 'rubro-iva') {
    const parts: string[] = [];
    if (payload?.contralorRows?.length) parts.push(`${payload.contralorRows.length} Contralores`);
    if (payload?.sociedadRows?.length) parts.push(`${payload.sociedadRows.length} Sociedades`);
    if (payload?.movimientosRows?.length) parts.push(`${payload.movimientosRows.length} Movimientos`);
    return parts.join(' • ') || 'Base IVA actualizada';
  }
  return `${payload?.contralorRows?.length || 0} Contralores • ${payload?.sociedadRows?.length || 0} Sociedades`;
}

app.get('/api/kpi-db', (req, res) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.json(kpiDbState);
});

app.post('/api/kpi-db/:kpiId/period/:periodKey', (req, res) => {
  const kpiId = decodeURIComponent(req.params.kpiId || '');
  const normPeriod = decodeURIComponent(req.params.periodKey || '').toLowerCase();

  if (!ENABLED_KPI_IDS.has(kpiId)) {
    return res.status(400).json({ error: 'Únicamente los KPIs de IVA e ISR están habilitados.' });
  }
  if (!normPeriod) {
    return res.status(400).json({ error: 'periodKey es requerido.' });
  }

  const payload = req.body;
  if (isKpiPeriodsAllZero(kpiId, { [normPeriod]: payload })) {
    return res.status(422).json({
      error: 'Los datos recibidos tienen todos los importes en cero y no se guardaron para proteger la base.',
    });
  }
  const now = new Date().toISOString();
  const existingPeriods = kpiDbState.kpis[kpiId]?.periods || {};

  kpiDbState = {
    version: kpiDbState.version || 1,
    updatedAt: now,
    kpis: {
      ...kpiDbState.kpis,
      [kpiId]: {
        kpiId,
        updatedAt: now,
        periods: {
          ...existingPeriods,
          [normPeriod]: payload,
        },
      },
    },
    history: [
      {
        id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        kpiId,
        kpiNombre: KPI_LABELS[kpiId] || kpiId,
        periodKey: normPeriod,
        periodLabel: PERIOD_LABELS[normPeriod] || normPeriod,
        filename: payload?.meta?.filename || `Base_Tablero_${kpiId === 'rubro-iva' ? 'IVA' : 'ISR'}.xlsx`,
        uploadedBy: payload?.meta?.uploadedBy || 'Usuario Tablero',
        updatedAt: now,
        rowCountSummary: summarizeServerPayload(kpiId, payload),
        action: 'upload',
      },
      ...kpiDbState.history,
    ].slice(0, 100),
  };

  saveKpiDbToDisk(kpiDbState);
  res.json(kpiDbState);
});

app.post('/api/kpi-db/:kpiId/batch', (req, res) => {
  const kpiId = decodeURIComponent(req.params.kpiId || '');
  if (!ENABLED_KPI_IDS.has(kpiId)) {
    return res.status(400).json({ error: 'Únicamente los KPIs de IVA e ISR están habilitados.' });
  }

  const { periods, replaceAll, skipHistory, summaryLabel, totalPeriods } = req.body || {};
  if (!periods || typeof periods !== 'object') {
    return res.status(400).json({ error: 'El campo periods es requerido.' });
  }

  const normalizedIncoming: Record<string, any> = {};
  for (const [k, v] of Object.entries(periods)) {
    normalizedIncoming[k.toLowerCase()] = v;
  }

  if (isKpiPeriodsAllZero(kpiId, normalizedIncoming)) {
    return res.status(422).json({
      error: 'Los datos sincronizados no contienen importes válidos y fueron rechazados para evitar sobrescribir la base.',
    });
  }

  const now = new Date().toISOString();
  const basePeriods = replaceAll ? {} : { ...(kpiDbState.kpis[kpiId]?.periods || {}) };
  const nextPeriods = { ...basePeriods, ...normalizedIncoming };
  const entries = Object.entries(normalizedIncoming);
  const nextHistory = [...kpiDbState.history];

  if (!skipHistory && entries.length > 0) {
    const acumPayload = normalizedIncoming.acumulado || entries[0][1];
    const count = typeof totalPeriods === 'number' ? totalPeriods : Object.keys(nextPeriods).length;
    nextHistory.unshift({
      id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      kpiId,
      kpiNombre: KPI_LABELS[kpiId] || kpiId,
      periodKey: count > 1 ? 'lote' : entries[0][0],
      periodLabel: summaryLabel || PERIOD_LABELS[entries[0][0]] || entries[0][0],
      filename: acumPayload?.meta?.filename || `Base_Tablero_${kpiId === 'rubro-iva' ? 'IVA' : 'ISR'}.xlsx`,
      uploadedBy: acumPayload?.meta?.uploadedBy || 'Usuario Tablero',
      updatedAt: now,
      rowCountSummary: `${count} periodo(s) • ${summarizeServerPayload(kpiId, acumPayload)}`,
      action: 'upload',
    });
  }

  kpiDbState = {
    version: kpiDbState.version || 1,
    updatedAt: now,
    kpis: {
      ...kpiDbState.kpis,
      [kpiId]: {
        kpiId,
        updatedAt: now,
        periods: nextPeriods,
      },
    },
    history: nextHistory.slice(0, 100),
  };

  saveKpiDbToDisk(kpiDbState);
  res.json(kpiDbState);
});

app.delete('/api/kpi-db/:kpiId/period/:periodKey', (req, res) => {
  const kpiId = decodeURIComponent(req.params.kpiId || '');
  const normPeriod = decodeURIComponent(req.params.periodKey || '').toLowerCase();

  if (!ENABLED_KPI_IDS.has(kpiId)) {
    return res.status(400).json({ error: 'Únicamente los KPIs de IVA e ISR están habilitados.' });
  }

  const now = new Date().toISOString();
  const nextPeriods = { ...(kpiDbState.kpis[kpiId]?.periods || {}) };
  delete nextPeriods[normPeriod];

  const nextKpis = { ...kpiDbState.kpis };
  if (Object.keys(nextPeriods).length > 0) {
    nextKpis[kpiId] = { kpiId, updatedAt: now, periods: nextPeriods };
  } else {
    delete nextKpis[kpiId];
  }

  kpiDbState = {
    version: kpiDbState.version || 1,
    updatedAt: now,
    kpis: nextKpis,
    history: [
      {
        id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        kpiId,
        kpiNombre: KPI_LABELS[kpiId] || kpiId,
        periodKey: normPeriod,
        periodLabel: PERIOD_LABELS[normPeriod] || normPeriod,
        filename: 'Restablecer periodo',
        uploadedBy: 'Usuario Tablero',
        updatedAt: now,
        rowCountSummary: 'Restablecido a base oficial',
        action: 'delete_period',
      },
      ...kpiDbState.history,
    ].slice(0, 100),
  };

  saveKpiDbToDisk(kpiDbState);
  res.json(kpiDbState);
});

app.delete('/api/kpi-db/:kpiId', (req, res) => {
  const kpiId = decodeURIComponent(req.params.kpiId || '');
  if (!ENABLED_KPI_IDS.has(kpiId)) {
    return res.status(400).json({ error: 'Únicamente los KPIs de IVA e ISR están habilitados.' });
  }

  const now = new Date().toISOString();
  const nextKpis = { ...kpiDbState.kpis };
  delete nextKpis[kpiId];

  kpiDbState = {
    version: kpiDbState.version || 1,
    updatedAt: now,
    kpis: nextKpis,
    history: [
      {
        id: `hist-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        kpiId,
        kpiNombre: KPI_LABELS[kpiId] || kpiId,
        periodKey: 'todos',
        periodLabel: 'Todos los periodos',
        filename: 'Restablecer KPI',
        uploadedBy: 'Usuario Tablero',
        updatedAt: now,
        rowCountSummary: 'KPI completo restablecido a base oficial',
        action: 'reset_kpi',
      },
      ...kpiDbState.history,
    ].slice(0, 100),
  };

  saveKpiDbToDisk(kpiDbState);
  res.json(kpiDbState);
});

/**
 * Proxy endpoint for Google Drive and Google Sheets file sync
 * Resolves CORS limitations, handles OAuth Bearer tokens, and converts native Sheets or binary Drive files
 * Includes real-time cache busting and Sheets API v4 support for large files (>100k rows)
 */
function makeSafeUniqueSheetName(rawTitle: string, usedNames: Set<string>): string {
  const cleaned = String(rawTitle || 'Hoja')
    .replace(/[:\\/?*\[\]]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim() || 'Hoja';
  let candidate = cleaned.slice(0, 31);
  let counter = 2;
  while (usedNames.has(candidate.toLowerCase())) {
    const suffix = ` (${counter++})`;
    candidate = cleaned.slice(0, Math.max(1, 31 - suffix.length)) + suffix;
  }
  usedNames.add(candidate.toLowerCase());
  return candidate;
}

function columnToLetter(colNum: number): string {
  let n = Math.max(1, Math.floor(colNum));
  let letters = '';
  while (n > 0) {
    const mod = (n - 1) % 26;
    letters = String.fromCharCode(65 + mod) + letters;
    n = Math.floor((n - 1) / 26);
  }
  return letters || 'Z';
}

async function fetchGoogleWithRetry(
  url: string,
  init: RequestInit,
  maxRetries = 3
): Promise<Response> {
  let lastRes: Response | null = null;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const res = await fetch(url, init);
    if (res.ok || (res.status !== 429 && res.status < 500)) {
      return res;
    }
    lastRes = res;
    if (attempt < maxRetries) {
      const retryAfterHeader = Number(res.headers.get('retry-after') || '0');
      const baseDelay = retryAfterHeader > 0 ? retryAfterHeader * 1000 : 450 * Math.pow(2, attempt);
      const jitter = Math.floor(Math.random() * 250);
      await new Promise((resolve) => setTimeout(resolve, Math.min(baseDelay + jitter, 5000)));
    }
  }
  return lastRes!;
}

/**
 * Lightweight spreadsheet inspector:
 * - Detects binary Drive files (.xlsx/.csv) vs native Google Sheets
 * - For native Google Sheets, returns GRID tab metadata + first 25 rows preview per tab
 */
app.get('/api/sheets/inspect', async (req, res) => {
  try {
    const fileId = String(req.query.fileId || '').trim();
    const token = req.headers.authorization;

    if (!fileId) {
      return res.status(400).json({ error: 'fileId query parameter is required' });
    }

    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');

    const headers: Record<string, string> = {
      'Cache-Control': 'no-cache, no-store',
      'Pragma': 'no-cache',
    };
    if (token) {
      headers['Authorization'] = token.startsWith('Bearer ') ? token : `Bearer ${token}`;
    }

    if (!token) {
      return res.status(401).json({
        error: 'Se requiere iniciar sesión con Google para acceder a esta hoja.',
        details: 'HTTP 401: Token no proporcionado',
        authStatus: 401,
      });
    }

    // 1. Check Drive metadata first (handles binary .xlsx files stored on Drive)
    let driveErrStatus: number | null = null;
    let driveErrDetails = '';
    try {
      const driveMetaRes = await fetch(
        `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}?fields=id,name,mimeType&supportsAllDrives=true`,
        { headers, cache: 'no-store' }
      );
      if (driveMetaRes.ok) {
        const driveMeta = await driveMetaRes.json();
        const mimeType = String(driveMeta?.mimeType || '');
        if (mimeType && mimeType !== 'application/vnd.google-apps.spreadsheet') {
          return res.json({
            kind: 'binary',
            fileName: driveMeta?.name || 'Archivo Drive',
            mimeType,
          });
        }
      } else {
        const errTxt = await driveMetaRes.text().catch(() => '');
        driveErrStatus = driveMetaRes.status;
        driveErrDetails = `Drive metadata HTTP ${driveMetaRes.status}: ${errTxt.slice(0, 220)}`;
        if (driveMetaRes.status === 401) {
          return res.status(401).json({
            error: 'La sesión de Google expiró.',
            details: driveErrDetails,
            authStatus: 401,
          });
        }
      }
    } catch (metaErr: any) {
      console.warn('[sheets/inspect] Drive metadata skipped:', metaErr?.message);
    }

    // 2. Fetch Google Sheets metadata
    const metaRes = await fetchGoogleWithRetry(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(fileId)}?fields=properties.title,sheets.properties`,
      { headers, cache: 'no-store' }
    );

    if (!metaRes.ok) {
      const errTxt = await metaRes.text().catch(() => '');
      if (metaRes.status === 400 && errTxt.toLowerCase().includes('not supported for this document')) {
        return res.json({
          kind: 'binary',
          fileName: 'Archivo Excel en Drive',
          mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        });
      }
      const authStatus = metaRes.status === 401 || metaRes.status === 403 ? metaRes.status : driveErrStatus;
      return res.status(metaRes.status).json({
        error: 'No se pudo consultar la estructura de Google Sheets.',
        details: `Sheets meta HTTP ${metaRes.status}: ${errTxt.slice(0, 220)}`,
        authStatus,
      });
    }

    const metaJson = await metaRes.json();
    const spreadsheetTitle = metaJson?.properties?.title || 'Google Sheets';
    const allProps: any[] = (metaJson.sheets || []).map((s: any) => s.properties).filter(Boolean);
    const gridSheets = allProps.filter((p) => !p.sheetType || p.sheetType === 'GRID');
    const sheetsToInspect = gridSheets.length > 0 ? gridSheets : allProps;

    const previewMap = new Map<string, any[][]>();

    // Fetch first 25 rows of each GRID tab in chunks of 10
    const INSPECT_CHUNK = 10;
    for (let i = 0; i < sheetsToInspect.length; i += INSPECT_CHUNK) {
      const chunk = sheetsToInspect.slice(i, i + INSPECT_CHUNK);
      const ranges = chunk.map((p) => {
        const escapedTitle = String(p.title || 'Hoja').replace(/'/g, "''");
        const maxRow = Math.max(1, Math.min(Number(p.gridProperties?.rowCount || 25), 25));
        const lastCol = columnToLetter(Math.min(Math.max(Number(p.gridProperties?.columnCount || 52), 26), 60));
        return `'${escapedTitle}'!A1:${lastCol}${maxRow}`;
      });
      const rangesQuery = ranges.map((r) => `ranges=${encodeURIComponent(r)}`).join('&');

      try {
        const batchRes = await fetchGoogleWithRetry(
          `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(fileId)}/values:batchGet?${rangesQuery}&valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=FORMATTED_STRING`,
          { headers, cache: 'no-store' }
        );
        if (batchRes.ok) {
          const batchJson = await batchRes.json();
          const valueRanges: any[] = batchJson.valueRanges || [];
          chunk.forEach((p, idx) => {
            previewMap.set(String(p.title), valueRanges[idx]?.values || []);
          });
        } else if (batchRes.status === 401 || batchRes.status === 403) {
          const errTxt = await batchRes.text().catch(() => '');
          return res.status(batchRes.status).json({
            error: 'Error de autorización al leer pestañas de Google Sheets.',
            details: `Sheets batchGet HTTP ${batchRes.status}: ${errTxt.slice(0, 220)}`,
            authStatus: batchRes.status,
          });
        } else {
          // Individual fallback for preview ranges
          for (let j = 0; j < chunk.length; j++) {
            const p = chunk[j];
            try {
              const singleRes = await fetchGoogleWithRetry(
                `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(fileId)}/values/${encodeURIComponent(ranges[j])}?valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=FORMATTED_STRING`,
                { headers, cache: 'no-store' },
                2
              );
              if (singleRes.ok) {
                const singleJson = await singleRes.json();
                previewMap.set(String(p.title), singleJson.values || []);
              }
            } catch {
              // ignore individual tab preview failure
            }
          }
        }
      } catch {
        // ignore network hiccup on chunk preview
      }
    }

    return res.json({
      kind: 'spreadsheet',
      title: spreadsheetTitle,
      sheets: sheetsToInspect.map((p) => ({
        sheetId: p.sheetId,
        title: p.title,
        hidden: Boolean(p.hidden),
        rowCount: Number(p.gridProperties?.rowCount || 0),
        columnCount: Number(p.gridProperties?.columnCount || 0),
        previewRows: previewMap.get(String(p.title)) || [],
      })),
    });
  } catch (error: any) {
    console.error('[sheets/inspect] Unexpected error:', error);
    return res.status(500).json({
      error: error?.message || 'Internal Server Error',
      details: error?.message || 'Error inesperado al inspeccionar Google Sheets',
    });
  }
});

/**
 * Streams a single target Google Sheet tab as paginated 2D JSON values (no server XLSX build)
 * with automatic smaller-chunk retry and gviz CSV fallback.
 */
app.get('/api/sheets/tab-values', async (req, res) => {
  try {
    const fileId = String(req.query.fileId || '').trim();
    const title = String(req.query.title || '');
    const sheetId = req.query.sheetId !== undefined ? String(req.query.sheetId).trim() : '';
    const rowCount = Number(req.query.rowCount || 0);
    const columnCount = Number(req.query.columnCount || 0);
    const token = req.headers.authorization;

    if (!fileId || !title.trim()) {
      return res.status(400).json({ error: 'fileId and title query parameters are required' });
    }

    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');

    const headers: Record<string, string> = {
      'Cache-Control': 'no-cache, no-store',
      'Pragma': 'no-cache',
    };
    if (token) {
      headers['Authorization'] = token.startsWith('Bearer ') ? token : `Bearer ${token}`;
    }

    const escapedTitle = title.replace(/'/g, "''");
    const lastCol = columnToLetter(Math.min(Math.max(columnCount || 52, 35), 100));
    const maxRows = rowCount > 0 ? rowCount : 250000;
    const allValues: any[][] = [];

    let lastStatus = 0;
    let lastDetails = '';
    let authStatus: number | null = null;
    let failedRange = false;

    const fetchRange = async (startRow: number, endRow: number): Promise<{ ok: boolean; values: any[][]; status: number; err: string }> => {
      const range = `'${escapedTitle}'!A${startRow}:${lastCol}${endRow}`;
      const r = await fetchGoogleWithRetry(
        `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(fileId)}/values/${encodeURIComponent(range)}?valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=FORMATTED_STRING`,
        { headers, cache: 'no-store' }
      );
      if (r.ok) {
        const json = await r.json();
        return { ok: true, values: Array.isArray(json.values) ? json.values : [], status: r.status, err: '' };
      }
      const txt = await r.text().catch(() => '');
      return { ok: false, values: [], status: r.status, err: txt.slice(0, 220) };
    };

    if (token) {
      const CHUNK_ROWS = 15000;
      let startRow = 1;

      while (startRow <= maxRows) {
        const endRow = Math.min(startRow + CHUNK_ROWS - 1, maxRows);
        const chunkSize = endRow - startRow + 1;
        const chunkRes = await fetchRange(startRow, endRow);

        if (chunkRes.ok) {
          if (chunkRes.values.length === 0) {
            break;
          }
          for (const row of chunkRes.values) {
            allValues.push(row);
          }
          // If Google trimmed >1000 trailing blank rows, we've reached the end of populated data
          if (chunkRes.values.length < chunkSize - 1000) {
            break;
          }
          startRow = endRow + 1;
        } else if (chunkRes.status === 401 || chunkRes.status === 403) {
          return res.status(chunkRes.status).json({
            error: 'No se tiene autorización para leer la pestaña.',
            details: `Sheets values HTTP ${chunkRes.status}: ${chunkRes.err}`,
            authStatus: chunkRes.status,
          });
        } else {
          // Retry this window in smaller 5,000-row chunks in case payload exceeded 10MB
          const SUB_CHUNK = 5000;
          let subFailed = false;
          let subReachedEnd = false;
          for (let subStart = startRow; subStart <= endRow; subStart += SUB_CHUNK) {
            const subEnd = Math.min(subStart + SUB_CHUNK - 1, endRow);
            const subSize = subEnd - subStart + 1;
            const subRes = await fetchRange(subStart, subEnd);
            if (subRes.ok) {
              if (subRes.values.length === 0) {
                subReachedEnd = true;
                break;
              }
              for (const row of subRes.values) {
                allValues.push(row);
              }
              if (subRes.values.length < subSize - 500) {
                subReachedEnd = true;
                break;
              }
            } else {
              if (subRes.status === 401 || subRes.status === 403) {
                authStatus = subRes.status;
              }
              lastStatus = subRes.status;
              lastDetails = `Sheets values HTTP ${subRes.status}: ${subRes.err}`;
              subFailed = true;
              break;
            }
          }

          if (subFailed) {
            failedRange = true;
            break;
          }
          if (subReachedEnd) {
            break;
          }
          startRow = endRow + 1;
        }
      }

      if (!failedRange && allValues.length > 0) {
        return res.json({ sheetName: title, values: allValues });
      }
    }

    // Fallback to gviz CSV export for this specific tab
    if (sheetId) {
      const timestamp = Date.now();
      const csvRes = await fetch(
        `https://docs.google.com/spreadsheets/d/${encodeURIComponent(fileId)}/gviz/tq?tqx=out:csv&tq=&gid=${encodeURIComponent(sheetId)}&_cb=${timestamp}`,
        { headers, cache: 'no-store' }
      );
      if (csvRes.ok) {
        const ct = (csvRes.headers.get('content-type') || '').toLowerCase();
        if (!ct.includes('text/html')) {
          const csv = await csvRes.text();
          if (csv.trim().length > 0) {
            return res.json({ sheetName: title, csv });
          }
        }
      } else {
        const errTxt = await csvRes.text().catch(() => '');
        if (!lastDetails) {
          lastStatus = csvRes.status;
          lastDetails = `CSV fallback HTTP ${csvRes.status}: ${errTxt.slice(0, 220)}`;
        }
        if (csvRes.status === 401 || csvRes.status === 403) {
          authStatus = authStatus || csvRes.status;
        }
      }
    }

    if (allValues.length > 0) {
      return res.json({ sheetName: title, values: allValues });
    }

    const finalStatus = authStatus || (lastStatus >= 400 && lastStatus < 600 ? lastStatus : 500);
    return res.status(finalStatus).json({
      error: 'No se pudo descargar la pestaña de Google Sheets.',
      details: lastDetails || 'La pestaña no devolvió datos.',
      authStatus,
    });
  } catch (error: any) {
    console.error('[sheets/tab-values] Unexpected error:', error);
    return res.status(500).json({
      error: error?.message || 'Internal Server Error',
      details: error?.message || 'Error inesperado al descargar pestaña de Google Sheets',
    });
  }
});

app.get('/api/drive/download', async (req, res) => {
  try {
    const fileId = (req.query.fileId as string) || '1Xv3Bf8-lfCXVWoqy2iPP2R5AOEs84BHbO_m2Sb-PrpM';
    const rawGid = typeof req.query.gid === 'string' ? req.query.gid.trim() : '';
    const gid = rawGid || (fileId === '1Xv3Bf8-lfCXVWoqy2iPP2R5AOEs84BHbO_m2Sb-PrpM' ? '1486132296' : '');
    const allSheets = req.query.allSheets === '1' || req.query.allSheets === 'true';
    const token = req.headers.authorization;

    if (!fileId) {
      return res.status(400).json({ error: 'fileId query parameter is required' });
    }

    // Set non-caching HTTP response headers so the browser never serves stale cached data
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');

    const headers: Record<string, string> = {
      'Cache-Control': 'no-cache, no-store',
      'Pragma': 'no-cache',
    };
    if (token) {
      headers['Authorization'] = token.startsWith('Bearer ') ? token : `Bearer ${token}`;
    }

    const timestamp = Date.now();
    let authStatusFromGoogle: number | null = null;
    let lastErrorDetails = '';
    let lastHttpStatus = 0;

    // 1. If OAuth Token is present, inspect Drive metadata first (supports Shared Drives + binary .xlsx files)
    if (token) {
      let driveMimeType = '';
      try {
        const driveMetaRes = await fetch(
          `https://www.googleapis.com/drive/v3/files/${fileId}?fields=id,name,mimeType&supportsAllDrives=true`,
          { headers, cache: 'no-store' }
        );
        if (driveMetaRes.ok) {
          const driveMeta = await driveMetaRes.json();
          driveMimeType = driveMeta?.mimeType || '';
        } else {
          const errTxt = await driveMetaRes.text().catch(() => '');
          lastHttpStatus = driveMetaRes.status;
          lastErrorDetails = `Drive metadata HTTP ${driveMetaRes.status}: ${errTxt.slice(0, 220)}`;
          if (driveMetaRes.status === 401 || driveMetaRes.status === 403) {
            authStatusFromGoogle = driveMetaRes.status;
          }
        }
      } catch (metaErr: any) {
        console.warn('Drive metadata check skipped:', metaErr?.message);
      }

      // If it's a binary Excel/CSV file stored on Google Drive (not a native Google Sheet), download directly
      if (driveMimeType && driveMimeType !== 'application/vnd.google-apps.spreadsheet') {
        try {
          const mediaRes = await fetch(
            `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media&supportsAllDrives=true&_cb=${timestamp}`,
            { headers, cache: 'no-store' }
          );
          if (mediaRes.ok) {
            const buffer = await mediaRes.arrayBuffer();
            if (buffer.byteLength > 64) {
              res.setHeader(
                'Content-Type',
                mediaRes.headers.get('content-type') ||
                  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
              );
              return res.send(Buffer.from(buffer));
            }
          } else {
            const errTxt = await mediaRes.text().catch(() => '');
            lastHttpStatus = mediaRes.status;
            lastErrorDetails = `Drive media HTTP ${mediaRes.status}: ${errTxt.slice(0, 220)}`;
            if (mediaRes.status === 401 || mediaRes.status === 403) {
              authStatusFromGoogle = mediaRes.status;
            }
          }
        } catch (mediaErr: any) {
          lastErrorDetails = mediaErr?.message || 'Drive media download error';
        }
      }

      // 2. Native Google Sheet via Sheets API v4 (bypasses 10MB exportSizeLimitExceeded)
      try {
        const metaRes = await fetch(
          `https://sheets.googleapis.com/v4/spreadsheets/${fileId}?fields=sheets.properties`,
          { headers, cache: 'no-store' }
        );

        if (metaRes.ok) {
          const metaJson = await metaRes.json();
          const allProps: any[] = (metaJson.sheets || []).map((s: any) => s.properties).filter(Boolean);
          // Only read GRID sheets (skip CHART / OBJECT / DATA_SOURCE sheets which break values:batchGet)
          const gridSheets = allProps.filter((p) => !p.sheetType || p.sheetType === 'GRID');
          const sheetsToRead = gridSheets.length > 0 ? gridSheets : allProps;

          if (allSheets && sheetsToRead.length > 0) {
            const wb = XLSX.utils.book_new();
            const usedSheetNames = new Set<string>();
            let addedCount = 0;

            const appendValuesAsSheet = (rawTitle: string, values: any[][]) => {
              if (!Array.isArray(values) || values.length === 0) return;
              const safeName = makeSafeUniqueSheetName(rawTitle, usedSheetNames);
              const ws = XLSX.utils.aoa_to_sheet(values);
              XLSX.utils.book_append_sheet(wb, ws, safeName);
              addedCount++;
            };

            const fetchSingleTabFallback = async (prop: any) => {
              const title = prop.title || 'Hoja';
              const quotedTitle = `'${String(title).replace(/'/g, "''")}'`;
              const singleRes = await fetch(
                `https://sheets.googleapis.com/v4/spreadsheets/${fileId}/values/${encodeURIComponent(quotedTitle)}?valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=FORMATTED_STRING`,
                { headers, cache: 'no-store' }
              );
              if (singleRes.ok) {
                const singleJson = await singleRes.json();
                if (Array.isArray(singleJson.values) && singleJson.values.length > 0) {
                  appendValuesAsSheet(title, singleJson.values);
                  return true;
                }
                return false;
              }
              if (singleRes.status === 401 || singleRes.status === 403) {
                authStatusFromGoogle = singleRes.status;
                return false;
              }
              // Fallback per-tab gviz CSV export if JSON values endpoint hit payload limit
              if (prop.sheetId !== undefined && prop.sheetId !== null) {
                const csvRes = await fetch(
                  `https://docs.google.com/spreadsheets/d/${fileId}/gviz/tq?tqx=out:csv&tq=&gid=${prop.sheetId}&_cb=${timestamp}`,
                  { headers, cache: 'no-store' }
                );
                if (csvRes.ok) {
                  const ct = csvRes.headers.get('content-type') || '';
                  if (!ct.includes('text/html')) {
                    const csvText = await csvRes.text();
                    if (csvText.trim().length > 0) {
                      const csvWb = XLSX.read(csvText, { type: 'string' });
                      const firstSheet = csvWb.Sheets[csvWb.SheetNames[0]];
                      if (firstSheet) {
                        const safeName = makeSafeUniqueSheetName(title, usedSheetNames);
                        XLSX.utils.book_append_sheet(wb, firstSheet, safeName);
                        addedCount++;
                        return true;
                      }
                    }
                  }
                }
              }
              return false;
            };

            // Batch in chunks of 5 tabs for speed without exceeding payload limits
            const CHUNK_SIZE = 5;
            for (let i = 0; i < sheetsToRead.length; i += CHUNK_SIZE) {
              const chunk = sheetsToRead.slice(i, i + CHUNK_SIZE);
              const rangesQuery = chunk
                .map((p) => `ranges=${encodeURIComponent(`'${String(p.title || 'Hoja').replace(/'/g, "''")}'`)}`)
                .join('&');
              const batchRes = await fetch(
                `https://sheets.googleapis.com/v4/spreadsheets/${fileId}/values:batchGet?${rangesQuery}&valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=FORMATTED_STRING`,
                { headers, cache: 'no-store' }
              );

              if (batchRes.ok) {
                const batchJson = await batchRes.json();
                const valueRanges: any[] = batchJson.valueRanges || [];
                valueRanges.forEach((vr, idx) => {
                  const rawTitle = chunk[idx]?.title || `Sheet${i + idx + 1}`;
                  if (Array.isArray(vr.values) && vr.values.length > 0) {
                    appendValuesAsSheet(rawTitle, vr.values);
                  }
                });
              } else if (batchRes.status === 401 || batchRes.status === 403) {
                authStatusFromGoogle = batchRes.status;
                const errTxt = await batchRes.text().catch(() => '');
                lastHttpStatus = batchRes.status;
                lastErrorDetails = `Sheets batchGet HTTP ${batchRes.status}: ${errTxt.slice(0, 220)}`;
                break;
              } else {
                // Chunk failed (e.g. >10MB JSON or complex tab): fetch each tab in this chunk individually
                const errTxt = await batchRes.text().catch(() => '');
                lastHttpStatus = batchRes.status;
                lastErrorDetails = `Sheets batchGet HTTP ${batchRes.status}: ${errTxt.slice(0, 220)}`;
                for (const prop of chunk) {
                  await fetchSingleTabFallback(prop);
                }
              }
            }

            if (addedCount > 0) {
              const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
              res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
              res.setHeader('Content-Disposition', `attachment; filename="SHEETS_${fileId}.xlsx"`);
              return res.send(buf);
            }
          }

          let selectedTitle = sheetsToRead[0]?.title || 'BASE';
          for (const props of sheetsToRead) {
            if (gid && String(props.sheetId) === String(gid)) {
              selectedTitle = props.title;
              break;
            }
            if (!gid && (props.title?.toUpperCase() === 'BASE' || props.title?.toUpperCase().includes('BASE'))) {
              selectedTitle = props.title;
              break;
            }
          }

          const quotedSelectedTitle = `'${String(selectedTitle).replace(/'/g, "''")}'`;
          const valuesRes = await fetch(
            `https://sheets.googleapis.com/v4/spreadsheets/${fileId}/values/${encodeURIComponent(quotedSelectedTitle)}?valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=FORMATTED_STRING`,
            { headers, cache: 'no-store' }
          );

          if (valuesRes.ok) {
            const valuesJson = await valuesRes.json();
            if (valuesJson.values && Array.isArray(valuesJson.values) && valuesJson.values.length > 0) {
              const wb = XLSX.utils.book_new();
              const safeName = makeSafeUniqueSheetName(selectedTitle, new Set<string>());
              const ws = XLSX.utils.aoa_to_sheet(valuesJson.values);
              XLSX.utils.book_append_sheet(wb, ws, safeName);
              const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
              res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
              res.setHeader('Content-Disposition', `attachment; filename="BASE_KPI_${fileId}.xlsx"`);
              return res.send(buf);
            }
          } else {
            const errTxt = await valuesRes.text().catch(() => '');
            lastHttpStatus = valuesRes.status;
            lastErrorDetails = `Sheets values HTTP ${valuesRes.status}: ${errTxt.slice(0, 220)}`;
            if (valuesRes.status === 401 || valuesRes.status === 403) {
              authStatusFromGoogle = valuesRes.status;
            }
          }
        } else {
          const errTxt = await metaRes.text().catch(() => '');
          lastHttpStatus = metaRes.status;
          lastErrorDetails = `Sheets meta HTTP ${metaRes.status}: ${errTxt.slice(0, 220)}`;
          if (metaRes.status === 401 || metaRes.status === 403) {
            authStatusFromGoogle = metaRes.status;
            console.warn(`Sheets API v4 auth status ${metaRes.status} for ${fileId}:`, errTxt.slice(0, 200));
          }
        }
      } catch (v4Err: any) {
        lastErrorDetails = v4Err?.message || 'Sheets API v4 error';
        console.warn('Sheets API v4 direct values fetch skipped, trying alternate export links:', v4Err);
      }
    }

    // List of download URLs to try in order of preference (with cache-busting timestamp)
    const urlsToTry: { url: string; useAuth: boolean }[] = [];

    // If token is provided, prioritize authenticated endpoints
    if (token) {
      if (allSheets) {
        urlsToTry.push({
          url: `https://docs.google.com/spreadsheets/d/${fileId}/export?format=xlsx&_cb=${timestamp}`,
          useAuth: true,
        });
        urlsToTry.push({
          url: `https://www.googleapis.com/drive/v3/files/${fileId}/export?mimeType=application/vnd.openxmlformats-officedocument.spreadsheetml.sheet&supportsAllDrives=true&_cb=${timestamp}`,
          useAuth: true,
        });
        urlsToTry.push({
          url: `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media&supportsAllDrives=true&_cb=${timestamp}`,
          useAuth: true,
        });
      }

      if (gid) {
        urlsToTry.push({
          url: `https://docs.google.com/spreadsheets/d/${fileId}/gviz/tq?tqx=out:csv&tq=&gid=${gid}&_cb=${timestamp}`,
          useAuth: true,
        });
      }
      if (!allSheets) {
        urlsToTry.push({
          url: `https://docs.google.com/spreadsheets/d/${fileId}/gviz/tq?tqx=out:csv&tq=&sheet=BASE&_cb=${timestamp}`,
          useAuth: true,
        });
      }
      urlsToTry.push({
        url: `https://docs.google.com/spreadsheets/d/${fileId}/gviz/tq?tqx=out:csv&tq=&_cb=${timestamp}`,
        useAuth: true,
      });

      if (gid) {
        urlsToTry.push({
          url: `https://docs.google.com/spreadsheets/d/${fileId}/export?format=csv&gid=${gid}&id=${fileId}&_cb=${timestamp}`,
          useAuth: true,
        });
      }
      urlsToTry.push({
        url: `https://docs.google.com/spreadsheets/d/${fileId}/export?format=csv&id=${fileId}&_cb=${timestamp}`,
        useAuth: true,
      });

      if (!allSheets) {
        urlsToTry.push({
          url: `https://docs.google.com/spreadsheets/d/${fileId}/export?format=xlsx&_cb=${timestamp}`,
          useAuth: true,
        });
        urlsToTry.push({
          url: `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media&supportsAllDrives=true&_cb=${timestamp}`,
          useAuth: true,
        });
        urlsToTry.push({
          url: `https://www.googleapis.com/drive/v3/files/${fileId}/export?mimeType=application/vnd.openxmlformats-officedocument.spreadsheetml.sheet&supportsAllDrives=true&_cb=${timestamp}`,
          useAuth: true,
        });
      }
    }

    // Public / Fallback endpoints with cache buster
    if (allSheets) {
      urlsToTry.push({
        url: `https://docs.google.com/spreadsheets/d/${fileId}/export?format=xlsx&_cb=${timestamp}`,
        useAuth: false,
      });
    }
    if (gid) {
      urlsToTry.push({
        url: `https://docs.google.com/spreadsheets/d/${fileId}/gviz/tq?tqx=out:csv&tq=&gid=${gid}&_cb=${timestamp}`,
        useAuth: false,
      });
    }
    if (!allSheets) {
      urlsToTry.push({
        url: `https://docs.google.com/spreadsheets/d/${fileId}/gviz/tq?tqx=out:csv&tq=&sheet=BASE&_cb=${timestamp}`,
        useAuth: false,
      });
    }
    urlsToTry.push({
      url: `https://docs.google.com/spreadsheets/d/${fileId}/gviz/tq?tqx=out:csv&tq=&_cb=${timestamp}`,
      useAuth: false,
    });
    if (gid) {
      urlsToTry.push({
        url: `https://docs.google.com/spreadsheets/d/${fileId}/export?format=csv&gid=${gid}&id=${fileId}&_cb=${timestamp}`,
        useAuth: false,
      });
    }
    urlsToTry.push({
      url: `https://docs.google.com/spreadsheets/d/${fileId}/export?format=csv&id=${fileId}&_cb=${timestamp}`,
      useAuth: false,
    });
    if (!allSheets) {
      urlsToTry.push({
        url: `https://docs.google.com/spreadsheets/d/${fileId}/export?format=xlsx&_cb=${timestamp}`,
        useAuth: false,
      });
    }
    urlsToTry.push({
      url: `https://drive.google.com/uc?export=download&id=${fileId}&_cb=${timestamp}`,
      useAuth: false,
    });

    for (const item of urlsToTry) {
      try {
        const fetchHeaders: Record<string, string> = item.useAuth ? headers : { 'Cache-Control': 'no-cache' };
        const fetchResponse = await fetch(item.url, {
          headers: fetchHeaders,
          cache: 'no-store',
        });

        if (fetchResponse.ok) {
          const contentType = fetchResponse.headers.get('content-type') || '';

          // If returned HTML login page, skip to next attempt
          if (contentType.includes('text/html')) {
            const html = await fetchResponse.text();
            // Check if large file virus scan confirm page
            const confirmMatch = html.match(/confirm=([a-zA-Z0-9_-]+)/);
            if (confirmMatch && confirmMatch[1]) {
              const confirmRes = await fetch(`https://drive.google.com/uc?export=download&confirm=${confirmMatch[1]}&id=${fileId}&_cb=${timestamp}`);
              if (confirmRes.ok) {
                const buffer = await confirmRes.arrayBuffer();
                res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
                return res.send(Buffer.from(buffer));
              }
            }
            continue;
          }

          const buffer = await fetchResponse.arrayBuffer();
          if (buffer.byteLength > 100) {
            res.setHeader('Content-Type', contentType || 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
            return res.send(Buffer.from(buffer));
          }
        } else {
          const errTxt = await fetchResponse.text();
          // Keep the first meaningful authenticated error details instead of overwriting with public HTML errors
          if (item.useAuth || !lastErrorDetails) {
            lastHttpStatus = fetchResponse.status;
            lastErrorDetails = `HTTP ${fetchResponse.status}: ${errTxt.slice(0, 220)}`;
          }
          if (item.useAuth && (fetchResponse.status === 401 || fetchResponse.status === 403)) {
            if (!authStatusFromGoogle || fetchResponse.status === 401) {
              authStatusFromGoogle = fetchResponse.status;
            }
          }
        }
      } catch (err: any) {
        if (item.useAuth || !lastErrorDetails) {
          lastErrorDetails = err?.message || 'Network error';
        }
      }
    }

    const finalStatus = authStatusFromGoogle || (lastHttpStatus >= 400 && lastHttpStatus < 600 ? lastHttpStatus : 403);
    console.error(`[drive/download] Failed for fileId=${fileId} allSheets=${allSheets} status=${finalStatus} details=${lastErrorDetails}`);
    return res.status(finalStatus).json({
      error: 'No se pudo descargar el archivo de Google Drive / Sheets.',
      details: lastErrorDetails || 'Asegúrate de que la cuenta tenga permisos o que el enlace sea compartido.',
      authStatus: authStatusFromGoogle,
    });
  } catch (error: any) {
    console.error('Error proxying Drive download:', error);
    res.status(500).json({ error: error.message || 'Internal Server Error' });
  }
});

async function startServer() {
  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
