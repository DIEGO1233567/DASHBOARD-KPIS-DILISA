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
  Clock,
  AlertTriangle,
  CheckCircle2,
  X,
  Award
} from 'lucide-react';
import { ContralorAntiguedadSummary, AsociadoRecord } from '../types';
import { 
  computeContralorAntiguedadSummary, 
  exportContralorAntiguedadToExcel, 
  getQuarterFromRecord,
  getQuarterFilterOptions
} from '../utils/excelParser';
import { FormattedAmount } from './FormattedAmount';
import { MultiSelectDropdown } from './MultiSelectDropdown';

interface ContralorAntiguedadTableProps {
  records?: AsociadoRecord[];
  summaries?: ContralorAntiguedadSummary[];
}

type AgingFilterMode = 'menor90' | 'mayor90';
type SortField = 'contralor' | 'sociedades' | 'asociados' | 'importe' | 'partidas';
type SortDirection = 'asc' | 'desc';

export const ContralorAntiguedadTable: React.FC<ContralorAntiguedadTableProps> = ({ 
  records, 
  summaries: initialSummaries 
}) => {
  // Mode controlled by the two buttons: "MENOR A 90" and "Mayor a 90 días"
  const [agingFilter, setAgingFilter] = useState<AgingFilterMode>('menor90');
  const [search, setSearch] = useState('');
  const [selectedPeriodos, setSelectedPeriodos] = useState<string[]>([]);
  const [selectedContralores, setSelectedContralores] = useState<string[]>([]);
  const [sortField, setSortField] = useState<SortField>('importe');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');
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
      return computeContralorAntiguedadSummary(filtered);
    }
    return initialSummaries || [];
  }, [records, initialSummaries, selectedPeriodos]);

  // Unique list of Contralores
  const uniqueContralores = useMemo(() => {
    const set = new Set<string>(summaries.map(s => s.contralor));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'));
  }, [summaries]);

  // Filter summaries based on search and selected contralor
  const filteredSummaries = useMemo(() => {
    return summaries.filter(s => {
      const matchesContralor = selectedContralores.length === 0 || selectedContralores.includes(s.contralor);
      const term = search.toLowerCase().trim();
      const matchesTerm = !term || (
        s.contralor.toLowerCase().includes(term) ||
        s.sociedadesList.some(soc => soc.toLowerCase().includes(term)) ||
        s.areasList.some(a => a.toLowerCase().includes(term))
      );
      return matchesContralor && matchesTerm;
    });
  }, [summaries, search, selectedContralores]);

  // Extract dynamic column values based on agingFilter
  const getRowValues = (s: ContralorAntiguedadSummary) => {
    const isMenor = agingFilter === 'menor90';
    return {
      contralor: s.contralor,
      sociedades: isMenor 
        ? (s.sociedadesMenor90List.length || s.numSociedades)
        : (s.sociedadesMayor90List.length || s.numSociedades),
      sociedadesList: isMenor 
        ? (s.sociedadesMenor90List.length > 0 ? s.sociedadesMenor90List : s.sociedadesList) 
        : (s.sociedadesMayor90List.length > 0 ? s.sociedadesMayor90List : s.sociedadesList),
      asociados: isMenor ? s.asociadosMenor90Count : s.asociadosMayor90Count,
      importe: isMenor ? s.saldoMenor90 : s.saldoMayor90,
      partidas: isMenor ? s.partidasMenor90 : s.partidasMayor90,
    };
  };

  // Sort summaries
  const sortedSummaries = useMemo(() => {
    return [...filteredSummaries].sort((a, b) => {
      const valsA = getRowValues(a);
      const valsB = getRowValues(b);
      let comparison = 0;
      switch (sortField) {
        case 'contralor':
          comparison = valsA.contralor.localeCompare(valsB.contralor, 'es');
          break;
        case 'sociedades':
          comparison = valsA.sociedades - valsB.sociedades;
          break;
        case 'asociados':
          comparison = valsA.asociados - valsB.asociados;
          break;
        case 'importe':
          comparison = valsA.importe - valsB.importe;
          break;
        case 'partidas':
          comparison = valsA.partidas - valsB.partidas;
          break;
        default:
          comparison = 0;
      }
      return sortDirection === 'asc' ? comparison : -comparison;
    });
  }, [filteredSummaries, sortField, sortDirection, agingFilter]);

  // Active Totals
  const totals = useMemo(() => {
    return sortedSummaries.reduce(
      (acc, s) => {
        const v = getRowValues(s);
        acc.sociedades += v.sociedades;
        acc.asociados += v.asociados;
        acc.importe += v.importe;
        acc.partidas += v.partidas;
        return acc;
      },
      { sociedades: 0, asociados: 0, importe: 0, partidas: 0 }
    );
  }, [sortedSummaries, agingFilter]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(prev => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection(field === 'contralor' ? 'asc' : 'desc');
    }
  };

  const getSortIcon = (field: SortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="w-3 h-3 opacity-40" />;
    }
    return sortDirection === 'asc' ? (
      <ArrowUp className="w-3.5 h-3.5 text-[#8A185B]" />
    ) : (
      <ArrowDown className="w-3.5 h-3.5 text-[#8A185B]" />
    );
  };

  const isMenor = agingFilter === 'menor90';

  const handleExport = () => {
    const periodSuffix = selectedPeriodos.length > 0 ? `_${selectedPeriodos.join('-')}` : '';
    const modeSuffix = isMenor ? '_MENOR90' : '_MAYOR90';
    exportContralorAntiguedadToExcel(
      sortedSummaries,
      agingFilter,
      `CONTRALOR_ANTIGUEDAD${modeSuffix}${periodSuffix}_${new Date().toISOString().split('T')[0]}.xlsx`
    );
  };

  const handleCopyTable = () => {
    const headers = ['CONTRALOR', 'SOCIEDADES', 'ASOCIADOS', 'IMPORTE ($k)', 'PARTIDAS'];
    const rows = sortedSummaries.map(s => {
      const v = getRowValues(s);
      return [
        v.contralor,
        v.sociedades,
        v.asociados,
        Math.round(v.importe / 1000),
        v.partidas
      ];
    });
    const totalsRow = [
      'TOTAL GENERAL',
      totals.sociedades,
      totals.asociados,
      Math.round(totals.importe / 1000),
      totals.partidas
    ];

    const tsvContent = [
      `VISTA: ${isMenor ? 'MENOR A 90 DÍAS' : 'MAYOR A 90 DÍAS'}`,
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
              <span>TABLA 5 • CONTRALOR Y ANTIGÜEDAD</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-serif font-black tracking-tight text-white">
              Contralor y Antigüedad de Partidas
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
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          
          {/* Card 1: SELECCIONAR CORTE (MENOR A 90 / MAYOR A 90 DÍAS) */}
          <div className="bg-white rounded-2xl p-3.5 sm:p-4 border border-pink-200 shadow-2xs border-t-4 border-t-[#8A185B] hover:shadow-xs transition-all flex flex-col justify-between min-h-[92px]">
            <div className="text-center font-serif text-xs font-black uppercase tracking-wider text-[#8A185B] mb-2">
              CORTE DE ANTIGÜEDAD
            </div>
            <div className="grid grid-cols-2 gap-1.5 bg-[#F8FAFC] p-1 rounded-xl border border-slate-200/90">
              <button
                type="button"
                onClick={() => setAgingFilter('menor90')}
                className={`py-1.5 px-2 rounded-lg text-xs font-black transition-all cursor-pointer text-center ${
                  isMenor
                    ? 'bg-[#8A185B] text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white'
                }`}
              >
                &lt; 90 Días
              </button>
              <button
                type="button"
                onClick={() => setAgingFilter('mayor90')}
                className={`py-1.5 px-2 rounded-lg text-xs font-black transition-all cursor-pointer text-center ${
                  !isMenor
                    ? 'bg-[#8A185B] text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white'
                }`}
              >
                &gt; 90 Días
              </button>
            </div>
          </div>

          {/* Card 2: CONTRALOR */}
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

          {/* Card 3: TRIMESTRE */}
          <div className="bg-white rounded-2xl p-3.5 sm:p-4 border border-pink-200 shadow-2xs border-t-4 border-t-[#8A185B] hover:shadow-xs transition-all flex flex-col justify-between min-h-[92px]">
            <div className="text-center font-serif text-xs font-black uppercase tracking-wider text-[#8A185B] mb-2">
              TRIMESTRE
            </div>
            <MultiSelectDropdown
              options={getQuarterFilterOptions(records, 'importe', agingFilter)}
              selectedValues={selectedPeriodos}
              onChange={setSelectedPeriodos}
              placeholder="Todos los Trimestres (Q1 - Q4)"
            />
          </div>

          {/* Card 4: BÚSQUEDA */}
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
              <span className="px-2 py-0.5 rounded-full bg-pink-100 text-[#8A185B] font-semibold text-[11px]">
                Corte: {isMenor ? '<90 días' : '>90 días'}
              </span>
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

      {/* Main Table: CONTRALOR | SOCIEDADES | ASOCIADOS | IMPORTE | PARTIDAS */}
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
                  <span>CONTRALOR</span>
                  <span className="text-slate-400 group-hover:text-[#8A185B]">
                    {sortField === 'contralor' ? (
                      sortDirection === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-[#8A185B]" /> : <ArrowDown className="w-3.5 h-3.5 text-[#8A185B]" />
                    ) : (
                      <ArrowUpDown className="w-3 h-3 opacity-40" />
                    )}
                  </span>
                </div>
              </th>

              {/* Columna: Sociedades */}
              <th 
                onClick={() => handleSort('sociedades')}
                className="py-3.5 px-3.5 cursor-pointer hover:bg-pink-100/70 transition-colors select-none group text-center w-36"
              >
                <div className="flex items-center justify-center gap-1.5">
                  <Building className="w-4 h-4 text-[#8A185B]" />
                  <span>SOCIEDADES</span>
                  <span className="text-slate-400 group-hover:text-[#8A185B]">
                    {sortField === 'sociedades' ? (
                      sortDirection === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-[#8A185B]" /> : <ArrowDown className="w-3.5 h-3.5 text-[#8A185B]" />
                    ) : (
                      <ArrowUpDown className="w-2.5 h-2.5 opacity-40" />
                    )}
                  </span>
                </div>
              </th>

              {/* Columna: Asociados */}
              <th 
                onClick={() => handleSort('asociados')}
                className="py-3.5 px-3.5 cursor-pointer hover:bg-pink-100/70 transition-colors select-none group text-center w-36"
              >
                <div className="flex items-center justify-center gap-1.5">
                  <UserCheck className="w-4 h-4 text-[#8A185B]" />
                  <span>ASOCIADOS</span>
                  <span className="text-slate-400 group-hover:text-[#8A185B]">
                    {sortField === 'asociados' ? (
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
                  <span>IMPORTE ($k MXN)</span>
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
                  <span>PARTIDAS</span>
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
                <td colSpan={7} className="py-12 text-center text-slate-500">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <Search className="w-8 h-8 text-pink-300" />
                    <p className="font-bold text-slate-700">No se encontraron registros con los filtros seleccionados.</p>
                  </div>
                </td>
              </tr>
            ) : (
              sortedSummaries.map((item, idx) => {
                const isExpanded = expandedRowId === item.id;
                const vals = getRowValues(item);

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

                      {/* CONTRALOR */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-full bg-[#7D1054] text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-2xs">
                            {vals.contralor.charAt(0)}
                          </div>
                          <div>
                            <span className="font-semibold text-slate-900 text-sm sm:text-base">
                              {vals.contralor}
                            </span>
                            {item.areasList.length > 0 && (
                              <div className="text-[11px] text-slate-500 font-medium truncate max-w-xs">
                                {item.areasList.join(', ')}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* SOCIEDADES */}
                      <td className="py-3 px-3.5 text-center">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-100 text-slate-900 font-mono font-black text-sm sm:text-base border border-slate-200 shadow-2xs">
                          {vals.sociedades}
                        </span>
                      </td>

                      {/* ASOCIADOS */}
                      <td className="py-3 px-3.5 text-center">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-pink-50 text-[#8A185B] font-mono font-black text-sm sm:text-base border border-pink-200 shadow-2xs">
                          {vals.asociados.toLocaleString('es-MX')}
                        </span>
                      </td>

                      {/* IMPORTE */}
                      <td className="py-3 px-4 text-right font-mono font-bold">
                        <FormattedAmount 
                          value={vals.importe} 
                          inThousands={true}
                          decimals={0}
                          showSymbol={false}
                          className="text-sm sm:text-base font-black"
                        />
                      </td>

                      {/* PARTIDAS */}
                      <td className="py-3 px-3.5 text-center">
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800 font-mono font-bold text-xs sm:text-sm">
                          {vals.partidas.toLocaleString('es-MX')}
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
                          title={isExpanded ? 'Ocultar detalle' : 'Ver detalle'}
                        >
                          {isExpanded ? (
                            <ChevronDown className="w-4 h-4 text-[#8A185B]" />
                          ) : (
                            <ChevronRight className="w-4 h-4 text-slate-400" />
                          )}
                        </button>
                      </td>
                    </tr>

                    {/* Expandable row: Breakdown and Societies */}
                    {isExpanded && (
                      <tr className="bg-[#FFF5F8]">
                        <td colSpan={7} className="p-4 border-y border-pink-200">
                          <div className="bg-white rounded-xl p-4 border border-pink-200 shadow-xs space-y-3">
                            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-pink-100 pb-2">
                              <span className="font-serif font-black text-xs uppercase text-[#8A185B] flex items-center gap-1.5">
                                <Building className="w-3.5 h-3.5 text-[#8A185B]" />
                                Detalle comparativo por antigüedad de {item.contralor}
                              </span>
                              <span className="text-xs text-slate-500 font-mono">
                                Total Partidas: {item.totalPartidas.toLocaleString('es-MX')}
                              </span>
                            </div>

                            {/* Comparison Side-by-Side */}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                              {/* Menor a 90 */}
                              <div className={`p-3 rounded-xl border ${
                                isMenor ? 'bg-pink-50/60 border-pink-300' : 'bg-slate-50 border-slate-200'
                              }`}>
                                <div className="flex items-center justify-between font-bold text-[#8A185B] mb-1">
                                  <span>Corte &lt; 90 Días:</span>
                                  <span className="font-mono">{item.partidasMenor90.toLocaleString('es-MX')} partidas</span>
                                </div>
                                <div className="text-slate-600 flex justify-between font-mono">
                                  <span>Importe:</span>
                                  <FormattedAmount value={item.saldoMenor90} inThousands={true} decimals={0} />
                                </div>
                                <div className="text-slate-600 flex justify-between font-mono mt-0.5">
                                  <span>Asociados:</span>
                                  <span>{item.asociadosMenor90Count.toLocaleString('es-MX')}</span>
                                </div>
                              </div>

                              {/* Mayor a 90 */}
                              <div className={`p-3 rounded-xl border ${
                                !isMenor ? 'bg-pink-50/60 border-pink-300' : 'bg-slate-50 border-slate-200'
                              }`}>
                                <div className="flex items-center justify-between font-bold text-[#8E135F] mb-1">
                                  <span>Corte &gt; 90 Días:</span>
                                  <span className="font-mono">{item.partidasMayor90.toLocaleString('es-MX')} partidas</span>
                                </div>
                                <div className="text-slate-600 flex justify-between font-mono">
                                  <span>Importe:</span>
                                  <FormattedAmount value={item.saldoMayor90} inThousands={true} decimals={0} />
                                </div>
                                <div className="text-slate-600 flex justify-between font-mono mt-0.5">
                                  <span>Asociados:</span>
                                  <span>{item.asociadosMayor90Count.toLocaleString('es-MX')}</span>
                                </div>
                              </div>
                            </div>

                            {/* Sociedades List */}
                            <div className="pt-1">
                              <span className="text-[11px] font-bold text-slate-500 block mb-1">
                                Sociedades asociadas en este corte ({vals.sociedadesList.length}):
                              </span>
                              <div className="flex flex-wrap gap-1.5">
                                {vals.sociedadesList.map((soc, sIdx) => (
                                  <span
                                    key={sIdx}
                                    className="inline-flex items-center px-2.5 py-1 rounded-lg bg-pink-50/60 border border-pink-100 text-slate-800 text-xs font-semibold shadow-2xs"
                                  >
                                    {soc}
                                  </span>
                                ))}
                              </div>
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

          {/* Totals Summary Footer */}
          {sortedSummaries.length > 0 && (
            <tfoot>
              <tr className="bg-[#8A185B] text-white font-black text-sm sm:text-base border-t-2 border-pink-300">
                <td className="py-4 px-3 text-center">
                  <UserCheck className="w-5 h-5 text-amber-300 mx-auto" />
                </td>
                
                {/* TOTAL GENERAL */}
                <td className="py-4 px-4 font-serif text-base sm:text-lg uppercase tracking-wide">
                  <span>TOTAL GENERAL ({sortedSummaries.length} Contralores)</span>
                </td>

                {/* Total Sociedades */}
                <td className="py-4 px-3.5 text-center">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white/20 text-white font-mono text-sm sm:text-base font-black shadow-2xs border border-white/20">
                    {totals.sociedades}
                  </span>
                </td>

                {/* Total Asociados */}
                <td className="py-4 px-3.5 text-center">
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-xl bg-amber-400 text-slate-950 font-mono text-sm sm:text-base font-black shadow-sm">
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
                    positiveColor="text-amber-200 font-black"
                    negativeColor="text-red-300 font-black"
                    className="text-sm sm:text-base font-black"
                  />
                </td>

                {/* Total Partidas */}
                <td className="py-4 px-3.5 text-center">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white/20 text-white font-mono text-sm sm:text-base font-black shadow-2xs border border-white/20">
                    {totals.partidas.toLocaleString('es-MX')}
                  </span>
                </td>

                <td className="py-4 px-3 text-center text-pink-200 text-xs sm:text-sm font-bold">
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
          Mostrando {sortedSummaries.length} de {summaries.length} contralores en corte {isMenor ? '<90 días' : '>90 días'}
        </div>
      </div>
    </div>
  );
};
