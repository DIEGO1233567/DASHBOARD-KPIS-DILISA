import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { cleanSociedadValue, formatPartidasString, formatAccountingString } from '../components/FormattedAmount';
import { ResumenAntiguedadRow, SociedadMayor90Row, DetalleCuentaMayorRow } from '../types';

// Colores corporativos oficiales de Liverpool
const PLUM_PRIMARY = [138, 24, 91]; // #8A185B
const PLUM_DARK = [102, 17, 68]; // #661144
const ORANGE_ACCENT = [232, 108, 29]; // #E86C1D
const SLATE_DARK = [30, 41, 59]; // #1E293B
const SLATE_MUTED = [100, 116, 139]; // #64748B
const ROW_ALT = [253, 248, 251]; // sutil rosa pálido

/**
 * Función auxiliar para añadir encabezado corporativo estándar a un PDF
 */
function addCorporateHeader(doc: jsPDF, title: string, subtitle?: string) {
  const pageWidth = doc.internal.pageSize.getWidth();

  // Barra superior decorativa
  doc.setFillColor(PLUM_PRIMARY[0], PLUM_PRIMARY[1], PLUM_PRIMARY[2]);
  doc.rect(0, 0, pageWidth, 16, 'F');

  // Acento naranja inferior a la barra
  doc.setFillColor(ORANGE_ACCENT[0], ORANGE_ACCENT[1], ORANGE_ACCENT[2]);
  doc.rect(0, 16, pageWidth, 1.8, 'F');

  // Marca "EL PUERTO DE LIVERPOOL"
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(9.5);
  doc.setFont('helvetica', 'bold');
  doc.text('EL PUERTO DE LIVERPOOL', 14, 10.5);

  // Fecha y hora
  const dateStr = new Date().toLocaleDateString('es-MX', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.text(`Fecha de Emisión: ${dateStr}`, pageWidth - 14, 10.5, { align: 'right' });

  // Título del documento
  doc.setTextColor(PLUM_PRIMARY[0], PLUM_PRIMARY[1], PLUM_PRIMARY[2]);
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.text(title, 14, 25);

  if (subtitle) {
    doc.setTextColor(SLATE_MUTED[0], SLATE_MUTED[1], SLATE_MUTED[2]);
    doc.setFontSize(7.8);
    doc.setFont('helvetica', 'normal');
    doc.text(subtitle, 14, 30.5, { maxWidth: pageWidth - 28 });
  }
}

/**
 * Función auxiliar para añadir pie de página corporativo con paginación
 */
function addCorporateFooter(doc: jsPDF) {
  const pageCount = (doc as any).internal.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);

    // Línea divisoria
    doc.setDrawColor(220, 220, 220);
    doc.setLineWidth(0.4);
    doc.line(14, pageHeight - 11, pageWidth - 14, pageHeight - 11);

    // Texto de confidencialidad
    doc.setTextColor(SLATE_MUTED[0], SLATE_MUTED[1], SLATE_MUTED[2]);
    doc.setFontSize(7);
    doc.setFont('helvetica', 'normal');
    doc.text('Reporte Oficial • El Puerto de Liverpool • Uso Interno Confidencial', 14, pageHeight - 6.5);

    // Número de página
    doc.setFont('helvetica', 'bold');
    doc.text(`Página ${i} de ${pageCount}`, pageWidth - 14, pageHeight - 6.5, { align: 'right' });
  }
}

/**
 * 1. Exportar a PDF: Resumen por Sociedad, Contralor y Antiguedad
 */
