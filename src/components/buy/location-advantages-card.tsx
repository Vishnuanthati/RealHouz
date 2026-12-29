'use client';

import {
  Building2,
  GraduationCap,
  HeartPulse,
  Loader2,
  Plane,
  Route,
  ShoppingBag,
  ShoppingCart,
  TrainFront,
  Trees,
  UtensilsCrossed,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { NearbyPlaceItem } from '@/app/api/nearby/route';
import type { NearbyPlaces } from '@/lib/data';

interface AdvantageCategory {
  id: string;
  title: string;
  fallbackSubtitle: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}

const ADVANTAGE_CATEGORIES: readonly AdvantageCategory[] = [
  {
    id: 'schools',
    title: 'Schools & Colleges',
    fallbackSubtitle: 'Nearby educational institutions',
    icon: GraduationCap,
  },
  {
    id: 'hospitals',
    title: 'Hospitals',
    fallbackSubtitle: 'Nearby hospitals and healthcare facilities',
    icon: HeartPulse,
  },
  {
    id: 'transport',
    title: 'Public Transport',
    fallbackSubtitle: 'Metro stations, bus stops and railway stations',
    icon: TrainFront,
  },
  {
    id: 'roads',
    title: 'Road Connectivity',
    fallbackSubtitle: 'Major roads and highways',
    icon: Route,
  },
  {
    id: 'shopping',
    title: 'Shopping & Entertainment',
    fallbackSubtitle: 'Shopping malls, supermarkets and cinemas',
    icon: ShoppingBag,
  },
  {
    id: 'business',
    title: 'IT & Business Hubs',
    fallbackSubtitle: 'Nearby employment and commercial centres',
    icon: Building2,
  },
  {
    id: 'parks',
    title: 'Parks & Recreation',
    fallbackSubtitle: 'Parks, playgrounds and recreational facilities',
    icon: Trees,
  },
  {
    id: 'airport',
    title: 'Airport Connectivity',
    fallbackSubtitle: 'Access to the nearest airport corridor',
    icon: Plane,
  },
  {
    id: 'essentials',
    title: 'Daily Essentials',
    fallbackSubtitle: 'Grocery stores, pharmacies and banks',
    icon: ShoppingCart,
  },
  {
    id: 'dining',
    title: 'Restaurants & Cafés',
    fallbackSubtitle: 'Nearby dining facilities',
    icon: UtensilsCrossed,
  },
];

function estimateTravelTime(distanceKm: number): string {
  if (!Number.isFinite(distanceKm) || distanceKm <= 0) return '';
  if (distanceKm <= 0.6) {
    return `${Math.max(2, Math.round(distanceKm * 12))} min walk`;
  }
  const mins = Math.max(3, Math.round((distanceKm / 26) * 60));
  return `~${mins} min drive`;
}

function pickBestPlace(
  places: NearbyPlaceItem[],
  categories: readonly NearbyPlaceItem['category'][],
  subKeywords?: readonly string[]
): NearbyPlaceItem | null {
  const matches = places
    .filter((p) => {
      if (categories.includes(p.category)) {
        if (!subKeywords?.length) return true;
        const sub = `${p.subCategory} ${p.name}`.toLowerCase();
        return subKeywords.some((kw) => sub.includes(kw));
      }
      return false;
    })
    .sort((a, b) => a.distanceKm - b.distanceKm);
  if (matches.length > 0) return matches[0];
  if (subKeywords?.length) {
    const fallback = places
      .filter((p) => categories.includes(p.category))
      .sort((a, b) => a.distanceKm - b.distanceKm);
    return fallback[0] ?? null;
  }
  return null;
}

export default function LocationAdvantagesContent({
  locality,
  district,
  coordinates,
  roadConnectivity,
  nearbyFacilities,
  nearbyMeta,
}: {
  locality?: string;
  district?: string;
  coordinates?: { lat: number; lng: number };
  roadConnectivity?: string;
  nearbyFacilities?: string;
  nearbyMeta?: NearbyPlaces;
}) {
  const [livePlaces, setLivePlaces] = useState<NearbyPlaceItem[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!coordinates) {
      setLivePlaces([]);
      return;
    }
    let cancelled = false;
    setLoading(true);
    fetch(
      `/api/nearby?lat=${encodeURIComponent(coordinates.lat)}&lng=${encodeURIComponent(coordinates.lng)}`,
      { cache: 'no-store' }
    )
      .then((res) => (res.ok ? res.json() : { places: [] }))
      .then((data: { places?: NearbyPlaceItem[] }) => {
        if (!cancelled && Array.isArray(data.places)) {
          setLivePlaces(data.places);
        }
      })
      .catch(() => {
        if (!cancelled) setLivePlaces([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [coordinates?.lat, coordinates?.lng]);

  const cards = useMemo(() => {
    return ADVANTAGE_CATEGORIES.map((cat) => {
      let detail = '';
      let metaBadge = '';

      if (cat.id === 'schools') {
        const live = pickBestPlace(livePlaces, ['education']);
        if (live) {
          detail = live.name;
          metaBadge = `${live.distanceKm.toFixed(1)} km · ${estimateTravelTime(live.distanceKm)}`;
        } else if (nearbyMeta?.schools) {
          detail = nearbyMeta.schools;
        }
      } else if (cat.id === 'hospitals') {
        const live = pickBestPlace(livePlaces, ['healthcare'], ['hospital', 'clinic']);
        if (live) {
          detail = live.name;
          metaBadge = `${live.distanceKm.toFixed(1)} km · ${estimateTravelTime(live.distanceKm)}`;
        } else if (nearbyMeta?.hospitals) {
          detail = nearbyMeta.hospitals;
        }
      } else if (cat.id === 'transport') {
        const live = pickBestPlace(livePlaces, ['transport']);
        const fallbackTransit =
          nearbyMeta?.metro || nearbyMeta?.busStops || nearbyMeta?.railway || '';
        if (live) {
          detail = live.name;
          metaBadge = `${live.distanceKm.toFixed(1)} km · ${estimateTravelTime(live.distanceKm)}`;
        } else if (fallbackTransit) {
          detail = fallbackTransit;
        }
      } else if (cat.id === 'roads') {
        if (roadConnectivity) {
          detail = roadConnectivity;
        }
      } else if (cat.id === 'shopping') {
        const live = pickBestPlace(livePlaces, ['shopping', 'entertainment'], ['mall', 'cinema', 'theatre', 'supermarket']);
        if (live) {
          detail = live.name;
          metaBadge = `${live.distanceKm.toFixed(1)} km · ${estimateTravelTime(live.distanceKm)}`;
        } else if (nearbyMeta?.malls) {
          detail = nearbyMeta.malls;
        }
      } else if (cat.id === 'business') {
        if (nearbyMeta?.itParks) {
          detail = nearbyMeta.itParks;
        }
      } else if (cat.id === 'parks') {
        const live = pickBestPlace(livePlaces, ['entertainment', 'other'], ['park', 'garden', 'playground']);
        if (live) {
          detail = live.name;
          metaBadge = `${live.distanceKm.toFixed(1)} km · ${estimateTravelTime(live.distanceKm)}`;
        }
      } else if (cat.id === 'airport') {
        if (nearbyMeta?.airport) {
          detail = nearbyMeta.airport;
        }
      } else if (cat.id === 'essentials') {
        const live = pickBestPlace(livePlaces, ['shopping', 'healthcare', 'other'], ['mart', 'grocery', 'supermarket', 'pharmacy', 'bank', 'atm']);
        if (live) {
          detail = live.name;
          metaBadge = `${live.distanceKm.toFixed(1)} km · ${estimateTravelTime(live.distanceKm)}`;
        }
      } else if (cat.id === 'dining') {
        const live = pickBestPlace(livePlaces, ['entertainment', 'other'], ['restaurant', 'cafe', 'dining', 'bakery']);
        if (live) {
          detail = live.name;
          metaBadge = `${live.distanceKm.toFixed(1)} km · ${estimateTravelTime(live.distanceKm)}`;
        }
      }

      return {
        ...cat,
        detail: detail || cat.fallbackSubtitle,
        metaBadge,
        hasLiveDetail: Boolean(detail),
      };
    });
  }, [livePlaces, nearbyMeta, roadConnectivity]);

  const locationContext = [locality, district].filter(Boolean).join(', ');

  return (
    <div className="space-y-3 text-xs text-[#6B5E48]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[11px] font-medium text-[#6B5E48]">
          {locationContext
            ? `Neighbourhood highlights for ${locationContext}`
            : 'Key neighbourhood & connectivity categories'}
        </span>
        {loading && (
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#926C15]">
            <Loader2 size={12} className="animate-spin" /> Checking nearby places…
          </span>
        )}
      </div>

      {nearbyFacilities && (
        <p className="!mb-0 rounded-xl border border-[#E6DEC8] bg-[#FAF7EF]/60 px-3 py-2 text-xs">
          <strong className="text-[#1C1710]">Neighbourhood Overview:</strong> {nearbyFacilities}
        </p>
      )}

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {cards.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.id}
              className="flex items-start gap-2.5 rounded-xl border border-[#E6DEC8] bg-[#FAF7EF]/55 p-3 transition hover:border-[#926C15]"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#926C15]/10 text-[#926C15]">
                <Icon size={15} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <strong className="text-xs font-bold text-[#1C1710]">{item.title}</strong>
                  {item.metaBadge && (
                    <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-semibold text-[#926C15] border border-[#E6DEC8]">
                      {item.metaBadge}
                    </span>
                  )}
                </div>
                <p
                  className={`!mb-0 mt-0.5 truncate text-[11px] ${
                    item.hasLiveDetail ? 'font-medium text-[#1C1710]' : 'text-[#6B5E48]'
                  }`}
                  title={item.detail}
                >
                  {item.detail}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
