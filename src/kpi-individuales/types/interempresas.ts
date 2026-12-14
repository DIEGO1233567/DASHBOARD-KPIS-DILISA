export interface IntercoRecord {
  id: string | number;
  sociedad: string;
  socNombre: string;
  contralor: string;
  cuenta: string;
  nombreCuenta: string;
  documento: string;
  fechaDocumento: string;
  fechaVencimiento: string;
  año: number;
  periodo: string;
  claseDoc: string;
  moneda: string;
  importe: number;
  diasVencido: number;
  antiguedadRango: '<30 días' | '31-60 días' | '61-90 días' | '>90 días';
  asociado: string;
  referencia: string;
  estatusConciliacion: 'Conciliado' | 'En Proceso' | 'Diferencia' | 'Aclaración';
}

export interface PivotRowData {
  sociedad: string;
  socNombre: string;
  contralor: string;
  totalPartidas: number;
  importeTotal: number;
  rango0_30_partidas: number;
  rango0_30_importe: number;
  rango31_60_partidas: number;
  rango31_60_importe: number;
  rango61_90_partidas: number;
  rango61_90_importe: number;
  rango91_mas_partidas: number;
  rango91_mas_importe: number;
  kpiScore: number;
  semaforo: 'cumplido' | 'atencion' | 'critico';
}

export interface ContralorSummaryRow {
  contralor: string;
  sociedades: string[];
  totalPartidas: number;
  importeTotal: number;
  rango0_30_partidas: number;
  rango0_30_importe: number;
  rango31_60_partidas: number;
  rango31_60_importe: number;
  rango61_90_partidas: number;
  rango61_90_importe: number;
  rango91_mas_partidas: number;
  rango91_mas_importe: number;
  pctEnPlazo: number;
  kpiScore: number;
  semaforo: 'cumplido' | 'atencion' | 'critico';
}

export interface ContralorFilterState {
  año: string;
  periodo: string;
  claseDoc: string;
  sociedad: string;
  antiguedad: string;
  contralorSeleccionado: string;
  busqueda: string;
}
