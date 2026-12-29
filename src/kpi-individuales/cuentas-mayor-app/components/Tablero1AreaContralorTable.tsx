import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Tablero1ContralorRow, ColumnMappingConfig, RawCuentasMayorRecord } from '../types';
import { extractUniqueYearsFromRecords, cleanYearValue, aggregateCuentasMayorData } from '../utils/excelParser';
import { FormattedAccountingNumber } from './FormattedAmount';
import { LiverpoolFilterCard } from './LiverpoolFilterCard';
import { 
  Download, 
  ChevronDown, 
  ChevronRight, 
  Check, 
  PlusSquare, 
  MinusSquare,
  Building2,
  UserCheck,
  TrendingUp,
  Search,
  RotateCcw,
  Copy,
  Users,
  BookmarkCheck,
  X,
  Award,
  Coins,
  CreditCard,
  Layers
} from 'lucide-react';
import * as XLSX from 'xlsx';

interface Tablero1AreaContralorTableProps {
  data: Tablero1ContralorRow[];
  total: {
    label: string;
    noSociedades: number;
    noCuentas: number;
    kpi2Q: number;
  };
  rawRecords?: RawCuentasMayorRecord[];
  mapping?: ColumnMappingConfig;
  onOpenMapping?: () => void;
  inThousands?: boolean;
}

