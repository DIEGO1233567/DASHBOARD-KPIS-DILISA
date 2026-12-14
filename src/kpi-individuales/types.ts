export type TableroId = 'ejecutivo' | 'areas' | 'contralores' | 'riesgos' | 'tabla';

export interface RegistroControl {
  id: number;
  codigo: string;
  periodo: string;
  areaResponsable: string;
  contralorResponsable: string;
  kpiGlobal?: number;
  sociedad?: string;
  concatenado?: string;
  tipoRevision: string;
  titulo: string;
  estatus: 'Solventado' | 'En Proceso' | 'En Revisión' | 'Pendiente';
  nivelRiesgo: 'Bajo' | 'Medio' | 'Alto' | 'Crítico';
  porcentajeAvance: number;
  impactoFinanciero: number;
  diasAbierto: number;
  fechaCompromiso: string;
  observaciones: string;
  sedeOUnidad?: string;
}

export interface FilterState {
  periodo: string;
  areaResponsable: string;
  contralorResponsable: string;
  sociedad?: string;
  busqueda: string;
  estatus: string;
  nivelRiesgo: string;
}
