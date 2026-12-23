import jpeg from 'jpeg-js';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';

export const TARGET_DPI = 150;
// US Letter at 150 DPI: 8.5in x 150 = 1275px, 11in x 150 = 1650px
export const MAX_PAGE_PX_WIDTH = 1275;
export const MAX_PAGE_PX_HEIGHT = 1650;
export const GRAYSCALE_JPEG_QUALITY = 72;

export function isJpegBuffer(buf: Buffer): boolean {
  return buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
}

export function isPdfBuffer(buf: Buffer): boolean {
  return buf.length >= 5 && buf.subarray(0, 5).toString('ascii') === '%PDF-';
}

/**
 * Decodes a JPEG, downscales it to fit within a 150 DPI US Letter bounding box
 * (never upscaling small images), converts every pixel to greyscale luminance,
 * and re-encodes as a compressed JPEG.
 */
export function compressJpgToGreyscale150Dpi(jpgBuf: Buffer): {
  jpegBuffer: Buffer;
  widthPx: number;
  heightPx: number;
} {
  const decoded = jpeg.decode(jpgBuf, { useTArray: true, formatAsRGBA: true });
  const srcW = decoded.width;
  const srcH = decoded.height;
  const src = decoded.data;

  const isLandscape = srcW > srcH;
  const maxW = isLandscape ? MAX_PAGE_PX_HEIGHT : MAX_PAGE_PX_WIDTH;
  const maxH = isLandscape ? MAX_PAGE_PX_WIDTH : MAX_PAGE_PX_HEIGHT;
  const scale = Math.min(1, maxW / srcW, maxH / srcH);

  const dstW = Math.max(1, Math.round(srcW * scale));
  const dstH = Math.max(1, Math.round(srcH * scale));
  const dst = new Uint8Array(dstW * dstH * 4);

  if (scale >= 0.9999) {
    for (let i = 0; i < srcW * srcH * 4; i += 4) {
      const y = Math.round(0.299 * src[i] + 0.587 * src[i + 1] + 0.114 * src[i + 2]);
      dst[i] = y;
      dst[i + 1] = y;
      dst[i + 2] = y;
      dst[i + 3] = 255;
    }
  } else {
    // Area-averaged downsampling + greyscale luminance conversion
    const xRatio = srcW / dstW;
    const yRatio = srcH / dstH;
    for (let dy = 0; dy < dstH; dy++) {
      const sy0 = Math.floor(dy * yRatio);
      const sy1 = Math.min(srcH, Math.max(sy0 + 1, Math.ceil((dy + 1) * yRatio)));
      for (let dx = 0; dx < dstW; dx++) {
        const sx0 = Math.floor(dx * xRatio);
        const sx1 = Math.min(srcW, Math.max(sx0 + 1, Math.ceil((dx + 1) * xRatio)));
        let sum = 0;
        let count = 0;
        for (let sy = sy0; sy < sy1; sy++) {
          const rowOff = sy * srcW * 4;
          for (let sx = sx0; sx < sx1; sx++) {
            const idx = rowOff + sx * 4;
            sum += 0.299 * src[idx] + 0.587 * src[idx + 1] + 0.114 * src[idx + 2];
            count++;
          }
        }
        const y = Math.round(count > 0 ? sum / count : 0);
        const outIdx = (dy * dstW + dx) * 4;
        dst[outIdx] = y;
        dst[outIdx + 1] = y;
        dst[outIdx + 2] = y;
        dst[outIdx + 3] = 255;
      }
    }
  }

  const encoded = jpeg.encode({ data: dst, width: dstW, height: dstH }, GRAYSCALE_JPEG_QUALITY);
  return {
    jpegBuffer: Buffer.from(encoded.data),
    widthPx: dstW,
    heightPx: dstH,
  };
}

/**
 * Converts one or more uploaded PDF/JPEG buffers into a single PDF.
 * Every JPEG is immediately compressed to greyscale at 150 DPI and placed on a
 * page sized to (widthPx / 150) * 72 by (heightPx / 150) * 72 points.
 * A single PDF upload is returned as-is to preserve exact original bytes.
 */
