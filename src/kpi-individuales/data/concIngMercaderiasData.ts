export interface VariacionSistemaRow {
  id: string;
  periodo: 'Q1' | 'Q2' | 'Q3' | 'Q1+Q2' | 'TODOS';
  variacion: string;
  ventaPdm: string;
  ventaEcc: string;
  ventaBw: string;
  ventaCo: string;
  difVentas: string;
  kpi: number;
  bwIsRed?: boolean;
}

export interface VariacionPeriodoBlock {
  periodo: 'Q1' | 'Q2' | 'Q3' | 'todos';
  nombre: string;
  rows: VariacionSistemaRow[];
  totales: {
    periodo?: string;
    variacion: string;
    ventaPdm: string;
    ventaEcc: string;
    ventaBw: string;
    ventaCo: string;
    difVentas: string;
    kpi: number;
  };
}

export const CONC_ING_MERCADERIAS_METADATA = {
  area: 'CONTROL DE INGRESOS',
  responsable: 'NELIDA CASTRO',
  sociedad: '110- Distribuidora Liverpool, SA de CV',
  kpiGlobal: 3.0,
  q1: 3.5,
  q2: 2.8,
  q3: 2.8,
};

export const CONC_ING_MERCADERIAS_Q1_ROWS: VariacionSistemaRow[] = [
  {
    id: 'q1-pdm-ecc',
    periodo: 'Q1',
    variacion: 'PDM CON ECC',
    ventaPdm: '33,755,975,920',
    ventaEcc: '(33,755,975,948)',
    ventaBw: '',
    ventaCo: '',
    difVentas: '(28)',
    kpi: 3.5,
  },
  {
    id: 'q1-bw-pdm',
    periodo: 'Q1',
    variacion: 'BW CON PDM',
    ventaPdm: '33,755,975,920',
    ventaEcc: '',
    ventaBw: '33,755,976,345',
    ventaCo: '',
    difVentas: '(425)',
    kpi: 3.5,
  },
  {
    id: 'q1-ecc-bw',
    periodo: 'Q1',
    variacion: 'ECC CON BW',
    ventaPdm: '',
    ventaEcc: '(33,755,975,948)',
    ventaBw: '33,755,976,345',
    ventaCo: '',
    difVentas: '397',
    kpi: 3.5,
  },
  {
    id: 'q1-co-bw',
    periodo: 'Q1',
    variacion: 'CO CON BW',
    ventaPdm: '',
    ventaEcc: '',
    ventaBw: '33,755,976,345',
    ventaCo: '33,755,975,948',
    difVentas: '397',
    kpi: 3.5,
  },
  {
    id: 'q1-co-pdm',
    periodo: 'Q1',
    variacion: 'CO CON PDM',
    ventaPdm: '33,755,975,920',
    ventaEcc: '',
    ventaBw: '',
    ventaCo: '33,755,975,948',
    difVentas: '(28)',
    kpi: 3.5,
  },
  {
    id: 'q1-co-ecc',
    periodo: 'Q1',
    variacion: 'CO CON ECC',
    ventaPdm: '',
    ventaEcc: '(33,755,975,948)',
    ventaBw: '',
    ventaCo: '33,755,975,948',
    difVentas: '-',
    kpi: 3.5,
  },
];

export const CONC_ING_MERCADERIAS_Q1_TOTAL = {
  variacion: 'TOTALES',
  ventaPdm: '101,267,927,761',
  ventaEcc: '(101,267,927,844)',
  ventaBw: '101,267,929,035',
  ventaCo: '101,267,927,844',
  difVentas: '314',
  kpi: 3.5,
};

