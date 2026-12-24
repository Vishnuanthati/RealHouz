import { NextRequest, NextResponse } from 'next/server';
import { bumpSessionVersion } from '@/lib/auth-server';
import {
  appendAdminActivityLog,
  createPlatformNotification,
  getAuthenticatedAdmin,
  listAdminSellers,
  listAllAdminProperties,
  requireAdminPermission,
  updateAdminProperty,
} from '@/lib/admin-store';
import { hasAdminPermission } from '@/lib/admin-rbac';
import { hydrateSharedFiles } from '@/lib/cloud-store';
import { sendAdminPlatformEmail } from '@/lib/mailer';
import {
  findSellerById,
  listSellerRegistrations,
  updateSellerAccountByAdmin,
} from '@/lib/seller-store';
import { serverDb } from '@/lib/supabase-server';

export const dynamic = 'force-dynamic';

async function isAuthorizedSellerReader() {
  const admin = await getAuthenticatedAdmin();
  if (admin && hasAdminPermission(admin, 'sellers:view')) {
    return admin;
  }
  if (process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    try {
      const db = await serverDb();
      const { data: { user } } = await db.auth.getUser();
      if (user) {
        const { data: profile } = await db
          .from('profiles')
          .select('is_admin')
          .eq('id', user.id)
          .single();
        if (profile?.is_admin) return { id: user.id, fullName: 'Supabase Admin', roleLabel: 'Super Admin', email: user.email || 'admin@realhouz.in', adminRole: 'super_admin' as const, permissions: [] as any };
      }
    } catch {
      return null;
    }
  }
  return null;
}

export async function GET(req: NextRequest) {
  const admin = await isAuthorizedSellerReader();
  if (!admin) {
    return NextResponse.json({ error: 'Administrator authentication required.' }, { status: 403 });
  }

  await hydrateSharedFiles(['seller-registrations.json', 'admin-properties.json', 'admin-visits.json', 'admin-support-tickets.json']);
  const sp = req.nextUrl.searchParams;
  const sellerId = sp.get('sellerId');
  const registrations = listSellerRegistrations();
  const sellers = listAdminSellers();

  if (sellerId) {
    const seller = sellers.find((s) => s.id === sellerId);
    if (!seller) return NextResponse.json({ error: 'Seller not found.' }, { status: 404 });
    const sellerProperties = listAllAdminProperties().filter(
      (p) => !p.sample && (p.sellerId === seller.id || p.sellerEmail.toLowerCase() === seller.email.toLowerCase())
    );
    return NextResponse.json({ seller, properties: sellerProperties });
  }

  const q = (sp.get('q') || '').trim().toLowerCase();
  const approvalStatus = sp.get('approvalStatus') || 'All';
  const accountStatus = sp.get('accountStatus') || 'All';

  const filtered = sellers.filter((s) => {
    if (q && !`${s.id} ${s.name} ${s.email} ${s.phone} ${s.location}`.toLowerCase().includes(q)) {
      return false;
    }
    if (approvalStatus !== 'All' && s.approvalStatus !== approvalStatus) {
      return false;
    }
    if (accountStatus !== 'All' && s.accountStatus !== accountStatus) {
      return false;
    }
    return true;
  });

  // Preserve `registrations` key for backwards-compatibility with existing AdminSellerRequests component
  return NextResponse.json({
    registrations,
    sellers: filtered,
    total: filtered.length,
  });
}

