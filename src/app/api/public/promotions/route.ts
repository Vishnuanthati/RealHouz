import { loadDiscoverCatalog } from '@/lib/discover-server';
import { getPropertyExtrasMap } from '@/lib/seller-ecosystem-store';
import { hydrateSharedFiles } from '@/lib/cloud-store';
import { promotionFor } from '@/lib/agents/promotions';
export const dynamic = 'force-dynamic';
export async function GET() {
  await hydrateSharedFiles([
    'property-discounts.json',
    'admin-properties.json',
    'seller-property-extras.json',
    'seller-registrations.json',
    'admin-property-overrides.json',
  ]);
  const { items } = await loadDiscoverCatalog();
  const extras = getPropertyExtrasMap();
  const promotions = items.flatMap((p) => {
    const offer = promotionFor(p, extras[p.id]?.modificationHistory);
    return offer ? [offer] : [];
  });
  return Response.json(promotions, { headers: { 'Cache-Control': 'no-store' } });
}
