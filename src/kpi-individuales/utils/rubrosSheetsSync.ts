import * as XLSX from 'xlsx';
import type {
  MatrizCreditoRow9Meses,
  MesKey,
  PeriodoData,
} from '../data/carteraCredito9MesesData';
import type { LigadoSociedadRow } from '../data/ligadoContElectData';
import type {
  VariacionPeriodoBlock,
  VariacionSistemaRow,
} from '../data/concIngMercaderiasData';
import type { SheetsAuthFailureReason } from './ivaIsrSheetsSync';

export const OPERATIVOS_SHEET_URL =
  'https://docs.google.com/spreadsheets/d/1aPB_kZFVlrBRV3r-fN9M1iQdgTvSU0v3g9Abcy8FPII/edit?usp=sharing';
export const OPERATIVOS_FILE_ID = '1aPB_kZFVlrBRV3r-fN9M1iQdgTvSU0v3g9Abcy8FPII';

export class OperativosSheetsAuthRequiredError extends Error {
  reason: SheetsAuthFailureReason;
  constructor(message: string, reason: SheetsAuthFailureReason = 'missing_auth') {
    super(message);
    this.name = 'OperativosSheetsAuthRequiredError';
    this.reason = reason;
  }
}

export interface DynamicProveedorRow {
  num: number;
  kpi: string;
  criterioEvaluacion: string;
  liverpool: Record<string, number | null>;
  suburbia: Record<string, number | null>;
  kpiPromedio: Record<string, number | null>;
}

export interface DynamicProveedoresTotal {
  liverpool: Record<string, number | null>;
  suburbia: Record<string, number | null>;
  kpiPromedio: Record<string, number | null>;
}

export interface CarteraCreditoSheetData {
  rows: MatrizCreditoRow9Meses[];
  kpisByMonth: Record<string, number>;
  availableMonths: MesKey[];
  availableYears: string[];
  umbralInfo: {
    promedioAcumulado: number;
    umbralPct: number;
    umbralDefinido: number;
    partidasConciliacionByMonth: Record<string, number>;
  };
  responsable: string;
  area: string;
  sociedad: string;
  kpiGlobal: number;
  sheetTitle: string;
}

export interface ProveedoresSheetData {
  rows: DynamicProveedorRow[];
  totalPromedio: DynamicProveedoresTotal;
  quarters: string[];
  kpiGlobal: number;
  contralor: string;
  area: string;
  sheetTitle: string;
}

export interface LigadoSheetData {
  rows: LigadoSociedadRow[];
  quarters: string[];
  kpiGlobal: number;
  sheetTitle: string;
}

export interface MercaderiasMetadata {
  area: string;
  responsable: string;
  sociedad: string;
  kpiGlobal: number;
  quartersKpi: Record<string, number>;
}

export interface MercaderiasSheetData {
  metadata: MercaderiasMetadata;
  blocks: VariacionPeriodoBlock[];
  todosBlock: VariacionPeriodoBlock;
  years: string[];
  sheetTitle: string;
}

export interface InventarioSummaryRecord {
  id: string;
  ano: string;
  mes: string;
  periodo: string;
  sociedad: string;
  razonSocial: string;
  rubro: string;
  rubroTipo: 'inventarios' | 'costo_ventas' | 'otros';
  contralor: string;
  sistemaSap: number | null;
  sistemaBw: number | null;
  diferencia: number | null;
  kpi: number | null;
}

export interface InventarioDetailRecord {
  id: string;
  ano: string;
  mes: string;
  periodo: string;
  sociedad: string;
  razonSocial: string;
  rubro: string;
  rubroTipo: 'inventarios' | 'costo_ventas' | 'otros';
  contralor: string;
  concepto: string;
  importe: number;
}

export interface InventarioCtoVtasSheetData {
  summaryRows: InventarioSummaryRecord[];
  detailRows: InventarioDetailRecord[];
  availablePeriodos: string[];
  availableYears: string[];
  availableSociedades: { sociedad: string; razonSocial: string; label: string }[];
  quartersKpi: Record<string, number>;
  kpiGlobal: number;
  contralorResponsable: string;
  sociedadPrincipal: string;
  sheetTitle: string;
}

export interface OperativosSheetsBundle {
  credito: CarteraCreditoSheetData | null;
  inventario: InventarioCtoVtasSheetData | null;
  proveedores: ProveedoresSheetData | null;
  ligado: LigadoSheetData | null;
  mercaderias: MercaderiasSheetData | null;
  syncedAt: string;
  warnings: string[];
}

interface InspectedSheetTab {
  sheetId: number;
  title: string;
  hidden?: boolean;
  rowCount?: number;
  columnCount?: number;
  previewRows?: unknown[][];
}

const ALL_MONTHS_ORDER: MesKey[] = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];

function normalizeText(value: unknown): string {
  return String(value ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseSheetNumber(value: unknown): number | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }
  const raw = String(value ?? '').trim();
  if (!raw || raw === '-' || raw === '—' || raw === 'N/A' || raw === 'n/a') {
    return null;
  }
  const isParenNeg = /^\(.*\)$/.test(raw);
  let cleaned = raw
    .replace(/[()]/g, '')
    .replace(/[$MXN\s]/gi, '')
    .replace(/%/g, '');

  // Handle European vs US thousands/decimals
  const hasComma = cleaned.includes(',');
  const hasDot = cleaned.includes('.');
  const dotCount = (cleaned.match(/\./g) || []).length;
  const commaCount = (cleaned.match(/,/g) || []).length;

  if (hasComma && hasDot) {
    if (cleaned.lastIndexOf(',') > cleaned.lastIndexOf('.')) {
      cleaned = cleaned.replace(/\./g, '').replace(',', '.');
    } else {
      cleaned = cleaned.replace(/,/g, '');
    }
  } else if (hasComma) {
    const parts = cleaned.split(',');
    if (commaCount === 1 && parts[1].length <= 2) {
      cleaned = cleaned.replace(',', '.');
    } else {
      cleaned = cleaned.replace(/,/g, '');
    }
  } else if (dotCount > 1) {
    // e.g. "54.841.000.726" or "-11.668.021" (multiple dots = thousands separators)
    cleaned = cleaned.replace(/\./g, '');
  }

  cleaned = cleaned.replace(/[^\d.-]/g, '');
  if (!cleaned || cleaned === '-' || cleaned === '.') return null;
  const num = Number(cleaned);
  if (!Number.isFinite(num)) return null;
  return isParenNeg ? -Math.abs(num) : num;
}

function normalizeQuarterCode(raw: unknown, style: 'Q_FIRST' | 'NUM_FIRST' = 'Q_FIRST'): string | null {
  const n = normalizeText(raw).toUpperCase();
  if (!n) return null;

  const qMatch =
    n.match(/(?:^|[^A-Z0-9])Q[\s._-]*([1-8])(?:$|[^0-9])/) ||
    n.match(/(?:^|[^A-Z0-9])([1-8])[\s._-]*Q(?:$|[^A-Z0-9])/) ||
    n.match(/(?:^|[^A-Z0-9])([1-8])\s*(?:ER|DO|TO)?\s*TRIMESTRE(?:$|[^A-Z0-9])/) ||
    n.match(/(?:^|[^A-Z0-9])TRIMESTRE[\s._-]*([1-8])(?:$|[^0-9])/);

  let num: string | null = qMatch ? qMatch[1] : null;
  if (!num) {
    if (n.includes('PRIMER') && n.includes('TRIM')) num = '1';
    else if (n.includes('SEGUNDO') && n.includes('TRIM')) num = '2';
    else if (n.includes('TERCER') && n.includes('TRIM')) num = '3';
    else if (n.includes('CUARTO') && n.includes('TRIM')) num = '4';
  }
  if (!num) return null;
  return style === 'NUM_FIRST' ? `${num}Q` : `Q${num}`;
}

function sortQuarters(quarters: Iterable<string>, style: 'Q_FIRST' | 'NUM_FIRST'): string[] {
  const unique = Array.from(new Set(quarters));
  return unique.sort((a, b) => {
    const na = Number(a.replace(/\D/g, '')) || 99;
    const nb = Number(b.replace(/\D/g, '')) || 99;
    if (na !== nb) return na - nb;
    return a.localeCompare(b);
  }).map((q) => {
    const digits = q.replace(/\D/g, '');
    if (!digits) return q;
    return style === 'NUM_FIRST' ? `${digits}Q` : `Q${digits}`;
  });
}

function normalizeMonthKey(raw: unknown): MesKey | null {
  const n = normalizeText(raw);
  if (!n) return null;
  if (n.includes('enero') || /\bene\b/.test(n) || n.startsWith('ene-') || n.startsWith('ene ')) return 'enero';
  if (n.includes('febrero') || /\bfeb\b/.test(n) || n.startsWith('feb-') || n.startsWith('feb ')) return 'febrero';
  if (n.includes('marzo') || /\bmar\b/.test(n) || n.startsWith('mar-') || n.startsWith('mar ')) return 'marzo';
  if (n.includes('abril') || /\babr\b/.test(n) || n.startsWith('abr-') || n.startsWith('abr ')) return 'abril';
  if (n.includes('mayo') || /\bmay\b/.test(n) || n.startsWith('may-') || n.startsWith('may ')) return 'mayo';
  if (n.includes('junio') || /\bjun\b/.test(n) || n.startsWith('jun-') || n.startsWith('jun ')) return 'junio';
  if (n.includes('julio') || /\bjul\b/.test(n) || n.startsWith('jul-') || n.startsWith('jul ')) return 'julio';
  if (n.includes('agosto') || /\bago\b/.test(n) || n.startsWith('ago-') || n.startsWith('ago ')) return 'agosto';
  if (n.includes('septiembre') || n.includes('setiembre') || /\bsep\b/.test(n) || /\bsept\b/.test(n) || n.startsWith('sep-') || n.startsWith('sep ')) return 'septiembre';
  if (n.includes('octubre') || /\boct\b/.test(n) || n.startsWith('oct-') || n.startsWith('oct ')) return 'octubre';
  if (n.includes('noviembre') || /\bnov\b/.test(n) || n.startsWith('nov-') || n.startsWith('nov ')) return 'noviembre';
  if (n.includes('diciembre') || /\bdic\b/.test(n) || n.startsWith('dic-') || n.startsWith('dic ')) return 'diciembre';
  return null;
}

function createEmptyPeriodoData(): PeriodoData {
  return {
    creditoLiverpool: null,
    visaLiverpool: null,
    visaSbb: null,
    creditoSbb: null,
    minipagos: null,
    total: null,
  };
}

function createEmptyAllMonthsPeriods(): Record<MesKey, PeriodoData> {
  return {
    enero: createEmptyPeriodoData(),
    febrero: createEmptyPeriodoData(),
    marzo: createEmptyPeriodoData(),
    abril: createEmptyPeriodoData(),
    mayo: createEmptyPeriodoData(),
    junio: createEmptyPeriodoData(),
    julio: createEmptyPeriodoData(),
    agosto: createEmptyPeriodoData(),
    septiembre: createEmptyPeriodoData(),
    octubre: createEmptyPeriodoData(),
    noviembre: createEmptyPeriodoData(),
    diciembre: createEmptyPeriodoData(),
  };
}

function classifyCreditoRowType(concepto: string): MatrizCreditoRow9Meses['rowType'] {
  const n = normalizeText(concepto);
  if (n.includes('saldo de credito') || n.includes('saldo credito') || n.includes('sistema de credito')) {
    return 'sistema_credito';
  }
  if (n.includes('partidas en conciliacion') && !n.includes('control de ingresos')) {
    return 'partidas_header';
  }
  if (n.includes('tarjeta garantizada')) {
    return 'tarjeta_garantizada';
  }
  if (n.includes('saldo contabilidad') || n.includes('(sap)') || n.includes('saldo sap') || n.includes('contabilidad sap')) {
    return 'saldo_sap';
  }
  if (n === 'diferencia' || n.startsWith('diferencia ')) {
    return 'diferencia';
  }
  if (n === 'subtotal' || n === 'total' || n.startsWith('subtotal ') || n === 'total final' || n === 'total sistema') {
    return 'total_sistema';
  }
  return 'detail';
}

