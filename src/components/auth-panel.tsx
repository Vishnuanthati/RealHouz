'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  MailCheck,
  RefreshCw,
} from 'lucide-react';
import BrandWordmark from '@/components/brand-wordmark';
import { browserDb, configured } from '@/lib/supabase-browser';

export type Identity = {
  id: string;
  name: string;
  role: 'buyer' | 'seller' | 'professional' | 'admin' | 'agent';
  demo: boolean;
  email?: string;
  professionalCategory?: 'builders' | 'architects' | 'interiors' | 'materials';
  professionalId?: string;
};

type AuthRole = 'buyer' | 'seller' | 'admin';
type AuthMode = 'signin' | 'signup' | 'recovery';

const RECOVERY_SUCCESS_MESSAGE =
  'If an account exists with this email address, you will receive a password reset link shortly. Please check your inbox or spam folder.';

function formatAuthError(err: unknown, fallback: string): { message: string; unconfirmed?: boolean } {
  const anyErr = err as { message?: string; code?: string; status?: number } | null;
  const raw = anyErr?.message || (err instanceof Error ? err.message : fallback);
  const code = anyErr?.code || '';

  if (
    code === 'over_email_send_rate_limit' ||
    anyErr?.status === 429 ||
    /rate limit/i.test(raw)
  ) {
    return {
      message:
        'Supabase email rate limit reached (2 emails/hour on its built-in mailer). Confirmation/reset mail could not be sent and new signups are blocked until Custom SMTP is configured in Supabase Authentication settings (or SUPABASE_SERVICE_ROLE_KEY + SMTP/RESEND_API_KEY in .env.local).',
    };
  }

  if (/error sending (confirmation|recovery|magic link)/i.test(raw) || /smtp/i.test(raw)) {
    return {
      message:
        'Supabase could not send the email through its mailer. Configure Custom SMTP in Supabase Dashboard -> Authentication -> SMTP Settings (or add SUPABASE_SERVICE_ROLE_KEY and SMTP/RESEND_API_KEY in .env.local).',
    };
  }

  if (code === 'email_not_confirmed' || /email not confirmed/i.test(raw)) {
    return {
      message:
        'Your email address is not verified yet. Check your inbox or click "Resend confirmation email" below.',
      unconfirmed: true,
    };
  }

  if (/auth session missing/i.test(raw)) {
    return {
      message:
        'Open the password reset link from your email first (or sign in) before setting a new password.',
    };
  }

  return { message: raw || fallback };
}

