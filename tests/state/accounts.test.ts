import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  adminResetAccountPassword,
  authenticateAccount,
  buildAccountsCsv,
  buildStudentStatsCsv,
  changeAccountPassword,
  computeAccountSummaryStats,
  deleteAccount,
  generateAccountsBatch,
  isValidAccountNumber,
  isValidAlphanumericPassword,
  loadAccounts,
  syncAccountState,
} from '../../src/state/accounts';
import { simulatorReducer } from '../../src/state/store';

describe('Admin Account Registry, Password Change & Per-Skill Telemetry', () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, String(v));
      },
      removeItem: (k: string) => {
        store.delete(k);
      },
      clear: () => {
        store.clear();
      },
      key: (i: number) => Array.from(store.keys())[i] ?? null,
      get length() {
        return store.size;
      },
    });
  });

  it('generates strictly numeric account numbers and alphanumeric passwords', () => {
    const batch = generateAccountsBatch(5, { sequential: false });
    expect(batch).toHaveLength(5);
    const nums = new Set(batch.map((a) => a.accountNumber));
    expect(nums.size).toBe(5);

    for (const acct of batch) {
      expect(isValidAccountNumber(acct.accountNumber)).toBe(true);
      expect(/^\d+$/.test(acct.accountNumber)).toBe(true);
      expect(isValidAlphanumericPassword(acct.password)).toBe(true);
      expect(/^[A-Za-z0-9]+$/.test(acct.password)).toBe(true);
      expect(acct.password).toBe(acct.initialPassword);
    }

    const seq = generateAccountsBatch(3, { sequential: true, prefix: '2601' });
    expect(seq.map((a) => a.accountNumber)).toEqual(['2601001', '2601002', '2601003']);
    expect(loadAccounts()).toHaveLength(8);
  });

  it('authenticates, changes password without altering account number, and rejects invalid inputs', () => {
    const [acct] = generateAccountsBatch(1);
    const origNum = acct.accountNumber;
    const origPw = acct.password;

    // Wrong password fails
    expect(authenticateAccount(origNum, 'WrongPw99').ok).toBe(false);
    // Correct password succeeds & increments loginCount
    const login1 = authenticateAccount(origNum, origPw);
    expect(login1.ok).toBe(true);
    if (login1.ok) {
      expect(login1.account.loginCount).toBe(1);
      expect(login1.account.lastLoginAt).toBeDefined();
    }

    // Reject symbols in new password
    expect(changeAccountPassword(origNum, origPw, 'Bad!Pw#1').ok).toBe(false);
    // Reject wrong current password
    expect(changeAccountPassword(origNum, 'WrongPw', 'NewPass2026').ok).toBe(false);
    // Reject identical password
    expect(changeAccountPassword(origNum, origPw, origPw).ok).toBe(false);

    // Valid alphanumeric password change keeps account number immutable
    const changed = changeAccountPassword(origNum, origPw, 'Math2026');
    expect(changed.ok).toBe(true);
    if (changed.ok) {
      expect(changed.account.accountNumber).toBe(origNum);
      expect(changed.account.password).toBe('Math2026');
      expect(changed.account.initialPassword).toBe(origPw);
      expect(changed.account.passwordChangedAt).toBeDefined();
    }

    // Old password no longer works; new password works
    expect(authenticateAccount(origNum, origPw).ok).toBe(false);
    expect(authenticateAccount(origNum, 'Math2026').ok).toBe(true);

    // Admin reset works
    const reset = adminResetAccountPassword(origNum);
    expect(reset.ok).toBe(true);
    if (reset.ok) {
      expect(reset.account.passwordChangedAt).toBeUndefined();
      expect(authenticateAccount(origNum, reset.account.password).ok).toBe(true);
    }

    // Delete works
    deleteAccount(origNum);
    expect(loadAccounts()).toHaveLength(0);
  });

  it('records detailed per-skill performance telemetry and exports valid CSVs', () => {
    const [acct] = generateAccountsBatch(1, { sequential: true, prefix: '26' });
    let state = acct.state;

    // 1 conceptual error on T1-M1 P1
    state = simulatorReducer(state, {
      type: 'LOG_ATTEMPT',
      moduleId: 'T1-M1',
      problemIndex: 0,
      isRoundingDrift: false,
      enteredValue: '100',
      hint: 'Check overtime multiplier.',
    });
    // 1 rounding drift on T3-M1 P1
    state = simulatorReducer(state, {
      type: 'LOG_ATTEMPT',
      moduleId: 'T3-M1',
      problemIndex: 0,
      isRoundingDrift: true,
      enteredValue: '2069.14',
      hint: 'Keep r/12 unrounded.',
    });
    // 1 checkpoint error on T1-M1 P3
    state = simulatorReducer(state, {
      type: 'LOG_ATTEMPT',
      moduleId: 'T1-M1',
      problemIndex: 2,
      isRoundingDrift: false,
      isCheckpointError: true,
      enteredValue: '50',
      hint: 'Multiply only overtime hours.',
    });
    // Solve T1-M1 P1 (not first-try) & T1-M1 P2 (first-try!)
    state = simulatorReducer(state, {
      type: 'RECORD_PRACTICE_WIN',
      moduleId: 'T1-M1',
      problemIndex: 0,
      mpEarned: 15,
      label: 'T1-M1-P1',
    });
    state = simulatorReducer(state, {
      type: 'RECORD_PRACTICE_WIN',
      moduleId: 'T1-M1',
      problemIndex: 1,
      mpEarned: 15,
      label: 'T1-M1-P2',
    });
    // Add active study time & Live event stats
    state = simulatorReducer(state, { type: 'ADD_MODULE_TIME', moduleId: 'T1-M1', seconds: 95 });
    state = simulatorReducer(state, {
      type: 'RECORD_LIVE_MISS',
      eventId: 'T1-EV1',
      moduleId: 'T1-M1',
      penaltyCents: 4500,
      label: 'Missed normalization',
    });
    state = simulatorReducer(state, {
      type: 'RECORD_LIVE_WIN',
      eventId: 'T1-EV1',
      mpEarned: 25,
      cashDeltaCents: 35000,
      label: 'Passed normalization',
    });

    syncAccountState(acct.accountNumber, state);
    const saved = loadAccounts()[0];
    const summary = computeAccountSummaryStats(saved.state);

    expect(summary.totalAttempts).toBe(5);
    expect(summary.totalExact).toBe(2);
    expect(summary.accuracyPct).toBe(40);
    expect(summary.totalFirstTry).toBe(1);
    expect(summary.totalSolvedProblems).toBe(2);
    expect(summary.firstTryPct).toBe(50);
    expect(summary.totalRoundingDrift).toBe(1);
    expect(summary.totalConceptualErrors).toBe(1);
    expect(summary.totalCheckpointErrors).toBe(1);
    expect(summary.totalTimeSeconds).toBe(95);
    expect(summary.liveAttempts).toBe(2);
    expect(summary.liveWins).toBe(1);
    expect(summary.liveMisses).toBe(1);
    expect(summary.livePenaltyCents).toBe(4500);
    expect(saved.state.moduleProgress['T1-M1'].errorHistory).toHaveLength(2);

    // Offline account matching key CSV
    const keyCsv = buildAccountsCsv([saved]);
    expect(keyCsv.startsWith('account_number,initial_password,current_password,password_changed,created_at,offline_student_name')).toBe(true);
    expect(keyCsv).toContain(`${saved.accountNumber},${saved.initialPassword},${saved.password},no,`);

    // Student skill breakdown CSV (header + 18 modules)
    const statsCsv = buildStudentStatsCsv(saved);
    const lines = statsCsv.split('\r\n');
    expect(lines).toHaveLength(19);
    expect(statsCsv).toContain('T1-M1');
    expect(statsCsv).toContain('T6-M3');
  });
});
