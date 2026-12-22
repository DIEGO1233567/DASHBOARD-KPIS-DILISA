import * as XLSX from 'xlsx';
import {
  IVA_DETALLE_SOCIEDAD_ACUMULADO_ROWS,
  IVA_MOVIMIENTOS_SOCIEDAD_ROWS,
  type IvaResumenContralorRow,
  type IvaDetalleSociedadRow,
  type IvaMovimientosSociedadRow,
} from '../data/ivaData';
import {
  ISR_SOCIEDAD_ROWS_ACUMULADO,
  type IsrContralorRow,
  type IsrSociedadRow,
} from '../data/isrData';
import type {
  GenericPeriodOverrideData,
  IsrPeriodOverrideData,
  IvaPeriodOverrideData,
  KpiCatalogItem,
  KpiId,
  KpiPeriodPayload,
} from '../types/kpiDatabase';

// Mapa de respaldo Sociedad -> Contralor / Razón Social desde el catálogo oficial de ISR
const SOCIEDAD_FALLBACK_CONTRALOR: Record<string, string> = {};
const SOCIEDAD_FALLBACK_RAZON: Record<string, string> = {};
for (const row of ISR_SOCIEDAD_ROWS_ACUMULADO) {
  const key = String(row.numSociedad ?? '').trim();
  if (!key) continue;
  if (row.contralor && !SOCIEDAD_FALLBACK_CONTRALOR[key]) {
    SOCIEDAD_FALLBACK_CONTRALOR[key] = row.contralor.trim();
  }
  if (row.razonSocial && !SOCIEDAD_FALLBACK_RAZON[key]) {
    SOCIEDAD_FALLBACK_RAZON[key] = row.razonSocial.trim();
  }
}

// Mapa de respaldo Sociedad -> Contralor / Razón Social desde el catálogo oficial de IVA
const IVA_SOCIEDAD_FALLBACK_CONTRALOR: Record<string, string> = {};
const IVA_SOCIEDAD_FALLBACK_RAZON: Record<string, string> = {};
for (const row of IVA_DETALLE_SOCIEDAD_ACUMULADO_ROWS) {
  const key = String(row.sociedad ?? '').trim();
  if (!key) continue;
  if (row.contralor && !IVA_SOCIEDAD_FALLBACK_CONTRALOR[key]) {
    IVA_SOCIEDAD_FALLBACK_CONTRALOR[key] = row.contralor.trim();
  }
  if (row.razonSocial && !IVA_SOCIEDAD_FALLBACK_RAZON[key]) {
    IVA_SOCIEDAD_FALLBACK_RAZON[key] = row.razonSocial.trim();
  }
}
for (const row of IVA_MOVIMIENTOS_SOCIEDAD_ROWS) {
  const key = String(row.sociedad ?? '').trim();
  if (!key) continue;
  if (row.contralor && !IVA_SOCIEDAD_FALLBACK_CONTRALOR[key]) {
    IVA_SOCIEDAD_FALLBACK_CONTRALOR[key] = row.contralor.trim();
  }
  if (row.razonSocial && !IVA_SOCIEDAD_FALLBACK_RAZON[key]) {
    IVA_SOCIEDAD_FALLBACK_RAZON[key] = row.razonSocial.trim();
  }
}

export function normalizeText(str: unknown): string {
  return String(str ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function parseAccountingNumber(val: unknown): number {
  if (typeof val === 'number') {
    return Number.isFinite(val) ? val : 0;
  }
  const raw = String(val ?? '').trim();
  if (!raw || raw === '-' || raw === '—' || raw.toLowerCase() === 'n/a') {
    return 0;
  }
  const strippedCurrency = raw.replace(/(mxn|usd|\$)/gi, '').trim();
  if (!strippedCurrency || strippedCurrency === '-' || strippedCurrency === '—') {
    return 0;
  }
  const isParenNegative = strippedCurrency.startsWith('(') && strippedCurrency.endsWith(')');
  const cleaned = strippedCurrency.replace(/[,\s()]/g, '').replace(/[^\d.-]/g, '');
  if (!cleaned || cleaned === '-') return 0;
  const parsed = Number(cleaned);
  if (!Number.isFinite(parsed)) return 0;
  return isParenNegative ? -Math.abs(parsed) : parsed;
}

export function parseNullableAccountingNumber(val: unknown): number | null {
  if (val === null || val === undefined) return null;
  if (typeof val === 'number') {
    return Number.isFinite(val) ? val : null;
  }
  const raw = String(val).trim();
  if (!raw || raw.toLowerCase() === 'n/a') return null;
  const strippedCurrency = raw.replace(/(mxn|usd|\$)/gi, '').trim();
  if (!strippedCurrency || strippedCurrency === '-' || strippedCurrency === '—') return null;
  return parseAccountingNumber(val);
}

const MONTH_META: ReadonlyArray<{
  num: number;
  key: string;
  label: string;
  tokens: string[];
}> = [
  { num: 1, key: 'enero', label: 'Enero', tokens: ['enero', 'ene', 'january', 'jan'] },
  { num: 2, key: 'febrero', label: 'Febrero', tokens: ['febrero', 'feb', 'february'] },
  { num: 3, key: 'marzo', label: 'Marzo', tokens: ['marzo', 'mar', 'march'] },
  { num: 4, key: 'abril', label: 'Abril', tokens: ['abril', 'abr', 'april', 'apr'] },
  { num: 5, key: 'mayo', label: 'Mayo', tokens: ['mayo', 'may'] },
  { num: 6, key: 'junio', label: 'Junio', tokens: ['junio', 'jun', 'june'] },
  { num: 7, key: 'julio', label: 'Julio', tokens: ['julio', 'jul', 'july'] },
  { num: 8, key: 'agosto', label: 'Agosto', tokens: ['agosto', 'ago', 'august', 'aug'] },
  { num: 9, key: 'septiembre', label: 'Septiembre', tokens: ['septiembre', 'setiembre', 'sep', 'sept', 'september'] },
  { num: 10, key: 'octubre', label: 'Octubre', tokens: ['octubre', 'oct', 'october'] },
  { num: 11, key: 'noviembre', label: 'Noviembre', tokens: ['noviembre', 'nov', 'november'] },
  { num: 12, key: 'diciembre', label: 'Diciembre', tokens: ['diciembre', 'dic', 'december', 'dec'] },
];

export function parseMonthKey(
  val: unknown,
  dateOrderHint?: 'dmy' | 'mdy'
): { key: string; label: string; order: number } | null {
  if (val === null || val === undefined || val === '') return null;

  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    const m = MONTH_META[val.getUTCMonth()];
    return m ? { key: m.key, label: m.label, order: m.num } : null;
  }

  if (typeof val === 'number' && Number.isFinite(val)) {
    const intVal = Math.trunc(val);
    if (intVal >= 1 && intVal <= 12) {
      const m = MONTH_META[intVal - 1];
      return { key: m.key, label: m.label, order: m.num };
    }
    if (intVal >= 200001 && intVal <= 209912) {
      const mon = intVal % 100;
      if (mon >= 1 && mon <= 12) {
        const m = MONTH_META[mon - 1];
        return { key: m.key, label: m.label, order: m.num };
      }
    }
    if (intVal >= 2000001 && intVal <= 2099012) {
      const mon = intVal % 1000;
      if (mon >= 1 && mon <= 12) {
        const m = MONTH_META[mon - 1];
        return { key: m.key, label: m.label, order: m.num };
      }
    }
    // Fecha serial de Excel (rango razonable ~1980-2060)
    if (val > 29000 && val < 60000) {
      const parsedDate = XLSX.SSF.parse_date_code(val);
      if (parsedDate && parsedDate.m >= 1 && parsedDate.m <= 12) {
        const m = MONTH_META[parsedDate.m - 1];
        return { key: m.key, label: m.label, order: m.num };
      }
    }
    return null;
  }

  const raw = String(val).trim();
  if (!raw) return null;

  // Quitar sufijo de hora ISO o con espacio si existe (ej. "2026-01-31T06:00:00.000Z" o "1/31/2026 0:00:00")
  const dateStr = raw
    .replace(/(?:T|\s+)\d{1,2}:\d{2}(?::\d{2}(?:\.\d+)?)?(?:Z|[+-]\d{2}:?\d{2})?.*$/i, '')
    .trim();
  const norm = normalizeText(dateStr);
  if (!norm) return null;

  // 1. Coincidencia por palabra/token de mes ANTES de evaluar "acumulado"
  //    (ej. "Junio", "Junio 2026", "Jun-26", "06 - Junio", "Enero2026", "Ene26", "Acumulado a Enero")
  const words = norm.split(' ').filter(Boolean);
  for (const m of MONTH_META) {
    if (
      words.some((w) =>
        m.tokens.some(
          (tok) =>
            w === tok ||
            new RegExp(`^(?:\\d{1,4})?${tok}(?:\\d{2,4})?$`).test(w)
        )
      )
    ) {
      return { key: m.key, label: m.label, order: m.num };
    }
  }

  if (norm === 'acumulado' || norm.startsWith('acumulado') || norm === 'todos') {
    return { key: 'acumulado', label: 'Acumulado (Todos los meses)', order: 0 };
  }

  // 2. Códigos de periodo contable / SAP: "P01", "P1", "M01", "Mes 01", "Periodo 1", "Per 01", "001"
  const sapPeriodMatch = norm.match(
    /^(?:mes|periodo|per|month|m|p)\s*0*(\d{1,2})(?:\s+(?:de\s+)?(?:20\d{2}|\d{2}))?$/
  );
  if (sapPeriodMatch) {
    const num = Number(sapPeriodMatch[1]);
    if (num >= 1 && num <= 12) {
      const m = MONTH_META[num - 1];
      return { key: m.key, label: m.label, order: m.num };
    }
  }
  if (/^00[1-9]$|^01[0-2]$/.test(dateStr)) {
    const num = Number(dateStr);
    const m = MONTH_META[num - 1];
    return { key: m.key, label: m.label, order: m.num };
  }

  // 3. Formatos compactos numéricos: "202601", "012026", "2026001", "2026/001", "001/2026"
  if (/^(20\d{2})(0[1-9]|1[0-2])$/.test(dateStr)) {
    const num = Number(dateStr.slice(4, 6));
    const m = MONTH_META[num - 1];
    return { key: m.key, label: m.label, order: m.num };
  }
  if (/^(0[1-9]|1[0-2])(20\d{2})$/.test(dateStr)) {
    const num = Number(dateStr.slice(0, 2));
    const m = MONTH_META[num - 1];
    return { key: m.key, label: m.label, order: m.num };
  }
  if (/^(20\d{2})0(0[1-9]|1[0-2])$/.test(dateStr)) {
    const num = Number(dateStr.slice(5, 7));
    const m = MONTH_META[num - 1];
    return { key: m.key, label: m.label, order: m.num };
  }
  const yearSapPeriod = dateStr.match(/^(20\d{2})[-/.](0?[1-9]|0?1[0-2]|00[1-9]|01[0-2])$/);
  if (yearSapPeriod) {
    const num = Number(yearSapPeriod[2]);
    if (num >= 1 && num <= 12) {
      const m = MONTH_META[num - 1];
      return { key: m.key, label: m.label, order: m.num };
    }
  }
  const sapPeriodYear = dateStr.match(/^(0?[1-9]|0?1[0-2]|00[1-9]|01[0-2])[-/.](20\d{2})$/);
  if (sapPeriodYear) {
    const num = Number(sapPeriodYear[1]);
    if (num >= 1 && num <= 12) {
      const m = MONTH_META[num - 1];
      return { key: m.key, label: m.label, order: m.num };
    }
  }

  // 4. Formatos numéricos de fecha: "2026-06", "2026/06/30", "01/26", "31/01/2026", "1/31/2026", "31/01/26", "6", "06"
  const isoYearMonth = dateStr.match(/^(20\d{2})[-/.](\d{1,2})(?:[-/.]\d{1,2})?$/);
  if (isoYearMonth) {
    const num = Number(isoYearMonth[2]);
    if (num >= 1 && num <= 12) {
      const m = MONTH_META[num - 1];
      return { key: m.key, label: m.label, order: m.num };
    }
  }
  const shortMonthYear = dateStr.match(/^(\d{1,2})[-/.](\d{2})$/);
  if (shortMonthYear) {
    const num = Number(shortMonthYear[1]);
    const yr = Number(shortMonthYear[2]);
    if (num >= 1 && num <= 12 && yr >= 15 && yr <= 49) {
      const m = MONTH_META[num - 1];
      return { key: m.key, label: m.label, order: m.num };
    }
  }
  const fullDateMatch = dateStr.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](20\d{2}|\d{2})$/);
  if (fullDateMatch) {
    const p1 = Number(fullDateMatch[1]);
    const p2 = Number(fullDateMatch[2]);
    let num = 0;
    if (dateOrderHint === 'mdy') {
      num = p1 >= 1 && p1 <= 12 ? p1 : p2 >= 1 && p2 <= 12 ? p2 : 0;
    } else if (dateOrderHint === 'dmy') {
      num = p2 >= 1 && p2 <= 12 ? p2 : p1 >= 1 && p1 <= 12 ? p1 : 0;
    } else {
      num = p2 >= 1 && p2 <= 12 ? p2 : p1 >= 1 && p1 <= 12 ? p1 : 0;
    }
    if (num >= 1 && num <= 12) {
      const m = MONTH_META[num - 1];
      return { key: m.key, label: m.label, order: m.num };
    }
  }
  if (/^\d{1,2}$/.test(norm)) {
    const num = Number(norm);
    if (num >= 1 && num <= 12) {
      const m = MONTH_META[num - 1];
      return { key: m.key, label: m.label, order: m.num };
    }
  }

  return null;
}

function isTotalRowLabel(val: unknown): boolean {
  const n = normalizeText(val);
  return (
    n === 'total' ||
    n === 'grand total' ||
    n === 'total general' ||
    n === 'totales' ||
    n === 'sum total'
  );
}

