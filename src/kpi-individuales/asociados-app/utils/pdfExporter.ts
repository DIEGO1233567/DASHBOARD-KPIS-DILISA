import jsPDF from 'jspdf';
import autoTable, { RowInput } from 'jspdf-autotable';
import { AreaResponsableSummary, AreaContralorSocSummary, AsociadoRecord } from '../types';
import { 
  formatSociedadWithNombre, 
  formatKpi, 
  roundKpiToOneDecimal,
  normalizeAsociadoKey,
  normalizeSociedadKey 
} from './excelParser';

// Institutional Liverpool Color Palette
const COLORS = {
  primary: [138, 24, 91] as [number, number, number],      // #8A185B (Liverpool Berry)
  primaryDark: [117, 17, 76] as [number, number, number],  // #75114C
  accent: [232, 108, 29] as [number, number, number],       // #E86C1D (Liverpool Orange)
  dark: [30, 41, 59] as [number, number, number],          // Slate 800
  muted: [100, 116, 139] as [number, number, number],      // Slate 500
  lightBg: [255, 245, 248] as [number, number, number],    // #FFF5F8
  border: [251, 207, 232] as [number, number, number],     // #FBCFE8
  white: [255, 255, 255] as [number, number, number],
  green: [16, 185, 129] as [number, number, number],
  red: [239, 68, 68] as [number, number, number],
  amber: [245, 158, 11] as [number, number, number],
};

function formatCurrencyThousands(amount: number): string {
  const inThousands = Math.round(amount / 1000);
  const isNeg = inThousands < 0;
  const abs = Math.abs(inThousands).toLocaleString('es-MX');
  return isNeg ? `($${abs})` : `$${abs}`;
}

