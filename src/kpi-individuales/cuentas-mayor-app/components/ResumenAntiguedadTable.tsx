import React, { useState, useMemo, useEffect } from 'react';
import { ResumenAntiguedadRow, ColumnMappingConfig, RawCuentasMayorRecord } from '../types';
import { FormattedAccountingNumber, FormattedPartidasCount, formatPartidasString, cleanSociedadValue } from './FormattedAmount';
import { extractUniqueYearsFromRecords, cleanYearValue, aggregateCuentasMayorData } from '../utils/excelParser';
import { 
  Download, 
  ChevronDown, 
  ChevronRight, 
  Building2, 
  Search, 
  Copy,
  Clock,
  Layers,
  Coins,
  FileText,
  X
} from 'lucide-react';
import { LiverpoolFilterCard } from './LiverpoolFilterCard';
import { exportResumenAntiguedadToPDF } from '../utils/pdfExport';
import * as XLSX from 'xlsx';

interface ResumenAntiguedadTableProps {
  data: ResumenAntiguedadRow[];
  totalRow: ResumenAntiguedadRow;
  rawRecords?: RawCuentasMayorRecord[];
  mapping?: ColumnMappingConfig;
  onOpenMapping?: () => void;
  inThousands?: boolean;
  highlightNegatives?: boolean;
}

