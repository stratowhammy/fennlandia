import zlib from 'node:zlib';
import jpeg from 'jpeg-js';
import {
  PDFArray,
  PDFDict,
  PDFDocument,
  PDFFont,
  PDFName,
  PDFNumber,
  PDFPage,
  PDFRawStream,
  StandardFonts,
  TextRenderingMode,
  degrees,
  popGraphicsState,
  pushGraphicsState,
  rgb,
  setTextRenderingMode,
} from 'pdf-lib';
import {
  ocrAndAutoOrientRgba,
  rotateRgbaClockwise,
  type OcrWordBox,
  type RotationDegrees,
} from './ocrTools';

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
 * Copies bytes into a fresh zero-byteOffset Uint8Array so pdf-lib's JpegEmbedder
 * never reads from the start of a pooled Node.js Buffer slab.
 */
function toStandaloneUint8(buf: Buffer | Uint8Array): Uint8Array {
  const out = new Uint8Array(buf.byteLength);
  out.set(buf);
  return out;
}

/**
 * Parses EXIF Orientation tag (0x0112) from a JPEG buffer's APP1 segment.
 * Returns 1..8 (default 1 when no EXIF orientation tag is present).
 */
export function readJpegExifOrientation(jpgBuf: Buffer): number {
  if (!isJpegBuffer(jpgBuf)) return 1;
  let offset = 2;
  while (offset + 4 <= jpgBuf.length) {
    if (jpgBuf[offset] !== 0xff) break;
    while (offset < jpgBuf.length && jpgBuf[offset] === 0xff) offset++;
    if (offset >= jpgBuf.length) break;
    const marker = jpgBuf[offset++];
    if (marker === 0xda || marker === 0xd9) break;
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    if (offset + 2 > jpgBuf.length) break;
    const segLen = jpgBuf.readUInt16BE(offset);
    if (segLen < 2 || offset + segLen > jpgBuf.length) break;

    if (marker === 0xe1 && segLen >= 16) {
      const payloadStart = offset + 2;
      if (jpgBuf.subarray(payloadStart, payloadStart + 6).toString('ascii') === 'Exif\0\0') {
        const tiffStart = payloadStart + 6;
        if (tiffStart + 8 > offset + segLen) return 1;
        const endian = jpgBuf.subarray(tiffStart, tiffStart + 2).toString('ascii');
        const isLE = endian === 'II';
        if (!isLE && endian !== 'MM') return 1;
        const readU16 = (pos: number) =>
          isLE ? jpgBuf.readUInt16LE(pos) : jpgBuf.readUInt16BE(pos);
        const readU32 = (pos: number) =>
          isLE ? jpgBuf.readUInt32LE(pos) : jpgBuf.readUInt32BE(pos);

        if (readU16(tiffStart + 2) !== 0x002a) return 1;
        const ifdOffset = readU32(tiffStart + 4);
        const ifdStart = tiffStart + ifdOffset;
        if (ifdStart + 2 > offset + segLen) return 1;
        const entryCount = readU16(ifdStart);
        for (let i = 0; i < entryCount; i++) {
          const entryPos = ifdStart + 2 + i * 12;
          if (entryPos + 12 > offset + segLen) break;
          if (readU16(entryPos) === 0x0112) {
            const val = readU16(entryPos + 8);
            return val >= 1 && val <= 8 ? val : 1;
          }
        }
        return 1;
      }
    }

    offset += segLen;
  }
  return 1;
}

/**
 * Applies EXIF Orientation transform (1..8) directly to an RGBA pixel buffer.
 */
