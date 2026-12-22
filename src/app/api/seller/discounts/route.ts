import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth-server';
import { listAllAdminProperties } from '@/lib/admin-store';
import {
  createPropertyDiscount,
  createSellerNotification,
  deletePropertyDiscount,
  listAllDiscounts,
  updatePropertyDiscount,
  type DiscountType,
} from '@/lib/seller-ecosystem-store';

export const dynamic = 'force-dynamic';

export async function GET() {
  const session = await getSessionUser();
  if (!session || (session.role !== 'seller' && session.role !== 'admin')) {
    return NextResponse.json({ error: 'Approved seller authentication required.' }, { status: 403 });
  }

  const email = session.email.trim().toLowerCase();
  const all = listAllDiscounts();
  const discounts =
    session.role === 'admin'
      ? all
      : all.filter((d) => d.sellerEmail.trim().toLowerCase() === email);

  const stats = {
    totalCampaigns: discounts.length,
    active: discounts.filter((d) => d.status === 'Active').length,
    scheduled: discounts.filter((d) => d.status === 'Scheduled').length,
    expired: discounts.filter((d) => d.status === 'Expired').length,
    cancelled: discounts.filter((d) => d.status === 'Cancelled').length,
    discountedPlots: discounts.filter((d) => d.propertyType === 'plot' && d.status === 'Active').length,
    discountedVillas: discounts.filter((d) => d.propertyType === 'villa' && d.status === 'Active').length,
    discountViews: discounts.reduce((s, d) => s + (d.discountViewsCount || 0), 0),
    discountEnquiries: discounts.reduce((s, d) => s + (d.discountEnquiriesCount || 0), 0),
  };

  return NextResponse.json({ discounts, stats });
}