export async function POST(req: Request) {
  const auth = await requireAdminPermission('sellers:manage');
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const body = (await req.json().catch(() => ({}))) as {
    action:
      | 'update_info'
      | 'set_account_status'
      | 'revoke_verification'
      | 'hide_property'
      | 'send_warning'
      | 'send_notification';
    sellerId?: string;
    propertyId?: string;
    name?: string;
    phone?: string;
    location?: string;
    accountStatus?: 'Active' | 'Inactive' | 'Deactivated' | 'Suspended' | 'Blocked' | 'Archived';
    reason?: string;
    subject?: string;
    message?: string;
  };

  if (!body.sellerId) {
    return NextResponse.json({ error: 'sellerId is required.' }, { status: 400 });
  }

  const existing = findSellerById(body.sellerId);
  if (!existing) {
    return NextResponse.json({ error: 'Seller account not found.' }, { status: 404 });
  }

  if (body.action === 'update_info') {
    const updated = updateSellerAccountByAdmin(body.sellerId, {
      name: body.name,
      phone: body.phone,
      location: body.location,
      adminName: auth.admin.fullName,
      adminEmail: auth.admin.email,
      historyNote: `Permitted profile details updated (${body.reason || 'Admin edit'})`,
    });
    appendAdminActivityLog({
      admin: auth.admin,
      action: 'Edited Seller Profile Details',
      module: 'Seller Management',
      targetType: 'seller',
      targetId: existing.id,
      targetLabel: `${existing.name} (${existing.email})`,
      previousValue: { name: existing.name, phone: existing.phone, location: existing.location },
      updatedValue: { name: body.name, phone: body.phone, location: body.location },
      reason: body.reason,
    });
    return NextResponse.json({ ok: true, seller: updated });
  }

  if (body.action === 'set_account_status' && body.accountStatus) {
    if (
      ['Suspended', 'Blocked', 'Archived'].includes(body.accountStatus) &&
      !body.reason?.trim()
    ) {
      return NextResponse.json(
        { error: 'A mandatory administrative reason is required for this seller action.' },
        { status: 400 }
      );
    }

    const updated = updateSellerAccountByAdmin(body.sellerId, {
      accountStatus: body.accountStatus,
      statusReason: body.reason || '',
      adminName: auth.admin.fullName,
      adminEmail: auth.admin.email,
      historyNote: `Account status changed to ${body.accountStatus}${body.reason ? `: ${body.reason}` : ''}`,
    });

    if (body.accountStatus !== 'Active') {
      bumpSessionVersion('seller', existing.email);
    }

    // Apply visibility restrictions to existing non-sample listings when suspended/blocked
    if (body.accountStatus === 'Suspended' || body.accountStatus === 'Blocked') {
      const sellerProps = listAllAdminProperties().filter(
        (p) => !p.sample && (p.sellerId === existing.id || p.sellerEmail.toLowerCase() === existing.email.toLowerCase())
      );
      for (const prop of sellerProps) {
        if (prop.publicationStatus === 'Published') {
          updateAdminProperty(
            prop.id,
            { publicationStatus: 'Unpublished' },
            auth.admin,
            `Auto-unpublished due to seller ${body.accountStatus}: ${body.reason}`
          );
        }
      }

      await sendAdminPlatformEmail({
        to: existing.email,
        subject: `Important Notice: Seller Account ${body.accountStatus} – RealHouz`,
        title: `Seller Account ${body.accountStatus}`,
        paragraphs: [
          `Dear ${existing.name},`,
          `Your RealHouz seller account has been ${body.accountStatus.toLowerCase()}. New property publishing is disabled and active listings have been restricted from public discovery.`,
        ],
        callout: `Reason: ${body.reason}`,
      });
    } else if (body.accountStatus === 'Active') {
      await sendAdminPlatformEmail({
        to: existing.email,
        subject: 'Your RealHouz Seller Account Is Active',
        title: 'Seller Account Reactivated',
        paragraphs: [
          `Dear ${existing.name},`,
          'Your RealHouz seller account has been reactivated. You may sign in to manage your properties.',
        ],
      });
    }

    appendAdminActivityLog({
      admin: auth.admin,
      action: `Seller Account Status -> ${body.accountStatus}`,
      module: 'Seller Management',
      targetType: 'seller',
      targetId: existing.id,
      targetLabel: `${existing.name} (${existing.email})`,
      previousValue: { accountStatus: existing.accountStatus },
      updatedValue: { accountStatus: body.accountStatus },
      reason: body.reason,
    });
    return NextResponse.json({ ok: true, seller: updated });
  }

  if (body.action === 'revoke_verification') {
    if (!body.reason?.trim()) {
      return NextResponse.json(
        { error: 'Provide a reason for revoking seller verification status.' },
        { status: 400 }
      );
    }
    const updated = updateSellerAccountByAdmin(body.sellerId, {
      status: 'Additional Documents Required',
      accountStatus: 'Inactive',
      statusReason: body.reason,
      requestedCorrections: body.reason,
      adminName: auth.admin.fullName,
      adminEmail: auth.admin.email,
      historyNote: `Seller verification revoked: ${body.reason}`,
    });
    bumpSessionVersion('seller', existing.email);
    appendAdminActivityLog({
      admin: auth.admin,
      action: 'Revoked Seller Verification Status',
      module: 'Seller Management',
      targetType: 'seller',
      targetId: existing.id,
      targetLabel: existing.name,
      reason: body.reason,
    });
    return NextResponse.json({ ok: true, seller: updated });
  }

  if (body.action === 'hide_property' && body.propertyId) {
    const updatedProp = updateAdminProperty(
      body.propertyId,
      { publicationStatus: 'Unpublished' },
      auth.admin,
      body.reason || 'Hidden misleading listing from Seller Management'
    );
    return NextResponse.json({ ok: true, property: updatedProp });
  }

  if (body.action === 'send_warning' || body.action === 'send_notification') {
    const isWarning = body.action === 'send_warning';
    const title =
      body.subject?.trim() ||
      (isWarning ? 'Seller Compliance Warning – RealHouz' : 'Seller Account Update – RealHouz');
    const msg = body.message?.trim() || 'Please verify your property listings and seller documentation.';

    createPlatformNotification(
      {
        audience: 'Selected sellers',
        targetEmails: [existing.email],
        notificationType: isWarning ? 'Account warnings' : 'Seller approval updates',
        channels: ['in_app', 'email'],
        title,
        message: msg,
      },
      auth.admin
    );

    const delivery = await sendAdminPlatformEmail({
      to: existing.email,
      subject: title,
      title,
      paragraphs: [`Dear ${existing.name},`, msg],
    });
    return NextResponse.json({ ok: true, emailDelivery: delivery.status });
  }

  return NextResponse.json({ error: 'Unsupported seller action.' }, { status: 400 });
}
