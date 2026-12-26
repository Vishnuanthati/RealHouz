import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  getSessionCookieOptions,
  getSessionUser,
  SESSION_COOKIE_NAME,
  SIGN_IN_TIMEOUT_MS,
  SIGN_IN_TIMEOUT_MESSAGE,
  signSessionToken,
  validatePasswordStrength,
} from '@/lib/auth-server';
import {
  isCustomMailerConfigured,
  sendAuthConfirmationEmail,
  sendPasswordResetEmail,
} from '@/lib/mailer';
import { adminDb, hasSupabaseAdmin, hasSupabaseEnv } from '@/lib/supabase-admin';
import { serverDb } from '@/lib/supabase-server';
import {
  createLocalUser,
  findUserByEmail,
  normalizeEmail,
  recordLocalUserLogin,
  syncPasswordAccountFromAuth,
  updateLocalUserPassword,
} from '@/lib/user-store';
import { verifyPassword } from '@/lib/auth-server';
import { findSellerByEmailOrUsername, recordSellerLogin } from '@/lib/seller-store';
import { findProfessionalByEmailOrUsername, recordProfessionalLogin } from '@/lib/professional-store';
import { hydrateSignInFiles } from '@/lib/cloud-store';

const normalizedEmailSchema = z
  .string()
  .transform((val) => val.trim().toLowerCase())
  .pipe(z.string().email('Enter a valid email address.'));

const requestSchema = z.discriminatedUnion('mode', [
  z.object({
    mode: z.literal('signup'),
    name: z.string().trim().min(1, 'Enter your name.').max(80),
    email: normalizedEmailSchema,
    password: z.string().min(8, 'Password must be at least 8 characters.'),
    directSession: z.boolean().optional(),
  }),
  z.object({
    mode: z.literal('signin'),
    email: normalizedEmailSchema,
    password: z.string().min(1, 'Enter your password.'),
  }),
  z.object({
    mode: z.literal('password'),
    password: z.string().min(8, 'Password must be at least 8 characters.'),
  }),
  z.object({
    mode: z.literal('recovery'),
    email: z.string().trim().email('Enter a valid email address.'),
  }),
  z.object({
    mode: z.literal('resend'),
    email: z.string().trim().email('Enter a valid email address.'),
  }),
]);

function getRequestOrigin(req: Request): string {
  const url = new URL(req.url);
  const proto = req.headers.get('x-forwarded-proto') || url.protocol.replace(':', '');
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host') || url.host;
  return `${proto}://${host}`;
}