function mapCreditoRowId(concepto: string, idx: number): string {
  const n = normalizeText(concepto);
  if (n.includes('saldo de credito') || n.includes('saldo credito')) return 'saldo-de-credito';
  if (n.includes('partidas en conciliacion') && !n.includes('control de ingresos')) return 'partidas-conciliacion';
  if (n.includes('reject') && n.includes('15') && !n.includes('batch')) return 'total-reject-reentry-r15';
  if (n.includes('batch') || n.includes('asmw')) return 'reject-reentry-batches';
  if (n.includes('warehoused') || n.includes('r-33') || n.includes('r 33') || n.includes('r33')) return 'total-warehoused-transactions';
  if (n.includes('estacionamiento')) return 'estacionamientos';
  if (n.includes('entradas y salidas') || n.includes('wb')) return 'entradas-salidas-wb';
  if (n.includes('control de ingresos')) return 'partidas-control-ingresos';
  if (n === 'subtotal' || n.startsWith('subtotal ')) return 'subtotal-conciliacion';
  if (n.includes('tarjeta garantizada')) return 'tarjeta-garantizada';
  if (n === 'total' || n === 'total final' || n === 'total sistema') return 'total-final';
  if (n.includes('saldo contabilidad') || n.includes('sap')) return 'saldo-contabilidad-sap';
  if (n.startsWith('diferencia')) return 'diferencia';
  return `credito-row-${idx}`;
}

function detectChannelKey(raw: unknown): keyof PeriodoData | null {
  const n = normalizeText(raw);
  if (!n) return null;
  if (n === 'total' || n.includes('total sistema') || n.includes('total cuentas') || n.includes('consolidado')) {
    return 'total';
  }
  if ((n.includes('credito') && n.includes('liverpool')) || n.includes('vpl credito') || n === 'dilisa' || (n.includes('11490009') && n.includes('110'))) {
    return 'creditoLiverpool';
  }
  if ((n.includes('visa') && (n.includes('liverpool') || n.includes('liv'))) || n === 'lpc' || n.includes('11490008') || n.includes('11490012')) {
    return 'visaLiverpool';
  }
  if ((n.includes('visa') && (n.includes('sbb') || n.includes('suburbia'))) || n === 'sbv' || n.includes('11490006')) {
    return 'visaSbb';
  }
  if ((n.includes('credito') && (n.includes('sbb') || n.includes('suburbia'))) || n === 'sbd' || n.includes('11490011') || (n.includes('11490009') && (n.includes('sbb') || n.includes('114')))) {
    return 'creditoSbb';
  }
  if (n.includes('minipago') || n.includes('mini pago') || n.includes('consumo') || n.includes('cobsumo') || n === 'sbcc' || n.includes('11490013') || n.includes('11490014')) {
    return 'minipagos';
  }
  return null;
}

function resolveCreditoColumnChannel(rowsToCheck: unknown[][], colIdx: number): keyof PeriodoData | null {
  const cellValues = rowsToCheck.map((r) => normalizeText(r?.[colIdx])).filter(Boolean);
  if (cellValues.length === 0) return null;
  const combined = cellValues.join(' ');

  // 1. Explicit TOTAL text anywhere in header stack for this column
  if (cellValues.some((v) => v === 'total' || v.startsWith('total ') || v.includes('total sistema') || v.includes('consolidado'))) {
    return 'total';
  }

  // 2. Explicit channel / society text across the stack (avoids 11490009 ambiguity between SOC 110 & SOC 114)
  if ((combined.includes('credito') && combined.includes('liverpool')) || combined.includes('dilisa') || (combined.includes('soc 110') && combined.includes('11490009'))) {
    return 'creditoLiverpool';
  }
  if ((combined.includes('visa') && (combined.includes('liverpool') || combined.includes('liv'))) || /\blpc\b/.test(combined) || combined.includes('11490008') || combined.includes('11490012')) {
    return 'visaLiverpool';
  }
  if ((combined.includes('visa') && (combined.includes('sbb') || combined.includes('suburbia'))) || /\bsbv\b/.test(combined) || combined.includes('11490006')) {
    return 'visaSbb';
  }
  if ((combined.includes('credito') && (combined.includes('sbb') || combined.includes('suburbia'))) || /\bsbd\b/.test(combined) || combined.includes('11490011') || (combined.includes('soc 114') && combined.includes('11490009'))) {
    return 'creditoSbb';
  }
  if (combined.includes('minipago') || combined.includes('mini pago') || combined.includes('consumo') || combined.includes('cobsumo') || /\bsbcc\b/.test(combined) || combined.includes('11490013') || combined.includes('11490014')) {
    return 'minipagos';
  }

  // 3. Fallback single-cell detector
  for (const v of cellValues) {
    const ch = detectChannelKey(v);
    if (ch) return ch;
  }
  return null;
}

const KNOWN_CREDITO_CONCEPT_TOKENS = [
  'saldo de credito',
  'saldo credito',
  'reject re-entry',
  'reject reentry',
  'warehoused',
  'estacionamiento',
  'entradas y salidas',
  'partidas en conciliacion',
  'tarjeta garantizada',
  'saldo contabilidad',
  'diferencia',
  'subtotal',
];

