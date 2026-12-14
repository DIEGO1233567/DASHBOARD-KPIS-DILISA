export interface InventarioCtoVtasRow {
  periodo: string;
  sociedad: string;
  razonSocial: string;
  rubro: string;
  contralor: string;
  sistemaSap: string;
  sistemaBw: string;
  diferencia: string;
  kpi: number;
}

export interface PartidaConciliacionRow {
  periodo: string;
  sociedad: string;
  razonSocial: string;
  rubro: string;
  contralor: string;
  diferencia: string;
}

export const INVENTARIO_CTO_VTAS_ROWS: InventarioCtoVtasRow[] = [
  {
    periodo: 'Junio',
    sociedad: '110',
    razonSocial: 'Distribuidora Liverpool, S.A. de C.V.',
    rubro: 'Inventarios',
    contralor: 'Enrique Muñoz',
    sistemaSap: '35,776,295,287',
    sistemaBw: '34,107,202,298',
    diferencia: '(1,669,092,989)',
    kpi: 1.5,
  },
  {
    periodo: 'Junio',
    sociedad: '110',
    razonSocial: 'Distribuidora Liverpool, S.A. de C.V.',
    rubro: 'Costo de ventas',
    contralor: 'Enrique Muñoz',
    sistemaSap: '57,982,693,426',
    sistemaBw: '58,129,581,840',
    diferencia: '146,888,414',
    kpi: 1.5,
  },
];

export const PARTIDAS_CONCILIACION_INVENTARIO_ROWS: PartidaConciliacionRow[] = [
  {
    periodo: 'Junio',
    sociedad: '110',
    razonSocial: 'Distribuidora Liverpool, S.A. de C.V.',
    rubro: 'Inventarios',
    contralor: 'Enrique Muñoz',
    diferencia: '(1,669,092,989)',
  },
  {
    periodo: 'Junio',
    sociedad: '110',
    razonSocial: 'Distribuidora Liverpool, S.A. de C.V.',
    rubro: 'Cto de ventas',
    contralor: 'Enrique Muñoz',
    diferencia: '146,888,414',
  },
];

export interface DetalleConceptoRow {
  concepto: string;
  importe: string;
}

export const DETALLE_PARTIDAS_INVENTARIOS: DetalleConceptoRow[] = [
  { concepto: 'Mercancia en tránsito BW', importe: '1,081,245,410' },
  { concepto: 'Mercancia B2S', importe: '598,890,911' },
  { concepto: 'Artículos de Consignación', importe: '11,043,332' },
  { concepto: 'Diferencia por identificar', importe: '(22,086,664)' },
];

export const TOTAL_PARTIDAS_INVENTARIOS = '1,669,092,989';

export const DETALLE_PARTIDAS_COSTO_VENTAS: DetalleConceptoRow[] = [
  { concepto: 'Ajuste provisión de Merma', importe: '(144,561,913)' },
  { concepto: 'Mermas de octubre25 a marzo 26', importe: '(1,451,962)' },
  { concepto: 'Protección de precios', importe: '(873,867)' },
  { concepto: 'Sin identificar', importe: '(672)' },
];

export const TOTAL_PARTIDAS_COSTO_VENTAS = '(146,888,414)';

export const INVENTARIO_METADATA = {
  kpiGlobal: 1.5,
  q1: 1.5,
  q2: 1.5,
  contralorResponsable: 'ENRIQUE MUÑOZ',
  areaResponsable: 'INVENTARIOS Y COSTOS',
  sociedad: '110 - Distribuidora Liverpool, S.A. de C.V.',
};
