import crypto from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import Decimal from 'decimal.js';
import { asDbClient, type DbClient } from './dbAdapter';
import { ensureUnifiedDeltaSynced, syncExchangeDeltaToOverallAccount } from './banking';
import { assertFundsNotFrozen } from './police';
import {
  getBuildingByTileId,
  WORLD_SIZE,
  type WorldPropertyCategory,
  type WorldTerrainType,
} from '../src/worldmap/opensc2kCatalog';
import {
  footprintFitsSingleRegion,
  footprintsOverlap,
} from '../src/worldmap/isoMath';
import { computeDynamicPropertyValuation } from '../src/worldmap/worldPricing';

function round2(val: Decimal.Value): number {
  return new Decimal(val).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toNumber();
}

export interface WorldRegionRow {
  id: string;
  name: string;
  description: string;
  color: string;
  min_x: number;
  max_x: number;
  min_y: number;
  max_y: number;
  property_tax_rate: number;
  sales_tax_rate: number;
  income_tax_rate: number;
  default_house_price: number;
  default_apartment_price: number;
  default_business_price: number;
  default_factory_price: number;
  treasury_delta: number;
  ordinances_json: string;
  mayor_account?: string | null;
  updated_at: string;
}

export interface WorldTerrainTileRow {
  x: number;
  y: number;
  terrain_type: WorldTerrainType;
  opensc2k_tile_id: number;
  elevation: number;
}

export interface WorldPropertyRow {
  id: string;
  region_id: string;
  opensc2k_tile_id: number;
  category: WorldPropertyCategory;
  custom_name: string;
  x: number;
  y: number;
  footprint_size: number;
  purchase_price_delta: number;
  base_yield_delta: number;
  custom_price_locked: number;
  for_sale: number;
  owner_account: string | null;
  purchased_at: string | null;
  purchased_price_delta: number | null;
  created_at: string;
  updated_at: string;
}

export interface WorldPropertyTxRow {
  id: string;
  property_id: string;
  region_id: string;
  buyer_account: string | null;
  seller_account: string | null;
  price_delta: number;
  sales_tax_delta: number;
  total_paid_delta: number;
  tx_type: 'PURCHASE' | 'LIST_FOR_SALE' | 'UNLIST' | 'ADMIN_ASSIGN' | 'ADMIN_REVOKE' | 'CYCLE_SETTLEMENT';
  created_at: string;
}

function defaultPriceForCategory(region: WorldRegionRow, category: WorldPropertyCategory): number {
  switch (category) {
    case 'house':
      return round2(region.default_house_price);
    case 'apartment':
      return round2(region.default_apartment_price);
    case 'business':
      return round2(region.default_business_price);
    case 'factory':
      return round2(region.default_factory_price);
    case 'civic':
    default:
      return 0;
  }
}

async function recalculateDynamicPricesInTx(
  tx: DbClient,
  now: string,
  onlyRegionId?: string
): Promise<void> {
  const regions = await tx.all<WorldRegionRow>('SELECT * FROM world_regions');
  const regionById = new Map(regions.map((r) => [r.id, r]));
  const allProperties = await tx.all<WorldPropertyRow>('SELECT * FROM world_properties');
  const allTerrain = await tx.all<WorldTerrainTileRow>('SELECT * FROM world_terrain_tiles');

  for (const prop of allProperties) {
    if (onlyRegionId && prop.region_id !== onlyRegionId) continue;
    if (prop.owner_account !== null) continue;
    if (Number(prop.custom_price_locked) === 1) continue;
    if (prop.category === 'civic') continue;

    const region = regionById.get(prop.region_id);
    if (!region) continue;

    const valuation = computeDynamicPropertyValuation(prop, region, allProperties, allTerrain);
    if (valuation.finalPriceDelta !== Number(prop.purchase_price_delta)) {
      await tx.run(
        'UPDATE world_properties SET purchase_price_delta = ?, updated_at = ? WHERE id = ?',
        valuation.finalPriceDelta,
        now,
        prop.id
      );
      prop.purchase_price_delta = valuation.finalPriceDelta;
    }
  }
}

export async function getWorldMapState(dbOrClient: DbClient | DatabaseSync, accountNumber?: string) {
  const db = asDbClient(dbOrClient);
  if (accountNumber) {
    await ensureUnifiedDeltaSynced(db, accountNumber);
  }
  const regions = await db.all<WorldRegionRow>('SELECT * FROM world_regions ORDER BY id ASC');
  const terrainTiles = await db.all<WorldTerrainTileRow>('SELECT * FROM world_terrain_tiles');
  const properties = await db.all<WorldPropertyRow>('SELECT * FROM world_properties ORDER BY y ASC, x ASC');
  const recentTransactions = await db.all<WorldPropertyTxRow>(
    'SELECT * FROM world_property_transactions ORDER BY created_at DESC LIMIT 50'
  );

  let viewerDeltaBalance: number | null = null;
  if (accountNumber) {
    const bal = await ensureUnifiedDeltaSynced(db, accountNumber);
    viewerDeltaBalance = round2(bal.balance);
  }

  return {
    mapSize: WORLD_SIZE,
    regions,
    terrainTiles,
    properties,
    recentTransactions,
    viewerDeltaBalance,
  };
}

