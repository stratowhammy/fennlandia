import Decimal from 'decimal.js';
import type { WorldPropertyCategory, WorldTerrainType } from './opensc2kCatalog';

export const CAPITOL_TILE_ID = 208;
export const CENTRAL_PARK_TILE_ID = 213;
export const SMALL_PARK_TILE_ID = 13;

export const HOUSE_STARTER_TILE_ID = 112;
export const HOUSE_FAMILY_TILE_ID = 116;
export const HOUSE_LUXURY_TILE_ID = 120;

export const STORE_AND_SMALL_OFFICE_TILE_IDS: ReadonlySet<number> = new Set([126, 128, 148, 149]);

export interface PricingRegionInput {
  id: string;
  default_house_price: number;
  default_apartment_price: number;
  default_business_price: number;
  default_factory_price: number;
}

export interface PricingPropertyInput {
  id?: string;
  region_id: string;
  opensc2k_tile_id: number;
  category: WorldPropertyCategory;
  x: number;
  y: number;
  footprint_size: number;
}

export interface PricingTerrainInput {
  x: number;
  y: number;
  terrain_type: WorldTerrainType | string;
  opensc2k_tile_id: number;
}

export interface ValuationFactor {
  key: string;
  label: string;
  pct: number;
  deltaAmount: number;
}

