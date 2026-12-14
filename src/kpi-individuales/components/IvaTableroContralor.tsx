import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Users,
  Calendar,
  Filter,
  Search,
  RotateCcw,
  ChevronDown,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Check,
  Building2,
  CheckCircle2,
} from 'lucide-react';
import {
  IVA_TABLERO_CONTRALOR_DATA,
  IVA_MESES_LIST,
  IVA_ALL_CONTRALORES,
  MesIvaKey,
  IvaContralorMesRow
} from '../data/ivaTableroContralorData';
import { useCurrencyUnit } from '../context/CurrencyUnitContext';
import { CurrencyUnitToggle } from './CurrencyUnitToggle';
import { CurrencyUnit } from '../utils/currencyFormatters';

export interface IvaTableroContralorProps {
  className?: string;
  externalMes?: MesIvaKey;
  onMesChange?: (mes: MesIvaKey) => void;
  externalContralores?: string[];
  onContralorChange?: (contralores: string[]) => void;
  externalSociedadIds?: string[];
  onSociedadChange?: (sociedades: string[]) => void;
}

// Mapeo oficial de sociedades a contralor asignado
const SOCIEDAD_TO_CONTRALOR_MAP: Record<string, string> = {
  '100': 'Gerardo Garcia',
  '110': 'Jazmín Romero',
  '111': 'Jorge Ramirez',
  '112': 'Jorge Ramirez',
  '114': 'Jorge Ramirez',
  '115': 'Etzna Serna',
  '120': 'Gerardo Garcia',
  '121': 'Gerardo Garcia',
  '122': 'Gerardo Garcia',
  '125': 'Gerardo Garcia',
  '130': 'Alberto Otero',
  '140': 'Gerardo Garcia',
  '150': 'Gerardo Garcia',
  '170': 'Jorge Ramirez',
  '180': 'Jorge Ramirez',
  '190': 'Jorge Ramirez',
  '211': 'Enrique Muñoz',
  '212': 'Enrique Muñoz',
  '213': 'Enrique Muñoz',
  '214': 'Enrique Muñoz',
  '216': 'Gerardo Garcia',
  '330': 'Enrique Muñoz',
  '400': 'Enrique Muñoz',
  '401': 'Enrique Muñoz',
  '402': 'Enrique Muñoz',
  '520': 'Alberto Otero',
  '521': 'Alberto Otero',
  '522': 'Alberto Otero',
  '524': 'Alberto Otero',
  '525': 'Alberto Otero',
  '526': 'Alberto Otero',
  '527': 'Jonathan Salazar',
  '528': 'Alberto Otero',
  '570': 'Alberto Otero',
  '580': 'Alberto Otero',
  '590': 'Alberto Otero',
  '600': 'Alberto Otero',
  '602': 'Alberto Otero',
  '603': 'Alberto Otero',
  '604': 'Alberto Otero',
  '605': 'Alberto Otero',
  '606': 'Alberto Otero',
  '775': 'Alberto Otero',
  '776': 'Alberto Otero',
  '800': 'Gerardo Garcia',
  '950': 'Alberto Otero',
  '960': 'Alberto Otero',
};

const ALL_SOCIEDADES_KEYS = Object.keys(SOCIEDAD_TO_CONTRALOR_MAP).sort((a, b) => Number(a) - Number(b));

