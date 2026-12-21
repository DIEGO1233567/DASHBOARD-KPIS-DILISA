import { jsPDF } from 'jspdf';
import * as htmlToImage from 'html-to-image';

export interface PdfExportOptions {
  mode: 'full' | 'tablero1' | 'tablero2';
  periodLabel: string;
  onProgress?: (progressText: string) => void;
}

interface CaptureResult {
  dataUrl: string;
  width: number;
  height: number;
  theadTop?: number;
  theadHeight?: number;
  rowBottoms?: number[];
}

/**
 * Loads an image from a data URL to get natural dimensions
 */
function loadImage(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('No se pudo procesar la imagen renderizada'));
    img.src = dataUrl;
  });
}

/**
 * Expands an element to its full scrollWidth so that all columns (from Soc to Bitácora)
 * are rendered completely without horizontal or vertical clipping.
 */
async function captureElementWithFullWidth(
  element: HTMLElement,
  minWidth = 2400
): Promise<CaptureResult> {
  const table = element.querySelector('table');
  const tableScrollWidth = table ? table.scrollWidth : 0;
  // Ensure the width is large enough to contain all 13 columns comfortably
  const targetWidth = Math.max(element.scrollWidth, element.offsetWidth, tableScrollWidth, minWidth);

  // Save original styles to restore in finally block
  const originalWidth = element.style.width;
  const originalMinWidth = element.style.minWidth;
  const originalMaxWidth = element.style.maxWidth;

  const overflowContainers = Array.from(
    element.querySelectorAll<HTMLElement>('.overflow-auto, .overflow-x-auto, [class*="max-h-"]')
  );
  const originalOverflowStyles = overflowContainers.map((c) => ({
    width: c.style.width,
    minWidth: c.style.minWidth,
    overflow: c.style.overflow,
    maxHeight: c.style.maxHeight,
  }));

  const stickyCells = Array.from(element.querySelectorAll<HTMLElement>('.sticky'));

  try {
    // 1. Expand root element
    element.style.width = `${targetWidth}px`;
    element.style.minWidth = `${targetWidth}px`;
    element.style.maxWidth = 'none';

    // 2. Expand all inner scroll containers to full width & height
    overflowContainers.forEach((c) => {
      c.style.width = `${targetWidth}px`;
      c.style.minWidth = `${targetWidth}px`;
      c.style.overflow = 'visible';
      c.style.maxHeight = 'none';
    });

    if (table) {
      table.style.width = '100%';
      table.style.minWidth = '100%';
    }

    // 3. Make sticky headers and columns static so they don't drift or overlap rows during capture
    stickyCells.forEach((c) => {
      c.style.position = 'static';
    });

    // Short tick for browser layout engine to reflow all columns
    await new Promise((resolve) => setTimeout(resolve, 100));

    const measuredHeight = element.scrollHeight;
    const elementRect = element.getBoundingClientRect();

    // Locate the thead and row bottoms to cleanly repeat the table header across pages
    const thead = element.querySelector('thead');
    let theadTop: number | undefined;
    let theadHeight: number | undefined;

    if (thead) {
      const theadRect = thead.getBoundingClientRect();
      theadTop = Math.max(0, theadRect.top - elementRect.top);
      theadHeight = theadRect.height;
    }

    const rows = Array.from(element.querySelectorAll<HTMLElement>('tbody tr, tfoot tr'));
    const rowBottoms = rows
      .map((r) => {
        const rect = r.getBoundingClientRect();
        return Math.max(0, rect.bottom - elementRect.top);
      })
      .filter((b) => b > 0);

    const dataUrl = await htmlToImage.toPng(element, {
      width: targetWidth,
      height: measuredHeight,
      backgroundColor: '#FAF6F8',
      pixelRatio: 2, // 2x high resolution for crisp text and numbers
      skipFonts: true, // prevents CORS font fetch issues
      cacheBust: true,
      filter: (node) => {
        if (node instanceof HTMLElement) {
          if (node.classList.contains('no-pdf') || node.classList.contains('no-print')) {
            return false;
          }
        }
        return true;
      },
    });

    return {
      dataUrl,
      width: targetWidth,
      height: measuredHeight,
      theadTop,
      theadHeight,
      rowBottoms,
    };
  } finally {
    // 4. Guaranteed restoration of all DOM styles
    element.style.width = originalWidth;
    element.style.minWidth = originalMinWidth;
    element.style.maxWidth = originalMaxWidth;

    overflowContainers.forEach((c, idx) => {
      c.style.width = originalOverflowStyles[idx].width;
      c.style.minWidth = originalOverflowStyles[idx].minWidth;
      c.style.overflow = originalOverflowStyles[idx].overflow;
      c.style.maxHeight = originalOverflowStyles[idx].maxHeight;
    });

    stickyCells.forEach((c) => {
      c.style.position = '';
    });
  }
}

