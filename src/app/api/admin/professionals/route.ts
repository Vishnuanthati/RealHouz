import { NextResponse } from 'next/server';
import { z } from 'zod';
import { hasAdminPermission } from '@/lib/admin-rbac';
import { appendAdminActivityLog, getAuthenticatedAdmin } from '@/lib/admin-store';
import {
  sendProfessionalAdditionalDocsEmail,
  sendProfessionalApprovalEmail,
  sendProfessionalRejectionEmail,
} from '@/lib/mailer';
import { getCategoryDef, type ProfessionalDocReviewStatus } from '@/lib/professional-catalog';
import {
  findProfessionalById,
  getProfessionalStatistics,
  listAllProfessionalsForAdmin,
  reviewProfessionalRegistration,
  updateProfessionalDocVerification,
  updateProfessionalEmailNotification,
} from '@/lib/professional-store';

const actionSchema = z.object({
  id: z.string().min(1),
  action: z
    .enum([
      'Approve',
      'Reject',
      'Under Review',
      'Request Additional Documents',
      'Request Corrections',
      'Suspend',
      'Block',
      'Reactivate',
      'Add Note',
    ])
    .optional(),
  reason: z.string().trim().max(1000).optional(),
  requestedCorrections: z.string().trim().max(1000).optional(),
  verificationNotes: z.string().trim().max(2000).optional(),
  docReview: z
    .object({
      docKey: z.string().min(1),
      status: z.enum(['Pending', 'Reviewed', 'Verified', 'Invalid', 'Replacement Requested']),
      notes: z.string().trim().max(600).optional(),
    })
    .optional(),
});

export async function GET() {
  const admin = await getAuthenticatedAdmin();
  if (!admin || !hasAdminPermission(admin, 'sellers:view')) {
    return NextResponse.json({ error: 'Authorized administrator required.' }, { status: 403 });
  }

  const professionals = listAllProfessionalsForAdmin();
  const stats = getProfessionalStatistics();
  return NextResponse.json({ professionals, stats });
}

export async function POST(req: Request) {
  const admin = await getAuthenticatedAdmin();
  if (!admin || !hasAdminPermission(admin, 'sellers:approve')) {
    return NextResponse.json({ error: 'Authorized verification administrator required.' }, { status: 403 });
  }

  try {
    const parsed = actionSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json({ error: 'Invalid review payload.' }, { status: 400 });
    }

    const { id, action, reason, requestedCorrections, verificationNotes, docReview } = parsed.data;
    const existing = findProfessionalById(id);
    if (!existing) {
      return NextResponse.json({ error: 'Professional registration not found.' }, { status: 404 });
    }

    if (docReview) {
      const updated = updateProfessionalDocVerification(existing.id, docReview.docKey, {
        status: docReview.status as ProfessionalDocReviewStatus,
        notes: docReview.notes,
        reviewedBy: admin.fullName,
        reviewedAt: new Date().toISOString(),
      });
      appendAdminActivityLog({
        admin,
        action: `Professional Document (${docReview.docKey}) -> ${docReview.status}`,
        module: 'BuildConnect Professionals',
        targetType: 'professional_document',
        targetId: `${existing.id}:${docReview.docKey}`,
        targetLabel: `${existing.fullName} · ${docReview.docKey}`,
        reason: docReview.notes,
      });
      return NextResponse.json({ ok: true, professional: updated });
    }

    if (!action) {
      return NextResponse.json({ error: 'Specify an administrative action.' }, { status: 400 });
    }

    if (action === 'Reject' && !reason?.trim()) {
      return NextResponse.json({ error: 'Enter a rejection reason.' }, { status: 400 });
    }

    if (
      (action === 'Request Additional Documents' || action === 'Request Corrections') &&
      !requestedCorrections?.trim() &&
      !reason?.trim()
    ) {
      return NextResponse.json(
        { error: 'Specify the required documents or information corrections.' },
        { status: 400 }
      );
    }

    const updated = reviewProfessionalRegistration({
      id: existing.id,
      action,
      adminName: admin.fullName,
      adminEmail: admin.email,
      reason,
      requestedCorrections,
      verificationNotes,
    });

    if (!updated) {
      return NextResponse.json({ error: 'Unable to update professional registration.' }, { status: 500 });
    }

    const catDef = getCategoryDef(existing.category);
    if (action === 'Approve') {
      const emailMeta = await sendProfessionalApprovalEmail({
        to: existing.email,
        professionalName: existing.fullName,
        categoryLabel: catDef.label,
        specialization: existing.primarySubcategory,
      });
      updateProfessionalEmailNotification(existing.id, emailMeta);
    } else if (action === 'Reject') {
      const emailMeta = await sendProfessionalRejectionEmail({
        to: existing.email,
        professionalName: existing.fullName,
        reason: reason!,
      });
      updateProfessionalEmailNotification(existing.id, emailMeta);
    } else if (action === 'Request Additional Documents' || action === 'Request Corrections') {
      const emailMeta = await sendProfessionalAdditionalDocsEmail({
        to: existing.email,
        professionalName: existing.fullName,
        requiredInfo: requestedCorrections || reason || 'Additional documents required.',
        registrationId: existing.registrationId,
      });
      updateProfessionalEmailNotification(existing.id, emailMeta);
    }

    appendAdminActivityLog({
      admin,
      action: `BuildConnect Professional -> ${action}`,
      module: 'BuildConnect Professionals',
      targetType: 'professional',
      targetId: existing.id,
      targetLabel: `${existing.fullName} (${existing.registrationId})`,
      reason: reason || requestedCorrections || verificationNotes,
    });

    return NextResponse.json({
      ok: true,
      professional: updated,
      stats: getProfessionalStatistics(),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to process action.';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
