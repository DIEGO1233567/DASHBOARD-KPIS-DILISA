/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { Header } from './components/Header';
import { AsociadosMetricsCards } from './components/AsociadosMetricsCards';
import { AsociadosKpiChart } from './components/AsociadosKpiChart';
import { AreaResponsableTable } from './components/AreaResponsableTable';
import { AreaContralorSocTable } from './components/AreaContralorSocTable';
import { BuscadorAsociadoTable } from './components/BuscadorAsociadoTable';
import { AsociadoRecord } from './types';
import {
  computeAreaResponsableSummary,
  computeAreaContralorSocSummary,
  exportAreaResponsableToExcel,
  getQuarterFromRecord,
  roundKpiToOneDecimal,
} from './utils/excelParser';
import {
  exportAllTablerosToPdf,
  exportTable1ToPdf,
  exportTable2ToPdf,
  exportTable3ToPdf,
} from './utils/pdfExporter';
import {
  AsociadosAuthRequiredError,
  syncAsociadosFromGoogleSheets,
} from './utils/googleSheetsSync';
import {
  loadDriveConfig,
  saveDriveConfig,
  subscribeDriveAuthChange,
  ensureValidGoogleToken,
  isDriveTokenValid,
  invalidateExpiredGoogleToken,
} from '../../utils/driveSync';
import { requestGoogleAccessToken } from '../../utils/googleAuth';
import {
  loadCachedAsociados,
  saveCachedAsociados,
  subscribeLinkedSheetsCache,
} from '../../utils/linkedSheetsCache';
import {
  Table as TableIcon,
  FileSpreadsheet,
  RefreshCw,
  LogIn,
  AlertCircle,
  Loader2,
} from 'lucide-react';

