import * as XLSX from 'xlsx';
import { 
  ColumnMapping, 
  IntercoRecord, 
  PivotRowData, 
  ContralorRowData,
  YearSummaryData,
  PeriodSummaryData,
  QuarterSummaryData
} from '../types';

export const MESES_CORTOS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
export const MESES_LARGOS = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'
];

export function getQuarter(periodo: number): 'Q1' | 'Q2' | 'Q3' | 'Q4' {
  if (periodo >= 1 && periodo <= 3) return 'Q1';
  if (periodo >= 4 && periodo <= 6) return 'Q2';
  if (periodo >= 7 && periodo <= 9) return 'Q3';
  return 'Q4';
}

export function getQuarterLabel(q: 'Q1' | 'Q2' | 'Q3' | 'Q4'): string {
  switch (q) {
    case 'Q1': return 'Q1 (Ene - Mar)';
    case 'Q2': return 'Q2 (Abr - Jun)';
    case 'Q3': return 'Q3 (Jul - Sep)';
    case 'Q4': return 'Q4 (Oct - Dic)';
  }
}

export function parseQuarterValue(val: any): 'Q1' | 'Q2' | 'Q3' | 'Q4' | undefined {
  if (val === undefined || val === null || val === '') return undefined;
  
  if (typeof val === 'number') {
    if (val === 1) return 'Q1';
    if (val === 2) return 'Q2';
    if (val === 3) return 'Q3';
    if (val === 4) return 'Q4';
    if (val >= 1 && val <= 3) return 'Q1';
    if (val >= 4 && val <= 6) return 'Q2';
    if (val >= 7 && val <= 9) return 'Q3';
    if (val >= 10 && val <= 12) return 'Q4';
    return undefined;
  }

  const str = String(val).trim().toLowerCase();
  const cleanStr = str.normalize('NFD').replace(/[\u0300-\u036f]/g, '');

  // Exact or word patterns for Q1 - Q4
  if (cleanStr === 'q1' || cleanStr === 't1' || cleanStr === '1q' || cleanStr === '1t' || /\bq-?1\b/i.test(cleanStr) || /\bt-?1\b/i.test(cleanStr)) return 'Q1';
  if (cleanStr === 'q2' || cleanStr === 't2' || cleanStr === '2q' || cleanStr === '2t' || /\bq-?2\b/i.test(cleanStr) || /\bt-?2\b/i.test(cleanStr)) return 'Q2';
  if (cleanStr === 'q3' || cleanStr === 't3' || cleanStr === '3q' || cleanStr === '3t' || /\bq-?3\b/i.test(cleanStr) || /\bt-?3\b/i.test(cleanStr)) return 'Q3';
  if (cleanStr === 'q4' || cleanStr === 't4' || cleanStr === '4q' || cleanStr === '4t' || /\bq-?4\b/i.test(cleanStr) || /\bt-?4\b/i.test(cleanStr)) return 'Q4';

  // Words containing trimestre / quarter / cuatrimestre
  if (cleanStr.includes('trimestre') || cleanStr.includes('trim') || cleanStr.includes('quarter') || cleanStr.includes('qtr')) {
    if (cleanStr.includes('1') || cleanStr.includes('primer') || cleanStr.includes('1er') || cleanStr.includes('1°') || cleanStr.includes(' i ') || cleanStr.endsWith(' i')) return 'Q1';
    if (cleanStr.includes('2') || cleanStr.includes('segund') || cleanStr.includes('2do') || cleanStr.includes('2°') || cleanStr.includes(' ii ') || cleanStr.endsWith(' ii')) return 'Q2';
    if (cleanStr.includes('3') || cleanStr.includes('tercer') || cleanStr.includes('3er') || cleanStr.includes('3°') || cleanStr.includes(' iii ') || cleanStr.endsWith(' iii')) return 'Q3';
    if (cleanStr.includes('4') || cleanStr.includes('cuart') || cleanStr.includes('4to') || cleanStr.includes('4°') || cleanStr.includes(' iv ') || cleanStr.endsWith(' iv')) return 'Q4';
  }

  // Exact single digit strings
  if (cleanStr === '1') return 'Q1';
  if (cleanStr === '2') return 'Q2';
  if (cleanStr === '3') return 'Q3';
  if (cleanStr === '4') return 'Q4';

  return undefined;
}

const MONTH_NAME_MAP: Record<string, number> = {
  ene: 1, enero: 1, jan: 1, january: 1,
  feb: 2, febrero: 2, february: 2,
  mar: 3, marzo: 3, march: 3,
  abr: 4, abril: 4, apr: 4, april: 4,
  may: 5, mayo: 5,
  jun: 6, junio: 6, june: 6,
  jul: 7, julio: 7, july: 7,
  ago: 8, agosto: 8, aug: 8, august: 8,
  sep: 9, sept: 9, septiembre: 9, set: 9, setiembre: 9, september: 9,
  oct: 10, octubre: 10, october: 10,
  nov: 11, noviembre: 11, november: 11,
  dic: 12, diciembre: 12, dec: 12, december: 12,
};

export function parsePeriodValue(val: any): number | undefined {
  if (val === undefined || val === null || val === '') return undefined;
  
  if (typeof val === 'number') {
    if (val >= 1 && val <= 16) {
      return Math.min(Math.floor(val), 12);
    }
    // E.g. YYYYMM format like 202606 or 202601
    if (val >= 200001 && val <= 209912) {
      const p = val % 100;
      if (p >= 1 && p <= 12) return p;
    }
  }

  const str = String(val).trim().toLowerCase();
  const cleanStr = str.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  
  // If the string explicitly indicates a quarter (e.g. "Q2", "Trimestre 2", "2Q", "T2")
  // Do NOT parse digit 2 as month 2 (February); instead map it to the representative quarter month!
  if (/\bq-?[1-4]\b/i.test(cleanStr) || /\bt-?[1-4]\b/i.test(cleanStr) || /\b[1-4]q\b/i.test(cleanStr) || /\b[1-4]t\b/i.test(cleanStr) || cleanStr.includes('trimestre') || cleanStr.includes('quarter')) {
    const q = parseQuarterValue(val);
    if (q === 'Q1') return 3;
    if (q === 'Q2') return 6;
    if (q === 'Q3') return 9;
    if (q === 'Q4') return 12;
  }

  // Check direct month names (Spanish & English)
  for (const [mName, mNum] of Object.entries(MONTH_NAME_MAP)) {
    if (cleanStr === mName || cleanStr.startsWith(mName)) {
      return mNum;
    }
  }

  // Extract period numbers from strings like "Periodo 06", "Periodo 6", "P06", "Per 6", "06", "6", "006"
  const digitsMatch = str.match(/\b\d{1,6}\b/g);
  if (digitsMatch) {
    for (const d of digitsMatch) {
      const num = parseInt(d, 10);
      if (num >= 1 && num <= 16) {
        return Math.min(num, 12);
      }
      if (num >= 200001 && num <= 209912) {
        const p = num % 100;
        if (p >= 1 && p <= 12) return p;
      }
    }
  }

  const rawNum = parseInt(str.replace(/[^0-9]/g, ''), 10);
  if (!isNaN(rawNum) && rawNum >= 1 && rawNum <= 16) {
    return Math.min(rawNum, 12);
  }

  return undefined;
}

export interface ParseResult {
  sheetNames: string[];
  recordsBySheet: Record<string, any[]>;
  autoDetectedMapping: ColumnMapping;
  headers: string[];
}

export interface MatrixParseResult {
  headers: string[];
  records: any[];
}

export function parseCsvTextToMatrix(csvText: string): any[][] {
  const wb = XLSX.read(csvText, { type: 'string', cellDates: true });
  const firstSheetName = wb.SheetNames[0];
  if (!firstSheetName) return [];
  const sheet = wb.Sheets[firstSheetName];
  if (!sheet || !sheet['!ref']) return [];
  return XLSX.utils.sheet_to_json<any[]>(sheet, { header: 1, defval: '' });
}

export function parseRawMatrixToRecords(rawMatrix: any[][]): MatrixParseResult {
  if (!Array.isArray(rawMatrix) || rawMatrix.length === 0) {
    return { headers: [], records: [] };
  }

  const KEYWORDS = [
    'area', 'responsable', 'contralor', 'conralor', 'asoc', 'asociado',
    'soc', 'sociedad', 'saldo', 'importe', 'partida', 'partidas',
    'promedio', 'kpi', 'tipo', 'periodo', 'trimestre', 'antiguedad', 'calificacion'
  ];

  let bestHeaderRowIndex = 0;
  let maxKeywordScore = -1;
  const rowsToScan = Math.min(25, rawMatrix.length);

  for (let r = 0; r < rowsToScan; r++) {
    const row = rawMatrix[r];
    if (!Array.isArray(row) || row.length === 0) continue;

    let keywordScore = 0;
    let nonEmptyCells = 0;

    row.forEach((cell) => {
      if (cell !== undefined && cell !== null && String(cell).trim() !== '') {
        nonEmptyCells++;
        const cellStr = String(cell)
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '');
        if (KEYWORDS.some((kw) => cellStr.includes(kw))) {
          keywordScore++;
        }
      }
    });

    if (keywordScore > maxKeywordScore && (keywordScore >= 2 || nonEmptyCells >= 4)) {
      maxKeywordScore = keywordScore;
      bestHeaderRowIndex = r;
    }
  }

  const headerRow = (rawMatrix[bestHeaderRowIndex] || []) as any[];
  const sheetHeaders: string[] = [];

  const usedHeaders = new Set<string>();
  headerRow.forEach((col, colIdx) => {
    let baseTitle = String(col ?? '').trim().replace(/\r?\n/g, ' ');
    if (!baseTitle) {
      baseTitle = `Columna_${colIdx + 1}`;
    }
    let uniqueTitle = baseTitle;
    let dupIndex = 2;
    while (usedHeaders.has(uniqueTitle)) {
      uniqueTitle = `${baseTitle} (${dupIndex++})`;
    }
    usedHeaders.add(uniqueTitle);
    sheetHeaders.push(uniqueTitle);
  });

  const jsonRecords: any[] = [];
  for (let r = bestHeaderRowIndex + 1; r < rawMatrix.length; r++) {
    const rowData = rawMatrix[r] as any[];
    if (!rowData || rowData.every((cell) => cell === '' || cell === null || cell === undefined)) {
      continue;
    }

    const rowObj: Record<string, any> = {};
    sheetHeaders.forEach((colName, cIdx) => {
      const val = rowData[cIdx];
      rowObj[colName] = val !== undefined ? val : '';
    });
    jsonRecords.push(rowObj);
  }

  return { headers: sheetHeaders, records: jsonRecords };
}

export function parseExcelWorkbook(dataBuffer: ArrayBuffer): ParseResult {
  const workbook = XLSX.read(dataBuffer, { type: 'array', cellDates: true });
  const sheetNames = workbook.SheetNames;
  const recordsBySheet: Record<string, any[]> = {};

  let headers: string[] = [];
  let maxSheetRecords = -1;

  sheetNames.forEach((name) => {
    const sheet = workbook.Sheets[name];
    if (!sheet || !sheet['!ref']) {
      recordsBySheet[name] = [];
      return;
    }

    const rawMatrix = XLSX.utils.sheet_to_json<any[]>(sheet, { header: 1, defval: '' });
    const { headers: sheetHeaders, records: jsonRecords } = parseRawMatrixToRecords(rawMatrix);

    recordsBySheet[name] = jsonRecords;

    if (jsonRecords.length > maxSheetRecords) {
      maxSheetRecords = jsonRecords.length;
      headers = sheetHeaders;
    }
  });

  const autoDetectedMapping = detectColumns(headers);

  return {
    sheetNames,
    recordsBySheet,
    autoDetectedMapping,
    headers,
  };
}

export const SAVED_COLUMNS_STORAGE_KEY = 'interco_saved_column_mapping_v2';

export const LIVERPOOL_STANDARD_MAPPING: ColumnMapping = {
  sociedadCol: 'Sociedad',
  socNombreCol: 'SOC NOMBRE',
  contralorCol: 'Contralor',
  importeMLCol: 'Importe en moneda local',
  kpiNumCol: 'KPI NUM',
  periodoCol: 'Ejercicio / mes',
  trimestreCol: 'PERIODO',
  ejercicioCol: 'AÑO',
  tipoCol: 'Clase',
};

export function getSavedColumnMapping(): ColumnMapping {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const saved = localStorage.getItem(SAVED_COLUMNS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        return { ...LIVERPOOL_STANDARD_MAPPING, ...parsed };
      }
    } catch (e) {
      console.warn('Could not read saved columns from localStorage', e);
    }
  }
  return { ...LIVERPOOL_STANDARD_MAPPING };
}

export function saveColumnMapping(mapping: ColumnMapping): void {
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      localStorage.setItem(SAVED_COLUMNS_STORAGE_KEY, JSON.stringify(mapping));
    } catch (e) {
      console.warn('Could not save columns to localStorage', e);
    }
  }
}

export function detectColumns(headers: string[]): ColumnMapping {
  const norm = (str: string) =>
    str
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]/g, '');

  const savedPreferred = getSavedColumnMapping();

  // Helper to find exact or candidate matches
  const findMatchWithPriority = (
    preferredName: string,
    candidates: string[]
  ): string => {
    // 1. Check exact match with user's saved/preferred name (case-insensitive)
    if (preferredName) {
      const targetNorm = norm(preferredName);
      for (const h of headers) {
        if (norm(h) === targetNorm) {
          return h;
        }
      }
      // Exact string without normalization
      const exactH = headers.find(h => h.trim().toLowerCase() === preferredName.trim().toLowerCase());
      if (exactH) return exactH;
    }

    // 2. Strict normalized candidates
    for (const cand of candidates) {
      const candNorm = norm(cand);
      for (const h of headers) {
        if (norm(h) === candNorm) {
          return h;
        }
      }
    }

    // 3. Substring containment
    for (const cand of candidates) {
      const candNorm = norm(cand);
      for (const h of headers) {
        const hNorm = norm(h);
        if (hNorm.includes(candNorm) || candNorm.includes(hNorm)) {
          return h;
        }
      }
    }

    return '';
  };

  // 1. Sociedad (Liverpool default: "Sociedad")
  const sociedadCol =
    findMatchWithPriority(savedPreferred.sociedadCol || 'Sociedad', [
      'sociedad',
      'sociedadfi',
      'empresa',
      'company',
      'compania',
      'bukrs'
    ]) ||
    headers.find(h => norm(h) === 'sociedad') ||
    headers[0] ||
    'Sociedad';

  // 1b. SOC NOMBRE (Liverpool default: "SOC NOMBRE")
  const socNombreCol =
    findMatchWithPriority(savedPreferred.socNombreCol || 'SOC NOMBRE', [
      'socnombre',
      'soc_nombre',
      'soc. nombre',
      'soc nombre',
      'sociedadnombre',
      'nombresociedad',
      'nombredeempresa',
      'sociedaddescripcion',
      'denominacion'
    ]) ||
    headers.find(h => {
      const n = norm(h);
      return n === 'socnombre' || n === 'soc_nombre' || n.includes('socnombre') || n === 'nombresociedad' || n === 'sociedadnombre';
    }) ||
    'SOC NOMBRE';

  // 2. Contralor (Liverpool default: "Contralor")
  const contralorCol =
    findMatchWithPriority(savedPreferred.contralorCol || 'Contralor', [
      'contralor',
      'responsable',
      'controller',
      'auditor',
      'gestor',
      'titular'
    ]) ||
    headers.find(h => norm(h).includes('contralor')) ||
    (headers.length > 1 ? headers[1] : 'Contralor');

  // 3. Importe en moneda local (Liverpool default: "Importe en moneda local")
  const importeMLCol =
    findMatchWithPriority(savedPreferred.importeMLCol || 'Importe en moneda local', [
      'importeenmonedalocal',
      'importeml',
      'importelocal',
      'importe',
      'montoml',
      'monto',
      'saldolocal',
      'saldo',
      'wrbtr',
      'dmbtr',
      'amount'
    ]) ||
    headers.find(h => norm(h).includes('importe') || norm(h).includes('monto')) ||
    'Importe en moneda local';

  // 4. KPI NUM (Liverpool default: "KPI NUM")
  const kpiNumCol =
    findMatchWithPriority(savedPreferred.kpiNumCol || 'KPI NUM', [
      'kpinum',
      'kpi',
      'indicadorkpi',
      'partidakpi',
      'kpi_num',
      'numkpi',
      'kpinumero'
    ]) ||
    headers.find(h => norm(h).includes('kpi')) ||
    'KPI NUM';

  // 5. Periodo / Mes (Liverpool default: "Ejercicio / mes")
  const periodoCol =
    findMatchWithPriority(savedPreferred.periodoCol || 'Ejercicio / mes', [
      'ejerciciomes',
      'ejercicio / mes',
      'ejercicio/mes',
      'periodomes',
      'mes',
      'month',
      'monat',
      'periodocontable',
      'periododebalance',
      'poper',
      'per'
    ]) ||
    headers.find(h => {
      const nh = norm(h);
      return nh.includes('ejerciciomes') || (nh.includes('mes') && !nh.includes('trimestre'));
    }) ||
    '';

  // 6. Trimestre (Liverpool default: "PERIODO")
  const trimestreCol =
    findMatchWithPriority(savedPreferred.trimestreCol || 'PERIODO', [
      'periodo',
      'trimestre',
      'quarter',
      'qtr',
      'trim',
      'trimestrecontable',
      'trimestrefiscal',
      'cuatrimestre',
      'q'
    ]) ||
    headers.find(h => {
      const nh = norm(h);
      return nh === 'periodo' || nh.includes('trimestre') || nh.includes('quarter') || nh === 'q';
    }) ||
    '';

  // 7. Ejercicio / Año (Liverpool default: "AÑO")
  const ejercicioCol =
    findMatchWithPriority(savedPreferred.ejercicioCol || 'AÑO', [
      'ano',
      'anio',
      'ejercicio',
      'ejerciciocontable',
      'year',
      'fiscalyear',
      'gjahr'
    ]) ||
    headers.find(h => {
      const nh = norm(h);
      return (nh === 'ano' || nh === 'anio' || nh === 'year') && !nh.includes('mes');
    }) ||
    '';

  // 8. Acreedor / Deudor (Liverpool default: "Clase")
  const tipoCol =
    findMatchWithPriority(savedPreferred.tipoCol || 'Clase', [
      'clase',
      'clasededocumento',
      'clasedoc',
      'acreedorodeudor',
      'acreedordeudor',
      'acreedor',
      'deudor',
      'tipo',
      'naturaleza',
      'posicion',
      'dh',
      'shkzg',
      'signo',
      'indicador'
    ]) ||
    headers.find(h => norm(h) === 'clase') ||
    '';

  const antiguedadCol =
    findMatchWithPriority(savedPreferred.antiguedadCol || 'Antigüedad', [
      'antiguedad',
      'aging',
      'dias',
      'diasantiguedad',
      'rangoantiguedad',
      'diasvencido',
      'tramoantiguedad',
      'diasvencimiento',
      'tramo',
      'vencimiento'
    ]) ||
    headers.find(h => {
      const nh = norm(h);
      return nh.includes('antiguedad') || nh.includes('aging') || nh.includes('tramo');
    }) ||
    '';

  const fechaCol = findMatchWithPriority(savedPreferred.fechaCol || 'Fecha', [
    'fecha',
    'fechadocumento',
    'fechacontable',
    'budat',
    'bldat',
    'date'
  ]);

  const cuentaCol = findMatchWithPriority(savedPreferred.cuentaCol || 'Cuenta', [
    'cuenta',
    'cta',
    'cuentamayor',
    'glaccount',
    'saknr',
    'hkont'
  ]);

  const sociedadAsociadaCol = findMatchWithPriority(savedPreferred.sociedadAsociadaCol || 'Sociedad Asociada', [
    'sociedadasociada',
    'socasoc',
    'interco',
    'partidaasoc',
    'rassc',
    'vbund'
  ]);

  const documentoCol = findMatchWithPriority(savedPreferred.documentoCol || 'Documento', [
    'documento',
    'doc',
    'nrodocumento',
    'referencia',
    'factura',
    'belnr',
    'xblnr'
  ]);

  return {
    sociedadCol,
    socNombreCol,
    contralorCol,
    tipoCol,
    importeMLCol,
    kpiNumCol,
    ejercicioCol,
    periodoCol,
    trimestreCol,
    antiguedadCol,
    fechaCol,
    cuentaCol,
    sociedadAsociadaCol,
    documentoCol,
  };
}

