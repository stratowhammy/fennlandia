import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  Eye,
  EyeOff,
  FileSearch,
  KeyRound,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
  Upload,
  UserPlus,
  Users,
} from 'lucide-react';
import { ALL_MODULES, ALL_TIERS } from '../curriculum';
import { formatCurrency } from '../math/decimalConfig';
import {
  adminResetAccountPassword,
  buildAccountsCsv,
  buildStudentStatsCsv,
  computeAccountSummaryStats,
  deleteAccount,
  formatDuration,
  generateAccountsBatch,
  loadAccounts,
  type StudentAccount,
} from '../state/accounts';
import { computeSha256Hex, shortHash } from '../state/checksum';
import {
  normalizeModuleProgress,
  verifyExportEnvelope,
  type ExportEnvelope,
} from '../state/store';

interface TeacherConsoleProps {
  onBack: () => void;
}

type AdminTab = 'accounts' | 'analytics' | 'answerKey' | 'jsonVerify';

const DEFAULT_PASSPHRASE = 'FINALG2026';

interface MatrixRow {
  fileName: string;
  studentCode: string;
  tier: number;
  masteryPoints: number;
  cashCents: number;
  netWorthCents: number;
  artifactsCount: number;
  hashValid: boolean;
  shortHash: string;
}

function triggerCsvDownload(filename: string, csvText: string) {
  const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const TeacherConsole: React.FC<TeacherConsoleProps> = ({ onBack }) => {
  const [unlocked, setUnlocked] = useState(false);
  const [passphrase, setPassphrase] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<AdminTab>('accounts');

  // Account Manager state
  const [accounts, setAccounts] = useState<StudentAccount[]>(() => loadAccounts());
  const [batchCount, setBatchCount] = useState(5);
  const [sequentialMode, setSequentialMode] = useState(false);
  const [numericPrefix, setNumericPrefix] = useState('');
  const [showPasswords, setShowPasswords] = useState(true);
  const [accountSearch, setAccountSearch] = useState('');
  const [adminToast, setAdminToast] = useState<string | null>(null);

  // Analytics state
  const [selectedAcctNum, setSelectedAcctNum] = useState<string>('');
  const [expandedModuleId, setExpandedModuleId] = useState<string | null>(null);

  // Answer Key Inspector
  const [inspectCode, setInspectCode] = useState('FA26-P1-07');
  const [inspectModuleId, setInspectModuleId] = useState('T2-M1');
  const [inspectIndex, setInspectIndex] = useState(2);

  // Class Mastery Matrix
  const [matrix, setMatrix] = useState<MatrixRow[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  // Hash Verifier
  const [verifyCode, setVerifyCode] = useState('FA26-P1-07');
  const [verifyTier, setVerifyTier] = useState(1);
  const [verifyMp, setVerifyMp] = useState(0);
  const [verifyCash, setVerifyCash] = useState(150000);
  const [verifyNw, setVerifyNw] = useState(150000);
  const [verifyHashResult, setVerifyHashResult] = useState<string | null>(null);

  const flashToast = (msg: string) => {
    setAdminToast(msg);
    setTimeout(() => setAdminToast(null), 4000);
  };

  const refreshAccounts = () => {
    const fresh = loadAccounts();
    setAccounts(fresh);
    return fresh;
  };

  const filteredAccounts = useMemo(() => {
    const q = accountSearch.trim();
    if (!q) return accounts;
    return accounts.filter((a) => a.accountNumber.includes(q));
  }, [accounts, accountSearch]);

  const selectedAccount = useMemo(() => {
    if (!accounts.length) return null;
    return accounts.find((a) => a.accountNumber === selectedAcctNum) ?? accounts[0];
  }, [accounts, selectedAcctNum]);

  const selectedSummary = useMemo(() => {
    if (!selectedAccount) return null;
    return computeAccountSummaryStats(selectedAccount.state);
  }, [selectedAccount]);

  const inspectedProblem = useMemo(() => {
    const mod = ALL_MODULES.find((m) => m.id === inspectModuleId) ?? ALL_MODULES[0];
    return mod.generateProblem(inspectCode || 'FA26-P1-07', inspectIndex);
  }, [inspectCode, inspectModuleId, inspectIndex]);

  const allLiveEvents = useMemo(
    () => ALL_TIERS.flatMap((t) => t.liveEvents.map((ev) => ({ tier: t, ev }))),
    []
  );

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (passphrase.trim().toUpperCase() === DEFAULT_PASSPHRASE) {
      setUnlocked(true);
      setAuthError(null);
      const fresh = refreshAccounts();
      if (fresh.length > 0 && !selectedAcctNum) {
        setSelectedAcctNum(fresh[0].accountNumber);
      }
    } else {
      setAuthError('Incorrect passphrase. (Default classroom passphrase: FINALG2026)');
    }
  };

  const handleGenerateAccounts = (e: React.FormEvent) => {
    e.preventDefault();
    const created = generateAccountsBatch(batchCount, {
      sequential: sequentialMode,
      prefix: numericPrefix,
      passwordLength: 8,
    });
    const fresh = refreshAccounts();
    if (!selectedAcctNum && created.length > 0) {
      setSelectedAcctNum(created[0].accountNumber);
    }
    flashToast(`Generated ${created.length} new account(s). Total accounts: ${fresh.length}.`);
  };

  const handleExportAccountsCsv = () => {
    const csv = buildAccountsCsv(accounts);
    triggerCsvDownload('ledger-to-launch-accounts-key.csv', csv);
    flashToast(`Exported ${accounts.length} account(s) to ledger-to-launch-accounts-key.csv (keep offline!).`);
  };

  const handleResetPassword = (accountNumber: string) => {
    const res = adminResetAccountPassword(accountNumber);
    if (res.ok) {
      refreshAccounts();
      flashToast(`Reset password for account ${accountNumber} to: ${res.account.password}`);
    }
  };

  const handleDeleteAccount = (accountNumber: string) => {
    deleteAccount(accountNumber);
    const fresh = refreshAccounts();
    if (selectedAcctNum === accountNumber) {
      setSelectedAcctNum(fresh[0]?.accountNumber ?? '');
    }
    flashToast(`Deleted account ${accountNumber}.`);
  };

  const handleViewStats = (accountNumber: string) => {
    setSelectedAcctNum(accountNumber);
    setActiveTab('analytics');
  };

  const handleUploadSaves = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    const rows: MatrixRow[] = [];
    for (const file of files) {
      try {
        const text = await file.text();
        const env = JSON.parse(text) as ExportEnvelope;
        const hashValid = await verifyExportEnvelope(env);
        rows.push({
          fileName: file.name,
          studentCode: env.state.studentCode,
          tier: env.state.currentTier,
          masteryPoints: env.state.masteryPoints,
          cashCents: env.state.cashCents,
          netWorthCents: env.state.netWorthCents,
          artifactsCount: env.state.confirmedArtifacts.length,
          hashValid,
          shortHash: shortHash(env.checksumSha256),
        });
      } catch {
        rows.push({
          fileName: file.name,
          studentCode: 'INVALID JSON',
          tier: 0,
          masteryPoints: 0,
          cashCents: 0,
          netWorthCents: 0,
          artifactsCount: 0,
          hashValid: false,
          shortHash: 'ERROR',
        });
      }
    }
    setMatrix((prev) => [...rows, ...prev]);
  };

  const handleComputeHash = async () => {
    const hex = await computeSha256Hex({
      studentCode: verifyCode,
      tier: verifyTier,
      masteryPoints: verifyMp,
      cashCents: verifyCash,
      netWorthCents: verifyNw,
    });
    setVerifyHashResult(hex);
  };

  if (!unlocked) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-6">
        <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
          <div className="flex items-center gap-2 text-indigo-700 font-bold text-sm">
            <KeyRound className="w-5 h-5" />
            Admin & Teacher Dashboard (/teacher)
          </div>
          <p className="text-xs text-slate-600">
            Generate numeric student accounts, export offline CSV matching keys, inspect full per-skill analytics, and verify worked answer keys & SHA-256 hashes.
          </p>
          <form onSubmit={handleUnlock} className="space-y-3">
            <input
              type="password"
              value={passphrase}
              onChange={(e) => setPassphrase(e.target.value)}
              placeholder="Enter admin passphrase (default: FINALG2026)"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            {authError && <div className="text-xs text-rose-600">{authError}</div>}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onBack}
                className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                ← Back
              </button>
              <button
                type="submit"
                className="flex-1 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
              >
                Unlock Admin Dashboard
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100 overflow-x-hidden">
      <header className="bg-slate-900 text-white px-4 py-3 sticky top-0 z-30">
        <div className="max-w-[1366px] mx-auto space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={onBack}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-xs cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Student Login / View
              </button>
              <h1 className="font-bold text-sm">Admin & Teacher Dashboard — Zero-PII Local-First</h1>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  refreshAccounts();
                  flashToast('Refreshed accounts and student telemetry from local storage.');
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-200 cursor-pointer"
              >
                <RefreshCw className="w-3 h-3" /> Refresh
              </button>
              <span className="text-[11px] text-emerald-300 font-mono">
                {accounts.length} Account{accounts.length === 1 ? '' : 's'}
              </span>
            </div>
          </div>

          <nav className="flex items-center gap-1 overflow-x-auto pt-1 border-t border-slate-800">
            {[
              { id: 'accounts' as const, label: 'Account Manager', icon: Users },
              { id: 'analytics' as const, label: 'Student Skill Analytics', icon: BarChart3 },
              { id: 'answerKey' as const, label: 'Worked Answer Keys', icon: FileSearch },
              { id: 'jsonVerify' as const, label: 'JSON Matrix & Hash', icon: ShieldAlert },
            ].map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => {
                  if (id === 'analytics' || id === 'accounts') refreshAccounts();
                  setActiveTab(id);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                  activeTab === id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      {adminToast && (
        <div className="fixed bottom-4 right-4 z-50 bg-slate-900 text-emerald-300 text-xs font-mono px-4 py-2.5 rounded-lg shadow-lg border border-emerald-500/40">
          {adminToast}
        </div>
      )}

      <main className="max-w-[1366px] mx-auto p-4 space-y-4">
        {/* TAB 1: ACCOUNT MANAGER */}
        {activeTab === 'accounts' && (
          <>
            <section className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                    <UserPlus className="w-4 h-4 text-indigo-600" />
                    Generate New Numeric Accounts
                  </h2>
                  <p className="text-xs text-slate-600">
                    All accounts use strictly <strong>numeric account numbers</strong> and <strong>alphanumeric passwords</strong>. No student names or emails are stored.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={accounts.length === 0}
                  onClick={handleExportAccountsCsv}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold ${
                    accounts.length > 0
                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer'
                      : 'bg-slate-200 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <Download className="w-3.5 h-3.5" />
                  Export Accounts CSV (Offline Key)
                </button>
              </div>

              <form onSubmit={handleGenerateAccounts} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 items-end bg-slate-50 border border-slate-200 rounded-lg p-3">
                <div>
                  <label htmlFor="batchCount" className="block text-[10px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                    Number of Accounts (1–100)
                  </label>
                  <input
                    id="batchCount"
                    type="number"
                    min={1}
                    max={100}
                    value={batchCount}
                    onChange={(e) => setBatchCount(Math.max(1, Math.min(100, Number(e.target.value) || 1)))}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="numericPrefix" className="block text-[10px] font-bold uppercase tracking-wider text-slate-600 mb-1">
                    Optional Numeric Prefix
                  </label>
                  <input
                    id="numericPrefix"
                    type="text"
                    inputMode="numeric"
                    placeholder="e.g., 2601"
                    value={numericPrefix}
                    onChange={(e) => setNumericPrefix(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-mono"
                  />
                </div>
                <div className="sm:col-span-2 flex items-center gap-2 py-1.5">
                  <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={sequentialMode}
                      onChange={(e) => setSequentialMode(e.target.checked)}
                      className="rounded border-slate-300 text-indigo-600"
                    />
                    Sequential numbers (instead of random 6-digit)
                  </label>
                </div>
                <button
                  type="submit"
                  className="w-full py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer inline-flex items-center justify-center gap-1.5"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  Generate Accounts
                </button>
              </form>
            </section>

            <section className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-900">
                  Managed Accounts ({filteredAccounts.length})
                </h2>
                <div className="flex items-center gap-2">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={accountSearch}
                      onChange={(e) => setAccountSearch(e.target.value.replace(/\D/g, ''))}
                      placeholder="Filter account #"
                      className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 text-xs font-mono w-40"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowPasswords((v) => !v)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    {showPasswords ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    {showPasswords ? 'Hide Passwords' : 'Show Passwords'}
                  </button>
                </div>
              </div>

              {filteredAccounts.length === 0 ? (
                <div className="rounded-lg border border-dashed border-slate-300 p-8 text-center text-xs text-slate-500">
                  No accounts generated yet. Use the form above to generate numeric student accounts.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-100 text-left text-slate-700">
                        <th className="p-2 border border-slate-200">Account #</th>
                        <th className="p-2 border border-slate-200">Current Password</th>
                        <th className="p-2 border border-slate-200">PW Status</th>
                        <th className="p-2 border border-slate-200">Tier</th>
                        <th className="p-2 border border-slate-200">MP</th>
                        <th className="p-2 border border-slate-200">Accuracy</th>
                        <th className="p-2 border border-slate-200">Attempts</th>
                        <th className="p-2 border border-slate-200">Logins</th>
                        <th className="p-2 border border-slate-200">Last Active</th>
                        <th className="p-2 border border-slate-200 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredAccounts.map((acct) => {
                        const stats = computeAccountSummaryStats(acct.state);
                        return (
                          <tr key={acct.accountNumber} className="hover:bg-slate-50">
                            <td className="p-2 border border-slate-200 font-mono font-bold text-slate-900">
                              {acct.accountNumber}
                            </td>
                            <td className="p-2 border border-slate-200 font-mono text-indigo-800">
                              {showPasswords ? acct.password : '••••••••'}
                            </td>
                            <td className="p-2 border border-slate-200">
                              {acct.passwordChangedAt ? (
                                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                                  Changed
                                </span>
                              ) : (
                                <span className="px-2 py-0.5 rounded-full bg-slate-200 text-slate-700 text-[10px] font-bold">
                                  Default
                                </span>
                              )}
                            </td>
                            <td className="p-2 border border-slate-200">T{acct.state.currentTier}</td>
                            <td className="p-2 border border-slate-200 tabular-nums font-semibold">
                              {acct.state.masteryPoints} MP
                            </td>
                            <td className="p-2 border border-slate-200 tabular-nums">
                              {stats.totalAttempts > 0 ? `${stats.accuracyPct}%` : '—'}
                            </td>
                            <td className="p-2 border border-slate-200 tabular-nums">
                              {stats.totalAttempts}
                            </td>
                            <td className="p-2 border border-slate-200 tabular-nums">
                              {acct.loginCount ?? 0}
                            </td>
                            <td className="p-2 border border-slate-200 text-[11px] text-slate-500">
                              {acct.lastLoginAt ? new Date(acct.lastLoginAt).toLocaleString() : 'Never'}
                            </td>
                            <td className="p-2 border border-slate-200 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => handleViewStats(acct.accountNumber)}
                                  className="px-2 py-1 rounded bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-semibold cursor-pointer"
                                >
                                  View Stats
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleResetPassword(acct.accountNumber)}
                                  className="px-2 py-1 rounded border border-slate-300 hover:bg-slate-100 text-slate-700 text-[10px] font-semibold cursor-pointer"
                                >
                                  Reset PW
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteAccount(acct.accountNumber)}
                                  title="Delete account"
                                  className="p-1 rounded border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
              <p className="text-[11px] text-slate-500">
                CSV includes a blank <code className="bg-slate-100 px-1 rounded">offline_student_name</code> column so you can map account numbers to student names safely offline in your gradebook.
              </p>
            </section>
          </>
        )}

        {/* TAB 2: STUDENT SKILL ANALYTICS */}
        {activeTab === 'analytics' && (
          <>
            {accounts.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-xs text-slate-500">
                No managed accounts found yet. Generate accounts in the Account Manager tab first.
              </div>
            ) : selectedAccount && selectedSummary && (
              <>
                <section className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <label htmlFor="analyticsAccount" className="text-xs font-bold text-slate-700">
                        Inspect Account:
                      </label>
                      <select
                        id="analyticsAccount"
                        value={selectedAccount.accountNumber}
                        onChange={(e) => {
                          setSelectedAcctNum(e.target.value);
                          setExpandedModuleId(null);
                        }}
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-mono font-bold"
                      >
                        {accounts.map((a) => (
                          <option key={a.accountNumber} value={a.accountNumber}>
                            {a.accountNumber} — Tier {a.state.currentTier} ({a.state.masteryPoints} MP)
                          </option>
                        ))}
                      </select>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        triggerCsvDownload(
                          `stats-account-${selectedAccount.accountNumber}.csv`,
                          buildStudentStatsCsv(selectedAccount)
                        )
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Export Student Skill CSV
                    </button>
                  </div>

                  {/* Exhaustive KPI Summary Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 text-xs">
                    {[
                      { label: 'Tier / MP', value: `T${selectedAccount.state.currentTier} • ${selectedAccount.state.masteryPoints} MP`, cls: 'bg-indigo-50 border-indigo-200 text-indigo-900' },
                      { label: 'Cash / Net Worth', value: formatCurrency(selectedAccount.state.cashCents, true), cls: 'bg-emerald-50 border-emerald-200 text-emerald-900' },
                      { label: 'Overall Accuracy', value: selectedSummary.totalAttempts > 0 ? `${selectedSummary.accuracyPct}%` : '—', cls: 'bg-slate-50 border-slate-200 text-slate-900' },
                      { label: 'First-Try Rate', value: selectedSummary.totalSolvedProblems > 0 ? `${selectedSummary.firstTryPct}%` : '—', cls: 'bg-slate-50 border-slate-200 text-slate-900' },
                      { label: 'Problems Cleared', value: `${selectedSummary.totalSolvedProblems}/${selectedSummary.totalProblemsPossible}`, cls: 'bg-slate-50 border-slate-200 text-slate-900' },
                      { label: 'Total Attempts', value: `${selectedSummary.totalAttempts} (${selectedSummary.totalExact} exact)`, cls: 'bg-slate-50 border-slate-200 text-slate-900' },
                      { label: 'Rounding Drift', value: String(selectedSummary.totalRoundingDrift), cls: 'bg-amber-50 border-amber-200 text-amber-900' },
                      { label: 'Conceptual Errors', value: String(selectedSummary.totalConceptualErrors), cls: 'bg-rose-50 border-rose-200 text-rose-900' },
                      { label: 'Checkpoint Errors', value: String(selectedSummary.totalCheckpointErrors), cls: 'bg-rose-50 border-rose-200 text-rose-900' },
                      { label: 'Live Events', value: `${selectedSummary.liveWins}W / ${selectedSummary.liveMisses}L`, cls: 'bg-slate-50 border-slate-200 text-slate-900' },
                      { label: 'Miss Penalties', value: formatCurrency(selectedSummary.livePenaltyCents, true), cls: 'bg-slate-50 border-slate-200 text-slate-900' },
                      { label: 'Active Time', value: formatDuration(selectedSummary.totalTimeSeconds), cls: 'bg-slate-50 border-slate-200 text-slate-900' },
                      { label: 'Checkpoints', value: `${selectedAccount.state.confirmedArtifacts.length}/5`, cls: 'bg-slate-50 border-slate-200 text-slate-900' },
                      { label: 'Logins', value: `${selectedAccount.loginCount ?? 0}`, cls: 'bg-slate-50 border-slate-200 text-slate-900' },
                    ].map((kpi) => (
                      <div key={kpi.label} className={`rounded-lg border p-2 ${kpi.cls}`}>
                        <div className="text-[10px] uppercase font-bold opacity-70">{kpi.label}</div>
                        <div className="font-black tabular-nums mt-0.5 truncate">{kpi.value}</div>
                      </div>
                    ))}
                  </div>
                </section>

                {/* 18-Skill Breakdown Table */}
                <section className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-2">
                  <h2 className="text-sm font-bold text-slate-900">
                    Per-Skill Performance Breakdown (All 18 Modules)
                  </h2>
                  <p className="text-[11px] text-slate-500">
                    Click any row with recorded errors to inspect the student’s exact recent wrong entries and diagnostic hints.
                  </p>
                  <div className="overflow-x-auto">
                    <table className="w-full text-[11px] border-collapse">
                      <thead>
                        <tr className="bg-slate-100 text-left text-slate-700">
                          <th className="p-2 border border-slate-200">Skill</th>
                          <th className="p-2 border border-slate-200 text-center">Stages (P1/P2/P3)</th>
                          <th className="p-2 border border-slate-200 text-right">Attempts</th>
                          <th className="p-2 border border-slate-200 text-right">Exact</th>
                          <th className="p-2 border border-slate-200 text-right">Accuracy</th>
                          <th className="p-2 border border-slate-200 text-right">1st-Try</th>
                          <th className="p-2 border border-slate-200 text-right">Drift</th>
                          <th className="p-2 border border-slate-200 text-right">Concept Err</th>
                          <th className="p-2 border border-slate-200 text-right">CP Err</th>
                          <th className="p-2 border border-slate-200 text-right">Time</th>
                          <th className="p-2 border border-slate-200 text-right">Log</th>
                        </tr>
                      </thead>
                      <tbody>
                        {ALL_MODULES.map((mod) => {
                          const p = normalizeModuleProgress(selectedAccount.state.moduleProgress[mod.id]);
                          const acc = p.attempts > 0 ? `${((p.exactMatches / p.attempts) * 100).toFixed(0)}%` : '—';
                          const isExpanded = expandedModuleId === mod.id;
                          return (
                            <React.Fragment key={mod.id}>
                              <tr className="hover:bg-slate-50">
                                <td className="p-2 border border-slate-200 font-medium text-slate-900">
                                  <span className="font-mono font-bold text-indigo-700 mr-1.5">{mod.code}</span>
                                  {mod.title}
                                </td>
                                <td className="p-2 border border-slate-200 text-center font-mono">
                                  {[0, 1, 2].map((i) => (
                                    <span
                                      key={i}
                                      className={`inline-block w-5 h-5 leading-5 rounded text-[10px] font-bold mx-0.5 ${
                                        p.solvedIndices.includes(i)
                                          ? 'bg-emerald-600 text-white'
                                          : 'bg-slate-200 text-slate-500'
                                      }`}
                                    >
                                      P{i + 1}
                                    </span>
                                  ))}
                                </td>
                                <td className="p-2 border border-slate-200 text-right tabular-nums">{p.attempts}</td>
                                <td className="p-2 border border-slate-200 text-right tabular-nums text-emerald-700 font-semibold">{p.exactMatches}</td>
                                <td className="p-2 border border-slate-200 text-right tabular-nums font-bold">{acc}</td>
                                <td className="p-2 border border-slate-200 text-right tabular-nums">{p.firstTrySolves}</td>
                                <td className="p-2 border border-slate-200 text-right tabular-nums text-amber-700">{p.roundingDriftHits}</td>
                                <td className="p-2 border border-slate-200 text-right tabular-nums text-rose-700">{p.conceptualErrors}</td>
                                <td className="p-2 border border-slate-200 text-right tabular-nums text-rose-700">{p.checkpointErrors}</td>
                                <td className="p-2 border border-slate-200 text-right tabular-nums">{formatDuration(p.timeSpentSeconds)}</td>
                                <td className="p-2 border border-slate-200 text-right">
                                  {p.errorHistory.length > 0 ? (
                                    <button
                                      type="button"
                                      onClick={() => setExpandedModuleId(isExpanded ? null : mod.id)}
                                      className="inline-flex items-center gap-0.5 text-indigo-600 font-bold cursor-pointer"
                                    >
                                      {p.errorHistory.length}
                                      {isExpanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                                    </button>
                                  ) : (
                                    <span className="text-slate-400">0</span>
                                  )}
                                </td>
                              </tr>
                              {isExpanded && p.errorHistory.length > 0 && (
                                <tr>
                                  <td colSpan={11} className="p-2.5 bg-slate-50 border border-slate-200">
                                    <div className="font-bold text-[10px] uppercase tracking-wider text-slate-600 mb-1.5">
                                      Recent Error History for {mod.code}
                                    </div>
                                    <div className="space-y-1">
                                      {p.errorHistory.map((err, idx) => (
                                        <div key={idx} className="flex flex-wrap items-center gap-2 bg-white border border-slate-200 rounded px-2 py-1 text-[11px]">
                                          <span className="text-slate-400 font-mono">
                                            {new Date(err.timestamp).toLocaleTimeString()}
                                          </span>
                                          <span className="font-mono font-bold text-slate-700">
                                            P{err.problemIndex + 1}
                                          </span>
                                          <span className={`px-1.5 py-0.5 rounded font-bold text-[10px] ${
                                            err.status === 'ROUNDING_DRIFT'
                                              ? 'bg-amber-100 text-amber-800'
                                              : 'bg-rose-100 text-rose-800'
                                          }`}>
                                            {err.status}
                                          </span>
                                          <span className="font-mono">Entered: <strong>{err.enteredValue || '(blank)'}</strong></span>
                                          {err.hint && <span className="text-slate-600 truncate max-w-md">— {err.hint}</span>}
                                        </div>
                                      ))}
                                    </div>
                                  </td>
                                </tr>
                              )}
                            </React.Fragment>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </section>

                {/* Live Simulation Events Breakdown */}
                <section className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-2">
                  <h2 className="text-sm font-bold text-slate-900">Live Simulation Decision Events</h2>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-100 text-left text-slate-700">
                          <th className="p-2 border border-slate-200">Event</th>
                          <th className="p-2 border border-slate-200">Status</th>
                          <th className="p-2 border border-slate-200 text-right">Attempts</th>
                          <th className="p-2 border border-slate-200 text-right">Wins</th>
                          <th className="p-2 border border-slate-200 text-right">Misses</th>
                          <th className="p-2 border border-slate-200 text-right">Total Penalties</th>
                        </tr>
                      </thead>
                      <tbody>
                        {allLiveEvents.map(({ tier, ev }) => {
                          const st = selectedAccount.state.liveEventStats?.[ev.id] ?? {
                            attempts: 0,
                            wins: 0,
                            misses: 0,
                            totalPenaltyCents: 0,
                          };
                          const done = selectedAccount.state.completedLiveEvents.includes(ev.id);
                          return (
                            <tr key={ev.id}>
                              <td className="p-2 border border-slate-200">
                                <span className="font-mono font-bold text-indigo-700 mr-1.5">{ev.id}</span>
                                <span className="text-slate-500 mr-1">(T{tier.id})</span>
                                {ev.title}
                              </td>
                              <td className="p-2 border border-slate-200">
                                {done ? (
                                  <span className="text-emerald-700 font-bold">Resolved</span>
                                ) : (
                                  <span className="text-slate-500">Pending</span>
                                )}
                              </td>
                              <td className="p-2 border border-slate-200 text-right tabular-nums">{st.attempts}</td>
                              <td className="p-2 border border-slate-200 text-right tabular-nums text-emerald-700">{st.wins}</td>
                              <td className="p-2 border border-slate-200 text-right tabular-nums text-rose-700">{st.misses}</td>
                              <td className="p-2 border border-slate-200 text-right tabular-nums">
                                {formatCurrency(st.totalPenaltyCents, true)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </section>
              </>
            )}
          </>
        )}

        {/* TAB 3: WORKED ANSWER KEY INSPECTOR */}
        {activeTab === 'answerKey' && (
          <section className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-3">
            <h2 className="text-sm font-bold text-slate-900">Seeded Worked Answer Key Inspector</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
              <div>
                <label className="text-[10px] uppercase font-bold text-slate-500">Account # / Student Code</label>
                <input
                  type="text"
                  value={inspectCode}
                  onChange={(e) => setInspectCode(e.target.value.toUpperCase())}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-mono uppercase"
                />
              </div>
              <div>
                <label className="text-[10px] uppercase font-bold text-slate-500">Curriculum Module</label>
                <select
                  value={inspectModuleId}
                  onChange={(e) => setInspectModuleId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white"
                >
                  {ALL_MODULES.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.code} — {m.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[10px] uppercase font-bold text-slate-500">Problem Stage</label>
                <select
                  value={inspectIndex}
                  onChange={(e) => setInspectIndex(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white"
                >
                  <option value={0}>P1 (Worked Pair)</option>
                  <option value={1}>P2 (Backward Fade)</option>
                  <option value={2}>P3 (Independent Paper Proof)</option>
                </select>
              </div>
            </div>

            <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 text-xs space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-mono font-bold text-indigo-800">Log Entry #{inspectedProblem.logEntryId}</span>
                <span className="font-mono text-slate-600">{inspectedProblem.teacherWorkedKey.formulaUsed}</span>
              </div>
              <p className="text-slate-800 font-medium">{inspectedProblem.prompt}</p>
              <ol className="list-decimal list-inside space-y-1 font-mono text-[11px] text-slate-700">
                {inspectedProblem.teacherWorkedKey.steps.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ol>
              <div className="flex flex-wrap gap-3 pt-2 border-t border-slate-200">
                {inspectedProblem.teacherWorkedKey.checkpointAnswer && (
                  <span className="px-2 py-1 rounded bg-amber-100 text-amber-900 font-bold">
                    Checkpoint: {inspectedProblem.teacherWorkedKey.checkpointAnswer}
                  </span>
                )}
                <span className="px-2 py-1 rounded bg-emerald-100 text-emerald-900 font-bold">
                  Exact Key: {inspectedProblem.teacherWorkedKey.finalAnswerFormatted}
                </span>
              </div>
            </div>
          </section>
        )}

        {/* TAB 4: JSON MATRIX & HASH VERIFIER */}
        {activeTab === 'jsonVerify' && (
          <>
            <section className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">Class Mastery Matrix (.json Drop-In)</h2>
                  <p className="text-xs text-slate-600">Select one or more student exported .json save files to verify progress and tamper-evident hashes.</p>
                </div>
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" /> Upload Student JSONs
                </button>
                <input ref={fileRef} type="file" multiple accept=".json,application/json" onChange={handleUploadSaves} className="hidden" />
              </div>

              {matrix.length > 0 && (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-100 text-left">
                        <th className="p-2 border border-slate-200">Code</th>
                        <th className="p-2 border border-slate-200">Tier</th>
                        <th className="p-2 border border-slate-200">MP</th>
                        <th className="p-2 border border-slate-200">Cash</th>
                        <th className="p-2 border border-slate-200">Artifacts</th>
                        <th className="p-2 border border-slate-200">SHA-256 Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {matrix.map((row, idx) => (
                        <tr key={`${row.fileName}-${idx}`}>
                          <td className="p-2 border border-slate-200 font-mono font-bold">{row.studentCode}</td>
                          <td className="p-2 border border-slate-200">Tier {row.tier}</td>
                          <td className="p-2 border border-slate-200 tabular-nums">{row.masteryPoints} MP</td>
                          <td className="p-2 border border-slate-200 tabular-nums">{formatCurrency(row.cashCents, true)}</td>
                          <td className="p-2 border border-slate-200">{row.artifactsCount}/5</td>
                          <td className="p-2 border border-slate-200">
                            {row.hashValid ? (
                              <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                                <CheckCircle2 className="w-3.5 h-3.5" /> VALID ({row.shortHash})
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-rose-700 font-bold">
                                <ShieldAlert className="w-3.5 h-3.5" /> TAMPERED
                              </span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-3">
              <h2 className="text-sm font-bold text-slate-900">Printed Checkpoint Dossier Hash Verifier</h2>
              <div className="grid grid-cols-2 md:grid-cols-6 gap-2 items-end text-xs">
                <input value={verifyCode} onChange={(e) => setVerifyCode(e.target.value)} placeholder="Code" className="rounded border border-slate-300 px-2 py-1.5 font-mono" />
                <input type="number" value={verifyTier} onChange={(e) => setVerifyTier(Number(e.target.value))} placeholder="Tier" className="rounded border border-slate-300 px-2 py-1.5" />
                <input type="number" value={verifyMp} onChange={(e) => setVerifyMp(Number(e.target.value))} placeholder="MP" className="rounded border border-slate-300 px-2 py-1.5" />
                <input type="number" value={verifyCash} onChange={(e) => setVerifyCash(Number(e.target.value))} placeholder="Cash Cents" className="rounded border border-slate-300 px-2 py-1.5" />
                <input type="number" value={verifyNw} onChange={(e) => setVerifyNw(Number(e.target.value))} placeholder="NW Cents" className="rounded border border-slate-300 px-2 py-1.5" />
                <button type="button" onClick={handleComputeHash} className="py-1.5 rounded bg-slate-900 text-white font-semibold cursor-pointer">
                  Compute Hash
                </button>
              </div>
              {verifyHashResult && (
                <div className="font-mono text-xs bg-emerald-50 border border-emerald-200 rounded p-2 text-emerald-900 break-all">
                  Expected Short: <strong>{shortHash(verifyHashResult)}</strong> | Full: {verifyHashResult}
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
};