export async function updateRegionGovernance(
  dbOrClient: DbClient | DatabaseSync,
  regionId: string,
  payload: {
    name?: string;
    description?: string;
    color?: string;
    propertyTaxRate?: number;
    salesTaxRate?: number;
    incomeTaxRate?: number;
    defaultHousePrice?: number;
    defaultApartmentPrice?: number;
    defaultBusinessPrice?: number;
    defaultFactoryPrice?: number;
    ordinances?: Record<string, boolean>;
    applyDefaultsToUnowned?: boolean;
  }
) {
  const db = asDbClient(dbOrClient);
  const existing = await db.get<WorldRegionRow>('SELECT * FROM world_regions WHERE id = ?', regionId);
  if (!existing) throw new Error('Region not found.');

  const validateRate = (val: number | undefined, fallback: number, label: string) => {
    if (val === undefined) return fallback;
    if (!Number.isFinite(val) || val < 0 || val > 50) {
      throw new Error(`${label} must be between 0% and 50%.`);
    }
    return round2(val);
  };

  const validatePrice = (val: number | undefined, fallback: number, label: string) => {
    if (val === undefined) return fallback;
    if (!Number.isFinite(val) || val < 0) {
      throw new Error(`${label} must be non-negative.`);
    }
    return round2(val);
  };

  const name = payload.name !== undefined ? String(payload.name).trim() : existing.name;
  if (!name) throw new Error('Region name cannot be empty.');
  const description = payload.description !== undefined ? String(payload.description).trim() : existing.description;
  const color = payload.color !== undefined && /^#[0-9a-fA-F]{6}$/.test(payload.color) ? payload.color : existing.color;

  const propertyTaxRate = validateRate(payload.propertyTaxRate, Number(existing.property_tax_rate), 'Property tax rate');
  const salesTaxRate = validateRate(payload.salesTaxRate, Number(existing.sales_tax_rate), 'Sales tax rate');
  const incomeTaxRate = validateRate(payload.incomeTaxRate, Number(existing.income_tax_rate), 'Income tax rate');
  const defaultHousePrice = validatePrice(payload.defaultHousePrice, Number(existing.default_house_price), 'Default house price');
  const defaultApartmentPrice = validatePrice(payload.defaultApartmentPrice, Number(existing.default_apartment_price), 'Default apartment price');
  const defaultBusinessPrice = validatePrice(payload.defaultBusinessPrice, Number(existing.default_business_price), 'Default business price');
  const defaultFactoryPrice = validatePrice(payload.defaultFactoryPrice, Number(existing.default_factory_price), 'Default factory price');
  const ordinancesJson =
    payload.ordinances !== undefined ? JSON.stringify(payload.ordinances) : existing.ordinances_json;
  const now = new Date().toISOString();

  await db.transaction(async (tx) => {
    await tx.run(
      `UPDATE world_regions
       SET name = ?, description = ?, color = ?,
           property_tax_rate = ?, sales_tax_rate = ?, income_tax_rate = ?,
           default_house_price = ?, default_apartment_price = ?, default_business_price = ?, default_factory_price = ?,
           ordinances_json = ?, updated_at = ?
       WHERE id = ?`,
      name,
      description,
      color,
      propertyTaxRate,
      salesTaxRate,
      incomeTaxRate,
      defaultHousePrice,
      defaultApartmentPrice,
      defaultBusinessPrice,
      defaultFactoryPrice,
      ordinancesJson,
      now,
      regionId
    );

    if (payload.applyDefaultsToUnowned) {
      await recalculateDynamicPricesInTx(tx, now, regionId);
    }
  });

  return db.get<WorldRegionRow>('SELECT * FROM world_regions WHERE id = ?', regionId);
}

export async function paintTerrainBatch(
  dbOrClient: DbClient | DatabaseSync,
  tiles: Array<{
    x: number;
    y: number;
    terrainType: WorldTerrainType;
    opensc2kTileId: number;
    bulldoze?: boolean;
    elevation?: number;
    elevationDelta?: number;
  }>
) {
  const db = asDbClient(dbOrClient);
  if (!Array.isArray(tiles) || tiles.length === 0) {
    throw new Error('No terrain tiles provided.');
  }
  const now = new Date().toISOString();

  await db.transaction(async (tx) => {
    let shouldRecalculate = false;

    for (const tile of tiles) {
      const x = Math.trunc(Number(tile.x));
      const y = Math.trunc(Number(tile.y));
      if (!Number.isInteger(x) || !Number.isInteger(y) || x < 0 || x >= WORLD_SIZE || y < 0 || y >= WORLD_SIZE) {
        throw new Error(`Tile coordinate (${x}, ${y}) is out of bounds.`);
      }

      if (tile.bulldoze) {
        shouldRecalculate = true;
        await tx.run('DELETE FROM world_terrain_tiles WHERE x = ? AND y = ?', x, y);
        const candidates = await tx.all<WorldPropertyRow>(
          'SELECT * FROM world_properties WHERE x <= ? AND y <= ? AND x + footprint_size > ? AND y + footprint_size > ?',
          x,
          y,
          x,
          y
        );
        for (const prop of candidates) {
          if (prop.owner_account) {
            await tx.run(
              `INSERT INTO world_property_transactions (id, property_id, region_id, buyer_account, seller_account, price_delta, sales_tax_delta, total_paid_delta, tx_type, created_at)
               VALUES (?, ?, ?, NULL, ?, 0, 0, 0, 'ADMIN_REVOKE', ?)`,
              `wtx-${crypto.randomUUID()}`,
              prop.id,
              prop.region_id,
              prop.owner_account,
              now
            );
          }
          await tx.run('DELETE FROM world_properties WHERE id = ?', prop.id);
        }
        continue;
      }

      const existing = await tx.get<WorldTerrainTileRow>(
        'SELECT * FROM world_terrain_tiles WHERE x = ? AND y = ?',
        x,
        y
      );

      if (tile.terrainType === 'park' || existing?.terrain_type === 'park') {
        shouldRecalculate = true;
      }

      if (tile.elevationDelta !== undefined && Number.isFinite(tile.elevationDelta)) {
        const curType = existing?.terrain_type ?? 'grass';
        const curTileId = existing?.opensc2k_tile_id ?? 256;
        const curElev = Number(existing?.elevation ?? 0);
        const nextElev = Math.max(0, Math.min(5, Math.round(curElev + Number(tile.elevationDelta))));
        if (curType === 'grass' && nextElev === 0) {
          await tx.run('DELETE FROM world_terrain_tiles WHERE x = ? AND y = ?', x, y);
        } else {
          await tx.run(
            `INSERT INTO world_terrain_tiles (x, y, terrain_type, opensc2k_tile_id, elevation)
             VALUES (?, ?, ?, ?, ?)
             ON CONFLICT (x, y) DO UPDATE SET terrain_type = ?, opensc2k_tile_id = ?, elevation = ?`,
            x,
            y,
            curType,
            curTileId,
            nextElev,
            curType,
            curTileId,
            nextElev
          );
        }
        continue;
      }

      const nextElev =
        tile.terrainType === 'water'
          ? 0
          : tile.elevation !== undefined && Number.isFinite(tile.elevation)
            ? Math.max(0, Math.min(5, Math.round(Number(tile.elevation))))
            : Number(existing?.elevation ?? 0);

      if (tile.terrainType === 'grass' && nextElev === 0) {
        await tx.run('DELETE FROM world_terrain_tiles WHERE x = ? AND y = ?', x, y);
      } else {
        const tid = Math.trunc(Number(tile.opensc2kTileId) || 256);
        await tx.run(
          `INSERT INTO world_terrain_tiles (x, y, terrain_type, opensc2k_tile_id, elevation)
           VALUES (?, ?, ?, ?, ?)
           ON CONFLICT (x, y) DO UPDATE SET terrain_type = ?, opensc2k_tile_id = ?, elevation = ?`,
          x,
          y,
          tile.terrainType,
          tid,
          nextElev,
          tile.terrainType,
          tid,
          nextElev
        );
      }
    }

    if (shouldRecalculate) {
      await recalculateDynamicPricesInTx(tx, now);
    }
  });

  return { ok: true, count: tiles.length };
}

