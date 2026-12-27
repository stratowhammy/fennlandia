import {
  getBuildingByTileId,
  REGION_SPLIT,
  TILE_HEIGHT,
  TILE_WIDTH,
  WORLD_SIZE,
  type OpenSC2KBuildingDef,
  type WorldTerrainType,
} from './opensc2kCatalog';
import {
  footprintFitsSingleRegion,
  footprintsOverlap,
  gridToIso,
  rotateGridCoord,
  type MapRotation,
} from './isoMath';
import { getBuiltInBuildingSprite } from './sc2kPixelSprites';
import type { SpriteTextureMap } from './opensc2kImporter';
import type { WorldProperty, WorldRegion, WorldTerrainTile } from '../api/worldMapClient';

const ELEV_PX = 10;
const ISLAND_SKIRT_PX = 34;

export type RenderActiveTool =
  | { kind: 'inspect' }
  | { kind: 'pan' }
  | { kind: 'bulldoze' }
  | { kind: 'raise' }
  | { kind: 'lower' }
  | { kind: 'terrain'; terrainType: WorldTerrainType; tileId: number }
  | { kind: 'building'; def: OpenSC2KBuildingDef };

export interface RenderWorldMapParams {
  width: number;
  height: number;
  dpr: number;
  panX: number;
  panY: number;
  zoom: number;
  rotation: MapRotation;
  animTick: number;
  regions: WorldRegion[];
  terrainTiles: WorldTerrainTile[];
  properties: WorldProperty[];
  viewerAccount: string;
  selectedPropertyId: string | null;
  showRegions: boolean;
  showOwnership: boolean;
  hoverCoord: { x: number; y: number } | null;
  activeTool: RenderActiveTool;
  importedSprites?: SpriteTextureMap;
}

export interface RenderMiniMapParams {
  width: number;
  height: number;
  dpr: number;
  rotation: MapRotation;
  regions: WorldRegion[];
  terrainTiles: WorldTerrainTile[];
  properties: WorldProperty[];
  viewerAccount: string;
  viewportNorm?: { cx: number; cy: number; w: number; h: number };
}

function drawDiamondAt(
  ctx: CanvasRenderingContext2D,
  rx: number,
  ry: number,
  size: number,
  zPx: number,
  fill?: string,
  stroke?: string,
  lineWidth = 1
) {
  const top = gridToIso(rx, ry);
  const right = gridToIso(rx + size, ry);
  const bottom = gridToIso(rx + size, ry + size);
  const left = gridToIso(rx, ry + size);
  ctx.beginPath();
  ctx.moveTo(top.sx, top.sy - zPx);
  ctx.lineTo(right.sx, right.sy - zPx);
  ctx.lineTo(bottom.sx, bottom.sy - zPx);
  ctx.lineTo(left.sx, left.sy - zPx);
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
}

function drawCliffFaceSW(
  ctx: CanvasRenderingContext2D,
  rx: number,
  ry: number,
  topZ: number,
  botZ: number,
  fill = '#9c7b54'
) {
  const left = gridToIso(rx, ry + 1);
  const bottom = gridToIso(rx + 1, ry + 1);
  ctx.beginPath();
  ctx.moveTo(left.sx, left.sy - topZ);
  ctx.lineTo(bottom.sx, bottom.sy - topZ);
  ctx.lineTo(bottom.sx, bottom.sy - botZ);
  ctx.lineTo(left.sx, left.sy - botZ);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = 'rgba(42, 30, 18, 0.35)';
  ctx.lineWidth = 0.6;
  ctx.stroke();
}

function drawCliffFaceSE(
  ctx: CanvasRenderingContext2D,
  rx: number,
  ry: number,
  topZ: number,
  botZ: number,
  fill = '#6f5436'
) {
  const bottom = gridToIso(rx + 1, ry + 1);
  const right = gridToIso(rx + 1, ry);
  ctx.beginPath();
  ctx.moveTo(bottom.sx, bottom.sy - topZ);
  ctx.lineTo(right.sx, right.sy - topZ);
  ctx.lineTo(right.sx, right.sy - botZ);
  ctx.lineTo(bottom.sx, bottom.sy - botZ);
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = 'rgba(42, 30, 18, 0.45)';
  ctx.lineWidth = 0.6;
  ctx.stroke();
}

function getSourceDims(src: CanvasImageSource): { w: number; h: number } {
  const el = src as HTMLCanvasElement & HTMLImageElement & ImageBitmap;
  return {
    w: el.width || el.naturalWidth || 64,
    h: el.height || el.naturalHeight || 64,
  };
}

