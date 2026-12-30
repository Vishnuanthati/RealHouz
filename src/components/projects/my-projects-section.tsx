'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import {
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  Box,
  Building2,
  Check,
  Edit3,
  Eye,
  Layers,
  Plus,
  Ruler,
  Sparkles,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import {
  calculate,
  designSchema,
  geometry,
  RULE_VERSION,
  siteSchema,
  type Design,
  type Feasibility,
  type ScheduleInput,
  type Site,
} from '@/lib/engine';
import type { Listing } from '@/lib/data';
import {
  calculateConstructionBudget,
  createDefaultRooms,
  createInitialStudioConfig,
  type BuildingType,
  type StudioConfig,
} from '@/lib/studio-architect';
import type { RoomInteriorConfig } from '@/lib/interior-catalog';
import type { Identity } from '@/components/auth-panel';
import { MaterialLink } from '../materials/client';
import PlotPlan from '@/components/plot-plan';

const Scene = dynamic(() => import('@/components/scene'), {
  ssr: false,
  loading: () => <div className="scene-fallback">Preparing 3D building preview…</div>,
});

export type SavedProject = {
  id: string;
  owner_id?: string;
  name: string;
  site: Site;
  design: Design;
  result: Feasibility;
  rule_version: string;
  schedule?: ScheduleInput & { __studioMeta?: unknown };
  studio_config?: StudioConfig;
  interior_config?: Record<string, RoomInteriorConfig>;
  budget_estimate?: { totalEstimatedBudgetInr?: number } | unknown;
  timeline_estimate?: unknown;
  created_at?: string;
  updated_at?: string;
};

const BUILDING_TYPE_OPTIONS: BuildingType[] = [
  'Independent house',
  'Residential villa',
  'Duplex house',
  'Triplex house',
  'Apartment building',
  'Farmhouse',
  'Traditional Indian house',
  'Commercial building',
  'Office building',
  'Mixed-use building',
];

function formatBudgetInr(amount?: number): string {
  if (!amount || !Number.isFinite(amount)) return '—';
  if (amount >= 10000000) return `₹${(amount / 10000000).toFixed(2)} Cr`;
  return `₹${(amount / 100000).toFixed(1)} L`;
}

function getProjectBudget(p: SavedProject): number {
  const est = p.budget_estimate as { totalEstimatedBudgetInr?: number } | undefined;
  if (est && typeof est.totalEstimatedBudgetInr === 'number' && est.totalEstimatedBudgetInr > 0) {
    return est.totalEstimatedBudgetInr;
  }
  const cfg = p.studio_config ?? createInitialStudioConfig(p.site, p.design);
  return calculateConstructionBudget(cfg, p.site, p.design).totalEstimatedBudgetInr;
}

function getProjectBuildingType(p: SavedProject): BuildingType {
  if (p.studio_config?.buildingType) return p.studio_config.buildingType;
  return p.design.floors >= 2 ? 'Residential villa' : 'Independent house';
}

function getProjectFloors(p: SavedProject): number {
  return p.studio_config?.floors?.count ?? p.design.floors;
}

function getProjectPlotDimensions(p: SavedProject): string {
  if (p.studio_config?.plot?.width && p.studio_config?.plot?.depth) {
    return `${p.studio_config.plot.width} × ${p.studio_config.plot.depth} ft`;
  }
  return `${p.site.width} × ${p.site.depth} ${p.site.unit}`;
}

