import React, { useState, useMemo } from 'react';
import { 
  Search, 
  Filter, 
  Download, 
  ChevronLeft, 
  ChevronRight, 
  ChevronsLeft, 
  ChevronsRight, 
  ArrowUpDown, 
  ArrowUp, 
  ArrowDown,
  Calendar,
  Clock,
  Building2,
  UserCheck
} from 'lucide-react';
import { IntercoRecord } from '../types';
import { formatCurrency, formatNumber, formatKpi, exportRecordsToExcel, getKpiBadgeStyle, getKpiDotColor } from '../utils/excelParser';

interface DetailTableProps {
  records: IntercoRecord[];
}

type SortKey = 'id' | 'sociedad' | 'contralor' | 'tipo' | 'importeML' | 'kpiNum' | 'documento' | 'fecha';

export const DetailTable: React.FC<DetailTableProps> = ({ records }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedYear, setSelectedYear] = useState('all');
  const [selectedQuarter, setSelectedQuarter] = useState('all');
  const [selectedSociedad, setSelectedSociedad] = useState('all');
  const [selectedContralor, setSelectedContralor] = useState('all');
  const [selectedTipo, setSelectedTipo] = useState<'all' | 'Acreedor' | 'Deudor'>('all');
  
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  
  const [sortKey, setSortKey] = useState<SortKey>('id');
  const [sortAsc, setSortAsc] = useState(true);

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

  const allSociedades = useMemo(() => {
    return Array.from(new Set(records.map(r => r.socNombre || r.sociedad).filter(Boolean))).sort();
  }, [records]);

  const allContralores = useMemo(() => {
    return Array.from(new Set(records.map(r => r.contralor))).sort();
  }, [records]);

  const filteredRecords = useMemo(() => {
    return records.filter(r => {
      if (searchTerm) {
        const q = searchTerm.toLowerCase();
        const matches = 
          (r.socNombre && r.socNombre.toLowerCase().includes(q)) ||
          r.sociedad.toLowerCase().includes(q) ||
          r.contralor.toLowerCase().includes(q) ||
          (r.documento && r.documento.toLowerCase().includes(q)) ||
          (r.cuenta && r.cuenta.toLowerCase().includes(q)) ||
          (r.texto && r.texto.toLowerCase().includes(q)) ||
          String(r.id).includes(q);
        if (!matches) return false;
      }

      if (selectedYear !== 'all' && String(r.ejercicio || 2026) !== selectedYear) return false;
      if (selectedQuarter !== 'all') {
        const q = r.trimestre || (r.periodo ? (r.periodo <= 3 ? 'Q1' : r.periodo <= 6 ? 'Q2' : r.periodo <= 9 ? 'Q3' : 'Q4') : 'Q2');
        if (q !== selectedQuarter) return false;
      }
      if (selectedSociedad !== 'all' && (r.socNombre || r.sociedad) !== selectedSociedad) return false;
      if (selectedContralor !== 'all' && r.contralor !== selectedContralor) return false;
      if (selectedTipo !== 'all' && r.tipo !== selectedTipo) return false;

      return true;
    });
  }, [records, searchTerm, selectedYear, selectedQuarter, selectedSociedad, selectedContralor, selectedTipo]);

  const sortedRecords = useMemo(() => {
    return [...filteredRecords].sort((a, b) => {
      const valA = a[sortKey];
      const valB = b[sortKey];

      if (valA === undefined) return 1;
      if (valB === undefined) return -1;

      if (typeof valA === 'string' && typeof valB === 'string') {
        return sortAsc ? valA.localeCompare(valB) : valB.localeCompare(valA);
      }
      return sortAsc ? ((valA as number) - (valB as number)) : ((valB as number) - (valA as number));
    });
  }, [filteredRecords, sortKey, sortAsc]);

  const totalPages = Math.max(1, Math.ceil(sortedRecords.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  
  const paginatedRecords = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return sortedRecords.slice(start, start + pageSize);
  }, [sortedRecords, currentPage, pageSize]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortAsc(!sortAsc);
    } else {
      setSortKey(key);
      setSortAsc(key === 'sociedad' || key === 'contralor');
    }
  };

  const renderSortIcon = (key: SortKey) => {
    if (sortKey !== key) {
      return <ArrowUpDown className="w-3 h-3 text-slate-400 opacity-40 ml-1 inline" />;
    }
    return sortAsc ? (
      <ArrowUp className="w-3.5 h-3.5 text-emerald-600 ml-1 inline" />
    ) : (
      <ArrowDown className="w-3.5 h-3.5 text-emerald-600 ml-1 inline" />
    );
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
      
      {/* Controls Bar */}
      <div className="p-4 border-b border-slate-200 bg-slate-50/70">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3.5">
          
          {/* Search & Filter dropdowns */}
          <div className="flex flex-wrap items-center gap-2.5 flex-1">
            
            {/* Filter 1: Año */}
            <div className="flex items-center gap-1.5 bg-white px-3 py-1.5 rounded-xl border border-slate-200 shadow-2xs">
              <Calendar className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
              <span className="text-xs font-bold text-slate-700">Año:</span>
              <select
                id="select-detail-year"
                value={selectedYear}
                onChange={e => {
                  setSelectedYear(e.target.value);
                  setPage(1);
                }}
                className="text-xs font-extrabold text-slate-900 bg-transparent focus:outline-none cursor-pointer pr-1"
              >
                <option value="all">Todos los Años ({availableYears.length})</option>
                {availableYears.map(y => (
                  <option key={y} value={String(y)}>Ejercicio {y}</option>
                ))}
              </select>
            </div>

            {/* Filter 2: Periodo en Q */}
            <div className="flex items-center gap-1.5 bg-white px-3 py-1.5 rounded-xl border border-slate-200 shadow-2xs">
              <Clock className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
              <span className="text-xs font-bold text-slate-700">Periodo:</span>
              <select
                id="select-detail-quarter"
                value={selectedQuarter}
                onChange={e => {
                  setSelectedQuarter(e.target.value);
                  setPage(1);
                }}
                className="text-xs font-extrabold text-slate-900 bg-transparent focus:outline-none cursor-pointer pr-1"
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
            </div>

            {/* Filter 3: Sociedad */}
            <div className="flex items-center gap-1.5 bg-white px-3 py-1.5 rounded-xl border border-slate-200 shadow-2xs max-w-xs">
              <Building2 className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
              <span className="text-xs font-bold text-slate-700">Sociedad:</span>
              <select
                id="select-detail-sociedad"
                value={selectedSociedad}
                onChange={e => {
                  setSelectedSociedad(e.target.value);
                  setPage(1);
                }}
                className="text-xs font-extrabold text-slate-900 bg-transparent focus:outline-none cursor-pointer truncate pr-1 max-w-[160px]"
              >
                <option value="all">Todas las Sociedades ({allSociedades.length})</option>
                {allSociedades.map(s => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>

            {/* Filter 4: Contralor */}
            <div className="flex items-center gap-1.5 bg-white px-3 py-1.5 rounded-xl border border-slate-200 shadow-2xs max-w-xs">
              <UserCheck className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
              <span className="text-xs font-bold text-slate-700">Contralor:</span>
              <select
                id="select-detail-contralor"
                value={selectedContralor}
                onChange={e => {
                  setSelectedContralor(e.target.value);
                  setPage(1);
                }}
                className="text-xs font-extrabold text-slate-900 bg-transparent focus:outline-none cursor-pointer truncate pr-1 max-w-[150px]"
              >
                <option value="all">Todos los Contralores ({allContralores.length})</option>
                {allContralores.map(c => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            {/* Filter 5: Tipo */}
            <div className="flex items-center gap-1.5 bg-white px-3 py-1.5 rounded-xl border border-slate-200 shadow-2xs">
              <Filter className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
              <span className="text-xs font-bold text-slate-700">Tipo:</span>
              <select
                id="select-detail-tipo"
                value={selectedTipo}
                onChange={e => {
                  setSelectedTipo(e.target.value as any);
                  setPage(1);
                }}
                className="text-xs font-extrabold text-slate-900 bg-transparent focus:outline-none cursor-pointer pr-1"
              >
                <option value="all">Acreedor y Deudor</option>
                <option value="Deudor">Solo Deudor</option>
                <option value="Acreedor">Solo Acreedor</option>
              </select>
            </div>

            {/* Search Input */}
            <div className="relative min-w-[200px] flex-1 sm:flex-initial">
              <Search className="w-3.5 h-3.5 text-indigo-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                id="input-search-detail"
                type="text"
                value={searchTerm}
                onChange={e => {
                  setSearchTerm(e.target.value);
                  setPage(1);
                }}
                placeholder="Buscar por Doc, Cuenta, Texto..."
                className="w-full pl-9 pr-3 py-1.5 text-xs bg-white rounded-xl border border-slate-200 text-slate-900 placeholder:text-slate-400 font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500 shadow-2xs"
              />
            </div>

            {(selectedYear !== 'all' || selectedQuarter !== 'all' || selectedSociedad !== 'all' || selectedContralor !== 'all' || selectedTipo !== 'all' || searchTerm) && (
              <button
                onClick={() => {
                  setSelectedYear('all');
                  setSelectedQuarter('all');
                  setSelectedSociedad('all');
                  setSelectedContralor('all');
                  setSelectedTipo('all');
                  setSearchTerm('');
                  setPage(1);
                }}
                className="text-xs font-bold text-indigo-700 hover:text-indigo-900 hover:bg-indigo-100/70 px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer"
              >
                Limpiar filtros
              </button>
            )}
          </div>

          {/* Export and page size */}
          <div className="flex items-center gap-2.5 justify-end">
            <div className="flex items-center gap-1.5 text-xs text-slate-600 bg-white px-2.5 py-1.5 rounded-xl border border-slate-200">
              <span className="font-medium">Filas:</span>
              <select
                id="select-detail-pagesize"
                value={pageSize}
                onChange={e => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
                className="text-xs font-bold text-slate-800 bg-transparent focus:outline-none cursor-pointer"
              >
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
                <option value={250}>250</option>
                <option value={500}>500</option>
              </select>
            </div>

            <button
              id="btn-export-detail-excel"
              onClick={() => exportRecordsToExcel(filteredRecords)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-extrabold text-white bg-[#107C41] hover:bg-[#0b5c30] rounded-xl transition-all shadow-xs cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Exportar Excel ({filteredRecords.length.toLocaleString('es-MX')})</span>
            </button>
          </div>

        </div>

        <div className="mt-2.5 flex items-center justify-between text-xs text-slate-500">
          <span>Mostrando {((currentPage - 1) * pageSize) + 1} a {Math.min(currentPage * pageSize, sortedRecords.length)} de {sortedRecords.length.toLocaleString('es-MX')} registros</span>
          <span>Página {currentPage} de {totalPages}</span>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto max-h-[640px]">
        <table id="table-detail-intercos" className="w-full text-left text-xs border-collapse">
          <thead className="bg-[#8A185B] text-white border-b-2 border-[#661144] sticky top-0 z-10 font-bold text-[11px] uppercase tracking-wider select-none">
            <tr>
              <th onClick={() => handleSort('id')} className="py-2.5 px-3 cursor-pointer hover:bg-[#7D1A56] transition-colors select-none w-16 border-r border-white/10">
                # {renderSortIcon('id')}
              </th>
              <th onClick={() => handleSort('sociedad')} className="py-2.5 px-3 cursor-pointer hover:bg-[#7D1A56] transition-colors select-none min-w-[200px] border-r border-white/10">
                Sociedad {renderSortIcon('sociedad')}
              </th>
              <th onClick={() => handleSort('contralor')} className="py-2.5 px-3 cursor-pointer hover:bg-[#7D1A56] transition-colors select-none min-w-[170px] border-r border-white/10">
                Contralor {renderSortIcon('contralor')}
              </th>
              <th onClick={() => handleSort('tipo')} className="py-2.5 px-3 cursor-pointer hover:bg-[#7D1A56] transition-colors select-none min-w-[90px] border-r border-white/10">
                Tipo {renderSortIcon('tipo')}
              </th>
              <th onClick={() => handleSort('importeML')} className="py-2.5 px-3 text-right cursor-pointer hover:bg-[#7D1A56] transition-colors select-none min-w-[140px] border-r border-white/10">
                Importe en moneda local {renderSortIcon('importeML')}
              </th>
              <th onClick={() => handleSort('kpiNum')} className="py-2.5 px-3 text-right cursor-pointer hover:bg-[#7D1A56] transition-colors select-none min-w-[100px] border-r border-white/10">
                KPI NUM {renderSortIcon('kpiNum')}
              </th>
              <th onClick={() => handleSort('documento')} className="py-2.5 px-3 cursor-pointer hover:bg-[#7D1A56] transition-colors select-none min-w-[110px] border-r border-white/10">
                N° Doc {renderSortIcon('documento')}
              </th>
              <th className="py-2.5 px-3 min-w-[180px] border-r border-white/10">
                Cuenta Mayor
              </th>
              <th onClick={() => handleSort('fecha')} className="py-2.5 px-3 cursor-pointer hover:bg-[#7D1A56] transition-colors select-none min-w-[95px] border-r border-white/10">
                Fecha {renderSortIcon('fecha')}
              </th>
              <th className="py-2.5 px-3 min-w-[220px]">
                Concepto / Texto
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {paginatedRecords.length === 0 ? (
              <tr>
                <td colSpan={10} className="py-12 text-center text-slate-400">
                  No se encontraron registros que coincidan con la búsqueda.
                </td>
              </tr>
            ) : (
              paginatedRecords.map((r, i) => (
                <tr 
                  key={r.id || i}
                  id={`detail-row-${r.id || i}`}
                  className="hover:bg-slate-50 transition-colors"
                >
                  <td className="py-2 px-3 text-slate-400 font-mono text-[11px]">
                    {r.id}
                  </td>
                  <td className="py-2 px-3 font-medium text-slate-900">
                    <span title={r.sociedad} className="truncate block max-w-[240px]">
                      {r.sociedad}
                    </span>
                  </td>
                  <td className="py-2 px-3 text-slate-700">
                    {r.contralor}
                  </td>
                  <td className="py-2 px-3">
                    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold ${
                      r.tipo === 'Deudor'
                        ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                        : 'bg-amber-50 text-amber-700 border border-amber-200'
                    }`}>
                      {r.tipo}
                    </span>
                  </td>
                  <td className="py-2 px-3 text-right font-mono font-semibold">
                    <span className={((r.importeSigned !== undefined ? r.importeSigned : r.importeML) < 0) ? 'text-red-600 font-bold' : 'text-slate-900'}>
                      {formatCurrency(r.importeSigned !== undefined ? r.importeSigned : r.importeML)}
                    </span>
                  </td>
                  <td className="py-2 px-3 text-right">
                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] border font-mono ${getKpiBadgeStyle(r.kpiNum)}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${getKpiDotColor(r.kpiNum)}`}></span>
                      {formatKpi(r.kpiNum)}
                    </span>
                  </td>
                  <td className="py-2 px-3 font-mono text-slate-600">
                    {r.documento || '-'}
                  </td>
                  <td className="py-2 px-3 text-slate-600 text-[11px] truncate max-w-[180px]" title={r.cuenta}>
                    {r.cuenta || '-'}
                  </td>
                  <td className="py-2 px-3 text-slate-500 font-mono text-[11px]">
                    {r.fecha || '2026-06-30'}
                  </td>
                  <td className="py-2 px-3 text-slate-600 text-[11px] truncate max-w-[240px]" title={r.texto}>
                    {r.texto || '-'}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="p-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between">
        <div className="text-xs text-slate-500">
          Página {currentPage} de {totalPages}
        </div>
        <div className="flex items-center gap-1">
          <button
            id="btn-page-first"
            onClick={() => setPage(1)}
            disabled={currentPage === 1}
            className="p-1 rounded bg-white border border-slate-300 disabled:opacity-40 hover:bg-slate-100 cursor-pointer disabled:cursor-not-allowed"
            title="Primera página"
          >
            <ChevronsLeft className="w-4 h-4 text-slate-600" />
          </button>
          <button
            id="btn-page-prev"
            onClick={() => setPage(p => Math.max(1, p - 1))}
            disabled={currentPage === 1}
            className="p-1 rounded bg-white border border-slate-300 disabled:opacity-40 hover:bg-slate-100 cursor-pointer disabled:cursor-not-allowed"
            title="Página anterior"
          >
            <ChevronLeft className="w-4 h-4 text-slate-600" />
          </button>
          <span className="px-2.5 text-xs font-semibold text-slate-700">
            {currentPage} / {totalPages}
          </span>
          <button
            id="btn-page-next"
            onClick={() => setPage(p => Math.min(totalPages, p + 1))}
            disabled={currentPage === totalPages}
            className="p-1 rounded bg-white border border-slate-300 disabled:opacity-40 hover:bg-slate-100 cursor-pointer disabled:cursor-not-allowed"
            title="Página siguiente"
          >
            <ChevronRight className="w-4 h-4 text-slate-600" />
          </button>
          <button
            id="btn-page-last"
            onClick={() => setPage(totalPages)}
            disabled={currentPage === totalPages}
            className="p-1 rounded bg-white border border-slate-300 disabled:opacity-40 hover:bg-slate-100 cursor-pointer disabled:cursor-not-allowed"
            title="Última página"
          >
            <ChevronsRight className="w-4 h-4 text-slate-600" />
          </button>
        </div>
      </div>

    </div>
  );
};