// Formateador monetario para el tablero:
// Si es negativo: ej. (12,531,488) en rojo
// Si es 0: muestra 0
const formatCurrencyVal = (
  val: number,
  unit: CurrencyUnit
): { formatted: string; isNegative: boolean } => {
  if (val === 0) return { formatted: '0', isNegative: false };
  const abs = Math.abs(val);
  const scaled = unit === 'miles' ? Math.round(abs / 1000) : Math.round(abs);
  const str = scaled.toLocaleString('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
  if (val < 0) {
    return { formatted: `(${str})`, isNegative: true };
  }
  return { formatted: str, isNegative: false };
};

// Formato de KPI con 1 decimal
const formatKpi = (val: number): string => {
  return val.toFixed(1);
};

// Estilo de semáforo de KPI según regla institucional Liverpool:
// >= 3.0: Verde
// 2.0 a 2.9: Ámbar / Amarillo
// < 2.0: Rojo
const getKpiBadge = (kpi: number) => {
  if (kpi >= 3.0) {
    return {
      bg: 'bg-emerald-100 text-emerald-800 border-emerald-300',
      dot: 'bg-emerald-500',
      label: 'Cumplido',
    };
  }
  if (kpi >= 2.0) {
    return {
      bg: 'bg-amber-100 text-amber-900 border-amber-300',
      dot: 'bg-amber-500',
      label: 'En Atención',
    };
  }
  return {
    bg: 'bg-rose-100 text-rose-800 border-rose-300',
    dot: 'bg-rose-500',
    label: 'Riesgo',
  };
};

export const IvaTableroContralor: React.FC<IvaTableroContralorProps> = ({
  className = '',
  externalMes,
  onMesChange,
  externalContralores,
  onContralorChange,
  externalSociedadIds,
  onSociedadChange,
}) => {
  const { unit } = useCurrencyUnit();

  // Mes activo (Enero a Julio disponibles)
  const [internalMes, setInternalMes] = useState<MesIvaKey>('julio');
  const activeMes: MesIvaKey = externalMes && IVA_TABLERO_CONTRALOR_DATA[externalMes] ? externalMes : internalMes;

  // Contralor seleccionado ('all' o nombre específico)
  const [internalContralor, setInternalContralor] = useState<string>('all');
  const selectedContralor: string =
    externalContralores && externalContralores.length === 1 && !externalContralores.includes('all')
      ? externalContralores[0]
      : internalContralor;

  // Sociedad seleccionada ('all' o número específico)
  const [internalSociedad, setInternalSociedad] = useState<string>('all');
  const selectedSociedad: string =
    externalSociedadIds && externalSociedadIds.length === 1
      ? externalSociedadIds[0]
      : internalSociedad;

  // Búsqueda rápida de texto en tabla
  const [searchTerm, setSearchTerm] = useState<string>('');

  // Dropdown de mes
  const [isMesDropdownOpen, setIsMesDropdownOpen] = useState<boolean>(false);
  const mesDropdownRef = useRef<HTMLDivElement>(null);

  // Dropdown de contralor
  const [isContralorDropdownOpen, setIsContralorDropdownOpen] = useState<boolean>(false);
  const contralorDropdownRef = useRef<HTMLDivElement>(null);

  // Dropdown de sociedad
  const [isSociedadDropdownOpen, setIsSociedadDropdownOpen] = useState<boolean>(false);
  const sociedadDropdownRef = useRef<HTMLDivElement>(null);

  // Ordenamiento de tabla
  type SortField = keyof IvaContralorMesRow | null;
  const [sortField, setSortField] = useState<SortField>(null);
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  // Modal / panel de detalle de evolución mensual de un contralor
  const [inspectedContralor, setInspectedContralor] = useState<string | null>(null);

  // Cerrar dropdowns al hacer click afuera
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (mesDropdownRef.current && !mesDropdownRef.current.contains(target)) {
        setIsMesDropdownOpen(false);
      }
      if (contralorDropdownRef.current && !contralorDropdownRef.current.contains(target)) {
        setIsContralorDropdownOpen(false);
      }
      if (sociedadDropdownRef.current && !sociedadDropdownRef.current.contains(target)) {
        setIsSociedadDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Handlers para interactividad
  const handleSelectMes = (m: MesIvaKey) => {
    setInternalMes(m);
    setIsMesDropdownOpen(false);
    if (onMesChange) onMesChange(m);
  };

  const handleSelectContralor = (c: string) => {
    setInternalContralor(c);
    setIsContralorDropdownOpen(false);
    if (onContralorChange) {
      if (c === 'all') onContralorChange([]);
      else onContralorChange([c]);
    }
  };

  const handleSelectSociedad = (s: string) => {
    setInternalSociedad(s);
    setIsSociedadDropdownOpen(false);
    if (onSociedadChange) {
      if (s === 'all') onSociedadChange([]);
      else onSociedadChange([s]);
    }
  };

  const handleResetFilters = () => {
    setInternalContralor('all');
    setInternalSociedad('all');
    setSearchTerm('');
    if (onContralorChange) onContralorChange([]);
    if (onSociedadChange) onSociedadChange([]);
  };

  // Datos del mes activo
  const mesData = useMemo(() => {
    return IVA_TABLERO_CONTRALOR_DATA[activeMes] || IVA_TABLERO_CONTRALOR_DATA['julio'];
  }, [activeMes]);

  // Lista de filas filtradas y ordenadas
  const displayedRows = useMemo(() => {
    let list = [...mesData.rows];

    // Filtro interactivo por sociedad seleccionada
    if (selectedSociedad !== 'all') {
      const responsible = SOCIEDAD_TO_CONTRALOR_MAP[selectedSociedad];
      if (responsible) {
        list = list.filter((r) => r.contralor === responsible);
      }
    } else if (externalSociedadIds && externalSociedadIds.length > 0) {
      const allowedContralores = new Set(
        externalSociedadIds.map((s) => SOCIEDAD_TO_CONTRALOR_MAP[s]).filter(Boolean)
      );
      if (allowedContralores.size > 0) {
        list = list.filter((r) => allowedContralores.has(r.contralor));
      }
    }

    // Filtro por contralor específico
    if (selectedContralor !== 'all') {
      list = list.filter((r) => r.contralor === selectedContralor);
    } else if (externalContralores && externalContralores.length > 0 && !externalContralores.includes('all')) {
      list = list.filter((r) => externalContralores.includes(r.contralor));
    }

    // Filtro por término de búsqueda
    if (searchTerm.trim()) {
      const q = searchTerm.toLowerCase();
      list = list.filter((r) => r.contralor.toLowerCase().includes(q));
    }

    // Ordenamiento
    if (sortField) {
      list.sort((a, b) => {
        const valA = a[sortField];
        const valB = b[sortField];
        if (typeof valA === 'string' && typeof valB === 'string') {
          return sortDirection === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA);
        }
        if (typeof valA === 'number' && typeof valB === 'number') {
          return sortDirection === 'asc' ? valA - valB : valB - valA;
        }
        return 0;
      });
    }

    return list;
  }, [mesData.rows, selectedContralor, selectedSociedad, externalSociedadIds, externalContralores, searchTerm, sortField, sortDirection]);

  // Totales calculados dinámicamente según filtros aplicados
  const currentTotal = useMemo<IvaContralorMesRow>(() => {
    const isUnfiltered =
      selectedContralor === 'all' &&
      selectedSociedad === 'all' &&
      (!externalSociedadIds || externalSociedadIds.length === 0) &&
      (!externalContralores || externalContralores.length === 0 || externalContralores.includes('all')) &&
      !searchTerm.trim();

    if (isUnfiltered) {
      return mesData.total;
    }

    const noSoc = displayedRows.reduce((acc, r) => acc + r.noSociedades, 0);
    const imp = displayedRows.reduce((acc, r) => acc + r.ivaImportaciones, 0);
    const mon = displayedRows.reduce((acc, r) => acc + r.ivaRedencionMonederos, 0);
    const fav = displayedRows.reduce((acc, r) => acc + r.saldoAFavor, 0);
    const mov = displayedRows.reduce((acc, r) => acc + r.movimientosConciliacion, 0);
    const dif = displayedRows.reduce((acc, r) => acc + r.diferenciaReal, 0);
    const kpiAvg =
      displayedRows.length > 0
        ? Number((displayedRows.reduce((acc, r) => acc + r.kpi, 0) / displayedRows.length).toFixed(1))
        : 0;

    return {
      contralor: 'Total',
      noSociedades: noSoc,
      ivaImportaciones: imp,
      ivaRedencionMonederos: mon,
      saldoAFavor: fav,
      movimientosConciliacion: mov,
      diferenciaReal: dif,
      kpi: kpiAvg,
    };
  }, [mesData.total, displayedRows, selectedContralor, selectedSociedad, externalSociedadIds, externalContralores, searchTerm]);

  // Manejo de ordenamiento
  const handleSort = (field: keyof IvaContralorMesRow) => {
    if (sortField === field) {
      if (sortDirection === 'asc') setSortDirection('desc');
      else {
        setSortField(null);
        setSortDirection('asc');
      }
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  // Historial mensual de un contralor específico (Enero a Julio)
  const contralorHistorico = useMemo(() => {
    if (!inspectedContralor) return null;
    const monthsKeys: MesIvaKey[] = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio'];
    return monthsKeys.map((mKey) => {
      const mInfo = IVA_TABLERO_CONTRALOR_DATA[mKey];
      const row = mInfo.rows.find((r) => r.contralor === inspectedContralor);
      return {
        mesKey: mKey,
        mesLabel: mInfo.mesLabel,
        shortLabel: mInfo.shortLabel,
        row: row || null,
      };
    });
  }, [inspectedContralor]);

  return (
    <div className={`space-y-5 ${className}`} id="detalle-mensual-contralores">
      {/* ========================================================================= */}
      {/* 1. Barra de Encabezado y Botones Interactivos (Mes, Contralor, Sociedad)   */}
      {/* ========================================================================= */}
      <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-3 pb-3 border-b border-pink-100">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="text-sm sm:text-base font-black text-[#96004D] uppercase tracking-wide flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#D4006E]" />
              <span>2. Detalle mensual de contralores</span>
            </h4>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black uppercase bg-pink-100 text-[#96004D] border border-pink-200">
              <Calendar className="w-3 h-3" />
              Mes: {mesData.mesLabel}
            </span>
            {selectedContralor !== 'all' && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black uppercase bg-pink-100 text-[#96004D] border border-pink-200">
                <Users className="w-3 h-3" />
                {selectedContralor}
              </span>
            )}
            {selectedSociedad !== 'all' && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black uppercase bg-pink-100 text-[#96004D] border border-pink-200">
                <Building2 className="w-3 h-3" />
                Sociedad {selectedSociedad}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Conciliación y supervisión mensual de IVA por Contralor responsable (Enero - Julio 2026)
          </p>
        </div>

        {/* Botones Interactivos: Mes, Contralor, Sociedad y Unidad */}
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Botón desplegable Mes */}
          <div className="relative" ref={mesDropdownRef}>
            <button
              type="button"
              onClick={() => {
                setIsMesDropdownOpen(!isMesDropdownOpen);
                setIsContralorDropdownOpen(false);
                setIsSociedadDropdownOpen(false);
              }}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white text-[#8A185B] font-bold text-xs shadow-xs border-2 border-pink-300 hover:bg-pink-50 transition-all cursor-pointer"
            >
              <Calendar className="w-3.5 h-3.5 text-[#8A185B]" />
              <span className="uppercase tracking-wider">MES: {mesData.mesLabel}</span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isMesDropdownOpen ? 'rotate-180' : ''}`} />
            </button>

            {isMesDropdownOpen && (
              <div className="absolute right-0 mt-2 w-64 bg-white rounded-xl shadow-2xl border-2 border-pink-200 py-1.5 z-50 animate-in fade-in zoom-in-95 duration-150">
                <div className="px-3 py-1.5 text-[10px] font-black uppercase tracking-wider text-pink-700 border-b border-pink-100 bg-pink-50/60">
                  Seleccionar Mes (2026)
                </div>
                <div className="max-h-72 overflow-y-auto divide-y divide-pink-50">
                  {IVA_MESES_LIST.map((m) => {
                    const isSelected = activeMes === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        disabled={m.disabled}
                        onClick={() => {
                          if (!m.disabled) {
                            handleSelectMes(m.id as MesIvaKey);
                          }
                        }}
                        className={`w-full text-left px-3.5 py-2 flex items-center justify-between text-xs transition-colors ${
                          m.disabled
                            ? 'opacity-40 cursor-not-allowed bg-slate-50 text-slate-400'
                            : isSelected
                            ? 'bg-pink-100 text-[#8A185B] font-black cursor-pointer'
                            : 'text-slate-700 hover:bg-pink-50/80 font-semibold cursor-pointer'
                        }`}
                      >
                        <div className="flex flex-col">
                          <span className="font-bold">{m.label}</span>
                          {m.subtitle ? <span className="text-[10px] text-slate-400 font-normal">{m.subtitle}</span> : null}
                        </div>
                        {isSelected && <Check className="w-4 h-4 text-[#8A185B] shrink-0" />}
                        {m.disabled && (
                          <span className="text-[9px] uppercase font-bold text-slate-400 bg-slate-200 px-1.5 py-0.5 rounded">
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

          {/* Botón desplegable Todos los Contralores */}
          <div className="relative" ref={contralorDropdownRef}>
            <button
              type="button"
              onClick={() => {
                setIsContralorDropdownOpen(!isContralorDropdownOpen);
                setIsMesDropdownOpen(false);
                setIsSociedadDropdownOpen(false);
              }}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white text-[#8A185B] font-bold text-xs shadow-xs border-2 border-pink-300 hover:bg-pink-50 transition-all cursor-pointer"
            >
              <Filter className="w-3.5 h-3.5 text-[#8A185B]" />
              <span className="uppercase">
                {selectedContralor === 'all' ? 'TODOS LOS CONTRALORES' : selectedContralor.toUpperCase()}
              </span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isContralorDropdownOpen ? 'rotate-180' : ''}`} />
            </button>

            {isContralorDropdownOpen && (
              <div className="absolute right-0 mt-2 w-64 bg-white rounded-xl shadow-2xl border-2 border-pink-200 py-1.5 z-50 animate-in fade-in zoom-in-95 duration-150">
                <div className="px-3 py-1.5 text-[10px] font-black uppercase tracking-wider text-pink-700 border-b border-pink-100 bg-pink-50/60">
                  Filtrar por Contralor
                </div>
                <div className="max-h-72 overflow-y-auto divide-y divide-pink-50">
                  <button
                    type="button"
                    onClick={() => handleSelectContralor('all')}
                    className={`w-full text-left px-3.5 py-2 flex items-center justify-between text-xs transition-colors cursor-pointer ${
                      selectedContralor === 'all'
                        ? 'bg-pink-100 text-[#8A185B] font-black'
                        : 'text-slate-700 hover:bg-pink-50/80 font-semibold'
                    }`}
                  >
                    <span>Todos los Contralores ({mesData.rows.length})</span>
                    {selectedContralor === 'all' && <Check className="w-4 h-4 text-[#8A185B] shrink-0" />}
                  </button>
                  {IVA_ALL_CONTRALORES.map((c) => {
                    const isPresentInMonth = mesData.rows.some((r) => r.contralor === c);
                    const isSelected = selectedContralor === c;
                    return (
                      <button
                        key={c}
                        type="button"
                        onClick={() => handleSelectContralor(c)}
                        className={`w-full text-left px-3.5 py-2 flex items-center justify-between text-xs transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-pink-100 text-[#8A185B] font-black'
                            : 'text-slate-700 hover:bg-pink-50/80 font-semibold'
                        } ${!isPresentInMonth ? 'opacity-50' : ''}`}
                      >
                        <div className="flex flex-col">
                          <span>{c}</span>
                          {!isPresentInMonth && (
                            <span className="text-[9px] text-slate-400">Sin sociedades en este mes</span>
                          )}
                        </div>
                        {isSelected && <Check className="w-4 h-4 text-[#8A185B] shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Botón desplegable Sociedad */}
          <div className="relative" ref={sociedadDropdownRef}>
            <button
              type="button"
              onClick={() => {
                setIsSociedadDropdownOpen(!isSociedadDropdownOpen);
                setIsMesDropdownOpen(false);
                setIsContralorDropdownOpen(false);
              }}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white text-[#8A185B] font-bold text-xs shadow-xs border-2 border-pink-300 hover:bg-pink-50 transition-all cursor-pointer"
            >
              <Building2 className="w-3.5 h-3.5 text-[#8A185B]" />
              <span className="uppercase">
                {selectedSociedad === 'all' ? 'TODAS LAS SOCIEDADES' : `SOCIEDAD ${selectedSociedad}`}
              </span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isSociedadDropdownOpen ? 'rotate-180' : ''}`} />
            </button>

            {isSociedadDropdownOpen && (
              <div className="absolute right-0 mt-2 w-72 bg-white rounded-xl shadow-2xl border-2 border-pink-200 py-1.5 z-50 animate-in fade-in zoom-in-95 duration-150">
                <div className="px-3 py-1.5 text-[10px] font-black uppercase tracking-wider text-pink-700 border-b border-pink-100 bg-pink-50/60">
                  Filtrar por Sociedad ({ALL_SOCIEDADES_KEYS.length})
                </div>
                <div className="max-h-72 overflow-y-auto divide-y divide-pink-50">
                  <button
                    type="button"
                    onClick={() => handleSelectSociedad('all')}
                    className={`w-full text-left px-3.5 py-2 flex items-center justify-between text-xs transition-colors cursor-pointer ${
                      selectedSociedad === 'all'
                        ? 'bg-pink-100 text-[#8A185B] font-black'
                        : 'text-slate-700 hover:bg-pink-50/80 font-semibold'
                    }`}
                  >
                    <span>Todas las Sociedades ({ALL_SOCIEDADES_KEYS.length})</span>
                    {selectedSociedad === 'all' && <Check className="w-4 h-4 text-[#8A185B] shrink-0" />}
                  </button>
                  {ALL_SOCIEDADES_KEYS.map((soc) => {
                    const cName = SOCIEDAD_TO_CONTRALOR_MAP[soc];
                    const isSelected = selectedSociedad === soc;
                    return (
                      <button
                        key={soc}
                        type="button"
                        onClick={() => handleSelectSociedad(soc)}
                        className={`w-full text-left px-3.5 py-2 flex items-center justify-between text-xs transition-colors cursor-pointer ${
                          isSelected
                            ? 'bg-pink-100 text-[#8A185B] font-black'
                            : 'text-slate-700 hover:bg-pink-50/80 font-semibold'
                        }`}
                      >
                        <div className="flex flex-col">
                          <span className="font-bold">Sociedad {soc}</span>
                          <span className="text-[10px] text-slate-400 font-normal">Contralor: {cName}</span>
                        </div>
                        {isSelected && <Check className="w-4 h-4 text-[#8A185B] shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Toggle de Unidad Monetaria: Miles (K) / Pesos exactos ($) */}
          <CurrencyUnitToggle size="sm" />
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 2. Resumen Ejecutivo: Sociedades y KPI Promedio (conservados según solicitud) */}
      {/* ========================================================================= */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-xl">
        {/* Etiqueta / Tarjeta 1: No. Sociedades */}
        <div className="bg-white rounded-xl p-4 border-2 border-pink-100 shadow-xs flex flex-col justify-between hover:border-pink-300 transition-colors">
          <div className="flex items-center justify-between text-slate-500 mb-1.5">
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-600">Sociedades</span>
            <div className="w-8 h-8 rounded-lg bg-pink-50 flex items-center justify-center">
              <Building2 className="w-4 h-4 text-[#8A185B]" />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-black text-slate-900">
            {currentTotal.noSociedades}
          </div>
          <span className="text-[11px] text-slate-400 font-medium mt-1">A cargo en {mesData.mesLabel}</span>
        </div>

        {/* Etiqueta / Tarjeta 2: KPI Promedio */}
        <div className="bg-white rounded-xl p-4 border-2 border-pink-200 shadow-xs flex flex-col justify-between hover:border-pink-300 transition-colors">
          <div className="flex items-center justify-between text-slate-500 mb-1.5">
            <span className="text-[11px] font-black uppercase tracking-wider text-slate-600">KPI Promedio</span>
            <div className="w-8 h-8 rounded-lg bg-emerald-50 flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-2xl sm:text-3xl font-black text-slate-900 font-mono">
              {formatKpi(currentTotal.kpi)}
            </span>
            {(() => {
              const badge = getKpiBadge(currentTotal.kpi);
              return (
                <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold border ${badge.bg}`}>
                  {badge.label}
                </span>
              );
            })()}
          </div>
          <span className="text-[11px] text-slate-400 font-medium mt-1">Meta ≥ 3.0</span>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 3. Tabla Principal Interactiva por Contralor                              */}
      {/* ========================================================================= */}
      <div className="bg-white rounded-2xl border-2 border-[#8A185B]/30 shadow-md overflow-hidden">
        {/* Barra superior de herramientas de la tabla */}
        <div className="px-5 py-3.5 bg-pink-50/60 border-b border-pink-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-2.5 h-2.5 rounded-full bg-[#E86C1D]" />
            <h4 className="text-sm font-black text-[#8A185B] uppercase tracking-wide">
              Detalle Mensual: {mesData.mesLabel.toUpperCase()} 2026 ({displayedRows.length} Contralores)
            </h4>
          </div>

          <div className="flex items-center gap-3">
            {/* Input de búsqueda */}
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscar contralor..."
                className="pl-8 pr-3 py-1.5 text-xs bg-white border border-pink-200 rounded-lg text-slate-700 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#8A185B] w-48 shadow-2xs"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  ×
                </button>
              )}
            </div>

            {/* Reset de filtros */}
            {(selectedContralor !== 'all' || selectedSociedad !== 'all' || searchTerm) && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-bold text-pink-700 bg-pink-100/70 hover:bg-pink-200 border border-pink-300 transition-colors cursor-pointer"
                title="Limpiar filtros"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Restablecer</span>
              </button>
            )}
          </div>
        </div>

        {/* Tabla institucional Liverpool */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm font-sans">
            {/* Encabezado oficial */}
            <thead>
              <tr className="bg-[#8A185B] text-white uppercase text-[11px] sm:text-xs font-black tracking-wider border-b-2 border-[#E86C1D]">
                <th
                  scope="col"
                  onClick={() => handleSort('contralor')}
                  className="py-3 px-4 text-left cursor-pointer hover:bg-[#7D1A56] transition-colors border-r border-pink-400/30 min-w-[200px]"
                >
                  <div className="flex items-center justify-between">
                    <span>Contralor</span>
                    <ArrowUpDown className="w-3.5 h-3.5 text-pink-200 opacity-70" />
                  </div>
                </th>
                <th
                  scope="col"
                  onClick={() => handleSort('noSociedades')}
                  className="py-3 px-3 text-center cursor-pointer hover:bg-[#7D1A56] transition-colors border-r border-pink-400/30 whitespace-nowrap"
                >
                  <div className="flex items-center justify-center gap-1">
                    <span>No Sociedades a cargo</span>
                    <ArrowUpDown className="w-3 h-3 text-pink-200 opacity-70" />
                  </div>
                </th>
                <th
                  scope="col"
                  onClick={() => handleSort('ivaImportaciones')}
                  className="py-3 px-3 text-right cursor-pointer hover:bg-[#7D1A56] transition-colors border-r border-pink-400/30 whitespace-nowrap"
                >
                  <div className="flex items-center justify-end gap-1">
                    <span>IVA importaciones</span>
                    <ArrowUpDown className="w-3 h-3 text-pink-200 opacity-70" />
                  </div>
                </th>
                <th
                  scope="col"
                  onClick={() => handleSort('ivaRedencionMonederos')}
                  className="py-3 px-3 text-right cursor-pointer hover:bg-[#7D1A56] transition-colors border-r border-pink-400/30 whitespace-nowrap"
                >
                  <div className="flex items-center justify-end gap-1">
                    <span>IVA redención monederos</span>
                    <ArrowUpDown className="w-3 h-3 text-pink-200 opacity-70" />
                  </div>
                </th>
                <th
                  scope="col"
                  onClick={() => handleSort('saldoAFavor')}
                  className="py-3 px-3 text-right cursor-pointer hover:bg-[#7D1A56] transition-colors border-r border-pink-400/30 whitespace-nowrap"
                >
                  <div className="flex items-center justify-end gap-1">
                    <span>Saldo a favor</span>
                    <ArrowUpDown className="w-3 h-3 text-pink-200 opacity-70" />
                  </div>
                </th>
                <th
                  scope="col"
                  onClick={() => handleSort('movimientosConciliacion')}
                  className="py-3 px-3 text-right cursor-pointer hover:bg-[#7D1A56] transition-colors border-r border-pink-400/30 whitespace-nowrap"
                >
                  <div className="flex items-center justify-end gap-1">
                    <span>Movimientos en Conciliación</span>
                    <ArrowUpDown className="w-3 h-3 text-pink-200 opacity-70" />
                  </div>
                </th>
                <th
                  scope="col"
                  onClick={() => handleSort('diferenciaReal')}
                  className="py-3 px-3 text-right cursor-pointer hover:bg-[#7D1A56] transition-colors border-r border-pink-400/30 whitespace-nowrap"
                >
                  <div className="flex items-center justify-end gap-1">
                    <span>Diferencia por Conciliar</span>
                    <ArrowUpDown className="w-3 h-3 text-pink-200 opacity-70" />
                  </div>
                </th>
                <th
                  scope="col"
                  onClick={() => handleSort('kpi')}
                  className="py-3 px-3 text-center cursor-pointer hover:bg-[#7D1A56] transition-colors whitespace-nowrap min-w-[90px]"
                >
                  <div className="flex items-center justify-center gap-1">
                    <span>KPI</span>
                    <ArrowUpDown className="w-3 h-3 text-pink-200 opacity-70" />
                  </div>
                </th>
              </tr>
            </thead>

            {/* Filas de contralores */}
            <tbody className="divide-y divide-pink-100">
              {displayedRows.map((row) => {
                const kpiBadge = getKpiBadge(row.kpi);
                const isSelected = selectedContralor === row.contralor;
                const resImp = formatCurrencyVal(row.ivaImportaciones, unit);
                const resMon = formatCurrencyVal(row.ivaRedencionMonederos, unit);
                const resFav = formatCurrencyVal(row.saldoAFavor, unit);
                const resMov = formatCurrencyVal(row.movimientosConciliacion, unit);
                const resDif = formatCurrencyVal(row.diferenciaReal, unit);

                return (
                  <tr
                    key={row.contralor}
                    className={`transition-colors hover:bg-pink-50/70 cursor-pointer ${
                      isSelected ? 'bg-pink-100/70 font-semibold' : 'bg-white'
                    }`}
                    onClick={() => {
                      if (selectedContralor === row.contralor) {
                        handleSelectContralor('all');
                      } else {
                        handleSelectContralor(row.contralor);
                      }
                    }}
                    title="Click para filtrar o ver evolución de este Contralor"
                  >
                    {/* Contralor */}
                    <td className="py-2.5 px-4 font-bold text-slate-900 border-r border-slate-100 flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-[#8A185B]" />
                        <span>{row.contralor}</span>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setInspectedContralor(row.contralor);
                        }}
                        className="text-[10px] font-bold text-[#8A185B] hover:text-[#B0005B] underline ml-2 opacity-80 hover:opacity-100 cursor-pointer"
                        title="Ver evolución histórica de Ene a Jul"
                      >
                        Historial
                      </button>
                    </td>

                    {/* No. Sociedades */}
                    <td className="py-2.5 px-3 text-center font-semibold text-slate-800 border-r border-slate-100">
                      {row.noSociedades}
                    </td>

                    {/* IVA Importaciones */}
                    <td className="py-2.5 px-3 text-right font-mono border-r border-slate-100">
                      <span className={resImp.isNegative ? 'text-red-600 font-bold' : 'text-slate-800'}>
                        {resImp.formatted}
                      </span>
                    </td>

                    {/* IVA Redención Monederos */}
                    <td className="py-2.5 px-3 text-right font-mono border-r border-slate-100">
                      <span className={resMon.isNegative ? 'text-red-600 font-bold' : 'text-slate-800'}>
                        {resMon.formatted}
                      </span>
                    </td>

                    {/* Saldo a Favor */}
                    <td className="py-2.5 px-3 text-right font-mono border-r border-slate-100">
                      <span className={resFav.isNegative ? 'text-red-600 font-bold' : 'text-slate-800'}>
                        {resFav.formatted}
                      </span>
                    </td>

                    {/* Movimientos en Conciliación */}
                    <td className="py-2.5 px-3 text-right font-mono border-r border-slate-100">
                      <span className={resMov.isNegative ? 'text-red-600 font-bold' : 'text-slate-800'}>
                        {resMov.formatted}
                      </span>
                    </td>

                    {/* Diferencia Real */}
                    <td className="py-2.5 px-3 text-right font-mono border-r border-slate-100">
                      <span className={resDif.isNegative ? 'text-red-600 font-bold' : 'text-slate-800'}>
                        {resDif.formatted}
                      </span>
                    </td>

                    {/* KPI */}
                    <td className="py-2.5 px-3 text-center">
                      <span
                        className={`inline-flex items-center justify-center px-2 py-0.5 rounded-md font-mono font-bold text-xs border ${kpiBadge.bg}`}
                      >
                        {formatKpi(row.kpi)}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>

            {/* Renglón TOTAL (Fondo rosa institucional idéntico a las imágenes oficiales) */}
            <tfoot>
              <tr className="bg-[#F8BBD0] text-slate-950 font-black text-xs sm:text-sm border-t-2 border-[#8A185B]">
                <td className="py-3 px-4 font-black uppercase text-slate-950 border-r border-pink-300">
                  {currentTotal.contralor}
                </td>
                <td className="py-3 px-3 text-center font-black text-slate-950 border-r border-pink-300">
                  {currentTotal.noSociedades}
                </td>
                {/* IVA Importaciones */}
                <td className="py-3 px-3 text-right font-mono font-black border-r border-pink-300">
                  {(() => {
                    const res = formatCurrencyVal(currentTotal.ivaImportaciones, unit);
                    return <span className={res.isNegative ? 'text-red-600 font-bold' : 'text-slate-950'}>{res.formatted}</span>;
                  })()}
                </td>
                {/* IVA Redención Monederos */}
                <td className="py-3 px-3 text-right font-mono font-black border-r border-pink-300">
                  {(() => {
                    const res = formatCurrencyVal(currentTotal.ivaRedencionMonederos, unit);
                    return <span className={res.isNegative ? 'text-red-600 font-bold' : 'text-slate-950'}>{res.formatted}</span>;
                  })()}
                </td>
                {/* Saldo a Favor */}
                <td className="py-3 px-3 text-right font-mono font-black border-r border-pink-300">
                  {(() => {
                    const res = formatCurrencyVal(currentTotal.saldoAFavor, unit);
                    return <span className={res.isNegative ? 'text-red-600 font-bold' : 'text-slate-950'}>{res.formatted}</span>;
                  })()}
                </td>
                {/* Movimientos en Conciliación */}
                <td className="py-3 px-3 text-right font-mono font-black border-r border-pink-300">
                  {(() => {
                    const res = formatCurrencyVal(currentTotal.movimientosConciliacion, unit);
                    return <span className={res.isNegative ? 'text-red-600 font-bold' : 'text-slate-950'}>{res.formatted}</span>;
                  })()}
                </td>
                {/* Diferencia Real */}
                <td className="py-3 px-3 text-right font-mono font-black border-r border-pink-300">
                  {(() => {
                    const res = formatCurrencyVal(currentTotal.diferenciaReal, unit);
                    return <span className={res.isNegative ? 'text-red-600 font-bold' : 'text-slate-950'}>{res.formatted}</span>;
                  })()}
                </td>
                {/* KPI Total */}
                <td className="py-3 px-3 text-center">
                  <span className="inline-flex items-center justify-center px-2.5 py-0.5 rounded-md font-mono font-black text-xs bg-[#8A185B] text-white shadow-2xs">
                    {formatKpi(currentTotal.kpi)}
                  </span>
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 4. Modal / Tarjeta de Evolución Histórica de un Contralor                  */}
      {/* ========================================================================= */}
      {inspectedContralor && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl border-2 border-pink-200 max-w-3xl w-full p-6 space-y-4 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between border-b border-pink-100 pb-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-pink-100 flex items-center justify-center text-[#8A185B] font-black">
                  <Users className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="text-lg font-black text-[#8A185B] uppercase">
                    Evolución Mensual: {inspectedContralor}
                  </h4>
                  <p className="text-xs text-slate-500">Histórico de Enero a Julio 2026</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setInspectedContralor(null)}
                className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center text-sm font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-[#8A185B] text-white font-black text-[11px] uppercase border-b-2 border-[#E86C1D]">
                    <th className="py-2.5 px-3">Mes</th>
                    <th className="py-2.5 px-3 text-center">Soc.</th>
                    <th className="py-2.5 px-3 text-right">IVA Importaciones</th>
                    <th className="py-2.5 px-3 text-right">IVA Monederos</th>
                    <th className="py-2.5 px-3 text-right">Saldo a Favor</th>
                    <th className="py-2.5 px-3 text-right">Movimientos</th>
                    <th className="py-2.5 px-3 text-right">Diferencia por Conciliar</th>
                    <th className="py-2.5 px-3 text-center">KPI</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-pink-100">
                  {contralorHistorico?.map((item) => {
                    const row = item.row;
                    if (!row) {
                      return (
                        <tr key={item.mesKey} className="text-slate-400 bg-slate-50/50">
                          <td className="py-2 px-3 font-bold">{item.mesLabel}</td>
                          <td colSpan={7} className="py-2 px-3 text-center italic text-[11px]">
                            Sin sociedades asignadas en este periodo
                          </td>
                        </tr>
                      );
                    }
                    const resImp = formatCurrencyVal(row.ivaImportaciones, unit);
                    const resMon = formatCurrencyVal(row.ivaRedencionMonederos, unit);
                    const resFav = formatCurrencyVal(row.saldoAFavor, unit);
                    const resMov = formatCurrencyVal(row.movimientosConciliacion, unit);
                    const resDif = formatCurrencyVal(row.diferenciaReal, unit);
                    const kpiBadge = getKpiBadge(row.kpi);

                    return (
                      <tr key={item.mesKey} className="hover:bg-pink-50/60">
                        <td className="py-2 px-3 font-bold text-slate-800">{item.mesLabel}</td>
                        <td className="py-2 px-3 text-center font-semibold text-slate-700">{row.noSociedades}</td>
                        <td className="py-2 px-3 text-right font-mono text-slate-700">{resImp.formatted}</td>
                        <td className={`py-2 px-3 text-right font-mono ${resMon.isNegative ? 'text-red-600 font-bold' : 'text-slate-700'}`}>
                          {resMon.formatted}
                        </td>
                        <td className="py-2 px-3 text-right font-mono text-slate-700">{resFav.formatted}</td>
                        <td className={`py-2 px-3 text-right font-mono ${resMov.isNegative ? 'text-red-600 font-bold' : 'text-slate-700'}`}>
                          {resMov.formatted}
                        </td>
                        <td className={`py-2 px-3 text-right font-mono ${resDif.isNegative ? 'text-red-600 font-bold' : 'text-slate-700'}`}>
                          {resDif.formatted}
                        </td>
                        <td className="py-2 px-3 text-center">
                          <span className={`inline-flex px-2 py-0.5 rounded text-[11px] font-mono font-bold border ${kpiBadge.bg}`}>
                            {formatKpi(row.kpi)}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setInspectedContralor(null)}
                className="px-4 py-2 bg-[#8A185B] hover:bg-[#7D1A56] text-white text-xs font-black rounded-xl shadow-md transition-colors cursor-pointer"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
