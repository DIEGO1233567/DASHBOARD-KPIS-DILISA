import * as XLSX from 'xlsx';
import { 
  ResumenAntiguedadRow, 
  Tablero1ContralorRow, 
  SociedadMayor90Row, 
  DetalleCuentaMayorRow,
  RawCuentasMayorRecord,
  ColumnMappingConfig
} from '../types';
import { formatAccountingString, formatPartidasString, cleanSociedadValue } from '../components/FormattedAmount';

/**
 * Standardize text for loose column matching (removes accents, trim, lowercase)
 */
function normalizeHeader(str: any): string {
  if (typeof str !== 'string') return '';
  return str
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

/**
 * Normalize Antigüedad strings to buckets:
 * - 'menor90': Menor a 90 días (<90)
 * - 'menor120': Menor a 120 días (91-120)
 * - 'menor180': Menor a 180 días (121-180)
 * - 'mayor180': Mayor a 180 días (>180)
 */
export function normalizeAntiguedadBucket(val: any): 'menor90' | 'menor120' | 'menor180' | 'mayor180' {
  if (val === undefined || val === null) return 'menor90';

  // Numeric check if given directly as number of days
  if (typeof val === 'number') {
    if (val <= 90) return 'menor90';
    if (val <= 120) return 'menor120';
    if (val <= 180) return 'menor180';
    return 'mayor180';
  }

  const str = String(val).trim();
  const norm = normalizeHeader(str);

  // 1. Check for > 180 days
  if (
    norm.includes('181') ||
    norm.includes('> 180') ||
    norm.includes('>180') ||
    norm.includes('+180') ||
    norm.includes('+ 180') ||
    (norm.includes('180') && (
      norm.includes('mayor') || 
      norm.includes('>') || 
      norm.includes('mas') || 
      norm.includes('+') ||
      norm.includes('adelante') ||
      norm.includes('superior')
    ))
  ) {
    return 'mayor180';
  }

  // 2. Check for 121 to 180 days (menor180)
  if (
    norm.includes('121') ||
    norm.includes('a 180') ||
    norm.includes('- 180') ||
    norm.includes('-180') ||
    (norm.includes('180') && (
      norm.includes('menor') || 
      norm.includes('<') || 
      norm.includes('hasta')
    ))
  ) {
    return 'menor180';
  }

  // 3. Check for 91 to 120 days (menor120)
  if (
    norm.includes('91') ||
    norm.includes('a 120') ||
    norm.includes('- 120') ||
    norm.includes('-120') ||
    (norm.includes('120') && (
      norm.includes('menor') || 
      norm.includes('<') || 
      norm.includes('hasta')
    ))
  ) {
    return 'menor120';
  }

  // 4. Check for > 90 days (generic > 90, e.g. "Mayor a 90 días", "> 90 días", ">90", "Mas de 90 días")
  if (
    norm.includes('> 90') ||
    norm.includes('>90') ||
    norm.includes('+90') ||
    norm.includes('+ 90') ||
    (norm.includes('90') && (
      norm.includes('mayor') || 
      norm.includes('>') || 
      norm.includes('mas') || 
      norm.includes('adelante') ||
      norm.includes('superior')
    ))
  ) {
    return 'menor120'; // Classifies into >90 days tramo
  }

  // 5. Check for < 90 days (corriente)
  if (
    norm.includes('< 90') ||
    norm.includes('<90') ||
    norm.includes('hasta 90') ||
    norm.includes('0 a 90') ||
    norm.includes('1 a 90') ||
    norm.includes('0-90') ||
    norm.includes('1-90') ||
    (norm.includes('90') && (
      norm.includes('menor') || 
      norm.includes('<')
    ))
  ) {
    return 'menor90';
  }

  // Numeric check if string representation of day number (e.g. "45", "90", "150")
  const num = parseInt(str.replace(/[^\d]/g, ''), 10);
  if (!isNaN(num)) {
    if (num <= 90) return 'menor90';
    if (num <= 120) return 'menor120';
    if (num <= 180) return 'menor180';
    return 'mayor180';
  }

  return 'menor90';
}

/**
 * Robust numerical parser that supports Mexican accounting formatting:
 * - Parentheses as negatives: (899,772,614) -> -899772614
 * - Bracketed negatives: [899,772,614] -> -899772614
 * - Minus signs, currency symbols ($), comma thousands separators
 * - Non-breaking spaces and empty/hyphen cells
 */
export function parseCleanNumber(val: any): number {
  if (typeof val === 'number') return isNaN(val) ? 0 : val;
  if (val === undefined || val === null) return 0;
  let str = String(val).replace(/\u00A0/g, ' ').trim();
  if (!str || str === '-' || str === '--') return 0;

  // Remove currency signs ($) or leading/trailing spaces
  str = str.replace(/[$€MXN]/gi, '').trim();

  let isNegative = false;
  if ((str.startsWith('(') && str.endsWith(')')) || (str.startsWith('[') && str.endsWith(']'))) {
    isNegative = true;
    str = str.slice(1, -1).trim();
  } else if (str.startsWith('-')) {
    isNegative = true;
    str = str.slice(1).trim();
  } else if (str.endsWith('-')) {
    // SAP standard export with trailing minus: 12345-
    isNegative = true;
    str = str.slice(0, -1).trim();
  }

  // Handle European/Latin decimal comma if comma is present without dot, e.g. "1234,56" or "1.234,56"
  if (str.includes(',') && !str.includes('.')) {
    const parts = str.split(',');
    if (parts.length === 2 && parts[1].length <= 2 && parts[0].length <= 4) {
      str = parts[0] + '.' + parts[1];
    } else {
      str = str.replace(/,/g, '');
    }
  } else if (str.includes('.') && str.includes(',')) {
    const lastDot = str.lastIndexOf('.');
    const lastComma = str.lastIndexOf(',');
    if (lastComma > lastDot) {
      str = str.replace(/\./g, '').replace(',', '.');
    } else {
      str = str.replace(/,/g, '');
    }
  } else {
    str = str.replace(/,/g, '');
  }

  const parsed = parseFloat(str);
  if (isNaN(parsed)) return 0;
  if (parsed === 0) {
    return isNegative ? -0 : 0;
  }
  return isNegative ? -Math.abs(parsed) : parsed;
}

/**
 * Parse raw rows from an Excel or JSON array into RawCuentasMayorRecord[]
 * Maps columns:
 * - Antigüedad: "Antigüedad"
 * - Área Responsable: "Área Responsable"
 * - Contralor: "Contralor"
 * - KPI: "Calificación"
 * - Sociedad: "Sociedad"
 * - Importe: "Suma Total"
 * - No de partidas: "Partidas"
 * - Cuenta: "Cuenta de Mayor"
 */
export function parseRawExcelRows(rows: any[]): RawCuentasMayorRecord[] {
  if (!rows || rows.length === 0) return [];

  // Find header keys in row object
  const sampleRow = rows[0];
  const keys = Object.keys(sampleRow);

  const findKey = (targetMatches: string[]): string | undefined => {
    // 1. Exact match first
    const exact = keys.find(k => {
      const norm = normalizeHeader(k);
      return targetMatches.some(m => norm === normalizeHeader(m));
    });
    if (exact) return exact;

    // 2. Partial match second
    return keys.find(k => {
      const norm = normalizeHeader(k);
      return targetMatches.some(m => norm.includes(normalizeHeader(m)));
    });
  };

  const sociedadKey = findKey(['sociedad', 'soc', 'company']) || 'Sociedad';
  const areaKey = findKey(['area responsable', 'area_responsable', 'area']) || 'Área Responsable';
  const contralorKey = findKey(['contralor', 'controlador', 'auditor']) || 'Contralor';
  const calificacionKey = findKey(['calificacion', 'calificación', 'kpi', 'kpi 2q', 'score']) || 'Calificación';
  const cuentaKey = findKey(['cuenta de mayor', 'cuenta_mayor', 'cuenta mayor', 'cuenta', 'cta']) || 'Cuenta de Mayor';
  const antiguedadKey = findKey(['antiguedad', 'antigüedad', 'antiquity', 'tramo']) || 'Antigüedad';
  const partidasKey = findKey(['partidas', 'suma de partidas', 'suma partidas', 'no. partidas', 'no de partidas', 'no partidas', 'num partidas', 'total partidas', 'partida', 'items']) || 'Partidas';
  const sumaTotalKey = findKey(['suma total', 'importe total', 'importe', 'monto', 'saldo', 'total importe']) || 'Suma Total';
  const anoKey = findKey(['año', 'ano', 'ejercicio', 'year']) || 'Año';
  const periodoKey = findKey(['periodo', 'trimestre', 'quarter', 'qtr', 'mes', 'period']) || 'Periodo';

  return rows.map((r, index) => {
    const rawSociedad = r[sociedadKey] !== undefined ? cleanSociedadValue(r[sociedadKey]) : `Soc ${index + 1}`;
    const rawArea = r[areaKey] !== undefined ? String(r[areaKey]).trim() : 'Comercializadora';
    const rawContralor = r[contralorKey] !== undefined ? String(r[contralorKey]).trim() : 'Sin Asignar';
    const rawCuenta = r[cuentaKey] !== undefined ? String(r[cuentaKey]).trim() : `Cta-${index + 1}`;
    const rawAntiguedad = r[antiguedadKey] !== undefined ? String(r[antiguedadKey]).trim() : 'Menor a 90 días';
    const rawAno = r[anoKey] !== undefined && r[anoKey] !== null && String(r[anoKey]).trim() !== '' 
      ? String(r[anoKey]).trim() 
      : '2024';
    const rawPeriodo = r[periodoKey] !== undefined && r[periodoKey] !== null && String(r[periodoKey]).trim() !== ''
      ? String(r[periodoKey]).trim()
      : undefined;

    // Parse numericals cleanly using accounting formatting
    const partidas = Math.round(parseCleanNumber(r[partidasKey]));
    const sumaTotal = parseCleanNumber(r[sumaTotalKey]);
    const rawCalifVal = r[calificacionKey];
    const hasCalif =
      rawCalifVal !== undefined &&
      rawCalifVal !== null &&
      String(rawCalifVal).trim() !== '' &&
      String(rawCalifVal).trim() !== '-' &&
      String(rawCalifVal).trim() !== '--';
    const calificacion: number | null = hasCalif ? parseCleanNumber(rawCalifVal) : null;

    return {
      sociedad: rawSociedad,
      areaResponsable: rawArea,
      contralor: rawContralor,
      cuentaMayor: rawCuenta,
      antiguedad: rawAntiguedad,
      partidas,
      sumaTotal,
      calificacion,
      ano: rawAno,
      periodo: rawPeriodo,
    };
  });
}

/**
 * Extracts all data directly from the sheet named "BASE" (or "base", "BASE ")
 * Automatically discovers header rows (even if there are banner/title rows at top).
 */
export function extractDataFromBaseSheet(wb: XLSX.WorkBook, requestedSheetName?: string): {
  records: RawCuentasMayorRecord[];
  sheetNameUsed: string;
  allSheets: string[];
  totalRowsRead: number;
} {
  const allSheets = wb.SheetNames;
  if (!allSheets || allSheets.length === 0) {
    throw new Error('El archivo Excel no contiene hojas de cálculo.');
  }

  // 1. Prioritize requested sheet name if explicitly provided
  let chosenSheetName = '';
  if (requestedSheetName && wb.Sheets[requestedSheetName]) {
    chosenSheetName = requestedSheetName;
  }

  // 2. Prioritize exact match "BASE" (case-insensitive)
  if (!chosenSheetName) {
    const exactBase = allSheets.find(name => name.trim().toUpperCase() === 'BASE');
    if (exactBase) {
      chosenSheetName = exactBase;
    }
  }

  // 3. Match any sheet name containing "BASE" (e.g. "HOJA BASE", "BASE DE DATOS", "BASE_DATOS")
  if (!chosenSheetName) {
    const containsBase = allSheets.find(name => name.trim().toUpperCase().includes('BASE'));
    if (containsBase) {
      chosenSheetName = containsBase;
    }
  }

  // 4. If no sheet with "BASE" exists, search each sheet for target column headers
  if (!chosenSheetName) {
    for (const name of allSheets) {
      const s = wb.Sheets[name];
      const json: any[] = XLSX.utils.sheet_to_json(s);
      if (json.length > 0) {
        const keys = Object.keys(json[0]).map(k => normalizeHeader(k));
        const hasKey = (target: string) => keys.some(k => k.includes(normalizeHeader(target)));
        if (hasKey('partida') || hasKey('suma total') || hasKey('antiguedad') || hasKey('calificacion')) {
          chosenSheetName = name;
          break;
        }
      }
    }
  }

  // 5. Fallback to first sheet
  if (!chosenSheetName) {
    chosenSheetName = allSheets[0];
  }

  const sheet = wb.Sheets[chosenSheetName];
  if (!sheet) {
    throw new Error(`No se pudo leer la hoja "${chosenSheetName}".`);
  }

  // Read as 2D array to locate potential title offset before the actual column headers
  const rawRows: any[][] = XLSX.utils.sheet_to_json(sheet, { header: 1 });
  if (rawRows.length === 0) {
    throw new Error(`La hoja "${chosenSheetName}" está vacía.`);
  }

  let headerRowIdx = -1;
  const knownKeywords = ['sociedad', 'area responsable', 'contralor', 'calificacion', 'calificación', 'partidas', 'suma total', 'antiguedad', 'antigüedad', 'cuenta'];

  for (let i = 0; i < Math.min(rawRows.length, 15); i++) {
    const row = rawRows[i];
    if (Array.isArray(row)) {
      const strRow = row.map(cell => (cell !== undefined && cell !== null ? normalizeHeader(String(cell)) : ''));
      const matchCount = knownKeywords.filter(kw => strRow.some(cellStr => cellStr.includes(normalizeHeader(kw)))).length;
      if (matchCount >= 2) {
        headerRowIdx = i;
        break;
      }
    }
  }

  let jsonObjects: any[] = [];
  if (headerRowIdx !== -1) {
    const headers = rawRows[headerRowIdx].map(h => (h !== undefined && h !== null ? String(h).trim() : ''));
    for (let r = headerRowIdx + 1; r < rawRows.length; r++) {
      const rowData = rawRows[r];
      if (!rowData || (Array.isArray(rowData) && rowData.length === 0)) continue;
      // Skip completely empty rows
      if (Array.isArray(rowData) && rowData.every(c => c === undefined || c === null || String(c).trim() === '')) continue;

      const obj: Record<string, any> = {};
      headers.forEach((h, colIdx) => {
        if (h) {
          obj[h] = rowData[colIdx];
        }
      });
      jsonObjects.push(obj);
    }
  } else {
    jsonObjects = XLSX.utils.sheet_to_json(sheet);
  }

  if (jsonObjects.length === 0) {
    throw new Error(`La hoja "${chosenSheetName}" no contiene registros legibles.`);
  }

  const records = parseRawExcelRows(jsonObjects);
  return {
    records,
    sheetNameUsed: chosenSheetName,
    allSheets,
    totalRowsRead: records.length,
  };
}

export interface SheetMetadata {
  columns: string[];
  totalRows: number;
  sampleRows: Record<string, any>[];
  defaultMapping: ColumnMappingConfig;
  rawJson: any[];
}

/**
 * Official Liverpool predetermined default configuration (from image and requirements)
 */
export const OFFICIAL_PRESET_CONFIG: ColumnMappingConfig = {
  sheetName: 'BASE',
  antiguedadCol: 'Antigüedad',
  areaResponsableCol: 'Área Responsable',
  contralorCol: 'Contralor',
  calificacionCol: 'Calificación',
  sociedadCol: 'Sociedad',
  partidasCol: 'Partidas',
  sumaTotalCol: 'Suma Total',
  cuentaMayorCol: 'Cuenta de Mayor',
  anoCol: 'AÑO',
};

export const STORAGE_KEY_DEFAULT_CONFIG = 'liverpool_default_mapping_preset_v2';
export const STORAGE_KEY_AUTOPROCESS = 'liverpool_autoprocess_excel_v2';

export function getSavedPresetConfig(): ColumnMappingConfig {
  if (typeof window === 'undefined') return OFFICIAL_PRESET_CONFIG;
  try {
    const raw = localStorage.getItem(STORAGE_KEY_DEFAULT_CONFIG);
    if (raw) {
      const parsed = JSON.parse(raw);
      return { ...OFFICIAL_PRESET_CONFIG, ...parsed };
    }
  } catch (e) {
    console.error('Error reading saved preset config:', e);
  }
  return OFFICIAL_PRESET_CONFIG;
}

export function savePresetConfig(cfg: ColumnMappingConfig): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY_DEFAULT_CONFIG, JSON.stringify(cfg));
  } catch (e) {
    console.error('Error saving preset config:', e);
  }
}

