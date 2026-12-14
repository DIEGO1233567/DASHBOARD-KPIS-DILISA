export interface RubroDetailData {
  id: string;
  numero: number;
  nombre: string;
  subtitulo: string;
  kpiGlobal: number;
  q1: number;
  q2: number;
  contralorResponsable: string;
  areaResponsable: string;
  estatus: 'Cumplido' | 'En Proceso' | 'Atención';
  sociedadesData: {
    sociedad: string;
    contralor: string;
    q1: number;
    q2: number;
    kpi: number;
    partidasConciliadas: number;
    montoPromedio: string;
  }[];
}

export const RUBROS_DETAILS: Record<string, RubroDetailData> = {
  'rubro-inventario-cto-vtas': {
    id: 'rubro-inventario-cto-vtas',
    numero: 2,
    nombre: 'KPI INVENTARIO / COSTO DE VENTAS',
    subtitulo: 'Conciliación de inventarios físicos vs teóricos en almacenes, CEDIS y costo de ventas',
    kpiGlobal: 1.5,
    q1: 1.5,
    q2: 1.5,
    contralorResponsable: 'ENRIQUE MUÑOZ',
    areaResponsable: 'INVENTARIOS Y COSTOS',
    estatus: 'Atención',
    sociedadesData: [
      { sociedad: 'DISTRIBUIDORA LIVERPOOL S.A. DE C.V.', contralor: 'GUSTAVO ESPINOZA SANCHEZ', q1: 2.8, q2: 2.9, kpi: 2.8, partidasConciliadas: 42, montoPromedio: '$ 18,450,210' },
      { sociedad: 'SUBURBIA S. DE R.L. DE C.V.', contralor: 'GUSTAVO ESPINOZA SANCHEZ', q1: 2.5, q2: 2.7, kpi: 2.6, partidasConciliadas: 28, montoPromedio: '$ 8,920,150' },
      { sociedad: 'OPERADORA LIVERPOOL S.A. DE C.V.', contralor: 'ELENA ORTIZ ALVAREZ', q1: 2.7, q2: 2.8, kpi: 2.8, partidasConciliadas: 16, montoPromedio: '$ 5,140,800' },
      { sociedad: 'BODEGAS LIVERPOOL S.A. DE C.V.', contralor: 'ARMANDO HERNANDEZ PEÑA', q1: 2.4, q2: 2.7, kpi: 2.6, partidasConciliadas: 12, montoPromedio: '$ 3,610,400' },
    ],
  },
  'rubro-proveedores': {
    id: 'rubro-proveedores',
    numero: 3,
    nombre: 'KPI PROVEEDORES',
    subtitulo: 'Conciliación de saldos con proveedores comerciales y de servicios, CFDI y notas de crédito',
    kpiGlobal: 2.6,
    q1: 2.5,
    q2: 2.6,
    contralorResponsable: 'EUNICE SAN ROMAN',
    areaResponsable: 'CUENTAS POR PAGAR',
    estatus: 'En Proceso',
    sociedadesData: [
      { sociedad: 'DISTRIBUIDORA LIVERPOOL S.A. DE C.V.', contralor: 'ARMANDO HERNANDEZ PEÑA', q1: 2.4, q2: 2.6, kpi: 2.5, partidasConciliadas: 65, montoPromedio: '$ 34,890,100' },
      { sociedad: 'SUBURBIA S. DE R.L. DE C.V.', contralor: 'ARMANDO HERNANDEZ PEÑA', q1: 2.2, q2: 2.4, kpi: 2.3, partidasConciliadas: 48, montoPromedio: '$ 16,740,600' },
      { sociedad: 'OPERADORA LIVERPOOL S.A. DE C.V.', contralor: 'GUSTAVO ESPINOZA SANCHEZ', q1: 2.4, q2: 2.5, kpi: 2.4, partidasConciliadas: 22, montoPromedio: '$ 7,120,400' },
    ],
  },
  'rubro-iva': {
    id: 'rubro-iva',
    numero: 4,
    nombre: 'KPI IVA (IMPUESTO AL VALOR AGREGADO)',
    subtitulo: 'Conciliación mensual de IVA acreditable contra IVA trasladado, saldos a favor y devoluciones SAT',
    kpiGlobal: 2.6,
    q1: 2.5,
    q2: 2.6,
    contralorResponsable: 'SERGIO ALFREDO MEZA MEZA',
    areaResponsable: 'FISCAL Y TRIBUTARIO',
    estatus: 'Cumplido',
    sociedadesData: [
      { sociedad: 'EL PUERTO DE LIVERPOOL S.A.B. DE C.V.', contralor: 'SERGIO ALFREDO MEZA MEZA', q1: 3.0, q2: 3.0, kpi: 3.0, partidasConciliadas: 15, montoPromedio: '$ 48,500,000' },
      { sociedad: 'DISTRIBUIDORA LIVERPOOL S.A. DE C.V.', contralor: 'SERGIO ALFREDO MEZA MEZA', q1: 2.8, q2: 3.0, kpi: 2.9, partidasConciliadas: 20, montoPromedio: '$ 31,200,000' },
      { sociedad: 'SUBURBIA S. DE R.L. DE C.V.', contralor: 'ARMANDO HERNANDEZ PEÑA', q1: 2.7, q2: 2.9, kpi: 2.8, partidasConciliadas: 12, montoPromedio: '$ 14,800,000' },
    ],
  },
  'rubro-isr': {
    id: 'rubro-isr',
    numero: 5,
    nombre: 'KPI ISR (IMPUESTO SOBRE LA RENTA)',
    subtitulo: 'Determinación de provisión de ISR corporativo, pagos provisionales y cálculo de impuestos diferidos',
    kpiGlobal: 3.0,
    q1: 3.0,
    q2: 3.0,
    contralorResponsable: 'SERGIO ALFREDO MEZA MEZA',
    areaResponsable: 'FISCAL Y TRIBUTARIO',
    estatus: 'Cumplido',
    sociedadesData: [
      { sociedad: 'EL PUERTO DE LIVERPOOL S.A.B. DE C.V.', contralor: 'SERGIO ALFREDO MEZA MEZA', q1: 3.0, q2: 3.0, kpi: 3.0, partidasConciliadas: 8, montoPromedio: '$ 85,200,000' },
      { sociedad: 'DISTRIBUIDORA LIVERPOOL S.A. DE C.V.', contralor: 'SERGIO ALFREDO MEZA MEZA', q1: 3.0, q2: 3.0, kpi: 3.0, partidasConciliadas: 10, montoPromedio: '$ 62,400,000' },
      { sociedad: 'SUBURBIA S. DE R.L. DE C.V.', contralor: 'ARMANDO HERNANDEZ PEÑA', q1: 2.9, q2: 3.0, kpi: 3.0, partidasConciliadas: 6, montoPromedio: '$ 28,100,000' },
    ],
  },
  'rubro-imss': {
    id: 'rubro-imss',
    numero: 6,
    nombre: 'KPI IMSS, SAR E INFONAVIT',
    subtitulo: 'Conciliación de cuotas obrero-patronales, cédulas SUA/SIPARE y retenciones de seguridad social',
    kpiGlobal: 3.0,
    q1: 3.0,
    q2: 3.0,
    contralorResponsable: 'GUSTAVO ESPINOZA SANCHEZ',
    areaResponsable: 'RECURSOS HUMANOS Y NÓMINAS',
    estatus: 'En Proceso',
    sociedadesData: [
      { sociedad: 'DISTRIBUIDORA LIVERPOOL S.A. DE C.V.', contralor: 'GUSTAVO ESPINOZA SANCHEZ', q1: 3.0, q2: 3.0, kpi: 3.0, partidasConciliadas: 18, montoPromedio: '$ 24,500,000' },
      { sociedad: 'SUBURBIA S. DE R.L. DE C.V.', contralor: 'GUSTAVO ESPINOZA SANCHEZ', q1: 2.9, q2: 3.0, kpi: 3.0, partidasConciliadas: 14, montoPromedio: '$ 12,800,000' },
      { sociedad: 'OPERADORA LIVERPOOL S.A. DE C.V.', contralor: 'ELENA ORTIZ ALVAREZ', q1: 2.9, q2: 3.0, kpi: 3.0, partidasConciliadas: 9, montoPromedio: '$ 8,400,000' },
    ],
  },
  'rubro-pagos-anticipados': {
    id: 'rubro-pagos-anticipados',
    numero: 7,
    nombre: 'KPI PAGOS ANTICIPADOS',
    subtitulo: 'Control y amortización sistemática de pólizas de seguro, rentas anticipadas y licencias de software',
    kpiGlobal: 2.8,
    q1: 2.7,
    q2: 2.9,
    contralorResponsable: 'SERGIO ALFREDO MEZA MEZA',
    areaResponsable: 'FINANZAS Y TESORERÍA',
    estatus: 'En Proceso',
    sociedadesData: [
      { sociedad: 'EL PUERTO DE LIVERPOOL S.A.B. DE C.V.', contralor: 'SERGIO ALFREDO MEZA MEZA', q1: 2.9, q2: 3.0, kpi: 3.0, partidasConciliadas: 24, montoPromedio: '$ 12,300,500' },
      { sociedad: 'DISTRIBUIDORA LIVERPOOL S.A. DE C.V.', contralor: 'SERGIO ALFREDO MEZA MEZA', q1: 2.8, q2: 2.9, kpi: 2.8, partidasConciliadas: 18, montoPromedio: '$ 6,420,000' },
      { sociedad: 'SUBURBIA S. DE R.L. DE C.V.', contralor: 'ELENA ORTIZ ALVAREZ', q1: 2.5, q2: 2.8, kpi: 2.6, partidasConciliadas: 14, montoPromedio: '$ 3,850,200' },
    ],
  },
  'rubro-intercompanias': {
    id: 'rubro-intercompanias',
    numero: 8,
    nombre: 'KPI INTEREMPRESAS',
    subtitulo: 'Informe de Partidas Abiertas por Sociedad y Contralor (98,983 partidas)',
    kpiGlobal: 2.7,
    q1: 2.6,
    q2: 2.8,
    contralorResponsable: 'ELENA ORTIZ ALVAREZ',
    areaResponsable: 'CONSOLIDACIÓN FINANCIERA',
    estatus: 'Cumplido',
    sociedadesData: [
      { sociedad: 'EL PUERTO DE LIVERPOOL S.A.B. DE C.V.', contralor: 'ELENA ORTIZ ALVAREZ', q1: 2.7, q2: 2.8, kpi: 2.8, partidasConciliadas: 41820, montoPromedio: '$ 64,527,190' },
      { sociedad: 'OPERADORA LIVERPOOL S.A. DE C.V.', contralor: 'ELENA ORTIZ ALVAREZ', q1: 2.7, q2: 2.8, kpi: 2.8, partidasConciliadas: 12300, montoPromedio: '$ 16,592,706' },
      { sociedad: 'DISTRIBUIDORA LIVERPOOL S.A. DE C.V.', contralor: 'SERGIO ALFREDO MEZA MEZA', q1: 2.6, q2: 2.7, kpi: 2.7, partidasConciliadas: 14763, montoPromedio: '$ 22,701,350' },
      { sociedad: 'SUBURBIA S. DE R.L. DE C.V.', contralor: 'ARMANDO HERNANDEZ PEÑA', q1: 2.4, q2: 2.5, kpi: 2.5, partidasConciliadas: 8128, montoPromedio: '$ 13,242,411' },
      { sociedad: 'SERVICIOS COMERCIALES LIVERPOOL S.A.', contralor: 'GUSTAVO ESPINOZA SANCHEZ', q1: 2.8, q2: 2.9, kpi: 2.9, partidasConciliadas: 2598, montoPromedio: '$ 3,584,210' },
    ],
  },
  'rubro-asociados': {
    id: 'rubro-asociados',
    numero: 9,
    nombre: 'KPI ASOCIADOS',
    subtitulo: 'Conciliación de nómina, préstamos a asociados, fondo de ahorro, retenciones sindicales e IMSS/INFONAVIT',
    kpiGlobal: 3.0,
    q1: 2.9,
    q2: 3.0,
    contralorResponsable: 'GUSTAVO ESPINOZA SANCHEZ',
    areaResponsable: 'RECURSOS HUMANOS Y NÓMINAS',
    estatus: 'Cumplido',
    sociedadesData: [
      { sociedad: 'DISTRIBUIDORA LIVERPOOL S.A. DE C.V.', contralor: 'GUSTAVO ESPINOZA SANCHEZ', q1: 3.0, q2: 3.0, kpi: 3.0, partidasConciliadas: 18, montoPromedio: '$ 41,200,000' },
      { sociedad: 'SUBURBIA S. DE R.L. DE C.V.', contralor: 'GUSTAVO ESPINOZA SANCHEZ', q1: 2.9, q2: 3.0, kpi: 3.0, partidasConciliadas: 14, montoPromedio: '$ 22,500,000' },
      { sociedad: 'OPERADORA LIVERPOOL S.A. DE C.V.', contralor: 'ELENA ORTIZ ALVAREZ', q1: 2.9, q2: 3.0, kpi: 3.0, partidasConciliadas: 9, montoPromedio: '$ 11,300,000' },
    ],
  },
  'rubro-cuentas-mayor': {
    id: 'rubro-cuentas-mayor',
    numero: 10,
    nombre: 'KPI CUENTAS DE MAYOR',
    subtitulo: 'Monitoreo de partidas abiertas, depuración de cuentas de balance y conciliación de libros auxiliares',
    kpiGlobal: 2.6,
    q1: 2.5,
    q2: 2.7,
    contralorResponsable: 'ARMANDO HERNANDEZ PEÑA',
    areaResponsable: 'CONTABILIDAD GENERAL',
    estatus: 'En Proceso',
    sociedadesData: [
      { sociedad: 'EL PUERTO DE LIVERPOOL S.A.B. DE C.V.', contralor: 'ARMANDO HERNANDEZ PEÑA', q1: 2.7, q2: 2.8, kpi: 2.8, partidasConciliadas: 38, montoPromedio: '$ 27,600,000' },
      { sociedad: 'DISTRIBUIDORA LIVERPOOL S.A. DE C.V.', contralor: 'ARMANDO HERNANDEZ PEÑA', q1: 2.5, q2: 2.7, kpi: 2.6, partidasConciliadas: 29, montoPromedio: '$ 19,400,000' },
      { sociedad: 'SUBURBIA S. DE R.L. DE C.V.', contralor: 'ELENA ORTIZ ALVAREZ', q1: 2.4, q2: 2.6, kpi: 2.5, partidasConciliadas: 22, montoPromedio: '$ 11,800,000' },
    ],
  },
  'rubro-ligado-cont-elect': {
    id: 'rubro-ligado-cont-elect',
    numero: 11,
    nombre: 'KPI LIGADO CONTABILIDAD ELECTRÓNICA',
    subtitulo: 'Matriz de control de ligas contables electrónicas y áreas (44 Sociedades)',
    kpiGlobal: 2.9,
    q1: 3.0,
    q2: 2.8,
    contralorResponsable: 'CONTRALORÍA GENERAL',
    areaResponsable: 'CONTRALORÍA GENERAL',
    estatus: 'Cumplido',
    sociedadesData: [
      { sociedad: 'EL PUERTO DE LIVERPOOL S.A.B. DE C.V.', contralor: 'Gerardo García', q1: 3.0, q2: 2.9, kpi: 2.9, partidasConciliadas: 44, montoPromedio: '$ 85,000,000' },
      { sociedad: 'OPERADORA COMERCIAL LIVERPOOL S.A. DE C.V.', contralor: 'Enrique Muñoz', q1: 2.9, q2: 2.9, kpi: 2.9, partidasConciliadas: 24, montoPromedio: '$ 45,000,000' },
      { sociedad: 'TIENDAS DEPARTAMENTALES LIVERPOOL S.A. DE C.V.', contralor: 'Alberto Otero', q1: 3.0, q2: 2.9, kpi: 3.0, partidasConciliadas: 30, montoPromedio: '$ 52,000,000' },
    ],
  },
  'rubro-conc-ing-mercaderias': {
    id: 'rubro-conc-ing-mercaderias',
    numero: 12,
    nombre: 'KPI CONCILIACIÓN DE INGRESOS MERCADERIAS PDM-BW-CO-ECC',
    subtitulo: 'Conciliación de diferencias entre sistemas comerciales POS, almacenes WMS y contabilidad central SAP',
    kpiGlobal: 3.2,
    q1: 3.5,
    q2: 2.8,
    contralorResponsable: 'NELIDA CASTRO',
    areaResponsable: 'CONTROL DE INGRESOS',
    estatus: 'Cumplido',
    sociedadesData: [
      { sociedad: 'DISTRIBUIDORA LIVERPOOL S.A. DE C.V.', contralor: 'ELENA ORTIZ ALVAREZ', q1: 2.3, q2: 2.5, kpi: 2.4, partidasConciliadas: 54, montoPromedio: '$ 21,300,000' },
      { sociedad: 'SUBURBIA S. DE R.L. DE C.V.', contralor: 'ELENA ORTIZ ALVAREZ', q1: 2.1, q2: 2.3, kpi: 2.2, partidasConciliadas: 36, montoPromedio: '$ 14,200,000' },
      { sociedad: 'OPERADORA LIVERPOOL S.A. DE C.V.', contralor: 'ARMANDO HERNANDEZ PEÑA', q1: 2.2, q2: 2.4, kpi: 2.3, partidasConciliadas: 18, montoPromedio: '$ 6,700,000' },
    ],
  },
};
