import { jsPDF } from 'jspdf';
import html2canvas from 'html2canvas';

export interface PdfExportOptions {
  elementId?: string;
  element?: HTMLElement | null;
  title: string;
  kpiSubtitle?: string;
  periodo?: string;
  unit: 'exactos' | 'miles';
  filename?: string;
  orientation?: 'landscape' | 'portrait';
}

/**
 * Utility to generate an executive-grade PDF for Liverpool Dirección.
 * - Formats perfectly centered header with Liverpool institutional colors (#8A185B, #E86C1D)
 * - Highlights current currency unit ('Pesos exactos' or 'Miles de pesos')
 * - Automatically expands horizontal scroll containers so wide matrices aren't clipped
 * - Multi-page pagination with running header and footer ("Página X de Y")
 * - Direct download without opening blocked popups (iFrame safe)
 */
export async function exportKpiToPdf(options: PdfExportOptions): Promise<void> {
  const {
    elementId,
    element: propElement,
    title,
    kpiSubtitle,
    periodo = 'Agosto - Septiembre 2024 / Acumulado',
    unit,
    filename,
    orientation = 'landscape',
  } = options;

  const targetElement = propElement || (elementId ? document.getElementById(elementId) : null);

  if (!targetElement) {
    console.error(`[pdfExport] Element not found: ${elementId}`);
    throw new Error(`No se encontró el elemento para exportar a PDF.`);
  }

  // 1. Identify all overflow containers to temporarily expand them
  const overflowElements: { el: HTMLElement; prevOverflow: string; prevWidth: string; prevMaxWidth: string }[] = [];
  const scrollContainers = targetElement.querySelectorAll<HTMLElement>('.overflow-x-auto, [class*="overflow-x"]');
  
  scrollContainers.forEach((el) => {
    overflowElements.push({
      el,
      prevOverflow: el.style.overflow,
      prevWidth: el.style.width,
      prevMaxWidth: el.style.maxWidth,
    });
    el.style.overflow = 'visible';
    el.style.width = 'auto';
    el.style.maxWidth = 'none';
  });

  const prevTargetOverflow = targetElement.style.overflow;
  targetElement.style.overflow = 'visible';

  try {
    // 2. Render canvas using html2canvas
    const canvas = await html2canvas(targetElement, {
      scale: 1.5, // 1.5x gives high resolution while remaining well within browser canvas limits
      useCORS: true,
      allowTaint: false,
      logging: false,
      backgroundColor: '#ffffff',
      onclone: (clonedDoc) => {
        // Strip out any <img> tags inside the clone to completely eliminate canvas tainting
        const images = clonedDoc.querySelectorAll('img');
        images.forEach((img) => {
          img.remove();
        });

        // Ensure buttons and navigation are hidden in clone
        const buttons = clonedDoc.querySelectorAll('button');
        buttons.forEach((btn) => {
          const txt = (btn.textContent || '').trim().toLowerCase();
          if (
            txt.includes('volver al índice') ||
            txt.includes('pdf') ||
            txt.includes('cambiar') ||
            txt.includes('restablecer') ||
            txt.includes('clic para ver') ||
            txt.includes('subir imagen')
          ) {
            btn.style.display = 'none';
          }
        });
      },
      ignoreElements: (el) => {
        if (el.classList.contains('no-print') || el.hasAttribute('data-pdf-ignore')) {
          return true;
        }
        if (el.classList.contains('z-50') && el.classList.contains('absolute')) {
          return true;
        }
        if (el.tagName === 'BUTTON') {
          const txt = (el.textContent || '').trim().toLowerCase();
          if (
            txt.includes('volver al índice') ||
            txt.includes('pdf') ||
            txt.includes('cambiar') ||
            txt.includes('restablecer') ||
            txt.includes('clic para ver') ||
            txt.includes('subir imagen')
          ) {
            return true;
          }
        }
        if (el.tagName === 'INPUT' && (el as HTMLInputElement).type === 'file') {
          return true;
        }
        return false;
      },
    });

    if (!canvas || canvas.width === 0 || canvas.height === 0) {
      throw new Error('El lienzo capturado tiene dimensiones inválidas.');
    }

    // 3. Setup jsPDF Document (A4 Landscape: 297mm x 210mm)
    const pdf = new jsPDF({
      orientation,
      unit: 'mm',
      format: 'a4',
      compress: true,
    });

    const pageWidth = orientation === 'landscape' ? 297 : 210;
    const pageHeight = orientation === 'landscape' ? 210 : 297;

    const marginX = 10; // 10mm left/right margin
    const marginTop = 34; // 34mm header height on each page
    const marginBottom = 12; // 12mm footer margin
    const contentWidth = pageWidth - marginX * 2;
    const maxContentHeightPerPage = pageHeight - marginTop - marginBottom;

    // Convert canvas pixels to mm in PDF
    const imgWidth = contentWidth;
    const imgHeight = (canvas.height * imgWidth) / canvas.width;

    // Helper to draw executive Liverpool header on a page
    const drawHeader = (pageNum: number, totalPages: number) => {
      // Top header bar background (#8A185B - Rosa Mexicano Institucional)
      pdf.setFillColor(138, 24, 91);
      pdf.rect(0, 0, pageWidth, 25, 'F');

      // Accent orange line (#E86C1D - Liverpool Orange)
      pdf.setFillColor(232, 108, 29);
      pdf.rect(0, 25, pageWidth, 1.5, 'F');

      // Centered Top company branding
      pdf.setTextColor(255, 255, 255);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(14);
      pdf.text('EL PUERTO DE LIVERPOOL', pageWidth / 2, 8.5, { align: 'center' });

      // Centered KPI Title
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(10.5);
      pdf.setTextColor(255, 255, 255);
      const kpiFullTitle = kpiSubtitle ? `${title} — ${kpiSubtitle}` : title;
      pdf.text(kpiFullTitle.toUpperCase(), pageWidth / 2, 17, { align: 'center' });

      // Left-side metadata: Period
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(7.5);
      pdf.setTextColor(254, 215, 226);
      pdf.text('PERIODO EVALUADO:', marginX, 9);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(8.5);
      pdf.setTextColor(255, 255, 255);
      pdf.text(periodo, marginX, 15);

      // Right-side metadata badge: Currency Unit (Highlighted in Gold/Amber)
      const unitLabel = unit === 'miles' ? 'Miles de pesos (K MXN)' : 'Pesos exactos ($ MXN)';
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(7.5);
      pdf.setTextColor(254, 215, 226);
      pdf.text('UNIDAD MONETARIA:', pageWidth - marginX, 9, { align: 'right' });
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(9);
      pdf.setTextColor(254, 240, 138); // light amber/gold
      pdf.text(unitLabel.toUpperCase(), pageWidth - marginX, 15, { align: 'right' });

      const fecha = new Date().toLocaleDateString('es-MX', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(7);
      pdf.setTextColor(241, 245, 249);
      pdf.text(`Emitido: ${fecha}`, pageWidth - marginX, 21, { align: 'right' });

      // Centered sub-bar indicator
      pdf.setFont('helvetica', 'italic');
      pdf.setFontSize(7);
      pdf.setTextColor(140, 30, 80);
      pdf.text('DOCUMENTO EJECUTIVO DE CONTROL Y EVALUACIÓN PARA DIRECCIÓN', pageWidth / 2, 30, { align: 'center' });

      // Footer
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(7);
      pdf.setTextColor(100, 116, 139);
      pdf.text(
        'CONFIDENCIAL • EL PUERTO DE LIVERPOOL Y SUBSIDIARIAS • USO EXCLUSIVO PARA DIRECCIÓN',
        marginX,
        pageHeight - 5
      );
      pdf.setFont('helvetica', 'bold');
      pdf.text(`Página ${pageNum} de ${totalPages}`, pageWidth - marginX, pageHeight - 5, { align: 'right' });
    };

    // 4. Output logic: Single-page or multi-page
    if (imgHeight <= maxContentHeightPerPage) {
      // Content fits comfortably on one page
      pdf.addImage(canvas, 'JPEG', marginX, marginTop, contentWidth, imgHeight, undefined, 'FAST');
      drawHeader(1, 1);
    } else {
      // Multi-page pagination
      const pxPageHeight = (maxContentHeightPerPage * canvas.width) / contentWidth;
      const rawPageCount = Math.ceil(canvas.height / pxPageHeight);
      const pageCount = Math.max(1, rawPageCount);

      const pageCanvas = document.createElement('canvas');
      const pageCtx = pageCanvas.getContext('2d');

      for (let page = 0; page < pageCount; page++) {
        const sY = Math.floor(page * pxPageHeight);
        const sHeight = Math.floor(Math.min(pxPageHeight, canvas.height - sY));

        if (sHeight <= 0) break;

        if (page > 0) {
          pdf.addPage();
        }

        pageCanvas.width = canvas.width;
        pageCanvas.height = sHeight;

        if (pageCtx) {
          pageCtx.fillStyle = '#ffffff';
          pageCtx.fillRect(0, 0, pageCanvas.width, pageCanvas.height);
          pageCtx.drawImage(
            canvas,
            0,
            sY,
            canvas.width,
            sHeight,
            0,
            0,
            canvas.width,
            sHeight
          );
        }

        const sliceHeightMm = (sHeight * contentWidth) / canvas.width;
        pdf.addImage(pageCanvas, 'JPEG', marginX, marginTop, contentWidth, sliceHeightMm, undefined, 'FAST');
        drawHeader(page + 1, pageCount);
      }
    }

    // 5. Generate safe filename and trigger download
    const safeName = (filename || `Liverpool_${title.replace(/[^a-zA-Z0-9]/g, '_')}_${unit}`) + '.pdf';
    pdf.save(safeName);
  } finally {
    // 6. Restore original styles
    targetElement.style.overflow = prevTargetOverflow;
    overflowElements.forEach(({ el, prevOverflow, prevWidth, prevMaxWidth }) => {
      el.style.overflow = prevOverflow;
      el.style.width = prevWidth;
      el.style.maxWidth = prevMaxWidth;
    });
  }
}
