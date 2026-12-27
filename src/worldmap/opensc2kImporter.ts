export type SpriteTextureMap = Map<number, CanvasImageSource>;

export interface DecodedSprite {
  tileId: number;
  imageName: number;
  width: number;
  height: number;
  rgba: Uint8ClampedArray;
}

/**
 * Fallback 256-color palette approximating SimCity 2000's muted 1990s master palette.
 * Used when LARGE.DAT is imported without PAL_MSTR.BMP.
 */
export const SC2K_DEFAULT_PALETTE: Uint8ClampedArray = (() => {
  const pal = new Uint8ClampedArray(256 * 4);
  for (let i = 0; i < 256; i++) {
    let r = 128;
    let g = 128;
    let b = 128;
    if (i === 0) {
      pal[0] = 0;
      pal[1] = 0;
      pal[2] = 0;
      pal[3] = 0;
      continue;
    }
    if (i < 16) {
      // Classic grayscale ramp
      const v = Math.round((i / 15) * 240);
      r = v; g = v; b = v;
    } else if (i < 48) {
      // Concrete & limestone neutrals
      const t = (i - 16) / 31;
      r = Math.round(90 + t * 140);
      g = Math.round(88 + t * 136);
      b = Math.round(82 + t * 128);
    } else if (i < 80) {
      // Foliage & grass greens
      const t = (i - 48) / 31;
      r = Math.round(35 + t * 90);
      g = Math.round(70 + t * 120);
      b = Math.round(28 + t * 55);
    } else if (i < 112) {
      // Terracotta, brick & earth browns
      const t = (i - 80) / 31;
      r = Math.round(95 + t * 115);
      g = Math.round(60 + t * 85);
      b = Math.round(42 + t * 55);
    } else if (i < 144) {
      // Steel blue & glass
      const t = (i - 112) / 31;
      r = Math.round(42 + t * 110);
      g = Math.round(72 + t * 125);
      b = Math.round(115 + t * 120);
    } else if (i < 176) {
      // Industrial ochre, warning yellow & copper
      const t = (i - 144) / 31;
      r = Math.round(135 + t * 110);
      g = Math.round(105 + t * 110);
      b = Math.round(35 + t * 65);
    } else if (i < 208) {
      // Animated water blues
      const t = (i - 176) / 31;
      r = Math.round(24 + t * 68);
      g = Math.round(64 + t * 115);
      b = Math.round(138 + t * 105);
    } else {
      // Signal accents (reds, oranges, lit windows, white)
      const t = (i - 208) / 47;
      r = Math.round(180 + t * 75);
      g = Math.round(60 + t * 185);
      b = Math.round(45 + t * 180);
    }
    const base = i * 4;
    pal[base] = r;
    pal[base + 1] = g;
    pal[base + 2] = b;
    pal[base + 3] = 255;
  }
  return pal;
})();

/**
 * Parses SimCity 2000's PAL_MSTR.BMP (16x16 palette swatch grid) into 256x4 RGBA bytes.
 * Matches OpenSC2K/archived/src/import/palette.js swatch coordinates:
 * cX = 1 + x * 6, cY = 15 + y * 5 (1-indexed x, y in 1..16).
 */