/**
 * Draws the Liverpool corporate header on a PDF page
 */
function drawCorporateHeader(doc: jsPDF, pageNum: number, periodLabel: string) {
  const pageWidth = doc.internal.pageSize.getWidth();

  // Top magenta band (#8A185B)
  doc.setFillColor(138, 24, 91);
  doc.rect(0, 0, pageWidth, 11, 'F');

  // Orange accent thin bar (#E86C1D)
  doc.setFillColor(232, 108, 29);
  doc.rect(0, 11, pageWidth, 1.2, 'F');

  // Corporate Title
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('EL PUERTO DE LIVERPOOL • CONCILIACIÓN IMSS, SAR E INFONAVIT', 8, 7.5);

  // Period and Date Badge
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(
    `PERIODO: ${periodLabel.toUpperCase()} • FECHA: ${new Date().toLocaleDateString('es-MX')}`,
    pageWidth - 8,
    7.5,
    { align: 'right' }
  );
}

/**
 * Draws the Liverpool corporate footer on a PDF page
 */
function drawCorporateFooter(doc: jsPDF, pageNum: number, totalPages: number) {
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  // Separator line
  doc.setDrawColor(218, 215, 220);
  doc.setLineWidth(0.3);
  doc.line(8, pageHeight - 9, pageWidth - 8, pageHeight - 9);

  // Confidential notice
  doc.setTextColor(100, 116, 139);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.text(
    'DOCUMENTO INSTITUCIONAL CONFIDENCIAL • DIRECCIÓN DE AUDITORÍA Y CONTROL INTERNO LIVERPOOL',
    8,
    pageHeight - 4.5
  );

  // Page numbering
  doc.setFont('helvetica', 'bold');
  doc.text(`Página ${pageNum} de ${totalPages}`, pageWidth - 8, pageHeight - 4.5, { align: 'right' });
}

/**
 * Adds an image containing all table columns to the PDF, scaling its full width
 * to fit exactly inside the page margins (usableWidth = 285mm).
 * Slices vertically if the table height exceeds the page height.
 */
