import React, { useState, useMemo } from 'react';
import { 
  Building2, 
  Building,
  UserCheck, 
  Users, 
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
  FileText
} from 'lucide-react';
import { AreaResponsableSummary, AsociadoRecord } from '../types';
import { 
  exportAreaResponsableToExcel, 
  computeAreaResponsableSummary,
  getQuarterFromRecord,
  getQuarterFilterOptions,
  normalizeAsociadoKey,
  normalizeSociedadKey,
  formatSociedadWithNombre,
  roundKpiToOneDecimal,
  formatKpi
} from '../utils/excelParser';
import { exportTable1ToPdf } from '../utils/pdfExporter';
import { MultiSelectDropdown } from './MultiSelectDropdown';
import { PeriodDropdown } from './PeriodDropdown';

interface AreaResponsableTableProps {
  records?: AsociadoRecord[];
  summaries?: AreaResponsableSummary[];
  totalRawRecords?: number;
}

type SortField = 
  | 'areaResponsable' 
  | 'contralor' 
  | 'soc'
  | 'numAsociados' 
  | 'numSociedades'
  | 'q1' 
  | 'q2' 
  | 'q3' 
  | 'q4' 
  | 'kpiProm';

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
      dotColor: '#94A3B8',
      level: 'Sin datos'
    };
  }
  if (val >= 3.0) {
    return {
      bg: '#ECFDF5',
      text: '#065F46',
      border: '#A7F3D0',
      dot: 'bg-[#10B981]',
      dotColor: '#10B981',
      level: 'Excelente (≥ 3.0)'
    };
  }
  if (val >= 2.0) {
    return {
      bg: '#FFFBEB',
      text: '#92400E',
      border: '#FDE68A',
      dot: 'bg-[#F59E0B]',
      dotColor: '#F59E0B',
      level: 'Atención (2.0 a 2.99)'
    };
  }
  return {
    bg: '#FEF2F2',
    text: '#991B1B',
    border: '#FECDD3',
    dot: 'bg-[#EF4444]',
    dotColor: '#EF4444',
    level: 'Crítico (< 2.0)'
  };
};

/**
 * Celda interactiva para la fila inferior TOTAL GENERAL / TOTAL CONSOLIDADO:
 * Estado Base: Magenta Corporativo Liverpool (bg-[#8A185B]), texto blanco puro y en negrita (text-white font-black).
 * Regla Dinámica al pasar el cursor (hover): evalúa el promedio calculado (colTot) y activa el color del semáforo.
 */
interface InteractiveTotalKpiCellProps {
  value: number | null | undefined;
  isGranTotal?: boolean;
}

const InteractiveTotalKpiCell: React.FC<InteractiveTotalKpiCellProps> = ({ value, isGranTotal = false }) => {
  const sem = getKpiSemaforo(value);
  const formatted = value !== null && value !== undefined && !isNaN(value) ? formatKpi(value) : '—';
  const hasValue = value !== null && value !== undefined && !isNaN(value) && value > 0;

  return (
    <td
      title={hasValue ? `Total KPI (colTot): ${formatted} • ${sem.level}` : 'Sin datos'}
      className={`sticky bottom-0 z-20 py-4 px-3 border-t-2 border-white/20 select-none text-center font-mono text-[11.5pt] font-black text-white ${
        isGranTotal ? 'text-right px-4' : ''
      }`}
    >
      <span>{formatted}</span>
    </td>
  );
};

