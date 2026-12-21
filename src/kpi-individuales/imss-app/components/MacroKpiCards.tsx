import React from 'react';
import { TOTAL_GLOBAL, TotalGlobal, formatCurrency, getNumberColor, getKpiBadgeColor, formatKpi } from '../data/imssData';

interface MacroKpiCardsProps {
  totals?: TotalGlobal;
}

export const MacroKpiCards: React.FC<MacroKpiCardsProps> = ({ totals = TOTAL_GLOBAL }) => {
  const t = totals;

  return (
    <div className="w-full grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
      {/* 1. Total Pago (ECC) */}
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-2xs hover:border-[#8A185B]/40 transition-colors flex flex-col justify-between min-h-[150px]">
        <div>
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="font-serif-title text-xs font-bold text-slate-500 uppercase tracking-wider">
              DECLARACIÓN (ECC)
            </span>
            <span className="text-[10px] font-sans font-bold text-[#8A185B] bg-[#8A185B]/10 px-2 py-0.5 rounded-full">
              {t.periodo}
            </span>
          </div>
          {/* Positive in black */}
          <div className={`text-2xl sm:text-[25px] xl:text-[27px] font-extrabold font-mono ${getNumberColor(t.totalPago)} tabular-nums tracking-tight my-1`}>
            {formatCurrency(t.totalPago)}
          </div>
        </div>
        <div className="pt-2.5 mt-2 border-t border-slate-100">
          <span className="text-xs text-slate-600 font-medium block">
            {t.countOfSoc} Sociedades del Grupo
          </span>
        </div>
      </div>

      {/* 2. Total Contabilidad (SAP) */}
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-2xs hover:border-slate-400/40 transition-colors flex flex-col justify-between min-h-[150px]">
        <div>
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="font-serif-title text-xs font-bold text-slate-500 uppercase tracking-wider">
              TOTAL CONTABILIDAD (SAP)
            </span>
          </div>
          {/* Negative in red and in parentheses */}
          <div className={`text-2xl sm:text-[25px] xl:text-[27px] font-extrabold font-mono ${getNumberColor(t.totalContabilidad)} tabular-nums tracking-tight my-1`}>
            {formatCurrency(t.totalContabilidad)}
          </div>
        </div>
        <div className="pt-2.5 mt-2 border-t border-slate-100">
          <span className="text-xs text-slate-600 font-medium block">
            Libro mayor conciliado
          </span>
        </div>
      </div>

      {/* 3. Diferencias Real ECC vs Pago */}
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-2xs hover:border-slate-300 transition-colors flex flex-col justify-between min-h-[150px]">
        <div>
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="font-serif-title text-xs font-bold text-slate-500 uppercase tracking-wider">
              DIFERENCIAS REAL ECC VS PAGO
            </span>
          </div>
          {/* Positive in black */}
          <div className={`text-2xl sm:text-[25px] xl:text-[27px] font-extrabold font-mono ${getNumberColor(t.diferenciasReal)} tabular-nums tracking-tight my-1`}>
            {formatCurrency(t.diferenciasReal)}
          </div>
        </div>
        <div className="pt-2.5 mt-2 border-t border-slate-100">
          <span className="text-xs text-slate-600 font-medium block">
            Dentro del Umbral ({formatCurrency(t.umbralMaximo)})
          </span>
        </div>
      </div>

      {/* 4. KPI Global */}
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-2xs hover:border-[#8A185B]/40 transition-colors flex flex-col justify-between min-h-[150px]">
        <div>
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="font-serif-title text-xs font-bold text-slate-500 uppercase tracking-wider">
              KPI GLOBAL
            </span>
            <span className="text-[10px] font-mono font-bold text-[#8A185B] bg-[#8A185B]/10 border border-[#8A185B]/20 px-1.5 py-0.5 rounded shrink-0">
              Meta: 3.5
            </span>
          </div>
          <div className="flex items-baseline gap-2 my-1">
            <span className={`text-2xl sm:text-[25px] xl:text-[27px] font-extrabold font-mono tracking-tight px-3 py-0.5 rounded-xl ${getKpiBadgeColor(t.kpiPromedio)}`}>
              {formatKpi(t.kpiPromedio)}
            </span>
            <span className="text-sm font-mono text-slate-400">/ 3.5</span>
          </div>
        </div>
        <div className="pt-2.5 mt-2 border-t border-slate-100">
          <span className="text-xs text-slate-600 font-medium block">
            Diferencias para KPI:{' '}
            <span className={`font-mono font-bold ${getNumberColor(t.diferenciasKpi)}`}>
              {formatCurrency(t.diferenciasKpi)}
            </span>
          </span>
        </div>
      </div>
    </div>
  );
};
