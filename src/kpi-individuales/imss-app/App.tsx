import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { Header } from './components/Header';
import { MacroKpiCards } from './components/MacroKpiCards';
import { Tablero1Responsables } from './components/Tablero1Responsables';
import { Tablero2Sociedades } from './components/Tablero2Sociedades';
import { SocDetailModal } from './components/SocDetailModal';
import { PdfDownloadModal } from './components/PdfDownloadModal';
import { AlertCircle, FileSpreadsheet, Loader2, LogIn, RefreshCw } from 'lucide-react';
import {
  SocRecord,
  PERIOD_OPTIONS,
  YEAR_OPTIONS,
  PeriodOption,
  getTotalsForRecords,
  computeResponsableSummaries,
} from './data/imssData';
import {
  ImssAuthRequiredError,
  syncImssFromGoogleSheets,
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
  loadCachedImss,
  saveCachedImss,
  subscribeLinkedSheetsCache,
} from '../../utils/linkedSheetsCache';

export default function App() {
  const [records, setRecords] = useState<SocRecord[]>([]);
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
  const recordsCountRef = useRef(0);
  recordsCountRef.current = records.length;
  const lastSyncedTokenRef = useRef<string>('');

  // Independent multi-select year & period filters per tablero ([] means "Todos")
  const [selectedYearsT1, setSelectedYearsT1] = useState<string[]>(['2026']);
  const [selectedYearsT2, setSelectedYearsT2] = useState<string[]>(['2026']);
  const [selectedPeriodsT1, setSelectedPeriodsT1] = useState<string[]>(['b4']);
  const [selectedPeriodsT2, setSelectedPeriodsT2] = useState<string[]>(['b4']);
  const [macroSource, setMacroSource] = useState<'tablero1' | 'tablero2'>('tablero1');
  const [selectedSoc, setSelectedSoc] = useState<SocRecord | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [allExpanded, setAllExpanded] = useState(true);
  const [activeSection, setActiveSection] = useState<'tablero1' | 'tablero2'>('tablero1');
  const [isPdfModalOpen, setIsPdfModalOpen] = useState(false);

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
        const result = await syncImssFromGoogleSheets(tok || undefined);
        lastSyncedTokenRef.current = tok || '';
        setRecords(result.records);
        setSheetName(result.sheetName);
        setNeedsGoogleAuth(false);
        setSelectedSoc(null);
        setLastSyncTime(
          new Date().toLocaleTimeString('es-MX', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          })
        );
        await saveCachedImss(result.records, result.sheetName);
      };

      try {
        await runFetch(tokenToUse);
      } catch (firstErr: any) {
        if (
          firstErr instanceof ImssAuthRequiredError &&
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
      if (err instanceof ImssAuthRequiredError) {
        setNeedsGoogleAuth(err.reason !== 'permission_denied');
        setSyncError(err.message);
      } else {
        setSyncError(err?.message || 'Error al sincronizar desde Google Sheets.');
      }
    } finally {
      setIsSyncing(false);
    }
  }, []);

  // Hydrate from pre-loaded cache if recent or sync live from Google Sheets
  useEffect(() => {
    let cancelled = false;
    loadCachedImss().then((cached) => {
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

  // Listen to cache updates when synced from the main dashboard
  useEffect(() => {
    return subscribeLinkedSheetsCache('imss', () => {
      void loadCachedImss().then((cached) => {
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

  // Dynamic year options from Google Sheets data
  const sheetYearInfo = useMemo(() => {
    if (records.length === 0) {
      return { hasSheetYears: false, options: YEAR_OPTIONS };
    }
    const distinctYears = Array.from(
      new Set<string>(
        records
          .map((r) => (r.anio ? r.anio.trim() : ''))
          .filter(Boolean)
      )
    );
    if (distinctYears.length === 0) {
      return { hasSheetYears: false, options: YEAR_OPTIONS };
    }
    const dynamicOpts: PeriodOption[] = distinctYears.map((y) => {
      const count = records.filter((r) => (r.anio || '').trim() === y).length;
      return {
        value: y,
        label: y,
        sublabel: `${count} registros en Sheets`,
        disabled: false,
      };
    });
    return { hasSheetYears: true, options: dynamicOpts };
  }, [records]);

  // Dynamic period options from Google Sheets data
  const sheetPeriodInfo = useMemo(() => {
    if (records.length === 0) {
      return { hasSheetPeriods: false, options: PERIOD_OPTIONS };
    }
    const distinctPeriods = Array.from(
      new Set<string>(
        records
          .map((r) => (r.periodo ? r.periodo.trim() : ''))
          .filter(Boolean)
      )
    );
    if (distinctPeriods.length === 0) {
      return { hasSheetPeriods: false, options: PERIOD_OPTIONS };
    }
    const dynamicOpts: PeriodOption[] = distinctPeriods.map((p) => {
      const count = records.filter((r) => (r.periodo || '').trim() === p).length;
      return {
        value: p,
        label: p,
        sublabel: `${count} registros en Sheets`,
        disabled: false,
      };
    });
    return { hasSheetPeriods: true, options: dynamicOpts };
  }, [records]);

  // Keep selected years valid when Google Sheets data loads
  useEffect(() => {
    if (sheetYearInfo.hasSheetYears) {
      const validValues = new Set(sheetYearInfo.options.map((o) => o.value));
      const defaultVals = sheetYearInfo.options.length > 1 ? [] : [sheetYearInfo.options[0].value];
      setSelectedYearsT1((prev) => {
        if (prev.length === 0) return sheetYearInfo.options.length > 1 ? prev : defaultVals;
        const filtered = prev.filter((v) => validValues.has(v));
        return filtered.length === prev.length ? prev : filtered.length > 0 ? filtered : defaultVals;
      });
      setSelectedYearsT2((prev) => {
        if (prev.length === 0) return sheetYearInfo.options.length > 1 ? prev : defaultVals;
        const filtered = prev.filter((v) => validValues.has(v));
        return filtered.length === prev.length ? prev : filtered.length > 0 ? filtered : defaultVals;
      });
    } else {
      setSelectedYearsT1((prev) => (prev.length === 1 && prev[0] === '2026' ? prev : ['2026']));
      setSelectedYearsT2((prev) => (prev.length === 1 && prev[0] === '2026' ? prev : ['2026']));
    }
  }, [sheetYearInfo]);

  // Keep selected periods valid when Google Sheets data loads
  useEffect(() => {
    if (sheetPeriodInfo.hasSheetPeriods) {
      const validValues = new Set(sheetPeriodInfo.options.map((o) => o.value));
      const defaultVals = sheetPeriodInfo.options.length > 1 ? [] : [sheetPeriodInfo.options[0].value];
      setSelectedPeriodsT1((prev) => {
        if (prev.length === 0) return sheetPeriodInfo.options.length > 1 ? prev : defaultVals;
        const filtered = prev.filter((v) => validValues.has(v));
        return filtered.length === prev.length ? prev : filtered.length > 0 ? filtered : defaultVals;
      });
      setSelectedPeriodsT2((prev) => {
        if (prev.length === 0) return sheetPeriodInfo.options.length > 1 ? prev : defaultVals;
        const filtered = prev.filter((v) => validValues.has(v));
        return filtered.length === prev.length ? prev : filtered.length > 0 ? filtered : defaultVals;
      });
    } else {
      setSelectedPeriodsT1((prev) => (prev.length === 1 && prev[0] === 'b4' ? prev : ['b4']));
      setSelectedPeriodsT2((prev) => (prev.length === 1 && prev[0] === 'b4' ? prev : ['b4']));
    }
  }, [sheetPeriodInfo]);

  const formatPeriodId = (periods: string[]): string => {
    if (periods.length === 0) return 'all';
    if (periods.length === 1) return periods[0];
    return `${periods.length} Periodos`;
  };

  // Filtered records for Tablero 1
  const recordsT1 = useMemo(() => {
    if (records.length === 0) return [];
    const yearSet = new Set(selectedYearsT1);
    const periodSet = new Set(selectedPeriodsT1);
    return records.filter((r) => {
      const matchYear =
        !sheetYearInfo.hasSheetYears ||
        selectedYearsT1.length === 0 ||
        yearSet.has((r.anio || '').trim());
      const matchPeriod =
        !sheetPeriodInfo.hasSheetPeriods ||
        selectedPeriodsT1.length === 0 ||
        periodSet.has((r.periodo || '').trim());
      return matchYear && matchPeriod;
    });
  }, [
    records,
    sheetYearInfo.hasSheetYears,
    sheetPeriodInfo.hasSheetPeriods,
    selectedYearsT1,
    selectedPeriodsT1,
  ]);

  // Filtered records for Tablero 2
  const recordsT2 = useMemo(() => {
    if (records.length === 0) return [];
    const yearSet = new Set(selectedYearsT2);
    const periodSet = new Set(selectedPeriodsT2);
    return records.filter((r) => {
      const matchYear =
        !sheetYearInfo.hasSheetYears ||
        selectedYearsT2.length === 0 ||
        yearSet.has((r.anio || '').trim());
      const matchPeriod =
        !sheetPeriodInfo.hasSheetPeriods ||
        selectedPeriodsT2.length === 0 ||
        periodSet.has((r.periodo || '').trim());
      return matchYear && matchPeriod;
    });
  }, [
    records,
    sheetYearInfo.hasSheetYears,
    sheetPeriodInfo.hasSheetPeriods,
    selectedYearsT2,
    selectedPeriodsT2,
  ]);

  const handleSelectYearsT1 = (years: string[]) => {
    setSelectedYearsT1(years);
    setMacroSource('tablero1');
  };

  const handleSelectPeriodsT1 = (periods: string[]) => {
    setSelectedPeriodsT1(periods);
    setMacroSource('tablero1');
  };

  const handleSelectYearsT2 = (years: string[]) => {
    setSelectedYearsT2(years);
    setMacroSource('tablero2');
  };

  const handleSelectPeriodsT2 = (periods: string[]) => {
    setSelectedPeriodsT2(periods);
    setMacroSource('tablero2');
  };

  const periodIdT1 = formatPeriodId(selectedPeriodsT1);
  const periodIdT2 = formatPeriodId(selectedPeriodsT2);

  const macroTotals = useMemo(() => {
    const activeRecords = macroSource === 'tablero2' ? recordsT2 : recordsT1;
    const activePeriod = macroSource === 'tablero2' ? periodIdT2 : periodIdT1;
    return getTotalsForRecords(activeRecords, activePeriod);
  }, [macroSource, recordsT1, recordsT2, periodIdT1, periodIdT2]);

  const totalsT1 = useMemo(() => {
    return getTotalsForRecords(recordsT1, periodIdT1);
  }, [recordsT1, periodIdT1]);

  const responsablesT1 = useMemo(() => {
    return computeResponsableSummaries(recordsT1);
  }, [recordsT1]);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      if (document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
      setIsFullscreen(false);
    }
  };

  const scrollToSection = (sectionId: 'tablero1' | 'tablero2') => {
    setActiveSection(sectionId);
    const element = document.getElementById(sectionId);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  useEffect(() => {
    const handleScroll = () => {
      const scrollPos = window.scrollY + 200;
      const t2 = document.getElementById('tablero2');

      if (t2 && scrollPos >= t2.offsetTop) {
        setActiveSection('tablero2');
      } else {
        setActiveSection('tablero1');
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  return (
    <div className="min-h-[700px] bg-[#FAF6F8] text-slate-900 flex flex-col font-sans antialiased selection:bg-[#8A185B] selection:text-white rounded-2xl border border-pink-200/80 shadow-sm overflow-hidden">
      {/* Top Header */}
      <Header
        totalRows={records.length}
        sheetName={sheetName}
        onScrollToSection={scrollToSection}
        allExpanded={allExpanded}
        onToggleExpandAll={() => setAllExpanded(!allExpanded)}
        isFullscreen={isFullscreen}
        onToggleFullscreen={toggleFullscreen}
        activeSection={activeSection}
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
        onOpenPdfModal={() => setIsPdfModalOpen(true)}
      />

      {/* Main Content Area */}
      <main className="flex-1 max-w-[1520px] w-full mx-auto p-4 sm:p-6 lg:p-8 space-y-8">
        {/* Error / Auth Banner if cached records already exist */}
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

        {/* Loading initial view */}
        {isSyncing && records.length === 0 && (
          <div className="bg-white rounded-2xl border border-pink-200/80 p-12 flex flex-col items-center justify-center text-center gap-3 shadow-2xs">
            <Loader2 className="w-9 h-9 text-[#8A185B] animate-spin" />
            <h2 className="text-base font-black text-[#8A185B]">
              Cargando información en vivo desde Google Sheets...
            </h2>
            <p className="text-xs text-slate-500 max-w-md">
              Conectando con la hoja de Google Sheets de IMSS, SAR e Infonavit...
            </p>
          </div>
        )}

        {/* Empty / Auth Required State */}
        {!isSyncing && records.length === 0 && (
          <div className="bg-white rounded-2xl border-2 border-pink-200/80 p-8 sm:p-10 flex flex-col items-center justify-center text-center gap-4 shadow-sm max-w-2xl mx-auto my-6">
            <div className="w-14 h-14 rounded-2xl bg-[#8A185B]/10 flex items-center justify-center text-[#8A185B]">
              <FileSpreadsheet className="w-7 h-7" />
            </div>

            <div className="space-y-1.5">
              <h2 className="text-lg font-black text-[#8A185B]">
                {needsGoogleAuth
                  ? 'Conecta tu cuenta de Google para cargar IMSS, SAR e Infonavit'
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
            {/* Indicadores Macro Financieros */}
            <section aria-label="Indicadores Macro Financieros">
              <MacroKpiCards totals={macroTotals} />
            </section>

            {/* Tablero 1: KPI Conciliación por Contralor */}
            <Tablero1Responsables
              records={recordsT1}
              responsables={responsablesT1}
              totals={totalsT1}
              selectedYears={selectedYearsT1}
              onSelectYears={handleSelectYearsT1}
              yearOptions={sheetYearInfo.options}
              allowAllYears={sheetYearInfo.hasSheetYears && sheetYearInfo.options.length > 1}
              selectedPeriods={selectedPeriodsT1}
              onSelectPeriods={handleSelectPeriodsT1}
              periodOptions={sheetPeriodInfo.options}
              allowAllPeriods={sheetPeriodInfo.hasSheetPeriods && sheetPeriodInfo.options.length > 1}
            />

            {/* Divider */}
            <div className="relative py-2">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-[#8A185B]/20" />
              </div>
              <div className="relative flex justify-center">
                <span className="bg-[#FAF6F8] px-4 font-serif-title text-xs uppercase tracking-widest text-[#8A185B] font-bold">
                  Detalle Integral por Sociedades
                </span>
              </div>
            </div>

            {/* Tablero 2: KPI Conciliación Detallada por Sociedades */}
            <Tablero2Sociedades
              records={recordsT2}
              selectedYears={selectedYearsT2}
              onSelectYears={handleSelectYearsT2}
              yearOptions={sheetYearInfo.options}
              allowAllYears={sheetYearInfo.hasSheetYears && sheetYearInfo.options.length > 1}
              selectedPeriods={selectedPeriodsT2}
              onSelectPeriods={handleSelectPeriodsT2}
              periodOptions={sheetPeriodInfo.options}
              allowAllPeriods={sheetPeriodInfo.hasSheetPeriods && sheetPeriodInfo.options.length > 1}
              onSelectSoc={(soc) => setSelectedSoc(soc)}
            />
          </>
        )}
      </main>

      {/* Society Detail Modal */}
      <SocDetailModal
        soc={selectedSoc}
        onClose={() => setSelectedSoc(null)}
        selectedPeriod={periodIdT2}
      />

      {/* PDF Download Modal */}
      <PdfDownloadModal
        isOpen={isPdfModalOpen}
        onClose={() => setIsPdfModalOpen(false)}
        selectedPeriod={macroSource === 'tablero2' ? periodIdT2 : periodIdT1}
      />
    </div>
  );
}