export function applyExifOrientationToRgba(
  data: Uint8Array,
  width: number,
  height: number,
  orientation: number
): { data: Uint8Array; width: number; height: number; rotated: boolean } {
  if (orientation <= 1 || orientation > 8) {
    return { data, width, height, rotated: false };
  }

  const swapDims = orientation >= 5;
  const dstW = swapDims ? height : width;
  const dstH = swapDims ? width : height;
  const dst = new Uint8Array(dstW * dstH * 4);

  for (let sy = 0; sy < height; sy++) {
    for (let sx = 0; sx < width; sx++) {
      let dx = sx;
      let dy = sy;
      switch (orientation) {
        case 2:
          dx = width - 1 - sx;
          dy = sy;
          break;
        case 3:
          dx = width - 1 - sx;
          dy = height - 1 - sy;
          break;
        case 4:
          dx = sx;
          dy = height - 1 - sy;
          break;
        case 5:
          dx = sy;
          dy = sx;
          break;
        case 6:
          dx = height - 1 - sy;
          dy = sx;
          break;
        case 7:
          dx = height - 1 - sy;
          dy = width - 1 - sx;
          break;
        case 8:
          dx = sy;
          dy = width - 1 - sx;
          break;
      }
      const si = (sy * width + sx) * 4;
      const di = (dy * dstW + dx) * 4;
      dst[di] = data[si];
      dst[di + 1] = data[si + 1];
      dst[di + 2] = data[si + 2];
      dst[di + 3] = data[si + 3];
    }
  }

  return { data: dst, width: dstW, height: dstH, rotated: true };
}

/**
 * Downscales an RGBA buffer to fit within a 150 DPI US Letter bounding box
 * (never upscaling small images), converts to greyscale luminance, and encodes
 * as a compressed JPEG.
 */
function downscaleGreyscaleAndEncodeRgba(
  src: Uint8Array,
  srcW: number,
  srcH: number
): { jpegBuffer: Buffer; rgbaData: Uint8Array; widthPx: number; heightPx: number } {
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
    rgbaData: dst,
    widthPx: dstW,
    heightPx: dstH,
  };
}

/**
 * Decodes a JPEG, applies EXIF orientation tags (1..8), downscales to fit within
 * a 150 DPI US Letter bounding box (never upscaling small images), converts every
 * pixel to greyscale luminance, and re-encodes as a compressed JPEG.
 */
export function compressJpgToGreyscale150Dpi(
  jpgBuf: Buffer,
  extraClockwiseRotateDeg: RotationDegrees = 0
): {
  jpegBuffer: Buffer;
  rgbaData: Uint8Array;
  widthPx: number;
  heightPx: number;
  exifRotated: boolean;
} {
  const orientation = readJpegExifOrientation(jpgBuf);
  const decoded = jpeg.decode(jpgBuf, { useTArray: true, formatAsRGBA: true });
  let img = applyExifOrientationToRgba(decoded.data, decoded.width, decoded.height, orientation);
  if (extraClockwiseRotateDeg !== 0) {
    const rot = rotateRgbaClockwise({ data: img.data, width: img.width, height: img.height }, extraClockwiseRotateDeg);
    img = { ...rot, rotated: true };
  }

  const compressed = downscaleGreyscaleAndEncodeRgba(img.data, img.width, img.height);
  return {
    ...compressed,
    exifRotated: img.rotated,
  };
}

function sanitizeWinAnsi(text: string): string {
  return text
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\u2026/g, '...')
    .replace(/\u2212/g, '-')
    .replace(/[^\x20-\x7E\xA0-\xFF]/g, '')
    .trim();
}

/**
 * Draws an invisible, searchable/selectable OCR text layer (PDF text rendering
 * mode 3 = invisible) aligned to each recognized word's bounding box.
 */
function drawInvisibleOcrLayer(
  page: PDFPage,
  font: PDFFont,
  pageWidthPt: number,
  pageHeightPt: number,
  imgWidthPx: number,
  imgHeightPx: number,
  words: OcrWordBox[]
): void {
  if (words.length === 0 || imgWidthPx <= 0 || imgHeightPx <= 0) return;
  const scaleX = pageWidthPt / imgWidthPx;
  const scaleY = pageHeightPt / imgHeightPx;

  page.pushOperators(pushGraphicsState(), setTextRenderingMode(TextRenderingMode.Invisible));
  for (const w of words) {
    if (w.confidence < 25) continue;
    const clean = sanitizeWinAnsi(w.text);
    if (!clean) continue;
    const boxHeightPt = Math.max(1, (w.y1 - w.y0) * scaleY);
    const fontSize = Math.max(4, Math.min(72, boxHeightPt * 0.85));
    const x = Math.max(0, Math.min(pageWidthPt - 1, w.x0 * scaleX));
    const y = Math.max(0, Math.min(pageHeightPt - 1, pageHeightPt - w.y1 * scaleY));
    try {
      page.drawText(clean, { x, y, size: fontSize, font });
    } catch {
      // Skip any character not encodable in WinAnsi without aborting the page
    }
  }
  page.pushOperators(popGraphicsState());
}

