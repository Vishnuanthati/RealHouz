'use client';

import {
  ArrowLeft,
  Calendar,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Copy,
  FileText,
  IndianRupee,
  Loader2,
  MapPin,
  Phone,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { PropertyDetailsPayload } from '@/app/api/properties/[id]/route';
import { formatIndianCurrency } from '@/lib/buy-search';
import { useSiteShell } from '@/components/site-shell';
import ContactOwnerModal from './contact-owner-modal';
import NearbyPlacesButton from './nearby-places-button';
import NearbyPlacesMap from './nearby-places-map';
import NearbyPlacesSection from './nearby-places-section';
import PropertyHighlights from './property-highlights';
import PropertyMediaGallery from './property-media-gallery';
import PropertySpecifications from './property-specifications';

function ExpandableCard({
  title,
  defaultOpen = true,
  children,
}: {
  title: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <section className="rounded-2xl border border-[#E6DEC8] bg-white shadow-xs">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 px-5 py-4 text-left"
      >
        <h2 className="!mb-0 text-base font-bold text-[#1C1710] sm:text-lg">{title}</h2>
        {open ? (
          <ChevronUp size={18} className="shrink-0 text-[#6B5E48]" />
        ) : (
          <ChevronDown size={18} className="shrink-0 text-[#6B5E48]" />
        )}
      </button>
      {open && <div className="border-t border-[#E6DEC8]/75 px-5 py-4">{children}</div>}
    </section>
  );
}

export default function PropertyDetailsPage({ propertyId }: { propertyId: string }) {
  const { tell } = useSiteShell();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [details, setDetails] = useState<PropertyDetailsPayload | null>(null);
  const [showNearby, setShowNearby] = useState(false);
  const [contactOpen, setContactOpen] = useState(false);
  const [numberRevealed, setNumberRevealed] = useState(false);
  const [copiedInline, setCopiedInline] = useState(false);
  const [actionModal, setActionModal] = useState<'visit' | 'offer' | 'booking' | null>(null);
  const [actName, setActName] = useState('');
  const [actEmail, setActEmail] = useState('');
  const [actPhone, setActPhone] = useState('');
  const [actValue, setActValue] = useState('');
  const [actDate, setActDate] = useState('');
  const [actNotes, setActNotes] = useState('');
  const [actBusy, setActBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    fetch(`/api/properties/${encodeURIComponent(propertyId)}`, { cache: 'no-store' })
      .then(async (res) => {
        const json = (await res.json()) as PropertyDetailsPayload & { error?: string };
        if (!res.ok) throw new Error(json.error || 'Unable to load property details.');
        return json;
      })
      .then((data) => {
        if (!cancelled) setDetails(data);
      })
      .catch((err: Error) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [propertyId]);

  const handleToggleNearby = () => {
    setShowNearby((prev) => {
      const next = !prev;
      if (next) {
        setTimeout(() => {
          document
            .getElementById('nearby-places-section')
            ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 80);
      }
      return next;
    });
  };

  const handleInlineCopy = async (phone: string) => {
    try {
      await navigator.clipboard.writeText(phone);
      setCopiedInline(true);
      tell('Owner phone number copied to clipboard.');
      setTimeout(() => setCopiedInline(false), 2500);
    } catch {
      tell('Copy failed — please copy the number manually.');
    }
  };

  if (loading) {
    return (
      <div className="mx-auto flex min-h-[60vh] max-w-7xl items-center justify-center px-4 py-16">
        <div className="flex items-center gap-3 text-sm font-semibold text-[#6B5E48]">
          <Loader2 size={20} className="animate-spin text-[#926C15]" />
          <span>Loading property details…</span>
        </div>
      </div>
    );
  }

  if (error || !details) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold text-[#1C1710]">Property not found</h1>
        <p className="mt-2 text-sm text-[#6B5E48]">
          {error || 'This property listing could not be retrieved.'}
        </p>
        <Link href="/plots" className="button primary mt-5 inline-flex">
          <ArrowLeft size={16} /> Back to Buy
        </Link>
      </div>
    );
  }

  const { property, photos, videos, owner, postedDate, fullAddress, pricePerSqYd, pricePerSqFt, emiMonthlyInr, priceTrend } =
    details;
  const isPlot = property.kind === 'plot';
  const backHref = isPlot ? '/plots' : '/villas';
  const categoryLabel = isPlot ? 'Plots' : 'Villas';

  return (
    <div className="mx-auto max-w-[1390px] space-y-6 px-4 py-6 sm:px-[5%] sm:py-8">
      {/* Top Bar: Back to Buy + Breadcrumbs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={backHref}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2 text-xs font-bold text-[#1C1710] shadow-xs transition hover:border-[#926C15] hover:text-[#926C15]"
        >
          <ArrowLeft size={15} /> Back to Buy
        </Link>

        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-xs text-[#6B5E48]">
          <Link href="/" className="font-medium hover:text-[#926C15]">
            Home
          </Link>
          <ChevronRight size={13} />
          <Link href="/plots" className="font-medium hover:text-[#926C15]">
            Buy
          </Link>
          <ChevronRight size={13} />
          <Link href={backHref} className="font-medium hover:text-[#926C15]">
            {categoryLabel}
          </Link>
          <ChevronRight size={13} />
          <span className="font-bold text-[#1C1710]">Property Details</span>
        </nav>
      </div>

      {/* PART 3: Two-Column Hero (Square Yards Reference) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,1fr)] lg:items-start">
        {/* LEFT COLUMN: Images & Videos */}
        <div className="min-w-0 rounded-2xl border border-[#E6DEC8] bg-white p-4 shadow-xs sm:p-5">
          <PropertyMediaGallery propertyName={property.name} photos={photos} videos={videos} />
        </div>

        {/* RIGHT COLUMN: Property Information + Nearby Places Button + Contact Owner / View Number */}
        <div className="min-w-0 space-y-5 rounded-2xl border border-[#E6DEC8] bg-white p-5 shadow-xs sm:p-6">
          {/* Header Row with Price + Top-Right Nearby Places Button */}
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-2xl font-extrabold tracking-tight text-[#1C1710] sm:text-3xl">
                  {formatIndianCurrency(property.price)}
                </span>
                <span className="rounded-full bg-[#FAF7EF] px-2.5 py-1 text-xs font-bold text-[#926C15]">
                  {isPlot
                    ? `${formatIndianCurrency(pricePerSqYd)} / sq yd`
                    : `${formatIndianCurrency(pricePerSqFt)} / sq ft`}
                </span>
              </div>
              <p className="!mb-0 mt-1 flex items-center gap-1 text-xs font-medium text-[#6B5E48]">
                <IndianRupee size={12} className="text-[#926C15]" />
                Est. EMI from <strong className="text-[#1C1710]">{formatIndianCurrency(emiMonthlyInr)}/mo</strong>
                <span>· {property.status}</span>
              </p>
            </div>

            <NearbyPlacesButton
              kind={isPlot ? 'plot' : 'villa'}
              active={showNearby}
              onClick={handleToggleNearby}
            />
          </div>

          {/* Title, Location, Address, Posted Date & RERA */}
          <div className="space-y-1.5 border-t border-[#E6DEC8]/75 pt-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-[#926C15]/12 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#926C15]">
                {property.kind}
              </span>
              {property.reraRegistered && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#E0F2E9] px-2.5 py-0.5 text-[10px] font-bold text-[#15803D]">
                  <ShieldCheck size={11} /> RERA Registered
                </span>
              )}
              {property.sample && (
                <span className="rounded-full border border-[#E6DEC8] px-2.5 py-0.5 text-[10px] font-semibold text-[#6B5E48]">
                  Sample Listing
                </span>
              )}
            </div>

            <h1 className="!mb-0 text-xl font-bold text-[#1C1710] sm:text-2xl">{property.name}</h1>
            {property.activeDiscount && (
              <div className="mt-2 rounded-xl border border-[#DBB42C]/50 bg-[#F5EFE0] p-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded bg-[#926C15] px-2 py-0.5 text-[10px] font-bold uppercase text-white">
                    {property.activeDiscount.discountType === 'Price Crash'
                      ? 'PRICE CRASH'
                      : `${property.activeDiscount.discountPercentage}% OFF`}
                  </span>
                  <span className="font-semibold text-[#926C15]">
                    Save {formatIndianCurrency(property.activeDiscount.totalSavings)}
                  </span>
                </div>
                <div className="mt-1.5 flex items-baseline gap-2">
                  <strong className="text-lg text-emerald-700">
                    {formatIndianCurrency(property.activeDiscount.discountedPrice)}
                  </strong>
                  <span className="text-[#6B5E48] line-through">
                    {formatIndianCurrency(property.activeDiscount.originalPrice)}
                  </span>
                </div>
                <p className="mt-0.5 text-[11px] text-[#4F4535]">
                  {property.activeDiscount.title} · Offer ends{' '}
                  {new Date(property.activeDiscount.endDateTime).toLocaleDateString()}
                </p>
              </div>
            )}
            <p className="!mb-0 flex items-center gap-1.5 text-sm font-semibold text-[#6B5E48]">
              <MapPin size={14} className="shrink-0 text-[#926C15]" />
              {property.locality}, {property.district}
            </p>
            <p className="!mb-0 text-xs text-[#6B5E48]">{fullAddress}</p>

            <div className="flex flex-wrap items-center gap-4 pt-1 text-[11px] text-[#6B5E48]">
              <span className="inline-flex items-center gap-1">
                <Calendar size={12} className="text-[#926C15]" /> Posted: {postedDate}
              </span>
              <span className="inline-flex items-center gap-1">
                <FileText size={12} className="text-[#926C15]" /> RERA:{' '}
                {property.reraRegistered ? 'Registered' : property.reraStatus || 'Not Applicable'}
              </span>
              <span className="inline-flex items-center gap-1">
                <TrendingUp size={12} className="text-[#15803D]" /> +{priceTrend.yoyChangePct}% YoY trend
              </span>
            </div>
          </div>

          {/* Plot or Villa Specifications */}
          <PropertySpecifications details={details} />

          {/* PART 5: Contact Owner & View Number Buttons */}
          <div className="space-y-3 border-t border-[#E6DEC8]/75 pt-4">
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setContactOpen(true)}
                className="inline-flex items-center justify-center gap-2 rounded-xl border-2 border-[#926C15] bg-white px-4 py-3 text-sm font-bold text-[#926C15] shadow-xs transition hover:bg-[#FAF7EF]"
              >
                <Phone size={16} />
                Contact Owner
              </button>

              <button
                type="button"
                onClick={() => setNumberRevealed((v) => !v)}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#926C15] px-4 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#76550F]"
              >
                <Phone size={16} />
                {numberRevealed ? 'Hide Number' : 'View Number'}
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setActionModal('visit')}
                className="rounded-xl border border-[#E6DEC8] bg-[#FBF8F1] px-3 py-2 text-xs font-semibold text-[#1C1710] hover:border-[#926C15]"
              >
                Schedule Visit
              </button>
              <button
                type="button"
                onClick={() => setActionModal('offer')}
                className="rounded-xl border border-[#E6DEC8] bg-[#FBF8F1] px-3 py-2 text-xs font-semibold text-[#1C1710] hover:border-[#926C15]"
              >
                Make an Offer
              </button>
              <button
                type="button"
                onClick={() => setActionModal('booking')}
                className="rounded-xl border border-[#E6DEC8] bg-[#FBF8F1] px-3 py-2 text-xs font-semibold text-[#926C15] hover:border-[#926C15]"
              >
                Book Property
              </button>
            </div>

            {numberRevealed && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E6DEC8] bg-[#FAF7EF] px-4 py-3 text-xs">
                <div>
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-[#926C15]">
                    {owner.name} · {owner.ownerType}
                  </span>
                  <strong className="text-sm font-extrabold text-[#1C1710]">
                    {owner.phone || 'Phone number not provided'}
                  </strong>
                </div>
                {owner.phone && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleInlineCopy(owner.phone!)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#E6DEC8] bg-white px-2.5 py-1.5 font-semibold text-[#926C15] transition hover:border-[#926C15]"
                    >
                      {copiedInline ? <Check size={13} /> : <Copy size={13} />}
                      {copiedInline ? 'Copied' : 'Copy'}
                    </button>
                    <a
                      href={`tel:${owner.phone.replace(/\s+/g, '')}`}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#926C15] px-3 py-1.5 font-bold text-white transition hover:bg-[#76550F]"
                    >
                      <Phone size={13} /> Call
                    </a>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* PART 6: Full-Width Key Highlights */}
      <PropertyHighlights details={details} />

      {/* PART 4: Nearby Places Section (revealed directly BELOW Key Highlights) */}
      {showNearby && (
        <NearbyPlacesSection
          propertyName={property.name}
          locality={property.locality}
          district={property.district}
          coordinates={property.coordinates}
          nearbyMeta={property.nearby}
        />
      )}

      {/* PART 7: Additional Property Sections */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <ExpandableCard title="Property Description">
          <p className="!mb-0 text-sm leading-relaxed text-[#6B5E48]">{property.description}</p>
          {property.interiorDesignNote && (
            <p className="!mb-0 mt-3 rounded-xl bg-[#FAF7EF] px-3.5 py-2.5 text-xs font-medium text-[#1C1710]">
              <Sparkles size={13} className="mr-1.5 inline text-[#926C15]" />
              {property.interiorDesignNote}
            </p>
          )}
        </ExpandableCard>

        <ExpandableCard title="Amenities">
          {property.amenities.length > 0 ? (
            <div className="flex flex-wrap gap-2">
              {property.amenities.map((amenity) => (
                <span
                  key={amenity}
                  className="rounded-xl border border-[#E6DEC8] bg-[#FAF7EF]/60 px-3 py-1.5 text-xs font-semibold text-[#1C1710]"
                >
                  {amenity}
                </span>
              ))}
            </div>
          ) : (
            <p className="!mb-0 text-sm text-[#6B5E48]">Standard residential amenities apply.</p>
          )}
        </ExpandableCard>

        <ExpandableCard title="Location Advantages">
          <div className="space-y-2 text-xs text-[#6B5E48]">
            {property.roadConnectivity && (
              <p className="!mb-0">
                <strong className="text-[#1C1710]">Road Connectivity:</strong> {property.roadConnectivity}
              </p>
            )}
            {property.nearbyFacilities && (
              <p className="!mb-0">
                <strong className="text-[#1C1710]">Neighbourhood:</strong> {property.nearbyFacilities}
              </p>
            )}
            {property.nearby && (
              <div className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {Object.entries(property.nearby)
                  .filter(([, v]) => Boolean(v))
                  .map(([k, v]) => (
                    <div key={k} className="rounded-lg bg-[#FAF7EF]/70 px-2.5 py-1.5">
                      <span className="capitalize text-[#926C15]">{k}: </span>
                      <strong className="text-[#1C1710]">{v}</strong>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </ExpandableCard>

        <ExpandableCard title="Price Trends & EMI">
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div className="rounded-xl border border-[#E6DEC8] bg-[#FAF7EF]/60 p-3">
              <span className="block text-[#6B5E48]">Locality Avg. Rate</span>
              <strong className="mt-0.5 block text-sm font-bold text-[#1C1710]">
                {formatIndianCurrency(priceTrend.localityAvgPerSqFt)} / sq ft
              </strong>
            </div>
            <div className="rounded-xl border border-[#E6DEC8] bg-[#FAF7EF]/60 p-3">
              <span className="block text-[#6B5E48]">Annual Trend</span>
              <strong className="mt-0.5 block text-sm font-bold text-[#15803D]">
                +{priceTrend.yoyChangePct}% YoY
              </strong>
            </div>
            <div className="col-span-2 rounded-xl border border-[#E6DEC8] p-3">
              <span className="block text-[#6B5E48]">Indicative Home Loan EMI (80% LTV · 8.5% · 20 yrs)</span>
              <strong className="mt-0.5 block text-sm font-bold text-[#926C15]">
                {formatIndianCurrency(emiMonthlyInr)} / month
              </strong>
              <small className="mt-1 block text-[11px] text-[#6B5E48]">{priceTrend.benchmarkNote}</small>
            </div>
          </div>
        </ExpandableCard>

        <ExpandableCard title="Property Location">
          {property.coordinates ? (
            <NearbyPlacesMap
              propertyName={property.name}
              lat={property.coordinates.lat}
              lng={property.coordinates.lng}
              selectedPlace={null}
            />
          ) : (
            <p className="!mb-0 text-sm text-[#6B5E48]">
              Map coordinates are unavailable for this listing.
            </p>
          )}
        </ExpandableCard>

        <ExpandableCard title="Owner Details">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#926C15] text-sm font-bold text-white">
                {owner.avatarText}
              </div>
              <div>
                <strong className="block text-sm font-bold text-[#1C1710]">{owner.name}</strong>
                <span className="block text-xs text-[#6B5E48]">{owner.ownerType}</span>
                {owner.phone && (
                  <span className="block text-xs font-semibold text-[#1C1710]">{owner.phone}</span>
                )}
              </div>
            </div>
            <button
              type="button"
              onClick={() => setContactOpen(true)}
              className="rounded-xl border border-[#926C15] px-4 py-2 text-xs font-bold text-[#926C15] transition hover:bg-[#FAF7EF]"
            >
              Contact Owner
            </button>
          </div>
        </ExpandableCard>
      </div>

      <ContactOwnerModal
        open={contactOpen}
        onClose={() => setContactOpen(false)}
        owner={owner}
        propertyTitle={property.name}
        propertyLocation={`${property.locality}, ${property.district}`}
        onCopySuccess={tell}
      />

      {actionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E6DEC8] bg-white p-6 shadow-2xl text-xs space-y-3">
            <div className="flex items-center justify-between border-b border-[#E6DEC8] pb-3">
              <strong className="text-base text-[#1C1710]">
                {actionModal === 'visit'
                  ? 'Schedule Property Visit'
                  : actionModal === 'offer'
                    ? 'Submit Price Offer'
                    : 'Request Property Booking'}
              </strong>
              <button type="button" onClick={() => setActionModal(null)}>
                ✕
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setActBusy(true);
                try {
                  const res = await fetch('/api/seller/interactions', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      type: actionModal,
                      propertyId: property.id,
                      customerName: actName,
                      customerEmail: actEmail,
                      customerPhone: actPhone,
                      requestedDate: actDate,
                      proposedPrice: Number(actValue || 0),
                      bookingAmount: Number(actValue || 50000),
                      message: actNotes,
                    }),
                  });
                  const data = await res.json();
                  if (!res.ok) {
                    tell(data.error || 'Request failed.');
                    return;
                  }
                  tell(`Your ${actionModal} request was sent to the seller.`);
                  setActionModal(null);
                } finally {
                  setActBusy(false);
                }
              }}
              className="space-y-3"
            >
              <input
                required
                placeholder="Your Name"
                value={actName}
                onChange={(e) => setActName(e.target.value)}
                className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  required
                  type="email"
                  placeholder="Email"
                  value={actEmail}
                  onChange={(e) => setActEmail(e.target.value)}
                  className="rounded-xl border border-[#E6DEC8] px-3 py-2"
                />
                <input
                  required
                  placeholder="Phone"
                  value={actPhone}
                  onChange={(e) => setActPhone(e.target.value)}
                  className="rounded-xl border border-[#E6DEC8] px-3 py-2"
                />
              </div>
              {actionModal === 'visit' && (
                <input
                  required
                  type="date"
                  value={actDate}
                  onChange={(e) => setActDate(e.target.value)}
                  className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                />
              )}
              {(actionModal === 'offer' || actionModal === 'booking') && (
                <input
                  required
                  type="number"
                  placeholder={actionModal === 'offer' ? 'Proposed Offer Price (INR)' : 'Booking Amount (INR)'}
                  value={actValue}
                  onChange={(e) => setActValue(e.target.value)}
                  className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
                />
              )}
              <textarea
                rows={2}
                placeholder="Notes or message..."
                value={actNotes}
                onChange={(e) => setActNotes(e.target.value)}
                className="w-full rounded-xl border border-[#E6DEC8] px-3 py-2"
              />
              <button
                type="submit"
                disabled={actBusy}
                className="w-full rounded-xl bg-[#926C15] py-2.5 font-semibold text-white hover:bg-[#76550F]"
              >
                {actBusy ? 'Submitting…' : 'Submit Request'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
