export type CurrencyUnit = 'miles' | 'exactos';

export interface FormatCurrencyOptions {
  decimals?: number;
  showDashForZero?: boolean;
  roundIntegersInMiles?: boolean;
}

/**
 * Parsea y formatea valores monetarios aplicando:
 * 1. Conversión de unidad: 'miles' (dividido entre 1,000) o 'exactos' (cifra completa).
 * 2. Cifras negativas: formato con paréntesis (ej: (159,342)) y detección de bandera isNegative.
 */
export function formatCurrencyValue(
  val: number | string | null | undefined,
  unit: CurrencyUnit = 'exactos',
  options: FormatCurrencyOptions = {}
): { formatted: string; isNegative: boolean } {
  if (val === null || val === undefined || val === '') {
    return { formatted: '', isNegative: false };
  }

  if (val === '-') {
    return { formatted: '-', isNegative: false };
  }

  // Si viene como string
  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (trimmed === '-' || trimmed === '') {
      return { formatted: trimmed, isNegative: false };
    }

    // Detectar si el string ya representa un número negativo con paréntesis o signo menos
    const isParensNegative = trimmed.startsWith('(') && trimmed.endsWith(')');
    const isMinusNegative = trimmed.startsWith('-');
    const isNegative = isParensNegative || isMinusNegative;

    // Limpiar caracteres para obtener el número puro
    const cleanStr = trimmed.replace(/[(),]/g, '').replace(/^-/, '');
    const num = parseFloat(cleanStr);

    if (isNaN(num)) {
      // Es una palabra o texto que no es número
      return { formatted: val, isNegative: false };
    }

    if (num === 0) {
      return { formatted: options.showDashForZero ? '-' : '0', isNegative: false };
    }

    const effectiveVal = isNegative ? -num : num;
    return formatNumericCurrency(effectiveVal, unit, options);
  }

  // Si viene como number
  return formatNumericCurrency(val, unit, options);
}

function formatNumericCurrency(
  num: number,
  unit: CurrencyUnit,
  options: FormatCurrencyOptions = {}
): { formatted: string; isNegative: boolean } {
  if (num === 0) {
    const zeroStr = options.decimals === 0 ? '0' : '0.00';
    return { formatted: options.showDashForZero ? '-' : zeroStr, isNegative: false };
  }

  const isNegative = num < 0;
  const absNum = Math.abs(num);

  // Escalar si está en 'miles'
  const scaledVal = unit === 'miles' ? absNum / 1000 : absNum;

  // Determinar decimales según opciones
  let decimals = options.decimals;
  if (decimals === undefined) {
    // Si la cifra original tenía decimales o requiere 2 decimales estándar:
    if (unit === 'miles') {
      decimals = options.roundIntegersInMiles ? 0 : 2;
    } else {
      decimals = Number.isInteger(absNum) ? 0 : 2;
    }
  }

  const formattedAbs = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(scaledVal);

  if (isNegative) {
    return {
      formatted: `(${formattedAbs})`,
      isNegative: true,
    };
  }

  return {
    formatted: formattedAbs,
    isNegative: false,
  };
}

/**
 * Función formateadora para promedios de Q1/Q2/Global
 */
export function formatPromedioCurrency(
  val: number | string | null | '-' | undefined,
  unit: CurrencyUnit = 'exactos'
): { formatted: string; isNegative: boolean } {
  if (val === null || val === undefined || val === '' || val === '-') {
    return { formatted: '-', isNegative: false };
  }

  if (typeof val === 'string') {
    return formatCurrencyValue(val, unit, { decimals: 0 });
  }

  if (val === 0) {
    return { formatted: '0', isNegative: false };
  }

  const isNegative = val < 0;
  const abs = Math.abs(val);
  const scaled = unit === 'miles' ? abs / 1000 : abs;
  const rounded = Math.round(scaled);
  const formattedAbs = rounded.toLocaleString('en-US');

  if (isNegative) {
    return { formatted: `(${formattedAbs})`, isNegative: true };
  }
  return { formatted: formattedAbs, isNegative: false };
}
