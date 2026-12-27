import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Lock,
  RefreshCw,
  ShieldAlert,
  Unlock,
  XCircle,
} from 'lucide-react';
import type { PlatformUser } from '../api/client';
import {
  apiCreatePoliceFreeze,
  apiDismissPoliceIncident,
  apiExtendPoliceFreeze,
  apiGetPoliceDashboard,
  apiUnfreezePoliceFreeze,
  type PoliceDashboardData,
  type PoliceFreezeItem,
  type PoliceIncidentItem,
} from '../api/worldMapClient';

interface PoliceDashboardProps {
  user: PlatformUser;
  onBack?: () => void;
}

const INCIDENT_LABEL: Record<PoliceIncidentItem['incident_type'], string> = {
  BRIBE_PAYMENT: 'Traced Bribe Payment',
  BRIBE_OFFER: 'Flagged Bribe Offer',
  DISCRETIONARY_FREEZE: 'Officer Freeze',
  OTHER_ILLEGAL: 'Reported Incident',
};

const STATUS_BADGE: Record<string, string> = {
  OPEN: 'bg-amber-50 text-amber-800 border-amber-200',
  FROZEN: 'bg-rose-50 text-rose-800 border-rose-200',
  REVIEWED: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  DISMISSED: 'bg-slate-100 text-slate-600 border-slate-200',
  ACTIVE: 'bg-rose-50 text-rose-800 border-rose-200',
  UNFROZEN: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  EXPIRED: 'bg-slate-100 text-slate-600 border-slate-200',
};

