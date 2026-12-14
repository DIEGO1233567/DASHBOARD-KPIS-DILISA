import { jsPDF } from 'jspdf';
import { VariacionPeriodoBlock } from '../data/concIngMercaderiasData';
import { formatCurrencyValue, CurrencyUnit } from './currencyFormatters';
import { getKpiSemaforo } from './kpiFormatters';

export interface ExportMercaderiasMatrixOptions {
  blocks: VariacionPeriodoBlock[];
  unit: CurrencyUnit;
  area: string;
  responsable: string;
  sociedad: string;
  anioLabel: string;
  periodoLabel: string;
  filename?: string;
}

/**
 * Generador nativo en vector PDF para la matriz:
 * CONCILIACIÓN MERCADERIAS PDM-BW-CO-ECC
 *
 * Características:
 * - 100% Vectorial con jsPDF (cero dependencias de html2canvas o capturas DOM).
 * - Garantiza descarga inmediata sin errores de renderizado en navegadores o iFrames.
 * - Formato institucional Liverpool (Guinda #8A185B, Naranja #E86C1D, Vino #96004D).
 * - Cifras negativas en rojo entre paréntesis.
 * - Semáforos de KPI con fondo y color institucional.
 * - Soporte total para unidad 'exactos' o 'miles'.
 */
