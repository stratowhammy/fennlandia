// @vitest-environment node
import zlib from 'node:zlib';
import jpeg from 'jpeg-js';
import { PDFArray, PDFDocument, PDFName, PDFRawStream, StandardFonts, degrees } from 'pdf-lib';
import { afterAll, describe, expect, it } from 'vitest';
import { estimateLineAxis, rotateRgbaClockwise, terminateOcrWorkers } from '../../server/ocrTools';
import {
  buildPdfFromUploads,
  compressJpgToGreyscale150Dpi,
  readJpegExifOrientation,
  rotatePdfPagesClockwise,
} from '../../server/pdfTools';

// Compact 5x7 bitmap font for uppercase letters needed in OCR tests (zero native deps)
const FONT_5X7: Record<string, string[]> = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  C: ['01111', '10000', '10000', '10000', '10000', '10000', '01111'],
  D: ['11110', '10001', '10001', '10001', '10001', '10001', '11110'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
  K: ['10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
};

function renderBitmapTextRgba(lines: string[], scale = 6): { data: Uint8Array; width: number; height: number } {
  const charW = 5;
  const charH = 7;
  const charGap = 2;
  const lineGap = 6;
  const padX = 50;
  const padY = 50;

  const maxChars = Math.max(...lines.map((l) => l.length));
  const width = padX * 2 + maxChars * (charW + charGap) * scale;
  const height = padY * 2 + lines.length * (charH + lineGap) * scale;
  const data = new Uint8Array(width * height * 4);
  data.fill(255); // solid white background

  lines.forEach((line, lineIdx) => {
    const baseY = padY + lineIdx * (charH + lineGap) * scale;
    for (let ci = 0; ci < line.length; ci++) {
      const glyph = FONT_5X7[line[ci]] ?? FONT_5X7[' '];
      const baseX = padX + ci * (charW + charGap) * scale;
      for (let gy = 0; gy < charH; gy++) {
        for (let gx = 0; gx < charW; gx++) {
          if (glyph[gy][gx] !== '1') continue;
          for (let sy = 0; sy < scale; sy++) {
            const py = baseY + gy * scale + sy;
            for (let sx = 0; sx < scale; sx++) {
              const px = baseX + gx * scale + sx;
              const idx = (py * width + px) * 4;
              data[idx] = 15;
              data[idx + 1] = 15;
              data[idx + 2] = 15;
              data[idx + 3] = 255;
            }
          }
        }
      }
    }
  });

  return { data, width, height };
}

function injectExifOrientation(jpgBuf: Buffer, orientation: number): Buffer {
  // Build minimal little-endian TIFF/EXIF APP1 segment containing tag 0x0112
  const payload = Buffer.alloc(6 + 8 + 2 + 12 + 4);
  payload.write('Exif\0\0', 0, 'ascii');
  // TIFF header (little-endian)
  payload.write('II', 6, 'ascii');
  payload.writeUInt16LE(0x002a, 8);
  payload.writeUInt32LE(8, 10); // IFD0 offset from TIFF start
  // IFD0: 1 entry
  payload.writeUInt16LE(1, 14);
  // Orientation tag (0x0112), SHORT (3), count 1, value
  payload.writeUInt16LE(0x0112, 16);
  payload.writeUInt16LE(3, 18);
  payload.writeUInt32LE(1, 20);
  payload.writeUInt16LE(orientation, 24);
  payload.writeUInt32LE(0, 28); // next IFD

  const marker = Buffer.alloc(4);
  marker.writeUInt16BE(0xffe1, 0);
  marker.writeUInt16BE(payload.length + 2, 2);

  return Buffer.concat([jpgBuf.subarray(0, 2), marker, payload, jpgBuf.subarray(2)]);
}

function extractPageContentStreamsText(pdfDoc: PDFDocument): string {
  let out = '';
  for (const page of pdfDoc.getPages()) {
    const contents = page.node.get(PDFName.of('Contents'));
    if (!contents) continue;
    const resolved = pdfDoc.context.lookup(contents);
    const streams: PDFRawStream[] = [];
    if (resolved instanceof PDFRawStream) {
      streams.push(resolved);
    } else if (resolved instanceof PDFArray) {
      for (let i = 0; i < resolved.size(); i++) {
        const s = pdfDoc.context.lookup(resolved.get(i));
        if (s instanceof PDFRawStream) streams.push(s);
      }
    }
    for (const s of streams) {
      const raw = Buffer.from(s.contents);
      const filter = s.dict.get(PDFName.of('Filter'));
      const decoded = filter instanceof PDFName && filter.decodeText() === 'FlateDecode' ? zlib.inflateSync(raw) : raw;
      out += decoded.toString('latin1') + '\n';
    }
  }
  return out;
}

describe('OCR & Automatic Upright Orientation for PDF Uploads', () => {
  afterAll(async () => {
    await terminateOcrWorkers();
  });

  it('parses EXIF orientation tags and restores exact upright dimensions & corner pixels', () => {
    // 200x100 asymmetric image: top-left quadrant red, rest white
    const w = 200;
    const h = 100;
    const rgba = new Uint8Array(w * h * 4);
    rgba.fill(255);
    for (let y = 0; y < 40; y++) {
      for (let x = 0; x < 40; x++) {
        const i = (y * w + x) * 4;
        rgba[i] = 220;
        rgba[i + 1] = 0;
        rgba[i + 2] = 0;
      }
    }
    const baseJpg = Buffer.from(jpeg.encode({ data: rgba, width: w, height: h }, 95).data);

    // EXIF Orientation = 6 (rotate 90 CW) -> dimensions swap to 100x200, dark dot moves to top-right
    const exif6 = injectExifOrientation(baseJpg, 6);
    expect(readJpegExifOrientation(exif6)).toBe(6);
    const out6 = compressJpgToGreyscale150Dpi(exif6);
    expect(out6.exifRotated).toBe(true);
    expect(out6.widthPx).toBe(100);
    expect(out6.heightPx).toBe(200);
    const topRightLum6 = out6.rgbaData[(15 * out6.widthPx + (out6.widthPx - 15)) * 4];
    const bottomLeftLum6 = out6.rgbaData[((out6.heightPx - 15) * out6.widthPx + 15) * 4];
    expect(topRightLum6).toBeLessThan(120);
    expect(bottomLeftLum6).toBeGreaterThan(220);

    // EXIF Orientation = 3 (rotate 180) -> dimensions stay 200x100, dark dot moves to bottom-right
    const exif3 = injectExifOrientation(baseJpg, 3);
    expect(readJpegExifOrientation(exif3)).toBe(3);
    const out3 = compressJpgToGreyscale150Dpi(exif3);
    expect(out3.exifRotated).toBe(true);
    expect(out3.widthPx).toBe(200);
    expect(out3.heightPx).toBe(100);
    const bottomRightLum3 = out3.rgbaData[((out3.heightPx - 15) * out3.widthPx + (out3.widthPx - 15)) * 4];
    const topLeftLum3 = out3.rgbaData[(15 * out3.widthPx + 15) * 4];
    expect(bottomRightLum3).toBeLessThan(120);
    expect(topLeftLum3).toBeGreaterThan(220);
  });

  it('skips OCR quickly on blank/solid-color JPEGs with zero false rotation', async () => {
    const data = new Uint8Array(400 * 300 * 4);
    for (let i = 0; i < data.length; i += 4) {
      data[i] = 240;
      data[i + 1] = 240;
      data[i + 2] = 240;
      data[i + 3] = 255;
    }
    const blankJpg = Buffer.from(jpeg.encode({ data, width: 400, height: 300 }, 85).data);
    const res = await buildPdfFromUploads([{ filename: 'blank.jpg', buffer: blankJpg }]);
    expect(res.convertedCount).toBe(1);
    expect(res.rotatedCount).toBe(0);
    expect(res.ocrText).toBe('');
  });

  it('detects and rotates 90, 180, and 270 degree sideways text JPEGs upright and embeds searchable OCR text', async () => {
    const upright = renderBitmapTextRgba(
      [
        'CALCULUS HOMEWORK',
        'LIMITS AND DERIVATIVES',
        'AREA UNDER THE CURVE',
        'CHECK ALL ANSWERS',
      ],
      6
    );

    for (const rotDeg of [90, 180, 270] as const) {
      const sideways = rotateRgbaClockwise(upright, rotDeg);
      const sidewaysJpg = Buffer.from(jpeg.encode({ data: sideways.data, width: sideways.width, height: sideways.height }, 90).data);

      const res = await buildPdfFromUploads([{ filename: `rot-${rotDeg}.jpg`, buffer: sidewaysJpg }]);
      expect(res.convertedCount).toBe(1);
      expect(res.rotatedCount, `Expected auto-rotation for ${rotDeg}° CW rotated JPEG`).toBe(1);

      const upper = res.ocrText.toUpperCase();
      expect(upper, `OCR text for ${rotDeg}° was: ${res.ocrText}`).toMatch(/CALCULUS|LIMITS|DERIVATIVES/);

      const doc = await PDFDocument.load(res.pdfBuffer);
      const pageSize = doc.getPage(0).getSize();
      // Upright image is wider than it is tall (landscape)
      expect(pageSize.width, `Page for ${rotDeg}° should be upright landscape`).toBeGreaterThan(pageSize.height);

      // Verify invisible text rendering mode (3 Tr) is embedded inside PDF content stream
      const streamText = extractPageContentStreamsText(doc);
      expect(streamText, `Expected invisible OCR text layer (3 Tr) for ${rotDeg}°`).toContain('3 Tr');
    }
  }, 60_000);

  it('auto-orients and adds searchable OCR text to a scanned single-image rotated PDF', async () => {
    const upright = renderBitmapTextRgba(
      [
        'CALCULUS HOMEWORK',
        'LIMITS AND DERIVATIVES',
        'AREA UNDER THE CURVE',
        'CHECK ALL ANSWERS',
      ],
      6
    );
    const sideways = rotateRgbaClockwise(upright, 90);
    const sidewaysJpg = Buffer.from(jpeg.encode({ data: sideways.data, width: sideways.width, height: sideways.height }, 90).data);

    // Build a scanned PDF containing only the sideways JPEG and no text layer
    const scannedPdf = await PDFDocument.create();
    const img = await scannedPdf.embedJpg(sidewaysJpg);
    const page = scannedPdf.addPage([sideways.width * 0.5, sideways.height * 0.5]);
    page.drawImage(img, { x: 0, y: 0, width: sideways.width * 0.5, height: sideways.height * 0.5 });
    const scannedBytes = Buffer.from(await scannedPdf.save());

    const res = await buildPdfFromUploads([{ filename: 'scanned-sideways.pdf', buffer: scannedBytes }]);
    expect(res.rotatedCount).toBe(1);
    expect(res.ocrText.toUpperCase()).toMatch(/CALCULUS|LIMITS|DERIVATIVES/);

    const outDoc = await PDFDocument.load(res.pdfBuffer);
    const outSize = outDoc.getPage(0).getSize();
    expect(outSize.width).toBeGreaterThan(outSize.height);
    const streamText = extractPageContentStreamsText(outDoc);
    expect(streamText).toContain('3 Tr');
  }, 60_000);

  it('auto-rotates a portrait PDF containing a /FlateDecode sideways landscape scan into landscape', async () => {
    const upright = renderBitmapTextRgba(
      [
        'CALCULUS HOMEWORK',
        'LIMITS AND DERIVATIVES',
        'AREA UNDER THE CURVE',
        'CHECK ALL ANSWERS',
      ],
      6
    );
    const sideways = rotateRgbaClockwise(upright, 270);
    // Build raw greyscale bytes and compress with zlib (/FlateDecode)
    const gray = new Uint8Array(sideways.width * sideways.height);
    for (let i = 0; i < sideways.width * sideways.height; i++) {
      gray[i] = sideways.data[i * 4];
    }
    const deflated = zlib.deflateSync(Buffer.from(gray));

    const pdf = await PDFDocument.create();
    const imgStream = pdf.context.stream(deflated, {
      Type: 'XObject',
      Subtype: 'Image',
      Width: sideways.width,
      Height: sideways.height,
      ColorSpace: 'DeviceGray',
      BitsPerComponent: 8,
      Filter: 'FlateDecode',
    });
    const imgRef = pdf.context.register(imgStream);
    const pageW = 612;
    const pageH = 792;
    const contentStream = pdf.context.flateStream(
      `q ${pageW} 0 0 ${pageH} 0 0 cm /Im0 Do Q`
    );
    const contentRef = pdf.context.register(contentStream);
    const page = pdf.addPage([pageW, pageH]);
    page.node.set(
      PDFName.of('Resources'),
      pdf.context.obj({ XObject: { Im0: imgRef } })
    );
    page.node.set(PDFName.of('Contents'), contentRef);

    const flateBytes = Buffer.from(await pdf.save());
    const res = await buildPdfFromUploads([{ filename: 'flate-scan.pdf', buffer: flateBytes }]);
    expect(res.rotatedCount).toBe(1);
    expect(res.ocrText.toUpperCase()).toMatch(/CALCULUS|LIMITS|DERIVATIVES/);
    const outDoc = await PDFDocument.load(res.pdfBuffer);
    const outSize = outDoc.getPage(0).getSize();
    expect(outSize.width).toBeGreaterThan(outSize.height);
  }, 60_000);

  it('handles a landscape JPEG drawn sideways via a PDF cm rotation matrix (with /Rotate = 0)', async () => {
    const upright = renderBitmapTextRgba(
      [
        'CALCULUS HOMEWORK',
        'LIMITS AND DERIVATIVES',
        'AREA UNDER THE CURVE',
        'CHECK ALL ANSWERS',
      ],
      6
    );
    const uprightJpg = Buffer.from(
      jpeg.encode({ data: upright.data, width: upright.width, height: upright.height }, 90).data
    );

    const pdf = await PDFDocument.create();
    const img = await pdf.embedJpg(uprightJpg);
    const page = pdf.addPage([612, 792]);
    // Draw the landscape image rotated 90° CCW onto the portrait page (cm: 0 792 -612 0 612 0)
    page.drawImage(img, { x: 612, y: 0, width: 792, height: 612, rotate: degrees(90) });
    const cmBytes = Buffer.from(await pdf.save());

    const res = await buildPdfFromUploads([{ filename: 'cm-rotated.pdf', buffer: cmBytes }]);
    expect(res.rotatedCount).toBe(1);
    expect(res.ocrText.toUpperCase()).toMatch(/CALCULUS|LIMITS|DERIVATIVES/);
    const outDoc = await PDFDocument.load(res.pdfBuffer);
    const outSize = outDoc.getPage(0).getSize();
    expect(outSize.width).toBeGreaterThan(outSize.height);
  }, 60_000);

  it('extracts and auto-rotates a scanned image nested inside a /Form XObject', async () => {
    const upright = renderBitmapTextRgba(
      [
        'CALCULUS HOMEWORK',
        'LIMITS AND DERIVATIVES',
        'AREA UNDER THE CURVE',
        'CHECK ALL ANSWERS',
      ],
      6
    );
    const sideways = rotateRgbaClockwise(upright, 90);
    const sidewaysJpg = Buffer.from(
      jpeg.encode({ data: sideways.data, width: sideways.width, height: sideways.height }, 90).data
    );

    const pdf = await PDFDocument.create();
    const imgStream = pdf.context.stream(sidewaysJpg, {
      Type: 'XObject',
      Subtype: 'Image',
      Width: sideways.width,
      Height: sideways.height,
      ColorSpace: 'DeviceRGB',
      BitsPerComponent: 8,
      Filter: 'DCTDecode',
    });
    const imgRef = pdf.context.register(imgStream);
    const formStream = pdf.context.stream('q 612 0 0 792 0 0 cm /InnerIm Do Q', {
      Type: 'XObject',
      Subtype: 'Form',
      BBox: [0, 0, 612, 792],
      Resources: { XObject: { InnerIm: imgRef } },
    });
    const formRef = pdf.context.register(formStream);
    const page = pdf.addPage([612, 792]);
    page.node.set(
      PDFName.of('Resources'),
      pdf.context.obj({ XObject: { OuterForm: formRef } })
    );
    const contentRef = pdf.context.register(pdf.context.flateStream('q /OuterForm Do Q'));
    page.node.set(PDFName.of('Contents'), contentRef);

    const formBytes = Buffer.from(await pdf.save());
    const res = await buildPdfFromUploads([{ filename: 'form-nested.pdf', buffer: formBytes }]);
    expect(res.rotatedCount).toBe(1);
    expect(res.ocrText.toUpperCase()).toMatch(/CALCULUS|LIMITS|DERIVATIVES/);
    const outDoc = await PDFDocument.load(res.pdfBuffer);
    const outSize = outDoc.getPage(0).getSize();
    expect(outSize.width).toBeGreaterThan(outSize.height);
  }, 60_000);

  it('detects vertical text-line bands via geometric projection profile fallback and rotates pages manually', async () => {
    // Draw horizontal ruled ink bars (simulating dense text/equations lines), then rotate 90° CW
    const w = 600;
    const h = 400;
    const rgba = new Uint8Array(w * h * 4);
    rgba.fill(255);
    for (let lineY = 40; lineY < h - 40; lineY += 36) {
      for (let y = lineY; y < lineY + 12; y++) {
        for (let x = 40; x < w - 40; x++) {
          const i = (y * w + x) * 4;
          rgba[i] = 20;
          rgba[i + 1] = 20;
          rgba[i + 2] = 20;
        }
      }
    }
    const sideways = rotateRgbaClockwise({ data: rgba, width: w, height: h }, 90);
    const axis = estimateLineAxis(sideways.data, sideways.width, sideways.height);
    expect(axis.prefersVerticalLines).toBe(true);
    expect(axis.colVar).toBeGreaterThan(axis.rowVar * 2.1);

    // Manual rotate helper rotates PDF page by exact 90° CW increment
    const simplePdf = await PDFDocument.create();
    const font = await simplePdf.embedFont(StandardFonts.Helvetica);
    const p = simplePdf.addPage([612, 792]);
    p.drawText('Manual rotate test', { x: 72, y: 700, size: 14, font });
    const rawPdf = Buffer.from(await simplePdf.save());
    const rotated90 = await rotatePdfPagesClockwise(rawPdf, 90);
    const rDoc = await PDFDocument.load(rotated90);
    expect(rDoc.getPage(0).getRotation().angle).toBe(90);
  });
});
