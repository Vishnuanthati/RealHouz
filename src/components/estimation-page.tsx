'use client';
import { MaterialLink } from './materials/client';

import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookmarkCheck,
  CheckCircle2,
  RotateCcw,
} from 'lucide-react';
import SecondaryNavBar from './secondary-nav-bar';
import EstimationReportActions, { formatInr } from './estimation-report-actions';
import {
  buildRateLookupFromAdmin,
  computeConstructionEstimation,
  computeFeasibilityReport,
  computePlotMetrics,
  defaultPlotInput,
  defaultRequirementsInput,
  type AdditionalExpenseItem,
  type ConfigurableRateTable,
  type ConstructionQuality,
  type ConstructionRequirementsInput,
  type EstimationBuildingType,
  type MeasurementUnit,
  type PlotInput,
  type RoadFacingDirection,
} from '@/lib/estimation-engine';
import type { ConstructionMaterialRecord, LabourCategoryRecord } from '@/lib/admin-types';

type EstimationTab =
  | 'select-plot'
  | 'requirements'
  | 'feasibility'
  | 'estimation'
  | 'additional'
  | 'report';

const STEP_ORDER: EstimationTab[] = [
  'select-plot',
  'requirements',
  'feasibility',
  'estimation',
  'additional',
  'report',
];

const ESTIMATION_TABS = [
  { id: 'select-plot', label: 'Select Your Plot', icon: <span className="text-base leading-none drop-shadow-sm" aria-hidden="true">🗺️</span> },
  { id: 'requirements', label: 'Enter Construction Requirements', icon: <span className="text-base leading-none drop-shadow-sm" aria-hidden="true">📋</span> },
  { id: 'feasibility', label: 'Plot and Building Feasibility', icon: <span className="text-base leading-none drop-shadow-sm" aria-hidden="true">🏛️</span> },
  { id: 'estimation', label: 'Construction Estimation', icon: <span className="text-base leading-none drop-shadow-sm" aria-hidden="true">🧮</span> },
  { id: 'additional', label: 'Additional Expenses', icon: <span className="text-base leading-none drop-shadow-sm" aria-hidden="true">💼</span> },
  { id: 'report', label: 'Final Estimation Report', icon: <span className="text-base leading-none drop-shadow-sm" aria-hidden="true">📊</span> },
] as const;

const LOCAL_STORAGE_KEY = 'realhouz-smart-estimation-v3';