export function exportMercaderiasMatrixPdf(options: ExportMercaderiasMatrixOptions): void {
  const {
    blocks,
    unit,
    area,
    responsable,
    sociedad,
    anioLabel,
    periodoLabel,
    filename = 'Liverpool_Conciliacion_Mercaderias_PDM_BW_CO_ECC',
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
  const marginX = 16;
  const contentWidth = pageWidth - marginX * 2; // 265mm

  // 1. Encabezado Corporativo Liverpool (y = 0 a 24.5mm)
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
  pdf.setFontSize(10.5);
  pdf.setTextColor(255, 255, 255);
  pdf.text('CONCILIACIÓN MERCADERIAS PDM-BW-CO-ECC', pageWidth / 2, 18, { align: 'center' });

  // Metadatos a la izquierda del encabezado
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(6.5);
  pdf.setTextColor(254, 215, 226);
  pdf.text('PERIODO EVALUADO:', marginX, 8);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8);
  pdf.setTextColor(255, 255, 255);
  pdf.text(periodoLabel, marginX, 14);

  // Metadatos a la derecha del encabezado
  const unitLabel = unit === 'miles' ? 'Miles de pesos (K MXN)' : 'Pesos exactos ($ MXN)';
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(6.5);
  pdf.setTextColor(254, 215, 226);
  pdf.text('UNIDAD MONETARIA:', pageWidth - marginX, 8, { align: 'right' });
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.5);
  pdf.setTextColor(254, 240, 138); // Amarillo/Oro
  pdf.text(unitLabel.toUpperCase(), pageWidth - marginX, 14, { align: 'right' });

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

  // 2. Ficha Técnica Superior (y = 28 a 43mm)
  const fichaY = 28;
  const fichaHeight = 15;
  pdf.setFillColor(253, 242, 247); // Rosa muy tenue #FDF2F7
  pdf.setDrawColor(244, 199, 222); // Borde rosa suave
  pdf.roundedRect(marginX, fichaY, contentWidth, fichaHeight, 2.5, 2.5, 'FD');

  // Ficha técnica renglón 1
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7.5);
  pdf.setTextColor(100, 116, 139);
  pdf.text('ÁREA:', marginX + 4, fichaY + 6);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.5);
  pdf.setTextColor(150, 0, 77); // #96004D
  pdf.text(area.toUpperCase(), marginX + 16, fichaY + 6);

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7.5);
  pdf.setTextColor(100, 116, 139);
  pdf.text('RESPONSABLE:', marginX + 92, fichaY + 6);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.5);
  pdf.setTextColor(15, 23, 42);
  pdf.text(responsable.toUpperCase(), marginX + 118, fichaY + 6);

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7.5);
  pdf.setTextColor(100, 116, 139);
  pdf.text('SOCIEDAD:', marginX + 176, fichaY + 6);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.5);
  pdf.setTextColor(15, 23, 42);
  pdf.text(sociedad, marginX + 195, fichaY + 6);

  // Ficha técnica renglón 2: Filtros aplicados
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7);
  pdf.setTextColor(100, 116, 139);
  pdf.text('FILTROS APLICADOS:', marginX + 4, fichaY + 12);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7.5);
  pdf.setTextColor(51, 65, 85);
  pdf.text(
    `Año: ${anioLabel}   •   Periodo: ${periodoLabel}   •   Matriz Oficial PDM-BW-CO-ECC`,
    marginX + 36,
    fichaY + 12
  );

  // 3. Título de Sección y conteo de cruces (y = 48mm)
  const crucesCount = blocks.reduce((acc, b) => acc + b.rows.length, 0);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9.5);
  pdf.setTextColor(138, 24, 91);
  pdf.text('CONCILIACIÓN MERCADERIAS PDM-BW-CO-ECC', marginX, 48.5);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8);
  pdf.setTextColor(100, 116, 139);
  pdf.text(`•  ${crucesCount} cruces evaluados`, marginX + 86, 48.5);

  // 4. Configuración de Columnas de la Matriz (Ancho total 265mm)
  // Col 1: VARIACIONES (47mm)
  // Col 2: PDM (39mm)
  // Col 3: ECC (39mm)
  // Col 4: BW (39mm)
  // Col 5: CO (39mm)
  // Col 6: DIFERENCIAS (41mm)
  // Col 7: KPI (21mm)
  const colX = {
    varLeft: marginX + 3,
    pdmRight: marginX + 47 + 37, // 100
    eccRight: marginX + 47 + 39 + 37, // 139
    bwRight: marginX + 47 + 39 * 2 + 37, // 178
    coRight: marginX + 47 + 39 * 3 + 37, // 217
    difRight: marginX + 47 + 39 * 4 + 39, // 258
    kpiCenter: marginX + 47 + 39 * 4 + 41 + 10.5, // 269.5
  };

  const tableStartY = 52;
  const headerHeight = 9.5;

  // Fondo de Encabezado de la Tabla (#8A185B)
  pdf.setFillColor(138, 24, 91);
  pdf.roundedRect(marginX, tableStartY, contentWidth, headerHeight, 1.5, 1.5, 'F');
  // Ajuste de esquinas inferiores rectas
  pdf.rect(marginX, tableStartY + headerHeight - 2, contentWidth, 2, 'F');

  // Línea acento naranja bajo el encabezado de la tabla
  pdf.setFillColor(232, 108, 29);
  pdf.rect(marginX, tableStartY + headerHeight, contentWidth, 0.8, 'F');

  // Textos del Encabezado de la Tabla
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.5);
  pdf.setTextColor(255, 255, 255);
  const headerTextY = tableStartY + 6.3;

  pdf.text('VARIACIONES', colX.varLeft, headerTextY);
  pdf.text('PDM', colX.pdmRight, headerTextY, { align: 'right' });
  pdf.text('ECC', colX.eccRight, headerTextY, { align: 'right' });
  pdf.text('BW', colX.bwRight, headerTextY, { align: 'right' });
  pdf.text('CO', colX.coRight, headerTextY, { align: 'right' });
  pdf.text('DIFERENCIAS', colX.difRight, headerTextY, { align: 'right' });
  pdf.text('KPI', colX.kpiCenter, headerTextY, { align: 'center' });

  // 5. Renglones de Datos
  let currentY = tableStartY + headerHeight + 0.8;
  const rowHeight = 9.2;

  blocks.forEach((block) => {
    block.rows.forEach((row, idx) => {
      // Alternancia suave de fondo
      if (idx % 2 === 1) {
        pdf.setFillColor(254, 248, 251); // Fondo rosa tenue
        pdf.rect(marginX, currentY, contentWidth, rowHeight, 'F');
      } else {
        pdf.setFillColor(255, 255, 255);
        pdf.rect(marginX, currentY, contentWidth, rowHeight, 'F');
      }

      // Línea divisoria inferior de renglón
      pdf.setDrawColor(241, 224, 232);
      pdf.setLineWidth(0.2);
      pdf.line(marginX, currentY + rowHeight, marginX + contentWidth, currentY + rowHeight);

      const textY = currentY + 6.1;

      // VARIACIONES
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(8);
      pdf.setTextColor(15, 23, 42);
      pdf.text(row.variacion, colX.varLeft, textY);

      // Helper para renderizar números
      const renderNumberCell = (
        rawVal: string | number | undefined,
        alignRightX: number,
        forceRed: boolean = false
      ) => {
        if (!rawVal || rawVal === '-' || rawVal === '') {
          pdf.setFont('helvetica', 'normal');
          pdf.setFontSize(8);
          pdf.setTextColor(148, 163, 184);
          pdf.text('-', alignRightX, textY, { align: 'right' });
          return;
        }

        const { formatted, isNegative } = formatCurrencyValue(rawVal, unit, { decimals: 0 });
        const isRed = isNegative || forceRed;

        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(8);
        if (isRed) {
          pdf.setTextColor(220, 38, 38); // Rojo #DC2626
        } else {
          pdf.setTextColor(30, 41, 59); // Slate oscuro
        }
        pdf.text(formatted, alignRightX, textY, { align: 'right' });
      };

      // PDM
      renderNumberCell(row.ventaPdm, colX.pdmRight);

      // ECC
      renderNumberCell(row.ventaEcc, colX.eccRight);

      // BW (respeta color rojo si aplica, ej. Q2/Q3)
      renderNumberCell(row.ventaBw, colX.bwRight, Boolean(row.bwIsRed));

      // CO
      renderNumberCell(row.ventaCo, colX.coRight);

      // DIFERENCIAS
      renderNumberCell(row.difVentas, colX.difRight);

      // KPI Badge semáforo
      const semaforo = getKpiSemaforo(row.kpi);
      const badgeW = 14;
      const badgeH = 5.6;
      const badgeX = colX.kpiCenter - badgeW / 2;
      const badgeY = currentY + (rowHeight - badgeH) / 2;

      if (semaforo.tier === 'green') {
        pdf.setFillColor(234, 247, 237); // #eaf7ed
        pdf.setDrawColor(167, 243, 208);
      } else if (semaforo.tier === 'amber') {
        pdf.setFillColor(254, 249, 231); // #fef9e7
        pdf.setDrawColor(253, 230, 138);
      } else {
        pdf.setFillColor(253, 242, 244); // #fdf2f4
        pdf.setDrawColor(254, 205, 211);
      }

      pdf.roundedRect(badgeX, badgeY, badgeW, badgeH, 1.2, 1.2, 'FD');

      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(8);
      if (semaforo.tier === 'green') {
        pdf.setTextColor(19, 115, 51); // #137333
      } else if (semaforo.tier === 'amber') {
        pdf.setTextColor(180, 83, 9); // #b45309
      } else {
        pdf.setTextColor(192, 0, 0); // #c00000
      }
      pdf.text(semaforo.formatted, colX.kpiCenter, badgeY + 4.1, { align: 'center' });

      currentY += rowHeight;
    });

    // 6. Renglón de Totales (#96004D)
    const totalesHeight = 11;
    pdf.setFillColor(150, 0, 77); // #96004D
    pdf.roundedRect(marginX, currentY, contentWidth, totalesHeight, 1.5, 1.5, 'F');
    // Borde superior obscuro para destacar
    pdf.setDrawColor(115, 0, 58); // #73003A
    pdf.setLineWidth(0.6);
    pdf.line(marginX, currentY, marginX + contentWidth, currentY);

    const totalesTextY = currentY + 7.2;

    // TOTALES
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8.5);
    pdf.setTextColor(254, 215, 226); // Rosa pálido
    pdf.text(block.totales.variacion.toUpperCase(), colX.varLeft, totalesTextY);

    // Totales PDM
    const totPdm = formatCurrencyValue(block.totales.ventaPdm, unit, { decimals: 0 });
    pdf.text(totPdm.formatted, colX.pdmRight, totalesTextY, { align: 'right' });

    // Totales ECC
    const totEcc = formatCurrencyValue(block.totales.ventaEcc, unit, { decimals: 0 });
    pdf.text(totEcc.formatted, colX.eccRight, totalesTextY, { align: 'right' });

    // Totales BW
    const totBw = formatCurrencyValue(block.totales.ventaBw, unit, { decimals: 0 });
    pdf.text(totBw.formatted, colX.bwRight, totalesTextY, { align: 'right' });

    // Totales CO
    const totCo = formatCurrencyValue(block.totales.ventaCo, unit, { decimals: 0 });
    pdf.text(totCo.formatted, colX.coRight, totalesTextY, { align: 'right' });

    // Totales DIFERENCIAS
    const totDif = formatCurrencyValue(block.totales.difVentas, unit);
    if (totDif.isNegative) {
      pdf.setTextColor(254, 205, 211); // Rosa pálido/rojo destacado sobre guinda
    } else {
      pdf.setTextColor(255, 255, 255);
    }
    pdf.setFontSize(9);
    pdf.text(totDif.formatted, colX.difRight, totalesTextY, { align: 'right' });

    // Totales KPI
    const semaforoTot = getKpiSemaforo(block.totales.kpi);
    const badgeTotW = 15;
    const badgeTotH = 6.2;
    const badgeTotX = colX.kpiCenter - badgeTotW / 2;
    const badgeTotY = currentY + (totalesHeight - badgeTotH) / 2;

    pdf.setFillColor(234, 247, 237); // Verde menta suave
    pdf.setDrawColor(167, 243, 208);
    pdf.roundedRect(badgeTotX, badgeTotY, badgeTotW, badgeTotH, 1.4, 1.4, 'FD');

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(9);
    pdf.setTextColor(19, 115, 51);
    pdf.text(semaforoTot.formatted, colX.kpiCenter, badgeTotY + 4.5, { align: 'center' });

    currentY += totalesHeight;
  });

  // 7. Pie de Página Ejecutivo
  const footerY = 198;
  pdf.setDrawColor(226, 232, 240);
  pdf.setLineWidth(0.4);
  pdf.line(marginX, footerY, marginX + contentWidth, footerY);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(7);
  pdf.setTextColor(100, 116, 139);
  pdf.text(
    'CONFIDENCIAL • EL PUERTO DE LIVERPOOL Y SUBSIDIARIAS • USO EXCLUSIVO PARA DIRECCIÓN',
    marginX,
    footerY + 5
  );

  pdf.setFont('helvetica', 'bold');
  pdf.text('Página 1 de 1', pageWidth - marginX, footerY + 5, { align: 'right' });

  // Guardar archivo
  const safeFilename = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;
  pdf.save(safeFilename);
}
