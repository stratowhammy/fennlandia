import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  CheckCircle2,
  Landmark,
  Printer,
  QrCode,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {
  apiDownloadMintPdf,
  apiGetBankOverview,
  apiGetMyBanking,
  apiIssueMintBatch,
  apiListBanks,
  apiMarkBillSpent,
  apiMintBills,
  apiOpenDepositCycle,
  apiOriginateLoan,
  apiPaperWithdrawal,
  apiRecordCoinDeposit,
  apiRepayLoan,
  apiRunApr,
  apiScanBillIntoCycle,
  apiSelectPrimaryBank,
  apiSubmitCycle,
  apiUpdateAprConfig,
  apiVerifyCycle,
  apiVerifyPublicSerial,
  type BankInfo,
  type BillVerifyResult,
  type MetalCurrency,
} from '../api/bankingClient';
import type { PlatformUser } from '../api/client';

interface BankingPortalProps {
  user: PlatformUser;
  onBack: () => void;
  defaultTab?: 'accounts' | 'verify' | 'banker';
}

const METALS: MetalCurrency[] = ['BRONZE', 'SILVER', 'GOLD'];

function playBeep(ok: boolean) {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    osc.type = ok ? 'sine' : 'sawtooth';
    osc.frequency.value = ok ? 680 : 210;
    osc.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + (ok ? 0.14 : 0.3));
  } catch {
    // Ignore audio restrictions
  }
}