export function resetPresetConfig(): ColumnMappingConfig {
  if (typeof window !== 'undefined') {
    try {
      localStorage.removeItem(STORAGE_KEY_DEFAULT_CONFIG);
    } catch (e) {
      console.error(e);
    }
  }
  return OFFICIAL_PRESET_CONFIG;
}

export function getAutoProcessPreference(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = localStorage.getItem(STORAGE_KEY_AUTOPROCESS);
    if (raw !== null) {
      return raw === 'true';
    }
  } catch (e) {
    console.error(e);
  }
  // Default to true as user requested: "cada que subo un excel tome esa hoja y esas columnas"
  return true;
}

export function saveAutoProcessPreference(val: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY_AUTOPROCESS, String(val));
  } catch (e) {
    console.error(e);
  }
}

/**
 * Checks if all 8 required columns in a mapping exist in available sheet columns
 */
export function isMappingComplete(mapping: ColumnMappingConfig, columns: string[]): boolean {
  if (!mapping || !columns || columns.length === 0) return false;
  const colKeys: (keyof Omit<ColumnMappingConfig, 'sheetName'>)[] = [
    'sociedadCol',
    'areaResponsableCol',
    'contralorCol',
    'calificacionCol',
    'cuentaMayorCol',
    'antiguedadCol',
    'partidasCol',
    'sumaTotalCol',
  ];
  const normCols = columns.map(c => normalizeHeader(c));
  return colKeys.every(k => {
    const colName = mapping[k];
    if (!colName) return false;
    const norm = normalizeHeader(colName);
    return normCols.some(c => c === norm || c.includes(norm) || norm.includes(c));
  });
}

