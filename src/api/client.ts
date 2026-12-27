export type UserRole = 'admin' | 'teacher' | 'student' | 'mayor';
export type AppId =
  | 'financial-algebra'
  | 'algebra2-practice'
  | 'game-24'
  | 'set-game'
  | 'crossroads-simulator'
  | 'calculus1-course';
export type CurrencyCode = 'phi' | 'alpha' | 'delta' | 'zeta' | 'omega' | 'sigma';
export type EcType = 'formative' | 'summative';
export type AuctionType = 'formative' | 'summative' | 'brown_pound';

export const CURRENCY_META: Record<CurrencyCode, { code: CurrencyCode; name: string; symbol: string; appId: AppId }> = {
  phi: { code: 'phi', name: 'Delta', symbol: 'Δ', appId: 'financial-algebra' },
  alpha: { code: 'alpha', name: 'Delta', symbol: 'Δ', appId: 'algebra2-practice' },
  delta: { code: 'delta', name: 'Delta', symbol: 'Δ', appId: 'game-24' },
  zeta: { code: 'zeta', name: 'Delta', symbol: 'Δ', appId: 'set-game' },
  omega: { code: 'omega', name: 'Delta', symbol: 'Δ', appId: 'crossroads-simulator' },
  sigma: { code: 'sigma', name: 'Delta', symbol: 'Δ', appId: 'calculus1-course' },
};

export const ALL_CURRENCY_CODES: readonly CurrencyCode[] = ['phi', 'alpha', 'delta', 'zeta', 'omega', 'sigma'];

export function formatMoney(code: CurrencyCode, amount: number): string {
  const sym = CURRENCY_META[code].symbol;
  const rounded = Math.round(amount * 100) / 100;
  return `${sym}${Number.isInteger(rounded) ? rounded : rounded.toFixed(2)}`;
}

export interface UserEcHoldings {
  formativeHeld: number;
  summativeHeld: number;
  formativePurchased: number;
  summativePurchased: number;
  formativeCap: number;
  summativeCap: number;
  trophies: number;
}

export interface AppCatalogEntry {
  id: AppId;
  name: string;
  shortName: string;
  description: string;
  badge: string;
  currencyCode: CurrencyCode;
  currencyName: string;
  currencySymbol: string;
}

export interface PlatformUser {
  accountNumber: string;
  role: UserRole;
  classId: string | null;
  className: string | null;
  teacherAccountNumber: string | null;
  primaryBankId?: string | null;
  marginEnabled?: boolean;
  isBanker?: boolean;
  bankerBanks?: Array<{ bankId: string; bankName: string; shortCode: string }>;
  isPolice?: boolean;
  policeClassIds?: string[];
  mayorRegionId?: string | null;
  activeFreeze?: {
    id: string;
    incidentId: string;
    targetAccount: string;
    regionId: string | null;
    frozenBy: string;
    reason: string;
    initialDays: number;
    extensionDays: number;
    totalDays: number;
    startedAt: string;
    expiresAt: string;
    penaltyDelta: number;
    status: 'ACTIVE' | 'UNFROZEN' | 'EXPIRED';
  } | null;
  platformPoints: number;
  wallets: Record<CurrencyCode, number>;
  ecHoldings: UserEcHoldings;
  enabledApps: AppId[];
  classApps: AppId[];
  appOverrides: Record<string, boolean>;
  passwordChanged: boolean;
  createdAt: string;
  lastLoginAt: string | null;
  loginCount: number;
}

export interface ClassroomSummary {
  id: string;
  name: string;
  teacherAccountNumber: string;
  policeAccountNumber?: string | null;
  enabledApps: AppId[];
  studentCount: number;
  createdAt: string;
  notesExpiresAt?: string | null;
  notesExpirationEnabled?: boolean;
  archived?: boolean;
  archivedAt?: string | null;
}

export interface ManagedStudentRow extends PlatformUser {
  initialPassword: string | null;
  progressSummary: Record<string, Record<string, unknown>>;
}

export interface PointRule {
  rule_key: string;
  app_id: AppId;
  label: string;
  description: string;
  points: number;
}

export interface PointTransaction {
  id: string;
  account_number: string;
  app_id: string;
  rule_key: string | null;
  currency_code: CurrencyCode;
  delta_points: number;
  reason: string;
  created_at: string;
}

