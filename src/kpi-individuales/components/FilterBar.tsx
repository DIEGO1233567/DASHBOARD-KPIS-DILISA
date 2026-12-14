import React, { useState, useRef, useEffect } from 'react';
import { 
  Calendar, 
  X, 
  Filter, 
  ChevronDown,
  Check,
  Landmark
} from 'lucide-react';
import { FilterState } from '../types';

interface FilterBarProps {
  filters: FilterState;
  onFilterChange: (filters: FilterState) => void;
  availablePeriodos: string[];
  availableAreas?: string[];
  availableContralores?: string[];
  availableSociedades: string[];
  totalRecords: number;
  filteredCount: number;
  countsByPeriodo: Record<string, number>;
  countsByArea?: Record<string, number>;
  countsByContralor?: Record<string, number>;
  countsBySociedad: Record<string, number>;
}

export const FilterBar: React.FC<FilterBarProps> = ({
  filters,
  onFilterChange,
  availablePeriodos,
  availableSociedades,
  totalRecords,
  filteredCount: _filteredCount,
  countsByPeriodo,
  countsBySociedad,
}) => {
  const [openDropdown, setOpenDropdown] = useState<'periodo' | 'sociedad' | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setOpenDropdown(null);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handlePeriodoSelect = (val: string) => {
    onFilterChange({ ...filters, periodo: val });
    setOpenDropdown(null);
  };

  const handleSociedadSelect = (val: string) => {
    onFilterChange({ ...filters, sociedad: val });
    setOpenDropdown(null);
  };

  const clearAllFilters = () => {
    onFilterChange({
      periodo: '',
      areaResponsable: '',
      contralorResponsable: '',
      sociedad: '',
      busqueda: '',
      estatus: '',
      nivelRiesgo: '',
    });
    setOpenDropdown(null);
  };

  const hasActiveFilters = 
    Boolean(filters.periodo) || 
    Boolean(filters.areaResponsable) || 
    Boolean(filters.contralorResponsable) || 
    Boolean(filters.sociedad) || 
    Boolean(filters.busqueda) || 
    Boolean(filters.estatus) || 
    Boolean(filters.nivelRiesgo);

  return (
    <div className="bg-[#0b1f42] border-b border-[#06142a] py-3 px-4 sm:px-6 lg:px-8 shadow-md" ref={dropdownRef} id="filter-bar-container">
      <div className="max-w-7xl mx-auto flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
        
        {/* The 3 Core Filter Buttons */}
        <div className="flex items-center flex-wrap gap-2.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-sky-300 mr-1 uppercase tracking-wider">
            <Filter className="w-3.5 h-3.5 text-sky-400" />
            <span>Filtros:</span>
          </div>

          {/* 1. BOTÓN DESPLEGABLE DE PERIODO */}
          <div className="relative">
            <button
              onClick={() => setOpenDropdown(openDropdown === 'periodo' ? null : 'periodo')}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg border transition-all shadow-xs ${
                filters.periodo
                  ? 'bg-[#1d4ed8] border-white text-white ring-2 ring-sky-300 font-bold'
                  : 'bg-[#122e60] hover:bg-[#183d7d] border-[#1e4ba1]/60 text-slate-100'
              }`}
              id="btn-filtro-periodo"
            >
              <Calendar className={`w-4 h-4 ${filters.periodo ? 'text-white' : 'text-sky-300'}`} />
              <span>PERIODO{filters.periodo ? `: ${filters.periodo}` : ''}</span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${openDropdown === 'periodo' ? 'rotate-180' : 'opacity-70'}`} />
            </button>

            {openDropdown === 'periodo' && (
              <div className="absolute left-0 mt-1.5 w-64 bg-white rounded-xl shadow-xl border border-sky-200 py-1.5 z-40 animate-in fade-in zoom-in-95">
                <div className="px-3 py-1.5 text-xs font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100">
                  Desplegable: Periodo
                </div>
                <button
                  onClick={() => handlePeriodoSelect('')}
                  className={`w-full text-left px-3 py-2 text-xs sm:text-sm flex items-center justify-between hover:bg-sky-50 transition-colors ${
                    filters.periodo === '' ? 'font-bold text-blue-800 bg-sky-50' : 'text-slate-700'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    {filters.periodo === '' && <Check className="w-3.5 h-3.5 text-blue-700" />}
                    Todos los Periodos
                  </span>
                  <span className="text-xs bg-sky-100 text-blue-900 px-2 py-0.5 rounded-full font-medium">
                    {totalRecords}
                  </span>
                </button>
                <div className="border-t border-slate-100 my-1"></div>
                {availablePeriodos.map((per) => (
                  <button
                    key={per}
                    onClick={() => handlePeriodoSelect(per)}
                    className={`w-full text-left px-3 py-2 text-xs sm:text-sm flex items-center justify-between hover:bg-sky-50 transition-colors ${
                      filters.periodo === per ? 'font-bold text-blue-800 bg-sky-50' : 'text-slate-700'
                    }`}
                  >
                    <span className="flex items-center gap-2">
                      {filters.periodo === per && <Check className="w-3.5 h-3.5 text-blue-700" />}
                      {per}
                    </span>
                    <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full font-medium">
                      {countsByPeriodo[per] || 0}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* 2. BOTÓN DESPLEGABLE POR SOCIEDAD (Columna Concatenado) */}
          <div className="relative">
            <button
              onClick={() => setOpenDropdown(openDropdown === 'sociedad' ? null : 'sociedad')}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-semibold rounded-lg border transition-all shadow-xs ${
                filters.sociedad
                  ? 'bg-[#1d4ed8] border-white text-white ring-2 ring-sky-300 font-bold'
                  : 'bg-[#122e60] hover:bg-[#183d7d] border-[#1e4ba1]/60 text-slate-100'
              }`}
              id="btn-filtro-sociedad"
            >
              <Landmark className={`w-4 h-4 ${filters.sociedad ? 'text-white' : 'text-sky-300'}`} />
              <span>POR SOCIEDAD{filters.sociedad ? `: ${filters.sociedad}` : ''}</span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${openDropdown === 'sociedad' ? 'rotate-180' : 'opacity-70'}`} />
            </button>

            {openDropdown === 'sociedad' && (
              <div className="absolute left-0 mt-1.5 w-80 bg-white rounded-xl shadow-xl border border-sky-200 py-1.5 z-40 max-h-80 overflow-y-auto">
                <div className="px-3 py-1.5 text-xs font-bold text-slate-400 uppercase tracking-wider border-b border-slate-100">
                  Desplegable: Por Sociedad (Concatenado)
                </div>
                <button
                  onClick={() => handleSociedadSelect('')}
                  className={`w-full text-left px-3 py-2 text-xs sm:text-sm flex items-center justify-between hover:bg-sky-50 transition-colors ${
                    filters.sociedad === '' ? 'font-bold text-blue-900 bg-sky-50/60' : 'text-slate-700'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    {filters.sociedad === '' && <Check className="w-3.5 h-3.5 text-blue-700" />}
                    Todas las Sociedades
                  </span>
                  <span className="text-xs bg-sky-100 text-blue-900 px-2 py-0.5 rounded-full font-medium">
                    {totalRecords}
                  </span>
                </button>
                <div className="border-t border-slate-100 my-1"></div>
                {availableSociedades.map((soc) => (
                  <button
                    key={soc}
                    onClick={() => handleSociedadSelect(soc)}
                    className={`w-full text-left px-3 py-2 text-xs sm:text-sm flex items-center justify-between hover:bg-sky-50 transition-colors ${
                      filters.sociedad === soc ? 'font-bold text-blue-900 bg-sky-50/60' : 'text-slate-700'
                    }`}
                  >
                    <span className="flex items-center gap-2 truncate pr-2">
                      {filters.sociedad === soc && <Check className="w-3.5 h-3.5 text-blue-700 shrink-0" />}
                      <span className="truncate" title={soc}>{soc}</span>
                    </span>
                    <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full font-medium shrink-0">
                      {countsBySociedad[soc] || 0}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Quick Clear All */}
          {hasActiveFilters && (
            <button
              onClick={clearAllFilters}
              className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-lg border border-rose-200 transition-colors"
              id="btn-limpiar-filtros"
            >
              <X className="w-3.5 h-3.5" />
              Limpiar filtros
            </button>
          )}
        </div>

      </div>

      {/* Active Filter Badges Bar (if any active) */}
      {hasActiveFilters && (
        <div className="max-w-7xl mx-auto pt-2.5 flex items-center flex-wrap gap-2 text-xs">
          <span className="text-sky-300 font-medium">Filtros aplicados:</span>

          {filters.periodo && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-blue-100 text-blue-800 font-medium border border-blue-200">
              Periodo: {filters.periodo}
              <button onClick={() => onFilterChange({ ...filters, periodo: '' })} className="hover:text-blue-950">
                <X className="w-3 h-3" />
              </button>
            </span>
          )}

          {filters.areaResponsable && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-purple-100 text-purple-800 font-medium border border-purple-200">
              Área: {filters.areaResponsable}
              <button onClick={() => onFilterChange({ ...filters, areaResponsable: '' })} className="hover:text-purple-950">
                <X className="w-3 h-3" />
              </button>
            </span>
          )}

          {filters.contralorResponsable && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-amber-100 text-amber-800 font-medium border border-amber-200">
              Contralor: {filters.contralorResponsable}
              <button onClick={() => onFilterChange({ ...filters, contralorResponsable: '' })} className="hover:text-amber-950">
                <X className="w-3 h-3" />
              </button>
            </span>
          )}

          {filters.sociedad && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-sky-100 text-blue-900 font-medium border border-sky-200">
              Sociedad: {filters.sociedad}
              <button onClick={() => onFilterChange({ ...filters, sociedad: '' })} className="hover:text-blue-950">
                <X className="w-3 h-3" />
              </button>
            </span>
          )}

          {filters.busqueda && (
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-slate-200 text-slate-800 font-medium">
              Texto: &ldquo;{filters.busqueda}&rdquo;
              <button onClick={() => onFilterChange({ ...filters, busqueda: '' })} className="hover:text-slate-950">
                <X className="w-3 h-3" />
              </button>
            </span>
          )}
        </div>
      )}
    </div>
  );
};