export function parseCreditoMatrix(matrix: unknown[][], sheetTitle: string): CarteraCreditoSheetData {
  const cleanRows = (matrix || []).filter((r) => Array.isArray(r) && r.some((c) => String(c ?? '').trim() !== ''));
  const maxCols = cleanRows.reduce((m, r) => Math.max(m, r.length), 0);

  let responsable = 'MIGUEL PUEBLA';
  let area = 'NEGOCIOS FINANCIEROS';
  let sociedad = '110- DISTRIBUIDORA LIVERPOOL, SA DE CV';
  let promedioAcumulado = 0;
  let umbralPct = 5.0;
  let umbralDefinido = 0;
  const kpisByMonth: Record<string, number> = {};
  const availableYearsSet = new Set<string>();

  // Scan metadata / years / explicit umbral blocks if present
  for (let r = 0; r < cleanRows.length; r++) {
    const row = cleanRows[r];
    for (let c = 0; c < row.length; c++) {
      const cellStr = String(row[c] ?? '').trim();
      const norm = normalizeText(cellStr);
      if (!norm) continue;

      const yearMatches = cellStr.match(/\b(202[0-9])\b/g);
      if (yearMatches && r < 15) {
        yearMatches.forEach((y) => availableYearsSet.add(y));
      }

      const nextNonEmpty = () => {
        for (let k = c + 1; k < Math.min(row.length, c + 4); k++) {
          const val = String(row[k] ?? '').trim();
          if (val) return val;
        }
        return '';
      };

      if ((norm === 'responsable' || norm === 'responsable:' || norm === 'contralor' || norm === 'contralor:') && c + 1 < row.length) {
        const val = nextNonEmpty();
        if (val && val.length > 2) responsable = val.toUpperCase();
      } else if ((norm === 'area' || norm === 'area:' || norm === 'area responsable') && c + 1 < row.length) {
        const val = nextNonEmpty();
        if (val && val.length > 2) area = val.toUpperCase();
      } else if ((norm === 'sociedad' || norm === 'sociedad:') && c + 1 < row.length) {
        const val = nextNonEmpty();
        if (val && val.length > 2) sociedad = val.toUpperCase();
      } else if (norm.includes('promedio a') || norm === 'promedio acumulado') {
        for (let k = c + 1; k < Math.min(row.length, c + 4); k++) {
          const num = parseSheetNumber(row[k]);
          if (num !== null && Math.abs(num) > 100) {
            promedioAcumulado = num;
            break;
          }
        }
      } else if (norm.includes('umbral') && norm.includes('5%')) {
        for (let k = c + 1; k < Math.min(row.length, c + 4); k++) {
          const num = parseSheetNumber(row[k]);
          if (num !== null) {
            umbralPct = num <= 1 ? num * 100 : num;
            break;
          }
        }
      } else if (norm.includes('umbral definido')) {
        for (let k = c + 1; k < Math.min(row.length, c + 4); k++) {
          const num = parseSheetNumber(row[k]);
          if (num !== null && Math.abs(num) > 100) {
            umbralDefinido = num;
            break;
          }
        }
      }
    }
  }

  // Try Layout A: Horizontal Matrix (months across header columns, either at start or at TOTAL column of each block)
  let monthHeaderRowIdx = -1;
  let bestMonthScore = -1;
  for (let r = 0; r < Math.min(cleanRows.length, 40); r++) {
    const seen = new Set<MesKey>();
    let channelHits = 0;
    for (let c = 0; c < cleanRows[r].length; c++) {
      const m = normalizeMonthKey(cleanRows[r][c]);
      if (m) seen.add(m);
      if (detectChannelKey(cleanRows[r][c])) channelHits++;
    }
    if (seen.size > 0) {
      const score = seen.size * 10 + channelHits;
      if (score > bestMonthScore) {
        bestMonthScore = score;
        monthHeaderRowIdx = r;
      }
    }
  }

  const parsedRows: MatrizCreditoRow9Meses[] = [];
  const monthColumnMap = new Map<number, { month: MesKey; channel: keyof PeriodoData }>();
  let conceptColIdx = 0;

  if (monthHeaderRowIdx >= 0) {
    // Collect candidate header rows around monthHeaderRowIdx (handles 4-row institutional stack: Channel / SOC / Account / Razon Social)
    const candidateHeaderRowIdxs = [
      monthHeaderRowIdx - 1,
      monthHeaderRowIdx,
      monthHeaderRowIdx + 1,
      monthHeaderRowIdx + 2,
      monthHeaderRowIdx + 3,
    ].filter((idx) => idx >= 0 && idx < cleanRows.length);
    const candidateHeaderRows = candidateHeaderRowIdxs.map((idx) => cleanRows[idx]);

    // Locate conceptColIdx reliably: first scan data rows below header for known Cartera de Credito concept labels
    let bestConceptCol = -1;
    let bestConceptHits = 0;
    for (let c = 0; c < Math.min(5, maxCols); c++) {
      let hits = 0;
      for (let r = monthHeaderRowIdx + 1; r < Math.min(cleanRows.length, monthHeaderRowIdx + 35); r++) {
        const norm = normalizeText(cleanRows[r]?.[c]);
        if (!norm) continue;
        if (KNOWN_CREDITO_CONCEPT_TOKENS.some((tok) => norm.includes(tok))) {
          hits++;
        }
      }
      if (hits > bestConceptHits) {
        bestConceptHits = hits;
        bestConceptCol = c;
      }
    }

    if (bestConceptCol >= 0) {
      conceptColIdx = bestConceptCol;
    } else {
      for (const hRow of candidateHeaderRows) {
        for (let c = 0; c < Math.min(5, hRow.length); c++) {
          const norm = normalizeText(hRow[c]);
          if (norm.includes('concepto') || norm.includes('rubro') || norm.includes('descripcion')) {
            conceptColIdx = c;
            break;
          }
        }
      }
    }

    // Detect all month anchors in monthHeaderRowIdx strictly to the right of conceptColIdx
    const monthRow = cleanRows[monthHeaderRowIdx];
    const monthAnchors: { col: number; month: MesKey }[] = [];
    for (let c = conceptColIdx + 1; c < maxCols; c++) {
      const m = normalizeMonthKey(monthRow[c]);
      if (m) {
        monthAnchors.push({ col: c, month: m });
      }
    }

    const colChannels: (keyof PeriodoData | null)[] = new Array(maxCols).fill(null);
    for (let c = conceptColIdx + 1; c < maxCols; c++) {
      colChannels[c] = resolveCreditoColumnChannel(candidateHeaderRows, c);
    }

    const order: (keyof PeriodoData)[] = [
      'creditoLiverpool',
      'visaLiverpool',
      'visaSbb',
      'creditoSbb',
      'minipagos',
      'total',
    ];

    if (monthAnchors.length > 0) {
      const firstAnchor = monthAnchors[0];
      const hasChannelLeftOfFirstAnchor = Array.from(
        { length: Math.max(0, firstAnchor.col - (conceptColIdx + 1)) },
        (_, idx) => conceptColIdx + 1 + idx
      ).some((c) => colChannels[c] !== null && colChannels[c] !== 'total');

      const isRightAnchored = colChannels[firstAnchor.col] === 'total' || hasChannelLeftOfFirstAnchor;

      if (isRightAnchored) {
        // Each month anchor marks the rightmost (TOTAL) column of its block; columns to its left belong to that month
        for (let i = 0; i < monthAnchors.length; i++) {
          const anchor = monthAnchors[i];
          const blockStart = i === 0 ? conceptColIdx + 1 : monthAnchors[i - 1].col + 1;
          const blockEnd = anchor.col;
          const blockLen = blockEnd - blockStart + 1;

          for (let c = blockStart; c <= blockEnd; c++) {
            let ch = colChannels[c];
            if (c === blockEnd && !ch) {
              ch = 'total';
            } else if (!ch) {
              if (blockLen === 1) {
                ch = 'total';
              } else {
                const offset = c - blockStart;
                ch = order[offset] || 'total';
              }
            }
            monthColumnMap.set(c, { month: anchor.month, channel: ch });
          }
        }
      } else {
        // Left-anchored / merged cells: month anchor starts at the leftmost column of its block and fills right until next anchor
        for (let i = 0; i < monthAnchors.length; i++) {
          const anchor = monthAnchors[i];
          const nextStart = i + 1 < monthAnchors.length ? monthAnchors[i + 1].col : maxCols;

          let blockEnd = anchor.col;
          for (let c = anchor.col + 1; c < nextStart; c++) {
            const hasChan = colChannels[c] !== null;
            const hasNumericBelow = cleanRows
              .slice(monthHeaderRowIdx + 1, Math.min(cleanRows.length, monthHeaderRowIdx + 15))
              .some((dr) => parseSheetNumber(dr[c]) !== null);
            const isRightMetaCol = candidateHeaderRows.some(
              (hr) => normalizeText(hr?.[c]).includes('umbral') || normalizeText(hr?.[c]).includes('kpi')
            );
            if (!hasChan && (!hasNumericBelow || isRightMetaCol)) {
              break;
            }
            blockEnd = c;
          }

          const blockLen = blockEnd - anchor.col + 1;
          for (let c = anchor.col; c <= blockEnd; c++) {
            let ch = colChannels[c];
            if (!ch) {
              if (blockLen === 1) {
                ch = 'total';
              } else {
                const offset = c - anchor.col;
                ch = order[offset] || 'total';
              }
            }
            monthColumnMap.set(c, { month: anchor.month, channel: ch });
          }
        }
      }
    }

    // Parse data rows cleanly (skipping sub-header rows where conceptColIdx is blank or institutional labels)
    for (let r = monthHeaderRowIdx + 1; r < cleanRows.length; r++) {
      const row = cleanRows[r];
      const concepto = String(row[conceptColIdx] ?? '').trim();
      if (!concepto) continue;
      const normConcept = normalizeText(concepto);

      // Skip institutional sub-header text if any appears in conceptColIdx
      if (
        normConcept === 'concepto' ||
        normConcept === 'concepto / rubro' ||
        normConcept.startsWith('soc ') ||
        /^\d{6,}/.test(normConcept) ||
        normConcept === 'dilisa' ||
        normConcept === 'lpc' ||
        normConcept === 'sbv' ||
        normConcept === 'sbd' ||
        normConcept === 'sbcc'
      ) {
        continue;
      }

      // Check if this row is KPI Mensual / KPI Determinación
      if (
        (normConcept.includes('determinacion') && normConcept.includes('kpi')) ||
        normConcept === 'kpi' ||
        normConcept === 'kpi mensual'
      ) {
        monthColumnMap.forEach(({ month, channel }, colIdx) => {
          if (channel === 'total') {
            const v = parseSheetNumber(row[colIdx]);
            if (v !== null && v >= 0 && v <= 5) {
              kpisByMonth[month] = Number(v.toFixed(1));
            }
          }
        });
        continue;
      }
      if (
        normConcept.includes('umbral') ||
        normConcept.includes('promedio a') ||
        normConcept.includes('nota:') ||
        normConcept.includes('observaciones')
      ) {
        continue;
      }

      const periods = createEmptyAllMonthsPeriods();
      let hasAnyValue = false;
      monthColumnMap.forEach(({ month, channel }, colIdx) => {
        const rawCell = row[colIdx];
        const trimmed = String(rawCell ?? '').trim();
        if (trimmed === '-') {
          periods[month][channel] = '-';
          hasAnyValue = true;
          return;
        }
        const num = parseSheetNumber(rawCell);
        if (num !== null) {
          periods[month][channel] = num;
          hasAnyValue = true;
        }
      });

      // Ensure total is computed if missing while channels are present
      ALL_MONTHS_ORDER.forEach((m) => {
        const p = periods[m];
        if (p.total === null) {
          const vals = [p.creditoLiverpool, p.visaLiverpool, p.visaSbb, p.creditoSbb, p.minipagos].filter(
            (v): v is number => typeof v === 'number'
          );
          if (vals.length > 0) {
            p.total = vals.reduce((a, b) => a + b, 0);
          }
        }
      });

      if (!hasAnyValue && normConcept.length < 3) continue;

      parsedRows.push({
        id: mapCreditoRowId(concepto, parsedRows.length),
        concepto,
        rowType: classifyCreditoRowType(concepto),
        periods,
      });
    }

    // In Excel/Sheets, "Partidas en Conciliación" often appears right AFTER its detail rows;
    // reposition it immediately BEFORE the first detail row so the expandable [v]/[^] tree works naturally.
    const partidasIdx = parsedRows.findIndex((r) => r.rowType === 'partidas_header');
    const firstDetailIdx = parsedRows.findIndex((r) => r.rowType === 'detail');
    if (partidasIdx > firstDetailIdx && firstDetailIdx >= 0) {
      const [partidasRowItem] = parsedRows.splice(partidasIdx, 1);
      parsedRows.splice(firstDetailIdx, 0, partidasRowItem);
    }
  } else {
    // Try Layout B: Vertical/Long Table (MES / PERIODO + CONCEPTO + channels/TOTAL)
    let headerIdx = -1;
    let mesCol = -1;
    let yearCol = -1;
    let kpiCol = -1;
    const channelCols: Partial<Record<keyof PeriodoData, number>> = {};

    for (let r = 0; r < Math.min(cleanRows.length, 15); r++) {
      const row = cleanRows[r];
      let mCol = -1;
      let cCol = -1;
      for (let c = 0; c < row.length; c++) {
        const norm = normalizeText(row[c]);
        if (norm === 'mes' || norm === 'periodo') mCol = c;
        if (norm.includes('concepto') || norm.includes('rubro') || norm.includes('partida')) cCol = c;
      }
      if (mCol >= 0 && cCol >= 0) {
        headerIdx = r;
        mesCol = mCol;
        conceptColIdx = cCol;
        for (let c = 0; c < row.length; c++) {
          const norm = normalizeText(row[c]);
          if (norm === 'ano' || norm === 'year') yearCol = c;
          if (norm === 'kpi' || norm.includes('calificacion')) kpiCol = c;
          const ch = detectChannelKey(row[c]);
          if (ch) channelCols[ch] = c;
        }
        break;
      }
    }

    if (headerIdx >= 0) {
      const byConcept = new Map<string, MatrizCreditoRow9Meses>();
      for (let r = headerIdx + 1; r < cleanRows.length; r++) {
        const row = cleanRows[r];
        const mKey = normalizeMonthKey(row[mesCol]);
        const concepto = String(row[conceptColIdx] ?? '').trim();
        if (!mKey || !concepto) continue;
        if (yearCol >= 0) {
          const yr = String(row[yearCol] ?? '').trim();
          if (/^\d{4}$/.test(yr)) availableYearsSet.add(yr);
        }
        if (kpiCol >= 0) {
          const kv = parseSheetNumber(row[kpiCol]);
          if (kv !== null && kv >= 0 && kv <= 5) kpisByMonth[mKey] = Number(kv.toFixed(1));
        }

        const key = normalizeText(concepto);
        let item = byConcept.get(key);
        if (!item) {
          item = {
            id: mapCreditoRowId(concepto, byConcept.size),
            concepto,
            rowType: classifyCreditoRowType(concepto),
            periods: createEmptyAllMonthsPeriods(),
          };
          byConcept.set(key, item);
        }
        (['creditoLiverpool', 'visaLiverpool', 'visaSbb', 'creditoSbb', 'minipagos', 'total'] as (keyof PeriodoData)[]).forEach(
          (ch) => {
            const colIdx = channelCols[ch];
            if (colIdx !== undefined) {
              const rawCell = String(row[colIdx] ?? '').trim();
              if (rawCell === '-') {
                item!.periods[mKey][ch] = '-';
              } else {
                const n = parseSheetNumber(row[colIdx]);
                if (n !== null) item!.periods[mKey][ch] = n;
              }
            }
          }
        );
      }
      parsedRows.push(...byConcept.values());
    }
  }

  // Ensure every row ID is strictly unique so React table reconciliation never collides
  const usedCreditoIds = new Map<string, number>();
  for (let i = 0; i < parsedRows.length; i++) {
    const baseId = parsedRows[i].id;
    const seen = usedCreditoIds.get(baseId) ?? 0;
    usedCreditoIds.set(baseId, seen + 1);
    if (seen > 0) {
      parsedRows[i].id = `${baseId}-${seen + 1}`;
    }
  }

  // Compute availableMonths (only months with real non-zero figures or KPI)
  const availableMonths = ALL_MONTHS_ORDER.filter((m) =>
    parsedRows.some((row) => {
      const p = row.periods[m];
      return (
        (typeof p.total === 'number' && p.total !== 0) ||
        (typeof p.creditoLiverpool === 'number' && p.creditoLiverpool !== 0) ||
        (typeof p.visaLiverpool === 'number' && p.visaLiverpool !== 0)
      );
    })
  );

  // Build partidasConciliacionByMonth while keeping the saved Umbral metrics intact unless explicitly in the sheet
  const partidasRow =
    parsedRows.find((r) => r.rowType === 'partidas_header') ||
    parsedRows.find((r) => r.id === 'partidas-conciliacion');
  const partidasConciliacionByMonth: Record<string, number> = {};
  availableMonths.forEach((m) => {
    const t = partidasRow?.periods[m]?.total;
    if (typeof t === 'number') {
      partidasConciliacionByMonth[m] = t;
    }
  });

  const fallbackUmbralRef = umbralDefinido !== 0 ? umbralDefinido : -16463628;
  availableMonths.forEach((m) => {
    if (kpisByMonth[m] === undefined) {
      const partVal = partidasConciliacionByMonth[m];
      if (typeof partVal === 'number') {
        kpisByMonth[m] = Math.abs(partVal) <= Math.abs(fallbackUmbralRef) ? 2.0 : 1.5;
      } else {
        kpisByMonth[m] = 2.0;
      }
    }
  });

  const latestMonth = availableMonths[availableMonths.length - 1] || 'septiembre';
  const kpiGlobal = kpisByMonth[latestMonth] ?? 2.0;
  const availableYears = Array.from(availableYearsSet).sort();

  return {
    rows: parsedRows,
    kpisByMonth,
    availableMonths,
    availableYears: availableYears.length > 0 ? availableYears : ['2026'],
    umbralInfo: {
      promedioAcumulado,
      umbralPct,
      umbralDefinido,
      partidasConciliacionByMonth,
    },
    responsable,
    area,
    sociedad,
    kpiGlobal,
    sheetTitle,
  };
}