async function addFullWidthImageToPdf(
  doc: jsPDF,
  capture: CaptureResult,
  isFirstPage: boolean
): Promise<void> {
  const img = await loadImage(capture.dataUrl);

  const pageWidth = doc.internal.pageSize.getWidth(); // 297mm
  const pageHeight = doc.internal.pageSize.getHeight(); // 210mm

  const marginTop = 14; // Space below header
  const marginBottom = 11; // Space above footer
  const marginX = 6; // 6mm margins on left and right

  const usableWidth = pageWidth - marginX * 2; // 285mm
  const usableHeight = pageHeight - (marginTop + marginBottom); // 185mm

  const totalHeightMm = (img.naturalHeight * usableWidth) / img.naturalWidth;

  // If table fits on a single landscape page
  if (totalHeightMm <= usableHeight) {
    if (!isFirstPage) {
      doc.addPage();
    }
    doc.addImage(capture.dataUrl, 'PNG', marginX, marginTop, usableWidth, totalHeightMm, undefined, 'FAST');
    return;
  }

  // Multi-page vertical slicing with full horizontal width preserved on every page
  const scale = img.naturalWidth / capture.width;
  const theadTopPx = capture.theadTop !== undefined ? Math.round(capture.theadTop * scale) : 0;
  const theadHeightPx = capture.theadHeight !== undefined ? Math.round(capture.theadHeight * scale) : 0;
  const scaledRowBottoms = capture.rowBottoms ? capture.rowBottoms.map((b) => Math.round(b * scale)) : [];

  const maxPageHeightPx = Math.floor((usableHeight * img.naturalWidth) / usableWidth);
  let yOffsetPx = 0;
  let pageIndex = 0;

  while (yOffsetPx < img.naturalHeight) {
    if (!isFirstPage || pageIndex > 0) {
      doc.addPage();
    }

    if (pageIndex === 0) {
      // First page includes original title banner and the thead naturally
      let sliceHeightPx = maxPageHeightPx;
      if (scaledRowBottoms.length > 0) {
        const minHeightToInclude = theadTopPx + theadHeightPx;
        const validBottoms = scaledRowBottoms.filter(
          (b) => b <= maxPageHeightPx && b > minHeightToInclude
        );
        if (validBottoms.length > 0) {
          sliceHeightPx = validBottoms[validBottoms.length - 1];
        }
      }
      sliceHeightPx = Math.min(sliceHeightPx, img.naturalHeight - yOffsetPx);
      if (sliceHeightPx <= 0) {
        sliceHeightPx = Math.min(maxPageHeightPx, img.naturalHeight - yOffsetPx);
      }

      const sliceCanvas = document.createElement('canvas');
      sliceCanvas.width = img.naturalWidth;
      sliceCanvas.height = sliceHeightPx;

      const ctx = sliceCanvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#FAF6F8';
        ctx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
        ctx.drawImage(
          img,
          0,
          0,
          img.naturalWidth,
          sliceHeightPx,
          0,
          0,
          img.naturalWidth,
          sliceHeightPx
        );
      }

      const sliceDataUrl = sliceCanvas.toDataURL('image/png');
      const sliceHeightMm = (sliceHeightPx * usableWidth) / img.naturalWidth;

      doc.addImage(sliceDataUrl, 'PNG', marginX, marginTop, usableWidth, sliceHeightMm, undefined, 'FAST');

      yOffsetPx += sliceHeightPx;
      pageIndex++;
    } else {
      // Continuation pages: repeat the table thead at the top, then continue rows below it
      const availableForRowsPx = maxPageHeightPx - theadHeightPx;
      let rowsSliceHeightPx = Math.min(availableForRowsPx, img.naturalHeight - yOffsetPx);

      if (scaledRowBottoms.length > 0 && yOffsetPx + availableForRowsPx < img.naturalHeight) {
        const validBottoms = scaledRowBottoms.filter(
          (b) => b <= yOffsetPx + availableForRowsPx && b > yOffsetPx
        );
        if (validBottoms.length > 0) {
          rowsSliceHeightPx = validBottoms[validBottoms.length - 1] - yOffsetPx;
        }
      }

      if (rowsSliceHeightPx <= 0) {
        rowsSliceHeightPx = Math.min(availableForRowsPx, img.naturalHeight - yOffsetPx);
      }
      if (rowsSliceHeightPx <= 0) break;

      const totalCanvasHeightPx = theadHeightPx + rowsSliceHeightPx;
      const sliceCanvas = document.createElement('canvas');
      sliceCanvas.width = img.naturalWidth;
      sliceCanvas.height = totalCanvasHeightPx;

      const ctx = sliceCanvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = '#FAF6F8';
        ctx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);

        // 1. Draw repeated table header at the very top of the page
        if (theadHeightPx > 0) {
          ctx.drawImage(
            img,
            0,
            theadTopPx,
            img.naturalWidth,
            theadHeightPx,
            0,
            0,
            img.naturalWidth,
            theadHeightPx
          );
        }

        // 2. Draw continuation rows right below the repeated header
        ctx.drawImage(
          img,
          0,
          yOffsetPx,
          img.naturalWidth,
          rowsSliceHeightPx,
          0,
          theadHeightPx,
          img.naturalWidth,
          rowsSliceHeightPx
        );
      }

      const sliceDataUrl = sliceCanvas.toDataURL('image/png');
      const sliceHeightMm = (totalCanvasHeightPx * usableWidth) / img.naturalWidth;

      doc.addImage(sliceDataUrl, 'PNG', marginX, marginTop, usableWidth, sliceHeightMm, undefined, 'FAST');

      yOffsetPx += rowsSliceHeightPx;
      pageIndex++;
    }
  }
}

