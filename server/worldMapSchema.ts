import type { DatabaseSync } from 'node:sqlite';
import type { DbClient } from './dbAdapter';
import { DEFAULT_WORLD_REGIONS } from '../src/worldmap/opensc2kCatalog';

export function buildWorldMapDDL(dialect: 'sqlite' | 'postgres'): string {
  const num = dialect === 'postgres' ? 'DOUBLE PRECISION' : 'REAL';
  return `
    CREATE TABLE IF NOT EXISTS world_regions (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      color TEXT NOT NULL,
      min_x INTEGER NOT NULL,
      max_x INTEGER NOT NULL,
      min_y INTEGER NOT NULL,
      max_y INTEGER NOT NULL,
      property_tax_rate ${num} NOT NULL,
      sales_tax_rate ${num} NOT NULL,
      income_tax_rate ${num} NOT NULL,
      default_house_price ${num} NOT NULL,
      default_apartment_price ${num} NOT NULL,
      default_business_price ${num} NOT NULL,
      default_factory_price ${num} NOT NULL,
      treasury_delta ${num} NOT NULL DEFAULT 0,
      ordinances_json TEXT NOT NULL DEFAULT '{}',
      mayor_account TEXT,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS world_terrain_tiles (
      x INTEGER NOT NULL,
      y INTEGER NOT NULL,
      terrain_type TEXT NOT NULL,
      opensc2k_tile_id INTEGER NOT NULL,
      elevation INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (x, y)
    );

    CREATE TABLE IF NOT EXISTS world_properties (
      id TEXT PRIMARY KEY,
      region_id TEXT NOT NULL REFERENCES world_regions(id) ON DELETE CASCADE,
      opensc2k_tile_id INTEGER NOT NULL,
      category TEXT NOT NULL CHECK (category IN ('house', 'apartment', 'business', 'factory', 'civic')),
      custom_name TEXT NOT NULL,
      x INTEGER NOT NULL,
      y INTEGER NOT NULL,
      footprint_size INTEGER NOT NULL DEFAULT 1,
      purchase_price_delta ${num} NOT NULL DEFAULT 0,
      base_yield_delta ${num} NOT NULL DEFAULT 0,
      custom_price_locked INTEGER NOT NULL DEFAULT 0,
      for_sale INTEGER NOT NULL DEFAULT 1,
      owner_account TEXT REFERENCES users(account_number) ON DELETE SET NULL,
      purchased_at TEXT,
      purchased_price_delta ${num},
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS world_property_transactions (
      id TEXT PRIMARY KEY,
      property_id TEXT NOT NULL,
      region_id TEXT NOT NULL,
      buyer_account TEXT,
      seller_account TEXT,
      price_delta ${num} NOT NULL,
      sales_tax_delta ${num} NOT NULL DEFAULT 0,
      total_paid_delta ${num} NOT NULL,
      tx_type TEXT NOT NULL CHECK (tx_type IN ('PURCHASE', 'LIST_FOR_SALE', 'UNLIST', 'ADMIN_ASSIGN', 'ADMIN_REVOKE', 'CYCLE_SETTLEMENT')),
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS world_map_backups (
      id TEXT PRIMARY KEY,
      label TEXT NOT NULL,
      created_by TEXT NOT NULL,
      snapshot_json TEXT NOT NULL,
      sha256 TEXT NOT NULL,
      property_count INTEGER NOT NULL DEFAULT 0,
      terrain_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_world_properties_region ON world_properties (region_id);
    CREATE INDEX IF NOT EXISTS idx_world_properties_owner ON world_properties (owner_account);
    CREATE INDEX IF NOT EXISTS idx_world_tx_region ON world_property_transactions (region_id);
    CREATE INDEX IF NOT EXISTS idx_world_backups_created ON world_map_backups (created_at DESC);
  `;
}

export function seedWorldMapSync(db: DatabaseSync): void {
  const now = new Date().toISOString();
  const stmt = db.prepare(`
    INSERT INTO world_regions (
      id, name, description, color,
      min_x, max_x, min_y, max_y,
      property_tax_rate, sales_tax_rate, income_tax_rate,
      default_house_price, default_apartment_price, default_business_price, default_factory_price,
      treasury_delta, ordinances_json, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, '{}', ?)
    ON CONFLICT (id) DO NOTHING
  `);

  for (const r of DEFAULT_WORLD_REGIONS) {
    stmt.run(
      r.id,
      r.name,
      r.description,
      r.color,
      r.minX,
      r.maxX,
      r.minY,
      r.maxY,
      r.propertyTaxRate,
      r.salesTaxRate,
      r.incomeTaxRate,
      r.defaultHousePrice,
      r.defaultApartmentPrice,
      r.defaultBusinessPrice,
      r.defaultFactoryPrice,
      now
    );
  }
}

export async function seedWorldMapAsync(db: DbClient): Promise<void> {
  const now = new Date().toISOString();
  for (const r of DEFAULT_WORLD_REGIONS) {
    await db.run(
      `INSERT INTO world_regions (
        id, name, description, color,
        min_x, max_x, min_y, max_y,
        property_tax_rate, sales_tax_rate, income_tax_rate,
        default_house_price, default_apartment_price, default_business_price, default_factory_price,
        treasury_delta, ordinances_json, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, '{}', ?)
      ON CONFLICT (id) DO NOTHING`,
      r.id,
      r.name,
      r.description,
      r.color,
      r.minX,
      r.maxX,
      r.minY,
      r.maxY,
      r.propertyTaxRate,
      r.salesTaxRate,
      r.incomeTaxRate,
      r.defaultHousePrice,
      r.defaultApartmentPrice,
      r.defaultBusinessPrice,
      r.defaultFactoryPrice,
      now
    );
  }
}
