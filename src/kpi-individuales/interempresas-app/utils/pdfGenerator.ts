import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { PivotRowData, ContralorRowData } from '../types';
import { formatCurrencyMatrix, formatCurrencyMatrixExact, formatNumber, formatKpi } from './excelParser';

export interface BitacoraMapEntry {
  comentario?: string;
  estatus?: string;
  fecha?: string;
  fechaFormatted?: string;
  autor?: string;
  visualizado?: boolean;
  fechaVisualizacion?: string;
  horaVisualizacion?: string;
}

// Colores corporativos Liverpool
const COLOR_PRIMARY: [number, number, number] = [138, 24, 91]; // #8A185B
const COLOR_SECONDARY: [number, number, number] = [102, 17, 68]; // #661144
const COLOR_ACCENT: [number, number, number] = [232, 108, 29]; // #E86C1D
const COLOR_SLATE_DARK: [number, number, number] = [30, 41, 59]; // slate-800
const COLOR_SLATE_LIGHT: [number, number, number] = [248, 250, 252]; // slate-50

/**
 * Genera el sufijo del título según el trimestre o periodo seleccionado
 * Ej: 'Q2' o ['Q2'] -> ' DEL Q2'
 *     ['Q1'] -> ' DEL Q1'
 *     ['Q3'] -> ' DEL Q3'
 */
export function getQuarterTitleSuffix(selectedQuarter?: string | string[]): string {
  if (!selectedQuarter) return '';
  if (Array.isArray(selectedQuarter)) {
    if (selectedQuarter.length === 0 || selectedQuarter.length >= 4) return '';
    if (selectedQuarter.length === 1) {
      const q = selectedQuarter[0].trim().toUpperCase();
      if (!q || q === 'ALL' || q === 'TODOS') return '';
      return ` DEL ${q}`;
    }
    return ` DEL ${selectedQuarter.map(q => q.trim().toUpperCase()).join(' - ')}`;
  }
  const clean = selectedQuarter.trim();
  if (!clean || clean.toLowerCase() === 'all' || clean.toLowerCase() === 'todos') return '';
  const upper = clean.toUpperCase();
  if (upper.startsWith('DEL ')) return ` ${upper}`;
  return ` DEL ${upper}`;
}

export function getQuarterFileSuffix(selectedQuarter?: string | string[]): string {
  if (!selectedQuarter) return '';
  if (Array.isArray(selectedQuarter)) {
    if (selectedQuarter.length === 0 || selectedQuarter.length >= 4) return '';
    return `_${selectedQuarter.map(q => q.trim().toUpperCase()).join('-')}`;
  }
  const clean = selectedQuarter.trim().toUpperCase();
  if (!clean || clean === 'ALL' || clean === 'TODOS') return '';
  const withoutDel = clean.startsWith('DEL ') ? clean.substring(4).trim() : clean;
  return `_${withoutDel}`;
}

/**
 * Colores oficiales del semáforo KPI para PDF (homologados exactamente con la matriz en pantalla):
 * - Verde (>= 3.0): Fondo menta #E8F8F0, Texto verde #0B7D4B
 * - Amarillo/Ámbar (>= 2.0 y < 3.0): Fondo crema #FEF9EC, Texto ámbar #B86200
 * - Rojo (< 2.0): Fondo rubor #FDF2F4, Texto rojo #DC2626
 */
export function getKpiPdfColors(kpi: number): {
  fillColor: [number, number, number];
  textColor: [number, number, number];
  borderColor: [number, number, number];
} {
  if (!kpi || isNaN(kpi) || kpi <= 0) {
    return {
      fillColor: [248, 250, 252],
      textColor: [100, 116, 139],
      borderColor: [226, 232, 240]
    };
  }
  const val = Number(kpi.toFixed(1));
  if (val >= 3.0) {
    return {
      fillColor: [220, 252, 231], // #DCFCE7 verde claro pastel (exacto a la imagen del usuario)
      textColor: [22, 101, 52],   // #166534 verde oscuro (exacto a la imagen del usuario)
      borderColor: [187, 247, 208] // #BBF7D0
    };
  }
  if (val >= 2.0) {
    return {
      fillColor: [254, 249, 195], // #FEF9C3 amarillo pastel
      textColor: [133, 77, 14],   // #854D0E ámbar / marrón
      borderColor: [254, 240, 138] // #FEF08A
    };
  }
  return {
    fillColor: [254, 226, 226], // #FEE2E2 rojo suave pastel
    textColor: [153, 27, 27],   // #991B1B rojo oscuro
    borderColor: [254, 202, 202] // #FECACA
  };
}

/**
 * Agrega encabezado y pie de página institucional en cada página del PDF
 */
