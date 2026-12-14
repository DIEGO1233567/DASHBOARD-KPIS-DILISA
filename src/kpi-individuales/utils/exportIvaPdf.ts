import { jsPDF } from 'jspdf';
import { CurrencyUnit, formatCurrencyValue } from './currencyFormatters';
import { getKpiSemaforo } from './kpiFormatters';

export interface IvaContralorPdfRow {
  contralor: string;
  noSociedades: number;
  cuenta22000011: number;
  declaracionMensual: number;
  movimientosConciliacion: number;
  diferenciaReal: number;
  kpi: number;
}

export interface IvaSociedadPdfRow {
  sociedad: string;
  razonSocial: string;
  contralor?: string;
  cuenta22000011: number;
  declaracionMensual: number;
  movimientosConciliacion: number;
  diferenciaReal: number;
  kpi: number;
}

export interface IvaMovimientosPdfRow {
  sociedad: string;
  razonSocial: string;
  contralor?: string;
  ivaImportaciones: number;
  ivaRedencionMonederos: number;
  saldoAFavor: number;
  movimientosConciliacion: number;
  diferenciaReal: number;
}

export interface ExportIvaPdfOptions {
  mode: 'complete' | 'c1' | 'c2' | 'c3';
  c1Rows: IvaContralorPdfRow[];
  c1Total: IvaContralorPdfRow;
  c2Rows: IvaSociedadPdfRow[];
  c2Total: {
    cuenta22000011: number;
    declaracionMensual: number;
    movimientosConciliacion: number;
    diferenciaReal: number;
    kpi: number;
  };
  c3Rows: IvaMovimientosPdfRow[];
  c3Total: {
    ivaImportaciones: number;
    ivaRedencionMonederos: number;
    saldoAFavor: number;
    movimientosConciliacion: number;
    diferenciaReal: number;
  };
  unit: CurrencyUnit;
  periodLabel: string;
  anioLabel?: string;
  contralorFilterLabel?: string;
  sociedadFilterLabel?: string;
  filename?: string;
}

