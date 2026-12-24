import { NextResponse } from 'next/server';
import { z } from 'zod';
import { hasAdminPermission } from '@/lib/admin-rbac';
import { appendAdminActivityLog, getAuthenticatedAdmin } from '@/lib/admin-store';
import { flushCloudSync, hydrateSharedFiles } from '@/lib/cloud-store';
import { listEmailDeliveryLogs, retryEmailDelivery, sendAndLogEmail } from '@/lib/email-log-store';
import {
  buildProfessionalAdditionalDocsEmailContent,
  buildProfessionalApprovalEmailContent,
  buildProfessionalCorrectionsEmailContent,
  buildProfessionalRejectionEmailContent,
} from '@/lib/mailer';
import { getCategoryDef, type ProfessionalDocReviewStatus } from '@/lib/professional-catalog';
import {
  findProfessionalById,
  getProfessionalStatistics,
  listAllProfessionalsForAdmin,
  reviewProfessionalRegistration,
  toAdminProfessionalDTO,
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
      'Retry Email',
    ])
    .optional(),
  reason: z.string().trim().max(1000).optional(),
  requestedCorrections: z.string().trim().max(1500).optional(),
  verificationNotes: z.string().trim().max(2000).optional(),
  documentsRequired: z.array(z.string().trim().max(200)).optional(),
  correctionCategory: z.string().trim().max(200).optional(),
  fieldsRequiringCorrection: z.array(z.string().trim().max(200)).optional(),
  instructions: z.string().trim().max(1500).optional(),
  deadline: z.string().trim().max(80).optional(),
  emailLogId: z.string().trim().max(120).optional(),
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

  await hydrateSharedFiles(['professionals.json', 'email-delivery-logs.json']);
  const professionals = listAllProfessionalsForAdmin();
  const stats = getProfessionalStatistics();
  const emailLogs = listEmailDeliveryLogs();
  return NextResponse.json({ professionals, stats, emailLogs });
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

    const {
      id,
      action,
      reason,
      requestedCorrections,
      verificationNotes,
      documentsRequired,
      correctionCategory,
      fieldsRequiringCorrection,
      instructions,
      deadline,
      emailLogId,
      docReview,
    } = parsed.data;
    await hydrateSharedFiles(['professionals.json']);
    const existing = findProfessionalById(id);
    if (!existing) {
      return NextResponse.json({ error: 'Professional registration not found.' }, { status: 404 });
    }

    if (action === 'Retry Email') {
      const targetLogId = emailLogId || existing.emailNotification?.logId;
      if (!targetLogId) {
        return NextResponse.json({ error: 'No failed email log found to retry.' }, { status: 400 });
      }
      const retried = await retryEmailDelivery(targetLogId);
      if (!retried) {
        return NextResponse.json({ error: 'Email delivery log record not found.' }, { status: 404 });
      }
      updateProfessionalEmailNotification(existing.id, retried.meta);
      const refreshed = findProfessionalById(existing.id);
      appendAdminActivityLog({
        admin,
        action: `Retry Email (${retried.log.status})`,
        module: 'BuildConnect Professionals',
        targetType: 'professional_email',
        targetId: retried.log.id,
        targetLabel: `${existing.fullName} (${existing.email})`,
        reason: retried.meta.error || retried.meta.messageId,
      });
      return NextResponse.json({
        ok: true,
        professional: refreshed ? toAdminProfessionalDTO(refreshed) : undefined,
        emailNotification: retried.meta,
        emailLog: retried.log,
        stats: getProfessionalStatistics(),
      });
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

    const combinedSummary = [
      documentsRequired?.length ? `Documents: ${documentsRequired.join(', ')}` : '',
      correctionCategory ? `Category: ${correctionCategory}` : '',
      fieldsRequiringCorrection?.length ? `Fields: ${fieldsRequiringCorrection.join(', ')}` : '',
      reason?.trim() ? `Reason: ${reason.trim()}` : '',
      instructions?.trim() ? `Instructions: ${instructions.trim()}` : '',
      deadline?.trim() ? `Deadline: ${deadline.trim()}` : '',
      requestedCorrections?.trim() || '',
    ]
      .filter(Boolean)
      .join(' | ');

    if (
      (action === 'Request Additional Documents' || action === 'Request Corrections') &&
      !combinedSummary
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
      requestedCorrections: combinedSummary || requestedCorrections,
      verificationNotes,
    });

    if (!updated) {
      return NextResponse.json({ error: 'Unable to update professional registration.' }, { status: 500 });
    }

    const catDef = getCategoryDef(existing.category);
    let emailNotification = existing.emailNotification;
    let emailLog = undefined;
    let deduplicated = false;

    if (action === 'Approve') {
      const content = buildProfessionalApprovalEmailContent({
        professionalName: existing.fullName,
        categoryLabel: catDef.label,
        specialization: existing.primarySubcategory,
        registrationId: existing.registrationId,
      });
      const res = await sendAndLogEmail({
        to: existing.email,
        subject: content.subject,
        text: content.text,
        html: content.html,
        template: 'professional_approved',
        relatedProfessionalId: existing.id,
        relatedRegistrationId: existing.registrationId,
        relatedAdminAction: 'Approve',
        idempotencyKey: `pro:${existing.id}:Approve`,
      });
      emailNotification = res.meta;
      emailLog = res.log;
      deduplicated = Boolean(res.deduplicated);
      updateProfessionalEmailNotification(existing.id, res.meta);
    } else if (action === 'Reject') {
      const content = buildProfessionalRejectionEmailContent({
        professionalName: existing.fullName,
        reason: reason!,
        registrationId: existing.registrationId,
      });
      const res = await sendAndLogEmail({
        to: existing.email,
        subject: content.subject,
        text: content.text,
        html: content.html,
        template: 'professional_rejected',
        relatedProfessionalId: existing.id,
        relatedRegistrationId: existing.registrationId,
        relatedAdminAction: 'Reject',
        idempotencyKey: `pro:${existing.id}:Reject:${reason!.slice(0, 40)}`,
      });
      emailNotification = res.meta;
      emailLog = res.log;
      deduplicated = Boolean(res.deduplicated);
      updateProfessionalEmailNotification(existing.id, res.meta);
    } else if (action === 'Request Additional Documents') {
      const content = buildProfessionalAdditionalDocsEmailContent({
        professionalName: existing.fullName,
        requiredInfo: combinedSummary || requestedCorrections || reason || 'Additional documents required.',
        registrationId: existing.registrationId,
        documentsRequired,
        reason,
        instructions,
        deadline,
      });
      const res = await sendAndLogEmail({
        to: existing.email,
        subject: content.subject,
        text: content.text,
        html: content.html,
        template: 'professional_additional_docs',
        relatedProfessionalId: existing.id,
        relatedRegistrationId: existing.registrationId,
        relatedAdminAction: 'Request Additional Documents',
        idempotencyKey: `pro:${existing.id}:AddDocs:${combinedSummary.slice(0, 40)}`,
      });
      emailNotification = res.meta;
      emailLog = res.log;
      deduplicated = Boolean(res.deduplicated);
      updateProfessionalEmailNotification(existing.id, res.meta);
    } else if (action === 'Request Corrections') {
      const content = buildProfessionalCorrectionsEmailContent({
        professionalName: existing.fullName,
        registrationId: existing.registrationId,
        correctionCategory,
        fieldsRequiringCorrection,
        reason: reason || requestedCorrections || 'Please review and correct your registration details.',
        instructions,
        deadline,
      });
      const res = await sendAndLogEmail({
        to: existing.email,
        subject: content.subject,
        text: content.text,
        html: content.html,
        template: 'professional_corrections',
        relatedProfessionalId: existing.id,
        relatedRegistrationId: existing.registrationId,
        relatedAdminAction: 'Request Corrections',
        idempotencyKey: `pro:${existing.id}:Corrections:${combinedSummary.slice(0, 40)}`,
      });
      emailNotification = res.meta;
      emailLog = res.log;
      deduplicated = Boolean(res.deduplicated);
      updateProfessionalEmailNotification(existing.id, res.meta);
    }

    const refreshed = findProfessionalById(existing.id);

    appendAdminActivityLog({
      admin,
      action: `BuildConnect Professional -> ${action}`,
      module: 'BuildConnect Professionals',
      targetType: 'professional',
      targetId: existing.id,
      targetLabel: `${existing.fullName} (${existing.registrationId})`,
      reason: combinedSummary || reason || requestedCorrections || verificationNotes,
    });

    return NextResponse.json({
      ok: true,
      professional: refreshed ? toAdminProfessionalDTO(refreshed) : updated,
      emailNotification,
      emailLog,
      deduplicated,
      stats: getProfessionalStatistics(),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to process action.';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
