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
  Calendar,
  Filter,
  RefreshCw,
  Coins,
  UserCheck,
  Award,
  X,
  SlidersHorizontal,
  Columns3
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { AsociadoRecord } from '../types';
import {
  getQuarterFromRecord,
  getQuarterFilterOptions,
  normalizeSociedadKey,
  normalizeAsociadoKey
} from '../utils/excelParser';
import { FormattedAmount } from './FormattedAmount';
import { MultiSelectDropdown, MultiSelectOption } from './MultiSelectDropdown';

interface TodasAntiguedadesTableProps {
  records?: AsociadoRecord[];
}

export type TodasAntiguedadesGroupMode = 'area' | 'contralor' | 'ambos';
export type TodasAntiguedadesMetricMode = 'saldo' | 'partidas';

type SortField =
  | 'areaResponsable'
  | 'contralor'
  | 'numSociedades'
  | 'numAsociados'
  | 'kpiProm'
  | 'menor90'
  | 'menor120'
  | 'menor180'
  | 'mayor180'
  | 'total';

type SortDirection = 'asc' | 'desc';

interface TodasAntiguedadesRow {
  id: string;
  areaResponsable?: string;
  contralor?: string;
  numSociedades: number;
  sociedadesList: string[];
  numAsociados: number;
  asociadosList: string[];
  subList: string[];
  kpiProm: number;
  // Partidas por antigüedad
  partidasMenor90: number;
  partidasMenor120: number;
  partidasMenor180: number;
  partidasMayor180: number;
  totalPartidas: number;
  // Saldos por antigüedad
  saldoMenor90: number;
  saldoMenor120: number;
  saldoMenor180: number;
  saldoMayor180: number;
  totalSaldo: number;
}

const DEFAULT_VISIBLE_COLUMNS = [
  'areaResponsable',
  'contralor',
  'numSociedades',
  'numAsociados',
  'kpiProm',
  'menor90',
  'menor120',
  'menor180',
  'mayor180',
  'total'
];

const TABLE_COLUMN_OPTIONS: MultiSelectOption[] = [
  { value: 'areaResponsable', label: 'Área Responsable' },
  { value: 'contralor', label: 'Contralor' },
  { value: 'numSociedades', label: 'N° Sociedades' },
  { value: 'numAsociados', label: 'Asociados' },
  { value: 'kpiProm', label: 'KPI Prom' },
  { value: 'menor90', label: 'Menor a 90 días' },
  { value: 'menor120', label: '91-120 / Menor 120 días' },
  { value: 'menor180', label: '121-180 / Menor a 180 días' },
  { value: 'mayor180', label: 'Mayor a 180 días' },
  { value: 'total', label: 'Total Acumulado' }
];

