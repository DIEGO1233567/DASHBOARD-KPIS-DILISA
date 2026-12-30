import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  ArrowUp,
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Check,
  X,
  Edit3,
  Plus,
  Trash2,
  RotateCcw,
} from 'lucide-react';
import {
  INVENTARIO_CTO_VTAS_ROWS,
  DETALLE_PARTIDAS_INVENTARIOS,
  DETALLE_PARTIDAS_COSTO_VENTAS,
  INVENTARIO_METADATA,
  DetalleConceptoRow,
} from '../data/inventarioCtoVtasData';
import { useCurrencyUnit } from '../context/CurrencyUnitContext';
import { CurrencyUnitToggle } from './CurrencyUnitToggle';
import { formatCurrencyValue } from '../utils/currencyFormatters';
import { getKpiSemaforo } from '../utils/kpiFormatters';
import { PdfExportButton } from './PdfExportButton';
import { useOperativosSheets } from '../hooks/useOperativosSheets';
import {
  type InventarioDetailRecord,
  type InventarioSummaryRecord,
} from '../utils/rubrosSheetsSync';

interface InventarioCtoVtasReportProps {
  className?: string;
  rubroNumero?: number;
  totalRubros?: number;
}

const parseAmountNumber = (val: string | number | null | undefined): number => {
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  if (!val) return 0;
  let clean = String(val).replace(/[$, ]/g, '');
  if (clean.startsWith('(') && clean.endsWith(')')) {
    clean = '-' + clean.slice(1, -1);
  }
  const n = parseFloat(clean);
  return isNaN(n) ? 0 : n;
};

const formatEditableAmountStr = (num: number): string => {
  const isNeg = num < 0;
  const absVal = Math.abs(num);
  const formatted = Math.round(absVal).toLocaleString('en-US');
  return isNeg ? `(${formatted})` : formatted;
};

const FALLBACK_SUMMARY_ROWS: InventarioSummaryRecord[] = INVENTARIO_CTO_VTAS_ROWS.map((row, idx) => ({
  id: `fallback-sum-${idx}`,
  ano: '2026',
  mes: row.periodo,
  periodo: 'Q2',
  sociedad: row.sociedad,
  razonSocial: row.razonSocial,
  rubro: row.rubro,
  rubroTipo: row.rubro.toLowerCase().includes('inventario') ? 'inventarios' : 'costo_ventas',
  contralor: row.contralor,
  sistemaSap: parseAmountNumber(row.sistemaSap),
  sistemaBw: parseAmountNumber(row.sistemaBw),
  diferencia: parseAmountNumber(row.diferencia),
  kpi: row.kpi,
}));

const FALLBACK_DETAIL_ROWS: InventarioDetailRecord[] = [
  ...DETALLE_PARTIDAS_INVENTARIOS.map((item, idx) => ({
    id: `fallback-det-inv-${idx}`,
    ano: '2026',
    mes: 'Junio',
    periodo: 'Q2',
    sociedad: '110',
    razonSocial: 'Distribuidora Liverpool, S.A. de C.V.',
    rubro: 'Inventarios',
    rubroTipo: 'inventarios' as const,
    contralor: 'Enrique Muñoz',
    concepto: item.concepto,
    importe: parseAmountNumber(item.importe),
  })),
  ...DETALLE_PARTIDAS_COSTO_VENTAS.map((item, idx) => ({
    id: `fallback-det-cto-${idx}`,
    ano: '2026',
    mes: 'Junio',
    periodo: 'Q2',
    sociedad: '110',
    razonSocial: 'Distribuidora Liverpool, S.A. de C.V.',
    rubro: 'Costo de ventas',
    rubroTipo: 'costo_ventas' as const,
    contralor: 'Enrique Muñoz',
    concepto: item.concepto,
    importe: parseAmountNumber(item.importe),
  })),
];

