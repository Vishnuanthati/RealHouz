'use client';

import { IndianRupee, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { formatIndianDigits, parseBudgetInput } from '@/lib/buy-search';

export default function CostInput({
  value,
  onChange,
  onSubmit,
  placeholder = 'Enter your budget (₹)',
}: {
  value: number;
  onChange: (amount: number) => void;
  onSubmit?: () => void;
  placeholder?: string;
}) {
  const [display, setDisplay] = useState(() => (value > 0 ? formatIndianDigits(value) : ''));

  useEffect(() => {
    setDisplay(value > 0 ? formatIndianDigits(value) : '');
  }, [value]);

  const handleChange = (raw: string) => {
    const parsed = parseBudgetInput(raw);
    onChange(parsed);
    setDisplay(parsed > 0 ? formatIndianDigits(parsed) : '');
  };

  return (
    <div className="relative flex min-w-0 flex-1 items-center rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 transition focus-within:border-[#926C15] focus-within:ring-2 focus-within:ring-[#926C15]/15">
      <IndianRupee size={16} className="mr-2 shrink-0 text-[#926C15]" aria-hidden="true" />
      <input
        type="text"
        inputMode="numeric"
        aria-label="Property budget in INR"
        placeholder={placeholder}
        value={display}
        onChange={(e) => handleChange(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            onSubmit?.();
          }
        }}
        className="w-full min-w-0 bg-transparent text-sm font-medium text-[#1C1710] placeholder:text-[#6B5E48]/75 focus:outline-none"
      />
      {display && (
        <button
          type="button"
          onClick={() => {
            onChange(0);
            setDisplay('');
          }}
          aria-label="Clear budget"
          className="ml-1.5 rounded-full p-1 text-[#6B5E48] transition hover:bg-[#E6DEC8]/40 hover:text-[#1C1710]"
        >
          <X size={14} />
        </button>
      )}
    </div>
  );
}
