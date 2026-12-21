import React, { useState } from 'react';
import {
  X,
  FileDown,
  Printer,
  Sparkles,
  Layers,
  Users,
  Building2,
  CheckCircle2,
  Loader2,
  Palette,
  ShieldCheck,
} from 'lucide-react';
import { generateDashboardPdf } from '../utils/pdfExport';
import { getPeriodLabel } from '../data/imssData';

interface PdfDownloadModalProps {
  isOpen: boolean;
  onClose: () => void;
  selectedPeriod: string;
}

export const PdfDownloadModal: React.FC<PdfDownloadModalProps> = ({
  isOpen,
  onClose,
  selectedPeriod,
}) => {
  const [selectedMode, setSelectedMode] = useState<'full' | 'tablero1' | 'tablero2'>('full');
  const [isGenerating, setIsGenerating] = useState(false);
  const [progressText, setProgressText] = useState<string>('');
  const [isDone, setIsDone] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  if (!isOpen) return null;

  const periodTitle = getPeriodLabel(selectedPeriod);

  const handleDownload = async () => {
    setIsGenerating(true);
    setErrorMessage(null);
    setIsDone(false);

    try {
      await generateDashboardPdf({
        mode: selectedMode,
        periodLabel: periodTitle,
        onProgress: (status) => setProgressText(status),
      });

      setIsDone(true);
      setTimeout(() => {
        setIsDone(false);
        onClose();
      }, 1600);
    } catch (err) {
      console.error('Error al generar PDF:', err);
      const detail = err instanceof Error ? err.message : String(err);
      setErrorMessage(
        `Detalle al procesar: ${detail}. Puede reintentar la descarga o utilizar el botón inferior "Imprimir con Navegador (Ctrl + P)" para guardarlo como PDF con los mismos colores.`
      );
    } finally {
      setIsGenerating(false);
    }
  };

  const handleNativePrint = () => {
    window.print();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={() => !isGenerating && onClose()}
    >
      <div
        className="bg-white rounded-3xl border border-slate-200 shadow-2xl max-w-xl w-full max-h-[92vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header con estilo Liverpool Magenta */}
        <div className="bg-gradient-to-r from-[#8A185B] via-[#7D1A56] to-[#661144] p-5 sm:p-6 text-white relative">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-[#E86C1D] flex items-center justify-center text-white shadow-md">
                <FileDown className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-serif-title font-bold text-lg sm:text-xl text-white">
                  Descargar Dashboard en PDF
                </h3>
                <p className="text-white/80 text-xs">
                  Exportación en alta resolución con colores corporativos exactos
                </p>
              </div>
            </div>

            {!isGenerating && (
              <button
                type="button"
                onClick={onClose}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <div className="mt-3 pt-3 border-t border-white/15 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-mono text-white/90">
              Periodo: <strong className="text-[#FFD6E8]">{periodTitle}</strong>
            </span>
            <span className="inline-flex items-center gap-1 text-emerald-300 bg-emerald-950/40 px-2.5 py-0.5 rounded-full border border-emerald-400/30 text-[11px] font-medium">
              <Sparkles className="w-3 h-3 text-[#E86C1D]" />
              <span>Calidad HD Retina (300 DPI)</span>
            </span>
          </div>
        </div>

        {/* Modal Body */}
        <div className="p-5 sm:p-6 overflow-y-auto space-y-5">
          {/* Garantía de Color y Calidad */}
          <div className="bg-[#FAF6F8] border border-[#8A185B]/20 rounded-2xl p-3.5 flex items-start gap-3">
            <Palette className="w-5 h-5 text-[#8A185B] shrink-0 mt-0.5" />
            <div className="text-xs space-y-1">
              <p className="font-serif-title font-bold text-slate-900">
                Ajuste Horizontal y Fidelidad Cromática 1:1
              </p>
              <p className="text-slate-600 leading-relaxed">
                Todas las columnas de la matriz (desde Sociedades y Contralor hasta Declaración, Contabilidad, Umbrales, KPI y Estatus) se ajustan automáticamente a lo ancho de la hoja apaisada, mostrándose completas y sin ningún recorte lateral.
              </p>
            </div>
          </div>

          {/* Selector de Modo de Exportación */}
          <div className="space-y-2.5">
            <label className="block text-xs font-serif-title font-bold text-slate-800 uppercase tracking-wide">
              Seleccione el contenido a incluir en el PDF:
            </label>

            <div className="grid grid-cols-1 gap-2.5">
              {/* Opción 1: Reporte Ejecutivo Completo */}
              <button
                type="button"
                disabled={isGenerating}
                onClick={() => setSelectedMode('full')}
                className={`w-full text-left p-3.5 rounded-2xl border-2 transition-all flex items-start gap-3.5 cursor-pointer ${
                  selectedMode === 'full'
                    ? 'border-[#8A185B] bg-[#FAF6F8] shadow-xs'
                    : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}
              >
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    selectedMode === 'full'
                      ? 'bg-[#8A185B] text-white'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  <Layers className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <span className="font-serif-title font-bold text-slate-900 text-sm">
                      Reporte Ejecutivo Completo (Recomendado)
                    </span>
                    <span className="bg-[#E86C1D] text-white text-[10px] font-mono font-bold px-2 py-0.5 rounded-full">
                      Todo en 1
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Página 1: Indicadores Macro + Tablero por Contralor. Páginas siguientes: Matriz detallada de Sociedades.
                  </p>
                </div>
              </button>

              {/* Opción 2: Solo Tablero 1 */}
              <button
                type="button"
                disabled={isGenerating}
                onClick={() => setSelectedMode('tablero1')}
                className={`w-full text-left p-3.5 rounded-2xl border-2 transition-all flex items-start gap-3.5 cursor-pointer ${
                  selectedMode === 'tablero1'
                    ? 'border-[#8A185B] bg-[#FAF6F8] shadow-xs'
                    : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}
              >
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    selectedMode === 'tablero1'
                      ? 'bg-[#8A185B] text-white'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  <Users className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <span className="font-serif-title font-bold text-slate-900 text-sm">
                      Solo Tablero 1: Por Contralor
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Resumen consolidado de los 7 contralores contables, sus importes y promedios KPI en una sola página.
                  </p>
                </div>
              </button>

              {/* Opción 3: Solo Tablero 2 */}
              <button
                type="button"
                disabled={isGenerating}
                onClick={() => setSelectedMode('tablero2')}
                className={`w-full text-left p-3.5 rounded-2xl border-2 transition-all flex items-start gap-3.5 cursor-pointer ${
                  selectedMode === 'tablero2'
                    ? 'border-[#8A185B] bg-[#FAF6F8] shadow-xs'
                    : 'border-slate-200 hover:border-slate-300 bg-white'
                }`}
              >
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    selectedMode === 'tablero2'
                      ? 'bg-[#8A185B] text-white'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  <Building2 className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <span className="font-serif-title font-bold text-slate-900 text-sm">
                      Solo Tablero 2: Matriz de Sociedades
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Matriz exhaustiva de sociedades completa con columnas de contabilidad, declaración, umbrales y estatus.
                  </p>
                </div>
              </button>
            </div>
          </div>

          {/* Feedback de Progreso / Error */}
          {isGenerating && (
            <div className="p-4 bg-[#FAF6F8] border border-[#8A185B]/30 rounded-2xl space-y-2 animate-in fade-in duration-200">
              <div className="flex items-center gap-2.5 text-[#8A185B] font-semibold text-xs sm:text-sm">
                <Loader2 className="w-4 h-4 animate-spin text-[#E86C1D]" />
                <span>{progressText || 'Procesando documento...'}</span>
              </div>
              <div className="w-full bg-slate-200 rounded-full h-1.5 overflow-hidden">
                <div className="bg-gradient-to-r from-[#8A185B] to-[#E86C1D] h-full w-full animate-pulse" />
              </div>
            </div>
          )}

          {isDone && (
            <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-2xl text-emerald-800 text-xs font-semibold flex items-center gap-2 animate-in fade-in duration-200">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>¡PDF descargado con éxito con calidad ejecutiva!</span>
            </div>
          )}

          {errorMessage && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-2xl text-red-700 text-xs font-medium">
              {errorMessage}
            </div>
          )}
        </div>

        {/* Footer del Modal */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleNativePrint}
            disabled={isGenerating}
            className="text-xs font-serif-title text-slate-600 hover:text-slate-900 flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Abrir cuadro de diálogo de impresión directa del navegador"
          >
            <Printer className="w-3.5 h-3.5 text-slate-500" />
            <span>Imprimir con Navegador (Ctrl + P)</span>
          </button>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              disabled={isGenerating}
              onClick={onClose}
              className="text-xs sm:text-sm font-semibold text-slate-600 hover:text-slate-800 px-4 py-2 rounded-xl transition-colors cursor-pointer"
            >
              Cerrar
            </button>

            <button
              type="button"
              disabled={isGenerating}
              onClick={handleDownload}
              className="bg-[#8A185B] hover:bg-[#7D1A56] text-white text-xs sm:text-sm font-serif-title font-bold px-5 py-2.5 rounded-xl shadow-md transition-all flex items-center gap-2 cursor-pointer active:scale-98 disabled:opacity-50"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-[#E86C1D]" />
                  <span>Generando PDF...</span>
                </>
              ) : (
                <>
                  <FileDown className="w-4 h-4 text-[#E86C1D]" />
                  <span>Descargar PDF</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
