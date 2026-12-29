import React, { useState, useMemo, useRef, useEffect } from 'react';
import { 
  ChevronDown, 
  ChevronUp, 
  Table as TableIcon,
  FolderMinus,
  FolderPlus,
  Columns3,
  Check,
  Info
} from 'lucide-react';
import { 
  CARTERA_CREDITO_ROWS_9_MESES,
  MatrizCreditoRow9Meses,
  PeriodoData,
  MesKey
} from '../data/carteraCredito9MesesData';
import { useCurrencyUnit } from '../context/CurrencyUnitContext';
import { CurrencyUnitToggle } from './CurrencyUnitToggle';
import { formatCurrencyValue } from '../utils/currencyFormatters';
import { PdfExportButton } from './PdfExportButton';
import { exportCarteraCreditoPdf } from '../utils/exportCarteraCreditoPdf';
import type { CarteraCreditoSheetData } from '../utils/rubrosSheetsSync';

export type CarteraPeriodMode = 
  | 'enero' 
  | 'febrero' 
  | 'marzo' 
  | 'abril' 
  | 'mayo' 
  | 'junio' 
  | 'julio' 
  | 'agosto' 
  | 'septiembre' 
  | 'octubre' 
  | 'noviembre' 
  | 'diciembre' 
  | 'todos';

// Calificaciones oficiales de KPI por mes según tabla oficial
export const CARTERA_CREDITO_KPIS_POR_MES: Record<string, number> = {
  enero: 2.0,
  febrero: 2.0,
  marzo: 2.0,
  abril: 2.0,
  mayo: 2.0,
  junio: 2.0,
  julio: 2.0,
  agosto: 2.0,
  septiembre: 2.0,
  octubre: 2.0,
  noviembre: 2.0,
  diciembre: 2.0,
};

// Comentarios y definiciones de conciliación oficiales por cada partida de Cartera de Crédito
export const CARTERA_CREDITO_DEFINICIONES_PARTIDAS: Record<string, string> = {
  'total-reject-reentry-r15':
    'Saldo de las operaciones (Venta, Devoluciones y Pagos) que no se reflejaron en el estado de cuenta del cliente debido a errores del sistema, tales como: (Número de cuenta incorrecto, Fallas al validar la información)',
  'reject-reentry-batches':
    'Saldo de las operaciones (Venta, Devoluciones y Pagos) que no se pudo registrar en la cuenta del cliente debido a errores del sistema, como un número de cuenta equivocado. Estos movimientos son procesos masivos internos (ASMW y OFF USS).',
  'total-warehoused-transactions':
    'Saldo de las operaciones (Venta, Devoluciones y Pagos) se quedan "en pausa" o guardadas temporalmente porque ocurrieron justo durante el corte de la tarjeta, estos son aplicados al estado de cuenta al siguiente mes.',
  'estacionamientos':
    'Boletas de estacionamientos que no se Postean en la cuenta del cliente (VPL Crédito)',
  'entradas-salidas-wb':
    'Boletas de Ventas, Pagos y Devoluciones que no lograron ser aplicadas a la cuenta del cliente (VPL Crédito) por errores de descuadre en medios de pago, impuestos etc',
};

interface CarteraCreditoMatrizProps {
  className?: string;
  activePeriod?: CarteraPeriodMode;
  onPeriodChange?: (period: CarteraPeriodMode) => void;
  sheetData?: CarteraCreditoSheetData | null;
}

interface PeriodoColumnConfig {
  key: MesKey;
  label: string;
}

const ALL_MONTH_META: { key: MesKey; label: string; short: string }[] = [
  { key: 'enero', label: 'Enero', short: 'Ene' },
  { key: 'febrero', label: 'Febrero', short: 'Feb' },
  { key: 'marzo', label: 'Marzo', short: 'Mar' },
  { key: 'abril', label: 'Abril', short: 'Abr' },
  { key: 'mayo', label: 'Mayo', short: 'May' },
  { key: 'junio', label: 'Junio', short: 'Jun' },
  { key: 'julio', label: 'Julio', short: 'Jul' },
  { key: 'agosto', label: 'Agosto', short: 'Ago' },
  { key: 'septiembre', label: 'Septiembre', short: 'Sep' },
  { key: 'octubre', label: 'Octubre', short: 'Oct' },
  { key: 'noviembre', label: 'Noviembre', short: 'Nov' },
  { key: 'diciembre', label: 'Diciembre', short: 'Dic' },
];

