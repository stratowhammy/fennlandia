import React from 'react';
import {
  ArrowLeft,
  Award,
  BookMarked,
  Briefcase,
  Calculator,
  Coins,
  Download,
  FileCheck2,
  KeyRound,
  LineChart,
  LogOut,
  Wallet,
} from 'lucide-react';
import { ALL_TIERS, getTierById } from '../curriculum';
import { formatCurrency } from '../math/decimalConfig';
import type { SimulatorState } from '../state/store';

export type AppTab = 'practice' | 'live' | 'lab' | 'playbook' | 'checkpoints';

interface TopBarProps {
  state: SimulatorState;
  activeTab: AppTab;
  onChangeTab: (tab: AppTab) => void;
  onExportSave: () => void;
  onBackToHub: () => void;
  onSwitchSession: () => void;
  onOpenChangePassword?: () => void;
  platformPoints: number;
  selectedTierId: number;
  onSelectTier: (tierId: number) => void;
}

const NAV_ITEMS: { id: AppTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'practice', label: 'Practice Arena', icon: Calculator },
  { id: 'live', label: 'Live Simulator', icon: Briefcase },
  { id: 'lab', label: 'Interactive Lab', icon: LineChart },
  { id: 'playbook', label: 'Formula Playbook', icon: BookMarked },
  { id: 'checkpoints', label: 'Checkpoints', icon: FileCheck2 },
];

export const TopBar: React.FC<TopBarProps> = ({
  state,
  activeTab,
  onChangeTab,
  onExportSave,
  onBackToHub,
  onSwitchSession,
  onOpenChangePassword,
  platformPoints,
  selectedTierId,
  onSelectTier,
}) => {
  const tierDef = getTierById(state.currentTier);
  const progressPct = Math.min(100, Math.round((state.masteryPoints / tierDef.mpToComplete) * 100));

  return (
    <header className="no-print bg-slate-900 text-white border-b border-slate-800 sticky top-0 z-30">
      <div className="max-w-[1366px] mx-auto px-4 py-2">
        {/* Top HUD row */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={onBackToHub}
              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-xs font-semibold cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Hub
            </button>
            <div className="w-8 h-8 rounded-lg bg-indigo-500 flex items-center justify-center font-black text-sm shrink-0">
              L2L
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-bold text-sm tracking-tight truncate">Ledger to Launch</span>
                <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-[11px] font-mono text-emerald-300">
                  {state.studentCode}
                </span>
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                {tierDef.name}: {tierDef.roleTitle}
              </div>
            </div>
          </div>

          {/* Dual-Currency HUD */}
          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="flex items-center gap-2 bg-slate-800/90 border border-amber-500/30 rounded-lg px-2.5 py-1">
              <Award className="w-4 h-4 text-amber-400 shrink-0" />
              <div className="leading-tight">
                <div className="text-[10px] uppercase tracking-wider text-amber-300/90 font-semibold">
                  Mastery Gate
                </div>
                <div className="text-xs font-bold tabular-nums">
                  {state.masteryPoints} / {tierDef.mpToComplete} MP{' '}
                  <span className="text-slate-400 font-normal">({progressPct}%)</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 bg-slate-800/90 border border-emerald-500/30 rounded-lg px-2.5 py-1">
              <Wallet className="w-4 h-4 text-emerald-400 shrink-0" />
              <div className="leading-tight">
                <div className="text-[10px] uppercase tracking-wider text-emerald-300/90 font-semibold">
                  Liquid Cash
                </div>
                <div className="text-xs font-bold tabular-nums">
                  {formatCurrency(state.cashCents, true)}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 bg-slate-800/90 border border-indigo-400/30 rounded-lg px-2.5 py-1">
              <Coins className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span className="text-xs font-bold tabular-nums text-amber-200">{platformPoints} pts</span>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={onExportSave}
                title="Export checksummed JSON save file"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold transition cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                Save
              </button>
              {onOpenChangePassword && (
                <button
                  type="button"
                  onClick={onOpenChangePassword}
                  title="Change your password"
                  className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs text-slate-200 cursor-pointer"
                >
                  <KeyRound className="w-3.5 h-3.5 text-amber-300" />
                  Password
                </button>
              )}
              <button
                type="button"
                onClick={onSwitchSession}
                title="Sign out"
                className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Navigation + Tier Selector row */}
        <div className="mt-2 pt-2 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2">
          <nav className="flex items-center gap-1 overflow-x-auto">
            {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onChangeTab(id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                    active
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {label}
                </button>
              );
            })}
          </nav>

          {/* Tier quick switcher (students can review any tier or work on current) */}
          <div className="flex items-center gap-1">
            <span className="text-[10px] uppercase tracking-wider text-slate-400 mr-1">Tier:</span>
            {ALL_TIERS.map((t) => {
              const unlocked = t.id <= state.currentTier || state.masteryPoints >= t.mpToUnlock;
              const selected = t.id === selectedTierId;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSelectTier(t.id)}
                  title={`${t.name}: ${t.roleTitle}${unlocked ? '' : ' (Preview — unlock at ' + t.mpToUnlock + ' MP)'}`}
                  className={`px-2 py-0.5 rounded text-[11px] font-bold transition cursor-pointer ${
                    selected
                      ? 'bg-indigo-500 text-white'
                      : unlocked
                        ? 'bg-slate-800 text-emerald-300 hover:bg-slate-700'
                        : 'bg-slate-800/50 text-slate-500 hover:bg-slate-800 hover:text-slate-300'
                  }`}
                >
                  T{t.id}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </header>
  );
};
