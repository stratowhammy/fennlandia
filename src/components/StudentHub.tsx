import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Calculator,
  Coins,
  Compass,
  Download,
  Gamepad2,
  Gavel,
  KeyRound,
  Landmark,
  LineChart,
  LogOut,
  Map as MapIcon,
  Shapes,
  ShieldAlert,
  ShoppingBag,
  Sigma,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import {
  apiGetPointsHistory,
  CURRENCY_META,
  downloadMyBackupJson,
  type AppCatalogEntry,
  type AppId,
  type CurrencyCode,
  type PlatformUser,
  type PointTransaction,
} from '../api/client';

interface StudentHubProps {
  user: PlatformUser;
  apps: AppCatalogEntry[];
  onLaunchApp: (appId: AppId) => void;
  onOpenStore: () => void;
  onOpenMarket: () => void;
  onOpenBanking: () => void;
  onOpenExchange: () => void;
  onOpenWorldMap: () => void;
  onOpenPolice?: () => void;
  onOpenChangePassword: () => void;
  onLogout: () => void;
}

const APP_ICONS: Record<AppId, React.ComponentType<{ className?: string }>> = {
  'financial-algebra': Calculator,
  'algebra2-practice': Sigma,
  'game-24': Gamepad2,
  'set-game': Shapes,
  'crossroads-simulator': Compass,
  'calculus1-course': TrendingUp,
};

const APP_COLORS: Record<AppId, string> = {
  'financial-algebra': 'from-indigo-600 to-blue-700',
  'algebra2-practice': 'from-sky-600 to-cyan-700',
  'game-24': 'from-amber-500 to-orange-600',
  'set-game': 'from-purple-600 to-fuchsia-700',
  'crossroads-simulator': 'from-emerald-600 to-teal-700',
  'calculus1-course': 'from-blue-600 to-cyan-600',
};