export async function plopBuilding(
  dbOrClient: DbClient | DatabaseSync,
  params: {
    opensc2kTileId: number;
    x: number;
    y: number;
    customName?: string;
    purchasePriceDelta?: number;
    baseYieldDelta?: number;
    forSale?: boolean;
    forceReplace?: boolean;
  }
) {
  const db = asDbClient(dbOrClient);
  const def = getBuildingByTileId(Number(params.opensc2kTileId));
  if (!def) throw new Error(`Unknown OpenSC2K building tile ID: ${params.opensc2kTileId}`);

  const x = Math.trunc(Number(params.x));
  const y = Math.trunc(Number(params.y));
  const fit = footprintFitsSingleRegion(x, y, def.size);
  if (!fit.valid || !fit.regionId) {
    throw new Error(`Building (${def.size}x${def.size}) at (${x}, ${y}) must fit completely inside a single region.`);
  }
  const regionId = fit.regionId;
  const now = new Date().toISOString();

  return db.transaction(async (tx) => {
    const region = await tx.get<WorldRegionRow>('SELECT * FROM world_regions WHERE id = ?', regionId);
    if (!region) throw new Error('Region not found.');

    const existingInRegion = await tx.all<WorldPropertyRow>(
      'SELECT * FROM world_properties WHERE region_id = ?',
      regionId
    );
    const incoming = { x, y, size: def.size };
    for (const ex of existingInRegion) {
      if (footprintsOverlap(incoming, { x: ex.x, y: ex.y, size: ex.footprint_size })) {
        if (ex.owner_account && !params.forceReplace) {
          throw new Error('Cannot overwrite a user-owned property without force replace or bulldoze.');
        }
        if (ex.owner_account) {
          await tx.run(
            `INSERT INTO world_property_transactions (id, property_id, region_id, buyer_account, seller_account, price_delta, sales_tax_delta, total_paid_delta, tx_type, created_at)
             VALUES (?, ?, ?, NULL, ?, 0, 0, 0, 'ADMIN_REVOKE', ?)`,
            `wtx-${crypto.randomUUID()}`,
            ex.id,
            ex.region_id,
            ex.owner_account,
            now
          );
        }
        await tx.run('DELETE FROM world_properties WHERE id = ?', ex.id);
      }
    }

    // Clear water tiles underneath the building footprint
    for (let dx = 0; dx < def.size; dx++) {
      for (let dy = 0; dy < def.size; dy++) {
        await tx.run(
          "DELETE FROM world_terrain_tiles WHERE x = ? AND y = ? AND terrain_type = 'water'",
          x + dx,
          y + dy
        );
      }
    }

    const hasCustomPrice =
      params.purchasePriceDelta !== undefined &&
      Number.isFinite(params.purchasePriceDelta) &&
      params.purchasePriceDelta >= 0;
    const customPriceLocked = hasCustomPrice ? 1 : 0;
    const price = hasCustomPrice
      ? round2(params.purchasePriceDelta!)
      : defaultPriceForCategory(region, def.category);

    const yieldDelta =
      params.baseYieldDelta !== undefined && Number.isFinite(params.baseYieldDelta) && params.baseYieldDelta >= 0
        ? round2(params.baseYieldDelta)
        : round2(def.defaultYieldDelta);

    let forSale = 0;
    if (params.forSale !== undefined) {
      forSale = params.forSale ? 1 : 0;
    } else if (def.category === 'house' || def.category === 'apartment') {
      const countRow = await tx.get<{ c: number | string }>(
        "SELECT COUNT(*) as c FROM world_properties WHERE region_id = ? AND category IN ('house', 'apartment')",
        regionId
      );
      forSale = (Number(countRow?.c ?? 0) + 1) % 3 === 0 ? 1 : 0;
    } else if (def.category === 'business') {
      const countRow = await tx.get<{ c: number | string }>(
        "SELECT COUNT(*) as c FROM world_properties WHERE region_id = ? AND category = 'business'",
        regionId
      );
      forSale = (Number(countRow?.c ?? 0) + 1) % 2 === 0 ? 1 : 0;
    } else if (def.category === 'factory') {
      const countRow = await tx.get<{ c: number | string }>(
        "SELECT COUNT(*) as c FROM world_properties WHERE region_id = ? AND category = 'factory'",
        regionId
      );
      forSale = (Number(countRow?.c ?? 0) + 1) % 2 === 0 ? 1 : 0;
    }

    const customName = params.customName?.trim() || def.name;
    const id = `prop-${crypto.randomUUID()}`;

    await tx.run(
      `INSERT INTO world_properties (
        id, region_id, opensc2k_tile_id, category, custom_name,
        x, y, footprint_size, purchase_price_delta, base_yield_delta,
        custom_price_locked, for_sale, owner_account, purchased_at, purchased_price_delta, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, NULL, ?, ?)`,
      id,
      regionId,
      def.tileId,
      def.category,
      customName,
      x,
      y,
      def.size,
      price,
      yieldDelta,
      customPriceLocked,
      forSale,
      now,
      now
    );

    await recalculateDynamicPricesInTx(tx, now);

    return (await tx.get<WorldPropertyRow>('SELECT * FROM world_properties WHERE id = ?', id))!;
  });
}

