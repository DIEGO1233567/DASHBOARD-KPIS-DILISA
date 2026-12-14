import { jsPDF } from 'jspdf';
import { CurrencyUnit, formatCurrencyValue } from './currencyFormatters';
import { getKpiSemaforo } from './kpiFormatters';
import { IsrContralorRow, IsrSociedadRow } from '../data/isrData';

export interface ExportIsrPdfOptions {
  mode?: 'complete' | 'contralor' | 'sociedad';
  contralorRows: IsrContralorRow[];
  contralorTotal: IsrContralorRow;
  sociedadRows: IsrSociedadRow[];
  sociedadTotal: IsrSociedadRow;
  unit: CurrencyUnit;
  periodLabel: string;
  anioLabel?: string;
  contralorFilterLabel?: string;
  sociedadFilterLabel?: string;
  globalKpi?: number | string;
  filename?: string;
}

/**
 * Generador nativo vectorial PDF para:
 * KPI ISR (IMPUESTO SOBRE LA RENTA) — CONCILIACIÓN FISCAL Y CONTABLE
 *
 * Características:
 * - 100% Vectorial con jsPDF (cero html2canvas, cero errores de renderizado).
 * - Soporte para unidades 'exactos' o 'miles'.
 * - Respeta formato institucional Liverpool (#8A185B Rosa Mexicano, #E86C1D Naranja, #96004D Vino).
 * - Cifras negativas en rojo/magenta con formato estándar de paréntesis.
 * - Paginación limpia y encabezados de alta fidelidad para Dirección.
 * - Soporta descarga completa (Contralores + Sociedades) o por tablero individual.
 */