export interface CurrencyRate {
  currency_code: CurrencyCode;
  app_id: AppId;
  name: string;
  symbol: string;
  rate_per_formative: number;
  updated_at: string;
}

export interface EcMarketEntry {
  ecType: EcType;
  baseFormativeUnits: number;
  marketMultiplier: number;
  formativeValue: number;
  totalSold: number;
  prices: Record<CurrencyCode, number>;
  updatedAt: string;
}

export interface EcAuction {
  id: string;
  teacher_account_number: string;
  ec_type: AuctionType;
  quantity: number;
  auction_currency?: CurrencyCode | null;
  starting_price?: number | null;
  status: 'open' | 'settled' | 'cancelled';
  highest_bid_currency: CurrencyCode | null;
  highest_bid_amount: number | null;
  highest_bid_formative_eq: number | null;
  highest_bidder: string | null;
  next_auto_bid_at: string | null;
  closing_price_formative: number | null;
  retail_price_formative: number | null;
  store_item_id: string | null;
  created_at: string;
  ends_at: string | null;
  settled_at: string | null;
}

export interface EcAuctionAllotment {
  id: string;
  auction_id: string;
  account_number: string;
  ec_type: EcType;
  rank: number;
  max_allotment: number;
  purchased_count: number;
  unit_price_formative: number;
  default_currency: CurrencyCode;
  status: 'open' | 'completed';
  created_at: string;
}

export interface EcPriceHistoryRow {
  id: string;
  ec_type: AuctionType;
  formative_value: number;
  event_label: string;
  created_at: string;
}

export interface SetRoomSummary {
  id: string;
  name: string;
  hostAccountNumber: string;
  mode: 'timed_infinite' | 'single_deck';
  durationSeconds: number;
  minTableSize: number;
  status: 'lobby' | 'playing' | 'finished';
  tableCards: number[];
  deckRemaining: number | null;
  validSetsOnTable: number;
  players: Array<{
    accountNumber: string;
    setsFound: number;
    wrongClaims: number;
    zetaEarned: number;
    joinedAt: string;
  }>;
  startedAt: string | null;
  endsAt: string | null;
  remainingSeconds: number | null;
  winnerAccountNumbers: string[];
  lastEvent: string;
  createdAt: string;
}

export interface StoreItem {
  id: string;
  teacher_account_number: string;
  title: string;
  description: string;
  cost_points: number;
  stock: number | null;
  active: number;
  ec_type?: EcType | null;
  auction_cycle_id?: string | null;
  created_at: string;
}

export interface StoreRedemption {
  id: string;
  item_id: string;
  item_title: string;
  cost_points: number;
  student_account_number: string;
  teacher_account_number: string;
  status: 'pending' | 'fulfilled' | 'cancelled';
  created_at: string;
  resolved_at: string | null;
}

export interface TeacherSummaryRow {
  accountNumber: string;
  initialPassword: string | null;
  passwordChanged: boolean;
  classCount: number;
  studentCount: number;
  createdAt: string;
  lastLoginAt: string | null;
  loginCount: number;
}

const TOKEN_KEY = 'l2l_platform_token_v1';

export function getAuthToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setAuthToken(token: string | null): void {
  try {
    if (token) {
      localStorage.setItem(TOKEN_KEY, token);
    } else {
      localStorage.removeItem(TOKEN_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const token = getAuthToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) ?? {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error ?? `Request failed (${res.status})`);
  }
  return data as T;
}

export async function downloadAuthenticatedCsv(url: string, filename: string): Promise<void> {
  const token = getAuthToken();
  const res = await fetch(url, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    throw new Error(`Failed to export CSV (${res.status})`);
  }
  const text = await res.text();
  const blob = new Blob([text], { type: 'text/csv;charset=utf-8;' });
  const objUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objUrl;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(objUrl);
}

export async function downloadAuthenticatedJson(url: string, fallbackFilename: string): Promise<void> {
  const token = getAuthToken();
  const res = await fetch(url, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error((errBody as { error?: string }).error ?? `Failed to export backup (${res.status})`);
  }
  const disposition = res.headers.get('Content-Disposition') ?? '';
  const match = disposition.match(/filename="?([^";]+)"?/i);
  const filename = match?.[1] ?? fallbackFilename;
  const text = await res.text();
  const blob = new Blob([text], { type: 'application/json;charset=utf-8;' });
  const objUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objUrl;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(objUrl);
}