function findHeaderRowIndex(matrix: unknown[][], keywords: string[]): number {
  const limit = Math.min(matrix.length, 40);
  let bestIdx = 0;
  let bestScore = -1;

  for (let i = 0; i < limit; i++) {
    const row = matrix[i] || [];
    const normalizedCells = row.map((c) => normalizeText(c)).filter(Boolean);
    if (normalizedCells.length < 2) continue;
    let score = 0;
    for (const kw of keywords) {
      const hit =
        kw.length < 4
          ? normalizedCells.some((cell) => cell === kw)
          : normalizedCells.some((cell) => cell.includes(kw));
      if (hit) {
        score += 1;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }
  return bestScore > 0 ? bestIdx : 0;
}

function matrixToObjects(
  matrix: unknown[][],
  headerRowIdx: number,
  allowTwoRowHeader = false
): {
  headers: string[];
  rows: Array<Record<string, unknown>>;
} {
  const rawHeaders = matrix[headerRowIdx] || [];
  let dataStartIdx = headerRowIdx + 1;
  let effectiveHeaders = rawHeaders.map((h) => String(h ?? '').trim());

  // Soporte opcional para encabezados combinados de 2 filas (ej. fila superior H,I,J,K o grupo + fila inferior con nombres reales)
  if (allowTwoRowHeader && headerRowIdx + 1 < matrix.length) {
    const nextRow = matrix[headerRowIdx + 1] || [];
    const subHeaderKeywords = [
      '22000001',
      '22000011',
      'provision',
      'conciliacion',
      'conciliados',
      'declaracion',
      'diferencia',
      'importaciones',
      'monederos',
      'saldo a favor',
      'razon social',
      'contralor',
      'estatus',
      'kpi',
    ];
    const topNorms = rawHeaders.map((c) => normalizeText(c));
    const topHeaderHits = topNorms.filter(
      (cell) => cell && (cell === 'soc' || cell === 'mes' || cell === 'periodo' || subHeaderKeywords.some((kw) => cell.includes(kw)))
    ).length;
    const nextNorms = nextRow.map((c) => normalizeText(c));
    const subHeaderHits = nextNorms.filter(
      (cell) => cell && subHeaderKeywords.some((kw) => cell.includes(kw))
    ).length;
    const hasBigNumbersInNextRow = nextRow.some(
      (c) => typeof c === 'number' && Math.abs(c) >= 100
    );

    if (subHeaderHits >= 2 && !hasBigNumbersInNextRow && topHeaderHits < 4) {
      const maxLen = Math.max(effectiveHeaders.length, nextRow.length);
      const merged: string[] = [];
      for (let col = 0; col < maxLen; col++) {
        const top = String(rawHeaders[col] ?? '').trim();
        const bottom = String(nextRow[col] ?? '').trim();
        if (bottom && (!top || top.length <= 2 || normalizeText(top) === normalizeText(bottom))) {
          merged.push(bottom);
        } else if (top && !bottom) {
          merged.push(top);
        } else if (top && bottom) {
          merged.push(`${top} ${bottom}`.trim());
        } else {
          merged.push('');
        }
      }
      effectiveHeaders = merged;
      dataStartIdx = headerRowIdx + 2;
    }
  }

  const seenCount = new Map<string, number>();
  const headers = effectiveHeaders.map((h, idx) => {
    const base = h || `Columna_${idx + 1}`;
    const count = seenCount.get(base) || 0;
    seenCount.set(base, count + 1);
    return count === 0 ? base : `${base}_${count + 1}`;
  });

  const rows: Array<Record<string, unknown>> = [];
  for (let i = dataStartIdx; i < matrix.length; i++) {
    const row = matrix[i] || [];
    const hasValue = row.some((cell) => cell !== null && cell !== undefined && String(cell).trim() !== '');
    if (!hasValue) continue;
    const obj: Record<string, unknown> = {};
    headers.forEach((h, idx) => {
      obj[h] = row[idx] ?? '';
    });
    rows.push(obj);
  }
  return { headers, rows };
}

function findMatchingKey(keys: string[], aliases: string[]): string | undefined {
  // 1. Coincidencia normalizada exacta
  for (const alias of aliases) {
    const normAlias = normalizeText(alias);
    if (!normAlias) continue;
    const exactKey = keys.find((k) => normalizeText(k) === normAlias);
    if (exactKey !== undefined) return exactKey;
  }
  // 2. Coincidencia parcial segura (solo aliases con >= 4 caracteres para evitar colisiones como "soc" en "razon social")
  for (const alias of aliases) {
    const normAlias = normalizeText(alias);
    if (normAlias.length < 4) continue;
    const partialKey = keys.find((k) => normalizeText(k).includes(normAlias));
    if (partialKey !== undefined) return partialKey;
  }
  return undefined;
}

function getColumnValue(row: Record<string, unknown>, aliases: string[]): unknown {
  const key = findMatchingKey(Object.keys(row), aliases);
  return key !== undefined ? row[key] : undefined;
}

function hasMatchingColumn(headers: string[], aliases: string[]): boolean {
  return findMatchingKey(headers, aliases) !== undefined;
}

function detectColumnDateOrder(
  rows: Array<Record<string, unknown>>,
  colKey: string | undefined
): 'dmy' | 'mdy' | undefined {
  if (!colKey || rows.length === 0) return undefined;
  const limit = Math.min(rows.length, 500);
  for (let i = 0; i < limit; i++) {
    const raw = rows[i][colKey];
    if (typeof raw !== 'string') continue;
    const cleaned = raw
      .trim()
      .replace(/(?:T|\s+)\d{1,2}:\d{2}.*$/i, '')
      .trim();
    const m = cleaned.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](20\d{2}|\d{2})$/);
    if (!m) continue;
    const p1 = Number(m[1]);
    const p2 = Number(m[2]);
    if (p2 > 12 && p1 >= 1 && p1 <= 12) return 'mdy';
    if (p1 > 12 && p2 >= 1 && p2 <= 12) return 'dmy';
  }
  return undefined;
}

/**
 * Encuentra la mejor columna de Mes/Periodo evaluando aliases + palabra "mes"
 * y verificando qué columna contiene realmente valores de mes válidos en las filas.
 */
function findBestMonthColumnKey(
  headers: string[],
  rows: Array<Record<string, unknown>>,
  aliases: string[]
): string | undefined {
  const candidates: string[] = [];
  const pushCandidate = (k: string | undefined) => {
    if (k && !candidates.includes(k)) candidates.push(k);
  };

  for (const alias of aliases) {
    const normAlias = normalizeText(alias);
    if (!normAlias) continue;
    for (const h of headers) {
      if (normalizeText(h) === normAlias) pushCandidate(h);
    }
  }
  for (const alias of aliases) {
    const normAlias = normalizeText(alias);
    if (normAlias.length < 4) continue;
    for (const h of headers) {
      if (normalizeText(h).includes(normAlias)) pushCandidate(h);
    }
  }
  for (const h of headers) {
    const words = normalizeText(h).split(' ').filter(Boolean);
    if (
      words.includes('mes') ||
      words.includes('meses') ||
      words.includes('month') ||
      words.includes('periodo') ||
      words.includes('per') ||
      words.includes('poper')
    ) {
      pushCandidate(h);
    }
  }

  if (candidates.length === 0) return undefined;
  if (candidates.length === 1 || rows.length === 0) return candidates[0];

  let bestKey = candidates[0];
  let bestValidCount = -1;
  const sample = rows.slice(0, 2000);

  for (const cand of candidates) {
    const dateOrder = detectColumnDateOrder(sample, cand);
    let validCount = 0;
    for (const row of sample) {
      const m = parseMonthKey(row[cand], dateOrder);
      if (m && m.key !== 'acumulado') {
        validCount += 1;
        if (validCount >= 50) break;
      }
    }
    if (validCount > bestValidCount) {
      bestValidCount = validCount;
      bestKey = cand;
    }
  }

  return bestKey;
}

interface IvaRawDetailRow {
  sociedadRow: IvaDetalleSociedadRow;
  movimientoRow: IvaMovimientosSociedadRow;
  kpiValid: boolean;
  monthKey: string | null;
  monthLabel: string | null;
  monthOrder: number;
}

function rollUpIvaContraloresFromSociedades(
  sociedadRows: IvaDetalleSociedadRow[],
  periodLabel: string,
  validKpiFlags?: boolean[]
): { rows: IvaResumenContralorRow[]; total: IvaResumenContralorRow } {
  const map = new Map<
    string,
    {
      socSet: Set<string>;
      cuenta22000011: number;
      declaracionMensual: number;
      movimientosConciliacion: number;
      diferenciaReal: number;
      kpiSum: number;
      kpiCount: number;
      count: number;
    }
  >();

  let globalKpiSum = 0;
  let globalKpiCount = 0;

  sociedadRows.forEach((r, idx) => {
    const key = r.contralor?.trim() || 'Sin Contralor';
    const current = map.get(key) || {
      socSet: new Set<string>(),
      cuenta22000011: 0,
      declaracionMensual: 0,
      movimientosConciliacion: 0,
      diferenciaReal: 0,
      kpiSum: 0,
      kpiCount: 0,
      count: 0,
    };
    if (r.sociedad) current.socSet.add(r.sociedad);
    current.cuenta22000011 += r.cuenta22000011;
    current.declaracionMensual += r.declaracionMensual;
    current.movimientosConciliacion += r.movimientosConciliacion;
    current.diferenciaReal += r.diferenciaReal;
    const isKpiValid = validKpiFlags ? validKpiFlags[idx] : true;
    if (isKpiValid) {
      current.kpiSum += r.kpi;
      current.kpiCount += 1;
      globalKpiSum += r.kpi;
      globalKpiCount += 1;
    }
    current.count += 1;
    map.set(key, current);
  });

  const rows: IvaResumenContralorRow[] = Array.from(map.entries())
    .map(([contralor, agg]) => ({
      contralor,
      periodo: periodLabel,
      noSociedades: agg.socSet.size || agg.count,
      cuenta22000011: agg.cuenta22000011,
      declaracionMensual: agg.declaracionMensual,
      movimientosConciliacion: agg.movimientosConciliacion,
      diferenciaReal: agg.diferenciaReal,
      kpi: agg.kpiCount > 0 ? Number((agg.kpiSum / agg.kpiCount).toFixed(1)) : 0,
    }))
    .sort((a, b) => a.contralor.localeCompare(b.contralor));

  const grandKpi =
    globalKpiCount > 0
      ? Number((globalKpiSum / globalKpiCount).toFixed(1))
      : rows.length > 0
        ? Number((rows.reduce((a, b) => a + b.kpi, 0) / rows.length).toFixed(1))
        : 0;

  const uniqueSociedadesCount = new Set(sociedadRows.map((r) => r.sociedad).filter(Boolean)).size;
  const total: IvaResumenContralorRow = {
    contralor: 'TOTAL',
    periodo: periodLabel,
    noSociedades: uniqueSociedadesCount || rows.reduce((a, b) => a + b.noSociedades, 0),
    cuenta22000011: rows.reduce((a, b) => a + b.cuenta22000011, 0),
    declaracionMensual: rows.reduce((a, b) => a + b.declaracionMensual, 0),
    movimientosConciliacion: rows.reduce((a, b) => a + b.movimientosConciliacion, 0),
    diferenciaReal: rows.reduce((a, b) => a + b.diferenciaReal, 0),
    kpi: grandKpi,
  };

  return { rows, total };
}

interface IsrRawDetailRow {
  row: IsrSociedadRow;
  kpiValid: boolean;
  monthKey: string | null;
  monthLabel: string | null;
  monthOrder: number;
}

function rollUpIsrContraloresFromSociedades(
  sociedadRows: IsrSociedadRow[],
  periodLabel: string,
  validKpiFlags?: boolean[]
): { rows: IsrContralorRow[]; total: IsrContralorRow } {
  const map = new Map<
    string,
    {
      socSet: Set<string>;
      provisionIsrAnual: number;
      movimientosConciliacion: number;
      totalMovConciliados: number;
      sdo22000001: number;
      provPpIsr: number;
      declaracion: number;
      diferencia: number;
      kpiSum: number;
      kpiCount: number;
      count: number;
    }
  >();

  let globalKpiSum = 0;
  let globalKpiCount = 0;

  sociedadRows.forEach((r, idx) => {
    const key = r.contralor?.trim() || 'Sin Contralor';
    const current = map.get(key) || {
      socSet: new Set<string>(),
      provisionIsrAnual: 0,
      movimientosConciliacion: 0,
      totalMovConciliados: 0,
      sdo22000001: 0,
      provPpIsr: 0,
      declaracion: 0,
      diferencia: 0,
      kpiSum: 0,
      kpiCount: 0,
      count: 0,
    };
    if (r.numSociedad) current.socSet.add(r.numSociedad);
    current.provisionIsrAnual += r.provisionIsrAnual ?? 0;
    current.movimientosConciliacion += r.movimientosConciliacion ?? 0;
    current.totalMovConciliados += r.totalMovConciliados ?? 0;
    current.sdo22000001 += r.sdo22000001 ?? 0;
    current.provPpIsr += r.provPpIsr ?? 0;
    current.declaracion += r.declaracion ?? 0;
    current.diferencia += r.diferencia ?? 0;
    const isKpiValid = validKpiFlags ? validKpiFlags[idx] : true;
    if (isKpiValid) {
      current.kpiSum += r.kpi;
      current.kpiCount += 1;
      globalKpiSum += r.kpi;
      globalKpiCount += 1;
    }
    current.count += 1;
    map.set(key, current);
  });

  const rows: IsrContralorRow[] = Array.from(map.entries())
    .map(([label, agg], idx) => ({
      id: `isr-c-auto-${idx}`,
      rowLabel: label,
      contralor: label,
      periodo: periodLabel,
      mes: periodLabel,
      sociedadesACargo: agg.socSet.size || agg.count,
      provisionIsrAnual: agg.provisionIsrAnual,
      movimientosConciliacion: agg.movimientosConciliacion,
      totalMovConciliados: agg.totalMovConciliados,
      sdo22000001: agg.sdo22000001,
      cta22000001: agg.sdo22000001,
      provPpIsr: agg.provPpIsr,
      declaracion: agg.declaracion,
      imptosConsolidacion: null,
      diferencia: agg.diferencia,
      diferenciaReal: agg.diferencia,
      kpi: agg.kpiCount > 0 ? Number((agg.kpiSum / agg.kpiCount).toFixed(1)) : 0,
    }))
    .sort((a, b) => a.rowLabel.localeCompare(b.rowLabel));

  const sdoTotal = rows.reduce((a, b) => a + b.sdo22000001, 0);
  const diffTotal = rows.reduce((a, b) => a + b.diferencia, 0);
  const grandKpi =
    globalKpiCount > 0
      ? Number((globalKpiSum / globalKpiCount).toFixed(1))
      : rows.length > 0
        ? Number((rows.reduce((a, b) => a + b.kpi, 0) / rows.length).toFixed(1))
        : 0;

  const total: IsrContralorRow = {
    id: 'isr-c-total-auto',
    rowLabel: 'TOTAL',
    contralor: 'TOTAL',
    periodo: periodLabel,
    mes: periodLabel,
    sociedadesACargo: rows.reduce((a, b) => a + b.sociedadesACargo, 0),
    provisionIsrAnual: rows.reduce((a, b) => a + (b.provisionIsrAnual ?? 0), 0),
    movimientosConciliacion: rows.reduce((a, b) => a + (b.movimientosConciliacion ?? 0), 0),
    totalMovConciliados: rows.reduce((a, b) => a + (b.totalMovConciliados ?? 0), 0),
    sdo22000001: sdoTotal,
    cta22000001: sdoTotal,
    provPpIsr: rows.reduce((a, b) => a + (b.provPpIsr ?? 0), 0),
    declaracion: rows.reduce((a, b) => a + (b.declaracion ?? 0), 0),
    imptosConsolidacion: null,
    diferencia: diffTotal,
    diferenciaReal: diffTotal,
    kpi: grandKpi,
  };

  return { rows, total };
}

export interface ParsedKpiUploadResult {
  kpiId: KpiId;
  periodKey: string;
  periodLabel: string;
  payload: KpiPeriodPayload;
  warnings: string[];
  detectedSheets: string[];
  sourceSheetName?: string;
  detectedColumns?: string[];
  batchPeriods?: Record<string, IsrPeriodOverrideData | IvaPeriodOverrideData>;
}

export async function parseKpiExcelFile(
  file: File,
  kpiId: KpiId,
  periodKey: string,
  periodLabel: string,
  uploadedBy = 'Usuario Tablero'
): Promise<ParsedKpiUploadResult> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const sheetNames = workbook.SheetNames;

  if (sheetNames.length === 0) {
    throw new Error('El archivo no contiene hojas de cálculo.');
  }

  if (kpiId === 'rubro-iva') {
    return parseIvaWorkbook(workbook, file.name, periodKey, periodLabel, uploadedBy);
  }

  if (kpiId === 'rubro-isr') {
    return parseIsrWorkbook(workbook, file.name, periodKey, periodLabel, uploadedBy);
  }

  return parseGenericWorkbook(workbook, kpiId, file.name, periodKey, periodLabel, uploadedBy);
}