export const CONC_ING_MERCADERIAS_Q2_ROWS: VariacionSistemaRow[] = [
  {
    id: 'q2-pdm-ecc',
    periodo: 'Q2',
    variacion: 'PDM CON ECC',
    ventaPdm: '44,754,143,955',
    ventaEcc: '(44,754,143,984)',
    ventaBw: '',
    ventaCo: '',
    difVentas: '(29)',
    kpi: 3.5,
  },
  {
    id: 'q2-bw-pdm',
    periodo: 'Q2',
    variacion: 'BW CON PDM',
    ventaPdm: '44,754,143,955',
    ventaEcc: '',
    ventaBw: '44,754,129,533',
    ventaCo: '',
    difVentas: '14,423',
    kpi: 2.0,
    bwIsRed: true,
  },
  {
    id: 'q2-ecc-bw',
    periodo: 'Q2',
    variacion: 'ECC CON BW',
    ventaPdm: '',
    ventaEcc: '(44,754,143,984)',
    ventaBw: '44,754,129,533',
    ventaCo: '',
    difVentas: '(14,452)',
    kpi: 2.0,
    bwIsRed: true,
  },
  {
    id: 'q2-co-bw',
    periodo: 'Q2',
    variacion: 'CO CON BW',
    ventaPdm: '',
    ventaEcc: '',
    ventaBw: '44,754,129,533',
    ventaCo: '44,754,143,984',
    difVentas: '(14,452)',
    kpi: 2.0,
    bwIsRed: true,
  },
  {
    id: 'q2-co-pdm',
    periodo: 'Q2',
    variacion: 'CO CON PDM',
    ventaPdm: '44,754,143,955',
    ventaEcc: '',
    ventaBw: '',
    ventaCo: '44,754,143,984',
    difVentas: '(29)',
    kpi: 3.5,
  },
  {
    id: 'q2-co-ecc',
    periodo: 'Q2',
    variacion: 'CO CON ECC',
    ventaPdm: '',
    ventaEcc: '(44,754,143,984)',
    ventaBw: '',
    ventaCo: '44,754,143,984',
    difVentas: '-',
    kpi: 3.5,
  },
];

export const CONC_ING_MERCADERIAS_Q2_TOTAL = {
  variacion: 'TOTALES',
  ventaPdm: '134,262,431,866',
  ventaEcc: '(134,262,431,953)',
  ventaBw: '134,262,388,598',
  ventaCo: '134,262,431,953',
  difVentas: '(14,538)',
  kpi: 2.8,
};

export const CONC_ING_MERCADERIAS_Q3_ROWS: VariacionSistemaRow[] = [
  {
    id: 'q3-pdm-ecc',
    periodo: 'Q3',
    variacion: 'PDM CON ECC',
    ventaPdm: '36,527,743,091',
    ventaEcc: '(36,527,743,128)',
    ventaBw: '',
    ventaCo: '',
    difVentas: '(36.17)',
    kpi: 3.5,
  },
  {
    id: 'q3-bw-pdm',
    periodo: 'Q3',
    variacion: 'BW CON PDM',
    ventaPdm: '36,527,743,091',
    ventaEcc: '',
    ventaBw: '36,527,728,017',
    ventaCo: '',
    difVentas: '15,074.18',
    kpi: 2.0,
    bwIsRed: true,
  },
  {
    id: 'q3-ecc-bw',
    periodo: 'Q3',
    variacion: 'ECC CON BW',
    ventaPdm: '',
    ventaEcc: '(36,527,743,128)',
    ventaBw: '36,527,728,017',
    ventaCo: '',
    difVentas: '(15,110.35)',
    kpi: 2.0,
    bwIsRed: true,
  },
  {
    id: 'q3-co-bw',
    periodo: 'Q3',
    variacion: 'CO CON BW',
    ventaPdm: '',
    ventaEcc: '',
    ventaBw: '36,527,728,017',
    ventaCo: '36,527,743,128',
    difVentas: '(15,110.35)',
    kpi: 2.0,
    bwIsRed: true,
  },
  {
    id: 'q3-co-pdm',
    periodo: 'Q3',
    variacion: 'CO CON PDM',
    ventaPdm: '36,527,743,091',
    ventaEcc: '',
    ventaBw: '',
    ventaCo: '36,527,743,128',
    difVentas: '(36.17)',
    kpi: 3.5,
  },
  {
    id: 'q3-co-ecc',
    periodo: 'Q3',
    variacion: 'CO CON ECC',
    ventaPdm: '',
    ventaEcc: '(36,527,743,128)',
    ventaBw: '',
    ventaCo: '36,527,743,128',
    difVentas: '-',
    kpi: 3.5,
  },
];

export const CONC_ING_MERCADERIAS_Q3_TOTAL = {
  variacion: 'TOTALES',
  ventaPdm: '109,583,229,274',
  ventaEcc: '(109,583,229,383)',
  ventaBw: '109,583,184,051',
  ventaCo: '109,583,229,383',
  difVentas: '(15,219)',
  kpi: 2.8,
};