export async function updateProperty(
  dbOrClient: DbClient | DatabaseSync,
  propertyId: string,
  updates: {
    customName?: string;
    purchasePriceDelta?: number;
    baseYieldDelta?: number;
    customPriceLocked?: boolean;
    forSale?: boolean;
    ownerAccount?: string | null;
  }
) {
  const db = asDbClient(dbOrClient);
  const now = new Date().toISOString();

  return db.transaction(async (tx) => {
    const existing = await tx.get<WorldPropertyRow>('SELECT * FROM world_properties WHERE id = ?', propertyId);
    if (!existing) throw new Error('Property not found.');

    const customName =
      updates.customName !== undefined && updates.customName.trim() ? updates.customName.trim() : existing.custom_name;
    const purchasePriceDelta =
      updates.purchasePriceDelta !== undefined
        ? (() => {
            if (!Number.isFinite(updates.purchasePriceDelta) || updates.purchasePriceDelta < 0) {
              throw new Error('Price must be non-negative.');
            }
            return round2(updates.purchasePriceDelta);
          })()
        : Number(existing.purchase_price_delta);
    const baseYieldDelta =
      updates.baseYieldDelta !== undefined
        ? (() => {
            if (!Number.isFinite(updates.baseYieldDelta) || updates.baseYieldDelta < 0) {
              throw new Error('Cycle income must be non-negative.');
            }
            return round2(updates.baseYieldDelta);
          })()
        : Number(existing.base_yield_delta);
    const forSale = updates.forSale !== undefined ? (updates.forSale ? 1 : 0) : existing.for_sale;

    let customPriceLocked = Number(existing.custom_price_locked ?? 0);
    if (updates.customPriceLocked === false) {
      customPriceLocked = 0;
    } else if (updates.customPriceLocked === true) {
      customPriceLocked = 1;
    } else if (
      updates.purchasePriceDelta !== undefined &&
      round2(updates.purchasePriceDelta) !== Number(existing.purchase_price_delta)
    ) {
      customPriceLocked = 1;
    }

    let ownerAccount = existing.owner_account;
    let purchasedAt = existing.purchased_at;
    let purchasedPriceDelta = existing.purchased_price_delta;

    if (updates.ownerAccount !== undefined) {
      const target = updates.ownerAccount ? updates.ownerAccount.trim() : null;
      if (target && target !== existing.owner_account) {
        const userRow = await tx.get<{ account_number: string }>(
          'SELECT account_number FROM users WHERE account_number = ?',
          target
        );
        if (!userRow) throw new Error(`Account #${target} not found.`);
        ownerAccount = target;
        purchasedAt = now;
        purchasedPriceDelta = purchasePriceDelta;
        await tx.run(
          `INSERT INTO world_property_transactions (id, property_id, region_id, buyer_account, seller_account, price_delta, sales_tax_delta, total_paid_delta, tx_type, created_at)
           VALUES (?, ?, ?, ?, ?, 0, 0, 0, 'ADMIN_ASSIGN', ?)`,
          `wtx-${crypto.randomUUID()}`,
          existing.id,
          existing.region_id,
          target,
          existing.owner_account,
          now
        );
      } else if (target === null && existing.owner_account) {
        ownerAccount = null;
        purchasedAt = null;
        purchasedPriceDelta = null;
        await tx.run(
          `INSERT INTO world_property_transactions (id, property_id, region_id, buyer_account, seller_account, price_delta, sales_tax_delta, total_paid_delta, tx_type, created_at)
           VALUES (?, ?, ?, NULL, ?, 0, 0, 0, 'ADMIN_REVOKE', ?)`,
          `wtx-${crypto.randomUUID()}`,
          existing.id,
          existing.region_id,
          existing.owner_account,
          now
        );
      }
    }

    await tx.run(
      `UPDATE world_properties
       SET custom_name = ?, purchase_price_delta = ?, base_yield_delta = ?, custom_price_locked = ?, for_sale = ?,
           owner_account = ?, purchased_at = ?, purchased_price_delta = ?, updated_at = ?
       WHERE id = ?`,
      customName,
      purchasePriceDelta,
      baseYieldDelta,
      customPriceLocked,
      forSale,
      ownerAccount,
      purchasedAt,
      purchasedPriceDelta,
      now,
      propertyId
    );

    if (updates.customPriceLocked === false) {
      await recalculateDynamicPricesInTx(tx, now, existing.region_id);
    }

    return (await tx.get<WorldPropertyRow>('SELECT * FROM world_properties WHERE id = ?', propertyId))!;
  });
}

export async function deleteProperty(dbOrClient: DbClient | DatabaseSync, propertyId: string) {
  const db = asDbClient(dbOrClient);
  const now = new Date().toISOString();

  await db.transaction(async (tx) => {
    const existing = await tx.get<WorldPropertyRow>('SELECT * FROM world_properties WHERE id = ?', propertyId);
    if (!existing) throw new Error('Property not found.');

    if (existing.owner_account) {
      await tx.run(
        `INSERT INTO world_property_transactions (id, property_id, region_id, buyer_account, seller_account, price_delta, sales_tax_delta, total_paid_delta, tx_type, created_at)
         VALUES (?, ?, ?, NULL, ?, 0, 0, 0, 'ADMIN_REVOKE', ?)`,
        `wtx-${crypto.randomUUID()}`,
        existing.id,
        existing.region_id,
        existing.owner_account,
        now
      );
    }
    await tx.run('DELETE FROM world_properties WHERE id = ?', propertyId);
    await recalculateDynamicPricesInTx(tx, now);
  });

  return { ok: true };
}

