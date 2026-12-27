import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { WorldMapApp } from '../../src/components/WorldMapApp';
import * as worldClient from '../../src/api/worldMapClient';
import type { PlatformUser } from '../../src/api/client';

const baseUser: PlatformUser = {
  accountNumber: '100002',
  role: 'student',
  classId: null,
  className: null,
  teacherAccountNumber: null,
  platformPoints: 1000,
  wallets: { phi: 0, alpha: 0, delta: 1000, zeta: 0, omega: 0, sigma: 0 },
  ecHoldings: {
    formativeHeld: 0,
    summativeHeld: 0,
    formativePurchased: 0,
    summativePurchased: 0,
    formativeCap: 100,
    summativeCap: 20,
    trophies: 0,
  },
  enabledApps: [],
  classApps: [],
  appOverrides: {},
  passwordChanged: false,
  createdAt: new Date().toISOString(),
  lastLoginAt: null,
  loginCount: 1,
};

const mockWorldState: worldClient.WorldMapState = {
  mapSize: 48,
  viewerDeltaBalance: 1000,
  regions: [
    {
      id: 'region-1',
      name: 'Northhaven',
      description: 'Low-tax valley',
      color: '#10b981',
      min_x: 0,
      max_x: 23,
      min_y: 0,
      max_y: 23,
      property_tax_rate: 2.0,
      sales_tax_rate: 5.0,
      income_tax_rate: 4.0,
      default_house_price: 150,
      default_apartment_price: 420,
      default_business_price: 600,
      default_factory_price: 850,
      treasury_delta: 0,
      ordinances_json: '{}',
      updated_at: '2026-12-26T00:00:00.000Z',
    },
    {
      id: 'region-2',
      name: 'Eastport',
      description: 'Coastal hub',
      color: '#3b82f6',
      min_x: 24,
      max_x: 47,
      min_y: 0,
      max_y: 23,
      property_tax_rate: 3.5,
      sales_tax_rate: 6.0,
      income_tax_rate: 5.5,
      default_house_price: 220,
      default_apartment_price: 550,
      default_business_price: 750,
      default_factory_price: 950,
      treasury_delta: 0,
      ordinances_json: '{}',
      updated_at: '2026-12-26T00:00:00.000Z',
    },
    {
      id: 'region-3',
      name: 'Westfield',
      description: 'Industrial plains',
      color: '#f59e0b',
      min_x: 0,
      max_x: 23,
      min_y: 24,
      max_y: 47,
      property_tax_rate: 2.5,
      sales_tax_rate: 4.0,
      income_tax_rate: 3.5,
      default_house_price: 120,
      default_apartment_price: 360,
      default_business_price: 500,
      default_factory_price: 700,
      treasury_delta: 0,
      ordinances_json: '{}',
      updated_at: '2026-12-26T00:00:00.000Z',
    },
    {
      id: 'region-4',
      name: 'Southgate',
      description: 'Metro district',
      color: '#8b5cf6',
      min_x: 24,
      max_x: 47,
      min_y: 24,
      max_y: 47,
      property_tax_rate: 5.0,
      sales_tax_rate: 7.5,
      income_tax_rate: 7.0,
      default_house_price: 280,
      default_apartment_price: 680,
      default_business_price: 900,
      default_factory_price: 1100,
      treasury_delta: 0,
      ordinances_json: '{}',
      updated_at: '2026-12-26T00:00:00.000Z',
    },
  ],
  terrainTiles: [],
  properties: [
    {
      id: 'prop-1',
      region_id: 'region-1',
      opensc2k_tile_id: 112,
      category: 'house',
      custom_name: 'Maple Starter Home',
      x: 3,
      y: 3,
      footprint_size: 1,
      purchase_price_delta: 200,
      base_yield_delta: 10,
      custom_price_locked: 0,
      for_sale: 1,
      owner_account: null,
      purchased_at: null,
      purchased_price_delta: null,
      created_at: '2026-12-26T00:00:00.000Z',
      updated_at: '2026-12-26T00:00:00.000Z',
    },
  ],
  recentTransactions: [],
};

describe('WorldMapApp (SC2K Desktop UI)', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(worldClient, 'apiGetWorldMap').mockResolvedValue(mockWorldState);
    vi.spyOn(worldClient, 'apiFetchServerSc2kDat').mockResolvedValue(null);
  });

  it('renders SC2K toolbar, sprite sub-palettes, rotation, Import modal, and 4 Regions & Taxes window', async () => {
    const updateSpy = vi.spyOn(worldClient, 'apiUpdateWorldRegion').mockResolvedValue({
      region: mockWorldState.regions[0],
    });

    render(<WorldMapApp user={{ ...baseUser, role: 'admin', accountNumber: '900001' }} mode="admin" />);

    await waitFor(() => expect(screen.getByText('Fennlandia 2000 — World Editor')).toBeTruthy());

    // Open Houses & Factories pop-out sub-palettes
    fireEvent.click(screen.getByRole('button', { name: 'Houses' }));
    expect(screen.getByText('Starter Home')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Factories' }));
    expect(screen.getByText('Large Factory')).toBeTruthy();

    // Rotate view CW
    expect(screen.getByText(/Rotation 0°/)).toBeTruthy();
    fireEvent.click(screen.getByTitle('Rotate CW (E)'));
    expect(screen.getByText(/Rotation 90°/)).toBeTruthy();

    // Open 4 Regions & Taxes governance window and save
    fireEvent.click(screen.getByRole('button', { name: '4 Regions & Taxes' }));
    expect(screen.getByText('Default Property Prices (Δ)')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Save Region Settings' }));
    await waitFor(() => expect(updateSpy).toHaveBeenCalledTimes(1));

    // Open Import SC2K Assets modal
    fireEvent.click(screen.getByRole('button', { name: 'Import SC2K Assets' }));
    expect(screen.getByText('Import OpenSC2K / SimCity 2000 Assets')).toBeTruthy();
  });

  it('renders Student For Sale window, opens Query popup with tax breakdown, and calls buy API', async () => {
    const buySpy = vi.spyOn(worldClient, 'apiBuyWorldProperty').mockResolvedValue({
      property: { ...mockWorldState.properties[0], owner_account: '100002', for_sale: 0 },
      priceDelta: 200,
      salesTaxDelta: 10,
      totalPaidDelta: 210,
      buyerBalanceDelta: 790,
    });

    render(<WorldMapApp user={baseUser} mode="student" onBack={vi.fn()} />);

    await waitFor(() => expect(screen.getByText('Fennlandia 2000 — Regional Map')).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: /For Sale \(1\)/ }));
    fireEvent.click(screen.getByText('Maple Starter Home'));

    await waitFor(() => expect(screen.getByText('City Sales Tax')).toBeTruthy());
    expect(screen.getAllByText('Δ10.00').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Δ210.00')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: /Buy Property \(Δ210\.00\)/ }));
    await waitFor(() => expect(buySpy).toHaveBeenCalledWith('prop-1'));
  });
});