function addDocumentHeaderFooter(doc: jsPDF, title: string, subtitle: string, issueDateStr: string) {
  const totalPages = (doc as any).internal.getNumberOfPages();
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  for (let i = 1; i <= totalPages; i++) {
    doc.setPage(i);

    // Barra superior decorativa magenta
    doc.setFillColor(...COLOR_PRIMARY);
    doc.rect(0, 0, pageWidth, 4, 'F');

    // Header institucional
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.setTextColor(138, 24, 91);
    doc.text('EL PUERTO DE LIVERPOOL • CONTRALORÍA CORPORATIVA', 14, 10);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7);
    doc.setTextColor(100, 116, 139);
    doc.text(`Fecha de Emisión: ${issueDateStr}`, pageWidth - 14, 10, { align: 'right' });

    // Línea separadora tenue de header
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.line(14, 12, pageWidth - 14, 12);

    // Pie de página institucional
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.line(14, pageHeight - 10, pageWidth - 14, pageHeight - 10);

    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7);
    doc.setTextColor(148, 163, 184);
    doc.text('Documento Confidencial • Informe Oficial para Dirección General y Contraloría Corporativa', 14, pageHeight - 6);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(`Página ${i} de ${totalPages}`, pageWidth - 14, pageHeight - 6, { align: 'right' });
  }
}

/**
 * Resuelve la etiqueta de trimestre para el título institucional
 * Ej: 'Q3', 'Q2', etc. (por defecto 'Q3' si no se especifica o está en blanco)
 */
export function resolveQuarterTag(selectedQuarter?: string | string[]): string {
  if (selectedQuarter) {
    if (Array.isArray(selectedQuarter)) {
      if (selectedQuarter.length === 1 && selectedQuarter[0]) {
        const q = selectedQuarter[0].trim().toUpperCase();
        if (q && q !== 'ALL' && q !== 'TODOS') return q;
      } else if (selectedQuarter.length > 1 && selectedQuarter.length < 4) {
        return selectedQuarter.map(q => q.trim().toUpperCase()).join(' - ');
      }
    } else if (typeof selectedQuarter === 'string' && selectedQuarter.trim()) {
      const clean = selectedQuarter.trim().toUpperCase().replace(/^DEL\s+/, '');
      if (clean && clean !== 'ALL' && clean !== 'TODOS') {
        return clean;
      }
    }
  }
  return 'Q3';
}

/**
 * 1. Exporta la MATRIZ DE EVALUACIÓN POR CONTRALOR a PDF
 */
