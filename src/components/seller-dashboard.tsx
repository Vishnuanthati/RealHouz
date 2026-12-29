'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Archive,
  BadgePercent,
  BarChart3,
  Bell,
  BookOpen,
  Building2,
  CalendarCheck,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Edit3,
  Eye,
  FileCheck2,
  FileText,
  Handshake,
  HelpCircle,
  Home,
  Image as ImageIcon,
  LayoutDashboard,
  Loader2,
  LogOut,
  MapPin,
  Menu,
  MessageSquare,
  Pause,
  Play,
  Plus,
  Search,
  Settings,
  Sparkles,
  Star,
  Trash2,
  Upload,
  User,
  Video,
  X,
} from 'lucide-react';
import BrandWordmark from './brand-wordmark';
import { useSiteShell } from './site-shell';
import type { DiscountType } from '@/lib/seller-ecosystem-store';

type SellerModuleId =
  | 'dashboard'
  | 'add-property'
  | 'my-properties'
  | 'draft-properties'
  | 'approval-status'
  | 'discounts'
  | 'enquiries'
  | 'visits'
  | 'offers'
  | 'bookings'
  | 'reviews'
  | 'analytics'
  | 'notifications'
  | 'profile'
  | 'settings'
  | 'support';

const SIDEBAR_ITEMS: Array<{
  id: SellerModuleId;
  label: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'add-property', label: 'Add Property', icon: Plus },
  { id: 'my-properties', label: 'My Properties', icon: Building2 },
  { id: 'draft-properties', label: 'Draft Properties', icon: FileText },
  { id: 'approval-status', label: 'Property Approval Status', icon: FileCheck2 },
  { id: 'discounts', label: 'Discounts & Price Crash', icon: BadgePercent },
  { id: 'enquiries', label: 'Customer Enquiries', icon: MessageSquare },
  { id: 'visits', label: 'Property Visits', icon: CalendarCheck },
  { id: 'offers', label: 'Offers & Negotiations', icon: Handshake },
  { id: 'bookings', label: 'Bookings', icon: BookOpen },
  { id: 'reviews', label: 'Reviews & Ratings', icon: Star },
  { id: 'analytics', label: 'Reports & Analytics', icon: BarChart3 },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'profile', label: 'My Profile', icon: User },
  { id: 'settings', label: 'Account Settings', icon: Settings },
  { id: 'support', label: 'Help & Support', icon: HelpCircle },
];

const DISCOUNT_TYPES: DiscountType[] = [
  'Percentage Discount',
  'Fixed Amount Discount',
  'Price Crash',
  'Festival Offer',
  'Limited-Time Offer',
  'Special Launch Offer',
  'Early Booking Offer',
  'Negotiable Special Price',
];

const VILLA_AMENITIES = [
  'Gated community',
  '24/7 security',
  'CCTV surveillance',
  'Power backup',
  'Water supply',
  'Clubhouse',
  'Gym',
  "Children's play area",
  'Swimming pool',
  'Landscaped garden',
  'Rainwater harvesting',
  'Solar power',
  'EV charging station',
  'Smart home features',
];

function formatInr(n: number): string {
  return `₹${Math.round(n).toLocaleString('en-IN')}`;
}

