import { NextResponse } from 'next/server';
import { loadDiscoverCatalog } from '@/lib/discover-server';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const { items } = await loadDiscoverCatalog();
    const buyCounts = new Map<string, number>();
    const rentCounts = new Map<string, number>();

    for (const item of items) {
      if (item.status === 'Sold') continue;
      const loc = item.locality?.trim();
      if (!loc) continue;
      if (item.purpose === 'Rent') {
        rentCounts.set(loc, (rentCounts.get(loc) ?? 0) + 1);
      } else {
        buyCounts.set(loc, (buyCounts.get(loc) ?? 0) + 1);
      }
    }

    const buyLocations = Array.from(buyCounts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 8)
      .map(([locality, count]) => ({ locality, count }));

    const rentLocations = Array.from(rentCounts.entries())
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 8)
      .map(([locality, count]) => ({ locality, count }));

    return NextResponse.json({ buyLocations, rentLocations });
  } catch {
    return NextResponse.json({ buyLocations: [], rentLocations: [] });
  }
}