export function parseProveedoresMatrix(matrix: unknown[][], sheetTitle: string): ProveedoresSheetData {
  const cleanRows = (matrix || []).filter((r) => Array.isArray(r) && r.some((c) => String(c ?? '').trim() !== ''));
  const maxCols = cleanRows.reduce((m, r) => Math.max(m, r.length), 0);

  let contralor = 'EUNICE SAN ROMAN';
  let area = 'CUENTAS POR PAGAR';
  let explicitKpiGlobal: number | null = null;

  for (let r = 0; r < Math.min(cleanRows.length, 10); r++) {
    const row = cleanRows[r];
    for (let c = 0; c < row.length; c++) {
      const norm = normalizeText(row[c]);
      const nextVal = String(row[c + 1] ?? '').trim() || String(row[c + 2] ?? '').trim();
      if ((norm.includes('contralor') || norm.includes('responsable')) && nextVal && nextVal.length > 2) {
        contralor = nextVal.toUpperCase();
      } else if ((norm === 'area' || norm === 'area:') && nextVal && nextVal.length > 2) {
        area = nextVal.toUpperCase();
      } else if (norm.includes('kpi global') && c + 1 < row.length) {
        const kv = parseSheetNumber(row[c + 1]) ?? parseSheetNumber(row[c + 2]);
        if (kv !== null && kv <= 5) explicitKpiGlobal = kv;
      }
    }
  }

  // Locate header row(s): look for KPI + Criterio, or Liverpool / Suburbia / Promedio + quarter columns
  let headerRowIdx = -1;
  for (let r = 0; r < Math.min(cleanRows.length, 15); r++) {
    const rowText = cleanRows[r].map(normalizeText).join(' | ');
    if (
      (rowText.includes('kpi') || rowText.includes('indicador')) &&
      (rowText.includes('criterio') || rowText.includes('liverpool') || rowText.includes('1q') || rowText.includes('q1'))
    ) {
      headerRowIdx = r;
      break;
    }
  }
  if (headerRowIdx === -1) {
    for (let r = 0; r < Math.min(cleanRows.length, 15); r++) {
      const rowText = cleanRows[r].map(normalizeText).join(' | ');
      if (rowText.includes('liverpool') && rowText.includes('suburbia')) {
        headerRowIdx = r;
        break;
      }
    }
  }

  let numCol = -1;
  let kpiCol = -1;
  let criterioCol = -1;

  type GroupKey = 'liverpool' | 'suburbia' | 'kpiPromedio';
  const colMapping = new Map<number, { group: GroupKey; quarter: string }>();
  const detectedQuarters = new Set<string>();
  let dataStartRow = (headerRowIdx >= 0 ? headerRowIdx : 0) + 1;

  if (headerRowIdx >= 0) {
    const rowA = cleanRows[headerRowIdx] || [];
    const rowB = cleanRows[headerRowIdx + 1] || [];
    const rowBHasQuarters = rowB.some((cell) => Boolean(normalizeQuarterCode(cell, 'NUM_FIRST')));
    const groupRow = rowBHasQuarters ? rowA : (headerRowIdx > 0 ? cleanRows[headerRowIdx - 1] : rowA);
    const quarterRow = rowBHasQuarters ? rowB : rowA;
    if (rowBHasQuarters) dataStartRow = headerRowIdx + 2;

    // Identify Num, KPI, Criterio columns
    for (const rToCheck of [rowA, rowB]) {
      for (let c = 0; c < rToCheck.length; c++) {
        const norm = normalizeText(rToCheck[c]);
        if (numCol === -1 && (norm === 'num' || norm === 'no' || norm === 'no.' || norm === '#')) numCol = c;
        if (kpiCol === -1 && (norm === 'kpi' || norm === 'indicador')) kpiCol = c;
        if (criterioCol === -1 && (norm.includes('criterio') || norm.includes('evaluacion'))) criterioCol = c;
      }
    }
    if (kpiCol === -1) kpiCol = numCol >= 0 ? numCol + 1 : 0;
    if (criterioCol === -1) criterioCol = kpiCol + 1;

    // Fill-forward group header across columns
    const colGroup: (GroupKey | null)[] = new Array(maxCols).fill(null);
    let lastGroup: GroupKey | null = null;
    for (let c = 0; c < maxCols; c++) {
      const gNorm = normalizeText(groupRow[c]);
      if (gNorm.includes('liverpool')) lastGroup = 'liverpool';
      else if (gNorm.includes('suburbia')) lastGroup = 'suburbia';
      else if (gNorm.includes('promedio') || gNorm.includes('kpi promedio')) lastGroup = 'kpiPromedio';

      const qHere = normalizeQuarterCode(quarterRow[c], 'NUM_FIRST');
      if (lastGroup && (qHere || c > Math.max(kpiCol, criterioCol))) {
        colGroup[c] = lastGroup;
      }
    }

    for (let c = 0; c < maxCols; c++) {
      if (c === numCol || c === kpiCol || c === criterioCol) continue;
      const cellA = normalizeText(rowA[c]);
      const cellB = normalizeText(rowB[c]);
      const q =
        normalizeQuarterCode(quarterRow[c], 'NUM_FIRST') ||
        normalizeQuarterCode(rowA[c], 'NUM_FIRST') ||
        normalizeQuarterCode(rowB[c], 'NUM_FIRST');
      if (!q) continue;

      let group: GroupKey | null = colGroup[c];
      const combined = `${cellA} ${cellB}`;
      if (combined.includes('liverpool') || combined.includes('liv')) group = 'liverpool';
      else if (combined.includes('suburbia') || combined.includes('sbb')) group = 'suburbia';
      else if (combined.includes('promedio') || combined.includes('prom')) group = 'kpiPromedio';

      if (group) {
        colMapping.set(c, { group, quarter: q });
        detectedQuarters.add(q);
      }
    }
  }

  const parsedRows: DynamicProveedorRow[] = [];
  let sheetPromedioRow: DynamicProveedoresTotal | null = null;

  for (let r = dataStartRow; r < cleanRows.length; r++) {
    const row = cleanRows[r];
    const kpiName = String(row[kpiCol] ?? '').trim();
    const numVal = numCol >= 0 ? parseSheetNumber(row[numCol]) : null;
    const criterio = criterioCol >= 0 ? String(row[criterioCol] ?? '').trim() : '';

    const combinedLabel = normalizeText(`${numCol >= 0 ? row[numCol] : ''} ${kpiName} ${criterio}`);
    if (!combinedLabel) continue;

    // Check if this row is the Promedio / Total footer row
    if (
      combinedLabel.startsWith('promedio') ||
      combinedLabel === 'total' ||
      combinedLabel.includes('promedio general')
    ) {
      const tot: DynamicProveedoresTotal = {
        liverpool: {},
        suburbia: {},
        kpiPromedio: {},
      };
      colMapping.forEach(({ group, quarter }, cIdx) => {
        const val = parseSheetNumber(row[cIdx]);
        tot[group][quarter] = val !== null ? Number(val.toFixed(1)) : null;
      });
      sheetPromedioRow = tot;
      continue;
    }

    if (!kpiName && numVal === null) continue;

    const item: DynamicProveedorRow = {
      num: numVal !== null ? Math.round(numVal) : parsedRows.length + 1,
      kpi: kpiName || `Indicador ${parsedRows.length + 1}`,
      criterioEvaluacion: criterio || 'Evaluación',
      liverpool: {},
      suburbia: {},
      kpiPromedio: {},
    };

    let hasAnyScore = false;
    colMapping.forEach(({ group, quarter }, cIdx) => {
      const val = parseSheetNumber(row[cIdx]);
      if (val !== null) {
        item[group][quarter] = Number(val.toFixed(1));
        hasAnyScore = true;
      } else {
        item[group][quarter] = null;
      }
    });

    if (hasAnyScore || kpiName) {
      parsedRows.push(item);
    }
  }

  // Filter quarters that actually have at least one non-null score
  const activeQuarters = sortQuarters(
    Array.from(detectedQuarters).filter((q) =>
      parsedRows.some(
        (r) =>
          r.liverpool[q] !== null && r.liverpool[q] !== undefined ||
          r.suburbia[q] !== null && r.suburbia[q] !== undefined ||
          r.kpiPromedio[q] !== null && r.kpiPromedio[q] !== undefined
      ) ||
      (sheetPromedioRow &&
        (sheetPromedioRow.liverpool[q] !== null ||
          sheetPromedioRow.suburbia[q] !== null ||
          sheetPromedioRow.kpiPromedio[q] !== null))
    ),
    'NUM_FIRST'
  );

  // Fill missing kpiPromedio per row if liverpool and suburbia exist
  parsedRows.forEach((row) => {
    activeQuarters.forEach((q) => {
      if (row.kpiPromedio[q] === null || row.kpiPromedio[q] === undefined) {
        const vals = [row.liverpool[q], row.suburbia[q]].filter(
          (v): v is number => typeof v === 'number' && Number.isFinite(v)
        );
        if (vals.length > 0) {
          row.kpiPromedio[q] = Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1));
        }
      }
    });
  });

  // Build totalPromedio
  const totalPromedio: DynamicProveedoresTotal = {
    liverpool: {},
    suburbia: {},
    kpiPromedio: {},
  };

  (['liverpool', 'suburbia', 'kpiPromedio'] as GroupKey[]).forEach((group) => {
    activeQuarters.forEach((q) => {
      const sheetVal = sheetPromedioRow?.[group]?.[q];
      if (typeof sheetVal === 'number' && Number.isFinite(sheetVal)) {
        totalPromedio[group][q] = Number(sheetVal.toFixed(1));
      } else {
        const vals = parsedRows
          .map((r) => r[group][q])
          .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
        totalPromedio[group][q] =
          vals.length > 0 ? Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1)) : null;
      }
    });
  });

  const latestQ = activeQuarters[activeQuarters.length - 1];
  const promVals = activeQuarters
    .map((q) => totalPromedio.kpiPromedio[q])
    .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
  const kpiGlobal =
    explicitKpiGlobal !== null
      ? Number(explicitKpiGlobal.toFixed(1))
      : latestQ && typeof totalPromedio.kpiPromedio[latestQ] === 'number'
      ? Number((totalPromedio.kpiPromedio[latestQ] as number).toFixed(1))
      : promVals.length > 0
      ? Number((promVals.reduce((a, b) => a + b, 0) / promVals.length).toFixed(1))
      : 0;

  return {
    rows: parsedRows,
    totalPromedio,
    quarters: activeQuarters,
    kpiGlobal,
    contralor,
    area,
    sheetTitle,
  };
}

function parsePeriodoQuarterCell(raw: unknown): string | null {
  const q = normalizeQuarterCode(raw, 'Q_FIRST');
  if (q) return q;
  const norm = normalizeText(raw);
  if (/^[1-8](?:\.0+)?$/.test(norm)) {
    return `Q${norm[0]}`;
  }
  return null;
}

