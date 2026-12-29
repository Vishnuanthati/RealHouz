'use client';

import {
  ArrowRight,
  BedDouble,
  Bookmark,
  Building2,
  Calendar,
  Car,
  Compass,
  IndianRupee,
  Loader2,
  MapPin,
  Maximize2,
  RotateCcw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  Sofa,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useMemo, useState } from 'react';
import { formatIndianCurrency } from '@/lib/buy-search';
import {
  BUY_CATEGORY_OPTIONS,
  EXTENDED_BUY_RENT_LISTINGS,
  RENT_CATEGORY_OPTIONS,
  enrichBuyRentMetadata,
  inferSubCategory,
  matchesBuyCategory,
  matchesRentCategory,
  type BuyCategorySlug,
  type RentCategorySlug,
} from '@/lib/buy-rent-catalog';
import type { Listing } from '@/lib/data';
import { normalizeBaseListing, type DiscoverInputLike } from '@/lib/discover-engine';
import { ALL_DISCOVER_SAMPLES } from '@/lib/discover-samples';
import type { DiscoverProperty, PropertyKind } from '@/lib/discover-types';
import { useSiteShell } from '@/components/site-shell';

type SortOption = 'relevance' | 'price-asc' | 'price-desc' | 'newest' | 'area-desc';

const BUY_BUDGET_PRESETS = [
  { label: 'Any Min', value: '' },
  { label: '₹20 Lakh', value: '2000000' },
  { label: '₹50 Lakh', value: '5000000' },
  { label: '₹1 Cr', value: '10000000' },
  { label: '₹2 Cr', value: '20000000' },
  { label: '₹3 Cr', value: '30000000' },
  { label: '₹5 Cr', value: '50000000' },
];

const BUY_MAX_BUDGET_PRESETS = [
  { label: 'No Max', value: '' },
  { label: '₹50 Lakh', value: '5000000' },
  { label: '₹1 Cr', value: '10000000' },
  { label: '₹2 Cr', value: '20000000' },
  { label: '₹3.5 Cr', value: '35000000' },
  { label: '₹5 Cr', value: '50000000' },
  { label: '₹10 Cr', value: '100000000' },
];

const RENT_MIN_PRESETS = [
  { label: 'Any Min', value: '' },
  { label: '₹10,000/mo', value: '10000' },
  { label: '₹20,000/mo', value: '20000' },
  { label: '₹35,000/mo', value: '35000' },
  { label: '₹50,000/mo', value: '50000' },
  { label: '₹80,000/mo', value: '80000' },
  { label: '₹1,20,000/mo', value: '120000' },
];

const RENT_MAX_PRESETS = [
  { label: 'No Max', value: '' },
  { label: '₹25,000/mo', value: '25000' },
  { label: '₹40,000/mo', value: '40000' },
  { label: '₹65,000/mo', value: '65000' },
  { label: '₹1,00,000/mo', value: '100000' },
  { label: '₹1,50,000/mo', value: '150000' },
  { label: '₹2,50,000/mo', value: '250000' },
];

function isNewlyAdded(prop: DiscoverProperty): boolean {
  if (!prop.listedAt) return prop.propertyAge === 'New';
  const ts = Date.parse(prop.listedAt);
  if (Number.isNaN(ts)) return false;
  return Date.now() - ts <= 45 * 86400 * 1000;
}

