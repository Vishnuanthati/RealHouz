'use client';

import { ExternalLink, MapPin, Navigation } from 'lucide-react';
import type { NearbyPlaceItem } from '@/app/api/nearby/route';

export default function NearbyPlacesMap({
  propertyName,
  lat,
  lng,
  selectedPlace,
}: {
  propertyName: string;
  lat: number;
  lng: number;
  selectedPlace: NearbyPlaceItem | null;
}) {
  const focusLat = selectedPlace ? selectedPlace.lat : lat;
  const focusLng = selectedPlace ? selectedPlace.lng : lng;
  const delta = selectedPlace ? 0.014 : 0.01;
  const bbox = `${focusLng - delta},${focusLat - delta},${focusLng + delta},${focusLat + delta}`;
  const embedUrl = `https://www.openstreetmap.org/export/embed.html?bbox=${bbox}&layer=mapnik&marker=${focusLat},${focusLng}`;
  const directionsUrl = selectedPlace
    ? selectedPlace.directionsUrl
    : `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=16/${lat}/${lng}`;

  return (
    <div className="overflow-hidden rounded-2xl border border-[#E6DEC8] bg-white shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6DEC8] bg-[#FAF7EF]/70 px-4 py-2.5 text-xs">
        <div className="flex items-center gap-2 font-semibold text-[#1C1710]">
          <MapPin size={14} className="text-[#926C15]" />
          <span>
            {selectedPlace
              ? `${selectedPlace.name} (${selectedPlace.distanceLabel} from ${propertyName})`
              : `${propertyName} · ${lat.toFixed(4)}, ${lng.toFixed(4)}`}
          </span>
        </div>
        <a
          href={directionsUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 font-bold text-[#926C15] hover:underline"
        >
          {selectedPlace ? <Navigation size={13} /> : <ExternalLink size={13} />}
          {selectedPlace ? 'Get Directions' : 'Open Full Map'}
        </a>
      </div>
      <iframe
        key={`${focusLat}-${focusLng}`}
        title={`Interactive map for ${selectedPlace ? selectedPlace.name : propertyName}`}
        loading="lazy"
        src={embedUrl}
        className="h-72 w-full border-0 sm:h-80"
      />
    </div>
  );
}