export function parsePalMstrBmp(buffer: ArrayBuffer): Uint8ClampedArray {
  const view = new DataView(buffer);
  if (view.byteLength < 54) {
    throw new Error('Invalid BMP file: header too short.');
  }
  if (view.getUint8(0) !== 0x42 || view.getUint8(1) !== 0x4d) {
    throw new Error('Invalid BMP file: missing BM signature.');
  }

  const dataOffset = view.getUint32(10, true);
  const width = view.getInt32(18, true);
  const rawHeight = view.getInt32(22, true);
  const absHeight = Math.abs(rawHeight);
  const topDown = rawHeight < 0;
  const bpp = view.getUint16(28, true);

  if (width <= 0 || absHeight <= 0) {
    throw new Error('Invalid BMP dimensions.');
  }

  const bytesPerPixel = bpp / 8;
  const readPixel = (px: number, py: number): [number, number, number, number] => {
    const cx = Math.min(width - 1, Math.max(0, px));
    const cy = Math.min(absHeight - 1, Math.max(0, py));
    const rowIndex = topDown ? cy : absHeight - 1 - cy;

    if (bpp === 24 || bpp === 32) {
      const rowStride = Math.floor((bpp * width + 31) / 32) * 4;
      const off = dataOffset + rowIndex * rowStride + cx * bytesPerPixel;
      if (off + 2 >= view.byteLength) return [0, 0, 0, 255];
      const b = view.getUint8(off);
      const g = view.getUint8(off + 1);
      const r = view.getUint8(off + 2);
      return [r, g, b, 255];
    }

    if (bpp === 8) {
      const dibHeaderSize = view.getUint32(14, true);
      const colorTableOffset = 14 + dibHeaderSize;
      const rowStride = Math.floor((8 * width + 31) / 32) * 4;
      const idxOff = dataOffset + rowIndex * rowStride + cx;
      if (idxOff >= view.byteLength) return [0, 0, 0, 255];
      const colorIdx = view.getUint8(idxOff);
      const cOff = colorTableOffset + colorIdx * 4;
      if (cOff + 2 >= view.byteLength) return [0, 0, 0, 255];
      return [view.getUint8(cOff + 2), view.getUint8(cOff + 1), view.getUint8(cOff), 255];
    }

    throw new Error(`Unsupported BMP bit depth: ${bpp}`);
  };

  const out = new Uint8ClampedArray(256 * 4);
  let i = 0;
  for (let y = 1; y <= 16; y++) {
    for (let x = 1; x <= 16; x++) {
      const cX = 1 + x * 6;
      const cY = 15 + y * 5;
      const [r, g, b, a] = readPixel(cX, cY);
      const base = i * 4;
      out[base] = r;
      out[base + 1] = g;
      out[base + 2] = b;
      out[base + 3] = i === 0 ? 0 : a;
      i++;
    }
  }
  return out;
}

function decodeImageRow(bytes: DataView): Array<number | null> {
  const row: Array<number | null> = [];
  if (bytes.byteLength === 0) return row;

  let offset = 0;
  while (offset < bytes.byteLength - 1) {
    // Skip leading zero byte on multi-chunk rows (matches OpenSC2K artwork.js)
    if (bytes.getUint8(offset) === 0x00 && offset > 0) {
      offset += 1;
      if (offset >= bytes.byteLength - 1) break;
    }

    const mode = bytes.getUint8(offset + 1);
    let padding = 0;
    let length = 0;
    let header = 0;

    if (mode === 0x00 || mode === 0x03) {
      if (offset + 4 > bytes.byteLength) break;
      padding = bytes.getUint8(offset);
      length = bytes.getUint8(offset + 2);
      const extra = bytes.getUint8(offset + 3);
      if (length === 0 && extra === 0x00) {
        if (offset + 6 > bytes.byteLength) break;
        header = 6;
        length = bytes.getUint8(offset + 4);
      } else {
        header = 4;
      }
    } else if (mode === 0x04) {
      header = 2;
      length = bytes.getUint8(offset);
    } else {
      break;
    }

    for (let i = 0; i < padding; i++) {
      row.push(null);
    }
    const start = offset + header;
    const end = Math.min(bytes.byteLength, start + length);
    for (let i = start; i < end; i++) {
      row.push(bytes.getUint8(i));
    }
    offset = start + length;
  }

  return row;
}

/**
 * Decodes SimCity 2000 LARGE.DAT binary sprite archive into raw RGBA buffers.
 * Ported from OpenSC2K/archived/src/import/artwork.js.
 */