export function exportContralorToPdf(
  contralorData: ContralorRowData[],
  showExactCurrency: boolean = false,
  fileName?: string,
  selectedQuarter?: string | string[],
  kpiGlobalOverride?: number
) {
  const qTag = resolveQuarterTag(selectedQuarter);
  const actualFileName = fileName || (showExactCurrency 
    ? `INFORME_DE_PARTIDAS_ABIERTAS_INTEREMPRESAS_${qTag}_CONTRALOR_PESOS.pdf` 
    : `INFORME_DE_PARTIDAS_ABIERTAS_INTEREMPRESAS_${qTag}_CONTRALOR_MILES.pdf`);

  // Orientación horizontal para visualización óptima en pantallas y proyectores ejecutivos
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const issueDateStr = new Date().toLocaleDateString('es-MX', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });

  const currencyBadge = showExactCurrency ? 'Cifras en Pesos Exactos (MXN)' : 'Cifras en Miles de Pesos (k MXN)';
  const formatAmt = (val: number) => {
    return showExactCurrency
      ? formatCurrencyMatrixExact(val)
      : formatCurrencyMatrix(val);
  };

  // Título del reporte institucional
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(...COLOR_PRIMARY);
  doc.text(`INFORME DE PARTIDAS ABIERTAS INTEREMPRESAS ${qTag}`, 14, 22);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(`Matriz de Evaluación por Contralor • Cifras ${currencyBadge} • Calificación KPI`, 14, 28);

  // Totales ejecutivos
  const totalPartidas = contralorData.reduce((acc, c) => acc + c.partidasTotal, 0);
  const totalImporte = contralorData.reduce((acc, c) => acc + c.importeTotal, 0);
  const totalSociedades = contralorData.reduce((acc, c) => acc + c.sociedadesCount, 0);

  // KPI Global consolidado ponderado por el número de sociedades (coincidente 1:1 con la pantalla y el reporte por sociedad)
  const weightedKpiSum = contralorData.reduce((acc, c) => acc + (c.kpiPromTotal * c.sociedadesCount), 0);
  const calculatedKpi = totalSociedades > 0
    ? Number((weightedKpiSum / totalSociedades).toFixed(1))
    : (contralorData.length > 0 ? Number((contralorData.reduce((acc, c) => acc + c.kpiPromTotal, 0) / contralorData.length).toFixed(1)) : 0);
  const kpiPromedioGlobal = kpiGlobalOverride !== undefined ? kpiGlobalOverride : calculatedKpi;

  // Cuadros resumen de KPIs
  const cardY = 32;
  const cardW = (pageWidth - 28 - 9) / 4;
  const cardH = 14;

  const cards = [
    { title: 'CONTRALORES', val: `${contralorData.length} evaluados` },
    { title: 'SOCIEDADES ASIGNADAS', val: `${totalSociedades} sociedades` },
    { title: 'TOTAL PARTIDAS', val: formatNumber(totalPartidas) },
    { title: 'KPI GLOBAL PROMEDIO', val: formatKpi(kpiPromedioGlobal) },
  ];

  cards.forEach((c, idx) => {
    const x = 14 + idx * (cardW + 3);
    const isKpiCard = c.title.includes('KPI');
    if (isKpiCard) {
      const kpiColors = getKpiPdfColors(kpiPromedioGlobal);
      doc.setFillColor(...kpiColors.fillColor);
      doc.roundedRect(x, cardY, cardW, cardH, 2, 2, 'F');
      doc.setDrawColor(...kpiColors.borderColor);
      doc.setLineWidth(0.35);
      doc.roundedRect(x, cardY, cardW, cardH, 2, 2, 'S');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.5);
      doc.setTextColor(...kpiColors.textColor);
      doc.text(c.title, x + cardW / 2, cardY + 4.5, { align: 'center' });

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(...kpiColors.textColor);
      doc.text(c.val, x + cardW / 2, cardY + 10.5, { align: 'center' });
    } else {
      doc.setFillColor(253, 242, 248); // pink-50
      doc.roundedRect(x, cardY, cardW, cardH, 2, 2, 'F');
      doc.setDrawColor(244, 114, 182); // pink-400
      doc.setLineWidth(0.2);
      doc.roundedRect(x, cardY, cardW, cardH, 2, 2, 'S');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.5);
      doc.setTextColor(138, 24, 91);
      doc.text(c.title, x + cardW / 2, cardY + 4.5, { align: 'center' });

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(30, 41, 59);
      doc.text(c.val, x + cardW / 2, cardY + 10.5, { align: 'center' });
    }
  });

  // Filas para la tabla (sin columna de Sociedades Asignadas)
  const tableRows = contralorData.map(row => [
    row.contralor,
    String(row.sociedadesCount),
    formatNumber(row.partidasTotal),
    formatAmt(row.importeTotal),
    formatKpi(row.kpiPromTotal)
  ]);

  // Fila de totales
  const totalRow = [
    'TOTAL CONSOLIDADO',
    String(totalSociedades),
    formatNumber(totalPartidas),
    formatAmt(totalImporte),
    formatKpi(kpiPromedioGlobal)
  ];

  autoTable(doc, {
    startY: 50,
    margin: { left: (pageWidth - 260) / 2, right: (pageWidth - 260) / 2 },
    head: [[
      'CONTRALOR RESPONSABLE',
      'N° SOCIEDADES',
      'NO. PARTIDAS',
      showExactCurrency ? 'IMPORTE TOTAL (PESOS MXN)' : 'IMPORTE TOTAL (MILES k)',
      'PROMEDIO KPI'
    ]],
    body: tableRows,
    foot: [totalRow],
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.5,
      cellPadding: 3,
      textColor: COLOR_SLATE_DARK,
      lineColor: [226, 232, 240],
      lineWidth: 0.15,
      halign: 'center',
      valign: 'middle'
    },
    headStyles: {
      fillColor: COLOR_PRIMARY,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8,
      halign: 'center',
      valign: 'middle'
    },
    footStyles: {
      fillColor: COLOR_PRIMARY,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
      halign: 'center',
      valign: 'middle'
    },
    columnStyles: {
      0: { cellWidth: 90, halign: 'center', fontStyle: 'bold' },
      1: { cellWidth: 35, halign: 'center', fontStyle: 'bold' },
      2: { cellWidth: 40, halign: 'center', fontStyle: 'bold' },
      3: { cellWidth: 55, halign: 'center', fontStyle: 'bold' },
      4: { cellWidth: 40, halign: 'center', fontStyle: 'bold' }
    },
    didParseCell: (data) => {
      // En el cuerpo se aplica el semáforo KPI oficial; en el total se mantiene el formato magenta institucional con texto blanco en negrita
      if (data.section === 'body' && data.column.index === 4) {
        const kpiVal = parseFloat(data.cell.raw as string);
        if (!isNaN(kpiVal)) {
          const kpiColors = getKpiPdfColors(kpiVal);
          data.cell.styles.fillColor = kpiColors.fillColor;
          data.cell.styles.textColor = kpiColors.textColor;
          data.cell.styles.fontStyle = 'bold';
        }
      }
      if (data.section === 'foot' && data.column.index === 4) {
        data.cell.styles.fillColor = COLOR_PRIMARY;
        data.cell.styles.textColor = [255, 255, 255];
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.halign = 'center';
      }
    }
  });

  addDocumentHeaderFooter(doc, `INFORME DE PARTIDAS ABIERTAS INTEREMPRESAS ${qTag}`, 'Informe Ejecutivo', issueDateStr);
  doc.save(actualFileName);
}