export default function App() {
  const [records, setRecords] = useState<AsociadoRecord[]>([]);
  const [sheetName, setSheetName] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'all' | 'tabla1' | 'tabla2' | 'tabla3'>('all');
  const [isSyncing, setIsSyncing] = useState<boolean>(true);
  const [needsGoogleAuth, setNeedsGoogleAuth] = useState<boolean>(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSyncTime, setLastSyncTime] = useState<string | null>(null);
  const [driveAuth, setDriveAuth] = useState(() => {
    const cfg = loadDriveConfig();
    return {
      accessToken: isDriveTokenValid(cfg) ? cfg.accessToken : '',
      email: cfg.googleUser?.email || null,
    };
  });
  const recordsCountRef = useRef(0);
  recordsCountRef.current = records.length;
  const lastSyncedTokenRef = useRef<string>('');

  const performSync = useCallback(async (explicitToken?: string) => {
    setIsSyncing(true);
    setSyncError(null);

    try {
      let tokenToUse = explicitToken;
      if (tokenToUse === undefined) {
        const valid = await ensureValidGoogleToken({ allowInteractive: false });
        tokenToUse = valid?.accessToken || '';
      }

      if (tokenToUse) {
        setDriveAuth((prev) => ({ ...prev, accessToken: tokenToUse || '' }));
      }

      const runFetch = async (tok?: string) => {
        const result = await syncAsociadosFromGoogleSheets(tok || undefined);
        lastSyncedTokenRef.current = tok || '';
        setRecords(result.records);
        setSheetName(result.sheetName);
        setNeedsGoogleAuth(false);
        setLastSyncTime(
          new Date().toLocaleTimeString('es-MX', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          })
        );
        await saveCachedAsociados(result.records, result.sheetName);
      };

      try {
        await runFetch(tokenToUse);
      } catch (firstErr: any) {
        if (
          firstErr instanceof AsociadosAuthRequiredError &&
          firstErr.reason === 'token_expired'
        ) {
          // Intentar renovación silenciosa automática con la cuenta corporativa activa
          const refreshed = await ensureValidGoogleToken({
            allowInteractive: false,
            forceRefresh: true,
          });
          if (refreshed?.accessToken) {
            setDriveAuth({
              accessToken: refreshed.accessToken,
              email: refreshed.email,
            });
            await runFetch(refreshed.accessToken);
            return;
          }
          invalidateExpiredGoogleToken();
          setDriveAuth((prev) => ({ ...prev, accessToken: '' }));
        }
        throw firstErr;
      }
    } catch (err: any) {
      if (err instanceof AsociadosAuthRequiredError) {
        setNeedsGoogleAuth(err.reason !== 'permission_denied');
        setSyncError(err.message);
      } else {
        setSyncError(err?.message || 'Error al sincronizar desde Google Sheets.');
      }
    } finally {
      setIsSyncing(false);
    }
  }, []);

  // Al iniciar, hidrata desde caché pre-cargado si es reciente o sincroniza desde Google Sheets
  useEffect(() => {
    let cancelled = false;
    loadCachedAsociados().then((cached) => {
      if (cancelled) return;
      if (cached && cached.records.length > 0) {
        setRecords(cached.records);
        setSheetName(cached.sheetName);
        setNeedsGoogleAuth(false);
        setSyncError(null);
        setIsSyncing(false);
        setLastSyncTime(
          new Date(cached.syncedAt).toLocaleTimeString('es-MX', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          })
        );
        const ageMs = Date.now() - new Date(cached.syncedAt).getTime();
        if (ageMs < 60_000) {
          return;
        }
      }
      void performSync();
    });
    return () => {
      cancelled = true;
    };
  }, [performSync]);

  // Escuchar actualizaciones del caché cuando se sincroniza desde el Tablero Principal
  useEffect(() => {
    return subscribeLinkedSheetsCache('asociados', () => {
      void loadCachedAsociados().then((cached) => {
        if (cached && cached.records.length > 0) {
          setRecords(cached.records);
          setSheetName(cached.sheetName);
          setNeedsGoogleAuth(false);
          setSyncError(null);
          setIsSyncing(false);
          setLastSyncTime(
            new Date(cached.syncedAt).toLocaleTimeString('es-MX', {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            })
          );
        }
      });
    });
  }, []);

  // Escuchar cambios de sesión desde el Tablero Principal u otras secciones
  useEffect(() => {
    return subscribeDriveAuthChange((cfg) => {
      const validToken = isDriveTokenValid(cfg) ? cfg.accessToken.trim() : '';
      setDriveAuth({
        accessToken: validToken,
        email: cfg.googleUser?.email || null,
      });
      if (validToken && (recordsCountRef.current === 0 || validToken !== lastSyncedTokenRef.current)) {
        void performSync(validToken);
      }
    });
  }, [performSync]);

  const handleGoogleLoginAndSync = useCallback(async () => {
    setIsSyncing(true);
    setSyncError(null);
    try {
      const existingCfg = loadDriveConfig();
      const authRes = await requestGoogleAccessToken(
        existingCfg.googleClientId || undefined,
        existingCfg.googleUser?.email || undefined
      );
      if (authRes.accessToken) {
        saveDriveConfig({
          accessToken: authRes.accessToken,
          tokenExpiresAt: Date.now() + (authRes.expiresIn || 3599) * 1000,
          googleUser: authRes.userInfo || existingCfg.googleUser,
          authMethod: 'oauth',
        });
        setDriveAuth({
          accessToken: authRes.accessToken,
          email: (authRes.userInfo || existingCfg.googleUser)?.email || null,
        });
        await performSync(authRes.accessToken);
      } else {
        setIsSyncing(false);
      }
    } catch (err: any) {
      setIsSyncing(false);
      if (err?.message !== 'POPUP_CLOSED') {
        setSyncError(err?.message || 'No se pudo autenticar con Google.');
      }
    }
  }, [performSync]);

  // Unique count of individual associates
  const uniqueAsociadosCount = useMemo(() => {
    const set = new Set<string>();
    records.forEach((r) => {
      const id =
        r.noAsoc !== undefined && r.noAsoc !== null && String(r.noAsoc).trim() !== ''
          ? String(r.noAsoc).trim()
          : r.nombreAsociado
          ? String(r.nombreAsociado).trim()
          : String(r.id);
      if (id) set.add(id);
    });
    return set.size || records.length;
  }, [records]);

  const uniqueAreasCount = useMemo(() => {
    return new Set(records.map((r) => r.areaResponsable)).size;
  }, [records]);

  const uniqueContraloresCount = useMemo(() => {
    return new Set(records.map((r) => r.contralor || r.responsable)).size;
  }, [records]);

  // Table 1 base summaries for metrics cards and exports (prioritizing active quarter Q3)
  const table1Summaries = useMemo(() => {
    if (records.length === 0) return [];
    const hasQ3 = records.some((r) => (getQuarterFromRecord(r) || r.quarter) === 'Q3');
    const targetRecords = hasQ3
      ? records.filter((r) => (getQuarterFromRecord(r) || r.quarter) === 'Q3')
      : records;
    return computeAreaResponsableSummary(targetRecords);
  }, [records]);

  // Table 2 base summaries for export and metrics
  const table2Summaries = useMemo(() => {
    if (records.length === 0) return [];
    const hasQ3 = records.some((r) => (getQuarterFromRecord(r) || r.quarter) === 'Q3');
    const targetRecords = hasQ3
      ? records.filter((r) => (getQuarterFromRecord(r) || r.quarter) === 'Q3')
      : records;
    const list = computeAreaContralorSocSummary(targetRecords, 'areaSociedad');
    return [...list].sort((a, b) => b.partidasDeudores - a.partidasDeudores);
  }, [records]);

  const globalQ3Kpi = useMemo(() => {
    if (records.length === 0) return 0;
    const hasQ3 = records.some((r) => (getQuarterFromRecord(r) || r.quarter) === 'Q3');
    const targetRecords = hasQ3
      ? records.filter((r) => (getQuarterFromRecord(r) || r.quarter) === 'Q3')
      : records;
    let sum = 0;
    let count = 0;
    targetRecords.forEach((r) => {
      if (r.hasPromedioFinal !== false && typeof r.promedioFinal === 'number' && !isNaN(r.promedioFinal) && r.promedioFinal >= 0) {
        sum += r.promedioFinal;
        count++;
      }
    });
    return count > 0 ? roundKpiToOneDecimal(sum / count) : 0;
  }, [records]);

  const handleExportTable = () => {
    exportAreaResponsableToExcel(
      table1Summaries,
      `EVALUACION_ASOCIADOS_DEUDORES_Y_ACREEDORES_${new Date().toISOString().split('T')[0]}.xlsx`
    );
  };

  const handleExportAllPdf = () => {
    const hasQ3 = records.some((r) => (getQuarterFromRecord(r) || r.quarter) === 'Q3');
    const targetRecords = hasQ3
      ? records.filter((r) => (getQuarterFromRecord(r) || r.quarter) === 'Q3')
      : records;
    exportAllTablerosToPdf({
      records: targetRecords,
      table1Summaries,
      table2Summaries,
      globalQ3: globalQ3Kpi,
      globalKpi: globalQ3Kpi,
      fileName: `REPORTE_INTEGRAL_TABLEROS_LIVERPOOL_Q3_${new Date().toISOString().split('T')[0]}.pdf`,
    });
  };

  const handleExportTable1Pdf = () => {
    exportTable1ToPdf(table1Summaries, 'ambos', {
      fileName: `ASOCIADOS_AREA_RESPONSABLE_Q3_${new Date().toISOString().split('T')[0]}.pdf`,
      title: 'Asociados (Deudores y Acreedores) - Área Responsable, Contralor y Trimestre Q3',
      quarter: 'Q3',
      globalQ3: globalQ3Kpi,
      globalKpi: globalQ3Kpi,
    });
  };

  const handleExportTable2Pdf = () => {
    exportTable2ToPdf(table2Summaries, 'areaSociedad', {
      fileName: `ASOCIADOS_SOCIEDAD_Q3_${new Date().toISOString().split('T')[0]}.pdf`,
      title: 'Asociados (Deudores y Acreedores) - Área Responsable, Sociedad, Partidas e Importes Totales (Q3)',
      quarter: 'Q3',
      globalKpi: globalQ3Kpi,
    });
  };

  const handleExportTable3Pdf = () => {
    exportTable3ToPdf(records, {
      fileName: `TABLERO_3_DETALLE_PARTIDAS_${new Date().toISOString().split('T')[0]}.pdf`,
    });
  };

  return (
    <div className="min-h-[700px] bg-[#FDF8F9] text-slate-800 font-sans flex flex-col rounded-2xl border border-pink-200/80 shadow-sm overflow-hidden">
      {/* Top Header */}
      <Header
        totalAsociados={uniqueAsociadosCount}
        fileName={sheetName ? `Google Sheets: ${sheetName}` : 'Google Sheets Asociados'}
        areasCount={uniqueAreasCount}
        contraloresCount={uniqueContraloresCount}
        isSyncing={isSyncing}
        hasGoogleAuth={Boolean(driveAuth.accessToken)}
        googleUserEmail={driveAuth.email}
        lastSyncTime={lastSyncTime}
        onSyncSheets={() => {
          if (!driveAuth.accessToken) {
            void handleGoogleLoginAndSync();
          } else {
            void performSync();
          }
        }}
        onGoogleLogin={() => void handleGoogleLoginAndSync()}
        onExportTable={handleExportTable}
        onExportAllPdf={handleExportAllPdf}
        onExportTable1Pdf={handleExportTable1Pdf}
        onExportTable2Pdf={handleExportTable2Pdf}
        onExportTable3Pdf={handleExportTable3Pdf}
      />

      {/* Main Content Area */}
      <main className="flex-1 w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {/* Error / Auth Banner if records already exist */}
        {syncError && records.length > 0 && (
          <div className="bg-rose-50 border border-rose-200 text-rose-800 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs font-semibold">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{syncError}</span>
            </div>
            {needsGoogleAuth && (
              <button
                type="button"
                onClick={() => void handleGoogleLoginAndSync()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#8A185B] text-white font-bold hover:bg-[#73124b] transition-colors cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Reconectar Google</span>
              </button>
            )}
          </div>
        )}

        {/* Loading initial view (no sample data) */}
        {isSyncing && records.length === 0 && (
          <div className="bg-white rounded-2xl border border-[#FBCFE8] p-12 flex flex-col items-center justify-center text-center gap-3 shadow-2xs">
            <Loader2 className="w-9 h-9 text-[#8A185B] animate-spin" />
            <h2 className="text-base font-black text-[#8A185B]">
              Cargando información en vivo desde Google Sheets...
            </h2>
            <p className="text-xs text-slate-500 max-w-md">
              Conectando con la hoja de Google Sheets de Asociados...
            </p>
          </div>
        )}

        {/* Empty / Auth Required State (no sample data fallback) */}
        {!isSyncing && records.length === 0 && (
          <div className="bg-white rounded-2xl border-2 border-[#FBCFE8] p-8 sm:p-10 flex flex-col items-center justify-center text-center gap-4 shadow-sm max-w-2xl mx-auto my-6">
            <div className="w-14 h-14 rounded-2xl bg-[#8A185B]/10 flex items-center justify-center text-[#8A185B]">
              <FileSpreadsheet className="w-7 h-7" />
            </div>

            <div className="space-y-1.5">
              <h2 className="text-lg font-black text-[#8A185B]">
                {needsGoogleAuth
                  ? 'Conecta tu cuenta de Google para cargar Asociados'
                  : 'No se pudo cargar la hoja de Google Sheets'}
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 max-w-lg">
                {syncError ||
                  'Conecta tu cuenta corporativa para cargar los datos desde Google Sheets.'}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              {(!driveAuth.accessToken || needsGoogleAuth) && (
                <button
                  type="button"
                  onClick={() => void handleGoogleLoginAndSync()}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs sm:text-sm font-black bg-[#8A185B] hover:bg-[#73124b] text-white shadow-sm transition-colors cursor-pointer"
                >
                  <LogIn className="w-4 h-4" />
                  <span>Iniciar sesión con Google y Cargar</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => void performSync()}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 transition-colors cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Reintentar</span>
              </button>
            </div>
          </div>
        )}

        {/* Live Data Dashboard (only rendered once Google Sheets records are loaded) */}
        {records.length > 0 && (
          <>
            {/* Table View Switcher Bar */}
            <div className="bg-white rounded-2xl p-3 sm:p-4 border border-[#FBCFE8] shadow-2xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-xl bg-[#8A185B]/10 flex items-center justify-center text-[#8A185B] shadow-2xs shrink-0">
                  <TableIcon className="w-5 h-5 text-[#8A185B]" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-black text-[#8A185B] uppercase tracking-wide">
                    Tableros de Evaluación y Consulta
                  </h2>
                  <p className="text-[11px] text-slate-500 font-medium">
                    Pestaña: <strong className="text-slate-700">{sheetName || 'Google Sheets'}</strong> •{' '}
                    {records.length.toLocaleString('es-MX')} filas •{' '}
                    {uniqueAsociadosCount.toLocaleString('es-MX')} asociados únicos
                  </p>
                </div>
              </div>

              {/* Table View Switcher Tabs */}
              <div className="flex items-center gap-1.5 bg-slate-100/90 p-1.5 rounded-xl border border-[#FBCFE8] overflow-x-auto">
                <button
                  onClick={() => setActiveTab('all')}
                  className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-black transition-all cursor-pointer whitespace-nowrap ${
                    activeTab === 'all'
                      ? 'bg-[#8A185B] text-white shadow-xs border-b-[3px] border-[#E86C1D]'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'
                  }`}
                >
                  Todos los Tableros (3)
                </button>
                <button
                  onClick={() => setActiveTab('tabla1')}
                  className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-black transition-all cursor-pointer whitespace-nowrap ${
                    activeTab === 'tabla1'
                      ? 'bg-[#8A185B] text-white shadow-xs border-b-[3px] border-[#E86C1D]'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'
                  }`}
                >
                  Tablero 1 • ÁREA RESPONSABLE
                </button>
                <button
                  onClick={() => setActiveTab('tabla2')}
                  className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-black transition-all cursor-pointer whitespace-nowrap ${
                    activeTab === 'tabla2'
                      ? 'bg-[#8A185B] text-white shadow-xs border-b-[3px] border-[#E86C1D]'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'
                  }`}
                >
                  Tablero 2 • SOCIEDAD
                </button>
                <button
                  onClick={() => setActiveTab('tabla3')}
                  className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-black transition-all cursor-pointer whitespace-nowrap ${
                    activeTab === 'tabla3'
                      ? 'bg-[#8A185B] text-white shadow-xs border-b-[3px] border-[#E86C1D]'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-200/50'
                  }`}
                >
                  DETALLE DE PARTIDAS
                </button>
              </div>
            </div>

            {/* Top KPI Metrics Cards */}
            <AsociadosMetricsCards records={records} summaries={table1Summaries} />

            {/* Section: Tablero 1 */}
            {(activeTab === 'all' || activeTab === 'tabla1') && (
              <section id="seccion-asociados-tabla-1" className="space-y-3">
                <AreaResponsableTable records={records} totalRawRecords={records.length} />
              </section>
            )}

            {/* Section: Tablero 2 */}
            {(activeTab === 'all' || activeTab === 'tabla2') && (
              <section id="seccion-asociados-tabla-2" className="space-y-3">
                <AreaContralorSocTable records={records} />
              </section>
            )}

            {/* Section: Tablero 3 */}
            {(activeTab === 'all' || activeTab === 'tabla3') && (
              <section id="seccion-asociados-tabla-3" className="space-y-3">
                <BuscadorAsociadoTable records={records} />
              </section>
            )}

            {/* Gráfica Interactiva de KPI por Área Responsable y Trimestre */}
            <section id="seccion-grafica-kpi" className="space-y-3 pt-3">
              <AsociadosKpiChart records={records} summaries={table1Summaries} />
            </section>
          </>
        )}
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 py-4 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <p>
            <strong className="text-[#8A185B] font-serif">Liverpool Asociados (Deudores y Acreedores)</strong> • Sincronizado con Google Sheets
          </p>
          <div className="flex items-center gap-3 font-semibold">
            {records.length > 0 ? (
              <span className="font-bold text-[#8A185B]">
                {uniqueAsociadosCount.toLocaleString('es-MX')} asociados únicos (
                {records.length.toLocaleString('es-MX')} registros procesados)
              </span>
            ) : (
              <span className="text-slate-400">Sin datos cargados</span>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
