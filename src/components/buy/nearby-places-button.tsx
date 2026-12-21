'use client';

import { MapPin } from 'lucide-react';

export default function NearbyPlacesButton({
  kind,
  active,
  onClick,
}: {
  kind: 'plot' | 'villa';
  active?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
        active
          ? 'bg-[#76550F] text-white ring-2 ring-[#926C15]/30'
          : 'bg-[#926C15] text-white hover:bg-[#DBB42C] hover:text-[#1C1710]'
      }`}
    >
      <MapPin size={14} />
      <span>Nearby Places</span>
    </button>
  );
}
