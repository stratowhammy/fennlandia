import { REGION_SPLIT, TILE_HEIGHT, TILE_WIDTH, WORLD_SIZE } from './opensc2kCatalog';

export interface IsoPoint {
  sx: number;
  sy: number;
}

export interface GridCoord {
  x: number;
  y: number;
}

export interface GridFootprint {
  x: number;
  y: number;
  size: number;
}

export function gridToIso(x: number, y: number, tileW = TILE_WIDTH, tileH = TILE_HEIGHT): IsoPoint {
  return {
    sx: (x - y) * (tileW / 2),
    sy: (x + y) * (tileH / 2),
  };
}

export function isoToGrid(sx: number, sy: number, tileW = TILE_WIDTH, tileH = TILE_HEIGHT): GridCoord {
  const halfW = tileW / 2;
  const halfH = tileH / 2;
  return {
    x: Math.floor((sx / halfW + sy / halfH) / 2),
    y: Math.floor((sy / halfH - sx / halfW) / 2),
  };
}

export type MapRotation = 0 | 1 | 2 | 3;

export function rotateGridCoord(
  x: number,
  y: number,
  rotation: MapRotation,
  size = 1
): GridCoord {
  switch (rotation) {
    case 1:
      return { x: WORLD_SIZE - y - size, y: x };
    case 2:
      return { x: WORLD_SIZE - x - size, y: WORLD_SIZE - y - size };
    case 3:
      return { x: y, y: WORLD_SIZE - x - size };
    case 0:
    default:
      return { x, y };
  }
}

export function unrotateGridCoord(
  rx: number,
  ry: number,
  rotation: MapRotation,
  size = 1
): GridCoord {
  switch (rotation) {
    case 1:
      return { x: ry, y: WORLD_SIZE - rx - size };
    case 2:
      return { x: WORLD_SIZE - rx - size, y: WORLD_SIZE - ry - size };
    case 3:
      return { x: WORLD_SIZE - ry - size, y: rx };
    case 0:
    default:
      return { x: rx, y: ry };
  }
}

export function getRegionIdForCoord(
  x: number,
  y: number
): 'region-1' | 'region-2' | 'region-3' | 'region-4' | null {
  if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || x >= WORLD_SIZE || y < 0 || y >= WORLD_SIZE) {
    return null;
  }
  const east = x >= REGION_SPLIT;
  const south = y >= REGION_SPLIT;
  if (!east && !south) return 'region-1';
  if (east && !south) return 'region-2';
  if (!east && south) return 'region-3';
  return 'region-4';
}

export function footprintFitsSingleRegion(
  x: number,
  y: number,
  size: number
): { valid: boolean; regionId: 'region-1' | 'region-2' | 'region-3' | 'region-4' | null } {
  if (!Number.isInteger(x) || !Number.isInteger(y) || !Number.isInteger(size) || size < 1 || size > 4) {
    return { valid: false, regionId: null };
  }
  const topLeftRegion = getRegionIdForCoord(x, y);
  if (!topLeftRegion) return { valid: false, regionId: null };
  for (let dx = 0; dx < size; dx++) {
    for (let dy = 0; dy < size; dy++) {
      if (getRegionIdForCoord(x + dx, y + dy) !== topLeftRegion) {
        return { valid: false, regionId: null };
      }
    }
  }
  return { valid: true, regionId: topLeftRegion };
}

export function footprintsOverlap(a: GridFootprint, b: GridFootprint): boolean {
  const aMaxX = a.x + a.size - 1;
  const aMaxY = a.y + a.size - 1;
  const bMaxX = b.x + b.size - 1;
  const bMaxY = b.y + b.size - 1;
  return a.x <= bMaxX && aMaxX >= b.x && a.y <= bMaxY && aMaxY >= b.y;
}