export function parseLigadoMatrix(matrix: unknown[][], sheetTitle: string): LigadoSheetData {
  const cleanRows = (matrix || []).filter((r) => Array.isArray(r) && r.some((c) => String(c ?? '').trim() !== ''));

  let headerRowIdx = 0;
  let bestHeaderScore = -1;
  for (let r = 0; r < Math.min(cleanRows.length, 15); r++) {
    const cells = cleanRows[r];
    const nonEmptyCells = cells.filter((c) => String(c ?? '').trim() !== '');
    if (nonEmptyCells.length < 2) continue;
    const normCells = cells.map(normalizeText);
    const rowText = normCells.join(' | ');
    const hasExactSoc = normCells.some((c) => c === 'sociedad' || c === 'sociedad:');
    const hasSoc =
      hasExactSoc ||
      rowText.includes('sociedad') ||
      rowText.includes('razon social') ||
      rowText.includes('empresa') ||
      rowText.includes('compania');
    const hasQ = cells.some((c) => Boolean(normalizeQuarterCode(c, 'Q_FIRST')));
    const hasMeta =
      normCells.some((c) => c === 'periodo' || c === 'trimestre' || c === 'contralor' || c === 'area' || c === 'kpi') ||
      rowText.includes('contralor') ||
      rowText.includes('area') ||
      rowText.includes('periodo') ||
      rowText.includes('trimestre') ||
      rowText.includes('kpi');

    if (hasSoc && (hasQ || hasMeta)) {
      let score = nonEmptyCells.length;
      if (hasExactSoc) score += 20;
      if (normCells.some((c) => c === 'periodo' || c === 'trimestre')) score += 10;
      if (normCells.some((c) => c === 'kpi' || c === 'kpi global')) score += 5;
      if (hasQ) score += 5;
      if (score > bestHeaderScore) {
        bestHeaderScore = score;
        headerRowIdx = r;
      }
    }
  }

  const headerRow = cleanRows[headerRowIdx] || [];
  let sociedadCol = -1;
  let areaCol = -1;
  let contralorCol = -1;
  let periodoCol = -1;
  let kpiCol = -1;
  let kpiGlobalCol = -1;
  const quarterCols = new Map<string, number>();

  const normHeaders = headerRow.map((h) => normalizeText(h));

  // Priority pass for SOCIEDAD: exact 'sociedad' > 'razon social'/'empresa' > non-ID partial > any partial
  sociedadCol = normHeaders.findIndex((norm) => norm === 'sociedad' || norm === 'sociedad:');
  if (sociedadCol === -1) {
    sociedadCol = normHeaders.findIndex(
      (norm) =>
        norm === 'razon social' ||
        norm === 'nombre sociedad' ||
        norm === 'nombre de la sociedad' ||
        norm === 'empresa'
    );
  }
  if (sociedadCol === -1) {
    sociedadCol = normHeaders.findIndex(
      (norm) =>
        (norm.includes('sociedad') || norm.includes('razon social') || norm.includes('compania')) &&
        !norm.includes('id') &&
        !norm.includes('clave') &&
        !norm.includes('cve') &&
        !norm.includes('codigo') &&
        !norm.startsWith('no') &&
        !norm.includes('num') &&
        !norm.includes('tipo')
    );
  }
  if (sociedadCol === -1) {
    sociedadCol = normHeaders.findIndex(
      (norm) =>
        norm.includes('sociedad') || norm.includes('razon social') || norm === 'empresa' || norm.includes('compania')
    );
  }

  // Priority pass for AREA and CONTRALOR
  areaCol = normHeaders.findIndex((norm, idx) => idx !== sociedadCol && (norm === 'area' || norm === 'area responsable'));
  if (areaCol === -1) {
    areaCol = normHeaders.findIndex((norm, idx) => idx !== sociedadCol && norm.includes('area'));
  }

  contralorCol = normHeaders.findIndex(
    (norm, idx) =>
      idx !== sociedadCol &&
      idx !== areaCol &&
      (norm === 'contralor' || norm === 'contralor responsable')
  );
  if (contralorCol === -1) {
    contralorCol = normHeaders.findIndex(
      (norm, idx) =>
        idx !== sociedadCol &&
        idx !== areaCol &&
        !norm.includes('area') &&
        (norm.includes('contralor') || norm.includes('responsable'))
    );
  }

  // Priority pass for PERIODO
  periodoCol = normHeaders.findIndex(
    (norm, idx) =>
      idx !== sociedadCol &&
      idx !== areaCol &&
      idx !== contralorCol &&
      (norm === 'periodo' || norm === 'trimestre' || norm === 'quarter' || norm === 'q')
  );
  if (periodoCol === -1) {
    periodoCol = normHeaders.findIndex(
      (norm, idx) =>
        idx !== sociedadCol &&
        idx !== areaCol &&
        idx !== contralorCol &&
        (norm === 'no q' ||
          norm === 'num q' ||
          norm.includes('periodo') ||
          norm.includes('trimestre') ||
          norm.includes('numero de q'))
    );
  }

  for (let c = 0; c < headerRow.length; c++) {
    if (c === sociedadCol || c === areaCol || c === contralorCol || c === periodoCol) continue;
    const norm = normHeaders[c];
    if (!norm) continue;
    if (
      kpiGlobalCol === -1 &&
      (norm.includes('kpi global') || norm === 'global' || norm.includes('kpi promedio'))
    ) {
      kpiGlobalCol = c;
    } else if (
      kpiCol === -1 &&
      (norm === 'kpi' ||
        norm === 'promedio' ||
        norm === 'calificacion' ||
        norm === 'calif' ||
        norm === 'puntaje' ||
        norm === 'puntuacion' ||
        norm === 'puntos' ||
        norm === 'resultado' ||
        norm === 'valor' ||
        norm === 'score' ||
        norm === 'nota' ||
        norm === 'evaluacion' ||
        norm === 'cumplimiento' ||
        norm === 'desempeno' ||
        norm === 'indice' ||
        norm === 'porcentaje' ||
        (norm.includes('kpi') && !norm.includes('global')) ||
        norm.includes('calificacion') ||
        norm.includes('puntaje') ||
        norm.includes('puntuacion') ||
        norm.includes('cumplimiento') ||
        norm.includes('desempeno'))
    ) {
      kpiCol = c;
    } else {
      const qCode = normalizeQuarterCode(headerRow[c], 'Q_FIRST');
      if (qCode && !quarterCols.has(qCode)) {
        quarterCols.set(qCode, c);
      }
    }
  }

  if (sociedadCol === -1) sociedadCol = 0;

  // Fallback for 2-row merged wide headers ONLY when no PERIODO column exists and sociedad cell below is blank
  if (periodoCol === -1 && quarterCols.size === 0 && headerRowIdx + 1 < cleanRows.length) {
    const subHeaderRow = cleanRows[headerRowIdx + 1] || [];
    const subSocBlank = String(subHeaderRow[sociedadCol] ?? '').trim() === '';
    if (subSocBlank) {
      for (let c = 0; c < subHeaderRow.length; c++) {
        const qCode = normalizeQuarterCode(subHeaderRow[c], 'Q_FIRST');
        if (qCode && !quarterCols.has(qCode)) {
          quarterCols.set(qCode, c);
        }
      }
      if (quarterCols.size > 0) {
        headerRowIdx = headerRowIdx + 1;
      }
    }
  }

  const rawRows: LigadoSociedadRow[] = [];
  const populatedQuarters = new Set<string>();

  if (periodoCol >= 0 && quarterCols.size === 0) {
    // Long / row-per-period layout: Sociedad | Area | Contralor | Periodo (Q1, Q2, Q3...) | KPI
    let effectiveKpiCol = kpiCol >= 0 ? kpiCol : kpiGlobalCol;

    if (effectiveKpiCol === -1) {
      // Auto-detect numeric KPI column from data rows
      const maxCols = cleanRows.reduce((m, r) => Math.max(m, r.length), 0);
      let bestCol = -1;
      let bestScore = 0;
      for (let c = 0; c < maxCols; c++) {
        if (c === sociedadCol || c === areaCol || c === contralorCol || c === periodoCol) continue;
        const hdr = normalizeText(headerRow[c]);
        if (
          hdr === 'ano' ||
          hdr === 'anio' ||
          hdr === 'year' ||
          hdr === 'mes' ||
          hdr === 'fecha' ||
          hdr === 'id' ||
          hdr === 'no' ||
          hdr === 'num' ||
          hdr.startsWith('no.') ||
          hdr.startsWith('no ') ||
          hdr.includes('clave') ||
          hdr.includes('codigo') ||
          hdr.includes('rfc') ||
          hdr.includes('comentario') ||
          hdr.includes('observacion') ||
          hdr.includes('estatus')
        ) {
          continue;
        }
        let numHits = 0;
        let kpiScaleHits = 0;
        for (let r = headerRowIdx + 1; r < Math.min(cleanRows.length, headerRowIdx + 30); r++) {
          const v = parseSheetNumber(cleanRows[r][c]);
          if (v !== null) {
            numHits++;
            if (v >= 0 && v <= 5) kpiScaleHits++;
          }
        }
        const score = numHits + kpiScaleHits * 2;
        if (score > bestScore && numHits > 0) {
          bestScore = score;
          bestCol = c;
        }
      }
      effectiveKpiCol = bestCol;
    }

    interface GroupedSociedadEntry {
      sociedad: string;
      areaResponsable: string;
      contralorResponsable: string;
      quarterScores: Record<string, number[]>;
      explicitGlobal: number | null;
      firstRowIdx: number;
    }

    const grouped = new Map<string, GroupedSociedadEntry>();
    const seenQuarters = new Set<string>();

    for (let r = headerRowIdx + 1; r < cleanRows.length; r++) {
      const row = cleanRows[r];
      const sociedad = String(row[sociedadCol] ?? '').trim();
      if (!sociedad) continue;
      const normSoc = normalizeText(sociedad);
      if (
        normSoc.startsWith('promedio general') ||
        normSoc === 'promedio' ||
        normSoc === 'total' ||
        normSoc.startsWith('total ')
      ) {
        continue;
      }

      const areaResponsable = areaCol >= 0 ? String(row[areaCol] ?? '').trim() : '';
      const contralorResponsable = contralorCol >= 0 ? String(row[contralorCol] ?? '').trim() : '';
      const qKey = parsePeriodoQuarterCell(row[periodoCol]);
      const scoreVal = effectiveKpiCol >= 0 ? parseSheetNumber(row[effectiveKpiCol]) : null;
      const explicitGlobal =
        kpiGlobalCol >= 0 && kpiGlobalCol !== effectiveKpiCol
          ? parseSheetNumber(row[kpiGlobalCol])
          : null;

      if (!qKey && scoreVal === null && !areaResponsable && !contralorResponsable) {
        continue;
      }

      let entry = grouped.get(normSoc);
      if (!entry) {
        entry = {
          sociedad,
          areaResponsable,
          contralorResponsable,
          quarterScores: {},
          explicitGlobal: null,
          firstRowIdx: r,
        };
        grouped.set(normSoc, entry);
      } else {
        if (!entry.areaResponsable && areaResponsable) entry.areaResponsable = areaResponsable;
        if (!entry.contralorResponsable && contralorResponsable) entry.contralorResponsable = contralorResponsable;
      }

      if (qKey) {
        seenQuarters.add(qKey);
        if (scoreVal !== null) {
          if (!entry.quarterScores[qKey]) entry.quarterScores[qKey] = [];
          entry.quarterScores[qKey].push(scoreVal);
          populatedQuarters.add(qKey);
        }
      }
      if (explicitGlobal !== null) {
        entry.explicitGlobal = Number(explicitGlobal.toFixed(1));
      }
    }

    if (populatedQuarters.size === 0 && seenQuarters.size > 0) {
      seenQuarters.forEach((q) => populatedQuarters.add(q));
    }

    grouped.forEach((entry, normSoc) => {
      const quarters: Record<string, number | null> = {};
      const numericVals: number[] = [];
      Object.entries(entry.quarterScores).forEach(([qKey, scores]) => {
        if (scores.length > 0) {
          const avg = Number((scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1));
          quarters[qKey] = avg;
          numericVals.push(avg);
        }
      });

      const computedGlobal =
        entry.explicitGlobal !== null
          ? entry.explicitGlobal
          : numericVals.length > 0
          ? Number((numericVals.reduce((a, b) => a + b, 0) / numericVals.length).toFixed(1))
          : 0;

      rawRows.push({
        id: `ligado-${entry.firstRowIdx}-${normSoc.slice(0, 24).replace(/\s+/g, '-')}`,
        sociedad: entry.sociedad,
        areaResponsable: entry.areaResponsable || 'Sin Área',
        contralorResponsable: entry.contralorResponsable || 'Sin Contralor',
        q1: quarters['Q1'] ?? null,
        q2: quarters['Q2'] ?? null,
        quarters,
        kpiGlobal: computedGlobal,
      });
    });
  } else {
    // Wide layout: Q1, Q2, Q3... as separate columns
    for (let r = headerRowIdx + 1; r < cleanRows.length; r++) {
      const row = cleanRows[r];
      const sociedad = String(row[sociedadCol] ?? '').trim();
      if (!sociedad) continue;
      const normSoc = normalizeText(sociedad);
      if (
        normSoc.startsWith('promedio general') ||
        normSoc === 'promedio' ||
        normSoc === 'total' ||
        normSoc.startsWith('total ')
      ) {
        continue;
      }

      const areaResponsable = areaCol >= 0 ? String(row[areaCol] ?? '').trim() : '';
      const contralorResponsable = contralorCol >= 0 ? String(row[contralorCol] ?? '').trim() : '';

      const quarters: Record<string, number | null> = {};
      const numericVals: number[] = [];
      quarterCols.forEach((colIdx, qKey) => {
        const val = parseSheetNumber(row[colIdx]);
        if (val !== null) {
          const rounded = Number(val.toFixed(1));
          quarters[qKey] = rounded;
          numericVals.push(rounded);
          populatedQuarters.add(qKey);
        } else {
          quarters[qKey] = null;
        }
      });

      const explicitGlobal = kpiGlobalCol >= 0 ? parseSheetNumber(row[kpiGlobalCol]) : null;
      const computedGlobal =
        explicitGlobal !== null
          ? Number(explicitGlobal.toFixed(1))
          : numericVals.length > 0
          ? Number((numericVals.reduce((a, b) => a + b, 0) / numericVals.length).toFixed(1))
          : 0;

      if (numericVals.length === 0 && explicitGlobal === null && !areaResponsable && !contralorResponsable) {
        continue;
      }

      rawRows.push({
        id: `ligado-${r}-${normSoc.slice(0, 24).replace(/\s+/g, '-')}`,
        sociedad,
        areaResponsable: areaResponsable || 'Sin Área',
        contralorResponsable: contralorResponsable || 'Sin Contralor',
        q1: quarters['Q1'] ?? null,
        q2: quarters['Q2'] ?? null,
        quarters,
        kpiGlobal: computedGlobal,
      });
    }
  }

  const activeQuarters = sortQuarters(
    populatedQuarters.size > 0 ? populatedQuarters : quarterCols.keys(),
    'Q_FIRST'
  );

  // Normalize quarters map across all rows so every activeQuarter key exists cleanly
  const rows = rawRows.map((row) => {
    const normalizedQuarters: Record<string, number | null> = {};
    activeQuarters.forEach((q) => {
      normalizedQuarters[q] = row.quarters?.[q] ?? null;
    });
    return {
      ...row,
      quarters: normalizedQuarters,
    };
  });

  const kpiGlobal =
    rows.length > 0
      ? Number((rows.reduce((acc, r) => acc + r.kpiGlobal, 0) / rows.length).toFixed(1))
      : 0;

  return {
    rows,
    quarters: activeQuarters,
    kpiGlobal,
    sheetTitle,
  };
}

function formatMercaderiasAmount(val: unknown): string {
  if (val === null || val === undefined) return '';
  const raw = String(val).trim();
  if (!raw || raw === '-') return raw;
  const num = parseSheetNumber(val);
  if (num === null) return raw;
  const absFormatted = Math.abs(Math.round(num)).toLocaleString('en-US');
  if (num < 0) return `(${absFormatted})`;
  return absFormatted;
}

