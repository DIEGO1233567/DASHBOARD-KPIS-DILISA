import React, { useState, useMemo } from 'react';
import {
  RESPONSABLE_SUMMARIES,
  TOTAL_GLOBAL,
  TotalGlobal,
  SocRecord,
  ResponsableSummary,
  PERIOD_OPTIONS,
  YEAR_OPTIONS,
  PeriodOption,
  getPeriodLabel,
  getPeriodFullTitle,
  computeResponsableSummaries,
  formatCurrency,
  formatKpi,
  getNumberColor,
  getKpiBadgeColor,
} from '../data/imssData';
import { FilterDropdown, FilterOption } from './FilterDropdown';
import { Calendar } from 'lucide-react';
import { KpiDifferenceTooltip } from './KpiDifferenceTooltip';

interface Tablero1Props {
  onSelectResponsable?: (responsable: string) => void;
  selectedResponsableFilter?: string | null;
  records?: SocRecord[];
  responsables?: ResponsableSummary[];
  totals?: TotalGlobal;
  selectedYears?: string[];
  onSelectYears?: (years: string[]) => void;
  yearOptions?: PeriodOption[];
  allowAllYears?: boolean;
  selectedPeriods?: string[];
  onSelectPeriods?: (periods: string[]) => void;
  periodOptions?: PeriodOption[];
  allowAllPeriods?: boolean;
}

