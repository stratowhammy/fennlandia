import React, { useCallback, useEffect, useReducer, useState } from 'react';
import { ChangePasswordModal } from './components/ChangePasswordModal';
import { CheckpointDossier } from './components/CheckpointDossier';
import { FormulaPlaybook } from './components/FormulaPlaybook';
import { InteractiveCharts } from './components/InteractiveCharts';
import { LiveSimulator } from './components/LiveSimulator';
import { PracticeArena } from './components/PracticeArena';
import { SessionGate } from './components/SessionGate';
import { TeacherConsole } from './components/TeacherConsole';
import { TopBar, type AppTab } from './components/TopBar';
import { getTierById } from './curriculum';
import {
  getAccountByNumber,
  getActiveAccountNumber,
  setActiveAccountNumber,
  syncAccountState,
  type StudentAccount,
} from './state/accounts';
import {
  clearPersistedState,
  createExportEnvelope,
  createInitialState,
  encodeEnvelopeBase64,
  loadPersistedState,
  savePersistedState,
  simulatorReducer,
  type SimulatorState,
} from './state/store';

function loadInitialSession(): { activeAccountNumber: string | null; state: SimulatorState | null } {
  const acctNum = getActiveAccountNumber();
  if (acctNum) {
    const acct = getAccountByNumber(acctNum);
    if (acct) {
      return { activeAccountNumber: acct.accountNumber, state: acct.state };
    }
    setActiveAccountNumber(null);
  }
  const guest = loadPersistedState();
  return { activeAccountNumber: null, state: guest };
}