function getStreamText(stream: PDFRawStream): string {
  try {
    const raw = Buffer.from(stream.contents);
    const filter = stream.dict.get(PDFName.of('Filter'));
    const filterName = filter instanceof PDFName ? filter.decodeText() : '';
    const decoded = filterName === 'FlateDecode' ? zlib.inflateSync(raw) : raw;
    return decoded.toString('latin1');
  } catch {
    return '';
  }
}

function getContentStreamsText(doc: PDFDocument, node: PDFDict): string {
  const contents = node.get(PDFName.of('Contents'));
  if (!contents) return '';
  const streams: PDFRawStream[] = [];
  const resolved = doc.context.lookup(contents);
  if (resolved instanceof PDFRawStream) {
    streams.push(resolved);
  } else if (resolved instanceof PDFArray) {
    for (let i = 0; i < resolved.size(); i++) {
      const obj = doc.context.lookup(resolved.get(i));
      if (obj instanceof PDFRawStream) streams.push(obj);
    }
  }
  return streams.map(getStreamText).join('\n');
}

function countDigitalTextChars(page: PDFPage): { charCount: number; hasInvisibleOcr: boolean } {
  const content = getContentStreamsText(page.doc, page.node);
  if (!content) return { charCount: 0, hasInvisibleOcr: false };
  const hasInvisibleOcr = /\b3\s+Tr\b/.test(content);
  let charCount = 0;

  const btMatches = content.match(/\bBT\b[\s\S]*?\bET\b/g) ?? [];
  for (const block of btMatches) {
    // Count literal strings inside Tj / TJ operators
    const parenMatches = block.match(/\((?:\\.|[^\\()])*\)/g) ?? [];
    for (const m of parenMatches) {
      const inner = m.slice(1, -1).replace(/\\[nrtbf\\()]/g, 'x').replace(/\s+/g, '');
      charCount += inner.length;
    }
  }
  return { charCount, hasInvisibleOcr };
}

function normalizeRotateDeg(angle: number): RotationDegrees {
  const snapped = (((Math.round(angle / 90) * 90) % 360) + 360) % 360;
  if (snapped === 90 || snapped === 180 || snapped === 270) return snapped;
  return 0;
}

/**
 * Walks a PDF content stream tracking the graphics state stack (`q`/`Q`) and
 * multiplying chained `a b c d e f cm` matrices to find the composite rotation
 * applied when drawing `/${xObjectName} Do` (matching visual screen orientation).
 */
function detectCmRotationDeg(contentText: string, xObjectName: string): RotationDegrees {
  if (!contentText || !xObjectName) return 0;

  type Mat2 = [number, number, number, number];
  const multiply2x2 = (m: Mat2, ctm: Mat2): Mat2 => [
    m[0] * ctm[0] + m[1] * ctm[2],
    m[0] * ctm[1] + m[1] * ctm[3],
    m[2] * ctm[0] + m[3] * ctm[2],
    m[2] * ctm[1] + m[3] * ctm[3],
  ];

  const escaped = xObjectName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const tokenRegex =
    /(-?\d*\.?\d+(?:[eE][+-]?\d+)?)\s+(-?\d*\.?\d+(?:[eE][+-]?\d+)?)\s+(-?\d*\.?\d+(?:[eE][+-]?\d+)?)\s+(-?\d*\.?\d+(?:[eE][+-]?\d+)?)\s+(-?\d*\.?\d+(?:[eE][+-]?\d+)?)\s+(-?\d*\.?\d+(?:[eE][+-]?\d+)?)\s+cm\b|\b(q)\b|\b(Q)\b|\/([^\s/<>\[\]()]+)\s+Do\b/g;

  const stack: Mat2[] = [];
  let ctm: Mat2 = [1, 0, 0, 1];
  const targetDo = new RegExp(`^${escaped}$`);

  let match: RegExpExecArray | null;
  while ((match = tokenRegex.exec(contentText)) !== null) {
    if (match[1] !== undefined) {
      const m: Mat2 = [Number(match[1]), Number(match[2]), Number(match[3]), Number(match[4])];
      ctm = multiply2x2(m, ctm);
    } else if (match[7] === 'q') {
      stack.push([...ctm]);
    } else if (match[8] === 'Q') {
      ctm = stack.pop() ?? [1, 0, 0, 1];
    } else if (match[9] && targetDo.test(match[9])) {
      const [a, b, c, d] = ctm;
      const maxAD = Math.max(Math.abs(a), Math.abs(d));
      const maxBC = Math.max(Math.abs(b), Math.abs(c));
      if (maxBC > 0 && maxAD < maxBC * 0.05) {
        if (b > 0 && c < 0) return 270;
        if (b < 0 && c > 0) return 90;
      } else if (maxAD > 0 && maxBC < maxAD * 0.05 && a < 0 && d < 0) {
        return 180;
      }
      return 0;
    }
  }
  return 0;
}

