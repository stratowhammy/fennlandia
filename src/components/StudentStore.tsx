import React, { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, Coins, ShoppingBag } from 'lucide-react';
import {
  apiListRedemptions,
  apiListStoreItems,
  apiRedeemStoreItem,
  type StoreItem,
  type StoreRedemption,
} from '../api/client';

interface StudentStoreProps {
  platformPoints: number;
  classNameLabel: string | null;
  onPointsUpdated: (newPoints: number) => void;
  onBack: () => void;
}

export const StudentStore: React.FC<StudentStoreProps> = ({
  platformPoints,
  classNameLabel,
  onPointsUpdated,
  onBack,
}) => {
  const [items, setItems] = useState<StoreItem[]>([]);
  const [redemptions, setRedemptions] = useState<StoreRedemption[]>([]);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [loading, setLoading] = useState(true);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [itemRes, rdmRes] = await Promise.all([apiListStoreItems(), apiListRedemptions()]);
      setItems(itemRes.items);
      setRedemptions(rdmRes.redemptions);
    } catch (err) {
      setMessage({ ok: false, text: (err as Error).message });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const handleRedeem = async (item: StoreItem) => {
    setMessage(null);
    try {
      const res = await apiRedeemStoreItem(item.id);
      onPointsUpdated(res.platformPoints);
      setMessage({
        ok: true,
        text: `Redeemed "${item.title}"! Your teacher will mark it fulfilled in class.`,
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
            <span className="text-xs font-bold tabular-nums text-amber-200">
              {platformPoints} Points Available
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
                const canAfford = platformPoints >= item.cost_points;
                const inStock = item.stock === null || item.stock > 0;
                return (
                  <div
                    key={item.id}
                    className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="font-bold text-sm text-slate-900">{item.title}</h3>
                        <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-bold text-[11px] whitespace-nowrap">
                          {item.cost_points} pts
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-1.5">{item.description}</p>
                      <div className="text-[11px] text-slate-500 mt-2">
                        Stock: {item.stock === null ? 'Unlimited' : item.stock}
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
                      {!inStock ? 'Out of Stock' : canAfford ? 'Redeem Reward' : `Need ${item.cost_points - platformPoints} more pts`}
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
                    <span className="text-slate-500 ml-2">({r.cost_points} pts)</span>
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