export function decodeLargeDatSprites(
  buffer: ArrayBuffer,
  paletteRgba: Uint8ClampedArray = SC2K_DEFAULT_PALETTE
): DecodedSprite[] {
  const view = new DataView(buffer);
  if (view.byteLength < 12) {
    throw new Error('Invalid LARGE.DAT file: file too small.');
  }

  let littleEndian = false;
  let imageCount = view.getUint16(0, false);
  if (imageCount === 0 || imageCount > 4096 || 2 + imageCount * 10 > view.byteLength) {
    const leCount = view.getUint16(0, true);
    if (leCount > 0 && leCount <= 4096 && 2 + leCount * 10 <= view.byteLength) {
      littleEndian = true;
      imageCount = leCount;
    } else {
      throw new Error('Invalid LARGE.DAT header: unexpected image count.');
    }
  }

  const records: Array<{
    imageName: number;
    tileId: number;
    startBytes: number;
    endBytes: number;
    width: number;
    height: number;
  }> = [];

  for (let i = 0; i < imageCount; i++) {
    const off = 2 + i * 10;
    const imageName = view.getUint16(off, littleEndian);
    const startBytes = view.getUint32(off + 2, littleEndian);
    const height = view.getUint16(off + 6, littleEndian);
    const width = view.getUint16(off + 8, littleEndian);
    records.push({
      imageName,
      tileId: imageName >= 1000 ? imageName - 1000 : imageName,
      startBytes,
      endBytes: view.byteLength,
      width,
      height,
    });
  }

  for (let i = 0; i < records.length; i++) {
    const nextStart = i + 1 < records.length ? records[i + 1].startBytes : view.byteLength;
    records[i].endBytes = Math.min(view.byteLength, Math.max(records[i].startBytes, nextStart));
  }

  const sprites: DecodedSprite[] = [];
  for (const rec of records) {
    if (rec.width <= 0 || rec.height <= 0 || rec.width > 512 || rec.height > 512) continue;
    if (rec.startBytes >= rec.endBytes || rec.endBytes > buffer.byteLength) continue;

    const rgba = new Uint8ClampedArray(rec.width * rec.height * 4);
    const blockLen = rec.endBytes - rec.startBytes;
    const blockView = new DataView(buffer, rec.startBytes, blockLen);

    let offset = 0;
    let rowIdx = 0;
    while (offset + 2 <= blockLen && rowIdx < rec.height) {
      const rowLength = blockView.getUint8(offset);
      const more = blockView.getUint8(offset + 1);
      offset += 2;
      if (offset + rowLength > blockLen) break;

      const rowSlice = new DataView(buffer, rec.startBytes + offset, rowLength);
      const pixels = decodeImageRow(rowSlice);
      const maxX = Math.min(rec.width, pixels.length);
      for (let x = 0; x < maxX; x++) {
        const palIdx = pixels[x];
        if (palIdx === null || palIdx === 0) continue;
        const pBase = palIdx * 4;
        const dst = (rowIdx * rec.width + x) * 4;
        rgba[dst] = paletteRgba[pBase];
        rgba[dst + 1] = paletteRgba[pBase + 1];
        rgba[dst + 2] = paletteRgba[pBase + 2];
        rgba[dst + 3] = paletteRgba[pBase + 3];
      }

      rowIdx += 1;
      offset += rowLength;
      if (more === 2) break;
    }

    sprites.push({
      tileId: rec.tileId,
      imageName: rec.imageName,
      width: rec.width,
      height: rec.height,
      rgba,
    });
  }

  return sprites;
}

function decodedSpriteToCanvas(sprite: DecodedSprite): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = sprite.width;
  canvas.height = sprite.height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const imgData = new ImageData(new Uint8ClampedArray(sprite.rgba), sprite.width, sprite.height);
    ctx.putImageData(imgData, 0, 0);
  }
  return canvas;
}

function canvasToBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Failed to encode sprite PNG.'));
    }, 'image/png');
  });
}

function loadImageFromBlob(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to decode PNG sprite.'));
    };
    img.src = url;
  });
}

const SHIFTED_INDEX_OFFSET = 16;
const SHIFTED_FAST_CYCLE_END = 203;
const FAST_CYCLE_START = 0xab; // 171
const FAST_CYCLE_COUNT = 49;
const SLOW_CYCLE_START = 0xe0; // 224
const SLOW_CYCLE_COUNT = 16;

/**
 * Maps a DOS SimCity 2000 palette index to its Windows master layout index.
 * Ported from OpenSC2K/native/core/assets/src/import/graphics/palette.rs.
 */
export function windowsLayoutIndex(index: number): number {
  if (index < 0) return index;
  if (index <= SHIFTED_FAST_CYCLE_END) return index + SHIFTED_INDEX_OFFSET;
  if (index >= SLOW_CYCLE_START && index < SLOW_CYCLE_START + SLOW_CYCLE_COUNT) return index;
  return 0;
}

/**
 * Detects whether a binary buffer is a SimCity 2000 DOS `SC2000.DAT` archive
 * (16-byte directory entries: 12-byte null-padded ASCII filename + u32 LE offset).
 */
export function isDosSc2kArchive(buffer: ArrayBuffer): boolean {
  if (buffer.byteLength < 64) return false;
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  const firstOff = view.getUint32(12, true);
  if (firstOff < 32 || firstOff > 65536 || firstOff >= buffer.byteLength || firstOff % 16 !== 0) {
    return false;
  }
  let name = '';
  for (let i = 0; i < 12; i++) {
    const ch = bytes[i];
    if (ch === 0) break;
    if (ch < 0x20 || ch > 0x7e) return false;
    name += String.fromCharCode(ch);
  }
  return /^[A-Za-z0-9_]+\.[A-Za-z0-9]{1,4}$/.test(name);
}

