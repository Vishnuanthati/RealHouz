import { describe, expect, test } from 'vitest';
import {
  filterAndRankBuyListings,
  formatIndianCurrency,
  formatIndianDigits,
  parseBudgetInput,
} from '@/lib/buy-search';
import type { Listing } from '@/lib/data';

const mockListings: Listing[] = [
  {
    id: 'p1',
    name: 'Plot A · Maheshwaram Enclave',
    locality: 'Maheshwaram',
    district: 'Rangareddy',
    kind: 'plot',
    status: 'Available',
    price: 3500000,
    area: 1800,
    width: 30,
    depth: 60,
    facing: 'North',
    image: '/images/properties/plot-corner.jpg',
    description: 'Clear residential plot in Maheshwaram, Hyderabad.',
    sample: true,
  },
  {
    id: 'p2',
    name: 'Plot B · Maheshwaram Greens',
    locality: 'Maheshwaram',
    district: 'Rangareddy',
    kind: 'plot',
    status: 'Available',
    price: 3800000,
    area: 2000,
    width: 40,
    depth: 50,
    facing: 'East',
    image: '/images/properties/plot-corner.jpg',
    description: 'East facing plot near ORR.',
    sample: true,
  },
  {
    id: 'p3',
    name: 'Plot C · Kokapet Ridge',
    locality: 'Kokapet',
    district: 'Rangareddy',
    kind: 'plot',
    status: 'Available',
    price: 4200000,
    area: 2200,
    width: 40,
    depth: 55,
    facing: 'South',
    image: '/images/properties/plot-corner.jpg',
    description: 'Kokapet residential plot.',
    sample: true,
  },
  {
    id: 'v1',
    name: 'Villa D · Kompally',
    locality: 'Kompally',
    district: 'Medchal-Malkajgiri',
    kind: 'villa',
    status: 'Available',
    price: 5500000,
    area: 2600,
    width: 40,
    depth: 65,
    facing: 'North',
    construction: 'Ready',
    bedrooms: 3,
    image: '/images/properties/courtyard-villa.jpg',
    description: 'Ready villa in Kompally.',
    sample: true,
  },
];

describe('Buy Page Manual Budget Search & Indian Currency Formatting', () => {
  test('formats Indian currency and parses numeric input cleanly', () => {
    expect(formatIndianDigits(3500000)).toBe('35,00,000');
    expect(formatIndianCurrency(200000)).toBe('₹2,00,000');
    expect(formatIndianCurrency(10000000)).toBe('₹1,00,00,000');
    expect(parseBudgetInput('₹35,00,000')).toBe(3500000);
    expect(parseBudgetInput('')).toBe(0);
  });

  test('prioritizes exact budget matches first', () => {
    const res = filterAndRankBuyListings(mockListings, {
      kind: 'plot',
      query: '',
      budget: 3500000,
      maxPrice: 0,
      minArea: 0,
      facing: 'All',
      status: 'All',
      construction: 'All',
    });
    expect(res.exactMatchesCount).toBe(1);
    expect(res.usedNearestFallback).toBe(false);
    expect(res.notice).toBeNull();
    expect(res.items[0].id).toBe('p1');
  });

  test('falls back to nearest budget matches with notice when no exact match exists', () => {
    const res = filterAndRankBuyListings(mockListings, {
      kind: 'plot',
      query: '',
      budget: 3600000,
      maxPrice: 0,
      minArea: 0,
      facing: 'All',
      status: 'All',
      construction: 'All',
    });
    expect(res.exactMatchesCount).toBe(0);
    expect(res.usedNearestFallback).toBe(true);
    expect(res.notice).toBe(
      'No exact matches found. Showing properties within your nearest available budget range.',
    );
    expect(res.items.map((i) => i.id)).toEqual(['p1', 'p2', 'p3']);
  });

  test('returns empty when budget is completely unrelated to available property prices', () => {
    const res = filterAndRankBuyListings(mockListings, {
      kind: 'plot',
      query: '',
      budget: 20000,
      maxPrice: 0,
      minArea: 0,
      facing: 'All',
      status: 'All',
      construction: 'All',
    });
    expect(res.items).toHaveLength(0);
    expect(res.usedNearestFallback).toBe(false);
  });

  test('combines location search with budget matching', () => {
    const res = filterAndRankBuyListings(mockListings, {
      kind: 'plot',
      query: 'Maheshwaram',
      budget: 3700000,
      maxPrice: 0,
      minArea: 0,
      facing: 'All',
      status: 'All',
      construction: 'All',
    });
    expect(res.items.map((i) => i.id)).toEqual(['p2', 'p1']);
  });
});
