import React, { useEffect, useState } from 'react';
import { Building2, Landmark, Play, RefreshCw, ShieldCheck, UserCheck } from 'lucide-react';
import {
  apiAdvanceSimTick,
  apiGetAdminSimState,
  apiGrantSimBalance,
  apiListBankerCandidates,
  apiListBanks,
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
const NRB_ID = 'bank-national-reserve';

export const StaffBankingPanel: React.FC<StaffBankingPanelProps> = ({ user, onOpenBankerConsole }) => {
  const isAdmin = user.role === 'admin';
  const [nrb, setNrb] = useState<BankInfo | null>(null);
  const [allCurrencies, setAllCurrencies] = useState<string[]>([]);
  const [candidates, setCandidates] = useState<Array<{ accountNumber: string; role: string; classId: string | null; bankerBankIds: string[] }>>([]);
  const [simState, setSimState] = useState<Awaited<ReturnType<typeof apiGetAdminSimState>> | null>(null);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Vault reserve seed
  const [seedMetal, setSeedMetal] = useState<MetalCurrency>('BRONZE');
  const [seedCoins, setSeedCoins] = useState(20);
  const [reserveMult, setReserveMult] = useState<number>(5.0);

  // Exchange grant
  const [grantAcc, setGrantAcc] = useState('');
  const [grantSym, setGrantSym] = useState('DELTA');
  const [grantAmt, setGrantAmt] = useState(500);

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
    const primaryBank = bRes.banks.find((b) => b.id === NRB_ID) ?? bRes.banks[0] ?? null;
    setNrb(primaryBank);
    if (primaryBank) setReserveMult(primaryBank.reserveMultiplier);
    setAllCurrencies(bRes.allCurrencies);
    setCandidates(cRes.users);
    setSimState(sRes);
  };

  useEffect(() => {
    load().catch((err) => flash('err', err.message));
  }, []);

  const cfg = (simState?.config ?? {}) as Record<string, unknown>;
  const bankId = nrb?.id ?? NRB_ID;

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
            <h2 className="text-sm font-extrabold text-slate-900">National Reserve Bank (NRB) &amp; Exchange Controls</h2>
            <p className="text-xs text-slate-600">
              All platform apps pay out in Delta (Δ). Manage the single National Reserve Bank, toggle the 7 game currencies, assign Bankers, and control the exchange loop.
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

      {/* Market Exchange Control Center */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold flex items-center gap-1.5">
            <Play className="w-4 h-4 text-indigo-600" /> Exchange Loop Control Center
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
          <span className="text-[11px] text-slate-500">
            Live exchange traffic pulses every ~3.5s while active
          </span>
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
          <span className="text-xs font-bold text-slate-600">Grant Account / Exchange Funds (Δ goes to overall account + Exchange):</span>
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

      {/* Single National Reserve Bank Vault, Leverage & 7-Currency Toggles */}
      {nrb && (
        <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-extrabold flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-amber-600" /> {nrb.name}
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100">{nrb.shortCode}</span>
              </h3>
              <p className="text-xs text-slate-500">
                Single central bank • Fractional reserve leverage: <strong>{nrb.reserveMultiplier}:1</strong> (up to 5:1)
              </p>
            </div>
            {isAdmin && (
              <div className="flex items-center gap-2 text-xs">
                <label className="font-bold text-slate-700" htmlFor="nrb-mult-slider">
                  Reserve Multiplier: <span className="font-mono">{reserveMult.toFixed(1)}×</span>
                </label>
                <input
                  id="nrb-mult-slider"
                  type="range"
                  min={1}
                  max={5}
                  step={0.5}
                  value={reserveMult}
                  onChange={(e) => setReserveMult(Number(e.target.value))}
                  className="w-28"
                />
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await apiUpdateBank(bankId, { reserveMultiplier: reserveMult });
                      flash('ok', `Reserve multiplier updated to ${reserveMult.toFixed(1)}:1.`);
                      await load();
                    } catch (err) {
                      flash('err', err instanceof Error ? err.message : 'Failed');
                    }
                  }}
                  className="px-2.5 py-1 rounded bg-slate-900 text-white text-xs font-bold cursor-pointer"
                >
                  Apply
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
            {nrb.reserves.map((r) => (
              <div key={r.metal} className={`rounded-xl border p-3 ${r.underReserved ? 'border-rose-400 bg-rose-50' : 'border-slate-200 bg-slate-50'}`}>
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-slate-900">{r.metal}</span>
                  <span className="font-mono font-bold text-indigo-700">
                    Δ{Number(r.deltaUnitPrice ?? 0).toFixed(2)} / coin
                  </span>
                </div>
                <div className="mt-1.5 text-slate-700">Vault Coins: <strong>{r.verifiedCoinCount}</strong></div>
                <div className="text-slate-700">Bills Out: <strong>{r.outstandingValue}</strong> / {r.maxIssuableValue}</div>
                <div className="text-[11px] font-mono text-slate-500 mt-1">
                  Live Bill Value: Δ{Number(r.outstandingDeltaValue ?? 0).toFixed(2)}
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-2 items-center border-t border-slate-200 pt-3">
            <span className="text-xs font-bold">Seed Vault Coins:</span>
            <select value={seedMetal} onChange={(e) => setSeedMetal(e.target.value as MetalCurrency)} className="rounded border border-slate-300 px-2 py-1 text-xs">
              {METALS.map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
            <input type="number" min={0} value={seedCoins} onChange={(e) => setSeedCoins(Math.max(0, Number(e.target.value)))} className="w-20 rounded border border-slate-300 px-2 py-1 text-xs" />
            <button type="button" onClick={async () => { await apiSeedBankReserves(bankId, seedMetal, seedCoins); flash('ok', `Set NRB ${seedMetal} vault to ${seedCoins} coin(s).`); await load(); }} className="px-3 py-1 rounded bg-emerald-600 text-white text-xs font-bold cursor-pointer">
              Set Vault Coins
            </button>
          </div>

          <div className="border-t border-slate-200 pt-3">
            <div className="text-[10px] font-bold uppercase text-slate-500 mb-1.5">Enabled Game Currencies (7 total — click to toggle)</div>
            <div className="flex flex-wrap gap-1.5">
              {allCurrencies.map((code) => {
                const entry = nrb.currencies.find((c) => c.currencyCode === code);
                const on = entry?.enabled ?? false;
                return (
                  <button
                    key={code}
                    type="button"
                    onClick={async () => {
                      await apiUpdateBank(bankId, { currencyCode: code, enabled: !on });
                      await load();
                    }}
                    className={`px-3 py-1 rounded-lg text-xs font-bold border cursor-pointer ${
                      on ? 'bg-indigo-600 border-indigo-600 text-white' : 'bg-white border-slate-300 text-slate-500'
                    }`}
                  >
                    {code}: {on ? 'ON' : 'OFF'}
                  </button>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {/* Banker Role Toggle Panel (Teachers & Individual Students) */}
      <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-extrabold flex items-center gap-1.5">
            <UserCheck className="w-4 h-4 text-emerald-600" /> Toggle Banker Role for National Reserve Bank
          </h3>
          <span className="text-[11px] text-slate-500">
            Works for teachers and individual student accounts
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2 max-h-56 overflow-y-auto">
          {candidates.map((c) => {
            const active = c.bankerBankIds.includes(bankId);
            return (
              <button
                key={c.accountNumber}
                type="button"
                onClick={async () => {
                  try {
                    await apiToggleBankerRole(bankId, c.accountNumber, !active);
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
    </div>
  );
};
