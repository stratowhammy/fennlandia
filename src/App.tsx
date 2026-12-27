import React, { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import {
  apiAwardPoints,
  apiGetAppState,
  apiMe,
  apiSaveAppState,
  getAuthToken,
  setAuthToken,
  type AppCatalogEntry,
  type AppId,
  type CurrencyCode,
  type PlatformUser,
} from './api/client';
import { Algebra2App } from './apps/algebra2/Algebra2App';
import { Calculus1CourseApp } from './apps/calculus1-course/Calculus1CourseApp';
import { CrossroadsSimulatorApp } from './apps/crossroads-simulator/CrossroadsSimulatorApp';
import { Game24App } from './apps/game24/Game24App';
import { SetGameApp } from './apps/setgame/SetGameApp';
import { ChangePasswordModal } from './components/ChangePasswordModal';
import { BankingPortal } from './components/BankingPortal';
import { MarketExchange } from './components/MarketExchange';
import { WorldMapApp } from './components/WorldMapApp';
import { PoliceDashboard } from './components/PoliceDashboard';
import { CheckpointDossier } from './components/CheckpointDossier';
import { ExtraCreditMarket } from './components/ExtraCreditMarket';
import { FormulaPlaybook } from './components/FormulaPlaybook';
import { InteractiveCharts } from './components/InteractiveCharts';
import { LiveSimulator } from './components/LiveSimulator';
import { PlatformLogin } from './components/PlatformLogin';
import { PracticeArena } from './components/PracticeArena';
import { StaffDashboard } from './components/StaffDashboard';
import { StudentHub } from './components/StudentHub';
import { StudentStore } from './components/StudentStore';
import { TopBar, type AppTab } from './components/TopBar';
import { getTierById } from './curriculum';
import {
  createExportEnvelope,
  createInitialState,
  encodeEnvelopeBase64,
  normalizeSimulatorState,
  simulatorReducer,
  type SimulatorState,
} from './state/store';
import {
  parseHashToRoute,
  routesEqual,
  routeToHash,
  type AppRoute,
  type BankingTab,
  type ExchangeTab,
  type StaffTab,
} from './utils/appRouter';

const ALL_APP_ID_SET = new Set<string>([
  'financial-algebra',
  'algebra2-practice',
  'game-24',
  'set-game',
  'crossroads-simulator',
  'calculus1-course',
]);

function sanitizeInitialRoute(raw: AppRoute, u: PlatformUser): AppRoute {
  if (u.role === 'mayor') {
    return raw.view === 'worldmap' ? { view: 'worldmap' } : { view: 'police' };
  }
  if (u.role === 'teacher' || u.role === 'admin') {
    return raw.view === 'banking'
      ? { view: 'banking', bankingTab: raw.bankingTab ?? 'banker' }
      : { view: 'hub', staffTab: raw.staffTab ?? 'classes' };
  }
  if (ALL_APP_ID_SET.has(raw.view) && !u.enabledApps.includes(raw.view as AppId)) {
    return { view: 'hub' };
  }
  return raw;
}

export const App: React.FC = () => {
  const [booting, setBooting] = useState(true);
  const [user, setUser] = useState<PlatformUser | null>(null);
  const [apps, setApps] = useState<AppCatalogEntry[]>([]);
  const [route, setRoute] = useState<AppRoute>({ view: 'hub' });
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [loginMountKey, setLoginMountKey] = useState(0);

  const studentView = route.view;
  const activeTab: AppTab = route.faTab ?? 'practice';
  const staffTab: StaffTab = route.staffTab ?? 'classes';
  const bankingTab: BankingTab | undefined = route.bankingTab;
  const exchangeTab: ExchangeTab | undefined = route.exchangeTab;

  const routeRef = useRef<AppRoute>(route);
  routeRef.current = route;
  const userRef = useRef<PlatformUser | null>(user);
  userRef.current = user;
  const historyDepthRef = useRef(0);
  const routeStackRef = useRef<AppRoute[]>([{ view: 'hub' }]);

  // Financial Algebra Simulator state (synced to backend app_progress)
  const [faLoaded, setFaLoaded] = useState(false);
  const [faState, dispatch] = useReducer(
    simulatorReducer,
    undefined,
    () => createInitialState('100001')
  );
  const [selectedTierId, setSelectedTierId] = useState<number>(1);
  const [selectedModuleId, setSelectedModuleId] = useState<string>('T1-M1');
  const [exportToast, setExportToast] = useState<string | null>(null);
  const skipNextSaveRef = useRef(true);

  const flash = (msg: string) => {
    setExportToast(msg);
    setTimeout(() => setExportToast(null), 4000);
  };

  const refreshUser = useCallback(() => {
    if (!getAuthToken()) return;
    apiMe()
      .then((res) => {
        setUser(res.user);
        setApps(res.apps);
      })
      .catch(() => {});
  }, []);

  const navigateTo = useCallback((next: AppRoute, options?: { replace?: boolean }) => {
    const cur = routeRef.current;
    if (!options?.replace && routesEqual(cur, next)) return;
    const role = userRef.current?.role;
    const hash = routeToHash(next, role);
    setRoute(next);
    if (options?.replace) {
      routeStackRef.current[Math.max(0, routeStackRef.current.length - 1)] = next;
      window.history.replaceState({ appRoute: next, depth: historyDepthRef.current }, '', hash);
    } else {
      historyDepthRef.current += 1;
      routeStackRef.current = [...routeStackRef.current.slice(0, historyDepthRef.current), next];
      window.history.pushState({ appRoute: next, depth: historyDepthRef.current }, '', hash);
    }
  }, []);

  const navigateBackToHub = useCallback(() => {
    refreshUser();
    const stack = routeStackRef.current;
    const prev = historyDepthRef.current > 0 ? stack[historyDepthRef.current - 1] : undefined;
    if (historyDepthRef.current > 0 && prev && prev.view === 'hub') {
      window.history.back();
      return;
    }
    const role = userRef.current?.role;
    const hubRoute: AppRoute =
      role === 'teacher' || role === 'admin'
        ? { view: 'hub', staffTab: routeRef.current.staffTab ?? 'classes' }
        : { view: 'hub' };
    navigateTo(hubRoute);
  }, [navigateTo, refreshUser]);

  // Listen for browser Back / Forward buttons
  useEffect(() => {
    const onPopState = (event: PopStateEvent) => {
      const currentUser = userRef.current;
      if (!currentUser) return;
      const raw = (event.state?.appRoute as AppRoute | undefined) ?? parseHashToRoute(window.location.hash, currentUser.role);
      const next = sanitizeInitialRoute(raw, currentUser);
      const nextDepth = typeof event.state?.depth === 'number'
        ? event.state.depth
        : Math.max(0, historyDepthRef.current - 1);
      historyDepthRef.current = nextDepth;
      setRoute(next);
      if (next.view === 'hub' || next.view === 'store' || next.view === 'banking' || next.view === 'exchange') {
        refreshUser();
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [refreshUser]);

  // Restore session from server on page load
  useEffect(() => {
    const token = getAuthToken();
    if (!token) {
      setBooting(false);
      return;
    }
    apiMe()
      .then((res) => {
        setUser(res.user);
        setApps(res.apps);
        const parsed = parseHashToRoute(window.location.hash, res.user.role);
        const initial = sanitizeInitialRoute(parsed, res.user);
        historyDepthRef.current = 0;
        routeStackRef.current = [initial];
        setRoute(initial);
        window.history.replaceState({ appRoute: initial, depth: 0 }, '', routeToHash(initial, res.user.role));
      })
      .catch(() => {
        setAuthToken(null);
      })
      .finally(() => setBooting(false));
  }, []);

  // Load Financial Algebra progress when student enters it
  useEffect(() => {
    if (!user || user.role !== 'student' || studentView !== 'financial-algebra') return;
    let active = true;
    setFaLoaded(false);
    skipNextSaveRef.current = true;
    apiGetAppState<SimulatorState>('financial-algebra')
      .then((res) => {
        if (!active) return;
        const loaded = res.state
          ? normalizeSimulatorState(res.state)
          : createInitialState(user.accountNumber);
        dispatch({ type: 'LOAD_STATE', state: loaded });
        setSelectedTierId(loaded.currentTier);
        setSelectedModuleId(getTierById(loaded.currentTier).modules[0].id);
      })
      .catch(() => {
        if (!active) return;
        dispatch({ type: 'LOAD_STATE', state: createInitialState(user.accountNumber) });
      })
      .finally(() => {
        if (active) setFaLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [user?.accountNumber, user?.role, studentView]);

  // Persist Financial Algebra state changes to server
  useEffect(() => {
    if (!user || user.role !== 'student' || studentView !== 'financial-algebra' || !faLoaded) return;
    if (skipNextSaveRef.current) {
      skipNextSaveRef.current = false;
      return;
    }
    apiSaveAppState('financial-algebra', faState).catch(() => {});
  }, [faState, user, studentView, faLoaded]);

  const handleLogin = (loggedInUser: PlatformUser, catalog: AppCatalogEntry[]) => {
    setUser(loggedInUser);
    setApps(catalog);
    const initial: AppRoute =
      loggedInUser.role === 'mayor'
        ? { view: 'police' }
        : loggedInUser.role === 'teacher' || loggedInUser.role === 'admin'
          ? { view: 'hub', staffTab: 'classes' }
          : { view: 'hub' };
    historyDepthRef.current = 0;
    routeStackRef.current = [initial];
    setRoute(initial);
    window.history.replaceState({ appRoute: initial, depth: 0 }, '', routeToHash(initial, loggedInUser.role));
  };

  const handleLogout = async () => {
    const token = getAuthToken();
    setAuthToken(null);
    setUser(null);
    historyDepthRef.current = 0;
    routeStackRef.current = [{ view: 'hub' }];
    setRoute({ view: 'hub' });
    setShowChangePassword(false);
    setLoginMountKey((k) => k + 1);
    window.history.replaceState(null, '', '#/login');
    if (token) {
      try {
        await fetch('/api/auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
        });
      } catch {
        // Ignore network errors on logout
      }
    }
  };

  const handlePointsUpdated = useCallback((newPoints: number) => {
    setUser((prev) => (prev ? { ...prev, platformPoints: newPoints } : prev));
    if (!getAuthToken()) return;
    apiMe()
      .then((res) => {
        if (getAuthToken()) setUser(res.user);
      })
      .catch(() => {});
  }, []);

  const handleWalletsUpdated = useCallback((wallets: Record<CurrencyCode, number>, platformPoints?: number) => {
    setUser((prev) =>
      prev
        ? {
            ...prev,
            wallets,
            platformPoints: platformPoints !== undefined ? platformPoints : prev.platformPoints,
          }
        : prev
    );
  }, []);

  const handleAddTime = useCallback((moduleId: string, seconds: number) => {
    dispatch({ type: 'ADD_MODULE_TIME', moduleId, seconds });
  }, []);

  const handleSelectTier = (tierId: number) => {
    setSelectedTierId(tierId);
    setSelectedModuleId(getTierById(tierId).modules[0].id);
  };

  const handleExportSave = async () => {
    const envelope = await createExportEnvelope(faState);
    const json = JSON.stringify(envelope, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ledger-to-launch-${faState.studentCode}-T${faState.currentTier}.json`;
    a.click();
    URL.revokeObjectURL(url);
    try {
      await navigator.clipboard.writeText(encodeEnvelopeBase64(envelope));
    } catch {
      // Ignore clipboard denial
    }
    flash(`Backup save downloaded (Code: ${envelope.checksumSha256.slice(0, 12).toUpperCase()})`);
  };

  if (booting) {
    return (
      <div className="min-h-screen bg-slate-900 text-slate-300 flex items-center justify-center text-sm font-mono">
        Loading Ledger to Launch...
      </div>
    );
  }

  if (!user) {
    return <PlatformLogin key={loginMountKey} onLogin={handleLogin} />;
  }

  // Mayor Console (Regional Governance & Freeze Extensions)
  if (user.role === 'mayor') {
    const mayorTab = studentView === 'worldmap' ? 'worldmap' : 'police';
    return (
      <div className="min-h-screen bg-[#FAF8F5] flex flex-col">
        <header className="bg-slate-900 text-white px-4 py-3 border-b border-slate-800">
          <div className="max-w-[1366px] mx-auto flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-violet-600 flex items-center justify-center font-black text-xs">
                MYR
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-bold text-sm">Mayor Governance Console</span>
                  <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-[11px] font-mono text-violet-300">
                    #{user.accountNumber}
                  </span>
                </div>
                <div className="text-[11px] text-slate-400">
                  Region: {user.mayorRegionId ?? 'Assigned Region'}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => navigateTo({ view: 'police' })}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                  mayorTab === 'police' ? 'bg-white text-slate-900' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                Police &amp; Freeze Extensions
              </button>
              <button
                type="button"
                onClick={() => navigateTo({ view: 'worldmap' })}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                  mayorTab === 'worldmap' ? 'bg-white text-slate-900' : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                World Map
              </button>
              <button
                type="button"
                onClick={() => setShowChangePassword(true)}
                className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs cursor-pointer"
              >
                Password
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs cursor-pointer"
              >
                Sign Out
              </button>
            </div>
          </div>
        </header>
        {mayorTab === 'worldmap' ? (
          <WorldMapApp user={user} mode="student" onWalletsUpdated={handleWalletsUpdated} />
        ) : (
          <PoliceDashboard user={user} />
        )}
        {showChangePassword && (
          <ChangePasswordModal
            accountNumber={user.accountNumber}
            onClose={() => setShowChangePassword(false)}
          />
        )}
      </div>
    );
  }

  // Staff View (Teacher or Admin)
  if (user.role === 'teacher' || user.role === 'admin') {
    if (studentView === 'banking') {
      return (
        <BankingPortal
          user={user}
          defaultTab="banker"
          activeTab={bankingTab ?? 'banker'}
          onChangeTab={(nextTab) => navigateTo({ ...route, view: 'banking', bankingTab: nextTab })}
          onBack={navigateBackToHub}
        />
      );
    }
    return (
      <>
        <StaffDashboard
          user={user}
          apps={apps}
          activeTab={staffTab}
          onChangeTab={(nextTab) => navigateTo({ view: 'hub', staffTab: nextTab })}
          onOpenChangePassword={() => setShowChangePassword(true)}
          onOpenBankerConsole={() => navigateTo({ view: 'banking', bankingTab: 'banker', staffTab })}
          onLogout={handleLogout}
        />
        {showChangePassword && (
          <ChangePasswordModal
            accountNumber={user.accountNumber}
            onClose={() => setShowChangePassword(false)}
          />
        )}
      </>
    );
  }

  // Student View: Banking Portal
  if (studentView === 'banking') {
    return (
      <BankingPortal
        user={user}
        defaultTab="accounts"
        activeTab={bankingTab ?? 'accounts'}
        onChangeTab={(nextTab) => navigateTo({ view: 'banking', bankingTab: nextTab })}
        onBack={navigateBackToHub}
      />
    );
  }

  // Student View: Fennlandia Market Exchange
  if (studentView === 'exchange') {
    return (
      <MarketExchange
        user={user}
        activeTab={exchangeTab ?? 'markets'}
        onChangeTab={(nextTab) => navigateTo({ view: 'exchange', exchangeTab: nextTab })}
        onBack={navigateBackToHub}
      />
    );
  }

  // Student View: Regional World Map
  if (studentView === 'worldmap') {
    return (
      <WorldMapApp
        user={user}
        mode="student"
        onBack={navigateBackToHub}
        onWalletsUpdated={handleWalletsUpdated}
      />
    );
  }

  // Student View: Police Dashboard (Assigned Student Officer)
  if (studentView === 'police') {
    return <PoliceDashboard user={user} onBack={navigateBackToHub} />;
  }

  // Student View: Store
  if (studentView === 'store') {
    return (
      <StudentStore
        wallets={user.wallets ?? { phi: 0, alpha: 0, delta: 0, zeta: 0 }}
        classNameLabel={user.className}
        onWalletsUpdated={handleWalletsUpdated}
        onBack={navigateBackToHub}
      />
    );
  }

  // Student View: Extra Credit Market & Auctions
  if (studentView === 'market') {
    return (
      <ExtraCreditMarket
        onWalletsUpdated={handleWalletsUpdated}
        onBack={navigateBackToHub}
      />
    );
  }

  // Student View: Set Card Game
  if (studentView === 'set-game') {
    return (
      <SetGameApp
        accountNumber={user.accountNumber}
        wallets={user.wallets ?? { phi: 0, alpha: 0, delta: 0, zeta: 0, omega: 0, sigma: 0 }}
        onBack={navigateBackToHub}
        onWalletsUpdated={handleWalletsUpdated}
      />
    );
  }

  // Student View: Calculus 1 Video Course
  if (studentView === 'calculus1-course') {
    return (
      <Calculus1CourseApp
        accountNumber={user.accountNumber}
        onBack={navigateBackToHub}
        onPointsUpdated={handlePointsUpdated}
      />
    );
  }

  // Student View: Crossroads Financial Simulator
  if (studentView === 'crossroads-simulator') {
    return (
      <CrossroadsSimulatorApp
        accountNumber={user.accountNumber}
        onBack={navigateBackToHub}
        onPointsUpdated={handlePointsUpdated}
      />
    );
  }

  // Student View: Algebra 2 Practice Webapp
  if (studentView === 'algebra2-practice') {
    return (
      <Algebra2App
        accountNumber={user.accountNumber}
        onBack={navigateBackToHub}
        onPointsUpdated={handlePointsUpdated}
      />
    );
  }

  // Student View: 24 Game Applet
  if (studentView === 'game-24') {
    return (
      <Game24App
        onBack={navigateBackToHub}
        onPointsUpdated={handlePointsUpdated}
      />
    );
  }

  // Student View: Financial Algebra Simulator
  if (studentView === 'financial-algebra') {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col overflow-x-hidden">
        <TopBar
          state={faState}
          activeTab={activeTab}
          onChangeTab={(nextTab) => navigateTo({ view: 'financial-algebra', faTab: nextTab })}
          onExportSave={handleExportSave}
          onBackToHub={navigateBackToHub}
          onSwitchSession={handleLogout}
          onOpenChangePassword={() => setShowChangePassword(true)}
          platformPoints={user.platformPoints}
          selectedTierId={selectedTierId}
          onSelectTier={handleSelectTier}
        />

        {showChangePassword && (
          <ChangePasswordModal
            accountNumber={user.accountNumber}
            onClose={() => setShowChangePassword(false)}
            onChanged={() => flash('Password updated! Your account number stays locked.')}
          />
        )}

        {exportToast && (
          <div className="no-print fixed bottom-4 right-4 z-40 bg-slate-900 text-emerald-300 text-xs font-mono px-4 py-2.5 rounded-lg shadow-lg border border-emerald-500/40">
            {exportToast}
          </div>
        )}

        <main className="flex-1 pb-8">
          {!faLoaded ? (
            <div className="p-8 text-center text-sm text-slate-500">Loading your saved progress...</div>
          ) : (
            <>
              {activeTab === 'practice' && (
                <PracticeArena
                  state={faState}
                  selectedTierId={selectedTierId}
                  selectedModuleId={selectedModuleId}
                  onSelectModule={setSelectedModuleId}
                  onAttempt={(details) => dispatch({ type: 'LOG_ATTEMPT', ...details })}
                  onAddTime={handleAddTime}
                  onPracticeWin={async (moduleId, problemIndex, mpEarned, label) => {
                    const already = faState.moduleProgress[moduleId]?.solvedIndices.includes(problemIndex) ?? false;
                    dispatch({ type: 'RECORD_PRACTICE_WIN', moduleId, problemIndex, mpEarned, label });
                    if (!already) {
                      try {
                        const ruleKey = problemIndex >= 2 ? 'fa_practice_stage2' : 'fa_practice_stage1';
                        const award = await apiAwardPoints('financial-algebra', ruleKey, label);
                        handleWalletsUpdated(award.wallets, award.platformPoints);
                        flash(`+Δ${award.awarded} Delta earned!`);
                      } catch {
                        // Ignore
                      }
                    }
                  }}
                />
              )}

              {activeTab === 'live' && (
                <LiveSimulator
                  state={faState}
                  onLiveWin={async (eventId, mpEarned, cashDeltaCents, label) => {
                    const already = faState.completedLiveEvents.includes(eventId);
                    dispatch({ type: 'RECORD_LIVE_WIN', eventId, mpEarned, cashDeltaCents, label });
                    if (!already) {
                      try {
                        const award = await apiAwardPoints('financial-algebra', 'fa_live_event', label);
                        handleWalletsUpdated(award.wallets, award.platformPoints);
                        flash(`+Δ${award.awarded} Delta earned!`);
                      } catch {
                        // Ignore
                      }
                    }
                  }}
                  onLiveMiss={(eventId, moduleId, penaltyCents, label) =>
                    dispatch({ type: 'RECORD_LIVE_MISS', eventId, moduleId, penaltyCents, label })
                  }
                  onJumpToPractice={(tierId, moduleId) => {
                    setSelectedTierId(tierId);
                    setSelectedModuleId(moduleId);
                    navigateTo({ view: 'financial-algebra', faTab: 'practice' });
                  }}
                />
              )}

              {activeTab === 'lab' && <InteractiveCharts />}

              {activeTab === 'playbook' && <FormulaPlaybook />}

              {activeTab === 'checkpoints' && (
                <CheckpointDossier
                  state={faState}
                  onConfirmArtifact={async (artifactNumber, nextTier) => {
                    const already = faState.confirmedArtifacts.includes(artifactNumber);
                    dispatch({ type: 'CONFIRM_ARTIFACT', artifactNumber, nextTier });
                    if (!already) {
                      try {
                        const award = await apiAwardPoints(
                          'financial-algebra',
                          'fa_artifact_confirm',
                          `Confirmed Checkpoint Artifact ${artifactNumber}`
                        );
                        handlePointsUpdated(award.platformPoints);
                        flash(`Checkpoint confirmed! +${award.awarded} Platform Points earned!`);
                      } catch {
                        // Ignore
                      }
                    }
                  }}
                />
              )}
            </>
          )}
        </main>
      </div>
    );
  }

  // Student View: Hub
  return (
    <>
      <StudentHub
        user={user}
        apps={apps}
        onLaunchApp={(appId) =>
          navigateTo(
            appId === 'financial-algebra'
              ? { view: appId, faTab: 'practice' }
              : { view: appId }
          )
        }
        onOpenStore={() => navigateTo({ view: 'store' })}
        onOpenMarket={() => navigateTo({ view: 'market' })}
        onOpenBanking={() => navigateTo({ view: 'banking', bankingTab: 'accounts' })}
        onOpenExchange={() => navigateTo({ view: 'exchange', exchangeTab: 'markets' })}
        onOpenWorldMap={() => navigateTo({ view: 'worldmap' })}
        onOpenPolice={user.isPolice ? () => navigateTo({ view: 'police' }) : undefined}
        onOpenChangePassword={() => setShowChangePassword(true)}
        onLogout={handleLogout}
      />
      {showChangePassword && (
        <ChangePasswordModal
          accountNumber={user.accountNumber}
          onClose={() => setShowChangePassword(false)}
        />
      )}
    </>
  );
};

export default App;
