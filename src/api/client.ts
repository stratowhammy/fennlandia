export type UserRole = 'admin' | 'teacher' | 'student';
export type AppId = 'financial-algebra' | 'algebra2-practice' | 'game-24';

export interface AppCatalogEntry {
  id: AppId;
  name: string;
  shortName: string;
  description: string;
  badge: string;
}

export interface PlatformUser {
  accountNumber: string;
  role: UserRole;
  classId: string | null;
  className: string | null;
  teacherAccountNumber: string | null;
  platformPoints: number;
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
  enabledApps: AppId[];
  studentCount: number;
  createdAt: string;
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
  delta_points: number;
  reason: string;
  created_at: string;
}

export interface StoreItem {
  id: string;
  teacher_account_number: string;
  title: string;
  description: string;
  cost_points: number;
  stock: number | null;
  active: number;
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
  apiFetch<{ awarded: number; platformPoints: number }>(`/api/apps/${appId}/award`, {
    method: 'POST',
    body: JSON.stringify({ ruleKey, reason }),
  });

export const apiGetPointsHistory = () =>
  apiFetch<{ platformPoints: number; transactions: PointTransaction[] }>('/api/points/history');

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

export const apiRedeemStoreItem = (itemId: string) =>
  apiFetch<{ redemption: StoreRedemption; platformPoints: number }>(
    `/api/store/redeem/${encodeURIComponent(itemId)}`,
    { method: 'POST' }
  );

export const apiListRedemptions = () =>
  apiFetch<{ redemptions: StoreRedemption[] }>('/api/store/redemptions');

export const apiResolveRedemption = (redemptionId: string, status: 'fulfilled' | 'cancelled') =>
  apiFetch<{ redemption: StoreRedemption }>(`/api/store/redemptions/${encodeURIComponent(redemptionId)}`, {
    method: 'PUT',
    body: JSON.stringify({ status }),
  });
