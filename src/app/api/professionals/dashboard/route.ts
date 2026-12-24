import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth-server';
import {
  findProfessionalByEmailOrUsername,
  findProfessionalById,
  listProfessionalNotifications,
  listQuotationsForProfessional,
  markProfessionalNotificationsRead,
  toAdminProfessionalDTO,
  updateProfessionalProfile,
} from '@/lib/professional-store';
import { flushCloudSync, hydrateSharedFiles } from '@/lib/cloud-store';

export async function GET() {
  const session = await getSessionUser();
  if (!session || session.role !== 'professional') {
    return NextResponse.json({ error: 'Professional authentication required.' }, { status: 403 });
  }

  await hydrateSharedFiles([
    'professionals.json',
    'professional-quotations.json',
    'professional-notifications.json',
  ]);

  const record =
    findProfessionalById(session.id) || findProfessionalByEmailOrUsername(session.email);
  if (!record) {
    return NextResponse.json({ error: 'Professional account not found.' }, { status: 404 });
  }

  if (record.status !== 'Approved' || record.accountStatus !== 'Active') {
    return NextResponse.json(
      { error: `Account is currently ${record.accountStatus} (${record.status}).` },
      { status: 403 }
    );
  }

  const profile = toAdminProfessionalDTO(record);
  const quotations = listQuotationsForProfessional(record.id);
  const notifications = listProfessionalNotifications(record.id);

  return NextResponse.json({ profile, quotations, notifications });
}

export async function PATCH(req: Request) {
  const session = await getSessionUser();
  if (!session || session.role !== 'professional') {
    return NextResponse.json({ error: 'Professional authentication required.' }, { status: 403 });
  }

  await hydrateSharedFiles(['professionals.json', 'professional-notifications.json']);

  const record =
    findProfessionalById(session.id) || findProfessionalByEmailOrUsername(session.email);
  if (!record || record.status !== 'Approved' || record.accountStatus !== 'Active') {
    return NextResponse.json({ error: 'Active approved professional account required.' }, { status: 403 });
  }

  try {
    const body = (await req.json()) as Record<string, unknown>;

    if (body.markNotificationsRead) {
      markProfessionalNotificationsRead(record.id);
      return NextResponse.json({ ok: true });
    }

    const updated = updateProfessionalProfile(record.id, {
      servicesProvided: Array.isArray(body.servicesProvided)
        ? body.servicesProvided.map(String)
        : undefined,
      description: typeof body.description === 'string' ? body.description : undefined,
      availabilityStatus:
        typeof body.availabilityStatus === 'string' ? body.availabilityStatus : undefined,
      serviceLocations: Array.isArray(body.serviceLocations)
        ? body.serviceLocations.map(String)
        : undefined,
      maxCoverageDistanceKm:
        typeof body.maxCoverageDistanceKm === 'number'
          ? body.maxCoverageDistanceKm
          : undefined,
      categoryDetails:
        body.categoryDetails && typeof body.categoryDetails === 'object'
          ? (body.categoryDetails as Record<string, unknown>)
          : undefined,
      products: Array.isArray(body.products) ? body.products : undefined,
      portfolioItems: Array.isArray(body.portfolioItems) ? body.portfolioItems : undefined,
      languagesKnown: Array.isArray(body.languagesKnown)
        ? body.languagesKnown.map(String)
        : undefined,
      altPhone: typeof body.altPhone === 'string' ? body.altPhone : undefined,
      city: typeof body.city === 'string' ? body.city : undefined,
      locality: typeof body.locality === 'string' ? body.locality : undefined,
    });

    if (!updated) {
      return NextResponse.json({ error: 'Unable to update profile.' }, { status: 404 });
    }
    await flushCloudSync('professionals.json');

    return NextResponse.json({ ok: true, profile: updated });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to update profile.';
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