export const InventarioCtoVtasReport: React.FC<InventarioCtoVtasReportProps> = ({
  className = '',
  rubroNumero = 2,
}) => {
  const { unit } = useCurrencyUnit();
  const {
    inventario,
    syncError,
  } = useOperativosSheets(true);

  const hasLiveSheetData = Boolean(
    inventario && (inventario.summaryRows.length > 0 || inventario.detailRows.length > 0)
  );

  const allSummaryRows = useMemo<InventarioSummaryRecord[]>(
    () => (hasLiveSheetData && inventario ? inventario.summaryRows : FALLBACK_SUMMARY_ROWS),
    [hasLiveSheetData, inventario]
  );

  const allDetailRows = useMemo<InventarioDetailRecord[]>(
    () => (hasLiveSheetData && inventario ? inventario.detailRows : FALLBACK_DETAIL_ROWS),
    [hasLiveSheetData, inventario]
  );

  const allDatasetYears = useMemo(() => {
    const yrs = new Set<string>();
    allSummaryRows.forEach((r) => {
      if (r.ano) yrs.add(r.ano);
    });
    allDetailRows.forEach((r) => {
      if (r.ano) yrs.add(r.ano);
    });
    return Array.from(yrs).sort((a, b) => b.localeCompare(a));
  }, [allSummaryRows, allDetailRows]);

  const allDatasetSociedades = useMemo(() => {
    const map = new Map<string, { sociedad: string; razonSocial: string; label: string }>();
    const addRow = (sociedad: string, razonSocial: string) => {
      if (!sociedad) return;
      const existing = map.get(sociedad);
      if (!existing) {
        map.set(sociedad, {
          sociedad,
          razonSocial,
          label: razonSocial ? `${sociedad} - ${razonSocial}` : sociedad,
        });
      } else if (!existing.razonSocial && razonSocial) {
        existing.razonSocial = razonSocial;
        existing.label = `${sociedad} - ${razonSocial}`;
      }
    };
    allSummaryRows.forEach((r) => addRow(r.sociedad, r.razonSocial));
    allDetailRows.forEach((r) => addRow(r.sociedad, r.razonSocial));
    return Array.from(map.values()).sort((a, b) =>
      a.sociedad.localeCompare(b.sociedad, undefined, { numeric: true })
    );
  }, [allSummaryRows, allDetailRows]);

  const allDatasetPeriodos = useMemo(() => {
    const set = new Set<string>();
    allSummaryRows.forEach((r) => {
      if (r.periodo) set.add(r.periodo);
    });
    allDetailRows.forEach((r) => {
      if (r.periodo) set.add(r.periodo);
    });
    return Array.from(set).sort((a, b) => {
      const qa = /^Q(\d+)$/i.exec(a);
      const qb = /^Q(\d+)$/i.exec(b);
      if (qa && qb) return Number(qa[1]) - Number(qb[1]);
      if (qa) return -1;
      if (qb) return 1;
      return a.localeCompare(b, 'es', { numeric: true });
    });
  }, [allSummaryRows, allDetailRows]);

  const [selectedAnio, setSelectedAnio] = useState<string>('all');
  const [selectedSociedades, setSelectedSociedades] = useState<string[]>([]);
  const [selectedPeriodos, setSelectedPeriodos] = useState<string[]>(['Q2']);
  const [isAnioOpen, setIsAnioOpen] = useState<boolean>(false);
  const [isSociedadOpen, setIsSociedadOpen] = useState<boolean>(false);
  const [isPeriodoOpen, setIsPeriodoOpen] = useState<boolean>(false);
  const anioDropdownRef = useRef<HTMLDivElement>(null);
  const sociedadDropdownRef = useRef<HTMLDivElement>(null);
  const periodoDropdownRef = useRef<HTMLDivElement>(null);

  // Sincronizar selecciones cuando llegan nuevos datos de Google Sheets
  useEffect(() => {
    if (allDatasetPeriodos.length === 0) return;
    setSelectedPeriodos((prev) => {
      const valid = prev.filter((p) => allDatasetPeriodos.includes(p));
      if (valid.length > 0) return valid;
      return [...allDatasetPeriodos];
    });
  }, [allDatasetPeriodos]);

  useEffect(() => {
    if (selectedAnio !== 'all' && !allDatasetYears.includes(selectedAnio)) {
      setSelectedAnio('all');
    }
  }, [allDatasetYears, selectedAnio]);

  useEffect(() => {
    setSelectedSociedades((prev) => {
      if (prev.length === 0) return prev;
      const validCodes = new Set(allDatasetSociedades.map((s) => s.sociedad));
      const valid = prev.filter((s) => validCodes.has(s));
      return valid.length === prev.length ? prev : valid;
    });
  }, [allDatasetSociedades]);

  // Opciones dinámicas de Periodo basadas en Año y Sociedad activos
  const enabledPeriodosForFilters = useMemo(() => {
    const set = new Set<string>();
    const check = (r: { ano: string; sociedad: string; periodo: string }) => {
      if (selectedAnio !== 'all' && r.ano && r.ano !== selectedAnio) return;
      if (selectedSociedades.length > 0 && r.sociedad && !selectedSociedades.includes(r.sociedad)) return;
      if (r.periodo) set.add(r.periodo);
    };
    allSummaryRows.forEach(check);
    allDetailRows.forEach(check);
    return Array.from(set).sort((a, b) => {
      const qa = /^Q(\d+)$/i.exec(a);
      const qb = /^Q(\d+)$/i.exec(b);
      if (qa && qb) return Number(qa[1]) - Number(qb[1]);
      if (qa) return -1;
      if (qb) return 1;
      return a.localeCompare(b, 'es', { numeric: true });
    });
  }, [allSummaryRows, allDetailRows, selectedAnio, selectedSociedades]);

  const periodosDisponibles = useMemo(() => {
    const baseQuarters = ['Q1', 'Q2', 'Q3', 'Q4'];
    const orderedIds = Array.from(new Set([...baseQuarters, ...allDatasetPeriodos]));
    const enabledSet = new Set(enabledPeriodosForFilters);
    return orderedIds.map((id) => ({
      id,
      label: id,
      disabled: !enabledSet.has(id),
    }));
  }, [allDatasetPeriodos, enabledPeriodosForFilters]);

  const handleTogglePeriodo = (id: string) => {
    setSelectedPeriodos((prev) => {
      if (prev.includes(id)) {
        if (prev.length === 1) return prev;
        return prev.filter((p) => p !== id);
      }
      return [...prev, id];
    });
  };

  const handleSelectAllPeriodos = () => {
    if (enabledPeriodosForFilters.length > 0) {
      setSelectedPeriodos([...enabledPeriodosForFilters]);
    }
  };

  const handleToggleSociedad = (code: string) => {
    setSelectedSociedades((prev) =>
      prev.includes(code) ? prev.filter((s) => s !== code) : [...prev, code]
    );
  };


  // Overrides opcionales en sesión cuando el usuario usa el botón "Sustituir"
  const [manualInventarioOverride, setManualInventarioOverride] = useState<DetalleConceptoRow[] | null>(null);
  const [manualCostoOverride, setManualCostoOverride] = useState<DetalleConceptoRow[] | null>(null);

  // Cuando llegan datos nuevos desde Google Sheets, limpiar overrides manuales para mostrar la data oficial
  useEffect(() => {
    if (hasLiveSheetData) {
      setManualInventarioOverride(null);
      setManualCostoOverride(null);
    }
  }, [inventario, hasLiveSheetData]);

  const [isEditModalOpen, setIsEditModalOpen] = useState<'inventario' | 'costo' | null>(null);
  const [editList, setEditList] = useState<DetalleConceptoRow[]>([]);

  const matchesActiveFilters = (r: { ano: string; periodo: string; sociedad: string }) => {
    if (selectedAnio !== 'all' && r.ano && r.ano !== selectedAnio) return false;
    if (selectedPeriodos.length > 0 && r.periodo && !selectedPeriodos.includes(r.periodo)) return false;
    if (selectedSociedades.length > 0 && r.sociedad && !selectedSociedades.includes(r.sociedad)) return false;
    return true;
  };

  const filteredSummaryRows = useMemo(
    () => allSummaryRows.filter(matchesActiveFilters),
    [allSummaryRows, selectedAnio, selectedPeriodos, selectedSociedades]
  );

  const filteredDetailRows = useMemo(
    () => allDetailRows.filter(matchesActiveFilters),
    [allDetailRows, selectedAnio, selectedPeriodos, selectedSociedades]
  );

  const sheetPartidasInventario = useMemo(
    () => filteredDetailRows.filter((r) => r.rubroTipo === 'inventarios'),
    [filteredDetailRows]
  );

  const sheetPartidasCostoVentas = useMemo(
    () => filteredDetailRows.filter((r) => r.rubroTipo === 'costo_ventas'),
    [filteredDetailRows]
  );

  const displayedPartidasInventario = useMemo(() => {
    if (manualInventarioOverride) {
      return manualInventarioOverride.map((row, idx) => ({
        id: `manual-inv-${idx}`,
        concepto: row.concepto,
        importe: parseAmountNumber(row.importe),
        periodo: '',
        sociedad: '',
      }));
    }
    return sheetPartidasInventario;
  }, [manualInventarioOverride, sheetPartidasInventario]);

  const displayedPartidasCostoVentas = useMemo(() => {
    if (manualCostoOverride) {
      return manualCostoOverride.map((row, idx) => ({
        id: `manual-cto-${idx}`,
        concepto: row.concepto,
        importe: parseAmountNumber(row.importe),
        periodo: '',
        sociedad: '',
      }));
    }
    return sheetPartidasCostoVentas;
  }, [manualCostoOverride, sheetPartidasCostoVentas]);

  const totalPartidasInventarioNum = useMemo(
    () => displayedPartidasInventario.reduce((acc, row) => acc + row.importe, 0),
    [displayedPartidasInventario]
  );

  const totalPartidasCostoVentasNum = useMemo(
    () => displayedPartidasCostoVentas.reduce((acc, row) => acc + row.importe, 0),
    [displayedPartidasCostoVentas]
  );

  const handleOpenEdit = (tipo: 'inventario' | 'costo') => {
    setIsEditModalOpen(tipo);
    const source = tipo === 'inventario' ? displayedPartidasInventario : displayedPartidasCostoVentas;
    setEditList(
      source.length > 0
        ? source.map((r) => ({ concepto: r.concepto, importe: formatEditableAmountStr(r.importe) }))
        : [{ concepto: 'Nuevo Concepto', importe: '0' }]
    );
  };

  const handleSaveEdit = () => {
    if (isEditModalOpen === 'inventario') {
      setManualInventarioOverride(editList);
    } else if (isEditModalOpen === 'costo') {
      setManualCostoOverride(editList);
    }
    setIsEditModalOpen(null);
  };

  const handleResetDefaults = () => {
    if (isEditModalOpen === 'inventario') {
      setManualInventarioOverride(null);
      setEditList(
        sheetPartidasInventario.map((r) => ({
          concepto: r.concepto,
          importe: formatEditableAmountStr(r.importe),
        }))
      );
    } else if (isEditModalOpen === 'costo') {
      setManualCostoOverride(null);
      setEditList(
        sheetPartidasCostoVentas.map((r) => ({
          concepto: r.concepto,
          importe: formatEditableAmountStr(r.importe),
        }))
      );
    }
  };

  const handleAddEditRow = () => {
    setEditList((prev) => [...prev, { concepto: 'Nuevo Concepto', importe: '0' }]);
  };

  const handleRemoveEditRow = (idx: number) => {
    setEditList((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleUpdateEditField = (idx: number, field: 'concepto' | 'importe', val: string) => {
    setEditList((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [field]: val } : item))
    );
  };

  const handleScrollToTop = () => {
    const el = document.getElementById('reporte-indice-general');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  // Close dropdowns on click outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (periodoDropdownRef.current && !periodoDropdownRef.current.contains(target)) {
        setIsPeriodoOpen(false);
      }
      if (anioDropdownRef.current && !anioDropdownRef.current.contains(target)) {
        setIsAnioOpen(false);
      }
      if (sociedadDropdownRef.current && !sociedadDropdownRef.current.contains(target)) {
        setIsSociedadOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // KPI Global dinámico sobre las filas visibles (incluye valores en 0)
  const kpiGlobal = useMemo(() => {
    const vals = filteredSummaryRows
      .map((r) => r.kpi)
      .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
    if (vals.length > 0) {
      return Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1));
    }
    return hasLiveSheetData && inventario ? inventario.kpiGlobal : INVENTARIO_METADATA.kpiGlobal;
  }, [filteredSummaryRows, hasLiveSheetData, inventario]);

  // Tarjetas dinámicas de KPI por Periodo disponible (acorde a Año y Sociedad)
  const periodSummaryCards = useMemo(() => {
    const byPeriod = new Map<string, number[]>();
    allSummaryRows.forEach((r) => {
      if (selectedAnio !== 'all' && r.ano && r.ano !== selectedAnio) return;
      if (selectedSociedades.length > 0 && r.sociedad && !selectedSociedades.includes(r.sociedad)) return;
      if (!r.periodo) return;
      if (typeof r.kpi === 'number' && Number.isFinite(r.kpi)) {
        const list = byPeriod.get(r.periodo) || [];
        list.push(r.kpi);
        byPeriod.set(r.periodo, list);
      }
    });

    const ordered = enabledPeriodosForFilters.filter((p) => byPeriod.has(p));
    return ordered.map((p) => {
      const vals = byPeriod.get(p) || [];
      const avg = vals.length > 0 ? Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1)) : 0;
      const numMatch = /^Q(\d+)$/i.exec(p);
      return {
        periodo: p,
        kpi: avg,
        subtitle: numMatch ? `Periodo ${numMatch[1]}` : 'Cierre del periodo',
      };
    });
  }, [allSummaryRows, enabledPeriodosForFilters, selectedAnio, selectedSociedades]);

  const contralorResponsable = useMemo(() => {
    const set = new Set<string>();
    filteredSummaryRows.forEach((r) => {
      if (r.contralor) set.add(r.contralor.toUpperCase());
    });
    if (set.size === 0) {
      filteredDetailRows.forEach((r) => {
        if (r.contralor) set.add(r.contralor.toUpperCase());
      });
    }
    if (set.size > 0) return Array.from(set).join(' / ');
    return hasLiveSheetData && inventario
      ? inventario.contralorResponsable
      : INVENTARIO_METADATA.contralorResponsable;
  }, [filteredSummaryRows, filteredDetailRows, hasLiveSheetData, inventario]);

  const sociedadDisplayText = useMemo(() => {
    if (selectedSociedades.length > 0) {
      const labels = allDatasetSociedades
        .filter((s) => selectedSociedades.includes(s.sociedad))
        .map((s) => s.label);
      if (labels.length > 0) return labels.join(' · ');
    }
    if (allDatasetSociedades.length === 1) {
      return allDatasetSociedades[0].label;
    }
    if (allDatasetSociedades.length > 1) {
      return `Todas (${allDatasetSociedades.length} sociedades)`;
    }
    return INVENTARIO_METADATA.sociedad;
  }, [selectedSociedades, allDatasetSociedades]);

  const visiblePeriodosCount = useMemo(
    () => new Set(filteredSummaryRows.map((r) => r.periodo).filter(Boolean)).size,
    [filteredSummaryRows]
  );

  const visibleSociedadesCount = useMemo(
    () => new Set(filteredSummaryRows.map((r) => r.sociedad).filter(Boolean)).size,
    [filteredSummaryRows]
  );

  const showDetailPeriodBadge = useMemo(
    () => new Set(filteredDetailRows.map((r) => r.periodo).filter(Boolean)).size > 1,
    [filteredDetailRows]
  );

  const showDetailSociedadBadge = useMemo(
    () => new Set(filteredDetailRows.map((r) => r.sociedad).filter(Boolean)).size > 1,
    [filteredDetailRows]
  );

  const kpiStatusLabel =
    kpiGlobal >= 2.8 ? 'Óptimo' : kpiGlobal >= 2.0 ? 'En seguimiento' : 'Crítico';
  const kpiBadgeStatus =
    kpiGlobal >= 2.8
      ? { label: 'META CUMPLIDA', cls: 'bg-emerald-600 border-emerald-500', icon: CheckCircle2 }
      : kpiGlobal >= 2.0
      ? { label: 'EN SEGUIMIENTO', cls: 'bg-amber-600 border-amber-500', icon: AlertCircle }
      : { label: 'EN ATENCIÓN', cls: 'bg-rose-600 border-rose-500', icon: AlertCircle };
  const KpiBadgeIcon = kpiBadgeStatus.icon;

  const periodoButtonText = useMemo(() => {
    if (
      enabledPeriodosForFilters.length > 1 &&
      enabledPeriodosForFilters.every((p) => selectedPeriodos.includes(p))
    ) {
      return `Todos (${enabledPeriodosForFilters.join(', ')})`;
    }
    return selectedPeriodos.length > 0 ? selectedPeriodos.join(', ') : 'Todos';
  }, [enabledPeriodosForFilters, selectedPeriodos]);

  const showInventariosDetail = true;
  const showCtoVtasDetail = true;

  return (
    <div
      id="rubro-inventario-cto-vtas"
      className={`bg-white rounded-2xl border-2 border-[#8A185B]/30 shadow-md overflow-hidden scroll-mt-24 transition-all ${className}`}
    >
      {/* Header del Rubro con gradiente corporativo #8A185B */}
      <div className="bg-gradient-to-r from-[#8A185B] via-[#7D1A56] to-[#661144] text-white p-5 sm:p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b-2 border-[#E86C1D] shadow-md">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-[#661144] text-white flex items-center justify-center font-black text-xl shadow-md border-2 border-white/40 shrink-0">
            {rubroNumero}
          </div>
          <div>
            <h3 className="text-xl sm:text-2xl font-black text-white uppercase tracking-wide drop-shadow-xs">
              KPI INVENTARIO / COSTO DE VENTAS
            </h3>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-end md:self-center">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black text-white border shadow-2xs ${kpiBadgeStatus.cls}`}
          >
            <KpiBadgeIcon className="w-3.5 h-3.5 text-white" />
            {kpiBadgeStatus.label} (KPI {kpiGlobal.toFixed(1)})
          </span>


          <PdfExportButton
            elementId="rubro-inventario-cto-vtas"
            title="KPI INVENTARIO / COSTO DE VENTAS"
            kpiSubtitle={`${kpiBadgeStatus.label} • KPI ${kpiGlobal.toFixed(1)}`}
            periodo={selectedPeriodos.join(', ')}
            filename="Liverpool_KPI_Inventario_Cto_Vtas_Direccion"
          />

          <button
            type="button"
            onClick={handleScrollToTop}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-black bg-white/15 hover:bg-white/25 text-white border border-white/30 transition-all shadow-2xs cursor-pointer active:scale-95"
            title="Volver al Índice General"
          >
            <ArrowUp className="w-3.5 h-3.5" />
            Volver al Índice
          </button>
        </div>
      </div>

      {syncError && !hasLiveSheetData && (
        <div className="mx-5 mt-4 px-4 py-2.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 font-semibold">
          {syncError}
        </div>
      )}

      {/* KPI Cards de Resumen */}
      <div
        className={`p-5 sm:p-6 bg-pink-50/40 border-b border-pink-100 grid grid-cols-1 gap-4 ${
          periodSummaryCards.length <= 1
            ? 'sm:grid-cols-3'
            : periodSummaryCards.length === 2
            ? 'sm:grid-cols-2 lg:grid-cols-4'
            : 'sm:grid-cols-2 lg:grid-cols-5'
        }`}
      >
        {/* KPI Global */}
        <div className="bg-white p-4 rounded-xl border border-pink-100 shadow-2xs">
          <p className="text-xs font-bold text-slate-700 uppercase tracking-wider">KPI Global</p>
          <div className="flex items-baseline gap-2 mt-1">
            <span
              className={`text-2xl font-black ${
                kpiGlobal >= 2.8
                  ? 'text-emerald-600'
                  : kpiGlobal >= 2.0
                  ? 'text-amber-600'
                  : 'text-rose-600'
              }`}
            >
              {kpiGlobal.toFixed(1)}
            </span>
            <span
              className={`text-xs font-bold ${
                kpiGlobal >= 2.8
                  ? 'text-emerald-700'
                  : kpiGlobal >= 2.0
                  ? 'text-amber-700'
                  : 'text-rose-700'
              }`}
            >
              {kpiStatusLabel}
            </span>
          </div>
          <p className="text-[11px] text-slate-600 mt-0.5">Meta requerida: 3.0</p>
        </div>

        {/* Tarjetas dinámicas por Periodo con datos */}
        {(periodSummaryCards.length > 0
          ? periodSummaryCards
          : [{ periodo: 'Q2', kpi: kpiGlobal, subtitle: 'Periodo 2' }]
        ).map((card) => (
          <div key={card.periodo} className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
            <p className="text-xs font-bold text-slate-700 uppercase tracking-wider">
              Periodo {card.periodo}
            </p>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-2xl font-black text-slate-800">{card.kpi.toFixed(1)}</span>
              <span className="text-xs text-slate-600 font-semibold">{card.subtitle}</span>
            </div>
            <p className="text-[11px] text-slate-600 mt-0.5">Cierre del periodo</p>
          </div>
        ))}

        {/* Contralor Responsable */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <p className="text-xs font-bold text-slate-700 uppercase tracking-wider">CONTRALOR RESPONSABLE</p>
          <div className="mt-1">
            <span className="text-sm font-black text-slate-900 block tracking-tight">
              {contralorResponsable}
            </span>
            <span className="text-[11px] font-bold text-[#8A185B] uppercase tracking-wide block mt-0.5">
              INVENTARIOS Y COSTOS
            </span>
          </div>
        </div>
      </div>

      {/* Contenido Principal de Tableros */}
      <div className="p-5 sm:p-7 space-y-8">
        
        {/* Ficha contextual con Sociedad y los botones desplegables interactivos de Año, Sociedad y Periodo */}
        <div className="bg-pink-50/70 border border-pink-200/90 rounded-xl p-3 sm:p-3.5 flex flex-col md:flex-row md:items-center md:justify-between gap-3 text-xs font-semibold text-slate-800">
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 text-[15px]">
            <span className="text-slate-500 uppercase tracking-wider font-bold">SOCIEDAD:</span>
            <span className="font-black text-slate-900">{sociedadDisplayText}</span>
          </div>

          {/* Grupo de Controles Interactivos de Filtros */}
          <div className="flex flex-wrap items-center gap-2.5 self-start md:self-auto">

            {/* Filtro de Año (si hay años en la hoja) */}
            {allDatasetYears.length > 1 && (
              <div className="relative inline-block" ref={anioDropdownRef}>
                <button
                  type="button"
                  onClick={() => setIsAnioOpen((prev) => !prev)}
                  className="inline-flex items-center rounded-lg border-2 border-[#D4006E] bg-white text-xs sm:text-sm font-bold shadow-xs hover:bg-pink-50/50 transition-colors cursor-pointer overflow-hidden"
                  title="Filtrar por Año"
                >
                  <span className="px-3 py-1.5 border-r border-[#D4006E] bg-pink-100/70 text-[#96004D] font-black uppercase">
                    Año
                  </span>
                  <span className="px-3 py-1.5 min-w-[60px] text-center font-black text-[#D4006E] flex items-center justify-center gap-1.5">
                    {selectedAnio === 'all' ? 'Todos' : selectedAnio}
                    <ChevronDown className={`w-3.5 h-3.5 text-[#D4006E] transition-transform duration-200 ${isAnioOpen ? 'rotate-180' : ''}`} />
                  </span>
                </button>
                {isAnioOpen && (
                  <div className="absolute right-0 mt-1 w-44 bg-white border-2 border-[#D4006E]/30 rounded-xl shadow-xl z-20 py-1 text-xs sm:text-sm">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedAnio('all');
                        setIsAnioOpen(false);
                      }}
                      className={`w-full text-left px-3.5 py-2 flex items-center justify-between cursor-pointer ${
                        selectedAnio === 'all' ? 'bg-pink-100/80 text-[#96004D] font-black' : 'text-slate-700 hover:bg-pink-50/50 font-semibold'
                      }`}
                    >
                      <span>Todos</span>
                      {selectedAnio === 'all' && <Check className="w-4 h-4 text-[#D4006E]" />}
                    </button>
                    {allDatasetYears.map((yr) => (
                      <button
                        key={yr}
                        type="button"
                        onClick={() => {
                          setSelectedAnio(yr);
                          setIsAnioOpen(false);
                        }}
                        className={`w-full text-left px-3.5 py-2 flex items-center justify-between cursor-pointer ${
                          selectedAnio === yr ? 'bg-pink-100/80 text-[#96004D] font-black' : 'text-slate-700 hover:bg-pink-50/50 font-semibold'
                        }`}
                      >
                        <span>{yr}</span>
                        {selectedAnio === yr && <Check className="w-4 h-4 text-[#D4006E]" />}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Filtro de Sociedad (cuando existen varias sociedades en la hoja) */}
            {allDatasetSociedades.length > 1 && (
              <div className="relative inline-block" ref={sociedadDropdownRef}>
                <button
                  type="button"
                  onClick={() => setIsSociedadOpen((prev) => !prev)}
                  className="inline-flex items-center rounded-lg border-2 border-[#D4006E] bg-white text-xs sm:text-sm font-bold shadow-xs hover:bg-pink-50/50 transition-colors cursor-pointer overflow-hidden"
                  title="Filtrar por Sociedad (Múltiple)"
                >
                  <span className="px-3 py-1.5 border-r border-[#D4006E] bg-pink-100/70 text-[#96004D] font-black uppercase">
                    Sociedad
                  </span>
                  <span className="px-3 py-1.5 min-w-[70px] text-center font-black text-[#D4006E] flex items-center justify-center gap-1.5">
                    {selectedSociedades.length === 0 ? 'Todas' : selectedSociedades.join(', ')}
                    <ChevronDown className={`w-3.5 h-3.5 text-[#D4006E] transition-transform duration-200 ${isSociedadOpen ? 'rotate-180' : ''}`} />
                  </span>
                </button>
                {isSociedadOpen && (
                  <div className="absolute right-0 mt-1 w-72 max-h-64 overflow-y-auto bg-white border-2 border-[#D4006E]/30 rounded-xl shadow-xl z-20 py-1 text-xs sm:text-sm">
                    <div className="px-3 py-1.5 text-[11px] font-bold text-slate-400 uppercase tracking-wider border-b border-pink-100 flex items-center justify-between">
                      <span>Sociedades (Múltiple)</span>
                      <button
                        type="button"
                        onClick={() => setSelectedSociedades([])}
                        className="text-[10px] text-[#D4006E] hover:underline font-bold cursor-pointer"
                      >
                        Todas
                      </button>
                    </div>
                    {allDatasetSociedades.map((s) => {
                      const isSel = selectedSociedades.includes(s.sociedad);
                      return (
                        <button
                          key={s.sociedad}
                          type="button"
                          onClick={() => handleToggleSociedad(s.sociedad)}
                          className={`w-full text-left px-3.5 py-2 flex items-center justify-between gap-2 cursor-pointer ${
                            isSel ? 'bg-pink-100/80 text-[#96004D] font-black' : 'text-slate-700 hover:bg-pink-50/50 font-semibold'
                          }`}
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <input
                              type="checkbox"
                              checked={isSel}
                              readOnly
                              className="accent-[#D4006E] w-3.5 h-3.5 rounded pointer-events-none shrink-0"
                            />
                            <span className="truncate">{s.label}</span>
                          </div>
                          {isSel && <Check className="w-4 h-4 text-[#D4006E] shrink-0" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Selector desplegable de Periodo (Selección Múltiple) */}
            <div className="relative inline-block" ref={periodoDropdownRef}>
              <button
                type="button"
                id="btn-desplegable-periodo"
                onClick={() => setIsPeriodoOpen((prev) => !prev)}
                className="inline-flex items-center rounded-lg border-2 border-[#D4006E] bg-white text-xs sm:text-sm font-bold shadow-xs hover:bg-pink-50/50 transition-colors cursor-pointer overflow-hidden"
                title="Seleccionar Periodo (Múltiple)"
              >
                <span className="px-3.5 py-1.5 border-r border-[#D4006E] bg-pink-100/70 text-[#96004D] font-black uppercase">
                  Periodo
                </span>
                <span className="px-3 py-1.5 min-w-[70px] text-center font-black text-[#D4006E] flex items-center justify-center gap-1.5">
                  {periodoButtonText}
                  <ChevronDown className={`w-3.5 h-3.5 text-[#D4006E] transition-transform duration-200 ${isPeriodoOpen ? 'rotate-180' : ''}`} />
                </span>
              </button>

              {/* Menú desplegable Periodo */}
              {isPeriodoOpen && (
                <div 
                  id="menu-desplegable-periodo"
                  className="absolute right-0 mt-1 w-56 bg-white border-2 border-[#D4006E]/30 rounded-xl shadow-xl z-20 py-1 text-xs sm:text-sm animate-in fade-in zoom-in-95 duration-150"
                >
                  <div className="px-3 py-1.5 text-[11px] font-bold text-slate-400 uppercase tracking-wider border-b border-pink-100 flex items-center justify-between">
                    <span>Periodos (Múltiple)</span>
                    <button
                      type="button"
                      onClick={handleSelectAllPeriodos}
                      className="text-[10px] text-[#D4006E] hover:underline font-bold cursor-pointer"
                    >
                      Todos
                    </button>
                  </div>
                  {periodosDisponibles.map((p) => {
                    const isSelected = selectedPeriodos.includes(p.id);
                    return (
                      <button
                        key={p.id}
                        type="button"
                        disabled={p.disabled}
                        onClick={() => {
                          if (p.disabled) return;
                          handleTogglePeriodo(p.id);
                        }}
                        className={`w-full text-left px-3.5 py-2 flex items-center justify-between transition-colors ${
                          p.disabled
                            ? 'opacity-40 cursor-not-allowed bg-slate-50/80 text-slate-400'
                            : isSelected
                            ? 'bg-pink-100/80 text-[#96004D] font-black cursor-pointer'
                            : 'text-slate-700 hover:bg-pink-50/50 font-semibold cursor-pointer'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            disabled={p.disabled}
                            readOnly
                            className="accent-[#D4006E] w-3.5 h-3.5 rounded pointer-events-none"
                          />
                          <span>{p.label}</span>
                          {p.disabled && (
                            <span className="text-[10px] font-bold text-slate-400 bg-slate-200/80 px-1.5 py-0.5 rounded uppercase">
                              Sin datos
                            </span>
                          )}
                        </div>
                        {isSelected && !p.disabled && <Check className="w-4 h-4 text-[#D4006E]" />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ===================================================================== */}
        {/* TABLERO 1: INVENTARIO Y COSTO DE VENTAS (PARTIDAS EN CONCILIACIÓN)    */}
        {/* ===================================================================== */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-3 pb-1 flex-wrap">
            <h4 className="text-sm sm:text-base font-black text-[#96004D] uppercase tracking-wide flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#D4006E]" />
              Inventario y costo de ventas (partidas en conciliación)
            </h4>
            <div className="flex items-center gap-2 flex-wrap">
              <CurrencyUnitToggle />
            </div>
          </div>

          {/* Tabla 1 en colores corporativos #8A185B */}
          <div className="overflow-x-auto rounded-xl border-2 border-[#8A185B]/30 shadow-xs">
            <table className="w-full text-left text-xs sm:text-sm border-collapse font-sans min-w-[650px]">
              <thead>
                <tr className="bg-[#8A185B] text-white font-black text-xs uppercase tracking-wider border-b-2 border-[#E86C1D]">
                  {visiblePeriodosCount > 1 && (
                    <th scope="col" className="py-2.5 px-4">Periodo</th>
                  )}
                  {visibleSociedadesCount > 1 && (
                    <th scope="col" className="py-2.5 px-4">Sociedad</th>
                  )}
                  <th scope="col" className="py-2.5 px-4">Rubro</th>
                  <th scope="col" className="py-2.5 px-4">Contralor</th>
                  <th scope="col" className="py-2.5 px-4 text-right">Sistema SAP</th>
                  <th scope="col" className="py-2.5 px-4 text-right">Sistema BW</th>
                  <th scope="col" className="py-2.5 px-4 text-right">Diferencia</th>
                  <th scope="col" className="py-2.5 px-4 text-center">KPI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-pink-100 bg-white text-slate-800">
                {filteredSummaryRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6 + (visiblePeriodosCount > 1 ? 1 : 0) + (visibleSociedadesCount > 1 ? 1 : 0)}
                      className="py-6 px-4 text-center text-slate-500 font-medium"
                    >
                      Sin registros de resumen para los filtros seleccionados.
                    </td>
                  </tr>
                ) : (
                  filteredSummaryRows.map((row) => {
                    const sapRes =
                      row.sistemaSap !== null
                        ? formatCurrencyValue(row.sistemaSap, unit, { decimals: 0 })
                        : { formatted: '—', isNegative: false };
                    const bwRes =
                      row.sistemaBw !== null
                        ? formatCurrencyValue(row.sistemaBw, unit, { decimals: 0 })
                        : { formatted: '—', isNegative: false };
                    const difRes =
                      row.diferencia !== null
                        ? formatCurrencyValue(row.diferencia, unit, { decimals: 0 })
                        : { formatted: '—', isNegative: false };
                    const kpiSem = row.kpi !== null ? getKpiSemaforo(row.kpi) : null;

                    return (
                      <tr key={row.id} className="hover:bg-pink-50/50 transition-colors">
                        {visiblePeriodosCount > 1 && (
                          <td className="py-3 px-4 font-bold text-[#96004D]">{row.periodo || '—'}</td>
                        )}
                        {visibleSociedadesCount > 1 && (
                          <td className="py-3 px-4 font-semibold text-slate-700">{row.sociedad || '—'}</td>
                        )}
                        <td className="py-3 px-4 font-bold text-slate-900">{row.rubro}</td>
                        <td className="py-3 px-4 text-slate-700 font-medium">{row.contralor || '—'}</td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-800 font-medium">{sapRes.formatted}</td>
                        <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-800 font-medium">{bwRes.formatted}</td>
                        <td className={`py-3 px-4 text-right font-mono tabular-nums font-bold ${
                          difRes.isNegative ? 'text-red-600' : 'text-slate-900'
                        }`}>
                          {difRes.formatted}
                        </td>
                        <td
                          className={`py-3 px-4 text-center font-mono tabular-nums font-bold ${
                            kpiSem ? `${kpiSem.bg} ${kpiSem.text}` : 'text-slate-400'
                          }`}
                        >
                          {kpiSem ? kpiSem.formatted : '—'}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* ===================================================================== */}
        {/* DETALLE DE PARTIDAS EN CONCILIACIÓN POR CONCEPTO                       */}
        {/* ===================================================================== */}
        <div className="space-y-4 pt-4 border-t border-pink-100">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h4 className="text-sm sm:text-base font-black text-[#96004D] uppercase tracking-wide flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#D4006E]" />
              Detalle de partidas en conciliación por concepto
            </h4>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
            
            {/* TABLERO DETALLE 1: Partidas en conciliación Inventario */}
            {showInventariosDetail && (
              <div className="h-full flex flex-col justify-between">
                <div className="overflow-x-auto rounded-xl border-2 border-[#8A185B]/30 shadow-xs bg-white h-full flex flex-col justify-between">
                  <table className="w-full text-left text-xs sm:text-sm border-collapse font-sans h-full">
                    <thead>
                      <tr className="h-14">
                        <th
                          colSpan={2}
                          className="bg-[#8A185B] text-white font-black text-xs sm:text-sm uppercase tracking-wider py-2 px-3 text-center border-b-2 border-[#E86C1D] h-14"
                        >
                          <div className="flex items-center justify-between h-full gap-2">
                            <span className="w-16 shrink-0" />
                            <span className="text-center font-black tracking-wide leading-tight">
                              PARTIDAS EN CONCILIACIÓN INVENTARIO
                            </span>
                            <button
                              type="button"
                              onClick={() => handleOpenEdit('inventario')}
                              className="inline-flex items-center justify-center gap-1 px-2.5 py-1 rounded-md bg-white/20 hover:bg-white text-white hover:text-[#96004D] text-[11px] font-bold transition-all shadow-xs cursor-pointer shrink-0"
                              title="Sustituir o editar las partidas de Inventario"
                            >
                              <Edit3 className="w-3 h-3" />
                              <span>Sustituir</span>
                            </button>
                          </div>
                        </th>
                      </tr>
                      <tr className="bg-pink-100/80 text-[#96004D] font-black text-xs uppercase tracking-wider border-b border-pink-200 h-9">
                        <th scope="col" className="py-2 px-4">Concepto</th>
                        <th scope="col" className="py-2 px-4 text-right">Importe</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-pink-100 bg-white text-slate-800">
                      {displayedPartidasInventario.length === 0 ? (
                        <tr className="h-11">
                          <td colSpan={2} className="py-4 px-4 text-center text-slate-400 italic text-xs">
                            Sin partidas en conciliación de Inventario para los filtros seleccionados.
                          </td>
                        </tr>
                      ) : (
                        displayedPartidasInventario.map((item) => {
                          const impRes = formatCurrencyValue(item.importe, unit, { decimals: 0 });
                          return (
                            <tr key={item.id} className="hover:bg-pink-50/50 transition-colors h-11">
                              <td className="py-2.5 px-4 font-medium text-slate-800">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span>{item.concepto}</span>
                                  {showDetailPeriodBadge && item.periodo && (
                                    <span className="text-[10px] font-bold text-[#96004D] bg-pink-100/80 px-1.5 py-0.5 rounded">
                                      {item.periodo}
                                    </span>
                                  )}
                                  {showDetailSociedadBadge && item.sociedad && (
                                    <span className="text-[10px] font-bold text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded">
                                      Soc. {item.sociedad}
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className={`py-2.5 px-4 text-right font-mono tabular-nums font-semibold ${
                                impRes.isNegative ? 'text-red-600 font-bold' : 'text-slate-900'
                              }`}>
                                {impRes.formatted}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                    <tfoot>
                      <tr className="bg-pink-50 border-t-2 border-[#96004D] font-black text-slate-900 h-12">
                        <td className="py-3 px-4 font-black text-[#96004D] uppercase text-xs">
                          TOTAL PARTIDAS EN CONCILIACIÓN
                        </td>
                        <td className={`py-3 px-4 text-right font-mono tabular-nums font-black text-sm ${
                          formatCurrencyValue(totalPartidasInventarioNum, unit, { decimals: 0 }).isNegative ? 'text-red-600' : 'text-[#96004D]'
                        }`}>
                          {formatCurrencyValue(totalPartidasInventarioNum, unit, { decimals: 0 }).formatted}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            )}

            {/* TABLERO DETALLE 2: Partidas en conciliación costo de ventas */}
            {showCtoVtasDetail && (
              <div className="h-full flex flex-col justify-between">
                <div className="overflow-x-auto rounded-xl border-2 border-[#8A185B]/30 shadow-xs bg-white h-full flex flex-col justify-between">
                  <table className="w-full text-left text-xs sm:text-sm border-collapse font-sans h-full">
                    <thead>
                      <tr className="h-14">
                        <th
                          colSpan={2}
                          className="bg-[#8A185B] text-white font-black text-xs sm:text-sm uppercase tracking-wider py-2 px-3 text-center border-b-2 border-[#E86C1D] h-14"
                        >
                          <div className="flex items-center justify-between h-full gap-2">
                            <span className="w-16 shrink-0" />
                            <span className="text-center font-black tracking-wide leading-tight">
                              PARTIDAS EN CONCILIACIÓN COSTO DE VENTAS
                            </span>
                            <button
                              type="button"
                              onClick={() => handleOpenEdit('costo')}
                              className="inline-flex items-center justify-center gap-1 px-2.5 py-1 rounded-md bg-white/20 hover:bg-white text-white hover:text-[#96004D] text-[11px] font-bold transition-all shadow-xs cursor-pointer shrink-0"
                              title="Sustituir o editar las partidas de Costo de ventas"
                            >
                              <Edit3 className="w-3 h-3" />
                              <span>Sustituir</span>
                            </button>
                          </div>
                        </th>
                      </tr>
                      <tr className="bg-pink-100/80 text-[#96004D] font-black text-xs uppercase tracking-wider border-b border-pink-200 h-9">
                        <th scope="col" className="py-2 px-4">Concepto</th>
                        <th scope="col" className="py-2 px-4 text-right">Importe</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-pink-100 bg-white text-slate-800">
                      {displayedPartidasCostoVentas.length === 0 ? (
                        <tr className="h-11">
                          <td colSpan={2} className="py-4 px-4 text-center text-slate-400 italic text-xs">
                            Sin partidas en conciliación de Costo de ventas para los filtros seleccionados.
                          </td>
                        </tr>
                      ) : (
                        displayedPartidasCostoVentas.map((item) => {
                          const impRes = formatCurrencyValue(item.importe, unit, { decimals: 0 });
                          return (
                            <tr key={item.id} className="hover:bg-pink-50/50 transition-colors h-11">
                              <td className="py-2.5 px-4 font-medium text-slate-800">
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span>{item.concepto}</span>
                                  {showDetailPeriodBadge && item.periodo && (
                                    <span className="text-[10px] font-bold text-[#96004D] bg-pink-100/80 px-1.5 py-0.5 rounded">
                                      {item.periodo}
                                    </span>
                                  )}
                                  {showDetailSociedadBadge && item.sociedad && (
                                    <span className="text-[10px] font-bold text-slate-600 bg-slate-100 px-1.5 py-0.5 rounded">
                                      Soc. {item.sociedad}
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className={`py-2.5 px-4 text-right font-mono tabular-nums font-semibold ${
                                impRes.isNegative ? 'text-red-600 font-bold' : 'text-slate-900'
                              }`}>
                                {impRes.formatted}
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                    <tfoot>
                      <tr className="bg-pink-50 border-t-2 border-[#96004D] font-black text-slate-900 h-12">
                        <td className="py-3 px-4 font-black text-[#96004D] uppercase text-xs">
                          TOTAL PARTIDAS EN CONCILIACIÓN
                        </td>
                        <td className={`py-3 px-4 text-right font-mono tabular-nums font-black text-sm ${
                          formatCurrencyValue(totalPartidasCostoVentasNum, unit, { decimals: 0 }).isNegative ? 'text-red-600' : 'text-[#96004D]'
                        }`}>
                          {formatCurrencyValue(totalPartidasCostoVentasNum, unit, { decimals: 0 }).formatted}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>
            )}

          </div>
        </div>

      </div>


      {/* Modal para Sustituir / Editar Partidas en Conciliación */}
      {isEditModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl shadow-2xl border-2 border-[#D4006E] max-w-xl w-full overflow-hidden animate-in zoom-in-95 duration-200 max-h-[90vh] flex flex-col">
            <div className="bg-gradient-to-r from-[#B0005B] to-[#D4006E] px-6 py-4 text-white flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <Edit3 className="w-5 h-5 text-pink-200" />
                <h3 className="text-base font-black uppercase tracking-wider">
                  Sustituir Partidas: {isEditModalOpen === 'inventario' ? 'Inventario' : 'Costo de Ventas'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsEditModalOpen(null)}
                className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-white/20 text-white transition-colors cursor-pointer"
                title="Cerrar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4">
              <p className="text-xs text-slate-600">
                Sustituye los conceptos e importes de las partidas en conciliación. Los cambios se reflejarán inmediatamente en el reporte.
              </p>

              <div className="space-y-2.5">
                {editList.map((row, idx) => (
                  <div key={idx} className="flex items-center gap-2 bg-pink-50/40 p-2 rounded-xl border border-pink-100">
                    <div className="flex-1">
                      <label className="text-[10px] font-bold text-slate-500 uppercase block mb-0.5">
                        Concepto {idx + 1}
                      </label>
                      <input
                        type="text"
                        value={row.concepto}
                        onChange={(e) => handleUpdateEditField(idx, 'concepto', e.target.value)}
                        placeholder="Nombre del concepto..."
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 focus:border-[#D4006E] focus:ring-1 focus:ring-[#D4006E] outline-none bg-white font-medium"
                      />
                    </div>
                    <div className="w-40">
                      <label className="text-[10px] font-bold text-slate-500 uppercase block mb-0.5">
                        Importe
                      </label>
                      <input
                        type="text"
                        value={row.importe}
                        onChange={(e) => handleUpdateEditField(idx, 'importe', e.target.value)}
                        placeholder="Ej. 1,000,000 o (500,000)"
                        className="w-full px-2.5 py-1.5 text-xs rounded-lg border border-slate-300 focus:border-[#D4006E] focus:ring-1 focus:ring-[#D4006E] outline-none bg-white font-mono text-right font-bold"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveEditRow(idx)}
                      disabled={editList.length <= 1}
                      className="mt-4 p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                      title="Eliminar partida"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={handleAddEditRow}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-[#D4006E] bg-pink-50 hover:bg-pink-100 rounded-lg border border-pink-200 transition-colors cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Agregar concepto</span>
                </button>

                <div className="text-right">
                  <span className="text-xs text-slate-500 mr-2">Total calculado:</span>
                  <span className="text-xs sm:text-sm font-black font-mono text-[#96004D]">
                    ${editList.reduce((acc, r) => acc + parseAmountNumber(r.importe), 0).toLocaleString('es-MX')}
                  </span>
                </div>
              </div>
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between shrink-0">
              <button
                type="button"
                onClick={handleResetDefaults}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold text-slate-600 hover:text-slate-800 hover:bg-slate-200/60 rounded-lg transition-colors cursor-pointer"
                title="Restablecer valores originales por defecto"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restablecer originales</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(null)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-200 rounded-xl transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={handleSaveEdit}
                  className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-black text-white bg-[#D4006E] hover:bg-[#B0005B] rounded-xl shadow-xs transition-all cursor-pointer active:scale-95"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Guardar y Sustituir</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