/**
 * Inspects all sheets of a workbook, detects their columns,
 * sample rows, and generates default best-match column mappings
 * prioritizing the predetermined preset (Sheet: BASE, and the 8 official columns).
 */
export function getWorkbookSheetsInfo(
  wb: XLSX.WorkBook,
  preferredPreset?: ColumnMappingConfig
): {
  sheetNames: string[];
  recommendedSheet: string;
  sheetsData: Record<string, SheetMetadata>;
  isPresetMatch: boolean;
} {
  const sheetNames = wb.SheetNames;
  const sheetsData: Record<string, SheetMetadata> = {};
  const preset = preferredPreset || getSavedPresetConfig();

  let recommendedSheet = sheetNames[0] || '';

  // 1. Exact match for preset sheetName (e.g. "BASE")
  const exactPreset = sheetNames.find(
    s => s.trim().toUpperCase() === (preset.sheetName || 'BASE').trim().toUpperCase()
  );
  // 2. Partial match containing preset sheetName
  const containsPreset = sheetNames.find(
    s => s.trim().toUpperCase().includes((preset.sheetName || 'BASE').trim().toUpperCase())
  );
  // 3. Fallback to "BASE" if preset was something else
  const exactBase = sheetNames.find(s => s.trim().toUpperCase() === 'BASE');
  const containsBase = sheetNames.find(s => s.trim().toUpperCase().includes('BASE'));

  if (exactPreset) {
    recommendedSheet = exactPreset;
  } else if (containsPreset) {
    recommendedSheet = containsPreset;
  } else if (exactBase) {
    recommendedSheet = exactBase;
  } else if (containsBase) {
    recommendedSheet = containsBase;
  }

  for (const name of sheetNames) {
    const sheet = wb.Sheets[name];
    if (!sheet) continue;

    const rawRows: any[][] = XLSX.utils.sheet_to_json(sheet, { header: 1 });
    if (rawRows.length === 0) {
      sheetsData[name] = {
        columns: [],
        totalRows: 0,
        sampleRows: [],
        defaultMapping: {
          sheetName: name,
          sociedadCol: '',
          areaResponsableCol: '',
          contralorCol: '',
          calificacionCol: '',
          cuentaMayorCol: '',
          antiguedadCol: '',
          partidasCol: '',
          sumaTotalCol: '',
        },
        rawJson: [],
      };
      continue;
    }

    let headerRowIdx = -1;
    let maxMatchScore = 0;

    for (let i = 0; i < Math.min(rawRows.length, 25); i++) {
      const row = rawRows[i];
      if (Array.isArray(row)) {
        const strRow = row
          .filter(cell => cell !== undefined && cell !== null && String(cell).trim() !== '')
          .map(cell => normalizeHeader(String(cell)));
        
        let matchScore = 0;
        if (strRow.some(c => c.includes('sociedad') || c === 'soc' || c.startsWith('soc.') || c.includes('company') || c.includes('bukrs') || c.includes('empresa'))) matchScore++;
        if (strRow.some(c => c.includes('area') || c.includes('área') || c.includes('responsable') || c.includes('direccion') || c.includes('segmento') || c.includes('division'))) matchScore++;
        if (strRow.some(c => c.includes('contralor') || c.includes('controlador') || c.includes('controller') || c.includes('auditor'))) matchScore++;
        if (strRow.some(c => c.includes('cuenta') || c === 'cta' || c.startsWith('cta.') || c.includes('mayor') || c.includes('hkont'))) matchScore++;
        if (strRow.some(c => c.includes('antiguedad') || c.includes('antigüedad') || c.includes('tramo') || c.includes('aging') || c.includes('dias') || c.includes('días') || c.includes('vencimiento'))) matchScore++;
        if (strRow.some(c => c.includes('partida') || c.includes('items') || c.includes('document') || c.includes('conteo') || c.includes('cantidad') || c.includes('registros'))) matchScore++;
        if (strRow.some(c => c.includes('suma total') || c.includes('importe') || c.includes('saldo') || c.includes('monto') || c.includes('total') || c.includes('balance') || c.includes('dmbtr') || c.includes('wrbtr'))) matchScore++;
        if (strRow.some(c => c.includes('calificacion') || c.includes('calificación') || c.includes('kpi') || c.includes('score') || c.includes('evaluacion') || c.includes('nota'))) matchScore++;
        if (strRow.some(c => c.includes('ano') || c.includes('año') || c.includes('ejercicio') || c.includes('year') || c.includes('gjahr'))) matchScore++;
        if (strRow.some(c => c.includes('periodo') || c.includes('trimestre') || c.includes('quarter') || c.includes('mes') || c.includes('monat'))) matchScore++;

        if (matchScore > maxMatchScore) {
          maxMatchScore = matchScore;
          headerRowIdx = i;
        }
      }
    }

    // Fallback: if no multi-keyword header found, pick first row with at least 3 non-empty string cells
    if (headerRowIdx === -1 || maxMatchScore < 2) {
      for (let i = 0; i < Math.min(rawRows.length, 10); i++) {
        const row = rawRows[i];
        if (Array.isArray(row)) {
          const nonEmpty = row.filter(cell => cell !== undefined && cell !== null && String(cell).trim() !== '').length;
          if (nonEmpty >= 3) {
            headerRowIdx = i;
            break;
          }
        }
      }
    }

    let columns: string[] = [];
    let jsonObjects: any[] = [];

    if (headerRowIdx !== -1) {
      const headerCells = rawRows[headerRowIdx];
      const colMap: { colIdx: number; name: string }[] = [];
      if (Array.isArray(headerCells)) {
        headerCells.forEach((cell: any, idx: number) => {
          if (cell !== undefined && cell !== null && String(cell).trim() !== '') {
            colMap.push({ colIdx: idx, name: String(cell).trim() });
          }
        });
      }
      columns = colMap.map(c => c.name);

      for (let r = headerRowIdx + 1; r < rawRows.length; r++) {
        const rowData = rawRows[r];
        if (!rowData || !Array.isArray(rowData)) continue;
        if (rowData.every(c => c === undefined || c === null || String(c).trim() === '')) continue;

        const obj: Record<string, any> = {};
        colMap.forEach(({ colIdx, name }) => {
          obj[name] = rowData[colIdx];
        });
        jsonObjects.push(obj);
      }
    } else {
      jsonObjects = XLSX.utils.sheet_to_json(sheet);
      if (jsonObjects.length > 0) {
        columns = Object.keys(jsonObjects[0]).map(k => String(k).trim());
      }
    }

    // Auto-match best column giving absolute first priority to predetermined preset name
    const findCol = (targetMatches: string[], exactPreferred: string, defaultFallback = ''): string => {
      // 1. Exact match with preferred preset string first
      if (exactPreferred) {
        const exactPref = columns.find(col => normalizeHeader(col) === normalizeHeader(exactPreferred));
        if (exactPref) return exactPref;
      }

      // 2. Exact match with targetMatches list
      const exact = columns.find(col => {
        const norm = normalizeHeader(col);
        return targetMatches.some(m => norm === normalizeHeader(m));
      });
      if (exact) return exact;

      // 3. Partial match second
      const found = columns.find(col => {
        const norm = normalizeHeader(col);
        return targetMatches.some(m => norm.includes(normalizeHeader(m)) || normalizeHeader(m).includes(norm));
      });
      if (found) return found;

      // 4. Fallback search
      const fallbackInCols = columns.find(c => normalizeHeader(c) === normalizeHeader(defaultFallback)) ||
                             columns.find(c => normalizeHeader(c).includes(normalizeHeader(defaultFallback)));
      if (fallbackInCols) return fallbackInCols;

      return '';
    };

    const defaultMapping: ColumnMappingConfig = {
      sheetName: name,
      sociedadCol: findCol(['sociedad', 'soc', 'soc.', 'company code', 'company', 'cia', 'empresa', 'bukrs'], preset.sociedadCol, 'Sociedad'),
      areaResponsableCol: findCol(['area responsable', 'área responsable', 'area_responsable', 'area', 'área', 'direccion', 'dirección', 'segmento', 'division', 'división', 'responsable'], preset.areaResponsableCol, 'Área Responsable'),
      contralorCol: findCol(['contralor', 'controlador', 'controller', 'auditor', 'responsable'], preset.contralorCol, 'Contralor'),
      calificacionCol: findCol(['calificacion', 'calificación', 'kpi', 'kpi 2q', 'score', 'nota', 'evaluacion', 'evaluación'], preset.calificacionCol, 'Calificación'),
      cuentaMayorCol: findCol(['cuenta de mayor', 'cuenta_de_mayor', 'cuenta mayor', 'cuenta_mayor', 'cuenta', 'cta mayor', 'cta. mayor', 'cta', 'cuentas', 'hkont', 'no. cuenta'], preset.cuentaMayorCol, 'Cuenta de Mayor'),
      antiguedadCol: findCol(['antiguedad', 'antigüedad', 'antiquity', 'tramo', 'aging', 'dias', 'días', 'vencimiento', 'rango'], preset.antiguedadCol, 'Antigüedad'),
      partidasCol: findCol(['partidas', 'suma de partidas', 'suma partidas', 'no. partidas', 'no de partidas', 'no partidas', 'num partidas', 'items', 'conteo', 'documentos', 'cantidad'], preset.partidasCol, 'Partidas'),
      sumaTotalCol: findCol(['suma total', 'importe total', 'importe', 'monto', 'saldo', 'total importe', 'saldo ml', 'importe ml', 'total', 'balance', 'dmbtr', 'wrbtr'], preset.sumaTotalCol, 'Suma Total'),
      anoCol: findCol(['año', 'ano', 'ejercicio', 'year', 'gjahr'], preset.anoCol || 'Año', 'Año'),
      periodoCol: findCol(['periodo', 'trimestre', 'quarter', 'qtr', 'mes', 'monat'], preset.periodoCol || 'Periodo', 'Periodo'),
    };

    sheetsData[name] = {
      columns,
      totalRows: jsonObjects.length,
      sampleRows: jsonObjects.slice(0, 5),
      defaultMapping,
      rawJson: jsonObjects,
    };
  }

  // Choose recommended sheet: score each sheet by name match, keyword coverage, and row count
  let bestSheetScore = -1;
  for (const name of sheetNames) {
    const data = sheetsData[name];
    if (!data) continue;
    let score = 0;
    const upperName = name.trim().toUpperCase();
    const presetUpper = (preset.sheetName || 'BASE').trim().toUpperCase();
    if (upperName === presetUpper) score += 200;
    else if (upperName.includes(presetUpper)) score += 100;
    else if (upperName.includes('BASE') || upperName.includes('DATOS')) score += 80;

    // Check matched columns in defaultMapping
    const map = data.defaultMapping;
    if (map.sociedadCol) score += 20;
    if (map.sumaTotalCol) score += 20;
    if (map.antiguedadCol) score += 15;
    if (map.cuentaMayorCol) score += 15;
    if (map.partidasCol) score += 10;
    if (map.contralorCol) score += 10;
    if (map.areaResponsableCol) score += 10;

    score += Math.min(data.totalRows, 200);

    if (score > bestSheetScore) {
      bestSheetScore = score;
      recommendedSheet = name;
    }
  }

  const recMeta = sheetsData[recommendedSheet];
  const isPresetMatch = Boolean(
    recMeta &&
    recMeta.totalRows > 0 &&
    isMappingComplete(recMeta.defaultMapping, recMeta.columns) &&
    recommendedSheet.trim().toUpperCase() === (preset.sheetName || 'BASE').trim().toUpperCase()
  );

  return {
    sheetNames,
    recommendedSheet,
    sheetsData,
    isPresetMatch,
  };
}

