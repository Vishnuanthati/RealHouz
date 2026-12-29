import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth-server';
import {
  createAdminOrSellerProperty,
  getAdminCustomProperties,
} from '@/lib/admin-store';
import type { AdminPropertyRecord } from '@/lib/admin-types';
import {
  createSellerNotification,
  getActiveDiscountForProperty,
  getPropertyExtras,
  getPropertyExtrasMap,
  listAllDiscounts,
  listSellerBookings,
  listSellerEnquiries,
  listSellerOffers,
  listSellerVisits,
  savePropertyMediaFile,
  savePropertyPrivateDoc,
  upsertPropertyExtras,
  type PropertyModificationEntry,
  type SellerPropertyMediaItem,
} from '@/lib/seller-ecosystem-store';
import { findSellerByEmail } from '@/lib/seller-store';
import { assignAgentToProperty } from '@/lib/agents/property-agent';

export const dynamic = 'force-dynamic';

const ALLOWED_IMAGE_MIME = new Set(['image/png', 'image/jpeg', 'image/jpg', 'image/webp']);
const ALLOWED_VIDEO_MIME = new Set(['video/mp4', 'video/webm', 'video/quicktime']);
const ALLOWED_DOC_MIME = new Set(['application/pdf', 'image/png', 'image/jpeg', 'image/jpg']);
const MAX_MEDIA_BYTES = 50 * 1024 * 1024;
const MAX_DOC_BYTES = 10 * 1024 * 1024;

function readAdminCustomPropertiesFile(): AdminPropertyRecord[] {
  return getAdminCustomProperties();
}