export async function POST(req: Request) {
  try {
    const parsed = requestSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Enter valid account details.' },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const useDirectSession = input.mode === 'signup' && Boolean(input.directSession);

    if (hasSupabaseEnv() && input.mode !== 'signin' && !useDirectSession) {
      if (input.mode === 'password') {
        return NextResponse.json({ useClientSupabase: true });
      }

      if (!hasSupabaseAdmin() || !isCustomMailerConfigured()) {
        return NextResponse.json({ useClientSupabase: true });
      }

      const admin = adminDb();
      const origin = getRequestOrigin(req);

      if (input.mode === 'signup') {
        const email = input.email.trim().toLowerCase();
        const { data, error } = await admin.auth.admin.generateLink({
          type: 'signup',
          email,
          password: input.password,
          options: {
            data: { name: input.name.trim() },
            redirectTo: `${origin}/auth/callback`,
          },
        });

        if (error) {
          const msg = error.message || 'Unable to create account.';
          if (/already|exists|registered/i.test(msg)) {
            return NextResponse.json(
              {
                error:
                  'An account with this email already exists. Please sign in or use Forgot password.',
                code: 'email_exists',
              },
              { status: 409 }
            );
          }
          return NextResponse.json({ error: msg }, { status: error.status || 400 });
        }

        const hashedToken = data.properties?.hashed_token;
        const confirmUrl = hashedToken
          ? `${origin}/auth/callback?token_hash=${encodeURIComponent(hashedToken)}&type=signup`
          : data.properties?.action_link;

        if (!confirmUrl) {
          return NextResponse.json(
            { error: 'Account created, but confirmation link could not be generated.' },
            { status: 500 }
          );
        }

        const delivery = await sendAuthConfirmationEmail({
          to: email,
          name: input.name.trim(),
          confirmUrl,
        });

        if (delivery.status !== 'sent') {
          return NextResponse.json(
            {
              error:
                delivery.error ||
                'Account was saved in Supabase Auth, but sending the confirmation email failed. Check your SMTP/Resend configuration.',
            },
            { status: 502 }
          );
        }

        return NextResponse.json({
          ok: true,
          pendingVerification: true,
          email,
          message: `Account created! Check ${email} for the confirmation link, then sign in.`,
        });
      }

      if (input.mode === 'recovery') {
        const email = input.email.trim().toLowerCase();
        const { data, error } = await admin.auth.admin.generateLink({
          type: 'recovery',
          email,
          options: {
            redirectTo: `${origin}/auth/callback?type=recovery`,
          },
        });

        if (error) {
          if (/not found|user_not_found/i.test(error.message || '')) {
            return NextResponse.json({
              ok: true,
              message:
                'If an account exists for that email address, a password reset link has been sent.',
            });
          }
          return NextResponse.json({ error: error.message }, { status: error.status || 400 });
        }

        const hashedToken = data.properties?.hashed_token;
        const resetUrl = hashedToken
          ? `${origin}/auth/callback?token_hash=${encodeURIComponent(hashedToken)}&type=recovery`
          : data.properties?.action_link;

        if (!resetUrl) {
          return NextResponse.json(
            { error: 'Password reset link could not be generated.' },
            { status: 500 }
          );
        }

        const delivery = await sendPasswordResetEmail({ to: email, resetUrl });
        if (delivery.status !== 'sent') {
          return NextResponse.json(
            {
              error:
                delivery.error ||
                'Failed to send password reset email. Check your SMTP/Resend configuration.',
            },
            { status: 502 }
          );
        }

        return NextResponse.json({
          ok: true,
          message: `Password reset email sent to ${email}. Open the link in your email to set a new password.`,
        });
      }

      // mode === 'resend'
      const email = input.email.trim().toLowerCase();
      const { data: listed, error: listErr } = await admin.auth.admin.listUsers({
        page: 1,
        perPage: 1000,
      });
      if (listErr) {
        return NextResponse.json({ useClientSupabase: true });
      }
      const targetUser = listed.users.find((u) => (u.email || '').toLowerCase() === email);
      if (!targetUser) {
        return NextResponse.json(
          { error: 'No account found for that email address. Please create an account first.' },
          { status: 404 }
        );
      }
      if (targetUser.email_confirmed_at) {
        return NextResponse.json(
          { error: 'This email is already verified. Please sign in.' },
          { status: 400 }
        );
      }

      const { data: linkData, error: linkErr } = await admin.auth.admin.generateLink({
        type: 'magiclink',
        email,
        options: {
          redirectTo: `${origin}/auth/callback`,
        },
      });
      if (linkErr) {
        return NextResponse.json({ error: linkErr.message }, { status: linkErr.status || 400 });
      }

      const hashedToken = linkData.properties?.hashed_token;
      const confirmUrl = hashedToken
        ? `${origin}/auth/callback?token_hash=${encodeURIComponent(hashedToken)}&type=magiclink`
        : linkData.properties?.action_link;

      if (!confirmUrl) {
        return NextResponse.json(
          { error: 'Confirmation link could not be generated.' },
          { status: 500 }
        );
      }

      const delivery = await sendAuthConfirmationEmail({
        to: email,
        name: (targetUser.user_metadata?.name as string | undefined) || undefined,
        confirmUrl,
      });
      if (delivery.status !== 'sent') {
        return NextResponse.json(
          { error: delivery.error || 'Failed to resend confirmation email.' },
          { status: 502 }
        );
      }

      return NextResponse.json({
        ok: true,
        message: `Confirmation email resent to ${email}.`,
      });
    }

    // Local-only fallback mode (when Supabase env vars are not configured)
    if (input.mode === 'signup') {
      const email = normalizeEmail(input.email);
      const strength = validatePasswordStrength(input.password);
      if (!strength.valid) {
        return NextResponse.json(
          { error: strength.error || 'Please choose a stronger password.' },
          { status: 400 }
        );
      }

      const existing = findUserByEmail(email);
      if (existing) {
        return NextResponse.json(
          { error: 'An account with this email already exists. Please sign in instead.' },
          { status: 409 }
        );
      }

      const created = createLocalUser({ name: input.name, email, password: input.password });

      // Best-effort sync to Supabase Auth with a tight timeout so slow/rate-limited
      // upstream responses never block verified user registration.
      if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
        try {
          const db = await serverDb();
          await Promise.race([
            db.auth.signUp({
              email,
              password: input.password,
              options: { data: { name: input.name.trim() } },
            }),
            new Promise((resolve) => setTimeout(resolve, 1200)),
          ]);
        } catch {
          // Local verified credential remains active cleanly if Supabase signup rate-limits or awaits SMTP
        }
      }

      const user = {
        id: created.id,
        name: created.name,
        email: created.email,
        role: 'buyer' as const,
      };
      const token = signSessionToken(user);
      const res = NextResponse.json({ user });
      res.cookies.set(SESSION_COOKIE_NAME, token, getSessionCookieOptions(req));
      return res;
    }

    if (input.mode === 'signin') {
      const deadline = AbortSignal.timeout(SIGN_IN_TIMEOUT_MS);
      await hydrateSignInFiles(['users.json'], deadline);
      const email = normalizeEmail(input.email);
      const localRecord = findUserByEmail(email);
      if (localRecord) {
        if (
          localRecord.accountStatus &&
          localRecord.accountStatus !== 'Active'
        ) {
          return NextResponse.json(
            {
              error: `Your account is currently ${localRecord.accountStatus.toLowerCase()}${localRecord.statusReason ? `: ${localRecord.statusReason}` : ''}. Contact RealHouz Support for assistance.`,
            },
            { status: 403 }
          );
        }

        if (localRecord.provider === 'google' && !localRecord.passwordHash) {
          return NextResponse.json(
            {
              error:
                'This email is registered with Google Sign In. Click "Continue with Google" to access your account.',
            },
            { status: 400 }
          );
        }

        if (!verifyPassword(input.password, localRecord.passwordHash)) {
          return NextResponse.json(
            { error: 'Invalid email address or password.' },
            { status: 401 }
          );
        }

        recordLocalUserLogin(localRecord.email);

        const user = {
          id: localRecord.id,
          name: localRecord.name,
          email: localRecord.email,
          role: 'buyer' as const,
        };
        const token = signSessionToken(user);
        const res = NextResponse.json({ user });
        res.cookies.set(SESSION_COOKIE_NAME, token, getSessionCookieOptions(req));
        return res;
      }

      // If no local record exists yet and Supabase is configured, authenticate against Supabase
      if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
        try {
          const db = await serverDb(deadline);
          const { data, error } = await db.auth.signInWithPassword({
            email,
            password: input.password,
          });

          deadline.throwIfAborted();
          if (error || !data.user) {
            const rawMsg = error?.message || '';
            if (/email not confirmed/i.test(rawMsg)) {
              return NextResponse.json(
                {
                  error:
                    'Please confirm your email address via the link sent to your inbox, or use Forgot Password to reset access.',
                },
                { status: 403 }
              );
            }
            return NextResponse.json(
              { error: 'Invalid email address or password.' },
              { status: 401 }
            );
          }

          const displayName =
            String(data.user.user_metadata?.name || data.user.user_metadata?.full_name || '').trim() ||
            email.split('@')[0] ||
            'Member';

          const synced = syncPasswordAccountFromAuth({
            id: data.user.id,
            name: displayName,
            email,
            password: input.password,
          });

          const user = {
            id: synced.id,
            name: synced.name,
            email: synced.email,
            role: 'buyer' as const,
          };
          const token = signSessionToken(user);
          const res = NextResponse.json({ user });
          res.cookies.set(SESSION_COOKIE_NAME, token, getSessionCookieOptions(req));
          return res;
        } catch {
          deadline.throwIfAborted();
          return NextResponse.json(
            { error: 'Invalid email address or password.' },
            { status: 401 }
          );
        }
      }

      // Also allow approved Sellers and BuildConnect Professionals to sign in seamlessly
      await hydrateSignInFiles(['seller-registrations.json', 'professionals.json'], deadline);
      const seller = findSellerByEmailOrUsername(email);
      if (seller && verifyPassword(input.password, seller.passwordHash)) {
        if (
          seller.accountStatus === 'Suspended' ||
          seller.accountStatus === 'Blocked' ||
          seller.accountStatus === 'Deactivated' ||
          seller.accountStatus === 'Archived'
        ) {
          return NextResponse.json(
            {
              error: `Your seller account is currently ${seller.accountStatus.toLowerCase()}${seller.statusReason ? ` (${seller.statusReason})` : ''}. Please contact RealHouz support.`,
            },
            { status: 403 }
          );
        }
        if (seller.status === 'Pending' || seller.status === 'Under Review') {
          return NextResponse.json(
            {
              error:
                'Your registration request is currently Pending admin approval. You cannot sign in until an administrator reviews and accepts your account.',
            },
            { status: 403 }
          );
        }
        if (seller.status === 'Additional Documents Required') {
          return NextResponse.json(
            {
              error: `Additional verification documents required: ${seller.requestedCorrections || 'Check your email for details.'}`,
            },
            { status: 403 }
          );
        }
        if (seller.status === 'Declined') {
          return NextResponse.json(
            { error: 'Your seller registration request was declined. Sign in access remains inactive.' },
            { status: 403 }
          );
        }

        recordSellerLogin(seller.email);
        const user = {
          id: seller.id,
          name: seller.name,
          email: seller.email,
          role: 'seller' as const,
        };
        const token = signSessionToken(user);
        const res = NextResponse.json({ user, redirectTo: '/dashboard' });
        res.cookies.set(SESSION_COOKIE_NAME, token, getSessionCookieOptions(req));
        return res;
      }

      const professional = findProfessionalByEmailOrUsername(email);
      if (professional && verifyPassword(input.password, professional.passwordHash)) {
        if (professional.accountStatus === 'Suspended' || professional.accountStatus === 'Blocked') {
          return NextResponse.json(
            {
              error: `Your professional account is currently ${professional.accountStatus.toLowerCase()}${professional.statusReason ? ` (${professional.statusReason})` : ''}. Please contact RealHouz support.`,
            },
            { status: 403 }
          );
        }
        if (professional.status === 'Pending' || professional.status === 'Under Review') {
          return NextResponse.json(
            {
              error:
                'Your professional registration request is currently Pending admin approval. You cannot sign in until an administrator reviews and approves your account.',
            },
            { status: 403 }
          );
        }
        if (professional.status === 'Additional Documents Required') {
          return NextResponse.json(
            {
              error: `Additional verification documents required: ${professional.requestedCorrections || 'Check your email or resubmit documents on the registration page.'}`,
            },
            { status: 403 }
          );
        }
        if (professional.status === 'Rejected') {
          return NextResponse.json(
            {
              error: `Your professional registration request was declined${professional.statusReason ? ` (${professional.statusReason})` : ''}. Sign in access remains inactive.`,
            },
            { status: 403 }
          );
        }
        if (professional.status !== 'Approved' || professional.accountStatus !== 'Active') {
          return NextResponse.json(
            { error: 'Your professional account is not active. Please contact RealHouz support.' },
            { status: 403 }
          );
        }

        recordProfessionalLogin(professional.email);
        const user = {
          id: professional.id,
          name: professional.companyName?.trim() || professional.fullName,
          email: professional.email,
          role: 'professional' as const,
          professionalCategory: professional.category,
          professionalId: professional.registrationId,
        };
        const token = signSessionToken(user);
        const res = NextResponse.json({ user, redirectTo: '/professional-dashboard' });
        res.cookies.set(SESSION_COOKIE_NAME, token, getSessionCookieOptions(req));
        return res;
      }

      return NextResponse.json(
        { error: 'Invalid email address or password.' },
        { status: 401 }
      );
    }

    if (input.mode === 'password') {
      const session = await getSessionUser();
      if (!session) {
        return NextResponse.json(
          { error: 'Sign in as a User first before setting a new password.' },
          { status: 401 }
        );
      }
      const strength = validatePasswordStrength(input.password);
      if (!strength.valid) {
        return NextResponse.json(
          { error: strength.error || 'Please choose a stronger password.' },
          { status: 400 }
        );
      }
      const updated = updateLocalUserPassword(session.email, input.password);
      if (!updated) {
        return NextResponse.json({ error: 'Local user account not found.' }, { status: 404 });
      }
      return NextResponse.json({ ok: true });
    }

    if (input.mode === 'resend') {
      return NextResponse.json({
        ok: true,
        message: 'Local accounts do not require email confirmation. You can sign in directly.',
      });
    }

    // recovery
    const exists = findUserByEmail(normalizeEmail(input.email));
    if (!exists) {
      return NextResponse.json(
        { error: 'No local account found for that email address.' },
        { status: 404 }
      );
    }
    return NextResponse.json({
      ok: true,
      message: 'Use the Forgot Password flow to receive a password reset link by email.',
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === 'TimeoutError') {
      return NextResponse.json({ error: SIGN_IN_TIMEOUT_MESSAGE }, { status: 503 });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to process account request.' },
      { status: 400 }
    );
  }
}
