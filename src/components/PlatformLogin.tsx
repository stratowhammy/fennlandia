import React, { useState } from 'react';
import { BookOpen, Eye, EyeOff, GraduationCap, ShieldCheck } from 'lucide-react';
import { apiLogin, setAuthToken, type AppCatalogEntry, type PlatformUser } from '../api/client';

interface PlatformLoginProps {
  onLogin: (user: PlatformUser, apps: AppCatalogEntry[]) => void;
}

export const PlatformLogin: React.FC<PlatformLoginProps> = ({ onLogin }) => {
  const [accountNumber, setAccountNumber] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await apiLogin(accountNumber, password);
      setAuthToken(res.token);
      onLogin(res.user, res.apps);
    } catch (err) {
      setError((err as Error).message || 'Could not sign in.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950 flex flex-col justify-center items-center p-6">
      <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-5 bg-white rounded-2xl shadow-2xl overflow-hidden border border-slate-200">
        {/* Left brand panel */}
        <div className="md:col-span-2 bg-slate-900 text-white p-7 flex flex-col justify-between">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-xs font-semibold mb-4">
              <ShieldCheck className="w-3.5 h-3.5" />
              Zero-PII Server Platform
            </div>
            <h1 className="text-3xl font-extrabold tracking-tight leading-tight">
              Ledger to Launch Suite
            </h1>
            <p className="text-slate-300 text-sm mt-2">
              Three math apps under one roof: Financial Algebra Simulator, Algebra 2 Practice, and the 24 Game.
            </p>
            <div className="mt-6 space-y-3 text-xs text-slate-300">
              <div className="flex items-start gap-2.5">
                <BookOpen className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                <span>All progress is stored on the server strictly under your numeric account number — never your name or email.</span>
              </div>
              <div className="flex items-start gap-2.5">
                <GraduationCap className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <span>Earn Platform Points across all enabled apps and spend them in your teacher’s Classroom Store.</span>
              </div>
            </div>
          </div>

          <div className="mt-8 pt-4 border-t border-slate-700/70 text-[11px] text-slate-400 space-y-1">
            <div className="font-semibold text-slate-300">Starter Staff Accounts:</div>
            <div className="font-mono">Admin: 900001 / Admin2026</div>
            <div className="font-mono">Teacher: 800001 / Teach2026</div>
          </div>
        </div>

        {/* Right sign-in panel */}
        <div className="md:col-span-3 p-7 flex flex-col justify-center">
          <h2 className="text-xl font-bold text-slate-900">Sign In to Your Account</h2>
          <p className="text-sm text-slate-600 mt-1">
            Students, teachers, and admins all sign in with their <strong>numeric account number</strong> and <strong>password</strong>.
          </p>

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            <div>
              <label htmlFor="loginAccountNumber" className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                Account Number (Digits Only)
              </label>
              <input
                id="loginAccountNumber"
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
              <label htmlFor="loginPassword" className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                Password (Letters & Numbers)
              </label>
              <div className="relative">
                <input
                  id="loginPassword"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  placeholder="Enter password"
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
              disabled={loading}
              className="w-full rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-semibold py-2.5 text-sm shadow-sm transition cursor-pointer"
            >
              {loading ? 'Signing In...' : 'Sign In →'}
            </button>
          </form>

          <p className="text-[11px] text-slate-500 mt-4">
            You can change your password after signing in. Your numeric account number is permanently locked.
          </p>
        </div>
      </div>
    </div>
  );
};
