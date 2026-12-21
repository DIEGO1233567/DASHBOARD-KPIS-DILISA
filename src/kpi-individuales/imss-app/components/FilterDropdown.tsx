import React, { useState, useRef, useEffect } from 'react';
import { Search, ChevronDown, ChevronUp, Check } from 'lucide-react';

export interface FilterOption {
  value: string;
  label: string;
  sublabel?: string;
  disabled?: boolean;
}

interface FilterDropdownProps {
  title: string;
  options: FilterOption[];
  selectedValue?: string;
  onSelect?: (value: string) => void;
  multiple?: boolean;
  selectedValues?: string[];
  onSelectMultiple?: (values: string[]) => void;
  allLabel?: string;
  allCount?: number;
  allowAll?: boolean;
  allDisabled?: boolean;
  className?: string;
  icon?: React.ReactNode;
}

export const FilterDropdown: React.FC<FilterDropdownProps> = ({
  title,
  options,
  selectedValue = 'all',
  onSelect,
  multiple = false,
  selectedValues = [],
  onSelectMultiple,
  allLabel = 'Todos',
  allCount,
  allowAll = true,
  allDisabled = false,
  className = '',
  icon,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close on outside click
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const enabledOptions = options.filter((o) => !o.disabled);
  const totalCount = allCount ?? options.length;
  const fullAllLabel = allCount !== undefined ? `${allLabel} (${totalCount})` : allLabel;

  const isAllSelected = multiple
    ? selectedValues.length === 0
    : selectedValue === 'all';

  // Selected label text
  const currentLabel = (() => {
    if (!multiple) {
      return selectedValue === 'all'
        ? fullAllLabel
        : options.find((o) => o.value === selectedValue)?.label || selectedValue;
    }

    if (selectedValues.length === 0) {
      return allowAll
        ? fullAllLabel
        : enabledOptions[0]?.label || fullAllLabel;
    }

    if (selectedValues.length === 1) {
      return options.find((o) => o.value === selectedValues[0])?.label || selectedValues[0];
    }

    const labels = selectedValues.map(
      (v) => options.find((o) => o.value === v)?.label || v
    );
    const joined = labels.join(', ');
    if (joined.length <= 24) {
      return joined;
    }
    return `${selectedValues.length} seleccionados`;
  })();

  const handleToggleAll = () => {
    if (allDisabled) return;
    if (multiple && onSelectMultiple) {
      onSelectMultiple([]);
    } else if (onSelect) {
      onSelect('all');
      setIsOpen(false);
    }
  };

  const handleToggleOption = (optValue: string) => {
    if (!multiple) {
      if (onSelect) onSelect(optValue);
      setIsOpen(false);
      return;
    }

    if (!onSelectMultiple) return;

    let next: string[];
    if (selectedValues.length === 0) {
      // Currently "All" -> start multi-selection with this option
      next = [optValue];
    } else if (selectedValues.includes(optValue)) {
      next = selectedValues.filter((v) => v !== optValue);
      // If allowAll is false and user tries to uncheck the only selected item, keep it selected
      if (next.length === 0 && !allowAll) {
        next = [optValue];
      }
    } else {
      next = [...selectedValues, optValue];
      // If user selected every enabled option and allowAll is enabled, normalize to [] ("Todos")
      if (allowAll && enabledOptions.length > 1 && next.length >= enabledOptions.length) {
        const allEnabledSelected = enabledOptions.every((o) => next.includes(o.value));
        if (allEnabledSelected) {
          next = [];
        }
      }
    }

    onSelectMultiple(next);
  };

  // Filter options by search input
  const filteredOptions = options.filter(
    (opt) =>
      opt.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (opt.sublabel && opt.sublabel.toLowerCase().includes(searchQuery.toLowerCase()))
  );

  return (
    <div className={`relative inline-block ${className}`} ref={dropdownRef}>
      {/* Container matching image */}
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-2xs p-2 sm:p-2.5 min-w-[210px] sm:min-w-[240px]">
        {/* Title above dropdown matching image */}
        <span className="block font-serif-title font-bold text-xs uppercase tracking-wider text-[#8A185B] text-center mb-1.5">
          {title}
        </span>

        {/* Trigger button */}
        <button
          type="button"
          onClick={() => setIsOpen(!isOpen)}
          className="w-full bg-slate-50/70 hover:bg-slate-100/80 border border-slate-200 hover:border-[#8A185B]/30 rounded-xl px-3.5 py-1.5 text-xs sm:text-sm font-bold text-slate-900 flex items-center justify-between gap-2 transition-all cursor-pointer shadow-2xs"
        >
          <div className="flex items-center gap-1.5 truncate">
            {icon}
            <span className="truncate text-left">{currentLabel}</span>
          </div>
          {isOpen ? (
            <ChevronUp className="w-4 h-4 text-[#8A185B] shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-[#8A185B] shrink-0" />
          )}
        </button>
      </div>

      {/* Popover Dropdown matching exact design of image */}
      {isOpen && (
        <div className="absolute top-full left-0 mt-1.5 z-50 bg-white rounded-2xl border border-slate-200 shadow-2xl p-2.5 w-72 sm:w-80 animate-in fade-in zoom-in-95 duration-150">
          {/* Search box with "Filtrar opciones..." placeholder */}
          <div className="relative mb-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Filtrar opciones..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs sm:text-sm bg-white border border-slate-200 rounded-xl text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#8A185B]/30 focus:border-[#8A185B]"
              autoFocus
            />
          </div>

          {/* Options List */}
          <div className="max-h-64 overflow-y-auto space-y-1 pr-1 select-none">
            {/* "Todos" Option (optional) */}
            {allowAll && (!searchQuery || fullAllLabel.toLowerCase().includes(searchQuery.toLowerCase())) && (
              <div
                onClick={handleToggleAll}
                className={`flex items-center gap-2.5 p-2 rounded-xl transition-colors ${
                  allDisabled
                    ? 'opacity-40 cursor-not-allowed bg-slate-50/50'
                    : isAllSelected
                    ? 'bg-[#8A185B]/10 cursor-pointer'
                    : 'hover:bg-slate-50 cursor-pointer'
                }`}
              >
                <div
                  className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 transition-colors ${
                    allDisabled
                      ? 'border border-slate-200 bg-slate-100 text-slate-300'
                      : isAllSelected
                      ? 'bg-[#8A185B] text-white shadow-2xs'
                      : 'border-2 border-slate-300 bg-white'
                  }`}
                >
                  {isAllSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                </div>
                <div className="flex items-center justify-between gap-1.5 flex-1 truncate">
                  <span
                    className={`text-xs sm:text-sm truncate ${
                      allDisabled
                        ? 'font-medium text-slate-400'
                        : isAllSelected
                        ? 'font-bold text-[#8A185B]'
                        : 'font-semibold text-slate-800'
                    }`}
                  >
                    {fullAllLabel}
                  </span>
                  {allDisabled && (
                    <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 bg-slate-100 px-1.5 py-0.5 rounded shrink-0">
                      Sin datos
                    </span>
                  )}
                </div>
              </div>
            )}

            {/* Individual filtered options */}
            {filteredOptions.length === 0 ? (
              <div className="p-3 text-center text-xs text-slate-400">
                No se encontraron opciones
              </div>
            ) : (
              filteredOptions.map((opt) => {
                const isSelected = multiple
                  ? selectedValues.includes(opt.value)
                  : selectedValue === opt.value;
                const isDisabled = Boolean(opt.disabled);

                return (
                  <div
                    key={opt.value}
                    onClick={() => {
                      if (isDisabled) return;
                      handleToggleOption(opt.value);
                    }}
                    className={`flex items-center gap-2.5 p-2 rounded-xl transition-colors ${
                      isDisabled
                        ? 'opacity-45 cursor-not-allowed bg-slate-50/40 select-none'
                        : isSelected
                        ? 'bg-[#8A185B]/10 cursor-pointer'
                        : 'hover:bg-slate-50 cursor-pointer'
                    }`}
                  >
                    <div
                      className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 transition-colors ${
                        isDisabled
                          ? 'border border-slate-200 bg-slate-100 text-slate-300'
                          : isSelected
                          ? 'bg-[#8A185B] text-white shadow-2xs'
                          : 'border-2 border-slate-300 bg-white'
                      }`}
                    >
                      {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                    </div>
                    <div className="truncate flex-1">
                      <div className="flex items-center justify-between gap-1.5">
                        <span
                          className={`text-xs sm:text-sm block truncate ${
                            isDisabled
                              ? 'font-medium text-slate-400 line-through decoration-slate-300'
                              : isSelected
                              ? 'font-bold text-[#8A185B]'
                              : 'font-semibold text-slate-800'
                          }`}
                        >
                          {opt.label}
                        </span>
                        {isDisabled && (
                          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-500 bg-slate-100 border border-slate-200 px-1.5 py-0.5 rounded shrink-0">
                            Sin datos
                          </span>
                        )}
                      </div>
                      {opt.sublabel && (
                        <span className={`text-[11px] block truncate ${isDisabled ? 'text-slate-400' : 'text-slate-500'}`}>
                          {opt.sublabel}
                        </span>
                      )}
                    </div>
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
