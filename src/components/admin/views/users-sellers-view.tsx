'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  Check,
  CheckCircle2,
  Download,
  Edit3,
  Eye,
  FileText,
  KeyRound,
  LogOut,
  Mail,
  MapPin,
  Maximize2,
  Phone,
  RefreshCw,
  RotateCw,
  Search,
  Send,
  ShieldAlert,
  UserCheck,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { hasAdminPermission } from '@/lib/admin-rbac';
import type {
  AdminAccountDTO,
  AdminSectionId,
  AdminSellerDTO,
  AdminUserDTO,
} from '@/lib/admin-types';

const DOC_KEYS = ['aadhaar', 'pan', 'buildingPermit', 'encumbrance'] as const;

export default function UsersSellersView({
  mode,
  admin,
  initialFilter = '',
  onRefreshBadges,
  onNavigate,
  notify,
}: {
  mode: 'users' | 'sellers' | 'seller-approvals';
  admin: AdminAccountDTO;
  initialFilter?: string;
  onRefreshBadges: () => Promise<void>;
  onNavigate: (section: AdminSectionId, filter?: string) => void;
  notify: (msg: string) => void;
}) {
  // ---------------- USER MANAGEMENT STATE ----------------
  const [users, setUsers] = useState<AdminUserDTO[]>([]);
  const [usersTotal, setUsersTotal] = useState(0);
  const [userPage, setUserPage] = useState(1);
  const [userSearch, setUserSearch] = useState('');
  const [userStatusFilter, setUserStatusFilter] = useState<string>(() =>
    ['Active', 'Deactivated', 'Suspended', 'Blocked', 'Archived', 'Deleted'].includes(initialFilter)
      ? initialFilter
      : 'All'
  );
  const [userDateFrom, setUserDateFrom] = useState('');
  const [userDateTo, setUserDateTo] = useState('');
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const [userDetail, setUserDetail] = useState<any>(null);
  const [editingUser, setEditingUser] = useState<{ id: string; name: string; phone: string } | null>(null);

  // ---------------- SELLER & APPROVALS STATE ----------------
  const [sellers, setSellers] = useState<AdminSellerDTO[]>([]);
  const [sellerCounts, setSellerCounts] = useState<Record<string, number>>({});
  const [sellerSearch, setSellerSearch] = useState('');
  const [sellerApprovalTab, setSellerApprovalTab] = useState<string>(() =>
    ['Pending', 'Under Review', 'Approved', 'Rejected', 'Additional Documents Required'].includes(
      initialFilter
    )
      ? initialFilter
      : mode === 'seller-approvals'
        ? 'Pending'
        : 'All'
  );
  const [sellerAccountFilter, setSellerAccountFilter] = useState('All');
  const [sellerDetail, setSellerDetail] = useState<{ seller: AdminSellerDTO; properties: any[] } | null>(null);

  // ---------------- SHARED MODALS (REASON CONFIRMATION, MESSAGE, SECURE DOC VIEWER) ----------------
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [reasonModal, setReasonModal] = useState<{
    title: string;
    description: string;
    confirmLabel: string;
    tone: 'danger' | 'warning';
    onConfirm: (reason: string) => Promise<void>;
  } | null>(null);
  const [reasonInput, setReasonInput] = useState('');

  const [messageModal, setMessageModal] = useState<{
    title: string;
    recipientLabel: string;
    onSend: (subject: string, body: string) => Promise<void>;
  } | null>(null);
  const [msgSubject, setMsgSubject] = useState('');
  const [msgBody, setMsgBody] = useState('');

  const [docPreview, setDocPreview] = useState<{
    sellerId: string;
    sellerName: string;
    docKey: string;
    label: string;
    mimeType: string;
    url: string;
    status: string;
    notes: string;
  } | null>(null);
  const [docZoom, setDocZoom] = useState(100);
  const [docRotation, setDocRotation] = useState(0);
  const [docFullscreen, setDocFullscreen] = useState(false);
  const [docNoteDraft, setDocNoteDraft] = useState('');

  useEffect(() => {
    if (mode === 'users') {
      if (['Active', 'Deactivated', 'Suspended', 'Blocked', 'Archived'].includes(initialFilter)) {
        setUserStatusFilter(initialFilter);
      } else if (initialFilter) {
        setUserSearch(initialFilter);
      }
    } else {
      if (['Pending', 'Under Review', 'Approved', 'Rejected', 'Additional Documents Required'].includes(initialFilter)) {
        setSellerApprovalTab(initialFilter);
      } else if (initialFilter) {
        setSellerSearch(initialFilter);
      } else if (mode === 'seller-approvals') {
        setSellerApprovalTab('All');
      }
    }
  }, [initialFilter, mode]);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        page: String(userPage),
        pageSize: '15',
        status: userStatusFilter,
      });
      if (userSearch.trim()) qs.set('q', userSearch.trim());
      if (userDateFrom) qs.set('from', userDateFrom);
      if (userDateTo) qs.set('to', userDateTo);

      const res = await fetch(`/api/admin/users?${qs.toString()}`, { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load users.');
      setUsers(data.users ?? []);
      setUsersTotal(data.total ?? 0);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to load users.');
    } finally {
      setLoading(false);
    }
  }, [notify, userDateFrom, userDateTo, userPage, userSearch, userStatusFilter]);

  const loadSellers = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (sellerSearch.trim()) qs.set('q', sellerSearch.trim());
      if (sellerApprovalTab !== 'All') qs.set('approvalStatus', sellerApprovalTab);
      if (sellerAccountFilter !== 'All') qs.set('accountStatus', sellerAccountFilter);

      const res = await fetch(`/api/admin/sellers?${qs.toString()}`, { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load sellers.');
      setSellers(data.sellers ?? []);
      const regs = Array.isArray(data.registrations) ? data.registrations : [];
      const counts: Record<string, number> = {
        All: regs.length,
        Pending: 0,
        'Under Review': 0,
        Approved: 0,
        Rejected: 0,
        'Additional Documents Required': 0,
      };
      for (const r of regs) {
        const mapped =
          r.status === 'Accepted'
            ? 'Approved'
            : r.status === 'Declined'
              ? 'Rejected'
              : r.status;
        counts[mapped] = (counts[mapped] || 0) + 1;
      }
      setSellerCounts(counts);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to load sellers.');
    } finally {
      setLoading(false);
    }
  }, [notify, sellerAccountFilter, sellerApprovalTab, sellerSearch]);

  useEffect(() => {
    if (mode === 'users') void loadUsers();
    else void loadSellers();
  }, [loadSellers, loadUsers, mode]);

  async function openUserDetailModal(userId: string) {
    try {
      const res = await fetch(`/api/admin/users?userId=${encodeURIComponent(userId)}`, { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to load user profile.');
      setUserDetail(data);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to inspect user.');
    }
  }

  async function openSellerDetailModal(sellerId: string) {
    try {
      const res = await fetch(`/api/admin/sellers?sellerId=${encodeURIComponent(sellerId)}`, { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to load seller details.');
      setSellerDetail(data);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to inspect seller.');
    }
  }

  async function performUserPost(payload: Record<string, unknown>, successMsg: string) {
    setBusy(true);
    try {
      const res = await fetch('/api/admin/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'User action failed.');
      notify(successMsg);
      await loadUsers();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusy(false);
    }
  }

  async function performSellerPost(payload: Record<string, unknown>, successMsg: string) {
    setBusy(true);
    try {
      const res = await fetch('/api/admin/sellers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Seller action failed.');
      notify(successMsg);
      await loadSellers();
      await onRefreshBadges();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Seller action failed.');
    } finally {
      setBusy(false);
    }
  }

  async function performSellerReview(
    sellerId: string,
    payload: Record<string, unknown>,
    successMsg: string
  ) {
    setBusy(true);
    try {
      const res = await fetch(`/api/admin/sellers/${encodeURIComponent(sellerId)}/review`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Verification review failed.');
      notify(successMsg);
      await loadSellers();
      await onRefreshBadges();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Review failed.');
    } finally {
      setBusy(false);
    }
  }

  const canManageUsers = hasAdminPermission(admin, 'users:manage');
  const canManageSellers = hasAdminPermission(admin, 'sellers:manage');
  const canApproveSellers = hasAdminPermission(admin, 'sellers:approve');
  const canDownloadDocs = hasAdminPermission(admin, 'documents:download');

  return (
    <div className="space-y-5">
      {/* =====================================================================
          SECTION 4: USER MANAGEMENT
      ===================================================================== */}
      {mode === 'users' && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E6DEC8] bg-white p-5 shadow-xs">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#926C15]">
                Accounts &amp; Security
              </span>
              <h1 className="mt-1 text-2xl font-bold text-[#1C1710]">
                User &amp; Buyer Management ({usersTotal})
              </h1>
              <p className="text-xs text-[#6B5E48]">
                Manage registered buyers, inspect saved/compared properties &amp; 3D projects, control sessions, and process account status requests. Passwords and OAuth secrets are strictly excluded.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={`/api/admin/users?export=csv&status=${encodeURIComponent(userStatusFilter)}&q=${encodeURIComponent(userSearch)}`}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6DEC8] bg-[#FBF8F1] px-3.5 py-2 text-xs font-semibold text-[#1C1710] hover:border-[#926C15]"
              >
                <Download size={14} className="text-[#926C15]" />
                Export Permitted CSV
              </a>
              <button
                type="button"
                onClick={() => void loadUsers()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#926C15] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#76550F]"
              >
                <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
                Refresh
              </button>
            </div>
          </div>

          {/* Search, Filters & Bulk Bar */}
          <div className="flex flex-wrap items-end gap-3 rounded-2xl border border-[#E6DEC8] bg-white p-4">
            <div className="flex-1 min-w-[220px]">
              <label className="block text-[11px] font-bold text-[#6B5E48] mb-1">
                Search Name, Email, Phone or User ID
              </label>
              <div className="flex items-center rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-3 py-1.5">
                <Search size={14} className="text-[#926C15]" />
                <input
                  value={userSearch}
                  onChange={(e) => {
                    setUserSearch(e.target.value);
                    setUserPage(1);
                  }}
                  placeholder="Search user directory…"
                  className="ml-2 w-full bg-transparent text-xs focus:outline-none"
                />
              </div>
            </div>

            <label className="text-[11px] font-bold text-[#6B5E48]">
              Account Status
              <select
                value={userStatusFilter}
                onChange={(e) => {
                  setUserStatusFilter(e.target.value);
                  setUserPage(1);
                }}
                className="mt-1 block rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-3 py-1.5 text-xs text-[#1C1710]"
              >
                {['All', 'Active', 'Deactivated', 'Suspended', 'Blocked', 'Archived', 'Deleted'].map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>

            <label className="text-[11px] font-bold text-[#6B5E48]">
              Registered From
              <input
                type="date"
                value={userDateFrom}
                onChange={(e) => setUserDateFrom(e.target.value)}
                className="mt-1 block rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-2.5 py-1.5 text-xs text-[#1C1710]"
              />
            </label>

            <label className="text-[11px] font-bold text-[#6B5E48]">
              Registered To
              <input
                type="date"
                value={userDateTo}
                onChange={(e) => setUserDateTo(e.target.value)}
                className="mt-1 block rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-2.5 py-1.5 text-xs text-[#1C1710]"
              />
            </label>

            {canManageUsers && selectedUserIds.length > 0 && (
              <div className="flex items-center gap-2 rounded-lg border border-[#926C15]/40 bg-[#F5EFE0] px-3 py-1.5">
                <span className="text-xs font-bold text-[#1C1710]">
                  {selectedUserIds.length} selected
                </span>
                <button
                  type="button"
                  onClick={() =>
                    void performUserPost(
                      { action: 'bulk_status', userIds: selectedUserIds, status: 'Active' },
                      `Activated ${selectedUserIds.length} user(s).`
                    )
                  }
                  className="rounded bg-emerald-700 px-2 py-1 text-[11px] font-semibold text-white"
                >
                  Activate
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setReasonInput('');
                    setReasonModal({
                      title: `Suspend ${selectedUserIds.length} User Account(s)`,
                      description: 'Enter the mandatory compliance reason for suspending the selected accounts.',
                      confirmLabel: 'Confirm Bulk Suspension',
                      tone: 'warning',
                      onConfirm: async (reason) => {
                        await performUserPost(
                          { action: 'bulk_status', userIds: selectedUserIds, status: 'Suspended', reason },
                          `Suspended ${selectedUserIds.length} user(s).`
                        );
                        setSelectedUserIds([]);
                      },
                    });
                  }}
                  className="rounded bg-amber-700 px-2 py-1 text-[11px] font-semibold text-white"
                >
                  Suspend
                </button>
              </div>
            )}
          </div>

          {/* Users Data Table */}
          <div className="overflow-x-auto rounded-2xl border border-[#E6DEC8] bg-white shadow-xs">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 border-b border-[#E6DEC8] bg-[#F5EFE0] text-[11px] font-bold uppercase tracking-wider text-[#5C4A26]">
                <tr>
                  <th className="p-3">
                    <input
                      type="checkbox"
                      aria-label="Select all users"
                      checked={users.length > 0 && selectedUserIds.length === users.length}
                      onChange={(e) =>
                        setSelectedUserIds(e.target.checked ? users.map((u) => u.id) : [])
                      }
                      className="accent-[#926C15]"
                    />
                  </th>
                  <th className="p-3">User</th>
                  <th className="p-3">Auth &amp; Contact</th>
                  <th className="p-3">Registered / Last Login</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Activity Footprint</th>
                  <th className="p-3 text-right">Admin Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6DEC8]/70">
                {users.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-xs text-[#6B5E48]">
                      {loading ? 'Loading registered users…' : 'No user records match the current filters.'}
                    </td>
                  </tr>
                ) : (
                  users.map((u) => (
                    <tr key={u.id} className="hover:bg-[#FBF8F1]">
                      <td className="p-3">
                        <input
                          type="checkbox"
                          checked={selectedUserIds.includes(u.id)}
                          onChange={(e) =>
                            setSelectedUserIds((prev) =>
                              e.target.checked ? [...prev, u.id] : prev.filter((id) => id !== u.id)
                            )
                          }
                          className="accent-[#926C15]"
                        />
                      </td>
                      <td className="p-3">
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#F5EFE0] border border-[#E6DEC8] font-bold text-[#926C15]">
                            {u.name.slice(0, 1).toUpperCase()}
                          </div>
                          <div>
                            <div className="font-bold text-[#1C1710]">{u.name}</div>
                            <div className="text-[10.5px] font-mono text-[#6B5E48]">{u.id}</div>
                          </div>
                        </div>
                      </td>
                      <td className="p-3">
                        <div className="font-medium text-[#1C1710]">{u.email}</div>
                        <div className="mt-0.5 text-[11px] text-[#6B5E48]">
                          {u.phone} ·{' '}
                          <span className="rounded bg-[#F5EFE0] px-1.5 py-0.5 text-[10px] font-bold text-[#926C15]">
                            {u.provider}
                          </span>
                        </div>
                      </td>
                      <td className="p-3 text-[11px] text-[#4F4535]">
                        <div>Reg: {new Date(u.registrationDate).toLocaleDateString('en-IN')}</div>
                        <div className="text-[#6B5E48]">
                          Login: {u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleDateString('en-IN') : '—'}
                        </div>
                      </td>
                      <td className="p-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-[10.5px] font-bold ${
                            u.accountStatus === 'Active'
                              ? 'bg-emerald-100 text-emerald-900'
                              : u.accountStatus === 'Blocked' || u.accountStatus === 'Deleted'
                                ? 'bg-red-100 text-red-900'
                                : 'bg-amber-100 text-amber-900'
                          }`}
                        >
                          {u.accountStatus}
                        </span>
                        {u.statusReason && (
                          <div className="mt-1 max-w-[160px] truncate text-[10px] text-[#6B5E48]" title={u.statusReason}>
                            {u.statusReason}
                          </div>
                        )}
                      </td>
                      <td className="p-3 text-[11px] text-[#4F4535]">
                        <div>
                          Saved: <strong>{u.savedPropertiesCount}</strong> · Compare:{' '}
                          <strong>{u.comparedPropertiesCount}</strong>
                        </div>
                        <div>
                          3D Designs: <strong>{u.savedDesignsCount}</strong> · Visits:{' '}
                          <strong>{u.scheduledVisitsCount}</strong> · Issues:{' '}
                          <strong>{u.reportedIssuesCount}</strong>
                        </div>
                      </td>
                      <td className="p-3 text-right">
                        <div className="inline-flex flex-wrap justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => void openUserDetailModal(u.id)}
                            className="rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-2.5 py-1 text-[11px] font-semibold text-[#1C1710] hover:border-[#926C15]"
                          >
                            Profile
                          </button>
                          {canManageUsers && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  setEditingUser({
                                    id: u.id,
                                    name: u.name,
                                    phone: u.phone === 'Not provided' ? '' : u.phone,
                                  })
                                }
                                className="rounded-lg border border-[#E6DEC8] bg-white px-2 py-1 text-[11px] font-semibold text-[#926C15] hover:border-[#926C15]"
                              >
                                Edit
                              </button>
                              {u.accountStatus !== 'Active' ? (
                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    void performUserPost(
                                      { action: 'set_status', userId: u.id, status: 'Active', reason: 'Reactivated by Admin' },
                                      `Reactivated ${u.name}.`
                                    )
                                  }
                                  className="rounded-lg bg-emerald-700 px-2.5 py-1 text-[11px] font-semibold text-white"
                                >
                                  Activate
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setReasonInput('');
                                    setReasonModal({
                                      title: `Suspend User: ${u.name}`,
                                      description: 'Suspending revokes active sessions and blocks login access.',
                                      confirmLabel: 'Suspend Account',
                                      tone: 'warning',
                                      onConfirm: async (reason) => {
                                        await performUserPost(
                                          { action: 'set_status', userId: u.id, status: 'Suspended', reason },
                                          `Suspended ${u.name}.`
                                        );
                                      },
                                    });
                                  }}
                                  className="rounded-lg bg-amber-700 px-2.5 py-1 text-[11px] font-semibold text-white"
                                >
                                  Suspend
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => {
                                  setReasonInput('');
                                  setReasonModal({
                                    title: u.accountStatus === 'Blocked' ? `Unblock ${u.name}` : `Block User: ${u.name}`,
                                    description: 'Provide the compliance reason recorded in the audit log.',
                                    confirmLabel: u.accountStatus === 'Blocked' ? 'Unblock User' : 'Block User',
                                    tone: 'danger',
                                    onConfirm: async (reason) => {
                                      await performUserPost(
                                        {
                                          action: 'set_status',
                                          userId: u.id,
                                          status: u.accountStatus === 'Blocked' ? 'Active' : 'Blocked',
                                          reason,
                                        },
                                        `Updated block status for ${u.name}.`
                                      );
                                    },
                                  });
                                }}
                                className="rounded-lg border border-red-300 bg-red-50 px-2 py-1 text-[11px] font-semibold text-red-800"
                              >
                                {u.accountStatus === 'Blocked' ? 'Unblock' : 'Block'}
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {usersTotal > 15 && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E6DEC8] bg-white px-4 py-3 text-xs text-[#4F4535]">
              <span>
                Showing page <strong>{userPage}</strong> of{' '}
                <strong>{Math.max(1, Math.ceil(usersTotal / 15))}</strong> ({usersTotal} total accounts)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={userPage <= 1 || loading}
                  onClick={() => setUserPage((p) => Math.max(1, p - 1))}
                  className="rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-3 py-1.5 font-semibold text-[#1C1710] hover:border-[#926C15] disabled:opacity-45"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={userPage >= Math.ceil(usersTotal / 15) || loading}
                  onClick={() => setUserPage((p) => p + 1)}
                  className="rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-3 py-1.5 font-semibold text-[#1C1710] hover:border-[#926C15] disabled:opacity-45"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* =====================================================================
          SECTION 5 & 6: SELLER MANAGEMENT & SELLER APPROVAL REQUESTS
      ===================================================================== */}
      {(mode === 'sellers' || mode === 'seller-approvals') && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E6DEC8] bg-white p-5 shadow-xs">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#926C15]">
                {mode === 'seller-approvals' ? 'Identity & Authority Verification' : 'Seller Operations'}
              </span>
              <h1 className="mt-1 text-2xl font-bold text-[#1C1710]">
                {mode === 'seller-approvals'
                  ? 'Seller Approval Requests'
                  : `Registered Seller Directory (${sellers.length})`}
              </h1>
              <p className="text-xs text-[#6B5E48]">
                {mode === 'seller-approvals'
                  ? 'Inspect Aadhaar, PAN, Building Permit & Encumbrance documents with zoom, rotate, and masked identity controls before enabling seller sign-in.'
                  : 'Monitor seller listings, enquiries, ratings, verification badges, and enforce account visibility policies.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadSellers()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#926C15] px-4 py-2 text-xs font-semibold text-white hover:bg-[#76550F]"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
              Refresh Sellers
            </button>
          </div>

          {/* Category Filter Tabs */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E6DEC8] bg-white p-4">
            <div className="flex flex-wrap gap-1.5">
              {[
                ['All', 'All Requests'],
                ['Pending', 'Pending'],
                ['Under Review', 'Under Review'],
                ['Approved', 'Approved'],
                ['Rejected', 'Rejected'],
                ['Additional Documents Required', 'Additional Documents Required'],
              ].map(([val, lbl]) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setSellerApprovalTab(val)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    sellerApprovalTab === val
                      ? 'bg-[#926C15] text-white'
                      : 'border border-[#E6DEC8] bg-[#FBF8F1] text-[#4F4535] hover:border-[#926C15]'
                  }`}
                >
                  {lbl}
                  {typeof sellerCounts[val] === 'number' ? ` (${sellerCounts[val]})` : ''}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-3 py-1.5">
                <Search size={14} className="text-[#926C15]" />
                <input
                  value={sellerSearch}
                  onChange={(e) => setSellerSearch(e.target.value)}
                  placeholder="Search seller name, email, location…"
                  className="ml-2 bg-transparent text-xs focus:outline-none"
                />
              </div>
              {mode === 'sellers' && (
                <select
                  value={sellerAccountFilter}
                  onChange={(e) => setSellerAccountFilter(e.target.value)}
                  className="rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-2.5 py-1.5 text-xs"
                >
                  {['All', 'Active', 'Inactive', 'Suspended', 'Blocked', 'Archived'].map((s) => (
                    <option key={s} value={s}>
                      Account: {s}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          {/* Seller Cards / Table */}
          {sellers.length === 0 ? (
            <div className="rounded-2xl border border-[#E6DEC8] bg-white p-10 text-center text-xs text-[#6B5E48]">
              {loading ? 'Loading seller verification records…' : 'No seller records in this category.'}
            </div>
          ) : (
            <div className="space-y-4">
              {sellers.map((s) => (
                <article
                  key={s.id}
                  className="rounded-2xl border border-[#E6DEC8] bg-white p-5 shadow-xs"
                >
                  <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E6DEC8] pb-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-[#1C1710]">{s.name}</h3>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            s.approvalStatus === 'Approved'
                              ? 'bg-emerald-100 text-emerald-900'
                              : s.approvalStatus === 'Rejected'
                                ? 'bg-red-100 text-red-900'
                                : 'bg-[#F5EFE0] text-[#926C15] border border-[#926C15]/30'
                          }`}
                        >
                          {s.approvalStatus}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-semibold ${
                            s.accountStatus === 'Active'
                              ? 'bg-[#16120B] text-[#FAD643]'
                              : 'bg-gray-100 text-gray-700'
                          }`}
                        >
                          Account: {s.accountStatus}
                        </span>
                        <span className="rounded bg-[#FBF8F1] border border-[#E6DEC8] px-2 py-0.5 text-[10.5px] font-semibold text-[#5C4A26]">
                          Docs: {s.documentVerificationStatus}
                        </span>
                      </div>

                      <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-xs text-[#4F4535]">
                        <span className="inline-flex items-center gap-1">
                          <Phone size={13} className="text-[#926C15]" /> {s.phone}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Mail size={13} className="text-[#926C15]" /> {s.email}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin size={13} className="text-[#926C15]" /> {s.location}
                        </span>
                        <span className="text-[#6B5E48]">
                          Submitted: {new Date(s.registrationDate).toLocaleString('en-IN')}
                        </span>
                      </div>

                      {s.statusReason && (
                        <p className="mt-2 rounded-lg bg-[#F5EFE0] px-3 py-1.5 text-xs text-[#1C1710]">
                          <strong>Admin Note / Reason:</strong> {s.statusReason}
                        </p>
                      )}
                    </div>

                    {/* Seller Performance Counters */}
                    <div className="grid grid-cols-4 gap-2 text-center text-[11px]">
                      <div className="rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-2.5 py-1.5">
                        <div className="font-bold text-[#1C1710]">{s.totalListedProperties}</div>
                        <div className="text-[#6B5E48]">Listed</div>
                      </div>
                      <div className="rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-2.5 py-1.5">
                        <div className="font-bold text-emerald-800">{s.approvedProperties}</div>
                        <div className="text-[#6B5E48]">Live</div>
                      </div>
                      <div className="rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-2.5 py-1.5">
                        <div className="font-bold text-[#926C15]">{s.scheduledVisits}</div>
                        <div className="text-[#6B5E48]">Visits</div>
                      </div>
                      <div className="rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-2.5 py-1.5">
                        <div className="font-bold text-[#1C1710]">{s.rating}★</div>
                        <div className="text-[#6B5E48]">Rating</div>
                      </div>
                    </div>
                  </div>

                  {/* 4 Uploaded Seller Documents Grid */}
                  <div className="mt-4">
                    <div className="mb-2 flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#6B5E48]">
                        Uploaded Identity &amp; Property Authority Documents (Private Vault)
                      </span>
                      <span className="text-[11px] text-[#5C4A26]">
                        Identity numbers masked in OCR · Downloads restricted by RBAC
                      </span>
                    </div>
                    <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                      {DOC_KEYS.map((dk) => {
                        const doc = s.documents[dk];
                        if (!doc) return null;
                        return (
                          <div
                            key={dk}
                            className="flex flex-col justify-between rounded-xl border border-[#E6DEC8] bg-[#FBF8F1] p-3"
                          >
                            <div>
                              <div className="flex items-start justify-between gap-2">
                                <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1C1710]">
                                  <FileText size={14} className="text-[#926C15] shrink-0" />
                                  {doc.label}
                                </span>
                                <span
                                  className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                    doc.verificationStatus === 'Verified' || doc.verificationStatus === 'Reviewed'
                                      ? 'bg-emerald-100 text-emerald-900'
                                      : doc.verificationStatus === 'Invalid'
                                        ? 'bg-red-100 text-red-900'
                                        : 'bg-[#F5EFE0] text-[#926C15]'
                                  }`}
                                >
                                  {doc.verificationStatus}
                                </span>
                              </div>
                              <div className="mt-1 truncate text-[11px] text-[#6B5E48]">
                                {doc.originalName} ({(doc.size / 1024).toFixed(1)} KB)
                              </div>
                              {doc.notes && (
                                <div className="mt-1 text-[10.5px] italic text-[#4F4535]">
                                  “{doc.notes}”
                                </div>
                              )}
                            </div>

                            <div className="mt-2.5 flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => {
                                  setDocZoom(100);
                                  setDocRotation(0);
                                  setDocFullscreen(false);
                                  setDocNoteDraft(doc.notes || '');
                                  setDocPreview({
                                    sellerId: s.id,
                                    sellerName: s.name,
                                    docKey: dk,
                                    label: doc.label,
                                    mimeType: doc.mimeType,
                                    url: doc.viewUrl,
                                    status: doc.verificationStatus,
                                    notes: doc.notes || '',
                                  });
                                }}
                                className="inline-flex items-center gap-1 rounded-lg border border-[#926C15]/40 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#926C15] hover:bg-[#926C15] hover:text-white"
                              >
                                <Eye size={12} />
                                Secure Review
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Seller Approval & Operational Action Footer */}
                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#E6DEC8]/70 pt-3.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void openSellerDetailModal(s.id)}
                        className="rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-3 py-1.5 text-xs font-semibold text-[#1C1710] hover:border-[#926C15]"
                      >
                        Full Seller Dossier &amp; History ({s.approvalHistory.length})
                      </button>

                      {canManageSellers && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setMsgSubject('Official Notice Regarding Your RealHouz Seller Account');
                              setMsgBody('');
                              setMessageModal({
                                title: `Send Notification / Warning to ${s.name}`,
                                recipientLabel: `${s.name} <${s.email}>`,
                                onSend: async (subject, message) => {
                                  await performSellerPost(
                                    { action: 'send_warning', sellerId: s.id, subject, message },
                                    `Notification dispatched to ${s.name}.`
                                  );
                                },
                              });
                            }}
                            className="rounded-lg border border-[#E6DEC8] bg-white px-3 py-1.5 text-xs font-semibold text-[#926C15] hover:border-[#926C15]"
                          >
                            Notify / Warn
                          </button>

                          {s.accountStatus === 'Active' ? (
                            <button
                              type="button"
                              onClick={() => {
                                setReasonInput('');
                                setReasonModal({
                                  title: `Suspend Seller: ${s.name}`,
                                  description:
                                    'Suspending prevents new property publishing, unpublishes live seller listings from Discover, and revokes active seller sessions.',
                                  confirmLabel: 'Confirm Seller Suspension',
                                  tone: 'danger',
                                  onConfirm: async (reason) => {
                                    await performSellerPost(
                                      {
                                        action: 'set_account_status',
                                        sellerId: s.id,
                                        accountStatus: 'Suspended',
                                        reason,
                                      },
                                      `Suspended seller ${s.name} and restricted listings.`
                                    );
                                  },
                                });
                              }}
                              className="rounded-lg border border-red-300 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-800"
                            >
                              Suspend Seller
                            </button>
                          ) : s.approvalStatus === 'Approved' ? (
                            <button
                              type="button"
                              onClick={() =>
                                void performSellerPost(
                                  {
                                    action: 'set_account_status',
                                    sellerId: s.id,
                                    accountStatus: 'Active',
                                    reason: 'Reactivated by Admin',
                                  },
                                  `Reactivated seller ${s.name}.`
                                )
                              }
                              className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white"
                            >
                              Reactivate Account
                            </button>
                          ) : null}
                        </>
                      )}
                    </div>

                    {/* Three Main Seller Verification Buttons */}
                    {canApproveSellers && (
                      <div className="flex flex-wrap items-center gap-2">
                        {s.approvalStatus !== 'Approved' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              void performSellerReview(
                                s.id,
                                {
                                  decision: 'Approved',
                                  allowReReview: true,
                                  reason: 'Identity, location, and property documents verified.',
                                },
                                `Approved seller ${s.name}. Account activated & approval email triggered.`
                              )
                            }
                            className="inline-flex items-center gap-1.5 rounded-xl bg-[#926C15] px-4 py-2 text-xs font-semibold text-white hover:bg-[#76550F] disabled:opacity-50"
                          >
                            <Check size={14} />
                            Approve Request
                          </button>
                        )}

                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => {
                            setReasonInput('');
                            setReasonModal({
                              title: `Request Additional Information: ${s.name}`,
                              description:
                                'Specify missing documents or required corrections. The seller will receive an email & in-app notification.',
                              confirmLabel: 'Send Document Request',
                              tone: 'warning',
                              onConfirm: async (reason) => {
                                await performSellerReview(
                                  s.id,
                                  {
                                    decision: 'Additional Documents Required',
                                    requestedCorrections: reason,
                                    reason,
                                    allowReReview: true,
                                  },
                                  `Requested additional documents from ${s.name}.`
                                );
                              },
                            });
                          }}
                          className="rounded-xl border border-[#926C15] bg-[#F5EFE0] px-3.5 py-2 text-xs font-semibold text-[#1C1710] hover:bg-[#DBB42C] hover:text-white"
                        >
                          Request Additional Information
                        </button>

                        {s.approvalStatus !== 'Rejected' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => {
                              setReasonInput('');
                              setReasonModal({
                                title: `Reject Seller Registration: ${s.name}`,
                                description:
                                  'Enter the mandatory rejection reason. The seller account will remain inactive and receive the branded regret email.',
                                confirmLabel: 'Reject Request',
                                tone: 'danger',
                                onConfirm: async (reason) => {
                                  await performSellerReview(
                                    s.id,
                                    {
                                      decision: 'Rejected',
                                      reason,
                                      allowReReview: true,
                                    },
                                    `Rejected seller registration for ${s.name}.`
                                  );
                                },
                              });
                            }}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-red-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-800 disabled:opacity-50"
                          >
                            <X size={14} />
                            Reject Request
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </>
      )}

      {/* =====================================================================
          SECURE INTERACTIVE DOCUMENT REVIEW MODAL (ZOOM / ROTATE / FULLSCREEN / NOTES)
      ===================================================================== */}
      {docPreview && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 sm:p-5 backdrop-blur-xs"
          onClick={() => setDocPreview(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Secure Document Verification Viewer"
            onClick={(e) => e.stopPropagation()}
            className={`flex flex-col overflow-hidden rounded-2xl border border-[#926C15]/50 bg-white shadow-2xl ${
              docFullscreen ? 'h-[96vh] w-[96vw]' : 'max-h-[90vh] w-full max-w-4xl'
            }`}
          >
            {/* Viewer Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6DEC8] bg-[#16120B] px-4 py-3 text-white">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-widest text-[#FAD643]">
                  {docPreview.sellerName} · Confidential Verification Vault
                </div>
                <div className="text-sm font-bold">{docPreview.label}</div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setDocZoom((z) => Math.max(50, z - 25))}
                  aria-label="Zoom out"
                  className="rounded-lg border border-white/15 bg-white/10 p-1.5 text-xs hover:bg-white/20"
                >
                  <ZoomOut size={14} />
                </button>
                <span className="px-1.5 text-xs font-mono text-[#FAD643]">{docZoom}%</span>
                <button
                  type="button"
                  onClick={() => setDocZoom((z) => Math.min(225, z + 25))}
                  aria-label="Zoom in"
                  className="rounded-lg border border-white/15 bg-white/10 p-1.5 text-xs hover:bg-white/20"
                >
                  <ZoomIn size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => setDocRotation((r) => (r + 90) % 360)}
                  aria-label="Rotate document"
                  className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/10 px-2.5 py-1.5 text-xs hover:bg-white/20"
                >
                  <RotateCw size={13} /> Rotate
                </button>
                <button
                  type="button"
                  onClick={() => setDocFullscreen((f) => !f)}
                  aria-label="Toggle full screen"
                  className="rounded-lg border border-white/15 bg-white/10 p-1.5 hover:bg-white/20"
                >
                  <Maximize2 size={14} />
                </button>
                {canDownloadDocs && (
                  <a
                    href={`${docPreview.url}?download=1`}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#926C15] px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-[#DBB42C]"
                  >
                    <Download size={13} /> Authorized Download
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setDocPreview(null)}
                  className="rounded-lg bg-white/10 p-1.5 hover:bg-red-600"
                >
                  <X size={15} />
                </button>
              </div>
            </div>

            {/* Document Canvas */}
            <div className="flex-1 overflow-auto bg-[#FBF8F1] p-4 flex items-center justify-center">
              {docPreview.mimeType === 'application/pdf' ? (
                <iframe
                  title={docPreview.label}
                  src={docPreview.url}
                  style={{
                    transform: `scale(${docZoom / 100}) rotate(${docRotation}deg)`,
                    transformOrigin: 'top center',
                  }}
                  className="h-[54vh] w-full rounded-xl border border-[#E6DEC8] bg-white transition-transform"
                />
              ) : (
                <img
                  src={docPreview.url}
                  alt={docPreview.label}
                  style={{
                    transform: `scale(${docZoom / 100}) rotate(${docRotation}deg)`,
                  }}
                  className="max-h-[54vh] rounded-xl border border-[#E6DEC8] object-contain transition-transform"
                />
              )}
            </div>

            {/* Verification Controls & Internal Notes */}
            {canApproveSellers && (
              <div className="border-t border-[#E6DEC8] bg-white p-4 space-y-3">
                <div>
                  <label className="block text-[11px] font-bold text-[#4F4535] mb-1">
                    Internal Verification Notes (recorded in audit history)
                  </label>
                  <input
                    value={docNoteDraft}
                    onChange={(e) => setDocNoteDraft(e.target.value)}
                    placeholder="e.g., Name matches Aadhaar; EC survey number checked…"
                    className="w-full rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-3 py-1.5 text-xs"
                  />
                </div>
                <div className="flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await performSellerReview(
                        docPreview.sellerId,
                        {
                          docReview: {
                            docKey: docPreview.docKey,
                            status: 'Verified',
                            notes: docNoteDraft,
                          },
                        },
                        `Marked ${docPreview.label} as Reviewed & Verified.`
                      );
                      setDocPreview(null);
                    }}
                    className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    Mark as Reviewed / Verified
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await performSellerReview(
                        docPreview.sellerId,
                        {
                          docReview: {
                            docKey: docPreview.docKey,
                            status: 'Replacement Requested',
                            notes: docNoteDraft || 'Replacement requested for clearer scan',
                          },
                        },
                        `Requested replacement for ${docPreview.label}.`
                      );
                      setDocPreview(null);
                    }}
                    className="rounded-lg bg-[#926C15] px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    Request Document Replacement
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await performSellerReview(
                        docPreview.sellerId,
                        {
                          docReview: {
                            docKey: docPreview.docKey,
                            status: 'Invalid',
                            notes: docNoteDraft || 'Document invalid or mismatched',
                          },
                        },
                        `Marked ${docPreview.label} as Invalid.`
                      );
                      setDocPreview(null);
                    }}
                    className="rounded-lg bg-red-700 px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    Mark as Invalid
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* =====================================================================
          COMPLETE USER PROFILE MODAL
      ===================================================================== */}
      {userDetail && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => setUserDetail(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[88vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[#E6DEC8] bg-white p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between border-b border-[#E6DEC8] pb-3">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#926C15]">
                  Complete User Profile · Support &amp; Compliance View
                </span>
                <h3 className="text-xl font-bold text-[#1C1710]">{userDetail.user.name}</h3>
                <p className="text-xs text-[#6B5E48]">
                  {userDetail.user.email} · {userDetail.user.provider} Auth · Status:{' '}
                  <strong>{userDetail.user.accountStatus}</strong>
                </p>
              </div>
              <button type="button" onClick={() => setUserDetail(null)} className="rounded-full p-1 hover:bg-[#F5EFE0]">
                <X size={18} />
              </button>
            </div>

            {canManageUsers && (
              <div className="flex flex-wrap gap-2 rounded-xl border border-[#E6DEC8] bg-[#FBF8F1] p-3">
                <button
                  type="button"
                  onClick={() =>
                    void performUserPost(
                      { action: 'send_password_reset', userId: userDetail.user.id },
                      `Password reset link initiated for ${userDetail.user.email}.`
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E6DEC8] bg-white px-3 py-1.5 text-xs font-semibold text-[#1C1710] hover:border-[#926C15]"
                >
                  <KeyRound size={13} className="text-[#926C15]" /> Initiate Password Reset Email
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void performUserPost(
                      { action: 'revoke_sessions', userId: userDetail.user.id },
                      `Revoked active sessions for ${userDetail.user.email}.`
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E6DEC8] bg-white px-3 py-1.5 text-xs font-semibold text-[#1C1710] hover:border-[#926C15]"
                >
                  <LogOut size={13} className="text-[#926C15]" /> Revoke Active Sessions
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMsgSubject('Notification from RealHouz Support');
                    setMsgBody('');
                    setMessageModal({
                      title: `Message ${userDetail.user.name}`,
                      recipientLabel: userDetail.user.email,
                      onSend: async (subject, message) => {
                        await performUserPost(
                          { action: 'send_notification', userId: userDetail.user.id, subject, message },
                          `Sent notification to ${userDetail.user.name}.`
                        );
                      },
                    });
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E6DEC8] bg-white px-3 py-1.5 text-xs font-semibold text-[#926C15]"
                >
                  <Send size={13} /> Send Notification / Warning
                </button>
                <button
                  type="button"
                  onClick={() =>
                    void performUserPost(
                      {
                        action: 'set_status',
                        userId: userDetail.user.id,
                        status: userDetail.user.accountStatus === 'Archived' ? 'Active' : 'Archived',
                        reason: 'Administrative archive toggle',
                      },
                      `Updated archive state for ${userDetail.user.name}.`
                    )
                  }
                  className="rounded-lg border border-[#E6DEC8] bg-white px-3 py-1.5 text-xs font-semibold text-[#4F4535]"
                >
                  {userDetail.user.accountStatus === 'Archived' ? 'Restore Archived Account' : 'Archive Account'}
                </button>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2 text-xs">
              <div className="rounded-xl border border-[#E6DEC8] p-3">
                <div className="font-bold text-[#926C15] mb-1.5">
                  Saved &amp; Compared Properties ({userDetail.savedProperties.length + userDetail.comparedProperties.length})
                </div>
                {userDetail.comparedProperties.length === 0 && userDetail.savedProperties.length === 0 ? (
                  <p className="text-[#6B5E48]">No properties shortlisted yet.</p>
                ) : (
                  [...userDetail.savedProperties, ...userDetail.comparedProperties].slice(0, 5).map((p: any) => (
                    <div key={p.id} className="py-1 border-b border-[#E6DEC8]/50 last:border-0">
                      <strong>{p.name}</strong> · {p.locality}
                    </div>
                  ))
                )}
              </div>

              <div className="rounded-xl border border-[#E6DEC8] p-3">
                <div className="font-bold text-[#926C15] mb-1.5">
                  Building &amp; Interior Projects ({userDetail.designs.length})
                </div>
                {userDetail.designs.length === 0 ? (
                  <p className="text-[#6B5E48]">No saved Building Studio designs.</p>
                ) : (
                  userDetail.designs.map((d: any) => (
                    <div key={d.id} className="py-1 border-b border-[#E6DEC8]/50 last:border-0">
                      <strong>{d.name}</strong> · {d.plan?.floors} floors
                    </div>
                  ))
                )}
              </div>

              <div className="rounded-xl border border-[#E6DEC8] p-3">
                <div className="font-bold text-[#926C15] mb-1.5">
                  Visits ({userDetail.visits.length}) &amp; Bookings ({userDetail.bookings.length})
                </div>
                {userDetail.visits.slice(0, 4).map((v: any) => (
                  <div key={v.id} className="py-1 text-[11px]">
                    Visit: {v.propertyName} ({v.scheduledDate} · {v.status})
                  </div>
                ))}
                {userDetail.bookings.slice(0, 4).map((b: any) => (
                  <div key={b.id} className="py-1 text-[11px]">
                    Booking {b.id}: ₹{b.bookingAmountInr.toLocaleString('en-IN')} ({b.paymentStatus})
                  </div>
                ))}
                {!userDetail.visits.length && !userDetail.bookings.length && (
                  <p className="text-[#6B5E48]">No visits or bookings recorded.</p>
                )}
              </div>

              <div className="rounded-xl border border-[#E6DEC8] p-3">
                <div className="font-bold text-[#926C15] mb-1.5">Account Activity History</div>
                {(userDetail.user.activityHistory ?? []).length === 0 ? (
                  <p className="text-[#6B5E48]">Account created on {new Date(userDetail.user.registrationDate).toLocaleString('en-IN')}.</p>
                ) : (
                  userDetail.user.activityHistory.slice(0, 6).map((h: any) => (
                    <div key={h.id} className="py-1 border-b border-[#E6DEC8]/50 last:border-0 text-[11px]">
                      <strong>{h.action}</strong>: {h.detail} ({new Date(h.timestamp).toLocaleDateString('en-IN')})
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          SELLER DOSSIER & APPROVAL HISTORY MODAL
      ===================================================================== */}
      {sellerDetail && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          onClick={() => setSellerDetail(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[88vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[#E6DEC8] bg-white p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between border-b border-[#E6DEC8] pb-3">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#926C15]">
                  Seller Verification Dossier &amp; Listings
                </span>
                <h3 className="text-xl font-bold text-[#1C1710]">{sellerDetail.seller.name}</h3>
                <p className="text-xs text-[#6B5E48]">
                  {sellerDetail.seller.email} · {sellerDetail.seller.phone} · {sellerDetail.seller.location}
                </p>
              </div>
              <button type="button" onClick={() => setSellerDetail(null)} className="rounded-full p-1 hover:bg-[#F5EFE0]">
                <X size={18} />
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <h4 className="font-bold text-[#1C1710]">
                Associated Seller Property Listings ({sellerDetail.properties.length})
              </h4>
              {sellerDetail.properties.length === 0 ? (
                <p className="text-[#6B5E48]">No properties submitted by this seller yet.</p>
              ) : (
                sellerDetail.properties.map((p: any) => (
                  <div
                    key={p.id}
                    className="flex items-center justify-between rounded-xl border border-[#E6DEC8] bg-[#FBF8F1] px-3 py-2"
                  >
                    <div>
                      <strong>{p.name}</strong> · {p.locality} · ₹{p.price.toLocaleString('en-IN')} ({p.publicationStatus})
                    </div>
                    {canManageSellers && p.publicationStatus === 'Published' && (
                      <button
                        type="button"
                        onClick={async () => {
                          await performSellerPost(
                            {
                              action: 'hide_property',
                              sellerId: sellerDetail.seller.id,
                              propertyId: p.id,
                              reason: 'Hidden misleading listing during seller review',
                            },
                            `Unpublished ${p.name}.`
                          );
                          setSellerDetail(null);
                        }}
                        className="rounded bg-red-100 px-2.5 py-1 text-[11px] font-semibold text-red-800"
                      >
                        Hide / Unpublish
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>

            <div className="space-y-2 text-xs">
              <h4 className="font-bold text-[#1C1710]">Complete Approval &amp; Audit History</h4>
              {sellerDetail.seller.approvalHistory.length === 0 ? (
                <p className="text-[#6B5E48]">Awaiting initial administrative decision.</p>
              ) : (
                sellerDetail.seller.approvalHistory.map((h) => (
                  <div key={h.id} className="rounded-xl border border-[#E6DEC8] bg-[#FBF8F1] p-3">
                    <div className="flex justify-between font-bold text-[#1C1710]">
                      <span>{h.decision} — by {h.adminName}</span>
                      <span className="text-[11px] font-normal text-[#6B5E48]">
                        {new Date(h.timestamp).toLocaleString('en-IN')}
                      </span>
                    </div>
                    <div className="mt-1 text-[#4F4535]">{h.remarks}</div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* EDIT PERMITTED USER DETAILS MODAL */}
      {editingUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E6DEC8] bg-white p-6 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-[#1C1710]">Edit Permitted User Details</h3>
            <label className="block text-xs font-semibold">
              Full Name
              <input
                value={editingUser.name}
                onChange={(e) => setEditingUser({ ...editingUser, name: e.target.value })}
                className="mt-1 w-full rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-3 py-2 text-xs"
              />
            </label>
            <label className="block text-xs font-semibold">
              Phone Number
              <input
                value={editingUser.phone}
                onChange={(e) => setEditingUser({ ...editingUser, phone: e.target.value })}
                placeholder="+91 98490 00000"
                className="mt-1 w-full rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-3 py-2 text-xs"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="rounded-lg border border-[#E6DEC8] px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await performUserPost(
                    {
                      action: 'update_info',
                      userId: editingUser.id,
                      name: editingUser.name,
                      phone: editingUser.phone,
                    },
                    'Updated permitted user details.'
                  );
                  setEditingUser(null);
                }}
                className="rounded-lg bg-[#926C15] px-4 py-2 text-xs font-semibold text-white"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MANDATORY REASON & CONFIRMATION MODAL */}
      {reasonModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E6DEC8] bg-white p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-[#1C1710]">
              <AlertTriangle size={18} className="text-[#926C15]" />
              <span>{reasonModal.title}</span>
            </div>
            <p className="text-xs text-[#4F4535]">{reasonModal.description}</p>
            <label className="block text-xs font-semibold text-[#1C1710]">
              Administrative Reason / Remarks (Required)
              <textarea
                rows={3}
                required
                value={reasonInput}
                onChange={(e) => setReasonInput(e.target.value)}
                placeholder="Enter clear reason for audit trail and user notification…"
                className="mt-1 w-full rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] p-2.5 text-xs"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReasonModal(null)}
                className="rounded-lg border border-[#E6DEC8] px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!reasonInput.trim() || busy}
                onClick={async () => {
                  const r = reasonInput.trim();
                  const fn = reasonModal.onConfirm;
                  setReasonModal(null);
                  await fn(r);
                }}
                className={`rounded-lg px-4 py-2 text-xs font-semibold text-white disabled:opacity-50 ${
                  reasonModal.tone === 'danger' ? 'bg-red-700 hover:bg-red-800' : 'bg-[#926C15] hover:bg-[#76550F]'
                }`}
              >
                {reasonModal.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DIRECT NOTIFICATION / WARNING EMAIL MODAL */}
      {messageModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E6DEC8] bg-white p-6 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-[#1C1710]">{messageModal.title}</h3>
            <p className="text-xs text-[#6B5E48]">Recipient: {messageModal.recipientLabel}</p>
            <label className="block text-xs font-semibold">
              Subject
              <input
                value={msgSubject}
                onChange={(e) => setMsgSubject(e.target.value)}
                className="mt-1 w-full rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-3 py-2 text-xs"
              />
            </label>
            <label className="block text-xs font-semibold">
              Message Body
              <textarea
                rows={4}
                value={msgBody}
                onChange={(e) => setMsgBody(e.target.value)}
                placeholder="Write official notice or account assistance message…"
                className="mt-1 w-full rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] p-2.5 text-xs"
              />
            </label>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setMessageModal(null)}
                className="rounded-lg border border-[#E6DEC8] px-4 py-2 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!msgBody.trim() || busy}
                onClick={async () => {
                  const fn = messageModal.onSend;
                  setMessageModal(null);
                  await fn(msgSubject, msgBody);
                }}
                className="rounded-lg bg-[#926C15] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"
              >
                Send In-App &amp; Email
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
