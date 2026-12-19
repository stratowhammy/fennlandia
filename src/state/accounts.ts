import { ALL_MODULES } from '../curriculum';
import {
  createInitialState,
  normalizeModuleProgress,
  normalizeSimulatorState,
  type SimulatorState,
} from './store';

/**
 * Local-first Zero-PII Account Registry.
 * Accounts contain strictly numeric account numbers and alphanumeric passwords —
 * no student names, emails, or personal identifiers are ever stored.
 */

export interface StudentAccount {
  accountNumber: string; // Strictly numeric, immutable
  password: string; // Strictly alphanumeric
  initialPassword: string;
  createdAt: string;
  passwordChangedAt?: string;
  lastLoginAt?: string;
  loginCount: number;
  state: SimulatorState;
}

export interface GenerateAccountsOptions {
  sequential?: boolean;
  prefix?: string; // Optional numeric-only prefix (e.g., "2601")
  passwordLength?: number;
}

const ACCOUNTS_KEY = 'ledger_to_launch_accounts_v1';
const ACTIVE_ACCOUNT_KEY = 'ledger_to_launch_active_account_v1';

// Easy-to-read alphanumeric alphabet (excludes ambiguous 0, O, 1, I, l)
const PASSWORD_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';

export function isValidAccountNumber(value: string): boolean {
  return /^\d{4,12}$/.test(value.trim());
}

export function isValidAlphanumericPassword(value: string): boolean {
  return /^[A-Za-z0-9]{4,32}$/.test(value.trim());
}

function secureRandomInt(max: number): number {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const arr = new Uint32Array(1);
    crypto.getRandomValues(arr);
    return arr[0] % max;
  }
  return Math.floor(Math.random() * max);
}

export function generateAlphanumericPassword(length = 8): string {
  const safeLen = Math.max(4, Math.min(32, length));
  let out = '';
  for (let i = 0; i < safeLen; i++) {
    out += PASSWORD_CHARS[secureRandomInt(PASSWORD_CHARS.length)];
  }
  return out;
}

