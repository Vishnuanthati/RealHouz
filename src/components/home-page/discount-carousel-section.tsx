'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, Clock, MapPin, Tag } from 'lucide-react';
import type { PropertyDiscountRecord } from '@/lib/seller-ecosystem-store';

function formatInr(n: number): string {
  return `₹${Math.round(n).toLocaleString('en-IN')}`;
}

function formatRemaining(endIso: string): string {
  const diff = new Date(endIso).getTime() - Date.now();
  if (diff <= 0) return 'Ending soon';
  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff % 86400000) / 3600000);
  if (days > 0) return `${days}d ${hours}h left`;
  return `${Math.max(1, hours)}h left`;
}

export default function DiscountCarouselSection({
  reducedMotion = false,
}: {
  reducedMotion?: boolean;
}) {
  const [deals, setDeals] = useState<PropertyDiscountRecord[]>([]);
  const [mounted, setMounted] = useState(false);
  const [paused, setPaused] = useState(false);
  const trackRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMounted(true);
    fetch('/api/public/discounts', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : { deals: [] }))
      .then((data) => {
        if (Array.isArray(data.deals)) {
          setDeals(data.deals);
        }
      })
      .catch(() => {});
  }, []);

  if (!mounted || deals.length === 0) {
    return <div className="discount-carousel-slot" aria-hidden="true" />;
  }

  // Duplicate list for seamless infinite loop when marquee is active
  const loopItems = deals.length >= 2 && !reducedMotion ? [...deals, ...deals] : deals;

  const scrollByCards = (dir: -1 | 1) => {
    if (!trackRef.current) return;
    trackRef.current.scrollBy({ left: dir * 340, behavior: 'smooth' });
  };

  return (
    <section
      aria-label="Exclusive Property Deals"
      className="border-y border-[#E6DEC8] bg-[#FBF8F1] py-7"
    >
      <div className="mx-auto max-w-[1390px] px-4 sm:px-6 lg:px-8">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F5EFE0] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#926C15]">
              <Tag size={11} /> Limited-Time Offers
            </span>
            <h2 className="mt-1.5 text-xl font-bold tracking-tight text-[#1C1710] sm:text-2xl">
              Exclusive Property Deals
            </h2>
            <p className="mt-0.5 text-xs text-[#6B5E48]">
              Discover exclusive discounts and price drops on plots and villas.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => scrollByCards(-1)}
              aria-label="Previous deals"
              className="rounded-full border border-[#E6DEC8] bg-white p-2 text-[#1C1710] shadow-xs hover:border-[#926C15]"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              onClick={() => scrollByCards(1)}
              aria-label="Next deals"
              className="rounded-full border border-[#E6DEC8] bg-white p-2 text-[#1C1710] shadow-xs hover:border-[#926C15]"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>

      <div
        ref={trackRef}
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        className="relative overflow-x-auto scrollbar-none px-4 sm:px-6 lg:px-8"
      >
        <div
          className={`flex w-max gap-4 ${
            !reducedMotion && deals.length >= 2 ? 'animate-realhouz-marquee' : ''
          }`}
          style={{
            animationPlayState: paused ? 'paused' : 'running',
          }}
        >
          {loopItems.map((deal, idx) => (
            <Link
              key={`${deal.id}-${idx}`}
              href={`/buy/${encodeURIComponent(deal.propertyId)}`}
              className="group flex w-[340px] shrink-0 items-center gap-3.5 rounded-xl border border-[#E6DEC8] bg-white p-3 shadow-xs transition hover:border-[#926C15] hover:shadow-md sm:w-[370px]"
            >
              <img
                src={deal.propertyThumbnail || '/images/properties/plot-corner.jpg'}
                alt={deal.propertyName}
                className="h-20 w-24 shrink-0 rounded-lg object-cover"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1.5">
                  <span className="rounded bg-[#DBB42C]/25 px-2 py-0.5 text-[10px] font-bold uppercase text-[#76550F]">
                    {deal.discountType === 'Price Crash'
                      ? 'PRICE CRASH'
                      : `${deal.discountPercentage}% OFF`}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#926C15]">
                    <Clock size={10} /> {formatRemaining(deal.endDateTime)}
                  </span>
                </div>
                <h3 className="mt-1 truncate text-sm font-bold text-[#1C1710] group-hover:text-[#926C15]">
                  {deal.propertyName}
                </h3>
                <p className="flex items-center gap-1 truncate text-[11px] text-[#6B5E48]">
                  <MapPin size={10} /> {deal.propertyType === 'villa' ? 'Villa' : 'Plot'} ·{' '}
                  {deal.propertyLocation}
                </p>
                <div className="mt-1.5 flex items-baseline justify-between gap-2">
                  <div className="flex items-baseline gap-1.5">
                    <span className="text-sm font-bold text-[#1C1710]">
                      {formatInr(deal.finalDiscountedPrice)}
                    </span>
                    <span className="text-[11px] text-[#6B5E48] line-through">
                      {formatInr(deal.originalPrice)}
                    </span>
                  </div>
                  <span className="text-[11px] font-bold text-[#926C15] group-hover:underline">
                    View Deal →
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
