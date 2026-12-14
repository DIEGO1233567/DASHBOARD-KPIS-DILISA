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
  Clock, 
  AlertTriangle, 
  CheckCircle2, 
  Calendar,
  Filter,
  RefreshCw,
  Coins,
  UserCheck,
  Award,
  X
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { AreaAntiguedadSummary, AsociadoRecord } from '../types';
import { getQuarterFromRecord, getQuarterFilterOptions, normalizeSociedadKey } from '../utils/excelParser';
import { FormattedAmount } from './FormattedAmount';
import { MultiSelectDropdown } from './MultiSelectDropdown';

interface AreaAntiguedadTableProps {
  records?: AsociadoRecord[];
  summaries?: AreaAntiguedadSummary[];
}

export type AntiguedadViewMode = 'area' | 'contralor' | 'ambos';
export type AgingFilterMode = 'all' | 'menor90' | 'mayor90';

type SortField = 
  | 'name'
  | 'areaResponsable' 
  | 'contralor'
  | 'numSociedades' 
  | 'partidasMenor90' 
  | 'importeTotalMenor90' 
  | 'partidasMayor90' 
  | 'importeTotalMayor90'
  | 'kpiProm';

type SortDirection = 'asc' | 'desc';

interface AntiguedadRow {
  id: string;
  areaResponsable?: string;
  contralor?: string;
  numSociedades: number;
  sociedadesList: string[];
  subList: string[]; // For area: contralores; for contralor: areas
  partidasMenor90: number;
  importeTotalMenor90: number;
  partidasMayor90: number;
  importeTotalMayor90: number;
  totalPartidas: number;
  totalImporte: number;
  kpiProm: number;
}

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

