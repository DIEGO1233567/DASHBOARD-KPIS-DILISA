import React from 'react';
import {
  FileSpreadsheet,
  SlidersHorizontal,
  FileText,
  RefreshCw,
  LogIn,
  CheckCircle2,
} from 'lucide-react';

interface HeaderProps {
  onOpenMapping?: () => void;
  onExportAll: () => void;
  onExportAllPDF?: () => void;
  recordCount?: number;
  sheetName?: string;
  isSyncing?: boolean;
  hasGoogleAuth?: boolean;
  googleUserEmail?: string | null;
  lastSyncTime?: string | null;
  onSyncSheets: () => void;
  onGoogleLogin: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  onOpenMapping,
  onExportAll,
  onExportAllPDF,
  recordCount = 0,
  sheetName,
  isSyncing = false,
  hasGoogleAuth = false,
  googleUserEmail,
  lastSyncTime,
  onSyncSheets,
  onGoogleLogin,
}) => {
  return (
    <header className="bg-gradient-to-r from-[#8A185B] via-[#7D1A56] to-[#661144] text-white relative z-20 shadow-md">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          {/* Brand & Corporate Header */}
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-widest text-pink-100">
              <span className="text-[#E86C1D] text-sm font-black">●</span>
              <span>EL PUERTO DE LIVERPOOL • EVALUACIÓN DE DESEMPEÑO</span>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-[46px] leading-tight font-serif font-black tracking-tight text-white uppercase drop-shadow-xs">
              CUENTAS DE MAYOR
            </h1>

            <div className="flex items-center gap-2 flex-wrap text-xs text-pink-100 font-medium">
              {recordCount > 0 && (
                <span className="bg-black/35 px-2.5 py-0.5 rounded-full text-white font-black text-xs border border-white/20 shadow-2xs">
                  {recordCount.toLocaleString('es-MX')} registros
                </span>
              )}

              {hasGoogleAuth && googleUserEmail && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-500/20 border border-emerald-300/30 text-emerald-100">
                  <CheckCircle2 className="w-3 h-3 text-emerald-300" />
                  <span>{googleUserEmail}</span>
                </span>
              )}

              {sheetName && (
                <span className="text-pink-100/80 text-[11px] hidden xl:inline truncate max-w-[240px]">
                  (Pestaña: {sheetName})
                </span>
              )}

              {lastSyncTime && (
                <span className="text-pink-200/90 text-[11px] font-semibold">
                  Actualizado: {lastSyncTime}
                </span>
              )}
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-2.5 flex-wrap self-start lg:self-center">
            {!hasGoogleAuth && (
              <button
                id="btn-cuentas-mayor-google-login"
                type="button"
                onClick={onGoogleLogin}
                disabled={isSyncing}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-black bg-white text-[#8A185B] hover:bg-pink-50 transition-all shadow-sm active:scale-98 cursor-pointer disabled:opacity-60"
              >
                <LogIn className="w-4 h-4 text-[#8A185B]" />
                <span>Conectar Google</span>
              </button>
            )}

            <button
              id="btn-sync-cuentas-mayor-sheets"
              type="button"
              onClick={onSyncSheets}
              disabled={isSyncing}
              title="Actualizar información en vivo desde Google Sheets"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-black bg-white text-[#8A185B] hover:bg-[#FAF6F8] transition-all shadow-md hover:shadow-lg active:scale-98 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 text-[#8A185B] ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{isSyncing ? 'Sincronizando...' : 'Sincronizar Sheets'}</span>
            </button>

            {recordCount > 0 && (
              <button
                type="button"
                onClick={onExportAll}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold bg-white/10 hover:bg-white/20 text-white border border-white/20 transition-all cursor-pointer shadow-2xs active:scale-98"
                title="Descargar libro Excel con los tableros consolidados"
              >
                <FileSpreadsheet className="w-4 h-4 text-rose-200 stroke-[2.2]" />
                <span>Exportar Excel</span>
              </button>
            )}

            {onExportAllPDF && recordCount > 0 && (
              <button
                type="button"
                onClick={onExportAllPDF}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold bg-white/15 hover:bg-white/25 text-white border border-white/25 transition-all cursor-pointer shadow-2xs active:scale-98"
                title="Descargar informe PDF ejecutivo con las matrices consolidadas"
              >
                <FileText className="w-4 h-4 text-rose-200 stroke-[2.2]" />
                <span>Exportar PDF</span>
              </button>
            )}

            {onOpenMapping && recordCount > 0 && (
              <button
                type="button"
                onClick={onOpenMapping}
                className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-bold bg-white/10 hover:bg-white/20 text-rose-100 border border-white/20 transition-all cursor-pointer shadow-2xs"
                title="Seleccionar la pestaña de Google Sheets y ajustar columnas"
              >
                <SlidersHorizontal className="w-4 h-4 text-rose-200" />
                <span className="hidden sm:inline">Mapeo Columnas</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};