// Aliases exactos de las columnas de IVA (coinciden con los encabezados del Tablero y Base Tablero)
const IVA_COL_SOC = [
  'Sociedad',
  'Soc',
  'Num. Sociedad',
  'Num Sociedad',
  'No. Sociedad',
  'No Sociedad',
  'Número Sociedad',
  'Clave Sociedad',
];
const IVA_COL_RAZON = [
  'Razón Social',
  'Razon Social',
  'Denominación',
  'Denominacion',
  'Nombre Sociedad',
];
const IVA_COL_CONTRALOR = ['Contralor', 'Contralor Responsable', 'Responsable'];
const IVA_COL_MES = [
  'Mes',
  'Periodo',
  'Período',
  'Mes Periodo',
  'Mes / Periodo',
  'Mes Año',
  'Mes / Año',
  'Año / Mes',
  'Año Mes',
  'Ejercicio / Mes',
  'Ejercicio Mes',
  'Mes Contable',
  'Mes Fiscal',
  'Mes Cierre',
  'Mes de Cierre',
  'Mes Calculo',
  'Mes Declaracion',
  'Meses',
  'Periodo Contable',
  'Periodo Fiscal',
  'Periodo de Cierre',
  'Per',
  'Poper',
  'Fecha',
  'Fecha Contable',
  'Fecha Cierre',
  'F. Cierre',
  'Fec Cierre',
  'Month',
];
const IVA_COL_CTA = [
  'Cuenta 22000011',
  'Sum of cuenta 22000011',
  'Saldo 22000011',
  'Sdo 22000011',
  'Saldo Cuenta 22000011',
  'Cta 22000011',
  '22000011',
];
const IVA_COL_DECL = [
  'Declaración mensual',
  'Declaración Mensual',
  'Declaracion mensual',
  'Sum of Declaración mensual',
  'Declaración IVA',
  'Declaracion IVA',
  'Declaración',
  'Declaracion',
];
const IVA_COL_IMPORTACIONES = [
  'IVA importaciones',
  'IVA Importaciones',
  'Sum of IVA importaciones',
  'Importaciones',
];
const IVA_COL_MONEDEROS = [
  'IVA redención monederos',
  'IVA Redención Monederos',
  'IVA redencion monederos',
  'Sum of IVA redención monederos',
  'Redención Monederos',
  'Redencion Monederos',
  'Monederos',
];
const IVA_COL_SALDO_FAVOR = [
  'Saldo a favor',
  'Saldo a Favor',
  'Sum of Saldo a favor',
  'Saldo Favor',
];
const IVA_COL_MOV = [
  'Total Movimientos en Conciliación',
  'Total Movimientos en Conciliacion',
  'Movimientos en Conciliación',
  'Movimientos en Conciliacion',
  'Sum of Total Movimientos en Conciliación',
  'Sum of Movimientos en Conciliación',
  'Movimientos Conciliacion',
  'Movimientos',
];
const IVA_COL_DIF = [
  'Diferencia por Conciliar',
  'Diferencia por conciliar',
  'Diferencia Real',
  'Diferencia real',
  'Sum of Diferencia',
  'Diferencia por Aclarar',
  'Diferencia',
];
const IVA_COL_KPI = [
  'PROMEDIO KPI',
  'Promedio KPI',
  'KPI',
  'Average of KPI',
  'KPI IVA',
  'Calificación KPI',
  'Calificacion KPI',
];
const IVA_COL_ESTATUS = ['Estatus', 'ESTATUS', 'Estado', 'Status', 'Estatus Conciliacion'];

function buildIvaPeriodPayloadFromRawRows(
  rawDetails: IvaRawDetailRow[],
  pKey: string,
  pLabel: string,
  filename: string,
  uploadedBy: string,
  aggregateBySociedad: boolean,
  includeMovimientos: boolean,
  explicitSocTotal?: IvaDetalleSociedadRow,
  explicitMovTotal?: IvaMovimientosSociedadRow
): IvaPeriodOverrideData {
  const underlyingSocRows = rawDetails.map((d) => d.sociedadRow);
  const underlyingValidFlags = rawDetails.map((d) => d.kpiValid);

  // 1. Detalle por Contralor (agrupado directo desde los registros base para preservar Average of KPI exacto)
  const rolled = rollUpIvaContraloresFromSociedades(underlyingSocRows, pLabel, underlyingValidFlags);

  // 2. Detalle por sociedad & 3. Movimientos en conciliación
  let finalSociedadRows: IvaDetalleSociedadRow[];
  let finalMovimientosRows: IvaMovimientosSociedadRow[] | undefined;

  if (aggregateBySociedad) {
    const socMap = new Map<
      string,
      {
        sociedad: string;
        razonSocial: string;
        contralor?: string;
        estatus?: string;
        cuenta22000011: number;
        declaracionMensual: number;
        movimientosConciliacion: number;
        diferenciaReal: number;
        ivaImportaciones: number;
        ivaRedencionMonederos: number;
        saldoAFavor: number;
        kpiSum: number;
        kpiCount: number;
        lastOrder: number;
      }
    >();

    for (const item of rawDetails) {
      const s = item.sociedadRow;
      const m = item.movimientoRow;
      const key = s.sociedad || s.razonSocial;
      const existing = socMap.get(key);
      if (!existing) {
        socMap.set(key, {
          sociedad: s.sociedad,
          razonSocial: s.razonSocial,
          contralor: s.contralor,
          estatus: s.estatus,
          cuenta22000011: s.cuenta22000011,
          declaracionMensual: s.declaracionMensual,
          movimientosConciliacion: s.movimientosConciliacion,
          diferenciaReal: s.diferenciaReal,
          ivaImportaciones: m.ivaImportaciones,
          ivaRedencionMonederos: m.ivaRedencionMonederos,
          saldoAFavor: m.saldoAFavor,
          kpiSum: item.kpiValid ? s.kpi : 0,
          kpiCount: item.kpiValid ? 1 : 0,
          lastOrder: item.monthOrder,
        });
      } else {
        existing.cuenta22000011 += s.cuenta22000011;
        existing.declaracionMensual += s.declaracionMensual;
        existing.movimientosConciliacion += s.movimientosConciliacion;
        existing.diferenciaReal += s.diferenciaReal;
        existing.ivaImportaciones += m.ivaImportaciones;
        existing.ivaRedencionMonederos += m.ivaRedencionMonederos;
        existing.saldoAFavor += m.saldoAFavor;
        if (item.kpiValid) {
          existing.kpiSum += s.kpi;
          existing.kpiCount += 1;
        }
        if (s.razonSocial && !existing.razonSocial) existing.razonSocial = s.razonSocial;
        if (item.monthOrder >= existing.lastOrder) {
          if (s.contralor) existing.contralor = s.contralor;
          if (s.estatus) existing.estatus = s.estatus;
          existing.lastOrder = item.monthOrder;
        } else if (s.contralor && !existing.contralor) {
          existing.contralor = s.contralor;
        }
      }
    }

    const sortedAgg = Array.from(socMap.values()).sort((a, b) => {
      const na = Number(a.sociedad);
      const nb = Number(b.sociedad);
      if (Number.isFinite(na) && Number.isFinite(nb)) return na - nb;
      return a.sociedad.localeCompare(b.sociedad);
    });

    finalSociedadRows = sortedAgg.map((agg, idx) => ({
      id: `iva-soc-${pKey}-${agg.sociedad || idx}`,
      sociedad: agg.sociedad,
      razonSocial: agg.razonSocial,
      periodo: pLabel,
      cuenta22000011: agg.cuenta22000011,
      declaracionMensual: agg.declaracionMensual,
      movimientosConciliacion: agg.movimientosConciliacion,
      diferenciaReal: agg.diferenciaReal,
      kpi: agg.kpiCount > 0 ? Number((agg.kpiSum / agg.kpiCount).toFixed(1)) : 0,
      contralor: agg.contralor,
      estatus: agg.estatus,
    }));

    if (includeMovimientos) {
      finalMovimientosRows = sortedAgg.map((agg, idx) => ({
        id: `iva-mov-${pKey}-${agg.sociedad || idx}`,
        sociedad: agg.sociedad,
        razonSocial: agg.razonSocial,
        periodo: pLabel,
        ivaImportaciones: agg.ivaImportaciones,
        ivaRedencionMonederos: agg.ivaRedencionMonederos,
        saldoAFavor: agg.saldoAFavor,
        movimientosConciliacion: agg.movimientosConciliacion,
        diferenciaReal: agg.diferenciaReal,
        kpi: agg.kpiCount > 0 ? Number((agg.kpiSum / agg.kpiCount).toFixed(1)) : 0,
        contralor: agg.contralor,
      }));
    }
  } else {
    finalSociedadRows = rawDetails.map((d, idx) => ({
      ...d.sociedadRow,
      id: `iva-soc-${pKey}-${d.sociedadRow.sociedad || idx}`,
      periodo: pLabel,
    }));
    if (includeMovimientos) {
      finalMovimientosRows = rawDetails.map((d, idx) => ({
        ...d.movimientoRow,
        id: `iva-mov-${pKey}-${d.movimientoRow.sociedad || idx}`,
        periodo: pLabel,
      }));
    }
  }

  const sociedadTotal: IvaDetalleSociedadRow = explicitSocTotal || {
    id: `iva-soc-total-${pKey}`,
    sociedad: 'TOTAL',
    razonSocial: '',
    periodo: pLabel,
    cuenta22000011: finalSociedadRows.reduce((a, b) => a + b.cuenta22000011, 0),
    declaracionMensual: finalSociedadRows.reduce((a, b) => a + b.declaracionMensual, 0),
    movimientosConciliacion: finalSociedadRows.reduce((a, b) => a + b.movimientosConciliacion, 0),
    diferenciaReal: finalSociedadRows.reduce((a, b) => a + b.diferenciaReal, 0),
    kpi: rolled.total.kpi,
    estatus: 'TOTAL',
  };

  const movimientosTotal: IvaMovimientosSociedadRow | undefined =
    includeMovimientos && finalMovimientosRows
      ? explicitMovTotal || {
          id: `iva-mov-total-${pKey}`,
          sociedad: 'TOTAL',
          razonSocial: '',
          periodo: pLabel,
          ivaImportaciones: finalMovimientosRows.reduce((a, b) => a + b.ivaImportaciones, 0),
          ivaRedencionMonederos: finalMovimientosRows.reduce((a, b) => a + b.ivaRedencionMonederos, 0),
          saldoAFavor: finalMovimientosRows.reduce((a, b) => a + b.saldoAFavor, 0),
          movimientosConciliacion: finalMovimientosRows.reduce((a, b) => a + b.movimientosConciliacion, 0),
          diferenciaReal: finalMovimientosRows.reduce((a, b) => a + b.diferenciaReal, 0),
          kpi: rolled.total.kpi,
        }
      : undefined;

  return {
    contralorRows: rolled.rows,
    contralorTotal: rolled.total,
    sociedadRows: finalSociedadRows,
    sociedadTotal,
    movimientosRows: finalMovimientosRows,
    movimientosTotal,
    meta: {
      updatedAt: new Date().toISOString(),
      filename,
      uploadedBy,
      periodKey: pKey,
      periodLabel: pLabel,
      rowCounts: {
        contralor: rolled.rows.length,
        sociedad: finalSociedadRows.length,
        movimientos: finalMovimientosRows?.length || 0,
      },
      kpiSummary: rolled.total.kpi,
    },
  };
}

