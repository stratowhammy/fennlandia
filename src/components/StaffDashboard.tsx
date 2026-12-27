import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  Coins,
  Download,
  FileSearch,
  FileText,
  Gavel,
  KeyRound,
  Landmark,
  LogOut,
  Map as MapIcon,
  Plus,
  RefreshCw,
  Settings,
  ShieldAlert,
  ShoppingBag,
  Trash2,
  UserPlus,
  Users,
  XCircle,
} from 'lucide-react';
import {
  ALL_CURRENCY_CODES,
  CURRENCY_META,
  apiAddClassAccounts,
  apiAdminOverview,
  apiCreateAuction,
  apiCreateClass,
  apiCreateStoreItem,
  apiCreateTeachers,
  apiDeleteAccount,
  apiDeleteStoreItem,
  apiGetAccountAnalytics,
  apiGetMarketOverview,
  apiGetPointRules,
  apiListClassAccounts,
  apiListClasses,
  apiListRedemptions,
  apiListStoreItems,
  apiListTeachers,
  apiResetAccountPassword,
  apiResolveRedemption,
  apiSetClassPolice,
  apiSetUserAppOverride,
  apiSettleAuction,
  apiUpdateClassApps,
  apiUpdatePointRules,
  apiUpdateStoreItem,
  apiUpdateStudentEcCaps,
  downloadAccountBackupJson,
  downloadAllSiteBackupJson,
  downloadAuthenticatedCsv,
  downloadClassBackupJson,
  downloadTeacherRosterBackupJson,
  formatMoney,
  type AppCatalogEntry,
  type AppId,
  type AuctionType,
  type ClassroomSummary,
  type CurrencyCode,
  type CurrencyRate,
  type EcAuction,
  type ManagedStudentRow,
  type PlatformUser,
  type PointRule,
  type PointTransaction,
  type StoreItem,
  type StoreRedemption,
  type TeacherSummaryRow,
} from '../api/client';
import { ALGEBRA2_SKILLS, type Algebra2State } from '../apps/algebra2/generators';
import type { Algebra2PlatformState } from '../apps/algebra2/suite/runtime.js';
import {
  ALL_CROSSROADS_SKILLS,
  CROSSROADS_SKILL_LABELS,
  computeNetWorth,
  fmtUsd,
  normalizeCrossroadsState,
} from '../apps/crossroads-simulator/engine';
import {
  CALCULUS1_UNITS,
  getChaptersByUnit,
} from '../apps/calculus1-course/chapters';
import {
  normalizeCalculus1State,
} from '../apps/calculus1-course/engine';
import type { Game24State } from '../apps/game24/deck';
import { ALL_MODULES } from '../curriculum';
import { formatCurrency } from '../math/decimalConfig';
import { computeAccountSummaryStats, formatDuration } from '../state/accounts';
import { normalizeModuleProgress, normalizeSimulatorState, type SimulatorState } from '../state/store';
import { TeacherPaperWorkPanel } from './TeacherPaperWorkPanel';
import { StaffBankingPanel } from './StaffBankingPanel';
import { WorldMapApp } from './WorldMapApp';
import { PoliceDashboard } from './PoliceDashboard';

import type { StaffTab } from '../utils/appRouter';

interface StaffDashboardProps {
  user: PlatformUser;
  apps: AppCatalogEntry[];
  activeTab?: StaffTab;
  onChangeTab?: (tab: StaffTab) => void;
  onOpenChangePassword: () => void;
  onOpenBankerConsole?: () => void;
  onLogout: () => void;
}

