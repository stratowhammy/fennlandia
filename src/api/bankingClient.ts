import { getAuthToken } from './client';

export type MetalCurrency = 'BRONZE' | 'SILVER' | 'GOLD';
export type TradeableSymbol = 'GOLD' | 'SILVER' | 'BRONZE' | 'ELM' | 'OHM' | 'PRV';

async function bankFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const token = getAuthToken();
  const headers: Record<string, string> = {
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string; message?: string }).error || (data as { message?: string }).message || `Request failed (${res.status})`);
  }
  return data as T;
}

export interface BankReserveStatus {
  metal: MetalCurrency;
  enabled: boolean;
  verifiedCoinCount: number;
  reserveMultiplier: number;
  maxIssuableValue: number;
  outstandingBillCount: number;
  outstandingValue: number;
  heldByBankCount: number;
  heldByBankValue: number;
  unissuedCount: number;
  inCirculationCount: number;
  pendingDepositCount: number;
  spentCount: number;
  remainingMintableValue: number;
  remainingMintableSheetsAt1: number;
  underReserved: boolean;
  deltaUnitPrice?: number;
  outstandingDeltaValue?: number;
}

export interface BankInfo {
  id: string;
  name: string;
  shortCode: string;
  appId: string | null;
  nativeCurrency: string | null;
  isNational: boolean;
  status: 'ACTIVE' | 'MERGED' | 'SUSPENDED';
  reserveMultiplier: number;
  allowCrossBankBillDeposits: boolean;
  mergedIntoBankId: string | null;
  currencies: Array<{ currencyCode: string; enabled: boolean }>;
  reserves: BankReserveStatus[];
  bankers: Array<{ accountNumber: string; role: string }>;
}

export interface BillVerifyResult {
  found: boolean;
  publicSerial?: string;
  legitimateInCirculation: boolean;
  status: string;
  metal?: MetalCurrency;
  denomination?: number;
  valueLabel?: string;
  deltaUnitPrice?: number;
  deltaValue?: number;
  currentBankName?: string;
  issuingBankName?: string;
  issuedAt?: string;
  lastStatusChangedAt?: string;
}

export const apiListBanks = () => bankFetch<{ banks: BankInfo[]; allCurrencies: string[] }>('/api/banking/banks');

export const apiSelectPrimaryBank = (bankId: string) =>
  bankFetch<{ ok: boolean; bankId: string; syncedCurrencies: Record<string, number> }>('/api/me/banking/select-bank', {
    method: 'POST',
    body: JSON.stringify({ bankId }),
  });

export const apiGetMyBanking = () =>
  bankFetch<{
    primaryBankId: string | null;
    accounts: Array<{
      id: string;
      bank_id: string;
      bank_name: string;
      short_code: string;
      currency_code: string;
      balance: number;
      pending_balance: number;
    }>;
    ledger: Array<{
      id: string;
      bank_name: string;
      currency_code: string;
      entry_type: string;
      amount_delta: number;
      balance_after: number | null;
      note: string;
      created_at: string;
    }>;
    loans: Array<{
      id: string;
      bank_name: string;
      currency_code: string;
      principal: number;
      apr_percent: number;
      accrued_interest: number;
      remaining_balance: number;
      status: string;
      due_at: string;
    }>;
  }>('/api/me/banking');

export const apiVerifyPublicSerial = async (serial: string): Promise<BillVerifyResult> => {
  const res = await fetch(`/api/currency/verify/${encodeURIComponent(serial.trim())}`);
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Could not verify serial.');
  return data as BillVerifyResult;
};

export const apiCreateCustomBank = (payload: {
  name: string;
  shortCode: string;
  reserveMultiplier: number;
  allowCrossBankBillDeposits?: boolean;
  enabledCurrencies?: string[];
}) => bankFetch<{ bank: unknown }>('/api/admin/banks', { method: 'POST', body: JSON.stringify(payload) });

export const apiUpdateBank = (
  bankId: string,
  payload: {
    name?: string;
    status?: 'ACTIVE' | 'SUSPENDED';
    reserveMultiplier?: number;
    allowCrossBankBillDeposits?: boolean;
    enabledCurrencies?: string[];
    currencyCode?: string;
    enabled?: boolean;
  }
) => bankFetch<{ ok: boolean }>(`/api/admin/banks/${encodeURIComponent(bankId)}`, { method: 'PATCH', body: JSON.stringify(payload) });

