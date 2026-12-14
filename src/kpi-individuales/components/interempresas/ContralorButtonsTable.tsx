import React, { useState, useMemo } from 'react';
import { IntercoRecord } from '../../types/interempresas';
import { SOCIEDADES_LIVERPOOL } from '../../data/interempresasData';
import { SlidersHorizontal, Users, Filter, CheckCircle2, AlertTriangle, AlertCircle, ChevronDown, ChevronUp } from 'lucide-react';
import { useCurrencyUnit } from '../../context/CurrencyUnitContext';
import { CurrencyUnitToggle } from '../CurrencyUnitToggle';
import { getKpiSemaforo } from '../../utils/kpiFormatters';

interface ContralorButtonsTableProps {
  records: IntercoRecord[];
  availableContraloresList?: string[];
}

export const ContralorButtonsTable: React.FC<ContralorButtonsTableProps> = ({
  records,
  availableContraloresList,
}) => {
  // Filtros dinámicos
  const [selectedAño, setSelectedAño] = useState<string>('todos');
  const [selectedPeriodo, setSelectedPeriodo] = useState<string>('todos');
  const [selectedClase, setSelectedClase] = useState<string>('todos');
  const [selectedAntiguedad, setSelectedAntiguedad] = useState<string>('todos');
  const [selectedContralor, setSelectedContralor] = useState<string>('todos');
  const [expandedContralor, setExpandedContralor] = useState<string | null>(null);

  // Lista única de contralores
  const CONTRALORES_LIVERPOOL = [
    {
      nombre: 'ELENA ORTIZ ALVAREZ',
      sociedades: [
        'EL PUERTO DE LIVERPOOL S.A.B. DE C.V.',
        'OPERADORA LIVERPOOL S.A. DE C.V.',
        'INMOBILIARIA LIVERPOOL S.A. DE C.V.',
      ],
      partidas: 61500,
      importe: 92181700,
      kpi: 2.8,
    },
    {
      nombre: 'SERGIO ALFREDO MEZA MEZA',
      sociedades: [
        'DISTRIBUIDORA LIVERPOOL S.A. DE C.V.',
        'BODEGAS LIVERPOOL S.A. DE C.V.',
      ],
      partidas: 21710,
      importe: 32430500,
      kpi: 2.7,
    },
    {
      nombre: 'ARMANDO HERNANDEZ PEÑA',
      sociedades: [
        'SUBURBIA S. DE R.L. DE C.V.',
        'LOGISTICA INTERNACIONAL LIVERPOOL S.A.',
      ],
      partidas: 11953,
      importe: 18917730,
      kpi: 2.5,
    },
    {
      nombre: 'GUSTAVO ESPINOZA SANCHEZ',
      sociedades: ['SERVICIOS COMERCIALES LIVERPOOL S.A.'],
      partidas: 3820,
      importe: 5120300,
      kpi: 2.9,
    },
  ];

  // Filtrado de contralores según el botón seleccionado
  const contraloresFiltrados = useMemo(() => {
    if (selectedContralor === 'todos') {
      return CONTRALORES_LIVERPOOL;
    }
    return CONTRALORES_LIVERPOOL.filter((c) => c.nombre === selectedContralor);
  }, [selectedContralor]);

  const { unit } = useCurrencyUnit();

  const formatMXN = (val: number) => {
    const abs = Math.abs(val);
    const scaled = unit === 'miles' ? Math.round(abs / 1000) : Math.round(abs);
    const formatted = new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: 'MXN',
      maximumFractionDigits: 0,
    }).format(scaled);
    return val < 0 ? `(${formatted})` : formatted;
  };

  const getSemaforoBadge = (kpi: number) => {
    if (kpi >= 2.8) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-black uppercase bg-emerald-100 text-emerald-800 border border-emerald-300">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
          Cumplido ({kpi.toFixed(1)})
        </span>
      );
    }
    if (kpi >= 2.4) {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-black uppercase bg-amber-100 text-amber-800 border border-amber-300">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
          Atención ({kpi.toFixed(1)})
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-black uppercase bg-rose-100 text-rose-800 border border-rose-300">
        <AlertCircle className="w-3.5 h-3.5 text-rose-600" />
        Crítico ({kpi.toFixed(1)})
      </span>
    );
  };

  return (
    <div className="bg-white rounded-2xl border-2 border-pink-200/80 shadow-sm overflow-hidden space-y-6 p-4 sm:p-6">
      {/* Título de la Sección 1 */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b-2 border-pink-100 pb-4">
        <div className="space-y-1">
          <span className="text-[11px] font-black uppercase tracking-wider text-[#D80075] flex items-center gap-1.5">
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#D80075]" />
            Sección 1 • KPI Interempresas
          </span>
          <h3 className="text-xl sm:text-2xl font-black text-slate-900 uppercase tracking-tight">
            Matriz de Evaluación por Contralor Responsable
          </h3>
          <p className="text-xs text-slate-500">
            Filtros interactivos por Año, Periodo, Clase de documento, Sociedad y Antigüedad de partidas abiertas
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <CurrencyUnitToggle size="sm" />
          <span className="px-3 py-1 bg-pink-50 text-[#8A185B] border border-pink-200 rounded-xl text-xs font-bold">
            Meta Corporativa: 3.0
          </span>
        </div>
      </div>

      {/* Barra de Filtros Dinámicos */}
      <div className="bg-[#FFF5F8] p-4 rounded-xl border border-pink-200/60 space-y-3">
        <div className="flex items-center justify-between text-xs font-black uppercase tracking-wider text-[#6E0C42]">
          <span className="flex items-center gap-1.5">
            <Filter className="w-3.5 h-3.5 text-[#D80075]" />
            Filtros Dinámicos del Reporte:
          </span>
          {(selectedAño !== 'todos' || selectedPeriodo !== 'todos' || selectedClase !== 'todos' || selectedAntiguedad !== 'todos' || selectedContralor !== 'todos') && (
            <button
              type="button"
              onClick={() => {
                setSelectedAño('todos');
                setSelectedPeriodo('todos');
                setSelectedClase('todos');
                setSelectedAntiguedad('todos');
                setSelectedContralor('todos');
              }}
              className="text-xs text-[#D80075] hover:underline cursor-pointer lowercase"
            >
              restablecer filtros
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
          {/* 1. Año */}
          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase text-slate-500">Año de Ejercicio</label>
            <select
              value={selectedAño}
              onChange={(e) => setSelectedAño(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-pink-200 bg-white font-bold text-slate-700 focus:border-[#8A185B] focus:outline-hidden"
            >
              <option value="todos">Año: Todos</option>
              <option value="2026">2026 (Vigente)</option>
              <option value="2025">2025 (Cierre)</option>
            </select>
          </div>

          {/* 2. Periodo */}
          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase text-slate-500">Periodo Contable</label>
            <select
              value={selectedPeriodo}
              onChange={(e) => setSelectedPeriodo(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-pink-200 bg-white font-bold text-slate-700 focus:border-[#8A185B] focus:outline-hidden"
            >
              <option value="todos">Periodo: Todos</option>
              <option value="Q2 2026 (Jun)">Q2 2026 (Corte Junio)</option>
              <option value="Q2 2026 (May)">Q2 2026 (Mayo)</option>
              <option value="Q1 2026">Q1 2026</option>
            </select>
          </div>

          {/* 3. Clase de Documento */}
          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase text-slate-500">Clase de Documento</label>
            <select
              value={selectedClase}
              onChange={(e) => setSelectedClase(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-pink-200 bg-white font-bold text-slate-700 focus:border-[#8A185B] focus:outline-hidden"
            >
              <option value="todos">Clase: Todas</option>
              <option value="AB">AB - Póliza General</option>
              <option value="KR">KR - Factura Proveedor</option>
              <option value="KG">KG - Nota de Crédito</option>
              <option value="SA">SA - Asiento Manual</option>
              <option value="ZI">ZI - Interempresas SAP</option>
            </select>
          </div>

          {/* 4. Antigüedad */}
          <div className="space-y-1">
            <label className="text-[10px] font-bold uppercase text-slate-500">Rango de Antigüedad</label>
            <select
              value={selectedAntiguedad}
              onChange={(e) => setSelectedAntiguedad(e.target.value)}
              className="w-full px-2.5 py-1.5 rounded-lg border border-pink-200 bg-white font-bold text-slate-700 focus:border-[#8A185B] focus:outline-hidden"
            >
              <option value="todos">Antigüedad: Todos los Rangos</option>
              <option value="<30">&lt; 30 días (Normal)</option>
              <option value="31-60">31-60 días</option>
              <option value="61-90">61-90 días (Vencido)</option>
              <option value=">90">&gt; 90 días (Crítico)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Botones de Selección Rápida por Contralor */}
      <div className="space-y-2">
        <span className="text-[11px] font-black uppercase text-slate-600 tracking-wider">
          Seleccionar Contralor:
        </span>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSelectedContralor('todos')}
            className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all cursor-pointer border ${
              selectedContralor === 'todos'
                ? 'bg-[#8A185B] text-white border-[#8A185B] shadow-xs'
                : 'bg-white text-slate-700 border-slate-200 hover:border-[#8A185B]'
            }`}
          >
            Todos ({CONTRALORES_LIVERPOOL.length})
          </button>

          {CONTRALORES_LIVERPOOL.map((c) => (
            <button
              key={c.nombre}
              type="button"
              onClick={() => setSelectedContralor(c.nombre)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-black transition-all cursor-pointer border ${
                selectedContralor === c.nombre
                  ? 'bg-[#8A185B] text-white border-[#8A185B] shadow-xs'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-[#8A185B]'
              }`}
            >
              <span>{c.nombre}</span>
              <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono ${
                selectedContralor === c.nombre ? 'bg-white/20 text-white' : 'bg-pink-100 text-[#8A185B]'
              }`}>
                {c.partidas.toLocaleString('es-MX')}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Tabla Principal de Contralores con Semáforos y Detalle */}
      <div className="rounded-xl border-2 border-pink-200/80 overflow-hidden shadow-xs">
        <table className="w-full text-left text-xs sm:text-sm">
          <thead>
            <tr className="bg-[#8A185B] text-white font-black uppercase text-xs border-b-2 border-[#E86C1D]">
              <th className="py-3 px-4">Contralor Responsable</th>
              <th className="py-3 px-3 text-center">Sociedades</th>
              <th className="py-3 px-3 text-right">Total Partidas</th>
              <th className="py-3 px-3 text-right">Importe Total (MXN)</th>
              <th className="py-3 px-3 text-center">Calificación KPI</th>
              <th className="py-3 px-3 text-center">Semáforo</th>
              <th className="py-3 px-3 text-center">Detalle</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-pink-100 bg-white">
            {contraloresFiltrados.map((c) => {
              const isExpanded = expandedContralor === c.nombre;

              return (
                <React.Fragment key={c.nombre}>
                  <tr className="hover:bg-pink-50/50 transition-colors">
                    <td className="py-3 px-4 font-black text-slate-900">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded-lg bg-pink-100 text-[#8A185B] flex items-center justify-center font-bold text-xs shrink-0">
                          {c.nombre.charAt(0)}
                        </div>
                        <span>{c.nombre}</span>
                      </div>
                    </td>
                    <td className="py-3 px-3 text-center font-bold text-slate-700">
                      {c.sociedades.length} filiales
                    </td>
                    <td className="py-3 px-3 text-right font-mono font-bold text-slate-900">
                      {c.partidas.toLocaleString('es-MX')}
                    </td>
                    <td className={`py-3 px-3 text-right font-mono font-bold ${
                      c.importe < 0 ? 'text-red-600' : 'text-slate-900'
                    }`}>
                      {formatMXN(c.importe)}
                    </td>
                    <td
                      className={`py-3 px-3 text-center font-mono tabular-nums font-bold ${
                        getKpiSemaforo(c.kpi).bg
                      } ${getKpiSemaforo(c.kpi).text}`}
                    >
                      {getKpiSemaforo(c.kpi).formatted}
                    </td>
                    <td className="py-3 px-3 text-center">
                      {getSemaforoBadge(c.kpi)}
                    </td>
                    <td className="py-3 px-3 text-center">
                      <button
                        type="button"
                        onClick={() => setExpandedContralor(isExpanded ? null : c.nombre)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold text-[#8A185B] hover:bg-pink-100 transition-colors cursor-pointer"
                      >
                        <span>{isExpanded ? 'Ocultar' : 'Ver'}</span>
                        {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      </button>
                    </td>
                  </tr>

                  {/* Fila desplegable con las sociedades a cargo */}
                  {isExpanded && (
                    <tr className="bg-pink-50/40">
                      <td colSpan={7} className="p-4 border-t border-b border-pink-200">
                        <div className="space-y-2">
                          <p className="font-bold text-xs text-[#8A185B] uppercase">
                            Sociedades a cargo de {c.nombre}:
                          </p>
                          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                            {c.sociedades.map((socNombre) => {
                              const socData = SOCIEDADES_LIVERPOOL.find((s) => s.nombre === socNombre);
                              return (
                                <div key={socNombre} className="bg-white p-3 rounded-lg border border-pink-200 text-xs space-y-1">
                                  <p className="font-black text-slate-900">{socNombre}</p>
                                  <div className="flex justify-between text-slate-500 font-mono">
                                    <span>{socData?.partidasBase.toLocaleString('es-MX')} partidas</span>
                                    <span>{formatMXN(socData?.importeBase || 0)}</span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