function parseBaseTableroIvaSheet(
  sheetName: string,
  sheet: XLSX.WorkSheet,
  filename: string,
  selectedPeriodKey: string,
  selectedPeriodLabel: string,
  uploadedBy: string
): ParsedKpiUploadResult {
  const warnings: string[] = [];
  const detectedSheets: string[] = [];

  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });
  if (matrix.length < 2) {
    throw new Error(`La hoja "${sheetName}" no contiene registros suficientes.`);
  }

  const headerIdx = findHeaderRowIndex(matrix, [
    'sociedad',
    'soc',
    'razon social',
    'contralor',
    '22000011',
    'declaracion',
    'movimientos',
    'importaciones',
    'monederos',
    'saldo a favor',
    'diferencia',
    'kpi',
    'estatus',
    'mes',
    'periodo',
  ]);
  const { headers, rows } = matrixToObjects(matrix, headerIdx, true);
  if (rows.length === 0) {
    throw new Error(`No se encontraron filas de datos debajo de los encabezados en la hoja "${sheetName}".`);
  }

  const hasCtaCol = hasMatchingColumn(headers, IVA_COL_CTA);
  const hasDeclCol = hasMatchingColumn(headers, IVA_COL_DECL);
  const hasImportacionesCol = hasMatchingColumn(headers, IVA_COL_IMPORTACIONES);
  const hasMonederosCol = hasMatchingColumn(headers, IVA_COL_MONEDEROS);
  const hasSaldoFavorCol = hasMatchingColumn(headers, IVA_COL_SALDO_FAVOR);
  const hasMovCol = hasMatchingColumn(headers, IVA_COL_MOV);
  const hasDifCol = hasMatchingColumn(headers, IVA_COL_DIF);
  const hasKpiCol = hasMatchingColumn(headers, IVA_COL_KPI);
  if (!hasCtaCol && !hasDeclCol && !hasMovCol && !hasDifCol && !hasKpiCol) {
    throw new Error(
      `La hoja "${sheetName}" no contiene columnas numéricas de IVA (Cuenta 22000011, Declaración, Diferencia o KPI).`
    );
  }
  const mesColKey = findBestMonthColumnKey(headers, rows, IVA_COL_MES);
  const mesDateOrder = detectColumnDateOrder(rows, mesColKey);
  const includeMovimientos = hasImportacionesCol || hasMonederosCol || hasSaldoFavorCol || hasMovCol;

  const rawDetails: IvaRawDetailRow[] = [];
  let foundSocTotal: IvaDetalleSociedadRow | undefined;
  let foundMovTotal: IvaMovimientosSociedadRow | undefined;
  let fallbackContralorCount = 0;
  let lastValidMonth: { key: string; label: string; order: number } | null = null;

  rows.forEach((row, idx) => {
    const sociedad = String(getColumnValue(row, IVA_COL_SOC) ?? '').trim();
    const rawRazon = String(getColumnValue(row, IVA_COL_RAZON) ?? '').trim();
    const rawContralor = String(getColumnValue(row, IVA_COL_CONTRALOR) ?? '').trim();

    const cuenta22000011 = parseAccountingNumber(getColumnValue(row, IVA_COL_CTA));
    const declaracionMensual = parseAccountingNumber(getColumnValue(row, IVA_COL_DECL));
    const ivaImportaciones = hasImportacionesCol
      ? parseAccountingNumber(getColumnValue(row, IVA_COL_IMPORTACIONES))
      : 0;
    const ivaRedencionMonederos = hasMonederosCol
      ? parseAccountingNumber(getColumnValue(row, IVA_COL_MONEDEROS))
      : 0;
    const saldoAFavor = hasSaldoFavorCol
      ? parseAccountingNumber(getColumnValue(row, IVA_COL_SALDO_FAVOR))
      : 0;
    const movimientosConciliacion = hasMovCol
      ? parseAccountingNumber(getColumnValue(row, IVA_COL_MOV))
      : ivaImportaciones + ivaRedencionMonederos + saldoAFavor;
    const diferenciaReal = hasDifCol
      ? parseAccountingNumber(getColumnValue(row, IVA_COL_DIF))
      : cuenta22000011 - declaracionMensual - movimientosConciliacion;
    const parsedKpiNullable = parseNullableAccountingNumber(getColumnValue(row, IVA_COL_KPI));
    const kpiVal = parsedKpiNullable ?? 0;

    if (isTotalRowLabel(sociedad) || isTotalRowLabel(rawRazon) || isTotalRowLabel(rawContralor)) {
      foundSocTotal = {
        id: `iva-soc-total-${selectedPeriodKey}`,
        sociedad: 'TOTAL',
        razonSocial: '',
        periodo: selectedPeriodLabel,
        cuenta22000011,
        declaracionMensual,
        movimientosConciliacion,
        diferenciaReal,
        kpi: kpiVal,
        estatus: 'TOTAL',
      };
      foundMovTotal = {
        id: `iva-mov-total-${selectedPeriodKey}`,
        sociedad: 'TOTAL',
        razonSocial: '',
        periodo: selectedPeriodLabel,
        ivaImportaciones,
        ivaRedencionMonederos,
        saldoAFavor,
        movimientosConciliacion,
        diferenciaReal,
        kpi: kpiVal,
      };
      return;
    }

    if (!sociedad && !rawRazon) return;

    let contralor = rawContralor;
    if (!contralor && sociedad) {
      const fb = IVA_SOCIEDAD_FALLBACK_CONTRALOR[sociedad] || SOCIEDAD_FALLBACK_CONTRALOR[sociedad];
      if (fb) {
        contralor = fb;
        fallbackContralorCount += 1;
      }
    }
    const razonSocial =
      rawRazon ||
      (sociedad ? IVA_SOCIEDAD_FALLBACK_RAZON[sociedad] || SOCIEDAD_FALLBACK_RAZON[sociedad] || '' : '');
    const estatus = String(getColumnValue(row, IVA_COL_ESTATUS) ?? '').trim() || undefined;
    const rawMesVal = mesColKey ? row[mesColKey] : undefined;
    let parsedMonth = mesColKey ? parseMonthKey(rawMesVal, mesDateOrder) : null;
    if (parsedMonth) {
      lastValidMonth = parsedMonth.key !== 'acumulado' ? parsedMonth : null;
    } else if (
      mesColKey &&
      (rawMesVal === '' || rawMesVal === null || rawMesVal === undefined) &&
      lastValidMonth
    ) {
      parsedMonth = lastValidMonth;
    }

    const pKeyRow = parsedMonth?.key || selectedPeriodKey;
    const pLabelRow = parsedMonth?.label || selectedPeriodLabel;

    const sociedadRow: IvaDetalleSociedadRow = {
      id: `iva-soc-${pKeyRow}-${sociedad || idx}`,
      sociedad: sociedad || String(idx + 1),
      razonSocial,
      periodo: pLabelRow,
      cuenta22000011,
      declaracionMensual,
      movimientosConciliacion,
      diferenciaReal,
      kpi: kpiVal,
      contralor: contralor || undefined,
      estatus,
    };

    const movimientoRow: IvaMovimientosSociedadRow = {
      id: `iva-mov-${pKeyRow}-${sociedad || idx}`,
      sociedad: sociedad || String(idx + 1),
      razonSocial,
      periodo: pLabelRow,
      ivaImportaciones,
      ivaRedencionMonederos,
      saldoAFavor,
      movimientosConciliacion,
      diferenciaReal,
      kpi: kpiVal,
      contralor: contralor || undefined,
    };

    rawDetails.push({
      sociedadRow,
      movimientoRow,
      kpiValid: parsedKpiNullable !== null,
      monthKey: parsedMonth?.key ?? null,
      monthLabel: parsedMonth?.label ?? null,
      monthOrder: parsedMonth?.order ?? 0,
    });
  });

  if (rawDetails.length === 0) {
    throw new Error(
      `No se encontraron registros válidos de Sociedades de IVA en la hoja "${sheetName}". Verifica que existan las columnas "Sociedad" y "Razón Social".`
    );
  }

  if (fallbackContralorCount > 0) {
    warnings.push(
      `Se completó automáticamente el Contralor en ${fallbackContralorCount} registro(s) usando el catálogo oficial de sociedades de IVA.`
    );
  }

  // Verificar si Base Tablero contiene columna de Mes/Periodo con meses identificados
  const monthGroups = new Map<string, { label: string; order: number; items: IvaRawDetailRow[] }>();
  for (const d of rawDetails) {
    if (d.monthKey && d.monthKey !== 'acumulado') {
      const grp = monthGroups.get(d.monthKey) || {
        label: d.monthLabel || d.monthKey,
        order: d.monthOrder,
        items: [],
      };
      grp.items.push(d);
      monthGroups.set(d.monthKey, grp);
    }
  }

  const sortedMonths = Array.from(monthGroups.entries()).sort((a, b) => a[1].order - b[1].order);

  // Caso A: Multi-mes detectado en Base Tablero -> genera TODOS los meses + Acumulado en lote
  if (sortedMonths.length > 1) {
    const batchPeriods: Record<string, IvaPeriodOverrideData> = {};

    for (const [mKey, grp] of sortedMonths) {
      const hasDupSoc = new Set(grp.items.map((i) => i.sociedadRow.sociedad)).size < grp.items.length;
      batchPeriods[mKey] = buildIvaPeriodPayloadFromRawRows(
        grp.items,
        mKey,
        grp.label,
        filename,
        uploadedBy,
        hasDupSoc,
        includeMovimientos
      );
    }

    const acumuladoPayload = buildIvaPeriodPayloadFromRawRows(
      rawDetails,
      'acumulado',
      'Acumulado (Todos los meses)',
      filename,
      uploadedBy,
      true,
      includeMovimientos
    );
    batchPeriods.acumulado = acumuladoPayload;

    const monthLabels = sortedMonths.map(([, g]) => g.label).join(', ');
    detectedSheets.push(
      `${sheetName} -> ${sortedMonths.length} meses detectados (${monthLabels}) + Acumulado (${rawDetails.length} registros)`
    );
    detectedSheets.push(
      `1. Contralor (${acumuladoPayload.contralorRows?.length || 0}), 2. Sociedad (${acumuladoPayload.sociedadRows?.length || 0})${includeMovimientos ? `, 3. Movimientos (${acumuladoPayload.movimientosRows?.length || 0})` : ''}`
    );

    return {
      kpiId: 'rubro-iva',
      periodKey: 'acumulado',
      periodLabel: `Acumulado + ${sortedMonths.length} meses (${monthLabels})`,
      payload: acumuladoPayload,
      warnings,
      detectedSheets,
      sourceSheetName: sheetName,
      detectedColumns: headers,
      batchPeriods,
    };
  }

  // Caso B: Un solo mes detectado en columna Mes/Periodo
  if (sortedMonths.length === 1) {
    const [detectedKey, grp] = sortedMonths[0];
    const hasDupSoc = new Set(rawDetails.map((i) => i.sociedadRow.sociedad)).size < rawDetails.length;
    const singlePayload = buildIvaPeriodPayloadFromRawRows(
      rawDetails,
      detectedKey,
      grp.label,
      filename,
      uploadedBy,
      hasDupSoc,
      includeMovimientos,
      foundSocTotal,
      foundMovTotal
    );
    if (detectedKey !== selectedPeriodKey) {
      warnings.push(
        `La hoja "${sheetName}" corresponde al periodo "${grp.label}" (detectado automáticamente en la columna Mes/Periodo).`
      );
    }
    detectedSheets.push(`${sheetName} -> 1. Detalle por Contralor (${singlePayload.contralorRows?.length || 0} contralores)`);
    detectedSheets.push(`${sheetName} -> 2. Detalle por sociedad (${singlePayload.sociedadRows?.length || 0} sociedades)`);
    if (singlePayload.movimientosRows?.length) {
      detectedSheets.push(`${sheetName} -> 3. Movimientos en conciliación (${singlePayload.movimientosRows.length} sociedades)`);
    }

    return {
      kpiId: 'rubro-iva',
      periodKey: detectedKey,
      periodLabel: grp.label,
      payload: singlePayload,
      warnings,
      detectedSheets,
      sourceSheetName: sheetName,
      detectedColumns: headers,
    };
  }

  // Caso C: Sin columna de Mes/Periodo -> aplica al periodo seleccionado en el modal
  const hasDupSoc = new Set(rawDetails.map((i) => i.sociedadRow.sociedad)).size < rawDetails.length;
  const payload = buildIvaPeriodPayloadFromRawRows(
    rawDetails,
    selectedPeriodKey,
    selectedPeriodLabel,
    filename,
    uploadedBy,
    hasDupSoc,
    includeMovimientos,
    foundSocTotal,
    foundMovTotal
  );

  detectedSheets.push(`${sheetName} -> 1. Detalle por Contralor (${payload.contralorRows?.length || 0} contralores)`);
  detectedSheets.push(`${sheetName} -> 2. Detalle por sociedad (${payload.sociedadRows?.length || 0} sociedades)`);
  if (payload.movimientosRows?.length) {
    detectedSheets.push(`${sheetName} -> 3. Movimientos en conciliación (${payload.movimientosRows.length} sociedades)`);
  }

  return {
    kpiId: 'rubro-iva',
    periodKey: selectedPeriodKey,
    periodLabel: selectedPeriodLabel,
    payload,
    warnings,
    detectedSheets,
    sourceSheetName: sheetName,
    detectedColumns: headers,
  };
}

export function buildWorkbookFromSheetMatrices(
  sheets: Array<{ title: string; values: unknown[][] }>
): XLSX.WorkBook {
  const wb = XLSX.utils.book_new();
  const usedNames = new Set<string>();
  for (let i = 0; i < sheets.length; i++) {
    const s = sheets[i];
    const ws = XLSX.utils.aoa_to_sheet(Array.isArray(s.values) ? s.values : []);
    let baseName = String(s.title || `Hoja_${i + 1}`)
      .replace(/[\\/?*[\]:]/g, ' ')
      .trim()
      .slice(0, 31) || `Hoja_${i + 1}`;
    let finalName = baseName;
    let suffix = 1;
    while (usedNames.has(finalName.toLowerCase())) {
      const tag = `_${suffix++}`;
      finalName = `${baseName.slice(0, 31 - tag.length)}${tag}`;
    }
    usedNames.add(finalName.toLowerCase());
    XLSX.utils.book_append_sheet(wb, ws, finalName);
  }
  return wb;
}

export function parseIvaWorkbook(
  workbook: XLSX.WorkBook,
  filename: string,
  periodKey: string,
  periodLabel: string,
  uploadedBy: string
): ParsedKpiUploadResult {
  // PRIORIDAD 1: Buscar hoja exacta "Base" (o "Base IVA" / "Base Tablero") sin importar mayúsculas/espacios extra
  const baseSheetName =
    workbook.SheetNames.find((name) => {
      const n = normalizeText(name);
      return n === 'base' || n === 'base iva';
    }) ||
    workbook.SheetNames.find((name) => {
      const n = normalizeText(name);
      return n === 'base tablero' || n === 'base tablero iva' || n === 'basetablero';
    });

  if (baseSheetName) {
    return parseBaseTableroIvaSheet(
      baseSheetName,
      workbook.Sheets[baseSheetName],
      filename,
      periodKey,
      periodLabel,
      uploadedBy
    );
  }

  // PRIORIDAD 2: Si el archivo tiene una única hoja con columnas de sociedad + Cuenta 22000011, procesarla igual que Base Tablero
  if (workbook.SheetNames.length === 1) {
    const soleName = workbook.SheetNames[0];
    const soleSheet = workbook.Sheets[soleName];
    const previewMatrix = XLSX.utils.sheet_to_json<unknown[]>(soleSheet, { header: 1, defval: '' });
    if (previewMatrix.length >= 2) {
      const hIdx = findHeaderRowIndex(previewMatrix, ['sociedad', 'soc', 'razon social', '22000011', 'declaracion', 'diferencia']);
      const { headers } = matrixToObjects(previewMatrix, hIdx, true);
      if (hasMatchingColumn(headers, IVA_COL_SOC) && hasMatchingColumn(headers, IVA_COL_CTA)) {
        return parseBaseTableroIvaSheet(soleName, soleSheet, filename, periodKey, periodLabel, uploadedBy);
      }
    }
  }

  // RESPALDO: Libros multi-hoja (1. Detalle Contralor / 2. Detalle Sociedad / 3. Movimientos)
  const warnings: string[] = [];
  const detectedSheets: string[] = [];

  let contralorRows: IvaResumenContralorRow[] | undefined;
  let contralorTotal: IvaResumenContralorRow | undefined;
  let sociedadRows: IvaDetalleSociedadRow[] | undefined;
  let sociedadTotal: IvaDetalleSociedadRow | undefined;
  let movimientosRows: IvaMovimientosSociedadRow[] | undefined;
  let movimientosTotal: IvaMovimientosSociedadRow | undefined;

  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });
    if (matrix.length < 2) continue;

    const headerIdx = findHeaderRowIndex(matrix, [
      'contralor',
      'sociedad',
      'razon',
      '22000011',
      'declaracion',
      'diferencia',
      'importaciones',
      'monederos',
      'kpi',
    ]);
    const { headers, rows } = matrixToObjects(matrix, headerIdx, true);
    if (rows.length === 0) continue;

    const normSheet = normalizeText(sheetName);
    const normHeaders = headers.map((h) => normalizeText(h));

    const hasIvaNumericCol =
      hasMatchingColumn(headers, IVA_COL_CTA) ||
      hasMatchingColumn(headers, IVA_COL_DECL) ||
      hasMatchingColumn(headers, IVA_COL_MOV) ||
      hasMatchingColumn(headers, IVA_COL_DIF) ||
      hasMatchingColumn(headers, IVA_COL_KPI) ||
      hasMatchingColumn(headers, IVA_COL_IMPORTACIONES);
    if (!hasIvaNumericCol) continue;

    const hasMovColumns =
      normHeaders.some((h) => h.includes('importacion')) ||
      normHeaders.some((h) => h.includes('monedero')) ||
      normHeaders.some((h) => h.includes('saldo a favor'));
    const hasSocColumns =
      normHeaders.some((h) => h.includes('razon social')) ||
      (normHeaders.some((h) => h === 'sociedad' || h === 'soc' || h.includes('num sociedad') || h.includes('no sociedad')) &&
        !normHeaders.some((h) => h.includes('num de sociedades') || h.includes('no sociedades')));
    const hasContralorColumn = normHeaders.some((h) => h.includes('contralor'));

    if (hasMovColumns || normSheet.includes('movimiento') || normSheet.startsWith('3')) {
      const parsed: IvaMovimientosSociedadRow[] = [];
      let foundTotal: IvaMovimientosSociedadRow | undefined;

      rows.forEach((row, idx) => {
        const sociedad = String(getColumnValue(row, IVA_COL_SOC) ?? '').trim();
        const rawRazon = String(getColumnValue(row, IVA_COL_RAZON) ?? '').trim();
        const rawContralor = String(getColumnValue(row, IVA_COL_CONTRALOR) ?? '').trim();
        const contralor =
          rawContralor ||
          (sociedad ? IVA_SOCIEDAD_FALLBACK_CONTRALOR[sociedad] || SOCIEDAD_FALLBACK_CONTRALOR[sociedad] || '' : '');
        const razonSocial =
          rawRazon ||
          (sociedad ? IVA_SOCIEDAD_FALLBACK_RAZON[sociedad] || SOCIEDAD_FALLBACK_RAZON[sociedad] || '' : '');

        const item: IvaMovimientosSociedadRow = {
          id: `iva-mov-${periodKey}-${sociedad || idx}`,
          sociedad: sociedad || String(idx + 1),
          razonSocial,
          periodo: periodLabel,
          ivaImportaciones: parseAccountingNumber(getColumnValue(row, IVA_COL_IMPORTACIONES)),
          ivaRedencionMonederos: parseAccountingNumber(getColumnValue(row, IVA_COL_MONEDEROS)),
          saldoAFavor: parseAccountingNumber(getColumnValue(row, IVA_COL_SALDO_FAVOR)),
          movimientosConciliacion: parseAccountingNumber(getColumnValue(row, IVA_COL_MOV)),
          diferenciaReal: parseAccountingNumber(getColumnValue(row, IVA_COL_DIF)),
          kpi: parseAccountingNumber(getColumnValue(row, IVA_COL_KPI)),
          contralor: contralor || undefined,
        };

        if (isTotalRowLabel(sociedad) || isTotalRowLabel(rawRazon)) {
          foundTotal = { ...item, sociedad: 'TOTAL', razonSocial: '' };
        } else if (sociedad || rawRazon) {
          parsed.push(item);
        }
      });

      if (parsed.length > 0) {
        movimientosRows = parsed;
        movimientosTotal = foundTotal || {
          id: `iva-mov-total-${periodKey}`,
          sociedad: 'TOTAL',
          razonSocial: '',
          periodo: periodLabel,
          ivaImportaciones: parsed.reduce((a, b) => a + b.ivaImportaciones, 0),
          ivaRedencionMonederos: parsed.reduce((a, b) => a + b.ivaRedencionMonederos, 0),
          saldoAFavor: parsed.reduce((a, b) => a + b.saldoAFavor, 0),
          movimientosConciliacion: parsed.reduce((a, b) => a + b.movimientosConciliacion, 0),
          diferenciaReal: parsed.reduce((a, b) => a + b.diferenciaReal, 0),
          kpi: Number((parsed.reduce((a, b) => a + b.kpi, 0) / parsed.length).toFixed(1)),
        };
        detectedSheets.push(`${sheetName} -> 3. Movimientos (${parsed.length} filas)`);
      }
      continue;
    }

    if (hasSocColumns || normSheet.includes('sociedad') || normSheet.startsWith('2')) {
      const parsed: IvaDetalleSociedadRow[] = [];
      let foundTotal: IvaDetalleSociedadRow | undefined;

      rows.forEach((row, idx) => {
        const sociedad = String(getColumnValue(row, IVA_COL_SOC) ?? '').trim();
        const rawRazon = String(getColumnValue(row, IVA_COL_RAZON) ?? '').trim();
        const rawContralor = String(getColumnValue(row, IVA_COL_CONTRALOR) ?? '').trim();
        const contralor =
          rawContralor ||
          (sociedad ? IVA_SOCIEDAD_FALLBACK_CONTRALOR[sociedad] || SOCIEDAD_FALLBACK_CONTRALOR[sociedad] || '' : '');
        const razonSocial =
          rawRazon ||
          (sociedad ? IVA_SOCIEDAD_FALLBACK_RAZON[sociedad] || SOCIEDAD_FALLBACK_RAZON[sociedad] || '' : '');

        const item: IvaDetalleSociedadRow = {
          id: `iva-soc-${periodKey}-${sociedad || idx}`,
          sociedad: sociedad || String(idx + 1),
          razonSocial,
          periodo: periodLabel,
          cuenta22000011: parseAccountingNumber(getColumnValue(row, IVA_COL_CTA)),
          declaracionMensual: parseAccountingNumber(getColumnValue(row, IVA_COL_DECL)),
          movimientosConciliacion: parseAccountingNumber(getColumnValue(row, IVA_COL_MOV)),
          diferenciaReal: parseAccountingNumber(getColumnValue(row, IVA_COL_DIF)),
          kpi: parseAccountingNumber(getColumnValue(row, IVA_COL_KPI)),
          contralor: contralor || undefined,
          estatus: String(getColumnValue(row, IVA_COL_ESTATUS) ?? '').trim() || undefined,
        };

        if (isTotalRowLabel(sociedad) || isTotalRowLabel(rawRazon)) {
          foundTotal = { ...item, sociedad: 'TOTAL', razonSocial: '', estatus: 'TOTAL' };
        } else if (sociedad || rawRazon) {
          parsed.push(item);
        }
      });

      if (parsed.length > 0) {
        sociedadRows = parsed;
        sociedadTotal = foundTotal || {
          id: `iva-soc-total-${periodKey}`,
          sociedad: 'TOTAL',
          razonSocial: '',
          periodo: periodLabel,
          cuenta22000011: parsed.reduce((a, b) => a + b.cuenta22000011, 0),
          declaracionMensual: parsed.reduce((a, b) => a + b.declaracionMensual, 0),
          movimientosConciliacion: parsed.reduce((a, b) => a + b.movimientosConciliacion, 0),
          diferenciaReal: parsed.reduce((a, b) => a + b.diferenciaReal, 0),
          kpi: Number((parsed.reduce((a, b) => a + b.kpi, 0) / parsed.length).toFixed(1)),
          estatus: 'TOTAL',
        };
        detectedSheets.push(`${sheetName} -> 2. Detalle por sociedad (${parsed.length} filas)`);
      }
      continue;
    }

    if (hasContralorColumn || normSheet.includes('contralor') || normSheet.startsWith('1')) {
      const parsed: IvaResumenContralorRow[] = [];
      let foundTotal: IvaResumenContralorRow | undefined;

      rows.forEach((row) => {
        const contralor = String(getColumnValue(row, IVA_COL_CONTRALOR) ?? '').trim();
        if (!contralor) return;

        const item: IvaResumenContralorRow = {
          contralor,
          periodo: periodLabel,
          noSociedades: parseAccountingNumber(
            getColumnValue(row, ['No Sociedades a cargo', 'No. de Sociedades', 'No. Sociedades', 'Num de sociedades', 'Sum of Num de sociedades'])
          ),
          cuenta22000011: parseAccountingNumber(getColumnValue(row, IVA_COL_CTA)),
          declaracionMensual: parseAccountingNumber(getColumnValue(row, IVA_COL_DECL)),
          movimientosConciliacion: parseAccountingNumber(getColumnValue(row, IVA_COL_MOV)),
          diferenciaReal: parseAccountingNumber(getColumnValue(row, IVA_COL_DIF)),
          kpi: parseAccountingNumber(getColumnValue(row, IVA_COL_KPI)),
        };

        if (isTotalRowLabel(contralor)) {
          foundTotal = { ...item, contralor: 'TOTAL' };
        } else {
          parsed.push(item);
        }
      });

      if (parsed.length > 0) {
        contralorRows = parsed;
        contralorTotal = foundTotal || {
          contralor: 'TOTAL',
          periodo: periodLabel,
          noSociedades: parsed.reduce((a, b) => a + b.noSociedades, 0),
          cuenta22000011: parsed.reduce((a, b) => a + b.cuenta22000011, 0),
          declaracionMensual: parsed.reduce((a, b) => a + b.declaracionMensual, 0),
          movimientosConciliacion: parsed.reduce((a, b) => a + b.movimientosConciliacion, 0),
          diferenciaReal: parsed.reduce((a, b) => a + b.diferenciaReal, 0),
          kpi: Number((parsed.reduce((a, b) => a + b.kpi, 0) / parsed.length).toFixed(1)),
        };
        detectedSheets.push(`${sheetName} -> 1. Detalle por Contralor (${parsed.length} filas)`);
      }
    }
  }

  // Si cargaron 2. Detalle por sociedad pero no 1. Detalle por Contralor, agrupar automáticamente
  if (!contralorRows && sociedadRows && sociedadRows.some((r) => Boolean(r.contralor))) {
    const rolled = rollUpIvaContraloresFromSociedades(sociedadRows, periodLabel);
    contralorRows = rolled.rows;
    contralorTotal = rolled.total;
    warnings.push(
      'Se generó automáticamente el resumen "1. Detalle por Contralor" agrupando las sociedades cargadas.'
    );
  }

  if (!contralorRows && !sociedadRows && !movimientosRows) {
    throw new Error(
      'No se encontró la hoja "Base" ni columnas válidas de IVA. Verifica que tu archivo incluya la hoja "Base" o descarga la plantilla oficial de IVA.'
    );
  }

  const payload: IvaPeriodOverrideData = {
    contralorRows,
    contralorTotal,
    sociedadRows,
    sociedadTotal,
    movimientosRows,
    movimientosTotal,
    meta: {
      updatedAt: new Date().toISOString(),
      filename,
      uploadedBy,
      periodKey,
      periodLabel,
      rowCounts: {
        contralor: contralorRows?.length || 0,
        sociedad: sociedadRows?.length || 0,
        movimientos: movimientosRows?.length || 0,
      },
      kpiSummary: contralorTotal?.kpi ?? sociedadTotal?.kpi,
    },
  };

  return {
    kpiId: 'rubro-iva',
    periodKey,
    periodLabel,
    payload,
    warnings,
    detectedSheets,
  };
}