export const App: React.FC = () => {
  const [route, setRoute] = useState<'app' | 'teacher'>(() =>
    window.location.hash === '#/teacher' ? 'teacher' : 'app'
  );
  const initial = loadInitialSession();
  const [activeAccountNumber, setActiveAcct] = useState<string | null>(initial.activeAccountNumber);
  const [sessionActive, setSessionActive] = useState<boolean>(() => Boolean(initial.state));
  const [state, dispatch] = useReducer(
    simulatorReducer,
    undefined,
    () => initial.state ?? createInitialState('FA26-DEMO-01')
  );
  const [activeTab, setActiveTab] = useState<AppTab>('practice');
  const [selectedTierId, setSelectedTierId] = useState<number>(() => state.currentTier);
  const [selectedModuleId, setSelectedModuleId] = useState<string>(
    () => getTierById(state.currentTier).modules[0].id
  );
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [exportToast, setExportToast] = useState<string | null>(null);

  useEffect(() => {
    const onHash = () => setRoute(window.location.hash === '#/teacher' ? 'teacher' : 'app');
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    if (!sessionActive) return;
    if (activeAccountNumber) {
      syncAccountState(activeAccountNumber, state);
    } else {
      savePersistedState(state);
    }
  }, [state, sessionActive, activeAccountNumber]);

  const handleOpenTeacher = () => {
    window.location.hash = '#/teacher';
    setRoute('teacher');
  };

  const handleBackFromTeacher = () => {
    window.location.hash = '';
    setRoute('app');
  };

  const handleAccountLogin = (account: StudentAccount) => {
    setActiveAccountNumber(account.accountNumber);
    setActiveAcct(account.accountNumber);
    dispatch({ type: 'LOAD_STATE', state: account.state });
    setSelectedTierId(account.state.currentTier);
    setSelectedModuleId(getTierById(account.state.currentTier).modules[0].id);
    setSessionActive(true);
    setActiveTab('practice');
  };

  const handleStartGuest = (studentCode: string) => {
    setActiveAccountNumber(null);
    setActiveAcct(null);
    const fresh = createInitialState(studentCode);
    dispatch({ type: 'LOAD_STATE', state: fresh });
    savePersistedState(fresh);
    setSelectedTierId(1);
    setSelectedModuleId('T1-M1');
    setSessionActive(true);
    setActiveTab('practice');
  };

  const handleImport = (imported: SimulatorState) => {
    setActiveAccountNumber(null);
    setActiveAcct(null);
    dispatch({ type: 'LOAD_STATE', state: imported });
    savePersistedState(imported);
    setSelectedTierId(imported.currentTier);
    setSelectedModuleId(getTierById(imported.currentTier).modules[0].id);
    setSessionActive(true);
    setActiveTab('practice');
  };

  const handleSwitchSession = () => {
    if (activeAccountNumber) {
      syncAccountState(activeAccountNumber, state);
    }
    setActiveAccountNumber(null);
    setActiveAcct(null);
    clearPersistedState();
    setShowChangePassword(false);
    setSessionActive(false);
  };

  const handleSelectTier = (tierId: number) => {
    setSelectedTierId(tierId);
    setSelectedModuleId(getTierById(tierId).modules[0].id);
  };

  const handleAddTime = useCallback((moduleId: string, seconds: number) => {
    dispatch({ type: 'ADD_MODULE_TIME', moduleId, seconds });
  }, []);

  const handleExportSave = async () => {
    const envelope = await createExportEnvelope(state);
    const json = JSON.stringify(envelope, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ledger-to-launch-${state.studentCode}-T${state.currentTier}.json`;
    a.click();
    URL.revokeObjectURL(url);

    try {
      await navigator.clipboard.writeText(encodeEnvelopeBase64(envelope));
    } catch {
      // Ignore clipboard denial
    }

    setExportToast(`Exported verified .json save (SHA-256: ${envelope.checksumSha256.slice(0, 12).toUpperCase()})`);
    setTimeout(() => setExportToast(null), 4000);
  };

  if (route === 'teacher') {
    return <TeacherConsole onBack={handleBackFromTeacher} />;
  }

  if (!sessionActive) {
    return (
      <SessionGate
        onAccountLogin={handleAccountLogin}
        onStartGuest={handleStartGuest}
        onImport={handleImport}
        onOpenTeacher={handleOpenTeacher}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col overflow-x-hidden">
      <TopBar
        state={state}
        activeTab={activeTab}
        onChangeTab={setActiveTab}
        onExportSave={handleExportSave}
        onOpenTeacher={handleOpenTeacher}
        onSwitchSession={handleSwitchSession}
        onOpenChangePassword={activeAccountNumber ? () => setShowChangePassword(true) : undefined}
        selectedTierId={selectedTierId}
        onSelectTier={handleSelectTier}
      />

      {showChangePassword && activeAccountNumber && (
        <ChangePasswordModal
          accountNumber={activeAccountNumber}
          onClose={() => setShowChangePassword(false)}
          onChanged={() => {
            setExportToast('Password updated! Your account number stays locked.');
            setTimeout(() => setExportToast(null), 4000);
          }}
        />
      )}

      {exportToast && (
        <div className="no-print fixed bottom-4 right-4 z-40 bg-slate-900 text-emerald-300 text-xs font-mono px-4 py-2.5 rounded-lg shadow-lg border border-emerald-500/40">
          {exportToast}
        </div>
      )}

      <main className="flex-1 pb-8">
        {activeTab === 'practice' && (
          <PracticeArena
            state={state}
            selectedTierId={selectedTierId}
            selectedModuleId={selectedModuleId}
            onSelectModule={setSelectedModuleId}
            onAttempt={(details) =>
              dispatch({ type: 'LOG_ATTEMPT', ...details })
            }
            onAddTime={handleAddTime}
            onPracticeWin={(moduleId, problemIndex, mpEarned, label) =>
              dispatch({ type: 'RECORD_PRACTICE_WIN', moduleId, problemIndex, mpEarned, label })
            }
          />
        )}

        {activeTab === 'live' && (
          <LiveSimulator
            state={state}
            onLiveWin={(eventId, mpEarned, cashDeltaCents, label) =>
              dispatch({ type: 'RECORD_LIVE_WIN', eventId, mpEarned, cashDeltaCents, label })
            }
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
            state={state}
            onConfirmArtifact={(artifactNumber, nextTier) =>
              dispatch({ type: 'CONFIRM_ARTIFACT', artifactNumber, nextTier })
            }
          />
        )}
      </main>
    </div>
  );
};

export default App;
