import { jsPDF } from 'jspdf';
import { PROVEEDORES_KPIS_DATA, PROVEEDORES_TOTAL_PROMEDIO, ProveedorKpiRow } from '../data/proveedoresData';
import type { DynamicProveedorRow, DynamicProveedoresTotal } from './rubrosSheetsSync';
import { getKpiSemaforo } from './kpiFormatters';

export interface ExportProveedoresPdfOptions {
  rows?: (ProveedorKpiRow | DynamicProveedorRow)[];
  totalPromedio?: typeof PROVEEDORES_TOTAL_PROMEDIO | DynamicProveedoresTotal;
  quarters?: string[];
  kpiGlobal?: number;
  contralor?: string;
  area?: string;
  periodo?: string;
  filename?: string;
}

function getProveedorCellScore(
  row: ProveedorKpiRow | DynamicProveedorRow,
  group: 'liverpool' | 'suburbia' | 'kpiPromedio',
  quarter: string
): number | null | undefined {
  if ('liverpool' in row && typeof row.liverpool === 'object') {
    return row[group][quarter];
  }
  const legacy = row as ProveedorKpiRow;
  const qNum = quarter.replace(/\D/g, '');
  if (group === 'liverpool') {
    if (qNum === '1') return legacy.liverpool1Q;
    if (qNum === '2') return legacy.liverpool2Q;
    if (qNum === '3') return legacy.liverpool3Q;
  } else if (group === 'suburbia') {
    if (qNum === '1') return legacy.suburbia1Q;
    if (qNum === '2') return legacy.suburbia2Q;
    if (qNum === '3') return legacy.suburbia3Q;
  } else {
    if (qNum === '1') return legacy.kpiPromedio1Q;
    if (qNum === '2') return legacy.kpiPromedio2Q;
    if (qNum === '3') return legacy.kpiPromedio3Q;
  }
  return null;
}

function getProveedorTotalScore(
  totalObj: typeof PROVEEDORES_TOTAL_PROMEDIO | DynamicProveedoresTotal,
  group: 'liverpool' | 'suburbia' | 'kpiPromedio',
  quarter: string
): number | null | undefined {
  if ('liverpool' in totalObj && typeof totalObj.liverpool === 'object') {
    return totalObj[group][quarter];
  }
  const legacy = totalObj as typeof PROVEEDORES_TOTAL_PROMEDIO;
  const qNum = quarter.replace(/\D/g, '');
  if (group === 'liverpool') {
    if (qNum === '1') return legacy.liverpool1Q;
    if (qNum === '2') return legacy.liverpool2Q;
    if (qNum === '3') return legacy.liverpool3Q;
  } else if (group === 'suburbia') {
    if (qNum === '1') return legacy.suburbia1Q;
    if (qNum === '2') return legacy.suburbia2Q;
    if (qNum === '3') return legacy.suburbia3Q;
  } else {
    if (qNum === '1') return legacy.kpiPromedio1Q;
    if (qNum === '2') return legacy.kpiPromedio2Q;
    if (qNum === '3') return legacy.kpiPromedio3Q;
  }
  return null;
}

/**
 * Generador PDF 100% vectorial nativo para:
 * Desglose de KPIs por Criterio de Evaluación y Sociedad (KPI Proveedores)
 */
