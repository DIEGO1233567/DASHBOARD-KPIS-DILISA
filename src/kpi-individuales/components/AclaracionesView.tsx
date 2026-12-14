import React, { useState, useMemo } from 'react';
import {
  RUBROS_ACLARACIONES_DATA,
  RubroAclaracionItem,
  ContralorEvaluacion,
} from '../data/aclaracionesData';
import {
  Search,
  ChevronDown,
  UserCheck,
  Award,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Clock,
  HelpCircle,
} from 'lucide-react';
import { PdfExportButton } from './PdfExportButton';

interface AclaracionesViewProps {
  onVolver?: () => void;
  onSelectRubroDirecto?: (rubroId: string) => void;
}

export const AclaracionesView: React.FC<AclaracionesViewProps> = () => {
  // Estado para los rubros abiertos / seleccionados (por defecto el primero abierto)
  const [expandedRubroIds, setExpandedRubroIds] = useState<string[]>([
    'rubro-cartera-credito',
  ]);
  const [searchQuery, setSearchQuery] = useState('');

  // Alternar apertura/cierre de un rubro (solo para rubros que no estén en proceso)
  const toggleRubro = (id: string, isEnProceso: boolean) => {
    if (isEnProceso) return;
    setExpandedRubroIds((prev) =>
      prev.includes(id) ? prev.filter((rId) => rId !== id) : [...prev, id]
    );
  };

  const handleExpandAll = () => {
    setExpandedRubroIds(
      RUBROS_ACLARACIONES_DATA.filter((r) => r.estatusRubro !== 'En Proceso').map((r) => r.id)
    );
  };

  const handleCollapseAll = () => {
    setExpandedRubroIds([]);
  };

  // Filtrado reactivo por término de búsqueda (nombre de rubro o nombre de contralor)
  const filteredRubros = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();

    return RUBROS_ACLARACIONES_DATA.map((rubro) => {
      const matchRubroName = rubro.nombre.toLowerCase().includes(q);
      const matchRubroDesc = rubro.descripcion.toLowerCase().includes(q);
      const matchingContralores = rubro.contralores.filter((c) => {
        const matchName = c.nombre.toLowerCase().includes(q);
        const matchArea = c.cargoOArea.toLowerCase().includes(q);
        const matchSoc = (c.sociedadesInfo || '').toLowerCase().includes(q);
        if (!q) return true;
        return matchName || matchArea || matchSoc || matchRubroName;
      });

      const isMatch = !q || matchRubroName || matchRubroDesc || matchingContralores.length > 0;

      return {
        ...rubro,
        isMatch,
        displayedContralores: matchingContralores,
      };
    }).filter((r) => r.isMatch);
  }, [searchQuery]);

  // Helper para insignias de semáforo de calificación
  const renderCalificacionBadge = (cal: number | string, estatus: string) => {
    if (typeof cal === 'string' || estatus === 'En Proceso') {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase tracking-wider bg-amber-50 text-amber-900 border border-amber-300 shadow-2xs">
          <Clock className="w-3.5 h-3.5 text-amber-600 animate-pulse" />
          <span>En Proceso</span>
        </span>
      );
    }

    const num = Number(cal);
    if (num >= 2.8) {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-emerald-50 text-emerald-800 border border-emerald-300 shadow-2xs">
          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
          <span>{num.toFixed(1)} • Sobresaliente</span>
        </span>
      );
    }
    if (num >= 2.4) {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-blue-50 text-blue-800 border border-blue-300 shadow-2xs">
          <Award className="w-3.5 h-3.5 text-blue-600" />
          <span>{num.toFixed(1)} • Satisfactorio</span>
        </span>
      );
    }
    if (num >= 2.0) {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-amber-50 text-amber-800 border border-amber-300 shadow-2xs">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-600" />
          <span>{num.toFixed(1)} • Regular</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-rose-50 text-rose-800 border border-rose-300 shadow-2xs">
        <AlertCircle className="w-3.5 h-3.5 text-rose-600" />
        <span>{num.toFixed(1)} • Atención</span>
      </span>
    );
  };

  return (
    <div id="modulo-aclaraciones-kpis" className="w-full max-w-7xl mx-auto px-3 sm:px-6 py-6 space-y-6 animate-in fade-in duration-200 font-sans">
      {/* ========================================================================= */}
      {/* ENCABEZADO LIMPIO CON FONDO BLANCO                                        */}
      {/* ========================================================================= */}
      <div className="bg-white rounded-2xl p-6 sm:p-7 border border-slate-200 shadow-xs relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-black tracking-wider uppercase bg-pink-50 text-[#8A185B] border border-pink-200 mb-2.5">
              <HelpCircle className="w-3.5 h-3.5 text-[#8A185B]" />
              <span>Módulo de Aclaraciones y Evaluaciones</span>
            </div>
            <h1 className="text-2xl sm:text-3xl md:text-4xl font-black tracking-tight font-serif text-[#8A185B]">
              Aclaraciones por Rubro KPI
            </h1>
            <p className="mt-1.5 text-xs sm:text-sm text-slate-600 max-w-2xl leading-relaxed">
              Despliegue de los rubros KPI. Al seleccionar un rubro evaluado se muestra el nombre de todos los contralores que aparecen en ese rubro con su respectiva calificación.
            </p>
          </div>

          <div className="flex items-center gap-2 self-start md:self-center">
            <PdfExportButton
              elementId="modulo-aclaraciones-kpis"
              title="ACLARACIONES POR RUBRO KPI"
              kpiSubtitle="Desglose de Contralores y Calificaciones"
              periodo="Evaluación Integral 2024"
              filename="Liverpool_Aclaraciones_KPIs_Direccion"
              variant="primary"
            />
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* BARRA DE BÚSQUEDA Y CONTROL EXPANDIR / COLAPSAR                          */}
      {/* ========================================================================= */}
      <div className="bg-white rounded-2xl p-4 sm:p-5 border border-slate-200 shadow-xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        {/* Input de Búsqueda */}
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar rubro (ej. IVA, Cartera, Proveedores) o contralor..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm font-medium focus:outline-none focus:ring-2 focus:ring-[#8A185B] focus:border-transparent transition-all placeholder:text-slate-400"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-400 hover:text-slate-600 bg-slate-100 px-2 py-0.5 rounded-full cursor-pointer"
            >
              Limpiar
            </button>
          )}
        </div>

        {/* Botones Expandir / Colapsar todos */}
        <div className="inline-flex items-center gap-2 shrink-0 justify-end">
          <button
            type="button"
            onClick={handleExpandAll}
            className="px-3.5 py-2 rounded-xl text-xs font-bold text-[#8A185B] hover:bg-pink-50 border border-pink-200 transition-all cursor-pointer"
            title="Abrir todos los rubros evaluados"
          >
            Expandir todos
          </button>
          <button
            type="button"
            onClick={handleCollapseAll}
            className="px-3.5 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 border border-slate-200 transition-all cursor-pointer"
            title="Cerrar todos los rubros"
          >
            Colapsar todos
          </button>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* LISTA DE RUBROS KPIS                                                      */}
      {/* ========================================================================= */}
      <div className="space-y-3.5">
        {filteredRubros.length === 0 ? (
          <div className="bg-white rounded-2xl p-10 text-center border-2 border-dashed border-slate-200">
            <HelpCircle className="w-10 h-10 text-slate-300 mx-auto mb-2" />
            <h3 className="text-sm font-black text-slate-700">No se encontraron resultados</h3>
            <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
              No hay rubros o contralores que coincidan con &ldquo;{searchQuery}&rdquo;.
            </p>
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="mt-3 px-4 py-2 rounded-xl text-xs font-black bg-[#8A185B] text-white hover:bg-[#7D1A56] transition-all cursor-pointer"
            >
              Restablecer búsqueda
            </button>
          </div>
        ) : (
          filteredRubros.map((rubro) => {
            const isEnProceso = rubro.estatusRubro === 'En Proceso' || rubro.contralores.length === 0;
            const isExpanded = !isEnProceso && expandedRubroIds.includes(rubro.id);
            const totalContralores = rubro.displayedContralores.length;

            return (
              <div
                key={rubro.id}
                className={`bg-white rounded-2xl border transition-all duration-200 overflow-hidden ${
                  isEnProceso
                    ? 'border-amber-200/90 shadow-2xs'
                    : isExpanded
                    ? 'border-pink-300 shadow-md ring-1 ring-pink-200'
                    : 'border-slate-200 shadow-2xs hover:border-pink-200 hover:shadow-xs'
                }`}
              >
                {/* ENCABEZADO DEL RUBRO */}
                <div
                  role={isEnProceso ? undefined : 'button'}
                  tabIndex={isEnProceso ? undefined : 0}
                  onClick={() => toggleRubro(rubro.id, isEnProceso)}
                  onKeyDown={(e) => {
                    if (!isEnProceso && (e.key === 'Enter' || e.key === ' ')) {
                      e.preventDefault();
                      toggleRubro(rubro.id, isEnProceso);
                    }
                  }}
                  className={`w-full text-left p-4 sm:p-5 flex items-center justify-between gap-4 transition-colors select-none ${
                    isEnProceso
                      ? 'cursor-default bg-white'
                      : 'cursor-pointer hover:bg-slate-50/80'
                  }`}
                  aria-expanded={isExpanded}
                >
                  {/* Lado izquierdo: Número, Título y Descripción */}
                  <div className="flex items-center gap-3.5 min-w-0 flex-1">
                    {/* Número secuencial del Rubro */}
                    <div
                      className={`w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center font-black text-sm shrink-0 shadow-2xs transition-transform ${
                        isEnProceso
                          ? 'bg-amber-100 text-amber-900 border border-amber-200'
                          : isExpanded
                          ? 'bg-[#8A185B] text-white scale-105'
                          : 'bg-pink-100 text-[#8A185B]'
                      }`}
                    >
                      {rubro.numero}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="text-sm sm:text-base font-black text-slate-900 tracking-tight font-serif uppercase">
                          {rubro.nombre}
                        </h2>
                      </div>

                      <p className="text-xs text-slate-500 font-medium truncate mt-0.5">
                        {rubro.descripcion}
                      </p>
                    </div>
                  </div>

                  {/* Lado derecho:
                      - Si está En Proceso: Muestra el cuadro amarillito que dice "En proceso" (sin desplegar contralores)
                      - Si está Evaluado: Muestra conteo de contralores y flecha para desplegar
                  */}
                  <div className="shrink-0">
                    {isEnProceso ? (
                      /* Cuadro amarillito que dice "En proceso" */
                      <div
                        id={`cuadro-en-proceso-${rubro.id}`}
                        className="inline-flex items-center gap-2 px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-amber-50 border-2 border-amber-300 text-amber-900 font-black text-xs sm:text-sm shadow-2xs"
                      >
                        <Clock className="w-4 h-4 text-amber-600 animate-pulse shrink-0" />
                        <span className="uppercase tracking-wide">En proceso</span>
                      </div>
                    ) : (
                      /* Desplegable interactivo para rubros con contralores evaluados */
                      <div className="flex items-center gap-3">
                        <div className="hidden sm:flex flex-col items-end text-right">
                          <span className="text-xs font-black text-slate-800 flex items-center gap-1">
                            <UserCheck className="w-3.5 h-3.5 text-[#8A185B]" />
                            {totalContralores} {totalContralores === 1 ? 'Contralor' : 'Contralores'}
                          </span>
                          <span className="text-[10px] text-slate-400 font-medium">
                            {isExpanded ? 'Clic para colapsar' : 'Clic para desplegar'}
                          </span>
                        </div>

                        <div
                          className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${
                            isExpanded
                              ? 'bg-[#8A185B] text-white rotate-180'
                              : 'bg-slate-100 text-slate-600 hover:bg-pink-100 hover:text-[#8A185B]'
                          }`}
                        >
                          <ChevronDown className="w-4 h-4" />
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* CONTENIDO DESPLEGABLE: CONTRALORES Y RESPECTIVA CALIFICACIÓN (SOLO SI NO ESTÁ EN PROCESO) */}
                {!isEnProceso && isExpanded && (
                  <div className="border-t border-pink-100 bg-pink-50/20 p-4 sm:p-6 animate-in slide-in-from-top-2 duration-150">
                    {/* Tabla de Contralores con su calificación */}
                    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-2xs">
                      <table className="w-full text-left border-collapse text-xs">
                        <thead>
                          <tr className="bg-gradient-to-r from-[#8A185B] to-[#7D1A56] text-white text-[11px] font-black uppercase tracking-wider">
                            <th scope="col" className="py-2.5 px-3.5">#</th>
                            <th scope="col" className="py-2.5 px-3.5">Nombre del Contralor</th>
                            <th scope="col" className="py-2.5 px-3.5">Área / Cargo</th>
                            <th scope="col" className="py-2.5 px-3.5">Sociedades / Cobertura</th>
                            <th scope="col" className="py-2.5 px-3.5 text-center">Calificación KPI</th>
                            <th scope="col" className="py-2.5 px-3.5">Criterio / Observación de Aclaración</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 font-sans">
                          {rubro.displayedContralores.map((contralor, idx) => (
                            <tr
                              key={contralor.id}
                              className="hover:bg-pink-50/40 transition-colors group"
                            >
                              {/* Índice */}
                              <td className="py-3 px-3.5 font-bold text-slate-400 group-hover:text-[#8A185B]">
                                {idx + 1}
                              </td>

                              {/* Nombre del Contralor */}
                              <td className="py-3 px-3.5">
                                <div className="flex items-center gap-2.5">
                                  <div className="w-7 h-7 rounded-full bg-pink-100 text-[#8A185B] font-black flex items-center justify-center text-[10px] shrink-0 border border-pink-200">
                                    {contralor.nombre
                                      .split(' ')
                                      .map((n) => n[0])
                                      .slice(0, 2)
                                      .join('')}
                                  </div>
                                  <span className="font-black text-slate-900 text-xs sm:text-sm tracking-tight block">
                                    {contralor.nombre}
                                  </span>
                                </div>
                              </td>

                              {/* Área / Cargo */}
                              <td className="py-3 px-3.5 font-semibold text-slate-700">
                                {contralor.cargoOArea}
                              </td>

                              {/* Sociedades */}
                              <td className="py-3 px-3.5 text-slate-600 max-w-xs">
                                <span className="inline-block px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-medium border border-slate-200">
                                  {contralor.sociedadesInfo || 'Consolidado institucional'}
                                </span>
                              </td>

                              {/* Calificación con semáforo */}
                              <td className="py-3 px-3.5 text-center">
                                {renderCalificacionBadge(contralor.calificacion, contralor.estatus)}
                              </td>

                              {/* Criterio / Observación */}
                              <td className="py-3 px-3.5 text-slate-600 max-w-sm">
                                <p className="text-[11px] leading-tight font-medium">
                                  {contralor.criterio}
                                </p>
                                {contralor.notasAclaracion && (
                                  <p className="text-[10px] text-slate-400 mt-0.5 italic">
                                    • {contralor.notasAclaracion}
                                  </p>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