export function exportSociedadMayor90ToPDF(params: {
  data: SociedadMayor90Row[];
  total: {
    sociedad: string;
    noCuentas: number;
    kpi: number;
    menor90Partidas: number;
    menor90Importe: number;
    mayor90Partidas: number;
    mayor90Importe: number;
    totalPartidas: number;
    totalImporte: number;
  };
  inThousands: boolean;
  selectedYear?: string;
  selectedPeriodo?: string;
  selectedContralor?: string;
}) {
  const { data, total, inThousands, selectedYear, selectedPeriodo, selectedContralor } = params;
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });

  const impSuffix = inThousands ? ' (K)' : ' ($)';
  const subtitleParts = [
    'Tablero de Control de Antigüedades e Indicadores KPI por Sociedad',
    selectedYear && selectedYear !== 'all' ? `Año: ${selectedYear}` : null,
    selectedPeriodo && selectedPeriodo !== 'all' ? `Periodo: ${selectedPeriodo}` : null,
    selectedContralor && selectedContralor !== 'all' ? `Contralor: ${selectedContralor}` : null,
    `Cifras expresadas ${inThousands ? 'en Miles de Pesos (K)' : 'en Pesos ($)'}`,
  ].filter(Boolean);

  addCorporateHeader(
    doc,
    'Cuentas de Mayor - Resumen por Sociedad, Contralor y Antiguedad',
    subtitleParts.join('  •  ')
  );

  const head = [
    [
      { content: '#', rowSpan: 2, styles: { halign: 'center' as const, valign: 'middle' as const } },
      { content: 'Sociedad', rowSpan: 2, styles: { halign: 'left' as const, valign: 'middle' as const } },
      { content: 'Contralor', rowSpan: 2, styles: { halign: 'left' as const, valign: 'middle' as const } },
      { content: 'N° Ctas', rowSpan: 2, styles: { halign: 'center' as const, valign: 'middle' as const } },
      { content: 'KPI', rowSpan: 2, styles: { halign: 'center' as const, valign: 'middle' as const } },
      { content: 'Menor a 90 días', colSpan: 2, styles: { halign: 'center' as const } },
      { content: 'Mayor a 90 días', colSpan: 2, styles: { halign: 'center' as const } },
      { content: 'Total Consolidado', colSpan: 2, styles: { halign: 'center' as const } },
    ],
    [
      { content: 'Partidas', styles: { halign: 'center' as const } },
      { content: `Importe${impSuffix}`, styles: { halign: 'right' as const } },
      { content: 'Partidas', styles: { halign: 'center' as const } },
      { content: `Importe${impSuffix}`, styles: { halign: 'right' as const } },
      { content: 'Partidas', styles: { halign: 'center' as const } },
      { content: `Importe${impSuffix}`, styles: { halign: 'right' as const } },
    ],
  ];

  const body = data.map((r, idx) => {
    const soc = cleanSociedadValue(r.sociedad);
    const totP = r.totalPartidas ?? ((r.menor90Partidas || 0) + (r.mayor90Partidas || 0));
    const totI = r.totalImporte ?? ((r.menor90Importe || 0) + (r.mayor90Importe || 0));
    const m90I = r.menor90Importe ?? 0;
    const may90I = r.mayor90Importe ?? 0;

    return [
      idx + 1,
      soc,
      r.contralor || 'Sin Asignar',
      r.noCuentas,
      typeof r.kpi === 'number' && !isNaN(r.kpi) ? (r.kpi > 10 ? (r.kpi / 10).toFixed(1) : r.kpi.toFixed(1)) : '0.0',
      formatPartidasString(r.menor90Partidas),
      formatAccountingString(m90I, { inThousands }),
      formatPartidasString(r.mayor90Partidas),
      formatAccountingString(may90I, { inThousands }),
      formatPartidasString(totP),
      formatAccountingString(totI, { inThousands }),
    ];
  });

  const foot = [
    [
      { content: 'TOTAL GENERAL', colSpan: 3, styles: { halign: 'left' as const, fontStyle: 'bold' as const } },
      { content: String(total.noCuentas), styles: { halign: 'center' as const, fontStyle: 'bold' as const } },
      { content: typeof total.kpi === 'number' && !isNaN(total.kpi) ? (total.kpi > 10 ? (total.kpi / 10).toFixed(1) : total.kpi.toFixed(1)) : '0.0', styles: { halign: 'center' as const, fontStyle: 'bold' as const } },
      { content: formatPartidasString(total.menor90Partidas), styles: { halign: 'center' as const, fontStyle: 'bold' as const } },
      { content: formatAccountingString(total.menor90Importe, { inThousands }), styles: { halign: 'right' as const, fontStyle: 'bold' as const } },
      { content: formatPartidasString(total.mayor90Partidas), styles: { halign: 'center' as const, fontStyle: 'bold' as const } },
      { content: formatAccountingString(total.mayor90Importe, { inThousands }), styles: { halign: 'right' as const, fontStyle: 'bold' as const } },
      { content: formatPartidasString(total.totalPartidas), styles: { halign: 'center' as const, fontStyle: 'bold' as const } },
      { content: formatAccountingString(total.totalImporte, { inThousands }), styles: { halign: 'right' as const, fontStyle: 'bold' as const } },
    ],
  ];

  autoTable(doc, {
    head,
    body,
    foot,
    startY: 35,
    theme: 'grid',
    headStyles: {
      fillColor: PLUM_PRIMARY as any,
      textColor: [255, 255, 255],
      fontSize: 7.5,
      fontStyle: 'bold',
      lineColor: [255, 255, 255],
      lineWidth: 0.15,
      cellPadding: 2,
    },
    footStyles: {
      fillColor: PLUM_PRIMARY as any,
      textColor: [255, 255, 255],
      fontSize: 7.5,
      fontStyle: 'bold',
      lineColor: [255, 255, 255],
      lineWidth: 0.15,
      cellPadding: 2.2,
    },
    bodyStyles: {
      fontSize: 7,
      textColor: SLATE_DARK as any,
      lineColor: [235, 235, 235],
      lineWidth: 0.1,
      cellPadding: 1.8,
    },
    alternateRowStyles: {
      fillColor: [254, 250, 252] as any,
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 10 },
      1: { halign: 'left', fontStyle: 'bold', cellWidth: 20 },
      2: { halign: 'left' },
      3: { halign: 'center', cellWidth: 16 },
      4: { halign: 'center', cellWidth: 15 },
      5: { halign: 'center', cellWidth: 22 },
      6: { halign: 'right', cellWidth: 32 },
      7: { halign: 'center', cellWidth: 22 },
      8: { halign: 'right', cellWidth: 32 },
      9: { halign: 'center', fontStyle: 'bold', cellWidth: 22 },
      10: { halign: 'right', fontStyle: 'bold', cellWidth: 34 },
    },
    didParseCell: (hookData) => {
      const rawText = Array.isArray(hookData.cell.text) ? hookData.cell.text.join('') : String(hookData.cell.text || '');
      const isNegative = rawText.includes('(') && rawText.includes(')');

      if (hookData.section === 'body') {
        if (isNegative) {
          hookData.cell.styles.textColor = [190, 24, 93];
          hookData.cell.styles.fontStyle = 'bold';
        }
        if (hookData.column.index >= 9) {
          hookData.cell.styles.fontStyle = 'bold';
          if (!hookData.row.raw || (hookData.row.index % 2 === 0)) {
            hookData.cell.styles.fillColor = [253, 242, 248];
          }
        }
      } else if (hookData.section === 'foot') {
        if (isNegative) {
          hookData.cell.styles.textColor = [254, 202, 202];
          hookData.cell.styles.fontStyle = 'bold';
        } else {
          hookData.cell.styles.textColor = [255, 255, 255];
          hookData.cell.styles.fontStyle = 'bold';
        }
      }
    },
    margin: { top: 35, bottom: 16, left: 14, right: 14 },
  });

  addCorporateFooter(doc);

  const fileDate = new Date().toISOString().slice(0, 10);
  doc.save(`LIVERPOOL_RESUMEN_SOCIEDAD_CONTRALOR_ANTIGUEDAD_${fileDate}.pdf`);
}

