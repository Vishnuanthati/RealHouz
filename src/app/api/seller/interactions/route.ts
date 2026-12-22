import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth-server';
import { listAllAdminProperties, listPlatformReviews } from '@/lib/admin-store';
import {
  createSellerBooking,
  createSellerEnquiry,
  createSellerNotification,
  createSellerOffer,
  createSellerVisit,
  getSellerPreferences,
  listSellerBookings,
  listSellerEnquiries,
  listSellerNotifications,
  listSellerOffers,
  listSellerVisits,
  markAllSellerNotificationsRead,
  saveSellerPreferences,
  updateSellerBooking,
  updateSellerEnquiry,
  updateSellerOffer,
  updateSellerVisit,
} from '@/lib/seller-ecosystem-store';

export const dynamic = 'force-dynamic';

export async function GET() {
  const session = await getSessionUser();
  if (!session || (session.role !== 'seller' && session.role !== 'admin')) {
    return NextResponse.json({ error: 'Approved seller authentication required.' }, { status: 403 });
  }

  const email = session.email.trim().toLowerCase();
  const isAdmin = session.role === 'admin';

  const enquiries = listSellerEnquiries(isAdmin ? undefined : email);
  const visits = listSellerVisits(isAdmin ? undefined : email);
  const offers = listSellerOffers(isAdmin ? undefined : email);
  const bookings = listSellerBookings(isAdmin ? undefined : email);
  const notifications = listSellerNotifications(email);
  const preferences = getSellerPreferences(email);
  const sellerPropIds = new Set(
    listAllAdminProperties()
      .filter((p) => isAdmin || p.sellerEmail.trim().toLowerCase() === email)
      .map((p) => p.id)
  );
  const reviews = listPlatformReviews().filter((r) =>
    r.entityId ? sellerPropIds.has(r.entityId) : false
  );

  return NextResponse.json({
    enquiries,
    visits,
    offers,
    bookings,
    notifications,
    preferences,
    reviews,
  });
}

