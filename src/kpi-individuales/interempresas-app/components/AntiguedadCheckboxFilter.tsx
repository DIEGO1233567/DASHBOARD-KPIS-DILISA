import React from 'react';
import { ChevronDown } from 'lucide-react';
import { ANTIGUEDAD_RANGOS } from '../utils/excelParser';

interface AntiguedadFilterProps {
  selected?: string[] | string;
  onChange: (selected: any) => void;
  recordCounts?: Record<string, number>;
  idPrefix?: string;
  showTitle?: boolean;
}

export const AntiguedadCheckboxFilter: React.FC<AntiguedadFilterProps> = ({
  selected,
  onChange,
  idPrefix = 'filter-antiguedad',
  showTitle = true
}) => {
  // Support both single string ('all' | 'Menor a 30 días' | ...) and legacy array
  const currentValue: string = typeof selected === 'string'
    ? selected
    : Array.isArray(selected) && selected.length === 1
      ? selected[0]
      : 'all';

  const handleChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const val = e.target.value;
    if (typeof selected === 'string') {
      onChange(val);
    } else {
      // Legacy array compatibility
      if (val === 'all') {
        onChange([...ANTIGUEDAD_RANGOS]);
      } else {
        onChange([val]);
      }
    }
  };

  return (
    <div className="flex flex-col justify-between h-full">
      {showTitle && (
        <label 
          htmlFor={`${idPrefix}-select`}
          className="text-center font-serif text-[11px] font-black uppercase tracking-wider text-[#8A185B] block mb-2"
        >
          ANTIGÜEDAD
        </label>
      )}

      <div className="relative">
        <select
          id={`${idPrefix}-select`}
          value={currentValue}
          onChange={handleChange}
          className="w-full text-xs font-bold text-slate-800 bg-slate-50 hover:bg-slate-100/80 px-3 py-2 rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-[#8A185B] cursor-pointer pr-8 appearance-none transition-colors"
        >
          <option value="all">Todas las Antigüedades (3)</option>
          <option value="Menor a 30 días">Menor a 30 días</option>
          <option value="31 a 60 días">31 a 60 días</option>
          <option value="Mayor a 60 días">Mayor a 60 días</option>
        </select>
        <ChevronDown className="w-4 h-4 text-[#8A185B] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
      </div>
    </div>
  );
};

export const AntiguedadDropdownFilter = AntiguedadCheckboxFilter;