export interface DynamicPropertyValuation {
  basePriceDelta: number;
  finalPriceDelta: number;
  multiplier: number;
  totalPct: number;
  factors: ValuationFactor[];
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function round1(val: Decimal.Value): number {
  return new Decimal(val).toDecimalPlaces(1, Decimal.ROUND_HALF_UP).toNumber();
}

function round2(val: Decimal.Value): number {
  return new Decimal(val).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toNumber();
}

/**
 * Edge-to-edge Euclidean distance between two axis-aligned square footprints.
 * Adjacent tiles sharing an edge have distance 1.
 */
export function footprintDistance(
  a: { x: number; y: number; size: number },
  b: { x: number; y: number; size: number }
): number {
  const dx = Math.max(0, b.x - (a.x + a.size - 1), a.x - (b.x + b.size - 1));
  const dy = Math.max(0, b.y - (a.y + a.size - 1), a.y - (b.y + b.size - 1));
  return Math.hypot(dx, dy);
}

/**
 * Strictly decreasing linear proximity weight in (0, 1] for distances in [1, radius].
 * Returns 0 when dist <= 0 (overlapping) or dist > radius.
 */
export function proximityFalloff(dist: number, radius: number): number {
  if (dist <= 0 || dist > radius || radius <= 0) return 0;
  return Math.max(0, 1 - (dist - 1) / radius);
}

export function computeBasePriceDelta(
  region: PricingRegionInput,
  category: WorldPropertyCategory,
  tileId: number
): number {
  switch (category) {
    case 'civic':
      return 0;
    case 'house': {
      let tierMultiplier = 1;
      if (tileId === HOUSE_STARTER_TILE_ID) tierMultiplier = 0.85;
      else if (tileId === HOUSE_FAMILY_TILE_ID) tierMultiplier = 1.0;
      else if (tileId === HOUSE_LUXURY_TILE_ID) tierMultiplier = 1.4;
      return round2(new Decimal(region.default_house_price).mul(tierMultiplier));
    }
    case 'apartment':
      return round2(region.default_apartment_price);
    case 'business':
      return round2(region.default_business_price);
    case 'factory':
      return round2(region.default_factory_price);
    default:
      return 0;
  }
}

function isSameTarget(target: PricingPropertyInput, other: PricingPropertyInput): boolean {
  if (target.id !== undefined && other.id !== undefined) {
    return target.id === other.id;
  }
  return target.x === other.x && target.y === other.y && target.region_id === other.region_id;
}

export function computeDynamicPropertyValuation(
  target: PricingPropertyInput,
  region: PricingRegionInput,
  allProperties: readonly PricingPropertyInput[],
  terrainTiles: readonly PricingTerrainInput[]
): DynamicPropertyValuation {
  const basePriceDelta = computeBasePriceDelta(region, target.category, target.opensc2k_tile_id);

  if (target.category === 'civic') {
    return { basePriceDelta: 0, finalPriceDelta: 0, multiplier: 1, totalPct: 0, factors: [] };
  }

  if (target.category === 'factory') {
    return { basePriceDelta, finalPriceDelta: basePriceDelta, multiplier: 1, totalPct: 0, factors: [] };
  }

  const targetFootprint = { x: target.x, y: target.y, size: target.footprint_size };
  const rawFactors: Array<{ key: string; label: string; pct: number }> = [];

  const computeParkBonus = (capPct: number): number => {
    let parkSum = 0;
    for (const tile of terrainTiles) {
      if (tile.terrain_type !== 'park' && tile.opensc2k_tile_id !== SMALL_PARK_TILE_ID) continue;
      const dist = footprintDistance(targetFootprint, { x: tile.x, y: tile.y, size: 1 });
      if (dist > 0 && dist <= 6) {
        parkSum += 6 * proximityFalloff(dist, 6);
      }
    }
    for (const other of allProperties) {
      if (isSameTarget(target, other)) continue;
      if (other.opensc2k_tile_id !== CENTRAL_PARK_TILE_ID) continue;
      const dist = footprintDistance(targetFootprint, {
        x: other.x,
        y: other.y,
        size: other.footprint_size,
      });
      if (dist > 0 && dist <= 6) {
        parkSum += 16 * proximityFalloff(dist, 6);
      }
    }
    return clamp(parkSum, 0, capPct);
  };

  if (target.category === 'house' || target.category === 'apartment') {
    // 1. Nearby Homes Bonus (radius 6)
    let homesRaw = 0;
    for (const other of allProperties) {
      if (isSameTarget(target, other) || other.category !== 'house') continue;
      const dist = footprintDistance(targetFootprint, {
        x: other.x,
        y: other.y,
        size: other.footprint_size,
      });
      if (dist <= 0 || dist > 6) continue;
      let weight = 5.0;
      if (other.opensc2k_tile_id === HOUSE_STARTER_TILE_ID) weight = 3.5;
      else if (other.opensc2k_tile_id === HOUSE_FAMILY_TILE_ID) weight = 5.0;
      else if (other.opensc2k_tile_id === HOUSE_LUXURY_TILE_ID) weight = 7.5;
      homesRaw += weight * proximityFalloff(dist, 6);
    }
    let homesPct = 0;
    if (target.category === 'house' && target.opensc2k_tile_id === HOUSE_FAMILY_TILE_ID) {
      homesPct = clamp(homesRaw * 1.0, 0, 28);
    } else if (target.category === 'house' && target.opensc2k_tile_id === HOUSE_LUXURY_TILE_ID) {
      homesPct = clamp(homesRaw * 0.35, 0, 10);
    } else {
      homesPct = clamp(homesRaw * 0.5, 0, 14);
    }
    rawFactors.push({ key: 'homes', label: 'Nearby Homes', pct: homesPct });

    // 2. Shops & Small Offices Bonus (radius 7)
    let commercialRaw = 0;
    for (const other of allProperties) {
      if (isSameTarget(target, other) || other.category !== 'business') continue;
      const dist = footprintDistance(targetFootprint, {
        x: other.x,
        y: other.y,
        size: other.footprint_size,
      });
      if (dist <= 0 || dist > 7) continue;
      const weight = STORE_AND_SMALL_OFFICE_TILE_IDS.has(other.opensc2k_tile_id) ? 7.0 : 4.5;
      commercialRaw += weight * proximityFalloff(dist, 7);
    }
    let commercialPct = 0;
    if (target.category === 'house' && target.opensc2k_tile_id === HOUSE_FAMILY_TILE_ID) {
      commercialPct = clamp(commercialRaw * 1.0, 0, 22);
    } else if (target.category === 'house' && target.opensc2k_tile_id === HOUSE_LUXURY_TILE_ID) {
      commercialPct = clamp(commercialRaw * 0.25, 0, 8);
    } else {
      commercialPct = clamp(commercialRaw * 0.6, 0, 14);
    }
    rawFactors.push({ key: 'commercial', label: 'Shops & Small Offices', pct: commercialPct });

    // 3. Capitol Proximity (same region only)
    let nearestCapDist: number | null = null;
    for (const other of allProperties) {
      if (isSameTarget(target, other)) continue;
      if (other.region_id !== target.region_id || other.opensc2k_tile_id !== CAPITOL_TILE_ID) continue;
      const dist = footprintDistance(targetFootprint, {
        x: other.x,
        y: other.y,
        size: other.footprint_size,
      });
      if (nearestCapDist === null || dist < nearestCapDist) {
        nearestCapDist = dist;
      }
    }
    if (nearestCapDist !== null && nearestCapDist > 0) {
      if (target.category === 'house' && target.opensc2k_tile_id === HOUSE_LUXURY_TILE_ID) {
        const capPct = clamp(45 - (nearestCapDist - 1) * 4.0, -30, 45);
        rawFactors.push({
          key: 'capitol',
          label: capPct >= 0 ? 'Near Capitol' : 'Far from Capitol',
          pct: capPct,
        });
      } else if (target.category === 'house' && target.opensc2k_tile_id === HOUSE_FAMILY_TILE_ID) {
        rawFactors.push({
          key: 'capitol',
          label: 'Near Capitol',
          pct: 20 * proximityFalloff(nearestCapDist, 12),
        });
      } else {
        rawFactors.push({
          key: 'capitol',
          label: 'Near Capitol',
          pct: 12 * proximityFalloff(nearestCapDist, 10),
        });
      }
    }

    // 4. Industrial Penalty (radius 9, applies to all housing: houses & apartments)
    let industrialRaw = 0;
    for (const other of allProperties) {
      if (isSameTarget(target, other) || other.category !== 'factory') continue;
      const dist = footprintDistance(targetFootprint, {
        x: other.x,
        y: other.y,
        size: other.footprint_size,
      });
      if (dist <= 0 || dist > 9) continue;
      let penalty = -10;
      if (other.footprint_size === 2) penalty = -16;
      else if (other.footprint_size >= 3) penalty = -22;
      industrialRaw += penalty * proximityFalloff(dist, 9);
    }
    rawFactors.push({
      key: 'industrial',
      label: 'Near Industry',
      pct: clamp(industrialRaw, -55, 0),
    });

    // 5. Parks Bonus (radius 6)
    rawFactors.push({
      key: 'parks',
      label: 'Near Parks',
      pct: computeParkBonus(30),
    });
  } else if (target.category === 'business') {
    // Stores / commercial benefit from nearby parks (radius 6, capped at +25%)
    rawFactors.push({
      key: 'parks',
      label: 'Near Parks',
      pct: computeParkBonus(25),
    });
  }

  const baseDec = new Decimal(basePriceDelta);
  const factors: ValuationFactor[] = [];
  let totalPctDec = new Decimal(0);

  for (const f of rawFactors) {
    const pct = round1(f.pct);
    if (Math.abs(pct) < 0.1) continue;
    const deltaAmount = baseDec.mul(pct).div(100).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toNumber();
    factors.push({ key: f.key, label: f.label, pct, deltaAmount });
    totalPctDec = totalPctDec.plus(pct);
  }

  const totalPct = round1(totalPctDec);
  const rawMultiplier = new Decimal(1).plus(totalPctDec.div(100));
  const clampedMultiplierDec = Decimal.max(0.35, Decimal.min(2.25, rawMultiplier));
  const multiplier = clampedMultiplierDec.toDecimalPlaces(4, Decimal.ROUND_HALF_UP).toNumber();
  const finalPriceDelta = baseDec.mul(clampedMultiplierDec).toDecimalPlaces(2, Decimal.ROUND_HALF_UP).toNumber();

  return {
    basePriceDelta,
    finalPriceDelta,
    multiplier,
    totalPct,
    factors,
  };
}