// Aliases exactos de las columnas de ISR (coinciden exactamente con los encabezados del Tablero y Base Tablero)
const ISR_COL_SOC = [
  'Soc',
  'Soc.',
  'Sociedad',
  'No. Soc',
  'No Soc',
  'No. Soc.',
  'N° Soc',
  'Num. Sociedad',
  'Num Sociedad',
  'No. Sociedad',
  'No Sociedad',
  'Número Sociedad',
  'Clave Sociedad',
  'Cve Soc',
  'Cve. Soc',
  'Clave Soc',
  'Empresa',
  'CoCode',
];
const ISR_COL_RAZON = [
  'Razón Social',
  'Razon Social',
  'Denominación',
  'Denominacion',
  'Nombre Sociedad',
];
const ISR_COL_CONTRALOR = ['Contralor', 'Contralor Responsable', 'Responsable'];
const ISR_COL_MES = [
  'Mes',
  'Periodo',
  'Período',
  'Mes Periodo',
  'Mes / Periodo',
  'Mes Año',
  'Mes / Año',
  'Año / Mes',
  'Año Mes',
  'Ejercicio / Mes',
  'Ejercicio Mes',
  'Mes Contable',
  'Mes Fiscal',
  'Mes Cierre',
  'Mes de Cierre',
  'Mes Calculo',
  'Mes Declaracion',
  'Meses',
  'Periodo Contable',
  'Periodo Fiscal',
  'Periodo de Cierre',
  'Per',
  'Poper',
  'Fecha',
  'Fecha Contable',
  'Fecha Cierre',
  'F. Cierre',
  'Fec Cierre',
  'Month',
];
const ISR_COL_SDO = [
  'Sdo 22000001',
  'Saldo 22000001',
  'Saldo Cuenta 22000001',
  'Sdo Cta 22000001',
  'Cuenta 22000001',
  'Cta 22000001',
  '22000001',
];
const ISR_COL_PROV_ANUAL = [
  '(-) Provisión ISR anual',
  'Provisión ISR anual',
  'Provision ISR anual',
  'Provision anual',
  'Prov ISR anual',
  'ISR anual',
];
const ISR_COL_MOV_CONC = [
  '(-) Movimientos en Conciliación',
  'Movimientos en Conciliación',
  'Movimientos en Conciliacion',
  'Movimientos Conciliacion',
  'Mov en Conciliacion',
  'Mov. en Conciliación',
];
const ISR_COL_TOTAL_MOV = [
  '(I+J) Total mov conciliados',
  'Total mov conciliados',
  'Total mov. conciliados',
  'Total Movimientos Conciliados',
  'Total Movimientos en Conciliacion',
];
const ISR_COL_PROV_PP = [
  '(=) Provisión pago provisional ISR (H-K)',
  'Provisión pago provisional ISR (H-K)',
  'Provision pago provisional ISR (H-K)',
  'Provisión pago provisional ISR',
  'Provision pago provisional ISR',
  'Pago provisional ISR',
  'Prov PP ISR',
  'Prov. PP ISR',
  'Provisión PP ISR',
  'Provision PP ISR',
  'PP ISR',
];
const ISR_COL_DECLARACION = [
  'Declaración',
  'Declaracion',
  'Declaración Mensual',
  'Declaracion Mensual',
  'Declaración ISR',
  'Declaracion ISR',
];
const ISR_COL_DIFERENCIA = [
  'DIFERENCIA POR ACLARAR',
  'Diferencia por Aclarar',
  'Diferencia por Conciliar',
  'Diferencia Real',
  'Diferencia',
];
const ISR_COL_KPI = ['KPI', 'Average of KPI', 'Promedio KPI', 'KPI ISR', 'Calificación KPI', 'Calificacion KPI'];
const ISR_COL_ESTATUS = ['ESTATUS', 'Estatus', 'Estado', 'Status', 'Estatus Conciliacion'];

function buildIsrPeriodPayloadFromRawRows(
  rawDetails: IsrRawDetailRow[],
  pKey: string,
  pLabel: string,
  filename: string,
  uploadedBy: string,
  aggregateBySociedad: boolean,
  explicitTotalRow?: IsrSociedadRow
): IsrPeriodOverrideData {
  const underlyingRows = rawDetails.map((d) => d.row);
  const underlyingValidFlags = rawDetails.map((d) => d.kpiValid);

  // 1. Resumen por Contralor (agrupado directo desde los registros detalle para mantener Average of KPI exacto)
  const rolled = rollUpIsrContraloresFromSociedades(underlyingRows, pLabel, underlyingValidFlags);

  // 2. Detalle por Sociedad / Razón Social
  let finalSociedadRows: IsrSociedadRow[];
  if (aggregateBySociedad) {
    const socMap = new Map<
      string,
      {
        numSociedad: string;
        razonSocial: string;
        contralor?: string;
        estatus?: string;
        sdo22000001: number;
        provisionIsrAnual: number;
        movimientosConciliacion: number;
        totalMovConciliados: number;
        provPpIsr: number;
        declaracion: number;
        diferencia: number;
        kpiSum: number;
        kpiCount: number;
        lastOrder: number;
      }
    >();

    for (const item of rawDetails) {
      const r = item.row;
      const key = r.numSociedad || r.razonSocial;
      const existing = socMap.get(key);
      if (!existing) {
        socMap.set(key, {
          numSociedad: r.numSociedad,
          razonSocial: r.razonSocial,
          contralor: r.contralor,
          estatus: r.estatus,
          sdo22000001: r.sdo22000001 ?? 0,
          provisionIsrAnual: r.provisionIsrAnual ?? 0,
          movimientosConciliacion: r.movimientosConciliacion ?? 0,
          totalMovConciliados: r.totalMovConciliados ?? 0,
          provPpIsr: r.provPpIsr ?? 0,
          declaracion: r.declaracion ?? 0,
          diferencia: r.diferencia ?? 0,
          kpiSum: item.kpiValid ? r.kpi : 0,
          kpiCount: item.kpiValid ? 1 : 0,
          lastOrder: item.monthOrder,
        });
      } else {
        existing.sdo22000001 += r.sdo22000001 ?? 0;
        existing.provisionIsrAnual += r.provisionIsrAnual ?? 0;
        existing.movimientosConciliacion += r.movimientosConciliacion ?? 0;
        existing.totalMovConciliados += r.totalMovConciliados ?? 0;
        existing.provPpIsr += r.provPpIsr ?? 0;
        existing.declaracion += r.declaracion ?? 0;
        existing.diferencia += r.diferencia ?? 0;
        if (item.kpiValid) {
          existing.kpiSum += r.kpi;
          existing.kpiCount += 1;
        }
        if (r.razonSocial && !existing.razonSocial) existing.razonSocial = r.razonSocial;
        if (r.contralor && !existing.contralor) existing.contralor = r.contralor;
        if (r.estatus && item.monthOrder >= existing.lastOrder) {
          existing.estatus = r.estatus;
          existing.lastOrder = item.monthOrder;
        }
      }
    }

    finalSociedadRows = Array.from(socMap.values())
      .map((agg, idx) => ({
        id: `isr-soc-${pKey}-${agg.numSociedad || idx}`,
        numSociedad: agg.numSociedad,
        razonSocial: agg.razonSocial,
        periodo: pLabel,
        mes: pLabel,
        sdo22000001: agg.sdo22000001,
        cta22000001: agg.sdo22000001,
        provisionIsrAnual: agg.provisionIsrAnual,
        movimientosConciliacion: agg.movimientosConciliacion,
        totalMovConciliados: agg.totalMovConciliados,
        provPpIsr: agg.provPpIsr,
        declaracion: agg.declaracion,
        diferencia: agg.diferencia,
        diferenciaReal: agg.diferencia,
        kpi: agg.kpiCount > 0 ? Number((agg.kpiSum / agg.kpiCount).toFixed(1)) : 0,
        contralor: agg.contralor,
        estatus: agg.estatus,
      }))
      .sort((a, b) => {
        const na = Number(a.numSociedad);
        const nb = Number(b.numSociedad);
        if (Number.isFinite(na) && Number.isFinite(nb)) return na - nb;
        return a.numSociedad.localeCompare(b.numSociedad);
      });
  } else {
    finalSociedadRows = underlyingRows.map((r, idx) => ({
      ...r,
      id: `isr-soc-${pKey}-${r.numSociedad || idx}`,
      periodo: pLabel,
      mes: pLabel,
    }));
  }

  const sdoSum = finalSociedadRows.reduce((a, b) => a + b.sdo22000001, 0);
  const diffSum = finalSociedadRows.reduce((a, b) => a + b.diferencia, 0);
  const sociedadTotal: IsrSociedadRow = explicitTotalRow || {
    id: `isr-soc-total-${pKey}`,
    numSociedad: 'Total',
    razonSocial: '',
    periodo: pLabel,
    mes: pLabel,
    sdo22000001: sdoSum,
    cta22000001: sdoSum,
    provisionIsrAnual: finalSociedadRows.reduce((a, b) => a + (b.provisionIsrAnual ?? 0), 0),
    movimientosConciliacion: finalSociedadRows.reduce((a, b) => a + (b.movimientosConciliacion ?? 0), 0),
    totalMovConciliados: finalSociedadRows.reduce((a, b) => a + (b.totalMovConciliados ?? 0), 0),
    provPpIsr: finalSociedadRows.reduce((a, b) => a + (b.provPpIsr ?? 0), 0),
    declaracion: finalSociedadRows.reduce((a, b) => a + (b.declaracion ?? 0), 0),
    diferencia: diffSum,
    diferenciaReal: diffSum,
    kpi: rolled.total.kpi,
  };

  const kpiVal = rolled.total.kpi;

  return {
    contralorRows: rolled.rows,
    contralorTotal: rolled.total,
    sociedadRows: finalSociedadRows,
    sociedadTotal,
    kpi: kpiVal,
    meta: {
      updatedAt: new Date().toISOString(),
      filename,
      uploadedBy,
      periodKey: pKey,
      periodLabel: pLabel,
      rowCounts: {
        contralor: rolled.rows.length,
        sociedad: finalSociedadRows.length,
      },
      kpiSummary: kpiVal,
    },
  };
}

