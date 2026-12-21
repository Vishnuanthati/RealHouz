'use client';

import type { PropertyDetailsPayload } from '@/app/api/properties/[id]/route';
import { formatIndianCurrency } from '@/lib/buy-search';

export default function PropertySpecifications({
  details,
}: {
  details: PropertyDetailsPayload;
}) {
  const { property, pricePerSqYd, openSides } = details;
  const isPlot = property.kind === 'plot';
  const sqYd = Math.max(1, Math.round(property.area / 9));

  const specs: Array<{ label: string; value: string }> = isPlot
    ? [
        { label: 'Plot Area', value: `${property.area.toLocaleString('en-IN')} sq ft (${sqYd} sq yd)` },
        { label: 'Total Price', value: formatIndianCurrency(property.price) },
        { label: 'Price per Sq. Yd.', value: `${formatIndianCurrency(pricePerSqYd)} / sq yd` },
        { label: 'Ownership', value: property.ownershipType || 'Freehold' },
        { label: 'Facing', value: property.facing },
        {
          label: 'Approved By',
          value:
            property.approvalAuthority && property.approvalAuthority !== 'Unknown'
              ? property.approvalAuthority
              : property.layoutApprovalStatus || 'Verification pending',
        },
        { label: 'Gated Society', value: property.gatedCommunity ? 'Yes' : 'Independent layout' },
        { label: 'Number of Open Sides', value: `${openSides} ${openSides > 1 ? 'sides (Corner)' : 'side'}` },
        { label: 'Road Width', value: `${property.roadWidthFt || 30} ft` },
        { label: 'Plot Dimensions', value: `${property.width} × ${property.depth} ft` },
        { label: 'Water Availability', value: property.waterAvailability || property.waterSupply || 'Available' },
        { label: 'Electricity Availability', value: property.electricityAvailability || '3-Phase Ready' },
      ]
    : [
        {
          label: 'Villa Type',
          value: `${property.bedrooms || 3} BHK ${property.floors ? `${property.floors}-Storey ` : ''}Villa`,
        },
        { label: 'Total Price', value: formatIndianCurrency(property.price) },
        {
          label: 'Built-up Area',
          value: `${(property.builtUpArea || property.area).toLocaleString('en-IN')} sq ft`,
        },
        { label: 'Plot Area', value: `${property.area.toLocaleString('en-IN')} sq ft (${sqYd} sq yd)` },
        { label: 'BHK', value: `${property.bedrooms || 3} BHK` },
        { label: 'Bathrooms', value: `${property.bathrooms || property.bedrooms || 3}` },
        { label: 'Furnishing Status', value: property.furnishingStatus || property.furnishing || 'Semi-furnished' },
        { label: 'Facing', value: property.facing },
        {
          label: 'Parking',
          value:
            property.parkingAvailability ||
            `${property.parkingCapacity || 2} ${property.parkingType || 'Covered'} bays`,
        },
        { label: 'Ownership', value: property.ownershipType || 'Freehold' },
        { label: 'Gated Community', value: property.gatedCommunity ? 'Yes' : 'No' },
        {
          label: 'Approved By',
          value:
            property.approvalAuthority && property.approvalAuthority !== 'Unknown'
              ? property.approvalAuthority
              : 'Verification pending',
        },
        { label: 'Construction Status', value: String(property.construction || 'Ready') },
        {
          label: 'Amenities',
          value:
            property.amenities.length > 0
              ? property.amenities.slice(0, 3).join(', ')
              : 'Standard residential amenities',
        },
      ];

  return (
    <div className="grid grid-cols-2 gap-x-4 gap-y-3 rounded-2xl border border-[#E6DEC8] bg-[#FAF7EF]/55 p-4 sm:grid-cols-3">
      {specs.map((spec) => (
        <div key={spec.label} className="min-w-0">
          <span className="block text-[11px] font-medium text-[#6B5E48]">{spec.label}</span>
          <strong className="mt-0.5 block truncate text-xs font-bold text-[#1C1710]" title={spec.value}>
            {spec.value}
          </strong>
        </div>
      ))}
    </div>
  );
}