export const apiListBankerCandidates = () =>
  bankFetch<{
    users: Array<{ accountNumber: string; role: string; classId: string | null; bankerBankIds: string[] }>;
  }>('/api/admin/banks/candidates');

export const apiToggleBankerRole = (bankId: string, accountNumber: string, active: boolean) =>
  bankFetch<{ ok: boolean }>(`/api/admin/banks/${encodeURIComponent(bankId)}/staff`, {
    method: 'POST',
    body: JSON.stringify({ accountNumber, active }),
  });

export const apiMergeBanks = (payload: {
  sourceBankIds: string[];
  newName: string;
  newShortCode: string;
  newReserveMultiplier: number;
}) => bankFetch<{ ok: boolean; bank: unknown }>('/api/admin/banks/merge', { method: 'POST', body: JSON.stringify(payload) });

export const apiSeedBankReserves = (bankId: string, metal: MetalCurrency, coinCount: number) =>
  bankFetch<{ ok: boolean; reserve: BankReserveStatus }>(`/api/banks/${encodeURIComponent(bankId)}/reserves/seed`, {
    method: 'POST',
    body: JSON.stringify({ metal, coinCount }),
  });

export const apiGetBankOverview = (bankId: string) =>
  bankFetch<{
    bank: Record<string, unknown>;
    currencies: Array<{ currencyCode: string; enabled: boolean }>;
    reserves: BankReserveStatus[];
    cycles: Array<Record<string, unknown>>;
    batches: Array<{
      id: string;
      metal: MetalCurrency;
      denomination: number;
      sheet_count: number;
      bill_count: number;
      total_value: number;
      minted_by: string;
      created_at: string;
    }>;
    aprConfigs: Array<Record<string, unknown>>;
    loans: Array<Record<string, unknown>>;
    availableBills: Array<{ id: string; metal: MetalCurrency; denomination: number; public_serial: string; status: string }>;
    customerAccounts: Array<{ account_number: string; currency_code: string; balance: number; pending_balance: number }>;
  }>(`/api/banks/${encodeURIComponent(bankId)}/overview`);

export const apiMintBills = (
  bankId: string,
  payload: { metal: MetalCurrency; denomination: number; sheetCount: number; issueImmediately?: boolean }
) =>
  bankFetch<{
    batchId: string;
    billCount: number;
    totalValue: number;
    denomination: number;
    downloadUrl: string;
    bills: Array<{ id: string; publicSerial: string; metal: MetalCurrency; denomination: number; status: string; qrPayload: string }>;
  }>(`/api/banks/${encodeURIComponent(bankId)}/mint`, { method: 'POST', body: JSON.stringify(payload) });

export const apiDownloadMintPdf = async (bankId: string, batchId: string) => {
  const token = getAuthToken();
  const res = await fetch(`/api/banks/${encodeURIComponent(bankId)}/mint-batches/${encodeURIComponent(batchId)}/pdf`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) throw new Error('Could not download PDF sheet.');
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `fennlandia-bills-${batchId}.pdf`;
  a.click();
  URL.revokeObjectURL(url);
};

export const apiIssueMintBatch = (bankId: string, batchId: string) =>
  bankFetch<{ ok: boolean; issuedCount: number }>(`/api/banks/${encodeURIComponent(bankId)}/mint-batches/${encodeURIComponent(batchId)}/issue`, {
    method: 'POST',
  });

export const apiOpenDepositCycle = (bankId: string) =>
  bankFetch<{ cycle: Record<string, unknown> }>(`/api/banks/${encodeURIComponent(bankId)}/cycles`, { method: 'POST' });

export const apiScanBillIntoCycle = (
  bankId: string,
  cycleId: string,
  qrPayload: string,
  depositorAccount: string
) =>
  bankFetch<{ ok: boolean; code: string; message: string; metal?: MetalCurrency; denomination?: number; publicSerial?: string }>(
    `/api/banks/${encodeURIComponent(bankId)}/cycles/${encodeURIComponent(cycleId)}/scan-bill`,
    { method: 'POST', body: JSON.stringify({ qrPayload, depositorAccount }) }
  );

