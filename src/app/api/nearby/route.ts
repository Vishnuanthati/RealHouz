import { NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

export type NearbyCategoryKey =
  | 'healthcare'
  | 'education'
  | 'shopping'
  | 'entertainment'
  | 'transport'
  | 'other';

export interface NearbyPlaceItem {
  id: string;
  name: string;
  category: NearbyCategoryKey;
  subCategory: string;
  distanceKm: number;
  distanceLabel: string;
  address: string;
  lat: number;
  lng: number;
  rating?: string;
  directionsUrl: string;
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function formatDistance(km: number): string {
  if (km < 1) return `${Math.round(km * 1000)} m`;
  return `${km.toFixed(1)} km`;
}

function classifyOsmTags(tags: Record<string, string>): {
  category: NearbyCategoryKey;
  subCategory: string;
} | null {
  const amenity = tags.amenity || '';
  const shop = tags.shop || '';
  const highway = tags.highway || '';
  const railway = tags.railway || '';
  const station = tags.station || '';
  const leisure = tags.leisure || '';
  const tourism = tags.tourism || '';

  if (['hospital', 'clinic', 'doctors', 'pharmacy'].includes(amenity)) {
    const sub =
      amenity === 'hospital'
        ? 'Hospital'
        : amenity === 'clinic' || amenity === 'doctors'
          ? 'Clinic / Medical Center'
          : 'Pharmacy';
    return { category: 'healthcare', subCategory: sub };
  }
  if (['school', 'college', 'university', 'kindergarten'].includes(amenity)) {
    const sub =
      amenity === 'university'
        ? 'University'
        : amenity === 'college'
          ? 'College'
          : 'School';
    return { category: 'education', subCategory: sub };
  }
  if (['supermarket', 'convenience', 'greengrocer', 'department_store'].includes(shop)) {
    const sub =
      shop === 'supermarket' || shop === 'department_store'
        ? 'Supermarket'
        : 'Grocery Store / Mart';
    return { category: 'shopping', subCategory: sub };
  }
  if (shop === 'mall' || amenity === 'cinema' || amenity === 'theatre') {
    const sub = shop === 'mall' ? 'Shopping Mall' : 'Cinema / Entertainment';
    return { category: 'entertainment', subCategory: sub };
  }
  if (
    highway === 'bus_stop' ||
    amenity === 'bus_station' ||
    railway === 'station' ||
    railway === 'subway_entrance' ||
    station === 'subway'
  ) {
    const sub =
      station === 'subway' || railway === 'subway_entrance'
        ? 'Metro Station'
        : railway === 'station'
          ? 'Railway Station'
          : 'Bus Stop';
    return { category: 'transport', subCategory: sub };
  }
  if (
    ['restaurant', 'cafe', 'bank', 'atm'].includes(amenity) ||
    tourism === 'hotel' ||
    leisure === 'park'
  ) {
    const sub =
      amenity === 'bank'
        ? 'Bank'
        : amenity === 'atm'
          ? 'ATM'
          : tourism === 'hotel'
            ? 'Hotel'
            : leisure === 'park'
              ? 'Park'
              : 'Restaurant';
    return { category: 'other', subCategory: sub };
  }
  return null;
}

export async function GET(req: NextRequest) {
  const latRaw = req.nextUrl.searchParams.get('lat');
  const lngRaw = req.nextUrl.searchParams.get('lng');
  const lat = Number(latRaw);
  const lng = Number(lngRaw);

  if (!latRaw || !lngRaw || !Number.isFinite(lat) || !Number.isFinite(lng)) {
    return NextResponse.json(
      { error: 'Valid property coordinates (lat, lng) are required.' },
      { status: 400 },
    );
  }

  const radius = 4500;
  const query = `
    [out:json][timeout:10];
    (
      node(around:${radius},${lat},${lng})["amenity"~"^(hospital|clinic|pharmacy|school|college|university|bus_station|restaurant|bank|atm|cinema)$"];
      node(around:${radius},${lat},${lng})["shop"~"^(supermarket|convenience|mall)$"];
      node(around:${radius},${lat},${lng})["highway"="bus_stop"];
      node(around:${radius},${lat},${lng})["railway"~"^(station|subway_entrance)$"];
      node(around:${radius},${lat},${lng})["leisure"="park"];
      node(around:${radius},${lat},${lng})["tourism"="hotel"];
      way(around:${radius},${lat},${lng})["amenity"~"^(hospital|school|college|university)$"];
      way(around:${radius},${lat},${lng})["shop"="mall"];
      way(around:${radius},${lat},${lng})["leisure"="park"];
    );
    out center 120;
  `;

  try {
    const res = await fetch('https://overpass-api.de/api/interpreter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `data=${encodeURIComponent(query)}`,
      signal: AbortSignal.timeout(9500),
    });

    if (!res.ok) {
      return NextResponse.json({
        source: 'unavailable',
        places: [],
        message: 'Live OpenStreetMap places service is temporarily unavailable.',
      });
    }

    const json = (await res.json()) as {
      elements?: Array<{
        id: number;
        type: string;
        lat?: number;
        lon?: number;
        center?: { lat: number; lon: number };
        tags?: Record<string, string>;
      }>;
    };

    const seen = new Set<string>();
    const places: NearbyPlaceItem[] = [];

    for (const el of json.elements ?? []) {
      const tags = el.tags ?? {};
      const name = tags.name?.trim();
      const pLat = el.lat ?? el.center?.lat;
      const pLng = el.lon ?? el.center?.lon;
      if (!name || pLat === undefined || pLng === undefined) continue;

      const classified = classifyOsmTags(tags);
      if (!classified) continue;

      const dedupeKey = `${classified.category}:${name.toLowerCase()}`;
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);

      const dist = haversineKm(lat, lng, pLat, pLng);
      const addrParts = [tags['addr:street'], tags['addr:suburb'], tags['addr:city']].filter(Boolean);
      const address =
        addrParts.length > 0
          ? addrParts.join(', ')
          : `${classified.subCategory} near ${lat.toFixed(3)}, ${lng.toFixed(3)}`;

      places.push({
        id: `${el.type}-${el.id}`,
        name,
        category: classified.category,
        subCategory: classified.subCategory,
        distanceKm: Number(dist.toFixed(2)),
        distanceLabel: formatDistance(dist),
        address,
        lat: pLat,
        lng: pLng,
        directionsUrl: `https://www.openstreetmap.org/directions?engine=fossgis_osrm_car&route=${lat}%2C${lng}%3B${pLat}%2C${pLng}`,
      });
    }

    places.sort((a, b) => a.distanceKm - b.distanceKm);

    return NextResponse.json({
      source: 'openstreetmap',
      places: places.slice(0, 48),
      message:
        places.length === 0
          ? 'No mapped facilities were returned within 4.5 km of these coordinates.'
          : null,
    });
  } catch {
    return NextResponse.json({
      source: 'unavailable',
      places: [],
      message: 'Live OpenStreetMap places lookup timed out. You can still view the property on the map.',
    });
  }
}