export const ANTIGUEDAD_RANGOS = [
  '31 a 60 días',
  'Mayor a 60 días',
  'Menor a 30 días'
] as const;

export type AntiguedadRango = typeof ANTIGUEDAD_RANGOS[number];

export function normalizeAntiguedad(val: any, ejercicio = 2026, periodo = 6): { antiguedad: AntiguedadRango; diasAntiguedad: number } {
  if (val !== undefined && val !== null && val !== '') {
    const s = String(val).toLowerCase().trim();
    // 31 a 60 días
    if ((s.includes('31') || s.includes('30')) && s.includes('60')) {
      return { antiguedad: '31 a 60 días', diasAntiguedad: 45 };
    }
    // Mayor a 60 días (>60, 61-90, 91-180, +180, mayor, etc.)
    if (
      s.includes('mayor') || 
      s.includes('mas') || 
      s.includes('más') || 
      s.includes('>') || 
      s.includes('+') || 
      s.includes('90') || 
      s.includes('180') || 
      s.includes('365') ||
      (s.includes('61') && s.includes('90'))
    ) {
      return { antiguedad: 'Mayor a 60 días', diasAntiguedad: 90 };
    }
    // Menor a 30 días
    if (s.includes('30') && (s.includes('menor') || s.includes('<') || s.includes('0') || s.includes('corriente') || s.includes('sin vencer'))) {
      return { antiguedad: 'Menor a 30 días', diasAntiguedad: 15 };
    }
    
    // Numeric parsing
    const num = parseInt(s.replace(/[^0-9]/g, ''), 10);
    if (!isNaN(num)) {
      if (num <= 30) return { antiguedad: 'Menor a 30 días', diasAntiguedad: num };
      if (num <= 60) return { antiguedad: '31 a 60 días', diasAntiguedad: num };
      return { antiguedad: 'Mayor a 60 días', diasAntiguedad: num };
    }
  }

  // Derive from ejercicio and periodo (reference balance date 2026-06-30)
  if (ejercicio === 2026) {
    if (periodo === 6) return { antiguedad: 'Menor a 30 días', diasAntiguedad: 15 };
    if (periodo === 5) return { antiguedad: '31 a 60 días', diasAntiguedad: 45 };
    return { antiguedad: 'Mayor a 60 días', diasAntiguedad: 75 };
  }
  return { antiguedad: 'Mayor a 60 días', diasAntiguedad: 180 };
}

/**
 * Robust parser for Excel numeric amounts.
 * Accurately parses:
 * - Direct JS numbers (positive & negative)
 * - Trailing minus signs from SAP (e.g. "1,234.56-", "1.234,56-")
 * - Accounting parentheses (e.g. "(1,234.56)", "(500.00)")
 * - Leading minus signs (e.g. "-1,234.56", "- 1234.56")
 * - European/SAP format with dots as thousands and commas as decimal (e.g. "1.234.567,89")
 * - Standard US format with commas as thousands and dots as decimal (e.g. "1,234,567.89")
 * - Currency symbols ($) and non-breaking spaces
 */
export function parseExcelNumber(val: any): { amount: number; isNegative: boolean; signedValue: number } {
  if (val === undefined || val === null || val === '') {
    return { amount: 0, isNegative: false, signedValue: 0 };
  }

  // If already a JS number
  if (typeof val === 'number') {
    if (isNaN(val)) return { amount: 0, isNegative: false, signedValue: 0 };
    const isNegative = val < 0;
    const amount = Math.abs(val);
    return { amount, isNegative, signedValue: val };
  }

  // Handle SheetJS raw cell objects if passed
  if (typeof val === 'object') {
    if (typeof val.v === 'number') {
      return parseExcelNumber(val.v);
    }
    if (val.v !== undefined) {
      return parseExcelNumber(String(val.v));
    }
    if (val.w !== undefined) {
      return parseExcelNumber(String(val.w));
    }
  }

  const str = String(val).trim();
  if (!str) return { amount: 0, isNegative: false, signedValue: 0 };

  // Detect negative indicators:
  // 1. Trailing minus: "123.45-", "1,234.56-"
  // 2. Leading minus: "-123.45", "$-123.45"
  // 3. Accounting parentheses: "(123.45)", "( 1,234.56 )"
  // 4. CR / H indicator: "123.45 CR", "123.45CR", "123.45 H"
  let isNegative = false;
  if (
    str.endsWith('-') || 
    str.startsWith('-') || 
    (str.startsWith('(') && str.endsWith(')')) ||
    /\s*-\s*$/.test(str) ||
    /^\s*-\s*/.test(str) ||
    /\bCR\b/i.test(str) ||
    /\bH\b/i.test(str)
  ) {
    isNegative = true;
  }

  // Clean out currency symbols, spaces, non-breaking spaces, parentheses, letters, plus, minus
  let clean = str
    .replace(/\u00A0/g, ' ')
    .replace(/[\$\s\(\)€£¥A-Za-z\+\-]/g, '')
    .trim();

  if (!clean) {
    return { amount: 0, isNegative: false, signedValue: 0 };
  }

  // Check decimal and thousands separators
  const hasComma = clean.includes(',');
  const hasDot = clean.includes('.');

  if (hasComma && hasDot) {
    const lastComma = clean.lastIndexOf(',');
    const lastDot = clean.lastIndexOf('.');
    if (lastDot > lastComma) {
      // US/Standard: 1,234,567.89 -> commas are thousands, dot is decimal
      clean = clean.replace(/,/g, '');
    } else {
      // European/SAP Spanish: 1.234.567,89 -> dots are thousands, comma is decimal
      clean = clean.replace(/\./g, '').replace(',', '.');
    }
  } else if (hasComma && !hasDot) {
    const commas = (clean.match(/,/g) || []).length;
    if (commas > 1) {
      // Multiple commas: 1,234,567 -> thousands separators
      clean = clean.replace(/,/g, '');
    } else {
      const parts = clean.split(',');
      if (parts[1] && parts[1].length === 3 && parts[0].length <= 3) {
        // e.g. "1,234" -> thousand separator
        clean = clean.replace(/,/g, '');
      } else {
        // e.g. "1234,56" or "500,00" -> decimal separator
        clean = clean.replace(',', '.');
      }
    }
  } else if (hasDot && !hasComma) {
    const dots = (clean.match(/\./g) || []).length;
    if (dots > 1) {
      // Multiple dots: 1.234.567 -> thousands separators
      clean = clean.replace(/\./g, '');
    }
  }

  const parsed = parseFloat(clean);
  if (isNaN(parsed)) {
    return { amount: 0, isNegative: false, signedValue: 0 };
  }

  const amount = Math.abs(parsed);
  const signedValue = isNegative ? -amount : amount;

  return { amount, isNegative, signedValue };
}

export function transformRawDataToRecords(
  rawData: any[],
  mapping: ColumnMapping
): IntercoRecord[] {
  // Helper to read row with fallback key matching
  const getVal = (row: any, targetCol?: string): any => {
    if (!targetCol) return undefined;
    if (row[targetCol] !== undefined) return row[targetCol];
    
    // Fallback: trimmed or case-insensitive search
    const cleanTarget = targetCol.trim().toLowerCase();
    for (const key of Object.keys(row)) {
      if (key.trim().toLowerCase() === cleanTarget) {
        return row[key];
      }
    }
    return undefined;
  };

  return rawData.map((row, index) => {
    const rawSociedad = String(getVal(row, mapping.sociedadCol) ?? '').trim() || 'Sin Sociedad';
    const rawSocNombre = String(
      (mapping.socNombreCol ? getVal(row, mapping.socNombreCol) : undefined) ??
      getVal(row, 'SOC NOMBRE') ??
      getVal(row, 'SOC_NOMBRE') ??
      getVal(row, 'Soc Nombre') ??
      getVal(row, 'SOC. NOMBRE') ??
      getVal(row, 'SOC NOMBRE ') ??
      getVal(row, 'NOMBRE SOCIEDAD') ??
      getVal(row, 'Nombre Sociedad') ??
      ''
    ).trim();

    // Prefer column SOC NOMBRE for society name, filters, and tables; fallback to rawSociedad
    const finalSociedad = rawSocNombre || rawSociedad;
    const rawContralor = String(getVal(row, mapping.contralorCol) ?? '').trim() || 'Sin Contralor Asignado';
    
    // Determine Acreedor / Deudor
    let tipo: 'Acreedor' | 'Deudor' = 'Deudor';
    let determinedByCol = false;
    const tipoValRaw = getVal(row, mapping.tipoCol);
    if (tipoValRaw !== undefined && tipoValRaw !== null && tipoValRaw !== '') {
      const val = String(tipoValRaw).trim().toLowerCase();
      if (
        val.includes('acreedor') || 
        val.includes('proveedor') || 
        val.includes('pasivo') || 
        val === 'h' || 
        val === 'c' || 
        val.includes('haber') || 
        val.startsWith('cred') || 
        val === 'a' || 
        val === 'k' ||
        val.startsWith('kr') ||
        val.startsWith('kg') ||
        val.startsWith('kz') ||
        val.startsWith('re') ||
        val.startsWith('ka') ||
        val.startsWith('kn') ||
        val.startsWith('zp') ||
        val.startsWith('zk')
      ) {
        tipo = 'Acreedor';
        determinedByCol = true;
      } else if (
        val.includes('deudor') || 
        val.includes('cliente') || 
        val.includes('activo') || 
        val === 'd' || 
        val === 's' ||
        val.includes('debe') || 
        val.startsWith('deb') || 
        val.startsWith('dr') || 
        val.startsWith('dg') || 
        val.startsWith('dz') || 
        val.startsWith('da') ||
        val.startsWith('rv') ||
        val.startsWith('fv')
      ) {
        tipo = 'Deudor';
        determinedByCol = true;
      }
    }

    // Amount parse with high-precision parser
    const { amount: importeML, isNegative: isNegativeAmount, signedValue: rawSignedVal } = parseExcelNumber(getVal(row, mapping.importeMLCol));

    // If tipo was not explicitly determined by the column, infer by sign
    if (!determinedByCol && isNegativeAmount) {
      tipo = 'Acreedor';
    }

    // User requirement: Keep exact signs from Excel without altering based on Acreedor or Deudor
    const importeSigned = rawSignedVal;

    // KPI NUM parse
    const rawKpi = getVal(row, mapping.kpiNumCol);
    let kpiNum = 0;
    if (typeof rawKpi === 'number') {
      kpiNum = rawKpi;
    } else if (typeof rawKpi === 'string') {
      kpiNum = parseFloat(rawKpi.replace(/[^0-9.-]/g, '')) || 0;
    }

    // Fecha parsing
    let rawFecha = mapping.fechaCol ? getVal(row, mapping.fechaCol) : (row.Fecha || row.FECHA || row.fecha || undefined);
    let fechaStr: string | undefined = undefined;
    if (rawFecha instanceof Date) {
      fechaStr = rawFecha.toISOString().split('T')[0];
    } else if (typeof rawFecha === 'string') {
      fechaStr = rawFecha.trim();
    }

    // Year (Ejercicio) parse
    let ejercicio: number = 2026;
    const rawYear = mapping.ejercicioCol 
      ? getVal(row, mapping.ejercicioCol) 
      : (row.Ejercicio || row.EJERCICIO || row.Año || row.ANO || row.Ano || row.ejercicio || row.Year || row.year);
    if (rawYear !== undefined && rawYear !== null && rawYear !== '') {
      const parsedY = parseInt(String(rawYear).replace(/[^0-9]/g, ''), 10);
      if (!isNaN(parsedY) && parsedY >= 2000 && parsedY <= 2099) {
        ejercicio = parsedY;
      }
    } else if (fechaStr && fechaStr.includes('-')) {
      const yFromDate = parseInt(fechaStr.split('-')[0], 10);
      if (!isNaN(yFromDate) && yFromDate >= 2000 && yFromDate <= 2099) {
        ejercicio = yFromDate;
      }
    }

    // Quarter (Trimestre) parse - check explicit column or row properties
    const rawTrimestreVal = mapping.trimestreCol
      ? getVal(row, mapping.trimestreCol)
      : (row.Trimestre || row.TRIMESTRE || row.trimestre || row.Quarter || row.QUARTER || row.quarter || row.Q || row.q || row.Trim || row.trim);
    
    let explicitQuarter: 'Q1' | 'Q2' | 'Q3' | 'Q4' | undefined = parseQuarterValue(rawTrimestreVal);

    // Period (Periodo / Mes) parse directly from the Periodo column of Excel
    let periodo: number = 6;
    const rawPeriod = mapping.periodoCol 
      ? getVal(row, mapping.periodoCol) 
      : (row.Periodo || row.PERIODO || row.periodo || row.Period || row.Mes || row.MES || row.mes || row.POPER || row.poper);
    
    // If rawPeriod contains quarter info (e.g. "Q2", "Trimestre 2") and no explicitQuarter was found, capture it
    if (!explicitQuarter && rawPeriod !== undefined && rawPeriod !== null) {
      explicitQuarter = parseQuarterValue(rawPeriod);
    }

    const parsedP = parsePeriodValue(rawPeriod);
    if (parsedP !== undefined) {
      periodo = parsedP;
    } else if (explicitQuarter) {
      // Default to representative month of that quarter
      periodo = explicitQuarter === 'Q1' ? 3 : explicitQuarter === 'Q2' ? 6 : explicitQuarter === 'Q3' ? 9 : 12;
    } else if (fechaStr && fechaStr.includes('-')) {
      const pFromDate = parseInt(fechaStr.split('-')[1], 10);
      if (!isNaN(pFromDate) && pFromDate >= 1 && pFromDate <= 12) {
        periodo = pFromDate;
      }
    }

    // Determine final quarter for record
    const finalQuarter = explicitQuarter || getQuarter(periodo);

    if (!fechaStr) {
      fechaStr = `${ejercicio}-${String(periodo).padStart(2, '0')}-15`;
    }

    // Antigüedad (Aging) parse
    const rawAntiguedad = mapping.antiguedadCol 
      ? getVal(row, mapping.antiguedadCol) 
      : (row.Antiguedad || row.ANTIGUEDAD || row.antiguedad || row.Aging || row.AGING || row.aging || row.Dias || row.DIAS);
    const { antiguedad, diasAntiguedad } = normalizeAntiguedad(rawAntiguedad, ejercicio, periodo);

    return {
      id: row.id || row.ID || index + 1,
      sociedad: finalSociedad,
      socNombre: finalSociedad,
      contralor: rawContralor,
      tipo,
      importeML,
      importeSigned,
      kpiNum,
      ejercicio,
      periodo,
      trimestre: finalQuarter,
      antiguedad,
      diasAntiguedad,
      cuenta: mapping.cuentaCol ? String(getVal(row, mapping.cuentaCol) || '') : undefined,
      sociedadAsociada: mapping.sociedadAsociadaCol ? String(getVal(row, mapping.sociedadAsociadaCol) || '') : undefined,
      documento: mapping.documentoCol ? String(getVal(row, mapping.documentoCol) || '') : undefined,
      fecha: fechaStr,
      texto: row.Texto || row.TEXTO || row.Concepto || row.concepto || undefined,
      moneda: row.Moneda || row.moneda || 'MXN',
    };
  });
}

export function computePivotMatrix(records: IntercoRecord[]): PivotRowData[] {
  const map = new Map<string, PivotRowData>();

  for (const r of records) {
    const socName = r.socNombre || r.sociedad;
    const key = `${socName}___${r.contralor}`;
    let item = map.get(key);

    if (!item) {
      item = {
        key,
        sociedad: socName,
        contralor: r.contralor,
        partidasAcreedor: 0,
        importeAcreedor: 0,
        kpiNumAcreedor: 0,
        kpiPromAcreedor: 0,
        partidasDeudor: 0,
        importeDeudor: 0,
        kpiNumDeudor: 0,
        kpiPromDeudor: 0,
        partidasTotal: 0,
        importeNeto: 0,
        importeBrutoTotal: 0,
        kpiNumTotal: 0,
        kpiNumPromedio: 0,
        kpiPromTotal: 0,
      };
      map.set(key, item);
    }

    item.partidasTotal += 1;
    item.kpiNumTotal += r.kpiNum;

    const signedVal = r.importeSigned !== undefined ? r.importeSigned : r.importeML;
    item.importeNeto += signedVal;
    item.importeBrutoTotal += Math.abs(signedVal);

    if (signedVal < 0) {
      item.partidasAcreedor += 1;
      item.importeAcreedor += Math.abs(signedVal);
      item.kpiNumAcreedor += r.kpiNum;
    } else {
      item.partidasDeudor += 1;
      item.importeDeudor += signedVal;
      item.kpiNumDeudor += r.kpiNum;
    }
  }

  const results = Array.from(map.values()).map(row => {
    // row.importeNeto es la suma directa del importe en moneda local de Excel
    row.kpiPromAcreedor = row.partidasAcreedor > 0 ? Number((row.kpiNumAcreedor / row.partidasAcreedor).toFixed(2)) : 0;
    row.kpiPromDeudor = row.partidasDeudor > 0 ? Number((row.kpiNumDeudor / row.partidasDeudor).toFixed(2)) : 0;
    row.kpiNumPromedio = row.partidasTotal > 0 ? Number((row.kpiNumTotal / row.partidasTotal).toFixed(2)) : 0;
    row.kpiPromTotal = row.kpiNumPromedio;
    return row;
  });

  // Sort default by Sociedad name
  results.sort((a, b) => a.sociedad.localeCompare(b.sociedad));

  return results;
}

