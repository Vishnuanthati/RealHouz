import { NextRequest, NextResponse } from 'next/server';
import { listPublicApprovedProfessionals } from '@/lib/professional-store';
import { hasAdminPermission } from '@/lib/admin-rbac';
import {
  appendAdminActivityLog,
  createPlatformNotification,
  getAuthenticatedAdmin,
  getPlatformSettings,
  listAiUsageLogs,
  listBookingsAndTransactions,
  listBuilders,
  listLabourCategories,
  listManagedProjects,
  listMaterials,
  listPropertyVisits,
  savePlatformSettings,
  updateLabourCategory,
  upsertBookingRecord,
  upsertBuilder,
  upsertManagedProject,
  upsertMaterial,
  upsertPropertyVisit,
} from '@/lib/admin-store';
import type { AdminPermission } from '@/lib/admin-types';
import { sendAdminPlatformEmail } from '@/lib/mailer';
import { listStudioProjects } from '@/lib/project-store';

export const dynamic = 'force-dynamic';

const DOMAIN_VIEW_PERM: Record<string, AdminPermission> = {
  studio: 'studio:view',
  projects: 'projects:view',
  construction: 'construction:view',
  builders: 'builders:view',
  materials: 'materials:view',
  labour: 'labour:view',
  visits: 'visits:view',
  bookings: 'bookings:view',
};

const DOMAIN_MANAGE_PERM: Record<string, AdminPermission> = {
  studio: 'studio:manage',
  projects: 'projects:manage',
  construction: 'construction:manage',
  builders: 'builders:manage',
  materials: 'materials:manage',
  labour: 'labour:manage',
  visits: 'visits:manage',
  bookings: 'bookings:manage',
};

export async function GET(req: NextRequest) {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ error: 'Authorized administrator session required.' }, { status: 403 });
  }

  const domain = req.nextUrl.searchParams.get('domain') || 'studio';
  const reqPerm = DOMAIN_VIEW_PERM[domain];
  if (!reqPerm || !hasAdminPermission(admin, reqPerm)) {
    return NextResponse.json(
      { error: `Role ${admin.roleLabel} lacks permission (${reqPerm || domain}).` },
      { status: 403 }
    );
  }

  const settings = getPlatformSettings();

  if (domain === 'studio') {
    const designs = listStudioProjects();
    const failures = listAiUsageLogs().filter(
      (l) =>
        (l.featureId === 'architectural_design' || l.featureId === 'interior_design') &&
        (l.status === 'Failed' || l.status === 'Fallback')
    );
    return NextResponse.json({
      designs,
      studioSettings: settings.studio,
      generationDiagnostics: failures.slice(0, 30),
    });
  }

  if (domain === 'projects' || domain === 'construction') {
    return NextResponse.json({
      projects: listManagedProjects(),
      builders: listBuilders(),
    });
  }

  if (domain === 'builders') {
    const existing = listBuilders();
    const seenIds = new Set(existing.map((b) => b.id));
    const syncedPros = listPublicApprovedProfessionals()
      .filter((p) => p.category !== 'materials' && !seenIds.has(p.id))
      .map((p) => ({
        id: p.id,
        companyName: p.displayName,
        roleType:
          p.category === 'architects'
            ? ('Architect' as const)
            : ('Builder' as const),
        contactPerson: p.fullName,
        email: '',
        phone: '',
        officeLocation: `${p.locality}, ${p.city}`,
        serviceLocations: p.serviceLocations,
        experienceYears: p.yearsOfExperience || 5,
        specializations: [p.primarySubcategory, ...p.subcategories.slice(0, 3)],
        registrationDetails: p.registrationId,
        documents: [{ name: 'Verified Credentials', status: 'Verified' as const }],
        completedProjects: Number(p.categoryDetails?.completedProjects) || 0,
        ongoingProjects: 0,
        minRateSqFt: 1650,
        maxRateSqFt: 2450,
        rating: 4.8,
        complaintsCount: 0,
        status: 'Active' as const,
        verificationStatus: 'Verified' as const,
        updatedAt: new Date().toISOString(),
      }));
    return NextResponse.json({
      builders: [...syncedPros, ...existing],
    });
  }

  if (domain === 'materials') {
    return NextResponse.json({
      materials: listMaterials(),
      qualityRatesPerSqFt: settings.studio.qualityRatesPerSqFt,
      estimationParams: {
        cementBagsPerSqFt: settings.studio.cementBagsPerSqFt,
        steelKgPerSqFt: settings.studio.steelKgPerSqFt,
        bricksPerSqFt: settings.studio.bricksPerSqFt,
        defaultContingencyPct: settings.studio.defaultContingencyPct,
      },
    });
  }

  if (domain === 'labour') {
    return NextResponse.json({
      labourCategories: listLabourCategories(),
      locationMultipliers: settings.studio.locationMultipliers,
      workingDaysPerMonth: settings.studio.workingDaysPerMonth,
    });
  }

  if (domain === 'visits') {
    return NextResponse.json({
      visits: listPropertyVisits(),
    });
  }

  if (domain === 'bookings') {
    return NextResponse.json({
      bookings: listBookingsAndTransactions(),
    });
  }

  return NextResponse.json({ error: 'Unknown operational domain.' }, { status: 400 });
}

