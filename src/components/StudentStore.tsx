import React, { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, Coins, ShoppingBag } from 'lucide-react';
import {
  ALL_CURRENCY_CODES,
  CURRENCY_META,
  apiGetMarketOverview,
  apiListRedemptions,
  apiListStoreItems,
  apiRedeemStoreItem,
  formatMoney,
  type CurrencyCode,
  type CurrencyRate,
  type StoreItem,
  type StoreRedemption,
} from '../api/client';

interface StudentStoreProps {
  wallets: Record<CurrencyCode, number>;
  classNameLabel: string | null;
  onWalletsUpdated: (wallets: Record<CurrencyCode, number>, platformPoints?: number) => void;
  onBack: () => void;
}

export const StudentStore: React.FC<StudentStoreProps> = ({
  wallets,
  classNameLabel,
  onWalletsUpdated,
  onBack,
}) => {
  const [items, setItems] = useState<StoreItem[]>([]);
  const [redemptions, setRedemptions] = useState<StoreRedemption[]>([]);
  const [rates, setRates] = useState<CurrencyRate[]>([]);
  const [payCurrency, setPayCurrency] = useState<CurrencyCode>('phi');
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [loading, setLoading] = useState(true);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [itemRes, rdmRes, mktRes] = await Promise.all([
        apiListStoreItems(),
        apiListRedemptions(),
        apiGetMarketOverview(),
      ]);
      setItems(itemRes.items);
      setRedemptions(rdmRes.redemptions);
      setRates(mktRes.rates);
      onWalletsUpdated(mktRes.wallets);
    } catch (err) {
      setMessage({ ok: false, text: (err as Error).message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const convertFromPhi = (phiCost: number, to: CurrencyCode): number => {
    if (to === 'phi') return phiCost;
    const rPhi = rates.find((r) => r.currency_code === 'phi')?.rate_per_formative ?? 50;
    const rTo = rates.find((r) => r.currency_code === to)?.rate_per_formative ?? 50;
    return Math.round((phiCost / rPhi) * rTo * 100) / 100;
  };

  const handleRedeem = async (item: StoreItem) => {
    setMessage(null);
    try {
      const res = await apiRedeemStoreItem(item.id, payCurrency);
      onWalletsUpdated(res.wallets, res.platformPoints);
      setMessage({
        ok: true,
        text: `Redeemed "${item.title}" using ${CURRENCY_META[payCurrency].name} (${CURRENCY_META[payCurrency].symbol})! Your teacher will mark it fulfilled in class.`,
      });
      loadAll();
    } catch (err) {
      setMessage({ ok: false, text: (err as Error).message });
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <header className="bg-slate-900 text-white px-4 py-3 border-b border-slate-800">
        <div className="max-w-[1200px] mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Hub
            </button>
            <div>
              <h1 className="font-bold text-sm flex items-center gap-1.5">
                <ShoppingBag className="w-4 h-4 text-emerald-400" />
                Classroom Store
              </h1>
              <div className="text-[11px] text-slate-400">{classNameLabel ?? 'Your Class'}</div>
            </div>
          </div>
          <div className="inline-flex items-center gap-2 bg-slate-800 border border-amber-500/40 rounded-lg px-3 py-1.5">
            <Coins className="w-4 h-4 text-amber-400" />
            <span className="text-[11px] font-bold font-mono text-amber-200 flex items-center gap-2">
              {ALL_CURRENCY_CODES.map((c) => (
                <span key={c}>{formatMoney(c, wallets[c] ?? 0)}</span>
              ))}
            </span>
          </div>
        </div>
      </header>

      <main className="max-w-[1200px] w-full mx-auto p-5 space-y-5">
        {message && (
          <div
            className={`rounded-xl border px-4 py-2.5 text-xs font-semibold ${
              message.ok
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-rose-50 border-rose-200 text-rose-900'
            }`}
          >
            {message.text}
          </div>
        )}

        <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-slate-700">Pay With Currency (Auto-Converted at Live Rates):</span>
          <div className="flex flex-wrap gap-1.5">
            {ALL_CURRENCY_CODES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setPayCurrency(c)}
                className={`px-3 py-1 rounded-full font-bold border cursor-pointer ${
                  payCurrency === c
                    ? 'bg-indigo-600 text-white border-indigo-600'
                    : 'bg-slate-50 text-slate-700 border-slate-300'
                }`}
              >
                {CURRENCY_META[c].symbol} {CURRENCY_META[c].name} ({formatMoney(c, wallets[c] ?? 0)})
              </button>
            ))}
          </div>
        </div>

        <section>
          <h2 className="text-base font-bold text-slate-900 mb-3">Available Rewards</h2>
          {loading ? (
            <p className="text-xs text-slate-500">Loading store items...</p>
          ) : items.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center text-xs text-slate-500">
              Your teacher hasn’t added any rewards to this store yet.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {items.map((item) => {
                const convertedCost = convertFromPhi(item.cost_points, payCurrency);
                const canAfford = (wallets[payCurrency] ?? 0) + 0.0001 >= convertedCost;
                const inStock = item.stock === null || item.stock > 0;
                return (
                  <div
                    key={item.id}
                    className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-bold text-sm text-slate-900">{item.title}</h3>
                        <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-bold font-mono text-[11px] whitespace-nowrap">
                          {formatMoney(payCurrency, convertedCost)}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-1.5">{item.description}</p>
                      {item.ec_type && item.auction_cycle_id && (
                        <div className="mt-2 inline-block px-2 py-0.5 rounded bg-indigo-50 border border-indigo-200 text-[10px] font-bold text-indigo-800">
                          Auction Retail (+25%) • Max 2 per cycle
                        </div>
                      )}
                      <div className="text-[11px] text-slate-500 mt-2">
                        Base: φ{item.cost_points} • Stock: {item.stock === null ? 'Unlimited' : item.stock}
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!canAfford || !inStock}
                      onClick={() => handleRedeem(item)}
                      className={`w-full py-2 rounded-lg text-xs font-bold ${
                        canAfford && inStock
                          ? 'bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer'
                          : 'bg-slate-200 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      {!inStock
                        ? 'Out of Stock'
                        : canAfford
                          ? `Buy for ${formatMoney(payCurrency, convertedCost)}`
                          : `Need more ${CURRENCY_META[payCurrency].name} (${CURRENCY_META[payCurrency].symbol})`}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
          <h3 className="text-sm font-bold text-slate-900 mb-2">Your Redemptions</h3>
          {redemptions.length === 0 ? (
            <p className="text-xs text-slate-500">You haven’t redeemed any rewards yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {redemptions.map((r) => (
                <div key={r.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="font-semibold text-slate-900">{r.item_title}</span>
                    <div className="text-[10px] text-slate-400">
                      {new Date(r.created_at).toLocaleString()}
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase inline-flex items-center gap-1 ${
                      r.status === 'fulfilled'
                        ? 'bg-emerald-100 text-emerald-800'
                        : r.status === 'cancelled'
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {r.status === 'fulfilled' && <CheckCircle2 className="w-3 h-3" />}
                    {r.status}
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
