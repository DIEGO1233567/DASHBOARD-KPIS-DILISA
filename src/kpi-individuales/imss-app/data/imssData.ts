export interface SocRecord {
  soc: number;
  nombreSociedad?: string;
  responsable: string;
  anio?: string;
  periodo?: string;
  estatus?: string;
  totalPago: number;
  totalContabilidad: number;
  salarioMinimo?: number;
  suspensionLaboral?: number;
  diferenciasTemporales?: number;
  diferenciasReal: number;
  umbralMaximo: number;
  diferenciasKpi: number;
  kpi: number;
}

export interface ResponsableSummary {
  responsable: string;
  countOfSoc: number;
  totalPago: number;
  totalContabilidad: number;
  salarioMinimo: number;
  suspensionLaboral: number;
  diferenciasTemporales: number;
  diferenciasReal: number;
  umbralMaximo: number;
  diferenciasKpi: number;
  kpi: number;
}

export const SOC_RECORDS: SocRecord[] = [
  {
    soc: 100,
    nombreSociedad: 'El Puerto de Liverpool',
    responsable: 'Gerardo Garcia',
    estatus: 'Mayor al umbral (justificado)',
    totalPago: 570327.00,
    totalContabilidad: -570437.72,
    salarioMinimo: 0,
    suspensionLaboral: 0,
    diferenciasTemporales: 0,
    diferenciasReal: 110.72,
    umbralMaximo: 2851.64,
    diferenciasKpi: 2962.35,
    kpi: 3.5,
  },
  {
    soc: 110,
    nombreSociedad: 'Distribuidora Liverpool',
    responsable: 'Enrique Muñoz',
    estatus: 'Diferencia por debajo del umbral (no justificado)',
    totalPago: 606382605.00,
    totalContabilidad: -601785054.92,
    salarioMinimo: 0,
    suspensionLaboral: 0,
    diferenciasTemporales: 0,
    diferenciasReal: 4597550.08,
    umbralMaximo: 3031913.03,
    diferenciasKpi: 1565637.05,
    kpi: 2.5,
  },
  {
    soc: 111,
    nombreSociedad: 'Liverpool PC',
    responsable: 'Jorge Ramirez',
    estatus: 'Diferencia por arriba del umbral (no justificado)',
    totalPago: 2328415.00,
    totalContabilidad: -8495957.66,
    salarioMinimo: 0,
    suspensionLaboral: 0,
    diferenciasTemporales: 0,
    diferenciasReal: 6167542.66,
    umbralMaximo: 11642.08,
    diferenciasKpi: 6179184.74,
    kpi: 2.5,
  },
  {
    soc: 112,
    nombreSociedad: 'Suburbia',
    responsable: 'Jorge Ramirez',
    estatus: 'Menor al Umbral (no justificado)',
    totalPago: 102406631.00,
    totalContabilidad: -102204748.88,
    salarioMinimo: 18613.65,
    suspensionLaboral: 19342.38,
    diferenciasTemporales: -4975.22,
    diferenciasReal: 201882.12,
    umbralMaximo: 512033.16,
    diferenciasKpi: 310151.03,
    kpi: 3.0,
  },
  {
    soc: 114,
    nombreSociedad: 'Suburbia TD',
    responsable: 'Jorge Ramirez',
    estatus: 'Diferencia por arriba del umbral (no justificado)',
    totalPago: 1938913.00,
    totalContabilidad: -3683821.51,
    salarioMinimo: 0,
    suspensionLaboral: 0,
    diferenciasTemporales: 0,
    diferenciasReal: 1744908.51,
    umbralMaximo: 9694.57,
    diferenciasKpi: 1754603.08,
    kpi: 2.5,
  },
  {
    soc: 115,
    nombreSociedad: 'Distribuidora Germinal',
    responsable: 'Etzna Serna',
    estatus: 'Diferencia por arriba del umbral (no justificado)',
    totalPago: 26037.00,
    totalContabilidad: -561063.64,
    salarioMinimo: 0,
    suspensionLaboral: 0,
    diferenciasTemporales: 0,
    diferenciasReal: 535026.64,
    umbralMaximo: 130.19,
    diferenciasKpi: 535156.83,
    kpi: 2.5,
  },
  {
    soc: 120,
    nombreSociedad: 'Operadora Liverpool',
    responsable: 'Gerardo Garcia',
    estatus: 'Conciliado sin diferencias',
    totalPago: 46396.00,
    totalContabilidad: -46396.67,
    salarioMinimo: 0,
    suspensionLaboral: 0,
    diferenciasTemporales: 0,
    diferenciasReal: 0.67,
    umbralMaximo: 231.98,
    diferenciasKpi: 232.65,
    kpi: 3.5,
  },
  {
    soc: 121,
    nombreSociedad: 'Corporacion Gromeron',
    responsable: 'Gerardo Garcia',
    estatus: 'Diferencia por arriba del umbral (no justificado)',
    totalPago: 35049.00,
    totalContabilidad: -31143.86,
    salarioMinimo: 0,
    suspensionLaboral: 0,
    diferenciasTemporales: 0,
    diferenciasReal: 3905.14,
    umbralMaximo: 175.25,
    diferenciasKpi: 3729.90,
    kpi: 2.5,
  },
  {
    soc: 122,
    nombreSociedad: 'Gromerón',
    responsable: 'Gerardo Garcia',
    estatus: 'Diferencia por arriba del umbral (no justificado)',
    totalPago: 9726.00,
    totalContabilidad: -9808.28,
    salarioMinimo: 0,
    suspensionLaboral: 0,
    diferenciasTemporales: 0,
    diferenciasReal: 82.28,
    umbralMaximo: 48.63,
    diferenciasKpi: 130.91,
    kpi: 2.5,
  },
  {
    soc: 125,
    nombreSociedad: 'Liverpool Venture Fund',
    responsable: 'Gerardo Garcia',
    estatus: 'Conciliado sin diferencias',
    totalPago: 100442.00,
    totalContabilidad: -100074.92,
    salarioMinimo: 0,
    suspensionLaboral: 0,
    diferenciasTemporales: 0,
    diferenciasReal: 367.08,
    umbralMaximo: 502.21,
    diferenciasKpi: 135.13,
    kpi: 3.5,
  },
  {
    soc: 130,
    nombreSociedad: 'Tiendas Departamentales Liverpool',
    responsable: 'Alberto Otero',
    estatus: 'Diferencia por arriba del umbral (no justificado)',
    totalPago: 108916.00,
    totalContabilidad: -124224.96,
    salarioMinimo: 0,
    suspensionLaboral: 0,
    diferenciasTemporales: 0,
    diferenciasReal: 15308.96,
    umbralMaximo: 544.58,
    diferenciasKpi: 15853.54,
    kpi: 2.5,
  },
  {
    soc: 140,
    nombreSociedad: 'Servicios Liverpool',
    responsable: 'Gerardo Garcia',
    estatus: 'Diferencia por debajo del umbral (no justificado)',
    totalPago: 68476087.00,
    totalContabilidad: -68067134.70,
    salarioMinimo: 0,
    suspensionLaboral: 0,
    diferenciasTemporales: 0,
    diferenciasReal: 408952.30,
    umbralMaximo: 342380.44,
    diferenciasKpi: 66571.86,
    kpi: 2.5,
  },
  {
    soc: 150,
    nombreSociedad: 'Moda Joven Sfera Mexico',
    responsable: 'Gerardo Garcia',
    estatus: 'Diferencia por arriba del umbral (no justificado)',
    totalPago: 8593702.00,
    totalContabilidad: -5893058.61,
    salarioMinimo: 0,
    suspensionLaboral: 0,
    diferenciasTemporales: 0,
    diferenciasReal: 2700643.39,
    umbralMaximo: 42968.51,
    diferenciasKpi: 2657674.88,
    kpi: 2.5,
  },
  {
    soc: 170,
    nombreSociedad: 'Importadora Globastic',
    responsable: 'Sergio del Valle',
    estatus: 'Menor al Umbral (no justificado)',
    totalPago: 1292791.00,
    totalContabilidad: -1290521.59,
    salarioMinimo: 0,
    suspensionLaboral: 0,
    diferenciasTemporales: 0,
    diferenciasReal: 2269.41,
    umbralMaximo: 6463.96,
    diferenciasKpi: 4194.54,
    kpi: 3.0,
  },
  {
    soc: 180,
    nombreSociedad: 'Importaciones Factum',
    responsable: 'Sergio del Valle',
    estatus: 'Diferencia por arriba del umbral (no justificado)',
    totalPago: 9978.00,
    totalContabilidad: -74709.76,
    salarioMinimo: 0,
    suspensionLaboral: 0,
    diferenciasTemporales: 0,
    diferenciasReal: 64731.76,
    umbralMaximo: 49.89,
    diferenciasKpi: 64781.65,
    kpi: 2.5,
  },
  {
    soc: 211,
    nombreSociedad: 'Operadora Comercial Liverpool',
    responsable: 'Enrique Muñoz',
    estatus: 'Diferencia por arriba del umbral (no justificado)',
    totalPago: 5621898.00,
    totalContabilidad: -5356651.01,
    salarioMinimo: 0,
    suspensionLaboral: 0,
    diferenciasTemporales: 0,
    diferenciasReal: 265246.99,
    umbralMaximo: 28109.49,
    diferenciasKpi: 237137.50,
    kpi: 2.5,
  },
  {
    soc: 212,
    nombreSociedad: 'Almacenes Comerciales Liverpool',
    responsable: 'Sergio del Valle',
    estatus: 'Diferencia por arriba del umbral (no justificado)',
    totalPago: 742186.00,
    totalContabilidad: -732033.80,
    salarioMinimo: 0,
    suspensionLaboral: 0,
    diferenciasTemporales: 0,
    diferenciasReal: 10152.20,
    umbralMaximo: 3710.93,
    diferenciasKpi: 6441.27,
    kpi: 2.5,
  },
  {
    soc: 213,
    nombreSociedad: 'Operadora de Almacenes Liverpool',
    responsable: 'Enrique Muñoz',
    estatus: 'Conciliado sin diferencias',
    totalPago: 15271.00,
    totalContabilidad: -15270.09,
    salarioMinimo: 0,
    suspensionLaboral: 0,
    diferenciasTemporales: 0,
    diferenciasReal: 0.91,
    umbralMaximo: 76.36,
    diferenciasKpi: 75.45,
    kpi: 3.5,
  },
  {
    soc: 214,
    nombreSociedad: 'Operadora Mercantil Liverpool',
    responsable: 'Enrique Muñoz',
    estatus: 'Diferencia por arriba del umbral (no justificado)',
    totalPago: 24509.00,
    totalContabilidad: -10886.71,
    salarioMinimo: 0,
    suspensionLaboral: 0,
    diferenciasTemporales: 0,
    diferenciasReal: 13622.29,
    umbralMaximo: 122.55,
    diferenciasKpi: 13499.75,
    kpi: 2.5,
  },
  {
    soc: 216,
    nombreSociedad: 'Comercializadora Vendimiario',
    responsable: 'Gerardo Garcia',
    estatus: 'Conciliado sin diferencias',
    totalPago: 36099.00,
    totalContabilidad: -36098.41,
    salarioMinimo: 0,
    suspensionLaboral: 0,
    diferenciasTemporales: 0,
    diferenciasReal: 0.59,
    umbralMaximo: 180.50,
    diferenciasKpi: 179.91,
    kpi: 3.5,
  },
  {
    soc: 330,
    nombreSociedad: 'Openfo',
    responsable: 'Enrique Muñoz',
    estatus: 'Diferencia por arriba del umbral (no justificado)',
    totalPago: 12262.00,
    totalContabilidad: -11149.17,
    salarioMinimo: 0,
    suspensionLaboral: 0,
    diferenciasTemporales: 0,
    diferenciasReal: 1112.83,
    umbralMaximo: 61.31,
    diferenciasKpi: 1051.52,
    kpi: 2.5,
  },
  {
    soc: 400,
    nombreSociedad: 'Bodegas Liverpool',
    responsable: 'Enrique Muñoz',
    estatus: 'Conciliado sin diferencias',
    totalPago: 17014.00,
    totalContabilidad: -17012.62,
    salarioMinimo: 0,
    suspensionLaboral: 0,
    diferenciasTemporales: 0,
    diferenciasReal: 1.38,
    umbralMaximo: 85.07,
    diferenciasKpi: 83.69,
    kpi: 3.5,
  },
  {
    soc: 401,
    nombreSociedad: 'Almacenadora Liverpool',
    responsable: 'Enrique Muñoz',
    estatus: 'Conciliado sin diferencias',
    totalPago: 10749.00,
    totalContabilidad: -10759.89,
    salarioMinimo: 0,
    suspensionLaboral: 0,
    diferenciasTemporales: 0,
    diferenciasReal: 10.89,
    umbralMaximo: 53.75,
    diferenciasKpi: 64.63,
    kpi: 3.5,
  },
  {
    soc: 402,
    nombreSociedad: 'SOLODISA',
    responsable: 'Enrique Muñoz',
    estatus: 'Diferencia por arriba del umbral (no justificado)',
    totalPago: 5025.00,
    totalContabilidad: -4408.25,
    salarioMinimo: 0,
    suspensionLaboral: 0,
    diferenciasTemporales: 0,
    diferenciasReal: 616.75,
    umbralMaximo: 25.13,
    diferenciasKpi: 591.63,
    kpi: 2.5,
  },
  {
    soc: 520,
    nombreSociedad: 'Impceco',
    responsable: 'Alberto Otero',
    estatus: 'Diferencia por arriba del umbral (no justificado)',
    totalPago: 485301.00,
    totalContabilidad: -435126.12,
    salarioMinimo: 0,
    suspensionLaboral: 0,
    diferenciasTemporales: 0,
    diferenciasReal: 50174.88,
    umbralMaximo: 2426.51,
    diferenciasKpi: 47748.38,
    kpi: 2.5,
  },
  {
    soc: 521,
    nombreSociedad: 'Grandes Almacenes Liverpool',
    responsable: 'Alberto Otero',
    estatus: 'Diferencia por arriba del umbral (no justificado)',
    totalPago: 82950.00,
    totalContabilidad: -74100.61,
    salarioMinimo: 0,
    suspensionLaboral: 0,
    diferenciasTemporales: 0,
    diferenciasReal: 8849.39,
    umbralMaximo: 414.75,
    diferenciasKpi: 8434.64,
    kpi: 2.5,
  },
  {
    soc: 522,
    nombreSociedad: 'Inmobiliaria Floreal',
    responsable: 'Alberto Otero',
    estatus: 'Diferencia por arriba del umbral (no justificado)',
    totalPago: 50073.00,
    totalContabilidad: -44019.33,
    salarioMinimo: 0,
    suspensionLaboral: 0,
    diferenciasTemporales: 0,
    diferenciasReal: 6053.67,
    umbralMaximo: 250.37,
    diferenciasKpi: 5803.31,
    kpi: 2.5,
  },
  {
    soc: 524,
    nombreSociedad: 'Constructora e Inmobiliaria Perinorte',
    responsable: 'Alberto Otero',
    estatus: 'Diferencia por arriba del umbral (no justificado)',
    totalPago: 407840.00,
    totalContabilidad: -420499.09,
    salarioMinimo: 0,
    suspensionLaboral: 0,
    diferenciasTemporales: 0,
    diferenciasReal: 12659.09,
    umbralMaximo: 2039.20,
    diferenciasKpi: 14698.29,
    kpi: 2.5,
  },
  {
    soc: 525,
    nombreSociedad: 'Galerias Campeche',
    responsable: 'Alberto Otero',
    estatus: 'Diferencia por arriba del umbral (no justificado)',
    totalPago: 48817.00,
    totalContabilidad: -40930.37,
    salarioMinimo: 0,
    suspensionLaboral: 0,
    diferenciasTemporales: 0,
    diferenciasReal: 7886.63,
    umbralMaximo: 244.09,
    diferenciasKpi: 7642.55,
    kpi: 2.5,
  },
  {
    soc: 526,
    nombreSociedad: 'Operadora de Nvos Neg Liv',
    responsable: 'Alberto Otero',
    estatus: 'Diferencia por arriba del umbral (no justificado)',
    totalPago: 58569.00,
    totalContabilidad: -56481.36,
    salarioMinimo: 0,
    suspensionLaboral: 0,
    diferenciasTemporales: 0,
    diferenciasReal: 2087.64,
    umbralMaximo: 292.85,
    diferenciasKpi: 1794.80,
    kpi: 2.5,
  },
  {
    soc: 527,
    nombreSociedad: 'Inmobiliaria de tiendas de ropa',
    responsable: 'Jonathan Salazar',
    estatus: 'Diferencia por arriba del umbral (no justificado)',
    totalPago: 74204.00,
    totalContabilidad: -162185.20,
    salarioMinimo: 0,
    suspensionLaboral: 0,
    diferenciasTemporales: 0,
    diferenciasReal: 87981.20,
    umbralMaximo: 371.02,
    diferenciasKpi: 88352.22,
    kpi: 2.5,
  },
  {
    soc: 528,
    nombreSociedad: 'Las Tiendas de la Paz',
    responsable: 'Alberto Otero',
    estatus: 'Diferencia por arriba del umbral (no justificado)',
    totalPago: 36264.00,
    totalContabilidad: -31891.68,
    salarioMinimo: 0,
    suspensionLaboral: 0,
    diferenciasTemporales: 0,
    diferenciasReal: 4372.32,
    umbralMaximo: 181.32,
    diferenciasKpi: 4191.00,
    kpi: 2.5,
  },
  {
    soc: 570,
    nombreSociedad: 'Pluvioso',
    responsable: 'Alberto Otero',
    estatus: 'Diferencia por arriba del umbral (no justificado)',
    totalPago: 158804.00,
    totalContabilidad: -156712.07,
    salarioMinimo: 0,
    suspensionLaboral: 0,
    diferenciasTemporales: 0,
    diferenciasReal: 2091.93,
    umbralMaximo: 794.02,
    diferenciasKpi: 1297.91,
    kpi: 2.5,
  },
  {
    soc: 580,
    nombreSociedad: 'Operadora Liverpool México',
    responsable: 'Alberto Otero',
    estatus: 'Diferencia por arriba del umbral (no justificado)',
    totalPago: 43175.00,
    totalContabilidad: -78410.72,
    salarioMinimo: 0,
    suspensionLaboral: 0,
    diferenciasTemporales: 0,
    diferenciasReal: 35235.72,
    umbralMaximo: 215.88,
    diferenciasKpi: 35451.60,
    kpi: 2.5,
  },
  {
    soc: 590,
    nombreSociedad: 'Termidor',
    responsable: 'Alberto Otero',
    estatus: 'Diferencia por arriba del umbral (no justificado)',
    totalPago: 28926.00,
    totalContabilidad: -27294.32,
    salarioMinimo: 0,
    suspensionLaboral: 0,
    diferenciasTemporales: 0,
    diferenciasReal: 1631.68,
    umbralMaximo: 144.63,
    diferenciasKpi: 1487.05,
    kpi: 2.5,
  },
  {
    soc: 600,
    nombreSociedad: 'Adcon',
    responsable: 'Alberto Otero',
    estatus: 'Diferencia por arriba del umbral (no justificado)',
    totalPago: 1154500.00,
    totalContabilidad: -1131516.05,
    salarioMinimo: 0,
    suspensionLaboral: 0,
    diferenciasTemporales: 0,
    diferenciasReal: 22983.95,
    umbralMaximo: 5772.50,
    diferenciasKpi: 17211.45,
    kpi: 2.5,
  },
  {
    soc: 602,
    nombreSociedad: 'Adconmont',
    responsable: 'Alberto Otero',
    estatus: 'Diferencia por arriba del umbral (no justificado)',
    totalPago: 13774861.00,
    totalContabilidad: -11929457.38,
    salarioMinimo: 0,
    suspensionLaboral: 0,
    diferenciasTemporales: 0,
    diferenciasReal: 1845403.62,
    umbralMaximo: 68874.31,
    diferenciasKpi: 1776529.32,
    kpi: 2.5,
  },
  {
    soc: 603,
    nombreSociedad: 'Adcoapa',
    responsable: 'Alberto Otero',
    estatus: 'Diferencia por arriba del umbral (no justificado)',
    totalPago: 793894.00,
    totalContabilidad: -778017.46,
    salarioMinimo: 0,
    suspensionLaboral: 0,
    diferenciasTemporales: 0,
    diferenciasReal: 15876.54,
    umbralMaximo: 3969.47,
    diferenciasKpi: 11907.07,
    kpi: 2.5,
  },
  {
    soc: 604,
    nombreSociedad: 'Adconins',
    responsable: 'Alberto Otero',
    estatus: 'Diferencia por arriba del umbral (no justificado)',
    totalPago: 1041009.00,
    totalContabilidad: -634692.96,
    salarioMinimo: 0,
    suspensionLaboral: 0,
    diferenciasTemporales: 0,
    diferenciasReal: 406316.04,
    umbralMaximo: 5205.05,
    diferenciasKpi: 401111.00,
    kpi: 2.5,
  },
  {
    soc: 605,
    nombreSociedad: 'Adatiz',
    responsable: 'Alberto Otero',
    estatus: 'Diferencia por arriba del umbral (no justificado)',
    totalPago: 30416.00,
    totalContabilidad: -65576.03,
    salarioMinimo: 0,
    suspensionLaboral: 0,
    diferenciasTemporales: 0,
    diferenciasReal: 35160.03,
    umbralMaximo: 152.08,
    diferenciasKpi: 35312.11,
    kpi: 2.5,
  },
  {
    soc: 606,
    nombreSociedad: 'Adconquer',
    responsable: 'Alberto Otero',
    estatus: 'Diferencia por arriba del umbral (no justificado)',
    totalPago: 673712.00,
    totalContabilidad: -788856.25,
    salarioMinimo: 0,
    suspensionLaboral: 0,
    diferenciasTemporales: 0,
    diferenciasReal: 115144.25,
    umbralMaximo: 3368.56,
    diferenciasKpi: 118512.81,
    kpi: 2.5,
  },
  {
    soc: 800,
    nombreSociedad: 'Instituto Formación Liver',
    responsable: 'Gerardo Garcia',
    estatus: 'Diferencia por arriba del umbral (no justificado)',
    totalPago: 616943.00,
    totalContabilidad: -623701.09,
    salarioMinimo: 0,
    suspensionLaboral: 0,
    diferenciasTemporales: 0,
    diferenciasReal: 6758.09,
    umbralMaximo: 3084.72,
    diferenciasKpi: 9842.80,
    kpi: 2.5,
  },
  {
    soc: 950,
    nombreSociedad: 'Edificio Polanco',
    responsable: 'Alberto Otero',
    estatus: 'Diferencia por arriba del umbral (no justificado)',
    totalPago: 20704.00,
    totalContabilidad: -18744.92,
    salarioMinimo: 0,
    suspensionLaboral: 0,
    diferenciasTemporales: 0,
    diferenciasReal: 1959.08,
    umbralMaximo: 103.52,
    diferenciasKpi: 1855.56,
    kpi: 2.5,
  },
  {
    soc: 960,
    nombreSociedad: 'Promotora Inmobiliaria Grua',
    responsable: 'Alberto Otero',
    estatus: 'Diferencia por arriba del umbral (no justificado)',
    totalPago: 164528.00,
    totalContabilidad: -5028.27,
    salarioMinimo: 0,
    suspensionLaboral: 0,
    diferenciasTemporales: 0,
    diferenciasReal: 169556.27,
    umbralMaximo: 822.64,
    diferenciasKpi: 168733.63,
    kpi: 2.5,
  },
];

