'use client';

import Link from 'next/link';
import { memo, useEffect, useId, useRef, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';
import { useSiteShell } from '@/components/site-shell';
import type { Promotion } from '@/lib/agents/promotions';

const DEFAULT_HERO_PROMOTIONS: Promotion[] = [
  {
    id: 'rh-buy-apt-kokapet-01',
    name: 'Aurelia Sky Residences · 3 BHK',
    location: 'Kokapet',
    kind: 'villa',
    image: '/images/home/apartments.jpg',
    price: 16500000,
    before: 18500000,
    percent: 11,
    badge: 'Exclusive Offer',
  },
  {
    id: '33333333-1111-4111-8111-000000000001',
    name: 'Kokapet Ridge Corner Plot',
    location: 'Kokapet',
    kind: 'plot',
    image: '/images/discover/plot-01.jpg',
    price: 7800000,
    before: 8500000,
    percent: 8,
    badge: 'Discount',
  },
  {
    id: 'rh-buy-house-kompally-01',
    name: 'Teakwood Courtyard Residence',
    location: 'Kompally',
    kind: 'villa',
    image: '/images/home/independent-house.jpg',
    price: 21500000,
    before: null,
    percent: null,
    badge: 'Newly Added',
  },
  {
    id: 'rh-buy-farm-shankarpally-01',
    name: 'Banyan Grove Estate · 4 BHK',
    location: 'Shankarpally',
    kind: 'villa',
    image: '/images/properties/courtyard-villa.jpg',
    price: 34000000,
    before: 38000000,
    percent: 11,
    badge: 'Price Crash',
  },
];

function badgeLines(badge: Promotion['badge']): { top: string; bottom: string } {
  switch (badge) {
    case 'Exclusive Offer':
      return { top: 'EXCLUSIVE', bottom: 'OFFER' };
    case 'Discount':
      return { top: 'EXCLUSIVE', bottom: 'DISCOUNT' };
    case 'Price Crash':
      return { top: 'PRICE', bottom: 'CRASH' };
    case 'Newly Added':
      return { top: 'NEWLY', bottom: 'ADDED' };
    default:
      return { top: 'EXCLUSIVE', bottom: 'OFFER' };
  }
}

function LuxurySealBadge({ badge }: { badge: Promotion['badge'] }) {
  const uid = useId().replace(/:/g, '');
  const { top, bottom } = badgeLines(badge);
  const goldRimId = `gold-rim-${uid}`;
  const goldTextId = `gold-txt-${uid}`;
  const darkFaceId = `dark-face-${uid}`;
  const redLeftId = `red-l-${uid}`;
  const redRightId = `red-r-${uid}`;

  return (
    <span className="rh-seal-badge" aria-label={badge}>
      <svg
        viewBox="0 0 120 142"
        width="56"
        height="66"
        aria-hidden="true"
        focusable="false"
      >
        <defs>
          <linearGradient id={goldRimId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFF3A8" />
            <stop offset="22%" stopColor="#E6B432" />
            <stop offset="48%" stopColor="#9E6E08" />
            <stop offset="72%" stopColor="#FCE172" />
            <stop offset="100%" stopColor="#8A5B05" />
          </linearGradient>
          <linearGradient id={goldTextId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#FFF5B8" />
            <stop offset="55%" stopColor="#ECC448" />
            <stop offset="100%" stopColor="#B88714" />
          </linearGradient>
          <linearGradient id={darkFaceId} x1="15%" y1="10%" x2="85%" y2="90%">
            <stop offset="0%" stopColor="#343438" />
            <stop offset="50%" stopColor="#1C1C1F" />
            <stop offset="100%" stopColor="#101012" />
          </linearGradient>
          <linearGradient id={redLeftId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#990814" />
            <stop offset="45%" stopColor="#E01A2B" />
            <stop offset="100%" stopColor="#85050F" />
          </linearGradient>
          <linearGradient id={redRightId} x1="100%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#8A0610" />
            <stop offset="50%" stopColor="#D91626" />
            <stop offset="100%" stopColor="#72030B" />
          </linearGradient>
        </defs>

        {/* Twin Crimson Forked Ribbons */}
        <polygon
          points="38,88 60,92 49,138 37,125 22,134"
          fill={`url(#${redLeftId})`}
        />
        <polygon
          points="82,88 60,92 71,138 83,125 98,134"
          fill={`url(#${redRightId})`}
        />
        {/* Subtle shadow where medal overlaps ribbons */}
        <polygon points="36,88 84,88 80,99 40,99" fill="rgba(0,0,0,0.32)" />

        {/* Outer Gold Metallic Disc */}
        <circle cx="60" cy="54" r="49" fill={`url(#${goldRimId})`} />
        {/* Fluted Coin-Edge Gold Ridges */}
        <circle
          cx="60"
          cy="54"
          r="46.2"
          fill="none"
          stroke="#6E4603"
          strokeWidth="3.6"
          strokeDasharray="1.8 2.1"
          opacity="0.55"
        />
        {/* Inner Bright Gold Bevel */}
        <circle
          cx="60"
          cy="54"
          r="43"
          fill="none"
          stroke="#FFF5B5"
          strokeWidth="1.6"
          opacity="0.85"
        />

        {/* Matte Black Medallion Center */}
        <circle cx="60" cy="54" r="41.2" fill={`url(#${darkFaceId})`} />
        <circle
          cx="60"
          cy="54"
          r="39.2"
          fill="none"
          stroke={`url(#${goldRimId})`}
          strokeWidth="0.9"
          opacity="0.7"
        />

        {/* 5 Arched Gold Stars */}
        <g fill={`url(#${goldTextId})`}>
          {/* Center large star */}
          <polygon points="60,18 61.9,22.2 66.4,22.6 63,25.6 64,30 60,27.7 56,30 57,25.6 53.6,22.6 58.1,22.2" />
          {/* Left-mid star */}
          <polygon points="47,21.5 48.3,24.4 51.4,24.7 49.1,26.8 49.8,29.8 47,28.2 44.2,29.8 44.9,26.8 42.6,24.7 45.7,24.4" />
          {/* Right-mid star */}
          <polygon points="73,21.5 74.3,24.4 77.4,24.7 75.1,26.8 75.8,29.8 73,28.2 70.2,29.8 70.9,26.8 68.6,24.7 71.7,24.4" />
          {/* Left-outer small star */}
          <polygon points="36.5,27 37.4,29.1 39.6,29.3 38,30.8 38.5,33 36.5,31.8 34.5,33 35,30.8 33.4,29.3 35.6,29.1" />
          {/* Right-outer small star */}
          <polygon points="83.5,27 84.4,29.1 86.6,29.3 85,30.8 85.5,33 83.5,31.8 81.5,33 82,30.8 80.4,29.3 82.6,29.1" />
        </g>

        {/* Royal 3-Pointed Gold Crown */}
        <g fill={`url(#${goldTextId})`}>
          <path d="M51,42 L49,34.5 L55.5,38.5 L60,32.5 L64.5,38.5 L71,34.5 L69,42 Z" />
          <circle cx="49" cy="33.5" r="1.2" />
          <circle cx="60" cy="31.2" r="1.4" />
          <circle cx="71" cy="33.5" r="1.2" />
        </g>

        {/* Primary Bold Condensed Gold Text */}
        <text
          x="60"
          y="60"
          textAnchor="middle"
          fill={`url(#${goldTextId})`}
          fontFamily="'Arial Narrow', 'Plus Jakarta Sans', Impact, sans-serif"
          fontWeight="800"
          fontSize={top.length > 8 ? '13.5' : '15'}
          letterSpacing="0.8"
        >
          {top}
        </text>

        {/* Gold Divider Line */}
        <line
          x1="31"
          y1="65.5"
          x2="89"
          y2="65.5"
          stroke={`url(#${goldTextId})`}
          strokeWidth="1.1"
          opacity="0.9"
        />

        {/* Secondary Serif Gold Text */}
        <text
          x="60"
          y="79"
          textAnchor="middle"
          fill={`url(#${goldTextId})`}
          fontFamily="Georgia, 'Times New Roman', serif"
          fontWeight="700"
          fontSize={bottom.length > 7 ? '10.8' : '12.6'}
          letterSpacing="1.1"
        >
          {bottom}
        </text>
      </svg>
      <span className="sr-only">{badge}</span>
    </span>
  );
}

const price = (n: number) => '₹' + n.toLocaleString('en-IN');

function OfferSlide({
  offer,
  stateClass,
  onClick,
}: {
  offer: Promotion;
  stateClass: string;
  onClick?: (e: React.MouseEvent) => void;
}) {
  return (
    <Link
      className={`rh-promo-slide ${stateClass}`}
      href={'/buy/' + encodeURIComponent(offer.id)}
      onClick={onClick}
    >
      <div className="rh-promo-image">
        <img src={offer.image} alt={offer.name} />
        <LuxurySealBadge badge={offer.badge} />
      </div>
      <div className="rh-promo-copy">
        <div className="rh-promo-meta-row">
          <small>
            {offer.kind} · {offer.location}
          </small>
          <span className="rh-promo-details">
            View <ArrowUpRight size={12} />
          </span>
        </div>
        <strong>{offer.name}</strong>
        <div className="rh-promo-price">
          <span>{price(offer.price)}</span>
          {offer.before && <del>{price(offer.before)}</del>}
          {!!offer.percent && <b>{offer.percent}% off</b>}
        </div>
      </div>
    </Link>
  );
}

export default memo(function HeroPromotions(_props: { reducedMotion?: boolean }) {
  const { user, openAuth } = useSiteShell();
  const [offers, setOffers] = useState<Promotion[]>(DEFAULT_HERO_PROMOTIONS);
  const [index, setIndex] = useState(0);
  const [prevIndex, setPrevIndex] = useState<number | null>(null);
  const [hover, setHover] = useState(false);

  const touch = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);

  useEffect(() => {
    const ac = new AbortController();
    async function refresh() {
      try {
        const r = await fetch('/api/public/promotions', { signal: ac.signal, cache: 'no-store' });
        if (r.ok) {
          const data = (await r.json()) as Promotion[];
          setOffers(Array.isArray(data) && data.length > 0 ? data : DEFAULT_HERO_PROMOTIONS);
        }
      } catch {
        if (!ac.signal.aborted) setOffers(DEFAULT_HERO_PROMOTIONS);
      }
    }
    void refresh();
    const timer = setInterval(refresh, 60000);
    return () => {
      ac.abort();
      clearInterval(timer);
    };
  }, []);

  const advance = (delta = 1) => {
    setIndex((curr) => {
      const next = (curr + delta + offers.length) % offers.length;
      setPrevIndex(curr);
      return next;
    });
  };

  // Clear outgoing slide once vertical scroll animation finishes
  useEffect(() => {
    if (prevIndex === null) return;
    const t = setTimeout(() => setPrevIndex(null), 680);
    return () => clearTimeout(t);
  }, [prevIndex, index]);

  // Continuous automatic vertical rotation without user involvement
  useEffect(() => {
    if (offers.length < 2 || hover) return;
    const timer = setInterval(() => {
      setIndex((curr) => {
        setPrevIndex(curr);
        return (curr + 1) % offers.length;
      });
    }, 3800);
    return () => clearInterval(timer);
  }, [offers.length, hover]);

  const offer = offers[index % offers.length];
  const outgoing = prevIndex !== null ? offers[prevIndex % offers.length] : null;
  if (!offer) return null;

  return (
    <aside
      className="rh-promo"
      aria-label="Featured property offers"
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onTouchStart={(e) => {
        touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        swiped.current = false;
      }}
      onTouchEnd={(e) => {
        if (!touch.current) return;
        const dy = e.changedTouches[0].clientY - touch.current.y;
        const dx = e.changedTouches[0].clientX - touch.current.x;
        if (Math.max(Math.abs(dx), Math.abs(dy)) > 36 && offers.length > 1) {
          swiped.current = true;
          const delta = Math.abs(dy) >= Math.abs(dx) ? (dy < 0 ? 1 : -1) : dx < 0 ? 1 : -1;
          advance(delta);
        }
        touch.current = null;
      }}
    >
      {/* Single Bright-Red Vertical Strip with ONE Continuously Scrolling DISCOUNT Text */}
      <div className="rh-ribbon" aria-hidden="true">
        <div className="rh-ribbon-mover">
          <span className="rh-ribbon-single">DISCOUNT</span>
        </div>
      </div>

      {/* Automatic Vertical Scrolling Property Window (No Manual Next/Prev Buttons) */}
      <div className="rh-promo-window">
        {outgoing && outgoing.id !== offer.id && (
          <div aria-hidden="true" className="rh-promo-outgoing-layer">
            <OfferSlide offer={outgoing} stateClass="is-scrolling-out" />
          </div>
        )}
        <OfferSlide
          key={offer.id}
          offer={offer}
          stateClass={outgoing && outgoing.id !== offer.id ? 'is-scrolling-in' : ''}
          onClick={(e) => {
            if (swiped.current) {
              e.preventDefault();
              swiped.current = false;
              return;
            }
            if (!user) {
              e.preventDefault();
              openAuth({
                targetHref: '/buy/' + encodeURIComponent(offer.id),
                promptNote: 'Sign in as a User, Seller, or Admin before continuing.',
              });
            }
          }}
        />
      </div>
    </aside>
  );
});
