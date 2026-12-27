import { getAuthToken } from './client';
import type { WorldPropertyCategory, WorldTerrainType } from '../worldmap/opensc2kCatalog';

export interface WorldRegion {
  id: 'region-1' | 'region-2' | 'region-3' | 'region-4';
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
  updated_at: string;
}

export interface WorldTerrainTile {
  x: number;
  y: number;
  terrain_type: WorldTerrainType;
  opensc2k_tile_id: number;
  elevation: number;
}

export interface WorldProperty {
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
  custom_price_locked?: number;
  for_sale: number;
  owner_account: string | null;
  purchased_at: string | null;
  purchased_price_delta: number | null;
  created_at: string;
  updated_at: string;
}

export interface WorldPropertyTransaction {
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

export interface WorldMapState {
  mapSize: number;
  regions: WorldRegion[];
  terrainTiles: WorldTerrainTile[];
  properties: WorldProperty[];
  recentTransactions: WorldPropertyTransaction[];
  viewerDeltaBalance: number | null;
}

async function worldFetch<T>(url: string, init: RequestInit = {}): Promise<T> {
  const token = getAuthToken();
  const res = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init.headers ?? {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Request failed (${res.status})`);
  }
  return data as T;
}

export const apiGetWorldMap = () => worldFetch<WorldMapState>('/api/world');

export const apiBuyWorldProperty = (propertyId: string) =>
  worldFetch<{
    property: WorldProperty;
    priceDelta: number;
    salesTaxDelta: number;
    totalPaidDelta: number;
    buyerBalanceDelta: number;
  }>(`/api/world/properties/${encodeURIComponent(propertyId)}/buy`, {
    method: 'POST',
    body: JSON.stringify({}),
  });

export const apiSetWorldPropertyListing = (
  propertyId: string,
  forSale: boolean,
  askingPriceDelta?: number
) =>
  worldFetch<{ property: WorldProperty }>(`/api/world/properties/${encodeURIComponent(propertyId)}/listing`, {
    method: 'PATCH',
    body: JSON.stringify({ forSale, askingPriceDelta }),
  });

export const apiUpdateWorldRegion = (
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
) =>
  worldFetch<{ region: WorldRegion }>(`/api/world/admin/regions/${encodeURIComponent(regionId)}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  });

export const apiSeedStarterCity = (regionId: string) =>
  worldFetch<{ ok: boolean; regionId: string; placedCount: number }>(
    `/api/world/admin/regions/${encodeURIComponent(regionId)}/starter`,
    { method: 'POST', body: JSON.stringify({}) }
  );

export const apiCollectRegionCycle = (regionId: string) =>
  worldFetch<{
    ok: boolean;
    regionId: string;
    propertiesProcessed: number;
    totalGrossIncomeDelta: number;
    totalTaxCollectedDelta: number;
    treasuryDelta: number;
  }>(`/api/world/admin/regions/${encodeURIComponent(regionId)}/collect-cycle`, {
    method: 'POST',
    body: JSON.stringify({}),
  });

export const apiPaintWorldTerrain = (
  tiles: Array<{
    x: number;
    y: number;
    terrainType: WorldTerrainType;
    opensc2kTileId: number;
    bulldoze?: boolean;
    elevation?: number;
    elevationDelta?: number;
  }>
) =>
  worldFetch<{ ok: boolean; count: number }>('/api/world/admin/terrain', {
    method: 'POST',
    body: JSON.stringify({ tiles }),
  });

export const apiPlopWorldBuilding = (payload: {
  opensc2kTileId: number;
  x: number;
  y: number;
  customName?: string;
  purchasePriceDelta?: number;
  baseYieldDelta?: number;
  forSale?: boolean;
  forceReplace?: boolean;
}) =>
  worldFetch<{ property: WorldProperty }>('/api/world/admin/buildings', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

export const apiUpdateWorldProperty = (
  propertyId: string,
  updates: {
    customName?: string;
    purchasePriceDelta?: number;
    baseYieldDelta?: number;
    customPriceLocked?: boolean;
    forSale?: boolean;
    ownerAccount?: string | null;
  }
) =>
  worldFetch<{ property: WorldProperty }>(`/api/world/admin/properties/${encodeURIComponent(propertyId)}`, {
    method: 'PATCH',
    body: JSON.stringify(updates),
  });

export const apiDeleteWorldProperty = (propertyId: string) =>
  worldFetch<{ ok: boolean }>(`/api/world/admin/properties/${encodeURIComponent(propertyId)}`, {
    method: 'DELETE',
  });

export const apiFetchServerSc2kDat = async (): Promise<ArrayBuffer | null> => {
  const token = getAuthToken();
  const res = await fetch('/api/world/sc2k-assets', {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) return null;
  return res.arrayBuffer();
};

export const apiUploadServerSc2kDat = async (file: File): Promise<{ ok: boolean; bytes: number }> => {
  const token = getAuthToken();
  const res = await fetch('/api/world/admin/sc2k-assets', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/octet-stream',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: await file.arrayBuffer(),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || `Upload failed (${res.status})`);
  }
  return data as { ok: boolean; bytes: number };
};

// ---- World Map Backups & Identical Restore ----
export interface WorldMapBackupMeta {
  id: string;
  label: string;
  created_by: string;
  sha256: string;
  property_count: number;
  terrain_count: number;
  created_at: string;
}

export const apiListWorldBackups = () =>
  worldFetch<{ backups: WorldMapBackupMeta[] }>('/api/world/admin/backups');

export const apiSaveWorldBackup = (label?: string) =>
  worldFetch<{ backup: WorldMapBackupMeta; backups: WorldMapBackupMeta[] }>('/api/world/admin/backups', {
    method: 'POST',
    body: JSON.stringify({ label }),
  });

export const apiRestoreServerWorldBackup = (backupId: string) =>
  worldFetch<{
    ok: boolean;
    regionsRestored: number;
    terrainRestored: number;
    propertiesRestored: number;
    transactionsRestored: number;
    missingOwners: string[];
  }>(`/api/world/admin/backups/${encodeURIComponent(backupId)}/restore`, {
    method: 'POST',
    body: JSON.stringify({}),
  });

export const apiUploadRestoreWorldBackup = (snapshot: unknown) =>
  worldFetch<{
    ok: boolean;
    regionsRestored: number;
    terrainRestored: number;
    propertiesRestored: number;
    transactionsRestored: number;
    missingOwners: string[];
  }>('/api/world/admin/backups/restore-upload', {
    method: 'POST',
    body: JSON.stringify({ snapshot }),
  });

async function downloadAuthedJson(url: string, filename: string): Promise<void> {
  const token = getAuthToken();
  const res = await fetch(url, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error((err as { error?: string }).error || `Download failed (${res.status})`);
  }
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(objectUrl);
}

export const apiDownloadCurrentWorldBackup = () =>
  downloadAuthedJson('/api/world/admin/backups/export', 'fennlandia-world-map-backup.json');

export const apiDownloadServerWorldBackup = (backupId: string) =>
  downloadAuthedJson(
    `/api/world/admin/backups/${encodeURIComponent(backupId)}/download`,
    `fennlandia-world-map-${backupId.slice(0, 12)}.json`
  );

// ---- Regional Mayors & DeepSeek AI ----
export interface MayorPresetPrompt {
  id: string;
  label: string;
  text: string;
  category: 'civic' | 'tax' | 'business' | 'payment' | 'bribe_probe' | 'bribe_offer';
}

export interface MayorConversationMessage {
  id: string;
  region_id: string;
  mayor_account: string;
  user_account: string;
  sender: 'user' | 'mayor' | 'system';
  message: string;
  prompt_type: 'preset' | 'custom' | 'payment';
  flagged_illegal: number;
  created_at: string;
}

export interface RegionMayorState {
  regionId: string;
  regionName: string;
  mayorAccount: string;
  displayName: string;
  title: string;
  bio: string;
  ownsHouse: boolean;
  canTalk: boolean;
  presets: MayorPresetPrompt[];
  messages: MayorConversationMessage[];
  availableCurrencies: Array<{ symbol: string; balance: number; isPrivate: boolean }>;
}

export interface AdminMayorRow {
  region_id: string;
  region_name: string;
  mayor_account: string;
  display_name: string;
  title: string;
  bio: string;
  ai_enabled: number;
  corruptibility: number;
  trust: number;
  civic_integrity: number;
  pro_business: number;
  strictness: number;
  greed: number;
  mood: number;
  total_payments: number;
  flagged_payments: number;
}

export interface DeepSeekConfigState {
  configured: boolean;
  model: string;
  maskedKey: string | null;
}

export const apiGetRegionMayor = (regionId: string) =>
  worldFetch<RegionMayorState>(`/api/world/regions/${encodeURIComponent(regionId)}/mayor`);

export const apiChatWithMayor = (regionId: string, payload: { presetId?: string; message?: string }) =>
  worldFetch<{
    ok: boolean;
    reply: string;
    sanitizedMessage: string;
    hadOffensiveLanguage: boolean;
    meetingEnded: boolean;
    showPaymentPanel: boolean;
    conversationId: string;
    messages: MayorConversationMessage[];
  }>(
    `/api/world/regions/${encodeURIComponent(regionId)}/mayor/chat`,
    { method: 'POST', body: JSON.stringify(payload) }
  );

export const apiPayMayor = (
  regionId: string,
  payload: { currency: string; amount: number; purpose: 'donation' | 'bribe' | 'fee'; note?: string }
) =>
  worldFetch<{ ok: boolean; paymentId: string; currency: string; amount: number; purpose: string; mayorReply: string }>(
    `/api/world/regions/${encodeURIComponent(regionId)}/mayor/pay`,
    { method: 'POST', body: JSON.stringify(payload) }
  );

export const apiGetAdminMayors = () =>
  worldFetch<{ aiConfig: DeepSeekConfigState; mayors: AdminMayorRow[] }>('/api/world/admin/mayors');

export const apiUpdateDeepSeekConfig = (payload: { apiKey?: string; model?: string; clearKey?: boolean }) =>
  worldFetch<{ aiConfig: DeepSeekConfigState }>('/api/world/admin/ai-config', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });

export const apiUpdateAdminMayor = (regionId: string, updates: { aiEnabled?: boolean; corruptibility?: number }) =>
  worldFetch<{ mayor: AdminMayorRow }>(`/api/world/admin/mayors/${encodeURIComponent(regionId)}`, {
    method: 'PATCH',
    body: JSON.stringify(updates),
  });

// ---- Police & Enforcement ----
export interface PoliceIncidentItem {
  id: string;
  class_id: string | null;
  suspect_account: string;
  region_id: string | null;
  mayor_account: string | null;
  incident_type: 'BRIBE_PAYMENT' | 'BRIBE_OFFER' | 'DISCRETIONARY_FREEZE' | 'OTHER_ILLEGAL';
  currency: string | null;
  amount: number | null;
  summary: string;
  status: 'OPEN' | 'FROZEN' | 'REVIEWED' | 'DISMISSED';
  created_at: string;
  resolved_at: string | null;
  hasFreeze: boolean;
  freezeId: string | null;
}

export interface PoliceFreezeItem {
  id: string;
  incident_id: string;
  target_account: string;
  region_id: string | null;
  frozen_by: string;
  reason: string;
  initial_days: number;
  extension_days: number;
  total_days: number;
  started_at: string;
  expires_at: string;
  extended_by: string | null;
  extended_at: string | null;
  penalty_delta: number;
  penalty_currency: string;
  penalty_assessed_by: string | null;
  penalty_collected: number;
  status: 'ACTIVE' | 'UNFROZEN' | 'EXPIRED';
  unfrozen_by: string | null;
  unfrozen_at: string | null;
  created_at: string;
}

export interface PoliceDashboardData {
  canActAsPolice: boolean;
  canExtendAndPenalize: boolean;
  mayorRegionId: string | null;
  incidents: PoliceIncidentItem[];
  freezes: PoliceFreezeItem[];
  classes: Array<{ id: string; name: string; teacher_account_number: string; police_account_number: string | null }>;
}

export const apiGetPoliceDashboard = () => worldFetch<PoliceDashboardData>('/api/police/dashboard');

export const apiCreatePoliceFreeze = (payload: {
  targetAccount: string;
  incidentId?: string | null;
  days: number;
  reason?: string;
}) =>
  worldFetch<{ freeze: PoliceFreezeItem; incident: PoliceIncidentItem }>('/api/police/freezes', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

export const apiExtendPoliceFreeze = (
  freezeId: string,
  payload: { extensionDays?: number; penaltyDelta?: number; unfreezeNow?: boolean }
) =>
  worldFetch<{ freeze: PoliceFreezeItem; penaltyCollectedDelta: number }>(
    `/api/police/freezes/${encodeURIComponent(freezeId)}/extend`,
    { method: 'POST', body: JSON.stringify(payload) }
  );

export const apiUnfreezePoliceFreeze = (freezeId: string, penaltyDelta?: number) =>
  worldFetch<{ freeze: PoliceFreezeItem; penaltyCollectedDelta: number }>(
    `/api/police/freezes/${encodeURIComponent(freezeId)}/unfreeze`,
    { method: 'POST', body: JSON.stringify({ penaltyDelta }) }
  );

export const apiDismissPoliceIncident = (incidentId: string) =>
  worldFetch<{ incident: PoliceIncidentItem }>(`/api/police/incidents/${encodeURIComponent(incidentId)}/dismiss`, {
    method: 'POST',
    body: JSON.stringify({}),
  });