/**
 * Clean and normalize year values from the "Año" column (e.g. 2024, "2025.0", " 2023 ")
 */
export function cleanYearValue(val: any): string {
  if (val === undefined || val === null) return '';
  if (typeof val === 'number') {
    if (isNaN(val)) return '';
    return String(Math.round(val));
  }
  const str = String(val).trim();
  if (!str || str === '-' || str === '--') return '';
  if (/^\d{4}\.0+$/.test(str)) {
    return str.slice(0, 4);
  }
  return str;
}

/**
 * Extract sorted unique year list directly from the "Año" column (r.ano) in rawRecords
 */
export function extractUniqueYearsFromRecords(records?: RawCuentasMayorRecord[]): string[] {
  if (records && records.length > 0) {
    const distinct = Array.from(
      new Set(
        records
          .map(r => cleanYearValue(r.ano))
          .filter(y => y !== '')
      )
    );
    if (distinct.length > 0) {
      return distinct.sort((a, b) => b.localeCompare(a, 'es', { numeric: true }));
    }
  }
  return ['2024'];
}

/**
 * Parses rows using an explicit user-selected ColumnMappingConfig
 */
export function parseRowsWithCustomMapping(
  rows: any[],
  mapping: ColumnMappingConfig
): RawCuentasMayorRecord[] {
  if (!rows || rows.length === 0) return [];

  // Gather all column keys present in the rows
  const keySet = new Set<string>();
  for (let i = 0; i < Math.min(rows.length, 25); i++) {
    if (rows[i] && typeof rows[i] === 'object') {
      Object.keys(rows[i]).forEach(k => keySet.add(k));
    }
  }
  const allKeys = Array.from(keySet);

  const resolveActualKey = (configuredCol: string | undefined, fallbackNames: string[]): string => {
    if (configuredCol && keySet.has(configuredCol)) {
      return configuredCol;
    }
    if (configuredCol) {
      const exactNorm = allKeys.find(k => normalizeHeader(k) === normalizeHeader(configuredCol));
      if (exactNorm) return exactNorm;
    }
    const exactFallback = allKeys.find(k => {
      const norm = normalizeHeader(k);
      return fallbackNames.some(f => norm === normalizeHeader(f));
    });
    if (exactFallback) return exactFallback;

    const partialFallback = allKeys.find(k => {
      const norm = normalizeHeader(k);
      return fallbackNames.some(f => norm.includes(normalizeHeader(f)));
    });
    if (partialFallback) return partialFallback;

    return configuredCol || '';
  };

  const socKey = resolveActualKey(mapping.sociedadCol, ['sociedad', 'soc', 'company code', 'company', 'bukrs', 'empresa', 'unidad']);
  const areaKey = resolveActualKey(mapping.areaResponsableCol, ['area responsable', 'área responsable', 'area', 'área', 'direccion', 'dirección', 'segmento', 'division']);
  const contrKey = resolveActualKey(mapping.contralorCol, ['contralor', 'controlador', 'controller', 'auditor', 'responsable']);
  const ctaKey = resolveActualKey(mapping.cuentaMayorCol, ['cuenta de mayor', 'cuenta mayor', 'cuenta', 'cta mayor', 'cta. mayor', 'cta', 'hkont', 'no. cuenta']);
  const antKey = resolveActualKey(mapping.antiguedadCol, ['antiguedad', 'antigüedad', 'tramo', 'aging', 'dias', 'días', 'vencimiento']);
  const partKey = resolveActualKey(mapping.partidasCol, ['partidas', 'no. partidas', 'no partidas', 'no de partidas', 'suma de partidas', 'suma partidas', 'num partidas', 'items', 'conteo', 'documentos']);
  const sumaKey = resolveActualKey(mapping.sumaTotalCol, ['suma total', 'importe total', 'importe', 'saldo', 'saldo ml', 'importe ml', 'monto', 'total', 'dmbtr', 'wrbtr']);
  const califKey = resolveActualKey(mapping.calificacionCol, ['calificacion', 'calificación', 'kpi', 'kpi 2q', 'score', 'nota', 'evaluacion']);
  const anoKey = resolveActualKey(mapping.anoCol, ['año', 'ano', 'ejercicio', 'year', 'gjahr']);
  const periodoKey = resolveActualKey(mapping.periodoCol, ['periodo', 'trimestre', 'quarter', 'qtr', 'mes', 'monat']);

  const parsedRecords: RawCuentasMayorRecord[] = [];

  rows.forEach((r, index) => {
    if (!r || typeof r !== 'object') return;

    const rawSociedadVal = socKey && r[socKey] !== undefined ? cleanSociedadValue(r[socKey]) : '';
    const rawCuentaVal = ctaKey && r[ctaKey] !== undefined ? String(r[ctaKey]).trim() : '';

    // Ignore Excel summary / total footer rows
    const socUpper = rawSociedadVal.toUpperCase();
    const ctaUpper = rawCuentaVal.toUpperCase();
    if (
      socUpper === 'TOTAL' || 
      socUpper.startsWith('TOTAL ') || 
      socUpper.includes('GRAND TOTAL') || 
      socUpper.includes('TOTAL GENERAL') ||
      ctaUpper === 'TOTAL' ||
      ctaUpper.startsWith('TOTAL ')
    ) {
      return;
    }

    const rawSociedad = rawSociedadVal || `Soc ${index + 1}`;
    const rawArea = areaKey && r[areaKey] !== undefined && String(r[areaKey]).trim() !== '' 
      ? String(r[areaKey]).trim() 
      : 'Comercializadora';
    const rawContralor = contrKey && r[contrKey] !== undefined && String(r[contrKey]).trim() !== '' 
      ? String(r[contrKey]).trim() 
      : 'Sin Asignar';
    const rawCuenta = rawCuentaVal || `Cta-${index + 1}`;
    const rawAntiguedad = antKey && r[antKey] !== undefined && String(r[antKey]).trim() !== '' 
      ? String(r[antKey]).trim() 
      : 'Menor a 90 días';
    const cleanedAno = anoKey && r[anoKey] !== undefined ? cleanYearValue(r[anoKey]) : '';
    const rawAno = cleanedAno || '2024';
    const rawPeriodo = periodoKey && r[periodoKey] !== undefined && r[periodoKey] !== null && String(r[periodoKey]).trim() !== ''
      ? String(r[periodoKey]).trim()
      : undefined;

    // Partidas count: if the Excel lacks a partidas column (e.g. line-item export), default each row to 1
    let partidas = 0;
    if (partKey && r[partKey] !== undefined && r[partKey] !== null && String(r[partKey]).trim() !== '') {
      partidas = Math.round(parseCleanNumber(r[partKey]));
    }
    const sumaTotal = sumaKey && r[sumaKey] !== undefined ? parseCleanNumber(r[sumaKey]) : 0;
    if (partidas === 0 && sumaTotal !== 0) {
      partidas = 1;
    }

    let calificacion: number | null = null;
    if (califKey && r[califKey] !== undefined && r[califKey] !== null) {
      const rawCalifStr = String(r[califKey]).replace(/\u00A0/g, ' ').trim();
      if (rawCalifStr !== '' && rawCalifStr !== '-' && rawCalifStr !== '--') {
        const parsedCalif = parseCleanNumber(r[califKey]);
        if (!isNaN(parsedCalif)) calificacion = parsedCalif;
      }
    }

    parsedRecords.push({
      sociedad: rawSociedad,
      areaResponsable: rawArea,
      contralor: rawContralor,
      cuentaMayor: rawCuenta,
      antiguedad: rawAntiguedad,
      partidas,
      sumaTotal,
      calificacion,
      ano: rawAno,
      periodo: rawPeriodo,
    });
  });

  return parsedRecords;
}