/**
 * Main export function: captures complete tables with all columns and adjusts them
 * to the printable PDF width.
 */
export async function generateDashboardPdf({
  mode,
  periodLabel,
  onProgress,
}: PdfExportOptions): Promise<void> {
  const doc = new jsPDF({
    orientation: 'landscape',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  const progress = (msg: string) => {
    if (onProgress) onProgress(msg);
  };

  progress('Preparando reporte con todas las columnas ajustadas...');
  document.body.classList.add('pdf-capture-active');

  try {
    await new Promise((resolve) => setTimeout(resolve, 100));

    if (mode === 'tablero1') {
      const t1 = document.getElementById('tablero1');
      if (!t1) throw new Error('No se encontró el Tablero 1');

      progress('Renderizando Tablero 1 por Contralor (todas las columnas)...');
      const capture1 = await captureElementWithFullWidth(t1, 1850);

      progress('Compilando página PDF ajustada...');
      await addFullWidthImageToPdf(doc, capture1, true);
    } else if (mode === 'tablero2') {
      const t2 = document.getElementById('tablero2');
      if (!t2) throw new Error('No se encontró el Tablero 2');

      progress('Renderizando Matriz de Sociedades (columnas financieras ajustadas)...');
      const capture2 = await captureElementWithFullWidth(t2, 2100);

      progress('Compilando páginas PDF con todas las columnas visibles...');
      await addFullWidthImageToPdf(doc, capture2, true);
    } else {
      // Full Dashboard Mode:
      // Page 1: Indicadores Macro Financieros + Tablero 1 (Contralores)
      // Page 2+: Tablero 2 (Matriz de Sociedades sin columna de Bitácora)
      const macroSection = document.querySelector('section[aria-label="Indicadores Macro Financieros"]') as HTMLElement;
      const t1 = document.getElementById('tablero1');
      const t2 = document.getElementById('tablero2');

      if (!t1 || !t2) throw new Error('No se encontraron las tablas del dashboard');

      progress('Generando Página 1: Resumen Ejecutivo e Indicadores Macro...');
      const capture1 = await captureElementWithFullWidth(t1, 1850);

      const pageWidth = doc.internal.pageSize.getWidth();
      const marginX = 6;
      const usableWidth = pageWidth - marginX * 2; // 285mm

      // If macroSection exists, capture and place at top of Page 1
      if (macroSection) {
        const captureMacro = await captureElementWithFullWidth(macroSection, 1850);
        const macroHeightMm = (captureMacro.height * usableWidth) / captureMacro.width;
        doc.addImage(captureMacro.dataUrl, 'PNG', marginX, 14, usableWidth, macroHeightMm, undefined, 'FAST');

        const t1HeightMm = (capture1.height * usableWidth) / capture1.width;
        const t1PosY = 14 + macroHeightMm + 4;
        doc.addImage(capture1.dataUrl, 'PNG', marginX, t1PosY, usableWidth, t1HeightMm, undefined, 'FAST');
      } else {
        await addFullWidthImageToPdf(doc, capture1, true);
      }

      progress('Generando Página 2+: Matriz Completa de Sociedades...');
      const capture2 = await captureElementWithFullWidth(t2, 2100);
      await addFullWidthImageToPdf(doc, capture2, false);
    }

    // Apply corporate header and footer with total page count across all pages
    const totalPages = doc.getNumberOfPages();
    for (let i = 1; i <= totalPages; i++) {
      doc.setPage(i);
      drawCorporateHeader(doc, i, periodLabel);
      drawCorporateFooter(doc, i, totalPages);
    }

    progress('¡Descargando archivo PDF ajustado!');
    const safePeriod = periodLabel.replace(/[^a-zA-Z0-9]/g, '_');
    doc.save(`Conciliacion_IMSS_Liverpool_${safePeriod}.pdf`);
  } finally {
    document.body.classList.remove('pdf-capture-active');
  }
}