export function exportProveedoresPdf(options: ExportProveedoresPdfOptions = {}): void {
  const {
    rows = PROVEEDORES_KPIS_DATA,
    totalPromedio = PROVEEDORES_TOTAL_PROMEDIO,
    quarters = ['1Q', '2Q', '3Q'],
    kpiGlobal = 2.6,
    contralor = 'EUNICE SAN ROMAN',
    area = 'CUENTAS POR PAGAR',
    periodo,
    filename = 'Liverpool_KPI_Proveedores_Desglose_Criterio_Sociedad',
  } = options;

  const activeQuarters = quarters.length > 0 ? quarters : ['1Q', '2Q', '3Q'];
  const effectivePeriodo = periodo || `Acumulado (${activeQuarters.join(', ')})`;

  // A4 Landscape: 297mm x 210mm
  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const pageWidth = 297;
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
  pdf.text(effectivePeriodo, marginX, 14);

  // Metadata derecha
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(6.5);
  pdf.setTextColor(254, 215, 226);
  pdf.text('CONTRALOR RESPONSABLE:', pageWidth - marginX, 8, { align: 'right' });
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.5);
  pdf.setTextColor(254, 240, 138);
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

  // 4. Configuración Dinámica de Columnas (Total 269mm)
  const numW = 11;
  const kpiW = 48;
  const critW = 42;
  const fixedW = numW + kpiW + critW; // 101mm
  const scoresW = contentWidth - fixedW; // 168mm
  const qCount = activeQuarters.length;
  const groupW = scoresW / 3; // 56mm por grupo
  const qCellW = groupW / qCount;

  const col = {
    numCenter: marginX + numW / 2,
    kpiLeft: marginX + numW + 2,
    criterioLeft: marginX + numW + kpiW + 2,
    livStart: marginX + fixedW,
    subStart: marginX + fixedW + groupW,
    promStart: marginX + fixedW + groupW * 2,
  };

  const tableStartY = 48.5;
  const headerL1Height = 6.5;
  const headerL2Height = 6.5;
  const totalHeaderH = headerL1Height + headerL2Height;

  pdf.setFillColor(138, 24, 91);
  pdf.rect(marginX, tableStartY, contentWidth, headerL1Height, 'F');

  pdf.setFillColor(125, 26, 86);
  pdf.rect(marginX, tableStartY + headerL1Height, contentWidth, headerL2Height, 'F');

  pdf.setFillColor(232, 108, 29);
  pdf.rect(marginX, tableStartY + totalHeaderH, contentWidth, 0.8, 'F');

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7.5);
  pdf.setTextColor(255, 255, 255);

  pdf.text('Num', col.numCenter, tableStartY + 8, { align: 'center' });
  pdf.text('KPI', col.kpiLeft, tableStartY + 8);
  pdf.text('Criterio Evaluación', col.criterioLeft, tableStartY + 8);

  pdf.text('LIVERPOOL', col.livStart + groupW / 2, tableStartY + 4.5, { align: 'center' });
  pdf.text('SUBURBIA', col.subStart + groupW / 2, tableStartY + 4.5, { align: 'center' });
  pdf.text('KPI Promedio', col.promStart + groupW / 2, tableStartY + 4.5, { align: 'center' });

  pdf.setFontSize(7);
  pdf.setTextColor(254, 215, 226);
  const l2TextY = tableStartY + headerL1Height + 4.6;

  activeQuarters.forEach((q, qIdx) => {
    const offset = qIdx * qCellW + qCellW / 2;
    pdf.text(q, col.livStart + offset, l2TextY, { align: 'center' });
    pdf.text(q, col.subStart + offset, l2TextY, { align: 'center' });
    pdf.text(q, col.promStart + offset, l2TextY, { align: 'center' });
  });

  const drawScoreBadge = (score: number | null | undefined, centerX: number, centerY: number) => {
    if (score === null || score === undefined || isNaN(score)) {
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(7.5);
      pdf.setTextColor(148, 163, 184);
      pdf.text('-', centerX, centerY + 1.5, { align: 'center' });
      return;
    }

    const semaforo = getKpiSemaforo(score);
    const badgeW = Math.min(13, Math.max(9.5, qCellW - 3));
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
    pdf.setFontSize(7.2);
    if (semaforo.tier === 'green') {
      pdf.setTextColor(19, 115, 51);
    } else if (semaforo.tier === 'amber') {
      pdf.setTextColor(180, 83, 9);
    } else {
      pdf.setTextColor(192, 0, 0);
    }
    pdf.text(semaforo.formatted, centerX, centerY + 1.8, { align: 'center' });
  };

  let currentY = tableStartY + totalHeaderH + 0.8;
  const rowH = Math.min(9.8, Math.max(7.2, 115 / Math.max(rows.length, 1)));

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
    const textY = centerY + 1.8;

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8);
    pdf.setTextColor(15, 23, 42);
    pdf.text(String(row.num), col.numCenter, textY, { align: 'center' });

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.3);
    pdf.setTextColor(15, 23, 42);
    const kpiFit = pdf.splitTextToSize(row.kpi, kpiW - 4)[0] || row.kpi;
    pdf.text(kpiFit, col.kpiLeft, textY);

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.3);
    pdf.setTextColor(71, 85, 105);
    const critFit = pdf.splitTextToSize(row.criterioEvaluacion, critW - 4)[0] || row.criterioEvaluacion;
    pdf.text(critFit, col.criterioLeft, textY);

    activeQuarters.forEach((q, qIdx) => {
      const offset = qIdx * qCellW + qCellW / 2;
      drawScoreBadge(getProveedorCellScore(row, 'liverpool', q), col.livStart + offset, centerY);
      drawScoreBadge(getProveedorCellScore(row, 'suburbia', q), col.subStart + offset, centerY);
      drawScoreBadge(getProveedorCellScore(row, 'kpiPromedio', q), col.promStart + offset, centerY);
    });

    currentY += rowH;
  });

  // 6. Renglón de Totales / Promedio
  const totH = 11;
  pdf.setFillColor(138, 24, 91);
  pdf.rect(marginX, currentY, contentWidth, totH, 'F');
  pdf.setFillColor(232, 108, 29);
  pdf.rect(marginX, currentY, contentWidth, 0.8, 'F');

  const totTextY = currentY + 7.2;

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.5);
  pdf.setTextColor(255, 255, 255);
  pdf.text('PROMEDIO GENERAL', col.kpiLeft, totTextY);

  const drawScoreWhite = (score: number | null | undefined, centerX: number) => {
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8.2);
    pdf.setTextColor(255, 255, 255);
    const txt = typeof score === 'number' && !isNaN(score) ? score.toFixed(1) : '-';
    pdf.text(txt, centerX, totTextY, { align: 'center' });
  };

  activeQuarters.forEach((q, qIdx) => {
    const offset = qIdx * qCellW + qCellW / 2;
    drawScoreWhite(getProveedorTotalScore(totalPromedio, 'liverpool', q), col.livStart + offset);
    drawScoreWhite(getProveedorTotalScore(totalPromedio, 'suburbia', q), col.subStart + offset);
    drawScoreWhite(getProveedorTotalScore(totalPromedio, 'kpiPromedio', q), col.promStart + offset);
  });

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

  const safeFilename = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;
  pdf.save(safeFilename);
}
