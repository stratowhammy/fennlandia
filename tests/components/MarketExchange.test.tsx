import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { MarketExchange } from '../../src/components/MarketExchange';
import * as bankingClient from '../../src/api/bankingClient';
import type { PlatformUser } from '../../src/api/client';

const subscribeCrosshairMoveMock = vi.fn();
const mockCandleSeries = { setData: vi.fn() };
const mockAreaSeries = { setData: vi.fn(), applyOptions: vi.fn() };

vi.mock('lightweight-charts', () => ({
  ColorType: { Solid: 'solid' },
  createChart: () => ({
    addCandlestickSeries: () => mockCandleSeries,
    addAreaSeries: () => mockAreaSeries,
    addLineSeries: () => ({ setData: vi.fn() }),
    removeSeries: vi.fn(),
    subscribeCrosshairMove: subscribeCrosshairMoveMock,
    timeScale: () => ({ fitContent: vi.fn() }),
    applyOptions: vi.fn(),
    remove: vi.fn(),
  }),
}));

const mockUser: PlatformUser = {
  accountNumber: '100002',
  role: 'student',
  classId: null,
  className: null,
  teacherAccountNumber: null,
  platformPoints: 0,
  wallets: { phi: 0, alpha: 0, delta: 500, zeta: 0, omega: 0, sigma: 0 },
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

const mockMarket: bankingClient.SimMarketOverview = {
  dayNumber: 3,
  tickIndex: 12,
  paused: false,
  trafficCycleMinutes: 360,
  elmMerchantBurnEnabled: false,
  prvQuote: { currentTransferFeePct: 2.1, trend30m: 'decreasing' },
  assets: [
    {
      symbol: 'GOLD',
      asset_class: 'metal',
      anchor_price: 100,
      current_price: 110,
      prev_price: 100,
      circulating_supply: 1000,
      staked_supply: 0,
      last_24h_volume: 50,
    },
  ],
  candles: [
    {
      symbol: 'GOLD',
      tick_index: 1,
      day_number: 3,
      open_price: 100,
      high_price: 112,
      low_price: 99,
      close_price: 110,
      sim_volume: 10,
      student_volume: 2,
      created_at: new Date().toISOString(),
    },
  ],
  treasuries: [],
  balances: {
    DELTA: { balance: 500, stakedBalance: 0, escrowedBalance: 100 },
    GOLD: { balance: 5, stakedBalance: 0, escrowedBalance: 0 },
  },
  avgEntryPrices: {
    GOLD: 100,
  },
  prvQueue: [],
  ohmUnlocks: [],
  openOrders: [
    {
      id: 'ord-1',
      numeric_order_id: 42,
      symbol: 'GOLD',
      side: 'BUY',
      price: 105,
      quantity: 2,
      filled_quantity: 0,
      remaining: 2,
      status: 'OPEN',
      created_at: new Date().toISOString(),
    },
  ],
  myTrades: [],
  recentTrades: [],
};

describe('MarketExchange portfolio & TradingView chart header', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    if (typeof localStorage?.clear === 'function') localStorage.clear();
    subscribeCrosshairMoveMock.mockReset();
    vi.spyOn(bankingClient, 'apiGetSimMarket').mockResolvedValue(mockMarket);
    vi.spyOn(bankingClient, 'apiGetOrderBook').mockResolvedValue({
      symbol: 'GOLD',
      pair: 'GOLD/DELTA',
      currentPrice: 110,
      bestBid: 109,
      bestAsk: 111,
      bids: [],
      asks: [],
    });
  });

  it('renders current price, most current % change, and selected bar % change in chart header', async () => {
    render(<MarketExchange user={mockUser} onBack={vi.fn()} activeTab="markets" />);

    await waitFor(() => expect(screen.getByText('Latest Bar:')).toBeTruthy());
    expect(screen.getAllByText(/\+Δ10\.00 \(\+10\.00%\)/).length).toBeGreaterThanOrEqual(2);

    // Simulate hovering an earlier bar via crosshair callback
    const cb = subscribeCrosshairMoveMock.mock.calls[0]?.[0];
    expect(typeof cb).toBe('function');
    act(() => {
      cb({
        time: 1700000000,
        seriesData: new Map([
          [mockCandleSeries, { time: 1700000000, open: 100, high: 102, low: 95, close: 95 }],
        ]),
      });
    });

    await waitFor(() => expect(screen.getByText('Selected Bar:')).toBeTruthy());
    expect(screen.getByText(/-Δ5\.00 \(-5\.00%\)/)).toBeTruthy();
  });

  it('shows avg entry price vs current price and allows cancelling pending limit orders in Portfolio', async () => {
    const cancelSpy = vi
      .spyOn(bankingClient, 'apiCancelExchangeOrder')
      .mockResolvedValue({ ok: true, cancelledOrderId: 42 });

    render(<MarketExchange user={mockUser} onBack={vi.fn()} activeTab="portfolio" />);

    await waitFor(() => expect(screen.getByText('Holdings Across All 6 Securities')).toBeTruthy());
    expect(screen.getByText('Δ100.00')).toBeTruthy();
    expect(screen.getByText(/\+Δ10\.00 \(\+10\.00%\)/)).toBeTruthy();

    expect(screen.getByText('Pending Limit Orders (1)')).toBeTruthy();
    expect(screen.getByText('#42')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(cancelSpy).toHaveBeenCalledWith(42));
  });

  it('toggles to Simple View with simplified price graph, portfolio, and market-rate buy/sell', async () => {
    const orderSpy = vi.spyOn(bankingClient, 'apiPlaceExchangeOrder').mockResolvedValue({
      order: {
        orderId: 99,
        status: 'FILLED',
        remaining: 0,
        filledQuantity: 1,
        price: 110,
      },
      filledQuantity: 1,
      grossDelta: 110,
      lastPrice: 110,
      entryTaxDelta: 0,
      protocolFeeAmount: 0,
      fills: 1,
    });

    render(<MarketExchange user={mockUser} onBack={vi.fn()} activeTab="markets" />);
    await waitFor(() => expect(screen.getByText('Latest Bar:')).toBeTruthy());

    // Switch to Simple View
    fireEvent.click(screen.getByRole('button', { name: 'Simple View' }));

    await waitFor(() => expect(screen.getByText('My Portfolio')).toBeTruthy());
    expect(screen.getByText('Trade GOLD at Market')).toBeTruthy();
    expect(screen.getByText('Market Rate')).toBeTruthy();
    expect(mockAreaSeries.setData).toHaveBeenCalled();

    // Place a market order
    fireEvent.click(screen.getByRole('button', { name: 'Buy GOLD at Market' }));
    await waitFor(() =>
      expect(orderSpy).toHaveBeenCalledWith({
        symbol: 'GOLD',
        side: 'BUY',
        type: 'MARKET',
        price: undefined,
        quantity: 1,
        enforceBand: true,
      })
    );

    // Switch back to Full Terminal
    fireEvent.click(screen.getByRole('button', { name: 'Full Terminal' }));
    await waitFor(() => expect(screen.getByText('Order Book (±5%)')).toBeTruthy());
  });

  it('supports Full Terminal Market default, TP/SL validation, Margin Opt-In modal, and Open Positions', async () => {
    const optInSpy = vi.spyOn(bankingClient, 'apiOptInMargin').mockResolvedValue({ ok: true, marginEnabled: true });
    vi.spyOn(bankingClient, 'apiGetSimMarket').mockResolvedValue({
      ...mockMarket,
      marginEnabled: false,
      openPositions: [
        {
          id: 'pos-1',
          account_number: '100002',
          symbol: 'GOLD',
          position_side: 'LONG',
          leverage: 5,
          quantity: 2,
          entry_price: 100,
          initial_margin_delta: 40,
          liquidation_price: 81,
          take_profit_price: 120,
          stop_loss_price: 90,
          status: 'OPEN',
          created_at: new Date().toISOString(),
        },
      ],
    });

    render(<MarketExchange user={mockUser} onBack={vi.fn()} activeTab="markets" />);
    await waitFor(() => expect(screen.getByText('Order Book (±5%)')).toBeTruthy());

    // Default order type on Full Terminal is MARKET
    expect(screen.getByRole('button', { name: /Place MARKET BUY GOLD/i })).toBeTruthy();

    // TP/SL validation: Long TP <= Entry shows error; valid TP/SL shows Est. Profit & Est. Loss
    fireEvent.change(screen.getByPlaceholderText('> 110.00'), { target: { value: '100' } });
    expect(screen.getByText('Long TP must be greater than entry price.')).toBeTruthy();
    fireEvent.change(screen.getByPlaceholderText('> 110.00'), { target: { value: '121' } });
    fireEvent.change(screen.getByPlaceholderText('< 110.00'), { target: { value: '99' } });
    expect(screen.getByText('Est. Profit (TP)')).toBeTruthy();
    expect(screen.getByText('+Δ11.00 (+10.0%)')).toBeTruthy();
    expect(screen.getByText('Est. Loss (SL)')).toBeTruthy();
    expect(screen.getByText('-Δ11.00 (-10.0%)')).toBeTruthy();
    fireEvent.change(screen.getByPlaceholderText('> 110.00'), { target: { value: '' } });
    fireEvent.change(screen.getByPlaceholderText('< 110.00'), { target: { value: '' } });

    // Open Positions tab shows Liquidation Price
    fireEvent.click(screen.getByRole('button', { name: /Open Positions \(1\)/ }));
    expect(screen.getByText('Δ81.00')).toBeTruthy();

    // Margin opt-in flow
    fireEvent.click(screen.getByRole('button', { name: 'Want to increase your returns?' }));
    expect(screen.getByText(/Long vs\. Short:/)).toBeTruthy();
    const acceptBtn = screen.getByRole('button', { name: 'Accept & Enable Margin' }) as HTMLButtonElement;
    expect(acceptBtn.disabled).toBe(true);

    fireEvent.click(screen.getByRole('checkbox'));
    expect(acceptBtn.disabled).toBe(false);
    fireEvent.click(acceptBtn);

    await waitFor(() => expect(optInSpy).toHaveBeenCalledTimes(1));
  });

  it('defaults to Spot Buy/Sell and toggles to separate Margin (Long/Short) UI when marginEnabled', async () => {
    vi.spyOn(bankingClient, 'apiGetSimMarket').mockResolvedValue({
      ...mockMarket,
      marginEnabled: true,
    });

    render(<MarketExchange user={{ ...mockUser, marginEnabled: true }} onBack={vi.fn()} activeTab="markets" />);
    await waitFor(() => expect(screen.getByText('Margin Enabled')).toBeTruthy());

    // Defaults to Spot (Buy / Sell)
    expect(screen.getByRole('button', { name: 'Buy GOLD' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Sell GOLD' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Place MARKET BUY GOLD' })).toBeTruthy();

    // Toggle to Margin (Long / Short)
    fireEvent.click(screen.getByRole('button', { name: 'Margin (Long / Short)' }));
    expect(screen.getByRole('button', { name: 'Long GOLD' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Short GOLD' })).toBeTruthy();
    expect(screen.getByRole('button', { name: '5x' })).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: '5x' }));
    fireEvent.click(screen.getByRole('button', { name: 'Short GOLD' }));
    expect(screen.getByText('Est. Liquidation Price')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Open MARKET 5x SHORT GOLD' })).toBeTruthy();

    // Toggle back to Spot
    fireEvent.click(screen.getByRole('button', { name: 'Spot (Buy / Sell)' }));
    expect(screen.getByRole('button', { name: 'Place MARKET BUY GOLD' })).toBeTruthy();
  });
});
