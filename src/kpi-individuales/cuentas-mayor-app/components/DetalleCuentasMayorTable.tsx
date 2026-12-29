import React, { useState, useMemo, useEffect } from 'react';
import { DetalleCuentaMayorRow, ColumnMappingConfig, RawCuentasMayorRecord } from '../types';
import { extractUniqueYearsFromRecords, cleanYearValue, normalizeAntiguedadBucket } from '../utils/excelParser';
import { 
  FormattedAccountingNumber, 
  formatAccountingString, 
  FormattedPartidasCount, 
  formatPartidasString, 
  cleanSociedadValue 
} from './FormattedAmount';
import { AccountDetailDrawer } from './AccountDetailDrawer';
import { CuentasAnalyticsDashboard } from './CuentasAnalyticsDashboard';
import { LiverpoolFilterCard } from './LiverpoolFilterCard';
import { 
  Download, 
  ChevronDown, 
  Check, 
  Search, 
  PlusSquare, 
  MinusSquare, 
  X, 
  RotateCcw, 
  ArrowLeftRight, 
  Coins, 
  Building2, 
  Briefcase, 
  Clock, 
  CreditCard,
  Layers,
  Award,
  Copy,
  Eye,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  AlertTriangle,
  SlidersHorizontal,
  Table as TableIcon,
  ListFilter,
  BarChart3,
  Columns,
  ExternalLink,
  ShieldAlert,
  TrendingDown,
  TrendingUp,
  Sparkles,
  Calendar,
  FileText
} from 'lucide-react';
import { exportDetalleCuentasMayorToPDF } from '../utils/pdfExport';
import * as XLSX from 'xlsx';

interface DetalleCuentasMayorTableProps {
  data: DetalleCuentaMayorRow[];
  total: {
    noPartidas: number;
    importeTotal: number;
  };
  rawRecords?: RawCuentasMayorRecord[];
  mapping?: ColumnMappingConfig;
  onOpenMapping?: () => void;
  inThousands?: boolean;
  highlightNegatives?: boolean;
  selectedSociedades?: string[];
  selectedArea?: string;
}

interface GroupedSociedad {
  sociedad: string;
  totalPartidas: number;
  totalImporte: number;
  areas: {
    areaResponsable: string;
    totalPartidas: number;
    totalImporte: number;
    rows: DetalleCuentaMayorRow[];
  }[];
}

interface GroupedCuenta {
  cuentaMayor: string;
  totalPartidas: number;
  totalImporte: number;
  sociedadesCount: number;
  areasCount: number;
  hasMayor180: boolean;
  rows: DetalleCuentaMayorRow[];
}

const DEFAULT_ANTIGUEDADES = [
  'Menor a 90 días',
  'Menor a 120 días',
  'Menor a 180 días',
  'Mayor a 180 días'
];

type QuickAccountFilter = 
  | 'all' 
  | 'top_importe' 
  | 'has_mayor180' 
  | 'negativos' 
  | 'positivos' 
  | 'high_partidas';

type TableViewMode = 'grouped' | 'flat' | 'analytics' | 'split';
type SortField = 'cuenta' | 'sociedad' | 'area' | 'partidas' | 'importe';
type SortDirection = 'asc' | 'desc';

