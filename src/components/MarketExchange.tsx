import React, { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRightLeft, Lock, Shield, TrendingDown, TrendingUp } from 'lucide-react';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import {
  apiBridgeBankMetal,
  apiElmMerchantPay,
  apiExecuteSimTrade,
  apiGetOrderBook,
  apiGetSimMarket,
  apiListBanks,
  apiStakeOhm,
  apiSubmitPrvTransfer,
  apiUnstakeOhm,
  type BankInfo,
  type SimMarketOverview,
  type TradeableSymbol,
} from '../api/bankingClient';
import type { PlatformUser } from '../api/client';

interface MarketExchangeProps {
  user: PlatformUser;
  onBack: () => void;
}

const PAIRS: TradeableSymbol[] = ['GOLD', 'SILVER', 'BRONZE', 'ELM', 'OHM', 'PRV'];

export const MarketExchange: React.FC<MarketExchangeProps> = ({ user, onBack }) => {
  const [market, setMarket] = useState<SimMarketOverview | null>(null);
  const [banks, setBanks] = useState<BankInfo[]>([]);
  const [selected, setSelected] = useState<TradeableSymbol>('GOLD');
  const [book, setBook] = useState<{ bids: Array<{ price: number; size: number }>; asks: Array<{ price: number; size: number }> }>({ bids: [], asks: [] });
  const [side, setSide] = useState<'buy' | 'sell'>('buy');
  const [qty, setQty] = useState(1);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Bridge state
  const [bridgeBankId, setBridgeBankId] = useState('');
  const [bridgeAsset, setBridgeAsset] = useState('BRONZE');
  const [bridgeAmt, setBridgeAmt] = useState(1);

  // PRV Private Transfer state (strictly current fee + 30m trend only — NO wave graph!)
  const [prvRecipient, setPrvRecipient] = useState('');
  const [prvAmount, setPrvAmount] = useState(1);
  const [prvMode, setPrvMode] = useState<'market' | 'custom'>('market');
  const [prvMaxFee, setPrvMaxFee] = useState(5.0);
  const [prvConfirmModal, setPrvConfirmModal] = useState<{ minMinutes: number; maxMinutes: number } | null>(null);

  // OHM & ELM state
  const [ohmAmt, setOhmAmt] = useState(1);
  const [elmAmt, setElmAmt] = useState(5);
  const [elmItem, setElmItem] = useState('Classroom Reward');

  const flash = (kind: 'ok' | 'err', text: string) => {
    setNotice({ kind, text });
    setTimeout(() => setNotice(null), 5000);
  };

  const load = async () => {
    const [m, b] = await Promise.all([apiGetSimMarket(), apiListBanks()]);
    setMarket(m);
    setBanks(b.banks.filter((x) => x.status === 'ACTIVE'));
    if (!bridgeBankId && b.banks.length > 0) {
      setBridgeBankId(user.primaryBankId || b.banks[0].id);
    }
  };

  useEffect(() => {
    load().catch((err) => flash('err', err.message));
  }, []);

  useEffect(() => {
    apiGetOrderBook(selected).then(setBook).catch(() => {});
  }, [selected, market?.tickIndex]);

  const activeAsset = market?.assets.find((a) => a.symbol === selected);
  const series = (market?.candles ?? []).filter((c) => c.symbol === selected);
  const isMetal = activeAsset?.asset_class === 'metal';
  const entryTaxNote = !isMetal && side === 'buy' ? '1.0% DELTA entry tax' : '0% platform tax';

  const handleTrade = async () => {
    try {
      const r = await apiExecuteSimTrade(selected, side, qty);
      flash(
        'ok',
        `${side.toUpperCase()} ${qty} ${selected} @ Δ${r.unitPriceDelta.toFixed(2)} (tax: Δ${r.entryTaxDelta.toFixed(2)}, protocol fee: ${r.protocolFeeAmount.toFixed(4)} ${selected})`
      );
      await load();
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Trade failed.');
    }
  };

  const handlePrvSend = async (confirmQueue = false) => {
    try {
      const r = await apiSubmitPrvTransfer({
        recipientAccount: prvRecipient.trim(),
        amount: prvAmount,
        mode: prvMode,
        maxFeePct: prvMode === 'custom' ? prvMaxFee : undefined,
        confirmQueue,
      });
      if (r.status === 'NEEDS_CONFIRMATION') {
        setPrvConfirmModal({ minMinutes: r.minMinutes ?? 10, maxMinutes: r.maxMinutes ?? 30 });
        return;
      }
      setPrvConfirmModal(null);
      flash(
        'ok',
        r.status === 'SETTLED'
          ? `PRV transfer completed! Fee paid: ${r.feePaid} PRV (${r.liveFeePct}%).`
          : `PRV transfer queued (estimated ${r.minMinutes}–${r.maxMinutes} minutes).`
      );
      await load();
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'PRV transfer failed.');
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-slate-900">
      <header className="bg-slate-900 text-white px-4 py-3 border-b border-slate-800">
        <div className="max-w-[1320px] mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <button type="button" onClick={onBack} className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold cursor-pointer">
              <ArrowLeft className="w-3.5 h-3.5" /> Back
            </button>
            <span className="font-bold text-sm">Fennlandia Market Simulator (Delta Δ Exchange)</span>
          </div>
          {market && (
            <div className="flex items-center gap-2 text-xs font-mono">
              <span className="px-2 py-0.5 rounded bg-slate-800 text-amber-300">Day {market.dayNumber} / 140</span>
              <span className="px-2 py-0.5 rounded bg-slate-800 text-emerald-300">
                Δ{(market.balances.DELTA?.balance ?? 0).toFixed(2)}
              </span>
            </div>
          )}
        </div>
      </header>

      <main className="max-w-[1320px] mx-auto p-4 md:p-6 space-y-5">
        {notice && (
          <div className={`rounded-xl border px-4 py-2.5 text-xs font-semibold ${notice.kind === 'ok' ? 'bg-emerald-50 border-emerald-200 text-emerald-800' : 'bg-rose-50 border-rose-200 text-rose-800'}`}>
            {notice.text}
          </div>
        )}

        {/* Spot Pair Selector */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          {PAIRS.map((sym) => {
            const a = market?.assets.find((x) => x.symbol === sym);
            const chg = a && a.prev_price > 0 ? ((a.current_price - a.prev_price) / a.prev_price) * 100 : 0;
            return (
              <button
                key={sym}
                type="button"
                onClick={() => setSelected(sym)}
                className={`rounded-xl border p-3 text-left cursor-pointer transition ${
                  selected === sym ? 'border-indigo-600 bg-indigo-50/60 shadow-xs' : 'border-slate-200 bg-white hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-extrabold text-xs">{sym}/Δ</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                    {a?.asset_class === 'metal' ? 'Metal' : 'Digital'}
                  </span>
                </div>
                <div className="font-mono font-bold text-sm mt-1">Δ{Number(a?.current_price ?? 0).toFixed(2)}</div>
                <div className={`text-[10px] font-mono ${chg >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                  {chg >= 0 ? '+' : ''}{chg.toFixed(2)}%
                </div>
              </button>
            );
          })}
        </div>

        {/* Chart + Trade Ticket + Order Book */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold">{selected} / DELTA Price History</h2>
              <span className="text-xs font-mono text-slate-500">
                Your balance: {(market?.balances[selected]?.balance ?? 0).toFixed(2)} {selected}
              </span>
            </div>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={series}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="tick_index" tick={{ fontSize: 10 }} />
                  <YAxis domain={['auto', 'auto']} tick={{ fontSize: 10 }} />
                  <Tooltip />
                  <Line type="monotone" dataKey="close_price" stroke="#4f46e5" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <h3 className="text-sm font-extrabold">Trade {selected}/Δ</h3>
            <div className="grid grid-cols-2 gap-1.5">
              <button type="button" onClick={() => setSide('buy')} className={`py-1.5 rounded-lg text-xs font-bold cursor-pointer ${side === 'buy' ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-700'}`}>Buy</button>
              <button type="button" onClick={() => setSide('sell')} className={`py-1.5 rounded-lg text-xs font-bold cursor-pointer ${side === 'sell' ? 'bg-rose-600 text-white' : 'bg-slate-100 text-slate-700'}`}>Sell</button>
            </div>
            <label className="block text-xs font-semibold space-y-1">
              <span>Quantity ({selected})</span>
              <input type="number" min={0.1} step="0.5" value={qty} onChange={(e) => setQty(Math.max(0.1, Number(e.target.value)))} className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-mono" />
            </label>
            <div className="rounded-lg bg-slate-50 border border-slate-200 p-2.5 text-[11px] space-y-1">
              <div className="flex justify-between"><span>Est. Gross</span><strong>Δ{((activeAsset?.current_price ?? 0) * qty).toFixed(2)}</strong></div>
              <div className="flex justify-between"><span>Tax Rule</span><strong>{entryTaxNote}</strong></div>
            </div>
            <button type="button" onClick={handleTrade} className={`w-full py-2 rounded-lg text-white text-xs font-bold cursor-pointer ${side === 'buy' ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-rose-600 hover:bg-rose-500'}`}>
              {side === 'buy' ? `Buy ${qty} ${selected}` : `Sell ${qty} ${selected}`}
            </button>
            <div className="pt-2 border-t border-slate-200 grid grid-cols-2 gap-2 text-[10px] font-mono">
              <div>
                <div className="font-bold text-emerald-700 mb-1">Bids</div>
                {book.bids.slice(0, 4).map((b, i) => <div key={i} className="flex justify-between"><span>Δ{b.price.toFixed(2)}</span><span>{b.size}</span></div>)}
              </div>
              <div>
                <div className="font-bold text-rose-700 mb-1">Asks</div>
                {book.asks.slice(0, 4).map((a, i) => <div key={i} className="flex justify-between"><span>Δ{a.price.toFixed(2)}</span><span>{a.size}</span></div>)}
              </div>
            </div>
          </div>
        </section>

        {/* Bank Bridge + PRV Private Transfer + ELM/OHM Panels */}
        <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <h3 className="text-sm font-extrabold flex items-center gap-1.5"><ArrowRightLeft className="w-4 h-4 text-indigo-600" /> Bank ↔ Exchange Bridge</h3>
            <p className="text-[11px] text-slate-600">Move paper-backed metal or DELTA balances 1:1 between your bank account and the exchange.</p>
            <select value={bridgeBankId} onChange={(e) => setBridgeBankId(e.target.value)} className="w-full rounded border border-slate-300 px-2 py-1.5 text-xs">
              {banks.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
            <div className="flex gap-2">
              <select value={bridgeAsset} onChange={(e) => setBridgeAsset(e.target.value)} className="rounded border border-slate-300 px-2 py-1.5 text-xs">
                {['BRONZE', 'SILVER', 'GOLD', 'DELTA'].map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
              <input type="number" min={1} value={bridgeAmt} onChange={(e) => setBridgeAmt(Math.max(1, Number(e.target.value)))} className="flex-1 rounded border border-slate-300 px-2 py-1.5 text-xs font-mono" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" onClick={async () => { try { await apiBridgeBankMetal(bridgeBankId, bridgeAsset, bridgeAmt, 'TO_EXCHANGE'); flash('ok', 'Moved to Exchange.'); await load(); } catch (err) { flash('err', err instanceof Error ? err.message : 'Failed'); } }} className="py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-bold cursor-pointer">To Exchange</button>
              <button type="button" onClick={async () => { try { await apiBridgeBankMetal(bridgeBankId, bridgeAsset, bridgeAmt, 'TO_BANK'); flash('ok', 'Moved to Bank.'); await load(); } catch (err) { flash('err', err instanceof Error ? err.message : 'Failed'); } }} className="py-1.5 rounded-lg bg-slate-900 text-white text-xs font-bold cursor-pointer">To Bank</button>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold flex items-center gap-1.5"><Shield className="w-4 h-4 text-purple-600" /> PRV Private Transfer</h3>
              {market && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-purple-100 text-purple-900 text-[10px] font-bold">
                  {market.prvQuote.currentTransferFeePct.toFixed(2)}%
                  {market.prvQuote.trend30m === 'increasing' ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                </span>
              )}
            </div>
            <input type="text" value={prvRecipient} onChange={(e) => setPrvRecipient(e.target.value)} placeholder="Recipient Account #" className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs font-mono" />
            <div className="flex gap-2">
              <input type="number" min={0.1} step="0.5" value={prvAmount} onChange={(e) => setPrvAmount(Math.max(0.1, Number(e.target.value)))} className="w-24 rounded border border-slate-300 px-2 py-1.5 text-xs font-mono" />
              <select value={prvMode} onChange={(e) => setPrvMode(e.target.value as 'market' | 'custom')} className="flex-1 rounded border border-slate-300 px-2 py-1.5 text-xs">
                <option value="market">Instant (Market Rate)</option>
                <option value="custom">Custom Max Fee (4%–8%)</option>
              </select>
            </div>
            {prvMode === 'custom' && (
              <input type="number" min={4} max={8} step="0.2" value={prvMaxFee} onChange={(e) => setPrvMaxFee(Number(e.target.value))} className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs font-mono" />
            )}
            <button type="button" onClick={() => handlePrvSend(false)} className="w-full py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold cursor-pointer">
              Send PRV Privately
            </button>
          </div>

          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <h3 className="text-sm font-extrabold flex items-center gap-1.5"><Lock className="w-4 h-4 text-emerald-600" /> OHM Staking &amp; ELM Pay</h3>
            <div className="text-xs text-slate-600">
              OHM Liquid: <strong>{(market?.balances.OHM?.balance ?? 0).toFixed(2)}</strong> • Staked: <strong>{(market?.balances.OHM?.stakedBalance ?? 0).toFixed(2)}</strong> (48h unlock)
            </div>
            <div className="flex gap-1.5">
              <input type="number" min={0.1} value={ohmAmt} onChange={(e) => setOhmAmt(Math.max(0.1, Number(e.target.value)))} className="w-20 rounded border border-slate-300 px-2 py-1 text-xs font-mono" />
              <button type="button" onClick={async () => { try { await apiStakeOhm(ohmAmt); flash('ok', 'Staked OHM.'); await load(); } catch (err) { flash('err', err instanceof Error ? err.message : 'Failed'); } }} className="flex-1 py-1 rounded bg-emerald-600 text-white text-xs font-bold cursor-pointer">Stake</button>
              <button type="button" onClick={async () => { try { await apiUnstakeOhm(ohmAmt); flash('ok', '48-hour unlock started.'); await load(); } catch (err) { flash('err', err instanceof Error ? err.message : 'Failed'); } }} className="flex-1 py-1 rounded bg-slate-800 text-white text-xs font-bold cursor-pointer">Unstake</button>
            </div>
            <div className="border-t border-slate-200 pt-2 space-y-1.5">
              <div className="text-xs text-slate-600">ELM Balance: <strong>{(market?.balances.ELM?.balance ?? 0).toFixed(2)}</strong> (0.50%/day TWAB yield)</div>
              <div className="flex gap-1.5">
                <input type="number" min={0.5} value={elmAmt} onChange={(e) => setElmAmt(Math.max(0.5, Number(e.target.value)))} className="w-20 rounded border border-slate-300 px-2 py-1 text-xs font-mono" />
                <input type="text" value={elmItem} onChange={(e) => setElmItem(e.target.value)} className="flex-1 rounded border border-slate-300 px-2 py-1 text-xs" />
                <button type="button" onClick={async () => { try { const r = await apiElmMerchantPay(elmAmt, elmItem); flash('ok', `Paid ${r.paid} ELM (burned ${r.burned}).`); await load(); } catch (err) { flash('err', err instanceof Error ? err.message : 'Failed'); } }} className="px-3 py-1 rounded bg-indigo-600 text-white text-xs font-bold cursor-pointer">Pay</button>
              </div>
            </div>
          </div>
        </section>

        {prvConfirmModal && (
          <div className="fixed inset-0 bg-slate-900/60 flex items-center justify-center p-4 z-50">
            <div className="bg-white rounded-2xl max-w-md w-full p-5 space-y-3 shadow-xl">
              <h3 className="font-extrabold text-sm">Confirm Queued PRV Transfer</h3>
              <p className="text-xs text-slate-600">
                Your custom max fee ({prvMaxFee}%) is below the current fee. Estimated wait time: <strong>{prvConfirmModal.minMinutes} to {prvConfirmModal.maxMinutes} minutes</strong>. Continue and place funds in escrow?
              </p>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setPrvConfirmModal(null)} className="px-3 py-1.5 rounded-lg bg-slate-100 text-xs font-bold cursor-pointer">Cancel</button>
                <button type="button" onClick={() => handlePrvSend(true)} className="px-3 py-1.5 rounded-lg bg-purple-600 text-white text-xs font-bold cursor-pointer">Continue &amp; Queue</button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
