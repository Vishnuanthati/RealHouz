import { NextResponse } from 'next/server';
import { listAllAdminProperties } from '@/lib/admin-store';
import { listActivePublicDiscounts } from '@/lib/seller-ecosystem-store';

export const dynamic = 'force-dynamic';

export async function GET() {
  const active = listActivePublicDiscounts();
  const allProps = listAllAdminProperties();
  const propById = new Map(allProps.map((p) => [p.id, p]));

  const seenProps = new Set<string>();
  const deals = [];

  for (const d of active) {
    if (seenProps.has(d.propertyId)) continue;
    const prop = propById.get(d.propertyId);
    // Exclude unpublished, sold, or unavailable properties
    if (prop) {
      if (prop.publicationStatus !== 'Published' || prop.availabilityStatus !== 'Available') {
        continue;
      }
    }
    seenProps.add(d.propertyId);
    deals.push({
      ...d,
      propertyThumbnail: prop?.images?.[0] || d.propertyThumbnail || '/images/properties/plot-corner.jpg',
    });
  }

  return NextResponse.json({ deals });
}