/**
 * Extracts embedded files from a SimCity 2000 DOS `SC2000.DAT` container.
 */
export function extractDosSc2kArchive(buffer: ArrayBuffer): Map<string, Uint8Array> {
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  const firstOff = view.getUint32(12, true);
  const entries: Array<{ name: string; off: number }> = [];

  for (let o = 0; o < firstOff && o + 16 <= buffer.byteLength; o += 16) {
    let name = '';
    for (let i = 0; i < 12; i++) {
      const ch = bytes[o + i];
      if (ch === 0) break;
      name += String.fromCharCode(ch);
    }
    const off = view.getUint32(o + 12, true);
    if (!name || off >= buffer.byteLength) break;
    entries.push({ name: name.toUpperCase(), off });
  }

  const out = new Map<string, Uint8Array>();
  for (let i = 0; i < entries.length; i++) {
    const start = entries[i].off;
    const end = i + 1 < entries.length ? entries[i + 1].off : buffer.byteLength;
    if (end >= start && end <= buffer.byteLength) {
      out.set(entries[i].name, bytes.subarray(start, end));
    }
  }
  return out;
}

/**
 * Builds the 256-entry RGBA Windows-layout palette from DOS `MINE.PAL`, `CULT1.RAW`, and `CULT2.RAW`.
 */
export function buildDosWindowsPalette(
  minePal: Uint8Array,
  cult1?: Uint8Array,
  cult2?: Uint8Array
): Uint8ClampedArray {
  const rgba = new Uint8ClampedArray(256 * 4);
  const count = Math.min(256, Math.floor(minePal.length / 3));
  for (let i = 0; i < count; i++) {
    const target = windowsLayoutIndex(i);
    if (target > 0 && target < 256) {
      const dst = target * 4;
      rgba[dst] = minePal[i * 3];
      rgba[dst + 1] = minePal[i * 3 + 1];
      rgba[dst + 2] = minePal[i * 3 + 2];
      rgba[dst + 3] = 255;
    }
  }
  if (cult1 && cult1.length >= FAST_CYCLE_COUNT * 3) {
    for (let i = 0; i < FAST_CYCLE_COUNT; i++) {
      const dst = (FAST_CYCLE_START + i) * 4;
      rgba[dst] = cult1[i * 3];
      rgba[dst + 1] = cult1[i * 3 + 1];
      rgba[dst + 2] = cult1[i * 3 + 2];
      rgba[dst + 3] = 255;
    }
  }
  if (cult2 && cult2.length >= SLOW_CYCLE_COUNT * 3) {
    for (let i = 0; i < SLOW_CYCLE_COUNT; i++) {
      const dst = (SLOW_CYCLE_START + i) * 4;
      rgba[dst] = cult2[i * 3];
      rgba[dst + 1] = cult2[i * 3 + 1];
      rgba[dst + 2] = cult2[i * 3 + 2];
      rgba[dst + 3] = 255;
    }
  }
  return rgba;
}

/**
 * Decodes all large sprites from a DOS SimCity 2000 `SC2000.DAT` archive.
 * Verified opcodes across all 470 sprites:
 * - Row opcodes: 0x10 <rowLen> (rowEnd = pos + 1 + rowLen), 0x00 (end of sprite)
 * - Sub-opcodes: 0x04 <skipCount> (transparent), 0x0c <count> <p0..pN-1> (pixels)
 */