export async function seedStarterCityLayout(dbOrClient: DbClient | DatabaseSync, regionId: string) {
  const db = asDbClient(dbOrClient);
  const region = await db.get<WorldRegionRow>('SELECT * FROM world_regions WHERE id = ?', regionId);
  if (!region) throw new Error('Region not found.');

  const ox = region.min_x;
  const oy = region.min_y;

  // Paint main cross avenues + small water pond / park features
  const terrainBatch: Array<{ x: number; y: number; terrainType: WorldTerrainType; opensc2kTileId: number }> = [];
  for (let i = 1; i <= 22; i++) {
    terrainBatch.push({ x: ox + 11, y: oy + i, terrainType: 'road', opensc2kTileId: 29 });
    terrainBatch.push({ x: ox + i, y: oy + 11, terrainType: 'road', opensc2kTileId: 29 });
  }
  for (let i = 4; i <= 19; i++) {
    terrainBatch.push({ x: ox + 5, y: oy + i, terrainType: 'road', opensc2kTileId: 29 });
    terrainBatch.push({ x: ox + i, y: oy + 5, terrainType: 'road', opensc2kTileId: 29 });
  }
  // Small parks near homes & shops + corner pond accent
  terrainBatch.push({ x: ox + 2, y: oy + 3, terrainType: 'park', opensc2kTileId: 13 });
  terrainBatch.push({ x: ox + 3, y: oy + 3, terrainType: 'park', opensc2kTileId: 13 });
  terrainBatch.push({ x: ox + 12, y: oy + 8, terrainType: 'park', opensc2kTileId: 13 });
  terrainBatch.push({ x: ox + 13, y: oy + 8, terrainType: 'park', opensc2kTileId: 13 });
  terrainBatch.push({ x: ox + 19, y: oy + 19, terrainType: 'water', opensc2kTileId: 270 });
  terrainBatch.push({ x: ox + 20, y: oy + 19, terrainType: 'water', opensc2kTileId: 270 });
  terrainBatch.push({ x: ox + 19, y: oy + 20, terrainType: 'park', opensc2kTileId: 13 });
  terrainBatch.push({ x: ox + 20, y: oy + 20, terrainType: 'trees', opensc2kTileId: 6 });

  await paintTerrainBatch(db, terrainBatch);

  const placements: Array<{ tileId: number; dx: number; dy: number; name?: string }> = [
    // Civic core
    { tileId: 208, dx: 12, dy: 12, name: `${region.name} Capitol` },
    { tileId: 204, dx: 16, dy: 18, name: `${region.name} Solar Plant` },
    // Houses (1x1) — mix of Starter, Family & Luxury (one far, one next to Capitol)
    { tileId: 112, dx: 2, dy: 2 },
    { tileId: 116, dx: 3, dy: 2 },
    { tileId: 120, dx: 4, dy: 2 },
    { tileId: 112, dx: 2, dy: 4 },
    { tileId: 116, dx: 3, dy: 4 },
    { tileId: 120, dx: 15, dy: 12 },
    // Apartments (2x2) — 9 total housing => 3 for sale
    { tileId: 141, dx: 6, dy: 2 },
    { tileId: 145, dx: 8, dy: 2 },
    { tileId: 140, dx: 6, dy: 6 },
    // Businesses (1x1, 2x2, 3x3) — 4 total => 2 for sale
    { tileId: 126, dx: 12, dy: 6 },
    { tileId: 148, dx: 13, dy: 6 },
    { tileId: 179, dx: 16, dy: 6 },
    { tileId: 151, dx: 13, dy: 2 },
    // Factories (1x1, 2x2, 3x3) — 4 total => 2 for sale
    { tileId: 130, dx: 2, dy: 13 },
    { tileId: 160, dx: 6, dy: 13 },
    { tileId: 189, dx: 6, dy: 16 },
    { tileId: 161, dx: 2, dy: 16 },
  ];

  let placedCount = 0;
  for (const p of placements) {
    try {
      await plopBuilding(db, {
        opensc2kTileId: p.tileId,
        x: ox + p.dx,
        y: oy + p.dy,
        customName: p.name,
        forceReplace: false,
      });
      placedCount += 1;
    } catch {
      // Skip tiles occupied by user-owned properties
    }
  }

  return { ok: true, regionId, placedCount };
}

export async function purchaseProperty(
  dbOrClient: DbClient | DatabaseSync,
  buyerAccountNumber: string,
  propertyId: string
) {
  const db = asDbClient(dbOrClient);
  const now = new Date().toISOString();

  return db.transaction(async (tx) => {
    await assertFundsNotFrozen(tx, buyerAccountNumber);

    const prop = await tx.get<WorldPropertyRow>('SELECT * FROM world_properties WHERE id = ?', propertyId);
    if (!prop) throw new Error('Property not found.');
    if (prop.for_sale !== 1) throw new Error('This property is not currently for sale.');
    if (prop.owner_account === buyerAccountNumber) throw new Error('You already own this property.');

    const region = await tx.get<WorldRegionRow>('SELECT * FROM world_regions WHERE id = ?', prop.region_id);
    if (!region) throw new Error('Region not found.');

    const price = new Decimal(prop.purchase_price_delta);
    const salesTax = price.mul(region.sales_tax_rate).div(100).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
    const totalPaid = price.plus(salesTax).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

    const buyerBal = await ensureUnifiedDeltaSynced(tx, buyerAccountNumber);
    if (new Decimal(buyerBal.balance).lt(totalPaid)) {
      throw new Error(`Insufficient Delta balance (need Δ${totalPaid.toFixed(2)}, have Δ${round2(buyerBal.balance).toFixed(2)}).`);
    }

    const nextBuyerDelta = round2(new Decimal(buyerBal.balance).minus(totalPaid));
    await tx.run(
      "UPDATE sim_user_balances SET balance = ?, updated_at = ? WHERE account_number = ? AND symbol = 'DELTA'",
      nextBuyerDelta,
      now,
      buyerAccountNumber
    );
    await syncExchangeDeltaToOverallAccount(
      tx,
      buyerAccountNumber,
      nextBuyerDelta,
      -totalPaid.toNumber(),
      `Bought ${prop.custom_name} in ${region.name} (Δ${price.toFixed(2)} + Δ${salesTax.toFixed(2)} tax)`
    );

    const sellerAccount = prop.owner_account;
    if (sellerAccount) {
      const sellerBal = await ensureUnifiedDeltaSynced(tx, sellerAccount);
      const nextSellerDelta = round2(new Decimal(sellerBal.balance).plus(price));
      await tx.run(
        "UPDATE sim_user_balances SET balance = ?, updated_at = ? WHERE account_number = ? AND symbol = 'DELTA'",
        nextSellerDelta,
        now,
        sellerAccount
      );
      await syncExchangeDeltaToOverallAccount(
        tx,
        sellerAccount,
        nextSellerDelta,
        price.toNumber(),
        `Sold ${prop.custom_name} in ${region.name} (Δ${price.toFixed(2)})`
      );
      await tx.run(
        'UPDATE world_regions SET treasury_delta = treasury_delta + ?, updated_at = ? WHERE id = ?',
        salesTax.toNumber(),
        now,
        region.id
      );
    } else {
      await tx.run(
        'UPDATE world_regions SET treasury_delta = treasury_delta + ?, updated_at = ? WHERE id = ?',
        totalPaid.toNumber(),
        now,
        region.id
      );
    }

    await tx.run(
      `UPDATE world_properties
       SET owner_account = ?, for_sale = 0, purchased_at = ?, purchased_price_delta = ?, updated_at = ?
       WHERE id = ?`,
      buyerAccountNumber,
      now,
      price.toNumber(),
      now,
      prop.id
    );

    const txId = `wtx-${crypto.randomUUID()}`;
    await tx.run(
      `INSERT INTO world_property_transactions (id, property_id, region_id, buyer_account, seller_account, price_delta, sales_tax_delta, total_paid_delta, tx_type, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'PURCHASE', ?)`,
      txId,
      prop.id,
      region.id,
      buyerAccountNumber,
      sellerAccount,
      price.toNumber(),
      salesTax.toNumber(),
      totalPaid.toNumber(),
      now
    );

    const updated = (await tx.get<WorldPropertyRow>('SELECT * FROM world_properties WHERE id = ?', prop.id))!;
    return {
      property: updated,
      priceDelta: price.toNumber(),
      salesTaxDelta: salesTax.toNumber(),
      totalPaidDelta: totalPaid.toNumber(),
      buyerBalanceDelta: nextBuyerDelta,
    };
  });
}

