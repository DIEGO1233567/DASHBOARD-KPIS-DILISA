import React, { useState } from 'react';
import { FileDown, Loader2, Check } from 'lucide-react';
import { exportKpiToPdf, PdfExportOptions } from '../utils/pdfExport';
import { useCurrencyUnit } from '../context/CurrencyUnitContext';

interface PdfExportButtonProps {
  elementId?: string;
  element?: HTMLElement | null;
  title: string;
  kpiSubtitle?: string;
  periodo?: string;
  filename?: string;
  className?: string;
  variant?: 'white' | 'primary' | 'subtle';
  size?: 'sm' | 'md';
  label?: string;
  onExport?: () => Promise<void> | void;
}

export const PdfExportButton: React.FC<PdfExportButtonProps> = ({
  elementId,
  element,
  title,
  kpiSubtitle,
  periodo,
  filename,
  className = '',
  variant = 'white',
  size = 'sm',
  label = 'PDF Dirección',
  onExport,
}) => {
  const { unit } = useCurrencyUnit();
  const [isExporting, setIsExporting] = useState<boolean>(false);
  const [isSuccess, setIsSuccess] = useState<boolean>(false);
  const [hasError, setHasError] = useState<boolean>(false);

  const handleExport = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isExporting) return;

    try {
      setIsExporting(true);
      setHasError(false);

      if (onExport) {
        await onExport();
      } else {
        await exportKpiToPdf({
          elementId,
          element,
          title,
          kpiSubtitle,
          periodo,
          unit,
          filename,
          orientation: 'landscape',
        });
      }

      setIsSuccess(true);
      setTimeout(() => setIsSuccess(false), 3000);
    } catch (err) {
      console.error('Error al exportar PDF:', err);
      setHasError(true);
      setTimeout(() => setHasError(false), 4000);
    } finally {
      setIsExporting(false);
    }
  };

  const unitDesc = unit === 'miles' ? 'Miles de pesos (K)' : 'Pesos exactos ($)';

  // Style variants
  let styleClasses = '';
  if (variant === 'white') {
    styleClasses =
      'bg-white text-[#8A185B] hover:bg-pink-50 border border-white/70 shadow-2xs hover:shadow-xs active:scale-95';
  } else if (variant === 'primary') {
    styleClasses =
      'bg-[#8A185B] text-white hover:bg-[#721049] border border-[#8A185B] shadow-2xs hover:shadow-xs active:scale-95';
  } else {
    styleClasses =
      'bg-pink-100/80 text-[#8A185B] hover:bg-pink-200 border border-pink-300 shadow-2xs active:scale-95';
  }

  const paddingClass = size === 'sm' ? 'px-3 py-1.5 text-xs' : 'px-4 py-2 text-xs sm:text-sm';

  return (
    <button
      type="button"
      onClick={handleExport}
      disabled={isExporting}
      className={`inline-flex items-center gap-1.5 rounded-lg font-black tracking-wide transition-all duration-200 cursor-pointer disabled:opacity-60 disabled:cursor-wait ${styleClasses} ${paddingClass} ${className}`}
      title={`Exportar a PDF para Dirección (${unitDesc})`}
    >
      {isExporting ? (
        <>
          <Loader2 className="w-3.5 h-3.5 animate-spin text-[#8A185B]" />
          <span>Generando PDF...</span>
        </>
      ) : isSuccess ? (
        <>
          <Check className="w-3.5 h-3.5 text-emerald-600 stroke-[3]" />
          <span className="text-emerald-700">¡PDF Listo!</span>
        </>
      ) : hasError ? (
        <span className="text-rose-600 font-bold">¡Reintentar PDF!</span>
      ) : (
        <>
          <FileDown className="w-3.5 h-3.5 text-[#8A185B]" />
          <span>{label}</span>
          <span className="text-[10px] font-semibold text-slate-500 hidden sm:inline">
            ({unit === 'miles' ? 'Miles' : 'Pesos'})
          </span>
        </>
      )}
    </button>
  );
};