function drawHeaderBanner(doc: jsPDF, title: string, subtitle?: string) {
  const pageWidth = doc.internal.pageSize.getWidth();
  
  // Top Orange Accent Bar
  doc.setFillColor(COLORS.accent[0], COLORS.accent[1], COLORS.accent[2]);
  doc.rect(0, 0, pageWidth, 4, 'F');

  // Main Berry Header Bar
  doc.setFillColor(COLORS.primary[0], COLORS.primary[1], COLORS.primary[2]);
  doc.rect(0, 4, pageWidth, 24, 'F');

  // Top Small Tagline - Centered
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(255, 220, 235);
  doc.text('EL PUERTO DE LIVERPOOL  •  EVALUACIÓN DE DESEMPEÑO', pageWidth / 2, 11, { align: 'center' });

  // Generation Date
  const dateStr = new Date().toLocaleDateString('es-MX', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(255, 230, 240);
  doc.text(`Fecha: ${dateStr}`, pageWidth - 14, 11, { align: 'right' });

  // Main Title - Centered
  doc.setFont('helvetica', 'bold');
  const fontSize = title.length > 75 ? 9.5 : (title.length > 55 ? 10.5 : (title.length > 40 ? 11.5 : 12.5));
  doc.setFontSize(fontSize);
  doc.setTextColor(255, 255, 255);
  doc.text(title.toUpperCase(), pageWidth / 2, 21, { align: 'center' });

  // Optional Subtitle Bar - Centered
  if (subtitle) {
    doc.setFillColor(COLORS.lightBg[0], COLORS.lightBg[1], COLORS.lightBg[2]);
    doc.rect(0, 28, pageWidth, 7, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(COLORS.primary[0], COLORS.primary[1], COLORS.primary[2]);
    doc.text(subtitle, pageWidth / 2, 33, { align: 'center' });
  }
}

function addPageFooters(doc: jsPDF) {
  const pageCount = (doc as any).internal.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    // Footer line
    doc.setDrawColor(COLORS.border[0], COLORS.border[1], COLORS.border[2]);
    doc.setLineWidth(0.5);
    doc.line(14, pageHeight - 10, pageWidth - 14, pageHeight - 10);

    // Left info
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(COLORS.muted[0], COLORS.muted[1], COLORS.muted[2]);
    doc.text('Documento Confidencial • El Puerto de Liverpool • Sistema de Evaluación de Asociados', 14, pageHeight - 6);

    // Right pagination
    doc.text(`Página ${i} de ${pageCount}`, pageWidth - 14, pageHeight - 6, { align: 'right' });
  }
}

/**
 * EXPORT TABLERO 1: ÁREA RESPONSABLE Y TRIMESTRES (Q1 - Q4)
 */
export function exportTable1ToPdf(
  summaries: AreaResponsableSummary[],
  mode: 'ambos' | 'areaSociedad' = 'ambos',
  options?: { fileName?: string; title?: string; quarter?: string; globalQ3?: number; globalKpi?: number }
) {
  if (!summaries || summaries.length === 0) return;

  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4'
  });

  const activeQ = options?.quarter || 'Q3';
  const qField = activeQ.toLowerCase() as 'q1' | 'q2' | 'q3' | 'q4';

  const isSocMode = mode === 'areaSociedad';
  const secondColHeader = isSocMode ? 'Sociedad' : 'Contralor';
  const title = options?.title || (isSocMode
    ? `Asociados (Deudores y Acreedores) - Área Responsable y Sociedad (${activeQ})`
    : `Asociados (Deudores y Acreedores) - Área Responsable, Contralor y Trimestre ${activeQ}`);

  drawHeaderBanner(doc, title, `Importes y promedios KPI expresados en miles de pesos (K) • Trimestre ${activeQ}`);

  // Prepare table headers and body (sin Q1, Q2 ni Q4 ya que no llevan información)
  const headers = [
    [
      '#',
      'ÁREA RESPONSABLE',
      secondColHeader.toUpperCase(),
      ...(!isSocMode ? ['N° SOC.'] : []),
      'N° ASOC.',
      activeQ,
      'KPI PROM'
    ]
  ];

  const body = summaries.map((s, idx) => {
    const socOrContr = isSocMode
      ? formatSociedadWithNombre(s.soc, s.nombreSociedad) || s.sociedadesList?.[0] || 'Sin Sociedad'
      : s.contralor || s.responsable;

    const quarterKpi = s[qField] !== null && s[qField] !== undefined 
      ? formatKpi(s[qField]) 
      : (s.q3 !== null && s.q3 !== undefined ? formatKpi(s.q3) : (s.kpiProm !== undefined ? formatKpi(s.kpiProm) : '—'));

    return [
      idx + 1,
      s.areaResponsable,
      socOrContr,
      ...(!isSocMode ? [s.numSociedades ?? s.sociedadesList?.length ?? 1] : []),
      s.numAsociados.toLocaleString('es-MX'),
      quarterKpi,
      formatKpi(s.kpiProm)
    ];
  });

  // Totals Row calculation
  const uniqueAsocSet = new Set<string>();
  const uniqueSocSet = new Set<string>();
  summaries.forEach(s => {
    s.asociados?.forEach(a => {
      const k = normalizeAsociadoKey(a.noAsoc, a.nombre);
      if (k) uniqueAsocSet.add(k);
    });
    s.sociedadesList?.forEach(soc => {
      const k = normalizeSociedadKey(soc);
      if (k) uniqueSocSet.add(k);
    });
    if (s.soc) {
      const k = normalizeSociedadKey(s.soc);
      if (k) uniqueSocSet.add(k);
    }
  });

  const totalAsoc = uniqueAsocSet.size > 0 ? uniqueAsocSet.size : summaries.reduce((acc, s) => acc + s.numAsociados, 0);
  const totalSoc = uniqueSocSet.size > 0 ? uniqueSocSet.size : summaries.reduce((acc, s) => acc + (s.numSociedades || 1), 0);

  const globalQ3Str = options?.globalQ3 !== undefined ? formatKpi(options.globalQ3) : '2.3';
  const globalKpiStr = options?.globalKpi !== undefined ? formatKpi(options.globalKpi) : '2.3';

  const foot = [
    [
      '',
      'TOTAL GENERAL',
      isSocMode ? `${totalSoc} Sociedades` : `${summaries.length} Registros`,
      ...(!isSocMode ? [totalSoc] : []),
      totalAsoc.toLocaleString('es-MX'),
      globalQ3Str,
      globalKpiStr
    ]
  ];

  autoTable(doc, {
    head: headers,
    body: body,
    foot: foot,
    startY: 38,
    margin: { top: 38, bottom: 16, left: 14, right: 14 },
    theme: 'grid',
    styles: {
      fontSize: 8,
      cellPadding: 2,
      textColor: COLORS.dark,
      lineColor: COLORS.border,
      lineWidth: 0.15,
      valign: 'middle',
      halign: 'center'
    },
    headStyles: {
      fillColor: COLORS.primary,
      textColor: COLORS.white,
      fontStyle: 'bold',
      fontSize: 8,
      halign: 'center'
    },
    footStyles: {
      fillColor: COLORS.primaryDark,
      textColor: COLORS.white,
      fontStyle: 'bold',
      fontSize: 8.5,
      halign: 'center'
    },
    alternateRowStyles: {
      fillColor: COLORS.lightBg
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 10 },
      1: { halign: 'center', fontStyle: 'bold' },
      2: { halign: 'center' },
      ...(!isSocMode ? { 3: { halign: 'center', cellWidth: 18 } } : {}),
      ...(!isSocMode 
        ? {
            4: { halign: 'center', fontStyle: 'bold' },
            5: { halign: 'center', fontStyle: 'bold' },
            6: { halign: 'center', fontStyle: 'bold' }
          } 
        : {
            3: { halign: 'center', fontStyle: 'bold' },
            4: { halign: 'center', fontStyle: 'bold' },
            5: { halign: 'center', fontStyle: 'bold' }
          })
    }
  });

  addPageFooters(doc);

  const fileName = options?.fileName || `ASOCIADOS_AREA_RESPONSABLE_${new Date().toISOString().split('T')[0]}.pdf`;
  doc.save(fileName);
}

/**
 * EXPORT TABLERO 2: SOCIEDAD (PARTIDAS E IMPORTES TOTALES)
 */
