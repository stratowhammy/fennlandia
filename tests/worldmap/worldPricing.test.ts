import { describe, expect, it } from 'vitest';
import {
  CAPITOL_TILE_ID,
  CENTRAL_PARK_TILE_ID,
  computeDynamicPropertyValuation,
  footprintDistance,
  HOUSE_FAMILY_TILE_ID,
  HOUSE_LUXURY_TILE_ID,
  HOUSE_STARTER_TILE_ID,
  SMALL_PARK_TILE_ID,
  type PricingPropertyInput,
  type PricingRegionInput,
  type PricingTerrainInput,
} from '../../src/worldmap/worldPricing';

const region: PricingRegionInput = {
  id: 'region-1',
  default_house_price: 200,
  default_apartment_price: 400,
  default_business_price: 600,
  default_factory_price: 800,
};

function makeProp(
  id: string,
  tileId: number,
  category: PricingPropertyInput['category'],
  x: number,
  y: number,
  size: number,
  regionId = 'region-1'
): PricingPropertyInput {
  return {
    id,
    region_id: regionId,
    opensc2k_tile_id: tileId,
    category,
    x,
    y,
    footprint_size: size,
  };
}

describe('Dynamic Property Valuation Engine', () => {
  it('computes edge-to-edge footprint distance accurately', () => {
    expect(footprintDistance({ x: 2, y: 2, size: 1 }, { x: 3, y: 2, size: 1 })).toBe(1);
    expect(footprintDistance({ x: 2, y: 2, size: 1 }, { x: 4, y: 2, size: 1 })).toBe(2);
    expect(footprintDistance({ x: 2, y: 2, size: 2 }, { x: 4, y: 2, size: 3 })).toBe(1);
  });

  it('increases Family Home value from nearby Starter, Family, and Luxury homes', () => {
    const family = makeProp('fam', HOUSE_FAMILY_TILE_ID, 'house', 10, 10, 1);
    const alone = computeDynamicPropertyValuation(family, region, [family], []);
    expect(alone.basePriceDelta).toBe(200);
    expect(alone.finalPriceDelta).toBe(200);

    const neighbors = [
      family,
      makeProp('s1', HOUSE_STARTER_TILE_ID, 'house', 9, 10, 1),
      makeProp('f1', HOUSE_FAMILY_TILE_ID, 'house', 11, 10, 1),
      makeProp('l1', HOUSE_LUXURY_TILE_ID, 'house', 10, 9, 1),
    ];
    const withHomes = computeDynamicPropertyValuation(family, region, neighbors, []);
    expect(withHomes.finalPriceDelta).toBeGreaterThan(alone.finalPriceDelta);
    expect(withHomes.factors.some((f) => f.key === 'homes' && f.pct > 0)).toBe(true);
  });

  it('increases Family Home value from nearby Small Office and Stores', () => {
    const family = makeProp('fam', HOUSE_FAMILY_TILE_ID, 'house', 10, 10, 1);
    const alone = computeDynamicPropertyValuation(family, region, [family], []);

    const withStores = computeDynamicPropertyValuation(
      family,
      region,
      [
        family,
        makeProp('office', 128, 'business', 12, 10, 1),
        makeProp('store', 126, 'business', 10, 12, 1),
        makeProp('grocery', 149, 'business', 7, 10, 2),
      ],
      []
    );
    expect(withStores.finalPriceDelta).toBeGreaterThan(alone.finalPriceDelta);
    expect(withStores.factors.some((f) => f.key === 'commercial' && f.pct > 0)).toBe(true);
  });

  it('increases Family Home value when closer to the Capitol', () => {
    const capitol = makeProp('cap', CAPITOL_TILE_ID, 'civic', 10, 10, 3);
    const nearFamily = makeProp('near', HOUSE_FAMILY_TILE_ID, 'house', 13, 10, 1);
    const farFamily = makeProp('far', HOUSE_FAMILY_TILE_ID, 'house', 22, 22, 1);

    const nearVal = computeDynamicPropertyValuation(nearFamily, region, [capitol, nearFamily, farFamily], []);
    const farVal = computeDynamicPropertyValuation(farFamily, region, [capitol, nearFamily, farFamily], []);

    expect(nearVal.finalPriceDelta).toBeGreaterThan(farVal.finalPriceDelta);
    expect(nearVal.factors.some((f) => f.key === 'capitol' && f.pct > 0)).toBe(true);
  });

  it('prices Luxury Homes highest right next to the Capitol and strictly lowers value with distance', () => {
    const capitol = makeProp('cap', CAPITOL_TILE_ID, 'civic', 2, 2, 3);
    const luxNear = makeProp('ln', HOUSE_LUXURY_TILE_ID, 'house', 5, 2, 1); // dist 1
    const luxMid = makeProp('lm', HOUSE_LUXURY_TILE_ID, 'house', 12, 2, 1); // dist 8
    const luxFar = makeProp('lf', HOUSE_LUXURY_TILE_ID, 'house', 22, 22, 1); // dist > 20

    const props = [capitol, luxNear, luxMid, luxFar];
    const vNear = computeDynamicPropertyValuation(luxNear, region, props, []);
    const vMid = computeDynamicPropertyValuation(luxMid, region, props, []);
    const vFar = computeDynamicPropertyValuation(luxFar, region, props, []);

    expect(vNear.basePriceDelta).toBe(280); // 1.4x default house price
    expect(vNear.finalPriceDelta).toBeGreaterThan(vMid.finalPriceDelta);
    expect(vMid.finalPriceDelta).toBeGreaterThan(vFar.finalPriceDelta);
    expect(vFar.factors.some((f) => f.key === 'capitol' && f.pct < 0)).toBe(true);
  });

  it('penalizes ALL housing types near industrial sites, with closer distance hurting more', () => {
    const targets: PricingPropertyInput[] = [
      makeProp('starter', HOUSE_STARTER_TILE_ID, 'house', 10, 10, 1),
      makeProp('family', HOUSE_FAMILY_TILE_ID, 'house', 10, 10, 1),
      makeProp('luxury', HOUSE_LUXURY_TILE_ID, 'house', 10, 10, 1),
      makeProp('apt', 141, 'apartment', 10, 10, 2),
    ];

    const industrialSites: PricingPropertyInput[] = [
      makeProp('wh', 130, 'factory', 12, 10, 1),
      makeProp('fac2', 160, 'factory', 12, 10, 2),
      makeProp('fac3', 189, 'factory', 12, 10, 3),
      makeProp('dist', 192, 'factory', 12, 10, 3),
    ];

    for (const target of targets) {
      const baseVal = computeDynamicPropertyValuation(target, region, [target], []);
      for (const ind of industrialSites) {
        const closeIndVal = computeDynamicPropertyValuation(target, region, [target, ind], []);
        expect(closeIndVal.finalPriceDelta).toBeLessThan(baseVal.finalPriceDelta);
        expect(closeIndVal.factors.some((f) => f.key === 'industrial' && f.pct < 0)).toBe(true);
      }

      // Closer large factory drops value more than distant large factory
      const nearFac = makeProp('nf', 189, 'factory', 12, 10, 3);
      const farFac = makeProp('ff', 189, 'factory', 18, 10, 3);
      const nearVal = computeDynamicPropertyValuation(target, region, [target, nearFac], []);
      const farVal = computeDynamicPropertyValuation(target, region, [target, farFac], []);
      expect(nearVal.finalPriceDelta).toBeLessThan(farVal.finalPriceDelta);
    }
  });

  it('increases BOTH housing and store/commercial values near Small Parks and Central Park', () => {
    const smallPark: PricingTerrainInput = { x: 11, y: 10, terrain_type: 'park', opensc2k_tile_id: SMALL_PARK_TILE_ID };
    const centralPark = makeProp('cp', CENTRAL_PARK_TILE_ID, 'civic', 11, 10, 3);

    const targets: PricingPropertyInput[] = [
      makeProp('fam', HOUSE_FAMILY_TILE_ID, 'house', 10, 10, 1),
      makeProp('apt', 141, 'apartment', 9, 10, 2),
      makeProp('store', 126, 'business', 10, 10, 1),
      makeProp('shop', 148, 'business', 9, 10, 2),
    ];

    for (const t of targets) {
      const baseline = computeDynamicPropertyValuation(t, region, [t], []);
      const withSmallPark = computeDynamicPropertyValuation(t, region, [t], [smallPark]);
      const withCentralPark = computeDynamicPropertyValuation(t, region, [t, centralPark], []);

      expect(withSmallPark.finalPriceDelta).toBeGreaterThan(baseline.finalPriceDelta);
      expect(withCentralPark.finalPriceDelta).toBeGreaterThan(baseline.finalPriceDelta);
      expect(withSmallPark.factors.some((f) => f.key === 'parks' && f.pct > 0)).toBe(true);
      expect(withCentralPark.factors.some((f) => f.key === 'parks' && f.pct > 0)).toBe(true);
    }
  });
});
