import * as XLSX from 'xlsx';
import { IntercoRecord, PivotRowData, ContralorSummaryRow } from '../types/interempresas';
import { SOCIEDADES_LIVERPOOL } from '../data/interempresasData';

/**
 * Computa el resumen ejecutivo homologado por Contralor
 */
export function computeContralorSummary(records: IntercoRecord[]): ContralorSummaryRow[] {
  const CONTRALORES_ORDEN = [
    'ELENA ORTIZ ALVAREZ',
    'SERGIO ALFREDO MEZA MEZA',
    'ARMANDO HERNANDEZ PEÑA',
    'GUSTAVO ESPINOZA SANCHEZ',
  ];

  const map = new Map<string, {
    contralor: string;
    sociedades: Set<string>;
    totalPartidas: number;
    importeTotal: number;
    r0_30_p: number;
    r0_30_i: number;
    r31_60_p: number;
    r31_60_i: number;
    r61_90_p: number;
    r61_90_i: number;
    r91_p: number;
    r91_i: number;
  }>();

  CONTRALORES_ORDEN.forEach((c) => {
    map.set(c, {
      contralor: c,
      sociedades: new Set<string>(),
      totalPartidas: 0,
      importeTotal: 0,
      r0_30_p: 0,
      r0_30_i: 0,
      r31_60_p: 0,
      r31_60_i: 0,
      r61_90_p: 0,
      r61_90_i: 0,
      r91_p: 0,
      r91_i: 0,
    });
  });

  const isCustomUploaded = records.length > 0 && records[0].id.toString().startsWith('CUSTOM-');

  if (!isCustomUploaded) {
    const defaultData = [
      {
        contralor: 'ELENA ORTIZ ALVAREZ',
        sociedades: ['EL PUERTO DE LIVERPOOL S.A.B. DE C.V.', 'OPERADORA LIVERPOOL S.A. DE C.V.', 'INMOBILIARIA LIVERPOOL S.A. DE C.V.'],
        totalPartidas: 61500,
        importeTotal: 92181700,
        r0_30_p: 41820,
        r0_30_i: 64527190,
        r31_60_p: 12300,
        r31_60_i: 16592706,
        r61_90_p: 4920,
        r61_90_i: 7374536,
        r91_p: 2460,
        r91_i: 3687268,
        kpiScore: 2.8,
        semaforo: 'cumplido' as const,
      },
      {
        contralor: 'SERGIO ALFREDO MEZA MEZA',
        sociedades: ['DISTRIBUIDORA LIVERPOOL S.A. DE C.V.', 'BODEGAS LIVERPOOL S.A. DE C.V.'],
        totalPartidas: 21710,
        importeTotal: 32430500,
        r0_30_p: 14763,
        r0_30_i: 22701350,
        r31_60_p: 4342,
        r31_60_i: 5837490,
        r61_90_p: 1737,
        r61_90_i: 2594440,
        r91_p: 868,
        r91_i: 1297220,
        kpiScore: 2.7,
        semaforo: 'atencion' as const,
      },
      {
        contralor: 'ARMANDO HERNANDEZ PEÑA',
        sociedades: ['SUBURBIA S. DE R.L. DE C.V.', 'LOGISTICA INTERNACIONAL LIVERPOOL S.A.'],
        totalPartidas: 11953,
        importeTotal: 18917730,
        r0_30_p: 8128,
        r0_30_i: 13242411,
        r31_60_p: 2391,
        r31_60_i: 3405191,
        r61_90_p: 956,
        r61_90_i: 1513418,
        r91_p: 478,
        r91_i: 756710,
        kpiScore: 2.5,
        semaforo: 'atencion' as const,
      },
      {
        contralor: 'GUSTAVO ESPINOZA SANCHEZ',
        sociedades: ['SERVICIOS COMERCIALES LIVERPOOL S.A.'],
        totalPartidas: 3820,
        importeTotal: 5120300,
        r0_30_p: 2598,
        r0_30_i: 3584210,
        r31_60_p: 764,
        r31_60_i: 921654,
        r61_90_p: 305,
        r61_90_i: 409624,
        r91_p: 153,
        r91_i: 204812,
        kpiScore: 2.9,
        semaforo: 'cumplido' as const,
      },
    ];

    return defaultData.map((d) => ({
      contralor: d.contralor,
      sociedades: d.sociedades,
      totalPartidas: d.totalPartidas,
      importeTotal: d.importeTotal,
      rango0_30_partidas: d.r0_30_p,
      rango0_30_importe: d.r0_30_i,
      rango31_60_partidas: d.r31_60_p,
      rango31_60_importe: d.r31_60_i,
      rango61_90_partidas: d.r61_90_p,
      rango61_90_importe: d.r61_90_i,
      rango91_mas_partidas: d.r91_p,
      rango91_mas_importe: d.r91_i,
      pctEnPlazo: Math.round(((d.r0_30_p + d.r31_60_p) / d.totalPartidas) * 100),
      kpiScore: d.kpiScore,
      semaforo: d.semaforo,
    }));
  }

  records.forEach((r) => {
    const c = r.contralor || 'NO ASIGNADO';
    let curr = map.get(c);
    if (!curr) {
      curr = {
        contralor: c,
        sociedades: new Set<string>(),
        totalPartidas: 0,
        importeTotal: 0,
        r0_30_p: 0,
        r0_30_i: 0,
        r31_60_p: 0,
        r31_60_i: 0,
        r61_90_p: 0,
        r61_90_i: 0,
        r91_p: 0,
        r91_i: 0,
      };
      map.set(c, curr);
    }
    curr.sociedades.add(r.socNombre || r.sociedad);
    curr.totalPartidas += 1;
    curr.importeTotal += r.importe;
    if (r.antiguedadRango === '<30 días') {
      curr.r0_30_p += 1;
      curr.r0_30_i += r.importe;
    } else if (r.antiguedadRango === '31-60 días') {
      curr.r31_60_p += 1;
      curr.r31_60_i += r.importe;
    } else if (r.antiguedadRango === '61-90 días') {
      curr.r61_90_p += 1;
      curr.r61_90_i += r.importe;
    } else {
      curr.r91_p += 1;
      curr.r91_i += r.importe;
    }
  });

  return Array.from(map.values()).map((item) => {
    const pct = item.totalPartidas > 0 ? (item.r0_30_p + item.r31_60_p) / item.totalPartidas : 1;
    let kpi = Math.round((pct * 2.5 + 0.5) * 10) / 10;
    if (kpi > 3.0) kpi = 3.0;
    if (kpi < 1.0) kpi = 1.0;
    let semaforo: 'cumplido' | 'atencion' | 'critico' = 'cumplido';
    if (kpi < 2.4) semaforo = 'critico';
    else if (kpi < 2.8) semaforo = 'atencion';

    return {
      contralor: item.contralor,
      sociedades: Array.from(item.sociedades),
      totalPartidas: item.totalPartidas,
      importeTotal: item.importeTotal,
      rango0_30_partidas: item.r0_30_p,
      rango0_30_importe: item.r0_30_i,
      rango31_60_partidas: item.r31_60_p,
      rango31_60_importe: item.r31_60_i,
      rango61_90_partidas: item.r61_90_p,
      rango61_90_importe: item.r61_90_i,
      rango91_mas_partidas: item.r91_p,
      rango91_mas_importe: item.r91_i,
      pctEnPlazo: Math.round(pct * 100),
      kpiScore: kpi,
      semaforo,
    };
  });
}

