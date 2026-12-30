'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { ArrowUpRight, ChevronDown, Handshake, Info, LogOut, Menu, X } from 'lucide-react';
import PartnerRegistration from '@/components/agents/registration';
import BrandWordmark from '@/components/brand-wordmark';
import AuthPanel, { type Identity } from '@/components/auth-panel';
import {
  BUY_CATEGORY_LINKS,
  PropertyMegaMenuItem,
  RENT_CATEGORY_LINKS,
  usePopularMenuLocations,
} from '@/components/nav/property-mega-menu';
import { browserDb, configured } from '@/lib/supabase-browser';

export const DEMO_IDENTITY_KEY = 'buildvista-demo-identity';

const HOME_DROPDOWN_ITEMS = [
  { label: 'About', target: 'about' },
  { label: 'Features', target: 'whats-new' },
  { label: 'Gallery', target: 'gallery' },
  { label: 'Compare', target: 'comparison' },
  { label: 'Process', target: 'process' },
] as const;

const POST_BUY_LINKS = [
  { id: 'sell', label: 'Join RealHouz', href: '/sell' },
  { id: 'studio', label: 'Building Studio', href: '/studio' },
  { id: 'estimation', label: 'Estimation', href: '/estimation' },
  { id: 'buildconnect', label: 'BuildConnect', href: '/buildconnect' },
  { id: 'compare', label: 'Compare', href: '/compare' },
] as const;

export interface OpenAuthOptions {
  targetHref?: string;
  promptNote?: string;
  initialError?: string;
  initialNotice?: string;
  initialAgent?: boolean;
  initialRole?: 'buyer' | 'seller' | 'admin';
  onSuccess?: (user?: Identity, redirectTo?: string) => void;
}

interface SiteShellContextValue {
  user: Identity | null;
  setUser: (u: Identity | null) => void;
  toast: string;
  tell: (msg: string) => void;
  clearToast: () => void;
  openAuth: (opts?: OpenAuthOptions) => void;
  closeAuth: () => void;
  signOut: () => Promise<void>;
  refreshAuthUser: () => Promise<Identity | null>;
  studioPage: string;
  setStudioPage: (page: string) => void;
  registerStudioNavigator: (fn: ((page: string) => void) | null) => void;
  activeHomeSection: string;
  setActiveHomeSection: (id: string) => void;
  scrollHomeSection: (id: string) => void;
  reducedMotion: boolean;
}

const SiteShellContext = createContext<SiteShellContextValue | null>(null);

export function useSiteShell(): SiteShellContextValue {
  const ctx = useContext(SiteShellContext);
  if (!ctx) {
    throw new Error('useSiteShell must be used inside SiteShellProvider');
  }
  return ctx;
}

