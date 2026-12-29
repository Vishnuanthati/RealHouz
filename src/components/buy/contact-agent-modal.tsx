'use client';

import { BadgeCheck, CheckCircle2, Loader2, MapPin, PhoneCall, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { AssignedPropertyAgent } from '@/lib/agents/property-agent';
import { useSiteShell } from '@/components/site-shell';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const INDIAN_MOBILE_RE = /^(?:\+91[\s-]?)?[6-9]\d{9}$/;

export default function ContactAgentModal({
  open,
  onClose,
  propertyId,
  propertyTitle,
  propertyLocation,
  propertyPriceLabel,
  agent,
}: {
  open: boolean;
  onClose: () => void;
  propertyId: string;
  propertyTitle: string;
  propertyLocation: string;
  propertyPriceLabel: string;
  agent: AssignedPropertyAgent | null;
}) {
  const { user } = useSiteShell();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [mobile, setMobile] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (open) {
      setError('');
      setSubmitted(false);
      if (user) {
        setFullName((prev) => prev || user.name || '');
        setEmail((prev) => prev || user.email || '');
      }
    }
  }, [open, user]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const initials = (agent?.name || 'RH')
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0])
    .join('')
    .toUpperCase();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');

    const cleanName = fullName.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanMobile = mobile.trim();

    if (cleanName.length < 2) {
      setError('Please enter your full name.');
      return;
    }
    if (!EMAIL_RE.test(cleanEmail)) {
      setError('Please enter a valid email address.');
      return;
    }
    if (!INDIAN_MOBILE_RE.test(cleanMobile)) {
      setError('Please enter a valid 10-digit Indian mobile number.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch(`/api/properties/${encodeURIComponent(propertyId)}/request-call`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: cleanName,
          email: cleanEmail,
          mobile: cleanMobile,
        }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(json.error || 'Unable to submit callback request. Please try again.');
      }
      setSubmitted(true);
    } catch (err) {
      setError((err as Error).message || 'Request failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="rh-request-call-heading"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#1C1710]/60 p-4 backdrop-blur-xs"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-[#E6DEC8] bg-white shadow-[0_24px_64px_rgba(28,23,16,0.28)]">
        <div className="h-1.5 w-full bg-gradient-to-r from-[#926C15] via-[#DBB42C] to-[#926C15]" />

        <div className="p-6">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2
                id="rh-request-call-heading"
                className="!mb-1 font-serif text-xl font-normal text-[#1C1710]"
              >
                Request a Call from Agent
              </h2>
              <p className="!mb-0 text-xs leading-relaxed text-[#6B5E48]">
                Interested in this property? Submit your details and our associated agent will get
                in touch with you.
              </p>
            </div>
            <button
              type="button"
              aria-label="Close modal"
              onClick={onClose}
              className="rounded-full p-1.5 text-[#6B5E48] transition hover:bg-[#FAF7EF] hover:text-[#1C1710]"
            >
              <X size={18} />
            </button>
          </div>

          {/* Assigned Agent & Property Summary Strip */}
          <div className="mt-4 flex items-center gap-3 rounded-xl border border-[#E6DEC8] bg-[#FBFAF7] p-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-full border border-[#DBCBA3] bg-[#F5EFDF] font-serif text-sm font-semibold text-[#76550F]">
              {agent?.hasPhoto ? (
                <img
                  src={`/api/agents/${agent.id}/photo`}
                  alt={agent.name}
                  className="h-full w-full object-cover"
                />
              ) : (
                initials
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5">
                <strong className="truncate text-xs font-bold text-[#1C1710]">
                  {agent?.name || 'Assigned RealHouz Partner'}
                </strong>
                {agent?.verified && (
                  <span className="inline-flex items-center gap-0.5 rounded-full bg-[#FAF7EF] px-2 py-0.5 text-[10px] font-bold text-[#926C15]">
                    <BadgeCheck size={11} /> Verified
                  </span>
                )}
              </div>
              <p className="!mb-0 truncate text-[11px] text-[#6B5E48]">
                {propertyTitle} · {propertyPriceLabel}
              </p>
              <p className="!mb-0 flex items-center gap-1 truncate text-[11px] text-[#6B5E48]">
                <MapPin size={10} className="shrink-0 text-[#926C15]" />
                {propertyLocation}
              </p>
            </div>
          </div>

          {submitted ? (
            <div role="status" className="mt-5 space-y-4 rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-center">
              <CheckCircle2 size={32} className="mx-auto text-emerald-700" />
              <div>
                <strong className="block text-sm font-bold text-[#1C1710]">
                  Callback Request Submitted!
                </strong>
                <p className="!mb-0 mt-1 text-xs leading-relaxed text-[#4F4535]">
                  Your request for <strong>{propertyTitle}</strong> has been saved and sent to{' '}
                  <strong>{agent?.name || 'the assigned agent'}</strong>. They will reach out to you
                  shortly.
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-full rounded-xl bg-[#926C15] py-2.5 text-xs font-bold text-white transition hover:bg-[#76550F]"
              >
                Done
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="mt-4 space-y-3.5">
              <label className="block text-xs font-semibold text-[#1C1710]">
                Full Name <span className="text-[#926C15]">*</span>
                <input
                  type="text"
                  required
                  autoComplete="name"
                  placeholder="Enter your full name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border border-[#E6DEC8] bg-white px-3.5 text-xs font-medium text-[#1C1710] outline-none transition focus:border-[#926C15]"
                />
              </label>

              <label className="block text-xs font-semibold text-[#1C1710]">
                Email Address <span className="text-[#926C15]">*</span>
                <input
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border border-[#E6DEC8] bg-white px-3.5 text-xs font-medium text-[#1C1710] outline-none transition focus:border-[#926C15]"
                />
              </label>

              <label className="block text-xs font-semibold text-[#1C1710]">
                Mobile Number <span className="text-[#926C15]">*</span>
                <input
                  type="tel"
                  required
                  autoComplete="tel"
                  placeholder="+91 98765 43210"
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  className="mt-1 h-10 w-full rounded-xl border border-[#E6DEC8] bg-white px-3.5 text-xs font-medium text-[#1C1710] outline-none transition focus:border-[#926C15]"
                />
              </label>

              {error && (
                <p
                  role="alert"
                  className="!mb-0 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-800"
                >
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={submitting || Boolean(agent?.demo)}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#926C15] px-4 text-xs font-bold text-white shadow-sm transition hover:bg-[#76550F] disabled:opacity-55"
              >
                {submitting ? (
                  <>
                    <Loader2 size={15} className="animate-spin" />
                    <span>Submitting Request…</span>
                  </>
                ) : (
                  <>
                    <PhoneCall size={15} />
                    <span>Request a Call</span>
                  </>
                )}
              </button>

              {agent?.demo && (
                <p className="!mb-0 text-center text-[11px] text-[#6B5E48]">
                  Demonstration agent assigned — approve a real partner agent to accept live call
                  requests.
                </p>
              )}
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