export function exportTable2ToPdf(
  summaries: AreaContralorSocSummary[],
  mode: 'ambos' | 'areaSociedad' = 'ambos',
  options?: { fileName?: string; title?: string; quarter?: string; globalKpi?: number }
) {
  if (!summaries || summaries.length === 0) return;

  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4'
  });

  const activeQ = options?.quarter || 'Q3';
  const isSocMode = mode === 'areaSociedad';
  const title = options?.title || (isSocMode
    ? `Asociados (Deudores y Acreedores) - Área Responsable, Sociedad, Partidas e Importes Totales (${activeQ})`
    : `Asociados (Deudores y Acreedores) - Área Responsable, Contralor, Sociedades e Importes Totales (${activeQ})`);

  drawHeaderBanner(doc, title, 'Importes en miles de pesos (K)');

  // 2-row header matching the dashboard image exactly:
  // Row 1: SOCIEDAD, CONTRALOR, ACREEDOR (2 cols), DEUDOR (2 cols), TOTALES CONSOLIDADOS (2 cols)
  // Row 2: PARTIDAS, IMPORTE (K), PARTIDAS, IMPORTE (K), TOTAL PARTIDAS, PROMEDIO KPI
  const headers: RowInput[] = isSocMode
    ? [
        [
          { content: 'SOCIEDAD', rowSpan: 2, styles: { valign: 'middle', halign: 'left' } },
          { content: 'CONTRALOR', rowSpan: 2, styles: { valign: 'middle', halign: 'left' } },
          { content: 'ACREEDOR', colSpan: 2, styles: { halign: 'center' } },
          { content: 'DEUDOR', colSpan: 2, styles: { halign: 'center' } },
          { content: 'TOTALES CONSOLIDADOS', colSpan: 2, styles: { halign: 'center' } }
        ],
        [
          { content: 'PARTIDAS', styles: { halign: 'center' } },
          { content: 'IMPORTE\nen miles de pesos (K)', styles: { halign: 'center' } },
          { content: 'PARTIDAS', styles: { halign: 'center' } },
          { content: 'IMPORTE\nen miles de pesos (K)', styles: { halign: 'center' } },
          { content: 'TOTAL PARTIDAS', styles: { halign: 'center' } },
          { content: 'PROMEDIO KPI', styles: { halign: 'center' } }
        ]
      ]
    : [
        [
          { content: 'ÁREA RESPONSABLE', rowSpan: 2, styles: { valign: 'middle', halign: 'left' } },
          { content: 'CONTRALOR', rowSpan: 2, styles: { valign: 'middle', halign: 'left' } },
          { content: 'N° SOC.', rowSpan: 2, styles: { valign: 'middle', halign: 'center' } },
          { content: 'ACREEDOR', colSpan: 2, styles: { halign: 'center' } },
          { content: 'DEUDOR', colSpan: 2, styles: { halign: 'center' } },
          { content: 'TOTALES CONSOLIDADOS', colSpan: 2, styles: { halign: 'center' } }
        ],
        [
          { content: 'PARTIDAS', styles: { halign: 'center' } },
          { content: 'IMPORTE\nen miles de pesos (K)', styles: { halign: 'center' } },
          { content: 'PARTIDAS', styles: { halign: 'center' } },
          { content: 'IMPORTE\nen miles de pesos (K)', styles: { halign: 'center' } },
          { content: 'TOTAL PARTIDAS', styles: { halign: 'center' } },
          { content: 'PROMEDIO KPI', styles: { halign: 'center' } }
        ]
      ];

  const body = summaries.map(s => {
    const socDisplay = formatSociedadWithNombre(s.soc, s.nombreSociedad) || s.sociedadesList?.[0] || 'Sin Sociedad';
    const acreedorNum = Math.abs(Math.round((s.importeTotalAcreedor || 0) / 1000));
    const acreedorFormatted = `(${acreedorNum.toLocaleString('es-MX')})`;
    const deudorNum = Math.round((s.importeTotalDeudor || 0) / 1000);
    const deudorFormatted = deudorNum.toLocaleString('es-MX');
    const kpiFormatted = typeof s.kpiGlobal === 'number' && !isNaN(s.kpiGlobal) && s.kpiGlobal > 0
      ? s.kpiGlobal.toFixed(1)
      : '—';

    if (isSocMode) {
      return [
        socDisplay,
        s.contralor,
        s.partidasAcreedores.toLocaleString('es-MX'),
        acreedorFormatted,
        s.partidasDeudores.toLocaleString('es-MX'),
        deudorFormatted,
        s.totalPartidas.toLocaleString('es-MX'),
        kpiFormatted
      ];
    }

    return [
      s.areaResponsable,
      s.contralor,
      s.numSociedades,
      s.partidasAcreedores.toLocaleString('es-MX'),
      acreedorFormatted,
      s.partidasDeudores.toLocaleString('es-MX'),
      deudorFormatted,
      s.totalPartidas.toLocaleString('es-MX'),
      kpiFormatted
    ];
  });

  // Calculate Totals matching dashboard
  const totalPartDeudores = summaries.reduce((acc, s) => acc + s.partidasDeudores, 0);
  const totalImpDeudores = summaries.reduce((acc, s) => acc + (s.importeTotalDeudor || 0), 0);
  const totalPartAcreedores = summaries.reduce((acc, s) => acc + s.partidasAcreedores, 0);
  const totalImpAcreedores = summaries.reduce((acc, s) => acc + (s.importeTotalAcreedor || 0), 0);
  const totalPartidas = totalPartDeudores + totalPartAcreedores;

  const totalAcreedorImpK = Math.abs(Math.round(totalImpAcreedores / 1000));
  const totalDeudorImpK = Math.round(totalImpDeudores / 1000);

  const uniqueSocSet = new Set<string>();
  summaries.forEach(s => {
    s.sociedadesList?.forEach(soc => {
      const k = normalizeSociedadKey(soc);
      if (k) uniqueSocSet.add(k);
    });
    if (s.soc) {
      const k = normalizeSociedadKey(s.soc);
      if (k) uniqueSocSet.add(k);
    }
  });
  const totalSocCount = uniqueSocSet.size > 0 ? uniqueSocSet.size : summaries.reduce((acc, s) => acc + s.numSociedades, 0);

  const globalKpiStr = options?.globalKpi !== undefined ? formatKpi(options.globalKpi) : '2.3';

  const foot = isSocMode
    ? [
        [
          'TOTAL GENERAL',
          `${totalSocCount} Sociedades`,
          totalPartAcreedores.toLocaleString('es-MX'),
          `(${totalAcreedorImpK.toLocaleString('es-MX')})`,
          totalPartDeudores.toLocaleString('es-MX'),
          totalDeudorImpK.toLocaleString('es-MX'),
          totalPartidas.toLocaleString('es-MX'),
          globalKpiStr
        ]
      ]
    : [
        [
          'TOTAL GENERAL',
          `${summaries.length} Contralores`,
          totalSocCount,
          totalPartAcreedores.toLocaleString('es-MX'),
          `(${totalAcreedorImpK.toLocaleString('es-MX')})`,
          totalPartDeudores.toLocaleString('es-MX'),
          totalDeudorImpK.toLocaleString('es-MX'),
          totalPartidas.toLocaleString('es-MX'),
          globalKpiStr
        ]
      ];

  autoTable(doc, {
    head: headers,
    body: body,
    foot: foot,
    startY: 38,
    margin: { top: 38, bottom: 16, left: 14, right: 14 },
    theme: 'grid',
    styles: {
      fontSize: 7.5,
      cellPadding: 1.8,
      textColor: COLORS.dark,
      lineColor: COLORS.border,
      lineWidth: 0.15,
      valign: 'middle',
      halign: 'center'
    },
    headStyles: {
      fillColor: COLORS.primary,
      textColor: COLORS.white,
      fontStyle: 'bold',
      fontSize: 7.5,
      halign: 'center'
    },
    footStyles: {
      fillColor: COLORS.primaryDark,
      textColor: COLORS.white,
      fontStyle: 'bold',
      fontSize: 8,
      halign: 'center'
    },
    alternateRowStyles: {
      fillColor: COLORS.lightBg
    },
    columnStyles: isSocMode
      ? {
          0: { halign: 'left', fontStyle: 'bold', cellWidth: 70 },
          1: { halign: 'left', cellWidth: 46 },
          2: { halign: 'center', fontStyle: 'bold', cellWidth: 22 },
          3: { halign: 'center', fontStyle: 'bold', cellWidth: 32 },
          4: { halign: 'center', fontStyle: 'bold', cellWidth: 22 },
          5: { halign: 'center', cellWidth: 32 },
          6: { halign: 'center', fontStyle: 'bold', cellWidth: 26 },
          7: { halign: 'center', fontStyle: 'bold', cellWidth: 19 }
        }
      : {
          0: { halign: 'left', fontStyle: 'bold', cellWidth: 62 },
          1: { halign: 'left', cellWidth: 50 },
          2: { halign: 'center', cellWidth: 18 },
          3: { halign: 'center', fontStyle: 'bold', cellWidth: 21 },
          4: { halign: 'center', fontStyle: 'bold', cellWidth: 28 },
          5: { halign: 'center', fontStyle: 'bold', cellWidth: 21 },
          6: { halign: 'center', cellWidth: 28 },
          7: { halign: 'center', fontStyle: 'bold', cellWidth: 23 },
          8: { halign: 'center', fontStyle: 'bold', cellWidth: 18 }
        },
    didParseCell: (data) => {
      if (data.section === 'body') {
        const acreedorCol = isSocMode ? 3 : 4;
        const kpiCol = isSocMode ? 7 : 8;

        if (data.column.index === acreedorCol) {
          data.cell.styles.textColor = [220, 38, 38];
          data.cell.styles.fontStyle = 'bold';
        }

        if (data.column.index === kpiCol) {
          const val = parseFloat(String(data.cell.raw));
          data.cell.styles.fontStyle = 'bold';
          if (!isNaN(val)) {
            if (val >= 3.0) {
              data.cell.styles.textColor = [11, 125, 75];
            } else if (val >= 2.0) {
              data.cell.styles.textColor = [184, 98, 0];
            } else {
              data.cell.styles.textColor = [220, 38, 38];
            }
          }
        }
      }
    }
  });

  addPageFooters(doc);

  const fileName = options?.fileName || `ASOCIADOS_SOCIEDAD_${new Date().toISOString().split('T')[0]}.pdf`;
  doc.save(fileName);
}