function unfilterPngRow(
  filterType: number,
  cur: Uint8Array,
  prev: Uint8Array | null,
  bpp: number
): Uint8Array {
  const out = new Uint8Array(cur.length);
  for (let i = 0; i < cur.length; i++) {
    const left = i >= bpp ? out[i - bpp] : 0;
    const up = prev ? prev[i] : 0;
    const upLeft = prev && i >= bpp ? prev[i - bpp] : 0;
    let val = cur[i];
    switch (filterType) {
      case 0:
        break;
      case 1:
        val = (val + left) & 0xff;
        break;
      case 2:
        val = (val + up) & 0xff;
        break;
      case 3:
        val = (val + Math.floor((left + up) / 2)) & 0xff;
        break;
      case 4: {
        const p = left + up - upLeft;
        const pa = Math.abs(p - left);
        const pb = Math.abs(p - up);
        const pc = Math.abs(p - upLeft);
        const pr = pa <= pb && pa <= pc ? left : pb <= pc ? up : upLeft;
        val = (val + pr) & 0xff;
        break;
      }
    }
    out[i] = val;
  }
  return out;
}

function getFilterName(stream: PDFRawStream): string {
  const filter = stream.dict.get(PDFName.of('Filter'));
  if (filter instanceof PDFName) return filter.decodeText();
  if (filter instanceof PDFArray && filter.size() === 1) {
    const first = filter.get(0);
    if (first instanceof PDFName) return first.decodeText();
  }
  return '';
}

function getNumberFromDict(dict: PDFDict, key: string): number | null {
  const v = dict.get(PDFName.of(key));
  return v instanceof PDFNumber ? v.asNumber() : null;
}

