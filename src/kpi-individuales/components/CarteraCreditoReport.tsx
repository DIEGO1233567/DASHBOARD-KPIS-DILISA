import React, { useState } from 'react';
import {
  ArrowUp,
  LogIn,
  RefreshCw,
} from 'lucide-react';
import { CarteraCreditoMatriz, CarteraPeriodMode } from './CarteraCreditoMatriz';
import { PdfExportButton } from './PdfExportButton';
import { exportCarteraCreditoPdf } from '../utils/exportCarteraCreditoPdf';
import { useCurrencyUnit } from '../context/CurrencyUnitContext';
import { useOperativosSheets } from '../hooks/useOperativosSheets';

interface CarteraCreditoReportProps {
  className?: string;
  rubroNumero?: number;
  totalRubros?: number;
}

export const CarteraCreditoReport: React.FC<CarteraCreditoReportProps> = ({
  className = '',
  rubroNumero = 1,
}) => {
  const { unit } = useCurrencyUnit();
  const {
    credito,
    isSyncing,
    needsAuth,
    syncError,
    refreshFromSheets,
    connectGoogleAndSync,
  } = useOperativosSheets(true);

  const [activePeriod, setActivePeriod] = useState<CarteraPeriodMode | undefined>(undefined);
  const resolvedPeriod: CarteraPeriodMode =
    activePeriod ||
    (credito?.availableMonths?.length
      ? credito.availableMonths[credito.availableMonths.length - 1]
      : 'septiembre');

  const handleExportPdf = () => {
    exportCarteraCreditoPdf({
      period: resolvedPeriod,
      year: credito?.availableYears?.[0] || '2026',
      responsable: credito?.responsable || 'MIGUEL PUEBLA',
      area: credito?.area || 'NEGOCIOS FINANCIEROS',
      sociedad: credito?.sociedad,
      rows: credito?.rows,
      kpisByMonth: credito?.kpisByMonth,
      availableMonths: credito?.availableMonths,
      umbralInfo: credito?.umbralInfo,
      unit,
      filename: 'Liverpool_KPI_Cartera_Credito_Direccion',
    });
  };

  const handleScrollToTop = () => {
    const el = document.getElementById('reporte-indice-general');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  return (
    <section 
      className={`bg-white rounded-2xl border-2 border-[#8A185B]/30 shadow-xl overflow-hidden mt-8 scroll-mt-28 ${className}`} 
      id="rubro-cartera-credito"
    >
      {/* ========================================================================= */}
      {/* Encabezado Principal en Rosa Mexicano Profundo (#8A185B)                  */}
      {/* ========================================================================= */}
      <div className="px-6 py-5 bg-gradient-to-r from-[#8A185B] via-[#7D1A56] to-[#661144] text-white border-b-2 border-[#E86C1D] flex flex-col md:flex-row md:items-center md:justify-between gap-4 shadow-md">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-[#661144] text-white flex items-center justify-center font-black text-xl shadow-md border-2 border-white/40 shrink-0">
            {rubroNumero}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-2xl sm:text-3xl font-black text-white tracking-wider drop-shadow-md border-b-2 border-[#E86C1D] pb-0.5 uppercase">
                KPI CARTERA DE CRÉDITO
              </h2>
            </div>
          </div>
        </div>

        {/* Acciones: Sincronizar Sheets, PDF Dirección y Volver al Índice */}
        <div className="flex items-center gap-2.5 flex-wrap">
          {needsAuth ? (
            <button
              type="button"
              onClick={() => void connectGoogleAndSync()}
              disabled={isSyncing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black bg-amber-500 hover:bg-amber-400 text-slate-950 border border-amber-300 transition-all shadow-2xs cursor-pointer active:scale-95 disabled:opacity-60"
            >
              <LogIn className="w-3.5 h-3.5" />
              Conectar Google Sheets
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void refreshFromSheets()}
              disabled={isSyncing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold bg-white/15 hover:bg-white/25 text-white border border-white/30 transition-all shadow-2xs cursor-pointer active:scale-95 disabled:opacity-60"
              title="Actualizar Cartera de Crédito desde Google Sheets (hoja CREDITO)"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              {isSyncing ? 'Sincronizando...' : 'Actualizar Sheets'}
            </button>
          )}

          <PdfExportButton
            elementId="rubro-cartera-credito"
            title="KPI CARTERA DE CRÉDITO"
            kpiSubtitle="Conciliación Sistema de Crédito vs Contabilidad (SAP)"
            periodo={resolvedPeriod === 'todos' ? `Acumulado ${credito?.availableYears?.[0] || '2026'}` : `${resolvedPeriod.toUpperCase()} ${credito?.availableYears?.[0] || '2026'}`}
            filename="Liverpool_KPI_Cartera_Credito_Direccion"
            onExport={handleExportPdf}
          />

          <button
            type="button"
            onClick={handleScrollToTop}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-black bg-white/15 hover:bg-white/25 text-white border border-white/30 transition-all shadow-2xs cursor-pointer active:scale-95"
            title="Volver al Índice General"
          >
            <ArrowUp className="w-3.5 h-3.5" />
            Volver al Índice
          </button>
        </div>
      </div>

      {syncError && !credito && (
        <div className="mx-6 mt-5 px-4 py-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold">
          {syncError}
        </div>
      )}

      {/* ========================================================================= */}
      {/* CUERPO: CONCILIACIÓN SISTEMA DE CRÉDITO VS CONTABILIDAD (SAP)             */}
      {/* ========================================================================= */}
      <div className="p-6 sm:p-8 space-y-8 bg-white font-sans">
        {/* MATRIZ DE CONCILIACIÓN SISTEMA DE CRÉDITO VS CONTABILIDAD (SAP) */}
        <CarteraCreditoMatriz 
          activePeriod={resolvedPeriod}
          onPeriodChange={setActivePeriod}
          sheetData={credito}
        />
      </div>
    </section>
  );
};
