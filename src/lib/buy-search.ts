import type { Listing } from './data';
import { normalizeBaseListing, type DiscoverInputLike } from './discover-engine';
import type { DiscoverProperty } from './discover-types';

export interface BuySearchFilters {
  kind: 'plot' | 'villa';
  query: string;
  budget: number; // 0 means no manual budget entered
  maxPrice: number;
  minArea: number;
  facing: string;
  status: string;
  construction: string;
}

export interface BuySearchResult {
  items: Listing[];
  exactMatchesCount: number;
  usedNearestFallback: boolean;
  notice: string | null;
}

/**
 * Formats a numeric rupee amount using Indian numbering (e.g. 3500000 -> "35,00,000").
 */
export function formatIndianDigits(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) return '';
  return new Intl.NumberFormat('en-IN', {
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

export function formatIndianCurrency(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) return '₹0';
  return `₹${formatIndianDigits(amount)}`;
}

export function parseBudgetInput(raw: string): number {
  const digits = raw.replace(/[^\d]/g, '');
  if (!digits) return 0;
  const num = Number(digits);
  return Number.isFinite(num) && num > 0 ? num : 0;
}

function matchesLocationAndFilters(
  l: Listing,
  filters: BuySearchFilters,
  normalized?: DiscoverProperty,
): boolean {
  if (l.kind !== filters.kind) return false;

  const q = filters.query.trim().toLowerCase();
  if (q) {
    const searchable = [
      l.name,
      l.district,
      l.locality,
      l.description,
      l.roadConnectivity ?? '',
      l.nearbyFacilities ?? '',
      normalized?.legalDocumentation ?? '',
    ]
      .join(' ')
      .toLowerCase();
    const tokens = q
      .split(/[\s,]+/)
      .map((t) => t.trim())
      .filter(Boolean);
    const matchesAllTokens = tokens.every((tok) => searchable.includes(tok));
    if (!matchesAllTokens) return false;
  }

  if (filters.facing !== 'All' && l.facing !== filters.facing) return false;
  if (filters.status !== 'All' && l.status !== filters.status) return false;
  if (filters.maxPrice > 0 && l.price > filters.maxPrice) return false;
  if (filters.minArea > 0 && l.area < filters.minArea) return false;
  if (
    filters.kind === 'villa' &&
    filters.construction !== 'All' &&
    !String(l.construction || '')
      .toLowerCase()
      .includes(filters.construction.toLowerCase())
  ) {
    return false;
  }

  return true;
}

/**
 * Executes Buy page property search with exact-price priority and dynamic
 * nearest-budget fallback when no exact match exists.
 */
export function filterAndRankBuyListings(
  data: Listing[],
  filters: BuySearchFilters,
): BuySearchResult {
  const baseMatched = data.filter((l) => {
    const norm = normalizeBaseListing(l as unknown as DiscoverInputLike);
    return matchesLocationAndFilters(l, filters, norm);
  });

  const budget = Math.round(filters.budget || 0);
  if (budget <= 0 || baseMatched.length === 0) {
    return {
      items: baseMatched,
      exactMatchesCount: 0,
      usedNearestFallback: false,
      notice: null,
    };
  }

  const exactMatches = baseMatched.filter((l) => Math.round(l.price) === budget);
  if (exactMatches.length > 0) {
    const remainingClose = baseMatched
      .filter((l) => Math.round(l.price) !== budget)
      .sort((a, b) => Math.abs(a.price - budget) - Math.abs(b.price - budget));
    return {
      items: [...exactMatches, ...remainingClose],
      exactMatchesCount: exactMatches.length,
      usedNearestFallback: false,
      notice: null,
    };
  }

  // Dynamic nearby price range derived from available prices and entered budget
  const diffs = baseMatched
    .map((l) => ({
      item: l,
      diff: Math.abs(l.price - budget),
      ratio: Math.abs(l.price - budget) / Math.max(1, budget),
    }))
    .sort((a, b) => a.diff - b.diff);

  const closestRatio = diffs[0].ratio;
  // Reasonable dynamic threshold: within ±35% of budget, or if closest cluster is slightly wider (<= 55%),
  // keep items close to that minimum spread so we never show completely unrelated prices (e.g. ₹1.5 Cr for ₹20,000).
  const maxAllowedRatio = closestRatio <= 0.35 ? 0.35 : closestRatio <= 0.55 ? closestRatio + 0.15 : 0;

  if (maxAllowedRatio === 0) {
    return {
      items: [],
      exactMatchesCount: 0,
      usedNearestFallback: false,
      notice: null,
    };
  }

  const nearbyMatches = diffs
    .filter((entry) => entry.ratio <= maxAllowedRatio)
    .map((entry) => entry.item);

  return {
    items: nearbyMatches,
    exactMatchesCount: 0,
    usedNearestFallback: nearbyMatches.length > 0,
    notice:
      nearbyMatches.length > 0
        ? 'No exact matches found. Showing properties within your nearest available budget range.'
        : null,
  };
}
