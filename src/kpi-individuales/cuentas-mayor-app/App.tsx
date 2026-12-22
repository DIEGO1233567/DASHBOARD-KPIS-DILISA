import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { Header } from './components/Header';
import { ResumenAntiguedadTable } from './components/ResumenAntiguedadTable';
import { SociedadMayor90Table } from './components/SociedadMayor90Table';
import { DetalleCuentasMayorTable } from './components/DetalleCuentasMayorTable';
import { ColumnMappingModal } from './components/ColumnMappingModal';
import {
  exportAllTablerosToExcel,
  aggregateCuentasMayorData,
  SheetMetadata,
  OFFICIAL_PRESET_CONFIG,
  getSavedPresetConfig,
} from './utils/excelParser';
import { exportAllTablerosToPDF } from './utils/pdfExport';
import {
  CuentasMayorAuthRequiredError,
  syncCuentasMayorFromGoogleSheets,
} from './utils/googleSheetsSync';
import {
  RawCuentasMayorRecord,
  ColumnMappingConfig,
  ResumenAntiguedadRow,
  Tablero1ContralorRow,
  SociedadMayor90Row,
  DetalleCuentaMayorRow,
} from './types';
import {
  Layers,
  LayoutGrid,
  SlidersHorizontal,
  BookmarkCheck,
  AlertCircle,
  FileSpreadsheet,
  Loader2,
  LogIn,
  RefreshCw,
  X,
} from 'lucide-react';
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
  loadCachedCuentasMayor,
  saveCachedCuentasMayor,
  subscribeLinkedSheetsCache,
} from '../../utils/linkedSheetsCache';

const EMPTY_RESUMEN_TOTAL: ResumenAntiguedadRow = {
  sociedad: 'Grand Total',
  menor90Partidas: 0,
  menor90Importe: 0,
  menor120Partidas: 0,
  menor120Importe: 0,
  menor180Partidas: 0,
  menor180Importe: 0,
  mayor180Partidas: 0,
  mayor180Importe: 0,
  totalPartidas: 0,
  totalImporte: 0,
};

const EMPTY_TABLERO1_TOTAL = {
  label: 'Grand Total',
  noSociedades: 0,
  noCuentas: 0,
  kpi2Q: 0,
};

const EMPTY_SOCIEDAD_MAYOR_TOTAL = {
  sociedad: 'Grand Total',
  contralor: 'Consolidado General',
  kpi: 0,
  noCuentas: 0,
  totalPartidas: 0,
  totalImporte: 0,
  menor90Partidas: 0,
  menor90Importe: 0,
  mayor90Partidas: 0,
  mayor90Importe: 0,
};

const EMPTY_DETALLE_TOTAL = {
  noPartidas: 0,
  importeTotal: 0,
};

function buildSheetMetadataFallback(
  records: RawCuentasMayorRecord[],
  sheetName: string,
  mapping: ColumnMappingConfig
): Record<string, SheetMetadata> {
  const rowsAsJson = records.map((r) => ({
    'AÑO': r.ano || '2024',
    'PERIODO': r.periodo || '',
    'Sociedad': r.sociedad,
    'Área Responsable': r.areaResponsable,
    'Contralor': r.contralor,
    'Calificación': r.calificacion,
    'Cuenta de Mayor': r.cuentaMayor,
    'Antigüedad': r.antiguedad,
    'Partidas': r.partidas,
    'Suma Total': r.sumaTotal,
  }));

  return {
    [sheetName]: {
      columns: [
        'AÑO',
        'PERIODO',
        'Sociedad',
        'Área Responsable',
        'Contralor',
        'Calificación',
        'Cuenta de Mayor',
        'Antigüedad',
        'Partidas',
        'Suma Total',
      ],
      totalRows: records.length,
      sampleRows: rowsAsJson.slice(0, 5),
      defaultMapping: mapping,
      rawJson: rowsAsJson,
    },
  };
}

