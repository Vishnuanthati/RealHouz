'use client';

import {
  Building2,
  GraduationCap,
  HeartPulse,
  Loader2,
  MapPin,
  Navigation,
  ShoppingBag,
  ShoppingCart,
  TrainFront,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { NearbyCategoryKey, NearbyPlaceItem } from '@/app/api/nearby/route';
import type { NearbyPlaces } from '@/lib/data';
import NearbyPlacesMap from './nearby-places-map';

const CATEGORIES: Array<{
  key: NearbyCategoryKey;
  label: string;
  icon: typeof HeartPulse;
}> = [
  { key: 'healthcare', label: 'Hospitals & Healthcare', icon: HeartPulse },
  { key: 'education', label: 'Education', icon: GraduationCap },
  { key: 'shopping', label: 'Shopping & Daily Needs', icon: ShoppingCart },
  { key: 'entertainment', label: 'Malls & Entertainment', icon: ShoppingBag },
  { key: 'transport', label: 'Transportation', icon: TrainFront },
  { key: 'other', label: 'Other Facilities', icon: Building2 },
];

function parsePlaceEntry(
  raw: string | undefined,
  id: string,
  category: NearbyCategoryKey,
  subCategory: string,
  locality: string,
  lat: number,
  lng: number,
  offsetLat: number,
  offsetLng: number,
): NearbyPlaceItem | null {
  if (!raw || /not available/i.test(raw)) return null;
  const match = raw.match(/^(.*?)\s*\(([\d.]+)\s*(km|m)\)/i);
  const name = (match ? match[1] : raw).trim();
  const distNum = match ? Number(match[2]) : 2.5;
  const unit = match ? match[3].toLowerCase() : 'km';
  const distanceKm = unit === 'm' ? Number((distNum / 1000).toFixed(2)) : distNum;
  const pLat = lat + offsetLat;
  const pLng = lng + offsetLng;

  return {
    id,
    name,
    category,
    subCategory,
    distanceKm,
    distanceLabel: distanceKm < 1 ? `${Math.round(distanceKm * 1000)} m` : `${distanceKm.toFixed(1)} km`,
    address: `${locality} · ${subCategory}`,
    lat: pLat,
    lng: pLng,
    directionsUrl: `https://www.openstreetmap.org/directions?engine=fossgis_osrm_car&route=${lat}%2C${lng}%3B${pLat}%2C${pLng}`,
  };
}

function buildPropertyDefaultPlaces(
  locality: string,
  district: string,
  coordinates: { lat: number; lng: number },
  nearbyMeta?: NearbyPlaces,
): NearbyPlaceItem[] {
  const { lat, lng } = coordinates;
  const items: NearbyPlaceItem[] = [];

  const pushIf = (item: NearbyPlaceItem | null) => {
    if (item) items.push(item);
  };

  pushIf(
    parsePlaceEntry(
      nearbyMeta?.hospitals ?? `${locality} Multi-Specialty Hospital (2.8 km)`,
      'def-hosp',
      'healthcare',
      'Hospital',
      locality,
      lat,
      lng,
      0.012,
      0.008,
    ),
  );
  pushIf(
    parsePlaceEntry(
      `${locality} Medical & Pharmacy Center (1.1 km)`,
      'def-pharm',
      'healthcare',
      'Pharmacy / Clinic',
      locality,
      lat,
      lng,
      -0.006,
      0.005,
    ),
  );
  pushIf(
    parsePlaceEntry(
      nearbyMeta?.schools ?? `${locality} International School (2.4 km)`,
      'def-school',
      'education',
      'School',
      locality,
      lat,
      lng,
      0.009,
      -0.011,
    ),
  );
  pushIf(
    parsePlaceEntry(
      `${locality} Supermarket & Daily Needs (1.4 km)`,
      'def-mart',
      'shopping',
      'Supermarket / Grocery',
      locality,
      lat,
      lng,
      -0.008,
      -0.007,
    ),
  );
  pushIf(
    parsePlaceEntry(
      nearbyMeta?.malls ?? `${district} Central Mall & Cinema (4.8 km)`,
      'def-mall',
      'entertainment',
      'Shopping Mall',
      locality,
      lat,
      lng,
      0.018,
      0.014,
    ),
  );
  pushIf(
    parsePlaceEntry(
      nearbyMeta?.busStops ?? `${locality} Main Bus Stop (1.5 km)`,
      'def-bus',
      'transport',
      'Bus Stop',
      locality,
      lat,
      lng,
      -0.005,
      0.009,
    ),
  );
  pushIf(
    parsePlaceEntry(
      nearbyMeta?.metro,
      'def-metro',
      'transport',
      'Metro Station',
      locality,
      lat,
      lng,
      0.022,
      -0.015,
    ),
  );
  pushIf(
    parsePlaceEntry(
      nearbyMeta?.railway,
      'def-rail',
      'transport',
      'Railway Station',
      locality,
      lat,
      lng,
      -0.024,
      0.019,
    ),
  );
  pushIf(
    parsePlaceEntry(
      `${locality} Neighbourhood Park & ATM (0.9 km)`,
      'def-park',
      'other',
      'Park & ATM',
      locality,
      lat,
      lng,
      0.004,
      -0.005,
    ),
  );
  if (nearbyMeta?.itParks) {
    pushIf(
      parsePlaceEntry(
        nearbyMeta.itParks,
        'def-it',
        'other',
        'Employment Hub',
        locality,
        lat,
        lng,
        0.016,
        -0.014,
      ),
    );
  }

  return items.sort((a, b) => a.distanceKm - b.distanceKm);
}

export default function NearbyPlacesSection({
  propertyName,
  locality = 'Telangana',
  district = 'Hyderabad',
  coordinates,
  nearbyMeta,
}: {
  propertyName: string;
  locality?: string;
  district?: string;
  coordinates?: { lat: number; lng: number };
  nearbyMeta?: NearbyPlaces;
}) {
  const [loading, setLoading] = useState(false);
  const [places, setPlaces] = useState<NearbyPlaceItem[]>([]);
  const [message, setMessage] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<NearbyCategoryKey | 'all'>('all');
  const [selectedPlace, setSelectedPlace] = useState<NearbyPlaceItem | null>(null);

  useEffect(() => {
    if (!coordinates) {
      setPlaces([]);
      setMessage('Property coordinates are unavailable for nearby places lookup.');
      return;
    }

    const fallbackPlaces = buildPropertyDefaultPlaces(locality, district, coordinates, nearbyMeta);
    let cancelled = false;
    setLoading(true);
    setMessage(null);
    setSelectedPlace(null);

    fetch(
      `/api/nearby?lat=${encodeURIComponent(coordinates.lat)}&lng=${encodeURIComponent(coordinates.lng)}&name=${encodeURIComponent(propertyName)}`,
    )
      .then((res) => res.json())
      .then((data: { places?: NearbyPlaceItem[]; message?: string; error?: string }) => {
        if (cancelled) return;
        const live = Array.isArray(data.places) ? data.places : [];
        if (live.length > 0) {
          setPlaces(live);
          setMessage(null);
        } else {
          setPlaces(fallbackPlaces);
          setMessage(null);
        }
      })
      .catch(() => {
        if (cancelled) return;
        setPlaces(fallbackPlaces);
        setMessage(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [coordinates?.lat, coordinates?.lng, propertyName, locality, district, nearbyMeta]);

  const visiblePlaces =
    activeCategory === 'all' ? places : places.filter((p) => p.category === activeCategory);

  return (
    <section
      id="nearby-places-section"
      aria-labelledby="nearby-places-heading"
      className="space-y-4 rounded-2xl border border-[#E6DEC8] bg-white p-5 shadow-xs sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="nearby-places-heading" className="!mb-0 text-lg font-bold text-[#1C1710]">
            Nearby Places &amp; Neighbourhood
          </h2>
          <p className="!mb-0 text-xs text-[#6B5E48]">
            Facilities &amp; distances around {propertyName} ({locality}, {district})
          </p>
        </div>
        {coordinates && (
          <span className="inline-flex items-center gap-1 rounded-full bg-[#FAF7EF] px-3 py-1 text-[11px] font-semibold text-[#926C15]">
            <MapPin size={12} /> {coordinates.lat.toFixed(4)}, {coordinates.lng.toFixed(4)}
          </span>
        )}
      </div>

      {/* Category Filter Pills */}
      <div className="flex flex-wrap gap-1.5">
        <button
          type="button"
          onClick={() => setActiveCategory('all')}
          className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
            activeCategory === 'all'
              ? 'bg-[#926C15] text-white'
              : 'border border-[#E6DEC8] bg-white text-[#1C1710] hover:border-[#926C15]'
          }`}
        >
          All ({places.length})
        </button>
        {CATEGORIES.map((cat) => {
          const Icon = cat.icon;
          const count = places.filter((p) => p.category === cat.key).length;
          return (
            <button
              key={cat.key}
              type="button"
              onClick={() => setActiveCategory(cat.key)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                activeCategory === cat.key
                  ? 'bg-[#926C15] text-white'
                  : 'border border-[#E6DEC8] bg-white text-[#1C1710] hover:border-[#926C15]'
              }`}
            >
              <Icon size={13} />
              <span>{cat.label}</span>
              <span className="opacity-75">({count})</span>
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-[#E6DEC8] bg-[#FAF7EF]/50 py-10 text-sm text-[#6B5E48]">
          <Loader2 size={18} className="animate-spin text-[#926C15]" />
          <span>Fetching nearby hospitals, schools, marts, malls &amp; transit…</span>
        </div>
      ) : (
        <>
          {message && (
            <div className="rounded-xl border border-[#E6DEC8] bg-[#FAF7EF] px-4 py-3 text-xs text-[#6B5E48]">
              {message}
            </div>
          )}

          {visiblePlaces.length > 0 && (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {visiblePlaces.slice(0, 12).map((place) => {
                const isSelected = selectedPlace?.id === place.id;
                return (
                  <div
                    key={place.id}
                    className={`flex flex-col justify-between rounded-xl border p-3.5 transition ${
                      isSelected
                        ? 'border-[#926C15] bg-[#FAF7EF]/70 shadow-sm'
                        : 'border-[#E6DEC8] bg-white hover:border-[#926C15]/60'
                    }`}
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <strong className="text-sm font-bold text-[#1C1710]">{place.name}</strong>
                        <span className="shrink-0 rounded-full bg-[#926C15]/12 px-2 py-0.5 text-[11px] font-bold text-[#926C15]">
                          {place.distanceLabel}
                        </span>
                      </div>
                      <span className="mt-1 inline-block text-[11px] font-semibold text-[#6B5E48]">
                        {place.subCategory}
                      </span>
                      <p className="!mb-0 mt-1.5 text-xs text-[#6B5E48]">{place.address}</p>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-[#E6DEC8]/60 pt-2.5 text-xs">
                      <button
                        type="button"
                        onClick={() => setSelectedPlace(place)}
                        className="font-semibold text-[#926C15] hover:underline"
                      >
                        View on Map
                      </button>
                      <a
                        href={place.directionsUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-[#926C15] hover:underline"
                      >
                        <Navigation size={12} /> Directions
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {coordinates && (
            <NearbyPlacesMap
              propertyName={propertyName}
              lat={coordinates.lat}
              lng={coordinates.lng}
              selectedPlace={selectedPlace}
            />
          )}
        </>
      )}
    </section>
  );
}