export function decodeDosSc2kDatSprites(buffer: ArrayBuffer): DecodedSprite[] {
  const archive = extractDosSc2kArchive(buffer);
  const minePal = archive.get('MINE.PAL');
  const largeHed = archive.get('LARGE.HED');
  const largeDat = archive.get('LARGE.DAT');
  if (!minePal || !largeHed || !largeDat) {
    throw new Error('SC2000.DAT is missing required MINE.PAL, LARGE.HED, or LARGE.DAT entries.');
  }

  const palette = buildDosWindowsPalette(minePal, archive.get('CULT1.RAW'), archive.get('CULT2.RAW'));
  const hv = new DataView(largeHed.buffer, largeHed.byteOffset, largeHed.byteLength);
  const slotCount = Math.floor(largeHed.byteLength / 8);

  const slots: Array<{ slot: number; off: number; width: number; height: number }> = [];
  for (let slot = 0; slot < slotCount; slot++) {
    const off = hv.getUint32(slot * 8, true);
    if (off === 0xffffffff || off >= largeDat.byteLength) continue;
    const height = hv.getUint8(slot * 8 + 4);
    const width = hv.getUint8(slot * 8 + 5);
    if (width <= 0 || height <= 0) continue;
    slots.push({ slot, off, width, height });
  }

  const sprites: DecodedSprite[] = [];
  for (let i = 0; i < slots.length; i++) {
    const { slot, off, width, height } = slots[i];
    let end = largeDat.byteLength;
    for (let j = i + 1; j < slots.length; j++) {
      if (slots[j].off > off) {
        end = slots[j].off;
        break;
      }
    }
    const slice = largeDat.subarray(off, end);
    const rgba = new Uint8ClampedArray(width * height * 4);

    let pos = 0;
    let y = 0;
    while (pos < slice.length && y < height) {
      const op = slice[pos];
      if (op === 0x00 || op === 0x02) break;
      if (op !== 0x10 || pos + 2 > slice.length) break;

      const rowLen = slice[pos + 1];
      const rowEnd = Math.min(slice.length, pos + 1 + rowLen);
      let rp = pos + 2;
      let x = 0;

      while (rp < rowEnd) {
        const sub = slice[rp++];
        if (sub === 0x04) {
          if (rp >= rowEnd) break;
          x += slice[rp++];
        } else if (sub === 0x0c) {
          if (rp >= rowEnd) break;
          const count = slice[rp++];
          for (let k = 0; k < count && rp < rowEnd; k++) {
            const rawIdx = slice[rp++];
            const winIdx = windowsLayoutIndex(rawIdx);
            if (x < width && rawIdx !== 0 && winIdx > 0) {
              const pBase = winIdx * 4;
              const dst = (y * width + x) * 4;
              rgba[dst] = palette[pBase];
              rgba[dst + 1] = palette[pBase + 1];
              rgba[dst + 2] = palette[pBase + 2];
              rgba[dst + 3] = palette[pBase + 3];
            }
            x += 1;
          }
        } else {
          break;
        }
      }

      pos = rowEnd;
      y += 1;
    }

    sprites.push({
      tileId: slot >= 1000 ? slot - 1000 : slot,
      imageName: slot,
      width,
      height,
      rgba,
    });
  }

  return sprites;
}

/**
 * Automatically detects DOS `SC2000.DAT` vs Win95 `LARGE.DAT` and decodes into Canvas textures.
 */
export function decodeSc2kBufferToTextureMap(
  buffer: ArrayBuffer,
  filename = 'SC2000.DAT'
): { sprites: SpriteTextureMap; packName: string; count: number; decoded: DecodedSprite[] } {
  const isDos = isDosSc2kArchive(buffer);
  const decoded = isDos ? decodeDosSc2kDatSprites(buffer) : decodeLargeDatSprites(buffer);
  const sprites: SpriteTextureMap = new Map();
  if (typeof document !== 'undefined') {
    for (const sp of decoded) {
      sprites.set(sp.tileId, decodedSpriteToCanvas(sp));
    }
  }
  return {
    sprites,
    packName: isDos ? `SimCity 2000 DOS (${filename})` : `SimCity 2000 (${filename})`,
    count: decoded.length,
    decoded,
  };
}

/**
 * Decodes user-selected OpenSC2K / SimCity 2000 files in the browser:
 * - DOS `SC2000.DAT` single-file archive (MINE.PAL + CULT1/2.RAW + LARGE.HED + LARGE.DAT)
 * - Win95 `LARGE.DAT` (+ optional `PAL_MSTR.BMP`)
 * - Or an OpenSC2K `pack.json` (`opensc2k-graphics` / `opensc2k-hd-sprites`) + PNG sprite files
 */