export default function EstimationPage() {
  const [activeTab, setActiveTab] = useState<EstimationTab>('select-plot');
  const [completedSteps, setCompletedSteps] = useState<EstimationTab[]>([]);
  const [plot, setPlot] = useState<PlotInput>(defaultPlotInput);
  const [req, setReq] = useState<ConstructionRequirementsInput>(defaultRequirementsInput);
  const [contingencyPct, setContingencyPct] = useState<number>(5);
  const [customAdditional, setCustomAdditional] = useState<AdditionalExpenseItem[] | null>(null);
  const [validationError, setValidationError] = useState<string>('');
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [saving, setSaving] = useState(false);

  const [adminMaterials, setAdminMaterials] = useState<ConstructionMaterialRecord[]>([]);
  const [adminLabour, setAdminLabour] = useState<LabourCategoryRecord[]>([]);
  const [ratesLoaded, setRatesLoaded] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.plot) setPlot({ ...defaultPlotInput, ...parsed.plot });
        if (parsed.req) setReq({ ...defaultRequirementsInput, ...parsed.req });
        if (typeof parsed.contingencyPct === 'number') setContingencyPct(parsed.contingencyPct);
        if (Array.isArray(parsed.customAdditional)) setCustomAdditional(parsed.customAdditional);
        if (Array.isArray(parsed.completedSteps)) setCompletedSteps(parsed.completedSteps);
        if (parsed.activeTab && STEP_ORDER.includes(parsed.activeTab)) setActiveTab(parsed.activeTab);
      }
    } catch {
      // Ignore corrupt local state
    }

    fetch('/api/public/platform-sync', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (data?.materials) setAdminMaterials(data.materials);
        if (data?.labour) setAdminLabour(data.labour);
        setRatesLoaded(true);
      })
      .catch(() => setRatesLoaded(true));

    fetch('/api/estimation', { cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        const st = data?.saved?.state;
        if (st && !localStorage.getItem(LOCAL_STORAGE_KEY)) {
          if (st.plot) setPlot({ ...defaultPlotInput, ...st.plot });
          if (st.req) setReq({ ...defaultRequirementsInput, ...st.req });
          if (typeof st.contingencyPct === 'number') setContingencyPct(st.contingencyPct);
        }
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(
        LOCAL_STORAGE_KEY,
        JSON.stringify({
          plot,
          req,
          contingencyPct,
          customAdditional,
          completedSteps,
          activeTab,
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [plot, req, contingencyPct, customAdditional, completedSteps, activeTab]);

  const plotMetrics = useMemo(() => computePlotMetrics(plot), [plot]);
  const feasibility = useMemo(() => computeFeasibilityReport(plot, req), [plot, req]);
  const rateTable: ConfigurableRateTable = useMemo(
    () => buildRateLookupFromAdmin(adminMaterials, adminLabour),
    [adminMaterials, adminLabour]
  );
  const estimation = useMemo(
    () => computeConstructionEstimation(plot, req, feasibility, rateTable),
    [plot, req, feasibility, rateTable]
  );

  // Minimal, realistic additional expenses list
  const additionalItems: AdditionalExpenseItem[] = useMemo(() => {
    if (customAdditional) return customAdditional;
    const base = estimation.totals.baseConstructionTotal;
    return [
      {
        id: 'gov-approvals',
        group: 'Government & Legal Expenses',
        name: 'Municipal Approvals & Plan Sanction',
        enabled: true,
        amount: 110000,
      },
      {
        id: 'util-connections',
        group: 'Utility Expenses',
        name: 'Electricity, Water & Borewell Connections',
        enabled: true,
        amount: 95000,
      },
      {
        id: 'prof-architect',
        group: 'Professional Fees',
        name: 'Architect & Structural Engineering Fees',
        enabled: true,
        amount: Math.round(base * 0.025),
      },
    ];
  }, [customAdditional, estimation.totals.baseConstructionTotal]);

  const contingencyCost = Math.round(
    (estimation.totals.baseConstructionTotal * Math.max(0, contingencyPct)) / 100
  );
  const enabledAdditionalSubtotal = additionalItems
    .filter((i) => i.enabled)
    .reduce((s, i) => s + (Number(i.amount) || 0), 0);
  const totalAdditionalCost = enabledAdditionalSubtotal + contingencyCost;

  const landCostIfNeeded = plot.hasPlot ? 0 : plotMetrics.totalLandAcquisitionCost;
  const totalProjectCost =
    landCostIfNeeded + estimation.totals.baseConstructionTotal + totalAdditionalCost;

  const userBudget = Math.max(0, Number(plot.userTotalBudget) || 0);
  const constructionBudgetDiff = userBudget - (landCostIfNeeded + estimation.totals.baseConstructionTotal);
  const finalBudgetDiff = userBudget - totalProjectCost;

  function markCompleted(step: EstimationTab) {
    setCompletedSteps((prev) => (prev.includes(step) ? prev : [...prev, step]));
  }

  function validateStep1(): string | null {
    if (userBudget <= 0) return 'Please enter your estimated budget (INR).';
    if (plot.hasPlot && (plot.plotLength <= 0 || plot.plotWidth <= 0)) {
      return 'Please enter valid plot dimensions (length and width).';
    }
    return null;
  }

  function goToStep(target: EstimationTab) {
    setValidationError('');
    setStatusMessage('');
    if (activeTab === 'select-plot' && target !== 'select-plot') {
      const err = validateStep1();
      if (err) {
        setValidationError(err);
        return;
      }
      markCompleted('select-plot');
    } else if (STEP_ORDER.indexOf(target) > STEP_ORDER.indexOf(activeTab)) {
      markCompleted(activeTab);
    }
    setActiveTab(target);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleSaveProgress() {
    setSaving(true);
    setStatusMessage('');
    try {
      const payload = {
        plot,
        req,
        contingencyPct,
        customAdditional,
        completedSteps,
        activeTab,
      };
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(payload));
      const res = await fetch('/api/estimation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ state: payload }),
      });
      if (res.ok) {
        setStatusMessage('Progress saved to your account and browser.');
      } else {
        setStatusMessage('Progress saved in your browser (sign in to sync across devices).');
      }
    } finally {
      setSaving(false);
    }
  }

  function handleReset() {
    setPlot(defaultPlotInput);
    setReq(defaultRequirementsInput);
    setContingencyPct(8);
    setCustomAdditional(null);
    setCompletedSteps([]);
    setActiveTab('select-plot');
    setValidationError('');
    setStatusMessage('Estimation form reset.');
    try {
      localStorage.removeItem(LOCAL_STORAGE_KEY);
    } catch {
      // ignore
    }
  }

  const currentIdx = STEP_ORDER.indexOf(activeTab);

  return (
    <section className="min-h-[80vh] bg-[#FAF7F0]">
      <div className="border-b border-[#E6DEC8] bg-white px-4 py-6 sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center rounded-full bg-[#FBF7EC] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#926C15]">
              RealHouz Cost &amp; Feasibility Engine
            </span>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#1C1710] sm:text-3xl">
              Construction Estimation
            </h1>
            <p className="mt-1 text-sm text-[#6B5E48]">
              Step-by-step budget &amp; plot selection, requirements, feasibility check, detailed cost split, additional expenses, and final report.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSaveProgress()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6DEC8] bg-[#FBF8F1] px-4 py-2 text-xs font-semibold text-[#1C1710] hover:border-[#926C15]"
            >
              <BookmarkCheck size={14} className="text-[#926C15]" />
              {saving ? 'Saving…' : 'Save Progress'}
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2 text-xs font-semibold text-[#6B5E48] hover:border-red-300 hover:text-red-700"
            >
              <RotateCcw size={14} /> Reset
            </button>
          </div>
        </div>
      </div>

      <SecondaryNavBar
        ariaLabel="Estimation Steps"
        variant="liquid-glass"
        tabs={ESTIMATION_TABS.map((t) => ({
          id: t.id,
          label: completedSteps.includes(t.id) && activeTab !== t.id ? `${t.label} ✓` : t.label,
          icon: t.icon,
        }))}
        activeId={activeTab}
        onSelect={(id) => goToStep(id as EstimationTab)}
      />

      <div className="mx-auto max-w-[1400px] px-4 py-8 sm:px-6 lg:px-8">
        {validationError && (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-semibold text-red-800">
            <AlertCircle size={16} /> {validationError}
          </div>
        )}
        {statusMessage && (
          <div className="mb-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
            <CheckCircle2 size={16} /> {statusMessage}
          </div>
        )}

        <div className="rounded-2xl border border-[#E6DEC8] bg-white p-6 shadow-sm sm:p-8">
          {/* ==============================================================
              STEP 1: BUDGET & PLOT SELECTION (MINIMAL)
             ============================================================== */}
          {activeTab === 'select-plot' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-bold text-[#1C1710]">1. Select Your Plot &amp; Budget</h2>
                <p className="mt-1 text-sm text-[#6B5E48]">
                  Enter your total budget first, then let us know if you already own a plot.
                </p>
              </div>

              {/* Manual Budget Input */}
              <div className="grid gap-5 rounded-2xl border border-[#E6DEC8] bg-[#FBF8F1] p-5 sm:grid-cols-2">
                <label className="block space-y-1.5">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#6B5E48]">
                    Your Total Budget (INR) *
                  </span>
                  <input
                    type="number"
                    min={100000}
                    step={100000}
                    value={plot.userTotalBudget || ''}
                    onChange={(e) =>
                      setPlot({ ...plot, userTotalBudget: Math.max(0, Number(e.target.value) || 0) })
                    }
                    placeholder="e.g., 6000000"
                    className="w-full rounded-xl border border-[#E6DEC8] bg-white px-4 py-2.5 text-sm font-semibold text-[#1C1710] focus:border-[#926C15] focus:outline-none"
                  />
                  <span className="block text-xs font-bold text-[#926C15]">
                    Entered Budget: {formatInr(userBudget)}
                  </span>
                </label>

                <div className="space-y-1.5">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#6B5E48]">
                    Do You Already Have a Plot?
                  </span>
                  <div className="grid grid-cols-2 gap-2.5 pt-0.5">
                    <button
                      type="button"
                      onClick={() => setPlot({ ...plot, hasPlot: true })}
                      className={`rounded-xl border px-4 py-2.5 text-xs font-semibold transition ${
                        plot.hasPlot
                          ? 'border-[#926C15] bg-[#926C15] text-white'
                          : 'border-[#E6DEC8] bg-white text-[#1C1710]'
                      }`}
                    >
                      Yes, I Have a Plot
                    </button>
                    <button
                      type="button"
                      onClick={() => setPlot({ ...plot, hasPlot: false })}
                      className={`rounded-xl border px-4 py-2.5 text-xs font-semibold transition ${
                        !plot.hasPlot
                          ? 'border-[#926C15] bg-[#926C15] text-white'
                          : 'border-[#E6DEC8] bg-white text-[#1C1710]'
                      }`}
                    >
                      No, Planning to Buy
                    </button>
                  </div>
                </div>
              </div>

              {/* Plot Dimensions & Size */}
              {plot.hasPlot ? (
                <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4 text-xs">
                  <label className="block space-y-1.5">
                    <span className="font-semibold uppercase tracking-wider text-[#6B5E48]">
                      Plot Length ({plot.measurementUnit}) *
                    </span>
                    <input
                      type="number"
                      min={1}
                      value={plot.plotLength}
                      onChange={(e) => setPlot({ ...plot, plotLength: Math.max(0, Number(e.target.value) || 0) })}
                      className="w-full rounded-xl border border-[#E6DEC8] bg-[#FAF7F0] px-4 py-2.5 text-sm font-semibold text-[#1C1710]"
                    />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="font-semibold uppercase tracking-wider text-[#6B5E48]">
                      Plot Width ({plot.measurementUnit}) *
                    </span>
                    <input
                      type="number"
                      min={1}
                      value={plot.plotWidth}
                      onChange={(e) => setPlot({ ...plot, plotWidth: Math.max(0, Number(e.target.value) || 0) })}
                      className="w-full rounded-xl border border-[#E6DEC8] bg-[#FAF7F0] px-4 py-2.5 text-sm font-semibold text-[#1C1710]"
                    />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="font-semibold uppercase tracking-wider text-[#6B5E48]">
                      Unit
                    </span>
                    <select
                      value={plot.measurementUnit}
                      onChange={(e) => setPlot({ ...plot, measurementUnit: e.target.value as MeasurementUnit })}
                      className="w-full rounded-xl border border-[#E6DEC8] bg-[#FAF7F0] px-4 py-2.5 text-sm font-semibold text-[#1C1710]"
                    >
                      <option value="Feet">Feet</option>
                      <option value="Metres">Metres</option>
                    </select>
                  </label>
                  <div className="flex flex-col justify-center rounded-xl border border-[#E6DEC8] bg-[#FBF7EC] p-4">
                    <span className="text-[11px] font-medium text-[#6B5E48]">Plot Size / Area</span>
                    <strong className="mt-1 text-base font-bold text-[#926C15]">
                      {plotMetrics.areaSqFt.toLocaleString('en-IN')} sq.ft ({plotMetrics.areaSqYd} sq.yd)
                    </strong>
                  </div>
                  <label className="block space-y-1.5">
                    <span className="font-semibold uppercase tracking-wider text-[#6B5E48]">
                      Road Width (ft)
                    </span>
                    <input
                      type="number"
                      min={10}
                      value={plot.roadWidthFt}
                      onChange={(e) => setPlot({ ...plot, roadWidthFt: Math.max(10, Number(e.target.value) || 0) })}
                      className="w-full rounded-xl border border-[#E6DEC8] bg-[#FAF7F0] px-4 py-2.5 text-sm font-semibold text-[#1C1710]"
                    />
                  </label>
                  <label className="block space-y-1.5 sm:col-span-2 lg:col-span-3">
                    <span className="font-semibold uppercase tracking-wider text-[#6B5E48]">
                      Plot Location / City (Optional)
                    </span>
                    <input
                      type="text"
                      value={plot.city}
                      onChange={(e) => setPlot({ ...plot, city: e.target.value })}
                      placeholder="e.g., Kokapet, Hyderabad"
                      className="w-full rounded-xl border border-[#E6DEC8] bg-[#FAF7F0] px-4 py-2.5 text-sm font-semibold text-[#1C1710]"
                    />
                  </label>
                </div>
              ) : (
                <div className="grid gap-5 sm:grid-cols-3 text-xs">
                  <label className="block space-y-1.5">
                    <span className="font-semibold uppercase tracking-wider text-[#6B5E48]">
                      Target Plot Size (Sq. Yards)
                    </span>
                    <input
                      type="number"
                      min={60}
                      value={Math.round(plotMetrics.areaSqYd)}
                      onChange={(e) => {
                        const sqYd = Math.max(60, Number(e.target.value) || 200);
                        const sqFt = sqYd * 9;
                        const w = Math.round(Math.sqrt(sqFt * 0.8));
                        const l = Math.round(sqFt / w);
                        setPlot({ ...plot, measurementUnit: 'Feet', plotWidth: w, plotLength: l });
                      }}
                      className="w-full rounded-xl border border-[#E6DEC8] bg-[#FAF7F0] px-4 py-2.5 text-sm font-semibold text-[#1C1710]"
                    />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="font-semibold uppercase tracking-wider text-[#6B5E48]">
                      Estimated Plot Purchase Price (INR)
                    </span>
                    <input
                      type="number"
                      min={0}
                      step={100000}
                      value={plot.plotPurchasePrice || ''}
                      onChange={(e) =>
                        setPlot({ ...plot, plotPurchasePrice: Math.max(0, Number(e.target.value) || 0) })
                      }
                      placeholder="0"
                      className="w-full rounded-xl border border-[#E6DEC8] bg-[#FAF7F0] px-4 py-2.5 text-sm font-semibold text-[#1C1710]"
                    />
                  </label>
                  <label className="block space-y-1.5">
                    <span className="font-semibold uppercase tracking-wider text-[#6B5E48]">
                      Preferred City / Locality
                    </span>
                    <input
                      type="text"
                      value={plot.city}
                      onChange={(e) => setPlot({ ...plot, city: e.target.value })}
                      placeholder="e.g., Hyderabad"
                      className="w-full rounded-xl border border-[#E6DEC8] bg-[#FAF7F0] px-4 py-2.5 text-sm font-semibold text-[#1C1710]"
                    />
                  </label>
                </div>
              )}
            </div>
          )}

          {/* ==============================================================
              STEP 2: ENTER CONSTRUCTION REQUIREMENTS (MINIMAL)
             ============================================================== */}
          {activeTab === 'requirements' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-bold text-[#1C1710]">2. Enter Construction Requirements</h2>
                <p className="mt-1 text-sm text-[#6B5E48]">
                  Select floors, BHK configuration, and key build preferences for your {plotMetrics.areaSqFt.toLocaleString('en-IN')} sq.ft plot (Budget: {formatInr(userBudget)}).
                </p>
              </div>

              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 text-xs">
                <label className="block space-y-1.5">
                  <span className="font-semibold uppercase tracking-wider text-[#6B5E48]">
                    Number of Floors *
                  </span>
                  <select
                    value={req.floors}
                    onChange={(e) => setReq({ ...req, floors: Number(e.target.value) })}
                    className="w-full rounded-xl border border-[#E6DEC8] bg-[#FAF7F0] px-4 py-2.5 text-sm font-semibold text-[#1C1710]"
                  >
                    {[1, 2, 3, 4, 5].map((f) => (
                      <option key={f} value={f}>
                        {f} {f === 1 ? 'Floor (G)' : `Floors (G+${f - 1})`}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="font-semibold uppercase tracking-wider text-[#6B5E48]">
                    Bedrooms (BHK) *
                  </span>
                  <select
                    value={req.bedrooms}
                    onChange={(e) => setReq({ ...req, bedrooms: Number(e.target.value) })}
                    className="w-full rounded-xl border border-[#E6DEC8] bg-[#FAF7F0] px-4 py-2.5 text-sm font-semibold text-[#1C1710]"
                  >
                    {[1, 2, 3, 4, 5, 6].map((b) => (
                      <option key={b} value={b}>
                        {b} BHK ({b} Bedroom{b > 1 ? 's' : ''})
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="font-semibold uppercase tracking-wider text-[#6B5E48]">
                    Bathrooms
                  </span>
                  <select
                    value={req.bathrooms}
                    onChange={(e) => setReq({ ...req, bathrooms: Number(e.target.value) })}
                    className="w-full rounded-xl border border-[#E6DEC8] bg-[#FAF7F0] px-4 py-2.5 text-sm font-semibold text-[#1C1710]"
                  >
                    {[1, 2, 3, 4, 5, 6].map((bt) => (
                      <option key={bt} value={bt}>{bt} Bathroom(s)</option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="font-semibold uppercase tracking-wider text-[#6B5E48]">
                    Building Type
                  </span>
                  <select
                    value={req.buildingType}
                    onChange={(e) => setReq({ ...req, buildingType: e.target.value as EstimationBuildingType })}
                    className="w-full rounded-xl border border-[#E6DEC8] bg-[#FAF7F0] px-4 py-2.5 text-sm font-semibold text-[#1C1710]"
                  >
                    {(['Independent House', 'Villa', 'Apartment', 'Commercial Building'] as const).map((bt) => (
                      <option key={bt} value={bt}>{bt}</option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="font-semibold uppercase tracking-wider text-[#6B5E48]">
                    Construction Quality
                  </span>
                  <select
                    value={req.constructionQuality}
                    onChange={(e) => setReq({ ...req, constructionQuality: e.target.value as ConstructionQuality })}
                    className="w-full rounded-xl border border-[#E6DEC8] bg-[#FAF7F0] px-4 py-2.5 text-sm font-semibold text-[#1C1710]"
                  >
                    {(['Basic', 'Standard', 'Premium', 'Luxury'] as const).map((q) => (
                      <option key={q} value={q}>{q}</option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1.5">
                  <span className="font-semibold uppercase tracking-wider text-[#6B5E48]">
                    Car Parking &amp; Facing
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={req.carParkingSpaces}
                      onChange={(e) => setReq({ ...req, carParkingSpaces: Number(e.target.value) })}
                      className="rounded-xl border border-[#E6DEC8] bg-[#FAF7F0] px-3 py-2.5 text-xs font-semibold text-[#1C1710]"
                    >
                      <option value={0}>No Car Parking</option>
                      <option value={1}>1 Car Parking</option>
                      <option value={2}>2 Car Parking</option>
                    </select>
                    <select
                      value={plot.roadFacing}
                      onChange={(e) => setPlot({ ...plot, roadFacing: e.target.value as RoadFacingDirection })}
                      className="rounded-xl border border-[#E6DEC8] bg-[#FAF7F0] px-3 py-2.5 text-xs font-semibold text-[#1C1710]"
                    >
                      {(['East', 'North', 'West', 'South'] as const).map((d) => (
                        <option key={d} value={d}>{d} Facing</option>
                      ))}
                    </select>
                  </div>
                </label>
              </div>
            </div>
          )}

          {/* ==============================================================
              STEP 3: PLOT AND BUILDING FEASIBILITY
             ============================================================== */}
          {activeTab === 'feasibility' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-bold text-[#1C1710]">3. Plot and Building Feasibility</h2>
                <p className="mt-1 text-sm text-[#6B5E48]">{feasibility.regulatoryNotice}</p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 text-xs">
                <div className="rounded-xl border border-[#E6DEC8] bg-[#FBF7EC] p-4">
                  <span className="text-[#6B5E48]">Plot Area</span>
                  <p className="mt-1 text-lg font-bold text-[#1C1710]">
                    {feasibility.plotAreaSqFt.toLocaleString('en-IN')} sq.ft
                  </p>
                  <span className="text-[11px] text-[#6B5E48]">
                    {feasibility.widthFt} × {feasibility.lengthFt} ft ({feasibility.plotAreaSqYd} sq.yd)
                  </span>
                </div>
                <div className="rounded-xl border border-[#E6DEC8] bg-[#FBF7EC] p-4">
                  <span className="text-[#6B5E48]">Buildable Footprint</span>
                  <p className="mt-1 text-lg font-bold text-[#1C1710]">
                    {feasibility.buildableFootprintSqFt.toLocaleString('en-IN')} sq.ft
                  </p>
                  <span className="text-[11px] text-[#6B5E48]">
                    Ground Coverage: {feasibility.groundCoveragePct}%
                  </span>
                </div>
                <div className="rounded-xl border border-[#E6DEC8] bg-[#FBF7EC] p-4">
                  <span className="text-[#6B5E48]">Total Built-Up Area ({req.floors} Floors)</span>
                  <p className="mt-1 text-lg font-bold text-[#926C15]">
                    {feasibility.totalBuiltUpSqFt.toLocaleString('en-IN')} sq.ft
                  </p>
                  <span className="text-[11px] text-[#6B5E48]">
                    FAR: {feasibility.farUtilization} · Open Space: {feasibility.openSpaceSqFt.toLocaleString('en-IN')} sq.ft
                  </span>
                </div>
                <div className="rounded-xl border border-[#E6DEC8] bg-[#FBF7EC] p-4">
                  <span className="text-[#6B5E48]">Road &amp; Parking Feasibility</span>
                  <p className="mt-1 text-sm font-bold text-[#1C1710]">{feasibility.roadAccessStatus}</p>
                  <span className="text-[11px] text-[#6B5E48]">{feasibility.parkingFeasibility}</span>
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2 text-xs">
                <div className="rounded-2xl border border-[#E6DEC8] p-4 space-y-2">
                  <h3 className="font-bold text-[#1C1710]">Estimated Setbacks</h3>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="rounded-lg bg-[#FBF8F1] p-2.5">Front: <strong>{feasibility.frontSetbackFt} ft</strong></div>
                    <div className="rounded-lg bg-[#FBF8F1] p-2.5">Rear: <strong>{feasibility.rearSetbackFt} ft</strong></div>
                    <div className="rounded-lg bg-[#FBF8F1] p-2.5">Left: <strong>{feasibility.leftSetbackFt} ft</strong></div>
                    <div className="rounded-lg bg-[#FBF8F1] p-2.5">Right: <strong>{feasibility.rightSetbackFt} ft</strong></div>
                  </div>
                </div>
                <div className="rounded-2xl border border-[#E6DEC8] p-4 space-y-1.5">
                  <h3 className="font-bold text-[#1C1710]">Key Observations</h3>
                  {feasibility.constraints.map((c) => (
                    <p key={c} className="text-amber-800">• {c}</p>
                  ))}
                  {feasibility.recommendations.map((r) => (
                    <p key={r} className="text-emerald-800">• {r}</p>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ==============================================================
              STEP 4: CONSTRUCTION ESTIMATION (BUDGET CHECK + FULL SPLIT)
             ============================================================== */}
          {activeTab === 'estimation' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-[#1C1710]">4. Construction Estimation &amp; Cost Split</h2>
                  <p className="mt-1 text-sm text-[#6B5E48]">
                    Detailed breakdown for {req.floors} floor(s), {req.bedrooms} BHK, {req.constructionQuality} quality ({ratesLoaded ? 'admin-configured rates' : 'configured rates'}).
                  </p>
                </div>
                <div className="rounded-xl bg-[#926C15] px-4 py-2.5 text-right text-white">
                  <span className="block text-[10px] uppercase">Estimated Construction Cost</span>
                  <strong className="text-lg">{formatInr(estimation.totals.baseConstructionTotal)}</strong>
                </div>
              </div>

              {/* Budget vs Requirement Check */}
              <div
                className={`rounded-2xl border p-4 text-xs ${
                  constructionBudgetDiff >= 0
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : 'border-red-200 bg-red-50 text-red-900'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <strong className="text-sm">
                      {constructionBudgetDiff >= 0
                        ? `Your Budget (${formatInr(userBudget)}) Supports These Requirements`
                        : `Budget Shortfall: Extra ${formatInr(Math.abs(constructionBudgetDiff))} Required`}
                    </strong>
                    <p className="mt-0.5">
                      {constructionBudgetDiff >= 0
                        ? `Remaining balance after base construction${!plot.hasPlot && landCostIfNeeded > 0 ? ' & plot purchase' : ''}: ${formatInr(constructionBudgetDiff)}.`
                        : `Your entered budget (${formatInr(userBudget)}) is below the estimated ${!plot.hasPlot && landCostIfNeeded > 0 ? 'land + ' : ''}construction cost (${formatInr(landCostIfNeeded + estimation.totals.baseConstructionTotal)}).`}
                    </p>
                  </div>
                </div>
              </div>

              {/* High-Level Cost Split Cards */}
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 text-xs">
                {[
                  { label: 'Total Material Cost', val: estimation.totals.materialCost },
                  { label: 'Total Labour Cost', val: estimation.totals.labourCost },
                  { label: 'Site Prep & Foundation', val: estimation.totals.sitePrepCost + estimation.totals.foundationCost },
                  { label: 'Civil & Structural Work', val: estimation.totals.civilStructuralCost },
                  { label: 'Roofing & Waterproofing', val: estimation.totals.roofingWaterproofingCost },
                  { label: 'Finishing & Flooring', val: estimation.totals.finishingFlooringCost },
                  { label: 'Electrical & Plumbing', val: estimation.totals.electricalPlumbingCost },
                  { label: 'Interior & External Work', val: estimation.totals.interiorFixturesCost + estimation.totals.externalDevelopmentCost },
                ].map((c) => (
                  <div key={c.label} className="rounded-xl border border-[#E6DEC8] bg-[#FBF8F1] p-3.5">
                    <span className="text-[11px] text-[#6B5E48]">{c.label}</span>
                    <div className="mt-1 text-base font-bold text-[#1C1710]">{formatInr(c.val)}</div>
                  </div>
                ))}
              </div>

              {/* Detailed Item-Wise Split Table */}
              <div className="overflow-x-auto rounded-2xl border border-[#E6DEC8]">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E6DEC8] bg-[#F5EFE0] text-[11px] uppercase text-[#5C4A26]">
                    <tr>
                      <th className="p-3">Stage</th>
                      <th className="p-3">Item</th>
                      <th className="p-3 text-right">Qty</th>
                      <th className="p-3">Unit</th>
                      <th className="p-3 text-right">Material Cost</th>
                      <th className="p-3 text-right">Labour Cost</th>
                      <th className="p-3 text-right">Total Cost</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#F0EAE0]">
                    {estimation.items.map((it) => (
                      <tr key={it.id} className="hover:bg-[#FBF8F1]">
                        <td className="p-3 font-semibold text-[#926C15]">{it.stage}</td>
                        <td className="p-3 font-medium text-[#1C1710]">{it.name}</td>
                        <td className="p-3 text-right">{it.quantity.toLocaleString('en-IN')}</td>
                        <td className="p-3">{it.unit}</td>
                        <td className="p-3 text-right">{formatInr(it.materialCost)}</td>
                        <td className="p-3 text-right">{formatInr(it.labourCost)}</td>
                        <td className="p-3 text-right font-bold text-[#1C1710]">{formatInr(it.totalCost)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ==============================================================
              STEP 5: ADDITIONAL EXPENSES (MINIMAL, ABOVE USER BUDGET)
             ============================================================== */}
          {activeTab === 'additional' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-xl font-bold text-[#1C1710]">5. Additional Expenses</h2>
                  <p className="mt-1 text-sm text-[#6B5E48]">
                    Essential statutory, utility, and contingency expenses above the base construction estimate.
                  </p>
                </div>
                <div className="rounded-xl bg-[#926C15] px-4 py-2.5 text-right text-white">
                  <span className="block text-[10px] uppercase">Total Additional Expenses</span>
                  <strong className="text-lg">{formatInr(totalAdditionalCost)}</strong>
                </div>
              </div>

              <div className="space-y-2.5 text-xs">
                {additionalItems.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E6DEC8] bg-[#FBF8F1] p-3.5"
                  >
                    <label className="flex items-center gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={item.enabled}
                        onChange={(e) => {
                          const next = additionalItems.map((x) =>
                            x.id === item.id ? { ...x, enabled: e.target.checked } : x
                          );
                          setCustomAdditional(next);
                        }}
                        className="accent-[#926C15]"
                      />
                      <span className="font-bold text-[#1C1710]">{item.name}</span>
                    </label>
                    <input
                      type="number"
                      min={0}
                      step={5000}
                      disabled={!item.enabled}
                      value={item.amount}
                      onChange={(e) => {
                        const next = additionalItems.map((x) =>
                          x.id === item.id ? { ...x, amount: Math.max(0, Number(e.target.value) || 0) } : x
                        );
                        setCustomAdditional(next);
                      }}
                      className="w-40 rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 text-right font-semibold disabled:opacity-50"
                    />
                  </div>
                ))}

                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#926C15]/40 bg-[#FBF7EC] p-4">
                  <div className="font-bold text-[#1C1710]">
                    Contingency Buffer (% of Base Construction)
                  </div>
                  <div className="flex items-center gap-3">
                    <input
                      type="number"
                      min={0}
                      max={25}
                      value={contingencyPct}
                      onChange={(e) => setContingencyPct(Math.max(0, Math.min(25, Number(e.target.value) || 0)))}
                      className="w-20 rounded-xl border border-[#E6DEC8] bg-white px-3 py-2 text-right font-bold"
                    />
                    <span className="font-bold text-[#926C15]">{formatInr(contingencyCost)}</span>
                  </div>
                </div>
              </div>

              {finalBudgetDiff < 0 && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-900">
                  <strong>Extra Required Above Your Budget ({formatInr(userBudget)}):</strong>{' '}
                  Including additional expenses, you need an extra{' '}
                  <strong>{formatInr(Math.abs(finalBudgetDiff))}</strong>.
                </div>
              )}
            </div>
          )}

          {/* ==============================================================
              STEP 6: FINAL ESTIMATION REPORT + PDF + 3D VIEW
             ============================================================== */}
          {activeTab === 'report' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E6DEC8] pb-4">
                <div>
                  <h2 className="text-xl font-bold text-[#1C1710]">6. Final Estimation Report</h2>
                  <p className="mt-1 text-sm text-[#6B5E48]">
                    {plotMetrics.areaSqFt.toLocaleString('en-IN')} sq.ft ({plotMetrics.areaSqYd} sq.yd) · {req.floors} Floor(s) · {req.bedrooms} BHK · {req.constructionQuality} Quality
                  </p>
                </div>
                <div className="rounded-xl bg-[#926C15] px-5 py-3 text-right text-white">
                  <span className="block text-[11px] uppercase tracking-wider opacity-85">
                    Total Estimated Project Cost
                  </span>
                  <strong className="text-2xl font-bold">{formatInr(totalProjectCost)}</strong>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5 text-xs">
                <div className="rounded-xl border border-[#E6DEC8] bg-[#FAF7F0] p-4">
                  <span className="text-[#6B5E48]">Your Entered Budget</span>
                  <p className="mt-1 text-lg font-bold text-[#1C1710]">{formatInr(userBudget)}</p>
                </div>
                <div className="rounded-xl border border-[#E6DEC8] bg-[#FAF7F0] p-4">
                  <span className="text-[#6B5E48]">Base Construction</span>
                  <p className="mt-1 text-lg font-bold text-[#1C1710]">{formatInr(estimation.totals.baseConstructionTotal)}</p>
                </div>
                <div className="rounded-xl border border-[#E6DEC8] bg-[#FAF7F0] p-4">
                  <span className="text-[#6B5E48]">Additional Expenses</span>
                  <p className="mt-1 text-lg font-bold text-[#1C1710]">{formatInr(enabledAdditionalSubtotal)}</p>
                </div>
                <div className="rounded-xl border border-[#E6DEC8] bg-[#FAF7F0] p-4">
                  <span className="text-[#6B5E48]">Contingency ({contingencyPct}%)</span>
                  <p className="mt-1 text-lg font-bold text-[#1C1710]">{formatInr(contingencyCost)}</p>
                </div>
                <div
                  className={`rounded-xl border p-4 ${
                    finalBudgetDiff >= 0
                      ? 'border-emerald-200 bg-emerald-50'
                      : 'border-red-200 bg-red-50'
                  }`}
                >
                  <span className="font-semibold">
                    {finalBudgetDiff >= 0 ? 'Within Budget' : 'Extra Budget Needed'}
                  </span>
                  <p className="mt-1 text-lg font-bold">{formatInr(Math.abs(finalBudgetDiff))}</p>
                  <span className="text-[11px]">
                    {finalBudgetDiff >= 0 ? 'Remaining Balance' : 'Additional Amount Required'}
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="text-sm font-bold text-[#1C1710]">Material Quantities Summary</h3>
                <MaterialLink requirements={estimation.materialSummary} location={plot.city} brief={[req.buildingType,req.floors+' floors',plot.plotLength+' × '+plot.plotWidth+' '+plot.measurementUnit,'Budget INR '+plot.userTotalBudget].join(', ')} />
                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5 text-xs">
                  {estimation.materialSummary.map((mat) => (
                    <div key={mat.name} className="rounded-xl border border-[#E6DEC8] bg-[#FBF8F1] p-3">
                      <div className="font-bold text-[#1C1710]">{mat.name}</div>
                      <div className="mt-0.5 font-semibold text-[#926C15]">
                        {mat.quantity.toLocaleString('en-IN')} {mat.unit}
                      </div>
                      <div className="text-[11px] text-[#6B5E48]">
                        @ ₹{mat.rate.toLocaleString('en-IN')} = {formatInr(mat.totalCost)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <EstimationReportActions
                plot={plot}
                req={req}
                feasibility={feasibility}
                estimation={estimation}
                additionalItems={additionalItems}
                contingencyPct={contingencyPct}
                contingencyCost={contingencyCost}
                totalLandCost={landCostIfNeeded}
                totalAdditionalCost={totalAdditionalCost}
                totalProjectCost={totalProjectCost}
              />
            </div>
          )}

          {/* Wizard Navigation Footer */}
          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[#E6DEC8] pt-5">
            <div>
              {currentIdx > 0 && (
                <button
                  type="button"
                  onClick={() => goToStep(STEP_ORDER[currentIdx - 1])}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#E6DEC8] bg-[#FBF8F1] px-4 py-2.5 text-xs font-semibold text-[#1C1710] hover:border-[#926C15]"
                >
                  <ArrowLeft size={14} /> Previous
                </button>
              )}
            </div>
            <div>
              {currentIdx < STEP_ORDER.length - 1 && (
                <button
                  type="button"
                  onClick={() => goToStep(STEP_ORDER[currentIdx + 1])}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#926C15] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#7A5910]"
                >
                  Next: {ESTIMATION_TABS[currentIdx + 1].label} <ArrowRight size={16} />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