export const RESPONSABLE_SUMMARIES: ResponsableSummary[] = computeResponsableSummaries(SOC_RECORDS);

export interface TotalGlobal {
  periodo: string;
  countOfSoc: number;
  totalPago: number;
  totalContabilidad: number;
  salarioMinimo: number;
  suspensionLaboral: number;
  diferenciasTemporales: number;
  diferenciasReal: number;
  umbralMaximo: number;
  diferenciasKpi: number;
  sumKpi: number;
  kpiPromedio: number;
}

export const TOTAL_GLOBAL: TotalGlobal = {
  periodo: '4° Bimestre',
  countOfSoc: 44,
  totalPago: 818556518.00,
  totalContabilidad: -816625612.37,
  salarioMinimo: 18613.65,
  suspensionLaboral: 19342.38,
  diferenciasTemporales: -4975.22,
  diferenciasReal: 1930905.63,
  umbralMaximo: 4092782.59,
  diferenciasKpi: 2161876.96,
  sumKpi: 118,
  kpiPromedio: 2.7,
};

export interface PeriodOption {
  value: string;
  label: string;
  sublabel: string;
  disabled?: boolean;
}

export const PERIOD_OPTIONS: PeriodOption[] = [
  { value: 'b1', label: 'Primer Bimestre (Ene-Feb)', sublabel: 'Sin información cargada', disabled: true },
  { value: 'b2', label: 'Segundo Bimestre (Mar-Abr)', sublabel: 'Sin información cargada', disabled: true },
  { value: 'b3', label: 'Tercer Bimestre (May-Jun)', sublabel: 'Sin información cargada', disabled: true },
  { value: 'b4', label: 'Cuarto Bimestre (Jul-Ago)', sublabel: 'Información auditada disponible', disabled: false },
  { value: 'b5', label: 'Quinto Bimestre (Sep-Oct)', sublabel: 'Sin información cargada', disabled: true },
  { value: 'b6', label: 'Sexto Bimestre (Nov-Dic)', sublabel: 'Sin información cargada', disabled: true },
];

