import React, { useState, useMemo, useEffect } from 'react';
import { SociedadMayor90Row, ColumnMappingConfig, RawCuentasMayorRecord } from '../types';
import { FormattedAccountingNumber, FormattedPartidasCount, formatPartidasString, cleanSociedadValue } from './FormattedAmount';
import { normalizeAntiguedadBucket, extractUniqueYearsFromRecords, cleanYearValue } from '../utils/excelParser';
import { 
  Download, 
  ChevronDown, 
  ChevronRight, 
  Building2, 
  Search, 
  Copy,
  Layers,
  BookmarkCheck,
  UserCheck,
  CheckCircle2,
  ListFilter,
  Award,
  Users,
  Star,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  BarChart3,
  RotateCcw,
  Eye,
  AlertTriangle,
  LayoutGrid,
  Table as TableIcon,
  Check,
  Coins,
  FileText,
  X
} from 'lucide-react';
import { LiverpoolFilterCard } from './LiverpoolFilterCard';
import { exportSociedadMayor90ToPDF } from '../utils/pdfExport';
import * as XLSX from 'xlsx';

interface SociedadMayor90TableProps {
  data: SociedadMayor90Row[];
  totalRow: {
    sociedad: string;
    contralor?: string;
    kpi?: number;
    noCuentas: number;
    totalPartidas?: number;
    totalImporte?: number;
    menor90Partidas: number;
    menor90Importe: number;
    mayor90Partidas: number;
    mayor90Importe: number;
  };
  rawRecords?: RawCuentasMayorRecord[];
  mapping?: ColumnMappingConfig;
  onOpenMapping?: () => void;
  inThousands?: boolean;
  highlightNegatives?: boolean;
}

export type AntiguedadViewMode = 'all' | 'mayor90' | 'menor90';
export type QuickRiskFilter = 'all' | 'has_mayor90' | 'kpi_high' | 'kpi_low' | 'top5_importe' | 'saldo_negativo' | 'pinned';
export type DisplayMode = 'table' | 'visual_bars' | 'cards';

type SortField = 'sociedad' | 'contralor' | 'noCuentas' | 'kpi' | 'totalPartidas' | 'totalImporte' | 'menor90Partidas' | 'menor90Importe' | 'mayor90Partidas' | 'mayor90Importe';
type SortDirection = 'asc' | 'desc';