export default function SellerDashboard() {
  const { user, signOut, tell, openAuth } = useSiteShell();
  const [activeModule, setActiveModule] = useState<SellerModuleId>('dashboard');
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  const [properties, setProperties] = useState<any[]>([]);
  const [stats, setStats] = useState<Record<string, number>>({});
  const [sellerProfile, setSellerProfile] = useState<any>(null);
  const [discounts, setDiscounts] = useState<any[]>([]);
  const [discountStats, setDiscountStats] = useState<Record<string, number>>({});
  const [enquiries, setEnquiries] = useState<any[]>([]);
  const [visits, setVisits] = useState<any[]>([]);
  const [offers, setOffers] = useState<any[]>([]);
  const [bookings, setBookings] = useState<any[]>([]);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [preferences, setPreferences] = useState<any>(null);
  const [reviews, setReviews] = useState<any[]>([]);

  // Add Property state
  const [addKind, setAddKind] = useState<'select' | 'plot' | 'villa'>('select');
  const [approvedAgents, setApprovedAgents] = useState<Array<{ id: string; name: string; city: string; agency: string; demo?: boolean }>>([]);
  useEffect(() => {
    fetch('/api/agents')
      .then((r) => (r.ok ? r.json() : []))
      .then((rows) => {
        if (Array.isArray(rows)) {
          setApprovedAgents(rows.filter((a) => !a.demo));
        }
      })
      .catch(() => {});
  }, []);
  const [propForm, setPropForm] = useState<Record<string, any>>({
    title: '',
    description: '',
    listingType: 'Buy',
    price: '',
    negotiable: 'Yes',
    availabilityStatus: 'Available',
    state: 'Telangana',
    district: 'Hyderabad',
    city: 'Hyderabad',
    locality: '',
    address: '',
    pinCode: '',
    landmark: '',
    ownershipType: 'Freehold',
    listedBy: 'Owner',
    assignedAgentId: '',
    publishContactDetails: true,
    // Plot specs
    plotNumber: '',
    areaUnit: 'Square feet',
    plotAreaSqFt: '',
    widthFt: '40',
    depthFt: '50',
    plotShape: 'Rectangular',
    facing: 'East',
    roadWidthFt: '40',
    roadSides: '1',
    cornerPlot: 'No',
    landType: 'Residential',
    landUse: 'Residential',
    boundaryWall: 'Yes',
    gatedCommunity: 'Yes',
    waterSupply: 'Yes',
    electricity: 'Yes',
    drainage: 'Yes',
    approvalAuthority: 'HMDA',
    // Villa specs
    builtUpAreaSqFt: '',
    carpetAreaSqFt: '',
    floors: '2',
    bedrooms: '4',
    bathrooms: '4',
    balconies: '2',
    furnishingStatus: 'Semi-furnished',
    constructionStatus: 'Ready to move',
    parkingCapacity: '2',
    amenities: ['Gated community', '24/7 security', 'Water supply'],
  });
  const [imageFiles, setImageFiles] = useState<Array<{ file: File; tag: string; preview: string }>>([]);
  const [videoFiles, setVideoFiles] = useState<Array<{ file: File; tag: string }>>([]);
  const [docFiles, setDocFiles] = useState<Record<string, File>>({});

  // My Properties filters & editing
  const [propSearch, setPropSearch] = useState('');
  const [selectedBulkIds, setSelectedBulkIds] = useState<string[]>([]);
  const [editingProp, setEditingProp] = useState<any | null>(null);
  const [editPrice, setEditPrice] = useState('');
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editAvail, setEditAvail] = useState('Available');
  const [editAgentId, setEditAgentId] = useState('');

  // Discount Creation state
  const [discForm, setDiscForm] = useState({
    propertyId: '',
    discountTitle: '',
    discountType: 'Percentage Discount' as DiscountType,
    discountPercentage: '10',
    discountAmount: '',
    finalDiscountedPrice: '',
    offerDescription: '',
    startDateTime: new Date().toISOString().slice(0, 16),
    endDateTime: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 16),
    termsAndConditions: '',
    enabled: true,
  });

  // Analytics date range
  const [analyticsRange, setAnalyticsRange] = useState('30d');

  // Reply drafts
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [counterDrafts, setCounterDrafts] = useState<Record<string, string>>({});

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [propsRes, discRes, interRes] = await Promise.all([
        fetch('/api/seller/properties', { cache: 'no-store' }),
        fetch('/api/seller/discounts', { cache: 'no-store' }),
        fetch('/api/seller/interactions', { cache: 'no-store' }),
      ]);
      if (propsRes.ok) {
        const pd = await propsRes.json();
        setProperties(pd.properties || []);
        setStats(pd.stats || {});
        setSellerProfile(pd.sellerProfile || null);
      }
      if (discRes.ok) {
        const dd = await discRes.json();
        setDiscounts(dd.discounts || []);
        setDiscountStats(dd.stats || {});
      }
      if (interRes.ok) {
        const idata = await interRes.json();
        setEnquiries(idata.enquiries || []);
        setVisits(idata.visits || []);
        setOffers(idata.offers || []);
        setBookings(idata.bookings || []);
        setNotifications(idata.notifications || []);
        setPreferences(idata.preferences || null);
        setReviews(idata.reviews || []);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user && (user.role === 'seller' || user.role === 'admin')) {
      void loadAll();
    } else {
      setLoading(false);
    }
  }, [user, loadAll]);

  // Auto-calculated Plot / Villa prices per sq ft & sq yd
  const enteredPriceNum = Number(propForm.price || 0);
  const enteredAreaNum = Number(propForm.plotAreaSqFt || 0);
  const calcPricePerSqFt =
    enteredPriceNum > 0 && enteredAreaNum > 0 ? Math.round(enteredPriceNum / enteredAreaNum) : 0;
  const calcPricePerSqYd = calcPricePerSqFt > 0 ? calcPricePerSqFt * 9 : 0;

  // Listing Quality Score
  const qualityScore = useMemo(() => {
    let score = 0;
    if (propForm.title?.trim()) score += 15;
    if (propForm.description?.trim().length >= 20) score += 15;
    if (Number(propForm.price) > 0) score += 15;
    if (propForm.locality?.trim() && propForm.address?.trim()) score += 15;
    if (imageFiles.length > 0) score += 15;
    if (videoFiles.length > 0) score += 10;
    if (Object.keys(docFiles).length > 0) score += 15;
    return Math.min(100, score);
  }, [propForm, imageFiles.length, videoFiles.length, docFiles]);

  // Selected property for discount calculation
  const selectedDiscProp = properties.find((p) => p.id === discForm.propertyId);
  const discOrigPrice = selectedDiscProp?.price || 0;

  function handleDiscPctChange(val: string) {
    const pct = Number(val);
    if (discOrigPrice > 0 && Number.isFinite(pct) && pct > 0 && pct < 100) {
      const amt = Math.round((discOrigPrice * pct) / 100);
      setDiscForm((f) => ({
        ...f,
        discountPercentage: val,
        discountAmount: String(amt),
        finalDiscountedPrice: String(discOrigPrice - amt),
      }));
    } else {
      setDiscForm((f) => ({ ...f, discountPercentage: val }));
    }
  }

  function handleDiscAmtChange(val: string) {
    const amt = Number(val);
    if (discOrigPrice > 0 && Number.isFinite(amt) && amt > 0 && amt < discOrigPrice) {
      const pct = ((amt / discOrigPrice) * 100).toFixed(1);
      setDiscForm((f) => ({
        ...f,
        discountAmount: val,
        discountPercentage: pct,
        finalDiscountedPrice: String(discOrigPrice - amt),
      }));
    } else {
      setDiscForm((f) => ({ ...f, discountAmount: val }));
    }
  }

  function handleDiscFinalChange(val: string) {
    const fin = Number(val);
    if (discOrigPrice > 0 && Number.isFinite(fin) && fin > 0 && fin < discOrigPrice) {
      const amt = discOrigPrice - fin;
      const pct = ((amt / discOrigPrice) * 100).toFixed(1);
      setDiscForm((f) => ({
        ...f,
        finalDiscountedPrice: val,
        discountAmount: String(amt),
        discountPercentage: pct,
      }));
    } else {
      setDiscForm((f) => ({ ...f, finalDiscountedPrice: val }));
    }
  }

  async function submitProperty(isDraft: boolean) {
    if (addKind === 'select') return;
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append(
        'payload',
        JSON.stringify({
          isDraft,
          kind: addKind,
          title: propForm.title,
          description: propForm.description,
          listingType: propForm.listingType,
          price: Number(propForm.price || 0),
          locality: propForm.locality,
          district: propForm.district,
          plotAreaSqFt: Number(propForm.plotAreaSqFt || 1200),
          builtUpAreaSqFt: propForm.builtUpAreaSqFt ? Number(propForm.builtUpAreaSqFt) : undefined,
          widthFt: Number(propForm.widthFt || 40),
          depthFt: Number(propForm.depthFt || 50),
          facing: propForm.facing,
          roadWidthFt: Number(propForm.roadWidthFt || 40),
          floors: propForm.floors ? Number(propForm.floors) : undefined,
          bedrooms: propForm.bedrooms ? Number(propForm.bedrooms) : undefined,
          bathrooms: propForm.bathrooms ? Number(propForm.bathrooms) : undefined,
          amenities: propForm.amenities,
          approvalAuthority: propForm.approvalAuthority,
          assignedAgentId: propForm.assignedAgentId || undefined,
          sellerName: sellerProfile?.name || user?.name,
          publishContactDetails: propForm.publishContactDetails,
          commonInfo: {
            state: propForm.state,
            city: propForm.city,
            address: propForm.address,
            pinCode: propForm.pinCode,
            landmark: propForm.landmark,
            ownershipType: propForm.ownershipType,
            listedBy: propForm.listedBy,
          },
          specs: {
            plotNumber: propForm.plotNumber,
            areaUnit: propForm.areaUnit,
            plotShape: propForm.plotShape,
            cornerPlot: propForm.cornerPlot,
            landUse: propForm.landUse,
            furnishingStatus: propForm.furnishingStatus,
            constructionStatus: propForm.constructionStatus,
            parkingCapacity: propForm.parkingCapacity,
          },
          pricing: {
            pricePerSqFt: calcPricePerSqFt,
            pricePerSqYd: calcPricePerSqYd,
            negotiable: propForm.negotiable,
          },
        })
      );

      imageFiles.forEach((img, idx) => {
        fd.append(`image_${img.tag}_${idx}`, img.file);
      });
      videoFiles.forEach((vid, idx) => {
        fd.append(`video_${vid.tag}_${idx}`, vid.file);
      });
      Object.entries(docFiles).forEach(([k, f]) => {
        fd.append(`doc_${k}`, f);
      });

      const res = await fetch('/api/seller/properties', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) {
        tell(data.error || 'Failed to submit property.');
        return;
      }
      tell(data.message);
      setAddKind('select');
      setImageFiles([]);
      setVideoFiles([]);
      setDocFiles({});
      await loadAll();
      setActiveModule(isDraft ? 'draft-properties' : 'my-properties');
    } finally {
      setBusy(false);
    }
  }

  function generateAiSuggestion() {
    const loc = propForm.locality || propForm.district || 'Hyderabad';
    const area = propForm.plotAreaSqFt || '1800';
    const kindLabel = addKind === 'villa' ? 'Luxury Independent Villa' : 'HMDA-Approved Residential Plot';
    setPropForm((prev) => ({
      ...prev,
      title: prev.title || `${kindLabel} in ${loc}`,
      description:
        prev.description ||
        `Well-located ${area} sq.ft ${addKind} in ${loc}, ${prev.district}, featuring ${prev.facing}-facing orientation, ${prev.roadWidthFt} ft approach road, and clear title documentation.`,
    }));
    tell('AI Listing Assistant populated title and description suggestions. Review before submitting.');
  }

  if (!user || (user.role !== 'seller' && user.role !== 'admin')) {
    return (
      <section className="mx-auto max-w-2xl px-4 py-16 text-center">
        <Building2 size={36} className="mx-auto text-[#926C15]" />
        <h1 className="mt-3 text-2xl font-bold text-[#1C1710]">Seller Dashboard</h1>
        <p className="mt-2 text-sm text-[#6B5E48]">
          Sign in through <strong>Others</strong> with your approved Seller credentials to manage properties, discounts, and enquiries.
        </p>
        <button
          type="button"
          onClick={() => openAuth({ initialRole: 'seller' })}
          className="mt-5 rounded-xl bg-[#926C15] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#76550F]"
        >
          Sign In via Others
        </button>
      </section>
    );
  }

  const unreadNotifs = notifications.filter((n) => !n.read).length;
  const eligibleDiscountProps = properties.filter(
    (p) => p.publicationStatus === 'Published' && p.availabilityStatus === 'Available'
  );
  const filteredProps = properties.filter((p) =>
    `${p.id} ${p.name} ${p.locality} ${p.district}`.toLowerCase().includes(propSearch.toLowerCase())
  );

  function exportAnalyticsCsv() {
    const header = ['Property ID', 'Name', 'Kind', 'Price', 'Views', 'Shortlisted', 'Enquiries', 'Visits', 'Status'];
    const rows = properties.map((p) => [
      p.id,
      p.name,
      p.kind,
      String(p.price),
      String(p.liveViewsCount || 0),
      String(p.liveShortlistedCount || 0),
      String(p.liveEnquiriesCount || 0),
      String(p.liveVisitsCount || 0),
      p.publicationStatus,
    ]);
    const csv = [header, ...rows].map((r) => r.map((c) => `"${c}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `realhouz-seller-analytics-${analyticsRange}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="min-h-screen bg-[#FBF8F1] text-[#1C1710]">
      {/* Seller Top Navigation Bar */}
      <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-[#E6DEC8] bg-white px-4 sm:px-6">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            className="rounded-lg border border-[#E6DEC8] p-2 lg:hidden"
            aria-label="Toggle sidebar"
          >
            <Menu size={18} />
          </button>
          <BrandWordmark compact />
          <span className="hidden rounded-full bg-[#F5EFE0] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#926C15] sm:inline-flex">
            Seller Workspace
          </span>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setActiveModule('notifications')}
            className="relative rounded-xl border border-[#E6DEC8] bg-[#FBF8F1] p-2 text-[#4F4535] hover:border-[#926C15]"
            aria-label="Notifications"
          >
            <Bell size={17} />
            {unreadNotifs > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#926C15] text-[10px] font-bold text-white">
                {unreadNotifs}
              </span>
            )}
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setProfileMenuOpen((o) => !o)}
              className="flex items-center gap-2 rounded-xl border border-[#E6DEC8] bg-white px-3 py-1.5 text-xs font-semibold"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#926C15] text-white">
                {(sellerProfile?.name || user.name || 'S').slice(0, 1).toUpperCase()}
              </span>
              <div className="hidden text-left sm:block">
                <div className="flex items-center gap-1 font-bold text-[#1C1710]">
                  {sellerProfile?.name || user.name}
                  <CheckCircle2 size={12} className="text-emerald-600" />
                </div>
                <div className="text-[10px] text-[#6B5E48]">Verified Seller</div>
              </div>
              <ChevronDown size={14} className="text-[#6B5E48]" />
            </button>

            {profileMenuOpen && (
              <div className="absolute right-0 mt-2 w-48 rounded-xl border border-[#E6DEC8] bg-white p-1.5 shadow-xl text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setActiveModule('profile');
                    setProfileMenuOpen(false);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left hover:bg-[#FBF8F1]"
                >
                  <User size={14} /> My Profile
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveModule('settings');
                    setProfileMenuOpen(false);
                  }}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left hover:bg-[#FBF8F1]"
                >
                  <Settings size={14} /> Account Settings
                </button>
                <button
                  type="button"
                  onClick={() => void signOut()}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left font-semibold text-red-700 hover:bg-red-50"
                >
                  <LogOut size={14} /> Logout
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="flex">
        {/* Collapsible Sidebar */}
        <aside
          className={`${
            mobileOpen ? 'fixed inset-y-0 left-0 z-40 block' : 'hidden'
          } lg:block shrink-0 border-r border-[#E6DEC8] bg-[#16120B] text-[#FBF8F1] transition-all ${
            collapsed ? 'w-16' : 'w-64'
          }`}
        >
          <div className="flex items-center justify-between border-b border-[#926C15]/25 px-3 py-3">
            {!collapsed && (
              <span className="text-[10px] font-bold uppercase tracking-[0.16em] text-[#DBB42C]">
                Seller Menu
              </span>
            )}
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              className="hidden rounded-lg p-1 text-[#DBB42C] hover:bg-white/10 lg:block"
              aria-label="Collapse sidebar"
            >
              {collapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
            </button>
          </div>
          <nav className="space-y-0.5 p-2">
            {SIDEBAR_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeModule === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveModule(item.id);
                    setMobileOpen(false);
                  }}
                  title={collapsed ? item.label : undefined}
                  className={`flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-medium transition ${
                    active
                      ? 'bg-[#926C15] text-white shadow-sm'
                      : 'text-[#E6DEC8]/85 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon size={15} className="shrink-0" />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => void signOut()}
              className="mt-2 flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-left text-xs font-semibold text-[#DBB42C] hover:bg-red-950/60"
            >
              <LogOut size={15} className="shrink-0" />
              {!collapsed && <span>Logout</span>}
            </button>
          </nav>
        </aside>

        {/* Main Content Area */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          {loading ? (
            <div className="flex min-h-[50vh] items-center justify-center">
              <Loader2 size={24} className="animate-spin text-[#926C15]" />
            </div>
          ) : (
            <div className="mx-auto max-w-[1300px] space-y-6">
              {/* 1. DASHBOARD OVERVIEW */}
              {activeModule === 'dashboard' && (
                <div className="space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h1 className="text-2xl font-bold text-[#1C1710]">Seller Dashboard Overview</h1>
                      <p className="text-xs text-[#6B5E48]">
                        Real-time property inventory, discount performance, and customer engagement metrics.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setAddKind('select');
                        setActiveModule('add-property');
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#926C15] px-4 py-2 text-xs font-semibold text-white hover:bg-[#76550F]"
                    >
                      <Plus size={14} /> Add Property
                    </button>
                  </div>

                  {/* 18 Database-Backed KPI Cards */}
                  <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
                    {[
                      ['Total Uploaded', stats.totalUploaded ?? 0],
                      ['Total Plots', stats.totalPlots ?? 0],
                      ['Total Villas', stats.totalVillas ?? 0],
                      ['Published', stats.published ?? 0],
                      ['Pending Approval', stats.pendingApprovals ?? 0],
                      ['Rejected', stats.rejected ?? 0],
                      ['Drafts', stats.drafts ?? 0],
                      ['Available', stats.available ?? 0],
                      ['Sold / Rented', stats.sold ?? 0],
                      ['Active Discounts', stats.activeDiscounts ?? 0],
                      ['Upcoming Discounts', stats.upcomingDiscounts ?? 0],
                      ['Expired Discounts', stats.expiredDiscounts ?? 0],
                      ['Property Views', stats.totalViews ?? 0],
                      ['Shortlisted', stats.totalShortlisted ?? 0],
                      ['Enquiries', stats.totalEnquiries ?? 0],
                      ['Scheduled Visits', stats.scheduledVisits ?? 0],
                      ['Offers Received', stats.offersReceived ?? 0],
                      ['Confirmed Bookings', stats.confirmedBookings ?? 0],
                    ].map(([label, val]) => (
                      <div
                        key={String(label)}
                        className="rounded-xl border border-[#E6DEC8] bg-white px-4 py-3 shadow-xs"
                      >
                        <span className="text-[11px] font-semibold text-[#6B5E48]">{label}</span>
                        <div className="mt-1 text-xl font-bold text-[#1C1710]">{val}</div>
                      </div>
                    ))}
                  </div>

                  {/* Interactive Charts Section (Data-Driven) */}
                  <div className="grid gap-4 lg:grid-cols-2">
                    <div className="rounded-2xl border border-[#E6DEC8] bg-white p-5 shadow-xs">
                      <h2 className="text-sm font-bold text-[#1C1710]">
                        Property Views &amp; Enquiries by Listing
                      </h2>
                      <div className="mt-4 space-y-2.5 text-xs">
                        {properties.slice(0, 5).map((p) => {
                          const views = p.liveViewsCount || 0;
                          const maxV = Math.max(1, ...properties.map((x) => x.liveViewsCount || 1));
                          return (
                            <div key={p.id} className="space-y-1">
                              <div className="flex justify-between">
                                <span className="truncate font-semibold">{p.name}</span>
                                <span className="text-[#6B5E48]">
                                  {views} views · {p.liveEnquiriesCount || 0} enquiries
                                </span>
                              </div>
                              <div className="h-2 overflow-hidden rounded-full bg-[#F5EFE0]">
                                <div
                                  className="h-full rounded-full bg-[#926C15]"
                                  style={{ width: `${Math.max(4, Math.round((views / maxV) * 100))}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                        {properties.length === 0 && (
                          <p className="text-[#6B5E48]">Upload properties to view live engagement charts.</p>
                        )}
                      </div>
                    </div>

                    <div className="rounded-2xl border border-[#E6DEC8] bg-white p-5 shadow-xs">
                      <h2 className="text-sm font-bold text-[#1C1710]">
                        Discount &amp; Visit Conversion Overview
                      </h2>
                      <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                        <div className="rounded-xl bg-[#FBF8F1] p-3">
                          <span className="text-[#6B5E48]">Active Offer Savings</span>
                          <div className="mt-1 text-lg font-bold text-[#926C15]">
                            {formatInr(
                              discounts
                                .filter((d) => d.status === 'Active')
                                .reduce((s, d) => s + (d.totalSavings || 0), 0)
                            )}
                          </div>
                        </div>
                        <div className="rounded-xl bg-[#FBF8F1] p-3">
                          <span className="text-[#6B5E48]">Completed Visits</span>
                          <div className="mt-1 text-lg font-bold text-[#1C1710]">
                            {visits.filter((v) => v.status === 'Completed').length}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* 2. ADD PROPERTY */}
              {activeModule === 'add-property' && (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h1 className="text-2xl font-bold text-[#1C1710]">Add Property</h1>
                      <p className="text-xs text-[#6B5E48]">
                        Select Plot or Villa to upload specifications, images, videos, and verification documents.
                      </p>
                    </div>
                    {addKind !== 'select' && (
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-[#F5EFE0] px-3 py-1 text-xs font-bold text-[#926C15]">
                          Listing Quality Score: {qualityScore}%
                        </span>
                        <button
                          type="button"
                          onClick={generateAiSuggestion}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6DEC8] bg-white px-3 py-1.5 text-xs font-semibold text-[#926C15] hover:border-[#926C15]"
                        >
                          <Sparkles size={13} /> AI Listing Assistant
                        </button>
                      </div>
                    )}
                  </div>

                  {addKind === 'select' ? (
                    <div className="grid gap-5 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => setAddKind('plot')}
                        className="rounded-2xl border-2 border-[#E6DEC8] bg-white p-8 text-left shadow-xs transition hover:border-[#926C15] hover:bg-[#F5EFE0]/40"
                      >
                        <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-[#926C15] text-2xl text-white">
                          📐
                        </span>
                        <h2 className="mt-4 text-xl font-bold text-[#1C1710]">Add Plot</h2>
                        <p className="mt-1 text-xs text-[#6B5E48]">
                          Upload residential, commercial, or mixed-use land with dimensions, facing, road width, and approvals.
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => setAddKind('villa')}
                        className="rounded-2xl border-2 border-[#E6DEC8] bg-white p-8 text-left shadow-xs transition hover:border-[#926C15] hover:bg-[#F5EFE0]/40"
                      >
                        <span className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-[#16120B] text-2xl text-[#DBB42C]">
                          🏡
                        </span>
                        <h2 className="mt-4 text-xl font-bold text-[#1C1710]">Add Villa</h2>
                        <p className="mt-1 text-xs text-[#6B5E48]">
                          Upload independent or gated-community villas with floor details, amenities, interior photos, and walkthrough videos.
                        </p>
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-5 rounded-2xl border border-[#E6DEC8] bg-white p-6 shadow-xs">
                      <div className="flex items-center justify-between border-b border-[#E6DEC8] pb-3">
                        <h2 className="text-lg font-bold text-[#1C1710]">
                          {addKind === 'plot' ? 'Plot Upload Form' : 'Villa Upload Form'}
                        </h2>
                        <button
                          type="button"
                          onClick={() => setAddKind('select')}
                          className="text-xs font-semibold text-[#926C15] hover:underline"
                        >
                          ← Change Property Type
                        </button>
                      </div>

                      {/* Common Property Information */}
                      <div className="grid gap-3.5 sm:grid-cols-3">
                        <label className="block text-xs font-semibold sm:col-span-2">
                          Property Title *
                          <input
                            type="text"
                            value={propForm.title}
                            onChange={(e) => setPropForm((p) => ({ ...p, title: e.target.value }))}
                            className="mt-1 w-full rounded-xl border border-[#E6DEC8] px-3 py-2 text-sm font-normal"
                            placeholder={addKind === 'plot' ? 'e.g., HMDA Corner Plot in Kokapet' : 'e.g., 4 BHK Courtyard Villa in Jubilee Hills'}
                          />
                        </label>
                        <label className="block text-xs font-semibold">
                          Listing Type
                          <select
                            value={propForm.listingType}
                            onChange={(e) => setPropForm((p) => ({ ...p, listingType: e.target.value }))}
                            className="mt-1 w-full rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 text-sm font-normal"
                          >
                            <option value="Buy">Buy</option>
                            <option value="Rent">Rent</option>
                          </select>
                        </label>
                        <label className="block text-xs font-semibold sm:col-span-3">
                          Property Description *
                          <textarea
                            rows={3}
                            value={propForm.description}
                            onChange={(e) => setPropForm((p) => ({ ...p, description: e.target.value }))}
                            className="mt-1 w-full rounded-xl border border-[#E6DEC8] px-3 py-2 text-sm font-normal"
                          />
                        </label>
                        <label className="block text-xs font-semibold">
                          Total Price (INR) *
                          <input
                            type="number"
                            value={propForm.price}
                            onChange={(e) => setPropForm((p) => ({ ...p, price: e.target.value }))}
                            className="mt-1 w-full rounded-xl border border-[#E6DEC8] px-3 py-2 text-sm font-normal"
                          />
                        </label>
                        <label className="block text-xs font-semibold">
                          Total Plot Area ({propForm.areaUnit}) *
                          <input
                            type="number"
                            value={propForm.plotAreaSqFt}
                            onChange={(e) => setPropForm((p) => ({ ...p, plotAreaSqFt: e.target.value }))}
                            className="mt-1 w-full rounded-xl border border-[#E6DEC8] px-3 py-2 text-sm font-normal"
                          />
                        </label>
                        <div className="rounded-xl border border-[#E6DEC8] bg-[#FBF8F1] px-3 py-2 text-xs">
                          <span className="text-[#6B5E48]">Auto-Calculated Rates</span>
                          <div className="mt-0.5 font-bold text-[#926C15]">
                            {calcPricePerSqFt ? `${formatInr(calcPricePerSqFt)} / sq.ft · ${formatInr(calcPricePerSqYd)} / sq.yd` : 'Enter price & area'}
                          </div>
                        </div>
                        <label className="block text-xs font-semibold">
                          Locality *
                          <input
                            type="text"
                            value={propForm.locality}
                            onChange={(e) => setPropForm((p) => ({ ...p, locality: e.target.value }))}
                            className="mt-1 w-full rounded-xl border border-[#E6DEC8] px-3 py-2 text-sm font-normal"
                          />
                        </label>
                        <label className="block text-xs font-semibold">
                          District *
                          <input
                            type="text"
                            value={propForm.district}
                            onChange={(e) => setPropForm((p) => ({ ...p, district: e.target.value }))}
                            className="mt-1 w-full rounded-xl border border-[#E6DEC8] px-3 py-2 text-sm font-normal"
                          />
                        </label>
                        <label className="block text-xs font-semibold">
                          Facing Direction
                          <select
                            value={propForm.facing}
                            onChange={(e) => setPropForm((p) => ({ ...p, facing: e.target.value }))}
                            className="mt-1 w-full rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 text-sm font-normal"
                          >
                            {['East', 'North', 'North-East', 'West', 'South', 'North-West', 'South-East', 'South-West'].map((f) => (
                              <option key={f} value={f}>{f}</option>
                            ))}
                          </select>
                        </label>
                        <label className="block text-xs font-semibold sm:col-span-2">
                          Complete Address
                          <input
                            type="text"
                            value={propForm.address}
                            onChange={(e) => setPropForm((p) => ({ ...p, address: e.target.value }))}
                            className="mt-1 w-full rounded-xl border border-[#E6DEC8] px-3 py-2 text-sm font-normal"
                          />
                        </label>
                        <label className="block text-xs font-semibold">
                          Approval Authority
                          <select
                            value={propForm.approvalAuthority}
                            onChange={(e) => setPropForm((p) => ({ ...p, approvalAuthority: e.target.value }))}
                            className="mt-1 w-full rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 text-sm font-normal"
                          >
                            {['HMDA', 'GHMC', 'DTCP', 'RERA', 'Other'].map((a) => (
                              <option key={a} value={a}>{a}</option>
                            ))}
                          </select>
                        </label>
                        <label className="block text-xs font-semibold sm:col-span-3">
                          Assigned RealHouz Partner Agent
                          <select
                            value={propForm.assignedAgentId || ''}
                            onChange={(e) => setPropForm((p) => ({ ...p, assignedAgentId: e.target.value }))}
                            className="mt-1 w-full rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 text-sm font-normal"
                          >
                            <option value="">Auto-assign verified local RealHouz agent</option>
                            {approvedAgents.map((ag) => (
                              <option key={ag.id} value={ag.id}>
                                {ag.name} ({ag.agency || 'Verified Broker'} · {ag.city})
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>

                      {/* Villa-Specific Fields */}
                      {addKind === 'villa' && (
                        <div className="space-y-3 rounded-xl border border-[#E6DEC8] bg-[#FBF8F1] p-4">
                          <h3 className="text-xs font-bold uppercase tracking-wider text-[#926C15]">
                            Villa Specifications &amp; Amenities
                          </h3>
                          <div className="grid gap-3 sm:grid-cols-4">
                            <label className="block text-xs font-semibold">
                              Built-Up Area (sq.ft)
                              <input
                                type="number"
                                value={propForm.builtUpAreaSqFt}
                                onChange={(e) => setPropForm((p) => ({ ...p, builtUpAreaSqFt: e.target.value }))}
                                className="mt-1 w-full rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 text-sm"
                              />
                            </label>
                            <label className="block text-xs font-semibold">
                              Bedrooms
                              <input
                                type="number"
                                value={propForm.bedrooms}
                                onChange={(e) => setPropForm((p) => ({ ...p, bedrooms: e.target.value }))}
                                className="mt-1 w-full rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 text-sm"
                              />
                            </label>
                            <label className="block text-xs font-semibold">
                              Bathrooms
                              <input
                                type="number"
                                value={propForm.bathrooms}
                                onChange={(e) => setPropForm((p) => ({ ...p, bathrooms: e.target.value }))}
                                className="mt-1 w-full rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 text-sm"
                              />
                            </label>
                            <label className="block text-xs font-semibold">
                              Floors
                              <input
                                type="number"
                                value={propForm.floors}
                                onChange={(e) => setPropForm((p) => ({ ...p, floors: e.target.value }))}
                                className="mt-1 w-full rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 text-sm"
                              />
                            </label>
                          </div>
                          <div className="flex flex-wrap gap-1.5">
                            {VILLA_AMENITIES.map((am) => {
                              const active = (propForm.amenities as string[]).includes(am);
                              return (
                                <button
                                  key={am}
                                  type="button"
                                  onClick={() =>
                                    setPropForm((p) => ({
                                      ...p,
                                      amenities: active
                                        ? p.amenities.filter((x: string) => x !== am)
                                        : [...p.amenities, am],
                                    }))
                                  }
                                  className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
                                    active
                                      ? 'border-[#926C15] bg-[#926C15] text-white'
                                      : 'border-[#E6DEC8] bg-white text-[#4F4535]'
                                  }`}
                                >
                                  {am}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Media Uploads (Images & Videos) */}
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div className="rounded-xl border border-dashed border-[#E6DEC8] bg-[#FBF8F1] p-4">
                          <div className="flex items-center justify-between">
                            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1C1710]">
                              <ImageIcon size={14} className="text-[#926C15]" /> Property Images
                            </span>
                            <label className="cursor-pointer rounded-lg bg-[#926C15] px-3 py-1 text-[11px] font-semibold text-white">
                              Upload Images
                              <input
                                type="file"
                                multiple
                                accept="image/png,image/jpeg,image/webp"
                                className="sr-only"
                                onChange={(e) => {
                                  const files = Array.from(e.target.files || []);
                                  setImageFiles((prev) => [
                                    ...prev,
                                    ...files.map((f) => ({
                                      file: f,
                                      tag: 'gallery',
                                      preview: URL.createObjectURL(f),
                                    })),
                                  ]);
                                }}
                              />
                            </label>
                          </div>
                          {imageFiles.length > 0 && (
                            <div className="mt-3 grid grid-cols-3 gap-2">
                              {imageFiles.map((img, i) => (
                                <div key={i} className="relative overflow-hidden rounded-lg border border-[#E6DEC8]">
                                  <img src={img.preview} alt="preview" className="h-16 w-full object-cover" />
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setImageFiles((prev) => prev.filter((_, idx) => idx !== i))
                                    }
                                    className="absolute right-1 top-1 rounded-full bg-black/60 p-0.5 text-white"
                                  >
                                    <X size={10} />
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="rounded-xl border border-dashed border-[#E6DEC8] bg-[#FBF8F1] p-4">
                          <div className="flex items-center justify-between">
                            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1C1710]">
                              <Video size={14} className="text-[#926C15]" /> Property Videos
                            </span>
                            <label className="cursor-pointer rounded-lg border border-[#E6DEC8] bg-white px-3 py-1 text-[11px] font-semibold text-[#926C15]">
                              Upload Videos
                              <input
                                type="file"
                                multiple
                                accept="video/mp4,video/webm,video/quicktime"
                                className="sr-only"
                                onChange={(e) => {
                                  const files = Array.from(e.target.files || []);
                                  setVideoFiles((prev) => [
                                    ...prev,
                                    ...files.map((f) => ({ file: f, tag: 'walkthrough' })),
                                  ]);
                                }}
                              />
                            </label>
                          </div>
                          {videoFiles.map((v, i) => (
                            <div key={i} className="mt-2 flex items-center justify-between text-[11px]">
                              <span className="truncate">{v.file.name}</span>
                              <button
                                type="button"
                                onClick={() => setVideoFiles((p) => p.filter((_, idx) => idx !== i))}
                                className="text-red-600"
                              >
                                Remove
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>

                      {/* Private Documents */}
                      <div className="rounded-xl border border-[#E6DEC8] p-4">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-[#926C15]">
                          Private Verification Documents (Visible Only to Admins)
                        </h3>
                        <div className="mt-2 grid gap-2 sm:grid-cols-3">
                          {[
                            { key: 'ownership', label: 'Ownership Document' },
                            { key: 'encumbrance', label: 'Encumbrance Certificate' },
                            { key: 'approval', label: addKind === 'plot' ? 'HMDA/DTCP Layout Approval' : 'Building Permit & Plan' },
                          ].map((d) => (
                            <label
                              key={d.key}
                              className="flex cursor-pointer flex-col gap-1 rounded-xl border border-dashed border-[#E6DEC8] bg-[#FBF8F1] p-2.5 text-[11px]"
                            >
                              <span className="font-semibold text-[#1C1710]">{d.label}</span>
                              <input
                                type="file"
                                accept="application/pdf,image/png,image/jpeg"
                                onChange={(e) => {
                                  const f = e.target.files?.[0];
                                  if (f) setDocFiles((prev) => ({ ...prev, [d.key]: f }));
                                }}
                              />
                              {docFiles[d.key] && (
                                <span className="text-emerald-700">{docFiles[d.key].name}</span>
                              )}
                            </label>
                          ))}
                        </div>
                      </div>

                      <div className="flex flex-wrap justify-end gap-2 border-t border-[#E6DEC8] pt-4">
                        <button
                          type="button"
                          onClick={() => setAddKind('select')}
                          className="rounded-xl border border-[#E6DEC8] px-4 py-2 text-xs font-semibold"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void submitProperty(true)}
                          className="rounded-xl border border-[#E6DEC8] bg-[#FBF8F1] px-4 py-2 text-xs font-semibold text-[#5C4A26]"
                        >
                          Save as Draft
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void submitProperty(false)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#926C15] px-5 py-2 text-xs font-semibold text-white hover:bg-[#76550F]"
                        >
                          {busy && <Loader2 size={14} className="animate-spin" />}
                          Submit for Approval
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* 3. MY PROPERTIES / 4. DRAFTS / 5. APPROVAL STATUS */}
              {(activeModule === 'my-properties' ||
                activeModule === 'draft-properties' ||
                activeModule === 'approval-status') && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h1 className="text-2xl font-bold text-[#1C1710]">
                      {activeModule === 'draft-properties'
                        ? 'Draft Properties'
                        : activeModule === 'approval-status'
                          ? 'Property Approval Status'
                          : 'My Properties'}
                    </h1>
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="relative">
                        <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B5E48]" />
                        <input
                          type="text"
                          value={propSearch}
                          onChange={(e) => setPropSearch(e.target.value)}
                          placeholder="Search properties..."
                          className="rounded-xl border border-[#E6DEC8] bg-white py-1.5 pl-8 pr-3 text-xs"
                        />
                      </div>
                      {selectedBulkIds.length > 0 && (
                        <button
                          type="button"
                          onClick={async () => {
                            await fetch('/api/seller/properties', {
                              method: 'PATCH',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({ bulkIds: selectedBulkIds, bulkAction: 'archive' }),
                            });
                            setSelectedBulkIds([]);
                            tell('Selected properties archived.');
                            await loadAll();
                          }}
                          className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900"
                        >
                          Archive Selected ({selectedBulkIds.length})
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    {filteredProps
                      .filter((p) =>
                        activeModule === 'draft-properties' ? p.publicationStatus === 'Draft' : true
                      )
                      .map((p) => (
                        <div
                          key={p.id}
                          className="flex flex-col justify-between rounded-2xl border border-[#E6DEC8] bg-white p-4 shadow-xs"
                        >
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center gap-2.5">
                                <input
                                  type="checkbox"
                                  checked={selectedBulkIds.includes(p.id)}
                                  onChange={(e) =>
                                    setSelectedBulkIds((prev) =>
                                      e.target.checked
                                        ? [...prev, p.id]
                                        : prev.filter((x) => x !== p.id)
                                    )
                                  }
                                />
                                <img
                                  src={p.images?.[0] || '/images/properties/plot-corner.jpg'}
                                  alt={p.name}
                                  className="h-14 w-16 rounded-xl object-cover"
                                />
                                <div>
                                  <span className="font-mono text-[10px] font-bold text-[#926C15]">
                                    {p.id} · {p.kind.toUpperCase()}
                                  </span>
                                  <h3 className="text-sm font-bold text-[#1C1710]">{p.name}</h3>
                                  <p className="flex items-center gap-1 text-[11px] text-[#6B5E48]">
                                    <MapPin size={11} /> {p.locality}, {p.district}
                                  </p>
                                </div>
                              </div>
                              <span className="rounded-full bg-[#F5EFE0] px-2.5 py-0.5 text-[10px] font-bold text-[#926C15]">
                                {p.publicationStatus}
                              </span>
                            </div>

                            <div className="mt-3 flex flex-wrap items-center gap-3 text-xs">
                              {p.activeDiscount ? (
                                <>
                                  <span className="line-through text-[#6B5E48]">
                                    {formatInr(p.price)}
                                  </span>
                                  <span className="font-bold text-emerald-700">
                                    {formatInr(p.activeDiscount.finalDiscountedPrice)}
                                  </span>
                                  <span className="rounded-full bg-[#DBB42C]/25 px-2 py-0.5 text-[10px] font-bold text-[#76550F]">
                                    {p.activeDiscount.discountPercentage}% OFF
                                  </span>
                                </>
                              ) : (
                                <span className="font-bold text-[#1C1710]">{formatInr(p.price)}</span>
                              )}
                              <span className="text-[#6B5E48]">
                                · {p.availabilityStatus} · {p.liveViewsCount || 0} views
                              </span>
                            </div>
                          </div>

                          <div className="mt-4 flex flex-wrap gap-1.5 border-t border-[#F0EAE0] pt-3 text-[11px]">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingProp(p);
                                setEditTitle(p.name);
                                setEditPrice(String(p.price));
                                setEditDesc(p.description);
                                setEditAvail(p.availabilityStatus);
                                setEditAgentId(p.assignedAgentId || '');
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#E6DEC8] px-2.5 py-1 font-semibold"
                            >
                              <Edit3 size={11} /> Edit
                            </button>
                            {p.publicationStatus === 'Published' && p.availabilityStatus === 'Available' && (
                              <button
                                type="button"
                                onClick={() => {
                                  setDiscForm((f) => ({ ...f, propertyId: p.id }));
                                  setActiveModule('discounts');
                                }}
                                className="inline-flex items-center gap-1 rounded-lg bg-[#926C15] px-2.5 py-1 font-semibold text-white"
                              >
                                <BadgePercent size={11} /> Add Discount
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={async () => {
                                await fetch('/api/seller/properties', {
                                  method: 'POST',
                                  headers: { 'Content-Type': 'application/json' },
                                  body: JSON.stringify({ action: 'duplicate', propertyId: p.id }),
                                });
                                tell('Duplicated property as a new draft.');
                                await loadAll();
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#E6DEC8] px-2.5 py-1 font-semibold"
                            >
                              <Copy size={11} /> Duplicate
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await fetch('/api/seller/properties', {
                                  method: 'PATCH',
                                  headers: { 'Content-Type': 'application/json' },
                                  body: JSON.stringify({ propertyId: p.id, availabilityStatus: 'Sold' }),
                                });
                                tell('Marked property as Sold.');
                                await loadAll();
                              }}
                              className="rounded-lg border border-[#E6DEC8] px-2.5 py-1 font-semibold"
                            >
                              Mark Sold
                            </button>
                            <button
                              type="button"
                              onClick={async () => {
                                await fetch(`/api/seller/properties?id=${encodeURIComponent(p.id)}`, {
                                  method: 'DELETE',
                                });
                                tell('Property removed.');
                                await loadAll();
                              }}
                              className="rounded-lg border border-red-200 px-2.5 py-1 font-semibold text-red-700"
                            >
                              <Trash2 size={11} />
                            </button>
                          </div>
                        </div>
                      ))}
                  </div>
                </div>
              )}

              {/* 6. DISCOUNTS & PRICE CRASH */}
              {activeModule === 'discounts' && (
                <div className="space-y-6">
                  <div>
                    <h1 className="text-2xl font-bold text-[#1C1710]">Discounts &amp; Price Crash</h1>
                    <p className="text-xs text-[#6B5E48]">
                      Launch percentage discounts, fixed price drops, or festival offers. Active offers automatically sync to the Home Page carousel, Discover, Buy, and Admin pages.
                    </p>
                  </div>

                  {/* Discount KPIs */}
                  <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
                    {[
                      ['Total Campaigns', discountStats.totalCampaigns ?? 0],
                      ['Active Discounts', discountStats.active ?? 0],
                      ['Scheduled', discountStats.scheduled ?? 0],
                      ['Expired', discountStats.expired ?? 0],
                      ['Cancelled', discountStats.cancelled ?? 0],
                    ].map(([label, val]) => (
                      <div key={String(label)} className="rounded-xl border border-[#E6DEC8] bg-white px-4 py-3">
                        <span className="text-[11px] text-[#6B5E48]">{label}</span>
                        <div className="mt-1 text-xl font-bold text-[#1C1710]">{val}</div>
                      </div>
                    ))}
                  </div>

                  {/* Create Discount Form */}
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      setBusy(true);
                      try {
                        const res = await fetch('/api/seller/discounts', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify(discForm),
                        });
                        const data = await res.json();
                        if (!res.ok) {
                          tell(data.error || 'Unable to create discount.');
                          return;
                        }
                        tell('Discount offer created and synchronized.');
                        await loadAll();
                      } finally {
                        setBusy(false);
                      }
                    }}
                    className="space-y-4 rounded-2xl border border-[#E6DEC8] bg-white p-6 shadow-xs"
                  >
                    <h2 className="text-base font-bold text-[#1C1710]">Create New Discount Offer</h2>
                    <div className="grid gap-3.5 sm:grid-cols-3">
                      <label className="block text-xs font-semibold">
                        Select Published Property *
                        <select
                          required
                          value={discForm.propertyId}
                          onChange={(e) => {
                            const pid = e.target.value;
                            setDiscForm((f) => ({ ...f, propertyId: pid }));
                          }}
                          className="mt-1 w-full rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 text-sm font-normal"
                        >
                          <option value="">-- Choose eligible property --</option>
                          {eligibleDiscountProps.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} ({formatInr(p.price)})
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="block text-xs font-semibold">
                        Discount Title *
                        <input
                          required
                          value={discForm.discountTitle}
                          onChange={(e) => setDiscForm((f) => ({ ...f, discountTitle: e.target.value }))}
                          placeholder="e.g., Festive Price Crash"
                          className="mt-1 w-full rounded-xl border border-[#E6DEC8] px-3 py-2 text-sm font-normal"
                        />
                      </label>
                      <label className="block text-xs font-semibold">
                        Discount Type *
                        <select
                          value={discForm.discountType}
                          onChange={(e) =>
                            setDiscForm((f) => ({ ...f, discountType: e.target.value as DiscountType }))
                          }
                          className="mt-1 w-full rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 text-sm font-normal"
                        >
                          {DISCOUNT_TYPES.map((dt) => (
                            <option key={dt} value={dt}>
                              {dt}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="block text-xs font-semibold">
                        Discount Percentage (%)
                        <input
                          type="number"
                          step="0.1"
                          value={discForm.discountPercentage}
                          onChange={(e) => handleDiscPctChange(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-[#E6DEC8] px-3 py-2 text-sm font-normal"
                        />
                      </label>
                      <label className="block text-xs font-semibold">
                        Fixed Discount Amount (INR)
                        <input
                          type="number"
                          value={discForm.discountAmount}
                          onChange={(e) => handleDiscAmtChange(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-[#E6DEC8] px-3 py-2 text-sm font-normal"
                        />
                      </label>
                      <label className="block text-xs font-semibold">
                        Final Discounted Price (INR)
                        <input
                          type="number"
                          value={discForm.finalDiscountedPrice}
                          onChange={(e) => handleDiscFinalChange(e.target.value)}
                          className="mt-1 w-full rounded-xl border border-[#E6DEC8] px-3 py-2 text-sm font-normal"
                        />
                      </label>
                      <label className="block text-xs font-semibold">
                        Start Date &amp; Time *
                        <input
                          type="datetime-local"
                          required
                          value={discForm.startDateTime}
                          onChange={(e) => setDiscForm((f) => ({ ...f, startDateTime: e.target.value }))}
                          className="mt-1 w-full rounded-xl border border-[#E6DEC8] px-3 py-2 text-sm font-normal"
                        />
                      </label>
                      <label className="block text-xs font-semibold">
                        End Date &amp; Time *
                        <input
                          type="datetime-local"
                          required
                          value={discForm.endDateTime}
                          onChange={(e) => setDiscForm((f) => ({ ...f, endDateTime: e.target.value }))}
                          className="mt-1 w-full rounded-xl border border-[#E6DEC8] px-3 py-2 text-sm font-normal"
                        />
                      </label>
                      <label className="block text-xs font-semibold">
                        Offer Description *
                        <input
                          required
                          value={discForm.offerDescription}
                          onChange={(e) => setDiscForm((f) => ({ ...f, offerDescription: e.target.value }))}
                          placeholder="Limited-time offer details"
                          className="mt-1 w-full rounded-xl border border-[#E6DEC8] px-3 py-2 text-sm font-normal"
                        />
                      </label>
                    </div>
                    <button
                      type="submit"
                      disabled={busy}
                      className="rounded-xl bg-[#926C15] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#76550F]"
                    >
                      Activate Offer
                    </button>
                  </form>

                  {/* Discounts List */}
                  <div className="space-y-3">
                    {discounts.map((d) => (
                      <div
                        key={d.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E6DEC8] bg-white p-4 text-xs"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-bold text-[#926C15]">{d.id}</span>
                            <span className="rounded-full bg-[#F5EFE0] px-2.5 py-0.5 font-bold text-[#926C15]">
                              {d.status}
                            </span>
                            <span className="font-bold text-emerald-700">{d.discountPercentage}% OFF</span>
                          </div>
                          <h3 className="mt-1 text-sm font-bold text-[#1C1710]">
                            {d.discountTitle} · {d.propertyName}
                          </h3>
                          <p className="text-[#6B5E48]">
                            Original: <span className="line-through">{formatInr(d.originalPrice)}</span> →{' '}
                            <strong className="text-[#1C1710]">{formatInr(d.finalDiscountedPrice)}</strong> (Save{' '}
                            {formatInr(d.totalSavings)})
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {d.status === 'Active' ? (
                            <button
                              type="button"
                              onClick={async () => {
                                await fetch('/api/seller/discounts', {
                                  method: 'PATCH',
                                  headers: { 'Content-Type': 'application/json' },
                                  body: JSON.stringify({ id: d.id, action: 'pause' }),
                                });
                                await loadAll();
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#E6DEC8] px-2.5 py-1 font-semibold"
                            >
                              <Pause size={11} /> Pause
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={async () => {
                                await fetch('/api/seller/discounts', {
                                  method: 'PATCH',
                                  headers: { 'Content-Type': 'application/json' },
                                  body: JSON.stringify({
                                    id: d.id,
                                    action: 'activate',
                                    endDateTime: new Date(Date.now() + 7 * 86400000).toISOString(),
                                  }),
                                });
                                await loadAll();
                              }}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1 font-semibold text-white"
                            >
                              <Play size={11} /> Activate
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={async () => {
                              await fetch(`/api/seller/discounts?id=${encodeURIComponent(d.id)}`, {
                                method: 'DELETE',
                              });
                              await loadAll();
                            }}
                            className="rounded-lg border border-red-200 px-2.5 py-1 font-semibold text-red-700"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 7. CUSTOMER ENQUIRIES */}
              {activeModule === 'enquiries' && (
                <div className="space-y-4">
                  <h1 className="text-2xl font-bold text-[#1C1710]">Customer Enquiries</h1>
                  {enquiries.length === 0 ? (
                    <p className="rounded-2xl border border-[#E6DEC8] bg-white p-8 text-center text-xs text-[#6B5E48]">
                      No enquiries received yet.
                    </p>
                  ) : (
                    enquiries.map((e) => (
                      <div key={e.id} className="space-y-2 rounded-2xl border border-[#E6DEC8] bg-white p-4 text-xs">
                        <div className="flex justify-between">
                          <div>
                            <span className="font-mono font-bold text-[#926C15]">{e.id}</span> ·{' '}
                            <strong>{e.customerName}</strong> ({e.customerPhone} / {e.customerEmail})
                            <div className="text-[#6B5E48]">Property: {e.propertyName}</div>
                          </div>
                          <select
                            value={e.status}
                            onChange={async (ev) => {
                              await fetch('/api/seller/interactions', {
                                method: 'PATCH',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({ type: 'enquiry', id: e.id, status: ev.target.value }),
                              });
                              await loadAll();
                            }}
                            className="rounded-lg border border-[#E6DEC8] px-2 py-1 font-semibold"
                          >
                            {['New', 'Contacted', 'Follow-up Required', 'Interested', 'Not Interested', 'Converted', 'Closed'].map((st) => (
                              <option key={st} value={st}>{st}</option>
                            ))}
                          </select>
                        </div>
                        <p className="text-[#4F4535]">{e.message}</p>
                        <div className="flex gap-2">
                          <input
                            type="text"
                            value={replyDrafts[e.id] ?? e.sellerReply ?? ''}
                            onChange={(ev) => setReplyDrafts((p) => ({ ...p, [e.id]: ev.target.value }))}
                            placeholder="Write reply..."
                            className="flex-1 rounded-xl border border-[#E6DEC8] px-3 py-1.5"
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              await fetch('/api/seller/interactions', {
                                method: 'PATCH',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({
                                  type: 'enquiry',
                                  id: e.id,
                                  status: 'Contacted',
                                  sellerReply: replyDrafts[e.id] ?? '',
                                }),
                              });
                              tell('Enquiry reply saved.');
                              await loadAll();
                            }}
                            className="rounded-xl bg-[#926C15] px-4 py-1.5 font-semibold text-white"
                          >
                            Send Reply
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* 8. PROPERTY VISITS */}
              {activeModule === 'visits' && (
                <div className="space-y-4">
                  <h1 className="text-2xl font-bold text-[#1C1710]">Property Visits</h1>
                  {visits.map((v) => (
                    <div key={v.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E6DEC8] bg-white p-4 text-xs">
                      <div>
                        <span className="font-mono font-bold text-[#926C15]">{v.id}</span> ·{' '}
                        <strong>{v.customerName}</strong> ({v.visitType})
                        <p className="text-[#6B5E48]">
                          {v.propertyName} · {v.requestedDate} at {v.requestedTime}
                        </p>
                      </div>
                      <div className="flex gap-1.5">
                        {(['Accepted', 'Declined', 'Rescheduled', 'Completed', 'Cancelled'] as const).map((st) => (
                          <button
                            key={st}
                            type="button"
                            onClick={async () => {
                              await fetch('/api/seller/interactions', {
                                method: 'PATCH',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({ type: 'visit', id: v.id, status: st }),
                              });
                              tell(`Visit marked ${st}.`);
                              await loadAll();
                            }}
                            className={`rounded-lg border px-2.5 py-1 font-semibold ${
                              v.status === st ? 'border-[#926C15] bg-[#926C15] text-white' : 'border-[#E6DEC8]'
                            }`}
                          >
                            {st}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                  {visits.length === 0 && (
                    <p className="rounded-2xl border border-[#E6DEC8] bg-white p-8 text-center text-xs text-[#6B5E48]">
                      No visit requests yet.
                    </p>
                  )}
                </div>
              )}

              {/* 9. OFFERS & NEGOTIATIONS */}
              {activeModule === 'offers' && (
                <div className="space-y-4">
                  <h1 className="text-2xl font-bold text-[#1C1710]">Offers &amp; Negotiations</h1>
                  {offers.map((o) => (
                    <div key={o.id} className="space-y-2 rounded-2xl border border-[#E6DEC8] bg-white p-4 text-xs">
                      <div className="flex justify-between">
                        <div>
                          <span className="font-mono font-bold text-[#926C15]">{o.id}</span> ·{' '}
                          <strong>{o.propertyName}</strong>
                          <p className="text-[#6B5E48]">
                            Listed: {formatInr(o.listedPrice)} · Buyer Offer:{' '}
                            <strong className="text-[#1C1710]">{formatInr(o.proposedPrice)}</strong>
                          </p>
                        </div>
                        <span className="rounded-full bg-[#F5EFE0] px-2.5 py-1 font-bold text-[#926C15]">
                          {o.status}
                        </span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <input
                          type="number"
                          placeholder="Counter price (INR)"
                          value={counterDrafts[o.id] || ''}
                          onChange={(e) => setCounterDrafts((p) => ({ ...p, [o.id]: e.target.value }))}
                          className="rounded-xl border border-[#E6DEC8] px-3 py-1.5"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            await fetch('/api/seller/interactions', {
                              method: 'PATCH',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({
                                type: 'offer',
                                id: o.id,
                                status: 'Countered',
                                counterPrice: Number(counterDrafts[o.id] || o.proposedPrice),
                              }),
                            });
                            await loadAll();
                          }}
                          className="rounded-xl bg-[#926C15] px-3 py-1.5 font-semibold text-white"
                        >
                          Counteroffer
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await fetch('/api/seller/interactions', {
                              method: 'PATCH',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({ type: 'offer', id: o.id, status: 'Accepted' }),
                            });
                            await loadAll();
                          }}
                          className="rounded-xl bg-emerald-700 px-3 py-1.5 font-semibold text-white"
                        >
                          Accept
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await fetch('/api/seller/interactions', {
                              method: 'PATCH',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({ type: 'offer', id: o.id, status: 'Rejected' }),
                            });
                            await loadAll();
                          }}
                          className="rounded-xl border border-red-200 px-3 py-1.5 font-semibold text-red-700"
                        >
                          Reject
                        </button>
                      </div>
                    </div>
                  ))}
                  {offers.length === 0 && (
                    <p className="rounded-2xl border border-[#E6DEC8] bg-white p-8 text-center text-xs text-[#6B5E48]">
                      No offers received yet.
                    </p>
                  )}
                </div>
              )}

              {/* 10. BOOKINGS */}
              {activeModule === 'bookings' && (
                <div className="space-y-4">
                  <h1 className="text-2xl font-bold text-[#1C1710]">Bookings</h1>
                  {bookings.map((b) => (
                    <div key={b.id} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E6DEC8] bg-white p-4 text-xs">
                      <div>
                        <span className="font-mono font-bold text-[#926C15]">{b.id}</span> ·{' '}
                        <strong>{b.propertyName}</strong>
                        <p className="text-[#6B5E48]">
                          {b.customerName} · Amount: {formatInr(b.bookingAmount)} · Status: {b.bookingStatus}
                        </p>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await fetch('/api/seller/interactions', {
                              method: 'PATCH',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({ type: 'booking', id: b.id, bookingStatus: 'Confirmed' }),
                            });
                            const data = await res.json();
                            if (!res.ok) tell(data.error || 'Error');
                            await loadAll();
                          }}
                          className="rounded-xl bg-emerald-700 px-3 py-1.5 font-semibold text-white"
                        >
                          Confirm Reservation
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await fetch('/api/seller/interactions', {
                              method: 'PATCH',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({ type: 'booking', id: b.id, bookingStatus: 'Declined' }),
                            });
                            await loadAll();
                          }}
                          className="rounded-xl border border-red-200 px-3 py-1.5 font-semibold text-red-700"
                        >
                          Decline
                        </button>
                      </div>
                    </div>
                  ))}
                  {bookings.length === 0 && (
                    <p className="rounded-2xl border border-[#E6DEC8] bg-white p-8 text-center text-xs text-[#6B5E48]">
                      No booking requests yet.
                    </p>
                  )}
                </div>
              )}

              {/* 11. REVIEWS & RATINGS */}
              {activeModule === 'reviews' && (
                <div className="space-y-4">
                  <h1 className="text-2xl font-bold text-[#1C1710]">Reviews &amp; Ratings</h1>
                  {reviews.length === 0 ? (
                    <p className="rounded-2xl border border-[#E6DEC8] bg-white p-8 text-center text-xs text-[#6B5E48]">
                      No property reviews published yet.
                    </p>
                  ) : (
                    reviews.map((r) => (
                      <div key={r.id} className="rounded-2xl border border-[#E6DEC8] bg-white p-4 text-xs">
                        <strong>{r.reviewerName}</strong> · ★ {r.rating}
                        <p className="mt-1 text-[#4F4535]">{r.comment}</p>
                      </div>
                    ))
                  )}
                </div>
              )}

              {/* 12. REPORTS & ANALYTICS */}
              {activeModule === 'analytics' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h1 className="text-2xl font-bold text-[#1C1710]">Reports &amp; Analytics</h1>
                    <div className="flex gap-2">
                      <select
                        value={analyticsRange}
                        onChange={(e) => setAnalyticsRange(e.target.value)}
                        className="rounded-xl border border-[#E6DEC8] bg-white px-3 py-1.5 text-xs"
                      >
                        <option value="today">Today</option>
                        <option value="7d">Last 7 days</option>
                        <option value="30d">Last 30 days</option>
                        <option value="3m">Last 3 months</option>
                        <option value="6m">Last 6 months</option>
                      </select>
                      <button
                        type="button"
                        onClick={exportAnalyticsCsv}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#926C15] px-4 py-1.5 text-xs font-semibold text-white"
                      >
                        <Download size={13} /> Export CSV
                      </button>
                    </div>
                  </div>
                  <div className="overflow-x-auto rounded-2xl border border-[#E6DEC8] bg-white">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-[#E6DEC8] bg-[#FBF8F1] text-[11px] uppercase text-[#6B5E48]">
                        <tr>
                          <th className="px-4 py-3">Property</th>
                          <th className="px-4 py-3">Price</th>
                          <th className="px-4 py-3">Views</th>
                          <th className="px-4 py-3">Shortlisted</th>
                          <th className="px-4 py-3">Enquiries</th>
                          <th className="px-4 py-3">Visits</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F0EAE0]">
                        {properties.map((p) => (
                          <tr key={p.id}>
                            <td className="px-4 py-3 font-bold">{p.name}</td>
                            <td className="px-4 py-3">{formatInr(p.price)}</td>
                            <td className="px-4 py-3">{p.liveViewsCount || 0}</td>
                            <td className="px-4 py-3">{p.liveShortlistedCount || 0}</td>
                            <td className="px-4 py-3">{p.liveEnquiriesCount || 0}</td>
                            <td className="px-4 py-3">{p.liveVisitsCount || 0}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* 13. NOTIFICATIONS */}
              {activeModule === 'notifications' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h1 className="text-2xl font-bold text-[#1C1710]">Notifications</h1>
                    <button
                      type="button"
                      onClick={async () => {
                        await fetch('/api/seller/interactions', {
                          method: 'PATCH',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ type: 'notifications_read' }),
                        });
                        await loadAll();
                      }}
                      className="text-xs font-semibold text-[#926C15] hover:underline"
                    >
                      Mark All as Read
                    </button>
                  </div>
                  <div className="space-y-2">
                    {notifications.map((n) => (
                      <div
                        key={n.id}
                        className={`rounded-xl border p-3.5 text-xs ${
                          n.read ? 'border-[#E6DEC8] bg-white' : 'border-[#926C15] bg-[#F5EFE0]/60'
                        }`}
                      >
                        <div className="flex justify-between">
                          <strong>{n.title}</strong>
                          <span className="text-[#6B5E48]">{new Date(n.createdAt).toLocaleString()}</span>
                        </div>
                        <p className="mt-1 text-[#4F4535]">{n.message}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* 14. PROFILE & 15. SETTINGS & 16. SUPPORT */}
              {(activeModule === 'profile' || activeModule === 'settings' || activeModule === 'support') && (
                <div className="rounded-2xl border border-[#E6DEC8] bg-white p-6 text-xs space-y-4">
                  <h1 className="text-xl font-bold text-[#1C1710]">
                    {activeModule === 'profile'
                      ? 'My Seller Profile'
                      : activeModule === 'settings'
                        ? 'Account & Notification Settings'
                        : 'Help & Support'}
                  </h1>
                  <p className="text-[#4F4535]">
                    Signed in as <strong>{sellerProfile?.name || user.name}</strong> ({user.email})
                    {sellerProfile?.username ? ` · @${sellerProfile.username}` : ''}.
                  </p>
                  {activeModule === 'support' && (
                    <p className="text-[#6B5E48]">
                      Need help with property verification or discount policies? Contact RealHouz Seller Support at support@realhouz.in.
                    </p>
                  )}
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      {/* Edit Property Modal */}
      {editingProp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-[#E6DEC8] bg-white p-6 shadow-2xl space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-[#E6DEC8] pb-3">
              <strong className="text-base text-[#1C1710]">Edit Property ({editingProp.id})</strong>
              <button type="button" onClick={() => setEditingProp(null)}>
                <X size={18} />
              </button>
            </div>
            <label className="block font-semibold">
              Property Title
              <input
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#E6DEC8] px-3 py-2 text-sm"
              />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block font-semibold">
                Price (INR)
                <input
                  type="number"
                  value={editPrice}
                  onChange={(e) => setEditPrice(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#E6DEC8] px-3 py-2 text-sm"
                />
              </label>
              <label className="block font-semibold">
                Availability
                <select
                  value={editAvail}
                  onChange={(e) => setEditAvail(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 text-sm"
                >
                  {['Available', 'Reserved', 'Sold', 'Rented'].map((a) => (
                    <option key={a} value={a}>{a}</option>
                  ))}
                </select>
              </label>
            </div>
            <label className="block font-semibold">
              Assigned RealHouz Partner Agent
              <select
                value={editAgentId}
                onChange={(e) => setEditAgentId(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 text-sm font-normal"
              >
                <option value="">Auto-assign verified local RealHouz agent</option>
                {approvedAgents.map((ag) => (
                  <option key={ag.id} value={ag.id}>
                    {ag.name} ({ag.agency || 'Verified Broker'} · {ag.city})
                  </option>
                ))}
              </select>
            </label>
            <label className="block font-semibold">
              Description
              <textarea
                rows={3}
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
                className="mt-1 w-full rounded-xl border border-[#E6DEC8] px-3 py-2 text-sm"
              />
            </label>
            <button
              type="button"
              onClick={async () => {
                await fetch('/api/seller/properties', {
                  method: 'PATCH',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    propertyId: editingProp.id,
                    name: editTitle,
                    price: Number(editPrice),
                    availabilityStatus: editAvail,
                    description: editDesc,
                    assignedAgentId: editAgentId,
                  }),
                });
                setEditingProp(null);
                tell('Property updated and synchronized across User and Admin pages.');
                await loadAll();
              }}
              className="w-full rounded-xl bg-[#926C15] py-2.5 font-semibold text-white hover:bg-[#76550F]"
            >
              Save &amp; Synchronize Changes
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