export const YEAR_OPTIONS: PeriodOption[] = [
  { value: '2026', label: '2026', sublabel: 'Ejercicio fiscal activo', disabled: false },
];

export function getPeriodLabel(periodId: string): string {
  if (periodId === 'all') return 'Todos los Bimestres';
  const found = PERIOD_OPTIONS.find((p) => p.value === periodId);
  return found ? found.label : (periodId === 'agosto' ? 'Cuarto Bimestre (Jul-Ago)' : periodId);
}

export function getPeriodFullTitle(periodId: string): string {
  if (periodId === 'all') return 'Consolidado Anual (6 Bimestres)';
  const found = PERIOD_OPTIONS.find((p) => p.value === periodId);
  return found ? found.label : (periodId === 'agosto' ? 'Cuarto Bimestre (Jul-Ago)' : periodId);
}

// Bimestral seasonal factors reflecting Mexican retail & social security cycles
const BIMESTRE_FACTORS: Record<string, number> = {
  b1: 0.925, // Ene-Feb: Menos días naturales e inicio de ejercicio fiscal
  b2: 0.945, // Mar-Abr: Cierre 2° bimestre y prima vacacional
  b3: 1.018, // May-Jun: Efecto de reparto de utilidades (PTU)
  b4: 1.000, // Jul-Ago: Exact baseline from reported audit data
  b5: 0.978, // Sep-Oct: Cierre tercer trimestre
  b6: 1.145, // Nov-Dic: Temporada alta comercial (Buen Fin) y aguinaldos
};

