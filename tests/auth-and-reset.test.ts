import fs from 'node:fs';
import path from 'node:path';
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { GET as googleCallbackGET } from '../src/app/api/auth/google/callback/route';
import { POST as forgotPasswordPOST } from '../src/app/api/auth/forgot-password/route';
import { GET as resetPasswordGET, POST as resetPasswordPOST } from '../src/app/api/auth/reset-password/route';
import { POST as roleSignInPOST } from '../src/app/api/auth/signin/route';
import { POST as userAuthPOST } from '../src/app/api/auth/user/route';
import {
  getAppOrigin,
  hashPassword,
  signSessionToken,
  validatePasswordStrength,
  verifySessionToken,
} from '../src/lib/auth-server';
import { sendPasswordResetEmail } from '../src/lib/mailer';
import {
  consumePasswordResetToken,
  inspectPasswordResetToken,
  issuePasswordResetToken,
  RESET_TOKEN_TTL_MS,
} from '../src/lib/password-reset-store';
import { createLocalUser, findUserByEmail, upsertGoogleUser } from '../src/lib/user-store';
import { getDataRoot } from '../src/lib/data-dir';
import { startTestSmtpServer } from './helpers/smtp-test-server';

const DATA_ROOT = getDataRoot();
const TEST_EMAILS: string[] = [];

let smtpServer: Awaited<ReturnType<typeof startTestSmtpServer>>;
const originalEnv = { ...process.env };

function trackEmail(email: string) {
  const normalized = email.trim().toLowerCase();
  TEST_EMAILS.push(normalized);
  return normalized;
}

function cleanTestArtifacts() {
  const usersFile = path.join(DATA_ROOT, 'users.json');
  if (fs.existsSync(usersFile)) {
    const users = JSON.parse(fs.readFileSync(usersFile, 'utf8')) as Array<{ email: string }>;
    const filtered = users.filter((u) => !TEST_EMAILS.includes(u.email.toLowerCase()));
    fs.writeFileSync(usersFile, JSON.stringify(filtered, null, 2));
  }

  const resetsFile = path.join(DATA_ROOT, 'password-resets.json');
  if (fs.existsSync(resetsFile)) {
    const resets = JSON.parse(fs.readFileSync(resetsFile, 'utf8')) as Array<{ email: string }>;
    const filtered = resets.filter(
      (r) => !TEST_EMAILS.includes(r.email.toLowerCase()) && r.email.toLowerCase() !== 'admin@realhouz.in'
    );
    fs.writeFileSync(resetsFile, JSON.stringify(filtered, null, 2));
  }

  const sellersFile = path.join(DATA_ROOT, 'seller-registrations.json');
  if (fs.existsSync(sellersFile)) {
    const sellers = JSON.parse(fs.readFileSync(sellersFile, 'utf8')) as Array<{ email: string }>;
    const filtered = sellers.filter((s) => !TEST_EMAILS.includes(s.email.toLowerCase()));
    fs.writeFileSync(sellersFile, JSON.stringify(filtered, null, 2));
  }

  const rateLimitFile = path.join(DATA_ROOT, 'reset-rate-limits.json');
  if (fs.existsSync(rateLimitFile)) {
    fs.rmSync(rateLimitFile, { force: true });
  }

  const adminAuthFile = path.join(DATA_ROOT, 'admin-auth.json');
  if (fs.existsSync(adminAuthFile)) {
    fs.rmSync(adminAuthFile, { force: true });
  }

  const revocationsFile = path.join(DATA_ROOT, 'session-revocations.json');
  if (fs.existsSync(revocationsFile)) {
    fs.rmSync(revocationsFile, { force: true });
  }

  TEST_EMAILS.length = 0;
}

function makeDummyDoc(key: string) {
  return {
    key,
    label: key,
    originalName: 'doc.pdf',
    storedFilename: 'doc.pdf',
    mimeType: 'application/pdf',
    size: 100,
  };
}

