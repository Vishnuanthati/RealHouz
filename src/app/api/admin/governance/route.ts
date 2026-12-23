import { NextRequest, NextResponse } from 'next/server';
import { hasAdminPermission } from '@/lib/admin-rbac';
import { createProfessionalNotification } from '@/lib/professional-store';
import {
  appendAdminActivityLog,
  createDatabaseBackup,
  createPlatformNotification,
  getAuthenticatedAdmin,
  getPlatformSettings,
  listAdminAccounts,
  listAdminActivityLogs,
  listAdminLoginHistory,
  listAdminSellers,
  listAdminUsers,
  listAiUsageLogs,
  listAllAdminProperties,
  listBackups,
  listBookingsAndTransactions,
  listBuilders,
  listCmsSections,
  listEmailTemplates,
  listFraudAlerts,
  listManagedProjects,
  listMaterials,
  listPlatformNotifications,
  listPlatformReviews,
  listPropertyVisits,
  listSupportTickets,
  moderatePlatformReview,
  restoreDatabaseBackup,
  reviewFraudAlert,
  savePlatformSettings,
  updateCmsSection,
  updateEmailTemplate,
  updateSupportTicketByAdmin,
  upsertSubAdminAccount,
} from '@/lib/admin-store';
import type { AdminPermission } from '@/lib/admin-types';
import { sendAdminPlatformEmail } from '@/lib/mailer';

export const dynamic = 'force-dynamic';