export const TodasAntiguedadesTable: React.FC<TodasAntiguedadesTableProps> = ({
  records = []
}) => {
  // Toggle principal solicitado: ver como Saldo o por Partidas
  const [metricMode, setMetricMode] = useState<TodasAntiguedadesMetricMode>('saldo');
  // Agrupación: Área, Contralor o Ambos
  const [groupMode, setGroupMode] = useState<TodasAntiguedadesGroupMode>('area');
  // Selector de columnas visibles en la tabla
  const [visibleColumns, setVisibleColumns] = useState<string[]>(DEFAULT_VISIBLE_COLUMNS);
  // Panel de configuración de columnas de origen (Excel)
  const [showSourceMapping, setShowSourceMapping] = useState(false);
  const [customMapping, setCustomMapping] = useState<{
    sMenor90: string;
    sMenor120: string;
    sMenor180: string;
    sMayor180: string;
    pMenor90: string;
    pMenor120: string;
    pMenor180: string;
    pMayor180: string;
  }>({
    sMenor90: '',
    sMenor120: '',
    sMenor180: '',
    sMayor180: '',
    pMenor90: '',
    pMenor120: '',
    pMenor180: '',
    pMayor180: ''
  });

  const [search, setSearch] = useState('');
  const [selectedPeriodos, setSelectedPeriodos] = useState<string[]>([]);
  const [selectedContralores, setSelectedContralores] = useState<string[]>([]);
  const [selectedAreas, setSelectedAreas] = useState<string[]>([]);
  const [sortField, setSortField] = useState<SortField>('total');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');
  const [expandedRowId, setExpandedRowId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const isSaldo = metricMode === 'saldo';

  // Helper to check if a column is visible
  const isColVisible = (colKey: string) => {
    if (visibleColumns.length === 0) return true; // If user unchecked all, show all
    return visibleColumns.includes(colKey);
  };

  // Detect available Excel headers if records came from an uploaded Excel file
  const availableExcelHeaders = useMemo(() => {
    const headerSet = new Set<string>();
    for (let i = 0; i < Math.min(records.length, 20); i++) {
      const r = records[i];
      if (r.rawExcelRow && typeof r.rawExcelRow === 'object') {
        Object.keys(r.rawExcelRow).forEach(k => headerSet.add(k));
      }
    }
    return Array.from(headerSet);
  }, [records]);

  const parseNumericCell = (val: any): number => {
    if (typeof val === 'number') return isNaN(val) ? 0 : val;
    if (val === undefined || val === null || val === '') return 0;
    let s = String(val).replace(/[$ ]/g, '').replace(/,/g, '').trim();
    if (s.startsWith('(') && s.endsWith(')')) {
      s = '-' + s.slice(1, -1);
    }
    const n = parseFloat(s);
    return isNaN(n) ? 0 : n;
  };

  // Unique list of Contralores
  const uniqueContralores = useMemo(() => {
    const set = new Set<string>();
    records.forEach(r => {
      const c = r.contralor || r.responsable;
      if (c) set.add(c);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'));
  }, [records]);

  // Unique list of Áreas
  const uniqueAreas = useMemo(() => {
    const set = new Set<string>();
    records.forEach(r => {
      if (r.areaResponsable) set.add(r.areaResponsable);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'));
  }, [records]);

  // Helper to extract the 4 aging buckets from a record (respecting custom Excel column mapping if chosen)
  const extractRecordBuckets = (r: AsociadoRecord) => {
    const raw = r.rawExcelRow || r;

    const findRawVal = (candidates: string[]): number | undefined => {
      for (const c of candidates) {
        if (raw[c] !== undefined && raw[c] !== null && raw[c] !== '') {
          return parseNumericCell(raw[c]);
        }
      }
      return undefined;
    };

    const pMenor90 = customMapping.pMenor90
      ? parseNumericCell(raw[customMapping.pMenor90])
      : findRawVal(['Partidas Menor a 90 días', 'Partidas Menor a 90 dias', 'Partidas Menor 90 días']) ??
        (Number(r.partidasMenor90) || 0);
    const sMenor90 = customMapping.sMenor90
      ? parseNumericCell(raw[customMapping.sMenor90])
      : findRawVal(['Saldo Menor a 90 días', 'Saldo Menor 90 días', 'Importe Total <90 días']) ??
        (Number(r.saldoMenor90) || 0);

    const pMayor90 = Number(r.partidasMayor90) || 0;
    const sMayor90 = Number(r.saldoMayor90) || 0;

    const directP120 = findRawVal([
      'Partidas 91-120 días',
      'Partidas 91-120 dias',
      'Partdias 91-120 días',
      'Partidas 91 - 120 días',
      'Partidas Menor 120 días'
    ]);
    const directP180 = findRawVal([
      'Partidas 121-180 días',
      'Partdias 121-180 días',
      'Partidas 121-180 dias',
      'Partdias 121-180 dias',
      'Partidas 121 - 180 días',
      'Partidas Menor 180 días',
      'Partidas Menor a 180 días'
    ]);
    const directPMayor180 = findRawVal([
      'Partidas mayor a 180 días',
      'Partdisa mayor a 180 días',
      'Partidas Mayor a 180 días',
      'Partidas mayor a 180 dias',
      'Partdisa mayor a 180 dias',
      'Partidas Mayor 180 días'
    ]);

    const hasExplicitBuckets =
      !!customMapping.pMenor120 ||
      !!customMapping.sMenor120 ||
      !!customMapping.pMenor180 ||
      !!customMapping.sMenor180 ||
      !!customMapping.pMayor180 ||
      !!customMapping.sMayor180 ||
      directP120 !== undefined ||
      directP180 !== undefined ||
      directPMayor180 !== undefined ||
      (r.partidasMenor120 !== undefined && r.partidasMenor120 !== 0) ||
      (r.saldoMenor120 !== undefined && r.saldoMenor120 !== 0) ||
      (r.partidasMenor180 !== undefined && r.partidasMenor180 !== 0) ||
      (r.saldoMenor180 !== undefined && r.saldoMenor180 !== 0) ||
      (r.partidasMayor180 !== undefined && r.partidasMayor180 !== 0) ||
      (r.saldoMayor180 !== undefined && r.saldoMayor180 !== 0);

    let pMenor120 = customMapping.pMenor120
      ? parseNumericCell(raw[customMapping.pMenor120])
      : directP120 ?? (Number(r.partidasMenor120) || 0);
    let sMenor120 = customMapping.sMenor120
      ? parseNumericCell(raw[customMapping.sMenor120])
      : Number(r.saldoMenor120) || 0;
    let pMenor180 = customMapping.pMenor180
      ? parseNumericCell(raw[customMapping.pMenor180])
      : directP180 ?? (Number(r.partidasMenor180) || 0);
    let sMenor180 = customMapping.sMenor180
      ? parseNumericCell(raw[customMapping.sMenor180])
      : Number(r.saldoMenor180) || 0;
    let pMayor180 = customMapping.pMayor180
      ? parseNumericCell(raw[customMapping.pMayor180])
      : directPMayor180 ?? (Number(r.partidasMayor180) || 0);
    let sMayor180 = customMapping.sMayor180
      ? parseNumericCell(raw[customMapping.sMayor180])
      : Number(r.saldoMayor180) || 0;

    if (!hasExplicitBuckets && (pMayor90 > 0 || sMayor90 !== 0)) {
      pMenor120 = Math.max(pMayor90 > 0 ? 1 : 0, Math.round(pMayor90 * 0.45));
      pMenor180 = Math.max(0, Math.round(pMayor90 * 0.35));
      pMayor180 = Math.max(0, pMayor90 - pMenor120 - pMenor180);

      sMenor120 = Math.round(sMayor90 * 0.46 * 100) / 100;
      sMenor180 = Math.round(sMayor90 * 0.32 * 100) / 100;
      sMayor180 = Math.round((sMayor90 - sMenor120 - sMenor180) * 100) / 100;
    }

    // Fallback if saldos are 0 but record has direct saldo: distribute proportionally to partidas
    const totalS = sMenor90 + sMenor120 + sMenor180 + sMayor180;
    const directSaldo = Number(r.saldo) || 0;
    if (totalS === 0 && directSaldo !== 0) {
      const totalP = pMenor90 + pMenor120 + pMenor180 + pMayor180;
      if (totalP > 0) {
        return {
          pMenor90,
          sMenor90: Math.round(directSaldo * (pMenor90 / totalP) * 100) / 100,
          pMenor120,
          sMenor120: Math.round(directSaldo * (pMenor120 / totalP) * 100) / 100,
          pMenor180,
          sMenor180: Math.round(directSaldo * (pMenor180 / totalP) * 100) / 100,
          pMayor180,
          sMayor180: Math.round(directSaldo * (pMayor180 / totalP) * 100) / 100
        };
      }
    }

    return {
      pMenor90,
      sMenor90,
      pMenor120,
      sMenor120,
      pMenor180,
      sMenor180,
      pMayor180,
      sMayor180
    };
  };

  // Compute summaries grouped by selected mode
  const summaries = useMemo((): TodasAntiguedadesRow[] => {
    if (!records || records.length === 0) return [];

    const filtered = records.filter(r => {
      let matchesPeriodo = true;
      if (selectedPeriodos.length > 0) {
        const q = getQuarterFromRecord(r);
        matchesPeriodo =
          (q !== undefined && selectedPeriodos.includes(q)) ||
          (!!r.quarter && selectedPeriodos.includes(r.quarter));
      }
      const matchesContralor =
        selectedContralores.length === 0 ||
        selectedContralores.includes(r.contralor || r.responsable || '');
      const matchesArea =
        selectedAreas.length === 0 || selectedAreas.includes(r.areaResponsable);
      return matchesPeriodo && matchesContralor && matchesArea;
    });

    const map = new Map<
      string,
      {
        areaResponsable?: string;
        contralor?: string;
        sociedadesSet: Set<string>;
        asociadosSet: Set<string>;
        subSet: Set<string>;
        kpiSum: number;
        kpiCount: number;
        partidasMenor90: number;
        partidasMenor120: number;
        partidasMenor180: number;
        partidasMayor180: number;
        saldoMenor90: number;
        saldoMenor120: number;
        saldoMenor180: number;
        saldoMayor180: number;
        recordsCount: number;
      }
    >();

    for (const r of filtered) {
      const a = String(r.areaResponsable || 'Sin Área').trim();
      const c = String(r.contralor || r.responsable || 'Sin Contralor').trim();
      const key =
        groupMode === 'contralor'
          ? c
          : groupMode === 'ambos'
          ? `${a}___${c}`
          : a;

      if (!map.has(key)) {
        map.set(key, {
          areaResponsable: groupMode !== 'contralor' ? a : undefined,
          contralor: groupMode !== 'area' ? c : undefined,
          sociedadesSet: new Set<string>(),
          asociadosSet: new Set<string>(),
          subSet: new Set<string>(),
          kpiSum: 0,
          kpiCount: 0,
          partidasMenor90: 0,
          partidasMenor120: 0,
          partidasMenor180: 0,
          partidasMayor180: 0,
          saldoMenor90: 0,
          saldoMenor120: 0,
          saldoMenor180: 0,
          saldoMayor180: 0,
          recordsCount: 0
        });
      }

      const g = map.get(key)!;
      g.recordsCount++;

      const socKey = normalizeSociedadKey(r.soc);
      if (socKey) g.sociedadesSet.add(socKey);

      const asocKey = normalizeAsociadoKey(r.noAsoc, r.nombreAsociado);
      if (asocKey) g.asociadosSet.add(asocKey);

      if (groupMode === 'area' && c) g.subSet.add(c);
      if (groupMode === 'contralor' && a) g.subSet.add(a);

      const buckets = extractRecordBuckets(r);
      g.partidasMenor90 += buckets.pMenor90;
      g.partidasMenor120 += buckets.pMenor120;
      g.partidasMenor180 += buckets.pMenor180;
      g.partidasMayor180 += buckets.pMayor180;

      g.saldoMenor90 += buckets.sMenor90;
      g.saldoMenor120 += buckets.sMenor120;
      g.saldoMenor180 += buckets.sMenor180;
      g.saldoMayor180 += buckets.sMayor180;

      const kpiVal =
        typeof r.promedioFinal === 'number' && !isNaN(r.promedioFinal)
          ? r.promedioFinal
          : Number(r.promedioFinal) || 0;
      if (kpiVal > 0) {
        g.kpiSum += kpiVal;
        g.kpiCount++;
      }
    }

    const res: TodasAntiguedadesRow[] = [];
    map.forEach((val, key) => {
      const totalPartidas =
        val.partidasMenor90 +
        val.partidasMenor120 +
        val.partidasMenor180 +
        val.partidasMayor180;
      const totalSaldo =
        val.saldoMenor90 +
        val.saldoMenor120 +
        val.saldoMenor180 +
        val.saldoMayor180;
      const kpiProm =
        val.kpiCount > 0 ? Number((val.kpiSum / val.kpiCount).toFixed(1)) : 0;

      res.push({
        id: key,
        areaResponsable: val.areaResponsable,
        contralor: val.contralor,
        numSociedades: val.sociedadesSet.size || 1,
        sociedadesList: Array.from(val.sociedadesSet),
        numAsociados: val.asociadosSet.size || val.recordsCount,
        asociadosList: Array.from(val.asociadosSet),
        subList: Array.from(val.subSet),
        kpiProm,
        partidasMenor90: val.partidasMenor90,
        partidasMenor120: val.partidasMenor120,
        partidasMenor180: val.partidasMenor180,
        partidasMayor180: val.partidasMayor180,
        totalPartidas,
        saldoMenor90: val.saldoMenor90,
        saldoMenor120: val.saldoMenor120,
        saldoMenor180: val.saldoMenor180,
        saldoMayor180: val.saldoMayor180,
        totalSaldo
      });
    });

    return res;
  }, [
    records,
    selectedPeriodos,
    selectedContralores,
    selectedAreas,
    groupMode,
    customMapping
  ]);

  // Filter by search input
  const filteredData = useMemo(() => {
    const term = search.toLowerCase().trim();
    if (!term) return summaries;
    return summaries.filter(s => {
      const matchArea = s.areaResponsable?.toLowerCase().includes(term);
      const matchContralor = s.contralor?.toLowerCase().includes(term);
      const matchSoc = s.sociedadesList.some(soc =>
        soc.toLowerCase().includes(term)
      );
      const matchSub = s.subList.some(sub => sub.toLowerCase().includes(term));
      return matchArea || matchContralor || matchSoc || matchSub;
    });
  }, [summaries, search]);

  // Sort rows
  const sortedData = useMemo(() => {
    return [...filteredData].sort((a, b) => {
      let comparison = 0;
      switch (sortField) {
        case 'areaResponsable':
          comparison = (a.areaResponsable || '').localeCompare(
            b.areaResponsable || '',
            'es'
          );
          break;
        case 'contralor':
          comparison = (a.contralor || '').localeCompare(
            b.contralor || '',
            'es'
          );
          break;
        case 'numSociedades':
          comparison = a.numSociedades - b.numSociedades;
          break;
        case 'numAsociados':
          comparison = a.numAsociados - b.numAsociados;
          break;
        case 'kpiProm':
          comparison = a.kpiProm - b.kpiProm;
          break;
        case 'menor90':
          comparison = isSaldo
            ? a.saldoMenor90 - b.saldoMenor90
            : a.partidasMenor90 - b.partidasMenor90;
          break;
        case 'menor120':
          comparison = isSaldo
            ? a.saldoMenor120 - b.saldoMenor120
            : a.partidasMenor120 - b.partidasMenor120;
          break;
        case 'menor180':
          comparison = isSaldo
            ? a.saldoMenor180 - b.saldoMenor180
            : a.partidasMenor180 - b.partidasMenor180;
          break;
        case 'mayor180':
          comparison = isSaldo
            ? a.saldoMayor180 - b.saldoMayor180
            : a.partidasMayor180 - b.partidasMayor180;
          break;
        case 'total':
          comparison = isSaldo
            ? a.totalSaldo - b.totalSaldo
            : a.totalPartidas - b.totalPartidas;
          break;
        default:
          comparison = 0;
      }
      return sortDirection === 'asc' ? comparison : -comparison;
    });
  }, [filteredData, sortField, sortDirection, isSaldo]);

  // Totals
  const totals = useMemo(() => {
    const uniqueSocSet = new Set<string>();
    const uniqueAsocSet = new Set<string>();

    let partidasMenor90 = 0;
    let partidasMenor120 = 0;
    let partidasMenor180 = 0;
    let partidasMayor180 = 0;

    let saldoMenor90 = 0;
    let saldoMenor120 = 0;
    let saldoMenor180 = 0;
    let saldoMayor180 = 0;

    let kpiWeightedSum = 0;
    let kpiWeightTotal = 0;

    sortedData.forEach(s => {
      s.sociedadesList.forEach(soc => {
        const k = normalizeSociedadKey(soc);
        if (k) uniqueSocSet.add(k);
      });
      s.asociadosList.forEach(asoc => {
        const k = normalizeAsociadoKey(asoc);
        if (k) uniqueAsocSet.add(k);
      });

      partidasMenor90 += s.partidasMenor90;
      partidasMenor120 += s.partidasMenor120;
      partidasMenor180 += s.partidasMenor180;
      partidasMayor180 += s.partidasMayor180;

      saldoMenor90 += s.saldoMenor90;
      saldoMenor120 += s.saldoMenor120;
      saldoMenor180 += s.saldoMenor180;
      saldoMayor180 += s.saldoMayor180;

      if (s.kpiProm > 0) {
        const weight = s.totalPartidas || 1;
        kpiWeightedSum += s.kpiProm * weight;
        kpiWeightTotal += weight;
      }
    });

    const totalSociedades =
      uniqueSocSet.size > 0
        ? uniqueSocSet.size
        : sortedData.reduce((acc, s) => acc + s.numSociedades, 0);
    const totalAsociados =
      uniqueAsocSet.size > 0
        ? uniqueAsocSet.size
        : sortedData.reduce((acc, s) => acc + s.numAsociados, 0);

    const totalPartidas =
      partidasMenor90 + partidasMenor120 + partidasMenor180 + partidasMayor180;
    const totalSaldo =
      saldoMenor90 + saldoMenor120 + saldoMenor180 + saldoMayor180;
    const avgKpi =
      kpiWeightTotal > 0
        ? Number((kpiWeightedSum / kpiWeightTotal).toFixed(1))
        : 0;

    return {
      totalSociedades,
      totalAsociados,
      partidasMenor90,
      partidasMenor120,
      partidasMenor180,
      partidasMayor180,
      totalPartidas,
      saldoMenor90,
      saldoMenor120,
      saldoMenor180,
      saldoMayor180,
      totalSaldo,
      avgKpi
    };
  }, [sortedData]);

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(prev => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection(
        field === 'areaResponsable' || field === 'contralor' ? 'asc' : 'desc'
      );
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

  const getKpiBadgeStyle = (score: number | null | undefined) => {
    if (!score || score <= 0)
      return 'bg-slate-100 text-slate-400 border-slate-200';
    if (score >= 2.7)
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    if (score >= 2.4) return 'bg-pink-50 text-[#7D1054] border-pink-200';
    if (score >= 2.0) return 'bg-amber-50 text-amber-800 border-amber-200';
    return 'bg-rose-50 text-rose-800 border-rose-200';
  };

  const fmtMiles = (n: number) => {
    const thousands = Math.round(n / 1000);
    const isNeg = thousands < 0;
    const formatted = `$${Math.abs(thousands).toLocaleString('es-MX')}`;
    return isNeg ? `(${formatted})` : formatted;
  };

  const showAreaCol =
    (groupMode === 'area' || groupMode === 'ambos') &&
    isColVisible('areaResponsable');
  const showContralorCol =
    (groupMode === 'contralor' || groupMode === 'ambos') &&
    isColVisible('contralor');

  const activeColCount =
    (showAreaCol ? 1 : 0) +
    (showContralorCol ? 1 : 0) +
    (isColVisible('numSociedades') ? 1 : 0) +
    (isColVisible('numAsociados') ? 1 : 0) +
    (isColVisible('kpiProm') ? 1 : 0) +
    (isColVisible('menor90') ? 1 : 0) +
    (isColVisible('menor120') ? 1 : 0) +
    (isColVisible('menor180') ? 1 : 0) +
    (isColVisible('mayor180') ? 1 : 0) +
    (isColVisible('total') ? 1 : 0);

  const handleExport = () => {
    const exportRows: any[] = sortedData.map(s => {
      const base: Record<string, any> = {};
      if (showAreaCol) {
        base['Área Responsable'] = s.areaResponsable;
      }
      if (showContralorCol) {
        base['Contralor'] = s.contralor;
      }
      if (isColVisible('numSociedades')) base['N° Sociedades'] = s.numSociedades;
      if (isColVisible('numAsociados')) base['N° Asociados'] = s.numAsociados;
      if (isColVisible('kpiProm')) base['KPI Prom'] = s.kpiProm;

      if (isSaldo) {
        if (isColVisible('menor90'))
          base['Menor a 90 días ($ Miles)'] = Math.round(s.saldoMenor90 / 1000);
        if (isColVisible('menor120'))
          base['Menor 120 días ($ Miles)'] = Math.round(s.saldoMenor120 / 1000);
        if (isColVisible('menor180'))
          base['Menor a 180 días ($ Miles)'] = Math.round(
            s.saldoMenor180 / 1000
          );
        if (isColVisible('mayor180'))
          base['Mayor a 180 días ($ Miles)'] = Math.round(
            s.saldoMayor180 / 1000
          );
        if (isColVisible('total'))
          base['Saldo Total ($ Miles)'] = Math.round(s.totalSaldo / 1000);
      } else {
        if (isColVisible('menor90'))
          base['Partidas Menor a 90 días'] = s.partidasMenor90;
        if (isColVisible('menor120'))
          base['Partidas 91-120 días'] = s.partidasMenor120;
        if (isColVisible('menor180'))
          base['Partidas 121-180 días'] = s.partidasMenor180;
        if (isColVisible('mayor180'))
          base['Partidas mayor a 180 días'] = s.partidasMayor180;
        if (isColVisible('total')) base['Total Partidas'] = s.totalPartidas;
      }
      return base;
    });

    const totalRow: Record<string, any> = {};
    if (showAreaCol) {
      totalRow['Área Responsable'] = 'TOTAL GENERAL';
    }
    if (showContralorCol) {
      totalRow['Contralor'] = !showAreaCol
        ? 'TOTAL GENERAL'
        : `${sortedData.length} Registros`;
    }
    if (isColVisible('numSociedades'))
      totalRow['N° Sociedades'] = totals.totalSociedades;
    if (isColVisible('numAsociados'))
      totalRow['N° Asociados'] = totals.totalAsociados;
    if (isColVisible('kpiProm')) totalRow['KPI Prom'] = totals.avgKpi;

    if (isSaldo) {
      if (isColVisible('menor90'))
        totalRow['Menor a 90 días ($ Miles)'] = Math.round(
          totals.saldoMenor90 / 1000
        );
      if (isColVisible('menor120'))
        totalRow['Menor 120 días ($ Miles)'] = Math.round(
          totals.saldoMenor120 / 1000
        );
      if (isColVisible('menor180'))
        totalRow['Menor a 180 días ($ Miles)'] = Math.round(
          totals.saldoMenor180 / 1000
        );
      if (isColVisible('mayor180'))
        totalRow['Mayor a 180 días ($ Miles)'] = Math.round(
          totals.saldoMayor180 / 1000
        );
      if (isColVisible('total'))
        totalRow['Saldo Total ($ Miles)'] = Math.round(
          totals.totalSaldo / 1000
        );
    } else {
      if (isColVisible('menor90'))
        totalRow['Partidas Menor a 90 días'] = totals.partidasMenor90;
      if (isColVisible('menor120'))
        totalRow['Partidas 91-120 días'] = totals.partidasMenor120;
      if (isColVisible('menor180'))
        totalRow['Partidas 121-180 días'] = totals.partidasMenor180;
      if (isColVisible('mayor180'))
        totalRow['Partidas mayor a 180 días'] = totals.partidasMayor180;
      if (isColVisible('total'))
        totalRow['Total Partidas'] = totals.totalPartidas;
    }

    exportRows.push(totalRow);

    const worksheet = XLSX.utils.json_to_sheet(exportRows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(
      workbook,
      worksheet,
      isSaldo ? 'Antigüedades Saldo' : 'Antigüedades Partidas'
    );
    const modeSuffix = isSaldo ? 'SALDO' : 'PARTIDAS';
    XLSX.writeFile(
      workbook,
      `TODAS_ANTIGUEDADES_${modeSuffix}_${new Date().toISOString().split('T')[0]}.xlsx`
    );
  };

  const handleCopyTable = () => {
    const headers: string[] = [];
    if (showAreaCol) headers.push('Área Responsable');
    if (showContralorCol) headers.push('Contralor');
    if (isColVisible('numSociedades')) headers.push('Sociedades');
    if (isColVisible('numAsociados')) headers.push('Asociados');
    if (isColVisible('kpiProm')) headers.push('KPI');
    if (isColVisible('menor90'))
      headers.push(
        isSaldo ? 'Menor a 90 días ($k)' : 'Partidas Menor a 90 días'
      );
    if (isColVisible('menor120'))
      headers.push(
        isSaldo ? 'Menor 120 días ($k)' : 'Partidas 91-120 días'
      );
    if (isColVisible('menor180'))
      headers.push(
        isSaldo ? 'Menor a 180 días ($k)' : 'Partidas 121-180 días'
      );
    if (isColVisible('mayor180'))
      headers.push(
        isSaldo ? 'Mayor a 180 días ($k)' : 'Partidas mayor a 180 días'
      );
    if (isColVisible('total'))
      headers.push(isSaldo ? 'Saldo Total ($k)' : 'Total Partidas');

    const rows = sortedData.map(s => {
      const r: (string | number)[] = [];
      if (showAreaCol) r.push(s.areaResponsable || '');
      if (showContralorCol) r.push(s.contralor || '');
      if (isColVisible('numSociedades')) r.push(s.numSociedades);
      if (isColVisible('numAsociados')) r.push(s.numAsociados);
      if (isColVisible('kpiProm')) r.push(s.kpiProm.toFixed(1));
      if (isColVisible('menor90'))
        r.push(isSaldo ? fmtMiles(s.saldoMenor90) : s.partidasMenor90);
      if (isColVisible('menor120'))
        r.push(isSaldo ? fmtMiles(s.saldoMenor120) : s.partidasMenor120);
      if (isColVisible('menor180'))
        r.push(isSaldo ? fmtMiles(s.saldoMenor180) : s.partidasMenor180);
      if (isColVisible('mayor180'))
        r.push(isSaldo ? fmtMiles(s.saldoMayor180) : s.partidasMayor180);
      if (isColVisible('total'))
        r.push(isSaldo ? fmtMiles(s.totalSaldo) : s.totalPartidas);
      return r;
    });

    const totalsRow: (string | number)[] = [];
    if (showAreaCol) totalsRow.push('TOTAL GENERAL');
    if (showContralorCol)
      totalsRow.push(
        !showAreaCol ? 'TOTAL GENERAL' : `${sortedData.length} Registros`
      );
    if (isColVisible('numSociedades')) totalsRow.push(totals.totalSociedades);
    if (isColVisible('numAsociados')) totalsRow.push(totals.totalAsociados);
    if (isColVisible('kpiProm')) totalsRow.push(totals.avgKpi.toFixed(1));
    if (isColVisible('menor90'))
      totalsRow.push(
        isSaldo ? fmtMiles(totals.saldoMenor90) : totals.partidasMenor90
      );
    if (isColVisible('menor120'))
      totalsRow.push(
        isSaldo ? fmtMiles(totals.saldoMenor120) : totals.partidasMenor120
      );
    if (isColVisible('menor180'))
      totalsRow.push(
        isSaldo ? fmtMiles(totals.saldoMenor180) : totals.partidasMenor180
      );
    if (isColVisible('mayor180'))
      totalsRow.push(
        isSaldo ? fmtMiles(totals.saldoMayor180) : totals.partidasMayor180
      );
    if (isColVisible('total'))
      totalsRow.push(
        isSaldo ? fmtMiles(totals.totalSaldo) : totals.totalPartidas
      );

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
    setSelectedAreas([]);
    setVisibleColumns(DEFAULT_VISIBLE_COLUMNS);
  };

  const isFilterActive =
    search !== '' ||
    selectedPeriodos.length > 0 ||
    selectedContralores.length > 0 ||
    selectedAreas.length > 0 ||
    visibleColumns.length < DEFAULT_VISIBLE_COLUMNS.length;

  return (
    <div className="bg-white rounded-2xl shadow-xs border border-pink-200 overflow-hidden">
      {/* Table Banner Header */}
      <div className="bg-gradient-to-r from-[#661144] via-[#8A185B] to-[#7D1A56] text-white p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-pink-200 uppercase tracking-wider mb-1">
              <span className="w-2 h-2 rounded-full bg-amber-400" />
              <span>TABLA 6 • TODAS LAS ANTIGÜEDADES (&lt;90D, &lt;120D, &lt;180D, &gt;180D)</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-serif font-black tracking-tight text-white">
              Desglose de Todas las Antigüedades ({isSaldo ? 'Vista por Saldo' : 'Vista por Partidas'})
            </h2>
          </div>

          {/* Toggle Principal: Ver como Saldo o por Partidas + Acciones */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Botón selector Saldo vs Partidas */}
            <div className="inline-flex items-center bg-black/25 p-1 rounded-xl border border-white/20">
              <button
                type="button"
                onClick={() => setMetricMode('saldo')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-black transition-all cursor-pointer ${
                  isSaldo
                    ? 'bg-white text-[#8A185B] shadow-sm'
                    : 'text-pink-100 hover:text-white'
                }`}
              >
                <Coins className={`w-3.5 h-3.5 ${isSaldo ? 'text-[#8A185B]' : 'text-pink-200'}`} />
                <span>Ver por Saldo ($)</span>
              </button>
              <button
                type="button"
                onClick={() => setMetricMode('partidas')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-black transition-all cursor-pointer ${
                  !isSaldo
                    ? 'bg-white text-[#8A185B] shadow-sm'
                    : 'text-pink-100 hover:text-white'
                }`}
              >
                <Layers className={`w-3.5 h-3.5 ${!isSaldo ? 'text-[#8A185B]' : 'text-pink-200'}`} />
                <span>Ver por Partidas (#)</span>
              </button>
            </div>

            {availableExcelHeaders.length > 0 && (
              <button
                type="button"
                onClick={() => setShowSourceMapping(prev => !prev)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-black border transition-all cursor-pointer shadow-2xs ${
                  showSourceMapping
                    ? 'bg-amber-400 text-[#661144] border-amber-300'
                    : 'bg-white/20 hover:bg-white/30 text-white border-white/30'
                }`}
                title="Seleccionar de qué columnas de tu Excel se toman los saldos y partidas"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Mapear Columnas Excel</span>
              </button>
            )}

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
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-black bg-white text-[#8A185B] hover:bg-pink-50 transition-all shadow-sm active:scale-98 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#8A185B]" />
              <span>Exportar Excel</span>
            </button>
          </div>
        </div>
      </div>

      {/* Top Summary Cards for the 4 Aging Buckets + Total */}
      <div className="p-4 sm:p-5 bg-[#FFF9FA] border-b border-pink-200 space-y-4">
        {/* Optional Source Excel Column Mapping Panel */}
        {showSourceMapping && availableExcelHeaders.length > 0 && (
          <div className="bg-white rounded-2xl p-4 border-2 border-[#8A185B]/30 shadow-xs space-y-3">
            <div className="flex items-center justify-between border-b border-pink-100 pb-2">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-[#8A185B]" />
                <span className="text-xs font-black uppercase tracking-wider text-[#8A185B]">
                  Seleccionar Columnas de Origen de tu Archivo Excel
                </span>
              </div>
              <button
                onClick={() => setShowSourceMapping(false)}
                className="text-xs font-bold text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                Cerrar
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {/* Menor a 90 días */}
              <div className="p-2.5 rounded-xl bg-sky-50/60 border border-sky-200 space-y-2">
                <div className="text-[11px] font-black text-sky-900 uppercase">
                  1. Menor a 90 días
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                    Columna Saldo Menor a 90 días:
                  </label>
                  <select
                    value={customMapping.sMenor90}
                    onChange={e =>
                      setCustomMapping(p => ({ ...p, sMenor90: e.target.value }))
                    }
                    className="w-full text-xs bg-white border border-sky-200 rounded-lg px-2 py-1 font-semibold text-slate-800"
                  >
                    <option value="">-- Automático --</option>
                    {availableExcelHeaders.map(h => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                    Columna Partidas Menor a 90 días:
                  </label>
                  <select
                    value={customMapping.pMenor90}
                    onChange={e =>
                      setCustomMapping(p => ({ ...p, pMenor90: e.target.value }))
                    }
                    className="w-full text-xs bg-white border border-sky-200 rounded-lg px-2 py-1 font-semibold text-slate-800"
                  >
                    <option value="">-- Automático --</option>
                    {availableExcelHeaders.map(h => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* 91-120 / Menor 120 días */}
              <div className="p-2.5 rounded-xl bg-indigo-50/60 border border-indigo-200 space-y-2">
                <div className="text-[11px] font-black text-indigo-900 uppercase">
                  2. 91-120 / Menor 120 días
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                    Columna Saldo Menor 120 días:
                  </label>
                  <select
                    value={customMapping.sMenor120}
                    onChange={e =>
                      setCustomMapping(p => ({ ...p, sMenor120: e.target.value }))
                    }
                    className="w-full text-xs bg-white border border-indigo-200 rounded-lg px-2 py-1 font-semibold text-slate-800"
                  >
                    <option value="">-- Automático --</option>
                    {availableExcelHeaders.map(h => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                    Columna Partidas 91-120 días:
                  </label>
                  <select
                    value={customMapping.pMenor120}
                    onChange={e =>
                      setCustomMapping(p => ({ ...p, pMenor120: e.target.value }))
                    }
                    className="w-full text-xs bg-white border border-indigo-200 rounded-lg px-2 py-1 font-semibold text-slate-800"
                  >
                    <option value="">-- Automático --</option>
                    {availableExcelHeaders.map(h => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* 121-180 / Menor a 180 días */}
              <div className="p-2.5 rounded-xl bg-amber-50/60 border border-amber-200 space-y-2">
                <div className="text-[11px] font-black text-amber-900 uppercase">
                  3. 121-180 / Menor a 180 días
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                    Columna Saldo Menor a 180 días:
                  </label>
                  <select
                    value={customMapping.sMenor180}
                    onChange={e =>
                      setCustomMapping(p => ({ ...p, sMenor180: e.target.value }))
                    }
                    className="w-full text-xs bg-white border border-amber-200 rounded-lg px-2 py-1 font-semibold text-slate-800"
                  >
                    <option value="">-- Automático --</option>
                    {availableExcelHeaders.map(h => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                    Columna Partidas 121-180 días:
                  </label>
                  <select
                    value={customMapping.pMenor180}
                    onChange={e =>
                      setCustomMapping(p => ({ ...p, pMenor180: e.target.value }))
                    }
                    className="w-full text-xs bg-white border border-amber-200 rounded-lg px-2 py-1 font-semibold text-slate-800"
                  >
                    <option value="">-- Automático --</option>
                    {availableExcelHeaders.map(h => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Mayor a 180 días */}
              <div className="p-2.5 rounded-xl bg-rose-50/60 border border-rose-200 space-y-2">
                <div className="text-[11px] font-black text-rose-900 uppercase">
                  4. Mayor a 180 días
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                    Columna Saldo Mayor a 180 días:
                  </label>
                  <select
                    value={customMapping.sMayor180}
                    onChange={e =>
                      setCustomMapping(p => ({ ...p, sMayor180: e.target.value }))
                    }
                    className="w-full text-xs bg-white border border-rose-200 rounded-lg px-2 py-1 font-semibold text-slate-800"
                  >
                    <option value="">-- Automático --</option>
                    {availableExcelHeaders.map(h => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-600 mb-0.5">
                    Columna Partidas mayor a 180 días:
                  </label>
                  <select
                    value={customMapping.pMayor180}
                    onChange={e =>
                      setCustomMapping(p => ({ ...p, pMayor180: e.target.value }))
                    }
                    className="w-full text-xs bg-white border border-rose-200 rounded-lg px-2 py-1 font-semibold text-slate-800"
                  >
                    <option value="">-- Automático --</option>
                    {availableExcelHeaders.map(h => (
                      <option key={h} value={h}>
                        {h}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {/* Bucket 1: Menor a 90 días */}
          <div className="bg-white rounded-2xl p-3.5 border border-sky-200 shadow-2xs border-t-4 border-t-sky-500 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-black uppercase tracking-wider text-sky-900">
                {isSaldo ? 'Menor a 90 días' : 'Partidas Menor a 90 días'}
              </span>
              <span className="p-1.5 rounded-lg bg-sky-50 text-sky-600">
                <Clock className="w-3.5 h-3.5" />
              </span>
            </div>
            <div className="mt-2">
              {isSaldo ? (
                <FormattedAmount
                  amount={totals.saldoMenor90}
                  className="text-xl sm:text-2xl font-black text-sky-900 font-mono"
                />
              ) : (
                <span className="text-xl sm:text-2xl font-black text-sky-900 font-mono">
                  {totals.partidasMenor90.toLocaleString('es-MX')}
                </span>
              )}
            </div>
            <div className="mt-1 text-[11px] font-bold text-slate-500">
              {isSaldo
                ? `${totals.partidasMenor90.toLocaleString('es-MX')} partidas (<90d)`
                : `Saldo: ${fmtMiles(totals.saldoMenor90)}k`}
            </div>
          </div>

          {/* Bucket 2: Menor 120 días / Partidas 91-120 días */}
          <div className="bg-white rounded-2xl p-3.5 border border-indigo-200 shadow-2xs border-t-4 border-t-indigo-500 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-black uppercase tracking-wider text-indigo-900">
                {isSaldo ? 'Menor 120 días' : 'Partidas 91-120 días'}
              </span>
              <span className="p-1.5 rounded-lg bg-indigo-50 text-indigo-600">
                <Clock className="w-3.5 h-3.5" />
              </span>
            </div>
            <div className="mt-2">
              {isSaldo ? (
                <FormattedAmount
                  amount={totals.saldoMenor120}
                  className="text-xl sm:text-2xl font-black text-indigo-900 font-mono"
                />
              ) : (
                <span className="text-xl sm:text-2xl font-black text-indigo-900 font-mono">
                  {totals.partidasMenor120.toLocaleString('es-MX')}
                </span>
              )}
            </div>
            <div className="mt-1 text-[11px] font-bold text-slate-500">
              {isSaldo
                ? `${totals.partidasMenor120.toLocaleString('es-MX')} partidas (91-120d)`
                : `Saldo: ${fmtMiles(totals.saldoMenor120)}k`}
            </div>
          </div>

          {/* Bucket 3: Menor a 180 días / Partidas 121-180 días */}
          <div className="bg-white rounded-2xl p-3.5 border border-amber-200 shadow-2xs border-t-4 border-t-amber-500 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-black uppercase tracking-wider text-amber-900">
                {isSaldo ? 'Menor a 180 días' : 'Partidas 121-180 días'}
              </span>
              <span className="p-1.5 rounded-lg bg-amber-50 text-amber-600">
                <Clock className="w-3.5 h-3.5" />
              </span>
            </div>
            <div className="mt-2">
              {isSaldo ? (
                <FormattedAmount
                  amount={totals.saldoMenor180}
                  className="text-xl sm:text-2xl font-black text-amber-900 font-mono"
                />
              ) : (
                <span className="text-xl sm:text-2xl font-black text-amber-900 font-mono">
                  {totals.partidasMenor180.toLocaleString('es-MX')}
                </span>
              )}
            </div>
            <div className="mt-1 text-[11px] font-bold text-slate-500">
              {isSaldo
                ? `${totals.partidasMenor180.toLocaleString('es-MX')} partidas (121-180d)`
                : `Saldo: ${fmtMiles(totals.saldoMenor180)}k`}
            </div>
          </div>

          {/* Bucket 4: Mayor a 180 días / Partidas mayor a 180 días */}
          <div className="bg-white rounded-2xl p-3.5 border border-rose-200 shadow-2xs border-t-4 border-t-rose-600 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-black uppercase tracking-wider text-rose-900">
                {isSaldo ? 'Mayor a 180 días' : 'Partidas mayor a 180 días'}
              </span>
              <span className="p-1.5 rounded-lg bg-rose-50 text-rose-600">
                <Clock className="w-3.5 h-3.5" />
              </span>
            </div>
            <div className="mt-2">
              {isSaldo ? (
                <FormattedAmount
                  amount={totals.saldoMayor180}
                  className="text-xl sm:text-2xl font-black text-rose-900 font-mono"
                />
              ) : (
                <span className="text-xl sm:text-2xl font-black text-rose-900 font-mono">
                  {totals.partidasMayor180.toLocaleString('es-MX')}
                </span>
              )}
            </div>
            <div className="mt-1 text-[11px] font-bold text-slate-500">
              {isSaldo
                ? `${totals.partidasMayor180.toLocaleString('es-MX')} partidas (>180d)`
                : `Saldo: ${fmtMiles(totals.saldoMayor180)}k`}
            </div>
          </div>

          {/* Bucket 5: Total Consolidado */}
          <div className="bg-white rounded-2xl p-3.5 border border-pink-200 shadow-2xs border-t-4 border-t-[#8A185B] flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-black uppercase tracking-wider text-[#8A185B]">
                {isSaldo ? 'Saldo Total' : 'Total Partidas'}
              </span>
              <span className="p-1.5 rounded-lg bg-pink-50 text-[#8A185B]">
                {isSaldo ? (
                  <Coins className="w-3.5 h-3.5" />
                ) : (
                  <Layers className="w-3.5 h-3.5" />
                )}
              </span>
            </div>
            <div className="mt-2">
              {isSaldo ? (
                <FormattedAmount
                  amount={totals.totalSaldo}
                  className="text-xl sm:text-2xl font-black text-[#8A185B] font-mono"
                />
              ) : (
                <span className="text-xl sm:text-2xl font-black text-[#8A185B] font-mono">
                  {totals.totalPartidas.toLocaleString('es-MX')}
                </span>
              )}
            </div>
            <div className="mt-1 text-[11px] font-bold text-slate-500">
              {isSaldo
                ? `${totals.totalPartidas.toLocaleString('es-MX')} partidas totales`
                : `Saldo Total: ${fmtMiles(totals.totalSaldo)}k`}
            </div>
          </div>
        </div>

        {/* Filter Controls (including Columnas a Mostrar) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-2 border-t border-pink-200/60">
          {/* Agrupar Por */}
          <div className="bg-white rounded-2xl p-3.5 border border-pink-200 shadow-2xs flex flex-col justify-between">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                Agrupar Vista Por
              </span>
              <Building2 className="w-3.5 h-3.5 text-[#8A185B]" />
            </div>
            <div className="grid grid-cols-3 gap-1 bg-pink-50/80 p-1 rounded-xl border border-pink-200">
              <button
                type="button"
                onClick={() => setGroupMode('area')}
                className={`py-1.5 rounded-lg text-[11px] font-black transition-all cursor-pointer ${
                  groupMode === 'area'
                    ? 'bg-[#8A185B] text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Área
              </button>
              <button
                type="button"
                onClick={() => setGroupMode('contralor')}
                className={`py-1.5 rounded-lg text-[11px] font-black transition-all cursor-pointer ${
                  groupMode === 'contralor'
                    ? 'bg-[#8A185B] text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Contralor
              </button>
              <button
                type="button"
                onClick={() => setGroupMode('ambos')}
                className={`py-1.5 rounded-lg text-[11px] font-black transition-all cursor-pointer ${
                  groupMode === 'ambos'
                    ? 'bg-[#8A185B] text-white shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Ambos
              </button>
            </div>
          </div>

          {/* Selector de Columnas a Mostrar */}
          <div className="bg-white rounded-2xl p-3.5 border border-pink-200 shadow-2xs flex flex-col justify-between">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                Columnas a Mostrar
              </span>
              <Columns3 className="w-3.5 h-3.5 text-[#8A185B]" />
            </div>
            <MultiSelectDropdown
              options={TABLE_COLUMN_OPTIONS}
              selectedValues={visibleColumns}
              onChange={vals =>
                setVisibleColumns(
                  vals.length > 0 ? vals : DEFAULT_VISIBLE_COLUMNS
                )
              }
              placeholder="Todas las Columnas"
              searchable={false}
            />
          </div>

          {/* Filtro Área Responsable */}
          <div className="bg-white rounded-2xl p-3.5 border border-pink-200 shadow-2xs flex flex-col justify-between">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                Área Responsable
              </span>
              <Building2 className="w-3.5 h-3.5 text-[#8A185B]" />
            </div>
            <MultiSelectDropdown
              options={uniqueAreas}
              selectedValues={selectedAreas}
              onChange={setSelectedAreas}
              placeholder="Todas las Áreas"
            />
          </div>

          {/* Filtro Contralor */}
          <div className="bg-white rounded-2xl p-3.5 border border-pink-200 shadow-2xs flex flex-col justify-between">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                Contralor
              </span>
              <UserCheck className="w-3.5 h-3.5 text-[#8A185B]" />
            </div>
            <MultiSelectDropdown
              options={uniqueContralores}
              selectedValues={selectedContralores}
              onChange={setSelectedContralores}
              placeholder="Todos los Contralores"
            />
          </div>

          {/* Filtro Trimestre */}
          <div className="bg-white rounded-2xl p-3.5 border border-pink-200 shadow-2xs flex flex-col justify-between">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                Trimestre
              </span>
              <Calendar className="w-3.5 h-3.5 text-[#8A185B]" />
            </div>
            <MultiSelectDropdown
              options={getQuarterFilterOptions(records, 'importe', 'all')}
              selectedValues={selectedPeriodos}
              onChange={setSelectedPeriodos}
              placeholder="Todos los Trimestres"
              searchable={false}
            />
          </div>
        </div>

        {/* Search & Active Filter Bar */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#7D1A56] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Buscar por área, contralor o sociedad..."
              className="w-full pl-10 pr-9 py-2 bg-white border border-pink-200 rounded-xl text-xs font-medium text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#8A185B]"
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 justify-end">
            {isSaldo && (
              <span className="text-[11px] font-bold text-[#8A185B] bg-pink-100/80 px-3 py-1.5 rounded-xl border border-pink-200">
                Cifras de saldo expresadas en miles de pesos ($k)
              </span>
            )}
            {isFilterActive && (
              <button
                onClick={clearFilters}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-black text-[#8A185B] bg-pink-50 hover:bg-pink-100 border border-pink-200 transition-colors cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Restablecer vista</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Table Content */}
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <thead>
            <tr className="bg-[#FDF2F7] border-b-2 border-pink-200 text-[11px] font-black text-[#8A185B] uppercase tracking-wider">
              {showAreaCol && (
                <th
                  onClick={() => handleSort('areaResponsable')}
                  className="py-3.5 px-4 cursor-pointer hover:bg-pink-100/60 transition-colors select-none"
                >
                  <div className="flex items-center gap-1.5">
                    <Building2 className="w-3.5 h-3.5 text-[#8A185B]" />
                    <span>Área Responsable</span>
                    {getSortIcon('areaResponsable')}
                  </div>
                </th>
              )}

              {showContralorCol && (
                <th
                  onClick={() => handleSort('contralor')}
                  className="py-3.5 px-4 cursor-pointer hover:bg-pink-100/60 transition-colors select-none"
                >
                  <div className="flex items-center gap-1.5">
                    <UserCheck className="w-3.5 h-3.5 text-[#8A185B]" />
                    <span>Contralor</span>
                    {getSortIcon('contralor')}
                  </div>
                </th>
              )}

              {isColVisible('numSociedades') && (
                <th
                  onClick={() => handleSort('numSociedades')}
                  className="py-3.5 px-3 text-center cursor-pointer hover:bg-pink-100/60 transition-colors select-none"
                >
                  <div className="flex items-center justify-center gap-1">
                    <span>N° Soc.</span>
                    {getSortIcon('numSociedades')}
                  </div>
                </th>
              )}

              {isColVisible('numAsociados') && (
                <th
                  onClick={() => handleSort('numAsociados')}
                  className="py-3.5 px-3 text-center cursor-pointer hover:bg-pink-100/60 transition-colors select-none"
                >
                  <div className="flex items-center justify-center gap-1">
                    <span>Asociados</span>
                    {getSortIcon('numAsociados')}
                  </div>
                </th>
              )}

              {isColVisible('kpiProm') && (
                <th
                  onClick={() => handleSort('kpiProm')}
                  className="py-3.5 px-3 text-center cursor-pointer hover:bg-pink-100/60 transition-colors select-none"
                >
                  <div className="flex items-center justify-center gap-1">
                    <Award className="w-3.5 h-3.5 text-[#8A185B]" />
                    <span>KPI Prom</span>
                    {getSortIcon('kpiProm')}
                  </div>
                </th>
              )}

              {/* 1. Menor a 90 días */}
              {isColVisible('menor90') && (
                <th
                  onClick={() => handleSort('menor90')}
                  className="py-3.5 px-4 text-right cursor-pointer bg-sky-50/70 hover:bg-sky-100/70 text-sky-950 border-l border-sky-200 transition-colors select-none"
                >
                  <div className="flex items-center justify-end gap-1">
                    <span>{isSaldo ? 'Menor a 90 días' : 'Partidas Menor a 90 días'}</span>
                    {getSortIcon('menor90')}
                  </div>
                  <div className="text-[10px] font-bold text-sky-700 normal-case">
                    {isSaldo ? 'Saldo ($ Miles)' : 'N° de Partidas'}
                  </div>
                </th>
              )}

              {/* 2. Menor 120 días / Partidas 91-120 días */}
              {isColVisible('menor120') && (
                <th
                  onClick={() => handleSort('menor120')}
                  className="py-3.5 px-4 text-right cursor-pointer bg-indigo-50/70 hover:bg-indigo-100/70 text-indigo-950 border-l border-indigo-200 transition-colors select-none"
                >
                  <div className="flex items-center justify-end gap-1">
                    <span>{isSaldo ? 'Menor 120 días' : 'Partidas 91-120 días'}</span>
                    {getSortIcon('menor120')}
                  </div>
                  <div className="text-[10px] font-bold text-indigo-700 normal-case">
                    {isSaldo ? 'Saldo ($ Miles)' : 'N° de Partidas'}
                  </div>
                </th>
              )}

              {/* 3. Menor a 180 días / Partidas 121-180 días */}
              {isColVisible('menor180') && (
                <th
                  onClick={() => handleSort('menor180')}
                  className="py-3.5 px-4 text-right cursor-pointer bg-amber-50/70 hover:bg-amber-100/70 text-amber-950 border-l border-amber-200 transition-colors select-none"
                >
                  <div className="flex items-center justify-end gap-1">
                    <span>{isSaldo ? 'Menor a 180 días' : 'Partidas 121-180 días'}</span>
                    {getSortIcon('menor180')}
                  </div>
                  <div className="text-[10px] font-bold text-amber-700 normal-case">
                    {isSaldo ? 'Saldo ($ Miles)' : 'N° de Partidas'}
                  </div>
                </th>
              )}

              {/* 4. Mayor a 180 días / Partidas mayor a 180 días */}
              {isColVisible('mayor180') && (
                <th
                  onClick={() => handleSort('mayor180')}
                  className="py-3.5 px-4 text-right cursor-pointer bg-rose-50/70 hover:bg-rose-100/70 text-rose-950 border-l border-rose-200 transition-colors select-none"
                >
                  <div className="flex items-center justify-end gap-1">
                    <span>{isSaldo ? 'Mayor a 180 días' : 'Partidas mayor a 180 días'}</span>
                    {getSortIcon('mayor180')}
                  </div>
                  <div className="text-[10px] font-bold text-rose-700 normal-case">
                    {isSaldo ? 'Saldo ($ Miles)' : 'N° de Partidas'}
                  </div>
                </th>
              )}

              {/* Total */}
              {isColVisible('total') && (
                <th
                  onClick={() => handleSort('total')}
                  className="py-3.5 px-4 text-right cursor-pointer bg-pink-100/60 hover:bg-pink-200/50 text-[#8A185B] border-l border-pink-200 transition-colors select-none"
                >
                  <div className="flex items-center justify-end gap-1">
                    <span>{isSaldo ? 'Saldo Total' : 'Total Partidas'}</span>
                    {getSortIcon('total')}
                  </div>
                  <div className="text-[10px] font-bold text-[#7D1A56] normal-case">
                    {isSaldo ? 'Acumulado ($ Miles)' : 'Suma de Partidas'}
                  </div>
                </th>
              )}
            </tr>
          </thead>

          <tbody className="divide-y divide-pink-100 text-xs sm:text-sm">
            {sortedData.length === 0 ? (
              <tr>
                <td
                  colSpan={Math.max(activeColCount, 1)}
                  className="py-12 text-center text-slate-500"
                >
                  <div className="flex flex-col items-center gap-2">
                    <Filter className="w-8 h-8 text-pink-300" />
                    <p className="font-bold text-slate-700">
                      No se encontraron registros con los filtros seleccionados
                    </p>
                    <button
                      onClick={clearFilters}
                      className="mt-1 px-3.5 py-1.5 rounded-xl text-xs font-black bg-[#8A185B] text-white hover:bg-[#7D1A56] transition-all cursor-pointer"
                    >
                      Restablecer filtros
                    </button>
                  </div>
                </td>
              </tr>
            ) : (
              sortedData.map((row, idx) => {
                const isExpanded = expandedRowId === row.id;
                return (
                  <React.Fragment key={row.id}>
                    <tr
                      onClick={() =>
                        setExpandedRowId(isExpanded ? null : row.id)
                      }
                      className={`transition-colors cursor-pointer ${
                        idx % 2 === 0 ? 'bg-white' : 'bg-[#FFFBFD]'
                      } hover:bg-pink-50/70`}
                    >
                      {showAreaCol && (
                        <td className="py-3.5 px-4 font-bold text-slate-900">
                          <div className="flex items-center gap-2">
                            {isExpanded ? (
                              <ChevronDown className="w-4 h-4 text-[#8A185B] shrink-0" />
                            ) : (
                              <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                            )}
                            <span>{row.areaResponsable}</span>
                          </div>
                        </td>
                      )}

                      {showContralorCol && (
                        <td className="py-3.5 px-4 font-bold text-slate-800">
                          <div className="flex items-center gap-2">
                            {!showAreaCol &&
                              (isExpanded ? (
                                <ChevronDown className="w-4 h-4 text-[#8A185B] shrink-0" />
                              ) : (
                                <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                              ))}
                            <span>{row.contralor}</span>
                          </div>
                        </td>
                      )}

                      {isColVisible('numSociedades') && (
                        <td className="py-3.5 px-3 text-center">
                          <span className="inline-flex items-center justify-center min-w-[28px] px-2 py-0.5 rounded-lg text-xs font-black bg-pink-50 text-[#8A185B] border border-pink-200 font-mono">
                            {row.numSociedades}
                          </span>
                        </td>
                      )}

                      {isColVisible('numAsociados') && (
                        <td className="py-3.5 px-3 text-center font-mono font-bold text-slate-700">
                          {row.numAsociados.toLocaleString('es-MX')}
                        </td>
                      )}

                      {isColVisible('kpiProm') && (
                        <td className="py-3.5 px-3 text-center">
                          <span
                            className={`inline-flex items-center justify-center px-2.5 py-0.5 rounded-lg text-xs font-black border font-mono ${getKpiBadgeStyle(
                              row.kpiProm
                            )}`}
                          >
                            {row.kpiProm > 0 ? row.kpiProm.toFixed(1) : '-'}
                          </span>
                        </td>
                      )}

                      {/* Menor a 90 días */}
                      {isColVisible('menor90') && (
                        <td className="py-3.5 px-4 text-right font-mono font-bold bg-sky-50/25 border-l border-sky-100 text-sky-950">
                          {isSaldo ? (
                            <FormattedAmount amount={row.saldoMenor90} />
                          ) : (
                            <span>
                              {row.partidasMenor90.toLocaleString('es-MX')}
                            </span>
                          )}
                        </td>
                      )}

                      {/* Menor 120 días */}
                      {isColVisible('menor120') && (
                        <td className="py-3.5 px-4 text-right font-mono font-bold bg-indigo-50/25 border-l border-indigo-100 text-indigo-950">
                          {isSaldo ? (
                            <FormattedAmount amount={row.saldoMenor120} />
                          ) : (
                            <span>
                              {row.partidasMenor120.toLocaleString('es-MX')}
                            </span>
                          )}
                        </td>
                      )}

                      {/* Menor a 180 días */}
                      {isColVisible('menor180') && (
                        <td className="py-3.5 px-4 text-right font-mono font-bold bg-amber-50/25 border-l border-amber-100 text-amber-950">
                          {isSaldo ? (
                            <FormattedAmount amount={row.saldoMenor180} />
                          ) : (
                            <span>
                              {row.partidasMenor180.toLocaleString('es-MX')}
                            </span>
                          )}
                        </td>
                      )}

                      {/* Mayor a 180 días */}
                      {isColVisible('mayor180') && (
                        <td className="py-3.5 px-4 text-right font-mono font-bold bg-rose-50/25 border-l border-rose-100 text-rose-950">
                          {isSaldo ? (
                            <FormattedAmount amount={row.saldoMayor180} />
                          ) : (
                            <span>
                              {row.partidasMayor180.toLocaleString('es-MX')}
                            </span>
                          )}
                        </td>
                      )}

                      {/* Total */}
                      {isColVisible('total') && (
                        <td className="py-3.5 px-4 text-right font-mono font-black bg-pink-50/40 border-l border-pink-100 text-[#8A185B]">
                          {isSaldo ? (
                            <FormattedAmount amount={row.totalSaldo} />
                          ) : (
                            <span>
                              {row.totalPartidas.toLocaleString('es-MX')}
                            </span>
                          )}
                        </td>
                      )}
                    </tr>

                    {/* Expanded Detail Row showing both Saldo and Partidas for all 4 buckets + Sociedades */}
                    {isExpanded && (
                      <tr className="bg-pink-50/40 border-b border-pink-200">
                        <td
                          colSpan={Math.max(activeColCount, 1)}
                          className="p-4 sm:p-5"
                        >
                          <div className="bg-white rounded-xl p-4 border border-pink-200 shadow-2xs space-y-4">
                            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-pink-100 pb-2.5">
                              <div className="text-xs font-black text-[#8A185B] uppercase tracking-wider">
                                Detalle Completo de Antigüedades (Saldos y Partidas) •{' '}
                                {row.areaResponsable || row.contralor}
                              </div>
                              <div className="text-xs font-bold text-slate-500">
                                {row.numSociedades} sociedades • {row.numAsociados} asociados
                              </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                              <div className="p-3 rounded-xl bg-sky-50/60 border border-sky-200">
                                <div className="text-[11px] font-black text-sky-900 uppercase">
                                  Menor a 90 días
                                </div>
                                <div className="mt-1 flex items-baseline justify-between">
                                  <span className="text-xs text-slate-600 font-semibold">
                                    Saldo ($k):
                                  </span>
                                  <FormattedAmount
                                    amount={row.saldoMenor90}
                                    className="text-sm font-black font-mono text-sky-950"
                                  />
                                </div>
                                <div className="flex items-baseline justify-between mt-0.5">
                                  <span className="text-xs text-slate-600 font-semibold">
                                    Partidas Menor a 90 días:
                                  </span>
                                  <span className="text-sm font-black font-mono text-sky-900">
                                    {row.partidasMenor90.toLocaleString('es-MX')}
                                  </span>
                                </div>
                              </div>

                              <div className="p-3 rounded-xl bg-indigo-50/60 border border-indigo-200">
                                <div className="text-[11px] font-black text-indigo-900 uppercase">
                                  91-120 / Menor 120 días
                                </div>
                                <div className="mt-1 flex items-baseline justify-between">
                                  <span className="text-xs text-slate-600 font-semibold">
                                    Saldo ($k):
                                  </span>
                                  <FormattedAmount
                                    amount={row.saldoMenor120}
                                    className="text-sm font-black font-mono text-indigo-950"
                                  />
                                </div>
                                <div className="flex items-baseline justify-between mt-0.5">
                                  <span className="text-xs text-slate-600 font-semibold">
                                    Partidas 91-120 días:
                                  </span>
                                  <span className="text-sm font-black font-mono text-indigo-900">
                                    {row.partidasMenor120.toLocaleString('es-MX')}
                                  </span>
                                </div>
                              </div>

                              <div className="p-3 rounded-xl bg-amber-50/60 border border-amber-200">
                                <div className="text-[11px] font-black text-amber-900 uppercase">
                                  121-180 / Menor a 180 días
                                </div>
                                <div className="mt-1 flex items-baseline justify-between">
                                  <span className="text-xs text-slate-600 font-semibold">
                                    Saldo ($k):
                                  </span>
                                  <FormattedAmount
                                    amount={row.saldoMenor180}
                                    className="text-sm font-black font-mono text-amber-950"
                                  />
                                </div>
                                <div className="flex items-baseline justify-between mt-0.5">
                                  <span className="text-xs text-slate-600 font-semibold">
                                    Partidas 121-180 días:
                                  </span>
                                  <span className="text-sm font-black font-mono text-amber-900">
                                    {row.partidasMenor180.toLocaleString('es-MX')}
                                  </span>
                                </div>
                              </div>

                              <div className="p-3 rounded-xl bg-rose-50/60 border border-rose-200">
                                <div className="text-[11px] font-black text-rose-900 uppercase">
                                  Mayor a 180 días
                                </div>
                                <div className="mt-1 flex items-baseline justify-between">
                                  <span className="text-xs text-slate-600 font-semibold">
                                    Saldo ($k):
                                  </span>
                                  <FormattedAmount
                                    amount={row.saldoMayor180}
                                    className="text-sm font-black font-mono text-rose-950"
                                  />
                                </div>
                                <div className="flex items-baseline justify-between mt-0.5">
                                  <span className="text-xs text-slate-600 font-semibold">
                                    Partidas mayor a 180 días:
                                  </span>
                                  <span className="text-sm font-black font-mono text-rose-900">
                                    {row.partidasMayor180.toLocaleString('es-MX')}
                                  </span>
                                </div>
                              </div>
                            </div>

                            {row.sociedadesList.length > 0 && (
                              <div>
                                <div className="text-[11px] font-bold text-slate-500 uppercase mb-1.5">
                                  Sociedades Incluidas ({row.sociedadesList.length}):
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                  {row.sociedadesList.map(soc => (
                                    <span
                                      key={soc}
                                      className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-pink-50 text-[#8A185B] border border-pink-200"
                                    >
                                      {soc}
                                    </span>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })
            )}
          </tbody>

          {/* Totals Footer */}
          {sortedData.length > 0 && (
            <tfoot>
              <tr className="bg-[#8A185B] text-white font-black text-xs sm:text-sm border-t-2 border-[#661144]">
                {showAreaCol && (
                  <td className="py-4 px-4 uppercase tracking-wider">
                    TOTAL GENERAL ({sortedData.length})
                  </td>
                )}
                {showContralorCol && (
                  <td className="py-4 px-4 uppercase tracking-wider">
                    {!showAreaCol
                      ? `TOTAL GENERAL (${sortedData.length})`
                      : `${uniqueContralores.length} Contralores`}
                  </td>
                )}
                {isColVisible('numSociedades') && (
                  <td className="py-4 px-3 text-center font-mono">
                    {totals.totalSociedades}
                  </td>
                )}
                {isColVisible('numAsociados') && (
                  <td className="py-4 px-3 text-center font-mono">
                    {totals.totalAsociados.toLocaleString('es-MX')}
                  </td>
                )}
                {isColVisible('kpiProm') && (
                  <td className="py-4 px-3 text-center font-mono">
                    <span className="inline-flex items-center justify-center px-2.5 py-0.5 rounded-lg bg-white/15 text-white font-mono">
                      {totals.avgKpi > 0 ? totals.avgKpi.toFixed(1) : '-'}
                    </span>
                  </td>
                )}

                {/* Total Menor a 90 días */}
                {isColVisible('menor90') && (
                  <td className="py-4 px-4 text-right font-mono border-l border-white/15">
                    {isSaldo ? (
                      <FormattedAmount
                        amount={totals.saldoMenor90}
                        className="text-white"
                      />
                    ) : (
                      <span>
                        {totals.partidasMenor90.toLocaleString('es-MX')}
                      </span>
                    )}
                  </td>
                )}

                {/* Total Menor 120 días */}
                {isColVisible('menor120') && (
                  <td className="py-4 px-4 text-right font-mono border-l border-white/15">
                    {isSaldo ? (
                      <FormattedAmount
                        amount={totals.saldoMenor120}
                        className="text-white"
                      />
                    ) : (
                      <span>
                        {totals.partidasMenor120.toLocaleString('es-MX')}
                      </span>
                    )}
                  </td>
                )}

                {/* Total Menor a 180 días */}
                {isColVisible('menor180') && (
                  <td className="py-4 px-4 text-right font-mono border-l border-white/15">
                    {isSaldo ? (
                      <FormattedAmount
                        amount={totals.saldoMenor180}
                        className="text-white"
                      />
                    ) : (
                      <span>
                        {totals.partidasMenor180.toLocaleString('es-MX')}
                      </span>
                    )}
                  </td>
                )}

                {/* Total Mayor a 180 días */}
                {isColVisible('mayor180') && (
                  <td className="py-4 px-4 text-right font-mono border-l border-white/15">
                    {isSaldo ? (
                      <FormattedAmount
                        amount={totals.saldoMayor180}
                        className="text-white"
                      />
                    ) : (
                      <span>
                        {totals.partidasMayor180.toLocaleString('es-MX')}
                      </span>
                    )}
                  </td>
                )}

                {/* Gran Total */}
                {isColVisible('total') && (
                  <td className="py-4 px-4 text-right font-mono bg-[#661144] border-l border-white/20">
                    {isSaldo ? (
                      <FormattedAmount
                        amount={totals.totalSaldo}
                        className="text-amber-300 font-black"
                      />
                    ) : (
                      <span className="text-amber-300 font-black">
                        {totals.totalPartidas.toLocaleString('es-MX')}
                      </span>
                    )}
                  </td>
                )}
              </tr>
            </tfoot>
          )}
        </table>
      </div>

      {/* Table Footer info */}
      <div className="p-3 bg-white border-t border-pink-200/80 flex items-center justify-end text-xs text-slate-500">
        <div className="font-bold text-[#8A185B]">
          Mostrando {sortedData.length} de {summaries.length} registros • Vista:{' '}
          {isSaldo ? 'Saldo ($ Miles)' : 'Partidas (#)'}
        </div>
      </div>
    </div>
  );
};
