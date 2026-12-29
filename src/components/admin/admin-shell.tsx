'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Activity,
  AlertCircle,
  Bell,
  BookOpen,
  Box,
  Briefcase,
  Building2,
  CalendarCheck,
  CheckSquare,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  Compass,
  Cpu,
  CreditCard,
  ExternalLink,
  FileBarChart2,
  FileCheck2,
  Globe,
  HardHat,
  Info,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Menu,
  Package,
  Search,
  Settings,
  ShieldCheck,
  Star,
  UserCheck,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import BrandWordmark from '@/components/brand-wordmark';
import { canAccessAdminSection } from '@/lib/admin-rbac';
import type { AdminAccountDTO, AdminSectionId } from '@/lib/admin-types';
import DashboardOverviewView from './views/dashboard-overview-view';
import UsersSellersView from './views/users-sellers-view';
import AgentManagement from '@/components/agents/management';
import ProfessionalsView from './views/professionals-view';
import DiscountsView from './views/discounts-view';
import PropertiesDocumentsView from './views/properties-documents-view';
import StudioConstructionView from './views/studio-construction-view';
import CommerceAiSupportView from './views/commerce-ai-support-view';
import ReportsCmsGovernanceView from './views/reports-cms-governance-view';

interface NavItem {
  id: AdminSectionId;
  label: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  badgeKey?: 'pendingSellers' | 'pendingProperties' | 'openTickets';
}

interface NavGroup {
  id: string;
  title: string;
  items: NavItem[];
}

const SIDEBAR_GROUPS: NavGroup[] = [
  {
    id: 'overview',
    title: 'Command Centre',
    items: [{ id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard }],
  },
  {
    id: 'accounts',
    title: 'Accounts & Verification',
    items: [
      { id: 'users', label: 'User Management', icon: Users },
      { id: 'sellers', label: 'Seller Management', icon: Briefcase },
      {
        id: 'seller-approvals',
        label: 'Seller Approval Requests',
        icon: UserCheck,
        badgeKey: 'pendingSellers',
      },
      {
        id: 'professionals',
        label: 'BuildConnect Professionals',
        icon: HardHat,
      },
      { id: 'agents', label: 'Agent Management', icon: UserCheck },
      { id: 'documents', label: 'Document Verification', icon: FileCheck2 },
    ],
  },
  {
    id: 'marketplace',
    title: 'Real Estate Marketplace',
    items: [
      { id: 'properties', label: 'Property Management', icon: Building2 },
      {
        id: 'property-approvals',
        label: 'Property Approval Requests',
        icon: CheckSquare,
        badgeKey: 'pendingProperties',
      },
      { id: 'visits', label: 'Property Visits', icon: CalendarCheck },
      { id: 'discounts', label: 'Discounts & Offers Management', icon: CreditCard },
      { id: 'bookings', label: 'Bookings and Transactions', icon: CreditCard },
    ],
  },
  {
    id: 'architecture',
    title: 'Studio & Construction',
    items: [
      { id: 'studio', label: 'Building Studio Management', icon: Compass },
      { id: 'projects', label: 'Project Management', icon: Box },
      { id: 'construction', label: 'Construction Management', icon: HardHat },
      { id: 'builders', label: 'Builder Management', icon: ShieldCheck },
      { id: 'materials', label: 'Material Management', icon: Package },
      { id: 'labour', label: 'Labour Management', icon: Wrench },
    ],
  },
  {
    id: 'intelligence',
    title: 'Intelligence & Support',
    items: [
      { id: 'ai', label: 'AI Management', icon: Cpu },
      { id: 'reviews', label: 'Reviews and Ratings', icon: Star },
      { id: 'reports', label: 'Reports and Analytics', icon: FileBarChart2 },
      {
        id: 'support',
        label: 'Complaints and Support',
        icon: LifeBuoy,
        badgeKey: 'openTickets',
      },
      { id: 'notifications', label: 'Notifications', icon: Bell },
    ],
  },
  {
    id: 'governance',
    title: 'Content & Governance',
    items: [
      { id: 'cms', label: 'Website Content Management', icon: Globe },
      { id: 'activity-logs', label: 'Admin Activity Logs', icon: Activity },
      { id: 'settings', label: 'Settings', icon: Settings },
    ],
  },
];

