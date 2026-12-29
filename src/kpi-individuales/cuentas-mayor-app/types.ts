export interface ResumenAntiguedadRow {
  sociedad: string;
  menor90Partidas: number | null;
  menor90Importe: number | null;
  menor120Partidas: number | null;
  menor120Importe: number | null;
  menor180Partidas: number | null;
  menor180Importe: number | null;
  mayor180Partidas: number | null;
  mayor180Importe: number | null;
  totalPartidas: number;
  totalImporte: number;
}

export interface Tablero1ContralorRow {
  areaResponsable: string;
  contralor: string;
  noSociedades: number;
  noCuentas: number;
  kpi2Q: number;
}

export interface SociedadMayor90Row {
  sociedad: string;
  contralor?: string;
  kpi?: number;
  noCuentas: number;
  totalPartidas?: number;
  totalImporte?: number;
  menor90Partidas: number | null;
  menor90Importe: number | null;
  mayor90Partidas: number | null;
  mayor90Importe: number | null;
}

export interface DetalleCuentaMayorRow {
  sociedad: string;
  areaResponsable: string;
  contralor?: string;
  cuentaMayor: string;
  noPartidas: number;
  importeTotal: number;
  isParensZero?: boolean;
  ano?: string;
  periodo?: string;
}

export interface RawCuentasMayorRecord {
  sociedad: string;
  areaResponsable: string;
  contralor: string;
  cuentaMayor: string;
  antiguedad: string;
  partidas: number;
  sumaTotal: number;
  calificacion: number | null;
  ano?: string;
  periodo?: string;
}

export interface ColumnMappingConfig {
  sheetName: string;
  sociedadCol: string;
  areaResponsableCol: string;
  contralorCol: string;
  calificacionCol: string;
  cuentaMayorCol: string;
  antiguedadCol: string;
  partidasCol: string;
  sumaTotalCol: string;
  anoCol?: string;
  periodoCol?: string;
}
