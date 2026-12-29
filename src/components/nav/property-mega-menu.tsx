'use client';

import { ArrowRight, Building2, ChevronDown, MapPin, Sparkles } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

export interface MegaMenuLinkItem {
  label: string;
  href: string;
  badge?: string;
}

export interface PopularLocationStat {
  locality: string;
  count: number;
}

export const BUY_CATEGORY_LINKS: MegaMenuLinkItem[] = [
  { label: 'Buy Plots / Land', href: '/buy?category=plots' },
  { label: 'Buy Villas', href: '/buy?category=villas' },
  { label: 'Buy Apartments / Flats', href: '/buy?category=apartments' },
  { label: 'Buy Independent Houses', href: '/buy?category=independent-houses' },
  { label: 'Buy Farm Houses', href: '/buy?category=farm-houses' },
  { label: 'Buy Commercial Properties', href: '/buy?category=commercial' },
  { label: 'Buy New Projects', href: '/buy?category=new-projects', badge: 'New' },
];

export const BUY_POPULAR_SEARCHES: MegaMenuLinkItem[] = [
  { label: 'Properties in Hyderabad', href: '/buy?location=Hyderabad' },
  { label: 'Residential Properties', href: '/buy?segment=residential' },
  { label: 'Luxury Properties', href: '/buy?filter=luxury' },
  { label: 'Ready-to-Move Properties', href: '/buy?status=Ready+to+move' },
  { label: 'Newly Listed Properties', href: '/buy?filter=newly-listed' },
];

export const RENT_CATEGORY_LINKS: MegaMenuLinkItem[] = [
  { label: 'Rent Apartments / Flats', href: '/rent?category=apartments' },
  { label: 'Rent Villas', href: '/rent?category=villas' },
  { label: 'Rent Independent Houses', href: '/rent?category=independent-houses' },
  { label: 'Rent PG / Co-living Spaces', href: '/rent?category=pg-coliving', badge: 'Popular' },
  { label: 'Rent Commercial Properties', href: '/rent?category=commercial' },
  { label: 'Rent Office Spaces', href: '/rent?category=office' },
  { label: 'Rent Shops', href: '/rent?category=shops' },
  { label: 'Rent Farm Houses', href: '/rent?category=farm-houses' },
];

export const RENT_POPULAR_SEARCHES: MegaMenuLinkItem[] = [
  { label: 'Fully Furnished Properties', href: '/rent?furnishing=Fully+furnished' },
  { label: 'Semi-Furnished Properties', href: '/rent?furnishing=Semi-furnished' },
  { label: 'Unfurnished Properties', href: '/rent?furnishing=Unfurnished' },
  { label: 'Family-Friendly Rentals', href: '/rent?tenant=Family' },
  { label: 'Bachelor-Friendly Rentals', href: '/rent?tenant=Bachelors' },
  { label: 'Ready-to-Occupy Properties', href: '/rent?availableFrom=Immediate' },
];

const DEFAULT_BUY_AREAS: PopularLocationStat[] = [
  { locality: 'Kokapet', count: 5 },
  { locality: 'Gachibowli', count: 4 },
  { locality: 'Jubilee Hills', count: 4 },
  { locality: 'Financial District', count: 4 },
  { locality: 'Tellapur', count: 4 },
  { locality: 'Banjara Hills', count: 3 },
  { locality: 'Kompally', count: 3 },
];

const DEFAULT_RENT_AREAS: PopularLocationStat[] = [
  { locality: 'Gachibowli', count: 3 },
  { locality: 'Kondapur', count: 3 },
  { locality: 'Jubilee Hills', count: 2 },
  { locality: 'Kokapet', count: 2 },
  { locality: 'Banjara Hills', count: 2 },
  { locality: 'Financial District', count: 2 },
  { locality: 'Tellapur', count: 2 },
];

let cachedLocations: {
  buyLocations: PopularLocationStat[];
  rentLocations: PopularLocationStat[];
} | null = null;

