import React, { useEffect, useState } from 'react';
import { Building2, GitMerge, Landmark, Play, RefreshCw, UserCheck } from 'lucide-react';
import {
  apiAdvanceSimTick,
  apiCreateCustomBank,
  apiGetAdminSimState,
  apiGrantSimBalance,
  apiListBankerCandidates,
  apiListBanks,
  apiMergeBanks,
  apiRunSimSettlement,
  apiSeedBankReserves,
  apiToggleBankerRole,
  apiUpdateBank,
  apiUpdateSimConfig,
  type BankInfo,
  type MetalCurrency,
} from '../api/bankingClient';
import type { PlatformUser } from '../api/client';

interface StaffBankingPanelProps {
  user: PlatformUser;
  onOpenBankerConsole: () => void;
}

const METALS: MetalCurrency[] = ['BRONZE', 'SILVER', 'GOLD'];

export const StaffBankingPanel: React.FC<StaffBankingPanelProps> = ({ user, onOpenBankerConsole }) => {
  const isAdmin = user.role === 'admin';
  const [banks, setBanks] = useState<BankInfo[]>([]);
  const [allCurrencies, setAllCurrencies] = useState<string[]>([]);
  const [candidates, setCandidates] = useState<Array<{ accountNumber: string; role: string; classId: string | null; bankerBankIds: string[] }>>([]);
  const [simState, setSimState] = useState<Awaited<ReturnType<typeof apiGetAdminSimState>> | null>(null);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Create bank form
  const [newName, setNewName] = useState('');
  const [newCode, setNewCode] = useState('');
  const [newMult, setNewMult] = useState(5.0);

  // Merge wizard
  const [mergeIds, setMergeIds] = useState<string[]>([]);
  const [mergeName, setMergeName] = useState('');
  const [mergeCode, setMergeCode] = useState('');

  // Reserve seed
  const [seedBankId, setSeedBankId] = useState('');
  const [seedMetal, setSeedMetal] = useState<MetalCurrency>('BRONZE');
  const [seedCoins, setSeedCoins] = useState(20);

  // Sim grant
  const [grantAcc, setGrantAcc] = useState('');
  const [grantSym, setGrantSym] = useState('DELTA');
  const [grantAmt, setGrantAmt] = useState(500);

  // Banker role toggle
  const [selectedBankForStaff, setSelectedBankForStaff] = useState('');

  const flash = (kind: 'ok' | 'err', text: string) => {
    setNotice({ kind, text });
    setTimeout(() => setNotice(null), 5000);
  };

  const load = async () => {
    const [bRes, cRes, sRes] = await Promise.all([
      apiListBanks(),
      apiListBankerCandidates(),
      apiGetAdminSimState(),
    ]);
    setBanks(bRes.banks);
    setAllCurrencies(bRes.allCurrencies);
    setCandidates(cRes.users);
    setSimState(sRes);
    const firstActive = bRes.banks.find((b) => b.status === 'ACTIVE');
    if (firstActive && !selectedBankForStaff) setSelectedBankForStaff(firstActive.id);
    if (firstActive && !seedBankId) setSeedBankId(firstActive.id);
  };

  useEffect(() => {
    load().catch((err) => flash('err', err.message));
  }, []);

  const cfg = (simState?.config ?? {}) as Record<string, unknown>;

  return (
    <div className="space-y-5">
      {notice && (
        <div className={`rounded-xl border px-4 py-2.5 text-xs font-semibold ${notice.kind === 'ok' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-rose-50 border-rose-200 text-rose-800'}`}>
          {notice.text}
        </div>
      )}

      {/* Top Quick Action */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-slate-200 rounded-2xl p-4">
        <div className="flex items-center gap-2">
          <Landmark className="w-5 h-5 text-amber-600" />
          <div>
            <h2 className="text-sm font-extrabold text-slate-900">National Banks, Currencies &amp; Market Simulator</h2>
            <p className="text-xs text-slate-600">
              Every app currency automatically gets a National Bank. Toggle currencies per bank and assign the Banker role to teachers or individual students.
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => load()} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-bold cursor-pointer">
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
          <button type="button" onClick={onOpenBankerConsole} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold cursor-pointer">
            <Building2 className="w-3.5 h-3.5" /> Open Banker Console
          </button>
        </div>
      </div>

      {/* Market Simulator Control Center */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold flex items-center gap-1.5">
            <Play className="w-4 h-4 text-indigo-600" /> Market Simulator Control Center
          </h3>
          <div className="flex flex-wrap gap-2 text-xs font-mono">
            <span className="px-2 py-0.5 rounded bg-slate-100">Day {String(cfg.day_number ?? 1)} / 140</span>
            <span className="px-2 py-0.5 rounded bg-slate-100">Tick #{String(cfg.tick_index ?? 0)}</span>
            <span className="px-2 py-0.5 rounded bg-purple-100 text-purple-900">
              Admin Traffic T(t): {Number(cfg.traffic_t ?? 0.5).toFixed(3)}
            </span>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 items-center">
          <button type="button" onClick={async () => { await apiAdvanceSimTick(0); flash('ok', 'Advanced market tick.'); await load(); }} className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-bold cursor-pointer">
            Advance 15m Tick
          </button>
          <button type="button" onClick={async () => { const r = await apiRunSimSettlement(); flash('ok', `Daily settlement done (ELM minted: ${String(r.elmMinted)}, OHM dist: ${String(r.ohmDistributed)}).`); await load(); }} className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold cursor-pointer">
            Run 10 PM Settlement
          </button>
          <button type="button" onClick={async () => { await apiUpdateSimConfig({ paused: !cfg.paused }); await load(); }} className="px-3 py-1.5 rounded-lg bg-slate-800 text-white text-xs font-bold cursor-pointer">
            {cfg.paused ? 'Resume Loop' : 'Pause Loop'}
          </button>
          <button type="button" onClick={async () => { await apiUpdateSimConfig({ elmMerchantBurnEnabled: !cfg.elm_merchant_burn_enabled }); await load(); }} className="px-3 py-1.5 rounded-lg bg-amber-100 text-amber-900 text-xs font-bold cursor-pointer">
            ELM 0.25% Burn: {cfg.elm_merchant_burn_enabled ? 'ON' : 'OFF'}
          </button>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          {(simState?.treasuries ?? []).map((t) => (
            <div key={t.account_key} className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs">
              <div className="text-[10px] font-bold text-slate-500">{t.account_key}</div>
              <div className="font-mono font-bold text-slate-900">{Number(t.balance).toFixed(2)} {t.symbol}</div>
            </div>
          ))}
        </div>
        <div className="flex flex-wrap gap-2 items-center border-t border-slate-200 pt-2">
          <span className="text-xs font-bold text-slate-600">Grant Starting Exchange Funds:</span>
          <input type="text" value={grantAcc} onChange={(e) => setGrantAcc(e.target.value)} placeholder="Account #" className="w-28 rounded border border-slate-300 px-2 py-1 text-xs font-mono" />
          <select value={grantSym} onChange={(e) => setGrantSym(e.target.value)} className="rounded border border-slate-300 px-2 py-1 text-xs">
            {['DELTA', 'GOLD', 'SILVER', 'BRONZE', 'ELM', 'OHM', 'PRV'].map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <input type="number" value={grantAmt} onChange={(e) => setGrantAmt(Number(e.target.value))} className="w-24 rounded border border-slate-300 px-2 py-1 text-xs font-mono" />
          <button type="button" onClick={async () => { try { await apiGrantSimBalance(grantAcc.trim(), grantSym, grantAmt); flash('ok', `Granted ${grantAmt} ${grantSym} to #${grantAcc}.`); } catch (err) { flash('err', err instanceof Error ? err.message : 'Failed'); } }} className="px-3 py-1 rounded bg-slate-900 text-white text-xs font-bold cursor-pointer">
            Grant
          </button>
        </div>
      </section>

      {/* Banker Role Toggle Panel (Teachers & Individual Students) */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold flex items-center gap-1.5">
            <UserCheck className="w-4 h-4 text-emerald-600" /> Toggle Banker Role (Teachers &amp; Individual Students)
          </h3>
          <select value={selectedBankForStaff} onChange={(e) => setSelectedBankForStaff(e.target.value)} className="rounded border border-slate-300 px-2.5 py-1 text-xs font-bold">
            {banks.filter((b) => b.status === 'ACTIVE').map((b) => (
              <option key={b.id} value={b.id}>{b.name} ({b.shortCode})</option>
            ))}
          </select>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2 max-h-56 overflow-y-auto">
          {candidates.map((c) => {
            const active = c.bankerBankIds.includes(selectedBankForStaff);
            return (
              <button
                key={c.accountNumber}
                type="button"
                onClick={async () => {
                  try {
                    await apiToggleBankerRole(selectedBankForStaff, c.accountNumber, !active);
                    flash('ok', `Banker role ${!active ? 'enabled' : 'removed'} for #${c.accountNumber}.`);
                    await load();
                  } catch (err) {
                    flash('err', err instanceof Error ? err.message : 'Failed');
                  }
                }}
                className={`rounded-lg border px-2.5 py-1.5 text-left text-xs cursor-pointer ${
                  active ? 'bg-amber-50 border-amber-400 text-amber-900' : 'bg-white border-slate-200 text-slate-700'
                }`}
              >
                <div className="font-mono font-bold">#{c.accountNumber}</div>
                <div className="text-[10px] uppercase">{c.role} • {active ? 'BANKER ON' : 'OFF'}</div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Banks Grid with Individual Currency Toggles */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-slate-200 rounded-xl p-3">
          <div className="flex flex-wrap gap-2 items-center">
            <span className="text-xs font-bold">Seed Vault Coins:</span>
            <select value={seedBankId} onChange={(e) => setSeedBankId(e.target.value)} className="rounded border border-slate-300 px-2 py-1 text-xs">
              {banks.filter((b) => b.status === 'ACTIVE').map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
            <select value={seedMetal} onChange={(e) => setSeedMetal(e.target.value as MetalCurrency)} className="rounded border border-slate-300 px-2 py-1 text-xs">
              {METALS.map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
            <input type="number" min={0} value={seedCoins} onChange={(e) => setSeedCoins(Math.max(0, Number(e.target.value)))} className="w-20 rounded border border-slate-300 px-2 py-1 text-xs" />
            <button type="button" onClick={async () => { await apiSeedBankReserves(seedBankId, seedMetal, seedCoins); flash('ok', `Set ${seedMetal} vault to ${seedCoins} coin(s).`); await load(); }} className="px-3 py-1 rounded bg-emerald-600 text-white text-xs font-bold cursor-pointer">
              Set Vault Coins
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {banks.map((b) => (
            <div key={b.id} className={`bg-white border rounded-2xl p-4 space-y-3 ${b.status === 'ACTIVE' ? 'border-slate-200' : 'border-slate-300 opacity-65'}`}>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-extrabold text-sm flex items-center gap-1.5">
                    {b.name}
                    <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100">{b.shortCode}</span>
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {b.isNational ? 'National Bank' : 'Custom Bank'} • Status: {b.status} • Leverage: {b.reserveMultiplier}:1
                  </div>
                </div>
                {isAdmin && b.status === 'ACTIVE' && (
                  <label className="flex items-center gap-1 text-[10px] font-bold">
                    <input
                      type="checkbox"
                      checked={mergeIds.includes(b.id)}
                      onChange={(e) =>
                        setMergeIds((p) => (e.target.checked ? [...p, b.id] : p.filter((x) => x !== b.id)))
                      }
                    />
                    Merge
                  </label>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2 text-[11px]">
                {b.reserves.map((r) => (
                  <div key={r.metal} className={`rounded border p-2 ${r.underReserved ? 'border-rose-400 bg-rose-50' : 'border-slate-200 bg-slate-50'}`}>
                    <div className="font-bold">{r.metal}</div>
                    <div>Coins: {r.verifiedCoinCount}</div>
                    <div>Out: {r.outstandingValue}/{r.maxIssuableValue}</div>
                  </div>
                ))}
              </div>

              <div>
                <div className="text-[10px] font-bold uppercase text-slate-500 mb-1">Enabled Currencies (click to toggle)</div>
                <div className="flex flex-wrap gap-1">
                  {allCurrencies.map((code) => {
                    const entry = b.currencies.find((c) => c.currencyCode === code);
                    const on = entry?.enabled ?? false;
                    return (
                      <button
                        key={code}
                        type="button"
                        disabled={b.status !== 'ACTIVE'}
                        onClick={async () => {
                          await apiUpdateBank(b.id, { currencyCode: code, enabled: !on });
                          await load();
                        }}
                        className={`px-2 py-0.5 rounded text-[10px] font-bold border cursor-pointer ${
                          on ? 'bg-indigo-600 border-indigo-600 text-white' : 'bg-white border-slate-300 text-slate-500'
                        }`}
                      >
                        {code}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Admin Only: Create Custom Bank & Atomic Bank Merger */}
      {isAdmin && (
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <h3 className="text-sm font-extrabold">Create Custom Classroom Bank (up to 6 active)</h3>
            <div className="flex flex-wrap gap-2">
              <input type="text" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Bank Name" className="flex-1 rounded border border-slate-300 px-2.5 py-1.5 text-xs" />
              <input type="text" value={newCode} onChange={(e) => setNewCode(e.target.value)} placeholder="CODE" className="w-24 rounded border border-slate-300 px-2.5 py-1.5 text-xs font-mono uppercase" />
              <input type="number" step="0.5" min={1} max={5} value={newMult} onChange={(e) => setNewMult(Number(e.target.value))} className="w-16 rounded border border-slate-300 px-2 py-1.5 text-xs" />
              <button
                type="button"
                onClick={async () => {
                  try {
                    await apiCreateCustomBank({ name: newName, shortCode: newCode, reserveMultiplier: newMult });
                    setNewName('');
                    setNewCode('');
                    flash('ok', 'Custom bank created!');
                    await load();
                  } catch (err) {
                    flash('err', err instanceof Error ? err.message : 'Failed');
                  }
                }}
                className="px-3 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-bold cursor-pointer"
              >
                Create Bank
              </button>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <h3 className="text-sm font-extrabold flex items-center gap-1.5">
              <GitMerge className="w-4 h-4 text-purple-600" /> Atomic Bank Merger ({mergeIds.length} selected)
            </h3>
            <div className="flex flex-wrap gap-2">
              <input type="text" value={mergeName} onChange={(e) => setMergeName(e.target.value)} placeholder="Merged Bank Name" className="flex-1 rounded border border-slate-300 px-2.5 py-1.5 text-xs" />
              <input type="text" value={mergeCode} onChange={(e) => setMergeCode(e.target.value)} placeholder="CODE" className="w-24 rounded border border-slate-300 px-2.5 py-1.5 text-xs font-mono uppercase" />
              <button
                type="button"
                disabled={mergeIds.length < 2}
                onClick={async () => {
                  try {
                    await apiMergeBanks({ sourceBankIds: mergeIds, newName: mergeName, newShortCode: mergeCode, newReserveMultiplier: 5.0 });
                    setMergeIds([]);
                    setMergeName('');
                    setMergeCode('');
                    flash('ok', 'Banks merged atomically! All prior QR bills remain valid.');
                    await load();
                  } catch (err) {
                    flash('err', err instanceof Error ? err.message : 'Merge failed');
                  }
                }}
                className="px-3 py-1.5 rounded-lg bg-purple-600 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
              >
                Execute Merger
              </button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
