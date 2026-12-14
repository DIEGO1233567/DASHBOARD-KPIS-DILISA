import React from 'react';
import { useCurrencyUnit } from '../context/CurrencyUnitContext';
import { CurrencyUnit } from '../utils/currencyFormatters';

interface CurrencyUnitToggleProps {
  unit?: CurrencyUnit;
  onChange?: (unit: CurrencyUnit) => void;
  className?: string;
  size?: 'sm' | 'md';
}

export const CurrencyUnitToggle: React.FC<CurrencyUnitToggleProps> = ({
  unit: propUnit,
  onChange: propOnChange,
  className = '',
  size = 'md',
}) => {
  const context = useCurrencyUnit();
  const currentUnit = propUnit ?? context.unit;
  const handleChange = propOnChange ?? context.setUnit;

  const isMiles = currentUnit === 'miles';

  const pyClass = size === 'sm' ? 'py-0.5' : 'py-1';
  const pxClass = size === 'sm' ? 'px-2.5' : 'px-3.5';
  const textClass = size === 'sm' ? 'text-[11px]' : 'text-xs sm:text-sm';

  return (
    <div
      className={`inline-flex items-center p-1 bg-white rounded-full border-2 border-pink-300 shadow-xs select-none ${className}`}
      role="group"
      aria-label="Selector de unidad de medida: Miles (K) o Pesos exactos ($)"
    >
      {/* Botón: Miles (K) */}
      <button
        type="button"
        onClick={() => handleChange('miles')}
        aria-pressed={isMiles}
        className={`${pxClass} ${pyClass} ${textClass} rounded-full font-bold transition-all duration-200 cursor-pointer active:scale-95 ${
          isMiles
            ? 'bg-[#8A185B] text-white shadow-xs'
            : 'text-[#1e3a8a] hover:text-[#0f172a] hover:bg-pink-50/60'
        }`}
      >
        Miles (K)
      </button>

      {/* Botón: Pesos exactos ($) */}
      <button
        type="button"
        onClick={() => handleChange('exactos')}
        aria-pressed={!isMiles}
        className={`${pxClass} ${pyClass} ${textClass} rounded-full font-bold transition-all duration-200 cursor-pointer active:scale-95 ${
          !isMiles
            ? 'bg-[#8A185B] text-white shadow-xs'
            : 'text-[#1e3a8a] hover:text-[#0f172a] hover:bg-pink-50/60'
        }`}
      >
        Pesos exactos ($)
      </button>
    </div>
  );
};
