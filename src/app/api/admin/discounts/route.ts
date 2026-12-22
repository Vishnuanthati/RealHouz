import { NextRequest, NextResponse } from 'next/server';
import {
  appendAdminActivityLog,
  requireAdminPermission,
} from '@/lib/admin-store';
import {
  createSellerNotification,
  deletePropertyDiscount,
  listAllDiscounts,
  updatePropertyDiscount,
} from '@/lib/seller-ecosystem-store';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireAdminPermission('properties:view');
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const discounts = listAllDiscounts();

  if (req.nextUrl.searchParams.get('export') === 'csv') {
    const header = [
      'Offer ID',
      'Seller',
      'Property',
      'Type',
      'Location',
      'Original Price',
      'Discount %',
      'Discount Amount',
      'Discounted Price',
      'Start',
      'End',
      'Status',
    ];
    const rows = discounts.map((d) => [
      d.id,
      `${d.sellerName} <${d.sellerEmail}>`,
      d.propertyName,
      d.propertyType,
      d.propertyLocation,
      String(d.originalPrice),
      String(d.discountPercentage),
      String(d.discountAmount),
      String(d.finalDiscountedPrice),
      d.startDateTime,
      d.endDateTime,
      d.status,
    ]);
    const csv = [header, ...rows]
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
      .join('\n');

    return new NextResponse(csv, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="realhouz-discounts-report.csv"',
      },
    });
  }

  const stats = {
    total: discounts.length,
    active: discounts.filter((d) => d.status === 'Active').length,
    scheduled: discounts.filter((d) => d.status === 'Scheduled').length,
    expired: discounts.filter((d) => d.status === 'Expired').length,
    cancelled: discounts.filter((d) => d.status === 'Cancelled').length,
    discountedPlots: discounts.filter((d) => d.propertyType === 'plot' && d.status === 'Active').length,
    discountedVillas: discounts.filter((d) => d.propertyType === 'villa' && d.status === 'Active').length,
    highestDiscountPct: discounts.reduce((m, d) => Math.max(m, d.discountPercentage), 0),
  };

  return NextResponse.json({ discounts, stats });
}

export async function POST(req: Request) {
  const auth = await requireAdminPermission('properties:manage');
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = (await req.json()) as Record<string, any>;
    const id = String(body.id || '');
    const action = String(body.action || '');
    const reason = String(body.reason || '').trim();

    const existing = listAllDiscounts().find((d) => d.id === id);
    if (!existing) {
      return NextResponse.json({ error: 'Discount offer not found.' }, { status: 404 });
    }

    if (action === 'remove') {
      deletePropertyDiscount(id);
      createSellerNotification({
        sellerEmail: existing.sellerEmail,
        title: 'Offer Removed by Admin',
        message: `Offer ${existing.id} (${existing.discountTitle}) was removed by Admin. ${reason}`,
        type: 'admin',
      });
      appendAdminActivityLog({
        admin: auth.admin,
        action: 'Removed Property Discount Offer',
        module: 'Discounts & Offers Management',
        targetType: 'discount',
        targetId: id,
        targetLabel: `${existing.discountTitle} (${existing.propertyName})`,
        reason,
      });
      return NextResponse.json({ ok: true });
    }

    if (action === 'pause' || action === 'disable') {
      const updated = updatePropertyDiscount(
        id,
        {
          status: 'Paused',
          enabled: false,
          adminPaused: true,
          adminRemarks: reason || 'Paused by Administrator for authenticity review.',
        },
        auth.admin.fullName,
        `Admin: ${action === 'pause' ? 'Paused Offer' : 'Disabled Offer'}`
      );
      createSellerNotification({
        sellerEmail: existing.sellerEmail,
        title: 'Offer Paused by Admin',
        message: `Offer ${existing.id} on ${existing.propertyName} was paused. ${reason}`,
        type: 'admin',
      });
      appendAdminActivityLog({
        admin: auth.admin,
        action: `Admin ${action}d Property Discount`,
        module: 'Discounts & Offers Management',
        targetType: 'discount',
        targetId: id,
        targetLabel: `${existing.discountTitle} (${existing.propertyName})`,
        reason,
      });
      return NextResponse.json({ ok: true, discount: updated });
    }

    if (action === 'notify') {
      createSellerNotification({
        sellerEmail: existing.sellerEmail,
        title: 'Admin Offer Notice',
        message: `Regarding ${existing.id} (${existing.propertyName}): ${reason || 'Please review your offer terms.'}`,
        type: 'admin',
      });
      return NextResponse.json({ ok: true });
    }

    return NextResponse.json({ error: 'Unsupported admin discount action.' }, { status: 400 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to process admin discount action.';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
