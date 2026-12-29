export interface AsociadoRecord {
  id: string | number;
  areaResponsable: string;  // Columna 'Área Responsable'
  contralor: string;        // Columna 'Responsable' / 'Contralor'
  responsable?: string;     // Alias para compatibilidad
  noAsoc: string | number;  // Columna 'No. asoc.'
  promedioFinal: number;    // Columna 'Promedio Final'
  hasPromedioFinal?: boolean; // true cuando la celda tenía un valor numérico explícito (incluyendo 0)
  soc: string;              // Columna 'Soc' o 'Sociedad'
  noSociedades?: number;    // Columna 'No. Sociedades' (conteo asignado al contralor)
  nombreSociedad?: string;  // Columna 'Nombre Sociedad'
  tipo: 'Deudor' | 'Acreedor'; // Columna 'TIPO'
  periodo: string;          // Columna 'Periodo' (ej. P06 - Junio 2026)
  ejercicio?: number;       // Ej. 2026
  nombreAsociado?: string;  // Columna opcional de nombre del asociado
  puesto?: string;
  // Trimestres (Q1, Q2, Q3, Q4)
  quarter?: 'Q1' | 'Q2' | 'Q3' | 'Q4';
  q1?: number;
  q2?: number;
  q3?: number;
  q4?: number;
  // Campos directos de la Tabla Consolidada (SALDO y Partidas)
  saldo?: number;           // Columna 'SALDO' directa
  partidas?: number;        // Columna 'Partidas' directa
  // Campos de la 3ra Tabla: Antigüedad de Partidas y Saldos (<90d / >90d)
  partidasMenor90: number;  // Columna 'Partidas Menor 90 días'
  saldoMenor90: number;     // Columna 'Saldo Menor 90 días' (Importe Total <90 días)
  partidasMayor90: number;  // Columna 'Partidas Mayor 90 días'
  saldoMayor90: number;     // Columna 'Importe Total >90 días'
  // Campos detallados de Todas las Antigüedades (<90d, <120d, <180d, >180d)
  partidasMenor120?: number;
  saldoMenor120?: number;
  partidasMenor180?: number;
  saldoMenor180?: number;
  partidasMayor180?: number;
  saldoMayor180?: number;
  calificacionMenor30?: number;
  [key: string]: any;
}

export interface AreaResponsableSummary {
  id: string;
  areaResponsable: string;
  contralor: string;        // Columna 'Contralor' (anteriormente Responsable)
  responsable: string;      // Alias
  soc?: string;             // Sociedad (cuando se agrupa por Área Responsable y Sociedad)
  nombreSociedad?: string;  // Nombre de la sociedad (Columna 'Nombre Sociedad')
  numAsociados: number;     // Conteo de columna 'No. asoc.' (conteo único)
  numSociedades?: number;   // Conteo de columna 'Soc' (conteo único)
  sociedadesList?: string[];
  q1: number | null;        // Promedio KPI Q1 (1 decimal)
  q2: number | null;        // Promedio KPI Q2 (1 decimal)
  q3: number | null;        // Promedio KPI Q3 (1 decimal)
  q4: number | null;        // Promedio KPI Q4 (1 decimal)
  kpiProm: number;          // Promedio de columna 'Promedio Final' (1 decimal)
  kpiSum?: number;
  kpiCount?: number;
  q3Sum?: number;
  q3Count?: number;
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
}

export interface AreaContralorSocSummary {
  id: string;
  areaResponsable: string;
  contralor: string;
  soc?: string;                 // Sociedad (cuando se agrupa por Área Responsable y Sociedad)
  nombreSociedad?: string;      // Nombre de la sociedad (Columna 'Nombre Sociedad')
  numSociedades: number;        // Conteo de columna 'Soc' (conteo único)
  sociedadesList: string[];
  numAsociados?: number;        // Conteo de columna 'No. asoc.' (conteo único)
  asociadosList?: string[];
  numDeudores: number;          // Recuento TIPO Deudores (asociados/registros)
  numAcreedores: number;        // Recuento TIPO Acreedores (asociados/registros)
  partidasDeudores: number;     // Conteo de partidas Deudores
  partidasAcreedores: number;   // Conteo de partidas Acreedores
  totalPartidas: number;        // Total de partidas (Deudores + Acreedores)
  importeTotalDeudor: number;   // Importe Total de Deudor
  importeTotalAcreedor: number; // Importe Total de Acreedor
  saldoNeto?: number;           // Saldo Neto Contable (Deudor - |Acreedor|)
  kpiDeudor: number;            // KPI Deudor (1 decimal)
  kpiAcreedor: number;          // KPI Acreedor (1 decimal)
  kpiGlobal: number;            // KPI Global (1 decimal)
  kpiTotalSum?: number;
  kpiTotalCount?: number;
  kpiQ3Sum?: number;
  kpiQ3Count?: number;
  totalRegistros: number;
}

export interface AreaAntiguedadSummary {
  id: string;
  areaResponsable: string;      // Columna: Área Responsable
  contralor?: string;
  numSociedades: number;        // Columna: NO SOCIEDADES (conteo único)
  sociedadesList: string[];     // Sociedades pertenecientes a esta área
  numAsociados?: number;        // Conteo único de asociados
  asociadosList?: string[];
  partidasMenor90: number;      // Columna: No. Partidas <90 días (de 'Partidas Menor 90 días')
  importeTotalMenor90: number;  // Columna: Importe Total <90 días (de 'Saldo Menor 90 días')
  partidasMayor90: number;      // Columna: No. Partidas >90 días (de 'Partidas Mayor 90 días')
  importeTotalMayor90: number;  // Columna: Importe Total >90 días (de 'Importe Total >90 días')
  totalPartidas: number;        // Suma de partidas (<90d + >90d)
  totalImporte: number;         // Suma de saldos (<90d + >90d)
  kpiProm?: number;             // Promedio de KPI de las partidas de esta área
}

export interface IntercoRecord {
  id: string | number;
  sociedad: string;
  socNombre?: string; // Columna 'SOC NOMBRE' de Excel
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

export interface PivotRowData {
  key: string;
  sociedad: string;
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

export interface ContralorGeneralSummary {
  id: string;
  contralor: string;
  numSociedades: number;
  sociedadesList: string[];
  numAsociados: number;
  asociadosList?: string[];
  importe: number;
  partidas: number;
  kpiProm?: number;
  recordsCount: number;
  areasList: string[];
}

export interface ContralorAntiguedadSummary {
  id: string;
  contralor: string;
  numSociedades: number;
  sociedadesList: string[];
  numAsociados: number;
  asociadosList?: string[];
  asociadosMenor90List?: string[];
  asociadosMayor90List?: string[];
  partidasMenor90: number;
  saldoMenor90: number;
  partidasMayor90: number;
  saldoMayor90: number;
  sociedadesMenor90List: string[];
  sociedadesMayor90List: string[];
  asociadosMenor90Count: number;
  asociadosMayor90Count: number;
  totalPartidas: number;
  totalImporte: number;
  recordsCount: number;
  areasList: string[];
}