function decodeFlateImageToRgba(
  doc: PDFDocument,
  stream: PDFRawStream,
  width: number,
  height: number
): Uint8Array | null {
  const bpc = getNumberFromDict(stream.dict, 'BitsPerComponent') ?? 8;
  if (bpc !== 8) return null;

  let inflated: Buffer;
  try {
    inflated = zlib.inflateSync(Buffer.from(stream.contents));
  } catch {
    return null;
  }

  // Determine channel count from ColorSpace
  let channels = 0;
  const cs = stream.dict.get(PDFName.of('ColorSpace'));
  if (cs instanceof PDFName) {
    const name = cs.decodeText();
    if (name === 'DeviceGray') channels = 1;
    else if (name === 'DeviceRGB') channels = 3;
    else if (name === 'DeviceCMYK') channels = 4;
  } else if (cs instanceof PDFArray && cs.size() >= 2) {
    const tag = cs.get(0);
    if (tag instanceof PDFName && tag.decodeText() === 'ICCBased') {
      const profile = doc.context.lookup(cs.get(1));
      if (profile instanceof PDFRawStream) {
        const n = getNumberFromDict(profile.dict, 'N');
        if (n === 1 || n === 3 || n === 4) channels = n;
      }
    }
  }

  const dp = stream.dict.lookupMaybe(PDFName.of('DecodeParms'), PDFDict);
  const predictor = dp ? getNumberFromDict(dp, 'Predictor') ?? 1 : 1;

  if (channels === 0) {
    const expectedBase = width * height;
    const rowExtra = predictor >= 10 ? height : 0;
    if (inflated.length === expectedBase + rowExtra) channels = 1;
    else if (inflated.length === expectedBase * 3 + rowExtra) channels = 3;
    else if (inflated.length === expectedBase * 4 + rowExtra) channels = 4;
    else return null;
  }

  const rowBytes = width * channels;
  let pixels: Uint8Array;

  if (predictor >= 10) {
    const stride = rowBytes + 1;
    if (inflated.length < stride * height) return null;
    pixels = new Uint8Array(rowBytes * height);
    let prevRow: Uint8Array | null = null;
    for (let y = 0; y < height; y++) {
      const filterType = inflated[y * stride];
      const curRow = inflated.subarray(y * stride + 1, (y + 1) * stride);
      const unfiltered = unfilterPngRow(filterType, curRow, prevRow, channels);
      pixels.set(unfiltered, y * rowBytes);
      prevRow = unfiltered;
    }
  } else {
    if (inflated.length < rowBytes * height) return null;
    pixels = new Uint8Array(inflated.buffer, inflated.byteOffset, rowBytes * height);
  }

  const rgba = new Uint8Array(width * height * 4);
  if (channels === 1) {
    for (let i = 0, o = 0; i < width * height; i++, o += 4) {
      const g = pixels[i];
      rgba[o] = g;
      rgba[o + 1] = g;
      rgba[o + 2] = g;
      rgba[o + 3] = 255;
    }
  } else if (channels === 3) {
    for (let i = 0, o = 0; i < width * height * 3; i += 3, o += 4) {
      rgba[o] = pixels[i];
      rgba[o + 1] = pixels[i + 1];
      rgba[o + 2] = pixels[i + 2];
      rgba[o + 3] = 255;
    }
  } else if (channels === 4) {
    // DeviceCMYK -> RGB approximation
    for (let i = 0, o = 0; i < width * height * 4; i += 4, o += 4) {
      const c = pixels[i] / 255;
      const m = pixels[i + 1] / 255;
      const y = pixels[i + 2] / 255;
      const k = pixels[i + 3] / 255;
      rgba[o] = Math.round(255 * (1 - c) * (1 - k));
      rgba[o + 1] = Math.round(255 * (1 - m) * (1 - k));
      rgba[o + 2] = Math.round(255 * (1 - y) * (1 - k));
      rgba[o + 3] = 255;
    }
  } else {
    return null;
  }

  return rgba;
}

interface ExtractedPageImage {
  kind: 'jpeg' | 'rgba';
  width: number;
  height: number;
  cmRotationDeg: RotationDegrees;
  jpegBuffer?: Buffer;
  rgbaData?: Uint8Array;
}

/**
 * Recursively extracts the largest scanned image XObject (>= 200x200) on a PDF
 * page, supporting nested /Form XObjects, /DCTDecode JPEGs, /FlateDecode raw
 * images (with optional PNG predictors), and content-stream `cm` rotation matrices.
 */