function pickAutoTileId(
  baseType: 'road' | 'rail' | 'power' | 'highway',
  hasN: boolean,
  hasE: boolean,
  hasS: boolean,
  hasW: boolean
): number {
  if (baseType === 'highway') {
    return (hasW || hasE) && !(hasN || hasS) ? 74 : 73;
  }
  const base =
    baseType === 'road'
      ? { ns: 29, ew: 30, ne: 35, es: 36, sw: 37, wn: 38, wne: 39, nes: 40, esw: 41, swn: 42, all: 43 }
      : baseType === 'rail'
        ? { ns: 44, ew: 45, ne: 50, es: 51, sw: 52, wn: 53, wne: 54, nes: 55, esw: 56, swn: 57, all: 58 }
        : { ns: 14, ew: 15, ne: 20, es: 21, sw: 22, wn: 23, wne: 24, nes: 25, esw: 26, swn: 27, all: 28 };

  const count = Number(hasN) + Number(hasE) + Number(hasS) + Number(hasW);
  if (count === 4) return base.all;
  if (count === 3) {
    if (!hasS) return base.wne;
    if (!hasW) return base.nes;
    if (!hasN) return base.esw;
    return base.swn;
  }
  if (count === 2) {
    if (hasN && hasE) return base.ne;
    if (hasE && hasS) return base.es;
    if (hasS && hasW) return base.sw;
    if (hasW && hasN) return base.wn;
    if (hasW && hasE) return base.ew;
    return base.ns;
  }
  return (hasW || hasE) && !(hasN || hasS) ? base.ew : base.ns;
}

function drawSc2kTileSprite(
  ctx: CanvasRenderingContext2D,
  sprite: CanvasImageSource,
  rx: number,
  ry: number,
  zPx: number
): void {
  const dims = getSourceDims(sprite);
  const scale = TILE_WIDTH / dims.w;
  const dw = Math.round(dims.w * scale);
  const dh = Math.round(dims.h * scale);
  const anchor = gridToIso(rx + 1, ry + 1);
  ctx.drawImage(sprite, Math.round(anchor.sx - dw / 2), Math.round(anchor.sy - zPx - dh + 1), dw, dh);
}

