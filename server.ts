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

function loadKpiDbFromDisk(): ServerKpiDbState {
  try {
    if (fs.existsSync(KPI_DB_FILE)) {
      const raw = fs.readFileSync(KPI_DB_FILE, 'utf-8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return {
          version: typeof parsed.version === 'number' ? parsed.version : 1,
          updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
          kpis: parsed.kpis && typeof parsed.kpis === 'object' ? parsed.kpis : {},
          history: Array.isArray(parsed.history) ? parsed.history : [],
        };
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

  const now = new Date().toISOString();
  const basePeriods = replaceAll ? {} : { ...(kpiDbState.kpis[kpiId]?.periods || {}) };
  const normalizedIncoming: Record<string, any> = {};
  for (const [k, v] of Object.entries(periods)) {
    normalizedIncoming[k.toLowerCase()] = v;
  }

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

    // 1. If OAuth Token is present, attempt Google Sheets API v4 first
    // This completely bypasses the 403 "exportSizeLimitExceeded" error on large files (>100,000 rows)
    if (token) {
      try {
        const metaRes = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${fileId}?fields=sheets.properties`, {
          headers,
          cache: 'no-store',
        });

        if (metaRes.ok) {
          const metaJson = await metaRes.json();
          const sheetsList: any[] = metaJson.sheets || [];

          if (allSheets && sheetsList.length > 0) {
            const titles = sheetsList
              .map((s) => s.properties?.title)
              .filter((t): t is string => Boolean(t));

            if (titles.length > 0) {
              const rangesQuery = titles.map((t) => `ranges=${encodeURIComponent(t)}`).join('&');
              const batchRes = await fetch(
                `https://sheets.googleapis.com/v4/spreadsheets/${fileId}/values:batchGet?${rangesQuery}&valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=FORMATTED_STRING`,
                { headers, cache: 'no-store' }
              );

              if (batchRes.ok) {
                const batchJson = await batchRes.json();
                const valueRanges: any[] = batchJson.valueRanges || [];
                const wb = XLSX.utils.book_new();
                let addedCount = 0;

                valueRanges.forEach((vr, idx) => {
                  const sheetTitle = (titles[idx] || `Sheet${idx + 1}`).slice(0, 31);
                  if (Array.isArray(vr.values) && vr.values.length > 0) {
                    const ws = XLSX.utils.aoa_to_sheet(vr.values);
                    XLSX.utils.book_append_sheet(wb, ws, sheetTitle);
                    addedCount++;
                  }
                });

                if (addedCount > 0) {
                  const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
                  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
                  res.setHeader('Content-Disposition', `attachment; filename="SHEETS_${fileId}.xlsx"`);
                  return res.send(buf);
                }
              }
            }
          }

          let selectedTitle = sheetsList[0]?.properties?.title || 'BASE';
          for (const s of sheetsList) {
            const props = s.properties || {};
            if (gid && String(props.sheetId) === String(gid)) {
              selectedTitle = props.title;
              break;
            }
            if (!gid && (props.title?.toUpperCase() === 'BASE' || props.title?.toUpperCase().includes('BASE'))) {
              selectedTitle = props.title;
              break;
            }
          }

          const valuesRes = await fetch(
            `https://sheets.googleapis.com/v4/spreadsheets/${fileId}/values/${encodeURIComponent(selectedTitle)}?valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=FORMATTED_STRING`,
            { headers, cache: 'no-store' }
          );

          if (valuesRes.ok) {
            const valuesJson = await valuesRes.json();
            if (valuesJson.values && Array.isArray(valuesJson.values) && valuesJson.values.length > 0) {
              const wb = XLSX.utils.book_new();
              const ws = XLSX.utils.aoa_to_sheet(valuesJson.values);
              XLSX.utils.book_append_sheet(wb, ws, selectedTitle.slice(0, 31));
              const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
              res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
              res.setHeader('Content-Disposition', `attachment; filename="BASE_KPI_${fileId}.xlsx"`);
              return res.send(buf);
            }
          }
        } else if (metaRes.status === 401 || metaRes.status === 403) {
          authStatusFromGoogle = metaRes.status;
        }
      } catch (v4Err) {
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
          url: `https://www.googleapis.com/drive/v3/files/${fileId}/export?mimeType=application/vnd.openxmlformats-officedocument.spreadsheetml.sheet&_cb=${timestamp}`,
          useAuth: true,
        });
        urlsToTry.push({
          url: `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media&_cb=${timestamp}`,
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
          url: `https://www.googleapis.com/drive/v3/files/${fileId}?alt=media&_cb=${timestamp}`,
          useAuth: true,
        });
        urlsToTry.push({
          url: `https://www.googleapis.com/drive/v3/files/${fileId}/export?mimeType=application/vnd.openxmlformats-officedocument.spreadsheetml.sheet&_cb=${timestamp}`,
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

    let lastErrorDetails = '';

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
          lastErrorDetails = `HTTP ${fetchResponse.status}: ${errTxt.slice(0, 200)}`;
        }
      } catch (err: any) {
        lastErrorDetails = err?.message || 'Network error';
      }
    }

    return res.status(authStatusFromGoogle || 403).json({
      error: 'No se pudo descargar el archivo de Google Drive / Sheets.',
      details: lastErrorDetails || 'Asegúrate de que la cuenta tenga permisos o que el enlace sea compartido.',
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
