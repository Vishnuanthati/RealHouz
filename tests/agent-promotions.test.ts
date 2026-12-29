import { describe, it, expect } from 'vitest';
import { normalizeBaseListing } from '@/lib/discover-engine';
import { promotionFor } from '@/lib/agents/promotions';
import { applicationSchema } from '@/lib/agents/shared';

const listing = normalizeBaseListing({
  id: 'test',
  name: 'Plot',
  locality: 'Kokapet',
  district: 'Hyderabad',
  kind: 'plot',
  purpose: 'Buy',
  status: 'Available',
  area: 1800,
  width: 30,
  depth: 60,
  price: 1000000,
  sample: false,
  description: '',
  image: '/plot.jpg',
});
const now = Date.parse('2026-12-20T09:00:00Z');
describe('Homepage promotional eligibility', () => {
  it('requires an actual offer, price change or listing date on an available plot or villa', () => {
    expect(promotionFor(listing, [], now)).toBeNull();
    const recent = { ...listing, listedAt: '2026-12-19' };
    expect(promotionFor(recent, [], now)).toMatchObject({
      badge: 'Newly Added',
      before: null,
      percent: null,
    });
    for (const override of [
      { sample: true },
      { kind: 'apartment' as const },
      { purpose: 'Rent' as const },
      { status: 'Sold' as const },
      { listedAt: '2026-12-21' },
      { listedAt: '2026-11-01' },
    ])
      expect(promotionFor({ ...recent, ...override }, [], now)).toBeNull();
  });
  it('requires a matching current price and calculates savings from the actual prices', () => {
    const discount = {
      id: 'deal',
      title: 'Exclusive villa offer',
      discountType: 'Limited-Time Offer',
      originalPrice: 1250000,
      discountedPrice: 1000000,
      discountPercentage: 90,
      totalSavings: 250000,
      endDateTime: '2026-12-31',
    };
    expect(promotionFor({ ...listing, activeDiscount: discount }, [], now)).toMatchObject({
      badge: 'Exclusive Offer',
      percent: 20,
    });
    expect(
      promotionFor(
        { ...listing, activeDiscount: { ...discount, endDateTime: '2026-12-01' } },
        [],
        now,
      ),
    ).toBeNull();
    const reduction = {
      id: 'change',
      field: 'Price',
      previousValue: '₹12,50,000',
      updatedValue: '₹10,00,000',
      modifiedBy: 'seller',
      modifiedAt: '2026-12-18',
      approvalStatus: 'Applied Immediately' as const,
    };
    expect(promotionFor(listing, [reduction], now)).toMatchObject({
      badge: 'Price Crash',
      before: 1250000,
      percent: 20,
    });
    expect(promotionFor(listing, [{ ...reduction, updatedValue: '₹9,00,000' }], now)).toBeNull();
  });
});
describe('Partner application validation', () => {
  const valid = {
    name: 'Test applicant',
    email: 'A@example.test',
    mobile: '9123456789',
    password: 'Partner123',
    confirmPassword: 'Partner123',
    agent_type: 'Individual Broker',
    agency: '',
    experience: '4',
    city: 'Hyderabad',
    locations: 'Kokapet, Narsingi',
    languages: 'Telugu',
    biography: '',
    specializations: ['Villas'],
    rera_id: 'test-10',
    authority: 'Telangana',
    expiry: '',
    declaration: 'on',
    terms: 'on',
  };
  it('normalizes email and RERA ID and checks mandatory consent and professional details', () => {
    expect(applicationSchema.parse(valid)).toMatchObject({
      email: 'a@example.test',
      rera_id: 'TEST-10',
      locations: ['Kokapet', 'Narsingi'],
    });
    for (const override of [
      { terms: '' },
      { declaration: '' },
      { email: 'invalid' },
      { mobile: '123' },
      { confirmPassword: 'mismatch' },
      { agent_type: 'Agency' },
      { password: 'weak', confirmPassword: 'weak' },
      { specializations: [] },
      { rera_id: '' },
    ])
      expect(applicationSchema.safeParse({ ...valid, ...override }).success).toBe(false);
  });
});