export const SociedadMayor90Table: React.FC<SociedadMayor90TableProps> = ({
  data,
  totalRow,
  rawRecords = [],
  inThousands: initialInThousands = true,
  highlightNegatives = true,
}) => {
  const [inThousands, setInThousands] = useState<boolean>(initialInThousands);
  // 1. Vista de Concentración de Antigüedad
  const [viewMode, setViewMode] = useState<AntiguedadViewMode>('all');
  
  // 2. Filtro rápido de botones
  const [riskFilter, setRiskFilter] = useState<QuickRiskFilter>('all');
  
  // 3. Modo de visualización interactivo
  const [displayMode, setDisplayMode] = useState<DisplayMode>('table');

  // 4. Filtros interactivos
  const [selectedContralores, setSelectedContralores] = useState<string[]>([]);
  const [selectedSociedades, setSelectedSociedades] = useState<string[]>([]);
  const [selectedYear, setSelectedYear] = useState<string>('all');
  const [selectedPeriodos, setSelectedPeriodos] = useState<string[]>([]);
  const [quickSearch, setQuickSearch] = useState<string>('');
  const [copiedToast, setCopiedToast] = useState<string | null>(null);

  // 5. Ordenamiento interactivo de columnas
  const [sortField, setSortField] = useState<SortField>('sociedad');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');

  // 6. Sociedades fijadas / favoritas
  const [pinnedSociedades, setPinnedSociedades] = useState<string[]>([]);

  // 7. Fila expandida con desglose detallado
  const [expandedSociedad, setExpandedSociedad] = useState<string | null>(null);

  // Helper de coincidencia de periodo
  const matchesPeriodoList = (periodo: string | undefined, selected: string[]): boolean => {
    const active = selected.filter((p) => p !== 'all').map((p) => p.trim().toLowerCase());
    if (active.length === 0) return true;
    if (!periodo) return true;
    const rPeriod = String(periodo).trim().toLowerCase();
    return active.some(
      (selPeriod) => rPeriod === selPeriod || rPeriod.includes(selPeriod) || selPeriod.includes(rPeriod)
    );
  };

  // Helper de coincidencia de contralor
  const matchesContralorList = (contralorStr: string | undefined, selected: string[]): boolean => {
    if (selected.length === 0) return true;
    if (!contralorStr) return false;
    const parts = contralorStr.split(',').map((c) => c.trim().toLowerCase()).filter(Boolean);
    return selected.some((sel) => {
      const selLow = sel.trim().toLowerCase();
      return parts.some((p) => p === selLow || p.includes(selLow) || selLow.includes(p));
    });
  };

  // Filtro cruzado sobre registros base para opciones dinámicas
  const matchesRecordFacet = (
    rec: RawCuentasMayorRecord,
    exclude?: 'year' | 'periodo' | 'contralor' | 'sociedad'
  ): boolean => {
    if (exclude !== 'year' && selectedYear !== 'all') {
      if (cleanYearValue(rec.ano) !== selectedYear.trim()) return false;
    }
    if (exclude !== 'periodo' && selectedPeriodos.length > 0 && !selectedPeriodos.includes('all')) {
      if (!matchesPeriodoList(rec.periodo, selectedPeriodos)) return false;
    }
    if (exclude !== 'contralor' && selectedContralores.length > 0) {
      if (!matchesContralorList(rec.contralor, selectedContralores)) return false;
    }
    if (exclude !== 'sociedad' && selectedSociedades.length > 0) {
      if (!selectedSociedades.includes(cleanSociedadValue(rec.sociedad))) return false;
    }
    if (viewMode === 'mayor90' && normalizeAntiguedadBucket(rec.antiguedad) === 'menor90') {
      return false;
    }
    if (viewMode === 'menor90' && normalizeAntiguedadBucket(rec.antiguedad) !== 'menor90') {
      return false;
    }
    return true;
  };

  // Listas totales del dataset (para no limpiar selecciones activas indebidamente)
  const allDatasetYears = useMemo(() => {
    return extractUniqueYearsFromRecords(rawRecords);
  }, [rawRecords]);

  useEffect(() => {
    if (selectedYear !== 'all' && !allDatasetYears.includes(selectedYear)) {
      setSelectedYear('all');
    }
  }, [allDatasetYears, selectedYear]);

  const allDatasetPeriodos = useMemo(() => {
    if (rawRecords && rawRecords.length > 0) {
      const distinct = Array.from(new Set(rawRecords.map(r => r.periodo).filter(Boolean))) as string[];
      if (distinct.length > 0) {
        return distinct.sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));
      }
    }
    return ['Q1', 'Q2', 'Q3', 'Q4'];
  }, [rawRecords]);

  useEffect(() => {
    setSelectedPeriodos((prev) => {
      if (prev.length === 0) return prev;
      const valid = prev.filter((p) => allDatasetPeriodos.includes(p));
      return valid.length === prev.length ? prev : valid;
    });
  }, [allDatasetPeriodos]);

  // Lista dinámica de años acorde a los demás filtros
  const availableYears = useMemo(() => {
    if (rawRecords && rawRecords.length > 0) {
      const set = new Set<string>();
      if (selectedYear !== 'all') set.add(selectedYear);
      rawRecords.forEach(r => {
        if (!matchesRecordFacet(r, 'year')) return;
        const y = cleanYearValue(r.ano);
        if (y) set.add(y);
      });
      if (set.size > 0) return Array.from(set).sort((a, b) => b.localeCompare(a));
    }
    return allDatasetYears;
  }, [rawRecords, allDatasetYears, selectedYear, selectedPeriodos, selectedContralores, selectedSociedades, viewMode]);

  // Lista dinámica de periodos acorde a los demás filtros
  const availablePeriodos = useMemo(() => {
    if (rawRecords && rawRecords.length > 0) {
      const set = new Set<string>();
      selectedPeriodos.filter(p => p !== 'all').forEach(p => set.add(p));
      rawRecords.forEach(r => {
        if (!matchesRecordFacet(r, 'periodo')) return;
        if (r.periodo) set.add(r.periodo);
      });
      if (set.size > 0) {
        return Array.from(set).sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));
      }
    }
    return allDatasetPeriodos;
  }, [rawRecords, allDatasetPeriodos, selectedYear, selectedPeriodos, selectedContralores, selectedSociedades, viewMode]);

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

  // Lista dinámica de sociedades limpiadas (solo número), acorde a los demás filtros
  const availableSociedades = useMemo(() => {
    const set = new Set<string>(selectedSociedades);
    if (rawRecords && rawRecords.length > 0) {
      rawRecords.forEach(r => {
        if (!matchesRecordFacet(r, 'sociedad')) return;
        const soc = cleanSociedadValue(r.sociedad);
        if (soc) set.add(soc);
      });
    } else {
      data.forEach(d => {
        if (!matchesContralorList(d.contralor, selectedContralores)) return;
        const soc = cleanSociedadValue(d.sociedad);
        if (soc) set.add(soc);
      });
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, [data, rawRecords, selectedYear, selectedPeriodos, selectedContralores, selectedSociedades, viewMode]);

  // Lista dinámica de contralores disponibles con conteo de sociedades únicas, acorde a los demás filtros
  const availableContraloresWithCount = useMemo(() => {
    const socSets = new Map<string, Set<string>>();
    selectedContralores.forEach(c => {
      if (!socSets.has(c)) socSets.set(c, new Set<string>());
    });

    if (rawRecords && rawRecords.length > 0) {
      rawRecords.forEach(r => {
        if (!matchesRecordFacet(r, 'contralor')) return;
        if (!r.contralor || r.contralor === 'Sin Asignar' || r.contralor === 'Consolidado General') return;
        const soc = cleanSociedadValue(r.sociedad);
        r.contralor.split(',').forEach(c => {
          const trimmed = c.trim();
          if (!trimmed) return;
          if (!socSets.has(trimmed)) socSets.set(trimmed, new Set<string>());
          if (soc) socSets.get(trimmed)!.add(soc);
        });
      });
    } else {
      data.forEach(d => {
        const soc = cleanSociedadValue(d.sociedad);
        if (selectedSociedades.length > 0 && !selectedSociedades.includes(soc)) return;
        if (d.contralor && d.contralor !== 'Sin Asignar' && d.contralor !== 'Consolidado General') {
          d.contralor.split(',').forEach(c => {
            const trimmed = c.trim();
            if (!trimmed) return;
            if (!socSets.has(trimmed)) socSets.set(trimmed, new Set<string>());
            if (soc) socSets.get(trimmed)!.add(soc);
          });
        }
      });
    }

    return Array.from(socSets.keys())
      .sort((a, b) => a.localeCompare(b, 'es'))
      .map(name => ({
        name,
        count: socSets.get(name)?.size || 0,
      }));
  }, [data, rawRecords, selectedYear, selectedPeriodos, selectedContralores, selectedSociedades, viewMode]);

  // Helper para alternar ordenamiento
  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(prev => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection(field === 'sociedad' || field === 'contralor' ? 'asc' : 'desc');
    }
  };

  // Helper para fijar o desfijar sociedad
  const togglePinSociedad = (socId: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setPinnedSociedades(prev => 
      prev.includes(socId) ? prev.filter(s => s !== socId) : [...prev, socId]
    );
  };

  const resetFilters = () => {
    setViewMode('all');
    setRiskFilter('all');
    setSelectedContralores([]);
    setSelectedSociedades([]);
    setSelectedYear('all');
    setSelectedPeriodos([]);
    setQuickSearch('');
    setSortField('sociedad');
    setSortDirection('asc');
  };

  // Combina las sociedades de data con cualquier sociedad que exista en rawRecords
  const unifiedData = useMemo(() => {
    const dataSocSet = new Set(data.map(d => cleanSociedadValue(d.sociedad)));
    const additionalRows: SociedadMayor90Row[] = [];

    if (rawRecords && rawRecords.length > 0) {
      const rawSocs = Array.from(new Set(rawRecords.map(r => cleanSociedadValue(r.sociedad)))).filter(Boolean);
      rawSocs.forEach(soc => {
        if (!dataSocSet.has(soc)) {
          const recs = rawRecords.filter(r => cleanSociedadValue(r.sociedad) === soc);
          const contralores = Array.from(new Set(recs.map(r => r.contralor).filter(Boolean))).join(', ') || 'Sin Asignar';
          const califs = recs.map(r => r.calificacion).filter((c): c is number => typeof c === 'number' && !isNaN(c));
          const avgKpi = califs.length > 0 ? Number((califs.reduce((a, b) => a + b, 0) / califs.length).toFixed(1)) : 0;
          const noCuentas = new Set(recs.map(r => r.cuentaMayor)).size;
          additionalRows.push({
            sociedad: soc,
            contralor: contralores,
            kpi: avgKpi,
            noCuentas,
            totalPartidas: 0,
            totalImporte: 0,
            menor90Partidas: 0,
            menor90Importe: 0,
            mayor90Partidas: null,
            mayor90Importe: null,
          });
        }
      });
    }

    return [...data, ...additionalRows];
  }, [data, rawRecords]);

  // Top 5 sociedades por importe absoluto para botón de filtro rápido
  const top5Sociedades = useMemo(() => {
    return [...unifiedData]
      .sort((a, b) => {
        const valA = Math.abs(a.totalImporte ?? ((a.menor90Importe || 0) + (a.mayor90Importe || 0)));
        const valB = Math.abs(b.totalImporte ?? ((b.menor90Importe || 0) + (b.mayor90Importe || 0)));
        return valB - valA;
      })
      .slice(0, 5)
      .map(d => cleanSociedadValue(d.sociedad));
  }, [unifiedData]);

  // Filtrado de filas
  const filteredData = useMemo(() => {
    let result = unifiedData.filter(r => {
      const socClean = cleanSociedadValue(r.sociedad);

      // Filtro de Año tomado directamente de la columna AÑO
      if (selectedYear !== 'all' && rawRecords && rawRecords.length > 0) {
        const hasInYear = rawRecords.some(rec => 
          cleanSociedadValue(rec.sociedad) === socClean && 
          cleanYearValue(rec.ano) === selectedYear.trim()
        );
        if (!hasInYear) return false;
      }

      // Filtro de Periodo tomado directamente de la columna PERIODO / TRIMESTRE
      const hasPeriodFilter = selectedPeriodos.length > 0 && !selectedPeriodos.includes('all');
      if (hasPeriodFilter && rawRecords && rawRecords.length > 0) {
        const normalizedSelected = selectedPeriodos
          .filter((p) => p !== 'all')
          .map((p) => p.trim().toLowerCase());
        const hasInPeriod = rawRecords.some(rec => {
          if (cleanSociedadValue(rec.sociedad) !== socClean) return false;
          if (selectedYear !== 'all' && cleanYearValue(rec.ano) !== selectedYear.trim()) return false;
          if (rec.periodo) {
            const rPeriod = String(rec.periodo).trim().toLowerCase();
            return normalizedSelected.some(
              (selPeriod) => rPeriod === selPeriod || rPeriod.includes(selPeriod) || selPeriod.includes(rPeriod)
            );
          }
          return true;
        });
        if (!hasInPeriod) return false;
      }

      // Filtro de Contralor (multi-selección)
      if (selectedContralores.length > 0 && !matchesContralorList(r.contralor, selectedContralores)) {
        return false;
      }

      // Filtro de Sociedad (multi-selección)
      if (selectedSociedades.length > 0 && !selectedSociedades.includes(socClean)) {
        return false;
      }

      // Filtro de Vista de Antigüedad
      if (viewMode === 'mayor90' && (!r.mayor90Partidas && !r.mayor90Importe)) {
        return false;
      }
      if (viewMode === 'menor90' && (!r.menor90Partidas && !r.menor90Importe)) {
        return false;
      }

      // Filtros Rápidos de Riesgo / Botones interactivos
      if (riskFilter === 'has_mayor90' && (!r.mayor90Partidas || r.mayor90Partidas <= 0)) {
        return false;
      }
      if (riskFilter === 'kpi_high') {
        const kpiNorm = typeof r.kpi === 'number' && !isNaN(r.kpi) ? (r.kpi > 10 ? r.kpi / 10 : r.kpi) : 0;
        if (kpiNorm < 2.2) return false;
      }
      if (riskFilter === 'kpi_low') {
        const kpiNorm = typeof r.kpi === 'number' && !isNaN(r.kpi) ? (r.kpi > 10 ? r.kpi / 10 : r.kpi) : 0;
        if (kpiNorm >= 2.2) return false;
      }
      if (riskFilter === 'top5_importe' && !top5Sociedades.includes(socClean)) {
        return false;
      }
      if (riskFilter === 'saldo_negativo') {
        const totI = r.totalImporte ?? ((r.menor90Importe || 0) + (r.mayor90Importe || 0));
        if (totI >= 0) return false;
      }
      if (riskFilter === 'pinned' && !pinnedSociedades.includes(socClean)) {
        return false;
      }

      // Búsqueda rápida
      if (quickSearch.trim()) {
        const q = quickSearch.toLowerCase();
        const matchSoc = socClean.toLowerCase().includes(q);
        const matchContr = (r.contralor || '').toLowerCase().includes(q);
        if (!matchSoc && !matchContr) return false;
      }

      return true;
    }).map(r => {
      const socClean = cleanSociedadValue(r.sociedad);
      if (rawRecords && rawRecords.length > 0) {
        const matchingRecords = rawRecords.filter(rec => {
          if (cleanSociedadValue(rec.sociedad) !== socClean) return false;
          if (selectedYear !== 'all' && cleanYearValue(rec.ano) !== selectedYear.trim()) return false;
          if (selectedPeriodos.length > 0 && !selectedPeriodos.includes('all') && rec.periodo) {
            const rPeriod = String(rec.periodo).trim().toLowerCase();
            const matchesAny = selectedPeriodos
              .filter((p) => p !== 'all')
              .map((p) => p.trim().toLowerCase())
              .some((selPeriod) => rPeriod === selPeriod || rPeriod.includes(selPeriod) || selPeriod.includes(rPeriod));
            if (!matchesAny) return false;
          }
          return true;
        });

        if (matchingRecords.length > 0) {
          let m90P = 0;
          let m90I = 0;
          let may90P = 0;
          let may90I = 0;
          matchingRecords.forEach(rec => {
            const bucket = normalizeAntiguedadBucket(rec.antiguedad);
            if (bucket === 'menor90') {
              m90P += rec.partidas;
              m90I += rec.sumaTotal;
            } else {
              may90P += rec.partidas;
              may90I += rec.sumaTotal;
            }
          });

          const contralores = Array.from(new Set(matchingRecords.map(rec => rec.contralor).filter(Boolean))).join(', ');
          const califs = matchingRecords.map(rec => rec.calificacion).filter((c): c is number => typeof c === 'number' && !isNaN(c));
          const avgKpi = califs.length > 0 ? Number((califs.reduce((a, b) => a + b, 0) / califs.length).toFixed(1)) : 0;

          return {
            ...r,
            contralor: contralores || r.contralor,
            kpi: califs.length > 0 ? avgKpi : 0,
            noCuentas: new Set(matchingRecords.map(rec => rec.cuentaMayor)).size,
            totalPartidas: m90P + may90P,
            totalImporte: m90I + may90I,
            menor90Partidas: m90P === 0 ? null : m90P,
            menor90Importe: m90I === 0 ? null : m90I,
            mayor90Partidas: may90P === 0 ? null : may90P,
            mayor90Importe: may90I === 0 ? null : may90I,
          };
        }
      }
      return r;
    });

    // Ordenamiento dinámico
    result.sort((a, b) => {
      const socA = cleanSociedadValue(a.sociedad);
      const socB = cleanSociedadValue(b.sociedad);

      // Si están fijadas, prioridad arriba
      const pinA = pinnedSociedades.includes(socA);
      const pinB = pinnedSociedades.includes(socB);
      if (pinA && !pinB) return -1;
      if (!pinA && pinB) return 1;

      let valA: any = 0;
      let valB: any = 0;

      switch (sortField) {
        case 'sociedad':
          return sortDirection === 'asc' 
            ? socA.localeCompare(socB, undefined, { numeric: true })
            : socB.localeCompare(socA, undefined, { numeric: true });
        case 'contralor':
          valA = a.contralor || '';
          valB = b.contralor || '';
          return sortDirection === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA);
        case 'noCuentas':
          valA = a.noCuentas;
          valB = b.noCuentas;
          break;
        case 'kpi':
          valA = a.kpi || 0;
          valB = b.kpi || 0;
          break;
        case 'totalPartidas':
          valA = a.totalPartidas ?? ((a.menor90Partidas || 0) + (a.mayor90Partidas || 0));
          valB = b.totalPartidas ?? ((b.menor90Partidas || 0) + (b.mayor90Partidas || 0));
          break;
        case 'totalImporte':
          valA = a.totalImporte ?? ((a.menor90Importe || 0) + (a.mayor90Importe || 0));
          valB = b.totalImporte ?? ((b.menor90Importe || 0) + (b.mayor90Importe || 0));
          break;
        case 'menor90Partidas':
          valA = a.menor90Partidas || 0;
          valB = b.menor90Partidas || 0;
          break;
        case 'menor90Importe':
          valA = a.menor90Importe || 0;
          valB = b.menor90Importe || 0;
          break;
        case 'mayor90Partidas':
          valA = a.mayor90Partidas || 0;
          valB = b.mayor90Partidas || 0;
          break;
        case 'mayor90Importe':
          valA = a.mayor90Importe || 0;
          valB = b.mayor90Importe || 0;
          break;
      }

      if (valA < valB) return sortDirection === 'asc' ? -1 : 1;
      if (valA > valB) return sortDirection === 'asc' ? 1 : -1;
      return 0;
    });

    return result;
  }, [data, rawRecords, selectedYear, selectedPeriodos, selectedContralores, selectedSociedades, viewMode, riskFilter, quickSearch, sortField, sortDirection, pinnedSociedades, top5Sociedades]);

  // Totales calculados dinámicos
  const activeTotal = useMemo(() => {
    const cta = filteredData.reduce((s, r) => s + r.noCuentas, 0);
    const m90P = filteredData.reduce((s, r) => s + (r.menor90Partidas || 0), 0);
    const m90I = filteredData.reduce((s, r) => s + (r.menor90Importe || 0), 0);
    const may90P = filteredData.reduce((s, r) => s + (r.mayor90Partidas || 0), 0);
    const may90I = filteredData.reduce((s, r) => s + (r.mayor90Importe || 0), 0);
    const totP = filteredData.reduce((s, r) => s + (r.totalPartidas ?? ((r.menor90Partidas || 0) + (r.mayor90Partidas || 0))), 0);
    const totI = filteredData.reduce((s, r) => s + (r.totalImporte ?? ((r.menor90Importe || 0) + (r.mayor90Importe || 0))), 0);

    const validKpis = filteredData.map(r => r.kpi).filter((k): k is number => typeof k === 'number' && !isNaN(k));
    const avgKpi = validKpis.length > 0 
      ? Number((validKpis.reduce((s, k) => s + k, 0) / validKpis.length).toFixed(1))
      : 0;

    return {
      sociedad: 'TOTAL CONSOLIDADO',
      contralor: 'Consolidado General',
      noCuentas: cta,
      kpi: avgKpi,
      totalPartidas: totP,
      totalImporte: totI,
      menor90Partidas: m90P,
      menor90Importe: m90I,
      mayor90Partidas: may90P,
      mayor90Importe: may90I,
    };
  }, [filteredData]);

  // Exportar Excel
  const handleExport = () => {
    const impSuffix = inThousands ? '($k)' : '($)';
    const exportRows = filteredData.map((r, idx) => {
      const totP = r.totalPartidas ?? ((r.menor90Partidas || 0) + (r.mayor90Partidas || 0));
      const totI = r.totalImporte ?? ((r.menor90Importe || 0) + (r.mayor90Importe || 0));
      const socClean = cleanSociedadValue(r.sociedad);

      const base: Record<string, any> = {
        '#': idx + 1,
        'Sociedad': socClean,
        'Contralor': r.contralor || 'Sin Asignar',
        'N° Cuentas': r.noCuentas,
        'KPI': typeof r.kpi === 'number' && !isNaN(r.kpi) ? r.kpi.toFixed(1) : '0.0',
      };

      if (viewMode === 'all' || viewMode === 'menor90' || viewMode === 'mayor90') {
        base['Total Partidas'] = Math.round(totP);
        base[`Total Importe ${impSuffix}`] = inThousands ? Math.round(totI / 1000) : totI;
      }

      if (viewMode === 'all' || viewMode === 'menor90') {
        base['< 90 Días Partidas'] = r.menor90Partidas ?? 0;
        base[`< 90 Días Importe ${impSuffix}`] = r.menor90Importe !== null && r.menor90Importe !== undefined ? (inThousands ? Math.round(r.menor90Importe / 1000) : r.menor90Importe) : 0;
      }

      if (viewMode === 'all' || viewMode === 'mayor90') {
        base['> 90 Días Partidas'] = r.mayor90Partidas ?? 0;
        base[`> 90 Días Importe ${impSuffix}`] = r.mayor90Importe !== null && r.mayor90Importe !== undefined ? (inThousands ? Math.round(r.mayor90Importe / 1000) : r.mayor90Importe) : 0;
      }

      return base;
    });

    const ws = XLSX.utils.json_to_sheet(exportRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'TABLA 2');
    XLSX.writeFile(wb, `LIVERPOOL_TABLA2_SOCIEDADES_KPI_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  // Exportar PDF
  const handleExportPDF = () => {
    exportSociedadMayor90ToPDF({
      data: filteredData,
      total: activeTotal,
      inThousands,
      selectedYear,
      selectedPeriodo: selectedPeriodos.length === 0 || selectedPeriodos.includes('all') ? 'all' : selectedPeriodos.join(', '),
      selectedContralor: selectedContralores.length === 0 ? 'all' : selectedContralores.join(', '),
    });
  };

  // Copiar Tabla
  const handleCopyTable = () => {
    const impHeader = inThousands ? 'Imp ($k)' : 'Imp ($)';
    const headers = ['#', 'Sociedad', 'Contralor', 'N° Cuentas', 'KPI'];
    if (viewMode === 'all' || viewMode === 'menor90' || viewMode === 'mayor90') {
      headers.push('Tot Part', `Tot ${impHeader}`);
    }
    if (viewMode === 'all' || viewMode === 'menor90') {
      headers.push('< 90d Part', `< 90d ${impHeader}`);
    }
    if (viewMode === 'all' || viewMode === 'mayor90') {
      headers.push('> 90d Part', `> 90d ${impHeader}`);
    }

    const rows = filteredData.map((r, idx) => {
      const totP = r.totalPartidas ?? ((r.menor90Partidas || 0) + (r.mayor90Partidas || 0));
      const totI = r.totalImporte ?? ((r.menor90Importe || 0) + (r.mayor90Importe || 0));
      const kpiStr = typeof r.kpi === 'number' && !isNaN(r.kpi) ? r.kpi.toFixed(1) : '0.0';
      const socClean = cleanSociedadValue(r.sociedad);

      const line = [idx + 1, socClean, r.contralor || 'Sin Asignar', r.noCuentas, kpiStr];
      if (viewMode === 'all' || viewMode === 'menor90' || viewMode === 'mayor90') {
        line.push(formatPartidasString(totP), inThousands ? Math.round(totI / 1000) : totI);
      }
      if (viewMode === 'all' || viewMode === 'menor90') {
        line.push(
          formatPartidasString(r.menor90Partidas),
          r.menor90Importe !== null && r.menor90Importe !== undefined ? (inThousands ? Math.round(r.menor90Importe / 1000) : r.menor90Importe) : 0
        );
      }
      if (viewMode === 'all' || viewMode === 'mayor90') {
        line.push(
          formatPartidasString(r.mayor90Partidas),
          r.mayor90Importe !== null && r.mayor90Importe !== undefined ? (inThousands ? Math.round(r.mayor90Importe / 1000) : r.mayor90Importe) : 0
        );
      }
      return line.join('\t');
    });

    navigator.clipboard.writeText([headers.join('\t'), ...rows].join('\n'));
    setCopiedToast('¡Tabla copiada al portapapeles!');
    setTimeout(() => setCopiedToast(null), 2000);
  };

  // Copiar Fila Individual
  const handleCopyRow = (r: SociedadMayor90Row, e: React.MouseEvent) => {
    e.stopPropagation();
    const socClean = cleanSociedadValue(r.sociedad);
    const totP = r.totalPartidas ?? ((r.menor90Partidas || 0) + (r.mayor90Partidas || 0));
    const totI = r.totalImporte ?? ((r.menor90Importe || 0) + (r.mayor90Importe || 0));
    const text = `Sociedad: ${socClean} | Contralor: ${r.contralor} | N° Cuentas: ${r.noCuentas} | KPI: ${r.kpi} | Partidas: ${totP} | Importe: $${Math.round(totI / 1000)}k`;
    navigator.clipboard.writeText(text);
    setCopiedToast(`¡Sociedad ${socClean} copiada!`);
    setTimeout(() => setCopiedToast(null), 2000);
  };

  // Obtener cuentas asociadas a la sociedad desde rawRecords
  const getSociedadRawRecords = (socClean: string) => {
    return rawRecords.filter(r => {
      if (cleanSociedadValue(r.sociedad) !== socClean) return false;
      if (selectedYear !== 'all' && cleanYearValue(r.ano) !== selectedYear.trim()) return false;
      if (selectedPeriodos.length > 0 && !selectedPeriodos.includes('all') && r.periodo) {
        const rPeriod = String(r.periodo).trim().toLowerCase();
        const matchesAny = selectedPeriodos
          .filter((p) => p !== 'all')
          .map((p) => p.trim().toLowerCase())
          .some((selPeriod) => rPeriod === selPeriod || rPeriod.includes(selPeriod) || selPeriod.includes(rPeriod));
        if (!matchesAny) return false;
      }
      return true;
    });
  };

  const renderSortIndicator = (field: SortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="w-3 h-3 text-pink-300 opacity-60 ml-1 inline-block" />;
    }
    return sortDirection === 'asc' 
      ? <ArrowUp className="w-3.5 h-3.5 text-[#E86C1D] font-black ml-1 inline-block" />
      : <ArrowDown className="w-3.5 h-3.5 text-[#E86C1D] font-black ml-1 inline-block" />;
  };

  return (
    <div className="bg-white rounded-3xl shadow-sm border border-pink-200/90 overflow-hidden mb-8">
      
      {/* Toast Notifier */}
      {copiedToast && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#8A185B] text-white px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-3 border border-white/20 animate-fade-in">
          <Check className="w-4 h-4 text-emerald-300 stroke-[3]" />
          <span className="text-sm font-bold">{copiedToast}</span>
        </div>
      )}

      {/* Banner Header matching Corporate Liverpool Standard with #8A185B gradient */}
      <div className="bg-gradient-to-r from-[#8A185B] via-[#7D1A56] to-[#661144] text-white px-6 sm:px-8 py-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold font-serif text-white tracking-tight">
            Resumen por Sociedad, Contralor y Antigüedad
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
            <span>Copiar</span>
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

      {/* VISTA DE CONCENTRACIÓN DE ANTIGÜEDAD */}
      <div className="bg-white border-b border-rose-200/80 px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <ListFilter className="w-4 h-4 text-[#8A185B]" />
          <span className="text-xs font-black uppercase tracking-wider text-[#8A185B]">
            Vista de Concentración:
          </span>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <div className="inline-flex p-1 bg-rose-50/70 rounded-2xl border border-rose-200 shadow-2xs flex-wrap gap-1">
            <button
              type="button"
              onClick={() => setViewMode('all')}
              className={`px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 ${
                viewMode === 'all'
                  ? 'bg-[#8A185B] text-white shadow-xs'
                  : 'text-slate-700 hover:text-[#8A185B] hover:bg-white'
              }`}
            >
              <CheckCircle2 className={`w-3.5 h-3.5 ${viewMode === 'all' ? 'text-amber-300' : 'text-slate-400'}`} />
              <span>1. Vista Total (Consolidado)</span>
            </button>

            <button
              type="button"
              onClick={() => setViewMode('mayor90')}
              className={`px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 ${
                viewMode === 'mayor90'
                  ? 'bg-[#8A185B] text-white shadow-xs'
                  : 'text-slate-700 hover:text-[#8A185B] hover:bg-white'
              }`}
            >
              <span className={`w-2 h-2 rounded-full ${viewMode === 'mayor90' ? 'bg-amber-300' : 'bg-amber-500'}`}></span>
              <span>2. Mayor a 90 Días (&gt; 90d)</span>
            </button>

            <button
              type="button"
              onClick={() => setViewMode('menor90')}
              className={`px-4 py-2 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 ${
                viewMode === 'menor90'
                  ? 'bg-[#8A185B] text-white shadow-xs'
                  : 'text-slate-700 hover:text-[#8A185B] hover:bg-white'
              }`}
            >
              <span className={`w-2 h-2 rounded-full ${viewMode === 'menor90' ? 'bg-emerald-300' : 'bg-emerald-600'}`}></span>
              <span>3. Menor a 90 Días (&lt; 90d)</span>
            </button>
          </div>

          {(selectedContralores.length > 0 || selectedSociedades.length > 0 || selectedYear !== 'all' || (selectedPeriodos.length > 0 && !selectedPeriodos.includes('all')) || quickSearch) && (
            <button
              onClick={resetFilters}
              className="text-xs font-black text-[#8A185B] hover:underline flex items-center gap-1 cursor-pointer py-1 px-2"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Limpiar filtros</span>
            </button>
          )}
        </div>
      </div>

      {/* 5 FILTER CARDS: AÑO, PERIODO, CONTRALOR, SOCIEDAD, BÚSQUEDA RÁPIDA (SELECCIONABLES) */}
      <div className="p-5 bg-white border-b border-rose-100">
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3.5">
          
          {/* Card 1: AÑO */}
          <LiverpoolFilterCard
            title="AÑO"
            allLabel="Todos los Años"
            allBadge={`${availableYears.length}`}
            options={availableYears.map(y => ({ value: y, label: y }))}
            selected={selectedYear}
            onChange={setSelectedYear}
          />

          {/* Card 2: PERIODO */}
          <LiverpoolFilterCard
            title="PERIODO"
            allLabel="Todos los periodos (acum)"
            allBadge={`${availablePeriodos.length}`}
            options={periodoOptions}
            selected={selectedPeriodos}
            onChange={(vals: string[]) => setSelectedPeriodos(vals)}
            isMultiSelect={true}
          />

          {/* Card 3: CONTRALOR */}
          <LiverpoolFilterCard
            title="CONTRALOR"
            allLabel="Todos los Contralores"
            allBadge={`${availableContraloresWithCount.length} Contralores`}
            options={availableContraloresWithCount.map(c => ({ value: c.name, label: c.name, badge: `${c.count} soc.` }))}
            selected={selectedContralores}
            onChange={(vals: string[]) => setSelectedContralores(vals)}
            isMultiSelect={true}
            enableSearch={true}
            searchPlaceholder="Buscar contralor..."
          />

          {/* Card 4: SOCIEDAD */}
          <LiverpoolFilterCard
            title="SOCIEDAD"
            allLabel="Todas las Sociedades"
            allBadge={`${availableSociedades.length}`}
            options={availableSociedades.map(s => ({ value: s, label: `Sociedad ${cleanSociedadValue(s)}`, badge: `Soc. ${cleanSociedadValue(s)}` }))}
            selected={selectedSociedades}
            onChange={(vals: string[]) => setSelectedSociedades(vals)}
            isMultiSelect={true}
            enableSearch={true}
            searchPlaceholder="Buscar sociedad..."
          />

          {/* Card 5: BÚSQUEDA RÁPIDA (Matching card style) */}
          <div className="relative bg-[#741549] bg-gradient-to-b from-[#7A154F] to-[#5C0D3A] rounded-2xl border-t-[3.5px] border-[#E86C1D] shadow-md shadow-[#741549]/20 pt-2.5 pb-2.5 px-3 transition-all flex flex-col justify-between">
            <h3 className="text-center font-serif font-black tracking-widest text-white text-[11px] sm:text-xs uppercase mb-1.5 select-none drop-shadow-xs">
              BÚSQUEDA RÁPIDA
            </h3>
            <div className="flex items-center gap-1.5 px-3 py-1.5 sm:py-2 bg-white rounded-xl shadow-xs border border-white/60">
              <Search className="w-3.5 h-3.5 text-[#741549] shrink-0" />
              <input
                type="text"
                placeholder="Buscar sociedad o contralor..."
                value={quickSearch}
                onChange={e => setQuickSearch(e.target.value)}
                className="w-full bg-transparent text-xs font-semibold text-slate-800 placeholder-slate-400 focus:outline-none"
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

      {/* VIEW: EXECUTIVE CARDS GRID (if displayMode === 'cards') */}
      {displayMode === 'cards' && (
        <div className="p-6 bg-slate-50 border-b border-rose-100">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredData.map((row, idx) => {
              const socClean = cleanSociedadValue(row.sociedad);
              const isPinned = pinnedSociedades.includes(socClean);
              const isExpanded = expandedSociedad === socClean;
              const totPartidas = row.totalPartidas ?? ((row.menor90Partidas || 0) + (row.mayor90Partidas || 0));
              const totImporte = row.totalImporte ?? ((row.menor90Importe || 0) + (row.mayor90Importe || 0));
              const m90P = row.menor90Partidas || 0;
              const may90P = row.mayor90Partidas || 0;
              const pctMenor = totPartidas > 0 ? Math.round((m90P / totPartidas) * 100) : 100;
              const pctMayor = 100 - pctMenor;

              return (
                <div
                  key={`card-${socClean}-${idx}`}
                  className={`bg-white rounded-2xl border p-5 transition-all shadow-xs hover:shadow-md ${
                    isPinned ? 'border-[#8A185B] ring-2 ring-[#8A185B]/10' : 'border-rose-200/90'
                  }`}
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <span className="w-3 h-3 rounded-full bg-[#e60067]"></span>
                      <span className="text-xl font-black font-mono text-slate-900 tracking-tight">
                        {socClean}
                      </span>
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={(e) => togglePinSociedad(socClean, e)}
                        className={`p-1.5 rounded-lg cursor-pointer transition-colors ${
                          isPinned ? 'text-amber-500 bg-amber-50' : 'text-slate-300 hover:text-amber-400'
                        }`}
                        title={isPinned ? 'Desfijar' : 'Fijar al inicio'}
                      >
                        <Star className={`w-4 h-4 ${isPinned ? 'fill-amber-400' : ''}`} />
                      </button>
                      <button
                        onClick={(e) => handleCopyRow(row, e)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-[#8A185B] hover:bg-rose-50 cursor-pointer"
                        title="Copiar datos"
                      >
                        <Copy className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="text-xs text-slate-600 mb-3 flex items-center gap-2">
                    <div className="w-5 h-5 rounded-full bg-[#8A185B] text-white flex items-center justify-center font-black text-[9px]">
                      {row.contralor?.charAt(0) || 'C'}
                    </div>
                    <span className="font-semibold text-slate-800 truncate">{row.contralor || 'Sin Asignar'}</span>
                    <span className="ml-auto px-2 py-0.5 rounded-full bg-rose-50 border border-rose-200 text-[#8A185B] font-bold text-[11px]">
                      KPI {typeof row.kpi === 'number' && !isNaN(row.kpi) ? (row.kpi > 10 ? (row.kpi / 10).toFixed(1) : row.kpi.toFixed(1)) : '0.0'}
                    </span>
                  </div>

                  {/* Visual Bar of Concentration */}
                  <div className="my-3">
                    <div className="flex items-center justify-between text-[11px] font-bold mb-1">
                      <span className="text-emerald-700">&lt; 90d: {pctMenor}%</span>
                      <span className="text-amber-700">&gt; 90d: {pctMayor}%</span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 overflow-hidden flex">
                      <div className="bg-emerald-500 h-full" style={{ width: `${pctMenor}%` }} />
                      <div className="bg-amber-500 h-full" style={{ width: `${pctMayor}%` }} />
                    </div>
                  </div>

                  {/* Metrics Grid */}
                  <div className="grid grid-cols-2 gap-2 pt-3 border-t border-rose-100 text-xs">
                    <div className="bg-rose-50/50 p-2 rounded-xl">
                      <span className="block text-[10px] uppercase font-bold text-slate-500">Partidas</span>
                      <span className="font-black text-slate-900 tabular-nums text-sm">
                        <FormattedPartidasCount value={totPartidas} />
                      </span>
                    </div>
                    <div className="bg-rose-50/50 p-2 rounded-xl text-right">
                      <span className="block text-[10px] uppercase font-bold text-slate-500">Importe Total</span>
                      <span className="font-black text-slate-900 tabular-nums font-mono text-sm">
                        <FormattedAccountingNumber value={totImporte} inThousands={true} highlightNegative={true} />
                      </span>
                    </div>
                  </div>

                  <button
                    onClick={() => setExpandedSociedad(isExpanded ? null : socClean)}
                    className="w-full mt-3 py-2 px-3 rounded-xl bg-slate-50 hover:bg-[#8A185B] hover:text-white text-[#8A185B] font-bold text-xs transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>{isExpanded ? 'Ocultar Cuentas' : 'Inspeccionar Cuentas'}</span>
                  </button>

                  {/* Inline Expanded Accounts Preview */}
                  {isExpanded && (
                    <div className="mt-3 pt-3 border-t border-rose-200/80 space-y-2 text-xs animate-fade-in">
                      <div className="font-bold text-[#8A185B] uppercase text-[10px]">
                        Cuentas vinculadas ({getSociedadRawRecords(socClean).length}):
                      </div>
                      <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
                        {getSociedadRawRecords(socClean).length === 0 ? (
                          <div className="text-slate-400 italic text-[11px]">No hay desglose adicional disponible</div>
                        ) : (
                          getSociedadRawRecords(socClean).map((r, i) => (
                            <div key={`rec-${i}`} className="p-2 rounded-lg bg-white border border-rose-100 flex items-center justify-between font-mono text-[11px]">
                              <div>
                                <span className="font-bold text-slate-900">{r.cuentaMayor}</span>
                                <span className="text-[10px] text-slate-400 block font-sans">{r.areaResponsable} • {r.antiguedad}</span>
                              </div>
                                <div className="text-right">
                                <span className="font-bold text-slate-800 block">{r.partidas} part</span>
                                <FormattedAccountingNumber value={r.sumaTotal} inThousands={inThousands} highlightNegative={highlightNegatives} />
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* MAIN TABLE (if displayMode !== 'cards') */}
      {displayMode !== 'cards' && (
        <div className="overflow-auto max-h-[620px] relative border-b border-rose-100">
          <table className="w-full border-collapse">
            <thead>
              <tr className="bg-[#8A185B] text-white divide-x divide-white/20 text-left select-none h-12">
                
                {/* Sociedad (con botón de ordenamiento) - Frozen sticky top-0 left-0 */}
                <th 
                  onClick={() => handleSort('sociedad')}
                  className="py-3 px-4 text-xs sm:text-sm font-bold uppercase tracking-wider text-white cursor-pointer hover:bg-[#7D1A56] transition-colors sticky top-0 left-0 z-40 bg-[#8A185B] w-44 min-w-[176px] max-w-[176px]"
                  title="Ordenar por número de Sociedad"
                >
                  <div className="flex items-center gap-1.5">
                    <Building2 className="w-4 h-4 text-pink-200" />
                    <span>SOCIEDAD</span>
                    {renderSortIndicator('sociedad')}
                  </div>
                </th>

                {/* Contralor Asignado - Frozen sticky top-0 left-[176px] */}
                <th 
                  onClick={() => handleSort('contralor')}
                  className="py-3 px-4 text-sm font-bold uppercase tracking-wider text-white cursor-pointer hover:bg-[#7D1A56] transition-colors sticky top-0 left-[176px] z-40 bg-[#8A185B] w-56 min-w-[224px] max-w-[224px] shadow-[4px_0_8px_-2px_rgba(0,0,0,0.2)] border-r border-[#7D1A56]"
                  title="Ordenar por Contralor"
                >
                  <div className="flex items-center gap-1.5">
                    <UserCheck className="w-4 h-4 text-pink-200" />
                    <span>CONTRALOR</span>
                    {renderSortIndicator('contralor')}
                  </div>
                </th>

                {/* N° Cuentas */}
                <th 
                  onClick={() => handleSort('noCuentas')}
                  className="py-3 px-3 text-sm font-bold uppercase tracking-wider text-white text-center cursor-pointer hover:bg-[#7D1A56] transition-colors sticky top-0 z-20 bg-[#8A185B]"
                  title="Ordenar por N° de Cuentas"
                >
                  <div className="flex items-center justify-center gap-1.5">
                    <Layers className="w-4 h-4 text-pink-200" />
                    <span>N° CUENTAS</span>
                    {renderSortIndicator('noCuentas')}
                  </div>
                </th>

                {/* KPI */}
                <th 
                  onClick={() => handleSort('kpi')}
                  className="py-3 px-3 text-sm font-bold uppercase tracking-wider text-white text-center cursor-pointer hover:bg-[#7D1A56] transition-colors sticky top-0 z-20 bg-[#8A185B]"
                  title="Ordenar por KPI"
                >
                  <div className="flex items-center justify-center gap-1.5">
                    <BookmarkCheck className="w-4 h-4 text-pink-200" />
                    <span>KPI</span>
                    {renderSortIndicator('kpi')}
                  </div>
                </th>

                {/* 1. Vista TOTAL: Primera vista con el TOTAL */}
                {(viewMode === 'all' || viewMode === 'mayor90' || viewMode === 'menor90') && (
                  <>
                    <th 
                      onClick={() => handleSort('totalPartidas')}
                      className="py-3 px-4 text-xs sm:text-sm font-bold uppercase tracking-wider text-white text-center bg-[#8A185B] cursor-pointer hover:bg-[#7D1A56] transition-colors sticky top-0 z-20"
                      title="Ordenar por Total Partidas"
                    >
                      <div className="flex items-center justify-center gap-1">
                        <span>TOTAL PARTIDAS</span>
                        {renderSortIndicator('totalPartidas')}
                      </div>
                    </th>
                    <th 
                      onClick={() => handleSort('totalImporte')}
                      className="py-3 px-4 text-xs sm:text-sm font-bold uppercase tracking-wider text-white text-right bg-[#8A185B] cursor-pointer hover:bg-[#7D1A56] transition-colors sticky top-0 z-20"
                      title="Ordenar por Total Importe"
                    >
                      <div className="flex items-center justify-end gap-1">
                        <Coins className="w-4 h-4 text-[#E86C1D]" />
                        <span>TOTAL IMPORTE {inThousands ? '($k)' : '($)'}</span>
                        {renderSortIndicator('totalImporte')}
                      </div>
                    </th>
                  </>
                )}

                {/* Visual Bar Column (si está activo displayMode === 'visual_bars') */}
                {displayMode === 'visual_bars' && (
                  <th className="py-3 px-3 text-xs sm:text-sm font-bold uppercase tracking-wider text-white text-center w-36 sticky top-0 z-20 bg-[#8A185B]">
                    DISTRIBUCIÓN
                  </th>
                )}

                {/* Columnas Menor a 90 Días */}
                {(viewMode === 'all' || viewMode === 'menor90') && (
                  <>
                    <th 
                      onClick={() => handleSort('menor90Partidas')}
                      className="py-3 px-3 text-xs sm:text-sm font-bold uppercase tracking-wider text-white text-center cursor-pointer hover:bg-[#7D1A56] transition-colors sticky top-0 z-20 bg-[#8A185B]"
                    >
                      <div className="flex items-center justify-center gap-1">
                        <span>&lt; 90 DÍAS PART.</span>
                        {renderSortIndicator('menor90Partidas')}
                      </div>
                    </th>
                    <th 
                      onClick={() => handleSort('menor90Importe')}
                      className="py-3 px-3 text-xs sm:text-sm font-bold uppercase tracking-wider text-white text-right cursor-pointer hover:bg-[#7D1A56] transition-colors sticky top-0 z-20 bg-[#8A185B]"
                    >
                      <div className="flex items-center justify-end gap-1">
                        <span>&lt; 90 DÍAS IMP. {inThousands ? '($k)' : '($)'}</span>
                        {renderSortIndicator('menor90Importe')}
                      </div>
                    </th>
                  </>
                )}

                {/* Columnas Mayor a 90 Días */}
                {(viewMode === 'all' || viewMode === 'mayor90') && (
                  <>
                    <th 
                      onClick={() => handleSort('mayor90Partidas')}
                      className="py-3 px-3 text-xs sm:text-sm font-bold uppercase tracking-wider text-white text-center bg-[#8A185B] cursor-pointer hover:bg-[#7D1A56] transition-colors sticky top-0 z-20"
                    >
                      <div className="flex items-center justify-center gap-1">
                        <span>&gt; 90 DÍAS PART.</span>
                        {renderSortIndicator('mayor90Partidas')}
                      </div>
                    </th>
                    <th 
                      onClick={() => handleSort('mayor90Importe')}
                      className="py-3 px-3 text-xs sm:text-sm font-bold uppercase tracking-wider text-white text-right bg-[#8A185B] cursor-pointer hover:bg-[#7D1A56] transition-colors sticky top-0 z-20"
                    >
                      <div className="flex items-center justify-end gap-1">
                        <span>&gt; 90 DÍAS IMP. {inThousands ? '($k)' : '($)'}</span>
                        {renderSortIndicator('mayor90Importe')}
                      </div>
                    </th>
                  </>
                )}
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
                filteredData.map((row, idx) => {
                  const socClean = cleanSociedadValue(row.sociedad);
                  const isPinned = pinnedSociedades.includes(socClean);
                  const isExpanded = expandedSociedad === socClean;
                  const totPartidas = row.totalPartidas ?? ((row.menor90Partidas || 0) + (row.mayor90Partidas || 0));
                  const totImporte = row.totalImporte ?? ((row.menor90Importe || 0) + (row.mayor90Importe || 0));
                  const kpiVal = typeof row.kpi === 'number' && !isNaN(row.kpi) ? (row.kpi > 10 ? (row.kpi / 10).toFixed(1) : row.kpi.toFixed(1)) : '0.0';
                  const initialLetter = row.contralor ? row.contralor.trim().charAt(0).toUpperCase() : 'C';

                  const m90P = row.menor90Partidas || 0;
                  const pctMenor = totPartidas > 0 ? Math.round((m90P / totPartidas) * 100) : 100;
                  const pctMayor = 100 - pctMenor;

                  return (
                    <React.Fragment key={`${socClean}-${idx}`}>
                      <tr 
                        className={`group hover:bg-rose-50/50 transition-colors cursor-pointer ${
                          isPinned ? 'bg-amber-50/30' : isExpanded ? 'bg-rose-50/30' : ''
                        }`}
                        onClick={() => setExpandedSociedad(isExpanded ? null : socClean)}
                      >
                        {/* Sociedad - Frozen sticky left-0 */}
                        <td className={`py-4 px-4 sticky left-0 z-10 ${isPinned ? 'bg-amber-50/90' : isExpanded ? 'bg-rose-50/90' : 'bg-white group-hover:bg-[#fcf5f7]'} transition-colors w-44 min-w-[176px] max-w-[176px] border-r border-rose-100`}>
                          <div className="flex items-center gap-2.5">
                            <span className="w-2.5 h-2.5 rounded-full bg-[#e60067] shrink-0"></span>
                            <span className="text-base font-black text-slate-900 tracking-tight font-mono">
                              {socClean}
                            </span>
                          </div>
                        </td>

                        {/* Contralor - Frozen sticky left-[176px] */}
                        <td className={`py-4 px-4 sticky left-[176px] z-10 ${isPinned ? 'bg-amber-50/90' : isExpanded ? 'bg-rose-50/90' : 'bg-white group-hover:bg-[#fcf5f7]'} transition-colors w-56 min-w-[224px] max-w-[224px] shadow-[4px_0_8px_-2px_rgba(0,0,0,0.08)] border-r border-rose-200/80`}>
                          <div className="flex items-center gap-2.5">
                            <div className="w-6 h-6 rounded-full bg-[#8A185B] text-white flex items-center justify-center font-black text-[10px] shrink-0 shadow-2xs">
                              {initialLetter}
                            </div>
                            <span className="text-sm font-semibold text-slate-800">
                              {row.contralor || 'Sin Asignar'}
                            </span>
                          </div>
                        </td>

                        {/* N° Cuentas */}
                        <td className="py-4 px-3 text-center">
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-rose-50/80 border border-rose-200/80 font-bold text-slate-800 text-base tabular-nums">
                            {row.noCuentas}
                          </span>
                        </td>

                        {/* KPI con 1 decimal */}
                        <td className="py-4 px-3 text-center">
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-rose-50 border border-rose-200 text-[#8A185B] font-black text-sm tabular-nums shadow-2xs">
                            <span className="w-1.5 h-1.5 rounded-full bg-[#e60067]"></span>
                            <span>{kpiVal}</span>
                          </span>
                        </td>

                        {/* TOTAL (PRIMERA VISTA) */}
                        {(viewMode === 'all' || viewMode === 'mayor90' || viewMode === 'menor90') && (
                          <>
                            <td className="py-4 px-4 text-center font-black text-slate-900 text-base tabular-nums bg-rose-50/30">
                              <FormattedPartidasCount value={totPartidas} />
                            </td>
                            <td className="py-4 px-4 text-right font-black text-slate-900 text-base tabular-nums font-mono bg-rose-50/30">
                              <FormattedAccountingNumber value={totImporte} inThousands={inThousands} highlightNegative={highlightNegatives} />
                            </td>
                          </>
                        )}

                        {/* Barra Visual de Distribución % */}
                        {displayMode === 'visual_bars' && (
                          <td className="py-4 px-3 text-center">
                            <div className="w-full">
                              <div className="h-2 rounded-full bg-slate-100 overflow-hidden flex shadow-2xs">
                                <div className="bg-emerald-500 h-full" style={{ width: `${pctMenor}%` }} title={`< 90d: ${pctMenor}%`} />
                                <div className="bg-amber-500 h-full" style={{ width: `${pctMayor}%` }} title={`> 90d: ${pctMayor}%`} />
                              </div>
                              <span className="text-[10px] font-bold text-slate-400 mt-0.5 block font-mono">
                                {pctMenor}% / {pctMayor}%
                              </span>
                            </div>
                          </td>
                        )}

                        {/* Menor a 90 días */}
                        {(viewMode === 'all' || viewMode === 'menor90') && (
                          <>
                            <td className="py-4 px-3 text-center font-bold text-slate-800 text-base tabular-nums">
                              <FormattedPartidasCount value={row.menor90Partidas} />
                            </td>
                            <td className="py-4 px-3 text-right font-bold text-slate-900 text-base tabular-nums font-mono">
                              <FormattedAccountingNumber value={row.menor90Importe} inThousands={inThousands} highlightNegative={highlightNegatives} />
                            </td>
                          </>
                        )}

                        {/* Mayor a 90 días */}
                        {(viewMode === 'all' || viewMode === 'mayor90') && (
                          <>
                            <td className="py-4 px-3 text-center bg-amber-50/20">
                              {row.mayor90Partidas && row.mayor90Partidas > 0 ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 font-bold text-base tabular-nums">
                                  <FormattedPartidasCount value={row.mayor90Partidas} />
                                </span>
                              ) : (
                                <span className="text-slate-400 font-bold text-base">—</span>
                              )}
                            </td>
                            <td className="py-4 px-3 text-right font-bold text-slate-900 text-base tabular-nums font-mono bg-amber-50/20">
                              <FormattedAccountingNumber value={row.mayor90Importe} inThousands={inThousands} highlightNegative={highlightNegatives} />
                            </td>
                          </>
                        )}
                      </tr>

                      {/* INLINE INSPECTION ACCORDION (Interactive Drawer) */}
                      {isExpanded && (
                        <tr className="bg-rose-50/40 border-y border-rose-200/80">
                          <td colSpan={displayMode === 'visual_bars' ? 11 : 10} className="p-4 sm:p-6">
                            <div className="bg-white rounded-2xl border border-rose-200 p-4 shadow-sm">
                              
                              {/* Header of Drawer */}
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-rose-100 pb-3 mb-3">
                                <div className="flex items-center gap-2">
                                  <span className="w-2.5 h-2.5 rounded-full bg-[#8A185B]"></span>
                                  <h4 className="font-serif font-black text-base text-[#8A185B]">
                                    Inspección Detallada • Sociedad {socClean}
                                  </h4>
                                  <span className="text-xs text-slate-500 font-medium">
                                    ({row.contralor || 'Sin Asignar'})
                                  </span>
                                </div>

                                <div className="flex items-center gap-2">
                                  <button
                                    onClick={(e) => handleCopyRow(row, e)}
                                    className="px-3 py-1.5 rounded-xl bg-slate-50 hover:bg-rose-50 text-slate-700 text-xs font-bold border border-rose-200 flex items-center gap-1.5 cursor-pointer"
                                  >
                                    <Copy className="w-3.5 h-3.5 text-rose-500" />
                                    <span>Copiar Datos</span>
                                  </button>
                                  <button
                                    onClick={() => setExpandedSociedad(null)}
                                    className="px-3 py-1.5 rounded-xl bg-[#8A185B] text-white text-xs font-bold cursor-pointer"
                                  >
                                    Cerrar
                                  </button>
                                </div>
                              </div>

                              {/* Progress bar ratio */}
                              <div className="mb-4 bg-[#fdf9fa] p-3 rounded-xl border border-rose-100">
                                <div className="flex items-center justify-between text-xs font-bold mb-1.5">
                                  <span className="text-emerald-800">
                                    Corriente (&lt; 90 días): {row.menor90Partidas || 0} partidas ({pctMenor}%)
                                  </span>
                                  <span className="text-amber-800">
                                    Vencido (&gt; 90 días): {row.mayor90Partidas || 0} partidas ({pctMayor}%)
                                  </span>
                                </div>
                                <div className="h-3 rounded-full bg-slate-200 overflow-hidden flex">
                                  <div className="bg-emerald-500 h-full" style={{ width: `${pctMenor}%` }} />
                                  <div className="bg-amber-500 h-full" style={{ width: `${pctMayor}%` }} />
                                </div>
                              </div>

                              {/* Associated Raw Records / Accounts */}
                              <div>
                                <div className="text-xs font-black uppercase text-[#8A185B] mb-2 flex items-center justify-between">
                                  <span>Cuentas de Mayor vinculadas a la Sociedad {socClean}:</span>
                                  <span className="text-slate-500 font-normal">
                                    {getSociedadRawRecords(socClean).length} cuentas encontradas
                                  </span>
                                </div>

                                <div className="max-h-52 overflow-y-auto rounded-xl border border-rose-100 divide-y divide-rose-50">
                                  {getSociedadRawRecords(socClean).length === 0 ? (
                                    <div className="py-4 text-center text-xs text-slate-400">
                                      No hay registros individuales detallados en la base para esta sociedad.
                                    </div>
                                  ) : (
                                    getSociedadRawRecords(socClean).map((rec, rIdx) => (
                                      <div key={`rec-row-${rIdx}`} className="p-2.5 flex items-center justify-between text-xs font-mono hover:bg-rose-50/40">
                                        <div className="flex items-center gap-2">
                                          <span className="w-1.5 h-1.5 rounded-full bg-rose-400"></span>
                                          <span className="font-bold text-slate-900">{rec.cuentaMayor}</span>
                                          <span className="text-slate-400 font-sans text-[11px]">• {rec.areaResponsable}</span>
                                          <span className="text-slate-400 font-sans text-[11px]">• {rec.antiguedad}</span>
                                        </div>
                                        <div className="flex items-center gap-4 text-right">
                                          <span className="text-slate-700 font-bold">{rec.partidas} part.</span>
                                          <FormattedAccountingNumber value={rec.sumaTotal} inThousands={inThousands} highlightNegative={highlightNegatives} />
                                        </div>
                                      </div>
                                    ))
                                  )}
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

            {/* Grand Total Row with Corporate Magenta and Accent Styling */}
            <tfoot>
              <tr className="bg-[#8A185B] text-white font-bold border-t-2 border-white/20 divide-x divide-white/20 select-none sticky bottom-0 z-30">
                {/* TOTAL GENERAL - Frozen sticky left-0 */}
                <td className="py-4 px-4 text-left font-serif font-black text-base sm:text-lg tracking-tight text-white uppercase sticky left-0 z-30 bg-[#8A185B] w-44 min-w-[176px] max-w-[176px]">
                  TOTAL GENERAL
                </td>

                {/* Contralores - Frozen sticky left-[176px] */}
                <td className="py-4 px-4 text-left font-bold text-white text-base sticky left-[176px] z-30 bg-[#8A185B] w-56 min-w-[224px] max-w-[224px] shadow-[4px_0_8px_-2px_rgba(0,0,0,0.3)]">
                </td>

                {/* N° Cuentas pill badge */}
                <td className="py-4 px-3 text-center bg-[#8A185B]">
                  <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/15 border border-white/20 text-white font-black text-sm tabular-nums shadow-xs">
                    <Users className="w-4 h-4 text-rose-200" />
                    <span>{activeTotal.noCuentas}</span>
                  </span>
                </td>

                {/* KPI Prominent Amber Badge */}
                <td className="py-4 px-3 text-center bg-[#8A185B]">
                  <span className="inline-flex items-center justify-center px-4 py-1.5 rounded-xl bg-amber-400 text-slate-950 font-black text-base tabular-nums shadow-md">
                    {(activeTotal.kpi > 10 ? activeTotal.kpi / 10 : activeTotal.kpi).toFixed(1)}
                  </span>
                </td>

                {/* TOTAL PARTIDAS E IMPORTES */}
                {(viewMode === 'all' || viewMode === 'mayor90' || viewMode === 'menor90') && (
                  <>
                    <td className="py-4 px-4 text-center font-black text-base tabular-nums text-white bg-[#8A185B]">
                      <FormattedPartidasCount 
                        value={activeTotal.totalPartidas} 
                        className="text-white font-black" 
                        colorClass="text-white" 
                      />
                    </td>
                    <td className="py-4 px-4 text-right font-black text-base tabular-nums font-mono text-white bg-[#8A185B]">
                      <FormattedAccountingNumber 
                        value={activeTotal.totalImporte} 
                        inThousands={inThousands} 
                        negativeColorClass="text-red-300 font-black" 
                        positiveColorClass="text-white font-black" 
                      />
                    </td>
                  </>
                )}

                {/* Visual Bar spacer if active */}
                {displayMode === 'visual_bars' && (
                  <td className="py-4 px-3 text-center text-rose-200 text-xs font-mono bg-[#8A185B]">
                    100%
                  </td>
                )}

                {/* Menor a 90 días */}
                {(viewMode === 'all' || viewMode === 'menor90') && (
                  <>
                    <td className="py-4 px-3 text-center font-black text-base tabular-nums text-white bg-[#8A185B]">
                      <FormattedPartidasCount 
                        value={activeTotal.menor90Partidas} 
                        className="text-white font-black" 
                        colorClass="text-white" 
                      />
                    </td>
                    <td className="py-4 px-3 text-right font-bold text-base tabular-nums font-mono text-white bg-[#8A185B]">
                      <FormattedAccountingNumber 
                        value={activeTotal.menor90Importe} 
                        inThousands={inThousands} 
                        negativeColorClass="text-red-300 font-black" 
                        positiveColorClass="text-white font-black" 
                      />
                    </td>
                  </>
                )}

                {/* Mayor a 90 días */}
                {(viewMode === 'all' || viewMode === 'mayor90') && (
                  <>
                    <td className="py-4 px-3 text-center font-black text-base tabular-nums text-white bg-[#8A185B]">
                      <FormattedPartidasCount 
                        value={activeTotal.mayor90Partidas} 
                        className="text-white font-black" 
                        colorClass="text-white" 
                      />
                    </td>
                    <td className="py-4 px-3 text-right font-bold text-base tabular-nums font-mono text-white bg-[#8A185B]">
                      <FormattedAccountingNumber 
                        value={activeTotal.mayor90Importe} 
                        inThousands={inThousands} 
                        negativeColorClass="text-red-300 font-black" 
                        positiveColorClass="text-white font-black" 
                      />
                    </td>
                  </>
                )}
              </tr>
            </tfoot>
          </table>
        </div>
      )}

      {/* Sub-footer Caption Bar */}
      <div className="px-6 py-3.5 bg-[#fdf9fa] border-t border-rose-200/80 flex items-center justify-end text-xs text-slate-600">
        <div className="font-semibold text-slate-700">
          Mostrando <strong className="text-[#8A185B] font-black">{filteredData.length}</strong> de <strong className="text-slate-900 font-black">{data.length}</strong> sociedades consolidadas
        </div>
      </div>

    </div>
  );
};
