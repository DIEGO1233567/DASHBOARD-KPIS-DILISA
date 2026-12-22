import React from 'react';

export interface FormattedNumberProps {
  value: number | null | undefined;
  isParensZero?: boolean;
  highlightNegative?: boolean;
  className?: string;
  decimals?: number;
  showZeroAsDash?: boolean;
  inThousands?: boolean;
  negativeColorClass?: string;
  positiveColorClass?: string;
}

/**
 * Format numbers according to Mexican/SAP corporate accounting standards:
 * - Negative numbers enclosed in parentheses: (1,234,567)
 * - Positives formatted cleanly with commas: 1,234,567
 * - In thousands mode (inThousands: true): divides by 1,000 (e.g. 1,234,567 -> 1,235)
 * - Zero formatted as 0, or (0) when isParensZero is true, or - when showZeroAsDash is true
 * - Null/undefined rendered as "-"
 */
export const FormattedAccountingNumber: React.FC<FormattedNumberProps> = ({
  value,
  isParensZero = false,
  highlightNegative = false,
  className = '',
  decimals = 0,
  showZeroAsDash = false,
  inThousands = true,
  negativeColorClass,
  positiveColorClass,
}) => {
  if (value === null || value === undefined) {
    return <span className={`text-slate-400 font-mono tabular-nums ${className}`}>-</span>;
  }

  const effectiveValue = inThousands ? Math.round(value / 1000) : value;

  if (effectiveValue === 0 || (decimals === 0 && Math.abs(effectiveValue) < 0.0001)) {
    if (showZeroAsDash) {
      return <span className={`text-slate-400 font-mono tabular-nums ${className}`}>-</span>;
    }
    if (isParensZero) {
      return (
        <span className={`font-mono tabular-nums ${negativeColorClass || (highlightNegative ? 'text-rose-700 font-medium' : 'text-slate-800')} ${className}`}>
          (0)
        </span>
      );
    }
    return <span className={`font-mono tabular-nums ${positiveColorClass || 'text-slate-800'} ${className}`}>0</span>;
  }

  const isNegative = effectiveValue < 0;
  const absVal = Math.abs(effectiveValue);

  const formattedStr = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(absVal);

  const displayText = isNegative ? `(${formattedStr})` : formattedStr;
  const defaultNegColor = highlightNegative ? 'text-red-600 font-bold' : 'text-slate-900';
  const colorClass = isNegative 
    ? (negativeColorClass || defaultNegColor) 
    : (positiveColorClass || 'text-slate-900');

  return (
    <span className={`font-mono tabular-nums ${colorClass} ${className}`}>
      {displayText}
    </span>
  );
};

export function formatAccountingString(
  value: number | null | undefined, 
  options?: { isParensZero?: boolean; decimals?: number; showDashForNull?: boolean; inThousands?: boolean }
): string {
  if (value === null || value === undefined) return '-';
  const shouldBeInThousands = options?.inThousands !== undefined ? options.inThousands : true;
  const effectiveValue = shouldBeInThousands ? Math.round(value / 1000) : value;
  const decimals = options?.decimals !== undefined ? options.decimals : 0;
  if (effectiveValue === 0 || (decimals === 0 && Math.abs(effectiveValue) < 0.0001)) {
    if (options?.isParensZero) return '(0)';
    return '0';
  }
  const isNegative = effectiveValue < 0;
  const absVal = Math.abs(effectiveValue);
  const formattedStr = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(absVal);
  return isNegative ? `(${formattedStr})` : formattedStr;
}

/**
 * Format partidas strictly without decimals:
 * - Integer rounded value: 1234.56 -> 1,235
 * - Formatted with commas and 0 decimals
 * - Negatives in parentheses if highlightNegative/parentheses needed
 */
export const FormattedPartidasCount: React.FC<{
  value: number | null | undefined;
  className?: string;
  highlightNegative?: boolean;
  colorClass?: string;
}> = ({ value, className = '', highlightNegative = false, colorClass: explicitColorClass }) => {
  if (value === null || value === undefined) {
    return <span className={`text-slate-400 font-mono tabular-nums ${className}`}>—</span>;
  }
  const intVal = Math.round(value);
  const isWhite = className.includes('text-white') || explicitColorClass?.includes('text-white');

  if (intVal === 0) {
    return <span className={`font-mono tabular-nums ${isWhite ? 'text-white' : 'text-slate-700'} ${className}`}>0</span>;
  }
  const isNeg = intVal < 0;
  const absVal = Math.abs(intVal);
  const formattedStr = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(absVal);

  const displayText = isNeg ? `(${formattedStr})` : formattedStr;
  const defaultNeg = highlightNegative ? 'text-rose-700 font-semibold' : (isWhite ? 'text-white' : 'text-slate-900');
  const defaultPos = isWhite ? 'text-white' : 'text-slate-800';
  const colorClass = explicitColorClass || (isNeg ? defaultNeg : defaultPos);

  return (
    <span className={`font-mono tabular-nums ${colorClass} ${className}`}>
      {displayText}
    </span>
  );
};

export function formatPartidasString(value: number | null | undefined): string {
  if (value === null || value === undefined) return '—';
  const intVal = Math.round(value);
  if (intVal === 0) return '0';
  const isNeg = intVal < 0;
  const absVal = Math.abs(intVal);
  const formattedStr = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(absVal);
  return isNeg ? `(${formattedStr})` : formattedStr;
}

/**
 * Strips 'Sociedad', 'Soc.', 'SOCIEDAD', 'CIA' prefixes and normalizes numeric identifier
 * e.g.:
 *  "Sociedad 170" -> "170"
 *  "Soc. 170" -> "170"
 *  "0170" (SAP 4-digit Bukrs format) -> "170"
 *  "00170" -> "170"
 *  "170.0" -> "170"
 *  170 -> "170"
 */
export function cleanSociedadValue(val: string | number | null | undefined): string {
  if (val === null || val === undefined) return '';
  let str = String(val).trim();
  if (!str) return '';

  // Remove common prefixes
  str = str.replace(/^(?:sociedad|soc\.?|cia\.?|empresa)\s*[:-]?\s*/i, '').trim();

  // Remove .0 suffix from float string representation
  if (/^\d+\.0+$/.test(str)) {
    str = str.split('.')[0];
  }

  // Remove leading zeros for numeric codes (e.g. SAP Bukrs "0170" -> "170", "0110" -> "110", "0900" -> "900")
  if (/^0+\d+$/.test(str)) {
    const num = parseInt(str, 10);
    if (!isNaN(num)) {
      str = String(num);
    }
  }

  return str;
}