export default function AdminShell({
  initialAdmin,
  initialSection = 'dashboard',
  initialFilter = '',
  inactivityTimeoutMinutes = 60,
}: {
  initialAdmin: AdminAccountDTO;
  initialSection?: AdminSectionId;
  initialFilter?: string;
  inactivityTimeoutMinutes?: number;
}) {
  const router = useRouter();
  const [admin, setAdmin] = useState<AdminAccountDTO>(initialAdmin);
  const [activeSection, setActiveSection] = useState<AdminSectionId>(initialSection);
  const [sectionFilter, setSectionFilter] = useState<string>(initialFilter);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    overview: true,
    accounts: true,
    marketplace: true,
    architecture: true,
    intelligence: true,
    governance: true,
  });

  const [badges, setBadges] = useState({
    pendingSellers: 0,
    pendingProperties: 0,
    totalPendingApprovals: 0,
    openTickets: 0,
    unreadNotifications: 0,
  });

  const [toast, setToast] = useState('');
  const [profileOpen, setProfileOpen] = useState(false);
  const [notifPopoverOpen, setNotifPopoverOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchResults, setSearchResults] = useState<Record<string, any[]> | null>(null);
  const [searching, setSearching] = useState(false);

  const lastActivityRef = useRef<number>(Date.now());
  const profileRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLDivElement>(null);

  const notify = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(''), 4800);
    return () => clearTimeout(t);
  }, [toast]);

  const refreshBadges = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/auth/session', { cache: 'no-store' });
      if (res.status === 401) {
        router.replace('/admin/signin?reason=expired');
        return;
      }
      if (!res.ok) return;
      const data = await res.json();
      if (data.admin) setAdmin(data.admin);
      if (data.badges) setBadges(data.badges);
    } catch {
      // ignore transient network errors
    }
  }, [router]);

  useEffect(() => {
    void refreshBadges();
    const poll = setInterval(() => void refreshBadges(), 30000);
    return () => clearInterval(poll);
  }, [refreshBadges]);

  // Client-side inactivity auto-expiry guard
  useEffect(() => {
    const bump = () => {
      lastActivityRef.current = Date.now();
    };
    window.addEventListener('mousemove', bump, { passive: true });
    window.addEventListener('keydown', bump, { passive: true });
    window.addEventListener('click', bump, { passive: true });

    const limitMs = Math.max(5, inactivityTimeoutMinutes) * 60 * 1000;
    const checker = setInterval(() => {
      if (Date.now() - lastActivityRef.current > limitMs) {
        void fetch('/api/admin/auth/session', { method: 'DELETE' }).finally(() => {
          router.replace('/admin/signin?reason=expired');
        });
      }
    }, 20000);

    return () => {
      window.removeEventListener('mousemove', bump);
      window.removeEventListener('keydown', bump);
      window.removeEventListener('click', bump);
      clearInterval(checker);
    };
  }, [inactivityTimeoutMinutes, router]);

  // Close popovers on outside click
  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (profileRef.current && !profileRef.current.contains(target)) setProfileOpen(false);
      if (notifRef.current && !notifRef.current.contains(target)) setNotifPopoverOpen(false);
      if (searchRef.current && !searchRef.current.contains(target)) setSearchOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  // Global search debounce
  useEffect(() => {
    const q = searchQuery.trim();
    if (!q) {
      setSearchResults(null);
      return;
    }
    setSearching(true);
    const t = setTimeout(async () => {
      try {
        const res = await fetch(`/api/admin/overview?q=${encodeURIComponent(q)}`, {
          cache: 'no-store',
        });
        if (res.ok) {
          const data = await res.json();
          setSearchResults(data.results || null);
          setSearchOpen(true);
        }
      } finally {
        setSearching(false);
      }
    }, 200);
    return () => clearTimeout(t);
  }, [searchQuery]);

  const navigateSection = useCallback((section: AdminSectionId, filter = '') => {
    setActiveSection(section);
    setSectionFilter(filter);
    setMobileOpen(false);
    setSearchOpen(false);
    setProfileOpen(false);
    setNotifPopoverOpen(false);
    const url = filter
      ? `/admin?section=${encodeURIComponent(section)}&filter=${encodeURIComponent(filter)}`
      : section === 'dashboard'
        ? '/admin'
        : `/admin?section=${encodeURIComponent(section)}`;
    window.history.replaceState({}, '', url);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  async function handleLogout() {
    await fetch('/api/admin/auth/session', { method: 'DELETE' }).catch(() => {});
    router.replace('/admin/signin');
  }

  const initials = admin.fullName
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const renderSidebarContent = (isMobile = false) => (
    <div className="flex h-full flex-col bg-[#16120B] text-[#FBF8F1]">
      {/* Sidebar Header */}
      <div className="flex h-[68px] items-center justify-between border-b border-[#926C15]/25 px-4">
        {(!collapsed || isMobile) ? (
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="/images/realhouz-icon.svg"
              alt="RealHouz"
              className="h-8 w-8 shrink-0 object-contain"
            />
            <div className="min-w-0">
              <div className="text-base font-bold tracking-tight text-white leading-none">
                Real<span className="text-[#FAD643]">Houz</span>
                <span className="ml-1.5 rounded bg-[#926C15]/30 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#FAD643]">
                  Admin
                </span>
              </div>
              <div className="mt-1 truncate text-[10px] text-[#E6DEC8]/70">
                Control &amp; Governance
              </div>
            </div>
          </div>
        ) : (
          <img
            src="/images/realhouz-icon.svg"
            alt="RealHouz"
            className="mx-auto h-8 w-8 object-contain"
          />
        )}

        {isMobile ? (
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close navigation drawer"
            className="rounded-lg p-1.5 text-[#E6DEC8] hover:bg-white/10"
          >
            <X size={18} />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="rounded-lg border border-[#926C15]/30 bg-[#1C1710] p-1.5 text-[#FAD643] hover:bg-[#926C15] hover:text-white"
          >
            {collapsed ? <ChevronRight size={15} /> : <ChevronLeft size={15} />}
          </button>
        )}
      </div>

      {/* Expandable Navigation Groups (All 24 Items) */}
      <nav aria-label="Admin sidebar navigation" className="flex-1 overflow-y-auto px-2.5 py-3 space-y-3">
        {SIDEBAR_GROUPS.map((group) => {
          const accessibleItems = group.items.filter((item) =>
            canAccessAdminSection(admin, item.id)
          );
          if (accessibleItems.length === 0) return null;
          const isOpen = openGroups[group.id] ?? true;

          return (
            <div key={group.id}>
              {(!collapsed || isMobile) && (
                <button
                  type="button"
                  onClick={() =>
                    setOpenGroups((prev) => ({ ...prev, [group.id]: !isOpen }))
                  }
                  className="mb-1 flex w-full items-center justify-between px-2 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#DBB42C]/80 hover:text-[#FAD643]"
                >
                  <span>{group.title}</span>
                  <ChevronDown
                    size={12}
                    className={`transition-transform ${isOpen ? '' : '-rotate-90'}`}
                  />
                </button>
              )}

              {(isOpen || (collapsed && !isMobile)) && (
                <div className="space-y-0.5">
                  {accessibleItems.map((item) => {
                    const Icon = item.icon;
                    const active = activeSection === item.id;
                    const badgeVal = item.badgeKey ? badges[item.badgeKey] : 0;

                    return (
                      <button
                        key={item.id}
                        type="button"
                        title={collapsed && !isMobile ? item.label : undefined}
                        onClick={() => navigateSection(item.id)}
                        className={`group flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-all ${
                          active
                            ? 'bg-gradient-to-r from-[#926C15] to-[#76550F] text-white shadow-[0_4px_12px_rgba(146,108,21,0.35)] border-l-2 border-[#FAD643]'
                            : 'text-[#E6DEC8]/80 hover:bg-white/8 hover:text-white'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 min-w-0">
                          <Icon
                            size={16}
                            className={`shrink-0 ${
                              active ? 'text-[#FFE169]' : 'text-[#DBB42C]/80 group-hover:text-[#FAD643]'
                            }`}
                          />
                          {(!collapsed || isMobile) && (
                            <span className="truncate">{item.label}</span>
                          )}
                        </span>
                        {(!collapsed || isMobile) && badgeVal > 0 && (
                          <span
                            className={`ml-1.5 rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                              active
                                ? 'bg-[#16120B] text-[#FAD643]'
                                : 'bg-[#926C15] text-white'
                            }`}
                          >
                            {badgeVal}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      {/* Item 24: Dedicated Logout Footer Action */}
      <div className="border-t border-[#926C15]/25 p-2.5">
        <button
          type="button"
          onClick={() => void handleLogout()}
          title={collapsed && !isMobile ? 'Logout' : undefined}
          className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-semibold text-[#FAD643] transition hover:bg-red-950/60 hover:text-red-200"
        >
          <LogOut size={16} className="shrink-0" />
          {(!collapsed || isMobile) && <span>Logout</span>}
        </button>
      </div>
    </div>
  );

  const hasAccessToCurrent = canAccessAdminSection(admin, activeSection);

  return (
    <div className="min-h-screen bg-[#FBF8F1] text-[#1C1710] flex">
      {/* Desktop Collapsible Left Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 transition-all duration-200 sticky top-0 h-screen z-30 ${
          collapsed ? 'w-[68px]' : 'w-[264px]'
        }`}
      >
        {renderSidebarContent(false)}
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 flex lg:hidden bg-black/60 backdrop-blur-xs"
          onClick={() => setMobileOpen(false)}
        >
          <div
            className="h-full w-[280px] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {renderSidebarContent(true)}
          </div>
        </div>
      )}

      {/* Right Workspace Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Navigation Bar */}
        <header className="sticky top-0 z-20 flex h-[68px] items-center justify-between gap-3 border-b border-[#E6DEC8] bg-white/95 px-4 sm:px-6 backdrop-blur-md">
          {/* Left: Mobile Menu + RealHouz Logo & Tagline */}
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open admin menu"
              className="rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] p-2 text-[#1C1710] lg:hidden"
            >
              <Menu size={18} />
            </button>
            <Link href="/admin" onClick={(e) => { e.preventDefault(); navigateSection('dashboard'); }} className="hidden sm:inline-flex items-center">
              <BrandWordmark compact />
            </Link>
          </div>

          {/* Center: Global Search Bar */}
          <div ref={searchRef} className="relative flex-1 max-w-md">
            <div className="flex items-center rounded-xl border border-[#E6DEC8] bg-[#FBF8F1] px-3 py-1.5 focus-within:border-[#926C15] focus-within:bg-white">
              <Search size={15} className="text-[#926C15] shrink-0" />
              <input
                type="search"
                aria-label="Global admin search"
                value={searchQuery}
                onFocus={() => {
                  if (searchResults) setSearchOpen(true);
                }}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search users, sellers, properties, docs, projects, tickets…"
                className="ml-2 w-full bg-transparent text-xs text-[#1C1710] placeholder:text-[#6B5E48] focus:outline-none"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSearchResults(null);
                    setSearchOpen(false);
                  }}
                  aria-label="Clear search"
                  className="text-[#6B5E48] hover:text-[#1C1710]"
                >
                  <X size={13} />
                </button>
              )}
            </div>

            {/* Grouped Global Search Results Dropdown */}
            {searchOpen && searchResults && (
              <div className="absolute left-0 right-0 top-11 z-50 max-h-[72vh] overflow-y-auto rounded-xl border border-[#E6DEC8] bg-white p-3 shadow-2xl">
                <div className="mb-2 flex items-center justify-between border-b border-[#E6DEC8] pb-1.5 text-[11px] font-bold uppercase tracking-wider text-[#926C15]">
                  <span>{searching ? 'Searching…' : 'Global Search Results'}</span>
                  <button type="button" onClick={() => setSearchOpen(false)} className="text-[#6B5E48]">
                    Close
                  </button>
                </div>

                {(
                  [
                    ['users', 'Users', 'users'],
                    ['sellers', 'Sellers', 'sellers'],
                    ['properties', 'Properties', 'properties'],
                    ['documents', 'Documents', 'documents'],
                    ['projects', 'Projects', 'projects'],
                    ['builders', 'Builders', 'builders'],
                    ['bookings', 'Bookings & Transactions', 'bookings'],
                    ['tickets', 'Support Tickets', 'support'],
                  ] as Array<[string, string, AdminSectionId]>
                ).map(([key, label, targetSec]) => {
                  const group = searchResults[key] || [];
                  if (!group.length) return null;
                  return (
                    <div key={key} className="mb-2.5 last:mb-0">
                      <div className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#6B5E48]">
                        {label} ({group.length})
                      </div>
                      {group.map((item: any) => {
                        const primary =
                          item.name || item.companyName || item.subject || item.ownerName || item.id;
                        const secondary =
                          item.email || item.locality || item.propertyName || item.label || item.category || '';
                        return (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => {
                              navigateSection(targetSec, primary);
                              setSearchQuery('');
                            }}
                            className="flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs hover:bg-[#F5EFE0]"
                          >
                            <span className="font-semibold text-[#1C1710] truncate">{primary}</span>
                            <span className="ml-2 text-[11px] text-[#6B5E48] truncate max-w-[170px]">
                              {secondary}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  );
                })}

                {Object.values(searchResults).every((arr) => !arr?.length) && (
                  <p className="py-4 text-center text-xs text-[#6B5E48]">
                    No matching records across RealHouz databases.
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Right: Pending Approvals + Notifications + Admin Profile Dropdown */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Pending Approval Count Pill */}
            <button
              type="button"
              onClick={() =>
                navigateSection(
                  badges.pendingSellers > 0 ? 'seller-approvals' : 'property-approvals'
                )
              }
              title="Pending seller and property approvals"
              className="hidden md:inline-flex items-center gap-1.5 rounded-xl border border-[#E6DEC8] bg-[#F5EFE0] px-3 py-1.5 text-xs font-semibold text-[#1C1710] transition hover:border-[#926C15]"
            >
              <ClipboardCheck size={14} className="text-[#926C15]" />
              <span>Approvals</span>
              <span className="rounded-full bg-[#926C15] px-1.5 py-0.5 text-[10px] font-bold text-white">
                {badges.totalPendingApprovals}
              </span>
            </button>

            {/* Notification Icon with Unread Count */}
            <div ref={notifRef} className="relative">
              <button
                type="button"
                aria-label="Admin notifications"
                onClick={() => setNotifPopoverOpen((o) => !o)}
                className="relative rounded-xl border border-[#E6DEC8] bg-[#FBF8F1] p-2 text-[#1C1710] transition hover:border-[#926C15]"
              >
                <Bell size={16} className="text-[#926C15]" />
                {badges.unreadNotifications > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#926C15] px-1 text-[10px] font-bold text-white">
                    {badges.unreadNotifications}
                  </span>
                )}
              </button>

              {notifPopoverOpen && (
                <div className="absolute right-0 top-11 z-50 w-76 rounded-xl border border-[#E6DEC8] bg-white p-3.5 shadow-2xl">
                  <div className="flex items-center justify-between border-b border-[#E6DEC8] pb-2">
                    <span className="text-xs font-bold text-[#1C1710]">Operational Queue</span>
                    <button
                      type="button"
                      onClick={() => navigateSection('notifications')}
                      className="text-[11px] font-semibold text-[#926C15] hover:underline"
                    >
                      Notification Centre →
                    </button>
                  </div>
                  <div className="mt-2.5 space-y-2 text-xs">
                    <button
                      type="button"
                      onClick={() => navigateSection('seller-approvals')}
                      className="flex w-full items-center justify-between rounded-lg bg-[#FBF8F1] px-3 py-2 hover:bg-[#F5EFE0]"
                    >
                      <span>Pending Seller Verifications</span>
                      <strong className="text-[#926C15]">{badges.pendingSellers}</strong>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateSection('property-approvals')}
                      className="flex w-full items-center justify-between rounded-lg bg-[#FBF8F1] px-3 py-2 hover:bg-[#F5EFE0]"
                    >
                      <span>Pending Property Listings</span>
                      <strong className="text-[#926C15]">{badges.pendingProperties}</strong>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateSection('support')}
                      className="flex w-full items-center justify-between rounded-lg bg-[#FBF8F1] px-3 py-2 hover:bg-[#F5EFE0]"
                    >
                      <span>Open Support Complaints</span>
                      <strong className="text-[#926C15]">{badges.openTickets}</strong>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Admin Profile Image, Name & Dropdown */}
            <div ref={profileRef} className="relative">
              <button
                type="button"
                onClick={() => setProfileOpen((o) => !o)}
                className="flex items-center gap-2 rounded-xl border border-[#E6DEC8] bg-[#FBF8F1] px-2.5 py-1.5 text-left transition hover:border-[#926C15]"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-[#926C15] to-[#76550F] text-xs font-bold text-white">
                  {initials}
                </div>
                <div className="hidden sm:block leading-tight">
                  <div className="text-xs font-bold text-[#1C1710] max-w-[130px] truncate">
                    {admin.fullName}
                  </div>
                  <div className="text-[10px] font-semibold text-[#926C15]">
                    {admin.roleLabel}
                  </div>
                </div>
                <ChevronDown size={14} className="text-[#6B5E48]" />
              </button>

              {profileOpen && (
                <div className="absolute right-0 top-12 z-50 w-60 rounded-xl border border-[#E6DEC8] bg-white p-2 shadow-2xl">
                  <div className="border-b border-[#E6DEC8] px-3 py-2">
                    <div className="text-xs font-bold text-[#1C1710]">{admin.fullName}</div>
                    <div className="text-[11px] text-[#6B5E48] truncate">{admin.email}</div>
                    <span className="mt-1 inline-block rounded bg-[#F5EFE0] px-2 py-0.5 text-[10px] font-bold text-[#926C15]">
                      {admin.roleLabel}
                    </span>
                  </div>
                  <div className="mt-1 space-y-0.5">
                    <button
                      type="button"
                      onClick={() => navigateSection('settings', 'security')}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-[#1C1710] hover:bg-[#F5EFE0]"
                    >
                      <Settings size={14} className="text-[#926C15]" />
                      <span>Settings &amp; 2FA Security</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => navigateSection('activity-logs')}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-[#1C1710] hover:bg-[#F5EFE0]"
                    >
                      <BookOpen size={14} className="text-[#926C15]" />
                      <span>Audit &amp; Login History</span>
                    </button>
                    <Link
                      href="/"
                      target="_blank"
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-[#1C1710] hover:bg-[#F5EFE0]"
                    >
                      <ExternalLink size={14} className="text-[#926C15]" />
                      <span>Open Public RealHouz Site</span>
                    </Link>
                    <button
                      type="button"
                      onClick={() => void handleLogout()}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50"
                    >
                      <LogOut size={14} />
                      <span>Logout</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Content Area */}
        <main className="flex-1 p-4 sm:p-6 lg:p-7 max-w-[1600px] w-full mx-auto">
          {!hasAccessToCurrent ? (
            <div className="rounded-2xl border border-[#E6DEC8] bg-white p-8 text-center shadow-xs">
              <AlertCircle size={32} className="mx-auto text-[#926C15]" />
              <h2 className="mt-3 text-lg font-bold text-[#1C1710]">
                Role Permission Restricted
              </h2>
              <p className="mt-1 text-xs text-[#6B5E48]">
                Your administrative role (<strong>{admin.roleLabel}</strong>) does not have access to this module.
              </p>
              <button
                type="button"
                onClick={() => navigateSection('dashboard')}
                className="mt-4 rounded-lg bg-[#926C15] px-4 py-2 text-xs font-semibold text-white hover:bg-[#76550F]"
              >
                Return to Overview
              </button>
            </div>
          ) : (
            <>
              {activeSection === 'dashboard' && (
                <DashboardOverviewView
                  admin={admin}
                  onNavigate={navigateSection}
                  notify={notify}
                />
              )}

              {(activeSection === 'users' ||
                activeSection === 'sellers' ||
                activeSection === 'seller-approvals') && (
                <UsersSellersView
                  mode={activeSection}
                  admin={admin}
                  initialFilter={sectionFilter}
                  onRefreshBadges={refreshBadges}
                  onNavigate={navigateSection}
                  notify={notify}
                />
              )}

              {activeSection === 'agents' && <AgentManagement />}
              {activeSection === 'professionals' && (
                <ProfessionalsView
                  admin={admin}
                  onRefreshBadges={refreshBadges}
                  notify={notify}
                />
              )}

              {activeSection === 'discounts' && (
                <DiscountsView admin={admin} notify={notify} />
              )}

              {(activeSection === 'properties' ||
                activeSection === 'property-approvals' ||
                activeSection === 'documents') && (
                <PropertiesDocumentsView
                  mode={activeSection}
                  admin={admin}
                  initialFilter={sectionFilter}
                  onRefreshBadges={refreshBadges}
                  notify={notify}
                />
              )}

              {(activeSection === 'studio' ||
                activeSection === 'projects' ||
                activeSection === 'construction' ||
                activeSection === 'builders' ||
                activeSection === 'materials' ||
                activeSection === 'labour') && (
                <StudioConstructionView
                  mode={activeSection}
                  admin={admin}
                  initialFilter={sectionFilter}
                  notify={notify}
                />
              )}

              {(activeSection === 'visits' ||
                activeSection === 'bookings' ||
                activeSection === 'ai' ||
                activeSection === 'reviews' ||
                activeSection === 'support' ||
                activeSection === 'notifications') && (
                <CommerceAiSupportView
                  mode={activeSection}
                  admin={admin}
                  initialFilter={sectionFilter}
                  onRefreshBadges={refreshBadges}
                  notify={notify}
                />
              )}

              {(activeSection === 'reports' ||
                activeSection === 'cms' ||
                activeSection === 'activity-logs' ||
                activeSection === 'settings') && (
                <ReportsCmsGovernanceView
                  mode={activeSection}
                  admin={admin}
                  initialFilter={sectionFilter}
                  onAdminUpdated={setAdmin}
                  notify={notify}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Branded Toast Notification */}
      {toast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-xl border border-[#FAD643]/40 bg-[#16120B] px-4 py-3 text-xs font-medium text-white shadow-2xl"
        >
          <Info size={15} className="text-[#FAD643] shrink-0" />
          <span>{toast}</span>
          <button
            type="button"
            onClick={() => setToast('')}
            aria-label="Dismiss toast"
            className="ml-1 rounded p-0.5 text-[#E6DEC8] hover:text-white"
          >
            <X size={13} />
          </button>
        </div>
      )}
    </div>
  );
}