function buildReportRows(reportType: string, fromMs: number, toMs: number) {
  const inRange = (iso?: string) => {
    if (!iso) return true;
    const t = new Date(iso).getTime();
    return Number.isNaN(t) ? true : t >= fromMs && t <= toMs;
  };

  switch (reportType) {
    case 'user_registrations':
    case 'active_users': {
      const users = listAdminUsers().filter(
        (u) => inRange(u.registrationDate) && (reportType !== 'active_users' || u.accountStatus === 'Active')
      );
      return {
        title: reportType === 'active_users' ? 'Active User Report' : 'User Registration Report',
        columns: ['User ID', 'Name', 'Email', 'Auth Method', 'Status', 'Registered', 'Saved Designs', 'Visits'],
        rows: users.map((u) => [u.id, u.name, u.email, u.provider, u.accountStatus, u.registrationDate, u.savedDesignsCount, u.scheduledVisitsCount]),
      };
    }
    case 'seller_registrations':
    case 'seller_approvals':
    case 'seller_performance': {
      const sellers = listAdminSellers().filter((s) => inRange(s.registrationDate));
      return {
        title: 'Seller Operations & Performance Report',
        columns: ['Seller ID', 'Name', 'Email', 'Location', 'Approval', 'Account', 'Listed Props', 'Approved Props', 'Visits', 'Rating'],
        rows: sellers.map((s) => [s.id, s.name, s.email, s.location, s.approvalStatus, s.accountStatus, s.totalListedProperties, s.approvedProperties, s.scheduledVisits, s.rating]),
      };
    }
    case 'property_listings':
    case 'property_approvals':
    case 'location_properties':
    case 'category_properties': {
      const props = listAllAdminProperties().filter((p) => inRange(p.listingDate));
      return {
        title: 'Property Inventory & Approval Report',
        columns: ['Property ID', 'Title', 'Category', 'Locality', 'District', 'Price (INR)', 'Area (SqFt)', 'Publication', 'Availability', 'Origin'],
        rows: props.map((p) => [p.id, p.name, p.category, p.locality, p.district, p.price, p.plotAreaSqFt, p.publicationStatus, p.availabilityStatus, p.sample ? 'Sample' : 'Genuine']),
      };
    }
    case 'property_visits': {
      const visits = listPropertyVisits().filter((v) => inRange(v.createdAt));
      return {
        title: 'Property Visit Report',
        columns: ['Visit ID', 'User', 'Seller', 'Property', 'Date', 'Time', 'Type', 'Status'],
        rows: visits.map((v) => [v.id, v.userName, v.sellerName, v.propertyName, v.scheduledDate, v.scheduledTime, v.visitType, v.status]),
      };
    }
    case 'bookings':
    case 'transactions': {
      const bks = listBookingsAndTransactions().filter((b) => inRange(b.paymentDate));
      return {
        title: 'Bookings & Financial Transactions Report',
        columns: ['Booking ID', 'Invoice', 'User', 'Property', 'Amount (INR)', 'Transaction Ref', 'Method', 'Payment Status', 'Refund Status', 'Date'],
        rows: bks.map((b) => [b.id, b.invoiceNumber, b.userName, b.propertyName, b.bookingAmountInr, b.transactionId, b.paymentMethod, b.paymentStatus, b.refundStatus, b.paymentDate]),
      };
    }
    case 'construction_projects':
    case 'construction_costs':
    case 'construction_timelines': {
      const prjs = listManagedProjects().filter((p) => inRange(p.createdAt));
      return {
        title: 'Construction Projects, Cost & Timeline Report',
        columns: ['Project ID', 'Project Name', 'Client', 'Location', 'Status', 'Stage', 'Est. Budget', 'Actual Spend', 'Planned %', 'Actual %', 'Delay Days'],
        rows: prjs.map((p) => [p.id, p.name, p.userName, p.propertyLocation, p.projectStatus, p.currentStage, p.estimatedBudgetInr, p.actualExpensesInr, p.plannedProgressPct, p.actualProgressPct, p.delayDays]),
      };
    }
    case 'builder_performance': {
      const blds = listBuilders();
      return {
        title: 'Builder & Contractor Performance Report',
        columns: ['Builder ID', 'Company', 'Role', 'Location', 'Exp (Yrs)', 'Completed', 'Ongoing', 'Rate Range', 'Rating', 'Verification'],
        rows: blds.map((b) => [b.id, b.companyName, b.roleType, b.officeLocation, b.experienceYears, b.completedProjects, b.ongoingProjects, `₹${b.minRateSqFt}-${b.maxRateSqFt}`, b.rating, b.verificationStatus]),
      };
    }
    case 'material_pricing': {
      const mats = listMaterials();
      return {
        title: 'Construction Material Pricing Report',
        columns: ['Material ID', 'Material Name', 'Category', 'Brand', 'Quality', 'Unit', 'Unit Price (INR)', 'Availability', 'Last Updated'],
        rows: mats.map((m) => [m.id, m.name, m.category, m.brand, m.qualityLevel, m.unit, m.pricePerUnit, m.availability, m.lastPriceUpdate]),
      };
    }
    case 'ai_usage': {
      const logs = listAiUsageLogs().filter((l) => inRange(l.createdAt));
      return {
        title: 'AI Usage & Performance Report',
        columns: ['Request ID', 'Feature', 'Provider', 'Model', 'Status', 'Latency (ms)', 'Est. Cost (USD)', 'Timestamp'],
        rows: logs.map((l) => [l.id, l.featureLabel, l.provider, l.model, l.status, l.responseTimeMs, l.estimatedCostUsd, l.createdAt]),
      };
    }
    case 'complaint_resolution': {
      const tkts = listSupportTickets().filter((t) => inRange(t.createdAt));
      return {
        title: 'Complaint & Support Resolution Report',
        columns: ['Ticket ID', 'Requester', 'Category', 'Subject', 'Priority', 'Status', 'Assigned Admin', 'Created'],
        rows: tkts.map((t) => [t.id, t.requesterName, t.category, t.subject, t.priority, t.status, t.assignedAdmin || 'Unassigned', t.createdAt]),
      };
    }
    default: {
      const logs = listAdminActivityLogs().filter((a) => inRange(a.createdAt));
      return {
        title: 'Admin Activity & Audit History Report',
        columns: ['Activity ID', 'Admin', 'Role', 'Module', 'Action', 'Target', 'Status', 'Reason', 'Timestamp'],
        rows: logs.map((a) => [a.id, a.adminName, a.adminRole, a.module, a.action, a.targetLabel, a.status, a.reason || '', a.createdAt]),
      };
    }
  }
}