export const BankingPortal: React.FC<BankingPortalProps> = ({ user, onBack, defaultTab = 'accounts' }) => {
  const canOperateBank = user.role === 'admin' || Boolean(user.isBanker);
  const [tab, setTab] = useState<'accounts' | 'verify' | 'banker'>(
    defaultTab === 'banker' && canOperateBank ? 'banker' : defaultTab
  );
  const [banks, setBanks] = useState<BankInfo[]>([]);
  const [myData, setMyData] = useState<Awaited<ReturnType<typeof apiGetMyBanking>> | null>(null);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Public serial lookup state
  const [serialInput, setSerialInput] = useState('');
  const [verifyResult, setVerifyResult] = useState<BillVerifyResult | null>(null);

  // Banker Console state
  const [activeBankId, setActiveBankId] = useState<string>('');
  const [overview, setOverview] = useState<Awaited<ReturnType<typeof apiGetBankOverview>> | null>(null);
  const [mintMetal, setMintMetal] = useState<MetalCurrency>('BRONZE');
  const [mintDenom, setMintDenom] = useState<number>(5);
  const [mintSheets, setMintSheets] = useState<number>(1);
  const [mintIssueNow, setMintIssueNow] = useState(false);

  // Kiosk & Cycle state
  const [depositorAccount, setDepositorAccount] = useState('');
  const [qrInput, setQrInput] = useState('');
  const [spentNote, setSpentNote] = useState('Classroom purchase');
  const [coinMetal, setCoinMetal] = useState<MetalCurrency>('BRONZE');
  const [coinQty, setCoinQty] = useState(1);
  const [scanBanner, setScanBanner] = useState<{ ok: boolean; text: string } | null>(null);
  const [verifyCounts, setVerifyCounts] = useState<{
    coins: Record<MetalCurrency, number>;
    bills: Record<MetalCurrency, number>;
  }>({
    coins: { BRONZE: 0, SILVER: 0, GOLD: 0 },
    bills: { BRONZE: 0, SILVER: 0, GOLD: 0 },
  });

  // Withdrawal & APR & Loan state
  const [wdCustomer, setWdCustomer] = useState('');
  const [wdMetal, setWdMetal] = useState<MetalCurrency>('BRONZE');
  const [selectedBillIds, setSelectedBillIds] = useState<string[]>([]);
  const [aprCurrency, setAprCurrency] = useState('BRONZE');
  const [aprRate, setAprRate] = useState(4);
  const [aprPeriod, setAprPeriod] = useState(new Date().toISOString().slice(0, 10));
  const [loanBorrower, setLoanBorrower] = useState('');
  const [loanCurrency, setLoanCurrency] = useState('BRONZE');
  const [loanPrincipal, setLoanPrincipal] = useState(10);
  const [loanApr, setLoanApr] = useState(6);

  const flash = (kind: 'ok' | 'err', text: string) => {
    setNotice({ kind, text });
    setTimeout(() => setNotice(null), 5000);
  };

  const loadAll = async () => {
    const [bRes, mRes] = await Promise.all([apiListBanks(), apiGetMyBanking()]);
    setBanks(bRes.banks);
    setMyData(mRes);
    if (!activeBankId) {
      const firstAllowed =
        user.role === 'admin'
          ? bRes.banks.find((b) => b.status === 'ACTIVE')?.id
          : user.bankerBanks?.[0]?.bankId;
      if (firstAllowed) setActiveBankId(firstAllowed);
    }
  };

  useEffect(() => {
    loadAll().catch((err) => flash('err', err.message));
  }, []);

  useEffect(() => {
    if (!activeBankId || !canOperateBank) return;
    apiGetBankOverview(activeBankId)
      .then(setOverview)
      .catch((err) => flash('err', err.message));
  }, [activeBankId, canOperateBank]);

  const activeCycle = overview?.cycles.find((c) => c.status === 'OPEN') ?? null;
  const pendingVerifyCycles = (overview?.cycles ?? []).filter((c) => c.status === 'PENDING_VERIFICATION');

  const handleSelectBank = async (bankId: string) => {
    try {
      const res = await apiSelectPrimaryBank(bankId);
      const synced = Object.keys(res.syncedCurrencies);
      flash(
        'ok',
        synced.length > 0
          ? `Bank selected! Deposited existing balances for: ${synced.join(', ')}.`
          : 'Primary bank updated!'
      );
      await loadAll();
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Could not select bank.');
    }
  };

  const handleVerifySerial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!serialInput.trim()) return;
    try {
      const res = await apiVerifyPublicSerial(serialInput);
      setVerifyResult(res);
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Could not verify serial.');
    }
  };

  const refreshOverview = async () => {
    if (activeBankId) {
      setOverview(await apiGetBankOverview(activeBankId));
    }
  };

  const handleMint = async () => {
    if (!activeBankId) return;
    try {
      const res = await apiMintBills(activeBankId, {
        metal: mintMetal,
        denomination: mintDenom,
        sheetCount: mintSheets,
        issueImmediately: mintIssueNow,
      });
      await apiDownloadMintPdf(activeBankId, res.batchId);
      flash('ok', `Printed ${res.billCount} bills (${res.denomination} ${mintMetal} each = ${res.totalValue} total)!`);
      await refreshOverview();
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Minting failed.');
    }
  };

  const handleScanDeposit = async () => {
    if (!activeBankId || !activeCycle || !qrInput.trim() || !depositorAccount.trim()) {
      flash('err', 'Open a cycle, enter a student account number, and scan a QR code.');
      return;
    }
    try {
      const res = await apiScanBillIntoCycle(activeBankId, String(activeCycle.id), qrInput.trim(), depositorAccount.trim());
      setScanBanner({ ok: res.ok, text: res.message });
      playBeep(res.ok);
      setQrInput('');
      await refreshOverview();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Invalid QR scan.';
      setScanBanner({ ok: false, text: msg });
      playBeep(false);
    }
  };

  const handleMarkSpent = async () => {
    if (!activeBankId || !qrInput.trim()) return;
    try {
      const res = await apiMarkBillSpent(activeBankId, qrInput.trim(), spentNote);
      setScanBanner({ ok: res.ok, text: res.message });
      playBeep(res.ok);
      setQrInput('');
      await refreshOverview();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not mark bill spent.';
      setScanBanner({ ok: false, text: msg });
      playBeep(false);
    }
  };

  const allowedBankerBanks =
    user.role === 'admin'
      ? banks.filter((b) => b.status === 'ACTIVE')
      : banks.filter((b) => (user.bankerBanks ?? []).some((bb) => bb.bankId === b.id));

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-slate-900">
      <header className="bg-slate-900 text-white px-4 py-3 border-b border-slate-800">
        <div className="max-w-[1320px] mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back
            </button>
            <div className="flex items-center gap-2">
              <Landmark className="w-5 h-5 text-amber-400" />
              <span className="font-bold text-sm">Fennlandia National Banking</span>
              <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-[11px] font-mono text-emerald-300">
                #{user.accountNumber}
              </span>
              {canOperateBank && (
                <span className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/40 text-[10px] font-bold text-amber-200 uppercase">
                  Banker
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setTab('accounts')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${tab === 'accounts' ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-300'}`}
            >
              My Bank &amp; Accounts
            </button>
            <button
              type="button"
              onClick={() => setTab('verify')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${tab === 'verify' ? 'bg-emerald-600 text-white' : 'bg-slate-800 text-slate-300'}`}
            >
              Verify a Bill
            </button>
            {canOperateBank && (
              <button
                type="button"
                onClick={() => setTab('banker')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${tab === 'banker' ? 'bg-amber-600 text-white' : 'bg-slate-800 text-slate-300'}`}
              >
                Banker Console
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-[1320px] mx-auto p-4 md:p-6 space-y-5">
        {notice && (
          <div
            className={`rounded-xl border px-4 py-2.5 text-xs font-semibold ${
              notice.kind === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            {notice.text}
          </div>
        )}

        {/* TAB 1: MY BANK & ACCOUNTS */}
        {tab === 'accounts' && (
          <div className="space-y-5">
            <section className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-extrabold text-slate-900">Choose Your Bank</h2>
                  <p className="text-xs text-slate-600">
                    Pick a national or classroom bank. Any currencies you earn across your apps are automatically deposited into your account there.
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {banks.filter((b) => b.status === 'ACTIVE').map((b) => {
                  const isPrimary = myData?.primaryBankId === b.id;
                  const enabledList = b.currencies.filter((c) => c.enabled).map((c) => c.currencyCode);
                  return (
                    <div
                      key={b.id}
                      className={`rounded-xl border p-4 flex flex-col justify-between gap-3 ${
                        isPrimary ? 'border-indigo-500 bg-indigo-50/40' : 'border-slate-200 bg-white'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-sm text-slate-900 flex items-center gap-1.5">
                            <Building2 className="w-4 h-4 text-indigo-600" /> {b.name}
                          </span>
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                            {b.shortCode}
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 mt-1">
                          Reserve ratio: up to {b.reserveMultiplier}:1 • {b.isNational ? 'National Bank' : 'Classroom Bank'}
                        </div>
                        <div className="flex flex-wrap gap-1 mt-2">
                          {enabledList.map((code) => (
                            <span key={code} className="px-1.5 py-0.5 rounded bg-slate-100 text-[10px] font-bold text-slate-700">
                              {code}
                            </span>
                          ))}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleSelectBank(b.id)}
                        className={`w-full py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                          isPrimary
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-900 hover:bg-slate-800 text-white'
                        }`}
                      >
                        {isPrimary ? 'Primary Bank Selected' : 'Select as My Bank'}
                      </button>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-3">
                <h3 className="text-sm font-extrabold text-slate-900">Your Bank Balances</h3>
                {!myData?.accounts.length ? (
                  <p className="text-xs text-slate-500">Pick a bank above to open your accounts.</p>
                ) : (
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-100 text-left">
                        <th className="p-2 border border-slate-200">Bank</th>
                        <th className="p-2 border border-slate-200">Currency</th>
                        <th className="p-2 border border-slate-200 text-right">Balance</th>
                        <th className="p-2 border border-slate-200 text-right">Pending</th>
                      </tr>
                    </thead>
                    <tbody>
                      {myData.accounts.map((a) => (
                        <tr key={a.id}>
                          <td className="p-2 border border-slate-200 font-medium">{a.bank_name}</td>
                          <td className="p-2 border border-slate-200 font-mono font-bold">{a.currency_code}</td>
                          <td className="p-2 border border-slate-200 text-right font-mono font-bold text-emerald-700">
                            {Number(a.balance).toFixed(2)}
                          </td>
                          <td className="p-2 border border-slate-200 text-right font-mono text-amber-700">
                            {Number(a.pending_balance) > 0 ? Number(a.pending_balance).toFixed(2) : '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>

              <div className="bg-white border border-slate-200 rounded-2xl p-5 shadow-xs space-y-3">
                <h3 className="text-sm font-extrabold text-slate-900">Recent Bank Activity</h3>
                {!myData?.ledger.length ? (
                  <p className="text-xs text-slate-500">No deposits, withdrawals, or interest recorded yet.</p>
                ) : (
                  <div className="max-h-72 overflow-y-auto space-y-2">
                    {myData.ledger.map((l) => (
                      <div key={l.id} className="border border-slate-200 rounded-lg p-2.5 flex items-center justify-between gap-2 text-xs">
                        <div>
                          <div className="font-semibold text-slate-900">{l.note || l.entry_type}</div>
                          <div className="text-[11px] text-slate-500">{l.bank_name} • {l.currency_code}</div>
                        </div>
                        <span className={`font-mono font-bold ${Number(l.amount_delta) >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                          {Number(l.amount_delta) >= 0 ? '+' : ''}{Number(l.amount_delta).toFixed(2)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </section>
          </div>
        )}

        {/* TAB 2: PUBLIC BILL SERIAL VERIFICATION */}
        {tab === 'verify' && (
          <section className="max-w-xl mx-auto bg-white border border-slate-200 rounded-2xl p-6 shadow-xs space-y-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-6 h-6 text-emerald-600" />
              <div>
                <h2 className="text-base font-extrabold text-slate-900">Bill Authenticity Checker</h2>
                <p className="text-xs text-slate-600">
                  Enter the printed serial number (for example: <span className="font-mono">BRZ-4K9M-7X2P</span>) to check whether a paper bill is real and in circulation.
                </p>
              </div>
            </div>
            <form onSubmit={handleVerifySerial} className="flex gap-2">
              <input
                type="text"
                value={serialInput}
                onChange={(e) => setSerialInput(e.target.value)}
                placeholder="BRZ-XXXX-XXXX"
                className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm font-mono uppercase"
              />
              <button type="submit" className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold cursor-pointer">
                Check Bill
              </button>
            </form>

            {verifyResult && (
              <div
                className={`rounded-xl border p-4 space-y-1.5 ${
                  verifyResult.legitimateInCirculation
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                    : verifyResult.found
                      ? 'bg-amber-50 border-amber-300 text-amber-900'
                      : 'bg-rose-50 border-rose-300 text-rose-900'
                }`}
              >
                <div className="flex items-center gap-2 font-extrabold text-sm">
                  {verifyResult.legitimateInCirculation ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                  ) : verifyResult.found ? (
                    <AlertTriangle className="w-5 h-5 text-amber-600" />
                  ) : (
                    <XCircle className="w-5 h-5 text-rose-600" />
                  )}
                  <span>
                    {verifyResult.legitimateInCirculation
                      ? 'VALID — IN CIRCULATION'
                      : verifyResult.found
                        ? `NOT IN CIRCULATION — ${verifyResult.status}`
                        : 'UNRECOGNIZED / POSSIBLE COUNTERFEIT'}
                  </span>
                </div>
                {verifyResult.found && (
                  <div className="text-xs space-y-0.5">
                    <div>Stamped Value: <strong>{verifyResult.valueLabel}</strong></div>
                    <div>Current Bank: <strong>{verifyResult.currentBankName}</strong></div>
                    <div>Originally Issued By: <strong>{verifyResult.issuingBankName}</strong></div>
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        {/* TAB 3: BANKER CONSOLE */}
        {tab === 'banker' && canOperateBank && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-slate-200 rounded-2xl p-4">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-600">Operating Bank:</span>
                <select
                  value={activeBankId}
                  onChange={(e) => setActiveBankId(e.target.value)}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-bold"
                >
                  {allowedBankerBanks.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name} ({b.shortCode})
                    </option>
                  ))}
                </select>
              </div>
              <div className="text-xs text-slate-500">
                Reminder: Physical coins never leave the vault — only paper bills representing coinage are withdrawn.
              </div>
            </div>

            {overview && (
              <>
                {/* Reserve Cards */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {overview.reserves.map((r) => (
                    <div
                      key={r.metal}
                      className={`rounded-2xl border p-4 bg-white space-y-1.5 ${
                        r.underReserved ? 'border-rose-400 bg-rose-50/40' : 'border-slate-200'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-extrabold text-sm">{r.metal} Vault</span>
                        {r.underReserved && (
                          <span className="px-2 py-0.5 rounded bg-rose-600 text-white text-[10px] font-bold">
                            UNDER RESERVED
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-700">Verified Coins: <strong>{r.verifiedCoinCount}</strong></div>
                      <div className="text-xs text-slate-700">
                        Leverage Cap ({r.reserveMultiplier}:1): <strong>{r.maxIssuableValue}</strong> total value
                      </div>
                      <div className="text-xs text-slate-700">
                        Outstanding Paper Value: <strong>{r.outstandingValue}</strong> ({r.outstandingBillCount} bills)
                      </div>
                      <div className="text-xs text-emerald-700 font-bold">
                        Mintable Remaining: {r.remainingMintableValue} value
                      </div>
                    </div>
                  ))}
                </div>

                {/* Mint & Print 8-Up PDF Bills */}
                <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                  <div className="flex items-center gap-2">
                    <Printer className="w-5 h-5 text-indigo-600" />
                    <h3 className="text-sm font-extrabold">Mint &amp; Print 8-Up Paper Bills (Unique QR + Serial)</h3>
                  </div>
                  <div className="grid grid-cols-2 md:grid-cols-5 gap-3 items-end">
                    <label className="text-xs font-semibold space-y-1 block">
                      <span>Metal</span>
                      <select value={mintMetal} onChange={(e) => setMintMetal(e.target.value as MetalCurrency)} className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs">
                        {METALS.map((m) => <option key={m} value={m}>{m}</option>)}
                      </select>
                    </label>
                    <label className="text-xs font-semibold space-y-1 block">
                      <span>Stamped Value</span>
                      <select value={mintDenom} onChange={(e) => setMintDenom(Number(e.target.value))} className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs">
                        {[1, 2, 5, 10, 20].map((d) => <option key={d} value={d}>{d} {mintMetal}</option>)}
                      </select>
                    </label>
                    <label className="text-xs font-semibold space-y-1 block">
                      <span>Sheets (8 bills each)</span>
                      <input type="number" min={1} max={25} value={mintSheets} onChange={(e) => setMintSheets(Math.max(1, Number(e.target.value)))} className="w-full rounded-lg border border-slate-300 px-2.5 py-2 text-xs" />
                    </label>
                    <label className="flex items-center gap-2 text-xs font-semibold pb-2">
                      <input type="checkbox" checked={mintIssueNow} onChange={(e) => setMintIssueNow(e.target.checked)} />
                      Mark in circulation immediately
                    </label>
                    <button type="button" onClick={handleMint} className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold cursor-pointer">
                      Mint &amp; Download PDF
                    </button>
                  </div>
                  {overview.batches.length > 0 && (
                    <div className="pt-2 space-y-1.5">
                      {overview.batches.slice(0, 6).map((b) => (
                        <div key={b.id} className="flex flex-wrap items-center justify-between gap-2 text-xs border border-slate-200 rounded-lg px-3 py-2">
                          <span>
                            <strong>{b.bill_count} bills</strong> × <strong>{b.denomination} {b.metal}</strong> ({b.total_value} value) • {b.sheet_count} sheet(s)
                          </span>
                          <div className="flex gap-2">
                            <button type="button" onClick={() => apiDownloadMintPdf(activeBankId, b.id)} className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 font-bold cursor-pointer">
                              Reprint PDF
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                const r = await apiIssueMintBatch(activeBankId, b.id);
                                flash('ok', `Issued ${r.issuedCount} bill(s) to circulation.`);
                                await refreshOverview();
                              }}
                              className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-bold cursor-pointer"
                            >
                              Issue to Circulation
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* Kiosk QR Scanner & Daily Deposit Cycle */}
                <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-extrabold flex items-center gap-1.5">
                        <QrCode className="w-4 h-4 text-emerald-600" /> Kiosk Scanner &amp; Daily Cycle
                      </h3>
                      {!activeCycle ? (
                        <button
                          type="button"
                          onClick={async () => {
                            await apiOpenDepositCycle(activeBankId);
                            await refreshOverview();
                          }}
                          className="px-3 py-1 rounded-lg bg-emerald-600 text-white text-xs font-bold cursor-pointer"
                        >
                          Open Cycle
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={async () => {
                            await apiSubmitCycle(activeBankId, String(activeCycle.id));
                            flash('ok', 'Cycle submitted for second-banker verification!');
                            await refreshOverview();
                          }}
                          className="px-3 py-1 rounded-lg bg-amber-600 text-white text-xs font-bold cursor-pointer"
                        >
                          Submit Cycle for Verification
                        </button>
                      )}
                    </div>

                    {scanBanner && (
                      <div className={`rounded-lg px-3 py-2 text-xs font-bold ${scanBanner.ok ? 'bg-emerald-100 text-emerald-900' : 'bg-rose-100 text-rose-900'}`}>
                        {scanBanner.text}
                      </div>
                    )}

                    <div className="space-y-2">
                      <input
                        type="text"
                        value={depositorAccount}
                        onChange={(e) => setDepositorAccount(e.target.value)}
                        placeholder="Student Account # (for deposit)"
                        className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-mono"
                      />
                      <input
                        type="text"
                        value={qrInput}
                        onChange={(e) => setQrInput(e.target.value)}
                        placeholder="Scan QR payload (v1|...)"
                        className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-mono"
                      />
                      <div className="flex flex-wrap gap-2">
                        <button type="button" onClick={handleScanDeposit} className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-bold cursor-pointer">
                          Deposit Bill into Cycle
                        </button>
                        <input
                          type="text"
                          value={spentNote}
                          onChange={(e) => setSpentNote(e.target.value)}
                          placeholder="Purchase note"
                          className="rounded-lg border border-slate-300 px-2 py-1 text-xs flex-1 min-w-[120px]"
                        />
                        <button type="button" onClick={handleMarkSpent} className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold cursor-pointer">
                          Mark Spent
                        </button>
                      </div>
                    </div>

                    {activeCycle && (
                      <div className="border-t border-slate-200 pt-3 flex flex-wrap gap-2 items-center">
                        <select value={coinMetal} onChange={(e) => setCoinMetal(e.target.value as MetalCurrency)} className="rounded border border-slate-300 px-2 py-1 text-xs">
                          {METALS.map((m) => <option key={m} value={m}>{m}</option>)}
                        </select>
                        <input type="number" min={1} value={coinQty} onChange={(e) => setCoinQty(Math.max(1, Number(e.target.value)))} className="w-20 rounded border border-slate-300 px-2 py-1 text-xs" />
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              await apiRecordCoinDeposit(activeBankId, String(activeCycle.id), depositorAccount.trim(), coinMetal, coinQty);
                              flash('ok', `Recorded ${coinQty} physical ${coinMetal} coin(s) in cycle.`);
                              await refreshOverview();
                            } catch (err) {
                              flash('err', err instanceof Error ? err.message : 'Coin deposit failed.');
                            }
                          }}
                          className="px-3 py-1 rounded-lg bg-slate-900 text-white text-xs font-bold cursor-pointer"
                        >
                          Record Coin Deposit
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Second-Banker Verification Queue */}
                  <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                    <h3 className="text-sm font-extrabold">Dual-Control Cycle Verification</h3>
                    {pendingVerifyCycles.length === 0 ? (
                      <p className="text-xs text-slate-500">No cycles waiting for a second banker to verify.</p>
                    ) : (
                      pendingVerifyCycles.map((cyc) => {
                        const isOpener = cyc.opened_by === user.accountNumber;
                        return (
                          <div key={String(cyc.id)} className="border border-slate-200 rounded-xl p-3 space-y-2 text-xs">
                            <div className="font-bold">Cycle {String(cyc.id)} • Opened by #{String(cyc.opened_by)}</div>
                            <div className="grid grid-cols-3 gap-2">
                              {METALS.map((m) => (
                                <label key={m} className="block space-y-0.5">
                                  <span className="text-[10px] font-bold">{m} Coins</span>
                                  <input
                                    type="number"
                                    min={0}
                                    value={verifyCounts.coins[m]}
                                    onChange={(e) => setVerifyCounts((p) => ({ ...p, coins: { ...p.coins, [m]: Number(e.target.value) } }))}
                                    className="w-full rounded border border-slate-300 px-2 py-1"
                                  />
                                  <span className="text-[10px] font-bold">{m} Bills</span>
                                  <input
                                    type="number"
                                    min={0}
                                    value={verifyCounts.bills[m]}
                                    onChange={(e) => setVerifyCounts((p) => ({ ...p, bills: { ...p.bills, [m]: Number(e.target.value) } }))}
                                    className="w-full rounded border border-slate-300 px-2 py-1"
                                  />
                                </label>
                              ))}
                            </div>
                            <button
                              type="button"
                              disabled={isOpener && user.role !== 'admin'}
                              onClick={async () => {
                                try {
                                  const res = await apiVerifyCycle(
                                    activeBankId,
                                    String(cyc.id),
                                    verifyCounts.coins,
                                    verifyCounts.bills,
                                    user.role === 'admin' && isOpener
                                  );
                                  flash(res.status === 'VERIFIED_CLOSED' ? 'ok' : 'err', res.message);
                                  await refreshOverview();
                                } catch (err) {
                                  flash('err', err instanceof Error ? err.message : 'Verification failed.');
                                }
                              }}
                              className="w-full py-1.5 rounded-lg bg-emerald-600 disabled:opacity-50 text-white font-bold cursor-pointer"
                            >
                              {isOpener && user.role !== 'admin' ? 'Cannot Verify Your Own Cycle' : 'Confirm Counts & Commit Deposits'}
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                </section>

                {/* Paper-Only Withdrawal & APR / Loans */}
                <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                    <h3 className="text-sm font-extrabold">Paper-Only Bill Withdrawal</h3>
                    <div className="flex gap-2">
                      <input type="text" value={wdCustomer} onChange={(e) => setWdCustomer(e.target.value)} placeholder="Customer Account #" className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs font-mono" />
                      <select value={wdMetal} onChange={(e) => { setWdMetal(e.target.value as MetalCurrency); setSelectedBillIds([]); }} className="rounded-lg border border-slate-300 px-2 py-1.5 text-xs">
                        {METALS.map((m) => <option key={m} value={m}>{m}</option>)}
                      </select>
                    </div>
                    <div className="max-h-36 overflow-y-auto space-y-1">
                      {overview.availableBills.filter((b) => b.metal === wdMetal).slice(0, 20).map((b) => (
                        <label key={b.id} className="flex items-center gap-2 text-xs border border-slate-100 rounded px-2 py-1">
                          <input
                            type="checkbox"
                            checked={selectedBillIds.includes(b.id)}
                            onChange={(e) =>
                              setSelectedBillIds((prev) =>
                                e.target.checked ? [...prev, b.id] : prev.filter((id) => id !== b.id)
                              )
                            }
                          />
                          <span className="font-mono">{b.public_serial}</span>
                          <span className="font-bold">{b.denomination} {b.metal}</span>
                          <span className="text-[10px] text-slate-500">({b.status})</span>
                        </label>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          const res = await apiPaperWithdrawal(activeBankId, wdCustomer.trim(), wdMetal, selectedBillIds);
                          flash('ok', `Dispensed ${res.dispensedCount} bill(s) (${res.totalValue} ${wdMetal}). New balance: ${res.balanceAfter}.`);
                          setSelectedBillIds([]);
                          await refreshOverview();
                        } catch (err) {
                          flash('err', err instanceof Error ? err.message : 'Withdrawal failed.');
                        }
                      }}
                      className="px-4 py-1.5 rounded-lg bg-slate-900 text-white text-xs font-bold cursor-pointer"
                    >
                      Dispense Selected Paper Bills
                    </button>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
                    <h3 className="text-sm font-extrabold">APR Interest &amp; Loans</h3>
                    <div className="flex flex-wrap gap-2 items-center">
                      <select value={aprCurrency} onChange={(e) => setAprCurrency(e.target.value)} className="rounded border border-slate-300 px-2 py-1 text-xs">
                        {METALS.map((m) => <option key={m} value={m}>{m}</option>)}
                      </select>
                      <input type="number" step="0.5" value={aprRate} onChange={(e) => setAprRate(Number(e.target.value))} className="w-20 rounded border border-slate-300 px-2 py-1 text-xs" />
                      <input type="text" value={aprPeriod} onChange={(e) => setAprPeriod(e.target.value)} className="w-28 rounded border border-slate-300 px-2 py-1 text-xs font-mono" />
                      <button
                        type="button"
                        onClick={async () => {
                          await apiUpdateAprConfig(activeBankId, { currencyCode: aprCurrency, aprPercent: aprRate, compoundingFrequency: 'MANUAL', enabled: true });
                          const r = await apiRunApr(activeBankId, aprCurrency, aprPeriod);
                          flash('ok', r.alreadyRan ? `APR already ran for ${aprPeriod}.` : `Credited ${r.totalInterestCredited} ${aprCurrency} to ${r.accountsCreditedCount} account(s).`);
                          await refreshOverview();
                        }}
                        className="px-3 py-1 rounded bg-emerald-600 text-white text-xs font-bold cursor-pointer"
                      >
                        Save &amp; Run APR
                      </button>
                    </div>
                    <div className="border-t border-slate-200 pt-2 flex flex-wrap gap-2 items-center">
                      <input type="text" value={loanBorrower} onChange={(e) => setLoanBorrower(e.target.value)} placeholder="Borrower #" className="w-24 rounded border border-slate-300 px-2 py-1 text-xs font-mono" />
                      <select value={loanCurrency} onChange={(e) => setLoanCurrency(e.target.value)} className="rounded border border-slate-300 px-2 py-1 text-xs">
                        {METALS.map((m) => <option key={m} value={m}>{m}</option>)}
                      </select>
                      <input type="number" value={loanPrincipal} onChange={(e) => setLoanPrincipal(Number(e.target.value))} className="w-20 rounded border border-slate-300 px-2 py-1 text-xs" />
                      <input type="number" value={loanApr} onChange={(e) => setLoanApr(Number(e.target.value))} className="w-16 rounded border border-slate-300 px-2 py-1 text-xs" />
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            await apiOriginateLoan(activeBankId, { borrowerAccount: loanBorrower.trim(), currencyCode: loanCurrency, principal: loanPrincipal, aprPercent: loanApr, termDays: 30 });
                            flash('ok', `Issued ${loanPrincipal} ${loanCurrency} loan to #${loanBorrower}.`);
                            await refreshOverview();
                          } catch (err) {
                            flash('err', err instanceof Error ? err.message : 'Loan failed.');
                          }
                        }}
                        className="px-3 py-1 rounded bg-indigo-600 text-white text-xs font-bold cursor-pointer"
                      >
                        Issue Loan
                      </button>
                    </div>
                    {overview.loans.slice(0, 4).map((ln) => (
                      <div key={String(ln.id)} className="flex items-center justify-between text-xs border border-slate-100 rounded px-2 py-1">
                        <span>#{String(ln.borrower_account)} • {String(ln.remaining_balance)} {String(ln.currency_code)} ({String(ln.status)})</span>
                        {ln.status === 'ACTIVE' && (
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await apiRepayLoan(activeBankId, String(ln.id), Number(ln.remaining_balance));
                                flash('ok', 'Loan paid off.');
                                await refreshOverview();
                              } catch (err) {
                                flash('err', err instanceof Error ? err.message : 'Payment failed.');
                              }
                            }}
                            className="text-[11px] font-bold text-indigo-700 cursor-pointer"
                          >
                            Pay Off
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </section>
              </>
            )}
          </div>
        )}
      </main>
    </div>
  );
};
