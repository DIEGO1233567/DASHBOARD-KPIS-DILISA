/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import { Header } from './components/Header';
import { MetricsCards } from './components/MetricsCards';
import { PivotTable } from './components/PivotTable';
import { ContralorButtonsTable } from './components/ContralorButtonsTable';
import { IntercoRecord, PivotRowData } from './types';
import { computePivotMatrix, computeContralorSummary } from './utils/excelParser';
import { exportCombinedExecutivePdf } from './utils/pdfGenerator';
import {
  InterempresasAuthRequiredError,
  syncInterempresasFromGoogleSheets,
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
  loadCachedInterempresas,
  saveCachedInterempresas,
  subscribeLinkedSheetsCache,
} from '../../utils/linkedSheetsCache';
import {
  Building2,
  LayoutDashboard,
  FileSpreadsheet,
  RefreshCw,
  LogIn,
  AlertCircle,
  Loader2,
} from 'lucide-react';

export default function App() {
  const [records, setRecords] = useState<IntercoRecord[]>([]);
  const [sheetName, setSheetName] = useState<string>('');
  const [isSyncing, setIsSyncing] = useState<boolean>(true);
  const [needsGoogleAuth, setNeedsGoogleAuth] = useState<boolean>(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [lastSyncTime, setLastSyncTime] = useState<string | null>(null);
  const [activeSection, setActiveSection] = useState<'contralores' | 'sociedades'>('contralores');
  const [showExactCurrency, setShowExactCurrency] = useState<boolean>(false);
  const [dataVersion, setDataVersion] = useState<number>(0);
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
        const result = await syncInterempresasFromGoogleSheets(tok || undefined);
        lastSyncedTokenRef.current = tok || '';
        setRecords(result.records);
        setSheetName(result.sheetName);
        setNeedsGoogleAuth(false);
        setDataVersion((v) => v + 1);
        setLastSyncTime(
          new Date().toLocaleTimeString('es-MX', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          })
        );
        await saveCachedInterempresas(result.records, result.sheetName);
      };

      try {
        await runFetch(tokenToUse);
      } catch (firstErr: any) {
        if (
          firstErr instanceof InterempresasAuthRequiredError &&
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
      if (err instanceof InterempresasAuthRequiredError) {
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
    loadCachedInterempresas().then((cached) => {
      if (cancelled) return;
      if (cached && cached.records.length > 0) {
        setRecords(cached.records);
        setSheetName(cached.sheetName);
        setNeedsGoogleAuth(false);
        setSyncError(null);
        setIsSyncing(false);
        setDataVersion((v) => v + 1);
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
    return subscribeLinkedSheetsCache('interempresas', () => {
      void loadCachedInterempresas().then((cached) => {
        if (cached && cached.records.length > 0) {
          setRecords(cached.records);
          setSheetName(cached.sheetName);
          setNeedsGoogleAuth(false);
          setSyncError(null);
          setIsSyncing(false);
          setDataVersion((v) => v + 1);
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

  // Compute pivot matrix dynamically whenever records change
  const pivotData = useMemo<PivotRowData[]>(() => {
    if (records.length === 0) return [];
    return computePivotMatrix(records);
  }, [records]);

  const contralorSummary = useMemo(() => {
    if (records.length === 0) return [];
    return computeContralorSummary(records);
  }, [records]);

  const sociedadesCount = useMemo(() => {
    const hasExplicitNoSoc = records.some((r) => typeof r.noSociedades === 'number' && r.noSociedades > 0);
    if (hasExplicitNoSoc && contralorSummary.length > 0) {
      return contralorSummary.reduce((acc, c) => acc + c.sociedadesCount, 0);
    }
    return new Set(records.map((r) => r.socNombre || r.sociedad)).size;
  }, [records, contralorSummary]);

  const contraloresCount = useMemo(() => {
    return new Set(records.map((r) => r.contralor)).size;
  }, [records]);

  const availableContralores = useMemo(() => {
    return contralorSummary.map((c) => c.contralor);
  }, [contralorSummary]);

  const handleExportExecutivePdf = () => {
    let bitacoraMap: Record<string, any> = {};
    try {
      const saved = localStorage.getItem('LIVERPOOL_BITACORA_CORRECCIONES_V1');
      if (saved) bitacoraMap = JSON.parse(saved);
    } catch {
      // ignore
    }
    const quarterSet = new Set<string>();
    records.forEach((r) => {
      const q =
        r.trimestre ||
        (r.periodo ? (r.periodo <= 3 ? 'Q1' : r.periodo <= 6 ? 'Q2' : r.periodo <= 9 ? 'Q3' : 'Q4') : undefined);
      if (q) quarterSet.add(q);
    });
    const detectedQuarter = quarterSet.size === 1 ? Array.from(quarterSet)[0] : undefined;

    exportCombinedExecutivePdf(
      contralorSummary,
      pivotData,
      bitacoraMap,
      undefined,
      showExactCurrency,
      detectedQuarter
    );
  };

  const scrollToSection = (id: string) => {
    const element = document.getElementById(id);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="min-h-[700px] bg-[#FDF8F9] text-slate-800 font-sans flex flex-col rounded-2xl border border-pink-200/80 shadow-sm overflow-hidden">
      {/* Top Header */}
      <Header
        totalRows={records.length}
        sheetName={sheetName}
        sociedadesCount={sociedadesCount}
        contraloresCount={contraloresCount}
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
        onExportExecutivePdf={handleExportExecutivePdf}
      />

      {/* Main Content Area */}
      <main className="flex-1 w-full mx-auto px-4 sm:px-6 py-6 space-y-8">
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
          <div className="bg-white rounded-2xl border border-pink-200/80 p-12 flex flex-col items-center justify-center text-center gap-3 shadow-2xs">
            <Loader2 className="w-9 h-9 text-[#8A185B] animate-spin" />
            <h2 className="text-base font-black text-[#8A185B]">
              Cargando información en vivo desde Google Sheets...
            </h2>
            <p className="text-xs text-slate-500 max-w-md">
              Conectando con la hoja de Google Sheets de Interempresas...
            </p>
          </div>
        )}

        {/* Empty / Auth Required State (no sample data fallback) */}
        {!isSyncing && records.length === 0 && (
          <div className="bg-white rounded-2xl border-2 border-pink-200/80 p-8 sm:p-10 flex flex-col items-center justify-center text-center gap-4 shadow-sm max-w-2xl mx-auto my-6">
            <div className="w-14 h-14 rounded-2xl bg-[#8A185B]/10 flex items-center justify-center text-[#8A185B]">
              <FileSpreadsheet className="w-7 h-7" />
            </div>

            <div className="space-y-1.5">
              <h2 className="text-lg font-black text-[#8A185B]">
                {needsGoogleAuth
                  ? 'Conecta tu cuenta de Google para cargar Interempresas'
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
            {/* Top KPI Metrics Overview */}
            <MetricsCards records={records} pivotData={pivotData} />

            {/* Navigation Tabs Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3 rounded-2xl border-2 border-pink-200/80 shadow-xs">
              <div className="flex items-center gap-2.5 flex-wrap">
                <button
                  onClick={() => {
                    setActiveSection('contralores');
                    scrollToSection('seccion-botones');
                  }}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer active:scale-98 ${
                    activeSection === 'contralores'
                      ? 'text-white bg-[#8A185B] border-b-4 border-b-[#E86C1D] shadow-sm'
                      : 'text-[#8A185B] bg-white border border-pink-200 hover:bg-pink-50/80 shadow-2xs'
                  }`}
                >
                  <LayoutDashboard
                    className={`w-4 h-4 ${activeSection === 'contralores' ? 'text-pink-200' : 'text-[#8A185B]'}`}
                  />
                  <span>Resumen Ejecutivo (Contralores)</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                      activeSection === 'contralores' ? 'bg-white/20 text-white' : 'bg-pink-100 text-[#8A185B]'
                    }`}
                  >
                    {contraloresCount}
                  </span>
                </button>

                <button
                  onClick={() => {
                    setActiveSection('sociedades');
                    scrollToSection('seccion-sociedades');
                  }}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-black transition-all cursor-pointer active:scale-98 ${
                    activeSection === 'sociedades'
                      ? 'text-white bg-[#8A185B] border-b-4 border-b-[#E86C1D] shadow-sm'
                      : 'text-[#8A185B] bg-white border border-pink-200 hover:bg-pink-50/80 shadow-2xs'
                  }`}
                >
                  <Building2
                    className={`w-4 h-4 ${activeSection === 'sociedades' ? 'text-pink-200' : 'text-[#8A185B]'}`}
                  />
                  <span>Tablero Consolidado (Sociedades)</span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                      activeSection === 'sociedades' ? 'bg-white/20 text-white' : 'bg-pink-100 text-[#8A185B]'
                    }`}
                  >
                    {sociedadesCount}
                  </span>
                </button>
              </div>

              <div className="text-xs text-[#8A185B] font-bold hidden lg:block">
                Google Sheets en vivo • KPI Interempresas
              </div>
            </div>

            {/* Section 1: Tabla Contralores */}
            <section id="seccion-botones" className="scroll-mt-20">
              <ContralorButtonsTable
                key={`contralores-v${dataVersion}`}
                records={records}
                availableContraloresList={availableContralores}
                showExactCurrency={showExactCurrency}
                onShowExactCurrencyChange={setShowExactCurrency}
              />
            </section>

            {/* Section Divider */}
            <div className="border-t-2 border-dashed border-pink-200/80 my-8"></div>

            {/* Section 2: Informe de Partidas Abiertas por Sociedad */}
            <section id="seccion-sociedades" className="scroll-mt-20">
              <PivotTable
                key={`sociedades-v${dataVersion}`}
                pivotData={pivotData}
                records={records}
                availableContraloresList={availableContralores}
                showExactCurrency={showExactCurrency}
                onShowExactCurrencyChange={setShowExactCurrency}
              />
            </section>
          </>
        )}
      </main>
    </div>
  );
}