const pdfQuery = (includePdfs: boolean) => (includePdfs ? '' : '?includePdfs=0');

export const downloadMyBackupJson = (accountNumber: string, includePdfs = true) =>
  downloadAuthenticatedJson(
    `/api/exports/me.json${pdfQuery(includePdfs)}`,
    `fennlandia-backup-account-${accountNumber}.json`
  );

export const downloadClassBackupJson = (classId: string, includePdfs = true) =>
  downloadAuthenticatedJson(
    `/api/exports/class/${encodeURIComponent(classId)}.json${pdfQuery(includePdfs)}`,
    `fennlandia-backup-class-${classId}.json`
  );

export const downloadTeacherRosterBackupJson = (teacherAccountNumber?: string, includePdfs = true) => {
  const params = new URLSearchParams();
  if (teacherAccountNumber) params.set('teacher', teacherAccountNumber);
  if (!includePdfs) params.set('includePdfs', '0');
  const qs = params.toString();
  return downloadAuthenticatedJson(
    `/api/exports/teacher/roster.json${qs ? `?${qs}` : ''}`,
    `fennlandia-backup-roster-${teacherAccountNumber ?? 'mine'}.json`
  );
};

export const downloadAccountBackupJson = (accountNumber: string, includePdfs = true) =>
  downloadAuthenticatedJson(
    `/api/exports/account/${encodeURIComponent(accountNumber.trim())}.json${pdfQuery(includePdfs)}`,
    `fennlandia-backup-account-${accountNumber.trim()}.json`
  );

export const downloadAllSiteBackupJson = (includePdfs = true) =>
  downloadAuthenticatedJson(
    `/api/exports/admin/all.json${pdfQuery(includePdfs)}`,
    'fennlandia-backup-all-users.json'
  );

// ---- Auth ----
export const apiLogin = (accountNumber: string, password: string) =>
  apiFetch<{ token: string; user: PlatformUser; apps: AppCatalogEntry[] }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ accountNumber, password }),
  });

export const apiLogout = () =>
  apiFetch<{ ok: boolean }>('/api/auth/logout', { method: 'POST' });

export const apiMe = () =>
  apiFetch<{ user: PlatformUser; apps: AppCatalogEntry[] }>('/api/auth/me');

export const apiChangePassword = (currentPassword: string, newPassword: string) =>
  apiFetch<{ ok: boolean; passwordChangedAt: string }>('/api/auth/change-password', {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newPassword }),
  });

// ---- Admin ----
export const apiAdminOverview = () =>
  apiFetch<{ teachers: number; students: number; classes: number; totalPointsAwarded: number; totalRedemptions: number }>(
    '/api/admin/overview'
  );

export const apiListTeachers = () =>
  apiFetch<{ teachers: TeacherSummaryRow[] }>('/api/admin/teachers');

export const apiCreateTeachers = (count: number, prefix = '8') =>
  apiFetch<{ created: Array<{ accountNumber: string; password: string; createdAt: string }> }>('/api/admin/teachers', {
    method: 'POST',
    body: JSON.stringify({ count, prefix }),
  });

export const apiGetPointRules = () =>
  apiFetch<{ rules: PointRule[] }>('/api/admin/point-rules');

export const apiUpdatePointRules = (rules: Array<{ rule_key: string; points: number }>) =>
  apiFetch<{ rules: PointRule[] }>('/api/admin/point-rules', {
    method: 'PUT',
    body: JSON.stringify({ rules }),
  });

// ---- Classes & Accounts ----
export const apiListClasses = () =>
  apiFetch<{ classes: ClassroomSummary[] }>('/api/classes');

export const apiCreateClass = (payload: {
  name: string;
  classSize: number;
  prefix?: string;
  sequential?: boolean;
  enabledApps: AppId[];
}) =>
  apiFetch<{ class: ClassroomSummary; createdAccounts: Array<{ accountNumber: string; password: string }> }>(
    '/api/classes',
    { method: 'POST', body: JSON.stringify(payload) }
  );

