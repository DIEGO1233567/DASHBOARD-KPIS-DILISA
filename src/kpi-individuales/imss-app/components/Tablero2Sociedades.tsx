import React, { useState, useMemo } from 'react';
import {
  SOC_RECORDS,
  TOTAL_GLOBAL,
  SocRecord,
  PERIOD_OPTIONS,
  YEAR_OPTIONS,
  PeriodOption,
  getPeriodLabel,
  getPeriodFullTitle,
  formatCurrency,
  formatKpi,
  getNumberColor,
  getKpiBadgeColor,
} from '../data/imssData';
import { ArrowUpDown, RotateCcw, Calendar, ClipboardPenLine } from 'lucide-react';
import { FilterDropdown, FilterOption } from './FilterDropdown';
import { KpiDifferenceTooltip } from './KpiDifferenceTooltip';
import { BitacoraModal } from './BitacoraModal';
import { getStoredBitacora, BitacoraEntry } from '../data/bitacoraStorage';

interface Tablero2Props {
  onSelectSoc: (soc: SocRecord) => void;
  filterByResponsable?: string | null;
  onClearResponsableFilter?: () => void;
  records?: SocRecord[];
  selectedYears?: string[];
  onSelectYears?: (years: string[]) => void;
  yearOptions?: PeriodOption[];
  allowAllYears?: boolean;
  selectedPeriods?: string[];
  onSelectPeriods?: (periods: string[]) => void;
  periodOptions?: PeriodOption[];
  allowAllPeriods?: boolean;
}

type SortField =
  | 'soc'
  | 'nombreSociedad'
  | 'responsable'
  | 'estatus'
  | 'totalPago'
  | 'totalContabilidad'
  | 'salarioMinimo'
  | 'suspensionLaboral'
  | 'diferenciasTemporales'
  | 'diferenciasReal'
  | 'umbralMaximo'
  | 'diferenciasKpi'
  | 'kpi';