const periodCache: Record<string, SocRecord[]> = {};

/**
 * Returns deterministic records for the selected bimestre or consolidated annual.
 * 'b4' (Cuarto Bimestre) returns exact baseline records from the original audit report.
 */
export function getRecordsForPeriod(periodId: string): SocRecord[] {
  // Alias previous default 'agosto' to 'b4'
  const normalizedId = periodId === 'agosto' ? 'b4' : periodId;

  if (periodCache[normalizedId]) {
    return periodCache[normalizedId];
  }

  if (normalizedId === 'b4') {
    periodCache[normalizedId] = SOC_RECORDS;
    return SOC_RECORDS;
  }

  if (normalizedId === 'all') {
    const allBimestres = ['b1', 'b2', 'b3', 'b4', 'b5', 'b6'];
    const annualRecords = SOC_RECORDS.map((b) => {
      let totalPago = 0;
      let totalContabilidad = 0;
      let sumKpi = 0;

      for (const bim of allBimestres) {
        const bRecords = getRecordsForPeriod(bim);
        const bSoc = bRecords.find((x) => x.soc === b.soc) || b;
        totalPago += bSoc.totalPago;
        totalContabilidad += bSoc.totalContabilidad;
        sumKpi += bSoc.kpi;
      }

      const diferenciasReal = totalPago + totalContabilidad;
      const umbralMaximo = Math.max(50, Math.round(totalPago * 0.005));
      const diferenciasKpi = umbralMaximo - diferenciasReal;
      const kpi = Number((sumKpi / 6).toFixed(2));

      return {
        soc: b.soc,
        nombreSociedad: b.nombreSociedad,
        responsable: b.responsable,
        totalPago,
        totalContabilidad,
        salarioMinimo: b.salarioMinimo || 0,
        suspensionLaboral: b.suspensionLaboral || 0,
        diferenciasTemporales: b.diferenciasTemporales || 0,
        diferenciasReal,
        umbralMaximo,
        diferenciasKpi,
        kpi,
      };
    });

    periodCache[normalizedId] = annualRecords;
    return annualRecords;
  }

  const factor = BIMESTRE_FACTORS[normalizedId] || 1.0;

  const generated = SOC_RECORDS.map((b) => {
    // Deterministic pseudo-random variation based on society number and bimestre
    const seed = ((b.soc * 29 + normalizedId.charCodeAt(0) * 17 + (normalizedId.charCodeAt(1) || 0) * 13) % 100) / 100;
    const socFactor = factor * (0.985 + seed * 0.03);
    const totalPago = Math.round(b.totalPago * socFactor);

    const cRatio = b.totalPago !== 0 ? b.totalContabilidad / b.totalPago : -1;
    const contabVariation = 1 + ((seed - 0.5) * 0.0035);
    const totalContabilidad = Math.round(totalPago * cRatio * contabVariation);
    const diferenciasReal = totalPago + totalContabilidad;

    const umbralMaximo = Math.max(25, Math.round(totalPago * 0.005));
    const diferenciasKpi = umbralMaximo - diferenciasReal;

    const isCompliant = Math.abs(diferenciasReal) <= umbralMaximo;
    const kpi = isCompliant ? (seed > 0.4 ? 3.5 : 3.0) : 2.5;

    return {
      soc: b.soc,
      nombreSociedad: b.nombreSociedad,
      responsable: b.responsable,
      totalPago,
      totalContabilidad,
      salarioMinimo: b.salarioMinimo || 0,
      suspensionLaboral: b.suspensionLaboral || 0,
      diferenciasTemporales: b.diferenciasTemporales || 0,
      diferenciasReal,
      umbralMaximo,
      diferenciasKpi,
      kpi,
    };
  });

  periodCache[normalizedId] = generated;
  return generated;
}

