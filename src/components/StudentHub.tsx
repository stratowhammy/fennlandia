import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Calculator,
  Coins,
  Gamepad2,
  KeyRound,
  LogOut,
  ShoppingBag,
  Sigma,
  TrendingUp,
} from 'lucide-react';
import {
  apiGetPointsHistory,
  type AppCatalogEntry,
  type AppId,
  type PlatformUser,
  type PointTransaction,
} from '../api/client';

interface StudentHubProps {
  user: PlatformUser;
  apps: AppCatalogEntry[];
  onLaunchApp: (appId: AppId) => void;
  onOpenStore: () => void;
  onOpenChangePassword: () => void;
  onLogout: () => void;
}

const APP_ICONS: Record<AppId, React.ComponentType<{ className?: string }>> = {
  'financial-algebra': Calculator,
  'algebra2-practice': Sigma,
  'game-24': Gamepad2,
};

const APP_COLORS: Record<AppId, string> = {
  'financial-algebra': 'from-indigo-600 to-blue-700',
  'algebra2-practice': 'from-emerald-600 to-teal-700',
  'game-24': 'from-amber-500 to-orange-600',
};

export const StudentHub: React.FC<StudentHubProps> = ({
  user,
  apps,
  onLaunchApp,
  onOpenStore,
  onOpenChangePassword,
  onLogout,
}) => {
  const [transactions, setTransactions] = useState<PointTransaction[]>([]);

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

          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2 bg-slate-800 border border-amber-500/40 rounded-lg px-3 py-1.5">
              <Coins className="w-4 h-4 text-amber-400" />
              <span className="text-xs font-bold tabular-nums text-amber-200">
                {user.platformPoints} Platform Points
              </span>
            </div>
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
        <section>
          <h2 className="text-lg font-extrabold text-slate-900">Your Enabled Apps</h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Every task you complete adds Platform Points you can spend in your teacher’s Classroom Store.
          </p>

          {visibleApps.length === 0 ? (
            <div className="mt-4 rounded-xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
              No apps are currently enabled for your account. Ask your teacher to turn on an app in the Class Dashboard.
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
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
                      <span className="px-2 py-0.5 rounded-full bg-white/20 text-[10px] font-bold">
                        {app.badge}
                      </span>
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
                    {tx.delta_points} pts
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
