import React from 'react';
import {
  Maximize2,
  Minimize2,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  FileDown,
  LogIn,
  CheckCircle2,
} from 'lucide-react';

interface HeaderProps {
  totalRows?: number;
  sheetName?: string;
  onScrollToSection: (sectionId: 'tablero1' | 'tablero2') => void;
  allExpanded: boolean;
  onToggleExpandAll: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  activeSection: string;
  isSyncing?: boolean;
  hasGoogleAuth?: boolean;
  googleUserEmail?: string | null;
  lastSyncTime?: string | null;
  onSyncSheets: () => void;
  onGoogleLogin: () => void;
  onOpenPdfModal?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  totalRows = 0,
  sheetName,
  onScrollToSection,
  allExpanded,
  onToggleExpandAll,
  isFullscreen,
  onToggleFullscreen,
  activeSection,
  isSyncing = false,
  hasGoogleAuth = false,
  googleUserEmail,
  lastSyncTime,
  onSyncSheets,
  onGoogleLogin,
  onOpenPdfModal,
}) => {
  return (
    <header className="relative z-20 bg-gradient-to-r from-[#8A185B] via-[#7D1A56] to-[#661144] border-b border-[#661144] shadow-md text-white">
      <div className="max-w-[1520px] mx-auto px-4 sm:px-6 lg:px-8 py-3.5">
        {/* Main Brand Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            {/* Glowing Liverpool Orange accent circle */}
            <span
              className="w-4 h-4 rounded-full bg-[#E86C1D] ring-4 ring-[#E86C1D]/25 shadow-xs shrink-0 inline-block"
              aria-hidden="true"
            />

            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-serif-title font-bold text-lg sm:text-2xl md:text-[26px] tracking-wide text-white uppercase leading-tight">
                  KPI IMSS, SAR E INFONAVIT
                </h1>
              </div>

              <div className="flex items-center gap-2 flex-wrap mt-1.5 text-xs text-pink-100 font-medium">
                {totalRows > 0 && (
                  <span className="bg-black/35 px-2.5 py-0.5 rounded-full text-white font-black text-xs border border-white/20 shadow-2xs">
                    {totalRows.toLocaleString('es-MX')} registros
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
          </div>

          {/* Top Header Actions */}
          <div className="flex items-center gap-2.5 flex-wrap">
            {/* Descargar PDF Button */}
            {onOpenPdfModal && totalRows > 0 && (
              <button
                type="button"
                onClick={onOpenPdfModal}
                className="bg-white/15 hover:bg-white/25 border border-white/30 text-white font-serif-title font-bold text-xs sm:text-sm px-3.5 py-2 rounded-xl flex items-center gap-2 transition-all shadow-xs hover:shadow-md cursor-pointer active:scale-98"
                title="Descargar el dashboard completo en formato PDF con alta calidad de color"
              >
                <FileDown className="w-4 h-4 text-[#E86C1D]" />
                <span>Descargar PDF</span>
              </button>
            )}

            {!hasGoogleAuth && (
              <button
                id="btn-imss-google-login"
                type="button"
                onClick={onGoogleLogin}
                disabled={isSyncing}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-black bg-white text-[#8A185B] hover:bg-pink-50 transition-all shadow-sm active:scale-98 cursor-pointer disabled:opacity-60"
              >
                <LogIn className="w-3.5 h-3.5 text-[#8A185B]" />
                <span>Conectar Google</span>
              </button>
            )}

            <button
              id="btn-sync-imss-sheets"
              type="button"
              onClick={onSyncSheets}
              disabled={isSyncing}
              title="Actualizar información en vivo desde Google Sheets"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-black bg-white text-[#8A185B] hover:bg-[#FAF6F8] transition-all shadow-md hover:shadow-lg active:scale-98 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 text-[#8A185B] ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{isSyncing ? 'Sincronizando...' : 'Sincronizar Sheets'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleFullscreen}
              title={isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
              className="border border-white/30 bg-white/10 hover:bg-white/20 text-white p-2 rounded-full transition-all shadow-xs cursor-pointer"
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Bottom Row of Header: Section Anchor Navigation */}
        <div className="mt-2.5 pt-2.5 border-t border-white/15 flex flex-wrap items-center justify-between gap-2.5 text-xs sm:text-sm">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleExpandAll}
              className="border border-white/35 bg-white/10 hover:bg-white/25 text-white font-serif-title text-xs sm:text-sm px-3.5 py-1 rounded-full flex items-center gap-1.5 transition-all shadow-2xs cursor-pointer"
            >
              {allExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              <span>{allExpanded ? 'Agrupar Renglones' : 'Expandir Renglones'}</span>
            </button>
          </div>

          {/* Direct jump links between sections of the single sheet */}
          <nav className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onScrollToSection('tablero1')}
              className={`px-3.5 py-1.5 font-serif-title text-xs sm:text-sm transition-all cursor-pointer rounded-lg ${
                activeSection === 'tablero1'
                  ? 'bg-white text-[#8A185B] font-bold shadow-xs border-b-[3px] border-[#E86C1D]'
                  : 'text-white/85 hover:text-white hover:bg-white/10'
              }`}
            >
              Por Contralor
            </button>
            <button
              type="button"
              onClick={() => onScrollToSection('tablero2')}
              className={`px-3.5 py-1.5 font-serif-title text-xs sm:text-sm transition-all cursor-pointer rounded-lg ${
                activeSection === 'tablero2'
                  ? 'bg-white text-[#8A185B] font-bold shadow-xs border-b-[3px] border-[#E86C1D]'
                  : 'text-white/85 hover:text-white hover:bg-white/10'
              }`}
            >
              Por Sociedades
            </button>
          </nav>
        </div>
      </div>
    </header>
  );
};
