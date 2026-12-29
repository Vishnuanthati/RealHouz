'use client';

import { ChevronDown } from 'lucide-react';
import type React from 'react';
import { useEffect, useRef, useState } from 'react';

export interface SecondaryNavDropdownItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
}

export interface SecondaryNavTab {
  id: string;
  label: string;
  icon?: React.ReactNode;
  dropdownItems?: readonly SecondaryNavDropdownItem[];
}

export type SecondaryNavVariant =
  | 'default'
  | 'expand-pill'
  | 'liquid-glass'
  | 'split-glass'
  | 'spotlight-bottom'
  | 'spotlight-up';

export default function SecondaryNavBar({
  ariaLabel,
  tabs,
  activeId,
  onSelect,
  variant = 'default',
}: {
  ariaLabel: string;
  tabs: readonly SecondaryNavTab[];
  activeId: string;
  onSelect: (id: string) => void;
  variant?: SecondaryNavVariant;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const defaultBarRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [indicator, setIndicator] = useState<{ left: number; width: number; top: number; height: number } | null>(null);
  const [openDropdownTabId, setOpenDropdownTabId] = useState<string | null>(null);

  useEffect(() => {
    if (!openDropdownTabId) return;
    const handleOutsideClick = (e: MouseEvent) => {
      if (defaultBarRef.current && !defaultBarRef.current.contains(e.target as Node)) {
        setOpenDropdownTabId(null);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpenDropdownTabId(null);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [openDropdownTabId]);

  useEffect(() => {
    const updateIndicator = () => {
      const container = containerRef.current;
      const activeBtn = tabRefs.current[activeId];
      if (!container || !activeBtn) return;
      setIndicator({
        left: activeBtn.offsetLeft,
        width: activeBtn.offsetWidth,
        top: activeBtn.offsetTop,
        height: activeBtn.offsetHeight,
      });
    };

    updateIndicator();
    const ro = new ResizeObserver(updateIndicator);
    if (containerRef.current) ro.observe(containerRef.current);
    window.addEventListener('resize', updateIndicator);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', updateIndicator);
    };
  }, [activeId, tabs]);

  if (variant === 'expand-pill') {
    return (
      <div className="w-full border-b border-[#E6DEC8] bg-white/95 py-2.5 backdrop-blur-sm">
        <div
          ref={containerRef}
          role="tablist"
          aria-label={ariaLabel}
          className="relative flex w-full flex-wrap items-center gap-2 px-3 sm:flex-nowrap sm:px-6"
        >
          {indicator && (
            <span
              aria-hidden="true"
              style={{
                transform: `translate3d(${indicator.left}px, ${indicator.top}px, 0)`,
                width: `${indicator.width}px`,
                height: `${indicator.height}px`,
              }}
              className="pointer-events-none absolute left-0 top-0 rounded-full bg-[#926C15] shadow-[0_6px_18px_rgba(146,108,21,0.28)] transition-all duration-300 ease-[cubic-bezier(0.34,1.56,0.64,1)]"
            />
          )}
          {tabs.map((tab) => {
            const isActive = tab.id === activeId;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[tab.id] = el;
                }}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onSelect(tab.id)}
                className={`group relative z-10 flex min-w-fit flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-full px-5 py-2.5 text-sm font-semibold transition-all duration-300 ${
                  isActive
                    ? 'scale-[1.01] text-white'
                    : 'text-[#5C4A26] hover:scale-[1.02] hover:bg-[#FBF7EC] hover:text-[#926C15]'
                }`}
              >
                {tab.icon && <span>{tab.icon}</span>}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  if (variant === 'liquid-glass') {
    return (
      <div className="w-full border-b border-[#E6DEC8]/90 bg-gradient-to-b from-white/90 via-[#FAF7F0]/80 to-[#F5EFE0]/70 py-2.5 backdrop-blur-xl">
        <div
          ref={containerRef}
          role="tablist"
          aria-label={ariaLabel}
          className="relative flex w-full flex-wrap items-center gap-1.5 px-3 sm:px-5 lg:flex-nowrap"
        >
          {indicator && (
            <span
              aria-hidden="true"
              style={{
                transform: `translate3d(${indicator.left}px, ${indicator.top}px, 0)`,
                width: `${indicator.width}px`,
                height: `${indicator.height}px`,
              }}
              className="pointer-events-none absolute left-0 top-0 rounded-2xl border border-white/90 bg-gradient-to-b from-white/95 to-[#FBF7EC]/85 shadow-[0_8px_24px_rgba(146,108,21,0.18),inset_0_1px_1px_rgba(255,255,255,1)] backdrop-blur-2xl transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
            />
          )}
          {tabs.map((tab) => {
            const isActive = tab.id === activeId;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[tab.id] = el;
                }}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onSelect(tab.id)}
                className={`group relative z-10 flex min-w-fit flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-2xl px-3.5 py-2.5 text-xs font-semibold transition-all duration-300 sm:text-sm ${
                  isActive
                    ? 'text-[#926C15]'
                    : 'text-[#6B5E48] hover:bg-white/50 hover:text-[#1C1710]'
                }`}
              >
                {tab.icon && (
                  <span className={`transition-transform duration-300 ${isActive ? 'scale-110' : 'group-hover:scale-105'}`}>
                    {tab.icon}
                  </span>
                )}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  if (variant === 'split-glass') {
    return (
      <div className="w-full border-b border-[#E6DEC8] bg-[#FAF7F0]/85 backdrop-blur-lg">
        <div
          ref={containerRef}
          role="tablist"
          aria-label={ariaLabel}
          className="relative flex w-full flex-wrap items-stretch divide-x divide-[#E6DEC8]/60 lg:flex-nowrap"
        >
          {indicator && (
            <span
              aria-hidden="true"
              style={{
                transform: `translate3d(${indicator.left}px, ${indicator.top}px, 0)`,
                width: `${indicator.width}px`,
                height: `${indicator.height}px`,
              }}
              className="pointer-events-none absolute left-0 top-0 border-b-[3px] border-t border-b-[#926C15] border-t-white/90 bg-white/90 shadow-[0_6px_20px_rgba(28,23,16,0.08)] backdrop-blur-md transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
            />
          )}
          {tabs.map((tab) => {
            const isActive = tab.id === activeId;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[tab.id] = el;
                }}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onSelect(tab.id)}
                className={`group relative z-10 flex min-w-fit flex-1 items-center justify-center gap-2 whitespace-nowrap px-3 py-3.5 text-xs font-semibold transition-colors duration-200 sm:text-sm ${
                  isActive
                    ? 'text-[#926C15]'
                    : 'text-[#5C4A26] hover:bg-white/45 hover:text-[#1C1710]'
                }`}
              >
                {tab.icon && (
                  <span className={`transition-transform duration-200 ${isActive ? 'scale-110' : 'group-hover:scale-105'}`}>
                    {tab.icon}
                  </span>
                )}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  if (variant === 'spotlight-up') {
    return (
      <div className="w-full border-b border-[#E6DEC8] bg-white/95 backdrop-blur-sm">
        <div
          ref={containerRef}
          role="tablist"
          aria-label={ariaLabel}
          className="relative flex w-full flex-wrap items-stretch px-2 sm:flex-nowrap sm:px-4"
        >
          {indicator && (
            <span
              aria-hidden="true"
              style={{
                transform: `translate3d(${indicator.left}px, 0, 0)`,
                width: `${indicator.width}px`,
              }}
              className="pointer-events-none absolute bottom-0 left-0 top-0 overflow-hidden transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
            >
              <span className="absolute inset-x-4 bottom-1 top-0 bg-gradient-to-b from-[#926C15]/25 via-[#DBB42C]/10 to-transparent blur-[2px]" />
              <span className="absolute left-2 right-2 top-0 h-[3px] rounded-b-full bg-gradient-to-r from-[#926C15] via-[#FAD643] to-[#926C15] shadow-[0_2px_14px_rgba(146,108,21,0.65)]" />
            </span>
          )}
          {tabs.map((tab) => {
            const isActive = tab.id === activeId;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[tab.id] = el;
                }}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onSelect(tab.id)}
                className={`group relative z-10 flex min-w-fit flex-1 items-center justify-center gap-2 whitespace-nowrap px-4 py-3.5 text-sm font-semibold transition-colors duration-200 sm:px-6 ${
                  isActive
                    ? 'text-[#926C15]'
                    : 'text-[#6B5E48] hover:text-[#1C1710]'
                }`}
              >
                {tab.icon && <span>{tab.icon}</span>}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  if (variant === 'spotlight-bottom') {
    return (
      <div className="w-full border-b border-[#E6DEC8] bg-white/95 backdrop-blur-sm">
        <div
          ref={containerRef}
          role="tablist"
          aria-label={ariaLabel}
          className="relative flex w-full flex-wrap items-stretch px-2 sm:flex-nowrap sm:px-4"
        >
          {indicator && (
            <span
              aria-hidden="true"
              style={{
                transform: `translate3d(${indicator.left}px, 0, 0)`,
                width: `${indicator.width}px`,
              }}
              className="pointer-events-none absolute bottom-0 left-0 top-0 overflow-hidden transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
            >
              <span className="absolute inset-x-4 bottom-0 top-1 bg-gradient-to-t from-[#926C15]/20 via-[#DBB42C]/10 to-transparent blur-[2px]" />
              <span className="absolute bottom-0 left-2 right-2 h-[3px] rounded-t-full bg-gradient-to-r from-[#926C15] via-[#FAD643] to-[#926C15] shadow-[0_-2px_14px_rgba(146,108,21,0.65)]" />
            </span>
          )}
          {tabs.map((tab) => {
            const isActive = tab.id === activeId;
            return (
              <button
                key={tab.id}
                ref={(el) => {
                  tabRefs.current[tab.id] = el;
                }}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => onSelect(tab.id)}
                className={`group relative z-10 flex min-w-fit flex-1 items-center justify-center gap-2 whitespace-nowrap px-4 py-3.5 text-sm font-semibold transition-colors duration-200 sm:px-6 ${
                  isActive
                    ? 'text-[#926C15]'
                    : 'text-[#6B5E48] hover:text-[#1C1710]'
                }`}
              >
                {tab.icon && <span>{tab.icon}</span>}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div ref={defaultBarRef} className="relative z-30 w-full border-b border-[#E6DEC8] bg-white/95 backdrop-blur-sm">
      <div
        role="tablist"
        aria-label={ariaLabel}
        className="flex w-full flex-wrap items-stretch gap-1 px-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:gap-2 sm:px-4 lg:flex-nowrap"
      >
        {tabs.map((tab) => {
          const hasDropdown = Boolean(tab.dropdownItems?.length);
          const isDropdownOpen = openDropdownTabId === tab.id;
          const isActive =
            tab.id === activeId ||
            Boolean(tab.dropdownItems?.some((item) => item.id === activeId));
          return (
            <div key={tab.id} className="relative flex flex-1 min-w-fit">
              <button
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-haspopup={hasDropdown ? 'menu' : undefined}
                aria-expanded={hasDropdown ? isDropdownOpen : undefined}
                onClick={() => {
                  if (hasDropdown) {
                    setOpenDropdownTabId((prev) => (prev === tab.id ? null : tab.id));
                  } else {
                    setOpenDropdownTabId(null);
                    onSelect(tab.id);
                  }
                }}
                className={`group relative flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-t-xl px-4 py-3.5 text-sm font-medium transition-all duration-200 sm:px-5 ${
                  isActive || isDropdownOpen
                    ? 'bg-[#FBF7EC] font-semibold text-[#926C15]'
                    : 'text-[#6B5E48] hover:bg-[#FAF7F0] hover:text-[#1C1710]'
                }`}
              >
                {tab.icon && (
                  <span
                    className={`transition-colors duration-200 ${
                      isActive || isDropdownOpen
                        ? 'text-[#926C15]'
                        : 'text-[#6B5E48] group-hover:text-[#926C15]'
                    }`}
                  >
                    {tab.icon}
                  </span>
                )}
                <span>{tab.label}</span>
                {hasDropdown && (
                  <ChevronDown
                    size={15}
                    className={`transition-transform duration-200 ${
                      isDropdownOpen ? 'rotate-180 text-[#926C15]' : ''
                    }`}
                  />
                )}
                <span
                  aria-hidden="true"
                  className={`absolute bottom-0 left-0 right-0 h-[3px] origin-left rounded-t-full transition-transform duration-200 ${
                    isActive || isDropdownOpen
                      ? 'scale-x-100 bg-[#926C15]'
                      : 'scale-x-0 bg-[#DBB42C] group-hover:scale-x-100'
                  }`}
                />
              </button>

              {hasDropdown && tab.dropdownItems && (
                <div
                  role="menu"
                  aria-label={`${tab.label} options`}
                  className={`absolute left-0 top-full z-50 mt-1.5 min-w-[230px] origin-top rounded-xl border border-[#E6DEC8] bg-white p-1.5 shadow-[0_14px_32px_rgba(28,23,16,0.12)] transition-all duration-150 ${
                    isDropdownOpen
                      ? 'pointer-events-auto translate-y-0 scale-100 opacity-100'
                      : 'pointer-events-none -translate-y-1 scale-95 opacity-0'
                  }`}
                >
                  {tab.dropdownItems.map((item) => {
                    const itemActive = item.id === activeId;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setOpenDropdownTabId(null);
                          onSelect(item.id);
                        }}
                        className={`flex w-full items-center gap-2.5 rounded-lg px-3 py-2.5 text-left text-xs font-semibold transition-colors ${
                          itemActive
                            ? 'bg-[#FAF5E4] text-[#926C15]'
                            : 'text-[#1C1710] hover:bg-[#FAF5E4] hover:text-[#926C15]'
                        }`}
                      >
                        {item.icon && (
                          <span className={itemActive ? 'text-[#926C15]' : 'text-[#6B5E48]'}>
                            {item.icon}
                          </span>
                        )}
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