function extractPrimaryPageImage(page: PDFPage): ExtractedPageImage | null {
  const doc = page.doc;
  const pageContent = getContentStreamsText(doc, page.node);

  interface Candidate {
    stream: PDFRawStream;
    width: number;
    height: number;
    area: number;
    filterName: string;
    cmRotationDeg: RotationDegrees;
  }

  let best: Candidate | null = null;
  const visited = new Set<unknown>();

  const walkResources = (
    resources: PDFDict | undefined,
    contentText: string,
    inheritedCmRot: RotationDegrees,
    depth: number
  ) => {
    if (!resources || depth > 4) return;
    const xObjects = resources.lookupMaybe(PDFName.of('XObject'), PDFDict);
    if (!xObjects) return;

    for (const [keyName, ref] of xObjects.entries()) {
      const obj = doc.context.lookup(ref);
      if (!(obj instanceof PDFRawStream)) continue;
      if (visited.has(obj)) continue;

      const xObjKey = keyName.decodeText();
      const localCmRot = detectCmRotationDeg(contentText, xObjKey);
      const totalCmRot = normalizeRotateDeg(inheritedCmRot + localCmRot);
      const subtype = obj.dict.get(PDFName.of('Subtype'));
      const subtypeName = subtype instanceof PDFName ? subtype.decodeText() : '';

      if (subtypeName === 'Form') {
        visited.add(obj);
        const formResources = obj.dict.lookupMaybe(PDFName.of('Resources'), PDFDict);
        const formContent = getStreamText(obj);
        walkResources(formResources, formContent, totalCmRot, depth + 1);
        continue;
      }

      if (subtypeName !== 'Image') continue;
      const width = getNumberFromDict(obj.dict, 'Width') ?? 0;
      const height = getNumberFromDict(obj.dict, 'Height') ?? 0;
      if (width < 200 || height < 200) continue;

      const filterName = getFilterName(obj);
      if (filterName !== 'DCTDecode' && filterName !== 'FlateDecode') continue;

      const area = width * height;
      if (!best || area > best.area) {
        best = { stream: obj, width, height, area, filterName, cmRotationDeg: totalCmRot };
      }
    }
  };

  const pageResources = page.node.lookupMaybe(PDFName.of('Resources'), PDFDict);
  walkResources(pageResources, pageContent, 0, 0);

  if (!best) return null;
  const chosen: Candidate = best;

  if (chosen.filterName === 'DCTDecode') {
    const buf = Buffer.from(chosen.stream.contents);
    if (!isJpegBuffer(buf)) return null;
    return {
      kind: 'jpeg',
      width: chosen.width,
      height: chosen.height,
      cmRotationDeg: chosen.cmRotationDeg,
      jpegBuffer: buf,
    };
  }

  const rgba = decodeFlateImageToRgba(doc, chosen.stream, chosen.width, chosen.height);
  if (!rgba) return null;
  return {
    kind: 'rgba',
    width: chosen.width,
    height: chosen.height,
    cmRotationDeg: chosen.cmRotationDeg,
    rgbaData: rgba,
  };
}

/**
 * Rotates every page of a PDF clockwise by 90, 180, or 270 degrees.
 */
export async function rotatePdfPagesClockwise(
  pdfBuf: Buffer,
  deltaDeg: 90 | 180 | 270
): Promise<Buffer> {
  const doc = await PDFDocument.load(pdfBuf, { ignoreEncryption: true });
  for (const page of doc.getPages()) {
    const current = page.getRotation().angle;
    const next = (((current + deltaDeg) % 360) + 360) % 360;
    page.setRotation(degrees(next));
  }
  const bytes = await doc.save({ useObjectStreams: true });
  return Buffer.from(bytes);
}

/**
 * Inspects an uploaded PDF for scanned pages (JPEG, FlateDecode, or nested Form
 * XObjects), auto-orients them upright (respecting page /Rotate + cm matrix +
 * EXIF + OCR detection + line-axis fallback), and embeds an invisible searchable
 * OCR text layer. Digital/0-page PDFs without a full-page scan are returned untouched.
 */
