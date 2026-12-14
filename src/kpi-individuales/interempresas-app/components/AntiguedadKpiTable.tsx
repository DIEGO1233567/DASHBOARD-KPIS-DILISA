import React, { useState, useMemo, useEffect } from 'react';
import { 
  Search, 
  ChevronDown, 
  Download, 
  Copy, 
  Check, 
  RotateCcw,
  Clock,
  Maximize2,
  Minimize2
} from 'lucide-react';
import { IntercoRecord } from '../types';
import { MultiSelectFilter } from './MultiSelectFilter';
import { exportAntiguedadKpiToExcel, AntiguedadKpiExportItem, formatKpi, getKpiCellColor, getKpiGlobalHorizontalCellColor } from '../utils/excelParser';

interface AntiguedadKpiTableProps {
  records: IntercoRecord[];
  availableContraloresList?: string[];
}

interface GroupRow {
  contralor: string;
  antiguedad: string;
  avgKpi: number;
  partidasCount: number;
}

interface GroupData {
  contralor: string;
  rows: GroupRow[];
  groupAvgKpi: number;
  groupPartidas: number;
}

export const AntiguedadKpiTable: React.FC<AntiguedadKpiTableProps> = ({
  records,
  availableContraloresList
}) => {
  // Extract available unique values from records
  const availableYears = useMemo(() => {
    const set = new Set<number>();
    records.forEach(r => {
      if (r.ejercicio) set.add(r.ejercicio);
    });
    const arr = Array.from(set).sort((a, b) => b - a);
    return arr.length > 0 ? arr : [2026];
  }, [records]);

  const availableSociedades = useMemo(() => {
    const set = new Set<string>();
    records.forEach(r => {
      const s = r.socNombre || r.sociedad;
      if (s) set.add(s);
    });
    return Array.from(set).sort();
  }, [records]);

  const ALL_QUARTERS = ['Q1', 'Q2', 'Q3', 'Q4'] as const;

  // Total counts across all records for all 4 quarters
  const totalQuarterCounts = useMemo(() => {
    const counts: Record<string, number> = { Q1: 0, Q2: 0, Q3: 0, Q4: 0 };
    records.forEach(r => {
      const q = r.trimestre || (r.periodo ? (r.periodo <= 3 ? 'Q1' : r.periodo <= 6 ? 'Q2' : r.periodo <= 9 ? 'Q3' : 'Q4') : undefined);
      if (q && counts[q] !== undefined) counts[q]++;
    });
    return counts;
  }, [records]);

  const availableQuarters = useMemo(() => {
    const present = ALL_QUARTERS.filter(q => (totalQuarterCounts[q] || 0) > 0);
    return present.length > 0 ? present : ['Q2'];
  }, [totalQuarterCounts]);

  const availableContralores = useMemo(() => {
    if (availableContraloresList && availableContraloresList.length > 0) {
      return availableContraloresList;
    }
    const set = new Set<string>();
    records.forEach(r => {
      if (r.contralor) set.add(r.contralor);
    });
    return Array.from(set).sort();
  }, [records, availableContraloresList]);

  // Multi-selection states (all selected by default)
  const [selectedYears, setSelectedYears] = useState<string[]>(() => availableYears.map(String));
  const [selectedQuarters, setSelectedQuarters] = useState<string[]>(() => availableQuarters);
  const [selectedSociedades, setSelectedSociedades] = useState<string[]>(() => availableSociedades);
  const [selectedContralores, setSelectedContralores] = useState<string[]>(() => availableContralores);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [copied, setCopied] = useState<boolean>(false);

  // Collapsed groups state (keyed by contralor)
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});

  // Sync defaults on records change
  useEffect(() => {
    setSelectedYears(availableYears.map(String));
    setSelectedQuarters(availableQuarters);
    setSelectedSociedades(availableSociedades);
    setSelectedContralores(availableContralores);
    setSearchTerm('');
  }, [records, availableYears, availableSociedades, availableContralores, availableQuarters]);

  // Active filter checks
  const isYearFiltered = selectedYears.length !== availableYears.length;
  const isQuarterFiltered = selectedQuarters.length !== availableQuarters.length;
  const isSociedadFiltered = selectedSociedades.length !== availableSociedades.length;
  const isContralorFiltered = selectedContralores.length !== availableContralores.length;

  const selectedYearSet = useMemo(() => new Set(selectedYears), [selectedYears]);
  const selectedQuarterSet = useMemo(() => new Set(selectedQuarters), [selectedQuarters]);
  const selectedSociedadSet = useMemo(() => new Set(selectedSociedades), [selectedSociedades]);
  const selectedContralorSet = useMemo(() => new Set(selectedContralores), [selectedContralores]);

  // Helper for cross-filtering options
  const matchesFiltersExcept = (
    r: IntercoRecord,
    ignore: 'year' | 'quarter' | 'sociedad' | 'contralor' | 'none'
  ): boolean => {
    if (ignore !== 'year' && isYearFiltered) {
      if (!selectedYearSet.has(String(r.ejercicio || 2026))) return false;
    }
    if (ignore !== 'quarter' && isQuarterFiltered) {
      const q = r.trimestre || (r.periodo ? (r.periodo <= 3 ? 'Q1' : r.periodo <= 6 ? 'Q2' : r.periodo <= 9 ? 'Q3' : 'Q4') : 'Q2');
      if (!selectedQuarterSet.has(q)) return false;
    }
    if (ignore !== 'sociedad' && isSociedadFiltered) {
      const s = r.socNombre || r.sociedad;
      if (!selectedSociedadSet.has(s)) return false;
    }
    if (ignore !== 'contralor' && isContralorFiltered) {
      const c = r.contralor || 'Sin Contralor Asignado';
      if (!selectedContralorSet.has(c)) return false;
    }
    return true;
  };

  // Cross-filtered counts for dynamic options
  const yearCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    records.forEach(r => {
      if (matchesFiltersExcept(r, 'year')) {
        const y = String(r.ejercicio || 2026);
        counts[y] = (counts[y] || 0) + 1;
      }
    });
    return counts;
  }, [records, isQuarterFiltered, isSociedadFiltered, isContralorFiltered, selectedQuarterSet, selectedSociedadSet, selectedContralorSet]);

  const quarterCounts = useMemo(() => {
    const counts: Record<string, number> = { Q1: 0, Q2: 0, Q3: 0, Q4: 0 };
    records.forEach(r => {
      if (matchesFiltersExcept(r, 'quarter')) {
        const q = r.trimestre || (r.periodo ? (r.periodo <= 3 ? 'Q1' : r.periodo <= 6 ? 'Q2' : r.periodo <= 9 ? 'Q3' : 'Q4') : undefined);
        if (q && counts[q] !== undefined) counts[q]++;
      }
    });
    return counts;
  }, [records, isYearFiltered, isSociedadFiltered, isContralorFiltered, selectedYearSet, selectedSociedadSet, selectedContralorSet]);

  const sociedadCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    records.forEach(r => {
      if (matchesFiltersExcept(r, 'sociedad')) {
        const s = r.socNombre || r.sociedad;
        if (s) counts[s] = (counts[s] || 0) + 1;
      }
    });
    return counts;
  }, [records, isYearFiltered, isQuarterFiltered, isContralorFiltered, selectedYearSet, selectedQuarterSet, selectedContralorSet]);

  const contralorCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    records.forEach(r => {
      if (matchesFiltersExcept(r, 'contralor')) {
        const c = r.contralor || 'Sin Contralor Asignado';
        counts[c] = (counts[c] || 0) + 1;
      }
    });
    return counts;
  }, [records, isYearFiltered, isQuarterFiltered, isSociedadFiltered, selectedYearSet, selectedQuarterSet, selectedSociedadSet]);

  // Dynamic available options
  const currentAvailableYears = useMemo(() => {
    if (!isQuarterFiltered && !isSociedadFiltered && !isContralorFiltered) {
      return availableYears;
    }
    const matching = availableYears.filter(y => (yearCounts[String(y)] || 0) > 0);
    return matching.length > 0 ? matching : availableYears;
  }, [availableYears, yearCounts, isQuarterFiltered, isSociedadFiltered, isContralorFiltered]);

  const currentAvailableQuarters = useMemo(() => {
    if (!isSociedadFiltered && !isYearFiltered && !isContralorFiltered) {
      return availableQuarters;
    }
    const matching = availableQuarters.filter(q => (quarterCounts[q] || 0) > 0);
    return matching.length > 0 ? matching : availableQuarters;
  }, [availableQuarters, quarterCounts, isSociedadFiltered, isYearFiltered, isContralorFiltered]);

  const currentAvailableSociedades = useMemo(() => {
    if (!isContralorFiltered && !isYearFiltered && !isQuarterFiltered) {
      return availableSociedades;
    }
    const matching = availableSociedades.filter(s => (sociedadCounts[s] || 0) > 0);
    return matching.length > 0 ? matching : availableSociedades;
  }, [availableSociedades, sociedadCounts, isContralorFiltered, isYearFiltered, isQuarterFiltered]);

  const currentAvailableContralores = useMemo(() => {
    if (!isSociedadFiltered && !isYearFiltered && !isQuarterFiltered) {
      return availableContralores;
    }
    const matching = availableContralores.filter(c => (contralorCounts[c] || 0) > 0);
    return matching.length > 0 ? matching : availableContralores;
  }, [availableContralores, contralorCounts, isSociedadFiltered, isYearFiltered, isQuarterFiltered]);

  // Options builders
  const yearOptions = useMemo(() => {
    return currentAvailableYears.map(y => ({
      id: String(y),
      label: `Ejercicio ${y}`,
      count: yearCounts[String(y)] || 0
    }));
  }, [currentAvailableYears, yearCounts]);

  const quarterLabels: Record<string, string> = {
    Q1: 'Primer Periodo (Q1)',
    Q2: 'Segundo Periodo (Q2)',
    Q3: 'Tercer Periodo (Q3)',
    Q4: 'Cuarto Periodo (Q4)',
  };

  const quarterOptions = useMemo(() => {
    return ALL_QUARTERS.map(q => {
      const hasInfo = (totalQuarterCounts[q] || 0) > 0;
      return {
        id: q,
        label: quarterLabels[q] || q,
        count: quarterCounts[q] || 0,
        disabled: !hasInfo,
      };
    });
  }, [totalQuarterCounts, quarterCounts]);

  const sociedadOptions = useMemo(() => {
    return currentAvailableSociedades.map(s => ({
      id: s,
      label: s,
      count: sociedadCounts[s] || 0
    }));
  }, [currentAvailableSociedades, sociedadCounts]);

  const contralorOptions = useMemo(() => {
    return currentAvailableContralores.map(c => ({
      id: c,
      label: c,
      count: contralorCounts[c] || 0
    }));
  }, [currentAvailableContralores, contralorCounts]);

  // Filter raw records
  const filteredRecords = useMemo(() => {
    return records.filter(r => matchesFiltersExcept(r, 'none'));
  }, [records, isYearFiltered, isQuarterFiltered, isSociedadFiltered, isContralorFiltered, selectedYearSet, selectedQuarterSet, selectedSociedadSet, selectedContralorSet]);

  // Compute Contralor & Antigüedad pivot grouping (Contralor first, then Antigüedad)
  const groupDataList = useMemo<GroupData[]>(() => {
    const groupMap = new Map<string, Map<string, { sumKpi: number; count: number }>>();

    filteredRecords.forEach(r => {
      const c = r.contralor || 'Sin Contralor Asignado';
      const ant = r.antiguedad || 'Sin Antigüedad';
      const kpi = r.kpiNum !== undefined && r.kpiNum !== 0
        ? r.kpiNum
        : (ant === 'Menor a 30 días' ? 3.5 : ant === '31 a 60 días' ? 3.0 : 2.0);

      if (!groupMap.has(c)) {
        groupMap.set(c, new Map());
      }
      const aMap = groupMap.get(c)!;
      const current = aMap.get(ant) || { sumKpi: 0, count: 0 };
      current.sumKpi += kpi;
      current.count += 1;
      aMap.set(ant, current);
    });

    const sortedContralores = Array.from(groupMap.keys()).sort((a, b) => a.localeCompare(b, 'es'));
    const antiguedadOrder = ['Menor a 30 días', '31 a 60 días', 'Mayor a 60 días'];

    const result: GroupData[] = [];

    sortedContralores.forEach(c => {
      const aMap = groupMap.get(c)!;
      const rows: GroupRow[] = [];
      let groupTotalKpi = 0;
      let groupTotalPartidas = 0;

      const sortedAntiguedades = Array.from(aMap.keys()).sort((a, b) => {
        const idxA = antiguedadOrder.indexOf(a);
        const idxB = antiguedadOrder.indexOf(b);
        if (idxA !== -1 && idxB !== -1) return idxA - idxB;
        if (idxA !== -1) return -1;
        if (idxB !== -1) return 1;
        return a.localeCompare(b);
      });

      sortedAntiguedades.forEach(ant => {
        const data = aMap.get(ant)!;
        const avg = data.count > 0 ? data.sumKpi / data.count : 0;
        groupTotalKpi += data.sumKpi;
        groupTotalPartidas += data.count;

        rows.push({
          contralor: c,
          antiguedad: ant,
          avgKpi: avg,
          partidasCount: data.count
        });
      });

      // Filter by search term if provided
      const filteredRows = searchTerm.trim() === ''
        ? rows
        : rows.filter(r => 
            r.contralor.toLowerCase().includes(searchTerm.toLowerCase()) ||
            r.antiguedad.toLowerCase().includes(searchTerm.toLowerCase())
          );

      if (filteredRows.length > 0) {
        result.push({
          contralor: c,
          rows: filteredRows,
          groupAvgKpi: groupTotalPartidas > 0 ? groupTotalKpi / groupTotalPartidas : 0,
          groupPartidas: groupTotalPartidas
        });
      }
    });

    return result;
  }, [filteredRecords, searchTerm]);

  // Flat list of all items for export and copy
  const allFlatItems = useMemo<AntiguedadKpiExportItem[]>(() => {
    const list: AntiguedadKpiExportItem[] = [];
    groupDataList.forEach(g => {
      g.rows.forEach(r => {
        list.push({
          contralor: r.contralor,
          antiguedad: r.antiguedad,
          avgKpi: r.avgKpi
        });
      });
    });
    return list;
  }, [groupDataList]);

  // Overall Grand Total Average
  const grandTotal = useMemo(() => {
    if (allFlatItems.length === 0) return 3.5;
    const sumKpi = allFlatItems.reduce((acc, curr) => acc + curr.avgKpi, 0);
    return sumKpi / allFlatItems.length;
  }, [allFlatItems]);

  // Reset all filters
  const isAnyFilterActive =
    selectedYears.length !== availableYears.length ||
    selectedQuarters.length !== availableQuarters.length ||
    selectedSociedades.length !== availableSociedades.length ||
    selectedContralores.length !== availableContralores.length ||
    searchTerm !== '';

  const resetAllFilters = () => {
    setSelectedYears(availableYears.map(String));
    setSelectedQuarters([...availableQuarters]);
    setSelectedSociedades([...availableSociedades]);
    setSelectedContralores([...availableContralores]);
    setSearchTerm('');
  };

  const toggleGroup = (contralorName: string) => {
    setCollapsedGroups(prev => ({
      ...prev,
      [contralorName]: !prev[contralorName]
    }));
  };

  const collapseAll = () => {
    const next: Record<string, boolean> = {};
    groupDataList.forEach(g => { next[g.contralor] = true; });
    setCollapsedGroups(next);
  };

  const expandAll = () => {
    setCollapsedGroups({});
  };

  const handleCopyTable = () => {
    const lines = ['CONTRALOR\tRANGO DE ANTIGÜEDAD\tKPI PROMEDIO'];
    groupDataList.forEach(g => {
      g.rows.forEach(r => {
        lines.push(`${r.contralor}\t${r.antiguedad}\t${formatKpi(r.avgKpi)}`);
      });
    });
    lines.push(`TOTAL GENERAL\t\t${formatKpi(grandTotal)}`);

    navigator.clipboard.writeText(lines.join('\n')).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const handleExportExcel = () => {
    exportAntiguedadKpiToExcel(
      allFlatItems,
      grandTotal,
      `MATRIZ_CONTRALOR_ANTIGUEDAD_KPI_${new Date().toISOString().split('T')[0]}.xlsx`
    );
  };

  return (
    <div className="bg-white rounded-2xl border-2 border-pink-200/80 shadow-md">
      
      {/* Title Header matching MATRIZ DE EVALUACIÓN POR CONTRALOR */}
      <div className="px-5 py-4 border-b border-pink-950/30 bg-gradient-to-r from-[#8A185B] via-[#7D1A56] to-[#661144] text-white flex items-center justify-between flex-wrap gap-3 rounded-t-2xl shadow-sm">
        <div className="flex items-center gap-3">
          <span className="w-3 h-3 rounded-full bg-[#E86C1D] inline-block shadow-xs shrink-0 ring-2 ring-white/20"></span>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base sm:text-lg font-serif font-black tracking-wider text-white uppercase drop-shadow-2xs">
                MATRIZ DE EVALUACIÓN: ANTIGÜEDAD Y KPI POR CONTRALOR
              </h2>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isAnyFilterActive && (
            <button
              id="btn-reset-antiguedad-kpi-filters"
              onClick={resetAllFilters}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-white/20 hover:bg-white/30 text-white transition-all cursor-pointer border border-white/30"
              title="Restablecer todos los filtros a 'Todos'"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Restablecer</span>
            </button>
          )}

          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-black/30 text-white border border-white/20 shadow-2xs">
            {groupDataList.length} Contralores
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-emerald-500/25 text-emerald-100 border border-emerald-400/30 shadow-2xs">
            {filteredRecords.length.toLocaleString('es-MX')} partidas
          </span>
        </div>
      </div>

      {/* Filter Cards - Matching MATRIZ DE EVALUACIÓN POR CONTRALOR */}
      <div className="p-4 sm:p-5 border-b border-pink-100 bg-[#FFF5F8]/50">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          
          {/* Card 1: AÑO */}
          <MultiSelectFilter
            id="select-filter-antiguedad-kpi-year"
            title="AÑO"
            allLabel="Todos los Años"
            options={yearOptions}
            selected={selectedYears}
            onChange={setSelectedYears}
          />

          {/* Card 2: PERIODO */}
          <MultiSelectFilter
            id="select-filter-antiguedad-kpi-quarter"
            title="PERIODO"
            headerTitle="FILTRAR POR PERIODO"
            allLabel="Todos los periodos (acumulado)"
            showAllOptionInList={true}
            options={quarterOptions}
            selected={selectedQuarters}
            onChange={setSelectedQuarters}
          />

          {/* Card 3: SOCIEDAD */}
          <MultiSelectFilter
            id="select-filter-antiguedad-kpi-sociedad"
            title="SOCIEDAD"
            allLabel="Todas las Sociedades"
            options={sociedadOptions}
            selected={selectedSociedades}
            onChange={setSelectedSociedades}
            enableSearch={true}
            searchPlaceholder="Buscar sociedad..."
          />

          {/* Card 4: CONTRALOR */}
          <MultiSelectFilter
            id="select-filter-antiguedad-kpi-contralor"
            title="CONTRALOR"
            allLabel="Todos los Contralores"
            options={contralorOptions}
            selected={selectedContralores}
            onChange={setSelectedContralores}
            enableSearch={true}
            searchPlaceholder="Buscar contralor..."
          />
        </div>
      </div>

      {/* Toolbar: Search, Collapse/Expand, Copy & Export */}
      <div className="p-4 border-b border-pink-100 bg-white/90 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[240px] max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            placeholder="Buscar por contralor o rango..."
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-8 py-1.5 text-xs bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#E10098] focus:border-[#E10098] transition-all"
          />
          {searchTerm && (
            <button
              onClick={() => setSearchTerm('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs font-bold"
            >
              ✕
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            onClick={expandAll}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50 transition-all cursor-pointer shadow-2xs"
            title="Expandir todos los contralores"
          >
            <Maximize2 className="w-3.5 h-3.5 text-slate-500" />
            <span>Expandir todo</span>
          </button>

          <button
            onClick={collapseAll}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50 transition-all cursor-pointer shadow-2xs"
            title="Contraer todos los contralores"
          >
            <Minimize2 className="w-3.5 h-3.5 text-slate-500" />
            <span>Contraer todo</span>
          </button>

          <button
            id="btn-copy-antiguedad-kpi-table"
            onClick={handleCopyTable}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-slate-800 bg-white border border-slate-300 rounded-xl hover:bg-slate-50 transition-all shadow-2xs cursor-pointer"
            title="Copiar tabla al portapapeles"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-600 font-bold" /> : <Copy className="w-3.5 h-3.5 text-slate-600" />}
            <span>{copied ? '¡Copiado!' : 'Copiar'}</span>
          </button>

          <button
            id="btn-export-antiguedad-kpi-table"
            onClick={handleExportExcel}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-extrabold text-white bg-[#107C41] hover:bg-[#0b5c30] rounded-xl transition-all shadow-xs cursor-pointer"
            title="Descargar esta tabla a Excel"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Exportar Excel</span>
          </button>
        </div>
      </div>

      {/* Table Component with EXACT format of MATRIZ DE EVALUACIÓN POR CONTRALOR */}
      <div className="overflow-x-auto border-t border-pink-900/40">
        <table className="w-full text-left border-collapse min-w-[750px]">
          {/* Table Header matching MATRIZ DE EVALUACIÓN POR CONTRALOR */}
          <thead>
            <tr className="bg-[#8A185B] text-white text-xs uppercase tracking-wider font-black select-none border-b-2 border-[#661144]">
              
              {/* Columna 1: Contralor */}
              <th className="py-3.5 px-4 cursor-pointer hover:bg-[#7D1A56] transition-colors group border-r border-white/15">
                <div className="flex items-center justify-between">
                  <span>CONTRALOR</span>
                  <ChevronDown className="w-3.5 h-3.5 text-pink-200" />
                </div>
              </th>

              {/* Columna 2: Rango de Antigüedad */}
              <th className="py-3.5 px-4 border-r border-white/15 w-80">
                <div className="flex items-center justify-between">
                  <span>RANGO DE ANTIGÜEDAD</span>
                  <ChevronDown className="w-3.5 h-3.5 text-pink-200" />
                </div>
              </th>

              {/* Columna 3: Average of KPI NUM */}
              <th className="py-3.5 px-4 text-center w-44">
                <div className="inline-flex items-center justify-center">
                  <span>PROMEDIO KPI</span>
                </div>
              </th>

            </tr>
          </thead>

          <tbody className="divide-y divide-slate-200 text-sm font-medium">
            {groupDataList.length === 0 ? (
              <tr>
                <td colSpan={3} className="py-12 text-center text-slate-500">
                  <p className="text-base font-bold text-slate-700">No hay partidas que coincidan con la combinación de filtros seleccionada</p>
                  <p className="text-xs text-slate-400 mt-1">Intenta seleccionar "Todos" en alguno de los filtros superiores o pulsar "Restablecer".</p>
                </td>
              </tr>
            ) : (
              groupDataList.map((group, gIdx) => {
                const isCollapsed = Boolean(collapsedGroups[group.contralor]);
                const isEven = gIdx % 2 === 0;

                const isGroupGood = group.groupAvgKpi >= 3.0;
                const isGroupMedium = group.groupAvgKpi >= 2.0 && group.groupAvgKpi < 3.0;
                const groupKpiCellBg = isGroupGood
                  ? 'bg-[#ECFDF5] text-[#065F46]'
                  : isGroupMedium
                  ? 'bg-[#FFFBEB] text-[#B45309]'
                  : 'bg-[#FFF1F2] text-[#BE123C]';

                return (
                  <React.Fragment key={group.contralor}>
                    {/* If collapsed: show group summary row matching the style */}
                    {isCollapsed ? (
                      <tr 
                        onClick={() => toggleGroup(group.contralor)}
                        className="transition-colors hover:bg-pink-50/60 cursor-pointer bg-slate-50/70"
                      >
                        {/* Columna 1: Contralor con avatar y botón expandir */}
                        <td className="py-3 px-4 border-r border-slate-200/80">
                          <div className="flex items-center gap-2.5">
                            <button
                              onClick={(e) => { e.stopPropagation(); toggleGroup(group.contralor); }}
                              className="inline-flex items-center justify-center w-5 h-5 rounded-lg border border-pink-300 bg-pink-100 text-[#8A185B] hover:bg-pink-200 font-mono text-xs font-black cursor-pointer shrink-0 transition-colors shadow-2xs"
                              title="Expandir rangos de antigüedad"
                            >
                              +
                            </button>
                            <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-[#8A185B] to-[#BE185D] text-white flex items-center justify-center font-bold text-xs shadow-2xs shrink-0">
                              {group.contralor.replace(/^(C\.P\.|Mtra\.|Lic\.|Mtro\.|Ing\.)\s*/i, '').charAt(0)}
                            </div>
                            <div>
                              <span className="font-extrabold text-slate-900 block leading-tight">
                                {group.contralor}
                              </span>
                              <span className="text-[11px] text-slate-400 font-medium">
                                Responsable Contralor
                              </span>
                            </div>
                          </div>
                        </td>

                        {/* Columna 2: Pill badge con cantidad de rangos */}
                        <td className="py-3 px-4 border-r border-slate-200/80">
                          <button
                            onClick={(e) => { e.stopPropagation(); toggleGroup(group.contralor); }}
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-pink-50 text-[#9D174D] border border-pink-200 hover:bg-pink-100 transition-all cursor-pointer shadow-2xs"
                          >
                            <Clock className="w-3.5 h-3.5 text-[#D80075]" />
                            <span>{group.rows.length} Rangos de Antigüedad (Clic para expandir)</span>
                          </button>
                        </td>

                        {/* Columna 3: KPI Promedio */}
                        <td className={`py-3 px-4 text-center font-mono font-black text-base ${getKpiCellColor(group.groupAvgKpi)}`}>
                          {formatKpi(group.groupAvgKpi)}
                        </td>
                      </tr>
                    ) : (
                      /* When expanded: show rows with alternating background and consistent padding */
                      group.rows.map((row, rIdx) => {
                        const isFirstInGroup = rIdx === 0;
                        const isLastInGroup = rIdx === group.rows.length - 1;

                        return (
                          <tr
                            key={`${row.contralor}-${row.antiguedad}`}
                            className={`transition-colors hover:bg-pink-50/60 ${
                              isEven ? 'bg-white' : 'bg-slate-50/40'
                            } ${isLastInGroup && gIdx < groupDataList.length - 1 ? 'border-b-2 border-slate-200' : ''}`}
                          >
                            {/* Columna 1: Contralor */}
                            <td className="py-3 px-4 border-r border-slate-200/80">
                              <div className="flex items-center gap-2.5">
                                {isFirstInGroup ? (
                                  <>
                                    <button
                                      onClick={() => toggleGroup(group.contralor)}
                                      className="inline-flex items-center justify-center w-5 h-5 rounded-lg border border-pink-300 bg-pink-100 text-[#8A185B] hover:bg-pink-200 font-mono text-xs font-black cursor-pointer shrink-0 transition-colors shadow-2xs"
                                      title="Contraer contralor"
                                    >
                                      -
                                    </button>
                                    <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-[#8A185B] to-[#BE185D] text-white flex items-center justify-center font-bold text-xs shadow-2xs shrink-0">
                                      {row.contralor.replace(/^(C\.P\.|Mtra\.|Lic\.|Mtro\.|Ing\.)\s*/i, '').charAt(0)}
                                    </div>
                                    <div>
                                      <span className="font-extrabold text-slate-900 block leading-tight">
                                        {row.contralor}
                                      </span>
                                      <span className="text-[11px] text-slate-400 font-medium">
                                        Responsable Contralor
                                      </span>
                                    </div>
                                  </>
                                ) : (
                                  <div className="flex items-center gap-2 pl-9">
                                    <span className="text-slate-300 text-xs font-bold">↳</span>
                                    <span className="text-slate-400 italic text-xs font-medium">{row.contralor}</span>
                                  </div>
                                )}
                              </div>
                            </td>

                            {/* Columna 2: Antigüedad */}
                            <td className="py-3 px-4 border-r border-slate-200/80">
                              <div className="flex items-center gap-2">
                                <span className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                                  row.antiguedad === 'Menor a 30 días' ? 'bg-emerald-500' :
                                  row.antiguedad === '31 a 60 días' ? 'bg-amber-500' : 'bg-rose-500'
                                }`}></span>
                                <span className="font-bold text-slate-900 text-sm">{row.antiguedad}</span>
                                <span className="text-[11px] text-slate-400 font-mono">
                                  ({row.partidasCount.toLocaleString('es-MX')} partidas)
                                </span>
                              </div>
                            </td>

                            {/* Columna 3: KPI Promedio */}
                            <td className={`py-3 px-4 text-center font-mono font-black text-base ${getKpiCellColor(row.avgKpi)}`}>
                              {formatKpi(row.avgKpi)}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </React.Fragment>
                );
              })
            )}
          </tbody>

          {/* Grand Totals Footer */}
          {groupDataList.length > 0 && (
            <tfoot>
              <tr className="border-t-2 border-[#661144] bg-[#8A185B] text-white font-black text-sm transition-colors">
                {/* Total General Contralores */}
                <td className="py-4 px-4 font-black tracking-wider uppercase text-white bg-[#8A185B] border-r border-pink-900/40">
                  TOTAL GENERAL ({groupDataList.length} CONTRALORES)
                </td>

                {/* Total Desgloses */}
                <td className="py-4 px-4 text-center border-r border-pink-900/40 bg-[#8A185B]">
                  <span className="px-3 py-1 bg-white/10 text-white rounded-full text-xs font-black border border-white/20 shadow-2xs">
                    {allFlatItems.length} Desgloses de Antigüedad
                  </span>
                </td>

                {/* Total KPI: Solo donde hay KPI va el semáforo/color global con hover */}
                <td 
                  className={`py-3 px-4 text-center font-mono font-black text-base border-l border-pink-900/40 ${getKpiGlobalHorizontalCellColor(grandTotal)}`}
                  title={`KPI Global Promedio (Semáforo al pasar el cursor): ${formatKpi(grandTotal)}`}
                >
                  <div className="flex flex-col items-center justify-center leading-tight">
                    <span className="text-base font-black">{formatKpi(grandTotal)}</span>
                  </div>
                </td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>

    </div>
  );
};