export const apiUpdateClassApps = (classId: string, enabledApps: AppId[]) =>
  apiFetch<{ ok: boolean; enabledApps: AppId[] }>(`/api/classes/${encodeURIComponent(classId)}/apps`, {
    method: 'PUT',
    body: JSON.stringify({ enabledApps }),
  });

export const apiListClassAccounts = (classId: string) =>
  apiFetch<{ class: { id: string; name: string; enabledApps: AppId[] }; accounts: ManagedStudentRow[] }>(
    `/api/classes/${encodeURIComponent(classId)}/accounts`
  );

export const apiAddClassAccounts = (
  classId: string,
  payload: { count: number; prefix?: string; sequential?: boolean }
) =>
  apiFetch<{ createdAccounts: Array<{ accountNumber: string; password: string }> }>(
    `/api/classes/${encodeURIComponent(classId)}/accounts`,
    { method: 'POST', body: JSON.stringify(payload) }
  );

export const apiSetUserAppOverride = (accountNumber: string, appId: AppId, enabled: boolean | null) =>
  apiFetch<{ user: PlatformUser }>(`/api/accounts/${encodeURIComponent(accountNumber)}/apps`, {
    method: 'PUT',
    body: JSON.stringify({ appId, enabled }),
  });

export const apiResetAccountPassword = (accountNumber: string) =>
  apiFetch<{ accountNumber: string; newPassword: string }>(
    `/api/accounts/${encodeURIComponent(accountNumber)}/reset-password`,
    { method: 'POST' }
  );

export const apiDeleteAccount = (accountNumber: string) =>
  apiFetch<{ ok: boolean }>(`/api/accounts/${encodeURIComponent(accountNumber)}`, {
    method: 'DELETE',
  });

export const apiGetAccountAnalytics = (accountNumber: string) =>
  apiFetch<{
    user: PlatformUser;
    apps: Record<string, { state: Record<string, unknown>; updatedAt: string }>;
    transactions: PointTransaction[];
    redemptions: StoreRedemption[];
  }>(`/api/accounts/${encodeURIComponent(accountNumber)}/analytics`);

// ---- Apps & Points ----
export const apiGetAppState = <T = unknown>(appId: AppId) =>
  apiFetch<{ state: T | null; updatedAt: string | null }>(`/api/apps/${appId}/state`);

export const apiSaveAppState = (appId: AppId, state: unknown) =>
  apiFetch<{ ok: boolean; updatedAt: string }>(`/api/apps/${appId}/state`, {
    method: 'PUT',
    body: JSON.stringify({ state }),
  });

export const apiAwardPoints = (appId: AppId, ruleKey: string, reason: string) =>
  apiFetch<{ awarded: number; currencyCode: CurrencyCode; currencySymbol: string; wallets: Record<CurrencyCode, number>; platformPoints: number }>(
    `/api/apps/${appId}/award`,
    {
      method: 'POST',
      body: JSON.stringify({ ruleKey, reason }),
    }
  );

export const apiGetPointsHistory = () =>
  apiFetch<{ platformPoints: number; wallets: Record<CurrencyCode, number>; ecHoldings: UserEcHoldings; transactions: PointTransaction[] }>(
    '/api/points/history'
  );

// ---- Classroom Store ----
export const apiListStoreItems = () =>
  apiFetch<{ items: StoreItem[] }>('/api/store/items');

