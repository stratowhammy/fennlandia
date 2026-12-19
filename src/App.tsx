import React, { useEffect, useReducer, useState } from 'react';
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
  clearPersistedState,
  createExportEnvelope,
  createInitialState,
  encodeEnvelopeBase64,
  loadPersistedState,
  savePersistedState,
  simulatorReducer,
  type SimulatorState,
} from './state/store';

export const App: React.FC = () => {
  const [route, setRoute] = useState<'app' | 'teacher'>(() =>
    window.location.hash === '#/teacher' ? 'teacher' : 'app'
  );
  const [sessionActive, setSessionActive] = useState<boolean>(() => Boolean(loadPersistedState()));
  const [state, dispatch] = useReducer(
    simulatorReducer,
    undefined,
    () => loadPersistedState() ?? createInitialState('FA26-DEMO-01')
  );
  const [activeTab, setActiveTab] = useState<AppTab>('practice');
  const [selectedTierId, setSelectedTierId] = useState<number>(() => state.currentTier);
  const [selectedModuleId, setSelectedModuleId] = useState<string>(
    () => getTierById(state.currentTier).modules[0].id
  );
  const [exportToast, setExportToast] = useState<string | null>(null);

  useEffect(() => {
    const onHash = () => setRoute(window.location.hash === '#/teacher' ? 'teacher' : 'app');
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => {
    if (sessionActive) {
      savePersistedState(state);
    }
  }, [state, sessionActive]);

  const handleOpenTeacher = () => {
    window.location.hash = '#/teacher';
    setRoute('teacher');
  };

  const handleBackFromTeacher = () => {
    window.location.hash = '';
    setRoute('app');
  };

  const handleStart = (studentCode: string) => {
    const fresh = createInitialState(studentCode);
    dispatch({ type: 'LOAD_STATE', state: fresh });
    savePersistedState(fresh);
    setSelectedTierId(1);
    setSelectedModuleId('T1-M1');
    setSessionActive(true);
    setActiveTab('practice');
  };

  const handleImport = (imported: SimulatorState) => {
    dispatch({ type: 'LOAD_STATE', state: imported });
    savePersistedState(imported);
    setSelectedTierId(imported.currentTier);
    setSelectedModuleId(getTierById(imported.currentTier).modules[0].id);
    setSessionActive(true);
    setActiveTab('practice');
  };

  const handleSwitchSession = () => {
    clearPersistedState();
    setSessionActive(false);
  };

  const handleSelectTier = (tierId: number) => {
    setSelectedTierId(tierId);
    setSelectedModuleId(getTierById(tierId).modules[0].id);
  };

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

    // Also copy Base64 string silently if clipboard available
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
        onStart={handleStart}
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
        selectedTierId={selectedTierId}
        onSelectTier={handleSelectTier}
      />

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
            onAttempt={(moduleId, isRoundingDrift) =>
              dispatch({ type: 'LOG_ATTEMPT', moduleId, isRoundingDrift })
            }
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
