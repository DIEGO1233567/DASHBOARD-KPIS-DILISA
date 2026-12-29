import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  ArrowUp,
  CheckCircle2,
  Layers,
  ChevronDown,
  ChevronUp,
  Filter,
  Check,
  Minus,
  BookOpen,
  UploadCloud,
  Image as ImageIcon,
  Trash2,
  Sparkles,
  Target,
  Maximize2,
  X,
  RotateCcw,
  Calendar,
  Clock,
  LogIn,
  RefreshCw,
} from 'lucide-react';
import {
  CONC_ING_MERCADERIAS_METADATA,
  CONC_ING_MERCADERIAS_BLOCKS,
  CONC_ING_MERCADERIAS_TODOS_BLOCK,
  VariacionPeriodoBlock,
} from '../data/concIngMercaderiasData';
import { useCurrencyUnit } from '../context/CurrencyUnitContext';
import { CurrencyUnitToggle } from './CurrencyUnitToggle';
import { formatCurrencyValue } from '../utils/currencyFormatters';
import { getKpiSemaforo } from '../utils/kpiFormatters';
import { PdfExportButton } from './PdfExportButton';
import { exportMercaderiasMatrixPdf } from '../utils/exportMercaderiasPdf';
import { useOperativosSheets } from '../hooks/useOperativosSheets';

interface ConcIngMercaderiasReportProps {
  className?: string;
  rubroNumero?: number;
  totalRubros?: number;
}

const DEFAULT_GLOSARIO_IMAGE = '/assets/aistudio/image_298a52ca.png';

const QUARTER_LABELS: Record<string, string> = {
  Q1: 'Primer Periodo (Q1)',
  Q2: 'Segundo Periodo (Q2)',
  Q3: 'Tercer Periodo (Q3)',
  Q4: 'Cuarto Periodo (Q4)',
};