export const StaffDashboard: React.FC<StaffDashboardProps> = ({
  user,
  apps,
  activeTab: activeTabProp,
  onChangeTab,
  onOpenChangePassword,
  onOpenBankerConsole,
  onLogout,
}) => {
  const isAdmin = user.role === 'admin';
  const [internalTab, setInternalTab] = useState<StaffTab>('classes');
  const activeTab = activeTabProp ?? internalTab;
  const setActiveTab = (next: StaffTab) => {
    setInternalTab(next);
    onChangeTab?.(next);
  };
  const [toast, setToast] = useState<string | null>(null);

  // Classes & accounts
  const [classes, setClasses] = useState<ClassroomSummary[]>([]);
  const [selectedClassId, setSelectedClassId] = useState<string>('');
  const [classStudents, setClassStudents] = useState<ManagedStudentRow[]>([]);
  const [newClassName, setNewClassName] = useState('');
  const [newClassSize, setNewClassSize] = useState(5);
  const [newClassPrefix, setNewClassPrefix] = useState('');
  const [newClassSequential, setNewClassSequential] = useState(true);
  const [newClassApps, setNewClassApps] = useState<AppId[]>([
    'financial-algebra',
    'algebra2-practice',
    'game-24',
    'set-game',
    'crossroads-simulator',
    'calculus1-course',
  ]);
  const [addCount, setAddCount] = useState(1);

  // Auctions & EC Caps state
  const [auctions, setAuctions] = useState<EcAuction[]>([]);
  const [currencyRates, setCurrencyRates] = useState<CurrencyRate[]>([]);
  const [newAucType, setNewAucType] = useState<AuctionType>('formative');
  const [newAucCurrency, setNewAucCurrency] = useState<CurrencyCode>('phi');

  // Analytics
  const [analyticsAcctNum, setAnalyticsAcctNum] = useState('');
  const [analyticsData, setAnalyticsData] = useState<{
    user: PlatformUser;
    apps: Record<string, { state: Record<string, unknown>; updatedAt: string }>;
    transactions: PointTransaction[];
    redemptions: StoreRedemption[];
  } | null>(null);

  // Store
  const [storeItems, setStoreItems] = useState<StoreItem[]>([]);
  const [redemptions, setRedemptions] = useState<StoreRedemption[]>([]);
  const [itemTitle, setItemTitle] = useState('');
  const [itemDesc, setItemDesc] = useState('');
  const [itemCost, setItemCost] = useState(50);
  const [itemStock, setItemStock] = useState('');

  // Worked Answer Key Inspector
  const [inspectCode, setInspectCode] = useState('FA26-P1-07');
  const [inspectModuleId, setInspectModuleId] = useState('T2-M1');
  const [inspectIndex, setInspectIndex] = useState(2);

  // Admin-only
  const [adminOverview, setAdminOverview] = useState<{
    teachers: number;
    students: number;
    classes: number;
    totalPointsAwarded: number;
    totalRedemptions: number;
  } | null>(null);
  const [teachers, setTeachers] = useState<TeacherSummaryRow[]>([]);
  const [newTeacherCount, setNewTeacherCount] = useState(1);
  const [pointRules, setPointRules] = useState<PointRule[]>([]);
  const [editedPoints, setEditedPoints] = useState<Record<string, number>>({});
  const [exportIncludePdfs, setExportIncludePdfs] = useState(true);
  const [exportTargetAccount, setExportTargetAccount] = useState('');
  const [exportTargetTeacher, setExportTargetTeacher] = useState('');
  const [exportTargetClass, setExportTargetClass] = useState('');

  const flash = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 4500);
  };

  const loadClasses = async (pickId?: string) => {
    const res = await apiListClasses();
    setClasses(res.classes);
    const chosen = pickId || selectedClassId || res.classes[0]?.id || '';
    if (chosen) {
      setSelectedClassId(chosen);
      const acctRes = await apiListClassAccounts(chosen);
      setClassStudents(acctRes.accounts);
      if (!analyticsAcctNum && acctRes.accounts[0]) {
        setAnalyticsAcctNum(acctRes.accounts[0].accountNumber);
      }
    } else {
      setClassStudents([]);
    }
  };

  const loadStore = async () => {
    const [iRes, rRes] = await Promise.all([apiListStoreItems(), apiListRedemptions()]);
    setStoreItems(iRes.items);
    setRedemptions(rRes.redemptions);
  };

  const loadAuctions = async () => {
    const mRes = await apiGetMarketOverview();
    setAuctions(mRes.auctions);
    setCurrencyRates(mRes.rates ?? []);
  };

  const loadAdmin = async () => {
    if (!isAdmin) return;
    const [ov, tRes, prRes] = await Promise.all([
      apiAdminOverview(),
      apiListTeachers(),
      apiGetPointRules(),
    ]);
    setAdminOverview(ov);
    setTeachers(tRes.teachers);
    setPointRules(prRes.rules);
    const map: Record<string, number> = {};
    for (const r of prRes.rules) map[r.rule_key] = r.points;
    setEditedPoints(map);
  };

  useEffect(() => {
    loadClasses().catch((e) => flash(e.message));
    loadStore().catch(() => {});
    loadAuctions().catch(() => {});
    if (isAdmin) loadAdmin().catch(() => {});
  }, []);

  const selectedClass = useMemo(
    () => classes.find((c) => c.id === selectedClassId) ?? null,
    [classes, selectedClassId]
  );

  const inspectedProblem = useMemo(() => {
    const mod = ALL_MODULES.find((m) => m.id === inspectModuleId) ?? ALL_MODULES[0];
    return mod.generateProblem(inspectCode || '100001', inspectIndex);
  }, [inspectCode, inspectModuleId, inspectIndex]);

  const handleSelectClass = async (id: string) => {
    setSelectedClassId(id);
    const res = await apiListClassAccounts(id);
    setClassStudents(res.accounts);
  };

  const handleCreateClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newClassName.trim()) return;
    try {
      const res = await apiCreateClass({
        name: newClassName.trim(),
        classSize: newClassSize,
        prefix: newClassPrefix,
        sequential: newClassSequential,
        enabledApps: newClassApps,
      });
      setNewClassName('');
      flash(`Created "${res.class.name}" with ${res.createdAccounts.length} student accounts. Download the CSV list to save passwords offline.`);
      await loadClasses(res.class.id);
    } catch (err) {
      flash((err as Error).message);
    }
  };

  const handleToggleClassApp = async (appId: AppId) => {
    if (!selectedClass) return;
    const has = selectedClass.enabledApps.includes(appId);
    const next = has
      ? selectedClass.enabledApps.filter((a) => a !== appId)
      : [...selectedClass.enabledApps, appId];
    await apiUpdateClassApps(selectedClass.id, next);
    flash(`Updated class apps for "${selectedClass.name}".`);
    await loadClasses(selectedClass.id);
  };

  const handleAddAccounts = async () => {
    if (!selectedClass) return;
    const res = await apiAddClassAccounts(selectedClass.id, {
      count: addCount,
      prefix: newClassPrefix,
      sequential: newClassSequential,
    });
    flash(`Added ${res.createdAccounts.length} account(s) to "${selectedClass.name}".`);
    await loadClasses(selectedClass.id);
  };

  const handleUserAppOverride = async (accountNumber: string, appId: AppId, value: string) => {
    const enabled = value === 'inherit' ? null : value === 'on';
    await apiSetUserAppOverride(accountNumber, appId, enabled);
    await loadClasses(selectedClassId);
    flash(`Updated app access for account #${accountNumber}.`);
  };

  const handleResetPassword = async (accountNumber: string) => {
    const res = await apiResetAccountPassword(accountNumber);
    flash(`Password reset for #${accountNumber} → ${res.newPassword}`);
    await loadClasses(selectedClassId);
  };

  const handleDeleteAccount = async (accountNumber: string) => {
    await apiDeleteAccount(accountNumber);
    flash(`Deleted account #${accountNumber}.`);
    await loadClasses(selectedClassId);
  };

  const handleOpenAnalytics = async (accountNumber: string) => {
    setAnalyticsAcctNum(accountNumber);
    setActiveTab('analytics');
    try {
      const res = await apiGetAccountAnalytics(accountNumber);
      setAnalyticsData(res);
    } catch (err) {
      flash((err as Error).message);
    }
  };

  const handleCreateItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemTitle.trim()) return;
    try {
      await apiCreateStoreItem({
        title: itemTitle.trim(),
        description: itemDesc.trim(),
        costPoints: itemCost,
        stock: itemStock.trim() === '' ? null : Number(itemStock),
      });
      setItemTitle('');
      setItemDesc('');
      setItemCost(50);
      setItemStock('');
      flash('Added new reward to your Classroom Store.');
      await loadStore();
    } catch (err) {
      flash((err as Error).message);
    }
  };

  const handleToggleItemActive = async (item: StoreItem) => {
    await apiUpdateStoreItem(item.id, { active: item.active !== 1 });
    await loadStore();
  };

  const handleDeleteItem = async (itemId: string) => {
    await apiDeleteStoreItem(itemId);
    await loadStore();
  };

  const handleResolveRedemption = async (id: string, status: 'fulfilled' | 'cancelled') => {
    await apiResolveRedemption(id, status);
    flash(status === 'fulfilled' ? 'Marked redemption as fulfilled.' : 'Cancelled redemption and refunded points.');
    await loadStore();
  };

  const handleGenerateTeachers = async () => {
    const res = await apiCreateTeachers(newTeacherCount, '8');
    flash(`Generated ${res.created.length} teacher account(s): ${res.created.map((c) => `${c.accountNumber}/${c.password}`).join(', ')}`);
    await loadAdmin();
  };

  const handleSavePointRules = async () => {
    const payload = Object.entries(editedPoints).map(([rule_key, points]) => ({ rule_key, points }));
    await apiUpdatePointRules(payload);
    flash('Saved point values across all apps.');
    await loadAdmin();
  };

  const faState = useMemo(() => {
    const raw = analyticsData?.apps['financial-algebra']?.state as SimulatorState | undefined;
    return raw ? normalizeSimulatorState(raw) : null;
  }, [analyticsData]);

  const faSummary = useMemo(() => (faState ? computeAccountSummaryStats(faState) : null), [faState]);
  const a2State = (analyticsData?.apps['algebra2-practice']?.state as (Algebra2State & Algebra2PlatformState) | undefined) ?? null;
  const g24State = (analyticsData?.apps['game-24']?.state as Game24State | undefined) ?? null;
  const crState = useMemo(() => {
    const raw = analyticsData?.apps['crossroads-simulator']?.state;
    if (!raw || !analyticsData) return null;
    return normalizeCrossroadsState(raw, analyticsData.user.accountNumber);
  }, [analyticsData]);
  const calc1State = useMemo(() => {
    const raw = analyticsData?.apps['calculus1-course']?.state;
    if (!raw) return null;
    return normalizeCalculus1State(raw);
  }, [analyticsData]);

  return (
    <div className="min-h-screen bg-slate-100 overflow-x-hidden">
      <header className="bg-slate-900 text-white px-4 py-3 md:sticky md:top-0 z-30">
        <div className="max-w-[1366px] mx-auto space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-indigo-500 flex items-center justify-center font-black text-xs">
                {isAdmin ? 'ADM' : 'TCH'}
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-sm">
                    {isAdmin ? 'Admin Platform Console' : 'Teacher Classroom Dashboard'}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-[11px] font-mono text-emerald-300">
                    #{user.accountNumber}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-indigo-600/40 text-indigo-200 text-[10px] font-bold uppercase">
                    {user.role}
                  </span>
                </div>
                <div className="text-[11px] text-slate-400">
                  Private Classroom Accounts • No Student Names Stored
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  loadClasses().catch(() => {});
                  loadStore().catch(() => {});
                  if (isAdmin) loadAdmin().catch(() => {});
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Refresh
              </button>
              <button
                type="button"
                onClick={onOpenChangePassword}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5 text-amber-300" /> Password
              </button>
              <button
                type="button"
                onClick={onLogout}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-200 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" /> Sign Out
              </button>
            </div>
          </div>

          <nav className="flex items-center gap-1 overflow-x-auto pt-1 border-t border-slate-800">
            {[
              { id: 'classes' as const, label: 'Classes & Accounts', icon: Users },
              { id: 'analytics' as const, label: 'Student Progress', icon: BarChart3 },
              { id: 'paperwork' as const, label: 'Paper Work', icon: FileText },
              { id: 'store' as const, label: 'Classroom Store', icon: ShoppingBag },
              { id: 'auctions' as const, label: 'Extra Credit Auctions', icon: Gavel },
              { id: 'banking' as const, label: 'Banks & Market Sim', icon: Landmark },
              { id: 'worldmap' as const, label: 'World Map Editor', icon: MapIcon },
              { id: 'police' as const, label: 'Police & Enforcement', icon: ShieldAlert },
              { id: 'answerKeys' as const, label: 'Answer Keys', icon: FileSearch },
              ...(isAdmin ? [{ id: 'admin' as const, label: 'Admin Settings', icon: Settings }] : []),
            ].map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap cursor-pointer ${
                  activeTab === id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            ))}
          </nav>
        </div>
      </header>

      {toast && (
        <div className="fixed bottom-4 right-4 z-50 bg-slate-900 text-emerald-300 text-xs font-mono px-4 py-2.5 rounded-lg shadow-lg border border-emerald-500/40 max-w-md">
          {toast}
        </div>
      )}

      <main className="max-w-[1366px] mx-auto p-4 space-y-4">
        {/* TAB 1: CLASSES & ACCOUNTS */}
        {activeTab === 'classes' && (
          <>
            {/* Create Class & Batch Generate Accounts */}
            <section className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-3">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <UserPlus className="w-4 h-4 text-indigo-600" />
                Create a Class & Student Accounts
              </h2>
              <form onSubmit={handleCreateClass} className="grid grid-cols-1 md:grid-cols-6 gap-2.5 items-end bg-slate-50 border border-slate-200 rounded-lg p-3">
                <div className="md:col-span-2">
                  <label className="block text-[10px] uppercase font-bold text-slate-600 mb-1">Class Name</label>
                  <input
                    type="text"
                    placeholder="e.g., Period 3 — Algebra 2"
                    value={newClassName}
                    onChange={(e) => setNewClassName(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase font-bold text-slate-600 mb-1">Class Size (Accounts)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={newClassSize}
                    onChange={(e) => setNewClassSize(Math.max(0, Math.min(100, Number(e.target.value) || 0)))}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[10px] uppercase font-bold text-slate-600 mb-1">Starting Digits (Optional)</label>
                  <input
                    type="text"
                    placeholder="e.g., 2603"
                    value={newClassPrefix}
                    onChange={(e) => setNewClassPrefix(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-mono"
                  />
                </div>
                <div className="flex items-center py-2">
                  <label className="inline-flex items-center gap-1.5 text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newClassSequential}
                      onChange={(e) => setNewClassSequential(e.target.checked)}
                      className="rounded border-slate-300 text-indigo-600"
                    />
                    Number in order
                  </label>
                </div>
                <button
                  type="submit"
                  className="py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer inline-flex items-center justify-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" /> Create Class
                </button>
                <div className="md:col-span-6 flex flex-wrap items-center gap-3 pt-1 border-t border-slate-200 text-xs">
                  <span className="font-bold text-slate-600">Starting Enabled Apps:</span>
                  {apps.map((a) => (
                    <label key={a.id} className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newClassApps.includes(a.id)}
                        onChange={(e) =>
                          setNewClassApps((prev) =>
                            e.target.checked ? [...prev, a.id] : prev.filter((id) => id !== a.id)
                          )
                        }
                      />
                      {a.shortName}
                    </label>
                  ))}
                </div>
              </form>
            </section>

            {/* Class Selector, Batch App Toggles & Student Roster */}
            <section className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <label className="text-xs font-bold text-slate-700">Active Class:</label>
                  <select
                    value={selectedClassId}
                    onChange={(e) => handleSelectClass(e.target.value)}
                    className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-semibold"
                  >
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} ({c.studentCount} students){c.archived ? ' [Archived]' : ''}
                      </option>
                    ))}
                  </select>
                </div>

                {selectedClass && (
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        min={1}
                        max={50}
                        value={addCount}
                        onChange={(e) => setAddCount(Math.max(1, Math.min(50, Number(e.target.value) || 1)))}
                        className="w-16 rounded-lg border border-slate-300 px-2 py-1 text-xs font-mono"
                      />
                      <button
                        type="button"
                        onClick={handleAddAccounts}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                      >
                        + Add Accounts
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        downloadAuthenticatedCsv(
                          `/api/classes/${encodeURIComponent(selectedClass.id)}/accounts.csv`,
                          `class-${selectedClass.id}-accounts-key.csv`
                        ).catch((e) => flash(e.message))
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" /> Account List (CSV)
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        downloadClassBackupJson(selectedClass.id, exportIncludePdfs)
                          .then(() => flash(`Downloaded full backup for ${selectedClass.name}.`))
                          .catch((e) => flash(e.message))
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" /> Class Backup (JSON)
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        downloadTeacherRosterBackupJson(undefined, exportIncludePdfs)
                          .then(() => flash('Downloaded full backup for your entire student roster.'))
                          .catch((e) => flash(e.message))
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" /> Entire Roster (JSON)
                    </button>
                  </div>
                )}
              </div>

              {/* Batch App Toggles for Entire Class */}
              {selectedClass && (
                <div className="bg-indigo-50 border border-indigo-200 rounded-lg p-3 flex flex-wrap items-center gap-3">
                  <span className="text-xs font-bold text-indigo-900">Apps Enabled for This Class:</span>
                  {apps.map((a) => {
                    const enabled = selectedClass.enabledApps.includes(a.id);
                    return (
                      <button
                        key={a.id}
                        type="button"
                        onClick={() => handleToggleClassApp(a.id)}
                        className={`px-3 py-1 rounded-full text-xs font-bold border transition cursor-pointer ${
                          enabled
                            ? 'bg-emerald-600 text-white border-emerald-600'
                            : 'bg-white text-slate-500 border-slate-300'
                        }`}
                      >
                        {a.shortName}: {enabled ? 'ON' : 'OFF'}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* Class Police Officer Assignment */}
              {selectedClass && (
                <div className="bg-rose-50 border border-rose-200 rounded-lg p-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs text-rose-900">
                    <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
                    <div>
                      <span className="font-bold">Class Police Officer: </span>
                      <span className="text-rose-800">
                        Defaults to the class teacher. You can assign any student to receive incident flags and freeze accounts (up to 3 days).
                      </span>
                    </div>
                  </div>
                  <select
                    value={selectedClass.policeAccountNumber ?? selectedClass.teacherAccountNumber}
                    onChange={async (e) => {
                      const nextAcct = e.target.value;
                      try {
                        await apiSetClassPolice(selectedClass.id, nextAcct);
                        await loadClasses(selectedClass.id);
                        flash(
                          nextAcct === selectedClass.teacherAccountNumber
                            ? `Assigned Teacher #${nextAcct} as Police Officer.`
                            : `Assigned Student #${nextAcct} as Police Officer.`
                        );
                      } catch (err) {
                        flash(err instanceof Error ? err.message : 'Could not update Police Officer.');
                      }
                    }}
                    className="rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900"
                  >
                    <option value={selectedClass.teacherAccountNumber}>
                      Teacher #{selectedClass.teacherAccountNumber} (Default)
                    </option>
                    {classStudents.map((st) => (
                      <option key={st.accountNumber} value={st.accountNumber}>
                        Student #{st.accountNumber}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Student Table with Per-Student App Overrides */}
              <div className="overflow-x-auto">
                {classStudents.length === 0 ? (
                  <div className="rounded-lg border border-dashed border-slate-300 p-6 text-center text-xs text-slate-500">
                    No student accounts in this class yet. Use “+ Add Accounts” above to generate them.
                  </div>
                ) : (
                  <table className="w-full text-[11px] border-collapse">
                    <thead>
                      <tr className="bg-slate-100 text-left text-slate-700">
                        <th className="p-2 border border-slate-200">Account #</th>
                        <th className="p-2 border border-slate-200">Initial PW / Status</th>
                        <th className="p-2 border border-slate-200 text-right">Points</th>
                        {apps.map((a) => (
                          <th key={a.id} className="p-2 border border-slate-200 text-center">
                            {a.shortName}
                          </th>
                        ))}
                        <th className="p-2 border border-slate-200 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {classStudents.map((st) => (
                        <tr key={st.accountNumber} className="hover:bg-slate-50">
                          <td className="p-2 border border-slate-200 font-mono font-bold text-slate-900">
                            <span className="inline-flex items-center gap-1.5">
                              {st.accountNumber}
                              {selectedClass?.policeAccountNumber === st.accountNumber && (
                                <span className="px-1.5 py-0.5 rounded bg-rose-100 border border-rose-300 text-rose-800 text-[9px] font-sans font-bold uppercase">
                                  Police
                                </span>
                              )}
                            </span>
                          </td>
                          <td className="p-2 border border-slate-200 font-mono">
                            {st.passwordChanged ? (
                              <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-sans font-bold">
                                Changed
                              </span>
                            ) : (
                              <span className="text-indigo-800">{st.initialPassword}</span>
                            )}
                          </td>
                          <td className="p-2 border border-slate-200 text-right font-bold text-amber-700 tabular-nums">
                            {st.platformPoints}
                          </td>
                          {apps.map((a) => {
                            const ov = st.appOverrides[a.id];
                            const val = ov === undefined ? 'inherit' : ov ? 'on' : 'off';
                            return (
                              <td key={a.id} className="p-1.5 border border-slate-200 text-center">
                                <select
                                  value={val}
                                  onChange={(e) => handleUserAppOverride(st.accountNumber, a.id, e.target.value)}
                                  className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                                    val === 'on'
                                      ? 'bg-emerald-50 border-emerald-400 text-emerald-800'
                                      : val === 'off'
                                        ? 'bg-rose-50 border-rose-400 text-rose-800'
                                        : 'bg-white border-slate-300 text-slate-600'
                                  }`}
                                >
                                  <option value="inherit">
                                    Class Default ({st.classApps.includes(a.id) ? 'ON' : 'OFF'})
                                  </option>
                                  <option value="on">Always On</option>
                                  <option value="off">Always Off</option>
                                </select>
                              </td>
                            );
                          })}
                          <td className="p-2 border border-slate-200 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleOpenAnalytics(st.accountNumber)}
                                className="px-2 py-1 rounded bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-semibold cursor-pointer"
                              >
                                Progress
                              </button>
                              <button
                                type="button"
                                title="Download complete backup for this student (JSON)"
                                onClick={() =>
                                  downloadAccountBackupJson(st.accountNumber, exportIncludePdfs)
                                    .then(() => flash(`Downloaded backup for account #${st.accountNumber}.`))
                                    .catch((e) => flash(e.message))
                                }
                                className="px-2 py-1 rounded border border-sky-300 bg-sky-50 hover:bg-sky-100 text-sky-800 text-[10px] font-semibold cursor-pointer"
                              >
                                JSON
                              </button>
                              <button
                                type="button"
                                onClick={() => handleResetPassword(st.accountNumber)}
                                className="px-2 py-1 rounded border border-slate-300 hover:bg-slate-100 text-[10px] font-semibold cursor-pointer"
                              >
                                Reset PW
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteAccount(st.accountNumber)}
                                className="p-1 rounded border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
              <p className="text-[11px] text-slate-500">
                The downloaded spreadsheet includes a blank column so you can match account numbers to student names safely on your own computer.
              </p>
            </section>
          </>
        )}

        {/* TAB 2: MULTI-APP STUDENT ANALYTICS */}
        {activeTab === 'analytics' && (
          <section className="space-y-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <label className="text-xs font-bold text-slate-700">Student Account #:</label>
                <select
                  value={analyticsAcctNum}
                  onChange={(e) => {
                    if (e.target.value) void handleOpenAnalytics(e.target.value);
                  }}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-mono font-bold"
                >
                  <option value="">Select a student...</option>
                  {classStudents.map((s) => (
                    <option key={s.accountNumber} value={s.accountNumber}>
                      #{s.accountNumber} ({s.platformPoints} pts)
                    </option>
                  ))}
                </select>
              </div>
              {analyticsData && (
                <div className="inline-flex items-center gap-2 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1 text-xs font-bold text-amber-900">
                  <Coins className="w-4 h-4 text-amber-500" />
                  {analyticsData.user.platformPoints} Platform Points • {analyticsData.user.loginCount} Logins
                </div>
              )}
            </div>

            {!analyticsData ? (
              <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-xs text-slate-500">
                Select a student account from the Classes & Accounts tab (click “Progress”) to view their work across all apps.
              </div>
            ) : (
              <>
                {/* App 1: Financial Algebra */}
                <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-2">
                  <h3 className="text-sm font-bold text-slate-900">1. Financial Algebra Simulator</h3>
                  {!faState || !faSummary ? (
                    <p className="text-xs text-slate-500">No activity recorded yet.</p>
                  ) : (
                    <>
                      <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 text-xs">
                        <div className="bg-indigo-50 border border-indigo-200 rounded p-2"><strong>Tier {faState.currentTier}</strong> • {faState.masteryPoints} MP</div>
                        <div className="bg-emerald-50 border border-emerald-200 rounded p-2">Cash: <strong>{formatCurrency(faState.cashCents, true)}</strong></div>
                        <div className="bg-slate-50 border border-slate-200 rounded p-2">Accuracy: <strong>{faSummary.accuracyPct}%</strong></div>
                        <div className="bg-slate-50 border border-slate-200 rounded p-2">1st-Try: <strong>{faSummary.firstTryPct}%</strong></div>
                        <div className="bg-amber-50 border border-amber-200 rounded p-2">Drift: <strong>{faSummary.totalRoundingDrift}</strong></div>
                        <div className="bg-rose-50 border border-rose-200 rounded p-2">Errors: <strong>{faSummary.totalConceptualErrors}</strong></div>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-[11px] border-collapse">
                          <thead>
                            <tr className="bg-slate-100 text-left">
                              <th className="p-1.5 border border-slate-200">Skill</th>
                              <th className="p-1.5 border border-slate-200">Cleared</th>
                              <th className="p-1.5 border border-slate-200 text-right">Attempts</th>
                              <th className="p-1.5 border border-slate-200 text-right">Exact</th>
                              <th className="p-1.5 border border-slate-200 text-right">Drift</th>
                              <th className="p-1.5 border border-slate-200 text-right">Errors</th>
                              <th className="p-1.5 border border-slate-200 text-right">Time</th>
                            </tr>
                          </thead>
                          <tbody>
                            {ALL_MODULES.map((m) => {
                              const p = normalizeModuleProgress(faState.moduleProgress[m.id]);
                              return (
                                <tr key={m.id}>
                                  <td className="p-1.5 border border-slate-200"><strong className="font-mono">{m.code}</strong> {m.title}</td>
                                  <td className="p-1.5 border border-slate-200">{p.solvedIndices.length}/3</td>
                                  <td className="p-1.5 border border-slate-200 text-right">{p.attempts}</td>
                                  <td className="p-1.5 border border-slate-200 text-right text-emerald-700">{p.exactMatches}</td>
                                  <td className="p-1.5 border border-slate-200 text-right text-amber-700">{p.roundingDriftHits}</td>
                                  <td className="p-1.5 border border-slate-200 text-right text-rose-700">{p.conceptualErrors + p.checkpointErrors}</td>
                                  <td className="p-1.5 border border-slate-200 text-right">{formatDuration(p.timeSpentSeconds)}</td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </>
                  )}
                </div>

                {/* App 2 & 3 Side-by-side */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-2">
                    <h3 className="text-sm font-bold text-slate-900">2. Algebra 2 Practice &amp; Test Prep</h3>
                    {!a2State ? (
                      <p className="text-xs text-slate-500">No activity recorded yet.</p>
                    ) : Array.isArray(a2State.moduleSummaries) && a2State.moduleSummaries.length > 0 ? (
                      <>
                        <div className="text-xs text-slate-700 flex flex-wrap gap-x-2 gap-y-1">
                          <span>Solved: <strong>{a2State.practiceSolved ?? a2State.totalSolved}</strong></span>
                          <span>• Points: <strong>α{a2State.points ?? 0}</strong></span>
                          <span>• Certificates: <strong>{a2State.certificates ?? 0} / 12</strong></span>
                          <span>• Cups: <strong>🥇 {a2State.gold ?? 0} · 🥈 {a2State.silver ?? 0} · 🥉 {a2State.bronze ?? 0}</strong></span>
                        </div>
                        <table className="w-full text-[11px] border-collapse">
                          <thead>
                            <tr className="bg-slate-100 text-left">
                              <th className="p-1.5 border border-slate-200">Module</th>
                              <th className="p-1.5 border border-slate-200 text-right">Practice</th>
                              <th className="p-1.5 border border-slate-200 text-right">Diag</th>
                              <th className="p-1.5 border border-slate-200 text-right">Test A</th>
                              <th className="p-1.5 border border-slate-200 text-right">Test B</th>
                              <th className="p-1.5 border border-slate-200 text-right">Certs</th>
                            </tr>
                          </thead>
                          <tbody>
                            {a2State.moduleSummaries.map((mod) => (
                              <tr key={mod.id}>
                                <td className="p-1.5 border border-slate-200 font-medium">
                                  M{mod.number}: {mod.shortTitle}
                                </td>
                                <td className="p-1.5 border border-slate-200 text-right text-emerald-700 font-bold">
                                  {mod.practiceSolved}/{mod.practiceTotal}
                                </td>
                                <td className="p-1.5 border border-slate-200 text-right">
                                  {mod.bestDiag ? `${mod.bestDiag.score}/${mod.bestDiag.total}` : '—'}
                                </td>
                                <td className="p-1.5 border border-slate-200 text-right">
                                  {mod.bestTestA ? `${mod.bestTestA.score}/${mod.bestTestA.total}` : '—'}
                                </td>
                                <td className="p-1.5 border border-slate-200 text-right">
                                  {mod.bestTestB ? `${mod.bestTestB.score}/${mod.bestTestB.total}` : '—'}
                                </td>
                                <td className="p-1.5 border border-slate-200 text-right">
                                  {mod.certificates}/3
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </>
                    ) : (
                      <>
                        <div className="text-xs text-slate-700">
                          Solved: <strong>{a2State.totalSolved}</strong> / {a2State.totalAttempts} attempts • Best Streak: <strong>{a2State.bestStreak ?? 0}</strong>
                        </div>
                        <table className="w-full text-[11px] border-collapse">
                          <thead>
                            <tr className="bg-slate-100 text-left">
                              <th className="p-1.5 border border-slate-200">Skill Track</th>
                              <th className="p-1.5 border border-slate-200 text-right">Correct</th>
                              <th className="p-1.5 border border-slate-200 text-right">Attempts</th>
                              <th className="p-1.5 border border-slate-200 text-right">Best Streak</th>
                            </tr>
                          </thead>
                          <tbody>
                            {ALGEBRA2_SKILLS.map((sk) => {
                              const st = a2State.skills?.[sk.id] ?? { correct: 0, attempts: 0, bestStreak: 0 };
                              return (
                                <tr key={sk.id}>
                                  <td className="p-1.5 border border-slate-200 font-medium">{sk.shortLabel}</td>
                                  <td className="p-1.5 border border-slate-200 text-right text-emerald-700 font-bold">{st.correct}</td>
                                  <td className="p-1.5 border border-slate-200 text-right">{st.attempts}</td>
                                  <td className="p-1.5 border border-slate-200 text-right">{st.bestStreak}</td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </>
                    )}
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-2">
                    <h3 className="text-sm font-bold text-slate-900">3. 24 Game</h3>
                    {!g24State ? (
                      <p className="text-xs text-slate-500">No activity recorded yet.</p>
                    ) : (
                      <>
                        <div className="text-xs text-slate-700">
                          Solved: <strong>{g24State.totalSolved}</strong> / {g24State.totalAttempts} • Best Streak: <strong>{g24State.bestStreak}</strong> • Avg Time:{' '}
                          <strong>{g24State.totalSolved > 0 ? `${Math.round(g24State.totalSolveSeconds / g24State.totalSolved)}s` : '—'}</strong>
                        </div>
                        <table className="w-full text-[11px] border-collapse">
                          <thead>
                            <tr className="bg-slate-100 text-left">
                              <th className="p-1.5 border border-slate-200">Difficulty</th>
                              <th className="p-1.5 border border-slate-200 text-right">Solved</th>
                              <th className="p-1.5 border border-slate-200 text-right">Attempts</th>
                            </tr>
                          </thead>
                          <tbody>
                            {(['easy', 'medium', 'hard'] as const).map((d) => (
                              <tr key={d}>
                                <td className="p-1.5 border border-slate-200 capitalize font-medium">{d}</td>
                                <td className="p-1.5 border border-slate-200 text-right text-emerald-700 font-bold">{g24State.byDifficulty?.[d]?.solved ?? 0}</td>
                                <td className="p-1.5 border border-slate-200 text-right">{g24State.byDifficulty?.[d]?.attempts ?? 0}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </>
                    )}
                  </div>
                </div>

                {/* 4. Crossroads Financial Simulator */}
                <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-slate-900">4. Crossroads Financial Simulator</h3>
                    {crState && (
                      <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                        Story: {crState.persona} • Age {crState.age}
                      </span>
                    )}
                  </div>
                  {!crState ? (
                    <p className="text-xs text-slate-500">Not started yet.</p>
                  ) : (
                    <>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                        <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-2.5">
                          <div className="text-emerald-800 text-[10px] font-bold uppercase">Chapters Completed</div>
                          <div className="text-base font-black text-emerald-950 font-mono mt-0.5">
                            {crState.completedChapters.length} / 12
                          </div>
                        </div>
                        <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5">
                          <div className="text-slate-500 text-[10px] font-bold uppercase">Net Worth</div>
                          <div className="text-base font-black text-slate-900 font-mono mt-0.5">
                            {fmtUsd(computeNetWorth(crState))}
                          </div>
                        </div>
                        <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5">
                          <div className="text-slate-500 text-[10px] font-bold uppercase">Credit Score</div>
                          <div className="text-base font-black text-slate-900 font-mono mt-0.5">
                            {crState.creditScore}
                          </div>
                        </div>
                        <div className="bg-blue-50 border border-blue-200 rounded-lg p-2.5">
                          <div className="text-blue-800 text-[10px] font-bold uppercase">Resilience Score</div>
                          <div className="text-base font-black text-blue-950 font-mono mt-0.5">
                            {crState.cfpbScore} / 100
                          </div>
                        </div>
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full text-[11px] border-collapse">
                          <thead>
                            <tr className="bg-slate-100 text-left">
                              <th className="p-1.5 border border-slate-200">Skill Area</th>
                              <th className="p-1.5 border border-slate-200 text-right">Accuracy</th>
                              <th className="p-1.5 border border-slate-200 text-right">Spiral Depth</th>
                              <th className="p-1.5 border border-slate-200">Most Frequent Mistake</th>
                            </tr>
                          </thead>
                          <tbody>
                            {ALL_CROSSROADS_SKILLS.map((sk) => {
                              const st = crState.skillStats[sk];
                              const topMistakeEntry = Object.entries(st.mistakes ?? {}).sort((a, b) => b[1] - a[1])[0];
                              const topMistake = topMistakeEntry
                                ? `${topMistakeEntry[0].replace(/-/g, ' ')} (${topMistakeEntry[1]})`
                                : 'None';
                              return (
                                <tr key={sk}>
                                  <td className="p-1.5 border border-slate-200 font-medium text-slate-800">
                                    {CROSSROADS_SKILL_LABELS[sk]}
                                  </td>
                                  <td className="p-1.5 border border-slate-200 text-right font-mono">
                                    {st.attempts > 0 ? `${st.optimal} / ${st.attempts}` : '—'}
                                  </td>
                                  <td className="p-1.5 border border-slate-200 text-right font-mono">
                                    {st.spiralDepth}
                                  </td>
                                  <td className="p-1.5 border border-slate-200 text-slate-600 capitalize">
                                    {topMistake}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>

                      {crState.decisionLog.length > 0 && (
                        <details className="bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs">
                          <summary className="font-bold text-slate-800 cursor-pointer">
                            Recent Decision Trail ({crState.decisionLog.length} total)
                          </summary>
                          <div className="mt-2 space-y-1.5 max-h-48 overflow-y-auto">
                            {[...crState.decisionLog].slice(-10).reverse().map((entry, idx) => (
                              <div key={idx} className="bg-white border border-slate-200 rounded p-2 flex flex-wrap items-center justify-between gap-2">
                                <div>
                                  <span className="font-bold text-slate-900">Ch {entry.chapterId}:</span>{' '}
                                  <span className="text-slate-700">{entry.choiceLabel}</span>
                                </div>
                                <div className="flex items-center gap-2 font-mono text-[10px]">
                                  <span className={`px-1.5 py-0.5 rounded font-sans font-bold ${entry.isOptimal ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-800'}`}>
                                    {entry.isOptimal ? 'Strong Choice' : 'Needs Review'}
                                  </span>
                                  <span>{entry.netWorthDelta}</span>
                                </div>
                              </div>
                            ))}
                          </div>
                        </details>
                      )}
                    </>
                  )}
                </div>

                {/* 5. Calculus 1 Video Course */}
                <div className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-slate-900">5. Calculus 1 Video Course</h3>
                    {calc1State && (
                      <span className="text-[11px] font-semibold text-blue-700 bg-blue-50 border border-blue-200 px-2 py-0.5 rounded tabular-nums">
                        5 Units • 82 Chapters
                      </span>
                    )}
                  </div>
                  {!calc1State ? (
                    <p className="text-xs text-slate-500">Not started yet.</p>
                  ) : (
                    <>
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-xs">
                        <div className="bg-blue-50 border border-blue-200 rounded-lg p-2.5">
                          <div className="text-blue-800 text-[10px] font-bold uppercase">Watched</div>
                          <div className="text-base font-black text-blue-950 font-mono tabular-nums mt-0.5">
                            {calc1State.chaptersWatchedCount} / 82
                          </div>
                        </div>
                        <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-2.5">
                          <div className="text-emerald-800 text-[10px] font-bold uppercase">Mastered</div>
                          <div className="text-base font-black text-emerald-950 font-mono tabular-nums mt-0.5">
                            {calc1State.chaptersMasteredCount} / 82
                          </div>
                        </div>
                        <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5">
                          <div className="text-slate-500 text-[10px] font-bold uppercase">Solved</div>
                          <div className="text-base font-black text-slate-900 font-mono tabular-nums mt-0.5">
                            {calc1State.totalSolved}
                          </div>
                        </div>
                        <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5">
                          <div className="text-slate-500 text-[10px] font-bold uppercase">Accuracy</div>
                          <div className="text-base font-black text-slate-900 font-mono tabular-nums mt-0.5">
                            {calc1State.totalAttempts > 0
                              ? `${Math.round((calc1State.totalSolved / calc1State.totalAttempts) * 100)}%`
                              : '—'}
                          </div>
                        </div>
                        <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5">
                          <div className="text-slate-500 text-[10px] font-bold uppercase">Best Streak</div>
                          <div className="text-base font-black text-slate-900 font-mono tabular-nums mt-0.5">
                            {calc1State.bestStreak}
                          </div>
                        </div>
                        <div className="bg-slate-50 border border-slate-200 rounded-lg p-2.5">
                          <div className="text-slate-500 text-[10px] font-bold uppercase">Study Time</div>
                          <div className="text-base font-black text-slate-900 font-mono tabular-nums mt-0.5">
                            {Math.round(calc1State.timeSpentSeconds / 60)}m
                          </div>
                        </div>
                      </div>

                      <div className="overflow-x-auto">
                        <table className="w-full text-[11px] border-collapse">
                          <thead>
                            <tr className="bg-slate-100 text-left">
                              <th className="p-1.5 border border-slate-200">Unit</th>
                              <th className="p-1.5 border border-slate-200 text-right">Watched</th>
                              <th className="p-1.5 border border-slate-200 text-right">Mastered</th>
                              <th className="p-1.5 border border-slate-200 text-right">Attempts</th>
                              <th className="p-1.5 border border-slate-200 text-right">Accuracy</th>
                              <th className="p-1.5 border border-slate-200">Most Common Mistake</th>
                            </tr>
                          </thead>
                          <tbody>
                            {CALCULUS1_UNITS.map((u) => {
                              const chs = getChaptersByUnit(u.id);
                              const watched = chs.filter((c) => calc1State.videoProgress[c.id]?.watched).length;
                              const mastered = chs.filter((c) => calc1State.skills[c.id]?.mastered).length;
                              let attempts = 0;
                              let correct = 0;
                              const errCounts: Record<string, number> = {};
                              for (const c of chs) {
                                const sk = calc1State.skills[c.id];
                                if (!sk) continue;
                                attempts += sk.attempts;
                                correct += sk.correct;
                                for (const e of sk.errorHistory ?? []) {
                                  errCounts[e.category] = (errCounts[e.category] ?? 0) + 1;
                                }
                              }
                              const topErr = Object.entries(errCounts).sort((a, b) => b[1] - a[1])[0];
                              return (
                                <tr key={u.id}>
                                  <td className="p-1.5 border border-slate-200 font-medium text-slate-800">{u.title}</td>
                                  <td className="p-1.5 border border-slate-200 text-right font-mono tabular-nums">{watched} / {u.chapterCount}</td>
                                  <td className="p-1.5 border border-slate-200 text-right font-mono tabular-nums">{mastered} / {u.chapterCount}</td>
                                  <td className="p-1.5 border border-slate-200 text-right font-mono tabular-nums">{attempts}</td>
                                  <td className="p-1.5 border border-slate-200 text-right font-mono tabular-nums">
                                    {attempts > 0 ? `${Math.round((correct / attempts) * 100)}%` : '—'}
                                  </td>
                                  <td className="p-1.5 border border-slate-200 text-slate-600 capitalize">
                                    {topErr ? `${topErr[0].replace(/_/g, ' ')} (${topErr[1]})` : 'None'}
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>

                      <details className="bg-slate-50 border border-slate-200 rounded-lg p-2.5 text-xs">
                        <summary className="font-bold text-slate-800 cursor-pointer">
                          Chapter Activity & Recent Mistakes Drawer
                        </summary>
                        <div className="mt-2 space-y-1.5 max-h-56 overflow-y-auto">
                          {Object.entries(calc1State.skills).length === 0 ? (
                            <p className="text-slate-500">No practice attempts recorded yet.</p>
                          ) : (
                            Object.entries(calc1State.skills).map(([chId, sk]) => (
                              <div key={chId} className="bg-white border border-slate-200 rounded p-2 space-y-1">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="font-mono font-bold text-slate-900">{chId}</span>
                                  <span className="text-[11px] font-mono tabular-nums text-slate-700">
                                    {sk.correct}/{sk.attempts} correct • {sk.mastered ? 'Mastered' : 'In Progress'}
                                  </span>
                                </div>
                                {(sk.errorHistory ?? []).length > 0 && (
                                  <div className="text-[10px] text-rose-800 bg-rose-50 rounded px-2 py-1">
                                    Recent mistake: {(sk.errorHistory ?? []).slice(-1)[0].category.replace(/_/g, ' ')} (entered “{(sk.errorHistory ?? []).slice(-1)[0].enteredValue}”)
                                  </div>
                                )}
                              </div>
                            ))
                          )}
                        </div>
                      </details>
                    </>
                  )}
                </div>
              </>
            )}
          </section>
        )}

        {/* TAB: PAPER WORK PDF SUBMISSIONS & DIRECT FEEDBACK */}
        {activeTab === 'paperwork' && (
          <TeacherPaperWorkPanel
            classes={classes}
            selectedClassId={selectedClassId}
            isAdmin={isAdmin}
            onSelectClass={setSelectedClassId}
            onClassUpdated={() => loadClasses(selectedClassId)}
            onNotify={flash}
          />
        )}

        {/* TAB 3: CLASSROOM STORE MANAGER */}
        {activeTab === 'store' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-3">
              <h2 className="text-sm font-bold text-slate-900">Your Classroom Store Items</h2>
              <form onSubmit={handleCreateItem} className="grid grid-cols-1 sm:grid-cols-4 gap-2 bg-slate-50 border border-slate-200 rounded-lg p-3">
                <input
                  type="text"
                  placeholder="Reward title (e.g., Homework Pass)"
                  value={itemTitle}
                  onChange={(e) => setItemTitle(e.target.value)}
                  className="sm:col-span-2 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  required
                />
                <input
                  type="number"
                  min={1}
                  placeholder="Cost (pts)"
                  value={itemCost}
                  onChange={(e) => setItemCost(Math.max(1, Number(e.target.value) || 1))}
                  className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono"
                  required
                />
                <input
                  type="number"
                  min={0}
                  placeholder="Stock (blank = ∞)"
                  value={itemStock}
                  onChange={(e) => setItemStock(e.target.value)}
                  className="rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono"
                />
                <input
                  type="text"
                  placeholder="Short description for students..."
                  value={itemDesc}
                  onChange={(e) => setItemDesc(e.target.value)}
                  className="sm:col-span-3 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                />
                <button
                  type="submit"
                  className="rounded bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold py-1.5 cursor-pointer"
                >
                  + Add Reward
                </button>
              </form>

              <div className="divide-y divide-slate-100">
                {storeItems.map((it) => (
                  <div key={it.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                    <div>
                      <div className="font-bold text-slate-900">
                        {it.title}{' '}
                        <span className="ml-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px]">
                          {it.cost_points} pts
                        </span>
                      </div>
                      <div className="text-slate-600 text-[11px]">{it.description}</div>
                      <div className="text-[10px] text-slate-400">Stock: {it.stock === null ? 'Unlimited' : it.stock}</div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggleItemActive(it)}
                        className={`px-2 py-1 rounded text-[10px] font-bold cursor-pointer ${
                          it.active === 1 ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {it.active === 1 ? 'Active' : 'Hidden'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteItem(it.id)}
                        className="p-1 rounded border border-rose-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            <section className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-2">
              <h2 className="text-sm font-bold text-slate-900">Student Redemptions Queue</h2>
              {redemptions.length === 0 ? (
                <p className="text-xs text-slate-500">No redemptions yet.</p>
              ) : (
                <div className="divide-y divide-slate-100">
                  {redemptions.map((r) => (
                    <div key={r.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                      <div>
                        <div className="font-bold text-slate-900">
                          #{r.student_account_number} — {r.item_title}
                        </div>
                        <div className="text-[10px] text-slate-500">
                          {r.cost_points} pts • {r.status.toUpperCase()}
                        </div>
                      </div>
                      {r.status === 'pending' && (
                        <div className="flex gap-1">
                          <button
                            type="button"
                            onClick={() => handleResolveRedemption(r.id, 'fulfilled')}
                            className="p-1 rounded bg-emerald-600 text-white cursor-pointer"
                            title="Mark fulfilled"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleResolveRedemption(r.id, 'cancelled')}
                            className="p-1 rounded bg-rose-600 text-white cursor-pointer"
                            title="Cancel & refund points"
                          >
                            <XCircle className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* TAB 3B: EXTRA CREDIT & BROWN POUND AUCTIONS */}
        {activeTab === 'banking' && (
          <StaffBankingPanel
            user={user}
            onOpenBankerConsole={() => onOpenBankerConsole?.()}
          />
        )}

        {activeTab === 'auctions' && (
          <div className="space-y-4">
            <section className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <Gavel className="w-4 h-4 text-indigo-600" /> Open a New Auction (10 Minutes)
                </h2>
                <div className="inline-flex rounded-lg border border-slate-300 bg-slate-100 p-0.5 text-xs">
                  <button
                    type="button"
                    onClick={() => setNewAucType('formative')}
                    className={`px-3 py-1.5 rounded-md font-bold transition cursor-pointer ${
                      newAucType === 'formative'
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'text-slate-700 hover:bg-white'
                    }`}
                  >
                    1 Formative Extra Credit
                  </button>
                  <button
                    type="button"
                    onClick={() => setNewAucType('brown_pound')}
                    className={`px-3 py-1.5 rounded-md font-bold transition cursor-pointer ${
                      newAucType === 'brown_pound'
                        ? 'bg-amber-700 text-white shadow-xs'
                        : 'text-slate-700 hover:bg-white'
                    }`}
                  >
                    Brown Pound (Brownie Auction)
                  </button>
                </div>
              </div>

              {newAucType === 'brown_pound' ? (
                <div className="space-y-3">
                  <p className="text-xs text-slate-600">
                    Auction 1 <strong>Brown Pound</strong> (brownie) per currency. Bidding starts at{' '}
                    <strong>80% of that currency&apos;s current Brown Pound value</strong>, with the same 10-minute window and 30-second +5% automated bids. Closing price sets that currency&apos;s live exchange rate.
                  </p>
                  <div className="flex flex-wrap items-end gap-2 text-xs">
                    <div>
                      <label className="block text-[10px] font-bold text-slate-500 mb-1">Currency</label>
                      <select
                        value={newAucCurrency}
                        onChange={(e) => setNewAucCurrency(e.target.value as CurrencyCode)}
                        className="rounded border border-slate-300 px-3 py-1.5 bg-white font-semibold"
                      >
                        {ALL_CURRENCY_CODES.map((c) => {
                          const curRate = currencyRates.find((r) => r.currency_code === c)?.rate_per_formative ?? 50;
                          const startAt = Math.max(0.01, Math.round(curRate * 0.8 * 100) / 100);
                          return (
                            <option key={c} value={c}>
                              {CURRENCY_META[c].symbol} {CURRENCY_META[c].name} — now {formatMoney(c, curRate)} (starts {formatMoney(c, startAt)})
                            </option>
                          );
                        })}
                      </select>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          const res = await apiCreateAuction('brown_pound', { currencyCode: newAucCurrency });
                          const start = res.auction.starting_price ?? 0;
                          flash(
                            `Opened Brown Pound (${CURRENCY_META[newAucCurrency].name}) auction starting at ${formatMoney(newAucCurrency, start)} (80%).`
                          );
                          await loadAuctions();
                        } catch (err) {
                          flash((err as Error).message);
                        }
                      }}
                      className="px-4 py-1.5 rounded-lg bg-amber-700 hover:bg-amber-800 text-white font-bold cursor-pointer"
                    >
                      Open Brown Pound ({CURRENCY_META[newAucCurrency].symbol})
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await apiCreateAuction('brown_pound', { allCurrencies: true });
                          flash('Opened Brown Pound auctions for all 6 currencies at 80% of each currency’s current value.');
                          await loadAuctions();
                        } catch (err) {
                          flash((err as Error).message);
                        }
                      }}
                      className="px-4 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold cursor-pointer"
                    >
                      Open All 6 Currency Auctions
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  <p className="text-xs text-slate-600">
                    Top 3 bidders split up to 12 Formative extra credit points (1st: up to 5, 2nd: up to 4, 3rd: up to 3; 1 mandatory each) at the average of the top 3 bids. Every 30s without a bid adds a +5% automated bid. Leftover points + 20 go to the store at +25% markup (max 2 per student per cycle).
                  </p>
                  <div className="flex flex-wrap items-end gap-2 text-xs">
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          await apiCreateAuction('formative', { quantity: 12 });
                          flash('Opened 10-minute Formative extra credit auction (12 pts pool).');
                          await loadAuctions();
                        } catch (err) {
                          flash((err as Error).message);
                        }
                      }}
                      className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer"
                    >
                      Open 10-Min Formative Auction
                    </button>
                  </div>
                </div>
              )}

              <div className="divide-y divide-slate-100">
                {auctions.map((a) => {
                  const isBp = a.ec_type === 'brown_pound';
                  const bpCur = (a.auction_currency ?? 'phi') as CurrencyCode;
                  return (
                    <div key={a.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div>
                        <span className="font-bold text-slate-900">
                          {isBp ? (
                            <span className="inline-flex items-center gap-1.5">
                              <span>Brown Pound (Brownie) — {CURRENCY_META[bpCur].symbol} {CURRENCY_META[bpCur].name}</span>
                            </span>
                          ) : (
                            <span className="capitalize">{a.quantity} {a.ec_type} Extra Credit</span>
                          )}
                        </span>{' '}
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          a.status === 'open' ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-700'
                        }`}>
                          {a.status}
                        </span>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          {isBp && a.starting_price != null && (
                            <span className="mr-2 font-semibold text-amber-800">
                              Starts at {formatMoney(bpCur, a.starting_price)} (80%)
                            </span>
                          )}
                          {a.highest_bidder && a.highest_bid_currency && a.highest_bid_amount
                            ? `Highest bid: ${formatMoney(a.highest_bid_currency, a.highest_bid_amount)} by ${a.highest_bidder === 'AUTO-BOT' ? 'Auto-Bid (+5%)' : `#${a.highest_bidder}`}`
                            : 'No bids yet'}
                          {isBp && a.closing_price_formative !== null && (
                            <span> • New Rate: 1 Brown Pound = {formatMoney(bpCur, a.closing_price_formative)}</span>
                          )}
                          {!isBp && a.closing_price_formative !== null && (
                            <span> • Avg Top 3 Close: {a.closing_price_formative.toFixed(2)} • Retail (+25%): {(a.retail_price_formative ?? 0).toFixed(2)}</span>
                          )}
                        </div>
                      </div>
                      {a.status === 'open' && (
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              const res = await apiSettleAuction(a.id);
                              if (res.ecType === 'brown_pound' && res.auctionCurrency && res.newCurrencyRate !== undefined) {
                                flash(
                                  res.winner
                                    ? `Brown Pound won by #${res.winner}! New rate: 1 Brown Pound = ${formatMoney(res.auctionCurrency, res.newCurrencyRate)}.`
                                    : `Brown Pound settled. New rate: 1 Brown Pound = ${formatMoney(res.auctionCurrency, res.newCurrencyRate)}.`
                                );
                              } else {
                                flash(res.winner ? `Auction won by #${res.winner}!` : res.message ?? 'Auction settled.');
                              }
                              await loadAuctions();
                            } catch (err) {
                              flash((err as Error).message);
                            }
                          }}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                        >
                          Close & Award Winner
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Student Purchase Limits (Caps) */}
            <section className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-2">
              <h2 className="text-sm font-bold text-slate-900">Student Extra Credit Purchase Limits</h2>
              <p className="text-xs text-slate-500">Default limits: 100 Formative points, 20 Summative points.</p>
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100 text-left">
                      <th className="p-2 border border-slate-200">Account #</th>
                      <th className="p-2 border border-slate-200">Formative Held / Limit</th>
                      <th className="p-2 border border-slate-200">Summative Held / Limit</th>
                      <th className="p-2 border border-slate-200 text-right">Update</th>
                    </tr>
                  </thead>
                  <tbody>
                    {classStudents.map((st) => (
                      <tr key={st.accountNumber}>
                        <td className="p-2 border border-slate-200 font-mono font-bold">#{st.accountNumber}</td>
                        <td className="p-2 border border-slate-200">
                          {st.ecHoldings?.formativeHeld ?? 0} held / limit {st.ecHoldings?.formativeCap ?? 100}
                        </td>
                        <td className="p-2 border border-slate-200">
                          {st.ecHoldings?.summativeHeld ?? 0} held / limit {st.ecHoldings?.summativeCap ?? 20}
                        </td>
                        <td className="p-2 border border-slate-200 text-right">
                          <button
                            type="button"
                            onClick={async () => {
                              const f = Number(window.prompt(`Formative limit for #${st.accountNumber}:`, String(st.ecHoldings?.formativeCap ?? 100)));
                              const s = Number(window.prompt(`Summative limit for #${st.accountNumber}:`, String(st.ecHoldings?.summativeCap ?? 20)));
                              if (!Number.isNaN(f) && !Number.isNaN(s) && f >= 0 && s >= 0) {
                                await apiUpdateStudentEcCaps(st.accountNumber, f, s);
                                await loadClasses(selectedClassId);
                                flash(`Updated limits for #${st.accountNumber}.`);
                              }
                            }}
                            className="px-2.5 py-1 rounded border border-slate-300 hover:bg-slate-100 text-[11px] font-semibold cursor-pointer"
                          >
                            Edit Limits
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}

        {/* TAB 4: WORKED ANSWER KEYS */}
        {activeTab === 'answerKeys' && (
          <section className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-3">
            <h2 className="text-sm font-bold text-slate-900">Financial Algebra Answer Keys</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
              <input
                type="text"
                value={inspectCode}
                onChange={(e) => setInspectCode(e.target.value.toUpperCase())}
                placeholder="Account # or code"
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-mono uppercase"
              />
              <select
                value={inspectModuleId}
                onChange={(e) => setInspectModuleId(e.target.value)}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white"
              >
                {ALL_MODULES.map((m) => (
                  <option key={m.id} value={m.id}>{m.code} — {m.title}</option>
                ))}
              </select>
              <select
                value={inspectIndex}
                onChange={(e) => setInspectIndex(Number(e.target.value))}
                className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white"
              >
                <option value={0}>P1 (Worked Pair)</option>
                <option value={1}>P2 (Backward Fade)</option>
                <option value={2}>P3 (Independent Paper Proof)</option>
              </select>
            </div>
            <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 text-xs space-y-2">
              <div className="flex justify-between font-mono font-bold text-indigo-800">
                <span>Log Entry #{inspectedProblem.logEntryId}</span>
                <span>{inspectedProblem.teacherWorkedKey.formulaUsed}</span>
              </div>
              <p className="font-medium text-slate-800">{inspectedProblem.prompt}</p>
              <ol className="list-decimal list-inside font-mono text-[11px] space-y-0.5 text-slate-700">
                {inspectedProblem.teacherWorkedKey.steps.map((s) => <li key={s}>{s}</li>)}
              </ol>
              <div className="font-bold text-emerald-800">
                Exact Key: {inspectedProblem.teacherWorkedKey.finalAnswerFormatted}
              </div>
            </div>
          </section>
        )}

        {/* TAB: WORLD MAP EDITOR */}
        {activeTab === 'worldmap' && (
          <WorldMapApp user={user} mode={isAdmin ? 'admin' : 'student'} />
        )}

        {/* TAB: POLICE & ENFORCEMENT */}
        {activeTab === 'police' && (
          <PoliceDashboard user={user} />
        )}

        {/* TAB 5: ADMIN-ONLY CONTROLS */}
        {activeTab === 'admin' && isAdmin && (
          <div className="space-y-4">
            {adminOverview && (
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                <div className="bg-white border border-slate-200 rounded-xl p-3"><div className="text-slate-500">Teachers</div><div className="text-xl font-black">{adminOverview.teachers}</div></div>
                <div className="bg-white border border-slate-200 rounded-xl p-3"><div className="text-slate-500">Classes</div><div className="text-xl font-black">{adminOverview.classes}</div></div>
                <div className="bg-white border border-slate-200 rounded-xl p-3"><div className="text-slate-500">Students</div><div className="text-xl font-black">{adminOverview.students}</div></div>
                <div className="bg-white border border-slate-200 rounded-xl p-3"><div className="text-slate-500">Points Awarded</div><div className="text-xl font-black text-amber-700">{adminOverview.totalPointsAwarded}</div></div>
                <div className="bg-white border border-slate-200 rounded-xl p-3"><div className="text-slate-500">Redemptions</div><div className="text-xl font-black text-emerald-700">{adminOverview.totalRedemptions}</div></div>
              </div>
            )}

            {/* Full Platform Backup & Data Export */}
            <section className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">Backups & Data Exports (JSON)</h2>
                  <p className="text-xs text-slate-600">
                    Download every achievement, progress record, currency balance, transaction, extra credit holding, auction bid, reward, and feedback message. Passwords and sign-in keys are never included.
                  </p>
                </div>
                <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={exportIncludePdfs}
                    onChange={(e) => setExportIncludePdfs(e.target.checked)}
                  />
                  Include uploaded paper work PDFs
                </label>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 flex flex-col justify-between gap-2">
                  <div>
                    <div className="font-bold text-slate-900">Entire Site</div>
                    <p className="text-[11px] text-slate-600 mt-0.5">Every user, class, store item, auction, and achievement on Fennlandia.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      downloadAllSiteBackupJson(exportIncludePdfs)
                        .then(() => flash('Downloaded full backup of the entire site.'))
                        .catch((e) => flash(e.message))
                    }
                    className="w-full py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" /> Export All Users
                  </button>
                </div>

                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 flex flex-col justify-between gap-2">
                  <div className="space-y-1.5">
                    <div className="font-bold text-slate-900">Teacher Roster</div>
                    <select
                      value={exportTargetTeacher || teachers[0]?.accountNumber || ''}
                      onChange={(e) => setExportTargetTeacher(e.target.value)}
                      className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs font-mono"
                    >
                      {teachers.map((t) => (
                        <option key={t.accountNumber} value={t.accountNumber}>
                          #{t.accountNumber} ({t.studentCount} students)
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const target = exportTargetTeacher || teachers[0]?.accountNumber;
                      if (!target) return;
                      downloadTeacherRosterBackupJson(target, exportIncludePdfs)
                        .then(() => flash(`Downloaded roster backup for teacher #${target}.`))
                        .catch((e) => flash(e.message));
                    }}
                    className="w-full py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" /> Export Teacher Roster
                  </button>
                </div>

                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 flex flex-col justify-between gap-2">
                  <div className="space-y-1.5">
                    <div className="font-bold text-slate-900">Single Class</div>
                    <select
                      value={exportTargetClass || classes[0]?.id || ''}
                      onChange={(e) => setExportTargetClass(e.target.value)}
                      className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                    >
                      {classes.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name} ({c.studentCount})
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const target = exportTargetClass || classes[0]?.id;
                      if (!target) return;
                      downloadClassBackupJson(target, exportIncludePdfs)
                        .then(() => flash('Downloaded class backup.'))
                        .catch((e) => flash(e.message));
                    }}
                    className="w-full py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" /> Export Class
                  </button>
                </div>

                <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 flex flex-col justify-between gap-2">
                  <div className="space-y-1.5">
                    <div className="font-bold text-slate-900">Individual Account</div>
                    <input
                      type="text"
                      placeholder="Account #, e.g. 100001"
                      value={exportTargetAccount}
                      onChange={(e) => setExportTargetAccount(e.target.value)}
                      className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs font-mono"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const acct = exportTargetAccount.trim().replace(/^#/, '');
                      if (!/^\d+$/.test(acct)) {
                        flash('Enter a valid numeric account number to export.');
                        return;
                      }
                      downloadAccountBackupJson(acct, exportIncludePdfs)
                        .then(() => flash(`Downloaded backup for account #${acct}.`))
                        .catch((e) => flash(e.message));
                    }}
                    className="w-full py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" /> Export Account
                  </button>
                </div>
              </div>
            </section>

            {/* Teacher Account Generator */}
            <section className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-slate-900">Teacher Account Management</h2>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={25}
                    value={newTeacherCount}
                    onChange={(e) => setNewTeacherCount(Math.max(1, Math.min(25, Number(e.target.value) || 1)))}
                    className="w-16 rounded border border-slate-300 px-2 py-1 text-xs font-mono"
                  />
                  <button
                    type="button"
                    onClick={handleGenerateTeachers}
                    className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
                  >
                    + Generate Teacher(s)
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadAuthenticatedCsv('/api/admin/teachers.csv', 'teachers-key.csv')}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" /> Download Teacher List (CSV)
                  </button>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100 text-left">
                      <th className="p-2 border border-slate-200">Account #</th>
                      <th className="p-2 border border-slate-200">Initial Password</th>
                      <th className="p-2 border border-slate-200">Classes</th>
                      <th className="p-2 border border-slate-200">Students</th>
                      <th className="p-2 border border-slate-200">Logins</th>
                      <th className="p-2 border border-slate-200 text-right">Backup</th>
                    </tr>
                  </thead>
                  <tbody>
                    {teachers.map((t) => (
                      <tr key={t.accountNumber}>
                        <td className="p-2 border border-slate-200 font-mono font-bold">{t.accountNumber}</td>
                        <td className="p-2 border border-slate-200 font-mono">{t.passwordChanged ? 'Changed' : t.initialPassword}</td>
                        <td className="p-2 border border-slate-200">{t.classCount}</td>
                        <td className="p-2 border border-slate-200">{t.studentCount}</td>
                        <td className="p-2 border border-slate-200">{t.loginCount}</td>
                        <td className="p-2 border border-slate-200 text-right">
                          <button
                            type="button"
                            onClick={() =>
                              downloadTeacherRosterBackupJson(t.accountNumber, exportIncludePdfs)
                                .then(() => flash(`Downloaded roster backup for teacher #${t.accountNumber}.`))
                                .catch((e) => flash(e.message))
                            }
                            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-indigo-200 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 text-[10px] font-bold cursor-pointer"
                          >
                            <Download className="w-3 h-3" /> Roster JSON
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Platform Point Rules Editor */}
            <section className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-bold text-slate-900">Points Earned for Completing Activities</h2>
                  <p className="text-xs text-slate-600">Set how many points students earn for each activity across all 3 apps.</p>
                </div>
                <button
                  type="button"
                  onClick={handleSavePointRules}
                  className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
                >
                  Save Points
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100 text-left">
                      <th className="p-2 border border-slate-200">App</th>
                      <th className="p-2 border border-slate-200">Task / Goal</th>
                      <th className="p-2 border border-slate-200">Description</th>
                      <th className="p-2 border border-slate-200 w-28 text-right">Points</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pointRules.map((r) => (
                      <tr key={r.rule_key}>
                        <td className="p-2 border border-slate-200 font-medium text-slate-700">
                          {apps.find((a) => a.id === r.app_id)?.shortName ?? r.app_id}
                        </td>
                        <td className="p-2 border border-slate-200 font-semibold">{r.label}</td>
                        <td className="p-2 border border-slate-200 text-slate-600">{r.description}</td>
                        <td className="p-2 border border-slate-200 text-right">
                          <input
                            type="number"
                            min={0}
                            max={10000}
                            value={editedPoints[r.rule_key] ?? r.points}
                            onChange={(e) =>
                              setEditedPoints((prev) => ({
                                ...prev,
                                [r.rule_key]: Math.max(0, Number(e.target.value) || 0),
                              }))
                            }
                            className="w-20 rounded border border-slate-300 px-2 py-1 text-right font-mono font-bold"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  );
};
