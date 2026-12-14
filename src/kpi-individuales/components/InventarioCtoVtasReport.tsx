import React, { useState, useRef, useEffect, useMemo } from 'react';
import { ArrowUp, AlertCircle, ChevronDown, Check, ExternalLink, Link2, X, Edit3, Plus, Trash2, RotateCcw } from 'lucide-react';
import {
  INVENTARIO_CTO_VTAS_ROWS,
  DETALLE_PARTIDAS_INVENTARIOS,
  TOTAL_PARTIDAS_INVENTARIOS,
  DETALLE_PARTIDAS_COSTO_VENTAS,
  TOTAL_PARTIDAS_COSTO_VENTAS,
  INVENTARIO_METADATA,
  DetalleConceptoRow,
} from '../data/inventarioCtoVtasData';
import { useCurrencyUnit } from '../context/CurrencyUnitContext';
import { CurrencyUnitToggle } from './CurrencyUnitToggle';
import { formatCurrencyValue } from '../utils/currencyFormatters';
import { getKpiSemaforo } from '../utils/kpiFormatters';
import { PdfExportButton } from './PdfExportButton';

interface InventarioCtoVtasReportProps {
  className?: string;
  rubroNumero?: number;
  totalRubros?: number;
}

export const InventarioCtoVtasReport: React.FC<InventarioCtoVtasReportProps> = ({
  className = '',
  rubroNumero = 2,
  totalRubros = 12,
}) => {
  const { unit } = useCurrencyUnit();
  const [selectedPeriodos, setSelectedPeriodos] = useState<string[]>(['Q2']);
  const [isPeriodoOpen, setIsPeriodoOpen] = useState<boolean>(false);
  const periodoDropdownRef = useRef<HTMLDivElement>(null);

  const handleTogglePeriodo = (id: string) => {
    setSelectedPeriodos((prev) => {
      if (prev.includes(id)) {
        if (prev.length === 1) return prev;
        return prev.filter((p) => p !== id);
      } else {
        return [...prev, id];
      }
    });
  };

  const handleSelectAllPeriodos = () => {
    setSelectedPeriodos(['Q1', 'Q2', 'Q3', 'Q4']);
  };

  // Estado para la liga de Google Sheets configurable
  const [googleSheetUrl, setGoogleSheetUrl] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return localStorage.getItem('kpi_inventario_sheet_url') || 'https://docs.google.com/spreadsheets/';
    }
    return 'https://docs.google.com/spreadsheets/';
  });
  const [isUrlModalOpen, setIsUrlModalOpen] = useState<boolean>(false);
  const [tempUrl, setTempUrl] = useState<string>(googleSheetUrl);

  // Estados para partidas en conciliación (editables / sustituibles con persistencia)
  const [partidasInventario, setPartidasInventario] = useState<DetalleConceptoRow[]>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('kpi_partidas_inventario_data');
      if (saved) {
        try {
          return JSON.parse(saved);
        } catch (e) {
          // ignore error
        }
      }
    }
    return DETALLE_PARTIDAS_INVENTARIOS;
  });

  const [partidasCostoVentas, setPartidasCostoVentas] = useState<DetalleConceptoRow[]>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('kpi_partidas_costo_ventas_data');
      if (saved) {
        try {
          return JSON.parse(saved);
        } catch (e) {
          // ignore error
        }
      }
    }
    return DETALLE_PARTIDAS_COSTO_VENTAS;
  });

  const [isEditModalOpen, setIsEditModalOpen] = useState<'inventario' | 'costo' | null>(null);
  const [editList, setEditList] = useState<DetalleConceptoRow[]>([]);

  const parseAmountNumber = (val: string): number => {
    if (!val) return 0;
    let clean = val.replace(/[$, ]/g, '');
    if (clean.startsWith('(') && clean.endsWith(')')) {
      clean = '-' + clean.slice(1, -1);
    }
    const n = parseFloat(clean);
    return isNaN(n) ? 0 : n;
  };

  const formatAmountStr = (num: number): string => {
    const isNeg = num < 0;
    const absVal = Math.abs(num);
    const formatted = Math.round(absVal).toLocaleString('es-MX');
    return isNeg ? `(${formatted})` : formatted;
  };

  const totalPartidasInventario = useMemo(() => {
    const sum = partidasInventario.reduce((acc, row) => acc + parseAmountNumber(row.importe), 0);
    return formatAmountStr(sum);
  }, [partidasInventario]);

  const totalPartidasCostoVentas = useMemo(() => {
    const sum = partidasCostoVentas.reduce((acc, row) => acc + parseAmountNumber(row.importe), 0);
    return formatAmountStr(sum);
  }, [partidasCostoVentas]);

  const handleOpenEdit = (tipo: 'inventario' | 'costo') => {
    setIsEditModalOpen(tipo);
    setEditList(tipo === 'inventario' ? [...partidasInventario] : [...partidasCostoVentas]);
  };

  const handleSaveEdit = () => {
    if (isEditModalOpen === 'inventario') {
      setPartidasInventario(editList);
      localStorage.setItem('kpi_partidas_inventario_data', JSON.stringify(editList));
    } else if (isEditModalOpen === 'costo') {
      setPartidasCostoVentas(editList);
      localStorage.setItem('kpi_partidas_costo_ventas_data', JSON.stringify(editList));
    }
    setIsEditModalOpen(null);
  };

  const handleResetDefaults = () => {
    if (isEditModalOpen === 'inventario') {
      setEditList([...DETALLE_PARTIDAS_INVENTARIOS]);
    } else if (isEditModalOpen === 'costo') {
      setEditList([...DETALLE_PARTIDAS_COSTO_VENTAS]);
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
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const periodosDisponibles: { id: string; label: string; disabled: boolean }[] = [
    { id: 'Q1', label: 'Q1', disabled: true },
    { id: 'Q2', label: 'Q2', disabled: false },
    { id: 'Q3', label: 'Q3', disabled: true },
    { id: 'Q4', label: 'Q4', disabled: true },
  ];

  const { kpiGlobal, q2, contralorResponsable } = INVENTARIO_METADATA;

  const filteredCtoVtasRows = INVENTARIO_CTO_VTAS_ROWS;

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
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-rose-600 text-white border border-rose-500 shadow-2xs">
            <AlertCircle className="w-3.5 h-3.5 text-white" />
            EN ATENCIÓN (KPI {kpiGlobal.toFixed(1)})
          </span>

          <PdfExportButton
            elementId="rubro-inventario-cto-vtas"
            title="KPI INVENTARIO / COSTO DE VENTAS"
            kpiSubtitle={`En Atención • KPI ${kpiGlobal.toFixed(1)}`}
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

      {/* KPI Cards de Resumen */}
      <div className="p-5 sm:p-6 bg-pink-50/40 border-b border-pink-100 grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* KPI Global */}
        <div className="bg-white p-4 rounded-xl border border-pink-100 shadow-2xs">
          <p className="text-xs font-bold text-slate-700 uppercase tracking-wider">KPI Global</p>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-2xl font-black text-rose-600">{kpiGlobal.toFixed(1)}</span>
            <span className="text-xs font-bold text-rose-700">Crítico</span>
          </div>
          <p className="text-[11px] text-slate-600 mt-0.5">Meta requerida: 3.0</p>
        </div>

        {/* Periodo Q2 */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-2xs">
          <p className="text-xs font-bold text-slate-700 uppercase tracking-wider">Periodo Q2</p>
          <div className="flex items-baseline gap-2 mt-1">
            <span className="text-2xl font-black text-slate-800">{q2.toFixed(1)}</span>
            <span className="text-xs text-slate-600 font-semibold">Periodo 2</span>
          </div>
          <p className="text-[11px] text-slate-600 mt-0.5">Cierre del periodo</p>
        </div>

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
        
        {/* Ficha contextual con Sociedad y los botones desplegables interactivos de Periodo y Rubro */}
        <div className="bg-pink-50/70 border border-pink-200/90 rounded-xl p-3 sm:p-3.5 flex flex-col md:flex-row md:items-center md:justify-between gap-3 text-xs font-semibold text-slate-800">
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 text-[15px]">
            <span className="text-slate-500 uppercase tracking-wider font-bold">SOCIEDAD:</span>
            <span className="font-black text-slate-900">110 - Distribuidora Liverpool, S.A. de C.V.</span>
          </div>

          {/* Grupo de Controles Interactivos: Ver Detalle y Periodo */}
          <div className="flex flex-wrap items-center gap-2.5 self-start md:self-auto">
            {/* Botón Ver Detalle (Abre liga de Google Sheet) a la izquierda de Periodo con opción de configurar */}
            <div className="inline-flex items-center rounded-lg border-2 border-[#D4006E] bg-[#D4006E] shadow-xs overflow-hidden">
              <a
                href={googleSheetUrl}
                target="_blank"
                rel="noopener noreferrer"
                id="btn-ver-detalle-google-sheet"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs sm:text-sm font-bold text-white hover:bg-[#B0005B] transition-colors cursor-pointer active:scale-98 no-underline"
                title={`Abrir Google Sheets: ${googleSheetUrl}`}
              >
                <ExternalLink className="w-3.5 h-3.5 text-white" />
                <span>Ver Detalle</span>
              </a>
              <button
                type="button"
                onClick={() => {
                  setTempUrl(googleSheetUrl);
                  setIsUrlModalOpen(true);
                }}
                id="btn-configurar-liga-sheet"
                className="px-2 py-1.5 border-l border-pink-400/60 hover:bg-[#96004D] text-pink-100 hover:text-white transition-colors cursor-pointer"
                title="Configurar liga de Google Sheets"
                aria-label="Configurar liga de Google Sheets"
              >
                <Link2 className="w-3.5 h-3.5" />
              </button>
            </div>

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
                  {selectedPeriodos.length === 4 ? 'Todos' : selectedPeriodos.join(', ')}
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
                  <th scope="col" className="py-2.5 px-4">Rubro</th>
                  <th scope="col" className="py-2.5 px-4">Contralor</th>
                  <th scope="col" className="py-2.5 px-4 text-right">Sistema SAP</th>
                  <th scope="col" className="py-2.5 px-4 text-right">Sistema BW</th>
                  <th scope="col" className="py-2.5 px-4 text-right">Diferencia</th>
                  <th scope="col" className="py-2.5 px-4 text-center">KPI</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-pink-100 bg-white text-slate-800">
                {filteredCtoVtasRows.map((row, idx) => {
                  const sapRes = formatCurrencyValue(row.sistemaSap, unit, { decimals: 0 });
                  const bwRes = formatCurrencyValue(row.sistemaBw, unit, { decimals: 0 });
                  const difRes = formatCurrencyValue(row.diferencia, unit, { decimals: 0 });

                  return (
                    <tr key={idx} className="hover:bg-pink-50/50 transition-colors">
                      <td className="py-3 px-4 font-bold text-slate-900">{row.rubro}</td>
                      <td className="py-3 px-4 text-slate-700 font-medium">{row.contralor}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-800 font-medium">{sapRes.formatted}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-800 font-medium">{bwRes.formatted}</td>
                      <td className={`py-3 px-4 text-right font-mono tabular-nums font-bold ${
                        difRes.isNegative ? 'text-red-600' : 'text-slate-900'
                      }`}>
                        {difRes.formatted}
                      </td>
                      <td className={`py-3 px-4 text-center font-mono tabular-nums font-bold ${getKpiSemaforo(row.kpi).bg} ${getKpiSemaforo(row.kpi).text}`}>
                        {getKpiSemaforo(row.kpi).formatted}
                      </td>
                    </tr>
                  );
                })}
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
                      {partidasInventario.map((item, idx) => {
                        const impRes = formatCurrencyValue(item.importe, unit, { decimals: 0 });
                        return (
                          <tr key={idx} className="hover:bg-pink-50/50 transition-colors h-11">
                            <td className="py-2.5 px-4 font-medium text-slate-800">{item.concepto}</td>
                            <td className={`py-2.5 px-4 text-right font-mono tabular-nums font-semibold ${
                              impRes.isNegative ? 'text-red-600 font-bold' : 'text-slate-900'
                            }`}>
                              {impRes.formatted}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr className="bg-pink-50 border-t-2 border-[#96004D] font-black text-slate-900 h-12">
                        <td className="py-3 px-4 font-black text-[#96004D] uppercase text-xs">
                          TOTAL PARTIDAS EN CONCILIACIÓN
                        </td>
                        <td className={`py-3 px-4 text-right font-mono tabular-nums font-black text-sm ${
                          formatCurrencyValue(totalPartidasInventario, unit, { decimals: 0 }).isNegative ? 'text-red-600' : 'text-[#96004D]'
                        }`}>
                          {formatCurrencyValue(totalPartidasInventario, unit, { decimals: 0 }).formatted}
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
                      {partidasCostoVentas.map((item, idx) => {
                        const impRes = formatCurrencyValue(item.importe, unit, { decimals: 0 });
                        return (
                          <tr key={idx} className="hover:bg-pink-50/50 transition-colors h-11">
                            <td className="py-2.5 px-4 font-medium text-slate-800">{item.concepto}</td>
                            <td className={`py-2.5 px-4 text-right font-mono tabular-nums font-semibold ${
                              impRes.isNegative ? 'text-red-600 font-bold' : 'text-slate-900'
                            }`}>
                              {impRes.formatted}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr className="bg-pink-50 border-t-2 border-[#96004D] font-black text-slate-900 h-12">
                        <td className="py-3 px-4 font-black text-[#96004D] uppercase text-xs">
                          TOTAL PARTIDAS EN CONCILIACIÓN
                        </td>
                        <td className={`py-3 px-4 text-right font-mono tabular-nums font-black text-sm ${
                          formatCurrencyValue(totalPartidasCostoVentas, unit, { decimals: 0 }).isNegative ? 'text-red-600' : 'text-[#96004D]'
                        }`}>
                          {formatCurrencyValue(totalPartidasCostoVentas, unit, { decimals: 0 }).formatted}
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

      {/* Modal para ingresar/editar la liga de Google Sheets */}
      {isUrlModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-2xl shadow-2xl border-2 border-[#D4006E] max-w-lg w-full overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="bg-gradient-to-r from-[#B0005B] to-[#D4006E] px-6 py-4 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <ExternalLink className="w-5 h-5 text-pink-200" />
                <h3 className="text-base font-black uppercase tracking-wider">
                  Configurar Liga de Google Sheets
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsUrlModalOpen(false)}
                className="w-8 h-8 rounded-lg flex items-center justify-center hover:bg-white/20 text-white transition-colors cursor-pointer"
                title="Cerrar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const clean = tempUrl.trim() || 'https://docs.google.com/spreadsheets/';
                setGoogleSheetUrl(clean);
                if (typeof window !== 'undefined') {
                  localStorage.setItem('kpi_inventario_sheet_url', clean);
                }
                setIsUrlModalOpen(false);
              }}
              className="p-6 space-y-4"
            >
              <div>
                <label htmlFor="input-google-sheet-url" className="block text-xs font-black uppercase tracking-wider text-slate-700 mb-1.5">
                  URL de Google Sheets para "Ver Detalle"
                </label>
                <p className="text-xs text-slate-500 mb-2">
                  Ingresa el enlace de la hoja de cálculo de Google Sheets que se abrirá al presionar el botón <strong>Ver Detalle</strong>.
                </p>
                <input
                  id="input-google-sheet-url"
                  type="url"
                  required
                  value={tempUrl}
                  onChange={(e) => setTempUrl(e.target.value)}
                  placeholder="https://docs.google.com/spreadsheets/d/..."
                  className="w-full px-3.5 py-2.5 text-xs sm:text-sm rounded-xl border-2 border-slate-300 focus:border-[#D4006E] focus:ring-2 focus:ring-[#D4006E]/20 outline-none transition-all font-mono"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setIsUrlModalOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-black text-white bg-[#D4006E] hover:bg-[#B0005B] rounded-xl shadow-xs transition-all cursor-pointer active:scale-95"
                >
                  Guardar Liga
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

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