export const apiCreateStoreItem = (payload: {
  title: string;
  description: string;
  costPoints: number;
  stock: number | null;
}) =>
  apiFetch<{ item: StoreItem }>('/api/store/items', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

export const apiUpdateStoreItem = (
  itemId: string,
  payload: Partial<{ title: string; description: string; costPoints: number; stock: number | null; active: boolean }>
) =>
  apiFetch<{ item: StoreItem }>(`/api/store/items/${encodeURIComponent(itemId)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });

export const apiDeleteStoreItem = (itemId: string) =>
  apiFetch<{ ok: boolean }>(`/api/store/items/${encodeURIComponent(itemId)}`, {
    method: 'DELETE',
  });

export const apiRedeemStoreItem = (itemId: string, currencyCode?: CurrencyCode) =>
  apiFetch<{ redemption: StoreRedemption; platformPoints: number; wallets: Record<CurrencyCode, number> }>(
    `/api/store/redeem/${encodeURIComponent(itemId)}`,
    { method: 'POST', body: JSON.stringify(currencyCode ? { currencyCode } : {}) }
  );

// ---- Multi-Currency Extra Credit Market & Auctions ----
export const apiGetMarketOverview = () =>
  apiFetch<{
    rates: CurrencyRate[];
    ecMarket: Record<EcType, EcMarketEntry>;
    wallets: Record<CurrencyCode, number>;
    holdings: UserEcHoldings;
    auctions: EcAuction[];
    allotments: EcAuctionAllotment[];
    priceHistory: EcPriceHistoryRow[];
    serverNow: string;
  }>('/api/market/overview');

export const apiBuyAllotment = (allotmentId: string, quantity: number, currencyCode: CurrencyCode) =>
  apiFetch<{
    purchased: number;
    totalCost: number;
    currencyCode: CurrencyCode;
    remaining: number;
    wallets: Record<CurrencyCode, number>;
    holdings: UserEcHoldings;
  }>(`/api/market/allotments/${encodeURIComponent(allotmentId)}/buy`, {
    method: 'POST',
    body: JSON.stringify({ quantity, currencyCode }),
  });

export const apiFinishAllotment = (allotmentId: string) =>
  apiFetch<{ releasedToStore: number }>(`/api/market/allotments/${encodeURIComponent(allotmentId)}/finish`, {
    method: 'POST',
  });

export const apiExchangeCurrency = (fromCurrency: CurrencyCode, toCurrency: CurrencyCode, amount: number) =>
  apiFetch<{ fromCode: CurrencyCode; toCode: CurrencyCode; spent: number; received: number; wallets: Record<CurrencyCode, number> }>(
    '/api/market/exchange',
    { method: 'POST', body: JSON.stringify({ fromCurrency, toCurrency, amount }) }
  );

export const apiCreateAuction = (
  ecType: AuctionType,
  options: number | { quantity?: number; currencyCode?: CurrencyCode; allCurrencies?: boolean } = {}
) => {
  const payload =
    typeof options === 'number'
      ? { ecType, quantity: options }
      : { ecType, ...options };
  return apiFetch<{ auction: EcAuction; auctions?: EcAuction[] }>('/api/market/auctions', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
};

export const apiPlaceBid = (auctionId: string, currencyCode: CurrencyCode, amount: number) =>
  apiFetch<{ auction: EcAuction }>(`/api/market/auctions/${encodeURIComponent(auctionId)}/bid`, {
    method: 'POST',
    body: JSON.stringify({ currencyCode, amount }),
  });

export const apiSettleAuction = (auctionId: string) =>
  apiFetch<{
    status: string;
    ecType?: AuctionType;
    auctionCurrency?: CurrencyCode;
    closingPriceCurrency?: number;
    newCurrencyRate?: number;
    winner?: string;
    paidCurrency?: CurrencyCode;
    paidAmount?: number;
    message?: string;
  }>(`/api/market/auctions/${encodeURIComponent(auctionId)}/settle`, {
    method: 'POST',
  });

export const apiSellExtraCredit = (ecType: EcType, quantity: number, receiveCurrency: CurrencyCode) =>
  apiFetch<{
    payout: number;
    receiveCurrency: CurrencyCode;
    newMarketMultiplier: number;
    newFormativeValue: number;
    wallets: Record<CurrencyCode, number>;
    holdings: UserEcHoldings;
  }>('/api/market/ec/sell', {
    method: 'POST',
    body: JSON.stringify({ ecType, quantity, receiveCurrency }),
  });

export const apiUpdateStudentEcCaps = (accountNumber: string, formativeCap: number, summativeCap: number) =>
  apiFetch<{ holdings: UserEcHoldings }>(`/api/accounts/${encodeURIComponent(accountNumber)}/ec-caps`, {
    method: 'PUT',
    body: JSON.stringify({ formativeCap, summativeCap }),
  });

// ---- SET Card Game Rooms & Solo Scoring ----
export const apiListSetRooms = () =>
  apiFetch<{ rooms: SetRoomSummary[] }>('/api/set/rooms');

export const apiCreateSetRoom = (payload: {
  name: string;
  mode: 'timed_infinite' | 'single_deck';
  durationSeconds?: number;
  minTableSize?: number;
}) =>
  apiFetch<{ room: SetRoomSummary }>('/api/set/rooms', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

export const apiGetSetRoom = (id: string) =>
  apiFetch<{ room: SetRoomSummary }>(`/api/set/rooms/${encodeURIComponent(id)}`);

export const apiJoinSetRoom = (id: string) =>
  apiFetch<{ room: SetRoomSummary }>(`/api/set/rooms/${encodeURIComponent(id)}/join`, { method: 'POST' });

export const apiStartSetRoom = (id: string) =>
  apiFetch<{ room: SetRoomSummary }>(`/api/set/rooms/${encodeURIComponent(id)}/start`, { method: 'POST' });

export const apiClaimSet = (id: string, cardIds: number[]) =>
  apiFetch<{ valid: boolean; message: string; zetaAwarded: number; wallets: Record<CurrencyCode, number>; room: SetRoomSummary }>(
    `/api/set/rooms/${encodeURIComponent(id)}/claim`,
    { method: 'POST', body: JSON.stringify({ cardIds }) }
  );

export const apiScoreSoloSet = (secondsRemaining: number, setsInBoard: number) =>
  apiFetch<{ zetaAwarded: number; platformPoints: number; wallets: Record<CurrencyCode, number> }>(
    '/api/set/solo/score',
    { method: 'POST', body: JSON.stringify({ secondsRemaining, setsInBoard }) }
  );

export const apiListRedemptions = () =>
  apiFetch<{ redemptions: StoreRedemption[] }>('/api/store/redemptions');

export const apiResolveRedemption = (redemptionId: string, status: 'fulfilled' | 'cancelled') =>
  apiFetch<{ redemption: StoreRedemption }>(`/api/store/redemptions/${encodeURIComponent(redemptionId)}`, {
    method: 'PUT',
    body: JSON.stringify({ status }),
  });

// ---- Paper Work PDF Submissions & Direct Feedback ----
export interface SubmissionMessage {
  id: string;
  submissionId?: string;
  senderAccountNumber: string;
  senderRole: UserRole;
  body: string;
  createdAt: string;
}

export interface PdfSubmissionSummary {
  id: string;
  accountNumber: string;
  appId: AppId;
  sectionId: string;
  sectionTitle: string;
  originalFilename: string;
  sizeBytes: number;
  studentNote: string;
  createdAt: string;
  messageCount: number;
  latestMessage: SubmissionMessage | null;
}

export interface SectionSubmissionGroup {
  sectionId: string;
  sectionTitle: string;
  appId: AppId;
  submissionCount: number;
  studentAccounts: string[];
}

export const apiUploadPdfSubmission = (payload: {
  appId: AppId;
  sectionId: string;
  sectionTitle: string;
  filename?: string;
  dataBase64?: string;
  files?: Array<{ filename: string; dataBase64: string }>;
  studentNote?: string;
}) =>
  apiFetch<{
    submission: PdfSubmissionSummary;
    appended?: boolean;
    convertedJpgCount?: number;
    rotatedPagesCount?: number;
  }>('/api/submissions/pdf', {
    method: 'POST',
    body: JSON.stringify(payload),
  });

export const apiUpdateClassExpiration = (
  classId: string,
  payload: { enabled: boolean; expiresAt?: string | null; archived?: boolean }
) =>
  apiFetch<{
    class: {
      id: string;
      name: string;
      notesExpiresAt: string | null;
      notesExpirationEnabled: boolean;
      archived: boolean;
      archivedAt: string | null;
    };
  }>(`/api/classes/${encodeURIComponent(classId)}/expiration`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });

export const apiDeleteClassSubmissions = (classId: string) =>
  apiFetch<{ ok: boolean; classId: string; deletedCount: number }>(
    `/api/submissions/class/${encodeURIComponent(classId)}`,
    { method: 'DELETE' }
  );

export async function downloadAuthenticatedPdf(url: string, fallbackFilename: string): Promise<void> {
  const token = getAuthToken();
  const res = await fetch(url, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    const errBody = await res.json().catch(() => ({}));
    throw new Error((errBody as { error?: string }).error ?? `Could not download PDF (${res.status})`);
  }
  const disposition = res.headers.get('Content-Disposition') ?? '';
  const match = disposition.match(/filename="?([^";]+)"?/i);
  const filename = match?.[1] ?? fallbackFilename;
  const blob = await res.blob();
  const objUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(objUrl), 1000);
}

export const downloadSectionNotesPdf = (classId: string, sectionId: string, appId?: string) => {
  const qs = appId ? `?appId=${encodeURIComponent(appId)}` : '';
  return downloadAuthenticatedPdf(
    `/api/submissions/export/class/${encodeURIComponent(classId)}/section/${encodeURIComponent(sectionId)}.pdf${qs}`,
    `class-${classId}-${sectionId}-notes.pdf`
  );
};

export const downloadStudentAllNotesPdf = (accountNumber: string, appId?: string) => {
  const qs = appId ? `?appId=${encodeURIComponent(appId)}` : '';
  return downloadAuthenticatedPdf(
    `/api/submissions/export/student/${encodeURIComponent(accountNumber)}.pdf${qs}`,
    `student-${accountNumber}-all-notes.pdf`
  );
};

export const downloadClassAllNotesPdf = (classId: string, appId?: string) => {
  const qs = appId ? `?appId=${encodeURIComponent(appId)}` : '';
  return downloadAuthenticatedPdf(
    `/api/submissions/export/class/${encodeURIComponent(classId)}/all.pdf${qs}`,
    `class-${classId}-all-notes.pdf`
  );
};

export const apiGetMySubmissions = (params: { appId?: AppId; sectionId?: string } = {}) => {
  const qs = new URLSearchParams();
  if (params.appId) qs.set('appId', params.appId);
  if (params.sectionId) qs.set('sectionId', params.sectionId);
  const query = qs.toString();
  return apiFetch<{ submissions: PdfSubmissionSummary[] }>(`/api/submissions/mine${query ? `?${query}` : ''}`);
};

export const apiGetClassSubmissions = (
  classId: string,
  params: { appId?: AppId; sectionId?: string } = {}
) => {
  const qs = new URLSearchParams();
  if (params.appId) qs.set('appId', params.appId);
  if (params.sectionId) qs.set('sectionId', params.sectionId);
  const query = qs.toString();
  return apiFetch<{ submissions: PdfSubmissionSummary[]; bySection: SectionSubmissionGroup[] }>(
    `/api/submissions/class/${encodeURIComponent(classId)}${query ? `?${query}` : ''}`
  );
};

export async function apiFetchSubmissionPdfBlob(submissionId: string): Promise<Blob> {
  const token = getAuthToken();
  const res = await fetch(`/api/submissions/${encodeURIComponent(submissionId)}/file`, {
    headers: token ? { Authorization: `Bearer ${token}` } : {},
  });
  if (!res.ok) {
    throw new Error('Could not load PDF document.');
  }
  return res.blob();
}

export const apiGetSubmissionMessages = (submissionId: string) =>
  apiFetch<{ messages: SubmissionMessage[] }>(
    `/api/submissions/${encodeURIComponent(submissionId)}/messages`
  );

export const apiPostSubmissionMessage = (submissionId: string, body: string) =>
  apiFetch<{ message: SubmissionMessage }>(
    `/api/submissions/${encodeURIComponent(submissionId)}/messages`,
    { method: 'POST', body: JSON.stringify({ body }) }
  );

export const apiRotateSubmission = (submissionId: string, degrees: 90 | 180 | 270 = 90) =>
  apiFetch<{ ok: boolean; sizeBytes: number; rotatedDegrees: number }>(
    `/api/submissions/${encodeURIComponent(submissionId)}/rotate`,
    { method: 'POST', body: JSON.stringify({ degrees }) }
  );

export const apiDeleteSubmission = (submissionId: string) =>
  apiFetch<{ ok: boolean }>(`/api/submissions/${encodeURIComponent(submissionId)}`, {
    method: 'DELETE',
  });

export const apiSetClassPolice = (classId: string, accountNumber: string | null) =>
  apiFetch<{ ok: boolean; classId: string; policeAccountNumber: string }>(
    `/api/classes/${encodeURIComponent(classId)}/police`,
    { method: 'PUT', body: JSON.stringify({ accountNumber }) }
  );
