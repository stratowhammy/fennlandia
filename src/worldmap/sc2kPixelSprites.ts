import {
  getBuildingByTileId,
  TILE_HEIGHT,
  TILE_WIDTH,
  type OpenSC2KBuildingDef,
} from './opensc2kCatalog';
import type { SpriteTextureMap } from './opensc2kImporter';

const spriteCache = new Map<number, HTMLCanvasElement>();
const previewCache = new Map<string, string>();

function shade(hex: string, factor: number): string {
  const c = hex.replace('#', '');
  if (c.length !== 6) return hex;
  const r = Math.min(255, Math.max(0, Math.round(parseInt(c.slice(0, 2), 16) * factor)));
  const g = Math.min(255, Math.max(0, Math.round(parseInt(c.slice(2, 4), 16) * factor)));
  const b = Math.min(255, Math.max(0, Math.round(parseInt(c.slice(4, 6), 16) * factor)));
  return `rgb(${r},${g},${b})`;
}

/** Local isometric projection inside a sprite canvas whose bottom diamond point is (anchorX, anchorY). */
function makeProj(size: number, anchorX: number, anchorY: number) {
  const halfW = TILE_WIDTH / 2;
  const halfH = TILE_HEIGHT / 2;
  return (u: number, v: number, z = 0) => ({
    x: Math.round(anchorX + (u - v) * halfW),
    y: Math.round(anchorY - size * TILE_HEIGHT + (u + v) * halfH - z),
  });
}

function drawLot(
  ctx: CanvasRenderingContext2D,
  proj: ReturnType<typeof makeProj>,
  size: number,
  groundColor: string,
  curbColor = '#9b9a92'
) {
  const t = proj(0, 0);
  const r = proj(size, 0);
  const b = proj(size, size);
  const l = proj(0, size);
  // Concrete sidewalk base
  ctx.beginPath();
  ctx.moveTo(t.x, t.y);
  ctx.lineTo(r.x, r.y);
  ctx.lineTo(b.x, b.y);
  ctx.lineTo(l.x, l.y);
  ctx.closePath();
  ctx.fillStyle = curbColor;
  ctx.fill();
  ctx.strokeStyle = '#3b3c36';
  ctx.lineWidth = 1;
  ctx.stroke();

  // Inner lot surface
  const p = 0.06;
  const it = proj(p, p);
  const ir = proj(size - p, p);
  const ib = proj(size - p, size - p);
  const il = proj(p, size - p);
  ctx.beginPath();
  ctx.moveTo(it.x, it.y);
  ctx.lineTo(ir.x, ir.y);
  ctx.lineTo(ib.x, ib.y);
  ctx.lineTo(il.x, il.y);
  ctx.closePath();
  ctx.fillStyle = groundColor;
  ctx.fill();
}

function drawBox(
  ctx: CanvasRenderingContext2D,
  proj: ReturnType<typeof makeProj>,
  u0: number,
  v0: number,
  du: number,
  dv: number,
  z0: number,
  h: number,
  roofColor: string,
  leftColor: string,
  rightColor: string,
  outline = '#2a2b28'
) {
  const t0 = proj(u0, v0, z0);
  const r0 = proj(u0 + du, v0, z0);
  const b0 = proj(u0 + du, v0 + dv, z0);
  const l0 = proj(u0, v0 + dv, z0);

  const t1 = proj(u0, v0, z0 + h);
  const r1 = proj(u0 + du, v0, z0 + h);
  const b1 = proj(u0 + du, v0 + dv, z0 + h);
  const l1 = proj(u0, v0 + dv, z0 + h);

  // SW wall
  ctx.beginPath();
  ctx.moveTo(l0.x, l0.y);
  ctx.lineTo(b0.x, b0.y);
  ctx.lineTo(b1.x, b1.y);
  ctx.lineTo(l1.x, l1.y);
  ctx.closePath();
  ctx.fillStyle = leftColor;
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1;
  ctx.stroke();

  // SE wall
  ctx.beginPath();
  ctx.moveTo(b0.x, b0.y);
  ctx.lineTo(r0.x, r0.y);
  ctx.lineTo(r1.x, r1.y);
  ctx.lineTo(b1.x, b1.y);
  ctx.closePath();
  ctx.fillStyle = rightColor;
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1;
  ctx.stroke();

  // Roof
  ctx.beginPath();
  ctx.moveTo(t1.x, t1.y);
  ctx.lineTo(r1.x, r1.y);
  ctx.lineTo(b1.x, b1.y);
  ctx.lineTo(l1.x, l1.y);
  ctx.closePath();
  ctx.fillStyle = roofColor;
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = 1;
  ctx.stroke();

  // Subtle SC2K roof parapet highlight
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.beginPath();
  ctx.moveTo(l1.x + 1, l1.y);
  ctx.lineTo(t1.x, t1.y + 1);
  ctx.lineTo(r1.x - 1, r1.y);
  ctx.stroke();
  void t0;
}

