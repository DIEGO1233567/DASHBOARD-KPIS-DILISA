import * as XLSX from 'xlsx';
import { SocRecord } from '../data/imssData';

export function parseCsvTextToMatrix(csvText: string): unknown[][] {
  const wb = XLSX.read(csvText, { type: 'string', cellDates: true });
  const firstSheetName = wb.SheetNames[0];
  if (!firstSheetName) return [];
  const sheet = wb.Sheets[firstSheetName];
  if (!sheet || !sheet['!ref']) return [];
  return XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });
}

export function parseExcelWorkbookMatrices(buffer: ArrayBuffer): {
  sheetNames: string[];
  matricesBySheet: Record<string, unknown[][]>;
} {
  const workbook = XLSX.read(buffer, { type: 'array', cellDates: true });
  const sheetNames = workbook.SheetNames || [];
  const matricesBySheet: Record<string, unknown[][]> = {};
  for (const name of sheetNames) {
    const sheet = workbook.Sheets[name];
    if (!sheet || !sheet['!ref']) continue;
    matricesBySheet[name] = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });
  }
  return { sheetNames, matricesBySheet };
}

function parseNumber(val: unknown): number {
  if (val === null || val === undefined || val === '') return 0;
  if (typeof val === 'number') return Number.isFinite(val) ? val : 0;
  let str = String(val).trim();
  if (!str || str === '-' || str === '--') return 0;
  const isNegativeParen = str.startsWith('(') && str.endsWith(')');
  str = str.replace(/[()$,\s]/g, '');
  const num = parseFloat(str);
  if (!Number.isFinite(num)) return 0;
  return isNegativeParen ? -Math.abs(num) : num;
}

function hasNumericContent(val: unknown): boolean {
  if (typeof val === 'number') return Number.isFinite(val);
  if (val === null || val === undefined) return false;
  const str = String(val).trim();
  if (!str || str === '-' || str === '--') return false;
  const cleaned = str.replace(/[()$,\s]/g, '');
  return cleaned !== '' && Number.isFinite(parseFloat(cleaned));
}