function writeAdminCustomPropertiesFile(records: AdminPropertyRecord[]) {
  const p = path.join(process.cwd(), '.data', 'admin-properties.json');
  fs.mkdirSync(path.dirname(p), { recursive: true });
  const tmp = `${p}.${crypto.randomUUID()}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(records, null, 2), 'utf8');
  fs.renameSync(tmp, p);
}

async function requireApprovedSeller() {
  const session = await getSessionUser();
  if (!session || (session.role !== 'seller' && session.role !== 'admin')) {
    return { ok: false as const, status: 403, error: 'Approved seller authentication required.' };
  }
  if (session.role === 'seller') {
    const seller = findSellerByEmail(session.email);
    if (
      !seller ||
      seller.status !== 'Accepted' ||
      seller.accountStatus === 'Suspended' ||
      seller.accountStatus === 'Blocked' ||
      seller.accountStatus === 'Deactivated'
    ) {
      return { ok: false as const, status: 403, error: 'Your seller account is not active.' };
    }
    return { ok: true as const, session, seller };
  }
  return { ok: true as const, session, seller: null };
}

export async function GET() {
  const auth = await requireApprovedSeller();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const email = auth.session.email.trim().toLowerCase();
  const allCustom = getAdminCustomProperties();
  const sellerProps =
    auth.session.role === 'admin'
      ? allCustom
      : allCustom.filter((p) => p.sellerEmail.trim().toLowerCase() === email);

  const extrasMap = getPropertyExtrasMap();
  const discounts = listAllDiscounts().filter((d) =>
    auth.session.role === 'admin' ? true : d.sellerEmail.trim().toLowerCase() === email
  );
  const enquiries = listSellerEnquiries(auth.session.role === 'admin' ? undefined : email);
  const visits = listSellerVisits(auth.session.role === 'admin' ? undefined : email);
  const offers = listSellerOffers(auth.session.role === 'admin' ? undefined : email);
  const bookings = listSellerBookings(auth.session.role === 'admin' ? undefined : email);

  const enriched = sellerProps.map((prop) => {
    const extras = extrasMap[prop.id] ?? null;
    const activeDiscount = getActiveDiscountForProperty(prop.id);
    const propEnquiries = enquiries.filter((e) => e.propertyId === prop.id).length;
    const propVisits = visits.filter((v) => v.propertyId === prop.id).length;
    return {
      ...prop,
      extras,
      activeDiscount,
      liveEnquiriesCount: Math.max(prop.enquiriesCount || 0, propEnquiries),
      liveVisitsCount: propVisits,
      liveViewsCount: Math.max(prop.viewsCount || 0, extras?.analytics?.views || 0),
      liveShortlistedCount: Math.max(prop.shortlistedCount || 0, extras?.analytics?.shortlisted || 0),
    };
  });

  const stats = {
    totalUploaded: enriched.length,
    totalPlots: enriched.filter((p) => p.kind === 'plot').length,
    totalVillas: enriched.filter((p) => p.kind === 'villa').length,
    published: enriched.filter((p) => p.publicationStatus === 'Published').length,
    pendingApprovals: enriched.filter((p) => p.publicationStatus === 'Pending Review').length,
    rejected: enriched.filter((p) => p.publicationStatus === 'Rejected').length,
    drafts: enriched.filter((p) => p.publicationStatus === 'Draft').length,
    available: enriched.filter((p) => p.availabilityStatus === 'Available').length,
    sold: enriched.filter((p) => p.availabilityStatus === 'Sold' || p.availabilityStatus === 'Rented').length,
    activeDiscounts: discounts.filter((d) => d.status === 'Active').length,
    upcomingDiscounts: discounts.filter((d) => d.status === 'Scheduled').length,
    expiredDiscounts: discounts.filter((d) => d.status === 'Expired').length,
    totalViews: enriched.reduce((sum, p) => sum + p.liveViewsCount, 0),
    totalShortlisted: enriched.reduce((sum, p) => sum + p.liveShortlistedCount, 0),
    totalEnquiries: enquiries.length,
    scheduledVisits: visits.filter((v) => v.status === 'Pending' || v.status === 'Accepted' || v.status === 'Rescheduled').length,
    offersReceived: offers.length,
    confirmedBookings: bookings.filter((b) => b.bookingStatus === 'Confirmed').length,
  };

  return NextResponse.json({
    properties: enriched,
    stats,
    sellerProfile: auth.seller
      ? {
          id: auth.seller.id,
          name: auth.seller.name,
          username: auth.seller.username,
          email: auth.seller.email,
          phone: auth.seller.phone,
          location: auth.seller.location,
          verified: auth.seller.status === 'Accepted',
        }
      : {
          id: auth.session.id,
          name: auth.session.name,
          email: auth.session.email,
          phone: '',
          location: 'Hyderabad',
          verified: true,
        },
  });
}

export async function POST(req: Request) {
  const auth = await requireApprovedSeller();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const contentType = req.headers.get('content-type') || '';

    if (contentType.includes('application/json')) {
      const body = (await req.json()) as Record<string, any>;

      if (body.action === 'duplicate' && typeof body.propertyId === 'string') {
        const all = readAdminCustomPropertiesFile();
        const source = all.find((p) => p.id === body.propertyId);
        if (!source) {
          return NextResponse.json({ error: 'Source property not found.' }, { status: 404 });
        }
        if (
          auth.session.role !== 'admin' &&
          source.sellerEmail.toLowerCase() !== auth.session.email.toLowerCase()
        ) {
          return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 });
        }

        const duplicated = createAdminOrSellerProperty({
          name: `${source.name} (Copy)`,
          category: source.category,
          kind: source.kind,
          purpose: source.purpose,
          sellerId: auth.session.id,
          sellerName: auth.session.name,
          sellerEmail: auth.session.email,
          locality: source.locality,
          district: source.district,
          price: source.price,
          plotAreaSqFt: source.plotAreaSqFt,
          builtUpAreaSqFt: source.builtUpAreaSqFt,
          widthFt: source.widthFt,
          depthFt: source.depthFt,
          facing: source.facing,
          roadWidthFt: source.roadWidthFt,
          floors: source.floors,
          bedrooms: source.bedrooms,
          bathrooms: source.bathrooms,
          amenities: source.amenities,
          description: source.description,
          images: source.images,
          approvalAuthority: source.approvalAuthority,
          reraRegistered: source.reraRegistered,
          reraNumber: source.reraNumber,
          submittedBySeller: false,
        });

        // Set publicationStatus to Draft
        const updatedAll = readAdminCustomPropertiesFile().map((p) =>
          p.id === duplicated.id ? { ...p, publicationStatus: 'Draft' as const } : p
        );
        writeAdminCustomPropertiesFile(updatedAll);

        const srcExtras = getPropertyExtras(source.id);
        if (srcExtras) {
          upsertPropertyExtras(duplicated.id, auth.session.email, {
            isDraft: true,
            commonInfo: srcExtras.commonInfo,
            specs: srcExtras.specs,
            amenities: srcExtras.amenities,
            pricing: srcExtras.pricing,
          });
        }
        return NextResponse.json({ ok: true, propertyId: duplicated.id }, { status: 201 });
      }

      return NextResponse.json({ error: 'Unsupported JSON action.' }, { status: 400 });
    }

    const form = await req.formData();
    const rawPayload = form.get('payload');
    if (typeof rawPayload !== 'string') {
      return NextResponse.json({ error: 'Missing property payload.' }, { status: 400 });
    }

    const payload = JSON.parse(rawPayload) as Record<string, any>;
    const isDraft = Boolean(payload.isDraft);
    const kind = payload.kind === 'villa' ? 'villa' : 'plot';
    const title = String(payload.title || '').trim();
    const description = String(payload.description || '').trim();
    const locality = String(payload.locality || '').trim();
    const district = String(payload.district || 'Hyderabad').trim();
    const price = Number(payload.price || 0);
    const plotAreaSqFt = Number(payload.plotAreaSqFt || 1200);

    if (!title || !locality || (!isDraft && (!description || price <= 0))) {
      return NextResponse.json(
        { error: 'Property title, locality, description, and valid price are required.' },
        { status: 400 }
      );
    }

    const created = createAdminOrSellerProperty({
      name: title,
      category: kind === 'villa' ? 'Villa' : 'Residential Plot',
      kind,
      purpose: payload.listingType === 'Rent' ? 'Rent' : 'Buy',
      sellerId: auth.session.id,
      sellerName: String(payload.sellerName || auth.session.name),
      sellerEmail: auth.session.email,
      locality,
      district,
      price: Math.max(0, price),
      plotAreaSqFt: Math.max(100, plotAreaSqFt),
      builtUpAreaSqFt: payload.builtUpAreaSqFt ? Number(payload.builtUpAreaSqFt) : undefined,
      widthFt: payload.widthFt ? Number(payload.widthFt) : 40,
      depthFt: payload.depthFt ? Number(payload.depthFt) : 50,
      facing: String(payload.facing || 'East'),
      roadWidthFt: payload.roadWidthFt ? Number(payload.roadWidthFt) : 40,
      floors: payload.floors ? Number(payload.floors) : undefined,
      bedrooms: payload.bedrooms ? Number(payload.bedrooms) : undefined,
      bathrooms: payload.bathrooms ? Number(payload.bathrooms) : undefined,
      amenities: Array.isArray(payload.amenities) ? payload.amenities.map(String) : [],
      description: description || 'Draft property listing.',
      approvalAuthority: String(payload.approvalAuthority || 'HMDA'),
      reraRegistered: Boolean(payload.reraRegistered),
      reraNumber: payload.reraNumber ? String(payload.reraNumber) : undefined,
      submittedBySeller: !isDraft,
    });

    const assignedAgentId = payload.assignedAgentId ? String(payload.assignedAgentId).trim() : '';
    if (assignedAgentId) {
      const updatedWithAgent = readAdminCustomPropertiesFile().map((p) =>
        p.id === created.id ? { ...p, assignedAgentId } : p,
      );
      writeAdminCustomPropertiesFile(updatedWithAgent);
      await assignAgentToProperty(created.id, assignedAgentId).catch(() => {});
    }

    // Save uploaded images & videos
    const media: SellerPropertyMediaItem[] = [];
    let orderIdx = 0;
    for (const [key, val] of form.entries()) {
      if (!(val instanceof File) || val.size === 0) continue;
      if (key.startsWith('image_')) {
        if (!ALLOWED_IMAGE_MIME.has(val.type) || val.size > MAX_MEDIA_BYTES) {
          return NextResponse.json(
            { error: `Image ${val.name} must be JPG, PNG, or WEBP under 50 MB.` },
            { status: 400 }
          );
        }
        const tag = key.replace(/^image_/, '');
        const saved = await savePropertyMediaFile(
          created.id,
          val,
          'image',
          tag,
          orderIdx,
          orderIdx === 0
        );
        media.push(saved);
        orderIdx++;
      } else if (key.startsWith('video_')) {
        if (!ALLOWED_VIDEO_MIME.has(val.type) || val.size > MAX_MEDIA_BYTES) {
          return NextResponse.json(
            { error: `Video ${val.name} must be MP4, WEBM, or MOV under 50 MB.` },
            { status: 400 }
          );
        }
        const tag = key.replace(/^video_/, '');
        const saved = await savePropertyMediaFile(created.id, val, 'video', tag, orderIdx, false);
        media.push(saved);
        orderIdx++;
      }
    }

    // Save private documents
    const docs: Record<string, any> = {};
    for (const [key, val] of form.entries()) {
      if (key.startsWith('doc_') && val instanceof File && val.size > 0) {
        if (!ALLOWED_DOC_MIME.has(val.type) || val.size > MAX_DOC_BYTES) {
          return NextResponse.json(
            { error: `Document ${val.name} must be PDF, JPG, or PNG under 10 MB.` },
            { status: 400 }
          );
        }
        const docKey = key.replace(/^doc_/, '');
        docs[docKey] = await savePropertyPrivateDoc(created.id, docKey, docKey, val);
      }
    }

    // Update AdminPropertyRecord images & draft status
    const imageUrls = media.filter((m) => m.kind === 'image').map((m) => m.url);
    const allProps = readAdminCustomPropertiesFile().map((p) =>
      p.id === created.id
        ? {
            ...p,
            images: imageUrls.length > 0 ? imageUrls : p.images,
            publicationStatus: isDraft ? ('Draft' as const) : ('Pending Review' as const),
          }
        : p
    );
    writeAdminCustomPropertiesFile(allProps);

    upsertPropertyExtras(created.id, auth.session.email, {
      isDraft,
      publishContactDetails: Boolean(payload.publishContactDetails ?? true),
      commonInfo: payload.commonInfo || {},
      specs: payload.specs || {},
      amenities: Array.isArray(payload.amenities) ? payload.amenities : [],
      pricing: payload.pricing || {},
      media,
      documents: docs,
      modificationHistory: [
        {
          id: `mod-${crypto.randomUUID().slice(0, 8)}`,
          field: 'Listing Created',
          previousValue: '—',
          updatedValue: isDraft ? 'Saved as Draft' : 'Submitted for Admin Approval',
          modifiedBy: auth.session.name,
          modifiedAt: new Date().toISOString(),
          approvalStatus: isDraft ? 'Applied Immediately' : 'Pending Re-verification',
        },
      ],
    });

    createSellerNotification({
      sellerEmail: auth.session.email,
      title: isDraft ? 'Property Saved as Draft' : 'Property Submitted for Approval',
      message: `${created.name} (${created.id}) has been ${
        isDraft ? 'saved to Draft Properties' : 'submitted to Admin for verification'
      }.`,
      type: 'property',
    });

    return NextResponse.json(
      {
        ok: true,
        property: { ...created, images: imageUrls.length ? imageUrls : created.images },
        message: isDraft
          ? 'Property saved as draft.'
          : 'Property submitted for administrator approval.',
      },
      { status: 201 }
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to save property.';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const auth = await requireApprovedSeller();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  try {
    const body = (await req.json()) as Record<string, any>;
    const all = readAdminCustomPropertiesFile();

    // Bulk action
    if (Array.isArray(body.bulkIds) && body.bulkAction) {
      const ids = new Set<string>(body.bulkIds.map(String));
      const now = new Date().toISOString();
      const next = all.map((p) => {
        if (!ids.has(p.id)) return p;
        if (
          auth.session.role !== 'admin' &&
          p.sellerEmail.toLowerCase() !== auth.session.email.toLowerCase()
        ) {
          return p;
        }
        if (body.bulkAction === 'archive') {
          return { ...p, publicationStatus: 'Archived' as const, updatedAt: now };
        }
        if (body.bulkAction === 'available') {
          return { ...p, availabilityStatus: 'Available' as const, updatedAt: now };
        }
        if (body.bulkAction === 'reserved') {
          return { ...p, availabilityStatus: 'Reserved' as const, updatedAt: now };
        }
        return p;
      });
      writeAdminCustomPropertiesFile(next);
      return NextResponse.json({ ok: true });
    }

    const propertyId = String(body.propertyId || '');
    const idx = all.findIndex((p) => p.id === propertyId);
    if (idx < 0) {
      return NextResponse.json({ error: 'Property not found.' }, { status: 404 });
    }

    const existing = all[idx];
    if (
      auth.session.role !== 'admin' &&
      existing.sellerEmail.toLowerCase() !== auth.session.email.toLowerCase()
    ) {
      return NextResponse.json({ error: 'You can only modify your own properties.' }, { status: 403 });
    }

    const now = new Date().toISOString();
    const mods: PropertyModificationEntry[] = [];
    const requiresReverify = Boolean(body.sensitiveDocsChanged);

    const nextPrice = body.price !== undefined ? Number(body.price) : existing.price;
    if (body.price !== undefined && nextPrice !== existing.price) {
      mods.push({
        id: `mod-${crypto.randomUUID().slice(0, 8)}`,
        field: 'Price',
        previousValue: `₹${existing.price.toLocaleString('en-IN')}`,
        updatedValue: `₹${nextPrice.toLocaleString('en-IN')}`,
        modifiedBy: auth.session.name,
        modifiedAt: now,
        approvalStatus: 'Applied Immediately',
      });
    }

    if (body.availabilityStatus && body.availabilityStatus !== existing.availabilityStatus) {
      mods.push({
        id: `mod-${crypto.randomUUID().slice(0, 8)}`,
        field: 'Availability',
        previousValue: existing.availabilityStatus,
        updatedValue: String(body.availabilityStatus),
        modifiedBy: auth.session.name,
        modifiedAt: now,
        approvalStatus: 'Applied Immediately',
      });
    }

    if (body.name && body.name !== existing.name) {
      mods.push({
        id: `mod-${crypto.randomUUID().slice(0, 8)}`,
        field: 'Title',
        previousValue: existing.name,
        updatedValue: String(body.name),
        modifiedBy: auth.session.name,
        modifiedAt: now,
        approvalStatus: 'Applied Immediately',
      });
    }

    const updated: AdminPropertyRecord = {
      ...existing,
      ...(body.name !== undefined ? { name: String(body.name).trim() } : {}),
      ...(body.description !== undefined ? { description: String(body.description).trim() } : {}),
      ...(body.locality !== undefined ? { locality: String(body.locality).trim() } : {}),
      ...(body.district !== undefined ? { district: String(body.district).trim() } : {}),
      ...(body.price !== undefined
        ? {
            price: nextPrice,
            pricePerSqFt: Math.round(
              nextPrice / Math.max(1, existing.builtUpAreaSqFt || existing.plotAreaSqFt)
            ),
          }
        : {}),
      ...(body.availabilityStatus !== undefined
        ? { availabilityStatus: body.availabilityStatus }
        : {}),
      ...(body.amenities !== undefined ? { amenities: body.amenities } : {}),
      ...(body.assignedAgentId !== undefined
        ? { assignedAgentId: body.assignedAgentId ? String(body.assignedAgentId).trim() : undefined }
        : {}),
      ...(body.publicationStatus !== undefined
        ? { publicationStatus: body.publicationStatus }
        : requiresReverify
          ? { publicationStatus: 'Pending Review' }
          : {}),
      updatedAt: now,
    };

    all[idx] = updated;
    writeAdminCustomPropertiesFile(all);

    if (body.assignedAgentId !== undefined) {
      const nextAgent = body.assignedAgentId ? String(body.assignedAgentId).trim() : null;
      await assignAgentToProperty(propertyId, nextAgent).catch(() => {});
    }

    const prevExtras = getPropertyExtras(propertyId);
    upsertPropertyExtras(propertyId, auth.session.email, {
      ...(body.commonInfo ? { commonInfo: body.commonInfo } : {}),
      ...(body.specs ? { specs: body.specs } : {}),
      ...(body.pricing ? { pricing: body.pricing } : {}),
      ...(body.media ? { media: body.media } : {}),
      ...(body.isDraft !== undefined ? { isDraft: Boolean(body.isDraft) } : {}),
      modificationHistory: [...mods, ...(prevExtras?.modificationHistory || [])],
    });

    createSellerNotification({
      sellerEmail: auth.session.email,
      title: 'Property Updated',
      message: `${updated.name} (${updated.id}) was updated and synchronized.`,
      type: 'property',
    });

    return NextResponse.json({ ok: true, property: updated });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to update property.';
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  const auth = await requireApprovedSeller();
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const propertyId = req.nextUrl.searchParams.get('id') || '';
  const all = readAdminCustomPropertiesFile();
  const target = all.find((p) => p.id === propertyId);
  if (!target) {
    return NextResponse.json({ error: 'Property not found.' }, { status: 404 });
  }
  if (
    auth.session.role !== 'admin' &&
    target.sellerEmail.toLowerCase() !== auth.session.email.toLowerCase()
  ) {
    return NextResponse.json({ error: 'Unauthorized.' }, { status: 403 });
  }

  const next = all.filter((p) => p.id !== propertyId);
  writeAdminCustomPropertiesFile(next);
  return NextResponse.json({ ok: true });
}
