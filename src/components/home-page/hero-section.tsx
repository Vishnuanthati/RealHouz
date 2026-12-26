'use client';

import { useEffect, useRef, useState } from 'react';

const EDITORIAL_SERIF: React.CSSProperties = {
  fontFamily: '"Cormorant Garamond", "Playfair Display", "Didot", "Bodoni MT", Georgia, serif',
};

interface WalkthroughStage {
  id: string;
  step: string;
  railLabel: string;
  eyebrow: string;
  title: string;
  dimensions: string;
  description: string;
  image: string;
  imageAlt: string;
  scaleFrom: number;
  scaleTo: number;
  panXFrom: number;
  panXTo: number;
  panYFrom: number;
  panYTo: number;
}

const WALKTHROUGH_STAGES: WalkthroughStage[] = [
  {
    id: 'lake-tower',
    step: '01',
    railLabel: 'RealHouz',
    eyebrow: 'REALHOUZ · LAKEFRONT RESIDENCES',
    title: 'RealHouz',
    dimensions: 'From Dream Spaces to Real Structures',
    description:
      'Discover lakefront residences, step inside 3D architectural floor plans, and walk through every room in photorealistic detail.',
    image: '/images/hero/lake-tower.jpg',
    imageAlt:
      'Photorealistic 18-storey glass and limestone RealHouz residential tower on a landscaped island peninsula surrounded by calm lake water',
    scaleFrom: 1.0,
    scaleTo: 1.13,
    panXFrom: 0,
    panXTo: 0,
    panYFrom: 0,
    panYTo: -14,
  },
  {
    id: 'floorplan',
    step: '02',
    railLabel: 'Floor Plan',
    eyebrow: 'RESIDENCE 3A · 3D ARCHITECTURAL CUTAWAY',
    title: 'Residence 3A Cutaway',
    dimensions: '3 BHK · 1,850 SQ FT · Lake Facing',
    description:
      'Bird’s-eye spatial flow connecting the oak dining pavilion, teal kitchen, private bedroom wings and wrap-around lake deck.',
    image: '/images/hero/floorplan-cutaway.jpg',
    imageAlt:
      'Photorealistic 3D architectural cutaway floor plan of a 3BHK lakefront residence showing living, dining, kitchen, bedrooms and balcony',
    scaleFrom: 1.02,
    scaleTo: 1.17,
    panXFrom: 10,
    panXTo: -10,
    panYFrom: 12,
    panYTo: -12,
  },
  {
    id: 'living-dining',
    step: '03',
    railLabel: 'Living & Dining',
    eyebrow: 'OPEN LAKE-FACING PAVILION',
    title: 'Living & Dining',
    dimensions: "26' × 17' · 440 SQ FT",
    description:
      '6-seater warm oak dining table under a sculptural dome pendant flowing into a turquoise lounge and Calacatta marble media wall.',
    image: '/images/hero/living-dining.jpg',
    imageAlt:
      'Photorealistic open-plan living and dining room with oak dining table, turquoise sofa, marble wall and panoramic lake views',
    scaleFrom: 1.0,
    scaleTo: 1.15,
    panXFrom: -12,
    panXTo: 12,
    panYFrom: 6,
    panYTo: -8,
  },
  {
    id: 'kitchen',
    step: '04',
    railLabel: 'Kitchen',
    eyebrow: 'CULINARY ATELIER',
    title: 'Bespoke Teal Kitchen',
    dimensions: "15' × 13' · 175 SQ FT",
    description:
      'Deep teal matte cabinetry paired with veined quartz waterfall countertops, brushed brass chimney hood and sunlit lake window.',
    image: '/images/hero/kitchen.jpg',
    imageAlt:
      'Photorealistic modern luxury kitchen with deep teal cabinetry, white quartz waterfall island, brushed brass hood and natural daylight',
    scaleFrom: 1.03,
    scaleTo: 1.16,
    panXFrom: 14,
    panXTo: -12,
    panYFrom: 4,
    panYTo: -6,
  },
  {
    id: 'guest-bedroom',
    step: '05',
    railLabel: 'Guest Suite',
    eyebrow: 'EAST WING SANCTUARY',
    title: 'Guest Bedroom',
    dimensions: "16' × 14' · 235 SQ FT",
    description:
      'Warm timber headboard panelling, soft linen bedding, glowing globe sconce and full-height glazing framing the lake.',
    image: '/images/hero/guest-bedroom.jpg',
    imageAlt:
      'Photorealistic luxury guest bedroom with warm wood headboard, soft linen bedding, globe sconce and floor-to-ceiling lake windows',
    scaleFrom: 1.0,
    scaleTo: 1.14,
    panXFrom: -10,
    panXTo: 10,
    panYFrom: 6,
    panYTo: -6,
  },
  {
    id: 'master-suite',
    step: '06',
    railLabel: 'Master Suite',
    eyebrow: 'PRIMARY LAKEFRONT SUITE',
    title: 'Master Bedroom',
    dimensions: "16' × 15' · 320 SQ FT",
    description:
      'Full-width fluted walnut headboard wall, cognac leather reading chair and uninterrupted panoramic lake vistas.',
    image: '/images/hero/master-suite.jpg',
    imageAlt:
      'Photorealistic luxury master bedroom with fluted walnut headboard wall, king bed, cognac leather chair and panoramic lakefront windows',
    scaleFrom: 1.02,
    scaleTo: 1.16,
    panXFrom: 12,
    panXTo: -10,
    panYFrom: 4,
    panYTo: -8,
  },
  {
    id: 'lake-balcony',
    step: '07',
    railLabel: 'Lake & Deck',
    eyebrow: 'WATERFRONT TERRACE',
    title: 'Lakefront Balcony',
    dimensions: "46' × 5' · 180 SQ FT",
    description:
      'Step onto the wrap-around teak deck overlooking shimmering waters, island gardens and the golden-hour horizon.',
    image: '/images/hero/lake-balcony.jpg',
    imageAlt:
      'Photorealistic wrap-around teak wood balcony deck with modern lounge chairs overlooking a calm shimmering lake at golden hour',
    scaleFrom: 1.1,
    scaleTo: 1.0,
    panXFrom: 0,
    panXTo: 0,
    panYFrom: 10,
    panYTo: -6,
  },
];

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export default function HeroSection({
  reducedMotion,
}: {
  onExploreGallery?: () => void;
  onOpenConnect?: () => void;
  onGoStudio?: () => void;
  reducedMotion: boolean;
}) {
  const containerRef = useRef<HTMLElement>(null);
  const targetProgressRef = useRef(0);
  const smoothProgressRef = useRef(0);

  const [progress, setProgress] = useState(0);
  const [pointer, setPointer] = useState({ x: 0, y: 0 });
  const [introReady, setIntroReady] = useState(reducedMotion);

  useEffect(() => {
    if (reducedMotion) {
      setIntroReady(true);
      return;
    }
    const timer = setTimeout(() => setIntroReady(true), 250);
    return () => clearTimeout(timer);
  }, [reducedMotion]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    if (reducedMotion) {
      smoothProgressRef.current = 0;
      setProgress(0);
      return;
    }

    let rafId = 0;
    const tick = () => {
      const target = targetProgressRef.current;
      const current = smoothProgressRef.current;
      const next = current + (target - current) * 0.14;
      if (Math.abs(next - current) <= 0.00025) {
        smoothProgressRef.current = target;
        setProgress(target);
        rafId = 0;
        return;
      }
      smoothProgressRef.current = next;
      setProgress(next);
      rafId = requestAnimationFrame(tick);
    };
    const updateTarget = () => {
      const rect = el.getBoundingClientRect();
      const scrollable = Math.max(1, el.offsetHeight - window.innerHeight);
      targetProgressRef.current = Math.max(0, Math.min(1, -rect.top / scrollable));
      if (!rafId && targetProgressRef.current !== smoothProgressRef.current) {
        rafId = requestAnimationFrame(tick);
      }
    };
    updateTarget();
    window.addEventListener('scroll', updateTarget, { passive: true });
    window.addEventListener('resize', updateTarget, { passive: true });

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', updateTarget);
      window.removeEventListener('resize', updateTarget);
    };
  }, [reducedMotion]);

  const total = WALKTHROUGH_STAGES.length;
  const scaledProgress = progress * (total - 1);
  const activeIdx = Math.min(total - 1, Math.round(scaledProgress));
  const activeStage = WALKTHROUGH_STAGES[activeIdx];
  const isExterior = activeIdx === 0 && progress < 0.09;

  return (
    <section
      id="hero"
      ref={containerRef}
      aria-label="Lake Vista Photorealistic Scroll Walkthrough"
      onPointerMove={(e) => {
        if (reducedMotion) return;
        const nx = e.clientX / window.innerWidth - 0.5;
        const ny = e.clientY / window.innerHeight - 0.5;
        setPointer({ x: nx, y: ny });
      }}
      className={`scroll-mt-[76px] relative w-full select-none ${
        reducedMotion ? 'h-[calc(100vh-76px)] min-h-[600px]' : 'h-[620vh]'
      }`}
    >
      <div className="sticky top-[76px] h-[calc(100vh-76px)] min-h-[600px] w-full overflow-hidden bg-[#101E1C]">
        {/* ================================================================ */}
        {/*  PHOTOREALISTIC ARCHITECTURAL WALKTHROUGH LAYERS                 */}
        {/* ================================================================ */}
        <div className="pointer-events-none absolute inset-0">
          {WALKTHROUGH_STAGES.map((stage, idx) => {
            // The layers overlap in the viewport, so native lazy loading alone fetches every image.
            if (Math.abs(idx - activeIdx) > (reducedMotion ? 0 : 1)) return null;
            // Compute overlapping cross-dissolve opacity & continuous dolly progress
            const dist = scaledProgress - idx;
            const opacity =
              idx === 0
                ? 1 - smoothstep(0.35, 1.0, scaledProgress)
                : idx === total - 1
                  ? smoothstep(total - 2 + 0.35, total - 1, scaledProgress)
                  : smoothstep(-0.65, -0.05, dist) * (1 - smoothstep(0.35, 0.95, dist));

            const localT = Math.max(0, Math.min(1, (scaledProgress - (idx - 0.5)) / 1.4));
            const scale =
              stage.scaleFrom + (stage.scaleTo - stage.scaleFrom) * localT;
            const panX =
              stage.panXFrom +
              (stage.panXTo - stage.panXFrom) * localT -
              pointer.x * 16;
            const panY =
              stage.panYFrom +
              (stage.panYTo - stage.panYFrom) * localT -
              pointer.y * 10;

            return (
              <div
                key={stage.id}
                aria-hidden={idx !== activeIdx}
                style={{
                  opacity: reducedMotion ? (idx === 0 ? 1 : 0) : opacity,
                  zIndex: idx + 1,
                }}
                className="absolute inset-0 will-change-[opacity]"
              >
                <img
                  src={stage.image}
                  alt={stage.imageAlt}
                  fetchPriority={idx === 0 ? 'high' : 'auto'}
                  style={{
                    transform: reducedMotion
                      ? 'scale(1.02)'
                      : `translate3d(${panX.toFixed(2)}px, ${panY.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`,
                  }}
                  className="h-full w-full object-cover object-center will-change-transform"
                />
              </div>
            );
          })}
        </div>

        {/* Subtle Editorial Scrims for Crisp Typography */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-t from-[#0D1A18]/65 via-transparent to-[#0D1A18]/20"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-10 bg-gradient-to-r from-[#0D1A18]/45 via-transparent to-transparent"
        />

        {/* ================================================================ */}
        {/*  STAGE 1: SPLIT EDITORIAL "REAL / HOUZ" TITLE OVERLAY            */}
        {/* ================================================================ */}
        <div
          aria-hidden={!isExterior}
          className={`pointer-events-none absolute inset-0 z-20 transition-all duration-700 ease-out ${
            isExterior && introReady ? 'translate-y-0 opacity-100' : '-translate-y-3 opacity-0'
          }`}
        >
          <div className="mx-auto flex h-full max-w-[1380px] flex-col justify-center px-6 sm:px-12">
            <div className="grid grid-cols-1 items-center gap-4 md:grid-cols-12">
              <div className="md:col-span-5 md:pl-4">
                <h1
                  style={EDITORIAL_SERIF}
                  className={`text-[64px] font-light leading-[0.94] tracking-[-0.02em] text-white drop-shadow-[0_6px_28px_rgba(10,20,18,0.68)] sm:text-[86px] lg:text-[112px] ${
                    isExterior && introReady && !reducedMotion ? 'hero-real-slide' : ''
                  }`}
                >
                  Real
                </h1>
              </div>
              <div className="md:col-span-2" />
              <div className="md:col-span-5 md:mt-24 md:pl-10">
                <span
                  style={EDITORIAL_SERIF}
                  className={`block text-[64px] font-light leading-[0.94] tracking-[-0.02em] text-[#FFE169] drop-shadow-[0_6px_28px_rgba(18,14,6,0.82)] sm:text-[86px] lg:text-[112px] ${
                    isExterior && introReady && !reducedMotion ? 'hero-houz-slide' : ''
                  }`}
                >
                  Houz
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* ================================================================ */}
        {/*  PASSIVE BOTTOM-LEFT REALHOUZ ARCHITECTURAL CARD (NO BUTTONS)    */}
        {/* ================================================================ */}
        <div className="pointer-events-none absolute bottom-7 left-5 right-5 z-20 mx-auto max-w-[1380px] sm:bottom-9 sm:left-10 sm:right-10">
          <div className="w-full max-w-[440px] rounded-2xl border border-[#FFE169]/25 bg-[#16120B]/86 px-5 py-4 text-white shadow-[0_22px_55px_rgba(12,9,4,0.52)] backdrop-blur-xl">
            <div className="flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-[#FAD643]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#DBB42C] shadow-[0_0_8px_rgba(250,214,67,0.8)]" />
                {activeStage.eyebrow}
              </span>
              <span className="rounded-full border border-[#FFE169]/30 bg-[#926C15]/40 px-2.5 py-0.5 text-[10px] font-semibold tracking-wider text-[#FFE169] tabular-nums">
                {activeStage.step} / 0{total}
              </span>
            </div>

            <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h2
                style={EDITORIAL_SERIF}
                className="text-[32px] font-normal leading-none text-white sm:text-[36px]"
              >
                {activeStage.title}
              </h2>
              <span className="text-[11px] font-medium tracking-wide text-[#F3E2B3]">
                {activeStage.dimensions}
              </span>
            </div>

            <p className="mt-2 text-xs leading-relaxed text-[#F7EFE0]/92 sm:text-[13px]">
              {activeStage.description}
            </p>
          </div>
        </div>

        {/* ================================================================ */}
        {/*  HIGH-CONTRAST WALKTHROUGH SECTION INDICATOR (NON-INTERACTIVE)   */}
        {/* ================================================================ */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute right-5 top-1/2 z-20 hidden -translate-y-1/2 flex-col items-end gap-2.5 md:flex sm:right-8"
        >
          <div className="w-[188px] rounded-2xl border border-[#FFE169]/25 bg-[#16120B]/88 p-2 shadow-[0_20px_50px_rgba(10,8,3,0.52)] backdrop-blur-xl">
            <div className="mb-1.5 px-2.5 pt-0.5 text-[9px] font-bold uppercase tracking-[0.22em] text-[#FAD643]">
              Walkthrough
            </div>
            <div className="flex flex-col gap-1">
              {WALKTHROUGH_STAGES.map((stage, idx) => {
                const isCurrent = idx === activeIdx;
                const isVisited = idx < activeIdx;
                return (
                  <div
                    key={stage.id}
                    className={`flex items-center justify-between gap-2.5 rounded-xl px-2.5 py-1.5 font-sans transition-all duration-300 ${
                      isCurrent
                        ? 'border border-[#FFE169]/40 bg-gradient-to-r from-[#926C15] to-[#B6891E] text-white shadow-[0_4px_16px_rgba(219,180,44,0.35)]'
                        : isVisited
                          ? 'text-[#F3E2B3]'
                          : 'text-white/82'
                    }`}
                  >
                    <span
                      className={`text-[11px] tracking-wide ${
                        isCurrent ? 'font-bold text-white' : 'font-medium'
                      }`}
                    >
                      {stage.railLabel}
                    </span>
                    <span
                      className={`block shrink-0 rounded-full transition-all duration-300 ${
                        isCurrent
                          ? 'h-2 w-2 bg-[#FFE169] ring-2 ring-[#FAD643]/80'
                          : isVisited
                            ? 'h-1.5 w-1.5 bg-[#EDC531]'
                            : 'h-1.5 w-1.5 bg-white/40'
                      }`}
                    />
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-full border border-[#FFE169]/30 bg-[#16120B]/90 px-3.5 py-1 text-[10px] font-bold uppercase tracking-[0.2em] text-[#FFE169] shadow-lg backdrop-blur-md tabular-nums">
            {Math.round(progress * 100)}% TOUR
          </div>
        </div>

        {/* ================================================================ */}
        {/*  PASSIVE SCROLL CUE (FADES OUT AS USER STARTS WALKTHROUGH)       */}
        {/* ================================================================ */}
        {!reducedMotion && (
          <div
            aria-hidden="true"
            className={`pointer-events-none absolute bottom-5 left-1/2 z-20 flex -translate-x-1/2 flex-col items-center gap-1.5 transition-opacity duration-500 ${
              progress < 0.04 ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <span className="rounded-full border border-[#FFE169]/30 bg-[#16120B]/85 px-4 py-1.5 text-[10px] font-semibold uppercase tracking-[0.24em] text-[#FFE169] shadow-lg backdrop-blur-md">
              Scroll to Walk Through
            </span>
          </div>
        )}
      </div>
    </section>
  );
}