/**
 * 2. Exportar a PDF: Resumen Sociedad y Antigüedad
 */
export function exportResumenAntiguedadToPDF(params: {
  data: ResumenAntiguedadRow[];
  total: ResumenAntiguedadRow;
  inThousands: boolean;
  selectedYear?: string;
  selectedPeriodo?: string;
  tramoFilter?: string;
}) {
  const { data, total, inThousands, selectedYear, selectedPeriodo, tramoFilter } = params;
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });

  const impSuffix = inThousands ? ' (K)' : ' ($)';
  const subtitleParts = [
    'Matriz Consolidada de Partidas e Importes por Tramo de Vencimiento',
    selectedYear && selectedYear !== 'all' ? `Año: ${selectedYear}` : null,
    selectedPeriodo && selectedPeriodo !== 'all' ? `Periodo: ${selectedPeriodo}` : null,
    tramoFilter && tramoFilter !== 'all' ? `Filtro: ${tramoFilter}` : null,
    `Cifras expresadas ${inThousands ? 'en Miles de Pesos (K)' : 'en Pesos ($)'}`,
  ].filter(Boolean);

  addCorporateHeader(
    doc,
    'Cuentas de Mayor - Resumen Sociedad y Antigüedad',
    subtitleParts.join('  •  ')
  );

  const head = [
    [
      { content: '#', rowSpan: 2, styles: { halign: 'center' as const, valign: 'middle' as const } },
      { content: 'Sociedad', rowSpan: 2, styles: { halign: 'left' as const, valign: 'middle' as const } },
      { content: 'Menor a 90 días', colSpan: 2, styles: { halign: 'center' as const } },
      { content: 'Menor a 120 días', colSpan: 2, styles: { halign: 'center' as const } },
      { content: 'Menor a 180 días', colSpan: 2, styles: { halign: 'center' as const } },
      { content: 'Mayor a 180 días', colSpan: 2, styles: { halign: 'center' as const } },
      { content: 'Total Consolidado', colSpan: 2, styles: { halign: 'center' as const } },
    ],
    [
      { content: 'Partidas', styles: { halign: 'center' as const } },
      { content: `Importe${impSuffix}`, styles: { halign: 'right' as const } },
      { content: 'Partidas', styles: { halign: 'center' as const } },
      { content: `Importe${impSuffix}`, styles: { halign: 'right' as const } },
      { content: 'Partidas', styles: { halign: 'center' as const } },
      { content: `Importe${impSuffix}`, styles: { halign: 'right' as const } },
      { content: 'Partidas', styles: { halign: 'center' as const } },
      { content: `Importe${impSuffix}`, styles: { halign: 'right' as const } },
      { content: 'Partidas', styles: { halign: 'center' as const } },
      { content: `Importe${impSuffix}`, styles: { halign: 'right' as const } },
    ],
  ];

  const body = data.map((r, idx) => [
    idx + 1,
    cleanSociedadValue(r.sociedad),
    formatPartidasString(r.menor90Partidas),
    formatAccountingString(r.menor90Importe, { inThousands }),
    formatPartidasString(r.menor120Partidas),
    formatAccountingString(r.menor120Importe, { inThousands }),
    formatPartidasString(r.menor180Partidas),
    formatAccountingString(r.menor180Importe, { inThousands }),
    formatPartidasString(r.mayor180Partidas),
    formatAccountingString(r.mayor180Importe, { inThousands }),
    formatPartidasString(r.totalPartidas),
    formatAccountingString(r.totalImporte, { inThousands }),
  ]);

  const foot = [
    [
      { content: 'TOTAL CONSOLIDADO', colSpan: 2, styles: { halign: 'left' as const, fontStyle: 'bold' as const } },
      { content: formatPartidasString(total.menor90Partidas), styles: { halign: 'center' as const, fontStyle: 'bold' as const } },
      { content: formatAccountingString(total.menor90Importe, { inThousands }), styles: { halign: 'right' as const, fontStyle: 'bold' as const } },
      { content: formatPartidasString(total.menor120Partidas), styles: { halign: 'center' as const, fontStyle: 'bold' as const } },
      { content: formatAccountingString(total.menor120Importe, { inThousands }), styles: { halign: 'right' as const, fontStyle: 'bold' as const } },
      { content: formatPartidasString(total.menor180Partidas), styles: { halign: 'center' as const, fontStyle: 'bold' as const } },
      { content: formatAccountingString(total.menor180Importe, { inThousands }), styles: { halign: 'right' as const, fontStyle: 'bold' as const } },
      { content: formatPartidasString(total.mayor180Partidas), styles: { halign: 'center' as const, fontStyle: 'bold' as const } },
      { content: formatAccountingString(total.mayor180Importe, { inThousands }), styles: { halign: 'right' as const, fontStyle: 'bold' as const } },
      { content: formatPartidasString(total.totalPartidas), styles: { halign: 'center' as const, fontStyle: 'bold' as const } },
      { content: formatAccountingString(total.totalImporte, { inThousands }), styles: { halign: 'right' as const, fontStyle: 'bold' as const } },
    ],
  ];

  autoTable(doc, {
    head,
    body,
    foot,
    startY: 35,
    theme: 'grid',
    headStyles: {
      fillColor: PLUM_PRIMARY as any,
      textColor: [255, 255, 255],
      fontSize: 7.2,
      fontStyle: 'bold',
      lineColor: [255, 255, 255],
      lineWidth: 0.15,
      cellPadding: 2,
    },
    footStyles: {
      fillColor: PLUM_PRIMARY as any,
      textColor: [255, 255, 255],
      fontSize: 7.2,
      fontStyle: 'bold',
      lineColor: [255, 255, 255],
      lineWidth: 0.15,
      cellPadding: 2.2,
    },
    bodyStyles: {
      fontSize: 6.8,
      textColor: SLATE_DARK as any,
      lineColor: [235, 235, 235],
      lineWidth: 0.1,
      cellPadding: 1.8,
    },
    alternateRowStyles: {
      fillColor: [254, 250, 252] as any,
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 9 },
      1: { halign: 'left', fontStyle: 'bold', cellWidth: 20 },
      2: { halign: 'center', cellWidth: 18 },
      3: { halign: 'right', cellWidth: 29 },
      4: { halign: 'center', cellWidth: 18 },
      5: { halign: 'right', cellWidth: 29 },
      6: { halign: 'center', cellWidth: 18 },
      7: { halign: 'right', cellWidth: 29 },
      8: { halign: 'center', cellWidth: 18 },
      9: { halign: 'right', cellWidth: 29 },
      10: { halign: 'center', fontStyle: 'bold', cellWidth: 21 },
      11: { halign: 'right', fontStyle: 'bold', cellWidth: 31 },
    },
    didParseCell: (hookData) => {
      const rawText = Array.isArray(hookData.cell.text) ? hookData.cell.text.join('') : String(hookData.cell.text || '');
      const isNegative = rawText.includes('(') && rawText.includes(')');

      if (hookData.section === 'body') {
        if (isNegative) {
          hookData.cell.styles.textColor = [190, 24, 93];
          hookData.cell.styles.fontStyle = 'bold';
        }
        if (hookData.column.index >= 10) {
          hookData.cell.styles.fontStyle = 'bold';
          if (!hookData.row.raw || (hookData.row.index % 2 === 0)) {
            hookData.cell.styles.fillColor = [253, 242, 248];
          }
        }
      } else if (hookData.section === 'foot') {
        if (isNegative) {
          hookData.cell.styles.textColor = [254, 202, 202];
          hookData.cell.styles.fontStyle = 'bold';
        } else {
          hookData.cell.styles.textColor = [255, 255, 255];
          hookData.cell.styles.fontStyle = 'bold';
        }
      }
    },
    margin: { top: 35, bottom: 16, left: 14, right: 14 },
  });

  addCorporateFooter(doc);

  const fileDate = new Date().toISOString().slice(0, 10);
  doc.save(`LIVERPOOL_RESUMEN_SOCIEDAD_Y_ANTIGUEDAD_${fileDate}.pdf`);
}

