'use client';

import {
  ArrowLeft,
  ArrowUpRight,
  Award,
  BadgeCheck,
  Briefcase,
  Building2,
  Calendar,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  FileText,
  IndianRupee,
  Loader2,
  MapPin,
  PhoneCall,
  ShieldCheck,
  Sofa,
  Sparkles,
  TrendingUp,
  Users,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { PropertyDetailsPayload } from '@/app/api/properties/[id]/route';
import { formatIndianCurrency } from '@/lib/buy-search';
import { inferSubCategory } from '@/lib/buy-rent-catalog';
import { useSiteShell } from '@/components/site-shell';
import ContactAgentModal from './contact-agent-modal';
import NearbyPlacesButton from './nearby-places-button';
import NearbyPlacesMap from './nearby-places-map';
import NearbyPlacesSection from './nearby-places-section';
import LocationAdvantagesContent from './location-advantages-card';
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
  const [contactAgentOpen, setContactAgentOpen] = useState(false);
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
        <Link href="/buy" className="button primary mt-5 inline-flex">
          <ArrowLeft size={16} /> Back to Properties
        </Link>
      </div>
    );
  }

  const {
    property,
    photos,
    videos,
    agent,
    postedDate,
    fullAddress,
    pricePerSqYd,
    pricePerSqFt,
    emiMonthlyInr,
    priceTrend,
  } = details;

  const isRent = property.purpose === 'Rent';
  const isPlot = property.kind === 'plot';
  const subCategoryLabel = inferSubCategory(property);
  const backHref = isRent ? '/rent' : '/buy';
  const priceDisplayLabel = isRent
    ? `${formatIndianCurrency(property.price)} / month`
    : formatIndianCurrency(property.price);

  const agentInitials = (agent?.name || 'RH')
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0])
    .join('')
    .toUpperCase();

  return (
    <div className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 sm:px-[3.5%] sm:py-8">
      {/* Top Bar: Back + Breadcrumbs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          href={backHref}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2 text-xs font-bold text-[#1C1710] shadow-xs transition hover:border-[#926C15] hover:text-[#926C15]"
        >
          <ArrowLeft size={15} /> Back to {isRent ? 'Rent' : 'Buy'}
        </Link>

        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap items-center gap-1.5 text-xs text-[#6B5E48]"
        >
          <Link href="/" className="font-medium hover:text-[#926C15]">
            Home
          </Link>
          <ChevronRight size={13} />
          <Link href={backHref} className="font-medium hover:text-[#926C15]">
            {isRent ? 'Rent' : 'Buy'}
          </Link>
          <ChevronRight size={13} />
          <span className="font-medium text-[#6B5E48]">{subCategoryLabel}</span>
          <ChevronRight size={13} />
          <span className="font-bold text-[#1C1710]">{property.name}</span>
        </nav>
      </div>

      {/* Two-Column Hero: Media + Assigned Agent Card on Left, Property Info & Contact Agent on Right */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,1fr)] lg:items-start">
        {/* LEFT COLUMN: Images & Videos Gallery + Associated Agent Card Directly Below */}
        <div className="min-w-0 space-y-5">
          <div className="rounded-2xl border border-[#E6DEC8] bg-white p-4 shadow-xs sm:p-5">
            <PropertyMediaGallery propertyName={property.name} photos={photos} videos={videos} />
          </div>

          {/* Associated Agent Information Card Directly Below Property Gallery */}
          <section
            aria-label="Associated property agent"
            className="overflow-hidden rounded-2xl border border-[#E6DEC8] bg-white shadow-[0_10px_28px_rgba(146,108,21,0.08)]"
          >
            <div className="flex items-center justify-between border-b border-[#E6DEC8]/80 bg-[#FBF8F1] px-5 py-3">
              <span className="text-[11px] font-bold uppercase tracking-[0.08em] text-[#926C15]">
                Associated Property Agent
              </span>
              {agent?.verified && (
                <span className="inline-flex items-center gap-1 rounded-full border border-[#DBCBA3] bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#926C15]">
                  <BadgeCheck size={13} /> Verified Agent
                </span>
              )}
            </div>

            {agent ? (
              <div className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-[#DBCBA3] bg-[#F5EFDF] font-serif text-xl font-normal text-[#76550F]">
                      {agent.hasPhoto ? (
                        <img
                          src={`/api/agents/${agent.id}/photo`}
                          alt={agent.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        agentInitials
                      )}
                    </div>

                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="!mb-0 font-serif text-xl font-normal text-[#1C1710]">
                          <Link
                            href={`/agents/${agent.id}`}
                            className="transition hover:text-[#926C15]"
                          >
                            {agent.name}
                          </Link>
                        </h3>
                        {agent.demo && (
                          <span className="rounded-full border border-[#E6DEC8] bg-[#FBFAF7] px-2 py-0.5 text-[10px] font-semibold text-[#6B5E48]">
                            Demo Partner
                          </span>
                        )}
                      </div>
                      <p className="!mb-0.5 text-xs font-semibold text-[#6B5E48]">
                        {agent.designation}
                      </p>
                      <p className="!mb-0 flex items-center gap-1 text-xs text-[#6B5E48]">
                        <MapPin size={12} className="shrink-0 text-[#926C15]" />
                        <span>
                          {agent.city}
                          {agent.locations.length > 0
                            ? ` · ${agent.locations.slice(0, 3).join(', ')}`
                            : ''}
                        </span>
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      href={`/agents/${agent.id}`}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#E6DEC8] bg-[#FBFAF7] px-3 py-2 text-xs font-bold text-[#1C1710] transition hover:border-[#926C15] hover:text-[#926C15]"
                    >
                      Agent Profile <ArrowUpRight size={13} />
                    </Link>
                    <button
                      type="button"
                      onClick={() => setContactAgentOpen(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#926C15] px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#76550F]"
                    >
                      <PhoneCall size={13} />
                      Contact Agent
                    </button>
                  </div>
                </div>

                {/* Agent Metrics Grid */}
                <div className="mt-4 grid grid-cols-3 gap-2.5 rounded-xl border border-[#E6DEC8]/80 bg-[#FBFAF7] p-3 text-center">
                  <div>
                    <span className="flex items-center justify-center gap-1 text-[11px] text-[#6B5E48]">
                      <Briefcase size={12} className="text-[#926C15]" /> Experience
                    </span>
                    <strong className="mt-0.5 block text-sm font-bold text-[#1C1710]">
                      {agent.experience} {agent.experience === 1 ? 'Year' : 'Years'}
                    </strong>
                  </div>
                  <div className="border-x border-[#E6DEC8]/80 px-2">
                    <span className="flex items-center justify-center gap-1 text-[11px] text-[#6B5E48]">
                      <Award size={12} className="text-[#926C15]" /> Properties Handled
                    </span>
                    <strong className="mt-0.5 block text-sm font-bold text-[#1C1710]">
                      {agent.propertiesHandledCount}+
                    </strong>
                  </div>
                  <div>
                    <span className="flex items-center justify-center gap-1 text-[11px] text-[#6B5E48]">
                      <Building2 size={12} className="text-[#926C15]" /> Active Listings
                    </span>
                    <strong className="mt-0.5 block text-sm font-bold text-[#1C1710]">
                      {agent.activeListingsCount}
                    </strong>
                  </div>
                </div>

                {agent.reraId && (
                  <p className="!mb-0 mt-3 flex items-center gap-1.5 text-[11px] font-medium text-[#6B5E48]">
                    <ShieldCheck size={13} className="text-[#15803D]" />
                    RERA Registration: <strong className="text-[#1C1710]">{agent.reraId}</strong>
                    {agent.authority ? ` (${agent.authority})` : ''}
                  </p>
                )}
              </div>
            ) : (
              <div className="p-5 text-xs text-[#6B5E48]">
                Partner agent details are currently being synchronized for this listing.
              </div>
            )}
          </section>
        </div>

        {/* RIGHT COLUMN: Property Information + Nearby Places + Contact Agent */}
        <div className="min-w-0 space-y-5 rounded-2xl border border-[#E6DEC8] bg-white p-5 shadow-xs sm:p-6">
          {/* Header Row with Price / Monthly Rent + Nearby Places */}
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-2xl font-extrabold tracking-tight text-[#1C1710] sm:text-3xl">
                  {formatIndianCurrency(property.price)}
                  {isRent && (
                    <span className="text-base font-semibold text-[#6B5E48]"> / month</span>
                  )}
                </span>
                <span className="rounded-full bg-[#FAF7EF] px-2.5 py-1 text-xs font-bold text-[#926C15]">
                  {isRent
                    ? `Deposit: ${formatIndianCurrency(property.securityDeposit ?? property.price * 2)}`
                    : isPlot
                      ? `${formatIndianCurrency(pricePerSqYd)} / sq yd`
                      : `${formatIndianCurrency(pricePerSqFt)} / sq ft`}
                </span>
              </div>
              <p className="!mb-0 mt-1 flex items-center gap-1 text-xs font-medium text-[#6B5E48]">
                <IndianRupee size={12} className="text-[#926C15]" />
                {isRent ? (
                  <>
                    Maintenance:{' '}
                    <strong className="text-[#1C1710]">
                      {property.monthlyMaintenance
                        ? `${formatIndianCurrency(property.monthlyMaintenance)}/mo`
                        : 'Included'}
                    </strong>
                    <span>· Available: {property.availableFrom || 'Immediate'}</span>
                  </>
                ) : (
                  <>
                    Est. EMI from{' '}
                    <strong className="text-[#1C1710]">
                      {formatIndianCurrency(emiMonthlyInr)}/mo
                    </strong>
                    <span>· {property.status}</span>
                  </>
                )}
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
                {subCategoryLabel} · {property.purpose}
              </span>
              {property.reraRegistered && (
                <span className="inline-flex items-center gap-1 rounded-full bg-[#E0F2E9] px-2.5 py-0.5 text-[10px] font-bold text-[#15803D]">
                  <ShieldCheck size={11} /> RERA Registered
                </span>
              )}
              {isRent && property.furnishing && property.furnishing !== 'Not Applicable' && (
                <span className="inline-flex items-center gap-1 rounded-full border border-[#E6DEC8] bg-[#FBFAF7] px-2.5 py-0.5 text-[10px] font-bold text-[#1C1710]">
                  <Sofa size={11} className="text-[#926C15]" /> {property.furnishing}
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
              {isRent ? (
                <span className="inline-flex items-center gap-1">
                  <Users size={12} className="text-[#926C15]" /> Preferred Tenant:{' '}
                  {property.preferredTenant || 'Family & Working Professionals'}
                </span>
              ) : (
                <>
                  <span className="inline-flex items-center gap-1">
                    <FileText size={12} className="text-[#926C15]" /> RERA:{' '}
                    {property.reraRegistered ? 'Registered' : property.reraStatus || 'Not Applicable'}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <TrendingUp size={12} className="text-[#15803D]" /> +{priceTrend.yoyChangePct}% YoY trend
                  </span>
                </>
              )}
            </div>
          </div>

          {/* Rental Conditions Box (when purpose === 'Rent') */}
          {isRent && (
            <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-[#E6DEC8] bg-[#FBFAF7] p-3.5 text-xs sm:grid-cols-4">
              <div>
                <span className="block text-[11px] text-[#6B5E48]">Monthly Rent</span>
                <strong className="text-[#1C1710]">{formatIndianCurrency(property.price)}</strong>
              </div>
              <div>
                <span className="block text-[11px] text-[#6B5E48]">Security Deposit</span>
                <strong className="text-[#1C1710]">
                  {formatIndianCurrency(property.securityDeposit ?? property.price * 2)}
                </strong>
              </div>
              <div>
                <span className="block text-[11px] text-[#6B5E48]">Available From</span>
                <strong className="text-[#1C1710]">{property.availableFrom || 'Immediate'}</strong>
              </div>
              <div>
                <span className="block text-[11px] text-[#6B5E48]">Furnishing</span>
                <strong className="text-[#1C1710]">{property.furnishing || 'Semi-furnished'}</strong>
              </div>
            </div>
          )}

          {/* Property Specifications */}
          <PropertySpecifications details={details} />

          {/* Contact Agent Primary CTA + Secondary Actions */}
          <div className="space-y-3 border-t border-[#E6DEC8]/75 pt-4">
            <button
              type="button"
              onClick={() => setContactAgentOpen(true)}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#926C15] px-5 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#76550F]"
            >
              <PhoneCall size={17} />
              Contact Agent
            </button>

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
                {isRent ? 'Propose Rent' : 'Make an Offer'}
              </button>
              <button
                type="button"
                onClick={() => setActionModal('booking')}
                className="rounded-xl border border-[#E6DEC8] bg-[#FBF8F1] px-3 py-2 text-xs font-semibold text-[#926C15] hover:border-[#926C15]"
              >
                {isRent ? 'Reserve Rental' : 'Book Property'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Full-Width Key Highlights */}
      <PropertyHighlights details={details} />

      {/* Nearby Places Section */}
      {showNearby && (
        <NearbyPlacesSection
          propertyName={property.name}
          locality={property.locality}
          district={property.district}
          coordinates={property.coordinates}
          nearbyMeta={property.nearby}
        />
      )}

      {/* Additional Property Sections */}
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

        <ExpandableCard title={isRent ? 'Facilities & Rental Terms' : 'Amenities'}>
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
          {isRent && (
            <ul className="mt-3 space-y-1 border-t border-[#E6DEC8]/70 pt-3 text-xs text-[#6B5E48]">
              <li>
                • Preferred Tenants:{' '}
                <strong className="text-[#1C1710]">
                  {property.preferredTenant || 'Family & Working Professionals'}
                </strong>
              </li>
              <li>
                • Parking:{' '}
                <strong className="text-[#1C1710]">
                  {property.parkingType && property.parkingType !== 'None'
                    ? `${property.parkingType} (${property.parkingCapacity || 1} slot)`
                    : 'Street / Common'}
                </strong>
              </li>
              <li>
                • Lease Lock-in &amp; Notice:{' '}
                <strong className="text-[#1C1710]">Standard 11-month agreement · 2 months notice</strong>
              </li>
            </ul>
          )}
        </ExpandableCard>

        <ExpandableCard title="Location Advantages">
          <LocationAdvantagesContent
            locality={property.locality}
            district={property.district}
            coordinates={property.coordinates}
            roadConnectivity={property.roadConnectivity}
            nearbyFacilities={property.nearbyFacilities}
            nearbyMeta={property.nearby}
          />
        </ExpandableCard>

        {isRent ? (
          <ExpandableCard title="Monthly Cost Breakdown">
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div className="rounded-xl border border-[#E6DEC8] bg-[#FAF7EF]/60 p-3">
                <span className="block text-[#6B5E48]">Monthly Rent</span>
                <strong className="mt-0.5 block text-sm font-bold text-[#1C1710]">
                  {formatIndianCurrency(property.price)} / month
                </strong>
              </div>
              <div className="rounded-xl border border-[#E6DEC8] bg-[#FAF7EF]/60 p-3">
                <span className="block text-[#6B5E48]">Security Deposit (Refundable)</span>
                <strong className="mt-0.5 block text-sm font-bold text-[#1C1710]">
                  {formatIndianCurrency(property.securityDeposit ?? property.price * 2)}
                </strong>
              </div>
              <div className="col-span-2 rounded-xl border border-[#E6DEC8] p-3">
                <span className="block text-[#6B5E48]">Monthly Society / Common Maintenance</span>
                <strong className="mt-0.5 block text-sm font-bold text-[#926C15]">
                  {property.monthlyMaintenance
                    ? `${formatIndianCurrency(property.monthlyMaintenance)} / month`
                    : 'Included in monthly rent'}
                </strong>
                <small className="mt-1 block text-[11px] text-[#6B5E48]">
                  {property.negotiable ? 'Rent slightly negotiable for immediate move-in.' : 'Transparent fixed rental terms.'}
                </small>
              </div>
            </div>
          </ExpandableCard>
        ) : (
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
                <span className="block text-[#6B5E48]">
                  Indicative Home Loan EMI (80% LTV · 8.5% · 20 yrs)
                </span>
                <strong className="mt-0.5 block text-sm font-bold text-[#926C15]">
                  {formatIndianCurrency(emiMonthlyInr)} / month
                </strong>
                <small className="mt-1 block text-[11px] text-[#6B5E48]">
                  {priceTrend.benchmarkNote}
                </small>
              </div>
            </div>
          </ExpandableCard>
        )}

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

        <ExpandableCard title="Assigned Agent Assistance">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <strong className="block text-sm font-bold text-[#1C1710]">
                {agent?.name || 'RealHouz Partner Advisory'}
              </strong>
              <span className="block text-xs text-[#6B5E48]">
                {agent
                  ? `${agent.designation} · ${agent.experience} yrs experience in ${agent.city}`
                  : 'Verified RealHouz Consultation'}
              </span>
              <span className="mt-1 block text-xs text-[#6B5E48]">
                Request a callback for site visits, legal document checks, or price discussion.
              </span>
            </div>
            <button
              type="button"
              onClick={() => setContactAgentOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#926C15] px-4 py-2.5 text-xs font-bold text-white transition hover:bg-[#76550F]"
            >
              <PhoneCall size={14} />
              Contact Agent
            </button>
          </div>
        </ExpandableCard>
      </div>

      {/* Contact Agent ("Request a Call from Agent") Modal */}
      <ContactAgentModal
        open={contactAgentOpen}
        onClose={() => setContactAgentOpen(false)}
        propertyId={property.id}
        propertyTitle={property.name}
        propertyLocation={`${property.locality}, ${property.district}`}
        propertyPriceLabel={priceDisplayLabel}
        agent={agent}
      />

      {actionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-md space-y-3 rounded-2xl border border-[#E6DEC8] bg-white p-6 text-xs shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#E6DEC8] pb-3">
              <strong className="text-base text-[#1C1710]">
                {actionModal === 'visit'
                  ? 'Schedule Property Visit'
                  : actionModal === 'offer'
                    ? isRent
                      ? 'Submit Rental Proposal'
                      : 'Submit Price Offer'
                    : isRent
                      ? 'Reserve Rental Property'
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
                  tell(`Your ${actionModal} request was submitted.`);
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
                  placeholder={
                    actionModal === 'offer'
                      ? isRent
                        ? 'Proposed Monthly Rent (INR)'
                        : 'Proposed Offer Price (INR)'
                      : 'Token / Booking Amount (INR)'
                  }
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
