import { jsPDF } from 'jspdf';
import { 
  CARTERA_CREDITO_ROWS_9_MESES, 
  MatrizCreditoRow9Meses, 
  MesKey,
  PeriodoData,
} from '../data/carteraCredito9MesesData';
import { formatCurrencyValue, CurrencyUnit } from './currencyFormatters';
import { 
  CARTERA_CREDITO_KPIS_POR_MES,
  CarteraPeriodMode 
} from '../components/CarteraCreditoMatriz';

export interface ExportCarteraCreditoPdfOptions {
  period?: CarteraPeriodMode;
  year?: string;
  unit?: CurrencyUnit;
  responsable?: string;
  area?: string;
  filename?: string;
}

/**
 * Generador nativo vectorial PDF para:
 * KPI CARTERA DE CRÉDITO — CONCILIACIÓN SISTEMA DE CRÉDITO VS CONTABILIDAD (SAP)
 *
 * Características:
 * - 100% Vectorial con jsPDF (cero html2canvas, cero errores de renderizado).
 * - Soporte para unidades 'exactos' o 'miles'.
 * - Respeta formato oficial Liverpool (#8A185B Rosa Mexicano, #E86C1D Naranja, #96004D Vino).
 * - Cifras negativas en rojo con paréntesis.
 * - Sin textos de notas o definiciones operativas (tabla limpia ejecutiva para Dirección).
 * - Modo mes específico (desglose completo por canales) y modo acumulado multi-mes.
 */
