import type {
  IvaResumenContralorRow,
  IvaDetalleSociedadRow,
  IvaMovimientosSociedadRow,
} from '../data/ivaData';
import type { IsrContralorRow, IsrSociedadRow } from '../data/isrData';

export const ALL_KPI_IDS = [
  'rubro-cartera-credito',
  'rubro-inventario-cto-vtas',
  'rubro-proveedores',
  'rubro-iva',
  'rubro-isr',
  'rubro-imss',
  'rubro-pagos-anticipados',
  'rubro-intercompanias',
  'rubro-asociados',
  'rubro-cuentas-mayor',
  'rubro-ligado-cont-elect',
  'rubro-conc-ing-mercaderias',
] as const;

export type KpiId = (typeof ALL_KPI_IDS)[number];

export interface KpiCatalogItem {
  id: KpiId;
  numero: number;
  nombre: string;
  shortName: string;
  liveReady: boolean;
  description: string;
}

export const KPI_DATABASE_CATALOG: KpiCatalogItem[] = [
  {
    id: 'rubro-cartera-credito',
    numero: 1,
    nombre: 'Cartera de Crédito',
    shortName: 'Cartera',
    liveReady: false,
    description: 'Partidas en conciliación, resumen por sociedad y áreas de crédito.',
  },
  {
    id: 'rubro-inventario-cto-vtas',
    numero: 2,
    nombre: 'Inventario / Costo de Ventas',
    shortName: 'Inventario',
    liveReady: false,
    description: 'Control de inventario físico vs. teórico y costo de ventas.',
  },
  {
    id: 'rubro-proveedores',
    numero: 3,
    nombre: 'Proveedores',
    shortName: 'Proveedores',
    liveReady: false,
    description: 'Conciliación de pasivos, facturas pendientes y antigüedad.',
  },
  {
    id: 'rubro-iva',
    numero: 4,
    nombre: 'IVA (Impuesto al Valor Agregado)',
    shortName: 'IVA',
    liveReady: true,
    description: '1. Detalle por Contralor, 2. Detalle por sociedad y 3. Movimientos en conciliación.',
  },
  {
    id: 'rubro-isr',
    numero: 5,
    nombre: 'ISR (Impuesto Sobre la Renta)',
    shortName: 'ISR',
    liveReady: true,
    description: '1. Resumen por Contralor y 2. Detalle por Sociedad / Razón Social.',
  },
  {
    id: 'rubro-imss',
    numero: 6,
    nombre: 'IMSS, SAR e INFONAVIT',
    shortName: 'IMSS/SAR',
    liveReady: false,
    description: 'Conciliación de cuotas obrero-patronales y cédulas SUA/SIPARE.',
  },
  {
    id: 'rubro-pagos-anticipados',
    numero: 7,
    nombre: 'Pagos Anticipados',
    shortName: 'Pagos Ant.',
    liveReady: false,
    description: 'Control y amortización de seguros, rentas y licencias SAP.',
  },
  {
    id: 'rubro-intercompanias',
    numero: 8,
    nombre: 'Interempresas',
    shortName: 'Interempresas',
    liveReady: false,
    description: 'Partidas abiertas intercompañías por sociedad y contralor.',
  },
  {
    id: 'rubro-asociados',
    numero: 9,
    nombre: 'Asociados',
    shortName: 'Asociados',
    liveReady: false,
    description: 'Nómina, préstamos a asociados, fondo de ahorro y retenciones.',
  },
  {
    id: 'rubro-cuentas-mayor',
    numero: 10,
    nombre: 'Cuentas de Mayor',
    shortName: 'Ctas Mayor',
    liveReady: false,
    description: 'Monitoreo y depuración de partidas abiertas en libros de mayor.',
  },
  {
    id: 'rubro-ligado-cont-elect',
    numero: 11,
    nombre: 'Ligado Contabilidad Electrónica',
    shortName: 'Ligado Cont.',
    liveReady: false,
    description: 'Matriz de control de ligas contables electrónicas y áreas.',
  },
  {
    id: 'rubro-conc-ing-mercaderias',
    numero: 12,
    nombre: 'Conciliación Ingresos Mercaderías',
    shortName: 'Mercaderías',
    liveReady: false,
    description: 'Conciliación entre sistemas comerciales POS, almacenes y ERP.',
  },
];

export const KPI_PERIOD_OPTIONS = [
  { key: 'acumulado', label: 'Acumulado (Todos los meses)' },
  { key: 'enero', label: 'Enero' },
  { key: 'febrero', label: 'Febrero' },
  { key: 'marzo', label: 'Marzo' },
  { key: 'abril', label: 'Abril' },
  { key: 'mayo', label: 'Mayo' },
  { key: 'junio', label: 'Junio' },
  { key: 'julio', label: 'Julio' },
  { key: 'agosto', label: 'Agosto' },
  { key: 'septiembre', label: 'Septiembre' },
  { key: 'octubre', label: 'Octubre' },
  { key: 'noviembre', label: 'Noviembre' },
  { key: 'diciembre', label: 'Diciembre' },
] as const;

export type KpiPeriodKey = (typeof KPI_PERIOD_OPTIONS)[number]['key'];

export interface KpiPeriodUploadMeta {
  updatedAt: string;
  filename: string;
  uploadedBy: string;
  periodKey: string;
  periodLabel: string;
  rowCounts: {
    contralor?: number;
    sociedad?: number;
    movimientos?: number;
    generic?: number;
  };
  kpiSummary?: number;
}

export interface IvaPeriodOverrideData {
  contralorRows?: IvaResumenContralorRow[];
  contralorTotal?: IvaResumenContralorRow;
  sociedadRows?: IvaDetalleSociedadRow[];
  sociedadTotal?: IvaDetalleSociedadRow;
  movimientosRows?: IvaMovimientosSociedadRow[];
  movimientosTotal?: IvaMovimientosSociedadRow;
  meta: KpiPeriodUploadMeta;
}

export interface IsrPeriodOverrideData {
  contralorRows?: IsrContralorRow[];
  contralorTotal?: IsrContralorRow;
  sociedadRows?: IsrSociedadRow[];
  sociedadTotal?: IsrSociedadRow;
  kpi?: number;
  meta: KpiPeriodUploadMeta;
}

export interface GenericPeriodOverrideData {
  columns: string[];
  rows: Array<Record<string, string | number | null>>;
  sheetName?: string;
  meta: KpiPeriodUploadMeta;
}

export type KpiPeriodPayload =
  | IvaPeriodOverrideData
  | IsrPeriodOverrideData
  | GenericPeriodOverrideData;

export interface KpiRecordInDb {
  kpiId: KpiId;
  updatedAt: string;
  periods: Record<string, KpiPeriodPayload>;
}

export interface KpiAuditHistoryEntry {
  id: string;
  kpiId: KpiId;
  kpiNombre: string;
  periodKey: string;
  periodLabel: string;
  filename: string;
  uploadedBy: string;
  updatedAt: string;
  rowCountSummary: string;
  action: 'upload' | 'delete_period' | 'reset_kpi';
}

export interface KpiDatabaseState {
  version: number;
  updatedAt: string;
  kpis: Partial<Record<KpiId, KpiRecordInDb>>;
  history: KpiAuditHistoryEntry[];
}
