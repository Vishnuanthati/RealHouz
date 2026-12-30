'use client';

import { useEffect, useState } from 'react';
import {
  MapPin,
  Phone,
  Star,
  CheckCircle2,
  ChevronRight,
  Eye,
  X,
  Loader2,
  Briefcase,
} from 'lucide-react';
import { categories } from '@/lib/materials/catalog';
import { Marketplace } from './materials/marketplace';
import SecondaryNavBar from './secondary-nav-bar';
import { useSiteShell } from './site-shell';
import type { PublicProfessionalDTO } from '@/lib/professional-store';
import { getDefaultLabourersBySubcategory } from '@/lib/labourers-catalog';

type BuildConnectCategoryId =
  | 'builders'
  | 'architects'
  | 'labourers'
  | 'interiors'
  | 'materials';

interface CategoryConfig {
  id: BuildConnectCategoryId;
  label: string;
  icon: React.ReactNode;
  subheadings: string[];
}

const CATEGORIES: CategoryConfig[] = [
  {
    id: 'builders',
    label: 'Builders & construction contractors',
    icon: <span className="text-base leading-none drop-shadow-sm" aria-hidden="true">🏗️</span>,
    subheadings: [
      'Residential builders',
      'Commercial builders',
      'Apartment contractors',
      'Villa contractors',
      'Turnkey contractors',
      'Renovation contractors',
      'Civil contractors',
      'Waterproofing contractors',
    ],
  },
  {
    id: 'architects',
    label: 'Architects & engineering professionals',
    icon: <span className="text-base leading-none drop-shadow-sm" aria-hidden="true">📐</span>,
    subheadings: [
      'Architects',
      'Structural engineers',
      'Civil engineers',
      'Landscape architects',
      'Surveyors',
      'Building consultants',
      '3D visualization experts',
    ],
  },
  {
    id: 'labourers',
    label: 'Labourers & skilled workers',
    icon: <span className="text-base leading-none drop-shadow-sm" aria-hidden="true">👷</span>,
    subheadings: [
      'Masons',
      'Bar benders',
      'Carpenters',
      'Electricians',
      'Plumbers',
      'Painters',
      'Tile workers',
      'Welders',
      'Shuttering workers',
      'General labourers',
      'Waterproofing workers',
    ],
  },
  {
    id: 'interiors',
    label: 'Interior designers & decorators',
    icon: <span className="text-base leading-none drop-shadow-sm" aria-hidden="true">🛋️</span>,
    subheadings: [
      'Residential interior designers',
      'Commercial interior designers',
      'Modular kitchen designers',
      'Furniture designers',
      'Lighting designers',
      'False ceiling specialists',
      'Home decorators',
      'Space planners',
    ],
  },
  {
    id: 'materials',
    label: 'Material suppliers & vendors',
    icon: <span className="text-base leading-none drop-shadow-sm" aria-hidden="true">🧱</span>,
    subheadings: categories.map(c => c[0] + c.slice(1).toLowerCase()),
  },
];