function MarketplaceInner({
  mode,
  defaultCategory,
  favorites,
  onSave,
  onStudio,
}: {
  mode: 'Buy' | 'Rent';
  defaultCategory?: BuyCategorySlug;
  favorites: string[];
  onSave?: (listing: Listing) => void;
  onStudio?: (listing: Listing) => void;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, openAuth } = useSiteShell();
  const isBuy = mode === 'Buy';

  // Seed instant initial catalog while fetching fresh server DB listings
  const fallbackCatalog = useMemo(() => {
    const map = new Map<string, DiscoverProperty>();
    for (const item of [...ALL_DISCOVER_SAMPLES, ...EXTENDED_BUY_RENT_LISTINGS]) {
      const enriched = enrichBuyRentMetadata(
        normalizeBaseListing(item as unknown as DiscoverInputLike),
      );
      if (enriched.purpose === mode) {
        map.set(enriched.id, enriched);
      }
    }
    return Array.from(map.values());
  }, [mode]);

  const [catalog, setCatalog] = useState<DiscoverProperty[]>(fallbackCatalog);
  const [loading, setLoading] = useState(true);
  const [showMoreFilters, setShowMoreFilters] = useState(false);

  // Common Filter States
  const [query, setQuery] = useState('');
  const [buyCategory, setBuyCategory] = useState<BuyCategorySlug>(defaultCategory ?? 'all');
  const [rentCategory, setRentCategory] = useState<RentCategorySlug>('all');
  const [propertyType, setPropertyType] = useState<'All' | PropertyKind>('All');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [minArea, setMinArea] = useState('');
  const [maxArea, setMaxArea] = useState('');
  const [bedrooms, setBedrooms] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('relevance');

  // Buy-specific Filter States
  const [propertyStatus, setPropertyStatus] = useState('');
  const [segment, setSegment] = useState<'all' | 'residential' | 'commercial'>('all');
  const [onlyNewlyAdded, setOnlyNewlyAdded] = useState(false);
  const [onlyFeatured, setOnlyFeatured] = useState(false);
  const [onlyLuxury, setOnlyLuxury] = useState(false);
  const [onlyRera, setOnlyRera] = useState(false);

  // Rent-specific Filter States
  const [furnishing, setFurnishing] = useState('');
  const [availableFrom, setAvailableFrom] = useState('');
  const [preferredTenant, setPreferredTenant] = useState('');
  const [maxDeposit, setMaxDeposit] = useState('');
  const [parkingFilter, setParkingFilter] = useState('');

  // Sync URL query params from Mega-Menu clicks
  const searchKey = searchParams?.toString() ?? '';
  useEffect(() => {
    const sp = new URLSearchParams(searchKey);
    const cat = sp.get('category') || '';
    const loc = sp.get('location') || sp.get('q') || '';
    const specialFilter = sp.get('filter') || '';
    const statusParam = sp.get('status') || '';
    const segParam = sp.get('segment') || '';
    const furnParam = sp.get('furnishing') || '';
    const tenantParam = sp.get('tenant') || '';
    const availParam = sp.get('availableFrom') || '';

    setQuery(loc);
    setPropertyType('All');
    setMinPrice('');
    setMaxPrice('');
    setMinArea('');
    setMaxArea('');
    setBedrooms('');

    if (isBuy) {
      const validBuyCat = BUY_CATEGORY_OPTIONS.some((c) => c.slug === cat)
        ? (cat as BuyCategorySlug)
        : (defaultCategory ?? 'all');
      setBuyCategory(validBuyCat);
      setPropertyStatus(statusParam);
      setSegment(segParam === 'residential' ? 'residential' : segParam === 'commercial' ? 'commercial' : 'all');
      setOnlyLuxury(specialFilter === 'luxury');
      setOnlyNewlyAdded(specialFilter === 'newly-listed');
      setOnlyFeatured(specialFilter === 'featured');
      setSortBy(specialFilter === 'newly-listed' ? 'newest' : 'relevance');
    } else {
      const validRentCat = RENT_CATEGORY_OPTIONS.some((c) => c.slug === cat)
        ? (cat as RentCategorySlug)
        : 'all';
      setRentCategory(validRentCat);
      setFurnishing(furnParam);
      setPreferredTenant(tenantParam);
      setAvailableFrom(availParam);
      setMaxDeposit('');
      setParkingFilter('');
      setSortBy('relevance');
    }
  }, [searchKey, isBuy, defaultCategory]);

  // Fetch live DB + seller/admin properties
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetch(`/api/discover/properties?purpose=${mode}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (cancelled || !json || !Array.isArray(json.items)) return;
        const items = (json.items as DiscoverProperty[])
          .filter((p) => p.purpose === mode)
          .map((p) => enrichBuyRentMetadata(p));
        setCatalog(items);
      })
      .catch(() => {
        if (!cancelled) setCatalog(fallbackCatalog);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [mode, fallbackCatalog]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const minP = minPrice ? Number(minPrice) : 0;
    const maxP = maxPrice ? Number(maxPrice) : 0;
    const minA = minArea ? Number(minArea) : 0;
    const maxA = maxArea ? Number(maxArea) : 0;
    const bedsNum = bedrooms ? Number(bedrooms) : 0;
    const maxDep = maxDeposit ? Number(maxDeposit) : 0;

    const matches = catalog.filter((p) => {
      if (p.purpose !== mode) return false;

      // Location, district, locality, title, or address search
      if (q) {
        const haystack = `${p.name} ${p.locality} ${p.district} ${p.description} ${
          p.locality.toLowerCase() !== 'warangal' && p.locality.toLowerCase() !== 'karimnagar'
            ? 'hyderabad telangana'
            : 'telangana'
        }`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      if (isBuy) {
        if (!matchesBuyCategory(p, buyCategory)) return false;
        if (segment === 'residential' && (p.kind === 'office' || p.kind === 'shop' || p.landUse === 'Commercial')) {
          return false;
        }
        if (segment === 'commercial' && p.kind !== 'office' && p.kind !== 'shop' && p.landUse !== 'Commercial') {
          return false;
        }
        if (propertyStatus) {
          if (propertyStatus === 'Available' && p.status !== 'Available') return false;
          if (
            propertyStatus !== 'Available' &&
            p.construction?.toLowerCase() !== propertyStatus.toLowerCase()
          ) {
            return false;
          }
        }
        if (onlyLuxury && p.price < 20000000) return false;
        if (onlyNewlyAdded && !isNewlyAdded(p)) return false;
        if (onlyFeatured && !p.featured) return false;
        if (onlyRera && !p.reraRegistered) return false;
      } else {
        if (!matchesRentCategory(p, rentCategory)) return false;
        if (furnishing && p.furnishing?.toLowerCase() !== furnishing.toLowerCase()) {
          return false;
        }
        if (availableFrom) {
          const propAvail = (p.availableFrom ?? 'Immediate').toLowerCase();
          if (availableFrom === 'Immediate' && propAvail !== 'immediate') return false;
          if (
            availableFrom === 'Within 15 Days' &&
            propAvail !== 'immediate' &&
            propAvail !== 'within 15 days'
          ) {
            return false;
          }
        }
        if (preferredTenant) {
          const pt = (p.preferredTenant ?? 'Any').toLowerCase();
          if (
            pt !== 'any' &&
            !pt.includes(preferredTenant.toLowerCase()) &&
            !(preferredTenant === 'Family' && pt.includes('family')) &&
            !(preferredTenant === 'Bachelors' && (pt.includes('bachelor') || pt.includes('working')))
          ) {
            return false;
          }
        }
        if (maxDep > 0 && (p.securityDeposit ?? 0) > maxDep) return false;
        if (parkingFilter) {
          if (parkingFilter === 'Covered' && p.parkingType !== 'Covered') return false;
          if (
            parkingFilter === 'Car' &&
            p.parkingType !== 'Car' &&
            p.parkingType !== 'Covered' &&
            (p.parkingCapacity ?? 0) < 1
          ) {
            return false;
          }
          if (parkingFilter === 'Two-wheeler' && p.parkingType === 'None') return false;
        }
      }

      if (propertyType !== 'All' && p.kind !== propertyType) return false;
      if (minP > 0 && p.price < minP) return false;
      if (maxP > 0 && p.price > maxP) return false;

      const effectiveArea = p.builtUpArea || p.area;
      if (minA > 0 && effectiveArea < minA) return false;
      if (maxA > 0 && effectiveArea > maxA) return false;

      if (bedsNum > 0) {
        if (!p.bedrooms) return false;
        if (bedsNum >= 4 ? p.bedrooms < 4 : p.bedrooms !== bedsNum) return false;
      }

      return true;
    });

    return [...matches].sort((a, b) => {
      if (sortBy === 'price-asc') return a.price - b.price;
      if (sortBy === 'price-desc') return b.price - a.price;
      if (sortBy === 'area-desc') return (b.builtUpArea || b.area) - (a.builtUpArea || a.area);
      if (sortBy === 'newest') {
        const ta = a.listedAt ? Date.parse(a.listedAt) : 0;
        const tb = b.listedAt ? Date.parse(b.listedAt) : 0;
        return tb - ta || (b.propertyAge === 'New' ? 1 : 0) - (a.propertyAge === 'New' ? 1 : 0);
      }
      // Relevance: non-sample verified listings first, featured next, available next
      if (a.sample !== b.sample) return a.sample ? 1 : -1;
      if (Boolean(a.featured) !== Boolean(b.featured)) return a.featured ? -1 : 1;
      return 0;
    });
  }, [
    catalog,
    mode,
    isBuy,
    query,
    buyCategory,
    rentCategory,
    segment,
    propertyType,
    minPrice,
    maxPrice,
    minArea,
    maxArea,
    bedrooms,
    propertyStatus,
    onlyLuxury,
    onlyNewlyAdded,
    onlyFeatured,
    onlyRera,
    furnishing,
    availableFrom,
    preferredTenant,
    maxDeposit,
    parkingFilter,
    sortBy,
  ]);

  const resetFilters = () => {
    setQuery('');
    setBuyCategory('all');
    setRentCategory('all');
    setPropertyType('All');
    setMinPrice('');
    setMaxPrice('');
    setMinArea('');
    setMaxArea('');
    setBedrooms('');
    setPropertyStatus('');
    setSegment('all');
    setOnlyNewlyAdded(false);
    setOnlyFeatured(false);
    setOnlyLuxury(false);
    setOnlyRera(false);
    setFurnishing('');
    setAvailableFrom('');
    setPreferredTenant('');
    setMaxDeposit('');
    setParkingFilter('');
    setSortBy('relevance');
    router.replace(isBuy ? '/buy' : '/rent', { scroll: false });
  };

  const hasActiveFilters =
    Boolean(query.trim()) ||
    (isBuy ? buyCategory !== 'all' : rentCategory !== 'all') ||
    propertyType !== 'All' ||
    Boolean(minPrice) ||
    Boolean(maxPrice) ||
    Boolean(minArea) ||
    Boolean(maxArea) ||
    Boolean(bedrooms) ||
    Boolean(propertyStatus) ||
    segment !== 'all' ||
    onlyNewlyAdded ||
    onlyFeatured ||
    onlyLuxury ||
    onlyRera ||
    Boolean(furnishing) ||
    Boolean(availableFrom) ||
    Boolean(preferredTenant) ||
    Boolean(maxDeposit) ||
    Boolean(parkingFilter);

  return (
    <div className="min-h-screen w-full bg-[#FBFAF7] pb-16">
      {/* Hero Banner & Category Switcher */}
      <div className="border-b border-[#E6DEC8] bg-gradient-to-b from-[#FAF6EC] to-white px-4 pb-5 pt-6 sm:px-6 lg:px-10">
        <div className="mx-auto max-w-[1560px]">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E6DEC8] bg-white px-3 py-1 text-[11px] font-bold uppercase tracking-[0.1em] text-[#926C15]">
                <Sparkles size={12} />
                {isBuy ? 'RealHouz Property Sales' : 'RealHouz Verified Rentals'}
              </span>
              <h1 className="!mb-1.5 mt-2 font-serif text-2xl font-normal tracking-tight text-[#1C1710] sm:text-4xl">
                {isBuy
                  ? 'Explore Properties for Sale'
                  : 'Discover Homes & Workspaces for Rent'}
              </h1>
              <p className="!mb-0 max-w-2xl text-xs text-[#6B5E48] sm:text-sm">
                {isBuy
                  ? 'Browse HMDA/RERA-verified plots, luxury villas, apartments, independent houses, and commercial investments with direct agent support.'
                  : 'Find fully furnished apartments, gated villas, co-living suites, and plug-and-play commercial spaces with transparent rent and deposit terms.'}
              </p>
            </div>

            <Link
              href="/agents"
              className="inline-flex items-center gap-2 rounded-xl border border-[#E6DEC8] bg-white px-4 py-2.5 text-xs font-bold text-[#926C15] shadow-xs transition hover:border-[#926C15] hover:bg-[#FAF7EF]"
            >
              <ShieldCheck size={15} />
              Browse Verified Agents
            </Link>
          </div>

          {/* Horizontal Category Pills */}
          <div
            role="tablist"
            aria-label={isBuy ? 'Buy property categories' : 'Rental property categories'}
            className="mt-5 flex items-center gap-2 overflow-x-auto pb-1"
          >
            {(isBuy ? BUY_CATEGORY_OPTIONS : RENT_CATEGORY_OPTIONS).map((cat) => {
              const active = isBuy ? buyCategory === cat.slug : rentCategory === cat.slug;
              return (
                <button
                  key={cat.slug}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    if (isBuy) setBuyCategory(cat.slug as BuyCategorySlug);
                    else setRentCategory(cat.slug as RentCategorySlug);
                  }}
                  className={`shrink-0 rounded-full border px-4 py-2 text-xs font-semibold transition ${
                    active
                      ? 'border-[#926C15] bg-[#926C15] text-white shadow-sm'
                      : 'border-[#E6DEC8] bg-white text-[#6B5E48] hover:border-[#DBB42C] hover:text-[#1C1710]'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Sticky Search & Filter Bar (Horizontal Pill Bar + Compact Filter Row) */}
      <div className="sticky top-[76px] z-30 border-b border-[#E6DEC8] bg-white/95 px-4 py-3.5 shadow-[0_4px_18px_rgba(28,23,16,0.04)] backdrop-blur-md sm:px-6 lg:px-10">
        <div className="mx-auto max-w-[1560px] space-y-3">
          {/* Row 1: Sleek Horizontal Search + Budget Pill Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
            }}
            className="flex flex-col gap-2 rounded-2xl border border-[#E6DEC8] bg-white p-2 shadow-[0_8px_24px_rgba(146,108,21,0.07)] md:flex-row md:items-center"
          >
            <div className="relative flex flex-1 items-center rounded-xl border border-[#E6DEC8]/70 bg-[#FBFAF7] px-3.5 py-2 focus-within:border-[#926C15] focus-within:bg-white">
              <Search size={16} className="mr-2.5 shrink-0 text-[#6B5E48]" />
              <input
                type="search"
                aria-label="Search by location, district, locality, or property address"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={
                  isBuy
                    ? 'Search district, locality, project name or address'
                    : 'Search rental locality, IT corridor, or property name'
                }
                className="!m-0 !w-full !border-0 !bg-transparent !p-0 text-xs font-medium text-[#1C1710] outline-none sm:text-sm"
              />
              {query && (
                <button
                  type="button"
                  aria-label="Clear location search"
                  onClick={() => setQuery('')}
                  className="ml-2 shrink-0 text-[#6B5E48] hover:text-[#1C1710]"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            <div className="relative flex items-center rounded-xl border border-[#E6DEC8]/70 bg-[#FBFAF7] px-3.5 py-2 focus-within:border-[#926C15] focus-within:bg-white md:w-[280px] lg:w-[320px]">
              <span className="mr-2 shrink-0 text-sm font-bold text-[#6B5E48]">₹</span>
              <input
                type="number"
                min={0}
                aria-label={isBuy ? 'Enter your budget (₹)' : 'Enter max monthly rent (₹)'}
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                placeholder={isBuy ? 'Enter your budget (₹)' : 'Enter max monthly rent (₹)'}
                className="!m-0 !w-full !border-0 !bg-transparent !p-0 text-xs font-medium text-[#1C1710] outline-none sm:text-sm"
              />
            </div>

            <button
              type="submit"
              className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-xl bg-[#926C15] px-6 text-xs font-bold text-white shadow-xs transition hover:bg-[#76550F] sm:text-sm"
            >
              <span>Search</span>
              <ArrowRight size={15} />
            </button>
          </form>

          {/* Row 2: Compact Horizontal Filter Dropdowns */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E6DEC8] bg-white text-[#6B5E48]">
                <SlidersHorizontal size={14} />
              </span>

              <select
                aria-label={isBuy ? 'Minimum budget' : 'Minimum monthly rent'}
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value)}
                className="!m-0 !h-9 !w-auto shrink-0 rounded-xl border border-[#E6DEC8] bg-white px-3 text-xs font-semibold text-[#1C1710] outline-none focus:border-[#926C15]"
              >
                {(isBuy ? BUY_BUDGET_PRESETS : RENT_MIN_PRESETS).map((opt) => (
                  <option key={opt.label} value={opt.value}>
                    {opt.value ? `Min: ${opt.label}` : isBuy ? 'Min Budget' : 'Min Rent'}
                  </option>
                ))}
              </select>

              <select
                aria-label={isBuy ? 'Maximum budget' : 'Maximum monthly rent'}
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
                className="!m-0 !h-9 !w-auto shrink-0 rounded-xl border border-[#E6DEC8] bg-white px-3 text-xs font-semibold text-[#1C1710] outline-none focus:border-[#926C15]"
              >
                {(isBuy ? BUY_MAX_BUDGET_PRESETS : RENT_MAX_PRESETS).map((opt) => (
                  <option key={opt.label} value={opt.value}>
                    {opt.value ? `Max: ${opt.label}` : isBuy ? 'Any price' : 'Any rent'}
                  </option>
                ))}
              </select>

              <select
                aria-label="BHK configuration"
                value={bedrooms}
                onChange={(e) => setBedrooms(e.target.value)}
                className="!m-0 !h-9 !w-auto shrink-0 rounded-xl border border-[#E6DEC8] bg-white px-3 text-xs font-semibold text-[#1C1710] outline-none focus:border-[#926C15]"
              >
                <option value="">Any BHK</option>
                <option value="1">1 BHK / Studio</option>
                <option value="2">2 BHK</option>
                <option value="3">3 BHK</option>
                <option value="4">4+ BHK</option>
              </select>

              {isBuy ? (
                <select
                  aria-label="Property status"
                  value={propertyStatus}
                  onChange={(e) => setPropertyStatus(e.target.value)}
                  className="!m-0 !h-9 !w-auto shrink-0 rounded-xl border border-[#E6DEC8] bg-white px-3 text-xs font-semibold text-[#1C1710] outline-none focus:border-[#926C15]"
                >
                  <option value="">Any availability</option>
                  <option value="Ready to move">Ready to Move</option>
                  <option value="Under construction">Under Construction</option>
                  <option value="Upcoming">Upcoming Launch</option>
                  <option value="Available">Available Only</option>
                </select>
              ) : (
                <select
                  aria-label="Furnishing status"
                  value={furnishing}
                  onChange={(e) => setFurnishing(e.target.value)}
                  className="!m-0 !h-9 !w-auto shrink-0 rounded-xl border border-[#E6DEC8] bg-white px-3 text-xs font-semibold text-[#1C1710] outline-none focus:border-[#926C15]"
                >
                  <option value="">Any furnishing</option>
                  <option value="Fully furnished">Fully Furnished</option>
                  <option value="Semi-furnished">Semi-Furnished</option>
                  <option value="Unfurnished">Unfurnished</option>
                </select>
              )}

              <button
                type="button"
                aria-expanded={showMoreFilters}
                onClick={() => setShowMoreFilters((v) => !v)}
                className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition ${
                  showMoreFilters
                    ? 'border-[#926C15] bg-[#FAF7EF] text-[#926C15]'
                    : 'border-[#E6DEC8] bg-white text-[#1C1710] hover:border-[#926C15]'
                }`}
              >
                <SlidersHorizontal size={13} />
                More Filters
              </button>

              <select
                aria-label="Sort properties"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                className="!m-0 !h-9 !w-auto shrink-0 rounded-xl border border-[#E6DEC8] bg-white px-3 text-xs font-semibold text-[#1C1710] outline-none focus:border-[#926C15]"
              >
                <option value="relevance">Sort: Relevance</option>
                <option value="price-asc">
                  {isBuy ? 'Price: Low to High' : 'Rent: Low to High'}
                </option>
                <option value="price-desc">
                  {isBuy ? 'Price: High to Low' : 'Rent: High to Low'}
                </option>
                <option value="newest">Newest Listed</option>
                <option value="area-desc">Area: Largest First</option>
              </select>
            </div>

            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex h-9 shrink-0 items-center gap-1 rounded-xl px-3 text-xs font-bold text-[#926C15] hover:bg-[#FAF7EF]"
            >
              <RotateCcw size={13} />
              Reset
            </button>
          </div>

          {/* Expanded Advanced Filters Row */}
          {showMoreFilters && (
            <div className="grid grid-cols-1 gap-3 rounded-xl border border-[#E6DEC8] bg-[#FBFAF7] p-3.5 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-5">
              <label className="block text-[11px] font-bold text-[#6B5E48]">
                Property Type
                <select
                  value={propertyType}
                  onChange={(e) => setPropertyType(e.target.value as 'All' | PropertyKind)}
                  className="mt-1 h-9 w-full rounded-lg border border-[#E6DEC8] bg-white px-2.5 text-xs font-medium text-[#1C1710]"
                >
                  <option value="All">All Property Types</option>
                  {isBuy && <option value="plot">Plot / Land</option>}
                  <option value="villa">Villa / House</option>
                  <option value="apartment">Apartment / Flat</option>
                  <option value="office">Office Space</option>
                  <option value="shop">Retail / Shop</option>
                </select>
              </label>

              <label className="block text-[11px] font-bold text-[#6B5E48]">
                Min Area (sq.ft)
                <input
                  type="number"
                  min={0}
                  placeholder="e.g. 1200"
                  value={minArea}
                  onChange={(e) => setMinArea(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-[#E6DEC8] bg-white px-2.5 text-xs font-medium text-[#1C1710]"
                />
              </label>

              <label className="block text-[11px] font-bold text-[#6B5E48]">
                Max Area (sq.ft)
                <input
                  type="number"
                  min={0}
                  placeholder="e.g. 5000"
                  value={maxArea}
                  onChange={(e) => setMaxArea(e.target.value)}
                  className="mt-1 h-9 w-full rounded-lg border border-[#E6DEC8] bg-white px-2.5 text-xs font-medium text-[#1C1710]"
                />
              </label>

              {isBuy ? (
                <div className="col-span-1 flex flex-wrap items-end gap-2 sm:col-span-2">
                  {(
                    [
                      ['Newly Added', onlyNewlyAdded, setOnlyNewlyAdded],
                      ['Featured', onlyFeatured, setOnlyFeatured],
                      ['Luxury (₹2 Cr+)', onlyLuxury, setOnlyLuxury],
                      ['RERA Verified', onlyRera, setOnlyRera],
                    ] as const
                  ).map(([lbl, active, setter]) => (
                    <button
                      key={lbl}
                      type="button"
                      onClick={() => setter(!active)}
                      className={`h-9 rounded-lg border px-3 text-xs font-semibold transition ${
                        active
                          ? 'border-[#926C15] bg-[#926C15] text-white'
                          : 'border-[#E6DEC8] bg-white text-[#1C1710] hover:border-[#926C15]'
                      }`}
                    >
                      {lbl}
                    </button>
                  ))}
                </div>
              ) : (
                <>
                  <label className="block text-[11px] font-bold text-[#6B5E48]">
                    Available From
                    <select
                      value={availableFrom}
                      onChange={(e) => setAvailableFrom(e.target.value)}
                      className="mt-1 h-9 w-full rounded-lg border border-[#E6DEC8] bg-white px-2.5 text-xs font-medium text-[#1C1710]"
                    >
                      <option value="">Any Availability</option>
                      <option value="Immediate">Immediate</option>
                      <option value="Within 15 Days">Within 15 Days</option>
                      <option value="Within 30 Days">Within 30 Days</option>
                    </select>
                  </label>

                  <label className="block text-[11px] font-bold text-[#6B5E48]">
                    Preferred Tenant
                    <select
                      value={preferredTenant}
                      onChange={(e) => setPreferredTenant(e.target.value)}
                      className="mt-1 h-9 w-full rounded-lg border border-[#E6DEC8] bg-white px-2.5 text-xs font-medium text-[#1C1710]"
                    >
                      <option value="">Any Tenant</option>
                      <option value="Family">Family</option>
                      <option value="Bachelors">Bachelors / Co-living</option>
                      <option value="Company Lease">Company / Commercial</option>
                    </select>
                  </label>

                  <label className="block text-[11px] font-bold text-[#6B5E48]">
                    Max Security Deposit
                    <select
                      value={maxDeposit}
                      onChange={(e) => setMaxDeposit(e.target.value)}
                      className="mt-1 h-9 w-full rounded-lg border border-[#E6DEC8] bg-white px-2.5 text-xs font-medium text-[#1C1710]"
                    >
                      <option value="">Any Deposit</option>
                      <option value="50000">Up to ₹50,000</option>
                      <option value="100000">Up to ₹1,00,000</option>
                      <option value="300000">Up to ₹3,00,000</option>
                      <option value="500000">Up to ₹5,00,000</option>
                    </select>
                  </label>

                  <label className="block text-[11px] font-bold text-[#6B5E48]">
                    Parking Availability
                    <select
                      value={parkingFilter}
                      onChange={(e) => setParkingFilter(e.target.value)}
                      className="mt-1 h-9 w-full rounded-lg border border-[#E6DEC8] bg-white px-2.5 text-xs font-medium text-[#1C1710]"
                    >
                      <option value="">Any Parking</option>
                      <option value="Covered">Covered Car Parking</option>
                      <option value="Car">Car Parking Available</option>
                      <option value="Two-wheeler">Two-Wheeler Parking</option>
                    </select>
                  </label>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Results Area */}
      <div className="mx-auto max-w-[1560px] px-4 pt-6 sm:px-6 lg:px-10">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
          <p className="!mb-0 text-sm font-semibold text-[#1C1710]">
            {loading ? (
              <span className="inline-flex items-center gap-2 text-[#6B5E48]">
                <Loader2 size={15} className="animate-spin text-[#926C15]" />
                Refreshing listings…
              </span>
            ) : (
              <>
                Showing <strong className="text-[#926C15]">{filtered.length}</strong>{' '}
                {isBuy ? 'properties for sale' : 'rental properties'}
                {query.trim() ? ` matching “${query.trim()}”` : ''}
              </>
            )}
          </p>

          {isBuy && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setOnlyFeatured((v) => !v)}
                className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                  onlyFeatured
                    ? 'border-[#926C15] bg-[#FAF7EF] text-[#926C15]'
                    : 'border-[#E6DEC8] bg-white text-[#6B5E48] hover:border-[#926C15]'
                }`}
              >
                ★ Featured Only
              </button>
              <button
                type="button"
                onClick={() => setOnlyNewlyAdded((v) => !v)}
                className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                  onlyNewlyAdded
                    ? 'border-[#926C15] bg-[#FAF7EF] text-[#926C15]'
                    : 'border-[#E6DEC8] bg-white text-[#6B5E48] hover:border-[#926C15]'
                }`}
              >
                ✦ Newly Added
              </button>
            </div>
          )}
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-[#E6DEC8] bg-white p-12 text-center shadow-xs">
            <Search size={32} className="mx-auto text-[#926C15]" />
            <h2 className="mt-3 font-serif text-xl font-normal text-[#1C1710]">
              No matching {isBuy ? 'properties for sale' : 'rental listings'} found
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-xs text-[#6B5E48]">
              Try broadening your budget range, clearing specific filters, or exploring nearby localities.
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#926C15] px-5 py-2.5 text-xs font-bold text-white transition hover:bg-[#76550F]"
            >
              <RotateCcw size={14} />
              Reset All Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
            {filtered.map((prop) => {
              const detailHref = `${isBuy ? '/buy' : '/rent'}/${encodeURIComponent(prop.id)}`;
              const subCat = inferSubCategory(prop);
              const saved = favorites.includes(prop.id);
              const effectiveArea = prop.builtUpArea || prop.area;
              const sqYd = Math.round(prop.area / 9);

              return (
                <article
                  key={prop.id}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-[#E6DEC8] bg-white shadow-[0_8px_24px_rgba(146,108,21,0.06)] transition duration-200 hover:-translate-y-0.5 hover:border-[#DBB42C] hover:shadow-[0_16px_36px_rgba(146,108,21,0.12)]"
                >
                  {/* Card Media */}
                  <div className="relative h-52 w-full overflow-hidden bg-[#F5EFE0]">
                    <img
                      src={prop.image}
                      alt={prop.name}
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#1C1710]/65 via-transparent to-[#1C1710]/20" />

                    {/* Top Left Badges */}
                    <div className="absolute left-3 top-3 flex flex-wrap items-center gap-1.5">
                      <span className="rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-[#1C1710] shadow-xs">
                        {subCat}
                      </span>
                      {prop.featured && (
                        <span className="rounded-full bg-[#926C15] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white shadow-xs">
                          Featured
                        </span>
                      )}
                      {prop.activeDiscount && (
                        <span className="rounded-full bg-emerald-700 px-2.5 py-1 text-[10px] font-bold uppercase text-white shadow-xs">
                          {prop.activeDiscount.discountPercentage}% Off
                        </span>
                      )}
                    </div>

                    {/* Top Right Save Button */}
                    {onSave && (
                      <button
                        type="button"
                        aria-label={saved ? 'Remove from saved' : 'Save property'}
                        onClick={() => onSave(prop as unknown as Listing)}
                        className={`absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full border transition ${
                          saved
                            ? 'border-[#926C15] bg-[#926C15] text-white'
                            : 'border-white/50 bg-white/90 text-[#1C1710] hover:text-[#926C15]'
                        }`}
                      >
                        <Bookmark size={14} fill={saved ? 'currentColor' : 'none'} />
                      </button>
                    )}

                    {/* Bottom Overlay Price / Rent */}
                    <div className="absolute bottom-3 left-3.5 right-3.5 flex items-end justify-between gap-2 text-white">
                      <div>
                        <span className="block text-xl font-extrabold tracking-tight drop-shadow-xs">
                          {formatIndianCurrency(prop.price)}
                          {!isBuy && (
                            <span className="text-xs font-semibold text-[#F5EFE0]"> / month</span>
                          )}
                        </span>
                        {isBuy ? (
                          <span className="text-[11px] font-medium text-[#F5EFE0]">
                            {prop.kind === 'plot'
                              ? `${formatIndianCurrency(Math.round(prop.price / Math.max(1, sqYd)))} / sq.yd`
                              : `${formatIndianCurrency(prop.pricePerSqFt)} / sq.ft`}
                          </span>
                        ) : (
                          <span className="text-[11px] font-medium text-[#F5EFE0]">
                            Deposit: {formatIndianCurrency(prop.securityDeposit ?? prop.price * 2)}
                          </span>
                        )}
                      </div>

                      {prop.reraRegistered && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600/95 px-2 py-0.5 text-[10px] font-bold text-white">
                          <ShieldCheck size={11} /> RERA
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Card Body */}
                  <div className="flex flex-1 flex-col justify-between p-4 sm:p-5">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h2 className="!mb-1 line-clamp-1 font-serif text-lg font-normal text-[#1C1710] group-hover:text-[#926C15]">
                          <Link
                            href={detailHref}
                            onClick={(e) => {
                              if (!user) {
                                e.preventDefault();
                                openAuth({
                                  targetHref: detailHref,
                                  promptNote:
                                    'Sign in as a User, Seller, or Admin to view full property details.',
                                });
                              }
                            }}
                          >
                            {prop.name}
                          </Link>
                        </h2>
                      </div>

                      <p className="!mb-3 flex items-center gap-1 text-xs font-semibold text-[#6B5E48]">
                        <MapPin size={13} className="shrink-0 text-[#926C15]" />
                        <span>
                          {prop.locality}, {prop.district}
                        </span>
                      </p>

                      {/* Mode-Specific Structured Specs Grid */}
                      {isBuy ? (
                        <div className="mb-3 grid grid-cols-3 gap-2 rounded-xl border border-[#E6DEC8]/80 bg-[#FBFAF7] p-2.5 text-[11px]">
                          <div>
                            <span className="flex items-center gap-1 text-[#6B5E48]">
                              <Maximize2 size={11} className="text-[#926C15]" /> Area
                            </span>
                            <strong className="mt-0.5 block font-bold text-[#1C1710]">
                              {prop.kind === 'plot'
                                ? `${sqYd} sq.yd`
                                : `${effectiveArea.toLocaleString('en-IN')} sq.ft`}
                            </strong>
                          </div>
                          <div>
                            <span className="flex items-center gap-1 text-[#6B5E48]">
                              <Building2 size={11} className="text-[#926C15]" /> Config
                            </span>
                            <strong className="mt-0.5 block truncate font-bold text-[#1C1710]">
                              {prop.bedrooms
                                ? `${prop.bedrooms} BHK`
                                : prop.kind === 'plot'
                                  ? prop.facing + ' Facing'
                                  : prop.kind.toUpperCase()}
                            </strong>
                          </div>
                          <div>
                            <span className="flex items-center gap-1 text-[#6B5E48]">
                              <Calendar size={11} className="text-[#926C15]" /> Status
                            </span>
                            <strong className="mt-0.5 block truncate font-bold text-[#1C1710]">
                              {prop.kind === 'plot'
                                ? prop.status
                                : prop.construction || 'Ready'}
                            </strong>
                          </div>
                        </div>
                      ) : (
                        <div className="mb-3 grid grid-cols-2 gap-2 rounded-xl border border-[#E6DEC8]/80 bg-[#FBFAF7] p-2.5 text-[11px] sm:grid-cols-4">
                          <div>
                            <span className="flex items-center gap-1 text-[#6B5E48]">
                              <BedDouble size={11} className="text-[#926C15]" /> Config
                            </span>
                            <strong className="mt-0.5 block truncate font-bold text-[#1C1710]">
                              {prop.bedrooms
                                ? `${prop.bedrooms} BHK`
                                : prop.seatingCapacity
                                  ? `${prop.seatingCapacity} Seats`
                                  : 'Commercial'}
                            </strong>
                          </div>
                          <div>
                            <span className="flex items-center gap-1 text-[#6B5E48]">
                              <Sofa size={11} className="text-[#926C15]" /> Furnishing
                            </span>
                            <strong className="mt-0.5 block truncate font-bold text-[#1C1710]">
                              {prop.furnishing?.replace(' furnished', '') || 'Standard'}
                            </strong>
                          </div>
                          <div>
                            <span className="flex items-center gap-1 text-[#6B5E48]">
                              <Calendar size={11} className="text-[#926C15]" /> Available
                            </span>
                            <strong className="mt-0.5 block truncate font-bold text-[#1C1710]">
                              {prop.availableFrom || 'Immediate'}
                            </strong>
                          </div>
                          <div>
                            <span className="flex items-center gap-1 text-[#6B5E48]">
                              <Maximize2 size={11} className="text-[#926C15]" /> Area
                            </span>
                            <strong className="mt-0.5 block truncate font-bold text-[#1C1710]">
                              {effectiveArea.toLocaleString('en-IN')} sq.ft
                            </strong>
                          </div>
                        </div>
                      )}

                      {!isBuy && (
                        <div className="mb-2.5 flex flex-wrap items-center gap-1.5 text-[11px] text-[#6B5E48]">
                          <span className="inline-flex items-center gap-1 rounded-md bg-[#FAF7EF] px-2 py-0.5 font-semibold text-[#926C15]">
                            <Users size={11} /> {prop.preferredTenant || 'Family & Working'}
                          </span>
                          {prop.parkingType && prop.parkingType !== 'None' && (
                            <span className="inline-flex items-center gap-1 rounded-md border border-[#E6DEC8] px-2 py-0.5 font-medium">
                              <Car size={11} /> {prop.parkingType} Parking
                            </span>
                          )}
                          {prop.monthlyMaintenance ? (
                            <span className="inline-flex items-center gap-0.5 rounded-md border border-[#E6DEC8] px-2 py-0.5 font-medium">
                              <IndianRupee size={10} />
                              {prop.monthlyMaintenance.toLocaleString('en-IN')}/mo maint.
                            </span>
                          ) : null}
                        </div>
                      )}

                      <p className="!mb-4 line-clamp-2 text-xs leading-relaxed text-[#6B5E48]">
                        {prop.description}
                      </p>
                    </div>

                    {/* Card Footer CTAs */}
                    <div className="flex items-center justify-between gap-2 border-t border-[#E6DEC8]/75 pt-3.5">
                      {isBuy && prop.kind === 'plot' && onStudio ? (
                        <button
                          type="button"
                          onClick={() => onStudio(prop as unknown as Listing)}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6DEC8] bg-[#FBFAF7] px-3 py-2 text-xs font-bold text-[#1C1710] transition hover:border-[#926C15] hover:text-[#926C15]"
                        >
                          <Compass size={13} />
                          3D Studio
                        </button>
                      ) : (
                        <span className="text-[11px] font-semibold text-[#6B5E48]">
                          {prop.status}
                        </span>
                      )}

                      <Link
                        href={detailHref}
                        onClick={(e) => {
                          if (!user) {
                            e.preventDefault();
                            openAuth({
                              targetHref: detailHref,
                              promptNote:
                                'Sign in as a User, Seller, or Admin to view full property details.',
                            });
                          }
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#926C15] px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#76550F]"
                      >
                        <span>View Details</span>
                        <ArrowRight size={13} />
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export default function BuyRentMarketplace(props: {
  mode: 'Buy' | 'Rent';
  defaultCategory?: BuyCategorySlug;
  favorites: string[];
  onSave?: (listing: Listing) => void;
  onStudio?: (listing: Listing) => void;
}) {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-[50vh] items-center justify-center text-sm font-semibold text-[#6B5E48]">
          Loading properties…
        </div>
      }
    >
      <MarketplaceInner {...props} />
    </Suspense>
  );
}