export async function setPropertyListing(
  dbOrClient: DbClient | DatabaseSync,
  ownerAccountNumber: string,
  propertyId: string,
  forSale: boolean,
  askingPriceDelta?: number
) {
  const db = asDbClient(dbOrClient);
  const now = new Date().toISOString();

  return db.transaction(async (tx) => {
    const prop = await tx.get<WorldPropertyRow>('SELECT * FROM world_properties WHERE id = ?', propertyId);
    if (!prop) throw new Error('Property not found.');
    if (prop.owner_account !== ownerAccountNumber) {
      throw new Error('You can only list or unlist properties you own.');
    }

    let nextPrice = Number(prop.purchase_price_delta);
    if (forSale && askingPriceDelta !== undefined) {
      if (!Number.isFinite(askingPriceDelta) || askingPriceDelta <= 0) {
        throw new Error('Asking price must be greater than zero.');
      }
      nextPrice = round2(askingPriceDelta);
    }

    await tx.run(
      'UPDATE world_properties SET for_sale = ?, purchase_price_delta = ?, updated_at = ? WHERE id = ?',
      forSale ? 1 : 0,
      nextPrice,
      now,
      prop.id
    );

    await tx.run(
      `INSERT INTO world_property_transactions (id, property_id, region_id, buyer_account, seller_account, price_delta, sales_tax_delta, total_paid_delta, tx_type, created_at)
       VALUES (?, ?, ?, NULL, ?, ?, 0, 0, ?, ?)`,
      `wtx-${crypto.randomUUID()}`,
      prop.id,
      prop.region_id,
      ownerAccountNumber,
      nextPrice,
      forSale ? 'LIST_FOR_SALE' : 'UNLIST',
      now
    );

    return (await tx.get<WorldPropertyRow>('SELECT * FROM world_properties WHERE id = ?', prop.id))!;
  });
}

export async function collectRegionalCycle(
  dbOrClient: DbClient | DatabaseSync,
  regionId: string
) {
  const db = asDbClient(dbOrClient);
  const now = new Date().toISOString();

  return db.transaction(async (tx) => {
    const region = await tx.get<WorldRegionRow>('SELECT * FROM world_regions WHERE id = ?', regionId);
    if (!region) throw new Error('Region not found.');

    const ownedProps = await tx.all<WorldPropertyRow>(
      'SELECT * FROM world_properties WHERE region_id = ? AND owner_account IS NOT NULL',
      regionId
    );

    let totalTaxCollected = new Decimal(0);
    let totalGrossIncome = new Decimal(0);
    let propertiesProcessed = 0;

    for (const prop of ownedProps) {
      const owner = prop.owner_account!;
      const grossIncome = new Decimal(prop.base_yield_delta);
      const incomeTax = grossIncome.mul(region.income_tax_rate).div(100).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
      const propertyTax = new Decimal(prop.purchase_price_delta)
        .mul(region.property_tax_rate)
        .div(100)
        .toDecimalPlaces(2, Decimal.ROUND_HALF_UP);
      const taxTotal = incomeTax.plus(propertyTax);
      const netChange = grossIncome.minus(taxTotal).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

      const bal = await ensureUnifiedDeltaSynced(tx, owner);
      const nextDelta = round2(Decimal.max(0, new Decimal(bal.balance).plus(netChange)));
      await tx.run(
        "UPDATE sim_user_balances SET balance = ?, updated_at = ? WHERE account_number = ? AND symbol = 'DELTA'",
        nextDelta,
        now,
        owner
      );
      await syncExchangeDeltaToOverallAccount(
        tx,
        owner,
        nextDelta,
        netChange.toNumber(),
        `City cycle (${region.name}): ${prop.custom_name} (Income Δ${grossIncome.toFixed(2)} - Tax Δ${taxTotal.toFixed(2)})`
      );

      totalGrossIncome = totalGrossIncome.plus(grossIncome);
      totalTaxCollected = totalTaxCollected.plus(taxTotal);
      propertiesProcessed += 1;

      await tx.run(
        `INSERT INTO world_property_transactions (id, property_id, region_id, buyer_account, seller_account, price_delta, sales_tax_delta, total_paid_delta, tx_type, created_at)
         VALUES (?, ?, ?, ?, NULL, ?, ?, ?, 'CYCLE_SETTLEMENT', ?)`,
        `wtx-${crypto.randomUUID()}`,
        prop.id,
        region.id,
        owner,
        grossIncome.toNumber(),
        taxTotal.toNumber(),
        netChange.toNumber(),
        now
      );
    }

    const taxCollectedNum = round2(totalTaxCollected);
    if (taxCollectedNum > 0) {
      await tx.run(
        'UPDATE world_regions SET treasury_delta = treasury_delta + ?, updated_at = ? WHERE id = ?',
        taxCollectedNum,
        now,
        regionId
      );
    }

    const updatedRegion = (await tx.get<WorldRegionRow>('SELECT * FROM world_regions WHERE id = ?', regionId))!;
    return {
      ok: true,
      regionId,
      propertiesProcessed,
      totalGrossIncomeDelta: round2(totalGrossIncome),
      totalTaxCollectedDelta: taxCollectedNum,
      treasuryDelta: round2(updatedRegion.treasury_delta),
    };
  });
}

