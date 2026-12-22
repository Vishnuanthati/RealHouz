'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Lock,
  ShieldCheck,
} from 'lucide-react';
import BrandWordmark from '@/components/brand-wordmark';

export default function AdminSignInView({
  initialReason,
  blockedUserRole,
  blockedUserEmail,
}: {
  initialReason?: string;
  blockedUserRole?: 'buyer' | 'seller' | 'professional';
  blockedUserEmail?: string;
}) {
  const router = useRouter();
  const [mode, setMode] = useState<'signin' | 'forgot'>('signin');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [requiresTwoFactor, setRequiresTwoFactor] = useState(false);
  const [totpCode, setTotpCode] = useState('');
  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>(() => {
    if (blockedUserRole) {
      return `Access denied: ${blockedUserRole === 'seller' ? 'Seller' : 'Buyer/User'} accounts (${blockedUserEmail}) are prohibited from accessing the RealHouz Admin Control Centre.`;
    }
    if (initialReason === 'expired') {
      return 'Your administrator session expired due to inactivity. Please sign in again.';
    }
    if (initialReason === 'unauthorized') {
      return 'Authorized administrator credentials are required to access this route.';
    }
    return '';
  });
  const [notice, setNotice] = useState('');

  async function handleSignIn(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch('/api/admin/auth/signin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          identifier,
          password,
          rememberMe,
          ...(requiresTwoFactor ? { totpCode } : {}),
        }),
      });
      const data = await res.json();
      if (res.status === 202 || data.requiresTwoFactor) {
        setRequiresTwoFactor(true);
        if (res.status !== 202) {
          setError(data.error || 'Enter your 6-digit authenticator code.');
        } else {
          setNotice('Credentials verified. Enter your 6-digit Two-Factor Authentication code.');
        }
        return;
      }
      if (!res.ok) {
        throw new Error(data.error || 'Invalid administrator credentials.');
      }
      router.replace('/admin');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setBusy(false);
    }
  }

  async function handleForgotPassword(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: recoveryEmail.trim().toLowerCase(),
          role: 'admin',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Unable to send administrator password reset email.');
      }
      setNotice(
        data.message ||
          'If an administrator account exists for that email address, a 15-minute password reset link has been sent.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Password reset request failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#FBF8F1] text-[#1C1710] flex flex-col justify-between">
      {/* Top Institutional Bar */}
      <header className="border-b border-[#E6DEC8] bg-white px-6 py-4">
        <div className="mx-auto flex max-w-6xl items-center justify-between">
          <Link href="/" className="inline-flex items-center">
            <BrandWordmark />
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-3.5 py-2 text-xs font-semibold text-[#4F4535] transition hover:border-[#926C15] hover:text-[#926C15]"
          >
            <ArrowLeft size={14} />
            Return to RealHouz
          </Link>
        </div>
      </header>

      {/* Main Rectangular Enterprise Admin Sign In Window */}
      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <div className="w-full max-w-[920px] overflow-hidden rounded-xl border border-[#E6DEC8] bg-white shadow-[0_20px_50px_rgba(28,23,16,0.09)] grid md:grid-cols-[360px_1fr]">
          {/* Left Obsidian & Gold Security Panel */}
          <div className="bg-[#16120B] p-8 text-white flex flex-col justify-between border-b md:border-b-0 md:border-r border-[#926C15]/30">
            <div>
              <div className="inline-flex items-center gap-2 rounded-md border border-[#926C15]/50 bg-[#926C15]/20 px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.15em] text-[#FAD643]">
                <ShieldCheck size={13} />
                Restricted Operations
              </div>
              <h1 className="mt-5 text-2xl font-bold tracking-tight text-white">
                RealHouz Admin Control Centre
              </h1>
              <p className="mt-3 text-xs leading-relaxed text-[#E6DEC8]/80">
                Centralized governance for user &amp; seller verification, property compliance, 2D/3D Building Studio parameters, construction tracking, AI monitoring, and audit history.
              </p>
            </div>

            <div className="mt-8 space-y-3 border-t border-[#926C15]/30 pt-5 text-[11px] text-[#E6DEC8]/75">
              <div className="flex items-center gap-2">
                <Lock size={13} className="text-[#DBB42C] shrink-0" />
                <span>Role-Based Access Control (7 Administrative Tiers)</span>
              </div>
              <div className="flex items-center gap-2">
                <KeyRound size={13} className="text-[#DBB42C] shrink-0" />
                <span>TOTP Two-Factor Authentication &amp; Session Guard</span>
              </div>
              <p className="text-[10.5px] text-[#E6DEC8]/55 pt-1">
                Public registration is disabled. All sign-in attempts are recorded in the immutable security audit log.
              </p>
            </div>
          </div>

          {/* Right Form Area */}
          <div className="p-8 sm:p-10 bg-white">
            <div className="flex items-center justify-between border-b border-[#E6DEC8] pb-4">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#926C15]">
                  {mode === 'signin' ? 'Administrator Authentication' : 'Credential Recovery'}
                </span>
                <h2 className="mt-1 text-xl font-bold text-[#1C1710]">
                  {mode === 'signin'
                    ? requiresTwoFactor
                      ? 'Two-Factor Verification'
                      : 'Admin Sign In'
                    : 'Reset Administrator Password'}
                </h2>
              </div>
              <span className="rounded-md bg-[#F5EFE0] border border-[#E6DEC8] px-2.5 py-1 text-[11px] font-semibold text-[#5C4A26]">
                Authorized Staff Only
              </span>
            </div>

            {error && (
              <div
                role="alert"
                className="mt-5 flex items-start gap-2.5 rounded-lg border border-red-300 bg-red-50 px-3.5 py-3 text-xs font-medium text-red-900"
              >
                <AlertTriangle size={16} className="mt-0.5 shrink-0 text-red-700" />
                <span>{error}</span>
              </div>
            )}

            {notice && (
              <div
                role="status"
                className="mt-5 flex items-start gap-2.5 rounded-lg border border-[#926C15]/40 bg-[#F5EFE0] px-3.5 py-3 text-xs font-medium text-[#1C1710]"
              >
                <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-[#926C15]" />
                <span>{notice}</span>
              </div>
            )}

            {mode === 'signin' ? (
              <form onSubmit={handleSignIn} className="mt-6 space-y-4">
                <div>
                  <label
                    htmlFor="admin-identifier"
                    className="block text-xs font-semibold text-[#1C1710] mb-1.5"
                  >
                    Email or Username
                  </label>
                  <input
                    id="admin-identifier"
                    name="identifier"
                    type="text"
                    required
                    autoComplete="username"
                    disabled={requiresTwoFactor || busy}
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder="admin@realhouz.in or admin"
                    className="w-full rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-3.5 py-2.5 text-sm text-[#1C1710] placeholder:text-[#6B5E48]/60 focus:border-[#926C15] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="admin-password"
                    className="block text-xs font-semibold text-[#1C1710] mb-1.5"
                  >
                    Password
                  </label>
                  <div className="relative">
                    <input
                      id="admin-password"
                      name="password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      autoComplete="current-password"
                      disabled={requiresTwoFactor || busy}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter administrator password"
                      className="w-full rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-3.5 py-2.5 pr-10 text-sm text-[#1C1710] placeholder:text-[#6B5E48]/60 focus:border-[#926C15] focus:bg-white focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6B5E48] hover:text-[#926C15]"
                    >
                      {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                    </button>
                  </div>
                </div>

                {requiresTwoFactor && (
                  <div>
                    <label
                      htmlFor="admin-totp"
                      className="block text-xs font-semibold text-[#1C1710] mb-1.5"
                    >
                      6-Digit 2FA Code (or Backup Code)
                    </label>
                    <input
                      id="admin-totp"
                      name="totpCode"
                      type="text"
                      required
                      autoFocus
                      value={totpCode}
                      onChange={(e) => setTotpCode(e.target.value)}
                      placeholder="123456"
                      className="w-full rounded-lg border border-[#926C15] bg-white px-3.5 py-2.5 text-sm font-mono tracking-widest text-[#1C1710] focus:outline-none"
                    />
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-[#4F4535] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="h-4 w-4 rounded border-[#E6DEC8] accent-[#926C15]"
                    />
                    <span>Remember Me</span>
                  </label>

                  <button
                    type="button"
                    onClick={() => {
                      setMode('forgot');
                      setRecoveryEmail(identifier.includes('@') ? identifier : '');
                      setError('');
                      setNotice('');
                    }}
                    className="text-xs font-semibold text-[#926C15] hover:text-[#76550F] hover:underline"
                  >
                    Forgot Password?
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#926C15] px-5 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#76550F] disabled:opacity-60"
                >
                  {busy ? (
                    <Loader2 size={16} className="animate-spin" />
                  ) : null}
                  <span>
                    {busy
                      ? 'Verifying Credentials…'
                      : requiresTwoFactor
                        ? 'Verify 2FA & Sign In'
                        : 'Sign In'}
                  </span>
                  {!busy && <ArrowRight size={16} />}
                </button>

                {requiresTwoFactor && (
                  <button
                    type="button"
                    onClick={() => {
                      setRequiresTwoFactor(false);
                      setTotpCode('');
                      setNotice('');
                    }}
                    className="w-full text-center text-xs font-semibold text-[#6B5E48] hover:text-[#1C1710]"
                  >
                    Use different credentials
                  </button>
                )}
              </form>
            ) : (
              <form onSubmit={handleForgotPassword} className="mt-6 space-y-4">
                <p className="text-xs leading-relaxed text-[#4F4535]">
                  Enter your registered administrator email address to receive a single-use, 15-minute password reset link.
                </p>
                <div>
                  <label
                    htmlFor="admin-recovery-email"
                    className="block text-xs font-semibold text-[#1C1710] mb-1.5"
                  >
                    Administrator Email Address
                  </label>
                  <input
                    id="admin-recovery-email"
                    type="email"
                    required
                    value={recoveryEmail}
                    onChange={(e) => setRecoveryEmail(e.target.value)}
                    placeholder="admin@realhouz.in"
                    className="w-full rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-3.5 py-2.5 text-sm text-[#1C1710] focus:border-[#926C15] focus:bg-white focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#926C15] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#76550F] disabled:opacity-60"
                >
                  {busy ? <Loader2 size={16} className="animate-spin" /> : null}
                  <span>{busy ? 'Sending Reset Link…' : 'Send Password Reset Email'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMode('signin');
                    setError('');
                    setNotice('');
                  }}
                  className="w-full text-center text-xs font-semibold text-[#926C15] hover:underline"
                >
                  Back to Admin Sign In
                </button>
              </form>
            )}
          </div>
        </div>
      </main>

      <footer className="border-t border-[#E6DEC8] bg-white px-6 py-3.5 text-center text-xs text-[#6B5E48]">
        RealHouz — From finding land to building dreams · Enterprise Administrative Operations
      </footer>
    </div>
  );
}