export default function AuthPanel({
  onDone,
  tell,
  onGoRegister,
  promptNote,
  initialError = '',
  initialNotice = '',
  initialRole = 'buyer',
  initialAgent = false,
}: {
  onDone: (u?: Identity, redirectTo?: string) => void;
  tell: (s: string) => void;
  onGoRegister: () => void;
  promptNote?: string;
  initialError?: string;
  initialNotice?: string;
  initialRole?: AuthRole;
  initialAgent?: boolean;
}) {
  const [role, setRole] = useState<AuthRole>(initialRole);
  const [mode, setMode] = useState<AuthMode>('signin');
  const [emailInput, setEmailInput] = useState('');
  const [pendingVerificationEmail, setPendingVerificationEmail] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(initialError);
  const [notice, setNotice] = useState(initialNotice);
  const [showPassword, setShowPassword] = useState(false);
  const [recoverySent, setRecoverySent] = useState(false);
  const [recoverySentEmail, setRecoverySentEmail] = useState('');
  const [cooldownsByKey, setCooldownsByKey] = useState<Record<string, number>>({});
  const [nowMs, setNowMs] = useState(() => Date.now());

  const hasActiveCooldown = useMemo(
    () => Object.values(cooldownsByKey).some((until) => until > nowMs),
    [cooldownsByKey, nowMs]
  );

  useEffect(() => {
    if (!hasActiveCooldown) return;
    const timer = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [hasActiveCooldown]);

  const activeRecoveryEmail = (recoverySent ? recoverySentEmail : emailInput).trim().toLowerCase();
  const activeCooldownSeconds = Math.max(
    0,
    Math.ceil(((cooldownsByKey[`${role}:${activeRecoveryEmail}`] ?? 0) - nowMs) / 1000)
  );

  useEffect(() => {
    if (initialError) {
      setError(initialError);
    }
  }, [initialError]);

  useEffect(() => {
    if (initialNotice) {
      setNotice(initialNotice);
    }
  }, [initialNotice]);

  useEffect(() => {
    setRole(initialRole);
  }, [initialRole]);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const search = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));

    const urlError = search.get('error') || hashParams.get('error');
    const urlErrorDesc =
      search.get('error_description') || hashParams.get('error_description');
    const urlMode = search.get('mode');
    const urlType = search.get('type') || hashParams.get('type');
    const verified = search.get('verified');

    if (urlError) {
      setRole('buyer');
      if (urlError === 'not_configured') {
        setError('Supabase environment variables are not configured.');
      } else if (urlErrorDesc) {
        setError(urlErrorDesc);
      } else {
        setError(
          'Email verification or reset link could not be completed (it may have expired or been opened in another browser). Try signing in or requesting a new link.'
        );
      }
    } else if (urlType === 'recovery') {
      if (typeof window !== 'undefined') {
        window.location.replace(`/reset-password${window.location.search}${window.location.hash}`);
        return;
      }
    } else if (verified === '1') {
      setRole('buyer');
      setNotice('Email verified! You can sign in below or continue to your workspace.');
    }

    if (!configured) return;

    const {
      data: { subscription },
    } = browserDb().auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY' && typeof window !== 'undefined') {
        window.location.replace('/reset-password');
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  function switchMode(nextMode: AuthMode) {
    setMode(nextMode);
    setError('');
    setNotice('');
    setRecoverySent(false);
  }

  function handleRoleChange(nextRole: AuthRole) {
    setRole(nextRole);
    setError('');
    setNotice('');
    setRecoverySent(false);
    if (nextRole !== 'buyer' && mode === 'signup') {
      setMode('signin');
    }
  }

  async function signInWithGoogle() {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      if (configured) {
        const { error: oauthErr } = await browserDb().auth.signInWithOAuth({
          provider: 'google',
          options: {
            redirectTo: `${window.location.origin}/auth/callback?next=%2F`,
            queryParams: {
              prompt: 'select_account',
            },
          },
        });
        if (oauthErr) throw oauthErr;
        return;
      }

      const checkRes = await fetch('/api/auth/google?check=1', { cache: 'no-store' });
      const checkJson = (await checkRes.json().catch(() => ({}))) as { available?: boolean };
      if (checkJson.available) {
        window.location.assign('/api/auth/google?next=%2F');
        return;
      }

      const fallbackRes = await fetch('/api/auth/google', { cache: 'no-store' });
      const fallbackJson = (await fallbackRes.json().catch(() => ({}))) as { error?: string };
      throw new Error(
        fallbackJson.error ||
        'Google Sign-In requires Supabase Google authentication or GOOGLE_CLIENT_ID & GOOGLE_CLIENT_SECRET.'
      );
    } catch (e) {
      setError((e as Error).message);
      setBusy(false);
    }
  }

  async function handleResendConfirmation() {
    const targetEmail = (pendingVerificationEmail || emailInput).trim();
    if (!targetEmail) {
      setError('Enter your email address first so we can resend the confirmation email.');
      return;
    }

    setBusy(true);
    setError('');
    setNotice('');
    try {
      const serverRes = await fetch('/api/auth/user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'resend', email: targetEmail }),
      });
      const serverJson = (await serverRes.json().catch(() => ({}))) as {
        useClientSupabase?: boolean;
        message?: string;
        error?: string;
      };

      if (!serverRes.ok) {
        throw new Error(serverJson.error || 'Unable to resend confirmation email.');
      }

      if (!serverJson.useClientSupabase) {
        const msg = serverJson.message || `Confirmation email resent to ${targetEmail}.`;
        setNotice(msg);
        tell(msg);
        return;
      }

      const db = browserDb();
      const { error: resendErr } = await db.auth.resend({
        type: 'signup',
        email: targetEmail,
        options: { emailRedirectTo: `${location.origin}/auth/callback` },
      });
      if (resendErr) throw resendErr;

      const msg = `Confirmation email resent to ${targetEmail}. Check your inbox and spam folder.`;
      setNotice(msg);
      tell(msg);
    } catch (e) {
      const formatted = formatAuthError(e, 'Unable to resend confirmation email.');
      setError(formatted.message);
    } finally {
      setBusy(false);
    }
  }

  async function submitRoleSignIn(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const data = new FormData(e.currentTarget);
      const email = String(data.get('email') ?? '').trim().toLowerCase();
      const password = String(data.get('password') ?? '');
      const res = await fetch('/api/auth/signin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: role === 'admin' ? 'admin' : data.get('accountType') || 'seller', email, password }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Sign in failed.');
      tell(role === 'admin' ? 'Signed in as RealHouz Admin.' : 'Signed in to your account.');
      onDone(
        {
          id: json.user.id,
          name: json.user.name,
          role: json.user.role,
          demo: false,
          email: json.user.email,
          professionalCategory: json.user.professionalCategory,
          professionalId: json.user.professionalId,
        },
        json.redirectTo ||
          (role === 'admin'
            ? '/admin'
            : json.user.role === 'professional'
              ? '/professional-dashboard'
              : '/dashboard')
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed.');
    } finally {
      setBusy(false);
    }
  }

  async function sendRecoveryEmail(targetEmail: string, targetRole: AuthRole) {
    const normalized = targetEmail.trim().toLowerCase();
    if (!normalized) {
      setError('Enter your registered email address.');
      return;
    }

    setBusy(true);
    setError('');
    setNotice('');
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: normalized, role: targetRole }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        error?: string;
        message?: string;
        cooldownSeconds?: number;
        retryAfterSeconds?: number;
      };
      const key = `${targetRole}:${normalized}`;
      if (!res.ok) {
        if (res.status === 429 && typeof json.retryAfterSeconds === 'number') {
          setCooldownsByKey((prev) => ({
            ...prev,
            [key]: Date.now() + json.retryAfterSeconds! * 1000,
          }));
          setNowMs(Date.now());
        }
        throw new Error(json.error || 'Unable to send password recovery email.');
      }

      const cooldown = json.cooldownSeconds ?? 60;
      setCooldownsByKey((prev) => ({ ...prev, [key]: Date.now() + cooldown * 1000 }));
      setNowMs(Date.now());
      setEmailInput(normalized);
      setRecoverySentEmail(normalized);
      setRecoverySent(true);

      const msg = json.message || RECOVERY_SUCCESS_MESSAGE;
      setNotice(msg);
      tell(msg);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Unable to send password recovery email.');
    } finally {
      setBusy(false);
    }
  }

  async function submitUserAuth(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const data = new FormData(e.currentTarget);
      const name = String(data.get('name') ?? '').trim();
      const email = String(data.get('email') ?? emailInput).trim().toLowerCase();
      const password = String(data.get('password') ?? '');

      if (mode === 'recovery') {
        await sendRecoveryEmail(email, role);
        return;
      }

      if (mode === 'signin') {
        const res = await fetch('/api/auth/user', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ mode: 'signin', email, password }),
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Invalid email address or password.');
        tell('Signed in.');
        onDone(
          {
            id: json.user.id,
            name: json.user.name,
            role: json.user.role || 'buyer',
            demo: false,
            email: json.user.email,
            professionalCategory: json.user.professionalCategory,
            professionalId: json.user.professionalId,
          },
          json.redirectTo
        );
        return;
      }

      // mode === 'signup'
      const serverRes = await fetch('/api/auth/user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'signup',
          name,
          email,
          password,
          directSession: !configured,
        }),
      });
      const serverJson = (await serverRes.json().catch(() => ({}))) as {
        useClientSupabase?: boolean;
        message?: string;
        error?: string;
        user?: { id: string; name: string; email: string };
      };

      if (!serverRes.ok) {
        throw new Error(serverJson.error || 'Unable to create account.');
      }

      if (serverJson.user) {
        tell('Account created and signed in.');
        onDone({
          id: serverJson.user.id,
          name: serverJson.user.name,
          role: 'buyer',
          demo: false,
          email: serverJson.user.email,
        });
        return;
      }

      if (serverJson.useClientSupabase) {
        const directRes = await fetch('/api/auth/user', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mode: 'signup',
            name,
            email,
            password,
            directSession: true,
          }),
        });
        const directJson = (await directRes.json().catch(() => ({}))) as {
          error?: string;
          user?: { id: string; name: string; email: string };
        };
        if (!directRes.ok || !directJson.user) {
          throw new Error(directJson.error || 'Unable to create account.');
        }
        tell('Account created and signed in.');
        onDone({
          id: directJson.user.id,
          name: directJson.user.name,
          role: 'buyer',
          demo: false,
          email: directJson.user.email,
        });
        return;
      }

      const msg =
        serverJson.message ||
        `Account created! Check ${email} to verify your email, then sign in.`;
      setPendingVerificationEmail(email);
      setNotice(msg);
      tell(msg);
    } catch (e) {
      const formatted = formatAuthError(e, 'Unable to complete authentication request.');
      if (formatted.unconfirmed) {
        const email = emailInput.trim();
        if (email) setPendingVerificationEmail(email);
      }
      setError(formatted.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-content">
      <div className="mb-5 flex items-center justify-between gap-2">
        <BrandWordmark compact />
        <span className="shrink-0 rounded-full border border-[#E6DEC8] bg-[#FFFFFF] px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-[#926C15]">
          Account Sign In
        </span>
      </div>

      {promptNote && (
        <p className="mb-4 rounded-xl border border-[#E6DEC8] bg-[#FFFFFF] px-3.5 py-2.5 text-xs font-medium text-[#1C1710]">
          {promptNote}
        </p>
      )}

      <h2>
        {mode === 'recovery'
          ? role === 'admin'
            ? 'Reset Admin Password'
            : role === 'seller'
              ? 'Reset Other Account Password'
              : 'Reset Password'
          : role === 'admin'
            ? 'Administrator Sign In'
            : role === 'seller'
              ? 'Others Sign In'
              : mode === 'signup'
                ? 'Create Buyer Account'
                : 'Buyer Sign In'}
      </h2>
      <p className="muted">
        {mode === 'recovery'
          ? `Enter your registered ${role === 'admin' ? 'administrator' : role === 'seller' ? 'seller or professional' : 'user'} email address to receive a password reset email.`
          : role === 'admin'
            ? 'Sign in with administrator credentials to verify seller & professional requests.'
            : role === 'seller'
              ? 'Sign in with your approved property seller or BuildConnect professional email and password.'
              : 'Sign in as a buyer/member to explore properties, save designs, and request site visits.'}
      </p>

      <div
        role="tablist"
        aria-label="Select sign in role"
        className="mt-4 grid grid-cols-3 gap-1.5 rounded-xl border border-[#E6DEC8] bg-[#FFFFFF] p-1"
      >
        <button
          type="button"
          role="tab"
          aria-selected={role === 'buyer'}
          onClick={() => handleRoleChange('buyer')}
          className={`rounded-lg py-2.5 text-xs font-semibold transition ${role === 'buyer'
              ? 'bg-[#926C15] text-white shadow-xs'
              : 'text-[#1C1710] hover:text-[#926C15]'
            }`}
        >
          User
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={role === 'admin'}
          onClick={() => handleRoleChange('admin')}
          className={`rounded-lg py-2.5 text-xs font-semibold transition ${role === 'admin'
              ? 'bg-[#926C15] text-white shadow-xs'
              : 'text-[#1C1710] hover:text-[#926C15]'
            }`}
        >
          Admin
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={role === 'seller'}
          onClick={() => handleRoleChange('seller')}
          className={`rounded-lg py-2.5 text-xs font-semibold transition ${role === 'seller'
              ? 'bg-[#926C15] text-white shadow-xs'
              : 'text-[#1C1710] hover:text-[#1C1710]'
            }`}
        >
          Others
        </button>
      </div>

      {mode === 'recovery' ? (
        <div className="mt-4">
          {recoverySent ? (
            <div className="space-y-3">
              <div
                role="status"
                className="flex items-start gap-2.5 rounded-xl border border-[#926C15]/35 bg-[#FFFFFF] px-3.5 py-3 text-xs font-medium text-[#1C1710]"
              >
                <CheckCircle2 size={16} className="mt-0.5 shrink-0 text-[#926C15]" />
                <div>
                  <p className="!m-0 leading-relaxed">{notice || RECOVERY_SUCCESS_MESSAGE}</p>
                  <p className="!m-0 mt-1.5 text-[11px] text-[#6B5E48]">
                    Email address: <strong>{recoverySentEmail}</strong>
                  </p>
                </div>
              </div>

              {error && (
                <p className="error" role="alert">
                  {error}
                </p>
              )}

              <button
                type="button"
                disabled={busy || activeCooldownSeconds > 0}
                onClick={() => void sendRecoveryEmail(recoverySentEmail, role)}
                className="button primary full !rounded-xl disabled:opacity-60"
              >
                {busy ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={15} />}
                {busy
                  ? 'Sending recovery email…'
                  : activeCooldownSeconds > 0
                    ? `Resend email (${activeCooldownSeconds}s)`
                    : 'Resend email'}
              </button>

              <div className="auth-links">
                <button
                  type="button"
                  onClick={() => {
                    setRecoverySent(false);
                    setNotice('');
                    setError('');
                  }}
                >
                  Change email address
                </button>
                <button type="button" onClick={() => switchMode('signin')}>
                  Back to sign in
                </button>
              </div>
            </div>
          ) : (
            <>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void sendRecoveryEmail(emailInput, role);
                }}
              >
                <label>
                  Email address
                  <input
                    name="email"
                    type="email"
                    required
                    autoComplete="email"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder={
                      role === 'admin'
                        ? 'admin@realhouz.in'
                        : role === 'seller'
                          ? 'seller@example.com'
                          : 'you@example.com'
                    }
                  />
                </label>

                {error && (
                  <p className="error" role="alert">
                    {error}
                  </p>
                )}

                <button
                  className="button primary full disabled:opacity-60"
                  disabled={busy || activeCooldownSeconds > 0}
                >
                  {busy ? <Loader2 size={16} className="animate-spin" /> : null}
                  {busy
                    ? 'Sending recovery email…'
                    : activeCooldownSeconds > 0
                      ? `Wait ${activeCooldownSeconds}s before retrying`
                      : 'Send recovery email'}
                  {!busy && <ArrowRight size={17} />}
                </button>
              </form>

              <div className="auth-links">
                <button type="button" onClick={() => switchMode('signin')}>
                  Back to sign in
                </button>
              </div>
            </>
          )}
        </div>
      ) : role !== 'buyer' ? (
        <>
          <form onSubmit={submitRoleSignIn} className="mt-5 space-y-3.5">
            {role === 'seller' && (
              <label>
                Account type
                <select name="accountType" defaultValue={initialAgent ? 'agent' : 'seller'}>
                  <option value="seller">Seller / BuildConnect professional</option>
                  <option value="agent">Agent/Broker</option>
                </select>
              </label>
            )}
            {notice && (
              <div
                role="status"
                className="flex items-start gap-2 rounded-xl border border-[#926C15]/35 bg-[#FFFFFF] px-3.5 py-2.5 text-xs font-medium text-[#1C1710]"
              >
                <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-[#926C15]" />
                <span>{notice}</span>
              </div>
            )}
            <label>
              Email address
              <input
                name="email"
                type="email"
                required
                autoComplete="email"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder={role === 'admin' ? 'admin@realhouz.in' : 'you@example.com'}
              />
            </label>
            <div className="mb-1">
              <label htmlFor={`auth-${role}-password`} className="!mb-1">
                Password
              </label>
              <div className="relative">
                <input
                  id={`auth-${role}-password`}
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  className="!mt-0 !pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B5E48] hover:text-[#926C15]"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            <button className="button primary full !rounded-xl" disabled={busy}>
              {busy && <Loader2 size={16} className="animate-spin" />}
              {busy ? 'Signing in…' : role === 'admin' ? 'Sign In as Admin' : 'Sign In'}{' '}
              {!busy && <ArrowRight size={17} />}
            </button>
          </form>
          <div className="auth-links">
            <button type="button" onClick={() => switchMode('recovery')}>
              Forgot password?
            </button>
            {role === 'seller' && (
              <button
                type="button"
                onClick={onGoRegister}
              >
                Register on Join RealHouz →
              </button>
            )}
          </div>
        </>
      ) : (
        <>
          {(mode === 'signin' || mode === 'signup') && (
            <button
              type="button"
              className="button secondary full mt-4"
              disabled={busy}
              onClick={signInWithGoogle}
            >
              {busy ? 'Please wait…' : 'Continue with Google'}
            </button>
          )}
          <form onSubmit={submitUserAuth}>
            {mode === 'signup' && (
              <label>
                Your name
                <input name="name" required autoComplete="name" maxLength={80} />
              </label>
            )}
            <label>
              Email address
              <input
                name="email"
                type="email"
                required
                autoComplete="email"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="you@example.com"
              />
            </label>
            <div className="mb-3">
              <label htmlFor="auth-user-password" className="!mb-1">
                Password
              </label>
              <div className="relative">
                <input
                  id="auth-user-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  minLength={mode === 'signin' ? 1 : 8}
                  required
                  autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                  placeholder={
                    mode === 'signin'
                      ? 'Enter your password'
                      : 'At least 8 characters (upper, lower & number)'
                  }
                  className="!mt-0 !pr-10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#6B5E48] hover:text-[#926C15]"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
            {notice && (
              <div
                role="status"
                className="mb-3 flex items-start gap-2 rounded-xl border border-[#926C15]/35 bg-[#FFFFFF] px-3.5 py-2.5 text-xs font-medium text-[#1C1710]"
              >
                <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-[#926C15]" />
                <span>{notice}</span>
              </div>
            )}
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            {configured && pendingVerificationEmail && (mode === 'signup' || mode === 'signin') && (
              <button
                type="button"
                disabled={busy}
                onClick={handleResendConfirmation}
                className="mb-2.5 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#E6DEC8] bg-[#FFFFFF] px-3.5 py-2 text-xs font-semibold text-[#926C15] transition hover:border-[#926C15] disabled:opacity-60"
              >
                <MailCheck size={14} />
                Resend confirmation email to {pendingVerificationEmail}
              </button>
            )}
            <button className="button primary full" disabled={busy}>
              {busy && <Loader2 size={16} className="animate-spin" />}
              {busy
                ? 'Please wait…'
                : mode === 'signup'
                  ? 'Create account'
                  : 'Sign in'}
              {!busy && <ArrowRight size={17} />}
            </button>
          </form>
          <div className="auth-links">
            <button
              type="button"
              onClick={() => switchMode(mode === 'signup' ? 'signin' : 'signup')}
            >
              {mode === 'signup' ? 'Already have an account? Sign in' : 'Create an account'}
            </button>
            <button type="button" onClick={() => switchMode('recovery')}>
              Forgot password?
            </button>
          </div>
        </>
      )}

      {role === 'buyer' && (
        <div className="demo-auth">
          <span>EXPLORE WITHOUT A LIVE ACCOUNT</span>
          <button
            type="button"
            className="button secondary full"
            onClick={() => onDone({ id: 'demo-buyer', name: 'Vishnu', role: 'buyer', demo: true })}
          >
            Continue as demo buyer <ArrowUpRight size={17} />
          </button>
          <small>Local sample data only. No real requests are sent.</small>
        </div>
      )}
    </div>
  );
}