function formatMercaderiasDif(val: unknown): string {
  if (val === null || val === undefined) return '-';
  const raw = String(val).trim();
  if (!raw || raw === '-') return '-';
  const num = parseSheetNumber(val);
  if (num === null) return raw;
  if (Math.abs(num) < 0.005) return '-';
  const hasDecimals = Math.abs(num % 1) > 0.009 && Math.abs(num) < 100000;
  const absFormatted = Math.abs(num).toLocaleString('en-US', {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: hasDecimals ? 2 : 0,
  });
  return num < 0 ? `(${absFormatted})` : absFormatted;
}

export function parseMercaderiasMatrix(matrix: unknown[][], sheetTitle: string): MercaderiasSheetData {
  const cleanRows = (matrix || []).filter((r) => Array.isArray(r) && r.some((c) => String(c ?? '').trim() !== ''));

  let area = 'CONTROL DE INGRESOS';
  let responsable = 'NELIDA CASTRO';
  let sociedad = '110- Distribuidora Liverpool, SA de CV';
  const yearsSet = new Set<string>();

  for (let r = 0; r < Math.min(cleanRows.length, 15); r++) {
    const row = cleanRows[r];
    for (let c = 0; c < row.length; c++) {
      const cellStr = String(row[c] ?? '').trim();
      const norm = normalizeText(cellStr);
      const nextVal = String(row[c + 1] ?? '').trim() || String(row[c + 2] ?? '').trim();
      if ((norm === 'area' || norm === 'area:') && nextVal) area = nextVal.toUpperCase();
      else if ((norm === 'responsable' || norm === 'responsable:') && nextVal) responsable = nextVal.toUpperCase();
      else if ((norm === 'sociedad' || norm === 'sociedad:') && nextVal) sociedad = nextVal;
      const ym = cellStr.match(/\b(202[0-9])\b/g);
      if (ym) ym.forEach((y) => yearsSet.add(y));
    }
  }

  // Detect column layout from any header row containing VARIACIONES / PDM / ECC / BW / CO
  const findColsInRow = (row: unknown[]) => {
    let varCol = -1;
    let periodoCol = -1;
    let anioCol = -1;
    let pdmCol = -1;
    let eccCol = -1;
    let bwCol = -1;
    let coCol = -1;
    let difCol = -1;
    let kpiCol = -1;

    for (let c = 0; c < row.length; c++) {
      const norm = normalizeText(row[c]);
      if (!norm) continue;
      if (varCol === -1 && (norm.includes('variacion') || norm.includes('concepto') || norm.includes('cruce'))) {
        varCol = c;
      } else if (periodoCol === -1 && (norm === 'periodo' || norm === 'trimestre' || norm === 'q')) {
        periodoCol = c;
      } else if (anioCol === -1 && (norm === 'ano' || norm === 'year')) {
        anioCol = c;
      } else if (pdmCol === -1 && (norm === 'pdm' || norm.includes('venta pdm'))) {
        pdmCol = c;
      } else if (eccCol === -1 && (norm === 'ecc' || norm.includes('venta ecc'))) {
        eccCol = c;
      } else if (bwCol === -1 && (norm === 'bw' || norm.includes('venta bw'))) {
        bwCol = c;
      } else if (coCol === -1 && (norm === 'co' || norm.includes('venta co'))) {
        coCol = c;
      } else if (difCol === -1 && (norm.includes('diferencia') || norm === 'dif')) {
        difCol = c;
      } else if (kpiCol === -1 && norm === 'kpi') {
        kpiCol = c;
      }
    }
    if (varCol >= 0 && (pdmCol >= 0 || eccCol >= 0 || bwCol >= 0 || coCol >= 0)) {
      return { varCol, periodoCol, anioCol, pdmCol, eccCol, bwCol, coCol, difCol, kpiCol };
    }
    return null;
  };

  let activeCols: ReturnType<typeof findColsInRow> = null;
  let currentPeriodo: string = 'Q1';
  const blocksMap = new Map<string, { rows: VariacionSistemaRow[]; totales?: VariacionPeriodoBlock['totales'] }>();

  const ensureBlock = (p: string) => {
    if (!blocksMap.has(p)) {
      blocksMap.set(p, { rows: [] });
    }
    return blocksMap.get(p)!;
  };

  for (let r = 0; r < cleanRows.length; r++) {
    const row = cleanRows[r];
    const detected = findColsInRow(row);
    if (detected) {
      activeCols = detected;
      // Check if header row or previous row specifies a Quarter title
      const rowJoin = row.map(normalizeText).join(' ');
      if (rowJoin.includes('todos') || rowJoin.includes('consolidado') || rowJoin.includes('acumulado')) {
        currentPeriodo = 'todos';
      } else {
        const qInRow = row.map((c) => normalizeQuarterCode(c, 'Q_FIRST')).find(Boolean);
        if (qInRow) currentPeriodo = qInRow;
      }
      continue;
    }

    // Check section banner row (e.g. "Primer Trimestre (Q1)", "Q2", "3 TRIMESTRE", "TODOS")
    const nonEmptyCells = row.map((c) => String(c ?? '').trim()).filter(Boolean);
    if (nonEmptyCells.length <= 2) {
      const joined = normalizeText(nonEmptyCells.join(' '));
      if (joined.includes('todos los periodos') || joined.includes('consolidado') || joined === 'todos') {
        currentPeriodo = 'todos';
        continue;
      }
      const qBanner = normalizeQuarterCode(joined, 'Q_FIRST');
      if (qBanner && !joined.includes('con')) {
        currentPeriodo = qBanner;
        continue;
      }
    }

    if (!activeCols) continue;

    const varVal = String(row[activeCols.varCol] ?? '').trim();
    if (!varVal) continue;
    const normVar = normalizeText(varVal);

    if (activeCols.anioCol >= 0) {
      const yr = String(row[activeCols.anioCol] ?? '').trim();
      if (/^\d{4}$/.test(yr)) yearsSet.add(yr);
    }

    let rowPeriodo = currentPeriodo;
    if (activeCols.periodoCol >= 0) {
      const rawP = String(row[activeCols.periodoCol] ?? '').trim();
      const normP = normalizeText(rawP);
      if (normP.includes('todos') || normP.includes('acumulado') || normP.includes('consolidado')) {
        rowPeriodo = 'todos';
      } else {
        const qCell = normalizeQuarterCode(rawP, 'Q_FIRST');
        if (qCell) rowPeriodo = qCell;
      }
    }

    const pdmRaw = activeCols.pdmCol >= 0 ? row[activeCols.pdmCol] : '';
    const eccRaw = activeCols.eccCol >= 0 ? row[activeCols.eccCol] : '';
    const bwRaw = activeCols.bwCol >= 0 ? row[activeCols.bwCol] : '';
    const coRaw = activeCols.coCol >= 0 ? row[activeCols.coCol] : '';
    const difRaw = activeCols.difCol >= 0 ? row[activeCols.difCol] : '';
    const kpiNum = activeCols.kpiCol >= 0 ? (parseSheetNumber(row[activeCols.kpiCol]) ?? 3.0) : 3.0;

    if (normVar === 'totales' || normVar === 'total') {
      const blk = ensureBlock(rowPeriodo);
      blk.totales = {
        periodo: rowPeriodo.toUpperCase(),
        variacion: 'TOTALES',
        ventaPdm: formatMercaderiasAmount(pdmRaw) || '0',
        ventaEcc: formatMercaderiasAmount(eccRaw) || '0',
        ventaBw: formatMercaderiasAmount(bwRaw) || '0',
        ventaCo: formatMercaderiasAmount(coRaw) || '0',
        difVentas: formatMercaderiasDif(difRaw),
        kpi: Number(kpiNum.toFixed(1)),
      };
      continue;
    }

    const difNum = parseSheetNumber(difRaw);
    const hasBw = Boolean(String(bwRaw ?? '').trim());
    const bwIsRed = hasBw && kpiNum < 2.5 && (difNum !== null && Math.abs(difNum) > 1000);

    const blk = ensureBlock(rowPeriodo);
    blk.rows.push({
      id: `${rowPeriodo.toLowerCase()}-${blk.rows.length}-${normVar.replace(/\s+/g, '-')}`,
      periodo: rowPeriodo.toUpperCase(),
      variacion: varVal,
      ventaPdm: formatMercaderiasAmount(pdmRaw),
      ventaEcc: formatMercaderiasAmount(eccRaw),
      ventaBw: formatMercaderiasAmount(bwRaw),
      ventaCo: formatMercaderiasAmount(coRaw),
      difVentas: formatMercaderiasDif(difRaw),
      kpi: Number(kpiNum.toFixed(1)),
      bwIsRed,
    });
  }

  const quarterNames: Record<string, string> = {
    Q1: 'Primer Trimestre (Q1)',
    Q2: 'Segundo Trimestre (Q2)',
    Q3: 'Tercer Trimestre (Q3)',
    Q4: 'Cuarto Trimestre (Q4)',
  };

  const qKeys = sortQuarters(
    Array.from(blocksMap.keys()).filter((k) => k !== 'todos' && blocksMap.get(k)!.rows.length > 0),
    'Q_FIRST'
  );

  const blocks: VariacionPeriodoBlock[] = qKeys.map((q) => {
    const entry = blocksMap.get(q)!;
    const sumNum = (selector: (r: VariacionSistemaRow) => string) => {
      const total = entry.rows.reduce((acc, r) => acc + (parseSheetNumber(selector(r)) ?? 0), 0);
      return formatMercaderiasAmount(total) || '0';
    };
    const difSum = entry.rows.reduce((acc, r) => acc + (parseSheetNumber(r.difVentas) ?? 0), 0);
    const avgKpi =
      entry.rows.length > 0
        ? Number((entry.rows.reduce((a, b) => a + b.kpi, 0) / entry.rows.length).toFixed(1))
        : 0;

    return {
      periodo: q,
      nombre: quarterNames[q] || `Periodo ${q}`,
      rows: entry.rows,
      totales: entry.totales || {
        variacion: 'TOTALES',
        ventaPdm: sumNum((r) => r.ventaPdm),
        ventaEcc: sumNum((r) => r.ventaEcc),
        ventaBw: sumNum((r) => r.ventaBw),
        ventaCo: sumNum((r) => r.ventaCo),
        difVentas: formatMercaderiasDif(difSum),
        kpi: avgKpi,
      },
    };
  });

  // Build or reuse consolidated 'todos' block
  let todosBlock: VariacionPeriodoBlock;
  const explicitTodos = blocksMap.get('todos');
  if (explicitTodos && explicitTodos.rows.length > 0) {
    const avgKpi =
      explicitTodos.rows.length > 0
        ? Number((explicitTodos.rows.reduce((a, b) => a + b.kpi, 0) / explicitTodos.rows.length).toFixed(1))
        : 0;
    todosBlock = {
      periodo: 'todos',
      nombre: `Todos los Periodos (${qKeys.join(' + ')} Consolidado)`,
      rows: explicitTodos.rows,
      totales: explicitTodos.totales || {
        periodo: 'TODOS',
        variacion: 'TOTALES',
        ventaPdm: '0',
        ventaEcc: '0',
        ventaBw: '0',
        ventaCo: '0',
        difVentas: '-',
        kpi: avgKpi,
      },
    };
  } else {
    // Consolidate dynamically across all Q blocks by variacion label
    const byVar = new Map<
      string,
      {
        variacion: string;
        pdm: number;
        hasPdm: boolean;
        ecc: number;
        hasEcc: boolean;
        bw: number;
        hasBw: boolean;
        co: number;
        hasCo: boolean;
        dif: number;
        hasDif: boolean;
        kpis: number[];
        bwIsRed: boolean;
      }
    >();

    blocks.forEach((b) => {
      b.rows.forEach((row) => {
        const key = normalizeText(row.variacion);
        let acc = byVar.get(key);
        if (!acc) {
          acc = {
            variacion: row.variacion,
            pdm: 0,
            hasPdm: false,
            ecc: 0,
            hasEcc: false,
            bw: 0,
            hasBw: false,
            co: 0,
            hasCo: false,
            dif: 0,
            hasDif: false,
            kpis: [],
            bwIsRed: false,
          };
          byVar.set(key, acc);
        }
        const vPdm = parseSheetNumber(row.ventaPdm);
        if (vPdm !== null) {
          acc.pdm += vPdm;
          acc.hasPdm = true;
        }
        const vEcc = parseSheetNumber(row.ventaEcc);
        if (vEcc !== null) {
          acc.ecc += vEcc;
          acc.hasEcc = true;
        }
        const vBw = parseSheetNumber(row.ventaBw);
        if (vBw !== null) {
          acc.bw += vBw;
          acc.hasBw = true;
        }
        const vCo = parseSheetNumber(row.ventaCo);
        if (vCo !== null) {
          acc.co += vCo;
          acc.hasCo = true;
        }
        const vDif = parseSheetNumber(row.difVentas);
        if (vDif !== null) {
          acc.dif += vDif;
          acc.hasDif = true;
        }
        acc.kpis.push(row.kpi);
        if (row.bwIsRed) acc.bwIsRed = true;
      });
    });

    const todosRows: VariacionSistemaRow[] = Array.from(byVar.values()).map((acc, idx) => {
      const kpiAvg =
        acc.kpis.length > 0
          ? Number((acc.kpis.reduce((a, b) => a + b, 0) / acc.kpis.length).toFixed(1))
          : 3.0;
      return {
        id: `todos-${idx}-${normalizeText(acc.variacion).replace(/\s+/g, '-')}`,
        periodo: 'TODOS',
        variacion: acc.variacion,
        ventaPdm: acc.hasPdm ? formatMercaderiasAmount(acc.pdm) : '',
        ventaEcc: acc.hasEcc ? formatMercaderiasAmount(acc.ecc) : '',
        ventaBw: acc.hasBw ? formatMercaderiasAmount(acc.bw) : '',
        ventaCo: acc.hasCo ? formatMercaderiasAmount(acc.co) : '',
        difVentas: acc.hasDif ? formatMercaderiasDif(acc.dif) : '-',
        kpi: kpiAvg,
        bwIsRed: acc.bwIsRed,
      };
    });

    const totPdm = blocks.reduce((a, b) => a + (parseSheetNumber(b.totales.ventaPdm) ?? 0), 0);
    const totEcc = blocks.reduce((a, b) => a + (parseSheetNumber(b.totales.ventaEcc) ?? 0), 0);
    const totBw = blocks.reduce((a, b) => a + (parseSheetNumber(b.totales.ventaBw) ?? 0), 0);
    const totCo = blocks.reduce((a, b) => a + (parseSheetNumber(b.totales.ventaCo) ?? 0), 0);
    const totDif = blocks.reduce((a, b) => a + (parseSheetNumber(b.totales.difVentas) ?? 0), 0);
    const totKpi =
      blocks.length > 0
        ? Number((blocks.reduce((a, b) => a + b.totales.kpi, 0) / blocks.length).toFixed(1))
        : 0;

    todosBlock = {
      periodo: 'todos',
      nombre: `Todos los Periodos (${qKeys.join(' + ')} Consolidado)`,
      rows: todosRows,
      totales: {
        periodo: 'TODOS',
        variacion: 'TOTALES',
        ventaPdm: formatMercaderiasAmount(totPdm) || '0',
        ventaEcc: formatMercaderiasAmount(totEcc) || '0',
        ventaBw: formatMercaderiasAmount(totBw) || '0',
        ventaCo: formatMercaderiasAmount(totCo) || '0',
        difVentas: formatMercaderiasDif(totDif),
        kpi: totKpi,
      },
    };
  }

  const quartersKpi: Record<string, number> = {};
  blocks.forEach((b) => {
    quartersKpi[b.periodo] = b.totales.kpi;
  });

  const kpiGlobal = todosBlock.totales.kpi;
  const years = Array.from(yearsSet).sort();

  return {
    metadata: {
      area,
      responsable,
      sociedad,
      kpiGlobal,
      quartersKpi,
    },
    blocks,
    todosBlock,
    years: years.length > 0 ? years : ['2026'],
    sheetTitle,
  };
}

