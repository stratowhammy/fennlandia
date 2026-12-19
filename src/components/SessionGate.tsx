import React, { useRef, useState } from 'react';
import { BookOpen, Eye, EyeOff, GraduationCap, ShieldCheck, Upload } from 'lucide-react';
import { authenticateAccount, type StudentAccount } from '../state/accounts';
import {
  decodeEnvelopeBase64,
  verifyExportEnvelope,
  type ExportEnvelope,
  type SimulatorState,
} from '../state/store';

interface SessionGateProps {
  onAccountLogin: (account: StudentAccount) => void;
  onStartGuest: (studentCode: string) => void;
  onImport: (state: SimulatorState) => void;
  onOpenTeacher: () => void;
}

export const SessionGate: React.FC<SessionGateProps> = ({
  onAccountLogin,
  onStartGuest,
  onImport,
  onOpenTeacher,
}) => {
  const [mode, setMode] = useState<'account' | 'guest'>('account');
  const [accountNumber, setAccountNumber] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [code, setCode] = useState('');
  const [base64Text, setBase64Text] = useState('');
  const [showRestore, setShowRestore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleAccountSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = authenticateAccount(accountNumber, password);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    onAccountLogin(res.account);
  };

  const handleGuestStart = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = code.trim().toUpperCase();
    if (!/^[A-Z0-9][A-Z0-9-]{2,19}$/.test(cleaned)) {
      setError('Enter a valid class code (3–20 letters, numbers, or hyphens, e.g., FA26-P1-07).');
      return;
    }
    setError(null);
    onStartGuest(cleaned);
  };

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const env = JSON.parse(text) as ExportEnvelope;
      const valid = await verifyExportEnvelope(env);
      if (!valid) {
        setError('Checksum mismatch: this save file appears tampered or corrupted.');
        return;
      }
      onImport(env.state);
    } catch {
      setError('Could not read save file. Please select a valid Ledger to Launch .json export.');
    }
  };

  const handleBase64Restore = async () => {
    try {
      const env = decodeEnvelopeBase64(base64Text);
      const valid = await verifyExportEnvelope(env);
      if (!valid) {
        setError('Checksum mismatch: Base64 save string could not be verified.');
        return;
      }
      onImport(env.state);
    } catch {
      setError('Invalid Base64 save string.');
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950 flex flex-col justify-center items-center p-6">
      <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-5 bg-white rounded-2xl shadow-2xl overflow-hidden border border-slate-200">
        {/* Left context panel */}
        <div className="md:col-span-2 bg-slate-900 text-white p-7 flex flex-col justify-between">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-semibold mb-4">
              <ShieldCheck className="w-3.5 h-3.5" />
              Private Classroom Mode • No Personal Info Required
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight leading-tight">
              Ledger to Launch
            </h1>
            <p className="text-slate-300 text-sm mt-2">
              Six-Tier Financial Algebra Simulator — From Entry-Level Hourly Wage Earner to Scaling Business Owner.
            </p>
            <div className="mt-6 space-y-3 text-xs text-slate-300">
              <div className="flex items-start gap-2.5">
                <BookOpen className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                <span>Aligned to Cengage <em className="text-white">Financial Algebra</em> (2nd/3rd Ed.) & NGPF Financial Algebra.</span>
              </div>
              <div className="flex items-start gap-2.5">
                <GraduationCap className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>Built for 11th grade: bridges Algebra 1 strengths into Algebra 2 financial modeling with step-by-step procedural guides.</span>
              </div>
            </div>
          </div>

          <div className="mt-8 pt-4 border-t border-slate-700/70">
            <button
              type="button"
              onClick={onOpenTeacher}
              className="text-xs font-medium text-sky-300 hover:text-sky-200 underline underline-offset-4 cursor-pointer"
            >
              Open Admin / Teacher Dashboard (/teacher) →
            </button>
          </div>
        </div>

        {/* Right sign-in panel */}
        <div className="md:col-span-3 p-7 flex flex-col justify-center">
          {/* Mode Tabs */}
          <div className="flex rounded-lg bg-slate-100 p-1 mb-5">
            <button
              type="button"
              onClick={() => {
                setMode('account');
                setError(null);
              }}
              className={`flex-1 py-1.5 text-xs font-bold rounded-md transition cursor-pointer ${
                mode === 'account'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Student Account Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('guest');
                setError(null);
              }}
              className={`flex-1 py-1.5 text-xs font-bold rounded-md transition cursor-pointer ${
                mode === 'guest'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Class Code / Import Save
            </button>
          </div>

          {mode === 'account' ? (
            <>
              <h2 className="text-xl font-bold text-slate-900">Sign In With Your Account</h2>
              <p className="text-sm text-slate-600 mt-1">
                Enter the <strong>numeric account number</strong> and <strong>password</strong> given to you by your teacher. No real names or emails are stored.
              </p>

              <form onSubmit={handleAccountSubmit} className="mt-4 space-y-3.5">
                <div>
                  <label htmlFor="accountNumber" className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                    Account Number (Numbers Only)
                  </label>
                  <input
                    id="accountNumber"
                    name="accountNumber"
                    type="text"
                    inputMode="numeric"
                    autoComplete="username"
                    placeholder="e.g., 482913"
                    value={accountNumber}
                    onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, ''))}
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-base font-mono tracking-wider focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    required
                  />
                </div>

                <div>
                  <label htmlFor="accountPassword" className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                    Password (Letters & Numbers)
                  </label>
                  <div className="relative">
                    <input
                      id="accountPassword"
                      name="accountPassword"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      placeholder="Enter your password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 pr-10 text-base font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {error && (
                  <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-2.5 text-sm shadow-sm transition cursor-pointer"
                >
                  Sign In & Launch Simulator →
                </button>
              </form>
              <p className="text-[11px] text-slate-500 mt-3">
                You can change your password after signing in. Need an account? Ask your teacher to generate one in the Admin Dashboard.
              </p>
            </>
          ) : (
            <>
              <h2 className="text-xl font-bold text-slate-900">Quick Start / Restore Save</h2>
              <p className="text-sm text-slate-600 mt-1">
                Enter your anonymous class code from your teacher, or restore a saved <code className="bg-slate-100 px-1 rounded">.json</code> file.
              </p>

              <form onSubmit={handleGuestStart} className="mt-4 space-y-3.5">
                <div>
                  <label htmlFor="studentCode" className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                    Class Code from Your Teacher
                  </label>
                  <input
                    id="studentCode"
                    name="studentCode"
                    type="text"
                    autoComplete="off"
                    placeholder="e.g., FA26-P1-07"
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 text-base font-mono uppercase tracking-wider focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                {error && (
                  <div className="rounded-lg bg-rose-50 border border-rose-200 px-3 py-2 text-xs text-rose-700">
                    {error}
                  </div>
                )}

                <button
                  type="submit"
                  className="w-full rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold py-2.5 text-sm shadow-sm transition cursor-pointer"
                >
                  Launch Simulator →
                </button>
              </form>

              <div className="mt-5 pt-4 border-t border-slate-200">
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => fileRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    Import .json Save File
                  </button>
                  <input
                    ref={fileRef}
                    type="file"
                    accept=".json,application/json"
                    onChange={handleFileImport}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => setShowRestore((v) => !v)}
                    className="text-xs font-medium text-indigo-600 hover:text-indigo-700 cursor-pointer"
                  >
                    {showRestore ? 'Hide Base64 Restore' : 'Paste Base64 Save String'}
                  </button>
                </div>

                {showRestore && (
                  <div className="mt-3 space-y-2">
                    <textarea
                      rows={2}
                      value={base64Text}
                      onChange={(e) => setBase64Text(e.target.value)}
                      placeholder="Paste compact Base64 save string..."
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs font-mono"
                    />
                    <button
                      type="button"
                      onClick={handleBase64Restore}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 text-white text-xs font-medium hover:bg-slate-700 cursor-pointer"
                    >
                      Verify & Restore Save
                    </button>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