export async function buildPdfFromUploads(
  files: Array<{ filename: string; buffer: Buffer }>
): Promise<{ pdfBuffer: Buffer; convertedCount: number; pageCount: number }> {
  if (files.length === 0) {
    throw new Error('Please choose at least one PDF or JPG file.');
  }

  // Fast path: single PDF preserves exact bytes for first upload
  if (files.length === 1 && isPdfBuffer(files[0].buffer)) {
    let pageCount = 1;
    try {
      const doc = await PDFDocument.load(files[0].buffer, { ignoreEncryption: true });
      pageCount = doc.getPageCount();
    } catch {
      // Minimal stub PDFs still validate on %PDF- header
    }
    return { pdfBuffer: files[0].buffer, convertedCount: 0, pageCount };
  }

  const outPdf = await PDFDocument.create();
  let convertedCount = 0;

  for (const file of files) {
    if (isJpegBuffer(file.buffer)) {
      const { jpegBuffer, widthPx, heightPx } = compressJpgToGreyscale150Dpi(file.buffer);
      const embedded = await outPdf.embedJpg(jpegBuffer);
      const pageWidthPt = (widthPx / TARGET_DPI) * 72;
      const pageHeightPt = (heightPx / TARGET_DPI) * 72;
      const page = outPdf.addPage([pageWidthPt, pageHeightPt]);
      page.drawImage(embedded, {
        x: 0,
        y: 0,
        width: pageWidthPt,
        height: pageHeightPt,
      });
      convertedCount++;
    } else if (isPdfBuffer(file.buffer)) {
      const srcDoc = await PDFDocument.load(file.buffer, { ignoreEncryption: true });
      const copied = await outPdf.copyPages(srcDoc, srcDoc.getPageIndices());
      for (const page of copied) outPdf.addPage(page);
    } else {
      throw new Error(`Unsupported file "${file.filename}". Only PDF (.pdf) and JPG (.jpg, .jpeg) files are allowed.`);
    }
  }

  const bytes = await outPdf.save({ useObjectStreams: true });
  return {
    pdfBuffer: Buffer.from(bytes),
    convertedCount,
    pageCount: outPdf.getPageCount(),
  };
}

/**
 * Appends all pages of `incomingPdf` onto the end of `existingPdf`.
 */
export async function appendPdfBuffers(existingPdf: Buffer, incomingPdf: Buffer): Promise<Buffer> {
  const outPdf = await PDFDocument.create();

  const tryCopyAll = async (buf: Buffer) => {
    const doc = await PDFDocument.load(buf, { ignoreEncryption: true });
    const indices = doc.getPageIndices();
    if (indices.length > 0) {
      const pages = await outPdf.copyPages(doc, indices);
      for (const p of pages) outPdf.addPage(p);
    }
  };

  await tryCopyAll(existingPdf);
  await tryCopyAll(incomingPdf);

  const bytes = await outPdf.save({ useObjectStreams: true });
  return Buffer.from(bytes);
}

export interface SubmissionExportEntry {
  accountNumber: string;
  sectionTitle: string;
  originalFilename: string;
  createdAt: string;
  pdfData: Buffer;
}

/**
 * Merges multiple student/section submissions into a single sequential PDF
 * with a clean divider page before each student's section notes.
 */
export async function mergeSubmissionsToPdf(
  entries: SubmissionExportEntry[],
  coverTitle: string
): Promise<Buffer> {
  const outPdf = await PDFDocument.create();
  const bold = await outPdf.embedFont(StandardFonts.HelveticaBold);
  const regular = await outPdf.embedFont(StandardFonts.Helvetica);

  for (const entry of entries) {
    const divider = outPdf.addPage([612, 792]); // US Letter
    divider.drawRectangle({
      x: 42,
      y: 660,
      width: 528,
      height: 84,
      color: rgb(0.95, 0.96, 0.98),
      borderColor: rgb(0.82, 0.85, 0.9),
      borderWidth: 1,
    });

    divider.drawText(coverTitle.slice(0, 80), {
      x: 58,
      y: 716,
      size: 11,
      font: bold,
      color: rgb(0.18, 0.34, 0.62),
    });
    divider.drawText(`Student #${entry.accountNumber}`, {
      x: 58,
      y: 690,
      size: 18,
      font: bold,
      color: rgb(0.06, 0.09, 0.16),
    });
    divider.drawText(`Section: ${entry.sectionTitle}`.slice(0, 90), {
      x: 58,
      y: 632,
      size: 13,
      font: bold,
      color: rgb(0.12, 0.16, 0.23),
    });
    divider.drawText(`File: ${entry.originalFilename}`.slice(0, 95), {
      x: 58,
      y: 610,
      size: 10,
      font: regular,
      color: rgb(0.35, 0.4, 0.48),
    });
    divider.drawText(`Updated: ${new Date(entry.createdAt).toLocaleString()}`, {
      x: 58,
      y: 592,
      size: 10,
      font: regular,
      color: rgb(0.35, 0.4, 0.48),
    });

    try {
      const srcDoc = await PDFDocument.load(entry.pdfData, { ignoreEncryption: true });
      const indices = srcDoc.getPageIndices();
      if (indices.length > 0) {
        const copied = await outPdf.copyPages(srcDoc, indices);
        for (const p of copied) outPdf.addPage(p);
      } else {
        divider.drawText('(Uploaded PDF contained 0 embedded pages.)', {
          x: 58,
          y: 560,
          size: 10,
          font: regular,
          color: rgb(0.55, 0.25, 0.25),
        });
      }
    } catch {
      divider.drawText('(Could not parse pages from this uploaded PDF file.)', {
        x: 58,
        y: 560,
        size: 10,
        font: regular,
        color: rgb(0.55, 0.25, 0.25),
      });
    }
  }

  const bytes = await outPdf.save({ useObjectStreams: true });
  return Buffer.from(bytes);
}
