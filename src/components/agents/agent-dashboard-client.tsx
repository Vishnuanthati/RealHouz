'use client';

import {
  ArrowUpRight,
  BadgeCheck,
  Building2,
  Calendar,
  CheckCircle2,
  Clock3,
  Eye,
  Mail,
  MapPin,
  Phone,
  PhoneCall,
  RefreshCw,
  Search,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import Link from 'next/link';
import { useMemo, useState } from 'react';
import type {
  AgentCallRequestRecord,
  AgentDashboardPayload,
  CallRequestStatus,
} from '@/lib/agents/property-agent';
import { formatIndianCurrency } from '@/lib/buy-search';
import ProfileEditor from './profile-editor';

const STATUS_BADGE_STYLES: Record<CallRequestStatus, string> = {
  Pending: 'border-amber-300 bg-amber-50 text-amber-800',
  Contacted: 'border-sky-300 bg-sky-50 text-sky-800',
  Completed: 'border-emerald-300 bg-emerald-50 text-emerald-800',
  Cancelled: 'border-stone-300 bg-stone-100 text-stone-600',
};

export default function AgentDashboardClient({
  initialData,
}: {
  initialData: AgentDashboardPayload;
}) {
  const [data, setData] = useState<AgentDashboardPayload>(initialData);
  const [activeTab, setActiveTab] = useState<'enquiries' | 'properties'>('enquiries');
  const [statusFilter, setStatusFilter] = useState<'All' | CallRequestStatus>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedRequest, setSelectedRequest] = useState<AgentCallRequestRecord | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');

  async function refreshDashboard() {
    setRefreshing(true);
    setError('');
    try {
      const res = await fetch('/api/agents/inbox', { cache: 'no-store' });
      const json = (await res.json()) as AgentDashboardPayload & { error?: string };
      if (!res.ok) throw new Error(json.error || 'Unable to refresh inbox.');
      setData(json);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setRefreshing(false);
    }
  }

  async function handleStatusUpdate(requestId: string, status: CallRequestStatus) {
    setUpdatingId(requestId);
    setError('');
    setFeedback('');
    try {
      const res = await fetch('/api/agents/inbox', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ requestId, status }),
      });
      const json = (await res.json()) as { id?: string; status?: CallRequestStatus; error?: string };
      if (!res.ok) throw new Error(json.error || 'Unable to update request status.');

      setData((prev) => ({
        ...prev,
        requests: prev.requests.map((r) =>
          r.id === requestId ? { ...r, status, updatedAt: new Date().toISOString() } : r,
        ),
      }));
      setSelectedRequest((prev) => (prev && prev.id === requestId ? { ...prev, status } : prev));
      setFeedback(`Request updated to ${status}.`);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setUpdatingId(null);
    }
  }

  const counts = useMemo(() => {
    const reqs = data.requests;
    return {
      total: reqs.length,
      pending: reqs.filter((r) => r.status === 'Pending').length,
      contacted: reqs.filter((r) => r.status === 'Contacted').length,
      completed: reqs.filter((r) => r.status === 'Completed').length,
    };
  }, [data.requests]);

  const filteredRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return data.requests.filter((r) => {
      if (statusFilter !== 'All' && r.status !== statusFilter) return false;
      if (q) {
        const hay = `${r.customerName} ${r.customerEmail} ${r.customerMobile} ${r.propertyTitle} ${r.propertyLocation} ${r.purpose ?? ''} ${r.requirements ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [data.requests, statusFilter, searchQuery]);

  return (
    <main className="min-h-[calc(100vh-76px)] w-full bg-[#FBFAF7] px-4 py-6 sm:px-6 lg:px-10">
      <div className="mx-auto max-w-[1600px] space-y-6">
        {/* Top Agent Identity Banner */}
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E6DEC8] bg-white p-5 shadow-[0_8px_26px_rgba(146,108,21,0.06)] sm:p-6">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full border border-[#DBCBA3] bg-[#FBF8F1] px-2.5 py-0.5 text-[11px] font-bold text-[#926C15]">
                <BadgeCheck size={13} /> Verified RealHouz Partner
              </span>
              {data.agent.reraId && (
                <span className="inline-flex items-center gap-1 rounded-full border border-[#E6DEC8] bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#6B5E48]">
                  <ShieldCheck size={12} className="text-emerald-700" /> RERA: {data.agent.reraId}
                </span>
              )}
            </div>
            <h1 className="!mb-1 mt-2 font-serif text-2xl font-normal text-[#1C1710] sm:text-3xl">
              {data.agent.name}’s Agent Dashboard
            </h1>
            <p className="!mb-0 text-xs text-[#6B5E48]">
              {data.agent.agency || data.agent.agentType} · {data.agent.city} ·{' '}
              {data.agent.experience} yrs experience
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              disabled={refreshing}
              onClick={() => void refreshDashboard()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6DEC8] bg-[#FBFAF7] px-3.5 py-2 text-xs font-bold text-[#1C1710] transition hover:border-[#926C15] hover:text-[#926C15]"
            >
              <RefreshCw size={14} className={refreshing ? 'animate-spin text-[#926C15]' : ''} />
              Refresh Inbox
            </button>
            <Link
              href={`/agents/${data.agent.id}`}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2 text-xs font-bold text-[#926C15] transition hover:border-[#926C15]"
            >
              Public Profile <ArrowUpRight size={14} />
            </Link>
          </div>
        </header>

        {/* Profile Settings Bar */}
        <ProfileEditor />

        {/* Summary KPI Cards */}
        <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
          <div className="rounded-2xl border border-[#E6DEC8] bg-white p-4 shadow-xs">
            <span className="text-xs font-semibold text-[#6B5E48]">Total Enquiries &amp; Calls</span>
            <strong className="mt-1 block font-serif text-2xl font-normal text-[#1C1710]">
              {counts.total}
            </strong>
          </div>
          <div className="rounded-2xl border border-[#E6DEC8] bg-white p-4 shadow-xs">
            <span className="text-xs font-semibold text-amber-800">Pending Action</span>
            <strong className="mt-1 block font-serif text-2xl font-normal text-amber-700">
              {counts.pending}
            </strong>
          </div>
          <div className="rounded-2xl border border-[#E6DEC8] bg-white p-4 shadow-xs">
            <span className="text-xs font-semibold text-emerald-800">Completed Deals / Calls</span>
            <strong className="mt-1 block font-serif text-2xl font-normal text-emerald-700">
              {counts.completed}
            </strong>
          </div>
          <div className="rounded-2xl border border-[#E6DEC8] bg-white p-4 shadow-xs">
            <span className="text-xs font-semibold text-[#926C15]">Assigned Properties</span>
            <strong className="mt-1 block font-serif text-2xl font-normal text-[#926C15]">
              {data.assignedProperties.length}
            </strong>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6DEC8] pb-3">
          <div className="flex items-center gap-2" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'enquiries'}
              onClick={() => setActiveTab('enquiries')}
              className={`rounded-full px-4 py-2 text-xs font-bold transition ${
                activeTab === 'enquiries'
                  ? 'bg-[#926C15] text-white shadow-xs'
                  : 'border border-[#E6DEC8] bg-white text-[#6B5E48] hover:text-[#1C1710]'
              }`}
            >
              Customer Enquiries / Call Requests ({data.requests.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'properties'}
              onClick={() => setActiveTab('properties')}
              className={`rounded-full px-4 py-2 text-xs font-bold transition ${
                activeTab === 'properties'
                  ? 'bg-[#926C15] text-white shadow-xs'
                  : 'border border-[#E6DEC8] bg-white text-[#6B5E48] hover:text-[#1C1710]'
              }`}
            >
              My Assigned Properties ({data.assignedProperties.length})
            </button>
          </div>

          {feedback && (
            <span role="status" className="text-xs font-semibold text-emerald-700">
              {feedback}
            </span>
          )}
          {error && (
            <span role="alert" className="text-xs font-semibold text-red-700">
              {error}
            </span>
          )}
        </div>

        {/* TAB 1: Customer Enquiries / Call Requests */}
        {activeTab === 'enquiries' && (
          <section
            aria-label="Customer Enquiries / Call Requests"
            className="rounded-2xl border border-[#E6DEC8] bg-white p-5 shadow-xs"
          >
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="!mb-0.5 font-serif text-xl font-normal text-[#1C1710]">
                  Customer Enquiries / Call Requests
                </h2>
                <p className="!mb-0 text-xs text-[#6B5E48]">
                  Callback requests, property enquiries, and viewing appointments assigned to your
                  account.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search
                    size={14}
                    className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#926C15]"
                  />
                  <input
                    type="search"
                    placeholder="Search customer or property…"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="h-9 rounded-xl border border-[#E6DEC8] bg-[#FBFAF7] pl-8 pr-3 text-xs text-[#1C1710] outline-none focus:border-[#926C15] focus:bg-white"
                  />
                </div>

                {(['All', 'Pending', 'Contacted', 'Completed', 'Cancelled'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`h-9 rounded-xl border px-3 text-xs font-semibold transition ${
                      statusFilter === st
                        ? 'border-[#1C1710] bg-[#1C1710] text-white'
                        : 'border-[#E6DEC8] bg-white text-[#6B5E48] hover:border-[#926C15]'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            {filteredRequests.length === 0 ? (
              <div className="rounded-xl border border-[#E6DEC8] bg-[#FBF8F1] p-8 text-center text-xs text-[#6B5E48]">
                {data.requests.length === 0
                  ? 'New customer callback requests and enquiries will appear here automatically.'
                  : 'No enquiries match your current filter.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[920px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E6DEC8] bg-[#FBF8F1] text-[11px] font-bold uppercase tracking-wider text-[#6B5E48]">
                      <th className="px-3.5 py-3">Customer Name</th>
                      <th className="px-3.5 py-3">Mobile Number</th>
                      <th className="px-3.5 py-3">Email</th>
                      <th className="px-3.5 py-3">Interested Property</th>
                      <th className="px-3.5 py-3">Property Location</th>
                      <th className="px-3.5 py-3">Request Date</th>
                      <th className="px-3.5 py-3">Request Status</th>
                      <th className="px-3.5 py-3">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E6DEC8]/75">
                    {filteredRequests.map((req) => {
                      const isBusy = updatingId === req.id;
                      const propHref = req.propertyId
                        ? `${req.propertyType.includes('(Rent)') ? '/rent' : '/buy'}/${encodeURIComponent(req.propertyId)}`
                        : null;

                      return (
                        <tr key={req.id} className="transition hover:bg-[#FBFAF7]">
                          <td className="px-3.5 py-3.5 font-semibold text-[#1C1710]">
                            <div>{req.customerName}</div>
                            <span className="mt-0.5 inline-block rounded bg-[#FAF7EF] px-1.5 py-0.5 text-[10px] font-bold uppercase text-[#926C15]">
                              {req.kind === 'callback'
                                ? 'Call Request'
                                : req.kind === 'appointment'
                                  ? 'Appointment'
                                  : 'Enquiry'}
                            </span>
                          </td>
                          <td className="px-3.5 py-3.5 font-medium text-[#1C1710]">
                            <a
                              href={`tel:${req.customerMobile.replace(/\s+/g, '')}`}
                              className="inline-flex items-center gap-1 text-[#926C15] hover:underline"
                            >
                              <Phone size={12} />
                              {req.customerMobile}
                            </a>
                          </td>
                          <td className="px-3.5 py-3.5 text-[#6B5E48]">
                            <a
                              href={`mailto:${req.customerEmail}`}
                              className="inline-flex items-center gap-1 hover:text-[#926C15] hover:underline"
                            >
                              <Mail size={12} />
                              {req.customerEmail}
                            </a>
                          </td>
                          <td className="px-3.5 py-3.5">
                            {propHref ? (
                              <Link
                                href={propHref}
                                className="font-bold text-[#1C1710] hover:text-[#926C15] hover:underline"
                              >
                                {req.propertyTitle}
                              </Link>
                            ) : (
                              <strong className="text-[#1C1710]">{req.propertyTitle}</strong>
                            )}
                            <div className="mt-0.5 text-[11px] text-[#6B5E48]">
                              {req.propertyType}
                              {req.propertyPrice && req.propertyPrice !== '—'
                                ? ` · ${req.propertyPrice}`
                                : ''}
                            </div>
                            {(req.purpose || req.requirements) && (
                              <div className="mt-0.5 text-[11px] text-[#4F4535]">
                                {[req.purpose, req.requirements, req.message]
                                  .filter(Boolean)
                                  .slice(0, 2)
                                  .join(' · ')}
                              </div>
                            )}
                          </td>
                          <td className="px-3.5 py-3.5 text-[#6B5E48]">
                            <span className="inline-flex items-center gap-1">
                              <MapPin size={12} className="shrink-0 text-[#926C15]" />
                              {req.propertyLocation}
                            </span>
                          </td>
                          <td className="px-3.5 py-3.5 whitespace-nowrap text-[#6B5E48]">
                            {new Date(req.createdAt).toLocaleString('en-IN', {
                              dateStyle: 'medium',
                              timeStyle: 'short',
                            })}
                          </td>
                          <td className="px-3.5 py-3.5">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                                STATUS_BADGE_STYLES[req.status] || STATUS_BADGE_STYLES.Pending
                              }`}
                            >
                              {req.status === 'Pending' && <Clock3 size={11} />}
                              {req.status === 'Completed' && <CheckCircle2 size={11} />}
                              {req.status === 'Cancelled' && <XCircle size={11} />}
                              {req.status}
                            </span>
                          </td>
                          <td className="px-3.5 py-3.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setSelectedRequest(req)}
                                className="inline-flex items-center gap-1 rounded-lg border border-[#E6DEC8] bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#1C1710] transition hover:border-[#926C15]"
                              >
                                <Eye size={12} /> View
                              </button>
                              {req.status !== 'Contacted' && req.status !== 'Completed' && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleStatusUpdate(req.id, 'Contacted')}
                                  className="rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1.5 text-[11px] font-bold text-sky-800 transition hover:bg-sky-100"
                                >
                                  Mark Contacted
                                </button>
                              )}
                              {req.status !== 'Completed' && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleStatusUpdate(req.id, 'Completed')}
                                  className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-[11px] font-bold text-emerald-800 transition hover:bg-emerald-100"
                                >
                                  Complete
                                </button>
                              )}
                              {req.status !== 'Cancelled' && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => void handleStatusUpdate(req.id, 'Cancelled')}
                                  className="rounded-lg border border-stone-200 bg-stone-50 px-2 py-1.5 text-[11px] font-semibold text-stone-600 transition hover:bg-stone-100"
                                >
                                  Cancel
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        )}

        {/* TAB 2: My Assigned Properties */}
        {activeTab === 'properties' && (
          <section
            aria-label="Assigned properties"
            className="rounded-2xl border border-[#E6DEC8] bg-white p-5 shadow-xs"
          >
            <div className="mb-4">
              <h2 className="!mb-0.5 font-serif text-xl font-normal text-[#1C1710]">
                My Assigned Properties
              </h2>
              <p className="!mb-0 text-xs text-[#6B5E48]">
                Buy and Rent listings currently associated with your RealHouz partner account.
              </p>
            </div>

            {data.assignedProperties.length === 0 ? (
              <div className="rounded-xl border border-[#E6DEC8] bg-[#FBF8F1] p-8 text-center text-xs text-[#6B5E48]">
                No properties are explicitly linked to your account yet. Sellers and administrators
                can assign properties directly to your partner profile.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                {data.assignedProperties.map((prop) => {
                  const href = `${prop.purpose === 'Rent' ? '/rent' : '/buy'}/${encodeURIComponent(prop.id)}`;
                  const propRequests = data.requests.filter((r) => r.propertyId === prop.id).length;
                  return (
                    <article
                      key={prop.id}
                      className="flex overflow-hidden rounded-xl border border-[#E6DEC8] bg-[#FBFAF7] transition hover:border-[#DBB42C]"
                    >
                      <img
                        src={prop.image}
                        alt={prop.name}
                        className="h-28 w-28 shrink-0 object-cover"
                      />
                      <div className="flex flex-1 flex-col justify-between p-3 text-xs">
                        <div>
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="rounded bg-[#926C15]/12 px-2 py-0.5 text-[10px] font-bold uppercase text-[#926C15]">
                              {prop.purpose} · {prop.subCategory || prop.kind}
                            </span>
                            <span className="text-[11px] font-semibold text-[#6B5E48]">
                              {propRequests} {propRequests === 1 ? 'enquiry' : 'enquiries'}
                            </span>
                          </div>
                          <strong className="mt-1 line-clamp-1 block text-sm font-bold text-[#1C1710]">
                            {prop.name}
                          </strong>
                          <span className="block text-[11px] text-[#6B5E48]">
                            {prop.locality}, {prop.district}
                          </span>
                        </div>
                        <div className="mt-2 flex items-center justify-between">
                          <strong className="text-[#926C15]">
                            {formatIndianCurrency(prop.price)}
                            {prop.purpose === 'Rent' ? '/mo' : ''}
                          </strong>
                          <Link
                            href={href}
                            className="inline-flex items-center gap-1 font-bold text-[#1C1710] hover:text-[#926C15]"
                          >
                            Open Listing <ArrowUpRight size={12} />
                          </Link>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </div>

      {/* Request Details Modal */}
      {selectedRequest && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Request Details"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1710]/60 p-4 backdrop-blur-xs"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setSelectedRequest(null);
          }}
        >
          <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-[#E6DEC8] bg-white shadow-2xl">
            <div className="h-1.5 w-full bg-gradient-to-r from-[#926C15] via-[#DBB42C] to-[#926C15]" />
            <div className="space-y-4 p-6 text-xs">
              <div className="flex items-start justify-between gap-3 border-b border-[#E6DEC8] pb-3">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#926C15]">
                    Request ID: {selectedRequest.id.slice(0, 8)}
                  </span>
                  <h3 className="!mb-0 mt-0.5 font-serif text-xl font-normal text-[#1C1710]">
                    {selectedRequest.customerName}
                  </h3>
                </div>
                <button
                  type="button"
                  aria-label="Close details"
                  onClick={() => setSelectedRequest(null)}
                  className="rounded-full p-1 text-[#6B5E48] hover:bg-[#FAF7EF] hover:text-[#1C1710]"
                >
                  <X size={18} />
                </button>
              </div>

              <dl className="grid grid-cols-2 gap-3 rounded-xl border border-[#E6DEC8] bg-[#FBFAF7] p-4">
                <div>
                  <dt className="text-[11px] text-[#6B5E48]">Mobile Number</dt>
                  <dd className="mt-0.5 font-bold text-[#1C1710]">
                    {selectedRequest.customerMobile}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-[#6B5E48]">Email Address</dt>
                  <dd className="mt-0.5 break-all font-bold text-[#1C1710]">
                    {selectedRequest.customerEmail}
                  </dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-[11px] text-[#6B5E48]">Interested Property</dt>
                  <dd className="mt-0.5 font-bold text-[#1C1710]">
                    <Building2 size={12} className="mr-1 inline text-[#926C15]" />
                    {selectedRequest.propertyTitle} ({selectedRequest.propertyType})
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-[#6B5E48]">Location</dt>
                  <dd className="mt-0.5 font-semibold text-[#1C1710]">
                    {selectedRequest.propertyLocation}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-[#6B5E48]">Price / Monthly Rent</dt>
                  <dd className="mt-0.5 font-bold text-[#926C15]">
                    {selectedRequest.propertyPrice}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-[#6B5E48]">Requested On</dt>
                  <dd className="mt-0.5 font-medium text-[#1C1710]">
                    <Calendar size={11} className="mr-1 inline text-[#926C15]" />
                    {new Date(selectedRequest.createdAt).toLocaleString('en-IN')}
                  </dd>
                </div>
                <div>
                  <dt className="text-[11px] text-[#6B5E48]">Current Status</dt>
                  <dd className="mt-0.5 font-bold text-[#1C1710]">{selectedRequest.status}</dd>
                </div>
                {(selectedRequest.message ||
                  selectedRequest.requirements ||
                  selectedRequest.purpose) && (
                  <div className="col-span-2 border-t border-[#E6DEC8] pt-2.5">
                    <dt className="text-[11px] text-[#6B5E48]">Notes / Requirements</dt>
                    <dd className="mt-0.5 text-[#1C1710]">
                      {[
                        selectedRequest.purpose,
                        selectedRequest.requirements,
                        selectedRequest.message,
                        selectedRequest.preferredDate
                          ? `Preferred slot: ${selectedRequest.preferredDate} ${selectedRequest.preferredTime ?? ''}`
                          : null,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </dd>
                  </div>
                )}
              </dl>

              {/* Contact Customer & Status Update Controls */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-2">
                  <a
                    href={`tel:${selectedRequest.customerMobile.replace(/\s+/g, '')}`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#926C15] px-3.5 py-2 font-bold text-white transition hover:bg-[#76550F]"
                  >
                    <PhoneCall size={13} /> Call Customer
                  </a>
                  <a
                    href={`mailto:${selectedRequest.customerEmail}?subject=${encodeURIComponent(`Regarding ${selectedRequest.propertyTitle} on RealHouz`)}`}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2 font-bold text-[#1C1710] transition hover:border-[#926C15]"
                  >
                    <Mail size={13} /> Email Customer
                  </a>
                </div>

                <select
                  aria-label="Update request status"
                  value={selectedRequest.status}
                  disabled={updatingId === selectedRequest.id}
                  onChange={(e) =>
                    void handleStatusUpdate(
                      selectedRequest.id,
                      e.target.value as CallRequestStatus,
                    )
                  }
                  className="h-9 rounded-xl border border-[#E6DEC8] bg-[#FBFAF7] px-3 font-bold text-[#1C1710]"
                >
                  <option value="Pending">Status: Pending</option>
                  <option value="Contacted">Status: Contacted</option>
                  <option value="Completed">Status: Completed</option>
                  <option value="Cancelled">Status: Cancelled</option>
                </select>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
