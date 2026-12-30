'use client';

import { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  Briefcase,
  CheckCircle2,
  ClipboardList,
  IndianRupee,
  Layers,
  LifeBuoy,
  Loader2,
  LogOut,
  MapPin,
  Package,
  Plus,
  Settings,
  ShieldCheck,
  Trash2,
  User,
} from 'lucide-react';
import { useSiteShell } from './site-shell';
import { ShopDashboard } from './materials/dashboard';
import ProfessionalSupportCenter from './professional-support-center';
import {
  getCategoryDef,
  TELANGANA_SERVICE_LOCATIONS,
  type MaterialProductItem,
  type QuotationStatus,
} from '@/lib/professional-catalog';
import type {
  AdminProfessionalDTO,
  ProfessionalNotificationRecord,
  QuotationRequestRecord,
} from '@/lib/professional-store';

export default function ProfessionalDashboard() {
  const { user, signOut, tell, openAuth } = useSiteShell();
  const [profile, setProfile] = useState<AdminProfessionalDTO | null>(null);
  const [quotations, setQuotations] = useState<QuotationRequestRecord[]>([]);
  const [notifications, setNotifications] = useState<ProfessionalNotificationRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<string>('overview');

  // Editable states
  const [servicesText, setServicesText] = useState('');
  const [description, setDescription] = useState('');
  const [availabilityStatus, setAvailabilityStatus] = useState('Available');
  const [serviceLocations, setServiceLocations] = useState<string[]>([]);
  const [chargesPerSqFt, setChargesPerSqFt] = useState('');
  const [consultationCharges, setConsultationCharges] = useState('');
  const [products, setProducts] = useState<MaterialProductItem[]>([]);
  const [newProdName, setNewProdName] = useState('');
  const [newProdBrand, setNewProdBrand] = useState('');
  const [newProdUnit, setNewProdUnit] = useState('Unit');
  const [newProdPrice, setNewProdPrice] = useState('');

  // Quotation response draft
  const [quoteDrafts, setQuoteDrafts] = useState<
    Record<string, { status: QuotationStatus; amount: string; details: string }>
  >({});

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/professionals/dashboard', { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (data.profile) {
        const p: AdminProfessionalDTO = data.profile;
        setProfile(p);
        setServicesText(Array.isArray(p.servicesProvided) ? p.servicesProvided.join(', ') : '');
        setDescription(p.description ?? '');
        setAvailabilityStatus(p.availabilityStatus ?? 'Available');
        setServiceLocations(Array.isArray(p.serviceLocations) ? p.serviceLocations : []);
        setChargesPerSqFt(String(p.categoryDetails?.chargesPerSqFt || ''));
        setConsultationCharges(String(p.categoryDetails?.consultationCharges || ''));
        setProducts(p.products || []);
      }
      setQuotations(data.quotations || []);
      setNotifications(data.notifications || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user?.role === 'professional') {
      void load();
    } else {
      setLoading(false);
    }
  }, [user?.role, load]);

  if (!user || user.role !== 'professional') {
    return (
      <section className="mx-auto max-w-3xl px-4 py-16 text-center">
        <ShieldCheck size={36} className="mx-auto text-[#926C15]" />
        <h1 className="mt-3 text-2xl font-bold text-[#1C1710]">
          BuildConnect Professional Dashboard
        </h1>
        <p className="mt-2 text-sm text-[#6B5E48]">
          Sign in through <strong>Others</strong> using your approved professional credentials to access your dashboard.
        </p>
        <button
          type="button"
          onClick={() => openAuth({ initialRole: 'seller' })}
          className="mt-5 rounded-xl bg-[#926C15] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#76550F]"
        >
          Sign In via Others
        </button>
      </section>
    );
  }

  if (loading || !profile) {
    return (
      <section className="flex min-h-[60vh] items-center justify-center">
        <Loader2 size={24} className="animate-spin text-[#926C15]" />
      </section>
    );
  }

  if (profile.category === 'materials') return <ShopDashboard profile={profile} notifications={notifications} signOut={signOut} />;
  const catDef = getCategoryDef(profile.category);
  const unreadCount = notifications.filter((n) => !n.read).length;

  const categorySpecificTabs =
    profile.category === 'builders'
      ? [
          { id: 'cat-projects', label: 'Completed & Ongoing Projects' },
          { id: 'cat-team', label: 'Team & Equipment Details' },
        ]
      : profile.category === 'architects'
        ? [
            { id: 'cat-designs', label: 'Architectural & Engineering Services' },
            { id: 'cat-consultations', label: 'Consultation Requests' },
          ]
        : profile.category === 'interiors'
          ? [
              { id: 'cat-packages', label: 'Design Packages & Styles' },
              { id: 'cat-requirements', label: 'Customer Design Requirements' },
            ]
          : [
              { id: 'cat-products', label: 'My Products & Catalogue' },
              { id: 'cat-inventory', label: 'Inventory & Bulk Orders' },
            ];

  const navItems = [
    { id: 'overview', label: 'Dashboard', icon: Layers },
    { id: 'profile', label: 'My Profile', icon: User },
    { id: 'services', label: 'My Services & Specializations', icon: Briefcase },
    { id: 'locations', label: 'Service Locations', icon: MapPin },
    { id: 'pricing', label: 'Pricing & Availability', icon: IndianRupee },
    { id: 'quotations', label: `Quotation Requests (${quotations.length})`, icon: ClipboardList },
    ...categorySpecificTabs.map((t) => ({ id: t.id, label: t.label, icon: Package })),
    { id: 'notifications', label: `Notifications (${unreadCount})`, icon: Bell },
    { id: 'settings', label: 'Account Settings', icon: Settings },
    { id: 'support', label: 'Support Center', icon: LifeBuoy },
  ];

  async function saveProfilePatch(patch: Record<string, unknown>, msg: string) {
    setSaving(true);
    try {
      const res = await fetch('/api/professionals/dashboard', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (!res.ok) {
        tell(data.error || 'Unable to save changes.');
        return;
      }
      if (data.profile) setProfile(data.profile);
      tell(msg);
    } finally {
      setSaving(false);
    }
  }

  async function submitQuotationUpdate(q: QuotationRequestRecord) {
    const draft = quoteDrafts[q.id] || {
      status: q.status,
      amount: q.quotedAmount || '',
      details: q.quotationDetails || '',
    };
    setSaving(true);
    try {
      const res = await fetch('/api/professionals/quotations', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: q.id,
          status: draft.status,
          quotedAmount: draft.amount,
          quotationDetails: draft.details,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        tell(data.error || 'Unable to update quotation.');
        return;
      }
      tell(`Quotation ${q.id} updated to ${draft.status}.`);
      await load();
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="min-h-[82vh] bg-[#FBF8F1] px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-[1400px] space-y-6">
        {/* Top Banner */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E6DEC8] bg-white p-6 shadow-xs">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-bold text-emerald-700">
                <CheckCircle2 size={12} /> Verified {catDef.shortLabel}
              </span>
              <span className="font-mono text-xs font-bold text-[#926C15]">
                {profile.registrationId}
              </span>
            </div>
            <h1 className="mt-2 text-2xl font-bold text-[#1C1710]">
              {profile.companyName || profile.fullName}
            </h1>
            <p className="text-xs text-[#6B5E48]">
              {profile.primarySubcategory} · {profile.city}, {profile.district}
            </p>
          </div>
          <button
            type="button"
            onClick={() => void signOut()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6DEC8] bg-[#FBF8F1] px-4 py-2 text-xs font-semibold text-[#1C1710] hover:border-[#926C15]"
          >
            <LogOut size={14} /> Logout
          </button>
        </div>

        <div className="flex flex-col gap-6 lg:flex-row lg:items-start">
          {/* Sidebar */}
          <aside className="h-fit w-full shrink-0 rounded-2xl border border-[#E6DEC8] bg-white p-3 shadow-xs lg:sticky lg:top-20 lg:w-72">
            <nav className="space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-xs font-semibold transition ${
                      active
                        ? 'bg-[#926C15] text-white shadow-xs'
                        : 'text-[#4F4535] hover:bg-[#FBF8F1]'
                    }`}
                  >
                    <Icon size={15} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>

          {/* Main Content */}
          <main className="flex-1 rounded-2xl border border-[#E6DEC8] bg-white p-6 shadow-xs">
            {activeTab === 'overview' && (
              <div className="space-y-5">
                <h2 className="text-xl font-bold text-[#1C1710]">Dashboard Overview</h2>
                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="rounded-xl border border-[#E6DEC8] bg-[#FBF8F1] p-4">
                    <span className="text-xs text-[#6B5E48]">Quotation Requests</span>
                    <div className="mt-1 text-2xl font-bold text-[#1C1710]">{quotations.length}</div>
                  </div>
                  <div className="rounded-xl border border-[#E6DEC8] bg-[#FBF8F1] p-4">
                    <span className="text-xs text-[#6B5E48]">Service Locations</span>
                    <div className="mt-1 text-2xl font-bold text-[#1C1710]">
                      {profile.serviceLocations?.length ?? 0}
                    </div>
                  </div>
                  <div className="rounded-xl border border-[#E6DEC8] bg-[#FBF8F1] p-4">
                    <span className="text-xs text-[#6B5E48]">Availability</span>
                    <div className="mt-1 text-lg font-bold text-[#926C15]">
                      {profile.availabilityStatus}
                    </div>
                  </div>
                </div>
                <p className="text-xs text-[#6B5E48]">
                  Changes to verified credentials, identity information, or primary specializations require administrator approval. You can freely update your services, portfolio, pricing, product catalogue, service locations, and availability below.
                </p>
              </div>
            )}

            {activeTab === 'profile' && (
              <div className="space-y-4 text-xs">
                <h2 className="text-xl font-bold text-[#1C1710]">My Verified Profile</h2>
                <div className="grid gap-4 rounded-xl border border-[#E6DEC8] bg-[#FBF8F1] p-4 sm:grid-cols-2">
                  <div>
                    <span className="text-[#6B5E48]">Full Name</span>
                    <p className="font-bold text-[#1C1710]">{profile.fullName}</p>
                  </div>
                  <div>
                    <span className="text-[#6B5E48]">Email</span>
                    <p className="font-bold text-[#1C1710]">{profile.email}</p>
                  </div>
                  <div>
                    <span className="text-[#6B5E48]">Category</span>
                    <p className="font-bold text-[#1C1710]">{catDef.label}</p>
                  </div>
                  <div>
                    <span className="text-[#6B5E48]">Primary Specialization</span>
                    <p className="font-bold text-[#1C1710]">{profile.primarySubcategory}</p>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'services' && (
              <div className="space-y-4">
                <h2 className="text-xl font-bold text-[#1C1710]">My Services &amp; Description</h2>
                <label className="block text-xs font-semibold text-[#4F4535]">
                  Services Provided (comma-separated)
                  <input
                    type="text"
                    value={servicesText}
                    onChange={(e) => setServicesText(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#E6DEC8] px-3 py-2.5 text-sm"
                  />
                </label>
                <label className="block text-xs font-semibold text-[#4F4535]">
                  Professional Description
                  <textarea
                    rows={4}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#E6DEC8] px-3 py-2.5 text-sm"
                  />
                </label>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() =>
                    void saveProfilePatch(
                      {
                        servicesProvided: servicesText
                          .split(',')
                          .map((s) => s.trim())
                          .filter(Boolean),
                        description,
                      },
                      'Services & description updated.'
                    )
                  }
                  className="rounded-xl bg-[#926C15] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#76550F]"
                >
                  Save Changes
                </button>
              </div>
            )}

            {activeTab === 'locations' && (
              <div className="space-y-4">
                <h2 className="text-xl font-bold text-[#1C1710]">Service Locations</h2>
                <div className="flex flex-wrap gap-2">
                  {TELANGANA_SERVICE_LOCATIONS.map((loc) => {
                    const active = serviceLocations.includes(loc);
                    return (
                      <button
                        key={loc}
                        type="button"
                        onClick={() =>
                          setServiceLocations((prev) =>
                            prev.includes(loc) ? prev.filter((l) => l !== loc) : [...prev, loc]
                          )
                        }
                        className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${
                          active
                            ? 'border-[#926C15] bg-[#926C15] text-white'
                            : 'border-[#E6DEC8] bg-[#FBF8F1] text-[#4F4535]'
                        }`}
                      >
                        {loc}
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() =>
                    void saveProfilePatch({ serviceLocations }, 'Service locations updated.')
                  }
                  className="rounded-xl bg-[#926C15] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#76550F]"
                >
                  Save Locations
                </button>
              </div>
            )}

            {activeTab === 'pricing' && (
              <div className="space-y-4">
                <h2 className="text-xl font-bold text-[#1C1710]">Pricing &amp; Availability</h2>
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="block text-xs font-semibold text-[#4F4535]">
                    Availability Status
                    <select
                      value={availabilityStatus}
                      onChange={(e) => setAvailabilityStatus(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E6DEC8] bg-white px-3 py-2.5 text-sm"
                    >
                      <option value="Available">Available</option>
                      <option value="Limited Slots">Limited Slots</option>
                      <option value="Booked Until Next Month">Booked Until Next Month</option>
                    </select>
                  </label>
                  <label className="block text-xs font-semibold text-[#4F4535]">
                    Indicative Charges per Sq. Ft.
                    <input
                      type="text"
                      value={chargesPerSqFt}
                      onChange={(e) => setChargesPerSqFt(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E6DEC8] px-3 py-2.5 text-sm"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-[#4F4535]">
                    Consultation Charges
                    <input
                      type="text"
                      value={consultationCharges}
                      onChange={(e) => setConsultationCharges(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E6DEC8] px-3 py-2.5 text-sm"
                    />
                  </label>
                </div>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() =>
                    void saveProfilePatch(
                      {
                        availabilityStatus,
                        categoryDetails: {
                          ...profile.categoryDetails,
                          chargesPerSqFt,
                          consultationCharges,
                        },
                      },
                      'Pricing & availability updated.'
                    )
                  }
                  className="rounded-xl bg-[#926C15] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#76550F]"
                >
                  Save Pricing &amp; Availability
                </button>
              </div>
            )}

            {activeTab === 'quotations' && (
              <div className="space-y-4">
                <h2 className="text-xl font-bold text-[#1C1710]">
                  Customer Quotation Requests ({quotations.length})
                </h2>
                {quotations.length === 0 ? (
                  <p className="rounded-xl border border-[#E6DEC8] bg-[#FBF8F1] p-6 text-center text-xs text-[#6B5E48]">
                    No quotation requests received yet.
                  </p>
                ) : (
                  <div className="space-y-4">
                    {quotations.map((q) => {
                      const draft = quoteDrafts[q.id] || {
                        status: q.status,
                        amount: q.quotedAmount || '',
                        details: q.quotationDetails || '',
                      };
                      return (
                        <div
                          key={q.id}
                          className="space-y-3 rounded-xl border border-[#E6DEC8] bg-[#FBF8F1] p-4 text-xs"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <span className="font-mono font-bold text-[#926C15]">{q.id}</span>
                              <h3 className="text-sm font-bold text-[#1C1710]">
                                {q.customerName} · {q.location}
                              </h3>
                              <p className="text-[#6B5E48]">
                                {q.customerPhone} · {q.customerEmail} · Budget: {q.budget} · Timeline: {q.preferredTimeline}
                              </p>
                            </div>
                            <span className="rounded-full bg-white px-3 py-1 font-bold text-[#926C15]">
                              {q.status}
                            </span>
                          </div>
                          <p className="text-[#4F4535]">{q.projectRequirements}</p>
                          <div className="grid gap-3 border-t border-[#E6DEC8] pt-3 sm:grid-cols-3">
                            <select
                              value={draft.status}
                              onChange={(e) =>
                                setQuoteDrafts((prev) => ({
                                  ...prev,
                                  [q.id]: { ...draft, status: e.target.value as QuotationStatus },
                                }))
                              }
                              className="rounded-xl border border-[#E6DEC8] bg-white px-3 py-2"
                            >
                              {[
                                'Pending',
                                'Under Review',
                                'Quotation Submitted',
                                'Accepted',
                                'Declined',
                                'Cancelled',
                              ].map((s) => (
                                <option key={s} value={s}>
                                  {s}
                                </option>
                              ))}
                            </select>
                            <input
                              type="text"
                              value={draft.amount}
                              onChange={(e) =>
                                setQuoteDrafts((prev) => ({
                                  ...prev,
                                  [q.id]: { ...draft, amount: e.target.value },
                                }))
                              }
                              placeholder="Quoted Amount (e.g. ₹14,50,000)"
                              className="rounded-xl border border-[#E6DEC8] bg-white px-3 py-2"
                            />
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() => void submitQuotationUpdate(q)}
                              className="rounded-xl bg-[#926C15] px-4 py-2 font-semibold text-white hover:bg-[#76550F]"
                            >
                              Send Quotation Response
                            </button>
                          </div>
                          <input
                            type="text"
                            value={draft.details}
                            onChange={(e) =>
                              setQuoteDrafts((prev) => ({
                                ...prev,
                                [q.id]: { ...draft, details: e.target.value },
                              }))
                            }
                            placeholder="Scope, inclusions, validity notes..."
                            className="w-full rounded-xl border border-[#E6DEC8] bg-white px-3 py-2"
                          />
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'cat-products' && (
              <div className="space-y-4">
                <h2 className="text-xl font-bold text-[#1C1710]">My Products &amp; Catalogue</h2>
                <div className="grid gap-3 rounded-xl border border-[#E6DEC8] bg-[#FBF8F1] p-4 sm:grid-cols-4">
                  <input
                    type="text"
                    value={newProdName}
                    onChange={(e) => setNewProdName(e.target.value)}
                    placeholder="Product Name"
                    className="rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    value={newProdBrand}
                    onChange={(e) => setNewProdBrand(e.target.value)}
                    placeholder="Brand"
                    className="rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 text-xs"
                  />
                  <input
                    type="text"
                    value={newProdPrice}
                    onChange={(e) => setNewProdPrice(e.target.value)}
                    placeholder="Unit Price (INR)"
                    className="rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newProdName.trim() || !newProdPrice.trim()) return;
                      const next = [
                        ...products,
                        {
                          id: `prod-${Date.now()}`,
                          productName: newProdName.trim(),
                          materialCategory: profile.primarySubcategory,
                          brandName: newProdBrand.trim(),
                          qualityGrade: 'Standard',
                          measurementUnit: newProdUnit,
                          unitPrice: newProdPrice.trim(),
                          availableQuantity: 'In Stock',
                          minOrderQuantity: '1',
                          description: '',
                        },
                      ];
                      setProducts(next);
                      setNewProdName('');
                      setNewProdBrand('');
                      setNewProdPrice('');
                      void saveProfilePatch({ products: next }, 'Product added to catalogue.');
                    }}
                    className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#926C15] px-3 py-2 text-xs font-semibold text-white"
                  >
                    <Plus size={14} /> Add Product
                  </button>
                </div>

                <div className="space-y-2">
                  {products.map((prod) => (
                    <div
                      key={prod.id}
                      className="flex items-center justify-between rounded-xl border border-[#E6DEC8] p-3 text-xs"
                    >
                      <div>
                        <strong className="text-sm text-[#1C1710]">{prod.productName}</strong>
                        <p className="text-[#6B5E48]">
                          {prod.brandName} · ₹{prod.unitPrice} / {prod.measurementUnit}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const next = products.filter((p) => p.id !== prod.id);
                          setProducts(next);
                          void saveProfilePatch({ products: next }, 'Product removed.');
                        }}
                        className="rounded-lg border border-red-200 px-2.5 py-1 text-red-700"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab.startsWith('cat-') && activeTab !== 'cat-products' && (
              <div className="space-y-4 text-xs">
                <h2 className="text-xl font-bold text-[#1C1710]">
                  {categorySpecificTabs.find((t) => t.id === activeTab)?.label}
                </h2>
                <div className="rounded-xl border border-[#E6DEC8] bg-[#FBF8F1] p-4">
                  <p className="text-[#4F4535]">
                    All category-specific capabilities, portfolio items ({profile.portfolioItems?.length ?? 0}), and active customer requests are synced with your BuildConnect profile.
                  </p>
                </div>
              </div>
            )}

            {activeTab === 'notifications' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-xl font-bold text-[#1C1710]">Notifications</h2>
                  <button
                    type="button"
                    onClick={() =>
                      void saveProfilePatch(
                        { markNotificationsRead: true },
                        'Notifications marked as read.'
                      ).then(load)
                    }
                    className="text-xs font-semibold text-[#926C15] hover:underline"
                  >
                    Mark all read
                  </button>
                </div>
                <div className="space-y-2">
                  {notifications.length === 0 ? (
                    <p className="text-xs text-[#6B5E48]">No notifications yet.</p>
                  ) : (
                    notifications.map((n) => (
                      <div
                        key={n.id}
                        className={`rounded-xl border p-3.5 text-xs ${
                          n.read
                            ? 'border-[#E6DEC8] bg-white'
                            : 'border-[#926C15] bg-[#F5EFE0]/50'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <strong className="text-[#1C1710]">{n.title}</strong>
                          <span className="text-[11px] text-[#6B5E48]">
                            {new Date(n.createdAt).toLocaleString()}
                          </span>
                        </div>
                        <p className="mt-1 text-[#4F4535]">{n.message}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {activeTab === 'settings' && (
              <div className="space-y-3 text-xs">
                <h2 className="text-xl font-bold text-[#1C1710]">Account Settings</h2>
                <p className="text-[#4F4535]">
                  Account Status: <strong className="text-emerald-700">{profile.accountStatus}</strong> · Verification Status: <strong>{profile.status}</strong>
                </p>
                <p className="text-[#6B5E48]">
                  To update identity documents, PAN, or verified business registrations, contact RealHouz Administrator Support.
                </p>
              </div>
            )}

            {activeTab === 'support' && (
              <ProfessionalSupportCenter
                tell={tell}
                onTicketSubmitted={() => void load()}
              />
            )}
          </main>
        </div>
      </div>
    </section>
  );
}