function parseBaseTableroIsrSheet(
  sheetName: string,
  sheet: XLSX.WorkSheet,
  filename: string,
  selectedPeriodKey: string,
  selectedPeriodLabel: string,
  uploadedBy: string
): ParsedKpiUploadResult {
  const warnings: string[] = [];
  const detectedSheets: string[] = [];

  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });
  if (matrix.length < 2) {
    throw new Error(`La hoja "${sheetName}" no contiene registros suficientes.`);
  }

  const headerIdx = findHeaderRowIndex(matrix, [
    'soc',
    'sociedad',
    'razon social',
    'contralor',
    '22000001',
    'provision',
    'conciliacion',
    'declaracion',
    'diferencia',
    'kpi',
    'estatus',
    'mes',
    'periodo',
  ]);
  const { headers, rows } = matrixToObjects(matrix, headerIdx, true);
  if (rows.length === 0) {
    throw new Error(`No se encontraron filas de datos debajo de los encabezados en la hoja "${sheetName}".`);
  }

  const hasSdoCol = hasMatchingColumn(headers, ISR_COL_SDO);
  const hasProvAnualCol = hasMatchingColumn(headers, ISR_COL_PROV_ANUAL);
  const hasMovConcCol = hasMatchingColumn(headers, ISR_COL_MOV_CONC);
  const hasTotalMovCol = hasMatchingColumn(headers, ISR_COL_TOTAL_MOV);
  const hasProvPpCol = hasMatchingColumn(headers, ISR_COL_PROV_PP);
  const hasDeclaracionCol = hasMatchingColumn(headers, ISR_COL_DECLARACION);
  const hasDiferenciaCol = hasMatchingColumn(headers, ISR_COL_DIFERENCIA);
  const hasKpiCol = hasMatchingColumn(headers, ISR_COL_KPI);
  if (!hasSdoCol && !hasProvAnualCol && !hasProvPpCol && !hasDeclaracionCol && !hasDiferenciaCol && !hasKpiCol) {
    throw new Error(
      `La hoja "${sheetName}" no contiene columnas numéricas de ISR (Sdo 22000001, Provisión, Declaración, Diferencia o KPI).`
    );
  }
  const mesColKey = findBestMonthColumnKey(headers, rows, ISR_COL_MES);
  const mesDateOrder = detectColumnDateOrder(rows, mesColKey);

  const rawDetails: IsrRawDetailRow[] = [];
  let foundTotalRow: IsrSociedadRow | undefined;
  let fallbackContralorCount = 0;
  let lastValidMonth: { key: string; label: string; order: number } | null = null;

  rows.forEach((row, idx) => {
    const rawSoc = getColumnValue(row, ISR_COL_SOC);
    const numSociedad = String(rawSoc ?? '').trim();
    const rawRazon = String(getColumnValue(row, ISR_COL_RAZON) ?? '').trim();
    const rawContralor = String(getColumnValue(row, ISR_COL_CONTRALOR) ?? '').trim();

    if (isTotalRowLabel(numSociedad) || isTotalRowLabel(rawRazon) || isTotalRowLabel(rawContralor)) {
      const sdoT = parseAccountingNumber(getColumnValue(row, ISR_COL_SDO));
      const provAnualT = parseNullableAccountingNumber(getColumnValue(row, ISR_COL_PROV_ANUAL));
      const movConcT = parseNullableAccountingNumber(getColumnValue(row, ISR_COL_MOV_CONC));
      const totalMovT = hasTotalMovCol
        ? parseNullableAccountingNumber(getColumnValue(row, ISR_COL_TOTAL_MOV))
        : (provAnualT ?? 0) + (movConcT ?? 0);
      const provPpT = hasProvPpCol
        ? parseNullableAccountingNumber(getColumnValue(row, ISR_COL_PROV_PP))
        : sdoT - (totalMovT ?? 0);
      const declT = parseNullableAccountingNumber(getColumnValue(row, ISR_COL_DECLARACION));
      const diffT = hasDiferenciaCol
        ? parseAccountingNumber(getColumnValue(row, ISR_COL_DIFERENCIA))
        : (declT ?? 0) - (provPpT ?? 0);

      foundTotalRow = {
        id: `isr-soc-total-${selectedPeriodKey}`,
        numSociedad: 'Total',
        razonSocial: '',
        periodo: selectedPeriodLabel,
        mes: selectedPeriodLabel,
        sdo22000001: sdoT,
        cta22000001: sdoT,
        provisionIsrAnual: provAnualT,
        movimientosConciliacion: movConcT,
        totalMovConciliados: totalMovT,
        provPpIsr: provPpT,
        declaracion: declT,
        diferencia: diffT,
        diferenciaReal: diffT,
        kpi: parseAccountingNumber(getColumnValue(row, ISR_COL_KPI)),
      };
      return;
    }

    if (!numSociedad && !rawRazon) return;

    let contralor = rawContralor;
    if (!contralor && numSociedad && SOCIEDAD_FALLBACK_CONTRALOR[numSociedad]) {
      contralor = SOCIEDAD_FALLBACK_CONTRALOR[numSociedad];
      fallbackContralorCount += 1;
    }
    const razonSocial = rawRazon || (numSociedad ? SOCIEDAD_FALLBACK_RAZON[numSociedad] || '' : '');

    const sdo = parseAccountingNumber(getColumnValue(row, ISR_COL_SDO));
    const provAnual = hasProvAnualCol
      ? parseNullableAccountingNumber(getColumnValue(row, ISR_COL_PROV_ANUAL))
      : null;
    const movConc = hasMovConcCol
      ? parseNullableAccountingNumber(getColumnValue(row, ISR_COL_MOV_CONC))
      : null;
    const totalMov = hasTotalMovCol
      ? parseNullableAccountingNumber(getColumnValue(row, ISR_COL_TOTAL_MOV))
      : provAnual !== null || movConc !== null
        ? (provAnual ?? 0) + (movConc ?? 0)
        : null;
    const provPp = hasProvPpCol
      ? parseNullableAccountingNumber(getColumnValue(row, ISR_COL_PROV_PP))
      : sdo - (totalMov ?? 0);
    const declaracion = hasDeclaracionCol
      ? parseNullableAccountingNumber(getColumnValue(row, ISR_COL_DECLARACION))
      : null;
    const diferencia = hasDiferenciaCol
      ? parseAccountingNumber(getColumnValue(row, ISR_COL_DIFERENCIA))
      : (declaracion ?? 0) - (provPp ?? 0);

    const parsedKpiNullable = parseNullableAccountingNumber(getColumnValue(row, ISR_COL_KPI));
    const kpiVal = parsedKpiNullable ?? 0;
    const estatus = String(getColumnValue(row, ISR_COL_ESTATUS) ?? '').trim() || undefined;
    const rawMesVal = mesColKey ? row[mesColKey] : undefined;
    let parsedMonth = mesColKey ? parseMonthKey(rawMesVal, mesDateOrder) : null;
    if (parsedMonth) {
      lastValidMonth = parsedMonth.key !== 'acumulado' ? parsedMonth : null;
    } else if (
      mesColKey &&
      (rawMesVal === '' || rawMesVal === null || rawMesVal === undefined) &&
      lastValidMonth
    ) {
      parsedMonth = lastValidMonth;
    }

    const item: IsrSociedadRow = {
      id: `isr-soc-${parsedMonth?.key || selectedPeriodKey}-${numSociedad || idx}`,
      numSociedad: numSociedad || String(idx + 1),
      razonSocial,
      periodo: parsedMonth?.label || selectedPeriodLabel,
      mes: parsedMonth?.label || selectedPeriodLabel,
      sdo22000001: sdo,
      cta22000001: sdo,
      provisionIsrAnual: provAnual,
      movimientosConciliacion: movConc,
      totalMovConciliados: totalMov,
      provPpIsr: provPp,
      declaracion,
      diferencia,
      diferenciaReal: diferencia,
      kpi: kpiVal,
      contralor: contralor || undefined,
      estatus,
    };

    rawDetails.push({
      row: item,
      kpiValid: parsedKpiNullable !== null,
      monthKey: parsedMonth?.key ?? null,
      monthLabel: parsedMonth?.label ?? null,
      monthOrder: parsedMonth?.order ?? 0,
    });
  });

  if (rawDetails.length === 0) {
    throw new Error(
      `No se encontraron registros válidos de Sociedades en la hoja "${sheetName}". Verifica que existan las columnas "Soc" y "Razón Social".`
    );
  }

  if (fallbackContralorCount > 0) {
    warnings.push(
      `Se completó automáticamente el Contralor en ${fallbackContralorCount} registro(s) usando el catálogo oficial de sociedades.`
    );
  }

  // Verificar si Base Tablero contiene columna de Mes/Periodo con meses identificados
  const monthGroups = new Map<string, { label: string; order: number; items: IsrRawDetailRow[] }>();
  for (const d of rawDetails) {
    if (d.monthKey && d.monthKey !== 'acumulado') {
      const grp = monthGroups.get(d.monthKey) || {
        label: d.monthLabel || d.monthKey,
        order: d.monthOrder,
        items: [],
      };
      grp.items.push(d);
      monthGroups.set(d.monthKey, grp);
    }
  }

  const sortedMonths = Array.from(monthGroups.entries()).sort((a, b) => a[1].order - b[1].order);

  // Caso A: Multi-mes detectado en Base Tablero -> genera TODOS los meses + Acumulado en un lote atómico
  if (sortedMonths.length > 1) {
    const batchPeriods: Record<string, IsrPeriodOverrideData> = {};

    for (const [mKey, grp] of sortedMonths) {
      const hasDuplicateSocInMonth =
        new Set(grp.items.map((i) => i.row.numSociedad)).size < grp.items.length;
      batchPeriods[mKey] = buildIsrPeriodPayloadFromRawRows(
        grp.items,
        mKey,
        grp.label,
        filename,
        uploadedBy,
        hasDuplicateSocInMonth
      );
    }

    const acumuladoPayload = buildIsrPeriodPayloadFromRawRows(
      rawDetails,
      'acumulado',
      'Acumulado (Todos los meses)',
      filename,
      uploadedBy,
      true
    );
    batchPeriods.acumulado = acumuladoPayload;

    const monthLabels = sortedMonths.map(([, g]) => g.label).join(', ');
    detectedSheets.push(
      `${sheetName} -> ${sortedMonths.length} meses detectados (${monthLabels}) + Acumulado (${rawDetails.length} registros)`
    );
    detectedSheets.push(
      `1. Resumen por Contralor (${acumuladoPayload.contralorRows?.length || 0} contralores) y 2. Detalle por Sociedad (${acumuladoPayload.sociedadRows?.length || 0} sociedades)`
    );

    return {
      kpiId: 'rubro-isr',
      periodKey: 'acumulado',
      periodLabel: `Acumulado + ${sortedMonths.length} meses (${monthLabels})`,
      payload: acumuladoPayload,
      warnings,
      detectedSheets,
      sourceSheetName: sheetName,
      detectedColumns: headers,
      batchPeriods,
    };
  }

  // Caso B: Un solo mes detectado en columna Mes/Periodo
  if (sortedMonths.length === 1) {
    const [detectedKey, grp] = sortedMonths[0];
    const hasDuplicateSoc =
      new Set(rawDetails.map((i) => i.row.numSociedad)).size < rawDetails.length;
    const singlePayload = buildIsrPeriodPayloadFromRawRows(
      rawDetails,
      detectedKey,
      grp.label,
      filename,
      uploadedBy,
      hasDuplicateSoc,
      foundTotalRow
    );
    if (detectedKey !== selectedPeriodKey) {
      warnings.push(
        `La hoja "${sheetName}" corresponde al periodo "${grp.label}" (detectado automáticamente en la columna Mes/Periodo).`
      );
    }
    detectedSheets.push(`${sheetName} -> 1. Resumen por Contralor (${singlePayload.contralorRows?.length || 0} contralores)`);
    detectedSheets.push(`${sheetName} -> 2. Detalle por Sociedad (${singlePayload.sociedadRows?.length || 0} sociedades)`);

    return {
      kpiId: 'rubro-isr',
      periodKey: detectedKey,
      periodLabel: grp.label,
      payload: singlePayload,
      warnings,
      detectedSheets,
      sourceSheetName: sheetName,
      detectedColumns: headers,
    };
  }

  // Caso C: Sin columna de Mes/Periodo -> aplica al periodo seleccionado en el modal
  const hasDuplicateSoc =
    new Set(rawDetails.map((i) => i.row.numSociedad)).size < rawDetails.length;
  const payload = buildIsrPeriodPayloadFromRawRows(
    rawDetails,
    selectedPeriodKey,
    selectedPeriodLabel,
    filename,
    uploadedBy,
    hasDuplicateSoc,
    foundTotalRow
  );

  detectedSheets.push(`${sheetName} -> 1. Resumen por Contralor (${payload.contralorRows?.length || 0} contralores)`);
  detectedSheets.push(`${sheetName} -> 2. Detalle por Sociedad (${payload.sociedadRows?.length || 0} sociedades)`);

  return {
    kpiId: 'rubro-isr',
    periodKey: selectedPeriodKey,
    periodLabel: selectedPeriodLabel,
    payload,
    warnings,
    detectedSheets,
    sourceSheetName: sheetName,
    detectedColumns: headers,
  };
}

