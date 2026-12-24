import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  Clock,
  Flame,
  Lightbulb,
  Play,
  Plus,
  RefreshCw,
  Trophy,
  Users,
} from 'lucide-react';
import {
  apiClaimSet,
  apiCreateSetRoom,
  apiGetAppState,
  apiGetSetRoom,
  apiJoinSetRoom,
  apiListSetRooms,
  apiSaveAppState,
  apiScoreSoloSet,
  apiStartSetRoom,
  type CurrencyCode,
  type SetRoomSummary,
} from '../../api/client';
import { SetCardSvg } from './SetCardSvg';
import { drawShuffledBoard } from './boardPool';
import { findAllSets, getCompetitiveTimerSeconds, isValidSet } from './engine';

interface SetSoloStats {
  soloSolved: number;
  soloAttempts: number;
  currentStreak: number;
  bestStreak: number;
  totalZetaEarned: number;
  lastPlayedAt?: string;
}

const DEFAULT_SOLO_STATS: SetSoloStats = {
  soloSolved: 0,
  soloAttempts: 0,
  currentStreak: 0,
  bestStreak: 0,
  totalZetaEarned: 0,
};

interface SetGameAppProps {
  accountNumber: string;
  wallets: Record<CurrencyCode, number>;
  onBack: () => void;
  onWalletsUpdated: (wallets: Record<CurrencyCode, number>, platformPoints?: number) => void;
}