export function exportCarteraCreditoPdf(options: ExportCarteraCreditoPdfOptions = {}): void {
  const {
    period = 'septiembre',
    year = 'Todos los Años',
    unit = 'exactos',
    responsable = 'MIGUEL PUEBLA',
    area = 'NEGOCIOS FINANCIEROS',
    filename = 'Liverpool_KPI_Cartera_Credito_Direccion',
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

  const activeMonthKey: MesKey = (period !== 'todos' && period in CARTERA_CREDITO_KPIS_POR_MES)
    ? (period as MesKey)
    : 'septiembre';

  const activeKpi = CARTERA_CREDITO_KPIS_POR_MES[activeMonthKey] ?? 2.0;

  const monthLabels: Record<string, string> = {
    enero: 'ENERO',
    febrero: 'FEBRERO',
    marzo: 'MARZO',
    abril: 'ABRIL',
    mayo: 'MAYO',
    junio: 'JUNIO',
    julio: 'JULIO',
    agosto: 'AGOSTO',
    septiembre: 'SEPTIEMBRE',
    todos: 'TODOS LOS PERIODOS (ACUMULADO)',
  };

  const periodDisplayName = period === 'todos' 
    ? 'Acumulado Enero - Septiembre 2024' 
    : `${monthLabels[period] || 'SEPTIEMBRE'} 2024`;

  const unitLabel = unit === 'miles' ? 'Miles de pesos (K MXN)' : 'Pesos exactos ($ MXN)';

  // ---------------------------------------------------------------------------
  // Helper: Encabezado Corporativo de Página
  // ---------------------------------------------------------------------------
  const drawPageHeader = (subtitle: string) => {
    // Fondo superior guinda (#8A185B)
    pdf.setFillColor(138, 24, 91);
    pdf.rect(0, 0, pageWidth, 23, 'F');

    // Acento naranja (#E86C1D)
    pdf.setFillColor(232, 108, 29);
    pdf.rect(0, 23, pageWidth, 1.5, 'F');

    // Textos de marca institucional
    pdf.setTextColor(255, 255, 255);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(13);
    pdf.text('EL PUERTO DE LIVERPOOL', pageWidth / 2, 6.8, { align: 'center' });

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(7.5);
    pdf.setTextColor(254, 215, 226);
    pdf.text(
      'DIRECCIÓN DE CONTROL INTERNO Y AUDITORÍA • CONTRALORÍA GENERAL',
      pageWidth / 2,
      11.5,
      { align: 'center' }
    );

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10);
    pdf.setTextColor(255, 255, 255);
    pdf.text(
      'KPI CARTERA DE CRÉDITO — SISTEMA DE CRÉDITO VS CONTABILIDAD (SAP)',
      pageWidth / 2,
      17.5,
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
    pdf.text(periodDisplayName.toUpperCase(), marginX, 14);

    // Metadata derecha
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(6.5);
    pdf.setTextColor(254, 215, 226);
    pdf.text('UNIDAD MONETARIA:', pageWidth - marginX, 8, { align: 'right' });
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(8.5);
    pdf.setTextColor(254, 240, 138); // Amarillo oro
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
    pdf.text(`Emitido: ${fechaEmision} • ${subtitle}`, pageWidth - marginX, 20, { align: 'right' });
  };

  // ---------------------------------------------------------------------------
  // Helper: Ficha Técnica Superior
  // ---------------------------------------------------------------------------
  const drawFichaTecnica = (startY: number) => {
    const fichaH = 13.5;
    pdf.setFillColor(253, 242, 247);
    pdf.setDrawColor(244, 199, 222);
    pdf.roundedRect(marginX, startY, contentWidth, fichaH, 2, 2, 'FD');

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(7);
    pdf.setTextColor(100, 116, 139);
    pdf.text('ÁREA:', marginX + 4, startY + 5.2);
    pdf.setTextColor(150, 0, 77);
    pdf.text(area, marginX + 16, startY + 5.2);

    pdf.setTextColor(100, 116, 139);
    pdf.text('RESPONSABLE:', marginX + 58, startY + 5.2);
    pdf.setTextColor(15, 23, 42);
    pdf.text(responsable, marginX + 80, startY + 5.2);

    pdf.setTextColor(100, 116, 139);
    pdf.text('SOCIEDAD:', marginX + 115, startY + 5.2);
    pdf.setTextColor(15, 23, 42);
    pdf.text('110- DISTRIBUIDORA LIVERPOOL, SA DE CV', marginX + 132, startY + 5.2);

    pdf.setTextColor(100, 116, 139);
    pdf.text('KPI GLOBAL:', marginX + 210, startY + 5.2);
    pdf.setTextColor(217, 119, 6); // Ámbar 2.0
    pdf.text(`${activeKpi.toFixed(1)} • EN SEGUIMIENTO (META: 3.0)`, marginX + 228, startY + 5.2);

    // Línea 2
    pdf.setTextColor(100, 116, 139);
    pdf.text('DESCRIPCIÓN:', marginX + 4, startY + 10.2);
    pdf.setTextColor(51, 65, 85);
    pdf.text(
      'Conciliación integral de Cartera de Crédito: Saldo Sistema de Crédito vs Saldo Contabilidad SAP por Canales y Cuentas',
      marginX + 25,
      startY + 10.2
    );

    pdf.setTextColor(100, 116, 139);
    pdf.text('UMBRAL TOLERANCIA:', marginX + 185, startY + 10.2);
    pdf.setTextColor(180, 83, 9);
    pdf.text('5.0% (-$16,463,628)', marginX + 220, startY + 10.2);
  };

  // ---------------------------------------------------------------------------
  // Helper: Celda numérica formateada (Pesos o Miles)
  // ---------------------------------------------------------------------------
  const renderMoneyCell = (
    val: number | string | null | undefined,
    x: number,
    y: number,
    fontSize = 7.2,
    isBold = false
  ) => {
    pdf.setFont('helvetica', isBold ? 'bold' : 'normal');
    pdf.setFontSize(fontSize);

    const res = formatCurrencyValue(val, unit, {
      decimals: 0,
      showDashForZero: true,
    });

    if (res.formatted === '-' || res.formatted === '') {
      pdf.setTextColor(148, 163, 184);
      pdf.text(res.formatted || '-', x, y, { align: 'right' });
      return;
    }

    if (res.isNegative) {
      pdf.setTextColor(220, 38, 38); // Rojo corporativo
    } else {
      pdf.setTextColor(15, 23, 42); // Gris oscuro
    }

    pdf.text(res.formatted, x, y, { align: 'right' });
  };

  // ===========================================================================
  // PÁGINA 1: DESGLOSE DETALLADO POR CANALES (Mes Activo o Seleccionado)
  // Sin la columna de definiciones textuales (distribución completa 269mm)
  // ===========================================================================
  drawPageHeader(`Detalle de Canales • ${monthLabels[activeMonthKey] || 'SEPTIEMBRE'}`);
  drawFichaTecnica(27.5);

  // Columnas para desglose de canales (Total 269mm exactos sin columna de comentarios):
  // Col 0: CONCEPTO / RUBRO (71mm) -> Amplio y claro para todos los nombres de renglón
  // Col 1: CRÉDITO LIVERPOOL (Soc 110, Cta 11490009) (33mm)
  // Col 2: VISA LIVERPOOL (Soc 111, Cta 11490008,12) (33mm)
  // Col 3: VISA SBB (Soc 111, Cta 11490010) (31mm)
  // Col 4: CRÉDITO SBB (Soc 114, Cta 11490011) (31mm)
  // Col 5: MINIPAGOS (Soc 114, Cta 11490014) (31mm)
  // Col 6: TOTAL SISTEMA (39mm)
  // Suma: 71 + 33 + 33 + 31 + 31 + 31 + 39 = 269mm
  const colChannel = {
    conceptoX: marginX + 3,
    livRightX: marginX + 71 + 31, // marginX + 102
    visaLivRightX: marginX + 71 + 33 + 31, // marginX + 135
    visaSbbRightX: marginX + 71 + 33 * 2 + 29, // marginX + 166
    credSbbRightX: marginX + 71 + 33 * 2 + 31 + 29, // marginX + 197
    miniRightX: marginX + 71 + 33 * 2 + 31 * 2 + 29, // marginX + 228
    totalRightX: marginX + 71 + 33 * 2 + 31 * 3 + 37, // marginX + 267
  };

  const tableStartY = 47.5;
  const headerL1H = 5.5;
  const headerL2H = 4.5;
  const headerL3H = 4.5;
  const totalHeaderH = headerL1H + headerL2H + headerL3H; // 14.5mm

  // Fondo Header L1
  pdf.setFillColor(138, 24, 91);
  pdf.rect(marginX, tableStartY, contentWidth, headerL1H, 'F');

  // Fondo Header L2
  pdf.setFillColor(125, 26, 86);
  pdf.rect(marginX, tableStartY + headerL1H, contentWidth, headerL2H, 'F');

  // Fondo Header L3
  pdf.setFillColor(157, 0, 80);
  pdf.rect(marginX, tableStartY + headerL1H + headerL2H, contentWidth, headerL3H, 'F');

  // Acento naranja inferior
  pdf.setFillColor(232, 108, 29);
  pdf.rect(marginX, tableStartY + totalHeaderH, contentWidth, 0.8, 'F');

  // Textos Header
  pdf.setTextColor(255, 255, 255);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7.5);
  pdf.text('CONCEPTO / RUBRO', colChannel.conceptoX, tableStartY + 9);

  // L1 Canales
  pdf.setFontSize(7);
  pdf.text('CRÉDITO LIVERPOOL', colChannel.livRightX, tableStartY + 4, { align: 'right' });
  pdf.text('VISA LIVERPOOL', colChannel.visaLivRightX, tableStartY + 4, { align: 'right' });
  pdf.text('VISA SBB', colChannel.visaSbbRightX, tableStartY + 4, { align: 'right' });
  pdf.text('CRÉDITO SBB', colChannel.credSbbRightX, tableStartY + 4, { align: 'right' });
  pdf.text('MINIPAGOS', colChannel.miniRightX, tableStartY + 4, { align: 'right' });
  pdf.text('TOTAL SISTEMA', colChannel.totalRightX, tableStartY + 4, { align: 'right' });

  // L2 Sociedades
  pdf.setFontSize(6.2);
  pdf.setTextColor(254, 215, 226);
  pdf.text('SOC 110', colChannel.livRightX, tableStartY + headerL1H + 3.2, { align: 'right' });
  pdf.text('SOC 111', colChannel.visaLivRightX, tableStartY + headerL1H + 3.2, { align: 'right' });
  pdf.text('SOC 111', colChannel.visaSbbRightX, tableStartY + headerL1H + 3.2, { align: 'right' });
  pdf.text('SOC 114', colChannel.credSbbRightX, tableStartY + headerL1H + 3.2, { align: 'right' });
  pdf.text('SOC 114', colChannel.miniRightX, tableStartY + headerL1H + 3.2, { align: 'right' });
  pdf.text('CONSOLIDADO', colChannel.totalRightX, tableStartY + headerL1H + 3.2, { align: 'right' });

  // L3 Cuentas
  pdf.setFontSize(5.8);
  pdf.setTextColor(254, 240, 138);
  pdf.text('CTA 11490009', colChannel.livRightX, tableStartY + headerL1H + headerL2H + 3.2, { align: 'right' });
  pdf.text('11490008, 12', colChannel.visaLivRightX, tableStartY + headerL1H + headerL2H + 3.2, { align: 'right' });
  pdf.text('CTA 11490010', colChannel.visaSbbRightX, tableStartY + headerL1H + headerL2H + 3.2, { align: 'right' });
  pdf.text('CTA 11490011', colChannel.credSbbRightX, tableStartY + headerL1H + headerL2H + 3.2, { align: 'right' });
  pdf.text('CTA 11490014', colChannel.miniRightX, tableStartY + headerL1H + headerL2H + 3.2, { align: 'right' });
  pdf.text('TOTAL CUENTAS', colChannel.totalRightX, tableStartY + headerL1H + headerL2H + 3.2, { align: 'right' });

  let currentY = tableStartY + totalHeaderH + 0.8;
  const rowHeight = 7.5;

  CARTERA_CREDITO_ROWS_9_MESES.forEach((row, idx) => {
    const isDetail = row.rowType === 'detail';
    const isHighlight = row.rowType === 'sistema_credito' || row.rowType === 'partidas_header' || row.rowType === 'total_sistema' || row.rowType === 'saldo_sap';
    const isDiferencia = row.rowType === 'diferencia';

    // Fondo de fila
    if (isHighlight) {
      pdf.setFillColor(253, 242, 247);
      pdf.rect(marginX, currentY, contentWidth, rowHeight, 'F');
    } else if (idx % 2 === 1) {
      pdf.setFillColor(250, 250, 252);
      pdf.rect(marginX, currentY, contentWidth, rowHeight, 'F');
    } else {
      pdf.setFillColor(255, 255, 255);
      pdf.rect(marginX, currentY, contentWidth, rowHeight, 'F');
    }

    // Columna Total destacada con fondo rosa suave
    pdf.setFillColor(254, 235, 243);
    pdf.rect(marginX + 71 + 33 * 2 + 31 * 3, currentY, 39, rowHeight, 'F');

    // Línea separadora
    pdf.setDrawColor(241, 224, 232);
    pdf.setLineWidth(0.2);
    pdf.line(marginX, currentY + rowHeight, marginX + contentWidth, currentY + rowHeight);

    if (isDiferencia) {
      pdf.setDrawColor(15, 23, 42);
      pdf.setLineWidth(0.6);
      pdf.line(marginX, currentY + rowHeight - 0.2, marginX + contentWidth, currentY + rowHeight - 0.2);
      pdf.line(marginX, currentY + rowHeight + 0.5, marginX + contentWidth, currentY + rowHeight + 0.5);
    }

    const rY = currentY + 4.9;

    // Concepto
    pdf.setFont('helvetica', isDetail ? 'normal' : 'bold');
    pdf.setFontSize(isDetail ? 6.8 : 7.2);
    pdf.setTextColor(isHighlight ? 138 : 30, isHighlight ? 24 : 41, isHighlight ? 91 : 59);

    const conceptoText = isDetail ? `  • ${row.concepto}` : row.concepto;
    const truncatedConcepto = pdf.splitTextToSize(conceptoText, 69)[0] || conceptoText;
    pdf.text(truncatedConcepto, colChannel.conceptoX, rY);

    // Valores por canal
    const pData: PeriodoData = row.periods[activeMonthKey] || {
      creditoLiverpool: null,
      visaLiverpool: null,
      visaSbb: null,
      creditoSbb: null,
      minipagos: null,
      total: null,
    };

    renderMoneyCell(pData.creditoLiverpool, colChannel.livRightX, rY, 7, !isDetail);
    renderMoneyCell(pData.visaLiverpool, colChannel.visaLivRightX, rY, 7, !isDetail);
    renderMoneyCell(pData.visaSbb, colChannel.visaSbbRightX, rY, 7, !isDetail);
    renderMoneyCell(pData.creditoSbb, colChannel.credSbbRightX, rY, 7, !isDetail);
    renderMoneyCell(pData.minipagos, colChannel.miniRightX, rY, 7, !isDetail);
    renderMoneyCell(pData.total, colChannel.totalRightX, rY, 7.3, true);

    currentY += rowHeight;
  });

  // Tarjeta inferior de Determinación de KPI (y = currentY + 4)
  const kpiBoxY = currentY + 3.5;
  const kpiBoxH = 14;
  pdf.setFillColor(254, 243, 199); // Ámbar suave
  pdf.setDrawColor(245, 158, 11);
  pdf.roundedRect(marginX, kpiBoxY, contentWidth, kpiBoxH, 2, 2, 'FD');

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8.5);
  pdf.setTextColor(146, 64, 14);
  pdf.text('DETERMINACIÓN FINAL DEL KPI CARTERA DE CRÉDITO', marginX + 5, kpiBoxY + 5.5);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(7);
  pdf.setTextColor(120, 53, 15);
  pdf.text(
    `Promedio acumulado a 2024: $15,679,646  •  Umbral 5%: 5.0%  •  Umbral Definido: -$16,463,628  •  Partidas en Conciliación: -$14,168,584`,
    marginX + 5,
    kpiBoxY + 10.5
  );

  // Badge KPI Calificación
  pdf.setFillColor(239, 169, 0);
  pdf.roundedRect(pageWidth - marginX - 48, kpiBoxY + 2.5, 44, 9, 1.5, 1.5, 'F');
  pdf.setTextColor(15, 23, 42);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(8);
  pdf.text(`KPI: ${activeKpi.toFixed(1)} • EN SEGUIMIENTO`, pageWidth - marginX - 26, kpiBoxY + 8, {
    align: 'center',
  });

  // ===========================================================================
  // PÁGINA 2: MATRIZ MULTI-MES CONSOLIDADA (Enero a Septiembre)
  // Sin columna de definiciones textuales (distribución completa 269mm)
  // ===========================================================================
  pdf.addPage();
  drawPageHeader('Matriz Consolidada Multi-Mes • Enero a Septiembre');
  drawFichaTecnica(27.5);

  const title2Y = 44.5;
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(9);
  pdf.setTextColor(138, 24, 91);
  pdf.text('HISTÓRICO Y EVOLUCIÓN MENSUAL DE TOTALES (ENERO A SEPTIEMBRE 2024)', marginX, title2Y);

  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(7.5);
  pdf.setTextColor(100, 116, 139);
  pdf.text(`•  Total de 9 meses evaluados  •  Unidad: ${unitLabel}`, marginX + 130, title2Y);

  // Columnas para 9 meses (Total 269mm exactos sin columna de comentarios):
  // Concepto: 62mm
  // 9 meses x 20mm = 180mm
  // Total Acumulado: 27mm
  // Suma: 62 + 180 + 27 = 269mm
  const mesesKeys: { key: MesKey; label: string }[] = [
    { key: 'enero', label: 'ENE' },
    { key: 'febrero', label: 'FEB' },
    { key: 'marzo', label: 'MAR' },
    { key: 'abril', label: 'ABR' },
    { key: 'mayo', label: 'MAY' },
    { key: 'junio', label: 'JUN' },
    { key: 'julio', label: 'JUL' },
    { key: 'agosto', label: 'AGO' },
    { key: 'septiembre', label: 'SEP' },
  ];

  const colMulti = {
    conceptoX: marginX + 3,
    monthWidth: 20,
    startMonthX: marginX + 62,
    totalAcumRightX: marginX + 62 + 20 * 9 + 25, // marginX + 267
  };

  const table2StartY = 47.5;
  const header2H = 9;

  pdf.setFillColor(138, 24, 91);
  pdf.rect(marginX, table2StartY, contentWidth, header2H, 'F');
  pdf.setFillColor(232, 108, 29);
  pdf.rect(marginX, table2StartY + header2H, contentWidth, 0.8, 'F');

  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(7.5);
  pdf.setTextColor(255, 255, 255);
  const th2Y = table2StartY + 5.8;

  pdf.text('CONCEPTO / RUBRO', colMulti.conceptoX, th2Y);

  mesesKeys.forEach((m, idx) => {
    const mRightX = colMulti.startMonthX + idx * colMulti.monthWidth + colMulti.monthWidth - 2;
    pdf.text(m.label, mRightX, th2Y, { align: 'right' });
  });

  pdf.text('TOTAL ACUM.', colMulti.totalAcumRightX, th2Y, { align: 'right' });

  let current2Y = table2StartY + header2H + 0.8;
  const row2Height = 7.5;

  CARTERA_CREDITO_ROWS_9_MESES.forEach((row, idx) => {
    const isDetail = row.rowType === 'detail';
    const isHighlight = row.rowType === 'sistema_credito' || row.rowType === 'partidas_header' || row.rowType === 'total_sistema' || row.rowType === 'saldo_sap';
    const isDiferencia = row.rowType === 'diferencia';

    if (isHighlight) {
      pdf.setFillColor(253, 242, 247);
      pdf.rect(marginX, current2Y, contentWidth, row2Height, 'F');
    } else if (idx % 2 === 1) {
      pdf.setFillColor(250, 250, 252);
      pdf.rect(marginX, current2Y, contentWidth, row2Height, 'F');
    } else {
      pdf.setFillColor(255, 255, 255);
      pdf.rect(marginX, current2Y, contentWidth, row2Height, 'F');
    }

    // Columna Total Acumulado destacada
    pdf.setFillColor(254, 235, 243);
    pdf.rect(colMulti.startMonthX + colMulti.monthWidth * 9, current2Y, 27, row2Height, 'F');

    pdf.setDrawColor(241, 224, 232);
    pdf.setLineWidth(0.2);
    pdf.line(marginX, current2Y + row2Height, marginX + contentWidth, current2Y + row2Height);

    if (isDiferencia) {
      pdf.setDrawColor(15, 23, 42);
      pdf.setLineWidth(0.6);
      pdf.line(marginX, current2Y + row2Height - 0.2, marginX + contentWidth, current2Y + row2Height - 0.2);
      pdf.line(marginX, current2Y + row2Height + 0.5, marginX + contentWidth, current2Y + row2Height + 0.5);
    }

    const r2Y = current2Y + 4.9;

    // Concepto
    pdf.setFont('helvetica', isDetail ? 'normal' : 'bold');
    pdf.setFontSize(isDetail ? 6.8 : 7.2);
    pdf.setTextColor(isHighlight ? 138 : 30, isHighlight ? 24 : 41, isHighlight ? 91 : 59);

    const conceptoText = isDetail ? `  • ${row.concepto}` : row.concepto;
    const truncatedConcepto = pdf.splitTextToSize(conceptoText, 60)[0] || conceptoText;
    pdf.text(truncatedConcepto, colMulti.conceptoX, r2Y);

    // Totales de cada mes y cálculo de suma
    let sumTotal = 0;
    let hasValues = false;

    mesesKeys.forEach((m, mIdx) => {
      const pData: PeriodoData = row.periods[m.key] || {
        creditoLiverpool: null,
        visaLiverpool: null,
        visaSbb: null,
        creditoSbb: null,
        minipagos: null,
        total: null,
      };
      const mRightX = colMulti.startMonthX + mIdx * colMulti.monthWidth + colMulti.monthWidth - 2;
      renderMoneyCell(pData.total, mRightX, r2Y, 6.8, !isDetail);

      if (typeof pData.total === 'number') {
        sumTotal += pData.total;
        hasValues = true;
      }
    });

    // Total Acumulado en la última columna
    renderMoneyCell(hasValues ? sumTotal : null, colMulti.totalAcumRightX, r2Y, 7, true);

    current2Y += row2Height;
  });

  // Pie de página oficial
  const footerY = pageHeight - 8;
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(6.5);
  pdf.setTextColor(148, 163, 184);
  pdf.text(
    'El Puerto de Liverpool • Sistema de Conciliaciones Contables y Auditoría Interna • Reporte Corporativo Oficial para Dirección',
    pageWidth / 2,
    footerY,
    { align: 'center' }
  );

  // Descarga directa e inmediata del archivo PDF
  pdf.save(`${filename}_${unit}.pdf`);
}