/**
 * 3. Exportar a PDF: Detalle Consolidado de Cuentas de Mayor y Partidas
 */
export function exportDetalleCuentasMayorToPDF(params: {
  data: DetalleCuentaMayorRow[];
  total: { noPartidas: number; importeTotal: number };
  inThousands: boolean;
  selectedYear?: string;
  selectedPeriodo?: string;
}) {
  const { data, total, inThousands, selectedYear, selectedPeriodo } = params;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  const impSuffix = inThousands ? ' (K)' : ' ($)';
  const subtitleParts = [
    'Detalle Consolidado por Sociedad, Área Responsable y Cuenta Contable',
    selectedYear && selectedYear !== 'all' ? `Año: ${selectedYear}` : null,
    selectedPeriodo && selectedPeriodo !== 'all' ? `Periodo: ${selectedPeriodo}` : null,
    `Cifras expresadas ${inThousands ? 'en Miles de Pesos (K)' : 'en Pesos ($)'}`,
  ].filter(Boolean);

  addCorporateHeader(
    doc,
    'Cuentas de Mayor - Detalle Consolidado de Cuentas de Mayor y Partidas',
    subtitleParts.join('  •  ')
  );

  const head = [
    [
      { content: '#', styles: { halign: 'center' as const } },
      { content: 'Sociedad', styles: { halign: 'center' as const } },
      { content: 'Área Responsable', styles: { halign: 'left' as const } },
      { content: 'Cuenta de Mayor', styles: { halign: 'left' as const } },
      { content: 'Naturaleza', styles: { halign: 'center' as const } },
      { content: 'Partidas', styles: { halign: 'center' as const } },
      { content: `Importe Total${impSuffix}`, styles: { halign: 'right' as const } },
    ],
  ];

  // Limitar en PDF a los registros actuales (hasta 1,000 para garantizar rendimiento)
  const rowsToPrint = data.slice(0, 1000);

  const body = rowsToPrint.map((r, idx) => [
    idx + 1,
    cleanSociedadValue(r.sociedad),
    r.areaResponsable,
    r.cuentaMayor,
    r.importeTotal < 0 ? 'Acreedor' : 'Deudor',
    formatPartidasString(r.noPartidas),
    formatAccountingString(r.importeTotal, { inThousands }),
  ]);

  const foot = [
    [
      { content: 'TOTAL GENERAL', colSpan: 5, styles: { halign: 'left' as const, fontStyle: 'bold' as const } },
      { content: formatPartidasString(total.noPartidas), styles: { halign: 'center' as const, fontStyle: 'bold' as const } },
      { content: formatAccountingString(total.importeTotal, { inThousands }), styles: { halign: 'right' as const, fontStyle: 'bold' as const } },
    ],
  ];

  autoTable(doc, {
    head,
    body,
    foot,
    startY: 35,
    theme: 'grid',
    headStyles: {
      fillColor: PLUM_PRIMARY as any,
      textColor: [255, 255, 255],
      fontSize: 8,
      fontStyle: 'bold',
      lineColor: [255, 255, 255],
      lineWidth: 0.15,
      cellPadding: 2.2,
    },
    footStyles: {
      fillColor: PLUM_PRIMARY as any,
      textColor: [255, 255, 255],
      fontSize: 8,
      fontStyle: 'bold',
      lineColor: [255, 255, 255],
      lineWidth: 0.15,
      cellPadding: 2.5,
    },
    bodyStyles: {
      fontSize: 7.5,
      textColor: SLATE_DARK as any,
      lineColor: [235, 235, 235],
      lineWidth: 0.1,
      cellPadding: 2,
    },
    alternateRowStyles: {
      fillColor: [254, 250, 252] as any,
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 10 },
      1: { halign: 'center', fontStyle: 'bold', cellWidth: 20 },
      2: { halign: 'left' },
      3: { halign: 'left', fontStyle: 'bold' },
      4: { halign: 'center', cellWidth: 24 },
      5: { halign: 'center', cellWidth: 22 },
      6: { halign: 'right', fontStyle: 'bold', cellWidth: 32 },
    },
    didParseCell: (hookData) => {
      const rawText = Array.isArray(hookData.cell.text) ? hookData.cell.text.join('') : String(hookData.cell.text || '');
      const isNegative = rawText.includes('(') && rawText.includes(')');

      if (hookData.section === 'body') {
        if (isNegative) {
          hookData.cell.styles.textColor = [190, 24, 93];
          hookData.cell.styles.fontStyle = 'bold';
        }
      } else if (hookData.section === 'foot') {
        if (isNegative) {
          hookData.cell.styles.textColor = [254, 202, 202];
          hookData.cell.styles.fontStyle = 'bold';
        } else {
          hookData.cell.styles.textColor = [255, 255, 255];
          hookData.cell.styles.fontStyle = 'bold';
        }
      }
    },
    margin: { top: 35, bottom: 16, left: 14, right: 14 },
  });

  addCorporateFooter(doc);

  const fileDate = new Date().toISOString().slice(0, 10);
  doc.save(`LIVERPOOL_DETALLE_CUENTAS_MAYOR_${fileDate}.pdf`);
}

