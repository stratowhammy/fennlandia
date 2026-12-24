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

type StudentView = 'hub' | 'store' | 'market' | 'banking' | 'exchange' | AppId;

export const App: React.FC = () => {
  const [booting, setBooting] = useState(true);
  const [user, setUser] = useState<PlatformUser | null>(null);
  const [apps, setApps] = useState<AppCatalogEntry[]>([]);
  const [studentView, setStudentView] = useState<StudentView>('hub');
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [loginMountKey, setLoginMountKey] = useState(0);

  // Financial Algebra Simulator state (synced to backend app_progress)
  const [faLoaded, setFaLoaded] = useState(false);
  const [faState, dispatch] = useReducer(
    simulatorReducer,
    undefined,
    () => createInitialState('100001')
  );
  const [activeTab, setActiveTab] = useState<AppTab>('practice');
  const [selectedTierId, setSelectedTierId] = useState<number>(1);
  const [selectedModuleId, setSelectedModuleId] = useState<string>('T1-M1');
  const [exportToast, setExportToast] = useState<string | null>(null);
  const skipNextSaveRef = useRef(true);

  const flash = (msg: string) => {
    setExportToast(msg);
    setTimeout(() => setExportToast(null), 4000);
  };

  const refreshUser = () => {
    apiMe()
      .then((res) => {
        setUser(res.user);
        setApps(res.apps);
      })
      .catch(() => {});
  };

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
    setStudentView('hub');
  };

  const handleLogout = async () => {
    const token = getAuthToken();
    setAuthToken(null);
    setUser(null);
    setStudentView('hub');
    setShowChangePassword(false);
    setLoginMountKey((k) => k + 1);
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

  // Staff View (Teacher or Admin)
  if (user.role === 'teacher' || user.role === 'admin') {
    if (studentView === 'banking') {
      return (
        <BankingPortal
          user={user}
          defaultTab="banker"
          onBack={() => {
            refreshUser();
            setStudentView('hub');
          }}
        />
      );
    }
    return (
      <>
        <StaffDashboard
          user={user}
          apps={apps}
          onOpenChangePassword={() => setShowChangePassword(true)}
          onOpenBankerConsole={() => setStudentView('banking')}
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
        onBack={() => {
          refreshUser();
          setStudentView('hub');
        }}
      />
    );
  }

  // Student View: Fennlandia Market Exchange
  if (studentView === 'exchange') {
    return (
      <MarketExchange
        user={user}
        onBack={() => {
          refreshUser();
          setStudentView('hub');
        }}
      />
    );
  }

  // Student View: Store
  if (studentView === 'store') {
    return (
      <StudentStore
        wallets={user.wallets ?? { phi: 0, alpha: 0, delta: 0, zeta: 0 }}
        classNameLabel={user.className}
        onWalletsUpdated={handleWalletsUpdated}
        onBack={() => setStudentView('hub')}
      />
    );
  }

  // Student View: Extra Credit Market & Auctions
  if (studentView === 'market') {
    return (
      <ExtraCreditMarket
        onWalletsUpdated={handleWalletsUpdated}
        onBack={() => setStudentView('hub')}
      />
    );
  }

  // Student View: Set Card Game
  if (studentView === 'set-game') {
    return (
      <SetGameApp
        accountNumber={user.accountNumber}
        wallets={user.wallets ?? { phi: 0, alpha: 0, delta: 0, zeta: 0, omega: 0, sigma: 0 }}
        onBack={() => setStudentView('hub')}
        onWalletsUpdated={handleWalletsUpdated}
      />
    );
  }

  // Student View: Calculus 1 Video Course
  if (studentView === 'calculus1-course') {
    return (
      <Calculus1CourseApp
        accountNumber={user.accountNumber}
        onBack={() => setStudentView('hub')}
        onPointsUpdated={handlePointsUpdated}
      />
    );
  }

  // Student View: Crossroads Financial Simulator
  if (studentView === 'crossroads-simulator') {
    return (
      <CrossroadsSimulatorApp
        accountNumber={user.accountNumber}
        onBack={() => setStudentView('hub')}
        onPointsUpdated={handlePointsUpdated}
      />
    );
  }

  // Student View: Algebra 2 Practice Webapp
  if (studentView === 'algebra2-practice') {
    return (
      <Algebra2App
        accountNumber={user.accountNumber}
        onBack={() => setStudentView('hub')}
        onPointsUpdated={handlePointsUpdated}
      />
    );
  }

  // Student View: 24 Game Applet
  if (studentView === 'game-24') {
    return (
      <Game24App
        onBack={() => setStudentView('hub')}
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
          onChangeTab={setActiveTab}
          onExportSave={handleExportSave}
          onBackToHub={() => setStudentView('hub')}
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
                        flash(`+φ${award.awarded} Phi earned!`);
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
                        flash(`+φ${award.awarded} Phi earned!`);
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
                    setActiveTab('practice');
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
        onLaunchApp={(appId) => setStudentView(appId)}
        onOpenStore={() => setStudentView('store')}
        onOpenMarket={() => setStudentView('market')}
        onOpenBanking={() => setStudentView('banking')}
        onOpenExchange={() => setStudentView('exchange')}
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
