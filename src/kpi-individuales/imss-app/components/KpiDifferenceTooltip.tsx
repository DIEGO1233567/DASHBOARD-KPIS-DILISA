import React from 'react';
import { formatCurrency, getNumberColor } from '../data/imssData';

export type TooltipTheme = 'blanco' | 'excel' | 'magenta' | 'minimal';

interface KpiDifferenceTooltipProps {
  row: {
    soc?: number;
    nombreSociedad?: string;
    responsable?: string;
    totalPago: number;
    umbralMaximo: number;
    diferenciasReal: number;
    diferenciasKpi: number;
  };
  idx?: number;
  theme?: TooltipTheme;
  isFooter?: boolean;
  mode?: 'umbralOnly' | 'diferenciaOnly' | 'full';
}

export const KpiDifferenceTooltip: React.FC<KpiDifferenceTooltipProps> = ({
  row,
  idx = 0,
  theme = 'blanco',
  isFooter = false,
  mode = 'diferenciaOnly',
}) => {
  const isTop = idx < 3 && !isFooter;
  const positionClasses = isFooter
    ? 'bottom-full mb-2 right-1 font-normal'
    : isTop
    ? 'top-full mt-2 right-1 font-normal'
    : 'bottom-full mb-2 right-1 font-normal';

  const hoverVisibilityClasses =
    mode === 'umbralOnly'
      ? 'invisible group-hover/umbral:visible group-hover/umbralfoot:visible opacity-0 group-hover/umbral:opacity-100 group-hover/umbralfoot:opacity-100'
      : 'invisible group-hover/kpidif:visible group-hover/kpidiffoot:visible opacity-0 group-hover/kpidif:opacity-100 group-hover/kpidiffoot:opacity-100';

  const labelSoc = isFooter
    ? 'Total Consolidado'
    : row.soc
    ? `Soc. ${row.soc}`
    : row.responsable || 'Sociedad';

  const headerTitle =
    mode === 'umbralOnly'
      ? 'Cálculo de Umbral de Tolerancia'
      : mode === 'diferenciaOnly'
      ? 'Cálculo de Tolerancia y Diferencia'
      : 'Cálculo de Tolerancia y Diferencia';

  const showUmbralBlock = mode === 'umbralOnly' || mode === 'full';
  const showDiferenciaBlock = mode === 'diferenciaOnly' || mode === 'full';

  // Opción 1: Blanco Corporativo Ejecutivo Liverpool (Default)
  if (theme === 'blanco') {
    return (
      <div
        className={`${hoverVisibilityClasses} transition-all duration-200 absolute z-[100] pointer-events-none w-84 sm:w-96 text-left bg-white/98 text-slate-800 backdrop-blur-md p-4 rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.18)] border border-slate-200/90 ring-1 ring-black/5 font-sans text-xs ${positionClasses}`}
      >
        {/* Encabezado */}
        <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#E86C1D]" />
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#8A185B]">
              {headerTitle}
            </span>
          </div>
          <span className="text-[10px] font-mono text-slate-500 font-semibold bg-slate-100 px-2 py-0.5 rounded-md">
            {labelSoc}
          </span>
        </div>

        {/* Bloque 1: Umbral de diferencia */}
        {showUmbralBlock && (
          <div className={`bg-slate-50/90 border border-slate-200/70 rounded-xl p-2.5 ${showDiferenciaBlock ? 'mb-2' : ''}`}>
            <span className="text-[11px] font-semibold text-slate-600 block mb-1">
              Cuotas imss, sar e infonavit por 0.005%=umbral de diferencia
            </span>
            <div className="font-mono text-xs font-bold text-slate-900 flex items-center flex-wrap gap-1">
              <span>{formatCurrency(row.totalPago)}</span>
              <span className="text-slate-400 font-normal">×</span>
              <span className="text-[#8A185B]">0.005%</span>
              <span className="text-slate-400 font-normal">=</span>
              <span className="text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200/60">
                {formatCurrency(row.umbralMaximo)}
              </span>
            </div>
          </div>
        )}

        {/* Bloque 2: Diferencia Real */}
        {showDiferenciaBlock && (
          <div className="bg-slate-50/90 border border-slate-200/70 rounded-xl p-2.5">
            <span className="text-[11px] font-semibold text-slate-600 block mb-1">
              Total dif. ecc vs pago - umbral = diferencia real
            </span>
            <div className="font-mono text-xs font-bold flex items-center flex-wrap gap-1">
              <span className={getNumberColor(row.diferenciasReal)}>
                {formatCurrency(row.diferenciasReal)}
              </span>
              <span className="text-slate-400 font-normal">-</span>
              <span className="text-slate-900">{formatCurrency(row.umbralMaximo)}</span>
              <span className="text-slate-400 font-normal">=</span>
              <span
                className={`px-1.5 py-0.5 rounded border ${
                  row.diferenciasKpi < 0
                    ? 'text-red-700 bg-red-50 border-red-200/60'
                    : 'text-slate-900 bg-slate-100 border-slate-200/60'
                }`}
              >
                {formatCurrency(row.diferenciasKpi)}
              </span>
            </div>
          </div>
        )}
      </div>
    );
  }

  // Opción 2: Nota Excel / Clásico Post-it Contable
  if (theme === 'excel') {
    return (
      <div
        className={`${hoverVisibilityClasses} transition-all duration-200 absolute z-[100] pointer-events-none w-84 sm:w-96 text-left bg-[#FFFBEB] text-amber-950 p-4 rounded-xl shadow-2xl border-2 border-amber-300 ring-1 ring-amber-400/40 font-sans text-xs ${positionClasses}`}
      >
        <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-amber-200">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-xs bg-red-600" />
            <span className="text-[11px] font-bold uppercase tracking-wider text-amber-900 font-serif-title">
              {headerTitle}
            </span>
          </div>
          <span className="text-[10px] font-mono text-amber-800 font-bold bg-amber-200/70 px-2 py-0.5 rounded">
            {labelSoc}
          </span>
        </div>

        {/* Operación 1: Umbral */}
        {showUmbralBlock && (
          <div className={`bg-amber-100/70 border border-amber-200 rounded-lg p-2.5 ${showDiferenciaBlock ? 'mb-2' : ''}`}>
            <p className="text-[11px] font-semibold text-amber-900 mb-1">
              Cuotas imss, sar e infonavit por 0.005%=umbral de diferencia
            </p>
            <p className="font-mono text-xs font-bold text-amber-950">
              {formatCurrency(row.totalPago)} × 0.005% ={' '}
              <span className="text-emerald-800 underline decoration-emerald-400">
                {formatCurrency(row.umbralMaximo)}
              </span>
            </p>
          </div>
        )}

        {/* Operación 2: Total dif. ecc vs pago */}
        {showDiferenciaBlock && (
          <div className="bg-amber-100/70 border border-amber-200 rounded-lg p-2.5">
            <p className="text-[11px] font-semibold text-amber-900 mb-1">
              Total dif. ecc vs pago - umbral = diferencia real
            </p>
            <p className="font-mono text-xs font-bold text-amber-950">
              <span className={getNumberColor(row.diferenciasReal)}>
                {formatCurrency(row.diferenciasReal)}
              </span>
              {' - '}
              {formatCurrency(row.umbralMaximo)}
              {' = '}
              <span
                className={
                  row.diferenciasKpi < 0
                    ? 'text-red-700 underline decoration-red-400'
                    : 'text-amber-950'
                }
              >
                {formatCurrency(row.diferenciasKpi)}
              </span>
            </p>
          </div>
        )}
      </div>
    );
  }

  // Opción 3: Frambuesa Institucional Liverpool (Deep Plum / Borgoña)
  if (theme === 'magenta') {
    return (
      <div
        className={`${hoverVisibilityClasses} transition-all duration-200 absolute z-[100] pointer-events-none w-84 sm:w-96 text-left bg-gradient-to-br from-[#8A185B] via-[#75164E] to-[#590F3B] text-white p-4 rounded-2xl shadow-2xl border border-white/25 ring-1 ring-white/10 font-sans text-xs ${positionClasses}`}
      >
        <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-white/20">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#E86C1D]" />
            <span className="text-[11px] font-bold uppercase tracking-wider text-white">
              {headerTitle}
            </span>
          </div>
          <span className="text-[10px] font-mono text-white/90 bg-white/15 px-2 py-0.5 rounded-full font-semibold border border-white/20">
            {labelSoc}
          </span>
        </div>

        {/* Operación 1: Umbral */}
        {showUmbralBlock && (
          <div className={`bg-white/10 border border-white/15 rounded-xl p-2.5 backdrop-blur-xs ${showDiferenciaBlock ? 'mb-2' : ''}`}>
            <p className="text-[11px] text-white/90 font-medium mb-1">
              Cuotas imss, sar e infonavit por 0.005%=umbral de diferencia
            </p>
            <p className="font-mono text-xs font-bold text-amber-200">
              {formatCurrency(row.totalPago)} × 0.005% ={' '}
              <span className="text-white underline decoration-[#E86C1D]">
                {formatCurrency(row.umbralMaximo)}
              </span>
            </p>
          </div>
        )}

        {/* Operación 2: Total dif. ecc vs pago */}
        {showDiferenciaBlock && (
          <div className="bg-white/10 border border-white/15 rounded-xl p-2.5 backdrop-blur-xs">
            <p className="text-[11px] text-white/90 font-medium mb-1">
              Total dif. ecc vs pago - umbral = diferencia real
            </p>
            <p className="font-mono text-xs font-bold text-white">
              <span className={row.diferenciasReal < 0 ? 'text-red-300' : 'text-white'}>
                {formatCurrency(row.diferenciasReal)}
              </span>
              {' - '}
              {formatCurrency(row.umbralMaximo)}
              {' = '}
              <span
                className={
                  row.diferenciasKpi < 0 ? 'text-red-300 font-extrabold' : 'text-emerald-300 font-extrabold'
                }
              >
                {formatCurrency(row.diferenciasKpi)}
              </span>
            </p>
          </div>
        )}
      </div>
    );
  }

  // Opción 4: Pizarra Minimalista Ejecutivo (Slate Mate sin neones)
  return (
    <div
      className={`${hoverVisibilityClasses} transition-all duration-200 absolute z-[100] pointer-events-none w-84 sm:w-96 text-left bg-slate-900/95 text-slate-100 backdrop-blur-md p-4 rounded-2xl shadow-2xl border border-slate-700/80 font-sans text-xs ${positionClasses}`}
    >
      <div className="flex items-center justify-between pb-2 mb-2.5 border-b border-slate-800">
        <div className="flex items-center gap-1.5">
          <span className="w-1.5 h-1.5 rounded-full bg-[#E86C1D]" />
          <span className="text-[10px] font-bold tracking-wider uppercase text-slate-300">
            {headerTitle}
          </span>
        </div>
        <span className="text-[10px] font-mono text-slate-400 font-semibold bg-slate-800 px-2 py-0.5 rounded">
          {labelSoc}
        </span>
      </div>

      <div className="space-y-2">
        {showUmbralBlock && (
          <div className="bg-slate-800/70 border border-slate-700/60 rounded-xl p-2.5">
            <p className="text-[11px] font-medium text-slate-300 mb-1 leading-tight">
              Cuotas imss, sar e infonavit por 0.005%=umbral de diferencia
            </p>
            <p className="font-mono text-sky-300 font-bold text-xs">
              {formatCurrency(row.totalPago)} × 0.005% ={' '}
              <span className="text-emerald-400">{formatCurrency(row.umbralMaximo)}</span>
            </p>
          </div>
        )}

        {showDiferenciaBlock && (
          <div className="bg-slate-800/70 border border-slate-700/60 rounded-xl p-2.5">
            <p className="text-[11px] font-medium text-slate-300 mb-1 leading-tight">
              Total dif. ecc vs pago - umbral = diferencia real
            </p>
            <p className="font-mono text-xs font-bold text-slate-100">
              <span className={getNumberColor(row.diferenciasReal, true)}>
                {formatCurrency(row.diferenciasReal)}
              </span>
              {' - '}
              <span className="text-slate-300">{formatCurrency(row.umbralMaximo)}</span>
              {' = '}
              <span className={getNumberColor(row.diferenciasKpi, true)}>
                {formatCurrency(row.diferenciasKpi)}
              </span>
            </p>
          </div>
        )}
      </div>
    </div>
  );
};
