'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Download,
  Eye,
  FileText,
  RefreshCw,
  Search,
  ShieldAlert,
  UserCheck,
  X,
  ZoomIn,
  ZoomOut,
  RotateCw,
} from 'lucide-react';
import { hasAdminPermission } from '@/lib/admin-rbac';
import type { AdminAccountDTO } from '@/lib/admin-types';
import { getCategoryDef } from '@/lib/professional-catalog';
import type { AdminProfessionalDTO } from '@/lib/professional-store';

const TABS = [
  { id: 'all', label: 'All Professionals' },
  { id: 'builders', label: 'Builders & Contractors' },
  { id: 'architects', label: 'Architects & Engineers' },
  { id: 'interiors', label: 'Interior Designers & Decorators' },
  { id: 'materials', label: 'Material Suppliers & Vendors' },
  { id: 'Pending', label: 'Pending Requests' },
  { id: 'Under Review', label: 'Under Review' },
  { id: 'Approved', label: 'Approved Professionals' },
  { id: 'Rejected', label: 'Rejected Requests' },
  { id: 'Additional Documents Required', label: 'Additional Documents Required' },
  { id: 'Suspended', label: 'Suspended Professionals' },
] as const;

export default function ProfessionalsView({
  admin,
  onRefreshBadges,
  notify,
}: {
  admin: AdminAccountDTO;
  onRefreshBadges: () => Promise<void>;
  notify: (msg: string) => void;
}) {
  const [items, setItems] = useState<AdminProfessionalDTO[]>([]);
  const [stats, setStats] = useState<Record<string, number>>({});
  const [emailLogs, setEmailLogs] = useState<
    Array<{
      id: string;
      recipientEmail: string;
      subject: string;
      template: string;
      relatedProfessionalId?: string;
      relatedAdminAction?: string;
      status: 'Pending' | 'Accepted by provider' | 'Failed' | 'Retry Scheduled';
      provider: string;
      providerMessageId?: string;
      errorDetails?: string;
      sentAt?: string;
      lastAttemptAt: string;
      retryCount: number;
    }>
  >([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [activeTab, setActiveTab] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [subcategoryFilter, setSubcategoryFilter] = useState('');
  const [locationFilter, setLocationFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');

  const [detail, setDetail] = useState<AdminProfessionalDTO | null>(null);
  const [noteInput, setNoteInput] = useState('');

  const [reasonModal, setReasonModal] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    action: 'Reject' | 'Request Additional Documents' | 'Request Corrections' | 'Suspend' | 'Block';
    id: string;
    proName: string;
    proFirm?: string;
    regId: string;
    email: string;
  } | null>(null);
  const [reasonInput, setReasonInput] = useState('');
  const [docsSelected, setDocsSelected] = useState<string[]>([]);
  const [customDocInput, setCustomDocInput] = useState('');
  const [correctionCategory, setCorrectionCategory] = useState('Profile & Firm Details');
  const [correctionFields, setCorrectionFields] = useState<string[]>([]);
  const [instructionsInput, setInstructionsInput] = useState('');
  const [deadlineInput, setDeadlineInput] = useState('');

  const [docPreview, setDocPreview] = useState<{
    proId: string;
    proName: string;
    docKey: string;
    label: string;
    mimeType: string;
    url: string;
    status: string;
    notes: string;
  } | null>(null);
  const [docZoom, setDocZoom] = useState(100);
  const [docRotation, setDocRotation] = useState(0);
  const [docNoteDraft, setDocNoteDraft] = useState('');

  const canApprove = hasAdminPermission(admin, 'sellers:approve');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/professionals', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setItems(data.professionals || []);
        setStats(data.stats || {});
        setEmailLogs(data.emailLogs || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const subQ = subcategoryFilter.trim().toLowerCase();
    const locQ = locationFilter.trim().toLowerCase();

    return items.filter((p) => {
      if (activeTab === 'builders' || activeTab === 'architects' || activeTab === 'interiors' || activeTab === 'materials') {
        if (p.category !== activeTab) return false;
      } else if (activeTab === 'Suspended') {
        if (p.accountStatus !== 'Suspended' && p.accountStatus !== 'Blocked') return false;
      } else if (activeTab !== 'all') {
        if (p.status !== activeTab) return false;
      }

      if (subQ && !p.primarySubcategory.toLowerCase().includes(subQ) && !p.subcategories.some((s) => s.toLowerCase().includes(subQ))) {
        return false;
      }
      if (locQ && !`${p.city} ${p.district} ${p.locality} ${p.serviceLocations.join(' ')}`.toLowerCase().includes(locQ)) {
        return false;
      }
      if (dateFilter && !p.createdAt.startsWith(dateFilter)) {
        return false;
      }
      if (q) {
        const hay = `${p.registrationId} ${p.fullName} ${p.companyName || ''} ${p.email} ${p.phone} ${p.primarySubcategory} ${p.city}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, activeTab, search, subcategoryFilter, locationFilter, dateFilter]);

  async function runAction(payload: Record<string, unknown>, successMsg: string) {
    setBusy(true);
    try {
      const res = await fetch('/api/admin/professionals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || 'Action failed.');
        return;
      }
      let finalMsg = successMsg;
      if (data.deduplicated) {
        finalMsg = `${successMsg} Duplicate email prevented (already sent recently).`;
      } else if (data.emailNotification) {
        const em = data.emailNotification;
        if (em.status === 'sent') {
          finalMsg = `${successMsg} Email accepted by provider (${em.provider}${em.messageId ? `, ID: ${em.messageId}` : ''}).`;
        } else if (em.status === 'failed') {
          finalMsg = `${successMsg} Warning: Email delivery failed (${em.error || 'Provider error'}). You can retry from the Email Log.`;
        }
      }
      notify(finalMsg);
      await load();
      await onRefreshBadges();
      if (detail && data.professional && detail.id === data.professional.id) {
        setDetail(data.professional);
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#926C15]">
            BuildConnect Network Verification
          </span>
          <h1 className="text-2xl font-bold text-[#1C1710]">BuildConnect Professionals</h1>
          <p className="text-xs text-[#6B5E48]">
            Verify credentials, review category-specific documents, and approve or manage professional accounts.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2 text-xs font-semibold text-[#1C1710] hover:border-[#926C15]"
        >
          <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
        </button>
      </div>

      {/* Statistics Cards */}
      <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {[
          { label: 'Total Registered', val: stats.total ?? 0 },
          { label: 'Builders & Contractors', val: stats.builders ?? 0 },
          { label: 'Architects & Engineers', val: stats.architects ?? 0 },
          { label: 'Interior Designers', val: stats.interiors ?? 0 },
          { label: 'Material Suppliers', val: stats.materials ?? 0 },
          { label: 'Pending Approval', val: stats.pending ?? 0 },
          { label: 'Approved Professionals', val: stats.approved ?? 0 },
          { label: 'Rejected Requests', val: stats.rejected ?? 0 },
          { label: 'Suspended / Blocked', val: stats.suspended ?? 0 },
        ].map((card) => (
          <div
            key={card.label}
            className="rounded-xl border border-[#E6DEC8] bg-white px-4 py-3 shadow-xs"
          >
            <span className="text-[11px] font-semibold text-[#6B5E48]">{card.label}</span>
            <div className="mt-1 text-xl font-bold text-[#1C1710]">{card.val}</div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-1.5 rounded-2xl border border-[#E6DEC8] bg-white p-2">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
              activeTab === t.id
                ? 'bg-[#926C15] text-white'
                : 'text-[#4F4535] hover:bg-[#FBF8F1]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Search & Filters */}
      <div className="grid gap-3 rounded-2xl border border-[#E6DEC8] bg-white p-4 sm:grid-cols-4">
        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B5E48]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ID, name, email, phone..."
            className="w-full rounded-xl border border-[#E6DEC8] py-2 pl-8 pr-3 text-xs"
          />
        </div>
        <input
          type="text"
          value={subcategoryFilter}
          onChange={(e) => setSubcategoryFilter(e.target.value)}
          placeholder="Filter by subcategory..."
          className="rounded-xl border border-[#E6DEC8] px-3 py-2 text-xs"
        />
        <input
          type="text"
          value={locationFilter}
          onChange={(e) => setLocationFilter(e.target.value)}
          placeholder="Filter by city / district..."
          className="rounded-xl border border-[#E6DEC8] px-3 py-2 text-xs"
        />
        <input
          type="date"
          value={dateFilter}
          onChange={(e) => setDateFilter(e.target.value)}
          className="rounded-xl border border-[#E6DEC8] px-3 py-2 text-xs"
        />
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-2xl border border-[#E6DEC8] bg-white shadow-xs">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#E6DEC8] bg-[#FBF8F1] text-[11px] uppercase tracking-wider text-[#6B5E48]">
            <tr>
              <th className="px-4 py-3">Reg. ID</th>
              <th className="px-4 py-3">Professional / Firm</th>
              <th className="px-4 py-3">Category &amp; Subcategory</th>
              <th className="px-4 py-3">Location</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Submitted</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0EAE0]">
            {loading ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-[#6B5E48]">
                  Loading professional registrations…
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-[#6B5E48]">
                  No professional registrations match the current filters.
                </td>
              </tr>
            ) : (
              filtered.map((p) => {
                const cat = getCategoryDef(p.category);
                return (
                  <tr key={p.id} className="hover:bg-[#FBF8F1]/60">
                    <td className="px-4 py-3 font-mono font-bold text-[#926C15]">
                      {p.registrationId}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-bold text-[#1C1710]">{p.fullName}</div>
                      {p.companyName && (
                        <div className="text-[11px] text-[#4F4535]">{p.companyName}</div>
                      )}
                      <div className="text-[11px] text-[#6B5E48]">
                        {p.email} · {p.phone}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-[#1C1710]">{cat.shortLabel}</div>
                      <div className="text-[11px] text-[#6B5E48]">{p.primarySubcategory}</div>
                    </td>
                    <td className="px-4 py-3 text-[#4F4535]">
                      {p.city}, {p.district}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          p.status === 'Approved'
                            ? 'bg-emerald-50 text-emerald-700'
                            : p.status === 'Rejected'
                              ? 'bg-red-50 text-red-700'
                              : p.status === 'Additional Documents Required'
                                ? 'bg-amber-50 text-amber-800'
                                : 'bg-[#F5EFE0] text-[#926C15]'
                        }`}
                      >
                        {p.status}
                      </span>
                      <div className="mt-0.5 text-[10px] text-[#6B5E48]">
                        Account: {p.accountStatus}
                      </div>
                      {p.emailNotification && (
                        <div className="mt-1 flex flex-wrap items-center gap-1">
                          <span
                            className={`inline-flex rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                              p.emailNotification.status === 'sent'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-red-50 text-red-700'
                            }`}
                          >
                            Email:{' '}
                            {p.emailNotification.deliveryState ||
                              (p.emailNotification.status === 'sent'
                                ? 'Accepted by provider'
                                : 'Failed')}
                          </span>
                          {p.emailNotification.status === 'failed' && p.emailNotification.logId && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                void runAction(
                                  {
                                    id: p.id,
                                    action: 'Retry Email',
                                    emailLogId: p.emailNotification?.logId,
                                  },
                                  `Retried email to ${p.email}.`
                                )
                              }
                              className="rounded bg-[#926C15] px-1.5 py-0.5 text-[10px] font-semibold text-white hover:bg-[#76550F]"
                            >
                              Retry
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-[#6B5E48]">
                      {new Date(p.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex flex-wrap justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setDetail(p);
                            setNoteInput(p.verificationNotes || '');
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#E6DEC8] bg-white px-2.5 py-1 font-semibold text-[#1C1710] hover:border-[#926C15]"
                        >
                          <Eye size={12} /> View Complete Details
                        </button>
                        {canApprove && p.status !== 'Approved' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              void runAction(
                                { id: p.id, action: 'Approve' },
                                `Approved ${p.fullName} and activated BuildConnect profile.`
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1 font-semibold text-white hover:bg-emerald-800"
                          >
                            <CheckCircle2 size={12} /> Approve
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Complete Details Modal */}
      {detail && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#E6DEC8] bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E6DEC8] bg-[#FBF8F1] px-6 py-4">
              <div>
                <span className="font-mono text-xs font-bold text-[#926C15]">
                  {detail.registrationId} · {getCategoryDef(detail.category).label}
                </span>
                <h2 className="text-lg font-bold text-[#1C1710]">
                  {detail.fullName} {detail.companyName ? `(${detail.companyName})` : ''}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setDetail(null)}
                className="rounded-lg p-1.5 text-[#6B5E48] hover:bg-white"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 space-y-5 overflow-y-auto p-6 text-xs">
              {/* Summary Grid */}
              <div className="grid gap-3 rounded-xl border border-[#E6DEC8] bg-[#FBF8F1] p-4 sm:grid-cols-3">
                <div>
                  <span className="text-[#6B5E48]">Primary Subcategory</span>
                  <p className="font-bold text-[#1C1710]">{detail.primarySubcategory}</p>
                </div>
                <div>
                  <span className="text-[#6B5E48]">All Specializations</span>
                  <p className="font-bold text-[#1C1710]">{detail.subcategories.join(', ')}</p>
                </div>
                <div>
                  <span className="text-[#6B5E48]">Registration Type</span>
                  <p className="font-bold text-[#1C1710]">{detail.registrationType}</p>
                </div>
                <div>
                  <span className="text-[#6B5E48]">Email &amp; Phone</span>
                  <p className="font-bold text-[#1C1710]">
                    {detail.email} · {detail.phone}
                  </p>
                </div>
                <div>
                  <span className="text-[#6B5E48]">Experience &amp; Designation</span>
                  <p className="font-bold text-[#1C1710]">
                    {detail.designation} ({detail.yearsOfExperience} yrs)
                  </p>
                </div>
                <div>
                  <span className="text-[#6B5E48]">Location &amp; Coverage</span>
                  <p className="font-bold text-[#1C1710]">
                    {detail.locality}, {detail.city}, {detail.district} ({detail.maxCoverageDistanceKm} km)
                  </p>
                </div>
              </div>

              <div>
                <h3 className="font-bold text-[#1C1710]">Description &amp; Services</h3>
                <p className="mt-1 text-[#4F4535]">{detail.description}</p>
                <p className="mt-1 text-[#6B5E48]">
                  <strong>Services:</strong> {detail.servicesProvided.join(', ')}
                </p>
                <p className="mt-1 text-[#6B5E48]">
                  <strong>Service Locations:</strong> {detail.serviceLocations.join(', ')}
                </p>
              </div>

              {/* Category-Specific Details */}
              {Object.keys(detail.categoryDetails || {}).length > 0 && (
                <div>
                  <h3 className="font-bold text-[#1C1710]">Category-Specific Details</h3>
                  <div className="mt-2 grid gap-2 rounded-xl border border-[#E6DEC8] p-3 sm:grid-cols-3">
                    {Object.entries(detail.categoryDetails).map(([k, v]) => (
                      <div key={k}>
                        <span className="text-[11px] text-[#6B5E48]">{k}</span>
                        <p className="font-semibold text-[#1C1710]">{String(v || '—')}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Product Catalogue (Materials) */}
              {detail.products.length > 0 && (
                <div>
                  <h3 className="font-bold text-[#1C1710]">
                    Material Product Catalogue ({detail.products.length})
                  </h3>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    {detail.products.map((prod) => (
                      <div key={prod.id} className="rounded-xl border border-[#E6DEC8] p-3">
                        <strong className="text-[#1C1710]">{prod.productName}</strong>
                        <p className="text-[#6B5E48]">
                          {prod.brandName} · ₹{prod.unitPrice} / {prod.measurementUnit}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Uploaded Documents */}
              <div>
                <h3 className="font-bold text-[#1C1710]">
                  Uploaded Verification Documents ({detail.documents.length})
                </h3>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {detail.documents.map((doc) => (
                    <div
                      key={doc.key}
                      className="flex items-center justify-between rounded-xl border border-[#E6DEC8] bg-[#FBF8F1] p-3"
                    >
                      <div className="min-w-0">
                        <div className="font-bold text-[#1C1710]">{doc.label}</div>
                        <div className="truncate text-[11px] text-[#6B5E48]">
                          {doc.originalName} · Status: {doc.review?.status || 'Pending'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setDocPreview({
                            proId: detail.id,
                            proName: detail.fullName,
                            docKey: doc.key,
                            label: doc.label,
                            mimeType: doc.mimeType,
                            url: doc.viewUrl,
                            status: doc.review?.status || 'Pending',
                            notes: doc.review?.notes || '',
                          });
                          setDocZoom(100);
                          setDocRotation(0);
                          setDocNoteDraft(doc.review?.notes || '');
                        }}
                        className="shrink-0 rounded-lg bg-[#926C15] px-2.5 py-1.5 font-semibold text-white hover:bg-[#76550F]"
                      >
                        Preview &amp; Verify
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Verification Notes */}
              <div className="rounded-xl border border-[#E6DEC8] p-4">
                <label className="block font-bold text-[#1C1710]">
                  Administrator Verification Notes
                  <textarea
                    rows={2}
                    value={noteInput}
                    onChange={(e) => setNoteInput(e.target.value)}
                    className="mt-1.5 w-full rounded-xl border border-[#E6DEC8] px-3 py-2 text-xs font-normal"
                    placeholder="Add internal verification notes..."
                  />
                </label>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void runAction(
                      { id: detail.id, action: 'Add Note', verificationNotes: noteInput },
                      'Verification notes saved.'
                    )
                  }
                  className="mt-2 rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-3 py-1.5 font-semibold text-[#926C15]"
                >
                  Save Verification Note
                </button>
              </div>

              {/* Verification History */}
              <div>
                <h3 className="font-bold text-[#1C1710]">Verification &amp; Decision History</h3>
                <div className="mt-2 space-y-1.5">
                  {detail.approvalHistory.map((h) => (
                    <div
                      key={h.id}
                      className="flex items-start justify-between rounded-lg border border-[#F0EAE0] px-3 py-2"
                    >
                      <div>
                        <strong className="text-[#1C1710]">{h.decision}</strong> — {h.remarks}
                        <div className="text-[11px] text-[#6B5E48]">
                          By {h.adminName} ({h.adminEmail})
                        </div>
                      </div>
                      <span className="text-[11px] text-[#6B5E48]">
                        {new Date(h.timestamp).toLocaleString()}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Email Delivery & Retry Log */}
              <div>
                <h3 className="font-bold text-[#1C1710]">Email Delivery &amp; Retry Log</h3>
                <div className="mt-2 space-y-1.5">
                  {emailLogs.filter((l) => l.relatedProfessionalId === detail.id).length === 0 ? (
                    <p className="text-[11px] text-[#6B5E48]">
                      No tracked email notifications sent for this registration yet.
                    </p>
                  ) : (
                    emailLogs
                      .filter((l) => l.relatedProfessionalId === detail.id)
                      .map((log) => (
                        <div
                          key={log.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-3 py-2"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                  log.status === 'Accepted by provider'
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : log.status === 'Failed'
                                      ? 'bg-red-100 text-red-800'
                                      : 'bg-amber-100 text-amber-800'
                                }`}
                              >
                                {log.status}
                              </span>
                              <strong className="text-[#1C1710]">{log.subject}</strong>
                            </div>
                            <div className="mt-0.5 text-[11px] text-[#6B5E48]">
                              To: {log.recipientEmail} · Provider: {log.provider}
                              {log.providerMessageId ? ` · MsgID: ${log.providerMessageId}` : ''} · Retries: {log.retryCount}
                            </div>
                            {log.errorDetails && (
                              <div className="mt-0.5 text-[11px] font-semibold text-red-700">
                                Error: {log.errorDetails}
                              </div>
                            )}
                          </div>
                          {log.status === 'Failed' && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                void runAction(
                                  { id: detail.id, action: 'Retry Email', emailLogId: log.id },
                                  `Retried email (${log.id}).`
                                )
                              }
                              className="rounded-lg bg-[#926C15] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#76550F]"
                            >
                              Retry Email
                            </button>
                          )}
                        </div>
                      ))
                  )}
                </div>
              </div>
            </div>

            {/* Footer Action Buttons */}
            {canApprove && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E6DEC8] bg-[#FBF8F1] px-6 py-3.5 text-xs">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void runAction(
                        { id: detail.id, action: 'Under Review' },
                        'Marked as Under Review.'
                      )
                    }
                    className="rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 font-semibold text-[#1C1710]"
                  >
                    Mark Under Review
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setReasonInput('');
                      setDocsSelected([]);
                      setCustomDocInput('');
                      setInstructionsInput('');
                      setDeadlineInput('');
                      setReasonModal({
                        title: 'Request Additional Documents',
                        description: 'Select the missing documents and provide clear instructions to the professional.',
                        confirmLabel: 'Send Document Request Email',
                        action: 'Request Additional Documents',
                        id: detail.id,
                        proName: detail.fullName,
                        proFirm: detail.companyName,
                        regId: detail.registrationId,
                        email: detail.email,
                      });
                    }}
                    className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 font-semibold text-amber-900"
                  >
                    Request Additional Documents
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => {
                      setReasonInput('');
                      setCorrectionCategory('Profile & Firm Details');
                      setCorrectionFields([]);
                      setInstructionsInput('');
                      setDeadlineInput('');
                      setReasonModal({
                        title: 'Request Information Corrections',
                        description: 'Specify the category, fields requiring correction, and instructions.',
                        confirmLabel: 'Send Correction Request Email',
                        action: 'Request Corrections',
                        id: detail.id,
                        proName: detail.fullName,
                        proFirm: detail.companyName,
                        regId: detail.registrationId,
                        email: detail.email,
                      });
                    }}
                    className="rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 font-semibold text-[#4F4535]"
                  >
                    Request Corrections
                  </button>
                </div>

                <div className="flex flex-wrap gap-2">
                  {detail.accountStatus === 'Suspended' || detail.accountStatus === 'Blocked' ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void runAction(
                          { id: detail.id, action: 'Reactivate' },
                          'Professional account reactivated.'
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-xl bg-emerald-700 px-3.5 py-2 font-semibold text-white"
                    >
                      <UserCheck size={14} /> Reactivate Account
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setReasonInput('');
                          setReasonModal({
                            title: 'Suspend Professional Account',
                            description: 'Provide a reason for suspending this account.',
                            confirmLabel: 'Suspend Account',
                            action: 'Suspend',
                            id: detail.id,
                            proName: detail.fullName,
                            proFirm: detail.companyName,
                            regId: detail.registrationId,
                            email: detail.email,
                          });
                        }}
                        className="inline-flex items-center gap-1 rounded-xl border border-amber-300 bg-white px-3 py-2 font-semibold text-amber-800"
                      >
                        <ShieldAlert size={14} /> Suspend
                      </button>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setReasonInput('');
                          setReasonModal({
                            title: 'Block Professional Account',
                            description: 'Provide a reason for blocking this account.',
                            confirmLabel: 'Block Account',
                            action: 'Block',
                            id: detail.id,
                            proName: detail.fullName,
                            proFirm: detail.companyName,
                            regId: detail.registrationId,
                            email: detail.email,
                          });
                        }}
                        className="inline-flex items-center gap-1 rounded-xl border border-red-200 bg-white px-3 py-2 font-semibold text-red-700"
                      >
                        <Ban size={14} /> Block
                      </button>
                    </>
                  )}

                  {detail.status !== 'Rejected' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setReasonInput('');
                        setReasonModal({
                          title: 'Reject Professional Registration',
                          description: 'Enter a clear rejection reason (included in the regret email).',
                          confirmLabel: 'Reject Registration',
                          action: 'Reject',
                          id: detail.id,
                          proName: detail.fullName,
                          proFirm: detail.companyName,
                          regId: detail.registrationId,
                          email: detail.email,
                        });
                      }}
                      className="rounded-xl bg-red-600 px-3.5 py-2 font-semibold text-white hover:bg-red-700"
                    >
                      Reject Registration
                    </button>
                  )}

                  {detail.status !== 'Approved' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        void runAction(
                          { id: detail.id, action: 'Approve' },
                          'Registration approved, email sent, and profile published on BuildConnect.'
                        )
                      }
                      className="rounded-xl bg-emerald-700 px-4 py-2 font-semibold text-white hover:bg-emerald-800"
                    >
                      Approve Registration
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Structured Reason / Document Request / Corrections Modal */}
      {reasonModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-[#E6DEC8] bg-white p-6 shadow-2xl">
            <h3 className="text-base font-bold text-[#1C1710]">{reasonModal.title}</h3>
            <p className="mt-1 text-xs text-[#6B5E48]">{reasonModal.description}</p>

            {/* Professional & Email Header */}
            <div className="mt-3 rounded-xl border border-[#E6DEC8] bg-[#FBF8F1] p-3 text-xs">
              <div className="font-bold text-[#1C1710]">
                {reasonModal.proName} {reasonModal.proFirm ? `· ${reasonModal.proFirm}` : ''}
              </div>
              <div className="mt-0.5 text-[#6B5E48]">
                Reg ID: <span className="font-mono font-semibold text-[#926C15]">{reasonModal.regId}</span> · Recipient Email:{' '}
                <strong className="text-[#1C1710]">{reasonModal.email}</strong>
              </div>
            </div>

            {reasonModal.action === 'Request Additional Documents' && (
              <div className="mt-3 space-y-3 text-xs">
                <div>
                  <span className="font-semibold text-[#1C1710]">Documents Required</span>
                  <div className="mt-1.5 grid grid-cols-2 gap-1.5">
                    {[
                      'Government Photo ID (PAN / Aadhaar)',
                      'Business / Firm Registration',
                      'GST Registration Certificate',
                      'Council / Professional License',
                      'Address Proof',
                      'Past Project Portfolio / Work Orders',
                    ].map((docLabel) => {
                      const checked = docsSelected.includes(docLabel);
                      return (
                        <label
                          key={docLabel}
                          className="flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-2.5 py-1.5"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setDocsSelected((prev) =>
                                checked ? prev.filter((d) => d !== docLabel) : [...prev, docLabel]
                              )
                            }
                            className="accent-[#926C15]"
                          />
                          <span>{docLabel}</span>
                        </label>
                      );
                    })}
                  </div>
                  <input
                    type="text"
                    value={customDocInput}
                    onChange={(e) => setCustomDocInput(e.target.value)}
                    placeholder="Other required document (optional)..."
                    className="mt-2 w-full rounded-xl border border-[#E6DEC8] px-3 py-2 text-xs"
                  />
                </div>
              </div>
            )}

            {reasonModal.action === 'Request Corrections' && (
              <div className="mt-3 space-y-3 text-xs">
                <label className="block font-semibold text-[#1C1710]">
                  Correction Category
                  <select
                    value={correctionCategory}
                    onChange={(e) => setCorrectionCategory(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#E6DEC8] bg-[#FBF8F1] px-3 py-2"
                  >
                    {[
                      'Profile & Firm Details',
                      'Contact & Location',
                      'Licensing & Credentials',
                      'Category & Specializations',
                      'Document Quality / Mismatch',
                      'Other',
                    ].map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </label>
                <div>
                  <span className="font-semibold text-[#1C1710]">Fields Requiring Correction</span>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {[
                      'Full Name / Firm Name',
                      'Phone / Contact',
                      'Office Address / PIN',
                      'License / Registration Number',
                      'Experience / Specializations',
                      'Uploaded Documents',
                    ].map((field) => {
                      const checked = correctionFields.includes(field);
                      return (
                        <button
                          key={field}
                          type="button"
                          onClick={() =>
                            setCorrectionFields((prev) =>
                              checked ? prev.filter((f) => f !== field) : [...prev, field]
                            )
                          }
                          className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                            checked
                              ? 'border-[#926C15] bg-[#926C15] text-white'
                              : 'border-[#E6DEC8] bg-[#FBF8F1] text-[#4F4535]'
                          }`}
                        >
                          {field}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            <label className="mt-3 block text-xs font-semibold text-[#1C1710]">
              Reason *
              <textarea
                rows={3}
                value={reasonInput}
                onChange={(e) => setReasonInput(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#E6DEC8] px-3 py-2 text-xs font-normal"
                placeholder="Enter mandatory reason..."
              />
            </label>

            {(reasonModal.action === 'Request Additional Documents' ||
              reasonModal.action === 'Request Corrections') && (
              <div className="mt-3 grid gap-3 sm:grid-cols-2 text-xs">
                <label className="block font-semibold text-[#1C1710] sm:col-span-2">
                  Additional Instructions (Optional)
                  <textarea
                    rows={2}
                    value={instructionsInput}
                    onChange={(e) => setInstructionsInput(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#E6DEC8] px-3 py-2 text-xs font-normal"
                    placeholder="Helpful instructions for resubmission..."
                  />
                </label>
                <label className="block font-semibold text-[#1C1710]">
                  Submission Deadline (Optional)
                  <input
                    type="date"
                    value={deadlineInput}
                    onChange={(e) => setDeadlineInput(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#E6DEC8] px-3 py-2 text-xs font-normal"
                  />
                </label>
              </div>
            )}

            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReasonModal(null)}
                className="rounded-xl border border-[#E6DEC8] px-3.5 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy || !reasonInput.trim()}
                onClick={async () => {
                  const modal = reasonModal;
                  const docs = [
                    ...docsSelected,
                    ...(customDocInput.trim() ? [customDocInput.trim()] : []),
                  ];
                  setReasonModal(null);
                  await runAction(
                    {
                      id: modal.id,
                      action: modal.action,
                      reason: reasonInput.trim(),
                      requestedCorrections: reasonInput.trim(),
                      ...(modal.action === 'Request Additional Documents'
                        ? {
                            documentsRequired: docs,
                            instructions: instructionsInput.trim() || undefined,
                            deadline: deadlineInput || undefined,
                          }
                        : {}),
                      ...(modal.action === 'Request Corrections'
                        ? {
                            correctionCategory,
                            fieldsRequiringCorrection: correctionFields,
                            instructions: instructionsInput.trim() || undefined,
                            deadline: deadlineInput || undefined,
                          }
                        : {}),
                    },
                    `${modal.title} saved.`
                  );
                }}
                className="rounded-xl bg-[#926C15] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                {reasonModal.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Secure Document Preview & Verify Modal */}
      {docPreview && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4">
          <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#E6DEC8] bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E6DEC8] px-5 py-3">
              <div>
                <strong className="text-sm text-[#1C1710]">{docPreview.label}</strong>
                <p className="text-[11px] text-[#6B5E48]">{docPreview.proName}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDocZoom((z) => Math.max(50, z - 20))}
                  className="rounded-lg border border-[#E6DEC8] p-1.5"
                >
                  <ZoomOut size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => setDocZoom((z) => Math.min(200, z + 20))}
                  className="rounded-lg border border-[#E6DEC8] p-1.5"
                >
                  <ZoomIn size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => setDocRotation((r) => (r + 90) % 360)}
                  className="rounded-lg border border-[#E6DEC8] p-1.5"
                >
                  <RotateCw size={14} />
                </button>
                <a
                  href={`${docPreview.url}?download=1`}
                  className="rounded-lg border border-[#E6DEC8] p-1.5 text-[#926C15]"
                >
                  <Download size={14} />
                </a>
                <button
                  type="button"
                  onClick={() => setDocPreview(null)}
                  className="rounded-lg p-1.5 text-[#6B5E48]"
                >
                  <X size={16} />
                </button>
              </div>
            </div>
            <div className="flex flex-1 items-center justify-center overflow-auto bg-[#FBF8F1] p-4">
              {docPreview.mimeType === 'application/pdf' ? (
                <iframe
                  src={docPreview.url}
                  title={docPreview.label}
                  className="h-[55vh] w-full rounded-lg border border-[#E6DEC8]"
                />
              ) : (
                <img
                  src={docPreview.url}
                  alt={docPreview.label}
                  style={{
                    transform: `scale(${docZoom / 100}) rotate(${docRotation}deg)`,
                  }}
                  className="max-h-[55vh] rounded-lg object-contain transition-transform"
                />
              )}
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E6DEC8] bg-white px-5 py-3 text-xs">
              <input
                type="text"
                value={docNoteDraft}
                onChange={(e) => setDocNoteDraft(e.target.value)}
                placeholder="Document verification remarks..."
                className="flex-1 rounded-xl border border-[#E6DEC8] px-3 py-1.5"
              />
              <div className="flex gap-2">
                {(['Verified', 'Invalid', 'Replacement Requested'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    disabled={busy}
                    onClick={async () => {
                      await runAction(
                        {
                          id: docPreview.proId,
                          docReview: {
                            docKey: docPreview.docKey,
                            status: st,
                            notes: docNoteDraft,
                          },
                        },
                        `Document marked ${st}.`
                      );
                      setDocPreview(null);
                    }}
                    className={`rounded-xl px-3 py-1.5 font-semibold text-white ${
                      st === 'Verified'
                        ? 'bg-emerald-700'
                        : st === 'Invalid'
                          ? 'bg-red-600'
                          : 'bg-amber-700'
                    }`}
                  >
                    <FileText size={12} className="mr-1 inline" />
                    {st}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
