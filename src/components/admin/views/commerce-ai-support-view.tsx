'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  CalendarCheck,
  CheckCircle2,
  Cpu,
  CreditCard,
  FileText,
  LifeBuoy,
  Mail,
  Plus,
  Printer,
  RefreshCw,
  Send,
  Star,
  X,
} from 'lucide-react';
import { hasAdminPermission } from '@/lib/admin-rbac';
import {
  COMPLAINT_CATEGORIES_14,
  type AdminAccountDTO,
  type BookingTransactionRecord,
  type EmailTemplateRecord,
  type PlatformNotificationRecord,
  type PlatformReviewRecord,
  type PropertyVisitRecord,
  type SupportTicketRecord,
  type VisitStatusType,
} from '@/lib/admin-types';

const VISIT_STATUSES: VisitStatusType[] = [
  'Requested',
  'Confirmed',
  'Rescheduled',
  'Completed',
  'Cancelled',
  'No Show',
];

export default function CommerceAiSupportView({
  mode,
  admin,
  initialFilter = '',
  onRefreshBadges,
  notify,
}: {
  mode: 'visits' | 'bookings' | 'ai' | 'reviews' | 'support' | 'notifications';
  admin: AdminAccountDTO;
  initialFilter?: string;
  onRefreshBadges: () => Promise<void>;
  notify: (msg: string) => void;
}) {
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  // Visits & Bookings
  const [visits, setVisits] = useState<PropertyVisitRecord[]>([]);
  const [visitFilter, setVisitFilter] = useState('All');
  const [bookings, setBookings] = useState<BookingTransactionRecord[]>([]);
  const [bookingModal, setBookingModal] = useState<Partial<BookingTransactionRecord> | null>(null);
  const [invoicePreview, setInvoicePreview] = useState<BookingTransactionRecord | null>(null);

  // AI Management
  const [aiData, setAiData] = useState<any>(null);

  // Reviews
  const [reviews, setReviews] = useState<PlatformReviewRecord[]>([]);

  // Support Tickets
  const [tickets, setTickets] = useState<SupportTicketRecord[]>([]);
  const [staffAdmins, setStaffAdmins] = useState<Array<{ id: string; fullName: string; roleLabel: string }>>([]);
  const [ticketStatusFilter, setTicketStatusFilter] = useState<string>(() =>
    ['Open', 'In Progress', 'Awaiting Response', 'Resolved', 'Closed'].includes(initialFilter)
      ? initialFilter
      : 'All'
  );
  const [activeTicket, setActiveTicket] = useState<SupportTicketRecord | null>(null);
  const [ticketReply, setTicketReply] = useState('');
  const [ticketInternalNote, setTicketInternalNote] = useState('');

  // Notifications & 14 Email Templates
  const [notifications, setNotifications] = useState<PlatformNotificationRecord[]>([]);
  const [templates, setTemplates] = useState<EmailTemplateRecord[]>([]);
  const [notifTab, setNotifTab] = useState<'dispatch' | 'templates'>('dispatch');
  const [notifForm, setNotifForm] = useState({
    audience: 'All users',
    notificationType: 'General announcements',
    channels: ['in_app', 'email'] as Array<'in_app' | 'email' | 'sms'>,
    promotional: false,
    title: '',
    message: '',
    scheduledFor: '',
  });
  const [activeTemplate, setActiveTemplate] = useState<EmailTemplateRecord | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const endpoint =
        mode === 'visits' || mode === 'bookings'
          ? `/api/admin/operations?domain=${mode}`
          : `/api/admin/governance?domain=${mode}`;
      const res = await fetch(endpoint, { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `Failed to load ${mode}.`);

      if (mode === 'visits') setVisits(data.visits ?? []);
      else if (mode === 'bookings') setBookings(data.bookings ?? []);
      else if (mode === 'ai') setAiData(data);
      else if (mode === 'reviews') setReviews(data.reviews ?? []);
      else if (mode === 'support') {
        setTickets(data.tickets ?? []);
        setStaffAdmins(data.admins ?? []);
      } else if (mode === 'notifications') {
        setNotifications(data.notifications ?? []);
        setTemplates(data.emailTemplates ?? []);
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to load module.');
    } finally {
      setLoading(false);
    }
  }, [mode, notify]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  async function postAction(
    targetEndpoint: 'operations' | 'governance',
    action: string,
    payload: any,
    msg: string
  ) {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/${targetEndpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domain: mode, action, payload }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Action failed.');
      notify(msg);
      await loadData();
      await onRefreshBadges();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* =====================================================================
          SECTION 16: PROPERTY VISIT MANAGEMENT
      ===================================================================== */}
      {mode === 'visits' && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E6DEC8] bg-white p-5 shadow-xs">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#926C15]">
                Physical &amp; Virtual Site Inspections
              </span>
              <h1 className="mt-1 text-2xl font-bold text-[#1C1710]">
                Property Visit Management ({visits.length})
              </h1>
              <p className="text-xs text-[#6B5E48]">
                Monitor buyer visit requests, confirm or reschedule appointments with automatic notifications, and track seller response times.
              </p>
            </div>
            <a
              href="/api/admin/governance?domain=reports&reportType=property_visits&format=csv"
              className="rounded-xl border border-[#E6DEC8] bg-[#FBF8F1] px-3.5 py-2 text-xs font-semibold text-[#1C1710]"
            >
              Export Visit Report (CSV)
            </a>
          </div>

          <div className="flex flex-wrap gap-1.5 rounded-2xl border border-[#E6DEC8] bg-white p-3.5">
            {['All', ...VISIT_STATUSES].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setVisitFilter(st)}
                className={`rounded-lg px-3 py-1 text-xs font-semibold ${
                  visitFilter === st ? 'bg-[#926C15] text-white' : 'bg-[#FBF8F1] text-[#4F4535]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <div className="overflow-x-auto rounded-2xl border border-[#E6DEC8] bg-white shadow-xs">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E6DEC8] bg-[#F5EFE0] text-[11px] font-bold uppercase text-[#5C4A26]">
                <tr>
                  <th className="p-3">Visit ID &amp; Property</th>
                  <th className="p-3">User / Buyer</th>
                  <th className="p-3">Seller</th>
                  <th className="p-3">Date, Time &amp; Type</th>
                  <th className="p-3">Status</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6DEC8]/70">
                {visits.filter((v) => visitFilter === 'All' || v.status === visitFilter).length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-[#6B5E48]">
                      No property visit records in this status. Site visits requested on Discover or Buy pages appear here automatically.
                    </td>
                  </tr>
                ) : (
                  visits
                    .filter((v) => visitFilter === 'All' || v.status === visitFilter)
                    .map((v) => (
                      <tr key={v.id} className="hover:bg-[#FBF8F1]">
                        <td className="p-3">
                          <div className="font-bold text-[#1C1710]">{v.propertyName}</div>
                          <div className="text-[11px] text-[#6B5E48]">{v.id} · {v.propertyLocality}</div>
                        </td>
                        <td className="p-3">
                          <div className="font-medium">{v.userName}</div>
                          <div className="text-[11px] text-[#6B5E48]">{v.userEmail}</div>
                        </td>
                        <td className="p-3">{v.sellerName}</td>
                        <td className="p-3">
                          <div>{v.scheduledDate} · {v.scheduledTime}</div>
                          <span className="rounded bg-[#F5EFE0] px-1.5 py-0.5 text-[10px] font-bold text-[#926C15]">
                            {v.visitType}
                          </span>
                        </td>
                        <td className="p-3 font-bold text-[#926C15]">{v.status}</td>
                        <td className="p-3 text-right">
                          {hasAdminPermission(admin, 'visits:manage') && (
                            <div className="inline-flex gap-1">
                              <button
                                type="button"
                                onClick={() =>
                                  void postAction(
                                    'operations',
                                    'upsert_visit',
                                    { ...v, status: 'Confirmed', notifyParties: true },
                                    `Confirmed visit ${v.id} and notified buyer.`
                                  )
                                }
                                className="rounded bg-emerald-700 px-2.5 py-1 text-[11px] font-semibold text-white"
                              >
                                Confirm
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  void postAction(
                                    'operations',
                                    'upsert_visit',
                                    { ...v, status: 'Completed' },
                                    `Marked visit ${v.id} completed.`
                                  )
                                }
                                className="rounded border border-[#E6DEC8] bg-[#FBF8F1] px-2 py-1 text-[11px] font-semibold"
                              >
                                Complete
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  void postAction(
                                    'operations',
                                    'upsert_visit',
                                    { ...v, status: 'Cancelled', notifyParties: true },
                                    `Cancelled visit ${v.id}.`
                                  )
                                }
                                className="rounded bg-red-100 px-2 py-1 text-[11px] font-semibold text-red-800"
                              >
                                Cancel
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* =====================================================================
          SECTION 17: BOOKINGS, PAYMENTS AND TRANSACTIONS
      ===================================================================== */}
      {mode === 'bookings' && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E6DEC8] bg-white p-5 shadow-xs">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#926C15]">
                Sales Desk &amp; Instalment Reference Ledger
              </span>
              <h1 className="mt-1 text-2xl font-bold text-[#1C1710]">
                Bookings, Payments &amp; Transactions ({bookings.length})
              </h1>
              <p className="text-xs text-[#6B5E48]">
                Verify NEFT/RTGS/UPI transaction references, generate branded receipts, review disputes, and record authorized refunds. Sensitive card numbers, CVVs, or banking credentials are never stored.
              </p>
            </div>
            <div className="flex gap-2">
              <a
                href="/api/admin/governance?domain=reports&reportType=transactions&format=csv"
                className="rounded-xl border border-[#E6DEC8] bg-[#FBF8F1] px-3.5 py-2 text-xs font-semibold text-[#1C1710]"
              >
                Export Financial CSV
              </a>
              {hasAdminPermission(admin, 'bookings:manage') && (
                <button
                  type="button"
                  onClick={() =>
                    setBookingModal({
                      userName: '',
                      userEmail: '',
                      sellerName: 'Verified Seller',
                      propertyId: 'prop-booking',
                      propertyName: '',
                      bookingAmountInr: 250000,
                      paymentMethod: 'NEFT / RTGS',
                      paymentStatus: 'Completed',
                      bookingStatus: 'Confirmed',
                      verifiedReference: true,
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#926C15] px-4 py-2 text-xs font-semibold text-white"
                >
                  <Plus size={14} /> Record Booking Reference
                </button>
              )}
            </div>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-[#E6DEC8] bg-white shadow-xs">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E6DEC8] bg-[#F5EFE0] text-[11px] font-bold uppercase text-[#5C4A26]">
                <tr>
                  <th className="p-3">Booking &amp; Invoice</th>
                  <th className="p-3">Buyer &amp; Seller</th>
                  <th className="p-3">Property</th>
                  <th className="p-3">Amount &amp; Reference</th>
                  <th className="p-3">Status / Refund</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6DEC8]/70">
                {bookings.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-8 text-center text-[#6B5E48]">
                      No booking transaction references recorded yet. Click “Record Booking Reference” to log a verified bank/milestone receipt.
                    </td>
                  </tr>
                ) : (
                  bookings.map((b) => (
                    <tr key={b.id} className="hover:bg-[#FBF8F1]">
                      <td className="p-3">
                        <div className="font-bold text-[#1C1710]">{b.id}</div>
                        <div className="text-[11px] font-mono text-[#6B5E48]">{b.invoiceNumber}</div>
                      </td>
                      <td className="p-3">
                        <div className="font-medium">{b.userName}</div>
                        <div className="text-[11px] text-[#6B5E48]">Seller: {b.sellerName}</div>
                      </td>
                      <td className="p-3 font-medium">{b.propertyName}</td>
                      <td className="p-3">
                        <div className="font-bold text-[#926C15]">
                          ₹{b.bookingAmountInr.toLocaleString('en-IN')}
                        </div>
                        <div className="text-[10.5px] font-mono text-[#6B5E48]">
                          {b.transactionId} · {b.paymentMethod}
                        </div>
                      </td>
                      <td className="p-3">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            b.paymentStatus === 'Completed'
                              ? 'bg-emerald-100 text-emerald-900'
                              : b.paymentStatus === 'Refunded'
                                ? 'bg-gray-200 text-gray-800'
                                : 'bg-amber-100 text-amber-900'
                          }`}
                        >
                          {b.paymentStatus}
                        </span>
                        {b.refundStatus !== 'None' && (
                          <div className="mt-1 text-[10px] text-[#6B5E48]">Refund: {b.refundStatus}</div>
                        )}
                      </td>
                      <td className="p-3 text-right">
                        <div className="inline-flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => setInvoicePreview(b)}
                            className="rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-2.5 py-1 text-[11px] font-semibold"
                          >
                            Invoice / Receipt
                          </button>
                          {hasAdminPermission(admin, 'bookings:refund') && b.paymentStatus !== 'Refunded' && (
                            <button
                              type="button"
                              onClick={() =>
                                void postAction(
                                  'operations',
                                  'initiate_refund',
                                  { ...b, refundStatus: 'Processed' },
                                  `Recorded authorized refund for ${b.id}.`
                                )
                              }
                              className="rounded-lg bg-red-50 border border-red-300 px-2.5 py-1 text-[11px] font-semibold text-red-800"
                            >
                              Authorize Refund
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* =====================================================================
          SECTION 18: AI MANAGEMENT AND MONITORING (ALL 11 AI FEATURES)
      ===================================================================== */}
      {mode === 'ai' && aiData && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E6DEC8] bg-white p-5 shadow-xs">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#926C15]">
                LLM &amp; Deterministic Architectural Engine Telemetry
              </span>
              <h1 className="mt-1 text-2xl font-bold text-[#1C1710]">
                AI Management &amp; Monitoring
              </h1>
              <p className="text-xs text-[#6B5E48]">
                Provider status:{' '}
                <strong>
                  {aiData.providerConfigured
                    ? 'Groq Cloud API Active (Server-Side Key Protected)'
                    : 'Deterministic Rules Engine Active (Configure GROQ_API_KEY on server for LLM enrichment)'}
                </strong>
                . API keys are never exposed to the client or audit logs.
              </p>
            </div>

            {hasAdminPermission(admin, 'ai:manage') && (
              <button
                type="button"
                onClick={() =>
                  void postAction(
                    'governance',
                    'toggle_global',
                    { globalEnabled: !aiData.aiSettings.globalEnabled },
                    aiData.aiSettings.globalEnabled
                      ? 'Paused global AI enrichment (deterministic engine active).'
                      : 'Enabled global AI features.'
                  )
                }
                className={`rounded-xl px-4 py-2 text-xs font-semibold text-white ${
                  aiData.aiSettings.globalEnabled ? 'bg-[#926C15]' : 'bg-gray-700'
                }`}
              >
                Global AI: {aiData.aiSettings.globalEnabled ? 'ENABLED' : 'PAUSED'}
              </button>
            )}
          </div>

          {/* AI Metrics Cards */}
          <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-5">
            {[
              ['Total AI Requests', aiData.metrics.totalRequests],
              ['Successful / Fallback', aiData.metrics.successfulRequests],
              ['Failed Requests', aiData.metrics.failedRequests],
              ['Avg Response Latency', `${aiData.metrics.avgLatencyMs} ms`],
              ['Est. API Cost (USD)', `$${aiData.metrics.totalCostUsd}`],
            ].map(([lbl, val]) => (
              <div key={String(lbl)} className="rounded-2xl border border-[#E6DEC8] bg-white p-4">
                <div className="text-[11px] font-semibold text-[#6B5E48]">{lbl}</div>
                <div className="mt-1 text-xl font-bold text-[#1C1710]">{val}</div>
              </div>
            ))}
          </div>

          {/* 11 Individual AI Feature Switches & Limits */}
          <div className="rounded-2xl border border-[#E6DEC8] bg-white p-5 shadow-xs">
            <h2 className="mb-3 text-sm font-bold text-[#1C1710]">
              Feature-Level Controls, Daily Limits &amp; Fallback Policies (11 Modules)
            </h2>
            <div className="grid gap-3 md:grid-cols-2">
              {(aiData.aiSettings.features ?? []).map((feat: any) => (
                <div
                  key={feat.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-[#E6DEC8] bg-[#FBF8F1] p-3.5 text-xs"
                >
                  <div>
                    <div className="font-bold text-[#1C1710]">{feat.label}</div>
                    <div className="text-[11px] text-[#6B5E48]">
                      Model: {feat.model} · Daily Limit: {feat.dailyLimit} · Fallback: {feat.fallbackMode}
                    </div>
                  </div>
                  {hasAdminPermission(admin, 'ai:manage') && (
                    <button
                      type="button"
                      onClick={() => {
                        const updatedFeatures = aiData.aiSettings.features.map((f: any) =>
                          f.id === feat.id ? { ...f, enabled: !f.enabled } : f
                        );
                        void postAction(
                          'governance',
                          'update_features',
                          { features: updatedFeatures },
                          `${feat.enabled ? 'Disabled' : 'Enabled'} ${feat.label}.`
                        );
                      }}
                      className={`rounded-lg px-3 py-1.5 text-[11px] font-bold ${
                        feat.enabled
                          ? 'bg-emerald-700 text-white'
                          : 'border border-[#E6DEC8] bg-white text-[#6B5E48]'
                      }`}
                    >
                      {feat.enabled ? 'Enabled' : 'Disabled'}
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Recent AI Execution Logs */}
          <div className="rounded-2xl border border-[#E6DEC8] bg-white p-5 shadow-xs">
            <h2 className="mb-3 text-sm font-bold text-[#1C1710]">Recent AI &amp; Feasibility Request Logs</h2>
            {(aiData.logs ?? []).length === 0 ? (
              <p className="text-xs text-[#6B5E48]">
                No AI requests logged yet. Using Building Studio Assistant or Create Project Studio automatically populates telemetry here.
              </p>
            ) : (
              <div className="max-h-64 overflow-y-auto divide-y divide-[#E6DEC8]/60 text-xs">
                {aiData.logs.slice(0, 25).map((l: any) => (
                  <div key={l.id} className="flex items-center justify-between py-2">
                    <div>
                      <strong>{l.featureLabel}</strong> · {l.provider} ({l.model})
                      {l.summary ? ` — "${l.summary}"` : ''}
                    </div>
                    <span className="text-[11px] text-[#6B5E48]">
                      {l.status} · {l.responseTimeMs} ms
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {/* =====================================================================
          SECTION 19: REVIEWS AND RATINGS MANAGEMENT
      ===================================================================== */}
      {mode === 'reviews' && (
        <>
          <div className="rounded-2xl border border-[#E6DEC8] bg-white p-5 shadow-xs">
            <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#926C15]">
              Authentic User Feedback Governance
            </span>
            <h1 className="mt-1 text-2xl font-bold text-[#1C1710]">
              Reviews &amp; Ratings Moderation ({reviews.length})
            </h1>
            <p className="text-xs text-[#6B5E48]">
              Moderate submitted reviews across Properties, Sellers, Builders, Construction &amp; Interior services. Administrators cannot fabricate reviews or alter genuine user star ratings.
            </p>
          </div>

          {reviews.length === 0 ? (
            <div className="rounded-2xl border border-[#E6DEC8] bg-white p-10 text-center text-xs text-[#6B5E48]">
              No user reviews awaiting moderation.
            </div>
          ) : (
            <div className="space-y-3">
              {reviews.map((r) => (
                <article
                  key={r.id}
                  className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E6DEC8] bg-white p-4 shadow-xs text-xs"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-[#1C1710]">{r.entityName}</span>
                      <span className="rounded bg-[#F5EFE0] px-2 py-0.5 text-[10px] font-bold text-[#926C15]">
                        {r.entityType}
                      </span>
                      <span className="font-bold text-[#926C15]">{'★'.repeat(r.rating)}</span>
                      <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[10px] font-bold">
                        {r.moderationStatus}
                      </span>
                    </div>
                    <p className="mt-1 text-[#4F4535]">{r.content}</p>
                    <div className="mt-1 text-[11px] text-[#6B5E48]">
                      By {r.userName} · {new Date(r.submissionDate).toLocaleDateString('en-IN')}
                      {r.suspiciousPattern ? ` · ⚠ ${r.suspiciousPattern}` : ''}
                    </div>
                  </div>
                  {hasAdminPermission(admin, 'reviews:moderate') && (
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          void postAction(
                            'governance',
                            'moderate',
                            { reviewId: r.id, decision: 'Approved', reason: 'Verified authentic review' },
                            'Approved review.'
                          )
                        }
                        className="rounded-lg bg-emerald-700 px-3 py-1.5 font-semibold text-white"
                      >
                        Approve
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void postAction(
                            'governance',
                            'moderate',
                            { reviewId: r.id, decision: 'Hidden', reason: 'Hidden per content policy' },
                            'Hid abusive/flagged review.'
                          )
                        }
                        className="rounded-lg bg-amber-700 px-3 py-1.5 font-semibold text-white"
                      >
                        Hide
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void postAction(
                            'governance',
                            'moderate',
                            { reviewId: r.id, decision: 'Removed', reason: 'Spam review removed' },
                            'Removed spam review.'
                          )
                        }
                        className="rounded-lg bg-red-700 px-3 py-1.5 font-semibold text-white"
                      >
                        Remove Spam
                      </button>
                    </div>
                  )}
                </article>
              ))}
            </div>
          )}
        </>
      )}

      {/* =====================================================================
          SECTION 20: COMPLAINTS AND SUPPORT MANAGEMENT
      ===================================================================== */}
      {mode === 'support' && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E6DEC8] bg-white p-5 shadow-xs">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#926C15]">
                14 Categories · Escalation &amp; Resolution Desk
              </span>
              <h1 className="mt-1 text-2xl font-bold text-[#1C1710]">
                Complaints &amp; Support Tickets ({tickets.length})
              </h1>
              <p className="text-xs text-[#6B5E48]">
                Assign tickets to authorized staff, reply to users &amp; sellers, add internal notes, escalate critical issues, and synchronize resolution updates.
              </p>
            </div>
            <a
              href="/api/admin/governance?domain=reports&reportType=complaint_resolution&format=csv"
              className="rounded-xl border border-[#E6DEC8] bg-[#FBF8F1] px-3.5 py-2 text-xs font-semibold text-[#1C1710]"
            >
              Export Support Report
            </a>
          </div>

          <div className="flex flex-wrap gap-1.5 rounded-2xl border border-[#E6DEC8] bg-white p-3.5">
            {[
              'All',
              'Submitted',
              'Under Review',
              'Open',
              'In Progress',
              'Waiting for Professional',
              'Awaiting Response',
              'Resolved',
              'Rejected',
              'Closed',
              'Reopened',
            ].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setTicketStatusFilter(st)}
                className={`rounded-lg px-3 py-1 text-xs font-semibold ${
                  ticketStatusFilter === st ? 'bg-[#926C15] text-white' : 'bg-[#FBF8F1] text-[#4F4535]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          {tickets.filter((t) => ticketStatusFilter === 'All' || t.status === ticketStatusFilter).length === 0 ? (
            <div className="rounded-2xl border border-[#E6DEC8] bg-white p-10 text-center text-xs text-[#6B5E48]">
              No support tickets in this status queue.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-2xl border border-[#E6DEC8] bg-white shadow-xs">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#E6DEC8] bg-[#F5EFE0] text-[11px] font-bold uppercase text-[#5C4A26]">
                  <tr>
                    <th className="p-3">Ticket ID</th>
                    <th className="p-3">Professional / Firm</th>
                    <th className="p-3">Reg. ID</th>
                    <th className="p-3">Registered Email</th>
                    <th className="p-3">Issue Category</th>
                    <th className="p-3">Subject</th>
                    <th className="p-3">Priority</th>
                    <th className="p-3">Submitted Date</th>
                    <th className="p-3">Status</th>
                    <th className="p-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E6DEC8]/70">
                  {tickets
                    .filter((t) => ticketStatusFilter === 'All' || t.status === ticketStatusFilter)
                    .map((t) => (
                      <tr key={t.id} className="hover:bg-[#FBF8F1]">
                        <td className="p-3 font-mono font-bold text-[#926C15]">{t.id}</td>
                        <td className="p-3">
                          <div className="font-bold text-[#1C1710]">
                            {t.firmName || t.requesterName}
                          </div>
                          <div className="text-[11px] text-[#6B5E48]">
                            {t.requesterName} ({t.requesterRole})
                          </div>
                        </td>
                        <td className="p-3 font-mono text-[11px] text-[#926C15]">
                          {t.professionalRegistrationId || '—'}
                        </td>
                        <td className="p-3 text-[#4F4535]">{t.requesterEmail}</td>
                        <td className="p-3">
                          <div>{t.category}</div>
                          {t.relatedModule && (
                            <div className="text-[11px] text-[#6B5E48]">{t.relatedModule}</div>
                          )}
                        </td>
                        <td className="max-w-xs p-3">
                          <div className="font-semibold text-[#1C1710]">{t.subject}</div>
                          <div className="line-clamp-1 text-[11px] text-[#6B5E48]">
                            {t.description}
                          </div>
                        </td>
                        <td className="p-3">
                          <span
                            className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                              t.priority === 'Critical' || t.priority === 'High'
                                ? 'bg-red-100 text-red-900'
                                : 'bg-[#F5EFE0] text-[#926C15]'
                            }`}
                          >
                            {t.priority}
                          </span>
                        </td>
                        <td className="p-3 text-[11px] text-[#6B5E48]">
                          {new Date(t.createdAt).toLocaleDateString('en-IN')}
                        </td>
                        <td className="p-3">
                          <span className="rounded-full bg-[#F5EFE0] px-2.5 py-0.5 text-[10.5px] font-bold text-[#926C15]">
                            {t.status}
                          </span>
                        </td>
                        <td className="p-3 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setActiveTicket(t);
                              setTicketReply('');
                              setTicketInternalNote('');
                            }}
                            className="rounded-xl bg-[#926C15] px-3 py-1.5 font-semibold text-white hover:bg-[#76550F]"
                          >
                            View &amp; Manage
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {/* =====================================================================
          SECTION 21 & 22: NOTIFICATIONS & 14 AUTOMATED EMAIL TEMPLATES
      ===================================================================== */}
      {mode === 'notifications' && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E6DEC8] bg-white p-5 shadow-xs">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#926C15]">
                In-App &amp; Transactional Email Communications
              </span>
              <h1 className="mt-1 text-2xl font-bold text-[#1C1710]">
                Notifications &amp; Automated Email Templates
              </h1>
              <p className="text-xs text-[#6B5E48]">
                Dispatch targeted announcements respecting user promotional preferences, and customize all 14 RealHouz branded automated email templates.
              </p>
            </div>
            <div className="inline-flex rounded-xl border border-[#E6DEC8] bg-[#FBF8F1] p-1">
              <button
                type="button"
                onClick={() => setNotifTab('dispatch')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  notifTab === 'dispatch' ? 'bg-[#926C15] text-white' : 'text-[#4F4535]'
                }`}
              >
                Dispatch &amp; Delivery Log ({notifications.length})
              </button>
              <button
                type="button"
                onClick={() => setNotifTab('templates')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                  notifTab === 'templates' ? 'bg-[#926C15] text-white' : 'text-[#4F4535]'
                }`}
              >
                14 Automated Email Templates
              </button>
            </div>
          </div>

          {notifTab === 'dispatch' ? (
            <div className="grid gap-5 lg:grid-cols-[1fr_1.2fr]">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await postAction(
                    'governance',
                    'send_notification',
                    notifForm,
                    `Notification "${notifForm.title}" dispatched (${notifForm.audience}).`
                  );
                  setNotifForm({ ...notifForm, title: '', message: '' });
                }}
                className="rounded-2xl border border-[#E6DEC8] bg-white p-5 shadow-xs space-y-3 text-xs"
              >
                <h2 className="text-sm font-bold text-[#1C1710]">Create &amp; Send Notification</h2>
                <label className="block font-semibold">
                  Target Audience
                  <select
                    value={notifForm.audience}
                    onChange={(e) => setNotifForm({ ...notifForm, audience: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-3 py-2"
                  >
                    {[
                      'All users',
                      'All sellers',
                      'Approved sellers',
                      'Pending sellers',
                      'Users with active projects',
                      'Builders and contractors',
                    ].map((a) => (
                      <option key={a} value={a}>
                        {a}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block font-semibold">
                  Notification Type
                  <select
                    value={notifForm.notificationType}
                    onChange={(e) => setNotifForm({ ...notifForm, notificationType: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-3 py-2"
                  >
                    {[
                      'General announcements',
                      'Seller approval updates',
                      'Property approval updates',
                      'Account warnings',
                      'Property visit reminders',
                      'Booking updates',
                      'Construction progress updates',
                      'Document expiry reminders',
                      'New feature announcements',
                      'Scheduled maintenance notices',
                      'Support ticket updates',
                    ].map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="block font-semibold">
                  Title / Email Subject
                  <input
                    required
                    value={notifForm.title}
                    onChange={(e) => setNotifForm({ ...notifForm, title: e.target.value })}
                    placeholder="e.g., Scheduled Maintenance Window"
                    className="mt-1 w-full rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-3 py-2"
                  />
                </label>
                <label className="block font-semibold">
                  Message Content
                  <textarea
                    rows={4}
                    required
                    value={notifForm.message}
                    onChange={(e) => setNotifForm({ ...notifForm, message: e.target.value })}
                    placeholder="Write clear operational communication…"
                    className="mt-1 w-full rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] p-2.5"
                  />
                </label>
                <label className="block font-semibold">
                  Schedule Announcement (Optional — leave blank to send immediately)
                  <input
                    type="datetime-local"
                    value={notifForm.scheduledFor}
                    onChange={(e) => setNotifForm({ ...notifForm, scheduledFor: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-3 py-2"
                  />
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={notifForm.promotional}
                    onChange={(e) => setNotifForm({ ...notifForm, promotional: e.target.checked })}
                    className="accent-[#926C15]"
                  />
                  <span>Non-essential promotional message (honors user opt-out preferences)</span>
                </label>
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full rounded-xl bg-[#926C15] py-2.5 font-semibold text-white hover:bg-[#76550F]"
                >
                  {notifForm.scheduledFor ? 'Schedule Notification' : 'Send Immediate Notification'}
                </button>
              </form>

              <div className="rounded-2xl border border-[#E6DEC8] bg-white p-5 shadow-xs space-y-3">
                <h2 className="text-sm font-bold text-[#1C1710]">Delivery History &amp; Read Tracking</h2>
                {notifications.length === 0 ? (
                  <p className="text-xs text-[#6B5E48]">No notifications dispatched yet.</p>
                ) : (
                  <div className="max-h-[460px] space-y-2.5 overflow-y-auto">
                    {notifications.map((n) => (
                      <div key={n.id} className="rounded-xl border border-[#E6DEC8] bg-[#FBF8F1] p-3 text-xs">
                        <div className="flex justify-between font-bold text-[#1C1710]">
                          <span>{n.title}</span>
                          <span className="text-[#926C15]">{n.deliveryStatus}</span>
                        </div>
                        <p className="mt-1 text-[#4F4535]">{n.message}</p>
                        <div className="mt-1.5 text-[11px] text-[#6B5E48]">
                          Audience: {n.audience} ({n.recipientCount} recipients) · Channels:{' '}
                          {n.channels.join(', ')} · {new Date(n.createdAt).toLocaleString('en-IN')}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {templates.map((tpl) => (
                <article
                  key={tpl.id}
                  className="rounded-2xl border border-[#E6DEC8] bg-white p-4 shadow-xs space-y-2 text-xs"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <span className="text-[10px] font-bold uppercase text-[#926C15]">{tpl.slug}</span>
                      <h3 className="text-sm font-bold text-[#1C1710]">{tpl.name}</h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTemplate(tpl)}
                      className="rounded-lg border border-[#926C15] bg-[#F5EFE0] px-3 py-1 font-semibold text-[#1C1710]"
                    >
                      Edit &amp; Preview
                    </button>
                  </div>
                  <div className="font-semibold text-[#4F4535]">Subject: {tpl.subject}</div>
                  <pre className="whitespace-pre-wrap rounded-lg bg-[#FBF8F1] border border-[#E6DEC8] p-2.5 font-sans text-[11px] text-[#4F4535] max-h-28 overflow-y-auto">
                    {tpl.bodyText}
                  </pre>
                </article>
              ))}
            </div>
          )}
        </>
      )}

      {/* SUPPORT TICKET WORKSPACE MODAL */}
      {activeTicket && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#E6DEC8] bg-white p-6 shadow-2xl space-y-4 text-xs">
            <div className="flex items-start justify-between border-b border-[#E6DEC8] pb-3">
              <div>
                <span className="text-[10px] font-bold uppercase text-[#926C15]">
                  {activeTicket.id} · {activeTicket.category}
                </span>
                <h3 className="text-lg font-bold text-[#1C1710]">{activeTicket.subject}</h3>
                <p className="text-[#6B5E48]">
                  From {activeTicket.requesterName} ({activeTicket.requesterEmail})
                </p>
              </div>
              <button type="button" onClick={() => setActiveTicket(null)}>
                <X size={18} />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <label className="font-semibold">
                Status
                <select
                  value={activeTicket.status}
                  onChange={(e) => setActiveTicket({ ...activeTicket, status: e.target.value as any })}
                  className="mt-1 w-full rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-2.5 py-1.5"
                >
                  {[
                    'Submitted',
                    'Under Review',
                    'Open',
                    'In Progress',
                    'Waiting for Professional',
                    'Awaiting Response',
                    'Resolved',
                    'Rejected',
                    'Closed',
                    'Reopened',
                  ].map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>
              <label className="font-semibold">
                Priority
                <select
                  value={activeTicket.priority}
                  onChange={(e) => setActiveTicket({ ...activeTicket, priority: e.target.value as any })}
                  className="mt-1 w-full rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-2.5 py-1.5"
                >
                  {['Low', 'Medium', 'High', 'Critical'].map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </label>
              <label className="font-semibold">
                Assigned Administrator
                <select
                  value={activeTicket.assignedAdmin || ''}
                  onChange={(e) => setActiveTicket({ ...activeTicket, assignedAdmin: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-2.5 py-1.5"
                >
                  <option value="">Unassigned</option>
                  {staffAdmins.map((a) => (
                    <option key={a.id} value={a.fullName}>
                      {a.fullName} ({a.roleLabel})
                    </option>
                  ))}
                </select>
              </label>
            </div>

            {activeTicket.attachmentRefs && activeTicket.attachmentRefs.length > 0 && (
              <div className="rounded-xl border border-[#E6DEC8] bg-[#FBF8F1] p-3">
                <div className="font-bold text-[#926C15]">Attachments</div>
                <div className="mt-1.5 flex flex-wrap gap-2">
                  {activeTicket.attachmentRefs.map((att) => (
                    <a
                      key={att.id}
                      href={att.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded-lg border border-[#E6DEC8] bg-white px-2.5 py-1 font-semibold text-[#926C15] hover:underline"
                    >
                      {att.name}
                    </a>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-2 rounded-xl border border-[#E6DEC8] bg-[#FBF8F1] p-3 max-h-48 overflow-y-auto">
              <div className="font-bold text-[#926C15]">Conversation Thread</div>
              {activeTicket.conversation.map((c) => (
                <div key={c.id} className="rounded-lg bg-white border border-[#E6DEC8] p-2.5">
                  <div className="flex justify-between font-bold">
                    <span>{c.senderName} ({c.senderRole})</span>
                    <span className="text-[10px] text-[#6B5E48]">{new Date(c.timestamp).toLocaleString('en-IN')}</span>
                  </div>
                  <p className="mt-1 whitespace-pre-wrap text-[#4F4535]">{c.message}</p>
                </div>
              ))}
            </div>

            {activeTicket.internalNotes.length > 0 && (
              <div className="space-y-1.5 rounded-xl border border-amber-200 bg-amber-50/50 p-3">
                <div className="font-bold text-amber-900">Internal Admin Notes</div>
                {activeTicket.internalNotes.map((n) => (
                  <div key={n.id} className="text-[11px] text-[#4F4535]">
                    <strong>{n.adminName}</strong> ({new Date(n.timestamp).toLocaleString('en-IN')}): {n.note}
                  </div>
                ))}
              </div>
            )}

            <label className="block font-semibold">
              Reply to Requester (Synchronizes to user notifications &amp; email)
              <textarea
                rows={3}
                value={ticketReply}
                onChange={(e) => setTicketReply(e.target.value)}
                placeholder="Write official support response or request additional evidence…"
                className="mt-1 w-full rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] p-2.5"
              />
            </label>

            <label className="block font-semibold">
              Internal Staff Note (Admin-only)
              <input
                value={ticketInternalNote}
                onChange={(e) => setTicketInternalNote(e.target.value)}
                placeholder="Internal investigation remark…"
                className="mt-1 w-full rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-3 py-1.5"
              />
            </label>

            <div className="flex flex-wrap justify-between gap-2">
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    await postAction(
                      'governance',
                      'update_ticket',
                      {
                        ticketId: activeTicket.id,
                        status: 'Resolved',
                        priority: activeTicket.priority,
                        assignedAdmin: activeTicket.assignedAdmin,
                        replyMessage: ticketReply.trim() || 'Your support ticket has been resolved.',
                        internalNote: ticketInternalNote.trim() || undefined,
                      },
                      `Resolved support ticket ${activeTicket.id}.`
                    );
                    setActiveTicket(null);
                  }}
                  className="rounded-lg bg-emerald-700 px-3 py-2 font-semibold text-white hover:bg-emerald-800"
                >
                  Resolve Ticket
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    await postAction(
                      'governance',
                      'update_ticket',
                      {
                        ticketId: activeTicket.id,
                        status: 'Closed',
                        priority: activeTicket.priority,
                        assignedAdmin: activeTicket.assignedAdmin,
                        internalNote: ticketInternalNote.trim() || undefined,
                      },
                      `Closed support ticket ${activeTicket.id}.`
                    );
                    setActiveTicket(null);
                  }}
                  className="rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-3 py-2 font-semibold text-[#4F4535]"
                >
                  Close Ticket
                </button>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTicket(null)}
                  className="rounded-lg border border-[#E6DEC8] px-4 py-2 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    await postAction(
                      'governance',
                      'update_ticket',
                      {
                        ticketId: activeTicket.id,
                        status: activeTicket.status,
                        priority: activeTicket.priority,
                        assignedAdmin: activeTicket.assignedAdmin,
                        replyMessage: ticketReply.trim() || undefined,
                        internalNote: ticketInternalNote.trim() || undefined,
                      },
                      `Updated support ticket ${activeTicket.id}.`
                    );
                    setActiveTicket(null);
                  }}
                  className="rounded-lg bg-[#926C15] px-4 py-2 font-semibold text-white"
                >
                  Save &amp; Send Update
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* BOOKING RECORD MODAL */}
      {bookingModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-[#E6DEC8] bg-white p-6 shadow-2xl space-y-4 text-xs">
            <h3 className="text-base font-bold text-[#1C1710]">Record Verified Booking Transaction</h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="font-semibold">
                Buyer Name
                <input
                  value={bookingModal.userName || ''}
                  onChange={(e) => setBookingModal({ ...bookingModal, userName: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-3 py-2"
                />
              </label>
              <label className="font-semibold">
                Buyer Email
                <input
                  value={bookingModal.userEmail || ''}
                  onChange={(e) => setBookingModal({ ...bookingModal, userEmail: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-3 py-2"
                />
              </label>
              <label className="font-semibold sm:col-span-2">
                Property Name
                <input
                  value={bookingModal.propertyName || ''}
                  onChange={(e) => setBookingModal({ ...bookingModal, propertyName: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-3 py-2"
                />
              </label>
              <label className="font-semibold">
                Booking Amount (INR)
                <input
                  type="number"
                  value={bookingModal.bookingAmountInr ?? 100000}
                  onChange={(e) =>
                    setBookingModal({ ...bookingModal, bookingAmountInr: Number(e.target.value) })
                  }
                  className="mt-1 w-full rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-3 py-2"
                />
              </label>
              <label className="font-semibold">
                Bank / UPI Reference ID
                <input
                  value={bookingModal.transactionId || ''}
                  onChange={(e) => setBookingModal({ ...bookingModal, transactionId: e.target.value })}
                  placeholder="UTR / Reference #"
                  className="mt-1 w-full rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-3 py-2"
                />
              </label>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setBookingModal(null)}
                className="rounded-lg border border-[#E6DEC8] px-4 py-2 font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await postAction(
                    'operations',
                    'upsert_booking',
                    bookingModal,
                    'Recorded booking transaction reference.'
                  );
                  setBookingModal(null);
                }}
                className="rounded-lg bg-[#926C15] px-4 py-2 font-semibold text-white"
              >
                Save Booking
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BRANDED INVOICE / RECEIPT MODAL */}
      {invoicePreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-[#E6DEC8] bg-white p-6 shadow-2xl space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-[#E6DEC8] pb-3">
              <div>
                <div className="text-base font-bold text-[#1C1710]">
                  Real<span className="text-[#926C15]">Houz</span> · Official Booking Receipt
                </div>
                <div className="text-[11px] text-[#5C4A26]">From finding land to building dreams</div>
              </div>
              <span className="font-mono font-bold text-[#926C15]">{invoicePreview.invoiceNumber}</span>
            </div>
            <div className="space-y-1.5 rounded-xl border border-[#E6DEC8] bg-[#FBF8F1] p-4">
              <div><strong>Booking ID:</strong> {invoicePreview.id}</div>
              <div><strong>Customer:</strong> {invoicePreview.userName} ({invoicePreview.userEmail})</div>
              <div><strong>Property:</strong> {invoicePreview.propertyName}</div>
              <div><strong>Transaction Reference:</strong> {invoicePreview.transactionId} ({invoicePreview.paymentMethod})</div>
              <div><strong>Amount Recorded:</strong> ₹{invoicePreview.bookingAmountInr.toLocaleString('en-IN')}</div>
              <div><strong>Status:</strong> {invoicePreview.paymentStatus}</div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#926C15] px-4 py-2 font-semibold text-white"
              >
                <Printer size={14} /> Print / Save PDF
              </button>
              <button
                type="button"
                onClick={() => setInvoicePreview(null)}
                className="rounded-lg border border-[#E6DEC8] px-4 py-2 font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* AUTOMATED EMAIL TEMPLATE EDITOR MODAL */}
      {activeTemplate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[#E6DEC8] bg-white p-6 shadow-2xl space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-[#E6DEC8] pb-3">
              <div>
                <span className="text-[10px] font-bold uppercase text-[#926C15]">
                  Branded RealHouz Email Template
                </span>
                <h3 className="text-base font-bold text-[#1C1710]">{activeTemplate.name}</h3>
              </div>
              <button type="button" onClick={() => setActiveTemplate(null)}>
                <X size={18} />
              </button>
            </div>
            <div className="text-[11px] text-[#6B5E48]">
              Available Placeholders: {activeTemplate.variables.map((v) => `{{${v}}}`).join(', ')}
            </div>
            <label className="block font-semibold">
              Email Subject
              <input
                value={activeTemplate.subject}
                onChange={(e) => setActiveTemplate({ ...activeTemplate, subject: e.target.value })}
                className="mt-1 w-full rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-3 py-2"
              />
            </label>
            <label className="block font-semibold">
              Body Copy (Automatically wrapped in RealHouz Gold &amp; Champagne HTML header with Logo &amp; Tagline)
              <textarea
                rows={8}
                value={activeTemplate.bodyText}
                onChange={(e) => setActiveTemplate({ ...activeTemplate, bodyText: e.target.value })}
                className="mt-1 w-full rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] p-3 font-mono text-[11.5px]"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setActiveTemplate(null)}
                className="rounded-lg border border-[#E6DEC8] px-4 py-2 font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  await postAction(
                    'governance',
                    'update_template',
                    activeTemplate,
                    `Saved automated email template "${activeTemplate.name}".`
                  );
                  setActiveTemplate(null);
                }}
                className="rounded-lg bg-[#926C15] px-4 py-2 font-semibold text-white"
              >
                Save Template
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