function parseInventarioAmount(value: unknown, usesEuropeanDots: boolean): number | null {
  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : null;
  }
  const raw = String(value ?? '').trim();
  if (!raw || raw === '-' || raw === '—' || raw === 'N/A' || raw === 'n/a') {
    return null;
  }
  const isParenNeg = /^\(.*\)$/.test(raw);
  const stripped = raw
    .replace(/[()]/g, '')
    .replace(/[$MXN\s]/gi, '');

  // Handle Spanish/European thousands separator with single or multiple dots (e.g. "873.867" or "35.776.295.287")
  if (usesEuropeanDots && !stripped.includes(',') && /^-?\d{1,3}(\.\d{3})+$/.test(stripped)) {
    const num = Number(stripped.replace(/\./g, ''));
    if (Number.isFinite(num)) {
      return isParenNeg ? -Math.abs(num) : num;
    }
  }
  return parseSheetNumber(value);
}

function classifyInventarioRubroTipo(rubro: string): 'inventarios' | 'costo_ventas' | 'otros' {
  const norm = normalizeText(rubro);
  if (norm.includes('inventario')) return 'inventarios';
  if (norm.includes('costo') || norm.includes('cto')) return 'costo_ventas';
  return 'otros';
}

function cleanSociedadCode(raw: unknown): string {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    return String(Math.trunc(raw));
  }
  const trimmed = String(raw ?? '').trim();
  if (/^\d+\.0+$/.test(trimmed)) {
    return trimmed.replace(/\.0+$/, '');
  }
  return trimmed;
}

function cleanInventarioYear(raw: unknown): string {
  if (typeof raw === 'number' && Number.isFinite(raw)) {
    const intYr = Math.trunc(raw);
    return intYr >= 1900 && intYr <= 2100 ? String(intYr) : '';
  }
  const s = String(raw ?? '').trim();
  const m = s.match(/\b(20\d{2})\b/);
  return m ? m[1] : s;
}