export const apiRecordCoinDeposit = (
  bankId: string,
  cycleId: string,
  depositorAccount: string,
  metal: MetalCurrency,
  quantity: number
) =>
  bankFetch<{ ok: boolean; expectedCoins: Record<MetalCurrency, number> }>(
    `/api/banks/${encodeURIComponent(bankId)}/cycles/${encodeURIComponent(cycleId)}/record-coins`,
    { method: 'POST', body: JSON.stringify({ depositorAccount, metal, quantity }) }
  );

export const apiMarkBillSpent = (bankId: string, qrPayload: string, note: string) =>
  bankFetch<{ ok: boolean; code: string; message: string }>(
    `/api/banks/${encodeURIComponent(bankId)}/bills/mark-spent`,
    { method: 'POST', body: JSON.stringify({ qrPayload, note }) }
  );

export const apiSubmitCycle = (bankId: string, cycleId: string) =>
  bankFetch<{ cycle: Record<string, unknown> }>(
    `/api/banks/${encodeURIComponent(bankId)}/cycles/${encodeURIComponent(cycleId)}/submit`,
    { method: 'POST' }
  );

export const apiVerifyCycle = (
  bankId: string,
  cycleId: string,
  verifiedCoins: Record<MetalCurrency, number>,
  verifiedBills: Record<MetalCurrency, number>,
  adminOverride = false
) =>
  bankFetch<{ status: string; message: string }>(
    `/api/banks/${encodeURIComponent(bankId)}/cycles/${encodeURIComponent(cycleId)}/verify`,
    { method: 'POST', body: JSON.stringify({ verifiedCoins, verifiedBills, adminOverride }) }
  );

export const apiPaperWithdrawal = (
  bankId: string,
  customerAccount: string,
  metal: MetalCurrency,
  billIds: string[]
) =>
  bankFetch<{ ok: boolean; dispensedCount: number; totalValue: number; balanceAfter: number; publicSerials: string[] }>(
    `/api/banks/${encodeURIComponent(bankId)}/withdrawals`,
    { method: 'POST', body: JSON.stringify({ customerAccount, metal, withdrawalType: 'BILL', billIds }) }
  );

export const apiUpdateAprConfig = (
  bankId: string,
  payload: { currencyCode: string; aprPercent: number; compoundingFrequency: 'DAILY' | 'WEEKLY' | 'MANUAL'; enabled: boolean }
) => bankFetch<{ ok: boolean }>(`/api/banks/${encodeURIComponent(bankId)}/apr`, { method: 'PATCH', body: JSON.stringify(payload) });

export const apiRunApr = (bankId: string, currencyCode: string, periodKey: string) =>
  bankFetch<{ alreadyRan: boolean; totalInterestCredited: number; accountsCreditedCount: number }>(
    `/api/banks/${encodeURIComponent(bankId)}/apr/run`,
    { method: 'POST', body: JSON.stringify({ currencyCode, periodKey }) }
  );

export const apiOriginateLoan = (
  bankId: string,
  payload: { borrowerAccount: string; currencyCode: string; principal: number; aprPercent: number; termDays: number }
) => bankFetch<{ loan: unknown }>(`/api/banks/${encodeURIComponent(bankId)}/loans`, { method: 'POST', body: JSON.stringify(payload) });

export const apiRepayLoan = (bankId: string, loanId: string, amount: number) =>
  bankFetch<{ status: string; remainingBalance: number }>(
    `/api/banks/${encodeURIComponent(bankId)}/loans/${encodeURIComponent(loanId)}/repay`,
    { method: 'POST', body: JSON.stringify({ amount, method: 'ACCOUNT_DEBIT' }) }
  );

