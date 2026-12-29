import React, { useState, useRef, useEffect, useMemo } from 'react';
import { ChevronDown, ChevronUp, Check, Minus, X } from 'lucide-react';
import { AsociadoRecord } from '../types';
import { getQuarterFromRecord } from '../utils/excelParser';

interface PeriodDropdownProps {
  records?: AsociadoRecord[];
  selectedPeriodos: string[];
  onChange: (selected: string[]) => void;
  title?: string;
  cardStyle?: boolean; // If true, displays inside executive berry card (#8A185B with orange top border)
  alignRight?: boolean;
}

export const PeriodDropdown: React.FC<PeriodDropdownProps> = ({
  records = [],
  selectedPeriodos,
  onChange,
  title = 'PERIODO',
  cardStyle = false,
  alignRight = false
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Compute actual counts from dataset
  const counts = useMemo(() => {
    let total = records.length;
    let q1 = 0;
    let q2 = 0;
    let q3 = 0;
    let q4 = 0;

    for (const r of records) {
      const q = getQuarterFromRecord(r) || r.quarter;
      if (q === 'Q1') q1++;
      else if (q === 'Q2') q2++;
      else if (q === 'Q3') q3++;
      else if (q === 'Q4') q4++;

      // Also check direct numeric quarter columns if present
      if (typeof r.q1 === 'number' && !isNaN(r.q1) && r.q1 >= 0 && q !== 'Q1') q1++;
      if (typeof r.q2 === 'number' && !isNaN(r.q2) && r.q2 >= 0 && q !== 'Q2') q2++;
      if (typeof r.q3 === 'number' && !isNaN(r.q3) && r.q3 >= 0 && q !== 'Q3') q3++;
      if (typeof r.q4 === 'number' && !isNaN(r.q4) && r.q4 >= 0 && q !== 'Q4') q4++;
    }

    return { total, q1, q2, q3, q4 };
  }, [records]);

  const isAllSelected = selectedPeriodos.length === 0;

  const toggleQuarter = (quarter: string) => {
    if (selectedPeriodos.includes(quarter)) {
      onChange(selectedPeriodos.filter(q => q !== quarter));
    } else {
      onChange([...selectedPeriodos, quarter]);
    }
  };

  const selectAll = () => {
    onChange([]);
  };

  const getTriggerText = () => {
    if (isAllSelected) return 'Todos los periodos (acu...';
    if (selectedPeriodos.length === 1) {
      const q = selectedPeriodos[0];
      if (q === 'Q1') return 'Primer Periodo (Q1)';
      if (q === 'Q2') return 'Segundo Periodo (Q2)';
      if (q === 'Q3') return 'Tercer Periodo (Q3)';
      if (q === 'Q4') return 'Cuarto Periodo (Q4)';
      return q;
    }
    return `${selectedPeriodos.length} periodos sel.`;
  };

  const periodOptions: Array<{ key: 'Q1' | 'Q2' | 'Q3' | 'Q4'; label: string; count: number }> = [
    { key: 'Q1', label: 'Primer Periodo (Q1)', count: counts.q1 },
    { key: 'Q2', label: 'Segundo Periodo (Q2)', count: counts.q2 },
    { key: 'Q3', label: 'Tercer Periodo (Q3)', count: counts.q3 },
    { key: 'Q4', label: 'Cuarto Periodo (Q4)', count: counts.q4 }
  ];

  const content = (
    <div className="relative w-full" ref={containerRef}>
      {/* Trigger Button idéntico a la imagen image_99433017.png */}
      <button
        type="button"
        onClick={() => setIsOpen(prev => !prev)}
        className="w-full flex items-center justify-between bg-white hover:bg-slate-50 border border-slate-200/90 rounded-xl px-3.5 py-2 text-xs font-bold text-slate-900 transition-all shadow-xs cursor-pointer text-left select-none"
        title="Filtrar por Periodo"
      >
        <span className="truncate pr-1">{getTriggerText()}</span>
        <ChevronDown
          className={`w-4 h-4 text-[#8A185B] shrink-0 transition-transform duration-150 ${
            isOpen ? 'rotate-180' : ''
          }`}
        />
      </button>

      {/* Popover Dropdown con diseño exacto de image_4272297a.png */}
      {isOpen && (
        <div className={`absolute ${alignRight ? 'right-0' : 'left-0'} mt-1.5 w-[280px] sm:w-[310px] max-w-[90vw] bg-white rounded-2xl border-2 border-[#8A185B]/20 shadow-2xl z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-150`}>
          
          {/* Header Banner: FILTRAR POR PERIODO */}
          <div className="bg-[#8A185B] text-white px-3.5 py-2.5 flex items-center justify-between select-none">
            <span className="font-serif font-black text-xs uppercase tracking-wider text-white">
              FILTRAR POR PERIODO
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

          {/* Options List */}
          <div className="p-2.5 space-y-1.5 bg-white">
            
            {/* Opción 1: Todos los periodos (acumulado) */}
            <button
              type="button"
              onClick={selectAll}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs sm:text-[13px] font-bold border transition-all cursor-pointer select-none text-left ${
                isAllSelected
                  ? 'bg-pink-50/90 border-pink-300 text-[#8A185B] shadow-2xs'
                  : 'bg-slate-50 border-slate-200 text-slate-700 hover:bg-slate-100'
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0 pr-2">
                <div
                  className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                    isAllSelected
                      ? 'bg-[#8A185B] text-white'
                      : 'border border-slate-300 bg-white text-slate-400'
                  }`}
                >
                  {isAllSelected ? (
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                  ) : (
                    <Minus className="w-3 h-3 stroke-[2.5]" />
                  )}
                </div>
                <span className="truncate">Todos los periodos (acumulado)</span>
              </div>
              <span className="font-mono font-bold text-[11px] text-[#8A185B] shrink-0">
                {counts.total.toLocaleString('es-MX')}
              </span>
            </button>

            {/* Opciones individuales Q1 a Q4 */}
            {periodOptions.map(opt => {
              const isSelected = selectedPeriodos.includes(opt.key);
              const hasData = opt.count > 0;

              return (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => toggleQuarter(opt.key)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs sm:text-[13px] font-bold border transition-all cursor-pointer select-none text-left ${
                    isSelected
                      ? 'bg-pink-50/90 border-pink-300 text-[#8A185B] shadow-2xs'
                      : 'bg-slate-50/80 border-slate-200 text-slate-700 hover:bg-slate-100'
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0 pr-2">
                    <div
                      className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                        isSelected
                          ? 'bg-[#8A185B] text-white'
                          : 'border border-slate-300 bg-white text-slate-400'
                      }`}
                    >
                      {isSelected ? (
                        <Check className="w-3.5 h-3.5 stroke-[3]" />
                      ) : (
                        <Minus className="w-3 h-3 stroke-[2.5]" />
                      )}
                    </div>
                    <span className="truncate">{opt.label}</span>
                  </div>

                  {/* Badge de cantidad o SIN DATOS exactamente como en image_4272297a.png */}
                  {hasData ? (
                    <span className={`font-mono font-bold text-[11px] shrink-0 ${isSelected ? 'text-[#8A185B]' : 'text-slate-600'}`}>
                      {opt.count.toLocaleString('es-MX')}
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full bg-[#E2E8F0] text-slate-600 font-mono font-bold text-[9.5px] uppercase tracking-wider shrink-0">
                      SIN DATOS
                    </span>
                  )}
                </button>
              );
            })}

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
            {title}
          </span>
          {selectedPeriodos.length > 0 && (
            <button
              type="button"
              onClick={selectAll}
              className="absolute right-0 text-[10px] text-pink-200 hover:text-white hover:underline font-bold cursor-pointer transition-colors"
              title="Limpiar filtro de periodos"
            >
              ({selectedPeriodos.length}) ✕
            </button>
          )}
        </div>
        {content}
      </div>
    );
  }

  return (
    <div className="w-full">
      <div className="flex items-center justify-between mb-1">
        <label className="flex items-center gap-1.5 text-[11px] font-black uppercase text-slate-700 tracking-wider">
          <span className="w-2 h-2 rounded-full bg-[#E86C1D]" />
          <span>{title}</span>
        </label>
        {selectedPeriodos.length > 0 && (
          <button
            type="button"
            onClick={selectAll}
            className="text-[10px] text-[#8A185B] hover:text-[#7D1A56] hover:underline font-bold cursor-pointer transition-colors"
            title="Limpiar filtro de periodos"
          >
            Limpiar ({selectedPeriodos.length})
          </button>
        )}
      </div>
      {content}
    </div>
  );
};
