'use client';

import { ArrowRight, Loader2, Search, SlidersHorizontal, X } from 'lucide-react';
import CostInput from './cost-input';

export default function BuySearchBar({
  kind,
  search,
  onSearchChange,
  budget,
  onBudgetChange,
  onSearchSubmit,
  searching,
  price,
  onPriceChange,
  area,
  onAreaChange,
  facing,
  onFacingChange,
  status,
  onStatusChange,
  construction,
  onConstructionChange,
  onReset,
}: {
  kind: 'plot' | 'villa';
  search: string;
  onSearchChange: (v: string) => void;
  budget: number;
  onBudgetChange: (v: number) => void;
  onSearchSubmit: () => void;
  searching: boolean;
  price: number;
  onPriceChange: (v: number) => void;
  area: number;
  onAreaChange: (v: number) => void;
  facing: string;
  onFacingChange: (v: string) => void;
  status: string;
  onStatusChange: (v: string) => void;
  construction: string;
  onConstructionChange: (v: string) => void;
  onReset: () => void;
}) {
  return (
    <div className="space-y-4">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSearchSubmit();
        }}
        className="flex flex-col gap-2.5 rounded-2xl border border-[#E6DEC8] bg-white p-2.5 shadow-sm md:flex-row md:items-center"
      >
        <div className="relative flex min-w-0 flex-[1.4] items-center rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 transition focus-within:border-[#926C15] focus-within:ring-2 focus-within:ring-[#926C15]/15">
          <Search size={18} className="mr-2.5 shrink-0 text-[#6B5E48]" aria-hidden="true" />
          <input
            type="text"
            aria-label="Search properties"
            placeholder="Search district, locality, project name or address"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            className="w-full min-w-0 bg-transparent text-sm text-[#1C1710] placeholder:text-[#6B5E48]/75 focus:outline-none"
          />
          {search && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              aria-label="Clear location search"
              className="ml-1.5 rounded-full p-1 text-[#6B5E48] transition hover:bg-[#E6DEC8]/40 hover:text-[#1C1710]"
            >
              <X size={14} />
            </button>
          )}
        </div>

        <div className="min-w-0 flex-1">
          <CostInput
            value={budget}
            onChange={onBudgetChange}
            onSubmit={onSearchSubmit}
            placeholder="Enter your budget (₹)"
          />
        </div>

        <button
          type="submit"
          disabled={searching}
          className="button primary shrink-0 !rounded-xl !px-6"
        >
          {searching ? (
            <>
              <Loader2 size={16} className="animate-spin" /> Searching…
            </>
          ) : (
            <>
              Search <ArrowRight size={16} />
            </>
          )}
        </button>
      </form>

      <div className="filters">
        <SlidersHorizontal size={17} />
        <select aria-label="Maximum price" value={price} onChange={(e) => onPriceChange(+e.target.value)}>
          <option value={0}>Any price</option>
          <option value={5000000}>Under ₹50 L</option>
          <option value={10000000}>Under ₹1 Cr</option>
          <option value={20000000}>Under ₹2 Cr</option>
          <option value={50000000}>Under ₹5 Cr</option>
        </select>
        <select aria-label="Minimum area" value={area} onChange={(e) => onAreaChange(+e.target.value)}>
          <option value={0}>Any area</option>
          <option value={1500}>1,500+ sq ft</option>
          <option value={2000}>2,000+ sq ft</option>
          <option value={2500}>2,500+ sq ft</option>
          <option value={3500}>3,500+ sq ft</option>
        </select>
        <select aria-label="Facing" value={facing} onChange={(e) => onFacingChange(e.target.value)}>
          {['All', 'North', 'East', 'South', 'West', 'North-East', 'North-West', 'South-East', 'South-West'].map(
            (v) => (
              <option key={v} value={v}>
                {v === 'All' ? 'Any facing' : `${v} facing`}
              </option>
            ),
          )}
        </select>
        <select aria-label="Availability" value={status} onChange={(e) => onStatusChange(e.target.value)}>
          {['All', 'Available', 'Reserved', 'Sold'].map((v) => (
            <option key={v} value={v}>
              {v === 'All' ? 'Any availability' : v}
            </option>
          ))}
        </select>
        {kind === 'villa' && (
          <select
            aria-label="Construction status"
            value={construction}
            onChange={(e) => onConstructionChange(e.target.value)}
          >
            {['All', 'Ready', 'Under construction', 'Upcoming'].map((v) => (
              <option key={v} value={v}>
                {v === 'All' ? 'Any construction status' : v}
              </option>
            ))}
          </select>
        )}
        <button type="button" className="text-button" onClick={onReset}>
          Reset
        </button>
      </div>
    </div>
  );
}