export function usePopularMenuLocations() {
  const [data, setData] = useState<{
    buyLocations: PopularLocationStat[];
    rentLocations: PopularLocationStat[];
  }>(
    cachedLocations ?? {
      buyLocations: DEFAULT_BUY_AREAS,
      rentLocations: DEFAULT_RENT_AREAS,
    },
  );

  useEffect(() => {
    if (cachedLocations) return;
    let cancelled = false;
    fetch('/api/public/popular-locations')
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (cancelled || !json) return;
        const next = {
          buyLocations: json.buyLocations?.length ? json.buyLocations : DEFAULT_BUY_AREAS,
          rentLocations: json.rentLocations?.length ? json.rentLocations : DEFAULT_RENT_AREAS,
        };
        cachedLocations = next;
        setData(next);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  return data;
}

export function PropertyMegaMenuItem({
  mode,
  isActive,
  isOpen,
  onOpenChange,
  onNavigate,
  popularLocations,
}: {
  mode: 'Buy' | 'Rent';
  isActive: boolean;
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onNavigate: (href: string, tabId: 'buy' | 'rent' | 'agents') => void;
  popularLocations: PopularLocationStat[];
}) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const isBuy = mode === 'Buy';
  const tabId = isBuy ? 'buy' : 'rent';
  const baseHref = isBuy ? '/buy' : '/rent';
  const categoryHeading = isBuy ? 'BUY A PROPERTY' : 'RENT A PROPERTY';
  const searchesHeading = isBuy ? 'POPULAR PROPERTY SEARCHES' : 'POPULAR RENTAL SEARCHES';
  const areasHeading = isBuy ? 'POPULAR AREAS' : 'POPULAR RENTAL LOCATIONS';
  const categoryLinks = isBuy ? BUY_CATEGORY_LINKS : RENT_CATEGORY_LINKS;
  const searchLinks = isBuy ? BUY_POPULAR_SEARCHES : RENT_POPULAR_SEARCHES;

  useEffect(() => {
    if (!isOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        onOpenChange(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onOpenChange(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onOpenChange]);

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, []);

  const handleMouseEnter = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    onOpenChange(true);
  };

  const handleMouseLeave = () => {
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    closeTimerRef.current = setTimeout(() => onOpenChange(false), 140);
  };

  return (
    <div
      ref={wrapperRef}
      className="relative flex h-full items-center"
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
          onOpenChange(false);
        }
      }}
    >
      <button
        type="button"
        aria-expanded={isOpen}
        aria-haspopup="menu"
        aria-current={isActive ? 'page' : undefined}
        onClick={() => onOpenChange(!isOpen)}
        className={`group relative flex h-full items-center gap-1.5 whitespace-nowrap text-[14px] font-medium transition-colors ${
          isActive || isOpen ? 'text-[#926C15]' : 'text-[#6B5E48] hover:text-[#1C1710]'
        }`}
      >
        <span>{mode}</span>
        <ChevronDown
          size={14}
          strokeWidth={2.2}
          className={`transition-transform duration-200 ${
            isOpen
              ? 'rotate-180 text-[#DBB42C]'
              : isActive
                ? 'text-[#926C15]'
                : 'text-[#6B5E48]'
          }`}
        />
        <span
          aria-hidden="true"
          className={`absolute bottom-0 left-0 right-0 h-[3px] origin-left rounded-t-full transition-transform duration-200 ${
            isActive
              ? 'scale-x-100 bg-[#926C15]'
              : isOpen
                ? 'scale-x-100 bg-[#DBB42C]'
                : 'scale-x-0 bg-[#926C15] group-hover:scale-x-100 group-hover:bg-[#DBB42C]'
          }`}
        />
      </button>

      {/* 3-Column 99acres-Inspired Mega-Menu Dropdown */}
      <div
        role="menu"
        aria-label={`${mode} properties mega menu`}
        className={`absolute left-0 top-full z-50 w-[720px] max-w-[92vw] pt-2 transition-all duration-200 ease-out ${
          isOpen
            ? 'pointer-events-auto translate-y-0 opacity-100'
            : 'pointer-events-none -translate-y-2 opacity-0'
        }`}
      >
        <div className="overflow-hidden rounded-2xl border border-[#E6DEC8] bg-white shadow-[0_24px_56px_rgba(28,23,16,0.14)]">
          {/* Top Gold Accent Bar */}
          <div className="h-1 w-full bg-gradient-to-r from-[#926C15] via-[#DBB42C] to-[#926C15]" />

          <div className="grid grid-cols-1 divide-y divide-[#E6DEC8]/75 p-5 sm:grid-cols-3 sm:divide-x sm:divide-y-0 sm:p-6">
            {/* Column 1: Categories */}
            <div className="space-y-2.5 sm:pr-5">
              <p className="!mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-[#926C15]">
                <Building2 size={13} />
                {categoryHeading}
              </p>
              <ul className="space-y-1">
                {categoryLinks.map((item) => (
                  <li key={item.href}>
                    <button
                      type="button"
                      role="menuitem"
                      tabIndex={isOpen ? 0 : -1}
                      onClick={() => {
                        onOpenChange(false);
                        onNavigate(item.href, tabId);
                      }}
                      className="group/item flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-[13px] font-medium text-[#1C1710] transition hover:bg-[#FAF7EF] hover:text-[#926C15]"
                    >
                      <span>{item.label}</span>
                      {item.badge && (
                        <span className="rounded-full bg-[#926C15]/12 px-2 py-0.5 text-[10px] font-bold text-[#926C15]">
                          {item.badge}
                        </span>
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            {/* Column 2: Popular Searches */}
            <div className="space-y-2.5 pt-4 sm:px-5 sm:pt-0">
              <p className="!mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-[#926C15]">
                <Sparkles size={13} />
                {searchesHeading}
              </p>
              <ul className="space-y-1">
                {searchLinks.map((item) => (
                  <li key={item.href}>
                    <button
                      type="button"
                      role="menuitem"
                      tabIndex={isOpen ? 0 : -1}
                      onClick={() => {
                        onOpenChange(false);
                        onNavigate(item.href, tabId);
                      }}
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-[13px] font-medium text-[#1C1710] transition hover:bg-[#FAF7EF] hover:text-[#926C15]"
                    >
                      <span>{item.label}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            {/* Column 3: Dynamic Popular Areas */}
            <div className="space-y-2.5 pt-4 sm:pl-5 sm:pt-0">
              <p className="!mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.08em] text-[#926C15]">
                <MapPin size={13} />
                {areasHeading}
              </p>
              <ul className="space-y-1">
                {popularLocations.slice(0, 7).map((loc) => (
                  <li key={loc.locality}>
                    <button
                      type="button"
                      role="menuitem"
                      tabIndex={isOpen ? 0 : -1}
                      onClick={() => {
                        onOpenChange(false);
                        onNavigate(
                          `${baseHref}?location=${encodeURIComponent(loc.locality)}`,
                          tabId,
                        );
                      }}
                      className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-[13px] font-medium text-[#1C1710] transition hover:bg-[#FAF7EF] hover:text-[#926C15]"
                    >
                      <span className="truncate">
                        {isBuy ? `Properties in ${loc.locality}` : `Rentals in ${loc.locality}`}
                      </span>
                      <span className="ml-2 shrink-0 text-[11px] font-semibold text-[#6B5E48]">
                        ({loc.count})
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Subtle Mega-Menu Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E6DEC8] bg-[#FBF8F1] px-6 py-3">
            <button
              type="button"
              role="menuitem"
              tabIndex={isOpen ? 0 : -1}
              onClick={() => {
                onOpenChange(false);
                onNavigate(baseHref, tabId);
              }}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-[#926C15] transition hover:text-[#76550F]"
            >
              <span>
                {isBuy ? 'Explore all properties for sale' : 'Explore all rental properties'}
              </span>
              <ArrowRight size={13} />
            </button>

            <button
              type="button"
              role="menuitem"
              tabIndex={isOpen ? 0 : -1}
              onClick={() => {
                onOpenChange(false);
                onNavigate('/agents', 'agents');
              }}
              className="text-xs font-semibold text-[#6B5E48] transition hover:text-[#926C15]"
            >
              Connect with verified RealHouz agents →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
