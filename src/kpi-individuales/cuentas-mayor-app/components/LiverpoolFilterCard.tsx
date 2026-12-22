import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, ChevronUp, Check, Search, X } from 'lucide-react';

export interface FilterOption {
  value: string;
  label: string;
  badge?: string;
  sublabel?: string;
}

export interface LiverpoolFilterCardProps {
  title: string;
  allLabel: string;
  allBadge?: string;
  options: FilterOption[];
  selected: string | string[];
  onChange: (value: any) => void;
  isMultiSelect?: boolean;
  enableSearch?: boolean;
  searchPlaceholder?: string;
  className?: string;
}

export const LiverpoolFilterCard: React.FC<LiverpoolFilterCardProps> = ({
  title,
  allLabel,
  allBadge,
  options,
  selected,
  onChange,
  isMultiSelect = false,
  enableSearch,
  searchPlaceholder = 'Buscar...',
  className = '',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const cardRef = useRef<HTMLDivElement>(null);

  // Close dropdown on click outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (cardRef.current && !cardRef.current.contains(event.target as Node)) {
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

  // Determine if "Todos" is active
  const isAllActive = isMultiSelect
    ? !Array.isArray(selected) || selected.length === 0 || selected.includes('all')
    : selected === 'all' || !selected;

  // Determine selected items set
  const selectedSet = new Set(
    isMultiSelect
      ? (Array.isArray(selected) ? selected : [])
      : [selected as string]
  );

  // Determine display label for trigger
  const getDisplayLabel = () => {
    if (isAllActive) {
      return allLabel;
    }
    if (!isMultiSelect) {
      const match = options.find(o => o.value === selected);
      return match ? match.label : allLabel;
    }
    // Multi-select display
    const count = Array.isArray(selected) ? selected.length : 0;
    if (count === 1) {
      const match = options.find(o => o.value === selected[0]);
      return match ? match.label : `1 seleccionado`;
    }
    return `${count} seleccionados`;
  };

  const handleSelectAll = () => {
    if (isMultiSelect) {
      onChange([]);
    } else {
      onChange('all');
      setIsOpen(false);
    }
  };

  const handleSelectOption = (optValue: string) => {
    if (!isMultiSelect) {
      onChange(optValue);
      setIsOpen(false);
      return;
    }

    // Multi-select logic
    const currentList = Array.isArray(selected) ? [...selected] : [];
    const index = currentList.indexOf(optValue);
    if (index > -1) {
      currentList.splice(index, 1);
    } else {
      currentList.push(optValue);
    }
    onChange(currentList);
  };

  // Filter options if search is enabled
  const shouldShowSearch = enableSearch ?? options.length > 5;
  const filteredOptions = shouldShowSearch && searchTerm.trim()
    ? options.filter(o => 
        o.label.toLowerCase().includes(searchTerm.toLowerCase()) ||
        o.value.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (o.badge && o.badge.toLowerCase().includes(searchTerm.toLowerCase()))
      )
    : options;

  return (
    <div 
      ref={cardRef} 
      className={`relative bg-[#741549] bg-gradient-to-b from-[#7A154F] to-[#5C0D3A] rounded-2xl border-t-[3.5px] border-[#E86C1D] shadow-md shadow-[#741549]/20 pt-2.5 pb-2.5 px-3 transition-all ${className}`}
    >
      {/* Title Centered Bold White Serif matching corporate slicer card */}
      <h3 className="text-center font-serif font-black tracking-widest text-white text-[11px] sm:text-xs uppercase mb-1.5 select-none drop-shadow-xs">
        {title}
      </h3>

      {/* Trigger Button - White Rounded Pill with Dark Text and Plum Chevron */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="w-full flex items-center justify-between px-3 py-1.5 sm:py-2 bg-white hover:bg-slate-50 rounded-xl text-xs font-semibold text-slate-800 transition-colors cursor-pointer shadow-xs border border-white/60"
        aria-expanded={isOpen}
      >
        <span className="truncate pr-1 text-left text-xs font-semibold text-slate-800">
          {getDisplayLabel()}
        </span>
        {isOpen ? (
          <ChevronUp className="w-3.5 h-3.5 text-[#741549] shrink-0 ml-1 stroke-[2.5]" />
        ) : (
          <ChevronDown className="w-3.5 h-3.5 text-[#741549] shrink-0 ml-1 stroke-[2.5]" />
        )}
      </button>

      {/* Dropdown Popover */}
      {isOpen && (
        <div className="absolute left-0 right-0 top-full mt-2 bg-white border border-slate-200/90 rounded-2xl shadow-2xl z-50 p-2.5 text-xs sm:text-sm space-y-1.5 min-w-[260px] animate-in fade-in zoom-in-95 duration-100">
          
          {/* Top Option: "Todos los..." with berry tinted background */}
          <div
            onClick={handleSelectAll}
            className="bg-[#FDF2F7] hover:bg-[#FCE7F1] rounded-xl p-2.5 flex items-center justify-between cursor-pointer border border-pink-100/80 transition-colors select-none"
          >
            <div className="flex items-center min-w-0 pr-1">
              <div 
                className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 mr-2.5 transition-colors ${
                  isAllActive 
                    ? 'bg-[#8A185B] text-white shadow-2xs' 
                    : 'border-2 border-slate-300 bg-white'
                }`}
              >
                {isAllActive && <Check className="w-3.5 h-3.5 stroke-[3]" />}
              </div>
              <span className="font-black text-[#8A185B] tracking-tight truncate">
                {allLabel}
              </span>
            </div>
            {allBadge && (
              <span className="bg-white/90 text-[#8A185B] px-2 py-0.5 rounded text-[11px] font-mono font-bold border border-pink-200 shrink-0 ml-2">
                {allBadge}
              </span>
            )}
          </div>

          {/* Optional Search Bar */}
          {shouldShowSearch && (
            <div className="flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-xl my-1">
              <Search className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <input
                type="text"
                placeholder={searchPlaceholder}
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="w-full bg-transparent text-xs font-semibold text-slate-800 placeholder-slate-400 focus:outline-none"
                autoFocus
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  className="text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}

          {/* Individual Options List */}
          <div className="max-h-56 overflow-y-auto space-y-1 pr-0.5">
            {filteredOptions.length === 0 ? (
              <div className="text-center py-3 text-xs text-slate-400 italic font-medium">
                No se encontraron opciones
              </div>
            ) : (
              filteredOptions.map(opt => {
                const isChecked = !isAllActive && selectedSet.has(opt.value);
                return (
                  <div
                    key={opt.value}
                    onClick={() => handleSelectOption(opt.value)}
                    className="flex items-center justify-between px-2.5 py-2 hover:bg-slate-50 rounded-xl cursor-pointer transition-colors group select-none"
                  >
                    <div className="flex items-center min-w-0 pr-1">
                      <div
                        className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 mr-2.5 transition-colors ${
                          isChecked
                            ? 'bg-[#8A185B] text-white shadow-2xs'
                            : 'border-2 border-slate-300 group-hover:border-slate-400 bg-white'
                        }`}
                      >
                        {isChecked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                      </div>
                      <span className={`text-xs sm:text-sm truncate ${
                        isChecked 
                          ? 'font-bold text-[#8A185B]' 
                          : 'font-semibold text-slate-700 group-hover:text-slate-900'
                      }`}>
                        {opt.label}
                      </span>
                    </div>

                    {opt.badge && (
                      <span className="bg-pink-50 text-[#8A185B] px-2 py-0.5 rounded text-[11px] font-mono font-bold border border-pink-100 shrink-0 ml-2">
                        {opt.badge}
                      </span>
                    )}
                  </div>
                );
              })
            )}
          </div>

        </div>
      )}
    </div>
  );
};