export function parseInventarioCtoVtasMatrix(
  matrix: unknown[][],
  sheetTitle: string
): InventarioCtoVtasSheetData {
  const allRows = (matrix || []).filter(
    (r) => Array.isArray(r) && r.some((c) => String(c ?? '').trim() !== '')
  );

  // Locate header row across the top 25 non-empty rows
  let headerRowIdx = 0;
  let bestScore = -1;
  for (let r = 0; r < Math.min(allRows.length, 25); r++) {
    const normCells = allRows[r].map(normalizeText);
    let score = 0;
    if (normCells.some((c) => c === 'periodo' || c === 'trimestre')) score += 10;
    if (normCells.some((c) => c === 'sociedad')) score += 10;
    if (normCells.some((c) => c === 'rubro')) score += 15;
    if (normCells.some((c) => c === 'contralor')) score += 10;
    if (normCells.some((c) => c === 'concepto')) score += 15;
    if (normCells.some((c) => c === 'importe')) score += 12;
    if (normCells.some((c) => c.includes('sistema sap') || c === 'sap')) score += 15;
    if (normCells.some((c) => c.includes('sistema bw') || c === 'bw')) score += 15;
    if (normCells.some((c) => c === 'diferencia' || c.includes('diferencia'))) score += 12;
    if (normCells.some((c) => c === 'kpi')) score += 10;
    if (normCells.some((c) => c === 'ano' || c === 'anio' || c === 'year')) score += 5;
    if (normCells.some((c) => c === 'mes')) score += 5;
    if (score > bestScore) {
      bestScore = score;
      headerRowIdx = r;
    }
  }

  const headerRow = allRows[headerRowIdx] || [];
  const normHeaders = headerRow.map(normalizeText);

  const findCol = (pred: (h: string, idx: number) => boolean): number =>
    normHeaders.findIndex((h, idx) => Boolean(h) && pred(h, idx));

  const anoCol = findCol((h) => h === 'ano' || h === 'anio' || h === 'year');
  const mesCol = findCol((h) => h === 'mes' || h === 'month');
  const periodoCol = findCol((h) => h === 'periodo' || h === 'trimestre' || h === 'quarter' || h === 'q');
  const sociedadCol = findCol((h) => h === 'sociedad' || h === 'soc' || h === 'clave sociedad');
  const razonSocialCol = findCol((h) => h === 'razon social' || h.includes('razon social') || h === 'empresa');
  const rubroCol = findCol((h) => h === 'rubro' || h.includes('rubro'));
  const contralorCol = findCol((h) => h === 'contralor' || h.includes('contralor') || h.includes('responsable'));
  const conceptoCol = findCol((h) => h === 'concepto' || h.includes('concepto') || h.includes('partida'));
  const importeCol = findCol((h) => h === 'importe' || h.includes('importe') || h === 'monto');
  const sapCol = findCol((h) => h === 'sistema sap' || h.includes('sistema sap') || h === 'sap');
  const bwCol = findCol((h) => h === 'sistema bw' || h.includes('sistema bw') || h === 'bw');
  const diferenciaCol = findCol((h) => h === 'diferencia' || h.includes('diferencia') || h === 'dif');
  const kpiCol = findCol((h) => h === 'kpi' || h.includes('kpi') || h.includes('calificacion'));

  // Detect whether string numbers in this sheet use European/Spanish dot-thousands & comma-decimals
  let usesEuropeanDots = false;
  const amountCols = [importeCol, sapCol, bwCol, diferenciaCol].filter((c) => c >= 0);
  for (let r = headerRowIdx + 1; r < allRows.length && !usesEuropeanDots; r++) {
    const row = allRows[r];
    for (const c of amountCols) {
      const val = row[c];
      if (typeof val === 'string') {
        const s = val.replace(/[()$MXN\s]/gi, '').trim();
        const dotCount = (s.match(/\./g) || []).length;
        if (dotCount > 1 || (s.includes('.') && s.includes(',') && s.lastIndexOf(',') > s.lastIndexOf('.'))) {
          usesEuropeanDots = true;
          break;
        }
      }
    }
    if (!usesEuropeanDots && kpiCol >= 0 && typeof row[kpiCol] === 'string') {
      const kStr = row[kpiCol].trim();
      if (/^\d+,\d{1,2}$/.test(kStr)) {
        usesEuropeanDots = true;
      }
    }
  }

  const summaryRows: InventarioSummaryRecord[] = [];
  const detailRows: InventarioDetailRecord[] = [];
  const periodsSet = new Set<string>();
  const yearsSet = new Set<string>();
  const sociedadesMap = new Map<string, { sociedad: string; razonSocial: string }>();
  const contraloresSet = new Set<string>();

  for (let r = headerRowIdx + 1; r < allRows.length; r++) {
    const row = allRows[r];
    const rawRubro = rubroCol >= 0 ? String(row[rubroCol] ?? '').trim() : '';
    const rawPeriodo = periodoCol >= 0 ? String(row[periodoCol] ?? '').trim() : '';
    const rawConcepto = conceptoCol >= 0 ? String(row[conceptoCol] ?? '').trim() : '';

    // Skip repeated header rows
    if (normalizeText(rawRubro) === 'rubro' && normalizeText(rawPeriodo) === 'periodo') {
      continue;
    }

    const normRubro = normalizeText(rawRubro);
    const normConcepto = normalizeText(rawConcepto);
    if (
      normRubro === 'total' ||
      normRubro.startsWith('total ') ||
      normConcepto === 'total' ||
      normConcepto.startsWith('total partidas')
    ) {
      continue;
    }

    const ano = anoCol >= 0 ? cleanInventarioYear(row[anoCol]) : '';
    const mes = mesCol >= 0 ? String(row[mesCol] ?? '').trim() : '';
    const normalizedQ = normalizeQuarterCode(rawPeriodo, 'Q_FIRST');
    const periodo = normalizedQ || rawPeriodo || '';
    const sociedad = sociedadCol >= 0 ? cleanSociedadCode(row[sociedadCol]) : '';
    const razonSocial = razonSocialCol >= 0 ? String(row[razonSocialCol] ?? '').trim() : '';
    const contralor = contralorCol >= 0 ? String(row[contralorCol] ?? '').trim() : '';

    const importe = importeCol >= 0 ? parseInventarioAmount(row[importeCol], usesEuropeanDots) : null;
    const sistemaSap = sapCol >= 0 ? parseInventarioAmount(row[sapCol], usesEuropeanDots) : null;
    const sistemaBw = bwCol >= 0 ? parseInventarioAmount(row[bwCol], usesEuropeanDots) : null;
    const rawDiferencia = diferenciaCol >= 0 ? parseInventarioAmount(row[diferenciaCol], usesEuropeanDots) : null;
    const kpiRaw = kpiCol >= 0 ? parseSheetNumber(row[kpiCol]) : null;
    const kpi = kpiRaw !== null ? Number(kpiRaw.toFixed(1)) : null;

    const hasSummaryValues =
      sistemaSap !== null || sistemaBw !== null || rawDiferencia !== null || kpi !== null;
    const isSummaryRow = rawConcepto === '' && hasSummaryValues;
    const isDetailRow = rawConcepto !== '' && importe !== null;

    if (!isSummaryRow && !isDetailRow) {
      continue;
    }

    const rubroTipo = classifyInventarioRubroTipo(rawRubro);

    if (periodo) periodsSet.add(periodo);
    if (ano) yearsSet.add(ano);
    if (sociedad) {
      const existingSoc = sociedadesMap.get(sociedad);
      if (!existingSoc) {
        sociedadesMap.set(sociedad, { sociedad, razonSocial });
      } else if (!existingSoc.razonSocial && razonSocial) {
        existingSoc.razonSocial = razonSocial;
      }
    }
    if (contralor) contraloresSet.add(contralor);

    if (isSummaryRow) {
      const diferencia =
        rawDiferencia !== null
          ? rawDiferencia
          : sistemaSap !== null && sistemaBw !== null
          ? sistemaBw - sistemaSap
          : null;

      summaryRows.push({
        id: `inv-sum-${r}-${periodo || 'na'}-${sociedad || 'na'}-${normRubro.replace(/\s+/g, '-')}`,
        ano,
        mes,
        periodo,
        sociedad,
        razonSocial,
        rubro: rawRubro || 'Sin rubro',
        rubroTipo,
        contralor,
        sistemaSap,
        sistemaBw,
        diferencia,
        kpi,
      });
    } else if (isDetailRow && importe !== null) {
      detailRows.push({
        id: `inv-det-${r}-${periodo || 'na'}-${sociedad || 'na'}-${normConcepto.slice(0, 24).replace(/\s+/g, '-')}`,
        ano,
        mes,
        periodo,
        sociedad,
        razonSocial,
        rubro: rawRubro || 'Sin rubro',
        rubroTipo,
        contralor,
        concepto: rawConcepto,
        importe,
      });
    }
  }

  const availablePeriodos = Array.from(periodsSet).sort((a, b) => {
    const qa = normalizeQuarterCode(a, 'Q_FIRST');
    const qb = normalizeQuarterCode(b, 'Q_FIRST');
    if (qa && qb) {
      return (Number(qa.replace(/\D/g, '')) || 99) - (Number(qb.replace(/\D/g, '')) || 99);
    }
    if (qa) return -1;
    if (qb) return 1;
    return a.localeCompare(b, 'es', { numeric: true });
  });

  const availableYears = Array.from(yearsSet).sort((a, b) => b.localeCompare(a));

  const availableSociedades = Array.from(sociedadesMap.values())
    .sort((a, b) => a.sociedad.localeCompare(b.sociedad, undefined, { numeric: true }))
    .map((s) => ({
      ...s,
      label: s.razonSocial ? `${s.sociedad} - ${s.razonSocial}` : s.sociedad,
    }));

  const quartersKpi: Record<string, number> = {};
  availablePeriodos.forEach((p) => {
    const vals = summaryRows
      .filter((row) => row.periodo === p && typeof row.kpi === 'number' && Number.isFinite(row.kpi))
      .map((row) => row.kpi as number);
    if (vals.length > 0) {
      quartersKpi[p] = Number((vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(1));
    }
  });

  const allKpis = summaryRows
    .map((row) => row.kpi)
    .filter((v): v is number => typeof v === 'number' && Number.isFinite(v));
  const kpiGlobal =
    allKpis.length > 0
      ? Number((allKpis.reduce((a, b) => a + b, 0) / allKpis.length).toFixed(1))
      : 0;

  const contralorResponsable =
    contraloresSet.size > 0
      ? Array.from(contraloresSet).join(' / ').toUpperCase()
      : 'SIN ASIGNAR';

  const sociedadPrincipal =
    availableSociedades.length > 0 ? availableSociedades[0].label : '';

  return {
    summaryRows,
    detailRows,
    availablePeriodos,
    availableYears,
    availableSociedades,
    quartersKpi,
    kpiGlobal,
    contralorResponsable,
    sociedadPrincipal,
    sheetTitle,
  };
}

function findMatchingTab(
  tabs: InspectedSheetTab[],
  target: 'CREDITO' | 'INVENTARIO' | 'PROVEEDORES' | 'LIGADO' | 'MERCADERIAS'
): InspectedSheetTab | null {
  if (target === 'INVENTARIO') {
    const exactInv = tabs.find((t) => {
      const n = normalizeText(t.title);
      return (
        n === 'inventario cto ventas' ||
        n === 'inventario cto vtas' ||
        n === 'inventario costo de ventas' ||
        n === 'inventario / costo de ventas' ||
        n === 'inventarios cto ventas'
      );
    });
    if (exactInv) return exactInv;

    const comboInv = tabs.find((t) => {
      const n = normalizeText(t.title);
      return n.includes('inventario') && (n.includes('cto') || n.includes('costo') || n.includes('venta'));
    });
    if (comboInv) return comboInv;

    return tabs.find((t) => normalizeText(t.title).includes('inventario')) || null;
  }

  const targetNorm = normalizeText(target);
  const exact = tabs.find((t) => normalizeText(t.title) === targetNorm);
  if (exact) return exact;

  const starts = tabs.find((t) => normalizeText(t.title).startsWith(targetNorm));
  if (starts) return starts;

  const includes = tabs.find((t) => normalizeText(t.title).includes(targetNorm));
  if (includes) return includes;

  if (target === 'CREDITO') {
    return tabs.find((t) => normalizeText(t.title).includes('cartera')) || null;
  }
  return null;
}

async function handleAuthOrHttpError(res: Response, hasToken: boolean): Promise<never> {
  const errJson = await res.json().catch(() => null);
  const details = errJson?.details || errJson?.error || `HTTP ${res.status}`;
  const authStatus = errJson?.authStatus;
  if (!hasToken && (res.status === 401 || res.status === 403 || authStatus === 401 || authStatus === 403)) {
    throw new OperativosSheetsAuthRequiredError(
      'Inicia sesión una sola vez con tu cuenta de Google corporativa para cargar los tableros desde Google Sheets.',
      'missing_auth'
    );
  }
  if (res.status === 401 || authStatus === 401 || (hasToken && String(details).includes('HTTP 401'))) {
    throw new OperativosSheetsAuthRequiredError(
      'Tu sesión de Google expiró. Reconectando con tu cuenta corporativa...',
      'token_expired'
    );
  }
  if ((res.status === 403 || authStatus === 403) && !String(details).includes('exportSizeLimitExceeded')) {
    throw new OperativosSheetsAuthRequiredError(
      `No se pudo acceder a la hoja de Google Sheets (${details}).`,
      'permission_denied'
    );
  }
  throw new Error(`No se pudo descargar Google Sheets (${details}).`);
}

let inFlightSync: Promise<OperativosSheetsBundle> | null = null;
let inFlightToken: string | undefined;

export async function syncOperativosFromGoogleSheets(accessToken?: string): Promise<OperativosSheetsBundle> {
  const normalizedToken = accessToken?.trim() || '';
  if (inFlightSync && inFlightToken === normalizedToken) {
    return inFlightSync;
  }

  inFlightToken = normalizedToken;
  const run = (async (): Promise<OperativosSheetsBundle> => {
    const headers: Record<string, string> = {};
    if (normalizedToken) {
      headers.Authorization = `Bearer ${normalizedToken}`;
    }

    const inspectRes = await fetch(
      `/api/sheets/inspect?fileId=${encodeURIComponent(OPERATIVOS_FILE_ID)}&_t=${Date.now()}`,
      { headers, cache: 'no-store' }
    );
    if (!inspectRes.ok) {
      await handleAuthOrHttpError(inspectRes, Boolean(normalizedToken));
    }

    const inspectData = await inspectRes.json();
    const warnings: string[] = [];

    const sheetMatrices: Record<string, unknown[][]> = {};
    const resolvedTitles: Partial<
      Record<'CREDITO' | 'INVENTARIO' | 'PROVEEDORES' | 'LIGADO' | 'MERCADERIAS', string>
    > = {};

    const targetKeys = ['CREDITO', 'INVENTARIO', 'PROVEEDORES', 'LIGADO', 'MERCADERIAS'] as const;

    if (inspectData.kind === 'binary') {
      const dlRes = await fetch(
        `/api/drive/download?fileId=${encodeURIComponent(OPERATIVOS_FILE_ID)}&_t=${Date.now()}`,
        { headers, cache: 'no-store' }
      );
      if (!dlRes.ok) {
        await handleAuthOrHttpError(dlRes, Boolean(normalizedToken));
      }
      const buffer = await dlRes.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });
      const tabs: InspectedSheetTab[] = workbook.SheetNames.map((name, idx) => ({
        sheetId: idx,
        title: name,
      }));
      targetKeys.forEach((key) => {
        const match = findMatchingTab(tabs, key);
        if (match) {
          resolvedTitles[key] = match.title;
          const ws = workbook.Sheets[match.title];
          sheetMatrices[key] = XLSX.utils.sheet_to_json(ws, { header: 1, defval: '' }) as unknown[][];
        } else {
          warnings.push(`No se encontró la hoja "${key === 'INVENTARIO' ? 'INVENTARIO CTO VENTAS' : key}" en el archivo.`);
        }
      });
    } else {
      const tabs = (inspectData.sheets || inspectData.tabs || []) as InspectedSheetTab[];
      await Promise.all(
        targetKeys.map(async (key) => {
          const match = findMatchingTab(tabs, key);
          if (!match) {
            warnings.push(`No se encontró la hoja "${key === 'INVENTARIO' ? 'INVENTARIO CTO VENTAS' : key}" en Google Sheets.`);
            return;
          }
          resolvedTitles[key] = match.title;
          const tabRes = await fetch(
            `/api/sheets/tab-values?fileId=${encodeURIComponent(OPERATIVOS_FILE_ID)}&title=${encodeURIComponent(match.title)}&sheetId=${encodeURIComponent(String(match.sheetId))}&rowCount=${encodeURIComponent(String(match.rowCount || 0))}&columnCount=${encodeURIComponent(String(match.columnCount || 0))}&_t=${Date.now()}`,
            { headers, cache: 'no-store' }
          );
          if (!tabRes.ok) {
            if (tabRes.status === 401 || tabRes.status === 403) {
              await handleAuthOrHttpError(tabRes, Boolean(normalizedToken));
            }
            warnings.push(`Error leyendo hoja "${match.title}" (${tabRes.status}).`);
            return;
          }
          const tabJson = await tabRes.json();
          if (Array.isArray(tabJson.values)) {
            sheetMatrices[key] = tabJson.values;
          } else if (typeof tabJson.csv === 'string' && tabJson.csv.trim().length > 0) {
            const csvWb = XLSX.read(tabJson.csv, { type: 'string' });
            const firstWs = csvWb.Sheets[csvWb.SheetNames[0]];
            sheetMatrices[key] = firstWs
              ? (XLSX.utils.sheet_to_json(firstWs, { header: 1, defval: '' }) as unknown[][])
              : [];
          } else {
            sheetMatrices[key] = [];
          }
        })
      );
    }

    const credito = sheetMatrices.CREDITO
      ? parseCreditoMatrix(sheetMatrices.CREDITO, resolvedTitles.CREDITO || 'CREDITO')
      : null;
    const inventario = sheetMatrices.INVENTARIO
      ? parseInventarioCtoVtasMatrix(
          sheetMatrices.INVENTARIO,
          resolvedTitles.INVENTARIO || 'INVENTARIO CTO VENTAS'
        )
      : null;
    const proveedores = sheetMatrices.PROVEEDORES
      ? parseProveedoresMatrix(sheetMatrices.PROVEEDORES, resolvedTitles.PROVEEDORES || 'PROVEEDORES')
      : null;
    const ligado = sheetMatrices.LIGADO
      ? parseLigadoMatrix(sheetMatrices.LIGADO, resolvedTitles.LIGADO || 'LIGADO')
      : null;
    const mercaderias = sheetMatrices.MERCADERIAS
      ? parseMercaderiasMatrix(sheetMatrices.MERCADERIAS, resolvedTitles.MERCADERIAS || 'MERCADERIAS')
      : null;

    return {
      credito,
      inventario,
      proveedores,
      ligado,
      mercaderias,
      syncedAt: new Date().toISOString(),
      warnings,
    };
  })();

  inFlightSync = run;
  try {
    return await run;
  } finally {
    if (inFlightSync === run) {
      inFlightSync = null;
      inFlightToken = undefined;
    }
  }
}