// ============================================================================
// World Map Backups, Export & Identical Restore (Rolling 5 Server Backups)
// ============================================================================

export interface WorldMapBackupMeta {
  id: string;
  label: string;
  created_by: string;
  sha256: string;
  property_count: number;
  terrain_count: number;
  created_at: string;
}

export interface WorldMapBackupSnapshot {
  format: 'fennlandia-world-map-backup';
  version: 1;
  exportedAt: string;
  exportedBy: string;
  label: string;
  mapSize: number;
  sha256: string;
  data: {
    regions: WorldRegionRow[];
    terrainTiles: WorldTerrainTileRow[];
    properties: WorldPropertyRow[];
    transactions: WorldPropertyTxRow[];
  };
}

function computeSnapshotDataSha256(data: WorldMapBackupSnapshot['data']): string {
  return crypto.createHash('sha256').update(JSON.stringify(data)).digest('hex');
}

export async function buildWorldMapSnapshot(
  dbOrClient: DbClient | DatabaseSync,
  actorAccount: string,
  label?: string
): Promise<WorldMapBackupSnapshot> {
  const db = asDbClient(dbOrClient);
  const regions = await db.all<WorldRegionRow>('SELECT * FROM world_regions ORDER BY id ASC');
  const terrainTiles = await db.all<WorldTerrainTileRow>(
    'SELECT * FROM world_terrain_tiles ORDER BY y ASC, x ASC'
  );
  const properties = await db.all<WorldPropertyRow>(
    'SELECT * FROM world_properties ORDER BY y ASC, x ASC, id ASC'
  );
  const transactions = await db.all<WorldPropertyTxRow>(
    'SELECT * FROM world_property_transactions ORDER BY created_at ASC, id ASC'
  );

  const data: WorldMapBackupSnapshot['data'] = {
    regions,
    terrainTiles,
    properties,
    transactions,
  };
  const sha256 = computeSnapshotDataSha256(data);
  const exportedAt = new Date().toISOString();
  return {
    format: 'fennlandia-world-map-backup',
    version: 1,
    exportedAt,
    exportedBy: actorAccount,
    label: label?.trim() || `World Map Backup (${exportedAt.slice(0, 16).replace('T', ' ')} UTC)`,
    mapSize: WORLD_SIZE,
    sha256,
    data,
  };
}

export async function listServerWorldMapBackups(
  dbOrClient: DbClient | DatabaseSync
): Promise<WorldMapBackupMeta[]> {
  const db = asDbClient(dbOrClient);
  return db.all<WorldMapBackupMeta>(
    `SELECT id, label, created_by, sha256, property_count, terrain_count, created_at
     FROM world_map_backups
     ORDER BY created_at DESC, id DESC
     LIMIT 5`
  );
}