/**
 * Universal Excel processor: reads any .xlsx, .xls, .csv File or ArrayBuffer,
 * auto-detects the right sheet and headers, parses rows, and aggregates all 4 tableros.
 */
export async function parseAndProcessExcelFile(
  file: File | { arrayBuffer: () => Promise<ArrayBuffer>; name: string },
  preferredPreset?: ColumnMappingConfig
): Promise<{
  aggregated: ReturnType<typeof aggregateCuentasMayorData>;
  rawRecords: RawCuentasMayorRecord[];
  sheetsData: Record<string, SheetMetadata>;
  sheetNames: string[];
  activeMapping: ColumnMappingConfig;
  fileName: string;
  recommendedSheet: string;
}> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array' });
  if (!wb.SheetNames || wb.SheetNames.length === 0) {
    throw new Error('El archivo no contiene hojas de cálculo.');
  }

  const preset = preferredPreset || getSavedPresetConfig();
  const info = getWorkbookSheetsInfo(wb, preset);
  const sheetToUse = info.recommendedSheet;
  const meta = info.sheetsData[sheetToUse];

  if (!meta || !meta.rawJson || meta.rawJson.length === 0) {
    throw new Error(`La hoja "${sheetToUse}" no contiene registros legibles de datos.`);
  }

  const mappingToUse = meta.defaultMapping;
  const rawRecords = parseRowsWithCustomMapping(meta.rawJson, mappingToUse);

  if (rawRecords.length === 0) {
    throw new Error(`No se pudieron extraer registros válidos de la hoja "${sheetToUse}". Verifique que contenga columnas contables.`);
  }

  const aggregated = aggregateCuentasMayorData(rawRecords);

  return {
    aggregated,
    rawRecords,
    sheetsData: info.sheetsData,
    sheetNames: info.sheetNames,
    activeMapping: mappingToUse,
    fileName: file.name,
    recommendedSheet: sheetToUse,
  };
}


