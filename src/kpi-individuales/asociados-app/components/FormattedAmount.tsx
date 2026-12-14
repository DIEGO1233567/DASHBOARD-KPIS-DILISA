import React from 'react';

interface FormattedAmountProps {
  /** The monetary value in raw pesos (supported as value or amount) */
  value?: number | null | undefined;
  amount?: number | null | undefined;
  /** Number of decimals to show */
  decimals?: number;
  /** Whether to express in thousands of pesos (default: true) */
  inThousands?: boolean;
  /** Include the currency symbol '$' (default: true) */
  showSymbol?: boolean;
  /** Optional extra CSS classes */
  className?: string;
  /** Custom text color class for positive values (default: 'text-slate-900 font-bold') */
  positiveColor?: string;
  /** Custom text color class for negative values (default: 'text-red-600 font-black') */
  negativeColor?: string;
  /** Render as a badge with subtle background and border */
  badge?: boolean;
  /** Show tooltip with exact full peso value */
  showTooltip?: boolean;
}

/**
 * Formats monetary amounts in thousands of pesos ("miles de pesos") or exact pesos:
 * - Negative amounts are wrapped in parentheses: ($1,234)
 * - Negative amounts are styled in RED (text-red-600 font-black)
 * - Positive amounts are styled in positive/neutral color: $1,234
 */
export const FormattedAmount: React.FC<FormattedAmountProps> = ({
  value,
  amount,
  decimals,
  inThousands = true,
  showSymbol = false,
  className = '',
  positiveColor = 'text-slate-900 font-bold',
  negativeColor = 'text-red-600 font-black',
  badge = false,
  showTooltip = true,
}) => {
  const numVal = value !== undefined ? value : amount;
  if (numVal === null || numVal === undefined || isNaN(numVal)) {
    return <span className={`text-slate-400 font-mono ${className}`}>0</span>;
  }

  const isNegative = numVal < 0;
  // Convert to thousands of pesos if requested
  const displayVal = inThousands ? numVal / 1000 : numVal;
  const absVal = Math.abs(displayVal);

  const effectiveDecimals = decimals !== undefined
    ? decimals
    : 0;

  const formattedNumber = new Intl.NumberFormat('es-MX', {
    minimumFractionDigits: effectiveDecimals,
    maximumFractionDigits: effectiveDecimals,
  }).format(absVal);

  const prefix = showSymbol ? '$' : '';
  const text = isNegative ? `(${prefix}${formattedNumber})` : `${prefix}${formattedNumber}`;

  // Tooltip showing exact full value without extra currency symbol
  const exactFormatted = new Intl.NumberFormat('es-MX', {
    minimumFractionDigits: effectiveDecimals,
    maximumFractionDigits: effectiveDecimals,
  }).format(Math.abs(numVal));

  const tooltipText = showTooltip 
    ? `${text} ${inThousands ? 'en miles de pesos' : ''} (${isNegative ? `(${exactFormatted})` : exactFormatted} exacto)`.trim() 
    : undefined;

  if (badge) {
    const badgeBg = isNegative
      ? 'bg-red-50 text-red-600 border border-red-200'
      : 'bg-emerald-50 text-emerald-900 border border-emerald-200';

    return (
      <span
        title={tooltipText}
        className={`inline-flex items-center px-2 py-0.5 rounded-lg text-xs font-mono font-black ${badgeBg} ${className}`}
      >
        {text}
      </span>
    );
  }

  const textColor = isNegative ? negativeColor : positiveColor;

  return (
    <span
      title={tooltipText}
      className={`font-mono transition-colors ${textColor} ${className}`}
    >
      {text}
    </span>
  );
};

/**
 * Standalone pure utility to format amounts in miles de pesos with parentheses for negatives.
 */
export function formatThousandsPesos(
  amount: number | null | undefined,
  decimals: number = 0,
  includeSymbol: boolean = false
): { text: string; isNegative: boolean; colorClass: string; exactText: string } {
  if (amount === null || amount === undefined || isNaN(amount)) {
    return {
      text: includeSymbol ? '$0' : '0',
      isNegative: false,
      colorClass: 'text-slate-400',
      exactText: '0 MXN'
    };
  }

  const isNegative = amount < 0;
  const thousands = amount / 1000;
  const absThousands = Math.abs(thousands);

  const numStr = new Intl.NumberFormat('es-MX', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(absThousands);

  const prefix = includeSymbol ? '$' : '';
  const text = isNegative ? `(${prefix}${numStr})` : `${prefix}${numStr}`;

  const exactText = new Intl.NumberFormat('es-MX', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(Math.abs(amount));

  return {
    text,
    isNegative,
    colorClass: isNegative ? 'text-red-600 font-black' : 'text-slate-900 font-bold',
    exactText
  };
}
