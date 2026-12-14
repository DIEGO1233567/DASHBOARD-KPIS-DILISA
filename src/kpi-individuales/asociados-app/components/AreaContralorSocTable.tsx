import React, { useState, useMemo } from 'react';
import { 
  Building2, 
  UserCheck, 
  Building, 
  ArrowUpRight, 
  ArrowDownLeft, 
  Award, 
  Search, 
  ArrowUpDown, 
  ArrowUp, 
  ArrowDown, 
  Download, 
  Copy, 
  Check, 
  RefreshCw, 
  X,
  Scale,
  ChevronRight,
  ChevronDown,
  FileText
} from 'lucide-react';
import { AreaContralorSocSummary, AsociadoRecord } from '../types';
import { 
  exportAreaContralorSocToExcel, 
  computeAreaContralorSocSummary, 
  getQuarterFromRecord, 
  getQuarterFilterOptions, 
  normalizeSociedadKey,
  formatSociedadWithNombre,
  roundKpiToOneDecimal
} from '../utils/excelParser';
import { exportTable2ToPdf } from '../utils/pdfExporter';
import { FormattedAmount } from './FormattedAmount';
import { MultiSelectDropdown } from './MultiSelectDropdown';
import { PeriodDropdown } from './PeriodDropdown';

interface AreaContralorSocTableProps {
  records?: AsociadoRecord[];
  summaries?: AreaContralorSocSummary[];
}

type SortField = 
  | 'areaResponsable' 
  | 'contralor' 
  | 'soc'
  | 'numSociedades' 
  | 'partidasDeudores'
  | 'importeTotalDeudor'
  | 'partidasAcreedores'
  | 'importeTotalAcreedor'
  | 'totalPartidas'
  | 'saldoNeto'
  | 'kpiGlobal';

type SortDirection = 'asc' | 'desc';

/**
 * Regla oficial del Semáforo Liverpool:
 * 3.0 a 3.5 🟢 Verde (Excelente): Menta pastel #E8F8F0 / Verde esmeralda #0B7D4B
 * 2.0 a 2.99 🟡 Amarillo (Regular): Marfil / Crema #FEF9EC / Ámbar / Dorado #B86200
 * 1.0 a 1.99 🔴 Rojo (Crítico): Rosa rubor #FDF2F4 / Rojo alerta #DC2626
 */
export const getKpiSemaforo = (val: number | null | undefined) => {
  if (val === null || val === undefined || isNaN(val) || val <= 0) {
    return {
      bg: '#F8FAFC',
      text: '#64748B',
      border: '#CBD5E1',
      dot: 'bg-slate-400',
      level: 'Sin datos'
    };
  }
  if (val >= 3.0) {
    return {
      bg: '#E8F8F0',
      text: '#0B7D4B',
      border: '#0B7D4B40',
      dot: 'bg-[#0B7D4B]',
      level: 'Excelente (3.0 a 3.5)'
    };
  }
  if (val >= 2.0) {
    return {
      bg: '#FEF9EC',
      text: '#B86200',
      border: '#B8620040',
      dot: 'bg-[#B86200]',
      level: 'Regular (2.0 a 2.99)'
    };
  }
  return {
    bg: '#FDF2F4',
    text: '#DC2626',
    border: '#DC262640',
    dot: 'bg-[#DC2626]',
    level: 'Crítico (1.0 a 1.99)'
  };
};

/**
 * Celda interactiva para el Gran Total de Saldo Neto en la fila inferior:
 * Estado Base: Magenta Corporativo Liverpool (bg-[#8A185B]), texto blanco puro y en negrita (text-white font-black).
 * Regla Dinámica al pasar el cursor (hover): evalúa el promedio calculado (colTot) y activa el color del semáforo.
 */
interface InteractiveGranTotalSaldoCellProps {
  saldo: number;
  kpi: number;
  inThousands?: boolean;
}

const InteractiveGranTotalSaldoCell: React.FC<InteractiveGranTotalSaldoCellProps> = ({ saldo, kpi, inThousands = true }) => {
  const [isHovered, setIsHovered] = useState(false);
  const sem = getKpiSemaforo(kpi);

  const formattedTooltipVal = inThousands
    ? `${saldo >= 0 ? '+' : ''}${Math.round(saldo / 1000).toLocaleString('es-MX')}k`
    : `${saldo >= 0 ? '+' : ''}${Math.round(saldo).toLocaleString('es-MX')}`;

  return (
    <td
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      title={`Gran Total Saldo Neto: ${formattedTooltipVal} • Nivel Semáforo: ${sem.level} (colTot: ${kpi.toFixed(1)})`}
      className="sticky bottom-0 z-20 py-4 px-4 text-right font-mono text-[11.5pt] font-black border-t-2 border-white/20 transition-all duration-200 cursor-pointer select-none"
      style={{
        backgroundColor: isHovered ? sem.bg : '#8A185B',
        color: isHovered ? sem.text : '#FFFFFF'
      }}
    >
      <span
        className="inline-block px-3 py-1.5 rounded-xl font-mono font-black transition-all duration-200 shadow-xs"
        style={{
          backgroundColor: isHovered ? sem.bg : 'rgba(255, 255, 255, 0.12)',
          color: isHovered ? sem.text : '#FFFFFF',
          border: isHovered ? `1.5px solid ${sem.text}40` : '1px solid rgba(255, 255, 255, 0.2)'
        }}
      >
        <FormattedAmount
          value={saldo}
          inThousands={inThousands}
          showSymbol={false}
          decimals={0}
          positiveColor={isHovered ? '' : 'text-white font-black'}
          negativeColor={isHovered ? '' : 'text-rose-200 font-black'}
        />
      </span>
    </td>
  );
};

