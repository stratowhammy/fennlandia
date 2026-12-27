export const TILE_WIDTH = 64;
export const TILE_HEIGHT = 32;
export const LAYER_OFFSET = 24;
export const WORLD_SIZE = 48;
export const REGION_SPLIT = WORLD_SIZE / 2;

export type WorldPropertyCategory = 'house' | 'apartment' | 'business' | 'factory' | 'civic';
export type WorldTerrainType = 'grass' | 'water' | 'trees' | 'road' | 'rail' | 'power' | 'highway' | 'park';
export type WorldBuildingStyle = 'house' | 'apartment' | 'commercial' | 'factory' | 'civic' | 'power' | 'park';

export interface OpenSC2KBuildingDef {
  tileId: number;
  name: string;
  category: WorldPropertyCategory;
  size: 1 | 2 | 3 | 4;
  defaultYieldDelta: number;
  accentColor: string;
  roofColor: string;
  wallColor: string;
  stories: number;
  style: WorldBuildingStyle;
}

export interface OpenSC2KTerrainDef {
  tileId: number;
  terrainType: WorldTerrainType;
  name: string;
  color: string;
}

export interface DefaultWorldRegionDef {
  id: 'region-1' | 'region-2' | 'region-3' | 'region-4';
  name: string;
  description: string;
  color: string;
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  propertyTaxRate: number;
  salesTaxRate: number;
  incomeTaxRate: number;
  defaultHousePrice: number;
  defaultApartmentPrice: number;
  defaultBusinessPrice: number;
  defaultFactoryPrice: number;
}

export const OPENSC2K_TERRAIN_TILES: readonly OpenSC2KTerrainDef[] = [
  { tileId: 256, terrainType: 'grass', name: 'Grass / Land', color: '#5c8c46' },
  { tileId: 270, terrainType: 'water', name: 'Water', color: '#2b6cb0' },
  { tileId: 6, terrainType: 'trees', name: 'Trees', color: '#336b2c' },
  { tileId: 13, terrainType: 'park', name: 'Small Park', color: '#48a868' },
  { tileId: 29, terrainType: 'road', name: 'Road', color: '#475569' },
  { tileId: 44, terrainType: 'rail', name: 'Rail', color: '#7c6f64' },
  { tileId: 14, terrainType: 'power', name: 'Power Lines', color: '#94a3b8' },
  { tileId: 73, terrainType: 'highway', name: 'Highway', color: '#334155' },
];

