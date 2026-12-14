export interface CarteraSociedadRow {
  id: string;
  sociedad: string;
  contralor: string;
  q1: number;
  q2: number;
  kpiGlobal: number;
}

export interface CarteraResponsableRow {
  id: string;
  areaResponsable: string;
  contralor: string;
  kpiQ1: number;
  kpiQ2: number;
  kpiGlobal: number;
}

export interface CarteraPartidaRow {
  id: string;
  partida: string;
  comentario?: string;
  areaResponsable: string;
  contralor: string;
  rangoPromedioPermitido: number;
  promedioQ1: number;
  promedioQ2: number;
  importePromedioQ1Q2: number;
  estatusGlobal: 'up' | 'down' | 'neutral';
  kpiGlobal: number;
  sociedadesAsociadas?: string[];
}

export const CARTERA_SOCIEDADES_DATA: CarteraSociedadRow[] = [
  {
    id: 'soc-110',
    sociedad: '110',
    contralor: 'Jazmín Romero',
    q1: 2.1,
    q2: 2.3,
    kpiGlobal: 2.2,
  },
  {
    id: 'soc-111',
    sociedad: '111',
    contralor: 'Jorge Ramírez',
    q1: 2.1,
    q2: 2.3,
    kpiGlobal: 2.2,
  },
  {
    id: 'soc-114',
    sociedad: '114',
    contralor: 'Jorge Ramírez',
    q1: 2.1,
    q2: 2.3,
    kpiGlobal: 2.2,
  },
];

export const CARTERA_RESPONSABLES_DATA: CarteraResponsableRow[] = [
  {
    id: 'resp-ci',
    areaResponsable: 'Control de Ingresos',
    contralor: 'Nelida Castro',
    kpiQ1: 2.3,
    kpiQ2: 2.2,
    kpiGlobal: 2.3,
  },
  {
    id: 'resp-nf',
    areaResponsable: 'Negocios Financieros',
    contralor: 'Jizel Kenedy',
    kpiQ1: 1.8,
    kpiQ2: 2.5,
    kpiGlobal: 2.2,
  },
];

export const CARTERA_PARTIDAS_DATA: CarteraPartidaRow[] = [
  {
    id: 'part-1',
    partida: 'TOTAL REJECT RE-ENTRY R-15',
    comentario: 'Diferencia derivado de ventas, pagos o devoluciones que no se aplicaron al cliente por erres o inconsistencias en el sistema',
    areaResponsable: 'Negocios Financieros',
    contralor: 'Jizel Kenedy',
    rangoPromedioPermitido: -167658,
    promedioQ1: -159342,
    promedioQ2: -160007,
    importePromedioQ1Q2: -159675,
    estatusGlobal: 'up',
    kpiGlobal: 2.5,
  },
  {
    id: 'part-2',
    partida: 'REJECT RE-ENTRY BATCHES ASMW Y GENERADOS R15',
    areaResponsable: 'Negocios Financieros',
    contralor: 'Jizel Kenedy',
    rangoPromedioPermitido: 913,
    promedioQ1: 1015,
    promedioQ2: 724,
    importePromedioQ1Q2: 869,
    estatusGlobal: 'up',
    kpiGlobal: 2.0,
  },
  {
    id: 'part-3',
    partida: 'TOTAL WAREHOUSED TRANSACTIONS R-33',
    areaResponsable: 'Negocios Financieros',
    contralor: 'Jizel Kenedy',
    rangoPromedioPermitido: 975,
    promedioQ1: 2637,
    promedioQ2: -781,
    importePromedioQ1Q2: 928,
    estatusGlobal: 'up',
    kpiGlobal: 2.0,
  },
  {
    id: 'part-4',
    partida: 'ESTACIONAMIENTOS',
    areaResponsable: 'Control de Ingresos',
    contralor: 'Nelida Castro',
    rangoPromedioPermitido: 23,
    promedioQ1: 21,
    promedioQ2: 22,
    importePromedioQ1Q2: 22,
    estatusGlobal: 'up',
    kpiGlobal: 2.5,
  },
  {
    id: 'part-5',
    partida: 'ENTRADAS Y SALIDAS WB (PDM)',
    areaResponsable: 'Control de Ingresos',
    contralor: 'Nelida Castro',
    rangoPromedioPermitido: 1056,
    promedioQ1: 1174,
    promedioQ2: 838,
    importePromedioQ1Q2: 1006,
    estatusGlobal: 'up',
    kpiGlobal: 2.3,
  },
  {
    id: 'part-6',
    partida: 'PARTIDAS EN CONCILIACIÓN CONTROL DE INGRESOS',
    areaResponsable: 'Control de Ingresos',
    contralor: 'Nelida Castro',
    rangoPromedioPermitido: -34,
    promedioQ1: -1,
    promedioQ2: -64,
    importePromedioQ1Q2: -33,
    estatusGlobal: 'up',
    kpiGlobal: 2.0,
  },
];
