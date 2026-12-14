export interface Tablero1Row {
  id: string;
  areaResponsable: string;
  sociedades: number;
  q1: number;
  q2: number;
  kpiGlobal: number;
  tendencia?: 'estable' | 'baja' | 'alza';
  evaluacion?: string;
}

export const TABLERO_1_DATA: Tablero1Row[] = [
  {
    id: 'boutiques',
    areaResponsable: 'Contraloría Boutiques',
    sociedades: 1,
    q1: 1.3,
    q2: 1.0,
    kpiGlobal: 1.2,
    tendencia: 'baja',
    evaluacion: 'Requiere Atención (Oportunidad de mejora en Q1 y Q2)',
  },
  {
    id: 'inmobiliaria',
    areaResponsable: 'Contraloría Inmobiliaria',
    sociedades: 20,
    q1: 3.0,
    q2: 3.0,
    kpiGlobal: 3.0,
    tendencia: 'estable',
    evaluacion: 'Sobresaliente (Meta 100% cumplida)',
  },
  {
    id: 'operativa',
    areaResponsable: 'Contraloría Operativa',
    sociedades: 8,
    q1: 3.0,
    q2: 3.0,
    kpiGlobal: 3.0,
    tendencia: 'estable',
    evaluacion: 'Sobresaliente (Meta 100% cumplida)',
  },
  {
    id: 'servicios',
    areaResponsable: 'Contraloría Servicios',
    sociedades: 9,
    q1: 3.0,
    q2: 3.0,
    kpiGlobal: 3.0,
    tendencia: 'estable',
    evaluacion: 'Sobresaliente (Meta 100% cumplida)',
  },
  {
    id: 'suburbia',
    areaResponsable: 'Contraloría Suburbia',
    sociedades: 6,
    q1: 3.0,
    q2: 3.0,
    kpiGlobal: 3.0,
    tendencia: 'estable',
    evaluacion: 'Sobresaliente (Meta 100% cumplida)',
  },
];

export const TABLERO_1_PROMEDIO: Tablero1Row = {
  id: 'promedio',
  areaResponsable: 'KPI PROMEDIO',
  sociedades: 44,
  q1: 2.7,
  q2: 2.7,
  kpiGlobal: 2.7,
  tendencia: 'estable',
  evaluacion: 'Promedio General Ponderado (Cumplimiento 90%)',
};