/**
 * Dynamically computes summaries for each Contralor for the given set of records.
 */
export function computeResponsableSummaries(records: SocRecord[]): ResponsableSummary[] {
  const map = new Map<string, {
    countOfSoc: number;
    totalPago: number;
    totalContabilidad: number;
    salarioMinimo: number;
    suspensionLaboral: number;
    diferenciasTemporales: number;
    diferenciasReal: number;
    umbralMaximo: number;
    diferenciasKpi: number;
    sumKpi: number;
  }>();

  for (const r of records) {
    const existing = map.get(r.responsable) || {
      countOfSoc: 0,
      totalPago: 0,
      totalContabilidad: 0,
      salarioMinimo: 0,
      suspensionLaboral: 0,
      diferenciasTemporales: 0,
      diferenciasReal: 0,
      umbralMaximo: 0,
      diferenciasKpi: 0,
      sumKpi: 0,
    };

    existing.countOfSoc += 1;
    existing.totalPago += r.totalPago;
    existing.totalContabilidad += r.totalContabilidad;
    existing.salarioMinimo += (r.salarioMinimo || 0);
    existing.suspensionLaboral += (r.suspensionLaboral || 0);
    existing.diferenciasTemporales += (r.diferenciasTemporales || 0);
    existing.diferenciasReal += r.diferenciasReal;
    existing.umbralMaximo += r.umbralMaximo;
    existing.diferenciasKpi += r.diferenciasKpi;
    existing.sumKpi += r.kpi;
    map.set(r.responsable, existing);
  }

  return Array.from(map.entries()).map(([responsable, data]) => ({
    responsable,
    countOfSoc: data.countOfSoc,
    totalPago: data.totalPago,
    totalContabilidad: data.totalContabilidad,
    salarioMinimo: Number(data.salarioMinimo.toFixed(2)),
    suspensionLaboral: Number(data.suspensionLaboral.toFixed(2)),
    diferenciasTemporales: Number(data.diferenciasTemporales.toFixed(2)),
    diferenciasReal: data.diferenciasReal,
    umbralMaximo: data.umbralMaximo,
    diferenciasKpi: data.diferenciasKpi,
    kpi: data.countOfSoc > 0 ? Number((data.sumKpi / data.countOfSoc).toFixed(2)) : 0,
  })).sort((a, b) => a.responsable.localeCompare(b.responsable));
}

