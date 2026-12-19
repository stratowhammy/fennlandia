import React, { useMemo, useRef, useState } from 'react';
import { ArrowLeft, CheckCircle2, KeyRound, ShieldAlert, Upload } from 'lucide-react';
import { ALL_MODULES } from '../curriculum';
import { formatCurrency } from '../math/decimalConfig';
import { computeSha256Hex, shortHash } from '../state/checksum';
import { verifyExportEnvelope, type ExportEnvelope } from '../state/store';

interface TeacherConsoleProps {
  onBack: () => void;
}

const DEFAULT_PASSPHRASE = 'FINALG2026';

interface MatrixRow {
  fileName: string;
  studentCode: string;
  tier: number;
  masteryPoints: number;
  cashCents: number;
  netWorthCents: number;
  artifactsCount: number;
  hashValid: boolean;
  shortHash: string;
}

export const TeacherConsole: React.FC<TeacherConsoleProps> = ({ onBack }) => {
  const [unlocked, setUnlocked] = useState(false);
  const [passphrase, setPassphrase] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);

  // Answer Key Inspector
  const [inspectCode, setInspectCode] = useState('FA26-P1-07');
  const [inspectModuleId, setInspectModuleId] = useState('T2-M1');
  const [inspectIndex, setInspectIndex] = useState(2);

  // Class Mastery Matrix
  const [matrix, setMatrix] = useState<MatrixRow[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  // Hash Verifier
  const [verifyCode, setVerifyCode] = useState('FA26-P1-07');
  const [verifyTier, setVerifyTier] = useState(1);
  const [verifyMp, setVerifyMp] = useState(0);
  const [verifyCash, setVerifyCash] = useState(150000);
  const [verifyNw, setVerifyNw] = useState(150000);
  const [verifyHashResult, setVerifyHashResult] = useState<string | null>(null);

  const inspectedProblem = useMemo(() => {
    const mod = ALL_MODULES.find((m) => m.id === inspectModuleId) ?? ALL_MODULES[0];
    return mod.generateProblem(inspectCode || 'FA26-P1-07', inspectIndex);
  }, [inspectCode, inspectModuleId, inspectIndex]);

  const handleUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (passphrase.trim().toUpperCase() === DEFAULT_PASSPHRASE) {
      setUnlocked(true);
      setAuthError(null);
    } else {
      setAuthError('Incorrect passphrase. (Default classroom passphrase: FINALG2026)');
    }
  };

  const handleUploadSaves = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    const rows: MatrixRow[] = [];
    for (const file of files) {
      try {
        const text = await file.text();
        const env = JSON.parse(text) as ExportEnvelope;
        const hashValid = await verifyExportEnvelope(env);
        rows.push({
          fileName: file.name,
          studentCode: env.state.studentCode,
          tier: env.state.currentTier,
          masteryPoints: env.state.masteryPoints,
          cashCents: env.state.cashCents,
          netWorthCents: env.state.netWorthCents,
          artifactsCount: env.state.confirmedArtifacts.length,
          hashValid,
          shortHash: shortHash(env.checksumSha256),
        });
      } catch {
        rows.push({
          fileName: file.name,
          studentCode: 'INVALID JSON',
          tier: 0,
          masteryPoints: 0,
          cashCents: 0,
          netWorthCents: 0,
          artifactsCount: 0,
          hashValid: false,
          shortHash: 'ERROR',
        });
      }
    }
    setMatrix((prev) => [...rows, ...prev]);
  };

  const handleComputeHash = async () => {
    const hex = await computeSha256Hex({
      studentCode: verifyCode,
      tier: verifyTier,
      masteryPoints: verifyMp,
      cashCents: verifyCash,
      netWorthCents: verifyNw,
    });
    setVerifyHashResult(hex);
  };

  if (!unlocked) {
    return (
      <div className="min-h-screen bg-slate-900 flex items-center justify-center p-6">
        <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
          <div className="flex items-center gap-2 text-indigo-700 font-bold text-sm">
            <KeyRound className="w-5 h-5" />
            Offline Teacher Verification Console (/teacher)
          </div>
          <p className="text-xs text-slate-600">
            Zero-PII classroom console for inspecting deterministic seeded worked keys, uploading student <code className="bg-slate-100 px-1 rounded">.json</code> save files, and verifying Checkpoint Dossier SHA-256 hashes.
          </p>
          <form onSubmit={handleUnlock} className="space-y-3">
            <input
              type="password"
              value={passphrase}
              onChange={(e) => setPassphrase(e.target.value)}
              placeholder="Enter passphrase (default: FINALG2026)"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            {authError && <div className="text-xs text-rose-600">{authError}</div>}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onBack}
                className="px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                ← Back
              </button>
              <button
                type="submit"
                className="flex-1 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold cursor-pointer"
              >
                Unlock Teacher Console
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-100">
      <header className="bg-slate-900 text-white px-4 py-3">
        <div className="max-w-[1366px] mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-xs cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Student View
            </button>
            <h1 className="font-bold text-sm">Teacher Verification Console — Offline Zero-PII Mode</h1>
          </div>
          <span className="text-[11px] text-emerald-300 font-mono">Deterministic Mulberry32 + SHA-256</span>
        </div>
      </header>

      <main className="max-w-[1366px] mx-auto p-4 space-y-4">
        {/* 1. Seeded Worked Answer Key Inspector */}
        <section className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-3">
          <h2 className="text-sm font-bold text-slate-900">1. Seeded Worked Answer Key Inspector</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
            <div>
              <label className="text-[10px] uppercase font-bold text-slate-500">Anonymous Student Code</label>
              <input
                type="text"
                value={inspectCode}
                onChange={(e) => setInspectCode(e.target.value.toUpperCase())}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-mono uppercase"
              />
            </div>
            <div>
              <label className="text-[10px] uppercase font-bold text-slate-500">Curriculum Module</label>
              <select
                value={inspectModuleId}
                onChange={(e) => setInspectModuleId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white"
              >
                {ALL_MODULES.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.code} — {m.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[10px] uppercase font-bold text-slate-500">Problem Stage</label>
              <select
                value={inspectIndex}
                onChange={(e) => setInspectIndex(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-sm bg-white"
              >
                <option value={0}>P1 (Worked Pair)</option>
                <option value={1}>P2 (Backward Fade)</option>
                <option value={2}>P3 (Independent Paper Proof)</option>
              </select>
            </div>
          </div>

          <div className="rounded-lg bg-slate-50 border border-slate-200 p-3 text-xs space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono font-bold text-indigo-800">Log Entry #{inspectedProblem.logEntryId}</span>
              <span className="font-mono text-slate-600">{inspectedProblem.teacherWorkedKey.formulaUsed}</span>
            </div>
            <p className="text-slate-800 font-medium">{inspectedProblem.prompt}</p>
            <ol className="list-decimal list-inside space-y-1 font-mono text-[11px] text-slate-700">
              {inspectedProblem.teacherWorkedKey.steps.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ol>
            <div className="flex flex-wrap gap-3 pt-2 border-t border-slate-200">
              {inspectedProblem.teacherWorkedKey.checkpointAnswer && (
                <span className="px-2 py-1 rounded bg-amber-100 text-amber-900 font-bold">
                  Checkpoint: {inspectedProblem.teacherWorkedKey.checkpointAnswer}
                </span>
              )}
              <span className="px-2 py-1 rounded bg-emerald-100 text-emerald-900 font-bold">
                Exact Key: {inspectedProblem.teacherWorkedKey.finalAnswerFormatted}
              </span>
            </div>
          </div>
        </section>

        {/* 2. Class Mastery Matrix */}
        <section className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900">2. Class Mastery Matrix (.json Drop-In)</h2>
              <p className="text-xs text-slate-600">Select one or more student exported .json save files to verify progress and tamper-evident hashes.</p>
            </div>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" /> Upload Student JSONs
            </button>
            <input ref={fileRef} type="file" multiple accept=".json,application/json" onChange={handleUploadSaves} className="hidden" />
          </div>

          {matrix.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-100 text-left">
                    <th className="p-2 border border-slate-200">Code</th>
                    <th className="p-2 border border-slate-200">Tier</th>
                    <th className="p-2 border border-slate-200">MP</th>
                    <th className="p-2 border border-slate-200">Cash</th>
                    <th className="p-2 border border-slate-200">Artifacts</th>
                    <th className="p-2 border border-slate-200">SHA-256 Status</th>
                  </tr>
                </thead>
                <tbody>
                  {matrix.map((row, idx) => (
                    <tr key={`${row.fileName}-${idx}`}>
                      <td className="p-2 border border-slate-200 font-mono font-bold">{row.studentCode}</td>
                      <td className="p-2 border border-slate-200">Tier {row.tier}</td>
                      <td className="p-2 border border-slate-200 tabular-nums">{row.masteryPoints} MP</td>
                      <td className="p-2 border border-slate-200 tabular-nums">{formatCurrency(row.cashCents, true)}</td>
                      <td className="p-2 border border-slate-200">{row.artifactsCount}/5</td>
                      <td className="p-2 border border-slate-200">
                        {row.hashValid ? (
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                            <CheckCircle2 className="w-3.5 h-3.5" /> VALID ({row.shortHash})
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-rose-700 font-bold">
                            <ShieldAlert className="w-3.5 h-3.5" /> TAMPERED
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* 3. Manual Dossier Hash Verifier */}
        <section className="bg-white border border-slate-200 rounded-xl p-4 shadow-xs space-y-3">
          <h2 className="text-sm font-bold text-slate-900">3. Printed Checkpoint Dossier Hash Verifier</h2>
          <div className="grid grid-cols-2 md:grid-cols-6 gap-2 items-end text-xs">
            <input value={verifyCode} onChange={(e) => setVerifyCode(e.target.value)} placeholder="Code" className="rounded border border-slate-300 px-2 py-1.5 font-mono" />
            <input type="number" value={verifyTier} onChange={(e) => setVerifyTier(Number(e.target.value))} placeholder="Tier" className="rounded border border-slate-300 px-2 py-1.5" />
            <input type="number" value={verifyMp} onChange={(e) => setVerifyMp(Number(e.target.value))} placeholder="MP" className="rounded border border-slate-300 px-2 py-1.5" />
            <input type="number" value={verifyCash} onChange={(e) => setVerifyCash(Number(e.target.value))} placeholder="Cash Cents" className="rounded border border-slate-300 px-2 py-1.5" />
            <input type="number" value={verifyNw} onChange={(e) => setVerifyNw(Number(e.target.value))} placeholder="NW Cents" className="rounded border border-slate-300 px-2 py-1.5" />
            <button type="button" onClick={handleComputeHash} className="py-1.5 rounded bg-slate-900 text-white font-semibold cursor-pointer">
              Compute Hash
            </button>
          </div>
          {verifyHashResult && (
            <div className="font-mono text-xs bg-emerald-50 border border-emerald-200 rounded p-2 text-emerald-900 break-all">
              Expected Short: <strong>{shortHash(verifyHashResult)}</strong> | Full: {verifyHashResult}
            </div>
          )}
        </section>
      </main>
    </div>
  );
};