/**
 * Aggregate RawCuentasMayorRecord[] into the 4 official dashboards
 */
export function aggregateCuentasMayorData(records: RawCuentasMayorRecord[]) {
  // 1. Resumen de Antigüedad
  const socMap = new Map<string, {
    menor90Partidas: number;
    menor90Importe: number;
    menor120Partidas: number;
    menor120Importe: number;
    menor180Partidas: number;
    menor180Importe: number;
    mayor180Partidas: number;
    mayor180Importe: number;
    totalPartidas: number;
    totalImporte: number;
  }>();

  records.forEach(r => {
    const soc = cleanSociedadValue(r.sociedad);
    if (!socMap.has(soc)) {
      socMap.set(soc, {
        menor90Partidas: 0,
        menor90Importe: 0,
        menor120Partidas: 0,
        menor120Importe: 0,
        menor180Partidas: 0,
        menor180Importe: 0,
        mayor180Partidas: 0,
        mayor180Importe: 0,
        totalPartidas: 0,
        totalImporte: 0,
      });
    }
    const item = socMap.get(soc)!;
    const bucket = normalizeAntiguedadBucket(r.antiguedad);

    if (bucket === 'menor90') {
      item.menor90Partidas += r.partidas;
      item.menor90Importe += r.sumaTotal;
    } else if (bucket === 'menor120') {
      item.menor120Partidas += r.partidas;
      item.menor120Importe += r.sumaTotal;
    } else if (bucket === 'menor180') {
      item.menor180Partidas += r.partidas;
      item.menor180Importe += r.sumaTotal;
    } else if (bucket === 'mayor180') {
      item.mayor180Partidas += r.partidas;
      item.mayor180Importe += r.sumaTotal;
    }

    item.totalPartidas += r.partidas;
    item.totalImporte += r.sumaTotal;
  });

  const resumenData: ResumenAntiguedadRow[] = Array.from(socMap.entries())
    .map(([soc, vals]) => ({
      sociedad: soc,
      menor90Partidas: vals.menor90Partidas === 0 ? null : vals.menor90Partidas,
      menor90Importe: vals.menor90Importe === 0 ? null : vals.menor90Importe,
      menor120Partidas: vals.menor120Partidas === 0 ? null : vals.menor120Partidas,
      menor120Importe: vals.menor120Importe === 0 ? null : vals.menor120Importe,
      menor180Partidas: vals.menor180Partidas === 0 ? null : vals.menor180Partidas,
      menor180Importe: vals.menor180Importe === 0 ? null : vals.menor180Importe,
      mayor180Partidas: vals.mayor180Partidas === 0 ? null : vals.mayor180Partidas,
      mayor180Importe: vals.mayor180Importe === 0 ? null : vals.mayor180Importe,
      totalPartidas: vals.totalPartidas,
      totalImporte: vals.totalImporte,
    }))
    .sort((a, b) => a.sociedad.localeCompare(b.sociedad, undefined, { numeric: true }));

  const resumenTotal: ResumenAntiguedadRow = resumenData.reduce(
    (acc, r) => ({
      sociedad: 'Grand Total',
      menor90Partidas: (acc.menor90Partidas || 0) + (r.menor90Partidas || 0),
      menor90Importe: (acc.menor90Importe || 0) + (r.menor90Importe || 0),
      menor120Partidas: (acc.menor120Partidas || 0) + (r.menor120Partidas || 0),
      menor120Importe: (acc.menor120Importe || 0) + (r.menor120Importe || 0),
      menor180Partidas: (acc.menor180Partidas || 0) + (r.menor180Partidas || 0),
      menor180Importe: (acc.menor180Importe || 0) + (r.menor180Importe || 0),
      mayor180Partidas: (acc.mayor180Partidas || 0) + (r.mayor180Partidas || 0),
      mayor180Importe: (acc.mayor180Importe || 0) + (r.mayor180Importe || 0),
      totalPartidas: acc.totalPartidas + r.totalPartidas,
      totalImporte: acc.totalImporte + r.totalImporte,
    }),
    {
      sociedad: 'Grand Total',
      menor90Partidas: 0,
      menor90Importe: 0,
      menor120Partidas: 0,
      menor120Importe: 0,
      menor180Partidas: 0,
      menor180Importe: 0,
      mayor180Partidas: 0,
      mayor180Importe: 0,
      totalPartidas: 0,
      totalImporte: 0,
    }
  );

  // 2. Tablero 1 (Área Responsable -> Contralor)
  const areaContralorMap = new Map<string, {
    area: string;
    contralor: string;
    sociedades: Set<string>;
    cuentas: Set<string>;
    calificaciones: number[];
  }>();

  records.forEach(r => {
    const key = `${r.areaResponsable}|||${r.contralor}`;
    if (!areaContralorMap.has(key)) {
      areaContralorMap.set(key, {
        area: r.areaResponsable,
        contralor: r.contralor,
        sociedades: new Set(),
        cuentas: new Set(),
        calificaciones: [],
      });
    }
    const item = areaContralorMap.get(key)!;
    item.sociedades.add(r.sociedad);
    item.cuentas.add(r.cuentaMayor);
    if (typeof r.calificacion === 'number' && !isNaN(r.calificacion)) item.calificaciones.push(r.calificacion);
  });

  const tablero1Data: Tablero1ContralorRow[] = Array.from(areaContralorMap.values()).map(item => {
    const avgCalificacion = item.calificaciones.length > 0
      ? Number((item.calificaciones.reduce((s, c) => s + c, 0) / item.calificaciones.length).toFixed(1))
      : 0;
    return {
      areaResponsable: item.area,
      contralor: item.contralor,
      noSociedades: item.sociedades.size,
      noCuentas: item.cuentas.size,
      kpi2Q: avgCalificacion,
    };
  }).sort((a, b) => a.areaResponsable.localeCompare(b.areaResponsable) || a.contralor.localeCompare(b.contralor));

  const uniqueSocTab1 = new Set(records.map(r => r.sociedad)).size;
  const uniqueCtaTab1 = new Set(records.map(r => r.cuentaMayor)).size;
  const avgKpiTab1 = tablero1Data.length > 0
    ? Number((tablero1Data.reduce((s, r) => s + r.kpi2Q, 0) / tablero1Data.length).toFixed(1))
    : 0;

  const tablero1Total = {
    label: 'Grand Total',
    noSociedades: uniqueSocTab1,
    noCuentas: uniqueCtaTab1,
    kpi2Q: avgKpiTab1,
  };

  // 3. Sociedad Mayor a 90 Días
  const socMayorMap = new Map<string, {
    cuentas: Set<string>;
    contralores: Set<string>;
    calificaciones: number[];
    totalPartidas: number;
    totalImporte: number;
    menor90Partidas: number;
    menor90Importe: number;
    mayor90Partidas: number;
    mayor90Importe: number;
  }>();

  records.forEach(r => {
    const soc = cleanSociedadValue(r.sociedad);
    if (!socMayorMap.has(soc)) {
      socMayorMap.set(soc, {
        cuentas: new Set(),
        contralores: new Set(),
        calificaciones: [],
        totalPartidas: 0,
        totalImporte: 0,
        menor90Partidas: 0,
        menor90Importe: 0,
        mayor90Partidas: 0,
        mayor90Importe: 0,
      });
    }
    const item = socMayorMap.get(soc)!;
    item.cuentas.add(r.cuentaMayor);
    if (r.contralor && r.contralor.trim()) item.contralores.add(r.contralor.trim());
    if (typeof r.calificacion === 'number' && !isNaN(r.calificacion)) item.calificaciones.push(r.calificacion);

    item.totalPartidas += r.partidas;
    item.totalImporte += r.sumaTotal;

    const bucket = normalizeAntiguedadBucket(r.antiguedad);
    if (bucket === 'menor90') {
      item.menor90Partidas += r.partidas;
      item.menor90Importe += r.sumaTotal;
    } else {
      item.mayor90Partidas += r.partidas;
      item.mayor90Importe += r.sumaTotal;
    }
  });

  const sociedadMayorData: SociedadMayor90Row[] = Array.from(socMayorMap.entries())
    .map(([soc, vals]) => {
      const avgKpi = vals.calificaciones.length > 0
        ? Number((vals.calificaciones.reduce((s, c) => s + c, 0) / vals.calificaciones.length).toFixed(1))
        : 0;
      const contralorStr = Array.from(vals.contralores).join(', ') || 'Sin Asignar';
      return {
        sociedad: soc,
        contralor: contralorStr,
        kpi: avgKpi,
        noCuentas: vals.cuentas.size,
        totalPartidas: vals.totalPartidas,
        totalImporte: vals.totalImporte,
        menor90Partidas: vals.menor90Partidas === 0 ? null : vals.menor90Partidas,
        menor90Importe: vals.menor90Importe === 0 ? null : vals.menor90Importe,
        mayor90Partidas: vals.mayor90Partidas === 0 ? null : vals.mayor90Partidas,
        mayor90Importe: vals.mayor90Importe === 0 ? null : vals.mayor90Importe,
      };
    })
    .sort((a, b) => a.sociedad.localeCompare(b.sociedad, undefined, { numeric: true }));

  const sociedadMayorTotal = {
    sociedad: 'Grand Total',
    noCuentas: uniqueCtaTab1,
    kpi: avgKpiTab1,
    totalPartidas: sociedadMayorData.reduce((s, r) => s + (r.totalPartidas || 0), 0),
    totalImporte: sociedadMayorData.reduce((s, r) => s + (r.totalImporte || 0), 0),
    menor90Partidas: sociedadMayorData.reduce((s, r) => s + (r.menor90Partidas || 0), 0),
    menor90Importe: sociedadMayorData.reduce((s, r) => s + (r.menor90Importe || 0), 0),
    mayor90Partidas: sociedadMayorData.reduce((s, r) => s + (r.mayor90Partidas || 0), 0),
    mayor90Importe: sociedadMayorData.reduce((s, r) => s + (r.mayor90Importe || 0), 0),
  };

  // 4. Detalle Cuentas de Mayor
  const detalleMap = new Map<string, {
    sociedad: string;
    areaResponsable: string;
    cuentaMayor: string;
    noPartidas: number;
    importeTotal: number;
    isParensZero: boolean;
  }>();

  records.forEach(r => {
    const key = `${r.sociedad}|||${r.areaResponsable}|||${r.cuentaMayor}`;
    if (!detalleMap.has(key)) {
      detalleMap.set(key, {
        sociedad: r.sociedad,
        areaResponsable: r.areaResponsable,
        cuentaMayor: r.cuentaMayor,
        noPartidas: 0,
        importeTotal: 0,
        isParensZero: false,
      });
    }
    const item = detalleMap.get(key)!;
    item.noPartidas += r.partidas;
    item.importeTotal += r.sumaTotal;
  });

  const detalleCuentasData: DetalleCuentaMayorRow[] = Array.from(detalleMap.values())
    .sort((a, b) => 
      a.sociedad.localeCompare(b.sociedad, undefined, { numeric: true }) ||
      a.areaResponsable.localeCompare(b.areaResponsable) ||
      a.cuentaMayor.localeCompare(b.cuentaMayor)
    );

  const detalleCuentasTotal = {
    noPartidas: detalleCuentasData.reduce((s, r) => s + r.noPartidas, 0),
    importeTotal: detalleCuentasData.reduce((s, r) => s + r.importeTotal, 0),
  };

  return {
    resumenData,
    resumenTotal,
    tablero1Data,
    tablero1Total,
    sociedadMayorData,
    sociedadMayorTotal,
    detalleCuentasData,
    detalleCuentasTotal,
  };
}