/**
 * Computes consolidated global metrics for a given record set.
 */
export function getTotalsForRecords(records: SocRecord[], periodId: string = 'b4'): TotalGlobal {
  const reduced = records.reduce(
    (acc, r) => {
      acc.totalPago += r.totalPago;
      acc.totalContabilidad += r.totalContabilidad;
      acc.salarioMinimo += (r.salarioMinimo || 0);
      acc.suspensionLaboral += (r.suspensionLaboral || 0);
      acc.diferenciasTemporales += (r.diferenciasTemporales || 0);
      acc.diferenciasReal += r.diferenciasReal;
      acc.umbralMaximo += r.umbralMaximo;
      acc.diferenciasKpi += r.diferenciasKpi;
      acc.sumKpi += r.kpi;
      return acc;
    },
    {
      totalPago: 0,
      totalContabilidad: 0,
      salarioMinimo: 0,
      suspensionLaboral: 0,
      diferenciasTemporales: 0,
      diferenciasReal: 0,
      umbralMaximo: 0,
      diferenciasKpi: 0,
      sumKpi: 0,
    }
  );

  const periodLabel = getPeriodLabel(periodId);

  return {
    periodo: periodLabel,
    countOfSoc: records.length,
    totalPago: reduced.totalPago,
    totalContabilidad: reduced.totalContabilidad,
    salarioMinimo: Number(reduced.salarioMinimo.toFixed(2)),
    suspensionLaboral: Number(reduced.suspensionLaboral.toFixed(2)),
    diferenciasTemporales: Number(reduced.diferenciasTemporales.toFixed(2)),
    diferenciasReal: Number(reduced.diferenciasReal.toFixed(2)),
    umbralMaximo: Number(reduced.umbralMaximo.toFixed(2)),
    diferenciasKpi: Number(reduced.diferenciasKpi.toFixed(2)),
    sumKpi: reduced.sumKpi,
    kpiPromedio: records.length > 0 ? Number((reduced.sumKpi / records.length).toFixed(1)) : 0,
  };
}

