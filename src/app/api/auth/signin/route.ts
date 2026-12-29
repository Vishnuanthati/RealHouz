import { NextResponse } from 'next/server';
import { applicantStatus } from '@/lib/agents/applications';
import { endpoint, PartnerError } from '@/lib/agents/db';
import { z } from 'zod';
import {
  getSessionCookieOptions,
  SESSION_COOKIE_NAME,
  SIGN_IN_TIMEOUT_MS,
  SIGN_IN_TIMEOUT_MESSAGE,
  signSessionToken,
  verifyPassword,
} from '@/lib/auth-server';
import { authenticateAdminAccount } from '@/lib/admin-store';
import { findSellerByEmailOrUsername, recordSellerLogin } from '@/lib/seller-store';
import {
  findProfessionalByEmailOrUsername,
  recordProfessionalLogin,
} from '@/lib/professional-store';
import { hydrateSignInFiles } from '@/lib/cloud-store';

const signInSchema = z.object({
  role: z.enum(['seller', 'admin', 'agent']),
  email: z
    .string()
    .transform((val) => val.trim().toLowerCase())
    .pipe(z.string().min(1, 'Enter your email address.')),
  password: z.string().min(1, 'Enter your password.'),
});

function buildCookieResponse(
  req: Request,
  body: Record<string, unknown>,
  token: string
) {
  const res = NextResponse.json(body);
  res.cookies.set(SESSION_COOKIE_NAME, token, getSessionCookieOptions(req));
  return res;
}

export async function POST(req: Request) {
  try {
    const parsed = signInSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Enter valid Sign In credentials.' },
        { status: 400 }
      );
    }

    const { role, email, password } = parsed.data;
    const deadline = AbortSignal.timeout(SIGN_IN_TIMEOUT_MS);

    if (role === 'agent') return endpoint(async () => {
      const agent = await applicantStatus(email,password);
      if (agent.status !== 'APPROVED') {
        const message = agent.status === 'REJECTED' ? 'Application rejected. '+agent.reason+' Resubmit through the partner form with your registered email and password.'
          : agent.status === 'SUSPENDED' ? 'Your agent account is suspended.' : 'Your application is pending administrator review.';
        throw new PartnerError(403,message);
      }
      const user = {id:agent.id,name:agent.name,email:agent.email,role:'agent' as const};
      return buildCookieResponse(req,{user,redirectTo:'/agent-dashboard'},signSessionToken({...user,agentApproval:agent.approval}));
    });

    if (role === 'admin') {
      await hydrateSignInFiles(['admin-accounts.json'], deadline);
      const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || '127.0.0.1';
      const ua = req.headers.get('user-agent') || 'Browser';
      const authRes = authenticateAdminAccount({
        identifier: email,
        password,
        ipAddress: ip,
        userAgent: ua,
      });

      if (!authRes.ok) {
        if (authRes.requiresTwoFactor) {
          return NextResponse.json(
            {
              error: 'Two-factor authentication is enabled. Sign in via /admin/signin to enter your 2FA code.',
              requiresTwoFactor: true,
              redirectTo: '/admin/signin',
            },
            { status: 403 }
          );
        }
        return NextResponse.json(
          { error: authRes.status === 401 ? 'Invalid administrator email or password.' : authRes.error },
          { status: authRes.status }
        );
      }

      const user = {
        id: authRes.account.id,
        name: authRes.account.fullName,
        email: authRes.account.email,
        role: 'admin' as const,
        adminRole: authRes.account.adminRole,
      };
      const token = signSessionToken(user);
      return buildCookieResponse(req, { user, redirectTo: '/admin' }, token);
    }

    // Others Sign In: supports both Property Sellers and BuildConnect Professionals (by email or username)
    await hydrateSignInFiles(['seller-registrations.json', 'professionals.json'], deadline);
    const seller = findSellerByEmailOrUsername(email);
    if (seller) {
      if (!verifyPassword(password, seller.passwordHash)) {
        return NextResponse.json(
          { error: 'Invalid email or password.' },
          { status: 401 }
        );
      }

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
          {
            error:
              'Your seller registration request was declined. Sign in access remains inactive.',
          },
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
      return buildCookieResponse(req, { user, redirectTo: '/dashboard' }, token);
    }

    const professional = findProfessionalByEmailOrUsername(email);
    if (!professional || !verifyPassword(password, professional.passwordHash)) {
      return NextResponse.json(
        { error: 'Invalid email or password.' },
        { status: 401 }
      );
    }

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
    return buildCookieResponse(req, { user, redirectTo: '/professional-dashboard' }, token);
  } catch (error) {
    if (error instanceof DOMException && error.name === 'TimeoutError') {
      return NextResponse.json({ error: SIGN_IN_TIMEOUT_MESSAGE }, { status: 503 });
    }
    return NextResponse.json({ error: 'Unable to sign in. Please try again.' }, { status: 400 });
  }
}
