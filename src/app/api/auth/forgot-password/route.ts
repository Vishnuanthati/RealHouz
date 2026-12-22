import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getAdminAccountInfo, getAppOrigin } from '@/lib/auth-server';
import { isCustomMailerConfigured, sendPasswordResetEmail } from '@/lib/mailer';
import {
  checkResetRateLimit,
  issuePasswordResetToken,
  recordResetRequest,
  RESET_COOLDOWN_SECONDS,
  revokeUnusedResetTokens,
} from '@/lib/password-reset-store';
import { findSellerByEmail } from '@/lib/seller-store';
import { findProfessionalByEmail } from '@/lib/professional-store';
import { adminDb, hasSupabaseAdmin } from '@/lib/supabase-admin';
import { findUserByEmail, normalizeEmail } from '@/lib/user-store';

const forgotSchema = z.object({
  email: z
    .string()
    .transform((val) => val.trim().toLowerCase())
    .pipe(z.string().email('Enter a valid email address.')),
  role: z.enum(['buyer', 'seller', 'admin']).optional().default('buyer'),
});

function getClientIp(req: Request): string {
  const forwarded = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  const realIp = req.headers.get('x-real-ip')?.trim();
  return forwarded || realIp || 'local';
}

export async function POST(req: Request) {
  try {
    const parsed = forgotSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Enter a valid email address.' },
        { status: 400 }
      );
    }

    const email = normalizeEmail(parsed.data.email);
    const role = parsed.data.role;
    const ip = getClientIp(req);

    const rateCheck = checkResetRateLimit({ email, role, ip });
    if (!rateCheck.allowed) {
      return NextResponse.json(
        { error: rateCheck.error, retryAfterSeconds: rateCheck.retryAfterSeconds },
        {
          status: 429,
          headers: { 'Retry-After': String(rateCheck.retryAfterSeconds) },
        }
      );
    }

    // Fail loudly before looking up accounts when real-time email delivery is unconfigured
    // so delivery errors are never masked and account existence is never enumerated.
    if (!isCustomMailerConfigured()) {
      return NextResponse.json(
        {
          error:
            'Real-time email delivery service is not configured. Configure RESEND_API_KEY or SMTP credentials (SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS) in environment variables.',
        },
        { status: 503 }
      );
    }

    let accountEligible = false;

    if (role === 'admin') {
      const { adminEmail } = getAdminAccountInfo();
      accountEligible = email === adminEmail;
    } else if (role === 'seller') {
      const seller = findSellerByEmail(email);
      const professional = findProfessionalByEmail(email);
      accountEligible = Boolean(
        (seller && seller.status !== 'Declined') ||
          (professional && professional.status !== 'Rejected')
      );
    } else {
      const existingUser = findUserByEmail(email);
      if (existingUser) {
        accountEligible = !(existingUser.provider === 'google' && !existingUser.passwordHash);
      } else if (hasSupabaseAdmin()) {
        try {
          const { data } = await adminDb().auth.admin.listUsers({ page: 1, perPage: 1000 });
          const matched = data?.users?.find((u) => normalizeEmail(u.email || '') === email);
          if (matched) {
            const isGoogleOnly =
              matched.app_metadata?.provider === 'google' &&
              !matched.identities?.some((i) => i.provider === 'email');
            accountEligible = !isGoogleOnly;
          }
        } catch {
          // Proceed safely without leaking lookup errors
        }
      }
    }

    if (accountEligible) {
      const origin = getAppOrigin(req);
      const { rawToken } = issuePasswordResetToken(email, role);
      const resetUrl = `${origin}/reset-password?token=${encodeURIComponent(rawToken)}`;
      const delivery = await sendPasswordResetEmail({
        to: email,
        resetUrl,
      });

      if (delivery.status !== 'sent') {
        revokeUnusedResetTokens(email, role);
        return NextResponse.json(
          {
            error:
              delivery.error ||
              'Unable to deliver password reset email. Please verify email service configuration and try again.',
          },
          { status: 502 }
        );
      }
    }

    recordResetRequest({ email, role, ip });

    return NextResponse.json({
      ok: true,
      cooldownSeconds: RESET_COOLDOWN_SECONDS,
      message:
        'If an account exists with this email address, you will receive a password reset link shortly. Please check your inbox or spam folder.',
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : 'Unable to send password reset email.' },
      { status: 500 }
    );
  }
}
