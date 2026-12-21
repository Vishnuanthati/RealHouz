'use client';

import { Check, Copy, Mail, MapPin, Phone, ShieldCheck, X } from 'lucide-react';
import { useState } from 'react';
import type { PropertyOwnerContact } from '@/app/api/properties/[id]/route';

export default function ContactOwnerModal({
  open,
  onClose,
  owner,
  propertyTitle,
  propertyLocation,
  onCopySuccess,
}: {
  open: boolean;
  onClose: () => void;
  owner: PropertyOwnerContact;
  propertyTitle: string;
  propertyLocation: string;
  onCopySuccess?: (msg: string) => void;
}) {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const handleCopy = async () => {
    if (!owner.phone) return;
    try {
      await navigator.clipboard.writeText(owner.phone);
      setCopied(true);
      onCopySuccess?.('Owner phone number copied to clipboard.');
      setTimeout(() => setCopied(false), 2500);
    } catch {
      onCopySuccess?.('Copy failed — please copy the number manually.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Contact Property Owner"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md rounded-2xl border border-[#E6DEC8] bg-white p-6 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close contact owner modal"
          className="absolute right-4 top-4 rounded-full p-1.5 text-[#6B5E48] transition hover:bg-[#FAF7EF] hover:text-[#1C1710]"
        >
          <X size={18} />
        </button>

        <div className="flex items-center gap-3.5">
          <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#926C15] text-lg font-bold text-white shadow-sm">
            {owner.avatarText}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <h3 className="!mb-0 truncate text-base font-bold text-[#1C1710]">{owner.name}</h3>
              {owner.verified && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#E0F2E9] px-2 py-0.5 text-[10px] font-bold text-[#15803D]">
                  <ShieldCheck size={11} /> Verified
                </span>
              )}
            </div>
            <span className="mt-0.5 block text-xs font-semibold text-[#926C15]">
              {owner.ownerType}
            </span>
          </div>
        </div>

        <div className="mt-4 rounded-xl border border-[#E6DEC8] bg-[#FAF7EF]/60 p-3.5 text-xs">
          <strong className="block text-sm font-bold text-[#1C1710]">{propertyTitle}</strong>
          <span className="mt-1 flex items-center gap-1 text-[#6B5E48]">
            <MapPin size={12} className="shrink-0 text-[#926C15]" />
            {propertyLocation}
          </span>
        </div>

        <div className="mt-4 space-y-2.5">
          <div className="flex items-center justify-between rounded-xl border border-[#E6DEC8] px-3.5 py-2.5">
            <div>
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#6B5E48]">
                Registered Phone
              </span>
              <strong className="text-sm font-bold text-[#1C1710]">
                {owner.phone || 'Not provided by seller'}
              </strong>
            </div>
            {owner.phone && (
              <button
                type="button"
                onClick={() => void handleCopy()}
                className="inline-flex items-center gap-1 rounded-lg border border-[#E6DEC8] px-2.5 py-1.5 text-xs font-semibold text-[#1C1710] transition hover:border-[#926C15]"
              >
                {copied ? <Check size={13} className="text-[#15803D]" /> : <Copy size={13} />}
                {copied ? 'Copied' : 'Copy'}
              </button>
            )}
          </div>

          {owner.email && (
            <div className="flex items-center justify-between rounded-xl border border-[#E6DEC8] px-3.5 py-2.5">
              <div className="min-w-0">
                <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#6B5E48]">
                  Email Address
                </span>
                <strong className="block truncate text-xs font-bold text-[#1C1710]">
                  {owner.email}
                </strong>
              </div>
              <a
                href={`mailto:${owner.email}?subject=${encodeURIComponent(`Enquiry: ${propertyTitle}`)}`}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#E6DEC8] px-2.5 py-1.5 text-xs font-semibold text-[#926C15] transition hover:border-[#926C15]"
              >
                <Mail size={13} /> Email
              </a>
            </div>
          )}
        </div>

        {owner.isSample && (
          <p className="!mb-0 mt-3 text-[11px] text-[#6B5E48]">
            Sample listing desk contact shown. Live verified seller details appear automatically for published seller listings.
          </p>
        )}

        <div className="mt-5 flex flex-wrap gap-2.5">
          {owner.phone && (
            <a
              href={`tel:${owner.phone.replace(/\s+/g, '')}`}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-[#926C15] px-4 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#76550F]"
            >
              <Phone size={14} /> Call Owner
            </a>
          )}
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#E6DEC8] px-4 py-2.5 text-xs font-semibold text-[#6B5E48] transition hover:border-[#926C15] hover:text-[#1C1710]"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
