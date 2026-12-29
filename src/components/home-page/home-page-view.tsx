'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { CheckCircle2, PhoneCall, Ruler, X } from 'lucide-react';
import HeroSection from './hero-section';
import DiscountCarouselSection from './discount-carousel-section';
import AboutSection from './about-section';
import WhatsNewSection from './whats-new-section';
import GallerySection from './gallery-section';
import ComparisonSection from './comparison-section';
import ProcessSection from './process-section';
import FooterSection from './footer-section';
import { useSiteShell } from '@/components/site-shell';

type NonAuthModal =
  | { kind: 'connect' }
  | { kind: 'requirements' }
  | { kind: 'expert' }
  | { kind: 'legal'; topic: 'Privacy Policy' | 'Terms and Conditions' };

export default function HomePageView() {
  const router = useRouter();
  const { user, openAuth, tell, scrollHomeSection, reducedMotion } = useSiteShell();
  const [modal, setModal] = useState<NonAuthModal | null>(null);

  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [plotSize, setPlotSize] = useState('40 × 50 ft');
  const [buildingType, setBuildingType] = useState('Independent Residence');
  const [timeline, setTimeline] = useState('9–12 Months');
  const [liveCms, setLiveCms] = useState<Record<string, any> | null>(null);

  useEffect(() => {
    fetch('/api/public/platform-sync', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.cms) setLiveCms(d.cms);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const authType = sp.get('type') || hashParams.get('type');
    const codeParam = sp.get('code');
    const authErr =
      sp.get('auth_error') ||
      sp.get('error_description') ||
      hashParams.get('error_description') ||
      sp.get('error') ||
      hashParams.get('error');

    if (authType === 'recovery' || hashParams.get('type') === 'recovery') {
      router.replace(`/reset-password${window.location.search}${window.location.hash}`);
      return;
    }

    if (codeParam || (sp.get('token_hash') && sp.get('type'))) {
      window.location.replace(`/auth/callback${window.location.search}`);
      return;
    }

    const signinParam = sp.get('signin');
    const roleParam = sp.get('role');
    const resetParam = sp.get('reset');

    if (authErr) {
      window.history.replaceState({}, '', window.location.pathname);
      tell(authErr);
      openAuth({ initialError: authErr });
    } else if (signinParam === '1') {
      window.history.replaceState({}, '', window.location.pathname);
      const validRole =
        roleParam === 'seller' || roleParam === 'admin' || roleParam === 'buyer'
          ? roleParam
          : 'buyer';
      const noticeMessage =
        resetParam === '1'
          ? 'Your password has been reset successfully. You can now sign in using your new password.'
          : undefined;
      if (noticeMessage) tell(noticeMessage);
      const destination = sp.get('agentsReturn') || '';
      const targetHref = /^\/agents(?:\/[a-zA-Z0-9-]+)?$/.test(destination) ? destination : undefined;
      openAuth({ targetHref, initialRole: roleParam === 'agent' ? 'seller' : validRole, initialAgent:roleParam === 'agent', initialNotice: noticeMessage });
    }
  }, [openAuth, router, tell]);

  useEffect(() => {
    const hash = window.location.hash.replace(/^#/, '');
    if (!hash) return;
    const timer = setTimeout(() => {
      const target = document.getElementById(hash);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 120);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!modal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setModal(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modal]);

  function guardRoute(href: string) {
    if (!user) {
      openAuth({
        targetHref: href,
        promptNote: 'Please sign in first as a User, Seller, or Admin to open this section.',
      });
      return;
    }
    router.push(href);
  }

  function guardModal(nextModal: NonAuthModal) {
    if (!user) {
      openAuth({
        promptNote: 'Please sign in first as a User, Seller, or Admin to continue.',
        onSuccess: () => setModal(nextModal),
      });
      return;
    }
    setModal(nextModal);
  }

  function handleFormSubmit(e: React.FormEvent, message: string) {
    e.preventDefault();
    setModal(null);
    tell(message);
  }

  return (
    <div className="min-h-screen overflow-x-clip bg-[#FFFFFF] text-[#1C1710] selection:bg-[#DBB42C] selection:text-white">
      {liveCms?.promotional_banners?.bannerEnabled && (
        <div className="mt-[76px] border-b border-[#E6DEC8] bg-[#F5EFE0] px-4 py-2.5 text-center text-xs font-medium text-[#1C1710]">
          <span className="mr-2 rounded bg-[#926C15] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">
            {liveCms.promotional_banners.badge || 'ANNOUNCEMENT'}
          </span>
          <span>{liveCms.promotional_banners.bannerText}</span>
        </div>
      )}
      <main className="home-tab-enter">
        {/* 1. First Screen – Hero Section */}
        <HeroSection
          onExploreGallery={() => scrollHomeSection('gallery')}
          onOpenConnect={() => guardModal({ kind: 'connect' })}
          onGoStudio={() => guardRoute('/studio')}
          reducedMotion={reducedMotion}
        />

        {/* 1B. Exclusive Property Deals Infinite Carousel */}
        <DiscountCarouselSection reducedMotion={reducedMotion} />

        {/* 2. About the Application */}
        <AboutSection reducedMotion={reducedMotion} onNavigate={guardRoute} />

        {/* 3. What's New in Our Application? */}
        <WhatsNewSection onNavigate={guardRoute} />

        {/* 4. Image Cards Section */}
        <GallerySection onNavigate={guardRoute} />

        {/* 5. Comparison with Other Applications ("What Makes Us Different?") */}
        <ComparisonSection
          reducedMotion={reducedMotion}
          onStartProject={() => guardModal({ kind: 'requirements' })}
        />

        {/* 6. Working Process */}
        <ProcessSection
          onOpenConnect={() => guardModal({ kind: 'connect' })}
          onOpenRequirements={() => guardModal({ kind: 'requirements' })}
          onOpenExpert={() => guardModal({ kind: 'expert' })}
          onGoStudio={() => guardRoute('/studio')}
          reducedMotion={reducedMotion}
        />
      </main>

      {/* 7. Footer Section */}
      <FooterSection
        onScrollTo={scrollHomeSection}
        onOpenLegal={(topic) => setModal({ kind: 'legal', topic })}
        onNavigate={guardRoute}
      />

      {/* Interactive Modals (Working Process & Legal Info) */}
      {modal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#926C15]/55 p-4 backdrop-blur-sm"
          onClick={() => setModal(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Dialog"
            onClick={(e) => e.stopPropagation()}
            className="modal relative my-auto w-full max-w-lg rounded-3xl border border-[#E6DEC8] bg-[#FFFFFF] p-7 text-[#1C1710] shadow-2xl"
          >
            <button
              onClick={() => setModal(null)}
              aria-label="Close modal"
              className="absolute right-5 top-5 z-10 flex h-9 w-9 items-center justify-center rounded-full border border-[#E6DEC8] bg-white text-[#926C15] hover:border-[#DBB42C] hover:bg-[#DBB42C] hover:text-white"
            >
              <X size={16} />
            </button>

            {modal.kind === 'connect' && (
              <form
                onSubmit={(e) =>
                  handleFormSubmit(
                    e,
                    'Project enquiry saved locally. Choose Define Requirements or open 3D Studio to continue.'
                  )
                }
              >
                <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#DBB42C]">
                  Connect with Us
                </span>
                <h3 className="mt-2 text-2xl font-semibold text-[#1C1710]">
                  Share Your Project Details
                </h3>
                <p className="mt-1.5 text-sm text-[#4F4535]">
                  Tell us your location and construction goals to start planning.
                </p>
                <div className="mt-5 space-y-3.5">
                  <label className="block text-xs font-semibold text-[#1C1710]">
                    Full Name
                    <input
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Karthik Rao"
                      className="mt-1 w-full rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2.5 text-sm text-[#1C1710] focus:border-[#926C15] focus:outline-none"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-[#1C1710]">
                    City / Location
                    <input
                      required
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder="e.g. Hyderabad, Telangana"
                      className="mt-1 w-full rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2.5 text-sm text-[#1C1710] focus:border-[#926C15] focus:outline-none"
                    />
                  </label>
                  <label className="block text-xs font-semibold text-[#1C1710]">
                    Construction Requirement
                    <select className="mt-1 w-full rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2.5 text-sm text-[#1C1710] focus:border-[#926C15] focus:outline-none">
                      <option>Property Discovery + New Construction</option>
                      <option>Custom Home on Existing Plot</option>
                      <option>Architectural &amp; Cost Estimation</option>
                    </select>
                  </label>
                </div>
                <button
                  type="submit"
                  className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#926C15] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#DBB42C]"
                >
                  <CheckCircle2 size={16} />
                  Submit Details
                </button>
              </form>
            )}

            {modal.kind === 'requirements' && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setModal(null);
                  tell(`Requirements configured (${plotSize}, ${buildingType}).`);
                  router.push('/studio');
                }}
              >
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#DBB42C]">
                  <Ruler size={13} />
                  Define Your Requirements
                </span>
                <h3 className="mt-2 text-2xl font-semibold text-[#1C1710]">
                  Plot, Building &amp; Timeline Brief
                </h3>
                <div className="mt-5 grid gap-3.5 sm:grid-cols-2">
                  <label className="block text-xs font-semibold text-[#1C1710]">
                    Plot Size
                    <select
                      value={plotSize}
                      onChange={(e) => setPlotSize(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E6DEC8] bg-white px-3 py-2.5 text-sm"
                    >
                      <option>30 × 40 ft</option>
                      <option>40 × 50 ft</option>
                      <option>40 × 60 ft</option>
                      <option>50 × 80 ft</option>
                    </select>
                  </label>
                  <label className="block text-xs font-semibold text-[#1C1710]">
                    Building Type
                    <select
                      value={buildingType}
                      onChange={(e) => setBuildingType(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E6DEC8] bg-white px-3 py-2.5 text-sm"
                    >
                      <option>Independent Residence</option>
                      <option>Luxury Villa</option>
                      <option>Multi-Unit Apartment</option>
                      <option>Commercial Building</option>
                    </select>
                  </label>
                  <label className="block text-xs font-semibold text-[#1C1710] sm:col-span-2">
                    Preferred Timeline
                    <select
                      value={timeline}
                      onChange={(e) => setTimeline(e.target.value)}
                      className="mt-1 w-full rounded-xl border border-[#E6DEC8] bg-white px-3 py-2.5 text-sm"
                    >
                      <option>6–9 Months</option>
                      <option>9–12 Months</option>
                      <option>12–18 Months</option>
                    </select>
                  </label>
                </div>
                <button
                  type="submit"
                  className="mt-6 inline-flex w-full items-center justify-center rounded-full bg-[#DBB42C] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#76550F]"
                >
                  Generate Concept in 3D Studio
                </button>
              </form>
            )}

            {modal.kind === 'expert' && (
              <form
                onSubmit={(e) =>
                  handleFormSubmit(
                    e,
                    'Advisor consultation request noted. A construction specialist will review your brief.'
                  )
                }
              >
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#DBB42C]">
                  <PhoneCall size={13} />
                  Construction Advisory
                </span>
                <h3 className="mt-2 text-2xl font-semibold text-[#1C1710]">
                  Talk to Our Construction Advisor
                </h3>
                <p className="mt-1.5 text-sm text-[#4F4535]">
                  Discuss your plot dimensions, preliminary budget estimates and architect approval path.
                </p>
                <div className="mt-5 space-y-3.5">
                  <input
                    required
                    placeholder="Full Name"
                    className="w-full rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2.5 text-sm"
                  />
                  <input
                    required
                    type="email"
                    placeholder="Email Address"
                    className="w-full rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2.5 text-sm"
                  />
                  <textarea
                    rows={3}
                    placeholder="Tell us about your plot location, target built-up area or questions..."
                    className="w-full rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2.5 text-sm"
                  />
                </div>
                <button
                  type="submit"
                  className="mt-6 inline-flex w-full items-center justify-center rounded-full bg-[#DBB42C] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#76550F]"
                >
                  Request Expert Call
                </button>
              </form>
            )}

            {modal.kind === 'legal' && (
              <div>
                <span className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#DBB42C]">
                  RealHouz Studio
                </span>
                <h3 className="mt-2 text-2xl font-semibold text-[#1C1710]">
                  {modal.topic}
                </h3>
                <p className="mt-3 text-sm leading-relaxed text-[#4F4535]">
                  {modal.topic === 'Privacy Policy'
                    ? liveCms?.privacy_policy?.body ||
                      'Form entries and sample configurations submitted in this preview stay local to your browser session unless you sign in to save private projects.'
                    : liveCms?.terms_and_conditions?.body ||
                      'All AI architectural concepts, 2D floor plans, material recommendations, labour projections and cost estimates on the homepage are indicative planning aids and must be reviewed and certified by licensed architects and engineers prior to construction.'}
                </p>
                <div className="mt-6 flex justify-end">
                  <button
                    onClick={() => setModal(null)}
                    className="rounded-full bg-[#926C15] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#DBB42C]"
                  >
                    Close
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