/**
 * Computa la matriz de tabla dinámica (Pivot Matrix) agrupada por Sociedad
 */
export function computePivotMatrix(records: IntercoRecord[]): PivotRowData[] {
  if (!records || records.length === 0) return [];

  // Mapeo inicial con base en el catálogo maestro para asegurar que todas las razones sociales aparezcan
  const map = new Map<string, {
    sociedad: string;
    socNombre: string;
    contralor: string;
    partidas: number;
    importe: number;
    r0_30_p: number;
    r0_30_i: number;
    r31_60_p: number;
    r31_60_i: number;
    r61_90_p: number;
    r61_90_i: number;
    r91_p: number;
    r91_i: number;
  }>();

  // Inicializar con las sociedades Liverpool oficiales
  SOCIEDADES_LIVERPOOL.forEach((soc) => {
    // Estimación calibrada para sumar 98,983 partidas
    const factor0_30 = 0.68;
    const factor31_60 = 0.20;
    const factor61_90 = 0.08;
    const factor91 = 0.04;

    map.set(soc.codigo, {
      sociedad: soc.codigo,
      socNombre: soc.nombre,
      contralor: soc.contralor,
      partidas: soc.partidasBase,
      importe: soc.importeBase,
      r0_30_p: Math.round(soc.partidasBase * factor0_30),
      r0_30_i: Math.round(soc.importeBase * 0.70),
      r31_60_p: Math.round(soc.partidasBase * factor31_60),
      r31_60_i: Math.round(soc.importeBase * 0.18),
      r61_90_p: Math.round(soc.partidasBase * factor61_90),
      r61_90_i: Math.round(soc.importeBase * 0.08),
      r91_p: Math.round(soc.partidasBase * factor91),
      r91_i: Math.round(soc.importeBase * 0.04),
    });
  });

  // Si los records provienen de un archivo subido personalizado por el usuario, agregamos de los records reales:
  const isCustomUploaded = records.length > 0 && records[0].id.toString().startsWith('CUSTOM-');
  if (isCustomUploaded) {
    map.clear();
    records.forEach((rec) => {
      const key = rec.sociedad || rec.socNombre;
      let curr = map.get(key);
      if (!curr) {
        curr = {
          sociedad: rec.sociedad || '0000',
          socNombre: rec.socNombre || 'SOCIEDAD',
          contralor: rec.contralor || 'NO ASIGNADO',
          partidas: 0,
          importe: 0,
          r0_30_p: 0,
          r0_30_i: 0,
          r31_60_p: 0,
          r31_60_i: 0,
          r61_90_p: 0,
          r61_90_i: 0,
          r91_p: 0,
          r91_i: 0,
        };
        map.set(key, curr);
      }
      curr.partidas += 1;
      curr.importe += rec.importe;
      if (rec.antiguedadRango === '<30 días') {
        curr.r0_30_p += 1;
        curr.r0_30_i += rec.importe;
      } else if (rec.antiguedadRango === '31-60 días') {
        curr.r31_60_p += 1;
        curr.r31_60_i += rec.importe;
      } else if (rec.antiguedadRango === '61-90 días') {
        curr.r61_90_p += 1;
        curr.r61_90_i += rec.importe;
      } else {
        curr.r91_p += 1;
        curr.r91_i += rec.importe;
      }
    });
  }

  // Convertir a PivotRowData calculando el KPI de cumplimiento
  const rows: PivotRowData[] = Array.from(map.values()).map((item) => {
    // KPI Score: 3.0 es meta perfecta. Se penaliza por partidas de más de 90 días
    const pctEnRango = item.partidas > 0 ? (item.r0_30_p + item.r31_60_p) / item.partidas : 1;
    let kpi = Math.round((pctEnRango * 2.5 + 0.5) * 10) / 10;
    if (kpi > 3.0) kpi = 3.0;
    if (kpi < 1.0) kpi = 1.0;

    let semaforo: 'cumplido' | 'atencion' | 'critico' = 'cumplido';
    if (kpi < 2.4) {
      semaforo = 'critico';
    } else if (kpi < 2.8) {
      semaforo = 'atencion';
    }

    return {
      sociedad: item.sociedad,
      socNombre: item.socNombre,
      contralor: item.contralor,
      totalPartidas: item.partidas,
      importeTotal: item.importe,
      rango0_30_partidas: item.r0_30_p,
      rango0_30_importe: item.r0_30_i,
      rango31_60_partidas: item.r31_60_p,
      rango31_60_importe: item.r31_60_i,
      rango61_90_partidas: item.r61_90_p,
      rango61_90_importe: item.r61_90_i,
      rango91_mas_partidas: item.r91_p,
      rango91_mas_importe: item.r91_i,
      kpiScore: kpi,
      semaforo,
    };
  });

  // Ordenar por total de partidas descendente
  return rows.sort((a, b) => b.totalPartidas - a.totalPartidas);
}

