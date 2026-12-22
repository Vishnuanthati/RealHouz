'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Download,
  Mail,
  Pause,
  RefreshCw,
  Search,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import type { AdminAccountDTO } from '@/lib/admin-types';
import type { PropertyDiscountRecord } from '@/lib/seller-ecosystem-store';

function formatInr(n: number): string {
  return `₹${Math.round(n).toLocaleString('en-IN')}`;
}

export default function DiscountsView({
  notify,
}: {
  admin: AdminAccountDTO;
  notify: (msg: string) => void;
}) {
  const [discounts, setDiscounts] = useState<PropertyDiscountRecord[]>([]);
  const [stats, setStats] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/discounts', { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setDiscounts(data.discounts || []);
        setStats(data.stats || {});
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
    return discounts.filter((d) => {
      if (statusFilter !== 'All' && d.status !== statusFilter) return false;
      if (q) {
        const hay = `${d.id} ${d.sellerName} ${d.sellerEmail} ${d.propertyName} ${d.propertyLocation} ${d.discountTitle}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [discounts, search, statusFilter]);

  async function runAction(id: string, action: string, reason?: string) {
    const res = await fetch('/api/admin/discounts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id, action, reason }),
    });
    const data = await res.json();
    if (!res.ok) {
      notify(data.error || 'Action failed.');
      return;
    }
    notify(`Discount ${action} completed and synchronized.`);
    await load();
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#926C15]">
            Marketplace Pricing &amp; Authenticity
          </span>
          <h1 className="text-2xl font-bold text-[#1C1710]">Discounts &amp; Offers Management</h1>
          <p className="text-xs text-[#6B5E48]">
            Monitor active seller discounts, review price authenticity, and pause or remove misleading offers.
          </p>
        </div>
        <div className="flex gap-2">
          <a
            href="/api/admin/discounts?export=csv"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2 text-xs font-semibold text-[#926C15]"
          >
            <Download size={14} /> Export CSV
          </a>
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2 text-xs font-semibold"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid gap-3 sm:grid-cols-4 lg:grid-cols-8">
        {[
          ['Total Offers', stats.total ?? 0],
          ['Active', stats.active ?? 0],
          ['Scheduled', stats.scheduled ?? 0],
          ['Expired', stats.expired ?? 0],
          ['Cancelled', stats.cancelled ?? 0],
          ['Discounted Plots', stats.discountedPlots ?? 0],
          ['Discounted Villas', stats.discountedVillas ?? 0],
          ['Max Discount %', `${stats.highestDiscountPct ?? 0}%`],
        ].map(([label, val]) => (
          <div key={String(label)} className="rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-3">
            <span className="text-[11px] text-[#6B5E48]">{label}</span>
            <div className="mt-1 text-lg font-bold text-[#1C1710]">{val}</div>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 rounded-2xl border border-[#E6DEC8] bg-white p-4">
        <div className="relative flex-1 min-w-[220px]">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B5E48]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Offer ID, seller, property, location..."
            className="w-full rounded-xl border border-[#E6DEC8] py-2 pl-8 pr-3 text-xs"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 text-xs"
        >
          {['All', 'Active', 'Scheduled', 'Paused', 'Expired', 'Cancelled', 'Draft'].map((s) => (
            <option key={s} value={s}>{s}</option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-2xl border border-[#E6DEC8] bg-white shadow-xs">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-[#E6DEC8] bg-[#FBF8F1] text-[11px] uppercase text-[#6B5E48]">
            <tr>
              <th className="px-4 py-3">Offer ID</th>
              <th className="px-4 py-3">Property &amp; Seller</th>
              <th className="px-4 py-3">Pricing</th>
              <th className="px-4 py-3">Duration</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F0EAE0]">
            {filtered.map((d) => (
              <tr key={d.id}>
                <td className="px-4 py-3 font-mono font-bold text-[#926C15]">{d.id}</td>
                <td className="px-4 py-3">
                  <div className="font-bold text-[#1C1710]">
                    {d.propertyName} ({d.propertyType})
                  </div>
                  <div className="text-[11px] text-[#6B5E48]">
                    Seller: {d.sellerName} · {d.propertyLocation}
                  </div>
                </td>
                <td className="px-4 py-3">
                  <span className="line-through text-[#6B5E48]">{formatInr(d.originalPrice)}</span>{' '}
                  <strong className="text-emerald-700">{formatInr(d.finalDiscountedPrice)}</strong>
                  <div className="text-[11px] font-semibold text-[#926C15]">
                    {d.discountPercentage}% OFF ({d.discountType})
                  </div>
                </td>
                <td className="px-4 py-3 text-[11px] text-[#6B5E48]">
                  {new Date(d.startDateTime).toLocaleDateString()} –{' '}
                  {new Date(d.endDateTime).toLocaleDateString()}
                </td>
                <td className="px-4 py-3">
                  <span className="rounded-full bg-[#F5EFE0] px-2.5 py-0.5 text-[10px] font-bold text-[#926C15]">
                    {d.status}
                  </span>
                </td>
                <td className="px-4 py-3 text-right">
                  <div className="inline-flex gap-1.5">
                    {d.status === 'Active' && (
                      <button
                        type="button"
                        onClick={() => void runAction(d.id, 'pause', 'Paused for authenticity review')}
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 font-semibold text-amber-900"
                      >
                        <Pause size={11} /> Pause
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void runAction(d.id, 'notify', 'Please verify your offer pricing.')}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E6DEC8] px-2.5 py-1 font-semibold"
                    >
                      <Mail size={11} /> Notify
                    </button>
                    <button
                      type="button"
                      onClick={() => void runAction(d.id, 'remove', 'Removed by Administrator')}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-2.5 py-1 font-semibold text-red-700"
                    >
                      <Trash2 size={11} /> Remove
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-[#6B5E48]">
                  {loading ? 'Loading discounts…' : 'No property discounts found.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