export function computeContralorSummary(records: IntercoRecord[]): ContralorRowData[] {
  const map = new Map<string, {
    contralor: string;
    sociedadesSet: Set<string>;
    partidasAcreedor: number;
    importeAcreedor: number;
    kpiNumAcreedor: number;
    partidasDeudor: number;
    importeDeudor: number;
    kpiNumDeudor: number;
    partidasTotal: number;
    importeBruto: number;
    importeTotal: number;
    kpiNumTotal: number;
  }>();

  for (const r of records) {
    const contralorKey = r.contralor || 'Sin Contralor Asignado';
    if (!map.has(contralorKey)) {
      map.set(contralorKey, {
        contralor: contralorKey,
        sociedadesSet: new Set<string>(),
        partidasAcreedor: 0,
        importeAcreedor: 0,
        kpiNumAcreedor: 0,
        partidasDeudor: 0,
        importeDeudor: 0,
        kpiNumDeudor: 0,
        partidasTotal: 0,
        importeBruto: 0,
        importeTotal: 0,
        kpiNumTotal: 0,
      });
    }

    const item = map.get(contralorKey)!;
    const socName = r.socNombre || r.sociedad;
    if (socName) {
      item.sociedadesSet.add(socName);
    }
    item.partidasTotal += 1;
    item.kpiNumTotal += r.kpiNum;

    const signedVal = r.importeSigned !== undefined ? r.importeSigned : r.importeML;
    item.importeTotal += signedVal;
    item.importeBruto += Math.abs(signedVal);

    if (signedVal < 0) {
      item.partidasAcreedor += 1;
      item.importeAcreedor += Math.abs(signedVal);
      item.kpiNumAcreedor += r.kpiNum;
    } else {
      item.partidasDeudor += 1;
      item.importeDeudor += signedVal;
      item.kpiNumDeudor += r.kpiNum;
    }
  }

  const results: ContralorRowData[] = Array.from(map.values()).map(item => {
    const kpiPromAcreedor = item.partidasAcreedor > 0 ? Number((item.kpiNumAcreedor / item.partidasAcreedor).toFixed(2)) : 0;
    const kpiPromDeudor = item.partidasDeudor > 0 ? Number((item.kpiNumDeudor / item.partidasDeudor).toFixed(2)) : 0;
    const kpiPromTotal = item.partidasTotal > 0 ? Number((item.kpiNumTotal / item.partidasTotal).toFixed(2)) : 0;
    
    // Saldo Neto contable: Deudor (Cobro) - Acreedor (Pago)
    // Coincide exactamente con la suma algebraica de la columna 'Importe en moneda local' en Excel
    const importeNeto = item.importeTotal;

    return {
      contralor: item.contralor,
      sociedadesCount: item.sociedadesSet.size,
      sociedadesList: Array.from(item.sociedadesSet).sort(),
      partidasAcreedor: item.partidasAcreedor,
      importeAcreedor: item.importeAcreedor,
      kpiNumAcreedor: item.kpiNumAcreedor,
      kpiPromAcreedor,
      partidasDeudor: item.partidasDeudor,
      importeDeudor: item.importeDeudor,
      kpiNumDeudor: item.kpiNumDeudor,
      kpiPromDeudor,
      partidasTotal: item.partidasTotal,
      importeTotal: importeNeto, // Saldo Neto: Coincide exactamente con la fórmula =SUMA() de Excel
      importeNeto,
      importeBruto: item.importeBruto, // Volumen total absoluto (|Deudor| + |Acreedor|)
      kpiNumTotal: item.kpiNumTotal,
      kpiPromTotal,
    };
  });

  // Sort by sociedadesCount descending by default to match the exact Excel pivot table layout (25, 9, 4, 4, 3, 2, 1, 1, 1)
  results.sort((a, b) => b.sociedadesCount - a.sociedadesCount);

  return results;
}

export function computeYearSummary(records: IntercoRecord[]): YearSummaryData[] {
  const map = new Map<number, {
    year: number;
    partidasTotal: number;
    importeTotal: number;
    partidasAcreedor: number;
    importeAcreedor: number;
    partidasDeudor: number;
    importeDeudor: number;
    kpiNumTotal: number;
    sociedadesSet: Set<string>;
  }>();

  for (const r of records) {
    const y = r.ejercicio || 2026;
    if (!map.has(y)) {
      map.set(y, {
        year: y,
        partidasTotal: 0,
        importeTotal: 0,
        partidasAcreedor: 0,
        importeAcreedor: 0,
        partidasDeudor: 0,
        importeDeudor: 0,
        kpiNumTotal: 0,
        sociedadesSet: new Set<string>()
      });
    }

    const item = map.get(y)!;
    item.partidasTotal += 1;
    const signedVal = r.importeSigned !== undefined ? r.importeSigned : r.importeML;
    item.importeTotal += signedVal;
    item.kpiNumTotal += r.kpiNum;
    const socName = r.socNombre || r.sociedad;
    if (socName) item.sociedadesSet.add(socName);

    if (signedVal < 0) {
      item.partidasAcreedor += 1;
      item.importeAcreedor += Math.abs(signedVal);
    } else {
      item.partidasDeudor += 1;
      item.importeDeudor += signedVal;
    }
  }

  const results: YearSummaryData[] = Array.from(map.values()).map(item => {
    const kpiPromTotal = item.partidasTotal > 0 ? Number((item.kpiNumTotal / item.partidasTotal).toFixed(1)) : 0;
    const promedioPorPartida = item.partidasTotal > 0 ? item.importeTotal / item.partidasTotal : 0;
    return {
      year: item.year,
      partidasTotal: item.partidasTotal,
      importeTotal: item.importeTotal,
      partidasAcreedor: item.partidasAcreedor,
      importeAcreedor: item.importeAcreedor,
      partidasDeudor: item.partidasDeudor,
      importeDeudor: item.importeDeudor,
      importeNeto: item.importeTotal,
      kpiNumTotal: item.kpiNumTotal,
      kpiPromTotal,
      promedioPorPartida,
      sociedadesCount: item.sociedadesSet.size
    };
  });

  results.sort((a, b) => a.year - b.year);
  return results;
}

export function computePeriodSummary(
  records: IntercoRecord[], 
  filterYear: number | 'all' = 'all'
): PeriodSummaryData[] {
  const map = new Map<number, {
    periodo: number;
    partidasTotal: number;
    importeTotal: number;
    partidasAcreedor: number;
    importeAcreedor: number;
    partidasDeudor: number;
    importeDeudor: number;
    kpiNumTotal: number;
    sociedadesSet: Set<string>;
  }>();

  // Initialize all 12 periods so complete 1-12 timeline is shown
  for (let p = 1; p <= 12; p++) {
    map.set(p, {
      periodo: p,
      partidasTotal: 0,
      importeTotal: 0,
      partidasAcreedor: 0,
      importeAcreedor: 0,
      partidasDeudor: 0,
      importeDeudor: 0,
      kpiNumTotal: 0,
      sociedadesSet: new Set<string>()
    });
  }

  for (const r of records) {
    if (filterYear !== 'all' && (r.ejercicio || 2026) !== filterYear) {
      continue;
    }

    const p = (r.periodo && r.periodo >= 1 && r.periodo <= 12) ? r.periodo : 1;
    const item = map.get(p)!;

    item.partidasTotal += 1;
    const signedVal = r.importeSigned !== undefined ? r.importeSigned : r.importeML;
    item.importeTotal += signedVal;
    item.kpiNumTotal += r.kpiNum;
    const socName = r.socNombre || r.sociedad;
    if (socName) item.sociedadesSet.add(socName);

    if (signedVal < 0) {
      item.partidasAcreedor += 1;
      item.importeAcreedor += Math.abs(signedVal);
    } else {
      item.partidasDeudor += 1;
      item.importeDeudor += signedVal;
    }
  }

  const results: PeriodSummaryData[] = Array.from(map.values()).map(item => {
    const kpiPromTotal = item.partidasTotal > 0 ? Number((item.kpiNumTotal / item.partidasTotal).toFixed(1)) : 0;
    const promedioPorPartida = item.partidasTotal > 0 ? item.importeTotal / item.partidasTotal : 0;
    const idx = item.periodo - 1;
    const quarter = getQuarter(item.periodo);
    return {
      periodo: item.periodo,
      periodoNombre: `Periodo ${String(item.periodo).padStart(2, '0')} (${MESES_CORTOS[idx]})`,
      quarter,
      partidasTotal: item.partidasTotal,
      importeTotal: item.importeTotal,
      partidasAcreedor: item.partidasAcreedor,
      importeAcreedor: item.importeAcreedor,
      partidasDeudor: item.partidasDeudor,
      importeDeudor: item.importeDeudor,
      importeNeto: item.importeTotal,
      kpiNumTotal: item.kpiNumTotal,
      kpiPromTotal,
      promedioPorPartida,
      sociedadesCount: item.sociedadesSet.size
    };
  });

  results.sort((a, b) => a.periodo - b.periodo);
  return results;
}

export function computeQuarterSummary(
  records: IntercoRecord[],
  filterYear: number | 'all' = 'all'
): QuarterSummaryData[] {
  const quarters: Array<{ quarter: 'Q1' | 'Q2' | 'Q3' | 'Q4'; label: string; periodos: number[]; nombres: string }> = [
    { quarter: 'Q1', label: 'Q1 (Ene - Mar)', periodos: [1, 2, 3], nombres: 'Ene, Feb, Mar' },
    { quarter: 'Q2', label: 'Q2 (Abr - Jun)', periodos: [4, 5, 6], nombres: 'Abr, May, Jun' },
    { quarter: 'Q3', label: 'Q3 (Jul - Sep)', periodos: [7, 8, 9], nombres: 'Jul, Ago, Sep' },
    { quarter: 'Q4', label: 'Q4 (Oct - Dic)', periodos: [10, 11, 12], nombres: 'Oct, Nov, Dic' },
  ];

  const map = new Map<string, {
    quarter: 'Q1' | 'Q2' | 'Q3' | 'Q4';
    quarterLabel: string;
    periodos: number[];
    periodosNombres: string;
    partidasTotal: number;
    importeTotal: number;
    partidasAcreedor: number;
    importeAcreedor: number;
    partidasDeudor: number;
    importeDeudor: number;
    kpiNumTotal: number;
    sociedadesSet: Set<string>;
  }>();

  quarters.forEach(q => {
    map.set(q.quarter, {
      quarter: q.quarter,
      quarterLabel: q.label,
      periodos: q.periodos,
      periodosNombres: q.nombres,
      partidasTotal: 0,
      importeTotal: 0,
      partidasAcreedor: 0,
      importeAcreedor: 0,
      partidasDeudor: 0,
      importeDeudor: 0,
      kpiNumTotal: 0,
      sociedadesSet: new Set<string>()
    });
  });

  for (const r of records) {
    if (filterYear !== 'all' && (r.ejercicio || 2026) !== filterYear) {
      continue;
    }

    const q = r.trimestre || (r.periodo && r.periodo >= 1 && r.periodo <= 12 ? getQuarter(r.periodo) : 'Q2');
    const item = map.get(q) || map.get('Q2')!;

    item.partidasTotal += 1;
    const signedVal = r.importeSigned !== undefined ? r.importeSigned : r.importeML;
    item.importeTotal += signedVal;
    item.kpiNumTotal += r.kpiNum;
    const socName = r.socNombre || r.sociedad;
    if (socName) item.sociedadesSet.add(socName);

    if (signedVal < 0) {
      item.partidasAcreedor += 1;
      item.importeAcreedor += Math.abs(signedVal);
    } else {
      item.partidasDeudor += 1;
      item.importeDeudor += signedVal;
    }
  }

  return quarters.map(q => {
    const item = map.get(q.quarter)!;
    const kpiPromTotal = item.partidasTotal > 0 ? Number((item.kpiNumTotal / item.partidasTotal).toFixed(1)) : 0;
    const promedioPorPartida = item.partidasTotal > 0 ? item.importeTotal / item.partidasTotal : 0;

    return {
      quarter: item.quarter,
      quarterLabel: item.quarterLabel,
      periodos: item.periodos,
      periodosNombres: item.periodosNombres,
      partidasTotal: item.partidasTotal,
      importeTotal: item.importeTotal,
      partidasAcreedor: item.partidasAcreedor,
      importeAcreedor: item.importeAcreedor,
      partidasDeudor: item.partidasDeudor,
      importeDeudor: item.importeDeudor,
      importeNeto: item.importeDeudor - item.importeAcreedor,
      kpiNumTotal: item.kpiNumTotal,
      kpiPromTotal,
      promedioPorPartida,
      sociedadesCount: item.sociedadesSet.size
    };
  });
}

