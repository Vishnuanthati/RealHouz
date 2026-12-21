'use client';

import { CheckCircle2, ChevronDown, ChevronUp } from 'lucide-react';
import { useState } from 'react';
import type { PropertyDetailsPayload } from '@/app/api/properties/[id]/route';

export default function PropertyHighlights({
  details,
}: {
  details: PropertyDetailsPayload;
}) {
  const [expanded, setExpanded] = useState(false);
  const { property, openSides } = details;
  const isPlot = property.kind === 'plot';

  const items: string[] = [];

  if (isPlot) {
    if (property.gatedCommunity) items.push('Gated Society');
    if (openSides >= 3) items.push('Three Side Open');
    else if (openSides === 2 || property.cornerPlot) items.push('Corner Plot (2 Sides Open)');
    if (property.roadConnectivity || (property.roadWidthFt ?? 0) >= 30) {
      items.push(`Main Road Connectivity (${property.roadWidthFt || 30} ft Road)`);
    }
    if (property.facing) items.push(`${property.facing} Facing`);
    if (property.vastuCompliant) items.push('Vaastu Compliant');
    if (property.nearbyFacilities || property.nearbySchools || property.nearbyHospitals) {
      items.push('Nearby Facilities');
    }
    if (property.encumbranceStatus === 'Verified' && property.litigationStatus === 'No known disputes') {
      items.push('Clear Title (Verified)');
    }
    for (const h of property.highlights ?? []) {
      if (!items.some((x) => x.toLowerCase() === h.toLowerCase())) {
        items.push(h);
      }
    }
  } else {
    if (property.gatedCommunity) items.push('Gated Community');
    if ((property.bedrooms ?? 0) >= 3) items.push(`Spacious ${property.bedrooms} Bedrooms`);
    if (property.furnishingStatus || property.furnishing !== 'Unfurnished') {
      items.push('Modern Kitchen & Finishes');
    }
    if (property.parkingAvailability || (property.parkingCapacity ?? 0) > 0) {
      items.push('Covered Parking');
    }
    if (property.privateGarden || property.gardenAvailability) items.push('Garden Area');
    if (property.vastuCompliant) items.push('Vaastu Compliant');
    if (property.nearbyFacilities || property.nearbySchools || property.nearbyHospitals) {
      items.push('Nearby Facilities');
    }
    for (const h of property.highlights ?? []) {
      if (!items.some((x) => x.toLowerCase() === h.toLowerCase())) {
        items.push(h);
      }
    }
  }

  if (items.length === 0) return null;

  const visible = expanded ? items : items.slice(0, 6);

  return (
    <section
      aria-labelledby="key-highlights-heading"
      className="rounded-2xl border border-[#E6DEC8] bg-white p-5 shadow-xs sm:p-6"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="key-highlights-heading" className="!mb-0 text-lg font-bold text-[#1C1710]">
            Key Highlights
          </h2>
          <p className="!mb-0 text-xs text-[#6B5E48]">
            Verified &amp; available highlights for {property.name}
          </p>
        </div>
        {items.length > 6 && (
          <button
            type="button"
            onClick={() => setExpanded((e) => !e)}
            className="inline-flex items-center gap-1 rounded-lg border border-[#E6DEC8] px-3 py-1.5 text-xs font-semibold text-[#926C15] transition hover:border-[#926C15]"
          >
            {expanded ? (
              <>
                View Less <ChevronUp size={14} />
              </>
            ) : (
              <>
                View More ({items.length - 6}) <ChevronDown size={14} />
              </>
            )}
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((item) => (
          <div
            key={item}
            className="flex items-center gap-2.5 rounded-xl border border-[#E6DEC8]/80 bg-[#FAF7EF]/50 px-3.5 py-2.5 text-xs font-semibold text-[#1C1710]"
          >
            <CheckCircle2 size={16} className="shrink-0 text-[#15803D]" />
            <span>{item}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