export const AreaResponsableTable: React.FC<AreaResponsableTableProps> = ({ 
  records,
  summaries: initialSummaries
}) => {
  const [search, setSearch] = useState('');
  const [selectedAreas, setSelectedAreas] = useState<string[]>([]);
  const [selectedContralores, setSelectedContralores] = useState<string[]>([]);
  const [selectedSociedades, setSelectedSociedades] = useState<string[]>([]);
  const [selectedAnios, setSelectedAnios] = useState<string[]>([]);
  const [selectedPeriodos, setSelectedPeriodos] = useState<string[]>([]);
  const [viewMode, setViewMode] = useState<'ambos' | 'areaSociedad'>('ambos');
  const [sortField, setSortField] = useState<SortField>('kpiProm');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');
  const [amountUnit, setAmountUnit] = useState<'k' | 'exact'>('k');
  const [copied, setCopied] = useState(false);

  const isSocMode = viewMode === 'areaSociedad';

  // Normalize helpers matching computeAreaResponsableSummary
  const getRecordYearValues = (r: AsociadoRecord): string[] => {
    const years: string[] = [];
    if (r.ejercicio) years.push(String(r.ejercicio));
    else if (r.periodo) {
      const m = r.periodo.match(/\d{4}/);
      if (m) years.push(m[0]);
    }
    return years;
  };

  const getRecordArea = (r: AsociadoRecord): string =>
    String(r.areaResponsable || 'Sin Área').replace(/\s+/g, ' ').trim();

  const getRecordContralor = (r: AsociadoRecord): string =>
    String(r.contralor || r.responsable || 'Sin Contralor').replace(/\s+/g, ' ').trim();

  const getRecordSocFormatted = (r: AsociadoRecord): string => {
    const soc = String(r.soc || 'Sin Sociedad').trim();
    const nombreSociedad = r.nombreSociedad ? String(r.nombreSociedad).trim() : undefined;
    return formatSociedadWithNombre(soc, nombreSociedad);
  };

  const matchesFacets = (
    r: AsociadoRecord,
    exclude?: 'anio' | 'periodo' | 'area' | 'contralor' | 'sociedad'
  ): boolean => {
    if (exclude !== 'anio' && selectedAnios.length > 0) {
      const matchesAnio =
        (r.ejercicio && selectedAnios.includes(String(r.ejercicio))) ||
        (r.periodo && selectedAnios.some(a => r.periodo!.includes(a)));
      if (!matchesAnio) return false;
    }

    if (exclude !== 'periodo' && selectedPeriodos.length > 0) {
      const q = getQuarterFromRecord(r);
      const matchesPeriod =
        (q !== null && selectedPeriodos.includes(q)) ||
        (!!r.quarter && selectedPeriodos.includes(r.quarter));
      if (!matchesPeriod) return false;
    }

    if (exclude !== 'area' && selectedAreas.length > 0) {
      if (!selectedAreas.includes(getRecordArea(r))) return false;
    }

    if (!isSocMode && exclude !== 'contralor' && selectedContralores.length > 0) {
      if (!selectedContralores.includes(getRecordContralor(r))) return false;
    }

    if (isSocMode && exclude !== 'sociedad' && selectedSociedades.length > 0) {
      const socRaw = String(r.soc || '').trim();
      const socFormatted = getRecordSocFormatted(r);
      const matchesSoc = selectedSociedades.some(
        s => s === socFormatted || (socRaw && (s.includes(socRaw) || socRaw.includes(s)))
      );
      if (!matchesSoc) return false;
    }

    return true;
  };

  // Available unique years (dynamic based on other active filters)
  const availableAnios = useMemo(() => {
    if (!records || records.length === 0) return [];
    const set = new Set<string>(selectedAnios);
    records.forEach(r => {
      if (!matchesFacets(r, 'anio')) return;
      getRecordYearValues(r).forEach(y => set.add(y));
    });
    if (set.size === 0) {
      records.forEach(r => getRecordYearValues(r).forEach(y => set.add(y)));
    }
    if (set.size === 0) set.add('2026');
    return Array.from(set).sort().reverse();
  }, [records, selectedAnios, selectedPeriodos, selectedAreas, selectedContralores, selectedSociedades, isSocMode]);

  // Records available for PeriodDropdown (dynamic based on other active filters)
  const recordsForPeriodo = useMemo(() => {
    if (!records || records.length === 0) return [];
    return records.filter(r => matchesFacets(r, 'periodo'));
  }, [records, selectedAnios, selectedAreas, selectedContralores, selectedSociedades, isSocMode]);

  // Compute active base summaries taking into account local year, quarter and viewMode filters
  const activeSummaries = useMemo(() => {
    if (records && records.length > 0) {
      const filteredRecords = records.filter(r => {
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
      return computeAreaResponsableSummary(filteredRecords, viewMode);
    }
    return initialSummaries || [];
  }, [records, initialSummaries, selectedAnios, selectedPeriodos, viewMode]);

  // Unique list of areas for filter dropdown (dynamic based on other active filters)
  const uniqueAreas = useMemo(() => {
    const set = new Set<string>(selectedAreas);
    if (records && records.length > 0) {
      records.forEach(r => {
        if (!matchesFacets(r, 'area')) return;
        set.add(getRecordArea(r));
      });
    } else {
      activeSummaries.forEach(s => {
        if (!isSocMode && selectedContralores.length > 0 && !selectedContralores.includes(s.contralor || s.responsable || '')) return;
        if (isSocMode && selectedSociedades.length > 0 && !(s.soc && selectedSociedades.some(sc => sc.includes(s.soc!) || s.soc!.includes(sc)))) return;
        set.add(s.areaResponsable);
      });
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'));
  }, [records, activeSummaries, selectedAnios, selectedPeriodos, selectedAreas, selectedContralores, selectedSociedades, isSocMode]);

  // Unique list of contralores for filter dropdown (dynamic based on other active filters)
  const uniqueContralores = useMemo(() => {
    const set = new Set<string>(selectedContralores);
    if (records && records.length > 0) {
      records.forEach(r => {
        if (!matchesFacets(r, 'contralor')) return;
        const c = getRecordContralor(r);
        if (c) set.add(c);
      });
    } else {
      activeSummaries.forEach(s => {
        if (selectedAreas.length > 0 && !selectedAreas.includes(s.areaResponsable)) return;
        const c = s.contralor || s.responsable;
        if (c) set.add(c);
      });
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'));
  }, [records, activeSummaries, selectedAnios, selectedPeriodos, selectedAreas, selectedContralores, selectedSociedades, isSocMode]);

  // Unique list of sociedades for filter dropdown (dynamic based on other active filters)
  const uniqueSociedades = useMemo(() => {
    const set = new Set<string>(selectedSociedades);
    if (records && records.length > 0) {
      records.forEach(r => {
        if (!matchesFacets(r, 'sociedad')) return;
        if (r.soc) {
          set.add(getRecordSocFormatted(r));
        }
      });
    } else {
      activeSummaries.forEach(s => {
        if (selectedAreas.length > 0 && !selectedAreas.includes(s.areaResponsable)) return;
        if (s.soc) set.add(s.soc);
        s.sociedadesList?.forEach(soc => set.add(soc));
      });
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'));
  }, [records, activeSummaries, selectedAnios, selectedPeriodos, selectedAreas, selectedContralores, selectedSociedades, isSocMode]);

  // Filtered by search, area, contralor, and sociedad
  const filteredData = useMemo(() => {
    return activeSummaries.filter(row => {
      const term = search.toLowerCase();
      const matchesSearch = !term || (
        row.areaResponsable.toLowerCase().includes(term) ||
        (row.contralor || row.responsable || '').toLowerCase().includes(term) ||
        (row.soc || '').toLowerCase().includes(term) ||
        (row.nombreSociedad || '').toLowerCase().includes(term) ||
        row.sociedadesList?.some(soc => soc.toLowerCase().includes(term)) ||
        row.asociados.some(a => 
          String(a.noAsoc).includes(term) || 
          (a.nombre && a.nombre.toLowerCase().includes(term)) ||
          (a.soc && a.soc.toLowerCase().includes(term))
        )
      );
      
      const matchesArea = selectedAreas.length === 0 || selectedAreas.includes(row.areaResponsable);
      const matchesContralor = isSocMode || selectedContralores.length === 0 || 
        selectedContralores.includes(row.contralor || row.responsable || '');
      const matchesSociedad = !isSocMode || selectedSociedades.length === 0 || 
        (row.soc && selectedSociedades.some(s => s === row.soc || s.includes(row.soc!) || row.soc!.includes(s))) ||
        (row.sociedadesList && row.sociedadesList.some(s => selectedSociedades.includes(s)));

      return matchesSearch && matchesArea && matchesContralor && matchesSociedad;
    });
  }, [activeSummaries, search, selectedAreas, selectedContralores, selectedSociedades, isSocMode]);

  // Sorted data
  const sortedData = useMemo(() => {
    const list = [...filteredData];
    list.sort((a, b) => {
      let comparison = 0;
      if (sortField === 'areaResponsable') {
        comparison = a.areaResponsable.localeCompare(b.areaResponsable, 'es');
      } else if (sortField === 'contralor') {
        const cA = isSocMode ? formatSociedadWithNombre(a.soc, a.nombreSociedad) : (a.contralor || a.responsable || '');
        const cB = isSocMode ? formatSociedadWithNombre(b.soc, b.nombreSociedad) : (b.contralor || b.responsable || '');
        comparison = cA.localeCompare(cB, 'es');
      } else if (sortField === 'soc') {
        const sA = formatSociedadWithNombre(a.soc, a.nombreSociedad);
        const sB = formatSociedadWithNombre(b.soc, b.nombreSociedad);
        comparison = sA.localeCompare(sB, 'es');
      } else if (sortField === 'numAsociados') {
        comparison = a.numAsociados - b.numAsociados;
      } else if (sortField === 'numSociedades') {
        comparison = (a.numSociedades || 0) - (b.numSociedades || 0);
      } else if (sortField === 'q1') {
        const valA = a.q1 !== null ? a.q1 : -1;
        const valB = b.q1 !== null ? b.q1 : -1;
        comparison = valA - valB;
      } else if (sortField === 'q2') {
        const valA = a.q2 !== null ? a.q2 : -1;
        const valB = b.q2 !== null ? b.q2 : -1;
        comparison = valA - valB;
      } else if (sortField === 'q3') {
        const valA = a.q3 !== null ? a.q3 : -1;
        const valB = b.q3 !== null ? b.q3 : -1;
        comparison = valA - valB;
      } else if (sortField === 'q4') {
        const valA = a.q4 !== null ? a.q4 : -1;
        const valB = b.q4 !== null ? b.q4 : -1;
        comparison = valA - valB;
      } else if (sortField === 'kpiProm') {
        comparison = a.kpiProm - b.kpiProm;
      }

      return sortDirection === 'asc' ? comparison : -comparison;
    });
    return list;
  }, [filteredData, sortField, sortDirection, isSocMode]);

  // Aggregate totals row
  const totals = useMemo(() => {
    const areasSet = new Set<string>();
    const contraloresSet = new Set<string>();
    const uniqueAsocSet = new Set<string>();
    const uniqueSocSet = new Set<string>();

    filteredData.forEach(row => {
      areasSet.add(row.areaResponsable);
      if (row.contralor || row.responsable) {
        contraloresSet.add(row.contralor || row.responsable);
      }
      row.asociados.forEach(a => {
        const k = normalizeAsociadoKey(a.noAsoc, a.nombre);
        if (k) uniqueAsocSet.add(k);
      });
      row.sociedadesList?.forEach(s => {
        const k = normalizeSociedadKey(s);
        if (k) uniqueSocSet.add(k);
      });
      if (row.soc) {
        const k = normalizeSociedadKey(row.soc);
        if (k) uniqueSocSet.add(k);
      }
    });

    const totalAsociados = uniqueAsocSet.size > 0 
      ? uniqueAsocSet.size 
      : filteredData.reduce((acc, curr) => acc + curr.numAsociados, 0);

    const hasExplicitNoSoc = Boolean(records?.some(r => typeof r.noSociedades === 'number' && r.noSociedades > 0));
    const totalSoc = !hasExplicitNoSoc && uniqueSocSet.size > 0
      ? uniqueSocSet.size
      : filteredData.reduce((acc, curr) => acc + (curr.numSociedades || 1), 0);

    const sumAsocForWeight = filteredData.reduce((acc, curr) => acc + curr.numAsociados, 0) || 1;

    let q1WeightedSum = 0, q1Count = 0;
    let q2WeightedSum = 0, q2Count = 0;
    let q4WeightedSum = 0, q4Count = 0;
    let totalKpiSum = 0, totalKpiCount = 0;
    let totalQ3Sum = 0, totalQ3Count = 0;

    filteredData.forEach(row => {
      const weight = row.numAsociados;
      if (row.q1 !== null) { q1WeightedSum += row.q1 * weight; q1Count += weight; }
      if (row.q2 !== null) { q2WeightedSum += row.q2 * weight; q2Count += weight; }
      if (row.q4 !== null) { q4WeightedSum += row.q4 * weight; q4Count += weight; }

      if ((row.kpiCount ?? 0) > 0 && row.kpiSum !== undefined) {
        totalKpiSum += row.kpiSum;
        totalKpiCount += row.kpiCount!;
      } else if (typeof row.kpiProm === 'number' && !isNaN(row.kpiProm) && row.kpiProm >= 0 && (row.kpiCount === undefined || row.kpiCount > 0)) {
        totalKpiSum += row.kpiProm * weight;
        totalKpiCount += weight;
      }

      if ((row.q3Count ?? 0) > 0 && row.q3Sum !== undefined) {
        totalQ3Sum += row.q3Sum;
        totalQ3Count += row.q3Count!;
      } else if (row.q3 !== null) {
        totalQ3Sum += row.q3 * weight;
        totalQ3Count += weight;
      }
    });

    const computedQ3 = totalQ3Count > 0
      ? roundKpiToOneDecimal(totalQ3Sum / totalQ3Count)
      : (totalKpiCount > 0 ? roundKpiToOneDecimal(totalKpiSum / totalKpiCount) : 0);
    const computedGlobal = selectedPeriodos.length === 0 && totalQ3Count > 0
      ? roundKpiToOneDecimal(totalQ3Sum / totalQ3Count)
      : (totalKpiCount > 0 ? roundKpiToOneDecimal(totalKpiSum / totalKpiCount) : 0);

    return {
      areasCount: areasSet.size,
      contraloresCount: contraloresSet.size,
      totalSoc,
      totalAsociados,
      avgQ1: q1Count > 0 ? roundKpiToOneDecimal(q1WeightedSum / q1Count) : null,
      avgQ2: q2Count > 0 ? roundKpiToOneDecimal(q2WeightedSum / q2Count) : null,
      avgQ3: computedQ3,
      avgQ4: q4Count > 0 ? roundKpiToOneDecimal(q4WeightedSum / q4Count) : null,
      globalKpiProm: computedGlobal
    };
  }, [filteredData, records, selectedPeriodos]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(prev => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection(
        field === 'numAsociados' || 
        field === 'numSociedades' ||
        field === 'kpiProm' || 
        field === 'q1' || 
        field === 'q2' || 
        field === 'q3' || 
        field === 'q4' 
          ? 'desc' 
          : 'asc'
      );
    }
  };

  const handleCopyClipboard = () => {
    const headers = [
      '#',
      'Área Responsable',
      isSocMode ? 'Sociedad' : 'Contralor',
      ...(!isSocMode ? ['N° Sociedades'] : []),
      'N° Asociados',
      'Q1',
      'Q2',
      'Q3',
      'Q4',
      'KPI Prom'
    ].join('\t');

    const rows = sortedData.map((r, idx) => [
      idx + 1,
      r.areaResponsable,
      isSocMode ? formatSociedadWithNombre(r.soc, r.nombreSociedad) : (r.contralor || r.responsable),
      ...(!isSocMode ? [r.numSociedades ?? r.sociedadesList?.length ?? 1] : []),
      r.numAsociados,
      r.q1 !== null ? formatKpi(r.q1) : '-',
      r.q2 !== null ? formatKpi(r.q2) : '-',
      r.q3 !== null ? formatKpi(r.q3) : '-',
      r.q4 !== null ? formatKpi(r.q4) : '-',
      formatKpi(r.kpiProm)
    ].join('\t')).join('\n');

    navigator.clipboard.writeText(`${headers}\n${rows}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleExportExcel = () => {
    exportAreaResponsableToExcel(
      sortedData, 
      `EVALUACION_ASOCIADOS_LIVERPOOL_${isSocMode ? 'SOCIEDADES' : 'CONTRALORES'}_${new Date().toISOString().split('T')[0]}.xlsx`,
      viewMode
    );
  };

  const handleExportPdf = () => {
    const activeQ = selectedPeriodos.length === 1 ? selectedPeriodos[0] : 'Q3';
    exportTable1ToPdf(
      sortedData, 
      viewMode,
      {
        fileName: `EVALUACION_ASOCIADOS_${isSocMode ? 'SOCIEDADES' : 'CONTRALORES'}_${activeQ}_${new Date().toISOString().split('T')[0]}.pdf`,
        title: isSocMode
          ? `Asociados (Deudores y Acreedores) - Área Responsable y Sociedad (${activeQ})`
          : `Asociados (Deudores y Acreedores) - Área Responsable, Contralor y Trimestre ${activeQ}`,
        quarter: activeQ,
        globalQ3: totals.avgQ3 ?? 0,
        globalKpi: totals.globalKpiProm
      }
    );
  };

  const getKpiBadge = (kpi: number) => {
    return getKpiSemaforo(kpi);
  };

  const renderQuarterCell = (val: number | null) => {
    if (val === null || val === undefined) {
      return <span className="text-slate-300 font-mono text-[11.5pt] font-semibold">—</span>;
    }
    const sem = getKpiSemaforo(val);
    return (
      <span
        className="font-mono font-bold text-[11.5pt] text-slate-900 select-none"
        title={`Periodo: ${formatKpi(val)} • ${sem.level}`}
      >
        {formatKpi(val)}
      </span>
    );
  };

  const isFilterActive = 
    search !== '' || 
    selectedAnios.length > 0 || 
    selectedPeriodos.length > 0 || 
    selectedContralores.length > 0 ||
    selectedSociedades.length > 0 ||
    selectedAreas.length > 0;

  return (
    <div className="bg-white rounded-3xl shadow-xs border border-[#FBCFE8] overflow-hidden">
      
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-[#8A185B] via-[#7D1A56] to-[#661144] text-white p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h2 className="text-[14pt] font-serif font-black tracking-tight text-white">
              {isSocMode
                ? 'Área Responsable, Sociedad y Trimestres (Q1 - Q4)'
                : 'Área Responsable, Contralor y Trimestres (Q1 - Q4)'}
            </h2>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Botón selector: Área + Contralor vs Área + Sociedad */}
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
                title="Ver por Área Responsable y Sociedad manteniendo la misma información"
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

      {/* Control Bar: Filtros con Gradiente Liverpool #FFF5F8 a #FFF0F5 */}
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
            records={recordsForPeriodo}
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
            {/* Botón rápido para limpiar o ver todas */}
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

          {/* Card 4: SOCIEDAD o RESPONSABLE / CONTRALOR */}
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

        {/* Search Input, Unit Selector (Miles k vs Pesos Exactos) */}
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
          </div>
        </div>

        {/* Active Filters Summary & Reset */}
        {isFilterActive && (
          <div className="pt-2 flex flex-wrap items-center justify-between gap-2 text-[9pt]">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-bold text-slate-700">Filtros activos:</span>
              {selectedAnios.length > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-800 font-medium text-[9pt]">
                  Año: {selectedAnios.join(', ')}
                </span>
              )}
              {selectedPeriodos.length > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-800 font-medium text-[9pt]">
                  Periodo: {selectedPeriodos.join(', ')}
                </span>
              )}
              {selectedAreas.length > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-800 font-medium text-[9pt] max-w-[240px] truncate">
                  Área: {selectedAreas.join(', ')}
                </span>
              )}
              {selectedContralores.length > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-800 font-medium text-[9pt] max-w-[240px] truncate">
                  Contralor: {selectedContralores.join(', ')}
                </span>
              )}
              {selectedSociedades.length > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-800 font-medium text-[9pt] max-w-[240px] truncate">
                  Sociedad: {selectedSociedades.join(', ')}
                </span>
              )}
              {search && (
                <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-800 font-medium text-[9pt]">
                  Búsqueda: {search}
                </span>
              )}
            </div>

            <button
              onClick={() => {
                setSearch('');
                setSelectedAnios([]);
                setSelectedPeriodos([]);
                setSelectedContralores([]);
                setSelectedSociedades([]);
                setSelectedAreas([]);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-[11.5pt] font-bold text-white bg-[#E10098] hover:bg-[#BE185D] transition-all cursor-pointer shadow-xs active:scale-98"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Limpiar filtros</span>
            </button>
          </div>
        )}
      </div>

      {/* Main Table with Frozen Headers and First Columns */}
      <div className="overflow-auto max-h-[640px] relative border-b border-slate-200">
        <table className="w-full text-left border-separate border-spacing-0">
          <thead className="sticky top-0 z-30 shadow-xs">
            <tr className="bg-[#8A185B] text-white text-[9.5pt] font-black uppercase tracking-wider select-none border-b border-white/20">
              
              {/* Columna # (Frozen) */}
              <th className="sticky top-0 left-0 z-40 bg-[#8A185B] py-3.5 px-3 w-12 min-w-[48px] max-w-[48px] text-center">
                #
              </th>
              
              {/* Columna: Área Responsable (Frozen) */}
              <th 
                onClick={() => handleSort('areaResponsable')}
                className="sticky top-0 left-[48px] z-40 bg-[#8A185B] py-3.5 px-4 cursor-pointer hover:bg-[#7D1A56] transition-colors select-none group min-w-[210px] max-w-[260px]"
              >
                <div className="flex items-center gap-1.5">
                  <Building2 className="w-4 h-4 text-pink-200" />
                  <span>Área Responsable</span>
                  <span className="text-white/80">
                    {sortField === 'areaResponsable' ? (
                      sortDirection === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-[#E86C1D]" /> : <ArrowDown className="w-3.5 h-3.5 text-[#E86C1D]" />
                    ) : (
                      <ArrowUpDown className="w-3 h-3 opacity-40" />
                    )}
                  </span>
                </div>
              </th>

              {/* Columna: Contralor o Sociedad */}
              <th 
                onClick={() => handleSort(isSocMode ? 'soc' : 'contralor')}
                className="sticky top-0 z-20 bg-[#8A185B] py-3.5 px-4 cursor-pointer hover:bg-[#7D1A56] transition-colors select-none group min-w-[220px]"
              >
                <div className="flex items-center gap-1.5">
                  {isSocMode ? (
                    <Building className="w-4 h-4 text-pink-200" />
                  ) : (
                    <UserCheck className="w-4 h-4 text-pink-200" />
                  )}
                  <span>{isSocMode ? 'Sociedad' : 'Contralor'}</span>
                  <span className="text-white/80">
                    {sortField === (isSocMode ? 'soc' : 'contralor') ? (
                      sortDirection === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-[#E86C1D]" /> : <ArrowDown className="w-3.5 h-3.5 text-[#E86C1D]" />
                    ) : (
                      <ArrowUpDown className="w-3 h-3 opacity-40" />
                    )}
                  </span>
                </div>
              </th>

              {/* Columna: N° de Sociedades (solo en Área + Contralor) */}
              {!isSocMode && (
                <th 
                  onClick={() => handleSort('numSociedades')}
                  className="sticky top-0 z-20 bg-[#8A185B] py-3.5 px-3 cursor-pointer hover:bg-[#7D1A56] transition-colors select-none group text-center"
                >
                  <div className="flex items-center justify-center gap-1.5">
                    <Building className="w-3.5 h-3.5 text-pink-200" />
                    <span>N° Sociedades</span>
                    <span className="text-white/80">
                      {sortField === 'numSociedades' ? (
                        sortDirection === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-[#E86C1D]" /> : <ArrowDown className="w-3.5 h-3.5 text-[#E86C1D]" />
                      ) : (
                        <ArrowUpDown className="w-3 h-3 opacity-40" />
                      )}
                    </span>
                  </div>
                </th>
              )}

              {/* Columna: N° de Asociados */}
              <th 
                onClick={() => handleSort('numAsociados')}
                className="sticky top-0 z-20 bg-[#8A185B] py-3.5 px-3 cursor-pointer hover:bg-[#7D1A56] transition-colors select-none group text-right"
              >
                <div className="flex items-center justify-end gap-1.5">
                  <span>N° Asociados</span>
                  <Users className="w-3.5 h-3.5 text-pink-200" />
                  <span className="text-white/80">
                    {sortField === 'numAsociados' ? (
                      sortDirection === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-[#E86C1D]" /> : <ArrowDown className="w-3.5 h-3.5 text-[#E86C1D]" />
                    ) : (
                      <ArrowUpDown className="w-3 h-3 opacity-40" />
                    )}
                  </span>
                </div>
              </th>

              {/* Columna: Q1 */}
              <th 
                onClick={() => handleSort('q1')}
                className="sticky top-0 z-20 bg-[#8A185B] py-3.5 px-3 cursor-pointer hover:bg-[#7D1A56] transition-colors select-none group text-center w-20"
                title="KPI Promedio 1er Trimestre"
              >
                <div className="flex items-center justify-center gap-1">
                  <span>Q1</span>
                  <span className="text-white/80">
                    {sortField === 'q1' ? (
                      sortDirection === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-[#E86C1D]" /> : <ArrowDown className="w-3.5 h-3.5 text-[#E86C1D]" />
                    ) : (
                      <ArrowUpDown className="w-2.5 h-2.5 opacity-40" />
                    )}
                  </span>
                </div>
              </th>

              {/* Columna: Q2 */}
              <th 
                onClick={() => handleSort('q2')}
                className="sticky top-0 z-20 bg-[#8A185B] py-3.5 px-3 cursor-pointer hover:bg-[#7D1A56] transition-colors select-none group text-center w-20"
                title="KPI Promedio 2do Trimestre"
              >
                <div className="flex items-center justify-center gap-1">
                  <span>Q2</span>
                  <span className="text-white/80">
                    {sortField === 'q2' ? (
                      sortDirection === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-[#E86C1D]" /> : <ArrowDown className="w-3.5 h-3.5 text-[#E86C1D]" />
                    ) : (
                      <ArrowUpDown className="w-2.5 h-2.5 opacity-40" />
                    )}
                  </span>
                </div>
              </th>

              {/* Columna: Q3 */}
              <th 
                onClick={() => handleSort('q3')}
                className="sticky top-0 z-20 bg-[#8A185B] py-3.5 px-3 cursor-pointer hover:bg-[#7D1A56] transition-colors select-none group text-center w-20"
                title="KPI Promedio 3er Trimestre"
              >
                <div className="flex items-center justify-center gap-1">
                  <span>Q3</span>
                  <span className="text-white/80">
                    {sortField === 'q3' ? (
                      sortDirection === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-[#E86C1D]" /> : <ArrowDown className="w-3.5 h-3.5 text-[#E86C1D]" />
                    ) : (
                      <ArrowUpDown className="w-2.5 h-2.5 opacity-40" />
                    )}
                  </span>
                </div>
              </th>

              {/* Columna: Q4 */}
              <th 
                onClick={() => handleSort('q4')}
                className="sticky top-0 z-20 bg-[#8A185B] py-3.5 px-3 cursor-pointer hover:bg-[#7D1A56] transition-colors select-none group text-center w-20"
                title="KPI Promedio 4to Trimestre"
              >
                <div className="flex items-center justify-center gap-1">
                  <span>Q4</span>
                  <span className="text-white/80">
                    {sortField === 'q4' ? (
                      sortDirection === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-[#E86C1D]" /> : <ArrowDown className="w-3.5 h-3.5 text-[#E86C1D]" />
                    ) : (
                      <ArrowUpDown className="w-2.5 h-2.5 opacity-40" />
                    )}
                  </span>
                </div>
              </th>

              {/* Columna: KPI Prom (Global a 1 decimal) */}
              <th 
                onClick={() => handleSort('kpiProm')}
                className="sticky top-0 z-20 bg-[#8A185B] py-3.5 px-4 cursor-pointer hover:bg-[#7D1A56] transition-colors select-none group text-right min-w-[120px]"
                title="KPI Promedio Global consolidado"
              >
                <div className="flex items-center justify-end gap-1.5">
                  <span>KPI Prom</span>
                  <Award className="w-4 h-4 text-pink-200" />
                  <span className="text-white/80">
                    {sortField === 'kpiProm' ? (
                      sortDirection === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-[#E86C1D]" /> : <ArrowDown className="w-3.5 h-3.5 text-[#E86C1D]" />
                    ) : (
                      <ArrowUpDown className="w-3 h-3 opacity-40" />
                    )}
                  </span>
                </div>
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-200 text-xs text-slate-700 font-medium">
            {sortedData.length === 0 ? (
              <tr>
                <td colSpan={isSocMode ? 9 : 10} className="py-12 text-center text-slate-500">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <Search className="w-8 h-8 text-slate-400" />
                    <p className="font-bold text-slate-700">No se encontraron resultados con los filtros actuales.</p>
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
                const badge = getKpiBadge(row.kpiProm);
                const contralorName = row.contralor || row.responsable || 'Sin Contralor';
                const socName = formatSociedadWithNombre(row.soc, row.nombreSociedad) || row.sociedadesList?.[0] || 'Sin Sociedad';
                const secondColValue = isSocMode ? socName : contralorName;
                
                return (
                  <tr 
                    key={row.id}
                    className={`group hover:bg-slate-50 transition-colors ${
                      idx % 2 === 0 ? 'bg-white' : 'bg-[#FAFAFB]'
                    }`}
                  >
                    {/* Index (Frozen) */}
                    <td className={`sticky left-0 z-10 py-3 px-3 text-center text-slate-400 text-[11.5pt] font-mono font-bold w-12 min-w-[48px] max-w-[48px] border-b border-slate-200 ${
                      idx % 2 === 0 ? 'bg-white' : 'bg-[#FAFAFB]'
                    } group-hover:bg-slate-50 transition-colors`}>
                      {idx + 1}
                    </td>

                    {/* Área Responsable (Frozen) */}
                    <td className={`sticky left-[48px] z-10 py-3 px-4 font-bold text-slate-900 text-[11.5pt] min-w-[210px] max-w-[260px] border-b border-slate-200 ${
                      idx % 2 === 0 ? 'bg-white' : 'bg-[#FAFAFB]'
                    } group-hover:bg-slate-50 transition-colors`}>
                      <div className="flex items-center gap-2">
                        <span className="w-2.5 h-2.5 rounded-full bg-[#8A185B] shrink-0" />
                        <span className="truncate max-w-[200px]" title={row.areaResponsable}>
                          {row.areaResponsable}
                        </span>
                      </div>
                    </td>

                    {/* Contralor o Sociedad (Número + Nombre Sociedad en la misma columna) */}
                    <td className="py-3 px-4 border-b border-slate-200">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-full bg-[#7D1054] text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-2xs">
                          {isSocMode ? <Building className="w-3.5 h-3.5" /> : secondColValue.charAt(0)}
                        </div>
                        <span className="font-semibold text-slate-800 text-[11.5pt] truncate max-w-[320px]" title={secondColValue}>
                          {secondColValue}
                        </span>
                      </div>
                    </td>

                    {/* N° de Sociedades (solo en Área + Contralor) */}
                    {!isSocMode && (
                      <td className="py-3 px-3 text-center border-b border-slate-200">
                        <span className="font-mono font-bold text-slate-900 text-[11.5pt]">
                          {(row.numSociedades ?? row.sociedadesList?.length ?? 1).toLocaleString('es-MX')}
                        </span>
                      </td>
                    )}

                    {/* N° de Asociados */}
                    <td className="py-3 px-3 text-right border-b border-slate-200">
                      <span className="font-mono font-bold text-slate-900 text-[11.5pt] pr-2">
                        {row.numAsociados.toLocaleString('es-MX')}
                      </span>
                    </td>

                    {/* Q1 */}
                    <td className="py-3 px-3 text-center border-b border-slate-200">
                      {renderQuarterCell(row.q1)}
                    </td>

                    {/* Q2 */}
                    <td className="py-3 px-3 text-center border-b border-slate-200">
                      {renderQuarterCell(row.q2)}
                    </td>

                    {/* Q3 */}
                    <td className="py-3 px-3 text-center border-b border-slate-200">
                      {renderQuarterCell(row.q3)}
                    </td>

                    {/* Q4 */}
                    <td className="py-3 px-3 text-center border-b border-slate-200">
                      {renderQuarterCell(row.q4)}
                    </td>

                    {/* KPI Prom (a 1 decimal) */}
                    <td className="py-3 px-4 text-right border-b border-slate-200">
                      <span 
                        className="font-mono font-black text-[11.5pt]"
                        style={{ color: badge.text }}
                        title={`Promedio KPI: ${formatKpi(row.kpiProm)} • ${badge.level}`}
                      >
                        {formatKpi(row.kpiProm)}
                      </span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>

          {/* Table Footer: Totales Generales con Semáforo Interactivo */}
          {sortedData.length > 0 && (
            <tfoot className="sticky bottom-0 z-30 shadow-md">
              <tr className="bg-[#8A185B] text-white font-black text-[11.5pt] border-t-2 border-white/20">
                <td className="sticky bottom-0 left-0 z-40 bg-[#8A185B] py-4 px-3 text-center w-12 min-w-[48px] max-w-[48px] border-t-2 border-white/20">
                  <Award className="w-5 h-5 text-white mx-auto" />
                </td>
                
                {/* Área Responsable Total */}
                <td className="sticky bottom-0 left-[48px] z-40 bg-[#8A185B] py-4 px-4 font-serif text-[11.5pt] uppercase tracking-wide min-w-[210px] max-w-[260px] border-t-2 border-white/20 text-white font-black">
                  <span>TOTAL CONSOLIDADO</span>
                </td>

                {/* Contralor o Sociedad Total */}
                <td className="sticky bottom-0 z-20 bg-[#8A185B] py-4 px-4 text-white text-[11.5pt] border-t-2 border-white/20 font-black">
                </td>

                {/* N° de Sociedades Total (solo en Área + Contralor) */}
                {!isSocMode && (
                  <td className="sticky bottom-0 z-20 bg-[#8A185B] py-4 px-3 text-center border-t-2 border-white/20">
                    <span className="font-mono text-[11.5pt] font-black text-white">
                      {totals.totalSoc.toLocaleString('es-MX')}
                    </span>
                  </td>
                )}

                {/* N° de Asociados Total */}
                <td className="sticky bottom-0 z-20 bg-[#8A185B] py-4 px-3 text-right border-t-2 border-white/20">
                  <span className="font-mono text-[11.5pt] font-black text-white pr-2">
                    {totals.totalAsociados.toLocaleString('es-MX')}
                  </span>
                </td>

                {/* Q1 Total - Celda interactiva */}
                <InteractiveTotalKpiCell value={totals.avgQ1} />

                {/* Q2 Total - Celda interactiva */}
                <InteractiveTotalKpiCell value={totals.avgQ2} />

                {/* Q3 Total - Celda interactiva */}
                <InteractiveTotalKpiCell value={totals.avgQ3} />

                {/* Q4 Total - Celda interactiva */}
                <InteractiveTotalKpiCell value={totals.avgQ4} />

                {/* KPI Prom Total - Gran Total interactivo */}
                <InteractiveTotalKpiCell value={totals.globalKpiProm} isGranTotal={true} />
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      {/* Table Footer Note */}
      <div className="p-3 bg-white border-t border-slate-200 flex items-center justify-end text-xs text-slate-500">
        <div className="font-bold text-[#8A185B]">
          Mostrando {sortedData.length} de {activeSummaries.length} asignaciones consolidadas
        </div>
      </div>
    </div>
  );
};