async function processUploadedPdfBuffer(
  pdfBuf: Buffer,
  enableOcr: boolean
): Promise<{
  pdfBuffer: Buffer;
  pageCount: number;
  rotatedCount: number;
  ocrText: string;
  modified: boolean;
}> {
  let srcDoc: PDFDocument;
  try {
    srcDoc = await PDFDocument.load(pdfBuf, { ignoreEncryption: true });
  } catch {
    return { pdfBuffer: pdfBuf, pageCount: 1, rotatedCount: 0, ocrText: '', modified: false };
  }

  const pageCount = srcDoc.getPageCount();
  if (pageCount === 0 || !enableOcr) {
    return { pdfBuffer: pdfBuf, pageCount, rotatedCount: 0, ocrText: '', modified: false };
  }

  type ProcessedPage =
    | { kind: 'copy'; index: number }
    | {
        kind: 'replaced';
        jpegBuffer: Buffer;
        widthPx: number;
        heightPx: number;
        words: OcrWordBox[];
      };

  const plan: ProcessedPage[] = [];
  const textParts: string[] = [];
  let modified = false;
  let rotatedCount = 0;

  const pages = srcDoc.getPages();
  for (let i = 0; i < pages.length; i++) {
    const page = pages[i];
    const { charCount, hasInvisibleOcr } = countDigitalTextChars(page);
    const extracted = extractPrimaryPageImage(page);

    if (!extracted) {
      plan.push({ kind: 'copy', index: i });
      continue;
    }

    // Skip OCR only if this page already has substantial real digital text (not a tiny scanner stamp)
    // and isn't already a previously OCR'd scan we want to leave untouched.
    if (charCount >= 40 && !hasInvisibleOcr && extracted.width * extracted.height < 400 * 400) {
      plan.push({ kind: 'copy', index: i });
      continue;
    }
    if (hasInvisibleOcr) {
      plan.push({ kind: 'copy', index: i });
      continue;
    }
    // Real digital PDF with a real text layer (>= 40 chars) AND no cm rotation: leave untouched
    if (charCount >= 40 && extracted.cmRotationDeg === 0 && page.getRotation().angle === 0) {
      plan.push({ kind: 'copy', index: i });
      continue;
    }

    try {
      const existingPageRot = normalizeRotateDeg(page.getRotation().angle);
      const visualRot = normalizeRotateDeg(existingPageRot + extracted.cmRotationDeg);

      let compressed: {
        jpegBuffer: Buffer;
        rgbaData: Uint8Array;
        widthPx: number;
        heightPx: number;
        exifRotated: boolean;
      };

      if (extracted.kind === 'jpeg' && extracted.jpegBuffer) {
        compressed = compressJpgToGreyscale150Dpi(extracted.jpegBuffer, visualRot);
      } else if (extracted.rgbaData) {
        const rotatedImg =
          visualRot !== 0
            ? rotateRgbaClockwise(
                { data: extracted.rgbaData, width: extracted.width, height: extracted.height },
                visualRot
              )
            : { data: extracted.rgbaData, width: extracted.width, height: extracted.height };
        const encoded = downscaleGreyscaleAndEncodeRgba(
          rotatedImg.data,
          rotatedImg.width,
          rotatedImg.height
        );
        compressed = { ...encoded, exifRotated: visualRot !== 0 };
      } else {
        plan.push({ kind: 'copy', index: i });
        continue;
      }

      const ocr = await ocrAndAutoOrientRgba(
        compressed.rgbaData,
        compressed.widthPx,
        compressed.heightPx
      );

      const pageWasRotated = compressed.exifRotated || ocr.appliedRotationDeg !== 0;
      const hasOcrText = ocr.text.length > 0;
      if (!pageWasRotated && !hasOcrText) {
        plan.push({ kind: 'copy', index: i });
        continue;
      }

      const finalJpg =
        ocr.appliedRotationDeg !== 0
          ? Buffer.from(
              jpeg.encode({ data: ocr.data, width: ocr.width, height: ocr.height }, GRAYSCALE_JPEG_QUALITY).data
            )
          : compressed.jpegBuffer;

      if (pageWasRotated) rotatedCount++;
      if (hasOcrText) textParts.push(ocr.text);
      modified = true;

      plan.push({
        kind: 'replaced',
        jpegBuffer: finalJpg,
        widthPx: ocr.width,
        heightPx: ocr.height,
        words: ocr.words,
      });
    } catch {
      plan.push({ kind: 'copy', index: i });
    }
  }

  if (!modified) {
    return { pdfBuffer: pdfBuf, pageCount, rotatedCount: 0, ocrText: '', modified: false };
  }

  const outPdf = await PDFDocument.create();
  const helvetica = await outPdf.embedFont(StandardFonts.Helvetica);

  for (const item of plan) {
    if (item.kind === 'copy') {
      const [copied] = await outPdf.copyPages(srcDoc, [item.index]);
      outPdf.addPage(copied);
    } else {
      const embedded = await outPdf.embedJpg(toStandaloneUint8(item.jpegBuffer));
      const pageWidthPt = (item.widthPx / TARGET_DPI) * 72;
      const pageHeightPt = (item.heightPx / TARGET_DPI) * 72;
      const newPage = outPdf.addPage([pageWidthPt, pageHeightPt]);
      newPage.drawImage(embedded, {
        x: 0,
        y: 0,
        width: pageWidthPt,
        height: pageHeightPt,
      });
      drawInvisibleOcrLayer(newPage, helvetica, pageWidthPt, pageHeightPt, item.widthPx, item.heightPx, item.words);
    }
  }

  const bytes = await outPdf.save({ useObjectStreams: true });
  return {
    pdfBuffer: Buffer.from(bytes),
    pageCount: outPdf.getPageCount(),
    rotatedCount,
    ocrText: textParts.join('\n\n').trim(),
    modified: true,
  };
}