export function loadAccounts(): StudentAccount[] {
  try {
    const raw = localStorage.getItem(ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as StudentAccount[];
    if (!Array.isArray(parsed)) return [];
    return parsed.map((a) => ({
      ...a,
      state: normalizeSimulatorState(a.state),
    }));
  } catch {
    return [];
  }
}

export function saveAccounts(accounts: StudentAccount[]): void {
  try {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {
    // Ignore storage quota errors
  }
}

export function getActiveAccountNumber(): string | null {
  try {
    return localStorage.getItem(ACTIVE_ACCOUNT_KEY);
  } catch {
    return null;
  }
}

export function setActiveAccountNumber(accountNumber: string | null): void {
  try {
    if (accountNumber) {
      localStorage.setItem(ACTIVE_ACCOUNT_KEY, accountNumber);
    } else {
      localStorage.removeItem(ACTIVE_ACCOUNT_KEY);
    }
  } catch {
    // Ignore
  }
}

export function getAccountByNumber(accountNumber: string): StudentAccount | undefined {
  const num = accountNumber.trim();
  return loadAccounts().find((a) => a.accountNumber === num);
}

/**
 * Generate a batch of unique numeric accounts with alphanumeric passwords and persist them.
 */
export function generateAccountsBatch(
  count: number,
  options: GenerateAccountsOptions = {}
): StudentAccount[] {
  const safeCount = Math.max(1, Math.min(100, Math.floor(count)));
  const cleanPrefix = (options.prefix ?? '').replace(/\D/g, '').slice(0, 6);
  const pwLen = options.passwordLength ?? 8;
  const existing = loadAccounts();
  const used = new Set(existing.map((a) => a.accountNumber));
  const created: StudentAccount[] = [];
  const now = new Date().toISOString();

  let seqCursor = 1;
  const seqDigits = cleanPrefix.length > 0 ? Math.max(3, 6 - cleanPrefix.length) : 6;
  const baseSeq = cleanPrefix.length > 0 ? 1 : 100001;

  for (let i = 0; i < safeCount; i++) {
    let accountNumber = '';
    if (options.sequential) {
      while (!accountNumber || used.has(accountNumber)) {
        const numPart =
          cleanPrefix.length > 0
            ? String(seqCursor).padStart(seqDigits, '0')
            : String(baseSeq + seqCursor - 1);
        accountNumber = `${cleanPrefix}${numPart}`;
        seqCursor++;
      }
    } else {
      const randDigits = cleanPrefix.length > 0 ? Math.max(3, 6 - cleanPrefix.length) : 6;
      const min = Math.pow(10, randDigits - 1);
      const span = 9 * min;
      let attempts = 0;
      while ((!accountNumber || used.has(accountNumber)) && attempts < 1000) {
        const suffix = String(min + secureRandomInt(span));
        accountNumber = `${cleanPrefix}${suffix}`;
        attempts++;
      }
      if (!accountNumber || used.has(accountNumber)) {
        accountNumber = `${cleanPrefix}${Date.now().toString().slice(-6)}`;
      }
    }

    used.add(accountNumber);
    const password = generateAlphanumericPassword(pwLen);
    created.push({
      accountNumber,
      password,
      initialPassword: password,
      createdAt: now,
      loginCount: 0,
      state: createInitialState(accountNumber),
    });
  }

  saveAccounts([...created, ...existing]);
  return created;
}

export function authenticateAccount(
  accountNumber: string,
  password: string
): { ok: true; account: StudentAccount } | { ok: false; error: string } {
  const num = accountNumber.trim();
  const pw = password.trim();
  if (!/^\d+$/.test(num)) {
    return { ok: false, error: 'Account number must contain digits only.' };
  }
  const accounts = loadAccounts();
  const idx = accounts.findIndex((a) => a.accountNumber === num);
  if (idx === -1) {
    return { ok: false, error: 'Account number not found. Check with your teacher.' };
  }
  if (accounts[idx].password !== pw) {
    return { ok: false, error: 'Incorrect password. Passwords are case-sensitive.' };
  }

  const updated: StudentAccount = {
    ...accounts[idx],
    lastLoginAt: new Date().toISOString(),
    loginCount: (accounts[idx].loginCount ?? 0) + 1,
  };
  accounts[idx] = updated;
  saveAccounts(accounts);
  return { ok: true, account: updated };
}

export function changeAccountPassword(
  accountNumber: string,
  currentPassword: string,
  newPassword: string
): { ok: true; account: StudentAccount } | { ok: false; error: string } {
  const num = accountNumber.trim();
  const cur = currentPassword.trim();
  const next = newPassword.trim();

  if (!isValidAlphanumericPassword(next)) {
    return {
      ok: false,
      error: 'New password must be 4–32 letters and/or numbers only (no spaces or symbols).',
    };
  }
  if (next === cur) {
    return { ok: false, error: 'New password must be different from your current password.' };
  }

  const accounts = loadAccounts();
  const idx = accounts.findIndex((a) => a.accountNumber === num);
  if (idx === -1) {
    return { ok: false, error: 'Account not found.' };
  }
  if (accounts[idx].password !== cur) {
    return { ok: false, error: 'Current password is incorrect.' };
  }

  const updated: StudentAccount = {
    ...accounts[idx],
    password: next,
    passwordChangedAt: new Date().toISOString(),
  };
  accounts[idx] = updated;
  saveAccounts(accounts);
  return { ok: true, account: updated };
}

export function adminResetAccountPassword(
  accountNumber: string,
  length = 8
): { ok: true; account: StudentAccount } | { ok: false; error: string } {
  const accounts = loadAccounts();
  const idx = accounts.findIndex((a) => a.accountNumber === accountNumber.trim());
  if (idx === -1) {
    return { ok: false, error: 'Account not found.' };
  }
  const newPassword = generateAlphanumericPassword(length);
  const updated: StudentAccount = {
    ...accounts[idx],
    password: newPassword,
    initialPassword: newPassword,
    passwordChangedAt: undefined,
  };
  accounts[idx] = updated;
  saveAccounts(accounts);
  return { ok: true, account: updated };
}

export function deleteAccount(accountNumber: string): void {
  const filtered = loadAccounts().filter((a) => a.accountNumber !== accountNumber.trim());
  saveAccounts(filtered);
  if (getActiveAccountNumber() === accountNumber.trim()) {
    setActiveAccountNumber(null);
  }
}

export function syncAccountState(accountNumber: string, state: SimulatorState): void {
  const accounts = loadAccounts();
  const idx = accounts.findIndex((a) => a.accountNumber === accountNumber.trim());
  if (idx === -1) return;
  accounts[idx] = {
    ...accounts[idx],
    state: normalizeSimulatorState(state),
  };
  saveAccounts(accounts);
}

function escapeCsvCell(value: string | number | boolean | undefined): string {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Export RFC-4180 CSV of account numbers and passwords with a blank offline matching column.
 */
export function buildAccountsCsv(accounts: StudentAccount[]): string {
  const header = [
    'account_number',
    'initial_password',
    'current_password',
    'password_changed',
    'created_at',
    'offline_student_name',
  ].join(',');

  const rows = accounts.map((a) =>
    [
      escapeCsvCell(a.accountNumber),
      escapeCsvCell(a.initialPassword),
      escapeCsvCell(a.password),
      escapeCsvCell(a.passwordChangedAt ? 'yes' : 'no'),
      escapeCsvCell(a.createdAt),
      '', // Blank column for offline teacher matching key
    ].join(',')
  );

  return [header, ...rows].join('\r\n');
}

/** Compute overall accuracy percentage and aggregate telemetry across all 18 modules. */
export function computeAccountSummaryStats(state: SimulatorState) {
  let totalAttempts = 0;
  let totalExact = 0;
  let totalFirstTry = 0;
  let totalSolvedProblems = 0;
  let totalRoundingDrift = 0;
  let totalConceptualErrors = 0;
  let totalCheckpointErrors = 0;
  let modulesMastered = 0;

  for (const mod of ALL_MODULES) {
    const p = normalizeModuleProgress(state.moduleProgress[mod.id]);
    totalAttempts += p.attempts;
    totalExact += p.exactMatches;
    totalFirstTry += p.firstTrySolves;
    totalSolvedProblems += p.solvedIndices.length;
    totalRoundingDrift += p.roundingDriftHits;
    totalConceptualErrors += p.conceptualErrors;
    totalCheckpointErrors += p.checkpointErrors;
    if (p.solvedIndices.length >= 3) modulesMastered++;
  }

  const accuracyPct = totalAttempts > 0 ? Math.round((totalExact / totalAttempts) * 1000) / 10 : 0;
  const firstTryPct = totalSolvedProblems > 0 ? Math.round((totalFirstTry / totalSolvedProblems) * 1000) / 10 : 0;

  let liveAttempts = 0;
  let liveWins = 0;
  let liveMisses = 0;
  let livePenaltyCents = 0;
  for (const st of Object.values(state.liveEventStats ?? {})) {
    liveAttempts += st.attempts;
    liveWins += st.wins;
    liveMisses += st.misses;
    livePenaltyCents += st.totalPenaltyCents;
  }

  return {
    totalAttempts,
    totalExact,
    totalFirstTry,
    totalSolvedProblems,
    totalProblemsPossible: ALL_MODULES.length * 3,
    totalRoundingDrift,
    totalConceptualErrors,
    totalCheckpointErrors,
    modulesMastered,
    accuracyPct,
    firstTryPct,
    liveAttempts,
    liveWins,
    liveMisses,
    livePenaltyCents,
    totalTimeSeconds: state.totalTimeSeconds ?? 0,
  };
}

/** Export detailed per-skill performance CSV for a single account. */
export function buildStudentStatsCsv(account: StudentAccount): string {
  const header = [
    'account_number',
    'tier',
    'module_code',
    'skill_title',
    'p1_cleared',
    'p2_cleared',
    'p3_cleared',
    'attempts',
    'exact_matches',
    'accuracy_pct',
    'first_try_solves',
    'rounding_drift_hits',
    'conceptual_errors',
    'checkpoint_errors',
    'time_spent_seconds',
    'last_attempt_at',
  ].join(',');

  const rows = ALL_MODULES.map((mod) => {
    const p = normalizeModuleProgress(account.state.moduleProgress[mod.id]);
    const acc = p.attempts > 0 ? ((p.exactMatches / p.attempts) * 100).toFixed(1) : '0.0';
    return [
      escapeCsvCell(account.accountNumber),
      escapeCsvCell(mod.tierId),
      escapeCsvCell(mod.code),
      escapeCsvCell(mod.title),
      escapeCsvCell(p.solvedIndices.includes(0) ? 'yes' : 'no'),
      escapeCsvCell(p.solvedIndices.includes(1) ? 'yes' : 'no'),
      escapeCsvCell(p.solvedIndices.includes(2) ? 'yes' : 'no'),
      escapeCsvCell(p.attempts),
      escapeCsvCell(p.exactMatches),
      escapeCsvCell(acc),
      escapeCsvCell(p.firstTrySolves),
      escapeCsvCell(p.roundingDriftHits),
      escapeCsvCell(p.conceptualErrors),
      escapeCsvCell(p.checkpointErrors),
      escapeCsvCell(p.timeSpentSeconds),
      escapeCsvCell(p.lastAttemptAt ?? ''),
    ].join(',');
  });

  return [header, ...rows].join('\r\n');
}

export function formatDuration(totalSeconds: number): string {
  const s = Math.max(0, Math.floor(totalSeconds));
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  const remS = s % 60;
  if (m < 60) return `${m}m ${remS}s`;
  const h = Math.floor(m / 60);
  const remM = m % 60;
  return `${h}h ${remM}m`;
}