export const SetGameApp: React.FC<SetGameAppProps> = ({
  accountNumber,
  wallets,
  onBack,
  onWalletsUpdated,
}) => {
  const [tab, setTab] = useState<'solo' | 'multi'>('solo');

  // Solo Mode state
  const [soloMode, setSoloMode] = useState<'competitive' | 'practice'>('competitive');
  const [practiceTimerType, setPracticeTimerType] = useState<'infinite' | 'custom'>('infinite');
  const [practiceCustomSec, setPracticeCustomSec] = useState(45);
  const [board, setBoard] = useState(() => drawShuffledBoard());
  const [selected, setSelected] = useState<number[]>([]);
  const [hintIds, setHintIds] = useState<number[]>([]);
  const [timeLeft, setTimeLeft] = useState<number | null>(() => getCompetitiveTimerSeconds(3));
  const [soloFeedback, setSoloFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [soloStats, setSoloStats] = useState<SetSoloStats>(DEFAULT_SOLO_STATS);

  // Multiplayer Mode state
  const [rooms, setRooms] = useState<SetRoomSummary[]>([]);
  const [activeRoom, setActiveRoom] = useState<SetRoomSummary | null>(null);
  const [roomName, setRoomName] = useState('Period 1 Set Live');
  const [roomMode, setRoomMode] = useState<'timed_infinite' | 'single_deck'>('timed_infinite');
  const [roomDuration, setRoomDuration] = useState(300); // 5:00 default
  const [roomMinSize, setRoomMinSize] = useState(12);
  const [mpSelected, setMpSelected] = useState<number[]>([]);
  const [mpFeedback, setMpFeedback] = useState<{ ok: boolean; text: string } | null>(null);

  // Initialize solo timer cleanly to match initial board
  useEffect(() => {
    const startSec =
      soloMode === 'competitive'
        ? getCompetitiveTimerSeconds(board.setCount)
        : practiceTimerType === 'infinite'
          ? null
          : practiceCustomSec;
    setTimeLeft(startSec);
  }, [soloMode, practiceTimerType, practiceCustomSec, board.cards]);

  // Load saved solo stats
  useEffect(() => {
    apiGetAppState<SetSoloStats>('set-game')
      .then((res) => {
        if (res.state) setSoloStats({ ...DEFAULT_SOLO_STATS, ...res.state });
      })
      .catch(() => {});
  }, []);

  // Solo countdown timer
  useEffect(() => {
    if (tab !== 'solo' || timeLeft === null) return;
    if (timeLeft <= 0) {
      setSoloFeedback({ ok: false, text: 'Time expired! Dealing a fresh 12-card board.' });
      const nextStats = { ...soloStats, currentStreak: 0, lastPlayedAt: new Date().toISOString() };
      setSoloStats(nextStats);
      apiSaveAppState('set-game', nextStats).catch(() => {});
      setSelected([]);
      setHintIds([]);
      setBoard(drawShuffledBoard());
      return;
    }
    const id = window.setInterval(() => {
      setTimeLeft((t) => (t === null ? null : Math.max(0, t - 1)));
    }, 1000);
    return () => window.clearInterval(id);
  }, [tab, timeLeft]);

  // Poll rooms when in Multiplayer tab
  useEffect(() => {
    if (tab !== 'multi') return;
    const refresh = () => {
      if (activeRoom) {
        apiGetSetRoom(activeRoom.id)
          .then((res) => setActiveRoom(res.room))
          .catch(() => {});
      } else {
        apiListSetRooms()
          .then((res) => setRooms(res.rooms))
          .catch(() => {});
      }
    };
    refresh();
    const id = window.setInterval(refresh, 1500);
    return () => window.clearInterval(id);
  }, [tab, activeRoom?.id]);

  const dealFreshSolo = () => {
    setSelected([]);
    setHintIds([]);
    setBoard(drawShuffledBoard());
  };

  const handleSoloCardClick = async (cardId: number) => {
    setSoloFeedback(null);
    let next = selected.includes(cardId)
      ? selected.filter((id) => id !== cardId)
      : [...selected, cardId];

    if (next.length < 3) {
      setSelected(next);
      return;
    }

    const [a, b, c] = next;
    const valid = isValidSet(a, b, c);
    setSelected([]);
    setHintIds([]);

    if (valid) {
      let zetaText = '';
      let earned = 0;
      if (soloMode === 'competitive') {
        try {
          const res = await apiScoreSoloSet(timeLeft ?? 0, board.setCount);
          earned = res.zetaAwarded;
          onWalletsUpdated(res.wallets, res.platformPoints);
          zetaText = ` +Δ${res.zetaAwarded} earned (${timeLeft ?? 0}s left bonus)!`;
        } catch {
          // Ignore network error
        }
      } else {
        zetaText = ' (Practice mode — no Delta awarded)';
      }

      const nextStreak = soloStats.currentStreak + 1;
      const nextStats: SetSoloStats = {
        soloSolved: soloStats.soloSolved + 1,
        soloAttempts: soloStats.soloAttempts + 1,
        currentStreak: nextStreak,
        bestStreak: Math.max(soloStats.bestStreak, nextStreak),
        totalZetaEarned: soloStats.totalZetaEarned + earned,
        lastPlayedAt: new Date().toISOString(),
      };
      setSoloStats(nextStats);
      apiSaveAppState('set-game', nextStats).catch(() => {});
      setSoloFeedback({ ok: true, text: `Valid Set!${zetaText}` });
      // Immediately deal a new spatially-shuffled 12-card layout
      setBoard(drawShuffledBoard());
    } else {
      const nextStats: SetSoloStats = {
        ...soloStats,
        soloAttempts: soloStats.soloAttempts + 1,
        currentStreak: 0,
        lastPlayedAt: new Date().toISOString(),
      };
      setSoloStats(nextStats);
      apiSaveAppState('set-game', nextStats).catch(() => {});
      setSoloFeedback({
        ok: false,
        text: 'Not a set — each trait (count, shape, color, shading) must be all the same or all different.',
      });
    }
  };

  const handleSoloHint = () => {
    const sets = findAllSets(board.cards);
    if (sets.length > 0) {
      setHintIds([sets[0][0], sets[0][1]]);
    }
  };

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiCreateSetRoom({
        name: roomName,
        mode: roomMode,
        durationSeconds: roomDuration,
        minTableSize: roomMinSize,
      });
      setActiveRoom(res.room);
      setMpSelected([]);
      setMpFeedback(null);
    } catch (err) {
      setMpFeedback({ ok: false, text: (err as Error).message });
    }
  };

  const handleJoinRoom = async (id: string) => {
    try {
      const res = await apiJoinSetRoom(id);
      setActiveRoom(res.room);
      setMpSelected([]);
      setMpFeedback(null);
    } catch (err) {
      setMpFeedback({ ok: false, text: (err as Error).message });
    }
  };

  const handleStartRoom = async () => {
    if (!activeRoom) return;
    try {
      const res = await apiStartSetRoom(activeRoom.id);
      setActiveRoom(res.room);
    } catch (err) {
      setMpFeedback({ ok: false, text: (err as Error).message });
    }
  };

  const handleMpCardClick = async (cardId: number) => {
    if (!activeRoom || activeRoom.status !== 'playing') return;
    const next = mpSelected.includes(cardId)
      ? mpSelected.filter((id) => id !== cardId)
      : [...mpSelected, cardId];

    if (next.length < 3) {
      setMpSelected(next);
      return;
    }
    setMpSelected([]);
    try {
      const res = await apiClaimSet(activeRoom.id, next);
      setActiveRoom(res.room);
      onWalletsUpdated(res.wallets);
      setMpFeedback({ ok: res.valid, text: res.message });
    } catch (err) {
      setMpFeedback({ ok: false, text: (err as Error).message });
    }
  };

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
              <h1 className="font-bold text-sm">Set Card Game</h1>
              <div className="text-[11px] text-slate-400">
                Earn Delta (<span className="font-mono text-indigo-300">Δ</span>) • Every board guarantees at least 1 valid set
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <span className="px-2.5 py-1 rounded-lg bg-indigo-900/50 border border-indigo-400/40 font-mono font-bold text-indigo-200">
              Δ{Math.round((wallets.delta ?? 0) * 100) / 100} Delta
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              {soloStats.soloSolved} Solved
            </span>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 border border-amber-500/40 text-amber-300">
              <Flame className="w-3.5 h-3.5" />
              {soloStats.currentStreak}
            </span>
          </div>
        </div>

        <div className="max-w-[1366px] mx-auto mt-2 pt-2 border-t border-slate-800 flex gap-1.5">
          <button
            type="button"
            onClick={() => setTab('solo')}
            className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${
              tab === 'solo' ? 'bg-white text-slate-900' : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            Single-Player (300 Boards)
          </button>
          <button
            type="button"
            onClick={() => setTab('multi')}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-semibold cursor-pointer ${
              tab === 'multi' ? 'bg-white text-slate-900' : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            <Users className="w-3.5 h-3.5" /> Multiplayer Rooms
          </button>
        </div>
      </header>

      <main className="max-w-[1280px] w-full mx-auto p-4 space-y-3">
        {/* SOLO MODE */}
        {tab === 'solo' && (
          <>
            <div className="bg-white border border-slate-200 rounded-xl p-3 shadow-xs flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex rounded-lg bg-slate-100 p-0.5">
                  <button
                    type="button"
                    onClick={() => setSoloMode('competitive')}
                    className={`px-3 py-1 rounded-md text-xs font-bold cursor-pointer ${
                      soloMode === 'competitive' ? 'bg-purple-600 text-white' : 'text-slate-600'
                    }`}
                  >
                    Competitive (Δ Points)
                  </button>
                  <button
                    type="button"
                    onClick={() => setSoloMode('practice')}
                    className={`px-3 py-1 rounded-md text-xs font-bold cursor-pointer ${
                      soloMode === 'practice' ? 'bg-slate-900 text-white' : 'text-slate-600'
                    }`}
                  >
                    Practice / Custom
                  </button>
                </div>

                {soloMode === 'practice' && (
                  <div className="flex items-center gap-2 text-xs">
                    <select
                      value={practiceTimerType}
                      onChange={(e) => setPracticeTimerType(e.target.value as 'infinite' | 'custom')}
                      className="rounded border border-slate-300 px-2 py-1 bg-white"
                    >
                      <option value="infinite">Infinite Timer</option>
                      <option value="custom">Custom Seconds</option>
                    </select>
                    {practiceTimerType === 'custom' && (
                      <input
                        type="number"
                        min={10}
                        max={300}
                        value={practiceCustomSec}
                        onChange={(e) => setPracticeCustomSec(Math.max(10, Math.min(300, Number(e.target.value) || 45)))}
                        className="w-16 rounded border border-slate-300 px-2 py-1 font-mono"
                      />
                    )}
                  </div>
                )}

                <span className="text-[11px] bg-slate-100 border border-slate-200 px-2 py-1 rounded font-semibold text-slate-700">
                  {board.setCount} valid set{board.setCount > 1 ? 's' : ''} on board
                  {soloMode === 'competitive' ? ` • ${getCompetitiveTimerSeconds(board.setCount)}s timer` : ''}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-slate-900 text-white font-mono text-sm font-bold">
                  <Clock className="w-4 h-4 text-amber-400" />
                  {timeLeft === null ? '∞' : `${timeLeft}s`}
                </div>
                <button
                  type="button"
                  onClick={handleSoloHint}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <Lightbulb className="w-3.5 h-3.5 text-amber-500" /> Hint
                </button>
                <button
                  type="button"
                  onClick={dealFreshSolo}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> New Board
                </button>
              </div>
            </div>

            {soloFeedback && (
              <div
                className={`rounded-xl border px-3.5 py-2 text-xs font-semibold flex items-center gap-2 ${
                  soloFeedback.ok
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-rose-50 border-rose-200 text-rose-900'
                }`}
              >
                {soloFeedback.ok && <Award className="w-4 h-4 text-emerald-600 shrink-0" />}
                {soloFeedback.text}
              </div>
            )}

            <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
              {board.cards.map((cid) => (
                <SetCardSvg
                  key={cid}
                  cardId={cid}
                  selected={selected.includes(cid)}
                  hinted={hintIds.includes(cid)}
                  onClick={() => handleSoloCardClick(cid)}
                />
              ))}
            </div>

            <div className="text-[11px] text-slate-500 text-center">
              Competitive Timers: <strong>3 sets = 20s</strong> • <strong>2 sets = 40s</strong> • <strong>1 set = 60s</strong>. More time remaining = more Delta (<span className="font-mono">Δ</span>)!
            </div>
          </>
        )}

        {/* MULTIPLAYER MODE */}
        {tab === 'multi' && !activeRoom && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            <form
              onSubmit={handleCreateRoom}
              className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-3"
            >
              <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                <Plus className="w-4 h-4 text-indigo-600" /> Create Custom Room
              </h2>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Room Name</label>
                <input
                  value={roomName}
                  onChange={(e) => setRoomName(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  required
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Game Mode</label>
                <select
                  value={roomMode}
                  onChange={(e) => setRoomMode(e.target.value as 'timed_infinite' | 'single_deck')}
                  className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white"
                >
                  <option value="timed_infinite">Timed / Infinite Supply</option>
                  <option value="single_deck">Single Deck (81 Cards)</option>
                </select>
              </div>
              {roomMode === 'timed_infinite' && (
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Duration</label>
                  <div className="flex flex-wrap gap-1.5 mb-1.5">
                    {[
                      { s: 300, l: '5:00' },
                      { s: 600, l: '10:00' },
                      { s: 900, l: '15:00' },
                    ].map((opt) => (
                      <button
                        key={opt.s}
                        type="button"
                        onClick={() => setRoomDuration(opt.s)}
                        className={`px-2.5 py-1 rounded text-xs font-bold border cursor-pointer ${
                          roomDuration === opt.s ? 'bg-indigo-600 text-white border-indigo-600' : 'bg-slate-50 border-slate-300'
                        }`}
                      >
                        {opt.l}
                      </button>
                    ))}
                  </div>
                  <input
                    type="number"
                    min={30}
                    max={3600}
                    value={roomDuration}
                    onChange={(e) => setRoomDuration(Math.max(30, Number(e.target.value) || 300))}
                    className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-mono"
                    placeholder="Custom seconds"
                  />
                </div>
              )}
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">
                  Minimum Table Size: <strong>{roomMinSize} cards</strong>
                </label>
                <input
                  type="range"
                  min={12}
                  max={36}
                  step={3}
                  value={roomMinSize}
                  onChange={(e) => setRoomMinSize(Number(e.target.value))}
                  className="w-full accent-purple-600"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold cursor-pointer"
              >
                Create & Enter Room
              </button>
            </form>

            <section className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-bold text-slate-900">Active Live Rooms</h2>
                <button
                  type="button"
                  onClick={() => apiListSetRooms().then((r) => setRooms(r.rooms)).catch(() => {})}
                  className="text-xs text-indigo-600 font-semibold cursor-pointer inline-flex items-center gap-1"
                >
                  <RefreshCw className="w-3 h-3" /> Refresh
                </button>
              </div>
              {rooms.length === 0 ? (
                <div className="border border-dashed border-slate-300 rounded-lg p-6 text-center text-xs text-slate-500">
                  No rooms open yet — create one on the left to play live with classmates!
                </div>
              ) : (
                <div className="space-y-2">
                  {rooms.map((r) => (
                    <div key={r.id} className="border border-slate-200 rounded-lg p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div>
                        <div className="font-bold text-slate-900">{r.name}</div>
                        <div className="text-slate-500">
                          {r.mode === 'single_deck' ? 'Single Deck (81 cards)' : `Timed (${Math.round(r.durationSeconds / 60)}m)`} • Min {r.minTableSize} cards • {r.players.length} player(s) • <span className="uppercase font-bold">{r.status}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleJoinRoom(r.id)}
                        className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold cursor-pointer"
                      >
                        Join Room
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        )}

        {/* ACTIVE MULTIPLAYER ROOM */}
        {tab === 'multi' && activeRoom && (
          <div className="space-y-3">
            <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setActiveRoom(null)}
                  className="px-2.5 py-1 rounded border border-slate-300 font-semibold cursor-pointer"
                >
                  ← Rooms
                </button>
                <div>
                  <div className="font-bold text-sm text-slate-900">{activeRoom.name}</div>
                  <div className="text-slate-500">{activeRoom.lastEvent}</div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-1 rounded bg-slate-100 font-mono font-bold">
                  {activeRoom.mode === 'single_deck'
                    ? `Deck: ${activeRoom.deckRemaining ?? 0} left`
                    : activeRoom.remainingSeconds !== null
                      ? `Time: ${Math.floor(activeRoom.remainingSeconds / 60)}:${String(activeRoom.remainingSeconds % 60).padStart(2, '0')}`
                      : `${Math.round(activeRoom.durationSeconds / 60)}:00`}
                </span>
                {activeRoom.status === 'lobby' && activeRoom.hostAccountNumber === accountNumber && (
                  <button
                    type="button"
                    onClick={handleStartRoom}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" /> Start Round
                  </button>
                )}
              </div>
            </div>

            {mpFeedback && (
              <div className={`rounded-lg border px-3 py-2 text-xs font-semibold ${mpFeedback.ok ? 'bg-emerald-50 border-emerald-200 text-emerald-900' : 'bg-rose-50 border-rose-200 text-rose-900'}`}>
                {mpFeedback.text}
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-start">
              <div className={`lg:col-span-9 grid gap-2 ${activeRoom.tableCards.length > 18 ? 'grid-cols-4 sm:grid-cols-6' : 'grid-cols-3 sm:grid-cols-4'}`}>
                {activeRoom.tableCards.map((cid) => (
                  <SetCardSvg
                    key={cid}
                    cardId={cid}
                    compact={activeRoom.tableCards.length > 18}
                    selected={mpSelected.includes(cid)}
                    onClick={() => handleMpCardClick(cid)}
                  />
                ))}
              </div>
              <div className="lg:col-span-3 bg-white border border-slate-200 rounded-xl p-3 space-y-2 text-xs">
                <div className="font-bold text-slate-900 flex items-center gap-1.5">
                  <Trophy className="w-4 h-4 text-amber-500" /> Scoreboard
                </div>
                {activeRoom.players.map((p) => (
                  <div key={p.accountNumber} className="flex items-center justify-between border-b border-slate-100 pb-1">
                    <span className="font-mono font-bold">
                      #{p.accountNumber}
                      {activeRoom.winnerAccountNumbers.includes(p.accountNumber) && ' 🏆'}
                    </span>
                    <span className="tabular-nums">
                      <strong>{p.setsFound}</strong> sets • <span className="text-indigo-700 font-mono">Δ{p.zetaEarned}</span>
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