export const Tablero2Sociedades: React.FC<Tablero2Props> = ({
  onSelectSoc,
  filterByResponsable,
  onClearResponsableFilter,
  records,
  selectedYears = ['2026'],
  onSelectYears,
  yearOptions = YEAR_OPTIONS,
  allowAllYears = false,
  selectedPeriods = ['b4'],
  onSelectPeriods,
  periodOptions = PERIOD_OPTIONS,
  allowAllPeriods = false,
}) => {
  const effectiveRecords = records || SOC_RECORDS;
  const [selectedSocFilters, setSelectedSocFilters] = useState<string[]>([]);
  const [selectedContralores, setSelectedContralores] = useState<string[]>(
    filterByResponsable && filterByResponsable !== 'all'
      ? [filterByResponsable]
      : []
  );

  const [sortField, setSortField] = useState<SortField>('soc');
  const [sortAsc, setSortAsc] = useState<boolean>(true);

  // Estado para modal de bitácora y sincronización de justificaciones
  const [bitacoraModalSoc, setBitacoraModalSoc] = useState<SocRecord | null>(null);
  const [bitacoraEntries, setBitacoraEntries] = useState<BitacoraEntry[]>(() => getStoredBitacora());

  const refreshBitacora = () => {
    setBitacoraEntries(getStoredBitacora());
  };

  React.useEffect(() => {
    const handleStorage = () => refreshBitacora();
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const getSocietyJustifications = (socNum: number) => {
    return bitacoraEntries.filter((e) => e.soc === socNum);
  };

  // Sync if filter prop changes
  React.useEffect(() => {
    if (filterByResponsable) {
      setSelectedContralores([filterByResponsable]);
    } else if (filterByResponsable === null) {
      setSelectedContralores([]);
    }
  }, [filterByResponsable]);

  // Reset/prune local filters safely if values no longer exist in a newly loaded Excel dataset
  React.useEffect(() => {
    if (selectedSocFilters.length > 0) {
      const validSocs = new Set(effectiveRecords.map((r) => r.soc.toString()));
      const next = selectedSocFilters.filter((s) => validSocs.has(s));
      if (next.length !== selectedSocFilters.length) {
        setSelectedSocFilters(next);
      }
    }
    if (selectedContralores.length > 0) {
      const validContralores = new Set(effectiveRecords.map((r) => r.responsable));
      const next = selectedContralores.filter((c) => validContralores.has(c));
      if (next.length !== selectedContralores.length) {
        setSelectedContralores(next);
      }
    }
  }, [effectiveRecords, selectedSocFilters, selectedContralores]);

  // Options for Contralor filter
  const contralorOptions: FilterOption[] = useMemo(() => {
    const uniqueContralores = Array.from(new Set(effectiveRecords.map((r) => r.responsable))).sort();
    return uniqueContralores.map((c) => {
      const count = effectiveRecords.filter((r) => r.responsable === c).length;
      return {
        value: c,
        label: c,
        sublabel: `${count} sociedades asignadas`,
      };
    });
  }, [effectiveRecords]);

  // Options for Sociedad filter deduplicated by soc number regardless of periods available
  const sociedadOptions: FilterOption[] = useMemo(() => {
    const map = new Map<
      number,
      { soc: number; nombreSociedad: string; responsable: string; totalPago: number }
    >();
    effectiveRecords.forEach((s) => {
      const existing = map.get(s.soc);
      if (!existing) {
        map.set(s.soc, {
          soc: s.soc,
          nombreSociedad: s.nombreSociedad || '',
          responsable: s.responsable,
          totalPago: s.totalPago,
        });
      } else {
        if (!existing.nombreSociedad && s.nombreSociedad) {
          existing.nombreSociedad = s.nombreSociedad;
        }
        if (!existing.responsable && s.responsable) {
          existing.responsable = s.responsable;
        }
        existing.totalPago += s.totalPago;
      }
    });

    return Array.from(map.values())
      .sort((a, b) => a.soc - b.soc)
      .map((s) => ({
        value: s.soc.toString(),
        label: s.nombreSociedad ? `SOC ${s.soc} - ${s.nombreSociedad}` : `SOC ${s.soc}`,
        sublabel: `Contralor: ${s.responsable} · Declaración: ${formatCurrency(s.totalPago)}`,
      }));
  }, [effectiveRecords]);

  // Filter records by Sociedad and Contralor (multi-select)
  const filteredRecords = useMemo(() => {
    const selectedSocSet = new Set(selectedSocFilters);
    const selectedContralorSet = new Set(selectedContralores);
    return effectiveRecords.filter((item) => {
      const matchSocFilter =
        selectedSocFilters.length === 0 || selectedSocSet.has(item.soc.toString());
      const matchContralor =
        selectedContralores.length === 0 || selectedContralorSet.has(item.responsable);

      return matchSocFilter && matchContralor;
    });
  }, [effectiveRecords, selectedSocFilters, selectedContralores]);

  const sortedRecords = useMemo(() => {
    return [...filteredRecords].sort((a, b) => {
      const aVal = a[sortField] ?? '';
      const bVal = b[sortField] ?? '';
      if (typeof aVal === 'string') {
        return sortAsc
          ? (aVal as string).localeCompare(bVal as string)
          : (bVal as string).localeCompare(aVal as string);
      }
      return sortAsc ? (aVal as number) - (bVal as number) : (bVal as number) - (aVal as number);
    });
  }, [filteredRecords, sortField, sortAsc]);

  // Ajuste del ancho de columnas tomando como límite exacto el texto de su contenido
  const col1Width = useMemo(() => {
    let maxChars = 'Soc / Razón Social'.length;
    for (const r of effectiveRecords) {
      const name = r.nombreSociedad || '';
      if (name.length > maxChars) maxChars = name.length;
    }
    // Ajustado al texto de la razón social más extensa (con padding y badge de SOC)
    return Math.min(300, Math.max(220, Math.round(maxChars * 7.0 + 26)));
  }, [effectiveRecords]);

  const col2Width = useMemo(() => {
    let maxChars = 'Contralor'.length;
    for (const r of effectiveRecords) {
      const resp = r.responsable || '';
      if (resp.length > maxChars) maxChars = resp.length;
    }
    // Ajustado al texto del nombre de contralor más extenso (con icono de bala y padding)
    return Math.min(180, Math.max(130, Math.round(maxChars * 7.2 + 32)));
  }, [effectiveRecords]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(field === 'soc' || field === 'nombreSociedad' || field === 'responsable');
    }
  };

  const filteredTotals = useMemo(() => {
    const isDefaultUntouched =
      effectiveRecords === SOC_RECORDS &&
      selectedSocFilters.length === 0 &&
      selectedContralores.length === 0;

    if (isDefaultUntouched) {
      return {
        totalPago: TOTAL_GLOBAL.totalPago,
        totalContabilidad: TOTAL_GLOBAL.totalContabilidad,
        salarioMinimo: TOTAL_GLOBAL.salarioMinimo,
        suspensionLaboral: TOTAL_GLOBAL.suspensionLaboral,
        diferenciasTemporales: TOTAL_GLOBAL.diferenciasTemporales,
        diferenciasReal: TOTAL_GLOBAL.diferenciasReal,
        umbralMaximo: TOTAL_GLOBAL.umbralMaximo,
        diferenciasKpi: TOTAL_GLOBAL.diferenciasKpi,
        sumKpi: TOTAL_GLOBAL.sumKpi,
        avgKpi: TOTAL_GLOBAL.kpiPromedio,
      };
    }
    const reduced = filteredRecords.reduce(
      (acc, r) => {
        acc.totalPago += r.totalPago;
        acc.totalContabilidad += r.totalContabilidad;
        acc.salarioMinimo += (r.salarioMinimo || 0);
        acc.suspensionLaboral += (r.suspensionLaboral || 0);
        acc.diferenciasTemporales += (r.diferenciasTemporales || 0);
        acc.diferenciasReal += r.diferenciasReal;
        acc.umbralMaximo += r.umbralMaximo;
        acc.diferenciasKpi += r.diferenciasKpi;
        acc.sumKpi += r.kpi;
        return acc;
      },
      {
        totalPago: 0,
        totalContabilidad: 0,
        salarioMinimo: 0,
        suspensionLaboral: 0,
        diferenciasTemporales: 0,
        diferenciasReal: 0,
        umbralMaximo: 0,
        diferenciasKpi: 0,
        sumKpi: 0,
      }
    );
    return {
      ...reduced,
      sumKpi: Number(reduced.sumKpi.toFixed(1)),
      avgKpi: filteredRecords.length > 0 ? reduced.sumKpi / filteredRecords.length : 0,
    };
  }, [effectiveRecords, filteredRecords, selectedSocFilters, selectedContralores]);

  const justifiedCount = useMemo(() => {
    const socsWithLog = new Set(bitacoraEntries.map((e) => e.soc));
    return filteredRecords.filter((r) => socsWithLog.has(r.soc)).length;
  }, [filteredRecords, bitacoraEntries]);

  const handleResetFilters = () => {
    setSelectedSocFilters([]);
    setSelectedContralores([]);
    if (onClearResponsableFilter) onClearResponsableFilter();
  };

  const hasActiveFilters = selectedSocFilters.length > 0 || selectedContralores.length > 0;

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

  const modalPeriodStr =
    selectedPeriods.length === 0
      ? 'all'
      : selectedPeriods.length === 1
      ? selectedPeriods[0]
      : `${selectedPeriods.length} Periodos`;

  return (
    <section id="tablero2" className="w-full space-y-4 scroll-mt-28">
      {/* Section Title Banner */}
      <div className="bg-[#8A185B] text-white rounded-2xl p-5 sm:p-6 shadow-md border-t-2 border-[#EBC2D7] border-b border-[#77154F]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="w-3.5 h-3.5 rounded-full bg-[#E86C1D] ring-4 ring-[#E86C1D]/25 shrink-0" />
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-serif-title font-bold text-xl sm:text-2xl tracking-wide uppercase text-white">
                  KPI CONCILIACIÓN DETALLADA POR SOCIEDADES
                </h2>
                <span className="inline-block bg-[#E86C1D] text-white text-[11px] font-mono font-bold px-2.5 py-0.5 rounded-full shadow-2xs">
                  {periodBadgeLabel}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* 
          Filters Bar:
          - Filtro de Año (múltiple)
          - Filtro de Periodo (múltiple)
          - Filtro de Sociedad
          - Filtro de Contralor (múltiple)
        */}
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

            {/* Filter 2: Sociedad (Selección múltiple) */}
            <FilterDropdown
              title="Sociedad"
              options={sociedadOptions}
              multiple
              selectedValues={selectedSocFilters}
              onSelectMultiple={(vals) => setSelectedSocFilters(vals)}
              allLabel="Todas las Sociedades"
              allCount={sociedadOptions.length}
            />

            {/* Filter 3: Contralor (Selección múltiple) */}
            <FilterDropdown
              title="Contralor"
              options={contralorOptions}
              multiple
              selectedValues={selectedContralores}
              onSelectMultiple={(vals) => {
                setSelectedContralores(vals);
                if (onClearResponsableFilter && vals.length === 0) {
                  onClearResponsableFilter();
                }
              }}
              allLabel="Todos los Contralores"
              allCount={contralorOptions.length}
            />

            {/* Reset button */}
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="mb-1 flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-white hover:text-[#FFD6E8] bg-white/15 hover:bg-white/25 border border-white/20 px-3 py-2 rounded-xl transition-all cursor-pointer shadow-2xs"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restablecer Filtros</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* 
        Main Table 2: 
        - Color format matching image_18359ef7: #8A185B with top rose #EBC2D7, dark bottom #101010, subtle dividers #77154F
        - No dollar symbols ($)
        - Negatives in red with parentheses, positives in black
      */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm overflow-hidden">
        <div className="overflow-auto max-h-[720px] relative">
          <table className="w-full text-left border-separate border-spacing-0">
            <thead>
              <tr className="bg-[#8A185B] text-white text-xs sm:text-sm font-serif-title font-bold uppercase tracking-wider">
                {/* 
                  FREEZE CORNER 1: Soc / Razón Social
                */}
                <th
                  onClick={() => handleSort('soc')}
                  style={{ width: `${col1Width}px`, minWidth: `${col1Width}px`, maxWidth: `${col1Width}px` }}
                  className="sticky top-0 left-0 z-40 bg-[#8A185B] py-4 px-4 text-left cursor-pointer hover:bg-[#7D1A56] transition-colors align-middle border-t-2 border-[#EBC2D7] border-b border-[#101010] border-r border-[#77154F]"
                >
                  <div className="flex items-center gap-1.5 whitespace-nowrap">
                    <span>Soc / Razón Social</span>
                    <ArrowUpDown className="w-3.5 h-3.5 text-[#EBC2D7]" />
                  </div>
                </th>

                {/* 
                  Columna Contralor: Desplazable horizontalmente como Declaración
                */}
                <th
                  onClick={() => handleSort('responsable')}
                  style={{ width: `${col2Width}px`, minWidth: `${col2Width}px`, maxWidth: `${col2Width}px` }}
                  className="sticky top-0 z-20 bg-[#8A185B] py-4 px-3.5 text-left cursor-pointer hover:bg-[#7D1A56] transition-colors border-t-2 border-[#EBC2D7] border-b border-[#101010] border-r border-[#77154F]"
                >
                  <div className="flex items-center gap-1.5 whitespace-nowrap">
                    <span>Contralor</span>
                    <ArrowUpDown className="w-3.5 h-3.5 text-[#EBC2D7]" />
                  </div>
                </th>

                {/* All remaining headers without ($) */}
                <th
                  onClick={() => handleSort('totalPago')}
                  className="sticky top-0 z-20 bg-[#8A185B] py-4 px-4 text-right min-w-[170px] cursor-pointer hover:bg-[#7D1A56] transition-colors border-t-2 border-[#EBC2D7] border-b border-[#101010] border-r border-[#77154F]"
                >
                  <div className="flex items-center justify-end gap-1.5">
                    <span>DECLARACIÓN</span>
                    <ArrowUpDown className="w-3.5 h-3.5 text-[#EBC2D7]" />
                  </div>
                </th>

                <th
                  onClick={() => handleSort('totalContabilidad')}
                  className="sticky top-0 z-20 bg-[#8A185B] py-4 px-4 text-right min-w-[190px] cursor-pointer hover:bg-[#7D1A56] transition-colors border-t-2 border-[#EBC2D7] border-b border-[#101010] border-r border-[#77154F]"
                >
                  <div className="flex items-center justify-end gap-1.5">
                    <span>TOTAL CONTABILIDAD (SAP)</span>
                    <ArrowUpDown className="w-3.5 h-3.5 text-[#EBC2D7]" />
                  </div>
                </th>

                <th
                  onClick={() => handleSort('salarioMinimo')}
                  className="sticky top-0 z-20 bg-[#8A185B] py-4 px-4 text-right min-w-[160px] cursor-pointer hover:bg-[#7D1A56] transition-colors border-t-2 border-[#EBC2D7] border-b border-[#101010] border-r border-[#77154F]"
                >
                  <div className="flex items-center justify-end gap-1.5">
                    <span>SALARIO MINIMO</span>
                    <ArrowUpDown className="w-3.5 h-3.5 text-[#EBC2D7]" />
                  </div>
                </th>

                <th
                  onClick={() => handleSort('suspensionLaboral')}
                  className="sticky top-0 z-20 bg-[#8A185B] py-4 px-4 text-right min-w-[170px] cursor-pointer hover:bg-[#7D1A56] transition-colors border-t-2 border-[#EBC2D7] border-b border-[#101010] border-r border-[#77154F]"
                >
                  <div className="flex items-center justify-end gap-1.5">
                    <span>SUSPENSIÓN LABORAL</span>
                    <ArrowUpDown className="w-3.5 h-3.5 text-[#EBC2D7]" />
                  </div>
                </th>

                <th
                  onClick={() => handleSort('diferenciasTemporales')}
                  className="sticky top-0 z-20 bg-[#8A185B] py-4 px-4 text-right min-w-[180px] cursor-pointer hover:bg-[#7D1A56] transition-colors border-t-2 border-[#EBC2D7] border-b border-[#101010] border-r border-[#77154F]"
                >
                  <div className="flex items-center justify-end gap-1.5">
                    <span>DIFERENCIAS TEMPORALES</span>
                    <ArrowUpDown className="w-3.5 h-3.5 text-[#EBC2D7]" />
                  </div>
                </th>

                <th
                  onClick={() => handleSort('diferenciasReal')}
                  className="sticky top-0 z-20 bg-[#8A185B] py-4 px-4 text-right min-w-[170px] cursor-pointer hover:bg-[#7D1A56] transition-colors border-t-2 border-[#EBC2D7] border-b border-[#101010] border-r border-[#77154F]"
                >
                  <div className="flex items-center justify-end gap-1.5">
                    <span>TOTAL DIFERENCIAS REAL ECC VS PAGO</span>
                    <ArrowUpDown className="w-3.5 h-3.5 text-[#EBC2D7]" />
                  </div>
                </th>

                <th
                  onClick={() => handleSort('umbralMaximo')}
                  className="sticky top-0 z-20 bg-[#8A185B] py-4 px-4 text-right min-w-[160px] cursor-pointer hover:bg-[#7D1A56] transition-colors border-t-2 border-[#EBC2D7] border-b border-[#101010] border-r border-[#77154F]"
                >
                  <div className="flex items-center justify-end gap-1.5">
                    <span>UMBRAL DE DIFERENCIAS MÁXIMAS</span>
                    <ArrowUpDown className="w-3.5 h-3.5 text-[#EBC2D7]" />
                  </div>
                </th>

                <th
                  onClick={() => handleSort('kpi')}
                  className="sticky top-0 z-20 bg-[#8A185B] py-4 px-3 text-center min-w-[120px] cursor-pointer hover:bg-[#7D1A56] transition-colors border-t-2 border-[#EBC2D7] border-b border-[#101010] border-r border-[#77154F]"
                >
                  <div className="flex items-center justify-center gap-1.5">
                    <span>KPI</span>
                    <ArrowUpDown className="w-3.5 h-3.5 text-[#EBC2D7]" />
                  </div>
                </th>

                {/* ESTATUS al final a la derecha de KPI */}
                <th
                  onClick={() => handleSort('estatus')}
                  className="sticky top-0 z-20 bg-[#8A185B] py-4 px-4 text-left min-w-[220px] cursor-pointer hover:bg-[#7D1A56] transition-colors border-t-2 border-[#EBC2D7] border-b border-[#101010] border-r border-[#77154F]"
                >
                  <div className="flex items-center gap-1.5 whitespace-nowrap">
                    <span>ESTATUS</span>
                    <ArrowUpDown className="w-3.5 h-3.5 text-[#EBC2D7]" />
                  </div>
                </th>

                {/* BITÁCORA - Columna a la derecha de Estatus (oculta en PDF) */}
                <th
                  className="no-pdf no-print sticky top-0 z-20 bg-[#8A185B] py-4 px-4 text-center min-w-[170px] border-t-2 border-[#EBC2D7] border-b border-[#101010]"
                >
                  <div className="flex items-center justify-center gap-1.5 whitespace-nowrap">
                    <ClipboardPenLine className="w-3.5 h-3.5 text-[#EBC2D7]" />
                    <span>BITÁCORA</span>
                  </div>
                </th>
              </tr>
            </thead>

            {/* Table Body */}
            <tbody>
              {sortedRecords.length === 0 ? (
                <tr>
                  <td colSpan={12} className="py-12 text-center text-slate-500 font-medium">
                    No se encontraron sociedades con los filtros aplicados.
                  </td>
                </tr>
              ) : (
                sortedRecords.map((row, idx) => {
                  const rowBg = idx % 2 === 0 ? 'bg-white' : 'bg-[#FAF6F8]';
                  const rowHover = 'group-hover:bg-[#F3E8EF]';

                  return (
                    <tr
                      key={`${row.soc}-${idx}`}
                      onClick={() => onSelectSoc(row)}
                      className={`group transition-colors cursor-pointer hover:relative hover:z-40 ${rowBg}`}
                    >
                      {/* Frozen Column 1: Nombre de Sociedad */}
                      <td
                        style={{ width: `${col1Width}px`, minWidth: `${col1Width}px`, maxWidth: `${col1Width}px` }}
                        className={`sticky left-0 z-30 py-3 px-4 ${rowBg} ${rowHover} transition-colors`}
                      >
                        <div className="flex flex-col gap-0.5 overflow-hidden">
                          <span className="font-mono font-bold text-[#8A185B] text-xs sm:text-sm tracking-wide">
                            SOC {row.soc}
                          </span>
                          <span
                            className="font-sans font-semibold text-slate-950 text-xs sm:text-sm leading-tight truncate"
                            title={row.nombreSociedad || `Sociedad ${row.soc}`}
                          >
                            {row.nombreSociedad || `Sociedad ${row.soc}`}
                          </span>
                        </div>
                      </td>

                      {/* Columna Contralor: Desplazable horizontalmente como Declaración */}
                      <td
                        style={{ width: `${col2Width}px`, minWidth: `${col2Width}px`, maxWidth: `${col2Width}px` }}
                        className={`py-3 px-3.5 font-sans font-medium text-slate-950 text-xs sm:text-sm ${rowBg} ${rowHover} transition-colors`}
                      >
                        <div className="flex items-center gap-1.5 whitespace-nowrap overflow-hidden">
                          <span className="w-1.5 h-1.5 rounded-full bg-[#8A185B] shrink-0" />
                          <span className="truncate" title={row.responsable}>{row.responsable}</span>
                        </div>
                      </td>

                      {/* Total Pago - Positive in black */}
                      <td className={`py-3.5 px-4 text-right font-mono font-bold ${getNumberColor(row.totalPago)} text-sm sm:text-base tabular-nums ${rowBg} ${rowHover} transition-colors`}>
                        {formatCurrency(row.totalPago)}
                      </td>

                      {/* Total Contabilidad - Negatives in red with parentheses, positives in black */}
                      <td className={`py-3.5 px-4 text-right font-mono font-bold ${getNumberColor(row.totalContabilidad)} text-sm sm:text-base tabular-nums ${rowBg} ${rowHover} transition-colors`}>
                        {formatCurrency(row.totalContabilidad)}
                      </td>

                      {/* Salario Mínimo */}
                      <td className={`py-3.5 px-4 text-right font-mono font-bold ${getNumberColor(row.salarioMinimo)} text-sm sm:text-base tabular-nums ${rowBg} ${rowHover} transition-colors`}>
                        {row.salarioMinimo ? formatCurrency(row.salarioMinimo, true) : <span className="text-slate-400 font-normal">-</span>}
                      </td>

                      {/* SuspensIÓN Laboral */}
                      <td className={`py-3.5 px-4 text-right font-mono font-bold ${getNumberColor(row.suspensionLaboral)} text-sm sm:text-base tabular-nums ${rowBg} ${rowHover} transition-colors`}>
                        {row.suspensionLaboral ? formatCurrency(row.suspensionLaboral, true) : <span className="text-slate-400 font-normal">-</span>}
                      </td>

                      {/* Diferencias Temporales */}
                      <td className={`py-3.5 px-4 text-right font-mono font-bold ${getNumberColor(row.diferenciasTemporales)} text-sm sm:text-base tabular-nums ${rowBg} ${rowHover} transition-colors`}>
                        {row.diferenciasTemporales ? formatCurrency(row.diferenciasTemporales, true) : <span className="text-slate-400 font-normal">-</span>}
                      </td>

                      {/* Diferencias Real ECC - Negatives in red with parentheses, positives in black */}
                      <td
                        className={`py-3.5 px-4 text-right font-mono font-bold text-sm sm:text-base tabular-nums ${getNumberColor(row.diferenciasReal)} ${rowBg} ${rowHover} transition-colors`}
                      >
                        {formatCurrency(row.diferenciasReal)}
                      </td>

                      {/* Umbral Maximo - Comentario discreto con cálculo de umbral (primer comentario) */}
                      <td
                        className={`relative z-0 hover:z-50 group-hover/umbral:z-50 group/umbral py-3.5 px-4 text-right font-mono font-medium ${getNumberColor(row.umbralMaximo)} text-sm sm:text-base tabular-nums ${rowBg} ${rowHover} transition-colors cursor-help`}
                      >
                        {/* Indicador discreto de nota contable */}
                        <span className="absolute top-0 right-0 w-0 h-0 border-t-[8px] border-l-[8px] border-l-transparent border-t-[#8A185B]/70 group-hover/umbral:border-t-[#E86C1D] transition-colors" />

                        <div className="flex items-center justify-end gap-1.5">
                          <span>{formatCurrency(row.umbralMaximo)}</span>
                        </div>

                        {/* Comentario discreto estilo Blanco Ejecutivo */}
                        <KpiDifferenceTooltip row={row} idx={idx} theme="blanco" mode="umbralOnly" />
                      </td>

                      {/* KPI */}
                      <td className={`py-3.5 px-3 text-center ${rowBg} ${rowHover} transition-colors`}>
                        <span
                          className={`inline-block px-3 py-1 rounded-full font-mono font-bold text-xs sm:text-sm ${getKpiBadgeColor(row.kpi)}`}
                        >
                          {formatKpi(row.kpi)}
                        </span>
                      </td>

                      {/* Estatus - Columna a la derecha de KPI sin color */}
                      <td className={`py-3.5 px-4 text-left font-sans text-xs sm:text-sm text-slate-800 ${rowBg} ${rowHover} transition-colors whitespace-nowrap`}>
                        {row.estatus ? (
                          <span className="font-normal text-slate-800">{row.estatus}</span>
                        ) : (
                          <span className="text-slate-400 font-normal">-</span>
                        )}
                      </td>

                      {/* Bitácora - Columna a la derecha de Estatus (oculta en PDF) */}
                      <td className={`no-pdf no-print py-3 px-4 text-center ${rowBg} ${rowHover} transition-colors whitespace-nowrap`}>
                        {(() => {
                          const justEntries = getSocietyJustifications(row.soc);
                          const hasJustification = justEntries.length > 0;

                          return (
                            <div className="flex items-center justify-center">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setBitacoraModalSoc(row);
                                }}
                                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-sans text-xs font-semibold transition-all shadow-2xs cursor-pointer ${
                                  hasJustification
                                    ? 'bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300'
                                    : 'bg-[#8A185B]/10 hover:bg-[#8A185B] text-[#8A185B] hover:text-white border border-[#8A185B]/25'
                                }`}
                                title={
                                  hasJustification
                                    ? `Ver / Registrar en bitácora (${justEntries.length} justificación registrada)`
                                    : 'Explicar y justificar diferencias en la bitácora'
                                }
                              >
                                {hasJustification ? (
                                  <>
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 shrink-0" />
                                    <span>Justificado</span>
                                    <span className="text-[10px] bg-emerald-200/80 text-emerald-900 px-1.5 py-0.2 rounded-full font-mono font-bold">
                                      {justEntries.length}
                                    </span>
                                  </>
                                ) : (
                                  <>
                                    <ClipboardPenLine className="w-3.5 h-3.5 shrink-0" />
                                    <span>Justificar</span>
                                  </>
                                )}
                              </button>
                            </div>
                          );
                        })()}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>

            {/* Total Footer */}
            <tfoot className="bg-[#8A185B] text-white font-mono font-bold text-sm sm:text-base">
              <tr>
                {/* Frozen Footer Col 1 */}
                <td
                  style={{ width: `${col1Width}px`, minWidth: `${col1Width}px`, maxWidth: `${col1Width}px` }}
                  className="sticky bottom-0 left-0 z-40 bg-[#8A185B] py-4 px-4 font-serif-title uppercase tracking-wider text-left border-t-2 border-[#101010] border-r border-[#77154F] truncate align-middle"
                >
                  {filteredRecords.length === effectiveRecords.length ? 'Total' : `Total (${filteredRecords.length})`}
                </td>

                {/* Footer Col 2: Contralor (Desplazable horizontalmente como Declaración) */}
                <td
                  style={{ width: `${col2Width}px`, minWidth: `${col2Width}px`, maxWidth: `${col2Width}px` }}
                  className="sticky bottom-0 z-20 bg-[#8A185B] py-4 px-3.5 text-left font-serif-title text-xs sm:text-sm border-t-2 border-[#101010] border-r border-[#77154F] truncate"
                >
                </td>

                {/* Total Pago in white or red */}
                <td className={`sticky bottom-0 z-20 bg-[#8A185B] py-4 px-4 text-right tabular-nums ${getNumberColor(filteredTotals.totalPago, true)} border-t-2 border-[#101010] border-r border-[#77154F]`}>
                  {formatCurrency(filteredTotals.totalPago, true)}
                </td>
                {/* Total Contabilidad in red/rose on dark footer */}
                <td className={`sticky bottom-0 z-20 bg-[#8A185B] py-4 px-4 text-right tabular-nums ${getNumberColor(filteredTotals.totalContabilidad, true)} border-t-2 border-[#101010] border-r border-[#77154F]`}>
                  {formatCurrency(filteredTotals.totalContabilidad, true)}
                </td>
                {/* Salario Mínimo */}
                <td className={`sticky bottom-0 z-20 bg-[#8A185B] py-4 px-4 text-right tabular-nums ${getNumberColor(filteredTotals.salarioMinimo, true)} border-t-2 border-[#101010] border-r border-[#77154F]`}>
                  {filteredTotals.salarioMinimo ? formatCurrency(filteredTotals.salarioMinimo, true) : '-'}
                </td>
                {/* Suspensión Laboral */}
                <td className={`sticky bottom-0 z-20 bg-[#8A185B] py-4 px-4 text-right tabular-nums ${getNumberColor(filteredTotals.suspensionLaboral, true)} border-t-2 border-[#101010] border-r border-[#77154F]`}>
                  {filteredTotals.suspensionLaboral ? formatCurrency(filteredTotals.suspensionLaboral, true) : '-'}
                </td>
                {/* Diferencias Temporales */}
                <td className={`sticky bottom-0 z-20 bg-[#8A185B] py-4 px-4 text-right tabular-nums ${getNumberColor(filteredTotals.diferenciasTemporales, true)} border-t-2 border-[#101010] border-r border-[#77154F]`}>
                  {filteredTotals.diferenciasTemporales ? formatCurrency(filteredTotals.diferenciasTemporales, true) : '-'}
                </td>
                {/* Diferencias Real */}
                <td className={`sticky bottom-0 z-20 bg-[#8A185B] py-4 px-4 text-right tabular-nums ${getNumberColor(filteredTotals.diferenciasReal, true)} border-t-2 border-[#101010] border-r border-[#77154F]`}>
                  {formatCurrency(filteredTotals.diferenciasReal, true)}
                </td>
                {/* Umbral Maximo */}
                <td className={`relative group/umbralfoot sticky bottom-0 z-20 hover:z-50 group-hover/umbralfoot:z-50 bg-[#8A185B] py-4 px-4 text-right tabular-nums ${getNumberColor(filteredTotals.umbralMaximo, true)} border-t-2 border-[#101010] border-r border-[#77154F] cursor-help`}>
                  <span className="absolute top-0 right-0 w-0 h-0 border-t-[8px] border-l-[8px] border-l-transparent border-t-white/60 group-hover/umbralfoot:border-t-[#E86C1D] transition-colors" />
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
                <td className="sticky bottom-0 z-20 bg-[#8A185B] py-4 px-3 text-center border-t-2 border-r border-[#77154F] border-[#101010]">
                  <div className="flex flex-col items-center justify-center gap-0.5">
                    <span className={`font-mono font-bold px-3 py-0.5 rounded-full text-xs sm:text-sm inline-block ${getKpiBadgeColor(filteredTotals.avgKpi)}`}>
                      {formatKpi(filteredTotals.avgKpi)}
                    </span>
                    <span className="text-[10px] font-mono text-[#EBC2D7] font-semibold">
                      Suma: {filteredTotals.sumKpi}
                    </span>
                  </div>
                </td>

                {/* Footer Estatus */}
                <td className="sticky bottom-0 z-20 bg-[#8A185B] py-4 px-3.5 text-center text-xs font-serif-title italic text-white/70 border-t-2 border-r border-[#77154F] border-[#101010]">
                  -
                </td>

                {/* Footer Bitácora - Columna a la derecha (oculta en PDF) */}
                <td className="no-pdf no-print sticky bottom-0 z-20 bg-[#8A185B] py-4 px-4 text-center text-xs font-serif-title text-white/95 border-t-2 border-[#101010] whitespace-nowrap">
                  <div className="flex items-center justify-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
                    <span>{justifiedCount} justificadas</span>
                  </div>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Modal de Bitácora y Justificación de Diferencias */}
      <BitacoraModal
        soc={bitacoraModalSoc}
        onClose={() => setBitacoraModalSoc(null)}
        selectedPeriod={modalPeriodStr}
        onJustificationUpdated={refreshBitacora}
      />
    </section>
  );
};
