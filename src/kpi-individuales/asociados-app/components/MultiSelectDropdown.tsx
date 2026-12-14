import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Check, Search, X } from 'lucide-react';

export interface MultiSelectOption {
  value: string;
  label: string;
  badge?: string;
  hasData?: boolean;
}

interface MultiSelectDropdownProps {
  options: (string | MultiSelectOption)[];
  selectedValues: string[];
  onChange: (selected: string[]) => void;
  placeholder: string;
  allLabel?: string;
  searchable?: boolean;
  cardStyle?: boolean;
  cardTitle?: string;
  alignRight?: boolean;
}

export const MultiSelectDropdown: React.FC<MultiSelectDropdownProps> = ({
  options,
  selectedValues,
  onChange,
  placeholder,
  allLabel = 'Seleccionar todos',
  searchable = false,
  cardStyle = false,
  cardTitle,
  alignRight = false
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);

  const normalizedOptions: MultiSelectOption[] = options.map(opt =>
    typeof opt === 'string' ? { value: opt, label: opt } : opt
  );

  const filteredOptions = normalizedOptions.filter(opt =>
    opt.label.toLowerCase().includes(searchTerm.toLowerCase())
  );

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const isAllSelected = selectedValues.length === 0;

  const toggleOption = (val: string) => {
    if (selectedValues.includes(val)) {
      onChange(selectedValues.filter(v => v !== val));
    } else {
      onChange([...selectedValues, val]);
    }
  };

  const handleSelectAll = () => {
    onChange([]);
  };

  const getDisplayText = () => {
    if (isAllSelected) return placeholder;
    if (selectedValues.length === 1) {
      const found = normalizedOptions.find(o => o.value === selectedValues[0]);
      return found ? found.label : selectedValues[0];
    }
    return `${selectedValues.length} seleccionados`;
  };

  const dropdownTrigger = (
    <div className="relative w-full" ref={containerRef}>
      <button
        type="button"
        onClick={() => setIsOpen(prev => !prev)}
        className={`w-full flex items-center justify-between bg-white hover:bg-slate-50 border rounded-xl px-3.5 py-2 text-xs font-bold transition-all shadow-xs cursor-pointer text-left select-none ${
          cardStyle
            ? 'border-slate-200/90 text-slate-900'
            : !isAllSelected
            ? 'border-[#8A185B] text-[#8A185B] ring-1 ring-[#8A185B]/20 py-2.5'
            : 'border-slate-200/70 text-slate-900 py-2.5'
        }`}
      >
        <span className="truncate pr-1">{getDisplayText()}</span>
        <ChevronDown
          className={`w-4 h-4 text-[#8A185B] shrink-0 transition-transform duration-150 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div
          className={`absolute ${
            alignRight ? 'right-0' : 'left-0'
          } mt-1.5 bg-white rounded-2xl border-2 border-[#8A185B]/20 shadow-2xl z-50 overflow-hidden w-[280px] sm:w-[320px] max-w-[90vw] animate-in fade-in zoom-in-95 duration-150`}
        >
          {/* Header Banner */}
          <div className="bg-[#8A185B] text-white px-3.5 py-2.5 flex items-center justify-between select-none">
            <span className="font-serif font-black text-xs uppercase tracking-wider text-white truncate pr-2">
              {cardTitle ? `FILTRAR POR ${cardTitle}` : 'FILTRAR'}
            </span>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="text-white/80 hover:text-white p-0.5 rounded-md hover:bg-white/10 transition-colors cursor-pointer"
              title="Cerrar"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {searchable && normalizedOptions.length > 5 && (
            <div className="p-2 border-b border-[#FBCFE8] bg-pink-50/30">
              <div className="relative flex items-center">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 pointer-events-none" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Filtrar opciones..."
                  className="w-full bg-white border border-[#FBCFE8] rounded-lg pl-8 pr-6 py-1.5 text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:outline-hidden focus:border-[#8A185B]"
                />
                {searchTerm && (
                  <button
                    type="button"
                    onClick={() => setSearchTerm('')}
                    className="absolute right-2 text-slate-400 hover:text-slate-600 cursor-pointer"
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="max-h-60 overflow-y-auto p-1.5 space-y-0.5">
            {/* Option: All */}
            <button
              type="button"
              onClick={handleSelectAll}
              className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-bold transition-colors cursor-pointer text-left ${
                isAllSelected
                  ? 'bg-pink-50 text-[#8A185B]'
                  : 'text-slate-700 hover:bg-slate-50'
              }`}
            >
              <div
                className={`w-4 h-4 rounded flex items-center justify-center border transition-colors shrink-0 ${
                  isAllSelected
                    ? 'bg-[#8A185B] border-[#8A185B] text-white'
                    : 'border-slate-300 bg-white'
                }`}
              >
                {isAllSelected && <Check className="w-3 h-3 stroke-[3]" />}
              </div>
              <span className="truncate">{placeholder}</span>
            </button>

            <div className="border-t border-[#FBCFE8] my-1" />

            {filteredOptions.length === 0 ? (
              <div className="py-3 px-2 text-center text-xs text-slate-400">
                Sin coincidencias
              </div>
            ) : (
              filteredOptions.map((opt) => {
                const isSelected = selectedValues.includes(opt.value);
                const isEmpty = opt.hasData === false;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => toggleOption(opt.value)}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer text-left ${
                      isSelected
                        ? 'bg-pink-50/90 text-[#8A185B] font-bold'
                        : isEmpty
                        ? 'text-slate-400 hover:bg-slate-50'
                        : 'text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-4 h-4 rounded flex items-center justify-center border transition-colors shrink-0 ${
                          isSelected
                            ? 'bg-[#8A185B] border-[#8A185B] text-white'
                            : 'border-slate-300 bg-white'
                        }`}
                      >
                        {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                      </div>
                      <span className="truncate">{opt.label}</span>
                    </div>
                    {opt.badge && (
                      <span
                        className={`text-[10px] font-mono px-1.5 py-0.5 rounded shrink-0 ${
                          isEmpty
                            ? 'bg-slate-100 text-slate-400 font-medium'
                            : 'bg-pink-100/80 text-[#8A185B] font-bold border border-[#FBCFE8]'
                        }`}
                      >
                        {opt.badge}
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );

  if (cardStyle) {
    return (
      <div className="bg-gradient-to-b from-[#8A185B] to-[#75114C] rounded-2xl p-3.5 sm:p-4 border-t-[4px] border-t-[#E86C1D] shadow-sm hover:shadow-md transition-all flex flex-col justify-between min-h-[96px]">
        <div className="flex items-center justify-center relative mb-2">
          <span className="font-serif text-center text-xs sm:text-[13px] font-black uppercase tracking-wider text-white">
            {cardTitle || placeholder}
          </span>
          {!isAllSelected && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onChange([]);
              }}
              className="absolute right-0 text-[10px] text-pink-200 hover:text-white hover:underline font-bold cursor-pointer transition-colors"
              title="Limpiar filtro"
            >
              ({selectedValues.length}) ✕
            </button>
          )}
        </div>
        {dropdownTrigger}
      </div>
    );
  }

  return dropdownTrigger;
};