export function parseIsrWorkbook(
  workbook: XLSX.WorkBook,
  filename: string,
  periodKey: string,
  periodLabel: string,
  uploadedBy: string
): ParsedKpiUploadResult {
  // 1. PRIORIDAD ABSOLUTA: Buscar la hoja "Base Tablero", "Base", "Base ISR" o variante
  const baseTableroSheetName =
    workbook.SheetNames.find((name) => {
      const n = normalizeText(name);
      return n === 'base tablero' || n === 'basetablero' || n === 'base tablero isr';
    }) ||
    workbook.SheetNames.find((name) => normalizeText(name).includes('base tablero')) ||
    workbook.SheetNames.find((name) => {
      const n = normalizeText(name);
      return n === 'base' || n === 'base isr' || n.includes('base isr');
    });

  if (baseTableroSheetName) {
    return parseBaseTableroIsrSheet(
      baseTableroSheetName,
      workbook.Sheets[baseTableroSheetName],
      filename,
      periodKey,
      periodLabel,
      uploadedBy
    );
  }

  // 2. PRIORIDAD 2: Buscar hoja con estructura tipo Base (Soc + columnas ISR, priorizando si tiene columna Mes/Periodo)
  let candidateBaseWithMes: string | null = null;
  let candidateBaseWithoutMes: string | null = null;
  for (const name of workbook.SheetNames) {
    const sheet = workbook.Sheets[name];
    const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });
    if (matrix.length < 2) continue;
    const hIdx = findHeaderRowIndex(matrix, [
      'soc',
      'sociedad',
      'razon social',
      'contralor',
      '22000001',
      'provision',
      'declaracion',
      'diferencia',
      'kpi',
      'mes',
      'periodo',
    ]);
    const { headers, rows } = matrixToObjects(matrix, hIdx, true);
    if (rows.length === 0) continue;
    const hasBaseCols =
      hasMatchingColumn(headers, ISR_COL_SOC) &&
      (hasMatchingColumn(headers, ISR_COL_SDO) ||
        hasMatchingColumn(headers, ISR_COL_DIFERENCIA) ||
        hasMatchingColumn(headers, ISR_COL_DECLARACION) ||
        hasMatchingColumn(headers, ISR_COL_PROV_PP));
    if (!hasBaseCols) continue;
    const mKey = findBestMonthColumnKey(headers, rows, ISR_COL_MES);
    if (mKey && rows.some((r) => {
      const pm = parseMonthKey(r[mKey]);
      return Boolean(pm && pm.key !== 'acumulado');
    })) {
      candidateBaseWithMes = name;
      break;
    }
    if (!candidateBaseWithoutMes) {
      candidateBaseWithoutMes = name;
    }
  }

  const detectedBaseSheet =
    candidateBaseWithMes || (workbook.SheetNames.length === 1 ? candidateBaseWithoutMes : null);
  if (detectedBaseSheet) {
    return parseBaseTableroIsrSheet(
      detectedBaseSheet,
      workbook.Sheets[detectedBaseSheet],
      filename,
      periodKey,
      periodLabel,
      uploadedBy
    );
  }

  // 3. PRIORIDAD 3: Hojas individuales por mes (ej. pestañas "Enero", "Febrero 2026", etc.)
  const monthNamedSheets = workbook.SheetNames
    .map((name) => ({ name, parsedMonth: parseMonthKey(name) }))
    .filter((entry): entry is { name: string; parsedMonth: { key: string; label: string; order: number } } =>
      Boolean(entry.parsedMonth && entry.parsedMonth.key !== 'acumulado')
    );

  if (monthNamedSheets.length > 0 && monthNamedSheets.length >= Math.min(2, workbook.SheetNames.length)) {
    const batchPeriods: Record<string, IsrPeriodOverrideData> = {};
    const allRawSocDetails: IsrRawDetailRow[] = [];
    const warnings: string[] = [];
    const detectedSheets: string[] = [];
    const sortedMonthSheets = [...monthNamedSheets].sort(
      (a, b) => a.parsedMonth.order - b.parsedMonth.order
    );

    for (const { name, parsedMonth } of sortedMonthSheets) {
      try {
        const singleWb = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(singleWb, workbook.Sheets[name], name);
        const res = parseIsrWorkbook(singleWb, filename, parsedMonth.key, parsedMonth.label, uploadedBy);
        const pPayload = (res.batchPeriods?.[parsedMonth.key] || res.payload) as IsrPeriodOverrideData;
        if (pPayload && (pPayload.contralorRows?.length || pPayload.sociedadRows?.length)) {
          batchPeriods[parsedMonth.key] = pPayload;
          detectedSheets.push(`${name} -> ${parsedMonth.label}`);
          (pPayload.sociedadRows || []).forEach((sRow) => {
            allRawSocDetails.push({
              row: sRow,
              kpiValid: sRow.kpi > 0,
              monthKey: parsedMonth.key,
              monthLabel: parsedMonth.label,
              monthOrder: parsedMonth.order,
            });
          });
        }
      } catch {
        // Ignorar pestañas mensuales vacías o sin columnas ISR
      }
    }

    const loadedMonthKeys = Object.keys(batchPeriods);
    if (loadedMonthKeys.length > 0) {
      let acumuladoPayload: IsrPeriodOverrideData;
      if (allRawSocDetails.length > 0) {
        acumuladoPayload = buildIsrPeriodPayloadFromRawRows(
          allRawSocDetails,
          'acumulado',
          'Acumulado (Todos los meses)',
          filename,
          uploadedBy,
          loadedMonthKeys.length > 1
        );
      } else {
        const firstPayload = batchPeriods[loadedMonthKeys[0]];
        acumuladoPayload = {
          ...firstPayload,
          meta: {
            ...firstPayload.meta,
            periodKey: 'acumulado',
            periodLabel: 'Acumulado (Todos los meses)',
          },
        };
      }
      batchPeriods.acumulado = acumuladoPayload;

      return {
        kpiId: 'rubro-isr',
        periodKey: loadedMonthKeys.length === 1 ? loadedMonthKeys[0] : 'acumulado',
        periodLabel:
          loadedMonthKeys.length === 1
            ? batchPeriods[loadedMonthKeys[0]].meta?.periodLabel || loadedMonthKeys[0]
            : `Acumulado + ${loadedMonthKeys.length} meses`,
        payload: acumuladoPayload,
        warnings,
        detectedSheets,
        sourceSheetName: sortedMonthSheets.map((s) => s.name).join(', '),
        batchPeriods,
      };
    }
  }

  // 4. Respaldo compatible con plantilla clásica de 2 hojas (1. Resumen Contralor y 2. Detalle Sociedad),
  //    con soporte completo para columna Mes/Periodo en cualquiera de ambas hojas
  const warnings: string[] = [];
  const detectedSheets: string[] = [];

  let contralorRows: IsrContralorRow[] | undefined;
  let contralorTotal: IsrContralorRow | undefined;
  let sociedadRows: IsrSociedadRow[] | undefined;
  let sociedadTotal: IsrSociedadRow | undefined;
  const sociedadRawByMonth: IsrRawDetailRow[] = [];
  const contralorMonthlyMap = new Map<
    string,
    { label: string; order: number; rows: IsrContralorRow[]; total?: IsrContralorRow }
  >();

  for (const sheetName of workbook.SheetNames) {
    const sheet = workbook.Sheets[sheetName];
    const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });
    if (matrix.length < 2) continue;

    const headerIdx = findHeaderRowIndex(matrix, [
      'contralor',
      'soc',
      'sociedad',
      'razon',
      '22000001',
      'provision',
      'declaracion',
      'diferencia',
      'kpi',
      'mes',
      'periodo',
    ]);
    const { headers, rows } = matrixToObjects(matrix, headerIdx, true);
    if (rows.length === 0) continue;

    const normSheet = normalizeText(sheetName);
    const normHeaders = headers.map((h) => normalizeText(h));
    const mesColKey = findBestMonthColumnKey(headers, rows, ISR_COL_MES);
    const mesDateOrder = detectColumnDateOrder(rows, mesColKey);

    const hasIsrNumericCol =
      hasMatchingColumn(headers, ISR_COL_SDO) ||
      hasMatchingColumn(headers, ISR_COL_PROV_ANUAL) ||
      hasMatchingColumn(headers, ISR_COL_PROV_PP) ||
      hasMatchingColumn(headers, ISR_COL_DECLARACION) ||
      hasMatchingColumn(headers, ISR_COL_DIFERENCIA) ||
      hasMatchingColumn(headers, ISR_COL_KPI);
    if (!hasIsrNumericCol) continue;

    const hasSocColumns =
      normHeaders.some((h) => h.includes('razon social') || h.includes('denominacion')) ||
      (normHeaders.some(
        (h) =>
          h === 'sociedad' ||
          h === 'soc' ||
          h === 'num sociedad' ||
          h === 'no sociedad' ||
          h.includes('numero sociedad') ||
          h.includes('clave sociedad')
      ) &&
        !normHeaders.some((h) => h.includes('sociedades a cargo') || h.includes('no sociedades')));
    const hasContralorColumn = normHeaders.some((h) => h.includes('contralor'));

    if (hasSocColumns || normSheet.includes('sociedad') || normSheet.startsWith('2')) {
      const parsed: IsrSociedadRow[] = [];
      let foundTotal: IsrSociedadRow | undefined;
      let lastValidMonth: { key: string; label: string; order: number } | null = null;

      rows.forEach((row, idx) => {
        const numSociedad = String(getColumnValue(row, ISR_COL_SOC) ?? '').trim();
        const razonSocial = String(getColumnValue(row, ISR_COL_RAZON) ?? '').trim();
        const rawContralor = String(getColumnValue(row, ISR_COL_CONTRALOR) ?? '').trim();
        let contralor = rawContralor;
        if (!contralor && numSociedad && SOCIEDAD_FALLBACK_CONTRALOR[numSociedad]) {
          contralor = SOCIEDAD_FALLBACK_CONTRALOR[numSociedad];
        }
        const sdo = parseAccountingNumber(getColumnValue(row, ISR_COL_SDO));
        const diferencia = parseAccountingNumber(getColumnValue(row, ISR_COL_DIFERENCIA));
        const parsedKpiNullable = parseNullableAccountingNumber(getColumnValue(row, ISR_COL_KPI));

        if (isTotalRowLabel(numSociedad) || isTotalRowLabel(razonSocial) || isTotalRowLabel(rawContralor)) {
          const itemTotal: IsrSociedadRow = {
            id: `isr-soc-total-${periodKey}`,
            numSociedad: 'Total',
            razonSocial: '',
            periodo: periodLabel,
            mes: periodLabel,
            sdo22000001: sdo,
            cta22000001: sdo,
            provisionIsrAnual: parseNullableAccountingNumber(getColumnValue(row, ISR_COL_PROV_ANUAL)),
            movimientosConciliacion: parseNullableAccountingNumber(getColumnValue(row, ISR_COL_MOV_CONC)),
            totalMovConciliados: parseNullableAccountingNumber(getColumnValue(row, ISR_COL_TOTAL_MOV)),
            provPpIsr: parseNullableAccountingNumber(getColumnValue(row, ISR_COL_PROV_PP)),
            declaracion: parseNullableAccountingNumber(getColumnValue(row, ISR_COL_DECLARACION)),
            diferencia,
            diferenciaReal: diferencia,
            kpi: parsedKpiNullable ?? 0,
          };
          foundTotal = itemTotal;
          return;
        }

        if (!numSociedad && !razonSocial) return;

        const rawMesVal = mesColKey ? row[mesColKey] : undefined;
        let parsedMonth = mesColKey ? parseMonthKey(rawMesVal, mesDateOrder) : null;
        if (parsedMonth) {
          lastValidMonth = parsedMonth.key !== 'acumulado' ? parsedMonth : null;
        } else if (
          mesColKey &&
          (rawMesVal === '' || rawMesVal === null || rawMesVal === undefined) &&
          lastValidMonth
        ) {
          parsedMonth = lastValidMonth;
        }

        const item: IsrSociedadRow = {
          id: `isr-soc-${parsedMonth?.key || periodKey}-${numSociedad || idx}`,
          numSociedad: numSociedad || String(idx + 1),
          razonSocial: razonSocial || (numSociedad ? SOCIEDAD_FALLBACK_RAZON[numSociedad] || '' : ''),
          periodo: parsedMonth?.label || periodLabel,
          mes: parsedMonth?.label || periodLabel,
          sdo22000001: sdo,
          cta22000001: sdo,
          provisionIsrAnual: parseNullableAccountingNumber(getColumnValue(row, ISR_COL_PROV_ANUAL)),
          movimientosConciliacion: parseNullableAccountingNumber(getColumnValue(row, ISR_COL_MOV_CONC)),
          totalMovConciliados: parseNullableAccountingNumber(getColumnValue(row, ISR_COL_TOTAL_MOV)),
          provPpIsr: parseNullableAccountingNumber(getColumnValue(row, ISR_COL_PROV_PP)),
          declaracion: parseNullableAccountingNumber(getColumnValue(row, ISR_COL_DECLARACION)),
          diferencia,
          diferenciaReal: diferencia,
          kpi: parsedKpiNullable ?? 0,
          contralor: contralor || undefined,
          estatus: String(getColumnValue(row, ISR_COL_ESTATUS) ?? '').trim() || undefined,
        };

        parsed.push(item);
        sociedadRawByMonth.push({
          row: item,
          kpiValid: parsedKpiNullable !== null,
          monthKey: parsedMonth?.key ?? null,
          monthLabel: parsedMonth?.label ?? null,
          monthOrder: parsedMonth?.order ?? 0,
        });
      });

      if (parsed.length > 0) {
        sociedadRows = parsed;
        const sdoSum = parsed.reduce((a, b) => a + b.sdo22000001, 0);
        const diffSum = parsed.reduce((a, b) => a + b.diferencia, 0);
        sociedadTotal = foundTotal || {
          id: `isr-soc-total-${periodKey}`,
          numSociedad: 'Total',
          razonSocial: '',
          periodo: periodLabel,
          mes: periodLabel,
          sdo22000001: sdoSum,
          cta22000001: sdoSum,
          provisionIsrAnual: parsed.reduce((a, b) => a + (b.provisionIsrAnual ?? 0), 0),
          movimientosConciliacion: parsed.reduce((a, b) => a + (b.movimientosConciliacion ?? 0), 0),
          totalMovConciliados: parsed.reduce((a, b) => a + (b.totalMovConciliados ?? 0), 0),
          provPpIsr: parsed.reduce((a, b) => a + (b.provPpIsr ?? 0), 0),
          declaracion: parsed.reduce((a, b) => a + (b.declaracion ?? 0), 0),
          diferencia: diffSum,
          diferenciaReal: diffSum,
          kpi: Number((parsed.reduce((a, b) => a + b.kpi, 0) / parsed.length).toFixed(1)),
        };
        detectedSheets.push(`${sheetName} -> 2. Detalle por Sociedad (${parsed.length} filas)`);
      }
      continue;
    }

    if (hasContralorColumn || normSheet.includes('contralor') || normSheet.startsWith('1')) {
      const parsed: IsrContralorRow[] = [];
      let foundTotal: IsrContralorRow | undefined;
      let lastValidMonth: { key: string; label: string; order: number } | null = null;

      rows.forEach((row, idx) => {
        const label = String(getColumnValue(row, ISR_COL_CONTRALOR) ?? '').trim();
        if (!label) return;
        const sdo = parseAccountingNumber(getColumnValue(row, ISR_COL_SDO));
        const diferencia = parseAccountingNumber(getColumnValue(row, ISR_COL_DIFERENCIA));

        const rawMesVal = mesColKey ? row[mesColKey] : undefined;
        let parsedMonth = mesColKey ? parseMonthKey(rawMesVal, mesDateOrder) : null;
        if (parsedMonth) {
          lastValidMonth = parsedMonth.key !== 'acumulado' ? parsedMonth : null;
        } else if (
          mesColKey &&
          (rawMesVal === '' || rawMesVal === null || rawMesVal === undefined) &&
          lastValidMonth
        ) {
          parsedMonth = lastValidMonth;
        }

        const item: IsrContralorRow = {
          id: `isr-c-${parsedMonth?.key || periodKey}-${idx}`,
          rowLabel: label,
          contralor: label,
          periodo: parsedMonth?.label || periodLabel,
          mes: parsedMonth?.label || periodLabel,
          sociedadesACargo: parseAccountingNumber(
            getColumnValue(row, ['Sociedades a Cargo', 'No. Sociedades', 'No Sociedades', 'Num de sociedades'])
          ),
          provisionIsrAnual: parseNullableAccountingNumber(getColumnValue(row, ISR_COL_PROV_ANUAL)),
          movimientosConciliacion: parseNullableAccountingNumber(getColumnValue(row, ISR_COL_MOV_CONC)),
          totalMovConciliados: parseNullableAccountingNumber(getColumnValue(row, ISR_COL_TOTAL_MOV)),
          sdo22000001: sdo,
          cta22000001: sdo,
          provPpIsr: parseNullableAccountingNumber(getColumnValue(row, ISR_COL_PROV_PP)),
          declaracion: parseNullableAccountingNumber(getColumnValue(row, ISR_COL_DECLARACION)),
          imptosConsolidacion: parseNullableAccountingNumber(getColumnValue(row, ['Imptos Consolidacion'])),
          diferencia,
          diferenciaReal: diferencia,
          kpi: parseAccountingNumber(getColumnValue(row, ISR_COL_KPI)),
        };

        if (isTotalRowLabel(label)) {
          const totalItem = { ...item, rowLabel: 'TOTAL', contralor: 'TOTAL' };
          if (parsedMonth && parsedMonth.key !== 'acumulado') {
            const grp = contralorMonthlyMap.get(parsedMonth.key) || {
              label: parsedMonth.label,
              order: parsedMonth.order,
              rows: [],
            };
            grp.total = totalItem;
            contralorMonthlyMap.set(parsedMonth.key, grp);
          } else {
            foundTotal = totalItem;
          }
        } else {
          parsed.push(item);
          if (parsedMonth && parsedMonth.key !== 'acumulado') {
            const grp = contralorMonthlyMap.get(parsedMonth.key) || {
              label: parsedMonth.label,
              order: parsedMonth.order,
              rows: [],
            };
            grp.rows.push(item);
            contralorMonthlyMap.set(parsedMonth.key, grp);
          }
        }
      });

      if (parsed.length > 0) {
        contralorRows = parsed;
        const sdoSum = parsed.reduce((a, b) => a + b.sdo22000001, 0);
        const diffSum = parsed.reduce((a, b) => a + b.diferencia, 0);
        contralorTotal = foundTotal || {
          id: `isr-c-total-${periodKey}`,
          rowLabel: 'TOTAL',
          contralor: 'TOTAL',
          periodo: periodLabel,
          mes: periodLabel,
          sociedadesACargo: parsed.reduce((a, b) => a + b.sociedadesACargo, 0),
          provisionIsrAnual: parsed.reduce((a, b) => a + (b.provisionIsrAnual ?? 0), 0),
          movimientosConciliacion: parsed.reduce((a, b) => a + (b.movimientosConciliacion ?? 0), 0),
          totalMovConciliados: parsed.reduce((a, b) => a + (b.totalMovConciliados ?? 0), 0),
          sdo22000001: sdoSum,
          cta22000001: sdoSum,
          provPpIsr: parsed.reduce((a, b) => a + (b.provPpIsr ?? 0), 0),
          declaracion: parsed.reduce((a, b) => a + (b.declaracion ?? 0), 0),
          imptosConsolidacion: null,
          diferencia: diffSum,
          diferenciaReal: diffSum,
          kpi: Number((parsed.reduce((a, b) => a + b.kpi, 0) / parsed.length).toFixed(1)),
        };
        detectedSheets.push(`${sheetName} -> 1. Resumen por Contralor (${parsed.length} filas)`);
      }
    }
  }

  // Si hay meses detectados en la hoja de Sociedades (o Contralores), generar lote mensual + Acumulado
  const socMonthGroups = new Map<string, { label: string; order: number; items: IsrRawDetailRow[] }>();
  for (const d of sociedadRawByMonth) {
    if (d.monthKey && d.monthKey !== 'acumulado') {
      const grp = socMonthGroups.get(d.monthKey) || {
        label: d.monthLabel || d.monthKey,
        order: d.monthOrder,
        items: [],
      };
      grp.items.push(d);
      socMonthGroups.set(d.monthKey, grp);
    }
  }

  if (socMonthGroups.size >= 1) {
    const batchPeriods: Record<string, IsrPeriodOverrideData> = {};
    const sortedSocMonths = Array.from(socMonthGroups.entries()).sort((a, b) => a[1].order - b[1].order);
    for (const [mKey, grp] of sortedSocMonths) {
      const hasDup = new Set(grp.items.map((i) => i.row.numSociedad)).size < grp.items.length;
      const monthPayload = buildIsrPeriodPayloadFromRawRows(
        grp.items,
        mKey,
        grp.label,
        filename,
        uploadedBy,
        hasDup
      );
      const explicitC = contralorMonthlyMap.get(mKey);
      if (explicitC?.rows.length) {
        monthPayload.contralorRows = explicitC.rows;
        monthPayload.contralorTotal = explicitC.total || monthPayload.contralorTotal;
      }
      batchPeriods[mKey] = monthPayload;
    }

    const acumPayload = buildIsrPeriodPayloadFromRawRows(
      sociedadRawByMonth,
      'acumulado',
      'Acumulado (Todos los meses)',
      filename,
      uploadedBy,
      sortedSocMonths.length > 1
    );
    batchPeriods.acumulado = acumPayload;

    const monthLabels = sortedSocMonths.map(([, g]) => g.label).join(', ');
    return {
      kpiId: 'rubro-isr',
      periodKey: sortedSocMonths.length === 1 ? sortedSocMonths[0][0] : 'acumulado',
      periodLabel:
        sortedSocMonths.length === 1
          ? sortedSocMonths[0][1].label
          : `Acumulado + ${sortedSocMonths.length} meses (${monthLabels})`,
      payload: acumPayload,
      warnings,
      detectedSheets,
      batchPeriods,
    };
  }

  if (contralorMonthlyMap.size >= 1) {
    const batchPeriods: Record<string, IsrPeriodOverrideData> = {};
    const sortedCMonths = Array.from(contralorMonthlyMap.entries()).sort((a, b) => a[1].order - b[1].order);
    for (const [mKey, grp] of sortedCMonths) {
      const cRows = grp.rows;
      const sdoSum = cRows.reduce((a, b) => a + b.sdo22000001, 0);
      const diffSum = cRows.reduce((a, b) => a + b.diferencia, 0);
      const cTotal: IsrContralorRow = grp.total || {
        id: `isr-c-total-${mKey}`,
        rowLabel: 'TOTAL',
        contralor: 'TOTAL',
        periodo: grp.label,
        mes: grp.label,
        sociedadesACargo: cRows.reduce((a, b) => a + b.sociedadesACargo, 0),
        provisionIsrAnual: cRows.reduce((a, b) => a + (b.provisionIsrAnual ?? 0), 0),
        movimientosConciliacion: cRows.reduce((a, b) => a + (b.movimientosConciliacion ?? 0), 0),
        totalMovConciliados: cRows.reduce((a, b) => a + (b.totalMovConciliados ?? 0), 0),
        sdo22000001: sdoSum,
        cta22000001: sdoSum,
        provPpIsr: cRows.reduce((a, b) => a + (b.provPpIsr ?? 0), 0),
        declaracion: cRows.reduce((a, b) => a + (b.declaracion ?? 0), 0),
        imptosConsolidacion: null,
        diferencia: diffSum,
        diferenciaReal: diffSum,
        kpi: cRows.length > 0 ? Number((cRows.reduce((a, b) => a + b.kpi, 0) / cRows.length).toFixed(1)) : 0,
      };
      batchPeriods[mKey] = {
        contralorRows: cRows,
        contralorTotal: cTotal,
        sociedadRows,
        sociedadTotal,
        kpi: cTotal.kpi,
        meta: {
          updatedAt: new Date().toISOString(),
          filename,
          uploadedBy,
          periodKey: mKey,
          periodLabel: grp.label,
          rowCounts: {
            contralor: cRows.length,
            sociedad: sociedadRows?.length || 0,
          },
          kpiSummary: cTotal.kpi,
        },
      };
    }

    const firstPayload = batchPeriods[sortedCMonths[0][0]];
    const allCRows = sortedCMonths.flatMap(([, g]) => g.rows);
    const acumSdo = allCRows.reduce((a, b) => a + b.sdo22000001, 0);
    const acumDiff = allCRows.reduce((a, b) => a + b.diferencia, 0);
    const acumKpi =
      allCRows.length > 0
        ? Number((allCRows.reduce((a, b) => a + b.kpi, 0) / allCRows.length).toFixed(1))
        : 0;
    const acumContralorTotal: IsrContralorRow = {
      id: 'isr-c-total-acumulado',
      rowLabel: 'TOTAL',
      contralor: 'TOTAL',
      periodo: 'Acumulado',
      mes: 'Acumulado',
      sociedadesACargo: firstPayload.contralorTotal?.sociedadesACargo ?? 0,
      provisionIsrAnual: allCRows.reduce((a, b) => a + (b.provisionIsrAnual ?? 0), 0),
      movimientosConciliacion: allCRows.reduce((a, b) => a + (b.movimientosConciliacion ?? 0), 0),
      totalMovConciliados: allCRows.reduce((a, b) => a + (b.totalMovConciliados ?? 0), 0),
      sdo22000001: acumSdo,
      cta22000001: acumSdo,
      provPpIsr: allCRows.reduce((a, b) => a + (b.provPpIsr ?? 0), 0),
      declaracion: allCRows.reduce((a, b) => a + (b.declaracion ?? 0), 0),
      imptosConsolidacion: null,
      diferencia: acumDiff,
      diferenciaReal: acumDiff,
      kpi: acumKpi,
    };

    const acumPayload: IsrPeriodOverrideData = {
      contralorRows: contralorRows || firstPayload.contralorRows,
      contralorTotal: contralorTotal || acumContralorTotal,
      sociedadRows,
      sociedadTotal,
      kpi: (contralorTotal || acumContralorTotal).kpi,
      meta: {
        updatedAt: new Date().toISOString(),
        filename,
        uploadedBy,
        periodKey: 'acumulado',
        periodLabel: 'Acumulado (Todos los meses)',
        rowCounts: {
          contralor: (contralorRows || firstPayload.contralorRows)?.length || 0,
          sociedad: sociedadRows?.length || 0,
        },
        kpiSummary: (contralorTotal || acumContralorTotal).kpi,
      },
    };
    batchPeriods.acumulado = acumPayload;

    const monthLabels = sortedCMonths.map(([, g]) => g.label).join(', ');
    return {
      kpiId: 'rubro-isr',
      periodKey: sortedCMonths.length === 1 ? sortedCMonths[0][0] : 'acumulado',
      periodLabel:
        sortedCMonths.length === 1
          ? sortedCMonths[0][1].label
          : `Acumulado + ${sortedCMonths.length} meses (${monthLabels})`,
      payload: acumPayload,
      warnings,
      detectedSheets,
      batchPeriods,
    };
  }

  if (!contralorRows && sociedadRows && sociedadRows.some((r) => Boolean(r.contralor))) {
    const rolled = rollUpIsrContraloresFromSociedades(sociedadRows, periodLabel);
    contralorRows = rolled.rows;
    contralorTotal = rolled.total;
    warnings.push(
      'Se generó automáticamente el resumen "1. Resumen por Contralor" agrupando las sociedades cargadas.'
    );
  }

  if (!contralorRows && !sociedadRows) {
    throw new Error(
      'No se encontró la hoja "Base Tablero" ni columnas válidas de ISR. Verifica que tu archivo incluya la hoja "Base Tablero" o descarga la plantilla oficial de ISR.'
    );
  }

  const kpiVal = contralorTotal?.kpi ?? sociedadTotal?.kpi ?? 0;

  const payload: IsrPeriodOverrideData = {
    contralorRows,
    contralorTotal,
    sociedadRows,
    sociedadTotal,
    kpi: kpiVal,
    meta: {
      updatedAt: new Date().toISOString(),
      filename,
      uploadedBy,
      periodKey,
      periodLabel,
      rowCounts: {
        contralor: contralorRows?.length || 0,
        sociedad: sociedadRows?.length || 0,
      },
      kpiSummary: kpiVal,
    },
  };

  return {
    kpiId: 'rubro-isr',
    periodKey,
    periodLabel,
    payload,
    warnings,
    detectedSheets,
  };
}

