import React, { useState, useRef, useEffect, useMemo } from 'react';
import { ChevronDown, Check, Search, X } from 'lucide-react';

export interface MultiSelectOption {
  id: string;
  label: string;
  count?: number;
  disabled?: boolean;
}

interface MultiSelectFilterProps {
  id: string;
  title: string;
  allLabel: string;
  options: MultiSelectOption[];
  selected: string[];
  onChange: (selected: string[]) => void;
  enableSearch?: boolean;
  searchPlaceholder?: string;
  headerTitle?: string;
  showAllOptionInList?: boolean;
}

export const MultiSelectFilter: React.FC<MultiSelectFilterProps> = ({
  id,
  title,
  allLabel,
  options,
  selected,
  onChange,
  enableSearch = false,
  searchPlaceholder = 'Buscar...',
  headerTitle,
  showAllOptionInList,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  const isPeriodFilter = showAllOptionInList ?? (id.toLowerCase().includes('quarter') || title.toLowerCase().includes('periodo'));

  // Close when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  // Close on Escape key
  useEffect(() => {
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const filteredOptions = useMemo(() => {
    if (!enableSearch || !searchTerm.trim()) return options;
    const q = searchTerm.toLowerCase();
    return options.filter(o => o.label.toLowerCase().includes(q));
  }, [options, enableSearch, searchTerm]);

  const enabledOptions = useMemo(() => options.filter(o => !o.disabled), [options]);
  const optionIdSet = useMemo(() => new Set(options.map(o => o.id)), [options]);
  const activeSelected = useMemo(() => selected.filter(id => optionIdSet.has(id)), [selected, optionIdSet]);

  const isAllSelected = enabledOptions.length > 0 && enabledOptions.every(o => activeSelected.includes(o.id));
  const isNoneSelected = activeSelected.length === 0;

  const totalEnabledCount = useMemo(() => {
    return enabledOptions.reduce((acc, o) => acc + (o.count || 0), 0);
  }, [enabledOptions]);

  const handleSelectAll = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    onChange(enabledOptions.map(o => o.id));
  };

  const handleDeselectAll = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    onChange([]);
  };

  const handleToggleOption = (optionId: string) => {
    const opt = options.find(o => o.id === optionId);
    if (opt?.disabled) return;

    if (isPeriodFilter) {
      // Selección directa y fija (tipo botón de opción única)
      // Evita que se regrese a "Todos" por error al hacer clic
      onChange([optionId]);
      setIsOpen(false);
      return;
    }

    if (activeSelected.includes(optionId)) {
      const next = activeSelected.filter(id => id !== optionId);
      if (next.length === 0 && isPeriodFilter) {
        onChange(enabledOptions.map(o => o.id));
      } else {
        onChange(next);
      }
    } else {
      onChange([...activeSelected, optionId]);
    }
  };

  // Summarize current selection for display
  const triggerLabel = useMemo(() => {
    if (isAllSelected) {
      return allLabel;
    }
    if (isNoneSelected) {
      return 'Ninguna seleccionada';
    }
    if (activeSelected.length === 1) {
      const match = options.find(o => o.id === activeSelected[0]);
      return match ? match.label : activeSelected[0];
    }
    if (activeSelected.length === 2 && options.length <= 4) {
      const labels = activeSelected.map(id => {
        const match = options.find(o => o.id === id);
        return match ? match.label : id;
      });
      return labels.join(', ');
    }
    return `${activeSelected.length} seleccionados`;
  }, [isAllSelected, isNoneSelected, activeSelected, options, allLabel]);

  return (
    <div 
      ref={containerRef}
      className="bg-gradient-to-b from-[#8A185B] to-[#661144] rounded-2xl border border-pink-950/40 shadow-md border-t-4 border-t-[#E86C1D] p-3 flex flex-col justify-between relative transition-all"
    >
      <label 
        id={`${id}-label`}
        onClick={() => setIsOpen(!isOpen)}
        className="text-center font-serif text-xs font-black uppercase tracking-widest text-white block mb-2 cursor-pointer select-none drop-shadow-2xs"
      >
        {title}
      </label>

      <div className="relative">
        {/* Trigger Button */}
        <button
          type="button"
          id={id}
          aria-haspopup="listbox"
          aria-expanded={isOpen}
          aria-labelledby={`${id}-label`}
          onClick={() => setIsOpen(!isOpen)}
          className={`w-full text-xs font-bold px-3 py-2 rounded-xl border flex items-center justify-between cursor-pointer transition-all ${
            isOpen 
              ? 'bg-white border-[#E86C1D] ring-2 ring-[#E86C1D]/30 text-slate-900 shadow-sm' 
              : !isAllSelected && !isNoneSelected
                ? 'bg-white border-amber-300 text-slate-900 hover:bg-slate-50 shadow-2xs'
                : 'bg-white hover:bg-slate-50 border-white/70 text-slate-800 shadow-2xs'
          }`}
        >
          <span className="truncate pr-1 text-left text-xs font-bold leading-normal text-slate-900">
            {triggerLabel}
          </span>

          <div className="flex items-center gap-1.5 shrink-0 ml-1">
            {!isAllSelected && !isNoneSelected && (
              <span className="px-1.5 py-0.2 bg-[#8A185B] text-white rounded-full text-[10px] font-black shadow-2xs">
                {activeSelected.length}
              </span>
            )}
            <ChevronDown 
              className={`w-4 h-4 text-[#8A185B] transition-transform duration-200 ${
                isOpen ? 'rotate-180' : ''
              }`} 
            />
          </div>
        </button>

        {/* Floating Multi-Select Popover Menu */}
        {isOpen && (
          <div 
            className="absolute top-full left-0 right-0 sm:right-auto sm:min-w-[280px] mt-1.5 z-50 bg-white rounded-2xl border-2 border-pink-200 shadow-2xl p-3 animate-in fade-in zoom-in-95 duration-100"
            style={{ filter: 'drop-shadow(0 15px 25px rgba(138, 24, 91, 0.15))' }}
          >
            {/* Popover Header Banner */}
            <div className="bg-gradient-to-r from-[#8A185B] to-[#7D1A56] text-white px-3 py-2 rounded-xl mb-2 flex items-center justify-between shadow-xs">
              <span className="text-[11px] font-black uppercase tracking-wider">
                {headerTitle || `FILTRAR POR ${title}`}
              </span>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="text-white/80 hover:text-white p-0.5 rounded-md hover:bg-white/10 transition-colors cursor-pointer"
                title="Cerrar"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Quick Action Buttons for general filters */}
            {!isPeriodFilter && (
              <div className="flex items-center justify-between gap-2 pb-2 mb-2 border-b border-pink-100">
                <span className="text-[11px] font-bold text-slate-600">
                  Seleccionar
                </span>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={handleSelectAll}
                    className="px-2 py-1 text-[10px] font-black text-[#8A185B] bg-pink-100 hover:bg-pink-200/90 rounded-md transition-colors cursor-pointer"
                    title="Seleccionar todas las opciones"
                  >
                    Todos
                  </button>
                  <button
                    type="button"
                    onClick={handleDeselectAll}
                    className="px-2 py-1 text-[10px] font-bold text-slate-600 hover:text-rose-600 bg-slate-100 hover:bg-rose-50 rounded-md transition-colors cursor-pointer"
                    title="Deseleccionar todas las opciones"
                  >
                    Ninguno
                  </button>
                </div>
              </div>
            )}

            {/* Search Input for Long Lists (e.g. 49 Sociedades) */}
            {enableSearch && (
              <div className="relative mb-2">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={e => setSearchTerm(e.target.value)}
                  placeholder={searchPlaceholder}
                  className="w-full pl-7 pr-7 py-1.5 text-xs bg-slate-50 focus:bg-white rounded-lg border border-slate-200 text-slate-800 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-[#8A185B]"
                />
                {searchTerm && (
                  <button
                    type="button"
                    onClick={() => setSearchTerm('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            )}

            {/* "Todos los periodos (acumulado)" explicit row for period filter */}
            {isPeriodFilter && (
              <div className="mb-1.5 pb-1.5 border-b border-pink-100">
                <button
                  type="button"
                  onClick={() => {
                    onChange(enabledOptions.map(o => o.id));
                    setIsOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs transition-colors text-left cursor-pointer ${
                    isAllSelected
                      ? 'bg-pink-50/90 text-[#8A185B] font-black border border-pink-300 shadow-2xs'
                      : 'hover:bg-slate-50 text-slate-700 font-bold border border-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <div 
                      className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 border transition-all ${
                        isAllSelected
                          ? 'bg-[#8A185B] border-[#8A185B] text-white shadow-2xs ring-2 ring-pink-200'
                          : 'border-slate-300 bg-white hover:border-slate-400'
                      }`}
                    >
                      {isAllSelected && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
                    </div>
                    <span className="truncate">
                      {allLabel}
                    </span>
                  </div>
                  {totalEnabledCount > 0 && (
                    <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full shrink-0 ${
                      isAllSelected ? 'bg-pink-100 text-[#8A185B]' : 'bg-slate-100 text-slate-500'
                    }`}>
                      {totalEnabledCount.toLocaleString('es-MX')}
                    </span>
                  )}
                </button>
              </div>
            )}

            {/* Checkable Option Buttons */}
            <div className="max-h-56 overflow-y-auto space-y-1 pr-1 overscroll-contain">
              {filteredOptions.length === 0 ? (
                <div className="py-4 text-center text-xs text-slate-400 font-medium">
                  No se encontraron coincidencias
                </div>
              ) : (
                filteredOptions.map(option => {
                  const isChecked = isPeriodFilter 
                    ? (!isAllSelected && activeSelected.includes(option.id))
                    : activeSelected.includes(option.id);
                  const isDisabled = !!option.disabled;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      disabled={isDisabled}
                      onClick={() => !isDisabled && handleToggleOption(option.id)}
                      className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-xs transition-colors text-left ${
                        isDisabled
                          ? 'cursor-not-allowed bg-slate-100/90 hover:bg-slate-100/90 text-slate-800 border border-slate-300/80 select-none shadow-2xs'
                          : isChecked 
                            ? 'bg-pink-50/90 text-[#8A185B] font-black border border-pink-200 cursor-pointer shadow-2xs' 
                            : 'hover:bg-slate-50 text-slate-700 font-medium border border-transparent cursor-pointer'
                      }`}
                      title={isDisabled ? `${option.label} (Sin información en la base de datos - Inhabilitado)` : undefined}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <div 
                          className={`w-4 h-4 ${isPeriodFilter ? 'rounded-full' : 'rounded-md'} flex items-center justify-center shrink-0 border transition-all ${
                            isDisabled
                              ? 'border-slate-400 bg-slate-200/90 text-slate-600'
                              : isChecked 
                                ? 'bg-[#8A185B] border-[#8A185B] text-white shadow-2xs ring-2 ring-pink-200' 
                                : 'border-slate-300 bg-white hover:border-slate-400'
                          }`}
                        >
                          {isChecked && !isDisabled && (
                            isPeriodFilter 
                              ? <div className="w-1.5 h-1.5 rounded-full bg-white" />
                              : <Check className="w-3 h-3 stroke-[3]" />
                          )}
                          {isDisabled && <span className="w-1.5 h-0.5 bg-slate-500 rounded-full" />}
                        </div>
                        <span className={`truncate ${isDisabled ? 'font-black text-slate-800' : ''}`}>
                          {option.label}
                        </span>
                      </div>
                      {isDisabled ? (
                        <span className="text-[10px] font-black px-2 py-0.5 rounded-full shrink-0 bg-slate-200 text-slate-700 border border-slate-300 shadow-2xs tracking-wider">
                          SIN DATOS
                        </span>
                      ) : option.count !== undefined ? (
                        <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full shrink-0 ${
                          isChecked ? 'bg-pink-100 text-[#8A185B]' : 'bg-slate-100 text-slate-500'
                        }`}>
                          {option.count.toLocaleString('es-MX')}
                        </span>
                      ) : null}
                    </button>
                  );
                })
              )}
            </div>

            {/* Footer with Apply / Close Button */}
            <div className="pt-2 mt-2 border-t border-pink-100 flex items-center justify-end">
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="px-3.5 py-1 text-xs font-black text-white bg-gradient-to-r from-[#8A185B] to-[#7D1A56] hover:opacity-95 rounded-lg transition-opacity cursor-pointer shadow-2xs"
              >
                Listo
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