describe('Authentication, Real-Time Email Password Reset & Security', () => {
  beforeAll(async () => {
    smtpServer = await startTestSmtpServer(0);
  });

  afterAll(async () => {
    await smtpServer.close();
  });

  afterEach(() => {
    cleanTestArtifacts();
    process.env = { ...originalEnv };
    vi.unstubAllGlobals();
  });

  function enableTestSmtp() {
    process.env.SMTP_HOST = '127.0.0.1';
    process.env.SMTP_PORT = String(smtpServer.port);
    process.env.SMTP_SECURE = 'false';
    process.env.SMTP_USER = 'test-mailer';
    process.env.SMTP_PASS = 'test-pass';
    delete process.env.SMTP_URL;
    delete process.env.RESEND_API_KEY;
  }

  it('handles user registration, case/whitespace email normalization, and valid/invalid credentials', async () => {
    const email = trackEmail(`auth-test-${Date.now()}@example.com`);

    const signupReq = new Request('http://localhost:3000/api/auth/user', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'signup',
        name: 'Ananya Rao',
        email: `  ${email.toUpperCase()}  `,
        password: 'BuildVista@2026',
      }),
    });
    const signupRes = await userAuthPOST(signupReq);
    expect(signupRes.status).toBe(200);
    const signupData = await signupRes.json();
    expect(signupData.user.email).toBe(email);

    const goodSignin = await userAuthPOST(
      new Request('http://localhost:3000/api/auth/user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'signin',
          email: `  ${email.toUpperCase()} `,
          password: 'BuildVista@2026',
        }),
      })
    );
    expect(goodSignin.status).toBe(200);
    expect((await goodSignin.json()).user.name).toBe('Ananya Rao');

    const badSignin = await userAuthPOST(
      new Request('http://localhost:3000/api/auth/user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'signin',
          email,
          password: 'WrongPassword1',
        }),
      })
    );
    expect(badSignin.status).toBe(401);

    const removedModeRes = await userAuthPOST(
      new Request('http://localhost:3000/api/auth/user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'password', password: 'AnotherPassword1!' }),
      })
    );
    expect(removedModeRes.status).toBe(400);
  });

  it('prevents duplicate Google users, unsafe unverified links, and Google sub hijacking', async () => {
    const email = trackEmail(`google-user-${Date.now()}@gmail.com`);

    expect(() =>
      upsertGoogleUser({
        email,
        name: 'Unverified',
        googleSub: 'sub-1',
        emailVerified: false,
      })
    ).toThrow(/not verified/i);

    const first = upsertGoogleUser({
      email,
      name: 'Kiran Google',
      googleSub: 'google-sub-abc',
      emailVerified: true,
    });
    const second = upsertGoogleUser({
      email: `  ${email.toUpperCase()} `,
      name: 'Kiran Google',
      googleSub: 'google-sub-abc',
      emailVerified: true,
    });
    expect(second.id).toBe(first.id);

    expect(() =>
      upsertGoogleUser({
        email,
        name: 'Attacker',
        googleSub: 'different-sub-999',
        emailVerified: true,
      })
    ).toThrow(/mismatch/i);

    const callbackErrRes = await googleCallbackGET(
      new NextRequest('http://localhost:3000/api/auth/google/callback?error=access_denied')
    );
    expect(callbackErrRes.status).toBe(307);
    const location = new URL(callbackErrRes.headers.get('location')!);
    expect(location.pathname).toBe('/');
    expect(location.searchParams.get('auth_error')).toContain('access_denied');
  });

  it('never fakes email delivery when unconfigured or failing, prevents enumeration, and enforces 60s rate limit', async () => {
    const email = trackEmail(`unconfigured-${Date.now()}@example.com`);
    createLocalUser({ name: 'Mailer Check', email, password: 'Password@1' });

    delete process.env.RESEND_API_KEY;
    delete process.env.SMTP_HOST;
    delete process.env.SMTP_URL;
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASS;

    // 1. Fails cleanly with 503 when mailer is unconfigured (both registered and unregistered)
    const noMailerRes = await forgotPasswordPOST(
      new Request('http://localhost:3000/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.0.0.1' },
        body: JSON.stringify({ email, role: 'buyer' }),
      })
    );
    expect(noMailerRes.status).toBe(503);

    const directFail = await sendPasswordResetEmail({
      to: email,
      resetUrl: 'https://buildvista.example.in/reset-password?token=abc',
    });
    expect(directFail.status).toBe('failed');

    // 2. When real SMTP fails during send, returns 502 and revokes token cleanly
    enableTestSmtp();
    smtpServer.setFailNextSend(true);
    const smtpFailRes = await forgotPasswordPOST(
      new Request('http://localhost:3000/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.0.0.2' },
        body: JSON.stringify({ email, role: 'buyer' }),
      })
    );
    expect(smtpFailRes.status).toBe(502);

    // 3. Unknown email returns generic non-enumerating 200 without sending any email, then enforces 60s cooldown
    const msgCountBefore = smtpServer.messages.length;
    const unknownEmail = trackEmail(`nonexistent-${Date.now()}@example.com`);
    const enumRes = await forgotPasswordPOST(
      new Request('http://localhost:3000/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.0.0.3' },
        body: JSON.stringify({ email: unknownEmail, role: 'buyer' }),
      })
    );
    expect(enumRes.status).toBe(200);
    const enumJson = await enumRes.json();
    expect(enumJson.message).toBe(
      'If an account exists with this email address, you will receive a password reset link shortly. Please check your inbox or spam folder.'
    );
    expect(enumJson.devResetUrl).toBeUndefined();
    expect(enumJson.token).toBeUndefined();
    expect(smtpServer.messages.length).toBe(msgCountBefore);

    const rateLimitedRes = await forgotPasswordPOST(
      new Request('http://localhost:3000/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.0.0.3' },
        body: JSON.stringify({ email: unknownEmail, role: 'buyer' }),
      })
    );
    expect(rateLimitedRes.status).toBe(429);
    expect(rateLimitedRes.headers.get('Retry-After')).toBeTruthy();
  });

  it('delivers branded 15-minute reset email via real SMTP, invalidates active sessions, and resets User password', async () => {
    enableTestSmtp();
    const email = trackEmail(`reset-flow-${Date.now()}@example.com`);
    const created = createLocalUser({ name: 'Reset Tester', email, password: 'OldPassword@1' });

    // Simulate active logged-in session token created BEFORE reset
    const preResetSession = signSessionToken({
      id: created.id,
      name: created.name,
      email: created.email,
      role: 'buyer',
    });
    expect(verifySessionToken(preResetSession)).not.toBeNull();

    process.env.NEXT_PUBLIC_SITE_URL = 'https://buildvista.example.in';
    const beforeCount = smtpServer.messages.length;
    const forgotRes = await forgotPasswordPOST(
      new Request('http://127.0.0.1:3000/api/auth/forgot-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          host: 'buildvista.example.in',
          'x-forwarded-for': '10.0.0.10',
        },
        body: JSON.stringify({ email: `  ${email.toUpperCase()} `, role: 'buyer' }),
      })
    );
    expect(forgotRes.status).toBe(200);
    const forgotJson = await forgotRes.json();
    expect(forgotJson.ok).toBe(true);
    expect(forgotJson.cooldownSeconds).toBe(60);
    expect(forgotJson.devResetUrl).toBeUndefined();
    expect(forgotJson.resetUrl).toBeUndefined();
    expect(forgotJson.message).toBe(
      'If an account exists with this email address, you will receive a password reset link shortly. Please check your inbox or spam folder.'
    );

    // Inspect actual delivered SMTP message
    expect(smtpServer.messages.length).toBe(beforeCount + 1);
    const delivered = smtpServer.messages[smtpServer.messages.length - 1];
    expect(delivered.subject).toBe('Reset Your Password');
    expect(delivered.html).toContain('Reset My Password');
    expect(delivered.html).toContain('This link will expire in 15 minutes and can only be used once.');
    expect(delivered.html).toContain('Support Team');
    expect(delivered.resetUrl).toContain('https://buildvista.example.in/reset-password?token=');
    expect(delivered.resetUrl).not.toContain('localhost');

    // Verify token expiry is ~15 minutes
    expect(RESET_TOKEN_TTL_MS).toBe(15 * 60 * 1000);
    const token = new URL(delivered.resetUrl!).searchParams.get('token')!;

    const inspectRes = await resetPasswordGET(
      new NextRequest(`https://buildvista.example.in/api/auth/reset-password?token=${token}`)
    );
    expect(inspectRes.status).toBe(200);
    const inspectJson = await inspectRes.json();
    expect(inspectJson.valid).toBe(true);
    expect(inspectJson.role).toBe('buyer');

    // Weak/mismatch rejected without consuming token
    const weakRes = await resetPasswordPOST(
      new Request('https://buildvista.example.in/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, newPassword: 'weak', confirmPassword: 'weak' }),
      })
    );
    expect(weakRes.status).toBe(400);

    const mismatchRes = await resetPasswordPOST(
      new Request('https://buildvista.example.in/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token,
          newPassword: 'NewPassword@2',
          confirmPassword: 'Different@2',
        }),
      })
    );
    expect(mismatchRes.status).toBe(400);

    // Valid reset completes
    const resetRes = await resetPasswordPOST(
      new Request('https://buildvista.example.in/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token,
          newPassword: 'NewPassword@2',
          confirmPassword: 'NewPassword@2',
        }),
      })
    );
    expect(resetRes.status).toBe(200);
    expect((await resetRes.json()).message).toBe(
      'Your password has been reset successfully. You can now sign in using your new password.'
    );

    // Existing session token invalidated immediately
    expect(verifySessionToken(preResetSession)).toBeNull();

    // Token cannot be reused
    const reuseRes = await resetPasswordPOST(
      new Request('https://buildvista.example.in/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token,
          newPassword: 'NewPassword@3',
          confirmPassword: 'NewPassword@3',
        }),
      })
    );
    expect(reuseRes.status).toBe(400);

    // Expired token rejected
    const expired = issuePasswordResetToken(email, 'buyer', -1000);
    expect(inspectPasswordResetToken(expired.rawToken)).toEqual({
      valid: false,
      reason: 'expired',
    });
    expect(consumePasswordResetToken(expired.rawToken).valid).toBe(false);

    // Previous password fails & updated password succeeds
    const oldLogin = await userAuthPOST(
      new Request('http://localhost:3000/api/auth/user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'signin', email, password: 'OldPassword@1' }),
      })
    );
    expect(oldLogin.status).toBe(401);

    const newLogin = await userAuthPOST(
      new Request('http://localhost:3000/api/auth/user', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'signin', email, password: 'NewPassword@2' }),
      })
    );
    expect(newLogin.status).toBe(200);
    expect(findUserByEmail(email)).toBeTruthy();
  });

  it('supports end-to-end password reset and session invalidation for Seller and Admin roles cleanly', async () => {
    enableTestSmtp();
    const sellersFile = path.join(DATA_ROOT, 'seller-registrations.json');
    fs.mkdirSync(DATA_ROOT, { recursive: true });
    const existing = fs.existsSync(sellersFile)
      ? JSON.parse(fs.readFileSync(sellersFile, 'utf8'))
      : [];

    const pendingEmail = trackEmail(`pending-seller-${Date.now()}@example.com`);
    const approvedEmail = trackEmail(`approved-seller-${Date.now()}@example.com`);
    const sellerPassword = hashPassword('SellerPass@123');

    existing.push(
      {
        id: 'seller-pending-test',
        name: 'Pending Seller',
        phone: '9999999991',
        email: pendingEmail,
        passwordHash: sellerPassword,
        location: 'Kokapet',
        documents: {
          aadhaar: makeDummyDoc('aadhaar'),
          pan: makeDummyDoc('pan'),
          buildingPermit: makeDummyDoc('buildingPermit'),
          encumbrance: makeDummyDoc('encumbrance'),
        },
        status: 'Pending',
        createdAt: new Date().toISOString(),
      },
      {
        id: 'seller-approved-test',
        name: 'Approved Seller',
        phone: '9999999992',
        email: approvedEmail,
        passwordHash: sellerPassword,
        location: 'Gachibowli',
        documents: {
          aadhaar: makeDummyDoc('aadhaar'),
          pan: makeDummyDoc('pan'),
          buildingPermit: makeDummyDoc('buildingPermit'),
          encumbrance: makeDummyDoc('encumbrance'),
        },
        status: 'Accepted',
        createdAt: new Date().toISOString(),
      }
    );
    fs.writeFileSync(sellersFile, JSON.stringify(existing, null, 2));

    // Pending still blocked on signin
    const pendingRes = await roleSignInPOST(
      new Request('http://localhost:3000/api/auth/signin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role: 'seller',
          email: pendingEmail,
          password: 'SellerPass@123',
        }),
      })
    );
    expect(pendingRes.status).toBe(403);

    // 1. Approved Seller Forgot Password -> Reset -> Session Invalidation -> Login
    const oldSellerSession = signSessionToken({
      id: 'seller-approved-test',
      name: 'Approved Seller',
      email: approvedEmail,
      role: 'seller',
    });

    const sellerForgot = await forgotPasswordPOST(
      new Request('http://localhost:3000/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.0.0.20' },
        body: JSON.stringify({ email: ` ${approvedEmail.toUpperCase()} `, role: 'seller' }),
      })
    );
    expect(sellerForgot.status).toBe(200);
    const sellerMail = smtpServer.messages[smtpServer.messages.length - 1];
    expect(sellerMail.subject).toBe('Reset Your Password');
    const sellerToken = new URL(sellerMail.resetUrl!).searchParams.get('token')!;

    const sellerReset = await resetPasswordPOST(
      new Request('http://localhost:3000/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: sellerToken,
          newPassword: 'SellerUpdated@99',
          confirmPassword: 'SellerUpdated@99',
        }),
      })
    );
    expect(sellerReset.status).toBe(200);
    expect(verifySessionToken(oldSellerSession)).toBeNull();

    const sellerOldLogin = await roleSignInPOST(
      new Request('http://localhost:3000/api/auth/signin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: 'seller', email: approvedEmail, password: 'SellerPass@123' }),
      })
    );
    expect(sellerOldLogin.status).toBe(401);

    const sellerNewLogin = await roleSignInPOST(
      new Request('http://localhost:3000/api/auth/signin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: 'seller', email: approvedEmail, password: 'SellerUpdated@99' }),
      })
    );
    expect(sellerNewLogin.status).toBe(200);

    // 2. Admin Forgot Password -> Reset -> Session Invalidation -> Login
    const adminEmail = 'admin@realhouz.in';
    const oldAdminSession = signSessionToken({
      id: 'admin-realhouz',
      name: 'RealHouz Admin',
      email: adminEmail,
      role: 'admin',
    });

    const adminForgot = await forgotPasswordPOST(
      new Request('http://localhost:3000/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.0.0.21' },
        body: JSON.stringify({ email: adminEmail, role: 'admin' }),
      })
    );
    expect(adminForgot.status).toBe(200);
    const adminMail = smtpServer.messages[smtpServer.messages.length - 1];
    expect(adminMail.subject).toBe('Reset Your Password');
    const adminToken = new URL(adminMail.resetUrl!).searchParams.get('token')!;

    const adminReset = await resetPasswordPOST(
      new Request('http://localhost:3000/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: adminToken,
          newPassword: 'AdminNewPass@2027',
          confirmPassword: 'AdminNewPass@2027',
        }),
      })
    );
    expect(adminReset.status).toBe(200);
    expect(verifySessionToken(oldAdminSession)).toBeNull();

    const adminOldLogin = await roleSignInPOST(
      new Request('http://localhost:3000/api/auth/signin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: 'admin', email: adminEmail, password: 'BuildVista@Admin2026' }),
      })
    );
    expect(adminOldLogin.status).toBe(401);

    const adminNewLogin = await roleSignInPOST(
      new Request('http://localhost:3000/api/auth/signin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: 'admin', email: adminEmail, password: 'AdminNewPass@2027' }),
      })
    );
    expect(adminNewLogin.status).toBe(200);

    // Password strength & origin helpers still work
    expect(validatePasswordStrength('short1A').valid).toBe(false);
    expect(validatePasswordStrength('alllowercase1').valid).toBe(false);
    expect(validatePasswordStrength('ValidPass1').valid).toBe(true);
    const reqWithHost = new Request('http://internal:3000/api/test', {
      headers: { 'x-forwarded-host': 'buildvista.in', 'x-forwarded-proto': 'https' },
    });
    expect(getAppOrigin(reqWithHost)).toBe('https://buildvista.in');
  });

  it('sends recovery email for existing Supabase email-identity users even when a local Google record exists', async () => {
    enableTestSmtp();
    process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://example.supabase.co';
    process.env.SUPABASE_SERVICE_ROLE_KEY = 'service-role-test-key';

    const email = trackEmail(`existing-hybrid-${Date.now()}@gmail.com`);
    upsertGoogleUser({
      email,
      name: 'Existing Hybrid User',
      googleSub: 'google-sub-hybrid',
      emailVerified: true,
    });

    const supabaseAdmin = await import('../src/lib/supabase-admin');
    const spy = vi.spyOn(supabaseAdmin, 'findSupabaseUserByEmail').mockResolvedValueOnce({
      id: 'supa-user-1',
      email,
      app_metadata: { provider: 'google' },
      identities: [{ provider: 'google' }, { provider: 'email' }],
    } as never);

    const beforeCount = smtpServer.messages.length;
    const res = await forgotPasswordPOST(
      new Request('http://localhost:3000/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-forwarded-for': '10.0.0.30' },
        body: JSON.stringify({ email, role: 'buyer' }),
      })
    );
    expect(res.status).toBe(200);
    expect(spy).toHaveBeenCalledWith(email);
    expect(smtpServer.messages.length).toBe(beforeCount + 1);
    expect(smtpServer.messages[smtpServer.messages.length - 1].rcptTo.join(',')).toContain(email);
    spy.mockRestore();
  });
});