function normalizeCol(str: string): string {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

function isSummaryRow(values: string[]): boolean {
  const joined = values
    .map((v) => normalizeCol(v))
    .filter(Boolean)
    .slice(0, 3);
  return joined.some(
    (v) =>
      v === 'total' ||
      v === 'totales' ||
      v === 'grantotal' ||
      v === 'subtotal' ||
      v === 'suma' ||
      v === 'promedio' ||
      v === 'promediogeneral' ||
      v.startsWith('totalgeneral')
  );
}

const HEADER_KEYWORDS = [
  'soc',
  'sociedad',
  'razonsocial',
  'contralor',
  'responsable',
  'declaracion',
  'pago',
  'contabilidad',
  'sap',
  'umbral',
  'kpi',
  'estatus',
  'diferencia',
  'salariominimo',
  'suspension',
  'periodo',
  'bimestre',
  'anio',
  'ejercicio',
];

function detectHeaderRowIndex(matrix: unknown[][]): number {
  let headerRowIndex = 0;
  let bestScore = -1;
  const scanLimit = Math.min(matrix.length, 25);
  for (let r = 0; r < scanLimit; r++) {
    const rowArr = matrix[r];
    if (!Array.isArray(rowArr)) continue;
    let score = 0;
    for (const cell of rowArr) {
      const norm = normalizeCol(String(cell ?? ''));
      if (!norm) continue;
      if (HEADER_KEYWORDS.some((kw) => norm === kw || norm.includes(kw))) {
        score += 1;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      headerRowIndex = r;
    }
  }
  return headerRowIndex;
}

export interface ImssColumnIndices {
  idxAnio: number;
  idxPeriodo: number;
  idxSocRazonCombo: number;
  idxRazon: number;
  idxSoc: number;
  idxContralor: number;
  idxEstatus: number;
  idxDeclaracion: number;
  idxContabilidad: number;
  idxSalarioMin: number;
  idxSuspension: number;
  idxDiferenciasTemp: number;
  idxDiferenciasKpi: number;
  idxUmbral: number;
  idxDiferenciasReal: number;
  idxKpi: number;
}

function detectImssColumns(rawHeaders: string[]): ImssColumnIndices {
  const usedIndices = new Set<number>();
  const normalizedHeaders = rawHeaders.map((h) => normalizeCol(h));

  const claimCol = (
    exactMatches: string[],
    partialMatches: string[],
    excludeMatches: string[] = []
  ): number => {
    for (let i = 0; i < normalizedHeaders.length; i++) {
      if (usedIndices.has(i)) continue;
      const norm = normalizedHeaders[i];
      if (!norm) continue;
      if (excludeMatches.some((ex) => norm.includes(ex))) continue;
      if (exactMatches.includes(norm)) {
        usedIndices.add(i);
        return i;
      }
    }
    for (let i = 0; i < normalizedHeaders.length; i++) {
      if (usedIndices.has(i)) continue;
      const norm = normalizedHeaders[i];
      if (!norm) continue;
      if (excludeMatches.some((ex) => norm.includes(ex))) continue;
      if (partialMatches.some((m) => norm.includes(m))) {
        usedIndices.add(i);
        return i;
      }
    }
    return -1;
  };

  const idxAnio = claimCol(
    ['anio', 'ano', 'ejercicio', 'year'],
    ['anio', 'ano', 'ejercicio', 'year'],
    ['diferencia', 'umbral', 'salario']
  );
  const idxPeriodo = claimCol(
    ['periodo', 'bimestre', 'mes', 'periodobimestre'],
    ['periodo', 'bimestre'],
    ['diferencia', 'umbral']
  );
  const idxSocRazonCombo = claimCol(
    ['socrazonsocial', 'sociedadrazonsocial'],
    ['socrazonsocial', 'sociedadrazonsocial']
  );
  const idxRazon = claimCol(
    ['razonsocial', 'nombresociedad', 'nombre', 'empresa', 'denominacion'],
    ['razonsocial', 'nombresociedad', 'empresa', 'denominacion'],
    ['contralor', 'responsable']
  );
  const idxSoc = claimCol(
    ['soc', 'nosoc', 'sociedad', 'clave', 'clavesoc', 'codigo', 'id'],
    ['soc', 'sociedad', 'clavesoc'],
    ['razon', 'nombre', 'estatus']
  );
  const idxContralor = claimCol(
    ['contralor', 'responsable', 'auditor', 'encargado'],
    ['contralor', 'responsable', 'auditor', 'encargado']
  );
  const idxEstatus = claimCol(
    ['estatus', 'status', 'estado', 'dictamen'],
    ['estatus', 'status', 'dictamen']
  );
  const idxDeclaracion = claimCol(
    ['declaracion', 'totalpago', 'pago', 'declaracionecc', 'pagoecc'],
    ['declaracion', 'totalpago', 'cuotas', 'sua', 'sipare', 'pago'],
    ['diferencia', 'eccvspago', 'fecha', 'estatus', 'folio', 'umbral']
  );
  const idxContabilidad = claimCol(
    ['totalcontabilidadsap', 'totalcontabilidad', 'contabilidadsap', 'contabilidad', 'sap'],
    ['totalcontabilidad', 'contabilidad', 'libromayor'],
    ['diferencia', 'fecha', 'estatus', 'folio', 'umbral']
  );
  const idxSalarioMin = claimCol(
    ['salariominimo', 'salariomin'],
    ['salariominimo', 'salariomin'],
    ['fecha', 'comentario']
  );
  const idxSuspension = claimCol(
    ['suspensionlaboral', 'suspension'],
    ['suspensionlaboral', 'suspension'],
    ['fecha', 'comentario']
  );
  const idxDiferenciasTemp = claimCol(
    ['diferenciastemporales', 'diferenciastemp'],
    ['diferenciastemporales', 'diferenciastemp', 'temporal'],
    ['fecha', 'comentario']
  );
  const idxDiferenciasKpi = claimCol(
    ['diferenciaskpi', 'difkpi', 'diferenciaparakpi', 'diferenciasparakpi'],
    ['diferenciaskpi', 'difkpi', 'diferenciaparakpi', 'diferenciasparakpi']
  );
  const idxUmbral = claimCol(
    ['umbraldediferenciasmaximas', 'umbralmaximo', 'umbraldediferencias', 'umbral'],
    ['umbraldediferencias', 'umbralmaximo', 'umbral', 'tolerancia'],
    ['estatus', 'comentario']
  );
  const idxDiferenciasReal = claimCol(
    ['totaldiferenciasrealeccvspago', 'totaldiferenciasrealecc', 'diferenciasrealeccvspago', 'diferenciasreal', 'diferenciareal', 'difreal'],
    ['diferenciasreal', 'diferenciareal', 'difreal', 'eccvspago'],
    ['temporal', 'umbral', 'kpi', 'estatus', 'comentario']
  );
  const idxKpi = claimCol(
    ['kpi', 'kpiglobal', 'calificacion', 'score', 'puntaje'],
    ['kpi', 'calificacion', 'score', 'puntaje'],
    ['diferencia', 'umbral', 'comentario']
  );

  return {
    idxAnio,
    idxPeriodo,
    idxSocRazonCombo,
    idxRazon,
    idxSoc,
    idxContralor,
    idxEstatus,
    idxDeclaracion,
    idxContabilidad,
    idxSalarioMin,
    idxSuspension,
    idxDiferenciasTemp,
    idxDiferenciasKpi,
    idxUmbral,
    idxDiferenciasReal,
    idxKpi,
  };
}

export function scoreImssMatrixPreview(
  sheetName: string,
  matrixPreview: unknown[][],
  rowCountHint: number,
  hidden = false
): { score: number; headers: string[] } {
  if (!Array.isArray(matrixPreview) || matrixPreview.length === 0) {
    return { score: -1, headers: [] };
  }
  const headerIdx = detectHeaderRowIndex(matrixPreview);
  const rawHeaders = (matrixPreview[headerIdx] || []).map((h, i) => {
    const t = String(h ?? '').trim();
    return t || `__col_${i}`;
  });
  if (rawHeaders.length === 0) return { score: -1, headers: [] };

  const cols = detectImssColumns(rawHeaders);
  let score = 0;
  if (cols.idxSoc >= 0 || cols.idxSocRazonCombo >= 0) score += 3;
  if (cols.idxRazon >= 0 || cols.idxSocRazonCombo >= 0) score += 2;
  if (cols.idxContralor >= 0) score += 3;
  if (cols.idxDeclaracion >= 0) score += 4;
  if (cols.idxContabilidad >= 0) score += 4;
  if (cols.idxDiferenciasReal >= 0) score += 2;
  if (cols.idxUmbral >= 0) score += 2;
  if (cols.idxKpi >= 0) score += 2;
  if (cols.idxPeriodo >= 0) score += 1;
  if (cols.idxAnio >= 0) score += 1;

  const nameNorm = normalizeCol(sheetName);
  if (
    nameNorm.includes('imss') ||
    nameNorm.includes('sar') ||
    nameNorm.includes('infonavit') ||
    nameNorm.includes('conciliacion')
  ) {
    score += 4;
  }
  if (nameNorm.includes('base') || nameNorm.includes('tablero') || nameNorm.includes('datos') || nameNorm.includes('detalle')) {
    score += 2;
  }
  if (!hidden) score += 0.5;
  if (rowCountHint > 10) score += 0.5;

  return { score, headers: rawHeaders };
}

export function parseImssMatrixToRecords(matrix: unknown[][]): {
  records: SocRecord[];
  headers: string[];
} {
  if (!Array.isArray(matrix) || matrix.length === 0) {
    return { records: [], headers: [] };
  }

  const headerRowIndex = detectHeaderRowIndex(matrix);
  const rawHeaders = (matrix[headerRowIndex] || []).map((h, idx) => {
    const text = String(h ?? '').trim();
    return text || `__col_${idx}`;
  });

  const dataRows = matrix.slice(headerRowIndex + 1);
  if (dataRows.length === 0) {
    return { records: [], headers: rawHeaders };
  }

  const cols = detectImssColumns(rawHeaders);
  const records: SocRecord[] = [];

  for (let i = 0; i < dataRows.length; i++) {
    const row = dataRows[i];
    if (!Array.isArray(row)) continue;

    const nonEmptyCells = row.filter((c) => String(c ?? '').trim() !== '');
    if (nonEmptyCells.length === 0) continue;

    const textHints = [
      cols.idxSoc >= 0 ? String(row[cols.idxSoc] ?? '') : '',
      cols.idxSocRazonCombo >= 0 ? String(row[cols.idxSocRazonCombo] ?? '') : '',
      cols.idxRazon >= 0 ? String(row[cols.idxRazon] ?? '') : '',
      cols.idxContralor >= 0 ? String(row[cols.idxContralor] ?? '') : '',
      String(row[0] ?? ''),
    ];
    if (isSummaryRow(textHints)) continue;

    let rawSocStr = cols.idxSoc >= 0 ? String(row[cols.idxSoc] ?? '').trim() : '';
    let nombreVal = cols.idxRazon >= 0 ? String(row[cols.idxRazon] ?? '').trim() : '';

    if (cols.idxSocRazonCombo >= 0) {
      const combo = String(row[cols.idxSocRazonCombo] ?? '').trim();
      const matchCombo = combo.match(/^(?:soc\.?\s*)?(\d+)\s*[-–/:]?\s*(.*)$/i);
      if (matchCombo) {
        if (!rawSocStr) rawSocStr = matchCombo[1];
        if (!nombreVal && matchCombo[2]) nombreVal = matchCombo[2].trim();
      } else if (!nombreVal && combo) {
        nombreVal = combo;
      }
    }

    const socNumericStr = rawSocStr.replace(/^soc\.?\s*/i, '');
    const socVal = rawSocStr ? parseNumber(socNumericStr) : records.length + 100;

    if (!nombreVal) {
      nombreVal = `Sociedad ${socVal || records.length + 1}`;
    }

    const contralorVal =
      cols.idxContralor >= 0 && String(row[cols.idxContralor] ?? '').trim()
        ? String(row[cols.idxContralor]).trim()
        : 'Sin Asignar';
    const anioVal =
      cols.idxAnio >= 0 && String(row[cols.idxAnio] ?? '').trim()
        ? String(row[cols.idxAnio]).trim()
        : undefined;
    const periodoVal =
      cols.idxPeriodo >= 0 && String(row[cols.idxPeriodo] ?? '').trim()
        ? String(row[cols.idxPeriodo]).trim()
        : undefined;
    const estatusVal =
      cols.idxEstatus >= 0 && String(row[cols.idxEstatus] ?? '').trim()
        ? String(row[cols.idxEstatus]).trim()
        : undefined;

    const totalPago = cols.idxDeclaracion >= 0 ? parseNumber(row[cols.idxDeclaracion]) : 0;
    const totalContabilidad = cols.idxContabilidad >= 0 ? parseNumber(row[cols.idxContabilidad]) : 0;
    const salarioMinimo = cols.idxSalarioMin >= 0 ? parseNumber(row[cols.idxSalarioMin]) : 0;
    const suspensionLaboral = cols.idxSuspension >= 0 ? parseNumber(row[cols.idxSuspension]) : 0;
    const diferenciasTemporales = cols.idxDiferenciasTemp >= 0 ? parseNumber(row[cols.idxDiferenciasTemp]) : 0;

    if (!rawSocStr && totalPago === 0 && totalContabilidad === 0 && contralorVal === 'Sin Asignar') {
      continue;
    }

    let diferenciasReal =
      cols.idxDiferenciasReal >= 0 && hasNumericContent(row[cols.idxDiferenciasReal])
        ? parseNumber(row[cols.idxDiferenciasReal])
        : totalPago + totalContabilidad;
    if (cols.idxDiferenciasReal < 0 && diferenciasReal === 0 && (totalPago !== 0 || totalContabilidad !== 0)) {
      diferenciasReal = totalPago + totalContabilidad;
    }

    let umbralMaximo =
      cols.idxUmbral >= 0 && hasNumericContent(row[cols.idxUmbral])
        ? parseNumber(row[cols.idxUmbral])
        : Math.max(25, Math.round(Math.abs(totalPago) * 0.005));
    if (umbralMaximo === 0 && totalPago !== 0 && (cols.idxUmbral < 0 || !hasNumericContent(row[cols.idxUmbral]))) {
      umbralMaximo = Math.max(25, Math.round(Math.abs(totalPago) * 0.005));
    }

    const diferenciasKpi =
      cols.idxDiferenciasKpi >= 0 && hasNumericContent(row[cols.idxDiferenciasKpi])
        ? parseNumber(row[cols.idxDiferenciasKpi])
        : umbralMaximo - diferenciasReal;

    const kpi =
      cols.idxKpi >= 0 && hasNumericContent(row[cols.idxKpi])
        ? parseNumber(row[cols.idxKpi])
        : Math.abs(diferenciasReal) <= umbralMaximo
          ? 3.5
          : 2.5;

    records.push({
      soc: socVal || records.length + 1,
      nombreSociedad: nombreVal,
      responsable: contralorVal,
      anio: anioVal,
      periodo: periodoVal,
      estatus: estatusVal,
      totalPago,
      totalContabilidad,
      salarioMinimo,
      suspensionLaboral,
      diferenciasTemporales,
      diferenciasReal,
      umbralMaximo,
      diferenciasKpi,
      kpi: Number(kpi.toFixed(1)),
    });
  }

  return { records, headers: rawHeaders };
}