export const CarteraCreditoMatriz: React.FC<CarteraCreditoMatrizProps> = ({ 
  className = '',
  activePeriod,
  onPeriodChange,
  sheetData,
}) => {
  const { unit } = useCurrencyUnit();

  const activeRows = useMemo(
    () => (sheetData?.rows?.length ? sheetData.rows : CARTERA_CREDITO_ROWS_9_MESES),
    [sheetData]
  );

  const activeKpisByMonth = useMemo(
    () => (sheetData?.kpisByMonth && Object.keys(sheetData.kpisByMonth).length > 0 ? sheetData.kpisByMonth : CARTERA_CREDITO_KPIS_POR_MES),
    [sheetData]
  );

  const availableMonthsSet = useMemo(() => {
    if (sheetData?.availableMonths?.length) {
      return new Set<MesKey>(sheetData.availableMonths);
    }
    return new Set<MesKey>([
      'enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre',
    ]);
  }, [sheetData]);

  const activeAvailableMonths = useMemo(
    () => ALL_MONTH_META.filter((m) => availableMonthsSet.has(m.key)).map((m) => m.key),
    [availableMonthsSet]
  );

  const defaultMonth: MesKey = activeAvailableMonths.includes('enero')
    ? 'enero'
    : activeAvailableMonths[0] || 'enero';

  // Modo de periodo actual, controlado por prop o estado interno
  const [internalPeriod, setInternalPeriod] = useState<CarteraPeriodMode>(defaultMonth);
  const rawPeriod: CarteraPeriodMode = activePeriod || internalPeriod;
  const currentPeriod: CarteraPeriodMode =
    rawPeriod === 'todos' || availableMonthsSet.has(rawPeriod as MesKey)
      ? rawPeriod
      : defaultMonth;

  // Estado del menú desplegable de periodo
  const [isPeriodoOpen, setIsPeriodoOpen] = useState<boolean>(false);
  const periodoDropdownRef = useRef<HTMLDivElement>(null);

  // Estado del menú desplegable de año
  const [selectedYear, setSelectedYear] = useState<string>('all');
  const [isYearOpen, setIsYearOpen] = useState<boolean>(false);
  const yearDropdownRef = useRef<HTMLDivElement>(null);

  const aniosList = useMemo(() => {
    const yrs = sheetData?.availableYears?.length ? sheetData.availableYears : ['2026'];
    return [
      { id: 'all', label: 'Todos los Años' },
      ...yrs.map((y) => ({ id: y, label: y })),
    ];
  }, [sheetData]);

  const anioDisplayLabel = useMemo(() => {
    if (!selectedYear || selectedYear === 'all') return 'Todos los Años';
    return selectedYear;
  }, [selectedYear]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        periodoDropdownRef.current &&
        !periodoDropdownRef.current.contains(event.target as Node)
      ) {
        setIsPeriodoOpen(false);
      }
      if (
        yearDropdownRef.current &&
        !yearDropdownRef.current.contains(event.target as Node)
      ) {
        setIsYearOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const handlePeriodToggle = (mode: CarteraPeriodMode) => {
    setInternalPeriod(mode);
    if (onPeriodChange) {
      onPeriodChange(mode);
    }
    setIsPeriodoOpen(false);
  };

  // Lista oficial de opciones del desplegable de periodos: de Enero a Diciembre + Todos los periodos (acumulado)
  const periodosList: { id: CarteraPeriodMode; label: string; short: string; subtitle?: string; disabled: boolean }[] = useMemo(() => {
    const firstM = ALL_MONTH_META.find((m) => m.key === activeAvailableMonths[0])?.label || 'Enero';
    const lastM = ALL_MONTH_META.find((m) => m.key === activeAvailableMonths[activeAvailableMonths.length - 1])?.label || 'Septiembre';
    const yr = sheetData?.availableYears?.[0] || '2026';
    return [
      { id: 'todos', label: 'Todos los periodos (acumulado)', short: 'Todos', subtitle: `${firstM} a ${lastM} ${yr}`, disabled: activeAvailableMonths.length === 0 },
      ...ALL_MONTH_META.map((m) => {
        const hasData = availableMonthsSet.has(m.key);
        return {
          id: m.key as CarteraPeriodMode,
          label: m.label,
          short: m.short,
          subtitle: hasData ? '' : 'Sin información disponible',
          disabled: !hasData,
        };
      }),
    ];
  }, [activeAvailableMonths, availableMonthsSet, sheetData]);

  // Etiqueta del periodo seleccionado para el botón desplegable
  const currentPeriodLabel = useMemo(() => {
    if (currentPeriod === 'todos') return 'TODOS LOS PERIODOS (ACUMULADO)';
    const match = periodosList.find((p) => p.id === currentPeriod);
    if (match) return match.label.toUpperCase();
    return 'ENERO';
  }, [currentPeriod, periodosList]);

  const periodoDisplayLabel = useMemo(() => {
    if (currentPeriod === 'todos') return 'Todos los periodos (acumulado)';
    const match = periodosList.find((p) => p.id === currentPeriod);
    if (match) return match.label;
    return 'Enero';
  }, [currentPeriod, periodosList]);

  // Configuración de columnas según el periodo activo (mes individual o todos disponibles)
  const periodConfigs: PeriodoColumnConfig[] = useMemo(() => {
    if (currentPeriod !== 'todos') {
      const found = ALL_MONTH_META.find((m) => m.key === currentPeriod);
      return [{ key: currentPeriod as MesKey, label: (found?.label || currentPeriod).toUpperCase() }];
    }
    return ALL_MONTH_META
      .filter((m) => availableMonthsSet.has(m.key))
      .map((m) => ({ key: m.key, label: m.label.toUpperCase() }));
  }, [currentPeriod, availableMonthsSet]);

  // Estado para agrupar / desagrupar renglones de detalle (las partidas) - agrupado por defecto
  const [isGrouped, setIsGrouped] = useState<boolean>(true);

  // Estado de expansión de columnas por cada periodo - agrupado (colapsado) por defecto para todos los meses
  const [expandedColumns, setExpandedColumns] = useState<Record<string, boolean>>({
    enero: false,
    febrero: false,
    marzo: false,
    abril: false,
    mayo: false,
    junio: false,
    julio: false,
    agosto: false,
    septiembre: false,
    octubre: false,
    noviembre: false,
    diciembre: false,
  });

  // Ref del contenedor con scroll para reiniciar desplazamiento horizontal al reagrupar columnas
  const tableContainerRef = useRef<HTMLDivElement>(null);

  // Verificar si todas las columnas del modo actual están agrupadas (ocultas)
  const areAllColumnsGrouped = periodConfigs.every((p) => !expandedColumns[p.key]);
  const hasAnyExpandedColumn = !areAllColumnsGrouped;

  useEffect(() => {
    if (areAllColumnsGrouped && tableContainerRef.current) {
      tableContainerRef.current.scrollLeft = 0;
    }
  }, [areAllColumnsGrouped, currentPeriod]);

  const toggleColumnsGrouping = () => {
    const nextState = areAllColumnsGrouped;
    setExpandedColumns((prev) => {
      const updated = { ...prev };
      periodConfigs.forEach((p) => {
        updated[p.key] = nextState;
      });
      return updated;
    });
  };

  const togglePeriodColumn = (key: string) => {
    setExpandedColumns((prev) => ({
      ...prev,
      [key]: !prev[key],
    }));
  };

  const toggleGrouping = () => {
    setIsGrouped((prev) => !prev);
  };

  // Filtrar renglones según estado de agrupación (solo tipos válidos renderizados para mantener rowSpan exacto)
  const validRows = useMemo(
    () =>
      activeRows.filter(
        (r) =>
          r.rowType === 'sistema_credito' ||
          r.rowType === 'partidas_header' ||
          r.rowType === 'detail' ||
          r.rowType === 'total_sistema' ||
          r.rowType === 'tarjeta_garantizada' ||
          r.rowType === 'saldo_sap' ||
          r.rowType === 'diferencia'
      ),
    [activeRows]
  );

  const displayedRows: MatrizCreditoRow9Meses[] = isGrouped
    ? validRows.filter((r) => r.rowType !== 'detail')
    : validRows;

  // Clave estructural de la tabla: fuerza un remount limpio al agrupar/desagrupar renglones o columnas
  // evitando residuos visuales de rowSpan/colSpan en el navegador a la derecha de UMBRAL DEFINIDO.
  const tableLayoutKey = `${currentPeriod}-${isGrouped ? 'g' : 'u'}-${periodConfigs
    .map((p) => (expandedColumns[p.key] ? '1' : '0'))
    .join('')}`;

  const handleExportPdf = () => {
    exportCarteraCreditoPdf({
      period: currentPeriod,
      year: anioDisplayLabel,
      responsable: sheetData?.responsable || 'MIGUEL PUEBLA',
      area: sheetData?.area || 'NEGOCIOS FINANCIEROS',
      sociedad: sheetData?.sociedad,
      rows: activeRows,
      kpisByMonth: activeKpisByMonth,
      availableMonths: activeAvailableMonths,
      umbralInfo: sheetData?.umbralInfo,
      unit,
      filename: `Liverpool_KPI_Cartera_Credito_${currentPeriod}`,
    });
  };

  return (
    <div className={`space-y-3.5 ${className}`} id="cartera-matriz-conciliacion">
      {/* ----------------------------------------------------------------------- */}
      {/* Título de Sección con selector Miles y Pesos                            */}
      {/* ----------------------------------------------------------------------- */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 pb-1">
        <div className="flex items-start gap-2.5">
          <div className="w-2.5 h-8 bg-[#D4006E] rounded-sm shadow-xs mt-0.5 shrink-0" />
          <div>
            <h3 className="text-base sm:text-lg font-black text-[#96004D] underline decoration-[#D4006E] decoration-2 underline-offset-4 tracking-wide uppercase">
              CONCILIACIÓN SISTEMA DE CRÉDITO VS CONTABILIDAD (SAP)
            </h3>
            <div className="mt-1.5 flex items-center gap-3 flex-wrap">
              <CurrencyUnitToggle size="sm" />
              <PdfExportButton
                title="KPI CARTERA DE CRÉDITO"
                kpiSubtitle="Conciliación Sistema de Crédito vs Contabilidad (SAP)"
                periodo={periodoDisplayLabel}
                filename={`Liverpool_KPI_Cartera_Credito_${currentPeriod}`}
                onExport={handleExportPdf}
                variant="primary"
                size="sm"
              />
            </div>

            {/* Botones de Año y Periodo ubicados abajo del título */}
            <div className="flex items-center gap-2.5 flex-wrap mt-3">
              {/* 1. BOTÓN AÑO (FORMATO GUINDA CORPORATIVO - PRIMERO) */}
              <div className="relative min-w-[140px] sm:min-w-[160px]" ref={yearDropdownRef}>
                <div className="bg-[#8A185B] text-white p-2.5 sm:p-3 rounded-2xl border-t-4 border-[#E86C1D] shadow-md flex flex-col justify-between">
                  <div className="text-center font-black uppercase tracking-wider text-white text-xs sm:text-sm py-0.5 font-['Times_New_Roman',Times,serif] drop-shadow-xs select-none">
                    AÑO
                  </div>

                  <button
                    type="button"
                    id="btn-desplegable-anio-cartera"
                    onClick={() => {
                      setIsYearOpen(!isYearOpen);
                      setIsPeriodoOpen(false);
                    }}
                    className="mt-1.5 w-full bg-white border border-slate-200 rounded-full px-3.5 py-1.5 flex items-center justify-between shadow-xs hover:border-[#D4006E] transition-all cursor-pointer group"
                  >
                    <span className="text-xs sm:text-sm font-bold text-slate-800 truncate pr-1">
                      {anioDisplayLabel}
                    </span>
                    <ChevronDown className={`w-3.5 h-3.5 text-[#8A185B] shrink-0 stroke-[2.5] transition-transform duration-200 ${isYearOpen ? 'rotate-180' : ''}`} />
                  </button>
                </div>

                {/* Menú Desplegable flotante de Año */}
                {isYearOpen && (
                  <div 
                    className="absolute left-0 top-full mt-1.5 w-48 bg-white border border-pink-200 rounded-2xl shadow-2xl z-50 p-2.5 space-y-1.5 text-xs animate-in fade-in zoom-in-95 duration-150"
                  >
                    <div className="bg-[#8A185B] text-white font-black text-xs uppercase tracking-wider py-1.5 px-3 rounded-xl text-center shadow-xs">
                      FILTRAR POR AÑO
                    </div>
                    <div className="space-y-1 pt-0.5">
                      {aniosList.map((a) => {
                        const isSel = (a.id === 'all' && (selectedYear === 'all' || !selectedYear)) || selectedYear === a.id;
                        return (
                          <button
                            key={a.id}
                            type="button"
                            onClick={() => {
                              setSelectedYear(a.id);
                              setIsYearOpen(false);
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
              <div className="relative min-w-[170px] sm:min-w-[210px]" ref={periodoDropdownRef}>
                <div className="bg-[#8A185B] text-white p-2.5 sm:p-3 rounded-2xl border-t-4 border-[#E86C1D] shadow-md flex flex-col justify-between">
                  <div className="text-center font-black uppercase tracking-wider text-white text-xs sm:text-sm py-0.5 font-['Times_New_Roman',Times,serif] drop-shadow-xs select-none">
                    PERIODO
                  </div>

                  <button
                    type="button"
                    id="btn-desplegable-periodo-cartera"
                    onClick={() => {
                      setIsPeriodoOpen(!isPeriodoOpen);
                      setIsYearOpen(false);
                    }}
                    className="mt-1.5 w-full bg-white border border-slate-200 rounded-full px-3.5 py-1.5 flex items-center justify-between shadow-xs hover:border-[#D4006E] transition-all cursor-pointer group"
                  >
                    <span className="text-xs sm:text-sm font-bold text-slate-800 truncate pr-1">
                      {periodoDisplayLabel}
                    </span>
                    <ChevronDown className={`w-3.5 h-3.5 text-[#8A185B] shrink-0 stroke-[2.5] transition-transform duration-200 ${isPeriodoOpen ? 'rotate-180' : ''}`} />
                  </button>
                </div>

                {/* Menú Desplegable flotante de Periodo */}
                {isPeriodoOpen && (
                  <div 
                    className="absolute right-0 sm:right-auto sm:left-0 top-full mt-1.5 w-64 bg-white border border-pink-200 rounded-2xl shadow-2xl z-50 p-2.5 space-y-1.5 text-xs animate-in fade-in zoom-in-95 duration-150 max-h-80 overflow-y-auto"
                  >
                    <div className="bg-[#8A185B] text-white font-black text-xs uppercase tracking-wider py-1.5 px-3 rounded-xl text-center shadow-xs sticky top-0 z-10">
                      FILTRAR POR PERIODO
                    </div>
                    <div className="space-y-1 pt-0.5">
                      {periodosList.map((p) => {
                        const isChecked = currentPeriod === p.id;
                        return (
                          <button
                            key={p.id}
                            type="button"
                            disabled={p.disabled}
                            onClick={() => {
                              if (p.disabled) return;
                              handlePeriodToggle(p.id);
                            }}
                            className={`w-full text-left p-2 rounded-xl border flex items-center justify-between transition-colors ${
                              p.disabled
                                ? 'opacity-40 cursor-not-allowed bg-slate-50/80 border-slate-200 text-slate-400 select-none'
                                : isChecked
                                ? 'bg-pink-100/80 border-pink-300 text-[#8A185B] font-extrabold cursor-pointer'
                                : 'bg-slate-50/80 border-slate-200 text-slate-800 hover:bg-pink-50/50 font-bold cursor-pointer'
                            }`}
                          >
                            <div className="flex flex-col">
                              <span className="font-bold">{p.label}</span>
                              {p.subtitle && (
                                <span className="text-[10px] text-slate-500 font-normal">
                                  {p.subtitle}
                                </span>
                              )}
                            </div>
                            {isChecked && !p.disabled && (
                              <Check className="w-3.5 h-3.5 text-[#8A185B] stroke-[3] shrink-0" />
                            )}
                            {p.disabled && (
                              <span className="text-[9px] font-black text-slate-400 bg-slate-200/80 px-1.5 py-0.5 rounded uppercase ml-auto">
                                Sin datos
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Botones Agrupadores (Renglones y Columnas) */}
        <div className="flex items-end gap-2.5 self-start sm:self-auto shrink-0">
          {/* 1. Botón Agrupador de Renglones */}
          <div className="flex flex-col items-center justify-end">
            <span className="text-[10px] font-bold text-slate-500 lowercase tracking-wider mb-1 leading-none select-none">
              {isGrouped ? 'desagrupar' : 'agrupar'}
            </span>
            <button
              type="button"
              onClick={toggleGrouping}
              id="btn-agrupador-matriz-credito"
              className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all duration-200 cursor-pointer shadow-xs border active:scale-95 ${
                isGrouped
                  ? 'bg-[#D4006E] hover:bg-[#B0005B] text-white border-[#96004D]'
                  : 'bg-pink-100 hover:bg-pink-200 text-[#96004D] border-pink-300'
              }`}
              title={isGrouped ? "Desagrupar renglones de detalle" : "Agrupar renglones de detalle"}
              aria-label={isGrouped ? "Desagrupar renglones" : "Agrupar renglones"}
            >
              {isGrouped ? (
                <FolderPlus className="w-4 h-4" />
              ) : (
                <FolderMinus className="w-4 h-4" />
              )}
            </button>
          </div>

          {/* 2. Botón Agrupador de Columnas */}
          <div className="flex flex-col items-center justify-end">
            <span className="text-[10px] font-bold text-slate-500 lowercase tracking-wider mb-1 leading-none select-none">
              {areAllColumnsGrouped ? 'desagrupar' : 'agrupar'}
            </span>
            <button
              type="button"
              onClick={toggleColumnsGrouping}
              id="btn-agrupador-columnas-credito"
              className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all duration-200 cursor-pointer shadow-xs border active:scale-95 ${
                areAllColumnsGrouped
                  ? 'bg-[#D4006E] hover:bg-[#B0005B] text-white border-[#96004D]'
                  : 'bg-pink-100 hover:bg-pink-200 text-[#96004D] border-pink-300'
              }`}
              title={
                areAllColumnsGrouped
                  ? "Desagrupar columnas (mostrar detalle desde Crédito Liverpool hasta Minipagos)"
                  : "Agrupar columnas desde Crédito Liverpool hasta Minipagos (ver solo Totales)"
              }
              aria-label={areAllColumnsGrouped ? "Desagrupar columnas" : "Agrupar columnas"}
            >
              <Columns3 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* ----------------------------------------------------------------------- */}
      {/* Tabla Matriz Multiperiodo Unificada con Inmovilizador en T             */}
      {/* ----------------------------------------------------------------------- */}
      <div
        ref={tableContainerRef}
        className="overflow-auto max-h-[660px] xl:max-h-[720px] rounded-xl border-2 border-[#8A185B]/30 shadow-md bg-white relative scrollbar-thin scrollbar-thumb-pink-300 scrollbar-track-pink-50 isolate w-fit max-w-full"
      >
        <table
          key={tableLayoutKey}
          className={`text-left border-separate border-spacing-0 text-xs sm:text-sm ${
            periodConfigs.length === 1
              ? (expandedColumns[periodConfigs[0].key] ? 'min-w-[1550px]' : 'w-auto')
              : (areAllColumnsGrouped ? 'min-w-[2450px]' : 'min-w-[4200px]')
          }`}
        >
          {/* Encabezado multinivel institucional Liverpool con Inmovilizador en T */}
          <thead className="sticky top-0 z-30 shadow-xs">
            {/* Nivel 1: Producto / Canal + Periodo */}
            <tr className="bg-[#8A185B] text-white text-[11px] sm:text-xs uppercase tracking-wider font-black h-[44px]">
              <th 
                scope="col" 
                rowSpan={hasAnyExpandedColumn ? 4 : 2} 
                className="sticky top-0 left-0 z-40 py-2.5 px-3 text-left font-black text-white bg-[#8A185B] border-r-2 border-[#661144] border-b-2 border-[#E86C1D] align-middle w-[370px] min-w-[370px] max-w-[370px] whitespace-nowrap shadow-[3px_3px_6px_rgba(0,0,0,0.18)]"
              >
                <div className="flex items-center gap-1.5">
                  <TableIcon className="w-4 h-4 text-pink-200 shrink-0" />
                  <span className="tracking-wide">CONCEPTO / RUBRO</span>
                </div>
              </th>

              {periodConfigs.map((p) => {
                const isExpanded = expandedColumns[p.key];
                return (
                  <React.Fragment key={`th-n1-${p.key}`}>
                    {isExpanded && (
                      <>
                        <th key={`th-n1-cl-${p.key}`} scope="col" className="sticky top-0 z-30 py-2.5 px-3 text-center font-black bg-[#8A185B] border-r border-pink-400/30 border-b border-pink-400/40 whitespace-nowrap">
                          CREDITO LIVERPOOL
                        </th>
                        <th key={`th-n1-vl-${p.key}`} scope="col" className="sticky top-0 z-30 py-2.5 px-3 text-center font-black bg-[#8A185B] border-r border-pink-400/30 border-b border-pink-400/40 whitespace-nowrap">
                          VISA LIVERPOOL
                        </th>
                        <th key={`th-n1-vs-${p.key}`} scope="col" className="sticky top-0 z-30 py-2.5 px-3 text-center font-black bg-[#8A185B] border-r border-pink-400/30 border-b border-pink-400/40 whitespace-nowrap">
                          VISA SBB
                        </th>
                        <th key={`th-n1-cs-${p.key}`} scope="col" className="sticky top-0 z-30 py-2.5 px-3 text-center font-black bg-[#8A185B] border-r border-pink-400/30 border-b border-pink-400/40 whitespace-nowrap">
                          CREDITO SBB
                        </th>
                        <th key={`th-n1-mp-${p.key}`} scope="col" className="sticky top-0 z-30 py-2.5 px-3 text-center font-black bg-[#8A185B] border-r border-pink-400/30 border-b border-pink-400/40 whitespace-nowrap">
                          <div>CREDITO AL CONSUMO</div>
                          <div className="text-[10px] text-pink-200 normal-case font-semibold">Minipagos</div>
                        </th>
                      </>
                    )}
                    <th 
                      key={`th-n1-tot-${p.key}`}
                      scope="col" 
                      className={`sticky top-0 z-30 py-2 px-3 text-center font-black text-white bg-[#7D1A56] uppercase tracking-wider border-r-2 border-pink-400/40 border-b border-pink-300/30 whitespace-nowrap ${
                        !isExpanded ? 'w-[200px] min-w-[190px] max-w-[220px]' : 'w-[190px] min-w-[180px]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => togglePeriodColumn(p.key)}
                        className="inline-flex items-center justify-center gap-1 hover:text-pink-200 cursor-pointer font-black"
                        title={isExpanded ? `Agrupar columnas de ${p.label}` : `Desagrupar columnas de ${p.label}`}
                      >
                        <span className="text-sm font-black tracking-wider">{p.label}</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-black/20 font-mono">
                          {isExpanded ? '[-]' : '[+]'}
                        </span>
                      </button>
                    </th>
                  </React.Fragment>
                );
              })}

              {/* Columna UMBRAL DEFINIDO */}
              <th 
                scope="col" 
                rowSpan={hasAnyExpandedColumn ? 4 : 2} 
                className="sticky top-0 z-30 py-3 px-4 text-center font-black text-white bg-[#661144] border-l-2 border-pink-400/40 border-b-2 border-[#E86C1D] align-middle w-[380px] min-w-[380px] max-w-[380px]"
              >
                <div className="text-sm sm:text-base font-black tracking-wider uppercase">
                  UMBRAL DEFINIDO
                </div>
              </th>
            </tr>

            {/* Nivel 2: Sociedad SAP */}
            <tr className="bg-[#7D1A56] text-pink-100 text-[14px] font-black uppercase h-[34px]">
              {periodConfigs.map((p) => {
                const isExpanded = expandedColumns[p.key];
                return (
                  <React.Fragment key={`th-n2-${p.key}`}>
                    {isExpanded && (
                      <>
                        <th key={`th-n2-cl-${p.key}`} scope="col" className="sticky top-[44px] z-30 py-1.5 px-3 text-center bg-[#7D1A56] border-r border-pink-300/20 border-b border-pink-400/30 whitespace-nowrap text-[14px]">
                          SOC 110
                        </th>
                        <th key={`th-n2-vl-${p.key}`} scope="col" className="sticky top-[44px] z-30 py-1.5 px-3 text-center bg-[#7D1A56] border-r border-pink-300/20 border-b border-pink-400/30 whitespace-nowrap text-[14px]">
                          SOC 111
                        </th>
                        <th key={`th-n2-vs-${p.key}`} scope="col" className="sticky top-[44px] z-30 py-1.5 px-3 text-center bg-[#7D1A56] border-r border-pink-300/20 border-b border-pink-400/30 whitespace-nowrap text-[14px]">
                          SOC 111
                        </th>
                        <th key={`th-n2-cs-${p.key}`} scope="col" className="sticky top-[44px] z-30 py-1.5 px-3 text-center bg-[#7D1A56] border-r border-pink-300/20 border-b border-pink-400/30 whitespace-nowrap text-[14px]">
                          SOC 114
                        </th>
                        <th key={`th-n2-mp-${p.key}`} scope="col" className="sticky top-[44px] z-30 py-1.5 px-3 text-center bg-[#7D1A56] border-r border-pink-300/20 border-b border-pink-400/30 whitespace-nowrap text-[14px]">
                          SOC 114
                        </th>
                      </>
                    )}
                    <th 
                      key={`th-n2-tot-${p.key}`}
                      scope="col" 
                      rowSpan={hasAnyExpandedColumn ? 3 : 1} 
                      className={`sticky top-[44px] z-30 py-3 px-3.5 text-center font-black text-white bg-[#800040] border-b-2 border-[#E86C1D] align-middle border-r-2 border-[#600030] whitespace-nowrap ${
                        !isExpanded ? 'w-[200px] min-w-[190px] max-w-[220px]' : 'w-[190px] min-w-[180px]'
                      }`}
                    >
                      <div className="text-[11px] sm:text-xs font-black uppercase tracking-wider">TOTAL</div>
                    </th>
                  </React.Fragment>
                );
              })}
            </tr>

            {hasAnyExpandedColumn && (
              <>
                {/* Nivel 3: Cuentas Contables */}
                <tr className="bg-[#9D0050] text-pink-100 text-[13.5px] font-mono font-bold h-[28px]">
                  {periodConfigs.map((p) => {
                    const isExpanded = expandedColumns[p.key];
                    if (!isExpanded) return null;
                    return (
                      <React.Fragment key={`th-n3-${p.key}`}>
                        <th key={`th-n3-cl-${p.key}`} scope="col" className="sticky top-[78px] z-30 py-1 px-3 text-center bg-[#9D0050] border-r border-pink-300/20 border-b border-pink-400/20 whitespace-nowrap text-[13.5px]">
                          11490009
                        </th>
                        <th key={`th-n3-vl-${p.key}`} scope="col" className="sticky top-[78px] z-30 py-1 px-3 text-center bg-[#9D0050] border-r border-pink-300/20 border-b border-pink-400/20 whitespace-nowrap text-[13.5px]">
                          11490008,11490012
                        </th>
                        <th key={`th-n3-vs-${p.key}`} scope="col" className="sticky top-[78px] z-30 py-1 px-3 text-center bg-[#9D0050] border-r border-pink-300/20 border-b border-pink-400/20 whitespace-nowrap text-[13.5px]">
                          11490006
                        </th>
                        <th key={`th-n3-cs-${p.key}`} scope="col" className="sticky top-[78px] z-30 py-1 px-3 text-center bg-[#9D0050] border-r border-pink-300/20 border-b border-pink-400/20 whitespace-nowrap text-[13.5px]">
                          11490009
                        </th>
                        <th key={`th-n3-mp-${p.key}`} scope="col" className="sticky top-[78px] z-30 py-1 px-3 text-center bg-[#9D0050] border-r border-pink-300/20 border-b border-pink-400/20 whitespace-nowrap text-[13.5px]">
                          11490013
                        </th>
                      </React.Fragment>
                    );
                  })}
                </tr>

                {/* Nivel 4: Razón Social */}
                <tr className="bg-[#870044] text-white text-[10.5px] sm:text-[11px] font-semibold h-[38px]">
                  {periodConfigs.map((p) => {
                    const isExpanded = expandedColumns[p.key];
                    if (!isExpanded) return null;
                    return (
                      <React.Fragment key={`th-n4-${p.key}`}>
                        <th key={`th-n4-cl-${p.key}`} scope="col" className="sticky top-[106px] z-30 py-2 px-3 text-center bg-[#870044] border-r border-pink-300/20 border-b-2 border-[#E86C1D] leading-tight shadow-[0_3px_5px_-1px_rgba(0,0,0,0.15)] whitespace-nowrap">
                          Distribuidora Liverpool, S.A. De C.V.
                        </th>
                        <th key={`th-n4-vl-${p.key}`} scope="col" className="sticky top-[106px] z-30 py-2 px-3 text-center bg-[#870044] border-r border-pink-300/20 border-b-2 border-[#E86C1D] leading-tight shadow-[0_3px_5px_-1px_rgba(0,0,0,0.15)] whitespace-nowrap">
                          Servicios Liverpool, S.A. De C.V.
                        </th>
                        <th key={`th-n4-vs-${p.key}`} scope="col" className="sticky top-[106px] z-30 py-2 px-3 text-center bg-[#870044] border-r border-pink-300/20 border-b-2 border-[#E86C1D] leading-tight shadow-[0_3px_5px_-1px_rgba(0,0,0,0.15)] whitespace-nowrap">
                          Servicios Liverpool, S.A. De C.V.
                        </th>
                        <th key={`th-n4-cs-${p.key}`} scope="col" className="sticky top-[106px] z-30 py-2 px-3 text-center bg-[#870044] border-r border-pink-300/20 border-b-2 border-[#E86C1D] leading-tight shadow-[0_3px_5px_-1px_rgba(0,0,0,0.15)] whitespace-nowrap">
                          Servicios Suburbia, S. De R.L. De C.V.
                        </th>
                        <th key={`th-n4-mp-${p.key}`} scope="col" className="sticky top-[106px] z-30 py-2 px-3 text-center bg-[#870044] border-r border-pink-300/20 border-b-2 border-[#E86C1D] leading-tight shadow-[0_3px_5px_-1px_rgba(0,0,0,0.15)] whitespace-nowrap">
                          Servicios Suburbia, S. De R.L. De C.V.
                        </th>
                      </React.Fragment>
                    );
                  })}
                </tr>
              </>
            )}
          </thead>

          {/* Cuerpo de la tabla con los conceptos de conciliación */}
          <tbody className="divide-y divide-slate-100 font-sans">
            {displayedRows.map((row, idx) => {
              // Función auxiliar para renderizar los datos de un bloque de periodo
              const renderPeriodoCells = (pData: PeriodoData | undefined, pKey: string, isDetailRow: boolean) => {
                const isExpanded = expandedColumns[pKey];
                const data = pData || {
                  creditoLiverpool: 0,
                  visaLiverpool: 0,
                  visaSbb: 0,
                  creditoSbb: 0,
                  minipagos: 0,
                  total: 0,
                };

                const renderCellContent = (val: number | null | '-' | undefined) => {
                  const { formatted, isNegative } = formatCurrencyValue(val, unit, { 
                    decimals: 0,
                    showDashForZero: true
                  });
                  const colorClass = isNegative
                    ? 'text-red-600 font-bold'
                    : isDetailRow
                    ? 'text-slate-800'
                    : 'font-black text-slate-950';
                  return <span className={colorClass}>{formatted}</span>;
                };

                const totalRes = formatCurrencyValue(data.total, unit, { 
                  decimals: 0,
                  showDashForZero: true
                });

                return (
                  <React.Fragment key={`cells-${row.id}-${idx}-${pKey}`}>
                    {isExpanded && (
                      <>
                        <td key={`td-cl-${row.id}-${idx}-${pKey}`} className="py-2.5 px-3 text-right font-mono">
                          {renderCellContent(data.creditoLiverpool)}
                        </td>
                        <td key={`td-vl-${row.id}-${idx}-${pKey}`} className="py-2.5 px-3 text-right font-mono">
                          {renderCellContent(data.visaLiverpool)}
                        </td>
                        <td key={`td-vs-${row.id}-${idx}-${pKey}`} className="py-2.5 px-3 text-right font-mono">
                          {renderCellContent(data.visaSbb)}
                        </td>
                        <td key={`td-cs-${row.id}-${idx}-${pKey}`} className="py-2.5 px-3 text-right font-mono">
                          {renderCellContent(data.creditoSbb)}
                        </td>
                        <td key={`td-mp-${row.id}-${idx}-${pKey}`} className="py-2.5 px-3 text-right font-mono">
                          {renderCellContent(data.minipagos)}
                        </td>
                      </>
                    )}
                    <td
                      key={`td-tot-${row.id}-${idx}-${pKey}`}
                      className={`py-2.5 px-3.5 text-right font-mono border-l whitespace-nowrap ${
                        !isExpanded ? 'w-[200px] min-w-[190px] max-w-[220px]' : 'w-[190px] min-w-[180px]'
                      } ${
                        isDetailRow 
                          ? 'font-semibold bg-slate-50/70 border-slate-200/60' 
                          : 'font-black bg-pink-200/80 border-pink-300/60'
                      } ${totalRes.isNegative ? 'text-red-600 font-bold' : isDetailRow ? 'text-slate-900' : 'text-slate-950'} border-r border-slate-300/50`}
                    >
                      {totalRes.formatted}
                    </td>
                  </React.Fragment>
                );
              };

              // Función auxiliar para renderizar la celda fija vertical de UMBRAL DEFINIDO (abarca todos los renglones)
              const renderUmbralDefinidoCell = () => {
                const activeMonthKey: MesKey = (currentPeriod !== 'todos' && currentPeriod in activeKpisByMonth)
                  ? (currentPeriod as MesKey)
                  : defaultMonth;
                const partidasHeaderRow = activeRows.find(
                  (r) => r.rowType === 'partidas_header' || r.id === 'partidas-conciliacion'
                );
                const partidasVal =
                  sheetData?.umbralInfo?.partidasConciliacionByMonth?.[activeMonthKey] ??
                  partidasHeaderRow?.periods[activeMonthKey]?.total;
                const valPartidasKpi = typeof partidasVal === 'number' ? partidasVal : -14168584.12;

                const valAcumulado = sheetData?.umbralInfo?.promedioAcumulado || 15679646;
                const umbralPctVal = sheetData?.umbralInfo?.umbralPct ?? 5.0;
                const valUmbralDefinido = sheetData?.umbralInfo?.umbralDefinido || -16463628;
                const yearLabel = selectedYear === 'all' ? (sheetData?.availableYears?.[0] || '2026') : selectedYear;

                const resAcumulado = formatCurrencyValue(valAcumulado, unit, { decimals: 0 });
                const resUmbralDefinido = formatCurrencyValue(valUmbralDefinido, unit, { decimals: 0 });
                const resPartidasKpi = formatCurrencyValue(valPartidasKpi, unit, { decimals: 0 });

                const activeKpi = activeKpisByMonth[activeMonthKey] ?? 2.0;

                return (
                  <td 
                    rowSpan={displayedRows.length} 
                    className="p-3 bg-pink-50/40 border-l-2 border-pink-300 align-top w-[380px] min-w-[380px] max-w-[380px] overflow-hidden"
                  >
                    <div className="sticky top-20 space-y-3.5 min-w-0">
                      {/* Tarjeta 1: Cálculo Umbral */}
                      <div className="bg-white rounded-2xl border border-pink-200/90 shadow-xs p-4 space-y-3 overflow-hidden">
                        <div className="text-[15px] font-black uppercase text-[#8A185B] tracking-wide border-b border-pink-100/80 pb-2">
                          <span>PARTIDAS EN CONCILIACIÓN</span>
                        </div>

                        <div className="space-y-2.5 text-[15px]">
                          <div className="flex items-center justify-between gap-2 min-w-0">
                            <span className="text-slate-600 font-medium text-[15px]">Promedio a {yearLabel}:</span>
                            <span className="font-mono font-bold text-slate-800 text-[15px] shrink-0 whitespace-nowrap">{resAcumulado.formatted}</span>
                          </div>
                          <div className="flex items-center justify-between gap-2 min-w-0">
                            <span className="text-slate-600 font-medium text-[15px]">Umbral {umbralPctVal.toFixed(0)}%:</span>
                            <span className="font-mono font-bold text-slate-800 text-[15px] shrink-0 whitespace-nowrap">{umbralPctVal.toFixed(1)}%</span>
                          </div>
                          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 min-w-0">
                            <span className="text-slate-800 font-bold text-[15px]">Umbral Definido {yearLabel}:</span>
                            <span className="font-mono font-black text-red-600 text-[16px] shrink-0 whitespace-nowrap">{resUmbralDefinido.formatted}</span>
                          </div>
                        </div>
                      </div>

                      {/* Tarjeta 2: Determinación de KPI */}
                      <div className="bg-white rounded-2xl border border-pink-200/90 shadow-xs p-4 space-y-3 overflow-hidden">
                        <div className="text-[15px] font-black uppercase text-[#8A185B] tracking-wide border-b border-pink-100/80 pb-2">
                          <span>DETERMINACIÓN DE KPI</span>
                        </div>

                        <div className="space-y-3 text-[15px]">
                          <div className="flex items-center justify-between gap-2 min-w-0">
                            <span className="text-slate-600 font-medium text-[15px]">Partidas en conciliación:</span>
                            <span className="font-mono font-bold text-red-600 text-[15px] shrink-0 whitespace-nowrap">{resPartidasKpi.formatted}</span>
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 min-w-0">
                            <span className="text-slate-800 font-bold text-[15px]">Determinación KPI:</span>
                            <span 
                              className={`inline-flex items-center px-4 py-1 rounded-lg font-black text-[16px] shadow-2xs shrink-0 whitespace-nowrap ${
                                activeKpi >= 2.0 
                                  ? 'bg-[#EFA900] text-slate-900' 
                                  : 'bg-red-500 text-white'
                              }`}
                              title={`KPI ${activeMonthKey.toUpperCase()}: ${activeKpi.toFixed(1)}`}
                            >
                              {activeKpi.toFixed(1)}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </td>
                );
              };

              // Obtención de la definición / comentario oficial para cada partida de conciliación
              const getPartidaComment = (r: MatrizCreditoRow9Meses): string | null => {
                if (CARTERA_CREDITO_DEFINICIONES_PARTIDAS[r.id]) {
                  return CARTERA_CREDITO_DEFINICIONES_PARTIDAS[r.id];
                }
                const idLower = r.id.toLowerCase();
                const conceptoUpper = r.concepto.toUpperCase().replace(/[-_.]/g, ' ');

                if (
                  (idLower.includes('reject') && idLower.includes('15') && !idLower.includes('batch')) ||
                  conceptoUpper.includes('TOTAL REJECT RE ENTRY R 15')
                ) {
                  return CARTERA_CREDITO_DEFINICIONES_PARTIDAS['total-reject-reentry-r15'];
                }

                if (
                  idLower.includes('batch') ||
                  conceptoUpper.includes('REJECT RE ENTRY BATCHES') ||
                  conceptoUpper.includes('ASMW')
                ) {
                  return CARTERA_CREDITO_DEFINICIONES_PARTIDAS['reject-reentry-batches'];
                }

                if (
                  idLower.includes('warehoused') ||
                  conceptoUpper.includes('WAREHOUSED') ||
                  conceptoUpper.includes('R 33')
                ) {
                  return CARTERA_CREDITO_DEFINICIONES_PARTIDAS['total-warehoused-transactions'];
                }

                if (
                  idLower.includes('estacionamiento') ||
                  conceptoUpper.includes('ESTACIONAMIENTOS')
                ) {
                  return CARTERA_CREDITO_DEFINICIONES_PARTIDAS['estacionamientos'];
                }

                if (
                  idLower.includes('entradas-salidas') ||
                  idLower.includes('wb') ||
                  conceptoUpper.includes('ENTRADAS Y SALIDAS WB') ||
                  conceptoUpper.includes('PDM')
                ) {
                  return CARTERA_CREDITO_DEFINICIONES_PARTIDAS['entradas-salidas-wb'];
                }

                return null;
              };

              // 1. SALDO DE CRÉDITO (Fila destacada en rosa claro)
              if (row.rowType === 'sistema_credito') {
                return (
                  <tr key={`${row.id}-${idx}`} className="bg-pink-100/90 hover:bg-pink-100 text-slate-950 font-black border-y-2 border-pink-300 transition-colors">
                    <td className="sticky left-0 z-20 w-[370px] min-w-[370px] max-w-[370px] py-2.5 px-3.5 font-black uppercase text-slate-950 text-xs sm:text-sm bg-pink-100 border-r-2 border-[#8A185B]/40 shadow-[3px_0_6px_-2px_rgba(0,0,0,0.12)] whitespace-nowrap">
                      {row.concepto}
                    </td>
                    {periodConfigs.map((p) => renderPeriodoCells(row.periods[p.key], p.key, false))}
                    {idx === 0 && renderUmbralDefinidoCell()}
                  </tr>
                );
              }

              // 2. PARTIDAS EN CONCILIACIÓN (Fila de agrupación con botón de desglose)
              if (row.rowType === 'partidas_header') {
                return (
                  <tr key={`${row.id}-${idx}`} className="bg-pink-50 hover:bg-pink-100/70 text-slate-900 font-black border-b-2 border-pink-200 transition-colors">
                    <td className="sticky left-0 z-20 w-[370px] min-w-[370px] max-w-[370px] py-2.5 px-3.5 font-black text-slate-900 text-xs sm:text-sm bg-pink-50 border-r-2 border-[#8A185B]/40 shadow-[3px_0_6px_-2px_rgba(0,0,0,0.12)] whitespace-nowrap">
                      <div className="flex items-center justify-between gap-2">
                        <span className="uppercase tracking-wide">{row.concepto}</span>
                        <button
                          type="button"
                          onClick={toggleGrouping}
                          className="w-6 h-6 rounded flex items-center justify-center bg-pink-100 hover:bg-pink-200 text-black border border-pink-300/60 transition-colors cursor-pointer shrink-0 shadow-2xs active:scale-95"
                          title={isGrouped ? "Ver desglose de partidas" : "Ocultar detalle de partidas"}
                          aria-label={isGrouped ? "Ver desglose" : "Ocultar"}
                        >
                          {isGrouped ? (
                            <ChevronDown className="w-4 h-4 text-black" />
                          ) : (
                            <ChevronUp className="w-4 h-4 text-black" />
                          )}
                        </button>
                      </div>
                    </td>
                    {periodConfigs.map((p) => renderPeriodoCells(row.periods[p.key], p.key, false))}
                    {idx === 0 && renderUmbralDefinidoCell()}
                  </tr>
                );
              }

              // 3. RENGLONES DE DETALLE (Indolados y agrupables)
              if (row.rowType === 'detail') {
                const partidaComment = getPartidaComment(row);
                return (
                  <tr 
                    key={`${row.id}-${idx}`} 
                    className="hover:bg-pink-50/50 transition-colors bg-white group/detailrow"
                  >
                    <td 
                      className="sticky left-0 z-20 w-[370px] min-w-[370px] max-w-[370px] py-2 px-3 pl-4 text-xs sm:text-[12.5px] font-medium text-slate-700 bg-white group-hover/detailrow:bg-pink-50 border-r-2 border-[#8A185B]/30 shadow-[3px_0_6px_-2px_rgba(0,0,0,0.12)] whitespace-nowrap transition-colors"
                    >
                      <div className="flex items-center gap-1.5 relative">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#D4006E]/70 shrink-0" />
                        {partidaComment ? (
                          <div className="relative group/tooltip inline-flex items-center gap-1.5 cursor-help">
                            <span className="font-bold text-slate-900 hover:text-[#96004D] transition-colors">
                              {row.concepto}
                            </span>
                            <span className="inline-flex items-center justify-center w-4 h-4 rounded-full bg-pink-100 text-[#96004D] border border-pink-300 shadow-2xs text-[10px] font-bold hover:bg-[#D4006E] hover:text-white transition-all shrink-0">
                              <Info className="w-2.5 h-2.5 pointer-events-none" />
                            </span>
                            {/* Tooltip blanco flotante interactivo según imagen de referencia */}
                            <div className="absolute left-0 bottom-full mb-2 hidden group-hover/tooltip:block z-50 w-80 sm:w-96 p-3.5 bg-white text-slate-800 text-xs leading-relaxed font-normal rounded-xl border-2 border-pink-300 shadow-2xl pointer-events-none whitespace-normal animate-in fade-in zoom-in-95 duration-150">
                              <div className="font-bold text-[#8A185B] mb-1.5 flex items-center gap-1.5 border-b border-pink-100 pb-1">
                                <Info className="w-3.5 h-3.5 text-[#D4006E]" />
                                <span className="text-[11px] font-black uppercase tracking-wide">Comentario de Conciliación:</span>
                              </div>
                              <p className="text-slate-700 text-xs font-medium leading-relaxed">{partidaComment}</p>
                              <div className="absolute left-6 -bottom-1.5 w-3 h-3 bg-white border-r-2 border-b-2 border-pink-300 rotate-45 transform" />
                            </div>
                          </div>
                        ) : (
                          <span className="font-semibold text-slate-800">{row.concepto}</span>
                        )}
                      </div>
                    </td>
                    {periodConfigs.map((p) => renderPeriodoCells(row.periods[p.key], p.key, true))}
                    {idx === 0 && renderUmbralDefinidoCell()}
                  </tr>
                );
              }

              // 4. SUBTOTAL / TOTAL (Fila rosa claro)
              if (row.rowType === 'total_sistema') {
                return (
                  <tr key={`${row.id}-${idx}`} className="bg-pink-100/70 hover:bg-pink-100 text-slate-950 font-black border-t-2 border-pink-300 transition-colors">
                    <td className="sticky left-0 z-20 w-[370px] min-w-[370px] max-w-[370px] py-2.5 px-3.5 font-black uppercase text-slate-950 text-xs sm:text-sm bg-pink-100 border-r-2 border-[#8A185B]/40 shadow-[3px_0_6px_-2px_rgba(0,0,0,0.12)] whitespace-nowrap">
                      {row.concepto}
                    </td>
                    {periodConfigs.map((p) => renderPeriodoCells(row.periods[p.key], p.key, false))}
                    {idx === 0 && renderUmbralDefinidoCell()}
                  </tr>
                );
              }

              // 5. TARJETA GARANTIZADA (Fila entre Subtotal y Total)
              if (row.rowType === 'tarjeta_garantizada') {
                return (
                  <tr key={`${row.id}-${idx}`} className="bg-white hover:bg-pink-50/70 text-slate-950 font-black border-t border-pink-200 transition-colors">
                    <td className="sticky left-0 z-20 w-[370px] min-w-[370px] max-w-[370px] py-2.5 px-3.5 font-black uppercase text-slate-950 text-xs sm:text-sm bg-white group-hover/detailrow:bg-pink-50 border-r-2 border-[#8A185B]/30 shadow-[3px_0_6px_-2px_rgba(0,0,0,0.12)] whitespace-nowrap">
                      {row.concepto}
                    </td>
                    {periodConfigs.map((p) => renderPeriodoCells(row.periods[p.key], p.key, false))}
                    {idx === 0 && renderUmbralDefinidoCell()}
                  </tr>
                );
              }

              // 6. SALDO CONTABILIDAD (SAP) (Fila rosa claro)
              if (row.rowType === 'saldo_sap') {
                return (
                  <tr key={`${row.id}-${idx}`} className="bg-pink-100/90 hover:bg-pink-100 text-slate-950 font-black border-t border-pink-300 transition-colors">
                    <td className="sticky left-0 z-20 w-[370px] min-w-[370px] max-w-[370px] py-2.5 px-3.5 font-black uppercase text-slate-950 text-xs sm:text-sm bg-pink-100 border-r-2 border-[#8A185B]/40 shadow-[3px_0_6px_-2px_rgba(0,0,0,0.12)] whitespace-nowrap">
                      {row.concepto}
                    </td>
                    {periodConfigs.map((p) => renderPeriodoCells(row.periods[p.key], p.key, false))}
                    {idx === 0 && renderUmbralDefinidoCell()}
                  </tr>
                );
              }

              // 7. DIFERENCIA (Fila blanca con doble línea inferior)
              if (row.rowType === 'diferencia') {
                return (
                  <tr key={`${row.id}-${idx}`} className="bg-white font-black text-slate-900 border-b-4 border-double border-slate-900 transition-colors">
                    <td className="sticky left-0 z-20 w-[370px] min-w-[370px] max-w-[370px] py-2.5 px-3.5 font-black uppercase text-slate-950 text-xs sm:text-sm bg-white border-r-2 border-[#8A185B]/40 shadow-[3px_0_6px_-2px_rgba(0,0,0,0.12)] whitespace-nowrap">
                      {row.concepto}
                    </td>
                    {periodConfigs.map((p) => renderPeriodoCells(row.periods[p.key], p.key, false))}
                    {idx === 0 && renderUmbralDefinidoCell()}
                  </tr>
                );
              }

              return null;
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