function parseGenericWorkbook(
  workbook: XLSX.WorkBook,
  kpiId: KpiId,
  filename: string,
  periodKey: string,
  periodLabel: string,
  uploadedBy: string
): ParsedKpiUploadResult {
  const sheetName = workbook.SheetNames[0];
  const sheet = workbook.Sheets[sheetName];
  const matrix = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });
  if (matrix.length < 2) {
    throw new Error('La primera hoja del archivo no contiene suficientes filas.');
  }

  const headerIdx = findHeaderRowIndex(matrix, ['sociedad', 'contralor', 'cuenta', 'importe', 'diferencia', 'kpi']);
  const { headers, rows } = matrixToObjects(matrix, headerIdx);

  if (rows.length === 0) {
    throw new Error('No se encontraron registros debajo de los encabezados.');
  }

  const normalizedRows: Array<Record<string, string | number | null>> = rows.map((row) => {
    const cleanRow: Record<string, string | number | null> = {};
    for (const h of headers) {
      const val = row[h];
      if (val === '' || val === null || val === undefined) {
        cleanRow[h] = null;
      } else if (typeof val === 'number' && Number.isFinite(val)) {
        cleanRow[h] = val;
      } else {
        cleanRow[h] = String(val).trim();
      }
    }
    return cleanRow;
  });

  const payload: GenericPeriodOverrideData = {
    columns: headers,
    rows: normalizedRows,
    sheetName,
    meta: {
      updatedAt: new Date().toISOString(),
      filename,
      uploadedBy,
      periodKey,
      periodLabel,
      rowCounts: {
        generic: normalizedRows.length,
      },
    },
  };

  return {
    kpiId,
    periodKey,
    periodLabel,
    payload,
    warnings: [],
    detectedSheets: [`${sheetName} -> Base (${normalizedRows.length} registros)`],
  };
}

export function downloadIvaTemplateExcel(
  periodKey: string,
  periodLabel: string,
  _contralorRows: IvaResumenContralorRow[],
  sociedadRows: IvaDetalleSociedadRow[],
  movimientosRows: IvaMovimientosSociedadRow[]
): void {
  const wb = XLSX.utils.book_new();

  const movBySoc = new Map<string, IvaMovimientosSociedadRow>();
  for (const m of movimientosRows) {
    if (m.sociedad) movBySoc.set(String(m.sociedad).trim(), m);
  }

  const baseTableroData = sociedadRows.map((r) => {
    const mov = movBySoc.get(String(r.sociedad).trim());
    return {
      Sociedad: r.sociedad,
      'Razón Social': r.razonSocial,
      Contralor: r.contralor || '',
      Mes: periodKey === 'acumulado' ? r.periodo || 'Enero' : periodLabel,
      'Cuenta 22000011': r.cuenta22000011,
      'Declaración mensual': r.declaracionMensual,
      'IVA importaciones': mov?.ivaImportaciones ?? 0,
      'IVA redención monederos': mov?.ivaRedencionMonederos ?? 0,
      'Saldo a favor': mov?.saldoAFavor ?? 0,
      'Total Movimientos en Conciliación': r.movimientosConciliacion,
      'Diferencia por Conciliar': r.diferenciaReal,
      'PROMEDIO KPI': r.kpi,
      Estatus: r.estatus || '',
    };
  });

  const wsBase = XLSX.utils.json_to_sheet(baseTableroData);
  wsBase['!cols'] = [
    { wch: 11 },
    { wch: 36 },
    { wch: 20 },
    { wch: 14 },
    { wch: 18 },
    { wch: 20 },
    { wch: 18 },
    { wch: 24 },
    { wch: 16 },
    { wch: 28 },
    { wch: 22 },
    { wch: 14 },
    { wch: 22 },
  ];
  XLSX.utils.book_append_sheet(wb, wsBase, 'Base');

  const safePeriod = periodKey.replace(/[^a-z0-9_-]/gi, '_');
  XLSX.writeFile(wb, `Base_IVA_${safePeriod}.xlsx`);
}

export function downloadIsrTemplateExcel(
  periodKey: string,
  periodLabel: string,
  _contralorRows: IsrContralorRow[],
  sociedadRows: IsrSociedadRow[]
): void {
  const wb = XLSX.utils.book_new();

  const baseTableroData = sociedadRows.map((r) => ({
    Soc: r.numSociedad,
    'Razón Social': r.razonSocial,
    Contralor: r.contralor || '',
    Mes: periodKey === 'acumulado' ? r.mes || 'Junio' : periodLabel,
    'Sdo 22000001': r.sdo22000001,
    '(-) Provisión ISR anual': r.provisionIsrAnual ?? 0,
    '(-) Movimientos en Conciliación': r.movimientosConciliacion ?? 0,
    '(I+J) Total mov conciliados': r.totalMovConciliados ?? 0,
    '(=) Provisión pago provisional ISR (H-K)': r.provPpIsr ?? 0,
    Declaración: r.declaracion ?? 0,
    'DIFERENCIA POR ACLARAR': r.diferencia,
    KPI: r.kpi,
    ESTATUS: r.estatus || '',
  }));

  const wsBase = XLSX.utils.json_to_sheet(baseTableroData);
  wsBase['!cols'] = [
    { wch: 10 },
    { wch: 36 },
    { wch: 20 },
    { wch: 14 },
    { wch: 18 },
    { wch: 22 },
    { wch: 26 },
    { wch: 24 },
    { wch: 34 },
    { wch: 18 },
    { wch: 22 },
    { wch: 10 },
    { wch: 24 },
  ];
  XLSX.utils.book_append_sheet(wb, wsBase, 'Base Tablero');

  const safePeriod = periodKey.replace(/[^a-z0-9_-]/gi, '_');
  XLSX.writeFile(wb, `Base_Tablero_ISR_${safePeriod}.xlsx`);
}

export function downloadGenericTemplateExcel(
  kpiItem: KpiCatalogItem,
  periodKey: string,
  periodLabel: string,
  existingData?: GenericPeriodOverrideData
): void {
  const wb = XLSX.utils.book_new();
  const data =
    existingData && existingData.rows.length > 0
      ? existingData.rows
      : [
          {
            Sociedad: '100',
            'Razón Social': 'El Puerto de Liverpool',
            Contralor: 'Gerardo Garcia',
            Periodo: periodLabel,
            'Saldo Contable': 0,
            'Saldo Declarado / Auxiliar': 0,
            Diferencia: 0,
            KPI: 3.0,
          },
        ];

  const ws = XLSX.utils.json_to_sheet(data);
  ws['!cols'] = [{ wch: 14 }, { wch: 34 }, { wch: 22 }, { wch: 18 }, { wch: 18 }, { wch: 22 }, { wch: 16 }, { wch: 10 }];
  XLSX.utils.book_append_sheet(wb, ws, kpiItem.shortName.slice(0, 28));
  const safeName = kpiItem.shortName.replace(/[^a-z0-9_-]/gi, '_');
  const safePeriod = periodKey.replace(/[^a-z0-9_-]/gi, '_');
  XLSX.writeFile(wb, `Base_KPI_${safeName}_${safePeriod}_Plantilla.xlsx`);
}