export async function decodeOpenSC2KPackFiles(
  files: FileList | File[]
): Promise<{
  sprites: SpriteTextureMap;
  packName: string;
  count: number;
  pngBlobs: Array<{ tileId: number; blob: Blob }>;
  dosDatFile?: File;
}> {
  const fileArr = Array.from(files);
  const sc2kDat = fileArr.find((f) => f.name.toLowerCase() === 'sc2000.dat');
  const largeDat = fileArr.find((f) => f.name.toLowerCase() === 'large.dat');
  const palBmp = fileArr.find((f) => f.name.toLowerCase() === 'pal_mstr.bmp');
  const packJson = fileArr.find((f) => f.name.toLowerCase() === 'pack.json');

  const sprites: SpriteTextureMap = new Map();
  const pngBlobs: Array<{ tileId: number; blob: Blob }> = [];

  if (sc2kDat) {
    const buf = await sc2kDat.arrayBuffer();
    if (isDosSc2kArchive(buf)) {
      const decoded = decodeDosSc2kDatSprites(buf);
      for (const sp of decoded) {
        const c = decodedSpriteToCanvas(sp);
        sprites.set(sp.tileId, c);
        pngBlobs.push({ tileId: sp.tileId, blob: await canvasToBlob(c) });
      }
      return {
        sprites,
        packName: 'SimCity 2000 DOS (SC2000.DAT)',
        count: sprites.size,
        pngBlobs,
        dosDatFile: sc2kDat,
      };
    }
  }

  // Also check any .dat file that matches DOS SC2000.DAT signature
  for (const f of fileArr) {
    if (!f.name.toLowerCase().endsWith('.dat') || f.name.toLowerCase() === 'large.dat') continue;
    const buf = await f.arrayBuffer();
    if (isDosSc2kArchive(buf)) {
      const decoded = decodeDosSc2kDatSprites(buf);
      for (const sp of decoded) {
        const c = decodedSpriteToCanvas(sp);
        sprites.set(sp.tileId, c);
        pngBlobs.push({ tileId: sp.tileId, blob: await canvasToBlob(c) });
      }
      return {
        sprites,
        packName: `SimCity 2000 DOS (${f.name})`,
        count: sprites.size,
        pngBlobs,
        dosDatFile: f,
      };
    }
  }

  if (largeDat) {
    let palette = SC2K_DEFAULT_PALETTE;
    if (palBmp) {
      try {
        palette = parsePalMstrBmp(await palBmp.arrayBuffer());
      } catch {
        palette = SC2K_DEFAULT_PALETTE;
      }
    }
    const decoded = decodeLargeDatSprites(await largeDat.arrayBuffer(), palette);
    for (const sp of decoded) {
      const c = decodedSpriteToCanvas(sp);
      sprites.set(sp.tileId, c);
      pngBlobs.push({ tileId: sp.tileId, blob: await canvasToBlob(c) });
    }
    return {
      sprites,
      packName: palBmp ? 'SimCity 2000 LARGE.DAT + PAL_MSTR.BMP' : 'SimCity 2000 LARGE.DAT',
      count: sprites.size,
      pngBlobs,
    };
  }

  if (packJson) {
    const manifest = JSON.parse(await packJson.text()) as {
      format?: string;
      name?: string;
      sprites?: Array<{ id: number; png: string }>;
    };
    const byName = new Map<string, File>();
    for (const f of fileArr) {
      byName.set(f.name.toLowerCase(), f);
      const rel = (f as File & { webkitRelativePath?: string }).webkitRelativePath;
      if (rel) {
        const normalized = rel.replace(/\\/g, '/').toLowerCase();
        byName.set(normalized, f);
        const stripped = normalized.split('/').slice(1).join('/');
        if (stripped) byName.set(stripped, f);
      }
    }

    const list = manifest.sprites ?? [];
    for (const rec of list) {
      const targetPath = rec.png.replace(/\\/g, '/').toLowerCase();
      const baseName = targetPath.split('/').pop() ?? targetPath;
      const file = byName.get(targetPath) ?? byName.get(baseName);
      if (!file) continue;
      const tileId = rec.id >= 1000 ? rec.id - 1000 : rec.id;
      const blob = file;
      const img = await loadImageFromBlob(blob);
      sprites.set(tileId, img);
      pngBlobs.push({ tileId, blob });
    }
    return {
      sprites,
      packName: manifest.name || 'OpenSC2K Sprite Pack',
      count: sprites.size,
      pngBlobs,
    };
  }

  // Fallback: direct numeric PNG uploads (e.g. 1112.png or 112.png)
  for (const f of fileArr) {
    if (!f.name.toLowerCase().endsWith('.png')) continue;
    const match = f.name.match(/(\d+)\.png$/i);
    if (!match) continue;
    const rawId = Number(match[1]);
    const tileId = rawId >= 1000 ? rawId - 1000 : rawId;
    const img = await loadImageFromBlob(f);
    sprites.set(tileId, img);
    pngBlobs.push({ tileId, blob: f });
  }

  if (sprites.size === 0) {
    throw new Error('No supported sprites found. Select LARGE.DAT (optional PAL_MSTR.BMP) or an OpenSC2K pack.json with PNG sprites.');
  }

  return {
    sprites,
    packName: 'Custom PNG Sprite Set',
    count: sprites.size,
    pngBlobs,
  };
}