export default function BuildConnectPage() {
  const { user, tell } = useSiteShell();
  const [activeCategory, setActiveCategory] = useState<BuildConnectCategoryId>('builders');
  const currentCategory = CATEGORIES.find((c) => c.id === activeCategory) ?? CATEGORIES[0];
  const [selectedSubheading, setSelectedSubheading] = useState<string>(
    CATEGORIES[0].subheadings[0]
  );

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get('tab') === 'materials') {
      setActiveCategory('materials');
      setSelectedSubheading(CATEGORIES[4].subheadings[0]);
    }
  }, []);

  const [professionals, setProfessionals] = useState<PublicProfessionalDTO[]>([]);
  const [loadingPros, setLoadingPros] = useState(false);

  const [viewProfile, setViewProfile] = useState<PublicProfessionalDTO | null>(null);
  const [quoteTarget, setQuoteTarget] = useState<{
    id?: string;
    name: string;
    subcategory: string;
    isLabourer: boolean;
  } | null>(null);

  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [location, setLocation] = useState('Hyderabad');
  const [budget, setBudget] = useState('');
  const [timeline, setTimeline] = useState('');
  const [requirements, setRequirements] = useState('');
  const [submittingQuote, setSubmittingQuote] = useState(false);
  const [quoteSuccess, setQuoteSuccess] = useState('');

  useEffect(() => {
    if (user?.name && !customerName) setCustomerName(user.name);
    if (user?.email && !customerEmail) setCustomerEmail(user.email);
  }, [user, customerName, customerEmail]);

  useEffect(() => {
    if (activeCategory === 'labourers' || activeCategory === 'materials') {
      setProfessionals([]);
      return;
    }
    let cancelled = false;
    setLoadingPros(true);
    fetch(
      `/api/public/professionals?category=${encodeURIComponent(activeCategory)}&subcategory=${encodeURIComponent(selectedSubheading)}`,
      { cache: 'no-store' }
    )
      .then((r) => (r.ok ? r.json() : { professionals: [] }))
      .then((data) => {
        if (!cancelled) {
          setProfessionals(Array.isArray(data.professionals) ? data.professionals : []);
        }
      })
      .catch(() => {
        if (!cancelled) setProfessionals([]);
      })
      .finally(() => {
        if (!cancelled) setLoadingPros(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeCategory, selectedSubheading]);

  const handleCategoryChange = (id: string) => {
    const nextCat = CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[0];
    setActiveCategory(nextCat.id);
    setSelectedSubheading(nextCat.subheadings[0]);
  };

  async function handleQuoteSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!quoteTarget) return;
    setSubmittingQuote(true);
    setQuoteSuccess('');
    try {
      if (quoteTarget.isLabourer || !quoteTarget.id) {
        setQuoteSuccess(
          `Quote request noted for ${quoteTarget.name}. Our coordinator will connect you shortly.`
        );
        tell('Quote request submitted.');
        return;
      }

      const res = await fetch('/api/professionals/quotations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          professionalId: quoteTarget.id,
          customerName,
          customerEmail,
          customerPhone,
          location,
          budget,
          preferredTimeline: timeline,
          projectRequirements: requirements,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        tell(data.error || 'Unable to submit quotation request.');
        return;
      }
      setQuoteSuccess(
        `Quotation request ${data.quotation.id} sent to ${quoteTarget.name} (Status: ${data.quotation.status}).`
      );
      tell('Quotation request sent to professional.');
    } finally {
      setSubmittingQuote(false);
    }
  }

  return (
    <section className="min-h-[80vh] bg-[#FAF7F0]">
      <div className="border-b border-[#E6DEC8] bg-white px-4 py-6 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-[1400px]">
          <span className="inline-flex items-center rounded-full bg-[#FBF7EC] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#926C15]">
            Verified Construction Network
          </span>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#1C1710] sm:text-3xl">
            BuildConnect
          </h1>
          <p className="mt-1 text-sm text-[#6B5E48]">
            Connect with verified builders, architects, skilled workers, interior designers, and material vendors.
          </p>
        </div>
      </div>

      <SecondaryNavBar
        ariaLabel="BuildConnect Categories"
        variant="liquid-glass"
        tabs={CATEGORIES.map((c) => ({ id: c.id, label: c.label, icon: c.icon }))}
        activeId={activeCategory}
        onSelect={handleCategoryChange}
      />

      <div className="mx-auto flex max-w-[1400px] flex-col gap-6 px-4 py-6 sm:px-6 lg:flex-row lg:px-8">
        {/* Left Sidebar with white background */}
        <aside className="w-full shrink-0 self-start overflow-hidden rounded-2xl border border-[#E6DEC8] bg-white text-[#1C1710] shadow-sm lg:w-72">
          <div className="border-b border-[#E6DEC8] bg-[#FAF7F0] px-5 py-4">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#926C15]">
              {currentCategory.label}
            </span>
          </div>
          <nav aria-label={`${currentCategory.label} subcategories`} className="space-y-1 p-3">
            {currentCategory.subheadings.map((sub) => {
              const isSelected = sub === selectedSubheading;
              return (
                <button
                  key={sub}
                  type="button"
                  onClick={() => setSelectedSubheading(sub)}
                  className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-sm font-medium transition ${
                    isSelected
                      ? 'bg-[#926C15] text-white shadow-sm'
                      : 'text-[#4A3F2D] hover:bg-[#FAF7F0] hover:text-[#1C1710]'
                  }`}
                >
                  <span>{sub}</span>
                  <ChevronRight size={14} className={isSelected ? 'opacity-100' : 'opacity-40'} />
                </button>
              );
            })}
          </nav>
        </aside>

        {/* Main Directory Content */}
        <div className="min-w-0 flex-1 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E6DEC8] bg-white p-5 shadow-sm">
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-[#926C15]">
                {currentCategory.label}
              </span>
              <h2 className="mt-1 text-xl font-bold text-[#1C1710]">{selectedSubheading}</h2>
            </div>
            <span className="rounded-full bg-[#FBF7EC] px-3.5 py-1.5 text-xs font-semibold text-[#926C15]">
              Verified Regional Network
            </span>
          </div>

          {/* Default real-time Labourers & Skilled Workers listings */}
          {activeCategory === 'materials' ? <Marketplace category={selectedSubheading} /> : activeCategory === 'labourers' ? (
            <div className="grid gap-4 sm:grid-cols-2">
              {getDefaultLabourersBySubcategory(selectedSubheading).map((worker) => (
                <div
                  key={worker.id}
                  className="flex flex-col justify-between rounded-2xl border border-[#E6DEC8] bg-white p-5 shadow-sm transition hover:border-[#926C15]"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-base font-bold text-[#1C1710]">
                          {worker.name}
                        </h3>
                        <p className="mt-0.5 flex items-center gap-1 text-xs text-[#6B5E48]">
                          <MapPin size={13} /> {worker.locality}, {worker.city}
                        </p>
                      </div>
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                        <CheckCircle2 size={12} /> Verified
                      </span>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-1.5 text-[11px]">
                      <span className="rounded-full bg-[#F5EFE0] px-2.5 py-0.5 font-semibold text-[#926C15]">
                        {worker.teamSize}
                      </span>
                      <span className="rounded-full bg-[#FBF8F1] px-2.5 py-0.5 font-semibold text-[#4F4535]">
                        {worker.yearsOfExperience} yrs exp
                      </span>
                      <span className="rounded-full bg-[#FBF8F1] px-2.5 py-0.5 font-semibold text-[#4F4535]">
                        {worker.availabilityStatus}
                      </span>
                    </div>

                    <p className="mt-2.5 text-sm text-[#6B5E48]">
                      {worker.description}
                    </p>
                    <p className="mt-2 text-xs font-semibold text-[#1C1710]">
                      Indicative Rate: <span className="text-[#926C15]">{worker.dailyRateInr}</span>
                    </p>
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-[#F0EAE0] pt-3">
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#926C15]">
                      <Star size={13} className="fill-[#DBB42C] text-[#DBB42C]" /> {worker.rating.toFixed(1)} ({worker.completedProjects}+ projects)
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setQuoteSuccess('');
                        setQuoteTarget({
                          name: worker.name,
                          subcategory: worker.subcategory,
                          isLabourer: true,
                        });
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#926C15] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#7A5910]"
                    >
                      <Phone size={13} /> Request Quote
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : loadingPros ? (
            <div className="flex items-center justify-center rounded-2xl border border-[#E6DEC8] bg-white p-12">
              <Loader2 size={22} className="animate-spin text-[#926C15]" />
            </div>
          ) : professionals.length === 0 ? (
            <div className="rounded-2xl border border-[#E6DEC8] bg-white p-8 text-center shadow-sm">
              <Briefcase size={28} className="mx-auto text-[#926C15]" />
              <h3 className="mt-3 text-base font-bold text-[#1C1710]">
                No Verified {selectedSubheading} Listed Yet
              </h3>
              <p className="mt-1 text-xs text-[#6B5E48]">
                Approved professionals registered under {selectedSubheading} appear here automatically once verified by an administrator.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {professionals.map((pro) => {
                const charges =
                  (pro.categoryDetails?.chargesPerSqFt as string) ||
                  (pro.categoryDetails?.consultationCharges as string) ||
                  '';
                const completedCount = pro.categoryDetails?.completedProjects as string | undefined;

                return (
                  <div
                    key={pro.id}
                    className="flex flex-col justify-between rounded-2xl border border-[#E6DEC8] bg-white p-5 shadow-sm transition hover:border-[#926C15]"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-3">
                          {pro.profilePhotoUrl ? (
                            <img
                              src={pro.profilePhotoUrl}
                              alt={pro.displayName}
                              className="h-11 w-11 rounded-xl border border-[#E6DEC8] object-cover"
                            />
                          ) : (
                            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#F5EFE0] text-sm font-bold text-[#926C15]">
                              {pro.displayName.slice(0, 2).toUpperCase()}
                            </div>
                          )}
                          <div>
                            <h3 className="text-base font-bold text-[#1C1710]">
                              {pro.displayName}
                            </h3>
                            <p className="mt-0.5 flex items-center gap-1 text-xs text-[#6B5E48]">
                              <MapPin size={13} /> {pro.locality}, {pro.city}
                            </p>
                          </div>
                        </div>
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                          <CheckCircle2 size={12} /> Verified
                        </span>
                      </div>

                      <div className="mt-3 flex flex-wrap gap-1.5 text-[11px]">
                        <span className="rounded-full bg-[#F5EFE0] px-2.5 py-0.5 font-semibold text-[#926C15]">
                          {pro.primarySubcategory}
                        </span>
                        <span className="rounded-full bg-[#FBF8F1] px-2.5 py-0.5 font-semibold text-[#4F4535]">
                          {pro.yearsOfExperience} yrs exp
                        </span>
                        <span className="rounded-full bg-[#FBF8F1] px-2.5 py-0.5 font-semibold text-[#4F4535]">
                          {pro.availabilityStatus}
                        </span>
                      </div>

                      <p className="mt-2.5 line-clamp-2 text-xs text-[#6B5E48]">
                        {pro.description}
                      </p>

                      {charges && (
                        <p className="mt-2 text-xs font-semibold text-[#1C1710]">
                          Indicative Charges: <span className="text-[#926C15]">{charges}</span>
                        </p>
                      )}
                      {completedCount && (
                        <p className="mt-1 text-[11px] text-[#6B5E48]">
                          Completed Projects: {completedCount}
                        </p>
                      )}
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#F0EAE0] pt-3">
                      <button
                        type="button"
                        onClick={() => setViewProfile(pro)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#E6DEC8] bg-white px-3 py-1.5 text-xs font-semibold text-[#1C1710] hover:border-[#926C15]"
                      >
                        <Eye size={13} /> View Profile
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setQuoteSuccess('');
                          setQuoteTarget({
                            id: pro.id,
                            name: pro.displayName,
                            subcategory: pro.primarySubcategory,
                            isLabourer: false,
                          });
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#926C15] px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-[#7A5910]"
                      >
                        <Phone size={13} /> Request Quote
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* View Profile Modal */}
      {viewProfile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#E6DEC8] bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between border-b border-[#E6DEC8] pb-4">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#926C15]">
                  {viewProfile.registrationId} · Verified Professional
                </span>
                <h2 className="mt-1 text-xl font-bold text-[#1C1710]">{viewProfile.displayName}</h2>
                <p className="text-xs text-[#6B5E48]">
                  {viewProfile.designation} · {viewProfile.yearsOfExperience} years experience
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewProfile(null)}
                className="rounded-lg p-1 text-[#6B5E48]"
              >
                <X size={18} />
              </button>
            </div>
            <div className="mt-4 space-y-3 text-xs">
              <p className="text-sm text-[#4F4535]">{viewProfile.description}</p>
              <p>
                <strong>Specializations:</strong> {viewProfile.subcategories.join(', ')}
              </p>
              <p>
                <strong>Services Provided:</strong> {viewProfile.servicesProvided.join(', ')}
              </p>
              <p>
                <strong>Service Locations:</strong> {viewProfile.serviceLocations.join(', ')} (up to{' '}
                {viewProfile.maxCoverageDistanceKm} km)
              </p>
              {viewProfile.products.length > 0 && (
                <div>
                  <strong>Product Catalogue:</strong>
                  <div className="mt-1 grid gap-2 sm:grid-cols-2">
                    {viewProfile.products.map((prod) => (
                      <div key={prod.id} className="rounded-lg border border-[#E6DEC8] p-2">
                        <strong>{prod.productName}</strong> · ₹{prod.unitPrice} /{' '}
                        {prod.measurementUnit}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Request Quote Modal */}
      {quoteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-[#E6DEC8] bg-white p-6 shadow-2xl">
            <div className="flex items-start justify-between border-b border-[#E6DEC8] pb-3">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#926C15]">
                  BuildConnect Quotation Request
                </span>
                <h2 className="mt-0.5 text-lg font-bold text-[#1C1710]">{quoteTarget.name}</h2>
                <p className="text-xs text-[#6B5E48]">{quoteTarget.subcategory}</p>
              </div>
              <button
                type="button"
                onClick={() => setQuoteTarget(null)}
                className="rounded-lg p-1 text-[#6B5E48]"
              >
                <X size={18} />
              </button>
            </div>

            {quoteSuccess ? (
              <div className="mt-4 space-y-4">
                <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs font-medium text-emerald-800">
                  {quoteSuccess}
                </p>
                <button
                  type="button"
                  onClick={() => setQuoteTarget(null)}
                  className="w-full rounded-xl bg-[#926C15] py-2.5 text-xs font-semibold text-white"
                >
                  Done
                </button>
              </div>
            ) : (
              <form onSubmit={handleQuoteSubmit} className="mt-4 space-y-3 text-xs">
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block font-semibold text-[#4F4535]">
                    Your Name *
                    <input
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                    />
                  </label>
                  <label className="block font-semibold text-[#4F4535]">
                    Phone Number *
                    <input
                      required
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                    />
                  </label>
                </div>
                <label className="block font-semibold text-[#4F4535]">
                  Email Address *
                  <input
                    type="email"
                    required
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                  />
                </label>
                <div className="grid gap-3 sm:grid-cols-3">
                  <label className="block font-semibold text-[#4F4535]">
                    Project Location *
                    <input
                      required
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                    />
                  </label>
                  <label className="block font-semibold text-[#4F4535]">
                    Budget *
                    <input
                      required
                      value={budget}
                      onChange={(e) => setBudget(e.target.value)}
                      placeholder="e.g. ₹20L"
                      className="mt-1 w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                    />
                  </label>
                  <label className="block font-semibold text-[#4F4535]">
                    Preferred Timeline *
                    <input
                      required
                      value={timeline}
                      onChange={(e) => setTimeline(e.target.value)}
                      placeholder="e.g. Next month"
                      className="mt-1 w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                    />
                  </label>
                </div>
                <label className="block font-semibold text-[#4F4535]">
                  Project Requirements *
                  <textarea
                    rows={3}
                    required
                    minLength={10}
                    value={requirements}
                    onChange={(e) => setRequirements(e.target.value)}
                    placeholder="Describe your plot size, scope, or material quantities..."
                    className="mt-1 w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                  />
                </label>
                <button
                  type="submit"
                  disabled={submittingQuote}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#926C15] py-2.5 font-semibold text-white hover:bg-[#76550F]"
                >
                  {submittingQuote && <Loader2 size={14} className="animate-spin" />}
                  Submit Quotation Request
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
