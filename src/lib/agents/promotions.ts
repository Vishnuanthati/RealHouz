import type { DiscoverProperty } from '@/lib/discover-types';
import type { PropertyModificationEntry } from '@/lib/seller-ecosystem-store';
export type Promotion = {
  id: string;
  name: string;
  location: string;
  image: string;
  kind: string;
  price: number;
  before: number | null;
  percent: number | null;
  badge: string;
};
export function promotionFor(
  p: DiscoverProperty,
  history: PropertyModificationEntry[] = [],
  now = Date.now(),
): Promotion | null {
  if (
    p.sample ||
    !['plot', 'villa'].includes(p.kind) ||
    p.status !== 'Available' ||
    p.purpose !== 'Buy' ||
    !p.image ||
    !(p.price > 0)
  )
    return null;
  const recent = (date?: string) =>
    !!date && Date.parse(date) <= now && Date.parse(date) >= now - 30 * 86400000;
  const offer = p.activeDiscount;
  const change = history.find(
    (h) => h.field === 'Price' && ['Applied Immediately', 'Approved'].includes(h.approvalStatus),
  );
  const savedPrice = (s: string) => Number(s.replace(/[₹,\s]/g, ''));
  let before: number | null = null;
  let badge = '';
  if (
    offer &&
    p.price === offer.discountedPrice &&
    offer.originalPrice > p.price &&
    Date.parse(offer.endDateTime) > now
  ) {
    before = offer.originalPrice;
    badge =
      offer.discountType === 'Price Crash'
        ? 'Price Crash'
        : /\bexclusive\b/i.test(offer.title)
          ? 'Exclusive Offer'
          : 'Discount';
  } else if (
    change &&
    recent(change.modifiedAt) &&
    savedPrice(change.updatedValue) === p.price &&
    savedPrice(change.previousValue) > p.price
  ) {
    before = savedPrice(change.previousValue);
    badge = 'Price Crash';
  } else if (
    offer &&
    p.price === offer.discountedPrice &&
    /\bexclusive\b/i.test(offer.title) &&
    Date.parse(offer.endDateTime) > now
  )
    badge = 'Exclusive Offer';
  else if (recent(p.listedAt)) badge = 'Newly Added';
  if (!badge) return null;
  return {
    id: p.id,
    name: p.name,
    location: [p.locality, p.district].filter(Boolean).join(', '),
    image: p.image,
    kind: p.kind,
    price: p.price,
    before,
    percent: before ? Math.floor((((before - p.price) * 100) / before) * 10) / 10 : null,
    badge,
  };
}
