'use client';
import { MarketplaceAdmin } from '@/components/materials/dashboard';

import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Box,
  CheckCircle2,
  Compass,
  Edit3,
  Eye,
  HardHat,
  Layers,
  Package,
  Plus,
  RefreshCw,
  ShieldCheck,
  Wrench,
  X,
} from 'lucide-react';
import { hasAdminPermission } from '@/lib/admin-rbac';
import {
  CONSTRUCTION_STAGES_14,
  MATERIAL_CATEGORIES_18,
  type AdminAccountDTO,
  type BuilderRecord,
  type ConstructionMaterialRecord,
  type LabourCategoryRecord,
  type ManagedProjectRecord,
  type ManagedProjectStatus,
} from '@/lib/admin-types';

const PROJECT_STATUSES: ManagedProjectStatus[] = [
  'Planning',
  'Design in Progress',
  'Awaiting Approval',
  'Ready for Construction',
  'Under Construction',
  'On Hold',
  'Delayed',
  'Completed',
  'Cancelled',
];

export default function StudioConstructionView({
  mode,
  admin,
  initialFilter = '',
  notify,
}: {
  mode: 'studio' | 'projects' | 'construction' | 'builders' | 'materials' | 'labour';
  admin: AdminAccountDTO;
  initialFilter?: string;
  notify: (msg: string) => void;
}) {
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  // Studio
  const [designs, setDesigns] = useState<any[]>([]);
  const [studioSettings, setStudioSettings] = useState<any>(null);
  const [diagnostics, setDiagnostics] = useState<any[]>([]);
  const [previewDesign, setPreviewDesign] = useState<any>(null);
  const [newStyleInput, setNewStyleInput] = useState('');
  const [newRoomInput, setNewRoomInput] = useState('');

  // Projects & Construction
  const [projects, setProjects] = useState<ManagedProjectRecord[]>([]);
  const [projectFilter, setProjectFilter] = useState<string>(() =>
    PROJECT_STATUSES.includes(initialFilter as any) ? initialFilter : 'All'
  );
  const [editingProject, setEditingProject] = useState<Partial<ManagedProjectRecord> | null>(null);

  // Builders
  const [builders, setBuilders] = useState<BuilderRecord[]>([]);
  const [editingBuilder, setEditingBuilder] = useState<Partial<BuilderRecord> | null>(null);

  // Materials
  const [materials, setMaterials] = useState<ConstructionMaterialRecord[]>([]);
  const [matCategoryFilter, setMatCategoryFilter] = useState('All');
  const [qualityRates, setQualityRates] = useState<Record<string, number>>({
    Economy: 1650,
    Standard: 2050,
    Premium: 2650,
    Luxury: 3350,
  });
  const [editingMaterial, setEditingMaterial] = useState<Partial<ConstructionMaterialRecord> | null>(null);

  // Labour
  const [labour, setLabour] = useState<LabourCategoryRecord[]>([]);

  const loadDomain = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/admin/operations?domain=${mode}`, { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || `Failed to load ${mode}.`);

      if (mode === 'studio') {
        setDesigns(data.designs ?? []);
        setStudioSettings(data.studioSettings ?? null);
        setDiagnostics(data.generationDiagnostics ?? []);
      } else if (mode === 'projects' || mode === 'construction') {
        setProjects(data.projects ?? []);
        setBuilders(data.builders ?? []);
      } else if (mode === 'builders') {
        setBuilders(data.builders ?? []);
      } else if (mode === 'materials') {
        setMaterials(data.materials ?? []);
        if (data.qualityRatesPerSqFt) setQualityRates(data.qualityRatesPerSqFt);
      } else if (mode === 'labour') {
        setLabour(data.labourCategories ?? []);
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Unable to load module data.');
    } finally {
      setLoading(false);
    }
  }, [mode, notify]);

  useEffect(() => {
    void loadDomain();
  }, [loadDomain]);

  async function postOp(action: string, payload: any, msg: string) {
    setBusy(true);
    try {
      const res = await fetch('/api/admin/operations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ domain: mode, action, payload }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Operation failed.');
      notify(msg);
      await loadDomain();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Operation failed.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* =====================================================================
          SECTION 10: BUILDING STUDIO MANAGEMENT
      ===================================================================== */}
      {mode === 'studio' && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E6DEC8] bg-white p-5 shadow-xs">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#926C15]">
                2D Floor Plans · 3D Massing · Interior Catalog
              </span>
              <h1 className="mt-1 text-2xl font-bold text-[#1C1710]">
                Building Studio Management ({designs.length} Saved Designs)
              </h1>
              <p className="text-xs text-[#6B5E48]">
                Monitor saved architectural plans, preview 2D/3D blueprints, configure templates, styles, room categories &amp; palettes. User personal designs are never silently modified.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void loadDomain()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#926C15] px-4 py-2 text-xs font-semibold text-white"
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
              Refresh Studio
            </button>
          </div>

          {/* Saved User Architectural Designs Table */}
          <div className="rounded-2xl border border-[#E6DEC8] bg-white p-5 shadow-xs">
            <h2 className="text-sm font-bold text-[#1C1710] mb-3">
              Saved User Architectural &amp; Interior Designs
            </h2>
            {designs.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#6B5E48]">
                No user architectural designs saved in the studio vault yet. Designs created on /create-project or /studio appear here automatically.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E6DEC8] bg-[#F5EFE0] text-[11px] font-bold uppercase text-[#5C4A26]">
                    <tr>
                      <th className="p-2.5">Design ID &amp; Name</th>
                      <th className="p-2.5">Owner</th>
                      <th className="p-2.5">Plot &amp; Building Type</th>
                      <th className="p-2.5">Floors / Built-Up</th>
                      <th className="p-2.5">Est. Budget &amp; Timeline</th>
                      <th className="p-2.5 text-right">Preview &amp; Advisory</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E6DEC8]/70">
                    {designs.map((d) => (
                      <tr key={d.id} className="hover:bg-[#FBF8F1]">
                        <td className="p-2.5">
                          <div className="font-bold text-[#1C1710]">{d.name}</div>
                          <div className="text-[10.5px] font-mono text-[#6B5E48]">{d.id}</div>
                        </td>
                        <td className="p-2.5">{d.ownerId}</td>
                        <td className="p-2.5">
                          <div>{d.brief?.widthFt} × {d.brief?.lengthFt} ft ({d.brief?.facing})</div>
                          <div className="text-[#6B5E48]">{d.brief?.buildingType}</div>
                        </td>
                        <td className="p-2.5">
                          <div>{d.plan?.floors} Floor(s) · {d.plan?.rooms?.length ?? 0} Rooms</div>
                          <div className="text-[#6B5E48]">{(d.plan?.builtUpAreaSqFt ?? d.plan?.totalBuiltUpSqFt ?? 0).toLocaleString('en-IN')} sq.ft</div>
                        </td>
                        <td className="p-2.5">
                          <div className="font-bold text-[#926C15]">
                            ₹{(d.estimate?.totalEstimatedCostInr ?? d.estimate?.totalCost ?? 0).toLocaleString('en-IN')}
                          </div>
                          <div className="text-[#6B5E48]">{d.timeline?.totalDurationMonths ?? d.timeline?.totalMonths ?? 10} Months · {d.tier}</div>
                        </td>
                        <td className="p-2.5 text-right">
                          <button
                            type="button"
                            onClick={() => setPreviewDesign(d)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#926C15] bg-[#F5EFE0] px-2.5 py-1 text-[11px] font-semibold text-[#1C1710]"
                          >
                            <Eye size={12} className="text-[#926C15]" /> 2D / 3D Preview
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Configurable Studio Catalogs (Templates, Styles, Rooms, Furniture, Themes, Palettes) */}
          {studioSettings && (
            <div className="grid gap-4 lg:grid-cols-2">
              <div className="rounded-2xl border border-[#E6DEC8] bg-white p-5 shadow-xs space-y-3">
                <h3 className="text-sm font-bold text-[#1C1710]">
                  Architectural Styles ({studioSettings.architecturalStyles?.length}) &amp; Building Types ({studioSettings.supportedBuildingTypes?.length})
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {(studioSettings.architecturalStyles ?? []).map((st: string) => (
                    <span
                      key={st}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[#E6DEC8] bg-[#FBF8F1] px-2.5 py-1 text-xs font-medium"
                    >
                      {st}
                      {hasAdminPermission(admin, 'studio:manage') && (
                        <button
                          type="button"
                          onClick={() =>
                            void postOp(
                              'update_studio_config',
                              {
                                architecturalStyles: studioSettings.architecturalStyles.filter(
                                  (x: string) => x !== st
                                ),
                              },
                              `Removed style ${st}.`
                            )
                          }
                          className="text-[#6B5E48] hover:text-red-700"
                        >
                          ×
                        </button>
                      )}
                    </span>
                  ))}
                </div>
                {hasAdminPermission(admin, 'studio:manage') && (
                  <div className="flex gap-2">
                    <input
                      value={newStyleInput}
                      onChange={(e) => setNewStyleInput(e.target.value)}
                      placeholder="Add new architectural style…"
                      className="flex-1 rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-3 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newStyleInput.trim()) return;
                        void postOp(
                          'update_studio_config',
                          {
                            architecturalStyles: [
                              ...studioSettings.architecturalStyles,
                              newStyleInput.trim(),
                            ],
                          },
                          `Added architectural style "${newStyleInput.trim()}".`
                        );
                        setNewStyleInput('');
                      }}
                      className="rounded-lg bg-[#926C15] px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      Add Style
                    </button>
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-[#E6DEC8] bg-white p-5 shadow-xs space-y-3">
                <h3 className="text-sm font-bold text-[#1C1710]">
                  Room Categories ({studioSettings.roomCategories?.length}) &amp; Furniture Models ({studioSettings.furnitureModels?.length})
                </h3>
                <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto">
                  {(studioSettings.roomCategories ?? []).map((rm: string) => (
                    <span
                      key={rm}
                      className="rounded-md border border-[#E6DEC8] bg-[#FBF8F1] px-2 py-0.5 text-[11px]"
                    >
                      {rm}
                    </span>
                  ))}
                </div>
                {hasAdminPermission(admin, 'studio:manage') && (
                  <div className="flex gap-2">
                    <input
                      value={newRoomInput}
                      onChange={(e) => setNewRoomInput(e.target.value)}
                      placeholder="Add room category or furniture model…"
                      className="flex-1 rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-3 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newRoomInput.trim()) return;
                        void postOp(
                          'update_studio_config',
                          {
                            roomCategories: [...studioSettings.roomCategories, newRoomInput.trim()],
                          },
                          `Added room category "${newRoomInput.trim()}".`
                        );
                        setNewRoomInput('');
                      }}
                      className="rounded-lg bg-[#926C15] px-3 py-1.5 text-xs font-semibold text-white"
                    >
                      Add Room
                    </button>
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-[#E6DEC8] bg-white p-5 shadow-xs space-y-2.5 lg:col-span-2">
                <h3 className="text-sm font-bold text-[#1C1710]">
                  Building Design Templates &amp; Interior Color Palettes
                </h3>
                <div className="grid gap-3 sm:grid-cols-3 text-xs">
                  {(studioSettings.templates ?? []).map((tpl: any) => (
                    <div key={tpl.id} className="rounded-xl border border-[#E6DEC8] bg-[#FBF8F1] p-3">
                      <div className="font-bold text-[#1C1710]">{tpl.name}</div>
                      <div className="mt-1 text-[#6B5E48]">
                        {tpl.plotSize} · {tpl.floors} Floors · {tpl.style}
                      </div>
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap gap-3 pt-2">
                  {(studioSettings.colorPalettes ?? []).map((pal: any) => (
                    <div
                      key={pal.name}
                      className="inline-flex items-center gap-2 rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-3 py-1.5 text-xs"
                    >
                      <span className="h-3.5 w-3.5 rounded-full border" style={{ backgroundColor: pal.primary }} />
                      <span className="h-3.5 w-3.5 rounded-full border" style={{ backgroundColor: pal.secondary }} />
                      <span className="font-semibold">{pal.name}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* =====================================================================
          SECTION 11 & 12: PROJECT MANAGEMENT & 14-STAGE CONSTRUCTION MANAGEMENT
      ===================================================================== */}
      {(mode === 'projects' || mode === 'construction') && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E6DEC8] bg-white p-5 shadow-xs">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#926C15]">
                {mode === 'construction' ? '14-Stage On-Site Execution Monitor' : 'End-to-End Client Project Lifecycle'}
              </span>
              <h1 className="mt-1 text-2xl font-bold text-[#1C1710]">
                {mode === 'construction'
                  ? `Construction Management (${projects.length} Tracked Sites)`
                  : `Project Management (${projects.length} Projects)`}
              </h1>
              <p className="text-xs text-[#6B5E48]">
                Clearly distinguishes preliminary planned estimates from verified on-site progress, expenses, material/workforce availability, and quality inspections.
              </p>
            </div>
            {hasAdminPermission(admin, 'projects:manage') && (
              <button
                type="button"
                onClick={() =>
                  setEditingProject({
                    name: '',
                    userName: 'Registered Client',
                    userEmail: 'client@realhouz.in',
                    propertyLocation: 'Kokapet, Rangareddy',
                    buildingType: 'Residential villa',
                    architecturalStyle: 'Modern',
                    plotDimensions: '40 × 50 ft',
                    floors: 2,
                    builtUpAreaSqFt: 2800,
                    estimatedBudgetInr: 6800000,
                    actualExpensesInr: 1450000,
                    plannedProgressPct: 25,
                    actualProgressPct: 22,
                    projectStatus: 'Under Construction',
                    currentStage: 'Foundation',
                    delayDays: 0,
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#926C15] px-4 py-2 text-xs font-semibold text-white"
              >
                <Plus size={14} /> Add Tracked Project
              </button>
            )}
          </div>

          {/* Status Filter Pills */}
          <div className="flex flex-wrap gap-1.5 rounded-2xl border border-[#E6DEC8] bg-white p-3.5">
            {['All', ...PROJECT_STATUSES].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setProjectFilter(st)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                  projectFilter === st
                    ? 'bg-[#926C15] text-white'
                    : 'border border-[#E6DEC8] bg-[#FBF8F1] text-[#4F4535]'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          {projects.filter((p) => projectFilter === 'All' || p.projectStatus === projectFilter).length === 0 ? (
            <div className="rounded-2xl border border-[#E6DEC8] bg-white p-10 text-center text-xs text-[#6B5E48]">
              No projects in this status. Click “Add Tracked Project” or save a design in Building Studio.
            </div>
          ) : (
            <div className="space-y-4">
              {projects
                .filter((p) => projectFilter === 'All' || p.projectStatus === projectFilter)
                .map((prj) => (
                  <article
                    key={prj.id}
                    className="rounded-2xl border border-[#E6DEC8] bg-white p-5 shadow-xs space-y-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#E6DEC8] pb-3.5">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-[#926C15]">{prj.id}</span>
                          <h3 className="text-base font-bold text-[#1C1710]">{prj.name}</h3>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-bold ${
                              prj.projectStatus === 'Completed'
                                ? 'bg-emerald-100 text-emerald-900'
                                : prj.projectStatus === 'Delayed'
                                  ? 'bg-red-100 text-red-900'
                                  : 'bg-[#F5EFE0] text-[#926C15]'
                            }`}
                          >
                            {prj.projectStatus}
                          </span>
                          {prj.delayDays > 0 && (
                            <span className="rounded bg-red-100 px-2 py-0.5 text-[10.5px] font-bold text-red-800">
                              Delayed {prj.delayDays} Days
                            </span>
                          )}
                        </div>
                        <p className="mt-1 text-xs text-[#4F4535]">
                          Client: <strong>{prj.userName}</strong> ({prj.userEmail}) · Location: {prj.propertyLocation} · Builder:{' '}
                          <strong>{prj.assignedBuilderName || 'Unassigned'}</strong>
                        </p>
                      </div>

                      <div className="flex items-center gap-3 text-xs">
                        <div className="rounded-xl border border-[#E6DEC8] bg-[#FBF8F1] px-3 py-2 text-right">
                          <div className="text-[10px] uppercase text-[#6B5E48]">Est. Budget vs Actual Spend</div>
                          <div className="font-bold text-[#1C1710]">
                            ₹{prj.estimatedBudgetInr.toLocaleString('en-IN')} /{' '}
                            <span
                              className={
                                prj.actualExpensesInr > prj.estimatedBudgetInr
                                  ? 'text-red-700'
                                  : 'text-[#926C15]'
                              }
                            >
                              ₹{prj.actualExpensesInr.toLocaleString('en-IN')}
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setEditingProject(prj)}
                          className="rounded-xl border border-[#926C15] bg-[#F5EFE0] px-3.5 py-2 font-semibold text-[#1C1710]"
                        >
                          Update Stage / Builder
                        </button>
                      </div>
                    </div>

                    {/* 14-Stage Construction Timeline Bar */}
                    <div>
                      <div className="mb-2 flex items-center justify-between text-xs">
                        <span className="font-bold text-[#1C1710]">
                          14-Stage Construction Timeline — Active Stage:{' '}
                          <span className="text-[#926C15]">{prj.currentStage}</span>
                        </span>
                        <span className="text-[#4F4535]">
                          Planned Estimate: <strong>{prj.plannedProgressPct}%</strong> · Verified Site Progress:{' '}
                          <strong className="text-[#926C15]">{prj.actualProgressPct}%</strong> · Est. Completion:{' '}
                          {prj.estimatedCompletionDate}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-7">
                        {CONSTRUCTION_STAGES_14.map((stageName, idx) => {
                          const activeIdx = CONSTRUCTION_STAGES_14.indexOf(prj.currentStage);
                          const done = idx < activeIdx || prj.projectStatus === 'Completed';
                          const current = idx === activeIdx && prj.projectStatus !== 'Completed';
                          return (
                            <div
                              key={stageName}
                              className={`rounded-lg border px-2 py-1.5 text-[10.5px] ${
                                done
                                  ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
                                  : current
                                    ? 'border-[#926C15] bg-[#16120B] font-bold text-[#FAD643]'
                                    : 'border-[#E6DEC8] bg-[#FBF8F1] text-[#6B5E48]'
                              }`}
                            >
                              <div className="truncate">{idx + 1}. {stageName}</div>
                              <div className="text-[9.5px] opacity-80">
                                {done ? '✓ Verified' : current ? '● Active' : 'Scheduled'}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </article>
                ))}
            </div>
          )}
        </>
      )}

      {/* =====================================================================
          SECTION 13: BUILDER AND CONTRACTOR MANAGEMENT
      ===================================================================== */}
      {mode === 'builders' && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E6DEC8] bg-white p-5 shadow-xs">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#926C15]">
                Verified Execution Partners
              </span>
              <h1 className="mt-1 text-2xl font-bold text-[#1C1710]">
                Builder, Architect &amp; Contractor Management ({builders.length})
              </h1>
              <p className="text-xs text-[#6B5E48]">
                Verify licenses, manage service corridors &amp; specializations, review rate brackets, and control recommendation eligibility.
              </p>
            </div>
            {hasAdminPermission(admin, 'builders:manage') && (
              <button
                type="button"
                onClick={() =>
                  setEditingBuilder({
                    companyName: '',
                    roleType: 'Turnkey Contractor',
                    contactPerson: '',
                    email: '',
                    phone: '',
                    officeLocation: 'Hyderabad, Telangana',
                    experienceYears: 8,
                    minRateSqFt: 1850,
                    maxRateSqFt: 2800,
                    verificationStatus: 'Pending',
                    accountStatus: 'Active',
                    recommendationEligible: false,
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#926C15] px-4 py-2 text-xs font-semibold text-white"
              >
                <Plus size={14} /> Add Builder / Architect
              </button>
            )}
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            {builders.map((b) => (
              <article
                key={b.id}
                className="rounded-2xl border border-[#E6DEC8] bg-white p-5 shadow-xs space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold text-[#1C1710]">{b.companyName}</h3>
                      <span className="rounded bg-[#F5EFE0] px-2 py-0.5 text-[10.5px] font-bold text-[#926C15]">
                        {b.roleType}
                      </span>
                    </div>
                    <p className="text-xs text-[#4F4535]">
                      {b.contactPerson} · {b.phone} · {b.email}
                    </p>
                    <p className="text-[11px] text-[#6B5E48]">
                      {b.officeLocation} · {b.registrationDetails}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-bold ${
                      b.verificationStatus === 'Verified'
                        ? 'bg-emerald-100 text-emerald-900'
                        : 'bg-amber-100 text-amber-900'
                    }`}
                  >
                    {b.verificationStatus}
                  </span>
                </div>

                <div className="grid grid-cols-4 gap-2 rounded-xl border border-[#E6DEC8] bg-[#FBF8F1] p-2.5 text-center text-xs">
                  <div>
                    <div className="font-bold">{b.experienceYears} Yrs</div>
                    <div className="text-[10px] text-[#6B5E48]">Experience</div>
                  </div>
                  <div>
                    <div className="font-bold">{b.completedProjects} / {b.ongoingProjects}</div>
                    <div className="text-[10px] text-[#6B5E48]">Done / Active</div>
                  </div>
                  <div>
                    <div className="font-bold text-[#926C15]">₹{b.minRateSqFt}–{b.maxRateSqFt}</div>
                    <div className="text-[10px] text-[#6B5E48]">Per Sq.Ft</div>
                  </div>
                  <div>
                    <div className="font-bold">{b.rating} ★</div>
                    <div className="text-[10px] text-[#6B5E48]">Rating</div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-xs">
                  <span className="text-[11px] text-[#6B5E48]">
                    Corridors: {b.serviceLocations.join(', ')}
                  </span>
                  {hasAdminPermission(admin, 'builders:manage') && (
                    <div className="flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => setEditingBuilder(b)}
                        className="rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-2.5 py-1 font-semibold"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void postOp(
                            'upsert_builder',
                            {
                              ...b,
                              verificationStatus: 'Verified',
                              recommendationEligible: true,
                            },
                            `Verified ${b.companyName} and enabled recommendation eligibility.`
                          )
                        }
                        className="rounded-lg bg-emerald-700 px-2.5 py-1 font-semibold text-white"
                      >
                        Verify &amp; Approve
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void postOp(
                            'upsert_builder',
                            {
                              ...b,
                              accountStatus: b.accountStatus === 'Suspended' ? 'Active' : 'Suspended',
                              recommendationEligible: false,
                            },
                            `Updated account status for ${b.companyName}.`
                          )
                        }
                        className="rounded-lg border border-red-300 bg-red-50 px-2.5 py-1 font-semibold text-red-800"
                      >
                        {b.accountStatus === 'Suspended' ? 'Reinstate' : 'Suspend'}
                      </button>
                    </div>
                  )}
                </div>
              </article>
            ))}
          </div>
        </>
      )}

      {/* =====================================================================
          SECTION 14: CONSTRUCTION MATERIAL MANAGEMENT (18 CATEGORIES)
      ===================================================================== */}
      {mode === 'materials' && (
        <>
          <MarketplaceAdmin />
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E6DEC8] bg-white p-5 shadow-xs">
            <div>
              <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#926C15]">
                Live Building Studio Rate Synchronization
              </span>
              <h1 className="mt-1 text-2xl font-bold text-[#1C1710]">
                Construction Material Management ({materials.length} Items · 18 Categories)
              </h1>
              <p className="text-xs text-[#6B5E48]">
                Price updates synchronize immediately with new Building Studio budget estimates while preserving historical snapshots on previously saved user projects. All recommendations remain preliminary and subject to structural engineering validation.
              </p>
            </div>
            {hasAdminPermission(admin, 'materials:manage') && (
              <button
                type="button"
                onClick={() =>
                  setEditingMaterial({
                    name: '',
                    category: 'Cement',
                    brand: '',
                    grade: '',
                    qualityLevel: 'Standard',
                    unit: 'Bag (50 kg)',
                    pricePerUnit: 400,
                    supplierName: '',
                    supplierPhone: '',
                    availability: 'In Stock',
                  })
                }
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#926C15] px-4 py-2 text-xs font-semibold text-white"
              >
                <Plus size={14} /> Add Material Record
              </button>
            )}
          </div>

          {/* Economy / Standard / Premium / Luxury Package Base Rates */}
          <div className="rounded-2xl border border-[#E6DEC8] bg-white p-4 shadow-xs">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#926C15]">
                  Material Package Base Rates (INR / Sq.Ft — Synced to Building Studio)
                </h2>
              </div>
              <div className="flex flex-wrap items-end gap-3 text-xs">
                {(['Economy', 'Standard', 'Premium', 'Luxury'] as const).map((tier) => (
                  <label key={tier} className="font-semibold">
                    {tier} (₹/sq.ft)
                    <input
                      type="number"
                      value={qualityRates[tier] ?? 2000}
                      onChange={(e) =>
                        setQualityRates({ ...qualityRates, [tier]: Number(e.target.value) })
                      }
                      className="mt-1 block w-28 rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-2.5 py-1.5"
                    />
                  </label>
                ))}
                {hasAdminPermission(admin, 'materials:manage') && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void postOp(
                        'update_package_rates',
                        { qualityRatesPerSqFt: qualityRates },
                        'Synced updated construction package rates to Building Studio!'
                      )
                    }
                    className="rounded-lg bg-[#16120B] px-3.5 py-2 text-xs font-semibold text-[#FAD643]"
                  >
                    Save &amp; Sync Package Rates
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* 18 Material Category Filter */}
          <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-[#E6DEC8] bg-white p-3.5">
            <button
              type="button"
              onClick={() => setMatCategoryFilter('All')}
              className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                matCategoryFilter === 'All' ? 'bg-[#926C15] text-white' : 'bg-[#FBF8F1] text-[#4F4535]'
              }`}
            >
              All 18 Categories
            </button>
            {MATERIAL_CATEGORIES_18.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setMatCategoryFilter(cat)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                  matCategoryFilter === cat
                    ? 'bg-[#926C15] text-white'
                    : 'border border-[#E6DEC8] bg-[#FBF8F1] text-[#4F4535]'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="overflow-x-auto rounded-2xl border border-[#E6DEC8] bg-white shadow-xs">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E6DEC8] bg-[#F5EFE0] text-[11px] font-bold uppercase text-[#5C4A26]">
                <tr>
                  <th className="p-3">Material &amp; Brand</th>
                  <th className="p-3">Category &amp; Grade</th>
                  <th className="p-3">Unit Price (INR)</th>
                  <th className="p-3">Supplier &amp; Locations</th>
                  <th className="p-3">Availability</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6DEC8]/70">
                {materials
                  .filter((m) => matCategoryFilter === 'All' || m.category === matCategoryFilter)
                  .map((m) => (
                    <tr key={m.id} className="hover:bg-[#FBF8F1]">
                      <td className="p-3">
                        <div className="font-bold text-[#1C1710]">{m.name}</div>
                        <div className="text-[11px] text-[#6B5E48]">
                          {m.brand} · {m.qualityLevel} · {m.climateSuitability}
                        </div>
                      </td>
                      <td className="p-3">
                        <div className="font-semibold text-[#926C15]">{m.category}</div>
                        <div className="text-[11px] text-[#6B5E48]">{m.grade}</div>
                      </td>
                      <td className="p-3">
                        <div className="font-bold text-[#1C1710]">
                          ₹{m.pricePerUnit.toLocaleString('en-IN')} / {m.unit}
                        </div>
                        <div className="text-[10.5px] text-[#6B5E48]">
                          Updated {new Date(m.lastPriceUpdate).toLocaleDateString('en-IN')}
                        </div>
                      </td>
                      <td className="p-3 text-[11px]">
                        <div className="font-medium text-[#1C1710]">{m.supplierName}</div>
                        <div className="text-[#6B5E48]">{m.availableLocations.slice(0, 3).join(', ')}</div>
                      </td>
                      <td className="p-3">
                        <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[10.5px] font-bold text-emerald-900">
                          {m.availability}
                        </span>
                      </td>
                      <td className="p-3 text-right">
                        {hasAdminPermission(admin, 'materials:manage') && (
                          <button
                            type="button"
                            onClick={() => setEditingMaterial(m)}
                            className="rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-2.5 py-1 text-[11px] font-semibold text-[#1C1710] hover:border-[#926C15]"
                          >
                            Update Price / Edit
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* =====================================================================
          SECTION 15: LABOUR MANAGEMENT (12 CATEGORIES)
      ===================================================================== */}
      {mode === 'labour' && (
        <>
          <div className="rounded-2xl border border-[#E6DEC8] bg-white p-5 shadow-xs">
            <span className="text-[11px] font-bold uppercase tracking-[0.16em] text-[#926C15]">
              Workforce Rates &amp; Productivity Benchmarks
            </span>
            <h1 className="mt-1 text-2xl font-bold text-[#1C1710]">
              Labour Management ({labour.length} Categories)
            </h1>
            <p className="text-xs text-[#6B5E48]">
              Configure indicative daily wages across Hyderabad Metro &amp; Telangana districts, crew sizes, working days, and productivity assumptions synced to Building Studio.
            </p>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-[#E6DEC8] bg-white shadow-xs">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-[#E6DEC8] bg-[#F5EFE0] text-[11px] font-bold uppercase text-[#5C4A26]">
                <tr>
                  <th className="p-3">Labour Category</th>
                  <th className="p-3">Benchmark Daily Rate</th>
                  <th className="p-3">Hyderabad / District</th>
                  <th className="p-3">Est. Crew &amp; Days (per 2,000 sq.ft)</th>
                  <th className="p-3">Est. Cost (2,000 sq.ft)</th>
                  <th className="p-3">Workforce Pool</th>
                  <th className="p-3 text-right">Quick Rate Adjust</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6DEC8]/70">
                {labour.map((l) => {
                  const estCost =
                    l.dailyRateInr * l.typicalCrewPer2000SqFt * l.estimatedWorkingDaysPer2000SqFt;
                  return (
                    <tr key={l.id} className="hover:bg-[#FBF8F1]">
                      <td className="p-3">
                        <div className="font-bold text-[#1C1710]">{l.category}</div>
                        <div className="text-[10.5px] text-[#6B5E48]">{l.productivityAssumption}</div>
                      </td>
                      <td className="p-3 font-bold text-[#926C15]">₹{l.dailyRateInr} / day</td>
                      <td className="p-3 text-[11px]">
                        Hyd: ₹{l.hyderabadRateInr} · Dist: ₹{l.districtRateInr}
                      </td>
                      <td className="p-3">
                        {l.typicalCrewPer2000SqFt} crew × {l.estimatedWorkingDaysPer2000SqFt} days
                      </td>
                      <td className="p-3 font-bold text-[#1C1710]">
                        ₹{estCost.toLocaleString('en-IN')}
                      </td>
                      <td className="p-3">{l.availableWorkforcePool} active</td>
                      <td className="p-3 text-right">
                        {hasAdminPermission(admin, 'labour:manage') && (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                void postOp(
                                  'update_labour',
                                  { id: l.id, dailyRateInr: Math.max(300, l.dailyRateInr - 50) },
                                  `Adjusted ${l.category} daily rate to ₹${l.dailyRateInr - 50}.`
                                )
                              }
                              className="rounded border border-[#E6DEC8] bg-[#FBF8F1] px-2 py-1 font-bold"
                            >
                              -₹50
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void postOp(
                                  'update_labour',
                                  { id: l.id, dailyRateInr: l.dailyRateInr + 50 },
                                  `Adjusted ${l.category} daily rate to ₹${l.dailyRateInr + 50}.`
                                )
                              }
                              className="rounded bg-[#926C15] px-2 py-1 font-bold text-white"
                            >
                              +₹50
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* 2D / 3D DESIGN PREVIEW MODAL */}
      {previewDesign && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#E6DEC8] bg-white p-6 shadow-2xl space-y-4 text-xs">
            <div className="flex items-start justify-between border-b border-[#E6DEC8] pb-3">
              <div>
                <span className="text-[10px] font-bold uppercase text-[#926C15]">
                  Read-Only Operational 2D / 3D Blueprint Inspection
                </span>
                <h3 className="text-lg font-bold text-[#1C1710]">{previewDesign.name}</h3>
              </div>
              <button type="button" onClick={() => setPreviewDesign(null)}>
                <X size={18} />
              </button>
            </div>

            {/* 2D Architectural SVG Floor Grid Preview */}
            <div className="rounded-xl border border-[#E6DEC8] bg-[#16120B] p-4 text-white">
              <div className="mb-2 flex justify-between text-[11px] text-[#FAD643]">
                <span>2D CAD Footprint &amp; 3D Massing Envelope</span>
                <span>
                  Plot {previewDesign.brief?.widthFt} × {previewDesign.brief?.lengthFt} ft ·{' '}
                  {previewDesign.plan?.floors} Floors
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2 rounded-lg border border-[#926C15]/40 bg-[#1C1710] p-3">
                {(previewDesign.plan?.rooms ?? []).slice(0, 9).map((rm: any, i: number) => (
                  <div
                    key={i}
                    className="rounded border border-[#FAD643]/35 bg-[#926C15]/20 p-2 text-center"
                  >
                    <div className="font-bold text-[#FAD643] truncate">{rm.name || rm.type}</div>
                    <div className="text-[10px] text-[#E6DEC8]/80">
                      {rm.widthFt}×{rm.lengthFt || rm.depthFt} ft · Flr {(rm.floor ?? 0) + 1}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={async () => {
                  await postOp(
                    'flag_design_note',
                    {
                      designId: previewDesign.id,
                      designName: previewDesign.name,
                      note: 'Reviewed by Architecture Operations — verify municipal setback compliance before site execution.',
                    },
                    'Recorded versioned compliance advisory without altering user design.'
                  );
                  setPreviewDesign(null);
                }}
                className="rounded-lg bg-[#926C15] px-4 py-2 font-semibold text-white"
              >
                Send Compliance Advisory Note
              </button>
              <button
                type="button"
                onClick={() => setPreviewDesign(null)}
                className="rounded-lg border border-[#E6DEC8] px-4 py-2 font-semibold"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PROJECT / CONSTRUCTION UPDATE MODAL */}
      {editingProject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-[#E6DEC8] bg-white p-6 shadow-2xl space-y-4 text-xs">
            <h3 className="text-base font-bold text-[#1C1710]">
              {editingProject.id ? `Update Project: ${editingProject.name}` : 'Create Tracked Project'}
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="font-semibold sm:col-span-2">
                Project Name
                <input
                  value={editingProject.name || ''}
                  onChange={(e) => setEditingProject({ ...editingProject, name: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-3 py-2"
                />
              </label>
              <label className="font-semibold">
                Project Status
                <select
                  value={editingProject.projectStatus || 'Under Construction'}
                  onChange={(e) =>
                    setEditingProject({ ...editingProject, projectStatus: e.target.value as any })
                  }
                  className="mt-1 w-full rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-3 py-2"
                >
                  {PROJECT_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>
              <label className="font-semibold">
                Active Construction Stage (1–14)
                <select
                  value={editingProject.currentStage || 'Foundation'}
                  onChange={(e) =>
                    setEditingProject({ ...editingProject, currentStage: e.target.value as any })
                  }
                  className="mt-1 w-full rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-3 py-2"
                >
                  {CONSTRUCTION_STAGES_14.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </label>
              <label className="font-semibold">
                Assigned Verified Builder
                <select
                  value={editingProject.assignedBuilderName || ''}
                  onChange={(e) =>
                    setEditingProject({ ...editingProject, assignedBuilderName: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-3 py-2"
                >
                  <option value="">Unassigned</option>
                  {builders.map((b) => (
                    <option key={b.id} value={b.companyName}>
                      {b.companyName}
                    </option>
                  ))}
                </select>
              </label>
              <label className="font-semibold">
                Verified Actual Progress (%)
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={editingProject.actualProgressPct ?? 0}
                  onChange={(e) =>
                    setEditingProject({ ...editingProject, actualProgressPct: Number(e.target.value) })
                  }
                  className="mt-1 w-full rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-3 py-2"
                />
              </label>
              <label className="font-semibold">
                Estimated Budget (INR)
                <input
                  type="number"
                  value={editingProject.estimatedBudgetInr ?? 0}
                  onChange={(e) =>
                    setEditingProject({ ...editingProject, estimatedBudgetInr: Number(e.target.value) })
                  }
                  className="mt-1 w-full rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-3 py-2"
                />
              </label>
              <label className="font-semibold">
                Actual Verified Expenses (INR)
                <input
                  type="number"
                  value={editingProject.actualExpensesInr ?? 0}
                  onChange={(e) =>
                    setEditingProject({ ...editingProject, actualExpensesInr: Number(e.target.value) })
                  }
                  className="mt-1 w-full rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-3 py-2"
                />
              </label>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingProject(null)}
                className="rounded-lg border border-[#E6DEC8] px-4 py-2 font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={async () => {
                  await postOp(
                    'upsert_project',
                    { ...editingProject, notifyUser: true },
                    `Saved project ${editingProject.name} and notified client.`
                  );
                  setEditingProject(null);
                }}
                className="rounded-lg bg-[#926C15] px-4 py-2 font-semibold text-white"
              >
                Save Project &amp; Notify
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BUILDER ADD/EDIT MODAL */}
      {editingBuilder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-[#E6DEC8] bg-white p-6 shadow-2xl space-y-4 text-xs">
            <h3 className="text-base font-bold text-[#1C1710]">
              {editingBuilder.id ? 'Edit Builder Profile' : 'Add Builder / Contractor'}
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="font-semibold sm:col-span-2">
                Company Name
                <input
                  value={editingBuilder.companyName || ''}
                  onChange={(e) => setEditingBuilder({ ...editingBuilder, companyName: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-3 py-2"
                />
              </label>
              <label className="font-semibold">
                Contact Person
                <input
                  value={editingBuilder.contactPerson || ''}
                  onChange={(e) => setEditingBuilder({ ...editingBuilder, contactPerson: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-3 py-2"
                />
              </label>
              <label className="font-semibold">
                Email
                <input
                  value={editingBuilder.email || ''}
                  onChange={(e) => setEditingBuilder({ ...editingBuilder, email: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-3 py-2"
                />
              </label>
              <label className="font-semibold">
                Phone
                <input
                  value={editingBuilder.phone || ''}
                  onChange={(e) => setEditingBuilder({ ...editingBuilder, phone: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-3 py-2"
                />
              </label>
              <label className="font-semibold">
                Office Location
                <input
                  value={editingBuilder.officeLocation || ''}
                  onChange={(e) => setEditingBuilder({ ...editingBuilder, officeLocation: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-3 py-2"
                />
              </label>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingBuilder(null)}
                className="rounded-lg border border-[#E6DEC8] px-4 py-2 font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await postOp('upsert_builder', editingBuilder, 'Saved builder profile.');
                  setEditingBuilder(null);
                }}
                className="rounded-lg bg-[#926C15] px-4 py-2 font-semibold text-white"
              >
                Save Builder
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MATERIAL ADD/EDIT MODAL */}
      {editingMaterial && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-[#E6DEC8] bg-white p-6 shadow-2xl space-y-4 text-xs">
            <h3 className="text-base font-bold text-[#1C1710]">
              {editingMaterial.id ? `Update Material: ${editingMaterial.name}` : 'Add Construction Material'}
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="font-semibold sm:col-span-2">
                Material Name
                <input
                  value={editingMaterial.name || ''}
                  onChange={(e) => setEditingMaterial({ ...editingMaterial, name: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-3 py-2"
                />
              </label>
              <label className="font-semibold">
                Category
                <select
                  value={editingMaterial.category || 'Cement'}
                  onChange={(e) => setEditingMaterial({ ...editingMaterial, category: e.target.value as any })}
                  className="mt-1 w-full rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-3 py-2"
                >
                  {MATERIAL_CATEGORIES_18.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
              <label className="font-semibold">
                Brand
                <input
                  value={editingMaterial.brand || ''}
                  onChange={(e) => setEditingMaterial({ ...editingMaterial, brand: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-3 py-2"
                />
              </label>
              <label className="font-semibold">
                Unit Price (INR)
                <input
                  type="number"
                  value={editingMaterial.pricePerUnit ?? 0}
                  onChange={(e) =>
                    setEditingMaterial({ ...editingMaterial, pricePerUnit: Number(e.target.value) })
                  }
                  className="mt-1 w-full rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-3 py-2"
                />
              </label>
              <label className="font-semibold">
                Unit of Measurement
                <input
                  value={editingMaterial.unit || 'Unit'}
                  onChange={(e) => setEditingMaterial({ ...editingMaterial, unit: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-3 py-2"
                />
              </label>
              <label className="font-semibold sm:col-span-2">
                Supplier Name
                <input
                  value={editingMaterial.supplierName || ''}
                  onChange={(e) => setEditingMaterial({ ...editingMaterial, supplierName: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#E6DEC8] bg-[#FBF8F1] px-3 py-2"
                />
              </label>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditingMaterial(null)}
                className="rounded-lg border border-[#E6DEC8] px-4 py-2 font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  await postOp(
                    'upsert_material',
                    editingMaterial,
                    `Saved ${editingMaterial.name} and synced rate to Building Studio!`
                  );
                  setEditingMaterial(null);
                }}
                className="rounded-lg bg-[#926C15] px-4 py-2 font-semibold text-white"
              >
                Save &amp; Sync Price
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