/**
 * 2. Exporta el reporte de PARTIDAS ABIERTAS POR SOCIEDAD a PDF
 */
export function exportSociedadesToPdf(
  pivotData: PivotRowData[],
  bitacoraMap?: Record<string, BitacoraMapEntry>,
  fileName?: string,
  showExactCurrency: boolean = false,
  selectedQuarter?: string | string[],
  kpiGlobalOverride?: number
) {
  const qTag = resolveQuarterTag(selectedQuarter);
  const actualFileName = fileName || (showExactCurrency
    ? `INFORME_DE_PARTIDAS_ABIERTAS_INTEREMPRESAS_${qTag}_SOCIEDAD_PESOS.pdf`
    : `INFORME_DE_PARTIDAS_ABIERTAS_INTEREMPRESAS_${qTag}_SOCIEDAD_MILES.pdf`);

  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const issueDateStr = new Date().toLocaleDateString('es-MX', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });

  const currencyBadge = showExactCurrency ? 'en Pesos Exactos (MXN)' : 'en Miles de Pesos (k MXN)';
  const formatAmt = (val: number) => {
    return showExactCurrency
      ? formatCurrencyMatrixExact(val)
      : formatCurrencyMatrix(val);
  };

  // Título del reporte institucional
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.setTextColor(...COLOR_PRIMARY);
  doc.text(`INFORME DE PARTIDAS ABIERTAS INTEREMPRESAS ${qTag}`, 14, 22);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(71, 85, 105);
  doc.text(`Partidas Abiertas por Sociedad • Cifras ${currencyBadge} • Calificación KPI`, 14, 28);

  // Totales
  const totalPartidas = pivotData.reduce((acc, p) => acc + p.partidasTotal, 0);
  const totalAcreedor = pivotData.reduce((acc, p) => acc + p.importeAcreedor, 0);
  const totalDeudor = pivotData.reduce((acc, p) => acc + p.importeDeudor, 0);
  const calculatedKpi = pivotData.length > 0
    ? Number((pivotData.reduce((acc, p) => acc + p.kpiPromTotal, 0) / pivotData.length).toFixed(1))
    : 0;
  const kpiPromedio = kpiGlobalOverride !== undefined ? kpiGlobalOverride : calculatedKpi;

  // Cuadros resumen
  const cardY = 32;
  const cardW = (pageWidth - 28 - 9) / 4;
  const cardH = 14;

  const cards = [
    { title: 'SOCIEDADES AUDITADAS', val: `${pivotData.length} registradas` },
    { title: 'TOTAL PARTIDAS ABIERTAS', val: formatNumber(totalPartidas) },
    { title: 'SALDO ACREEDOR TOTAL', val: formatAmt(totalAcreedor) },
    { title: 'KPI GLOBAL PROMEDIO', val: formatKpi(kpiPromedio) },
  ];

  cards.forEach((c, idx) => {
    const x = 14 + idx * (cardW + 3);
    const isKpiCard = c.title.includes('KPI');
    if (isKpiCard) {
      const kpiColors = getKpiPdfColors(kpiPromedio);
      doc.setFillColor(...kpiColors.fillColor);
      doc.roundedRect(x, cardY, cardW, cardH, 2, 2, 'F');
      doc.setDrawColor(...kpiColors.borderColor);
      doc.setLineWidth(0.35);
      doc.roundedRect(x, cardY, cardW, cardH, 2, 2, 'S');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.5);
      doc.setTextColor(...kpiColors.textColor);
      doc.text(c.title, x + cardW / 2, cardY + 4.5, { align: 'center' });

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(...kpiColors.textColor);
      doc.text(c.val, x + cardW / 2, cardY + 10.5, { align: 'center' });
    } else {
      doc.setFillColor(253, 242, 248);
      doc.roundedRect(x, cardY, cardW, cardH, 2, 2, 'F');
      doc.setDrawColor(244, 114, 182);
      doc.setLineWidth(0.2);
      doc.roundedRect(x, cardY, cardW, cardH, 2, 2, 'S');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.5);
      doc.setTextColor(138, 24, 91);
      doc.text(c.title, x + cardW / 2, cardY + 4.5, { align: 'center' });

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(30, 41, 59);
      doc.text(c.val, x + cardW / 2, cardY + 10.5, { align: 'center' });
    }
  });

  const tableRows = pivotData.map(p => [
    p.sociedad,
    p.contralor,
    formatNumber(p.partidasAcreedor),
    formatAmt(p.importeAcreedor),
    formatNumber(p.partidasDeudor),
    formatAmt(p.importeDeudor),
    formatNumber(p.partidasTotal),
    formatKpi(p.kpiPromTotal)
  ]);

  const totalRow = [
    'TOTAL CONSOLIDADO',
    `${pivotData.length} Sociedades`,
    formatNumber(pivotData.reduce((a, b) => a + b.partidasAcreedor, 0)),
    formatAmt(totalAcreedor),
    formatNumber(pivotData.reduce((a, b) => a + b.partidasDeudor, 0)),
    formatAmt(totalDeudor),
    formatNumber(totalPartidas),
    formatKpi(kpiPromedio)
  ];

  autoTable(doc, {
    startY: 50,
    margin: { left: (pageWidth - 278) / 2, right: (pageWidth - 278) / 2 },
    head: [[
      'SOCIEDAD',
      'CONTRALOR',
      'P. ACREEDOR',
      showExactCurrency ? 'IMP. ACREEDOR (MXN)' : 'IMP. ACREEDOR (k)',
      'P. DEUDOR',
      showExactCurrency ? 'IMP. DEUDOR (MXN)' : 'IMP. DEUDOR (k)',
      'TOTAL PART.',
      'PROMEDIO KPI'
    ]],
    body: tableRows,
    foot: [totalRow],
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 7.2,
      cellPadding: 2,
      textColor: COLOR_SLATE_DARK,
      lineColor: [226, 232, 240],
      lineWidth: 0.15,
      halign: 'center',
      valign: 'middle'
    },
    headStyles: {
      fillColor: COLOR_PRIMARY,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 7.2,
      halign: 'center',
      valign: 'middle'
    },
    footStyles: {
      fillColor: COLOR_PRIMARY,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 7.5,
      halign: 'center',
      valign: 'middle'
    },
    columnStyles: {
      0: { cellWidth: 86, halign: 'left', fontStyle: 'bold' },
      1: { cellWidth: 42, halign: 'center' },
      2: { cellWidth: 20, halign: 'center' },
      3: { cellWidth: 34, halign: 'center' },
      4: { cellWidth: 20, halign: 'center' },
      5: { cellWidth: 34, halign: 'center' },
      6: { cellWidth: 21, halign: 'center', fontStyle: 'bold' },
      7: { cellWidth: 21, halign: 'center', fontStyle: 'bold' }
    },
    didParseCell: (data) => {
      if (data.section === 'head' && data.column.index === 0) {
        data.cell.styles.halign = 'center';
      }
      if (data.section === 'foot' && data.column.index === 0) {
        data.cell.styles.halign = 'center';
      }
      // Alineación a la izquierda y ajuste para asegurar que el nombre de la Sociedad quede completo en una sola línea
      if (data.section === 'body' && data.column.index === 0) {
        data.cell.styles.halign = 'left';
        const text = String(data.cell.raw || '');
        doc.setFont('helvetica', 'bold');
        let fs = 7.2;
        doc.setFontSize(fs);
        while (doc.getTextWidth(text) > 82 && fs > 5.5) {
          fs -= 0.2;
          doc.setFontSize(fs);
        }
        data.cell.styles.fontSize = fs;
      }
      // En el cuerpo se aplica el semáforo KPI oficial; en el total se mantiene el formato magenta institucional con texto blanco en negrita
      if (data.section === 'body' && data.column.index === 7) {
        const kpiVal = parseFloat(data.cell.raw as string);
        if (!isNaN(kpiVal)) {
          const kpiColors = getKpiPdfColors(kpiVal);
          data.cell.styles.fillColor = kpiColors.fillColor;
          data.cell.styles.textColor = kpiColors.textColor;
          data.cell.styles.fontStyle = 'bold';
        }
      }
      if (data.section === 'foot' && data.column.index === 7) {
        data.cell.styles.fillColor = COLOR_PRIMARY;
        data.cell.styles.textColor = [255, 255, 255];
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.halign = 'center';
      }
    }
  });

  addDocumentHeaderFooter(doc, `INFORME DE PARTIDAS ABIERTAS INTEREMPRESAS ${qTag}`, 'Informe Detallado', issueDateStr);
  doc.save(actualFileName);
}

