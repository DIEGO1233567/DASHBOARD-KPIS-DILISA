import React, { useState, useRef, useEffect } from 'react';
import { cleanSociedadValue } from './FormattedAmount';
import { 
  Filter, 
  ChevronDown, 
  Check, 
  X, 
  Search, 
  RotateCcw, 
  Calendar, 
  Building2, 
  Briefcase, 
  UserCheck, 
  Clock, 
  Coins,
  Eye,
  EyeOff
} from 'lucide-react';

export interface GlobalFilterState {
  year: string;
  sociedades: string[];
  area: string;
  contralor: string;
  antiguedades: string[];
  inThousands: boolean;
  highlightNegatives: boolean;
}

interface ExecutiveFiltersBarProps {
  filters: GlobalFilterState;
  onChangeFilters: (newFilters: GlobalFilterState) => void;
  availableSociedades: string[];
  availableAreas: string[];
  availableContralores: string[];
  availableAntiguedades: string[];
  totalRecordsCount: number;
  filteredRecordsCount: number;
}

export const ExecutiveFiltersBar: React.FC<ExecutiveFiltersBarProps> = ({
  filters,
  onChangeFilters,
  availableSociedades,
  availableAreas,
  availableContralores,
  availableAntiguedades,
  totalRecordsCount,
  filteredRecordsCount,
}) => {
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  
  // Search terms for dropdowns
  const [sociedadSearch, setSociedadSearch] = useState('');
  const [areaSearch, setAreaSearch] = useState('');
  const [contralorSearch, setContralorSearch] = useState('');

  const containerRef = useRef<HTMLDivElement>(null);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpenDropdown(null);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const toggleDropdown = (key: string) => {
    setOpenDropdown(prev => prev === key ? null : key);
  };

  const hasActiveFilters = 
    filters.year !== '2024 (2Q)' ||
    filters.sociedades.length > 0 ||
    filters.area !== 'all' ||
    filters.contralor !== 'all' ||
    filters.antiguedades.length > 0;

  const resetFilters = () => {
    onChangeFilters({
      ...filters,
      year: '2024 (2Q)',
      sociedades: [],
      area: 'all',
      contralor: 'all',
      antiguedades: [],
    });
    setSociedadSearch('');
    setAreaSearch('');
    setContralorSearch('');
  };

  const toggleSociedad = (soc: string) => {
    const exists = filters.sociedades.includes(soc);
    const updated = exists 
      ? filters.sociedades.filter(s => s !== soc)
      : [...filters.sociedades, soc];
    onChangeFilters({ ...filters, sociedades: updated });
  };

  const selectAllSociedades = () => {
    onChangeFilters({ ...filters, sociedades: [] }); // Empty = all
  };

  const toggleAntiguedad = (ant: string) => {
    const exists = filters.antiguedades.includes(ant);
    const updated = exists 
      ? filters.antiguedades.filter(a => a !== ant)
      : [...filters.antiguedades, ant];
    onChangeFilters({ ...filters, antiguedades: updated });
  };

  const excludeMenor90 = () => {
    const withoutM90 = availableAntiguedades.filter(a => !a.toLowerCase().includes('90') || a.toLowerCase().includes('mayor'));
    onChangeFilters({ ...filters, antiguedades: withoutM90 });
  };

  const filteredSociedadesList = availableSociedades.filter(s => 
    s.toLowerCase().includes(sociedadSearch.toLowerCase())
  );

  const filteredAreasList = availableAreas.filter(a => 
    a.toLowerCase().includes(areaSearch.toLowerCase())
  );

  const filteredContraloresList = availableContralores.filter(c => 
    c.toLowerCase().includes(contralorSearch.toLowerCase())
  );

  return (
    <div ref={containerRef} className="bg-white rounded-2xl border border-pink-200/90 shadow-xs p-4 sm:p-5 space-y-4 relative">
      
      {/* Top Header of the Filter Section */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-pink-100 pb-3">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#4A082C] text-white flex items-center justify-center shadow-2xs">
            <Filter className="w-4 h-4 text-pink-200" />
          </div>
          <div>
            <h2 className="text-xs font-black text-[#4A082C] uppercase tracking-wider flex items-center gap-2">
              Filtros Ejecutivos del Tablero
              {hasActiveFilters && (
                <span className="bg-[#8A185B] text-white text-[10px] font-black px-2 py-0.5 rounded-full">
                  Filtros Activos
                </span>
              )}
            </h2>
            <p className="text-[11px] text-slate-500">
              Segmenta de forma sincronizada los 4 tableros por ejercicio, sociedad, área, contralor o antigüedad
            </p>
          </div>
        </div>

        {/* Global Controls: En miles ($k) & Negativos */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Toggle En miles */}
          <div className="inline-flex items-center bg-pink-50/80 p-0.5 rounded-xl border border-pink-200">
            <button
              onClick={() => onChangeFilters({ ...filters, inThousands: true })}
              className={`px-3 py-1.5 rounded-lg text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 ${
                filters.inThousands 
                  ? 'bg-[#4A082C] text-white shadow-2xs' 
                  : 'text-[#4A082C] hover:bg-pink-100/60'
              }`}
              title="Mostrar todos los importes divididos entre 1,000"
            >
              <Coins className="w-3.5 h-3.5 text-pink-300" />
              <span>En Miles ($k MXN)</span>
              {filters.inThousands && (
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
              )}
            </button>
            <button
              onClick={() => onChangeFilters({ ...filters, inThousands: false })}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                !filters.inThousands 
                  ? 'bg-white text-[#4A082C] shadow-2xs border border-pink-300' 
                  : 'text-slate-600 hover:text-slate-900'
              }`}
              title="Mostrar importes en pesos exactos"
            >
              Pesos ($)
            </button>
          </div>

          {/* Toggle Negativos */}
          <button
            onClick={() => onChangeFilters({ ...filters, highlightNegatives: !filters.highlightNegatives })}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${
              filters.highlightNegatives 
                ? 'bg-rose-50 text-rose-800 border-rose-200' 
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
            title="Alternar resaltado rojo en saldos negativos con paréntesis ( )"
          >
            {filters.highlightNegatives ? <Eye className="w-3.5 h-3.5 text-rose-600" /> : <EyeOff className="w-3.5 h-3.5" />}
            <span>( ) Negativos</span>
          </button>

          {/* Reset Filters */}
          {hasActiveFilters && (
            <button
              onClick={resetFilters}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold text-[#8A185B] hover:bg-pink-50 border border-pink-200 transition-colors cursor-pointer"
              title="Restablecer todos los filtros"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Limpiar</span>
            </button>
          )}
        </div>
      </div>

      {/* Grid of Card-based Filters matching the image */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        
        {/* CARD 1: AÑO / EJERCICIO */}
        <div className={`bg-white rounded-xl border p-2.5 transition-all relative ${
          filters.year !== '2024 (2Q)' ? 'border-2 border-[#8A185B] shadow-xs' : 'border-pink-200/90 hover:border-pink-300'
        }`}>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-black uppercase tracking-wider text-[#4A082C] flex items-center gap-1">
              <Calendar className="w-3 h-3 text-[#8A185B]" />
              AÑO / EJERCICIO
            </span>
          </div>
          <button
            onClick={() => toggleDropdown('year')}
            className="w-full flex items-center justify-between px-2.5 py-1.5 bg-[#FAF7F9] hover:bg-pink-50/60 border border-pink-200/80 rounded-lg text-xs font-bold text-[#4A082C] transition-colors cursor-pointer"
          >
            <span className="truncate">{filters.year}</span>
            <ChevronDown className="w-3.5 h-3.5 text-[#8A185B] shrink-0 ml-1 stroke-[2.5]" />
          </button>

          {openDropdown === 'year' && (
            <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-pink-200 rounded-xl shadow-xl z-40 p-1.5 text-xs">
              {['2024 (2Q)', '2024 (1Q)', '2023 (Cierre Anual)', 'Todos los ejercicios'].map(y => (
                <button
                  key={y}
                  onClick={() => {
                    onChangeFilters({ ...filters, year: y });
                    setOpenDropdown(null);
                  }}
                  className="w-full text-left px-2.5 py-1.5 hover:bg-pink-50 rounded-lg flex items-center justify-between font-semibold cursor-pointer text-slate-800"
                >
                  <span>{y}</span>
                  {filters.year === y && <Check className="w-3.5 h-3.5 text-[#8A185B]" />}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* CARD 2: SOCIEDAD */}
        <div className={`bg-white rounded-xl border p-2.5 transition-all relative ${
          filters.sociedades.length > 0 ? 'border-2 border-[#8A185B] shadow-xs' : 'border-pink-200/90 hover:border-pink-300'
        }`}>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-black uppercase tracking-wider text-[#4A082C] flex items-center gap-1">
              <Building2 className="w-3 h-3 text-[#8A185B]" />
              SOCIEDAD
            </span>
            <span className="text-[9px] font-bold text-[#8A185B] bg-pink-50 px-1.5 py-0.2 rounded font-mono">
              {filters.sociedades.length === 0 ? 'Todas (9)' : `${filters.sociedades.length} sel.`}
            </span>
          </div>
          <button
            onClick={() => toggleDropdown('sociedad')}
            className={`w-full flex items-center justify-between px-2.5 py-1.5 border rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              filters.sociedades.length > 0 
                ? 'bg-pink-50/70 border-pink-300 text-[#4A082C]' 
                : 'bg-[#FAF7F9] hover:bg-pink-50/60 border-pink-200/80 text-slate-700'
            }`}
          >
            <span className="truncate">
              {filters.sociedades.length === 0 
                ? 'Todas las Sociedades' 
                : filters.sociedades.length === 1 
                  ? cleanSociedadValue(filters.sociedades[0]) 
                  : `${filters.sociedades.length} seleccionadas`}
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-[#8A185B] shrink-0 ml-1 stroke-[2.5]" />
          </button>

          {openDropdown === 'sociedad' && (
            <div className="absolute left-0 top-full mt-1 w-64 bg-white border border-pink-200 rounded-xl shadow-xl z-40 p-2 text-xs">
              <div className="flex items-center gap-1.5 px-2 py-1 bg-slate-50 border border-pink-100 rounded-lg mb-2">
                <Search className="w-3.5 h-3.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Buscar sociedad..."
                  value={sociedadSearch}
                  onChange={e => setSociedadSearch(e.target.value)}
                  className="w-full bg-transparent text-xs focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between pb-1.5 border-b border-pink-100 text-[10px]">
                <button
                  onClick={selectAllSociedades}
                  className="font-bold text-[#8A185B] hover:underline cursor-pointer"
                >
                  Seleccionar Todas
                </button>
                <button
                  onClick={() => onChangeFilters({ ...filters, sociedades: [] })}
                  className="text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  Limpiar
                </button>
              </div>

              <div className="max-h-48 overflow-y-auto py-1 space-y-0.5">
                {filteredSociedadesList.map(soc => {
                  const isChecked = filters.sociedades.includes(soc);
                  return (
                    <label
                      key={soc}
                      className="flex items-center justify-between px-2 py-1.5 rounded-lg hover:bg-pink-50/60 cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleSociedad(soc)}
                          className="w-3.5 h-3.5 text-[#8A185B] border-pink-300 rounded focus:ring-[#8A185B] accent-[#8A185B]"
                        />
                        <span className={`font-mono ${isChecked ? 'font-bold text-[#4A082C]' : 'text-slate-700'}`}>
                          {cleanSociedadValue(soc)}
                        </span>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* CARD 3: ÁREA RESPONSABLE */}
        <div className={`bg-white rounded-xl border p-2.5 transition-all relative ${
          filters.area !== 'all' ? 'border-2 border-[#8A185B] shadow-xs' : 'border-pink-200/90 hover:border-pink-300'
        }`}>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-black uppercase tracking-wider text-[#4A082C] flex items-center gap-1">
              <Briefcase className="w-3 h-3 text-[#8A185B]" />
              ÁREA RESPONSABLE
            </span>
          </div>
          <button
            onClick={() => toggleDropdown('area')}
            className={`w-full flex items-center justify-between px-2.5 py-1.5 border rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              filters.area !== 'all' 
                ? 'bg-pink-50/70 border-pink-300 text-[#4A082C]' 
                : 'bg-[#FAF7F9] hover:bg-pink-50/60 border-pink-200/80 text-slate-700'
            }`}
          >
            <span className="truncate">
              {filters.area === 'all' ? 'Todas las Áreas' : filters.area}
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-[#8A185B] shrink-0 ml-1 stroke-[2.5]" />
          </button>

          {openDropdown === 'area' && (
            <div className="absolute left-0 top-full mt-1 w-60 bg-white border border-pink-200 rounded-xl shadow-xl z-40 p-2 text-xs">
              <div className="flex items-center gap-1.5 px-2 py-1 bg-slate-50 border border-pink-100 rounded-lg mb-2">
                <Search className="w-3.5 h-3.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Buscar área..."
                  value={areaSearch}
                  onChange={e => setAreaSearch(e.target.value)}
                  className="w-full bg-transparent text-xs focus:outline-none"
                />
              </div>

              <div className="space-y-0.5 max-h-48 overflow-y-auto">
                <button
                  onClick={() => {
                    onChangeFilters({ ...filters, area: 'all' });
                    setOpenDropdown(null);
                  }}
                  className="w-full text-left px-2.5 py-1.5 hover:bg-pink-50 rounded-lg flex items-center justify-between font-semibold cursor-pointer text-slate-800"
                >
                  <span>Todas las Áreas ({availableAreas.length})</span>
                  {filters.area === 'all' && <Check className="w-3.5 h-3.5 text-[#8A185B]" />}
                </button>
                {filteredAreasList.map(area => (
                  <button
                    key={area}
                    onClick={() => {
                      onChangeFilters({ ...filters, area });
                      setOpenDropdown(null);
                    }}
                    className="w-full text-left px-2.5 py-1.5 hover:bg-pink-50 rounded-lg flex items-center justify-between font-medium cursor-pointer text-slate-700"
                  >
                    <span>{area}</span>
                    {filters.area === area && <Check className="w-3.5 h-3.5 text-[#8A185B]" />}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* CARD 4: CONTRALOR */}
        <div className={`bg-white rounded-xl border p-2.5 transition-all relative ${
          filters.contralor !== 'all' ? 'border-2 border-[#8A185B] shadow-xs' : 'border-pink-200/90 hover:border-pink-300'
        }`}>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-black uppercase tracking-wider text-[#4A082C] flex items-center gap-1">
              <UserCheck className="w-3 h-3 text-[#8A185B]" />
              CONTRALOR
            </span>
          </div>
          <button
            onClick={() => toggleDropdown('contralor')}
            className={`w-full flex items-center justify-between px-2.5 py-1.5 border rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              filters.contralor !== 'all' 
                ? 'bg-pink-50/70 border-pink-300 text-[#4A082C]' 
                : 'bg-[#FAF7F9] hover:bg-pink-50/60 border-pink-200/80 text-slate-700'
            }`}
          >
            <span className="truncate">
              {filters.contralor === 'all' ? 'Todos los Contralores' : filters.contralor}
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-[#8A185B] shrink-0 ml-1 stroke-[2.5]" />
          </button>

          {openDropdown === 'contralor' && (
            <div className="absolute left-0 top-full mt-1 w-64 bg-white border border-pink-200 rounded-xl shadow-xl z-40 p-2 text-xs">
              <div className="flex items-center gap-1.5 px-2 py-1 bg-slate-50 border border-pink-100 rounded-lg mb-2">
                <Search className="w-3.5 h-3.5 text-slate-400" />
                <input
                  type="text"
                  placeholder="Buscar contralor..."
                  value={contralorSearch}
                  onChange={e => setContralorSearch(e.target.value)}
                  className="w-full bg-transparent text-xs focus:outline-none"
                />
              </div>

              <div className="space-y-0.5 max-h-48 overflow-y-auto">
                <button
                  onClick={() => {
                    onChangeFilters({ ...filters, contralor: 'all' });
                    setOpenDropdown(null);
                  }}
                  className="w-full text-left px-2.5 py-1.5 hover:bg-pink-50 rounded-lg flex items-center justify-between font-semibold cursor-pointer text-slate-800"
                >
                  <span>Todos los Contralores ({availableContralores.length})</span>
                  {filters.contralor === 'all' && <Check className="w-3.5 h-3.5 text-[#8A185B]" />}
                </button>
                {filteredContraloresList.map(c => (
                  <button
                    key={c}
                    onClick={() => {
                      onChangeFilters({ ...filters, contralor: c });
                      setOpenDropdown(null);
                    }}
                    className="w-full text-left px-2.5 py-1.5 hover:bg-pink-50 rounded-lg flex items-center justify-between font-medium cursor-pointer text-slate-700"
                  >
                    <span>{c}</span>
                    {filters.contralor === c && <Check className="w-3.5 h-3.5 text-[#8A185B]" />}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* CARD 5: ANTIGÜEDAD */}
        <div className={`bg-white rounded-xl border p-2.5 transition-all relative ${
          filters.antiguedades.length > 0 ? 'border-2 border-[#8A185B] shadow-xs' : 'border-pink-200/90 hover:border-pink-300'
        }`}>
          <div className="flex items-center justify-between mb-1.5">
            <span className="text-[10px] font-black uppercase tracking-wider text-[#4A082C] flex items-center gap-1">
              <Clock className="w-3 h-3 text-[#8A185B]" />
              ANTIGÜEDAD
            </span>
            {filters.antiguedades.length > 0 && (
              <span className="text-[9px] font-bold text-[#8A185B] bg-pink-50 px-1.5 py-0.2 rounded">
                {filters.antiguedades.length} tramos
              </span>
            )}
          </div>
          <button
            onClick={() => toggleDropdown('antiguedad')}
            className={`w-full flex items-center justify-between px-2.5 py-1.5 border rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              filters.antiguedades.length > 0 
                ? 'bg-pink-50/70 border-pink-300 text-[#4A082C]' 
                : 'bg-[#FAF7F9] hover:bg-pink-50/60 border-pink-200/80 text-slate-700'
            }`}
          >
            <span className="truncate">
              {filters.antiguedades.length === 0 
                ? 'Todos los Tramos' 
                : `${filters.antiguedades.length} tramos seleccionados`}
            </span>
            <ChevronDown className="w-3.5 h-3.5 text-[#8A185B] shrink-0 ml-1 stroke-[2.5]" />
          </button>

          {openDropdown === 'antiguedad' && (
            <div className="absolute right-0 top-full mt-1 w-64 bg-white border border-pink-200 rounded-xl shadow-xl z-40 p-2 text-xs">
              <div className="flex items-center justify-between pb-1.5 border-b border-pink-100 text-[10px]">
                <button
                  onClick={excludeMenor90}
                  className="font-bold text-[#8A185B] hover:underline cursor-pointer"
                >
                  Excluir &lt; 90 días
                </button>
                <button
                  onClick={() => onChangeFilters({ ...filters, antiguedades: [] })}
                  className="text-slate-500 hover:text-slate-800 cursor-pointer"
                >
                  Todos
                </button>
              </div>

              <div className="py-1 space-y-0.5">
                {['Menor a 90 días', 'Menor a 120 días', 'Menor a 180 días', 'Mayor a 180 días'].map(tramo => {
                  const isChecked = filters.antiguedades.includes(tramo);
                  return (
                    <label
                      key={tramo}
                      className="flex items-center justify-between px-2 py-1.5 rounded-lg hover:bg-pink-50/60 cursor-pointer"
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleAntiguedad(tramo)}
                          className="w-3.5 h-3.5 text-[#8A185B] border-pink-300 rounded focus:ring-[#8A185B] accent-[#8A185B]"
                        />
                        <span className={`text-xs ${isChecked ? 'font-bold text-[#4A082C]' : 'text-slate-700'}`}>
                          {tramo}
                        </span>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>
          )}
        </div>

      </div>

      {/* Active Filter Tags Strip */}
      {hasActiveFilters && (
        <div className="pt-2 border-t border-pink-100 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-[10px] font-black uppercase tracking-wider text-[#4A082C]">
              Filtros activos:
            </span>

            {filters.year !== '2024 (2Q)' && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-pink-100/70 border border-pink-300 rounded-md text-[11px] text-[#4A082C] font-bold">
                <span>Año: {filters.year}</span>
                <button 
                  onClick={() => onChangeFilters({ ...filters, year: '2024 (2Q)' })}
                  className="text-slate-400 hover:text-[#8A185B] cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {filters.sociedades.length > 0 && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-pink-100/70 border border-pink-300 rounded-md text-[11px] text-[#4A082C] font-bold">
                <span>Sociedades ({filters.sociedades.length}): {filters.sociedades.slice(0, 3).join(', ')}{filters.sociedades.length > 3 ? '...' : ''}</span>
                <button 
                  onClick={() => onChangeFilters({ ...filters, sociedades: [] })}
                  className="text-slate-400 hover:text-[#8A185B] cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {filters.area !== 'all' && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-pink-100/70 border border-pink-300 rounded-md text-[11px] text-[#4A082C] font-bold">
                <span>Área: {filters.area}</span>
                <button 
                  onClick={() => onChangeFilters({ ...filters, area: 'all' })}
                  className="text-slate-400 hover:text-[#8A185B] cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {filters.contralor !== 'all' && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-pink-100/70 border border-pink-300 rounded-md text-[11px] text-[#4A082C] font-bold">
                <span>Contralor: {filters.contralor}</span>
                <button 
                  onClick={() => onChangeFilters({ ...filters, contralor: 'all' })}
                  className="text-slate-400 hover:text-[#8A185B] cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}

            {filters.antiguedades.length > 0 && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-pink-100/70 border border-pink-300 rounded-md text-[11px] text-[#4A082C] font-bold">
                <span>Antigüedad: {filters.antiguedades.length} tramos</span>
                <button 
                  onClick={() => onChangeFilters({ ...filters, antiguedades: [] })}
                  className="text-slate-400 hover:text-[#8A185B] cursor-pointer"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            )}
          </div>

          <div className="text-[11px] text-slate-500 font-mono">
            {filteredRecordsCount.toLocaleString('es-MX')} de {totalRecordsCount.toLocaleString('es-MX')} registros ({filters.inThousands ? 'Cifras en miles $k' : 'Pesos exactos $'})
          </div>
        </div>
      )}
    </div>
  );
};