function drawWallWindows(
  ctx: CanvasRenderingContext2D,
  proj: ReturnType<typeof makeProj>,
  u0: number,
  v0: number,
  du: number,
  dv: number,
  z0: number,
  h: number,
  rows: number,
  colsU: number,
  colsV: number,
  winDark = '#2d3b4e',
  winLit = '#d8e4a8'
) {
  for (let r = 0; r < rows; r++) {
    const z = z0 + 4 + ((h - 8) * (r + 0.5)) / Math.max(1, rows);
    // SW wall (along u, at v = v0 + dv)
    for (let c = 0; c < colsU; c++) {
      const u = u0 + ((c + 0.5) / colsU) * du;
      const p = proj(u, v0 + dv, z);
      const lit = (r * 7 + c * 13 + Math.round(u0 * 3)) % 5 === 0;
      ctx.fillStyle = lit ? winLit : winDark;
      ctx.fillRect(p.x - 2, p.y - 2, 3, 4);
    }
    // SE wall (along v, at u = u0 + du)
    for (let c = 0; c < colsV; c++) {
      const v = v0 + ((c + 0.5) / colsV) * dv;
      const p = proj(u0 + du, v, z);
      const lit = (r * 11 + c * 5 + Math.round(v0 * 3)) % 6 === 0;
      ctx.fillStyle = lit ? winLit : winDark;
      ctx.fillRect(p.x - 1, p.y - 2, 3, 4);
    }
  }
}

function drawPitchedRoof(
  ctx: CanvasRenderingContext2D,
  proj: ReturnType<typeof makeProj>,
  u0: number,
  v0: number,
  du: number,
  dv: number,
  zTop: number,
  peak: number,
  roofColor: string
) {
  const t = proj(u0 - 0.03, v0 - 0.03, zTop);
  const r = proj(u0 + du + 0.03, v0 - 0.03, zTop);
  const b = proj(u0 + du + 0.03, v0 + dv + 0.03, zTop);
  const l = proj(u0 - 0.03, v0 + dv + 0.03, zTop);
  const a1 = proj(u0 + du * 0.25, v0 + dv * 0.5, zTop + peak);
  const a2 = proj(u0 + du * 0.75, v0 + dv * 0.5, zTop + peak);

  const polys: Array<[Array<{ x: number; y: number }>, string]> = [
    [[t, r, a2, a1], shade(roofColor, 1.15)],
    [[l, b, a2, a1], shade(roofColor, 0.85)],
    [[r, b, a2], shade(roofColor, 0.72)],
    [[t, l, a1], shade(roofColor, 1.05)],
  ];
  for (const [pts, fill] of polys) {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = '#2d241c';
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }
}