export const PoliceDashboard: React.FC<PoliceDashboardProps> = ({ user, onBack }) => {
  const [data, setData] = useState<PoliceDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  // Discretionary freeze form (1–3 days, no justification required)
  const [targetAccount, setTargetAccount] = useState('');
  const [freezeDays, setFreezeDays] = useState<number>(3);
  const [freezeReason, setFreezeReason] = useState('');

  // Quick freeze duration per incident
  const [incidentDays, setIncidentDays] = useState<Record<string, number>>({});

  // Extend / Penalty drafts per freeze row
  const [extDaysDraft, setExtDaysDraft] = useState<Record<string, number>>({});
  const [penaltyDraft, setPenaltyDraft] = useState<Record<string, string>>({});

  const flash = useCallback((kind: 'ok' | 'err', text: string) => {
    setNotice({ kind, text });
    window.setTimeout(() => setNotice(null), 5000);
  }, []);

  const refresh = useCallback(async () => {
    try {
      const res = await apiGetPoliceDashboard();
      setData(res);
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Could not load Police Dashboard.');
    } finally {
      setLoading(false);
    }
  }, [flash]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const handleDiscretionaryFreeze = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!targetAccount.trim()) return;
    setBusy(true);
    try {
      await apiCreatePoliceFreeze({
        targetAccount: targetAccount.trim(),
        days: freezeDays,
        reason: freezeReason.trim(),
      });
      setTargetAccount('');
      setFreezeReason('');
      flash('ok', `Froze funds for account #${targetAccount.trim()} for ${freezeDays} day(s).`);
      await refresh();
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Could not freeze funds.');
    } finally {
      setBusy(false);
    }
  };

  const handleFreezeIncident = async (inc: PoliceIncidentItem) => {
    const days = incidentDays[inc.id] ?? 3;
    setBusy(true);
    try {
      await apiCreatePoliceFreeze({
        targetAccount: inc.suspect_account,
        incidentId: inc.id,
        days,
        reason: inc.summary,
      });
      flash('ok', `Froze account #${inc.suspect_account} for ${days} day(s) for this incident.`);
      await refresh();
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Could not freeze funds.');
    } finally {
      setBusy(false);
    }
  };

  const handleDismiss = async (inc: PoliceIncidentItem) => {
    setBusy(true);
    try {
      await apiDismissPoliceIncident(inc.id);
      flash('ok', `Dismissed incident for #${inc.suspect_account}.`);
      await refresh();
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Could not dismiss incident.');
    } finally {
      setBusy(false);
    }
  };

  const handleExtend = async (fr: PoliceFreezeItem) => {
    const addDays = extDaysDraft[fr.id] ?? 0;
    const penRaw = penaltyDraft[fr.id];
    const penaltyDelta = penRaw !== undefined && penRaw !== '' ? Number(penRaw) : undefined;
    setBusy(true);
    try {
      await apiExtendPoliceFreeze(fr.id, {
        extensionDays: addDays,
        penaltyDelta,
        unfreezeNow: false,
      });
      flash('ok', `Updated freeze for #${fr.target_account}.`);
      await refresh();
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Could not extend freeze.');
    } finally {
      setBusy(false);
    }
  };

  const handleUnfreezeWithPenalty = async (fr: PoliceFreezeItem) => {
    const penRaw = penaltyDraft[fr.id];
    const penaltyDelta = penRaw !== undefined && penRaw !== '' ? Number(penRaw) : undefined;
    setBusy(true);
    try {
      const res = await apiUnfreezePoliceFreeze(fr.id, penaltyDelta);
      flash(
        'ok',
        res.penaltyCollectedDelta > 0
          ? `Unfroze #${fr.target_account} and collected Δ${res.penaltyCollectedDelta.toFixed(2)} penalty.`
          : `Unfroze account #${fr.target_account}.`
      );
      await refresh();
    } catch (err) {
      flash('err', err instanceof Error ? err.message : 'Could not unfreeze account.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF8F5] text-[#0f172a]">
      <div className="max-w-[1320px] mx-auto px-4 py-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 bg-white border border-[#e2e8f0] rounded-xl px-4 py-3">
          <div className="flex items-center gap-3">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#e2e8f0] bg-slate-50 hover:bg-slate-100 text-xs font-semibold cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back
              </button>
            )}
            <div className="p-2 rounded-lg bg-rose-50 border border-rose-200 text-rose-700">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-base font-extrabold">Police &amp; Enforcement Dashboard</h1>
              <p className="text-xs text-slate-600">
                Account #{user.accountNumber} · Review flagged incidents, issue 1–3 day freezes, and track extensions (7-day max per incident).
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => refresh()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#e2e8f0] bg-white hover:bg-slate-50 text-xs font-semibold cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Refresh
          </button>
        </div>

        {notice && (
          <div
            role="status"
            className={`rounded-xl border px-4 py-2.5 text-xs font-semibold flex items-center gap-2 ${
              notice.kind === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-rose-50 border-rose-200 text-rose-800'
            }`}
          >
            {notice.kind === 'ok' ? <CheckCircle2 className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
            {notice.text}
          </div>
        )}

        {loading ? (
          <div className="bg-white border border-[#e2e8f0] rounded-xl p-8 text-center text-sm text-slate-500">
            Loading enforcement records...
          </div>
        ) : !data ? (
          <div className="bg-white border border-rose-200 rounded-xl p-6 text-sm text-rose-700">
            You do not have permission to view the Police Dashboard.
          </div>
        ) : (
          <>
            {/* Freeze Any Account (Police Officer / Admin) */}
            {data.canActAsPolice && (
              <section className="bg-white border border-[#e2e8f0] rounded-xl p-4 space-y-3">
                <div>
                  <h2 className="text-sm font-bold flex items-center gap-2">
                    <Lock className="w-4 h-4 text-rose-600" />
                    Freeze Account Funds (Up to 3 Days)
                  </h2>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Police officers may freeze any account&apos;s funds for up to 3 days without formal justification. A Mayor, Teacher, or Admin may extend a freeze by up to 4 more days (7-day total limit per event) and set a fine before unfreezing.
                  </p>
                </div>
                <form onSubmit={handleDiscretionaryFreeze} className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-end">
                  <div className="md:col-span-3">
                    <label className="block text-[10px] uppercase font-bold text-slate-600 mb-1">Account #</label>
                    <input
                      type="text"
                      value={targetAccount}
                      onChange={(e) => setTargetAccount(e.target.value)}
                      placeholder="e.g. 100002"
                      className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-mono"
                      required
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-[10px] uppercase font-bold text-slate-600 mb-1">Duration</label>
                    <select
                      value={freezeDays}
                      onChange={(e) => setFreezeDays(Number(e.target.value))}
                      className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white"
                    >
                      <option value={1}>1 Day</option>
                      <option value={2}>2 Days</option>
                      <option value={3}>3 Days</option>
                    </select>
                  </div>
                  <div className="md:col-span-5">
                    <label className="block text-[10px] uppercase font-bold text-slate-600 mb-1">Note / Reason (Optional)</label>
                    <input
                      type="text"
                      value={freezeReason}
                      onChange={(e) => setFreezeReason(e.target.value)}
                      placeholder="Optional note for review"
                      className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <button
                      type="submit"
                      disabled={busy}
                      className="w-full py-2 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
                    >
                      Freeze Funds
                    </button>
                  </div>
                </form>
              </section>
            )}

            {/* Flagged Incidents */}
            <section className="bg-white border border-[#e2e8f0] rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold">Flagged Incidents ({data.incidents.length})</h2>
                <span className="text-[11px] text-slate-500">
                  Bribes paid outside PRV and flagged offers automatically appear here.
                </span>
              </div>
              {data.incidents.length === 0 ? (
                <div className="rounded-lg border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                  No flagged incidents right now.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#e2e8f0] text-[10px] uppercase text-slate-500">
                        <th className="py-2 pr-3">Status</th>
                        <th className="py-2 pr-3">Type</th>
                        <th className="py-2 pr-3">Account #</th>
                        <th className="py-2 pr-3">Amount</th>
                        <th className="py-2 pr-3">Summary</th>
                        <th className="py-2 pr-3">Reported</th>
                        <th className="py-2 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.incidents.map((inc) => (
                        <tr key={inc.id} className="border-b border-slate-100 align-middle">
                          <td className="py-2.5 pr-3">
                            <span className={`inline-block px-2 py-0.5 rounded-full border text-[10px] font-bold ${STATUS_BADGE[inc.status] ?? 'bg-slate-100'}`}>
                              {inc.status}
                            </span>
                          </td>
                          <td className="py-2.5 pr-3 font-semibold whitespace-nowrap">
                            {INCIDENT_LABEL[inc.incident_type] ?? inc.incident_type}
                          </td>
                          <td className="py-2.5 pr-3 font-mono font-bold">#{inc.suspect_account}</td>
                          <td className="py-2.5 pr-3 font-mono whitespace-nowrap">
                            {inc.amount !== null && inc.currency ? `${inc.amount} ${inc.currency}` : '—'}
                          </td>
                          <td className="py-2.5 pr-3 max-w-sm text-slate-700">{inc.summary}</td>
                          <td className="py-2.5 pr-3 whitespace-nowrap text-slate-500">
                            {new Date(inc.created_at).toLocaleString()}
                          </td>
                          <td className="py-2.5 text-right whitespace-nowrap">
                            {inc.hasFreeze ? (
                              <span className="text-[10px] font-semibold text-slate-500">
                                Already frozen once — max 1 freeze per incident
                              </span>
                            ) : inc.status === 'OPEN' ? (
                              <div className="inline-flex items-center gap-1.5">
                                {data.canActAsPolice && (
                                  <>
                                    <select
                                      value={incidentDays[inc.id] ?? 3}
                                      onChange={(e) => setIncidentDays((m) => ({ ...m, [inc.id]: Number(e.target.value) }))}
                                      className="rounded border border-slate-300 px-1.5 py-1 text-[11px] bg-white"
                                    >
                                      <option value={1}>1d</option>
                                      <option value={2}>2d</option>
                                      <option value={3}>3d</option>
                                    </select>
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => handleFreezeIncident(inc)}
                                      className="px-2.5 py-1 rounded bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold cursor-pointer"
                                    >
                                      Freeze
                                    </button>
                                  </>
                                )}
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() => handleDismiss(inc)}
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-[11px] font-semibold cursor-pointer"
                                >
                                  <XCircle className="w-3 h-3" /> Dismiss
                                </button>
                              </div>
                            ) : (
                              <span className="text-[10px] text-slate-400">Closed</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* Active & Past Freezes */}
            <section className="bg-white border border-[#e2e8f0] rounded-xl p-4 space-y-3">
              <h2 className="text-sm font-bold">Fund Freezes ({data.freezes.length})</h2>
              {data.freezes.length === 0 ? (
                <div className="rounded-lg border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
                  No account freezes recorded yet.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#e2e8f0] text-[10px] uppercase text-slate-500">
                        <th className="py-2 pr-3">Status</th>
                        <th className="py-2 pr-3">Account #</th>
                        <th className="py-2 pr-3">Days (Max 7)</th>
                        <th className="py-2 pr-3">Expires</th>
                        <th className="py-2 pr-3">Penalty (Δ)</th>
                        <th className="py-2 pr-3">Reason</th>
                        <th className="py-2 text-right">Controls</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.freezes.map((fr) => {
                        const maxMoreExt = Math.max(0, Math.min(4 - Number(fr.extension_days), 7 - Number(fr.total_days)));
                        const canUnfreezeAsPolice = data.canActAsPolice && Number(fr.penalty_delta) === 0;
                        return (
                          <tr key={fr.id} className="border-b border-slate-100 align-middle">
                            <td className="py-2.5 pr-3">
                              <span className={`inline-block px-2 py-0.5 rounded-full border text-[10px] font-bold ${STATUS_BADGE[fr.status] ?? 'bg-slate-100'}`}>
                                {fr.status}
                              </span>
                            </td>
                            <td className="py-2.5 pr-3 font-mono font-bold">#{fr.target_account}</td>
                            <td className="py-2.5 pr-3 font-mono whitespace-nowrap">
                              {fr.initial_days}d + {fr.extension_days}d = <strong>{fr.total_days}d / 7d</strong>
                            </td>
                            <td className="py-2.5 pr-3 whitespace-nowrap text-slate-600">
                              {new Date(fr.expires_at).toLocaleString()}
                            </td>
                            <td className="py-2.5 pr-3 font-mono">
                              Δ{Number(fr.penalty_delta).toFixed(2)}
                              {fr.penalty_collected === 1 && <span className="ml-1 text-[10px] text-emerald-700">(paid)</span>}
                            </td>
                            <td className="py-2.5 pr-3 max-w-xs text-slate-600">{fr.reason || 'Discretionary freeze'}</td>
                            <td className="py-2.5 text-right whitespace-nowrap">
                              {fr.status === 'ACTIVE' ? (
                                data.canExtendAndPenalize ? (
                                  <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                                    {maxMoreExt > 0 && (
                                      <select
                                        value={extDaysDraft[fr.id] ?? 0}
                                        onChange={(e) => setExtDaysDraft((m) => ({ ...m, [fr.id]: Number(e.target.value) }))}
                                        className="rounded border border-slate-300 px-1.5 py-1 text-[11px] bg-white"
                                      >
                                        <option value={0}>+0d</option>
                                        {Array.from({ length: maxMoreExt }, (_, idx) => idx + 1).map((d) => (
                                          <option key={d} value={d}>+{d}d</option>
                                        ))}
                                      </select>
                                    )}
                                    <input
                                      type="number"
                                      min={0}
                                      step="1"
                                      placeholder={String(fr.penalty_delta || 0)}
                                      value={penaltyDraft[fr.id] ?? ''}
                                      onChange={(e) => setPenaltyDraft((m) => ({ ...m, [fr.id]: e.target.value }))}
                                      className="w-20 rounded border border-slate-300 px-2 py-1 text-[11px] font-mono"
                                      title="Penalty amount in Delta (Δ)"
                                    />
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => handleExtend(fr)}
                                      className="px-2 py-1 rounded bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold cursor-pointer"
                                    >
                                      Update
                                    </button>
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => handleUnfreezeWithPenalty(fr)}
                                      className="inline-flex items-center gap-1 px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold cursor-pointer"
                                    >
                                      <Unlock className="w-3 h-3" /> Unfreeze
                                    </button>
                                  </div>
                                ) : canUnfreezeAsPolice ? (
                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() => handleUnfreezeWithPenalty(fr)}
                                    className="inline-flex items-center gap-1 px-2 py-1 rounded border border-emerald-300 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[11px] font-bold cursor-pointer"
                                  >
                                    <Unlock className="w-3 h-3" /> Unfreeze
                                  </button>
                                ) : (
                                  <span className="text-[10px] text-slate-500">Awaiting Mayor / Teacher / Admin</span>
                                )
                              ) : (
                                <span className="text-[10px] text-slate-400">Resolved</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  );
};