export default function App() {
  const [activeTab, setActiveTab] = useState<'all' | 'tab1' | 'tab2' | 'tab3' | 'tab4'>('all');
  const [isMappingModalOpen, setIsMappingModalOpen] = useState(false);

  // Google Sheets sync & auth state
  const [sheetName, setSheetName] = useState<string>('');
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

  // Sheet & Mapping state (sourced exclusively from Google Sheets)
  const [sheetsData, setSheetsData] = useState<Record<string, SheetMetadata>>({});
  const [sheetNames, setSheetNames] = useState<string[]>([]);
  const [activeSheetName, setActiveSheetName] = useState<string>(() => getSavedPresetConfig().sheetName || 'BASE');
  const [activeMapping, setActiveMapping] = useState<ColumnMappingConfig>(() => getSavedPresetConfig());
  const [syncToast, setSyncToast] = useState<{ message: string; sheet: string; records: number; isError?: boolean } | null>(null);

  // Raw records list from Google Sheets
  const [rawRecords, setRawRecords] = useState<RawCuentasMayorRecord[]>([]);
  const recordsCountRef = useRef(0);
  recordsCountRef.current = rawRecords.length;
  const lastSyncedTokenRef = useRef<string>('');

  // Aggregated state for tables
  const [resumenData, setResumenData] = useState<ResumenAntiguedadRow[]>([]);
  const [resumenTotal, setResumenTotal] = useState<ResumenAntiguedadRow>(EMPTY_RESUMEN_TOTAL);

  const [tablero1Data, setTablero1Data] = useState<Tablero1ContralorRow[]>([]);
  const [tablero1Total, setTablero1Total] = useState(EMPTY_TABLERO1_TOTAL);

  const [sociedadMayorData, setSociedadMayorData] = useState<SociedadMayor90Row[]>([]);
  const [sociedadMayorTotal, setSociedadMayorTotal] = useState(EMPTY_SOCIEDAD_MAYOR_TOTAL);

  const [detalleCuentasData, setDetalleCuentasData] = useState<DetalleCuentaMayorRow[]>([]);
  const [detalleCuentasTotal, setDetalleCuentasTotal] = useState(EMPTY_DETALLE_TOTAL);

  const applyAggregatedState = useCallback(
    (
      newRawRecords: RawCuentasMayorRecord[],
      resolvedSheetName: string,
      newMapping: ColumnMappingConfig,
      newSheetsData?: Record<string, SheetMetadata>,
      newSheetNames?: string[],
      syncedAtIso?: string
    ) => {
      const aggregated = aggregateCuentasMayorData(newRawRecords);
      setRawRecords(newRawRecords);
      setSheetName(resolvedSheetName);
      setActiveSheetName(resolvedSheetName);
      setActiveMapping(newMapping);
      setSheetsData(
        newSheetsData && Object.keys(newSheetsData).length > 0
          ? newSheetsData
          : buildSheetMetadataFallback(newRawRecords, resolvedSheetName, newMapping)
      );
      setSheetNames(
        newSheetNames && newSheetNames.length > 0 ? newSheetNames : [resolvedSheetName]
      );

      setResumenData(aggregated.resumenData);
      setResumenTotal(aggregated.resumenTotal);
      setTablero1Data(aggregated.tablero1Data);
      setTablero1Total(aggregated.tablero1Total);
      setSociedadMayorData(aggregated.sociedadMayorData);
      setSociedadMayorTotal(aggregated.sociedadMayorTotal);
      setDetalleCuentasData(aggregated.detalleCuentasData);
      setDetalleCuentasTotal(aggregated.detalleCuentasTotal);

      setNeedsGoogleAuth(false);
      setSyncError(null);
      setLastSyncTime(
        new Date(syncedAtIso || Date.now()).toLocaleTimeString('es-MX', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      );
    },
    []
  );

  const performSync = useCallback(
    async (explicitToken?: string) => {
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
          const res = await syncCuentasMayorFromGoogleSheets(tok || undefined);
          lastSyncedTokenRef.current = tok || '';
          const nowIso = new Date().toISOString();
          applyAggregatedState(
            res.rawRecords,
            res.sheetName,
            res.activeMapping,
            res.sheetsData,
            res.sheetNames,
            nowIso
          );
          await saveCachedCuentasMayor(res.rawRecords, res.sheetName, {
            activeMapping: res.activeMapping,
            sheetsData: res.sheetsData,
            sheetNames: res.sheetNames,
          });
        };

        try {
          await runFetch(tokenToUse);
        } catch (firstErr: any) {
          if (
            firstErr instanceof CuentasMayorAuthRequiredError &&
            firstErr.reason === 'token_expired'
          ) {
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
        if (err instanceof CuentasMayorAuthRequiredError) {
          setNeedsGoogleAuth(err.reason !== 'permission_denied');
          setSyncError(err.message);
        } else {
          setSyncError(err?.message || 'Error al sincronizar desde Google Sheets.');
        }
      } finally {
        setIsSyncing(false);
      }
    },
    [applyAggregatedState]
  );

  // Hydrate from pre-loaded cache if recent or sync live from Google Sheets
  useEffect(() => {
    let cancelled = false;
    loadCachedCuentasMayor().then((cached) => {
      if (cancelled) return;
      if (cached && cached.records.length > 0) {
        const resolvedSheet = cached.sheetName || 'BASE';
        const resolvedMapping = cached.activeMapping || {
          ...OFFICIAL_PRESET_CONFIG,
          sheetName: resolvedSheet,
        };
        applyAggregatedState(
          cached.records,
          resolvedSheet,
          resolvedMapping,
          cached.sheetsData,
          cached.sheetNames,
          cached.syncedAt
        );
        setIsSyncing(false);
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
  }, [applyAggregatedState, performSync]);

  // Listen to cache updates when synced from the main dashboard
  useEffect(() => {
    return subscribeLinkedSheetsCache('cuentas-mayor', () => {
      void loadCachedCuentasMayor().then((cached) => {
        if (cached && cached.records.length > 0) {
          const resolvedSheet = cached.sheetName || 'BASE';
          const resolvedMapping = cached.activeMapping || {
            ...OFFICIAL_PRESET_CONFIG,
            sheetName: resolvedSheet,
          };
          applyAggregatedState(
            cached.records,
            resolvedSheet,
            resolvedMapping,
            cached.sheetsData,
            cached.sheetNames,
            cached.syncedAt
          );
          setIsSyncing(false);
        }
      });
    });
  }, [applyAggregatedState]);

  // Listen to Google session changes across tabs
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

  // Unique count of sociedades in dataset
  const uniqueSociedadesCount = useMemo(() => {
    return new Set(rawRecords.map((r) => r.sociedad)).size;
  }, [rawRecords]);

  // Unique count of áreas in dataset
  const uniqueAreasCount = useMemo(() => {
    const areas = new Set(rawRecords.map((r) => r.areaResponsable).filter(Boolean));
    return areas.size;
  }, [rawRecords]);

  // Unique count of contralores in dataset
  const uniqueContraloresCount = useMemo(() => {
    const contralores = new Set<string>();
    rawRecords.forEach((r) => {
      if (r.contralor && r.contralor !== 'Sin Asignar' && r.contralor.trim()) {
        r.contralor.split(',').forEach((c) => {
          const t = c.trim();
          if (t) contralores.add(t);
        });
      }
    });
    return contralores.size;
  }, [rawRecords]);

  const handleExportAll = () => {
    exportAllTablerosToExcel(
      resumenData,
      resumenTotal,
      tablero1Data,
      tablero1Total,
      sociedadMayorData,
      sociedadMayorTotal,
      detalleCuentasData,
      detalleCuentasTotal,
      rawRecords,
      `LIVERPOOL_KPIS_CUENTAS_DE_MAYOR_${new Date().toISOString().slice(0, 10)}.xlsx`,
      true
    );
  };

  const handleExportAllPDF = () => {
    exportAllTablerosToPDF({
      resumenData,
      resumenTotal,
      sociedadMayorData,
      sociedadMayorTotal,
      detalleCuentasData,
      detalleCuentasTotal,
      inThousands: true,
    });
  };

  const handleApplyCustomMapping = (
    newRecords: RawCuentasMayorRecord[],
    newMapping: ColumnMappingConfig,
    chosenSheetName: string
  ) => {
    applyAggregatedState(
      newRecords,
      chosenSheetName,
      newMapping,
      sheetsData,
      sheetNames,
      new Date().toISOString()
    );
    void saveCachedCuentasMayor(newRecords, chosenSheetName, {
      activeMapping: newMapping,
      sheetsData,
      sheetNames,
    });

    setSyncToast({
      message: `Columnas reconfiguradas en hoja "${chosenSheetName}".`,
      sheet: chosenSheetName,
      records: newRecords.length,
      isError: false,
    });
  };

  return (
    <div className="min-h-[700px] bg-[#FBF9FA] text-slate-800 flex flex-col font-sans relative rounded-2xl border border-pink-200/80 shadow-sm overflow-hidden">
      {/* Official Liverpool Corporate Plum Header */}
      <Header
        onOpenMapping={() => setIsMappingModalOpen(true)}
        onExportAll={handleExportAll}
        onExportAllPDF={handleExportAllPDF}
        recordCount={rawRecords.length}
        sheetName={sheetName}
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
      />

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
        {/* Error / Auth Banner if cached records already exist */}
        {syncError && rawRecords.length > 0 && (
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

        {/* Toast Notification on Column Mapping */}
        {syncToast && (
          <div
            className={`${
              syncToast.isError
                ? 'bg-rose-50 border-rose-300 text-rose-950'
                : 'bg-emerald-50 border-emerald-300 text-emerald-950'
            } border-2 rounded-xl p-3.5 flex items-center justify-between shadow-xs animate-in fade-in slide-in-from-top-2 duration-200`}
          >
            <div className="flex items-center gap-2.5">
              <div
                className={`w-8 h-8 rounded-full ${
                  syncToast.isError ? 'bg-rose-600' : 'bg-emerald-600'
                } text-white flex items-center justify-center font-bold text-sm shrink-0`}
              >
                {syncToast.isError ? '!' : '✓'}
              </div>
              <div>
                <h4 className="text-xs font-black uppercase tracking-wide">
                  {syncToast.message}
                </h4>
                {syncToast.sheet ? (
                  <p className={`text-[11px] ${syncToast.isError ? 'text-rose-800' : 'text-emerald-800'}`}>
                    Se procesó la pestaña <strong>&quot;{syncToast.sheet}&quot;</strong> con{' '}
                    {syncToast.records.toLocaleString('es-MX')} registros contables.
                  </p>
                ) : null}
              </div>
            </div>
            <button
              onClick={() => setSyncToast(null)}
              className={`p-1 cursor-pointer transition-colors ${
                syncToast.isError ? 'text-rose-700 hover:text-rose-950' : 'text-emerald-700 hover:text-emerald-950'
              }`}
              title="Cerrar notificación"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Loading initial view */}
        {isSyncing && rawRecords.length === 0 && (
          <div className="bg-white rounded-2xl border border-pink-200/80 p-12 flex flex-col items-center justify-center text-center gap-3 shadow-2xs">
            <Loader2 className="w-9 h-9 text-[#8A185B] animate-spin" />
            <h2 className="text-base font-black text-[#8A185B]">
              Cargando información en vivo desde Google Sheets...
            </h2>
            <p className="text-xs text-slate-500 max-w-md">
              Conectando con la hoja de Google Sheets de Cuentas de Mayor...
            </p>
          </div>
        )}

        {/* Empty / Auth Required State */}
        {!isSyncing && rawRecords.length === 0 && (
          <div className="bg-white rounded-2xl border-2 border-pink-200/80 p-8 sm:p-10 flex flex-col items-center justify-center text-center gap-4 shadow-sm max-w-2xl mx-auto my-6">
            <div className="w-14 h-14 rounded-2xl bg-[#8A185B]/10 flex items-center justify-center text-[#8A185B]">
              <FileSpreadsheet className="w-7 h-7" />
            </div>

            <div className="space-y-1.5">
              <h2 className="text-lg font-black text-[#8A185B]">
                {needsGoogleAuth
                  ? 'Conecta tu cuenta de Google para cargar Cuentas de Mayor'
                  : 'No se pudo cargar la hoja de Google Sheets'}
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 max-w-lg">
                {syncError || 'Conecta tu cuenta corporativa para cargar los datos desde Google Sheets.'}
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
        {rawRecords.length > 0 && (
          <>
            {/* Table Views Navigation Card */}
            <div className="bg-white rounded-2xl border border-pink-200/80 shadow-xs p-5 flex flex-col xl:flex-row xl:items-center justify-between gap-5">
              <div className="flex items-center gap-3.5">
                <div className="w-12 h-12 rounded-2xl bg-pink-50 border border-pink-100 text-[#8A185B] flex items-center justify-center shrink-0">
                  <LayoutGrid className="w-6 h-6 stroke-[2.2]" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-black text-[#8A185B] uppercase tracking-wide">
                    VISTAS DE TABLAS DE EVALUACIÓN
                  </h2>
                </div>
              </div>

              <div className="flex flex-col gap-1.5 self-stretch xl:self-auto">
                <div className="flex items-center gap-1.5 bg-slate-100/80 p-1.5 rounded-2xl border border-pink-100 overflow-x-auto">
                  <button
                    onClick={() => setActiveTab('all')}
                    className={`px-4 py-2 rounded-xl text-sm font-bold transition-all cursor-pointer whitespace-nowrap ${
                      activeTab === 'all'
                        ? 'bg-white text-[#8A185B] shadow-xs border-b-2 border-b-[#E86C1D] border-x border-t border-pink-200 font-black'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Todas las Tablas (3)
                  </button>
                  <button
                    onClick={() => setActiveTab('tab3')}
                    className={`px-4 py-2 rounded-xl text-sm font-bold transition-all cursor-pointer whitespace-nowrap ${
                      activeTab === 'tab3'
                        ? 'bg-white text-[#8A185B] shadow-xs border-b-2 border-b-[#E86C1D] border-x border-t border-pink-200 font-black'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Tabla 1 • Resumen por Sociedad, Contralor y Antiguedad
                  </button>
                  <button
                    onClick={() => setActiveTab('tab1')}
                    className={`px-4 py-2 rounded-xl text-sm font-bold transition-all cursor-pointer whitespace-nowrap ${
                      activeTab === 'tab1'
                        ? 'bg-white text-[#8A185B] shadow-xs border-b-2 border-b-[#E86C1D] border-x border-t border-pink-200 font-black'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Tabla 2 • Resumen Sociedad y Antigüedad
                  </button>
                  <button
                    onClick={() => setActiveTab('tab4')}
                    className={`px-4 py-2 rounded-xl text-sm font-bold transition-all cursor-pointer whitespace-nowrap ${
                      activeTab === 'tab4'
                        ? 'bg-white text-[#8A185B] shadow-xs border-b-2 border-b-[#E86C1D] border-x border-t border-pink-200 font-black'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Tabla 3 • Cuentas Mayor
                  </button>
                </div>
                <div className="w-full bg-slate-200/70 h-1.5 rounded-full overflow-hidden">
                  <div
                    className="bg-[#8A185B] h-full rounded-full transition-all duration-300"
                    style={{
                      width: activeTab === 'all' ? '100%' : activeTab === 'tab3' ? '33%' : activeTab === 'tab1' ? '66%' : '100%',
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Large KPI Executive Metric Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
              {/* Card 1: KPI PROMEDIO GLOBAL */}
              <div className="bg-white rounded-2xl overflow-hidden border border-pink-200/90 shadow-xs hover:shadow-sm transition-all flex flex-col justify-between">
                <div className="bg-[#8A185B] text-white px-5 py-3 flex items-center justify-between border-b border-[#7D1A56]">
                  <span className="text-xs sm:text-sm font-bold uppercase tracking-wider text-white">
                    KPI PROMEDIO GLOBAL
                  </span>
                  <div className="w-8 h-8 rounded-xl bg-white/15 text-white flex items-center justify-center shrink-0 border border-white/20">
                    <BookmarkCheck className="w-4 h-4 stroke-[2.2]" />
                  </div>
                </div>
                <div className="p-5 flex items-center">
                  <span className="text-4xl sm:text-5xl font-black text-slate-900 tracking-tight tabular-nums font-sans">
                    {tablero1Total.kpi2Q > 0
                      ? tablero1Total.kpi2Q > 10
                        ? (tablero1Total.kpi2Q / 10).toFixed(1)
                        : tablero1Total.kpi2Q.toFixed(1)
                      : '0.0'}
                  </span>
                </div>
              </div>

              {/* Card 2: ÁREAS Y SOCIEDADES */}
              <div className="bg-white rounded-2xl overflow-hidden border border-pink-200/90 shadow-xs hover:shadow-sm transition-all flex flex-col justify-between">
                <div className="bg-[#8A185B] text-white px-5 py-3 flex items-center justify-between border-b border-[#7D1A56]">
                  <span className="text-xs sm:text-sm font-bold uppercase tracking-wider text-white">
                    ÁREAS Y SOCIEDADES
                  </span>
                  <div className="w-8 h-8 rounded-xl bg-white/15 text-white flex items-center justify-center shrink-0 border border-white/20">
                    <Layers className="w-4 h-4 stroke-[2.2]" />
                  </div>
                </div>
                <div className="p-5 flex items-baseline gap-1 text-slate-900">
                  <span className="text-4xl sm:text-5xl font-black tabular-nums font-sans">
                    {uniqueAreasCount}
                  </span>
                  <span className="text-sm font-semibold text-slate-500 mr-2">
                    áreas
                  </span>
                  <span className="text-slate-300 font-bold">•</span>
                  <span className="text-4xl sm:text-5xl font-black tabular-nums ml-1 font-sans">
                    {uniqueSociedadesCount}
                  </span>
                  <span className="text-sm font-semibold text-slate-500 ml-1">
                    soc.
                  </span>
                </div>
              </div>

              {/* Card 3: CONTRALORES ASIGNADOS */}
              <div className="bg-white rounded-2xl overflow-hidden border border-pink-200/90 shadow-xs hover:shadow-sm transition-all flex flex-col justify-between">
                <div className="bg-[#8A185B] text-white px-5 py-3 flex items-center justify-between border-b border-[#7D1A56]">
                  <span className="text-xs sm:text-sm font-bold uppercase tracking-wider text-white">
                    CONTRALORES ASIGNADOS
                  </span>
                  <div className="w-8 h-8 rounded-xl bg-white/15 text-white flex items-center justify-center shrink-0 border border-white/20">
                    <SlidersHorizontal className="w-4 h-4 stroke-[2.2]" />
                  </div>
                </div>
                <div className="p-5 flex items-baseline">
                  <span className="text-4xl sm:text-5xl font-black text-slate-900 tracking-tight tabular-nums font-sans">
                    {uniqueContraloresCount}
                  </span>
                  <span className="text-base font-semibold text-slate-500 ml-2.5">
                    contralores
                  </span>
                </div>
              </div>
            </div>

            {/* Tablero 1: Resumen por Sociedad, Contralor y Antiguedad */}
            {(activeTab === 'all' || activeTab === 'tab3') && (
              <section id="tablero-sociedades-90">
                <SociedadMayor90Table
                  data={sociedadMayorData}
                  totalRow={sociedadMayorTotal}
                  rawRecords={rawRecords}
                  mapping={activeMapping}
                  onOpenMapping={() => setIsMappingModalOpen(true)}
                  inThousands={true}
                  highlightNegatives={true}
                />
              </section>
            )}

            {/* Tablero 2: Resumen Sociedad y Antigüedad */}
            {(activeTab === 'all' || activeTab === 'tab1') && (
              <section id="tablero-antiguedad">
                <ResumenAntiguedadTable
                  data={resumenData}
                  totalRow={resumenTotal}
                  rawRecords={rawRecords}
                  mapping={activeMapping}
                  onOpenMapping={() => setIsMappingModalOpen(true)}
                  inThousands={true}
                  highlightNegatives={true}
                />
              </section>
            )}

            {/* Tablero 3: Detalle por Sociedad / Área / Cuenta de Mayor */}
            {(activeTab === 'all' || activeTab === 'tab4') && (
              <section id="tablero-detalle-cuentas">
                <DetalleCuentasMayorTable
                  data={detalleCuentasData}
                  total={detalleCuentasTotal}
                  rawRecords={rawRecords}
                  mapping={activeMapping}
                  onOpenMapping={() => setIsMappingModalOpen(true)}
                  inThousands={true}
                  highlightNegatives={true}
                />
              </section>
            )}
          </>
        )}
      </main>

      {/* Dedicated Column & Sheet Mapping Modal */}
      <ColumnMappingModal
        isOpen={isMappingModalOpen}
        onClose={() => setIsMappingModalOpen(false)}
        sheetsData={sheetsData}
        sheetNames={sheetNames}
        initialSheetName={activeSheetName}
        initialMapping={activeMapping}
        onApplyMapping={handleApplyCustomMapping}
      />

      {/* Footer in Liverpool Corporate Plum */}
      <footer className="bg-[#4A082C] text-pink-200 text-xs py-4 border-t border-pink-900/50 mt-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-2 text-center sm:text-left">
          <p>© 2026 Distribuidora Liverpool, S.A. de C.V. - Dirección de Contraloría y Finanzas Corporativas</p>
          <p className="text-[11px] text-pink-300">Sistema Oficial de Tableros KPI Cuentas de Mayor</p>
        </div>
      </footer>
    </div>
  );
}