/**
 * Converts one or more uploaded PDF/JPEG buffers into a single upright,
 * greyscale 150 DPI PDF with an invisible searchable OCR text layer.
 * Digital / 0-page single PDF uploads are returned as-is to preserve exact bytes.
 */
export async function buildPdfFromUploads(
  files: Array<{ filename: string; buffer: Buffer }>,
  options: { enableOcr?: boolean } = {}
): Promise<{
  pdfBuffer: Buffer;
  convertedCount: number;
  pageCount: number;
  rotatedCount: number;
  ocrText: string;
}> {
  const enableOcr = options.enableOcr !== false;

  if (files.length === 0) {
    throw new Error('Please choose at least one PDF or JPG file.');
  }

  if (files.length === 1 && isPdfBuffer(files[0].buffer)) {
    const processed = await processUploadedPdfBuffer(files[0].buffer, enableOcr);
    return {
      pdfBuffer: processed.pdfBuffer,
      convertedCount: 0,
      pageCount: processed.pageCount,
      rotatedCount: processed.rotatedCount,
      ocrText: processed.ocrText,
    };
  }

  const outPdf = await PDFDocument.create();
  const helvetica = await outPdf.embedFont(StandardFonts.Helvetica);
  const textParts: string[] = [];
  let convertedCount = 0;
  let rotatedCount = 0;

  for (const file of files) {
    if (isJpegBuffer(file.buffer)) {
      const compressed = compressJpgToGreyscale150Dpi(file.buffer);
      let finalJpg = compressed.jpegBuffer;
      let finalW = compressed.widthPx;
      let finalH = compressed.heightPx;
      let words: OcrWordBox[] = [];
      let ocrRotated = false;

      if (enableOcr) {
        const ocr = await ocrAndAutoOrientRgba(
          compressed.rgbaData,
          compressed.widthPx,
          compressed.heightPx
        );
        if (ocr.appliedRotationDeg !== 0) {
          ocrRotated = true;
          finalW = ocr.width;
          finalH = ocr.height;
          finalJpg = Buffer.from(
            jpeg.encode({ data: ocr.data, width: ocr.width, height: ocr.height }, GRAYSCALE_JPEG_QUALITY).data
          );
        }
        words = ocr.words;
        if (ocr.text) textParts.push(ocr.text);
      }

      if (compressed.exifRotated || ocrRotated) {
        rotatedCount++;
      }

      const embedded = await outPdf.embedJpg(toStandaloneUint8(finalJpg));
      const pageWidthPt = (finalW / TARGET_DPI) * 72;
      const pageHeightPt = (finalH / TARGET_DPI) * 72;
      const page = outPdf.addPage([pageWidthPt, pageHeightPt]);
      page.drawImage(embedded, {
        x: 0,
        y: 0,
        width: pageWidthPt,
        height: pageHeightPt,
      });
      drawInvisibleOcrLayer(page, helvetica, pageWidthPt, pageHeightPt, finalW, finalH, words);
      convertedCount++;
    } else if (isPdfBuffer(file.buffer)) {
      const processed = await processUploadedPdfBuffer(file.buffer, enableOcr);
      rotatedCount += processed.rotatedCount;
      if (processed.ocrText) textParts.push(processed.ocrText);
      const srcDoc = await PDFDocument.load(processed.pdfBuffer, { ignoreEncryption: true });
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
    rotatedCount,
    ocrText: textParts.join('\n\n').trim(),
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
    const divider = outPdf.addPage([612, 792]);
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
