import { NextRequest, NextResponse } from 'next/server';
import { bumpSessionVersion, getAppOrigin } from '@/lib/auth-server';
import {
  appendAdminActivityLog,
  createPlatformNotification,
  listAdminUsers,
  listAllAdminProperties,
  listBookingsAndTransactions,
  listManagedProjects,
  listPropertyVisits,
  requireAdminPermission,
} from '@/lib/admin-store';
import { sendAdminPlatformEmail, sendPasswordResetEmail } from '@/lib/mailer';
import { issuePasswordResetToken } from '@/lib/password-reset-store';
import { listStudioProjects } from '@/lib/project-store';
import { listAllSupabaseUsers } from '@/lib/supabase-admin';
import { findLocalUserById, updateLocalUserByAdmin } from '@/lib/user-store';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireAdminPermission('users:view');
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const sp = req.nextUrl.searchParams;
  const userIdDetail = sp.get('userId');
  const localUsers = listAdminUsers();
  const seenEmails = new Set(localUsers.map((u) => u.email.trim().toLowerCase()));
  const supaUsers = await listAllSupabaseUsers();
  const mergedSupaUsers = supaUsers
    .filter((su) => su.email && !seenEmails.has(su.email.trim().toLowerCase()))
    .map((su) => {
      const email = su.email!.trim().toLowerCase();
      seenEmails.add(email);
      const isGoogle = su.app_metadata?.provider === 'google';
      const metaName = String(
        su.user_metadata?.full_name || su.user_metadata?.name || ''
      ).trim();
      return {
        id: su.id,
        name: metaName || email.split('@')[0] || 'User',
        email,
        phone: su.phone || 'Not provided',
        avatarUrl: typeof su.user_metadata?.avatar_url === 'string' ? su.user_metadata.avatar_url : undefined,
        provider: (isGoogle ? 'Google' : 'Email') as 'Google' | 'Email',
        registrationDate: su.created_at || new Date().toISOString(),
        lastLoginAt: su.last_sign_in_at || su.created_at || new Date().toISOString(),
        accountStatus: 'Active' as const,
        statusReason: undefined,
        emailVerified: Boolean(su.email_confirmed_at),
        savedPropertiesCount: 0,
        savedPropertyIds: [] as string[],
        comparedPropertiesCount: 0,
        comparedPropertyIds: [] as string[],
        scheduledVisitsCount: 0,
        bookingsCount: 0,
        savedDesignsCount: 0,
        interiorProjectsCount: 0,
        constructionProjectsCount: 0,
        reportedIssuesCount: 0,
        deletionRequested: false,
        communicationPreferences: { transactional: true, promotional: true },
        activityHistory: [],
      };
    });
  const allUsers = [...localUsers, ...mergedSupaUsers];

  if (userIdDetail) {
    const user = allUsers.find((u) => u.id === userIdDetail);
    if (!user) {
      return NextResponse.json({ error: 'User not found.' }, { status: 404 });
    }
    const allProps = listAllAdminProperties();
    const savedProperties = allProps.filter((p) => user.savedPropertyIds.includes(p.id));
    const comparedProperties = allProps.filter((p) => user.comparedPropertyIds.includes(p.id));
    const visits = listPropertyVisits().filter(
      (v) => v.userId === user.id || v.userEmail.toLowerCase() === user.email.toLowerCase()
    );
    const bookings = listBookingsAndTransactions().filter(
      (b) => b.userId === user.id || b.userEmail.toLowerCase() === user.email.toLowerCase()
    );
    const designs = listStudioProjects().filter(
      (d) => d.ownerId === user.id || d.ownerId === user.email
    );
    const projects = listManagedProjects().filter(
      (p) => p.userId === user.id || p.userEmail.toLowerCase() === user.email.toLowerCase()
    );

    return NextResponse.json({
      user,
      savedProperties,
      comparedProperties,
      visits,
      bookings,
      designs,
      projects,
    });
  }

  const q = (sp.get('q') || '').trim().toLowerCase();
  const status = sp.get('status') || 'All';
  const dateFrom = sp.get('from') || '';
  const dateTo = sp.get('to') || '';
  const sortBy = sp.get('sortBy') || 'registrationDate';
  const sortDir = sp.get('sortDir') === 'asc' ? 1 : -1;
  const page = Math.max(1, Number(sp.get('page') || 1));
  const pageSize = Math.min(100, Math.max(5, Number(sp.get('pageSize') || 15)));

  const filtered = allUsers.filter((u) => {
    if (q && !`${u.id} ${u.name} ${u.email} ${u.phone}`.toLowerCase().includes(q)) {
      return false;
    }
    if (status !== 'All' && u.accountStatus !== status) {
      return false;
    }
    if (dateFrom && new Date(u.registrationDate) < new Date(dateFrom)) {
      return false;
    }
    if (dateTo && new Date(u.registrationDate) > new Date(`${dateTo}T23:59:59.999Z`)) {
      return false;
    }
    return true;
  });

  filtered.sort((a: any, b: any) => {
    const va = a[sortBy] ?? '';
    const vb = b[sortBy] ?? '';
    if (va < vb) return -1 * sortDir;
    if (va > vb) return 1 * sortDir;
    return 0;
  });

  if (sp.get('export') === 'csv') {
    const header = [
      'User ID',
      'Full Name',
      'Email',
      'Phone',
      'Auth Method',
      'Account Status',
      'Registration Date',
      'Saved Properties',
      'Scheduled Visits',
      'Saved Designs',
    ];
    const rows = filtered.map((u) => [
      u.id,
      u.name,
      u.email,
      u.phone,
      u.provider,
      u.accountStatus,
      u.registrationDate,
      String(u.savedPropertiesCount),
      String(u.scheduledVisitsCount),
      String(u.savedDesignsCount),
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');

    appendAdminActivityLog({
      admin: auth.admin,
      action: 'Exported Permitted User Directory (CSV)',
      module: 'User Management',
      targetType: 'users_export',
      targetId: 'csv',
      targetLabel: `${filtered.length} user records`,
    });

    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="realhouz-users.csv"',
      },
    });
  }

  const total = filtered.length;
  const items = filtered.slice((page - 1) * pageSize, page * pageSize);

  return NextResponse.json({
    users: items,
    total,
    page,
    pageSize,
    totalPages: Math.max(1, Math.ceil(total / pageSize)),
  });
}