export async function POST(req: Request) {
  const session = await getSessionUser();
  if (!session || (session.role !== 'seller' && session.role !== 'admin')) {
    return NextResponse.json({ error: 'Approved seller authentication required.' }, { status: 403 });
  }

  try {
    const body = (await req.json()) as Record<string, any>;
    const propertyIds: string[] = Array.isArray(body.propertyIds)
      ? body.propertyIds.map(String)
      : body.propertyId
        ? [String(body.propertyId)]
        : [];

    if (propertyIds.length === 0) {
      return NextResponse.json({ error: 'Select at least one eligible property.' }, { status: 400 });
    }

    const allProps = listAllAdminProperties();
    const createdDiscounts = [];

    for (const pid of propertyIds) {
      const prop = allProps.find((p) => p.id === pid);
      if (!prop) {
        return NextResponse.json({ error: `Property ${pid} not found.` }, { status: 404 });
      }
      if (
        session.role !== 'admin' &&
        prop.sellerEmail.trim().toLowerCase() !== session.email.trim().toLowerCase()
      ) {
        return NextResponse.json(
          { error: `You do not own property ${prop.name}.` },
          { status: 403 }
        );
      }
      if (prop.publicationStatus !== 'Published' || prop.availabilityStatus !== 'Available') {
        return NextResponse.json(
          {
            error: `Only approved, published, and available properties are eligible for offers (${prop.name} is ${prop.publicationStatus} / ${prop.availabilityStatus}).`,
          },
          { status: 400 }
        );
      }

      const discount = createPropertyDiscount({
        propertyId: prop.id,
        propertyName: prop.name,
        propertyType: prop.kind === 'villa' ? 'villa' : 'plot',
        propertyLocation: `${prop.locality}, ${prop.district}`,
        propertyThumbnail: prop.images[0],
        sellerId: session.id,
        sellerName: session.name,
        sellerEmail: session.email,
        originalPrice: prop.price,
        discountTitle: String(body.discountTitle || 'Special Price Offer'),
        discountType: (body.discountType || 'Percentage Discount') as DiscountType,
        discountPercentage: body.discountPercentage ? Number(body.discountPercentage) : undefined,
        discountAmount: body.discountAmount ? Number(body.discountAmount) : undefined,
        finalDiscountedPrice: body.finalDiscountedPrice
          ? Number(body.finalDiscountedPrice)
          : undefined,
        offerDescription: String(body.offerDescription || 'Limited-time property price reduction.'),
        startDateTime: String(body.startDateTime),
        endDateTime: String(body.endDateTime),
        termsAndConditions: body.termsAndConditions ? String(body.termsAndConditions) : undefined,
        promotionalImage: body.promotionalImage ? String(body.promotionalImage) : undefined,
        enabled: body.enabled !== false,
        isDraft: Boolean(body.isDraft),
      });

      createdDiscounts.push(discount);

      createSellerNotification({
        sellerEmail: session.email,
        title: `Discount ${discount.status}`,
        message: `${discount.discountTitle} (${discount.discountPercentage}% OFF) applied to ${prop.name}.`,
        type: 'discount',
      });
    }

    return NextResponse.json(
      { ok: true, discounts: createdDiscounts, discount: createdDiscounts[0] },
      { status: 201 }
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to create discount.';
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}

export async function PATCH(req: Request) {
  const session = await getSessionUser();
  if (!session || (session.role !== 'seller' && session.role !== 'admin')) {
    return NextResponse.json({ error: 'Approved seller authentication required.' }, { status: 403 });
  }

  try {
    const body = (await req.json()) as Record<string, any>;
    const id = String(body.id || '');
    const all = listAllDiscounts();
    const existing = all.find((d) => d.id === id);
    if (!existing) {
      return NextResponse.json({ error: 'Discount not found.' }, { status: 404 });
    }
    if (
      session.role !== 'admin' &&
      existing.sellerEmail.trim().toLowerCase() !== session.email.trim().toLowerCase()
    ) {
      return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 });
    }

    const action = String(body.action || 'update');
    if (action === 'pause') {
      const updated = updatePropertyDiscount(
        id,
        { status: 'Paused', enabled: false },
        session.name,
        'Paused by Seller'
      );
      return NextResponse.json({ ok: true, discount: updated });
    }
    if (action === 'activate' || action === 'reactivate') {
      const startMs = new Date(body.startDateTime || existing.startDateTime).getTime();
      const endMs = new Date(body.endDateTime || existing.endDateTime).getTime();
      if (endMs <= Date.now()) {
        return NextResponse.json(
          { error: 'Extend the offer end date into the future before activating.' },
          { status: 400 }
        );
      }
      const nextStatus = Date.now() < startMs ? 'Scheduled' : 'Active';
      const updated = updatePropertyDiscount(
        id,
        {
          status: nextStatus,
          enabled: true,
          adminPaused: false,
          startDateTime: body.startDateTime || existing.startDateTime,
          endDateTime: body.endDateTime || existing.endDateTime,
        },
        session.name,
        `Reactivated (${nextStatus})`
      );
      return NextResponse.json({ ok: true, discount: updated });
    }
    if (action === 'cancel') {
      const updated = updatePropertyDiscount(
        id,
        { status: 'Cancelled', enabled: false },
        session.name,
        'Cancelled by Seller'
      );
      return NextResponse.json({ ok: true, discount: updated });
    }

    // Recalculate pricing if changed
    let finalPrice = existing.finalDiscountedPrice;
    let discPct = existing.discountPercentage;
    let discAmt = existing.discountAmount;
    const orig = existing.originalPrice;

    if (body.discountPercentage !== undefined) {
      discPct = Number(body.discountPercentage);
      discAmt = Math.round((orig * discPct) / 100);
      finalPrice = orig - discAmt;
    } else if (body.discountAmount !== undefined) {
      discAmt = Math.round(Number(body.discountAmount));
      finalPrice = orig - discAmt;
      discPct = Number(((discAmt / orig) * 100).toFixed(2));
    } else if (body.finalDiscountedPrice !== undefined) {
      finalPrice = Math.round(Number(body.finalDiscountedPrice));
      discAmt = orig - finalPrice;
      discPct = Number(((discAmt / orig) * 100).toFixed(2));
    }

    if (finalPrice <= 0 || finalPrice >= orig) {
      return NextResponse.json(
        { error: 'Discounted price must be lower than original price and greater than zero.' },
        { status: 400 }
      );
    }

    const updated = updatePropertyDiscount(
      id,
      {
        ...(body.discountTitle ? { discountTitle: String(body.discountTitle) } : {}),
        ...(body.offerDescription ? { offerDescription: String(body.offerDescription) } : {}),
        ...(body.startDateTime ? { startDateTime: String(body.startDateTime) } : {}),
        ...(body.endDateTime ? { endDateTime: String(body.endDateTime) } : {}),
        discountPercentage: discPct,
        discountAmount: discAmt,
        totalSavings: discAmt,
        finalDiscountedPrice: finalPrice,
      },
      session.name,
      'Edited Discount'
    );

    return NextResponse.json({ ok: true, discount: updated });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to update discount.';
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  const session = await getSessionUser();
  if (!session || (session.role !== 'seller' && session.role !== 'admin')) {
    return NextResponse.json({ error: 'Approved seller authentication required.' }, { status: 403 });
  }

  const id = req.nextUrl.searchParams.get('id') || '';
  const existing = listAllDiscounts().find((d) => d.id === id);
  if (!existing) {
    return NextResponse.json({ error: 'Discount not found.' }, { status: 404 });
  }
  if (
    session.role !== 'admin' &&
    existing.sellerEmail.trim().toLowerCase() !== session.email.trim().toLowerCase()
  ) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 });
  }

  deletePropertyDiscount(id);
  return NextResponse.json({ ok: true });
}