export const AreaAntiguedadTable: React.FC<AreaAntiguedadTableProps> = ({ 
  records, 
  summaries: initialSummaries 
}) => {
  // Mode to switch between viewing amounts by Area, by Contralor, or both
  const [viewMode, setViewMode] = useState<AntiguedadViewMode>('area');
  // Mode to switch aging cut: < 90 días, > 90 días, or all (ambas)
  const [agingFilter, setAgingFilter] = useState<AgingFilterMode>('all');
  const [search, setSearch] = useState('');
  const [selectedPeriodos, setSelectedPeriodos] = useState<string[]>([]);
  const [selectedContralores, setSelectedContralores] = useState<string[]>([]);
  const [selectedAreas, setSelectedAreas] = useState<string[]>([]);
  const [sortField, setSortField] = useState<SortField>('kpiProm');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');
  const [expandedRowId, setExpandedRowId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  // Unique list of Contralores from records
  const uniqueContralores = useMemo(() => {
    if (!records) return [];
    const set = new Set<string>();
    records.forEach(r => {
      const c = r.contralor || r.responsable;
      if (c) set.add(c);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'));
  }, [records]);

  // Unique list of Áreas
  const uniqueAreas = useMemo(() => {
    if (records && records.length > 0) {
      const set = new Set<string>();
      records.forEach(r => {
        if (r.areaResponsable) set.add(r.areaResponsable);
      });
      return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'));
    }
    if (initialSummaries) {
      const set = new Set<string>(initialSummaries.map(s => s.areaResponsable));
      return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'));
    }
    return [];
  }, [records, initialSummaries]);

  // Compute active base summaries taking into account local quarter, contralor and area filters and the selected viewMode
  const summaries = useMemo((): AntiguedadRow[] => {
    if (!records || records.length === 0) {
      if (!initialSummaries) return [];
      return initialSummaries.map(s => ({
        id: s.id || s.areaResponsable,
        areaResponsable: s.areaResponsable,
        numSociedades: s.numSociedades,
        sociedadesList: s.sociedadesList,
        subList: [],
        partidasMenor90: s.partidasMenor90,
        importeTotalMenor90: s.importeTotalMenor90,
        partidasMayor90: s.partidasMayor90,
        importeTotalMayor90: s.importeTotalMayor90,
        totalPartidas: s.totalPartidas,
        totalImporte: s.totalImporte,
        kpiProm: s.kpiProm
      }));
    }

    // Filter records
    const filtered = records.filter(r => {
      let matchesPeriodo = true;
      if (selectedPeriodos.length > 0) {
        const q = getQuarterFromRecord(r);
        matchesPeriodo = (q !== null && selectedPeriodos.includes(q)) || (!!r.quarter && selectedPeriodos.includes(r.quarter));
      }
      const matchesContralor = selectedContralores.length === 0 || selectedContralores.includes(r.contralor || r.responsable || '');
      const matchesArea = selectedAreas.length === 0 || selectedAreas.includes(r.areaResponsable);
      return matchesPeriodo && matchesContralor && matchesArea;
    });

    if (viewMode === 'contralor') {
      // Group by Contralor
      const map = new Map<string, {
        contralor: string;
        sociedadesSet: Set<string>;
        areasSet: Set<string>;
        partidasMenor90: number;
        saldoMenor90: number;
        partidasMayor90: number;
        saldoMayor90: number;
        kpiSum: number;
        kpiCount: number;
      }>();

      for (const r of filtered) {
        const c = String(r.contralor || r.responsable || 'Sin Contralor').trim();
        if (!map.has(c)) {
          map.set(c, {
            contralor: c,
            sociedadesSet: new Set<string>(),
            areasSet: new Set<string>(),
            partidasMenor90: 0,
            saldoMenor90: 0,
            partidasMayor90: 0,
            saldoMayor90: 0,
            kpiSum: 0,
            kpiCount: 0
          });
        }
        const g = map.get(c)!;
        if (r.soc) g.sociedadesSet.add(r.soc);
        if (r.areaResponsable) g.areasSet.add(r.areaResponsable);
        g.partidasMenor90 += r.partidasMenor90 || 0;
        g.saldoMenor90 += r.saldoMenor90 || 0;
        g.partidasMayor90 += r.partidasMayor90 || 0;
        g.saldoMayor90 += r.saldoMayor90 || 0;

        const kpiVal = typeof r.promedioFinal === 'number' && !isNaN(r.promedioFinal)
          ? r.promedioFinal
          : Number(r.promedioFinal) || 0;
        if (kpiVal > 0) {
          g.kpiSum += kpiVal;
          g.kpiCount += 1;
        }
      }

      const res: AntiguedadRow[] = [];
      map.forEach((val, key) => {
        const totalPartidas = val.partidasMenor90 + val.partidasMayor90;
        const totalImporte = val.saldoMenor90 + val.saldoMayor90;
        const kpiProm = val.kpiCount > 0 ? Number((val.kpiSum / val.kpiCount).toFixed(1)) : 0;
        res.push({
          id: key,
          contralor: val.contralor,
          numSociedades: val.sociedadesSet.size || 1,
          sociedadesList: Array.from(val.sociedadesSet),
          subList: Array.from(val.areasSet),
          partidasMenor90: val.partidasMenor90,
          importeTotalMenor90: val.saldoMenor90,
          partidasMayor90: val.partidasMayor90,
          importeTotalMayor90: val.saldoMayor90,
          totalPartidas,
          totalImporte,
          kpiProm
        });
      });
      return res;
    } else if (viewMode === 'ambos') {
      // Group by Area and Contralor together
      const map = new Map<string, {
        areaResponsable: string;
        contralor: string;
        sociedadesSet: Set<string>;
        partidasMenor90: number;
        saldoMenor90: number;
        partidasMayor90: number;
        saldoMayor90: number;
        kpiSum: number;
        kpiCount: number;
      }>();

      for (const r of filtered) {
        const a = String(r.areaResponsable || 'Sin Área').trim();
        const c = String(r.contralor || r.responsable || 'Sin Contralor').trim();
        const key = `${a}___${c}`;
        if (!map.has(key)) {
          map.set(key, {
            areaResponsable: a,
            contralor: c,
            sociedadesSet: new Set<string>(),
            partidasMenor90: 0,
            saldoMenor90: 0,
            partidasMayor90: 0,
            saldoMayor90: 0,
            kpiSum: 0,
            kpiCount: 0
          });
        }
        const g = map.get(key)!;
        if (r.soc) g.sociedadesSet.add(r.soc);
        g.partidasMenor90 += r.partidasMenor90 || 0;
        g.saldoMenor90 += r.saldoMenor90 || 0;
        g.partidasMayor90 += r.partidasMayor90 || 0;
        g.saldoMayor90 += r.saldoMayor90 || 0;

        const kpiVal = typeof r.promedioFinal === 'number' && !isNaN(r.promedioFinal)
          ? r.promedioFinal
          : Number(r.promedioFinal) || 0;
        if (kpiVal > 0) {
          g.kpiSum += kpiVal;
          g.kpiCount += 1;
        }
      }

      const res: AntiguedadRow[] = [];
      map.forEach((val, key) => {
        const totalPartidas = val.partidasMenor90 + val.partidasMayor90;
        const totalImporte = val.saldoMenor90 + val.saldoMayor90;
        const kpiProm = val.kpiCount > 0 ? Number((val.kpiSum / val.kpiCount).toFixed(1)) : 0;
        res.push({
          id: key,
          areaResponsable: val.areaResponsable,
          contralor: val.contralor,
          numSociedades: val.sociedadesSet.size || 1,
          sociedadesList: Array.from(val.sociedadesSet),
          subList: [],
          partidasMenor90: val.partidasMenor90,
          importeTotalMenor90: val.saldoMenor90,
          partidasMayor90: val.partidasMayor90,
          importeTotalMayor90: val.saldoMayor90,
          totalPartidas,
          totalImporte,
          kpiProm
        });
      });
      return res;
    } else {
      // Group by Area Responsable (default)
      const map = new Map<string, {
        areaResponsable: string;
        sociedadesSet: Set<string>;
        contraloresSet: Set<string>;
        partidasMenor90: number;
        saldoMenor90: number;
        partidasMayor90: number;
        saldoMayor90: number;
        kpiSum: number;
        kpiCount: number;
      }>();

      for (const r of filtered) {
        const a = String(r.areaResponsable || 'Sin Área').trim();
        const c = r.contralor || r.responsable;
        if (!map.has(a)) {
          map.set(a, {
            areaResponsable: a,
            sociedadesSet: new Set<string>(),
            contraloresSet: new Set<string>(),
            partidasMenor90: 0,
            saldoMenor90: 0,
            partidasMayor90: 0,
            saldoMayor90: 0,
            kpiSum: 0,
            kpiCount: 0
          });
        }
        const g = map.get(a)!;
        if (r.soc) g.sociedadesSet.add(r.soc);
        if (c) g.contraloresSet.add(c);
        g.partidasMenor90 += r.partidasMenor90 || 0;
        g.saldoMenor90 += r.saldoMenor90 || 0;
        g.partidasMayor90 += r.partidasMayor90 || 0;
        g.saldoMayor90 += r.saldoMayor90 || 0;

        const kpiVal = typeof r.promedioFinal === 'number' && !isNaN(r.promedioFinal)
          ? r.promedioFinal
          : Number(r.promedioFinal) || 0;
        if (kpiVal > 0) {
          g.kpiSum += kpiVal;
          g.kpiCount += 1;
        }
      }

      const res: AntiguedadRow[] = [];
      map.forEach((val, key) => {
        const totalPartidas = val.partidasMenor90 + val.partidasMayor90;
        const totalImporte = val.saldoMenor90 + val.saldoMayor90;
        const kpiProm = val.kpiCount > 0 ? Number((val.kpiSum / val.kpiCount).toFixed(1)) : 0;
        res.push({
          id: key,
          areaResponsable: val.areaResponsable,
          numSociedades: val.sociedadesSet.size || 1,
          sociedadesList: Array.from(val.sociedadesSet),
          subList: Array.from(val.contraloresSet),
          partidasMenor90: val.partidasMenor90,
          importeTotalMenor90: val.saldoMenor90,
          partidasMayor90: val.partidasMayor90,
          importeTotalMayor90: val.saldoMayor90,
          totalPartidas,
          totalImporte,
          kpiProm
        });
      });
      return res;
    }
  }, [records, initialSummaries, selectedPeriodos, selectedContralores, selectedAreas, viewMode]);

  // Filter by search
  const filteredData = useMemo(() => {
    return summaries.filter(row => {
      const term = search.toLowerCase().trim();
      if (!term) return true;
      const matchesArea = row.areaResponsable?.toLowerCase().includes(term);
      const matchesContralor = row.contralor?.toLowerCase().includes(term);
      const matchesSoc = row.sociedadesList.some(s => s.toLowerCase().includes(term));
      const matchesSub = row.subList.some(s => s.toLowerCase().includes(term));
      return matchesArea || matchesContralor || matchesSoc || matchesSub;
    });
  }, [summaries, search]);

  // Sort data
  const sortedData = useMemo(() => {
    const list = [...filteredData];
    list.sort((a, b) => {
      let comparison = 0;
      if (sortField === 'areaResponsable' || (sortField === 'name' && viewMode === 'area')) {
        const nameA = a.areaResponsable || '';
        const nameB = b.areaResponsable || '';
        comparison = nameA.localeCompare(nameB, 'es');
      } else if (sortField === 'contralor' || (sortField === 'name' && viewMode === 'contralor')) {
        const nameA = a.contralor || '';
        const nameB = b.contralor || '';
        comparison = nameA.localeCompare(nameB, 'es');
      } else if (sortField === 'numSociedades') {
        comparison = a.numSociedades - b.numSociedades;
      } else if (sortField === 'partidasMenor90') {
        comparison = a.partidasMenor90 - b.partidasMenor90;
      } else if (sortField === 'importeTotalMenor90') {
        comparison = a.importeTotalMenor90 - b.importeTotalMenor90;
      } else if (sortField === 'partidasMayor90') {
        comparison = a.partidasMayor90 - b.partidasMayor90;
      } else if (sortField === 'importeTotalMayor90') {
        comparison = a.importeTotalMayor90 - b.importeTotalMayor90;
      } else if (sortField === 'kpiProm') {
        comparison = (a.kpiProm || 0) - (b.kpiProm || 0);
      }
      return sortDirection === 'asc' ? comparison : -comparison;
    });
    return list;
  }, [filteredData, sortField, sortDirection, viewMode]);

  // General totals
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

    const totalPartidasMenor = filteredData.reduce((acc, curr) => acc + curr.partidasMenor90, 0);
    const totalSaldoMenor = filteredData.reduce((acc, curr) => acc + curr.importeTotalMenor90, 0);
    const totalPartidasMayor = filteredData.reduce((acc, curr) => acc + curr.partidasMayor90, 0);
    const totalSaldoMayor = filteredData.reduce((acc, curr) => acc + curr.importeTotalMayor90, 0);
    const totalPartidasAll = totalPartidasMenor + totalPartidasMayor;
    const totalSaldoAll = totalSaldoMenor + totalSaldoMayor;

    const kpiItems = filteredData.filter(d => (d.kpiProm || 0) > 0);
    const totalKpiWeighted = kpiItems.reduce((acc, curr) => acc + (curr.kpiProm || 0) * (curr.totalPartidas || 1), 0);
    const totalKpiWeight = kpiItems.reduce((acc, curr) => acc + (curr.totalPartidas || 1), 0);
    const globalKpiProm = totalKpiWeight > 0 ? Number((totalKpiWeighted / totalKpiWeight).toFixed(1)) : 0;

    return {
      totalSoc,
      totalPartidasMenor,
      totalSaldoMenor,
      totalPartidasMayor,
      totalSaldoMayor,
      totalPartidasAll,
      totalSaldoAll,
      globalKpiProm
    };
  }, [filteredData]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(prev => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection(field === 'kpiProm' ? 'asc' : 'desc');
    }
  };

  const getSortIcon = (field: SortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="w-2.5 h-2.5 opacity-40" />;
    }
    return sortDirection === 'asc' ? (
      <ArrowUp className="w-3 h-3 text-[#8A185B]" />
    ) : (
      <ArrowDown className="w-3 h-3 text-[#8A185B]" />
    );
  };

  const clearFilters = () => {
    setSearch('');
    setSelectedPeriodos([]);
    setSelectedContralores([]);
    setSelectedAreas([]);
    setAgingFilter('all');
  };

  const isFilterActive = search !== '' || selectedPeriodos.length > 0 || selectedContralores.length > 0 || selectedAreas.length > 0 || agingFilter !== 'all';

  // Dynamic column count for correct colSpan across all responsive and expanded rows
  const colSpanCount = useMemo(() => {
    let count = 1; // #
    if (viewMode === 'ambos') count += 2;
    else count += 1;
    count += 2; // KPI Prom + N° Sociedades
    if (agingFilter === 'all') {
      count += 4; // Partidas <90, Importe <90, Partidas >90, Importe >90
    } else {
      count += 2; // Partidas, Importe
    }
    count += 1; // Detalle
    return count;
  }, [viewMode, agingFilter]);

  const handleExport = () => {
    const isMenor = agingFilter === 'menor90';
    const isMayor = agingFilter === 'mayor90';

    const exportRows: any[] = sortedData.map(s => {
      const rowObj: any = {};
      if (viewMode === 'area') {
        rowObj['Área Responsable'] = s.areaResponsable;
      } else if (viewMode === 'contralor') {
        rowObj['Contralor'] = s.contralor;
      } else {
        rowObj['Área Responsable'] = s.areaResponsable;
        rowObj['Contralor'] = s.contralor;
      }
      rowObj['KPI Promedio'] = s.kpiProm !== undefined ? s.kpiProm : '-';
      rowObj['NO SOCIEDADES'] = s.numSociedades;

      if (!isMayor) {
        rowObj['No. Partidas <90 días'] = s.partidasMenor90;
        rowObj['Importe Total <90 días (Miles de pesos)'] = Math.round(s.importeTotalMenor90 / 1000);
        rowObj['Importe Total <90 días (Pesos exactos)'] = s.importeTotalMenor90;
      }

      if (!isMenor) {
        rowObj['No. Partidas >90 días'] = s.partidasMayor90;
        rowObj['Importe Total >90 días (Miles de pesos)'] = Math.round(s.importeTotalMayor90 / 1000);
        rowObj['Importe Total >90 días (Pesos exactos)'] = s.importeTotalMayor90;
      }

      rowObj['Sociedades'] = s.sociedadesList.join(', ');
      return rowObj;
    });

    // Add Totals row
    const totalsRow: any = {};
    if (viewMode === 'area') {
      totalsRow['Área Responsable'] = 'TOTAL GENERAL';
    } else if (viewMode === 'contralor') {
      totalsRow['Contralor'] = 'TOTAL GENERAL';
    } else {
      totalsRow['Área Responsable'] = 'TOTAL GENERAL';
      totalsRow['Contralor'] = '-';
    }
    totalsRow['KPI Promedio'] = totals.globalKpiProm;
    totalsRow['NO SOCIEDADES'] = totals.totalSoc;

    if (!isMayor) {
      totalsRow['No. Partidas <90 días'] = totals.totalPartidasMenor;
      totalsRow['Importe Total <90 días (Miles de pesos)'] = Math.round(totals.totalSaldoMenor / 1000);
      totalsRow['Importe Total <90 días (Pesos exactos)'] = totals.totalSaldoMenor;
    }

    if (!isMenor) {
      totalsRow['No. Partidas >90 días'] = totals.totalPartidasMayor;
      totalsRow['Importe Total >90 días (Miles de pesos)'] = Math.round(totals.totalSaldoMayor / 1000);
      totalsRow['Importe Total >90 días (Pesos exactos)'] = totals.totalSaldoMayor;
    }

    totalsRow['Sociedades'] = `${sortedData.length} registros`;

    exportRows.push(totalsRow);

    const worksheet = XLSX.utils.json_to_sheet(exportRows);
    const workbook = XLSX.utils.book_new();
    const filterSuffix = isMenor ? '_MENOR90' : isMayor ? '_MAYOR90' : '_AMBAS';
    const sheetTitle = viewMode === 'area' ? `Antigüedad por Área${filterSuffix}` : viewMode === 'contralor' ? `Antigüedad Contralor${filterSuffix}` : `Antigüedad Ambos${filterSuffix}`;
    XLSX.utils.book_append_sheet(workbook, worksheet, sheetTitle.slice(0, 31));
    const fileName = `EVALUACION_ANTIGUEDAD_${viewMode.toUpperCase()}${filterSuffix}_${new Date().toISOString().split('T')[0]}.xlsx`;
    XLSX.writeFile(workbook, fileName);
  };

  const handleCopyTable = () => {
    const fmtMiles = (n: number) => {
      const thousands = Math.round(n / 1000);
      const isNeg = thousands < 0;
      const formatted = `$${Math.abs(thousands).toLocaleString('es-MX')}`;
      return isNeg ? `(${formatted})` : formatted;
    };

    let headers: string[] = ['#'];
    if (viewMode === 'area') headers.push('ÁREA RESPONSABLE');
    else if (viewMode === 'contralor') headers.push('CONTRALOR');
    else headers.push('ÁREA RESPONSABLE', 'CONTRALOR');

    headers.push('KPI PROM', 'N° SOCIEDADES');

    if (agingFilter === 'all') {
      headers.push('PARTIDAS <90D', 'IMPORTE <90D ($K)', 'PARTIDAS >90D', 'IMPORTE >90D ($K)');
    } else if (agingFilter === 'menor90') {
      headers.push('PARTIDAS <90D', 'IMPORTE <90D ($K)');
    } else {
      headers.push('PARTIDAS >90D', 'IMPORTE >90D ($K)');
    }

    const dataRows = sortedData.map((row, idx) => {
      const entityCols = viewMode === 'area' 
        ? [row.areaResponsable || ''] 
        : viewMode === 'contralor' 
        ? [row.contralor || ''] 
        : [row.areaResponsable || '', row.contralor || ''];
      
      const rowBase = [
        idx + 1,
        ...entityCols,
        row.kpiProm.toFixed(1),
        row.numSociedades
      ];

      if (agingFilter === 'all') {
        rowBase.push(
          row.partidasMenor90,
          fmtMiles(row.importeTotalMenor90),
          row.partidasMayor90,
          fmtMiles(row.importeTotalMayor90)
        );
      } else if (agingFilter === 'menor90') {
        rowBase.push(
          row.partidasMenor90,
          fmtMiles(row.importeTotalMenor90)
        );
      } else {
        rowBase.push(
          row.partidasMayor90,
          fmtMiles(row.importeTotalMayor90)
        );
      }
      return rowBase.join('\t');
    }).join('\n');

    let totalRow: string;
    const totalEntityCols = viewMode === 'ambos' ? ['TOTAL GENERAL', '-'] : ['TOTAL GENERAL'];
    const totalBase = [
      'TOTAL',
      ...totalEntityCols,
      totals.globalKpiProm.toFixed(1),
      totals.totalSoc
    ];

    if (agingFilter === 'all') {
      totalBase.push(
        totals.totalPartidasMenor,
        fmtMiles(totals.totalSaldoMenor),
        totals.totalPartidasMayor,
        fmtMiles(totals.totalSaldoMayor)
      );
    } else if (agingFilter === 'menor90') {
      totalBase.push(
        totals.totalPartidasMenor,
        fmtMiles(totals.totalSaldoMenor)
      );
    } else {
      totalBase.push(
        totals.totalPartidasMayor,
        fmtMiles(totals.totalSaldoMayor)
      );
    }
    totalRow = totalBase.join('\t');

    const fullText = `${headers.join('\t')}\n${dataRows}\n${totalRow}`;
    navigator.clipboard.writeText(fullText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  return (
    <div className="bg-white rounded-2xl shadow-xs border border-pink-200 overflow-hidden">
      
      {/* Table Banner Header */}
      <div className="bg-gradient-to-r from-[#8A185B] via-[#7D1054] to-[#8E135F] text-white p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-pink-200 uppercase tracking-wider mb-1">
              <span className="w-2 h-2 rounded-full bg-amber-400" />
              <span>TABLA 3 • ANTIGÜEDAD Y SALDOS</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-serif font-black tracking-tight text-white flex items-center gap-2.5 flex-wrap">
              <span>
                Partidas e Importes por {viewMode === 'area' ? 'Área Responsable' : viewMode === 'contralor' ? 'Contralor' : 'Área y Contralor'}
                {agingFilter === 'menor90' ? ' • Menor a 90 días (<90d)' : agingFilter === 'mayor90' ? ' • Mayor a 90 días (>90d)' : ' y Antigüedad (<90d / >90d)'}
              </span>
            </h2>
          </div>

          {/* Action buttons & View Switcher */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* View Mode Switcher Button Group */}
            <div className="inline-flex p-1 bg-black/25 backdrop-blur-xs rounded-xl border border-white/20">
              <button
                type="button"
                onClick={() => setViewMode('area')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer ${
                  viewMode === 'area'
                    ? 'bg-white text-[#8A185B] shadow-sm'
                    : 'text-white/80 hover:text-white hover:bg-white/10'
                }`}
                title="Ver importes agrupados por Área Responsable"
              >
                <Building2 className="w-3.5 h-3.5 text-[#8A185B]" />
                <span>Por Área</span>
              </button>
              
              <button
                type="button"
                onClick={() => setViewMode('contralor')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer ${
                  viewMode === 'contralor'
                    ? 'bg-white text-[#8A185B] shadow-sm'
                    : 'text-white/80 hover:text-white hover:bg-white/10'
                }`}
                title="Ver importes agrupados por Contralor"
              >
                <UserCheck className="w-3.5 h-3.5 text-[#8A185B]" />
                <span>Por Contralor</span>
              </button>

              <button
                type="button"
                onClick={() => setViewMode('ambos')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer ${
                  viewMode === 'ambos'
                    ? 'bg-white text-[#8A185B] shadow-sm'
                    : 'text-white/80 hover:text-white hover:bg-white/10'
                }`}
                title="Ver importes desglosados por Área y Contralor juntos"
              >
                <Layers className="w-3.5 h-3.5 text-[#8A185B]" />
                <span>Área y Contralor</span>
              </button>
            </div>

            {/* Aging Filter Selector Button Group (< 90 Días / > 90 Días / Todas) */}
            <div className="inline-flex p-1 bg-black/25 backdrop-blur-xs rounded-xl border border-white/20">
              <button
                type="button"
                onClick={() => setAgingFilter('menor90')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer ${
                  agingFilter === 'menor90'
                    ? 'bg-sky-400 text-slate-950 shadow-sm'
                    : 'text-white/80 hover:text-white hover:bg-white/10'
                }`}
                title="Seleccionar y ver partidas menores a 90 días (<90d)"
              >
                <Clock className="w-3.5 h-3.5" />
                <span>&lt; 90 Días</span>
              </button>

              <button
                type="button"
                onClick={() => setAgingFilter('mayor90')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer ${
                  agingFilter === 'mayor90'
                    ? 'bg-amber-400 text-slate-950 shadow-sm'
                    : 'text-white/80 hover:text-white hover:bg-white/10'
                }`}
                title="Seleccionar y ver partidas mayores a 90 días (>90d)"
              >
                <Clock className="w-3.5 h-3.5" />
                <span>&gt; 90 Días</span>
              </button>

              <button
                type="button"
                onClick={() => setAgingFilter('all')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer ${
                  agingFilter === 'all'
                    ? 'bg-white text-[#8A185B] shadow-sm'
                    : 'text-white/80 hover:text-white hover:bg-white/10'
                }`}
                title="Ver ambas columnas comparativas (<90d y >90d)"
              >
                <Layers className="w-3.5 h-3.5 text-[#8A185B]" />
                <span>Todas</span>
              </button>
            </div>

            <button
              onClick={handleCopyTable}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black bg-white/20 hover:bg-white/30 text-white border border-white/30 transition-all cursor-pointer active:scale-98 shadow-2xs"
              title="Copiar datos al portapapeles en miles de pesos"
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
              title="Exportar a Excel (.xlsx) con cifras en miles de pesos"
            >
              <Download className="w-3.5 h-3.5 text-[#8A185B]" />
              <span>Exportar Excel</span>
            </button>
          </div>
        </div>
      </div>

      {/* Control Bar: Filtros con diseño de tarjetas ejecutivas */}
      <div className="p-4 sm:p-5 bg-[#FFF9FA] border-b border-pink-200/80 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
          
          {/* Card 1: VER IMPORTES POR (Botón de vista Área / Contralor) */}
          <div className="bg-white rounded-2xl p-3.5 border border-pink-200 shadow-2xs border-t-4 border-t-[#8A185B] hover:shadow-xs transition-all flex flex-col justify-between min-h-[92px]">
            <div className="text-center font-serif text-xs font-black uppercase tracking-wider text-[#8A185B] mb-1.5 flex items-center justify-center gap-1">
              <span>VER IMPORTES POR</span>
            </div>
            <div className="grid grid-cols-2 gap-1 bg-[#F8FAFC] p-1 rounded-xl border border-slate-200/90">
              <button
                type="button"
                onClick={() => setViewMode('area')}
                className={`py-1.5 px-1.5 rounded-lg text-xs font-black transition-all cursor-pointer text-center flex items-center justify-center gap-1 ${
                  viewMode === 'area'
                    ? 'bg-[#8A185B] text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white'
                }`}
                title="Agrupar por Área Responsable"
              >
                <Building2 className="w-3 h-3 shrink-0" />
                <span className="truncate">Área</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('contralor')}
                className={`py-1.5 px-1.5 rounded-lg text-xs font-black transition-all cursor-pointer text-center flex items-center justify-center gap-1 ${
                  viewMode === 'contralor'
                    ? 'bg-[#8A185B] text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white'
                }`}
                title="Agrupar por Contralor"
              >
                <UserCheck className="w-3 h-3 shrink-0" />
                <span className="truncate">Contralor</span>
              </button>
            </div>
          </div>

          {/* Card 2: CORTE DE ANTIGÜEDAD (< 90d / > 90d / Todas) */}
          <div className="bg-white rounded-2xl p-3.5 border border-pink-200 shadow-2xs border-t-4 border-t-[#8A185B] hover:shadow-xs transition-all flex flex-col justify-between min-h-[92px]">
            <div className="text-center font-serif text-xs font-black uppercase tracking-wider text-[#8A185B] mb-1.5 flex items-center justify-center gap-1">
              <Clock className="w-3.5 h-3.5 text-[#8A185B]" />
              <span>CORTE ANTIGÜEDAD</span>
            </div>
            <div className="grid grid-cols-3 gap-1 bg-[#F8FAFC] p-1 rounded-xl border border-slate-200/90">
              <button
                type="button"
                onClick={() => setAgingFilter('menor90')}
                className={`py-1.5 px-1 rounded-lg text-[11px] font-black transition-all cursor-pointer text-center truncate ${
                  agingFilter === 'menor90'
                    ? 'bg-sky-600 text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white'
                }`}
                title="Partidas menores a 90 días (<90d)"
              >
                &lt; 90d
              </button>
              <button
                type="button"
                onClick={() => setAgingFilter('mayor90')}
                className={`py-1.5 px-1 rounded-lg text-[11px] font-black transition-all cursor-pointer text-center truncate ${
                  agingFilter === 'mayor90'
                    ? 'bg-amber-600 text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white'
                }`}
                title="Partidas mayores a 90 días (>90d)"
              >
                &gt; 90d
              </button>
              <button
                type="button"
                onClick={() => setAgingFilter('all')}
                className={`py-1.5 px-1 rounded-lg text-[11px] font-black transition-all cursor-pointer text-center truncate ${
                  agingFilter === 'all'
                    ? 'bg-[#8A185B] text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-white'
                }`}
                title="Ver ambas columnas comparativas (<90d y >90d)"
              >
                Todas
              </button>
            </div>
          </div>
            
          {/* Card 3: CONTRALOR */}
          <div className="bg-white rounded-2xl p-3.5 border border-pink-200 shadow-2xs border-t-4 border-t-[#8A185B] hover:shadow-xs transition-all flex flex-col justify-between min-h-[92px]">
            <div className="text-center font-serif text-xs font-black uppercase tracking-wider text-[#8A185B] mb-2">
              CONTRALOR
            </div>
            <MultiSelectDropdown
              options={uniqueContralores}
              selectedValues={selectedContralores}
              onChange={setSelectedContralores}
              placeholder={`Todos (${uniqueContralores.length})`}
              searchable={true}
            />
          </div>

          {/* Card 4: TRIMESTRE */}
          <div className="bg-white rounded-2xl p-3.5 border border-pink-200 shadow-2xs border-t-4 border-t-[#8A185B] hover:shadow-xs transition-all flex flex-col justify-between min-h-[92px]">
            <div className="text-center font-serif text-xs font-black uppercase tracking-wider text-[#8A185B] mb-2">
              TRIMESTRE
            </div>
            <MultiSelectDropdown
              options={getQuarterFilterOptions(records, 'importe', agingFilter)}
              selectedValues={selectedPeriodos}
              onChange={setSelectedPeriodos}
              placeholder="Todos (Q1 - Q4)"
            />
          </div>

          {/* Card 5: ÁREA RESPONSABLE */}
          <div className="bg-white rounded-2xl p-3.5 border border-pink-200 shadow-2xs border-t-4 border-t-[#8A185B] hover:shadow-xs transition-all flex flex-col justify-between min-h-[92px]">
            <div className="text-center font-serif text-xs font-black uppercase tracking-wider text-[#8A185B] mb-2">
              ÁREA RESPONSABLE
            </div>
            <MultiSelectDropdown
              options={uniqueAreas}
              selectedValues={selectedAreas}
              onChange={setSelectedAreas}
              placeholder={`Todas (${uniqueAreas.length})`}
              searchable={true}
            />
          </div>

          {/* Card 6: BÚSQUEDA */}
          <div className="bg-white rounded-2xl p-3.5 border border-pink-200 shadow-2xs border-t-4 border-t-[#8A185B] hover:shadow-xs transition-all flex flex-col justify-between min-h-[92px]">
            <div className="text-center font-serif text-xs font-black uppercase tracking-wider text-[#8A185B] mb-2">
              RESPONSABLE / BÚSQUEDA
            </div>
            <div className="relative flex items-center">
              <Search className="w-4 h-4 text-[#8A185B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                placeholder={viewMode === 'contralor' ? 'Buscar contralor o soc...' : 'Buscar área o soc...'}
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
                Vista: {viewMode === 'area' ? 'Por Área' : viewMode === 'contralor' ? 'Por Contralor' : 'Área y Contralor'}
              </span>
              {agingFilter !== 'all' && (
                <span className={`px-2 py-0.5 rounded-full font-semibold text-[11px] ${
                  agingFilter === 'menor90' 
                    ? 'bg-sky-100 text-sky-800 border border-sky-200' 
                    : 'bg-amber-100 text-amber-800 border border-amber-200'
                }`}>
                  Corte: {agingFilter === 'menor90' ? 'Menor a 90 días (<90d)' : 'Mayor a 90 días (>90d)'}
                </span>
              )}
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
              {selectedAreas.length > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-pink-100 text-[#8A185B] font-semibold text-[11px] max-w-[240px] truncate">
                  Área: {selectedAreas.join(', ')}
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

              {/* Columna Principal: Área Responsable o Contralor */}
              {viewMode === 'area' && (
                <th 
                  onClick={() => handleSort('areaResponsable')}
                  className="py-3.5 px-4 cursor-pointer hover:bg-pink-100/70 transition-colors select-none group min-w-[200px]"
                >
                  <div className="flex items-center gap-1.5">
                    <Building2 className="w-4 h-4 text-[#8A185B]" />
                    <span>Área Responsable</span>
                    <span className="text-slate-400 group-hover:text-[#8A185B]">
                      {sortField === 'areaResponsable' || sortField === 'name' ? (
                        sortDirection === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-[#8A185B]" /> : <ArrowDown className="w-3.5 h-3.5 text-[#8A185B]" />
                      ) : (
                        <ArrowUpDown className="w-3 h-3 opacity-40" />
                      )}
                    </span>
                  </div>
                </th>
              )}

              {viewMode === 'contralor' && (
                <th 
                  onClick={() => handleSort('contralor')}
                  className="py-3.5 px-4 cursor-pointer hover:bg-pink-100/70 transition-colors select-none group min-w-[200px]"
                >
                  <div className="flex items-center gap-1.5">
                    <UserCheck className="w-4 h-4 text-[#8A185B]" />
                    <span>Contralor</span>
                    <span className="text-slate-400 group-hover:text-[#8A185B]">
                      {sortField === 'contralor' || sortField === 'name' ? (
                        sortDirection === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-[#8A185B]" /> : <ArrowDown className="w-3.5 h-3.5 text-[#8A185B]" />
                      ) : (
                        <ArrowUpDown className="w-3 h-3 opacity-40" />
                      )}
                    </span>
                  </div>
                </th>
              )}

              {viewMode === 'ambos' && (
                <>
                  <th 
                    onClick={() => handleSort('areaResponsable')}
                    className="py-3.5 px-4 cursor-pointer hover:bg-pink-100/70 transition-colors select-none group min-w-[180px]"
                  >
                    <div className="flex items-center gap-1.5">
                      <Building2 className="w-4 h-4 text-[#8A185B]" />
                      <span>Área Responsable</span>
                      {getSortIcon('areaResponsable')}
                    </div>
                  </th>
                  <th 
                    onClick={() => handleSort('contralor')}
                    className="py-3.5 px-4 cursor-pointer hover:bg-pink-100/70 transition-colors select-none group min-w-[180px]"
                  >
                    <div className="flex items-center gap-1.5">
                      <UserCheck className="w-4 h-4 text-[#8A185B]" />
                      <span>Contralor</span>
                      {getSortIcon('contralor')}
                    </div>
                  </th>
                </>
              )}

              {/* Columna KPI Prom */}
              <th 
                onClick={() => handleSort('kpiProm')}
                className="py-3.5 px-3 cursor-pointer hover:bg-pink-100/70 transition-colors select-none group text-center w-28"
                title="Ordenar por KPI Promedio"
              >
                <div className="flex items-center justify-center gap-1">
                  <span>KPI Prom</span>
                  <Award className="w-3.5 h-3.5 text-[#8A185B]" />
                  <span className="text-slate-400 group-hover:text-[#8A185B]">
                    {sortField === 'kpiProm' ? (
                      sortDirection === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-[#8A185B]" /> : <ArrowDown className="w-3.5 h-3.5 text-[#8A185B]" />
                    ) : (
                      <ArrowUpDown className="w-2.5 h-2.5 opacity-40" />
                    )}
                  </span>
                </div>
              </th>

              {/* Columna: NO SOCIEDADES */}
              <th 
                onClick={() => handleSort('numSociedades')}
                className="py-3.5 px-3 cursor-pointer hover:bg-pink-100/70 transition-colors select-none group text-center w-36"
              >
                <div className="flex items-center justify-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-[#8A185B]" />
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

              {/* Columnas Dinámicas según agingFilter */}
              {(agingFilter === 'all' || agingFilter === 'menor90') && (
                <>
                  {/* Columna: No. Partidas <90 días */}
                  <th 
                    onClick={() => handleSort('partidasMenor90')}
                    className={`py-3.5 px-3.5 cursor-pointer transition-colors select-none group text-right ${
                      agingFilter === 'menor90' ? 'bg-sky-100/80 text-sky-950 font-black' : 'hover:bg-pink-100/70'
                    }`}
                  >
                    <div className="flex items-center justify-end gap-1.5">
                      <span>Partidas &lt;90d</span>
                      <span className="text-slate-400 group-hover:text-[#8A185B]">
                        {sortField === 'partidasMenor90' ? (
                          sortDirection === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-[#8A185B]" /> : <ArrowDown className="w-3.5 h-3.5 text-[#8A185B]" />
                        ) : (
                          <ArrowUpDown className="w-2.5 h-2.5 opacity-40" />
                        )}
                      </span>
                    </div>
                  </th>

                  {/* Columna: Importe Total <90 días (miles $) */}
                  <th 
                    onClick={() => handleSort('importeTotalMenor90')}
                    className={`py-3.5 px-3.5 cursor-pointer transition-colors select-none group text-right ${
                      agingFilter === 'menor90' ? 'bg-sky-100/80 text-sky-950 font-black' : 'hover:bg-pink-100/70'
                    }`}
                  >
                    <div className="flex items-center justify-end gap-1.5">
                      <span>Importe &lt;90d ($k)</span>
                      <span className="text-slate-400 group-hover:text-[#8A185B]">
                        {sortField === 'importeTotalMenor90' ? (
                          sortDirection === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-[#8A185B]" /> : <ArrowDown className="w-3.5 h-3.5 text-[#8A185B]" />
                        ) : (
                          <ArrowUpDown className="w-2.5 h-2.5 opacity-40" />
                        )}
                      </span>
                    </div>
                  </th>
                </>
              )}

              {(agingFilter === 'all' || agingFilter === 'mayor90') && (
                <>
                  {/* Columna: No. Partidas >90 días */}
                  <th 
                    onClick={() => handleSort('partidasMayor90')}
                    className={`py-3.5 px-3.5 cursor-pointer transition-colors select-none group text-right ${
                      agingFilter === 'mayor90' ? 'bg-amber-100/80 text-amber-950 font-black' : 'hover:bg-pink-100/70'
                    }`}
                  >
                    <div className="flex items-center justify-end gap-1.5">
                      <span>Partidas &gt;90d</span>
                      <span className="text-slate-400 group-hover:text-[#8A185B]">
                        {sortField === 'partidasMayor90' ? (
                          sortDirection === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-[#8A185B]" /> : <ArrowDown className="w-3.5 h-3.5 text-[#8A185B]" />
                        ) : (
                          <ArrowUpDown className="w-2.5 h-2.5 opacity-40" />
                        )}
                      </span>
                    </div>
                  </th>

                  {/* Columna: Importe Total >90 días (miles $) */}
                  <th 
                    onClick={() => handleSort('importeTotalMayor90')}
                    className={`py-3.5 px-4 cursor-pointer transition-colors select-none group text-right ${
                      agingFilter === 'mayor90' ? 'bg-amber-100/80 text-amber-950 font-black' : 'hover:bg-pink-100/70'
                    }`}
                  >
                    <div className="flex items-center justify-end gap-1.5">
                      <span>Importe &gt;90d ($k)</span>
                      <span className="text-slate-400 group-hover:text-[#8A185B]">
                        {sortField === 'importeTotalMayor90' ? (
                          sortDirection === 'asc' ? <ArrowUp className="w-3.5 h-3.5 text-[#8A185B]" /> : <ArrowDown className="w-3.5 h-3.5 text-[#8A185B]" />
                        ) : (
                          <ArrowUpDown className="w-2.5 h-2.5 opacity-40" />
                        )}
                      </span>
                    </div>
                  </th>
                </>
              )}

              <th className="py-3.5 px-3 text-center w-16">
                Detalle
              </th>
            </tr>
          </thead>

          <tbody className="divide-y divide-pink-100 text-xs text-slate-700 font-medium">
            {sortedData.length === 0 ? (
              <tr>
                <td colSpan={colSpanCount} className="py-12 text-center text-slate-500">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <Search className="w-8 h-8 text-pink-300" />
                    <p className="font-bold text-slate-700">No se encontraron registros con los filtros actuales.</p>
                  </div>
                </td>
              </tr>
            ) : (
              sortedData.map((row, idx) => {
                const isExpanded = expandedRowId === row.id;

                return (
                  <React.Fragment key={row.id}>
                    <tr 
                      onClick={() => setExpandedRowId(isExpanded ? null : row.id)}
                      className={`hover:bg-pink-50/70 transition-colors cursor-pointer ${
                        isExpanded ? 'bg-pink-50/90 font-semibold' : idx % 2 === 0 ? 'bg-white' : 'bg-[#FDFBFC]'
                      }`}
                    >
                      {/* Index */}
                      <td className="py-3 px-3 text-center text-slate-400 text-sm font-mono font-bold">
                        {idx + 1}
                      </td>

                      {/* Por Área */}
                      {viewMode === 'area' && (
                        <td className="py-3 px-4 font-bold text-slate-900 text-sm sm:text-base">
                          <div className="flex items-center gap-2">
                            <span className="w-2.5 h-2.5 rounded-full bg-[#8A185B] shrink-0" />
                            <span className="truncate max-w-[280px]" title={row.areaResponsable}>
                              {row.areaResponsable}
                            </span>
                          </div>
                        </td>
                      )}

                      {/* Por Contralor */}
                      {viewMode === 'contralor' && (
                        <td className="py-3 px-4 font-bold text-slate-900 text-sm sm:text-base">
                          <div className="flex items-center gap-2">
                            <div className="w-7 h-7 rounded-full bg-[#7D1054] text-white flex items-center justify-center font-bold text-xs shrink-0 shadow-2xs">
                              {(row.contralor || 'C').charAt(0)}
                            </div>
                            <span className="truncate max-w-[280px]" title={row.contralor}>
                              {row.contralor}
                            </span>
                          </div>
                        </td>
                      )}

                      {/* Ambos */}
                      {viewMode === 'ambos' && (
                        <>
                          <td className="py-3 px-4 font-bold text-slate-900 text-xs sm:text-sm">
                            <div className="flex items-center gap-2">
                              <span className="w-2 h-2 rounded-full bg-[#8A185B] shrink-0" />
                              <span className="truncate max-w-[220px]" title={row.areaResponsable}>
                                {row.areaResponsable}
                              </span>
                            </div>
                          </td>
                          <td className="py-3 px-4 font-medium text-slate-800 text-xs sm:text-sm">
                            <div className="flex items-center gap-1.5">
                              <div className="w-6 h-6 rounded-full bg-[#7D1054] text-white flex items-center justify-center font-bold text-[10px] shrink-0">
                                {(row.contralor || 'C').charAt(0)}
                              </div>
                              <span className="truncate max-w-[220px]" title={row.contralor}>
                                {row.contralor}
                              </span>
                            </div>
                          </td>
                        </>
                      )}

                      {/* Columna KPI Prom */}
                      <td className="py-3 px-3 text-center">
                        <span className="inline-block px-2.5 py-1 rounded-lg font-mono font-black text-sm sm:text-base bg-pink-50 text-[#8A185B] border border-pink-200/70 shadow-2xs">
                          {(row.kpiProm || 0).toFixed(1)}
                        </span>
                      </td>

                      {/* Columna 2: NO SOCIEDADES */}
                      <td className="py-3 px-3.5 text-center">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-slate-100 text-slate-900 font-mono font-black text-sm sm:text-base border border-slate-200 shadow-2xs">
                          {row.numSociedades}
                        </span>
                      </td>

                      {/* Columnas de Antigüedad según agingFilter */}
                      {(agingFilter === 'all' || agingFilter === 'menor90') && (
                        <>
                          {/* Columna 3: No. Partidas <90 días */}
                          <td className="py-3 px-3.5 text-right font-mono font-bold text-slate-900 text-sm sm:text-base">
                            <span className="px-2.5 py-1 rounded-lg bg-sky-50 text-sky-950 border border-sky-100 font-mono font-bold">
                              {row.partidasMenor90.toLocaleString('es-MX')}
                            </span>
                          </td>

                          {/* Columna 4: Importe Total <90 días */}
                          <td className="py-3 px-3.5 text-right font-mono font-bold">
                            <FormattedAmount
                              value={row.importeTotalMenor90}
                              positiveColor="text-emerald-900 font-bold"
                              negativeColor="text-red-600 font-bold"
                              className="text-sm sm:text-base font-mono"
                            />
                          </td>
                        </>
                      )}

                      {(agingFilter === 'all' || agingFilter === 'mayor90') && (
                        <>
                          {/* Columna 5: No. Partidas >90 días */}
                          <td className="py-3 px-3.5 text-right font-mono font-bold text-slate-900 text-sm sm:text-base">
                            <span className={`px-2.5 py-1 rounded-lg font-mono font-bold ${
                              row.partidasMayor90 > 0 ? 'bg-amber-50 text-amber-950 border border-amber-100' : 'text-slate-400'
                            }`}>
                              {row.partidasMayor90.toLocaleString('es-MX')}
                            </span>
                          </td>

                          {/* Columna 6: Importe Total >90 días */}
                          <td className="py-3 px-4 text-right font-mono font-bold">
                            <FormattedAmount
                              value={row.importeTotalMayor90}
                              positiveColor="text-slate-900 font-bold"
                              negativeColor="text-red-600 font-bold"
                              className="text-sm sm:text-base font-mono"
                            />
                          </td>
                        </>
                      )}

                      {/* Detalle button */}
                      <td className="py-3 px-3 text-center">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setExpandedRowId(isExpanded ? null : row.id);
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

                    {/* Expandable Breakdown Row */}
                    {isExpanded && (
                      <tr className="bg-[#FFF5F8]">
                        <td colSpan={colSpanCount} className="p-4 border-y border-pink-200">
                          <div className="bg-white rounded-xl p-4 border border-pink-200 shadow-xs space-y-3">
                            <div className="flex items-center justify-between flex-wrap gap-2">
                              <div className="flex items-center gap-2">
                                {viewMode === 'contralor' ? (
                                  <UserCheck className="w-4 h-4 text-[#8A185B]" />
                                ) : (
                                  <Building2 className="w-4 h-4 text-[#8A185B]" />
                                )}
                                <span className="font-serif font-black text-xs uppercase text-[#8A185B]">
                                  Detalle de {row.areaResponsable || row.contralor}
                                </span>
                                <span className="text-[11px] px-2 py-0.5 rounded-full bg-pink-100 text-[#8E135F] font-bold">
                                  {row.sociedadesList.length} sociedades
                                </span>
                              </div>

                              {row.subList.length > 0 && (
                                <div className="text-xs text-slate-500 font-medium">
                                  {viewMode === 'contralor' ? 'Áreas asignadas' : 'Contralores involucrados'}:{' '}
                                  <span className="font-bold text-slate-800">{row.subList.join(', ')}</span>
                                </div>
                              )}
                            </div>

                            <div>
                              <span className="text-[11px] font-bold text-slate-500 block mb-1.5">
                                Sociedades asignadas:
                              </span>
                              <div className="flex flex-wrap gap-2">
                                {row.sociedadesList.map((soc, sIdx) => (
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

          {/* Fila de Totales Generales con Semáforo Interactivo */}
          {sortedData.length > 0 && (
            <tfoot>
              <tr className="bg-[#8A185B] text-white font-black text-sm sm:text-base border-t-2 border-white/20">
                <td className="py-4 px-3 text-center">
                  <Award className="w-5 h-5 text-white mx-auto" />
                </td>
                
                {/* Columna Principal: TOTAL GENERAL */}
                <td 
                  colSpan={viewMode === 'ambos' ? 2 : 1}
                  className="py-4 px-4 font-serif text-base sm:text-lg uppercase tracking-wide text-white font-black"
                >
                  <span>
                    TOTAL GENERAL ({sortedData.length} {viewMode === 'area' ? 'ÁREAS' : viewMode === 'contralor' ? 'CONTRALORES' : 'REGISTROS'}) • TOTAL CONSOLIDADO
                  </span>
                </td>

                {/* Columna KPI Prom Total - Semáforo Interactivo */}
                <InteractiveTotalKpiCell value={totals.globalKpiProm} />

                {/* Columna 2: NO SOCIEDADES */}
                <td className="py-4 px-3.5 text-center">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-white/10 text-white font-mono text-sm sm:text-base font-black shadow-2xs border border-white/20">
                    {totals.totalSoc}
                  </span>
                </td>

                {/* Totales de Antigüedad según agingFilter */}
                {(agingFilter === 'all' || agingFilter === 'menor90') && (
                  <>
                    {/* Total Partidas <90 días */}
                    <td className="py-4 px-3.5 text-right font-mono font-bold text-white text-sm sm:text-base">
                      {totals.totalPartidasMenor.toLocaleString('es-MX')}
                    </td>

                    {/* Total Importe <90 días */}
                    <td className="py-4 px-3.5 text-right font-mono font-bold">
                      <FormattedAmount
                        value={totals.totalSaldoMenor}
                        positiveColor="text-white font-black"
                        negativeColor="text-rose-200 font-black"
                        className="text-sm sm:text-base font-black"
                      />
                    </td>
                  </>
                )}

                {(agingFilter === 'all' || agingFilter === 'mayor90') && (
                  <>
                    {/* Total Partidas >90 días */}
                    <td className="py-4 px-3.5 text-right font-mono font-bold text-white text-sm sm:text-base">
                      {totals.totalPartidasMayor.toLocaleString('es-MX')}
                    </td>

                    {/* Total Importe >90 días */}
                    <td className="py-4 px-4 text-right font-mono font-bold">
                      <FormattedAmount
                        value={totals.totalSaldoMayor}
                        positiveColor="text-white font-black"
                        negativeColor="text-rose-200 font-black"
                        className="text-sm sm:text-base font-black"
                      />
                    </td>
                  </>
                )}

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
          Mostrando {sortedData.length} de {summaries.length} {viewMode === 'area' ? 'áreas' : viewMode === 'contralor' ? 'contralores' : 'registros'}
        </div>
      </div>

    </div>
  );
};
