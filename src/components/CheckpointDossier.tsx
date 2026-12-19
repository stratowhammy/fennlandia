import React, { useEffect, useState } from 'react';
import { CheckCircle2, FileCheck2, Lock, Printer, X } from 'lucide-react';
import { ALL_TIERS, ARTIFACT_RUBRIC_100PT, type CheckpointArtifactSpec } from '../curriculum';
import { formatCurrency } from '../math/decimalConfig';
import { computeSha256Hex, shortHash } from '../state/checksum';
import type { SimulatorState } from '../state/store';

interface CheckpointDossierProps {
  state: SimulatorState;
  onConfirmArtifact: (artifactNumber: number, nextTier?: number) => void;
}

export const CheckpointDossier: React.FC<CheckpointDossierProps> = ({
  state,
  onConfirmArtifact,
}) => {
  const artifacts = ALL_TIERS.map((t) => t.artifact).filter(
    (a): a is CheckpointArtifactSpec => Boolean(a)
  );
  const [selectedArtifact, setSelectedArtifact] = useState<CheckpointArtifactSpec | null>(null);
  const [hashHex, setHashHex] = useState<string>('COMPUTING...');

  useEffect(() => {
    let active = true;
    computeSha256Hex({
      studentCode: state.studentCode,
      tier: state.currentTier,
      masteryPoints: state.masteryPoints,
      cashCents: state.cashCents,
      netWorthCents: state.netWorthCents,
    }).then((hex) => {
      if (active) setHashHex(hex);
    });
    return () => {
      active = false;
    };
  }, [state.studentCode, state.currentTier, state.masteryPoints, state.cashCents, state.netWorthCents]);

  return (
    <div className="max-w-[1366px] mx-auto px-4 py-3 space-y-4">
      <div className="no-print bg-white border border-slate-200 rounded-xl p-4 shadow-xs">
        <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
          <FileCheck2 className="w-4 h-4 text-indigo-600" />
          Mandatory Graded Physical Presentation Checkpoints (Artifacts 1–5)
        </h2>
        <p className="text-xs text-slate-600 mt-0.5">
          Once you hit a tier’s Mastery Point goal, print your 1-page Checkpoint Sheet, staple your handwritten work, and present in class to unlock your next career level.
        </p>

        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {artifacts.map((art) => {
            const unlocked = state.masteryPoints >= art.triggerMp;
            const confirmed = state.confirmedArtifacts.includes(art.artifactNumber);
            return (
              <div
                key={art.artifactNumber}
                className={`border rounded-xl p-3.5 flex flex-col justify-between gap-3 ${
                  confirmed
                    ? 'border-emerald-300 bg-emerald-50/40'
                    : unlocked
                      ? 'border-indigo-300 bg-indigo-50/40'
                      : 'border-slate-200 bg-slate-50'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between text-xs font-bold mb-1">
                    <span className="px-2 py-0.5 rounded bg-slate-900 text-white text-[10px]">
                      Artifact {art.artifactNumber} • Tier {art.tierId}
                    </span>
                    {confirmed ? (
                      <span className="inline-flex items-center gap-1 text-emerald-700">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Confirmed
                      </span>
                    ) : unlocked ? (
                      <span className="text-indigo-700">Ready to Print</span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-slate-500">
                        <Lock className="w-3 h-3" /> {art.triggerMp} MP
                      </span>
                    )}
                  </div>
                  <h3 className="font-bold text-sm text-slate-900">{art.title.replace(/^Artifact \d+:\s*/, '')}</h3>
                  <p className="text-[11px] text-slate-600 mt-1">
                    <strong>Format:</strong> {art.format}
                  </p>
                  <p className="text-[11px] text-slate-600 mt-0.5">
                    <strong>Presentation:</strong> {art.presentationTask}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedArtifact(art)}
                  className="w-full py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  {unlocked ? 'Open Printable Dossier' : 'Preview Dossier'}
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Standardized 100-Point Rubric */}
      <div className="no-print bg-white border border-slate-200 rounded-xl p-4 shadow-xs overflow-x-auto">
        <h3 className="text-sm font-bold text-slate-900 mb-2">Standardized 4-Dimension Artifact Grading Rubric (100 Points)</h3>
        <table className="w-full text-xs border-collapse">
          <thead>
            <tr className="bg-slate-100 text-slate-700 text-left">
              <th className="p-2 border border-slate-200 w-44">Criterion (Weight)</th>
              <th className="p-2 border border-slate-200">Exemplary (90–100%)</th>
              <th className="p-2 border border-slate-200">Proficient (75–89%)</th>
              <th className="p-2 border border-slate-200">Developing (60–74%)</th>
              <th className="p-2 border border-slate-200">Incomplete (&lt;60%)</th>
            </tr>
          </thead>
          <tbody>
            {ARTIFACT_RUBRIC_100PT.map((r) => (
              <tr key={r.criterion} className="align-top">
                <td className="p-2 border border-slate-200 font-bold text-slate-900">
                  {r.criterion} ({r.weight} pts)
                </td>
                <td className="p-2 border border-slate-200 text-slate-700">{r.exemplary}</td>
                <td className="p-2 border border-slate-200 text-slate-700">{r.proficient}</td>
                <td className="p-2 border border-slate-200 text-slate-700">{r.developing}</td>
                <td className="p-2 border border-slate-200 text-slate-700">{r.incomplete}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* PRINTABLE 1-PAGE MODAL DOSSIER */}
      {selectedArtifact && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4 overflow-y-auto">
          <div className="print-dossier bg-white rounded-xl max-w-3xl w-full p-6 border border-slate-300 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-4 border-b-2 border-black pb-3">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-widest text-slate-600">
                  Ledger to Launch • Official Checkpoint Export Dossier
                </div>
                <h2 className="text-xl font-black text-black mt-0.5">{selectedArtifact.title}</h2>
                <div className="text-xs text-slate-700 mt-0.5">
                  Format: {selectedArtifact.format}
                </div>
              </div>
              <div className="text-right font-mono text-xs">
                <div className="font-bold">CODE: {state.studentCode}</div>
                <div>{new Date().toLocaleDateString()}</div>
                <div className="text-[10px] mt-1 border border-black px-1.5 py-0.5 inline-block">
                  SHA-256: {shortHash(hashHex)}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-4 gap-2 text-xs border border-black p-2">
              <div>
                <div className="text-[9px] uppercase font-bold">Tier Reached</div>
                <div className="font-bold">Tier {state.currentTier}</div>
              </div>
              <div>
                <div className="text-[9px] uppercase font-bold">Mastery Points</div>
                <div className="font-bold">{state.masteryPoints} MP</div>
              </div>
              <div>
                <div className="text-[9px] uppercase font-bold">Liquid Cash</div>
                <div className="font-bold">{formatCurrency(state.cashCents, true)}</div>
              </div>
              <div>
                <div className="text-[9px] uppercase font-bold">Net Worth</div>
                <div className="font-bold">{formatCurrency(state.netWorthCents, true)}</div>
              </div>
            </div>

            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider border-b border-black pb-1 mb-2">
                Individualized Seeded Parameters (Attach Handwritten Proofs)
              </h3>
              <table className="w-full text-xs border-collapse">
                <tbody>
                  {selectedArtifact.getExportRows(state.studentCode).map((row) => (
                    <tr key={row.label}>
                      <td className="border border-slate-400 px-2 py-1.5 font-semibold w-52">{row.label}</td>
                      <td className="border border-slate-400 px-2 py-1.5 font-mono">{row.value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="print-break-inside-avoid">
              <h3 className="text-xs font-bold uppercase tracking-wider border-b border-black pb-1 mb-2">
                Mandatory Handwritten Paper Proof Checklist
              </h3>
              <ul className="space-y-1.5 text-xs">
                {selectedArtifact.proofChecklist.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <span className="inline-block w-3.5 h-3.5 border border-black shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="grid grid-cols-2 gap-4 pt-3 border-t border-black text-xs">
              <div>
                <strong>In-Class Presentation Task:</strong> {selectedArtifact.presentationTask}
              </div>
              <div className="space-y-3">
                <div className="border-b border-black pb-1">Teacher Verification Initials: ______________</div>
                <div className="border-b border-black pb-1">Rubric Score: _______ / 100 pts</div>
              </div>
            </div>

            <div className="text-[9px] font-mono text-slate-600 break-all">
              Full Verification Hash (SHA-256): {hashHex}
            </div>

            <div className="no-print flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-slate-200">
              <button
                type="button"
                onClick={() => setSelectedArtifact(null)}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" /> Close
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1 px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" /> Print 1-Page Dossier
              </button>
              <button
                type="button"
                disabled={state.masteryPoints < selectedArtifact.triggerMp}
                onClick={() => {
                  const nextTier = Math.min(6, selectedArtifact.tierId + 1);
                  onConfirmArtifact(selectedArtifact.artifactNumber, nextTier);
                  setSelectedArtifact(null);
                }}
                className={`inline-flex items-center gap-1 px-4 py-2 rounded-lg text-xs font-bold ${
                  state.masteryPoints >= selectedArtifact.triggerMp
                    ? 'bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer'
                    : 'bg-slate-200 text-slate-500 cursor-not-allowed'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                {state.masteryPoints >= selectedArtifact.triggerMp
                  ? 'Confirm Export & Advance Tier'
                  : `Need ${selectedArtifact.triggerMp - state.masteryPoints} more MP to unlock promotion`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