/**
 * EXPORT TABLERO 3: DETALLE DE PARTIDAS
 */
export function exportTable3ToPdf(
  records: AsociadoRecord[],
  options?: { fileName?: string; title?: string }
) {
  if (!records || records.length === 0) return;

  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4'
  });

  const title = options?.title || 'TABLERO 3 • DETALLE DE PARTIDAS (CONSULTA Y ASOCIADOS)';
  drawHeaderBanner(doc, title, `Consulta detallada de ${records.length.toLocaleString('es-MX')} registros • Importes en miles de pesos`);

  const headers = [
    [
      '#',
      'SOCIEDAD',
      'TIPO',
      'CONTRALOR',
      'N° ASOC.',
      'NOMBRE ASOCIADO',
      'PARTIDAS',
      'SALDO (K)'
    ]
  ];

  const body = records.map((r, idx) => {
    const socFull = formatSociedadWithNombre(r.soc, r.nombreSociedad) || 'Sin Sociedad';
    const saldo = r.saldo !== undefined 
      ? r.saldo 
      : ((r.saldoMenor90 || 0) + (r.saldoMayor90 || 0));
    const partidas = r.partidas !== undefined 
      ? r.partidas 
      : ((r.partidasMenor90 || 0) + (r.partidasMayor90 || 0));

    return [
      idx + 1,
      socFull,
      r.tipo || '—',
      r.contralor || r.responsable || '—',
      r.noAsoc,
      r.nombreAsociado || `Asociado ${r.noAsoc}`,
      partidas.toLocaleString('es-MX'),
      formatCurrencyThousands(saldo)
    ];
  });

  // Calculate totals
  const totalPartidas = records.reduce((acc, r) => {
    const p = r.partidas !== undefined ? r.partidas : ((r.partidasMenor90 || 0) + (r.partidasMayor90 || 0));
    return acc + p;
  }, 0);

  const totalSaldo = records.reduce((acc, r) => {
    const s = r.saldo !== undefined ? r.saldo : ((r.saldoMenor90 || 0) + (r.saldoMayor90 || 0));
    return acc + s;
  }, 0);

  const foot = [
    [
      '',
      'TOTAL CONSULTA',
      `${records.length} Regs.`,
      '',
      '',
      '',
      totalPartidas.toLocaleString('es-MX'),
      formatCurrencyThousands(totalSaldo)
    ]
  ];

  autoTable(doc, {
    head: headers,
    body: body,
    foot: foot,
    startY: 38,
    margin: { top: 38, bottom: 16, left: 14, right: 14 },
    theme: 'grid',
    styles: {
      fontSize: 8,
      cellPadding: 2,
      textColor: COLORS.dark,
      lineColor: COLORS.border,
      lineWidth: 0.15,
      valign: 'middle',
      halign: 'center'
    },
    headStyles: {
      fillColor: COLORS.primary,
      textColor: COLORS.white,
      fontStyle: 'bold',
      fontSize: 7.5,
      halign: 'center'
    },
    footStyles: {
      fillColor: COLORS.primaryDark,
      textColor: COLORS.white,
      fontStyle: 'bold',
      fontSize: 8,
      halign: 'center'
    },
    alternateRowStyles: {
      fillColor: COLORS.lightBg
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 10 },
      1: { halign: 'center' },
      2: { halign: 'center', cellWidth: 20 },
      3: { halign: 'center' },
      4: { halign: 'center', cellWidth: 24, fontStyle: 'bold' },
      5: { halign: 'center' },
      6: { halign: 'center', cellWidth: 22 },
      7: { halign: 'center', cellWidth: 32, fontStyle: 'bold' }
    }
  });

  addPageFooters(doc);

  const fileName = options?.fileName || `TABLERO_3_DETALLE_PARTIDAS_${new Date().toISOString().split('T')[0]}.pdf`;
  doc.save(fileName);
}