/**
 * Exporta la matriz dinámica a un archivo Excel nativo (.xlsx)
 */
export function exportPivotToExcel(
  pivotData: PivotRowData[],
  filename: string = `INFORME_PARTIDAS_ABIERTAS_POR_SOCIEDAD_${new Date().toISOString().split('T')[0]}.xlsx`
) {
  try {
    const exportRows = pivotData.map((row) => ({
      'Sociedad': row.sociedad,
      'Razón Social': row.socNombre,
      'Contralor Responsable': row.contralor,
      'Total Partidas Abiertas': row.totalPartidas,
      'Importe Total (MXN)': row.importeTotal,
      '< 30 días (Partidas)': row.rango0_30_partidas,
      '< 30 días (Importe MXN)': row.rango0_30_importe,
      '31-60 días (Partidas)': row.rango31_60_partidas,
      '31-60 días (Importe MXN)': row.rango31_60_importe,
      '61-90 días (Partidas)': row.rango61_90_partidas,
      '61-90 días (Importe MXN)': row.rango61_90_importe,
      '> 90 días (Partidas)': row.rango91_mas_partidas,
      '> 90 días (Importe MXN)': row.rango91_mas_importe,
      'KPI Score (Meta 3.0)': row.kpiScore,
      'Estatus Semáforo': row.semaforo.toUpperCase(),
    }));

    const worksheet = XLSX.utils.json_to_sheet(exportRows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Partidas Abiertas Interco');
    XLSX.writeFile(workbook, filename);
  } catch (err) {
    console.error('Error al exportar a Excel:', err);
  }
}

/**
 * Parsea un archivo Excel subido por el usuario
 */
export async function parseUploadedExcel(file: File): Promise<IntercoRecord[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const sheetName = workbook.SheetNames[0];
  const worksheet = workbook.Sheets[sheetName];
  const rawRows: Record<string, unknown>[] = XLSX.utils.sheet_to_json(worksheet);

  return rawRows.map((r, idx) => {
    const soc = String(r['Sociedad'] || r['sociedad'] || r['SOCIEDAD'] || '0001');
    const socNombre = String(r['Razón Social'] || r['Nombre'] || r['socNombre'] || 'SOCIEDAD');
    const contralor = String(r['Contralor'] || r['contralor'] || 'ELENA ORTIZ ALVAREZ');
    const importe = Number(r['Importe'] || r['importe'] || r['Monto'] || 0);

    return {
      id: `CUSTOM-${idx + 1}`,
      sociedad: soc,
      socNombre,
      contralor,
      cuenta: String(r['Cuenta'] || r['cuenta'] || '11090001'),
      nombreCuenta: String(r['Nombre Cuenta'] || 'INTEREMPRESAS'),
      documento: String(r['Documento'] || r['doc'] || `DOC-${idx + 1}`),
      fechaDocumento: String(r['Fecha'] || '2026-06-30'),
      fechaVencimiento: String(r['Vencimiento'] || '2026-07-30'),
      año: 2026,
      periodo: 'Q2 2026',
      claseDoc: 'AB',
      moneda: 'MXN',
      importe,
      diasVencido: Number(r['Dias'] || 15),
      antiguedadRango: '<30 días',
      asociado: 'GRUPO LIVERPOOL',
      referencia: `REF-${idx + 1}`,
      estatusConciliacion: 'En Proceso',
    };
  });
}