export const Tablero1AreaContralorTable: React.FC<Tablero1AreaContralorTableProps> = ({
  data,
  total,
  rawRecords = [],
  mapping,
  inThousands: initialInThousands = true,
}) => {
  const [inThousands, setInThousands] = useState<boolean>(initialInThousands);
  // Filters matching Image 2
  const [selectedYear, setSelectedYear] = useState<string>('all');
  const [selectedTrimestre, setSelectedTrimestre] = useState<string[]>([]);
  const [selectedArea, setSelectedArea] = useState<string>('all');
  const [selectedContralor, setSelectedContralor] = useState<string>('all');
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

  // Dropdown states
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const [areaSearchTerm, setAreaSearchTerm] = useState<string>('');
  const [contralorSearchTerm, setContralorSearchTerm] = useState<string>('');
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown on click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setOpenDropdown(null);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const toggleDropdown = (name: string) => {
    setOpenDropdown(prev => prev === name ? null : name);
  };

  // Base data (filtered by Año column when selectedYear !== 'all')
  const yearFilteredBaseData = useMemo(() => {
    if (selectedYear !== 'all' && rawRecords && rawRecords.length > 0) {
      const yearRecords = rawRecords.filter(r => cleanYearValue(r.ano) === selectedYear.trim());
      if (yearRecords.length > 0) {
        return aggregateCuentasMayorData(yearRecords).tablero1Data;
      }
      return [];
    }
    return data;
  }, [data, rawRecords, selectedYear]);

  const uniqueAreas = useMemo(() => {
    return Array.from(new Set(yearFilteredBaseData.map(d => d.areaResponsable))).sort();
  }, [yearFilteredBaseData]);

  const filteredAreasList = useMemo(() => {
    if (!areaSearchTerm.trim()) return uniqueAreas;
    return uniqueAreas.filter(a => a.toLowerCase().includes(areaSearchTerm.toLowerCase()));
  }, [uniqueAreas, areaSearchTerm]);

  const uniqueContralores = useMemo(() => {
    return Array.from(new Set(yearFilteredBaseData.map(d => d.contralor).filter(Boolean))).sort();
  }, [yearFilteredBaseData]);

  const filteredContraloresList = useMemo(() => {
    if (!contralorSearchTerm.trim()) return uniqueContralores;
    return uniqueContralores.filter(c => c.toLowerCase().includes(contralorSearchTerm.toLowerCase()));
  }, [uniqueContralores, contralorSearchTerm]);

  // Total amounts per area and contralor
  const rowAmounts = useMemo(() => {
    const map = new Map<string, number>();
    if (rawRecords && rawRecords.length > 0) {
      rawRecords.forEach(r => {
        if (selectedYear !== 'all' && cleanYearValue(r.ano) !== selectedYear.trim()) return;
        const key = `${r.areaResponsable}|||${r.contralor}`;
        map.set(key, (map.get(key) || 0) + (Number(r.sumaTotal) || 0));
      });
    }
    return map;
  }, [rawRecords, selectedYear]);

  const resetFilters = () => {
    setSelectedYear('all');
    setSelectedTrimestre([]);
    setSelectedArea('all');
    setSelectedContralor('all');
    setQuickSearch('');
    setAreaSearchTerm('');
    setContralorSearchTerm('');
  };

  const hasActiveFilters = 
    selectedYear !== 'all' ||
    (selectedTrimestre.length > 0 && !selectedTrimestre.includes('all')) ||
    selectedArea !== 'all' || 
    selectedContralor !== 'all' ||
    quickSearch.trim() !== '';

  // Filter rows
  const filteredData = useMemo(() => {
    return yearFilteredBaseData.filter(r => {
      if (selectedArea !== 'all' && r.areaResponsable !== selectedArea) return false;
      if (selectedContralor !== 'all' && r.contralor !== selectedContralor) return false;
      if (quickSearch.trim()) {
        const q = quickSearch.toLowerCase();
        const matchArea = r.areaResponsable.toLowerCase().includes(q);
        const matchContralor = r.contralor.toLowerCase().includes(q);
        if (!matchArea && !matchContralor) return false;
      }
      return true;
    });
  }, [yearFilteredBaseData, selectedArea, selectedContralor, quickSearch]);

  const activeTotal = useMemo(() => {
    const soc = filteredData.reduce((s, r) => s + r.noSociedades, 0);
    const cta = filteredData.reduce((s, r) => s + r.noCuentas, 0);
    const kpi = filteredData.length > 0
      ? filteredData.reduce((s, r) => s + r.kpi2Q, 0) / filteredData.length
      : 0;
    return {
      label: 'TOTAL CONSOLIDADO',
      noSociedades: soc,
      noCuentas: cta,
      kpi2Q: kpi,
    };
  }, [filteredData]);

  const totalFilteredAmount = useMemo(() => {
    return filteredData.reduce((sum, r) => {
      const amt = rowAmounts.get(`${r.areaResponsable}|||${r.contralor}`) || 0;
      return sum + amt;
    }, 0);
  }, [filteredData, rowAmounts]);

  // Export to Excel
  const handleExport = () => {
    const exportRows = filteredData.map((r, idx) => ({
      '#': idx + 1,
      'Área Responsable': r.areaResponsable,
      'Contralor': r.contralor,
      'N° Asociados / Cuentas': r.noCuentas,
      'Q1': (r.kpi2Q > 10 ? (r.kpi2Q / 10) : r.kpi2Q).toFixed(1),
      'Q2': (r.kpi2Q > 10 ? (r.kpi2Q / 10) : r.kpi2Q).toFixed(1),
      'Q3': '—',
      'Q4': '—',
      'KPI Promedio': (r.kpi2Q > 10 ? (r.kpi2Q / 10) : r.kpi2Q).toFixed(1),
    }));

    const ws = XLSX.utils.json_to_sheet(exportRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'TABLA 1');
    XLSX.writeFile(wb, `LIVERPOOL_TABLA1_AREAS_CONTRALOR_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  // Copy table to clipboard
  const handleCopyTable = () => {
    const header = ['#', 'Área Responsable', 'Contralor', 'N° Asociados', 'Q1', 'Q2', 'Q3', 'Q4', 'KPI Prom'].join('\t');
    const rows = filteredData.map((r, idx) => {
      const qVal = (r.kpi2Q > 10 ? (r.kpi2Q / 10) : r.kpi2Q).toFixed(1);
      return [idx + 1, r.areaResponsable, r.contralor, r.noCuentas, qVal, qVal, '—', '—', qVal].join('\t');
    });
    const text = [header, ...rows].join('\n');
    navigator.clipboard.writeText(text);
    setCopiedToast(true);
    setTimeout(() => setCopiedToast(false), 2000);
  };

  return (
    <div className="bg-white rounded-3xl shadow-sm border border-pink-200/90 overflow-hidden mb-8" ref={dropdownRef}>
      
      {/* Banner Header matching Corporate Liverpool Standard */}
      <div className="bg-gradient-to-r from-[#8A185B] via-[#7D1A56] to-[#661144] text-white px-6 sm:px-8 py-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          {/* Title in high-contrast luxury serif */}
          <h2 className="text-2xl sm:text-3xl font-bold font-serif text-white tracking-tight">
            Área Responsable, Contralor y Cuentas de Mayor
          </h2>
        </div>

        {/* Action Buttons inside Banner */}
        <div className="flex items-center gap-3 flex-wrap shrink-0">
          {/* Botón de Miles y Pesos */}
          <div className="inline-flex items-center bg-white/15 p-1 rounded-2xl border border-white/20 text-xs shadow-xs">
            <button
              type="button"
              onClick={() => setInThousands(true)}
              className={`px-3 py-1.5 rounded-xl font-black transition-all cursor-pointer flex items-center gap-1.5 ${
                inThousands ? 'bg-white text-[#8A185B] shadow-xs' : 'text-white hover:bg-white/10'
              }`}
              title="Mostrar importes en miles de pesos ($k MXN)"
            >
              <Coins className="w-3.5 h-3.5 text-[#E86C1D]" />
              <span>En Miles ($k)</span>
            </button>
            <button
              type="button"
              onClick={() => setInThousands(false)}
              className={`px-3 py-1.5 rounded-xl font-black transition-all cursor-pointer flex items-center gap-1.5 ${
                !inThousands ? 'bg-white text-[#8A185B] shadow-xs' : 'text-white hover:bg-white/10'
              }`}
              title="Mostrar importes en pesos exactos ($ MXN)"
            >
              <span>Pesos ($)</span>
            </button>
          </div>

          <button
            onClick={handleCopyTable}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/20 text-white border border-white/25 transition-all cursor-pointer shadow-xs active:scale-98"
            title="Copiar contenido de la tabla al portapapeles"
          >
            <Copy className="w-3.5 h-3.5 text-pink-200" />
            <span>{copiedToast ? '¡Copiado!' : 'Copiar'}</span>
          </button>

          <button
            onClick={handleExport}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black bg-white text-[#8A185B] hover:bg-pink-50 transition-all cursor-pointer shadow-md active:scale-98"
            title="Exportar esta tabla a formato Excel"
          >
            <Download className="w-3.5 h-3.5 text-[#8A185B] stroke-[2.5]" />
            <span>Exportar Excel</span>
          </button>
        </div>
      </div>

      {/* 4 Dedicated Selectable Filter Cards */}
      <div className="p-5 bg-white border-b border-pink-100">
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

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          
          {/* Card 1: AÑO */}
          <LiverpoolFilterCard
            title="AÑO"
            allLabel="Todos los Años"
            allBadge={`${availableYears.length}`}
            options={availableYears.map(yr => ({ value: yr, label: yr }))}
            selected={selectedYear}
            onChange={setSelectedYear}
          />

          {/* Card 2: TRIMESTRE (Matching exact user screenshot) */}
          <LiverpoolFilterCard
            title="TRIMESTRE"
            allLabel="Todos los Trimestres (Q1 - Q4)"
            options={[
              { value: 'Q1', label: 'Q1 • Primer Trimestre', badge: 'KPI: 2.8' },
              { value: 'Q2', label: 'Q2 • Segundo Trimestre', badge: 'KPI: 2.8' },
              { value: 'Q3', label: 'Q3 • Tercer Trimestre', badge: 'KPI: 2.8' },
              { value: 'Q4', label: 'Q4 • Cuarto Trimestre', badge: 'KPI: 2.7' }
            ]}
            selected={selectedTrimestre}
            onChange={(vals: string[]) => setSelectedTrimestre(vals)}
            isMultiSelect={true}
          />

          {/* Card 3: ÁREA RESPONSABLE */}
          <LiverpoolFilterCard
            title="ÁREA RESPONSABLE"
            allLabel="Todas las Áreas"
            allBadge={`${uniqueAreas.length} Áreas`}
            options={uniqueAreas.map(a => ({ value: a, label: a }))}
            selected={selectedArea}
            onChange={setSelectedArea}
            enableSearch={true}
            searchPlaceholder="Buscar área..."
          />

          {/* Card 4: CONTRALOR RESPONSABLE */}
          <LiverpoolFilterCard
            title="CONTRALOR"
            allLabel="Todos los Contralores"
            allBadge={`${uniqueContralores.length} Contralores`}
            options={uniqueContralores.map(c => ({ value: c, label: c, badge: 'Contralor' }))}
            selected={selectedContralor}
            onChange={setSelectedContralor}
            enableSearch={true}
            searchPlaceholder="Buscar contralor..."
          />

        </div>
      </div>

      {/* Main Table with Frozen Headers and Frozen Área/Contralor Columns */}
      <div className="overflow-auto max-h-[620px] relative border-b border-pink-100">
        <table className="w-full border-collapse">
          <thead>
            <tr className="bg-[#8A185B] text-white border-b border-[#7D1A56] text-left h-12">
              <th className="py-3 px-4 text-sm font-bold uppercase tracking-wider text-white sticky top-0 left-0 z-40 bg-[#8A185B] w-52 min-w-[208px] max-w-[208px] border-r border-[#7D1A56]">
                <div className="flex items-center gap-2">
                  <Building2 className="w-4 h-4 text-pink-200" />
                  <span>ÁREA RESPONSABLE</span>
                  <span className="text-pink-300 text-xs font-normal">⇅</span>
                </div>
              </th>
              <th className="py-3 px-4 text-sm font-bold uppercase tracking-wider text-white sticky top-0 left-[208px] z-40 bg-[#8A185B] w-52 min-w-[208px] max-w-[208px] shadow-[4px_0_8px_-2px_rgba(0,0,0,0.2)] border-r border-[#7D1A56]">
                <div className="flex items-center gap-2">
                  <UserCheck className="w-4 h-4 text-pink-200" />
                  <span>CONTRALOR</span>
                  <span className="text-pink-300 text-xs font-normal">⇅</span>
                </div>
              </th>
              <th className="py-3 px-4 text-sm font-bold uppercase tracking-wider text-white text-center sticky top-0 z-20 bg-[#8A185B]">
                <div className="flex items-center justify-center gap-1.5">
                  <CreditCard className="w-4 h-4 text-pink-200" />
                  <span>CUENTAS DE MAYOR</span>
                  <span className="text-pink-300 text-xs font-normal">⇅</span>
                </div>
              </th>
              <th className="py-3 px-4 text-sm font-bold uppercase tracking-wider text-white text-right sticky top-0 z-20 bg-[#8A185B]">
                <div className="flex items-center justify-end gap-1.5">
                  <Coins className="w-4 h-4 text-[#E86C1D]" />
                  <span>IMPORTE TOTAL {inThousands ? '($k)' : '($)'}</span>
                </div>
              </th>
              <th className="py-3 px-3 text-sm font-bold uppercase tracking-wider text-white text-center sticky top-0 z-20 bg-[#8A185B]">
                <div className="flex items-center justify-center gap-1">
                  <span>Q1</span>
                  <span className="text-pink-300 text-xs font-normal">⇅</span>
                </div>
              </th>
              <th className="py-3 px-3 text-sm font-bold uppercase tracking-wider text-white text-center sticky top-0 z-20 bg-[#8A185B]">
                <div className="flex items-center justify-center gap-1">
                  <span>Q2</span>
                  <span className="text-pink-300 text-xs font-normal">⇅</span>
                </div>
              </th>
              <th className="py-3 px-3 text-sm font-bold uppercase tracking-wider text-white text-center sticky top-0 z-20 bg-[#8A185B]">
                <div className="flex items-center justify-center gap-1">
                  <span>Q3</span>
                  <span className="text-pink-300 text-xs font-normal">⇅</span>
                </div>
              </th>
              <th className="py-3 px-3 text-sm font-bold uppercase tracking-wider text-white text-center sticky top-0 z-20 bg-[#8A185B]">
                <div className="flex items-center justify-center gap-1">
                  <span>Q4</span>
                  <span className="text-pink-300 text-xs font-normal">⇅</span>
                </div>
              </th>
              <th className="py-3 px-4 text-sm font-bold uppercase tracking-wider text-[#E86C1D] text-center sticky top-0 z-20 bg-[#661144]">
                <div className="flex items-center justify-center gap-1.5">
                  <BookmarkCheck className="w-4 h-4 text-[#E86C1D]" />
                  <span>KPI PROM</span>
                  <span className="text-pink-300 text-xs font-normal">⇅</span>
                </div>
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-pink-100/70 bg-white">
            {filteredData.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-12 text-center text-slate-500">
                  <p className="text-base font-bold text-slate-700">No se encontraron registros con los filtros seleccionados.</p>
                  <button onClick={resetFilters} className="mt-2 text-sm font-black text-[#8A185B] hover:underline cursor-pointer">
                    Restablecer Filtros
                  </button>
                </td>
              </tr>
            ) : (
              filteredData.map((row, idx) => {
                const kpiVal = row.kpi2Q > 10 ? (row.kpi2Q / 10).toFixed(1) : row.kpi2Q.toFixed(1);
                const initialLetter = row.contralor ? row.contralor.trim().charAt(0).toUpperCase() : 'C';
                const rowAmount = rowAmounts.get(`${row.areaResponsable}|||${row.contralor}`) || 0;

                return (
                  <tr key={`${row.areaResponsable}-${row.contralor}-${idx}`} className="group hover:bg-pink-50/40 transition-colors">
                    {/* Área Responsable - Frozen sticky left-0 */}
                    <td className="py-4 px-4 sticky left-0 z-10 bg-white group-hover:bg-[#fcf5f7] transition-colors w-52 min-w-[208px] max-w-[208px] border-r border-pink-100">
                      <div className="flex items-center gap-2.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#E86C1D] shrink-0"></span>
                        <span className="text-base font-bold text-slate-900 tracking-tight">
                          {row.areaResponsable}
                        </span>
                      </div>
                    </td>

                    {/* Contralor - Frozen sticky left-[208px] */}
                    <td className="py-4 px-4 sticky left-[208px] z-10 bg-white group-hover:bg-[#fcf5f7] transition-colors w-52 min-w-[208px] max-w-[208px] shadow-[4px_0_8px_-2px_rgba(0,0,0,0.08)] border-r border-pink-200/80">
                      <div className="flex items-center gap-3">
                        <div className="w-7 h-7 rounded-full bg-[#8A185B] text-white flex items-center justify-center font-black text-xs shrink-0 shadow-2xs">
                          {initialLetter}
                        </div>
                        <span className="text-base font-semibold text-slate-800">
                          {row.contralor}
                        </span>
                      </div>
                    </td>

                    {/* Cuentas de Mayor */}
                    <td className="py-4 px-4 text-center">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-pink-50/80 border border-pink-200/80 font-bold text-slate-800 text-base tabular-nums">
                        <CreditCard className="w-4 h-4 text-[#8A185B]" />
                        <span>{row.noCuentas > 0 ? row.noCuentas : row.noSociedades}</span>
                      </span>
                    </td>

                    {/* Importe Total ($k / $) */}
                    <td className="py-4 px-4 text-right font-mono font-bold text-base text-slate-800 tabular-nums">
                      <FormattedAccountingNumber 
                        value={rowAmount} 
                        inThousands={inThousands} 
                        highlightNegative={true} 
                      />
                    </td>

                    {/* Q1 */}
                    <td className="py-4 px-3 text-center">
                      <span className="inline-block px-3 py-1 rounded-xl bg-pink-50/50 border border-pink-100 font-bold text-slate-800 text-base tabular-nums">
                        {kpiVal}
                      </span>
                    </td>

                    {/* Q2 */}
                    <td className="py-4 px-3 text-center">
                      <span className="inline-block px-3 py-1 rounded-xl bg-pink-50/50 border border-pink-100 font-bold text-slate-800 text-base tabular-nums">
                        {kpiVal}
                      </span>
                    </td>

                    {/* Q3 */}
                    <td className="py-4 px-3 text-center text-slate-400 font-bold text-base">
                      —
                    </td>

                    {/* Q4 */}
                    <td className="py-4 px-3 text-center text-slate-400 font-bold text-base">
                      —
                    </td>

                    {/* KPI PROM */}
                    <td className="py-4 px-4 text-center">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-pink-50 border border-pink-200 text-[#8A185B] font-black text-base tabular-nums">
                        <span className="w-2 h-2 rounded-full bg-[#E86C1D]"></span>
                        <span>{kpiVal}</span>
                      </span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>

          {/* Grand Total Row */}
          <tfoot>
            <tr className="bg-[#8A185B] text-white font-bold border-t-2 border-white/20 sticky bottom-0 z-30">
              <td className="py-4 px-4 text-left font-serif font-black text-base sm:text-lg tracking-tight text-white uppercase sticky left-0 z-30 bg-[#8A185B] w-52 min-w-[208px] max-w-[208px] border-r border-white/20">
                TOTAL GENERAL
              </td>
              <td className="py-4 px-4 text-left font-bold text-white text-base sticky left-[208px] z-30 bg-[#8A185B] w-52 min-w-[208px] max-w-[208px] shadow-[4px_0_8px_-2px_rgba(0,0,0,0.3)] border-r border-white/20">
              </td>
              <td className="py-4 px-4 text-center">
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/15 border border-white/20 text-white font-black text-sm tabular-nums shadow-xs">
                  <CreditCard className="w-4 h-4 text-pink-200" />
                  <span>{activeTotal.noCuentas.toLocaleString('en-US')}</span>
                </span>
              </td>
              <td className="py-4 px-4 text-right font-mono font-black text-base text-white tabular-nums">
                <FormattedAccountingNumber 
                  value={totalFilteredAmount} 
                  inThousands={inThousands} 
                  negativeColorClass="text-red-300 font-black" 
                  positiveColorClass="text-white font-black" 
                />
              </td>
              <td className="py-4 px-3 text-center font-bold text-pink-100 text-base tabular-nums">
                {(activeTotal.kpi2Q > 10 ? activeTotal.kpi2Q / 10 : activeTotal.kpi2Q).toFixed(1)}
              </td>
              <td className="py-4 px-3 text-center font-bold text-pink-100 text-base tabular-nums">
                {(activeTotal.kpi2Q > 10 ? activeTotal.kpi2Q / 10 : activeTotal.kpi2Q).toFixed(1)}
              </td>
              <td className="py-4 px-3 text-center text-pink-300 font-bold text-base">
                —
              </td>
              <td className="py-4 px-3 text-center text-pink-300 font-bold text-base">
                —
              </td>
              <td className="py-4 px-4 text-center">
                <span className="inline-flex items-center justify-center px-4 py-1.5 rounded-xl bg-[#E86C1D] text-white font-black text-base tabular-nums shadow-md">
                  {(activeTotal.kpi2Q > 10 ? activeTotal.kpi2Q / 10 : activeTotal.kpi2Q).toFixed(1)}
                </span>
              </td>
            </tr>
          </tfoot>
        </table>
      </div>

      {/* Sub-footer Caption Bar matching User's Screenshot */}
      <div className="px-6 py-3.5 bg-[#fdf9fa] border-t border-pink-200/80 flex items-center justify-end text-xs text-slate-600 gap-2">
        <div className="font-semibold text-slate-700">
          Mostrando <strong className="text-[#8A185B] font-black">{filteredData.length}</strong> de <strong className="text-slate-900 font-black">{data.length}</strong> asignaciones consolidadas
        </div>
      </div>
    </div>
  );
};
