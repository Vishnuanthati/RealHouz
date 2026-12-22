'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowUpRight, ChevronDown, LogOut, Menu, X } from 'lucide-react';
import BrandWordmark from '@/components/brand-wordmark';
import type { Identity } from '@/components/auth-panel';

const HOME_DROPDOWN_ITEMS = [
  { label: 'About', target: 'about' },
  { label: 'Features', target: 'whats-new' },
  { label: 'Gallery', target: 'gallery' },
  { label: 'Compare', target: 'comparison' },
  { label: 'Process', target: 'process' },
];

const POST_BUY_LINKS = [
  { label: 'Join RealHouz', href: '/sell' },
  { label: 'Building Studio', href: '/studio' },
  { label: 'Compare', href: '/compare' },
];

export default function HomeNavbar({
  onScrollTo,
  user = null,
  onOpenAuth,
  onSignOut,
}: {
  onScrollTo: (id: string) => void;
  onOpenConnect?: () => void;
  user?: Identity | null;
  onOpenAuth?: (targetHref?: string) => void;
  onSignOut?: () => void;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [homeDropdownOpen, setHomeDropdownOpen] = useState(false);
  const [mobileHomeOpen, setMobileHomeOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<string>('hero');

  const homeCloseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const homeWrapperRef = useRef<HTMLDivElement>(null);
  const homeButtonRef = useRef<HTMLButtonElement>(null);
  const homeItemRefs = useRef<(HTMLButtonElement | null)[]>([]);

  // Track currently visible Home section so the dropdown highlights it
  useEffect(() => {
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
          setActiveSection(visible[0].target.id);
        }
      },
      {
        rootMargin: '-20% 0px -45% 0px',
        threshold: [0.05, 0.25, 0.5],
      }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  // Close dropdowns on outside click/touch or Escape key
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
        homeButtonRef.current?.focus();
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
    setHomeDropdownOpen(true);
  }

  function scheduleCloseHomeDropdown() {
    if (homeCloseTimerRef.current) clearTimeout(homeCloseTimerRef.current);
    homeCloseTimerRef.current = setTimeout(() => {
      setHomeDropdownOpen(false);
    }, 120);
  }

  function goSection(id: string) {
    setMobileOpen(false);
    setHomeDropdownOpen(false);
    setActiveSection(id);
    onScrollTo(id);
  }

  function handleProtectedRouteClick(e: React.MouseEvent, href: string) {
    setMobileOpen(false);
    setHomeDropdownOpen(false);
    if (!user && onOpenAuth) {
      e.preventDefault();
      onOpenAuth(href);
    }
  }

  function handleHomeTriggerKeyDown(e: React.KeyboardEvent<HTMLButtonElement>) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHomeDropdownOpen(true);
      requestAnimationFrame(() => homeItemRefs.current[0]?.focus());
    } else if (e.key === 'Enter' || e.key === ' ') {
      if (!homeDropdownOpen) {
        e.preventDefault();
        setHomeDropdownOpen(true);
      }
    } else if (e.key === 'Escape') {
      setHomeDropdownOpen(false);
    }
  }

  function handleHomeItemKeyDown(e: React.KeyboardEvent<HTMLButtonElement>, idx: number) {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      homeItemRefs.current[(idx + 1) % HOME_DROPDOWN_ITEMS.length]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (idx === 0) {
        setHomeDropdownOpen(false);
        homeButtonRef.current?.focus();
      } else {
        homeItemRefs.current[idx - 1]?.focus();
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      setHomeDropdownOpen(false);
      homeButtonRef.current?.focus();
    }
  }

  const workspaceHref =
    user?.role === 'admin' ? '/admin' : user?.role === 'seller' ? '/sell' : '/projects';

  return (
    <>
      <header className="fixed left-0 right-0 top-0 z-50 w-full border-b border-[#E6DEC8] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-[76px] max-w-[1400px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8 xl:grid xl:grid-cols-[1fr_auto_1fr]">
          {/* Left: Logo + Animated RealHouz Wordmark */}
          <div className="flex shrink-0 items-center justify-self-start">
            <button
              type="button"
              onClick={() => goSection('hero')}
              className="flex shrink-0 items-center text-left transition hover:opacity-95"
              aria-label="RealHouz Home"
            >
              <BrandWordmark />
            </button>
          </div>

          {/* Center: Clean Horizontal Navigation Links */}
          <nav
            aria-label="Primary navigation"
            className="hidden h-full items-center justify-self-center gap-4 lg:flex lg:gap-5 xl:gap-7"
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
            <button
              ref={homeButtonRef}
              type="button"
              onClick={() => {
                if (homeDropdownOpen) {
                  goSection('hero');
                } else {
                  setHomeDropdownOpen(true);
                }
              }}
              onKeyDown={handleHomeTriggerKeyDown}
              aria-expanded={homeDropdownOpen}
              aria-haspopup="menu"
              className="group relative flex h-full items-center gap-1.5 text-[14px] font-medium text-[#926C15] transition-colors hover:text-[#926C15]"
            >
              <span>Home</span>
              <ChevronDown
                size={14}
                strokeWidth={2.2}
                className={`transition-transform duration-200 ${
                  homeDropdownOpen ? 'rotate-180 text-[#DBB42C]' : 'text-[#926C15]'
                }`}
              />
              <span
                aria-hidden="true"
                className="absolute bottom-0 left-0 right-0 h-[3px] origin-left scale-x-100 rounded-t-full bg-[#926C15] transition-transform duration-200"
              />
            </button>

            <div
              role="menu"
              aria-label="Home page sections"
              className={`absolute left-0 top-full w-52 pt-2 transition-all duration-200 ease-out ${
                homeDropdownOpen
                  ? 'pointer-events-auto translate-y-0 opacity-100'
                  : 'pointer-events-none -translate-y-2 opacity-0'
              }`}
            >
              <div className="overflow-hidden rounded-2xl border border-[#E6DEC8] bg-white p-1.5 shadow-[0_18px_40px_rgba(146,108,21,0.14)]">
                {HOME_DROPDOWN_ITEMS.map((item, idx) => {
                  const isActive = activeSection === item.target;
                  return (
                    <button
                      key={item.target}
                      ref={(el) => {
                        homeItemRefs.current[idx] = el;
                      }}
                      role="menuitem"
                      tabIndex={homeDropdownOpen ? 0 : -1}
                      onClick={() => goSection(item.target)}
                      onKeyDown={(e) => handleHomeItemKeyDown(e, idx)}
                      className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-left text-[13px] font-medium transition ${
                        isActive
                          ? 'bg-[#FFFFFF] font-semibold text-[#926C15]'
                          : 'text-[#1C1710] hover:bg-[#FFFFFF]/80 hover:text-[#DBB42C]'
                      }`}
                    >
                      <span>{item.label}</span>
                      <span
                        className={`h-1.5 w-1.5 rounded-full transition-opacity ${
                          isActive ? 'bg-[#926C15] opacity-100' : 'bg-[#DBB42C] opacity-0'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Discover Route Link */}
          <Link
            href="/discover"
            onClick={(e) => handleProtectedRouteClick(e, '/discover')}
            className="group relative flex h-full items-center whitespace-nowrap text-[14px] font-medium text-[#6B5E48] transition-colors hover:text-[#1C1710]"
          >
            <span>Discover</span>
            <span
              aria-hidden="true"
              className="absolute bottom-0 left-0 right-0 h-[3px] origin-left scale-x-0 rounded-t-full bg-[#926C15] transition-transform duration-200 group-hover:scale-x-100 group-hover:bg-[#DBB42C]"
            />
          </Link>

          {/* Buy Route Link */}
          <Link
            href="/buy"
            onClick={(e) => handleProtectedRouteClick(e, '/buy')}
            className="group relative flex h-full items-center whitespace-nowrap text-[14px] font-medium text-[#6B5E48] transition-colors hover:text-[#1C1710]"
          >
            <span>Buy</span>
            <span
              aria-hidden="true"
              className="absolute bottom-0 left-0 right-0 h-[3px] origin-left scale-x-0 rounded-t-full bg-[#926C15] transition-transform duration-200 group-hover:scale-x-100 group-hover:bg-[#DBB42C]"
            />
          </Link>

          {/* Remaining Route Links + Compare */}
          {POST_BUY_LINKS.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={(e) => handleProtectedRouteClick(e, item.href)}
              className="group relative flex h-full items-center whitespace-nowrap text-[14px] font-medium text-[#6B5E48] transition-colors hover:text-[#1C1710]"
            >
              <span>{item.label}</span>
              <span
                aria-hidden="true"
                className="absolute bottom-0 left-0 right-0 h-[3px] origin-left scale-x-0 rounded-t-full bg-[#926C15] transition-transform duration-200 group-hover:scale-x-100 group-hover:bg-[#DBB42C]"
              />
            </Link>
          ))}

          {/* Projects Route Link */}
          <Link
            href="/projects"
            onClick={(e) => handleProtectedRouteClick(e, '/projects')}
            className="group relative flex h-full items-center whitespace-nowrap text-[14px] font-medium text-[#6B5E48] transition-colors hover:text-[#1C1710]"
          >
            <span>Projects</span>
            <span
              aria-hidden="true"
              className="absolute bottom-0 left-0 right-0 h-[3px] origin-left scale-x-0 rounded-t-full bg-[#926C15] transition-transform duration-200 group-hover:scale-x-100 group-hover:bg-[#DBB42C]"
            />
          </Link>
        </nav>

        {/* Right: Sign In Button (opens inline modal) or Active Account + Mobile Menu Toggle */}
        <div className="flex shrink-0 items-center justify-end justify-self-end gap-2 sm:gap-2.5">
          {user ? (
            <div className="flex items-center gap-2">
              <Link
                href={workspaceHref}
                className="inline-flex items-center gap-2 rounded-xl border border-[#E6DEC8] bg-[#FFFFFF] px-2 py-1 sm:px-3 sm:py-1.5 text-[12px] font-semibold text-[#1C1710] transition hover:border-[#926C15]"
                title={`${user.name} workspace`}
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#926C15] text-[11px] font-bold text-white">
                  {user.name[0]?.toUpperCase() || 'M'}
                </span>
                <span className="hidden sm:inline">{user.name}</span>
                {user.role !== 'buyer' && (
                  <span className="hidden sm:inline rounded-full bg-white px-2 py-0.5 text-[10px] uppercase tracking-wider text-[#926C15]">
                    {user.role}
                  </span>
                )}
              </Link>
              {onSignOut && (
                <button
                  type="button"
                  onClick={onSignOut}
                  aria-label="Sign out"
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E6DEC8] bg-white text-[#6B5E48] transition hover:border-[#DBB42C] hover:text-[#DBB42C]"
                >
                  <LogOut size={15} />
                </button>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onOpenAuth?.()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6DEC8] bg-white px-2.5 py-1.5 text-[12px] font-semibold text-[#1C1710] shadow-xs transition hover:border-[#DBB42C] hover:bg-[#FFFFFF] hover:text-[#1C1710] sm:gap-2 sm:px-4 sm:py-2 sm:text-[13px]"
            >
              <span>Sign In</span>
              <ArrowUpRight size={15} className="text-[#926C15]" />
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#E6DEC8] text-[#1C1710] transition hover:bg-[#FFFFFF] sm:h-10 sm:w-10 lg:hidden"
            aria-label="Toggle navigation menu"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      {/* Mobile & Tablet Drawer */}
      {mobileOpen && (
        <div className="border-t border-[#E6DEC8] bg-white px-4 py-4 shadow-lg lg:hidden">
          <div className="flex flex-col gap-1">
            {/* Mobile Home Accordion */}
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
                  onClick={() => goSection('hero')}
                  className={`rounded-lg px-3 py-2 text-left text-xs font-medium transition ${
                    activeSection === 'hero'
                      ? 'bg-[#FFFFFF] font-semibold text-[#926C15]'
                      : 'text-[#6B5E48] hover:bg-[#FFFFFF]/60 hover:text-[#1C1710]'
                  }`}
                >
                  Overview
                </button>
                {HOME_DROPDOWN_ITEMS.map((item) => {
                  const isActive = activeSection === item.target;
                  return (
                    <button
                      key={item.target}
                      type="button"
                      onClick={() => goSection(item.target)}
                      className={`rounded-lg px-3 py-2 text-left text-xs font-medium transition ${
                        isActive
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
              onClick={(e) => handleProtectedRouteClick(e, '/discover')}
              className="rounded-xl px-4 py-2.5 text-sm font-medium text-[#1C1710] transition hover:bg-[#FFFFFF] hover:text-[#926C15]"
            >
              Discover
            </Link>

            <Link
              href="/buy"
              onClick={(e) => handleProtectedRouteClick(e, '/buy')}
              className="rounded-xl px-4 py-2.5 text-sm font-medium text-[#1C1710] transition hover:bg-[#FFFFFF] hover:text-[#926C15]"
            >
              Buy
            </Link>

            {POST_BUY_LINKS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={(e) => handleProtectedRouteClick(e, item.href)}
                className="rounded-xl px-4 py-2.5 text-sm font-medium text-[#1C1710] transition hover:bg-[#FFFFFF] hover:text-[#926C15]"
              >
                {item.label}
              </Link>
            ))}

            <Link
              href="/projects"
              onClick={(e) => handleProtectedRouteClick(e, '/projects')}
              className="rounded-xl px-4 py-2.5 text-sm font-medium text-[#1C1710] transition hover:bg-[#FFFFFF] hover:text-[#926C15]"
            >
              Projects
            </Link>
          </div>
        </div>
      )}
    </header>
    <div className="h-[76px] w-full shrink-0" aria-hidden="true" />
    </>
  );
}
