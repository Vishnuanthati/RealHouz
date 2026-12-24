import fs from 'node:fs';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

let activeMockCookie = '';

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => {
      if (!activeMockCookie) return undefined;
      const [k, ...rest] = activeMockCookie.split('=');
      return k === name ? { name, value: rest.join('=') } : undefined;
    },
  }),
}));

import { getDataRoot } from '../src/lib/data-dir';
const DATA_DIR = getDataRoot();
const FILES_TO_BACKUP = [
  'seller-registrations.json',
  'admin-properties.json',
  'seller-property-extras.json',
  'property-discounts.json',
  'seller-enquiries.json',
  'seller-visits.json',
  'seller-offers.json',
  'seller-bookings.json',
  'seller-notifications.json',
];

const backups: Record<string, string | null> = {};

function dummyFile(name: string, type = 'application/pdf') {
  return new File([Buffer.from('dummy-bytes')], name, { type });
}

describe('RealHouz Seller Dashboard, Property Upload, Discounts & Live Sync', () => {
  beforeAll(() => {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    for (const f of FILES_TO_BACKUP) {
      const p = path.join(DATA_DIR, f);
      backups[f] = fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null;
      fs.writeFileSync(p, f === 'seller-property-extras.json' ? '{}' : '[]', 'utf8');
    }
  });

  afterAll(() => {
    for (const f of FILES_TO_BACKUP) {
      const p = path.join(DATA_DIR, f);
      if (backups[f] !== null) fs.writeFileSync(p, backups[f]!, 'utf8');
      else if (fs.existsSync(p)) fs.unlinkSync(p);
    }
  });

  it('runs end-to-end Seller -> Add Plot -> Admin Publish -> Discount -> Public Carousel -> Interactions -> Admin Discount Pause', async () => {
    const { POST: sellerRegPost } = await import('@/app/api/seller/register/route');
    const { POST: sellerReviewPost } = await import('@/app/api/admin/sellers/[id]/review/route');
    const { POST: signInPost } = await import('@/app/api/auth/signin/route');
    const { POST: sellerPropPost, GET: sellerPropGet, PATCH: sellerPropPatch } = await import(
      '@/app/api/seller/properties/route'
    );
    const { POST: adminPropPost } = await import('@/app/api/admin/properties/route');
    const { POST: sellerDiscPost } = await import('@/app/api/seller/discounts/route');
    const { GET: publicDiscGet } = await import('@/app/api/public/discounts/route');
    const { GET: propDetailsGet } = await import('@/app/api/properties/[id]/route');
    const { POST: interPost, PATCH: interPatch } = await import('@/app/api/seller/interactions/route');
    const { POST: adminDiscPost } = await import('@/app/api/admin/discounts/route');

    // 1. Register Seller with username
    const regFd = new FormData();
    regFd.append('name', 'Kiran Kumar');
    regFd.append('username', 'kiran_seller');
    regFd.append('phone', '9876543210');
    regFd.append('email', 'kiran.seller@example.com');
    regFd.append('password', 'Seller@1234');
    regFd.append('confirmPassword', 'Seller@1234');
    regFd.append('location', 'Kokapet, Hyderabad');
    regFd.append('aadhaar', dummyFile('aadhaar.pdf'));
    regFd.append('pan', dummyFile('pan.pdf'));
    regFd.append('buildingPermit', dummyFile('permit.pdf'));
    regFd.append('encumbrance', dummyFile('encumbrance.pdf'));

    const regRes = await sellerRegPost(
      new Request('http://localhost/api/seller/register', { method: 'POST', body: regFd })
    );
    expect(regRes.status).toBe(201);
    const regJson = await regRes.json();
    const sellerId = regJson.registration.id;

    // 2. Admin signs in and approves seller
    const adminLogin = await signInPost(
      new Request('http://localhost/api/auth/signin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role: 'admin',
          email: process.env.REALHOUZ_ADMIN_EMAIL || 'admin@realhouz.in',
          password: process.env.REALHOUZ_ADMIN_PASSWORD || 'BuildVista@Admin2026',
        }),
      })
    );
    expect(adminLogin.status).toBe(200);
    const adminCookie = adminLogin.headers.get('set-cookie')?.split(';')[0] || '';
    activeMockCookie = adminCookie;

    const approveSellerRes = await sellerReviewPost(
      new Request(`http://localhost/api/admin/sellers/${sellerId}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ decision: 'Accepted' }),
      }),
      { params: Promise.resolve({ id: sellerId }) }
    );
    expect(approveSellerRes.status).toBe(200);

    // 3. Seller signs in via Others -> redirected to /dashboard
    const sellerLogin = await signInPost(
      new Request('http://localhost/api/auth/signin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          role: 'seller',
          email: 'kiran.seller@example.com',
          password: 'Seller@1234',
        }),
      })
    );
    expect(sellerLogin.status).toBe(200);
    const sellerLoginJson = await sellerLogin.json();
    expect(sellerLoginJson.redirectTo).toBe('/dashboard');
    const sellerCookie = sellerLogin.headers.get('set-cookie')?.split(';')[0] || '';
    activeMockCookie = sellerCookie;

    // 4. Seller uploads a Plot with image + video + document
    const propFd = new FormData();
    propFd.append(
      'payload',
      JSON.stringify({
        isDraft: false,
        kind: 'plot',
        title: 'Kokapet Elite Corner Plot',
        description: 'HMDA approved 300 sq yd corner plot with 40ft road.',
        listingType: 'Buy',
        price: 10000000,
        plotAreaSqFt: 2700,
        locality: 'Kokapet',
        district: 'Rangareddy',
        facing: 'North-East',
        roadWidthFt: 40,
        approvalAuthority: 'HMDA',
      })
    );
    propFd.append('image_main_0', dummyFile('plot.jpg', 'image/jpeg'));
    propFd.append('video_tour_0', dummyFile('tour.mp4', 'video/mp4'));
    propFd.append('doc_ownership', dummyFile('deed.pdf'));

    const propCreateRes = await sellerPropPost(
      new Request('http://localhost/api/seller/properties', { method: 'POST', body: propFd })
    );
    expect(propCreateRes.status).toBe(201);
    const propCreateJson = await propCreateRes.json();
    const propertyId = propCreateJson.property.id;

    // 5. Admin publishes the property
    activeMockCookie = adminCookie;
    const pubRes = await adminPropPost(
      new Request('http://localhost/api/admin/properties', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'approve_publish',
          propertyId,
        }),
      })
    );
    expect(pubRes.status).toBe(200);

    // 6. Seller creates a 10% Price Crash Discount -> 1,00,00,000 -> 90,00,000
    activeMockCookie = sellerCookie;
    const discRes = await sellerDiscPost(
      new Request('http://localhost/api/seller/discounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          propertyId,
          discountTitle: 'Monsoon Price Crash',
          discountType: 'Price Crash',
          discountPercentage: 10,
          offerDescription: 'Limited-time 10% price drop on Kokapet corner plot.',
          startDateTime: new Date(Date.now() - 60000).toISOString(),
          endDateTime: new Date(Date.now() + 7 * 86400000).toISOString(),
          enabled: true,
        }),
      })
    );
    expect(discRes.status).toBe(201);
    const discJson = await discRes.json();
    expect(discJson.discount.finalDiscountedPrice).toBe(9000000);
    expect(discJson.discount.totalSavings).toBe(1000000);

    // 7. Public Home Page Carousel & Property Details reflect the live discount
    const carouselRes = await publicDiscGet();
    const carouselJson = await carouselRes.json();
    expect(carouselJson.deals).toHaveLength(1);
    expect(carouselJson.deals[0].finalDiscountedPrice).toBe(9000000);

    const { NextRequest } = await import('next/server');
    const detailsRes = await propDetailsGet(
      new NextRequest(`http://localhost/api/properties/${propertyId}`),
      { params: Promise.resolve({ id: propertyId }) }
    );
    expect(detailsRes.status).toBe(200);
    const detailsJson = await detailsRes.json();
    expect(detailsJson.property.price).toBe(9000000);
    expect(detailsJson.property.activeDiscount.originalPrice).toBe(10000000);

    // 8. Customer Enquiry, Visit, Offer, and Booking
    const enqRes = await interPost(
      new Request('http://localhost/api/seller/interactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'enquiry',
          propertyId,
          customerName: 'Vikram',
          customerEmail: 'vikram@example.com',
          customerPhone: '9111122222',
          message: 'Interested in this corner plot.',
        }),
      })
    );
    expect(enqRes.status).toBe(201);

    const bkg1 = await interPost(
      new Request('http://localhost/api/seller/interactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'booking',
          propertyId,
          customerName: 'Vikram',
          customerEmail: 'vikram@example.com',
          customerPhone: '9111122222',
          bookingAmount: 100000,
        }),
      })
    );
    expect(bkg1.status).toBe(201);
    const bkg1Json = await bkg1.json();

    // Seller confirms booking
    const confirmRes = await interPatch(
      new Request('http://localhost/api/seller/interactions', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'booking',
          id: bkg1Json.booking.id,
          bookingStatus: 'Confirmed',
        }),
      })
    );
    expect(confirmRes.status).toBe(200);

    // Conflicting booking is blocked
    const bkg2 = await interPost(
      new Request('http://localhost/api/seller/interactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'booking',
          propertyId,
          customerName: 'Another Buyer',
          customerEmail: 'other@example.com',
          customerPhone: '9222233333',
          bookingAmount: 100000,
        }),
      })
    );
    expect(bkg2.status).toBe(409);

    // 9. Admin pauses discount -> removed from public carousel
    activeMockCookie = adminCookie;
    const adminPauseRes = await adminDiscPost(
      new Request('http://localhost/api/admin/discounts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: discJson.discount.id,
          action: 'pause',
          reason: 'Verification check',
        }),
      })
    );
    expect(adminPauseRes.status).toBe(200);

    const carouselAfter = await publicDiscGet();
    expect((await carouselAfter.json()).deals).toHaveLength(0);

    // Seller stats check
    activeMockCookie = sellerCookie;
    const statsRes = await sellerPropGet();
    const statsJson = await statsRes.json();
    expect(statsJson.stats.totalUploaded).toBe(1);
    expect(statsJson.stats.confirmedBookings).toBe(1);

    // Seller updates property availability
    const patchRes = await sellerPropPatch(
      new Request('http://localhost/api/seller/properties', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ propertyId, availabilityStatus: 'Sold' }),
      })
    );
    expect(patchRes.status).toBe(200);
  });
});