export async function saveServerWorldMapBackup(
  dbOrClient: DbClient | DatabaseSync,
  actorAccount: string,
  label?: string
): Promise<{ backup: WorldMapBackupMeta; backups: WorldMapBackupMeta[] }> {
  const db = asDbClient(dbOrClient);
  const snapshot = await buildWorldMapSnapshot(db, actorAccount, label);
  const id = `wmb-${crypto.randomUUID()}`;
  const now = new Date().toISOString();

  await db.run(
    `INSERT INTO world_map_backups (id, label, created_by, snapshot_json, sha256, property_count, terrain_count, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    id,
    snapshot.label,
    actorAccount,
    JSON.stringify(snapshot),
    snapshot.sha256,
    snapshot.data.properties.length,
    snapshot.data.terrainTiles.length,
    now
  );

  // Prune to keep ONLY the 5 most recent backups on the server
  const allRows = await db.all<{ id: string }>(
    'SELECT id FROM world_map_backups ORDER BY created_at DESC, id DESC'
  );
  if (allRows.length > 5) {
    for (const stale of allRows.slice(5)) {
      await db.run('DELETE FROM world_map_backups WHERE id = ?', stale.id);
    }
  }

  const backups = await listServerWorldMapBackups(db);
  const backup = backups.find((b) => b.id === id) ?? {
    id,
    label: snapshot.label,
    created_by: actorAccount,
    sha256: snapshot.sha256,
    property_count: snapshot.data.properties.length,
    terrain_count: snapshot.data.terrainTiles.length,
    created_at: now,
  };
  return { backup, backups };
}

export async function getServerWorldMapBackup(
  dbOrClient: DbClient | DatabaseSync,
  backupId: string
): Promise<{ meta: WorldMapBackupMeta; snapshot: WorldMapBackupSnapshot } | null> {
  const db = asDbClient(dbOrClient);
  const row = await db.get<WorldMapBackupMeta & { snapshot_json: string }>(
    'SELECT * FROM world_map_backups WHERE id = ?',
    backupId
  );
  if (!row) return null;
  const snapshot = JSON.parse(row.snapshot_json) as WorldMapBackupSnapshot;
  return {
    meta: {
      id: row.id,
      label: row.label,
      created_by: row.created_by,
      sha256: row.sha256,
      property_count: row.property_count,
      terrain_count: row.terrain_count,
      created_at: row.created_at,
    },
    snapshot,
  };
}

export async function restoreWorldMapFromSnapshot(
  dbOrClient: DbClient | DatabaseSync,
  snapshotInput: unknown,
  _actorAccount: string
): Promise<{
  ok: true;
  regionsRestored: number;
  terrainRestored: number;
  propertiesRestored: number;
  transactionsRestored: number;
  missingOwners: string[];
}> {
  const db = asDbClient(dbOrClient);
  if (!snapshotInput || typeof snapshotInput !== 'object') {
    throw new Error('Invalid backup payload.');
  }
  const snap = snapshotInput as Partial<WorldMapBackupSnapshot>;
  if (snap.format !== 'fennlandia-world-map-backup' || snap.version !== 1) {
    throw new Error('Unsupported backup format or version.');
  }
  if (!snap.data || typeof snap.data !== 'object') {
    throw new Error('Backup data section is missing.');
  }
  const { regions, terrainTiles, properties, transactions } = snap.data;
  if (!Array.isArray(regions) || regions.length !== 4) {
    throw new Error('Backup must contain exactly 4 regions.');
  }
  const expectedRegionIds = new Set(['region-1', 'region-2', 'region-3', 'region-4']);
  for (const r of regions) {
    if (!r || !expectedRegionIds.has(r.id)) {
      throw new Error('Backup regions must cover region-1 through region-4.');
    }
    expectedRegionIds.delete(r.id);
  }
  if (expectedRegionIds.size > 0) {
    throw new Error('Backup is missing one or more required regions.');
  }
  if (!Array.isArray(terrainTiles) || !Array.isArray(properties) || !Array.isArray(transactions)) {
    throw new Error('Backup terrainTiles, properties, and transactions must be arrays.');
  }

  const expectedSha = computeSnapshotDataSha256(snap.data);
  if (!snap.sha256 || snap.sha256 !== expectedSha) {
    throw new Error('Backup checksum verification failed. File may be corrupted or tampered with.');
  }

  const missingOwnersSet = new Set<string>();

  await db.transaction(async (tx) => {
    const userRows = await tx.all<{ account_number: string }>('SELECT account_number FROM users');
    const existingUsers = new Set(userRows.map((u) => u.account_number));

    await tx.run('DELETE FROM world_property_transactions');
    await tx.run('DELETE FROM world_properties');
    await tx.run('DELETE FROM world_terrain_tiles');

    for (const r of regions) {
      await tx.run(
        `INSERT INTO world_regions (
          id, name, description, color,
          min_x, max_x, min_y, max_y,
          property_tax_rate, sales_tax_rate, income_tax_rate,
          default_house_price, default_apartment_price, default_business_price, default_factory_price,
          treasury_delta, ordinances_json, mayor_account, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT (id) DO UPDATE SET
          name = excluded.name,
          description = excluded.description,
          color = excluded.color,
          min_x = excluded.min_x,
          max_x = excluded.max_x,
          min_y = excluded.min_y,
          max_y = excluded.max_y,
          property_tax_rate = excluded.property_tax_rate,
          sales_tax_rate = excluded.sales_tax_rate,
          income_tax_rate = excluded.income_tax_rate,
          default_house_price = excluded.default_house_price,
          default_apartment_price = excluded.default_apartment_price,
          default_business_price = excluded.default_business_price,
          default_factory_price = excluded.default_factory_price,
          treasury_delta = excluded.treasury_delta,
          ordinances_json = excluded.ordinances_json,
          mayor_account = excluded.mayor_account,
          updated_at = excluded.updated_at`,
        r.id,
        r.name,
        r.description ?? '',
        r.color,
        r.min_x,
        r.max_x,
        r.min_y,
        r.max_y,
        r.property_tax_rate,
        r.sales_tax_rate,
        r.income_tax_rate,
        r.default_house_price,
        r.default_apartment_price,
        r.default_business_price,
        r.default_factory_price,
        r.treasury_delta ?? 0,
        r.ordinances_json ?? '{}',
        r.mayor_account ?? null,
        r.updated_at
      );
    }

    for (const t of terrainTiles) {
      await tx.run(
        `INSERT INTO world_terrain_tiles (x, y, terrain_type, opensc2k_tile_id, elevation)
         VALUES (?, ?, ?, ?, ?)`,
        t.x,
        t.y,
        t.terrain_type,
        t.opensc2k_tile_id,
        t.elevation ?? 0
      );
    }

    // Restore every property identically WITHOUT running dynamic price recalculation
    for (const p of properties) {
      let owner = p.owner_account ?? null;
      if (owner && !existingUsers.has(owner)) {
        missingOwnersSet.add(owner);
        owner = null;
      }
      await tx.run(
        `INSERT INTO world_properties (
          id, region_id, opensc2k_tile_id, category, custom_name,
          x, y, footprint_size, purchase_price_delta, base_yield_delta,
          custom_price_locked, for_sale, owner_account, purchased_at, purchased_price_delta,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        p.id,
        p.region_id,
        p.opensc2k_tile_id,
        p.category,
        p.custom_name,
        p.x,
        p.y,
        p.footprint_size,
        p.purchase_price_delta,
        p.base_yield_delta,
        Number(p.custom_price_locked ?? 0),
        Number(p.for_sale ?? 0),
        owner,
        p.purchased_at ?? null,
        p.purchased_price_delta ?? null,
        p.created_at,
        p.updated_at
      );
    }

    for (const wtx of transactions) {
      await tx.run(
        `INSERT INTO world_property_transactions (
          id, property_id, region_id, buyer_account, seller_account,
          price_delta, sales_tax_delta, total_paid_delta, tx_type, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        wtx.id,
        wtx.property_id,
        wtx.region_id,
        wtx.buyer_account ?? null,
        wtx.seller_account ?? null,
        wtx.price_delta,
        wtx.sales_tax_delta ?? 0,
        wtx.total_paid_delta,
        wtx.tx_type,
        wtx.created_at
      );
    }
  });

  return {
    ok: true,
    regionsRestored: regions.length,
    terrainRestored: terrainTiles.length,
    propertiesRestored: properties.length,
    transactionsRestored: transactions.length,
    missingOwners: Array.from(missingOwnersSet),
  };
}
