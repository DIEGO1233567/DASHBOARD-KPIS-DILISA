import {
  persistKpiPeriods,
  syncKpiFromGoogleSheets,
} from '../kpi-individuales/utils/ivaIsrSheetsSync';
import { syncAsociadosFromGoogleSheets } from '../kpi-individuales/asociados-app/utils/googleSheetsSync';
import { syncInterempresasFromGoogleSheets } from '../kpi-individuales/interempresas-app/utils/googleSheetsSync';
import { syncImssFromGoogleSheets } from '../kpi-individuales/imss-app/utils/googleSheetsSync';
import { syncCuentasMayorFromGoogleSheets } from '../kpi-individuales/cuentas-mayor-app/utils/googleSheetsSync';
import { syncOperativosFromGoogleSheets } from '../kpi-individuales/utils/rubrosSheetsSync';
import {
  saveCachedAsociados,
  saveCachedCuentasMayor,
  saveCachedImss,
  saveCachedInterempresas,
  saveCachedOperativosBundle,
} from './linkedSheetsCache';

export interface LinkedSyncBatchSummary {
  ivaOk: boolean;
  isrOk: boolean;
  imssOk: boolean;
  interempresasOk: boolean;
  asociadosOk: boolean;
  cuentasMayorOk: boolean;
  creditoOk: boolean;
  inventarioOk: boolean;
  proveedoresOk: boolean;
  ligadoOk: boolean;
  mercaderiasOk: boolean;
  succeededCount: number;
  failedCount: number;
  errors: string[];
}

let inFlightBatchPromise: Promise<LinkedSyncBatchSummary> | null = null;
let inFlightToken: string | undefined;

/**
 * Synchronizes all linked sub-board Google Sheets in parallel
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
      (async () => {
        const res = await syncCuentasMayorFromGoogleSheets(tok);
        await saveCachedCuentasMayor(res.rawRecords, res.sheetName, {
          activeMapping: res.activeMapping,
          sheetsData: res.sheetsData,
          sheetNames: res.sheetNames,
        });
        return res;
      })(),
      (async () => {
        const bundle = await syncOperativosFromGoogleSheets(tok);
        await saveCachedOperativosBundle(bundle);
        return bundle;
      })(),
    ]);

    const labels = [
      '4. IVA',
      '5. ISR',
      '6. IMSS, SAR e Infonavit',
      '8. Interempresas',
      '9. Asociados',
      '10. Cuentas de Mayor',
      '1/2/3/11/12. Crédito, Inventario, Proveedores, Ligado y Mercaderías',
    ];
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
    const cuentasMayorOk = results[5].status === 'fulfilled';
    const opResult = results[6].status === 'fulfilled' ? results[6].value : null;
    const creditoOk = Boolean(opResult?.credito);
    const inventarioOk = Boolean(opResult?.inventario);
    const proveedoresOk = Boolean(opResult?.proveedores);
    const ligadoOk = Boolean(opResult?.ligado);
    const mercaderiasOk = Boolean(opResult?.mercaderias);
    if (opResult?.warnings?.length) {
      errors.push(...opResult.warnings);
    }

    const flags = [
      ivaOk,
      isrOk,
      imssOk,
      interempresasOk,
      asociadosOk,
      cuentasMayorOk,
      creditoOk,
      inventarioOk,
      proveedoresOk,
      ligadoOk,
      mercaderiasOk,
    ];
    const succeededCount = flags.filter(Boolean).length;

    return {
      ivaOk,
      isrOk,
      imssOk,
      interempresasOk,
      asociadosOk,
      cuentasMayorOk,
      creditoOk,
      inventarioOk,
      proveedoresOk,
      ligadoOk,
      mercaderiasOk,
      succeededCount,
      failedCount: flags.length - succeededCount,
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