export function exportIvaPdf(options: ExportIvaPdfOptions): void {
  const {
    mode,
    c1Rows,
    c1Total,
    c2Rows,
    c2Total,
    c3Rows,
    c3Total,
    unit,
    periodLabel,
    anioLabel = '2026',
    contralorFilterLabel,
    sociedadFilterLabel,
    filename,
  } = options;

  // Documento horizontal A4 (297 x 210 mm)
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

  // Helper para dibujar encabezado corporativo Liverpool en cualquier página
  const drawPageHeader = (subtitle: string) => {
    // Franja Guinda Liverpool (#8A185B)
    pdf.setFillColor(138, 24, 91);
    pdf.rect(0, 0, pageWidth, 23, 'F');

    // Acento naranja Liverpool (#E86C1D)
    pdf.setFillColor(232, 108, 29);
    pdf.rect(0, 23, pageWidth, 1.5, 'F');

    // Título y branding corporativo (centrado dentro de zona segura para no empalmar con metadata lateral)
    pdf.setTextColor(255, 255, 255);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(12.5);
    pdf.text('EL PUERTO DE LIVERPOOL', pageWidth / 2, 6.8, { align: 'center' });

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.2);
    pdf.setTextColor(254, 215, 226);
    pdf.text('DIRECCIÓN DE CONTROL INTERNO Y AUDITORÍA • CONTRALORÍA GENERAL', pageWidth / 2, 11.5, { align: 'center' });

    const mainTitle = `KPI IVA (IMPUESTO AL VALOR AGREGADO) — ${subtitle.toUpperCase()}`;
    pdf.setFont('helvetica', 'bold');
    let titleFontSize = 9.8;
    pdf.setFontSize(titleFontSize);
    const maxCenterTitleW = 148;
    while (titleFontSize > 7.5 && pdf.getTextWidth(mainTitle) > maxCenterTitleW) {
      titleFontSize -= 0.4;
      pdf.setFontSize(titleFontSize);
    }
    pdf.setTextColor(255, 255, 255);
    pdf.text(mainTitle, pageWidth / 2, 18.2, { align: 'center' });

    // Metadata izquierda (acotada a 54mm para nunca tocar el bloque central)
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(6.5);
    pdf.setTextColor(254, 215, 226);
    pdf.text('PERIODO EVALUADO:', marginX, 8);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.5);
    pdf.setTextColor(255, 255, 255);
    const periodLines = pdf.splitTextToSize(periodLabel, 54) as string[];
    pdf.text(periodLines.slice(0, 2), marginX, 13.2, { lineHeightFactor: 1.2 });

    // Metadata derecha
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(6.5);
    pdf.setTextColor(254, 215, 226);
    pdf.text('UNIDAD MONETARIA:', pageWidth - marginX, 8, { align: 'right' });
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8);
    pdf.setTextColor(254, 240, 138); // Oro / ámbar
    pdf.text(unitLabel.toUpperCase(), pageWidth - marginX, 13.5, { align: 'right' });

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(6.5);
    pdf.setTextColor(241, 245, 249);
    pdf.text(`Emitido: ${fechaEmision}`, pageWidth - marginX, 19.5, { align: 'right' });
  };

  // Helper para dibujar encabezados de tabla en 1 o 2 líneas perfectamente centrados verticalmente sin empalmes
  const drawTableHeaderCell = (
    lines: string[],
    x: number,
    tableStartY: number,
    headerH: number,
    align: 'left' | 'center' | 'right' = 'right',
    fontSize: number = 8
  ) => {
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(fontSize);
    pdf.setTextColor(255, 255, 255);
    const alignOpt = align === 'left' ? undefined : { align };
    if (lines.length === 1) {
      pdf.text(lines[0], x, tableStartY + headerH / 2 + fontSize * 0.13, alignOpt);
    } else {
      const lineGap = 3.7;
      const firstY = tableStartY + headerH / 2 - lineGap / 2 + fontSize * 0.11;
      pdf.text(lines[0], x, firstY, alignOpt);
      pdf.text(lines[1], x, firstY + lineGap, alignOpt);
    }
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

  // Helper para renderizar celda de número monetario
  const renderMoneyCell = (
    val: number | string | undefined | null,
    xRight: number,
    y: number,
    fontSize: number = 9.5,
    customColor?: [number, number, number]
  ) => {
    if (val === null || val === undefined || val === '' || val === '-') {
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(fontSize);
      pdf.setTextColor(148, 163, 184);
      pdf.text('-', xRight, y, { align: 'right' });
      return;
    }

    const { formatted, isNegative } = formatCurrencyValue(val, unit, { decimals: 0 });
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(fontSize);

    if (customColor) {
      pdf.setTextColor(customColor[0], customColor[1], customColor[2]);
    } else if (isNegative) {
      pdf.setTextColor(220, 38, 38); // Rojo #DC2626
    } else {
      pdf.setTextColor(30, 41, 59); // Slate oscuro
    }

    pdf.text(formatted, xRight, y, { align: 'right' });
  };

  // Helper para dibujar celda semáforo KPI
  const renderKpiBadge = (kpiVal: number, centerX: number, centerY: number) => {
    const semaforo = getKpiSemaforo(kpiVal);
    const badgeW = 16;
    const badgeH = 6.2;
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
    pdf.setFontSize(9.5);
    if (semaforo.tier === 'green') {
      pdf.setTextColor(19, 115, 51);
    } else if (semaforo.tier === 'amber') {
      pdf.setTextColor(180, 83, 9);
    } else {
      pdf.setTextColor(192, 0, 0);
    }
    pdf.text(semaforo.formatted, centerX, centerY + 2.0, { align: 'center' });
  };

  // =========================================================================
  // RENDER SECCIÓN 1: 1. DETALLE POR CONTRALOR
  // =========================================================================
  const renderSectionC1 = () => {
    drawPageHeader('1. Detalle por Contralor');

    // Ficha informativa superior
    const fichaY = 27;
    const fichaH = 13.5;
    pdf.setFillColor(253, 242, 247);
    pdf.setDrawColor(244, 199, 222);
    pdf.roundedRect(marginX, fichaY, contentWidth, fichaH, 2, 2, 'FD');

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7.5);
    pdf.setTextColor(100, 116, 139);
    pdf.text('OBJETIVO:', marginX + 4, fichaY + 5.5);
    pdf.setTextColor(150, 0, 77);
    pdf.text('CONCILIACIÓN MENSUAL DE IVA POR CONTRALORÍA', marginX + 22, fichaY + 5.5);

    pdf.setTextColor(100, 116, 139);
    pdf.text('AÑO:', marginX + 115, fichaY + 5.5);
    pdf.setTextColor(15, 23, 42);
    pdf.text(anioLabel, marginX + 125, fichaY + 5.5);

    pdf.setTextColor(100, 116, 139);
    pdf.text('ESTATUS:', marginX + 165, fichaY + 5.5);
    pdf.setTextColor(19, 115, 51);
    pdf.text(`SEGUIMIENTO ACTIVO • KPI GLOBAL ${c1Total.kpi.toFixed(1)}`, marginX + 182, fichaY + 5.5);

    pdf.setTextColor(100, 116, 139);
    pdf.text('FILTROS:', marginX + 4, fichaY + 10.5);
    pdf.setTextColor(51, 65, 85);
    const filterDesc = [
      `Periodo: ${periodLabel}`,
      contralorFilterLabel ? `Contralor: ${contralorFilterLabel}` : 'Todos los contralores',
      sociedadFilterLabel ? `Sociedad: ${sociedadFilterLabel}` : 'Todas las sociedades',
    ].join('   •   ');
    pdf.text(filterDesc, marginX + 20, fichaY + 10.5);

    // Título de la tabla
    const titleY = 44;
    const c1Title = '1. DETALLE POR CONTRALOR';
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(11.5);
    pdf.setTextColor(138, 24, 91);
    pdf.text(c1Title, marginX, titleY);
    const c1TitleW = pdf.getTextWidth(c1Title);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9.5);
    pdf.setTextColor(100, 116, 139);
    pdf.text(`•  ${c1Rows.length} contralores evaluados`, marginX + c1TitleW + 4, titleY);

    // Configuración de columnas para C1 (Total 269mm)
    // Col 1: CONTRALOR (55mm)
    // Col 2: NO. SOC (24mm)
    // Col 3: CUENTA 22000011 (38mm)
    // Col 4: DECLARACIÓN MENSUAL (38mm)
    // Col 5: TOTAL MOV. CONCILIACIÓN (44mm)
    // Col 6: DIFERENCIA (46mm)
    // Col 7: KPI (24mm)
    const c1Col = {
      contralorX: marginX + 3,
      noSocCenterX: marginX + 55 + 12, // marginX + 67
      cuentaRightX: marginX + 55 + 24 + 36, // marginX + 115
      declRightX: marginX + 55 + 24 + 38 + 36, // marginX + 153
      movRightX: marginX + 55 + 24 + 38 * 2 + 42, // marginX + 197
      difRightX: marginX + 55 + 24 + 38 * 2 + 44 + 44, // marginX + 243
      kpiCenterX: marginX + 55 + 24 + 38 * 2 + 44 + 46 + 12, // marginX + 257
    };

    const tableStartY = 48;
    const headerH = 12;

    // Encabezado Guinda
    pdf.setFillColor(138, 24, 91);
    pdf.rect(marginX, tableStartY, contentWidth, headerH, 'F');
    pdf.setFillColor(232, 108, 29);
    pdf.rect(marginX, tableStartY + headerH, contentWidth, 0.8, 'F');

    drawTableHeaderCell(['CONTRALOR'], c1Col.contralorX, tableStartY, headerH, 'left', 8.5);
    drawTableHeaderCell(['NO. SOC'], c1Col.noSocCenterX, tableStartY, headerH, 'center', 8.2);
    drawTableHeaderCell(['CUENTA', '22000011'], c1Col.cuentaRightX, tableStartY, headerH, 'right', 8.2);
    drawTableHeaderCell(['DECLARACIÓN', 'MENSUAL'], c1Col.declRightX, tableStartY, headerH, 'right', 8.2);
    drawTableHeaderCell(['TOTAL MOVIMIENTOS', 'EN CONCILIACIÓN'], c1Col.movRightX, tableStartY, headerH, 'right', 8);
    drawTableHeaderCell(['DIFERENCIA', 'POR CONCILIAR'], c1Col.difRightX, tableStartY, headerH, 'right', 8.2);
    drawTableHeaderCell(['KPI'], c1Col.kpiCenterX, tableStartY, headerH, 'center', 8.5);

    let currentY = tableStartY + headerH + 0.8;
    const rowH = 9.5;

    c1Rows.forEach((row, idx) => {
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

      const rY = currentY + 6.3;

      // Contralor
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(9.5);
      pdf.setTextColor(15, 23, 42);
      pdf.text(row.contralor, c1Col.contralorX, rY);

      // No. Sociedades
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(9.5);
      pdf.setTextColor(71, 85, 105);
      pdf.text(String(row.noSociedades), c1Col.noSocCenterX, rY, { align: 'center' });

      // Celdas monetarias
      renderMoneyCell(row.cuenta22000011, c1Col.cuentaRightX, rY, 9.5);
      renderMoneyCell(row.declaracionMensual, c1Col.declRightX, rY, 9.5);
      renderMoneyCell(row.movimientosConciliacion, c1Col.movRightX, rY, 9.5);
      renderMoneyCell(row.diferenciaReal, c1Col.difRightX, rY, 9.5);

      // KPI Badge
      renderKpiBadge(row.kpi, c1Col.kpiCenterX, currentY + rowH / 2);

      currentY += rowH;
    });

    // Fila de TOTALES
    const totH = 11.5;
    pdf.setFillColor(150, 0, 77); // #96004D
    pdf.rect(marginX, currentY, contentWidth, totH, 'F');
    pdf.setDrawColor(115, 0, 58);
    pdf.setLineWidth(0.6);
    pdf.line(marginX, currentY, marginX + contentWidth, currentY);

    const totY = currentY + 7.5;
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10);
    pdf.setTextColor(254, 215, 226);
    pdf.text('TOTAL', c1Col.contralorX, totY);

    pdf.text(String(c1Total.noSociedades), c1Col.noSocCenterX, totY, { align: 'center' });

    renderMoneyCell(c1Total.cuenta22000011, c1Col.cuentaRightX, totY, 10, [254, 215, 226]);
    renderMoneyCell(c1Total.declaracionMensual, c1Col.declRightX, totY, 10, [254, 215, 226]);
    renderMoneyCell(c1Total.movimientosConciliacion, c1Col.movRightX, totY, 10, [254, 215, 226]);

    const difTotal = formatCurrencyValue(c1Total.diferenciaReal, unit);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10);
    if (difTotal.isNegative) {
      pdf.setTextColor(254, 205, 211);
    } else {
      pdf.setTextColor(255, 255, 255);
    }
    pdf.text(difTotal.formatted, c1Col.difRightX, totY, { align: 'right' });

    renderKpiBadge(c1Total.kpi, c1Col.kpiCenterX, currentY + totH / 2);
  };

  // =========================================================================
  // RENDER SECCIÓN 2: 2. DETALLE POR SOCIEDAD (PAGINADA)
  // =========================================================================
  const renderSectionC2 = () => {
    // Configuración de columnas para C2 (Total 269mm)
    // Col 1: SOCIEDAD (25mm)
    // Col 2: RAZÓN SOCIAL (54mm)
    // Col 3: CUENTA 22000011 (38mm)
    // Col 4: DECLARACIÓN MENSUAL (38mm)
    // Col 5: TOTAL MOV. CONCILIACIÓN (44mm)
    // Col 6: DIFERENCIA (46mm)
    // Col 7: KPI (24mm)
    const c2Col = {
      socCenterX: marginX + 12.5,
      razonLeftX: marginX + 26,
      cuentaRightX: marginX + 25 + 54 + 36, // marginX + 115
      declRightX: marginX + 25 + 54 + 38 + 36, // marginX + 153
      movRightX: marginX + 25 + 54 + 38 * 2 + 42, // marginX + 197
      difRightX: marginX + 25 + 54 + 38 * 2 + 44 + 44, // marginX + 243
      kpiCenterX: marginX + 25 + 54 + 38 * 2 + 44 + 46 + 12, // marginX + 257
    };

    const rowsPerPage = 17;
    const totalPagesForC2 = Math.ceil(c2Rows.length / rowsPerPage);

    for (let pIndex = 0; pIndex < totalPagesForC2; pIndex++) {
      if (mode === 'complete' || pIndex > 0) {
        pdf.addPage();
      }

      drawPageHeader(`2. Detalle por sociedad (Parte ${pIndex + 1} de ${totalPagesForC2})`);

      // Título de la sección
      const titleY = 30.5;
      const c2Title = '2. DETALLE POR SOCIEDAD';
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(11.5);
      pdf.setTextColor(138, 24, 91);
      pdf.text(c2Title, marginX, titleY);
      const c2TitleW = pdf.getTextWidth(c2Title);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(9.5);
      pdf.setTextColor(100, 116, 139);
      pdf.text(`•  ${c2Rows.length} sociedades registradas  •  Periodo: ${periodLabel}`, marginX + c2TitleW + 4, titleY);

      const tableStartY = 34;
      const headerH = 11.5;

      // Encabezado
      pdf.setFillColor(138, 24, 91);
      pdf.rect(marginX, tableStartY, contentWidth, headerH, 'F');
      pdf.setFillColor(232, 108, 29);
      pdf.rect(marginX, tableStartY + headerH, contentWidth, 0.8, 'F');

      drawTableHeaderCell(['SOCIEDAD'], c2Col.socCenterX, tableStartY, headerH, 'center', 8.2);
      drawTableHeaderCell(['RAZÓN SOCIAL'], c2Col.razonLeftX, tableStartY, headerH, 'left', 8.5);
      drawTableHeaderCell(['CUENTA', '22000011'], c2Col.cuentaRightX, tableStartY, headerH, 'right', 8.2);
      drawTableHeaderCell(['DECLARACIÓN', 'MENSUAL'], c2Col.declRightX, tableStartY, headerH, 'right', 8.2);
      drawTableHeaderCell(['TOTAL MOVIMIENTOS', 'EN CONCILIACIÓN'], c2Col.movRightX, tableStartY, headerH, 'right', 8);
      drawTableHeaderCell(['DIFERENCIA', 'POR CONCILIAR'], c2Col.difRightX, tableStartY, headerH, 'right', 8.2);
      drawTableHeaderCell(['KPI'], c2Col.kpiCenterX, tableStartY, headerH, 'center', 8.5);

      let currentY = tableStartY + headerH + 0.8;
      const rowH = 8.4;

      const pageRows = c2Rows.slice(pIndex * rowsPerPage, (pIndex + 1) * rowsPerPage);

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

        const rY = currentY + 5.8;

        // Sociedad
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(9.5);
        pdf.setTextColor(138, 24, 91);
        pdf.text(row.sociedad, c2Col.socCenterX, rY, { align: 'center' });

        // Razón Social
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(9);
        pdf.setTextColor(15, 23, 42);
        const razonTruncated = pdf.splitTextToSize(row.razonSocial, 50)[0] || row.razonSocial;
        pdf.text(razonTruncated, c2Col.razonLeftX, rY);

        // Celdas monetarias
        renderMoneyCell(row.cuenta22000011, c2Col.cuentaRightX, rY, 9.5);
        renderMoneyCell(row.declaracionMensual, c2Col.declRightX, rY, 9.5);
        renderMoneyCell(row.movimientosConciliacion, c2Col.movRightX, rY, 9.5);
        renderMoneyCell(row.diferenciaReal, c2Col.difRightX, rY, 9.5);

        // KPI Badge
        renderKpiBadge(row.kpi, c2Col.kpiCenterX, currentY + rowH / 2);

        currentY += rowH;
      });

      // Si es la última página de C2, renderizar Totales
      if (pIndex === totalPagesForC2 - 1) {
        const totH = 10.5;
        pdf.setFillColor(150, 0, 77);
        pdf.rect(marginX, currentY, contentWidth, totH, 'F');
        pdf.setDrawColor(115, 0, 58);
        pdf.setLineWidth(0.6);
        pdf.line(marginX, currentY, marginX + contentWidth, currentY);

        const totY = currentY + 7.0;
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(10);
        pdf.setTextColor(254, 215, 226);
        pdf.text('TOTAL', c2Col.socCenterX, totY, { align: 'center' });
        pdf.text(`${c2Rows.length} SOCIEDADES`, c2Col.razonLeftX, totY);

        renderMoneyCell(c2Total.cuenta22000011, c2Col.cuentaRightX, totY, 10, [254, 215, 226]);
        renderMoneyCell(c2Total.declaracionMensual, c2Col.declRightX, totY, 10, [254, 215, 226]);
        renderMoneyCell(c2Total.movimientosConciliacion, c2Col.movRightX, totY, 10, [254, 215, 226]);

        const difTotal = formatCurrencyValue(c2Total.diferenciaReal, unit);
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(10);
        if (difTotal.isNegative) {
          pdf.setTextColor(254, 205, 211);
        } else {
          pdf.setTextColor(255, 255, 255);
        }
        pdf.text(difTotal.formatted, c2Col.difRightX, totY, { align: 'right' });

        renderKpiBadge(c2Total.kpi, c2Col.kpiCenterX, currentY + totH / 2);
      }
    }
  };

  // =========================================================================
  // RENDER SECCIÓN 3: 3. MOVIMIENTOS EN CONCILIACIÓN (PAGINADA)
  // =========================================================================
  const renderSectionC3 = () => {
    // Configuración de columnas para C3 (Total 269mm)
    // Col 1: SOCIEDAD (24mm)
    // Col 2: RAZÓN SOCIAL (51mm)
    // Col 3: IVA IMPORTACIONES (38mm)
    // Col 4: IVA REDENCIÓN MONEDEROS (40mm)
    // Col 5: SALDO A FAVOR (38mm)
    // Col 6: TOTAL MOV. CONCILIACIÓN (40mm)
    // Col 7: DIFERENCIA (38mm)
    const c3Col = {
      socCenterX: marginX + 12,
      razonLeftX: marginX + 25,
      ivaImpRightX: marginX + 24 + 51 + 36, // marginX + 111
      monedRightX: marginX + 24 + 51 + 38 + 38, // marginX + 151
      saldoRightX: marginX + 24 + 51 + 38 + 40 + 36, // marginX + 189
      movRightX: marginX + 24 + 51 + 38 + 40 + 38 + 38, // marginX + 229
      difRightX: marginX + 24 + 51 + 38 + 40 + 38 + 40 + 36, // marginX + 267
    };

    const rowsPerPage = 17;
    const totalPagesForC3 = Math.ceil(c3Rows.length / rowsPerPage);

    for (let pIndex = 0; pIndex < totalPagesForC3; pIndex++) {
      if (mode === 'complete' || pIndex > 0) {
        pdf.addPage();
      }

      drawPageHeader(`3. Movimientos en conciliación (Parte ${pIndex + 1} de ${totalPagesForC3})`);

      // Título de la sección
      const titleY = 30.5;
      const c3Title = '3. MOVIMIENTOS EN CONCILIACIÓN';
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(11.5);
      pdf.setTextColor(138, 24, 91);
      pdf.text(c3Title, marginX, titleY);
      const c3TitleW = pdf.getTextWidth(c3Title);
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(9.5);
      pdf.setTextColor(100, 116, 139);
      pdf.text(`•  ${c3Rows.length} sociedades evaluadas  •  Periodo: ${periodLabel}`, marginX + c3TitleW + 4, titleY);

      const tableStartY = 34;
      const headerH = 11.5;

      // Encabezado
      pdf.setFillColor(138, 24, 91);
      pdf.rect(marginX, tableStartY, contentWidth, headerH, 'F');
      pdf.setFillColor(232, 108, 29);
      pdf.rect(marginX, tableStartY + headerH, contentWidth, 0.8, 'F');

      drawTableHeaderCell(['SOCIEDAD'], c3Col.socCenterX, tableStartY, headerH, 'center', 8.2);
      drawTableHeaderCell(['RAZÓN SOCIAL'], c3Col.razonLeftX, tableStartY, headerH, 'left', 8.5);
      drawTableHeaderCell(['IVA', 'IMPORTACIONES'], c3Col.ivaImpRightX, tableStartY, headerH, 'right', 8);
      drawTableHeaderCell(['IVA REDENCIÓN', 'MONEDEROS'], c3Col.monedRightX, tableStartY, headerH, 'right', 8);
      drawTableHeaderCell(['SALDO', 'A FAVOR'], c3Col.saldoRightX, tableStartY, headerH, 'right', 8);
      drawTableHeaderCell(['TOTAL MOVIMIENTOS', 'EN CONCILIACIÓN'], c3Col.movRightX, tableStartY, headerH, 'right', 7.8);
      drawTableHeaderCell(['DIFERENCIA', 'POR CONCILIAR'], c3Col.difRightX, tableStartY, headerH, 'right', 8);

      let currentY = tableStartY + headerH + 0.8;
      const rowH = 8.4;

      const pageRows = c3Rows.slice(pIndex * rowsPerPage, (pIndex + 1) * rowsPerPage);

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

        const rY = currentY + 5.8;

        // Sociedad
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(9.5);
        pdf.setTextColor(138, 24, 91);
        pdf.text(row.sociedad, c3Col.socCenterX, rY, { align: 'center' });

        // Razón Social
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(9);
        pdf.setTextColor(15, 23, 42);
        const razonTruncated = pdf.splitTextToSize(row.razonSocial, 48)[0] || row.razonSocial;
        pdf.text(razonTruncated, c3Col.razonLeftX, rY);

        // Celdas monetarias
        renderMoneyCell(row.ivaImportaciones, c3Col.ivaImpRightX, rY, 9.5);
        renderMoneyCell(row.ivaRedencionMonederos, c3Col.monedRightX, rY, 9.5);
        renderMoneyCell(row.saldoAFavor, c3Col.saldoRightX, rY, 9.5);
        renderMoneyCell(row.movimientosConciliacion, c3Col.movRightX, rY, 9.5);
        renderMoneyCell(row.diferenciaReal, c3Col.difRightX, rY, 9.5);

        currentY += rowH;
      });

      // Si es la última página de C3, renderizar Totales
      if (pIndex === totalPagesForC3 - 1) {
        const totH = 10.5;
        pdf.setFillColor(150, 0, 77);
        pdf.rect(marginX, currentY, contentWidth, totH, 'F');
        pdf.setDrawColor(115, 0, 58);
        pdf.setLineWidth(0.6);
        pdf.line(marginX, currentY, marginX + contentWidth, currentY);

        const totY = currentY + 7.0;
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(10);
        pdf.setTextColor(254, 215, 226);
        pdf.text('TOTAL', c3Col.socCenterX, totY, { align: 'center' });
        pdf.text(`${c3Rows.length} SOCIEDADES`, c3Col.razonLeftX, totY);

        renderMoneyCell(c3Total.ivaImportaciones, c3Col.ivaImpRightX, totY, 10, [254, 215, 226]);
        renderMoneyCell(c3Total.ivaRedencionMonederos, c3Col.monedRightX, totY, 10, [254, 215, 226]);
        renderMoneyCell(c3Total.saldoAFavor, c3Col.saldoRightX, totY, 10, [254, 215, 226]);
        renderMoneyCell(c3Total.movimientosConciliacion, c3Col.movRightX, totY, 10, [254, 215, 226]);

        const difTotal = formatCurrencyValue(c3Total.diferenciaReal, unit);
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(10);
        if (difTotal.isNegative) {
          pdf.setTextColor(254, 205, 211);
        } else {
          pdf.setTextColor(255, 255, 255);
        }
        pdf.text(difTotal.formatted, c3Col.difRightX, totY, { align: 'right' });
      }
    }
  };

  // Ejecutar el modo solicitado
  if (mode === 'complete') {
    renderSectionC1();
    renderSectionC2();
    renderSectionC3();
  } else if (mode === 'c1') {
    renderSectionC1();
  } else if (mode === 'c2') {
    renderSectionC2();
  } else if (mode === 'c3') {
    renderSectionC3();
  }

  // Numeración de páginas en todas las hojas generadas
  const totalPages = pdf.getNumberOfPages();
  for (let i = 1; i <= totalPages; i++) {
    pdf.setPage(i);
    drawPageFooter(i, String(totalPages));
  }

  // Guardar archivo
  const defaultName =
    mode === 'complete'
      ? 'Liverpool_KPI_IVA_Reporte_Completo_1_2_3'
      : mode === 'c1'
      ? 'Liverpool_KPI_IVA_1_Detalle_por_Contralor'
      : mode === 'c2'
      ? 'Liverpool_KPI_IVA_2_Detalle_por_Sociedad'
      : 'Liverpool_KPI_IVA_3_Movimientos_Conciliacion';

  const safeFilename = `${(filename || defaultName).replace(/[^a-zA-Z0-9_-]/g, '_')}_${unit}.pdf`;
  pdf.save(safeFilename);
}