export const DetalleCuentasMayorTable: React.FC<DetalleCuentasMayorTableProps> = ({
  data,
  total,
  rawRecords = [],
  mapping,
  onOpenMapping,
  inThousands: initialInThousands = true,
  highlightNegatives: initialHighlightNegatives = true,
}) => {
  // Independent display controls
  const [inThousands, setInThousands] = useState<boolean>(initialInThousands);
  const [highlightNegatives, setHighlightNegatives] = useState<boolean>(initialHighlightNegatives);
  const [tableViewMode, setTableViewMode] = useState<TableViewMode>('grouped');
  const [groupBy, setGroupBy] = useState<'cuenta' | 'sociedad'>('cuenta');
  const [copiedToast, setCopiedToast] = useState<string | null>(null);

  // Sorting
  const [sortField, setSortField] = useState<SortField>('cuenta');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');

  // Account Inspection Drawer State
  const [inspectedAccount, setInspectedAccount] = useState<string | null>(null);
  const [inspectedRow, setInspectedRow] = useState<DetalleCuentaMayorRow | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(false);

  // Year & Period filters dynamically extracted from columns AÑO and PERIODO
  const [selectedYear, setSelectedYear] = useState<string>('all');
  const [selectedPeriodos, setSelectedPeriodos] = useState<string[]>([]);

  // Discover available antigüedades from rawRecords
  const availableAntiguedades = useMemo(() => {
    if (rawRecords && rawRecords.length > 0) {
      const distinct = Array.from(new Set(rawRecords.map(r => r.antiguedad).filter(Boolean)));
      if (distinct.length > 0) {
        const order = ['menor a 90', 'menor a 120', 'menor a 180', 'mayor a 180'];
        return distinct.sort((a, b) => {
          const idxA = order.findIndex(o => a.toLowerCase().includes(o));
          const idxB = order.findIndex(o => b.toLowerCase().includes(o));
          if (idxA !== -1 && idxB !== -1) return idxA - idxB;
          return a.localeCompare(b);
        });
      }
    }
    return DEFAULT_ANTIGUEDADES;
  }, [rawRecords]);

  // Helper to test if an antigüedad is "< 90 días"
  const isMenor90 = (val: string) => {
    const v = val.toLowerCase();
    return v.includes('90') && (v.includes('menor') || v.includes('<'));
  };

  // State for selected antigüedades (default to excluding < 90 días)
  const [selectedAntiguedades, setSelectedAntiguedades] = useState<string[]>(() => {
    const without90 = availableAntiguedades.filter(a => !isMenor90(a));
    return without90.length > 0 ? without90 : availableAntiguedades;
  });

  // Whenever new file / rawRecords are uploaded, synchronize selectedAntiguedades
  useEffect(() => {
    const without90 = availableAntiguedades.filter(a => !isMenor90(a));
    setSelectedAntiguedades(without90.length > 0 ? without90 : availableAntiguedades);
  }, [availableAntiguedades]);

  // Multi-select filters for Sociedad, Contralor, Área Responsable and Cuenta de Mayor
  const [selectedSociedades, setSelectedSociedades] = useState<string[]>([]);
  const [selectedContralores, setSelectedContralores] = useState<string[]>([]);
  const [selectedAreas, setSelectedAreas] = useState<string[]>([]);
  const [selectedCuentas, setSelectedCuentas] = useState<string[]>([]);

  // Search inside filter dropdowns
  const [sociedadSearch, setSociedadSearch] = useState<string>('');
  const [areaSearch, setAreaSearch] = useState<string>('');
  const [cuentaSearch, setCuentaSearch] = useState<string>('');

  // Global search & quick account button filter
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [quickAccountFilter, setQuickAccountFilter] = useState<QuickAccountFilter>('all');

  // Collapsed state for individual Cuenta, Sociedad and Área
  const [collapsedCuentas, setCollapsedCuentas] = useState<Record<string, boolean>>({});
  const [collapsedSociedades, setCollapsedSociedades] = useState<Record<string, boolean>>({});
  const [collapsedAreas, setCollapsedAreas] = useState<Record<string, boolean>>({});

  // Filter dropdown menus state
  const [isAntiguedadOpen, setIsAntiguedadOpen] = useState<boolean>(false);
  const [isSociedadFilterOpen, setIsSociedadFilterOpen] = useState<boolean>(false);
  const [isAreaFilterOpen, setIsAreaFilterOpen] = useState<boolean>(false);
  const [isCuentaFilterOpen, setIsCuentaFilterOpen] = useState<boolean>(false);
  const [isYearFilterOpen, setIsYearFilterOpen] = useState<boolean>(false);

  // Column assignment swap toggle
  const [isColumnsSwapped, setIsColumnsSwapped] = useState<boolean>(false);

  // Close all popovers
  const closeAllPopovers = () => {
    setIsAntiguedadOpen(false);
    setIsSociedadFilterOpen(false);
    setIsAreaFilterOpen(false);
    setIsCuentaFilterOpen(false);
    setIsYearFilterOpen(false);
  };

  // Dinámicamente obtener los años disponibles de la columna AÑO en rawRecords
  const availableYears = useMemo(() => {
    return extractUniqueYearsFromRecords(rawRecords);
  }, [rawRecords]);

  useEffect(() => {
    if (selectedYear !== 'all' && !availableYears.includes(selectedYear)) {
      setSelectedYear('all');
    }
  }, [availableYears, selectedYear]);

  // Listas totales del dataset (para no limpiar selecciones activas indebidamente)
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

  // Filtro cruzado unificado sobre registros base
  const matchesRecordFacet = (
    r: RawCuentasMayorRecord,
    exclude?: 'year' | 'periodo' | 'antiguedad' | 'sociedad' | 'contralor' | 'area' | 'cuenta'
  ): boolean => {
    const socClean = cleanSociedadValue(r.sociedad);

    if (exclude !== 'year' && selectedYear !== 'all') {
      const rYear = cleanYearValue(r.ano);
      if (rYear !== selectedYear.trim()) return false;
    }

    if (exclude !== 'periodo' && selectedPeriodos.length > 0 && !selectedPeriodos.includes('all')) {
      const activePeriods = selectedPeriodos.filter((p) => p !== 'all');
      if (r.periodo) {
        const rPeriod = String(r.periodo).trim().toLowerCase();
        const matchesAny = activePeriods.some((sp) => {
          const selPeriod = sp.trim().toLowerCase();
          return rPeriod === selPeriod || rPeriod.includes(selPeriod) || selPeriod.includes(rPeriod);
        });
        if (!matchesAny) return false;
      } else {
        const matchesQ2 = activePeriods.some((sp) => {
          const selUpper = sp.toUpperCase();
          return selUpper === 'Q2' || selUpper === '2Q';
        });
        if (!matchesQ2) return false;
      }
    }

    if (exclude !== 'antiguedad' && selectedAntiguedades.length > 0) {
      const isMatch = selectedAntiguedades.some(sa =>
        sa === r.antiguedad ||
        normalizeAntiguedadBucket(sa) === normalizeAntiguedadBucket(r.antiguedad)
      );
      if (!isMatch) return false;
    }

    if (exclude !== 'sociedad' && selectedSociedades.length > 0 && !selectedSociedades.includes(socClean)) {
      return false;
    }

    if (exclude !== 'contralor' && selectedContralores.length > 0) {
      if (!r.contralor || !selectedContralores.includes(r.contralor)) return false;
    }

    if (exclude !== 'area' && selectedAreas.length > 0 && !selectedAreas.includes(r.areaResponsable)) {
      return false;
    }

    if (exclude !== 'cuenta' && selectedCuentas.length > 0 && !selectedCuentas.includes(r.cuentaMayor)) {
      return false;
    }

    if (searchTerm.trim()) {
      const query = searchTerm.toLowerCase();
      const matchSoc = socClean.toLowerCase().includes(query);
      const matchArea = r.areaResponsable.toLowerCase().includes(query);
      const matchCta = r.cuentaMayor.toLowerCase().includes(query);
      if (!matchSoc && !matchArea && !matchCta) return false;
    }

    return true;
  };

  // Periodos dinámicos acorde a los demás filtros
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
  }, [rawRecords, allDatasetPeriodos, selectedYear, selectedPeriodos, selectedAntiguedades, selectedSociedades, selectedContralores, selectedAreas, selectedCuentas, searchTerm]);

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

  // Sociedades dinámicas acorde a los demás filtros
  const allUniqueSociedades = useMemo(() => {
    const set = new Set<string>(selectedSociedades);
    if (rawRecords && rawRecords.length > 0) {
      rawRecords.forEach(r => {
        if (!matchesRecordFacet(r, 'sociedad')) return;
        const soc = cleanSociedadValue(r.sociedad);
        if (soc) set.add(soc);
      });
    } else {
      data.forEach(d => {
        if (selectedAreas.length > 0 && !selectedAreas.includes(d.areaResponsable)) return;
        if (selectedContralores.length > 0 && (!d.contralor || !selectedContralores.includes(d.contralor))) return;
        const soc = cleanSociedadValue(d.sociedad);
        if (soc) set.add(soc);
      });
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));
  }, [rawRecords, data, selectedYear, selectedPeriodos, selectedAntiguedades, selectedSociedades, selectedContralores, selectedAreas, selectedCuentas, searchTerm]);

  // Contralores dinámicos acorde a los demás filtros
  const allUniqueContralores = useMemo(() => {
    const set = new Set<string>(selectedContralores);
    if (rawRecords && rawRecords.length > 0) {
      rawRecords.forEach(r => {
        if (!matchesRecordFacet(r, 'contralor')) return;
        if (r.contralor) set.add(r.contralor);
      });
    } else {
      data.forEach(d => {
        const soc = cleanSociedadValue(d.sociedad);
        if (selectedSociedades.length > 0 && !selectedSociedades.includes(soc)) return;
        if (selectedAreas.length > 0 && !selectedAreas.includes(d.areaResponsable)) return;
        if (d.contralor) set.add(d.contralor);
      });
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'));
  }, [rawRecords, data, selectedYear, selectedPeriodos, selectedAntiguedades, selectedSociedades, selectedContralores, selectedAreas, selectedCuentas, searchTerm]);

  // Áreas dinámicas acorde a los demás filtros
  const allUniqueAreas = useMemo(() => {
    const set = new Set<string>(selectedAreas);
    if (rawRecords && rawRecords.length > 0) {
      rawRecords.forEach(r => {
        if (!matchesRecordFacet(r, 'area')) return;
        if (r.areaResponsable) set.add(r.areaResponsable);
      });
    } else {
      data.forEach(d => {
        const soc = cleanSociedadValue(d.sociedad);
        if (selectedSociedades.length > 0 && !selectedSociedades.includes(soc)) return;
        if (selectedContralores.length > 0 && (!d.contralor || !selectedContralores.includes(d.contralor))) return;
        if (d.areaResponsable) set.add(d.areaResponsable);
      });
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es'));
  }, [rawRecords, data, selectedYear, selectedPeriodos, selectedAntiguedades, selectedSociedades, selectedContralores, selectedAreas, selectedCuentas, searchTerm]);

  // Cuentas dinámicas acorde a los demás filtros
  const allUniqueCuentas = useMemo(() => {
    const set = new Set<string>(selectedCuentas);
    if (rawRecords && rawRecords.length > 0) {
      rawRecords.forEach(r => {
        if (!matchesRecordFacet(r, 'cuenta')) return;
        if (r.cuentaMayor) set.add(r.cuentaMayor);
      });
    } else {
      data.forEach(d => {
        const soc = cleanSociedadValue(d.sociedad);
        if (selectedSociedades.length > 0 && !selectedSociedades.includes(soc)) return;
        if (selectedContralores.length > 0 && (!d.contralor || !selectedContralores.includes(d.contralor))) return;
        if (selectedAreas.length > 0 && !selectedAreas.includes(d.areaResponsable)) return;
        if (d.cuentaMayor) set.add(d.cuentaMayor);
      });
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));
  }, [rawRecords, data, selectedYear, selectedPeriodos, selectedAntiguedades, selectedSociedades, selectedContralores, selectedAreas, selectedCuentas, searchTerm]);

  // Set of accounts that have > 180 days records
  const accountsWithMayor180 = useMemo(() => {
    if (!rawRecords || rawRecords.length === 0) return new Set<string>();
    const set = new Set<string>();
    rawRecords.forEach(r => {
      const ant = (r.antiguedad || '').toLowerCase();
      if (ant.includes('mayor a 180') || ant.includes('> 180') || ant.includes('mayor a 90')) {
        set.add(r.cuentaMayor);
      }
    });
    return set;
  }, [rawRecords]);

  // Top 8 cuentas con mayor importe absoluto para botones rápidos
  const topCuentasChips = useMemo(() => {
    const cuentaTotals = new Map<string, number>();
    const records = rawRecords && rawRecords.length > 0 ? rawRecords : data.map(d => ({
      cuentaMayor: d.cuentaMayor,
      sumaTotal: d.importeTotal,
    }));
    records.forEach(r => {
      const current = cuentaTotals.get(r.cuentaMayor) || 0;
      cuentaTotals.set(r.cuentaMayor, current + Math.abs(Number(r.sumaTotal) || 0));
    });
    return Array.from(cuentaTotals.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([cta]) => cta);
  }, [rawRecords, data]);

  // Aggregate and filter data dynamically
  const filteredData = useMemo(() => {
    const hasRaw = rawRecords && rawRecords.length > 0;

    if (hasRaw) {
      // 1. Filter raw records
      const filteredRecords = rawRecords.filter(r => matchesRecordFacet(r));

      // 2. Aggregate filtered raw records by Sociedad + Área + Cuenta
      const aggMap = new Map<string, DetalleCuentaMayorRow>();
      filteredRecords.forEach(r => {
        const socClean = cleanSociedadValue(r.sociedad);
        const key = `${socClean}|||${r.areaResponsable}|||${r.cuentaMayor}`;
        if (!aggMap.has(key)) {
          aggMap.set(key, {
            sociedad: socClean,
            areaResponsable: r.areaResponsable,
            cuentaMayor: r.cuentaMayor,
            noPartidas: 0,
            importeTotal: 0,
          });
        }
        const item = aggMap.get(key)!;
        const pVal = isColumnsSwapped ? (Number(r.sumaTotal) || 0) : (Number(r.partidas) || 0);
        const iVal = isColumnsSwapped ? (Number(r.partidas) || 0) : (Number(r.sumaTotal) || 0);
        item.noPartidas += pVal;
        item.importeTotal += iVal;
      });

      let items = Array.from(aggMap.values());

      // Quick Account Button Filters
      if (quickAccountFilter === 'top_importe') {
        items = [...items].sort((a, b) => Math.abs(b.importeTotal) - Math.abs(a.importeTotal)).slice(0, 10);
      } else if (quickAccountFilter === 'has_mayor180') {
        items = items.filter(i => accountsWithMayor180.has(i.cuentaMayor));
      } else if (quickAccountFilter === 'negativos') {
        items = items.filter(i => i.importeTotal < 0);
      } else if (quickAccountFilter === 'positivos') {
        items = items.filter(i => i.importeTotal > 0);
      } else if (quickAccountFilter === 'high_partidas') {
        items = items.filter(i => Math.abs(i.noPartidas) >= 1000);
      }

      // Sort
      return items.sort((a, b) => {
        if (sortField === 'cuenta') {
          return sortDirection === 'asc' 
            ? a.cuentaMayor.localeCompare(b.cuentaMayor, 'es', { numeric: true })
            : b.cuentaMayor.localeCompare(a.cuentaMayor, 'es', { numeric: true });
        }
        if (sortField === 'partidas') {
          return sortDirection === 'asc' ? a.noPartidas - b.noPartidas : b.noPartidas - a.noPartidas;
        }
        if (sortField === 'importe') {
          return sortDirection === 'asc' ? a.importeTotal - b.importeTotal : b.importeTotal - a.importeTotal;
        }
        return (
          a.sociedad.localeCompare(b.sociedad, 'es', { numeric: true }) ||
          a.areaResponsable.localeCompare(b.areaResponsable) ||
          a.cuentaMayor.localeCompare(b.cuentaMayor, 'es', { numeric: true })
        );
      });
    }

    // Direct fallback
    let direct = data.filter(r => {
      const socClean = cleanSociedadValue(r.sociedad);

      // Filtro de Año tomado de la columna AÑO
      if (selectedYear !== 'all' && rawRecords && rawRecords.length > 0) {
        const inYear = rawRecords.some(rec => 
          rec.cuentaMayor === r.cuentaMayor && 
          cleanSociedadValue(rec.sociedad) === socClean &&
          cleanYearValue(rec.ano) === selectedYear.trim()
        );
        if (!inYear) return false;
      }

      // Filtro de Periodo
      if (selectedPeriodos.length > 0 && !selectedPeriodos.includes('all')) {
        const rPeriod = r.periodo ? String(r.periodo).trim().toLowerCase() : 'q2';
        const matchesAny = selectedPeriodos
          .filter((p) => p !== 'all')
          .map((p) => p.trim().toLowerCase())
          .some((selPeriod) => rPeriod === selPeriod || rPeriod.includes(selPeriod) || selPeriod.includes(rPeriod));
        if (!matchesAny) return false;
      }

      if (selectedSociedades.length > 0 && !selectedSociedades.includes(socClean)) return false;
      if (selectedContralores.length > 0 && r.contralor && !selectedContralores.includes(r.contralor)) return false;
      if (selectedAreas.length > 0 && !selectedAreas.includes(r.areaResponsable)) return false;
      if (selectedCuentas.length > 0 && !selectedCuentas.includes(r.cuentaMayor)) return false;

      if (searchTerm.trim()) {
        const query = searchTerm.toLowerCase();
        const matchSoc = socClean.toLowerCase().includes(query);
        const matchArea = r.areaResponsable.toLowerCase().includes(query);
        const matchCta = r.cuentaMayor.toLowerCase().includes(query);
        if (!matchSoc && !matchArea && !matchCta) return false;
      }
      return true;
    }).map(r => ({
      ...r,
      sociedad: cleanSociedadValue(r.sociedad),
      noPartidas: isColumnsSwapped ? r.importeTotal : r.noPartidas,
      importeTotal: isColumnsSwapped ? r.noPartidas : r.importeTotal,
    }));

    if (quickAccountFilter === 'top_importe') {
      direct = [...direct].sort((a, b) => Math.abs(b.importeTotal) - Math.abs(a.importeTotal)).slice(0, 10);
    } else if (quickAccountFilter === 'has_mayor180') {
      direct = direct.filter(i => accountsWithMayor180.has(i.cuentaMayor));
    } else if (quickAccountFilter === 'negativos') {
      direct = direct.filter(i => i.importeTotal < 0);
    } else if (quickAccountFilter === 'positivos') {
      direct = direct.filter(i => i.importeTotal > 0);
    } else if (quickAccountFilter === 'high_partidas') {
      direct = direct.filter(i => Math.abs(i.noPartidas) >= 1000);
    }

    return direct;
  }, [rawRecords, data, selectedYear, selectedPeriodos, selectedAntiguedades, selectedSociedades, selectedContralores, selectedAreas, selectedCuentas, searchTerm, isColumnsSwapped, quickAccountFilter, sortField, sortDirection, accountsWithMayor180]);

  // Max absolute value for relative visual bar calculation
  const maxAbsImporte = useMemo(() => {
    if (filteredData.length === 0) return 1;
    return Math.max(...filteredData.map(d => Math.abs(d.importeTotal)), 1);
  }, [filteredData]);

  // Group by Cuenta de Mayor -> Sociedades / Áreas (ORGANIZADO POR CUENTA - VISTA PRINCIPAL)
  const groupedByCuenta = useMemo(() => {
    const map = new Map<string, DetalleCuentaMayorRow[]>();

    filteredData.forEach(row => {
      if (!map.has(row.cuentaMayor)) {
        map.set(row.cuentaMayor, []);
      }
      map.get(row.cuentaMayor)!.push(row);
    });

    const result: GroupedCuenta[] = [];
    const ctaKeys = Array.from(map.keys()).sort((a, b) => {
      if (sortField === 'cuenta') {
        return sortDirection === 'asc' 
          ? a.localeCompare(b, 'es', { numeric: true })
          : b.localeCompare(a, 'es', { numeric: true });
      }
      return a.localeCompare(b, 'es', { numeric: true });
    });

    ctaKeys.forEach(cta => {
      const rows = map.get(cta)!;
      rows.sort((a, b) => cleanSociedadValue(a.sociedad).localeCompare(cleanSociedadValue(b.sociedad), 'es', { numeric: true }));
      const totalPartidas = rows.reduce((s, r) => s + (Number(r.noPartidas) || 0), 0);
      const totalImporte = rows.reduce((s, r) => s + (Number(r.importeTotal) || 0), 0);
      const socSet = new Set(rows.map(r => cleanSociedadValue(r.sociedad)));
      const areaSet = new Set(rows.map(r => r.areaResponsable));
      const hasMayor180 = accountsWithMayor180.has(cta);

      result.push({
        cuentaMayor: cta,
        totalPartidas,
        totalImporte,
        rows,
        sociedadesCount: socSet.size,
        areasCount: areaSet.size,
        hasMayor180,
      });
    });

    if (sortField === 'partidas') {
      result.sort((a, b) => sortDirection === 'asc' ? a.totalPartidas - b.totalPartidas : b.totalPartidas - a.totalPartidas);
    } else if (sortField === 'importe') {
      result.sort((a, b) => sortDirection === 'asc' ? a.totalImporte - b.totalImporte : b.totalImporte - a.totalImporte);
    }

    return result;
  }, [filteredData, sortField, sortDirection, accountsWithMayor180]);

  // Group by Sociedad -> Área Responsable -> Rows (ORGANIZADO POR SOCIEDAD)
  const groupedData = useMemo(() => {
    const map = new Map<string, Map<string, DetalleCuentaMayorRow[]>>();

    filteredData.forEach(row => {
      const socClean = cleanSociedadValue(row.sociedad);
      if (!map.has(socClean)) {
        map.set(socClean, new Map());
      }
      const areaMap = map.get(socClean)!;
      if (!areaMap.has(row.areaResponsable)) {
        areaMap.set(row.areaResponsable, []);
      }
      areaMap.get(row.areaResponsable)!.push(row);
    });

    const result: GroupedSociedad[] = [];
    const socKeys = Array.from(map.keys()).sort((a, b) => a.localeCompare(b, 'es', { numeric: true }));

    socKeys.forEach(soc => {
      const areaMap = map.get(soc)!;
      const areaKeys = Array.from(areaMap.keys()).sort();

      let socPartidas = 0;
      let socImporte = 0;

      const areas = areaKeys.map(area => {
        const rows = areaMap.get(area)!;
        rows.sort((a, b) => a.cuentaMayor.localeCompare(b.cuentaMayor, 'es', { numeric: true }));
        const aPartidas = rows.reduce((s, r) => s + (Number(r.noPartidas) || 0), 0);
        const aImporte = rows.reduce((s, r) => s + (Number(r.importeTotal) || 0), 0);
        socPartidas += aPartidas;
        socImporte += aImporte;

        return {
          areaResponsable: area,
          totalPartidas: aPartidas,
          totalImporte: aImporte,
          rows,
        };
      });

      result.push({
        sociedad: soc,
        totalPartidas: socPartidas,
        totalImporte: socImporte,
        areas,
      });
    });

    return result;
  }, [filteredData]);

  // Dynamic totals
  const activeTotal = useMemo(() => {
    return {
      noPartidas: filteredData.reduce((s, r) => s + (Number(r.noPartidas) || 0), 0),
      importeTotal: filteredData.reduce((s, r) => s + (Number(r.importeTotal) || 0), 0),
    };
  }, [filteredData]);

  // Active inspected account for Split View (default to the first account if none selected)
  const activeSplitAccount = inspectedAccount || (filteredData.length > 0 ? filteredData[0].cuentaMayor : null);
  const activeSplitRow = inspectedRow || (filteredData.length > 0 ? filteredData[0] : null);

  // Expand / collapse tree handlers (Default collapsed from start)
  const toggleCuenta = (cta: string) => {
    setCollapsedCuentas(prev => ({
      ...prev,
      [cta]: prev[cta] === false ? true : false,
    }));
  };

  const toggleSociedad = (soc: string) => {
    setCollapsedSociedades(prev => ({
      ...prev,
      [soc]: prev[soc] === false ? true : false,
    }));
  };

  const toggleArea = (key: string) => {
    setCollapsedAreas(prev => ({
      ...prev,
      [key]: prev[key] === false ? true : false,
    }));
  };

  const expandAll = () => {
    const nextCta: Record<string, boolean> = {};
    const nextSoc: Record<string, boolean> = {};
    const nextArea: Record<string, boolean> = {};
    filteredData.forEach(d => {
      nextCta[d.cuentaMayor] = false;
      const sc = cleanSociedadValue(d.sociedad);
      nextSoc[sc] = false;
      nextArea[`${sc}-${d.areaResponsable}`] = false;
    });
    setCollapsedCuentas(nextCta);
    setCollapsedSociedades(nextSoc);
    setCollapsedAreas(nextArea);
  };

  const collapseAll = () => {
    setCollapsedCuentas({});
    setCollapsedSociedades({});
    setCollapsedAreas({});
  };

  // Antigüedad helpers
  const isMenor90Excluded = availableAntiguedades.some(isMenor90) && 
    !selectedAntiguedades.some(isMenor90);

  const toggleAntiguedad = (val: string) => {
    if (selectedAntiguedades.includes(val)) {
      setSelectedAntiguedades(selectedAntiguedades.filter(x => x !== val));
    } else {
      setSelectedAntiguedades([...selectedAntiguedades, val]);
    }
  };

  const selectAllAntiguedades = () => {
    setSelectedAntiguedades([...availableAntiguedades]);
  };

  const deselectAllAntiguedades = () => {
    setSelectedAntiguedades([]);
  };

  const excludeMenor90 = () => {
    setSelectedAntiguedades(availableAntiguedades.filter(a => !isMenor90(a)));
  };

  const includeMenor90 = () => {
    const missing = availableAntiguedades.filter(isMenor90);
    setSelectedAntiguedades(Array.from(new Set([...selectedAntiguedades, ...missing])));
  };

  // Multi-select toggle helpers
  const toggleSociedadSelection = (soc: string) => {
    const clean = cleanSociedadValue(soc);
    if (selectedSociedades.includes(clean)) {
      setSelectedSociedades(selectedSociedades.filter(s => s !== clean));
    } else {
      setSelectedSociedades([...selectedSociedades, clean]);
    }
  };

  const toggleAreaSelection = (area: string) => {
    if (selectedAreas.includes(area)) {
      setSelectedAreas(selectedAreas.filter(a => a !== area));
    } else {
      setSelectedAreas([...selectedAreas, area]);
    }
  };

  const toggleCuentaSelection = (cta: string) => {
    if (selectedCuentas.includes(cta)) {
      setSelectedCuentas(selectedCuentas.filter(c => c !== cta));
    } else {
      setSelectedCuentas([...selectedCuentas, cta]);
    }
  };

  // Open inspection drawer
  const handleInspectAccount = (accountNumber: string, row?: DetalleCuentaMayorRow) => {
    setInspectedAccount(accountNumber);
    setInspectedRow(row || filteredData.find(r => r.cuentaMayor === accountNumber) || null);
    if (tableViewMode !== 'split') {
      setIsDrawerOpen(true);
    }
  };

  // Reset all filters
  const resetAllFilters = () => {
    setSelectedYear('all');
    setSelectedPeriodos([]);
    setSelectedAntiguedades(availableAntiguedades.filter(a => !isMenor90(a)));
    setSelectedSociedades([]);
    setSelectedContralores([]);
    setSelectedAreas([]);
    setSelectedCuentas([]);
    setSearchTerm('');
    setSociedadSearch('');
    setAreaSearch('');
    setCuentaSearch('');
    setQuickAccountFilter('all');
    setSortField('cuenta');
    setSortDirection('asc');
  };

  const hasActiveFilters = 
    selectedYear !== 'all' ||
    (selectedPeriodos.length > 0 && !selectedPeriodos.includes('all')) ||
    selectedSociedades.length > 0 ||
    selectedContralores.length > 0 ||
    selectedAreas.length > 0 ||
    selectedCuentas.length > 0 ||
    searchTerm.trim() !== '' ||
    quickAccountFilter !== 'all' ||
    selectedAntiguedades.length !== availableAntiguedades.length;

  const handleExport = () => {
    const exportRows = [
      ...filteredData.map(r => ({
        'Sociedad': cleanSociedadValue(r.sociedad),
        'Área Responsable': r.areaResponsable,
        'Cuenta de Mayor': r.cuentaMayor,
        'Naturaleza': r.importeTotal < 0 ? 'Acreedor' : 'Deudor',
        'Partidas': formatPartidasString(r.noPartidas),
        [`Importe Total ${inThousands ? '($k MXN)' : '($ MXN)'}`]: formatAccountingString(r.importeTotal, { isParensZero: r.isParensZero, inThousands }),
      })),
      {
        'Sociedad': 'Total General',
        'Área Responsable': '',
        'Cuenta de Mayor': '',
        'Naturaleza': 'Consolidado',
        'Partidas': formatPartidasString(activeTotal.noPartidas),
        [`Importe Total ${inThousands ? '($k MXN)' : '($ MXN)'}`]: formatAccountingString(activeTotal.importeTotal, { inThousands }),
      }
    ];

    const ws = XLSX.utils.json_to_sheet(exportRows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Detalle Cuentas de Mayor');
    XLSX.writeFile(wb, `LIVERPOOL_TABLA4_DETALLE_CUENTAS_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const handleExportPDF = () => {
    exportDetalleCuentasMayorToPDF({
      data: filteredData,
      total: activeTotal,
      inThousands,
      selectedYear,
      selectedPeriodo: selectedPeriodos.length === 0 || selectedPeriodos.includes('all') ? 'all' : selectedPeriodos.join(', '),
    });
  };

  const handleCopyTable = () => {
    const header = ['Sociedad', 'Área Responsable', 'Cuenta de Mayor', 'Naturaleza', 'Partidas', `Importe Total ${inThousands ? '($k)' : '($)'}`].join('\t');
    const rows = filteredData.map(r => [
      cleanSociedadValue(r.sociedad),
      r.areaResponsable,
      r.cuentaMayor,
      r.importeTotal < 0 ? 'Acreedor' : 'Deudor',
      formatPartidasString(r.noPartidas),
      formatAccountingString(r.importeTotal, { inThousands })
    ].join('\t'));
    navigator.clipboard.writeText([header, ...rows].join('\n'));
    setCopiedToast('¡Tabla copiada al portapapeles!');
    setTimeout(() => setCopiedToast(null), 2000);
  };

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(prev => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection(field === 'partidas' || field === 'importe' ? 'desc' : 'asc');
    }
  };

  const renderSortIndicator = (field: SortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="w-3.5 h-3.5 text-pink-300 opacity-60 ml-1 inline-block" />;
    }
    return sortDirection === 'asc' 
      ? <ArrowUp className="w-3.5 h-3.5 text-[#E86C1D] font-black ml-1 inline-block" />
      : <ArrowDown className="w-3.5 h-3.5 text-[#E86C1D] font-black ml-1 inline-block" />;
  };

  return (
    <div className="bg-white rounded-3xl shadow-sm border border-rose-200/90 overflow-hidden relative mb-8">
      
      {/* Toast Notifier */}
      {copiedToast && (
        <div className="fixed bottom-6 right-6 z-50 bg-[#8A185B] text-white px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-3 border border-white/20 animate-fade-in">
          <Check className="w-4 h-4 text-emerald-300 stroke-[3]" />
          <span className="text-sm font-bold">{copiedToast}</span>
        </div>
      )}

      {/* Backdrop to close active popovers */}
      {(isAntiguedadOpen || isSociedadFilterOpen || isAreaFilterOpen || isCuentaFilterOpen) && (
        <div 
          className="fixed inset-0 z-20 cursor-default bg-black/10" 
          onClick={closeAllPopovers}
        />
      )}

      {/* Slide-over Account Detail Drawer */}
      <AccountDetailDrawer
        isOpen={isDrawerOpen && tableViewMode !== 'split'}
        onClose={() => setIsDrawerOpen(false)}
        accountNumber={inspectedAccount}
        accountRow={inspectedRow}
        rawRecords={rawRecords}
        inThousands={inThousands}
        highlightNegatives={highlightNegatives}
        onFilterOnlyThisAccount={(cta) => {
          setSelectedCuentas([cta]);
        }}
      />

      {/* Main Executive Banner Header */}
      <div className="bg-gradient-to-r from-[#8A185B] via-[#7D1A56] to-[#661144] text-white px-6 sm:px-8 py-5 flex flex-col gap-4">
        <div>
          <h2 className="text-2xl sm:text-3xl font-bold font-serif text-white tracking-tight">
            Detalle Consolidado de Cuentas de Mayor y Partidas
          </h2>
        </div>

        <div className="flex items-center gap-2.5 flex-wrap">
          
          {/* Botón En Miles ($k) / Pesos ($) */}
          <div className="inline-flex p-1 bg-white/10 rounded-2xl border border-white/20 text-xs">
            <button
              onClick={() => setInThousands(true)}
              className={`px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                inThousands ? 'bg-white text-[#8A185B] shadow-xs' : 'text-white hover:bg-white/10'
              }`}
              title="Mostrar cifras expresadas en miles de pesos ($k)"
            >
              <Coins className="w-3.5 h-3.5" />
              <span>En Miles (K)</span>
            </button>
            <button
              onClick={() => setInThousands(false)}
              className={`px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                !inThousands ? 'bg-white text-[#8A185B] shadow-xs' : 'text-white hover:bg-white/10'
              }`}
              title="Mostrar cifras exactas en pesos ($)"
            >
              <span>Pesos ($)</span>
            </button>
          </div>

          {/* Switcher de 4 Vistas Interactivas */}
          <div className="inline-flex p-1 bg-white/10 rounded-2xl border border-white/20 text-xs">
            <button
              onClick={() => setTableViewMode('grouped')}
              className={`px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                tableViewMode === 'grouped' ? 'bg-white text-[#8A185B] shadow-xs' : 'text-white hover:bg-white/10'
              }`}
              title="Vista jerárquica por Sociedad y Área con barras de impacto"
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Por Grupo</span>
            </button>

            <button
              onClick={() => setTableViewMode('flat')}
              className={`px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                tableViewMode === 'flat' ? 'bg-white text-[#8A185B] shadow-xs' : 'text-white hover:bg-white/10'
              }`}
              title="Lista plana y ranking ordenable por cualquier métrica"
            >
              <TableIcon className="w-3.5 h-3.5" />
              <span>Ranking</span>
            </button>

            <button
              onClick={() => setTableViewMode('analytics')}
              className={`px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                tableViewMode === 'analytics' ? 'bg-white text-[#8A185B] shadow-xs' : 'text-white hover:bg-white/10'
              }`}
              title="Dashboard gráfico interactivo con Recharts"
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Gráficos</span>
            </button>

            <button
              onClick={() => setTableViewMode('split')}
              className={`px-3 py-1.5 rounded-xl font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                tableViewMode === 'split' ? 'bg-white text-[#8A185B] shadow-xs' : 'text-white hover:bg-white/10'
              }`}
              title="Modo pantalla dividida: Tabla a la izquierda e Inspector en vivo a la derecha"
            >
              <Columns className="w-3.5 h-3.5" />
              <span>Dividido</span>
            </button>
          </div>

          {/* Tree controls for grouped view */}
          {tableViewMode === 'grouped' && (
            <div className="flex items-center gap-1 bg-white/10 p-1 rounded-xl border border-white/20 text-xs">
              <button
                onClick={expandAll}
                className="px-2.5 py-1.5 hover:bg-white/10 rounded-lg text-white font-bold transition-colors flex items-center gap-1 cursor-pointer"
                title="Expandir todo"
              >
                <PlusSquare className="w-3.5 h-3.5 text-rose-200" />
                <span>Expandir</span>
              </button>
              <span className="text-white/30">|</span>
              <button
                onClick={collapseAll}
                className="px-2.5 py-1.5 hover:bg-white/10 rounded-lg text-white font-bold transition-colors flex items-center gap-1 cursor-pointer"
                title="Colapsar todo"
              >
                <MinusSquare className="w-3.5 h-3.5 text-rose-200" />
                <span>Colapsar</span>
              </button>
            </div>
          )}

          <button
            onClick={handleCopyTable}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold bg-white/10 hover:bg-white/20 text-white border border-white/25 transition-all cursor-pointer shadow-xs active:scale-98"
            title="Copiar datos al portapapeles"
          >
            <Copy className="w-3.5 h-3.5 text-rose-200" />
            <span>Copiar</span>
          </button>

          <button
            onClick={handleExport}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black bg-white text-[#8A185B] hover:bg-rose-50 transition-all cursor-pointer shadow-md active:scale-98"
            title="Exportar registros a archivo Excel"
          >
            <Download className="w-3.5 h-3.5 text-[#8A185B] stroke-[2.5]" />
            <span>Exportar Excel</span>
          </button>

          <button
            onClick={handleExportPDF}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black bg-rose-50 text-[#8A185B] hover:bg-white transition-all cursor-pointer shadow-md border border-rose-200 active:scale-98"
            title="Descargar esta matriz en formato PDF"
          >
            <FileText className="w-3.5 h-3.5 text-[#8A185B] stroke-[2.5]" />
            <span>Descargar PDF</span>
          </button>
        </div>
      </div>

      {/* SUB-HEADER TOOLBAR: CONTROLES GLOBALES Y ACCIONES */}
      <div className="bg-[#FAF3F6] border-b border-rose-200/80 px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        
        {/* Left: Tree controls & Excluir 90d */}
        <div className="flex items-center gap-2.5 flex-wrap">
          {/* Tree controls for grouped view */}
          {tableViewMode === 'grouped' && (
            <div className="flex items-center gap-1 bg-white px-2 py-1 rounded-xl border border-rose-200/90 text-xs shadow-2xs">
              <button
                onClick={expandAll}
                className="px-2 py-1 text-slate-700 hover:text-[#8A185B] hover:bg-rose-50 rounded-lg font-bold transition-colors flex items-center gap-1 cursor-pointer"
                title="Expandir todos los grupos"
              >
                <PlusSquare className="w-3.5 h-3.5 text-[#8A185B]" />
                <span>Expandir</span>
              </button>
              <span className="text-slate-300">|</span>
              <button
                onClick={collapseAll}
                className="px-2 py-1 text-slate-700 hover:text-[#8A185B] hover:bg-rose-50 rounded-lg font-bold transition-colors flex items-center gap-1 cursor-pointer"
                title="Colapsar todos los grupos"
              >
                <MinusSquare className="w-3.5 h-3.5 text-[#8A185B]" />
                <span>Colapsar</span>
              </button>
            </div>
          )}

          {/* Excluir / Incluir < 90 días botón rápido */}
          <button
            onClick={isMenor90Excluded ? includeMenor90 : excludeMenor90}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer border flex items-center gap-1.5 shadow-2xs ${
              isMenor90Excluded
                ? 'bg-amber-100 text-amber-900 border-amber-300 font-black'
                : 'bg-white hover:bg-rose-50 text-[#8A185B] border-rose-200'
            }`}
            title={isMenor90Excluded ? 'Hacer clic para incluir < 90 días' : 'Hacer clic para excluir < 90 días'}
          >
            <Clock className="w-3.5 h-3.5 text-[#8A185B]" />
            <span>{isMenor90Excluded ? 'Activo: Sin < 90d' : 'Excluir < 90d'}</span>
          </button>
        </div>

        {/* Right: Currency toggles & Reset */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Toggle En Miles / Pesos */}
          <div className="inline-flex items-center bg-white p-1 rounded-xl border border-rose-200/90 text-xs shadow-2xs">
            <button
              onClick={() => setInThousands(true)}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                inThousands ? 'bg-[#8A185B] text-white shadow-xs' : 'text-slate-700 hover:bg-rose-50'
              }`}
            >
              En Miles (K)
            </button>
            <button
              onClick={() => setInThousands(false)}
              className={`px-3 py-1.5 rounded-lg font-bold transition-all cursor-pointer ${
                !inThousands ? 'bg-[#8A185B] text-white shadow-xs' : 'text-slate-700 hover:bg-rose-50'
              }`}
            >
              Pesos ($)
            </button>
          </div>

          {hasActiveFilters && (
            <button
              onClick={resetAllFilters}
              className="text-xs font-black text-[#8A185B] hover:underline flex items-center gap-1 cursor-pointer py-1 px-2.5 bg-white rounded-xl border border-rose-200 shadow-2xs"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Limpiar filtros</span>
            </button>
          )}
        </div>
      </div>

      {/* EXECUTIVE FILTER CARDS (MATCHING CORPORATE DESIGN) */}
      <div className="p-5 bg-white border-b border-rose-100">
        
        {/* Executive Filter Cards: PERIODO, SOCIEDAD, CONTRALOR, ÁREA RESPONSABLE */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          
          {/* Card 1: PERIODO */}
          <LiverpoolFilterCard
            title="PERIODO"
            allLabel="Todos los periodos (acum)"
            allBadge={`${availablePeriodos.length}`}
            options={periodoOptions}
            selected={selectedPeriodos}
            onChange={(vals: string[]) => setSelectedPeriodos(vals)}
            isMultiSelect={true}
          />

          {/* Card 2: SOCIEDAD */}
          <LiverpoolFilterCard
            title="SOCIEDAD"
            allLabel="Todas las Sociedades"
            allBadge={`${allUniqueSociedades.length}`}
            options={allUniqueSociedades.map(s => ({
              value: s,
              label: `Sociedad ${s}`,
              badge: `Soc. ${s}`
            }))}
            selected={selectedSociedades}
            onChange={setSelectedSociedades}
            isMultiSelect={true}
            enableSearch={true}
            searchPlaceholder="Buscar sociedad..."
          />

          {/* Card 3: CONTRALOR */}
          <LiverpoolFilterCard
            title="CONTRALOR"
            allLabel="Todos los Contralores"
            allBadge={`${allUniqueContralores.length}`}
            options={allUniqueContralores.map(c => ({
              value: c,
              label: c
            }))}
            selected={selectedContralores}
            onChange={setSelectedContralores}
            isMultiSelect={true}
            enableSearch={true}
            searchPlaceholder="Buscar contralor..."
          />

          {/* Card 4: ÁREA RESPONSABLE */}
          <LiverpoolFilterCard
            title="ÁREA RESPONSABLE"
            allLabel="Todas las Áreas"
            allBadge={`${allUniqueAreas.length} Áreas`}
            options={allUniqueAreas.map(a => ({
              value: a,
              label: a
            }))}
            selected={selectedAreas}
            onChange={setSelectedAreas}
            isMultiSelect={true}
            enableSearch={true}
            searchPlaceholder="Buscar área..."
          />

        </div>
      </div>

      {/* Ribbon de Mapeo de Columnas (si existe) */}
      {mapping && (
        <div className="px-6 py-2.5 bg-rose-50/70 border-b border-rose-100 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-bold text-[#8A185B]">
              Columnas Conectadas ({mapping.sheetName || 'BASE'}):
            </span>
            <span className="bg-white px-2.5 py-0.5 rounded-lg border border-rose-200 font-mono text-[11px]">
              Año: <strong className="text-slate-900">{mapping.anoCol || 'AÑO'}</strong>
            </span>
            <span className="bg-white px-2.5 py-0.5 rounded-lg border border-rose-200 font-mono text-[11px]">
              Sociedad: <strong className="text-slate-900">{mapping.sociedadCol}</strong>
            </span>
            <span className="bg-white px-2.5 py-0.5 rounded-lg border border-rose-200 font-mono text-[11px]">
              Área: <strong className="text-slate-900">{mapping.areaResponsableCol}</strong>
            </span>
            <span className="bg-white px-2.5 py-0.5 rounded-lg border border-rose-200 font-mono text-[11px]">
              Cuenta: <strong className="text-slate-900">{mapping.cuentaMayorCol}</strong>
            </span>
            <span className="bg-white px-2.5 py-0.5 rounded-lg border border-rose-200 font-mono text-[11px]">
              Partidas: <strong className="text-slate-900">{mapping.partidasCol}</strong>
            </span>
            <span className="bg-white px-2.5 py-0.5 rounded-lg border border-rose-200 font-mono text-[11px]">
              Importe Total: <strong className="text-slate-900">{mapping.sumaTotalCol}</strong>
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsColumnsSwapped(!isColumnsSwapped)}
              className="text-xs font-bold text-[#8A185B] hover:underline flex items-center gap-1 cursor-pointer"
              title="Intercambiar columnas Partidas e Importe"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              <span>Intercambiar Partidas/Importe</span>
            </button>
            {onOpenMapping && (
              <button
                onClick={onOpenMapping}
                className="text-xs font-bold text-slate-600 hover:text-[#8A185B] flex items-center gap-1 cursor-pointer ml-2"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Modificar Mapeo</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* RENDER VIEW ACCORDING TO ACTIVE MODE */}
      {tableViewMode === 'analytics' ? (
        /* VISTA ANALÍTICA CON GRÁFICOS INTERACTIVOS RECHARTS */
        <CuentasAnalyticsDashboard
          data={filteredData}
          rawRecords={rawRecords}
          inThousands={inThousands}
          highlightNegatives={highlightNegatives}
          onSelectAccount={(cta) => handleInspectAccount(cta)}
          onFilterArea={(area) => setSelectedAreas([area])}
        />
      ) : (
        /* VISTAS TABULARES: JERÁRQUICA, PLANA O MODO DIVIDIDO */
        <div className={`w-full ${tableViewMode === 'split' ? 'grid grid-cols-1 lg:grid-cols-12 gap-0 border-t border-rose-100' : ''}`}>
          
          {/* Main Table Column (Full width or 7/12 in Split Mode) */}
          <div className={`overflow-auto max-h-[620px] relative border-b border-rose-100 ${tableViewMode === 'split' ? 'lg:col-span-7 border-r border-rose-200/80' : 'w-full'}`}>
            <table className="w-full border-collapse">
              <colgroup>
                {groupBy === 'cuenta' || tableViewMode === 'flat' ? (
                  <>
                    <col className="w-44 min-w-[170px]" />
                    <col className="w-24 min-w-[96px] max-w-[105px]" />
                    <col className="w-44 min-w-[160px]" />
                    <col className="w-28 min-w-[100px]" />
                    <col className="w-48 min-w-[180px]" />
                    <col className="w-16 min-w-[64px]" />
                  </>
                ) : (
                  <>
                    <col className="w-24 min-w-[96px] max-w-[105px]" />
                    <col className="w-44 min-w-[160px]" />
                    <col className="w-44 min-w-[170px]" />
                    <col className="w-28 min-w-[100px]" />
                    <col className="w-48 min-w-[180px]" />
                    <col className="w-16 min-w-[64px]" />
                  </>
                )}
              </colgroup>
              <thead>
                <tr className="bg-[#8A185B] text-white border-b border-[#7D1A56] divide-x divide-white/20 text-left select-none sticky top-0 z-20 h-12">
                  
                  {/* Column 1: Cuenta de Mayor (en Por Cuenta o Plana) / Sociedad (en Por Sociedad) */}
                  {groupBy === 'cuenta' || tableViewMode === 'flat' ? (
                    <th 
                      onClick={() => handleSort('cuenta')}
                      className="py-3 px-4 text-xs font-bold uppercase tracking-wider text-white cursor-pointer hover:bg-[#7D1A56] transition-colors w-44 min-w-[170px] sticky top-0 bg-[#8A185B]"
                      title="Ordenar por Cuenta de Mayor"
                    >
                      <div className="flex items-center gap-1.5">
                        <CreditCard className="w-3.5 h-3.5 text-pink-200" />
                        <span>CUENTA DE MAYOR</span>
                        {renderSortIndicator('cuenta')}
                      </div>
                    </th>
                  ) : (
                    <th className="py-3 px-4 text-xs font-bold uppercase tracking-wider text-white w-24 min-w-[96px] max-w-[105px] sticky top-0 bg-[#8A185B]">
                      <div className="flex items-center gap-1.5">
                        <Building2 className="w-3.5 h-3.5 text-pink-200" />
                        <span>SOCIEDAD</span>
                      </div>
                    </th>
                  )}

                  {/* Column 2: Sociedad (en Por Cuenta) / Área (en Por Sociedad o Plana) */}
                  {groupBy === 'cuenta' || tableViewMode === 'flat' ? (
                    <th className="py-3 px-4 text-xs font-bold uppercase tracking-wider text-white w-24 min-w-[96px] max-w-[105px] sticky top-0 bg-[#8A185B]">
                      <div className="flex items-center gap-1.5">
                        <Building2 className="w-3.5 h-3.5 text-pink-200" />
                        <span>SOCIEDAD</span>
                      </div>
                    </th>
                  ) : (
                    <th className="py-3 px-4 text-xs font-bold uppercase tracking-wider text-white w-44 min-w-[160px] sticky top-0 bg-[#8A185B]">
                      <div className="flex items-center gap-1.5">
                        <Briefcase className="w-3.5 h-3.5 text-pink-200" />
                        <span>ÁREA RESPONSABLE</span>
                      </div>
                    </th>
                  )}

                  {/* Column 3: Área Responsable (en Por Cuenta) / Cuenta de Mayor (en Por Sociedad) */}
                  {groupBy === 'cuenta' || tableViewMode === 'flat' ? (
                    <th className="py-3 px-4 text-xs font-bold uppercase tracking-wider text-white w-44 min-w-[160px] sticky top-0 bg-[#8A185B]">
                      <div className="flex items-center gap-1.5">
                        <Briefcase className="w-3.5 h-3.5 text-pink-200" />
                        <span>ÁREA RESPONSABLE</span>
                      </div>
                    </th>
                  ) : (
                    <th 
                      onClick={() => handleSort('cuenta')}
                      className="py-3 px-4 text-xs font-bold uppercase tracking-wider text-white cursor-pointer hover:bg-[#7D1A56] transition-colors w-44 min-w-[170px] sticky top-0 bg-[#8A185B]"
                      title="Ordenar por Cuenta de Mayor"
                    >
                      <div className="flex items-center gap-1.5">
                        <CreditCard className="w-3.5 h-3.5 text-pink-200" />
                        <span>CUENTA DE MAYOR</span>
                        {renderSortIndicator('cuenta')}
                      </div>
                    </th>
                  )}

                  {/* Column 4: Partidas */}
                  <th 
                    onClick={() => handleSort('partidas')}
                    className="py-3 px-4 text-xs font-bold uppercase tracking-wider text-white text-right cursor-pointer hover:bg-[#661144] transition-colors bg-[#7D1A56] w-28 min-w-[100px] sticky top-0"
                    title="Ordenar por Partidas"
                  >
                    <div className="flex items-center justify-end gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-pink-200" />
                      <span>PARTIDAS</span>
                      {renderSortIndicator('partidas')}
                    </div>
                  </th>

                  {/* Column 5: Importe Total */}
                  <th 
                    onClick={() => handleSort('importe')}
                    className="py-3 px-4 text-xs font-bold uppercase tracking-wider text-white text-right cursor-pointer hover:bg-[#661144] transition-colors bg-[#7D1A56] w-48 min-w-[180px] sticky top-0"
                    title="Ordenar por Importe Total"
                  >
                    <div className="flex items-center justify-end gap-1.5">
                      <Coins className="w-3.5 h-3.5 text-[#E86C1D]" />
                      <span>IMPORTE TOTAL {inThousands ? '($k MXN)' : '($ MXN)'}</span>
                      {renderSortIndicator('importe')}
                    </div>
                  </th>

                  {/* Column 6: Acciones / Inspección rápida */}
                  <th className="py-3 px-3 text-center text-xs font-bold uppercase tracking-wider text-white w-16 min-w-[64px] sticky top-0 bg-[#8A185B]">
                    <span>DETALLE</span>
                  </th>
                </tr>
              </thead>

              <tbody className="divide-y divide-rose-100/70 bg-white">
                {filteredData.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-12 text-center text-slate-500">
                      <p className="text-base font-bold text-slate-700">No se encontraron cuentas con los filtros seleccionados.</p>
                      <button onClick={resetAllFilters} className="mt-2 text-sm font-black text-[#8A185B] hover:underline cursor-pointer">
                        Restablecer Todos los Filtros
                      </button>
                    </td>
                  </tr>
                ) : tableViewMode === 'flat' ? (
                  /* VISTA PLANA / RANKING ANALÍTICO (ORGANIZADA POR CUENTA) */
                  filteredData.map((row, idx) => {
                    const isSelectedInSplit = tableViewMode === 'split' && activeSplitAccount === row.cuentaMayor;
                    const hasMayor180 = accountsWithMayor180.has(row.cuentaMayor);

                    return (
                      <tr 
                        key={`flat-${row.sociedad}-${row.cuentaMayor}-${idx}`} 
                        onClick={() => handleInspectAccount(row.cuentaMayor, row)}
                        className={`transition-colors cursor-pointer group ${
                          isSelectedInSplit 
                            ? 'bg-rose-100/60 ring-2 ring-[#8A185B]/30' 
                            : 'hover:bg-rose-50/50'
                        }`}
                      >
                        {/* 1. Cuenta de Mayor */}
                        <td className="py-3 px-4 font-mono font-bold text-slate-900 text-sm">
                          <div className="flex items-center gap-2">
                            <span className="px-2.5 py-1 bg-[#fdf9fa] rounded-xl border border-rose-200 font-bold text-sm text-[#8A185B] group-hover:bg-[#8A185B] group-hover:text-white transition-colors">
                              {row.cuentaMayor}
                            </span>
                            {hasMayor180 && (
                              <span className="text-[10px] text-amber-700 font-bold px-1.5 py-0.5 bg-amber-50 rounded border border-amber-200" title="Contiene partidas >180 días">
                                &gt;180d
                              </span>
                            )}
                          </div>
                        </td>

                        {/* 2. Sociedad */}
                        <td className="py-3 px-4 font-mono font-black text-slate-900 text-sm">
                          <div className="flex items-center gap-1.5 truncate">
                            <span className="w-2 h-2 rounded-full bg-[#e60067] shrink-0" />
                            <span className="truncate">{cleanSociedadValue(row.sociedad)}</span>
                          </div>
                        </td>

                        {/* 3. Área Responsable */}
                        <td className="py-3 px-4 font-semibold text-slate-800 text-xs truncate">
                          {row.areaResponsable}
                        </td>

                        {/* 4. Partidas */}
                        <td className="py-3 px-4 text-right font-bold text-slate-900 text-sm tabular-nums bg-rose-50/20">
                          <FormattedPartidasCount value={row.noPartidas} highlightNegative={highlightNegatives} />
                        </td>

                        {/* 5. Importe Total (Sin barras inferiores) */}
                        <td className="py-3 px-4 text-right bg-rose-50/30">
                          <div className="flex items-center justify-end gap-2">
                            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${
                              row.importeTotal < 0 
                                ? 'bg-rose-50 text-rose-800 border-rose-200' 
                                : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            }`}>
                              {row.importeTotal < 0 ? 'Acreedor' : 'Deudor'}
                            </span>
                            <span className="font-mono font-black text-slate-900 text-sm tabular-nums">
                              <FormattedAccountingNumber 
                                value={row.importeTotal} 
                                highlightNegative={highlightNegatives} 
                                inThousands={inThousands} 
                              />
                            </span>
                          </div>
                        </td>

                        {/* 6. Acción */}
                        <td className="py-3 px-3 text-center">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleInspectAccount(row.cuentaMayor, row);
                            }}
                            className="p-1.5 rounded-lg text-slate-400 group-hover:text-[#8A185B] group-hover:bg-rose-100 transition-colors cursor-pointer"
                            title="Ver ficha técnica"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                ) : groupBy === 'cuenta' ? (
                  /* VISTA JERÁRQUICA: ORGANIZADA POR CUENTA DE MAYOR */
                  groupedByCuenta.map((ctaGroup) => {
                    const isCtaCollapsed = collapsedCuentas[ctaGroup.cuentaMayor] !== false;

                    if (isCtaCollapsed) {
                      return (
                        <tr
                          key={`collapsed-cta-${ctaGroup.cuentaMayor}`}
                          className="bg-rose-50/60 hover:bg-rose-100/60 font-bold border-b border-rose-200 transition-colors cursor-pointer"
                          onClick={() => toggleCuenta(ctaGroup.cuentaMayor)}
                        >
                          <td className="py-3.5 px-4 text-left">
                            <div className="flex items-center gap-2">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleCuenta(ctaGroup.cuentaMayor);
                                }}
                                className="p-1 text-[#8A185B] hover:bg-rose-200 rounded-lg cursor-pointer"
                                title="Expandir Cuenta"
                              >
                                <PlusSquare className="w-4 h-4" />
                              </button>
                              <span className="px-2.5 py-1 bg-white rounded-xl border border-rose-300 font-black text-sm text-[#8A185B] font-mono shadow-2xs">
                                {ctaGroup.cuentaMayor}
                              </span>
                              {ctaGroup.hasMayor180 && (
                                <span className="text-[10px] text-amber-800 font-bold px-1.5 py-0.5 bg-amber-50 rounded border border-amber-200">
                                  &gt;180d
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-left text-slate-700 font-bold text-xs truncate">
                            {ctaGroup.sociedadesCount} soc.
                          </td>
                          <td className="py-3.5 px-4 text-left text-slate-500 italic font-semibold text-xs truncate">
                            ({ctaGroup.rows.length} registros)
                          </td>
                          <td className="py-3.5 px-4 text-right font-black text-[#8A185B] text-sm tabular-nums bg-rose-50/40">
                            <FormattedPartidasCount value={ctaGroup.totalPartidas} highlightNegative={highlightNegatives} />
                          </td>
                          <td className="py-3.5 px-4 text-right font-black text-[#8A185B] text-sm tabular-nums font-mono bg-rose-50/60">
                            <FormattedAccountingNumber 
                              value={ctaGroup.totalImporte} 
                              highlightNegative={highlightNegatives} 
                              inThousands={inThousands} 
                            />
                          </td>
                          <td className="py-3.5 px-3 text-center">
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleInspectAccount(ctaGroup.cuentaMayor, ctaGroup.rows[0]);
                              }}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-[#8A185B] hover:bg-rose-100 transition-colors cursor-pointer"
                              title="Ver ficha técnica de cuenta"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    }

                    return (
                      <React.Fragment key={`group-cta-${ctaGroup.cuentaMayor}`}>
                        {/* Parent Row: Cuenta de Mayor Summary */}
                        <tr className="bg-rose-50/50 border-t-2 border-rose-200/90 font-bold select-none">
                          <td className="py-3 px-4 text-left">
                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => toggleCuenta(ctaGroup.cuentaMayor)}
                                className="p-1 text-slate-400 hover:text-[#8A185B] hover:bg-rose-100 rounded-lg cursor-pointer"
                                title="Colapsar Cuenta"
                              >
                                <MinusSquare className="w-4 h-4 text-slate-400 hover:text-[#8A185B]" />
                              </button>
                              <span className="px-2.5 py-1 bg-white rounded-xl border border-rose-300 font-black text-sm text-[#8A185B] font-mono shadow-2xs">
                                {ctaGroup.cuentaMayor}
                              </span>
                              {ctaGroup.hasMayor180 && (
                                <span className="text-[10px] text-amber-800 font-bold px-1.5 py-0.5 bg-amber-50 rounded border border-amber-200">
                                  &gt;180d
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3 px-4 text-left text-xs font-bold text-slate-700 truncate">
                            {ctaGroup.sociedadesCount} soc.
                          </td>
                          <td className="py-3 px-4 text-left text-xs font-semibold text-slate-500 truncate">
                            {ctaGroup.areasCount} {ctaGroup.areasCount === 1 ? 'área' : 'áreas'}
                          </td>
                          <td className="py-3 px-4 text-right font-black text-[#8A185B] text-sm tabular-nums bg-rose-50/40">
                            <FormattedPartidasCount value={ctaGroup.totalPartidas} highlightNegative={highlightNegatives} />
                          </td>
                          <td className="py-3 px-4 text-right font-black text-[#8A185B] text-sm tabular-nums font-mono bg-rose-50/60">
                            <FormattedAccountingNumber 
                              value={ctaGroup.totalImporte} 
                              highlightNegative={highlightNegatives} 
                              inThousands={inThousands} 
                            />
                          </td>
                          <td className="py-3 px-3 text-center">
                            <button
                              onClick={() => handleInspectAccount(ctaGroup.cuentaMayor, ctaGroup.rows[0])}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-[#8A185B] hover:bg-rose-100 transition-colors cursor-pointer"
                              title="Ver ficha técnica de cuenta"
                            >
                              <Eye className="w-4 h-4" />
                            </button>
                          </td>
                        </tr>

                        {/* Child Rows: Desglose por Sociedad y Área Responsable */}
                        {ctaGroup.rows.map((row, rIdx) => {
                          const isSelectedInSplit = tableViewMode === 'split' && activeSplitAccount === row.cuentaMayor;
                          const isLast = rIdx === ctaGroup.rows.length - 1;

                          return (
                            <tr
                              key={`cta-row-${ctaGroup.cuentaMayor}-${row.sociedad}-${row.areaResponsable}-${rIdx}`}
                              onClick={() => handleInspectAccount(row.cuentaMayor, row)}
                              className={`transition-colors cursor-pointer group ${
                                isSelectedInSplit
                                  ? 'bg-rose-100/70 ring-2 ring-[#8A185B]/30'
                                  : 'hover:bg-rose-50/40'
                              } ${isLast ? 'border-b border-rose-200' : 'border-b border-rose-100/60'}`}
                            >
                              <td className="py-2.5 px-4 text-left pl-11 text-xs font-mono text-slate-400">
                                ↳ {row.cuentaMayor}
                              </td>

                              <td className="py-2.5 px-4 text-left font-mono font-black text-slate-900 text-sm">
                                <div className="flex items-center gap-1.5 truncate">
                                  <span className="w-2 h-2 rounded-full bg-[#e60067] shrink-0" />
                                  <span className="truncate">{cleanSociedadValue(row.sociedad)}</span>
                                </div>
                              </td>

                              <td className="py-2.5 px-4 text-left font-semibold text-slate-800 text-xs truncate">
                                {row.areaResponsable}
                              </td>

                              <td className="py-2.5 px-4 text-right font-bold text-slate-900 text-sm tabular-nums bg-rose-50/20">
                                <FormattedPartidasCount value={row.noPartidas} highlightNegative={highlightNegatives} />
                              </td>

                              {/* Importe Total (Sin barras inferiores) */}
                              <td className="py-2.5 px-4 text-right bg-rose-50/30">
                                <div className="flex items-center justify-end gap-2">
                                  <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${
                                    row.importeTotal < 0 
                                      ? 'bg-rose-50 text-rose-800 border-rose-200' 
                                      : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                  }`}>
                                    {row.importeTotal < 0 ? 'Acreedor' : 'Deudor'}
                                  </span>
                                  <span className="font-mono font-black text-slate-900 text-sm tabular-nums">
                                    <FormattedAccountingNumber 
                                      value={row.importeTotal} 
                                      isParensZero={row.isParensZero}
                                      highlightNegative={highlightNegatives} 
                                      inThousands={inThousands}
                                    />
                                  </span>
                                </div>
                              </td>

                              <td className="py-2.5 px-3 text-center">
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleInspectAccount(row.cuentaMayor, row);
                                  }}
                                  className="p-1.5 rounded-lg text-slate-400 group-hover:text-[#8A185B] group-hover:bg-rose-100 transition-colors cursor-pointer"
                                  title="Ver ficha técnica"
                                >
                                  <Eye className="w-4 h-4" />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </React.Fragment>
                    );
                  })
                ) : (
                  /* VISTA JERÁRQUICA: ORGANIZADA POR SOCIEDAD (Sin barras inferiores) */
                  groupedData.map((socGroup) => {
                    const isSocCollapsed = collapsedSociedades[socGroup.sociedad] !== false;

                    if (isSocCollapsed) {
                      return (
                        <tr
                          key={`collapsed-soc-${socGroup.sociedad}`}
                          className="bg-rose-50/60 hover:bg-rose-100/60 font-bold border-b border-rose-200 transition-colors cursor-pointer"
                          onClick={() => toggleSociedad(socGroup.sociedad)}
                        >
                          <td className="py-3.5 px-4 text-left">
                            <div className="flex items-center gap-2">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleSociedad(socGroup.sociedad);
                                }}
                                className="p-1 text-[#8A185B] hover:bg-rose-200 rounded-lg cursor-pointer"
                                title="Expandir Sociedad"
                              >
                                <PlusSquare className="w-4 h-4" />
                              </button>
                              <span className="font-black text-slate-900 text-sm font-mono">
                                {cleanSociedadValue(socGroup.sociedad)}
                              </span>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 text-left text-slate-500 italic font-semibold text-xs truncate">
                            ({socGroup.areas.length} áreas colapsadas)
                          </td>
                          <td className="py-3.5 px-4 text-slate-400 font-normal" />
                          <td className="py-3.5 px-4 text-right font-black text-[#8A185B] text-sm tabular-nums bg-rose-50/40">
                            <FormattedPartidasCount value={socGroup.totalPartidas} highlightNegative={highlightNegatives} />
                          </td>
                          <td className="py-3.5 px-4 text-right font-black text-[#8A185B] text-sm tabular-nums font-mono bg-rose-50/60">
                            <FormattedAccountingNumber 
                              value={socGroup.totalImporte} 
                              highlightNegative={highlightNegatives} 
                              inThousands={inThousands} 
                            />
                          </td>
                          <td className="py-3.5 px-3 text-center" />
                        </tr>
                      );
                    }

                    let isFirstRowOfSoc = true;

                    return socGroup.areas.map((areaGroup, areaIdx) => {
                      const areaKey = `${socGroup.sociedad}-${areaGroup.areaResponsable}`;
                      const isAreaCollapsed = collapsedAreas[areaKey] !== false;
                      const isLastAreaOfSoc = areaIdx === socGroup.areas.length - 1;

                      if (isAreaCollapsed) {
                        const showSoc = isFirstRowOfSoc;
                        if (isFirstRowOfSoc) isFirstRowOfSoc = false;

                        return (
                          <tr
                            key={`collapsed-area-${areaKey}`}
                            className="bg-rose-50/30 hover:bg-rose-50/70 font-semibold border-b border-rose-100 transition-colors"
                          >
                            <td className="py-3.5 px-4 text-left font-black text-slate-900 align-top bg-white select-none">
                              {showSoc && (
                                <div className="flex items-center gap-2">
                                  <button
                                    onClick={() => toggleSociedad(socGroup.sociedad)}
                                    className="p-1 text-slate-400 hover:text-[#8A185B] hover:bg-rose-100 rounded-lg cursor-pointer"
                                    title="Colapsar Sociedad"
                                  >
                                    <MinusSquare className="w-4 h-4 text-slate-400 hover:text-[#8A185B]" />
                                  </button>
                                  <span className="font-black text-slate-900 text-sm font-mono">
                                    {cleanSociedadValue(socGroup.sociedad)}
                                  </span>
                                </div>
                              )}
                            </td>
                            <td className="py-3.5 px-4 text-left">
                              <div className="flex items-center gap-2">
                                <button
                                  onClick={() => toggleArea(areaKey)}
                                  className="p-1 text-[#8A185B] hover:bg-rose-100 rounded-lg cursor-pointer"
                                  title="Expandir Área"
                                >
                                  <PlusSquare className="w-4 h-4" />
                                </button>
                                <span className="font-bold text-slate-800 text-xs">{areaGroup.areaResponsable}</span>
                              </div>
                            </td>
                            <td className="py-3.5 px-4 text-slate-400 italic text-xs font-semibold">
                              ({areaGroup.rows.length} cuentas colapsadas)
                            </td>
                            <td className="py-3.5 px-4 text-right font-black text-slate-900 text-sm tabular-nums bg-rose-50/20">
                              <FormattedPartidasCount value={areaGroup.totalPartidas} highlightNegative={highlightNegatives} />
                            </td>
                            <td className="py-3.5 px-4 text-right font-black text-slate-900 text-sm tabular-nums font-mono bg-rose-50/30">
                              <FormattedAccountingNumber 
                                value={areaGroup.totalImporte} 
                                highlightNegative={highlightNegatives} 
                                inThousands={inThousands} 
                              />
                            </td>
                            <td className="py-3.5 px-3 text-center" />
                          </tr>
                        );
                      }

                      return areaGroup.rows.map((row, rowIdx) => {
                        const showSoc = isFirstRowOfSoc;
                        if (isFirstRowOfSoc) isFirstRowOfSoc = false;

                        const showArea = rowIdx === 0;
                        const isLastRowOfArea = rowIdx === areaGroup.rows.length - 1;
                        const isLastRowOfSocTotal = isLastAreaOfSoc && isLastRowOfArea;
                        const isSelectedInSplit = tableViewMode === 'split' && activeSplitAccount === row.cuentaMayor;
                        const hasMayor180 = accountsWithMayor180.has(row.cuentaMayor);

                        return (
                          <tr
                            key={`${socGroup.sociedad}-${areaGroup.areaResponsable}-${row.cuentaMayor}-${rowIdx}`}
                            onClick={() => handleInspectAccount(row.cuentaMayor, row)}
                            className={`transition-colors cursor-pointer group ${
                              isSelectedInSplit
                                ? 'bg-rose-100/70 ring-2 ring-[#8A185B]/30'
                                : 'hover:bg-rose-50/40'
                            } ${
                              isLastRowOfSocTotal 
                                ? 'border-b-2 border-rose-300' 
                                : isLastRowOfArea 
                                  ? 'border-b border-rose-200' 
                                  : 'border-b border-rose-100/60'
                            }`}
                          >
                            {/* 1. Sociedad */}
                            <td className="py-3 px-4 text-left font-black text-slate-900 align-top bg-white select-none w-36">
                              {showSoc && (
                                <div className="flex items-center gap-2">
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      toggleSociedad(socGroup.sociedad);
                                    }}
                                    className="p-1 text-slate-400 hover:text-[#8A185B] hover:bg-rose-100 rounded-lg cursor-pointer"
                                    title="Colapsar Sociedad"
                                  >
                                    <MinusSquare className="w-4 h-4 text-slate-400 hover:text-[#8A185B]" />
                                  </button>
                                  <span className="font-black text-slate-900 text-sm font-mono">
                                    {cleanSociedadValue(socGroup.sociedad)}
                                  </span>
                                </div>
                              )}
                            </td>

                            {/* 2. Área Responsable */}
                            <td className="py-3 px-4 text-left font-semibold text-slate-800 align-top bg-white select-none w-48 text-xs">
                              {showArea && (
                                <div className="flex items-center gap-2">
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      toggleArea(areaKey);
                                    }}
                                    className="p-1 text-slate-400 hover:text-[#8A185B] hover:bg-rose-100 rounded-lg cursor-pointer"
                                    title="Colapsar Área"
                                  >
                                    <MinusSquare className="w-4 h-4 text-slate-400 hover:text-[#8A185B]" />
                                  </button>
                                  <span className="font-bold text-slate-800">{areaGroup.areaResponsable}</span>
                                </div>
                              )}
                            </td>

                            {/* 3. Cuenta de Mayor */}
                            <td className="py-3 px-4 text-left font-mono text-slate-900 align-top w-52">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="inline-block px-2.5 py-1 bg-[#fdf9fa] rounded-xl border border-rose-200 font-bold text-sm text-[#8A185B] shadow-2xs group-hover:bg-[#8A185B] group-hover:text-white transition-colors">
                                  {row.cuentaMayor}
                                </span>
                                {hasMayor180 && (
                                  <span className="text-[10px] text-amber-800 font-bold px-1.5 py-0.5 bg-amber-50 rounded border border-amber-200 flex items-center gap-0.5" title="Partidas con más de 180 días de antigüedad">
                                    <Clock className="w-3 h-3 text-amber-600" />
                                    <span>&gt;180d</span>
                                  </span>
                                )}
                              </div>
                            </td>

                            {/* 4. Partidas */}
                            <td className="py-3 px-4 text-right font-bold text-slate-900 text-sm tabular-nums align-top bg-rose-50/20 w-36">
                              <FormattedPartidasCount value={row.noPartidas} highlightNegative={highlightNegatives} />
                            </td>

                            {/* 5. Importe Total (Sin barras inferiores) */}
                            <td className="py-3 px-4 text-right align-top bg-rose-50/30">
                              <div className="flex items-center justify-end gap-2">
                                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${
                                  row.importeTotal < 0 
                                    ? 'bg-rose-50 text-rose-800 border-rose-200' 
                                    : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                }`}>
                                  {row.importeTotal < 0 ? 'Acreedor' : 'Deudor'}
                                </span>
                                <span className="font-mono font-black text-slate-900 text-sm tabular-nums">
                                  <FormattedAccountingNumber 
                                    value={row.importeTotal} 
                                    isParensZero={row.isParensZero}
                                    highlightNegative={highlightNegatives} 
                                    inThousands={inThousands}
                                  />
                                </span>
                              </div>
                            </td>

                            {/* 6. Inspect Action Icon */}
                            <td className="py-3 px-3 text-center align-top">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleInspectAccount(row.cuentaMayor, row);
                                }}
                                className="p-1.5 rounded-lg text-slate-400 group-hover:text-[#8A185B] group-hover:bg-rose-100 transition-colors cursor-pointer"
                                title="Ver ficha técnica de cuenta"
                              >
                                <Eye className="w-4 h-4" />
                              </button>
                            </td>
                          </tr>
                        );
                      });
                    });
                  })
                )}
              </tbody>

              {/* Grand Total Row in Corporate Magenta */}
              <tfoot>
                <tr className="bg-[#8A185B] text-white font-bold border-t-2 border-white/20 divide-x divide-white/20 select-none sticky bottom-0 z-20">
                  <td className="py-4 px-4 text-left bg-[#8A185B]">
                    <div className="flex items-center gap-2">
                      <Award className="w-5 h-5 text-amber-400" />
                      <span className="font-serif font-black text-sm tracking-tight text-white uppercase">
                        TOTAL
                      </span>
                    </div>
                  </td>
                  <td className="py-4 px-4 text-left text-xs font-bold text-rose-100 truncate bg-[#8A185B]">
                    ({filteredData.length.toLocaleString('es-MX')} cuentas)
                  </td>
                  <td className="py-4 px-4 text-left text-xs font-semibold text-rose-200 truncate bg-[#8A185B]">
                    Consolidado
                  </td>
                  <td className="py-4 px-4 text-right font-black text-sm tabular-nums text-white bg-[#7D1A56]">
                    <FormattedPartidasCount 
                      value={activeTotal.noPartidas} 
                      highlightNegative={false} 
                      className="text-white font-black"
                      colorClass="text-white"
                    />
                  </td>
                  <td className="py-4 px-4 text-right font-black text-sm tabular-nums font-mono text-white bg-[#7D1A56]">
                    <FormattedAccountingNumber 
                      value={activeTotal.importeTotal} 
                      negativeColorClass="text-red-300 font-black"
                      positiveColorClass="text-white font-black"
                      inThousands={inThousands}
                    />
                  </td>
                  <td className="py-4 px-3 text-center bg-[#7D1A56]">
                    <span className="text-amber-300 text-xs">●</span>
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Sticky Live Inspector Panel in Split Mode */}
          {tableViewMode === 'split' && (
            <div className="lg:col-span-5 bg-[#FAF5F7]/30 p-5 overflow-y-auto max-h-[800px] space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-rose-200">
                <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-[#8A185B]">
                  <Sparkles className="w-4 h-4 text-amber-500" />
                  <span>Inspector de Cuenta en Vivo</span>
                </div>
                <span className="text-[11px] text-slate-500">Selección activa</span>
              </div>

              {activeSplitAccount ? (
                <div className="space-y-4">
                  <div className="bg-white p-4 rounded-2xl border border-rose-200 shadow-2xs">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-500 uppercase">Cuenta de Mayor</span>
                      <button
                        onClick={() => {
                          navigator.clipboard.writeText(activeSplitAccount);
                          setCopiedToast('¡Cuenta copiada!');
                          setTimeout(() => setCopiedToast(null), 2000);
                        }}
                        className="text-xs font-bold text-[#8A185B] hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copiar</span>
                      </button>
                    </div>
                    <div className="text-2xl font-black font-mono text-slate-900 mt-1">
                      {activeSplitAccount}
                    </div>
                    <div className="flex items-center gap-2 mt-2 text-xs font-semibold">
                      <span className="px-2 py-0.5 rounded bg-rose-50 text-[#8A185B] border border-rose-200">
                        Soc. {activeSplitRow?.sociedad}
                      </span>
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                        {activeSplitRow?.areaResponsable}
                      </span>
                    </div>
                  </div>

                  {/* Financial Metrics */}
                  <div className="grid grid-cols-2 gap-3">
                    <div className="bg-white p-3.5 rounded-2xl border border-rose-200 shadow-2xs">
                      <span className="text-[11px] font-bold text-[#8A185B] uppercase block">Importe</span>
                      <div className="text-lg font-black font-mono mt-0.5">
                        <FormattedAccountingNumber 
                          value={activeSplitRow?.importeTotal} 
                          inThousands={inThousands} 
                          highlightNegative={highlightNegatives}
                        />
                      </div>
                      <span className="text-[10px] text-slate-500 mt-1 block">
                        {activeSplitRow && activeSplitRow.importeTotal < 0 ? 'Saldo Acreedor' : 'Saldo Deudor'}
                      </span>
                    </div>

                    <div className="bg-white p-3.5 rounded-2xl border border-rose-200 shadow-2xs">
                      <span className="text-[11px] font-bold text-[#8A185B] uppercase block">Partidas</span>
                      <div className="text-lg font-black font-mono mt-0.5">
                        <FormattedPartidasCount 
                          value={activeSplitRow?.noPartidas} 
                          highlightNegative={highlightNegatives}
                        />
                      </div>
                      <span className="text-[10px] text-slate-500 mt-1 block">
                        Movimientos
                      </span>
                    </div>
                  </div>

                  {/* Button to open full drawer */}
                  <button
                    onClick={() => {
                      setInspectedAccount(activeSplitAccount);
                      setInspectedRow(activeSplitRow);
                      setIsDrawerOpen(true);
                    }}
                    className="w-full py-2.5 px-4 rounded-xl text-xs font-bold bg-[#8A185B] text-white hover:bg-[#60002c] transition-colors cursor-pointer flex items-center justify-center gap-2 shadow-xs"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>Abrir Ficha Técnica Completa con Gráficos</span>
                  </button>
                </div>
              ) : (
                <div className="text-center py-12 text-slate-400 text-xs">
                  Haz clic en cualquier cuenta para ver su ficha en vivo.
                </div>
              )}
            </div>
          )}

        </div>
      )}

      {/* Sub-footer Caption Bar matching User's Exact Corporate Design */}
      <div className="px-6 py-3.5 bg-[#fdf9fa] border-t border-rose-200/80 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-600 gap-2">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-emerald-500" />
          <span>
            Mostrando detalle contable por <strong className="text-slate-800">Sociedad, Área Responsable y Cuenta de Mayor</strong>.
          </span>
        </div>
        <div className="font-semibold text-slate-700">
          Total de <strong className="text-[#8A185B] font-black">{filteredData.length}</strong> cuentas activas con <strong className="text-slate-900 font-black">{activeTotal.noPartidas.toLocaleString('es-MX')}</strong> partidas
        </div>
      </div>

    </div>
  );
};