// Public or authenticated buyer interaction submission
export async function POST(req: Request) {
  try {
    const body = (await req.json()) as Record<string, any>;
    const type = String(body.type || '');
    const propertyId = String(body.propertyId || '');
    const prop = listAllAdminProperties().find((p) => p.id === propertyId);

    if (!prop) {
      return NextResponse.json({ error: 'Property not found.' }, { status: 404 });
    }

    if (type === 'enquiry') {
      const rec = createSellerEnquiry({
        propertyId: prop.id,
        propertyName: prop.name,
        sellerEmail: prop.sellerEmail,
        customerName: String(body.customerName || 'Prospective Buyer'),
        customerEmail: String(body.customerEmail || ''),
        customerPhone: String(body.customerPhone || ''),
        message: String(body.message || ''),
      });
      return NextResponse.json({ ok: true, enquiry: rec }, { status: 201 });
    }

    if (type === 'visit') {
      const rec = createSellerVisit({
        propertyId: prop.id,
        propertyName: prop.name,
        sellerEmail: prop.sellerEmail,
        customerName: String(body.customerName || 'Prospective Buyer'),
        customerEmail: String(body.customerEmail || ''),
        customerPhone: String(body.customerPhone || ''),
        requestedDate: String(body.requestedDate || ''),
        requestedTime: String(body.requestedTime || '10:00 AM'),
        visitType: body.visitType === 'Virtual' ? 'Virtual' : 'Physical',
        message: body.message ? String(body.message) : undefined,
      });
      return NextResponse.json({ ok: true, visit: rec }, { status: 201 });
    }

    if (type === 'offer') {
      const proposedPrice = Number(body.proposedPrice || 0);
      if (proposedPrice <= 0) {
        return NextResponse.json({ error: 'Enter a valid proposed price.' }, { status: 400 });
      }
      const rec = createSellerOffer({
        propertyId: prop.id,
        propertyName: prop.name,
        sellerEmail: prop.sellerEmail,
        listedPrice: prop.price,
        proposedPrice,
        customerName: String(body.customerName || 'Prospective Buyer'),
        customerEmail: String(body.customerEmail || ''),
        customerPhone: String(body.customerPhone || ''),
        message: body.message ? String(body.message) : undefined,
      });
      return NextResponse.json({ ok: true, offer: rec }, { status: 201 });
    }

    if (type === 'booking') {
      if (prop.availabilityStatus !== 'Available') {
        return NextResponse.json(
          { error: `Property is currently ${prop.availabilityStatus} and cannot be booked.` },
          { status: 409 }
        );
      }
      const rec = createSellerBooking({
        propertyId: prop.id,
        propertyName: prop.name,
        sellerEmail: prop.sellerEmail,
        customerName: String(body.customerName || 'Prospective Buyer'),
        customerEmail: String(body.customerEmail || ''),
        customerPhone: String(body.customerPhone || ''),
        bookingAmount: Number(body.bookingAmount || 50000),
      });
      return NextResponse.json({ ok: true, booking: rec }, { status: 201 });
    }

    return NextResponse.json({ error: 'Unsupported interaction type.' }, { status: 400 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to submit request.';
    const status = /confirmed booking/i.test(msg) ? 409 : 400;
    return NextResponse.json({ error: msg }, { status });
  }
}

export async function PATCH(req: Request) {
  const session = await getSessionUser();
  if (!session || (session.role !== 'seller' && session.role !== 'admin')) {
    return NextResponse.json({ error: 'Approved seller authentication required.' }, { status: 403 });
  }

  try {
    const body = (await req.json()) as Record<string, any>;
    const type = String(body.type || '');

    if (type === 'notifications_read') {
      markAllSellerNotificationsRead(session.email);
      return NextResponse.json({ ok: true });
    }

    if (type === 'preferences') {
      const prefs = saveSellerPreferences(session.email, body.preferences || {});
      return NextResponse.json({ ok: true, preferences: prefs });
    }

    if (type === 'enquiry') {
      const updated = updateSellerEnquiry(String(body.id), {
        ...(body.status ? { status: body.status } : {}),
        ...(body.sellerReply !== undefined ? { sellerReply: String(body.sellerReply) } : {}),
        ...(body.followUpDate !== undefined ? { followUpDate: String(body.followUpDate) } : {}),
        ...(body.archived !== undefined ? { archived: Boolean(body.archived) } : {}),
      });
      if (!updated) return NextResponse.json({ error: 'Enquiry not found.' }, { status: 404 });
      return NextResponse.json({ ok: true, enquiry: updated });
    }

    if (type === 'visit') {
      const updated = updateSellerVisit(String(body.id), {
        ...(body.status ? { status: body.status } : {}),
        ...(body.requestedDate ? { requestedDate: String(body.requestedDate) } : {}),
        ...(body.requestedTime ? { requestedTime: String(body.requestedTime) } : {}),
        ...(body.feedback !== undefined ? { feedback: String(body.feedback) } : {}),
      });
      if (!updated) return NextResponse.json({ error: 'Visit not found.' }, { status: 404 });
      return NextResponse.json({ ok: true, visit: updated });
    }

    if (type === 'offer') {
      const updated = updateSellerOffer(
        String(body.id),
        {
          ...(body.status ? { status: body.status } : {}),
          ...(body.counterPrice !== undefined ? { counterPrice: Number(body.counterPrice) } : {}),
          ...(body.sellerMessage !== undefined ? { sellerMessage: String(body.sellerMessage) } : {}),
        },
        session.name,
        `Seller: ${body.status || 'Updated'}`
      );
      if (!updated) return NextResponse.json({ error: 'Offer not found.' }, { status: 404 });
      createSellerNotification({
        sellerEmail: session.email,
        title: `Offer ${updated.status}`,
        message: `You updated offer ${updated.id} for ${updated.propertyName} to ${updated.status}.`,
        type: 'offer',
      });
      return NextResponse.json({ ok: true, offer: updated });
    }

    if (type === 'booking') {
      const updated = updateSellerBooking(String(body.id), {
        ...(body.bookingStatus ? { bookingStatus: body.bookingStatus } : {}),
        ...(body.paymentStatus ? { paymentStatus: body.paymentStatus } : {}),
      });
      if (!updated) return NextResponse.json({ error: 'Booking not found.' }, { status: 404 });
      return NextResponse.json({ ok: true, booking: updated });
    }

    return NextResponse.json({ error: 'Invalid PATCH type.' }, { status: 400 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to update item.';
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
