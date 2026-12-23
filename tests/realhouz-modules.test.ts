import { describe, expect, it, vi, beforeEach } from 'vitest';
import {
  buildDefaultAdditionalExpenses,
  buildRateLookupFromAdmin,
  computeConstructionEstimation,
  computeFeasibilityReport,
  computePlotMetrics,
  defaultPlotInput,
  defaultRequirementsInput,
  mapEstimationToDesignBrief,
  mapEstimationToStudioScene,
} from '@/lib/estimation-engine';
import { getDefaultLabourCategories, getDefaultMaterialsCatalog } from '@/lib/admin-defaults';
import { generateBuildingPlan } from '@/lib/design-studio';
import {
  addProfessionalReplyToTicket,
  createSupportTicket,
  listSupportTickets,
  updateSupportTicketByAdmin,
} from '@/lib/admin-store';
import { retryEmailDelivery, sendAndLogEmail } from '@/lib/email-log-store';
import * as mailer from '@/lib/mailer';

describe('Module 1: Smart Construction Estimation Workflow', () => {
  it('computes manual plot metrics, land acquisition cost, and feasibility accurately', () => {
    const plot = {
      ...defaultPlotInput,
      plotName: 'Test Villa Plot',
      plotLocation: 'Kokapet',
      city: 'Hyderabad',
      plotLength: 60,
      plotWidth: 40,
      measurementUnit: 'Feet' as const,
      roadWidthFt: 40,
      plotPurchasePrice: 12000000,
      registrationCharges: 600000,
      stampDuty: 720000,
      brokerageCharges: 120000,
      legalVerificationCharges: 25000,
      otherLandExpenses: 35000,
    };

    const metrics = computePlotMetrics(plot);
    expect(metrics.areaSqFt).toBe(2400);
    expect(metrics.areaSqYd).toBeCloseTo(266.67, 1);
    expect(metrics.totalLandAcquisitionCost).toBe(13500000);

    const req = { ...defaultRequirementsInput, floors: 2, bedrooms: 4, constructionQuality: 'Premium' as const };
    const feasibility = computeFeasibilityReport(plot, req);
    expect(feasibility.regulatorySource).toBe('verified-excerpt');
    expect(feasibility.buildableFootprintSqFt).toBeGreaterThan(1000);
    expect(feasibility.totalBuiltUpSqFt).toBe(feasibility.builtUpPerFloorSqFt * 2);

    // Outside excerpt -> must show preliminary notice
    const largePlot = { ...plot, plotLength: 100, plotWidth: 80 };
    const largeFeasibility = computeFeasibilityReport(largePlot, req);
    expect(largeFeasibility.regulatorySource).toBe('preliminary');
    expect(largeFeasibility.regulatoryNotice).toContain('Preliminary feasibility estimate');
  });

  it('computes realistic real-world prices in Lakhs (never inflated Crores) with admin Tonne steel & brick rates, and maps to realistic inline 3D Scene', () => {
    const plot = { ...defaultPlotInput, plotName: 'My Plot', plotLocation: 'Gachibowli', city: 'Hyderabad', plotLength: 50, plotWidth: 40 };
    const req = { ...defaultRequirementsInput, floors: 2, bedrooms: 3, constructionQuality: 'Standard' as const, liftRequired: true };
    const feasibility = computeFeasibilityReport(plot, req);
    const rates = buildRateLookupFromAdmin(getDefaultMaterialsCatalog(), getDefaultLabourCategories());
    const est = computeConstructionEstimation(plot, req, feasibility, rates);

    expect(est.items.length).toBeGreaterThanOrEqual(10);
    expect(est.totals.baseConstructionTotal).toBe(est.totals.materialCost + est.totals.labourCost);
    // Realistic G+1 3BHK on 2,000 sq.ft plot (~2,500-2,900 sq.ft built-up) should be ~₹40L - ₹68L, never ₹70+ Cr
    expect(est.totals.baseConstructionTotal).toBeGreaterThan(35_00_000);
    expect(est.totals.baseConstructionTotal).toBeLessThan(75_00_000);

    const steelSummary = est.materialSummary.find((m) => m.name.includes('Steel'));
    expect(steelSummary?.unit).toBe('Tonnes');
    expect(steelSummary!.totalCost).toBeLessThan(15_00_000);

    const addExp = buildDefaultAdditionalExpenses(req, est.totals.baseConstructionTotal);
    const liftItem = addExp.find((i) => i.id === 'spec-lift');
    expect(liftItem?.enabled).toBe(true);

    const brief = mapEstimationToDesignBrief(plot, req, feasibility);
    const plan = generateBuildingPlan(brief);
    expect(plan.floors).toBe(2);

    const studioScene = mapEstimationToStudioScene(plot, req, feasibility);
    expect(studioScene.design.floors).toBe(2);
    expect(studioScene.design.bedrooms).toBe(3);
    expect(studioScene.design.furnished).toBe(true);
    expect(studioScene.studioConfig.rooms.length).toBeGreaterThan(3);
  });
});