export function renderWorldMapCanvas(
  ctx: CanvasRenderingContext2D,
  params: RenderWorldMapParams
): void {
  const {
    width,
    height,
    dpr,
    panX,
    panY,
    zoom,
    rotation,
    animTick,
    regions,
    terrainTiles,
    properties,
    viewerAccount,
    selectedPropertyId,
    showRegions,
    showOwnership,
    hoverCoord,
    activeTool,
    importedSprites,
  } = params;

  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.imageSmoothingEnabled = false;

  // Classic SC2K deep slate background void
  ctx.fillStyle = '#1e2430';
  ctx.fillRect(0, 0, width, height);

  ctx.translate(width / 2 + panX, 46 + panY);
  ctx.scale(zoom, zoom);

  // Build world-space terrain lookups
  const terrainMap = new Map<string, WorldTerrainType>();
  const elevMap = new Map<string, number>();
  for (const t of terrainTiles) {
    const key = `${t.x},${t.y}`;
    terrainMap.set(key, t.terrain_type);
    elevMap.set(key, Math.max(0, Math.min(5, Number(t.elevation ?? 0))));
  }

  // Build rotated-space grid for fast back-to-front draw & neighbor queries
  const rTerrain: WorldTerrainType[] = new Array(WORLD_SIZE * WORLD_SIZE);
  const rElev: number[] = new Array(WORLD_SIZE * WORLD_SIZE);
  const rOrigX: number[] = new Array(WORLD_SIZE * WORLD_SIZE);
  const rOrigY: number[] = new Array(WORLD_SIZE * WORLD_SIZE);

  for (let wy = 0; wy < WORLD_SIZE; wy++) {
    for (let wx = 0; wx < WORLD_SIZE; wx++) {
      const r = rotateGridCoord(wx, wy, rotation, 1);
      const idx = r.y * WORLD_SIZE + r.x;
      const key = `${wx},${wy}`;
      rTerrain[idx] = terrainMap.get(key) ?? 'grass';
      rElev[idx] = elevMap.get(key) ?? 0;
      rOrigX[idx] = wx;
      rOrigY[idx] = wy;
    }
  }

  const getRTerrain = (rx: number, ry: number): WorldTerrainType | null => {
    if (rx < 0 || rx >= WORLD_SIZE || ry < 0 || ry >= WORLD_SIZE) return null;
    return rTerrain[ry * WORLD_SIZE + rx];
  };
  const getRElev = (rx: number, ry: number): number => {
    if (rx < 0 || rx >= WORLD_SIZE || ry < 0 || ry >= WORLD_SIZE) return 0;
    return rElev[ry * WORLD_SIZE + rx];
  };

  const regionById = new Map<string, WorldRegion>(regions.map((r) => [r.id, r]));

  // 1. Base terrain slab (back-to-front in rotated view coordinates)
  for (let ry = 0; ry < WORLD_SIZE; ry++) {
    for (let rx = 0; rx < WORLD_SIZE; rx++) {
      const idx = ry * WORLD_SIZE + rx;
      const tType = rTerrain[idx];
      const elev = rElev[idx];
      const wx = rOrigX[idx];
      const wy = rOrigY[idx];
      const zPx = elev * ELEV_PX;
      const checker = (wx + wy) % 2 === 0;

      // SC2K muted earth & grass palette
      let fill = checker ? '#649844' : '#5b8e3e';
      if (tType === 'water') {
        const shimmer = (wx * 3 + wy * 5 + Math.floor(animTick / 4)) % 7 === 0;
        fill = shimmer ? '#3b82d6' : checker ? '#245aa8' : '#1f4f96';
      } else if (tType === 'park') {
        fill = '#48a868';
      } else if (tType === 'trees') {
        fill = '#477a33';
      } else if (tType === 'road') {
        fill = '#52565c';
      } else if (tType === 'highway') {
        fill = '#383d44';
      } else if (tType === 'rail') {
        fill = '#7a6e5e';
      } else if (tType === 'power') {
        fill = checker ? '#649844' : '#5b8e3e';
      }

      // Draw 3D earthen cliff faces on front edges (elevated tile drop OR map island cutaway)
      const southElev = ry < WORLD_SIZE - 1 ? getRElev(rx, ry + 1) : -1;
      const eastElev = rx < WORLD_SIZE - 1 ? getRElev(rx + 1, ry) : -1;
      if (ry === WORLD_SIZE - 1) {
        drawCliffFaceSW(ctx, rx, ry, zPx, -ISLAND_SKIRT_PX, '#8e6d48');
        drawCliffFaceSW(ctx, rx, ry, -ISLAND_SKIRT_PX + 10, -ISLAND_SKIRT_PX, '#4f3a24');
      } else if (elev > southElev) {
        drawCliffFaceSW(ctx, rx, ry, zPx, southElev * ELEV_PX, '#9c7b54');
      }

      if (rx === WORLD_SIZE - 1) {
        drawCliffFaceSE(ctx, rx, ry, zPx, -ISLAND_SKIRT_PX, '#684e30');
        drawCliffFaceSE(ctx, rx, ry, -ISLAND_SKIRT_PX + 10, -ISLAND_SKIRT_PX, '#3d2c1b');
      } else if (elev > eastElev) {
        drawCliffFaceSE(ctx, rx, ry, zPx, eastElev * ELEV_PX, '#745838');
      }

      const hasAuthenticTerrain = Boolean(importedSprites?.has(256));
      const grassSprite = hasAuthenticTerrain ? importedSprites!.get(256) : undefined;
      const waterSprite = hasAuthenticTerrain ? importedSprites!.get(270) : undefined;

      if (hasAuthenticTerrain && grassSprite) {
        if (tType === 'water' && waterSprite) {
          drawSc2kTileSprite(ctx, waterSprite, rx, ry, zPx);
        } else {
          drawSc2kTileSprite(ctx, grassSprite, rx, ry, zPx);
          if (tType === 'trees') {
            const treeId = 6 + ((wx * 3 + wy * 7) % 7);
            const treeSp = importedSprites!.get(treeId) ?? importedSprites!.get(6);
            if (treeSp) drawSc2kTileSprite(ctx, treeSp, rx, ry, zPx);
          } else if (tType === 'park') {
            const parkSp = importedSprites!.get(13);
            if (parkSp) drawSc2kTileSprite(ctx, parkSp, rx, ry, zPx);
          } else if (tType === 'road' || tType === 'highway' || tType === 'rail' || tType === 'power') {
            const hasN = getRTerrain(rx, ry - 1) === tType;
            const hasS = getRTerrain(rx, ry + 1) === tType;
            const hasW = getRTerrain(rx - 1, ry) === tType;
            const hasE = getRTerrain(rx + 1, ry) === tType;
            const autoId = pickAutoTileId(tType, hasN, hasE, hasS, hasW);
            const sp = importedSprites!.get(autoId) ?? importedSprites!.get(tType === 'road' ? 29 : tType === 'rail' ? 44 : tType === 'power' ? 14 : 73);
            if (sp) drawSc2kTileSprite(ctx, sp, rx, ry, zPx);

            if ((tType === 'road' || tType === 'highway') && (hasN || hasS || hasW || hasE) && (wx * 7 + wy * 13) % 5 === 0) {
              const phase = ((animTick * 0.08 + (wx + wy) * 0.37) % 1);
              const carColor = ['#ef4444', '#f8fafc', '#facc15', '#38bdf8'][(wx + wy) % 4];
              let cx = rx + 0.5;
              let cy = ry + 0.5;
              if (hasE) cx = rx + 0.1 + phase * 0.8;
              else if (hasS) cy = ry + 0.1 + phase * 0.8;
              else if (hasW) cx = rx + 0.9 - phase * 0.8;
              else if (hasN) cy = ry + 0.9 - phase * 0.8;
              const cp = gridToIso(cx, cy);
              ctx.fillStyle = carColor;
              ctx.fillRect(Math.round(cp.sx - 2), Math.round(cp.sy - zPx - 2), 4, 3);
            }
          }
        }

        // Subtle quadrant tint when Borders overlay is on
        if (showRegions && tType === 'grass') {
          const reg =
            wx < REGION_SPLIT && wy < REGION_SPLIT
              ? regionById.get('region-1')
              : wx >= REGION_SPLIT && wy < REGION_SPLIT
                ? regionById.get('region-2')
                : wx < REGION_SPLIT && wy >= REGION_SPLIT
                  ? regionById.get('region-3')
                  : regionById.get('region-4');
          if (reg) {
            drawDiamondAt(ctx, rx, ry, 1, zPx, `${reg.color}16`, 'rgba(30, 36, 48, 0.12)', 0.5);
          }
        }

        if (tType === 'water') {
          const phase = (animTick + wx * 2 + wy * 3) % 16;
          if (phase < 4) {
            const c = gridToIso(rx + 0.5, ry + 0.5);
            ctx.strokeStyle = 'rgba(186, 230, 253, 0.45)';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(c.sx - 7 + phase, c.sy - zPx - 1);
            ctx.lineTo(c.sx + 1 + phase, c.sy - zPx - 1);
            ctx.stroke();
          }
        }
        continue;
      }

      drawDiamondAt(ctx, rx, ry, 1, zPx, fill, 'rgba(30, 36, 48, 0.22)', 0.6);

      // Subtle quadrant tint when Borders overlay is on
      if (showRegions && tType === 'grass') {
        const reg =
          wx < REGION_SPLIT && wy < REGION_SPLIT
            ? regionById.get('region-1')
            : wx >= REGION_SPLIT && wy < REGION_SPLIT
              ? regionById.get('region-2')
              : wx < REGION_SPLIT && wy >= REGION_SPLIT
                ? regionById.get('region-3')
                : regionById.get('region-4');
        if (reg) {
          drawDiamondAt(ctx, rx, ry, 1, zPx, `${reg.color}18`);
        }
      }

      // Roads & Highways with sidewalks, yellow centerlines, and animated cars
      if (tType === 'road' || tType === 'highway') {
        const c = gridToIso(rx + 0.5, ry + 0.5);
        const isHwy = tType === 'highway';
        const hasN = getRTerrain(rx, ry - 1) === tType;
        const hasS = getRTerrain(rx, ry + 1) === tType;
        const hasW = getRTerrain(rx - 1, ry) === tType;
        const hasE = getRTerrain(rx + 1, ry) === tType;

        // SC2K sidewalk border
        drawDiamondAt(ctx, rx, ry, 1, zPx, '#9a9890');
        drawDiamondAt(ctx, rx + 0.14, ry + 0.14, 0.72, zPx, isHwy ? '#383d44' : '#52565c');

        ctx.strokeStyle = isHwy ? '#facc15' : '#e8c840';
        ctx.lineWidth = isHwy ? 2 : 1.2;
        ctx.setLineDash(isHwy ? [] : [4, 4]);
        const dirs: Array<[boolean, number, number]> = [
          [hasN, rx + 0.5, ry],
          [hasS, rx + 0.5, ry + 1],
          [hasW, rx, ry + 0.5],
          [hasE, rx + 1, ry + 0.5],
        ];
        for (const [on, tx, ty] of dirs) {
          if (!on) continue;
          const p = gridToIso(tx, ty);
          ctx.beginPath();
          ctx.moveTo(c.sx, c.sy - zPx);
          ctx.lineTo(p.sx, p.sy - zPx);
          ctx.stroke();
        }
        ctx.setLineDash([]);

        // Tiny animated SC2K pixel cars on connected road tiles
        if ((hasN || hasS || hasW || hasE) && (wx * 7 + wy * 13) % 5 === 0) {
          const phase = ((animTick * 0.08 + (wx + wy) * 0.37) % 1);
          const carColor = ['#ef4444', '#f8fafc', '#facc15', '#38bdf8'][(wx + wy) % 4];
          let cx = rx + 0.5;
          let cy = ry + 0.5;
          if (hasE) cx = rx + 0.1 + phase * 0.8;
          else if (hasS) cy = ry + 0.1 + phase * 0.8;
          else if (hasW) cx = rx + 0.9 - phase * 0.8;
          else if (hasN) cy = ry + 0.9 - phase * 0.8;
          const cp = gridToIso(cx, cy);
          ctx.fillStyle = carColor;
          ctx.fillRect(Math.round(cp.sx - 2), Math.round(cp.sy - zPx - 2), 4, 3);
        }
      } else if (tType === 'rail') {
        const c = gridToIso(rx + 0.5, ry + 0.5);
        ctx.strokeStyle = '#d6d3d1';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(c.sx - 10, c.sy - zPx - 4);
        ctx.lineTo(c.sx + 10, c.sy - zPx + 4);
        ctx.stroke();
        ctx.strokeStyle = '#57534e';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(c.sx - 10, c.sy - zPx + 4);
        ctx.lineTo(c.sx + 10, c.sy - zPx - 4);
        ctx.stroke();
      } else if (tType === 'trees') {
        const c = gridToIso(rx + 0.5, ry + 0.5);
        const offsets = [[-8, -2], [6, 0], [0, -7]];
        for (const [ox, oy] of offsets) {
          ctx.fillStyle = '#4e3620';
          ctx.fillRect(Math.round(c.sx + ox - 1), Math.round(c.sy - zPx + oy - 3), 2, 4);
          ctx.fillStyle = '#255220';
          ctx.beginPath();
          ctx.arc(c.sx + ox, c.sy - zPx + oy - 6, 6, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = '#4a8e36';
          ctx.beginPath();
          ctx.arc(c.sx + ox - 1.5, c.sy - zPx + oy - 8, 3.5, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (tType === 'power') {
        const c = gridToIso(rx + 0.5, ry + 0.5);
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(c.sx - 4, c.sy - zPx + 2);
        ctx.lineTo(c.sx, c.sy - zPx - 18);
        ctx.lineTo(c.sx + 4, c.sy - zPx + 2);
        ctx.moveTo(c.sx - 9, c.sy - zPx - 13);
        ctx.lineTo(c.sx + 9, c.sy - zPx - 13);
        ctx.stroke();
        // Wires to neighbors
        ctx.strokeStyle = 'rgba(226, 232, 240, 0.7)';
        ctx.lineWidth = 0.8;
        if (getRTerrain(rx + 1, ry) === 'power') {
          const np = gridToIso(rx + 1.5, ry + 0.5);
          ctx.beginPath();
          ctx.moveTo(c.sx + 6, c.sy - zPx - 13);
          ctx.quadraticCurveTo((c.sx + np.sx) / 2, (c.sy + np.sy) / 2 - zPx - 6, np.sx - 6, np.sy - zPx - 13);
          ctx.stroke();
        }
        if (getRTerrain(rx, ry + 1) === 'power') {
          const np = gridToIso(rx + 0.5, ry + 1.5);
          ctx.beginPath();
          ctx.moveTo(c.sx - 6, c.sy - zPx - 13);
          ctx.quadraticCurveTo((c.sx + np.sx) / 2, (c.sy + np.sy) / 2 - zPx - 6, np.sx + 6, np.sy - zPx - 13);
          ctx.stroke();
        }
      } else if (tType === 'water') {
        // Subtle animated wave glints
        const phase = (animTick + wx * 2 + wy * 3) % 16;
        if (phase < 4) {
          const c = gridToIso(rx + 0.5, ry + 0.5);
          ctx.strokeStyle = 'rgba(186, 230, 253, 0.55)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(c.sx - 7 + phase, c.sy - zPx - 1);
          ctx.lineTo(c.sx + 1 + phase, c.sy - zPx - 1);
          ctx.stroke();
        }
      }
    }
  }

  // 2. Regional Border Stripes (rotated with camera)
  if (showRegions) {
    ctx.save();
    ctx.setLineDash([8, 6]);
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';

    const b1a = rotateGridCoord(REGION_SPLIT, 0, rotation, 1);
    const b1b = rotateGridCoord(REGION_SPLIT, WORLD_SIZE - 1, rotation, 1);
    const p1a = gridToIso(b1a.x + (rotation === 2 ? 1 : 0), b1a.y + (rotation === 3 ? 1 : 0));
    const p1b = gridToIso(b1b.x + (rotation === 2 ? 1 : 0), b1b.y + (rotation === 1 ? 0 : 1));
    ctx.beginPath(); ctx.moveTo(p1a.sx, p1a.sy); ctx.lineTo(p1b.sx, p1b.sy); ctx.stroke();

    const b2a = rotateGridCoord(0, REGION_SPLIT, rotation, 1);
    const b2b = rotateGridCoord(WORLD_SIZE - 1, REGION_SPLIT, rotation, 1);
    const p2a = gridToIso(b2a.x + (rotation === 1 ? 1 : 0), b2a.y + (rotation === 3 ? 0 : 0));
    const p2b = gridToIso(b2b.x + (rotation === 1 ? 1 : 1), b2b.y + (rotation === 2 ? 1 : 0));
    ctx.beginPath(); ctx.moveTo(p2a.sx, p2a.sy); ctx.lineTo(p2b.sx, p2b.sy); ctx.stroke();
    ctx.restore();
  }

  // 3. Depth-sorted buildings in rotated view space
  const rotatedProps = properties
    .map((prop) => {
      const r = rotateGridCoord(prop.x, prop.y, rotation, prop.footprint_size);
      const baseElev = elevMap.get(`${prop.x},${prop.y}`) ?? 0;
      return { prop, rx: r.x, ry: r.y, baseElev };
    })
    .sort((a, b) => (a.rx + a.ry + a.prop.footprint_size) - (b.rx + b.ry + b.prop.footprint_size));

  for (const { prop, rx, ry, baseElev } of rotatedProps) {
    const def = getBuildingByTileId(prop.opensc2k_tile_id);
    if (!def) continue;
    const size = prop.footprint_size;
    const zPx = baseElev * ELEV_PX;
    const selected = prop.id === selectedPropertyId;

    // Ownership pad ring under building
    if (showOwnership && def.category !== 'civic') {
      let padStroke = '#10b981';
      let padFill = 'rgba(16, 185, 129, 0.25)';
      if (prop.owner_account === viewerAccount) {
        padStroke = '#0ea5e9';
        padFill = 'rgba(14, 165, 233, 0.30)';
      } else if (prop.owner_account) {
        padStroke = '#f59e0b';
        padFill = 'rgba(245, 158, 11, 0.26)';
      }
      drawDiamondAt(ctx, rx, ry, size, zPx, padFill, selected ? '#facc15' : padStroke, selected ? 3 : 1.6);
    } else if (selected) {
      drawDiamondAt(ctx, rx, ry, size, zPx, 'rgba(250, 204, 21, 0.24)', '#facc15', 3);
    }

    // Draw imported OpenSC2K/SC2000.DAT sprite if loaded, else crisp built-in SC2K pixel-art sprite
    const sprite = importedSprites?.get(prop.opensc2k_tile_id) ?? getBuiltInBuildingSprite(prop.opensc2k_tile_id);
    const anchor = gridToIso(rx + size, ry + size);
    if (sprite) {
      const grassSp = importedSprites?.get(256);
      if (importedSprites?.has(prop.opensc2k_tile_id) && grassSp) {
        for (let dx = 0; dx < size; dx++) {
          for (let dy = 0; dy < size; dy++) {
            drawSc2kTileSprite(ctx, grassSp, rx + dx, ry + dy, zPx);
          }
        }
      }
      const dims = getSourceDims(sprite);
      // Scale imported SC2000.DAT sprites cleanly to footprint width (exact 2x integer pixel scale)
      const targetW = importedSprites?.has(prop.opensc2k_tile_id) ? size * TILE_WIDTH : dims.w;
      const scale = targetW / dims.w;
      const dw = Math.round(dims.w * scale);
      const dh = Math.round(dims.h * scale);
      ctx.drawImage(sprite, Math.round(anchor.sx - dw / 2), Math.round(anchor.sy - zPx - dh + 2), dw, dh);
    } else {
      drawDiamondAt(ctx, rx, ry, size, zPx, def.wallColor, '#1e293b', 1.2);
    }

    // Live animations: wind turbine blades & factory smoke puffs
    if (def.tileId === 200) {
      const hub = gridToIso(rx + 0.5, ry + 0.5);
      const hy = hub.sy - zPx - 46;
      const angBase = animTick * 0.14;
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 2.4;
      for (let i = 0; i < 3; i++) {
        const ang = angBase + (i * Math.PI * 2) / 3;
        ctx.beginPath();
        ctx.moveTo(hub.sx, hy);
        ctx.lineTo(hub.sx + Math.cos(ang) * 16, hy + Math.sin(ang) * 16);
        ctx.stroke();
      }
    } else if (def.tileId === 160 || def.tileId === 161 || def.tileId === 189 || def.tileId === 207) {
      const sp = gridToIso(rx + size * 0.52, ry + size * 0.25);
      const topY = sp.sy - zPx - (size >= 3 ? 82 : 58);
      for (let s = 0; s < 3; s++) {
        const p = ((animTick * 0.18 + s * 2.2) % 6.6) / 6.6;
        ctx.fillStyle = `rgba(226, 232, 240, ${(1 - p) * 0.55})`;
        ctx.beginPath();
        ctx.arc(sp.sx + p * 16, topY - p * 24, 4 + p * 6, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Crisp ownership/price badge
    if (showOwnership && def.category !== 'civic' && (selected || prop.owner_account === viewerAccount || prop.for_sale === 1)) {
      const top = gridToIso(rx + size / 2, ry + size / 2);
      const labelY = top.sy - zPx - Math.max(36, def.stories * 11 + 14);
      const label =
        prop.owner_account === viewerAccount
          ? 'OWNED'
          : prop.owner_account
            ? `#${prop.owner_account}`
            : `Δ${Number(prop.purchase_price_delta).toFixed(0)}`;
      ctx.font = 'bold 10px ui-monospace, SFMono-Regular, Menlo, monospace';
      const tw = ctx.measureText(label).width;
      ctx.fillStyle =
        prop.owner_account === viewerAccount
          ? '#0369a1'
          : prop.owner_account
            ? '#b45309'
            : '#047857';
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 1;
      ctx.fillRect(top.sx - tw / 2 - 4, labelY - 9, tw + 8, 14);
      ctx.strokeRect(top.sx - tw / 2 - 4, labelY - 9, tw + 8, 14);
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, top.sx, labelY - 2);
    }
  }

  // 4. Classic SC2K cream/navy border signposts for the 4 cities
  if (showRegions) {
    const centers: Array<{ id: string; gx: number; gy: number }> = [
      { id: 'region-1', gx: 12, gy: 1.5 },
      { id: 'region-2', gx: 36, gy: 1.5 },
      { id: 'region-3', gx: 12, gy: 25.5 },
      { id: 'region-4', gx: 36, gy: 25.5 },
    ];
    for (const c of centers) {
      const reg = regionById.get(c.id);
      if (!reg) continue;
      const rc = rotateGridCoord(Math.floor(c.gx), Math.floor(c.gy), rotation, 1);
      const p = gridToIso(rc.x + 0.5, rc.y + 0.5);
      const label = `${reg.name}  [P ${Number(reg.property_tax_rate).toFixed(1)}% · S ${Number(reg.sales_tax_rate).toFixed(1)}%]`;
      ctx.font = 'bold 11px ui-sans-serif, system-ui, sans-serif';
      const w = ctx.measureText(label).width + 16;
      ctx.fillStyle = '#e5e0d4';
      ctx.strokeStyle = '#1c2b4a';
      ctx.lineWidth = 2;
      ctx.fillRect(p.sx - w / 2, p.sy - 24, w, 20);
      ctx.strokeRect(p.sx - w / 2, p.sy - 24, w, 20);
      ctx.fillStyle = reg.color;
      ctx.fillRect(p.sx - w / 2 + 2, p.sy - 22, 4, 16);
      ctx.fillStyle = '#1c2b4a';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, p.sx + 2, p.sy - 14);
    }
  }

  // 5. Hover footprint ghost in rotated view space
  if (hoverCoord && hoverCoord.x >= 0 && hoverCoord.x < WORLD_SIZE && hoverCoord.y >= 0 && hoverCoord.y < WORLD_SIZE) {
    const zPx = (elevMap.get(`${hoverCoord.x},${hoverCoord.y}`) ?? 0) * ELEV_PX;
    if (activeTool.kind === 'building') {
      const size = activeTool.def.size;
      const fit = footprintFitsSingleRegion(hoverCoord.x, hoverCoord.y, size);
      const overlapsOwned = properties.some(
        (p) =>
          p.owner_account &&
          footprintsOverlap(
            { x: hoverCoord.x, y: hoverCoord.y, size },
            { x: p.x, y: p.y, size: p.footprint_size }
          )
      );
      const valid = fit.valid && !overlapsOwned;
      const r = rotateGridCoord(hoverCoord.x, hoverCoord.y, rotation, size);
      drawDiamondAt(
        ctx,
        r.x,
        r.y,
        size,
        zPx,
        valid ? 'rgba(16, 185, 129, 0.35)' : 'rgba(239, 68, 68, 0.38)',
        valid ? '#10b981' : '#ef4444',
        2.5
      );
    } else {
      const r = rotateGridCoord(hoverCoord.x, hoverCoord.y, rotation, 1);
      const isBad = activeTool.kind === 'bulldoze';
      const isElev = activeTool.kind === 'raise' || activeTool.kind === 'lower';
      drawDiamondAt(
        ctx,
        r.x,
        r.y,
        1,
        zPx,
        isBad
          ? 'rgba(239, 68, 68, 0.38)'
          : isElev
            ? 'rgba(250, 204, 21, 0.35)'
            : activeTool.kind === 'terrain'
              ? 'rgba(59, 130, 246, 0.35)'
              : 'rgba(255, 255, 255, 0.18)',
        isBad ? '#ef4444' : isElev ? '#facc15' : activeTool.kind === 'terrain' ? '#3b82f6' : '#ffffff',
        2
      );
    }
  }

  ctx.restore();
}

export function renderMiniMapCanvas(
  ctx: CanvasRenderingContext2D,
  params: RenderMiniMapParams
): void {
  const { width, height, dpr, rotation, regions, terrainTiles, properties, viewerAccount, viewportNorm } = params;
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.imageSmoothingEnabled = false;

  ctx.fillStyle = '#4e7d34';
  ctx.fillRect(0, 0, width, height);

  const cellW = width / WORLD_SIZE;
  const cellH = height / WORLD_SIZE;

  const regionById = new Map(regions.map((r) => [r.id, r]));
  // Subtle quadrant tint
  const quads: Array<[WorldRegion['id'], number, number]> = [
    ['region-1', 0, 0],
    ['region-2', REGION_SPLIT, 0],
    ['region-3', 0, REGION_SPLIT],
    ['region-4', REGION_SPLIT, REGION_SPLIT],
  ];
  for (const [id, qx, qy] of quads) {
    const reg = regionById.get(id);
    if (!reg) continue;
    const rc = rotateGridCoord(qx, qy, rotation, REGION_SPLIT);
    ctx.fillStyle = `${reg.color}28`;
    ctx.fillRect(rc.x * cellW, rc.y * cellH, REGION_SPLIT * cellW, REGION_SPLIT * cellH);
  }

  for (const t of terrainTiles) {
    const rc = rotateGridCoord(t.x, t.y, rotation, 1);
    if (t.terrain_type === 'water') ctx.fillStyle = '#2563eb';
    else if (t.terrain_type === 'road' || t.terrain_type === 'highway') ctx.fillStyle = '#475569';
    else if (t.terrain_type === 'trees' || t.terrain_type === 'park') ctx.fillStyle = '#2f6d28';
    else if (t.terrain_type === 'rail') ctx.fillStyle = '#78716c';
    else if (Number(t.elevation ?? 0) > 0) ctx.fillStyle = '#82a85c';
    else continue;
    ctx.fillRect(Math.floor(rc.x * cellW), Math.floor(rc.y * cellH), Math.ceil(cellW), Math.ceil(cellH));
  }

  for (const p of properties) {
    const rc = rotateGridCoord(p.x, p.y, rotation, p.footprint_size);
    if (p.owner_account === viewerAccount) ctx.fillStyle = '#0ea5e9';
    else if (p.category === 'house') ctx.fillStyle = '#22c55e';
    else if (p.category === 'apartment') ctx.fillStyle = '#3b82f6';
    else if (p.category === 'business') ctx.fillStyle = '#38bdf8';
    else if (p.category === 'factory') ctx.fillStyle = '#f59e0b';
    else ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(
      Math.floor(rc.x * cellW),
      Math.floor(rc.y * cellH),
      Math.max(2, Math.ceil(p.footprint_size * cellW)),
      Math.max(2, Math.ceil(p.footprint_size * cellH))
    );
  }

  // Border divider lines
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(width / 2, 0); ctx.lineTo(width / 2, height);
  ctx.moveTo(0, height / 2); ctx.lineTo(width, height / 2);
  ctx.stroke();

  if (viewportNorm) {
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(
      (viewportNorm.cx - viewportNorm.w / 2) * width,
      (viewportNorm.cy - viewportNorm.h / 2) * height,
      viewportNorm.w * width,
      viewportNorm.h * height
    );
  }

  ctx.restore();
}

export function getIsoWorldCenterY(): number {
  return (WORLD_SIZE * TILE_HEIGHT) / 2;
}