export function SiteShellProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '/';
  const router = useRouter();
  const isHome = pathname === '/';

  const [user, setUser] = useState<Identity | null>(null);
  const [sessionChecked, setSessionChecked] = useState(false);
  const agentsRoute = pathname === '/agents' || pathname.startsWith('/agents/');
  useEffect(() => {
    if (agentsRoute && sessionChecked && !user) {
      router.replace('/?signin=1&agentsReturn=' + encodeURIComponent(pathname));
    }
  }, [agentsRoute, sessionChecked, user, pathname, router]);
  const [toast, setToast] = useState('');
  const [reducedMotion, setReducedMotion] = useState(false);
  const [authModal, setAuthModal] = useState<OpenAuthOptions | null>(null);
  const [studioPage, setStudioPage] = useState<string>(() =>
    pathname === '/' ? 'home' : pathname.split('/')[1] || 'home'
  );
  const [activeHomeSection, setActiveHomeSection] = useState('hero');

  const studioNavigatorRef = useRef<((page: string) => void) | null>(null);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReducedMotion(mq.matches);
    const onChange = () => setReducedMotion(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (pathname === '/') {
      setStudioPage('home');
    } else {
      setStudioPage(pathname.split('/')[1] || 'home');
    }
  }, [pathname]);

  const refreshAuthUser = useCallback(async (): Promise<Identity | null> => {
    if (!configured) return null;
    const db = browserDb();
    try {
      const {
        data: { user: sbUser },
      } = await db.auth.getUser();
      if (!sbUser) return null;
      const [{ data: profile }, { data: assignments }] = await Promise.all([
        db.from('profiles').select('display_name,is_admin').eq('id', sbUser.id).maybeSingle(),
        db.from('assignments').select('seller_id').eq('seller_id', sbUser.id).eq('active', true).limit(1),
      ]);
      const resolved: Identity = {
        id: sbUser.id,
        name:
          profile?.display_name ||
          String(sbUser.user_metadata?.full_name || sbUser.user_metadata?.name || '').trim() ||
          sbUser.email?.split('@')[0] ||
          'Member',
        role: profile?.is_admin ? 'admin' : assignments?.length ? 'seller' : 'buyer',
        demo: false,
        email: sbUser.email ?? undefined,
      };
      setUser(resolved);
      return resolved;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(DEMO_IDENTITY_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Identity;
        if (parsed?.id) setUser(parsed);
      }
    } catch {
      // ignore storage failures
    }

    void fetch('/api/auth/session', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then(async (d) => {
        if (d?.user) {
          setUser({
            id: d.user.id,
            name: d.user.name,
            role: d.user.role,
            demo: false,
            email: d.user.email,
            professionalCategory: d.user.professionalCategory,
            professionalId: d.user.professionalId,
          });
        } else if (configured) {
          await refreshAuthUser();
        }
      })
      .catch(() => {})
      .finally(() => setSessionChecked(true));

    if (!configured) return;

    let refreshTimer: ReturnType<typeof setTimeout> | undefined;
    const {
      data: { subscription },
    } = browserDb().auth.onAuthStateChange((event, session) => {
      clearTimeout(refreshTimer);
      if (event === 'SIGNED_OUT') {
        setUser(null);
      } else if (event === 'PASSWORD_RECOVERY') {
        router.push('/reset-password');
      } else if (session && (event === 'INITIAL_SESSION' || event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED')) {
        // Let Supabase finish processing the auth event before requesting user data.
        refreshTimer = setTimeout(() => void refreshAuthUser(), 0);
      }
    });

    return () => {
      clearTimeout(refreshTimer);
      subscription.unsubscribe();
    };
  }, [refreshAuthUser, router]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 5500);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    if (!authModal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setAuthModal(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [authModal]);

  const tell = useCallback((msg: string) => setToast(msg), []);
  const clearToast = useCallback(() => setToast(''), []);

  const openAuth = useCallback((opts?: OpenAuthOptions) => {
    setAuthModal(opts ?? {});
  }, []);

  const closeAuth = useCallback(() => {
    setAuthModal(null);
  }, []);

  const signOut = useCallback(async () => {
    const prevRole = user?.role;
    await fetch('/api/auth/session', { method: 'DELETE' }).catch(() => {});
    try {
      sessionStorage.removeItem(DEMO_IDENTITY_KEY);
    } catch {
      // ignore storage failures
    }
    if (user && !user.demo && configured) {
      await browserDb().auth.signOut().catch(() => {});
    }
    setUser(null);
    setToast('Signed out.');
    if (prevRole === 'seller' || prevRole === 'professional' || prevRole === 'agent') {
      router.push('/');
      setAuthModal({ initialRole: 'seller' });
    }
  }, [router, user]);

  const registerStudioNavigator = useCallback((fn: ((page: string) => void) | null) => {
    studioNavigatorRef.current = fn;
  }, []);

  const scrollHomeSection = useCallback(
    (id: string) => {
      setActiveHomeSection(id);
      const target = document.getElementById(id);
      if (!target) return;
      target.scrollIntoView({
        behavior: reducedMotion ? 'auto' : 'smooth',
        block: 'start',
      });
    },
    [reducedMotion]
  );

  const handleAuthDone = useCallback(
    async (u?: Identity, redirectTo?: string) => {
      let resolvedUser = u;
      if (!resolvedUser && configured) {
        resolvedUser = (await refreshAuthUser()) ?? undefined;
      }

      if (resolvedUser) {
        setUser(resolvedUser);
        try {
          if (resolvedUser.demo) {
            sessionStorage.setItem(DEMO_IDENTITY_KEY, JSON.stringify(resolvedUser));
          } else {
            sessionStorage.removeItem(DEMO_IDENTITY_KEY);
          }
        } catch {
          // ignore storage failures
        }
      }

      const activeOpts = authModal;
      setAuthModal(null);

      if (activeOpts?.targetHref === '/agents' || activeOpts?.targetHref?.startsWith('/agents/')) {
        router.push(activeOpts.targetHref);
        return;
      }
      if (resolvedUser?.role === 'agent' && redirectTo === '/agent-dashboard') {
        router.push(redirectTo);
        return;
      }

      if (activeOpts?.onSuccess) {
        activeOpts.onSuccess(resolvedUser, redirectTo);
        return;
      }

      if (activeOpts?.targetHref) {
        const targetId = activeOpts.targetHref.replace(/^\//, '');
        const isNestedOrQuery =
          activeOpts.targetHref.includes('?') || targetId.includes('/');
        if (!isHome && !isNestedOrQuery && studioNavigatorRef.current) {
          studioNavigatorRef.current(targetId);
        } else {
          router.push(activeOpts.targetHref);
        }
        return;
      }

      if (redirectTo) {
        const normalized = redirectTo.replace(/^\//, '');
        if (
          normalized === 'admin' ||
          normalized === 'dashboard' ||
          normalized === 'agent-dashboard' || normalized === 'professional-dashboard'
        ) {
          router.push(`/${normalized}`);
          return;
        }
        if (!isHome && studioNavigatorRef.current) {
          studioNavigatorRef.current(normalized);
        } else {
          router.push(`/${normalized}`);
        }
        return;
      }

      if (resolvedUser) {
        setToast(
          resolvedUser.role === 'buyer'
            ? `Signed in as ${resolvedUser.name}.`
            : `Signed in as ${resolvedUser.name} (${resolvedUser.role}).`
        );
      }
    },
    [authModal, isHome, refreshAuthUser, router]
  );

  const contextValue = useMemo<SiteShellContextValue>(
    () => ({
      user,
      setUser,
      toast,
      tell,
      clearToast,
      openAuth,
      closeAuth,
      signOut,
      refreshAuthUser,
      studioPage,
      setStudioPage,
      registerStudioNavigator,
      activeHomeSection,
      setActiveHomeSection,
      scrollHomeSection,
      reducedMotion,
    }),
    [
      user,
      toast,
      tell,
      clearToast,
      openAuth,
      closeAuth,
      signOut,
      refreshAuthUser,
      studioPage,
      registerStudioNavigator,
      activeHomeSection,
      scrollHomeSection,
      reducedMotion,
    ]
  );

  return (
    <SiteShellContext.Provider value={contextValue}>
      <SiteNavbar studioNavigatorRef={studioNavigatorRef} />
      {agentsRoute && !user ? <p role="status" className="rh-page">Checking sign-in...</p> : children}

      {toast && (
        <div
          role="status"
          className="fixed bottom-6 right-6 z-50 flex items-center gap-3 rounded-2xl border border-[#E6DEC8]/35 bg-[#926C15] px-4 py-3 text-sm text-[#FFFFFF] shadow-2xl"
        >
          <Info size={16} className="shrink-0 text-[#DBB42C]" />
          <span>{toast}</span>
          <button
            type="button"
            onClick={() => setToast('')}
            aria-label="Dismiss notification"
            className="rounded-full p-1 text-[#E6DEC8] hover:bg-white/10 hover:text-white"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {authModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#926C15]/55 p-4 backdrop-blur-sm"
          onClick={() => setAuthModal(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Sign in"
            onClick={(e) => e.stopPropagation()}
            className="modal relative my-auto w-full max-w-[500px] overflow-hidden rounded-3xl border border-[#E6DEC8] bg-white p-0 text-[#1C1710] shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setAuthModal(null)}
              aria-label="Close modal"
              className="absolute right-5 top-5 z-10 flex h-9 w-9 items-center justify-center rounded-full border border-[#E6DEC8] bg-white text-[#926C15] hover:border-[#DBB42C] hover:bg-[#DBB42C] hover:text-white"
            >
              <X size={16} />
            </button>
            <div className="max-h-[88vh] overflow-y-auto">
              <AuthPanel
                promptNote={authModal.promptNote}
                initialError={authModal.initialError}
                initialNotice={authModal.initialNotice}
                initialRole={authModal.initialRole}
                initialAgent={authModal.initialAgent}
                tell={tell}
                onGoRegister={() => {
                  setAuthModal(null);
                  if (!isHome && studioNavigatorRef.current) {
                    studioNavigatorRef.current('sell');
                  } else {
                    router.push('/sell');
                  }
                }}
                onDone={(u, redirectTo) => void handleAuthDone(u, redirectTo)}
              />
            </div>
          </div>
        </div>
      )}
    </SiteShellContext.Provider>
  );
}

function SiteNavbar({
  studioNavigatorRef,
}: {
  studioNavigatorRef: React.MutableRefObject<((page: string) => void) | null>;
}) {
  const pathname = usePathname() || '/';
  const router = useRouter();
  const isHome = pathname === '/';
  const { buyLocations, rentLocations } = usePopularMenuLocations();

  const {
    user,
    openAuth,
    signOut,
    studioPage,
    setStudioPage,
    activeHomeSection,
    setActiveHomeSection,
    scrollHomeSection,
  } = useSiteShell();

  const [partnerOpen, setPartnerOpen] = useState(false);
  useEffect(() => {
    if (isHome && new URLSearchParams(window.location.search).has('partner')) {
      setPartnerOpen(true);
      window.history.replaceState({}, '', window.location.pathname);
    }
  }, [isHome]);
  function openPartnerForm() {
    closeAllMenus();
    setPartnerOpen(true);
  }

  const [optimisticTab, setOptimisticTab] = useState<string | null>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [homeDropdownOpen, setHomeDropdownOpen] = useState(false);
  const [buyMenuOpen, setBuyMenuOpen] = useState(false);
  const [rentMenuOpen, setRentMenuOpen] = useState(false);
  const [mobileHomeOpen, setMobileHomeOpen] = useState(false);
  const [mobileBuyOpen, setMobileBuyOpen] = useState(false);
  const [mobileRentOpen, setMobileRentOpen] = useState(false);

  const homeCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const homeWrapperRef = useRef<HTMLDivElement>(null);
  const homeButtonRef = useRef<HTMLButtonElement>(null);
  const homeLinkRef = useRef<HTMLAnchorElement>(null);
  const homeItemRefs = useRef<(HTMLButtonElement | null)[]>([]);

  // Clear optimistic tab highlight once route or studio page catches up
  useEffect(() => {
    setOptimisticTab(null);
    setMobileOpen(false);
    setHomeDropdownOpen(false);
    setBuyMenuOpen(false);
    setRentMenuOpen(false);
  }, [pathname, studioPage]);

  // Track visible Home sections when on Home route
  useEffect(() => {
    if (!isHome) return;
    const ids = ['hero', ...HOME_DROPDOWN_ITEMS.map((item) => item.target)];
    const elements = ids
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => Boolean(el));

    if (!elements.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible.length > 0) {
          setActiveHomeSection(visible[0].target.id);
        }
      },
      {
        rootMargin: '-20% 0px -45% 0px',
        threshold: [0.05, 0.25, 0.5],
      }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [isHome, setActiveHomeSection]);

  useEffect(() => {
    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (homeWrapperRef.current && !homeWrapperRef.current.contains(target)) {
        setHomeDropdownOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && homeDropdownOpen) {
        setHomeDropdownOpen(false);
        (homeButtonRef.current ?? homeLinkRef.current)?.focus();
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [homeDropdownOpen]);

  useEffect(() => {
    return () => {
      if (homeCloseTimerRef.current) clearTimeout(homeCloseTimerRef.current);
    };
  }, []);

  function openHomeDropdown() {
    if (homeCloseTimerRef.current) {
      clearTimeout(homeCloseTimerRef.current);
      homeCloseTimerRef.current = null;
    }
    setBuyMenuOpen(false);
    setRentMenuOpen(false);
    setHomeDropdownOpen(true);
  }

  function scheduleCloseHomeDropdown() {
    if (homeCloseTimerRef.current) clearTimeout(homeCloseTimerRef.current);
    homeCloseTimerRef.current = setTimeout(() => setHomeDropdownOpen(false), 120);
  }

  function closeAllMenus() {
    setMobileOpen(false);
    setHomeDropdownOpen(false);
    setBuyMenuOpen(false);
    setRentMenuOpen(false);
  }

  function handleMegaMenuNavigate(href: string, tabId: 'buy' | 'rent' | 'agents') {
    closeAllMenus();
    if (!user) {
      openAuth({
        targetHref: href,
        promptNote: 'Sign in as a User, Seller, or Admin before continuing.',
      });
      return;
    }
    setOptimisticTab(tabId);
    if (tabId === 'buy' || tabId === 'rent') {
      setStudioPage(tabId);
    }
    router.push(href);
  }

  function goHomeSection(id: string) {
    closeAllMenus();
    scrollHomeSection(id);
  }

  function handleProtectedRouteClick(e: React.MouseEvent, href: string, tabId: string) {
    closeAllMenus();
    if (tabId !== 'sell' && href !== '/sell' && !user) {
      e.preventDefault();
      openAuth({
        targetHref: href,
        promptNote: 'Sign in as a User, Seller, or Admin before continuing.',
      });
      return;
    }
    setOptimisticTab(tabId);
  }

  function handleStudioTabClick(tabId: string) {
    closeAllMenus();
    if (tabId !== 'sell' && tabId !== 'home' && tabId !== 'auth' && !user) {
      openAuth({
        targetHref: `/${tabId}`,
        promptNote: 'Sign in as a User, Seller, or Admin before continuing.',
      });
      return;
    }
    setOptimisticTab(tabId);
    if (studioNavigatorRef.current) {
      studioNavigatorRef.current(tabId);
    } else {
      window.location.assign(tabId === 'home' ? '/' : `/${tabId}`);
    }
  }

  function handleHomeTriggerKeyDown(e: React.KeyboardEvent<HTMLElement>) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHomeDropdownOpen(true);
      requestAnimationFrame(() => homeItemRefs.current[0]?.focus());
    } else if ((e.key === 'Enter' || e.key === ' ') && isHome && !homeDropdownOpen) {
      e.preventDefault();
      setHomeDropdownOpen(true);
    } else if (e.key === 'Escape') {
      setHomeDropdownOpen(false);
    }
  }

  function handleHomeItemKeyDown(e: React.KeyboardEvent<HTMLElement>, idx: number) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      homeItemRefs.current[(idx + 1) % HOME_DROPDOWN_ITEMS.length]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (idx === 0) {
        setHomeDropdownOpen(false);
        (homeButtonRef.current ?? homeLinkRef.current)?.focus();
      } else {
        homeItemRefs.current[idx - 1]?.focus();
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setHomeDropdownOpen(false);
      (homeButtonRef.current ?? homeLinkRef.current)?.focus();
    }
  }

  const agentsActive = pathname === '/agents' || pathname.startsWith('/agents/');
  const currentTab = optimisticTab ?? (agentsActive ? 'agents' : isHome ? 'home' : studioPage);
  const isHomeTabActive = currentTab === 'home';
  const isDiscoverActive = currentTab === 'discover';
  const isBuyActive =
    currentTab === 'buy' ||
    currentTab === 'plots' ||
    currentTab === 'villas' ||
    pathname.startsWith('/buy/');
  const isRentActive =
    currentTab === 'rent' || pathname === '/rent' || pathname.startsWith('/rent/');
  const isProjectsActive = currentTab === 'projects' || currentTab === 'create-project';

  const workspaceTabId =
    user?.role === 'admin' ? 'admin' : user?.role === 'agent' ? 'agent-dashboard' : user?.role === 'seller' ? 'sell' : 'projects';
  const workspaceHref = `/${workspaceTabId}`;

  return (
    <>
      <header className="fixed left-0 right-0 top-0 z-50 w-full border-b border-[#E6DEC8] bg-white/95 backdrop-blur-md">
        <div className="rh-site-bar mx-auto flex h-[76px] max-w-[1640px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          {/* Left: Persistent Logo + RealHouz Wordmark */}
          <div className="flex shrink-0 items-center justify-self-start">
            <Link
              href="/"
              onClick={(e) => {
                closeAllMenus();
                if (isHome) {
                  e.preventDefault();
                  scrollHomeSection('hero');
                } else {
                  setOptimisticTab('home');
                }
              }}
              className="flex shrink-0 items-center text-left transition hover:opacity-95"
              aria-label="RealHouz Home"
            >
              <BrandWordmark />
            </Link>
          </div>

          {/* Center: Horizontal Navigation Links (hidden on Professional / Shop Owner Dashboard) */}
          {!(user?.role === 'professional' && (pathname === '/professional-dashboard' || pathname === '/dashboard' || studioPage === 'professional-dashboard' || studioPage === 'dashboard')) && (
          <nav
            aria-label="Primary navigation"
            className="hidden h-full items-center justify-self-center gap-3 xl:flex 2xl:gap-4"
          >
            {/* Home Dropdown Wrapper */}
            <div
              ref={homeWrapperRef}
              className="relative flex h-full items-center"
              onMouseEnter={openHomeDropdown}
              onMouseLeave={scheduleCloseHomeDropdown}
              onBlur={(e) => {
                if (!e.currentTarget.contains(e.relatedTarget as Node)) {
                  setHomeDropdownOpen(false);
                }
              }}
            >
              {isHome ? (
                <button
                  ref={homeButtonRef}
                  type="button"
                  onClick={() => {
                    if (homeDropdownOpen) {
                      goHomeSection('hero');
                    } else {
                      setHomeDropdownOpen(true);
                    }
                  }}
                  onKeyDown={handleHomeTriggerKeyDown}
                  aria-expanded={homeDropdownOpen}
                  aria-haspopup="menu"
                  className={`group relative flex h-full items-center gap-1.5 whitespace-nowrap text-[14px] font-medium transition-colors ${
                    isHomeTabActive ? 'text-[#926C15]' : 'text-[#6B5E48] hover:text-[#1C1710]'
                  }`}
                >
                  <span>Home</span>
                  <ChevronDown
                    size={14}
                    strokeWidth={2.2}
                    className={`transition-transform duration-200 ${
                      homeDropdownOpen
                        ? 'rotate-180 text-[#DBB42C]'
                        : isHomeTabActive
                          ? 'text-[#926C15]'
                          : 'text-[#6B5E48]'
                    }`}
                  />
                  <span
                    aria-hidden="true"
                    className={`absolute bottom-0 left-0 right-0 h-[3px] origin-left rounded-t-full transition-transform duration-200 ${
                      isHomeTabActive
                        ? 'scale-x-100 bg-[#926C15]'
                        : homeDropdownOpen
                          ? 'scale-x-100 bg-[#DBB42C]'
                          : 'scale-x-0 bg-[#926C15] group-hover:scale-x-100 group-hover:bg-[#DBB42C]'
                    }`}
                  />
                </button>
              ) : (
                <Link
                  ref={homeLinkRef}
                  href="/"
                  onClick={() => {
                    closeAllMenus();
                    setOptimisticTab('home');
                  }}
                  onKeyDown={handleHomeTriggerKeyDown}
                  aria-expanded={homeDropdownOpen}
                  aria-haspopup="menu"
                  className={`group relative flex h-full items-center gap-1.5 whitespace-nowrap text-[14px] font-medium transition-colors ${
                    isHomeTabActive ? 'text-[#926C15]' : 'text-[#6B5E48] hover:text-[#1C1710]'
                  }`}
                >
                  <span>Home</span>
                  <ChevronDown
                    size={14}
                    strokeWidth={2.2}
                    className={`transition-transform duration-200 ${
                      homeDropdownOpen
                        ? 'rotate-180 text-[#DBB42C]'
                        : isHomeTabActive
                          ? 'text-[#926C15]'
                          : 'text-[#6B5E48]'
                    }`}
                  />
                  <span
                    aria-hidden="true"
                    className={`absolute bottom-0 left-0 right-0 h-[3px] origin-left rounded-t-full transition-transform duration-200 ${
                      isHomeTabActive
                        ? 'scale-x-100 bg-[#926C15]'
                        : homeDropdownOpen
                          ? 'scale-x-100 bg-[#DBB42C]'
                          : 'scale-x-0 bg-[#926C15] group-hover:scale-x-100 group-hover:bg-[#DBB42C]'
                    }`}
                  />
                </Link>
              )}

              <div
                role="menu"
                aria-label="Home page sections"
                className={`absolute left-0 top-full z-50 w-52 pt-2 transition-all duration-200 ease-out ${
                  homeDropdownOpen
                    ? 'pointer-events-auto translate-y-0 opacity-100'
                    : 'pointer-events-none -translate-y-2 opacity-0'
                }`}
              >
                <div className="overflow-hidden rounded-2xl border border-[#E6DEC8] bg-white p-1.5 shadow-[0_18px_40px_rgba(146,108,21,0.14)]">
                  {HOME_DROPDOWN_ITEMS.map((item, idx) => {
                    const isSectionActive = isHome && activeHomeSection === item.target;
                    return isHome ? (
                      <button
                        key={item.target}
                        ref={(el) => {
                          homeItemRefs.current[idx] = el;
                        }}
                        type="button"
                        role="menuitem"
                        tabIndex={homeDropdownOpen ? 0 : -1}
                        onClick={() => goHomeSection(item.target)}
                        onKeyDown={(e) => handleHomeItemKeyDown(e, idx)}
                        className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-[13px] font-medium transition ${
                          isSectionActive
                            ? 'bg-[#FFFFFF] font-semibold text-[#926C15]'
                            : 'text-[#1C1710] hover:bg-[#FFFFFF]/80 hover:text-[#DBB42C]'
                        }`}
                      >
                        <span>{item.label}</span>
                        <span
                          className={`h-1.5 w-1.5 rounded-full transition-opacity ${
                            isSectionActive ? 'bg-[#926C15] opacity-100' : 'bg-[#DBB42C] opacity-0'
                          }`}
                        />
                      </button>
                    ) : (
                      <Link
                        key={item.target}
                        href={`/#${item.target}`}
                        role="menuitem"
                        tabIndex={homeDropdownOpen ? 0 : -1}
                        onClick={() => {
                          closeAllMenus();
                          setOptimisticTab('home');
                        }}
                        onKeyDown={(e) => handleHomeItemKeyDown(e, idx)}
                        className="flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-[13px] font-medium text-[#1C1710] transition hover:bg-[#FFFFFF]/80 hover:text-[#DBB42C]"
                      >
                        <span>{item.label}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Discover */}
            {isHome ? (
              <Link
                href="/discover"
                onClick={(e) => handleProtectedRouteClick(e, '/discover', 'discover')}
                aria-current={isDiscoverActive ? 'page' : undefined}
                className={`group relative flex h-full items-center whitespace-nowrap text-[14px] font-medium transition-colors ${
                  isDiscoverActive ? 'text-[#926C15]' : 'text-[#6B5E48] hover:text-[#1C1710]'
                }`}
              >
                <span>Discover</span>
                <span
                  aria-hidden="true"
                  className={`absolute bottom-0 left-0 right-0 h-[3px] origin-left rounded-t-full transition-transform duration-200 ${
                    isDiscoverActive
                      ? 'scale-x-100 bg-[#926C15]'
                      : 'scale-x-0 bg-[#926C15] group-hover:scale-x-100 group-hover:bg-[#DBB42C]'
                  }`}
                />
              </Link>
            ) : (
              <button
                type="button"
                aria-current={isDiscoverActive ? 'page' : undefined}
                onClick={() => handleStudioTabClick('discover')}
                className={`group relative flex h-full items-center whitespace-nowrap text-[14px] font-medium transition-colors ${
                  isDiscoverActive ? 'text-[#926C15]' : 'text-[#6B5E48] hover:text-[#1C1710]'
                }`}
              >
                <span>Discover</span>
                <span
                  aria-hidden="true"
                  className={`absolute bottom-0 left-0 right-0 h-[3px] origin-left rounded-t-full transition-transform duration-200 ${
                    isDiscoverActive
                      ? 'scale-x-100 bg-[#926C15]'
                      : 'scale-x-0 bg-[#926C15] group-hover:scale-x-100 group-hover:bg-[#DBB42C]'
                  }`}
                />
              </button>
            )}

            {/* Buy / Rent Combined Nav Group with Separate Mega-Menus */}
            <div className="flex h-full items-center gap-1.5">
              <PropertyMegaMenuItem
                mode="Buy"
                isActive={isBuyActive}
                isOpen={buyMenuOpen}
                onOpenChange={(open) => {
                  setBuyMenuOpen(open);
                  if (open) {
                    setRentMenuOpen(false);
                    setHomeDropdownOpen(false);
                  }
                }}
                onNavigate={handleMegaMenuNavigate}
                popularLocations={buyLocations}
              />
              <span aria-hidden="true" className="text-[14px] font-medium text-[#C5B89A]">
                /
              </span>
              <PropertyMegaMenuItem
                mode="Rent"
                isActive={isRentActive}
                isOpen={rentMenuOpen}
                onOpenChange={(open) => {
                  setRentMenuOpen(open);
                  if (open) {
                    setBuyMenuOpen(false);
                    setHomeDropdownOpen(false);
                  }
                }}
                onNavigate={handleMegaMenuNavigate}
                popularLocations={rentLocations}
              />
            </div>

            {/* Sell a Property / Building Studio / Compare */}
            {POST_BUY_LINKS.map((item) => {
              const isActive =
                currentTab === item.id || (item.id === 'studio' && currentTab === 'interior');
              return isHome ? (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={(e) => handleProtectedRouteClick(e, item.href, item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`group relative flex h-full items-center whitespace-nowrap text-[14px] font-medium transition-colors ${
                    isActive ? 'text-[#926C15]' : 'text-[#6B5E48] hover:text-[#1C1710]'
                  }`}
                >
                  <span>{item.label}</span>
                  <span
                    aria-hidden="true"
                    className={`absolute bottom-0 left-0 right-0 h-[3px] origin-left rounded-t-full transition-transform duration-200 ${
                      isActive
                        ? 'scale-x-100 bg-[#926C15]'
                        : 'scale-x-0 bg-[#926C15] group-hover:scale-x-100 group-hover:bg-[#DBB42C]'
                    }`}
                  />
                </Link>
              ) : (
                <button
                  key={item.id}
                  type="button"
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => handleStudioTabClick(item.id)}
                  className={`group relative flex h-full items-center whitespace-nowrap text-[14px] font-medium transition-colors ${
                    isActive ? 'text-[#926C15]' : 'text-[#6B5E48] hover:text-[#1C1710]'
                  }`}
                >
                  <span>{item.label}</span>
                  <span
                    aria-hidden="true"
                    className={`absolute bottom-0 left-0 right-0 h-[3px] origin-left rounded-t-full transition-transform duration-200 ${
                      isActive
                        ? 'scale-x-100 bg-[#926C15]'
                        : 'scale-x-0 bg-[#926C15] group-hover:scale-x-100 group-hover:bg-[#DBB42C]'
                    }`}
                  />
                </button>
              );
            })}

            {/* Projects (Parent Page with in-page horizontal secondary tabs) */}
            {isHome ? (
              <Link
                href="/projects"
                onClick={(e) => handleProtectedRouteClick(e, '/projects', 'projects')}
                aria-current={isProjectsActive ? 'page' : undefined}
                className={`group relative flex h-full items-center whitespace-nowrap text-[14px] font-medium transition-colors ${
                  isProjectsActive ? 'text-[#926C15]' : 'text-[#6B5E48] hover:text-[#1C1710]'
                }`}
              >
                <span>Projects</span>
                <span
                  aria-hidden="true"
                  className={`absolute bottom-0 left-0 right-0 h-[3px] origin-left rounded-t-full transition-transform duration-200 ${
                    isProjectsActive
                      ? 'scale-x-100 bg-[#926C15]'
                      : 'scale-x-0 bg-[#926C15] group-hover:scale-x-100 group-hover:bg-[#DBB42C]'
                  }`}
                />
              </Link>
            ) : (
              <button
                type="button"
                aria-current={isProjectsActive ? 'page' : undefined}
                onClick={() => handleStudioTabClick('projects')}
                className={`group relative flex h-full items-center whitespace-nowrap text-[14px] font-medium transition-colors ${
                  isProjectsActive ? 'text-[#926C15]' : 'text-[#6B5E48] hover:text-[#1C1710]'
                }`}
              >
                <span>Projects</span>
                <span
                  aria-hidden="true"
                  className={`absolute bottom-0 left-0 right-0 h-[3px] origin-left rounded-t-full transition-transform duration-200 ${
                    isProjectsActive
                      ? 'scale-x-100 bg-[#926C15]'
                      : 'scale-x-0 bg-[#926C15] group-hover:scale-x-100 group-hover:bg-[#DBB42C]'
                  }`}
                />
              </button>
            )}
            <Link href="/agents" className="rh-agents-nav" aria-current={agentsActive ? 'page' : undefined}
                onClick={e => handleProtectedRouteClick(e, '/agents', 'agents')}> Agents</Link>
          </nav>
          )}

          {/* Right: Sign In / Active Account + Mobile Menu Toggle */}
          <div
            data-signed-in={Boolean(user)}
            className={`rh-nav-actions col-start-3 flex shrink-0 items-center justify-end justify-self-end gap-2 sm:gap-2.5 ${
              user?.role === 'professional' &&
              (pathname === '/professional-dashboard' ||
                pathname === '/dashboard' ||
                studioPage === 'professional-dashboard' ||
                studioPage === 'dashboard')
                ? 'origin-right scale-105'
                : ''
            }`}
          >
            <button type="button" aria-label="Partner with RealHouz (Broker/Agent)"
              title="Partner with RealHouz (Broker/Agent)" className="rh-partner-trigger" onClick={openPartnerForm}>
              <Handshake size={16}/><span>Partner with RealHouz (Broker/Agent)</span>
            </button>
            {user ? (
              <div className="flex items-center gap-2">
                {isHome || user.role === 'agent' ? (
                  <Link
                    href={workspaceHref}
                    onClick={() => setOptimisticTab(workspaceTabId)}
                    className="inline-flex items-center gap-2 rounded-xl border border-[#E6DEC8] bg-[#FFFFFF] px-2 py-1 text-[12px] font-semibold text-[#1C1710] transition hover:border-[#926C15] sm:px-3 sm:py-1.5"
                    title={`${user.name} workspace`}
                  >
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#926C15] text-[11px] font-bold text-white">
                      {user.name[0]?.toUpperCase() || 'M'}
                    </span>
                    <span className="rh-nav-name hidden max-w-[85px] truncate sm:inline">{user.name}</span>
                    {user.role !== 'buyer' && (
                      <span className="hidden rounded-full bg-white px-2 py-0.5 text-[10px] uppercase tracking-wider text-[#926C15] sm:inline">
                        {user.role}
                      </span>
                    )}
                  </Link>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleStudioTabClick(workspaceTabId)}
                    className="inline-flex items-center gap-2 rounded-xl border border-[#E6DEC8] bg-[#FFFFFF] px-2 py-1 text-[12px] font-semibold text-[#1C1710] transition hover:border-[#926C15] sm:px-3 sm:py-1.5"
                    title={`${user.name} workspace`}
                  >
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#926C15] text-[11px] font-bold text-white">
                      {user.name[0]?.toUpperCase() || 'M'}
                    </span>
                    <span className="rh-nav-name hidden max-w-[85px] truncate sm:inline">{user.name}</span>
                    {user.role !== 'buyer' && (
                      <span className="hidden rounded-full bg-white px-2 py-0.5 text-[10px] uppercase tracking-wider text-[#926C15] sm:inline">
                        {user.role}
                      </span>
                    )}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void signOut()}
                  aria-label="Sign out"
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E6DEC8] bg-white text-[#6B5E48] transition hover:border-[#DBB42C] hover:text-[#DBB42C]"
                >
                  <LogOut size={15} />
                </button>
              </div>
            ) : (
              <form
                action="/"
                method="get"
                onSubmit={(event) => {
                  event.preventDefault();
                  openAuth();
                }}
              >
                <input type="hidden" name="signin" value="1" />
                <button
                  type="submit"
                  className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#E6DEC8] bg-white px-3 py-1.5 text-[12px] font-semibold text-[#1C1710] shadow-xs transition hover:border-[#DBB42C] hover:bg-[#FFFFFF] hover:text-[#1C1710] sm:gap-2 sm:px-4 sm:py-2 sm:text-[13px]"
                >
                  <span className="whitespace-nowrap">Sign In</span>
                  <ArrowUpRight size={15} className="shrink-0 text-[#926C15]" />
                </button>
              </form>
            )}

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E6DEC8] text-[#1C1710] transition hover:bg-[#FFFFFF] sm:h-10 sm:w-10 xl:hidden"
              aria-label="Toggle navigation menu"
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>

        {/* Mobile & Tablet Drawer */}
        {mobileOpen && (
          <div className="border-t border-[#E6DEC8] bg-white px-4 py-4 shadow-lg xl:hidden">
            <div className="flex flex-col gap-1">
              <button className="rh-menu-link" onClick={openPartnerForm}>Partner with RealHouz (Broker/Agent)</button>
              <Link href="/agents" className="rh-menu-link" aria-current={agentsActive ? 'page' : undefined}
                onClick={e => handleProtectedRouteClick(e, '/agents', 'agents')}> Real Estate Agents</Link>
              {isHome ? (
                <>
                  <button
                    type="button"
                    onClick={() => setMobileHomeOpen((prev) => !prev)}
                    aria-expanded={mobileHomeOpen}
                    className="flex items-center justify-between rounded-xl bg-[#FFFFFF] px-4 py-2.5 text-left text-sm font-semibold text-[#926C15]"
                  >
                    <span>Home</span>
                    <ChevronDown
                      size={16}
                      className={`transition-transform duration-200 ${
                        mobileHomeOpen ? 'rotate-180 text-[#DBB42C]' : ''
                      }`}
                    />
                  </button>
                  {mobileHomeOpen && (
                    <div className="ml-3 flex flex-col gap-0.5 border-l-2 border-[#E6DEC8] py-1 pl-3">
                      <button
                        type="button"
                        onClick={() => goHomeSection('hero')}
                        className={`rounded-lg px-3 py-2 text-left text-xs font-medium transition ${
                          activeHomeSection === 'hero'
                            ? 'bg-[#FFFFFF] font-semibold text-[#926C15]'
                            : 'text-[#6B5E48] hover:bg-[#FFFFFF]/60 hover:text-[#1C1710]'
                        }`}
                      >
                        Overview
                      </button>
                      {HOME_DROPDOWN_ITEMS.map((item) => {
                        const isSectionActive = activeHomeSection === item.target;
                        return (
                          <button
                            key={item.target}
                            type="button"
                            onClick={() => goHomeSection(item.target)}
                            className={`rounded-lg px-3 py-2 text-left text-xs font-medium transition ${
                              isSectionActive
                                ? 'bg-[#FFFFFF] font-semibold text-[#926C15]'
                                : 'text-[#6B5E48] hover:bg-[#FFFFFF]/60 hover:text-[#1C1710]'
                            }`}
                          >
                            {item.label}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  <Link
                    href="/discover"
                    onClick={(e) => handleProtectedRouteClick(e, '/discover', 'discover')}
                    className="rounded-xl px-4 py-2.5 text-sm font-medium text-[#1C1710] transition hover:bg-[#FFFFFF] hover:text-[#926C15]"
                  >
                    Discover
                  </Link>

                  <div>
                    <button
                      type="button"
                      onClick={() => setMobileBuyOpen((v) => !v)}
                      className="flex w-full items-center justify-between rounded-xl px-4 py-2.5 text-sm font-medium text-[#1C1710] transition hover:bg-[#FFFFFF] hover:text-[#926C15]"
                    >
                      <span>Buy</span>
                      <ChevronDown
                        size={15}
                        className={`transition-transform ${mobileBuyOpen ? 'rotate-180 text-[#926C15]' : ''}`}
                      />
                    </button>
                    {mobileBuyOpen && (
                      <div className="ml-4 mt-1 flex flex-col gap-0.5 border-l border-[#E6DEC8] pl-3">
                        <button
                          type="button"
                          onClick={() => handleMegaMenuNavigate('/buy', 'buy')}
                          className="rounded-lg px-3 py-1.5 text-left text-xs font-semibold text-[#926C15]"
                        >
                          All Properties for Sale
                        </button>
                        {BUY_CATEGORY_LINKS.map((c) => (
                          <button
                            key={c.href}
                            type="button"
                            onClick={() => handleMegaMenuNavigate(c.href, 'buy')}
                            className="rounded-lg px-3 py-1.5 text-left text-xs font-medium text-[#6B5E48] hover:text-[#1C1710]"
                          >
                            {c.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <button
                      type="button"
                      onClick={() => setMobileRentOpen((v) => !v)}
                      className="flex w-full items-center justify-between rounded-xl px-4 py-2.5 text-sm font-medium text-[#1C1710] transition hover:bg-[#FFFFFF] hover:text-[#926C15]"
                    >
                      <span>Rent</span>
                      <ChevronDown
                        size={15}
                        className={`transition-transform ${mobileRentOpen ? 'rotate-180 text-[#926C15]' : ''}`}
                      />
                    </button>
                    {mobileRentOpen && (
                      <div className="ml-4 mt-1 flex flex-col gap-0.5 border-l border-[#E6DEC8] pl-3">
                        <button
                          type="button"
                          onClick={() => handleMegaMenuNavigate('/rent', 'rent')}
                          className="rounded-lg px-3 py-1.5 text-left text-xs font-semibold text-[#926C15]"
                        >
                          All Rental Properties
                        </button>
                        {RENT_CATEGORY_LINKS.map((c) => (
                          <button
                            key={c.href}
                            type="button"
                            onClick={() => handleMegaMenuNavigate(c.href, 'rent')}
                            className="rounded-lg px-3 py-1.5 text-left text-xs font-medium text-[#6B5E48] hover:text-[#1C1710]"
                          >
                            {c.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {POST_BUY_LINKS.map((item) => (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={(e) => handleProtectedRouteClick(e, item.href, item.id)}
                      className="rounded-xl px-4 py-2.5 text-sm font-medium text-[#1C1710] transition hover:bg-[#FFFFFF] hover:text-[#926C15]"
                    >
                      {item.label}
                    </Link>
                  ))}

                  <Link
                    href="/projects"
                    onClick={(e) => handleProtectedRouteClick(e, '/projects', 'projects')}
                    className="rounded-xl px-4 py-2.5 text-sm font-medium text-[#1C1710] transition hover:bg-[#FFFFFF] hover:text-[#926C15]"
                  >
                    Projects
                  </Link>
                </>
              ) : (
                <>
                  <Link
                    href="/"
                    onClick={() => {
                      closeAllMenus();
                      setOptimisticTab('home');
                    }}
                    className="rounded-xl px-4 py-2.5 text-sm font-medium text-[#1C1710] hover:bg-[#FFFFFF] hover:text-[#926C15]"
                  >
                    Home
                  </Link>
                  <button
                    type="button"
                    onClick={() => handleStudioTabClick('discover')}
                    className={`rounded-xl px-4 py-2.5 text-left text-sm ${
                      currentTab === 'discover'
                        ? 'bg-[#FFFFFF] font-semibold text-[#926C15]'
                        : 'font-medium text-[#1C1710] hover:bg-[#FFFFFF]'
                    }`}
                  >
                    Discover
                  </button>
                  <div>
                    <button
                      type="button"
                      onClick={() => setMobileBuyOpen((v) => !v)}
                      className={`flex w-full items-center justify-between rounded-xl px-4 py-2.5 text-left text-sm ${
                        isBuyActive
                          ? 'bg-[#FFFFFF] font-semibold text-[#926C15]'
                          : 'font-medium text-[#1C1710] hover:bg-[#FFFFFF]'
                      }`}
                    >
                      <span>Buy</span>
                      <ChevronDown
                        size={15}
                        className={`transition-transform ${mobileBuyOpen ? 'rotate-180 text-[#926C15]' : ''}`}
                      />
                    </button>
                    {mobileBuyOpen && (
                      <div className="ml-4 mt-1 flex flex-col gap-0.5 border-l border-[#E6DEC8] pl-3">
                        <button
                          type="button"
                          onClick={() => handleMegaMenuNavigate('/buy', 'buy')}
                          className="rounded-lg px-3 py-1.5 text-left text-xs font-semibold text-[#926C15]"
                        >
                          All Properties for Sale
                        </button>
                        {BUY_CATEGORY_LINKS.map((c) => (
                          <button
                            key={c.href}
                            type="button"
                            onClick={() => handleMegaMenuNavigate(c.href, 'buy')}
                            className="rounded-lg px-3 py-1.5 text-left text-xs font-medium text-[#6B5E48] hover:text-[#1C1710]"
                          >
                            {c.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <button
                      type="button"
                      onClick={() => setMobileRentOpen((v) => !v)}
                      className={`flex w-full items-center justify-between rounded-xl px-4 py-2.5 text-left text-sm ${
                        isRentActive
                          ? 'bg-[#FFFFFF] font-semibold text-[#926C15]'
                          : 'font-medium text-[#1C1710] hover:bg-[#FFFFFF]'
                      }`}
                    >
                      <span>Rent</span>
                      <ChevronDown
                        size={15}
                        className={`transition-transform ${mobileRentOpen ? 'rotate-180 text-[#926C15]' : ''}`}
                      />
                    </button>
                    {mobileRentOpen && (
                      <div className="ml-4 mt-1 flex flex-col gap-0.5 border-l border-[#E6DEC8] pl-3">
                        <button
                          type="button"
                          onClick={() => handleMegaMenuNavigate('/rent', 'rent')}
                          className="rounded-lg px-3 py-1.5 text-left text-xs font-semibold text-[#926C15]"
                        >
                          All Rental Properties
                        </button>
                        {RENT_CATEGORY_LINKS.map((c) => (
                          <button
                            key={c.href}
                            type="button"
                            onClick={() => handleMegaMenuNavigate(c.href, 'rent')}
                            className="rounded-lg px-3 py-1.5 text-left text-xs font-medium text-[#6B5E48] hover:text-[#1C1710]"
                          >
                            {c.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                  {POST_BUY_LINKS.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleStudioTabClick(item.id)}
                      className={`rounded-xl px-4 py-2.5 text-left text-sm ${
                        currentTab === item.id
                          ? 'bg-[#FFFFFF] font-semibold text-[#926C15]'
                          : 'font-medium text-[#1C1710] hover:bg-[#FFFFFF]'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => handleStudioTabClick('projects')}
                    className={`rounded-xl px-4 py-2.5 text-left text-sm ${
                      isProjectsActive
                        ? 'bg-[#FFFFFF] font-semibold text-[#926C15]'
                        : 'font-medium text-[#1C1710] hover:bg-[#FFFFFF]'
                    }`}
                  >
                    Projects
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </header>
      {partnerOpen && <PartnerRegistration onClose={()=>setPartnerOpen(false)}/>}
      <div className="h-[76px] w-full shrink-0" aria-hidden="true" />
    </>
  );
}
