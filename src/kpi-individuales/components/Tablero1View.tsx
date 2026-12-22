import React, { useState, useMemo, useRef, useEffect } from 'react';
import { 
  Building2, 
  Search, 
  ChevronLeft, 
  ChevronRight, 
  Filter, 
  Users,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  X,
  RotateCcw,
  ChevronDown,
  Check,
  CalendarClock,
  ArrowLeftRight,
  BookOpen,
  LayoutDashboard,
  ArrowLeft,
  ShieldCheck,
  HelpCircle,
  ExternalLink,
  Link2,
  Receipt,
  FileSpreadsheet,
  LogIn,
  RefreshCw,
  CreditCard,
  Package,
  Building,
  Layers,
} from 'lucide-react';
import { LIGADO_SOCIEDADES_DATA, LigadoSociedadRow } from '../data/ligadoContElectData';
import { RegistroControl } from '../types';
import { CarteraCreditoReport } from './CarteraCreditoReport';
import { InventarioCtoVtasReport } from './InventarioCtoVtasReport';
import { ProveedoresReport } from './ProveedoresReport';
import { ConcIngMercaderiasReport } from './ConcIngMercaderiasReport';
import { ReportIndex, RUBROS_KPI, RubroItem } from './ReportIndex';
import { IvaReport } from './IvaReport';
import { IsrReport } from './IsrReport';
import { AclaracionesView } from './AclaracionesView';
import { CurrencyUnitToggle } from './CurrencyUnitToggle';
import { getKpiSemaforo } from '../utils/kpiFormatters';
import { PdfExportButton } from './PdfExportButton';
import { useKpiDatabase } from '../context/KpiDatabaseContext';
import { useOperativosSheets } from '../hooks/useOperativosSheets';
import type { IsrPeriodOverrideData, IvaPeriodOverrideData } from '../types/kpiDatabase';
import InterempresasApp from '../interempresas-app/App';
import AsociadosApp from '../asociados-app/App';
import ImssApp from '../imss-app/App';
import CuentasMayorApp from '../cuentas-mayor-app/App';

const PAGOS_ANTICIPADOS_EXTERNAL_URL = 'https://ais-pre-inegkwqupwyroibmrvcnql-19967028807.us-west1.run.app/';

export type DashboardTab = 'indice' | 'iva' | 'isr' | 'interempresas' | 'asociados' | 'cuentas-mayor' | 'imss' | 'aclaraciones';

interface Tablero1ViewProps {
  selectedArea: string;
  onSelectArea: (area: string) => void;
  data?: RegistroControl[];
  onImportClick?: () => void;
  isCustomData?: boolean;
  onResetData?: () => void;
}