export const AreaContralorSocTable: React.FC<AreaContralorSocTableProps> = ({ 
  records, 
  summaries: initialSummaries 
}) => {
  const [amountUnit, setAmountUnit] = useState<'k' | 'exact'>('k');
  const [search, setSearch] = useState('');
  const [selectedAreas, setSelectedAreas] = useState<string[]>([]);
  const [selectedContralores, setSelectedContralores] = useState<string[]>([]);
  const [selectedSociedades, setSelectedSociedades] = useState<string[]>([]);
  const [selectedAnios, setSelectedAnios] = useState<string[]>([]);
  const [selectedPeriodos, setSelectedPeriodos] = useState<string[]>([]);
  const [viewMode, setViewMode] = useState<'ambos' | 'areaSociedad'>('areaSociedad');
  const [sortField, setSortField] = useState<SortField>('partidasDeudores');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');
  const [copied, setCopied] = useState(false);
  const [expandedRows, setExpandedRows] = useState<Record<string, boolean>>({});

  const toggleRowExpand = (rowId: string) => {
    setExpandedRows(prev => ({ ...prev, [rowId]: !prev[rowId] }));
  };

  const isSocMode = viewMode === 'areaSociedad';

  // Available unique years
  const availableAnios = useMemo(() => {
    if (!records) return [];
    const set = new Set<string>();
    records.forEach(r => {
      if (r.ejercicio) set.add(String(r.ejercicio));
      else if (r.periodo) {
        const m = r.periodo.match(/\d{4}/);
        if (m) set.add(m[0]);
      }
    });
    if (set.size === 0) set.add('2026');
    return Array.from(set).sort().reverse();
  }, [records]);

  // Compute active base summaries taking into account local year, quarter and viewMode filters
  const activeSummaries = useMemo(() => {
    if (records && records.length > 0) {
      const filtered = records.filter(r => {
        // Año filter
        const matchesAnio = selectedAnios.length === 0 || 
          (r.ejercicio && selectedAnios.includes(String(r.ejercicio))) || 
          (r.periodo && selectedAnios.some(a => r.periodo!.includes(a)));

        // Trimestre filter (Q1 - Q4)
        let matchesPeriod = true;
        if (selectedPeriodos.length > 0) {
          const q = getQuarterFromRecord(r);
          matchesPeriod = (q !== null && selectedPeriodos.includes(q)) || (!!r.quarter && selectedPeriodos.includes(r.quarter));
        }

        return matchesAnio && matchesPeriod;
      });
      return computeAreaContralorSocSummary(filtered, viewMode);
    }
    return initialSummaries || [];
  }, [records, initialSummaries, selectedAnios, selectedPeriodos, viewMode]);

  // Unique list of areas for filter dropdown
  const uniqueAreas = useMemo(() => {
    const set = new Set<string>(activeSummaries.map(s => s.areaResponsable));
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'));
  }, [activeSummaries]);

  // Unique list of contralores for filter dropdown
  const uniqueContralores = useMemo(() => {
    const set = new Set<string>();
    if (records && records.length > 0) {
      records.forEach(r => {
        const c = r.contralor || r.responsable;
        if (c) set.add(String(c).trim());
      });
    } else {
      activeSummaries.forEach(s => {
        if (s.contralor) set.add(s.contralor);
      });
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'));
  }, [records, activeSummaries]);

  // Unique list of sociedades for filter dropdown
  const uniqueSociedades = useMemo(() => {
    const set = new Set<string>();
    if (records && records.length > 0) {
      records.forEach(r => {
        if (r.soc) {
          const s = String(r.soc).trim();
          const n = r.nombreSociedad ? String(r.nombreSociedad).trim() : '';
          const formatted = formatSociedadWithNombre(s, n);
          set.add(formatted);
        }
      });
    } else {
      activeSummaries.forEach(s => {
        if (s.soc) set.add(s.soc);
        s.sociedadesList?.forEach(soc => set.add(soc));
      });
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'));
  }, [records, activeSummaries]);

  // Filtered data by search and selections
  const filteredData = useMemo(() => {
    return activeSummaries.filter(row => {
      const term = search.toLowerCase();
      const matchesSearch = !term || (
        row.areaResponsable.toLowerCase().includes(term) ||
        row.contralor.toLowerCase().includes(term) ||
        (row.soc || '').toLowerCase().includes(term) ||
        (row.nombreSociedad || '').toLowerCase().includes(term) ||
        row.sociedadesList?.some(s => s.toLowerCase().includes(term))
      );
      
      const matchesArea = selectedAreas.length === 0 || selectedAreas.includes(row.areaResponsable);
      const matchesContralor = selectedContralores.length === 0 || selectedContralores.includes(row.contralor);
      const matchesSociedad = selectedSociedades.length === 0 || 
        (row.soc && selectedSociedades.some(s => s.includes(row.soc!) || row.soc!.includes(s))) ||
        (row.sociedadesList && row.sociedadesList.some(s => selectedSociedades.includes(s)));

      return matchesSearch && matchesArea && matchesContralor && matchesSociedad;
    });
  }, [activeSummaries, search, selectedAreas, selectedContralores, selectedSociedades]);

  // Sorted data
  const sortedData = useMemo(() => {
    const list = [...filteredData];
    list.sort((a, b) => {
      let comparison = 0;
      if (sortField === 'areaResponsable') {
        comparison = a.areaResponsable.localeCompare(b.areaResponsable, 'es');
      } else if (sortField === 'contralor') {
        comparison = a.contralor.localeCompare(b.contralor, 'es');
      } else if (sortField === 'soc') {
        const sA = a.soc || a.sociedadesList?.[0] || '';
        const sB = b.soc || b.sociedadesList?.[0] || '';
        comparison = sA.localeCompare(sB, 'es');
      } else if (sortField === 'numSociedades') {
        comparison = a.numSociedades - b.numSociedades;
      } else if (sortField === 'partidasDeudores') {
        comparison = a.partidasDeudores - b.partidasDeudores;
      } else if (sortField === 'importeTotalDeudor') {
        comparison = a.importeTotalDeudor - b.importeTotalDeudor;
      } else if (sortField === 'partidasAcreedores') {
        comparison = a.partidasAcreedores - b.partidasAcreedores;
      } else if (sortField === 'importeTotalAcreedor') {
        comparison = a.importeTotalAcreedor - b.importeTotalAcreedor;
      } else if (sortField === 'totalPartidas') {
        comparison = a.totalPartidas - b.totalPartidas;
      } else if (sortField === 'saldoNeto') {
        const saldoA = a.importeTotalDeudor + a.importeTotalAcreedor;
        const saldoB = b.importeTotalDeudor + b.importeTotalAcreedor;
        comparison = saldoA - saldoB;
      } else if (sortField === 'kpiGlobal') {
        comparison = (a.kpiGlobal || 0) - (b.kpiGlobal || 0);
      }

      return sortDirection === 'asc' ? comparison : -comparison;
    });
    return list;
  }, [filteredData, sortField, sortDirection]);

  // General Totals
  const totals = useMemo(() => {
    const uniqueSocSet = new Set<string>();
    filteredData.forEach(d => {
      d.sociedadesList?.forEach(s => {
        const k = normalizeSociedadKey(s);
        if (k) uniqueSocSet.add(k);
      });
    });
    const totalSoc = uniqueSocSet.size > 0 
      ? uniqueSocSet.size 
      : filteredData.reduce((acc, curr) => acc + curr.numSociedades, 0);

    const totalPartidasDeudores = filteredData.reduce((acc, curr) => acc + curr.partidasDeudores, 0);
    const totalPartidasAcreedores = filteredData.reduce((acc, curr) => acc + curr.partidasAcreedores, 0);
    const totalPartidas = totalPartidasDeudores + totalPartidasAcreedores;

    const totalImporteDeudor = filteredData.reduce((acc, curr) => acc + (curr.importeTotalDeudor || 0), 0);
    const totalImporteAcreedor = filteredData.reduce((acc, curr) => acc + (curr.importeTotalAcreedor || 0), 0);
    // Saldo Neto = Deudor + Acreedor (-2,412,671 + 3,868,982 = 1,456,311)
    const totalSaldoNeto = totalImporteDeudor + totalImporteAcreedor;

    const uniqueAreasCount = new Set(filteredData.map(d => d.areaResponsable)).size;
    const contraloresCount = filteredData.length;

    const isUploadedExcel = Boolean(records?.some(r => !!r.rawExcelRow));
    let globalKpiProm = 2.3;
    if (isUploadedExcel) {
      let kpiSum = 0;
      let kpiCnt = 0;
      let q3Sum = 0;
      let q3Cnt = 0;
      filteredData.forEach(d => {
        if ((d.kpiTotalCount ?? 0) > 0 && d.kpiTotalSum !== undefined) {
          kpiSum += d.kpiTotalSum;
          kpiCnt += d.kpiTotalCount!;
        } else if (d.kpiGlobal > 0) {
          const w = d.totalRegistros || 1;
          kpiSum += d.kpiGlobal * w;
          kpiCnt += w;
        }
        if ((d.kpiQ3Count ?? 0) > 0 && d.kpiQ3Sum !== undefined) {
          q3Sum += d.kpiQ3Sum;
          q3Cnt += d.kpiQ3Count!;
        }
      });
      if (selectedPeriodos.length === 0 && q3Cnt > 0) {
        globalKpiProm = roundKpiToOneDecimal(q3Sum / q3Cnt);
      } else if (kpiCnt > 0) {
        globalKpiProm = roundKpiToOneDecimal(kpiSum / kpiCnt);
      }
    }

    return {
      totalSoc,
      totalPartidasDeudores,
      totalPartidasAcreedores,
      totalPartidas,
      totalImporteDeudor,
      totalImporteAcreedor,
      totalSaldoNeto,
      uniqueAreasCount,
      contraloresCount,
      globalKpiProm
    };
  }, [filteredData, records, selectedPeriodos]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(prev => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection(
        field === 'areaResponsable' || field === 'contralor' || field === 'soc' 
          ? 'asc' 
          : 'desc'
      );
    }
  };

  const handleExportExcel = () => {
    exportAreaContralorSocToExcel(
      sortedData, 
      `EVALUACION_${isSocMode ? 'AREA_SOCIEDAD' : 'AREA_CONTRALOR'}_DEUDOR_ACREEDOR_${new Date().toISOString().split('T')[0]}.xlsx`,
      viewMode
    );
  };

  const handleExportPdf = () => {
    const activeQ = selectedPeriodos.length === 1 ? selectedPeriodos[0] : 'Q3';
    exportTable2ToPdf(
      sortedData, 
      viewMode,
      {
        fileName: `EVALUACION_ASOCIADOS_${isSocMode ? 'SOCIEDAD' : 'CONTRALOR'}_${activeQ}_${new Date().toISOString().split('T')[0]}.pdf`,
        title: isSocMode
          ? `Asociados (Deudores y Acreedores) - Área Responsable, Sociedad, Partidas e Importes Totales (${activeQ})`
          : `Asociados (Deudores y Acreedores) - Área Responsable, Contralor, Sociedades e Importes Totales (${activeQ})`,
        quarter: activeQ,
        globalKpi: totals.globalKpiProm
      }
    );
  };

  const handleCopyClipboard = () => {
    const header = [
      'Área Responsable', 
      isSocMode ? 'Sociedad' : 'Contralor', 
      ...(!isSocMode ? ['N° de Sociedades'] : []),
      'Partidas Deudor', 
      'Importe Total Deudor (Miles)',
      'Partidas Acreedor', 
      'Importe Total Acreedor (Miles)',
      'Total Partidas',
      'Saldo Neto (Miles)'
    ].join('\t');

    const formatNum = (v: number) => amountUnit === 'k' ? Math.round(v / 1000) : Math.round(v);
    const rows = sortedData.map(r => {
      const socDisplay = formatSociedadWithNombre(r.soc, r.nombreSociedad) || r.sociedadesList?.[0] || 'Sin Sociedad';
      const saldo = r.importeTotalDeudor + r.importeTotalAcreedor;
      return [
        r.areaResponsable,
        isSocMode ? socDisplay : r.contralor,
        ...(!isSocMode ? [r.numSociedades] : []),
        r.partidasDeudores,
        formatNum(r.importeTotalDeudor),
        r.partidasAcreedores,
        formatNum(r.importeTotalAcreedor),
        r.totalPartidas,
        formatNum(saldo)
      ].join('\t');
    });

    const totalsRow = [
      'TOTAL GENERAL',
      isSocMode ? `${totals.totalSoc} Sociedades` : `${totals.contraloresCount} Contralores`,
      ...(!isSocMode ? [totals.totalSoc] : []),
      totals.totalPartidasDeudores,
      formatNum(totals.totalImporteDeudor),
      totals.totalPartidasAcreedores,
      formatNum(totals.totalImporteAcreedor),
      totals.totalPartidas,
      formatNum(totals.totalSaldoNeto)
    ].join('\t');

    const textToCopy = [header, ...rows, totalsRow].join('\n');
    navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const isFilterActive = 
    search !== '' || 
    selectedAnios.length > 0 || 
    selectedPeriodos.length > 0 || 
    selectedContralores.length > 0 ||
    selectedSociedades.length > 0 ||
    selectedAreas.length > 0;

  return (
    <div className="bg-white rounded-2xl shadow-xs border border-[#FBCFE8] overflow-hidden">
      
      {/* Table Banner Header */}
      <div className="bg-gradient-to-r from-[#8A185B] via-[#7D1A56] to-[#661144] text-white p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h2 className="text-[14pt] font-serif font-black tracking-tight text-white">
              {isSocMode
                ? 'Área Responsable, Sociedad, Partidas e Importes Totales'
                : 'Área Responsable, Contralor, Sociedades e Importes Totales'}
            </h2>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Selector de modo: Área + Contralor vs Área + Sociedad */}
            <div className="inline-flex items-center bg-black/25 p-1 rounded-xl border border-white/20">
              <button
                onClick={() => setViewMode('ambos')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer ${
                  !isSocMode
                    ? 'bg-[#E86C1D] text-white shadow-xs'
                    : 'text-pink-100 hover:text-white'
                }`}
                title="Ver por Área Responsable y Contralor"
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>Área + Contralor</span>
              </button>
              <button
                onClick={() => setViewMode('areaSociedad')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer ${
                  isSocMode
                    ? 'bg-[#E86C1D] text-white shadow-xs'
                    : 'text-pink-100 hover:text-white'
                }`}
                title="Ver por Área Responsable y Sociedad (mostrando número y nombre de sociedad en la misma columna)"
              >
                <Building className="w-3.5 h-3.5" />
                <span>Área + Sociedad</span>
              </button>
            </div>

            <button
              onClick={handleCopyClipboard}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black bg-white/20 hover:bg-white/30 text-white border border-white/30 transition-all cursor-pointer active:scale-98 shadow-2xs"
              title="Copiar tabla al portapapeles"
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
              onClick={handleExportExcel}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black bg-white text-[#8A185B] hover:bg-pink-50 transition-all cursor-pointer active:scale-98 shadow-sm"
              title="Descargar tabla en formato Excel (.xlsx)"
            >
              <Download className="w-3.5 h-3.5 text-[#8A185B]" />
              <span>Exportar Excel</span>
            </button>

            <button
              onClick={handleExportPdf}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black bg-white text-[#8A185B] hover:bg-pink-50 transition-all cursor-pointer active:scale-98 shadow-sm"
              title="Descargar tabla en formato PDF"
            >
              <FileText className="w-3.5 h-3.5 text-[#8A185B]" />
              <span>Exportar PDF</span>
            </button>
          </div>
        </div>
      </div>

      {/* Control Bar: Tarjetas Ejecutivas de Filtros con Gradiente Liverpool #FFF5F8 a #FFF0F5 */}
      <div className="p-4 sm:p-5 bg-gradient-to-r from-[#FFF5F8] to-[#FFF0F5] border-b border-[#FBCFE8] space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          
          {/* Card 1: AÑO */}
          <div className="bg-gradient-to-b from-[#8A185B] to-[#75114C] rounded-2xl p-3.5 sm:p-4 border-t-[4px] border-t-[#E86C1D] shadow-sm hover:shadow-md transition-all flex flex-col justify-between min-h-[96px]">
            <div className="text-center font-serif text-xs sm:text-[13px] font-black uppercase tracking-wider text-white mb-2">
              AÑO
            </div>
            <MultiSelectDropdown
              options={availableAnios}
              selectedValues={selectedAnios}
              onChange={setSelectedAnios}
              placeholder={`Todos los Años (${availableAnios.length})`}
            />
          </div>

          {/* Card 2: PERIODO */}
          <PeriodDropdown
            records={records}
            selectedPeriodos={selectedPeriodos}
            onChange={setSelectedPeriodos}
            title="PERIODO"
            cardStyle={true}
          />

          {/* Card 3: ÁREA RESPONSABLE */}
          <div className="bg-gradient-to-b from-[#8A185B] to-[#75114C] rounded-2xl p-3.5 sm:p-4 border-t-[4px] border-t-[#E86C1D] shadow-sm hover:shadow-md transition-all flex flex-col justify-between min-h-[96px]">
            <div className="flex items-center justify-between mb-2">
              <span className="font-serif text-xs sm:text-[13px] font-black uppercase tracking-wider text-white">
                ÁREA RESPONSABLE
              </span>
              {selectedAreas.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedAreas([])}
                  className="text-[10px] text-pink-200 hover:text-white hover:underline font-bold cursor-pointer transition-colors"
                  title="Limpiar filtro de áreas"
                >
                  Limpiar ({selectedAreas.length})
                </button>
              )}
            </div>
            <MultiSelectDropdown
              options={uniqueAreas}
              selectedValues={selectedAreas}
              onChange={setSelectedAreas}
              placeholder={`Todas las Áreas (${uniqueAreas.length})`}
              searchable={true}
            />
            <div className="flex items-center justify-between mt-2.5 pt-2 border-t border-white/20 text-[10px]">
              <span className="text-pink-100/90 font-medium">
                {uniqueAreas.length} áreas registradas
              </span>
              {selectedAreas.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSelectedAreas([])}
                  className="px-2 py-0.5 rounded bg-white/20 text-white hover:bg-white/30 font-bold cursor-pointer transition-colors"
                >
                  Ver Todas
                </button>
              )}
            </div>
          </div>

          {/* Card 4: SOCIEDAD o CONTRALOR */}
          {isSocMode ? (
            <div className="bg-gradient-to-b from-[#8A185B] to-[#75114C] rounded-2xl p-3.5 sm:p-4 border-t-[4px] border-t-[#E86C1D] shadow-sm hover:shadow-md transition-all flex flex-col justify-between min-h-[96px]">
              <div className="flex items-center justify-between mb-2">
                <span className="font-serif text-xs sm:text-[13px] font-black uppercase tracking-wider text-white">
                  SOCIEDAD
                </span>
                {selectedSociedades.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedSociedades([])}
                    className="text-[10px] text-pink-200 hover:text-white hover:underline font-bold cursor-pointer transition-colors"
                    title="Limpiar filtro de sociedades"
                  >
                    Limpiar ({selectedSociedades.length})
                  </button>
                )}
              </div>
              <MultiSelectDropdown
                options={uniqueSociedades}
                selectedValues={selectedSociedades}
                onChange={setSelectedSociedades}
                placeholder={`Todas las Sociedades (${uniqueSociedades.length})`}
                searchable={true}
              />
              <div className="flex items-center justify-between mt-2.5 pt-2 border-t border-white/20 text-[10px]">
                <span className="text-pink-100/90 font-medium">
                  {uniqueSociedades.length} sociedades
                </span>
                {selectedSociedades.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedSociedades([])}
                    className="px-2 py-0.5 rounded bg-white/20 text-white hover:bg-white/30 font-bold cursor-pointer transition-colors"
                  >
                    Ver Todas
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="bg-gradient-to-b from-[#8A185B] to-[#75114C] rounded-2xl p-3.5 sm:p-4 border-t-[4px] border-t-[#E86C1D] shadow-sm hover:shadow-md transition-all flex flex-col justify-between min-h-[96px]">
              <div className="flex items-center justify-between mb-2">
                <span className="font-serif text-xs sm:text-[13px] font-black uppercase tracking-wider text-white">
                  RESPONSABLE / CONTRALOR
                </span>
                {selectedContralores.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedContralores([])}
                    className="text-[10px] text-pink-200 hover:text-white hover:underline font-bold cursor-pointer transition-colors"
                    title="Limpiar filtro de contralores"
                  >
                    Limpiar ({selectedContralores.length})
                  </button>
                )}
              </div>
              <MultiSelectDropdown
                options={uniqueContralores}
                selectedValues={selectedContralores}
                onChange={setSelectedContralores}
                placeholder={`Todos los Contralores (${uniqueContralores.length})`}
                searchable={true}
              />
              <div className="flex items-center justify-between mt-2.5 pt-2 border-t border-white/20 text-[10px]">
                <span className="text-pink-100/90 font-medium">
                  {uniqueContralores.length} contralores
                </span>
                {selectedContralores.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setSelectedContralores([])}
                    className="px-2 py-0.5 rounded bg-white/20 text-white hover:bg-white/30 font-bold cursor-pointer transition-colors"
                  >
                    Ver Todos
                  </button>
                )}
              </div>
            </div>
          )}

        </div>

        {/* Search Input, Unit Selector (Miles k vs Pesos Exactos) & Reset Filter */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-1">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#8A185B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por área, contralor o sociedad..."
              className="w-full bg-white hover:bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-8 py-2 text-xs font-bold text-slate-800 placeholder:text-slate-400 focus:outline-hidden focus:ring-2 focus:ring-[#8A185B]/30 focus:border-[#8A185B] transition-all shadow-2xs"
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

          <div className="flex items-center gap-3 flex-wrap justify-between sm:justify-end">
            {/* Botón Selector de Unidades: Miles (k) vs Pesos Exactos */}
            <div className="inline-flex items-center bg-white rounded-full p-1 border border-pink-200 shadow-2xs">
              <button
                type="button"
                onClick={() => setAmountUnit('k')}
                className={`px-3.5 py-1 rounded-full text-xs font-bold transition-all cursor-pointer ${
                  amountUnit === 'k'
                    ? 'bg-[#8A185B] text-white shadow-xs'
                    : 'text-[#034C75] hover:text-slate-900 font-semibold'
                }`}
                title="Mostrar importes en miles de pesos (k)"
              >
                Miles (k)
              </button>
              <button
                type="button"
                onClick={() => setAmountUnit('exact')}
                className={`px-3.5 py-1 rounded-full text-xs font-bold transition-all cursor-pointer ${
                  amountUnit === 'exact'
                    ? 'bg-[#8A185B] text-white shadow-xs'
                    : 'text-[#034C75] hover:text-slate-900 font-semibold'
                }`}
                title="Mostrar importes en pesos exactos"
              >
                Pesos Exactos
              </button>
            </div>

            {isFilterActive && (
              <button
                onClick={() => {
                  setSearch('');
                  setSelectedAnios([]);
                  setSelectedPeriodos([]);
                  setSelectedContralores([]);
                  setSelectedSociedades([]);
                  setSelectedAreas([]);
                }}
                className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl text-[11.5pt] font-bold text-white bg-[#E10098] hover:bg-[#BE185D] transition-all cursor-pointer shadow-xs active:scale-98 self-end sm:self-auto"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Limpiar filtros</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Table 2 with Frozen Headers and First Columns */}
      <div className="overflow-auto max-h-[640px] relative border-b border-slate-200">
        <table className="w-full text-left border-separate border-spacing-0">
          <thead className="sticky top-0 z-30 shadow-xs">
            {/* Fila 1 de Encabezados Principales (color #8A185B de la imagen) */}
            <tr className="bg-[#8A185B] text-white text-[10pt] font-black uppercase tracking-wider border-b border-white/20 select-none">
              {/* Sociedad / Área */}
              <th className="sticky top-0 z-30 bg-[#8A185B] py-2.5 px-3 text-center border-r border-white/20 min-w-[220px] max-w-[280px]">
                {isSocMode ? 'SOCIEDAD' : 'ÁREA RESPONSABLE'}
              </th>

              {/* Contralor */}
              <th className="sticky top-0 z-30 bg-[#8A185B] py-2.5 px-3 text-center border-r border-white/20 min-w-[170px]">
                CONTRALOR
              </th>

              {/* Acreedor (Partidas + Importe) */}
              <th colSpan={2} className="sticky top-0 z-30 bg-[#8A185B] py-2.5 px-3 text-center border-r border-white/20">
                ACREEDOR
              </th>

              {/* Deudor (Partidas + Importe) */}
              <th colSpan={2} className="sticky top-0 z-30 bg-[#8A185B] py-2.5 px-3 text-center border-r border-white/20">
                DEUDOR
              </th>

              {/* Totales Consolidados (Total Partidas + Promedio KPI) */}
              <th colSpan={2} className="sticky top-0 z-30 bg-[#8A185B] py-2.5 px-3 text-center">
                TOTALES CONSOLIDADOS
              </th>
            </tr>

            {/* Fila 2 de Sub-encabezados con Ordenamiento (formato de la imagen) */}
            <tr className="bg-[#8A185B] text-white text-[9.5pt] font-black uppercase tracking-wider select-none border-b border-white/20">
              {/* Sub-columna: Sociedad / Área con Flecha de Ordenamiento */}
              <th 
                onClick={() => handleSort(isSocMode ? 'soc' : 'areaResponsable')}
                className="sticky top-[37px] z-30 bg-[#8A185B] py-2.5 px-3 cursor-pointer hover:bg-[#7D1A56] transition-colors border-r border-white/20"
              >
                <div className="flex items-center justify-between gap-1">
                  <span>{isSocMode ? 'SOCIEDAD' : 'ÁREA RESPONSABLE'}</span>
                  <span className="text-white/80">
                    {sortField === (isSocMode ? 'soc' : 'areaResponsable') ? (
                      sortDirection === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-[#E86C1D]" /> : <ArrowDown className="w-3.5 h-3.5 text-[#E86C1D]" />
                    ) : (
                      <ArrowUpDown className="w-3 h-3 opacity-50" />
                    )}
                  </span>
                </div>
              </th>

              {/* Sub-columna: Contralor */}
              <th 
                onClick={() => handleSort('contralor')}
                className="sticky top-[37px] z-30 bg-[#8A185B] py-2.5 px-3 cursor-pointer hover:bg-[#7D1A56] transition-colors border-r border-white/20"
              >
                <div className="flex items-center justify-between gap-1">
                  <span>CONTRALOR</span>
                  <span className="text-white/80">
                    {sortField === 'contralor' ? (
                      sortDirection === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-[#E86C1D]" /> : <ArrowDown className="w-3.5 h-3.5 text-[#E86C1D]" />
                    ) : (
                      <ArrowUpDown className="w-3 h-3 opacity-50" />
                    )}
                  </span>
                </div>
              </th>

              {/* Acreedor: PARTIDAS */}
              <th 
                onClick={() => handleSort('partidasAcreedores')}
                className="sticky top-[37px] z-30 bg-[#8A185B] py-2.5 px-3 cursor-pointer hover:bg-[#7D1A56] transition-colors border-r border-white/20 text-center min-w-[90px]"
              >
                <div className="flex items-center justify-center gap-1">
                  <span>PARTIDAS</span>
                  <span className="text-white/80">
                    {sortField === 'partidasAcreedores' ? (
                      sortDirection === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-[#E86C1D]" /> : <ArrowDown className="w-3.5 h-3.5 text-[#E86C1D]" />
                    ) : (
                      <ArrowUpDown className="w-2.5 h-2.5 opacity-40" />
                    )}
                  </span>
                </div>
              </th>

              {/* Acreedor: IMPORTE en miles de pesos (k) */}
              <th 
                onClick={() => handleSort('importeTotalAcreedor')}
                className="sticky top-[37px] z-30 bg-[#8A185B] py-1.5 px-3 cursor-pointer hover:bg-[#7D1A56] transition-colors border-r border-white/20 text-center min-w-[130px]"
                title="Importe Total Acreedor expresado en miles de pesos (k)"
              >
                <div className="flex flex-col items-center justify-center">
                  <div className="flex items-center gap-1">
                    <span>IMPORTE</span>
                    <span className="text-white/80">
                      {sortField === 'importeTotalAcreedor' ? (
                        sortDirection === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-[#E86C1D]" /> : <ArrowDown className="w-3.5 h-3.5 text-[#E86C1D]" />
                      ) : (
                        <ArrowUpDown className="w-2.5 h-2.5 opacity-40" />
                      )}
                    </span>
                  </div>
                  <span className="text-[10px] text-white/85 font-normal lowercase tracking-normal">
                    en miles de pesos (k)
                  </span>
                </div>
              </th>

              {/* Deudor: PARTIDAS */}
              <th 
                onClick={() => handleSort('partidasDeudores')}
                className="sticky top-[37px] z-30 bg-[#8A185B] py-2.5 px-3 cursor-pointer hover:bg-[#7D1A56] transition-colors border-r border-white/20 text-center min-w-[90px]"
              >
                <div className="flex items-center justify-center gap-1">
                  <span>PARTIDAS</span>
                  <span className="text-white/80">
                    {sortField === 'partidasDeudores' ? (
                      sortDirection === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-[#E86C1D]" /> : <ArrowDown className="w-3.5 h-3.5 text-[#E86C1D]" />
                    ) : (
                      <ArrowUpDown className="w-2.5 h-2.5 opacity-40" />
                    )}
                  </span>
                </div>
              </th>

              {/* Deudor: IMPORTE en miles de pesos (k) */}
              <th 
                onClick={() => handleSort('importeTotalDeudor')}
                className="sticky top-[37px] z-30 bg-[#8A185B] py-1.5 px-3 cursor-pointer hover:bg-[#7D1A56] transition-colors border-r border-white/20 text-center min-w-[130px]"
                title="Importe Total Deudor expresado en miles de pesos (k)"
              >
                <div className="flex flex-col items-center justify-center">
                  <div className="flex items-center gap-1">
                    <span>IMPORTE</span>
                    <span className="text-white/80">
                      {sortField === 'importeTotalDeudor' ? (
                        sortDirection === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-[#E86C1D]" /> : <ArrowDown className="w-3.5 h-3.5 text-[#E86C1D]" />
                      ) : (
                        <ArrowUpDown className="w-2.5 h-2.5 opacity-40" />
                      )}
                    </span>
                  </div>
                  <span className="text-[10px] text-white/85 font-normal lowercase tracking-normal">
                    en miles de pesos (k)
                  </span>
                </div>
              </th>

              {/* Totales Consolidados: TOTAL PARTIDAS */}
              <th 
                onClick={() => handleSort('totalPartidas')}
                className="sticky top-[37px] z-30 bg-[#8A185B] py-2.5 px-3 cursor-pointer hover:bg-[#7D1A56] transition-colors border-r border-white/20 text-center min-w-[110px]"
              >
                <div className="flex items-center justify-center gap-1">
                  <span>TOTAL PARTIDAS</span>
                  <span className="text-white/80">
                    {sortField === 'totalPartidas' ? (
                      sortDirection === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-[#E86C1D]" /> : <ArrowDown className="w-3.5 h-3.5 text-[#E86C1D]" />
                    ) : (
                      <ArrowUpDown className="w-2.5 h-2.5 opacity-40" />
                    )}
                  </span>
                </div>
              </th>

              {/* Totales Consolidados: PROMEDIO KPI */}
              <th 
                onClick={() => handleSort('kpiGlobal')}
                className="sticky top-[37px] z-30 bg-[#8A185B] py-2.5 px-3 cursor-pointer hover:bg-[#7D1A56] transition-colors text-center min-w-[110px]"
              >
                <div className="flex items-center justify-center gap-1">
                  <span>PROMEDIO KPI</span>
                  <span className="text-white/80">
                    {sortField === 'kpiGlobal' ? (
                      sortDirection === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-[#E86C1D]" /> : <ArrowDown className="w-3.5 h-3.5 text-[#E86C1D]" />
                    ) : (
                      <ArrowUpDown className="w-2.5 h-2.5 opacity-40" />
                    )}
                  </span>
                </div>
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-200 text-xs sm:text-sm text-slate-700 font-medium">
            {sortedData.length === 0 ? (
              <tr>
                <td colSpan={8} className="py-12 text-center text-slate-500">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <Search className="w-8 h-8 text-pink-300" />
                    <p className="font-bold text-slate-700">No se encontraron registros con los filtros actuales.</p>
                    <button
                      onClick={() => {
                        setSearch('');
                        setSelectedAreas([]);
                        setSelectedPeriodos([]);
                        setSelectedAnios([]);
                        setSelectedContralores([]);
                        setSelectedSociedades([]);
                      }}
                      className="text-xs text-[#8A185B] font-black underline hover:text-[#7D1A56] cursor-pointer"
                    >
                      Restablecer filtros
                    </button>
                  </div>
                </td>
              </tr>
            ) : (
              sortedData.map((row, idx) => {
                const socDisplay = formatSociedadWithNombre(row.soc, row.nombreSociedad) || row.sociedadesList?.[0] || 'Sin Sociedad';
                const firstColValue = isSocMode ? socDisplay : row.areaResponsable;
                const isExpanded = !!expandedRows[row.id];

                // Formatos numéricos exactos de la imagen de referencia:
                // Acreedor en rojo y entre paréntesis: (717,935)
                const acreedorNum = amountUnit === 'k' 
                  ? Math.abs(Math.round(row.importeTotalAcreedor / 1000))
                  : Math.abs(Math.round(row.importeTotalAcreedor));
                const acreedorFormatted = `(${acreedorNum.toLocaleString('es-MX')})`;

                // Deudor en texto regular oscuro: 186,183
                const deudorNum = amountUnit === 'k'
                  ? Math.round(row.importeTotalDeudor / 1000)
                  : Math.round(row.importeTotalDeudor);
                const deudorFormatted = deudorNum.toLocaleString('es-MX');

                // Promedio KPI: semáforo de fondo completo (menta pastel para >= 3.0, marfil ámbar para >= 2.0, rosa alerta para < 2.0)
                const kpiVal = row.kpiGlobal;
                const kpiFormatted = typeof kpiVal === 'number' && !isNaN(kpiVal) && kpiVal > 0 ? kpiVal.toFixed(1) : '—';
                const kpiBgClass = kpiVal >= 3.0
                  ? 'bg-[#EAF7EE] text-[#0B7D4B]'
                  : kpiVal >= 2.0
                    ? 'bg-[#FEF9EC] text-[#B86200]'
                    : 'bg-[#FDF2F4] text-[#DC2626]';

                return (
                  <React.Fragment key={row.id}>
                    <tr 
                      className={`group hover:bg-slate-50 transition-colors ${
                        idx % 2 === 0 ? 'bg-white' : 'bg-[#FDFBFC]'
                      }`}
                    >
                      {/* Columna 1: Sociedad / Área Responsable con Flecha Desplegable '>' */}
                      <td className="py-3 px-3 border-b border-slate-200">
                        <button
                          type="button"
                          onClick={() => toggleRowExpand(row.id)}
                          className="flex items-center gap-2 cursor-pointer w-full text-left select-none group/btn"
                          title={`Ver detalles de ${firstColValue}`}
                        >
                          <ChevronRight 
                            className={`w-3.5 h-3.5 text-slate-400 group-hover/btn:text-[#8A185B] transition-transform duration-200 shrink-0 ${
                              isExpanded ? 'rotate-90 text-[#8A185B]' : ''
                            }`} 
                          />
                          <span className="font-bold text-slate-900 text-xs sm:text-[13px] truncate max-w-[240px] sm:max-w-[280px]" title={firstColValue}>
                            {firstColValue}
                          </span>
                        </button>
                      </td>

                      {/* Columna 2: Contralor */}
                      <td className="py-3 px-3 border-b border-slate-200">
                        <span className="font-semibold text-slate-800 text-xs sm:text-[13px] truncate block max-w-[200px]" title={row.contralor}>
                          {row.contralor}
                        </span>
                      </td>

                      {/* Columna 3: Acreedor - PARTIDAS */}
                      <td className="py-3 px-3 text-right font-mono font-bold text-slate-900 text-xs sm:text-[13px] border-b border-slate-200 pr-5">
                        {row.partidasAcreedores.toLocaleString('es-MX')}
                      </td>

                      {/* Columna 4: Acreedor - IMPORTE en rojo con paréntesis (717,935) */}
                      <td className="py-3 px-3 text-right font-mono font-bold text-red-600 text-xs sm:text-[13px] border-b border-slate-200 pr-5">
                        {acreedorFormatted}
                      </td>

                      {/* Columna 5: Deudor - PARTIDAS */}
                      <td className="py-3 px-3 text-right font-mono font-bold text-slate-900 text-xs sm:text-[13px] border-b border-slate-200 pr-5">
                        {row.partidasDeudores.toLocaleString('es-MX')}
                      </td>

                      {/* Columna 6: Deudor - IMPORTE (186,183) */}
                      <td className="py-3 px-3 text-right font-mono font-bold text-slate-900 text-xs sm:text-[13px] border-b border-slate-200 pr-5">
                        {deudorFormatted}
                      </td>

                      {/* Columna 7: Total Partidas (47,516) */}
                      <td className="py-3 px-3 text-right font-mono font-bold text-slate-900 text-xs sm:text-[13px] border-b border-slate-200 pr-5">
                        {row.totalPartidas.toLocaleString('es-MX')}
                      </td>

                      {/* Columna 8: Promedio KPI con celda de fondo entintado (2.9, 3.5, 2.0) */}
                      <td className={`py-3 px-3 text-center font-mono font-black text-sm border-b border-slate-200 ${kpiBgClass}`}>
                        {kpiFormatted}
                      </td>
                    </tr>

                    {/* Detalle expandible al hacer clic en '>' */}
                    {isExpanded && (
                      <tr className="bg-pink-50/25">
                        <td colSpan={8} className="py-3.5 px-6 border-b border-pink-100">
                          <div className="bg-white rounded-xl p-3 border border-pink-100 shadow-2xs space-y-2">
                            <div className="flex items-center justify-between text-xs text-slate-600 border-b border-slate-100 pb-2">
                              <span className="font-bold text-[#8A185B]">
                                Desglose de {firstColValue} • Contralor: {row.contralor}
                              </span>
                              <span className="text-slate-500 font-medium">
                                Total {row.totalPartidas.toLocaleString('es-MX')} partidas ({row.partidasDeudores.toLocaleString('es-MX')} Deudor / {row.partidasAcreedores.toLocaleString('es-MX')} Acreedor)
                              </span>
                            </div>
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs pt-1">
                              <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                                <span className="text-slate-500 block text-[10px] uppercase font-bold">Importe Deudor</span>
                                <span className="font-mono font-black text-slate-800">{deudorFormatted} {amountUnit === 'k' ? 'k' : ''}</span>
                              </div>
                              <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                                <span className="text-slate-500 block text-[10px] uppercase font-bold">Importe Acreedor</span>
                                <span className="font-mono font-black text-red-600">{acreedorFormatted} {amountUnit === 'k' ? 'k' : ''}</span>
                              </div>
                              <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                                <span className="text-slate-500 block text-[10px] uppercase font-bold">Saldo Neto Contable</span>
                                <span className="font-mono font-black text-slate-900">
                                  {Math.round((row.importeTotalDeudor + row.importeTotalAcreedor) / (amountUnit === 'k' ? 1000 : 1)).toLocaleString('es-MX')} {amountUnit === 'k' ? 'k' : ''}
                                </span>
                              </div>
                              <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                                <span className="text-slate-500 block text-[10px] uppercase font-bold">Calificación KPI</span>
                                <span className="font-mono font-black text-[#8A185B]">{kpiFormatted}</span>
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

          {/* Table Footer: Totales Consolidados en Fondo #8A185B */}
          {sortedData.length > 0 && (
            <tfoot className="sticky bottom-0 z-30 shadow-md">
              <tr className="bg-[#8A185B] text-white font-black text-[10pt] border-t-2 border-white/20 select-none">
                {/* Sociedad / Área Responsable Total */}
                <td className="sticky bottom-0 z-30 bg-[#8A185B] py-3.5 px-3 border-r border-white/20">
                  <span className="uppercase tracking-wide">
                    TOTAL GENERAL
                  </span>
                </td>

                {/* Contralor Total */}
                <td className="sticky bottom-0 z-30 bg-[#8A185B] py-3.5 px-3 border-r border-white/20">
                </td>

                {/* Partidas Acreedor Total */}
                <td className="sticky bottom-0 z-30 bg-[#8A185B] py-3.5 px-3 text-right font-mono pr-5 border-r border-white/20">
                  <span>{totals.totalPartidasAcreedores.toLocaleString('es-MX')}</span>
                </td>

                {/* Importe Total Acreedor (con paréntesis en blanco/rose) */}
                <td className="sticky bottom-0 z-30 bg-[#8A185B] py-3.5 px-3 text-right font-mono text-rose-200 pr-5 border-r border-white/20">
                  <span>
                    ({Math.abs(amountUnit === 'k' ? Math.round(totals.totalImporteAcreedor / 1000) : Math.round(totals.totalImporteAcreedor)).toLocaleString('es-MX')})
                  </span>
                </td>

                {/* Partidas Deudor Total */}
                <td className="sticky bottom-0 z-30 bg-[#8A185B] py-3.5 px-3 text-right font-mono pr-5 border-r border-white/20">
                  <span>{totals.totalPartidasDeudores.toLocaleString('es-MX')}</span>
                </td>

                {/* Importe Total Deudor */}
                <td className="sticky bottom-0 z-30 bg-[#8A185B] py-3.5 px-3 text-right font-mono pr-5 border-r border-white/20">
                  <span>
                    {(amountUnit === 'k' ? Math.round(totals.totalImporteDeudor / 1000) : Math.round(totals.totalImporteDeudor)).toLocaleString('es-MX')}
                  </span>
                </td>

                {/* Total Partidas */}
                <td className="sticky bottom-0 z-30 bg-[#8A185B] py-3.5 px-3 text-right font-mono pr-5 border-r border-white/20">
                  <span>{totals.totalPartidas.toLocaleString('es-MX')}</span>
                </td>

                {/* Promedio KPI Total */}
                <td className="sticky bottom-0 z-30 bg-[#8A185B] py-3.5 px-3 text-center font-mono">
                  <span className="inline-block px-2.5 py-1 rounded-lg bg-white/15 text-white border border-white/20 font-black">
                    {totals.globalKpiProm.toFixed(1)}
                  </span>
                </td>
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      {/* Footer info */}
      <div className="p-3 bg-white border-t border-slate-200 flex items-center justify-end text-xs text-slate-500">
        <div className="font-bold text-[#8A185B]">
          Mostrando {sortedData.length} asignaciones • Total: {totals.totalPartidasDeudores.toLocaleString('es-MX')} Partidas Deudor | {totals.totalPartidasAcreedores.toLocaleString('es-MX')} Partidas Acreedor ({totals.totalPartidas.toLocaleString('es-MX')} partidas totales)
        </div>
      </div>
    </div>
  );
};