export const OPENSC2K_BUILDINGS: readonly OpenSC2KBuildingDef[] = [
  // Houses (1x1)
  { tileId: 112, name: 'Starter Home', category: 'house', size: 1, defaultYieldDelta: 8, accentColor: '#10b981', roofColor: '#b45309', wallColor: '#fef3c7', stories: 1, style: 'house' },
  { tileId: 116, name: 'Family Home', category: 'house', size: 1, defaultYieldDelta: 12, accentColor: '#10b981', roofColor: '#991b1b', wallColor: '#e2e8f0', stories: 2, style: 'house' },
  { tileId: 120, name: 'Luxury Home', category: 'house', size: 1, defaultYieldDelta: 20, accentColor: '#10b981', roofColor: '#1e3a5f', wallColor: '#f8fafc', stories: 2, style: 'house' },

  // Apartments (2x2 & 3x3)
  { tileId: 140, name: 'Studio Apartments', category: 'apartment', size: 2, defaultYieldDelta: 28, accentColor: '#3b82f6', roofColor: '#64748b', wallColor: '#cbd5e1', stories: 3, style: 'apartment' },
  { tileId: 141, name: 'City Apartments', category: 'apartment', size: 2, defaultYieldDelta: 36, accentColor: '#3b82f6', roofColor: '#475569', wallColor: '#e2d9c8', stories: 4, style: 'apartment' },
  { tileId: 143, name: 'Modern Apartments', category: 'apartment', size: 2, defaultYieldDelta: 44, accentColor: '#3b82f6', roofColor: '#334155', wallColor: '#dbeafe', stories: 5, style: 'apartment' },
  { tileId: 145, name: 'Condominium', category: 'apartment', size: 2, defaultYieldDelta: 52, accentColor: '#3b82f6', roofColor: '#1e40af', wallColor: '#eff6ff', stories: 6, style: 'apartment' },
  { tileId: 174, name: 'Apartment Tower', category: 'apartment', size: 3, defaultYieldDelta: 85, accentColor: '#2563eb', roofColor: '#1e293b', wallColor: '#cbd5e1', stories: 9, style: 'apartment' },

  // Businesses (1x1, 2x2, 3x3)
  { tileId: 126, name: 'Convenience Store', category: 'business', size: 1, defaultYieldDelta: 24, accentColor: '#0ea5e9', roofColor: '#0284c7', wallColor: '#f1f5f9', stories: 1, style: 'commercial' },
  { tileId: 124, name: 'Gas Station', category: 'business', size: 1, defaultYieldDelta: 22, accentColor: '#0ea5e9', roofColor: '#dc2626', wallColor: '#e2e8f0', stories: 1, style: 'commercial' },
  { tileId: 128, name: 'Small Office', category: 'business', size: 1, defaultYieldDelta: 28, accentColor: '#0ea5e9', roofColor: '#334155', wallColor: '#bae6fd', stories: 3, style: 'commercial' },
  { tileId: 149, name: 'Grocery Store', category: 'business', size: 2, defaultYieldDelta: 55, accentColor: '#0ea5e9', roofColor: '#16a34a', wallColor: '#f8fafc', stories: 2, style: 'commercial' },
  { tileId: 148, name: 'Shopping Center', category: 'business', size: 2, defaultYieldDelta: 68, accentColor: '#0ea5e9', roofColor: '#2563eb', wallColor: '#e2e8f0', stories: 2, style: 'commercial' },
  { tileId: 151, name: 'Resort Hotel', category: 'business', size: 2, defaultYieldDelta: 80, accentColor: '#06b6d4', roofColor: '#0f766e', wallColor: '#fef9c3', stories: 6, style: 'commercial' },
  { tileId: 179, name: 'Office Tower', category: 'business', size: 3, defaultYieldDelta: 120, accentColor: '#0284c7', roofColor: '#0f172a', wallColor: '#7dd3fc', stories: 10, style: 'commercial' },
  { tileId: 187, name: 'Corporate HQ', category: 'business', size: 3, defaultYieldDelta: 145, accentColor: '#38bdf8', roofColor: '#1e3a8a', wallColor: '#bae6fd', stories: 12, style: 'commercial' },

  // Factories (1x1, 2x2, 3x3)
  { tileId: 130, name: 'Warehouse', category: 'factory', size: 1, defaultYieldDelta: 30, accentColor: '#f59e0b', roofColor: '#78716c', wallColor: '#d6d3d1', stories: 2, style: 'factory' },
  { tileId: 135, name: 'Industrial Substation', category: 'factory', size: 1, defaultYieldDelta: 32, accentColor: '#f59e0b', roofColor: '#b45309', wallColor: '#cbd5e1', stories: 2, style: 'factory' },
  { tileId: 160, name: 'Light Factory', category: 'factory', size: 2, defaultYieldDelta: 75, accentColor: '#f59e0b', roofColor: '#57534e', wallColor: '#e7e5e4', stories: 3, style: 'factory' },
  { tileId: 161, name: 'Manufacturing Plant', category: 'factory', size: 2, defaultYieldDelta: 90, accentColor: '#d97706', roofColor: '#44403c', wallColor: '#fed7aa', stories: 4, style: 'factory' },
  { tileId: 159, name: 'Chemical Processing', category: 'factory', size: 2, defaultYieldDelta: 95, accentColor: '#ea580c', roofColor: '#7c2d12', wallColor: '#e2e8f0', stories: 4, style: 'factory' },
  { tileId: 189, name: 'Large Factory', category: 'factory', size: 3, defaultYieldDelta: 150, accentColor: '#f59e0b', roofColor: '#292524', wallColor: '#d6d3d1', stories: 5, style: 'factory' },
  { tileId: 192, name: 'Distribution Center', category: 'factory', size: 3, defaultYieldDelta: 135, accentColor: '#eab308', roofColor: '#475569', wallColor: '#f1f5f9', stories: 3, style: 'factory' },

  // Civic & Utilities (1x1 - 4x4)
  { tileId: 208, name: 'Capitol / City Hall', category: 'civic', size: 3, defaultYieldDelta: 0, accentColor: '#8b5cf6', roofColor: '#6d28d9', wallColor: '#f8fafc', stories: 4, style: 'civic' },
  { tileId: 209, name: 'Hospital', category: 'civic', size: 3, defaultYieldDelta: 0, accentColor: '#ef4444', roofColor: '#dc2626', wallColor: '#ffffff', stories: 5, style: 'civic' },
  { tileId: 210, name: 'Police Station', category: 'civic', size: 3, defaultYieldDelta: 0, accentColor: '#3b82f6', roofColor: '#1d4ed8', wallColor: '#e2e8f0', stories: 3, style: 'civic' },
  { tileId: 211, name: 'Fire Station', category: 'civic', size: 3, defaultYieldDelta: 0, accentColor: '#ef4444', roofColor: '#b91c1c', wallColor: '#fee2e2', stories: 2, style: 'civic' },
  { tileId: 214, name: 'School', category: 'civic', size: 3, defaultYieldDelta: 0, accentColor: '#f59e0b', roofColor: '#92400e', wallColor: '#fef3c7', stories: 2, style: 'civic' },
  { tileId: 213, name: 'Central Park', category: 'civic', size: 3, defaultYieldDelta: 0, accentColor: '#22c55e', roofColor: '#16a34a', wallColor: '#86efac', stories: 1, style: 'park' },
  { tileId: 215, name: 'Stadium', category: 'civic', size: 4, defaultYieldDelta: 0, accentColor: '#8b5cf6', roofColor: '#334155', wallColor: '#e2e8f0', stories: 3, style: 'civic' },
  { tileId: 204, name: 'Solar Power Plant', category: 'civic', size: 4, defaultYieldDelta: 0, accentColor: '#0ea5e9', roofColor: '#0369a1', wallColor: '#cbd5e1', stories: 2, style: 'power' },
  { tileId: 207, name: 'Coal Power Plant', category: 'civic', size: 4, defaultYieldDelta: 0, accentColor: '#64748b', roofColor: '#334155', wallColor: '#94a3b8', stories: 4, style: 'power' },
  { tileId: 200, name: 'Wind Turbine', category: 'civic', size: 1, defaultYieldDelta: 0, accentColor: '#38bdf8', roofColor: '#f8fafc', wallColor: '#e2e8f0', stories: 5, style: 'power' },
  { tileId: 235, name: 'Water Tower', category: 'civic', size: 2, defaultYieldDelta: 0, accentColor: '#0284c7', roofColor: '#38bdf8', wallColor: '#cbd5e1', stories: 4, style: 'power' },
];

