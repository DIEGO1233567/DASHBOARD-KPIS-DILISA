import { jsPDF } from 'jspdf';
import { PROVEEDORES_KPIS_DATA, PROVEEDORES_TOTAL_PROMEDIO, ProveedorKpiRow } from '../data/proveedoresData';
import { getKpiSemaforo } from './kpiFormatters';

export interface ExportProveedoresPdfOptions {
  rows?: ProveedorKpiRow[];
  totalPromedio?: typeof PROVEEDORES_TOTAL_PROMEDIO;
  kpiGlobal?: number;
  contralor?: string;
  area?: string;
  periodo?: string;
  filename?: string;
}

/**
 * Generador PDF 100% vectorial nativo para:
 * Desglose de KPIs por Criterio de Evaluación y Sociedad (KPI Proveedores)
 */
export function exportProveedoresPdf(options: ExportProveedoresPdfOptions = {}): void {
  const {
    rows = PROVEEDORES_KPIS_DATA,
    totalPromedio = PROVEEDORES_TOTAL_PROMEDIO,
    kpiGlobal = 2.6,
    contralor = 'EUNICE SAN ROMAN',
    area = 'CUENTAS POR PAGAR',
    periodo = 'Acumulado 2024 (1Q, 2Q, 3Q)',
    filename = 'Liverpool_KPI_Proveedores_Desglose_Criterio_Sociedad',
  } = options;

  // A4 Landscape: 297mm x 210mm
  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageWidth = 297;
  const pageHeight = 210;
  const marginX = 14;
  const contentWidth = pageWidth - marginX * 2; // 269mm

  // 1. Encabezado Corporativo Liverpool
  pdf.setFillColor(138, 24, 91); // #8A185B
  pdf.rect(0, 0, pageWidth, 23, 'F');

  pdf.setFillColor(232, 108, 29); // #E86C1D
  pdf.rect(0, 23, pageWidth, 1.5, 'F');

  // Textos del encabezado
  pdf.setTextColor(255, 255, 255);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(13);
  pdf.text('EL PUERTO DE LIVERPOOL', pageWidth / 2, 6.8, { align: 'center' });

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(7.5);
  pdf.setTextColor(254, 215, 226);
  pdf.text('DIRECCIÓN DE CONTROL INTERNO Y AUDITORÍA • CONTRALORÍA GENERAL', pageWidth / 2, 11.5, { align: 'center' });

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(10);
  pdf.setTextColor(255, 255, 255);
  pdf.text(
    'KPI PROVEEDORES — DESGLOSE DE KPIS POR CRITERIO DE EVALUACIÓN Y SOCIEDAD',
    pageWidth / 2,
    18,
    { align: 'center' }
  );

  // Metadata izquierda
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(6.5);
  pdf.setTextColor(254, 215, 226);
  pdf.text('PERIODO EVALUADO:', marginX, 8);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8);
  pdf.setTextColor(255, 255, 255);
  pdf.text(periodo, marginX, 14);

  // Metadata derecha
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(6.5);
  pdf.setTextColor(254, 215, 226);
  pdf.text('CONTRALOR RESPONSABLE:', pageWidth - marginX, 8, { align: 'right' });
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.5);
  pdf.setTextColor(254, 240, 138); // Amarillo/oro
  pdf.text(`${contralor} • ${area}`, pageWidth - marginX, 14, { align: 'right' });

  const fechaEmision = new Date().toLocaleDateString('es-MX', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(6.5);
  pdf.setTextColor(241, 245, 249);
  pdf.text(`Emitido: ${fechaEmision}`, pageWidth - marginX, 20, { align: 'right' });

  // 2. Ficha Técnica Superior
  const fichaY = 27.5;
  const fichaH = 13.5;
  pdf.setFillColor(253, 242, 247);
  pdf.setDrawColor(244, 199, 222);
  pdf.roundedRect(marginX, fichaY, contentWidth, fichaH, 2, 2, 'FD');

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7.5);
  pdf.setTextColor(100, 116, 139);
  pdf.text('ÁREA:', marginX + 4, fichaY + 5.5);
  pdf.setTextColor(150, 0, 77);
  pdf.text(area, marginX + 16, fichaY + 5.5);

  pdf.setTextColor(100, 116, 139);
  pdf.text('CONTRALOR:', marginX + 70, fichaY + 5.5);
  pdf.setTextColor(15, 23, 42);
  pdf.text(contralor, marginX + 92, fichaY + 5.5);

  pdf.setTextColor(100, 116, 139);
  pdf.text('KPI GLOBAL:', marginX + 160, fichaY + 5.5);
  pdf.setTextColor(19, 115, 51);
  pdf.text(`${kpiGlobal.toFixed(1)} • EN SEGUIMIENTO (META: 3.0)`, marginX + 182, fichaY + 5.5);

  pdf.setTextColor(100, 116, 139);
  pdf.text('DESCRIPCIÓN:', marginX + 4, fichaY + 10.5);
  pdf.setTextColor(51, 65, 85);
  pdf.text(
    `Matriz de Evaluación de Proveedores   •   ${rows.length} Indicadores Evaluados   •   Sociedades: Liverpool y Suburbia`,
    marginX + 28,
    fichaY + 10.5
  );

  // 3. Título de la Sección
  const titleY = 45;
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9.5);
  pdf.setTextColor(138, 24, 91);
  pdf.text('DESGLOSE DE KPIS POR CRITERIO DE EVALUACIÓN Y SOCIEDAD', marginX, titleY);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8);
  pdf.setTextColor(100, 116, 139);
  pdf.text(`•  ${rows.length} indicadores evaluados  •  Liverpool y Suburbia`, marginX + 115, titleY);

  // 4. Configuración de Columnas (Total 269mm)
  // Num: 12mm
  // KPI: 50mm
  // Criterio: 47mm
  // LIVERPOOL: 48mm (1Q: 16mm, 2Q: 16mm, 3Q: 16mm)
  // SUBURBIA: 48mm (1Q: 16mm, 2Q: 16mm, 3Q: 16mm)
  // KPI Promedio: 64mm (1Q: 21mm, 2Q: 21mm, 3Q: 22mm)
  // Suma: 12 + 50 + 47 + 48 + 48 + 64 = 269mm
  const col = {
    numCenter: marginX + 6,
    kpiLeft: marginX + 15,
    criterioLeft: marginX + 64,

    liv1QCenter: marginX + 109 + 8, // 117
    liv2QCenter: marginX + 109 + 16 + 8, // 133
    liv3QCenter: marginX + 109 + 32 + 8, // 149

    sub1QCenter: marginX + 157 + 8, // 165
    sub2QCenter: marginX + 157 + 16 + 8, // 181
    sub3QCenter: marginX + 157 + 32 + 8, // 197

    prom1QCenter: marginX + 205 + 10.5, // 215.5
    prom2QCenter: marginX + 205 + 21 + 10.5, // 236.5
    prom3QCenter: marginX + 205 + 42 + 11, // 258
  };

  const tableStartY = 48.5;
  const headerL1Height = 6.5;
  const headerL2Height = 6.5;
  const totalHeaderH = headerL1Height + headerL2Height;

  // Fondo Header L1
  pdf.setFillColor(138, 24, 91);
  pdf.rect(marginX, tableStartY, contentWidth, headerL1Height, 'F');

  // Fondo Header L2
  pdf.setFillColor(125, 26, 86);
  pdf.rect(marginX, tableStartY + headerL1Height, contentWidth, headerL2Height, 'F');

  // Línea acento naranja bajo los encabezados
  pdf.setFillColor(232, 108, 29);
  pdf.rect(marginX, tableStartY + totalHeaderH, contentWidth, 0.8, 'F');

  // Textos Nivel 1
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7.5);
  pdf.setTextColor(255, 255, 255);

  // Num (centrado verticalmente)
  pdf.text('Num', col.numCenter, tableStartY + 8, { align: 'center' });
  // KPI
  pdf.text('KPI', col.kpiLeft, tableStartY + 8);
  // Criterio Evaluación
  pdf.text('Criterio Evaluación', col.criterioLeft, tableStartY + 8);

  // Grupos Nivel 1
  pdf.text('LIVERPOOL', marginX + 109 + 24, tableStartY + 4.5, { align: 'center' });
  pdf.text('SUBURBIA', marginX + 157 + 24, tableStartY + 4.5, { align: 'center' });
  pdf.text('KPI Promedio', marginX + 205 + 32, tableStartY + 4.5, { align: 'center' });

  // Textos Nivel 2 (1Q, 2Q, 3Q)
  pdf.setFontSize(7);
  pdf.setTextColor(254, 215, 226);
  const l2TextY = tableStartY + headerL1Height + 4.6;

  pdf.text('1Q', col.liv1QCenter, l2TextY, { align: 'center' });
  pdf.text('2Q', col.liv2QCenter, l2TextY, { align: 'center' });
  pdf.text('3Q', col.liv3QCenter, l2TextY, { align: 'center' });

  pdf.text('1Q', col.sub1QCenter, l2TextY, { align: 'center' });
  pdf.text('2Q', col.sub2QCenter, l2TextY, { align: 'center' });
  pdf.text('3Q', col.sub3QCenter, l2TextY, { align: 'center' });

  pdf.text('1Q', col.prom1QCenter, l2TextY, { align: 'center' });
  pdf.text('2Q', col.prom2QCenter, l2TextY, { align: 'center' });
  pdf.text('3Q', col.prom3QCenter, l2TextY, { align: 'center' });

  // Helper para dibujar semáforo
  const drawScoreBadge = (score: number | null | undefined, centerX: number, centerY: number, width = 12) => {
    if (score === null || score === undefined || isNaN(score)) {
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(7.5);
      pdf.setTextColor(148, 163, 184);
      pdf.text('-', centerX, centerY + 1.5, { align: 'center' });
      return;
    }

    const semaforo = getKpiSemaforo(score);
    const badgeW = width;
    const badgeH = 5.2;
    const badgeX = centerX - badgeW / 2;
    const badgeY = centerY - badgeH / 2;

    if (semaforo.tier === 'green') {
      pdf.setFillColor(234, 247, 237);
      pdf.setDrawColor(167, 243, 208);
    } else if (semaforo.tier === 'amber') {
      pdf.setFillColor(254, 249, 231);
      pdf.setDrawColor(253, 230, 138);
    } else {
      pdf.setFillColor(253, 242, 244);
      pdf.setDrawColor(254, 205, 211);
    }

    pdf.roundedRect(badgeX, badgeY, badgeW, badgeH, 1.2, 1.2, 'FD');

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.5);
    if (semaforo.tier === 'green') {
      pdf.setTextColor(19, 115, 51);
    } else if (semaforo.tier === 'amber') {
      pdf.setTextColor(180, 83, 9);
    } else {
      pdf.setTextColor(192, 0, 0);
    }
    pdf.text(semaforo.formatted, centerX, centerY + 1.8, { align: 'center' });
  };

  // 5. Renglones de Datos
  let currentY = tableStartY + totalHeaderH + 0.8;
  const rowH = 9.8;

  rows.forEach((row, idx) => {
    if (idx % 2 === 1) {
      pdf.setFillColor(254, 248, 251);
      pdf.rect(marginX, currentY, contentWidth, rowH, 'F');
    } else {
      pdf.setFillColor(255, 255, 255);
      pdf.rect(marginX, currentY, contentWidth, rowH, 'F');
    }

    pdf.setDrawColor(241, 224, 232);
    pdf.setLineWidth(0.2);
    pdf.line(marginX, currentY + rowH, marginX + contentWidth, currentY + rowH);

    const centerY = currentY + rowH / 2;
    const textY = currentY + 6.3;

    // Num
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8);
    pdf.setTextColor(15, 23, 42);
    pdf.text(String(row.num), col.numCenter, textY, { align: 'center' });

    // KPI
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.5);
    pdf.setTextColor(15, 23, 42);
    const kpiFit = pdf.splitTextToSize(row.kpi, 48)[0] || row.kpi;
    pdf.text(kpiFit, col.kpiLeft, textY);

    // Criterio
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.5);
    pdf.setTextColor(71, 85, 105);
    const critFit = pdf.splitTextToSize(row.criterioEvaluacion, 45)[0] || row.criterioEvaluacion;
    pdf.text(critFit, col.criterioLeft, textY);

    // Liverpool
    drawScoreBadge(row.liverpool1Q, col.liv1QCenter, centerY);
    drawScoreBadge(row.liverpool2Q, col.liv2QCenter, centerY);
    drawScoreBadge(row.liverpool3Q, col.liv3QCenter, centerY);

    // Suburbia
    drawScoreBadge(row.suburbia1Q, col.sub1QCenter, centerY);
    drawScoreBadge(row.suburbia2Q, col.sub2QCenter, centerY);
    drawScoreBadge(row.suburbia3Q, col.sub3QCenter, centerY);

    // KPI Promedio
    drawScoreBadge(row.kpiPromedio1Q, col.prom1QCenter, centerY, 14);
    drawScoreBadge(row.kpiPromedio2Q, col.prom2QCenter, centerY, 14);
    drawScoreBadge(row.kpiPromedio3Q, col.prom3QCenter, centerY, 14);

    currentY += rowH;
  });

  // 6. Renglón de Totales / Promedio (según formato oficial de la imagen: fondo guinda #8A185B y números blancos en negrita)
  const totH = 11;
  pdf.setFillColor(138, 24, 91); // #8A185B
  pdf.rect(marginX, currentY, contentWidth, totH, 'F');
  pdf.setFillColor(232, 108, 29); // #E86C1D
  pdf.rect(marginX, currentY, contentWidth, 0.8, 'F');

  const totTextY = currentY + 7.2;

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.5);
  pdf.setTextColor(255, 255, 255);
  pdf.text('PROMEDIO GENERAL', col.kpiLeft, totTextY);

  const drawScoreWhite = (score: number, centerX: number) => {
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8.5);
    pdf.setTextColor(255, 255, 255);
    pdf.text(score.toFixed(1), centerX, totTextY, { align: 'center' });
  };

  // Liverpool promedio
  drawScoreWhite(totalPromedio.liverpool1Q, col.liv1QCenter);
  drawScoreWhite(totalPromedio.liverpool2Q, col.liv2QCenter);
  drawScoreWhite(totalPromedio.liverpool3Q, col.liv3QCenter);

  // Suburbia promedio
  drawScoreWhite(totalPromedio.suburbia1Q, col.sub1QCenter);
  drawScoreWhite(totalPromedio.suburbia2Q, col.sub2QCenter);
  drawScoreWhite(totalPromedio.suburbia3Q, col.sub3QCenter);

  // KPI Promedio final
  drawScoreWhite(totalPromedio.kpiPromedio1Q, col.prom1QCenter);
  drawScoreWhite(totalPromedio.kpiPromedio2Q, col.prom2QCenter);
  drawScoreWhite(totalPromedio.kpiPromedio3Q, col.prom3QCenter);

  currentY += totH;

  // 7. Pie de página institucional
  const footerY = 200;
  pdf.setDrawColor(226, 232, 240);
  pdf.setLineWidth(0.4);
  pdf.line(marginX, footerY, marginX + contentWidth, footerY);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(7);
  pdf.setTextColor(100, 116, 139);
  pdf.text(
    'CONFIDENCIAL • EL PUERTO DE LIVERPOOL Y SUBSIDIARIAS • USO EXCLUSIVO PARA DIRECCIÓN',
    marginX,
    footerY + 4.5
  );

  pdf.setFont('helvetica', 'bold');
  pdf.text('Página 1 de 1', pageWidth - marginX, footerY + 4.5, { align: 'right' });

  // Guardar archivo
  const safeFilename = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;
  pdf.save(safeFilename);
}
