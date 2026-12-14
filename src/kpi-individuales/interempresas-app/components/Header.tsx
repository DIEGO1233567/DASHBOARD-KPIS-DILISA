import React from 'react';
import {
  RefreshCw,
  Layers,
  FileText,
  LogIn,
  CheckCircle2,
  FileSpreadsheet,
} from 'lucide-react';

interface HeaderProps {
  totalRows: number;
  sheetName?: string;
  sociedadesCount?: number;
  contraloresCount?: number;
  isSyncing?: boolean;
  hasGoogleAuth?: boolean;
  googleUserEmail?: string | null;
  lastSyncTime?: string | null;
  onSyncSheets: () => void;
  onGoogleLogin: () => void;
  onExportExecutivePdf?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  totalRows,
  sheetName,
  isSyncing = false,
  hasGoogleAuth = false,
  googleUserEmail,
  lastSyncTime,
  onSyncSheets,
  onGoogleLogin,
  onExportExecutivePdf,
}) => {
  return (
    <header className="bg-gradient-to-r from-[#8A185B] via-[#7D1A56] to-[#661144] text-white relative z-20 shadow-md border-b border-pink-950/40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 sm:py-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          {/* Brand & Title */}
          <div>
            <div className="flex items-center gap-2 text-[10px] sm:text-[11px] font-black uppercase tracking-widest text-pink-100/90 mb-1">
              <span className="w-2.5 h-2.5 rounded-full bg-[#E86C1D] inline-block shadow-2xs"></span>
              <span>EL PUERTO DE LIVERPOOL • CONTRALORÍA CORPORATIVA</span>
            </div>

            <div className="flex items-baseline gap-3 flex-wrap">
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-serif font-black tracking-tight text-white uppercase leading-tight drop-shadow-xs max-w-3xl">
                KPI INTEREMPRESAS
              </h1>
            </div>

            <div className="flex items-center gap-2 flex-wrap mt-2 text-xs text-pink-100 font-medium">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-black/25 border border-white/15">
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-300" />
                <span>Fuente exclusiva: Google Sheets en vivo</span>
              </span>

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

          {/* Action Toolbar */}
          <div className="flex items-center gap-2 flex-wrap self-start lg:self-center">
            {onExportExecutivePdf && totalRows > 0 && (
              <button
                id="btn-export-executive-pdf"
                onClick={onExportExecutivePdf}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black bg-[#E86C1D] hover:bg-[#d45e15] text-white transition-all shadow-sm active:scale-98 cursor-pointer ring-2 ring-white/20"
                title="Descargar Informe Ejecutivo Consolidado en PDF para Dirección General (Ambas Matrices)"
              >
                <FileText className="w-3.5 h-3.5 text-white" />
                <span>PDF Dirección</span>
              </button>
            )}

            {!hasGoogleAuth && (
              <button
                id="btn-interempresas-google-login"
                type="button"
                onClick={onGoogleLogin}
                disabled={isSyncing}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black bg-white text-[#8A185B] hover:bg-pink-50 transition-all shadow-sm active:scale-98 cursor-pointer disabled:opacity-60"
              >
                <LogIn className="w-3.5 h-3.5 text-[#8A185B]" />
                <span>Conectar Google</span>
              </button>
            )}

            <button
              id="btn-sync-interempresas-sheets"
              type="button"
              onClick={onSyncSheets}
              disabled={isSyncing}
              title="Actualizar información en vivo desde Google Sheets"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black bg-white text-[#8A185B] hover:bg-pink-50 transition-all shadow-sm active:scale-98 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-[#8A185B] ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{isSyncing ? 'Sincronizando...' : 'Sincronizar Sheets'}</span>
            </button>

            <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-black bg-white/10 text-white border border-white/20">
              <Layers className="w-3.5 h-3.5 text-pink-300" />
              <span>Gradiente: ON</span>
            </span>
          </div>
        </div>
      </div>
    </header>
  );
};