const BUILDING_BY_TILE_ID = new Map<number, OpenSC2KBuildingDef>(
  OPENSC2K_BUILDINGS.map((b) => [b.tileId, b])
);

const TERRAIN_BY_TILE_ID = new Map<number, OpenSC2KTerrainDef>(
  OPENSC2K_TERRAIN_TILES.map((t) => [t.tileId, t])
);

export function getBuildingByTileId(tileId: number): OpenSC2KBuildingDef | undefined {
  return BUILDING_BY_TILE_ID.get(tileId);
}

export function getTerrainByTileId(tileId: number): OpenSC2KTerrainDef | undefined {
  return TERRAIN_BY_TILE_ID.get(tileId);
}

export const DEFAULT_WORLD_REGIONS: readonly DefaultWorldRegionDef[] = [
  {
    id: 'region-1',
    name: 'Northhaven',
    description: 'Low-tax northern valley with affordable starter homes and steady growth.',
    color: '#10b981',
    minX: 0,
    maxX: 23,
    minY: 0,
    maxY: 23,
    propertyTaxRate: 2.0,
    salesTaxRate: 3.0,
    incomeTaxRate: 4.0,
    defaultHousePrice: 150,
    defaultApartmentPrice: 420,
    defaultBusinessPrice: 600,
    defaultFactoryPrice: 850,
  },
  {
    id: 'region-2',
    name: 'Eastport',
    description: 'Coastal trade hub with busy shops, offices, and higher sales tax.',
    color: '#3b82f6',
    minX: 24,
    maxX: 47,
    minY: 0,
    maxY: 23,
    propertyTaxRate: 3.5,
    salesTaxRate: 6.0,
    incomeTaxRate: 5.5,
    defaultHousePrice: 220,
    defaultApartmentPrice: 550,
    defaultBusinessPrice: 750,
    defaultFactoryPrice: 950,
  },
  {
    id: 'region-3',
    name: 'Westfield',
    description: 'Open industrial plains with budget real estate and low income tax.',
    color: '#f59e0b',
    minX: 0,
    maxX: 23,
    minY: 24,
    maxY: 47,
    propertyTaxRate: 2.5,
    salesTaxRate: 4.0,
    incomeTaxRate: 3.5,
    defaultHousePrice: 120,
    defaultApartmentPrice: 360,
    defaultBusinessPrice: 500,
    defaultFactoryPrice: 700,
  },
  {
    id: 'region-4',
    name: 'Southgate',
    description: 'High-value metro district with premium towers and full city services.',
    color: '#8b5cf6',
    minX: 24,
    maxX: 47,
    minY: 24,
    maxY: 47,
    propertyTaxRate: 5.0,
    salesTaxRate: 7.5,
    incomeTaxRate: 7.0,
    defaultHousePrice: 280,
    defaultApartmentPrice: 680,
    defaultBusinessPrice: 900,
    defaultFactoryPrice: 1100,
  },
];