/**
 * Export all 4 Cuentas de Mayor dashboards + Raw Data into a single formatted Excel workbook
 * Using the user's exact requested column headers:
 * "Antigüedad", "Área Responsable", "Contralor", "Calificación", "Sociedad", "Suma Total", "Partidas"
 */
export function exportAllTablerosToExcel(
  resumenData: ResumenAntiguedadRow[],
  resumenTotal: ResumenAntiguedadRow,
  tablero1Data: Tablero1ContralorRow[],
  tablero1Total: { label: string; noSociedades: number; noCuentas: number; kpi2Q: number },
  sociedadMayorData: SociedadMayor90Row[],
  sociedadMayorTotal: { 
    sociedad: string; 
    noCuentas: number; 
    contralor?: string; 
    kpi?: number; 
    totalPartidas?: number; 
    totalImporte?: number; 
    menor90Partidas: number; 
    menor90Importe: number; 
    mayor90Partidas: number; 
    mayor90Importe: number;
  },
  detalleCuentasData: DetalleCuentaMayorRow[],
  detalleCuentasTotal: { noPartidas: number; importeTotal: number },
  rawRecords?: RawCuentasMayorRecord[],
  fileName: string = 'LIVERPOOL_KPIS_CUENTAS_DE_MAYOR.xlsx',
  inThousands: boolean = false
) {
  const wb = XLSX.utils.book_new();

  // If raw records are present, include as first sheet for roundtrip data editing!
  if (rawRecords && rawRecords.length > 0) {
    const rawRows = rawRecords.map(r => ({
      'Sociedad': r.sociedad,
      'Área Responsable': r.areaResponsable,
      'Contralor': r.contralor,
      'Cuenta de Mayor': r.cuentaMayor,
      'Antigüedad': r.antiguedad,
      'Partidas': r.partidas,
      'Suma Total': r.sumaTotal,
      'Calificación': r.calificacion,
    }));
    const wsRaw = XLSX.utils.json_to_sheet(rawRows);
    XLSX.utils.book_append_sheet(wb, wsRaw, 'Datos Detallados');
  }

  const thSuffix = inThousands ? ' ($k MXN)' : ' ($ MXN)';

  // 1. Resumen de Antigüedad
  const sheet1Rows = [
    ...resumenData.map(r => ({
      Sociedad: r.sociedad,
      'Menor a 90 días - Partidas': formatPartidasString(r.menor90Partidas),
      [`Menor a 90 días - Suma Total${thSuffix}`]: formatAccountingString(r.menor90Importe, { inThousands }),
      'Menor a 120 días - Partidas': formatPartidasString(r.menor120Partidas),
      [`Menor a 120 días - Suma Total${thSuffix}`]: formatAccountingString(r.menor120Importe, { inThousands }),
      'Menor a 180 días - Partidas': formatPartidasString(r.menor180Partidas),
      [`Menor a 180 días - Suma Total${thSuffix}`]: formatAccountingString(r.menor180Importe, { inThousands }),
      'Mayor a 180 días - Partidas': formatPartidasString(r.mayor180Partidas),
      [`Mayor a 180 días - Suma Total${thSuffix}`]: formatAccountingString(r.mayor180Importe, { inThousands }),
      'Total Partidas': formatPartidasString(r.totalPartidas),
      [`Total Suma Total${thSuffix}`]: formatAccountingString(r.totalImporte, { inThousands }),
    })),
    {
      Sociedad: resumenTotal.sociedad,
      'Menor a 90 días - Partidas': formatPartidasString(resumenTotal.menor90Partidas),
      [`Menor a 90 días - Suma Total${thSuffix}`]: formatAccountingString(resumenTotal.menor90Importe, { inThousands }),
      'Menor a 120 días - Partidas': formatPartidasString(resumenTotal.menor120Partidas),
      [`Menor a 120 días - Suma Total${thSuffix}`]: formatAccountingString(resumenTotal.menor120Importe, { inThousands }),
      'Menor a 180 días - Partidas': formatPartidasString(resumenTotal.menor180Partidas),
      [`Menor a 180 días - Suma Total${thSuffix}`]: formatAccountingString(resumenTotal.menor180Importe, { inThousands }),
      'Mayor a 180 días - Partidas': formatPartidasString(resumenTotal.mayor180Partidas),
      [`Mayor a 180 días - Suma Total${thSuffix}`]: formatAccountingString(resumenTotal.mayor180Importe, { inThousands }),
      'Total Partidas': formatPartidasString(resumenTotal.totalPartidas),
      [`Total Suma Total${thSuffix}`]: formatAccountingString(resumenTotal.totalImporte, { inThousands }),
    }
  ];
  const ws1 = XLSX.utils.json_to_sheet(sheet1Rows);
  XLSX.utils.book_append_sheet(wb, ws1, 'Resumen de Antigüedad');

  // 2. TABLERO 1
  const sheet2Rows = [
    ...tablero1Data.map(r => ({
      'Área Responsable': r.areaResponsable,
      'Contralor': r.contralor,
      'No. Sociedades': r.noSociedades,
      'No. Cuentas': r.noCuentas,
      'Calificación': r.kpi2Q.toFixed(1),
    })),
    {
      'Área Responsable': tablero1Total.label,
      'Contralor': '',
      'No. Sociedades': tablero1Total.noSociedades,
      'No. Cuentas': tablero1Total.noCuentas,
      'Calificación': tablero1Total.kpi2Q.toFixed(1),
    }
  ];
  const ws2 = XLSX.utils.json_to_sheet(sheet2Rows);
  XLSX.utils.book_append_sheet(wb, ws2, 'TABLERO 1');

  // 3. Sociedades (<90d vs >90d)
  const sheet3Rows = [
    ...sociedadMayorData.map(r => ({
      Sociedad: r.sociedad,
      Contralor: r.contralor || 'Sin Asignar',
      'No. Cuentas': r.noCuentas,
      KPI: typeof r.kpi === 'number' && !isNaN(r.kpi) ? r.kpi.toFixed(1) : '0.0',
      'Total Partidas': formatPartidasString(r.totalPartidas ?? ((r.menor90Partidas || 0) + (r.mayor90Partidas || 0))),
      [`Total Suma Total${thSuffix}`]: formatAccountingString(r.totalImporte ?? ((r.menor90Importe || 0) + (r.mayor90Importe || 0)), { inThousands }),
      'Menor a 90 días - Partidas': formatPartidasString(r.menor90Partidas),
      [`Menor a 90 días - Suma Total${thSuffix}`]: formatAccountingString(r.menor90Importe, { inThousands }),
      'Mayor a 90 días - Partidas': formatPartidasString(r.mayor90Partidas),
      [`Mayor a 90 días - Suma Total${thSuffix}`]: formatAccountingString(r.mayor90Importe, { inThousands }),
    })),
    {
      Sociedad: sociedadMayorTotal.sociedad,
      Contralor: sociedadMayorTotal.contralor || 'Consolidado General',
      'No. Cuentas': sociedadMayorTotal.noCuentas,
      KPI: typeof sociedadMayorTotal.kpi === 'number' && !isNaN(sociedadMayorTotal.kpi) ? sociedadMayorTotal.kpi.toFixed(1) : '0.0',
      'Total Partidas': formatPartidasString(sociedadMayorTotal.totalPartidas ?? (sociedadMayorTotal.menor90Partidas + sociedadMayorTotal.mayor90Partidas)),
      [`Total Suma Total${thSuffix}`]: formatAccountingString(sociedadMayorTotal.totalImporte ?? (sociedadMayorTotal.menor90Importe + sociedadMayorTotal.mayor90Importe), { inThousands }),
      'Menor a 90 días - Partidas': formatPartidasString(sociedadMayorTotal.menor90Partidas),
      [`Menor a 90 días - Suma Total${thSuffix}`]: formatAccountingString(sociedadMayorTotal.menor90Importe, { inThousands }),
      'Mayor a 90 días - Partidas': formatPartidasString(sociedadMayorTotal.mayor90Partidas),
      [`Mayor a 90 días - Suma Total${thSuffix}`]: formatAccountingString(sociedadMayorTotal.mayor90Importe, { inThousands }),
    }
  ];
  const ws3 = XLSX.utils.json_to_sheet(sheet3Rows);
  XLSX.utils.book_append_sheet(wb, ws3, 'Sociedades 90 Días');

  // 4. Detalle Cuentas de Mayor
  const sheet4Rows = [
    ...detalleCuentasData.map(r => ({
      'Sociedad': r.sociedad,
      'Área Responsable': r.areaResponsable,
      'Cuenta de Mayor': r.cuentaMayor,
      'Partidas': formatPartidasString(r.noPartidas),
      [`Suma Total${thSuffix}`]: formatAccountingString(r.importeTotal, { isParensZero: r.isParensZero, inThousands }),
    })),
    {
      'Sociedad': 'Grand Total',
      'Área Responsable': '',
      'Cuenta de Mayor': '',
      'Partidas': formatPartidasString(detalleCuentasTotal.noPartidas),
      [`Suma Total${thSuffix}`]: formatAccountingString(detalleCuentasTotal.importeTotal, { inThousands }),
    }
  ];
  const ws4 = XLSX.utils.json_to_sheet(sheet4Rows);
  XLSX.utils.book_append_sheet(wb, ws4, 'Detalle Cuentas de Mayor');

  // 5. Hoja BASE con todos los datos detallados
  if (rawRecords && rawRecords.length > 0) {
    const sheetBaseRows = rawRecords.map(r => ({
      'Sociedad': r.sociedad,
      'Área Responsable': r.areaResponsable,
      'Contralor': r.contralor,
      'Calificación': r.calificacion,
      'Cuenta de Mayor': r.cuentaMayor,
      'Antigüedad': r.antiguedad,
      'Partidas': r.partidas,
      'Suma Total': r.sumaTotal,
    }));
    const wsBase = XLSX.utils.json_to_sheet(sheetBaseRows);
    XLSX.utils.book_append_sheet(wb, wsBase, 'BASE');
  }

  XLSX.writeFile(wb, fileName);
}