export async function POST(req: Request) {
  const auth = await requireAdminPermission('users:manage');
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = (await req.json().catch(() => ({}))) as {
    action:
      | 'update_info'
      | 'set_status'
      | 'revoke_sessions'
      | 'send_password_reset'
      | 'send_notification'
      | 'send_warning'
      | 'bulk_status';
    userId?: string;
    userIds?: string[];
    name?: string;
    phone?: string;
    status?: 'Active' | 'Deactivated' | 'Suspended' | 'Blocked' | 'Archived' | 'Deleted';
    reason?: string;
    subject?: string;
    message?: string;
  };

  if (body.action === 'bulk_status' && Array.isArray(body.userIds) && body.status) {
    if (['Suspended', 'Blocked', 'Deleted'].includes(body.status) && !body.reason?.trim()) {
      return NextResponse.json(
        { error: 'A formal administrative reason is required before suspending, blocking, or deleting accounts.' },
        { status: 400 }
      );
    }
    let updatedCount = 0;
    for (const id of body.userIds) {
      const target = findLocalUserById(id);
      if (!target) continue;
      updateLocalUserByAdmin(id, {
        accountStatus: body.status,
        statusReason: body.reason,
        activityNote: `Bulk status set to ${body.status} (${body.reason || 'Admin action'})`,
      });
      if (body.status !== 'Active') {
        bumpSessionVersion('buyer', target.email);
      }
      updatedCount++;
    }
    appendAdminActivityLog({
      admin: auth.admin,
      action: `Bulk User Status -> ${body.status}`,
      module: 'User Management',
      targetType: 'users_bulk',
      targetId: `${updatedCount}-users`,
      targetLabel: `${updatedCount} user accounts`,
      reason: body.reason,
    });
    return NextResponse.json({ ok: true, updatedCount });
  }

  if (!body.userId) {
    return NextResponse.json({ error: 'Target userId is required.' }, { status: 400 });
  }
  const existing = findLocalUserById(body.userId);
  if (!existing) {
    return NextResponse.json({ error: 'User account not found.' }, { status: 404 });
  }

  if (body.action === 'update_info') {
    const updated = updateLocalUserByAdmin(body.userId, {
      name: body.name,
      phone: body.phone,
      activityNote: `Profile updated by ${auth.admin.fullName}`,
    });
    appendAdminActivityLog({
      admin: auth.admin,
      action: 'Edited User Profile Information',
      module: 'User Management',
      targetType: 'user',
      targetId: existing.id,
      targetLabel: existing.email,
      previousValue: { name: existing.name, phone: existing.phone },
      updatedValue: { name: body.name, phone: body.phone },
      reason: body.reason || 'Permitted user detail correction',
    });
    return NextResponse.json({ ok: true, user: updated });
  }

  if (body.action === 'set_status' && body.status) {
    if (['Suspended', 'Blocked', 'Deleted'].includes(body.status) && !body.reason?.trim()) {
      return NextResponse.json(
        { error: 'Enter a mandatory reason before suspending, blocking, or deleting an account.' },
        { status: 400 }
      );
    }
    const updated = updateLocalUserByAdmin(body.userId, {
      accountStatus: body.status,
      statusReason: body.reason || '',
      deletionRequested: body.status === 'Deleted' ? false : existing.deletionRequested,
      activityNote: `Account status changed to ${body.status}${body.reason ? `: ${body.reason}` : ''}`,
    });

    if (body.status !== 'Active') {
      bumpSessionVersion('buyer', existing.email);
    }

    if (body.status === 'Suspended' || body.status === 'Blocked') {
      await sendAdminPlatformEmail({
        to: existing.email,
        subject: `Important Notice Regarding Your RealHouz Account (${body.status})`,
        title: `Account ${body.status}`,
        paragraphs: [
          `Dear ${existing.name},`,
          `Your RealHouz account has been marked as ${body.status} by platform administration.`,
        ],
        callout: `Reason: ${body.reason}`,
      });
    } else if (body.status === 'Active' && existing.accountStatus !== 'Active') {
      await sendAdminPlatformEmail({
        to: existing.email,
        subject: 'Your RealHouz Account Has Been Reactivated',
        title: 'Account Reactivated',
        paragraphs: [
          `Dear ${existing.name},`,
          'Your RealHouz account is now active again. You may sign in and resume using all platform features.',
        ],
      });
    }

    appendAdminActivityLog({
      admin: auth.admin,
      action: `User Account Status -> ${body.status}`,
      module: 'User Management',
      targetType: 'user',
      targetId: existing.id,
      targetLabel: `${existing.name} (${existing.email})`,
      previousValue: { accountStatus: existing.accountStatus ?? 'Active' },
      updatedValue: { accountStatus: body.status },
      reason: body.reason,
    });
    return NextResponse.json({ ok: true, user: updated });
  }

  if (body.action === 'revoke_sessions') {
    const newVersion = bumpSessionVersion('buyer', existing.email);
    updateLocalUserByAdmin(body.userId, {
      activityNote: `All active sessions revoked by ${auth.admin.fullName}`,
    });
    appendAdminActivityLog({
      admin: auth.admin,
      action: 'Revoked User Active Sessions',
      module: 'User Management',
      targetType: 'user',
      targetId: existing.id,
      targetLabel: existing.email,
      updatedValue: { sessionVersion: newVersion },
      reason: body.reason || 'Security session revocation',
    });
    return NextResponse.json({ ok: true, message: 'Active user sessions revoked.' });
  }

  if (body.action === 'send_password_reset') {
    const issued = issuePasswordResetToken(existing.email, 'buyer');
    const origin = getAppOrigin(req);
    const resetUrl = `${origin}/reset-password?token=${encodeURIComponent(issued.rawToken)}`;
    const delivery = await sendPasswordResetEmail({
      to: existing.email,
      resetUrl,
      recipientName: existing.name,
    });
    // If SMTP not configured locally, also log notification via admin outbox helper so local testing never silently fails
    if (delivery.status !== 'sent') {
      await sendAdminPlatformEmail({
        to: existing.email,
        subject: 'Reset Your Password – RealHouz',
        title: 'Administrator-Initiated Password Reset',
        paragraphs: [
          `Dear ${existing.name},`,
          'An administrator initiated a password reset for your RealHouz account. Open the secure 15-minute link below to set a new password.',
        ],
        ctaLabel: 'Reset My Password',
        ctaUrl: resetUrl,
        meta: { type: 'admin-password-reset' },
      });
    }
    appendAdminActivityLog({
      admin: auth.admin,
      action: 'Initiated User Password Reset Email',
      module: 'User Management',
      targetType: 'user',
      targetId: existing.id,
      targetLabel: existing.email,
    });
    return NextResponse.json({
      ok: true,
      deliveryStatus: delivery.status === 'sent' ? 'sent' : 'logged-local-outbox',
    });
  }

  if (body.action === 'send_notification' || body.action === 'send_warning') {
    const isWarning = body.action === 'send_warning';
    const title = body.subject?.trim() || (isWarning ? 'Official Account Warning – RealHouz' : 'Message from RealHouz Administration');
    const msg = body.message?.trim() || 'Please review our platform terms and community guidelines.';

    createPlatformNotification(
      {
        audience: 'Selected users',
        targetEmails: [existing.email],
        notificationType: isWarning ? 'Account warnings' : 'General announcements',
        channels: ['in_app', 'email'],
        title,
        message: msg,
      },
      auth.admin
    );

    const mailMeta = await sendAdminPlatformEmail({
      to: existing.email,
      subject: title,
      title,
      paragraphs: [`Dear ${existing.name},`, msg],
      ...(isWarning ? { callout: 'Policy Compliance Notice: Repeated violations may result in account suspension.' } : {}),
    });

    return NextResponse.json({ ok: true, emailDelivery: mailMeta.status });
  }

  return NextResponse.json({ error: 'Unsupported user action.' }, { status: 400 });
}
