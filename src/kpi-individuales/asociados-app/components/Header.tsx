import React, { useState, useRef, useEffect } from 'react';
import {
  RefreshCw,
  FileText,
  ChevronDown,
  Layers,
  Building2,
  Building,
  Search,
  LogIn,
  CheckCircle2,
  FileSpreadsheet,
} from 'lucide-react';

interface HeaderProps {
  totalAsociados?: number;
  fileName?: string;
  areasCount?: number;
  contraloresCount?: number;
  isSyncing?: boolean;
  hasGoogleAuth?: boolean;
  googleUserEmail?: string | null;
  lastSyncTime?: string | null;
  onSyncSheets: () => void;
  onGoogleLogin: () => void;
  onExportTable?: () => void;
  onExportAllPdf?: () => void;
  onExportTable1Pdf?: () => void;
  onExportTable2Pdf?: () => void;
  onExportTable3Pdf?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  isSyncing = false,
  hasGoogleAuth = false,
  googleUserEmail,
  lastSyncTime,
  onSyncSheets,
  onGoogleLogin,
  onExportAllPdf,
  onExportTable1Pdf,
  onExportTable2Pdf,
  onExportTable3Pdf,
}) => {
  const [isPdfMenuOpen, setIsPdfMenuOpen] = useState(false);
  const pdfMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (pdfMenuRef.current && !pdfMenuRef.current.contains(e.target as Node)) {
        setIsPdfMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <header className="bg-gradient-to-r from-[#8A185B] via-[#7D1A56] to-[#661144] text-white relative z-20 shadow-md">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 sm:py-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          {/* Brand & Title */}
          <div>
            <div className="flex items-center gap-2 text-[10px] sm:text-[11px] font-black uppercase tracking-widest text-pink-200 mb-1">
              <span className="w-2.5 h-2.5 rounded-full bg-[#E86C1D] inline-block shadow-2xs"></span>
              <span>EL PUERTO DE LIVERPOOL • EVALUACIÓN DE DESEMPEÑO</span>
            </div>

            <div className="flex items-baseline gap-3 flex-wrap">
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-serif font-black tracking-tight text-white uppercase leading-none drop-shadow-xs">
                Asociados (Deudores y Acreedores)
              </h1>
            </div>

            <div className="flex items-center gap-2 flex-wrap mt-2 text-[11px] text-pink-100/90 font-medium">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-black/25 border border-white/15 font-bold">
                <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-300" />
                <span>Fuente exclusiva: Google Sheets en vivo</span>
              </span>
              {hasGoogleAuth && googleUserEmail && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-300/30 text-emerald-100 font-bold">
                  <CheckCircle2 className="w-3 h-3 text-emerald-300" />
                  <span>{googleUserEmail}</span>
                </span>
              )}
              {lastSyncTime && (
                <span className="text-pink-200/90 font-semibold">
                  Actualizado: {lastSyncTime}
                </span>
              )}
            </div>
          </div>

          {/* Action Toolbar */}
          <div className="flex items-center gap-2.5 flex-wrap self-start lg:self-center">
            {/* Botón Descargar PDF con Menú Interactivo */}
            <div className="relative" ref={pdfMenuRef}>
              <button
                id="btn-download-pdf-menu"
                type="button"
                onClick={() => setIsPdfMenuOpen((prev) => !prev)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs sm:text-sm font-black bg-white/20 hover:bg-white/30 text-white border border-white/30 transition-all shadow-2xs active:scale-98 cursor-pointer"
                title="Descargar tableros en formato PDF"
              >
                <FileText className="w-4.5 h-4.5 text-pink-200" />
                <span>Descargar PDF</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-pink-200 transition-transform duration-150 ${
                    isPdfMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {isPdfMenuOpen && (
                <div className="absolute right-0 sm:right-auto sm:left-0 mt-2 w-72 bg-white rounded-2xl border-2 border-[#8A185B]/20 shadow-2xl z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
                  <div className="bg-[#8A185B] text-white px-4 py-2.5 flex items-center justify-between">
                    <span className="font-serif font-black text-xs uppercase tracking-wider text-white">
                      DESCARGAR EN PDF
                    </span>
                    <span className="text-[10px] text-pink-200 font-bold">Liverpool</span>
                  </div>

                  <div className="p-2 space-y-1">
                    <button
                      type="button"
                      onClick={() => {
                        setIsPdfMenuOpen(false);
                        onExportAllPdf?.();
                      }}
                      className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-pink-50 text-left transition-colors cursor-pointer group"
                    >
                      <div className="w-8 h-8 rounded-lg bg-[#8A185B]/10 group-hover:bg-[#8A185B] flex items-center justify-center text-[#8A185B] group-hover:text-white transition-colors shrink-0">
                        <Layers className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-black text-slate-900 group-hover:text-[#8A185B]">
                          Reporte Completo (3 Tableros)
                        </div>
                        <div className="text-[10.5px] text-slate-500 truncate">
                          Métricas y todos los tableros consolidados
                        </div>
                      </div>
                    </button>

                    <div className="border-t border-[#FBCFE8] my-1" />

                    <button
                      type="button"
                      onClick={() => {
                        setIsPdfMenuOpen(false);
                        onExportTable1Pdf?.();
                      }}
                      className="w-full flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-pink-50 text-left transition-colors cursor-pointer group"
                    >
                      <div className="w-7 h-7 rounded-lg bg-slate-100 group-hover:bg-[#8A185B] flex items-center justify-center text-slate-700 group-hover:text-white transition-colors shrink-0">
                        <Building2 className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-800 group-hover:text-[#8A185B]">
                          Tablero 1 • Área Responsable
                        </div>
                        <div className="text-[10px] text-slate-500 truncate">
                          Trimestres (Q1 - Q4) y KPIs
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setIsPdfMenuOpen(false);
                        onExportTable2Pdf?.();
                      }}
                      className="w-full flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-pink-50 text-left transition-colors cursor-pointer group"
                    >
                      <div className="w-7 h-7 rounded-lg bg-slate-100 group-hover:bg-[#8A185B] flex items-center justify-center text-slate-700 group-hover:text-white transition-colors shrink-0">
                        <Building className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-800 group-hover:text-[#8A185B]">
                          Tablero 2 • Sociedad
                        </div>
                        <div className="text-[10px] text-slate-500 truncate">
                          Deudores, acreedores e importes
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setIsPdfMenuOpen(false);
                        onExportTable3Pdf?.();
                      }}
                      className="w-full flex items-center gap-3 px-3 py-2 rounded-xl hover:bg-pink-50 text-left transition-colors cursor-pointer group"
                    >
                      <div className="w-7 h-7 rounded-lg bg-slate-100 group-hover:bg-[#8A185B] flex items-center justify-center text-slate-700 group-hover:text-white transition-colors shrink-0">
                        <Search className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-800 group-hover:text-[#8A185B]">
                          Tablero 3 • Detalle de Partidas
                        </div>
                        <div className="text-[10px] text-slate-500 truncate">
                          Detalle consolidado de asociados
                        </div>
                      </div>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {!hasGoogleAuth && (
              <button
                id="btn-asociados-google-login"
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
              id="btn-sync-asociados-sheets"
              type="button"
              onClick={onSyncSheets}
              disabled={isSyncing}
              title="Actualizar información en vivo desde Google Sheets"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-black text-white bg-gradient-to-r from-[#E86C1D] to-[#D55F17] hover:from-[#D55F17] hover:to-[#B84E0F] border border-[#E86C1D]/30 transition-all shadow-sm active:scale-98 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 text-white ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{isSyncing ? 'Sincronizando...' : 'Sincronizar Sheets'}</span>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
};