export const ConcIngMercaderiasReport: React.FC<ConcIngMercaderiasReportProps> = ({
  className = '',
  rubroNumero = 12,
  totalRubros = 12,
}) => {
  const { unit } = useCurrencyUnit();
  const {
    mercaderias,
    isSyncing,
    needsAuth,
    syncError,
    refreshFromSheets,
    connectGoogleAndSync,
  } = useOperativosSheets(true);

  const [selectedPeriodos, setSelectedPeriodos] = useState<string[]>(['todos']);
  const [selectedAnio, setSelectedAnio] = useState<string>('all');
  const [isTopAnioOpen, setIsTopAnioOpen] = useState(false);
  const [isTopPeriodoOpen, setIsTopPeriodoOpen] = useState(false);
  const [customImage, setCustomImage] = useState<string>(DEFAULT_GLOSARIO_IMAGE);
  const [isDragging, setIsDragging] = useState(false);
  const [isImageViewerOpen, setIsImageViewerOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const refTopAnio = useRef<HTMLDivElement>(null);
  const refTopPeriodo = useRef<HTMLDivElement>(null);

  const activeMeta = useMemo(() => {
    if (mercaderias?.metadata) {
      return mercaderias.metadata;
    }
    return {
      area: CONC_ING_MERCADERIAS_METADATA.area,
      responsable: CONC_ING_MERCADERIAS_METADATA.responsable,
      sociedad: CONC_ING_MERCADERIAS_METADATA.sociedad,
      kpiGlobal: CONC_ING_MERCADERIAS_METADATA.kpiGlobal,
      quartersKpi: {
        Q1: CONC_ING_MERCADERIAS_METADATA.q1,
        Q2: CONC_ING_MERCADERIAS_METADATA.q2,
        Q3: CONC_ING_MERCADERIAS_METADATA.q3 ?? 2.8,
      } as Record<string, number>,
    };
  }, [mercaderias]);

  const activeBlocks: VariacionPeriodoBlock[] = useMemo(() => {
    if (mercaderias?.blocks?.length) {
      return mercaderias.blocks;
    }
    return CONC_ING_MERCADERIAS_BLOCKS;
  }, [mercaderias]);

  const activeTodosBlock: VariacionPeriodoBlock = useMemo(() => {
    if (mercaderias?.todosBlock?.rows?.length) {
      return mercaderias.todosBlock;
    }
    return CONC_ING_MERCADERIAS_TODOS_BLOCK;
  }, [mercaderias]);

  const aniosList = useMemo(() => {
    const years = mercaderias?.years?.length ? mercaderias.years : ['2026'];
    return [
      { id: 'all', label: 'Todos los Años' },
      ...years.map((y) => ({ id: y, label: y })),
    ];
  }, [mercaderias]);

  const anioDisplayLabel = useMemo(() => {
    if (!selectedAnio || selectedAnio === 'all' || selectedAnio === 'todos') {
      return 'Todos los Años';
    }
    return selectedAnio;
  }, [selectedAnio]);

  const periodoDisplayLabel = useMemo(() => {
    if (selectedPeriodos.includes('todos')) {
      return 'Todos los periodos (acumulado)';
    }
    if (selectedPeriodos.length === 1) {
      const q = selectedPeriodos[0];
      return QUARTER_LABELS[q] || q;
    }
    if (activeBlocks.length > 0 && activeBlocks.every((b) => selectedPeriodos.includes(b.periodo))) {
      return 'Todos los periodos (acumulado)';
    }
    return `Periodos: ${selectedPeriodos.join(', ')}`;
  }, [selectedPeriodos, activeBlocks]);

  // Escuchar tecla Esc para cerrar visor de imagen en pantalla completa
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsImageViewerOpen(false);
      }
    };
    if (isImageViewerOpen) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isImageViewerOpen]);

  // Cargar imagen personalizada si el usuario subió una alternativa
  useEffect(() => {
    try {
      const saved = localStorage.getItem('conc_ing_mercaderias_user_custom_image');
      if (saved) {
        setCustomImage(saved);
      }
    } catch {
      // Ignorar errores de localStorage
    }
  }, []);

  const handleImageChange = (file: File) => {
    if (file && file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = (e) => {
        const result = e.target?.result as string;
        setCustomImage(result);
        try {
          localStorage.setItem('conc_ing_mercaderias_user_custom_image', result);
        } catch {
          // localStorage quota handling
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleImageChange(file);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleImageChange(file);
    }
  };

  const handleResetToDefault = () => {
    setCustomImage(DEFAULT_GLOSARIO_IMAGE);
    try {
      localStorage.removeItem('conc_ing_mercaderias_user_custom_image');
      localStorage.removeItem('conc_ing_mercaderias_user_image');
    } catch {
      // ignore
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Cerrar dropdowns al hacer click fuera
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (refTopAnio.current && !refTopAnio.current.contains(target)) {
        setIsTopAnioOpen(false);
      }
      if (refTopPeriodo.current && !refTopPeriodo.current.contains(target)) {
        setIsTopPeriodoOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleScrollToTop = () => {
    const el = document.getElementById('reporte-indice-general');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const { responsable, area, sociedad } = activeMeta;

  // Filtrar bloques según el periodo seleccionado:
  // Si selecciona 'todos', se muestra una sola matriz consolidada con suma de los Qs disponibles y promedio de KPI
  const visibleBlocks: VariacionPeriodoBlock[] = useMemo(() => {
    if (selectedPeriodos.includes('todos')) {
      return [activeTodosBlock];
    }
    const filtered = activeBlocks.filter((b) => selectedPeriodos.includes(b.periodo));
    return filtered.length > 0 ? filtered : [activeTodosBlock];
  }, [selectedPeriodos, activeTodosBlock, activeBlocks]);

  // KPI dinámico según selección
  const currentKpi = useMemo(() => {
    if (selectedPeriodos.includes('todos') || selectedPeriodos.length > 1) {
      return activeMeta.kpiGlobal;
    }
    const qKey = selectedPeriodos[0];
    const blockMatch = activeBlocks.find((b) => b.periodo === qKey);
    if (blockMatch) {
      return blockMatch.totales.kpi;
    }
    if (qKey && activeMeta.quartersKpi[qKey] !== undefined) {
      return activeMeta.quartersKpi[qKey];
    }
    return activeMeta.kpiGlobal;
  }, [selectedPeriodos, activeMeta, activeBlocks]);

  const handleExportMatrixPdf = () => {
    exportMercaderiasMatrixPdf({
      blocks: visibleBlocks,
      unit,
      area,
      responsable,
      sociedad,
      anioLabel: anioDisplayLabel,
      periodoLabel: periodoDisplayLabel,
      filename: 'Liverpool_Conciliacion_Mercaderias_PDM_BW_CO_ECC',
    });
  };

  const formatKpi = (val: number) => val.toFixed(1);

  const PERIODOS_MERCADERIAS = useMemo(() => {
    const baseQuarters = ['Q1', 'Q2', 'Q3', 'Q4'];
    const dynamicQuarters = activeBlocks.map((b) => b.periodo);
    const orderedQuarters = Array.from(new Set([...baseQuarters, ...dynamicQuarters]));
    const availableKeys = activeBlocks.map((b) => b.periodo);

    return [
      {
        id: 'todos',
        nombre: 'Todos los periodos (acumulado)',
        kpi: formatKpi(activeMeta.kpiGlobal),
        hasData: availableKeys.length > 0,
        detail: availableKeys.length > 0 ? availableKeys.join(' + ') : 'Sin datos',
      },
      ...orderedQuarters.map((q) => {
        const block = activeBlocks.find((b) => b.periodo === q);
        return {
          id: q,
          nombre: QUARTER_LABELS[q] || `Periodo ${q}`,
          kpi: block ? formatKpi(block.totales.kpi) : '—',
          hasData: Boolean(block && block.rows.length > 0),
          detail: block ? `${block.rows.length} cruces` : 'Sin datos',
        };
      }),
    ];
  }, [activeBlocks, activeMeta]);

  return (
    <div
      id="rubro-conc-ing-mercaderias"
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
              KPI CONCILIACIÓN DE INGRESOS MERCADERIAS PDM-BW-CO-ECC
            </h3>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 self-end md:self-center">
          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black text-white border shadow-2xs ${
              currentKpi >= 2.8
                ? 'bg-emerald-600 border-emerald-500'
                : currentKpi >= 2.0
                ? 'bg-amber-600 border-amber-500'
                : 'bg-rose-600 border-rose-500'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5 text-white" />
            {currentKpi >= 2.8 ? 'META CUMPLIDA' : currentKpi >= 2.0 ? 'EN SEGUIMIENTO' : 'ATENCIÓN REQUERIDA'} (KPI {formatKpi(currentKpi)})
          </span>

          {needsAuth ? (
            <button
              type="button"
              onClick={connectGoogleAndSync}
              disabled={isSyncing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black bg-amber-400 hover:bg-amber-300 text-slate-900 border border-amber-200 transition-all shadow-2xs cursor-pointer disabled:opacity-60"
            >
              <LogIn className="w-3.5 h-3.5" />
              {isSyncing ? 'Conectando...' : 'Conectar Google Sheets'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void refreshFromSheets()}
              disabled={isSyncing}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-black bg-white/15 hover:bg-white/25 text-white border border-white/30 transition-all shadow-2xs cursor-pointer disabled:opacity-60"
              title="Actualizar Mercaderías desde Google Sheets (hoja MERCADERIAS)"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              {isSyncing ? 'Sincronizando...' : 'Actualizar Sheets'}
            </button>
          )}

          <PdfExportButton
            elementId="rubro-conc-ing-mercaderias"
            title="KPI CONCILIACIÓN DE INGRESOS MERCADERIAS PDM-BW-CO-ECC"
            kpiSubtitle={`Meta Cumplida • KPI ${formatKpi(currentKpi)}`}
            periodo={periodoDisplayLabel}
            filename="Liverpool_Conciliacion_Mercaderias_PDM_BW_CO_ECC"
            onExport={handleExportMatrixPdf}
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

      {syncError && !mercaderias && (
        <div className="mx-5 mt-4 px-4 py-2.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 font-semibold">
          {syncError}
        </div>
      )}

      {/* APARTADO: OBJETIVO + GLOSARIO DE CONCEPTOS (Lado Izquierdo) + RECTÁNGULO ROSA CLARO PARA IMAGEN (Lado Derecho) */}
      <div className="p-5 sm:p-6 bg-pink-50/30 border-b border-pink-100 space-y-4">
        {/* Apartado de Objetivo */}
        <div className="bg-white rounded-xl p-4 sm:p-5 border border-pink-200/90 shadow-2xs flex items-start gap-3.5">
          <div className="p-2 rounded-xl bg-pink-100 text-[#96004D] border border-pink-200 shrink-0 mt-0.5">
            <Target className="w-5 h-5 text-[#D4006E]" />
          </div>
          <div className="text-[15px] sm:text-[17px] text-slate-800 leading-relaxed">
            <span className="font-black text-[#96004D] uppercase tracking-wide mr-2 text-[15px] sm:text-[17px]">
              Objetivo:
            </span>
            <span className="font-medium text-slate-800">
              Asegurar la trazabilidad, consistencia e integridad de las ventas de mercaderías en los sistemas legados de Liverpool (PDM / ECC / CO / BW), garantizando que las transacciones del punto de venta sean contabilizadas de manera correcta, así como su debida imputación al centro de costos.
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          {/* LADO IZQUIERDO: Glosario de 4 Conceptos */}
          <div className="lg:col-span-8 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2.5 mb-2.5">
                <span className="p-1 rounded-lg bg-pink-100 text-[#96004D] border border-pink-200">
                  <BookOpen className="w-4 h-4 text-[#D4006E]" />
                </span>
                <div>
                  <h4 className="text-[15px] sm:text-[17px] font-black text-[#96004D] uppercase tracking-wide">
                    GLOSARIO DE SISTEMAS Y CONCEPTOS
                  </h4>
                </div>
              </div>

              {/* Lista compacta de los 4 Conceptos con texto 3px más grande e interlineado */}
              <div className="bg-white rounded-xl border border-pink-200/80 shadow-2xs divide-y divide-pink-100/70 overflow-hidden">
                {/* 1. PDM */}
                <div className="px-4 py-3 hover:bg-pink-50/40 transition-colors flex flex-col sm:flex-row sm:items-baseline gap-2 sm:gap-3">
                  <span className="inline-flex items-center justify-center px-3 py-1 rounded text-[15px] font-black bg-pink-100 text-[#96004D] border border-pink-200/80 shrink-0">
                    PDM
                  </span>
                  <p className="text-[18px] text-slate-800 leading-relaxed">
                    <span className="font-bold text-slate-900">
                      Sistema de reportería y auditor de ventas
                    </span>{' '}
                    (Para visualizar de forma detallada las ventas a nivel: boleta, terminal, medio de pago, SKU)
                  </p>
                </div>

                {/* 2. SAP ECC Finanzas */}
                <div className="px-4 py-3 hover:bg-pink-50/40 transition-colors flex flex-col sm:flex-row sm:items-baseline gap-2 sm:gap-3">
                  <span className="inline-flex items-center justify-center px-3 py-1 rounded text-[15px] font-black bg-pink-100 text-[#96004D] border border-pink-200/80 shrink-0">
                    SAP ECC Finanzas
                  </span>
                  <p className="text-[18px] text-slate-800 leading-relaxed">
                    <span className="font-bold text-slate-900">Contabilidad legal</span>
                  </p>
                </div>

                {/* 3. SAP CO (Controlling) */}
                <div className="px-4 py-3 hover:bg-pink-50/40 transition-colors flex flex-col sm:flex-row sm:items-baseline gap-2 sm:gap-3">
                  <span className="inline-flex items-center justify-center px-3 py-1 rounded text-[15px] font-black bg-pink-100 text-[#96004D] border border-pink-200/80 shrink-0">
                    SAP CO (Controlling)
                  </span>
                  <p className="text-[18px] text-slate-800 leading-relaxed">
                    <span className="font-bold text-slate-900">
                      Contabilidad de gestión e interna
                    </span>{' '}
                    (Afectación a resultados)
                  </p>
                </div>

                {/* 4. BW */}
                <div className="px-4 py-3 hover:bg-pink-50/40 transition-colors flex flex-col sm:flex-row sm:items-baseline gap-2 sm:gap-3">
                  <span className="inline-flex items-center justify-center px-3 py-1 rounded text-[15px] font-black bg-pink-100 text-[#96004D] border border-pink-200/80 shrink-0">
                    BW
                  </span>
                  <p className="text-[18px] text-slate-800 leading-relaxed">
                    <span className="font-bold text-slate-900">
                      Sistema de reportería para visualizar Ventas Retail
                    </span>
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* LADO DERECHO: Espacio de Imagen - Diagrama Definitivo */}
          <div data-pdf-ignore="true" className="lg:col-span-4 flex flex-col no-print">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[11px] font-black uppercase tracking-wider text-[#96004D] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#D4006E]" />
                Espacio de Imagen
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="text-[11px] text-[#96004D] hover:text-[#D4006E] font-bold flex items-center gap-1 cursor-pointer transition-colors"
                  title="Cambiar imagen"
                >
                  <UploadCloud className="w-3 h-3" /> Cambiar
                </button>
                {customImage !== DEFAULT_GLOSARIO_IMAGE && (
                  <>
                    <span className="text-pink-300">|</span>
                    <button
                      type="button"
                      onClick={handleResetToDefault}
                      className="text-[11px] text-rose-600 hover:text-rose-700 font-bold flex items-center gap-1 cursor-pointer transition-colors"
                      title="Restablecer diagrama original"
                    >
                      <RotateCcw className="w-3 h-3" /> Restablecer
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Input oculto para subir archivo */}
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileInput}
              accept="image/*"
              className="hidden"
            />

            {/* Contenedor Rectángulo para Imagen con Drag & Drop y Click para pantalla completa */}
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => {
                if (customImage) {
                  setIsImageViewerOpen(true);
                } else {
                  fileInputRef.current?.click();
                }
              }}
              className={`relative flex-1 min-h-[160px] sm:min-h-[175px] rounded-xl transition-all cursor-pointer flex flex-col items-center justify-center p-3 text-center overflow-hidden group shadow-2xs ${
                isDragging
                  ? 'border-2 border-dashed border-[#D4006E] bg-pink-100/80 scale-[0.99]'
                  : 'border border-pink-200/90 bg-white hover:border-[#D4006E] hover:shadow-xs'
              }`}
              title="Clic para ver diagrama a pantalla completa"
            >
              {customImage ? (
                <div className="relative w-full h-full flex flex-col items-center justify-center">
                  <img
                    src={customImage}
                    alt="Diagrama Flujo de Ventas Mercaderías Liverpool - Arquitectura Transaccional"
                    crossOrigin="anonymous"
                    className="max-h-36 sm:max-h-40 max-w-full object-contain rounded-lg transition-transform group-hover:scale-102"
                  />
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setIsImageViewerOpen(true);
                    }}
                    id="btn-ver-imagen-pantalla-completa"
                    className="mt-2.5 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-pink-50 text-[#96004D] text-xs font-bold border border-pink-200 shadow-2xs group-hover:bg-[#D4006E] group-hover:text-white transition-all cursor-pointer"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                    <span>Clic para ver imagen</span>
                  </button>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center gap-1.5 py-1.5 px-2">
                  <div className="w-10 h-10 rounded-xl bg-white text-[#D4006E] flex items-center justify-center shadow-xs border border-pink-200 group-hover:scale-105 group-hover:border-[#D4006E] transition-all">
                    {isDragging ? (
                      <UploadCloud className="w-5 h-5 animate-bounce text-[#D4006E]" />
                    ) : (
                      <ImageIcon className="w-5 h-5 text-[#D4006E]" />
                    )}
                  </div>
                  <div className="space-y-0.5">
                    <p className="text-xs font-bold text-slate-800 group-hover:text-[#96004D] transition-colors">
                      Añadir imagen pequeña
                    </p>
                    <p className="text-[10px] text-slate-500 font-medium">
                      Arrastra aquí o haz clic para subir
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 mt-0.5 rounded-md text-[10px] font-black uppercase tracking-wider bg-white text-[#96004D] border border-pink-200/80 group-hover:bg-[#D4006E] group-hover:text-white transition-all shadow-2xs">
                    Subir imagen
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Sección de la Tabla con datos de Cabecera */}
      <div id="seccion-matriz-conc-ing-mercaderias" className="p-5 sm:p-6 bg-white">
        {/* Ficha técnica superior */}
        <div className="mb-4 bg-pink-50/60 border border-pink-200/80 rounded-xl p-3.5 flex flex-wrap gap-y-2 gap-x-6 items-center justify-between text-xs font-semibold text-slate-800">
          <div className="flex items-center gap-2">
            <span className="text-slate-500 uppercase tracking-wider font-bold">ÁREA:</span>
            <span className="font-black text-[#96004D]">{area}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-slate-500 uppercase tracking-wider font-bold">RESPONSABLE:</span>
            <span className="font-black text-slate-900">{responsable}</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-slate-500 uppercase tracking-wider font-bold">SOCIEDAD:</span>
            <span className="font-black text-slate-900">{sociedad}</span>
          </div>
        </div>

        {/* Barra de control superior con título de conciliación, botón PDF y selector de unidad */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-3">
          <div className="flex items-center gap-2 flex-wrap">
            <h4 className="text-xs sm:text-sm font-black text-[#96004D] uppercase tracking-wide flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#D4006E]" />
              CONCILIACIÓN MERCADERIAS  PDM-BW-CO-ECC
            </h4>
            <span className="text-xs font-semibold text-slate-500">•</span>
            <span className="text-xs font-bold text-slate-600">
              {visibleBlocks.reduce((acc, b) => acc + b.rows.length, 0)} cruces evaluados
            </span>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            <PdfExportButton
              elementId="seccion-matriz-conc-ing-mercaderias"
              title="CONCILIACIÓN MERCADERIAS PDM-BW-CO-ECC"
              kpiSubtitle={`Cruces Evaluados • KPI ${formatKpi(currentKpi)}`}
              periodo={periodoDisplayLabel}
              filename="Liverpool_Conciliacion_Mercaderias_PDM_BW_CO_ECC"
              variant="primary"
              onExport={handleExportMatrixPdf}
            />
            <CurrencyUnitToggle />
          </div>
        </div>

        {/* BOTONES INTERACTIVOS HOMOLOGADOS SEGÚN FORMATO DE IMAGEN (AÑO, PERIODO) */}
        <div className="flex items-center gap-3 flex-wrap mb-4">
          {/* 1. BOTÓN AÑO (FORMATO GUINDA CORPORATIVO - PRIMERO) */}
          <div className="relative min-w-[150px] sm:min-w-[170px]" ref={refTopAnio}>
            <div className="bg-[#8A185B] text-white p-2.5 sm:p-3 rounded-2xl border-t-4 border-[#E86C1D] shadow-md flex flex-col justify-between">
              <div className="text-center font-black uppercase tracking-wider text-white text-xs sm:text-sm py-0.5 font-['Times_New_Roman',Times,serif] drop-shadow-xs select-none">
                AÑO
              </div>

              <button
                type="button"
                id="btn-desplegable-anio-mercaderias"
                onClick={() => {
                  setIsTopAnioOpen(!isTopAnioOpen);
                  setIsTopPeriodoOpen(false);
                }}
                className="mt-1.5 w-full bg-white border border-slate-200 rounded-full px-3.5 py-1.5 flex items-center justify-between shadow-xs hover:border-[#D4006E] transition-all cursor-pointer group"
              >
                <span className="text-xs sm:text-sm font-bold text-slate-800 truncate pr-1">
                  {anioDisplayLabel}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-[#8A185B] shrink-0 stroke-[2.5] transition-transform duration-200 ${
                    isTopAnioOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
            </div>

            {/* Menú Desplegable flotante de Año */}
            {isTopAnioOpen && (
              <div className="absolute left-0 top-full mt-1.5 w-56 bg-white border border-pink-200 rounded-2xl shadow-2xl z-50 p-2.5 space-y-1.5 text-xs animate-in fade-in zoom-in-95 duration-150">
                <div className="bg-[#8A185B] text-white font-black text-xs uppercase tracking-wider py-1.5 px-3 rounded-xl text-center shadow-xs">
                  FILTRAR POR AÑO
                </div>
                <div className="space-y-1 pt-0.5">
                  {aniosList.map((a) => {
                    const isSel = (a.id === 'all' && (selectedAnio === 'all' || !selectedAnio)) || selectedAnio === a.id;
                    return (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => {
                          setSelectedAnio(a.id);
                          setIsTopAnioOpen(false);
                        }}
                        className={`w-full flex items-center justify-between p-2 rounded-xl border text-left transition-colors cursor-pointer ${
                          isSel
                            ? 'bg-pink-100/70 border-pink-300 text-[#8A185B] font-extrabold'
                            : 'bg-slate-50/80 border-slate-200 text-slate-800 hover:bg-pink-50/50 font-bold'
                        }`}
                      >
                        <span>{a.label}</span>
                        {isSel && <Check className="w-3.5 h-3.5 text-[#8A185B] stroke-[3]" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* 2. BOTÓN PERIODO (FORMATO GUINDA CORPORATIVO - DESPUÉS) */}
          <div className="relative min-w-[200px] sm:min-w-[260px]" ref={refTopPeriodo}>
            <div className="bg-[#8A185B] text-white p-2.5 sm:p-3 rounded-2xl border-t-4 border-[#E86C1D] shadow-md flex flex-col justify-between">
              <div className="text-center font-black uppercase tracking-wider text-white text-xs sm:text-sm py-0.5 font-['Times_New_Roman',Times,serif] drop-shadow-xs select-none">
                PERIODO
              </div>

              <button
                type="button"
                id="btn-desplegable-periodo-mercaderias"
                onClick={() => {
                  setIsTopPeriodoOpen(!isTopPeriodoOpen);
                  setIsTopAnioOpen(false);
                }}
                className="mt-1.5 w-full bg-white border border-slate-200 rounded-full px-3.5 py-1.5 flex items-center justify-between shadow-xs hover:border-[#D4006E] transition-all cursor-pointer group"
              >
                <span className="text-xs sm:text-sm font-bold text-slate-800 truncate pr-1">
                  {periodoDisplayLabel}
                </span>
                <ChevronDown
                  className={`w-3.5 h-3.5 text-[#8A185B] shrink-0 stroke-[2.5] transition-transform duration-200 ${
                    isTopPeriodoOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
            </div>

            {/* Menú Desplegable flotante de Periodo */}
            {isTopPeriodoOpen && (
              <div className="absolute right-0 sm:right-auto sm:left-0 top-full mt-1.5 w-80 sm:w-96 bg-white border border-pink-200 rounded-2xl shadow-2xl z-50 p-2.5 space-y-1.5 text-xs animate-in fade-in zoom-in-95 duration-150">
                <div className="bg-[#8A185B] text-white font-black text-xs uppercase tracking-wider py-1.5 px-3 rounded-xl flex items-center justify-between shadow-xs">
                  <span>FILTRAR POR PERIODO</span>
                  <span className="text-[10px] font-medium lowercase text-pink-100">selección múltiple</span>
                </div>
                <div className="space-y-1 pt-0.5 max-h-64 overflow-y-auto pr-0.5">
                  {PERIODOS_MERCADERIAS.map((p) => {
                    const isDisabled = !p.hasData;
                    const isSelected =
                      p.id === 'todos'
                        ? selectedPeriodos.includes('todos') ||
                          (activeBlocks.length > 0 && activeBlocks.every((b) => selectedPeriodos.includes(b.periodo)))
                        : selectedPeriodos.includes(p.id) && !selectedPeriodos.includes('todos');

                    return (
                      <button
                        key={p.id}
                        type="button"
                        disabled={isDisabled}
                        onClick={(e) => {
                          if (isDisabled) return;
                          e.stopPropagation();
                          if (p.id === 'todos') {
                            setSelectedPeriodos(['todos']);
                            return;
                          }
                          const availableIds = activeBlocks.filter((b) => b.rows.length > 0).map((b) => b.periodo);
                          setSelectedPeriodos((prev) => {
                            const withoutAll = prev.filter((id) => id !== 'todos');
                            const next = withoutAll.includes(p.id)
                              ? withoutAll.filter((id) => id !== p.id)
                              : [...withoutAll, p.id];
                            if (next.length === 0) return ['todos'];
                            if (availableIds.length > 0 && availableIds.every((id) => next.includes(id))) {
                              return ['todos'];
                            }
                            return next;
                          });
                        }}
                        className={`w-full text-left p-2 rounded-xl border flex items-center justify-between transition-colors ${
                          isDisabled
                            ? 'opacity-40 cursor-not-allowed bg-slate-50/80 border-slate-200 text-slate-400 select-none'
                            : isSelected
                            ? 'bg-pink-100/80 border-pink-300 text-[#8A185B] font-extrabold cursor-pointer'
                            : 'bg-slate-50/80 border-slate-200 text-slate-800 hover:bg-pink-50/50 font-bold cursor-pointer'
                        }`}
                      >
                        <div className="flex flex-col">
                          <div className="flex items-center gap-2">
                            <span
                              className={`w-2 h-2 rounded-full shrink-0 ${
                                p.hasData ? (isSelected ? 'bg-[#8A185B]' : 'bg-emerald-500') : 'bg-slate-300'
                              }`}
                            />
                            <span className={isSelected ? 'font-extrabold text-[#8A185B]' : 'font-bold'}>
                              {p.nombre}
                            </span>
                          </div>
                          {p.hasData ? (
                            <span className="text-[10px] text-slate-500 font-normal ml-4">
                              KPI {p.kpi} • {p.detail}
                            </span>
                          ) : (
                            <span className="text-[10px] text-slate-400 font-normal ml-4">
                              Sin datos disponibles
                            </span>
                          )}
                        </div>
                        {isSelected && !isDisabled && (
                          <Check className="w-3.5 h-3.5 text-[#8A185B] stroke-[3] shrink-0" />
                        )}
                        {isDisabled && (
                          <span className="text-[9px] font-black text-slate-400 bg-slate-200/80 px-1.5 py-0.5 rounded uppercase ml-auto">
                            Sin datos
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
                <div className="flex justify-between items-center pt-2 pb-0.5 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setSelectedPeriodos(['todos'])}
                    className="text-[11px] text-slate-600 hover:text-[#8A185B] underline font-semibold cursor-pointer"
                  >
                    Restablecer a Acumulado
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsTopPeriodoOpen(false)}
                    className="bg-[#8A185B] hover:bg-[#721049] text-white font-extrabold text-xs px-4 py-1.5 rounded-xl shadow-xs transition-colors cursor-pointer"
                  >
                    Listo
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* UNA SOLA MATRIZ DINÁMICA (Sin generar matrices adicionales) */}
        <div className="overflow-x-auto rounded-xl border-2 border-[#8A185B]/30 shadow-xs bg-white">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              {/* Encabezado con color institucional #8A185B */}
              <tr className="bg-[#8A185B] text-white font-black text-xs uppercase tracking-wider border-b-2 border-[#E86C1D]">
                <th scope="col" className="py-2.5 px-4">
                  VARIACIONES
                </th>
                <th scope="col" className="py-2.5 px-3 text-right">
                  PDM
                </th>
                <th scope="col" className="py-2.5 px-3 text-right">
                  ECC
                </th>
                <th scope="col" className="py-2.5 px-3 text-right">
                  BW
                </th>
                <th scope="col" className="py-2.5 px-3 text-right">
                  CO
                </th>
                <th scope="col" className="py-2.5 px-3 text-right">
                  DIFERENCIAS
                </th>
                <th scope="col" className="py-2.5 px-3 text-center">
                  KPI
                </th>
              </tr>
            </thead>
            <tbody className="bg-white font-medium">
              {visibleBlocks.map((block) => (
                <React.Fragment key={block.periodo}>
                  {block.rows.map((row) => {
                    const renderNum = (val: string | number | undefined, forceRed: boolean = false) => {
                      if (!val || val === '-') return <span className="text-slate-400 font-mono">-</span>;
                      const { formatted, isNegative } = formatCurrencyValue(val, unit, { decimals: 0 });
                      const isRed = isNegative || forceRed;
                      return (
                        <span className={isRed ? 'text-red-600 font-bold' : 'text-slate-800'}>
                          {formatted}
                        </span>
                      );
                    };

                    const difRes = formatCurrencyValue(row.difVentas, unit);

                    return (
                      <tr key={row.id} className="hover:bg-pink-50/50 transition-colors">
                        {/* VARIACIONES */}
                        <td className="py-2.5 px-4 font-bold text-slate-900">
                          {row.variacion}
                        </td>

                        {/* PDM */}
                        <td className="py-2.5 px-3 text-right font-mono font-semibold">
                          {renderNum(row.ventaPdm)}
                        </td>

                        {/* ECC */}
                        <td className="py-2.5 px-3 text-right font-mono font-semibold">
                          {renderNum(row.ventaEcc)}
                        </td>

                        {/* BW (con color rojo si corresponde como en Q2/Q3) */}
                        <td className="py-2.5 px-3 text-right font-mono font-semibold">
                          {renderNum(row.ventaBw, row.bwIsRed)}
                        </td>

                        {/* CO */}
                        <td className="py-2.5 px-3 text-right font-mono font-semibold">
                          {renderNum(row.ventaCo)}
                        </td>

                        {/* DIFERENCIAS */}
                        <td className={`py-2.5 px-3 text-right font-mono font-bold ${
                          difRes.isNegative ? 'text-red-600' : 'text-slate-900'
                        }`}>
                          {difRes.formatted}
                        </td>

                        {/* KPI */}
                        <td
                          className={`py-2.5 px-3 text-center font-mono tabular-nums font-bold ${
                            getKpiSemaforo(row.kpi).bg
                          } ${getKpiSemaforo(row.kpi).text}`}
                        >
                          {getKpiSemaforo(row.kpi).formatted}
                        </td>
                      </tr>
                    );
                  })}

                  {/* Fila de Totales con estilo Rosa Obscuro/Vino Institucional */}
                  <tr className="bg-[#96004D] font-black text-white border-t-2 border-[#73003A]">
                    <td className="py-3 px-4 font-black uppercase tracking-wider text-pink-100">
                      {block.totales.variacion}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-black text-pink-100">
                      {formatCurrencyValue(block.totales.ventaPdm, unit, { decimals: 0 }).formatted}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-black text-pink-100">
                      {formatCurrencyValue(block.totales.ventaEcc, unit, { decimals: 0 }).formatted}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-black text-pink-100">
                      {formatCurrencyValue(block.totales.ventaBw, unit, { decimals: 0 }).formatted}
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-black text-pink-100">
                      {formatCurrencyValue(block.totales.ventaCo, unit, { decimals: 0 }).formatted}
                    </td>
                    <td className={`py-3 px-3 text-right font-mono font-black text-base ${
                      formatCurrencyValue(block.totales.difVentas, unit).isNegative ? 'text-red-300' : 'text-white'
                    }`}>
                      {formatCurrencyValue(block.totales.difVentas, unit).formatted}
                    </td>
                    <td
                      className={`py-3 px-3 text-center font-mono tabular-nums font-black text-base ${
                        getKpiSemaforo(block.totales.kpi).bg
                      } ${getKpiSemaforo(block.totales.kpi).text}`}
                    >
                      {getKpiSemaforo(block.totales.kpi).formatted}
                    </td>
                  </tr>
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal a pantalla completa para ver la imagen en tamaño grande */}
      {isImageViewerOpen && customImage && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setIsImageViewerOpen(false)}
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex flex-col items-center justify-center p-3 sm:p-6 animate-fadeIn"
        >
          {/* Botón flotante para cerrar */}
          <div 
            className="absolute top-4 right-4 sm:top-6 sm:right-6 flex items-center gap-3 z-20"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setIsImageViewerOpen(false)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold text-sm sm:text-base backdrop-blur-md border border-white/25 shadow-xl transition-all cursor-pointer active:scale-95"
              title="Cerrar vista grande (Esc)"
            >
              <X className="w-5 h-5 text-white" />
              <span>Cerrar</span>
            </button>
          </div>

          {/* Imagen ampliada abarcando toda la pantalla */}
          <div 
            className="relative w-full h-full max-w-[96vw] max-h-[90vh] flex items-center justify-center p-2"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={customImage}
              alt="Diagrama Flujo de Ventas Mercaderías Liverpool - Arquitectura Transaccional"
              className="w-auto h-auto max-w-full max-h-full object-contain rounded-xl shadow-2xl border border-white/20 bg-white"
            />
          </div>
        </div>
      )}
    </div>
  );
};