function drawPixelTree(ctx: CanvasRenderingContext2D, x: number, y: number, scale = 1) {
  ctx.fillStyle = '#4e3620';
  ctx.fillRect(Math.round(x - 1), Math.round(y - 5 * scale), 2, Math.round(5 * scale));
  ctx.fillStyle = '#2d5a27';
  ctx.beginPath();
  ctx.arc(x, y - 7 * scale, 5 * scale, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#5a9c3d';
  ctx.beginPath();
  ctx.arc(x - 1.5 * scale, y - 8.5 * scale, 3 * scale, 0, Math.PI * 2);
  ctx.fill();
}

function drawSmokestack(ctx: CanvasRenderingContext2D, x: number, y: number, h: number) {
  ctx.fillStyle = '#706c64';
  ctx.fillRect(x - 4, y - h, 8, h);
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(x - 4, y - h + 3, 8, 3);
  ctx.fillStyle = '#e7e5e4';
  ctx.fillRect(x - 4, y - h + 6, 8, 3);
  ctx.fillStyle = '#b91c1c';
  ctx.fillRect(x - 4, y - h + 9, 8, 3);
  ctx.strokeStyle = '#292524';
  ctx.lineWidth = 1;
  ctx.strokeRect(x - 4, y - h, 8, h);
}

function renderBuildingSprite(def: OpenSC2KBuildingDef): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  const size = def.size;
  const extraH =
    def.tileId === 187 || def.tileId === 179
      ? 148
      : def.tileId === 174
        ? 124
        : def.tileId === 200
          ? 74
          : Math.max(58, def.stories * 14 + 34);

  const width = size * TILE_WIDTH + 8;
  const height = size * TILE_HEIGHT + extraH;
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = false;

  const anchorX = Math.floor(width / 2);
  const anchorY = height - 2;
  const proj = makeProj(size, anchorX, anchorY);

  // Authentic SC2K building palettes
  if (def.style === 'house') {
    drawLot(ctx, proj, 1, '#689c44', '#aba89e');
    // Driveway
    const d0 = proj(0.65, 0.55);
    const d1 = proj(0.92, 0.55);
    const d2 = proj(0.92, 0.94);
    const d3 = proj(0.65, 0.94);
    ctx.beginPath();
    ctx.moveTo(d0.x, d0.y); ctx.lineTo(d1.x, d1.y); ctx.lineTo(d2.x, d2.y); ctx.lineTo(d3.x, d3.y);
    ctx.closePath();
    ctx.fillStyle = '#7c7b74';
    ctx.fill();

    if (def.tileId === 112) {
      // Starter Home (classic bungalow)
      drawBox(ctx, proj, 0.16, 0.18, 0.52, 0.48, 0, 14, '#7a5230', '#e6dfc8', '#cbc3ab');
      drawPitchedRoof(ctx, proj, 0.16, 0.18, 0.52, 0.48, 14, 11, '#8c4c34');
      drawWallWindows(ctx, proj, 0.16, 0.18, 0.52, 0.48, 0, 14, 1, 2, 2);
      const t = proj(0.22, 0.8);
      drawPixelTree(ctx, t.x, t.y, 0.9);
    } else if (def.tileId === 116) {
      // Family Home (2-story brick colonial + garage)
      drawBox(ctx, proj, 0.14, 0.16, 0.54, 0.5, 0, 22, '#623a2c', '#c88d74', '#a46f58');
      drawPitchedRoof(ctx, proj, 0.14, 0.16, 0.54, 0.5, 22, 13, '#4e423a');
      drawWallWindows(ctx, proj, 0.14, 0.16, 0.54, 0.5, 0, 22, 2, 3, 2);
      drawBox(ctx, proj, 0.62, 0.36, 0.24, 0.26, 0, 10, '#645c54', '#dcd6c4', '#bcb5a2');
      const t = proj(0.2, 0.82);
      drawPixelTree(ctx, t.x, t.y, 1.0);
    } else {
      // Luxury Home (estate with pool)
      const p0 = proj(0.14, 0.68);
      const p1 = proj(0.46, 0.68);
      const p2 = proj(0.46, 0.88);
      const p3 = proj(0.14, 0.88);
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.lineTo(p3.x, p3.y);
      ctx.closePath();
      ctx.fillStyle = '#38bdf8';
      ctx.fill();
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 1;
      ctx.stroke();

      drawBox(ctx, proj, 0.12, 0.1, 0.68, 0.48, 0, 26, '#384658', '#f1eee4', '#d5cfbe');
      drawPitchedRoof(ctx, proj, 0.12, 0.1, 0.68, 0.48, 26, 14, '#2f4558');
      drawWallWindows(ctx, proj, 0.12, 0.1, 0.68, 0.48, 0, 26, 2, 4, 3);
      const t1 = proj(0.82, 0.72);
      drawPixelTree(ctx, t1.x, t1.y, 0.95);
    }
    return canvas;
  }

  if (def.style === 'apartment') {
    drawLot(ctx, proj, size, '#7d9e54', '#a8a69d');
    if (size === 2) {
      const h = Math.min(72, def.stories * 11 + 12);
      const wall = def.tileId === 145 ? '#e8eef5' : def.tileId === 141 ? '#d8cab4' : '#c6bfb2';
      drawBox(ctx, proj, 0.22, 0.2, 1.56, 1.56, 0, h, '#5a5e64', shade(wall, 0.96), shade(wall, 0.76));
      drawWallWindows(ctx, proj, 0.22, 0.2, 1.56, 1.56, 0, h, Math.min(7, def.stories), 5, 5, '#2b3d52', '#f0e8a0');
      // Rooftop AC + stairwell
      drawBox(ctx, proj, 0.55, 0.55, 0.5, 0.5, h, 8, '#767a80', '#9ea2a6', '#7a7e82');
      drawBox(ctx, proj, 1.2, 1.1, 0.3, 0.3, h, 5, '#94989e', '#b4b8bc', '#8c9094');
      const tr = proj(1.82, 1.75);
      drawPixelTree(ctx, tr.x, tr.y, 1.0);
    } else {
      // 3x3 Apartment Tower (twin stepped wings)
      drawBox(ctx, proj, 0.3, 0.3, 2.4, 2.4, 0, 14, '#70747a', '#b8b4aa', '#969288');
      drawBox(ctx, proj, 0.38, 0.42, 1.1, 2.0, 14, 78, '#4a4e56', '#dad4c8', '#b0a89c');
      drawWallWindows(ctx, proj, 0.38, 0.42, 1.1, 2.0, 14, 78, 8, 4, 6);
      drawBox(ctx, proj, 1.58, 0.42, 1.02, 2.0, 14, 66, '#4a4e56', '#ced4da', '#9aa2aa');
      drawWallWindows(ctx, proj, 1.58, 0.42, 1.02, 2.0, 14, 66, 7, 4, 6);
      drawBox(ctx, proj, 0.65, 1.0, 0.55, 0.55, 92, 10, '#62666e', '#94989e', '#6f737a');
    }
    return canvas;
  }

  if (def.style === 'commercial') {
    drawLot(ctx, proj, size, '#8a8d8f', '#b6b4ad');
    if (size === 1) {
      if (def.tileId === 124) {
        // Gas station canopy
        drawBox(ctx, proj, 0.14, 0.14, 0.36, 0.68, 0, 14, '#b8b4ac', '#eceae4', '#c9c6be');
        drawBox(ctx, proj, 0.56, 0.18, 0.32, 0.62, 14, 5, '#dc2626', '#f8fafc', '#cbd5e1');
      } else if (def.tileId === 126) {
        // Convenience Store
        drawBox(ctx, proj, 0.12, 0.16, 0.72, 0.62, 0, 16, '#585c62', '#e2e8f0', '#b8c0c8');
        drawBox(ctx, proj, 0.12, 0.7, 0.72, 0.12, 10, 4, '#0284c7', '#0369a1', '#075985');
        drawWallWindows(ctx, proj, 0.12, 0.16, 0.72, 0.62, 0, 16, 1, 3, 2, '#1e3a5f', '#fef08a');
      } else {
        // Small Office
        drawBox(ctx, proj, 0.14, 0.14, 0.72, 0.72, 0, 38, '#475569', '#9ab8cc', '#6c8ea6');
        drawWallWindows(ctx, proj, 0.14, 0.14, 0.72, 0.72, 0, 38, 4, 3, 3, '#1e3a5f', '#bae6fd');
      }
    } else if (size === 2) {
      if (def.tileId === 151) {
        // Resort Hotel
        drawBox(ctx, proj, 0.18, 0.18, 1.5, 1.15, 0, 62, '#0f766e', '#f5ecd8', '#d6c8ad');
        drawWallWindows(ctx, proj, 0.18, 0.18, 1.5, 1.15, 0, 62, 6, 5, 4, '#0c4a6e', '#fef08a');
        const p0 = proj(0.35, 1.48);
        const p1 = proj(1.3, 1.48);
        const p2 = proj(1.3, 1.8);
        const p3 = proj(0.35, 1.8);
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.lineTo(p3.x, p3.y);
        ctx.closePath();
        ctx.fillStyle = '#0ea5e9';
        ctx.fill();
      } else {
        // Shopping Center / Grocery Store
        const stripe = def.tileId === 149 ? '#16a34a' : '#2563eb';
        drawBox(ctx, proj, 0.14, 0.18, 1.68, 1.32, 0, 26, '#5c6066', '#e4e2dc', '#bebcb6');
        drawBox(ctx, proj, 0.14, 1.46, 1.68, 0.08, 18, 5, stripe, stripe, shade(stripe, 0.78));
        drawWallWindows(ctx, proj, 0.14, 0.18, 1.68, 1.32, 0, 26, 2, 5, 4, '#1e3a5f', '#fef9c3');
      }
    } else {
      // 3x3 Office Tower / Corporate HQ (multi-setback SC2K skyscraper)
      drawBox(ctx, proj, 0.25, 0.25, 2.5, 2.5, 0, 18, '#475569', '#9aa6b2', '#73808c');
      const mainH = def.tileId === 187 ? 88 : 74;
      const glassL = def.tileId === 187 ? '#4a7fa8' : '#5f85a3';
      const glassR = def.tileId === 187 ? '#31587a' : '#3e607c';
      drawBox(ctx, proj, 0.5, 0.5, 2.0, 2.0, 18, mainH, '#334155', glassL, glassR);
      drawWallWindows(ctx, proj, 0.5, 0.5, 2.0, 2.0, 18, mainH, 9, 6, 6, '#1e293b', '#e0f2fe');
      // Upper setback crown
      drawBox(ctx, proj, 0.85, 0.85, 1.3, 1.3, 18 + mainH, 24, '#1e293b', shade(glassL, 1.15), shade(glassR, 1.1));
      drawWallWindows(ctx, proj, 0.85, 0.85, 1.3, 1.3, 18 + mainH, 24, 3, 4, 4, '#0f172a', '#bae6fd');
      // Antenna spire
      const sp = proj(1.5, 1.5, 18 + mainH + 24);
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sp.x, sp.y);
      ctx.lineTo(sp.x, sp.y - 18);
      ctx.stroke();
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(sp.x - 1.5, sp.y - 19, 3, 3);
    }
    return canvas;
  }

  if (def.style === 'factory') {
    drawLot(ctx, proj, size, '#747068', '#98948c');
    if (size === 1) {
      drawBox(ctx, proj, 0.12, 0.16, 0.76, 0.68, 0, 20, '#625e56', '#b8b2a6', '#918b7f');
      drawWallWindows(ctx, proj, 0.12, 0.16, 0.76, 0.68, 0, 20, 1, 3, 2, '#292524', '#facc15');
      if (def.tileId === 135) {
        const s = proj(0.35, 0.35, 20);
        drawSmokestack(ctx, s.x, s.y, 18);
      }
    } else if (size === 2) {
      // Sawtooth industrial hall + tanks + smokestack
      drawBox(ctx, proj, 0.16, 0.2, 1.56, 1.15, 0, 26, '#57534e', '#c2bab0', '#968f84');
      drawBox(ctx, proj, 0.24, 0.28, 0.45, 0.95, 26, 8, '#78716c', '#a8a29e', '#78716c');
      drawBox(ctx, proj, 0.85, 0.28, 0.45, 0.95, 26, 8, '#78716c', '#a8a29e', '#78716c');
      drawWallWindows(ctx, proj, 0.16, 0.2, 1.56, 1.15, 0, 26, 2, 5, 3, '#292524', '#fde047');
      // Storage silo / tank
      drawBox(ctx, proj, 0.3, 1.48, 0.48, 0.38, 0, 20, '#d6d3d1', '#b4b0a8', '#8a867e');
      const s = proj(1.45, 0.55, 26);
      drawSmokestack(ctx, s.x, s.y, 34);
    } else {
      // 3x3 Large Factory / Distribution Center
      drawBox(ctx, proj, 0.2, 0.2, 2.5, 1.75, 0, 32, '#44403c', '#b6b0a6', '#8d877d');
      drawBox(ctx, proj, 0.35, 0.35, 1.0, 1.4, 32, 12, '#57534e', '#a8a29e', '#78716c');
      drawBox(ctx, proj, 1.5, 0.35, 1.0, 1.4, 32, 10, '#57534e', '#a8a29e', '#78716c');
      drawWallWindows(ctx, proj, 0.2, 0.2, 2.5, 1.75, 0, 32, 2, 7, 5, '#1c1917', '#fde047');
      // Loading bays
      drawBox(ctx, proj, 0.25, 2.05, 2.2, 0.65, 0, 14, '#78716c', '#d6d3d1', '#a8a29e');
      if (def.tileId === 189) {
        const s1 = proj(0.75, 0.7, 44);
        const s2 = proj(1.9, 0.7, 42);
        drawSmokestack(ctx, s1.x, s1.y, 44);
        drawSmokestack(ctx, s2.x, s2.y, 38);
      }
    }
    return canvas;
  }

  if (def.style === 'park') {
    drawLot(ctx, proj, size, '#56a846', '#9a9e92');
    // Fountain in center
    const c = proj(size / 2, size / 2);
    ctx.fillStyle = '#d6d3d1';
    ctx.beginPath(); ctx.ellipse(c.x, c.y, 18, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath(); ctx.ellipse(c.x, c.y, 13, 6, 0, 0, Math.PI * 2); ctx.fill();
    for (const [tx, ty] of [[0.4, 0.4], [2.4, 0.5], [0.5, 2.4], [2.5, 2.4], [1.4, 0.3], [0.3, 1.5]]) {
      const tp = proj(tx, ty);
      drawPixelTree(ctx, tp.x, tp.y, 1.15);
    }
    return canvas;
  }

  if (def.style === 'power') {
    if (def.tileId === 200) {
      drawLot(ctx, proj, 1, '#5e9642', '#9b9a92');
      const bp = proj(0.5, 0.5);
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(bp.x, bp.y);
      ctx.lineTo(bp.x, bp.y - 46);
      ctx.stroke();
      ctx.fillStyle = '#e2e8f0';
      ctx.beginPath(); ctx.arc(bp.x, bp.y - 46, 3, 0, Math.PI * 2); ctx.fill();
      return canvas;
    }
    if (def.tileId === 204) {
      // Solar Power Plant (4x4 blue mirror arrays)
      drawLot(ctx, proj, size, '#6f7378', '#9c9e9e');
      for (let gx = 0; gx < 4; gx++) {
        for (let gy = 0; gy < 4; gy++) {
          if (gx === 1 && gy === 1) continue;
          drawBox(ctx, proj, gx + 0.14, gy + 0.14, 0.72, 0.72, 0, 8, '#0284c7', '#475569', '#334155', '#0f172a');
          const p = proj(gx + 0.5, gy + 0.5, 9);
          ctx.strokeStyle = 'rgba(186, 230, 253, 0.65)';
          ctx.lineWidth = 1;
          ctx.beginPath(); ctx.moveTo(p.x - 10, p.y); ctx.lineTo(p.x + 10, p.y); ctx.stroke();
        }
      }
      drawBox(ctx, proj, 1.1, 1.1, 0.8, 0.8, 0, 26, '#e2e8f0', '#cbd5e1', '#94a3b8');
      return canvas;
    }
    if (def.tileId === 235) {
      // Water Tower
      drawLot(ctx, proj, 2, '#6c9c4a', '#9c9a92');
      drawBox(ctx, proj, 0.65, 0.65, 0.7, 0.7, 0, 28, '#64748b', '#94a3b8', '#64748b');
      drawBox(ctx, proj, 0.45, 0.45, 1.1, 1.1, 28, 18, '#38bdf8', '#e0f2fe', '#93c5fd');
      return canvas;
    }
    // Coal Power Plant
    drawLot(ctx, proj, size, '#5c5a54', '#8a867e');
    drawBox(ctx, proj, 0.3, 0.3, 3.0, 2.2, 0, 36, '#3f3f46', '#9ca3af', '#6b7280');
    const s1 = proj(1.0, 0.8, 36);
    const s2 = proj(2.2, 0.8, 36);
    drawSmokestack(ctx, s1.x, s1.y, 48);
    drawSmokestack(ctx, s2.x, s2.y, 48);
    return canvas;
  }

  // Civic buildings (City Hall, Hospital, Police, Fire, School, Stadium)
  drawLot(ctx, proj, size, '#7e9d5c', '#b4b2aa');
  if (def.tileId === 208) {
    // City Hall with Golden Dome
    drawBox(ctx, proj, 0.35, 0.35, 2.3, 2.3, 0, 14, '#cbd5e1', '#f1eee4', '#d5cfbe');
    drawBox(ctx, proj, 0.6, 0.6, 1.8, 1.8, 14, 24, '#94a3b8', '#f8fafc', '#cbd5e1');
    drawWallWindows(ctx, proj, 0.6, 0.6, 1.8, 1.8, 14, 24, 2, 5, 5, '#334155', '#fef3c7');
    const c = proj(1.5, 1.5, 38);
    ctx.fillStyle = '#eab308';
    ctx.beginPath(); ctx.arc(c.x, c.y, 20, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = '#713f12'; ctx.lineWidth = 1; ctx.stroke();
  } else if (def.tileId === 209) {
    // Hospital with Red Cross Helipad
    drawBox(ctx, proj, 0.3, 0.3, 2.4, 2.4, 0, 46, '#e2e8f0', '#ffffff', '#dbeafe');
    drawWallWindows(ctx, proj, 0.3, 0.3, 2.4, 2.4, 0, 46, 5, 6, 6, '#1e3a5f', '#fef9c3');
    const c = proj(1.5, 1.5, 46);
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(c.x - 4, c.y - 12, 8, 22);
    ctx.fillRect(c.x - 11, c.y - 5, 22, 8);
  } else if (def.tileId === 215) {
    // Stadium
    const c = proj(2.0, 2.0, 10);
    drawBox(ctx, proj, 0.25, 0.25, 3.5, 3.5, 0, 22, '#64748b', '#cbd5e1', '#94a3b8');
    ctx.fillStyle = '#15803d';
    ctx.beginPath(); ctx.ellipse(c.x, c.y - 12, 74, 34, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeRect(c.x - 28, c.y - 22, 56, 20);
  } else {
    drawBox(ctx, proj, 0.35, 0.35, 2.3, 2.3, 0, 28, def.roofColor, def.wallColor, shade(def.wallColor, 0.78));
    drawWallWindows(ctx, proj, 0.35, 0.35, 2.3, 2.3, 0, 28, 3, 5, 5, '#1e293b', '#fef08a');
  }
  return canvas;
}

export function getBuiltInBuildingSprite(tileId: number): HTMLCanvasElement | null {
  const cached = spriteCache.get(tileId);
  if (cached) return cached;
  const def = getBuildingByTileId(tileId);
  if (!def) return null;
  const rendered = renderBuildingSprite(def);
  if (rendered) {
    spriteCache.set(tileId, rendered);
  }
  return rendered;
}

export function getBuildingPreviewDataUrl(
  tileId: number,
  importedSprites?: SpriteTextureMap
): string | null {
  const hasImported = importedSprites?.has(tileId) ?? false;
  const key = `${tileId}:${hasImported ? 'imp' : 'builtin'}`;
  const cached = previewCache.get(key);
  if (cached) return cached;
  if (typeof document === 'undefined') return null;

  const src = (hasImported ? importedSprites?.get(tileId) : null) ?? getBuiltInBuildingSprite(tileId);
  if (!src) return null;

  const out = document.createElement('canvas');
  out.width = 56;
  out.height = 56;
  const ctx = out.getContext('2d');
  if (!ctx) return null;
  ctx.imageSmoothingEnabled = false;

  const sw = (src as HTMLCanvasElement).width || (src as HTMLImageElement).naturalWidth || 56;
  const sh = (src as HTMLCanvasElement).height || (src as HTMLImageElement).naturalHeight || 56;
  const scale = Math.min(52 / sw, 52 / sh);
  const dw = Math.round(sw * scale);
  const dh = Math.round(sh * scale);
  ctx.drawImage(src, Math.floor((56 - dw) / 2), 54 - dh, dw, dh);
  const url = out.toDataURL('image/png');
  previewCache.set(key, url);
  return url;
}
