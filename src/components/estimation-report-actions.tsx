'use client';

import { useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import {
  Building2,
  Camera,
  Download,
  Eye,
  EyeOff,
  Footprints,
  Home,
  Moon,
  Pause,
  Play,
  RotateCw,
  Sparkles,
  Sun,
} from 'lucide-react';
import {
  FACADE_STYLES,
  type ShowcaseCameraPreset,
  type ShowcaseViewMode,
} from './estimation-3d-showcase';
import type {
  AdditionalExpenseItem,
  ConstructionEstimationBreakdown,
  ConstructionRequirementsInput,
  FeasibilityReport,
  PlotInput,
} from '@/lib/estimation-engine';

const Estimation3DShowcase = dynamic(() => import('./estimation-3d-showcase'), {
  ssr: false,
  loading: () => (
    <div className="flex h-[520px] items-center justify-center rounded-2xl border border-[#E6DEC8] bg-[#FAF7F0] text-sm font-medium text-[#6B5E48]">
      Rendering realistic 3D architectural showcase…
    </div>
  ),
});

export function formatInr(amount: number): string {
  if (!Number.isFinite(amount)) return '₹0';
  if (amount >= 10000000) return `₹${(amount / 10000000).toFixed(2)} Cr`;
  if (amount >= 100000) return `₹${(amount / 100000).toFixed(2)} L`;
  return `₹${Math.round(amount).toLocaleString('en-IN')}`;
}

function esc(v: unknown): string {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export default function EstimationReportActions({
  plot,
  req,
  feasibility,
  estimation,
  additionalItems,
  contingencyPct,
  contingencyCost,
  totalLandCost,
  totalAdditionalCost,
  totalProjectCost,
}: {
  plot: PlotInput;
  req: ConstructionRequirementsInput;
  feasibility: FeasibilityReport;
  estimation: ConstructionEstimationBreakdown;
  additionalItems: AdditionalExpenseItem[];
  contingencyPct: number;
  contingencyCost: number;
  totalLandCost: number;
  totalAdditionalCost: number;
  totalProjectCost: number;
}) {
  const [show3D, setShow3D] = useState(false);
  const [viewMode, setViewMode] = useState<ShowcaseViewMode>('exterior');
  const [cameraPreset, setCameraPreset] = useState<ShowcaseCameraPreset>('perspective');
  const [styleIndex, setStyleIndex] = useState<number>(0);
  const [selectedFloor, setSelectedFloor] = useState<number | 'all'>('all');
  const [nightMode, setNightMode] = useState(false);
  const [rotationDeg, setRotationDeg] = useState<number>(0);
  const [resetToken, setResetToken] = useState<number>(0);

  // Walkthrough state
  const [autoWalk, setAutoWalk] = useState(false);
  const [walkPct, setWalkPct] = useState(0);
  const [walkJumpTarget, setWalkJumpTarget] = useState<{ progress: number; token: number } | null>(null);
  const [lookResetToken, setLookResetToken] = useState<number>(0);

  const sceneWrapRef = useRef<HTMLDivElement | null>(null);
  const [savedSnapshotUrl, setSavedSnapshotUrl] = useState<string>('');

  const floors = Math.min(5, Math.max(1, req.floors));
  const activeStyle = FACADE_STYLES[styleIndex % FACADE_STYLES.length];

  const walkStops = useMemo(
    () =>
      floors >= 2
        ? [
            { label: 'Front Gate', pct: 0 },
            { label: 'Living Lounge', pct: 28 },
            { label: 'Dining Hall', pct: 42 },
            { label: 'Modular Kitchen', pct: 54 },
            { label: 'Ground Suite', pct: 68 },
            { label: '1st Floor', pct: 89 },
            { label: 'Sky Balcony', pct: 99 },
          ]
        : [
            { label: 'Front Gate', pct: 0 },
            { label: 'Living Lounge', pct: 32 },
            { label: 'Dining Hall', pct: 48 },
            { label: 'Modular Kitchen', pct: 62 },
            { label: 'Master Suite', pct: 76 },
            { label: 'Garden', pct: 98 },
          ],
    [floors]
  );

  const activeWalkZone =
    floors >= 2
      ? walkPct < 18
        ? 'Courtyard Gate & Entrance'
        : walkPct < 36
          ? 'Foyer & Living Lounge'
          : walkPct < 48
            ? 'Dining Hall'
            : walkPct < 61
              ? 'Modular Kitchen'
              : walkPct < 75
                ? 'Ground Bedroom Suite'
                : walkPct < 86
                  ? 'Oak Staircase Ascent'
                  : walkPct < 95
                    ? '1st Floor Master Suite'
                    : 'Cantilevered Sky Balcony'
      : walkPct < 20
        ? 'Courtyard Gate & Entrance'
        : walkPct < 40
          ? 'Foyer & Living Lounge'
          : walkPct < 55
            ? 'Dining Hall'
            : walkPct < 69
              ? 'Modular Kitchen'
              : walkPct < 84
                ? 'Master Bedroom Suite'
                : 'Landscaped Front Garden';

  function captureCanvasDataUrl(): string {
    const canvas = sceneWrapRef.current?.querySelector('canvas');
    if (canvas) {
      try {
        const dataUrl = canvas.toDataURL('image/png');
        if (dataUrl && dataUrl.startsWith('data:image/png')) {
          setSavedSnapshotUrl(dataUrl);
          return dataUrl;
        }
      } catch {
        // ignore
      }
    }
    return savedSnapshotUrl;
  }

  function handleDownload3DImage() {
    const dataUrl = captureCanvasDataUrl();
    if (!dataUrl) return;
    const link = document.createElement('a');
    const cleanName = (plot.plotName || 'RealHouz-3D-Residence').replace(/[^a-zA-Z0-9_-]/g, '-');
    link.download = `${cleanName}-${activeStyle.id}.png`;
    link.href = dataUrl;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }

  function handleDownloadPdf(include3D = true) {
    const snapshotUrl = include3D ? captureCanvasDataUrl() : '';
    const w = window.open('', '_blank', 'width=1024,height=768');
    if (!w) return;

    const enabledExpenses = additionalItems.filter((a) => a.enabled);
    const renderBlock = snapshotUrl
      ? `<h2>3D Architectural Visualization (${esc(activeStyle.name)})</h2>
         <div style="border:1px solid #E6DEC8; border-radius:10px; overflow:hidden; margin-top:8px; text-align:center; background:#FBF8F1; padding:8px;">
           <img src="${snapshotUrl}" alt="RealHouz 3D Building Concept" style="max-width:100%; max-height:360px; border-radius:6px; object-fit:contain;" />
           <div style="font-size:10px; color:#6B5E48; margin-top:6px;">
             ${feasibility.widthFt} × ${feasibility.lengthFt} ft Plot · ${req.floors} Floor(s) · ${req.bedrooms} BHK · ${esc(activeStyle.name)}
           </div>
         </div>`
      : '';

    const html = `<!doctype html>
<html>
<head>
  <meta charset="utf-8" />
  <title>RealHouz Construction Estimation Report - ${esc(plot.plotName || 'Project')}</title>
  <style>
    body { font-family: 'Segoe UI', Arial, sans-serif; color: #1C1710; margin: 28px; font-size: 12px; line-height: 1.5; }
    .header { border-bottom: 3px solid #926C15; padding-bottom: 12px; margin-bottom: 18px; display: flex; justify-content: space-between; align-items: flex-end; }
    .brand { font-size: 22px; font-weight: 800; color: #1C1710; }
    .brand span { color: #926C15; }
    .sub { font-size: 11px; color: #6B5E48; }
    h2 { font-size: 14px; color: #926C15; border-bottom: 1px solid #E6DEC8; padding-bottom: 4px; margin-top: 20px; }
    .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-top: 8px; }
    .card { border: 1px solid #E6DEC8; background: #FBF8F1; border-radius: 8px; padding: 10px; }
    .card .lbl { font-size: 10px; color: #6B5E48; text-transform: uppercase; }
    .card .val { font-size: 14px; font-weight: 700; margin-top: 2px; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 11px; }
    th, td { border: 1px solid #E6DEC8; padding: 6px 8px; text-align: left; }
    th { background: #F5EFE0; color: #5C4A26; font-weight: 700; }
    .right { text-align: right; }
    .notice { margin-top: 18px; padding: 10px 12px; background: #FBF7EC; border-left: 3px solid #926C15; font-size: 11px; color: #4F4535; }
    @media print { body { margin: 14px; } }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <div class="brand">Real<span>Houz</span></div>
      <div class="sub">Smart Construction Estimation &amp; Feasibility Report · ${new Date().toLocaleDateString('en-IN')}</div>
    </div>
    <div style="text-align:right">
      <strong>${esc(plot.plotName || 'Custom Residential Project')}</strong><br/>
      <span class="sub">${esc([plot.plotLocation, plot.city, plot.state].filter(Boolean).join(', '))}</span>
    </div>
  </div>

  <h2>1. Project &amp; Plot Overview</h2>
  <div class="grid">
    <div class="card"><div class="lbl">Plot Dimensions</div><div class="val">${feasibility.widthFt} × ${feasibility.lengthFt} ft</div></div>
    <div class="card"><div class="lbl">Total Plot Area</div><div class="val">${feasibility.plotAreaSqFt.toLocaleString('en-IN')} sq.ft (${feasibility.plotAreaSqYd} sq.yd)</div></div>
    <div class="card"><div class="lbl">Configuration</div><div class="val">${esc(req.buildingType)} · ${req.floors} Floor(s) · ${req.bedrooms} BHK</div></div>
    <div class="card"><div class="lbl">Buildable Footprint</div><div class="val">${feasibility.buildableFootprintSqFt.toLocaleString('en-IN')} sq.ft</div></div>
    <div class="card"><div class="lbl">Total Built-Up Area</div><div class="val">${feasibility.totalBuiltUpSqFt.toLocaleString('en-IN')} sq.ft</div></div>
    <div class="card"><div class="lbl">Specification &amp; Facing</div><div class="val">${esc(req.constructionQuality)} · ${esc(plot.roadFacing)} Facing</div></div>
  </div>

  ${renderBlock}

  <h2>2. Feasibility &amp; Setback Summary</h2>
  <p><strong>Regulatory Note:</strong> ${esc(feasibility.regulatoryNotice)}</p>
  <p>Front Setback: ${feasibility.frontSetbackFt} ft | Rear: ${feasibility.rearSetbackFt} ft | Left: ${feasibility.leftSetbackFt} ft | Right: ${feasibility.rightSetbackFt} ft | Ground Coverage: ${feasibility.groundCoveragePct}% | FAR/FSI: ${feasibility.farUtilization}</p>

  <h2>3. Construction Cost Breakdown</h2>
  <table>
    <thead><tr><th>Stage</th><th>Item</th><th class="right">Qty</th><th>Unit</th><th class="right">Material</th><th class="right">Labour</th><th class="right">Total</th></tr></thead>
    <tbody>
      ${estimation.items
        .map(
          (it) =>
            `<tr><td>${esc(it.stage)}</td><td>${esc(it.name)}</td><td class="right">${it.quantity.toLocaleString('en-IN')}</td><td>${esc(it.unit)}</td><td class="right">${formatInr(it.materialCost)}</td><td class="right">${formatInr(it.labourCost)}</td><td class="right"><strong>${formatInr(it.totalCost)}</strong></td></tr>`
        )
        .join('')}
    </tbody>
  </table>

  <h2>4. Material Quantity Summary</h2>
  <table>
    <thead><tr><th>Material</th><th class="right">Estimated Quantity</th><th>Unit</th><th class="right">Unit Rate</th><th class="right">Estimated Cost</th></tr></thead>
    <tbody>
      ${estimation.materialSummary
        .map(
          (m) =>
            `<tr><td>${esc(m.name)}</td><td class="right">${m.quantity.toLocaleString('en-IN')}</td><td>${esc(m.unit)}</td><td class="right">₹${m.rate.toLocaleString('en-IN')}</td><td class="right">${formatInr(m.totalCost)}</td></tr>`
        )
        .join('')}
    </tbody>
  </table>

  <h2>5. Additional Expenses &amp; Contingency</h2>
  <table>
    <thead><tr><th>Category</th><th>Item</th><th class="right">Amount</th></tr></thead>
    <tbody>
      ${enabledExpenses
        .map((e) => `<tr><td>${esc(e.group)}</td><td>${esc(e.name)}</td><td class="right">${formatInr(e.amount)}</td></tr>`)
        .join('')}
      <tr><td>Contingency</td><td>Contingency Reserve (${contingencyPct}% of Base Construction)</td><td class="right">${formatInr(contingencyCost)}</td></tr>
    </tbody>
  </table>

  <h2>6. Final Budget Summary</h2>
  <div class="grid">
    <div class="card"><div class="lbl">Your Entered Budget</div><div class="val">${formatInr(plot.userTotalBudget || 0)}</div></div>
    <div class="card"><div class="lbl">Base Construction Total</div><div class="val">${formatInr(estimation.totals.baseConstructionTotal)}</div></div>
    <div class="card"><div class="lbl">Additional Expenses (incl. Contingency)</div><div class="val">${formatInr(totalAdditionalCost)}</div></div>
  </div>
  ${totalLandCost > 0 ? `<div class="card" style="margin-top:8px;"><div class="lbl">Estimated Land Purchase Cost</div><div class="val">${formatInr(totalLandCost)}</div></div>` : ''}
  <div class="card" style="margin-top:10px; border-color:#926C15;">
    <div class="lbl">Overall Estimated Project Cost</div>
    <div class="val" style="font-size:18px; color:#926C15;">${formatInr(totalProjectCost)}</div>
  </div>

  <div class="notice">
    <strong>Disclaimer &amp; Assumptions:</strong> Rates and quantities reflect realistic local Telangana residential construction benchmarks and configured admin rates. Final structural drawings, soil bearing capacity, setbacks, and municipal approvals must be verified by a licensed structural engineer and local planning authority prior to construction.
  </div>
</body>
</html>`;

    w.document.open();
    w.document.write(html);
    w.document.close();
    w.focus();
    setTimeout(() => w.print(), 300);
  }

  return (
    <div className="space-y-6">
      {/* PDF Download Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E6DEC8] bg-[#FBF8F1] p-4">
        <div>
          <strong className="text-sm text-[#1C1710]">Download Branded Estimation Report</strong>
          <p className="text-xs text-[#6B5E48]">
            Export a complete PDF with plot feasibility, realistic cost split, material quantities, and final budget{show3D || savedSnapshotUrl ? ' (includes your 3D View snapshot)' : ''}.
          </p>
        </div>
        <button
          type="button"
          onClick={() => handleDownloadPdf(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-[#1C1710] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#3A3022]"
        >
          <Download size={14} /> Download PDF Report
        </button>
      </div>

      {/* 3D VIEW – "WANNA SEE?" INLINE REALISTIC ARCHITECTURAL PAVILION */}
      <div className="rounded-2xl border-2 border-[#926C15]/40 bg-gradient-to-br from-[#FBF7EC] via-white to-[#F5EFE0] p-6 shadow-sm space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-[#926C15]/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#926C15]">
              <Sparkles size={12} /> Realistic 3D Architectural Visualization
            </span>
            <h3 className="mt-2 text-xl font-bold text-[#1C1710]">
              Wanna See Your Dream Building Come to Life?
            </h3>
            <p className="mt-1 text-xs text-[#6B5E48]">
              Explore an asymmetric cantilevered pavilion villa tailored to your {feasibility.widthFt} × {feasibility.lengthFt} ft plot, {floors} floor(s), and {req.bedrooms} BHK configuration — with 6 facade redesigns, clear 3D Dollhouse Interiors, and First-Person Walkthrough.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {show3D && (
              <>
                <button
                  type="button"
                  onClick={handleDownload3DImage}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#926C15] bg-white px-4 py-2.5 text-xs font-bold text-[#926C15] shadow-xs transition hover:bg-[#FBF7EC]"
                >
                  <Camera size={14} /> Download 3D View (PNG)
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadPdf(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#1C1710] px-4 py-2.5 text-xs font-bold text-white shadow-xs transition hover:bg-[#3A3022]"
                >
                  <Download size={14} /> Download Report + 3D View
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => setShow3D((prev) => !prev)}
              className="inline-flex items-center gap-2 rounded-xl bg-[#926C15] px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-[#76550F]"
            >
              {show3D ? <EyeOff size={16} /> : <Eye size={16} />}
              {show3D ? 'Hide 3D View' : 'Explore 3D View'}
            </button>
          </div>
        </div>

        {/* INLINE REALISTIC 3D VIEWER */}
        {show3D && (
          <div className="space-y-3 pt-1">
            {/* Primary Mode Bar: Exterior 3D | Interior Dollhouse | Walkthrough + Floor & Camera Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E6DEC8] bg-white p-2.5 text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setAutoWalk(false);
                    setViewMode('exterior');
                    setSelectedFloor('all');
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-bold transition ${
                    viewMode === 'exterior'
                      ? 'bg-[#926C15] text-white shadow-xs'
                      : 'bg-[#FAF7F0] text-[#1C1710] hover:bg-[#E6DEC8]/60'
                  }`}
                >
                  <Building2 size={13} /> Exterior 3D
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setAutoWalk(false);
                    setViewMode('interior');
                    if (floors >= 2 && selectedFloor === 'all') {
                      setSelectedFloor(0);
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-bold transition ${
                    viewMode === 'interior'
                      ? 'bg-[#926C15] text-white shadow-xs'
                      : 'bg-[#FAF7F0] text-[#1C1710] hover:bg-[#E6DEC8]/60'
                  }`}
                >
                  <Home size={13} /> Interior Rooms (3D Dollhouse)
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setViewMode('walkthrough');
                    setSelectedFloor('all');
                    setAutoWalk(true);
                    setWalkJumpTarget((cur) => ({ progress: 0.02, token: (cur?.token ?? 0) + 1 }));
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-bold transition ${
                    viewMode === 'walkthrough'
                      ? 'bg-[#926C15] text-white shadow-xs'
                      : 'bg-[#FAF7F0] text-[#1C1710] hover:bg-[#E6DEC8]/60'
                  }`}
                >
                  <Footprints size={13} /> 1st-Person Walkthrough
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                {viewMode === 'interior' && (
                  <select
                    aria-label="Inspect floor interior"
                    value={String(selectedFloor)}
                    onChange={(e) => {
                      const val = e.target.value === 'all' ? 'all' : Number(e.target.value);
                      setSelectedFloor(val);
                    }}
                    className="h-8 rounded-lg border border-[#926C15] bg-[#FBF7EC] px-2.5 font-bold text-[#1C1710]"
                  >
                    {Array.from({ length: floors }, (_, i) => (
                      <option key={i} value={i}>
                        {i === 0 ? 'Ground Floor Rooms' : `Floor ${i} Rooms`}
                      </option>
                    ))}
                    <option value="all">All Floors Stacked</option>
                  </select>
                )}

                {viewMode === 'exterior' &&
                  (['perspective', 'front', 'left', 'right', 'top'] as ShowcaseCameraPreset[]).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setCameraPreset(p)}
                      className={`rounded-md px-2.5 py-1 font-semibold capitalize transition ${
                        cameraPreset === p
                          ? 'bg-[#1C1710] text-white'
                          : 'bg-[#FAF7F0] text-[#1C1710] hover:bg-[#E6DEC8]/60'
                      }`}
                    >
                      {p}
                    </button>
                  ))}

                <button
                  type="button"
                  onClick={() => setNightMode((n) => !n)}
                  className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-semibold transition ${
                    nightMode
                      ? 'bg-[#1C1710] text-white'
                      : 'border border-[#E6DEC8] bg-white text-[#1C1710] hover:border-[#926C15]'
                  }`}
                >
                  {nightMode ? <Moon size={12} /> : <Sun size={12} />}
                  {nightMode ? 'Night' : 'Day'}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setAutoWalk(false);
                    setViewMode('exterior');
                    setCameraPreset('perspective');
                    setSelectedFloor('all');
                    setRotationDeg(0);
                    setResetToken((t) => t + 1);
                  }}
                  className="rounded-md border border-[#E6DEC8] bg-white px-2.5 py-1 font-semibold text-[#6B5E48] hover:text-[#926C15]"
                >
                  Reset
                </button>
              </div>
            </div>

            {/* Facade Redesign Selector Bar — 6 Distinct Architectural Facades */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E6DEC8] bg-[#FAF7F0] px-3 py-2 text-[11px]">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-bold text-[#6B5E48]">Facade Style:</span>
                {FACADE_STYLES.map((st, idx) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => setStyleIndex(idx)}
                    className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                      styleIndex % FACADE_STYLES.length === idx
                        ? 'bg-[#926C15] text-white shadow-xs'
                        : 'border border-[#E6DEC8] bg-white text-[#4F4535] hover:border-[#926C15]'
                    }`}
                  >
                    {st.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Realistic WebGL 3D Viewport */}
            <div
              ref={sceneWrapRef}
              className="relative h-[540px] w-full overflow-hidden rounded-2xl border border-[#E6DEC8] bg-[#DAE5EC] shadow-inner"
              onWheelCapture={() => {
                if (viewMode === 'walkthrough' && autoWalk) setAutoWalk(false);
              }}
            >
              <Estimation3DShowcase
                plot={plot}
                req={req}
                feasibility={feasibility}
                styleIndex={styleIndex}
                viewMode={viewMode}
                cameraPreset={cameraPreset}
                selectedFloor={selectedFloor}
                nightMode={nightMode}
                rotationDeg={rotationDeg}
                autoWalk={autoWalk}
                walkJumpTarget={walkJumpTarget}
                lookResetToken={lookResetToken}
                onWalkProgress={setWalkPct}
                onReachEnd={() => setAutoWalk(false)}
                resetToken={resetToken}
              />

              {/* Top-Right Floating Controls: Rotate 90°, Redesign Facade, Interior Toggle */}
              <div className="pointer-events-auto absolute right-3 top-3 z-10 flex flex-wrap items-center justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => setRotationDeg((r) => (r + 90) % 360)}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#E6DEC8] bg-white/95 px-2.5 py-1.5 text-[11px] font-bold text-[#1C1710] shadow-sm backdrop-blur-sm transition hover:border-[#926C15] hover:text-[#926C15]"
                >
                  <RotateCw size={12} className="text-[#926C15]" />
                  <span>Rotate 90°</span>
                </button>

                <button
                  type="button"
                  onClick={() => setStyleIndex((i) => (i + 1) % FACADE_STYLES.length)}
                  className="inline-flex items-center gap-1 rounded-xl border border-[#926C15]/50 bg-white/95 px-3 py-1.5 text-[11px] font-bold text-[#926C15] shadow-sm backdrop-blur-sm transition hover:bg-[#926C15] hover:text-white"
                >
                  <Sparkles size={12} />
                  <span>
                    Redesign Facade ({(styleIndex % FACADE_STYLES.length) + 1}/{FACADE_STYLES.length})
                  </span>
                </button>
              </div>

              {/* Bottom-Left Active Architecture Badge */}
              {viewMode !== 'walkthrough' && (
                <div className="pointer-events-none absolute bottom-3 left-3 z-10 max-w-md rounded-xl border border-[#E6DEC8] bg-white/92 px-3.5 py-2 text-[11px] shadow-sm backdrop-blur-sm">
                  <div className="font-bold text-[#926C15]">
                    {activeStyle.name} · {feasibility.widthFt} × {feasibility.lengthFt} ft · {floors} Floor(s) · {req.bedrooms} BHK
                  </div>
                  <div className="text-[#6B5E48]">
                    {viewMode === 'interior'
                      ? '3D Dollhouse Interior: Drag to rotate, scroll to zoom into rooms, or switch floors above.'
                      : activeStyle.subtitle}
                  </div>
                </div>
              )}

              {/* Bottom Walkthrough Navigation HUD */}
              {viewMode === 'walkthrough' && (
                <div className="pointer-events-auto absolute inset-x-3 bottom-3 z-10 mx-auto max-w-3xl rounded-xl border border-[#E6DEC8] bg-white/95 px-3.5 py-2.5 shadow-md backdrop-blur-md">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#926C15] px-2.5 py-0.5 text-[10px] font-bold text-white">
                        <Footprints size={10} /> {activeWalkZone}
                      </span>
                      <span className="hidden font-medium text-[#6B5E48] md:inline">
                        Scroll or W/S to walk · Drag or A/D to look 360°
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1">
                      {walkStops.map((stop) => {
                        const isActiveStop = Math.abs(walkPct - stop.pct) <= 8;
                        return (
                          <button
                            key={stop.label}
                            type="button"
                            onClick={() => {
                              setAutoWalk(false);
                              setWalkJumpTarget((prev) => ({
                                progress: stop.pct / 100,
                                token: (prev?.token ?? 0) + 1,
                              }));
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
                        onClick={() => setLookResetToken((t) => t + 1)}
                        title="Re-center look direction"
                        className="rounded-md border border-[#E6DEC8] bg-[#FAF7F0] px-2 py-0.5 text-[10px] font-semibold text-[#4F4535] hover:border-[#926C15]"
                      >
                        Center Look
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (!autoWalk && walkPct >= 98) {
                            setWalkJumpTarget((prev) => ({
                              progress: 0,
                              token: (prev?.token ?? 0) + 1,
                            }));
                            setAutoWalk(true);
                          } else {
                            setAutoWalk((a) => !a);
                          }
                        }}
                        className={`inline-flex items-center gap-1 rounded-md px-2.5 py-0.5 text-[10px] font-bold transition ${
                          autoWalk
                            ? 'bg-[#926C15] text-white'
                            : 'border border-[#926C15] bg-white text-[#926C15] hover:bg-[#926C15] hover:text-white'
                        }`}
                      >
                        {autoWalk ? <Pause size={10} /> : <Play size={10} />}
                        {autoWalk ? 'Pause' : walkPct >= 98 ? 'Replay' : 'Auto Tour'}
                      </button>
                      <span className="w-8 text-right font-mono text-[10px] font-bold text-[#926C15]">
                        {walkPct}%
                      </span>
                    </div>
                  </div>
                  <div className="mt-1.5 flex items-center gap-2">
                    <input
                      type="range"
                      min={0}
                      max={100}
                      value={walkPct}
                      aria-label="Walkthrough tour timeline scrubber"
                      onChange={(e) => {
                        const pct = Number(e.target.value);
                        setAutoWalk(false);
                        setWalkJumpTarget((prev) => ({
                          progress: pct / 100,
                          token: (prev?.token ?? 0) + 1,
                        }));
                      }}
                      className="h-1.5 w-full cursor-pointer accent-[#926C15]"
                    />
                  </div>
                </div>
              )}
            </div>

            <div className="rounded-xl border border-[#E6DEC8] bg-white/80 p-3 text-xs text-[#4F4535]">
              <strong>Conceptual Visualization Notice:</strong> Custom asymmetric pavilion architecture rendered from your entered plot dimensions, floor count, and BHK configuration. Switch to <strong>Interior Rooms (3D Dollhouse)</strong> to clearly inspect each floor&rsquo;s furnished rooms, click <strong>Redesign Facade</strong> to cycle through 6 distinct architectural facades, and use <strong>Download 3D View (PNG)</strong> or <strong>Download Report + 3D View</strong> to save your chosen design.
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