export async function POST(req: Request) {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ error: 'Authorized administrator session required.' }, { status: 403 });
  }

  const body = (await req.json().catch(() => ({}))) as {
    domain: string;
    action: string;
    payload?: any;
    reason?: string;
  };

  const reqPerm = DOMAIN_MANAGE_PERM[body.domain];
  if (!reqPerm || !hasAdminPermission(admin, reqPerm)) {
    return NextResponse.json(
      { error: `Role ${admin.roleLabel} lacks permission (${reqPerm || body.domain}).` },
      { status: 403 }
    );
  }

  const p = body.payload || {};

  if (body.domain === 'studio') {
    if (body.action === 'update_studio_config') {
      const settings = getPlatformSettings();
      const updated = savePlatformSettings(
        {
          studio: {
            ...settings.studio,
            ...p,
          },
        },
        admin,
        body.reason || 'Updated Building Studio catalog & planning parameters'
      );
      return NextResponse.json({ ok: true, studioSettings: updated.studio });
    }

    if (body.action === 'flag_design_note') {
      // Never silently mutate user personal designs; record an audited versioned advisory notification to owner
      appendAdminActivityLog({
        admin,
        action: 'Recorded Building Design Compliance Advisory',
        module: 'Building Studio Management',
        targetType: 'studio_design',
        targetId: String(p.designId || 'design'),
        targetLabel: String(p.designName || 'User Design'),
        updatedValue: { advisory: p.note },
        reason: body.reason || p.note,
      });
      createPlatformNotification(
        {
          audience: 'Selected users',
          targetEmails: p.ownerEmail ? [p.ownerEmail] : [],
          notificationType: 'Construction progress updates',
          channels: ['in_app'],
          title: `Building Studio Advisory: ${p.designName || 'Saved Design'}`,
          message: String(p.note || 'An architectural planning advisory was added to your saved concept.'),
        },
        admin
      );
      return NextResponse.json({ ok: true });
    }
  }

  if (body.domain === 'projects' || body.domain === 'construction') {
    if (body.action === 'upsert_project') {
      if (!p.name) {
        return NextResponse.json({ error: 'Project name is required.' }, { status: 400 });
      }
      const saved = upsertManagedProject(p, admin, body.reason);
      if (p.notifyUser && saved.userEmail) {
        createPlatformNotification(
          {
            audience: 'Selected users',
            targetEmails: [saved.userEmail],
            notificationType: 'Construction progress updates',
            channels: ['in_app', 'email'],
            title: `Project Update: ${saved.name}`,
            message: `Stage: ${saved.currentStage} · Verified site progress: ${saved.actualProgressPct}% (${saved.projectStatus}).`,
          },
          admin
        );
        await sendAdminPlatformEmail({
          to: saved.userEmail,
          subject: `Project Milestone Update: ${saved.name} – RealHouz`,
          title: 'Construction Progress Update',
          paragraphs: [
            `Dear ${saved.userName},`,
            `Your project "${saved.name}" is currently at stage "${saved.currentStage}" with ${saved.actualProgressPct}% verified progress (${saved.projectStatus}).`,
          ],
        });
      }
      return NextResponse.json({ ok: true, project: saved });
    }
  }

  if (body.domain === 'builders') {
    if (body.action === 'upsert_builder') {
      if (!p.companyName) {
        return NextResponse.json({ error: 'Builder company name is required.' }, { status: 400 });
      }
      const saved = upsertBuilder(p, admin, body.reason);
      return NextResponse.json({ ok: true, builder: saved });
    }
  }

  if (body.domain === 'materials') {
    if (body.action === 'upsert_material') {
      if (!p.name) {
        return NextResponse.json({ error: 'Material name is required.' }, { status: 400 });
      }
      const saved = upsertMaterial(p, admin, body.reason);
      return NextResponse.json({ ok: true, material: saved });
    }
    if (body.action === 'update_package_rates') {
      const settings = getPlatformSettings();
      const updated = savePlatformSettings(
        {
          studio: {
            ...settings.studio,
            ...(p.qualityRatesPerSqFt ? { qualityRatesPerSqFt: p.qualityRatesPerSqFt } : {}),
            ...(p.cementBagsPerSqFt !== undefined ? { cementBagsPerSqFt: Number(p.cementBagsPerSqFt) } : {}),
            ...(p.steelKgPerSqFt !== undefined ? { steelKgPerSqFt: Number(p.steelKgPerSqFt) } : {}),
            ...(p.bricksPerSqFt !== undefined ? { bricksPerSqFt: Number(p.bricksPerSqFt) } : {}),
            ...(p.defaultContingencyPct !== undefined ? { defaultContingencyPct: Number(p.defaultContingencyPct) } : {}),
          },
        },
        admin,
        body.reason || 'Updated material package & estimation rates'
      );
      return NextResponse.json({ ok: true, studioSettings: updated.studio });
    }
  }

  if (body.domain === 'labour') {
    if (body.action === 'update_labour' && p.id) {
      const updated = updateLabourCategory(p.id, p, admin, body.reason);
      if (!updated) return NextResponse.json({ error: 'Labour category not found.' }, { status: 404 });
      return NextResponse.json({ ok: true, labour: updated });
    }
    if (body.action === 'update_location_multipliers') {
      const settings = getPlatformSettings();
      const updated = savePlatformSettings(
        {
          studio: {
            ...settings.studio,
            ...(p.locationMultipliers ? { locationMultipliers: p.locationMultipliers } : {}),
            ...(p.workingDaysPerMonth ? { workingDaysPerMonth: Number(p.workingDaysPerMonth) } : {}),
          },
        },
        admin,
        body.reason || 'Updated location-based labour multipliers'
      );
      return NextResponse.json({ ok: true, studioSettings: updated.studio });
    }
  }

  if (body.domain === 'visits') {
    if (body.action === 'upsert_visit') {
      const saved = upsertPropertyVisit(p, admin);
      if (p.notifyParties && saved.userEmail) {
        createPlatformNotification(
          {
            audience: 'Selected users',
            targetEmails: [saved.userEmail],
            notificationType: 'Property visit reminders',
            channels: ['in_app', 'email'],
            title: `Site Visit ${saved.status}: ${saved.propertyName}`,
            message: `${saved.visitType} visit scheduled for ${saved.scheduledDate} at ${saved.scheduledTime}.`,
          },
          admin
        );
        await sendAdminPlatformEmail({
          to: saved.userEmail,
          subject: `Site Visit ${saved.status}: ${saved.propertyName} – RealHouz`,
          title: `Property Visit ${saved.status}`,
          paragraphs: [
            `Dear ${saved.userName},`,
            `Your ${saved.visitType.toLowerCase()} site visit for "${saved.propertyName}" is ${saved.status.toLowerCase()} for ${saved.scheduledDate} at ${saved.scheduledTime}.`,
          ],
        });
      }
      return NextResponse.json({ ok: true, visit: saved });
    }
  }

  if (body.domain === 'bookings') {
    if (body.action === 'initiate_refund' && !hasAdminPermission(admin, 'bookings:refund')) {
      return NextResponse.json({ error: 'Authorized refund permission required.' }, { status: 403 });
    }
    if (body.action === 'upsert_booking' || body.action === 'initiate_refund') {
      const saved = upsertBookingRecord(
        body.action === 'initiate_refund'
          ? { ...p, refundStatus: p.refundStatus || 'Processed', paymentStatus: 'Refunded' }
          : p,
        admin,
        body.reason
      );
      return NextResponse.json({ ok: true, booking: saved });
    }
  }

  return NextResponse.json({ error: 'Unsupported operational action.' }, { status: 400 });
}