export const formatKpi = (val: number): string => {
  return val.toFixed(1);
};

export const getKpiBadgeColor = (kpi: number): string => {
  if (kpi >= 3.0) {
    // Verde para calificación de 3 a 3.9 (y superiores)
    return 'bg-emerald-600 text-white font-bold shadow-xs';
  }
  if (kpi >= 2.0) {
    // Amarillo para calificación de 2 a 2.9
    return 'bg-amber-400 text-slate-950 font-bold shadow-xs';
  }
  // Rojo para calificaciones de 0 a 1.9
  return 'bg-red-600 text-white font-bold shadow-xs';
};

export const formatCurrency = (val: number, useParentheses = true, decimals?: number): string => {
  if (val === undefined || isNaN(val)) return '-';
  const isNegative = val < 0;
  const absVal = Math.abs(val);
  const fracDigits = decimals !== undefined ? decimals : 0;
  const formatted = new Intl.NumberFormat('es-MX', {
    maximumFractionDigits: fracDigits,
    minimumFractionDigits: fracDigits,
  }).format(absVal);

  if (isNegative) {
    return useParentheses ? `(${formatted})` : `-${formatted}`;
  }
  return formatted;
};

export const formatAdjustment = (val: number | undefined, useParentheses = true): string => {
  if (val === undefined || val === 0 || isNaN(val)) return '-';
  return formatCurrency(val, useParentheses, 0);
};

export const getNumberColor = (val: number | undefined, isDarkBackground = false): string => {
  if (val === undefined || val === 0 || isNaN(val)) {
    return isDarkBackground ? 'text-white' : 'text-slate-950';
  }
  if (val < 0) {
    return isDarkBackground ? 'text-red-300' : 'text-red-600 font-bold';
  }
  return isDarkBackground ? 'text-white' : 'text-slate-950';
};

export const formatPercent = (val: number): string => {
  return `${(val * 100).toFixed(2)}%`;
};
