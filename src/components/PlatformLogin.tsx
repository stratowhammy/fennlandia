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

  const cleanedAccount = accountNumber.trim().replace(/^#/, '').replace(/\s+/g, '');
  const hasInvalidChars = cleanedAccount.length > 0 && !/^\d+$/.test(cleanedAccount);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!/^\d+$/.test(cleanedAccount)) {
      setError('Account numbers use digits only (0–9), for example: 100001.');
      return;
    }
    setLoading(true);
    try {
      const res = await apiLogin(cleanedAccount, password);
      setAuthToken(res.token);
      onLogin(res.user, res.apps);
    } catch (err) {
      setError((err as Error).message || 'Could not sign in.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#08222e] via-[#0c313f] to-[#11424e] flex flex-col justify-center items-center p-6">
      <div className="w-full max-w-4xl grid grid-cols-1 md:grid-cols-5 bg-white rounded-2xl shadow-2xl overflow-hidden border border-teal-900/20">
        {/* Left brand panel */}
        <div className="md:col-span-2 bg-gradient-to-b from-[#08222e] to-[#0e3947] text-white p-7 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3.5 mb-5">
              <div className="w-14 h-14 rounded-2xl bg-white/95 p-1.5 shadow-md flex items-center justify-center shrink-0">
                <img
                  src="/fennlandia-logo.png"
                  alt="Fennlandia logo"
                  className="w-full h-full object-contain"
                />
              </div>
              <div>
                <h1 className="text-2xl font-extrabold tracking-tight leading-none text-white">
                  Fennlandia
                </h1>
                <div className="text-xs font-semibold text-amber-300/90 mt-1 tracking-wide">
                  Classroom Math Suite
                </div>
              </div>
            </div>

            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-teal-400/15 border border-teal-300/25 text-teal-200 text-xs font-semibold mb-4">
              <ShieldCheck className="w-3.5 h-3.5 text-teal-300" />
              Private Classroom Platform
            </div>

            <p className="text-slate-200 text-sm leading-relaxed">
              Six apps under one roof: Financial Algebra, Algebra 2 Practice, the 24 Game, Set, Crossroads, and Calculus 1.
            </p>

            <div className="mt-6 space-y-3 text-xs text-slate-200/90">
              <div className="flex items-start gap-2.5">
                <BookOpen className="w-4 h-4 text-teal-300 shrink-0 mt-0.5" />
                <span>Your progress is saved safely under your account number — never your name or email.</span>
              </div>
              <div className="flex items-start gap-2.5">
                <GraduationCap className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                <span>Earn points across all enabled apps and spend them in your teacher’s Classroom Store.</span>
              </div>
            </div>
          </div>

          <div className="mt-8 pt-4 border-t border-teal-700/50 text-[11px] text-teal-100/75 space-y-1">
            <div className="font-semibold text-teal-100">Default Sign-In:</div>
            <div className="font-mono">Admin: 900001 / Admin2026</div>
            <div className="font-mono">Teacher: 800001 / Teach2026</div>
          </div>
        </div>

        {/* Right sign-in panel */}
        <div className="md:col-span-3 p-7 flex flex-col justify-center">
          <div className="mb-1 text-xs font-bold uppercase tracking-wider text-teal-700">
            Welcome to Fennlandia
          </div>
          <h2 className="text-2xl font-extrabold text-slate-900">Sign In to Your Account</h2>
          <p className="text-sm text-slate-600 mt-1">
            Enter your <strong>account number</strong> and <strong>password</strong> to sign in.
          </p>

          <form onSubmit={handleSubmit} autoComplete="off" className="mt-5 space-y-4">
            <div>
              <label htmlFor="loginAccountNumber" className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                Account Number
              </label>
              <input
                id="loginAccountNumber"
                name="fennlandia_account_number"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                autoFocus
                placeholder="e.g., 482913"
                value={accountNumber}
                onChange={(e) => {
                  setAccountNumber(e.target.value);
                  if (error) setError(null);
                }}
                className={`w-full rounded-lg border px-3.5 py-2.5 text-base font-mono tracking-wider focus:outline-none focus:ring-2 ${
                  hasInvalidChars
                    ? 'border-amber-400 focus:ring-amber-500 focus:border-amber-500'
                    : 'border-slate-300 focus:ring-teal-600 focus:border-teal-600'
                }`}
                required
              />
              {hasInvalidChars && (
                <p className="text-[11px] text-amber-700 mt-1">
                  Account numbers use digits only (0–9).
                </p>
              )}
            </div>

            <div>
              <label htmlFor="loginPassword" className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                Password
              </label>
              <div className="relative">
                <input
                  id="loginPassword"
                  name="fennlandia_password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="off"
                  placeholder="Enter password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 px-3.5 py-2.5 pr-10 text-base font-mono focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600"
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
              className="w-full rounded-lg bg-gradient-to-r from-[#0e4d5c] to-[#136c77] hover:from-[#0b3e4a] hover:to-[#0f5861] disabled:opacity-60 text-white font-semibold py-2.5 text-sm shadow-sm transition cursor-pointer"
            >
              {loading ? 'Signing In...' : 'Sign In →'}
            </button>
          </form>

          <p className="text-[11px] text-slate-500 mt-4">
            You can change your password after signing in. Your account number is permanently locked.
          </p>
        </div>
      </div>
    </div>
  );
};