export function exportIsrPdf(options: ExportIsrPdfOptions): void {
  const {
    mode = 'complete',
    contralorRows,
    contralorTotal,
    sociedadRows,
    sociedadTotal,
    unit = 'exactos',
    periodLabel,
    anioLabel = '2026',
    contralorFilterLabel,
    sociedadFilterLabel,
    globalKpi = '3.1',
    filename,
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

  const unitLabel = unit === 'miles' ? 'Miles de pesos (K MXN)' : 'Pesos exactos ($ MXN)';
  const fechaEmision = new Date().toLocaleDateString('es-MX', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  // Helper para dibujar encabezado institucional Liverpool
  const drawPageHeader = (subtitle: string) => {
    // Barra superior Guinda Liverpool
    pdf.setFillColor(138, 24, 91); // #8A185B
    pdf.rect(0, 0, pageWidth, 24, 'F');

    // Línea de acento Naranja Liverpool
    pdf.setFillColor(232, 108, 29); // #E86C1D
    pdf.rect(0, 24, pageWidth, 1.4, 'F');

    // Título institucional central
    pdf.setTextColor(255, 255, 255);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(13.5);
    pdf.text('EL PUERTO DE LIVERPOOL', pageWidth / 2, 8.5, { align: 'center' });

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10);
    pdf.setTextColor(255, 255, 255);
    const cleanSubtitle = subtitle ? subtitle.replace(/2\.\s*Detalle de Conciliación ISR por Sociedad/gi, '').trim() : '';
    const titleText = cleanSubtitle
      ? `KPI ISR (IMPUESTO SOBRE LA RENTA) — ${cleanSubtitle.toUpperCase()}`
      : 'KPI ISR (IMPUESTO SOBRE LA RENTA)';
    pdf.text(titleText, pageWidth / 2, 17, { align: 'center' });

    // Metadata izquierda (Periodo)
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(6.5);
    pdf.setTextColor(254, 215, 226);
    pdf.text('PERIODO EVALUADO:', marginX, 8);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8);
    pdf.setTextColor(255, 255, 255);
    pdf.text(`${periodLabel} • Año ${anioLabel}`, marginX, 14);

    // Metadata derecha (Unidad y Fecha)
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(6.5);
    pdf.setTextColor(254, 215, 226);
    pdf.text('UNIDAD MONETARIA:', pageWidth - marginX, 8, { align: 'right' });
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8.5);
    pdf.setTextColor(254, 240, 138); // Oro / ámbar institucional
    pdf.text(unitLabel.toUpperCase(), pageWidth - marginX, 14, { align: 'right' });

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(6.5);
    pdf.setTextColor(241, 245, 249);
    pdf.text(`Emitido: ${fechaEmision}`, pageWidth - marginX, 20.5, { align: 'right' });
  };

  // Helper para dibujar pie de página
  const drawPageFooter = (pageNum: number, totalPagesStr: string) => {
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
    pdf.text(`Página ${pageNum} de ${totalPagesStr}`, pageWidth - marginX, footerY + 4.5, { align: 'right' });
  };

  // Helper para renderizar celda de número monetario con formato Liverpool
  const renderMoneyCell = (
    val: number | string | undefined | null,
    xRight: number,
    y: number,
    fontSize: number = 7.2,
    customColor?: [number, number, number]
  ) => {
    if (val === null || val === undefined || val === '') {
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(fontSize);
      pdf.setTextColor(148, 163, 184);
      pdf.text('-', xRight, y, { align: 'right' });
      return;
    }

    const { formatted: rawFormatted, isNegative: rawNegative } = formatCurrencyValue(val, unit, { decimals: 0 });
    const isZeroRounded = rawFormatted === '0' || rawFormatted === '(0)';
    const formatted = isZeroRounded ? '0' : rawFormatted;
    const isNegative = isZeroRounded ? false : rawNegative;
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(fontSize);

    if (customColor) {
      pdf.setTextColor(customColor[0], customColor[1], customColor[2]);
    } else if (isNegative) {
      pdf.setTextColor(190, 24, 93); // Rosa/rojo corporativo Liverpool para cifras negativas
    } else if (val === 0 || formatted === '0') {
      pdf.setTextColor(71, 85, 105);
    } else {
      pdf.setTextColor(15, 23, 42); // Slate oscuro para cifras positivas
    }

    pdf.text(formatted, xRight, y, { align: 'right' });
  };

  // Helper para renderizar badge de semáforo de KPI
  const renderKpiBadge = (kpiVal: number | null | undefined, xCenter: number, yCenter: number) => {
    const sem = getKpiSemaforo(kpiVal);
    const badgeW = 12;
    const badgeH = 4.8;
    const bX = xCenter - badgeW / 2;
    const bY = yCenter - badgeH / 2;

    if (sem.tier === 'green') {
      pdf.setFillColor(234, 247, 237);
      pdf.setDrawColor(187, 247, 208);
      pdf.roundedRect(bX, bY, badgeW, badgeH, 1, 1, 'FD');
      pdf.setTextColor(19, 115, 51);
    } else if (sem.tier === 'amber') {
      pdf.setFillColor(254, 249, 231);
      pdf.setDrawColor(254, 240, 138);
      pdf.roundedRect(bX, bY, badgeW, badgeH, 1, 1, 'FD');
      pdf.setTextColor(180, 83, 9);
    } else if (sem.tier === 'red') {
      pdf.setFillColor(253, 242, 244);
      pdf.setDrawColor(254, 205, 211);
      pdf.roundedRect(bX, bY, badgeW, badgeH, 1, 1, 'FD');
      pdf.setTextColor(192, 0, 0);
    } else {
      pdf.setFillColor(248, 250, 252);
      pdf.setDrawColor(226, 232, 240);
      pdf.roundedRect(bX, bY, badgeW, badgeH, 1, 1, 'FD');
      pdf.setTextColor(148, 163, 184);
    }

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(6.8);
    pdf.text(sem.formatted, xCenter, yCenter + 1.6, { align: 'center' });
  };

  // =========================================================================
  // RENDER TABLERO 1: RESUMEN DE CONCILIACIÓN ISR POR CONTRALOR
  // =========================================================================
  const renderSectionContralor = () => {
    // Configuración de anchos para Tablero 1 (Total 269mm)
    // Col 1: Contralor (38mm)
    // Col 2: Sdo 22000001 (30mm)
    // Col 3: (-) Provisión ISR anual (30mm)
    // Col 4: (-) Mov. en Conciliación (30mm)
    // Col 5: (I+J) Total mov conciliados (31mm)
    // Col 6: (=) Provisión pago prov. ISR (H-K) (31mm)
    // Col 7: Declaración (29mm)
    // Col 8: Diferencia por Aclarar (32mm)
    // Col 9: Average of KPI (18mm)
    const colX = {
      contralorLeftX: marginX + 3,
      sdoRightX: marginX + 38 + 28, // marginX + 66
      provRightX: marginX + 38 + 30 + 28, // marginX + 96
      movRightX: marginX + 38 + 30 * 2 + 28, // marginX + 126
      totMovRightX: marginX + 38 + 30 * 3 + 29, // marginX + 157
      provPpRightX: marginX + 38 + 30 * 3 + 31 + 29, // marginX + 188
      declRightX: marginX + 38 + 30 * 3 + 31 * 2 + 27, // marginX + 217
      difRightX: marginX + 38 + 30 * 3 + 31 * 2 + 29 + 30, // marginX + 249
      kpiCenterX: marginX + 38 + 30 * 3 + 31 * 2 + 29 + 32 + 9, // marginX + 260
    };

    drawPageHeader('1. Resumen de Conciliación ISR por Contralor');

    // Título de la sección
    const titleY = 32.5;
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(9.5);
    pdf.setTextColor(138, 24, 91);
    pdf.text('1. RESUMEN DE CONCILIACIÓN ISR POR CONTRALOR', marginX, titleY);

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8);
    pdf.setTextColor(100, 116, 139);
    pdf.text(`•  ${contralorRows.length} Contralorías evaluadas  •  Periodo: ${periodLabel}`, marginX + 88, titleY);

    // Badge de KPI Global en la esquina superior derecha del contenido
    pdf.setFillColor(254, 243, 199);
    pdf.setDrawColor(245, 158, 11);
    pdf.roundedRect(pageWidth - marginX - 44, titleY - 4.5, 44, 6.5, 1.2, 1.2, 'FD');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.2);
    pdf.setTextColor(146, 64, 14);
    pdf.text(`KPI GLOBAL: ${globalKpi} • SEGUIMIENTO`, pageWidth - marginX - 22, titleY - 0.5, { align: 'center' });

    const tableStartY = 37;
    const headerH = 10;

    // Encabezado Guinda Institucional
    pdf.setFillColor(138, 24, 91);
    pdf.rect(marginX, tableStartY, contentWidth, headerH, 'F');
    pdf.setFillColor(232, 108, 29);
    pdf.rect(marginX, tableStartY + headerH, contentWidth, 0.8, 'F');

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(6.8);
    pdf.setTextColor(255, 255, 255);

    const thL1 = tableStartY + 4.2;
    const thL2 = tableStartY + 8.2;

    pdf.text('CONTRALOR', colX.contralorLeftX, tableStartY + 6.2);

    pdf.text('Sdo 22000001', colX.sdoRightX, tableStartY + 6.2, { align: 'right' });

    pdf.text('Provisión ISR', colX.provRightX, thL1, { align: 'right' });
    pdf.text('anual', colX.provRightX, thL2, { align: 'right' });

    pdf.text('Movimientos en', colX.movRightX, thL1, { align: 'right' });
    pdf.text('Conciliación', colX.movRightX, thL2, { align: 'right' });

    pdf.text('Total mov.', colX.totMovRightX, thL1, { align: 'right' });
    pdf.text('conciliados', colX.totMovRightX, thL2, { align: 'right' });

    pdf.text('Provisión pago', colX.provPpRightX, thL1, { align: 'right' });
    pdf.text('prov. ISR', colX.provPpRightX, thL2, { align: 'right' });

    pdf.text('Declaración', colX.declRightX, tableStartY + 6.2, { align: 'right' });

    pdf.text('Diferencia', colX.difRightX, thL1, { align: 'right' });
    pdf.text('por Aclarar', colX.difRightX, thL2, { align: 'right' });

    pdf.text('KPI', colX.kpiCenterX, tableStartY + 6.2, { align: 'center' });

    let currentY = tableStartY + headerH + 0.8;
    const rowH = 8.5;

    contralorRows.forEach((row, idx) => {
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

      const rY = currentY + 5.6;

      // Nombre del Contralor
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(7.5);
      pdf.setTextColor(15, 23, 42);
      pdf.text(row.rowLabel || row.contralor || '', colX.contralorLeftX, rY);

      // Celdas monetarias
      renderMoneyCell(row.sdo22000001, colX.sdoRightX, rY);
      renderMoneyCell(row.provisionIsrAnual, colX.provRightX, rY);
      renderMoneyCell(row.movimientosConciliacion, colX.movRightX, rY);
      renderMoneyCell(row.totalMovConciliados, colX.totMovRightX, rY);
      renderMoneyCell(row.provPpIsr, colX.provPpRightX, rY);
      renderMoneyCell(row.declaracion, colX.declRightX, rY);
      renderMoneyCell(row.diferenciaReal ?? row.diferencia, colX.difRightX, rY);

      // Badge KPI
      renderKpiBadge(row.kpi, colX.kpiCenterX, currentY + rowH / 2);

      currentY += rowH;
    });

    // Fila de GRAND TOTAL
    const totH = 10;
    pdf.setFillColor(150, 0, 77); // #96004D Vino institucional
    pdf.rect(marginX, currentY, contentWidth, totH, 'F');
    pdf.setDrawColor(115, 0, 58);
    pdf.setLineWidth(0.6);
    pdf.line(marginX, currentY, marginX + contentWidth, currentY);

    const totY = currentY + 6.6;
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8);
    pdf.setTextColor(254, 215, 226);
    pdf.text('Total', colX.contralorLeftX, totY);

    renderMoneyCell(contralorTotal.sdo22000001, colX.sdoRightX, totY, 7.8, [254, 215, 226]);
    renderMoneyCell(contralorTotal.provisionIsrAnual, colX.provRightX, totY, 7.8, [254, 215, 226]);
    renderMoneyCell(contralorTotal.movimientosConciliacion, colX.movRightX, totY, 7.8, [254, 215, 226]);
    renderMoneyCell(contralorTotal.totalMovConciliados, colX.totMovRightX, totY, 7.8, [254, 215, 226]);
    renderMoneyCell(contralorTotal.provPpIsr, colX.provPpRightX, totY, 7.8, [254, 215, 226]);
    renderMoneyCell(contralorTotal.declaracion, colX.declRightX, totY, 7.8, [254, 215, 226]);

    const difTotalFormatted = formatCurrencyValue(contralorTotal.diferenciaReal ?? contralorTotal.diferencia, unit, { decimals: 0 });
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8);
    if (difTotalFormatted.isNegative) {
      pdf.setTextColor(254, 205, 211);
    } else {
      pdf.setTextColor(255, 255, 255);
    }
    pdf.text(difTotalFormatted.formatted, colX.difRightX, totY, { align: 'right' });

    renderKpiBadge(contralorTotal.kpi, colX.kpiCenterX, currentY + totH / 2);
  };

  // =========================================================================
  // RENDER TABLERO 2: DETALLE DE CONCILIACIÓN ISR POR SOCIEDAD (PAGINADA)
  // =========================================================================
  const renderSectionSociedad = () => {
    // Configuración de anchos para Tablero 2 (Total 269mm)
    // Col 1: Soc (12mm)
    // Col 2: Razón Social (44mm)
    // Col 3: Sdo 22000001 (25mm)
    // Col 4: Provisión ISR (25mm)
    // Col 5: Mov. Conciliación (25mm)
    // Col 6: Total Mov. Conc. (25mm)
    // Col 7: Prov. Pago Prov. (25mm)
    // Col 8: Declaración (25mm)
    // Col 9: Dif. por Aclarar (27mm)
    // Col 10: KPI (14mm)
    // Col 11: Estatus (22mm)
    const socCol = {
      socLeftX: marginX + 1.5,
      razonLeftX: marginX + 13,
      sdoRightX: marginX + 12 + 44 + 23.5, // marginX + 79.5
      provRightX: marginX + 12 + 44 + 25 + 23.5, // marginX + 104.5
      movRightX: marginX + 12 + 44 + 25 * 2 + 23.5, // marginX + 129.5
      totMovRightX: marginX + 12 + 44 + 25 * 3 + 23.5, // marginX + 154.5
      provPpRightX: marginX + 12 + 44 + 25 * 4 + 23.5, // marginX + 179.5
      declRightX: marginX + 12 + 44 + 25 * 5 + 23.5, // marginX + 204.5
      difRightX: marginX + 12 + 44 + 25 * 6 + 25.5, // marginX + 231.5
      kpiCenterX: marginX + 12 + 44 + 25 * 6 + 27 + 7, // marginX + 245
      estatusLeftX: marginX + 12 + 44 + 25 * 6 + 27 + 14 + 1.5, // marginX + 248.5
    };

    const rowsPerPage = 17;
    const totalPagesForSoc = Math.ceil(sociedadRows.length / rowsPerPage);

    for (let pIndex = 0; pIndex < totalPagesForSoc; pIndex++) {
      if (mode === 'complete' || pIndex > 0) {
        pdf.addPage();
      }

      const partSuffix = totalPagesForSoc > 1 ? `(Parte ${pIndex + 1} de ${totalPagesForSoc})` : '';
      drawPageHeader(partSuffix);

      // Metadatos de la sección
      const titleY = 32.5;
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8);
      pdf.setTextColor(100, 116, 139);
      pdf.text(`•  ${sociedadRows.length} sociedades registradas  •  Periodo: ${periodLabel}`, marginX, titleY);

      const tableStartY = 37;
      const headerH = 10;

      // Encabezado
      pdf.setFillColor(138, 24, 91);
      pdf.rect(marginX, tableStartY, contentWidth, headerH, 'F');
      pdf.setFillColor(232, 108, 29);
      pdf.rect(marginX, tableStartY + headerH, contentWidth, 0.8, 'F');

      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(6.4);
      pdf.setTextColor(255, 255, 255);

      const thL1 = tableStartY + 4.2;
      const thL2 = tableStartY + 8.2;

      pdf.text('Soc', socCol.socLeftX, tableStartY + 6.2);
      pdf.text('Razón Social', socCol.razonLeftX, tableStartY + 6.2);

      pdf.text('Sdo 22000001', socCol.sdoRightX, tableStartY + 6.2, { align: 'right' });

      pdf.text('Provisión', socCol.provRightX, thL1, { align: 'right' });
      pdf.text('ISR anual', socCol.provRightX, thL2, { align: 'right' });

      pdf.text('Movimientos', socCol.movRightX, thL1, { align: 'right' });
      pdf.text('Conciliación', socCol.movRightX, thL2, { align: 'right' });

      pdf.text('Total mov.', socCol.totMovRightX, thL1, { align: 'right' });
      pdf.text('conciliados', socCol.totMovRightX, thL2, { align: 'right' });

      pdf.text('Provisión pago', socCol.provPpRightX, thL1, { align: 'right' });
      pdf.text('provisional', socCol.provPpRightX, thL2, { align: 'right' });

      pdf.text('Declaración', socCol.declRightX, tableStartY + 6.2, { align: 'right' });

      pdf.text('Diferencia', socCol.difRightX, thL1, { align: 'right' });
      pdf.text('por Aclarar', socCol.difRightX, thL2, { align: 'right' });

      pdf.text('KPI', socCol.kpiCenterX, tableStartY + 6.2, { align: 'center' });
      pdf.text('Estatus', socCol.estatusLeftX, tableStartY + 6.2);

      let currentY = tableStartY + headerH + 0.8;
      const rowH = 8.2;

      const startIdx = pIndex * rowsPerPage;
      const endIdx = Math.min(startIdx + rowsPerPage, sociedadRows.length);
      const pageRows = sociedadRows.slice(startIdx, endIdx);

      pageRows.forEach((row, idx) => {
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

        const rY = currentY + 5.4;

        // Num Sociedad
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(6.8);
        pdf.setTextColor(138, 24, 91);
        pdf.text(row.numSociedad || '', socCol.socLeftX, rY);

        // Razón Social
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(6.8);
        pdf.setTextColor(15, 23, 42);
        const razonTruncated = pdf.splitTextToSize(row.razonSocial || '', 42)[0] || row.razonSocial;
        pdf.text(razonTruncated, socCol.razonLeftX, rY);

        // Celdas numéricas
        renderMoneyCell(row.sdo22000001, socCol.sdoRightX, rY, 6.8);
        renderMoneyCell(row.provisionIsrAnual, socCol.provRightX, rY, 6.8);
        renderMoneyCell(row.movimientosConciliacion, socCol.movRightX, rY, 6.8);
        renderMoneyCell(row.totalMovConciliados, socCol.totMovRightX, rY, 6.8);
        renderMoneyCell(row.provPpIsr, socCol.provPpRightX, rY, 6.8);
        renderMoneyCell(row.declaracion, socCol.declRightX, rY, 6.8);
        renderMoneyCell(row.diferenciaReal ?? row.diferencia, socCol.difRightX, rY, 6.8);

        // KPI
        renderKpiBadge(row.kpi, socCol.kpiCenterX, currentY + rowH / 2);

        // Estatus abreviado
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(5.8);
        const estText = row.estatus || (row.kpi >= 3.0 ? 'Sin Diferencias' : 'Diferencias Sin Conciliar');
        if (estText.includes('Sin Diferencias')) {
          pdf.setTextColor(22, 101, 52);
        } else if (estText.includes('Umbral')) {
          pdf.setTextColor(146, 64, 14);
        } else {
          pdf.setTextColor(190, 24, 93);
        }
        const estTruncated = pdf.splitTextToSize(estText, 20)[0] || estText;
        pdf.text(estTruncated, socCol.estatusLeftX, rY);

        currentY += rowH;
      });

      // Si es la última página de Sociedades, renderizar Totales
      if (pIndex === totalPagesForSoc - 1) {
        const totH = 9.5;
        pdf.setFillColor(150, 0, 77); // #96004D
        pdf.rect(marginX, currentY, contentWidth, totH, 'F');
        pdf.setDrawColor(115, 0, 58);
        pdf.setLineWidth(0.6);
        pdf.line(marginX, currentY, marginX + contentWidth, currentY);

        const totY = currentY + 6.3;
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(7.5);
        pdf.setTextColor(254, 215, 226);
        pdf.text('TOTAL', socCol.socLeftX, totY);
        pdf.text(`${sociedadRows.length} SOCIEDADES`, socCol.razonLeftX, totY);

        renderMoneyCell(sociedadTotal.sdo22000001, socCol.sdoRightX, totY, 7.2, [254, 215, 226]);
        renderMoneyCell(sociedadTotal.provisionIsrAnual, socCol.provRightX, totY, 7.2, [254, 215, 226]);
        renderMoneyCell(sociedadTotal.movimientosConciliacion, socCol.movRightX, totY, 7.2, [254, 215, 226]);
        renderMoneyCell(sociedadTotal.totalMovConciliados, socCol.totMovRightX, totY, 7.2, [254, 215, 226]);
        renderMoneyCell(sociedadTotal.provPpIsr, socCol.provPpRightX, totY, 7.2, [254, 215, 226]);
        renderMoneyCell(sociedadTotal.declaracion, socCol.declRightX, totY, 7.2, [254, 215, 226]);

        const difTotalFormatted = formatCurrencyValue(sociedadTotal.diferenciaReal ?? sociedadTotal.diferencia, unit, { decimals: 0 });
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(7.5);
        if (difTotalFormatted.isNegative) {
          pdf.setTextColor(254, 205, 211);
        } else {
          pdf.setTextColor(255, 255, 255);
        }
        pdf.text(difTotalFormatted.formatted, socCol.difRightX, totY, { align: 'right' });

        renderKpiBadge(sociedadTotal.kpi, socCol.kpiCenterX, currentY + totH / 2);
      }
    }
  };

  // Ejecución según modo solicitado
  if (mode === 'complete') {
    renderSectionContralor();
    renderSectionSociedad();
  } else if (mode === 'contralor') {
    renderSectionContralor();
  } else if (mode === 'sociedad') {
    renderSectionSociedad();
  }

  // Segunda pasada para estampar número total de páginas "Página X de Y"
  const totalPages = pdf.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    pdf.setPage(i);
    drawPageFooter(i, String(totalPages));
  }

  // Generar y guardar el archivo PDF
  const defaultName =
    mode === 'complete'
      ? 'Liverpool_KPI_ISR_Reporte_Completo'
      : mode === 'contralor'
      ? 'Liverpool_KPI_ISR_1_Resumen_por_Contralor'
      : 'Liverpool_KPI_ISR_2_Detalle_por_Sociedad';

  const safeFilename = `${(filename || defaultName).replace(/[^a-zA-Z0-9_-]/g, '_')}_${unit}.pdf`;
  pdf.save(safeFilename);
}