export async function GET(req: NextRequest) {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ error: 'Authorized administrator session required.' }, { status: 403 });
  }

  const sp = req.nextUrl.searchParams;
  const domain = sp.get('domain') || 'ai';

  const permMap: Record<string, AdminPermission> = {
    ai: 'ai:view',
    reviews: 'reviews:view',
    support: 'support:view',
    notifications: 'notifications:view',
    reports: 'reports:view',
    cms: 'cms:view',
    audit: 'audit:view',
    settings: 'settings:view',
    fraud: 'dashboard:view',
  };

  if (domain === 'settings' && admin.adminRole !== 'super_admin') {
    // Non-super admins can view their own security profile info
    return NextResponse.json({
      selfOnly: true,
      admin,
      loginHistory: listAdminLoginHistory()
        .filter((l) => l.adminId === admin.id)
        .slice(0, 20),
    });
  }

  const needed = permMap[domain] || 'dashboard:view';
  if (!hasAdminPermission(admin, needed)) {
    return NextResponse.json(
      { error: `Role ${admin.roleLabel} lacks permission (${needed}).` },
      { status: 403 }
    );
  }

  const settings = getPlatformSettings();

  if (domain === 'ai') {
    const logs = listAiUsageLogs();
    const total = logs.length;
    const success = logs.filter((l) => l.status === 'Success' || l.status === 'Fallback').length;
    const failed = logs.filter((l) => l.status === 'Failed').length;
    const avgLatencyMs = total
      ? Math.round(logs.reduce((s, l) => s + l.responseTimeMs, 0) / total)
      : 0;
    const totalCostUsd = Number(
      logs.reduce((s, l) => s + Number(l.estimatedCostUsd || 0), 0).toFixed(4)
    );
    return NextResponse.json({
      aiSettings: settings.ai,
      providerConfigured: Boolean(process.env.GROQ_API_KEY),
      metrics: {
        totalRequests: total,
        successfulRequests: success,
        failedRequests: failed,
        avgLatencyMs,
        totalCostUsd,
      },
      logs: logs.slice(0, 150),
    });
  }

  if (domain === 'reviews') {
    return NextResponse.json({ reviews: listPlatformReviews() });
  }

  if (domain === 'support') {
    return NextResponse.json({
      tickets: listSupportTickets(),
      admins: listAdminAccounts().map((a) => ({ id: a.id, fullName: a.fullName, roleLabel: a.roleLabel })),
    });
  }

  if (domain === 'notifications') {
    return NextResponse.json({
      notifications: listPlatformNotifications(),
      emailTemplates: listEmailTemplates(),
      notificationSettings: settings.notifications,
    });
  }

  if (domain === 'reports') {
    const reportType = sp.get('reportType') || 'user_registrations';
    const fromMs = sp.get('from') ? new Date(sp.get('from')!).getTime() : 0;
    const toMs = sp.get('to') ? new Date(`${sp.get('to')}T23:59:59.999Z`).getTime() : Date.now() + 86400000;
    const format = sp.get('format'); // 'csv' | 'excel' | null

    const built = buildReportRows(reportType, fromMs, toMs);

    if (format === 'csv' || format === 'excel') {
      if (!hasAdminPermission(admin, 'reports:export')) {
        return NextResponse.json({ error: 'Report export permission required.' }, { status: 403 });
      }
      const sep = format === 'excel' ? '\t' : ',';
      const content = [built.columns, ...built.rows]
        .map((row) =>
          row
            .map((cell) =>
              format === 'excel'
                ? String(cell ?? '').replace(/\t|\n/g, ' ')
                : `"${String(cell ?? '').replace(/"/g, '""')}"`
            )
            .join(sep)
        )
        .join('\n');

      appendAdminActivityLog({
        admin,
        action: `Exported ${built.title} (${format.toUpperCase()})`,
        module: 'Reports & Analytics',
        targetType: 'report',
        targetId: reportType,
        targetLabel: `${built.rows.length} rows`,
      });

      return new NextResponse(format === 'excel' ? `\uFEFF${content}` : content, {
        status: 200,
        headers: {
          'Content-Type':
            format === 'excel'
              ? 'application/vnd.ms-excel; charset=utf-8'
              : 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="realhouz-${reportType}.${format === 'excel' ? 'xls' : 'csv'}"`,
        },
      });
    }

    return NextResponse.json(built);
  }

  if (domain === 'cms') {
    return NextResponse.json({ sections: listCmsSections() });
  }

  if (domain === 'audit') {
    const q = (sp.get('q') || '').trim().toLowerCase();
    const mod = sp.get('module') || 'All';
    const logs = listAdminActivityLogs().filter((l) => {
      if (mod !== 'All' && l.module !== mod) return false;
      if (q && !`${l.id} ${l.adminName} ${l.action} ${l.targetLabel} ${l.reason || ''}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });

    if (sp.get('export') === 'csv') {
      const header = ['Activity ID', 'Timestamp', 'Admin', 'Role', 'Module', 'Action', 'Target', 'Reason', 'Status', 'Request ID'];
      const csv = [
        header,
        ...logs.map((l) => [l.id, l.createdAt, l.adminName, l.adminRole, l.module, l.action, l.targetLabel, l.reason || '', l.status, l.requestId]),
      ]
        .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
        .join('\n');
      return new NextResponse(csv, {
        status: 200,
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': 'attachment; filename="realhouz-audit-logs.csv"',
        },
      });
    }

    return NextResponse.json({
      logs: logs.slice(0, 300),
      total: logs.length,
      loginHistory: listAdminLoginHistory().slice(0, 100),
    });
  }

  if (domain === 'fraud') {
    return NextResponse.json({ alerts: listFraudAlerts() });
  }

  if (domain === 'settings') {
    return NextResponse.json({
      selfOnly: false,
      settings,
      admins: listAdminAccounts(),
      backups: listBackups(),
      fraudAlerts: listFraudAlerts(),
      loginHistory: listAdminLoginHistory().slice(0, 50),
      archivedUsers: listAdminUsers().filter((u) => u.accountStatus === 'Archived' || u.deletionRequested),
      archivedProperties: listAllAdminProperties().filter((p) => p.publicationStatus === 'Archived'),
    });
  }

  return NextResponse.json({ error: 'Unknown governance domain.' }, { status: 400 });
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
  const p = body.payload || {};

  if (body.domain === 'ai') {
    if (!hasAdminPermission(admin, 'ai:manage')) {
      return NextResponse.json({ error: 'AI configuration permission required.' }, { status: 403 });
    }
    const settings = getPlatformSettings();
    const updated = savePlatformSettings(
      {
        ai: {
          ...settings.ai,
          ...p,
        },
      },
      admin,
      body.reason || 'Updated AI feature availability & model limits'
    );
    return NextResponse.json({ ok: true, aiSettings: updated.ai });
  }

  if (body.domain === 'reviews') {
    if (!hasAdminPermission(admin, 'reviews:moderate')) {
      return NextResponse.json({ error: 'Review moderation permission required.' }, { status: 403 });
    }
    if (!p.reviewId || !p.decision) {
      return NextResponse.json({ error: 'reviewId and moderation decision required.' }, { status: 400 });
    }
    const updated = moderatePlatformReview(
      p.reviewId,
      p.decision,
      body.reason || p.reason || 'Moderated per platform review policy',
      admin
    );
    if (!updated) return NextResponse.json({ error: 'Review not found.' }, { status: 404 });
    return NextResponse.json({ ok: true, review: updated });
  }

  if (body.domain === 'support') {
    if (!hasAdminPermission(admin, 'support:manage')) {
      return NextResponse.json({ error: 'Support management permission required.' }, { status: 403 });
    }
    if (body.action === 'bulk_assign' && Array.isArray(p.ticketIds)) {
      let count = 0;
      for (const tid of p.ticketIds) {
        updateSupportTicketByAdmin(tid, { assignedAdmin: p.assignedAdmin }, admin);
        count++;
      }
      return NextResponse.json({ ok: true, updatedCount: count });
    }
    if (!p.ticketId) {
      return NextResponse.json({ error: 'ticketId required.' }, { status: 400 });
    }
    const updated = updateSupportTicketByAdmin(p.ticketId, p, admin);
    if (!updated) return NextResponse.json({ error: 'Ticket not found.' }, { status: 404 });

    if ((p.replyMessage || p.status) && updated.requesterRole === 'professional') {
      const notifTitle =
        updated.status === 'Resolved'
          ? `Support Ticket ${updated.id} Resolved`
          : p.replyMessage
            ? `Admin Reply on Ticket ${updated.id}`
            : `Support Ticket ${updated.id} Status: ${updated.status}`;
      const notifMsg = p.replyMessage
        ? p.replyMessage
        : `Your support ticket "${updated.subject}" status changed to ${updated.status}.`;
      createProfessionalNotification({
        professionalId: updated.requesterId,
        title: notifTitle,
        message: notifMsg,
        type: 'system',
      });
    }

    if ((p.replyMessage || p.status === 'Resolved') && updated.requesterEmail) {
      createPlatformNotification(
        {
          audience: 'Selected users',
          targetEmails: [updated.requesterEmail],
          notificationType: 'Support ticket updates',
          channels: ['in_app', 'email'],
          title: `Support Ticket ${updated.id} (${updated.status})`,
          message: p.replyMessage || `Your support ticket "${updated.subject}" status is now ${updated.status}.`,
        },
        admin
      );
      await sendAdminPlatformEmail({
        to: updated.requesterEmail,
        subject: `Support Ticket ${updated.id} Updated – RealHouz`,
        title: `Ticket Status: ${updated.status}`,
        paragraphs: [
          `Dear ${updated.requesterName},`,
          p.replyMessage || `Your support request "${updated.subject}" has been updated to ${updated.status}.`,
        ],
      });
    }
    return NextResponse.json({ ok: true, ticket: updated });
  }

  if (body.domain === 'notifications') {
    if (!hasAdminPermission(admin, 'notifications:send')) {
      return NextResponse.json({ error: 'Notification dispatch permission required.' }, { status: 403 });
    }
    if (body.action === 'send_notification') {
      if (!p.title || !p.message) {
        return NextResponse.json({ error: 'Notification title and message required.' }, { status: 400 });
      }
      const created = createPlatformNotification(p, admin);
      if (created.channels.includes('email') && created.targetEmails.length > 0 && created.deliveryStatus === 'Sent') {
        for (const email of created.targetEmails.slice(0, 25)) {
          await sendAdminPlatformEmail({
            to: email,
            subject: `${created.title} – RealHouz`,
            title: created.title,
            paragraphs: [created.message],
          });
        }
      }
      return NextResponse.json({ ok: true, notification: created });
    }
    if (body.action === 'update_template') {
      const updated = updateEmailTemplate(p.id || p.slug, { subject: p.subject, bodyText: p.bodyText }, admin);
      if (!updated) return NextResponse.json({ error: 'Template not found.' }, { status: 404 });
      return NextResponse.json({ ok: true, template: updated });
    }
  }

  if (body.domain === 'cms') {
    if (!hasAdminPermission(admin, 'cms:manage')) {
      return NextResponse.json({ error: 'Website CMS permission required.' }, { status: 403 });
    }
    const updated = updateCmsSection(p.key, p, admin);
    if (!updated) return NextResponse.json({ error: 'CMS section not found.' }, { status: 404 });
    return NextResponse.json({ ok: true, section: updated });
  }

  if (body.domain === 'fraud') {
    if (!hasAdminPermission(admin, 'fraud:manage')) {
      return NextResponse.json({ error: 'Fraud queue review permission required.' }, { status: 403 });
    }
    const updated = reviewFraudAlert(p.alertId, p.status, p.notes || body.reason || '', admin);
    if (!updated) return NextResponse.json({ error: 'Alert not found.' }, { status: 404 });
    return NextResponse.json({ ok: true, alert: updated });
  }

  if (body.domain === 'settings') {
    if (body.action === 'save_settings') {
      if (!hasAdminPermission(admin, 'settings:manage')) {
        return NextResponse.json({ error: 'Platform settings permission required.' }, { status: 403 });
      }
      const saved = savePlatformSettings(p, admin, body.reason);
      return NextResponse.json({ ok: true, settings: saved });
    }

    if (body.action === 'upsert_admin') {
      if (!hasAdminPermission(admin, 'admins:manage')) {
        return NextResponse.json({ error: 'Super Admin permission required to manage administrators.' }, { status: 403 });
      }
      try {
        const saved = upsertSubAdminAccount(p, admin);
        return NextResponse.json({ ok: true, adminAccount: saved });
      } catch (err) {
        return NextResponse.json(
          { error: err instanceof Error ? err.message : 'Unable to save administrator.' },
          { status: 400 }
        );
      }
    }

    if (body.action === 'create_backup') {
      if (!hasAdminPermission(admin, 'backups:manage')) {
        return NextResponse.json({ error: 'Super Admin backup permission required.' }, { status: 403 });
      }
      const backup = createDatabaseBackup(admin, 'Manual', p.notes || 'Manual administrator backup');
      return NextResponse.json({ ok: true, backup });
    }

    if (body.action === 'restore_backup') {
      if (admin.adminRole !== 'super_admin' || !hasAdminPermission(admin, 'backups:manage')) {
        return NextResponse.json(
          { error: 'Elevated Super Admin permission required for database snapshot restoration.' },
          { status: 403 }
        );
      }
      if (!p.backupId || !body.reason?.trim() || p.confirmPhrase !== 'RESTORE') {
        return NextResponse.json(
          { error: 'Explicit confirmation ("RESTORE") and reason are mandatory to restore a backup.' },
          { status: 400 }
        );
      }
      const restored = restoreDatabaseBackup(p.backupId, admin, body.reason);
      if (!restored.ok) {
        return NextResponse.json({ error: restored.error }, { status: 400 });
      }
      return NextResponse.json({ ok: true, restoredCollections: restored.restoredCollections });
    }
  }

  return NextResponse.json({ error: 'Unsupported governance action.' }, { status: 400 });
}
