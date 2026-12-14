import React, { useState, useMemo } from 'react';
import { 
  Building2, 
  Search, 
  ArrowUpDown, 
  ArrowUp, 
  ArrowDown, 
  Download, 
  Copy, 
  Check, 
  Layers, 
  ChevronDown, 
  ChevronRight, 
  Calendar,
  Filter,
  RefreshCw,
  UserCheck,
  Building,
  Coins,
  X,
  Award
} from 'lucide-react';
import { ContralorGeneralSummary, AsociadoRecord } from '../types';
import { 
  computeContralorGeneralSummary, 
  exportContralorGeneralToExcel, 
  getQuarterFromRecord,
  getQuarterFilterOptions
} from '../utils/excelParser';
import { FormattedAmount } from './FormattedAmount';
import { MultiSelectDropdown } from './MultiSelectDropdown';

interface ContralorGeneralTableProps {
  records?: AsociadoRecord[];
  summaries?: ContralorGeneralSummary[];
}

type SortField = 'contralor' | 'kpiProm' | 'numSociedades' | 'numAsociados' | 'importe' | 'partidas';
type SortDirection = 'asc' | 'desc';

/**
 * Regla oficial del Semáforo Liverpool:
 * 3.0 a 3.5 🟢 Verde (Excelente): Menta pastel #E8F8F0 / Verde esmeralda #0B7D4B
 * 2.0 a 2.99 🟡 Amarillo (Regular): Marfil / Crema #FEF9EC / Ámbar / Dorado #B86200
 * 1.0 a 1.99 🔴 Rojo (Crítico): Rosa rubor #FDF2F4 / Rojo alerta #DC2626
 */
const getKpiSemaforo = (val: number | null | undefined) => {
  if (val === null || val === undefined || isNaN(val) || val <= 0) {
    return {
      bg: '#F8FAFC',
      text: '#64748B',
      border: '#CBD5E1',
      level: 'Sin datos'
    };
  }
  if (val >= 3.0) {
    return {
      bg: '#E8F8F0',
      text: '#0B7D4B',
      border: '#0B7D4B40',
      level: 'Excelente (3.0 a 3.5)'
    };
  }
  if (val >= 2.0) {
    return {
      bg: '#FEF9EC',
      text: '#B86200',
      border: '#B8620040',
      level: 'Regular (2.0 a 2.99)'
    };
  }
  return {
    bg: '#FDF2F4',
    text: '#DC2626',
    border: '#DC262640',
    level: 'Crítico (1.0 a 1.99)'
  };
};

interface InteractiveTotalKpiCellProps {
  value: number;
}

const InteractiveTotalKpiCell: React.FC<InteractiveTotalKpiCellProps> = ({ value }) => {
  const [isHovered, setIsHovered] = useState(false);
  const sem = getKpiSemaforo(value);
  const formatted = value > 0 ? value.toFixed(1) : '-';

  return (
    <td 
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      title={`Total KPI (colTot): ${formatted} • ${sem.level}`}
      className="py-4 px-3 text-center transition-all duration-200 cursor-pointer select-none"
      style={{
        backgroundColor: isHovered && value > 0 ? sem.bg : '#8A185B',
        color: isHovered && value > 0 ? sem.text : '#FFFFFF'
      }}
    >
      <span 
        className="inline-flex items-center justify-center px-3.5 py-1.5 rounded-xl font-mono text-sm sm:text-base font-black shadow-xs transition-all duration-200"
        style={{
          backgroundColor: isHovered && value > 0 ? sem.bg : 'rgba(255, 255, 255, 0.12)',
          color: isHovered && value > 0 ? sem.text : '#FFFFFF',
          border: isHovered && value > 0 ? `1.5px solid ${sem.text}40` : '1px solid rgba(255, 255, 255, 0.2)'
        }}
      >
        {formatted}
      </span>
    </td>
  );
};

