import http from 'node:http';
import type { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../server/app';
import { closeDatabase, createDatabase } from '../../server/db';
import {
  footprintFitsSingleRegion,
  footprintsOverlap,
  getRegionIdForCoord,
  gridToIso,
  isoToGrid,
} from '../../src/worldmap/isoMath';

describe('OpenSC2K Regional World Map & Property Ownership', () => {
  let db: DatabaseSync;
  let srv: { url: string; close: () => Promise<void> };

  beforeEach(async () => {
    db = createDatabase(':memory:');
    const app = createApp(db);
    srv = await new Promise((resolve) => {
      const server = http.createServer(app);
      server.listen(0, '127.0.0.1', () => {
        const addr = server.address() as { port: number };
        resolve({
          url: `http://127.0.0.1:${addr.port}`,
          close: () => new Promise<void>((res) => server.close(() => res())),
        });
      });
    });
  });

  afterEach(async () => {
    await srv.close();
    closeDatabase(db);
  });

  async function req(path: string, init: RequestInit = {}) {
    const res = await fetch(`${srv.url}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(init.headers ?? {}),
      },
    });
    const data = await res.json().catch(() => ({}));
    return { status: res.status, data };
  }

  async function login(accountNumber: string, password: string) {
    const { data } = await req('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ accountNumber, password }),
    });
    return data.token as string;
  }

  it('computes isometric projection, region containment, and footprint overlap accurately', () => {
    const iso = gridToIso(10, 4);
    const back = isoToGrid(iso.sx, iso.sy);
    expect(back).toEqual({ x: 10, y: 4 });

    expect(getRegionIdForCoord(0, 0)).toBe('region-1');
    expect(getRegionIdForCoord(24, 0)).toBe('region-2');
    expect(getRegionIdForCoord(0, 24)).toBe('region-3');
    expect(getRegionIdForCoord(47, 47)).toBe('region-4');
    expect(getRegionIdForCoord(48, 0)).toBeNull();

    expect(footprintFitsSingleRegion(22, 22, 2)).toEqual({ valid: true, regionId: 'region-1' });
    expect(footprintFitsSingleRegion(23, 5, 2)).toEqual({ valid: false, regionId: null });
    expect(footprintFitsSingleRegion(5, 23, 2)).toEqual({ valid: false, regionId: null });

    expect(footprintsOverlap({ x: 2, y: 2, size: 2 }, { x: 3, y: 3, size: 2 })).toBe(true);
    expect(footprintsOverlap({ x: 2, y: 2, size: 2 }, { x: 4, y: 2, size: 2 })).toBe(false);
  });

  it('enforces admin RBAC, region tax governance, cross-region bounds, buying, resale, and tax cycle settlement', async () => {
    const adminAuth = { Authorization: `Bearer ${await login('900001', 'Admin2026')}` };
    const teacherAuth = { Authorization: `Bearer ${await login('800001', 'Teach2026')}` };

    const gen = await req('/api/classes/cls-starter-1/accounts', {
      method: 'POST',
      headers: teacherAuth,
      body: JSON.stringify({ count: 2 }),
    });
    const [s1, s2] = gen.data.accounts ?? gen.data.created ?? gen.data.createdAccounts;
    const s1Auth = { Authorization: `Bearer ${await login(s1.accountNumber, s1.password)}` };
    const s2Auth = { Authorization: `Bearer ${await login(s2.accountNumber, s2.password)}` };

    await req('/api/admin/sim/grant', {
      method: 'POST',
      headers: adminAuth,
      body: JSON.stringify({ accountNumber: s1.accountNumber, symbol: 'DELTA', amount: 2000 }),
    });
    await req('/api/admin/sim/grant', {
      method: 'POST',
      headers: adminAuth,
      body: JSON.stringify({ accountNumber: s2.accountNumber, symbol: 'DELTA', amount: 2000 }),
    });

    // 1. Seeded with 4 distinct regions
    const initial = await req('/api/world', { headers: s1Auth });
    expect(initial.status).toBe(200);
    expect(initial.data.regions).toHaveLength(4);
    expect(initial.data.regions.map((r: { id: string }) => r.id)).toEqual([
      'region-1',
      'region-2',
      'region-3',
      'region-4',
    ]);

    // 2. Student cannot call admin endpoints
    const forbiddenReg = await req('/api/world/admin/regions/region-1', {
      method: 'PATCH',
      headers: s1Auth,
      body: JSON.stringify({ salesTaxRate: 1 }),
    });
    expect(forbiddenReg.status).toBe(403);

    const forbiddenPlop = await req('/api/world/admin/buildings', {
      method: 'POST',
      headers: s1Auth,
      body: JSON.stringify({ opensc2kTileId: 112, x: 1, y: 1 }),
    });
    expect(forbiddenPlop.status).toBe(403);

    // 3. Admin updates Region 1 taxes & default prices
    const updReg = await req('/api/world/admin/regions/region-1', {
      method: 'PATCH',
      headers: adminAuth,
      body: JSON.stringify({
        name: 'Northhaven',
        propertyTaxRate: 2.0,
        salesTaxRate: 5.0,
        incomeTaxRate: 10.0,
        defaultHousePrice: 100,
        defaultApartmentPrice: 300,
        defaultBusinessPrice: 500,
        defaultFactoryPrice: 800,
      }),
    });
    expect(updReg.status).toBe(200);
    expect(Number(updReg.data.region.sales_tax_rate)).toBeCloseTo(5.0, 2);

    // 4. Admin paints roads, water & raises/lowers land elevation (clamped 0..5)
    const paintRes = await req('/api/world/admin/terrain', {
      method: 'POST',
      headers: adminAuth,
      body: JSON.stringify({
        tiles: [
          { x: 1, y: 1, terrainType: 'road', opensc2kTileId: 29 },
          { x: 2, y: 1, terrainType: 'water', opensc2kTileId: 270 },
          { x: 15, y: 15, terrainType: 'grass', opensc2kTileId: 256, elevationDelta: 2 },
          { x: 16, y: 15, terrainType: 'grass', opensc2kTileId: 256, elevationDelta: -3 },
        ],
      }),
    });
    expect(paintRes.status).toBe(200);
    const afterTerrain = await req('/api/world', { headers: s1Auth });
    const raised = afterTerrain.data.terrainTiles.find((t: { x: number; y: number }) => t.x === 15 && t.y === 15);
    expect(Number(raised?.elevation)).toBe(2);
    const clampedLow = afterTerrain.data.terrainTiles.find((t: { x: number; y: number }) => t.x === 16 && t.y === 15);
    expect(clampedLow).toBeUndefined();

    // 5. Cross-region multi-tile building is rejected
    const badPlop = await req('/api/world/admin/buildings', {
      method: 'POST',
      headers: adminAuth,
      body: JSON.stringify({ opensc2kTileId: 141, x: 23, y: 5 }), // 2x2 crosses x=24
    });
    expect(badPlop.status).toBe(400);

    // 6. Admin plops House (1x1), Apartment (2x2), Business (2x2), Factory (3x3)
    // Pass explicit forSale & purchasePriceDelta to verify flat tax/resale/cycle math deterministically
    const houseRes = await req('/api/world/admin/buildings', {
      method: 'POST',
      headers: adminAuth,
      body: JSON.stringify({ opensc2kTileId: 112, x: 3, y: 3, purchasePriceDelta: 100, forSale: true }),
    });
    expect(houseRes.status).toBe(201);
    expect(Number(houseRes.data.property.purchase_price_delta)).toBe(100);

    const aptRes = await req('/api/world/admin/buildings', {
      method: 'POST',
      headers: adminAuth,
      body: JSON.stringify({ opensc2kTileId: 141, x: 5, y: 3, purchasePriceDelta: 300, forSale: true }),
    });
    expect(aptRes.status).toBe(201);
    expect(Number(aptRes.data.property.purchase_price_delta)).toBe(300);

    const bizRes = await req('/api/world/admin/buildings', {
      method: 'POST',
      headers: adminAuth,
      body: JSON.stringify({ opensc2kTileId: 148, x: 8, y: 3, purchasePriceDelta: 500, baseYieldDelta: 100, forSale: true }),
    });
    expect(bizRes.status).toBe(201);
    expect(Number(bizRes.data.property.purchase_price_delta)).toBe(500);

    const facRes = await req('/api/world/admin/buildings', {
      method: 'POST',
      headers: adminAuth,
      body: JSON.stringify({ opensc2kTileId: 189, x: 11, y: 3, purchasePriceDelta: 800, forSale: true }),
    });
    expect(facRes.status).toBe(201);
    expect(Number(facRes.data.property.purchase_price_delta)).toBe(800);

    // 7. Student 1 buys House (100 + 5% tax = 105) & Business (500 + 5% tax = 525)
    const buyHouse = await req(`/api/world/properties/${houseRes.data.property.id}/buy`, {
      method: 'POST',
      headers: s1Auth,
    });
    expect(buyHouse.status).toBe(200);
    expect(buyHouse.data.totalPaidDelta).toBeCloseTo(105, 2);
    expect(buyHouse.data.buyerBalanceDelta).toBeCloseTo(1895, 2);

    const buyBiz = await req(`/api/world/properties/${bizRes.data.property.id}/buy`, {
      method: 'POST',
      headers: s1Auth,
    });
    expect(buyBiz.status).toBe(200);
    expect(buyBiz.data.totalPaidDelta).toBeCloseTo(525, 2);
    expect(buyBiz.data.buyerBalanceDelta).toBeCloseTo(1370, 2);

    // 8. Student 1 lists House for resale at 200; Student 2 buys it (200 + 5% = 210)
    const listRes = await req(`/api/world/properties/${houseRes.data.property.id}/listing`, {
      method: 'PATCH',
      headers: s1Auth,
      body: JSON.stringify({ forSale: true, askingPriceDelta: 200 }),
    });
    expect(listRes.status).toBe(200);

    const resaleRes = await req(`/api/world/properties/${houseRes.data.property.id}/buy`, {
      method: 'POST',
      headers: s2Auth,
    });
    expect(resaleRes.status).toBe(200);
    expect(resaleRes.data.property.owner_account).toBe(s2.accountNumber);
    expect(resaleRes.data.salesTaxDelta).toBeCloseTo(10, 2);
    expect(resaleRes.data.buyerBalanceDelta).toBeCloseTo(1790, 2);

    // 9. Verify treasury received 105 + 525 + 10 = 640
    const afterResale = await req('/api/world', { headers: s1Auth });
    expect(afterResale.data.viewerDeltaBalance).toBeCloseTo(1570, 2); // 1370 + 200
    const r1 = afterResale.data.regions.find((r: { id: string }) => r.id === 'region-1');
    expect(Number(r1.treasury_delta)).toBeCloseTo(640, 2);

    // 10. Collect regional cycle in Region 1:
    // Business (s1): income 100, incomeTax 10% = 10, propertyTax 2% of 500 = 10 -> net +80, tax 20
    // House (s2): income 8, incomeTax 10% = 0.80, propertyTax 2% of 200 = 4 -> net +3.20, tax 4.80
    const cycleRes = await req('/api/world/admin/regions/region-1/collect-cycle', {
      method: 'POST',
      headers: adminAuth,
    });
    expect(cycleRes.status).toBe(200);
    expect(cycleRes.data.propertiesProcessed).toBe(2);
    expect(cycleRes.data.totalTaxCollectedDelta).toBeCloseTo(24.8, 2);
    expect(cycleRes.data.treasuryDelta).toBeCloseTo(664.8, 2);
  });

  it('applies selective for-sale cadence and recalculates dynamic property prices on map changes', async () => {
    const adminAuth = { Authorization: `Bearer ${await login('900001', 'Admin2026')}` };

    // 1. Selective housing for-sale cadence: every 3rd housing tile placed is for_sale = 1
    const housingTiles = [
      { opensc2kTileId: 112, x: 1, y: 1 }, // 1st -> 0
      { opensc2kTileId: 116, x: 2, y: 1 }, // 2nd -> 0
      { opensc2kTileId: 141, x: 3, y: 1 }, // 3rd (apartment 2x2) -> 1
      { opensc2kTileId: 112, x: 6, y: 1 }, // 4th -> 0
      { opensc2kTileId: 116, x: 7, y: 1 }, // 5th -> 0
      { opensc2kTileId: 140, x: 8, y: 1 }, // 6th (apartment 2x2) -> 1
    ];
    const housingForSale: number[] = [];
    for (const h of housingTiles) {
      const res = await req('/api/world/admin/buildings', {
        method: 'POST',
        headers: adminAuth,
        body: JSON.stringify(h),
      });
      expect(res.status).toBe(201);
      housingForSale.push(Number(res.data.property.for_sale));
    }
    expect(housingForSale).toEqual([0, 0, 1, 0, 0, 1]);

    // 2. Selective commercial & industrial cadence: every 2nd placed is for_sale = 1
    const bizForSale: number[] = [];
    for (let i = 0; i < 4; i++) {
      const res = await req('/api/world/admin/buildings', {
        method: 'POST',
        headers: adminAuth,
        body: JSON.stringify({ opensc2kTileId: 126, x: 1 + i * 2, y: 5 }),
      });
      expect(res.status).toBe(201);
      bizForSale.push(Number(res.data.property.for_sale));
    }
    expect(bizForSale).toEqual([0, 1, 0, 1]);

    const facForSale: number[] = [];
    for (let i = 0; i < 4; i++) {
      const res = await req('/api/world/admin/buildings', {
        method: 'POST',
        headers: adminAuth,
        body: JSON.stringify({ opensc2kTileId: 130, x: 1 + i * 2, y: 8 }),
      });
      expect(res.status).toBe(201);
      facForSale.push(Number(res.data.property.for_sale));
    }
    expect(facForSale).toEqual([0, 1, 0, 1]);

    // 3. Dynamic recalculation in Region 2 (clean 24..47 quadrant)
    const getProp = async (id: string) => {
      const world = await req('/api/world', { headers: adminAuth });
      return world.data.properties.find((p: { id: string }) => p.id === id);
    };

    const luxNearRes = await req('/api/world/admin/buildings', {
      method: 'POST',
      headers: adminAuth,
      body: JSON.stringify({ opensc2kTileId: 120, x: 28, y: 5 }),
    });
    const luxFarRes = await req('/api/world/admin/buildings', {
      method: 'POST',
      headers: adminAuth,
      body: JSON.stringify({ opensc2kTileId: 120, x: 46, y: 22 }),
    });
    // Place Capitol (#208, 3x3) at (25, 5) — adjacent to luxNear (28, 5), far from luxFar (46, 22)
    await req('/api/world/admin/buildings', {
      method: 'POST',
      headers: adminAuth,
      body: JSON.stringify({ opensc2kTileId: 208, x: 25, y: 5 }),
    });

    const luxNearAfterCap = await getProp(luxNearRes.data.property.id);
    const luxFarAfterCap = await getProp(luxFarRes.data.property.id);
    expect(Number(luxNearAfterCap.purchase_price_delta)).toBeGreaterThan(Number(luxFarAfterCap.purchase_price_delta));

    // Family home in Region 3 (clean 0..23, 24..47 quadrant)
    const famRes = await req('/api/world/admin/buildings', {
      method: 'POST',
      headers: adminAuth,
      body: JSON.stringify({ opensc2kTileId: 116, x: 10, y: 34 }),
    });
    const storeRes = await req('/api/world/admin/buildings', {
      method: 'POST',
      headers: adminAuth,
      body: JSON.stringify({ opensc2kTileId: 126, x: 10, y: 36 }),
    });
    const famId = famRes.data.property.id as string;
    const storeId = storeRes.data.property.id as string;
    const famBeforeFactory = Number((await getProp(famId)).purchase_price_delta);
    const storeBeforePark = Number((await getProp(storeId)).purchase_price_delta);

    // Place Large Factory (#189, 3x3) near Family Home -> lowers Family Home price
    const facRes = await req('/api/world/admin/buildings', {
      method: 'POST',
      headers: adminAuth,
      body: JSON.stringify({ opensc2kTileId: 189, x: 12, y: 33 }),
    });
    const famAfterFactory = Number((await getProp(famId)).purchase_price_delta);
    expect(famAfterFactory).toBeLessThan(famBeforeFactory);

    // Bulldoze Factory -> restores Family Home price
    await req(`/api/world/admin/properties/${facRes.data.property.id}`, {
      method: 'DELETE',
      headers: adminAuth,
    });
    const famAfterBulldoze = Number((await getProp(famId)).purchase_price_delta);
    expect(famAfterBulldoze).toBeCloseTo(famBeforeFactory, 2);

    // Paint Small Park (#13) between Family Home (10,34) and Store (10,36) -> raises both
    await req('/api/world/admin/terrain', {
      method: 'POST',
      headers: adminAuth,
      body: JSON.stringify({
        tiles: [{ x: 10, y: 35, terrainType: 'park', opensc2kTileId: 13 }],
      }),
    });
    expect(Number((await getProp(famId)).purchase_price_delta)).toBeGreaterThan(famAfterBulldoze);
    expect(Number((await getProp(storeId)).purchase_price_delta)).toBeGreaterThan(storeBeforePark);

    // Locking a custom price protects it from recalculation until unlocked
    const lockRes = await req(`/api/world/admin/properties/${storeId}`, {
      method: 'PATCH',
      headers: adminAuth,
      body: JSON.stringify({ purchasePriceDelta: 999 }),
    });
    expect(lockRes.data.property.custom_price_locked).toBe(1);
    expect(Number(lockRes.data.property.purchase_price_delta)).toBe(999);

    // Bulldoze the park — locked store price must stay 999
    await req('/api/world/admin/terrain', {
      method: 'POST',
      headers: adminAuth,
      body: JSON.stringify({
        tiles: [{ x: 10, y: 35, terrainType: 'grass', opensc2kTileId: 256, bulldoze: true }],
      }),
    });
    expect(Number((await getProp(storeId)).purchase_price_delta)).toBe(999);

    // Unlock back to dynamic pricing -> returns to baseline store price (no parks nearby)
    const unlockRes = await req(`/api/world/admin/properties/${storeId}`, {
      method: 'PATCH',
      headers: adminAuth,
      body: JSON.stringify({ customPriceLocked: false }),
    });
    expect(unlockRes.data.property.custom_price_locked).toBe(0);
    expect(Number(unlockRes.data.property.purchase_price_delta)).toBeCloseTo(storeBeforePark, 2);
  });
});