export default function MyProjectsSection({
  user,
  projects,
  loading,
  favorites,
  visits,
  allListings,
  renderPropertyCard,
  documentUploadNode,
  onOpenAuth,
  onOpenStudio,
  onOpenCreateProject,
  onContinueProject,
  onUpdateProject,
  onDeleteProject,
  onOpenListing,
  onToggleFavorite,
}: {
  user: Identity | null;
  projects: SavedProject[];
  loading?: boolean;
  favorites: string[];
  visits: Array<{
    id: string;
    property_id: string;
    requested_date: string;
    status: string;
    shared_concept: Design | null;
    seller_reply: string;
  }>;
  allListings: Listing[];
  renderPropertyCard: (listing: Listing) => React.ReactNode;
  documentUploadNode: React.ReactNode;
  onOpenAuth: () => void;
  onOpenStudio: () => void;
  onOpenCreateProject: () => void;
  onContinueProject: (project: SavedProject) => void;
  onUpdateProject: (project: SavedProject) => Promise<void>;
  onDeleteProject: (projectId: string) => Promise<void>;
  onOpenListing: (listing: Listing) => void;
  onToggleFavorite: (listing: Listing) => void;
}) {
  const [viewProject, setViewProject] = useState<SavedProject | null>(null);
  const [viewTab, setViewTab] = useState<'both' | '2d' | '3d'>('both');
  const [viewFloor, setViewFloor] = useState(0);

  const [editProject, setEditProject] = useState<SavedProject | null>(null);
  const [editName, setEditName] = useState('');
  const [editBuildingType, setEditBuildingType] = useState<BuildingType>('Independent house');
  const [editWidth, setEditWidth] = useState(40);
  const [editDepth, setEditDepth] = useState(50);
  const [editFloors, setEditFloors] = useState(2);
  const [editFacing, setEditFacing] = useState<Site['frontage']>('East');
  const [savingEdit, setSavingEdit] = useState(false);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  function openViewModal(p: SavedProject) {
    setViewProject(p);
    setViewTab('both');
    setViewFloor(0);
  }

  function openEditModal(p: SavedProject) {
    setEditProject(p);
    setEditName(p.name);
    setEditBuildingType(getProjectBuildingType(p));
    setEditWidth(p.studio_config?.plot?.width ?? p.site.width);
    setEditDepth(p.studio_config?.plot?.depth ?? p.site.depth);
    setEditFloors(getProjectFloors(p));
    setEditFacing(p.site.frontage);
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editProject) return;
    setSavingEdit(true);
    try {
      const nextSite = siteSchema.parse({
        ...editProject.site,
        width: Math.max(15, Number(editWidth) || editProject.site.width),
        depth: Math.max(15, Number(editDepth) || editProject.site.depth),
        frontage: editFacing,
      });
      const nextFloors = Math.max(1, Math.min(5, Number(editFloors) || editProject.design.floors));
      const nextDesign = designSchema.parse({
        ...editProject.design,
        floors: nextFloors,
      });
      const nextResult = calculate(
        nextSite,
        undefined,
        geometry(calculate(nextSite), nextDesign).height
      );
      const baseCfg =
        editProject.studio_config ?? createInitialStudioConfig(nextSite, nextDesign);
      const nextCfg: StudioConfig = {
        ...baseCfg,
        buildingType: editBuildingType,
        plot: {
          ...baseCfg.plot,
          width: nextSite.unit === 'm' ? Math.round(nextSite.width / 0.3048) : nextSite.width,
          depth: nextSite.unit === 'm' ? Math.round(nextSite.depth / 0.3048) : nextSite.depth,
          facing: nextFacingToConfig(nextFacing(nextSite.frontage)),
        },
        floors: {
          ...baseCfg.floors,
          count: nextFloors,
          preset:
            nextFloors === 1
              ? 'Ground floor only'
              : nextFloors === 2
                ? 'G+1'
                : nextFloors === 3
                  ? 'G+2'
                  : nextFloors === 4
                    ? 'G+3'
                    : 'Custom',
        },
        rooms:
          baseCfg.floors.count === nextFloors
            ? baseCfg.rooms
            : createDefaultRooms(nextFloors, nextDesign.bedrooms),
      };
      const nextBudget = calculateConstructionBudget(nextCfg, nextSite, nextDesign);
      const updated: SavedProject = {
        ...editProject,
        name: editName.trim() || editProject.name,
        site: nextSite,
        design: nextDesign,
        result: nextResult,
        rule_version: nextResult.version,
        studio_config: nextCfg,
        budget_estimate: nextBudget,
        updated_at: new Date().toISOString(),
      };
      await onUpdateProject(updated);
      setEditProject(null);
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleConfirmDelete(id: string) {
    setDeletingId(id);
    try {
      await onDeleteProject(id);
      setConfirmDeleteId(null);
      if (viewProject?.id === id) setViewProject(null);
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <section className="section page-section">
      <span className="eyebrow">YOUR PERSONAL WORKSPACE</span>
      <div className="section-heading">
        <div>
          <h1>My Projects</h1>
          <p className="muted">
            Saved concepts and 2D/3D building designs from Building Studio and Create My Own Project.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button type="button" className="button secondary" onClick={onOpenCreateProject}>
            <Sparkles size={16} /> Create My Own Project
          </button>
          <button type="button" className="button primary" onClick={onOpenStudio}>
            <Plus size={17} /> New concept in Studio
          </button>
        </div>
      </div>

      {!user ? (
        <div className="empty">
          <Bookmark />
          <h3>Keep your ideas together</h3>
          <p>Sign in to privately save concepts, properties and construction estimates.</p>
          <button type="button" className="button secondary" onClick={onOpenAuth}>
            Sign in <ArrowRight size={16} />
          </button>
        </div>
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h3 className="!m-0">Saved Building Studio Projects ({projects.length})</h3>
            {loading && <span className="text-xs text-[#6B5E48]">Syncing your saved projects…</span>}
          </div>

          {!projects.length ? (
            <div className="empty">
              <Box />
              <h3>A blank canvas, for now</h3>
              <p>
                Save a design from Building Studio or Create My Own Project to access your 2D floor
                plans, 3D models, and cost estimates here.
              </p>
              <div className="flex flex-wrap justify-center gap-3">
                <button type="button" className="button primary" onClick={onOpenStudio}>
                  Open Building Studio <ArrowRight size={16} />
                </button>
                <button type="button" className="button secondary" onClick={onOpenCreateProject}>
                  Create My Own Project <Sparkles size={16} />
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
              {projects.map((p) => {
                const buildingType = getProjectBuildingType(p);
                const plotDimensions = getProjectPlotDimensions(p);
                const floors = getProjectFloors(p);
                const budget = getProjectBudget(p);
                const styleLabel = p.studio_config?.architecturalStyle ?? p.design.style;
                const isConfirmingDelete = confirmDeleteId === p.id;

                return (
                  <article
                    key={p.id}
                    className="flex flex-col overflow-hidden rounded-2xl border border-[#E6DEC8] bg-white shadow-xs transition hover:border-[#926C15]/55 hover:shadow-md"
                  >
                    {/* 2D Design Preview */}
                    <div className="relative border-b border-[#E6DEC8] bg-[#F8FAFC] p-2">
                      <div className="h-[210px] overflow-hidden rounded-xl bg-white">
                        <PlotPlan
                          result={p.result}
                          design={p.design}
                          frontage={p.site.frontage}
                          config={p.studio_config}
                        />
                      </div>
                      <div className="pointer-events-none absolute left-4 top-4 flex flex-wrap gap-1.5">
                        <span className="rounded-full border border-[#E6DEC8] bg-white/95 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#926C15] shadow-xs">
                          {styleLabel}
                        </span>
                        <span className="rounded-full border border-[#E6DEC8] bg-white/95 px-2.5 py-0.5 text-[10px] font-semibold text-[#1C1710] shadow-xs">
                          {p.site.frontage} Facing
                        </span>
                      </div>
                    </div>

                    {/* Metadata & Actions */}
                    <div className="flex flex-1 flex-col justify-between gap-4 p-5">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <span className="tag">
                            {p.rule_version === RULE_VERSION
                              ? 'Saved 2D/3D Configuration'
                              : 'Rule updated — review'}
                          </span>
                          <span className="text-[11px] text-[#6B5E48]">
                            {p.result.sample ? 'Sample' : 'Live'}
                          </span>
                        </div>
                        <h3 className="mt-2.5 text-lg font-semibold leading-snug text-[#1C1710]">
                          {p.name}
                        </h3>

                        <MaterialLink project={p.id} location={p.site.address} brief={[buildingType, floors+' floors',plotDimensions,'Budget INR '+budget].join(', ')} requirements={calculateConstructionBudget(p.studio_config || createInitialStudioConfig(p.site,p.design),p.site,p.design).materials.map(m=>({...m,quantity:Number(m.quantity.replaceAll(',',''))}))} />
                        <dl className="mt-3 grid grid-cols-2 gap-2.5 rounded-xl border border-[#E6DEC8] bg-[#FDFBF7] p-3 text-xs">
                          <div>
                            <dt className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[#6B5E48]">
                              <Building2 size={11} className="text-[#926C15]" /> Building Type
                            </dt>
                            <dd className="mt-0.5 font-semibold text-[#1C1710]">{buildingType}</dd>
                          </div>
                          <div>
                            <dt className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[#6B5E48]">
                              <Ruler size={11} className="text-[#926C15]" /> Plot Size
                            </dt>
                            <dd className="mt-0.5 font-semibold text-[#1C1710]">{plotDimensions}</dd>
                          </div>
                          <div>
                            <dt className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[#6B5E48]">
                              <Layers size={11} className="text-[#926C15]" /> Floors
                            </dt>
                            <dd className="mt-0.5 font-semibold text-[#1C1710]">
                              {floors} {floors === 1 ? 'Floor' : 'Floors'} ({p.design.bedrooms} BHK)
                            </dd>
                          </div>
                          <div>
                            <dt className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[#6B5E48]">
                              <Wallet size={11} className="text-[#926C15]" /> Est. Budget
                            </dt>
                            <dd className="mt-0.5 font-bold text-[#926C15]">
                              {formatBudgetInr(budget)}
                            </dd>
                          </div>
                        </dl>
                      </div>

                      {isConfirmingDelete ? (
                        <div className="flex items-center justify-between gap-2 rounded-xl border border-[#C6422F]/35 bg-[#FFF5F3] px-3 py-2 text-xs">
                          <span className="font-semibold text-[#C6422F]">Delete project?</span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              disabled={deletingId === p.id}
                              onClick={() => void handleConfirmDelete(p.id)}
                              className="rounded-lg bg-[#C6422F] px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-[#a93322]"
                            >
                              {deletingId === p.id ? 'Deleting…' : 'Confirm'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded-lg border border-[#E6DEC8] bg-white px-2.5 py-1 text-[11px] font-medium text-[#1C1710]"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 gap-2 border-t border-[#E6DEC8] pt-3 sm:grid-cols-4">
                          <button
                            type="button"
                            onClick={() => openViewModal(p)}
                            className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#E6DEC8] bg-white px-2.5 py-2 text-xs font-semibold text-[#1C1710] transition hover:border-[#926C15] hover:text-[#926C15]"
                          >
                            <Eye size={13} /> View
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditModal(p)}
                            className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#E6DEC8] bg-white px-2.5 py-2 text-xs font-semibold text-[#1C1710] transition hover:border-[#926C15] hover:text-[#926C15]"
                          >
                            <Edit3 size={13} /> Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(p.id)}
                            className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#E6DEC8] bg-white px-2.5 py-2 text-xs font-semibold text-[#C6422F] transition hover:border-[#C6422F] hover:bg-[#FFF5F3]"
                          >
                            <Trash2 size={13} /> Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => onContinueProject(p)}
                            className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#926C15] px-2.5 py-2 text-xs font-semibold text-white transition hover:bg-[#DBB42C]"
                          >
                            Continue <ArrowUpRight size={13} />
                          </button>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          <h3 className="space-top">Saved properties</h3>
          <div className="property-grid">
            {allListings.filter((l) => favorites.includes(l.id)).map((l) => renderPropertyCard(l))}
          </div>
          {!favorites.length && <p className="muted">Tap the heart on a property to save it.</p>}

          <h3 className="space-top">Site visit requests</h3>
          {visits.map((v) => (
            <div className="request-card" key={v.id}>
              <div>
                <b>{allListings.find((l) => l.id === v.property_id)?.name ?? v.property_id}</b>
                <p>
                  {v.requested_date} · {v.status}
                </p>
                <small>
                  {v.shared_concept ? `Shared concept: ${v.shared_concept.name}` : 'No concept shared'}
                </small>
              </div>
              <p>{v.seller_reply || 'Awaiting seller response'}</p>
            </div>
          ))}
          {!visits.length && <p className="muted">Your site visit requests will appear here.</p>}

          {documentUploadNode}
        </>
      )}

      {/* View Saved Project Modal (2D Floor Plan + 3D Building Preview) */}
      {viewProject && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#1C1710]/55 p-4 backdrop-blur-sm"
          onClick={() => setViewProject(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Project preview: ${viewProject.name}`}
            onClick={(e) => e.stopPropagation()}
            className="modal relative my-auto w-full max-w-5xl rounded-3xl border border-[#E6DEC8] bg-white p-6 text-[#1C1710] shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setViewProject(null)}
              aria-label="Close modal"
              className="absolute right-5 top-5 z-10 flex h-9 w-9 items-center justify-center rounded-full border border-[#E6DEC8] bg-white text-[#926C15] hover:border-[#DBB42C] hover:bg-[#DBB42C] hover:text-white"
            >
              <X size={16} />
            </button>

            <div className="pr-10">
              <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#926C15]">
                Saved Building Project
              </span>
              <h2 className="mt-1 !text-2xl font-semibold text-[#1C1710]">{viewProject.name}</h2>
              <div className="mt-3 flex flex-wrap gap-3 text-xs text-[#6B5E48]">
                <span>
                  <strong className="text-[#1C1710]">Type:</strong>{' '}
                  {getProjectBuildingType(viewProject)}
                </span>
                <span>•</span>
                <span>
                  <strong className="text-[#1C1710]">Plot:</strong>{' '}
                  {getProjectPlotDimensions(viewProject)} ({viewProject.site.frontage} facing)
                </span>
                <span>•</span>
                <span>
                  <strong className="text-[#1C1710]">Floors:</strong> {getProjectFloors(viewProject)}
                </span>
                <span>•</span>
                <span>
                  <strong className="text-[#926C15]">Est. Budget:</strong>{' '}
                  {formatBudgetInr(getProjectBudget(viewProject))}
                </span>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex rounded-xl border border-[#E6DEC8] bg-white p-1">
                {(
                  [
                    ['both', '2D Plan + 3D Model'],
                    ['2d', '2D Floor Plan'],
                    ['3d', '3D Building View'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setViewTab(key)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      viewTab === key
                        ? 'bg-[#926C15] text-white'
                        : 'text-[#6B5E48] hover:text-[#1C1710]'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  const target = viewProject;
                  setViewProject(null);
                  onContinueProject(target);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#926C15] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#DBB42C]"
              >
                Continue in Building Studio <ArrowUpRight size={14} />
              </button>
            </div>

            <div
              className={`mt-4 grid gap-4 ${
                viewTab === 'both' ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1'
              }`}
            >
              {viewTab !== '3d' && (
                <div className="rounded-2xl border border-[#E6DEC8] bg-[#F8FAFC] p-3">
                  <div className="mb-2 text-xs font-semibold text-[#1C1710]">
                    2D Floor Plan &amp; Setbacks
                  </div>
                  <PlotPlan
                    result={viewProject.result}
                    design={viewProject.design}
                    frontage={viewProject.site.frontage}
                    config={viewProject.studio_config}
                    interactive
                    selectedFloorIndex={viewFloor}
                    onSelectFloor={setViewFloor}
                  />
                </div>
              )}
              {viewTab !== '2d' && (
                <div className="rounded-2xl border border-[#E6DEC8] bg-[#FAF8F3] p-3">
                  <div className="mb-2 text-xs font-semibold text-[#1C1710]">
                    Interactive 3D Building Configuration
                  </div>
                  <div className="h-[380px] overflow-hidden rounded-xl border border-[#E6DEC8]">
                    <Scene
                      result={viewProject.result}
                      design={viewProject.design}
                      frontage={viewProject.site.frontage}
                      config={viewProject.studio_config}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Edit Saved Project Modal */}
      {editProject && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[#1C1710]/55 p-4 backdrop-blur-sm"
          onClick={() => setEditProject(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Edit saved project"
            onClick={(e) => e.stopPropagation()}
            className="modal relative my-auto w-full max-w-lg rounded-3xl border border-[#E6DEC8] bg-white p-6 text-[#1C1710] shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setEditProject(null)}
              aria-label="Close modal"
              className="absolute right-5 top-5 z-10 flex h-9 w-9 items-center justify-center rounded-full border border-[#E6DEC8] bg-white text-[#926C15] hover:border-[#DBB42C] hover:bg-[#DBB42C] hover:text-white"
            >
              <X size={16} />
            </button>

            <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#926C15]">
              Update Saved Project
            </span>
            <h2 className="mt-1 !text-2xl font-semibold text-[#1C1710]">Edit Project Details</h2>

            <form onSubmit={(e) => void handleSaveEdit(e)} className="mt-4 space-y-3.5">
              <label className="!mb-0 block text-xs font-semibold text-[#1C1710]">
                Project Name
                <input
                  required
                  maxLength={160}
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                />
              </label>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label className="!mb-0 block text-xs font-semibold text-[#1C1710]">
                  Building Type
                  <select
                    value={editBuildingType}
                    onChange={(e) => setEditBuildingType(e.target.value as BuildingType)}
                  >
                    {BUILDING_TYPE_OPTIONS.map((bt) => (
                      <option key={bt} value={bt}>
                        {bt}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="!mb-0 block text-xs font-semibold text-[#1C1710]">
                  Floors
                  <select
                    value={editFloors}
                    onChange={(e) => setEditFloors(Number(e.target.value))}
                  >
                    {[1, 2, 3, 4, 5].map((n) => (
                      <option key={n} value={n}>
                        {n} {n === 1 ? 'Floor' : 'Floors'}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="!mb-0 block text-xs font-semibold text-[#1C1710]">
                  Plot Width ({editProject.site.unit})
                  <input
                    type="number"
                    min="15"
                    max="500"
                    required
                    value={editWidth}
                    onChange={(e) => setEditWidth(Number(e.target.value))}
                  />
                </label>

                <label className="!mb-0 block text-xs font-semibold text-[#1C1710]">
                  Plot Depth ({editProject.site.unit})
                  <input
                    type="number"
                    min="15"
                    max="500"
                    required
                    value={editDepth}
                    onChange={(e) => setEditDepth(Number(e.target.value))}
                  />
                </label>

                <label className="!mb-0 block text-xs font-semibold text-[#1C1710] sm:col-span-2">
                  Plot Facing
                  <select
                    value={editFacing}
                    onChange={(e) => setEditFacing(e.target.value as Site['frontage'])}
                  >
                    {(['North', 'East', 'South', 'West'] as const).map((f) => (
                      <option key={f} value={f}>
                        {f}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    const target = editProject;
                    setEditProject(null);
                    onContinueProject(target);
                  }}
                  className="text-xs font-semibold text-[#926C15] hover:underline"
                >
                  Open full 2D/3D editor in Building Studio →
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditProject(null)}
                    className="button secondary"
                  >
                    Cancel
                  </button>
                  <button type="submit" disabled={savingEdit} className="button primary">
                    <Check size={15} /> {savingEdit ? 'Saving…' : 'Save Changes'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}

function nextFacing(f: Site['frontage']): Site['frontage'] {
  return f;
}

function nextFacingToConfig(f: Site['frontage']): StudioConfig['plot']['facing'] {
  return f;
}