// =========================================================================
// MARKET SIMULATOR API CLIENT
// =========================================================================
export interface SimMarketOverview {
  dayNumber: number;
  tickIndex: number;
  paused: boolean;
  trafficCycleMinutes: number;
  elmMerchantBurnEnabled: boolean;
  prvQuote: { currentTransferFeePct: number; trend30m: 'increasing' | 'decreasing' };
  assets: Array<{
    symbol: string;
    asset_class: 'fiat' | 'metal' | 'digital';
    anchor_price: number;
    current_price: number;
    prev_price: number;
    circulating_supply: number;
    staked_supply: number;
    last_24h_volume: number;
  }>;
  candles: Array<{
    symbol: string;
    tick_index: number;
    day_number: number;
    open_price: number;
    high_price: number;
    low_price: number;
    close_price: number;
    sim_volume: number;
    student_volume: number;
    created_at?: string;
  }>;
  treasuries: Array<{ account_key: string; symbol: string; balance: number; cumulative_minted: number }>;
  balances: Record<string, { balance: number; stakedBalance: number; escrowedBalance: number }>;
  prvQueue: Array<{
    id: string;
    amount: number;
    mode: string;
    max_fee_pct: number;
    status: string;
    fee_paid: number;
    est_min_minutes: number;
    est_max_minutes: number;
    created_at: string;
  }>;
  ohmUnlocks: Array<{ id: string; amount: number; unlocks_at: string; status: string }>;
  openOrders?: Array<{
    id: string;
    numeric_order_id: number;
    symbol: string;
    side: 'BUY' | 'SELL';
    price: number;
    quantity: number;
    filled_quantity: number;
    remaining: number;
    leverage?: number;
    position_side?: 'LONG' | 'SHORT' | null;
    take_profit_price?: number | null;
    stop_loss_price?: number | null;
    status: string;
    created_at: string;
  }>;
  openPositions?: Array<{
    id: string;
    account_number: string;
    symbol: string;
    position_side: 'LONG' | 'SHORT';
    leverage: number;
    quantity: number;
    entry_price: number;
    initial_margin_delta: number;
    liquidation_price: number;
    take_profit_price: number | null;
    stop_loss_price: number | null;
    status: 'OPEN' | 'CLOSED' | 'LIQUIDATED';
    created_at: string;
  }>;
  marginEnabled?: boolean;
  myTrades?: Array<{
    id: string;
    symbol: string;
    side: string;
    quantity: number;
    unit_price_delta: number;
    gross_delta: number;
    entry_tax_delta: number;
    protocol_fee_amount: number;
    protocol_fee_symbol: string;
    event_type?: string;
    created_at: string;
  }>;
  avgEntryPrices?: Record<string, number>;
  recentTrades: Array<{
    id: string;
    symbol: string;
    side: string;
    quantity: number;
    unit_price_delta: number;
    gross_delta: number;
    traderLabel: string;
    created_at: string;
  }>;
}

export const apiGetSimMarket = () => bankFetch<SimMarketOverview>('/api/sim/market');
export interface TransparentOrderRow {
  orderId: number;
  clientOrderId: string;
  ownerId: string;
  side: 'BUY' | 'SELL';
  price: number;
  quantity: number;
  remaining: number;
  totalDelta: number;
  pctFromPrice: number;
  createdAt: number;
}

export interface TransparentOrderBook {
  symbol: string;
  pair: string;
  currentPrice: number;
  bestBid: number;
  bestAsk: number;
  bids: TransparentOrderRow[];
  asks: TransparentOrderRow[];
}

export const apiGetOrderBook = (symbol: string) =>
  bankFetch<TransparentOrderBook>(
    `/api/sim/book/${encodeURIComponent(symbol)}`
  );

export const apiPlaceExchangeOrder = (payload: {
  symbol: TradeableSymbol;
  side: 'BUY' | 'SELL';
  type: 'LIMIT' | 'MARKET';
  price?: number;
  quantity: number;
  enforceBand?: boolean;
  leverage?: number;
  positionSide?: 'LONG' | 'SHORT';
  takeProfitPrice?: number | null;
  stopLossPrice?: number | null;
}) =>
  bankFetch<{
    order: { orderId: number; status: string; remaining: number; filledQuantity: number; price: number };
    filledQuantity: number;
    grossDelta: number;
    entryTaxDelta: number;
    protocolFeeAmount: number;
    lastPrice: number;
    fills: number;
  }>('/api/sim/orders', { method: 'POST', body: JSON.stringify(payload) });

export const apiOptInMargin = () =>
  bankFetch<{ ok: boolean; marginEnabled: boolean }>('/api/sim/margin/opt-in', { method: 'POST', body: JSON.stringify({}) });

