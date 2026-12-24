import React, { useEffect, useRef, useState } from 'react';
import { apiAwardPoints, apiGetAppState, apiSaveAppState } from '../../api/client';
import './suite/alg2Suite.css';
import { mountAlgebra2Suite, type Algebra2PlatformState } from './suite/runtime.js';

interface Algebra2AppProps {
  accountNumber?: string;
  onBack: () => void;
  onPointsUpdated: (newPoints: number) => void;
}

export const Algebra2App: React.FC<Algebra2AppProps> = ({
  accountNumber,
  onBack,
  onPointsUpdated,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const onBackRef = useRef(onBack);
  const onPointsRef = useRef(onPointsUpdated);
  onBackRef.current = onBack;
  onPointsRef.current = onPointsUpdated;

  const [initialState, setInitialState] = useState<Algebra2PlatformState | null>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    setLoaded(false);
    apiGetAppState<Algebra2PlatformState>('algebra2-practice')
      .then((res) => {
        if (!active) return;
        setInitialState(res.state ?? null);
      })
      .catch(() => {
        if (!active) return;
        setInitialState(null);
      })
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, [accountNumber]);

  useEffect(() => {
    if (!loaded || !containerRef.current) return;
    const cleanup = mountAlgebra2Suite(containerRef.current, {
      mode: 'platform',
      accountNumber: accountNumber || 'Student',
      initialState,
      onBack: () => onBackRef.current(),
      onSaveState: (nextState) => {
        apiSaveAppState('algebra2-practice', nextState).catch(() => {});
      },
      onAwardPoints: async (delta, reason) => {
        const ruleKey = delta >= 25 ? 'a2_streak5' : 'a2_solve';
        try {
          const award = await apiAwardPoints('algebra2-practice', ruleKey, reason);
          onPointsRef.current(award.platformPoints);
          return award.platformPoints;
        } catch {
          return undefined;
        }
      },
    });
    return cleanup;
  }, [loaded, accountNumber, initialState]);

  if (!loaded) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="bg-white border border-slate-200 rounded-2xl px-6 py-5 shadow-xs text-center space-y-2">
          <div className="text-sm font-bold text-slate-900">Loading Algebra 2 Study Hub…</div>
          <div className="text-xs text-slate-500">Syncing your saved modules, quizzes, and certificates.</div>
        </div>
      </div>
    );
  }

  return <div ref={containerRef} className="w-full min-h-screen" />;
};
