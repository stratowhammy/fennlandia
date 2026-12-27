import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  rotateGridCoord,
  unrotateGridCoord,
  type MapRotation,
} from '../../src/worldmap/isoMath';
import {
  decodeDosSc2kDatSprites,
  decodeLargeDatSprites,
  isDosSc2kArchive,
  SC2K_DEFAULT_PALETTE,
  windowsLayoutIndex,
} from '../../src/worldmap/opensc2kImporter';

describe('OpenSC2K rotation math & LARGE.DAT decoder', () => {
  it('round-trips rotateGridCoord and unrotateGridCoord for all 4 rotations and footprint sizes 1-4', () => {
    const rotations: MapRotation[] = [0, 1, 2, 3];
    const sizes = [1, 2, 3, 4];
    for (const rot of rotations) {
      for (const size of sizes) {
        const samples = [
          { x: 0, y: 0 },
          { x: 10, y: 5 },
          { x: 22, y: 21 },
          { x: 48 - size, y: 48 - size },
        ];
        for (const s of samples) {
          const r = rotateGridCoord(s.x, s.y, rot, size);
          const back = unrotateGridCoord(r.x, r.y, rot, size);
          expect(back).toEqual(s);
        }
      }
    }
  });

  it('decodes a synthetic SimCity 2000 LARGE.DAT binary sprite buffer into RGBA pixels', () => {
    // 1 sprite: imageName = 1112 (tileId 112), width = 4, height = 2
    // Row 0: mode 0x00, pad=1, len=2, extra=0, pixels=[10, 20] (6 bytes) -> rowLen=6, more=1 (8 bytes)
    // Row 1: mode 0x04, len=4, pixels=[15, 15, 25, 0] (6 bytes) -> rowLen=6, more=2 (8 bytes)
    const row0 = [6, 1, 1, 0x00, 2, 0x00, 10, 20];
    const row1 = [6, 2, 4, 0x04, 15, 15, 25, 0];
    const headerSize = 2 + 10;
    const totalSize = headerSize + row0.length + row1.length;
    const buf = new ArrayBuffer(totalSize);
    const view = new DataView(buf);
    const bytes = new Uint8Array(buf);

    // Big-endian header
    view.setUint16(0, 1, false); // imageCount = 1
    view.setUint16(2, 1112, false); // imageName = 1112 -> tileId = 112
    view.setUint32(4, headerSize, false); // startBytes = 12
    view.setUint16(8, 2, false); // height = 2
    view.setUint16(10, 4, false); // width = 4

    bytes.set(row0, headerSize);
    bytes.set(row1, headerSize + row0.length);

    const decoded = decodeLargeDatSprites(buf, SC2K_DEFAULT_PALETTE);
    expect(decoded).toHaveLength(1);
    expect(decoded[0].tileId).toBe(112);
    expect(decoded[0].width).toBe(4);
    expect(decoded[0].height).toBe(2);

    const px = (x: number, y: number) => {
      const i = (y * 4 + x) * 4;
      return Array.from(decoded[0].rgba.slice(i, i + 4));
    };
    const pal = (idx: number) => Array.from(SC2K_DEFAULT_PALETTE.slice(idx * 4, idx * 4 + 4));

    // Row 0: [transparent, pal(10), pal(20), transparent]
    expect(px(0, 0)[3]).toBe(0);
    expect(px(1, 0)).toEqual(pal(10));
    expect(px(2, 0)).toEqual(pal(20));
    expect(px(3, 0)[3]).toBe(0);

    // Row 1: [pal(15), pal(15), pal(25), transparent]
    expect(px(0, 1)).toEqual(pal(15));
    expect(px(1, 1)).toEqual(pal(15));
    expect(px(2, 1)).toEqual(pal(25));
    expect(px(3, 1)[3]).toBe(0);
  });

  it('decodes the real DOS SC2000.DAT archive (470 sprites + authentic blue water) when present', () => {
    const datPath = path.resolve(process.cwd(), 'data', 'SC2000.DAT');
    if (!fs.existsSync(datPath)) return;

    const raw = fs.readFileSync(datPath);
    const ab = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength);
    expect(isDosSc2kArchive(ab)).toBe(true);
    expect(windowsLayoutIndex(0x6b)).toBe(0x6b + 16);

    const sprites = decodeDosSc2kDatSprites(ab);
    expect(sprites.length).toBe(470);

    const byId = new Map(sprites.map((s) => [s.tileId, s]));
    const expectedDims: Array<[number, number, number]> = [
      [112, 32, 18],
      [141, 64, 39],
      [148, 64, 33],
      [189, 96, 86],
      [208, 96, 77],
      [256, 32, 17],
      [270, 32, 17],
    ];
    for (const [id, w, h] of expectedDims) {
      const sp = byId.get(id);
      expect(sp, `sprite #${id}`).toBeDefined();
      expect(sp!.width).toBe(w);
      expect(sp!.height).toBe(h);
      let opaque = 0;
      for (let i = 3; i < sp!.rgba.length; i += 4) {
        if (sp!.rgba[i] > 0) opaque++;
      }
      expect(opaque).toBeGreaterThan(20);
    }

    // Verify water tile #270 renders predominantly blue (not green from unshifted MINE.PAL!)
    const water = byId.get(270)!;
    let blueDominant = 0;
    let totalOpaque = 0;
    for (let i = 0; i < water.rgba.length; i += 4) {
      if (water.rgba[i + 3] === 0) continue;
      totalOpaque++;
      if (water.rgba[i + 2] > water.rgba[i] && water.rgba[i + 2] > water.rgba[i + 1]) {
        blueDominant++;
      }
    }
    expect(blueDominant / totalOpaque).toBeGreaterThan(0.8);
  });
});