export function exportQuarterSummaryToExcel(
  quarterData: QuarterSummaryData[],
  yearLabel = 'Todos',
  fileName = 'COMPARATIVO_TRIMESTRES_PARTIDAS_ABIERTAS.xlsx'
) {
  const exportRows = quarterData.map(q => ({
    'Trimestre': q.quarter,
    'Descripción': q.quarterLabel,
    'Meses / Periodos': q.periodosNombres,
    'Año Filtro': yearLabel,
    'Total Partidas': q.partidasTotal,
    'Importe Total (ML)': q.importeTotal,
    'Partidas Acreedor': q.partidasAcreedor,
    'Importe Acreedor': q.importeAcreedor,
    'Partidas Deudor': q.partidasDeudor,
    'Importe Deudor': q.importeDeudor,
    'Saldo Neto (D - A)': q.importeNeto,
    'Importe Promedio / Partida': q.promedioPorPartida,
    'KPI Promedio': q.kpiPromTotal,
    'Sociedades Involucradas': q.sociedadesCount
  }));

  const worksheet = XLSX.utils.json_to_sheet(exportRows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Comparativo Trimestral');
  XLSX.writeFile(workbook, fileName);
}

export function exportPivotToExcel(
  pivotData: PivotRowData[],
  fileName = 'INFORME_PARTIDAS_ABIERTAS_POR_SOCIEDAD.xlsx'
) {
  const exportRows = pivotData.map((row) => ({
    'Sociedad': row.sociedad,
    'Contralor': row.contralor,
    'Partidas Acreedor': row.partidasAcreedor,
    'Importe Acreedor (ML)': row.importeAcreedor,
    'KPI Prom Acreedor': row.kpiPromAcreedor,
    'Partidas Deudor': row.partidasDeudor,
    'Importe Deudor (ML)': row.importeDeudor,
    'KPI Prom Deudor': row.kpiPromDeudor,
    'KPI Global': row.kpiPromTotal,
  }));

  const worksheet = XLSX.utils.json_to_sheet(exportRows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Informe Partidas Abiertas');
  XLSX.writeFile(workbook, fileName);
}

export function exportContraloresToExcel(
  contralorData: ContralorRowData[],
  fileName = 'INFORME_PARTIDAS_POR_CONTRALOR.xlsx'
) {
  const exportRows = contralorData.map((row) => ({
    'Contralor': row.contralor,
    'Sociedades Asignadas': row.sociedadesCount,
    'Lista de Sociedades': row.sociedadesList.join(', '),
    'Total Partidas': row.partidasTotal,
    'Importe Total (ML)': row.importeTotal,
    'KPI Global': row.kpiPromTotal,
  }));

  const worksheet = XLSX.utils.json_to_sheet(exportRows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Consolidado por Contralor');
  XLSX.writeFile(workbook, fileName);
}

export function exportYearSummaryToExcel(
  yearData: YearSummaryData[],
  fileName = 'COMPARATIVO_ANUAL_PARTIDAS_ABIERTAS.xlsx'
) {
  const exportRows = yearData.map(y => ({
    'Año / Ejercicio': y.year,
    'Total Partidas': y.partidasTotal,
    'Importe Total (ML)': y.importeTotal,
    'Partidas Acreedor': y.partidasAcreedor,
    'Importe Acreedor': y.importeAcreedor,
    'Partidas Deudor': y.partidasDeudor,
    'Importe Deudor': y.importeDeudor,
    'Saldo Neto (Deudor - Acreedor)': y.importeNeto,
    'Importe Promedio / Partida': y.promedioPorPartida,
    'KPI Promedio': y.kpiPromTotal,
    'Sociedades con Partidas': y.sociedadesCount
  }));

  const worksheet = XLSX.utils.json_to_sheet(exportRows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Comparativo Anual');
  XLSX.writeFile(workbook, fileName);
}

export function exportPeriodSummaryToExcel(
  periodData: PeriodSummaryData[],
  yearLabel = 'Todos',
  fileName = 'COMPARATIVO_PERIODOS_PARTIDAS_ABIERTAS.xlsx'
) {
  const exportRows = periodData.map(p => ({
    'Periodo Contable': p.periodo,
    'Descripción Periodo': p.periodoNombre,
    'Año Filtro': yearLabel,
    'Total Partidas': p.partidasTotal,
    'Importe Total (ML)': p.importeTotal,
    'Partidas Acreedor': p.partidasAcreedor,
    'Importe Acreedor': p.importeAcreedor,
    'Partidas Deudor': p.partidasDeudor,
    'Importe Deudor': p.importeDeudor,
    'Saldo Neto': p.importeNeto,
    'Importe Promedio / Partida': p.promedioPorPartida,
    'KPI Promedio': p.kpiPromTotal
  }));

  const worksheet = XLSX.utils.json_to_sheet(exportRows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Comparativo Periodos');
  XLSX.writeFile(workbook, fileName);
}

export function exportRecordsToExcel(
  records: IntercoRecord[],
  fileName = 'INFORME_PARTIDAS_ABIERTAS_DETALLE.xlsx'
) {
  const exportRows = records.map(r => ({
    'ID': r.id,
    'SOC NOMBRE': r.socNombre || r.sociedad,
    'Sociedad': r.sociedad,
    'Contralor': r.contralor,
    'Ejercicio / Año': r.ejercicio || 2026,
    'Periodo': r.periodo || 6,
    'Tipo (Acreedor/Deudor)': r.tipo,
    'Importe en moneda local': r.importeSigned !== undefined ? r.importeSigned : r.importeML,
    'KPI NUM': r.kpiNum,
    'Cuenta Mayor': r.cuenta || '',
    'Sociedad Asociada': r.sociedadAsociada || '',
    'N° Documento': r.documento || '',
    'Fecha': r.fecha || '2026-06-30',
    'Concepto': r.texto || '',
    'Moneda': r.moneda || 'MXN'
  }));

  const worksheet = XLSX.utils.json_to_sheet(exportRows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Detalle Partidas');
  XLSX.writeFile(workbook, fileName);
}

export function formatCurrency(amount: number): string {
  if (isNaN(amount) || amount === null || amount === undefined) return '$0';
  const isNeg = amount < 0;
  // Cifras en miles de pesos (división entre 1,000 redondeada a 0 decimales)
  const absVal = Math.round(Math.abs(amount) / 1000);
  const formatted = new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(absVal);

  return isNeg ? `(${formatted})` : formatted;
}

export function formatMilesCurrency(
  amount: number | null | undefined, 
  decimals: number = 0
): { text: string; isNegative: boolean; colorClass: string; exactText: string } {
  if (amount === null || amount === undefined || isNaN(amount)) {
    return {
      text: '$0',
      isNegative: false,
      colorClass: 'text-slate-500',
      exactText: '$0.00 MXN'
    };
  }

  const isNegative = amount < 0;
  const miles = amount / 1000;
  const absMiles = Math.abs(miles);

  const numStr = new Intl.NumberFormat('es-MX', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(absMiles);

  const text = isNegative ? `($${numStr})` : `$${numStr}`;
  const exactText = new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);

  return {
    text,
    isNegative,
    colorClass: isNegative ? 'text-red-600 font-black' : 'text-slate-900 font-black',
    exactText
  };
}

export function formatCurrencyExact(amount: number): string {
  if (isNaN(amount) || amount === null || amount === undefined) return '$0';
  const isNeg = amount < 0;
  const absVal = Math.round(Math.abs(amount));
  const formatted = new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: 'MXN',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(absVal);

  return isNeg ? `(${formatted})` : formatted;
}

export function formatNumber(num: number): string {
  if (isNaN(num) || num === null || num === undefined) return '0';
  const isNeg = num < 0;
  const absVal = Math.abs(num);
  const formatted = new Intl.NumberFormat('es-MX', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(absVal);

  return isNeg ? `(${formatted})` : formatted;
}

/**
 * Redondea un KPI a 1 decimal siguiendo estrictamente la regla estándar:
 * - De 5 para arriba (>= .x5 en la centésima) redondea hacia arriba al siguiente décimo (ej. 2.75 -> 2.8, 2.85 -> 2.9)
 * - Menor a 5 (< .x5 en la centésima) redondea hacia abajo al décimo actual (ej. 2.74 -> 2.7)
 * Utiliza corrección por Number.EPSILON para neutralizar la imprecisión binaria de punto flotante de JavaScript.
 */
export function roundKpiToOneDecimal(num: number | null | undefined): number {
  if (num === null || num === undefined || isNaN(Number(num))) return 0;
  const val = Number(num);
  const sign = val < 0 ? -1 : 1;
  const abs = Math.abs(val);
  return sign * (Math.round((abs + Number.EPSILON) * 10) / 10);
}

export function formatKpi(num: number | null | undefined): string {
  if (num === null || num === undefined || isNaN(Number(num))) return '0.0';
  const rounded = roundKpiToOneDecimal(num);
  const isNeg = rounded < 0;
  const absVal = Math.abs(rounded);
  const formatted = absVal.toFixed(1);

  return isNeg ? `(${formatted})` : formatted;
}

export type KpiStatus = 'green' | 'amber' | 'red';

export function getKpiStatus(kpi: number): KpiStatus {
  if (kpi >= 3.0) return 'green';
  if (kpi >= 2.0) return 'amber';
  return 'red';
}

export function getKpiBadgeStyle(kpi: number): string {
  if (kpi <= 0) {
    return 'bg-slate-100 text-slate-500 border-slate-200';
  }
  if (kpi >= 3.0) {
    return 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0] font-extrabold shadow-2xs';
  }
  if (kpi >= 2.0) {
    return 'bg-[#FFFBEB] text-[#92400E] border-[#FDE68A] font-extrabold shadow-2xs';
  }
  return 'bg-[#FEF2F2] text-[#991B1B] border-[#FECDD3] font-extrabold shadow-2xs';
}

export function getKpiDotColor(kpi: number): string {
  if (kpi <= 0) return 'bg-slate-400';
  if (kpi >= 3.0) return 'bg-[#10B981]';
  if (kpi >= 2.0) return 'bg-[#F59E0B]';
  return 'bg-[#EF4444]';
}

export function exportContralorSimpleToExcel(
  rows: ContralorRowData[],
  fileName = 'INFORME_CONTRALOR_RESUMEN.xlsx',
  sheetName = 'Resumen Contralores'
) {
  const exportRows = rows.map(c => ({
    'Numero de Sociedades': c.sociedadesCount,
    'Contralor': c.contralor,
    'No partidas': c.partidasTotal,
    'Importe en moneda local (Saldo Neto)': c.importeTotal,
    'Importe Bruto Total': c.importeBruto ?? (c.importeDeudor + c.importeAcreedor),
    'Importe Deudor (Cobro)': c.importeDeudor,
    'Importe Acreedor (Pago)': c.importeAcreedor,
    'KPI': c.kpiPromTotal,
    'Sociedades Asignadas': (c.sociedadesList || []).join(', ')
  }));

  const worksheet = XLSX.utils.json_to_sheet(exportRows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName);
  XLSX.writeFile(workbook, fileName);
}

export interface AsociadosColumnMapping {
  areaResponsableCol?: string;
  contralorCol: string;
  responsableCol?: string;
  noAsocCol: string;
  promedioFinalCol?: string;
  socCol: string;
  noSociedadesCol?: string;
  nombreSociedadCol?: string;
  tipoCol?: string;
  periodoCol?: string;
  saldoCol?: string;
  partidasCol?: string;
  partidasMenor90Col?: string;
  saldoMenor90Col?: string;
  partidasMayor90Col?: string;
  saldoMayor90Col?: string;
  partidasMenor120Col?: string;
  saldoMenor120Col?: string;
  partidasMenor180Col?: string;
  saldoMenor180Col?: string;
  partidasMayor180Col?: string;
  saldoMayor180Col?: string;
  calificacionMenor30Col?: string;
}

export function detectAsociadosColumns(headers: string[]): AsociadosColumnMapping {
  const norm = (str: string) =>
    str
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]/g, '');

  const findMatch = (candidates: string[], pool: string[] = headers): string => {
    for (const cand of candidates) {
      const candNorm = norm(cand);
      const match = pool.find(h => norm(h) === candNorm);
      if (match) return match;
    }
    for (const cand of candidates) {
      const candNorm = norm(cand);
      const match = pool.find(h => {
        const hNorm = norm(h);
        return hNorm.length >= 3 && (hNorm.includes(candNorm) || candNorm.includes(hNorm));
      });
      if (match) return match;
    }
    return '';
  };

  // 1. Detection of Área Responsable (exact header match anywhere first, then Column K / index 10 if it contains 'area')
  let areaResponsableCol = headers.find(h => norm(h) === 'arearesponsable') || '';
  if (!areaResponsableCol && headers.length > 10) {
    const colK = headers[10];
    const nK = norm(colK);
    if (nK.includes('area')) {
      areaResponsableCol = colK;
    }
  }
  if (!areaResponsableCol) {
    areaResponsableCol = findMatch([
      'Área Responsable',
      'Area Responsable',
      'Area_Responsable',
      'Área',
      'Area',
      'Departamento',
      'Direccion',
      'Gerencia'
    ]) || headers.find(h => norm(h).includes('area')) || '';
  }

  // 2. Detection of Responsable (exact header match anywhere first, then Column J / index 9)
  let contralorCol = headers.find(h => norm(h) === 'responsable' && h !== areaResponsableCol) || '';
  if (!contralorCol && headers.length > 9) {
    const colJ = headers[9];
    const nJ = norm(colJ);
    if ((nJ === 'responsable' || nJ.includes('responsable')) && colJ !== areaResponsableCol) {
      contralorCol = colJ;
    }
  }
  if (!contralorCol) {
    contralorCol = findMatch([
      'Responsable',
      'RESPONSABLE',
      'Contralor Responsable',
      'Contralor',
      'CONTRALOR',
      'CONRALOR',
      'Nombre Responsable',
      'Nombre Contralor',
      'Lider',
      'Jefe',
      'Evaluador',
      'Director',
      'Gerente'
    ]) || headers.find(h => (norm(h).includes('contralor') || norm(h).includes('conralor')) && h !== areaResponsableCol) || '';
  }
  if (!contralorCol && headers.length > 9 && headers[9] !== areaResponsableCol) {
    contralorCol = headers[9];
  }
  if (!contralorCol) {
    contralorCol = headers.find(h => h !== areaResponsableCol) || headers[1] || 'Responsable';
  }

  const responsableCol = contralorCol;

  const noAsocCol =
    findMatch([
      'No. asoc.',
      'No. asoc',
      'No asoc',
      'No. Asoc.',
      'NO. ASOC.',
      'NO. ASOC',
      'NO ASOC',
      'No. Asociados',
      'No. Asociado',
      'Numero de Asociado',
      'Num Asoc',
      'ID Asociado',
      'Asociado',
      'Asociados',
      'Clave Empleado',
      'No Empleado'
    ]) || headers.find(h => {
      const n = norm(h);
      return n === 'noasoc' || n.includes('asoc') || n === 'asociados' || n === 'asociado';
    }) || headers.find(h => norm(h).includes('cuenta')) || headers[2] || 'No. asoc.';

  const calificacionMenor30Col = findMatch([
    'Calificación Menor a 30 días',
    'Calificacion Menor a 30 dias',
    'Calificación Menor 30 días',
    'Calificacion Menor 30 dias',
    'Calificación <30 días',
    'Calificacion <30 dias',
    'KPI Menor a 30 días',
    'KPI Menor 30 días'
  ]);

  const isAgingBucketCol = (h: string) => {
    const n = norm(h);
    return (
      h === calificacionMenor30Col ||
      /(30dias|60dias|90dias|120dias|180dias|130d|3160d|6190d|menor|mayor)/.test(n)
    );
  };
  const nonBucketHeaders = headers.filter(h => !isAgingBucketCol(h));

  const saldoCol = findMatch([
    'SALDO',
    'Saldo',
    'SALDO TOTAL',
    'Saldo Total',
    'IMPORTE',
    'Importe',
    'SALDO ML',
    'Saldo ML',
    'IMPORTE ML',
    'Importe ML',
    'MONTO',
    'Monto'
  ], nonBucketHeaders) || nonBucketHeaders.find(h => norm(h) === 'saldo' || norm(h) === 'importe');

  const partidasCol = findMatch([
    'Partidas',
    'PARTIDAS',
    'No. Partidas',
    'No. partidas',
    'No Partidas',
    'No Partida',
    'Partida',
    'Cantidad Partidas',
    'Total Partidas'
  ], nonBucketHeaders) || nonBucketHeaders.find(h => norm(h) === 'partidas' || norm(h) === 'partida');

  const isNoSociedadesCountCol = (h: string) => {
    const n = norm(h);
    return (
      n === 'nosociedades' ||
      n === 'nosociedad' ||
      n === 'nodessociedades' ||
      n === 'nodesociedades' ||
      n === 'numerosociedades' ||
      n === 'numerodesociedades' ||
      n === 'numsociedades' ||
      n === 'cantidadsociedades' ||
      n === 'cantidaddesociedades' ||
      n === 'totalsociedades'
    );
  };

  const noSociedadesCol =
    headers.find(h => isNoSociedadesCountCol(h)) ||
    findMatch([
      'No. Sociedades',
      'No Sociedades',
      'N° Sociedades',
      'No. de Sociedades',
      'Num. Sociedades',
      'Numero de Sociedades',
      'Cantidad de Sociedades',
      'Total Sociedades'
    ]) ||
    '';

  const nonCountSocHeaders = headers.filter(h => !isNoSociedadesCountCol(h));

  const socCol =
    findMatch([
      'Soc',
      'SOC',
      'Sociedad',
      'SOCIEDAD',
      'Sociedades',
      'SOCIEDADES',
      'Empresa',
      'Compania',
      'Bukrs'
    ], nonCountSocHeaders) ||
    nonCountSocHeaders.find(h => norm(h) === 'soc' || norm(h) === 'sociedad' || norm(h) === 'sociedades') ||
    nonCountSocHeaders.find(h => norm(h).includes('sociedad') && !norm(h).includes('nombre')) ||
    'Soc';

  const nombreSociedadCol =
    findMatch([
      'Nombre Sociedad',
      'NOMBRE SOCIEDAD',
      'Nombre de Sociedad',
      'Nombre de la Sociedad',
      'SOC NOMBRE',
      'Soc Nombre',
      'Sociedad Nombre',
      'Denominación Sociedad',
      'Razón Social'
    ]) || headers.find(h => {
      const n = norm(h);
      return n === 'nombresociedad' || n === 'socnombre' || (n.includes('nombre') && n.includes('soc'));
    }) || '';

  const promedioFinalCol =
    findMatch([
      'Promedio Final',
      'Promedio',
      'KPI Prom',
      'KPI Promedio',
      'KPI Final',
      'KPI Global',
      'KPI',
      'Calificacion Final',
      'Calificacion Global',
      'Calificacion',
      'Score Final',
      'Resultado Final',
      'Promedio_Final'
    ], nonBucketHeaders) || nonBucketHeaders.find(h => norm(h).includes('promedio') || norm(h).includes('kpi')) || '';

  const tipoCol =
    findMatch([
      'TIPO',
      'Tipo',
      'Tipo de Partida',
      'Naturaleza',
      'Cartera',
      'Deudor/Acreedor'
    ]) || headers.find(h => norm(h) === 'tipo') || 'TIPO';

  const periodoCol =
    findMatch([
      'Periodo',
      'Mes',
      'Ejercicio',
      'Fecha',
      'Trimestre',
      'Period'
    ]) || headers.find(h => norm(h) === 'periodo') || 'Periodo';

  const partidasMenor90Col = findMatch([
    'Partidas Menor a 90 días',
    'Partidas Menor a 90 dias',
    'Partidas Menor 90 días',
    'Partidas Menor 90 dias',
    'Partidas Menor 90',
    'Partidas Menores 90 días',
    'Partidas Menores 90 dias',
    'Partidas <90 días',
    'Partidas < 90 días',
    'Partidas <90 dias',
    'Partidas <90',
    'No. Partidas <90 días',
    'No Partidas <90',
    'Partidas Menores',
    'Partidas Menor'
  ]);

  const saldoMenor90Col = findMatch([
    'Saldo Menor 90 días',
    'Saldo Menor 90 dias',
    'Saldo Menor 90',
    'Saldo Menores 90 días',
    'Saldo Menores 90 dias',
    'Saldo <90 días',
    'Saldo < 90 días',
    'Saldo <90',
    'Importe Total <90 días',
    'Importe Total < 90 días',
    'Importe Total <90',
    'Importe Menor 90 días',
    'Importe Menor 90 dias',
    'Importe Menor 90',
    'Saldo Menor'
  ]);

  const partidasMayor90Col = findMatch([
    'Partidas Mayor 90 días',
    'Partidas Mayor 90 dias',
    'Partidas Mayor 90',
    'Partidas Mayores 90 días',
    'Partidas Mayores 90 dias',
    'Partidas >90 días',
    'Partidas > 90 días',
    'Partidas >90 dias',
    'Partidas >90',
    'No. Partidas >90 días',
    'No Partidas >90',
    'Partidas Mayores',
    'Partidas Mayor'
  ]);

  const saldoMayor90Col = findMatch([
    'Importe Total >90 días',
    'Importe Total > 90 días',
    'Importe Total >90 dias',
    'Importe Total >90',
    'Saldo Mayor 90 días',
    'Saldo Mayor 90 dias',
    'Saldo Mayor 90',
    'Saldo >90 días',
    'Saldo > 90 días',
    'Saldo >90',
    'Importe Mayor 90 días',
    'Importe Mayor 90 dias',
    'Importe Mayor 90',
    'Importe Total Mayor 90 días',
    'Saldo Mayores 90 días',
    'Saldo Mayor'
  ]);

  const partidasMenor120Col = findMatch([
    'Partidas 91-120 días',
    'Partidas 91-120 dias',
    'Partidas 91 - 120 días',
    'Partidas 91 - 120 dias',
    'Partidas 91 a 120 días',
    'Partidas 91 a 120 dias',
    'Partdias 91-120 días',
    'Partidas Menor 120 días',
    'Partidas Menor 120 dias',
    'Partidas Menor a 120 días',
    'Partidas Menor a 120 dias',
    'Partidas <120 días',
    'Partidas <120',
    'Partidas 90 a 120 días',
    'No. Partidas <120 días',
    'Menor 120 días Partidas'
  ]);

  const saldoMenor120Col = findMatch([
    'Saldo 91-120 días',
    'Saldo 91-120 dias',
    'Importe 91-120 días',
    'Saldo Menor 120 días',
    'Saldo Menor 120 dias',
    'Saldo Menor a 120 días',
    'Saldo Menor a 120 dias',
    'Saldo <120 días',
    'Saldo <120',
    'Importe Menor 120 días',
    'Importe Total <120 días',
    'Menor 120 días',
    'Menor a 120 días',
    '91-120 días'
  ]);

  const partidasMenor180Col = findMatch([
    'Partidas 121-180 días',
    'Partidas 121-180 dias',
    'Partdias 121-180 días',
    'Partdias 121-180 dias',
    'Partidas 121 - 180 días',
    'Partidas 121 - 180 dias',
    'Partidas 121 a 180 días',
    'Partidas 121 a 180 dias',
    'Partidas Menor 180 días',
    'Partidas Menor 180 dias',
    'Partidas Menor a 180 días',
    'Partidas Menor a 180 dias',
    'Partidas <180 días',
    'Partidas <180',
    'Partidas 120 a 180 días',
    'No. Partidas <180 días',
    'Menor 180 días Partidas'
  ]);

  const saldoMenor180Col = findMatch([
    'Saldo 121-180 días',
    'Saldo 121-180 dias',
    'Importe 121-180 días',
    'Saldo Menor 180 días',
    'Saldo Menor 180 dias',
    'Saldo Menor a 180 días',
    'Saldo Menor a 180 dias',
    'Saldo <180 días',
    'Saldo <180',
    'Importe Menor 180 días',
    'Importe Total <180 días',
    'Menor 180 días',
    'Menor a 180 días',
    '121-180 días'
  ]);

  const partidasMayor180Col = findMatch([
    'Partidas mayor a 180 días',
    'Partidas Mayor a 180 días',
    'Partidas mayor a 180 dias',
    'Partidas Mayor a 180 dias',
    'Partdisa mayor a 180 días',
    'Partdisa mayor a 180 dias',
    'Partidas Mayor 180 días',
    'Partidas Mayor 180 dias',
    'Partidas >180 días',
    'Partidas >180',
    'No. Partidas >180 días',
    'Mayor 180 días Partidas'
  ]);

  const saldoMayor180Col = findMatch([
    'Saldo Mayor 180 días',
    'Saldo Mayor 180 dias',
    'Saldo Mayor a 180 días',
    'Saldo Mayor a 180 dias',
    'Saldo >180 días',
    'Saldo >180',
    'Importe Mayor 180 días',
    'Importe Total >180 días',
    'Mayor 180 días',
    'Mayor a 180 días'
  ]);

  return {
    areaResponsableCol: areaResponsableCol || undefined,
    contralorCol,
    responsableCol: contralorCol,
    noAsocCol,
    promedioFinalCol: promedioFinalCol || undefined,
    socCol,
    nombreSociedadCol: nombreSociedadCol || undefined,
    tipoCol,
    periodoCol,
    saldoCol: saldoCol || undefined,
    partidasCol: partidasCol || undefined,
    partidasMenor90Col: partidasMenor90Col || undefined,
    saldoMenor90Col: saldoMenor90Col || undefined,
    partidasMayor90Col: partidasMayor90Col || undefined,
    saldoMayor90Col: saldoMayor90Col || undefined,
    partidasMenor120Col: partidasMenor120Col || undefined,
    saldoMenor120Col: saldoMenor120Col || undefined,
    partidasMenor180Col: partidasMenor180Col || undefined,
    saldoMenor180Col: saldoMenor180Col || undefined,
    partidasMayor180Col: partidasMayor180Col || undefined,
    saldoMayor180Col: saldoMayor180Col || undefined,
    calificacionMenor30Col: calificacionMenor30Col || undefined
  };
}

export function transformRawDataToAsociados(
  rawData: any[],
  mapping: AsociadosColumnMapping
): import('../types').AsociadoRecord[] {
  const result: import('../types').AsociadoRecord[] = [];

  const areaCol = mapping.areaResponsableCol;
  const contralorCol = mapping.contralorCol || mapping.responsableCol || '';
  const noAsocCol = mapping.noAsocCol;
  const promCol = mapping.promedioFinalCol;
  const socCol = mapping.socCol;
  const noSociedadesCol = mapping.noSociedadesCol;
  const nombreSociedadCol = mapping.nombreSociedadCol;
  const tipoCol = mapping.tipoCol;
  const periodoCol = mapping.periodoCol;
  const saldoCol = mapping.saldoCol;
  const partidasCol = mapping.partidasCol;
  const pMenor90Col = mapping.partidasMenor90Col;
  const sMenor90Col = mapping.saldoMenor90Col;
  const pMayor90Col = mapping.partidasMayor90Col;
  const sMayor90Col = mapping.saldoMayor90Col;

  const parseNumericValue = (val: any): number => {
    if (typeof val === 'number') return isNaN(val) ? 0 : val;
    if (val === undefined || val === null || val === '') return 0;
    let s = String(val).replace(/[$ ]/g, '').replace(/,/g, '').trim();
    if (s.startsWith('(') && s.endsWith(')')) {
      s = '-' + s.slice(1, -1);
    }
    const n = parseFloat(s);
    return isNaN(n) ? 0 : n;
  };

  rawData.forEach((row, idx) => {
    // 1. Área Responsable (prioritizing mapped column or exact header name, positional Column K only if unmapped)
    let rawArea = areaCol ? row[areaCol] : undefined;
    if (rawArea === undefined || rawArea === null || rawArea === '') {
      rawArea = row['Área Responsable'] ?? row['Area Responsable'] ?? row['Area_Responsable'];
    }
    if (!areaCol && (rawArea === undefined || rawArea === null || rawArea === '') && Object.keys(row).length > 10) {
      const keys = Object.keys(row);
      if (keys[10] !== contralorCol) {
        rawArea = row[keys[10]];
      }
    }
    if (rawArea === undefined || rawArea === null || rawArea === '') {
      rawArea = row['Área'] ?? row['Area'];
    }

    // 2. Responsable (prioritizing mapped column or exact header name, positional Column J only if unmapped)
    let rawContralor = contralorCol ? row[contralorCol] : undefined;
    if (rawContralor === undefined || rawContralor === null || rawContralor === '') {
      rawContralor = row['Responsable'] ?? row['RESPONSABLE'] ?? row['Responsable Contralor'];
    }
    if (!contralorCol && (rawContralor === undefined || rawContralor === null || rawContralor === '') && Object.keys(row).length > 9) {
      const keys = Object.keys(row);
      if (keys[9] !== areaCol) {
        rawContralor = row[keys[9]];
      }
    }
    if (rawContralor === undefined || rawContralor === null || rawContralor === '') {
      rawContralor = row['Contralor'] ?? row['CONTRALOR'] ?? row['CONRALOR'];
    }

    const rawNoAsoc = noAsocCol ? row[noAsocCol] : row['No. asoc.'] || row['No. asoc'] || row['No asoc'] || row['NO. ASOC.'];
    const rawProm = promCol ? row[promCol] : row['Promedio Final'] || row['Promedio'];
    const rawSoc = socCol ? row[socCol] : row['Soc'] || row['SOC'] || row['Sociedad'] || row['SOCIEDAD'] || row['Sociedades'] || row['SOCIEDADES'];
    let rawNoSociedades = noSociedadesCol ? row[noSociedadesCol] : undefined;
    if (rawNoSociedades === undefined || rawNoSociedades === null || rawNoSociedades === '') {
      rawNoSociedades =
        row['No. Sociedades'] ??
        row['No Sociedades'] ??
        row['N° Sociedades'] ??
        row['No. de Sociedades'] ??
        row['NO. SOCIEDADES'] ??
        row['NO SOCIEDADES'] ??
        row['Num. Sociedades'] ??
        row['Numero de Sociedades'];
    }
    const rawNombreSociedad = (nombreSociedadCol && nombreSociedadCol !== socCol ? row[nombreSociedadCol] : undefined) ?? row['Nombre Sociedad'] ?? row['NOMBRE SOCIEDAD'] ?? row['Nombre de Sociedad'] ?? row['SOC NOMBRE'] ?? row['Soc Nombre'];
    const rawTipo = tipoCol ? row[tipoCol] : row['TIPO'] || row['Tipo'];
    const rawPeriodo = periodoCol ? row[periodoCol] : row['Periodo'] || row['PERIODO'];

    // Direct SALDO & Partidas extraction (prioritizing explicit SALDO column)
    let rawSaldo = saldoCol ? row[saldoCol] : undefined;
    if (rawSaldo === undefined || rawSaldo === null || rawSaldo === '') {
      rawSaldo = row['SALDO'] ?? row['Saldo'] ?? row['saldo'] ?? row['SALDO TOTAL'] ?? row['Saldo Total'] ?? row['SALDO ML'] ?? row['SALDO MN'] ?? row['SALDO LOCAL'] ?? row['IMPORTE'] ?? row['Importe'] ?? row['IMPORTE ML'] ?? row['MONTO'];
    }
    if (rawSaldo === undefined || rawSaldo === null || rawSaldo === '') {
      for (const k of Object.keys(row)) {
        const nk = k.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
        if (nk === 'saldo' || nk === 'saldototal' || nk === 'saldoml' || nk === 'saldomn' || nk === 'saldolocal') {
          rawSaldo = row[k];
          break;
        }
      }
    }

    let rawPartidas = partidasCol ? row[partidasCol] : undefined;
    if (rawPartidas === undefined || rawPartidas === null || rawPartidas === '') {
      rawPartidas = row['Partidas'] ?? row['PARTIDAS'] ?? row['partidas'] ?? row['No. Partidas'] ?? row['No. de Partidas'] ?? row['No Partidas'] ?? row['Num Partidas'] ?? row['N° Partidas'] ?? row['Partidas Abiertas'] ?? row['Partida'] ?? row['Ctd. Partidas'] ?? row['Ctd partidas'] ?? row['Conteo de Partidas'] ?? row['Conteo Partidas'] ?? row['Cantidad de Partidas'] ?? row['Total Partidas'];
    }
    if (rawPartidas === undefined || rawPartidas === null || rawPartidas === '') {
      for (const k of Object.keys(row)) {
        const nk = k.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]/g, '');
        if (nk === 'partidas' || nk === 'partida' || nk === 'nopartidas' || nk === 'totalpartidas') {
          rawPartidas = row[k];
          break;
        }
      }
    }

    const rawPMenor = pMenor90Col ? row[pMenor90Col] : row['Partidas Menor a 90 días'] || row['Partidas Menor 90 días'] || row['Partidas Menor 90 dias'] || row['Partidas <90 días'] || row['Partidas <90'];
    const rawSMenor = sMenor90Col ? row[sMenor90Col] : row['Saldo Menor 90 días'] || row['Saldo Menor 90 dias'] || row['Importe Total <90 días'] || row['Saldo <90'];
    const rawPMayor = pMayor90Col ? row[pMayor90Col] : row['Partidas Mayor 90 días'] || row['Partidas Mayor 90 dias'] || row['Partidas >90 días'] || row['Partidas >90'];
    const rawSMayor = sMayor90Col ? row[sMayor90Col] : row['Importe Total >90 días'] || row['Importe Total >90 dias'] || row['Saldo Mayor 90 días'] || row['Saldo >90'];

    const rawPMenor120 = mapping.partidasMenor120Col ? row[mapping.partidasMenor120Col] : row['Partidas 91-120 días'] || row['Partidas 91-120 dias'] || row['Partidas Menor 120 días'] || row['Partidas Menor a 120 días'] || row['Partidas <120 días'] || row['Partidas <120'];
    const rawSMenor120 = mapping.saldoMenor120Col ? row[mapping.saldoMenor120Col] : row['Saldo 91-120 días'] || row['Saldo Menor 120 días'] || row['Saldo Menor a 120 días'] || row['Importe Menor 120 días'] || row['Menor 120 días'] || row['Menor a 120 días'];
    const rawPMenor180 = mapping.partidasMenor180Col ? row[mapping.partidasMenor180Col] : row['Partidas 121-180 días'] || row['Partdias 121-180 días'] || row['Partidas 121-180 dias'] || row['Partidas Menor 180 días'] || row['Partidas Menor a 180 días'] || row['Partidas <180 días'] || row['Partidas <180'];
    const rawSMenor180 = mapping.saldoMenor180Col ? row[mapping.saldoMenor180Col] : row['Saldo 121-180 días'] || row['Saldo Menor 180 días'] || row['Saldo Menor a 180 días'] || row['Importe Menor 180 días'] || row['Menor a 180 días'] || row['Menor 180 días'];
    const rawPMayor180 = mapping.partidasMayor180Col ? row[mapping.partidasMayor180Col] : row['Partidas mayor a 180 días'] || row['Partdisa mayor a 180 días'] || row['Partidas Mayor a 180 días'] || row['Partidas Mayor 180 días'] || row['Partidas >180 días'] || row['Partidas >180'];
    const rawSMayor180 = mapping.saldoMayor180Col ? row[mapping.saldoMayor180Col] : row['Saldo Mayor 180 días'] || row['Saldo Mayor a 180 días'] || row['Importe Mayor 180 días'] || row['Mayor a 180 días'] || row['Mayor 180 días'];

    if (
      (rawArea === undefined || rawArea === null || rawArea === '') &&
      (rawContralor === undefined || rawContralor === null || rawContralor === '') &&
      (rawNoAsoc === undefined || rawNoAsoc === null || rawNoAsoc === '') &&
      (rawSaldo === undefined || rawSaldo === null || rawSaldo === '')
    ) {
      return;
    }

    const parseKpiNumber = (val: any): number | undefined => {
      if (typeof val === 'number') {
        return !isNaN(val) && isFinite(val) ? val : undefined;
      }
      if (val === undefined || val === null || val === '') return undefined;
      let s = String(val).replace(/[%$\s]/g, '').trim();
      if (!s) return undefined;
      if (/^-?\d+,\d+$/.test(s) && !s.includes('.')) {
        s = s.replace(',', '.');
      } else {
        s = s.replace(/,/g, '');
      }
      if (!/^-?\d+(\.\d+)?$/.test(s)) return undefined;
      const num = Number(s);
      return !isNaN(num) && isFinite(num) ? num : undefined;
    };

    const parsedPromVal = parseKpiNumber(rawProm);
    const hasProm = parsedPromVal !== undefined && parsedPromVal >= 0;
    const parsedProm = hasProm ? parsedPromVal : 0;

    // Standardize tipo
    let tipo: 'Deudor' | 'Acreedor' = 'Deudor';
    if (rawTipo !== undefined && rawTipo !== null) {
      const lowerTipo = String(rawTipo).toLowerCase().trim();
      if (lowerTipo.includes('acre') || lowerTipo.startsWith('a') || lowerTipo.includes('pago')) {
        tipo = 'Acreedor';
      }
    }

    const socName = String(rawSoc ?? '1000').trim();
    const nombreSocVal = rawNombreSociedad !== undefined && rawNombreSociedad !== null && String(rawNombreSociedad).trim() !== ''
      ? String(rawNombreSociedad).trim()
      : undefined;
    const hasExplicitPeriodo = rawPeriodo !== undefined && rawPeriodo !== null && String(rawPeriodo).trim() !== '';
    const periodoVal = String(rawPeriodo ?? 'P06 - Junio 2026').trim();
    const contralorVal = String(rawContralor ?? 'Sin Contralor').replace(/\s+/g, ' ').trim();

    const parsedSaldo = rawSaldo !== undefined && rawSaldo !== null && rawSaldo !== '' 
      ? parseNumericValue(rawSaldo) 
      : undefined;

    const parsedPartidas = rawPartidas !== undefined && rawPartidas !== null && rawPartidas !== '' 
      ? parseNumericValue(rawPartidas) 
      : undefined;

    let valPMenor = parseNumericValue(rawPMenor);
    let valSMenor = parseNumericValue(rawSMenor);
    let valPMayor = parseNumericValue(rawPMayor);
    let valSMayor = parseNumericValue(rawSMayor);

    // If explicit aging columns were empty, distribute from SALDO & Partidas if present
    if (valPMenor === 0 && valSMenor === 0 && valPMayor === 0 && valSMayor === 0) {
      const rawAntig = row['Antigüedad'] || row['Antiguedad'] || row['Aging'] || row['Días'] || row['Dias'];
      const antigStr = String(rawAntig || '').toLowerCase();
      const isMayor90 = antigStr.includes('>90') || antigStr.includes('mayor') || antigStr.includes('mas de 90') || antigStr.includes('+90') || antigStr.includes('180');
      
      const sVal = parsedSaldo !== undefined ? parsedSaldo : 0;
      const pVal = parsedPartidas !== undefined ? parsedPartidas : 1;

      if (isMayor90) {
        valPMayor = pVal;
        valSMayor = sVal;
      } else {
        valPMenor = pVal;
        valSMenor = sVal;
      }
    }

    let valPMenor120 = parseNumericValue(rawPMenor120);
    let valSMenor120 = parseNumericValue(rawSMenor120);
    let valPMenor180 = parseNumericValue(rawPMenor180);
    let valSMenor180 = parseNumericValue(rawSMenor180);
    let valPMayor180 = parseNumericValue(rawPMayor180);
    let valSMayor180 = parseNumericValue(rawSMayor180);

    if (valPMenor120 === 0 && valSMenor120 === 0 && valPMenor180 === 0 && valSMenor180 === 0 && valPMayor180 === 0 && valSMayor180 === 0) {
      if (valPMayor > 0 || valSMayor !== 0) {
        valPMenor120 = Math.max(valPMayor > 0 ? 1 : 0, Math.round(valPMayor * 0.45));
        valPMenor180 = Math.max(0, Math.round(valPMayor * 0.35));
        valPMayor180 = Math.max(0, valPMayor - valPMenor120 - valPMenor180);

        valSMenor120 = Math.round(valSMayor * 0.46 * 100) / 100;
        valSMenor180 = Math.round(valSMayor * 0.32 * 100) / 100;
        valSMayor180 = Math.round((valSMayor - valSMenor120 - valSMenor180) * 100) / 100;
      }
    }

    // Extract Quarter fields if explicit columns exist in Excel (keep full precision until group averaging)
    const extractQuarterCol = (qKey: string): number | undefined => {
      for (const k of Object.keys(row)) {
        const nk = k.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
        if (nk === qKey.toLowerCase() || nk === `trimestre ${qKey.slice(1)}` || nk === `trimestre${qKey.slice(1)}` || nk === `${qKey.slice(1)}t` || nk === `${qKey.slice(1)}q`) {
          const parsed = parseKpiNumber(row[k]);
          if (parsed !== undefined && parsed >= 0) return parsed;
        }
      }
      return undefined;
    };

    const rowQ1 = extractQuarterCol('q1');
    const rowQ2 = extractQuarterCol('q2');
    const rowQ3 = extractQuarterCol('q3');
    const rowQ4 = extractQuarterCol('q4');

    // Extract quarter indicator if present in row columns or periodoVal
    let quarterVal: 'Q1' | 'Q2' | 'Q3' | 'Q4' | undefined = undefined;
    for (const k of Object.keys(row)) {
      const nk = k.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
      if (nk === 'trimestre' || nk === 'quarter' || nk === 'trim' || nk === 'q') {
        const val = String(row[k] || '').trim().toUpperCase();
        if (['Q1', 'Q2', 'Q3', 'Q4'].includes(val)) {
          quarterVal = val as 'Q1' | 'Q2' | 'Q3' | 'Q4';
          break;
        }
      }
    }
    if (!quarterVal && hasExplicitPeriodo) {
      quarterVal = parseQuarterValue(periodoVal);
      if (!quarterVal) {
        const p = parsePeriodValue(periodoVal);
        if (p !== undefined) {
          if (p >= 1 && p <= 3) quarterVal = 'Q1';
          else if (p >= 4 && p <= 6) quarterVal = 'Q2';
          else if (p >= 7 && p <= 9) quarterVal = 'Q3';
          else if (p >= 10 && p <= 12) quarterVal = 'Q4';
        }
      }
    }
    // Default active quarter to Q3 if undefined
    if (!quarterVal) {
      quarterVal = 'Q3';
    }

    const assignedQ3 = rowQ3 !== undefined ? rowQ3 : (quarterVal === 'Q3' && hasProm ? parsedProm : undefined);

    const rawCalifMenor30 = mapping.calificacionMenor30Col
      ? row[mapping.calificacionMenor30Col]
      : row['Calificación Menor a 30 días'] ?? row['Calificacion Menor a 30 dias'];
    const parsedCalifMenor30 = parseKpiNumber(rawCalifMenor30);
    const parsedNoSociedades = parseKpiNumber(rawNoSociedades);

    result.push({
      id: idx + 1,
      areaResponsable: String(rawArea ?? 'General').replace(/\s+/g, ' ').trim(),
      contralor: contralorVal,
      responsable: contralorVal,
      noAsoc: rawNoAsoc !== undefined && rawNoAsoc !== null ? String(rawNoAsoc).trim() : '',
      promedioFinal: parsedProm,
      hasPromedioFinal: hasProm,
      soc: socName,
      noSociedades: parsedNoSociedades !== undefined && parsedNoSociedades > 0 ? Math.round(parsedNoSociedades) : undefined,
      nombreSociedad: nombreSocVal,
      tipo,
      periodo: periodoVal,
      quarter: quarterVal,
      ejercicio: 2026,
      q1: rowQ1,
      q2: rowQ2,
      q3: assignedQ3,
      q4: rowQ4,
      nombreAsociado: row['Nombre Asociado'] || row['Nombre'] || undefined,
      saldo: parsedSaldo,
      partidas: parsedPartidas,
      partidasMenor90: valPMenor,
      saldoMenor90: valSMenor,
      partidasMayor90: valPMayor,
      saldoMayor90: valSMayor,
      partidasMenor120: valPMenor120,
      saldoMenor120: valSMenor120,
      partidasMenor180: valPMenor180,
      saldoMenor180: valSMenor180,
      partidasMayor180: valPMayor180,
      saldoMayor180: valSMayor180,
      calificacionMenor30: parsedCalifMenor30 !== undefined && parsedCalifMenor30 > 0 ? parsedCalifMenor30 : undefined,
      rawExcelRow: row
    });
  });

  return result;
}

export function getQuarterFromRecord(r: import('../types').AsociadoRecord): 'Q1' | 'Q2' | 'Q3' | 'Q4' | undefined {
  if (r.quarter && ['Q1', 'Q2', 'Q3', 'Q4'].includes(r.quarter.toUpperCase())) {
    return r.quarter.toUpperCase() as 'Q1' | 'Q2' | 'Q3' | 'Q4';
  }
  if (r.q && ['Q1', 'Q2', 'Q3', 'Q4'].includes(String(r.q).toUpperCase())) {
    return String(r.q).toUpperCase() as 'Q1' | 'Q2' | 'Q3' | 'Q4';
  }
  if (r.periodo) {
    const q = parseQuarterValue(r.periodo);
    if (q) return q;
    const p = parsePeriodValue(r.periodo);
    if (p !== undefined) {
      if (p >= 1 && p <= 3) return 'Q1';
      if (p >= 4 && p <= 6) return 'Q2';
      if (p >= 7 && p <= 9) return 'Q3';
      if (p >= 10 && p <= 12) return 'Q4';
    }
  }
  return undefined;
}

/**
 * Normaliza el identificador de un asociado (No. asoc.) para asegurar que duplicados
 * (como 5600186 vs '5600186' vs '5600186.0' o espacios) se cuenten como un único asociado.
 */
export function normalizeAsociadoKey(noAsoc: any, nombre?: any): string {
  if (noAsoc !== undefined && noAsoc !== null) {
    let str = String(noAsoc).trim();
    if (/^\d+\.0+$/.test(str)) {
      str = str.split('.')[0];
    }
    if (str !== '' && str !== '0' && str !== '-') {
      return str;
    }
  }
  if (nombre !== undefined && nombre !== null) {
    const s = String(nombre).trim();
    if (s !== '') return s;
  }
  return '';
}

/**
 * Normaliza la clave o nombre de sociedad para que registros repetidos
 * de la misma sociedad se cuenten como una sociedad única.
 */
export function normalizeSociedadKey(soc: any): string {
  if (soc === undefined || soc === null) return '';
  let str = String(soc).trim();
  if (/^\d+\.0+$/.test(str)) {
    str = str.split('.')[0];
  }
  if (str === '' || str === '-' || str === '0') return '';
  return str;
}

export function formatSociedadWithNombre(soc?: string, nombreSociedad?: string): string {
  const s = (soc || '').trim();
  const n = (nombreSociedad || '').trim();
  if (!s && !n) return 'Sin Sociedad';
  if (!n) return s;
  if (!s) return n;
  if (s.toLowerCase() === n.toLowerCase()) return s;
  if (n.toLowerCase().includes(s.toLowerCase())) return n;
  if (s.toLowerCase().includes(n.toLowerCase())) return s;
  return `${s} - ${n}`;
}

export function computeAreaResponsableSummary(
  records: import('../types').AsociadoRecord[],
  groupBy: 'ambos' | 'area' | 'contralor' | 'areaSociedad' = 'ambos'
): import('../types').AreaResponsableSummary[] {
  const map = new Map<
    string,
    {
      areaResponsable: string;
      contralor: string;
      soc: string;
      nombreSociedad?: string;
      contraloresSet: Set<string>;
      contralorNoSocMap: Map<string, number>;
      explicitNoSociedades?: number;
      asociados: { 
        noAsoc: string | number; 
        promedioFinal: number; 
        nombre?: string;
        soc?: string;
        nombreSociedad?: string;
        tipo?: 'Deudor' | 'Acreedor';
        periodo?: string;
        quarter?: 'Q1' | 'Q2' | 'Q3' | 'Q4';
        saldo?: number;
      }[];
      totalKpi: number;
      kpiCount: number;
      q1Sum: number;
      q1Count: number;
      q2Sum: number;
      q2Count: number;
      q3Sum: number;
      q3Count: number;
      q4Sum: number;
      q4Count: number;
    }
  >();

  for (const r of records) {
    const area = String(r.areaResponsable || 'Sin Área').replace(/\s+/g, ' ').trim();
    const contralor = String(r.contralor || r.responsable || 'Sin Contralor').replace(/\s+/g, ' ').trim();
    const soc = String(r.soc || 'Sin Sociedad').trim();
    const nombreSociedad = r.nombreSociedad ? String(r.nombreSociedad).trim() : undefined;
    const socCombined = formatSociedadWithNombre(soc, nombreSociedad);
    
    let key = `${area}___${contralor}`;
    let displayArea = area;
    let displayContralor = contralor;
    let displaySoc = socCombined;

    if (groupBy === 'area') {
      key = area;
      displayArea = area;
      displayContralor = 'Todos los Contralores';
      displaySoc = 'Todas las Sociedades';
    } else if (groupBy === 'contralor') {
      key = contralor;
      displayArea = 'Todas las Áreas';
      displayContralor = contralor;
      displaySoc = 'Todas las Sociedades';
    } else if (groupBy === 'areaSociedad') {
      key = `${area}___${soc}`;
      displayArea = area;
      displayContralor = contralor;
      displaySoc = socCombined;
    }

    if (!map.has(key)) {
      map.set(key, {
        areaResponsable: displayArea,
        contralor: displayContralor,
        soc: displaySoc,
        nombreSociedad,
        contraloresSet: new Set<string>(),
        contralorNoSocMap: new Map<string, number>(),
        explicitNoSociedades: undefined,
        asociados: [],
        totalKpi: 0,
        kpiCount: 0,
        q1Sum: 0,
        q1Count: 0,
        q2Sum: 0,
        q2Count: 0,
        q3Sum: 0,
        q3Count: 0,
        q4Sum: 0,
        q4Count: 0
      });
    }

    const group = map.get(key)!;
    if (typeof r.noSociedades === 'number' && r.noSociedades > 0) {
      if (group.explicitNoSociedades === undefined) {
        group.explicitNoSociedades = r.noSociedades;
      }
      if (!group.contralorNoSocMap.has(contralor)) {
        group.contralorNoSocMap.set(contralor, r.noSociedades);
      }
    }
    if (nombreSociedad && !group.nombreSociedad) {
      group.nombreSociedad = nombreSociedad;
      if (groupBy === 'areaSociedad') {
        group.soc = formatSociedadWithNombre(soc, nombreSociedad);
      }
    }
    if (contralor) group.contraloresSet.add(contralor);
    const kpiVal =
      typeof r.promedioFinal === 'number' && !isNaN(r.promedioFinal)
        ? r.promedioFinal
        : Number(r.promedioFinal) || 0;

    const q = getQuarterFromRecord(r);
    const saldoVal = ((r.saldoMenor90 || 0) + (r.saldoMayor90 || 0)) || (r.importeTotal || 0);

    group.asociados.push({
      noAsoc: r.noAsoc,
      promedioFinal: kpiVal,
      nombre: r.nombreAsociado,
      soc: socCombined,
      nombreSociedad,
      tipo: r.tipo,
      periodo: r.periodo,
      quarter: q,
      saldo: saldoVal
    });
    const hasProm = r.hasPromedioFinal !== false && typeof r.promedioFinal === 'number' && !isNaN(r.promedioFinal);
    if (hasProm && kpiVal >= 0) {
      group.totalKpi += kpiVal;
      group.kpiCount += 1;
    }

    // Track Q1 - Q4 values (direct or from period), including literal 0 and ignoring blank cells
    if (typeof r.q1 === 'number' && !isNaN(r.q1) && r.q1 >= 0) {
      group.q1Sum += r.q1;
      group.q1Count += 1;
    } else if (q === 'Q1' && hasProm && kpiVal >= 0) {
      group.q1Sum += kpiVal;
      group.q1Count += 1;
    }

    if (typeof r.q2 === 'number' && !isNaN(r.q2) && r.q2 >= 0) {
      group.q2Sum += r.q2;
      group.q2Count += 1;
    } else if (q === 'Q2' && hasProm && kpiVal >= 0) {
      group.q2Sum += kpiVal;
      group.q2Count += 1;
    }

    if (typeof r.q3 === 'number' && !isNaN(r.q3) && r.q3 >= 0) {
      group.q3Sum += r.q3;
      group.q3Count += 1;
    } else if (q === 'Q3' && hasProm && kpiVal >= 0) {
      group.q3Sum += kpiVal;
      group.q3Count += 1;
    }

    if (typeof r.q4 === 'number' && !isNaN(r.q4) && r.q4 >= 0) {
      group.q4Sum += r.q4;
      group.q4Count += 1;
    } else if (q === 'Q4' && hasProm && kpiVal >= 0) {
      group.q4Sum += kpiVal;
      group.q4Count += 1;
    }
  }

  const result: import('../types').AreaResponsableSummary[] = [];

  map.forEach((value, key) => {
    // Contar los asociados que son iguales (conteo único por No. asoc., si 5600186 se repite 2 veces cuenta como 1 asociado)
    const uniqueAsocSet = new Set<string>();
    value.asociados.forEach(a => {
      const k = normalizeAsociadoKey(a.noAsoc, a.nombre);
      if (k) uniqueAsocSet.add(k);
    });
    const numAsociados = uniqueAsocSet.size > 0 ? uniqueAsocSet.size : value.asociados.length;

    // Contar las sociedades únicas de esta área o responsable
    const uniqueSocSet = new Set<string>();
    value.asociados.forEach(a => {
      const k = normalizeSociedadKey(a.soc);
      if (k) uniqueSocSet.add(k);
    });
    let numSociedades = uniqueSocSet.size;
    if (groupBy === 'contralor' || groupBy === 'ambos') {
      if (value.explicitNoSociedades !== undefined) {
        numSociedades = value.explicitNoSociedades;
      }
    } else if (groupBy === 'area') {
      if (value.contralorNoSocMap.size > 0) {
        numSociedades = Array.from(value.contralorNoSocMap.values()).reduce((sum, n) => sum + n, 0);
      }
    }
    const sociedadesList = Array.from(uniqueSocSet);

    // KPI a 1 decimal (redondeo de 5 para arriba y de 5 para abajo), sin contar filas con KPI vacío o 0
    const kpiProm =
      value.kpiCount > 0 ? roundKpiToOneDecimal(value.totalKpi / value.kpiCount) : 0;

    const q1 = value.q1Count > 0 ? roundKpiToOneDecimal(value.q1Sum / value.q1Count) : null;
    const q2 = value.q2Count > 0 ? roundKpiToOneDecimal(value.q2Sum / value.q2Count) : null;
    const q3 = value.q3Count > 0 ? roundKpiToOneDecimal(value.q3Sum / value.q3Count) : null;
    const q4 = value.q4Count > 0 ? roundKpiToOneDecimal(value.q4Sum / value.q4Count) : null;

    const contralorLabel =
      groupBy === 'areaSociedad'
        ? value.contraloresSet.size > 1
          ? `${Array.from(value.contraloresSet)[0]} (+${value.contraloresSet.size - 1})`
          : Array.from(value.contraloresSet)[0] || value.contralor
        : value.contralor;

    result.push({
      id: key,
      areaResponsable: value.areaResponsable,
      contralor: contralorLabel,
      responsable: contralorLabel,
      soc: groupBy === 'areaSociedad' ? formatSociedadWithNombre(value.soc, value.nombreSociedad) : (sociedadesList[0] || value.soc),
      nombreSociedad: value.nombreSociedad,
      numAsociados,
      numSociedades,
      sociedadesList,
      q1,
      q2,
      q3,
      q4,
      kpiProm,
      kpiSum: value.totalKpi,
      kpiCount: value.kpiCount,
      q3Sum: value.q3Sum,
      q3Count: value.q3Count,
      asociados: value.asociados
    });
  });

  // Sort from lowest to highest according to KPI (ascending)
  result.sort((a, b) => a.kpiProm - b.kpiProm);

  return result;
}

export function computeAreaContralorSocSummary(
  records: import('../types').AsociadoRecord[],
  groupBy: 'ambos' | 'area' | 'contralor' | 'areaSociedad' = 'ambos'
): import('../types').AreaContralorSocSummary[] {
  const map = new Map<
    string,
    {
      areaResponsable: string;
      contralor: string;
      soc: string;
      nombreSociedad?: string;
      contraloresSet: Set<string>;
      contralorNoSocMap: Map<string, number>;
      explicitNoSociedades?: number;
      sociedadesSet: Set<string>;
      asociadosSet: Set<string>;
      deudoresCount: number;
      acreedoresCount: number;
      partidasDeudores: number;
      partidasAcreedores: number;
      importeTotalDeudor: number;
      importeTotalAcreedor: number;
      kpiDeudorSum: number;
      kpiDeudorCount: number;
      kpiAcreedorSum: number;
      kpiAcreedorCount: number;
      kpiTotalSum: number;
      kpiTotalCount: number;
      kpiQ3Sum: number;
      kpiQ3Count: number;
      totalCount: number;
    }
  >();

  for (const r of records) {
    const area = String(r.areaResponsable || 'Sin Área').replace(/\s+/g, ' ').trim();
    const contralor = String(r.contralor || r.responsable || 'Sin Contralor').replace(/\s+/g, ' ').trim();
    const soc = String(r.soc || 'Sin Sociedad').trim();
    const nombreSociedad = r.nombreSociedad ? String(r.nombreSociedad).trim() : undefined;
    const socCombined = formatSociedadWithNombre(soc, nombreSociedad);
    
    let key = `${area}___${contralor}`;
    let displayArea = area;
    let displayContralor = contralor;
    let displaySoc = socCombined;

    if (groupBy === 'area') {
      key = area;
      displayArea = area;
      displayContralor = 'Todos los Contralores';
      displaySoc = 'Todas las Sociedades';
    } else if (groupBy === 'contralor') {
      key = contralor;
      displayArea = 'Todas las Áreas';
      displayContralor = contralor;
      displaySoc = 'Todas las Sociedades';
    } else if (groupBy === 'areaSociedad') {
      key = `${area}___${soc}`;
      displayArea = area;
      displayContralor = contralor;
      displaySoc = socCombined;
    }

    if (!map.has(key)) {
      map.set(key, {
        areaResponsable: displayArea,
        contralor: displayContralor,
        soc: displaySoc,
        nombreSociedad,
        contraloresSet: new Set<string>(),
        contralorNoSocMap: new Map<string, number>(),
        explicitNoSociedades: undefined,
        sociedadesSet: new Set<string>(),
        asociadosSet: new Set<string>(),
        deudoresCount: 0,
        acreedoresCount: 0,
        partidasDeudores: 0,
        partidasAcreedores: 0,
        importeTotalDeudor: 0,
        importeTotalAcreedor: 0,
        kpiDeudorSum: 0,
        kpiDeudorCount: 0,
        kpiAcreedorSum: 0,
        kpiAcreedorCount: 0,
        kpiTotalSum: 0,
        kpiTotalCount: 0,
        kpiQ3Sum: 0,
        kpiQ3Count: 0,
        totalCount: 0
      });
    }

    const group = map.get(key)!;
    if (typeof r.noSociedades === 'number' && r.noSociedades > 0) {
      if (group.explicitNoSociedades === undefined) {
        group.explicitNoSociedades = r.noSociedades;
      }
      if (!group.contralorNoSocMap.has(contralor)) {
        group.contralorNoSocMap.set(contralor, r.noSociedades);
      }
    }
    if (nombreSociedad && !group.nombreSociedad) {
      group.nombreSociedad = nombreSociedad;
      if (groupBy === 'areaSociedad') {
        group.soc = formatSociedadWithNombre(soc, nombreSociedad);
      }
    }
    if (contralor) group.contraloresSet.add(contralor);
    if (r.soc) {
      const sKey = normalizeSociedadKey(socCombined);
      if (sKey) group.sociedadesSet.add(sKey);
    }

    const asocKey = normalizeAsociadoKey(r.noAsoc, r.nombreAsociado);
    if (asocKey) group.asociadosSet.add(asocKey);

    const kpiVal = typeof r.promedioFinal === 'number' && !isNaN(r.promedioFinal)
      ? r.promedioFinal
      : Number(r.promedioFinal) || 0;

    // Conteo de partidas: si tiene partidas directas las toma; si no, toma aging (<90 + >90) o 1 por registro
    const partidasVal = typeof r.partidas === 'number' && !isNaN(r.partidas) && r.partidas > 0
      ? r.partidas
      : (typeof r.partidasMenor90 === 'number' || typeof r.partidasMayor90 === 'number') && ((r.partidasMenor90 || 0) + (r.partidasMayor90 || 0)) > 0
        ? ((r.partidasMenor90 || 0) + (r.partidasMayor90 || 0))
        : 1;

    // Importe de la partida/registro
    let importeVal = 0;
    if (r.saldo !== undefined && !isNaN(Number(r.saldo))) {
      importeVal = Number(r.saldo);
    } else if (r.importe !== undefined && !isNaN(Number(r.importe))) {
      importeVal = Number(r.importe);
    } else {
      importeVal = (Number(r.saldoMenor90) || 0) + (Number(r.saldoMayor90) || 0);
    }

    const hasProm = r.hasPromedioFinal !== false && typeof r.promedioFinal === 'number' && !isNaN(r.promedioFinal);
    group.totalCount++;
    if (hasProm && kpiVal >= 0) {
      group.kpiTotalSum += kpiVal;
      group.kpiTotalCount++;
      const q = getQuarterFromRecord(r);
      const q3Val = typeof r.q3 === 'number' && !isNaN(r.q3) && r.q3 >= 0
        ? r.q3
        : (q === 'Q3' ? kpiVal : null);
      if (q3Val !== null) {
        group.kpiQ3Sum += q3Val;
        group.kpiQ3Count++;
      }
    } else if (typeof r.q3 === 'number' && !isNaN(r.q3) && r.q3 >= 0) {
      group.kpiQ3Sum += r.q3;
      group.kpiQ3Count++;
    }

    if (r.tipo === 'Deudor') {
      group.deudoresCount++;
      group.partidasDeudores += partidasVal;
      group.importeTotalDeudor += importeVal;
      if (hasProm && kpiVal >= 0) {
        group.kpiDeudorSum += kpiVal;
        group.kpiDeudorCount++;
      }
    } else {
      group.acreedoresCount++;
      group.partidasAcreedores += partidasVal;
      group.importeTotalAcreedor += importeVal;
      if (hasProm && kpiVal >= 0) {
        group.kpiAcreedorSum += kpiVal;
        group.kpiAcreedorCount++;
      }
    }
  }

  const result: import('../types').AreaContralorSocSummary[] = [];

  map.forEach((val, key) => {
    // KPI a 1 decimal (redondeo de 5 para arriba y de 5 para abajo), sin contar filas con KPI vacío o 0
    const kpiDeudor = val.kpiDeudorCount > 0 
      ? roundKpiToOneDecimal(val.kpiDeudorSum / val.kpiDeudorCount) 
      : 0;

    const kpiAcreedor = val.kpiAcreedorCount > 0 
      ? roundKpiToOneDecimal(val.kpiAcreedorSum / val.kpiAcreedorCount) 
      : 0;

    const kpiGlobal = val.kpiTotalCount > 0 
      ? roundKpiToOneDecimal(val.kpiTotalSum / val.kpiTotalCount) 
      : 0;

    let numSociedades = val.sociedadesSet.size;
    if (groupBy === 'contralor' || groupBy === 'ambos') {
      if (val.explicitNoSociedades !== undefined) {
        numSociedades = val.explicitNoSociedades;
      }
    } else if (groupBy === 'area') {
      if (val.contralorNoSocMap.size > 0) {
        numSociedades = Array.from(val.contralorNoSocMap.values()).reduce((sum, n) => sum + n, 0);
      }
    }
    const numAsociados = val.asociadosSet.size > 0 ? val.asociadosSet.size : val.totalCount;

    const contralorLabel =
      groupBy === 'areaSociedad'
        ? val.contraloresSet.size > 1
          ? `${Array.from(val.contraloresSet)[0]} (+${val.contraloresSet.size - 1})`
          : Array.from(val.contraloresSet)[0] || val.contralor
        : val.contralor;

    result.push({
      id: key,
      areaResponsable: val.areaResponsable,
      contralor: contralorLabel,
      soc: groupBy === 'areaSociedad' ? formatSociedadWithNombre(val.soc, val.nombreSociedad) : (Array.from(val.sociedadesSet)[0] || val.soc),
      nombreSociedad: val.nombreSociedad,
      numSociedades,
      sociedadesList: Array.from(val.sociedadesSet),
      numAsociados,
      asociadosList: Array.from(val.asociadosSet),
      numDeudores: val.deudoresCount,
      numAcreedores: val.acreedoresCount,
      partidasDeudores: val.partidasDeudores,
      partidasAcreedores: val.partidasAcreedores,
      totalPartidas: val.partidasDeudores + val.partidasAcreedores,
      importeTotalDeudor: val.importeTotalDeudor,
      importeTotalAcreedor: val.importeTotalAcreedor,
      saldoNeto: val.importeTotalDeudor + val.importeTotalAcreedor,
      kpiDeudor,
      kpiAcreedor,
      kpiGlobal,
      kpiTotalSum: val.kpiTotalSum,
      kpiTotalCount: val.kpiTotalCount,
      kpiQ3Sum: val.kpiQ3Sum,
      kpiQ3Count: val.kpiQ3Count,
      totalRegistros: val.totalCount
    });
  });

  // Sort by total partidas descending by default
  result.sort((a, b) => b.totalPartidas - a.totalPartidas);

  return result;
}

export function exportAreaResponsableToExcel(
  summaries: import('../types').AreaResponsableSummary[],
  fileName = 'EVALUACION_ASOCIADOS_AREA_Y_CONTRALOR.xlsx',
  mode: 'ambos' | 'area' | 'contralor' | 'areaSociedad' = 'ambos'
) {
  const isSocMode = mode === 'areaSociedad';
  const secondColHeader = isSocMode ? 'Sociedad' : 'Contralor';

  const exportRows: any[] = summaries.map(s => ({
    'Área Responsable': s.areaResponsable,
    [secondColHeader]: isSocMode ? (s.soc || s.sociedadesList?.[0] || 'Sin Sociedad') : s.contralor,
    'N° de Sociedades': s.numSociedades ?? s.sociedadesList?.length ?? 1,
    'N° de Asociados': s.numAsociados,
    'Q1': s.q1 !== null ? s.q1 : '-',
    'Q2': s.q2 !== null ? s.q2 : '-',
    'Q3': s.q3 !== null ? s.q3 : '-',
    'Q4': s.q4 !== null ? s.q4 : '-',
    'KPI Prom': Number(s.kpiProm.toFixed(1))
  }));

  // Add Totals row (contar asociados y sociedades únicos globales)
  const uniqueAllSet = new Set<string>();
  const uniqueSocSet = new Set<string>();
  summaries.forEach(s => {
    s.asociados?.forEach(a => {
      const id = normalizeAsociadoKey(a.noAsoc, a.nombre);
      if (id) uniqueAllSet.add(id);
      const socId = normalizeSociedadKey(a.soc);
      if (socId) uniqueSocSet.add(socId);
    });
    s.sociedadesList?.forEach(soc => {
      const socId = normalizeSociedadKey(soc);
      if (socId) uniqueSocSet.add(socId);
    });
  });

  const totalAsociados = uniqueAllSet.size > 0 
    ? uniqueAllSet.size 
    : summaries.reduce((acc, s) => acc + s.numAsociados, 0);
  const totalSoc = uniqueSocSet.size > 0
    ? uniqueSocSet.size
    : summaries.reduce((acc, s) => acc + (s.numSociedades || 1), 0);

  const totalKpiSum = summaries.reduce((acc, s) => acc + (s.kpiSum ?? s.kpiProm * s.numAsociados), 0);
  const totalKpiCnt = summaries.reduce((acc, s) => acc + (s.kpiCount ?? s.numAsociados), 0);
  const kpiPromTotal =
    totalKpiCnt > 0 ? roundKpiToOneDecimal(totalKpiSum / totalKpiCnt) : 0;

  // Q1-Q4 weighted totals
  const q1Items = summaries.filter(s => s.q1 !== null);
  const q1Total = q1Items.length > 0 
    ? roundKpiToOneDecimal(q1Items.reduce((acc, s) => acc + s.q1! * s.numAsociados, 0) / q1Items.reduce((acc, s) => acc + s.numAsociados, 0))
    : '-';

  const q2Items = summaries.filter(s => s.q2 !== null);
  const q2Total = q2Items.length > 0 
    ? roundKpiToOneDecimal(q2Items.reduce((acc, s) => acc + s.q2! * s.numAsociados, 0) / q2Items.reduce((acc, s) => acc + s.numAsociados, 0))
    : '-';

  const totalQ3Sum = summaries.reduce((acc, s) => acc + (s.q3Sum ?? (s.q3 !== null ? s.q3 * s.numAsociados : 0)), 0);
  const totalQ3Cnt = summaries.reduce((acc, s) => acc + (s.q3Count ?? (s.q3 !== null ? s.numAsociados : 0)), 0);
  const q3Total = totalQ3Cnt > 0
    ? roundKpiToOneDecimal(totalQ3Sum / totalQ3Cnt)
    : '-';

  const q4Items = summaries.filter(s => s.q4 !== null);
  const q4Total = q4Items.length > 0 
    ? roundKpiToOneDecimal(q4Items.reduce((acc, s) => acc + s.q4! * s.numAsociados, 0) / q4Items.reduce((acc, s) => acc + s.numAsociados, 0))
    : '-';

  exportRows.push({
    'Área Responsable': 'TOTAL GENERAL',
    [secondColHeader]: isSocMode ? `${totalSoc} Sociedades` : `${summaries.length} Registros`,
    'N° de Sociedades': totalSoc,
    'N° de Asociados': totalAsociados,
    'Q1': q1Total,
    'Q2': q2Total,
    'Q3': q3Total,
    'Q4': q4Total,
    'KPI Prom': kpiPromTotal
  });

  const worksheet = XLSX.utils.json_to_sheet(exportRows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, isSocMode ? 'Área y Sociedad' : 'Asociados por Área');
  XLSX.writeFile(workbook, fileName);
}

export function exportAreaContralorSocToExcel(
  summaries: import('../types').AreaContralorSocSummary[],
  fileName = 'EVALUACION_CONTRALORES_SOC_DEUDOR_ACREEDOR.xlsx',
  mode: 'ambos' | 'areaSociedad' = 'ambos'
) {
  const isSocMode = mode === 'areaSociedad';
  const secondColHeader = isSocMode ? 'Sociedad' : 'Contralor';

  const exportRows: any[] = summaries.map(s => {
    const baseRow: any = {
      'Área Responsable': s.areaResponsable,
      [secondColHeader]: isSocMode ? (s.soc || s.sociedadesList?.[0] || 'Sin Sociedad') : s.contralor,
    };
    if (!isSocMode) {
      baseRow['N° de Sociedades'] = s.numSociedades;
    }
    baseRow['Partidas Deudor'] = s.partidasDeudores;
    baseRow['Importe Total Deudor (Miles)'] = Math.round(s.importeTotalDeudor / 1000);
    baseRow['Importe Total Deudor (Pesos exactos)'] = s.importeTotalDeudor;
    baseRow['Partidas Acreedor'] = s.partidasAcreedores;
    baseRow['Importe Total Acreedor (Miles)'] = Math.round(s.importeTotalAcreedor / 1000);
    baseRow['Importe Total Acreedor (Pesos exactos)'] = s.importeTotalAcreedor;
    baseRow['Total Partidas'] = s.totalPartidas;
    const rowSaldoNeto = s.importeTotalDeudor + s.importeTotalAcreedor;
    baseRow['Saldo Neto (Miles)'] = Math.round(rowSaldoNeto / 1000);
    baseRow['Saldo Neto (Pesos exactos)'] = rowSaldoNeto;
    return baseRow;
  });

  // Add Totals row (conteo de sociedades y asociados únicos sin duplicar)
  const uniqueSocSet = new Set<string>();
  summaries.forEach(s => {
    s.sociedadesList?.forEach(soc => {
      const k = normalizeSociedadKey(soc);
      if (k) uniqueSocSet.add(k);
    });
  });
  const totalSoc = uniqueSocSet.size > 0 ? uniqueSocSet.size : summaries.reduce((acc, s) => acc + s.numSociedades, 0);
  const totalPartidasDeudores = summaries.reduce((acc, s) => acc + s.partidasDeudores, 0);
  const totalPartidasAcreedores = summaries.reduce((acc, s) => acc + s.partidasAcreedores, 0);
  const totalPartidas = totalPartidasDeudores + totalPartidasAcreedores;
  const totalImporteDeudor = summaries.reduce((acc, s) => acc + (s.importeTotalDeudor || 0), 0);
  const totalImporteAcreedor = summaries.reduce((acc, s) => acc + (s.importeTotalAcreedor || 0), 0);

  const totalRow: any = {
    'Área Responsable': 'TOTAL GENERAL',
    [secondColHeader]: isSocMode ? `${totalSoc} Sociedades` : `${summaries.length} Contralores`,
  };
  if (!isSocMode) {
    totalRow['N° de Sociedades'] = totalSoc;
  }
  totalRow['Partidas Deudor'] = totalPartidasDeudores;
  totalRow['Importe Total Deudor (Miles)'] = Math.round(totalImporteDeudor / 1000);
  totalRow['Importe Total Deudor (Pesos exactos)'] = totalImporteDeudor;
  totalRow['Partidas Acreedor'] = totalPartidasAcreedores;
  totalRow['Importe Total Acreedor (Miles)'] = Math.round(totalImporteAcreedor / 1000);
  totalRow['Importe Total Acreedor (Pesos exactos)'] = totalImporteAcreedor;
  totalRow['Total Partidas'] = totalPartidas;
  const totalSaldoNeto = totalImporteDeudor + totalImporteAcreedor;
  totalRow['Saldo Neto (Miles)'] = Math.round(totalSaldoNeto / 1000);
  totalRow['Saldo Neto (Pesos exactos)'] = totalSaldoNeto;

  exportRows.push(totalRow);

  const worksheet = XLSX.utils.json_to_sheet(exportRows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, isSocMode ? 'Sociedades Deudor Acreedor' : 'Contralores Soc y Cartera');
  XLSX.writeFile(workbook, fileName);
}

/**
 * Exports all database records of a specific associate (or filtered list of associates).
 * If the records were uploaded from an Excel file, rawExcelRow is preserved and exported 100% verbatim.
 */
export function exportAsociadoRecordsToExcel(
  records: import('../types').AsociadoRecord[],
  fileName: string = 'BASE_DATOS_ASOCIADO.xlsx',
  asociadoIdentificador?: string
) {
  if (!records || records.length === 0) return;

  const exportRows = records.map((r, idx) => {
    // If raw Excel row exists from user's upload, use it to preserve all original columns
    if (r.rawExcelRow && typeof r.rawExcelRow === 'object') {
      return { ...r.rawExcelRow };
    }

    // Otherwise, construct comprehensive data row
    const socFull = formatSociedadWithNombre(r.soc, r.nombreSociedad);
    const impVal = r.saldo !== undefined 
      ? r.saldo 
      : ((r.saldoMenor90 || 0) + (r.saldoMayor90 || 0));
    const partVal = r.partidas !== undefined 
      ? r.partidas 
      : ((r.partidasMenor90 || 0) + (r.partidasMayor90 || 0));

    return {
      '#': idx + 1,
      'No. asoc.': r.noAsoc,
      'Nombre Asociado': r.nombreAsociado || `Asociado ${r.noAsoc}`,
      'Sociedad': socFull,
      'Nombre Sociedad': r.nombreSociedad || '',
      'TIPO': r.tipo,
      'Contralor': r.contralor || r.responsable || '',
      'Área Responsable': r.areaResponsable || '',
      'Importe / Saldo (Miles)': Math.round(impVal / 1000),
      'Importe / Saldo (Pesos exactos)': impVal,
      'Partidas': partVal,
      'Periodo': r.periodo || '',
      'Ejercicio': r.ejercicio || 2026,
      'Promedio Final': r.promedioFinal || ''
    };
  });

  const worksheet = XLSX.utils.json_to_sheet(exportRows);
  const workbook = XLSX.utils.book_new();
  const safeSheetName = asociadoIdentificador 
    ? `Asoc_${String(asociadoIdentificador).replace(/[^a-zA-Z0-9]/g, '_').substring(0, 25)}`
    : 'Base Datos Asociado';
  XLSX.utils.book_append_sheet(workbook, worksheet, safeSheetName);
  XLSX.writeFile(workbook, fileName);
}

export function computeAreaAntiguedadSummary(
  records: import('../types').AsociadoRecord[]
): import('../types').AreaAntiguedadSummary[] {
  const map = new Map<
    string,
    {
      areaResponsable: string;
      contralorNoSocMap: Map<string, number>;
      sociedadesSet: Set<string>;
      asociadosSet: Set<string>;
      partidasMenor90: number;
      saldoMenor90: number;
      partidasMayor90: number;
      saldoMayor90: number;
      kpiSum: number;
      kpiCount: number;
    }
  >();

  for (const r of records) {
    const area = String(r.areaResponsable || 'Sin Área').trim();
    const contralor = String(r.contralor || r.responsable || 'Sin Contralor').replace(/\s+/g, ' ').trim();
    if (!map.has(area)) {
      map.set(area, {
        areaResponsable: area,
        contralorNoSocMap: new Map<string, number>(),
        sociedadesSet: new Set<string>(),
        asociadosSet: new Set<string>(),
        partidasMenor90: 0,
        saldoMenor90: 0,
        partidasMayor90: 0,
        saldoMayor90: 0,
        kpiSum: 0,
        kpiCount: 0
      });
    }

    const group = map.get(area)!;
    if (typeof r.noSociedades === 'number' && r.noSociedades > 0 && !group.contralorNoSocMap.has(contralor)) {
      group.contralorNoSocMap.set(contralor, r.noSociedades);
    }
    if (r.soc) {
      const sKey = normalizeSociedadKey(r.soc);
      if (sKey) group.sociedadesSet.add(sKey);
    }
    const asocKey = normalizeAsociadoKey(r.noAsoc, r.nombreAsociado);
    if (asocKey) group.asociadosSet.add(asocKey);

    group.partidasMenor90 += r.partidasMenor90 || 0;
    group.saldoMenor90 += r.saldoMenor90 || 0;
    group.partidasMayor90 += r.partidasMayor90 || 0;
    group.saldoMayor90 += r.saldoMayor90 || 0;

    const kpiVal = typeof r.promedioFinal === 'number' && !isNaN(r.promedioFinal)
      ? r.promedioFinal
      : Number(r.promedioFinal) || 0;
    const hasProm = r.hasPromedioFinal !== false && typeof r.promedioFinal === 'number' && !isNaN(r.promedioFinal);
    if (hasProm && kpiVal >= 0) {
      group.kpiSum += kpiVal;
      group.kpiCount += 1;
    }
  }

  const result: import('../types').AreaAntiguedadSummary[] = [];

  map.forEach((val, key) => {
    const totalPartidas = val.partidasMenor90 + val.partidasMayor90;
    const totalImporte = val.saldoMenor90 + val.saldoMayor90;
    const kpiProm = val.kpiCount > 0 ? roundKpiToOneDecimal(val.kpiSum / val.kpiCount) : 0;
    const numAsociados = val.asociadosSet.size > 0 ? val.asociadosSet.size : totalPartidas;
    const numSociedades = val.contralorNoSocMap.size > 0
      ? Array.from(val.contralorNoSocMap.values()).reduce((sum, n) => sum + n, 0)
      : (val.sociedadesSet.size || 1);

    result.push({
      id: key,
      areaResponsable: val.areaResponsable,
      numSociedades,
      sociedadesList: Array.from(val.sociedadesSet),
      numAsociados,
      asociadosList: Array.from(val.asociadosSet),
      partidasMenor90: val.partidasMenor90,
      importeTotalMenor90: val.saldoMenor90,
      partidasMayor90: val.partidasMayor90,
      importeTotalMayor90: val.saldoMayor90,
      totalPartidas,
      totalImporte,
      kpiProm
    });
  });

  // Sort from lowest to highest according to KPI (ascending)
  result.sort((a, b) => (a.kpiProm || 0) - (b.kpiProm || 0));

  return result;
}

export function exportAreaAntiguedadToExcel(
  summaries: import('../types').AreaAntiguedadSummary[],
  fileName = 'EVALUACION_AREAS_ANTIGUEDAD_PARTIDAS.xlsx'
) {
  const exportRows: any[] = summaries.map(s => ({
    'Área Responsable': s.areaResponsable,
    'KPI Promedio': s.kpiProm !== undefined ? s.kpiProm : '-',
    'NO SOCIEDADES': s.numSociedades,
    'No. Partidas <90 días': s.partidasMenor90,
    'Importe Total <90 días (Miles de pesos)': Math.round(s.importeTotalMenor90 / 1000),
    'No. Partidas >90 días': s.partidasMayor90,
    'Importe Total >90 días (Miles de pesos)': Math.round(s.importeTotalMayor90 / 1000),
    'Importe Total <90 días (Pesos exactos)': s.importeTotalMenor90,
    'Importe Total >90 días (Pesos exactos)': s.importeTotalMayor90
  }));

  // Add Totals row (conteo de sociedades únicas)
  const uniqueSocSet = new Set<string>();
  summaries.forEach(s => {
    s.sociedadesList?.forEach(soc => {
      const k = normalizeSociedadKey(soc);
      if (k) uniqueSocSet.add(k);
    });
  });
  const totalSoc = uniqueSocSet.size > 0 ? uniqueSocSet.size : summaries.reduce((acc, s) => acc + s.numSociedades, 0);
  const totalPartidasMenor = summaries.reduce((acc, s) => acc + s.partidasMenor90, 0);
  const totalSaldoMenor = summaries.reduce((acc, s) => acc + s.importeTotalMenor90, 0);
  const totalPartidasMayor = summaries.reduce((acc, s) => acc + s.partidasMayor90, 0);
  const totalSaldoMayor = summaries.reduce((acc, s) => acc + s.importeTotalMayor90, 0);
  const kpiItems = summaries.filter(s => typeof s.kpiProm === 'number' && !isNaN(s.kpiProm));
  const avgKpi = kpiItems.length > 0 
    ? Number((kpiItems.reduce((acc, s) => acc + (s.kpiProm || 0) * (s.totalPartidas || 1), 0) / kpiItems.reduce((acc, s) => acc + (s.totalPartidas || 1), 0)).toFixed(1))
    : '-';

  exportRows.push({
    'Área Responsable': 'TOTAL GENERAL',
    'KPI Promedio': avgKpi,
    'NO SOCIEDADES': totalSoc,
    'No. Partidas <90 días': totalPartidasMenor,
    'Importe Total <90 días (Miles de pesos)': Math.round(totalSaldoMenor / 1000),
    'No. Partidas >90 días': totalPartidasMayor,
    'Importe Total >90 días (Miles de pesos)': Math.round(totalSaldoMayor / 1000),
    'Importe Total <90 días (Pesos exactos)': totalSaldoMenor,
    'Importe Total >90 días (Pesos exactos)': totalSaldoMayor
  });

  const worksheet = XLSX.utils.json_to_sheet(exportRows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Antigüedad Partidas y Saldos');
  XLSX.writeFile(workbook, fileName);
}

export function downloadAsociadosTemplate() {
  const sampleTemplateRows = [
    {
      'Contralor': 'Lic. Marcela Domínguez Rivas',
      'Soc': '1000 - DISTRIBUIDORA LIVERPOOL',
      'No. asoc.': 108421,
      'SALDO': 1505900.50,
      'Partidas': 42,
      'Área Responsable': 'Operaciones y Ventas Tiendas',
      'Promedio Final': 95.5,
      'TIPO': 'Deudor',
      'Periodo': 'P06 - Junio 2026',
      'Partidas Menor 90 días': 38,
      'Saldo Menor 90 días': 1420500.50,
      'Partidas Mayor 90 días': 4,
      'Importe Total >90 días': 85400.00
    },
    {
      'Contralor': 'Lic. Marcela Domínguez Rivas',
      'Soc': '1010 - SUBURBIA S. DE R.L.',
      'No. asoc.': 108422,
      'SALDO': 932400.00,
      'Partidas': 27,
      'Área Responsable': 'Operaciones y Ventas Tiendas',
      'Promedio Final': 92.8,
      'TIPO': 'Acreedor',
      'Periodo': 'P06 - Junio 2026',
      'Partidas Menor 90 días': 25,
      'Saldo Menor 90 días': 890300.00,
      'Partidas Mayor 90 días': 2,
      'Importe Total >90 días': 42100.00
    },
    {
      'Contralor': 'Ing. Roberto Garza Treviño',
      'Soc': '1020 - CENTROS COMERCIALES GALERIAS',
      'No. asoc.': 108530,
      'SALDO': 2315000.00,
      'Partidas': 49,
      'Área Responsable': 'Logística y Cadena de Suministro',
      'Promedio Final': 89.4,
      'TIPO': 'Deudor',
      'Periodo': 'P06 - Junio 2026',
      'Partidas Menor 90 días': 42,
      'Saldo Menor 90 días': 2150000.00,
      'Partidas Mayor 90 días': 7,
      'Importe Total >90 días': 165000.00
    },
    {
      'Contralor': 'C.P. Enrique Muñoz Salazar',
      'Soc': '1040 - BANCO LIVERPOOL S.A.',
      'No. asoc.': 108645,
      'SALDO': 4230701.00,
      'Partidas': 69,
      'Área Responsable': 'Crédito y Servicios Financieros',
      'Promedio Final': 94.0,
      'TIPO': 'Deudor',
      'Periodo': 'P06 - Junio 2026',
      'Partidas Menor 90 días': 60,
      'Saldo Menor 90 días': 3890200.75,
      'Partidas Mayor 90 días': 9,
      'Importe Total >90 días': 340500.25
    },
    {
      'Contralor': 'Ing. Jorge Ramírez Villalobos',
      'Soc': '1030 - SERVICIOS ADMINISTRATIVOS LIVERPOOL',
      'No. asoc.': 108712,
      'SALDO': 755120.00,
      'Partidas': 19,
      'Área Responsable': 'Tecnología, Sistemas y Omnicanalidad',
      'Promedio Final': 97.2,
      'TIPO': 'Acreedor',
      'Periodo': 'P06 - Junio 2026',
      'Partidas Menor 90 días': 18,
      'Saldo Menor 90 días': 740120.00,
      'Partidas Mayor 90 días': 1,
      'Importe Total >90 días': 15000.00
    }
  ];

  const worksheet = XLSX.utils.json_to_sheet(sampleTemplateRows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Plantilla Asociados');
  XLSX.writeFile(workbook, 'PLANTILLA_EVALUACION_ASOCIADOS_LIVERPOOL.xlsx');
}

export function computeContralorGeneralSummary(
  records: import('../types').AsociadoRecord[],
  groupBy: 'contralor' | 'area' = 'contralor'
): import('../types').ContralorGeneralSummary[] {
  const map = new Map<
    string,
    {
      contralor: string;
      explicitNoSociedades?: number;
      contralorNoSocMap: Map<string, number>;
      sociedadesSet: Set<string>;
      asociadosSet: Set<string>;
      asociadosCount: number;
      totalImporte: number;
      totalPartidas: number;
      kpiSum: number;
      kpiCount: number;
      recordsCount: number;
      areasSet: Set<string>;
    }
  >();

  for (const r of records) {
    const contralorName = String(r.contralor || r.responsable || 'Sin Contralor').replace(/\s+/g, ' ').trim();
    const key = groupBy === 'area'
      ? String(r.areaResponsable || 'Sin Área').trim()
      : contralorName;

    if (!map.has(key)) {
      map.set(key, {
        contralor: key,
        explicitNoSociedades: undefined,
        contralorNoSocMap: new Map<string, number>(),
        sociedadesSet: new Set<string>(),
        asociadosSet: new Set<string>(),
        asociadosCount: 0,
        totalImporte: 0,
        totalPartidas: 0,
        kpiSum: 0,
        kpiCount: 0,
        recordsCount: 0,
        areasSet: new Set<string>()
      });
    }

    const group = map.get(key)!;
    group.recordsCount += 1;
    if (typeof r.noSociedades === 'number' && r.noSociedades > 0) {
      if (group.explicitNoSociedades === undefined) {
        group.explicitNoSociedades = r.noSociedades;
      }
      if (!group.contralorNoSocMap.has(contralorName)) {
        group.contralorNoSocMap.set(contralorName, r.noSociedades);
      }
    }
    if (r.soc) {
      const sKey = normalizeSociedadKey(r.soc);
      if (sKey) group.sociedadesSet.add(sKey);
    }

    // 1. Número de asociados: contados de la columna 'No. asoc.' (conteo único)
    const asocKey = normalizeAsociadoKey(r.noAsoc, r.nombreAsociado);
    if (asocKey) {
      group.asociadosSet.add(asocKey);
      group.asociadosCount += 1;
    }

    if (r.areaResponsable) {
      group.areasSet.add(r.areaResponsable);
    }

    // 2. Importe: de la columna SALDO
    let imp = 0;
    if (r.saldo !== undefined && !isNaN(Number(r.saldo))) {
      imp = Number(r.saldo);
    } else if (r.importe !== undefined && !isNaN(Number(r.importe))) {
      imp = Number(r.importe);
    } else {
      imp = (Number(r.saldoMenor90) || 0) + (Number(r.saldoMayor90) || 0);
    }

    // 3. Partidas: de la columna Partidas
    let part = 0;
    if (r.partidas !== undefined && !isNaN(Number(r.partidas))) {
      part = Number(r.partidas);
    } else if ((r.partidasMenor90 !== undefined && r.partidasMenor90 !== 0) || (r.partidasMayor90 !== undefined && r.partidasMayor90 !== 0)) {
      part = (Number(r.partidasMenor90) || 0) + (Number(r.partidasMayor90) || 0);
    } else {
      part = 1; // Default a 1 partida por registro si no está especificado
    }

    group.totalPartidas += part;
    group.totalImporte += imp;

    const kpiVal = typeof r.promedioFinal === 'number' && !isNaN(r.promedioFinal)
      ? r.promedioFinal
      : Number(r.promedioFinal) || 0;
    const hasProm = r.hasPromedioFinal !== false && typeof r.promedioFinal === 'number' && !isNaN(r.promedioFinal);
    if (hasProm && kpiVal >= 0) {
      group.kpiSum += kpiVal;
      group.kpiCount += 1;
    }
  }

  const result: import('../types').ContralorGeneralSummary[] = [];

  map.forEach((val, key) => {
    const kpiProm = val.kpiCount > 0 ? roundKpiToOneDecimal(val.kpiSum / val.kpiCount) : 0;
    // Toma el valor de No. Sociedades de la primera fila del contralor si está disponible
    const numSociedades = groupBy === 'area'
      ? (val.contralorNoSocMap.size > 0
          ? Array.from(val.contralorNoSocMap.values()).reduce((sum, n) => sum + n, 0)
          : val.sociedadesSet.size)
      : (val.explicitNoSociedades ?? val.sociedadesSet.size);
    const numAsociados = val.asociadosSet.size > 0 ? val.asociadosSet.size : val.recordsCount;

    result.push({
      id: key,
      contralor: val.contralor,
      numSociedades,
      sociedadesList: Array.from(val.sociedadesSet),
      numAsociados,
      asociadosList: Array.from(val.asociadosSet).map(String),
      importe: val.totalImporte,
      partidas: val.totalPartidas,
      kpiProm,
      recordsCount: val.recordsCount,
      areasList: Array.from(val.areasSet)
    });
  });

  result.sort((a, b) => b.importe - a.importe);
  return result;
}

export function computeContralorAntiguedadSummary(
  records: import('../types').AsociadoRecord[],
  groupBy: 'contralor' | 'area' = 'contralor'
): import('../types').ContralorAntiguedadSummary[] {
  const map = new Map<
    string,
    {
      contralor: string;
      explicitNoSociedades?: number;
      contralorNoSocMap: Map<string, number>;
      sociedadesSet: Set<string>;
      asociadosSet: Set<string>;
      asociadosCount: number;
      sociedadesMenor90Set: Set<string>;
      sociedadesMayor90Set: Set<string>;
      asociadosMenor90Set: Set<string>;
      asociadosMayor90Set: Set<string>;
      asociadosMenor90Count: number;
      asociadosMayor90Count: number;
      partidasMenor90: number;
      saldoMenor90: number;
      partidasMayor90: number;
      saldoMayor90: number;
      recordsCount: number;
      areasSet: Set<string>;
    }
  >();

  for (const r of records) {
    const contralorName = String(r.contralor || r.responsable || 'Sin Contralor').replace(/\s+/g, ' ').trim();
    const key = groupBy === 'area'
      ? String(r.areaResponsable || 'Sin Área').trim()
      : contralorName;

    if (!map.has(key)) {
      map.set(key, {
        contralor: key,
        explicitNoSociedades: undefined,
        contralorNoSocMap: new Map<string, number>(),
        sociedadesSet: new Set<string>(),
        asociadosSet: new Set<string>(),
        asociadosCount: 0,
        sociedadesMenor90Set: new Set<string>(),
        sociedadesMayor90Set: new Set<string>(),
        asociadosMenor90Set: new Set<string>(),
        asociadosMayor90Set: new Set<string>(),
        asociadosMenor90Count: 0,
        asociadosMayor90Count: 0,
        partidasMenor90: 0,
        saldoMenor90: 0,
        partidasMayor90: 0,
        saldoMayor90: 0,
        recordsCount: 0,
        areasSet: new Set<string>()
      });
    }

    const group = map.get(key)!;
    group.recordsCount += 1;
    if (typeof r.noSociedades === 'number' && r.noSociedades > 0) {
      if (group.explicitNoSociedades === undefined) {
        group.explicitNoSociedades = r.noSociedades;
      }
      if (!group.contralorNoSocMap.has(contralorName)) {
        group.contralorNoSocMap.set(contralorName, r.noSociedades);
      }
    }
    const socKey = normalizeSociedadKey(r.soc);
    if (socKey) group.sociedadesSet.add(socKey);

    // Contar de columna 'No. asoc.' (conteo único)
    const asocKey = normalizeAsociadoKey(r.noAsoc, r.nombreAsociado);
    if (asocKey) {
      group.asociadosSet.add(asocKey);
      group.asociadosCount += 1;
    }
    if (r.areaResponsable) group.areasSet.add(r.areaResponsable);

    let partMenor = Number(r.partidasMenor90) || 0;
    let salMenor = Number(r.saldoMenor90) || 0;
    let partMayor = Number(r.partidasMayor90) || 0;
    let salMayor = Number(r.saldoMayor90) || 0;

    // Si no venían columnas de antigüedad separadas, pero sí SALDO y Partidas:
    if (partMenor === 0 && salMenor === 0 && partMayor === 0 && salMayor === 0) {
      if (r.saldo !== undefined && !isNaN(Number(r.saldo))) {
        salMenor = Number(r.saldo);
      }
      if (r.partidas !== undefined && !isNaN(Number(r.partidas))) {
        partMenor = Number(r.partidas);
      } else {
        partMenor = 1;
      }
    }

    group.partidasMenor90 += partMenor;
    group.saldoMenor90 += salMenor;
    group.partidasMayor90 += partMayor;
    group.saldoMayor90 += salMayor;

    if (partMenor > 0 || salMenor !== 0) {
      if (socKey) group.sociedadesMenor90Set.add(socKey);
      if (asocKey) {
        group.asociadosMenor90Set.add(asocKey);
        group.asociadosMenor90Count += 1;
      }
    }

    if (partMayor > 0 || salMayor !== 0) {
      if (socKey) group.sociedadesMayor90Set.add(socKey);
      if (asocKey) {
        group.asociadosMayor90Set.add(asocKey);
        group.asociadosMayor90Count += 1;
      }
    }
  }

  const result: import('../types').ContralorAntiguedadSummary[] = [];

  map.forEach((val, key) => {
    const numSociedades = groupBy === 'area'
      ? (val.contralorNoSocMap.size > 0
          ? Array.from(val.contralorNoSocMap.values()).reduce((sum, n) => sum + n, 0)
          : val.sociedadesSet.size)
      : (val.explicitNoSociedades ?? val.sociedadesSet.size);
    const numAsociados = val.asociadosSet.size > 0 ? val.asociadosSet.size : val.recordsCount;
    const asocMenorCount = val.asociadosMenor90Set.size > 0 
      ? val.asociadosMenor90Set.size 
      : (val.partidasMenor90 > 0 || val.saldoMenor90 !== 0 ? numAsociados : 0);
    const asocMayorCount = val.asociadosMayor90Set.size > 0 
      ? val.asociadosMayor90Set.size 
      : (val.partidasMayor90 > 0 || val.saldoMayor90 !== 0 ? numAsociados : 0);

    result.push({
      id: key,
      contralor: val.contralor,
      numSociedades,
      sociedadesList: Array.from(val.sociedadesSet),
      numAsociados,
      asociadosList: Array.from(val.asociadosSet).map(String),
      partidasMenor90: val.partidasMenor90,
      saldoMenor90: val.saldoMenor90,
      partidasMayor90: val.partidasMayor90,
      saldoMayor90: val.saldoMayor90,
      sociedadesMenor90List: Array.from(val.sociedadesMenor90Set),
      sociedadesMayor90List: Array.from(val.sociedadesMayor90Set),
      asociadosMenor90Count: asocMenorCount,
      asociadosMayor90Count: asocMayorCount,
      asociadosMenor90List: Array.from(val.asociadosMenor90Set).map(String),
      asociadosMayor90List: Array.from(val.asociadosMayor90Set).map(String),
      totalPartidas: val.partidasMenor90 + val.partidasMayor90,
      totalImporte: val.saldoMenor90 + val.saldoMayor90,
      recordsCount: val.recordsCount,
      areasList: Array.from(val.areasSet)
    });
  });

  result.sort((a, b) => b.totalImporte - a.totalImporte);
  return result;
}

export function exportContralorGeneralToExcel(
  summaries: import('../types').ContralorGeneralSummary[],
  fileName = 'EVALUACION_CONTRALORES_CONSOLIDADO.xlsx'
) {
  const exportRows: any[] = summaries.map(s => ({
    'Contralor': s.contralor,
    'KPI Promedio': s.kpiProm !== undefined ? s.kpiProm : '-',
    'N° Sociedades': s.numSociedades,
    'N° Asociados': s.numAsociados,
    'Importe (Miles de pesos)': Math.round(s.importe / 1000),
    'Importe (Pesos exactos)': s.importe,
    'Partidas': s.partidas
  }));

  // Totales (conteo único de sociedades y asociados)
  const uniqueSocSet = new Set<string>();
  const uniqueAsocSet = new Set<string>();
  summaries.forEach(s => {
    s.sociedadesList?.forEach(soc => {
      const k = normalizeSociedadKey(soc);
      if (k) uniqueSocSet.add(k);
    });
    s.asociadosList?.forEach(asoc => {
      const k = normalizeAsociadoKey(asoc);
      if (k) uniqueAsocSet.add(k);
    });
  });
  const totalSoc = uniqueSocSet.size > 0 ? uniqueSocSet.size : summaries.reduce((acc, s) => acc + s.numSociedades, 0);
  const totalAsoc = uniqueAsocSet.size > 0 ? uniqueAsocSet.size : summaries.reduce((acc, s) => acc + s.numAsociados, 0);
  const totalImp = summaries.reduce((acc, s) => acc + s.importe, 0);
  const totalPart = summaries.reduce((acc, s) => acc + s.partidas, 0);
  const kpiItems = summaries.filter(s => typeof s.kpiProm === 'number' && !isNaN(s.kpiProm));
  const avgKpi = kpiItems.length > 0 
    ? Number((kpiItems.reduce((acc, s) => acc + (s.kpiProm || 0) * (s.partidas || 1), 0) / kpiItems.reduce((acc, s) => acc + (s.partidas || 1), 0)).toFixed(1))
    : '-';

  exportRows.push({
    'Contralor': 'TOTAL GENERAL',
    'KPI Promedio': avgKpi,
    'N° Sociedades': totalSoc,
    'N° Asociados': totalAsoc,
    'Importe (Miles de pesos)': Math.round(totalImp / 1000),
    'Importe (Pesos exactos)': totalImp,
    'Partidas': totalPart
  });

  const worksheet = XLSX.utils.json_to_sheet(exportRows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Contralores General');
  XLSX.writeFile(workbook, fileName);
}

export function exportContralorAntiguedadToExcel(
  summaries: import('../types').ContralorAntiguedadSummary[],
  agingFilter: 'menor90' | 'mayor90',
  fileName = 'EVALUACION_CONTRALORES_ANTIGUEDAD.xlsx'
) {
  const isMenor = agingFilter === 'menor90';
  const filterLabel = isMenor ? 'Menor a 90 días' : 'Mayor a 90 días';

  const exportRows: any[] = summaries.map(s => {
    const socCount = isMenor ? (s.sociedadesMenor90List.length || s.numSociedades) : (s.sociedadesMayor90List.length || s.numSociedades);
    const asocCount = isMenor ? s.asociadosMenor90Count : s.asociadosMayor90Count;
    const imp = isMenor ? s.saldoMenor90 : s.saldoMayor90;
    const part = isMenor ? s.partidasMenor90 : s.partidasMayor90;

    return {
      'CONTRALOR': s.contralor,
      'SOCIEDADES': socCount,
      'ASOCIADOS': asocCount,
      'IMPORTE (Miles de pesos)': Math.round(imp / 1000),
      'IMPORTE (Pesos exactos)': imp,
      'PARTIDAS': part,
      'FILTRO ANTIGÜEDAD': filterLabel
    };
  });

  // Totales (conteo único de sociedades y asociados)
  const uniqueSocSet = new Set<string>();
  const uniqueAsocSet = new Set<string>();
  summaries.forEach(s => {
    const socs = isMenor 
      ? (s.sociedadesMenor90List.length > 0 ? s.sociedadesMenor90List : s.sociedadesList)
      : (s.sociedadesMayor90List.length > 0 ? s.sociedadesMayor90List : s.sociedadesList);
    socs.forEach(soc => {
      const k = normalizeSociedadKey(soc);
      if (k) uniqueSocSet.add(k);
    });

    const asocs = isMenor ? s.asociadosMenor90List : s.asociadosMayor90List;
    asocs?.forEach(asoc => {
      const k = normalizeAsociadoKey(asoc);
      if (k) uniqueAsocSet.add(k);
    });
  });
  const totalSoc = uniqueSocSet.size > 0 ? uniqueSocSet.size : summaries.reduce((acc, s) => acc + (isMenor ? (s.sociedadesMenor90List.length || s.numSociedades) : (s.sociedadesMayor90List.length || s.numSociedades)), 0);
  const totalAsoc = uniqueAsocSet.size > 0 ? uniqueAsocSet.size : summaries.reduce((acc, s) => acc + (isMenor ? s.asociadosMenor90Count : s.asociadosMayor90Count), 0);
  const totalImp = summaries.reduce((acc, s) => acc + (isMenor ? s.saldoMenor90 : s.saldoMayor90), 0);
  const totalPart = summaries.reduce((acc, s) => acc + (isMenor ? s.partidasMenor90 : s.partidasMayor90), 0);

  exportRows.push({
    'CONTRALOR': 'TOTAL GENERAL',
    'SOCIEDADES': totalSoc,
    'ASOCIADOS': totalAsoc,
    'IMPORTE (Miles de pesos)': Math.round(totalImp / 1000),
    'IMPORTE (Pesos exactos)': totalImp,
    'PARTIDAS': totalPart,
    'FILTRO ANTIGÜEDAD': filterLabel
  });

  const worksheet = XLSX.utils.json_to_sheet(exportRows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, `Contralores ${isMenor ? '<90d' : '>90d'}`);
  XLSX.writeFile(workbook, fileName);
}

export function getQuarterFilterOptions(
  records: import('../types').AsociadoRecord[] = [],
  metricType: 'kpi' | 'importe' = 'kpi',
  agingFilter: 'all' | 'menor90' | 'mayor90' = 'all'
): { value: string; label: string; badge: string; hasData: boolean }[] {
  const quarters: { value: 'Q1' | 'Q2' | 'Q3' | 'Q4'; label: string }[] = [
    { value: 'Q1', label: 'Q1 • Primer Trimestre' },
    { value: 'Q2', label: 'Q2 • Segundo Trimestre' },
    { value: 'Q3', label: 'Q3 • Tercer Trimestre' },
    { value: 'Q4', label: 'Q4 • Cuarto Trimestre' }
  ];

  const fmtMiles = (n: number) => {
    const thousands = Math.round(n / 1000);
    const isNeg = thousands < 0;
    const formatted = `$${Math.abs(thousands).toLocaleString('es-MX')}k`;
    return isNeg ? `(${formatted})` : formatted;
  };

  return quarters.map(qItem => {
    const q = qItem.value;
    const qKey = q.toLowerCase() as 'q1' | 'q2' | 'q3' | 'q4';

    let kpiSum = 0;
    let kpiCount = 0;
    let importeSum = 0;
    let recordCount = 0;

    for (const r of records) {
      const recQ = getQuarterFromRecord(r) || r.quarter;
      const directQVal = r[qKey];
      const hasDirectQ = typeof directQVal === 'number' && !isNaN(directQVal) && directQVal >= 0;
      const isRecordInQ = recQ === q;

      if (isRecordInQ || hasDirectQ) {
        recordCount++;
        const hasProm = r.hasPromedioFinal !== false && typeof r.promedioFinal === 'number' && !isNaN(r.promedioFinal);
        const kpiVal = hasDirectQ
          ? directQVal
          : (hasProm ? r.promedioFinal : null);

        if (kpiVal !== null && kpiVal >= 0) {
          kpiSum += kpiVal;
          kpiCount++;
        }

        if (isRecordInQ) {
          if (agingFilter === 'menor90') {
            importeSum += r.saldoMenor90 || 0;
          } else if (agingFilter === 'mayor90') {
            importeSum += r.saldoMayor90 || 0;
          } else {
            const s = (r.saldoMenor90 || 0) + (r.saldoMayor90 || 0);
            importeSum += s !== 0 ? s : (r.saldo ?? r.importeTotal ?? 0);
          }
        }
      }
    }

    const hasData = recordCount > 0;
    if (!hasData) {
      return {
        value: q,
        label: qItem.label,
        badge: 'Sin datos',
        hasData: false
      };
    }

    const avgKpi = kpiCount > 0 ? (kpiSum / kpiCount).toFixed(1) : '0.0';
    const badge = metricType === 'importe'
      ? `${fmtMiles(importeSum)} • KPI ${avgKpi}`
      : `KPI: ${avgKpi}`;

    return {
      value: q,
      label: qItem.label,
      badge,
      hasData: true
    };
  });
}



