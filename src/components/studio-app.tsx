'use client';
import { useCallback, useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { usePathname, useRouter } from 'next/navigation';
import { ArrowUpRight, ArrowRight, MapPin, Layers, Box, Search, Check, SlidersHorizontal, Compass, Grid2X2, Clock3, Download, Bookmark, RotateCw, Info, X, Plus, ShieldCheck, Send, MessageCircle, Leaf, House, Map, Upload, Sun, Moon, Expand, Sparkles, Footprints, Play, Pause, Wand2, ArrowLeft } from 'lucide-react';
import { Site, Design, sampleSite, concepts, calculate, geometry, fit, Feasibility, RULE_URL, RULE_VERSION, ZONE_URL, ScheduleInput, defaultSchedule, siteSchema, designSchema } from '@/lib/engine';
import { Listing, listings, money } from '@/lib/data';
import { browserDb, configured } from '@/lib/supabase-browser';
import PlotPlan from './plot-plan';
import Timeline from './timeline';
import PropertyServices from './property-services';
import CatalogEntry from './catalog-entry';
import Discovery from './discovery';
import SalesDesk from './sales-desk';
import { Interior } from './interior';
import { BriefControl, SurveyImport } from './brief-controls';
import SellerRegistrationCard from './seller-registration-card';
import ProfessionalRegistrationFlow from './professional-registration';
import ProfessionalDashboard from './professional-dashboard';
import SellerDashboardView from './seller-dashboard';
import AdminSellerRequests from './admin-seller-requests';
import BrandWordmark from './brand-wordmark';
import AuthPanel, { type Identity } from './auth-panel';
import { DEMO_IDENTITY_KEY, useSiteShell } from './site-shell';
import { MaterialComparison } from './materials/comparison';
import { BookingHistory } from './materials/activity';
import { MaterialLink } from './materials/client';
import ComparePropertiesPage from './compare/compare-properties-page';
import CreateProjectStudio from './design-studio/create-project-studio';
import StudioRequirementsSidebar from './studio/studio-requirements-sidebar';
import ConstructionEstimates from './studio/construction-estimates';
import InteriorStudioModal from './interior/interior-studio-modal';
import AiInteriorRedesignSection from './interior/ai-interior-redesign-section';
import type { CameraViewPreset } from './scene';
import DiscoverPropertyCard from './discover/discover-property-card';
import { normalizeBaseListing, type DiscoverInputLike } from '@/lib/discover-engine';
import { ALL_DISCOVER_SAMPLES } from '@/lib/discover-samples';
import type { GeneratedBuildingPlan, ProjectDesignBrief } from '@/lib/design-studio';
import { calculateConstructionBudget, calculateConstructionTimeline11, createDefaultRooms, createInitialStudioConfig, generateFilterAwareRedesign, generateSynchronizedFloorPlan, REDESIGN_VARIANT_LABELS, type StudioConfig, type StudioLiveRateOverrides } from '@/lib/studio-architect';
import { type RoomInteriorConfig } from '@/lib/interior-catalog';
import BuySearchBar from './buy/buy-search-bar';
import BuyRentMarketplace from './buy/buy-rent-marketplace';
import { filterAndRankBuyListings } from '@/lib/buy-search';
import SecondaryNavBar from './secondary-nav-bar';
import EstimationPage from './estimation-page';
import BuildConnectPage from './buildconnect-page';
import MyProjectsSection, { type SavedProject } from './projects/my-projects-section';
const DevelopmentScene = dynamic(() => import('./room-view').then(m => m.DevelopmentScene), { ssr: false });
const Scene = dynamic(() => import('./scene'), { ssr: false, loading: () => <div className="scene-fallback">Preparing your 3D studio…</div> });
type Project = SavedProject;
type Visit = { id: string; property_id: string; requested_date: string; message: string; shared_concept: Design | null; status: string; seller_reply: string; buyer_id?: string };
type DemoData = { projects: Project[]; favorites: string[]; visits: Visit[]; applications: { id: string; property_description: string; status: string }[] };
const emptyDemo: DemoData = { projects: [], favorites: [], visits: [], applications: [] };
const COMPARE_STORAGE_KEY = 'buildvista-compare-v1';
const initialListings: Listing[] = [...listings, ...(ALL_DISCOVER_SAMPLES as unknown as Listing[]).filter(s => !listings.some(l => l.id === s.id))];

function isMissingColumnError(err: { code?: string; message?: string } | null | undefined): boolean {
  if (!err) return false;
  const msg = err.message ?? '';
  return err.code === 'PGRST204' || err.code === '42703' || /schema cache|column .* of 'projects'|does not exist/i.test(msg);
}

function stripStudioMetaFromSchedule(schedule: unknown): ScheduleInput {
  if (!schedule || typeof schedule !== 'object') return defaultSchedule;
  const raw = { ...(schedule as Record<string, unknown>) };
  delete raw.__studioMeta;
  return { ...defaultSchedule, ...raw } as ScheduleInput;
}

function normalizeProjectRow(row: Record<string, unknown>): Project {
  const scheduleObj = (row.schedule && typeof row.schedule === 'object' ? row.schedule : {}) as Record<string, unknown>;
  const meta = (scheduleObj.__studioMeta && typeof scheduleObj.__studioMeta === 'object' ? scheduleObj.__studioMeta : {}) as Record<string, unknown>;
  return {
    id: String(row.id),
    owner_id: row.owner_id ? String(row.owner_id) : undefined,
    name: String(row.name ?? 'Untitled project'),
    site: row.site as Site,
    design: row.design as Design,
    result: row.result as Feasibility,
    rule_version: String(row.rule_version ?? RULE_VERSION),
    schedule: row.schedule as Project['schedule'],
    studio_config: (row.studio_config ?? meta.studio_config) as StudioConfig | undefined,
    interior_config: (row.interior_config ?? meta.interior_config) as Record<string, RoomInteriorConfig> | undefined,
    budget_estimate: row.budget_estimate ?? meta.budget_estimate,
    timeline_estimate: row.timeline_estimate ?? meta.timeline_estimate,
    created_at: row.created_at ? String(row.created_at) : undefined,
    updated_at: row.updated_at ? String(row.updated_at) : (meta.updated_at ? String(meta.updated_at) : undefined),
  };
}

async function upsertSupabaseProject(
  ownerId: string,
  project: Project,
  scheduleInput: ScheduleInput
): Promise<{ error: { message: string } | null }> {
  const db = browserDb();
  const now = new Date().toISOString();
  const scheduleWithMeta = {
    ...scheduleInput,
    __studioMeta: {
      studio_config: project.studio_config ?? null,
      interior_config: project.interior_config ?? null,
      budget_estimate: project.budget_estimate ?? null,
      timeline_estimate: project.timeline_estimate ?? null,
      updated_at: now,
    },
  };
  const basePayload = {
    id: project.id,
    owner_id: ownerId,
    name: project.name,
    site: project.site,
    design: project.design,
    result: project.result,
    rule_version: project.rule_version,
    schedule: scheduleWithMeta,
  };
  const fullPayload = {
    ...basePayload,
    studio_config: project.studio_config ?? null,
    interior_config: project.interior_config ?? null,
    budget_estimate: project.budget_estimate ?? null,
    timeline_estimate: project.timeline_estimate ?? null,
  };
  const first = await db.from('projects').upsert(fullPayload, { onConflict: 'id' });
  if (!first.error) return { error: null };
  if (isMissingColumnError(first.error)) {
    const fallback = await db.from('projects').upsert(basePayload, { onConflict: 'id' });
    return { error: fallback.error };
  }
  return { error: first.error };
}
export default function StudioApp({ initialPage = 'home' }: { initialPage?: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, setUser, tell, openAuth, setStudioPage, registerStudioNavigator } = useSiteShell();
  const [showcase, setShowcase] = useState(0);
  const [page, setPage] = useState(initialPage), [demo, setDemo] = useState<DemoData>(emptyDemo), [authUrlError, setAuthUrlError] = useState(''), [modal, setModal] = useState<'visit' | 'detail' | null>(null), [active, setActive] = useState<Listing>(listings[0]), [site, setSite] = useState<Site>(sampleSite), [design, setDesign] = useState<Design>(concepts[0]), [studioConfig, setStudioConfig] = useState<StudioConfig>(() => createInitialStudioConfig(sampleSite, concepts[0])), [interiorRooms, setInteriorRooms] = useState<Record<string, RoomInteriorConfig>>({}), [interiorSavedCost, setInteriorSavedCost] = useState<number | undefined>(undefined), [liveRateOverrides, setLiveRateOverrides] = useState<StudioLiveRateOverrides | undefined>(undefined), [activeProjectId, setActiveProjectId] = useState<string | null>(null), [activeProjectName, setActiveProjectName] = useState<string | null>(null), [projectsLoading, setProjectsLoading] = useState(false), [compareSelection, setCompareSelection] = useState<{ plotIds: string[]; villaIds: string[] }>({ plotIds: [], villaIds: [] }), [scheduleInput, setScheduleInput] = useState<ScheduleInput>(defaultSchedule), [allListings, setAllListings] = useState<Listing[]>(initialListings), [liveProjects, setLiveProjects] = useState<Project[]>([]), [liveVisits, setLiveVisits] = useState<Visit[]>([]), [liveFavorites, setLiveFavorites] = useState<string[]>([]);
  const result = calculate(site, undefined, geometry(calculate(site), design).height);
  const go = useCallback((p: string) => {
    if (!user && !['home', 'sell', 'auth'].includes(p)) {
      openAuth({ targetHref: p === 'home' ? '/' : '/' + p, promptNote: 'Sign in as a User, Seller, or Admin before continuing.' });
      return;
    }
    if (p === 'admin') {
      window.location.assign('/admin');
      return;
    }
    setPage(p);
    setStudioPage(p);
    window.history.pushState({}, '', p === 'home' ? '/' : `/${p}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [setStudioPage, user, openAuth]);
  useEffect(() => {
    registerStudioNavigator(go);
    return () => registerStudioNavigator(null);
  }, [go, registerStudioNavigator]);
  useEffect(() => {
    setPage(initialPage);
    setStudioPage(initialPage);
  }, [initialPage, setStudioPage]);
  useEffect(() => {
    if (!pathname) return;
    const seg = pathname === '/' ? 'home' : pathname.split('/')[1] || 'home';
    setPage(seg);
    setStudioPage(seg);
  }, [pathname, setStudioPage]);
  useEffect(() => { const fn = () => { const next = location.pathname.split('/')[1] || 'home'; setPage(next); setStudioPage(next); }; window.addEventListener('popstate', fn); const sp = new URLSearchParams(window.location.search); const errParam = sp.get('auth_error') || sp.get('error_description'); if (errParam) setAuthUrlError(errParam); try { const stored = localStorage.getItem('buildscope-demo-v1'); if (stored) setDemo({ ...emptyDemo, ...JSON.parse(stored) }) } catch { } try { const cmp = localStorage.getItem(COMPARE_STORAGE_KEY); if (cmp) { const p = JSON.parse(cmp); setCompareSelection({ plotIds: Array.isArray(p.plotIds) ? p.plotIds : [], villaIds: Array.isArray(p.villaIds) ? p.villaIds : [] }) } } catch { } return () => window.removeEventListener('popstate', fn) }, [setStudioPage, user, openAuth]);
  function updateDemo(next: DemoData) { setDemo(next); localStorage.setItem('buildscope-demo-v1', JSON.stringify(next)) }
  async function refresh() {
    if (!user || user.demo) {
      setLiveProjects([]);
      setLiveVisits([]);
      setLiveFavorites([]);
    }
    setProjectsLoading(Boolean(user && !user.demo));
    try {
      let loadedFromSupabase = false;
      if (configured) {
        const db = browserDb();
        try {
          const { data: { user: u } } = await db.auth.getUser();
          if (u) {
            loadedFromSupabase = true;
            const [p, v, f] = await Promise.all([
              db.from('projects').select('*').eq('owner_id', u.id).order('created_at', { ascending: false }),
              db.from('visits').select('*').order('created_at', { ascending: false }),
              db.from('favorites').select('property_id'),
            ]);
            setLiveProjects((p.data ?? []).map((row) => normalizeProjectRow(row as Record<string, unknown>)));
            setLiveVisits(v.data ?? []);
            setLiveFavorites(f.data?.map((x) => x.property_id) ?? []);
          }
          const { data: props } = await db.from('properties').select('*').eq('publication', 'published');
          if (props && props.length > 0) {
            const mapped = props.map((p) => {
              const base = listings.find((l) => l.id === p.id);
              return {
                ...(base ?? {}),
                id: p.id,
                name: p.name,
                district: p.district,
                locality: p.locality,
                kind: p.kind,
                status: p.status,
                price: Number(p.price),
                area: Number(p.area),
                sample: p.sample,
                ...p.details,
                image: base?.image ?? p.details?.image ?? '/images/home/residential-plot.jpg',
              } as Listing;
            });
            setAllListings([...mapped, ...listings.filter((b) => !mapped.some((m) => m.id === b.id))]);
          }
        } catch {
          // ignore Supabase network failures and allow session API fallback below
        }
      }
      if (!loadedFromSupabase && user && !user.demo) {
        const res = await fetch('/api/projects', { cache: 'no-store' });
        if (res.ok) {
          const data = (await res.json()) as { projects?: Record<string, unknown>[] };
          setLiveProjects((data.projects ?? []).map((row) => normalizeProjectRow(row)));
        }
      }
    } finally {
      setProjectsLoading(false);
    }
  }
  useEffect(() => { void refresh() }, [user?.id, user?.demo]);
  useEffect(() => {
    let active = true;
    async function loadPlatformData() {
      try {
        const response = await fetch('/api/public/platform-sync', { cache: 'no-store' });
        if (!response.ok) return;
        const sync = (await response.json()) as {
          publishedProperties?: Array<{
            id: string;
            name: string;
            locality: string;
            district: string;
            kind: string;
            availabilityStatus: string;
            price: number;
            plotAreaSqFt: number;
            builtUpAreaSqFt?: number;
            widthFt?: number;
            depthFt?: number;
            facing: string;
            roadWidthFt?: number;
            bedrooms?: number;
            bathrooms?: number;
            floors?: number;
            images?: string[];
            description?: string;
            amenities?: string[];
            sample: boolean;
          }>;
          studioRates?: { qualityRatesPerSqFt?: StudioLiveRateOverrides['qualityRatesPerSqFt'] };
          materials?: Array<{ category: string; pricePerUnit: number }>;
          labour?: Array<{ category: string; dailyRateInr: number }>;
        };
        if (!active) return;
        const properties = (sync.publishedProperties ?? [])
          .filter((property) => property.kind === 'plot' || property.kind === 'villa')
          .map((property) => ({
            id: property.id,
            name: property.name,
            locality: property.locality,
            district: property.district,
            kind: property.kind as Listing['kind'],
            status: property.availabilityStatus === 'Rented' ? 'Sold' : property.availabilityStatus,
            price: property.price,
            area: property.plotAreaSqFt,
            builtUpArea: property.builtUpAreaSqFt,
            width: property.widthFt || 40,
            depth: property.depthFt || 50,
            facing: (['North', 'East', 'South', 'West'].includes(property.facing) ? property.facing : 'East') as Listing['facing'],
            roadWidthFt: property.roadWidthFt || 40,
            bedrooms: property.bedrooms,
            bathrooms: property.bathrooms,
            floors: property.floors,
            image: property.images?.[0] || '/images/properties/plot-corner.jpg',
            description: property.description || '',
            amenities: property.amenities || [],
            sample: true as const,
          } as Listing));
        if (properties.length > 0) setAllListings(properties);
        const cement = sync.materials?.find((material) => material.category === 'Cement');
        const steel = sync.materials?.find((material) => material.category === 'Steel');
        const bricks = sync.materials?.find((material) => material.category === 'Bricks');
        if (sync.studioRates || sync.materials || sync.labour) {
          setLiveRateOverrides({
            qualityRatesPerSqFt: sync.studioRates?.qualityRatesPerSqFt,
            cementUnitPrice: cement?.pricePerUnit,
            steelTonnePrice: steel?.pricePerUnit,
            brickUnitPrice: bricks?.pricePerUnit,
            labourDailyRates: Object.fromEntries(
              (sync.labour ?? []).map((item) => [item.category, item.dailyRateInr])
            ),
          });
        }
      } catch {
        // Keep the locally available listings and estimate rates if platform data is unavailable.
      }
    }
    void loadPlatformData();
    return () => {
      active = false;
    };
  }, []);
  function requireUser() { if (!user) { openAuth({ initialError: authUrlError || undefined }); return false } return true }
  function toggleCompareItem(l: Listing) { const category = l.kind === 'villa' ? 'villa' : 'plot'; const existingRaw = (() => { try { return JSON.parse(localStorage.getItem(COMPARE_STORAGE_KEY) || '{}') } catch { return {} } })(); const curPlots = Array.isArray(existingRaw.plotIds) ? existingRaw.plotIds as string[] : compareSelection.plotIds; const curVillas = Array.isArray(existingRaw.villaIds) ? existingRaw.villaIds as string[] : compareSelection.villaIds; const list = category === 'plot' ? curPlots : curVillas; const exists = list.includes(l.id); const nextList = exists ? list.filter(id => id !== l.id) : [...list, l.id]; const nextState = { category, plotIds: category === 'plot' ? nextList : curPlots, villaIds: category === 'villa' ? nextList : curVillas, savedSnapshots: Array.isArray(existingRaw.savedSnapshots) ? existingRaw.savedSnapshots : [] }; setCompareSelection({ plotIds: nextState.plotIds, villaIds: nextState.villaIds }); try { localStorage.setItem(COMPARE_STORAGE_KEY, JSON.stringify(nextState)) } catch { } tell(exists ? `Removed ${l.name} from Compare.` : `Added ${l.name} to Compare (${nextList.length} ${category}s selected).`) }
  function openStudio(listing?: Listing) { setActiveProjectId(null); setActiveProjectName(null); if (listing) { const nextSite: Site = { ...sampleSite, address: `${listing.name}, ${listing.locality}, Telangana`, width: listing.width || 40, depth: listing.depth || 50, road: listing.roadWidthFt || 40, frontage: (['North', 'South', 'East', 'West'].includes(listing.facing) ? listing.facing : 'East') as Site['frontage'], sample: listing.sample && listing.id === listings[0].id, confirmed: false, zone: 'Unknown' }; setActive(listing); setSite(nextSite); setStudioConfig(prev => { const next = createInitialStudioConfig(nextSite, design); return { ...next, plot: { ...next.plot, location: `${listing.locality}, ${listing.district}, Telangana`, width: listing.width || 40, depth: listing.depth || 50, facing: listing.facing || 'East', roadWidthFt: listing.roadWidthFt || 40, cornerPlot: Boolean((listing as unknown as { cornerPlot?: boolean }).cornerPlot), linkedPropertyId: listing.id, linkedPropertyName: listing.name }, buildingType: listing.kind === 'villa' ? 'Residential villa' : 'Independent house', rooms: prev.rooms, exterior: prev.exterior, outdoor: prev.outdoor, vastu: prev.vastu, materials: prev.materials, budget: prev.budget } }) } go('studio') }
  async function persistProjectRecord(p: Project, scheduleToSave: ScheduleInput, successMsg: string) {
    if (!user) return;
    if (user.demo) {
      const exists = demo.projects.some((item) => item.id === p.id);
      const nextProjects = exists ? demo.projects.map((item) => (item.id === p.id ? p : item)) : [p, ...demo.projects];
      updateDemo({ ...demo, projects: nextProjects });
      tell(successMsg);
      return;
    }
    if (configured) {
      const db = browserDb();
      const { data: { user: sbUser } } = await db.auth.getUser();
      if (sbUser) {
        const { error } = await upsertSupabaseProject(sbUser.id, p, scheduleToSave);
        if (error) {
          tell(error.message);
          return;
        }
        await refresh();
        tell(successMsg);
        return;
      }
    }
    const res = await fetch('/api/projects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...p, schedule: scheduleToSave }),
    });
    if (!res.ok) {
      const errData = (await res.json().catch(() => ({}))) as { error?: string };
      tell(errData.error || 'Unable to save project.');
      return;
    }
    await refresh();
    tell(successMsg);
  }
  async function saveProject() {
    if (!requireUser()) return;
    const budgetEstimate = calculateConstructionBudget(studioConfig, site, design, interiorSavedCost, liveRateOverrides);
    const timelineEstimate = calculateConstructionTimeline11(studioConfig, scheduleInput, budgetEstimate);
    const projectId = activeProjectId ?? crypto.randomUUID();
    const projectName = activeProjectName || `${design.name} · ${studioConfig.plot.linkedPropertyName || site.survey}`;
    const p: Project = {
      id: projectId,
      owner_id: user!.id,
      name: projectName,
      site,
      design,
      result,
      rule_version: result.version,
      studio_config: studioConfig,
      interior_config: interiorRooms,
      budget_estimate: budgetEstimate,
      timeline_estimate: timelineEstimate,
    };
    setActiveProjectId(projectId);
    setActiveProjectName(projectName);
    await persistProjectRecord(
      p,
      scheduleInput,
      user!.demo
        ? `"${projectName}" saved to My Projects (local demo).`
        : `"${projectName}" saved to My Projects.`
    );
  }
  async function updateSavedProject(updated: Project) {
    if (!requireUser()) return;
    const scheduleToSave = stripStudioMetaFromSchedule(updated.schedule);
    await persistProjectRecord(updated, scheduleToSave, `"${updated.name}" updated.`);
  }
  async function deleteSavedProject(projectId: string) {
    if (!requireUser()) return;
    if (user!.demo) {
      updateDemo({ ...demo, projects: demo.projects.filter((p) => p.id !== projectId) });
      if (activeProjectId === projectId) {
        setActiveProjectId(null);
        setActiveProjectName(null);
      }
      tell('Project removed from My Projects.');
      return;
    }
    if (configured) {
      const db = browserDb();
      const { data: { user: sbUser } } = await db.auth.getUser();
      if (sbUser) {
        const { error } = await db.from('projects').delete().eq('id', projectId).eq('owner_id', sbUser.id);
        if (error) {
          tell(error.message);
          return;
        }
        if (activeProjectId === projectId) {
          setActiveProjectId(null);
          setActiveProjectName(null);
        }
        await refresh();
        tell('Project deleted.');
        return;
      }
    }
    const res = await fetch(`/api/projects?id=${encodeURIComponent(projectId)}`, { method: 'DELETE' });
    if (!res.ok) {
      tell('Unable to delete project.');
      return;
    }
    if (activeProjectId === projectId) {
      setActiveProjectId(null);
      setActiveProjectName(null);
    }
    await refresh();
    tell('Project deleted.');
  }
  function continueSavedProject(p: Project) {
    const parsedSite = siteSchema.parse(p.site);
    const parsedDesign = designSchema.parse(p.design);
    setSite(parsedSite);
    setDesign(parsedDesign);
    setStudioConfig(p.studio_config ?? createInitialStudioConfig(parsedSite, parsedDesign));
    setInteriorRooms(p.interior_config ?? {});
    setInteriorSavedCost(undefined);
    setScheduleInput(stripStudioMetaFromSchedule(p.schedule));
    setActiveProjectId(p.id);
    setActiveProjectName(p.name);
    go('studio');
  }
  async function favorite(l: Listing) { if (!requireUser()) return; if (user!.demo || !configured) { updateDemo({ ...demo, favorites: demo.favorites.includes(l.id) ? demo.favorites.filter(id => id !== l.id) : [...demo.favorites, l.id] }); return } const db = browserDb(); const response = liveFavorites.includes(l.id) ? await db.from('favorites').delete().eq('property_id', l.id).eq('owner_id', user!.id) : await db.from('favorites').insert({ property_id: l.id }); if (response.error) tell(response.error.message); else await refresh() }
  const favorites = (user?.demo || !configured) ? demo.favorites : liveFavorites;
  const projects = user?.demo ? demo.projects : liveProjects;
  const visits = (user?.demo || !configured) ? demo.visits : liveVisits;
  function requestVisit(l: Listing) { setActive(l); if (requireUser()) setModal('visit') }
  function exportReport() { const report = document.getElementById('report'); if (report) { report.innerHTML = ''; } window.print() }
  async function saveCreatedProject(payload: { id: string; name: string; brief: ProjectDesignBrief; plan: GeneratedBuildingPlan }) {
    const nextSite: Site = { width: payload.brief.widthFt, depth: payload.brief.lengthFt, road: payload.brief.roadAccessFt, unit: 'ft', zone: 'R1', frontage: payload.brief.facing, use: 'Independent residential', address: payload.brief.location, survey: `STUDIO-${payload.id.slice(0, 6).toUpperCase()}`, confirmed: payload.brief.plotDimensionsConfirmed, sample: true };
    const nextDesign: Design = { name: payload.name, width: Number((payload.plan.footprintWidthFt * 0.3048).toFixed(2)), depth: Number((payload.plan.footprintDepthFt * 0.3048).toFixed(2)), floors: payload.plan.floors, bedrooms: Math.max(1, Math.min(8, payload.brief.bedrooms || 3)), stilt: false, rotation: 0, x: 0, y: 0, style: 'courtyard' };
    const nextResult = calculate(nextSite, undefined, geometry(calculate(nextSite), nextDesign).height);
    const nextCfg = createInitialStudioConfig(nextSite, nextDesign);
    nextCfg.buildingType = payload.brief.buildingType === 'Villa' ? 'Residential villa' : payload.brief.buildingType === 'Commercial' ? 'Commercial building' : payload.brief.buildingType === 'Apartment' ? 'Apartment building' : 'Independent house';
    const budgetEstimate = calculateConstructionBudget(nextCfg, nextSite, nextDesign);
    const entry: Project = { id: payload.id, owner_id: user?.id, name: payload.name, site: nextSite, design: nextDesign, result: nextResult, rule_version: nextResult.version, studio_config: nextCfg, budget_estimate: budgetEstimate };
    if (user) {
      await persistProjectRecord(entry, scheduleInput, `"${payload.name}" saved to My Projects.`);
    } else {
      const existingIdx = demo.projects.findIndex((p) => p.id === payload.id);
      const nextList = existingIdx >= 0 ? demo.projects.map((p) => (p.id === payload.id ? entry : p)) : [entry, ...demo.projects];
      updateDemo({ ...demo, projects: nextList });
    }
  }
  const mainKey = page === 'buy' || page === 'plots' || page === 'villas' ? 'buy-group' : page === 'projects' || page === 'create-project' ? 'projects-group' : page;
  const activeBuyTab = page === 'villas' ? 'villas' : 'plots';
  const activeProjectsTab = page === 'create-project' ? 'create-project' : 'projects';
  return <div className="studio-shell-enter">
    {!(user?.role === 'professional' && (page === 'professional-dashboard' || page === 'dashboard')) && (
      <div className="demo-bar"><span className="status-dot" />{user?.demo ? `Local demo · ${user.role} workspace` : 'Preview release · fictional sample properties'}<span className="demo-note">Live planning coverage awaits verification</span><button onClick={() => { const demoBuyer: Identity = { id: 'demo-buyer', name: 'Vishnu', role: 'buyer', demo: true }; setUser(demoBuyer); try { sessionStorage.setItem(DEMO_IDENTITY_KEY, JSON.stringify(demoBuyer)) } catch { } tell('Demo buyer active. Data stays in this browser; no real enquiry is sent.') }}>Try buyer demo <ArrowRight size={12} /></button></div>
    )}
    <main key={mainKey}>
      {page === 'home' && <>
        <section className="hero" aria-labelledby="home-title">
          <div className="hero-copy">
            <div className="eyebrow"><MapPin size={15} /> Real estate &amp; architectural planning</div>
            <h1 id="home-title">Find your land.<br />Shape your <em>home.</em></h1>
            <p>Explore plots and villas. See what fits your site in 3D, then plan your construction timeline.</p>
            <div className="hero-actions">
              <button className="button primary" onClick={() => go('plots')}>Browse plots <ArrowUpRight size={17} /></button>
              <button className="button secondary" onClick={() => openStudio()}><Box size={17} /> Open Building Studio</button>
            </div>
          </div>
          <div className="hero-visual">
            <div className="visual-label"><Box size={14} /> Interactive 3D preview</div>
            <Scene result={calculate({ ...sampleSite, confirmed: true })} design={concepts[showcase]} presentation />
            <div className="concept-picker" role="group" aria-label="Preview a house design">
              {concepts.map((concept, i) => <button key={concept.style} aria-pressed={showcase === i} onClick={() => setShowcase(i)}>{concept.name.replace('The ', '')}</button>)}
            </div>
            <div className="floating-note">
              <span className="note-icon"><Layers size={19} /></span>
              <div><b>40 × 50 ft sample plot</b><small>40 × 50 ft sample plot · Drag to rotate</small></div>
              <button onClick={() => { setSite({ ...sampleSite }); setDesign(concepts[showcase]); openStudio() }} aria-label="Explore sample plot"><ArrowUpRight size={19} /></button>
            </div>
          </div>
        </section>
        <section className="section home-listings" aria-labelledby="featured-properties">
          <div className="section-heading">
            <div><h2 id="featured-properties">Featured properties</h2><p className="muted">Plots and villas across Telangana.</p></div>
            <button className="text-button" onClick={() => go('plots')}>Browse all plots <ArrowUpRight size={17} /></button>
          </div>
          <div className="property-grid">
            {allListings.slice(0, 3).map(l => <PropertyCard key={l.id} listing={l} saved={favorites.includes(l.id)} compared={compareSelection.plotIds.includes(l.id) || compareSelection.villaIds.includes(l.id)} onCompare={() => toggleCompareItem(l)} onStudio={l.kind === 'plot' ? () => openStudio(l) : undefined} onSave={() => void favorite(l)} onOpen={() => { setActive(l); setModal('detail') }} />)}
          </div>
        </section>
        <section className="studio-banner">
          <div className="banner-icon"><Compass size={46} strokeWidth={1.25} /></div>
          <div><h2>Already own a plot?</h2><p>Enter your address to start a plot plan, compare concepts, and estimate construction time.</p></div>
          <button className="button primary" onClick={() => openStudio()}>Start with your address <ArrowUpRight size={17} /></button>
        </section>
      </>}
      {(page === 'buy' || page === 'plots' || page === 'villas') && (
        <section className="w-full">
          <BuyRentMarketplace
            mode="Buy"
            defaultCategory={page === 'plots' ? 'plots' : page === 'villas' ? 'villas' : 'all'}
            favorites={favorites}
            onSave={favorite}
            onStudio={openStudio}
          />
        </section>
      )}
      {page === 'rent' && (
        <section className="w-full">
          <BuyRentMarketplace
            mode="Rent"
            favorites={favorites}
            onSave={favorite}
          />
        </section>
      )}
      {page === 'studio' && <Studio interiorRooms={interiorRooms} site={site} setSite={setSite} design={design} setDesign={setDesign} config={studioConfig} setConfig={setStudioConfig} scheduleInput={scheduleInput} interiorSavedCost={interiorSavedCost} liveRateOverrides={liveRateOverrides} result={result} onResetAll={() => { setInteriorSavedCost(undefined); setInteriorRooms({}); setActiveProjectId(null); setActiveProjectName(null); }} onSave={saveProject} onVisit={() => requestVisit(active)} onExport={exportReport} onSchedule={setScheduleInput} onOpenInteriorPage={() => go('interior')} onOpenAiInteriorPage={() => go('ai-interior')} tell={tell} />}
      {page === 'estimation' && <EstimationPage />}
      {page === 'buildconnect' && <BuildConnectPage />}
      {page === 'professional-dashboard' && <ProfessionalDashboard />}
      {page === 'interior' && <InteriorStudioModal mode="page" open={true} design={design} studioConfig={studioConfig} initialRoomConfigs={interiorRooms} projectId={activeProjectId} ownerId={user?.id} showAiRedesign={false} onDesignChange={setDesign} onSaveInterior={(configs, total) => { setInteriorRooms(configs); setInteriorSavedCost(total); tell('Interior design & room budget synced with Building Studio without double-counting.') }} onReturnToDesign={(configs, total) => { setInteriorRooms(configs); setInteriorSavedCost(total); go('studio') }} onCloseCancel={() => go('studio')} />}
      {page === 'ai-interior' && (
        <div className="mx-auto w-full max-w-[1440px] space-y-4 px-3 py-4 sm:px-[2.5%]">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E6DEC8] bg-white px-4 py-3 shadow-xs sm:px-5">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => go('studio')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6DEC8] bg-white px-3 py-1.5 text-xs font-semibold text-[#1C1710] transition hover:border-[#926C15] hover:text-[#926C15]"
              >
                <ArrowLeft size={14} /> Your design
              </button>
              <div>
                <h1 className="!m-0 !text-base font-bold text-[#1C1710] sm:!text-lg">
                  AI Interior Redesign
                </h1>
                <p className="!m-0 text-[11px] text-[#6B5E48]">
                  Upload a room photo and transform it with AI-powered interior design tools
                </p>
              </div>
            </div>
          </div>
          <AiInteriorRedesignSection projectId={activeProjectId} ownerId={user?.id} />
        </div>
      )}
      {page === 'discover' && <><Discovery admin={user?.role === 'admin' && !user.demo} favorites={favorites} onSave={favorite} properties={allListings} onOpenStudio={openStudio} onOpen={l => { setActive(l); setModal('detail') }} onScheduleVisit={l => requestVisit(l)} onContactSeller={l => { setActive(l); setModal('detail') }} /><div className="section"><button className="button secondary" onClick={() => go('sales')}>Sales and bookings</button> <button className="button secondary" onClick={() => go('services')}>Property services</button></div></>}
      {page === 'services' && <PropertyServices key={user?.id ?? 'guest'} user={user} properties={allListings} />}
      {page === 'sales' && <SalesDesk key={user?.id ?? 'guest'} user={user} properties={allListings} />}
      {page === 'compare' && <MaterialComparison />}
      {page === 'compare' && <ComparePropertiesPage ownerId={user?.id ?? 'guest-local'} properties={allListings} favorites={favorites} onSaveFavorite={l => void favorite(l)} onViewProperty={l => { setActive(l); setModal('detail') }} onScheduleVisit={l => requestVisit(l)} onBack={() => go('discover')} tell={tell} />}
      {(page === 'projects' || page === 'create-project') && (
        <section className="w-full">
          <SecondaryNavBar
            ariaLabel="Projects sections"
            variant="spotlight-up"
            activeId={activeProjectsTab}
            onSelect={(id) => go(id)}
            tabs={[
              { id: 'projects', label: 'My Projects' },
              { id: 'create-project', label: 'Create My Own Project' },
            ]}
          />
          {activeProjectsTab === 'create-project' ? (
            <div key="create-project" className="studio-tab-content-enter">
              <CreateProjectStudio
                ownerId={user?.id ?? 'guest-local'}
                onSaveToProjects={(p) => void saveCreatedProject(p)}
                onBackToProjects={() => go('projects')}
                tell={tell}
              />
            </div>
          ) : (
            <div key="projects" className="studio-tab-content-enter">
              {user && !user.demo && <BookingHistory userId={user.id} />}
              <MyProjectsSection
                user={user}
                projects={projects}
                loading={projectsLoading}
                favorites={favorites}
                visits={visits}
                allListings={allListings}
                renderPropertyCard={(l) => (
                  <PropertyCard
                    listing={l}
                    key={l.id}
                    saved
                    onSave={() => favorite(l)}
                    onOpen={() => {
                      setActive(l);
                      setModal('detail');
                    }}
                  />
                )}
                documentUploadNode={user ? <DocumentUpload user={user} tell={tell} /> : null}
                onOpenAuth={() => openAuth()}
                onOpenStudio={() => openStudio()}
                onOpenCreateProject={() => go('create-project')}
                onContinueProject={continueSavedProject}
                onUpdateProject={updateSavedProject}
                onDeleteProject={deleteSavedProject}
                onOpenListing={(l) => {
                  setActive(l);
                  setModal('detail');
                }}
                onToggleFavorite={favorite}
              />
            </div>
          )}
        </section>
      )}
      {page === 'sell' && <Sell user={user} demo={demo} updateDemo={updateDemo} tell={tell} signIn={() => openAuth()} onOpenDashboard={() => go('dashboard')} />}
      {page === 'dashboard' && (user?.role === 'professional' ? <ProfessionalDashboard /> : <SellerDashboardView />)}
      {page === 'admin' && <Admin user={user} tell={tell} refresh={refresh} />}
      {page === 'auth' && <section className="auth-page"><AuthPanel initialError={authUrlError} onDone={async (u, target) => { if (u) { setUser(u); if (u.demo) { try { sessionStorage.setItem(DEMO_IDENTITY_KEY, JSON.stringify(u)) } catch { } } } else await refresh(); const dest = target ? (target.startsWith('/') ? target : `/${target}`) : u?.role === 'admin' ? '/admin' : u?.role === 'professional' ? '/professional-dashboard' : u?.role === 'seller' ? '/dashboard' : '/'; window.location.assign(dest); }} tell={tell} onGoRegister={() => go('sell')} /></section>}
    </main><footer><div className="brand"><BrandWordmark compact /></div><p>Thoughtful beginnings. Better possibilities.</p><span>Preliminary feasibility only</span><button onClick={() => go('studio')}>Planning coverage & sources <ArrowUpRight size={14} /></button></footer>
    {modal && <div className="modal-backdrop" onClick={() => setModal(null)}><section className={`modal ${modal === 'detail' ? 'detail-modal' : ''}`} role="dialog" aria-modal="true" aria-label={modal === 'visit' ? 'Request site visit' : 'Property details'} onClick={e => e.stopPropagation()}><button className="close-modal" aria-label="Close dialog" onClick={() => setModal(null)}><X size={20} /></button>{modal === 'detail' && <><img className="detail-image" src={active.image} alt={`${active.name} architectural photo`} /><div className="detail-body"><span className="tag">{active.sample ? 'Fictional sample' : 'Listing'} · {active.status}</span><h2>{active.name}</h2><p className="muted"><MapPin size={15} /> {active.locality}, {active.district}, Telangana</p><div className="detail-stats"><strong>{money(active.price)}</strong><span>{active.area.toLocaleString()} sq ft</span><span>{active.facing} facing</span></div><p>{active.description}</p>{active.kind === 'plot' ? <p>{active.width} × {active.depth} ft · {active.roadWidthFt ? `${active.roadWidthFt} ft access road · ` : ''}seller-provided sample dimensions{active.id === listings[0].id ? ' · 40 ft road for Plot 24' : ''}</p> : active.kind === 'villa' ? <><p>{active.bedrooms} bedrooms · {active.construction}</p>{active.handover && <div className="notice">Seller’s Target Handover Date: {active.handover}. This is separate from the platform construction estimate.</div>}<p>Illustrative interior concept based on the listing's bedroom count. Actual room dimensions require a seller floor plan.</p><Interior key={active.id} design={{ ...concepts[0], bedrooms: active.bedrooms ?? 3 }} /></> : <p>{active.kind} · {active.locality}</p>}<div className="hero-actions">{active.kind === 'plot' && <button className="button primary" onClick={() => { setModal(null); openStudio(active) }}>Check What I Can Build <Box size={17} /></button>}<button className="button secondary" disabled={active.status !== 'Available'} onClick={() => requestVisit(active)}>Request a site visit <ArrowUpRight size={16} /></button></div><Enquiry user={user} property={active} tell={tell} signIn={() => openAuth()} /></div></>}{modal === 'visit' && <VisitForm listing={active} design={design} user={user!} onSubmit={async v => { if (!user?.demo) { fetch('/api/public/platform-sync', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'record_visit', payload: { propertyId: active.id, propertyName: active.name, propertyLocality: active.locality, scheduledDate: v.requested_date, notes: v.message } }) }).catch(() => {}); } if (user?.demo || !configured) { updateDemo({ ...demo, visits: [...demo.visits, { ...v, id: crypto.randomUUID(), status: 'requested', seller_reply: '' }] }); tell(user?.demo ? 'Demo request saved locally. Switch to the demo seller to respond.' : 'Visit request saved locally.') } else { const { error } = await browserDb().from('visits').insert(v); if (error) return tell(error.message); await refresh(); tell('Site visit request sent.') } setModal(null) }} />}</section></div>}
    {user?.demo && <div className="demo-switcher"><span>DEMO ROLE</span>{(['buyer', 'seller'] as const).map(role => <button key={role} className={user.role === role ? 'selected' : ''} onClick={() => { const nextUser: Identity = { id: `demo-${role}`, name: role === 'buyer' ? 'Vishnu' : 'Grove Seller', role, demo: true }; setUser(nextUser); try { sessionStorage.setItem(DEMO_IDENTITY_KEY, JSON.stringify(nextUser)) } catch { } go(role === 'seller' ? 'dashboard' : 'projects') }}>{role === 'buyer' ? 'Buyer' : 'Assigned seller'}</button>)}</div>}
    <div className="print-report"><h1>BuildScope Studio · Preliminary Feasibility</h1><p>{site.sample ? 'FICTIONAL SAMPLE — NOT A VERIFIED PARCEL' : 'NEEDS VERIFICATION'}</p><p>{site.address} · {site.survey}</p><p>{site.width} × {site.depth} {site.unit}; road {site.road} {site.unit}; frontage {site.frontage}; zone {site.zone}</p><p>Input origin: {site.sample ? 'demo fixture' : 'user-entered'}. User confirmation: {site.confirmed ? 'yes' : 'no'}.</p><p>{result.formula || result.missing.join('; ')}</p><PlotPlan result={result} design={design} frontage={site.frontage} /><p>{design.name}: {fit(result, design)}. {design.floors} storeys; {geometry(result, design).height.toFixed(1)} m assumed height.</p><p>Interior palette: {design.palette ?? 'Coastal'}. Living area: {design.openLiving === false ? 'compact' : 'open'}.</p><p>Rule version: {result.version}. {result.clause}</p><p>{RULE_URL}</p><p>Unresolved for real land: parcel, zoning, current jurisdiction, restrictions, amendment chain, parking and approvals. No approved architectural plans or structural design.</p><p>Schedule inputs: {JSON.stringify(scheduleInput)}</p></div>
  </div>;
}
function Empty({ icon, title, text, action, label }: { icon: React.ReactNode; title: string; text: string; action: () => void; label: string }) { return <div className="empty">{icon}<h3>{title}</h3><p>{text}</p><button className="button secondary" onClick={action}>{label}<ArrowRight size={16} /></button></div> }
function PropertyCard({ listing: l, saved, compared, onCompare, onStudio, onSave, onOpen }: { listing: Listing; saved: boolean; compared?: boolean; onCompare?: () => void; onStudio?: () => void; onSave: () => void; onOpen: () => void }) {
  const normalized = normalizeBaseListing(l as unknown as DiscoverInputLike);
  return <DiscoverPropertyCard item={normalized} saved={saved} compared={compared} showCompareCheckbox={false} onAddToCompareButton={onCompare} onSave={onSave} onViewDetails={onOpen} onTitleClick={onOpen} onOpenStudio={l.kind === 'plot' ? onStudio : undefined} />;
}
function Marketplace({ kind, data, favorites, compareIds, onToggleCompare, onSave, onOpen, onStudio }: { kind: 'plot' | 'villa'; data: Listing[]; favorites: string[]; compareIds: string[]; onToggleCompare: (l: Listing) => void; onSave: (l: Listing) => void; onOpen: (l: Listing) => void; onStudio: (l: Listing) => void }) {
  const storageKey = `realhouz-buy-state-${kind}`;
  const [search, setSearch] = useState('');
  const [budget, setBudget] = useState(0);
  const [committedSearch, setCommittedSearch] = useState('');
  const [committedBudget, setCommittedBudget] = useState(0);
  const [searching, setSearching] = useState(false);
  const [facing, setFacing] = useState('All');
  const [status, setStatus] = useState('All');
  const [price, setPrice] = useState(0);
  const [area, setArea] = useState(0);
  const [construction, setConstruction] = useState('All');
  const [layout, setLayout] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const raw = sessionStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as {
          search?: string;
          budget?: number;
          facing?: string;
          status?: string;
          price?: number;
          area?: number;
          construction?: string;
          layout?: boolean;
          scrollY?: number;
        };
        if (typeof parsed.search === 'string') {
          setSearch(parsed.search);
          setCommittedSearch(parsed.search);
        }
        if (typeof parsed.budget === 'number') {
          setBudget(parsed.budget);
          setCommittedBudget(parsed.budget);
        }
        if (typeof parsed.facing === 'string') setFacing(parsed.facing);
        if (typeof parsed.status === 'string') setStatus(parsed.status);
        if (typeof parsed.price === 'number') setPrice(parsed.price);
        if (typeof parsed.area === 'number') setArea(parsed.area);
        if (typeof parsed.construction === 'string') setConstruction(parsed.construction);
        if (typeof parsed.layout === 'boolean') setLayout(parsed.layout);
        if (typeof parsed.scrollY === 'number' && parsed.scrollY > 0) {
          requestAnimationFrame(() => window.scrollTo({ top: parsed.scrollY }));
        }
      }
    } catch {
      // ignore storage errors
    } finally {
      setHydrated(true);
    }
  }, [storageKey]);

  const persistBuyState = (scrollYOverride?: number) => {
    if (!hydrated) return;
    try {
      sessionStorage.setItem(
        storageKey,
        JSON.stringify({
          search,
          budget,
          facing,
          status,
          price,
          area,
          construction,
          layout,
          scrollY: scrollYOverride ?? window.scrollY,
        }),
      );
    } catch {
      // ignore storage errors
    }
  };

  useEffect(() => {
    persistBuyState(0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hydrated, search, budget, facing, status, price, area, construction, layout]);

  const handleSearchSubmit = () => {
    setSearching(true);
    setCommittedSearch(search.trim());
    setCommittedBudget(budget);
    setTimeout(() => setSearching(false), 180);
  };

  const handleReset = () => {
    setSearch('');
    setBudget(0);
    setCommittedSearch('');
    setCommittedBudget(0);
    setFacing('All');
    setStatus('All');
    setPrice(0);
    setArea(0);
    setConstruction('All');
    try {
      sessionStorage.removeItem(storageKey);
    } catch {
      // ignore
    }
  };

  const { items: filtered, notice: budgetNotice } = filterAndRankBuyListings(data, {
    kind,
    query: committedSearch || search,
    budget: committedBudget || budget,
    maxPrice: price,
    minArea: area,
    facing,
    status,
    construction,
  });

  const handleOpenCard = (l: Listing) => {
    persistBuyState(window.scrollY);
    onOpen(l);
  };

  const showcaseImages = kind === 'plot'
    ? [
        { src: '/images/properties/plot-corner.jpg', title: '40 ft Avenue Corner Plots', note: 'Boundary-marked plots ready for setback & 3D massing checks.' },
        { src: '/images/home/residential-plot.jpg', title: 'Park-Facing Enclaves', note: 'Green-buffered residential parcels across Hyderabad, Kokapet & Karimnagar.' },
        { src: '/images/home/construction-project.jpg', title: 'From Land to RCC Frame', note: 'Preview floor plans and phased schedules right inside Building Studio.' },
      ]
    : [
        { src: '/images/properties/courtyard-villa.jpg', title: 'Sunlit Courtyard Villas', note: 'Travertine & teak residences tailored for Telangana summers.' },
        { src: '/images/properties/terrace-villa.jpg', title: 'Cantilevered Terrace Homes', note: 'Multi-storey 4 BHK layouts with landscaped upper decks.' },
        { src: '/images/home/luxury-villa.jpg', title: 'Private Pool Pavilions', note: 'Indoor-outdoor living with ready & under-construction timelines.' },
      ];

  return (
    <section className="section page-section">
      <div className="eyebrow">{kind === 'plot' ? 'BUY PLOTS' : 'BUY VILLAS'}</div>
      <div className="section-heading">
        <div>
          <h1>{kind === 'plot' ? 'Your next chapter starts here.' : 'Find a place that feels like you.'}</h1>
          <p className="muted">
            {kind === 'plot'
              ? 'Explore residential plots with road-width context, plot dimensions, and instant 3D buildability checks.'
              : 'Explore ready and under-construction villas with bedroom layouts, finish previews, and handover timelines.'}{' '}
            All listings shown are labelled samples.
          </p>
        </div>
      </div>

      <div className="mb-7 grid grid-cols-1 gap-4 md:grid-cols-3">
        {showcaseImages.map((card) => (
          <div key={card.title} className="group relative h-48 overflow-hidden rounded-2xl border border-[#E6DEC8] bg-[#926C15] shadow-sm">
            <img src={card.src} alt={card.title} loading="lazy" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#634509]/90 via-[#634509]/30 to-transparent" />
            <div className="absolute bottom-3.5 left-4 right-4 text-white">
              <b className="block text-sm font-semibold">{card.title}</b>
              <span className="mt-0.5 block text-xs text-[#E6DEC8]">{card.note}</span>
            </div>
          </div>
        ))}
      </div>

      <BuySearchBar
        kind={kind}
        search={search}
        onSearchChange={(v) => {
          setSearch(v);
          setCommittedSearch(v);
        }}
        budget={budget}
        onBudgetChange={(v) => {
          setBudget(v);
          if (v === 0) setCommittedBudget(0);
        }}
        onSearchSubmit={handleSearchSubmit}
        searching={searching}
        price={price}
        onPriceChange={setPrice}
        area={area}
        onAreaChange={setArea}
        facing={facing}
        onFacingChange={setFacing}
        status={status}
        onStatusChange={setStatus}
        construction={construction}
        onConstructionChange={setConstruction}
        onReset={handleReset}
      />

      {budgetNotice && (
        <div role="status" className="notice mt-4 border-[#926C15]/40 bg-[#FAF7EF] text-[#1C1710]">
          <Info size={16} className="shrink-0 text-[#926C15]" />
          <span>{budgetNotice}</span>
        </div>
      )}

      <div className="results-heading">
        <p>
          {filtered.length} {kind === 'plot' ? 'plots' : 'villas'} to explore
        </p>
        {kind === 'plot' && (
          <button type="button" className="text-button" onClick={() => setLayout(!layout)}>
            {layout ? <Grid2X2 size={16} /> : <Layers size={16} />} {layout ? 'Card view' : 'Explore development layout'}
          </button>
        )}
      </div>

      {layout && kind === 'plot' ? (
        <Development data={filtered.slice(0, 12)} onOpen={handleOpenCard} />
      ) : (
        <div className="property-grid">
          {filtered.map((l) => (
            <PropertyCard
              key={l.id}
              listing={l}
              saved={favorites.includes(l.id)}
              compared={compareIds.includes(l.id)}
              onCompare={() => onToggleCompare(l)}
              onStudio={kind === 'plot' ? () => onStudio(l) : undefined}
              onSave={() => onSave(l)}
              onOpen={() => handleOpenCard(l)}
            />
          ))}
        </div>
      )}

      {!filtered.length && (
        <Empty
          icon={<Search />}
          title="No Properties Found"
          text="Try adjusting your budget, location, or filters."
          label="Reset filters"
          action={handleReset}
        />
      )}

      <div className="notice space-top">
        <Info size={16} /> Marketplace availability does not establish planning permission or title. Check site details separately in Building Studio.
      </div>
    </section>
  );
}
function Development({ data, onOpen }: { data: Listing[]; onOpen: (l: Listing) => void }) { const [perspective, setPerspective] = useState(true); return <div className="development"><div className="section-heading"><h3>Sample development layout</h3><button className="button secondary" onClick={() => setPerspective(!perspective)}>{perspective ? '2D layout' : '3D perspective'}</button></div><p className="muted">Illustrative grouped samples, not an approved development plan. Select a plot to inspect its details.</p>{perspective ? <DevelopmentScene data={data} onOpen={onOpen} /> : <div className="development-stage"><div className={perspective ? 'development-board perspective' : 'development-board'}><span className="north">↑ N</span><div className="plot-tiles">{data.map((l, i) => <button key={l.id} onClick={() => onOpen(l)} className={`plot-tile ${l.status.toLowerCase()}`}><b>{l.name.split(' · ')[0]}</b><span>{l.area} sq ft</span><small>{l.status}</small></button>)}</div><div className="development-road">ACCESS ROAD</div><div className="development-green"><Leaf size={20} /> Illustrative landscaped open space</div></div></div>}<div className="development-list">{data.map(l => <button key={l.id} onClick={() => onOpen(l)}><b>{l.name}</b><span>{l.status}</span><ArrowUpRight size={16} /></button>)}</div></div> }
function Studio({ interiorRooms, site, setSite, design, setDesign, config, setConfig, interiorSavedCost, liveRateOverrides, scheduleInput, result: r, onResetAll, onSave, onVisit, onExport, onSchedule, onOpenInteriorPage, onOpenAiInteriorPage, tell }: { interiorRooms: Record<string, RoomInteriorConfig>; site: Site; setSite: (s: Site) => void; design: Design; setDesign: (d: Design) => void; config: StudioConfig; setConfig: (c: StudioConfig) => void; interiorSavedCost?: number; liveRateOverrides?: StudioLiveRateOverrides; scheduleInput: ScheduleInput; result: Feasibility; onResetAll: () => void; onSave: () => void; onVisit: () => void; onExport: () => void; onSchedule: (s: ScheduleInput) => void; onOpenInteriorPage: () => void; onOpenAiInteriorPage: () => void; tell: (s: string) => void }) {
  const [view, setView] = useState<'3d' | '2d' | 'top'>('3d'), [tab, setTab] = useState('design'), [compare, setCompare] = useState(false), [question, setQuestion] = useState('Why is this front setback required?'), [answer, setAnswer] = useState(''), [busy, setBusy] = useState(false);
  const [walking, setWalking] = useState(false), [autoWalk, setAutoWalk] = useState(false), [walkPct, setWalkPct] = useState(0), [walkJumpTarget, setWalkJumpTarget] = useState<{ progress: number; token: number } | null>(null), [redesignAngleOffset, setRedesignAngleOffset] = useState(0);
  const [preset3d, setPreset3d] = useState<CameraViewPreset>('perspective'), [floorFilter, setFloorFilter] = useState<number | 'all'>('all'), [exploded, setExploded] = useState(false), [cutaway, setCutaway] = useState(false), [nightMode, setNightMode] = useState(false), [fullscreen3d, setFullscreen3d] = useState(false), [camResetToken, setCamResetToken] = useState(0), [active2dFloor, setActive2dFloor] = useState(0);
  const other = design.style === 'courtyard' ? concepts[1] : concepts[0]; const g = geometry(r, design), fitStatus = fit(r, design);
  const budgetReport = calculateConstructionBudget(config, site, design, interiorSavedCost, liveRateOverrides);
  const gWFt = g.width / 0.3048, gDFt = g.depth / 0.3048;
  const planCheck = generateSynchronizedFloorPlan(config, active2dFloor, gWFt, gDFt);
  async function ask() { setBusy(true); try { const res = await fetch('/api/assistant', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ question, site, design }) }); const data = await res.json(); setAnswer(data.answer || data.error) } catch { setAnswer('Assistant is unavailable. Open Why This Result? for the calculation and citations.') } finally { setBusy(false) } }
  const formatCrL = (n: number) => n >= 10000000 ? `₹${(n / 10000000).toFixed(2)} Cr` : `₹${(n / 100000).toFixed(1)} L`;


  const handleGenerate = () => { setWalking(false); setAutoWalk(false); setFloorFilter('all'); setExploded(false); setCutaway(false); setCamResetToken(t => t + 1); tell(`Generated ${config.architecturalStyle} ${config.buildingType} design across ${config.floors.count} floor(s).`) };
  const handleUpdate = () => { setCamResetToken(t => t + 1); tell('Updated 2D plan, 3D model, budget & timeline.') };

  const handleReset = () => { setWalking(false); setAutoWalk(false); setRedesignAngleOffset(0); setSite({ ...sampleSite }); setDesign(concepts[0]); setConfig(createInitialStudioConfig({ ...sampleSite }, concepts[0])); onResetAll(); tell('Reset Building Studio requirements to defaults.') };
  const handleRotate90 = () => {
    const nextRot = ((design.rotation + 90) % 360) as Design['rotation'];
    setDesign({ ...design, rotation: nextRot });
    tell(`Rotated building to ${nextRot}° orientation.`);
  };
  const handleRedesign = () => {
    const next = generateFilterAwareRedesign(site, design, config);
    setWalking(false);
    setAutoWalk(false);
    setView('3d');
    setPreset3d('perspective');
    setRedesignAngleOffset(n => n + 1);
    setDesign(next.design);
    setConfig(next.config);
    tell(`Redesigned (${next.variantIndex + 1}/${REDESIGN_VARIANT_LABELS.length}): ${next.variantLabel} · ${next.config.architecturalStyle} · ${next.design.floors} flr · ${next.design.bedrooms} BHK.`);
  };
  const toggleWalkthrough = () => {
    const next = !walking;
    setWalking(next);
    setAutoWalk(false);
    if (next) {
      setView('3d');
      setWalkPct(0);
      setWalkJumpTarget(null);
      tell('Walkthrough active — scroll inside the 3D view to walk through the home, or drag to look around.');
    }
  };
  const selectPreset3d = (p: CameraViewPreset) => {
    setWalking(false);
    setAutoWalk(false);
    setView(p === 'top' ? 'top' : '3d');
    setPreset3d(p);
    if (p === 'perspective') setRedesignAngleOffset(0);
    setCamResetToken(t => t + 1);
  };
  const walkStops = (design.floors >= 2
    ? [
        { label: 'Entrance', pct: 0 },
        { label: 'Living Lounge', pct: 34 },
        { label: 'Kitchen', pct: 48 },
        { label: 'Master Suite', pct: 62 },
        { label: '1st Floor', pct: 80 },
        { label: 'Garden', pct: 98 },
      ]
    : [
        { label: 'Entrance', pct: 0 },
        { label: 'Living Lounge', pct: 36 },
        { label: 'Kitchen', pct: 52 },
        { label: 'Master Suite', pct: 68 },
        { label: 'Garden', pct: 98 },
      ]) as ReadonlyArray<{ label: string; pct: number }>;
  const activeWalkZone =
    walkPct < 20
      ? 'Entrance & Garden'
      : walkPct < 42
        ? 'Foyer & Living Lounge'
        : walkPct < 56
          ? 'Dining & Modular Kitchen'
          : walkPct < 72
            ? 'Master Bedroom Suite'
            : design.floors >= 2 && walkPct < 90
              ? '1st Floor Suite & Balcony'
              : 'Garden & Outdoor Overlook';
  const currentVariantLabel = REDESIGN_VARIANT_LABELS[(design.facadeVariant ?? 0) % REDESIGN_VARIANT_LABELS.length];
  return <section className="studio-page"><div className="studio-heading"><div><h1>Building Studio</h1><p>Configure site &amp; requirements, explore synchronized 2D/3D designs, estimate construction cost &amp; schedule.</p></div><div className="inline"><button className="button secondary" onClick={onExport}><Download size={16} /> Export report</button><button className="button primary" onClick={onSave}><Bookmark size={16} /> Save concept</button></div></div>
  <div className="-mx-4 mb-6 sm:-mx-6 lg:-mx-8">
    <SecondaryNavBar
      ariaLabel="Building Studio Sections"
      tabs={[
        { id: 'design', label: 'Your Design' },
        {
          id: 'interior',
          label: 'Interior Design',
          dropdownItems: [
            { id: 'interior-studio', label: 'Interior Design Studio', icon: <Box size={14} /> },
            { id: 'interior-ai', label: 'AI Interior Redesign', icon: <Wand2 size={14} /> },
          ],
        },
        { id: 'estimates', label: 'Construction Estimation' },
        { id: 'rules', label: 'Rules & Sources' },
        { id: 'timeline', label: 'Construction Timeline' },
        { id: 'assistant', label: 'Ask Building Studio' },
      ]}
      activeId={tab}
      onSelect={(id) => {
        if (id === 'interior-studio' || id === 'interior') {
          onOpenInteriorPage();
        } else if (id === 'interior-ai') {
          onOpenAiInteriorPage();
        } else {
          setTab(id);
        }
      }}
    />
  </div>
  {tab === 'design' ? (
    <div className="studio-grid"><StudioRequirementsSidebar sectionScope="all" site={site} onSiteChange={setSite} design={design} onDesignChange={setDesign} config={config} onConfigChange={setConfig} result={r} budgetReport={budgetReport} capacityWarning={planCheck.capacityWarning} onGenerateBuilding={handleGenerate} onUpdateDesign={handleUpdate} onResetRequirements={handleReset} onSaveToProjects={onSave} onOpenInteriorStudio={onOpenInteriorPage} />
    <div className="studio-main"><div className={fullscreen3d ? "fixed inset-0 z-50 flex flex-col bg-white p-3" : ""}><div className="preview-toolbar"><div className="segmented"><button className={view !== '2d' ? 'selected' : ''} onClick={() => selectPreset3d('perspective')}><Box size={15} /> 3D Studio</button><button className={view === '2d' ? 'selected' : ''} onClick={() => { setWalking(false); setAutoWalk(false); setView('2d') }}><Grid2X2 size={15} /> 2D Plan</button></div><div className="inline flex-wrap"><span className={`fit-badge ${fitStatus.startsWith('Exceeds') ? 'warning' : fitStatus.startsWith('Needs') ? 'pending' : ''}`}><span className="status-dot" />{fitStatus}</span><button className={`icon-button ${view !== '2d' && preset3d === 'top' && !walking ? 'bg-[#926C15]/15 text-[#926C15]' : ''}`} title="Top-down view" onClick={() => selectPreset3d(preset3d === 'top' && !walking ? 'perspective' : 'top')}><Compass size={18} /></button></div></div>{view !== '2d' && <div className="mb-2 flex flex-wrap items-center justify-between gap-1.5 rounded-xl border border-[#E6DEC8] bg-white px-2.5 py-1.5 text-[11px]"><div className="flex flex-wrap items-center gap-1" role="group" aria-label="3D camera views">{(['perspective', 'front', 'rear', 'left', 'right', 'top'] as CameraViewPreset[]).map(p => <button key={p} type="button" aria-pressed={!walking && preset3d === p} onClick={() => selectPreset3d(p)} className={`rounded-md px-2.5 py-1 font-semibold capitalize transition ${!walking && preset3d === p ? 'bg-[#926C15] text-white shadow-xs' : 'bg-[#FFFFFF] text-[#1C1710] hover:bg-[#E6DEC8]/60'}`}>{p}</button>)}</div><div className="flex flex-wrap items-center gap-1"><select disabled={walking} aria-label="3D Floor focus" value={String(floorFilter)} onChange={e => setFloorFilter(e.target.value === 'all' ? 'all' : +e.target.value)} className="!m-0 !h-7 !px-2 !py-0 text-[11px]"><option value="all">All floors</option>{Array.from({ length: config.floors.count }, (_, i) => <option key={i} value={i}>{i === 0 ? 'Ground' : `Floor ${i}`}</option>)}</select><button type="button" disabled={walking} onClick={() => setExploded(e => !e)} className={`rounded-md px-2 py-1 font-semibold ${exploded ? 'bg-[#926C15] text-white' : 'border border-[#E6DEC8] bg-white text-[#1C1710]'}`}>Exploded</button><button type="button" disabled={walking} onClick={() => setCutaway(c => !c)} className={`rounded-md px-2 py-1 font-semibold ${cutaway ? 'bg-[#926C15] text-white' : 'border border-[#E6DEC8] bg-white text-[#1C1710]'}`}>Cutaway</button><button type="button" onClick={() => setNightMode(n => !n)} className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-semibold ${nightMode ? 'bg-[#926C15] text-white' : 'border border-[#E6DEC8] bg-white text-[#1C1710]'}`}>{nightMode ? <Moon size={11} /> : <Sun size={11} />}{nightMode ? 'Night' : 'Day'}</button>


<button type="button" aria-label="Reset 3D camera" onClick={() => { setView('3d'); setWalking(false); setAutoWalk(false); setRedesignAngleOffset(0); setPreset3d('perspective'); setFloorFilter('all'); setExploded(false); setCutaway(false); setCamResetToken(t => t + 1) }} className="rounded-md border border-[#E6DEC8] bg-white px-2 py-1 font-semibold text-[#6B5E48] hover:text-[#926C15]">Reset</button><button type="button" aria-label="Fullscreen 3D studio" onClick={() => setFullscreen3d(f => !f)} className="rounded-md border border-[#E6DEC8] bg-white px-1.5 py-1 text-[#1C1710]"><Expand size={12} /></button></div></div>}<div className={fullscreen3d ? 'relative min-h-0 flex-1 overflow-hidden rounded-2xl border border-[#E6DEC8]' : view === '2d' ? 'studio-preview plan-preview' : 'studio-preview'} onWheelCapture={() => { if (walking && autoWalk) setAutoWalk(false); }}>{view === '2d' ? <PlotPlan result={r} design={design} frontage={site.frontage} config={config} interactive selectedFloorIndex={active2dFloor} onSelectFloor={setActive2dFloor} onRoomResize={(roomId, wFt, dFt) => setConfig({ ...config, rooms: config.rooms.map(rm => rm.id === roomId ? { ...rm, widthFt: wFt, depthFt: dFt } : rm) })} /> : <Scene key={site.frontage} result={r} design={design} top={preset3d === 'top'} frontage={site.frontage} config={config} viewPreset={preset3d} walking={walking} autoWalk={autoWalk} walkJumpTarget={walkJumpTarget} onWalkProgress={setWalkPct} redesignAngleOffset={redesignAngleOffset} interiorRooms={interiorRooms} floorFilter={walking ? 'all' : floorFilter} exploded={!walking && exploded} interiorCutaway={!walking && cutaway} nightMode={nightMode} cameraResetToken={camResetToken} />}{!fullscreen3d && !walking && <div className="preview-overlay !top-auto !bottom-9 !left-3 max-w-[60%]"><span className="tag">{site.sample ? 'SAMPLE PLOT · NOT A VERIFIED PARCEL' : 'UNVERIFIED SITE'}</span><small>{site.width.toFixed(1)} × {site.depth.toFixed(1)} {site.unit} · {config.architecturalStyle} · {config.floors.count} flr{view !== '2d' ? ` · ${currentVariantLabel}` : ''}</small></div>}{view !== '2d' && (
      <div className="pointer-events-auto absolute right-3 top-3 z-10 flex flex-wrap items-center justify-end gap-1.5">
        <button
          type="button"
          onClick={handleRotate90}
          title="Rotate building 90° right on the 3D view"
          className="inline-flex items-center gap-1 rounded-xl border border-[#E6DEC8] bg-white/95 px-2.5 py-1.5 text-[11px] font-bold text-[#1C1710] shadow-sm backdrop-blur-sm transition hover:border-[#926C15] hover:text-[#926C15]"
        >
          <RotateCw size={12} className="text-[#926C15]" />
          <span>Rotate 90°</span>
          <span className="rounded bg-[#926C15]/12 px-1 py-0.5 text-[10px] font-bold text-[#926C15]">{design.rotation}°</span>
        </button>
        <button
          type="button"
          onClick={handleRedesign}
          title="Generate a fresh filter-matched architectural perspective & facade composition"
          className="inline-flex items-center gap-1 rounded-xl border border-[#E6DEC8] bg-white/95 px-2.5 py-1.5 text-[11px] font-bold text-[#1C1710] shadow-sm backdrop-blur-sm transition hover:border-[#926C15] hover:text-[#926C15]"
        >
          <Sparkles size={12} className="text-[#926C15]" />
          <span>Redesign</span>
        </button>
        <button
          type="button"
          aria-pressed={walking}
          onClick={toggleWalkthrough}
          title="Enter first-person 3D walkthrough and scroll to walk inside"
          className={`inline-flex items-center gap-1 rounded-xl px-3 py-1.5 text-[11px] font-bold shadow-sm backdrop-blur-sm transition ${
            walking
              ? 'border border-[#76550F] bg-[#926C15] text-white hover:bg-[#76550F]'
              : 'border border-[#926C15]/55 bg-white/95 text-[#926C15] hover:bg-[#926C15] hover:text-white'
          }`}
        >
          <Footprints size={12} />
          <span>{walking ? 'Exit Walkthrough' : 'Walkthrough'}</span>
        </button>
        {fullscreen3d && (
          <button
            type="button"
            onClick={() => setFullscreen3d(false)}
            className="inline-flex items-center gap-1 rounded-xl border border-[#E6DEC8] bg-white/95 px-2.5 py-1.5 text-[11px] font-bold text-[#1C1710] shadow-sm backdrop-blur-sm hover:border-[#926C15]"
          >
            <X size={12} /> Exit Fullscreen
          </button>
        )}
      </div>
    )}{view !== '2d' && walking && (
      <div className="pointer-events-auto absolute inset-x-3 bottom-2.5 z-10 mx-auto max-w-xl rounded-xl border border-[#E6DEC8] bg-white/90 px-3 py-2 shadow-md backdrop-blur-md">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full bg-[#926C15] px-2 py-0.5 text-[10px] font-bold text-white">
              <Footprints size={10} /> {activeWalkZone}
            </span>
            <span className="hidden font-medium text-[#6B5E48] sm:inline">
              Scroll to walk · Drag to look 360°
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            {walkStops.map(stop => {
              const isActiveStop = Math.abs(walkPct - stop.pct) <= 14;
              return (
                <button
                  key={stop.label}
                  type="button"
                  onClick={() => {
                    setAutoWalk(false);
                    setWalkJumpTarget(prev => ({ progress: stop.pct / 100, token: (prev?.token ?? 0) + 1 }));
                  }}
                  className={`rounded-md px-2 py-0.5 text-[10px] font-semibold transition ${
                    isActiveStop
                      ? 'bg-[#926C15]/15 font-bold text-[#926C15]'
                      : 'text-[#6B5E48] hover:bg-[#E6DEC8]/50 hover:text-[#1C1710]'
                  }`}
                >
                  {stop.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setAutoWalk(a => !a)}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold transition ${
                autoWalk
                  ? 'bg-[#926C15] text-white'
                  : 'border border-[#E6DEC8] bg-white text-[#1C1710] hover:border-[#926C15]'
              }`}
            >
              {autoWalk ? <Pause size={10} /> : <Play size={10} />}
              {autoWalk ? 'Pause' : 'Auto'}
            </button>
            <span className="w-7 text-right font-mono text-[10px] font-bold text-[#926C15]">{walkPct}%</span>
          </div>
        </div>
        <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-[#E6DEC8]/70">
          <div
            className="h-full rounded-full bg-[#926C15] transition-all duration-150"
            style={{ width: `${Math.max(4, walkPct)}%` }}
          />
        </div>
      </div>
    )}{view !== '2d' && !walking && !fullscreen3d && <span className="preview-bottom">Drag to orbit · Scroll to zoom · {config.buildingType}</span>}</div></div><div className="metrics"><div><span>Buildable footprint</span><strong>{r.footprint?.toFixed(1) ?? '—'} <small>m²</small></strong></div><div><span>Front setback</span><strong>{r.front ?? '—'} <small>m</small></strong></div><div><span>Side / rear setback</span><strong>{r.side ?? '—'} <small>m</small></strong></div><div><span>Concept built-up area</span><strong>{g.builtUp.toFixed(0)} <small>m²</small></strong></div><div><span>Indicative est. budget</span><strong>{formatCrL(budgetReport.totalEstimatedBudgetInr)}</strong></div></div>
      <div className="design-panel"><div className="section-heading"><div><h3>House concepts</h3><BriefControl design={design} onDesign={setDesign} /></div><button className="text-button" onClick={() => setCompare(!compare)}><Layers size={16} />{compare ? 'Hide comparison' : 'Compare designs'}</button></div><div className="concept-options">{concepts.map(c => <button className={design.style === c.style ? 'concept-option selected' : 'concept-option'} key={c.name} onClick={() => { setDesign(c); setConfig({ ...config, floors: { ...config.floors, count: c.floors }, rooms: createDefaultRooms(c.floors, c.bedrooms) }) }}><span className="concept-icon"><House size={29} strokeWidth={1.2} /></span><span><b>{c.name}</b><small>{c.bedrooms} bedrooms · {c.width} × {c.depth} m</small></span>{design.style === c.style ? <Check size={18} /> : <ArrowUpRight size={18} />}</button>)}</div><div className="form-grid design-controls"><label>Bedrooms<select value={design.bedrooms} onChange={e => { const b = +e.target.value; setDesign({ ...design, bedrooms: b }); setConfig({ ...config, rooms: createDefaultRooms(config.floors.count, b) }) }}>{[2, 3, 4, 5].map(n => <option key={n}>{n}</option>)}</select></label><label>Residential floors<select value={design.floors} onChange={e => { const fl = +e.target.value; setDesign({ ...design, floors: fl }); setConfig({ ...config, floors: { ...config.floors, count: fl }, rooms: createDefaultRooms(fl, design.bedrooms) }) }}>{[1, 2, 3, 4].map(n => <option key={n}>{n}</option>)}</select></label><label>Concept width (m)<input type="number" min="3" max="20" step=".1" value={design.width} onChange={e => setDesign({ ...design, width: Math.min(20, Math.max(3, +e.target.value)) })} /></label><label>Concept depth (m)<input type="number" min="3" max="25" step=".1" value={design.depth} onChange={e => setDesign({ ...design, depth: Math.min(25, Math.max(3, +e.target.value)) })} /></label><label>Move left / right (m)<input type="range" min="-3" max="3" step=".1" value={design.x} onChange={e => setDesign({ ...design, x: +e.target.value })} /><small>{design.x.toFixed(1)} m from centre</small></label><label>Move rear / front (m)<input type="range" min="-3" max="3" step=".1" value={design.y} onChange={e => setDesign({ ...design, y: +e.target.value })} /><small>{design.y.toFixed(1)} m from centre</small></label></div><div className="design-actions"><label className="check-label"><input type="checkbox" checked={design.stilt} onChange={e => { const checked = e.target.checked; setDesign({ ...design, stilt: checked }); setConfig({ ...config, floors: { ...config.floors, stiltParking: checked }, outdoor: { ...config.outdoor, carParking: checked } }) }} /> Include stilt parking concept</label></div><p className="field-help">Bedroom count is a design brief, synced with Floor &amp; Room requirements. Stilt adds 2.7 m; storeys use 3.1 m each plus 0.9 m roof allowance.</p>{compare && <div className="compare-designs">{[design, other].map((c, i) => <div key={i}><PlotPlan result={calculate(site, undefined, geometry(r, c).height)} design={c} frontage={site.frontage} /><b>{c.name}</b><p>{fit(calculate(site, undefined, geometry(r, c).height), c)}</p><small>{geometry(r, c).height.toFixed(1)} m concept height · {geometry(r, c).builtUp.toFixed(0)} m² built-up</small></div>)}</div>}<div className="studio-cta"><button className="button primary" onClick={() => setTab('timeline')}><Clock3 size={17} /> Estimate Construction Time</button><button className="text-button" onClick={onVisit}>Request a site visit <ArrowUpRight size={17} /></button></div></div>
    </div></div>
  ) : (
    <div className="mx-auto max-w-[1400px]">
      {tab === 'estimates' && <MaterialLink location={site.address} brief={[site.use, site.width+' × '+site.depth+' '+site.unit, design.floors+' floors', 'Budget INR '+budgetReport.totalEstimatedBudgetInr].join(', ')} requirements={budgetReport.materials.map(m=>({...m,quantity:Number(m.quantity.replaceAll(',',''))}))} />}
      {tab === 'estimates' && <ConstructionEstimates report={budgetReport} maxBudgetInr={config.budget.maxBudgetInr} interiorSyncedFromStudio={interiorSavedCost !== undefined} onOpenInteriorStudio={onOpenInteriorPage} />}
      {tab === 'rules' && <div className="rules-panel"><div className="notice"><Info size={17} /><span>{r.status} · {site.sample ? 'Sample historical rule excerpt. No real parcel has been verified.' : 'Live feasibility is blocked until authoritative coverage is published.'}</span></div>{r.missing.length > 0 ? <><h3>What needs verification?</h3><ul>{r.missing.map(m => <li key={m}>{m}</li>)}</ul></> : <><h3>Why This Result?</h3><p>{r.clause}</p><div className="formula">{r.formula}</div><p>Checked rectangle: {r.buildWidth?.toFixed(3)} × {r.buildDepth?.toFixed(3)} m. Historical table height ceiling: {r.maxHeight} m. A permitted maximum floor count, coverage cap and parking capacity are not resolved.</p><p>Road classification: {site.road.toFixed(3)} {site.unit} → {r.road.toFixed(3)} m. Rule 5(xvii) uses statutory equivalences for listed road widths only.</p></>}<div className="source-card"><span className="tag">OFFICIAL SOURCE · HISTORICAL EXCERPT</span><h3>G.O.Ms.No.168 · Building Rules, 2012</h3><p>Rule 5(b), Table III rows 3–4; Rule 4 approach roads; Rule 5(xvii). Excerpt coverage: independent residential, R1/R2 demo, plots above 100 and up to 300 m², roads 9–24 m, height up to 10 m.</p><a href={RULE_URL} target="_blank" rel="noreferrer">Read official source <ArrowUpRight size={15} /></a><small>Source order date: 07 Apr 2012 · Version {r.version}</small></div><div className="source-card"><h3>Metropolitan Development Plan 2031</h3><p>G.O.33 dated 24 Jan 2013, Section A, Table 1.1: R1/R2 residential use categories. This excerpt does not establish the zone of an entered parcel.</p><a href={ZONE_URL} target="_blank" rel="noreferrer">View zoning source <ArrowUpRight size={15} /></a></div><h3>Coverage register</h3><p>Current verified live planning areas: <b>0</b>. Hyderabad-region sample only. Current jurisdiction notifications, amendment chain, sanctioned layout, road widening, lake / FTL / buffer restrictions, airport and other site-specific controls must be resolved before publishing live coverage.</p><div className="source-links"><a href="https://buildnow.telangana.gov.in/go-and-act/" target="_blank" rel="noreferrer">Current government-order register ↗</a><a href="https://hydraa.telangana.gov.in/functions/asset-protection" target="_blank" rel="noreferrer">HYDRAA asset protection ↗</a><a href="https://lakes.hmda.gov.in/" target="_blank" rel="noreferrer">HMDA lake records ↗</a></div></div>}
      {tab === 'timeline' && <Timeline design={design} other={other} onChange={onSchedule} config={config} budgetReport={budgetReport} />}
      {tab === 'assistant' && <div className="assistant-panel"><span className="assistant-icon"><MessageCircle size={24} /></span><h3>Ask about your actual calculation.</h3><p className="muted">A cited explanation of your checked dimensions and missing information. Calculations always come from the deterministic engine.</p><div className="prompt-chips">{['Explain my setbacks', 'Does this design fit?', 'How does stilt affect height?'].map(q => <button key={q} onClick={() => setQuestion(q)}>{q}</button>)}</div><div className="ask-input"><input aria-label="Ask Building Studio" value={question} maxLength={1000} onChange={e => setQuestion(e.target.value)} onKeyDown={e => { if (e.key === 'Enter' && question.trim()) void ask() }} /><button disabled={busy || !question.trim()} aria-label="Send question" onClick={ask}><Send size={18} /></button></div>{answer && <div className="answer" role="status"><span className="tag">DETERMINISTIC CITED EXPLANATION</span><p>{answer}</p>{!r.missing.length && <a href={RULE_URL} target="_blank" rel="noreferrer">G.O.168 · Rule 5, Table III ↗</a>}</div>}<p className="field-help">Document extraction and natural-language design / scheduling controls are not enabled in this release. Uploaded files are stored privately and never automatically treated as verified measurements.</p></div>}
    </div>
  )}
  </section>
}
function VisitForm({ listing, design, user, onSubmit }: { listing: Listing; design: Design; user: Identity; onSubmit: (v: Omit<Visit, 'id' | 'status' | 'seller_reply'>) => Promise<void> }) { const [share, setShare] = useState(false), [busy, setBusy] = useState(false); return <div className="auth-content"><span className="eyebrow">LET’S TAKE THE NEXT STEP</span><h2>See the possibilities in person.</h2><p>{listing.name} · {listing.locality}</p><form onSubmit={async e => { e.preventDefault(); const data = new FormData(e.currentTarget); setBusy(true); try { await onSubmit({ property_id: listing.id, buyer_id: user.demo ? 'demo-buyer' : user.id, requested_date: String(data.get('date')), message: String(data.get('message')), shared_concept: share ? design : null }) } finally { setBusy(false) } }}><label>Preferred date<input name="date" type="date" min={new Date().toISOString().slice(0, 10)} required /></label><label>Anything the seller should know?<textarea name="message" rows={3} maxLength={1000} placeholder="Preferred time, questions about access…" /></label><label className="check-label"><input type="checkbox" checked={share} onChange={e => setShare(e.target.checked)} /><span>Share a copy of “{design.name}” with the assigned seller for this request.</span></label><p className="field-help">Your survey documents and other private designs stay private. {user.demo ? 'This demonstration request is saved only in your browser.' : 'The seller will confirm availability.'}</p><button className="button primary full" disabled={busy}>{busy ? 'Submitting…' : 'Request site visit'} <ArrowUpRight size={17} /></button></form></div> }
function DocumentUpload({ user, tell, application = false, onPath }: { user: Identity; tell: (s: string) => void; application?: boolean; onPath?: (path: string) => void }) { const [busy, setBusy] = useState(false), [files, setFiles] = useState<{ name: string; path: string }[]>([]); return <div className="document-upload"><div><Upload size={22} /><h3>{application ? 'Authority verification document' : 'Private survey documents'}</h3><p>PDF, JPG or PNG · maximum 10 MB. {application ? 'Visible to administrators for this application.' : 'Only your account can access these files.'}</p></div><label className="button secondary">{busy ? 'Uploading…' : 'Choose document'}<input type="file" disabled={busy} accept="application/pdf,image/png,image/jpeg" onChange={async e => { const file = e.target.files?.[0]; if (!file) return; if (file.size > 10485760 || !['application/pdf', 'image/png', 'image/jpeg'].includes(file.type)) { tell('Choose a PDF, PNG or JPG under 10 MB.'); return } if (user.demo || !configured) { tell('Local mode does not upload documents. Configure Supabase in .env.local to store files privately.'); return } setBusy(true); try { const path = `${user.id}/${application ? 'verification' : 'surveys'}/${crypto.randomUUID()}.${file.name.split('.').pop()}`; const { error } = await browserDb().storage.from('private-documents').upload(path, file); if (error) throw error; setFiles([...files, { name: file.name, path }]); onPath?.(path); tell('Document uploaded privately. No measurements have been extracted.') } catch (e) { tell(`Upload failed: ${(e as Error).message}`) } finally { setBusy(false); e.target.value = '' } }} /></label>{files.map(f => <button key={f.path} className="text-button" onClick={async () => { const { data, error } = await browserDb().storage.from('private-documents').createSignedUrl(f.path, 60); if (error) tell(error.message); else window.open(data.signedUrl, '_blank', 'noopener,noreferrer') }}>{f.name} ↗</button>)}</div> }
function Sell({ user, demo, updateDemo, tell, signIn, onOpenDashboard }: { user: Identity | null; demo: DemoData; updateDemo: (d: DemoData) => void; tell: (s: string) => void; signIn: () => void; onOpenDashboard: () => void }) {
  const [path, setPath] = useState(''), [busy, setBusy] = useState(false);
  const [regChoice, setRegChoice] = useState<'select' | 'seller' | 'others'>('select');
  const isApprovedSeller = Boolean(user && (user.role === 'seller' || user.role === 'admin'));
  if (!isApprovedSeller && regChoice === 'others') {
    return (
      <section className="section page-section sell-page">
        <div>
          <button
            type="button"
            onClick={() => setRegChoice('select')}
            className="mb-4 inline-flex items-center gap-1.5 rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2 text-xs font-semibold text-[#926C15] hover:border-[#926C15]"
          >
            ← Back to Who are you?
          </button>
          <span className="eyebrow">BUILDCONNECT PROFESSIONAL NETWORK</span>
          <h1>Partner with RealHouz.<br />Grow your projects.</h1>
          <p className="lead">Register as a Builder, Architect, Interior Designer, or Material Vendor.<br />Select your category from the dropdown and complete your verification.</p>
          <div className="sell-steps">
            {[['01', 'Choose category & fill details', 'Select your profession from the dropdown and enter your credentials.'], ['02', 'Upload verification documents', 'Provide identity, qualification, and business certificates securely.'], ['03', 'Admin approval & live profile', 'Once approved, sign in via Others to manage enquiries and quotations.']].map(([n, t, p]) => <div key={n}><span>{n}</span><div><h3>{t}</h3><p>{p}</p></div></div>)}
          </div>
          <div className="notice">Every professional registration starts as Pending. Sign in and BuildConnect listing access are activated only after admin approval.</div>
        </div>
        <ProfessionalRegistrationFlow
          onBack={() => setRegChoice('select')}
          onSignIn={signIn}
          tell={tell}
        />
      </section>
    );
  }
  return <section className="section page-section sell-page">
    <div>
      <span className="eyebrow">GOOD CONNECTIONS START WITH TRUST</span>
      <h1>Help someone find<br />their next beginning.</h1>
      <p className="lead">List a plot or villa on RealHouz.<br />We verify your authority before enabling seller access.</p>
      <div className="sell-steps">
        {[['01', 'Register & upload documents', 'Submit your Aadhaar, PAN, Building Permit, and Encumbrance Statement.'], ['02', 'Admin verification', 'An administrator verifies your identity, location, and documents.'], ['03', 'Activate & list properties', 'Once approved, sign in to manage your property listings and enquiries.']].map(([n, t, p]) => <div key={n}><span>{n}</span><div><h3>{t}</h3><p>{p}</p></div></div>)}
      </div>
      <div className="notice">Every seller registration starts as Pending. Sign in and listing access are activated only after admin approval.</div>
    </div>
    {!isApprovedSeller ? (
      regChoice === 'select' ? (
        <div className="application-card space-y-5">
          <div className="border-b border-[#E6DEC8] pb-4">
            <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#926C15]">
              Registration Selection
            </span>
            <h2 className="!mb-0 mt-1 text-2xl font-bold text-[#1C1710]">Who are you?</h2>
            <p className="muted !mb-0 mt-1">
              Choose how you would like to partner with RealHouz.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setRegChoice('seller')}
              className="group flex flex-col justify-between rounded-2xl border-2 border-[#E6DEC8] bg-[#FBF8F1] p-5 text-left transition hover:border-[#926C15] hover:bg-[#F5EFE0]/60"
            >
              <div>
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#926C15] text-lg text-white">
                  🏡
                </span>
                <h3 className="mt-3 text-base font-bold text-[#1C1710] group-hover:text-[#926C15]">
                  Sell a Property
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#4F4535]">
                  For property owners who want to sell their properties.
                </p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[#926C15]">
                Continue as Property Owner <ArrowRight size={14} />
              </span>
            </button>

            <button
              type="button"
              onClick={() => setRegChoice('others')}
              className="group flex flex-col justify-between rounded-2xl border-2 border-[#E6DEC8] bg-[#FBF8F1] p-5 text-left transition hover:border-[#926C15] hover:bg-[#F5EFE0]/60"
            >
              <div>
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#16120B] text-lg text-[#DBB42C]">
                  🏗️
                </span>
                <h3 className="mt-3 text-base font-bold text-[#1C1710] group-hover:text-[#926C15]">
                  Others
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#4F4535]">
                  For construction professionals who want to register their services on RealHouz.
                </p>
              </div>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold text-[#926C15]">
                Register as a Professional <ArrowRight size={14} />
              </span>
            </button>
          </div>
          <div className="border-t border-[#E6DEC8] pt-3 text-xs text-[#6B5E48]">
            Already approved?{' '}
            <button type="button" onClick={signIn} className="font-bold text-[#926C15] hover:underline">
              Sign in via Others →
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => setRegChoice('select')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2 text-xs font-semibold text-[#926C15] hover:border-[#926C15]"
          >
            ← Back to Who are you?
          </button>
          <SellerRegistrationCard onSignIn={signIn} tell={tell} />
        </div>
      )
    ) : <div className="application-card">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#E6DEC8] pb-3">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#926C15]">Verified Seller Account</span>
          <h2 className="!mb-0 mt-1">Sell a Property</h2>
          <p className="muted !mb-0 mt-1">Signed in as <strong>{user?.name}</strong></p>
        </div>
        <button type="button" className="button secondary" onClick={onOpenDashboard}>Seller Workspace <ArrowUpRight size={15} /></button>
      </div>
      <form onSubmit={async e => { e.preventDefault(); const data = new FormData(e.currentTarget); setBusy(true); try { const propName = String(data.get('name')); const desc = String(data.get('description')); const property_description = propName + ' — ' + desc; if (!user!.demo) { const res = await fetch('/api/public/platform-sync', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'submit_seller_property', payload: { name: propName, kind: String(data.get('kind') || 'plot'), locality: String(data.get('locality') || 'Kokapet'), district: String(data.get('district') || 'Rangareddy'), price: Number(data.get('price') || 7500000), plotAreaSqFt: Number(data.get('area') || 2000), description: desc } }) }); const json = await res.json().catch(() => ({})); if (!res.ok) throw new Error(json.error || 'Submission rejected.'); } if (user!.demo || !configured) { updateDemo({ ...demo, applications: [...demo.applications, { id: crypto.randomUUID(), property_description, status: 'pending' }] }); tell(user!.demo ? 'Property submission recorded in your workspace.' : 'Property listing submitted for administrator approval before publication.') } else { if (!path) { tell('Property queued in Admin Property Approval Requests. Upload optional Supabase document if needed.'); return } const { error } = await browserDb().from('seller_applications').insert({ applicant_id: user!.id, property_description, document_path: path }); if (error) throw error; tell('Property listing submitted for administrator publication.') } } catch (e) { tell((e as Error).message) } finally { setBusy(false) } }}><label>Property or development name<input required name="name" maxLength={120} /></label><div className="form-grid"><label>Property type<select name="kind"><option value="plot">Residential Plot</option><option value="villa">Villa</option></select></label><label>Locality<input name="locality" defaultValue="Kokapet" required /></label><label>District<input name="district" defaultValue="Rangareddy" required /></label><label>Price (INR)<input name="price" type="number" min="100000" defaultValue="7500000" required /></label><label>Plot Area (sq ft)<input name="area" type="number" min="200" defaultValue="2000" required /></label></div><label>Address, specifications and your authority<textarea required name="description" rows={4} minLength={20} maxLength={2000} placeholder="Telangana address, plot/survey number and property specifications…" /></label><DocumentUpload user={user!} tell={tell} application onPath={setPath} /><label className="check-label"><input type="checkbox" required /> I confirm that I am authorised to list this property.</label><button className="button primary full" disabled={busy}>Submit property listing <ArrowRight size={17} /></button><p className="field-help">Publication is enabled after administrator listing review.</p>{demo.applications.map(a => <p key={a.id} className="notice">Submitted: {a.property_description} ({a.status})</p>)}</form>
    </div>}
  </section>
}
function Enquiry({ user, property, tell, signIn }: { user: Identity | null; property: Listing; tell: (s: string) => void; signIn: () => void }) { return <details className="space-top"><summary>Ask the seller a question / report a listing</summary><form onSubmit={async e => { e.preventDefault(); if (!user) return signIn(); const data = new FormData(e.currentTarget), message = String(data.get('message')), report = data.get('kind') === 'report'; if (!user.demo) { await fetch('/api/public/platform-sync', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'submit_support_ticket', payload: { category: report ? 'Fake property listing' : 'General enquiry', subject: `${report ? 'Listing Report' : 'Property Enquiry'}: ${property.name}`, description: message, email: String(data.get('contact') || user.email || '') } }) }).catch(() => {}); } if (user.demo || !configured) return tell(user.demo ? 'Local mode: no live enquiry was sent to Supabase. Use the visit demo or configure Supabase in .env.local.' : report ? 'Report submitted to RealHouz Support & Verification Admin queue.' : 'Enquiry logged for seller & support review.'); const { error } = await browserDb().from(report ? 'reports' : 'enquiries').insert(report ? { property_id: property.id, reason: message } : { property_id: property.id, message, contact: String(data.get('contact') ?? ''), consent_at: new Date().toISOString() }); tell(error ? error.message : report ? 'Report submitted to administrators.' : 'Enquiry sent to the assigned seller.') }}><label>Contact email<input type="email" name="contact" required /></label><label className="check-label"><input type="checkbox" required />I agree to be contacted about this submission.</label><label>Type<select name="kind"><option value="enquiry">Ask a question</option><option value="report">Report this listing</option></select></label><label>Message<textarea name="message" required maxLength={2000} /></label><button className="button secondary">Submit <Send size={15} /></button></form></details> }
function SellerDashboard({ user, visits, demo, updateDemo, refresh, tell }: { user: Identity | null; visits: Visit[]; demo: DemoData; updateDemo: (d: DemoData) => void; refresh: () => Promise<void>; tell: (s: string) => void }) { const [properties, setProperties] = useState<Record<string, any>[]>([]), [enquiries, setEnquiries] = useState<Record<string, any>[]>([]), [reply, setReply] = useState<Record<string, string>>({}); async function load() { if (!user || user.demo) return; const db = browserDb(); const { data: a, error: ae } = await db.from('assignments').select('property_id').eq('seller_id', user.id).eq('active', true); if (ae) return tell(ae.message); const ids = a?.map(v => v.property_id) ?? []; const [p, e] = await Promise.all([db.from('properties').select('*').in('id', ids), db.from('enquiries').select('*').in('property_id', ids)]); if (p.error || e.error) tell(p.error?.message || e.error?.message || 'Unable to load'); setProperties(p.data ?? []); setEnquiries(e.data ?? []) } useEffect(() => { void load() }, [user?.id]); if (!user || !['seller', 'admin'].includes(user.role)) return <section className="section"><Empty icon={<ShieldCheck />} title="An active assignment is required" text="Pending applicants cannot manage or publish properties." label="Apply to sell" action={() => location.assign('/sell')} /></section>; const visibleVisits = user.demo ? visits.filter(v => v.property_id === listings[0].id) : visits; return <section className="section page-section"><span className="eyebrow">SELLER WORKSPACE</span><div className="section-heading"><h1>Good conversations.<br />New beginnings.</h1><span className="tag">{user.demo ? 'DEMO · PLOT 24 ASSIGNED' : 'PROPERTY-SCOPED ACCESS'}</span></div><p className="muted">Manage only your active assignments. Publication decisions remain with the platform administrator.</p><h3>Site visit requests</h3>{!visibleVisits.length && <p className="notice">No requests yet. As the demo buyer, request a visit to Plot 24 and explicitly share a concept to see it here.</p>}{visibleVisits.map(v => <div className="request-card seller-request" key={v.id}><div><span className="tag">{v.status}</span><h3>Visit · {v.requested_date}</h3><p>{v.message || 'No additional message'}</p>{v.shared_concept ? <p><Box size={16} /> Buyer-shared snapshot: <b>{v.shared_concept.name}</b> · {v.shared_concept.width} × {v.shared_concept.depth} m · {v.shared_concept.floors} floors</p> : <p className="muted">No design shared. Private projects are not accessible.</p>}</div><form onSubmit={async e => { e.preventDefault(); const data = new FormData(e.currentTarget), status = String(data.get('status')), seller_reply = String(data.get('reply')); if (user.demo) { updateDemo({ ...demo, visits: demo.visits.map(item => item.id === v.id ? { ...item, status, seller_reply } : item) }); tell('Demo reply saved. Switch to buyer to view it.') } else { const { data: changed, error } = await browserDb().from('visits').update({ status, seller_reply }).eq('id', v.id).select('id'); if (error || !changed?.length) return tell(error?.message || 'Assignment inactive; access denied.'); await refresh(); tell('Response saved.') } }}><label>Response<textarea name="reply" required maxLength={1000} defaultValue={v.seller_reply} placeholder="Confirm a time or suggest another date…" /></label><div className="inline"><select name="status" aria-label="Visit response"><option value="confirmed">Confirm visit</option><option value="reschedule">Suggest reschedule</option><option value="declined">Decline</option></select><button className="button primary">Send response <Send size={15} /></button></div></form></div>)}<h3 className="space-top">Assigned properties</h3>{user.demo ? <div className="notice">Plot 24 · The Grove. The local demonstration supports visit responses; publication and assignment changes require live Supabase accounts.</div> : properties.map(p => <form key={p.id} className="management-card" onSubmit={async e => { e.preventDefault(); const f = new FormData(e.currentTarget); const { data: changed, error } = await browserDb().from('properties').update({ name: String(f.get('name')), price: Number(f.get('price')), status: String(f.get('status')), publication: String(f.get('publication')) }).eq('id', p.id).select('id'); if (error || !changed?.length) return tell(error?.message || 'Assignment inactive; access denied.'); tell('Listing saved. Content changes to published listings require a new publication review.'); await load(); await refresh() }}><span className="tag">{p.publication}</span><div className="form-grid"><label>Property name<input name="name" defaultValue={p.name} required /></label><label>Price (INR)<input name="price" type="number" min="0" defaultValue={p.price} required /></label><label>Availability<select name="status" defaultValue={p.status}>{['Available', 'Reserved', 'Sold'].map(s => <option key={s}>{s}</option>)}</select></label><label>Publication<select name="publication" defaultValue={p.publication === 'published' ? 'published' : 'draft'}>{p.publication === 'published' && <option value="published">Keep published (availability only)</option>}<option value="draft">Draft</option><option value="submitted">Submit for review</option></select></label></div><button className="button secondary">Save property</button></form>)}<h3 className="space-top">Buyer enquiries</h3>{enquiries.map(e => <div className="management-card" key={e.id}><p>{e.message}</p><input aria-label="Enquiry reply" value={reply[e.id] ?? e.reply} onChange={v => setReply({ ...reply, [e.id]: v.target.value })} /><button className="button secondary" onClick={async () => { const { data, error } = await browserDb().from('enquiries').update({ reply: reply[e.id] ?? e.reply }).eq('id', e.id).select('id'); if (error || !data?.length) return tell(error?.message || 'Assignment inactive; access denied.'); tell('Reply saved.'); await load() }}>Send reply</button></div>)}</section> }
function Admin({ user, tell, refresh }: { user: Identity | null; tell: (s: string) => void; refresh: () => Promise<void> }) { const [apps, setApps] = useState<Record<string, any>[]>([]), [props, setProps] = useState<Record<string, any>[]>([]), [assignments, setAssignments] = useState<Record<string, any>[]>([]), [audit, setAudit] = useState<Record<string, any>[]>([]), [reports, setReports] = useState<Record<string, any>[]>([]); async function load() { if (!user || user.demo || user.role !== 'admin' || !configured) return; const db = browserDb(); const { data: { user: sbUser } } = await db.auth.getUser(); if (!sbUser) return; const results = await Promise.all([db.from('seller_applications').select('*').order('created_at', { ascending: false }), db.from('properties').select('*'), db.from('assignments').select('*'), db.from('audit_log').select('*').order('created_at', { ascending: false }).limit(50), db.from('reports').select('*')]); const err = results.find(r => r.error)?.error; if (err) tell(err.message); setApps(results[0].data ?? []); setProps(results[1].data ?? []); setAssignments(results[2].data ?? []); setAudit(results[3].data ?? []); setReports(results[4].data ?? []) } useEffect(() => { void load() }, [user?.id]); async function action(fn: () => PromiseLike<{ error: any }>) { const { error } = await fn(); if (error) tell(error.message); else { tell('Change saved and audited.'); await load(); await refresh() } } if (!user || user.demo || user.role !== 'admin') return <section className="section"><div className="notice">Administrator access requires a live, server-authorised account.</div></section>; return <section className="section page-section"><span className="eyebrow">PLATFORM ADMINISTRATION</span><h1>Trust, access & coverage.</h1><div className="mb-6"><a className="button secondary" href="/sales">Sales and bookings</a></div><AdminSellerRequests tell={tell} /><CatalogEntry refresh={load} /><h3>Seller applications</h3>{apps.map(a => <form className="management-card" key={a.id} onSubmit={async e => { e.preventDefault(); const f = new FormData(e.currentTarget); await action(() => browserDb().rpc('approve_seller', { application: a.id, target_property: String(f.get('property')) })) }}><span className="tag">{a.status}</span><p>{a.property_description}</p><small>Applicant: {a.applicant_id}</small>{a.document_path && <button type="button" className="text-button" onClick={async () => { const { data, error } = await browserDb().storage.from('private-documents').createSignedUrl(a.document_path, 60); if (error) tell(error.message); else window.open(data.signedUrl, '_blank', 'noopener,noreferrer') }}>View verification document ↗</button>}{a.status === 'pending' && <><label>Verified property assignment<select name="property" required>{props.map(p => <option value={p.id} key={p.id}>{p.name}</option>)}</select></label><label className="check-label"><input required type="checkbox" /> I have checked authority for this specific property.</label><div className="inline"><button className="button primary">Approve & assign</button><button type="button" className="button secondary" onClick={() => action(() => browserDb().from('seller_applications').update({ status: 'rejected' }).eq('id', a.id))}>Reject</button></div></>}</form>)}<details className="management-card"><summary>Create property record for an application</summary><form onSubmit={async e => { e.preventDefault(); const f = new FormData(e.currentTarget); await action(() => browserDb().from('properties').insert({ name: f.get('name'), district: f.get('district'), locality: f.get('locality'), kind: f.get('kind'), price: Number(f.get('price')), area: Number(f.get('area')), details: { width: Number(f.get('width')), depth: Number(f.get('depth')), facing: f.get('facing'), image: f.get('kind') === 'plot' ? '/images/plot.svg' : '/images/villa.svg', description: 'Property details supplied during seller verification.' } })) }}><div className="form-grid">{['name', 'district', 'locality', 'price', 'area', 'width', 'depth'].map(k => <label key={k}>{k}{['area', 'width', 'depth'].includes(k) ? ' (ft / sq ft)' : ''}<input name={k} required type={['price', 'area', 'width', 'depth'].includes(k) ? 'number' : 'text'} min="1" /></label>)}<label>Kind<select name="kind"><option>plot</option><option>villa</option></select></label><label>Facing<select name="facing">{['North', 'East', 'South', 'West'].map(v => <option key={v}>{v}</option>)}</select></label></div><button className="button secondary">Create draft in Telangana</button></form></details><h3>Listing decisions</h3>{props.filter(p => p.publication === 'submitted').map(p => <div className="request-card" key={p.id}><b>{p.name} · {money(p.price)}</b><div className="inline"><button className="button primary" onClick={() => action(() => browserDb().from('properties').update({ publication: 'published' }).eq('id', p.id))}>Publish</button><button className="button secondary" onClick={() => action(() => browserDb().from('properties').update({ publication: 'rejected' }).eq('id', p.id))}>Reject</button></div></div>)}<h3>Active assignments</h3>{assignments.map(a => <div className="request-card" key={`${a.seller_id}${a.property_id}`}><div><b>{props.find(p => p.id === a.property_id)?.name}</b><p>{a.seller_id}</p><small>{a.active ? 'Active' : 'Revoked'}</small></div><button className="button secondary" onClick={() => action(() => browserDb().from('assignments').update({ active: !a.active }).eq('seller_id', a.seller_id).eq('property_id', a.property_id))}>{a.active ? 'Revoke access' : 'Restore access'}</button></div>)}<h3>Listing reports</h3>{reports.map(r => <div className="request-card" key={r.id}><p>{r.reason} · {r.status}</p><button className="button secondary" onClick={() => action(() => browserDb().from('reports').update({ status: 'resolved' }).eq('id', r.id))}>Resolve</button></div>)}<RulePublisher onAction={action} /><h3>Audit log · latest 50 changes</h3><div className="comparison-table"><table><thead><tr><th>When</th><th>Actor</th><th>Action</th><th>Entity</th></tr></thead><tbody>{audit.map(a => <tr key={a.id}><td>{new Date(a.created_at).toLocaleString()}</td><td>{a.actor_id ?? 'System'}</td><td>{a.action}</td><td>{a.entity}</td></tr>)}</tbody></table></div></section> }
function RulePublisher({ onAction }: { onAction: (fn: () => PromiseLike<{ error: any }>) => Promise<void> }) { const [error, setError] = useState(''); return <details className="management-card"><summary>Register an official rule-source version</summary><p className="muted">Publishing a source register entry does not activate live calculations. The server rule adapter must support its rules and verified spatial datasets before coverage can be enabled.</p><form onSubmit={async e => { e.preventDefault(); setError(''); try { const f = new FormData(e.currentTarget), url = new URL(String(f.get('url'))); if (!url.hostname.endsWith('.gov.in') || url.protocol !== 'https:') throw Error('Use an HTTPS official government source.'); await onAction(() => browserDb().from('rule_packs').insert({ version: f.get('version'), effective_date: f.get('date'), source_url: url.toString(), clause: f.get('clause'), applicability: JSON.parse(String(f.get('applicability'))), exceptions: JSON.parse(String(f.get('exceptions'))), rules: JSON.parse(String(f.get('rules'))), amendment_review: f.get('review'), published: true })) } catch (e) { setError((e as Error).message) } }}><div className="form-grid"><label>Unique version<input name="version" required /></label><label>Effective date<input name="date" type="date" required /></label></div><label>Official source URL<input name="url" type="url" required /></label><label>Clause / table row<input name="clause" required /></label><label>Applicability JSON<textarea name="applicability" defaultValue='{"authority":"","zone":[],"category":""}' required /></label><label>Exceptions JSON<textarea name="exceptions" defaultValue="[]" required /></label><label>Structured rules JSON<textarea name="rules" defaultValue="{}" required /></label><label>Amendment review evidence<textarea name="review" required minLength={30} /></label><label className="check-label"><input required type="checkbox" /> Source, exceptions and effective date have been checked.</label>{error && <p className="error">{error}</p>}<button className="button primary">Publish source register version</button></form></details> }