export const CONC_ING_MERCADERIAS_TODOS_ROWS: VariacionSistemaRow[] = [
  {
    id: 'todos-pdm-ecc',
    periodo: 'TODOS',
    variacion: 'PDM CON ECC',
    ventaPdm: '115,037,862,966',
    ventaEcc: '(115,037,863,060)',
    ventaBw: '',
    ventaCo: '',
    difVentas: '(93)',
    kpi: 3.5,
  },
  {
    id: 'todos-bw-pdm',
    periodo: 'TODOS',
    variacion: 'BW CON PDM',
    ventaPdm: '115,037,862,966',
    ventaEcc: '',
    ventaBw: '115,037,833,895',
    ventaCo: '',
    difVentas: '29,072',
    kpi: 2.5,
    bwIsRed: true,
  },
  {
    id: 'todos-ecc-bw',
    periodo: 'TODOS',
    variacion: 'ECC CON BW',
    ventaPdm: '',
    ventaEcc: '(115,037,863,060)',
    ventaBw: '115,037,833,895',
    ventaCo: '',
    difVentas: '(29,165)',
    kpi: 2.5,
    bwIsRed: true,
  },
  {
    id: 'todos-co-bw',
    periodo: 'TODOS',
    variacion: 'CO CON BW',
    ventaPdm: '',
    ventaEcc: '',
    ventaBw: '115,037,833,895',
    ventaCo: '115,037,863,060',
    difVentas: '(29,165)',
    kpi: 2.5,
    bwIsRed: true,
  },
  {
    id: 'todos-co-pdm',
    periodo: 'TODOS',
    variacion: 'CO CON PDM',
    ventaPdm: '115,037,862,966',
    ventaEcc: '',
    ventaBw: '',
    ventaCo: '115,037,863,060',
    difVentas: '(93)',
    kpi: 3.5,
  },
  {
    id: 'todos-co-ecc',
    periodo: 'TODOS',
    variacion: 'CO CON ECC',
    ventaPdm: '',
    ventaEcc: '(115,037,863,060)',
    ventaBw: '',
    ventaCo: '115,037,863,060',
    difVentas: '-',
    kpi: 3.5,
  },
];

export const CONC_ING_MERCADERIAS_TODOS_TOTAL = {
  periodo: 'TODOS',
  variacion: 'TOTALES',
  ventaPdm: '345,113,588,901',
  ventaEcc: '(345,113,589,180)',
  ventaBw: '345,113,501,684',
  ventaCo: '345,113,589,180',
  difVentas: '(29,443)',
  kpi: 3.0,
};

export const CONC_ING_MERCADERIAS_TODOS_BLOCK: VariacionPeriodoBlock = {
  periodo: 'todos',
  nombre: 'Todos los Periodos (Q1 + Q2 + Q3 Consolidado)',
  rows: CONC_ING_MERCADERIAS_TODOS_ROWS,
  totales: CONC_ING_MERCADERIAS_TODOS_TOTAL,
};

export const CONC_ING_MERCADERIAS_BLOCKS: VariacionPeriodoBlock[] = [
  {
    periodo: 'Q1',
    nombre: 'Primer Trimestre (Q1)',
    rows: CONC_ING_MERCADERIAS_Q1_ROWS,
    totales: CONC_ING_MERCADERIAS_Q1_TOTAL,
  },
  {
    periodo: 'Q2',
    nombre: 'Segundo Trimestre (Q2)',
    rows: CONC_ING_MERCADERIAS_Q2_ROWS,
    totales: CONC_ING_MERCADERIAS_Q2_TOTAL,
  },
  {
    periodo: 'Q3',
    nombre: '3 TRIMESTRE',
    rows: CONC_ING_MERCADERIAS_Q3_ROWS,
    totales: CONC_ING_MERCADERIAS_Q3_TOTAL,
  },
];

// Compatibilidad hacia atrás
export const CONC_ING_MERCADERIAS_ROWS = CONC_ING_MERCADERIAS_Q1_ROWS;
export const CONC_ING_MERCADERIAS_TOTAL = CONC_ING_MERCADERIAS_Q1_TOTAL;