export const StudentHub: React.FC<StudentHubProps> = ({
  user,
  apps,
  onLaunchApp,
  onOpenStore,
  onOpenMarket,
  onOpenBanking,
  onOpenExchange,
  onOpenWorldMap,
  onOpenPolice,
  onOpenChangePassword,
  onLogout,
}) => {
  const [transactions, setTransactions] = useState<PointTransaction[]>([]);
  const [exporting, setExporting] = useState(false);
  const [backupNotice, setBackupNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const handleBackupMyData = async () => {
    setExporting(true);
    setBackupNotice(null);
    try {
      await downloadMyBackupJson(user.accountNumber, true);
      setBackupNotice({
        kind: 'ok',
        text: 'Backup downloaded! It includes all of your progress, currencies, extra credit, awards, and submitted PDF work.',
      });
    } catch (err) {
      setBackupNotice({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Could not download your backup.',
      });
    } finally {
      setExporting(false);
      setTimeout(() => setBackupNotice(null), 5000);
    }
  };

  useEffect(() => {
    apiGetPointsHistory()
      .then((res) => setTransactions(res.transactions))
      .catch(() => {});
  }, [user.platformPoints]);

  const visibleApps = apps.filter((a) => user.enabledApps.includes(a.id));

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-slate-900 text-white px-4 py-3 border-b border-slate-800">
        <div className="max-w-[1366px] mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-500 flex items-center justify-center font-black text-sm">
              L2L
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-bold text-sm">Student Dashboard</span>
                <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-[11px] font-mono text-emerald-300">
                  #{user.accountNumber}
                </span>
              </div>
              <div className="text-[11px] text-slate-400">
                {user.className ?? 'No class assigned'}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 bg-slate-800 border border-amber-500/40 rounded-lg px-3 py-1.5">
              <Coins className="w-3.5 h-3.5 text-amber-400" />
              <span className="text-xs font-bold font-mono text-amber-200">
                Δ{(user.wallets?.delta ?? user.platformPoints ?? 0).toFixed(2)} Delta
              </span>
            </div>
            {(user.ecHoldings?.trophies ?? 0) > 0 && (
              <span className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-purple-900/60 border border-purple-400/40 text-xs font-bold text-purple-200">
                <Trophy className="w-3.5 h-3.5 text-amber-300" /> {user.ecHoldings.trophies}
              </span>
            )}
            <button
              type="button"
              onClick={onOpenBanking}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-xs font-bold cursor-pointer"
            >
              <Landmark className="w-3.5 h-3.5" />
              {user.isBanker ? 'Bank (Banker)' : 'My Bank'}
            </button>
            <button
              type="button"
              onClick={onOpenExchange}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-xs font-bold cursor-pointer"
            >
              <LineChart className="w-3.5 h-3.5" />
              Exchange
            </button>
            <button
              type="button"
              onClick={onOpenWorldMap}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-xs font-bold cursor-pointer"
            >
              <MapIcon className="w-3.5 h-3.5" />
              World Map
            </button>
            {user.isPolice && onOpenPolice && (
              <button
                type="button"
                onClick={onOpenPolice}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-xs font-bold cursor-pointer"
              >
                <ShieldAlert className="w-3.5 h-3.5" />
                Police Dashboard
              </button>
            )}
            <button
              type="button"
              onClick={onOpenMarket}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-bold cursor-pointer"
            >
              <Gavel className="w-3.5 h-3.5" />
              Market & Auctions
            </button>
            <button
              type="button"
              onClick={onOpenStore}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-bold cursor-pointer"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              Classroom Store
            </button>
            <button
              type="button"
              onClick={handleBackupMyData}
              disabled={exporting}
              title="Download a full backup of your progress, currencies, extra credit, and submitted work"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 disabled:opacity-60 border border-sky-500 text-xs font-bold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              {exporting ? 'Saving...' : 'Backup My Data'}
            </button>
            <button
              type="button"
              onClick={onOpenChangePassword}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5 text-amber-300" />
              Password
            </button>
            <button
              type="button"
              onClick={onLogout}
              title="Sign Out"
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-[1200px] w-full mx-auto p-5 space-y-6">
        {user.activeFreeze && (
          <div
            role="alert"
            className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs text-rose-900 flex flex-wrap items-center justify-between gap-2"
          >
            <div className="flex items-center gap-2 font-bold">
              <ShieldAlert className="w-4 h-4 text-rose-600 shrink-0" />
              <span>
                Your funds are frozen until {new Date(user.activeFreeze.expiresAt).toLocaleString()}.
                You cannot spend, buy, trade, or transfer funds while frozen.
                {user.activeFreeze.penaltyDelta > 0
                  ? ` Assessed penalty: Δ${user.activeFreeze.penaltyDelta.toFixed(2)}.`
                  : ''}
              </span>
            </div>
            {user.activeFreeze.reason && (
              <span className="text-[11px] text-rose-700">Note: {user.activeFreeze.reason}</span>
            )}
          </div>
        )}
        {backupNotice && (
          <div
            role="status"
            className={`rounded-xl border px-4 py-2.5 text-xs font-semibold ${
              backupNotice.kind === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            {backupNotice.text}
          </div>
        )}
        <section>
          <h2 className="text-lg font-extrabold text-slate-900">Your Apps</h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Complete activities to earn points you can spend in your teacher’s Classroom Store.
          </p>

          {visibleApps.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
              No apps are turned on for your account yet. Ask your teacher to enable an app for your class.
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {visibleApps.map((app) => {
                const Icon = APP_ICONS[app.id] ?? Calculator;
                const grad = APP_COLORS[app.id] ?? 'from-indigo-600 to-blue-700';
                return (
                  <div
                    key={app.id}
                    className="bg-white rounded-2xl border border-slate-200 shadow-xs hover:shadow-md transition overflow-hidden flex flex-col"
                  >
                    <div className={`bg-gradient-to-br ${grad} p-5 text-white flex items-start justify-between`}>
                      <div className="p-2.5 rounded-xl bg-white/20">
                        <Icon className="w-6 h-6" />
                      </div>
                      <div className="flex flex-col items-end gap-1">
                        <span className="px-2 py-0.5 rounded-full bg-white/20 text-[10px] font-bold">
                          {app.badge}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-black/20 text-[10px] font-mono font-bold">
                          {app.currencySymbol} {app.currencyName}
                        </span>
                      </div>
                    </div>
                    <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                      <div>
                        <h3 className="font-bold text-base text-slate-900">{app.name}</h3>
                        <p className="text-xs text-slate-600 mt-1 leading-relaxed">{app.description}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onLaunchApp(app.id)}
                        className="w-full py-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        Launch {app.shortName}
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Recent Points Activity */}
        <section className="bg-white border border-slate-200 rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-emerald-600" />
              Recent Platform Points Activity
            </h3>
            <span className="text-xs font-bold text-amber-700">{user.platformPoints} pts available</span>
          </div>
          {transactions.length === 0 ? (
            <p className="text-xs text-slate-500 py-3">
              Complete any problem in Financial Algebra, Algebra 2 Practice, or the 24 Game to start earning points!
            </p>
          ) : (
            <div className="divide-y divide-slate-100 max-h-60 overflow-y-auto">
              {transactions.slice(0, 12).map((tx) => (
                <div key={tx.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="font-medium text-slate-800">{tx.reason}</span>
                    <span className="text-[10px] text-slate-400 ml-2">
                      {new Date(tx.created_at).toLocaleString()}
                    </span>
                  </div>
                  <span
                    className={`font-mono font-bold tabular-nums ${
                      tx.delta_points >= 0 ? 'text-emerald-700' : 'text-rose-700'
                    }`}
                  >
                    {tx.delta_points >= 0 ? '+' : ''}
                    {CURRENCY_META[tx.currency_code as CurrencyCode]?.symbol ?? ''}
                    {Math.round(Math.abs(tx.delta_points) * 100) / 100}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
};