/**
 * 4. Exportar TODAS las Matrices Consolidadas en un único documento PDF Ejecutivo
 */
export function exportAllTablerosToPDF(params: {
  resumenData: ResumenAntiguedadRow[];
  resumenTotal: ResumenAntiguedadRow;
  sociedadMayorData: SociedadMayor90Row[];
  sociedadMayorTotal: {
    sociedad: string;
    noCuentas: number;
    kpi: number;
    menor90Partidas: number;
    menor90Importe: number;
    mayor90Partidas: number;
    mayor90Importe: number;
    totalPartidas: number;
    totalImporte: number;
  };
  detalleCuentasData: DetalleCuentaMayorRow[];
  detalleCuentasTotal: { noPartidas: number; importeTotal: number };
  inThousands: boolean;
}) {
  const {
    resumenData,
    resumenTotal,
    sociedadMayorData,
    sociedadMayorTotal,
    inThousands,
  } = params;

  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const impSuffix = inThousands ? ' (K)' : ' ($)';

  // SECCIÓN 1: Resumen por Sociedad, Contralor y Antiguedad
  addCorporateHeader(
    doc,
    'Cuentas de Mayor - Resumen por Sociedad, Contralor y Antiguedad',
    `Cifras expresadas ${inThousands ? 'en Miles de Pesos (K)' : 'en Pesos ($)'}`
  );

  autoTable(doc, {
    head: [
      [
        { content: '#', rowSpan: 2, styles: { halign: 'center' as const, valign: 'middle' as const } },
        { content: 'Sociedad', rowSpan: 2, styles: { halign: 'left' as const, valign: 'middle' as const } },
        { content: 'Contralor', rowSpan: 2, styles: { halign: 'left' as const, valign: 'middle' as const } },
        { content: 'N° Ctas', rowSpan: 2, styles: { halign: 'center' as const, valign: 'middle' as const } },
        { content: 'KPI', rowSpan: 2, styles: { halign: 'center' as const, valign: 'middle' as const } },
        { content: 'Menor a 90 días', colSpan: 2, styles: { halign: 'center' as const } },
        { content: 'Mayor a 90 días', colSpan: 2, styles: { halign: 'center' as const } },
        { content: 'Total Consolidado', colSpan: 2, styles: { halign: 'center' as const } },
      ],
      [
        { content: 'Partidas', styles: { halign: 'center' as const } },
        { content: `Importe${impSuffix}`, styles: { halign: 'right' as const } },
        { content: 'Partidas', styles: { halign: 'center' as const } },
        { content: `Importe${impSuffix}`, styles: { halign: 'right' as const } },
        { content: 'Partidas', styles: { halign: 'center' as const } },
        { content: `Importe${impSuffix}`, styles: { halign: 'right' as const } },
      ],
    ],
    body: sociedadMayorData.map((r, idx) => [
      idx + 1,
      cleanSociedadValue(r.sociedad),
      r.contralor || 'Sin Asignar',
      r.noCuentas,
      typeof r.kpi === 'number' && !isNaN(r.kpi) ? (r.kpi > 10 ? (r.kpi / 10).toFixed(1) : r.kpi.toFixed(1)) : '0.0',
      formatPartidasString(r.menor90Partidas),
      formatAccountingString(r.menor90Importe, { inThousands }),
      formatPartidasString(r.mayor90Partidas),
      formatAccountingString(r.mayor90Importe, { inThousands }),
      formatPartidasString(r.totalPartidas ?? ((r.menor90Partidas || 0) + (r.mayor90Partidas || 0))),
      formatAccountingString(r.totalImporte ?? ((r.menor90Importe || 0) + (r.mayor90Importe || 0)), { inThousands }),
    ]),
    foot: [
      [
        { content: 'TOTAL GENERAL', colSpan: 3, styles: { halign: 'left' as const, fontStyle: 'bold' as const } },
        { content: String(sociedadMayorTotal.noCuentas), styles: { halign: 'center' as const, fontStyle: 'bold' as const } },
        { content: typeof sociedadMayorTotal.kpi === 'number' && !isNaN(sociedadMayorTotal.kpi) ? (Number(sociedadMayorTotal.kpi) > 10 ? Number(sociedadMayorTotal.kpi) / 10 : Number(sociedadMayorTotal.kpi)).toFixed(1) : '0.0', styles: { halign: 'center' as const, fontStyle: 'bold' as const } },
        { content: formatPartidasString(sociedadMayorTotal.menor90Partidas), styles: { halign: 'center' as const, fontStyle: 'bold' as const } },
        { content: formatAccountingString(sociedadMayorTotal.menor90Importe, { inThousands }), styles: { halign: 'right' as const, fontStyle: 'bold' as const } },
        { content: formatPartidasString(sociedadMayorTotal.mayor90Partidas), styles: { halign: 'center' as const, fontStyle: 'bold' as const } },
        { content: formatAccountingString(sociedadMayorTotal.mayor90Importe, { inThousands }), styles: { halign: 'right' as const, fontStyle: 'bold' as const } },
        { content: formatPartidasString(sociedadMayorTotal.totalPartidas), styles: { halign: 'center' as const, fontStyle: 'bold' as const } },
        { content: formatAccountingString(sociedadMayorTotal.totalImporte, { inThousands }), styles: { halign: 'right' as const, fontStyle: 'bold' as const } },
      ],
    ],
    startY: 35,
    theme: 'grid',
    headStyles: {
      fillColor: PLUM_PRIMARY as any,
      textColor: [255, 255, 255],
      fontSize: 7.5,
      fontStyle: 'bold',
      lineColor: [255, 255, 255],
      lineWidth: 0.15,
      cellPadding: 2,
    },
    footStyles: {
      fillColor: PLUM_PRIMARY as any,
      textColor: [255, 255, 255],
      fontSize: 7.5,
      fontStyle: 'bold',
      lineColor: [255, 255, 255],
      lineWidth: 0.15,
      cellPadding: 2.2,
    },
    bodyStyles: {
      fontSize: 7,
      textColor: SLATE_DARK as any,
      lineColor: [235, 235, 235],
      lineWidth: 0.1,
      cellPadding: 1.8,
    },
    alternateRowStyles: {
      fillColor: [254, 250, 252] as any,
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 10 },
      1: { halign: 'left', fontStyle: 'bold', cellWidth: 20 },
      2: { halign: 'left' },
      3: { halign: 'center', cellWidth: 16 },
      4: { halign: 'center', cellWidth: 15 },
      5: { halign: 'center', cellWidth: 22 },
      6: { halign: 'right', cellWidth: 32 },
      7: { halign: 'center', cellWidth: 22 },
      8: { halign: 'right', cellWidth: 32 },
      9: { halign: 'center', fontStyle: 'bold', cellWidth: 22 },
      10: { halign: 'right', fontStyle: 'bold', cellWidth: 34 },
    },
    didParseCell: (hookData) => {
      const rawText = Array.isArray(hookData.cell.text) ? hookData.cell.text.join('') : String(hookData.cell.text || '');
      const isNegative = rawText.includes('(') && rawText.includes(')');

      if (hookData.section === 'body') {
        if (isNegative) {
          hookData.cell.styles.textColor = [190, 24, 93];
          hookData.cell.styles.fontStyle = 'bold';
        }
        if (hookData.column.index >= 9) {
          hookData.cell.styles.fontStyle = 'bold';
          if (!hookData.row.raw || (hookData.row.index % 2 === 0)) {
            hookData.cell.styles.fillColor = [253, 242, 248];
          }
        }
      } else if (hookData.section === 'foot') {
        if (isNegative) {
          hookData.cell.styles.textColor = [254, 202, 202];
          hookData.cell.styles.fontStyle = 'bold';
        } else {
          hookData.cell.styles.textColor = [255, 255, 255];
          hookData.cell.styles.fontStyle = 'bold';
        }
      }
    },
    margin: { top: 35, bottom: 16, left: 14, right: 14 },
  });

  // SECCIÓN 2: Resumen Sociedad y Antigüedad (en nueva página)
  doc.addPage();
  addCorporateHeader(
    doc,
    'Cuentas de Mayor - Resumen Sociedad y Antigüedad',
    `Cifras expresadas ${inThousands ? 'en Miles de Pesos (K)' : 'en Pesos ($)'}`
  );

  autoTable(doc, {
    head: [
      [
        { content: '#', rowSpan: 2, styles: { halign: 'center' as const, valign: 'middle' as const } },
        { content: 'Sociedad', rowSpan: 2, styles: { halign: 'left' as const, valign: 'middle' as const } },
        { content: 'Menor a 90 días', colSpan: 2, styles: { halign: 'center' as const } },
        { content: 'Menor a 120 días', colSpan: 2, styles: { halign: 'center' as const } },
        { content: 'Menor a 180 días', colSpan: 2, styles: { halign: 'center' as const } },
        { content: 'Mayor a 180 días', colSpan: 2, styles: { halign: 'center' as const } },
        { content: 'Total Consolidado', colSpan: 2, styles: { halign: 'center' as const } },
      ],
      [
        { content: 'Partidas', styles: { halign: 'center' as const } },
        { content: `Importe${impSuffix}`, styles: { halign: 'right' as const } },
        { content: 'Partidas', styles: { halign: 'center' as const } },
        { content: `Importe${impSuffix}`, styles: { halign: 'right' as const } },
        { content: 'Partidas', styles: { halign: 'center' as const } },
        { content: `Importe${impSuffix}`, styles: { halign: 'right' as const } },
        { content: 'Partidas', styles: { halign: 'center' as const } },
        { content: `Importe${impSuffix}`, styles: { halign: 'right' as const } },
        { content: 'Partidas', styles: { halign: 'center' as const } },
        { content: `Importe${impSuffix}`, styles: { halign: 'right' as const } },
      ],
    ],
    body: resumenData.map((r, idx) => [
      idx + 1,
      cleanSociedadValue(r.sociedad),
      formatPartidasString(r.menor90Partidas),
      formatAccountingString(r.menor90Importe, { inThousands }),
      formatPartidasString(r.menor120Partidas),
      formatAccountingString(r.menor120Importe, { inThousands }),
      formatPartidasString(r.menor180Partidas),
      formatAccountingString(r.menor180Importe, { inThousands }),
      formatPartidasString(r.mayor180Partidas),
      formatAccountingString(r.mayor180Importe, { inThousands }),
      formatPartidasString(r.totalPartidas),
      formatAccountingString(r.totalImporte, { inThousands }),
    ]),
    foot: [
      [
        { content: 'TOTAL CONSOLIDADO', colSpan: 2, styles: { halign: 'left' as const, fontStyle: 'bold' as const } },
        { content: formatPartidasString(resumenTotal.menor90Partidas), styles: { halign: 'center' as const, fontStyle: 'bold' as const } },
        { content: formatAccountingString(resumenTotal.menor90Importe, { inThousands }), styles: { halign: 'right' as const, fontStyle: 'bold' as const } },
        { content: formatPartidasString(resumenTotal.menor120Partidas), styles: { halign: 'center' as const, fontStyle: 'bold' as const } },
        { content: formatAccountingString(resumenTotal.menor120Importe, { inThousands }), styles: { halign: 'right' as const, fontStyle: 'bold' as const } },
        { content: formatPartidasString(resumenTotal.menor180Partidas), styles: { halign: 'center' as const, fontStyle: 'bold' as const } },
        { content: formatAccountingString(resumenTotal.menor180Importe, { inThousands }), styles: { halign: 'right' as const, fontStyle: 'bold' as const } },
        { content: formatPartidasString(resumenTotal.mayor180Partidas), styles: { halign: 'center' as const, fontStyle: 'bold' as const } },
        { content: formatAccountingString(resumenTotal.mayor180Importe, { inThousands }), styles: { halign: 'right' as const, fontStyle: 'bold' as const } },
        { content: formatPartidasString(resumenTotal.totalPartidas), styles: { halign: 'center' as const, fontStyle: 'bold' as const } },
        { content: formatAccountingString(resumenTotal.totalImporte, { inThousands }), styles: { halign: 'right' as const, fontStyle: 'bold' as const } },
      ],
    ],
    startY: 35,
    theme: 'grid',
    headStyles: {
      fillColor: PLUM_PRIMARY as any,
      textColor: [255, 255, 255],
      fontSize: 7.2,
      fontStyle: 'bold',
      lineColor: [255, 255, 255],
      lineWidth: 0.15,
      cellPadding: 2,
    },
    footStyles: {
      fillColor: PLUM_PRIMARY as any,
      textColor: [255, 255, 255],
      fontSize: 7.2,
      fontStyle: 'bold',
      lineColor: [255, 255, 255],
      lineWidth: 0.15,
      cellPadding: 2.2,
    },
    bodyStyles: {
      fontSize: 6.8,
      textColor: SLATE_DARK as any,
      lineColor: [235, 235, 235],
      lineWidth: 0.1,
      cellPadding: 1.8,
    },
    alternateRowStyles: {
      fillColor: [254, 250, 252] as any,
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 9 },
      1: { halign: 'left', fontStyle: 'bold', cellWidth: 20 },
      2: { halign: 'center', cellWidth: 18 },
      3: { halign: 'right', cellWidth: 29 },
      4: { halign: 'center', cellWidth: 18 },
      5: { halign: 'right', cellWidth: 29 },
      6: { halign: 'center', cellWidth: 18 },
      7: { halign: 'right', cellWidth: 29 },
      8: { halign: 'center', cellWidth: 18 },
      9: { halign: 'right', cellWidth: 29 },
      10: { halign: 'center', fontStyle: 'bold', cellWidth: 21 },
      11: { halign: 'right', fontStyle: 'bold', cellWidth: 31 },
    },
    didParseCell: (hookData) => {
      const rawText = Array.isArray(hookData.cell.text) ? hookData.cell.text.join('') : String(hookData.cell.text || '');
      const isNegative = rawText.includes('(') && rawText.includes(')');

      if (hookData.section === 'body') {
        if (isNegative) {
          hookData.cell.styles.textColor = [190, 24, 93];
          hookData.cell.styles.fontStyle = 'bold';
        }
        if (hookData.column.index >= 10) {
          hookData.cell.styles.fontStyle = 'bold';
          if (!hookData.row.raw || (hookData.row.index % 2 === 0)) {
            hookData.cell.styles.fillColor = [253, 242, 248];
          }
        }
      } else if (hookData.section === 'foot') {
        if (isNegative) {
          hookData.cell.styles.textColor = [254, 202, 202];
          hookData.cell.styles.fontStyle = 'bold';
        } else {
          hookData.cell.styles.textColor = [255, 255, 255];
          hookData.cell.styles.fontStyle = 'bold';
        }
      }
    },
    margin: { top: 35, bottom: 16, left: 14, right: 14 },
  });

  addCorporateFooter(doc);

  const fileDate = new Date().toISOString().slice(0, 10);
  doc.save(`LIVERPOOL_MATRICES_CONSOLIDADAS_${fileDate}.pdf`);
}