export const ContralorGeneralTable: React.FC<ContralorGeneralTableProps> = ({ 
  records, 
  summaries: initialSummaries 
}) => {
  const [search, setSearch] = useState('');
  const [selectedPeriodos, setSelectedPeriodos] = useState<string[]>([]);
  const [selectedContralores, setSelectedContralores] = useState<string[]>([]);
  const [sortField, setSortField] = useState<SortField>('kpiProm');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');
  const [expandedRowId, setExpandedRowId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Compute active summaries taking into account quarter filter
  const summaries = useMemo(() => {
    if (records && records.length > 0) {
      const filtered = records.filter(r => {
        if (selectedPeriodos.length > 0) {
          const q = getQuarterFromRecord(r);
          return (q !== null && selectedPeriodos.includes(q)) || (!!r.quarter && selectedPeriodos.includes(r.quarter));
        }
        return true;
      });
      return computeContralorGeneralSummary(filtered);
    }
    return initialSummaries || [];
  }, [records, initialSummaries, selectedPeriodos]);

  // Unique list of Contralores for filter dropdown
  const uniqueContralores = useMemo(() => {
    const set = new Set<string>(summaries.map(s => s.contralor));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'));
  }, [summaries]);

  // Filter summaries based on search and selected contralor
  const filteredSummaries = useMemo(() => {
    return summaries.filter(s => {
      const matchesContralor = selectedContralores.length === 0 || selectedContralores.includes(s.contralor);
      const term = search.toLowerCase().trim();
      const matchesSearch = !term || (
        s.contralor.toLowerCase().includes(term) ||
        s.sociedadesList.some(soc => soc.toLowerCase().includes(term)) ||
        s.areasList.some(a => a.toLowerCase().includes(term))
      );
      return matchesContralor && matchesSearch;
    });
  }, [summaries, search, selectedContralores]);

  // Sort summaries
  const sortedSummaries = useMemo(() => {
    return [...filteredSummaries].sort((a, b) => {
      let comparison = 0;
      switch (sortField) {
        case 'contralor':
          comparison = a.contralor.localeCompare(b.contralor, 'es');
          break;
        case 'kpiProm':
          comparison = (a.kpiProm || 0) - (b.kpiProm || 0);
          break;
        case 'numSociedades':
          comparison = a.numSociedades - b.numSociedades;
          break;
        case 'numAsociados':
          comparison = a.numAsociados - b.numAsociados;
          break;
        case 'importe':
          comparison = a.importe - b.importe;
          break;
        case 'partidas':
          comparison = a.partidas - b.partidas;
          break;
        default:
          comparison = 0;
      }
      return sortDirection === 'asc' ? comparison : -comparison;
    });
  }, [filteredSummaries, sortField, sortDirection]);

  // Overall Totals
  const totals = useMemo(() => {
    const base = sortedSummaries.reduce(
      (acc, s) => {
        acc.sociedades += s.numSociedades;
        acc.asociados += s.numAsociados;
        acc.importe += s.importe;
        acc.partidas += s.partidas;
        return acc;
      },
      { sociedades: 0, asociados: 0, importe: 0, partidas: 0 }
    );

    const kpiItems = sortedSummaries.filter(s => (s.kpiProm || 0) > 0);
    const totalKpiWeighted = kpiItems.reduce((acc, s) => acc + (s.kpiProm || 0) * (s.partidas || 1), 0);
    const totalKpiWeight = kpiItems.reduce((acc, s) => acc + (s.partidas || 1), 0);
    const globalKpiProm = totalKpiWeight > 0 ? Number((totalKpiWeighted / totalKpiWeight).toFixed(1)) : 0;

    return {
      ...base,
      globalKpiProm
    };
  }, [sortedSummaries]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(prev => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection(field === 'kpiProm' ? 'asc' : 'desc');
    }
  };

  const handleExport = () => {
    const periodSuffix = selectedPeriodos.length > 0 ? `_${selectedPeriodos.join('-')}` : '';
    exportContralorGeneralToExcel(
      sortedSummaries,
      `CONTRALORES_CONSOLIDADO${periodSuffix}_${new Date().toISOString().split('T')[0]}.xlsx`
    );
  };

  const handleCopyTable = () => {
    const headers = ['Contralor', 'KPI Prom', 'N° Sociedades', 'N° Asociados', 'Importe ($k)', 'Partidas'];
    const rows = sortedSummaries.map(s => [
      s.contralor,
      (s.kpiProm || 0).toFixed(1),
      s.numSociedades,
      s.numAsociados,
      Math.round(s.importe / 1000),
      s.partidas
    ]);
    const totalsRow = [
      'TOTAL GENERAL',
      totals.globalKpiProm.toFixed(1),
      totals.sociedades,
      totals.asociados,
      Math.round(totals.importe / 1000),
      totals.partidas
    ];

    const tsvContent = [
      headers.join('\t'),
      ...rows.map(r => r.join('\t')),
      totalsRow.join('\t')
    ].join('\n');

    navigator.clipboard.writeText(tsvContent).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  };

  const clearFilters = () => {
    setSearch('');
    setSelectedPeriodos([]);
    setSelectedContralores([]);
  };

  const isFilterActive = search !== '' || selectedPeriodos.length > 0 || selectedContralores.length > 0;

  return (
    <div className="bg-white rounded-2xl shadow-xs border border-pink-200 overflow-hidden">
      
      {/* Table Banner Header */}
      <div className="bg-gradient-to-r from-[#8A185B] via-[#7D1054] to-[#8E135F] text-white p-5 sm:p-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-pink-200 uppercase tracking-wider mb-1">
              <span className="w-2 h-2 rounded-full bg-amber-400" />
              <span>TABLA 4 • RESUMEN DE CONTRALORÍA</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-serif font-black tracking-tight text-white">
              Resumen Consolidado por Contralor
            </h2>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={handleCopyTable}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black bg-white/20 hover:bg-white/30 text-white border border-white/30 transition-all cursor-pointer active:scale-98 shadow-2xs"
              title="Copiar datos al portapapeles"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-300" />
                  <span>¡Copiado!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5 text-pink-200" />
                  <span>Copiar Tabla</span>
                </>
              )}
            </button>

            <button
              onClick={handleExport}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black bg-white text-[#8A185B] hover:bg-pink-50 transition-all cursor-pointer active:scale-98 shadow-sm"
              title="Descargar en Excel"
            >
              <Download className="w-3.5 h-3.5 text-[#8A185B]" />
              <span>Exportar Excel</span>
            </button>
          </div>
        </div>
      </div>

      {/* Control Bar: Filtros con diseño de tarjetas ejecutivas */}
      <div className="p-4 sm:p-5 bg-[#FFF9FA] border-b border-pink-200/80 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          
          {/* Card 1: CONTRALOR */}
          <div className="bg-white rounded-2xl p-3.5 sm:p-4 border border-pink-200 shadow-2xs border-t-4 border-t-[#8A185B] hover:shadow-xs transition-all flex flex-col justify-between min-h-[92px]">
            <div className="text-center font-serif text-xs font-black uppercase tracking-wider text-[#8A185B] mb-2">
              CONTRALOR
            </div>
            <MultiSelectDropdown
              options={uniqueContralores}
              selectedValues={selectedContralores}
              onChange={setSelectedContralores}
              placeholder={`Todos los Contralores (${uniqueContralores.length})`}
              searchable={true}
            />
          </div>

          {/* Card 2: TRIMESTRE */}
          <div className="bg-white rounded-2xl p-3.5 sm:p-4 border border-pink-200 shadow-2xs border-t-4 border-t-[#8A185B] hover:shadow-xs transition-all flex flex-col justify-between min-h-[92px]">
            <div className="text-center font-serif text-xs font-black uppercase tracking-wider text-[#8A185B] mb-2">
              TRIMESTRE
            </div>
            <MultiSelectDropdown
              options={getQuarterFilterOptions(records, 'importe')}
              selectedValues={selectedPeriodos}
              onChange={setSelectedPeriodos}
              placeholder="Todos los Trimestres (Q1 - Q4)"
            />
          </div>

          {/* Card 3: BÚSQUEDA */}
          <div className="bg-white rounded-2xl p-3.5 sm:p-4 border border-pink-200 shadow-2xs border-t-4 border-t-[#8A185B] hover:shadow-xs transition-all flex flex-col justify-between min-h-[92px]">
            <div className="text-center font-serif text-xs font-black uppercase tracking-wider text-[#8A185B] mb-2">
              RESPONSABLE / BÚSQUEDA
            </div>
            <div className="relative flex items-center">
              <Search className="w-4 h-4 text-[#8A185B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder="Buscar contralor, sociedad o área..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full bg-[#F8FAFC] hover:bg-slate-100/80 border border-slate-200/90 rounded-xl pl-9 pr-8 py-2 text-xs font-bold text-slate-800 placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-[#8A185B]/30 focus:border-[#8A185B] transition-all shadow-2xs"
              />
              {search && (
                <button
                  onClick={() => setSearch('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
                  title="Limpiar búsqueda"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

        </div>

        {/* Active Filters Summary & Reset */}
        {isFilterActive && (
          <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-bold text-[#8A185B]">Filtros activos:</span>
              {selectedContralores.length > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-pink-100 text-[#8A185B] font-semibold text-[11px] max-w-[240px] truncate">
                  Contralor: {selectedContralores.join(', ')}
                </span>
              )}
              {selectedPeriodos.length > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-pink-100 text-[#8A185B] font-semibold text-[11px]">
                  Trimestre: {selectedPeriodos.join(', ')}
                </span>
              )}
              {search && (
                <span className="px-2 py-0.5 rounded-full bg-pink-100 text-[#8A185B] font-semibold text-[11px]">
                  Búsqueda: {search}
                </span>
              )}
            </div>

            <button
              onClick={clearFilters}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-bold text-[#8E135F] bg-pink-100/80 hover:bg-pink-200 transition-all cursor-pointer shadow-2xs"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Restablecer Filtros</span>
            </button>
          </div>
        )}
      </div>

      {/* Main Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-[#FAF0F4] border-b border-pink-200 text-sm sm:text-base font-black text-[#8A185B] uppercase tracking-wider">
              <th className="py-3.5 px-3 w-10 text-center">
                #
              </th>

              {/* Columna: Contralor */}
              <th 
                onClick={() => handleSort('contralor')}
                className="py-3.5 px-4 cursor-pointer hover:bg-pink-100/70 transition-colors select-none group min-w-[200px]"
              >
                <div className="flex items-center gap-1.5">
                  <UserCheck className="w-4 h-4 text-[#8A185B]" />
                  <span>Contralor</span>
                  <span className="text-slate-400 group-hover:text-[#8A185B]">
                    {sortField === 'contralor' ? (
                      sortDirection === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-[#8A185B]" /> : <ArrowDown className="w-3.5 h-3.5 text-[#8A185B]" />
                    ) : (
                      <ArrowUpDown className="w-3 h-3 opacity-40" />
                    )}
                  </span>
                </div>
              </th>

              {/* Columna: KPI Promedio */}
              <th 
                onClick={() => handleSort('kpiProm')}
                className="py-3.5 px-3 cursor-pointer hover:bg-pink-100/70 transition-colors select-none group text-center w-28"
                title="Ordenar por KPI Promedio"
              >
                <div className="flex items-center justify-center gap-1">
                  <Award className="w-4 h-4 text-[#8A185B]" />
                  <span>KPI Prom</span>
                  <span className="text-slate-400 group-hover:text-[#8A185B]">
                    {sortField === 'kpiProm' ? (
                      sortDirection === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-[#8A185B]" /> : <ArrowDown className="w-3.5 h-3.5 text-[#8A185B]" />
                    ) : (
                      <ArrowUpDown className="w-2.5 h-2.5 opacity-40" />
                    )}
                  </span>
                </div>
              </th>

              {/* Columna: N° Sociedades */}
              <th 
                onClick={() => handleSort('numSociedades')}
                className="py-3.5 px-3.5 cursor-pointer hover:bg-pink-100/70 transition-colors select-none group text-center w-36"
              >
                <div className="flex items-center justify-center gap-1.5">
                  <Building className="w-4 h-4 text-[#8A185B]" />
                  <span>N° Sociedades</span>
                  <span className="text-slate-400 group-hover:text-[#8A185B]">
                    {sortField === 'numSociedades' ? (
                      sortDirection === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-[#8A185B]" /> : <ArrowDown className="w-3.5 h-3.5 text-[#8A185B]" />
                    ) : (
                      <ArrowUpDown className="w-2.5 h-2.5 opacity-40" />
                    )}
                  </span>
                </div>
              </th>

              {/* Columna: N° Asociados */}
              <th 
                onClick={() => handleSort('numAsociados')}
                className="py-3.5 px-3.5 cursor-pointer hover:bg-pink-100/70 transition-colors select-none group text-center w-36"
              >
                <div className="flex items-center justify-center gap-1.5">
                  <UserCheck className="w-4 h-4 text-[#8A185B]" />
                  <span>N° Asociados</span>
                  <span className="text-slate-400 group-hover:text-[#8A185B]">
                    {sortField === 'numAsociados' ? (
                      sortDirection === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-[#8A185B]" /> : <ArrowDown className="w-3.5 h-3.5 text-[#8A185B]" />
                    ) : (
                      <ArrowUpDown className="w-2.5 h-2.5 opacity-40" />
                    )}
                  </span>
                </div>
              </th>

              {/* Columna: Importe */}
              <th 
                onClick={() => handleSort('importe')}
                className="py-3.5 px-4 cursor-pointer hover:bg-pink-100/70 transition-colors select-none group text-right min-w-[160px]"
              >
                <div className="flex items-center justify-end gap-1.5">
                  <Coins className="w-4 h-4 text-[#8A185B]" />
                  <span>Importe ($k MXN)</span>
                  <span className="text-slate-400 group-hover:text-[#8A185B]">
                    {sortField === 'importe' ? (
                      sortDirection === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-[#8A185B]" /> : <ArrowDown className="w-3.5 h-3.5 text-[#8A185B]" />
                    ) : (
                      <ArrowUpDown className="w-3 h-3 opacity-40" />
                    )}
                  </span>
                </div>
              </th>

              {/* Columna: Partidas */}
              <th 
                onClick={() => handleSort('partidas')}
                className="py-3.5 px-3.5 cursor-pointer hover:bg-pink-100/70 transition-colors select-none group text-center w-32"
              >
                <div className="flex items-center justify-center gap-1.5">
                  <Layers className="w-4 h-4 text-[#8A185B]" />
                  <span>Partidas</span>
                  <span className="text-slate-400 group-hover:text-[#8A185B]">
                    {sortField === 'partidas' ? (
                      sortDirection === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-[#8A185B]" /> : <ArrowDown className="w-3.5 h-3.5 text-[#8A185B]" />
                    ) : (
                      <ArrowUpDown className="w-2.5 h-2.5 opacity-40" />
                    )}
                  </span>
                </div>
              </th>

              <th className="py-3.5 px-3 text-center w-16">
                Detalle
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-pink-100 text-xs text-slate-700 font-medium">
            {sortedSummaries.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-12 text-center text-slate-500">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <Search className="w-8 h-8 text-pink-300" />
                    <p className="font-bold text-slate-700">No se encontraron contralores con los filtros seleccionados.</p>
                  </div>
                </td>
              </tr>
            ) : (
              sortedSummaries.map((item, idx) => {
                const isExpanded = expandedRowId === item.id;

                return (
                  <React.Fragment key={item.id}>
                    <tr 
                      onClick={() => setExpandedRowId(isExpanded ? null : item.id)}
                      className={`hover:bg-pink-50/70 transition-colors cursor-pointer ${
                        isExpanded ? 'bg-pink-50/90 font-semibold' : idx % 2 === 0 ? 'bg-white' : 'bg-[#FDFBFC]'
                      }`}
                    >
                      <td className="py-3 px-3 text-center text-slate-400 text-sm font-mono font-bold">
                        {idx + 1}
                      </td>

                      {/* Contralor */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-full bg-[#7D1054] text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-2xs">
                            {item.contralor.charAt(0)}
                          </div>
                          <div>
                            <span className="font-semibold text-slate-900 text-sm sm:text-base">
                              {item.contralor}
                            </span>
                            {item.areasList.length > 0 && (
                              <div className="text-[11px] text-slate-500 font-medium truncate max-w-xs">
                                {item.areasList.join(', ')}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* KPI Promedio */}
                      <td className="py-3 px-3 text-center">
                        {(() => {
                          const val = item.kpiProm || 0;
                          const isScale100 = val > 10;
                          const isHigh = isScale100 ? val >= 90 : val >= 2.5;
                          const isMid = isScale100 ? val >= 80 : val >= 2.0;

                          const colorClass = val === 0
                            ? 'bg-slate-50 text-slate-500 border-slate-200'
                            : isHigh
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : isMid
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-rose-50 text-rose-800 border-rose-200';

                          return (
                            <span className={`inline-flex items-center justify-center px-2.5 py-1 rounded-full text-xs sm:text-sm font-black shadow-2xs border ${colorClass}`}>
                              {val > 0 ? val.toFixed(1) : '-'}
                            </span>
                          );
                        })()}
                      </td>

                      {/* N° Sociedades */}
                      <td className="py-3 px-3.5 text-center">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-100 text-slate-900 font-mono font-black text-sm sm:text-base border border-slate-200 shadow-2xs">
                          {item.numSociedades}
                        </span>
                      </td>

                      {/* N° Asociados */}
                      <td className="py-3 px-3.5 text-center">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-pink-50 text-[#8A185B] font-mono font-black text-sm sm:text-base border border-pink-200 shadow-2xs">
                          {item.numAsociados.toLocaleString('es-MX')}
                        </span>
                      </td>

                      {/* Importe */}
                      <td className="py-3 px-4 text-right font-mono font-bold">
                        <FormattedAmount 
                          value={item.importe} 
                          inThousands={true}
                          decimals={0}
                          showSymbol={false}
                          className="text-sm sm:text-base font-black"
                        />
                      </td>

                      {/* Partidas */}
                      <td className="py-3 px-3.5 text-center">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 font-mono font-bold text-xs sm:text-sm">
                          {item.partidas.toLocaleString('es-MX')}
                        </span>
                      </td>

                      {/* Detalle button */}
                      <td className="py-3 px-3 text-center">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setExpandedRowId(isExpanded ? null : item.id);
                          }}
                          className="p-1.5 rounded-lg text-[#8E135F] hover:bg-pink-100 transition-all cursor-pointer"
                          title={isExpanded ? 'Ocultar sociedades' : 'Ver sociedades asignadas'}
                        >
                          {isExpanded ? (
                            <ChevronDown className="w-4 h-4 text-[#8A185B]" />
                          ) : (
                            <ChevronRight className="w-4 h-4 text-slate-400" />
                          )}
                        </button>
                      </td>
                    </tr>

                    {/* Expandable row: Sociedades list */}
                    {isExpanded && (
                      <tr className="bg-[#FFF5F8]">
                        <td colSpan={8} className="p-4 border-y border-pink-200">
                          <div className="bg-white rounded-xl p-4 border border-pink-200 shadow-xs space-y-3">
                            <div className="flex items-center justify-between flex-wrap gap-2">
                              <div className="flex items-center gap-2">
                                <Building className="w-4 h-4 text-[#8A185B]" />
                                <span className="font-serif font-black text-xs uppercase text-[#8A185B]">
                                  Sociedades asignadas a {item.contralor}
                                </span>
                                <span className="text-[11px] px-2 py-0.5 rounded-full bg-pink-100 text-[#8E135F] font-bold">
                                  {item.sociedadesList.length} sociedades
                                </span>
                              </div>
                              <span className="text-xs text-slate-500 font-mono">
                                Total registros: {item.recordsCount.toLocaleString('es-MX')}
                              </span>
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {item.sociedadesList.map((soc, sIdx) => (
                                <span 
                                  key={sIdx}
                                  className="inline-flex items-center px-2.5 py-1 rounded-lg bg-pink-50/60 border border-pink-100 text-slate-800 text-xs font-semibold shadow-2xs"
                                >
                                  {soc}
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

          {/* Totals Summary Footer con Semáforo Interactivo */}
          {sortedSummaries.length > 0 && (
            <tfoot>
              <tr className="bg-[#8A185B] text-white font-black text-sm sm:text-base border-t-2 border-white/20">
                <td className="py-4 px-3 text-center">
                  <UserCheck className="w-5 h-5 text-white mx-auto" />
                </td>
                
                {/* TOTAL GENERAL */}
                <td className="py-4 px-4 font-serif text-base sm:text-lg uppercase tracking-wide text-white font-black">
                  <span>TOTAL GENERAL ({sortedSummaries.length} CONTRALORES) • TOTAL CONSOLIDADO</span>
                </td>

                {/* Total KPI Promedio - Semáforo Interactivo */}
                <InteractiveTotalKpiCell value={totals.globalKpiProm} />

                {/* Total Sociedades */}
                <td className="py-4 px-3.5 text-center">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white/10 text-white font-mono text-sm sm:text-base font-black shadow-2xs border border-white/20">
                    {totals.sociedades}
                  </span>
                </td>

                {/* Total Asociados */}
                <td className="py-4 px-3.5 text-center">
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-white/10 text-white font-mono text-sm sm:text-base font-black shadow-2xs border border-white/20">
                    {totals.asociados.toLocaleString('es-MX')}
                  </span>
                </td>

                {/* Total Importe */}
                <td className="py-4 px-4 text-right font-mono font-bold">
                  <FormattedAmount 
                    value={totals.importe} 
                    inThousands={true}
                    decimals={0}
                    showSymbol={false}
                    positiveColor="text-white font-black"
                    negativeColor="text-rose-200 font-black"
                    className="text-sm sm:text-base font-black"
                  />
                </td>

                {/* Total Partidas */}
                <td className="py-4 px-3.5 text-center">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white/10 text-white font-mono text-sm sm:text-base font-black shadow-2xs border border-white/20">
                    {totals.partidas.toLocaleString('es-MX')}
                  </span>
                </td>

                <td className="py-4 px-3 text-center text-white text-xs sm:text-sm font-black">
                  Global
                </td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      {/* Table Footer info */}
      <div className="p-3 bg-white border-t border-pink-200/80 flex items-center justify-end text-xs text-slate-500">
        <div className="font-bold text-[#8A185B]">
          Mostrando {sortedSummaries.length} de {summaries.length} contralores
        </div>
      </div>
    </div>
  );
};