/**
 * 3. Exporta el reporte CONSOLIDADO DE DIRECCIÓN con AMBAS MATRICES en un solo PDF ejecutivo
 */
export function exportCombinedExecutivePdf(
  contralorData: ContralorRowData[],
  pivotData: PivotRowData[],
  bitacoraMap?: Record<string, BitacoraMapEntry>,
  fileName?: string,
  showExactCurrency: boolean = false,
  selectedQuarter?: string | string[]
) {
  const qTag = resolveQuarterTag(selectedQuarter);
  const actualFileName = fileName || (showExactCurrency
    ? `INFORME_DE_PARTIDAS_ABIERTAS_INTEREMPRESAS_${qTag}_EJECUTIVO_PESOS.pdf`
    : `INFORME_DE_PARTIDAS_ABIERTAS_INTEREMPRESAS_${qTag}_EJECUTIVO_MILES.pdf`);

  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const issueDateStr = new Date().toLocaleDateString('es-MX', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });

  const currencyBadge = showExactCurrency ? 'Cifras en Pesos Exactos (MXN)' : 'Cifras en Miles de Pesos (k MXN)';
  const formatAmt = (val: number) => {
    return showExactCurrency
      ? formatCurrencyMatrixExact(val)
      : formatCurrencyMatrix(val);
  };
  const formatAmtTable = (val: number) => {
    return showExactCurrency
      ? formatCurrencyMatrixExact(val)
      : formatCurrencyMatrix(val);
  };

  // Totales globales
  const totalPartidas = pivotData.reduce((acc, p) => acc + p.partidasTotal, 0);
  const totalImporte = contralorData.reduce((acc, c) => acc + c.importeTotal, 0);
  
  // KPI Global promedio consolidado por sociedad (coincidente 1:1 con la pantalla y ambos tableros)
  const kpiGlobal = pivotData.length > 0 
    ? Number((pivotData.reduce((acc, p) => acc + p.kpiPromTotal, 0) / pivotData.length).toFixed(1))
    : (contralorData.length > 0 ? Number((contralorData.reduce((acc, c) => acc + c.kpiPromTotal, 0) / contralorData.length).toFixed(1)) : 0);

  // Portada / Cabecera Ejecutiva para Dirección General
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(...COLOR_PRIMARY);
  doc.text(`INFORME EJECUTIVO: PARTIDAS ABIERTAS INTEREMPRESAS ${qTag}`, 14, 22);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`Presentación para Dirección General • Contraloría Corporativa El Puerto de Liverpool • ${currencyBadge}`, 14, 28);

  // Tarjetas ejecutivas superiores
  const cardY = 32;
  const cardW = (pageWidth - 28 - 12) / 5;
  const cardH = 14;

  const cards = [
    { title: 'CONTRALORES', val: `${contralorData.length} evaluados` },
    { title: 'SOCIEDADES', val: `${pivotData.length} sociedades` },
    { title: 'TOTAL PARTIDAS', val: formatNumber(totalPartidas) },
    { title: 'SALDO NETO (ML)', val: formatAmt(totalImporte) },
    { title: 'KPI GLOBAL PROMEDIO', val: formatKpi(kpiGlobal) },
  ];

  cards.forEach((c, idx) => {
    const x = 14 + idx * (cardW + 3);
    const isKpiCard = c.title.includes('KPI');
    if (isKpiCard) {
      const kpiColors = getKpiPdfColors(kpiGlobal);
      doc.setFillColor(...kpiColors.fillColor);
      doc.roundedRect(x, cardY, cardW, cardH, 2, 2, 'F');
      doc.setDrawColor(...kpiColors.borderColor);
      doc.setLineWidth(0.35);
      doc.roundedRect(x, cardY, cardW, cardH, 2, 2, 'S');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.5);
      doc.setTextColor(...kpiColors.textColor);
      doc.text(c.title, x + cardW / 2, cardY + 4.5, { align: 'center' });

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10.5);
      doc.setTextColor(...kpiColors.textColor);
      doc.text(c.val, x + cardW / 2, cardY + 10.5, { align: 'center' });
    } else {
      doc.setFillColor(253, 242, 248);
      doc.roundedRect(x, cardY, cardW, cardH, 2, 2, 'F');
      doc.setDrawColor(244, 114, 182);
      doc.setLineWidth(0.2);
      doc.roundedRect(x, cardY, cardW, cardH, 2, 2, 'S');

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.5);
      doc.setTextColor(138, 24, 91);
      doc.text(c.title, x + cardW / 2, cardY + 4.5, { align: 'center' });

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(30, 41, 59);
      doc.text(c.val, x + cardW / 2, cardY + 10.5, { align: 'center' });
    }
  });

  // Título de Sección 1
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.setTextColor(...COLOR_PRIMARY);
  doc.text(`1. INFORME DE PARTIDAS ABIERTAS INTEREMPRESAS ${qTag} (POR CONTRALOR)`, 14, 52);

  // Tabla Sección 1: Contralor (sin columna de Sociedades Asignadas)
  const contralorRows = contralorData.map(c => [
    c.contralor,
    String(c.sociedadesCount),
    formatNumber(c.partidasTotal),
    formatAmt(c.importeTotal),
    formatKpi(c.kpiPromTotal)
  ]);

  const totalContralorRow = [
    'TOTAL CONSOLIDADO',
    String(pivotData.length),
    formatNumber(totalPartidas),
    formatAmt(totalImporte),
    formatKpi(kpiGlobal)
  ];

  autoTable(doc, {
    startY: 55,
    margin: { left: (pageWidth - 260) / 2, right: (pageWidth - 260) / 2 },
    head: [[
      'CONTRALOR RESPONSABLE',
      'N° SOCIEDADES',
      'NO. PARTIDAS',
      showExactCurrency ? 'IMPORTE TOTAL (PESOS MXN)' : 'IMPORTE TOTAL (MILES k)',
      'PROMEDIO KPI'
    ]],
    body: contralorRows,
    foot: [totalContralorRow],
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.5,
      cellPadding: 2.8,
      textColor: COLOR_SLATE_DARK,
      lineColor: [226, 232, 240],
      lineWidth: 0.15,
      halign: 'center',
      valign: 'middle'
    },
    headStyles: {
      fillColor: COLOR_PRIMARY,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8,
      halign: 'center',
      valign: 'middle'
    },
    footStyles: {
      fillColor: COLOR_PRIMARY,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
      halign: 'center',
      valign: 'middle'
    },
    columnStyles: {
      0: { cellWidth: 90, halign: 'center', fontStyle: 'bold' },
      1: { cellWidth: 35, halign: 'center', fontStyle: 'bold' },
      2: { cellWidth: 40, halign: 'center', fontStyle: 'bold' },
      3: { cellWidth: 55, halign: 'center', fontStyle: 'bold' },
      4: { cellWidth: 40, halign: 'center', fontStyle: 'bold' }
    },
    didParseCell: (data) => {
      // En el cuerpo se aplica el semáforo KPI oficial; en el total se mantiene el formato magenta institucional con texto blanco en negrita
      if (data.section === 'body' && data.column.index === 4) {
        const kpiVal = parseFloat(data.cell.raw as string);
        if (!isNaN(kpiVal)) {
          const kpiColors = getKpiPdfColors(kpiVal);
          data.cell.styles.fillColor = kpiColors.fillColor;
          data.cell.styles.textColor = kpiColors.textColor;
          data.cell.styles.fontStyle = 'bold';
        }
      }
      if (data.section === 'foot' && data.column.index === 4) {
        data.cell.styles.fillColor = COLOR_PRIMARY;
        data.cell.styles.textColor = [255, 255, 255];
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.halign = 'center';
      }
    }
  });

  // Sección 2: Nueva página para PARTIDAS ABIERTAS POR SOCIEDAD
  doc.addPage();

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(...COLOR_PRIMARY);
  doc.text(`2. INFORME DE PARTIDAS ABIERTAS INTEREMPRESAS ${qTag} (POR SOCIEDAD)`, 14, 22);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text(`Integración completa con desglose de Acreedor, Deudor (${currencyBadge}) y Calificación KPI`, 14, 27);

  const sociedadesRows = pivotData.map(p => [
    p.sociedad,
    p.contralor,
    formatNumber(p.partidasAcreedor),
    formatAmtTable(p.importeAcreedor),
    formatNumber(p.partidasDeudor),
    formatAmtTable(p.importeDeudor),
    formatNumber(p.partidasTotal),
    formatKpi(p.kpiPromTotal)
  ]);

  const totalSociedadesRow = [
    'TOTAL CONSOLIDADO',
    `${pivotData.length} Sociedades`,
    formatNumber(pivotData.reduce((a, b) => a + b.partidasAcreedor, 0)),
    formatAmtTable(pivotData.reduce((a, b) => a + b.importeAcreedor, 0)),
    formatNumber(pivotData.reduce((a, b) => a + b.partidasDeudor, 0)),
    formatAmtTable(pivotData.reduce((a, b) => a + b.importeDeudor, 0)),
    formatNumber(totalPartidas),
    formatKpi(kpiGlobal)
  ];

  autoTable(doc, {
    startY: 32,
    margin: { left: (pageWidth - 278) / 2, right: (pageWidth - 278) / 2 },
    head: [[
      'SOCIEDAD',
      'CONTRALOR',
      'P. ACREEDOR',
      showExactCurrency ? 'IMP. ACREEDOR (MXN)' : 'IMP. ACREEDOR (k)',
      'P. DEUDOR',
      showExactCurrency ? 'IMP. DEUDOR (MXN)' : 'IMP. DEUDOR (k)',
      'TOTAL PART.',
      'PROMEDIO KPI'
    ]],
    body: sociedadesRows,
    foot: [totalSociedadesRow],
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 7.2,
      cellPadding: 2,
      textColor: COLOR_SLATE_DARK,
      lineColor: [226, 232, 240],
      lineWidth: 0.15,
      halign: 'center',
      valign: 'middle'
    },
    headStyles: {
      fillColor: COLOR_PRIMARY,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 7.2,
      halign: 'center',
      valign: 'middle'
    },
    footStyles: {
      fillColor: COLOR_PRIMARY,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 7.5,
      halign: 'center',
      valign: 'middle'
    },
    columnStyles: {
      0: { cellWidth: 86, halign: 'left', fontStyle: 'bold' },
      1: { cellWidth: 42, halign: 'center' },
      2: { cellWidth: 20, halign: 'center' },
      3: { cellWidth: 34, halign: 'center' },
      4: { cellWidth: 20, halign: 'center' },
      5: { cellWidth: 34, halign: 'center' },
      6: { cellWidth: 21, halign: 'center', fontStyle: 'bold' },
      7: { cellWidth: 21, halign: 'center', fontStyle: 'bold' }
    },
    didParseCell: (data) => {
      if (data.section === 'head' && data.column.index === 0) {
        data.cell.styles.halign = 'center';
      }
      if (data.section === 'foot' && data.column.index === 0) {
        data.cell.styles.halign = 'center';
      }
      // Alineación a la izquierda y ajuste para asegurar que el nombre de la Sociedad quede completo en una sola línea
      if (data.section === 'body' && data.column.index === 0) {
        data.cell.styles.halign = 'left';
        const text = String(data.cell.raw || '');
        doc.setFont('helvetica', 'bold');
        let fs = 7.2;
        doc.setFontSize(fs);
        while (doc.getTextWidth(text) > 82 && fs > 5.5) {
          fs -= 0.2;
          doc.setFontSize(fs);
        }
        data.cell.styles.fontSize = fs;
      }
      // En el cuerpo se aplica el semáforo KPI oficial; en el total se mantiene el formato magenta institucional con texto blanco en negrita
      if (data.section === 'body' && data.column.index === 7) {
        const kpiVal = parseFloat(data.cell.raw as string);
        if (!isNaN(kpiVal)) {
          const kpiColors = getKpiPdfColors(kpiVal);
          data.cell.styles.fillColor = kpiColors.fillColor;
          data.cell.styles.textColor = kpiColors.textColor;
          data.cell.styles.fontStyle = 'bold';
        }
      }
      if (data.section === 'foot' && data.column.index === 7) {
        data.cell.styles.fillColor = COLOR_PRIMARY;
        data.cell.styles.textColor = [255, 255, 255];
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.halign = 'center';
      }
    }
  });

  // Sección 3: Metodología y Criterios Oficiales de Evaluación
  doc.addPage();
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.setTextColor(...COLOR_PRIMARY);
  doc.text('3. METODOLOGÍA OFICIAL DE EVALUACIÓN DE KPI (7 COMBINACIONES)', 14, 22);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(71, 85, 105);
  doc.text('Reglas y ponderaciones aplicadas de acuerdo a los tramos de antigüedad de partidas abiertas presentes en cada sociedad', 14, 27);

  const criteriosData = [
    ['COMBINACIÓN 1', 'Presenta las 3 antigüedades (0-30d, 31-60d y >60d)', '40% × 3.5 = 1.40  |  40% × 3.0 = 1.20  |  20% × 2.0 = 0.40', '3.00'],
    ['COMBINACIÓN 2', 'Presenta 0-30 días y 31-60 días', '60% × 3.5 = 2.10  |  40% × 3.0 = 1.20', '3.30'],
    ['COMBINACIÓN 3', 'Presenta 0-30 días y mayor a 60 días (ej. Soc. 901)', '70% × 3.5 = 2.50  |  30% × 2.0 = 0.60', '3.10'],
    ['COMBINACIÓN 4', 'Solo 0-30 días presente', '100% × 3.5 = 3.50', '3.50'],
    ['COMBINACIÓN 5', 'Solo 31-60 días presente', '100% × 3.0 = 3.00', '3.00'],
    ['COMBINACIÓN 6', 'Solo mayor a 60 días presente (o base 3Q Soc. 775)', '100% × 2.0 = 2.00', '2.00'],
    ['COMBINACIÓN 7', 'Presenta 31-60 días y mayor a 60 días', '60% × 3.0 = 1.80  |  40% × 2.0 = 0.80', '2.60'],
  ];

  autoTable(doc, {
    startY: 32,
    head: [[
      'REGLA / COMBINACIÓN',
      'CONDICIÓN DE ANTIGÜEDAD',
      'FÓRMULA Y PONDERACIÓN',
      'CALIFICACIÓN FINAL'
    ]],
    body: criteriosData,
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8,
      cellPadding: 3,
      textColor: COLOR_SLATE_DARK,
      lineColor: [226, 232, 240],
      lineWidth: 0.15
    },
    headStyles: {
      fillColor: COLOR_PRIMARY,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8,
      halign: 'center'
    },
    columnStyles: {
      0: { cellWidth: 40, fontStyle: 'bold', textColor: COLOR_PRIMARY },
      1: { cellWidth: 80, fontStyle: 'bold' },
      2: { cellWidth: 'auto', fontStyle: 'normal' },
      3: { cellWidth: 32, halign: 'center', fontStyle: 'bold', fillColor: [254, 249, 195], textColor: [133, 77, 14] }
    }
  });

  addDocumentHeaderFooter(doc, `INFORME DE PARTIDAS ABIERTAS INTEREMPRESAS ${qTag}`, 'Dirección General', issueDateStr);
  doc.save(actualFileName);
}
