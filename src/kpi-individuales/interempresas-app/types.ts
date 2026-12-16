export interface IntercoRecord {
  id: string | number;
  sociedad: string;
  socNombre?: string; // Columna 'SOC NOMBRE' de Excel
  noSociedades?: number; // Columna 'No. Sociedades' (conteo asignado al contralor)
  contralor: string;
  tipo: 'Acreedor' | 'Deudor';
  importeML: number; // Magnitud absoluta (|importe|)
  importeSigned?: number; // Importe directo de Excel sin alteración de signos
  kpiNum: number;
  // Year, period and aging metadata
  ejercicio?: number; // Año (e.g. 2024, 2025, 2026)
  periodo?: number;   // Periodo contable / Mes (1 - 12)
  trimestre?: 'Q1' | 'Q2' | 'Q3' | 'Q4'; // Trimestre explícito (Q1, Q2, Q3, Q4)
  fecha?: string;
  antiguedad?: string; // e.g. '0 - 30 días', '31 - 60 días', '61 - 90 días', '91 - 180 días', '+180 días'
  diasAntiguedad?: number;
  // Optional extra metadata if present in Excel
  cuenta?: string;
  sociedadAsociada?: string;
  documento?: string;
  texto?: string;
  moneda?: string;
  [key: string]: any;
}

export interface ColumnMapping {
  sociedadCol: string;
  socNombreCol?: string; // Columna 'SOC NOMBRE'
  noSociedadesCol?: string; // Columna 'No. Sociedades'
  contralorCol: string;
  tipoCol: string; // Columna que indica Acreedor/Deudor o se infiere por signo
  importeMLCol: string;
  kpiNumCol: string;
  ejercicioCol?: string;
  periodoCol?: string;
  trimestreCol?: string;
  antiguedadCol?: string;
  fechaCol?: string;
  cuentaCol?: string;
  sociedadAsociadaCol?: string;
  documentoCol?: string;
}

export interface PivotAntiguedadBreakdown {
  antiguedad: string;
  partidas: number;
  importe: number;
  kpiProm: number;
}

export interface PivotRowData {
  key: string;
  sociedad: string;
  sociedadNumero?: string;
  sociedadNombre?: string;
  contralor: string;
  // Acreedor
  partidasAcreedor: number;
  importeAcreedor: number;
  kpiNumAcreedor: number;
  kpiPromAcreedor: number;
  // Deudor
  partidasDeudor: number;
  importeDeudor: number;
  kpiNumDeudor: number;
  kpiPromDeudor: number;
  // Totales
  partidasTotal: number;
  importeNeto: number; // Deudor - Acreedor
  importeBrutoTotal: number;
  kpiNumTotal: number;
  kpiNumPromedio: number;
  kpiPromTotal: number;
  antiguedadBreakdown?: PivotAntiguedadBreakdown[];
}

export interface ContralorRowData {
  contralor: string;
  sociedadesCount: number;
  sociedadesList: string[];
  // Acreedor
  partidasAcreedor: number;
  importeAcreedor: number;
  kpiNumAcreedor: number;
  kpiPromAcreedor: number;
  // Deudor
  partidasDeudor: number;
  importeDeudor: number;
  kpiNumDeudor: number;
  kpiPromDeudor: number;
  // Totales
  partidasTotal: number;
  importeTotal: number; // Saldo Neto contable (Deudor - Acreedor): Coincide con fórmula =SUMA() de Excel
  importeNeto: number; // Saldo Neto contable (Deudor - Acreedor)
  importeBruto: number; // Importe Bruto acumulado (|Deudor| + |Acreedor|)
  kpiNumTotal: number;
  kpiPromTotal: number; // KPI Global
}

export interface YearSummaryData {
  year: number;
  partidasTotal: number;
  importeTotal: number;
  partidasAcreedor: number;
  importeAcreedor: number;
  partidasDeudor: number;
  importeDeudor: number;
  importeNeto: number;
  kpiNumTotal: number;
  kpiPromTotal: number;
  promedioPorPartida: number;
  sociedadesCount: number;
}

export interface PeriodSummaryData {
  periodo: number;
  periodoNombre: string;
  quarter: 'Q1' | 'Q2' | 'Q3' | 'Q4';
  year?: number;
  partidasTotal: number;
  importeTotal: number;
  partidasAcreedor: number;
  importeAcreedor: number;
  partidasDeudor: number;
  importeDeudor: number;
  importeNeto: number;
  kpiNumTotal: number;
  kpiPromTotal: number;
  promedioPorPartida: number;
  sociedadesCount: number;
}

export interface QuarterSummaryData {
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
  importeNeto: number;
  kpiNumTotal: number;
  kpiPromTotal: number;
  promedioPorPartida: number;
  sociedadesCount: number;
}

export interface FilterState {
  search: string;
  selectedSociedad: string;
  selectedContralor: string;
  selectedTipo: 'all' | 'Acreedor' | 'Deudor';
  minImporte: string;
  maxImporte: string;
}