export const Tablero1View: React.FC<Tablero1ViewProps> = ({
  selectedArea,
  onSelectArea,
}) => {
  const { dbState } = useKpiDatabase();
  const {
    credito,
    proveedores,
    ligado,
    mercaderias,
    isSyncing: isSyncingOperativos,
    needsAuth: needsOperativosAuth,
    syncError: operativosSyncError,
    refreshFromSheets: refreshOperativosFromSheets,
    connectGoogleAndSync: connectOperativosGoogle,
  } = useOperativosSheets(true);

  // Normalizador de texto para búsquedas y comparaciones sin acentos
  const normalize = (str: string) =>
    str.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();

  const isRowActive = (areaName: string) => {
    if (!selectedArea) return false;
    const normSelected = normalize(selectedArea);
    const normArea = normalize(areaName);
    return normArea.includes(normSelected) || normSelected.includes(normArea);
  };

  // Datos de la Matriz de Desempeño KPI de Ligado Contabilidad Electrónica (dinámicos desde Google Sheets o respaldo local)
  const sociedadRows: LigadoSociedadRow[] = useMemo(() => {
    if (ligado?.rows?.length) {
      return ligado.rows;
    }
    return LIGADO_SOCIEDADES_DATA;
  }, [ligado]);

  const activeQuarters: string[] = useMemo(() => {
    if (ligado?.quarters?.length) {
      return ligado.quarters;
    }
    return ['Q1', 'Q2'];
  }, [ligado]);

  const getRowQuarterValue = (row: LigadoSociedadRow, q: string): number | null => {
    if (row.quarters && q in row.quarters) {
      const val = row.quarters[q];
      return typeof val === 'number' && Number.isFinite(val) ? val : null;
    }
    if (q === 'Q1') return typeof row.q1 === 'number' && Number.isFinite(row.q1) ? row.q1 : null;
    if (q === 'Q2') return typeof row.q2 === 'number' && Number.isFinite(row.q2) ? row.q2 : null;
    return null;
  };

  // Estados de filtros y búsqueda
  const [sociedadSearch, setSociedadSearch] = useState('');
  const [selectedContralores, setSelectedContralores] = useState<string[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [showAllRows, setShowAllRows] = useState(true);
  const pageSize = 15;

  const handleToggleContralor = (contralorName: string) => {
    setSelectedContralores((prev) =>
      prev.includes(contralorName)
        ? prev.filter((c) => c !== contralorName)
        : [...prev, contralorName]
    );
    setCurrentPage(1);
  };

  const handleSelectAllContralores = () => {
    setSelectedContralores([]);
    setCurrentPage(1);
  };

  // Estados de dropdowns interactivos en los encabezados
  const [isAreaDropdownOpen, setIsAreaDropdownOpen] = useState(false);
  const [isContralorDropdownOpen, setIsContralorDropdownOpen] = useState(false);
  const [isTopContralorDropdownOpen, setIsTopContralorDropdownOpen] = useState(false);
  const [isSociedadDropdownOpen, setIsSociedadDropdownOpen] = useState(false);
  const [selectedSociedades, setSelectedSociedades] = useState<string[]>([]);
  const [sociedadFilterSearch, setSociedadFilterSearch] = useState('');
  const areaDropdownRef = useRef<HTMLDivElement>(null);
  const contralorDropdownRef = useRef<HTMLDivElement>(null);
  const topContralorRef = useRef<HTMLDivElement>(null);
  const sociedadDropdownRef = useRef<HTMLDivElement>(null);

  // Configuración de liga para el botón "Ver detalle" de Ligado Contabilidad Electrónica
  const [ligadoDriveUrl, setLigadoDriveUrl] = useState<string>(() => {
    try {
      return localStorage.getItem('ligado_contabilidad_drive_url') || '';
    } catch {
      return '';
    }
  });
  const [isLigadoModalOpen, setIsLigadoModalOpen] = useState<boolean>(false);
  const [inputLigadoUrl, setInputLigadoUrl] = useState<string>(ligadoDriveUrl);
  const [ligadoSaveSuccess, setLigadoSaveSuccess] = useState<boolean>(false);

  const handleOpenLigadoDetail = () => {
    if (ligadoDriveUrl && (ligadoDriveUrl.startsWith('http://') || ligadoDriveUrl.startsWith('https://'))) {
      window.open(ligadoDriveUrl, '_blank', 'noopener,noreferrer');
    } else {
      setInputLigadoUrl(ligadoDriveUrl);
      setLigadoSaveSuccess(false);
      setIsLigadoModalOpen(true);
    }
  };

  const handleSaveLigadoUrl = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputLigadoUrl.trim();
    try {
      localStorage.setItem('ligado_contabilidad_drive_url', trimmed);
    } catch {
      // ignore
    }
    setLigadoDriveUrl(trimmed);
    setLigadoSaveSuccess(true);
    setTimeout(() => {
      setLigadoSaveSuccess(false);
      setIsLigadoModalOpen(false);
    }, 1200);
  };

  // Cerrar dropdowns al hacer clic fuera
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (areaDropdownRef.current && !areaDropdownRef.current.contains(target)) {
        setIsAreaDropdownOpen(false);
      }
      if (contralorDropdownRef.current && !contralorDropdownRef.current.contains(target)) {
        setIsContralorDropdownOpen(false);
      }
      if (topContralorRef.current && !topContralorRef.current.contains(target)) {
        setIsTopContralorDropdownOpen(false);
      }
      if (sociedadDropdownRef.current && !sociedadDropdownRef.current.contains(target)) {
        setIsSociedadDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Ordenamiento interactivo por columna (incluye columnas Q dinámicas)
  type SortField = 'sociedad' | 'areaResponsable' | 'contralorResponsable' | 'kpiGlobal' | `q:${string}`;
  type SortDirection = 'asc' | 'desc';
  const [sortField, setSortField] = useState<SortField>('sociedad');
  const [sortDirection, setSortDirection] = useState<SortDirection>('asc');

  // Listado único de Áreas Responsables con conteo
  const availableAreaList = useMemo(() => {
    const counts: Record<string, number> = {};
    sociedadRows.forEach((s) => {
      const a = (s.areaResponsable || '').trim();
      counts[a] = (counts[a] || 0) + 1;
    });
    return Object.entries(counts)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [sociedadRows]);

  // Listado único de Contralores con conteo
  const availableContralorList = useMemo(() => {
    const counts: Record<string, number> = {};
    sociedadRows.forEach((s) => {
      const c = (s.contralorResponsable || '').trim();
      counts[c] = (counts[c] || 0) + 1;
    });
    return Object.entries(counts)
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [sociedadRows]);

  const handleToggleSociedad = (sociedad: string) => {
    setSelectedSociedades((prev) => {
      if (prev.includes(sociedad)) {
        return prev.filter((s) => s !== sociedad);
      }
      return [...prev, sociedad];
    });
    setCurrentPage(1);
  };

  const handleSelectAllSociedades = () => {
    setSelectedSociedades([]);
    setCurrentPage(1);
  };

  // Filtrado y ordenamiento de sociedades
  const filteredSociedades = useMemo(() => {
    let list = [...sociedadRows];

    if (selectedArea) {
      list = list.filter((r) => isRowActive(r.areaResponsable));
    }

    if (selectedContralores.length > 0) {
      list = list.filter((r) =>
        selectedContralores.some(
          (c) => normalize(r.contralorResponsable) === normalize(c)
        )
      );
    }

    if (selectedSociedades.length > 0) {
      list = list.filter((r) => selectedSociedades.includes(r.sociedad));
    }

    if (sociedadSearch.trim()) {
      const q = normalize(sociedadSearch);
      list = list.filter(
        (r) =>
          normalize(r.sociedad).includes(q) ||
          normalize(r.areaResponsable).includes(q) ||
          normalize(r.contralorResponsable).includes(q)
      );
    }

    list.sort((a, b) => {
      let res = 0;
      if (sortField === 'sociedad') {
        res = a.sociedad.localeCompare(b.sociedad);
      } else if (sortField === 'areaResponsable') {
        res = a.areaResponsable.localeCompare(b.areaResponsable);
      } else if (sortField === 'contralorResponsable') {
        res = a.contralorResponsable.localeCompare(b.contralorResponsable);
      } else if (sortField.startsWith('q:')) {
        const qKey = sortField.slice(2);
        const valA = getRowQuarterValue(a, qKey) ?? -1;
        const valB = getRowQuarterValue(b, qKey) ?? -1;
        res = valA - valB;
      } else if (sortField === 'kpiGlobal') {
        res = a.kpiGlobal - b.kpiGlobal;
      }
      return sortDirection === 'asc' ? res : -res;
    });

    return list;
  }, [sociedadRows, selectedArea, selectedContralores, selectedSociedades, sociedadSearch, sortField, sortDirection]);

  const totalPages = Math.max(1, Math.ceil(filteredSociedades.length / pageSize));
  const paginatedSociedades = showAllRows
    ? filteredSociedades
    : filteredSociedades.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  // Cálculo de promedio general del conjunto filtrado (soporta Q dinámicos)
  const promedioGeneral = useMemo(() => {
    const dataset = filteredSociedades.length > 0 ? filteredSociedades : sociedadRows;
    const quartersAvg: Record<string, number | null> = {};
    for (const q of activeQuarters) {
      const vals = dataset
        .map((row) => getRowQuarterValue(row, q))
        .filter((v): v is number => v !== null && Number.isFinite(v));
      quartersAvg[q] =
        vals.length > 0
          ? Number((vals.reduce((acc, v) => acc + v, 0) / vals.length).toFixed(2))
          : null;
    }
    const kpiAvg =
      dataset.length > 0
        ? Number((dataset.reduce((a, b) => a + b.kpiGlobal, 0) / dataset.length).toFixed(2))
        : 0;
    return {
      quarters: quartersAvg,
      kpiGlobal: kpiAvg,
    };
  }, [filteredSociedades, sociedadRows, activeQuarters]);

  // Formato para mostrar calificaciones con 1 decimal (ej. 3.0, 2.9, 1.0) idéntico a Excel
  const formatScore = (val: number): string => {
    return val.toFixed(1);
  };

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection(
        field === 'sociedad' || field === 'areaResponsable' || field === 'contralorResponsable'
          ? 'asc'
          : 'desc'
      );
    }
  };

  const renderSortIcon = (field: SortField) => {
    if (sortField !== field) {
      return <ArrowUpDown className="w-3.5 h-3.5 opacity-40 ml-1 inline shrink-0" />;
    }
    return sortDirection === 'asc' ? (
      <ArrowUp className="w-3.5 h-3.5 text-pink-200 ml-1 inline shrink-0" />
    ) : (
      <ArrowDown className="w-3.5 h-3.5 text-pink-200 ml-1 inline shrink-0" />
    );
  };

  const handleResetAllFilters = () => {
    onSelectArea('');
    setSelectedContralores([]);
    setSelectedSociedades([]);
    setSociedadSearch('');
    setCurrentPage(1);
  };

  const hasActiveFilters = Boolean(
    selectedArea ||
    selectedContralores.length > 0 ||
    selectedSociedades.length > 0 ||
    sociedadSearch.trim()
  );

  // Estado de pestañas superiores: Índice General + 4 Pestañas Adicionales
  const [activeDashboardTab, setActiveDashboardTab] = useState<DashboardTab>('indice');

  // Estado compartido de los rubros del índice (para numeración cronológica dinámica)
  const [indexRubros, setIndexRubros] = useState<RubroItem[]>(RUBROS_KPI);

  const liveIndexRubros = useMemo(() => {
    const ivaAcum = dbState.kpis['rubro-iva']?.periods?.acumulado as IvaPeriodOverrideData | undefined;
    const liveIvaKpi = ivaAcum?.contralorTotal?.kpi ?? ivaAcum?.sociedadTotal?.kpi ?? ivaAcum?.meta?.kpiSummary;

    const isrAcum = dbState.kpis['rubro-isr']?.periods?.acumulado as IsrPeriodOverrideData | undefined;
    const liveIsrKpi = isrAcum?.kpi ?? isrAcum?.contralorTotal?.kpi ?? isrAcum?.sociedadTotal?.kpi ?? isrAcum?.meta?.kpiSummary;

    return indexRubros.map((r) => {
      if (r.id === 'rubro-cartera-credito' && credito) {
        return {
          ...r,
          kpi: Number.isFinite(credito.kpiGlobal) ? credito.kpiGlobal : r.kpi,
        };
      }
      if (r.id === 'rubro-proveedores' && proveedores) {
        return {
          ...r,
          kpi: Number.isFinite(proveedores.kpiGlobal) ? proveedores.kpiGlobal : r.kpi,
        };
      }
      if (r.id === 'rubro-iva') {
        return {
          ...r,
          kpi: typeof liveIvaKpi === 'number' && Number.isFinite(liveIvaKpi) ? liveIvaKpi : 0,
        };
      }
      if (r.id === 'rubro-isr') {
        return {
          ...r,
          kpi: typeof liveIsrKpi === 'number' && Number.isFinite(liveIsrKpi) ? liveIsrKpi : 0,
        };
      }
      if (r.id === 'rubro-ligado-cont-elect' && ligado) {
        return {
          ...r,
          kpi: Number.isFinite(ligado.kpiGlobal) ? ligado.kpiGlobal : r.kpi,
        };
      }
      if (r.id === 'rubro-conc-ing-mercaderias' && mercaderias) {
        return {
          ...r,
          kpi: Number.isFinite(mercaderias.metadata?.kpiGlobal) ? mercaderias.metadata.kpiGlobal : r.kpi,
        };
      }
      return r;
    });
  }, [indexRubros, dbState.kpis, credito, proveedores, ligado, mercaderias]);

  const getRubroNumber = (id: string, fallback: number): number => {
    const found = liveIndexRubros.find((r) => r.id === id);
    return found ? found.numero : fallback;
  };

  const totalRubrosCount = liveIndexRubros.length;
  const ligadoNumber = getRubroNumber('rubro-ligado-cont-elect', 11);

  // Detección de scroll para el inmovilizador superior
  const [isScrolled, setIsScrolled] = useState(false);
  const [activeQuickRubroId, setActiveQuickRubroId] = useState<string | null>(null);
  const stickyHeaderRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const onScroll = () => {
      setIsScrolled(window.scrollY > 80);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const selectDashboardTab = (tab: DashboardTab, scrollTop = false) => {
    setActiveQuickRubroId(null);
    setActiveDashboardTab(tab);
    if (scrollTop) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleGoToIndice = () => {
    selectDashboardTab('indice', true);
  };

  const handleScrollToRubro = (id: string) => {
    const switchingFromOtherTab = activeDashboardTab !== 'indice';
    setActiveQuickRubroId(id);
    if (switchingFromOtherTab) {
      setActiveDashboardTab('indice');
    }
    setTimeout(() => {
      const el = document.getElementById(id);
      if (el) {
        const measuredHeaderHeight = stickyHeaderRef.current?.offsetHeight ?? 110;
        const headerOffset = measuredHeaderHeight + 12;
        const elementPosition = el.getBoundingClientRect().top;
        const offsetPosition = elementPosition + window.pageYOffset - headerOffset;
        window.scrollTo({
          top: Math.max(0, offsetPosition),
          behavior: 'smooth',
        });
        el.classList.add('ring-4', 'ring-[#8A185B]', 'shadow-2xl', 'transition-all', 'duration-500');
        setTimeout(() => {
          el.classList.remove('ring-4', 'ring-[#8A185B]', 'shadow-2xl');
        }, 2500);
      }
    }, switchingFromOtherTab ? 80 : 0);
  };

  return (
    <div className="space-y-6" id="tablero-1-container">
      {/* ========================================================================= */}
      {/* ========================================================================= */}
      {/* BARRA SUPERIOR INMOVILIZADORA DE PESTAÑAS (STICKY TOP EN FLUJO NORMAL)     */}
      {/* Se mantiene visible al hacer scroll sin tapar tableros, modales ni datos   */}
      {/* ========================================================================= */}
      <header
        ref={stickyHeaderRef}
        className="sticky top-0 z-50 bg-white/95 backdrop-blur-md border-b-2 border-slate-200 shadow-md text-slate-800 -mt-6 -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8 py-2 mb-4 transition-all"
      >
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
          {/* Bloque con accesos rápidos a todos los KPIs individuales */}
          <div className="flex items-center gap-1.5 flex-wrap">
            {/* Pestaña: Índice General */}
            <button
              type="button"
              onClick={handleGoToIndice}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:px-3 rounded-xl text-xs font-black transition-all cursor-pointer shadow-xs relative ${
                activeDashboardTab === 'indice' && !activeQuickRubroId
                  ? 'bg-[#8A185B] text-white shadow-md scale-[1.02] border-b-[3px] border-b-[#E86C1D]'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-[#8A185B] border border-slate-200'
              }`}
              title="Ir al Índice General"
            >
              <LayoutDashboard className={`w-3.5 h-3.5 ${activeDashboardTab === 'indice' && !activeQuickRubroId ? 'text-amber-300' : 'text-slate-500'}`} />
              <span>Índice General</span>
            </button>

            <span className="w-px h-5 bg-slate-300 mx-0.5 hidden sm:inline" />

            {/* 1. Cartera de Crédito */}
            <button
              type="button"
              onClick={() => handleScrollToRubro('rubro-cartera-credito')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:px-3 rounded-xl text-xs font-black transition-all cursor-pointer shadow-xs relative ${
                activeDashboardTab === 'indice' && activeQuickRubroId === 'rubro-cartera-credito'
                  ? 'bg-[#8A185B] text-white shadow-md scale-[1.02] border-b-[3px] border-b-[#E86C1D]'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-[#8A185B] border border-slate-200'
              }`}
              title="Ir a 1. Cartera de Crédito"
            >
              <CreditCard className={`w-3.5 h-3.5 ${activeDashboardTab === 'indice' && activeQuickRubroId === 'rubro-cartera-credito' ? 'text-amber-300' : 'text-sky-600'}`} />
              <span>{getRubroNumber('rubro-cartera-credito', 1)}. Cartera de Crédito</span>
            </button>

            {/* 2. Inventario / Costo de Ventas */}
            <button
              type="button"
              onClick={() => handleScrollToRubro('rubro-inventario-cto-vtas')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:px-3 rounded-xl text-xs font-black transition-all cursor-pointer shadow-xs relative ${
                activeDashboardTab === 'indice' && activeQuickRubroId === 'rubro-inventario-cto-vtas'
                  ? 'bg-[#8A185B] text-white shadow-md scale-[1.02] border-b-[3px] border-b-[#E86C1D]'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-[#8A185B] border border-slate-200'
              }`}
              title="Ir a 2. Inventario / Costo de Ventas"
            >
              <Package className={`w-3.5 h-3.5 ${activeDashboardTab === 'indice' && activeQuickRubroId === 'rubro-inventario-cto-vtas' ? 'text-amber-300' : 'text-orange-600'}`} />
              <span>{getRubroNumber('rubro-inventario-cto-vtas', 2)}. Inventario / Costo</span>
            </button>

            {/* 3. Proveedores */}
            <button
              type="button"
              onClick={() => handleScrollToRubro('rubro-proveedores')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:px-3 rounded-xl text-xs font-black transition-all cursor-pointer shadow-xs relative ${
                activeDashboardTab === 'indice' && activeQuickRubroId === 'rubro-proveedores'
                  ? 'bg-[#8A185B] text-white shadow-md scale-[1.02] border-b-[3px] border-b-[#E86C1D]'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-[#8A185B] border border-slate-200'
              }`}
              title="Ir a 3. Proveedores"
            >
              <Building className={`w-3.5 h-3.5 ${activeDashboardTab === 'indice' && activeQuickRubroId === 'rubro-proveedores' ? 'text-amber-300' : 'text-cyan-600'}`} />
              <span>{getRubroNumber('rubro-proveedores', 3)}. Proveedores</span>
            </button>

            {/* 4. IVA */}
            <button
              type="button"
              onClick={() => selectDashboardTab('iva', true)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:px-3 rounded-xl text-xs font-black transition-all cursor-pointer shadow-xs relative ${
                activeDashboardTab === 'iva'
                  ? 'bg-[#8A185B] text-white shadow-md scale-[1.02] border-b-[3px] border-b-[#E86C1D]'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-[#8A185B] border border-slate-200'
              }`}
              title="Pestaña: 4. IVA"
            >
              <Receipt className={`w-3.5 h-3.5 ${activeDashboardTab === 'iva' ? 'text-amber-300' : 'text-rose-600'}`} />
              <span>{getRubroNumber('rubro-iva', 4)}. IVA</span>
            </button>

            {/* 5. ISR */}
            <button
              type="button"
              onClick={() => selectDashboardTab('isr', true)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:px-3 rounded-xl text-xs font-black transition-all cursor-pointer shadow-xs relative ${
                activeDashboardTab === 'isr'
                  ? 'bg-[#8A185B] text-white shadow-md scale-[1.02] border-b-[3px] border-b-[#E86C1D]'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-[#8A185B] border border-slate-200'
              }`}
              title="Pestaña: 5. ISR"
            >
              <FileSpreadsheet className={`w-3.5 h-3.5 ${activeDashboardTab === 'isr' ? 'text-amber-300' : 'text-indigo-600'}`} />
              <span>{getRubroNumber('rubro-isr', 5)}. ISR</span>
            </button>

            {/* 6. IMSS, SAR E INFONAVIT */}
            <button
              type="button"
              onClick={() => selectDashboardTab('imss', true)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:px-3 rounded-xl text-xs font-black transition-all cursor-pointer shadow-xs relative ${
                activeDashboardTab === 'imss'
                  ? 'bg-[#8A185B] text-white shadow-md scale-[1.02] border-b-[3px] border-b-[#E86C1D]'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-[#8A185B] border border-slate-200'
              }`}
              title="Pestaña: 6. IMSS, SAR E INFONAVIT"
            >
              <ShieldCheck className={`w-3.5 h-3.5 ${activeDashboardTab === 'imss' ? 'text-amber-300' : 'text-teal-600'}`} />
              <span>{getRubroNumber('rubro-imss', 6)}. IMSS, SAR E INFONAVIT</span>
            </button>

            {/* 7. Pagos Anticipados (abre en otra ventana) */}
            <a
              href={PAGOS_ANTICIPADOS_EXTERNAL_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:px-3 rounded-xl text-xs font-black transition-all cursor-pointer shadow-xs relative bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-[#8A185B] border border-slate-200"
              title="Abrir 7. Pagos Anticipados en otra ventana"
            >
              <CalendarClock className="w-3.5 h-3.5 text-amber-600" />
              <span>{getRubroNumber('rubro-pagos-anticipados', 7)}. Pagos Anticipados</span>
              <ExternalLink className="w-3 h-3 text-slate-400" />
            </a>

            {/* 8. Interempresas */}
            <button
              type="button"
              onClick={() => selectDashboardTab('interempresas', true)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:px-3 rounded-xl text-xs font-black transition-all cursor-pointer shadow-xs relative ${
                activeDashboardTab === 'interempresas'
                  ? 'bg-[#8A185B] text-white shadow-md scale-[1.02] border-b-[3px] border-b-[#E86C1D]'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-[#8A185B] border border-slate-200'
              }`}
              title="Pestaña: 8. Interempresas"
            >
              <ArrowLeftRight className={`w-3.5 h-3.5 ${activeDashboardTab === 'interempresas' ? 'text-amber-300' : 'text-[#8A185B]'}`} />
              <span>{getRubroNumber('rubro-intercompanias', 8)}. Interempresas</span>
            </button>

            {/* 9. Asociados */}
            <button
              type="button"
              onClick={() => selectDashboardTab('asociados', true)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:px-3 rounded-xl text-xs font-black transition-all cursor-pointer shadow-xs relative ${
                activeDashboardTab === 'asociados'
                  ? 'bg-[#8A185B] text-white shadow-md scale-[1.02] border-b-[3px] border-b-[#E86C1D]'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-[#8A185B] border border-slate-200'
              }`}
              title="Pestaña: 9. Asociados"
            >
              <Users className={`w-3.5 h-3.5 ${activeDashboardTab === 'asociados' ? 'text-amber-300' : 'text-emerald-600'}`} />
              <span>{getRubroNumber('rubro-asociados', 9)}. Asociados</span>
            </button>

            {/* 10. Cuentas de Mayor */}
            <button
              type="button"
              onClick={() => selectDashboardTab('cuentas-mayor', true)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:px-3 rounded-xl text-xs font-black transition-all cursor-pointer shadow-xs relative ${
                activeDashboardTab === 'cuentas-mayor'
                  ? 'bg-[#8A185B] text-white shadow-md scale-[1.02] border-b-[3px] border-b-[#E86C1D]'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-[#8A185B] border border-slate-200'
              }`}
              title="Pestaña: 10. Cuentas de Mayor"
            >
              <BookOpen className={`w-3.5 h-3.5 ${activeDashboardTab === 'cuentas-mayor' ? 'text-amber-300' : 'text-blue-600'}`} />
              <span>{getRubroNumber('rubro-cuentas-mayor', 10)}. Cuentas de Mayor</span>
            </button>

            {/* 11. Ligado Contabilidad Electrónica */}
            <button
              type="button"
              onClick={() => handleScrollToRubro('rubro-ligado-cont-elect')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:px-3 rounded-xl text-xs font-black transition-all cursor-pointer shadow-xs relative ${
                activeDashboardTab === 'indice' && activeQuickRubroId === 'rubro-ligado-cont-elect'
                  ? 'bg-[#8A185B] text-white shadow-md scale-[1.02] border-b-[3px] border-b-[#E86C1D]'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-[#8A185B] border border-slate-200'
              }`}
              title="Ir a 11. Ligado Contabilidad Electrónica"
            >
              <Link2 className={`w-3.5 h-3.5 ${activeDashboardTab === 'indice' && activeQuickRubroId === 'rubro-ligado-cont-elect' ? 'text-amber-300' : 'text-fuchsia-600'}`} />
              <span>{getRubroNumber('rubro-ligado-cont-elect', 11)}. Ligado Cont. Elect.</span>
            </button>

            {/* 12. Conciliación de Ingresos Mercaderías */}
            <button
              type="button"
              onClick={() => handleScrollToRubro('rubro-conc-ing-mercaderias')}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:px-3 rounded-xl text-xs font-black transition-all cursor-pointer shadow-xs relative ${
                activeDashboardTab === 'indice' && activeQuickRubroId === 'rubro-conc-ing-mercaderias'
                  ? 'bg-[#8A185B] text-white shadow-md scale-[1.02] border-b-[3px] border-b-[#E86C1D]'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-[#8A185B] border border-slate-200'
              }`}
              title="Ir a 12. Conciliación de Ingresos Mercaderías"
            >
              <Layers className={`w-3.5 h-3.5 ${activeDashboardTab === 'indice' && activeQuickRubroId === 'rubro-conc-ing-mercaderias' ? 'text-amber-300' : 'text-lime-600'}`} />
              <span>{getRubroNumber('rubro-conc-ing-mercaderias', 12)}. Ingresos Mercaderías</span>
            </button>

            {/* Aclaraciones */}
            <button
              type="button"
              onClick={() => selectDashboardTab('aclaraciones', true)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:px-3 rounded-xl text-xs font-black transition-all cursor-pointer shadow-xs relative ${
                activeDashboardTab === 'aclaraciones'
                  ? 'bg-[#8A185B] text-white shadow-md scale-[1.02] border-b-[3px] border-b-[#E86C1D]'
                  : 'bg-slate-100 hover:bg-slate-200 text-slate-700 hover:text-[#8A185B] border border-slate-200'
              }`}
              title="Pestaña: Aclaraciones"
            >
              <HelpCircle className={`w-3.5 h-3.5 ${activeDashboardTab === 'aclaraciones' ? 'text-amber-300' : 'text-purple-600'}`} />
              <span>Aclaraciones</span>
            </button>
          </div>

          {/* Botones de acción derecha */}
          <div className="flex items-center gap-2 shrink-0">
            {activeDashboardTab !== 'indice' ? (
              <button
                type="button"
                onClick={handleGoToIndice}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:px-3 rounded-xl text-xs font-black text-[#8A185B] bg-pink-50 hover:bg-pink-100 border border-pink-200 border-b-2 border-b-[#E86C1D] transition-all cursor-pointer shadow-xs active:scale-95"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Volver al Índice General</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setActiveQuickRubroId(null);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 sm:px-3 rounded-xl text-xs font-black text-white bg-[#E86C1D] hover:bg-[#d45f17] border border-amber-600 transition-all cursor-pointer shadow-xs active:scale-95"
                title="Subir al inicio del Índice"
              >
                <ArrowUp className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Subir al Índice</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Vistas de las Pestañas Adicionales */}
      {activeDashboardTab === 'iva' && (
        <section className="animate-in fade-in duration-200 space-y-3">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setActiveDashboardTab('indice')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black bg-white hover:bg-pink-50 text-[#8A185B] border border-pink-200 shadow-2xs transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Volver al Índice General</span>
            </button>
          </div>
          <IvaReport
            rubroNumero={getRubroNumber('rubro-iva', 4)}
            totalRubros={totalRubrosCount}
            onVolver={() => setActiveDashboardTab('indice')}
          />
        </section>
      )}

      {activeDashboardTab === 'isr' && (
        <section className="animate-in fade-in duration-200 space-y-3">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setActiveDashboardTab('indice')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black bg-white hover:bg-pink-50 text-[#8A185B] border border-pink-200 shadow-2xs transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Volver al Índice General</span>
            </button>
          </div>
          <IsrReport
            rubroNumero={getRubroNumber('rubro-isr', 5)}
            totalRubros={totalRubrosCount}
            onVolver={() => setActiveDashboardTab('indice')}
          />
        </section>
      )}

      {activeDashboardTab === 'imss' && (
        <section className="animate-in fade-in duration-200 space-y-3">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setActiveDashboardTab('indice')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black bg-white hover:bg-pink-50 text-[#8A185B] border border-pink-200 shadow-2xs transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Volver al Índice General</span>
            </button>
          </div>
          <ImssApp />
        </section>
      )}

      {activeDashboardTab === 'interempresas' && (
        <section className="animate-in fade-in duration-200 space-y-3">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setActiveDashboardTab('indice')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black bg-white hover:bg-pink-50 text-[#8A185B] border border-pink-200 shadow-2xs transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Volver al Índice General</span>
            </button>
          </div>
          <InterempresasApp />
        </section>
      )}

      {activeDashboardTab === 'asociados' && (
        <section className="animate-in fade-in duration-200 space-y-3">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setActiveDashboardTab('indice')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black bg-white hover:bg-pink-50 text-[#8A185B] border border-pink-200 shadow-2xs transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Volver al Índice General</span>
            </button>
          </div>
          <AsociadosApp />
        </section>
      )}

      {activeDashboardTab === 'cuentas-mayor' && (
        <section className="animate-in fade-in duration-200 space-y-3">
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => setActiveDashboardTab('indice')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black bg-white hover:bg-pink-50 text-[#8A185B] border border-pink-200 shadow-2xs transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Volver al Índice General</span>
            </button>
          </div>
          <CuentasMayorApp />
        </section>
      )}

      {/* Pestaña: Aclaraciones con lista de todos los rubros KPIS y despliegue de contralores y calificaciones */}
      {activeDashboardTab === 'aclaraciones' && (
        <section className="animate-in fade-in duration-200">
          <AclaracionesView
            onVolver={() => setActiveDashboardTab('indice')}
            onSelectRubroDirecto={(rubroId) => {
              setActiveDashboardTab('indice');
              setTimeout(() => {
                handleScrollToRubro(rubroId);
              }, 100);
            }}
          />
        </section>
      )}

      {/* Vista principal: Índice General y Reportes */}
      {activeDashboardTab === 'indice' && (
        <>
          {/* ========================================================================= */}
          {/* ÍNDICE MODERNO GENERAL (Color Liverpool #7D1B53, Playfair Display 36px)   */}
          {/* ========================================================================= */}
          <ReportIndex
            onSelectRubro={handleScrollToRubro}
            rubros={liveIndexRubros}
            onChangeRubros={setIndexRubros}
            onSelectSpecialTab={(tab) => setActiveDashboardTab(tab)}
          />

      {/* ========================================================================= */}
      {/* RUBRO 1: CARTERA DE CREDITO                                               */}
      {/* ========================================================================= */}
      <CarteraCreditoReport
        rubroNumero={getRubroNumber('rubro-cartera-credito', 1)}
        totalRubros={totalRubrosCount}
      />

      {/* ========================================================================= */}
      {/* RUBRO 2: INVENTARIO / COSTO DE VENTAS                                     */}
      {/* ========================================================================= */}
      <InventarioCtoVtasReport
        rubroNumero={getRubroNumber('rubro-inventario-cto-vtas', 2)}
        totalRubros={totalRubrosCount}
      />

      {/* ========================================================================= */}
      {/* RUBRO 3: PROVEEDORES                                                      */}
      {/* ========================================================================= */}
      <ProveedoresReport
        rubroNumero={getRubroNumber('rubro-proveedores', 3)}
        totalRubros={totalRubrosCount}
      />

      {/* ========================================================================= */}
      {/* RUBRO 4: IVA                                                              */}
      {/* ========================================================================= */}
      <IvaReport
        rubroNumero={getRubroNumber('rubro-iva', 4)}
        totalRubros={totalRubrosCount}
      />

      {/* ========================================================================= */}
      {/* RUBRO 5: ISR                                                              */}
      {/* ========================================================================= */}
      <IsrReport
        rubroNumero={getRubroNumber('rubro-isr', 5)}
        totalRubros={totalRubrosCount}
      />

      {/* ========================================================================= */}
      {/* RUBRO: LIGADO CONTABILIDAD ELECTRÓNICA                                    */}
      {/* ========================================================================= */}
      <section id="rubro-ligado-cont-elect" className="scroll-mt-28 space-y-6">
        {/* Banner de Identificación del Rubro Ligado Contabilidad Electrónica */}
        <div className="px-6 py-4 bg-gradient-to-r from-[#8A185B] via-[#7D1A56] to-[#661144] text-white border-2 border-[#E86C1D] rounded-2xl flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shadow-md">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-xl bg-[#661144] text-white flex items-center justify-center font-black text-xl shadow-md border-2 border-white/40 shrink-0">
              {ligadoNumber}
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-black text-white uppercase tracking-wide">
                KPI LIGADO CONTABILIDAD ELECTRÓNICA
              </h2>
            </div>
          </div>
          <div className="flex items-center gap-3 self-start sm:self-auto flex-wrap">
            {needsOperativosAuth ? (
              <button
                type="button"
                onClick={connectOperativosGoogle}
                disabled={isSyncingOperativos}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black bg-amber-400 hover:bg-amber-300 text-slate-900 border border-amber-200 transition-all shadow-2xs cursor-pointer disabled:opacity-60"
              >
                <LogIn className="w-3.5 h-3.5" />
                {isSyncingOperativos ? 'Conectando...' : 'Conectar Google Sheets'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void refreshOperativosFromSheets()}
                disabled={isSyncingOperativos}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black bg-white/15 hover:bg-white/25 text-white border border-white/30 transition-all shadow-2xs cursor-pointer disabled:opacity-60"
                title="Actualizar Ligado desde Google Sheets (hoja LIGADO)"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isSyncingOperativos ? 'animate-spin' : ''}`} />
                {isSyncingOperativos ? 'Sincronizando...' : 'Actualizar Sheets'}
              </button>
            )}

            {/* Botón Ver detalle y añadir liga (Ligado Contabilidad) */}
            <div className="inline-flex items-center gap-1.5 p-0.5">
              <button
                type="button"
                id="btn-ver-detalle-ligado-banner"
                onClick={handleOpenLigadoDetail}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full text-xs sm:text-sm font-extrabold text-white bg-[#8A185B] hover:bg-[#721049] shadow-xs hover:shadow-md transition-all cursor-pointer active:scale-95"
                title={
                  ligadoDriveUrl
                    ? `Abrir detalle: ${ligadoDriveUrl}`
                    : 'Hacer clic para añadir o abrir la liga de detalle'
                }
              >
                <ExternalLink className="w-4 h-4" />
                <span>Ver detalle</span>
              </button>

              <button
                type="button"
                id="btn-configurar-liga-ligado-banner"
                onClick={() => {
                  setInputLigadoUrl(ligadoDriveUrl);
                  setLigadoSaveSuccess(false);
                  setIsLigadoModalOpen(true);
                }}
                className="w-9 h-9 rounded-2xl border-2 border-pink-300 bg-white hover:bg-pink-50 text-[#8A185B] flex items-center justify-center transition-all cursor-pointer shadow-2xs hover:shadow-xs active:scale-95 shrink-0"
                title="Añadir o configurar liga de detalle"
                aria-label="Añadir liga de detalle"
              >
                <Link2 className="w-4 h-4 text-[#8A185B]" />
              </button>
            </div>

            <PdfExportButton
              elementId="rubro-ligado-cont-elect"
              title="KPI LIGADO CONTABILIDAD ELECTRÓNICA"
              kpiSubtitle={`Matriz de Desempeño (${sociedadRows.length} Sociedades)`}
              periodo={activeQuarters.join(' - ')}
              filename="Liverpool_KPI_Ligado_Contabilidad_Direccion"
            />

            <button
              type="button"
              onClick={() => handleScrollToRubro('reporte-indice-general')}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-black bg-white/15 hover:bg-white/25 text-white border border-white/30 transition-all shadow-2xs cursor-pointer active:scale-95"
            >
              <ArrowUp className="w-3.5 h-3.5" />
              Volver al Índice
            </button>
          </div>
        </div>

        {operativosSyncError && !ligado && (
          <div className="px-4 py-2.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 font-semibold flex items-center justify-between gap-2">
            <span>{operativosSyncError}</span>
          </div>
        )}

        {/* Matriz de desempeño KPI de Ligado Contabilidad Electrónica */}
        <div
          className="bg-white rounded-2xl border-2 border-[#8A185B]/30 shadow-lg overflow-hidden"
          id="matriz-desempeno-kpi-ligado"
        >
          {/* Header con Controles y Filtros */}
          <div className="px-6 py-4 bg-gradient-to-r from-[#8A185B] via-[#7D1A56] to-[#661144] text-white border-b-2 border-[#E86C1D] flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-white/15 border border-white/30 rounded-xl">
                <Building2 className="w-5 h-5 text-white" />
              </div>
              <div>
                <h3 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
                  Matriz de desempeño KPI de Ligado Contabilidad Electrónica
                </h3>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <CurrencyUnitToggle />

              {/* Botón Ver detalle y configuración de liga */}
              <div className="inline-flex items-center gap-1.5 p-0.5">
                <button
                  type="button"
                  id="btn-ver-detalle-ligado-matrix"
                  onClick={handleOpenLigadoDetail}
                  className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-extrabold text-white bg-[#8A185B] hover:bg-[#721049] shadow-xs hover:shadow-md transition-all cursor-pointer active:scale-95"
                  title={
                    ligadoDriveUrl
                      ? `Abrir detalle: ${ligadoDriveUrl}`
                      : 'Hacer clic para añadir o abrir la liga de detalle'
                  }
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Ver detalle</span>
                </button>

                <button
                  type="button"
                  id="btn-configurar-liga-ligado-matrix"
                  onClick={() => {
                    setInputLigadoUrl(ligadoDriveUrl);
                    setLigadoSaveSuccess(false);
                    setIsLigadoModalOpen(true);
                  }}
                  className="w-8 h-8 rounded-2xl border-2 border-pink-300 bg-white hover:bg-pink-50 text-[#8A185B] flex items-center justify-center transition-all cursor-pointer shadow-2xs hover:shadow-xs active:scale-95 shrink-0"
                  title="Añadir o configurar liga de detalle"
                  aria-label="Añadir liga de detalle"
                >
                  <Link2 className="w-3.5 h-3.5 text-[#8A185B]" />
                </button>
              </div>

              {/* Buscador de Sociedad */}
              <div className="relative">
                <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-pink-200" />
                <input
                  type="text"
                  value={sociedadSearch}
                  onChange={(e) => {
                    setSociedadSearch(e.target.value);
                    setCurrentPage(1);
                  }}
                  placeholder="Buscar sociedad, área o contralor..."
                  className="pl-8 pr-7 py-1.5 text-xs sm:text-sm bg-white/15 border border-white/30 rounded-lg text-white placeholder-pink-100/70 focus:outline-hidden focus:ring-2 focus:ring-[#FF2E93] w-48 sm:w-60"
                />
                {sociedadSearch && (
                  <button
                    type="button"
                    onClick={() => {
                      setSociedadSearch('');
                      setCurrentPage(1);
                    }}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-pink-200 hover:text-white cursor-pointer"
                    title="Limpiar búsqueda"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Selector interactivo por Área Responsable */}
              <div className="relative">
                <select
                  value={selectedArea}
                  onChange={(e) => {
                    onSelectArea(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="px-3 py-1.5 text-xs sm:text-sm bg-[#96004D] text-white border border-white/40 rounded-lg focus:outline-hidden focus:ring-2 focus:ring-[#FF2E93] font-bold cursor-pointer max-w-[185px] truncate shadow-inner"
                  title="Filtrar por Área Responsable"
                >
                  <option value="" className="bg-[#96004D] text-white">
                    Todas las Áreas ({sociedadRows.length})
                  </option>
                  {availableAreaList.map((a) => (
                    <option key={a.name} value={a.name} className="bg-[#96004D] text-white">
                      {a.name} ({a.count})
                    </option>
                  ))}
                </select>
              </div>

              {/* Selector interactivo por Contralor Responsable (Selección Múltiple) */}
              <div className="relative" ref={topContralorRef}>
                <button
                  type="button"
                  onClick={() => {
                    setIsTopContralorDropdownOpen(!isTopContralorDropdownOpen);
                    setIsAreaDropdownOpen(false);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs sm:text-sm border border-white/40 rounded-lg font-bold cursor-pointer max-w-[210px] truncate shadow-inner transition-colors ${
                    selectedContralores.length > 0 ? 'bg-[#D4006E] text-white ring-2 ring-white/50' : 'bg-[#96004D] text-white hover:bg-[#B0005B]'
                  }`}
                  title="Filtrar por Contralor Responsable (Selección Múltiple)"
                >
                  <Users className="w-3.5 h-3.5 text-pink-200 shrink-0" />
                  <span className="truncate">
                    {selectedContralores.length === 0
                      ? `Todos los Contralores (${sociedadRows.length})`
                      : selectedContralores.length === 1
                      ? selectedContralores[0]
                      : `${selectedContralores.length} Contralores`}
                  </span>
                  <ChevronDown className="w-3.5 h-3.5 text-pink-200 shrink-0 ml-auto" />
                </button>

                {isTopContralorDropdownOpen && (
                  <div className="absolute left-0 sm:right-0 sm:left-auto top-full mt-1.5 z-50 w-72 max-h-80 overflow-y-auto bg-white rounded-xl shadow-2xl border-2 border-[#D4006E] p-1.5 text-xs text-slate-800 normal-case font-normal animate-in fade-in zoom-in-95 duration-150">
                    <div className="px-2.5 py-1.5 text-[10px] font-black uppercase tracking-wider text-pink-700 border-b border-pink-100 mb-1 flex items-center justify-between">
                      <span>Filtrar Contralores (Múltiple)</span>
                      {selectedContralores.length > 0 && (
                        <button
                          type="button"
                          onClick={handleSelectAllContralores}
                          className="text-[10px] text-[#D4006E] hover:underline font-bold cursor-pointer"
                        >
                          Limpiar ({selectedContralores.length})
                        </button>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={handleSelectAllContralores}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-left font-bold transition-all cursor-pointer ${
                        selectedContralores.length === 0
                          ? 'bg-[#D4006E] text-white shadow-xs'
                          : 'text-slate-700 hover:bg-pink-50 hover:text-[#96004D]'
                      }`}
                    >
                      <span>Todos los Contralores ({sociedadRows.length})</span>
                      {selectedContralores.length === 0 && <Check className="w-3.5 h-3.5 text-white" />}
                    </button>
                    {availableContralorList.map((c) => {
                      const isSel = selectedContralores.includes(c.name);
                      return (
                        <button
                          key={c.name}
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleToggleContralor(c.name);
                          }}
                          className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-left font-bold transition-all cursor-pointer ${
                            isSel
                              ? 'bg-pink-100/80 text-[#96004D]'
                              : 'text-slate-700 hover:bg-pink-50 hover:text-[#96004D]'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0 pr-1">
                            <input
                              type="checkbox"
                              checked={isSel}
                              readOnly
                              className="accent-[#D4006E] w-3.5 h-3.5 rounded pointer-events-none shrink-0"
                            />
                            <span className="truncate">
                              {c.name} ({c.count})
                            </span>
                          </div>
                          {isSel && <Check className="w-3.5 h-3.5 text-[#D4006E] shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Botón Ver todas / Paginar */}
              <button
                type="button"
                onClick={() => setShowAllRows(!showAllRows)}
                className="text-xs sm:text-sm font-bold px-3 py-1.5 bg-[#96004D] hover:bg-[#B0005B] rounded-lg border border-white/40 text-white transition-colors cursor-pointer shrink-0 shadow-inner"
              >
                {showAllRows ? 'Paginar (15)' : `Ver todas (${filteredSociedades.length})`}
              </button>
            </div>
          </div>

          {/* Barra de Filtros Activos */}
          {hasActiveFilters && (
            <div className="px-6 py-2.5 bg-pink-50/70 border-b border-pink-200 flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold text-[#96004D] flex items-center gap-1">
                  <Filter className="w-3.5 h-3.5 text-[#D4006E]" />
                  <span>Filtros activos:</span>
                </span>

                {selectedArea && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#D4006E] text-white font-bold text-xs shadow-2xs">
                    <span>Área: {selectedArea}</span>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectArea('');
                        setCurrentPage(1);
                      }}
                      className="hover:bg-white/20 rounded-full p-0.5 cursor-pointer"
                      title="Quitar filtro de área"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}

                {selectedContralores.length > 0 && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#96004D] text-white font-bold text-xs shadow-2xs">
                    <span>
                      Contralores ({selectedContralores.length}): {selectedContralores.join(', ')}
                    </span>
                    <button
                      type="button"
                      onClick={handleSelectAllContralores}
                      className="hover:bg-white/20 rounded-full p-0.5 cursor-pointer"
                      title="Quitar filtros de contralor"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}

                {selectedSociedades.length > 0 && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#D4006E] text-white font-bold text-xs shadow-2xs">
                    <span>
                      Sociedades ({selectedSociedades.length}): {selectedSociedades.length <= 2 ? selectedSociedades.join(', ') : `${selectedSociedades.length} seleccionadas`}
                    </span>
                    <button
                      type="button"
                      onClick={handleSelectAllSociedades}
                      className="hover:bg-white/20 rounded-full p-0.5 cursor-pointer"
                      title="Quitar filtros de sociedad"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}

                {sociedadSearch.trim() && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-700 text-white font-bold text-xs shadow-2xs">
                    <span>Búsqueda: "{sociedadSearch}"</span>
                    <button
                      type="button"
                      onClick={() => {
                        setSociedadSearch('');
                        setCurrentPage(1);
                      }}
                      className="hover:bg-white/20 rounded-full p-0.5 cursor-pointer"
                      title="Limpiar búsqueda"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </span>
                )}

                <button
                  type="button"
                  onClick={handleResetAllFilters}
                  className="inline-flex items-center gap-1 text-xs font-bold text-[#96004D] hover:text-[#B0005B] px-2 py-1 rounded-md hover:bg-pink-100/60 transition-colors cursor-pointer ml-1"
                  title="Restablecer todos los filtros"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Restablecer todo</span>
                </button>
              </div>

              <div className="font-bold text-[#96004D] bg-white px-3 py-1 rounded-lg border border-pink-200 shadow-2xs text-xs">
                Mostrando {filteredSociedades.length} de {sociedadRows.length} sociedades
              </div>
            </div>
          )}

          {/* Tabla de 6 Columnas con Inmovilizador de Encabezado y Columna Sociedad */}
          <div className="overflow-x-auto overflow-y-auto max-h-[580px] border-t border-pink-200 relative scroll-smooth bg-white isolate">
            <table className="w-full text-left border-separate border-spacing-0 text-sm sm:text-base">
              <thead className="sticky top-0 z-30 shadow-xs">
                <tr className="bg-[#8A185B] border-b-2 border-[#E86C1D] text-white font-extrabold text-xs sm:text-sm uppercase tracking-wider select-none">
                  {/* Columna 1: SOCIEDAD con Dropdown Interactivo e Inmovilizador a la izquierda */}
                  <th className="py-3.5 px-4 hover:bg-[#B0005B] transition-colors border-r border-b-2 border-[#E86C1D] border-white/20 relative sticky left-0 top-0 z-50 bg-[#8A185B] min-w-[220px] shadow-[2px_0_4px_-1px_rgba(0,0,0,0.15)]">
                    <div className="flex items-center justify-between gap-1">
                      <button
                        type="button"
                        onClick={() => handleSort('sociedad')}
                        className="flex items-center gap-1 font-extrabold text-white hover:text-pink-100 transition-colors cursor-pointer text-left"
                        title="Ordenar por Sociedad"
                      >
                        <span>SOCIEDAD</span>
                        {renderSortIcon('sociedad')}
                      </button>

                      {/* Botón desplegable interactivo de Sociedad (Selección Múltiple) */}
                      <div className="relative inline-block" ref={sociedadDropdownRef}>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setIsSociedadDropdownOpen(!isSociedadDropdownOpen);
                            setIsAreaDropdownOpen(false);
                            setIsContralorDropdownOpen(false);
                          }}
                          className={`p-1 rounded-md text-xs font-bold transition-all cursor-pointer flex items-center gap-1 ${
                            selectedSociedades.length > 0
                              ? 'bg-white text-[#96004D] shadow-xs'
                              : 'bg-white/25 text-white hover:bg-white/35'
                          }`}
                          title="Desplegar filtro de Sociedades (Múltiple)"
                        >
                          <ChevronDown className="w-3.5 h-3.5" />
                        </button>

                        {isSociedadDropdownOpen && (
                          <div className="absolute left-0 top-full mt-1.5 z-50 w-80 max-h-80 overflow-y-auto bg-white rounded-xl shadow-2xl border-2 border-[#D4006E] p-1.5 text-xs text-slate-800 normal-case font-normal animate-in fade-in zoom-in-95 duration-150">
                            <div className="px-2.5 py-1.5 text-[10px] font-black uppercase tracking-wider text-pink-700 border-b border-pink-100 mb-1 flex items-center justify-between">
                              <span>Filtrar Sociedades (Múltiple)</span>
                              {selectedSociedades.length > 0 && (
                                <button
                                  type="button"
                                  onClick={handleSelectAllSociedades}
                                  className="text-[10px] text-[#D4006E] hover:underline font-bold cursor-pointer"
                                >
                                  Limpiar ({selectedSociedades.length})
                                </button>
                              )}
                            </div>
                            <div className="p-1 mb-1">
                              <input
                                type="text"
                                value={sociedadFilterSearch}
                                onChange={(e) => setSociedadFilterSearch(e.target.value)}
                                placeholder="Buscar sociedad..."
                                className="w-full px-2 py-1 text-xs border border-pink-200 rounded-md focus:outline-hidden focus:ring-1 focus:ring-[#D4006E]"
                                onClick={(e) => e.stopPropagation()}
                              />
                            </div>
                            <button
                              type="button"
                              onClick={handleSelectAllSociedades}
                              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-left font-bold transition-all cursor-pointer ${
                                selectedSociedades.length === 0
                                  ? 'bg-[#D4006E] text-white shadow-xs'
                                  : 'text-slate-700 hover:bg-pink-50 hover:text-[#96004D]'
                              }`}
                            >
                              <span>Todas las Sociedades ({sociedadRows.length})</span>
                              {selectedSociedades.length === 0 && <Check className="w-3.5 h-3.5 text-white" />}
                            </button>
                            {sociedadRows
                              .filter((s) => !sociedadFilterSearch.trim() || normalize(s.sociedad).includes(normalize(sociedadFilterSearch)))
                              .map((s) => {
                                const isSel = selectedSociedades.includes(s.sociedad);
                                return (
                                  <button
                                    key={s.id || s.sociedad}
                                    type="button"
                                    onClick={() => handleToggleSociedad(s.sociedad)}
                                    className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-left font-semibold transition-all cursor-pointer ${
                                      isSel
                                        ? 'bg-pink-100 text-[#96004D] font-bold'
                                        : 'text-slate-700 hover:bg-pink-50 hover:text-[#96004D]'
                                    }`}
                                  >
                                    <div className="flex items-center gap-2 truncate pr-2">
                                      <input
                                        type="checkbox"
                                        checked={isSel}
                                        readOnly
                                        className="accent-[#D4006E] w-3.5 h-3.5 rounded pointer-events-none"
                                      />
                                      <span className="truncate">{s.sociedad}</span>
                                    </div>
                                    {isSel && <Check className="w-3.5 h-3.5 text-[#D4006E] shrink-0" />}
                                  </button>
                                );
                              })}
                          </div>
                        )}
                      </div>
                    </div>
                  </th>

                  {/* Columna 2: ÁREA RESPONSABLE con Dropdown Interactivo */}
                  <th className="py-3.5 px-4 hover:bg-[#B0005B] transition-colors border-r border-white/20 relative">
                    <div className="flex items-center justify-between gap-1">
                      <button
                        type="button"
                        onClick={() => handleSort('areaResponsable')}
                        className="flex items-center gap-1 font-extrabold text-white hover:text-pink-100 transition-colors cursor-pointer text-left"
                        title="Ordenar por Área Responsable"
                      >
                        <span>ÁREA RESPONSABLE</span>
                        {renderSortIcon('areaResponsable')}
                      </button>

                      {/* Botón desplegable interactivo de Área */}
                      <div className="relative inline-block" ref={areaDropdownRef}>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setIsAreaDropdownOpen(!isAreaDropdownOpen);
                            setIsContralorDropdownOpen(false);
                          }}
                          className={`p-1 rounded-md text-xs font-bold transition-all cursor-pointer flex items-center gap-1 ${
                            selectedArea
                              ? 'bg-white text-[#96004D] shadow-xs'
                              : 'bg-white/25 text-white hover:bg-white/35'
                          }`}
                          title="Desplegar filtro de Áreas"
                        >
                          <ChevronDown className="w-3.5 h-3.5" />
                        </button>

                        {isAreaDropdownOpen && (
                          <div className="absolute left-0 sm:right-0 sm:left-auto top-full mt-1.5 z-50 w-64 bg-white rounded-xl shadow-2xl border-2 border-[#D4006E] p-1.5 text-xs text-slate-800 normal-case font-normal animate-in fade-in zoom-in-95 duration-150">
                            <div className="px-2.5 py-1.5 text-[10px] font-black uppercase tracking-wider text-pink-700 border-b border-pink-100 mb-1">
                              Filtrar Área Responsable
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                onSelectArea('');
                                setIsAreaDropdownOpen(false);
                                setCurrentPage(1);
                              }}
                              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-left font-bold transition-all cursor-pointer ${
                                !selectedArea
                                  ? 'bg-[#D4006E] text-white shadow-xs'
                                  : 'text-slate-700 hover:bg-pink-50 hover:text-[#96004D]'
                              }`}
                            >
                              <span>Todas las Áreas ({sociedadRows.length})</span>
                              {!selectedArea && <Check className="w-3.5 h-3.5 text-white" />}
                            </button>
                            {availableAreaList.map((a) => {
                              const isSel = selectedArea === a.name;
                              return (
                                <button
                                  key={a.name}
                                  type="button"
                                  onClick={() => {
                                    onSelectArea(a.name);
                                    setIsAreaDropdownOpen(false);
                                    setCurrentPage(1);
                                  }}
                                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-left font-bold transition-all cursor-pointer ${
                                    isSel
                                      ? 'bg-[#D4006E] text-white shadow-xs'
                                      : 'text-slate-700 hover:bg-pink-50 hover:text-[#96004D]'
                                  }`}
                                >
                                  <span>
                                    {a.name} ({a.count})
                                  </span>
                                  {isSel && <Check className="w-3.5 h-3.5 text-white" />}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  </th>

                  {/* Columna 3: CONTRALOR con Dropdown Interactivo */}
                  <th className="py-3.5 px-4 hover:bg-[#B0005B] transition-colors border-r border-white/20 relative">
                    <div className="flex items-center justify-between gap-1">
                      <button
                        type="button"
                        onClick={() => handleSort('contralorResponsable')}
                        className="flex items-center gap-1 font-extrabold text-white hover:text-pink-100 transition-colors cursor-pointer text-left"
                        title="Ordenar por Contralor Responsable"
                      >
                        <span>CONTRALOR</span>
                        {renderSortIcon('contralorResponsable')}
                      </button>

                      {/* Botón desplegable interactivo de Contralor (Selección Múltiple) */}
                      <div className="relative inline-block" ref={contralorDropdownRef}>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setIsContralorDropdownOpen(!isContralorDropdownOpen);
                            setIsAreaDropdownOpen(false);
                          }}
                          className={`p-1 rounded-md text-xs font-bold transition-all cursor-pointer flex items-center gap-1 ${
                            selectedContralores.length > 0
                              ? 'bg-white text-[#96004D] shadow-xs'
                              : 'bg-white/25 text-white hover:bg-white/35'
                          }`}
                          title="Desplegar filtro de Contralores (Múltiple)"
                        >
                          <ChevronDown className="w-3.5 h-3.5" />
                        </button>

                        {isContralorDropdownOpen && (
                          <div className="absolute right-0 top-full mt-1.5 z-50 w-72 max-h-80 overflow-y-auto bg-white rounded-xl shadow-2xl border-2 border-[#D4006E] p-1.5 text-xs text-slate-800 normal-case font-normal animate-in fade-in zoom-in-95 duration-150">
                            <div className="px-2.5 py-1.5 text-[10px] font-black uppercase tracking-wider text-pink-700 border-b border-pink-100 mb-1 flex items-center justify-between">
                              <span>Filtrar Contralores</span>
                              {selectedContralores.length > 0 && (
                                <button
                                  type="button"
                                  onClick={handleSelectAllContralores}
                                  className="text-[10px] text-[#D4006E] hover:underline font-bold cursor-pointer"
                                >
                                  Limpiar ({selectedContralores.length})
                                </button>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={handleSelectAllContralores}
                              className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-left font-bold transition-all cursor-pointer ${
                                selectedContralores.length === 0
                                  ? 'bg-[#D4006E] text-white shadow-xs'
                                  : 'text-slate-700 hover:bg-pink-50 hover:text-[#96004D]'
                              }`}
                            >
                              <span>Todos los Contralores ({sociedadRows.length})</span>
                              {selectedContralores.length === 0 && <Check className="w-3.5 h-3.5 text-white" />}
                            </button>
                            {availableContralorList.map((c) => {
                              const isSel = selectedContralores.includes(c.name);
                              return (
                                <button
                                  key={c.name}
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleToggleContralor(c.name);
                                  }}
                                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-left font-bold transition-all cursor-pointer ${
                                    isSel
                                      ? 'bg-pink-100/80 text-[#96004D]'
                                      : 'text-slate-700 hover:bg-pink-50 hover:text-[#96004D]'
                                  }`}
                                >
                                  <div className="flex items-center gap-2 min-w-0 pr-1">
                                    <input
                                      type="checkbox"
                                      checked={isSel}
                                      readOnly
                                      className="accent-[#D4006E] w-3.5 h-3.5 rounded pointer-events-none shrink-0"
                                    />
                                    <span className="truncate">
                                      {c.name} ({c.count})
                                    </span>
                                  </div>
                                  {isSel && <Check className="w-3.5 h-3.5 text-[#D4006E] shrink-0" />}
                                </button>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    </div>
                  </th>

                  {/* Columnas dinámicas de Quarters (Q1, Q2, Q3, Q4, ...) según Google Sheets */}
                  {activeQuarters.map((q) => {
                    const qField: SortField = `q:${q}`;
                    return (
                      <th
                        key={q}
                        className="py-3.5 px-4 text-center cursor-pointer hover:bg-[#B0005B] transition-colors border-r border-white/20 w-24 sm:w-28"
                        onClick={() => handleSort(qField)}
                        title={`Ordenar por ${q}`}
                      >
                        <div className="flex items-center justify-center gap-1">
                          <span>{q}</span>
                          {renderSortIcon(qField)}
                        </div>
                      </th>
                    );
                  })}

                  {/* Columna 6: KPI GLOBAL */}
                  <th
                    className="py-3.5 px-4 text-center bg-[#96004D] text-pink-100 font-black cursor-pointer hover:bg-[#B0005B] transition-colors w-28 sm:w-36"
                    onClick={() => handleSort('kpiGlobal')}
                    title="Ordenar por KPI Global"
                  >
                    <div className="flex items-center justify-center gap-1">
                      <span>KPI GLOBAL</span>
                      {renderSortIcon('kpiGlobal')}
                    </div>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-pink-100 text-slate-800">
                {paginatedSociedades.map((row, idx) => {
                  const active = isRowActive(row.areaResponsable);
                  const isAttention = row.kpiGlobal < 2.0;

                  return (
                    <tr
                      key={row.id || `row-${idx}`}
                      className={`transition-colors ${
                        active
                          ? 'bg-pink-100/90 font-medium border-l-4 border-l-[#D4006E]'
                          : idx % 2 === 0
                          ? 'bg-white hover:bg-pink-50/70'
                          : 'bg-pink-50/30 hover:bg-pink-50/70'
                      }`}
                    >
                      {/* Sociedad con Inmovilizador lateral */}
                      <td className={`py-3 px-4 font-semibold text-slate-900 border-r border-b border-pink-100/60 sticky left-0 z-20 min-w-[220px] ${
                        active
                          ? 'bg-pink-100'
                          : idx % 2 === 0
                          ? 'bg-white group-hover:bg-[#fce7f3]'
                          : 'bg-[#fff5f8] group-hover:bg-[#fce7f3]'
                      } shadow-[2px_0_4px_-1px_rgba(0,0,0,0.1)]`}>
                        <div className="flex items-center gap-2">
                          <Building2
                            className={`w-4 h-4 shrink-0 ${
                              active ? 'text-[#D4006E]' : 'text-pink-400'
                            }`}
                          />
                          <span>{row.sociedad}</span>
                        </div>
                      </td>

                      {/* Área Responsable */}
                      <td className="py-3 px-4 text-slate-800 border-r border-pink-100/60">
                        <button
                          type="button"
                          onClick={() => {
                            onSelectArea(selectedArea === row.areaResponsable ? '' : row.areaResponsable);
                            setCurrentPage(1);
                          }}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                            selectedArea === row.areaResponsable
                              ? 'bg-[#D4006E] text-white shadow-2xs font-bold'
                              : 'bg-pink-100/80 hover:bg-pink-200/90 text-[#96004D] border border-pink-200'
                          }`}
                          title={`Filtrar por área: ${row.areaResponsable}`}
                        >
                          <span className="w-2 h-2 rounded-full bg-[#D4006E]" />
                          <span>{row.areaResponsable}</span>
                        </button>
                      </td>

                      {/* Contralor */}
                      <td className="py-3 px-4 text-slate-800 whitespace-nowrap border-r border-pink-100/60">
                        {(() => {
                          const isContralorSel = selectedContralores.some(
                            (c) => normalize(c) === normalize(row.contralorResponsable)
                          );
                          return (
                            <button
                              type="button"
                              onClick={() => handleToggleContralor(row.contralorResponsable)}
                              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                                isContralorSel
                                  ? 'bg-[#96004D] text-white shadow-2xs font-bold'
                                  : 'hover:bg-pink-50 text-slate-700 border border-pink-200'
                              }`}
                              title={`Filtrar por contralor: ${row.contralorResponsable}`}
                            >
                              <Users className="w-3.5 h-3.5 text-[#D4006E] shrink-0" />
                              <span>{row.contralorResponsable}</span>
                            </button>
                          );
                        })()}
                      </td>

                      {/* Celdas dinámicas de Quarters */}
                      {activeQuarters.map((q) => {
                        const val = getRowQuarterValue(row, q);
                        return (
                          <td key={q} className="py-2.5 px-3 text-center border-r border-pink-100/60">
                            {val === null ? (
                              <span className="inline-flex items-center justify-center min-w-[48px] px-2.5 py-1 rounded-md font-mono font-bold text-xs sm:text-sm text-slate-300">
                                -
                              </span>
                            ) : (
                              <span
                                className={`inline-flex items-center justify-center min-w-[48px] px-2.5 py-1 rounded-md font-mono font-bold text-xs sm:text-sm tabular-nums ${
                                  getKpiSemaforo(val).bg
                                } ${getKpiSemaforo(val).text}`}
                              >
                                {getKpiSemaforo(val).formatted}
                              </span>
                            )}
                          </td>
                        );
                      })}

                      {/* KPI GLOBAL */}
                      <td className="py-2.5 px-3 text-center bg-pink-50/50">
                        <span
                          className={`inline-flex items-center justify-center min-w-[54px] px-3 py-1 rounded-md font-mono font-black text-xs sm:text-sm tabular-nums ${
                            getKpiSemaforo(row.kpiGlobal).bg
                          } ${getKpiSemaforo(row.kpiGlobal).text}`}
                        >
                          {getKpiSemaforo(row.kpiGlobal).formatted}
                        </span>
                      </td>
                    </tr>
                  );
                })}

                {paginatedSociedades.length === 0 && (
                  <tr>
                    <td colSpan={4 + activeQuarters.length} className="py-10 text-center text-slate-500">
                      <p className="font-bold text-base text-slate-700">
                        No se encontraron sociedades con los filtros activos.
                      </p>
                      <p className="text-slate-400 mt-1 text-xs">
                        Prueba seleccionando otra área, contralor o término de búsqueda.
                      </p>
                      <div className="flex justify-center items-center gap-2 mt-3">
                        <button
                          type="button"
                          onClick={handleResetAllFilters}
                          className="inline-flex items-center gap-2 px-4 py-2 bg-[#D4006E] text-white rounded-lg font-bold text-xs hover:bg-[#B0005B] transition-colors cursor-pointer shadow-xs"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Restablecer filtros</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                )}

              </tbody>
              {/* Fila de Totales / Promedio General Inmovilizada al Fondo */}
              <tfoot className="sticky bottom-0 z-30 shadow-md">
                <tr className="bg-[#96004D] font-extrabold text-white border-t-2 border-[#73003A]">
                  <td className="py-4 px-4 uppercase tracking-wider font-black text-white text-xs sm:text-sm border-r border-t-2 border-[#73003A] sticky left-0 bottom-0 z-40 bg-[#96004D] min-w-[220px] shadow-[2px_0_4px_-1px_rgba(0,0,0,0.15)]">
                    PROMEDIO GENERAL ({filteredSociedades.length} Sociedades)
                  </td>
                  <td className="py-4 px-4 text-xs sm:text-sm font-bold text-pink-100 border-r border-t-2 border-[#73003A] bg-[#96004D]">
                    {selectedArea ? selectedArea : `${availableAreaList.length} Áreas Responsables`}
                  </td>
                  <td className="py-4 px-4 text-xs sm:text-sm font-bold text-pink-100 border-r border-t-2 border-[#73003A] bg-[#96004D]">
                    {selectedContralores.length > 0
                      ? selectedContralores.length === 1
                        ? selectedContralores[0]
                        : `${selectedContralores.length} Contralores`
                      : `${availableContralorList.length} Contralores`}
                  </td>
                  {activeQuarters.map((q) => {
                    const qAvg = promedioGeneral.quarters[q];
                    return (
                      <td key={q} className="py-3 px-3 text-center border-r border-t-2 border-[#73003A] bg-[#96004D]">
                        {qAvg === null || qAvg === undefined ? (
                          <span className="inline-flex items-center justify-center min-w-[48px] px-2.5 py-1 rounded-md font-mono font-bold text-xs sm:text-sm text-pink-200/70">
                            -
                          </span>
                        ) : (
                          <span
                            className={`inline-flex items-center justify-center min-w-[48px] px-2.5 py-1 rounded-md font-mono font-bold text-xs sm:text-sm tabular-nums ${
                              getKpiSemaforo(qAvg).bg
                            } ${getKpiSemaforo(qAvg).text}`}
                          >
                            {getKpiSemaforo(qAvg).formatted}
                          </span>
                        )}
                      </td>
                    );
                  })}
                  <td className="py-3 px-3 text-center bg-[#73003A] border-l border-t-2 border-[#73003A]">
                    <span
                      className={`inline-flex items-center justify-center min-w-[54px] px-3 py-1 rounded-md font-mono font-black text-sm tabular-nums ${
                        getKpiSemaforo(promedioGeneral.kpiGlobal).bg
                      } ${getKpiSemaforo(promedioGeneral.kpiGlobal).text}`}
                    >
                      {getKpiSemaforo(promedioGeneral.kpiGlobal).formatted}
                    </span>
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          {/* Paginación y contador */}
          {!showAllRows && totalPages > 1 && (
            <div className="px-6 py-3 bg-pink-50/50 border-t border-pink-200 flex items-center justify-between text-xs sm:text-sm text-slate-600">
              <span>
                Mostrando <strong>{(currentPage - 1) * pageSize + 1}</strong> a{' '}
                <strong>{Math.min(currentPage * pageSize, filteredSociedades.length)}</strong> de{' '}
                <strong>{filteredSociedades.length}</strong> sociedades
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={currentPage <= 1}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="p-1 rounded-md border border-pink-200 bg-white hover:bg-pink-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  title="Página anterior"
                >
                  <ChevronLeft className="w-4 h-4 text-[#96004D]" />
                </button>
                <span className="px-2 font-bold text-[#96004D]">
                  Página {currentPage} de {totalPages}
                </span>
                <button
                  type="button"
                  disabled={currentPage >= totalPages}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  className="p-1 rounded-md border border-pink-200 bg-white hover:bg-pink-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  title="Página siguiente"
                >
                  <ChevronRight className="w-4 h-4 text-[#96004D]" />
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Modal para configurar la liga de Ligado Contabilidad Electrónica */}
      {isLigadoModalOpen && (
        <div
          className="fixed inset-0 z-[1000] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150"
          onClick={() => setIsLigadoModalOpen(false)}
        >
          <div
            className="bg-white rounded-2xl border-2 border-pink-300 shadow-2xl max-w-lg w-full p-5 sm:p-6 text-slate-800 space-y-4"
            role="dialog"
            aria-modal="true"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-pink-100">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-pink-100 text-[#8A185B] flex items-center justify-center font-bold">
                  <Link2 className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-base font-black text-[#8A185B]">Configurar Liga de Detalle</h4>
                  <p className="text-xs text-slate-500">Destino del botón «Ver detalle» en Ligado Contabilidad Electrónica</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsLigadoModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
                title="Cerrar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveLigadoUrl} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wide mb-1.5">
                  URL de Detalle (Google Drive, SharePoint, Hoja o Archivo):
                </label>
                <div className="relative">
                  <input
                    type="url"
                    value={inputLigadoUrl}
                    onChange={(e) => setInputLigadoUrl(e.target.value)}
                    placeholder="https://drive.google.com/... o https://liverpool.sharepoint.com/..."
                    className="w-full px-3.5 py-2.5 text-xs border border-pink-200 rounded-xl bg-pink-50/20 focus:bg-white focus:outline-hidden focus:ring-2 focus:ring-[#8A185B] text-slate-800 font-medium font-mono"
                    required
                    autoFocus
                  />
                </div>
                <p className="text-[11px] text-slate-500 mt-1.5 leading-relaxed">
                  Pega aquí el enlace de la carpeta o archivo de Ligado Contabilidad Electrónica que desees abrir al presionar &ldquo;Ver detalle&rdquo;.
                </p>
              </div>

              {ligadoSaveSuccess && (
                <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold flex items-center gap-2">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>¡Liga para Ligado Contabilidad guardada y vinculada correctamente!</span>
                </div>
              )}

              <div className="pt-2 flex items-center justify-between gap-3 border-t border-slate-100">
                {inputLigadoUrl ? (
                  <a
                    href={inputLigadoUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs font-bold text-[#8A185B] hover:underline inline-flex items-center gap-1"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Probar enlace</span>
                  </a>
                ) : (
                  <span />
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsLigadoModalOpen(false)}
                    className="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 border border-slate-200 transition-colors cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl text-xs font-black bg-[#8A185B] hover:bg-[#721049] text-white shadow-xs transition-all cursor-pointer active:scale-95"
                  >
                    Guardar Liga
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* RUBRO: CONCILIACIÓN DE INGRESOS MERCADERIAS PDM-BW-CO-ECC                 */}
      {/* ========================================================================= */}
      <ConcIngMercaderiasReport
        rubroNumero={getRubroNumber('rubro-conc-ing-mercaderias', 12)}
        totalRubros={totalRubrosCount}
      />
        </>
      )}
    </div>
  );
};