export const apiCloseMarginPosition = (positionId: string) =>
  bankFetch<{ positionId: string; reason: string; closePrice: number; realizedPnlDelta: number; residualEquityDelta: number }>(
    `/api/sim/positions/${encodeURIComponent(positionId)}/close`,
    { method: 'POST', body: JSON.stringify({}) }
  );

export const apiCancelExchangeOrder = (orderId: number) =>
  bankFetch<{ ok: boolean; cancelledOrderId: number }>(
    `/api/sim/orders/${encodeURIComponent(String(orderId))}`,
    { method: 'DELETE' }
  );

export const apiDownloadCandlesCsv = async (symbol: string) => {
  const token = getAuthToken();
  const res = await fetch(`/api/sim/candles/${encodeURIComponent(symbol)}/csv`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) throw new Error('Could not export CSV history.');
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `fennlandia-${symbol}-history.csv`;
  a.click();
  URL.revokeObjectURL(url);
};
export const apiExecuteSimTrade = (symbol: TradeableSymbol, side: 'buy' | 'sell', quantity: number) =>
  bankFetch<{
    tradeId: string;
    unitPriceDelta: number;
    grossDelta: number;
    entryTaxDelta: number;
    protocolFeeAmount: number;
  }>('/api/sim/trade', { method: 'POST', body: JSON.stringify({ symbol, side, quantity }) });

export const apiBridgeBankMetal = (
  bankId: string,
  currencyCode: string,
  amount: number,
  direction: 'TO_EXCHANGE' | 'TO_BANK'
) =>
  bankFetch<{ bankBalance: number; exchangeBalance: number }>('/api/sim/bridge', {
    method: 'POST',
    body: JSON.stringify({ bankId, currencyCode, amount, direction }),
  });

export const apiSubmitPrvTransfer = (payload: {
  recipientAccount: string;
  amount: number;
  mode: 'market' | 'custom';
  maxFeePct?: number;
  confirmQueue?: boolean;
}) =>
  bankFetch<{
    status: 'SETTLED' | 'NEEDS_CONFIRMATION' | 'QUEUED';
    minMinutes?: number;
    maxMinutes?: number;
    feePaid?: number;
    liveFeePct: number;
  }>('/api/sim/prv/transfer', { method: 'POST', body: JSON.stringify(payload) });

export const apiStakeOhm = (amount: number) =>
  bankFetch<{ stakedBalance: number }>('/api/sim/ohm/stake', { method: 'POST', body: JSON.stringify({ amount }) });

export const apiUnstakeOhm = (amount: number) =>
  bankFetch<{ id: string; amount: number; unlocksAt: string }>('/api/sim/ohm/unstake', {
    method: 'POST',
    body: JSON.stringify({ amount }),
  });

export const apiElmMerchantPay = (amount: number, itemLabel: string) =>
  bankFetch<{ ok: boolean; paid: number; burned: number; remaining: number }>('/api/sim/elm/merchant-pay', {
    method: 'POST',
    body: JSON.stringify({ amount, itemLabel }),
  });

export const apiGetAdminSimState = () =>
  bankFetch<{
    config: Record<string, unknown>;
    treasuries: Array<{ account_key: string; symbol: string; balance: number; cumulative_minted: number }>;
    settlements: Array<Record<string, unknown>>;
  }>('/api/admin/sim/state');

export const apiAdvanceSimTick = (sentimentShock = 0) =>
  bankFetch<Record<string, unknown>>('/api/admin/sim/tick', { method: 'POST', body: JSON.stringify({ sentimentShock }) });

export const apiRunSimSettlement = () =>
  bankFetch<Record<string, unknown>>('/api/admin/sim/settle', { method: 'POST' });

export const apiUpdateSimConfig = (payload: { paused?: boolean; trafficCycleMinutes?: number; elmMerchantBurnEnabled?: boolean }) =>
  bankFetch<Record<string, unknown>>('/api/admin/sim/config', { method: 'PATCH', body: JSON.stringify(payload) });

export const apiGrantSimBalance = (accountNumber: string, symbol: string, amount: number) =>
  bankFetch<{ ok: boolean }>('/api/admin/sim/grant', { method: 'POST', body: JSON.stringify({ accountNumber, symbol, amount }) });
