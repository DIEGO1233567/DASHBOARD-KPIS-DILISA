import {
  persistKpiPeriods,
  syncKpiFromGoogleSheets,
} from '../kpi-individuales/utils/ivaIsrSheetsSync';
import { syncAsociadosFromGoogleSheets } from '../kpi-individuales/asociados-app/utils/googleSheetsSync';
import { syncInterempresasFromGoogleSheets } from '../kpi-individuales/interempresas-app/utils/googleSheetsSync';
import { syncImssFromGoogleSheets } from '../kpi-individuales/imss-app/utils/googleSheetsSync';
import { saveCachedAsociados, saveCachedInterempresas, saveCachedImss } from './linkedSheetsCache';

export interface LinkedSyncBatchSummary {
  ivaOk: boolean;
  isrOk: boolean;
  imssOk: boolean;
  interempresasOk: boolean;
  asociadosOk: boolean;
  succeededCount: number;
  failedCount: number;
  errors: string[];
}

let inFlightBatchPromise: Promise<LinkedSyncBatchSummary> | null = null;
let inFlightToken: string | undefined;

/**
 * Synchronizes all linked sub-board Google Sheets in parallel (4. IVA, 5. ISR, 6. IMSS, 8. Interempresas, 9. Asociados)
 * so every board is immediately ready before the user navigates into KPI's individuales.
 */
export async function syncAllSubBoardsFromGoogleSheets(
  accessToken?: string
): Promise<LinkedSyncBatchSummary> {
  const normalizedToken = accessToken?.trim() || '';
  if (inFlightBatchPromise && inFlightToken === normalizedToken) {
    return inFlightBatchPromise;
  }

  inFlightToken = normalizedToken;
  const run = (async (): Promise<LinkedSyncBatchSummary> => {
    const tok = normalizedToken || undefined;

    const results = await Promise.allSettled([
      (async () => {
        const res = await syncKpiFromGoogleSheets('rubro-iva', tok, 'Google Sheets (Sincronización General)');
        await persistKpiPeriods('rubro-iva', res.periodsMap);
        return res;
      })(),
      (async () => {
        const res = await syncKpiFromGoogleSheets('rubro-isr', tok, 'Google Sheets (Sincronización General)');
        await persistKpiPeriods('rubro-isr', res.periodsMap);
        return res;
      })(),
      (async () => {
        const res = await syncImssFromGoogleSheets(tok);
        await saveCachedImss(res.records, res.sheetName);
        return res;
      })(),
      (async () => {
        const res = await syncInterempresasFromGoogleSheets(tok);
        await saveCachedInterempresas(res.records, res.sheetName);
        return res;
      })(),
      (async () => {
        const res = await syncAsociadosFromGoogleSheets(tok);
        await saveCachedAsociados(res.records, res.sheetName);
        return res;
      })(),
    ]);

    const labels = ['4. IVA', '5. ISR', '6. IMSS, SAR e Infonavit', '8. Interempresas', '9. Asociados'];
    const errors: string[] = [];
    results.forEach((r, idx) => {
      if (r.status === 'rejected') {
        const msg = r.reason instanceof Error ? r.reason.message : String(r.reason || 'Error');
        errors.push(`${labels[idx]}: ${msg}`);
      }
    });

    const ivaOk = results[0].status === 'fulfilled';
    const isrOk = results[1].status === 'fulfilled';
    const imssOk = results[2].status === 'fulfilled';
    const interempresasOk = results[3].status === 'fulfilled';
    const asociadosOk = results[4].status === 'fulfilled';
    const succeededCount = [ivaOk, isrOk, imssOk, interempresasOk, asociadosOk].filter(Boolean).length;

    return {
      ivaOk,
      isrOk,
      imssOk,
      interempresasOk,
      asociadosOk,
      succeededCount,
      failedCount: 5 - succeededCount,
      errors,
    };
  })();

  inFlightBatchPromise = run;
  try {
    return await run;
  } finally {
    if (inFlightBatchPromise === run) {
      inFlightBatchPromise = null;
      inFlightToken = undefined;
    }
  }
}
