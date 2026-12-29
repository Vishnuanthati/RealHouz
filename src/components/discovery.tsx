'use client';

import {
  CalendarCheck,
  Compass,
  Play,
  RotateCcw,
  SearchX,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Listing } from '@/lib/data';
import { applyDiscoverFilters, normalizeBaseListing } from '@/lib/discover-engine';
import { ALL_DISCOVER_SAMPLES } from '@/lib/discover-samples';
import {
  DEFAULT_DISCOVER_FILTERS,
  type DiscoverFilters,
  type DiscoverProperty,
  clearIncompatibleFilters,
  normalizeDiscoverFilters,
} from '@/lib/discover-types';
import ActiveFilterChips from './discover/active-filter-chips';
import DiscoverFiltersSidebar from './discover/discover-filters-sidebar';
import DiscoverPropertyCard from './discover/discover-property-card';
import VirtualTourModal from './discover/virtual-tour-modal';
import ListingEvidence from './listing-evidence';

const DISCOVER_SHOWCASE = [
  {
    id: 'plots',
    badge: 'Featured Plots',
    title: 'Compare Road Widths, Facings & Setbacks',
    caption:
      'Explore corner and avenue plots across Kokapet, Mokila, Tellapur, Shamshabad, and Warangal with legal and buildability context.',
    video: '/videos/hero-exterior.mp4',
    poster: '/images/properties/plot-corner.jpg',
  },
  {
    id: 'villas',
    badge: 'Courtyard & Terrace Villas',
    title: 'Walk Through Ready & Upcoming Residences',
    caption:
      'Filter by BHK configuration, private pool & garden, commute distance, and verification checks before scheduling an on-site visit.',
    video: '/videos/hero-pool.mp4',
    poster: '/images/home/luxury-villa.jpg',
  },
  {
    id: 'urban',
    badge: 'Apartments & Workspaces',
    title: 'Buy or Rent Across Hyderabad Growth Corridors',
    caption:
      'Inspect base price, maintenance, estimated taxes, and AI match scores side by side without mixing buy and rent prices.',
    video: '/videos/hero-interior.mp4',
    poster: '/images/home/apartments.jpg',
  },
];

type SavedSearch = {
  filters: Partial<DiscoverFilters>;
  prices: Record<string, string>;
};

const formatCost = (p: DiscoverProperty) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(p.price) + (p.purpose === 'Rent' ? ' / month' : '');

