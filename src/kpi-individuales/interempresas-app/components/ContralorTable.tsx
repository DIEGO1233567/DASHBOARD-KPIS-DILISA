import React, { useState, useMemo } from 'react';
import { 
  Search, 
  ArrowUpDown, 
  ArrowUp, 
  ArrowDown, 
  Download, 
  Copy, 
  Check, 
  User, 
  Building2, 
  ChevronDown,
  ChevronRight,
  Layers,
  Sparkles
} from 'lucide-react';
import { ContralorRowData } from '../types';
import { 
  formatCurrencyMatrix, 
  formatNumber, 
  formatKpi, 
  exportContraloresToExcel,
  getKpiBadgeStyle,
  getKpiDotColor,
  getKpiCellColor,
  getKpiGlobalHorizontalCellColor
} from '../utils/excelParser';

interface ContralorTableProps {
  contralorData: ContralorRowData[];
}

type SortField = 
  | 'contralor' 
  | 'sociedadesCount'
  | 'partidasTotal' 
  | 'importeTotal'
  | 'kpiPromTotal';

export const ContralorTable: React.FC<ContralorTableProps> = ({ contralorData }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [expandedContralor, setExpandedContralor] = useState<string | null>(null);
  
  const [sortField, setSortField] = useState<SortField>('contralor');
  const [sortAsc, setSortAsc] = useState<boolean>(true);
  const [copied, setCopied] = useState(false);

  // Filtered data
  const filteredData = useMemo(() => {
    return contralorData.filter(row => {
      if (!searchTerm) return true;
      const q = searchTerm.toLowerCase();
      const matchesContralor = row.contralor.toLowerCase().includes(q);
      const matchesSociedades = row.sociedadesList.some(s => s.toLowerCase().includes(q));
      return matchesContralor || matchesSociedades;
    });
  }, [contralorData, searchTerm]);

  // Sorted data
  const sortedData = useMemo(() => {
    return [...filteredData].sort((a, b) => {
      let comparison = 0;
      switch (sortField) {
        case 'contralor':
          comparison = a.contralor.localeCompare(b.contralor);
          break;
        case 'sociedadesCount':
          comparison = a.sociedadesCount - b.sociedadesCount;
          break;
        case 'partidasTotal':
          comparison = a.partidasTotal - b.partidasTotal;
          break;
        case 'importeTotal':
          comparison = a.importeTotal - b.importeTotal;
          break;
        case 'kpiPromTotal':
          comparison = a.kpiPromTotal - b.kpiPromTotal;
          break;
      }
      return sortAsc ? comparison : -comparison;
    });
  }, [filteredData, sortField, sortAsc]);

  // Grand Totals calculation
  const grandTotals = useMemo(() => {
    let partidasTotal = 0;
    let importeTotal = 0;
    let kpiNumTotal = 0;
    const allSociedadesSet = new Set<string>();

    contralorData.forEach(r => {
      partidasTotal += r.partidasTotal;
      importeTotal += r.importeTotal;
      kpiNumTotal += r.kpiNumTotal;
      r.sociedadesList.forEach(s => allSociedadesSet.add(s));
    });

    const kpiPromTotal = contralorData.length > 0 ? Number((contralorData.reduce((acc, c) => acc + c.kpiPromTotal, 0) / contralorData.length).toFixed(2)) : 0;

    return {
      totalContralores: contralorData.length,
      totalSociedades: allSociedadesSet.size,
      partidasTotal,
      importeTotal,
      kpiPromTotal,
    };
  }, [contralorData]);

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
      'Contralor',
      'Sociedades Asignadas',
      'Total Partidas',
      'Importe Total (ML)',
      'KPI Global'
    ];

    const rows = sortedData.map(r => [
      r.contralor,
      r.sociedadesCount,
      r.partidasTotal,
      r.importeTotal,
      r.kpiPromTotal
    ].join('\t'));

    const textToCopy = [headers.join('\t'), ...rows].join('\n');
    navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const toggleExpand = (contralor: string) => {
    setExpandedContralor(prev => prev === contralor ? null : contralor);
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

  return (
    <div className="space-y-5">
      {/* Main Contralor Table Box */}
      <div className="bg-white rounded-2xl border-2 border-rose-200/90 shadow-md overflow-hidden">
        
        {/* Table Title Bar */}
        <div className="px-5 py-4 border-b border-rose-200 bg-gradient-to-r from-[#8A185B] via-[#7D1A56] to-[#661144] text-white flex items-center justify-between flex-wrap gap-3">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-white/15 border border-white/30 shadow-inner">
              <User className="w-5 h-5 text-pink-200" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-black tracking-wide text-white uppercase">
                PARTIDAS ABIERTAS POR CONTRALOR (DETALLE COMPLETO)
              </h2>
              <p className="text-xs text-pink-200 font-medium">
                Consolidado y Resumen Ejecutivo por Responsable con desglose Acreedor/Deudor • PA Intercos
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-black bg-white/15 text-pink-100 border border-white/30 shadow-xs">
              <Building2 className="w-4 h-4 text-yellow-300" />
              <span>{grandTotals.totalSociedades} Sociedades</span>
            </span>
          </div>
        </div>

        {/* Table Control Header & Filters */}
        <div className="p-4 sm:p-5 border-b border-rose-200 bg-gradient-to-r from-rose-50/70 via-white to-pink-50/60">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            
            {/* Search Input */}
            <div className="flex items-center gap-3 flex-1">
              <div className="relative min-w-[280px] flex-1 sm:flex-initial">
                <Search className="w-4 h-4 text-rose-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="search-contralor-input"
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Buscar por Contralor o Sociedad asignada..."
                  className="w-full pl-10 pr-4 py-2.5 bg-white rounded-xl border-2 border-rose-200 text-sm font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#E10098] focus:border-[#E10098] transition-all shadow-xs"
                />
              </div>
              
              {searchTerm && (
                <button
                  onClick={() => setSearchTerm('')}
                  className="text-xs text-rose-600 hover:text-rose-800 font-bold px-3 py-2 rounded-xl hover:bg-rose-100/70 transition-colors cursor-pointer"
                >
                  Limpiar filtro
                </button>
              )}
            </div>

            {/* Quick Actions (Copy & Export) */}
            <div className="flex items-center gap-2.5 self-end lg:self-auto flex-wrap">
              <button
                id="btn-copy-contralores"
                onClick={handleCopyTable}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-bold text-slate-800 bg-white border-2 border-rose-200 rounded-xl hover:bg-rose-50/80 hover:border-rose-300 transition-all shadow-xs cursor-pointer active:scale-98"
                title="Copiar datos al portapapeles (compatible con Excel)"
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-600 font-bold" />
                    <span className="text-emerald-700 font-black">¡Copiado!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4 text-[#BE185D]" />
                    <span>Copiar Tabla</span>
                  </>
                )}
              </button>

              <button
                id="btn-export-contralores"
                onClick={() => exportContraloresToExcel(sortedData)}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-black text-white bg-gradient-to-r from-[#E10098] via-[#D1008C] to-[#BE185D] rounded-xl hover:from-[#C20083] hover:to-[#9D174D] transition-all shadow-md hover:shadow-lg cursor-pointer active:scale-98 border border-pink-400"
              >
                <Download className="w-4 h-4" />
                <span>Exportar a Excel (.xlsx)</span>
              </button>
            </div>

          </div>

          {/* Counter Info Banner */}
          <div className="mt-3 pt-3 border-t border-rose-200/80 flex items-center justify-between text-xs sm:text-sm text-slate-700">
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-slate-900">
                Mostrando {sortedData.length} de {contralorData.length} Contralores
              </span>
              {searchTerm && (
                <span className="text-xs bg-rose-100 text-rose-800 font-bold px-2.5 py-0.5 rounded-full border border-rose-200">
                  Filtro activo
                </span>
              )}
            </div>
            <div className="text-xs text-slate-500 font-medium">
              💡 Haga clic en cualquier fila para desplegar las sociedades asignadas
            </div>
          </div>
        </div>

        {/* Main Table Container */}
        <div className="overflow-x-auto">
          <table id="table-contralores" className="w-full text-left text-sm border-collapse">
            
            {/* Table Header */}
            <thead>
              <tr className="bg-[#8A185B] text-white font-extrabold text-xs sm:text-sm uppercase tracking-wider select-none border-b-2 border-[#661144]">
                
                {/* Contralor */}
                <th 
                  onClick={() => handleSort('contralor')}
                  className="py-3.5 px-4 cursor-pointer hover:bg-[#7D1A56] transition-colors group select-none min-w-[220px]"
                >
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-2 text-white">
                      <User className="w-4 h-4 text-pink-300 shrink-0" />
                      <span>Responsable Contralor</span>
                    </span>
                    {renderSortIcon('contralor')}
                  </div>
                </th>

                {/* Sociedades Asignadas */}
                <th 
                  onClick={() => handleSort('sociedadesCount')}
                  className="py-3.5 px-4 text-center cursor-pointer hover:bg-[#7D1A56] transition-colors group select-none min-w-[130px] border-r border-white/15"
                >
                  <div className="flex items-center justify-center gap-1.5 text-white">
                    <Building2 className="w-4 h-4 text-pink-300" />
                    <span>Sociedades</span>
                    {renderSortIcon('sociedadesCount')}
                  </div>
                </th>

                {/* Total Partidas */}
                <th 
                  onClick={() => handleSort('partidasTotal')}
                  className="py-3.5 px-4 text-right cursor-pointer hover:bg-[#7D1A56] transition-colors group select-none min-w-[140px] border-r border-white/15"
                >
                  <div className="flex items-center justify-end gap-1.5 text-white">
                    <Layers className="w-4 h-4 text-pink-300" />
                    <span>Total Partidas</span>
                    {renderSortIcon('partidasTotal')}
                  </div>
                </th>

                {/* Total Importe ML */}
                <th 
                  onClick={() => handleSort('importeTotal')}
                  className="py-3.5 px-4 text-right cursor-pointer hover:bg-[#7D1A56] transition-colors group select-none min-w-[170px] border-r border-white/15"
                >
                  <div className="flex items-center justify-end gap-1 text-white font-extrabold">
                    <span>Importe Total (ML)</span>
                    {renderSortIcon('importeTotal')}
                  </div>
                </th>

                {/* KPI Global */}
                <th 
                  onClick={() => handleSort('kpiPromTotal')}
                  className="py-3.5 px-4 text-right cursor-pointer hover:bg-[#7D1A56] transition-colors group select-none min-w-[140px]"
                >
                  <div className="flex items-center justify-end gap-1 text-white font-black">
                    <Sparkles className="w-4 h-4 text-yellow-300 mr-0.5" />
                    <span>KPI Global</span>
                    {renderSortIcon('kpiPromTotal')}
                  </div>
                </th>

              </tr>
            </thead>

            {/* Table Body */}
            <tbody className="divide-y divide-rose-200/80 text-slate-800 font-medium">
              {sortedData.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-14 text-center text-slate-500">
                    <div className="max-w-md mx-auto space-y-2">
                      <p className="font-bold text-base text-slate-800">No se encontraron contralores con el criterio de búsqueda</p>
                      <p className="text-sm text-slate-500">Prueba ajustando el término de búsqueda.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                sortedData.map((row, idx) => {
                  const isExpanded = expandedContralor === row.contralor;
                  return (
                    <React.Fragment key={row.contralor}>
                      <tr 
                        id={`contralor-row-${idx}`}
                        onClick={() => toggleExpand(row.contralor)}
                        className={`hover:bg-pink-100/60 transition-colors cursor-pointer text-sm ${
                          idx % 2 === 0 ? 'bg-white' : 'bg-rose-50/30'
                        } ${isExpanded ? 'bg-pink-100/80 font-bold' : ''}`}
                      >
                        {/* Contralor */}
                        <td className="py-3.5 px-4 font-bold text-slate-900 whitespace-nowrap">
                          <div className="flex items-center gap-2.5">
                            {isExpanded ? (
                              <ChevronDown className="w-4 h-4 text-[#E10098] shrink-0" />
                            ) : (
                              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                            )}
                            <span className="text-sm font-bold text-slate-900">{row.contralor}</span>
                          </div>
                        </td>

                        {/* Sociedades Count Badge */}
                        <td className="py-3.5 px-4 border-r border-rose-200 text-center">
                          <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-extrabold bg-pink-100 text-pink-900 border border-pink-300 shadow-2xs">
                            {row.sociedadesCount} {row.sociedadesCount === 1 ? 'sociedad' : 'sociedades'}
                          </span>
                        </td>

                        {/* Total Partidas */}
                        <td className="py-3.5 px-4 text-right bg-rose-50/40 font-bold text-slate-900 text-sm">
                          {formatNumber(row.partidasTotal)}
                        </td>

                        {/* Total Importe ML */}
                        <td className="py-3.5 px-4 text-right bg-rose-50/30 font-mono text-sm font-bold text-rose-950">
                          {formatCurrencyMatrix(row.importeTotal)}
                        </td>

                        {/* KPI Global con Semáforo */}
                        <td className={`py-3.5 px-4 text-center font-mono font-black text-base ${getKpiCellColor(row.kpiPromTotal)}`}>
                          {formatKpi(row.kpiPromTotal)}
                        </td>

                      </tr>

                      {/* Expandable Sociedades List */}
                      {isExpanded && (
                        <tr className="bg-gradient-to-r from-pink-100/70 via-purple-50/60 to-rose-100/70 border-b-2 border-rose-300">
                          <td colSpan={5} className="py-4 px-8">
                            <div className="flex items-start gap-3 text-xs sm:text-sm">
                              <span className="font-black text-[#831843] shrink-0 mt-0.5">
                                Sociedades administradas ({row.sociedadesList.length}):
                              </span>
                              <div className="flex flex-wrap gap-2">
                                {row.sociedadesList.map(soc => (
                                  <span 
                                    key={soc}
                                    className="inline-flex items-center px-3 py-1 rounded-lg bg-white border border-rose-300 text-slate-900 text-xs font-bold shadow-2xs"
                                  >
                                    <Building2 className="w-3.5 h-3.5 text-[#E10098] mr-1.5" />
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

            {/* Grand Total Summary Footer */}
            {sortedData.length > 0 && (
              <tfoot className="border-t-2 border-[#661144]">
                <tr className="bg-[#8A185B] text-white font-black text-sm transition-colors">
                  <td className="py-4 px-4 text-sm font-black uppercase tracking-wider text-white bg-[#8A185B] border-r border-pink-900/40">
                    TOTAL GENERAL ({grandTotals.totalContralores} CONTRALORES)
                  </td>
                  <td className="py-4 px-4 border-r border-pink-900/40 bg-[#8A185B] text-center">
                    <span className="px-3 py-1 bg-white/10 text-white rounded-full text-xs font-black border border-white/20 shadow-2xs">
                      {grandTotals.totalSociedades} Sociedades
                    </span>
                  </td>

                  {/* Total Partidas */}
                  <td className="py-4 px-4 text-right text-pink-100 font-mono text-sm font-black border-r border-pink-900/40 bg-[#8A185B]">
                    {formatNumber(grandTotals.partidasTotal)}
                  </td>

                  {/* Total Importe */}
                  <td className="py-4 px-4 text-right font-mono text-sm font-black border-r border-pink-900/40 bg-[#8A185B] text-white">
                    {formatCurrencyMatrix(grandTotals.importeTotal)}
                  </td>

                  {/* KPI Global: Solo donde hay KPI va el semáforo/color global con hover */}
                  <td className={`py-3 px-4 text-center font-mono font-black text-base border-l border-pink-900/40 ${getKpiGlobalHorizontalCellColor(grandTotals.kpiPromTotal)}`}>
                    <div className="flex flex-col items-center justify-center leading-tight">
                      <span className="text-base font-black">{formatKpi(grandTotals.kpiPromTotal)}</span>
                    </div>
                  </td>
                </tr>
              </tfoot>
            )}

          </table>
        </div>

        {/* Footer Legend */}
        <div className="p-4 bg-rose-50/60 border-t-2 border-rose-200 text-xs sm:text-sm text-slate-700 flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
          <div className="flex items-center gap-5 flex-wrap">
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-[#3B0764]"></span>
              <span><strong>Contralor:</strong> Responsable agrupador de sociedades</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="w-3 h-3 rounded-full bg-[#E10098]"></span>
              <span><strong>KPI Global:</strong> Promedio ponderado</span>
            </div>
          </div>
          <div className="flex items-center gap-3 text-xs bg-white px-3 py-1.5 rounded-xl border border-rose-200 shadow-2xs">
            <span className="font-black text-slate-800">Semáforo KPI:</span>
            <span className="flex items-center gap-1.5 text-emerald-800 font-bold">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span> 3.0 - 3.5 Óptimo
            </span>
            <span className="flex items-center gap-1.5 text-amber-800 font-bold">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span> 2.0 - 2.9 Seguimiento
            </span>
            <span className="flex items-center gap-1.5 text-rose-800 font-bold">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500"></span> 1.0 - 1.9 Atención
            </span>
          </div>
        </div>

      </div>
    </div>
  );
};