describe('Modules 2 & 3: Professional Support Center & Admin Support Management', () => {
  it('creates professional support ticket, supports admin response & status update, and professional reply', () => {
    const proId = `pro-test-${Date.now()}`;
    const ticket = createSupportTicket({
      requesterId: proId,
      requesterName: 'VishnuArt',
      requesterEmail: 'vishnu@example.com',
      requesterRole: 'professional',
      professionalRegistrationId: 'PRO-RHZ-145161',
      firmName: 'VishnuArt Civil Engineers',
      relatedModule: 'Quotation Requests',
      category: 'Quotation Requests',
      subject: 'Quotation alert delayed',
      description: 'Quotation notification took 5 minutes to appear in dashboard.',
      priority: 'High',
      status: 'Submitted',
    });

    expect(ticket.id).toMatch(/^TKT-/);
    expect(ticket.status).toBe('Submitted');
    expect(ticket.requesterRole).toBe('professional');

    const stored = listSupportTickets().find((t) => t.id === ticket.id);
    expect(stored).toBeDefined();
    expect(stored?.professionalRegistrationId).toBe('PRO-RHZ-145161');

    const mockAdmin = {
      id: 'adm-1',
      username: 'superadmin',
      email: 'admin@realhouz.in',
      fullName: 'RealHouz Admin',
      adminRole: 'super_admin' as const,
      roleLabel: 'Super Admin',
      permissions: [],
      customPermissions: [],
      status: 'Active' as const,
      twoFactorEnabled: false,
      failedLoginAttempts: 0,
      passwordChangedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
    };

    const updatedByAdmin = updateSupportTicketByAdmin(
      ticket.id,
      {
        status: 'Waiting for Professional',
        replyMessage: 'Please share your browser console screenshot.',
        internalNote: 'Checked webhook queue.',
      },
      mockAdmin
    );
    expect(updatedByAdmin?.status).toBe('Waiting for Professional');
    expect(updatedByAdmin?.conversation.length).toBe(2);
    expect(updatedByAdmin?.internalNotes.length).toBe(1);

    const proReplied = addProfessionalReplyToTicket({
      ticketId: ticket.id,
      professionalId: proId,
      professionalName: 'VishnuArt Civil Engineers',
      message: 'Attached the requested details.',
    });
    expect(proReplied?.status).toBe('Under Review');
    expect(proReplied?.conversation.length).toBe(3);

    // Other professional cannot reply to this ticket
    const unauthorizedReply = addProfessionalReplyToTicket({
      ticketId: ticket.id,
      professionalId: 'other-pro-id',
      professionalName: 'Other Pro',
      message: 'Hijack attempt',
    });
    expect(unauthorizedReply).toBeNull();
  });
});

describe('Module 4: Email Delivery, Deduplication & Retry System', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('logs accepted email, prevents duplicate sends within window, and retries failed emails', async () => {
    const spy = vi.spyOn(mailer, 'sendTransactionalEmail').mockResolvedValueOnce({
      status: 'sent',
      provider: 'smtp',
      messageId: '<msg-123@realhouz.in>',
    });

    const key = `test-dup-${Date.now()}`;
    const first = await sendAndLogEmail({
      to: 'anil@example.com',
      subject: 'Additional Documents Required – RealHouz',
      text: 'Please upload GST certificate.',
      template: 'professional_additional_docs',
      relatedProfessionalId: 'pro-1',
      relatedRegistrationId: 'PRO-RHZ-216320',
      relatedAdminAction: 'Request Additional Documents',
      idempotencyKey: key,
    });

    expect(first.log.status).toBe('Accepted by provider');
    expect(first.log.providerMessageId).toBe('<msg-123@realhouz.in>');
    expect(first.meta.status).toBe('sent');
    expect(spy).toHaveBeenCalledTimes(1);

    // Duplicate click within 60s should be deduplicated
    const dup = await sendAndLogEmail({
      to: 'anil@example.com',
      subject: 'Additional Documents Required – RealHouz',
      text: 'Please upload GST certificate.',
      template: 'professional_additional_docs',
      relatedProfessionalId: 'pro-1',
      idempotencyKey: key,
    });
    expect(dup.deduplicated).toBe(true);
    expect(spy).toHaveBeenCalledTimes(1);

    // Simulate failure then manual retry
    spy.mockResolvedValueOnce({
      status: 'failed',
      provider: 'smtp',
      error: '550 Mailbox unavailable',
    });
    const failedRes = await sendAndLogEmail({
      to: 'bad@example.com',
      subject: 'Test Failure',
      text: 'Body',
      template: 'professional_rejected',
      relatedProfessionalId: 'pro-2',
    });
    expect(failedRes.log.status).toBe('Failed');
    expect(failedRes.log.errorDetails).toContain('550 Mailbox unavailable');

    spy.mockResolvedValueOnce({
      status: 'sent',
      provider: 'smtp',
      messageId: '<retry-ok@realhouz.in>',
    });
    const retried = await retryEmailDelivery(failedRes.log.id);
    expect(retried?.log.status).toBe('Accepted by provider');
    expect(retried?.log.retryCount).toBe(1);
    expect(retried?.log.providerMessageId).toBe('<retry-ok@realhouz.in>');
  });
});