export const ResumenAntiguedadTable: React.FC<ResumenAntiguedadTableProps> = ({
  data,
  totalRow,
  rawRecords = [],
  mapping,
  inThousands: initialInThousands = true,
  highlightNegatives = true,
}) => {
  const [inThousands, setInThousands] = useState<boolean>(initialInThousands);
  const [selectedYear, setSelectedYear] = useState<string>('all');
  const [selectedPeriodo, setSelectedPeriodo] = useState<string>('all');
  const [tramoFilter, setTramoFilter] = useState<'all' | 'sin_menor90' | 'solo_mayor180'>('all');
  const [selectedSociedad, setSelectedSociedad] = useState<string>('all');
  const [quickSearch, setQuickSearch] = useState<string>('');
  const [copiedToast, setCopiedToast] = useState(false);

  // Lista dinámica de años extraída directamente de la columna Año
  const availableYears = useMemo(() => {
    return extractUniqueYearsFromRecords(rawRecords);
  }, [rawRecords]);

  useEffect(() => {
    if (selectedYear !== 'all' && !availableYears.includes(selectedYear)) {
      setSelectedYear('all');
    }
  }, [availableYears, selectedYear]);

  // Lista dinámica de periodos extraída directamente de la columna PERIODO / TRIMESTRE
  const availablePeriodos = useMemo(() => {
    if (rawRecords && rawRecords.length > 0) {
      const distinct = Array.from(new Set(rawRecords.map(r => r.periodo).filter(Boolean))) as string[];
      if (distinct.length > 0) {
        return distinct.sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));
      }
    }
    return ['Q1', 'Q2', 'Q3', 'Q4'];
  }, [rawRecords]);

  const periodoOptions = useMemo(() => {
    return availablePeriodos.map(p => {
      const pUpper = p.toUpperCase();
      let label = p;
      if (pUpper === 'Q1' || pUpper === '1Q') label = 'Q1 • Primer Trimestre';
      else if (pUpper === 'Q2' || pUpper === '2Q') label = 'Q2 • Segundo Trimestre';
      else if (pUpper === 'Q3' || pUpper === '3Q') label = 'Q3 • Tercer Trimestre';
      else if (pUpper === 'Q4' || pUpper === '4Q') label = 'Q4 • Cuarto Trimestre';
      else if (/^\d+$/.test(p)) label = `Periodo ${p}`;
      return {
        value: p,
        label,
        badge: pUpper.startsWith('Q') ? pUpper : undefined,
      };
    });
  }, [availablePeriodos]);

  useEffect(() => {
    if (selectedPeriodo !== 'all' && !availablePeriodos.includes(selectedPeriodo)) {
      setSelectedPeriodo('all');
    }
  }, [availablePeriodos, selectedPeriodo]);

  // Base data (filtered by Año and Periodo column when selected !== 'all')
  const yearFilteredBaseData = useMemo(() => {
    const hasYearFilter = selectedYear !== 'all';
    const hasPeriodFilter = selectedPeriodo !== 'all';

    if ((hasYearFilter || hasPeriodFilter) && rawRecords && rawRecords.length > 0) {
      const filteredRecords = rawRecords.filter(r => {
        if (hasYearFilter && cleanYearValue(r.ano) !== selectedYear.trim()) {
          return false;
        }
        if (hasPeriodFilter) {
          const selPeriod = selectedPeriodo.trim().toLowerCase();
          if (r.periodo) {
            const rPeriod = String(r.periodo).trim().toLowerCase();
            if (rPeriod !== selPeriod && !rPeriod.includes(selPeriod) && !selPeriod.includes(rPeriod)) {
              return false;
            }
          }
        }
        return true;
      });

      if (filteredRecords.length > 0) {
        return aggregateCuentasMayorData(filteredRecords).resumenData;
      }
      return [];
    }
    return data;
  }, [data, rawRecords, selectedYear, selectedPeriodo]);

  const availableSociedades = useMemo(() => {
    const list = Array.from(new Set(yearFilteredBaseData.map(d => cleanSociedadValue(d.sociedad)))) as string[];
    return list.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, [yearFilteredBaseData]);

  const resetFilters = () => {
    setSelectedYear('all');
    setSelectedPeriodo('all');
    setTramoFilter('all');
    setSelectedSociedad('all');
    setQuickSearch('');
  };

  const hasActiveFilters = 
    selectedYear !== 'all' || 
    selectedPeriodo !== 'all' ||
    tramoFilter !== 'all' || 
    selectedSociedad !== 'all' || 
    quickSearch.trim() !== '';

  const filteredData = useMemo(() => {
    return yearFilteredBaseData.filter(r => {
      const socClean = cleanSociedadValue(r.sociedad);
      if (selectedSociedad !== 'all' && socClean !== selectedSociedad) return false;
      if (tramoFilter === 'sin_menor90' && !r.menor120Partidas && !r.menor180Partidas && !r.mayor180Partidas) {
        return false;
      }
      if (tramoFilter === 'solo_mayor180' && (!r.mayor180Partidas || r.mayor180Partidas <= 0)) {
        return false;
      }
      if (quickSearch.trim()) {
        const q = quickSearch.toLowerCase();
        if (!socClean.toLowerCase().includes(q)) return false;
      }
      return true;
    });
  }, [yearFilteredBaseData, selectedSociedad, tramoFilter, quickSearch]);

  const activeTotal = useMemo(() => {
    return {
      sociedad: 'TOTAL CONSOLIDADO',
      menor90Partidas: filteredData.reduce((s, r) => s + (r.menor90Partidas || 0), 0),
      menor90Importe: filteredData.reduce((s, r) => s + (r.menor90Importe || 0), 0),
      menor120Partidas: filteredData.reduce((s, r) => s + (r.menor120Partidas || 0), 0),
      menor120Importe: filteredData.reduce((s, r) => s + (r.menor120Importe || 0), 0),
      menor180Partidas: filteredData.reduce((s, r) => s + (r.menor180Partidas || 0), 0),
      menor180Importe: filteredData.reduce((s, r) => s + (r.menor180Importe || 0), 0),
      mayor180Partidas: filteredData.reduce((s, r) => s + (r.mayor180Partidas || 0), 0),
      mayor180Importe: filteredData.reduce((s, r) => s + (r.mayor180Importe || 0), 0),
      totalPartidas: filteredData.reduce((s, r) => s + (r.totalPartidas || 0), 0),
      totalImporte: filteredData.reduce((s, r) => s + (r.totalImporte || 0), 0),
    };
  }, [filteredData]);

  const handleExport = () => {
    const impSuffix = inThousands ? '($k)' : '($)';
    const exportRows = filteredData.map((r, idx) => ({
      '#': idx + 1,
      'Sociedad': r.sociedad,
      '< 90 Días Partidas': r.menor90Partidas ?? 0,
      [`< 90 Días Importe ${impSuffix}`]: r.menor90Importe !== null && r.menor90Importe !== undefined ? (inThousands ? Math.round(r.menor90Importe / 1000) : r.menor90Importe) : 0,
      '< 120 Días Partidas': r.menor120Partidas ?? 0,
      [`< 120 Días Importe ${impSuffix}`]: r.menor120Importe !== null && r.menor120Importe !== undefined ? (inThousands ? Math.round(r.menor120Importe / 1000) : r.menor120Importe) : 0,
      '< 180 Días Partidas': r.menor180Partidas ?? 0,
      [`< 180 Días Importe ${impSuffix}`]: r.menor180Importe !== null && r.menor180Importe !== undefined ? (inThousands ? Math.round(r.menor180Importe / 1000) : r.menor180Importe) : 0,
      '> 180 Días Partidas': r.mayor180Partidas ?? 0,
      [`> 180 Días Importe ${impSuffix}`]: r.mayor180Importe !== null && r.mayor180Importe !== undefined ? (inThousands ? Math.round(r.mayor180Importe / 1000) : r.mayor180Importe) : 0,
      'Total Partidas': r.totalPartidas,
      [`Total Importe ${impSuffix}`]: inThousands ? Math.round(r.totalImporte / 1000) : r.totalImporte,
    }));

    const ws = XLSX.utils.json_to_sheet(exportRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'RESUMEN ANTIGUEDAD');
    XLSX.writeFile(wb, `LIVERPOOL_RESUMEN_ANTIGUEDAD_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const handleExportPDF = () => {
    exportResumenAntiguedadToPDF({
      data: filteredData,
      total: activeTotal,
      inThousands,
      selectedYear,
      selectedPeriodo,
      tramoFilter,
    });
  };

  const handleCopyTable = () => {
    const impHeader = inThousands ? 'Imp ($k)' : 'Imp ($)';
    const header = ['#', 'Sociedad', '<90d Part', `<90d ${impHeader}`, '<120d Part', `<120d ${impHeader}`, '<180d Part', `<180d ${impHeader}`, '>180d Part', `>180d ${impHeader}`, 'Tot Part', `Tot ${impHeader}`].join('\t');
    const rows = filteredData.map((r, idx) => [
      idx + 1,
      r.sociedad,
      formatPartidasString(r.menor90Partidas),
      r.menor90Importe !== null && r.menor90Importe !== undefined ? (inThousands ? Math.round(r.menor90Importe / 1000) : r.menor90Importe) : 0,
      formatPartidasString(r.menor120Partidas),
      r.menor120Importe !== null && r.menor120Importe !== undefined ? (inThousands ? Math.round(r.menor120Importe / 1000) : r.menor120Importe) : 0,
      formatPartidasString(r.menor180Partidas),
      r.menor180Importe !== null && r.menor180Importe !== undefined ? (inThousands ? Math.round(r.menor180Importe / 1000) : r.menor180Importe) : 0,
      formatPartidasString(r.mayor180Partidas),
      r.mayor180Importe !== null && r.mayor180Importe !== undefined ? (inThousands ? Math.round(r.mayor180Importe / 1000) : r.mayor180Importe) : 0,
      formatPartidasString(r.totalPartidas),
      inThousands ? Math.round(r.totalImporte / 1000) : r.totalImporte,
    ].join('\t'));
    navigator.clipboard.writeText([header, ...rows].join('\n'));
    setCopiedToast(true);
    setTimeout(() => setCopiedToast(false), 2000);
  };

  return (
    <div className="bg-white rounded-3xl shadow-sm border border-pink-200/90 overflow-hidden mb-8">
      {/* Banner Header matching Corporate Liverpool Style with #8A185B gradient */}
      <div className="bg-gradient-to-r from-[#8A185B] via-[#7D1A56] to-[#661144] text-white px-6 sm:px-8 py-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold font-serif text-white tracking-tight">
            Resumen Sociedad y Antigüedad
          </h2>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap shrink-0">
          {/* Botón de Miles y Pesos */}
          <div className="inline-flex items-center bg-white/10 p-1 rounded-2xl border border-white/20 text-xs shadow-xs">
            <button
              type="button"
              onClick={() => setInThousands(true)}
              className={`px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                inThousands ? 'bg-white text-[#8A185B] shadow-xs' : 'text-white hover:bg-white/10'
              }`}
              title="Mostrar importes en miles de pesos ($k MXN)"
            >
              <Coins className="w-3.5 h-3.5" />
              <span>En Miles (K)</span>
            </button>
            <button
              type="button"
              onClick={() => setInThousands(false)}
              className={`px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                !inThousands ? 'bg-white text-[#8A185B] shadow-xs' : 'text-white hover:bg-white/10'
              }`}
              title="Mostrar importes en pesos exactos ($ MXN)"
            >
              <span>Pesos ($)</span>
            </button>
          </div>

          <button
            onClick={handleCopyTable}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold bg-white/10 hover:bg-white/20 text-white border border-white/25 transition-all cursor-pointer shadow-xs active:scale-98"
            title="Copiar tabla completa al portapapeles"
          >
            <Copy className="w-4 h-4 text-rose-200" />
            <span>{copiedToast ? '¡Copiado!' : 'Copiar'}</span>
          </button>

          <button
            onClick={handleExport}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-black bg-white text-[#8A185B] hover:bg-rose-50 transition-all cursor-pointer shadow-md active:scale-98"
            title="Exportar registros a archivo Excel"
          >
            <Download className="w-4 h-4 text-[#8A185B] stroke-[2.5]" />
            <span>Exportar Excel</span>
          </button>

          <button
            onClick={handleExportPDF}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-black bg-rose-50 text-[#8A185B] hover:bg-white transition-all cursor-pointer shadow-md border border-rose-200 active:scale-98"
            title="Descargar esta matriz en formato PDF"
          >
            <FileText className="w-4 h-4 text-[#8A185B] stroke-[2.5]" />
            <span>Descargar PDF</span>
          </button>
        </div>
      </div>

      {/* 4 Dedicated Selectable Filter Cards */}
      <div className="p-5 bg-white border-b border-rose-100">
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-[#8A185B]" />
            <span className="text-xs font-black uppercase tracking-wider text-[#8A185B]">
              Filtros Seleccionables
            </span>
            {hasActiveFilters && (
              <span className="bg-[#E86C1D] text-white text-[10px] font-black px-2 py-0.5 rounded-full">
                Filtros Activos
              </span>
            )}
          </div>
          {hasActiveFilters && (
            <button
              onClick={resetFilters}
              className="text-xs font-bold text-[#8A185B] hover:underline cursor-pointer"
            >
              Restablecer Filtros
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5">
          
          {/* Card 1: AÑO */}
          <LiverpoolFilterCard
            title="AÑO"
            allLabel="Todos los Años"
            allBadge={`${availableYears.length}`}
            options={availableYears.map(yr => ({ value: yr, label: yr }))}
            selected={selectedYear}
            onChange={setSelectedYear}
          />

          {/* Card 2: PERIODO */}
          <LiverpoolFilterCard
            title="PERIODO"
            allLabel="Todos los periodos (acum)"
            allBadge={`${availablePeriodos.length}`}
            options={periodoOptions}
            selected={selectedPeriodo}
            onChange={setSelectedPeriodo}
          />

          {/* Card 3: TRAMO PRINCIPAL */}
          <LiverpoolFilterCard
            title="ANTIGÜEDAD"
            allLabel="Todos los Tramos"
            options={[
              { value: 'sin_menor90', label: 'Sin < 90 días', badge: 'Liverpool' },
              { value: 'solo_mayor180', label: 'Crítico (> 180 días)', badge: 'Crítico' }
            ]}
            selected={tramoFilter}
            onChange={setTramoFilter}
          />

          {/* Card 3: SOCIEDAD */}
          <LiverpoolFilterCard
            title="SOCIEDAD"
            allLabel="Todas las Sociedades"
            allBadge={`${availableSociedades.length}`}
            options={availableSociedades.map(s => ({ value: s, label: `Sociedad ${s}`, badge: `Soc. ${s}` }))}
            selected={selectedSociedad}
            onChange={setSelectedSociedad}
            enableSearch={true}
            searchPlaceholder="Buscar sociedad..."
          />

          {/* Card 4: BÚSQUEDA RÁPIDA */}
          <div className="bg-white rounded-2xl border border-slate-200/90 shadow-xs relative pt-3 pb-3 px-3.5 sm:px-4 border-t-4 border-t-[#8A185B] transition-all flex flex-col justify-between">
            <h3 className="text-center font-bold tracking-wider text-[#8A185B] text-xs sm:text-sm uppercase mb-2 font-serif select-none">
              BÚSQUEDA RÁPIDA
            </h3>
            <div className="flex items-center gap-2 px-3.5 py-2.5 bg-[#f8fafc] border border-slate-200/90 rounded-2xl">
              <Search className="w-4 h-4 text-[#8A185B]/60 shrink-0" />
              <input
                type="text"
                placeholder="Filtrar sociedad..."
                value={quickSearch}
                onChange={e => setQuickSearch(e.target.value)}
                className="w-full bg-transparent text-xs sm:text-sm font-semibold text-slate-800 placeholder-slate-400 focus:outline-none"
              />
              {quickSearch && (
                <button 
                  onClick={() => setQuickSearch('')} 
                  className="text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
                  title="Limpiar búsqueda"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

        </div>
      </div>

      {/* Main Table with Frozen Headers and Frozen Sociedad Column */}
      <div className="overflow-auto max-h-[620px] relative border-b border-rose-100">
        <table className="w-full border-collapse">
          <thead>
            {/* Header Tier 1 - Frozen at top-0 with #8A185B hierarchy */}
            <tr className="bg-[#8A185B] text-white text-center font-bold text-sm divide-x divide-white/20 h-12">
              <th 
                rowSpan={2} 
                className="py-3 px-4 text-left uppercase tracking-wider sticky top-0 left-0 z-40 bg-[#8A185B] w-48 min-w-[192px] shadow-[2px_0_6px_-1px_rgba(0,0,0,0.3)] border-b border-white/20"
              >
                <div className="flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-pink-200" />
                  <span>SOCIEDAD</span>
                </div>
              </th>
              <th colSpan={2} className="py-2.5 px-3 uppercase tracking-wider bg-[#8A185B] sticky top-0 z-20">Menor a 90 días</th>
              <th colSpan={2} className="py-2.5 px-3 uppercase tracking-wider bg-[#8A185B] sticky top-0 z-20">Menor a 120 días</th>
              <th colSpan={2} className="py-2.5 px-3 uppercase tracking-wider bg-[#8A185B] sticky top-0 z-20">Menor a 180 días</th>
              <th colSpan={2} className="py-2.5 px-3 uppercase tracking-wider bg-[#8A185B] sticky top-0 z-20">Mayor a 180 días</th>
              <th colSpan={2} className="py-2.5 px-4 uppercase tracking-wider bg-[#8A185B] sticky top-0 z-20 font-black">Total Consolidado</th>
            </tr>
            {/* Header Tier 2 - Frozen at top-12 */}
            <tr className="bg-[#8A185B] text-white font-bold text-xs uppercase tracking-wider border-b border-white/20 divide-x divide-white/20 h-9">
              <th className="py-2 px-2 text-center sticky top-12 z-20 bg-[#8A185B] text-white">Part.</th>
              <th className="py-2 px-2 text-right sticky top-12 z-20 bg-[#8A185B] text-white">Imp. {inThousands ? '($k)' : '($)'}</th>
              <th className="py-2 px-2 text-center sticky top-12 z-20 bg-[#8A185B] text-white">Part.</th>
              <th className="py-2 px-2 text-right sticky top-12 z-20 bg-[#8A185B] text-white">Imp. {inThousands ? '($k)' : '($)'}</th>
              <th className="py-2 px-2 text-center sticky top-12 z-20 bg-[#8A185B] text-white">Part.</th>
              <th className="py-2 px-2 text-right sticky top-12 z-20 bg-[#8A185B] text-white">Imp. {inThousands ? '($k)' : '($)'}</th>
              <th className="py-2 px-2 text-center sticky top-12 z-20 bg-[#8A185B] text-white">Part.</th>
              <th className="py-2 px-2 text-right sticky top-12 z-20 bg-[#8A185B] text-white">Imp. {inThousands ? '($k)' : '($)'}</th>
              <th className="py-2 px-2 text-center bg-[#8A185B] sticky top-12 z-20 text-white">Part.</th>
              <th className="py-2 px-2 text-right bg-[#8A185B] sticky top-12 z-20 text-white">Imp. {inThousands ? '($k)' : '($)'}</th>
            </tr>
          </thead>

          <tbody className="divide-y divide-rose-100/70 bg-white">
            {filteredData.length === 0 ? (
              <tr>
                <td colSpan={11} className="py-12 text-center text-slate-500">
                  <p className="text-base font-bold text-slate-700">No se encontraron sociedades con los filtros activos.</p>
                  <button onClick={resetFilters} className="mt-2 text-sm font-black text-[#8A185B] hover:underline cursor-pointer">
                    Restablecer Filtros
                  </button>
                </td>
              </tr>
            ) : (
              filteredData.map((row, idx) => (
                <tr key={`${row.sociedad}-${idx}`} className="group hover:bg-rose-50/50 transition-colors">
                  {/* Sociedad - Frozen sticky left-0 */}
                  <td className="py-4 px-4 sticky left-0 z-10 bg-white group-hover:bg-[#fcf5f7] transition-colors w-48 min-w-[192px] shadow-[2px_0_6px_-1px_rgba(0,0,0,0.08)] border-r border-rose-100">
                    <div className="flex items-center gap-2.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-[#e60067] shrink-0"></span>
                      <span className="text-base font-bold text-slate-900 tracking-tight font-mono">
                        {cleanSociedadValue(row.sociedad)}
                      </span>
                    </div>
                  </td>

                  {/* < 90 días */}
                  <td className="py-4 px-2 text-center text-base font-bold text-slate-700 tabular-nums">
                    <FormattedPartidasCount value={row.menor90Partidas} />
                  </td>
                  <td className="py-4 px-2 text-right text-base font-semibold text-slate-800 font-mono tabular-nums">
                    <FormattedAccountingNumber value={row.menor90Importe} inThousands={inThousands} highlightNegative={highlightNegatives} />
                  </td>

                  {/* < 120 días */}
                  <td className="py-4 px-2 text-center text-base font-bold text-slate-700 tabular-nums">
                    <FormattedPartidasCount value={row.menor120Partidas} />
                  </td>
                  <td className="py-4 px-2 text-right text-base font-semibold text-slate-800 font-mono tabular-nums">
                    <FormattedAccountingNumber value={row.menor120Importe} inThousands={inThousands} highlightNegative={highlightNegatives} />
                  </td>

                  {/* < 180 días */}
                  <td className="py-4 px-2 text-center text-base font-bold text-slate-700 tabular-nums">
                    <FormattedPartidasCount value={row.menor180Partidas} />
                  </td>
                  <td className="py-4 px-2 text-right text-base font-semibold text-slate-800 font-mono tabular-nums">
                    <FormattedAccountingNumber value={row.menor180Importe} inThousands={inThousands} highlightNegative={highlightNegatives} />
                  </td>

                  {/* > 180 días */}
                  <td className="py-4 px-2 text-center text-base font-bold text-slate-700 tabular-nums">
                    {row.mayor180Partidas && row.mayor180Partidas > 0 ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 font-bold text-base tabular-nums">
                        <FormattedPartidasCount value={row.mayor180Partidas} />
                      </span>
                    ) : '—'}
                  </td>
                  <td className="py-4 px-2 text-right text-base font-semibold text-slate-800 font-mono tabular-nums">
                    <FormattedAccountingNumber value={row.mayor180Importe} inThousands={inThousands} highlightNegative={highlightNegatives} />
                  </td>

                  {/* Total */}
                  <td className="py-4 px-2 text-center text-base font-black text-slate-900 bg-rose-50/30 tabular-nums">
                    <FormattedPartidasCount value={row.totalPartidas} />
                  </td>
                  <td className="py-4 px-3 text-right text-base font-black text-slate-900 bg-rose-50/30 font-mono tabular-nums">
                    <FormattedAccountingNumber value={row.totalImporte} inThousands={inThousands} highlightNegative={highlightNegatives} />
                  </td>
                </tr>
              ))
            )}
          </tbody>

          {/* Grand Total Row */}
          <tfoot>
            <tr className="bg-[#8A185B] text-white font-bold border-t-2 border-white/20 divide-x divide-white/20 sticky bottom-0 z-30">
              <td className="py-4 px-4 text-left font-black text-base uppercase tracking-wider text-white sticky left-0 z-30 bg-[#8A185B] w-48 min-w-[192px] shadow-[2px_0_6px_-1px_rgba(0,0,0,0.3)]">
                TOTAL CONSOLIDADO
              </td>
              <td className="py-4 px-2 text-center font-black text-base tabular-nums text-white">
                <FormattedPartidasCount value={activeTotal.menor90Partidas} className="text-white font-black" colorClass="text-white" />
              </td>
              <td className="py-4 px-2 text-right font-black text-base tabular-nums font-mono">
                <FormattedAccountingNumber 
                  value={activeTotal.menor90Importe} 
                  inThousands={inThousands} 
                  negativeColorClass="text-red-300 font-black" 
                  positiveColorClass="text-white font-black" 
                />
              </td>
              <td className="py-4 px-2 text-center font-black text-base tabular-nums text-white">
                <FormattedPartidasCount value={activeTotal.menor120Partidas} className="text-white font-black" colorClass="text-white" />
              </td>
              <td className="py-4 px-2 text-right font-black text-base tabular-nums font-mono">
                <FormattedAccountingNumber 
                  value={activeTotal.menor120Importe} 
                  inThousands={inThousands} 
                  negativeColorClass="text-red-300 font-black" 
                  positiveColorClass="text-white font-black" 
                />
              </td>
              <td className="py-4 px-2 text-center font-black text-base tabular-nums text-white">
                <FormattedPartidasCount value={activeTotal.menor180Partidas} className="text-white font-black" colorClass="text-white" />
              </td>
              <td className="py-4 px-2 text-right font-black text-base tabular-nums font-mono">
                <FormattedAccountingNumber 
                  value={activeTotal.menor180Importe} 
                  inThousands={inThousands} 
                  negativeColorClass="text-red-300 font-black" 
                  positiveColorClass="text-white font-black" 
                />
              </td>
              <td className="py-4 px-2 text-center font-black text-base tabular-nums text-white">
                <FormattedPartidasCount value={activeTotal.mayor180Partidas} className="text-white font-black" colorClass="text-white" />
              </td>
              <td className="py-4 px-2 text-right font-black text-base tabular-nums font-mono">
                <FormattedAccountingNumber 
                  value={activeTotal.mayor180Importe} 
                  inThousands={inThousands} 
                  negativeColorClass="text-red-300 font-black" 
                  positiveColorClass="text-white font-black" 
                />
              </td>
              <td className="py-4 px-2 text-center font-black text-base tabular-nums text-white bg-[#8A185B]">
                <FormattedPartidasCount value={activeTotal.totalPartidas} className="text-white font-black" colorClass="text-white" />
              </td>
              <td className="py-4 px-3 text-right font-black text-base tabular-nums font-mono bg-[#8A185B]">
                <FormattedAccountingNumber 
                  value={activeTotal.totalImporte} 
                  inThousands={inThousands} 
                  negativeColorClass="text-red-300 font-black" 
                  positiveColorClass="text-white font-black" 
                />
              </td>
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
};
