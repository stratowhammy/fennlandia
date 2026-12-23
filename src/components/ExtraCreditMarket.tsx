import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  Gavel,
  RefreshCw,
  TrendingDown,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ALL_CURRENCY_CODES,
  CURRENCY_META,
  apiBuyAllotment,
  apiExchangeCurrency,
  apiFinishAllotment,
  apiGetMarketOverview,
  apiPlaceBid,
  apiSellExtraCredit,
  formatMoney,
  type CurrencyCode,
  type CurrencyRate,
  type EcAuction,
  type EcAuctionAllotment,
  type EcMarketEntry,
  type EcPriceHistoryRow,
  type EcType,
  type UserEcHoldings,
} from '../api/client';

interface ExtraCreditMarketProps {
  onBack: () => void;
  onWalletsUpdated: (wallets: Record<CurrencyCode, number>) => void;
}

export const ExtraCreditMarket: React.FC<ExtraCreditMarketProps> = ({
  onBack,
  onWalletsUpdated,
}) => {
  const [rates, setRates] = useState<CurrencyRate[]>([]);
  const [ecMarket, setEcMarket] = useState<Record<EcType, EcMarketEntry> | null>(null);
  const [wallets, setWallets] = useState<Record<CurrencyCode, number>>({ phi: 0, alpha: 0, delta: 0, zeta: 0, omega: 0, sigma: 0 });
  const [holdings, setHoldings] = useState<UserEcHoldings | null>(null);
  const [auctions, setAuctions] = useState<EcAuction[]>([]);
  const [allotments, setAllotments] = useState<EcAuctionAllotment[]>([]);
  const [priceHistory, setPriceHistory] = useState<EcPriceHistoryRow[]>([]);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [toast, setToast] = useState<{ ok: boolean; text: string } | null>(null);

  // Winner allotment purchase controls
  const [allotQty, setAllotQty] = useState<Record<string, number>>({});
  const [allotCurrency, setAllotCurrency] = useState<Record<string, CurrencyCode>>({});

  // Bid state
  const [bidCurrency, setBidCurrency] = useState<Record<string, CurrencyCode>>({});
  const [bidAmount, setBidAmount] = useState<Record<string, string>>({});

  // Exchange state
  const [exFrom, setExFrom] = useState<CurrencyCode>('phi');
  const [exTo, setExTo] = useState<CurrencyCode>('zeta');
  const [exAmount, setExAmount] = useState('10');

  // Sell EC state
  const [sellType, setSellType] = useState<EcType>('formative');
  const [sellQty, setSellQty] = useState(1);
  const [sellCurrency, setSellCurrency] = useState<CurrencyCode>('phi');

  const flash = (ok: boolean, text: string) => {
    setToast({ ok, text });
    setTimeout(() => setToast(null), 5000);
  };

  const loadMarket = async () => {
    try {
      const res = await apiGetMarketOverview();
      setRates(res.rates);
      setEcMarket(res.ecMarket);
      setWallets(res.wallets);
      setHoldings(res.holdings);
      setAuctions(res.auctions);
      setAllotments(res.allotments ?? []);
      setPriceHistory(res.priceHistory);
      onWalletsUpdated(res.wallets);
    } catch (err) {
      flash(false, (err as Error).message);
    }
  };

  useEffect(() => {
    loadMarket();
    const tick = window.setInterval(() => setNowMs(Date.now()), 1000);
    const poll = window.setInterval(() => loadMarket(), 3000);
    return () => {
      window.clearInterval(tick);
      window.clearInterval(poll);
    };
  }, []);

  const formatCountdown = (iso: string | null): string => {
    if (!iso) return '—';
    const diff = Math.max(0, Math.ceil((new Date(iso).getTime() - nowMs) / 1000));
    const m = Math.floor(diff / 60);
    const s = diff % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  const handleBid = async (auction: EcAuction) => {
    const isBp = auction.ec_type === 'brown_pound';
    const cur = isBp && auction.auction_currency
      ? auction.auction_currency
      : (bidCurrency[auction.id] ?? 'phi');
    const amt = Number(bidAmount[auction.id]);
    try {
      await apiPlaceBid(auction.id, cur, amt);
      const label = isBp ? 'Brown Pound (Brownie)' : `${auction.quantity} ${auction.ec_type} extra credit`;
      flash(true, `Bid placed: ${formatMoney(cur, amt)} on ${label}.`);
      setBidAmount((prev) => ({ ...prev, [auction.id]: '' }));
      await loadMarket();
    } catch (err) {
      flash(false, (err as Error).message);
    }
  };

  const handleExchange = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiExchangeCurrency(exFrom, exTo, Number(exAmount));
      flash(true, `Exchanged ${formatMoney(res.fromCode, res.spent)} → ${formatMoney(res.toCode, res.received)}.`);
      await loadMarket();
    } catch (err) {
      flash(false, (err as Error).message);
    }
  };

  const handleSell = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiSellExtraCredit(sellType, sellQty, sellCurrency);
      flash(true, `Sold ${sellQty} ${sellType} EC for ${formatMoney(res.receiveCurrency, res.payout)}. Market adjusted slightly downward.`);
      await loadMarket();
    } catch (err) {
      flash(false, (err as Error).message);
    }
  };

  const getRate = (code: CurrencyCode) =>
    rates.find((r) => r.currency_code === code)?.rate_per_formative ?? 1;

  const previewExReceived =
    exFrom === exTo
      ? Number(exAmount) || 0
      : Math.round(((Number(exAmount) || 0) / getRate(exFrom)) * getRate(exTo) * 100) / 100;

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col overflow-x-hidden">
      <header className="bg-slate-900 text-white px-4 py-3 border-b border-slate-800">
        <div className="max-w-[1366px] mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Hub
            </button>
            <div>
              <h1 className="font-bold text-sm">Extra Credit Market & Currency Exchange</h1>
              <div className="text-[11px] text-slate-400">
                Bid with any app currency • Trade currencies • Hold or sell extra credit points
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={loadMarket}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh Market
          </button>
        </div>
      </header>

      <main className="max-w-[1366px] w-full mx-auto p-4 space-y-4">
        {toast && (
          <div
            className={`rounded-xl border px-4 py-2.5 text-xs font-semibold ${
              toast.ok ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-rose-50 border-rose-200 text-rose-900'
            }`}
          >
            {toast.text}
          </div>
        )}

        {/* Wallets & EC Holdings */}
        <section className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 text-xs">
          {ALL_CURRENCY_CODES.map((code) => (
            <div key={code} className="bg-white border border-slate-200 rounded-xl p-3 shadow-xs">
              <div className="text-[10px] uppercase font-bold text-slate-500">{CURRENCY_META[code].name}</div>
              <div className="text-lg font-black font-mono text-indigo-800 mt-0.5">
                {formatMoney(code, wallets[code])}
              </div>
              <div className="text-[10px] text-slate-400">1 Brown Pound ≈ {CURRENCY_META[code].symbol}{getRate(code)}</div>
            </div>
          ))}
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 shadow-xs">
            <div className="text-[10px] uppercase font-bold text-emerald-700">Formative EC Held</div>
            <div className="text-lg font-black text-emerald-900 mt-0.5">
              {holdings?.formativeHeld ?? 0}
              <span className="text-xs font-normal text-emerald-700"> / {holdings?.formativeCap ?? 100} cap</span>
            </div>
          </div>
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 shadow-xs">
            <div className="text-[10px] uppercase font-bold text-amber-700">Summative EC Held</div>
            <div className="text-lg font-black text-amber-900 mt-0.5">
              {holdings?.summativeHeld ?? 0}
              <span className="text-xs font-normal text-amber-700"> / {holdings?.summativeCap ?? 20} cap</span>
            </div>
          </div>
          <div className="bg-purple-50 border border-purple-200 rounded-xl p-3 shadow-xs">
            <div className="text-[10px] uppercase font-bold text-purple-700 flex items-center gap-1">
              <Trophy className="w-3 h-3" /> Trophies
            </div>
            <div className="text-lg font-black text-purple-900 mt-0.5">{holdings?.trophies ?? 0}</div>
          </div>
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Open Auctions */}
          <section className="lg:col-span-6 bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-3">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <Gavel className="w-4 h-4 text-indigo-600" /> Live Auctions (Formative EC & Brown Pound)
            </h2>
            {auctions.filter((a) => a.status === 'open').length === 0 ? (
              <p className="text-xs text-slate-500">No open auctions right now. Check back when your teacher opens one.</p>
            ) : (
              <div className="space-y-2.5">
                {auctions
                  .filter((a) => a.status === 'open')
                  .map((a) => {
                    const isBp = a.ec_type === 'brown_pound';
                    const bpCur = (a.auction_currency ?? 'phi') as CurrencyCode;
                    const chosenCur = isBp ? bpCur : (bidCurrency[a.id] ?? 'phi');
                    const minHint = isBp
                      ? a.highest_bid_amount !== null
                        ? `> ${formatMoney(bpCur, a.highest_bid_amount)}`
                        : `Min ${formatMoney(bpCur, a.starting_price ?? 0.01)}`
                      : 'Bid amount';
                    return (
                      <div
                        key={a.id}
                        className={`border rounded-lg p-3 space-y-2 text-xs ${
                          isBp ? 'border-amber-300 bg-amber-50/40' : 'border-slate-200'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-slate-900 flex items-center gap-1.5">
                            {isBp ? (
                              <>
                                <span className="px-2 py-0.5 rounded bg-amber-700 text-white text-[10px] font-bold">
                                  Brown Pound
                                </span>
                                <span>Brownie Auction — {CURRENCY_META[bpCur].symbol} {CURRENCY_META[bpCur].name}</span>
                              </>
                            ) : (
                              <span className="capitalize">
                                {a.ec_type} Extra Credit (12 pts: Top 3 win 5 / 4 / 3)
                              </span>
                            )}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold font-mono">
                            Closes in {formatCountdown(a.ends_at)}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-slate-600">
                          <span>
                            {a.highest_bidder && a.highest_bid_currency && a.highest_bid_amount ? (
                              <>
                                Highest bid:{' '}
                                <strong className="font-mono text-slate-900">
                                  {formatMoney(a.highest_bid_currency, a.highest_bid_amount)} by{' '}
                                  {a.highest_bidder === 'AUTO-BOT' ? 'Auto-Bid (+5%)' : `#${a.highest_bidder}`}
                                </strong>
                              </>
                            ) : isBp && a.starting_price != null ? (
                              <span>
                                No bids yet — <strong className="font-mono text-amber-900">Starts at {formatMoney(bpCur, a.starting_price)}</strong> (80% of Brown Pound value)
                              </span>
                            ) : (
                              'No bids yet'
                            )}
                          </span>
                          {a.next_auto_bid_at && (
                            <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 font-mono text-[10px] font-bold">
                              Auto-bid +5% in {formatCountdown(a.next_auto_bid_at)}
                            </span>
                          )}
                        </div>
                        <div className="flex gap-2">
                          {isBp ? (
                            <span className="inline-flex items-center rounded border border-amber-300 bg-white px-2.5 py-1.5 font-semibold text-amber-900">
                              {CURRENCY_META[bpCur].symbol} {CURRENCY_META[bpCur].name}
                            </span>
                          ) : (
                            <select
                              value={chosenCur}
                              onChange={(e) => setBidCurrency((p) => ({ ...p, [a.id]: e.target.value as CurrencyCode }))}
                              className="rounded border border-slate-300 px-2 py-1.5 bg-white font-semibold"
                            >
                              {ALL_CURRENCY_CODES.map((c) => (
                                <option key={c} value={c}>
                                  {CURRENCY_META[c].symbol} {CURRENCY_META[c].name}
                                </option>
                              ))}
                            </select>
                          )}
                          <input
                            type="number"
                            step="any"
                            min="0.01"
                            placeholder={minHint}
                            value={bidAmount[a.id] ?? ''}
                            onChange={(e) => setBidAmount((p) => ({ ...p, [a.id]: e.target.value }))}
                            className="flex-1 rounded border border-slate-300 bg-white px-2.5 py-1.5 font-mono"
                          />
                          <button
                            type="button"
                            onClick={() => handleBid(a)}
                            className={`px-3 py-1.5 rounded text-white font-bold cursor-pointer ${
                              isBp ? 'bg-amber-700 hover:bg-amber-800' : 'bg-indigo-600 hover:bg-indigo-700'
                            }`}
                          >
                            Place Bid
                          </button>
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}

            {/* Open Winner Allotments (1st: up to 5, 2nd: up to 4, 3rd: up to 3) */}
            {allotments.filter((al) => al.status === 'open' && al.purchased_count < al.max_allotment).length > 0 && (
              <div className="pt-3 border-t border-slate-200 space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-indigo-700">
                  Your Auction Winner Allotments (Optional Extra Points)
                </h3>
                {allotments
                  .filter((al) => al.status === 'open' && al.purchased_count < al.max_allotment)
                  .map((al) => {
                    const rem = al.max_allotment - al.purchased_count;
                    const chosenQty = Math.min(rem, allotQty[al.id] ?? 1);
                    const chosenCur = allotCurrency[al.id] ?? al.default_currency;
                    const unitCost = Math.round(al.unit_price_formative * getRate(chosenCur) * 100) / 100;
                    return (
                      <div key={al.id} className="rounded-lg bg-indigo-50 border border-indigo-200 p-3 text-xs space-y-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-bold text-indigo-950 capitalize">
                            Rank #{al.rank} — {al.ec_type} EC ({al.purchased_count}/{al.max_allotment} bought; 1 mandatory included)
                          </span>
                          <span className="font-mono font-bold text-indigo-800">
                            Unit: {formatMoney(chosenCur, unitCost)}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-2 items-center">
                          <select
                            value={chosenCur}
                            onChange={(e) => setAllotCurrency((p) => ({ ...p, [al.id]: e.target.value as CurrencyCode }))}
                            className="rounded border border-indigo-300 bg-white px-2 py-1"
                          >
                            {ALL_CURRENCY_CODES.map((c) => (
                              <option key={c} value={c}>{CURRENCY_META[c].symbol} {CURRENCY_META[c].name}</option>
                            ))}
                          </select>
                          <input
                            type="number"
                            min={1}
                            max={rem}
                            value={chosenQty}
                            onChange={(e) => setAllotQty((p) => ({ ...p, [al.id]: Math.max(1, Math.min(rem, Number(e.target.value) || 1)) }))}
                            className="w-16 rounded border border-indigo-300 bg-white px-2 py-1 font-mono"
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await apiBuyAllotment(al.id, chosenQty, chosenCur);
                                flash(true, `Bought ${chosenQty} extra ${al.ec_type} EC point(s) at closing price!`);
                                await loadMarket();
                              } catch (err) {
                                flash(false, (err as Error).message);
                              }
                            }}
                            className="px-3 py-1 rounded bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer"
                          >
                            Buy ({formatMoney(chosenCur, unitCost * chosenQty)})
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                const res = await apiFinishAllotment(al.id);
                                flash(true, `Released ${res.releasedToStore} unused point(s) to the Classroom Store.`);
                                await loadMarket();
                              } catch (err) {
                                flash(false, (err as Error).message);
                              }
                            }}
                            className="px-2.5 py-1 rounded border border-slate-300 bg-white hover:bg-slate-100 text-slate-700 font-semibold cursor-pointer"
                          >
                            Release Rest to Store
                          </button>
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </section>

          {/* Currency Exchange & Resale */}
          <div className="lg:col-span-6 space-y-4">
            <section className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-3">
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <ArrowLeftRight className="w-4 h-4 text-teal-600" /> Currency Exchange
              </h2>
              <form onSubmit={handleExchange} className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs items-end">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-0.5">From</label>
                  <select value={exFrom} onChange={(e) => setExFrom(e.target.value as CurrencyCode)} className="w-full rounded border border-slate-300 px-2 py-1.5 bg-white">
                    {ALL_CURRENCY_CODES.map((c) => (
                      <option key={c} value={c}>{CURRENCY_META[c].symbol} {CURRENCY_META[c].name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Amount</label>
                  <input type="number" step="any" min="0.1" value={exAmount} onChange={(e) => setExAmount(e.target.value)} className="w-full rounded border border-slate-300 px-2 py-1.5 font-mono" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-0.5">To</label>
                  <select value={exTo} onChange={(e) => setExTo(e.target.value as CurrencyCode)} className="w-full rounded border border-slate-300 px-2 py-1.5 bg-white">
                    {ALL_CURRENCY_CODES.map((c) => (
                      <option key={c} value={c}>{CURRENCY_META[c].symbol} {CURRENCY_META[c].name}</option>
                    ))}
                  </select>
                </div>
                <button type="submit" className="py-1.5 rounded bg-teal-600 hover:bg-teal-700 text-white font-bold cursor-pointer">
                  Convert
                </button>
              </form>
              <div className="text-[11px] text-slate-600">
                Preview: <strong className="font-mono">{formatMoney(exFrom, Number(exAmount) || 0)}</strong> →{' '}
                <strong className="font-mono text-teal-700">{formatMoney(exTo, previewExReceived)}</strong>
              </div>
            </section>

            {/* Sell Extra Credit */}
            <section className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <TrendingDown className="w-4 h-4 text-rose-500" /> Sell Held Extra Credit
                </h2>
                <span className="text-[10px] text-slate-500">Each sale slightly lowers market value</span>
              </div>
              <form onSubmit={handleSell} className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-xs items-end">
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Type</label>
                  <select value={sellType} onChange={(e) => setSellType(e.target.value as EcType)} className="w-full rounded border border-slate-300 px-2 py-1.5 bg-white">
                    <option value="formative">Formative EC</option>
                    <option value="summative">Summative EC</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Quantity</label>
                  <input type="number" min={1} value={sellQty} onChange={(e) => setSellQty(Math.max(1, Number(e.target.value) || 1))} className="w-full rounded border border-slate-300 px-2 py-1.5 font-mono" />
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Receive In</label>
                  <select value={sellCurrency} onChange={(e) => setSellCurrency(e.target.value as CurrencyCode)} className="w-full rounded border border-slate-300 px-2 py-1.5 bg-white">
                    {ALL_CURRENCY_CODES.map((c) => (
                      <option key={c} value={c}>{CURRENCY_META[c].symbol} {CURRENCY_META[c].name}</option>
                    ))}
                  </select>
                </div>
                <button type="submit" className="py-1.5 rounded bg-rose-600 hover:bg-rose-700 text-white font-bold cursor-pointer">
                  Sell Now
                </button>
              </form>
              {ecMarket && (
                <div className="text-[11px] text-slate-600">
                  Live Value: 1 {sellType} EC ={' '}
                  <strong className="font-mono text-slate-900">
                    {formatMoney(sellCurrency, ecMarket[sellType].prices[sellCurrency])}
                  </strong>{' '}
                  (Est. payout: <strong className="font-mono">{formatMoney(sellCurrency, ecMarket[sellType].prices[sellCurrency] * sellQty)}</strong>)
                </div>
              )}
            </section>
          </div>
        </div>

        {/* Market Value History Chart */}
        {priceHistory.length > 0 && (
          <section className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5 mb-2">
              <TrendingUp className="w-4 h-4 text-emerald-600" /> Extra Credit Market Value History
            </h2>
            <div className="h-[220px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={priceHistory.map((h, i) => ({ idx: i + 1, value: h.formative_value, label: h.event_label, type: h.ec_type }))}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="idx" fontSize={11} />
                  <YAxis fontSize={11} />
                  <Tooltip formatter={(val: number) => `${val} units`} />
                  <Line type="monotone" dataKey="value" stroke="#0d9488" strokeWidth={2.5} dot={{ r: 3 }} name="Market Value" />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </section>
        )}
      </main>
    </div>
  );
};
