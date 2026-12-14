import React, { useState, useMemo, useEffect } from 'react';
import { 
  Search, 
  Download, 
  Copy, 
  Check, 
  ArrowUpDown, 
  ArrowUp, 
  ArrowDown, 
  Building2, 
  ChevronDown, 
  ChevronRight
} from 'lucide-react';
import { IntercoRecord } from '../types';
import { 
  computeContralorSummary, 
  formatCurrencyMatrix, 
  formatCurrencyMatrixExact,
  formatNumber, 
  formatKpi, 
  getKpiCellColor,
  getKpiGlobalHorizontalCellColor,
  exportContralorSimpleToExcel
} from '../utils/excelParser';

interface ContralorFilterTableProps {
  records: IntercoRecord[];
}

type SortField =
  | 'sociedadesCount'
  | 'contralor'
  | 'partidasTotal'
  | 'importeDeudor'
  | 'importeAcreedor'
  | 'importeTotal'
  | 'kpiPromTotal';

export const ContralorFilterTable: React.FC<ContralorFilterTableProps> = ({ records }) => {
  const [selectedYear, setSelectedYear] = useState<string>('all');
  const [selectedQuarter, setSelectedQuarter] = useState<string>('all');
  const [selectedClase, setSelectedClase] = useState<string>('all');
  const [selectedSociedad, setSelectedSociedad] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [showExactCurrency, setShowExactCurrency] = useState<boolean>(false);
  
  const [sortField, setSortField] = useState<SortField>('sociedadesCount');
  const [sortAsc, setSortAsc] = useState<boolean>(false);
  const [expandedContralor, setExpandedContralor] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Reset filters when records change so new database is shown completely
  useEffect(() => {
    setSelectedYear('all');
    setSelectedQuarter('all');
    setSelectedClase('all');
    setSelectedSociedad('all');
    setSearchTerm('');
  }, [records]);

  // Available unique filter values
  const availableYears = useMemo(() => {
    const set = new Set<number>();
    records.forEach(r => {
      if (r.ejercicio) set.add(r.ejercicio);
    });
    return Array.from(set).sort((a, b) => b - a);
  }, [records]);

  const ALL_QUARTERS = ['Q1', 'Q2', 'Q3', 'Q4'] as const;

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

  const availableSociedades = useMemo(() => {
    const set = new Set<string>();
    records.forEach(r => {
      const s = r.socNombre || r.sociedad;
      if (s) set.add(s);
    });
    return Array.from(set).sort();
  }, [records]);

  // Filter raw records first by Year, Period (Q), Clase (F), and Sociedad
  const filteredRecords = useMemo(() => {
    return records.filter(r => {
      if (selectedYear !== 'all' && String(r.ejercicio) !== selectedYear) {
        return false;
      }
      if (selectedQuarter !== 'all') {
        const q = r.trimestre || (r.periodo ? (r.periodo <= 3 ? 'Q1' : r.periodo <= 6 ? 'Q2' : r.periodo <= 9 ? 'Q3' : 'Q4') : undefined);
        if (q !== selectedQuarter) {
          return false;
        }
      }
      if (selectedClase !== 'all') {
        const signedVal = r.importeSigned !== undefined ? r.importeSigned : r.importeML;
        const rClase = r.tipo ? r.tipo : (signedVal < 0 ? 'Acreedor' : 'Deudor');
        if (rClase !== selectedClase) {
          return false;
        }
      }
      if (selectedSociedad !== 'all' && (r.socNombre || r.sociedad) !== selectedSociedad) {
        return false;
      }
      return true;
    });
  }, [records, selectedYear, selectedQuarter, selectedClase, selectedSociedad]);

  // Compute Contralor Summary for the filtered records
  const contralorData = useMemo(() => {
    return computeContralorSummary(filteredRecords);
  }, [filteredRecords]);

  // Filter by Contralor search term
  const displayedContralores = useMemo(() => {
    if (!searchTerm.trim()) return contralorData;
    const q = searchTerm.toLowerCase();
    return contralorData.filter(c => 
      c.contralor.toLowerCase().includes(q) || 
      c.sociedadesList.some(s => s.toLowerCase().includes(q))
    );
  }, [contralorData, searchTerm]);

  // Sort displayed contralores
  const sortedData = useMemo(() => {
    return [...displayedContralores].sort((a, b) => {
      const valA: any = a[sortField];
      const valB: any = b[sortField];
      if (typeof valA === 'string') {
        return sortAsc ? valA.localeCompare(valB) : valB.localeCompare(valA);
      }
      return sortAsc ? (valA - valB) : (valB - valA);
    });
  }, [displayedContralores, sortField, sortAsc]);

  // Grand Totals for Footer
  const grandTotals = useMemo(() => {
    const totalPartidas = sortedData.reduce((acc, curr) => acc + curr.partidasTotal, 0);
    const totalPartidasDeudor = sortedData.reduce((acc, curr) => acc + curr.partidasDeudor, 0);
    const totalPartidasAcreedor = sortedData.reduce((acc, curr) => acc + curr.partidasAcreedor, 0);
    const totalImporteDeudor = sortedData.reduce((acc, curr) => acc + curr.importeDeudor, 0);
    const totalImporteAcreedor = sortedData.reduce((acc, curr) => acc + curr.importeAcreedor, 0);
    const totalImporte = totalImporteDeudor + totalImporteAcreedor;
    const totalImporteBruto = sortedData.reduce((acc, curr) => acc + (curr.importeBruto ?? (Math.abs(curr.importeDeudor) + Math.abs(curr.importeAcreedor))), 0);
    const kpiPromTotal = sortedData.length > 0 ? Number((sortedData.reduce((acc, curr) => acc + curr.kpiPromTotal, 0) / sortedData.length).toFixed(2)) : 0;
    
    // Unique societies in currently displayed rows
    const uniqueSociedades = new Set<string>();
    sortedData.forEach(c => c.sociedadesList.forEach(s => uniqueSociedades.add(s)));

    return {
      totalSociedades: uniqueSociedades.size,
      totalContralores: sortedData.length,
      totalPartidas,
      totalPartidasDeudor,
      totalPartidasAcreedor,
      totalImporte,
      totalImporteBruto,
      totalImporteDeudor,
      totalImporteAcreedor,
      kpiPromTotal
    };
  }, [sortedData]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(field === 'contralor');
    }
  };

  const handleCopyTable = () => {
    const headers = [
      'Numero de Sociedades',
      'Contralor',
      'Partidas Deudor (Col. F)',
      'Importe Deudor Moneda Local (Col. O)',
      'Partidas Acreedor (Col. F)',
      'Importe Acreedor Moneda Local (Col. O)',
      'No partidas',
      'Importe en moneda local',
      'KPI'
    ];
    const rows = sortedData.map(r => [
      r.sociedadesCount,
      r.contralor,
      r.partidasDeudor,
      r.importeDeudor,
      r.partidasAcreedor,
      r.importeAcreedor,
      r.partidasTotal,
      r.importeTotal,
      r.kpiPromTotal
    ].join('\t'));

    const text = [headers.join('\t'), ...rows].join('\n');
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleExportExcel = () => {
    const yearLabel = selectedYear === 'all' ? 'TODOS' : selectedYear;
    const perLabel = selectedQuarter === 'all' ? 'TODOS' : selectedQuarter;
    exportContralorSimpleToExcel(
      sortedData, 
      `INFORME_CONTRALOR_FILTROS_${yearLabel}_${perLabel}.xlsx`,
      'Contralores x Año Periodo Soc'
    );
  };

  const renderSortIcon = (field: SortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="w-3.5 h-3.5 text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity ml-1.5 shrink-0" />;
    }
    return sortAsc ? (
      <ArrowUp className="w-4 h-4 text-[#E10098] ml-1.5 shrink-0" />
    ) : (
      <ArrowDown className="w-4 h-4 text-[#E10098] ml-1.5 shrink-0" />
    );
  };

  const isFiltered = 
    selectedYear !== 'all' || 
    selectedQuarter !== 'all' || 
    selectedClase !== 'all' ||
    selectedSociedad !== 'all' || 
    searchTerm.trim() !== '';

  const resetFilters = () => {
    setSelectedYear('all');
    setSelectedQuarter('all');
    setSelectedClase('all');
    setSelectedSociedad('all');
    setSearchTerm('');
  };

  const fmtCurr = (val: number) => showExactCurrency ? formatCurrencyMatrixExact(val) : formatCurrencyMatrix(val);

  return (
    <div className="bg-white rounded-2xl border-2 border-pink-200/80 shadow-md overflow-hidden">
      
      {/* Title Header matching Image 1 Banner */}
      <div className="px-5 py-4 border-b border-pink-950/20 bg-gradient-to-r from-[#8A185B] via-[#7D1A56] to-[#661144] text-white flex items-center justify-between flex-wrap gap-3">
        <div className="flex items-center gap-3">
          <span className="w-3 h-3 rounded-full bg-[#E86C1D] inline-block shadow-xs shrink-0 ring-2 ring-white/20"></span>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base sm:text-lg font-serif font-black tracking-wide text-white uppercase">
                MATRIZ DE EVALUACIÓN POR CONTRALOR (FILTROS)
              </h2>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {isFiltered && (
            <button
              id="btn-reset-contralor-filtros"
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-white/20 hover:bg-white/30 text-white transition-all cursor-pointer border border-white/30"
              title="Restablecer todos los filtros a 'Todos'"
            >
              <span>Restablecer</span>
            </button>
          )}

          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-black/25 text-white border border-white/20">
            {sortedData.length} Contralores
          </span>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-emerald-500/25 text-emerald-100 border border-emerald-400/30">
            {filteredRecords.length.toLocaleString('es-MX')} partidas
          </span>
        </div>
      </div>

      {/* Filter Cards */}
      <div className="p-4 sm:p-5 border-b border-pink-100 bg-[#FFF5F8]/50">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
          
          {/* Card 1: AÑO */}
          <div className="bg-white rounded-2xl border border-pink-200 shadow-2xs overflow-hidden border-t-4 border-t-[#D80075] p-3 flex flex-col justify-between">
            <label htmlFor="select-filter-contralor-year" className="text-center font-serif text-[11px] font-black uppercase tracking-wider text-[#6E0C42] block mb-2">
              AÑO
            </label>
            <div className="relative">
              <select
                id="select-filter-contralor-year"
                value={selectedYear}
                onChange={e => setSelectedYear(e.target.value)}
                className="w-full text-xs font-bold text-slate-800 bg-slate-50 hover:bg-slate-100/80 px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#D80075] cursor-pointer pr-8 appearance-none transition-colors"
              >
                <option value="all">Todos los Años ({availableYears.length})</option>
                {availableYears.map(y => (
                  <option key={y} value={String(y)}>Ejercicio {y}</option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-[#D80075] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          {/* Card 2: PERIODO */}
          <div className="bg-white rounded-2xl border border-pink-200 shadow-2xs overflow-hidden border-t-4 border-t-[#D80075] p-3 flex flex-col justify-between">
            <label htmlFor="select-filter-contralor-quarter" className="text-center font-serif text-[11px] font-black uppercase tracking-wider text-[#6E0C42] block mb-2">
              PERIODO
            </label>
            <div className="relative">
              <select
                id="select-filter-contralor-quarter"
                value={selectedQuarter}
                onChange={e => setSelectedQuarter(e.target.value)}
                className="w-full text-xs font-bold text-slate-800 bg-slate-50 hover:bg-slate-100/80 px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#D80075] cursor-pointer pr-8 appearance-none transition-colors"
              >
                <option value="all">Todos los periodos (acumulado)</option>
                {ALL_QUARTERS.map(q => {
                  const hasData = (totalQuarterCounts[q] || 0) > 0;
                  const quarterDesc = q === 'Q1' ? 'Primer Periodo (Q1)' : q === 'Q2' ? 'Segundo Periodo (Q2)' : q === 'Q3' ? 'Tercer Periodo (Q3)' : 'Cuarto Periodo (Q4)';
                  return (
                    <option key={q} value={q} disabled={!hasData} className={!hasData ? 'text-slate-800 bg-slate-100 font-bold' : ''}>
                      {quarterDesc}{hasData ? '' : ' - SIN DATOS'}
                    </option>
                  );
                })}
              </select>
              <ChevronDown className="w-4 h-4 text-[#D80075] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          {/* Card 3: CLASE (COL. F) */}
          <div className="bg-white rounded-2xl border border-pink-200 shadow-2xs overflow-hidden border-t-4 border-t-[#D80075] p-3 flex flex-col justify-between">
            <label htmlFor="select-filter-contralor-clase" className="text-center font-serif text-[11px] font-black uppercase tracking-wider text-[#6E0C42] block mb-2">
              CLASE (COL. F)
            </label>
            <div className="relative">
              <select
                id="select-filter-contralor-clase"
                value={selectedClase}
                onChange={e => setSelectedClase(e.target.value)}
                className="w-full text-xs font-bold text-slate-800 bg-slate-50 hover:bg-slate-100/80 px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#D80075] cursor-pointer pr-8 appearance-none transition-colors"
              >
                <option value="all">Todas las Clases (Deudor + Acreedor)</option>
                <option value="Deudor">Deudor (Col. F)</option>
                <option value="Acreedor">Acreedor (Col. F)</option>
              </select>
              <ChevronDown className="w-4 h-4 text-[#D80075] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          {/* Card 4: SOCIEDAD */}
          <div className="bg-white rounded-2xl border border-pink-200 shadow-2xs overflow-hidden border-t-4 border-t-[#D80075] p-3 flex flex-col justify-between">
            <label htmlFor="select-filter-contralor-sociedad" className="text-center font-serif text-[11px] font-black uppercase tracking-wider text-[#6E0C42] block mb-2">
              SOCIEDAD
            </label>
            <div className="relative">
              <select
                id="select-filter-contralor-sociedad"
                value={selectedSociedad}
                onChange={e => setSelectedSociedad(e.target.value)}
                className="w-full text-xs font-bold text-slate-800 bg-slate-50 hover:bg-slate-100/80 px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#D80075] cursor-pointer pr-8 appearance-none truncate transition-colors"
              >
                <option value="all">Todas las Sociedades ({availableSociedades.length})</option>
                {availableSociedades.map(s => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-[#D80075] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          {/* Card 5: RESPONSABLE / CONTRALOR BUSCADOR */}
          <div className="bg-white rounded-2xl border border-pink-200 shadow-2xs overflow-hidden border-t-4 border-t-[#D80075] p-3 flex flex-col justify-between">
            <label htmlFor="input-search-contralor-filter" className="text-center font-serif text-[11px] font-black uppercase tracking-wider text-[#6E0C42] block mb-2">
              RESPONSABLE / CONTRALOR
            </label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#D80075] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="input-search-contralor-filter"
                type="text"
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                placeholder="Buscar contralor..."
                className="w-full pl-8 pr-3 py-2 text-xs font-bold bg-slate-50 focus:bg-white rounded-xl border border-slate-200 text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#D80075] transition-colors"
              />
            </div>
          </div>

        </div>

        {/* Action bar under filters */}
        <div className="mt-3 pt-3 border-t border-pink-200/60 flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2 flex-wrap">
            {isFiltered && (
              <button
                onClick={resetFilters}
                className="text-xs font-bold text-[#BE185D] hover:text-[#9D174D] bg-pink-100/70 hover:bg-pink-100 px-3 py-1.5 rounded-lg transition-colors cursor-pointer"
              >
                Limpiar filtros
              </button>
            )}
            <span className="text-xs font-medium text-slate-500">
              Mostrando <strong>{sortedData.length}</strong> contralores y <strong>{filteredRecords.length.toLocaleString('es-MX')}</strong> partidas
            </span>

            {/* Currency View Toggle */}
            <div className="inline-flex items-center gap-1 bg-white border border-pink-200 rounded-xl p-1 shadow-2xs ml-1">
              <button
                type="button"
                onClick={() => setShowExactCurrency(false)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  !showExactCurrency
                    ? 'bg-[#7D1054] text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-pink-50'
                }`}
                title="Mostrar cifras abreviadas en miles de pesos (k MXN)"
              >
                Miles (k)
              </button>
              <button
                type="button"
                onClick={() => setShowExactCurrency(true)}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                  showExactCurrency
                    ? 'bg-[#7D1054] text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-pink-50'
                }`}
                title="Mostrar cifras en pesos exactos (MXN) para validar 1:1 con Excel"
              >
                Pesos Exactos
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleCopyTable}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-slate-800 bg-white border border-slate-300 rounded-xl hover:bg-slate-50 transition-all shadow-2xs cursor-pointer"
              title="Copiar tabla al portapapeles"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-slate-600" />}
              <span>{copied ? '¡Copiado!' : 'Copiar'}</span>
            </button>

            <button
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-extrabold text-white bg-[#107C41] hover:bg-[#0b5c30] rounded-xl transition-all shadow-xs cursor-pointer"
              title="Descargar esta tabla a Excel"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Exportar Excel</span>
            </button>
          </div>
        </div>
      </div>

      {/* Table Component */}
      <div className="overflow-x-auto border-t border-pink-900/40">
        <table className="w-full text-left border-collapse min-w-[750px]">
          <thead>
            <tr className="bg-[#8A185B] text-white text-xs uppercase tracking-wider font-black select-none border-b-2 border-[#661144]">
              
              {/* Columna 1: Contralor */}
              <th 
                onClick={() => handleSort('contralor')}
                className="py-3.5 px-4 cursor-pointer hover:bg-[#7D1A56] transition-colors group border-r border-white/15"
              >
                <div className="flex items-center justify-between">
                  <span>CONTRALOR</span>
                  {renderSortIcon('contralor')}
                </div>
              </th>

              {/* Columna 2: Numero de Sociedades */}
              <th 
                onClick={() => handleSort('sociedadesCount')}
                className="py-3.5 px-4 text-center cursor-pointer hover:bg-[#7D1A56] transition-colors group w-44 border-r border-white/15"
              >
                <div className="inline-flex items-center justify-center">
                  <span>N° SOCIEDADES</span>
                  {renderSortIcon('sociedadesCount')}
                </div>
              </th>

              {/* Columna 3: No partidas */}
              <th 
                onClick={() => handleSort('partidasTotal')}
                className="py-3.5 px-4 text-right cursor-pointer hover:bg-[#7D1A56] transition-colors group w-36 border-r border-white/15"
              >
                <div className="flex items-center justify-end">
                  <span>NO. PARTIDAS</span>
                  {renderSortIcon('partidasTotal')}
                </div>
              </th>

              {/* Columna 4: Importe en moneda local (Columna O Neta) */}
              <th 
                onClick={() => handleSort('importeTotal')}
                className="py-3.5 px-4 text-right cursor-pointer hover:bg-[#7D1A56] transition-colors group w-60 border-r border-white/15"
              >
                <div className="flex flex-col items-end">
                  <div className="flex items-center justify-end">
                    <span>IMPORTE EN MONEDA LOCAL ({showExactCurrency ? 'MXN' : 'MILES MXN'})</span>
                    {renderSortIcon('importeTotal')}
                  </div>
                  <span className="text-[10px] font-normal text-pink-200 normal-case tracking-normal">
                    {showExactCurrency ? 'cifras exactas en pesos' : 'en miles de pesos (k)'}
                  </span>
                </div>
              </th>

              {/* Columna 5: KPI */}
              <th 
                onClick={() => handleSort('kpiPromTotal')}
                className="py-3.5 px-4 text-center cursor-pointer hover:bg-[#7D1A56] transition-colors group w-36"
              >
                <div className="inline-flex items-center justify-center">
                  <span>KPI PROMEDIO</span>
                  {renderSortIcon('kpiPromTotal')}
                </div>
              </th>

            </tr>
          </thead>

          <tbody className="divide-y divide-slate-200 text-sm font-medium">
            {sortedData.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-12 text-center text-slate-500">
                  <p className="text-base font-bold text-slate-700">No se encontraron registros con los filtros seleccionados</p>
                  <p className="text-xs text-slate-400 mt-1">Prueba seleccionando "Todos los Años", "Todos los Periodos" o borrando el buscador.</p>
                </td>
              </tr>
            ) : (
              sortedData.map((row, idx) => {
                const isExpanded = expandedContralor === row.contralor;
                const isEven = idx % 2 === 0;

                // KPI heatmap colors
                const isGood = row.kpiPromTotal >= 3.0;
                const isMedium = row.kpiPromTotal >= 2.0 && row.kpiPromTotal < 3.0;

                const kpiCellBg = isGood
                  ? 'bg-[#ECFDF5] text-[#065F46]'
                  : isMedium
                  ? 'bg-[#FFFBEB] text-[#B45309]'
                  : 'bg-[#FFF1F2] text-[#BE123C]';

                return (
                  <React.Fragment key={row.contralor}>
                    <tr className={`transition-colors hover:bg-pink-50/60 ${isEven ? 'bg-white' : 'bg-slate-50/40'}`}>
                      
                      {/* Columna 1: Contralor */}
                      <td className="py-3 px-4 border-r border-slate-200/80">
                        <div className="flex items-center gap-2.5">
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
                        </div>
                      </td>

                      {/* Columna 2: Numero de Sociedades */}
                      <td className="py-3 px-4 text-center border-r border-slate-200/80">
                        <button
                          onClick={() => setExpandedContralor(isExpanded ? null : row.contralor)}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-pink-50 text-[#9D174D] border border-pink-200 hover:bg-pink-100 transition-all cursor-pointer shadow-2xs"
                          title="Click para ver las sociedades que tiene asignadas"
                        >
                          <Building2 className="w-3.5 h-3.5 text-[#D80075]" />
                          <span>{row.sociedadesCount}</span>
                          {isExpanded ? (
                            <ChevronDown className="w-3 h-3 text-[#D80075]" />
                          ) : (
                            <ChevronRight className="w-3 h-3 text-pink-400" />
                          )}
                        </button>
                      </td>

                      {/* Columna 3: No partidas */}
                      <td className="py-3 px-4 text-right font-black text-slate-900 font-mono border-r border-slate-200/80">
                        {formatNumber(row.partidasTotal)}
                      </td>

                      {/* Columna 4: Importe en moneda local (Columna O Neta) */}
                      <td 
                        className="py-3 px-4 text-right font-mono text-sm border-r border-slate-200/80"
                        title={`Suma Columna O exacta: ${formatCurrencyMatrixExact(row.importeTotal)} MXN (Deudor: ${formatCurrencyMatrixExact(row.importeDeudor)} | Acreedor: ${formatCurrencyMatrixExact(row.importeAcreedor)})`}
                      >
                        <div className={`font-black ${row.importeTotal < 0 ? 'text-red-600' : 'text-slate-900'}`}>
                          {fmtCurr(row.importeTotal)}
                        </div>
                      </td>

                      {/* Columna 5: KPI */}
                      <td className={`py-3 px-4 text-center font-mono font-black text-base ${getKpiCellColor(row.kpiPromTotal)}`}>
                        {formatKpi(row.kpiPromTotal)}
                      </td>

                    </tr>

                    {/* Desglose de Sociedades si está expandido */}
                    {isExpanded && (
                      <tr className="bg-pink-50/40 border-y border-pink-100">
                        <td colSpan={5} className="py-3 px-6">
                          <div className="pl-6 space-y-1.5">
                            <p className="text-xs font-black uppercase text-[#8A185B] tracking-wider">
                              Sociedades asignadas a {row.contralor} ({row.sociedadesCount}):
                            </p>
                            <div className="flex flex-wrap gap-2 pt-1">
                              {row.sociedadesList.map(soc => (
                                <span
                                  key={soc}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-white rounded-lg border border-pink-200 text-xs font-bold text-slate-800 shadow-2xs"
                                >
                                  <Building2 className="w-3.5 h-3.5 text-[#D80075]" />
                                  <span>{soc}</span>
                                </span>
                              ))}
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })
            )}
          </tbody>

          {/* Grand Totals Footer */}
          {sortedData.length > 0 && (
            <tfoot>
              <tr className="border-t-2 border-[#661144] bg-[#8A185B] text-white font-black text-sm transition-colors">
                
                {/* Etiqueta Total General */}
                <td className="py-4 px-4 font-black tracking-wider uppercase text-white bg-[#8A185B] border-r border-pink-900/40">
                  TOTAL GENERAL ({grandTotals.totalContralores} CONTRALORES)
                </td>

                {/* Total Sociedades */}
                <td className="py-4 px-4 text-center border-r border-pink-900/40 bg-[#8A185B]">
                  <span className="px-3 py-1 bg-white/10 text-white rounded-full text-xs font-black border border-white/20 shadow-2xs">
                    {grandTotals.totalSociedades} Sociedades
                  </span>
                </td>

                {/* Total No partidas */}
                <td className="py-4 px-4 text-right text-pink-100 font-mono text-sm font-black border-r border-pink-900/40 bg-[#8A185B]">
                  {formatNumber(grandTotals.totalPartidas)}
                </td>

                {/* Total Importe en moneda local */}
                <td 
                  className="py-4 px-4 text-right font-mono border-r border-pink-900/40 bg-[#8A185B]"
                  title={`Total Moneda Local exacto: ${formatCurrencyMatrixExact(grandTotals.totalImporte)} MXN`}
                >
                  <div className={`font-black text-base ${grandTotals.totalImporte < 0 ? 'text-amber-300' : 'text-white'}`}>
                    {fmtCurr(grandTotals.totalImporte)}
                  </div>
                </td>

                {/* Total KPI: Solo donde hay KPI va el semáforo/color global con hover */}
                <td 
                  className={`py-3 px-4 text-center font-mono font-black text-base border-l border-pink-900/40 ${getKpiGlobalHorizontalCellColor(grandTotals.kpiPromTotal)}`}
                  title={`KPI Global (Semáforo al pasar el cursor): ${formatKpi(grandTotals.kpiPromTotal)}`}
                >
                  <div className="flex flex-col items-center justify-center leading-tight">
                    <span className="text-base font-black">{formatKpi(grandTotals.kpiPromTotal)}</span>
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