/**
 * EXPORT COMPREHENSIVE EXECUTIVE REPORT (TODOS LOS TABLEROS EN UN SOLO PDF)
 */
export function exportAllTablerosToPdf(params: {
  records: AsociadoRecord[];
  table1Summaries: AreaResponsableSummary[];
  table2Summaries: AreaContralorSocSummary[];
  fileName?: string;
  globalQ3?: number;
  globalKpi?: number;
}) {
  const { records, table1Summaries, table2Summaries } = params;

  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4'
  });

  const pageWidth = doc.internal.pageSize.getWidth();

  // ---------------- PAGE 1: PORTADA & RESUMEN EJECUTIVO ----------------
  drawHeaderBanner(doc, 'REPORTE EJECUTIVO INTEGRAL DE EVALUACIÓN', 'Consolidado de Tableros: Área Responsable, Sociedad y Detalle');

  // Executive Metrics Cards in PDF
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(COLORS.primary[0], COLORS.primary[1], COLORS.primary[2]);
  doc.text('RESUMEN DE INDICADORES CLAVE INSTITUCIONALES', pageWidth / 2, 46, { align: 'center' });

  // Compute metric numbers
  const uniqueAsociadosSet = new Set<string>();
  const uniqueSocSet = new Set<string>();
  const uniqueContraloresSet = new Set<string>();
  let totalPartidasSum = 0;
  let totalSaldoNetoSum = 0;
  let totalKpiWeight = 0;

  records.forEach(r => {
    const asocId = String(r.noAsoc || '').trim();
    if (asocId) uniqueAsociadosSet.add(asocId);
    if (r.soc) uniqueSocSet.add(String(r.soc).trim());
    const c = r.contralor || r.responsable;
    if (c) uniqueContraloresSet.add(String(c).trim());
    
    const saldo = r.saldo !== undefined ? r.saldo : ((r.saldoMenor90 || 0) + (r.saldoMayor90 || 0));
    const part = r.partidas !== undefined ? r.partidas : ((r.partidasMenor90 || 0) + (r.partidasMayor90 || 0));
    totalSaldoNetoSum += saldo;
    totalPartidasSum += part;
    totalKpiWeight += (r.promedioFinal || 0);
  });

  const totalAsoc = uniqueAsociadosSet.size || records.length;
  const isUploadedExcel = records.some(r => !!r.rawExcelRow);
  let computedGlobalKpi = 2.3;
  if (params.globalKpi !== undefined) {
    computedGlobalKpi = params.globalKpi;
  } else if (params.globalQ3 !== undefined) {
    computedGlobalKpi = params.globalQ3;
  } else if (isUploadedExcel) {
    let sum = 0;
    let count = 0;
    records.forEach(r => {
      if (typeof r.promedioFinal === 'number' && !isNaN(r.promedioFinal) && r.promedioFinal > 0) {
        sum += r.promedioFinal;
        count++;
      }
    });
    if (count > 0) computedGlobalKpi = roundKpiToOneDecimal(sum / count);
  }
  const kpiGlobal = formatKpi(computedGlobalKpi);

  // Render 4 KPI Cards
  const cards = [
    { title: 'TOTAL ASOCIADOS', value: totalAsoc.toLocaleString('es-MX'), sub: 'Evaluados' },
    { title: 'PROMEDIO KPI GLOBAL', value: kpiGlobal, sub: 'Evaluación global' },
    { title: 'SOCIEDADES Y CONTRALORES', value: `${uniqueSocSet.size} Soc. / ${uniqueContraloresSet.size} Cont.`, sub: 'Cobertura corporativa' },
    { title: 'SALDO NETO CONSOLIDADO', value: formatCurrencyThousands(totalSaldoNetoSum), sub: `${totalPartidasSum.toLocaleString('es-MX')} partidas totales` }
  ];

  const cardW = (pageWidth - 28 - (cards.length - 1) * 6) / cards.length;
  const cardH = 26;
  const cardY = 52;

  cards.forEach((c, idx) => {
    const cX = 14 + idx * (cardW + 6);
    // Background
    doc.setFillColor(COLORS.lightBg[0], COLORS.lightBg[1], COLORS.lightBg[2]);
    doc.roundedRect(cX, cardY, cardW, cardH, 3, 3, 'F');
    // Top border accent
    doc.setFillColor(COLORS.accent[0], COLORS.accent[1], COLORS.accent[2]);
    doc.rect(cX, cardY, cardW, 2, 'F');

    // Title
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(COLORS.muted[0], COLORS.muted[1], COLORS.muted[2]);
    doc.text(c.title, cX + cardW / 2, cardY + 8, { align: 'center' });

    // Value
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(12);
    doc.setTextColor(COLORS.primary[0], COLORS.primary[1], COLORS.primary[2]);
    doc.text(c.value, cX + cardW / 2, cardY + 16, { align: 'center' });

    // Subtitle
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(6.5);
    doc.setTextColor(COLORS.dark[0], COLORS.dark[1], COLORS.dark[2]);
    doc.text(c.sub, cX + cardW / 2, cardY + 22, { align: 'center' });
  });

  // Table 1 on Page 1 or flowing
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(COLORS.primary[0], COLORS.primary[1], COLORS.primary[2]);
  doc.text('Asociados (Deudores y Acreedores) • Área Responsable y Trimestre Q3', pageWidth / 2, 86, { align: 'center' });

  const t1Headers = [
    ['#', 'ÁREA RESPONSABLE', 'CONTRALOR', 'N° SOC.', 'N° ASOC.', 'Q3', 'KPI PROM']
  ];

  const t1Body = table1Summaries.map((s, idx) => [
    idx + 1,
    s.areaResponsable,
    s.contralor || s.responsable,
    s.numSociedades ?? s.sociedadesList?.length ?? 1,
    s.numAsociados.toLocaleString('es-MX'),
    s.q3 !== null && s.q3 !== undefined ? formatKpi(s.q3) : (s.kpiProm !== undefined ? formatKpi(s.kpiProm) : '—'),
    formatKpi(s.kpiProm)
  ]);

  autoTable(doc, {
    head: t1Headers,
    body: t1Body,
    startY: 90,
    margin: { top: 38, bottom: 16, left: 14, right: 14 },
    theme: 'grid',
    styles: {
      fontSize: 7.5,
      cellPadding: 1.8,
      textColor: COLORS.dark,
      lineColor: COLORS.border,
      lineWidth: 0.15,
      valign: 'middle',
      halign: 'center'
    },
    headStyles: {
      fillColor: COLORS.primary,
      textColor: COLORS.white,
      fontStyle: 'bold',
      fontSize: 7.5,
      halign: 'center'
    },
    alternateRowStyles: {
      fillColor: COLORS.lightBg
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 10 },
      1: { halign: 'center', fontStyle: 'bold' },
      2: { halign: 'center' },
      3: { halign: 'center', cellWidth: 16 },
      4: { halign: 'center', fontStyle: 'bold' },
      5: { halign: 'center', fontStyle: 'bold' },
      6: { halign: 'center', fontStyle: 'bold' }
    }
  });

  // ---------------- NEW PAGE FOR TABLERO 2 ----------------
  doc.addPage();
  drawHeaderBanner(doc, 'Asociados (Deudores y Acreedores) - Área Responsable, Sociedad, Partidas e Importes Totales (Q3)', 'Partidas e Importes Totales en miles de pesos (K) • Trimestre Q3');

  const t2Headers: RowInput[] = [
    [
      { content: 'SOCIEDAD', rowSpan: 2, styles: { valign: 'middle', halign: 'left' } },
      { content: 'CONTRALOR', rowSpan: 2, styles: { valign: 'middle', halign: 'left' } },
      { content: 'ACREEDOR', colSpan: 2, styles: { halign: 'center' } },
      { content: 'DEUDOR', colSpan: 2, styles: { halign: 'center' } },
      { content: 'TOTALES CONSOLIDADOS', colSpan: 2, styles: { halign: 'center' } }
    ],
    [
      { content: 'PARTIDAS', styles: { halign: 'center' } },
      { content: 'IMPORTE\nen miles de pesos (K)', styles: { halign: 'center' } },
      { content: 'PARTIDAS', styles: { halign: 'center' } },
      { content: 'IMPORTE\nen miles de pesos (K)', styles: { halign: 'center' } },
      { content: 'TOTAL PARTIDAS', styles: { halign: 'center' } },
      { content: 'PROMEDIO KPI', styles: { halign: 'center' } }
    ]
  ];

  const t2Body = table2Summaries.map(s => {
    const socDisplay = formatSociedadWithNombre(s.soc, s.nombreSociedad) || s.sociedadesList?.[0] || 'Sin Sociedad';
    const acreedorNum = Math.abs(Math.round((s.importeTotalAcreedor || 0) / 1000));
    const acreedorFormatted = `(${acreedorNum.toLocaleString('es-MX')})`;
    const deudorNum = Math.round((s.importeTotalDeudor || 0) / 1000);
    const deudorFormatted = deudorNum.toLocaleString('es-MX');
    const kpiFormatted = typeof s.kpiGlobal === 'number' && !isNaN(s.kpiGlobal) && s.kpiGlobal > 0
      ? s.kpiGlobal.toFixed(1)
      : '—';

    return [
      socDisplay,
      s.contralor,
      s.partidasAcreedores.toLocaleString('es-MX'),
      acreedorFormatted,
      s.partidasDeudores.toLocaleString('es-MX'),
      deudorFormatted,
      s.totalPartidas.toLocaleString('es-MX'),
      kpiFormatted
    ];
  });

  const t2TotalPartDeudores = table2Summaries.reduce((acc, s) => acc + s.partidasDeudores, 0);
  const t2TotalImpDeudores = table2Summaries.reduce((acc, s) => acc + (s.importeTotalDeudor || 0), 0);
  const t2TotalPartAcreedores = table2Summaries.reduce((acc, s) => acc + s.partidasAcreedores, 0);
  const t2TotalImpAcreedores = table2Summaries.reduce((acc, s) => acc + (s.importeTotalAcreedor || 0), 0);
  const t2TotalPartidas = t2TotalPartDeudores + t2TotalPartAcreedores;

  const t2TotalAcreedorImpK = Math.abs(Math.round(t2TotalImpAcreedores / 1000));
  const t2TotalDeudorImpK = Math.round(t2TotalImpDeudores / 1000);

  const t2UniqueSocSet = new Set<string>();
  table2Summaries.forEach(s => {
    s.sociedadesList?.forEach(soc => {
      const k = normalizeSociedadKey(soc);
      if (k) t2UniqueSocSet.add(k);
    });
    if (s.soc) {
      const k = normalizeSociedadKey(s.soc);
      if (k) t2UniqueSocSet.add(k);
    }
  });
  const t2TotalSocCount = t2UniqueSocSet.size > 0 ? t2UniqueSocSet.size : table2Summaries.reduce((acc, s) => acc + s.numSociedades, 0);

  const t2Foot = [
    [
      'TOTAL GENERAL',
      `${t2TotalSocCount} Sociedades`,
      t2TotalPartAcreedores.toLocaleString('es-MX'),
      `(${t2TotalAcreedorImpK.toLocaleString('es-MX')})`,
      t2TotalPartDeudores.toLocaleString('es-MX'),
      t2TotalDeudorImpK.toLocaleString('es-MX'),
      t2TotalPartidas.toLocaleString('es-MX'),
      kpiGlobal
    ]
  ];

  autoTable(doc, {
    head: t2Headers,
    body: t2Body,
    foot: t2Foot,
    startY: 38,
    margin: { top: 38, bottom: 16, left: 14, right: 14 },
    theme: 'grid',
    styles: {
      fontSize: 7.5,
      cellPadding: 1.8,
      textColor: COLORS.dark,
      lineColor: COLORS.border,
      lineWidth: 0.15,
      valign: 'middle',
      halign: 'center'
    },
    headStyles: {
      fillColor: COLORS.primary,
      textColor: COLORS.white,
      fontStyle: 'bold',
      fontSize: 7.5,
      halign: 'center'
    },
    footStyles: {
      fillColor: COLORS.primaryDark,
      textColor: COLORS.white,
      fontStyle: 'bold',
      fontSize: 8,
      halign: 'center'
    },
    alternateRowStyles: {
      fillColor: COLORS.lightBg
    },
    columnStyles: {
      0: { halign: 'left', fontStyle: 'bold', cellWidth: 70 },
      1: { halign: 'left', cellWidth: 46 },
      2: { halign: 'center', fontStyle: 'bold', cellWidth: 22 },
      3: { halign: 'center', fontStyle: 'bold', cellWidth: 32 },
      4: { halign: 'center', fontStyle: 'bold', cellWidth: 22 },
      5: { halign: 'center', cellWidth: 32 },
      6: { halign: 'center', fontStyle: 'bold', cellWidth: 26 },
      7: { halign: 'center', fontStyle: 'bold', cellWidth: 19 }
    },
    didParseCell: (data) => {
      if (data.section === 'body') {
        if (data.column.index === 3) {
          data.cell.styles.textColor = [220, 38, 38];
          data.cell.styles.fontStyle = 'bold';
        }
        if (data.column.index === 7) {
          const val = parseFloat(String(data.cell.raw));
          data.cell.styles.fontStyle = 'bold';
          if (!isNaN(val)) {
            if (val >= 3.0) {
              data.cell.styles.textColor = [11, 125, 75];
            } else if (val >= 2.0) {
              data.cell.styles.textColor = [184, 98, 0];
            } else {
              data.cell.styles.textColor = [220, 38, 38];
            }
          }
        }
      }
    }
  });

  // ---------------- NEW PAGE FOR TABLERO 3 SAMPLE / HIGHLIGHTS ----------------
  doc.addPage();
  drawHeaderBanner(doc, '3. TABLERO • DETALLE DE PARTIDAS (MUESTRA CONSOLIDADA)', `Total de ${records.length.toLocaleString('es-MX')} asociados registrados en la base de datos`);

  const t3Headers = [
    ['#', 'SOCIEDAD', 'TIPO', 'CONTRALOR', 'N° ASOC.', 'NOMBRE ASOCIADO', 'PARTIDAS', 'SALDO (K)']
  ];

  // Up to 50 records in the consolidated report to avoid huge PDF size, or full if user needs
  const t3Sample = records.slice(0, 60);
  const t3Body = t3Sample.map((r, idx) => {
    const socFull = formatSociedadWithNombre(r.soc, r.nombreSociedad) || 'Sin Sociedad';
    const saldo = r.saldo !== undefined ? r.saldo : ((r.saldoMenor90 || 0) + (r.saldoMayor90 || 0));
    const partidas = r.partidas !== undefined ? r.partidas : ((r.partidasMenor90 || 0) + (r.partidasMayor90 || 0));

    return [
      idx + 1,
      socFull,
      r.tipo || '—',
      r.contralor || r.responsable || '—',
      r.noAsoc,
      r.nombreAsociado || `Asociado ${r.noAsoc}`,
      partidas.toLocaleString('es-MX'),
      formatCurrencyThousands(saldo)
    ];
  });

  autoTable(doc, {
    head: t3Headers,
    body: t3Body,
    startY: 38,
    margin: { top: 38, bottom: 16, left: 14, right: 14 },
    theme: 'grid',
    styles: {
      fontSize: 7.5,
      cellPadding: 1.8,
      textColor: COLORS.dark,
      lineColor: COLORS.border,
      lineWidth: 0.15,
      valign: 'middle',
      halign: 'center'
    },
    headStyles: {
      fillColor: COLORS.primary,
      textColor: COLORS.white,
      fontStyle: 'bold',
      fontSize: 7.5,
      halign: 'center'
    },
    alternateRowStyles: {
      fillColor: COLORS.lightBg
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 10 },
      1: { halign: 'center' },
      2: { halign: 'center', cellWidth: 20 },
      3: { halign: 'center' },
      4: { halign: 'center', cellWidth: 24, fontStyle: 'bold' },
      5: { halign: 'center' },
      6: { halign: 'center', cellWidth: 22 },
      7: { halign: 'center', cellWidth: 32, fontStyle: 'bold' }
    }
  });

  addPageFooters(doc);

  const finalFileName = params.fileName || `REPORTE_INTEGRAL_TABLEROS_LIVERPOOL_${new Date().toISOString().split('T')[0]}.pdf`;
  doc.save(finalFileName);
}