export const Tablero1Responsables: React.FC<Tablero1Props> = ({
  onSelectResponsable,
  selectedResponsableFilter,
  records,
  responsables,
  totals = TOTAL_GLOBAL,
  selectedYears = ['2026'],
  onSelectYears,
  yearOptions = YEAR_OPTIONS,
  allowAllYears = false,
  selectedPeriods = ['b4'],
  onSelectPeriods,
  periodOptions = PERIOD_OPTIONS,
  allowAllPeriods = false,
}) => {
  const [selectedResps, setSelectedResps] = useState<string[]>(
    selectedResponsableFilter && selectedResponsableFilter !== 'all'
      ? [selectedResponsableFilter]
      : []
  );

  // Compute or use incoming dynamic summaries
  const effectiveSummaries = useMemo(() => {
    if (responsables) return responsables;
    if (records) return computeResponsableSummaries(records);
    return RESPONSABLE_SUMMARIES;
  }, [responsables, records]);

  // Prune any selected contralor that no longer exists in a newly loaded Excel dataset
  React.useEffect(() => {
    if (selectedResps.length > 0) {
      const validSet = new Set(effectiveSummaries.map((r) => r.responsable));
      const next = selectedResps.filter((name) => validSet.has(name));
      if (next.length !== selectedResps.length) {
        setSelectedResps(next);
      }
    }
  }, [effectiveSummaries, selectedResps]);

  // Options for custom filter matching the image (without dollar sign)
  const responsableOptions: FilterOption[] = useMemo(() => {
    return effectiveSummaries.map((r) => ({
      value: r.responsable,
      label: r.responsable,
      sublabel: `${r.countOfSoc} sociedades · Declaración: ${formatCurrency(r.totalPago)}`,
    })).sort((a, b) => a.label.localeCompare(b.label));
  }, [effectiveSummaries]);

  const filteredSummaries = useMemo(() => {
    if (selectedResps.length === 0) return effectiveSummaries;
    const selectedSet = new Set(selectedResps);
    return effectiveSummaries.filter((r) => selectedSet.has(r.responsable));
  }, [selectedResps, effectiveSummaries]);

  const filteredTotals = useMemo(() => {
    if (selectedResps.length === 0) {
      return {
        countOfSoc: totals.countOfSoc,
        totalPago: totals.totalPago,
        totalContabilidad: totals.totalContabilidad,
        salarioMinimo: totals.salarioMinimo,
        suspensionLaboral: totals.suspensionLaboral,
        diferenciasTemporales: totals.diferenciasTemporales,
        diferenciasReal: totals.diferenciasReal,
        umbralMaximo: totals.umbralMaximo,
        diferenciasKpi: totals.diferenciasKpi,
        avgKpi: totals.kpiPromedio,
      };
    }
    const reduced = filteredSummaries.reduce(
      (acc, r) => {
        acc.countOfSoc += r.countOfSoc;
        acc.totalPago += r.totalPago;
        acc.totalContabilidad += r.totalContabilidad;
        acc.salarioMinimo += (r.salarioMinimo || 0);
        acc.suspensionLaboral += (r.suspensionLaboral || 0);
        acc.diferenciasTemporales += (r.diferenciasTemporales || 0);
        acc.diferenciasReal += r.diferenciasReal;
        acc.umbralMaximo += r.umbralMaximo;
        acc.diferenciasKpi += r.diferenciasKpi;
        acc.weightedKpi += r.kpi * r.countOfSoc;
        return acc;
      },
      {
        countOfSoc: 0,
        totalPago: 0,
        totalContabilidad: 0,
        salarioMinimo: 0,
        suspensionLaboral: 0,
        diferenciasTemporales: 0,
        diferenciasReal: 0,
        umbralMaximo: 0,
        diferenciasKpi: 0,
        weightedKpi: 0,
      }
    );
    return {
      ...reduced,
      avgKpi: reduced.countOfSoc > 0 ? reduced.weightedKpi / reduced.countOfSoc : 0,
    };
  }, [filteredSummaries, selectedResps, totals]);

  const periodBadgeLabel = useMemo(() => {
    if (selectedPeriods.length === 0) return 'Todos los Periodos';
    if (selectedPeriods.length === 1) {
      return (
        periodOptions.find((p) => p.value === selectedPeriods[0])?.label ||
        getPeriodLabel(selectedPeriods[0])
      );
    }
    return `${selectedPeriods.length} Periodos`;
  }, [selectedPeriods, periodOptions]);

  return (
    <section id="tablero1" className="w-full space-y-4 scroll-mt-28">
      {/* Section Title Banner */}
      <div className="bg-[#8A185B] text-white rounded-2xl p-5 sm:p-6 shadow-md border-t-2 border-[#EBC2D7] border-b border-[#77154F]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="w-3.5 h-3.5 rounded-full bg-[#E86C1D] ring-4 ring-[#E86C1D]/25 shrink-0" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-serif-title font-bold text-xl sm:text-2xl tracking-wide uppercase text-white">
                  KPI CONCILIACIÓN POR CONTRALOR
                </h2>
                <span className="inline-block bg-[#E86C1D] text-white text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-full shadow-2xs">
                  {periodBadgeLabel}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="border border-white/30 bg-white/10 text-white font-serif-title text-sm px-4 py-1.5 rounded-full backdrop-blur-xs">
              {selectedResps.length === 0
                ? `Mostrando ${effectiveSummaries.length} Contralores`
                : selectedResps.length === 1
                ? '1 Contralor Filtrado'
                : `${selectedResps.length} Contralores Filtrados`}
            </span>
          </div>
        </div>

        {/* Filter bar placed BELOW the title: Año, Periodo & Contralor */}
        <div className="mt-4 pt-4 border-t border-white/20 flex flex-wrap items-end justify-between gap-3 no-pdf">
          <div className="flex flex-wrap items-end gap-3">
            {/* Filter 0: Año (Selección múltiple) */}
            <FilterDropdown
              title="Año"
              icon={<Calendar className="w-3.5 h-3.5 text-[#8A185B] shrink-0" />}
              options={yearOptions}
              multiple
              selectedValues={selectedYears}
              onSelectMultiple={(vals) => onSelectYears && onSelectYears(vals)}
              allowAll={allowAllYears}
              allLabel="Todos los Años"
              allCount={yearOptions.filter((y) => !y.disabled).length}
            />

            {/* Filter 1: Periodo (Selección múltiple) */}
            {onSelectPeriods && (
              <FilterDropdown
                title="Periodo"
                icon={<Calendar className="w-3.5 h-3.5 text-[#8A185B] shrink-0" />}
                options={periodOptions}
                multiple
                selectedValues={selectedPeriods}
                onSelectMultiple={(vals) => onSelectPeriods(vals)}
                allowAll={allowAllPeriods}
                allLabel="Todos los Periodos"
                allCount={periodOptions.filter((p) => !p.disabled).length}
              />
            )}

            {/* Filter 2: Contralor (Selección múltiple) */}
            <FilterDropdown
              title="Contralor"
              options={responsableOptions}
              multiple
              selectedValues={selectedResps}
              onSelectMultiple={(vals) => setSelectedResps(vals)}
              allLabel="Todos los Contralores"
              allCount={effectiveSummaries.length}
            />
          </div>

          {selectedResps.length > 0 && (
            <button
              onClick={() => setSelectedResps([])}
              className="text-xs text-white/85 hover:text-white underline font-serif-title pb-1 cursor-pointer"
            >
              Restablecer filtro (Ver todos)
            </button>
          )}
        </div>
      </div>

      {/* 
        Main Table 1: 
        - Color format matching image_18359ef7: #8A185B with top rose #EBC2D7, dark bottom #101010, subtle dividers #77154F
        - No dollar signs ($)
        - Negatives in red with parentheses, positives in black
      */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
        <div className="overflow-auto max-h-[560px] relative">
          <table className="w-full text-left border-separate border-spacing-0">
            <thead>
              {/* Primary Header Row with image_18359ef7 color format */}
              <tr className="bg-[#8A185B] text-white text-xs sm:text-sm font-serif-title font-bold uppercase tracking-wider">
                {/* 
                  FREEZE CORNER: Contralor
                */}
                <th
                  style={{ width: '260px', minWidth: '260px', maxWidth: '260px' }}
                  className="sticky top-0 left-0 z-40 bg-[#8A185B] py-4 px-5 text-left align-middle border-t-2 border-[#EBC2D7] border-b border-[#101010] border-r border-[#77154F]"
                >
                  Contralor
                </th>

                {/* All remaining headers with subtle column dividers and top/bottom borders from image */}
                <th className="sticky top-0 z-20 bg-[#8A185B] py-4 px-4 text-right min-w-[170px] align-middle border-t-2 border-[#EBC2D7] border-b border-[#101010] border-r border-[#77154F]">
                  DECLARACIÓN
                </th>
                <th className="sticky top-0 z-20 bg-[#8A185B] py-4 px-4 text-right min-w-[190px] border-t-2 border-[#EBC2D7] border-b border-[#101010] border-r border-[#77154F]">
                  TOTAL CONTABILIDAD (SAP)
                </th>
                <th className="sticky top-0 z-20 bg-[#8A185B] py-4 px-4 text-right min-w-[160px] border-t-2 border-[#EBC2D7] border-b border-[#101010] border-r border-[#77154F]">
                  SALARIO MINIMO
                </th>
                <th className="sticky top-0 z-20 bg-[#8A185B] py-4 px-4 text-right min-w-[170px] border-t-2 border-[#EBC2D7] border-b border-[#101010] border-r border-[#77154F]">
                  SUSPENSIÓN LABORAL
                </th>
                <th className="sticky top-0 z-20 bg-[#8A185B] py-4 px-4 text-right min-w-[180px] border-t-2 border-[#EBC2D7] border-b border-[#101010] border-r border-[#77154F]">
                  DIFERENCIAS TEMPORALES
                </th>
                <th className="sticky top-0 z-20 bg-[#8A185B] py-4 px-4 text-right min-w-[170px] border-t-2 border-[#EBC2D7] border-b border-[#101010] border-r border-[#77154F]">
                  TOTAL DIFERENCIAS REAL ECC VS PAGO
                </th>
                <th className="sticky top-0 z-20 bg-[#8A185B] py-4 px-4 text-right min-w-[170px] border-t-2 border-[#EBC2D7] border-b border-[#101010] border-r border-[#77154F]">
                  UMBRAL DE DIFERENCIAS MÁXIMAS
                </th>
                <th className="sticky top-0 z-20 bg-[#8A185B] py-4 px-4 text-center min-w-[120px] border-t-2 border-[#EBC2D7] border-b border-[#101010]">
                  KPI
                </th>
              </tr>
            </thead>
            <tbody>
              {filteredSummaries.map((r, idx) => {
                const rowBg = idx % 2 === 0 ? 'bg-white' : 'bg-[#FAF6F8]';
                const rowHover = 'group-hover:bg-[#F3E8EF]';

                return (
                  <tr
                    key={r.responsable}
                    onClick={() => onSelectResponsable && onSelectResponsable(r.responsable)}
                    className={`group transition-colors cursor-pointer hover:relative hover:z-40 ${rowBg}`}
                  >
                    {/* Frozen Cell: Responsable Contable */}
                    <td
                      style={{ width: '260px', minWidth: '260px', maxWidth: '260px' }}
                      className={`sticky left-0 z-30 py-3.5 px-5 font-semibold text-slate-950 text-sm sm:text-base ${rowBg} ${rowHover} transition-colors`}
                    >
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#8A185B] shrink-0" />
                        <span className="truncate">{r.responsable}</span>
                      </div>
                    </td>

                    {/* Total Pago - Positive in black */}
                    <td className={`py-3.5 px-4 text-right font-mono font-bold ${getNumberColor(r.totalPago)} text-sm sm:text-base tabular-nums ${rowBg} ${rowHover} transition-colors`}>
                      {formatCurrency(r.totalPago)}
                    </td>

                    {/* Total Contabilidad - Negatives in red with parentheses, positives in black */}
                    <td className={`py-3.5 px-4 text-right font-mono font-bold ${getNumberColor(r.totalContabilidad)} text-sm sm:text-base tabular-nums ${rowBg} ${rowHover} transition-colors`}>
                      {formatCurrency(r.totalContabilidad)}
                    </td>

                    {/* Salario Mínimo */}
                    <td className={`py-3.5 px-4 text-right font-mono font-bold ${getNumberColor(r.salarioMinimo)} text-sm sm:text-base tabular-nums ${rowBg} ${rowHover} transition-colors`}>
                      {r.salarioMinimo ? formatCurrency(r.salarioMinimo, true) : <span className="text-slate-400 font-normal">-</span>}
                    </td>

                    {/* Suspensión Laboral */}
                    <td className={`py-3.5 px-4 text-right font-mono font-bold ${getNumberColor(r.suspensionLaboral)} text-sm sm:text-base tabular-nums ${rowBg} ${rowHover} transition-colors`}>
                      {r.suspensionLaboral ? formatCurrency(r.suspensionLaboral, true) : <span className="text-slate-400 font-normal">-</span>}
                    </td>

                    {/* Diferencias Temporales */}
                    <td className={`py-3.5 px-4 text-right font-mono font-bold ${getNumberColor(r.diferenciasTemporales)} text-sm sm:text-base tabular-nums ${rowBg} ${rowHover} transition-colors`}>
                      {r.diferenciasTemporales ? formatCurrency(r.diferenciasTemporales, true) : <span className="text-slate-400 font-normal">-</span>}
                    </td>

                    {/* Diferencias Real - Negatives in red with parentheses, positives in black */}
                    <td
                      className={`py-3.5 px-4 text-right font-mono font-bold text-sm sm:text-base tabular-nums ${getNumberColor(r.diferenciasReal)} ${rowBg} ${rowHover} transition-colors`}
                    >
                      {formatCurrency(r.diferenciasReal)}
                    </td>

                    {/* Umbral Maximo - Comentario discreto con cálculo de umbral (primer comentario) */}
                    <td
                      className={`relative z-0 hover:z-50 group-hover/umbral:z-50 group/umbral py-3.5 px-4 text-right font-mono font-medium ${getNumberColor(r.umbralMaximo)} text-sm sm:text-base tabular-nums ${rowBg} ${rowHover} transition-colors cursor-help`}
                    >
                      {/* Excel-style discrete comment indicator */}
                      <span className="absolute top-0 right-0 w-0 h-0 border-t-[8px] border-l-[8px] border-t-[#8A185B]/70 border-l-transparent group-hover/umbral:border-t-[#E86C1D] transition-colors" />

                      <div className="flex items-center justify-end gap-1.5">
                        <span>{formatCurrency(r.umbralMaximo)}</span>
                      </div>

                      {/* Comentario discreto del primer cálculo: Cuotas imss, sar e infonavit por 0.005%=umbral de diferencia */}
                      <KpiDifferenceTooltip row={r} idx={idx} theme="blanco" mode="umbralOnly" />
                    </td>

                    {/* Average of KPI Badge */}
                    <td className={`py-3.5 px-4 text-center ${rowBg} ${rowHover} transition-colors`}>
                      <span
                        className={`inline-block px-3 py-1 rounded-full font-mono font-bold text-xs sm:text-sm ${getKpiBadgeColor(r.kpi)}`}
                      >
                        {formatKpi(r.kpi)}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>

            {/* Total Global Footer */}
            <tfoot className="bg-[#8A185B] text-white font-mono font-bold text-sm sm:text-base">
              <tr>
                <td
                  style={{ width: '260px', minWidth: '260px', maxWidth: '260px' }}
                  className="sticky bottom-0 left-0 z-40 bg-[#8A185B] py-4 px-5 text-left font-serif-title uppercase tracking-wider border-t-2 border-[#101010] border-r border-[#77154F] align-middle"
                >
                  Total
                </td>

                {/* Total Pago in white or red */}
                <td className={`sticky bottom-0 z-20 bg-[#8A185B] py-4 px-4 text-right tabular-nums ${getNumberColor(filteredTotals.totalPago, true)} border-t-2 border-[#101010] border-r border-[#77154F]`}>
                  {formatCurrency(filteredTotals.totalPago, true)}
                </td>
                {/* Total Contabilidad in red/rose on dark background */}
                <td className={`sticky bottom-0 z-20 bg-[#8A185B] py-4 px-4 text-right tabular-nums ${getNumberColor(filteredTotals.totalContabilidad, true)} border-t-2 border-[#101010] border-r border-[#77154F]`}>
                  {formatCurrency(filteredTotals.totalContabilidad, true)}
                </td>
                {/* Salario Mínimo Footer */}
                <td className={`sticky bottom-0 z-20 bg-[#8A185B] py-4 px-4 text-right tabular-nums ${getNumberColor(filteredTotals.salarioMinimo, true)} border-t-2 border-[#101010] border-r border-[#77154F]`}>
                  {filteredTotals.salarioMinimo ? formatCurrency(filteredTotals.salarioMinimo, true) : '-'}
                </td>
                {/* Suspensión Laboral Footer */}
                <td className={`sticky bottom-0 z-20 bg-[#8A185B] py-4 px-4 text-right tabular-nums ${getNumberColor(filteredTotals.suspensionLaboral, true)} border-t-2 border-[#101010] border-r border-[#77154F]`}>
                  {filteredTotals.suspensionLaboral ? formatCurrency(filteredTotals.suspensionLaboral, true) : '-'}
                </td>
                {/* Diferencias Temporales Footer */}
                <td className={`sticky bottom-0 z-20 bg-[#8A185B] py-4 px-4 text-right tabular-nums ${getNumberColor(filteredTotals.diferenciasTemporales, true)} border-t-2 border-[#101010] border-r border-[#77154F]`}>
                  {filteredTotals.diferenciasTemporales ? formatCurrency(filteredTotals.diferenciasTemporales, true) : '-'}
                </td>
                {/* Diferencias Real */}
                <td className={`sticky bottom-0 z-20 bg-[#8A185B] py-4 px-4 text-right tabular-nums ${getNumberColor(filteredTotals.diferenciasReal, true)} border-t-2 border-[#101010] border-r border-[#77154F]`}>
                  {formatCurrency(filteredTotals.diferenciasReal, true)}
                </td>
                {/* Umbral Maximo */}
                <td className={`relative group/umbralfoot sticky bottom-0 z-20 hover:z-50 group-hover/umbralfoot:z-50 bg-[#8A185B] py-4 px-4 text-right tabular-nums ${getNumberColor(filteredTotals.umbralMaximo, true)} border-t-2 border-[#101010] border-r border-[#77154F] cursor-help`}>
                  <span className="absolute top-0 right-0 w-0 h-0 border-t-[8px] border-l-[8px] border-t-white/60 border-l-transparent group-hover/umbralfoot:border-t-[#E86C1D] transition-colors" />
                  <span>{formatCurrency(filteredTotals.umbralMaximo, true)}</span>

                  {/* Comentario discreto consolidado del primer cálculo */}
                  <KpiDifferenceTooltip
                    row={{
                      totalPago: filteredTotals.totalPago,
                      umbralMaximo: filteredTotals.umbralMaximo,
                      diferenciasReal: filteredTotals.diferenciasReal,
                      diferenciasKpi: filteredTotals.diferenciasKpi,
                    }}
                    isFooter
                    theme="blanco"
                    mode="umbralOnly"
                  />
                </td>
                <td className="sticky bottom-0 z-20 bg-[#8A185B] py-4 px-4 text-center border-t-2 border-[#101010]">
                  <span className={`font-mono font-bold px-3.5 py-1 rounded-full text-sm inline-block ${getKpiBadgeColor(filteredTotals.avgKpi)}`}>
                    {formatKpi(filteredTotals.avgKpi)}
                  </span>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </section>
  );
};