export default function Discovery({
  properties,
  onOpen,
  favorites,
  onSave,
  admin,
  onScheduleVisit,
  onContactSeller,
  onOpenStudio,
}: {
  admin: boolean;
  favorites: string[];
  onSave: (p: Listing) => void;
  properties: Listing[];
  onOpen: (p: Listing) => void;
  onScheduleVisit?: (p: Listing) => void;
  onContactSeller?: (p: Listing) => void;
  onOpenStudio?: (p: Listing) => void;
}) {
  const [draftFilters, setDraftFilters] = useState<DiscoverFilters>(DEFAULT_DISCOVER_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState<DiscoverFilters>(DEFAULT_DISCOVER_FILTERS);
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [savedSearch, setSavedSearch] = useState<SavedSearch | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const [tourProperty, setTourProperty] = useState<DiscoverProperty | null>(null);
  const [notice, setNotice] = useState('');
  const [showcaseIdx, setShowcaseIdx] = useState(0);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [apiError, setApiError] = useState('');

  // Fallback combined normalized catalog for zero-flicker SSR & immediate Load Saved Search
  const fallbackCatalog = useMemo<DiscoverProperty[]>(() => {
    const map = new Map<string, DiscoverProperty>();
    for (const item of properties) {
      map.set(item.id, normalizeBaseListing(item));
    }
    for (const s of ALL_DISCOVER_SAMPLES) {
      if (!map.has(s.id)) {
        map.set(s.id, normalizeBaseListing(s));
      }
    }
    return Array.from(map.values());
  }, [properties]);

  const initialFiltered = useMemo(
    () => applyDiscoverFilters(fallbackCatalog, appliedFilters),
    [fallbackCatalog, appliedFilters]
  );

  const [serverItems, setServerItems] = useState<DiscoverProperty[] | null>(null);
  const [budgetScopeNote, setBudgetScopeNote] = useState<string>('');
  const [plotDimensionOptions, setPlotDimensionOptions] = useState<string[]>(() =>
    Array.from(
      new Set(
        fallbackCatalog
          .filter((x) => x.kind === 'plot' && x.plotDimensionsLabel)
          .map((x) => x.plotDimensionsLabel as string)
      )
    ).sort()
  );

  const requestSeqRef = useRef(0);
  const abortCtrlRef = useRef<AbortController | null>(null);

  const fetchFilteredFromApi = useCallback(async (nextFilters: DiscoverFilters) => {
    const seq = ++requestSeqRef.current;
    abortCtrlRef.current?.abort();
    const ctrl = new AbortController();
    abortCtrlRef.current = ctrl;

    setBusy(true);
    setApiError('');
    try {
      const res = await fetch('/api/discover/properties', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filters: nextFilters }),
        signal: ctrl.signal,
      });
      if (seq !== requestSeqRef.current) return;
      const json = await res.json();
      if (seq !== requestSeqRef.current) return;
      if (!res.ok) {
        setApiError(json?.error || 'Could not filter listings.');
        return;
      }
      setServerItems(json.items ?? []);
      setBudgetScopeNote(json.budgetScopeNote ?? '');
      if (Array.isArray(json.facets?.plotDimensions) && json.facets.plotDimensions.length > 0) {
        setPlotDimensionOptions(json.facets.plotDimensions);
      }
    } catch (err) {
      if ((err as Error)?.name === 'AbortError' || seq !== requestSeqRef.current) return;
      setServerItems(null);
      setApiError('Unable to reach live filter service. Showing cached sample dataset.');
    } finally {
      if (seq === requestSeqRef.current) {
        setBusy(false);
      }
    }
  }, []);

  useEffect(() => {
    void fetchFilteredFromApi(DEFAULT_DISCOVER_FILTERS);
  }, [fetchFilteredFromApi]);

  useEffect(() => {
    try {
      const stored = localStorage.getItem('buildnest-search');
      if (stored) setSavedSearch(JSON.parse(stored));
    } catch {
      // Ignore storage failures
    }
  }, []);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (mq.matches) return;
    const timer = setInterval(() => {
      setShowcaseIdx((prev) => (prev + 1) % DISCOVER_SHOWCASE.length);
    }, 7000);
    return () => clearInterval(timer);
  }, []);

  const displayedItems = serverItems ?? initialFiltered.items;

  const commitFilters = useCallback(
    (next: DiscoverFilters) => {
      setDraftFilters(next);
      setAppliedFilters(next);
      void fetchFilteredFromApi(next);
    },
    [fetchFilteredFromApi]
  );

  const handleReset = useCallback(() => {
    setNotice('All filters cleared.');
    commitFilters(DEFAULT_DISCOVER_FILTERS);
  }, [commitFilters]);

  const handlePatchAppliedFilter = useCallback(
    (patch: Partial<DiscoverFilters>) => {
      let next = { ...appliedFilters, ...patch };
      if (patch.type) {
        next = clearIncompatibleFilters(next, patch.type);
      }
      commitFilters(next);
    },
    [appliedFilters, commitFilters]
  );

  const selection = useMemo(
    () => displayedItems.filter((item) => compareIds.includes(item.id)),
    [displayedItems, compareIds]
  );

  const detailProperty = useMemo(
    () =>
      displayedItems.find((item) => item.id === detailId) ??
      fallbackCatalog.find((item) => item.id === detailId),
    [displayedItems, fallbackCatalog, detailId]
  );

  const snapshot = useMemo(
    () => Object.fromEntries(displayedItems.map((item) => [item.id, `${item.price}-${item.status}`])),
    [displayedItems]
  );

  const savedNormalized = useMemo(
    () => (savedSearch ? normalizeDiscoverFilters(savedSearch.filters) : null),
    [savedSearch]
  );

  const changedSinceSaved =
    savedSearch &&
    savedNormalized &&
    JSON.stringify(savedNormalized) === JSON.stringify(appliedFilters)
      ? displayedItems.filter((item) => savedSearch.prices[item.id] !== snapshot[item.id])
      : [];

  const activeShowcase = DISCOVER_SHOWCASE[showcaseIdx];
  const totalActiveFilters = Object.entries(appliedFilters).reduce((acc, [, v]) => {
    if (Array.isArray(v)) return acc + v.length;
    if (typeof v === 'boolean') return acc + (v ? 1 : 0);
    return acc + (v && v !== 'All' ? 1 : 0);
  }, 0);

  return (
    <section className="section page-section discover-page">
      <div className="section-heading">
        <div>
          <span className="eyebrow">
            <Compass size={14} /> PROPERTY DISCOVERY
          </span>
          <h1>Property discovery</h1>
          <p className="muted">
            Filter plots, villas, apartments, offices and retail spaces, compare
            specifications side by side, and inspect cost breakdowns.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span className="tag">{displayedItems.length} matching properties</span>
          <button
            type="button"
            onClick={() => setMobileFiltersOpen(true)}
            className="button secondary inline-flex items-center gap-1.5 lg:hidden"
          >
            <SlidersHorizontal size={15} />
            Filter &amp; Match
            {totalActiveFilters > 0 && (
              <span className="rounded-full bg-[#926C15] px-1.5 py-0.5 text-[10px] font-bold text-white">
                {totalActiveFilters}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Left Sticky Accordion Sidebar + Right Animated Visuals & Results */}
      <div className="grid grid-cols-1 items-start gap-7 lg:grid-cols-12">
        <DiscoverFiltersSidebar
          filters={draftFilters}
          onChange={(next) => {
            setDraftFilters(next);
            if (next.type !== draftFilters.type) {
              const cleanedApplied = clearIncompatibleFilters(appliedFilters, next.type);
              setAppliedFilters(cleanedApplied);
              setNotice(`Switched filters for ${next.type === 'All' ? 'all property types' : next.type}; incompatible selections cleared.`);
              void fetchFilteredFromApi(cleanedApplied);
            }
          }}
          onApply={() => {
            setNotice('Filters applied.');
            commitFilters(draftFilters);
          }}
          onReset={handleReset}
          onSaveSearch={() => {
            const payload = { filters: draftFilters, prices: snapshot };
            try {
              localStorage.setItem('buildnest-search', JSON.stringify(payload));
              setSavedSearch(payload);
              setNotice('Search saved on this device.');
            } catch {
              setNotice('Browser storage is unavailable.');
            }
          }}
          onLoadSearch={() => {
            if (!savedSearch) return;
            const normalized = normalizeDiscoverFilters(savedSearch.filters);
            setNotice('Saved search restored.');
            setDraftFilters(normalized);
            setAppliedFilters(normalized);
            setServerItems(applyDiscoverFilters(fallbackCatalog, normalized).items);
            void fetchFilteredFromApi(normalized);
          }}
          hasSavedSearch={Boolean(savedSearch)}
          plotDimensionsOptions={plotDimensionOptions}
          busy={busy}
          statusNotice={notice}
          mobileOpen={mobileFiltersOpen}
          onMobileClose={() => setMobileFiltersOpen(false)}
        />

        {/* RIGHT COLUMN */}
        <div className="space-y-5 lg:col-span-8">
          {/* Animated Architectural Showcase */}
          <div className="relative overflow-hidden rounded-3xl border border-[#E6DEC8] bg-[#926C15] text-white shadow-[0_22px_50px_rgba(146,108,21,0.16)]">
            <div className="relative h-[240px] w-full overflow-hidden sm:h-[285px]">
              <video
                key={activeShowcase.video}
                src={activeShowcase.video}
                poster={activeShowcase.poster}
                autoPlay
                muted
                loop
                playsInline
                preload="metadata"
                className="discover-kenburns h-full w-full object-cover"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#634509] via-[#634509]/45 to-transparent"
              />
              <div className="absolute left-5 right-5 top-5 flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-[#926C15]/80 px-3 py-1 text-[10px] font-bold uppercase tracking-[0.16em] text-[#FFFFFF] backdrop-blur-md">
                  <Sparkles size={12} className="text-[#DBB42C]" />
                  {activeShowcase.badge}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-medium text-[#FFFFFF] backdrop-blur-md">
                  <Play size={11} className="fill-current text-[#DBB42C]" />
                  Live Visual Preview
                </span>
              </div>

              <div className="absolute bottom-5 left-5 right-5 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
                <div className="max-w-xl">
                  <h2 className="!m-0 !text-2xl !font-semibold !tracking-tight text-white sm:!text-[26px]">
                    {activeShowcase.title}
                  </h2>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#E6DEC8] sm:text-sm">
                    {activeShowcase.caption}
                  </p>
                </div>

                <div className="flex shrink-0 gap-1.5">
                  {DISCOVER_SHOWCASE.map((sc, idx) => (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => setShowcaseIdx(idx)}
                      aria-label={`Preview ${sc.badge}`}
                      className={`rounded-full px-3 py-1.5 text-[11px] font-semibold transition ${
                        idx === showcaseIdx
                          ? 'bg-[#DBB42C] text-white shadow-sm'
                          : 'border border-white/25 bg-white/10 text-[#FFFFFF] hover:bg-white/20'
                      }`}
                    >
                      0{idx + 1}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Removable Active Filter Chips */}
          <ActiveFilterChips
            filters={appliedFilters}
            onPatch={handlePatchAppliedFilter}
            onClearAll={handleReset}
          />

          {/* Budget Scope or Changed Matches Info Banners */}
          {(budgetScopeNote || apiError || changedSinceSaved.length > 0) && (
            <div className="space-y-1.5">
              {budgetScopeNote && (
                <p className="!m-0 rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2 text-xs text-[#926C15]">
                  {budgetScopeNote}
                </p>
              )}
              {apiError && (
                <p
                  className="!m-0 rounded-xl border border-[#DBB42C]/40 bg-[#DBB42C]/10 px-3.5 py-2 text-xs font-medium text-[#1C1710]"
                  role="alert"
                >
                  {apiError}
                </p>
              )}
              {changedSinceSaved.length > 0 && (
                <p className="!m-0 rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2 text-xs text-[#926C15]">
                  {changedSinceSaved.length} new or changed matches since saving.
                </p>
              )}
            </div>
          )}

          {/* Quick Side-by-Side Comparison Table */}
          {selection.length > 1 && (
            <div className="comparison-table">
              <h2>Compare properties</h2>
              <table>
                <thead>
                  <tr>
                    <th>Property</th>
                    <th>Price</th>
                    <th>Area</th>
                    <th>Bedrooms</th>
                    <th>Facing / Road</th>
                    <th>Availability</th>
                  </tr>
                </thead>
                <tbody>
                  {selection.map((item) => (
                    <tr key={item.id}>
                      <th>{item.name}</th>
                      <td>{formatCost(item)}</td>
                      <td>{item.area.toLocaleString('en-IN')} sq ft</td>
                      <td>{item.bedrooms ?? '—'}</td>
                      <td>
                        {item.facing}
                        {item.roadWidthFt ? ` · ${item.roadWidthFt} ft` : ''}
                      </td>
                      <td>{item.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Results Summary Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#6B5E48]">
            <p className="!m-0 font-semibold text-[#1C1710]">
              {displayedItems.length} matching properties
            </p>
            <span>Select 2+ properties to compare side by side</span>
          </div>

          {/* Loading Skeleton */}
          {busy ? (
            <div
              className="grid grid-cols-1 gap-5 sm:grid-cols-2"
              aria-label="Loading property results"
            >
              {[1, 2, 3, 4].map((n) => (
                <div
                  key={n}
                  className="animate-pulse overflow-hidden rounded-2xl border border-[#E6DEC8] bg-white"
                >
                  <div className="h-48 bg-[#E6DEC8]/55" />
                  <div className="space-y-3 p-4">
                    <div className="h-3 w-1/2 rounded bg-[#E6DEC8]/70" />
                    <div className="h-5 w-3/4 rounded bg-[#E6DEC8]/75" />
                    <div className="h-3 w-full rounded bg-[#FFFFFF]" />
                    <div className="h-8 w-full rounded-lg bg-[#FFFFFF]" />
                  </div>
                </div>
              ))}
            </div>
          ) : displayedItems.length === 0 ? (
            /* Empty State */
            <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-[#E6DEC8] bg-white px-6 py-12 text-center shadow-xs">
              <span className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FFFFFF] text-[#926C15]">
                <SearchX size={24} />
              </span>
              <h3 className="!m-0 text-lg font-semibold text-[#1C1710]">
                No properties match your selected filters. Try adjusting your preferences.
              </h3>
              <p className="mt-1.5 max-w-md text-xs text-[#6B5E48]">
                Try widening your budget range, clearing a strict document or environmental condition,
                or resetting all filters.
              </p>
              <button
                type="button"
                onClick={handleReset}
                className="button primary mt-4 inline-flex items-center gap-1.5"
              >
                <RotateCcw size={15} />
                Clear Filters
              </button>
            </div>
          ) : (
            /* Results Grid */
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              {displayedItems.map((item) => {
                const asListing = item as unknown as Listing;
                return (
                  <DiscoverPropertyCard
                    key={item.id}
                    item={item}
                    saved={favorites.includes(item.id)}
                    compared={compareIds.includes(item.id)}
                    onSave={() => onSave(asListing)}
                    onToggleCompare={(checked) =>
                      setCompareIds((prev) =>
                        checked ? [...prev, item.id] : prev.filter((id) => id !== item.id)
                      )
                    }
                    onViewDetails={() => setDetailId(item.id)}
                    onScheduleVisit={() =>
                      onScheduleVisit ? onScheduleVisit(asListing) : setDetailId(item.id)
                    }
                    onOpenTour={() => setTourProperty(item)}
                    onOpenStudio={onOpenStudio ? () => onOpenStudio(asListing) : undefined}
                    onContactSeller={() =>
                      onContactSeller ? onContactSeller(asListing) : onOpen(asListing)
                    }
                  />
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Cost, Locality & Verification Modal */}
      {detailProperty && (
        <div className="modal-backdrop" onClick={() => setDetailId(null)}>
          <section
            className="modal detail-body !max-w-2xl"
            role="dialog"
            aria-label="Property information"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              className="close-modal"
              aria-label="Close"
              onClick={() => setDetailId(null)}
            >
              ×
            </button>

            <div className="mb-2 flex flex-wrap gap-1.5">
              <span className="tag">
                {detailProperty.sample
                  ? detailProperty.sampleLabel ?? 'Fictional Sample'
                  : 'Live Verified Catalogue'}
              </span>
              {detailProperty.verifiedSeller && (
                <span className="inline-flex items-center rounded-full bg-[#926C15] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                  {detailProperty.verifiedSellerSource === 'admin-approved'
                    ? 'Admin-Approved Seller'
                    : 'Sample Verified Seller'}
                </span>
              )}
              {detailProperty.negotiable && (
                <span className="inline-flex items-center rounded-full bg-[#926C15] px-2.5 py-0.5 text-[11px] font-semibold text-white">
                  Price Negotiable
                </span>
              )}
            </div>

            <h2>{detailProperty.name}</h2>

            <div>
              {detailProperty.image && (
                <img
                  src={detailProperty.image}
                  alt={detailProperty.name}
                  className="mb-3 w-full rounded-xl object-cover"
                  style={{ maxHeight: 220 }}
                />
              )}
              {detailProperty.floorPlan?.startsWith('https://') && (
                <a href={detailProperty.floorPlan}>View floor plan</a>
              )}{' '}
              {detailProperty.virtualTourUrl && (
                <button
                  type="button"
                  className="text-button"
                  onClick={() => {
                    const target = detailProperty;
                    setDetailId(null);
                    setTourProperty(target);
                  }}
                >
                  Open 360° Virtual Tour
                </button>
              )}
            </div>

            <p>
              {detailProperty.locality}, {detailProperty.district} · {detailProperty.status} ·{' '}
              {detailProperty.facing} facing
            </p>
            <p>
              Base price {formatCost(detailProperty)} (₹
              {detailProperty.pricePerSqFt.toLocaleString('en-IN')}/sq ft)
            </p>
            <p>
              Parking ₹{detailProperty.parking ?? '—'} · Taxes ₹{detailProperty.taxes ?? '—'} ·
              Maintenance ₹{detailProperty.monthlyMaintenance ?? '—'} / month
            </p>
            <p>
              {detailProperty.purpose === 'Rent'
                ? 'Monthly rent plus disclosed maintenance'
                : 'Estimated total ownership cost (incl. registration & charges)'}{' '}
              · ₹{detailProperty.totalOwnershipCost.toLocaleString('en-IN')}. Unlisted charges require
              confirmation.
            </p>

            {/* Legal, Verification & Environmental Transparency Box */}
            <div className="my-3 grid grid-cols-1 gap-2 rounded-xl border border-[#E6DEC8] bg-[#FFFFFF]/60 p-3 text-xs sm:grid-cols-2">
              <div>
                <strong>Legal &amp; Verification</strong>
                <p className="!my-1 text-[#6B5E48]">
                  Approval: {detailProperty.approvalAuthority} · RERA:{' '}
                  {detailProperty.reraRegistered ? 'Registered' : 'Not Listed'}
                </p>
                <p className="!my-1 text-[#6B5E48]">
                  Building Permit: {detailProperty.buildingPermitStatus} · Encumbrance:{' '}
                  {detailProperty.encumbranceStatus}
                </p>
                <p className="!my-1 text-[#6B5E48]">
                  Litigation: {detailProperty.litigationStatus} · Loan:{' '}
                  {detailProperty.loanAvailable ? 'Available' : 'Check with lender'}
                </p>
              </div>
              <div>
                <strong>Environment &amp; Connectivity</strong>
                <p className="!my-1 text-[#6B5E48]">
                  Flood Risk: {detailProperty.floodRisk} · Noise: {detailProperty.noiseLevel} · Air:{' '}
                  {detailProperty.airQuality}
                </p>
                <p className="!my-1 text-[#6B5E48]">
                  Lighting: {detailProperty.naturalLighting} · Ventilation:{' '}
                  {detailProperty.ventilation}
                </p>
                <p className="!my-1 text-[#6B5E48]">
                  Metro: {detailProperty.distanceMetroKm ?? 'Unknown'} km · Airport:{' '}
                  {detailProperty.distanceAirportKm ?? 'Unknown'} km
                </p>
              </div>
            </div>

            <p>
              {detailProperty.amenities.join(' · ') || 'Amenities pending'} · Listed by{' '}
              {detailProperty.listedBy}
            </p>
            <p>
              {detailProperty.essentials ?? 'Neighbourhood information pending'} · Illustrative
              commute {detailProperty.commute} min
            </p>

            <ListingEvidence key={detailProperty.id} id={detailProperty.id} admin={admin} />

            {detailProperty.video?.startsWith('https://') && (
              <video controls src={detailProperty.video} style={{ width: '100%' }} />
            )}

            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                className="button primary"
                onClick={() => {
                  const listing = detailProperty as unknown as Listing;
                  setDetailId(null);
                  onOpen(listing);
                }}
              >
                Open listing and enquire
              </button>
              {onScheduleVisit && detailProperty.status !== 'Sold' && (
                <button
                  type="button"
                  className="button secondary"
                  onClick={() => {
                    const listing = detailProperty as unknown as Listing;
                    setDetailId(null);
                    onScheduleVisit(listing);
                  }}
                >
                  <CalendarCheck size={15} />
                  Schedule a Visit
                </button>
              )}
            </div>
          </section>
        </div>
      )}

      {tourProperty && (
        <VirtualTourModal property={tourProperty} onClose={() => setTourProperty(null)} />
      )}
    </section>
  );
}
