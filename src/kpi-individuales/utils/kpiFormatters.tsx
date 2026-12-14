import React from 'react';

/**
 * Formato de semaforeo de calificación (KPI) según formato oficial de la imagen:
 * - Verde (>= 3.0): Fondo suave verde menta (#eaf7ed), texto verde obscuro (#137333)
 * - Ámbar / Amarillo (>= 1.8 y < 3.0): Fondo suave crema/amarillo (#fef9e7), texto ámbar/marrón (#b45309)
 * - Rojo (< 1.8): Fondo suave rosa/rojo (#fdf2f4), texto rojo obscuro (#c00000)
 * - Vacío / nulo / 0 no evaluado: Fondo blanco/transparente, texto slate suave
 */

export interface KpiSemaforoStyle {
  bg: string;
  text: string;
  className: string;
  formatted: string;
  tier: 'green' | 'amber' | 'red' | 'empty';
}

export function getKpiSemaforo(val: number | null | undefined): KpiSemaforoStyle {
  if (val === null || val === undefined || isNaN(val)) {
    return {
      bg: 'bg-white',
      text: 'text-slate-400',
      className: 'bg-white text-slate-400 font-mono text-center',
      formatted: '-',
      tier: 'empty',
    };
  }

  const formatted = val.toFixed(1);

  if (val >= 3.0) {
    return {
      bg: 'bg-[#eaf7ed]',
      text: 'text-[#137333]',
      className: 'bg-[#eaf7ed] text-[#137333] font-mono font-bold text-center',
      formatted,
      tier: 'green',
    };
  }

  if (val >= 1.8) {
    return {
      bg: 'bg-[#fef9e7]',
      text: 'text-[#b45309]',
      className: 'bg-[#fef9e7] text-[#b45309] font-mono font-bold text-center',
      formatted,
      tier: 'amber',
    };
  }

  return {
    bg: 'bg-[#fdf2f4]',
    text: 'text-[#c00000]',
    className: 'bg-[#fdf2f4] text-[#c00000] font-mono font-bold text-center',
    formatted,
    tier: 'red',
  };
}

export interface KpiCellProps {
  value: number | null | undefined;
  className?: string;
}

export const KpiCell: React.FC<KpiCellProps> = ({ value, className = '' }) => {
  const semaforo = getKpiSemaforo(value);
  return (
    <span
      className={`inline-flex items-center justify-center w-full h-full py-1 px-2 font-mono font-bold text-xs sm:text-sm tabular-nums ${semaforo.bg} ${semaforo.text} ${className}`}
    >
      {semaforo.formatted}
    </span>
  );
};
