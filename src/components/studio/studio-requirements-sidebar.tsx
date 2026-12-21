'use client';

import {
  Bath,
  BedDouble,
  Bookmark,
  Box,
  Building2,
  ChefHat,
  ChevronDown,
  Compass,
  DollarSign,
  Hammer,
  Layers,
  Leaf,
  MapPin,
  Paintbrush,
  Palette,
  Plus,
  RotateCcw,
  Search,
  Sliders,
  Sparkles,
  Trash2,
  Trees,
  Wand2,
} from 'lucide-react';
import { useState } from 'react';
import {
  calculate,
  concepts,
  type Design,
  type Feasibility,
  type Site,
  sampleSite,
} from '@/lib/engine';
import {
  ARCHITECTURAL_STYLE_PRESETS,
  computePlotAndUsableMetrics,
  createDefaultRooms,
  createInitialStudioConfig,
  ROOM_DEFAULT_SIZES,
  type ArchitecturalStyle,
  type BuildingType,
  type ConstructionBudgetReport,
  type ConstructionQuality,
  type KitchenLayout,
  type RoomCategory,
  type StudioConfig,
} from '@/lib/studio-architect';
import { SurveyImport } from '@/components/brief-controls';

const BUILDING_TYPES: BuildingType[] = [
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

const ARCHITECTURAL_STYLES = Object.keys(ARCHITECTURAL_STYLE_PRESETS) as ArchitecturalStyle[];
const ROOM_CATEGORIES = Object.keys(ROOM_DEFAULT_SIZES) as RoomCategory[];
const KITCHEN_LAYOUTS: KitchenLayout[] = [
  'Open kitchen',
  'Closed kitchen',
  'Modular kitchen',
  'Island kitchen',
  'L-shaped kitchen',
  'U-shaped kitchen',
  'Parallel kitchen',
  'Straight kitchen',
];

const WALL_COLOR_SWATCHES = [
  '#F3EEE4',
  '#EFE6D5',
  '#FBF2DE',
  '#EAE4D5',
  '#D6D3CE',
  '#E8ECE3',
  '#E2D3C1',
  '#C7D5D2',
  '#D9A78B',
  '#C58C6D',
  '#A6B59E',
  '#8C9BA5',
  '#5A626A',
  '#3D3832',
];
const ROOF_COLOR_SWATCHES = [
  '#4A5156',
  '#635C52',
  '#9E4B32',
  '#393E41',
  '#4F5A45',
  '#1C1710',
  '#7C3F2C',
  '#2E3B4E',
  '#8B7355',
  '#D6CFC2',
];

const formatInrShort = (n: number) =>
  n >= 10000000
    ? `₹${(n / 10000000).toFixed(2)} Cr`
    : `₹${(n / 100000).toFixed(1)} L`;

function AccordionSection({
  id,
  title,
  icon,
  count,
  open,
  onToggle,
  onReset,
  children,
}: {
  id: string;
  title: string;
  icon: React.ReactNode;
  count?: number;
  open: boolean;
  onToggle: () => void;
  onReset: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      className={`rounded-xl border border-[#E6DEC8] bg-white/95 transition-all ${
        open ? 'sm:col-span-2 border-[#926C15]/45 shadow-xs' : 'hover:border-[#926C15]/50'
      }`}
    >
      <div className="flex items-center justify-between gap-1 px-3 py-2.5">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={`studio-sec-${id}`}
          onClick={onToggle}
          className="flex min-w-0 flex-1 items-center gap-2 text-left text-xs font-bold text-[#1C1710] transition hover:text-[#926C15]"
        >
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#FFFFFF] text-[#926C15]">
            {icon}
          </span>
          <span className="flex-1 truncate">{title}</span>
          {count !== undefined && count > 0 && (
            <span className="rounded-full bg-[#926C15]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#926C15]">
              {count}
            </span>
          )}
          <ChevronDown
            size={14}
            className={`shrink-0 text-[#6B5E48] transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
          />
        </button>
        <button
          type="button"
          onClick={onReset}
          title={`Reset ${title}`}
          aria-label={`Reset section ${id}`}
          className="rounded-md p-1 text-[#6B5E48] transition hover:bg-[#FFFFFF] hover:text-[#DBB42C]"
        >
          <RotateCcw size={12} />
        </button>
      </div>
      {open && (
        <div
          id={`studio-sec-${id}`}
          className="space-y-3 border-t border-[#E6DEC8]/75 px-3 py-3 text-xs"
        >
          {children}
        </div>
      )}
    </div>
  );
}

export default function StudioRequirementsSidebar({
  site,
  onSiteChange,
  design,
  onDesignChange,
  config,
  onConfigChange,
  result: r,
  budgetReport,
  capacityWarning,
  onGenerateBuilding,
  onUpdateDesign,
  onResetRequirements,
  onSaveToProjects,
  onOpenInteriorStudio,
  sectionScope = 'all',
}: {
  site: Site;
  onSiteChange: (s: Site) => void;
  design: Design;
  onDesignChange: (d: Design) => void;
  config: StudioConfig;
  onConfigChange: (c: StudioConfig) => void;
  result: Feasibility;
  budgetReport: ConstructionBudgetReport;
  capacityWarning: string | null;
  onGenerateBuilding: () => void;
  onUpdateDesign: () => void;
  onResetRequirements: () => void;
  onSaveToProjects: () => void;
  onOpenInteriorStudio: () => void;
  sectionScope?: 'all' | 'plot' | 'extended';
}) {
  const [openSec, setOpenSec] = useState<Record<string, boolean>>({
    plot: true,
    building: false,
    floors: false,
    rooms: false,
    kitchen: false,
    style: false,
    exterior: false,
    outdoor: false,
    vastu: false,
    env: false,
    materials: false,
    budget: false,
    advanced: false,
  });

  const [busy, setBusy] = useState(false);
  const [lookup, setLookup] = useState('');
  const [candidates, setCandidates] = useState<
    { id: string; label: string; longitude: number; latitude: number }[]
  >([]);
  const [pin, setPin] = useState<{ longitude: number; latitude: number } | null>(null);
  const [pinConfirmed, setPinConfirmed] = useState(false);

  const [newRoomType, setNewRoomType] = useState<RoomCategory>('Bedroom');
  const [newRoomFloor, setNewRoomFloor] = useState<number>(0);

  const toggleSec = (k: string) => setOpenSec((p) => ({ ...p, [k]: !p[k] }));
  const metrics = computePlotAndUsableMetrics(config, site);
  const defaults = createInitialStudioConfig(site, design);

  const changeSite = (p: Partial<Site>) => {
    const nextSite = { ...site, ...p, confirmed: false };
    onSiteChange(nextSite);
    const factor = nextSite.unit === 'm' ? 1 / 0.3048 : 1;
    onConfigChange({
      ...config,
      plot: {
        ...config.plot,
        location: nextSite.address,
        width: Math.round(nextSite.width * factor),
        depth: Math.round(nextSite.depth * factor),
        roadWidthFt: Math.round(nextSite.road * factor),
        facing: nextSite.frontage,
      },
    });
  };

  const updatePlotConfig = (patch: Partial<StudioConfig['plot']>) => {
    const nextPlot = { ...config.plot, ...patch };
    onConfigChange({ ...config, plot: nextPlot });
    const toSiteUnit = site.unit === 'm' ? 0.3048 : 1;
    onSiteChange({
      ...site,
      address: nextPlot.location,
      width: Number((nextPlot.width * toSiteUnit).toFixed(2)),
      depth: Number((nextPlot.depth * toSiteUnit).toFixed(2)),
      road: Number((nextPlot.roadWidthFt * toSiteUnit).toFixed(2)),
      frontage: (['North', 'East', 'South', 'West'].includes(nextPlot.facing)
        ? nextPlot.facing
        : 'East') as Site['frontage'],
      confirmed: false,
      sample: false,
    });
  };

  async function geocode() {
    setBusy(true);
    setLookup('');
    setPin(null);
    setPinConfirmed(false);
    setCandidates([]);
    try {
      const res = await fetch(`/api/geocode?q=${encodeURIComponent(site.address)}`);
      const data = await res.json();
      if (!res.ok) throw Error(data.error);
      setCandidates(data.candidates);
      setLookup(
        data.candidates.length
          ? data.note
          : 'No Telangana address candidates found. Check district and locality.'
      );
    } catch (e) {
      setLookup((e as Error).message);
    } finally {
      setBusy(false);
    }
  }

  const bedroomCount = config.rooms.filter((rm) => rm.type.toLowerCase().includes('bedroom')).length;
  const displayedArea =
    config.plot.areaUnit === 'sq yd'
      ? `${metrics.plotSqYd.toFixed(0)} sq yd`
      : config.plot.areaUnit === 'm²'
        ? `${metrics.plotSqM.toFixed(1)} m²`
        : `${metrics.plotSqFt.toLocaleString('en-IN')} sq ft`;

  const expandAllExtended = () =>
    setOpenSec((p) => ({
      ...p,
      building: true,
      floors: true,
      rooms: true,
      kitchen: true,
      style: true,
      exterior: true,
      outdoor: true,
      vastu: true,
      env: true,
      materials: true,
      budget: true,
      advanced: true,
    }));

  const collapseAllExtended = () =>
    setOpenSec((p) => ({
      ...p,
      building: false,
      floors: false,
      rooms: false,
      kitchen: false,
      style: false,
      exterior: false,
      outdoor: false,
      vastu: false,
      env: false,
      materials: false,
      budget: false,
      advanced: false,
    }));

  const Wrapper = sectionScope === 'extended' ? 'section' : 'aside';
  const wrapperClass =
    sectionScope === 'extended'
      ? 'mt-6 space-y-4 rounded-2xl border border-[#E6DEC8] bg-white p-4 shadow-xs sm:p-6'
      : 'site-panel !space-y-3 lg:sticky lg:top-16 lg:max-h-[calc(100vh-88px)] lg:overflow-y-auto';

  return (
    <Wrapper
      className={wrapperClass}
      aria-label={sectionScope === 'extended' ? 'Architectural and construction requirements' : undefined}
    >
      {sectionScope === 'extended' ? (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E6DEC8] pb-4">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFFFFF] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#926C15]">
              Full-Width Studio Controls
            </span>
            <h2 className="!mb-0 !mt-1 text-lg font-bold text-[#1C1710] sm:text-xl">
              Building Requirements, Styles, Materials &amp; Budget (Sections 2–13)
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={expandAllExtended}
              className="rounded-lg border border-[#E6DEC8] bg-white px-3 py-1.5 text-xs font-semibold text-[#1C1710] hover:border-[#926C15] hover:text-[#926C15]"
            >
              Expand All
            </button>
            <button
              type="button"
              onClick={collapseAllExtended}
              className="rounded-lg border border-[#E6DEC8] bg-white px-3 py-1.5 text-xs font-semibold text-[#6B5E48] hover:border-[#926C15]"
            >
              Collapse All
            </button>
          </div>
        </div>
      ) : (
        <div className="panel-title !mb-2 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <MapPin size={18} />
            <h3>Building Requirements</h3>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={expandAllExtended}
              className="rounded-md border border-[#E6DEC8] bg-white px-2 py-0.5 text-[10px] font-semibold text-[#1C1710] hover:border-[#926C15]"
            >
              Expand all
            </button>
            <button
              type="button"
              onClick={collapseAllExtended}
              className="rounded-md border border-[#E6DEC8] bg-white px-2 py-0.5 text-[10px] font-semibold text-[#6B5E48] hover:border-[#926C15]"
            >
              Collapse
            </button>
          </div>
        </div>
      )}

      {sectionScope !== 'extended' && (
        <>
          {config.plot.linkedPropertyName && (
            <div className="rounded-xl border border-[#926C15]/35 bg-[#FFFFFF] px-3 py-2 text-[11px] font-medium text-[#1C1710]">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-[#926C15]">
                Linked Marketplace Plot
              </span>
              <strong>{config.plot.linkedPropertyName}</strong> · {config.plot.width} × {config.plot.depth} ft ({config.plot.facing})
            </div>
          )}

      {/* 1. Plot & Location Details */}
      <AccordionSection
        id="plot"
        title="1. Plot & Location Details"
        icon={<MapPin size={13} />}
        count={config.plot.cornerPlot ? 2 : 1}
        open={openSec.plot}
        onToggle={() => toggleSec('plot')}
        onReset={() => onConfigChange({ ...config, plot: defaults.plot })}
      >
        <label className="block">
          Enter Plot Address
          <div className="input-icon">
            <MapPin size={16} />
            <input
              value={site.address}
              maxLength={500}
              onChange={(e) => changeSite({ address: e.target.value, sample: false })}
              placeholder="Address, locality, Telangana"
            />
          </div>
        </label>

        <button
          type="button"
          className="button secondary full"
          onClick={geocode}
          disabled={busy}
        >
          <Search size={15} /> Find address
        </button>

        {lookup && (
          <p className="field-help" role="status">
            {lookup}
          </p>
        )}
        {candidates.map((c) => (
          <button
            type="button"
            className="candidate"
            key={c.id}
            onClick={() => {
              setPin(c);
              setPinConfirmed(false);
              changeSite({ sample: false, address: c.label });
            }}
          >
            <MapPin size={14} />
            {c.label}
          </button>
        ))}

        {pin && (
          <div className="pin-confirm">
            <iframe
              title="Confirm approximate address pin"
              loading="lazy"
              src={`https://www.openstreetmap.org/export/embed.html?bbox=${pin.longitude - 0.005},${pin.latitude - 0.005},${pin.longitude + 0.005},${pin.latitude + 0.005}&layer=mapnik&marker=${pin.latitude},${pin.longitude}`}
            />
            <div className="form-grid">
              <label>
                Latitude
                <input
                  type="number"
                  step=".00001"
                  value={pin.latitude}
                  onChange={(e) => {
                    setPin({ ...pin, latitude: +e.target.value });
                    setPinConfirmed(false);
                  }}
                />
              </label>
              <label>
                Longitude
                <input
                  type="number"
                  step=".00001"
                  value={pin.longitude}
                  onChange={(e) => {
                    setPin({ ...pin, longitude: +e.target.value });
                    setPinConfirmed(false);
                  }}
                />
              </label>
            </div>
            <button
              type="button"
              className="button secondary full"
              onClick={() => setPinConfirmed(true)}
            >
              {pinConfirmed ? 'Address pin confirmed' : 'Confirm map pin'}
            </button>
            <small>Pin confirmation does not verify parcel or zone.</small>
          </div>
        )}

        <button
          type="button"
          className="sample-link"
          onClick={() => {
            onSiteChange({ ...sampleSite });
            onConfigChange(createInitialStudioConfig({ ...sampleSite }, concepts[0]));
            onDesignChange(concepts[0]);
            setLookup('');
            setCandidates([]);
            setPin(null);
          }}
        >
          <Box size={15} /> Load 40 × 50 ft sample
        </button>

        <SurveyImport
          onApply={(p) =>
            changeSite({
              ...p,
              road:
                p.unit !== site.unit
                  ? site.road * (p.unit === 'm' ? 0.3048 : 1 / 0.3048)
                  : site.road,
              roadOriginFeet:
                site.roadOriginFeet ?? (site.unit === 'ft' ? site.road : undefined),
            })
          }
        />

        <div className="panel-subtitle">
          <b>Plot measurements</b>
          <select
            aria-label="Measurement unit"
            value={site.unit}
            onChange={(e) => {
              const unit = e.target.value as 'ft' | 'm';
              const factor = unit === 'm' ? 0.3048 : 1 / 0.3048;
              onSiteChange({
                ...site,
                unit,
                width: site.width * factor,
                depth: site.depth * factor,
                road: site.road * factor,
                roadOriginFeet:
                  site.roadOriginFeet ?? (site.unit === 'ft' ? site.road : undefined),
                confirmed: false,
              });
            }}
          >
            <option value="ft">Feet (ft)</option>
            <option value="m">Metres (m)</option>
          </select>
        </div>

        <div className="form-grid">
          <label>
            Width ({site.unit})
            <input
              type="number"
              min="1"
              max="500"
              step=".01"
              value={+site.width.toFixed(2)}
              onChange={(e) => changeSite({ width: Math.min(2000, Math.max(1, +e.target.value)) })}
            />
          </label>
          <label>
            Depth ({site.unit})
            <input
              type="number"
              min="1"
              max="500"
              step=".01"
              value={+site.depth.toFixed(2)}
              onChange={(e) => changeSite({ depth: Math.min(2000, Math.max(1, +e.target.value)) })}
            />
          </label>
          <label className="span-two">
            Abutting road width ({site.unit})
            <input
              type="number"
              min="1"
              max="200"
              step=".01"
              value={+site.road.toFixed(2)}
              onChange={(e) =>
                changeSite({
                  road: Math.min(1000, Math.max(1, +e.target.value)),
                  roadOriginFeet: undefined,
                })
              }
            />
          </label>
          <label>
            Area display unit
            <select
              value={config.plot.areaUnit}
              onChange={(e) =>
                onConfigChange({
                  ...config,
                  plot: { ...config.plot, areaUnit: e.target.value as StudioConfig['plot']['areaUnit'] },
                })
              }
            >
              <option value="sq ft">Square feet (sq ft)</option>
              <option value="sq yd">Square yards (sq yd)</option>
              <option value="m²">Square metres (m²)</option>
            </select>
          </label>
          <label>
            Plot shape
            <select
              value={config.plot.plotShape}
              onChange={(e) =>
                updatePlotConfig({
                  plotShape: e.target.value as StudioConfig['plot']['plotShape'],
                })
              }
            >
              {['Rectangular', 'Square', 'L-shaped', 'Irregular'].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
          </label>
          <label>
            Road-facing side
            <select
              value={site.frontage}
              onChange={(e) => changeSite({ frontage: e.target.value as Site['frontage'] })}
            >
              {['South', 'North', 'East', 'West'].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          <label>
            Plot facing direction
            <select
              value={config.plot.facing}
              onChange={(e) =>
                updatePlotConfig({ facing: e.target.value as StudioConfig['plot']['facing'] })
              }
            >
              {[
                'North',
                'East',
                'South',
                'West',
                'North-East',
                'North-West',
                'South-East',
                'South-West',
              ].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          <label>
            Road-facing sides
            <select
              value={config.plot.roadSides}
              onChange={(e) =>
                updatePlotConfig({ roadSides: Number(e.target.value) as 1 | 2 | 3 })
              }
            >
              <option value={1}>1 side road</option>
              <option value={2}>2 sides (Corner)</option>
              <option value={3}>3 sides open</option>
            </select>
          </label>
          <label>
            Land type
            <select
              value={config.plot.landType}
              onChange={(e) =>
                updatePlotConfig({ landType: e.target.value as StudioConfig['plot']['landType'] })
              }
            >
              {[
                'Residential Approved',
                'Gated Community',
                'Converted NA',
                'Commercial Zone',
                'Mixed Use',
              ].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          <label>
            Ground slope
            <select
              value={config.plot.groundSlope}
              onChange={(e) =>
                updatePlotConfig({
                  groundSlope: e.target.value as StudioConfig['plot']['groundSlope'],
                })
              }
            >
              {['Level', 'Gentle Slope', 'Stepped'].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          <label>
            Soil type
            <select
              value={config.plot.soilType}
              onChange={(e) =>
                updatePlotConfig({ soilType: e.target.value as StudioConfig['plot']['soilType'] })
              }
            >
              {['Red Soil', 'Black Cotton', 'Hard Rock / Murram', 'Unknown'].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          <label>
            Proposed zone
            <select
              value={site.zone}
              onChange={(e) => changeSite({ zone: e.target.value as Site['zone'] })}
            >
              {['R1', 'R2', 'Unknown', 'Other'].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </label>
          <label>
            Proposed use
            <select
              value={site.use}
              onChange={(e) => changeSite({ use: e.target.value as Site['use'] })}
            >
              <option>Independent residential</option>
              <option>Other</option>
            </select>
          </label>
          <label className="span-two">
            Plot / survey number
            <input
              value={site.survey}
              maxLength={100}
              onChange={(e) => changeSite({ survey: e.target.value })}
            />
          </label>
        </div>

        <label className="check-label">
          <input
            type="checkbox"
            checked={config.plot.cornerPlot}
            onChange={(e) => updatePlotConfig({ cornerPlot: e.target.checked })}
          />
          Corner plot (dual road frontage)
        </label>

        <label className="check-label">
          <input
            type="checkbox"
            checked={config.plot.useCustomSetbacks}
            onChange={(e) => updatePlotConfig({ useCustomSetbacks: e.target.checked })}
          />
          Specify custom setbacks (ft)
        </label>

        {config.plot.useCustomSetbacks && (
          <div className="form-grid">
            <label>
              Front (ft)
              <input
                type="number"
                min="2"
                max="30"
                step=".5"
                value={config.plot.setbackFrontFt}
                onChange={(e) => updatePlotConfig({ setbackFrontFt: +e.target.value || 5 })}
              />
            </label>
            <label>
              Rear (ft)
              <input
                type="number"
                min="2"
                max="30"
                step=".5"
                value={config.plot.setbackRearFt}
                onChange={(e) => updatePlotConfig({ setbackRearFt: +e.target.value || 4 })}
              />
            </label>
            <label>
              Left (ft)
              <input
                type="number"
                min="2"
                max="20"
                step=".5"
                value={config.plot.setbackLeftFt}
                onChange={(e) => updatePlotConfig({ setbackLeftFt: +e.target.value || 3 })}
              />
            </label>
            <label>
              Right (ft)
              <input
                type="number"
                min="2"
                max="20"
                step=".5"
                value={config.plot.setbackRightFt}
                onChange={(e) => updatePlotConfig({ setbackRightFt: +e.target.value || 3 })}
              />
            </label>
          </div>
        )}

        <label className="check-label">
          <input
            type="checkbox"
            checked={site.confirmed}
            onChange={(e) => onSiteChange({ ...site, confirmed: e.target.checked })}
          />
          <span>
            {site.sample
              ? 'I confirm these sample dimensions and the fictional zone for the demonstration.'
              : 'I confirm my entered measurements. Official parcel, zoning and restrictions still need verification.'}
          </span>
        </label>

        <div className="site-summary">
          <b>{r.area.toFixed(2)} m²</b>
          <span>
            Plot area · {displayedArea} · Usable {Math.round(metrics.usableFootprintSqFt)} sf/floor ·
            Built-up {Math.round(metrics.builtUpSqFt)} sq ft
          </span>
        </div>

        <details className="jurisdiction">
          <summary>Jurisdiction &amp; provenance</summary>
          <dl>
            <dt>District / locality</dt>
            <dd>{site.sample ? 'Hyderabad region sample' : 'Unverified'}</dd>
            <dt>Planning authority</dt>
            <dd>{site.sample ? 'HMDA rule-family demo' : 'Needs Verification'}</dd>
            <dt>Zone</dt>
            <dd>
              {site.zone} · {site.sample ? 'fictional fixture' : 'user-entered, unverified'}
            </dd>
          </dl>
        </details>
      </AccordionSection>
        </>
      )}

      {sectionScope !== 'plot' && (
        <>
          <div className={sectionScope === 'extended' ? 'grid grid-cols-1 items-start gap-4 md:grid-cols-2 xl:grid-cols-3' : 'grid grid-cols-1 items-start gap-2 sm:grid-cols-2'}>
      {/* 2. Building Type */}
      <AccordionSection
        id="building"
        title="2. Building Type"
        icon={<Building2 size={13} />}
        count={1}
        open={openSec.building}
        onToggle={() => toggleSec('building')}
        onReset={() => onConfigChange({ ...config, buildingType: defaults.buildingType })}
      >
        <div className="grid grid-cols-1 gap-1.5">
          {BUILDING_TYPES.map((bt) => (
            <button
              key={bt}
              type="button"
              onClick={() => {
                const floorsMap: Record<BuildingType, { floors: number; stilt: boolean }> = {
                  'Independent house': { floors: 2, stilt: false },
                  'Residential villa': { floors: 2, stilt: false },
                  'Duplex house': { floors: 2, stilt: false },
                  'Triplex house': { floors: 3, stilt: false },
                  'Apartment building': { floors: 4, stilt: true },
                  'Farmhouse': { floors: 1, stilt: false },
                  'Traditional Indian house': { floors: 2, stilt: false },
                  'Commercial building': { floors: 3, stilt: true },
                  'Office building': { floors: 3, stilt: true },
                  'Mixed-use building': { floors: 4, stilt: true },
                };
                const spec = floorsMap[bt];
                const nextRooms = createDefaultRooms(spec.floors, design.bedrooms);
                onDesignChange({
                  ...design,
                  floors: spec.floors,
                  stilt: spec.stilt,
                  style: bt === 'Residential villa' || bt === 'Duplex house' ? 'linear' : design.style,
                });
                onConfigChange({
                  ...config,
                  buildingType: bt,
                  floors: {
                    ...config.floors,
                    count: spec.floors,
                    stiltParking: spec.stilt,
                    preset: spec.floors === 1 ? 'Ground floor only' : (`G+${spec.floors - 1}` as StudioConfig['floors']['preset']),
                  },
                  rooms: nextRooms,
                  outdoor: {
                    ...config.outdoor,
                    privateGarden: bt === 'Farmhouse' || bt === 'Residential villa' ? true : config.outdoor.privateGarden,
                  },
                });
              }}
              className={`rounded-lg border px-2.5 py-2 text-left text-xs font-medium transition ${
                config.buildingType === bt
                  ? 'border-[#926C15] bg-[#FFFFFF] font-bold text-[#926C15]'
                  : 'border-[#E6DEC8] bg-white text-[#1C1710] hover:border-[#926C15]/60'
              }`}
            >
              {bt}
            </button>
          ))}
        </div>
      </AccordionSection>

      {/* 3. Floor Configuration */}
      <AccordionSection
        id="floors"
        title="3. Floor Configuration"
        icon={<Layers size={13} />}
        count={config.floors.count}
        open={openSec.floors}
        onToggle={() => toggleSec('floors')}
        onReset={() => {
          onConfigChange({ ...config, floors: defaults.floors });
          onDesignChange({ ...design, floors: defaults.floors.count, stilt: defaults.floors.stiltParking });
        }}
      >
        <div className="form-grid">
          <label className="span-two">
            Floor preset
            <select
              value={config.floors.preset}
              onChange={(e) => {
                const preset = e.target.value as StudioConfig['floors']['preset'];
                const mapped =
                  preset === 'Ground floor only'
                    ? 1
                    : preset === 'G+1'
                      ? 2
                      : preset === 'G+2'
                        ? 3
                        : preset === 'G+3'
                          ? 4
                          : preset === 'G+4'
                            ? 5
                            : config.floors.count;
                onConfigChange({
                  ...config,
                  floors: { ...config.floors, preset, count: mapped },
                });
                onDesignChange({ ...design, floors: Math.min(5, mapped) });
              }}
            >
              {['Ground floor only', 'G+1', 'G+2', 'G+3', 'G+4', 'Custom'].map((p) => (
                <option key={p}>{p}</option>
              ))}
            </select>
          </label>
          <label>
            Total floors
            <input
              type="number"
              min="1"
              max="6"
              value={config.floors.count}
              onChange={(e) => {
                const count = Math.max(1, Math.min(6, +e.target.value || 1));
                onConfigChange({
                  ...config,
                  floors: { ...config.floors, preset: 'Custom', count },
                });
                onDesignChange({ ...design, floors: Math.min(5, count) });
              }}
            />
          </label>
          <label>
            Floor height (ft)
            <input
              type="number"
              min="9"
              max="14"
              step=".5"
              value={config.floors.floorHeightFt}
              onChange={(e) =>
                onConfigChange({
                  ...config,
                  floors: { ...config.floors, floorHeightFt: +e.target.value || 10.5 },
                })
              }
            />
          </label>
          <label className="span-two">
            Clear ceiling height (ft)
            <input
              type="number"
              min="8.5"
              max="13"
              step=".5"
              value={config.floors.ceilingHeightFt}
              onChange={(e) =>
                onConfigChange({
                  ...config,
                  floors: { ...config.floors, ceilingHeightFt: +e.target.value || 9.8 },
                })
              }
            />
          </label>
        </div>

        <div className="space-y-1.5">
          {[
            ['basement', 'Include basement level'],
            ['stiltParking', 'Stilt parking floor'],
            ['terraceFloor', 'Accessible terrace roof deck'],
            ['doubleHeightLiving', 'Double-height living volume'],
            ['futureExpansion', 'Future upper-floor structural provision'],
          ].map(([k, lbl]) => (
            <label key={k} className="check-label !mb-0">
              <input
                type="checkbox"
                checked={Boolean(config.floors[k as keyof StudioConfig['floors']])}
                onChange={(e) => {
                  const val = e.target.checked;
                  onConfigChange({
                    ...config,
                    floors: { ...config.floors, [k]: val },
                  });
                  if (k === 'stiltParking') {
                    onDesignChange({ ...design, stilt: val });
                  }
                }}
              />
              {lbl}
            </label>
          ))}
        </div>

        <div className="rounded-lg border border-[#E6DEC8] bg-[#FFFFFF]/70 p-2.5 text-[11px]">
          <strong className="block text-[#926C15]">Floor-by-floor space zoning</strong>
          {Array.from({ length: config.floors.count }, (_, idx) => {
            const flRooms = config.rooms.filter((rm) => rm.floorIndex === idx);
            return (
              <p key={idx} className="!m-0 mt-1 text-[#1C1710]">
                <b>{idx === 0 ? 'Ground' : `Floor ${idx}`}:</b>{' '}
                {flRooms.length ? flRooms.map((rm) => rm.label).join(', ') : 'Open multi-purpose zone'}
              </p>
            );
          })}
        </div>
      </AccordionSection>

      {/* 4. Room Requirements */}
      <AccordionSection
        id="rooms"
        title="4. Room Requirements"
        icon={<BedDouble size={13} />}
        count={config.rooms.length}
        open={openSec.rooms}
        onToggle={() => toggleSec('rooms')}
        onReset={() => {
          const resetRooms = createDefaultRooms(config.floors.count, design.bedrooms);
          onConfigChange({ ...config, rooms: resetRooms });
        }}
      >
        {capacityWarning && (
          <div className="rounded-lg border border-[#DBB42C]/45 bg-[#DBB42C]/10 p-2 text-[11px] font-medium text-[#1C1710]">
            {capacityWarning}
          </div>
        )}

        <div className="flex items-end gap-1.5">
          <label className="flex-1">
            Add room type
            <select
              value={newRoomType}
              onChange={(e) => setNewRoomType(e.target.value as RoomCategory)}
            >
              {ROOM_CATEGORIES.map((rt) => (
                <option key={rt}>{rt}</option>
              ))}
            </select>
          </label>
          <label className="w-20">
            Floor
            <select
              value={newRoomFloor}
              onChange={(e) => setNewRoomFloor(+e.target.value)}
            >
              {Array.from({ length: config.floors.count }, (_, i) => (
                <option key={i} value={i}>
                  {i === 0 ? 'G' : `F${i}`}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            onClick={() => {
              const sz = ROOM_DEFAULT_SIZES[newRoomType];
              const sameCount = config.rooms.filter((r) => r.type === newRoomType).length;
              const nextRoom = {
                id: `room-${Date.now()}-${Math.floor(Math.random() * 999)}`,
                type: newRoomType,
                label: sameCount ? `${newRoomType} ${sameCount + 1}` : newRoomType,
                floorIndex: Math.min(config.floors.count - 1, newRoomFloor),
                widthFt: sz.widthFt,
                depthFt: sz.depthFt,
                preferredZone: 'Center' as const,
              };
              const nextRooms = [...config.rooms, nextRoom];
              onConfigChange({ ...config, rooms: nextRooms });
              const nextBeds = nextRooms.filter((r) =>
                r.type.toLowerCase().includes('bedroom')
              ).length;
              if (nextBeds > 0 && nextBeds !== bedroomCount) {
                onDesignChange({ ...design, bedrooms: Math.min(8, Math.max(1, nextBeds)) });
              }
            }}
            className="mb-0.5 inline-flex h-[34px] items-center gap-1 rounded-lg bg-[#926C15] px-2.5 text-xs font-semibold text-white hover:bg-[#926C15]"
          >
            <Plus size={13} /> Add
          </button>
        </div>

        <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
          {config.rooms.map((rm) => (
            <div
              key={rm.id}
              className="rounded-lg border border-[#E6DEC8] bg-[#FFFFFF]/40 p-2 text-[11px]"
            >
              <div className="flex items-center justify-between gap-1 font-semibold text-[#1C1710]">
                <span className="truncate">
                  {rm.label} ({rm.floorIndex === 0 ? 'Ground' : `F${rm.floorIndex}`})
                </span>
                <button
                  type="button"
                  aria-label={`Remove ${rm.label}`}
                  onClick={() => {
                    if (config.rooms.length <= 1) return;
                    const nextRooms = config.rooms.filter((x) => x.id !== rm.id);
                    onConfigChange({ ...config, rooms: nextRooms });
                  }}
                  className="text-[#6B5E48] hover:text-[#DBB42C]"
                >
                  <Trash2 size={12} />
                </button>
              </div>
              <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                <label className="!m-0 text-[10px]">
                  W (ft)
                  <input
                    type="number"
                    min="4"
                    max="35"
                    step=".5"
                    value={rm.widthFt}
                    onChange={(e) =>
                      onConfigChange({
                        ...config,
                        rooms: config.rooms.map((x) =>
                          x.id === rm.id ? { ...x, widthFt: +e.target.value || 8 } : x
                        ),
                      })
                    }
                  />
                </label>
                <label className="!m-0 text-[10px]">
                  D (ft)
                  <input
                    type="number"
                    min="4"
                    max="35"
                    step=".5"
                    value={rm.depthFt}
                    onChange={(e) =>
                      onConfigChange({
                        ...config,
                        rooms: config.rooms.map((x) =>
                          x.id === rm.id ? { ...x, depthFt: +e.target.value || 8 } : x
                        ),
                      })
                    }
                  />
                </label>
                <label className="!m-0 text-[10px]">
                  Floor
                  <select
                    value={rm.floorIndex}
                    onChange={(e) =>
                      onConfigChange({
                        ...config,
                        rooms: config.rooms.map((x) =>
                          x.id === rm.id ? { ...x, floorIndex: +e.target.value } : x
                        ),
                      })
                    }
                  >
                    {Array.from({ length: config.floors.count }, (_, i) => (
                      <option key={i} value={i}>
                        {i === 0 ? 'G' : `F${i}`}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>
          ))}
        </div>
      </AccordionSection>

      {/* 5. Kitchen Configuration */}
      <AccordionSection
        id="kitchen"
        title="5. Kitchen Configuration"
        icon={<ChefHat size={13} />}
        count={
          [
            config.kitchen.utilityArea,
            config.kitchen.pantryRoom,
            config.kitchen.breakfastCounter,
          ].filter(Boolean).length + 1
        }
        open={openSec.kitchen}
        onToggle={() => toggleSec('kitchen')}
        onReset={() => onConfigChange({ ...config, kitchen: defaults.kitchen })}
      >
        <label className="block">
          Kitchen layout
          <select
            value={config.kitchen.layout}
            onChange={(e) =>
              onConfigChange({
                ...config,
                kitchen: { ...config.kitchen, layout: e.target.value as KitchenLayout },
              })
            }
          >
            {KITCHEN_LAYOUTS.map((kl) => (
              <option key={kl}>{kl}</option>
            ))}
          </select>
        </label>
        <div className="space-y-1.5">
          {[
            ['utilityArea', 'Separate utility / wash area'],
            ['pantryRoom', 'Walk-in pantry room'],
            ['breakfastCounter', 'Breakfast island counter'],
          ].map(([k, lbl]) => (
            <label key={k} className="check-label !mb-0">
              <input
                type="checkbox"
                checked={Boolean(config.kitchen[k as keyof StudioConfig['kitchen']])}
                onChange={(e) =>
                  onConfigChange({
                    ...config,
                    kitchen: { ...config.kitchen, [k]: e.target.checked },
                  })
                }
              />
              {lbl}
            </label>
          ))}
        </div>
      </AccordionSection>

      {/* 6. Architectural Style */}
      <AccordionSection
        id="style"
        title="6. Architectural Style"
        icon={<Sparkles size={13} />}
        count={1}
        open={openSec.style}
        onToggle={() => toggleSec('style')}
        onReset={() =>
          onConfigChange({
            ...config,
            architecturalStyle: defaults.architecturalStyle,
            exterior: defaults.exterior,
          })
        }
      >
        <div className="grid grid-cols-2 gap-2">
          {ARCHITECTURAL_STYLES.map((st) => {
            const p = ARCHITECTURAL_STYLE_PRESETS[st];
            const active = config.architecturalStyle === st;
            return (
              <button
                key={st}
                type="button"
                onClick={() => {
                  onConfigChange({
                    ...config,
                    architecturalStyle: st,
                    exterior: {
                      ...config.exterior,
                      wallColor: p.wallColor,
                      roofColor: p.roofColor,
                      material: p.material,
                      roofType: p.roofType,
                      balconyRailingMaterial: p.railing,
                      mainDoorStyle: p.doorStyle,
                      windowStyle: p.windowStyle,
                      windowFrameColor: p.windowFrameColor,
                    },
                  });
                  onDesignChange({
                    ...design,
                    style: ['Modern', 'Minimalist', 'Industrial', 'Scandinavian'].includes(st)
                      ? 'linear'
                      : 'courtyard',
                    palette: ['Traditional Indian', 'South Indian traditional', 'Mediterranean'].includes(st)
                      ? 'Terracotta'
                      : ['Minimalist', 'Scandinavian', 'Industrial'].includes(st)
                        ? 'Nordic'
                        : 'Coastal',
                  });
                }}
                className={`rounded-xl border p-2 text-left transition ${
                  active
                    ? 'border-[#926C15] bg-[#FFFFFF] shadow-xs'
                    : 'border-[#E6DEC8] bg-white hover:border-[#926C15]/60'
                }`}
              >
                <div className="mb-1.5 flex items-center gap-1">
                  <span
                    className="h-3.5 w-3.5 rounded-full border border-black/15"
                    style={{ background: p.wallColor }}
                  />
                  <span
                    className="h-3.5 w-3.5 rounded-full border border-black/15"
                    style={{ background: p.roofColor }}
                  />
                  <span
                    className="h-3.5 w-3.5 rounded-full border border-black/15"
                    style={{ background: p.windowFrameColor }}
                  />
                </div>
                <strong className="block text-[11px] font-bold text-[#1C1710]">{st}</strong>
                <span className="line-clamp-2 text-[10px] text-[#6B5E48]">{p.tagline}</span>
              </button>
            );
          })}
        </div>
      </AccordionSection>

      {/* 7. Exterior Design */}
      <AccordionSection
        id="exterior"
        title="7. Exterior Design"
        icon={<Paintbrush size={13} />}
        count={4}
        open={openSec.exterior}
        onToggle={() => toggleSec('exterior')}
        onReset={() => onConfigChange({ ...config, exterior: defaults.exterior })}
      >
        <div>
          <span className="mb-1 block font-semibold">Exterior wall color ({config.exterior.wallColor})</span>
          <div className="flex flex-wrap items-center gap-1.5">
            {WALL_COLOR_SWATCHES.map((hex) => (
              <button
                key={hex}
                type="button"
                aria-label={`Exterior color ${hex}`}
                onClick={() =>
                  onConfigChange({ ...config, exterior: { ...config.exterior, wallColor: hex } })
                }
                className={`h-6 w-6 rounded-full border ${
                  config.exterior.wallColor === hex
                    ? 'scale-110 ring-2 ring-[#926C15]'
                    : 'border-[#E6DEC8]'
                }`}
                style={{ background: hex }}
              />
            ))}
            <input
              type="color"
              aria-label="Custom exterior wall color picker"
              value={config.exterior.wallColor}
              onChange={(e) =>
                onConfigChange({
                  ...config,
                  exterior: { ...config.exterior, wallColor: e.target.value },
                })
              }
              className="!h-7 !w-9 !p-0.5"
            />
          </div>
        </div>

        <div>
          <span className="mb-1 block font-semibold">Roof color ({config.exterior.roofColor})</span>
          <div className="flex flex-wrap items-center gap-1.5">
            {ROOF_COLOR_SWATCHES.map((hex) => (
              <button
                key={hex}
                type="button"
                aria-label={`Roof color ${hex}`}
                onClick={() =>
                  onConfigChange({ ...config, exterior: { ...config.exterior, roofColor: hex } })
                }
                className={`h-5 w-5 rounded-full border ${
                  config.exterior.roofColor === hex
                    ? 'scale-110 ring-2 ring-[#926C15]'
                    : 'border-[#E6DEC8]'
                }`}
                style={{ background: hex }}
              />
            ))}
          </div>
        </div>

        <div className="form-grid">
          <label>
            Exterior material
            <select
              value={config.exterior.material}
              onChange={(e) =>
                onConfigChange({
                  ...config,
                  exterior: {
                    ...config.exterior,
                    material: e.target.value as StudioConfig['exterior']['material'],
                  },
                })
              }
            >
              {[
                'Stucco Plaster',
                'Exposed Brick',
                'Stone Cladding',
                'Timber Louvers',
                'Architectural Concrete',
              ].map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </label>
          <label>
            Roof type
            <select
              value={config.exterior.roofType}
              onChange={(e) =>
                onConfigChange({
                  ...config,
                  exterior: {
                    ...config.exterior,
                    roofType: e.target.value as StudioConfig['exterior']['roofType'],
                  },
                })
              }
            >
              {[
                'Flat Parapet',
                'Sloped Mangalore Tile',
                'Pergola Terrace',
                'Courtyard Overhang',
              ].map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </label>
          <label>
            Facade design
            <select
              value={config.exterior.facadeDesign}
              onChange={(e) =>
                onConfigChange({
                  ...config,
                  exterior: {
                    ...config.exterior,
                    facadeDesign: e.target.value as StudioConfig['exterior']['facadeDesign'],
                  },
                })
              }
            >
              {[
                'Clean Linear Cantilever',
                'Courtyard & Jali',
                'Colonnade Porch',
                'Stepped Balconies',
              ].map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </label>
          <label>
            Window style
            <select
              value={config.exterior.windowStyle}
              onChange={(e) =>
                onConfigChange({
                  ...config,
                  exterior: {
                    ...config.exterior,
                    windowStyle: e.target.value as StudioConfig['exterior']['windowStyle'],
                  },
                })
              }
            >
              {['Full-Height Sliding', 'Casement Timber', 'Corner Ribbon', 'Arched Heritage'].map(
                (m) => (
                  <option key={m}>{m}</option>
                )
              )}
            </select>
          </label>
          <label>
            Balcony railing
            <select
              value={config.exterior.balconyRailingMaterial}
              onChange={(e) =>
                onConfigChange({
                  ...config,
                  exterior: {
                    ...config.exterior,
                    balconyRailingMaterial: e.target
                      .value as StudioConfig['exterior']['balconyRailingMaterial'],
                  },
                })
              }
            >
              {['Toughened Glass', 'Mild Steel & Wood', 'Traditional Jali', 'SS Wire Rail'].map(
                (m) => (
                  <option key={m}>{m}</option>
                )
              )}
            </select>
          </label>
          <label>
            Main door style
            <select
              value={config.exterior.mainDoorStyle}
              onChange={(e) =>
                onConfigChange({
                  ...config,
                  exterior: {
                    ...config.exterior,
                    mainDoorStyle: e.target.value as StudioConfig['exterior']['mainDoorStyle'],
                  },
                })
              }
            >
              {[
                'Teak Carved',
                'Fluted Flush Timber',
                'Glass & Steel Pivot',
                'Brass Studded Traditional',
              ].map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </label>
          <label>
            Compound wall
            <select
              value={config.exterior.compoundWallDesign}
              onChange={(e) =>
                onConfigChange({
                  ...config,
                  exterior: {
                    ...config.exterior,
                    compoundWallDesign: e.target
                      .value as StudioConfig['exterior']['compoundWallDesign'],
                  },
                })
              }
            >
              {['Plastered + Lighting', 'Exposed Brick & Grill', 'Stone Plinth + Iron'].map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </label>
          <label>
            Entrance gate
            <select
              value={config.exterior.entranceGateDesign}
              onChange={(e) =>
                onConfigChange({
                  ...config,
                  exterior: {
                    ...config.exterior,
                    entranceGateDesign: e.target
                      .value as StudioConfig['exterior']['entranceGateDesign'],
                  },
                })
              }
            >
              {['Automated Timber & Steel', 'Classic Sliding Iron', 'Pillared Arch Gate'].map(
                (m) => (
                  <option key={m}>{m}</option>
                )
              )}
            </select>
          </label>
        </div>
      </AccordionSection>

      {/* 8. Outdoor Facilities */}
      <AccordionSection
        id="outdoor"
        title="8. Outdoor Facilities"
        icon={<Trees size={13} />}
        count={
          [
            config.outdoor.privateGarden,
            config.outdoor.terraceGarden,
            config.outdoor.swimmingPool,
            config.outdoor.carParking,
            config.outdoor.lift,
            config.outdoor.pergola,
          ].filter(Boolean).length
        }
        open={openSec.outdoor}
        onToggle={() => toggleSec('outdoor')}
        onReset={() => onConfigChange({ ...config, outdoor: defaults.outdoor })}
      >
        <div className="grid grid-cols-2 gap-1.5">
          {[
            ['privateGarden', 'Private garden'],
            ['terraceGarden', 'Terrace garden'],
            ['swimmingPool', 'Swimming pool'],
            ['carParking', 'Car parking'],
            ['twoWheelerParking', 'Two-wheeler'],
            ['evCharging', 'EV charger'],
            ['garage', 'Closed garage'],
            ['lift', 'Home lift'],
            ['pergola', 'Outdoor pergola'],
            ['courtyard', 'Central courtyard'],
            ['outdoorSeating', 'Outdoor seating'],
            ['outdoorKitchen', 'Outdoor kitchen'],
            ['outdoorDining', 'Outdoor dining'],
            ['waterFountain', 'Water fountain'],
            ['childrensPlayArea', 'Play lawn'],
            ['securityCabin', 'Security cabin'],
            ['petArea', 'Pet zone'],
            ['boundaryWall', 'Boundary wall'],
          ].map(([k, lbl]) => (
            <label key={k} className="check-label !mb-0 text-[11px]">
              <input
                type="checkbox"
                checked={Boolean(config.outdoor[k as keyof StudioConfig['outdoor']])}
                onChange={(e) =>
                  onConfigChange({
                    ...config,
                    outdoor: { ...config.outdoor, [k]: e.target.checked },
                  })
                }
              />
              {lbl}
            </label>
          ))}
        </div>

        <div className="form-grid">
          <label>
            Car parking bays
            <input
              type="number"
              min="0"
              max="6"
              value={config.outdoor.parkingSpaces}
              onChange={(e) =>
                onConfigChange({
                  ...config,
                  outdoor: { ...config.outdoor, parkingSpaces: +e.target.value || 0 },
                })
              }
            />
          </label>
          <label>
            Staircase type
            <select
              value={config.outdoor.staircaseType}
              onChange={(e) =>
                onConfigChange({
                  ...config,
                  outdoor: {
                    ...config.outdoor,
                    staircaseType: e.target.value as StudioConfig['outdoor']['staircaseType'],
                  },
                })
              }
            >
              {['Dog-leg Internal', 'Floating Timber', 'Spiral Feature', 'External Access'].map(
                (s) => (
                  <option key={s}>{s}</option>
                )
              )}
            </select>
          </label>
        </div>

        {config.outdoor.swimmingPool && (
          <div className="space-y-2 rounded-xl border border-[#926C15]/30 bg-[#FFFFFF]/70 p-2.5">
            <strong className="block text-[11px] font-bold text-[#926C15]">
              Swimming Pool Configuration
            </strong>
            <div className="form-grid">
              <label>
                Size
                <select
                  value={config.outdoor.poolSizeFt}
                  onChange={(e) =>
                    onConfigChange({
                      ...config,
                      outdoor: {
                        ...config.outdoor,
                        poolSizeFt: e.target.value as StudioConfig['outdoor']['poolSizeFt'],
                      },
                    })
                  }
                >
                  <option>10 × 20 ft</option>
                  <option>12 × 24 ft</option>
                  <option>15 × 30 ft</option>
                </select>
              </label>
              <label>
                Shape
                <select
                  value={config.outdoor.poolShape}
                  onChange={(e) =>
                    onConfigChange({
                      ...config,
                      outdoor: {
                        ...config.outdoor,
                        poolShape: e.target.value as StudioConfig['outdoor']['poolShape'],
                      },
                    })
                  }
                >
                  <option>Rectangular</option>
                  <option>L-shaped</option>
                  <option>Plunge Lap</option>
                </select>
              </label>
              <label>
                Depth (ft)
                <input
                  type="number"
                  min="3.5"
                  max="6.5"
                  step=".5"
                  value={config.outdoor.poolDepthFt}
                  onChange={(e) =>
                    onConfigChange({
                      ...config,
                      outdoor: { ...config.outdoor, poolDepthFt: +e.target.value || 4.5 },
                    })
                  }
                />
              </label>
              <label>
                Location
                <select
                  value={config.outdoor.poolLocation}
                  onChange={(e) =>
                    onConfigChange({
                      ...config,
                      outdoor: {
                        ...config.outdoor,
                        poolLocation: e.target.value as StudioConfig['outdoor']['poolLocation'],
                      },
                    })
                  }
                >
                  <option>Rear Lawn</option>
                  <option>Side Courtyard</option>
                  <option>Terrace Deck</option>
                </select>
              </label>
            </div>
          </div>
        )}
      </AccordionSection>

      {/* 9. Vastu Preferences */}
      <AccordionSection
        id="vastu"
        title="9. Vastu Preferences"
        icon={<Compass size={13} />}
        count={config.vastu.enabled ? 1 : 0}
        open={openSec.vastu}
        onToggle={() => toggleSec('vastu')}
        onReset={() => onConfigChange({ ...config, vastu: defaults.vastu })}
      >
        <label className="check-label">
          <input
            type="checkbox"
            checked={config.vastu.enabled}
            onChange={(e) =>
              onConfigChange({
                ...config,
                vastu: { ...config.vastu, enabled: e.target.checked },
              })
            }
          />
          Align room placement preferences with Vastu guide
        </label>
        <p className="!m-0 text-[10px] text-[#6B5E48]">
          Directional preferences serve as architectural layout suggestions rather than statutory code rules.
        </p>
        {config.vastu.enabled && (
          <div className="form-grid">
            <label>
              Main entrance
              <select
                value={config.vastu.mainEntranceDir}
                onChange={(e) =>
                  onConfigChange({
                    ...config,
                    vastu: {
                      ...config.vastu,
                      mainEntranceDir: e.target.value as StudioConfig['vastu']['mainEntranceDir'],
                    },
                  })
                }
              >
                {['East', 'North', 'North-East', 'West', 'South'].map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
            </label>
            <label>
              Kitchen
              <select
                value={config.vastu.kitchenDir}
                onChange={(e) =>
                  onConfigChange({
                    ...config,
                    vastu: {
                      ...config.vastu,
                      kitchenDir: e.target.value as StudioConfig['vastu']['kitchenDir'],
                    },
                  })
                }
              >
                {['South-East', 'North-West', 'East'].map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
            </label>
            <label>
              Master bedroom
              <select
                value={config.vastu.masterBedroomDir}
                onChange={(e) =>
                  onConfigChange({
                    ...config,
                    vastu: {
                      ...config.vastu,
                      masterBedroomDir: e.target.value as StudioConfig['vastu']['masterBedroomDir'],
                    },
                  })
                }
              >
                {['South-West', 'West', 'North-West'].map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
            </label>
            <label>
              Pooja room
              <select
                value={config.vastu.poojaDir}
                onChange={(e) =>
                  onConfigChange({
                    ...config,
                    vastu: {
                      ...config.vastu,
                      poojaDir: e.target.value as StudioConfig['vastu']['poojaDir'],
                    },
                  })
                }
              >
                {['North-East', 'East', 'North'].map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
            </label>
          </div>
        )}
      </AccordionSection>

      {/* 10. Environmental & Sustainability Preferences */}
      <AccordionSection
        id="env"
        title="10. Environmental & Sustainability"
        icon={<Leaf size={13} />}
        count={
          [
            config.sustainability.rainwaterHarvesting,
            config.sustainability.solarPanels,
            config.sustainability.solarWaterHeater,
            config.sustainability.wheelchairEntrance,
          ].filter(Boolean).length
        }
        open={openSec.env}
        onToggle={() => toggleSec('env')}
        onReset={() => onConfigChange({ ...config, sustainability: defaults.sustainability })}
      >
        <div className="form-grid">
          <label>
            Natural lighting
            <select
              value={config.sustainability.naturalLighting}
              onChange={(e) =>
                onConfigChange({
                  ...config,
                  sustainability: {
                    ...config.sustainability,
                    naturalLighting: e.target.value as StudioConfig['sustainability']['naturalLighting'],
                  },
                })
              }
            >
              <option>High</option>
              <option>Balanced</option>
              <option>Shaded Cooling</option>
            </select>
          </label>
          <label>
            Cross-ventilation
            <select
              value={config.sustainability.crossVentilation}
              onChange={(e) =>
                onConfigChange({
                  ...config,
                  sustainability: {
                    ...config.sustainability,
                    crossVentilation: e.target.value as StudioConfig['sustainability']['crossVentilation'],
                  },
                })
              }
            >
              <option>High</option>
              <option>Standard</option>
            </select>
          </label>
        </div>
        <div className="space-y-1.5">
          {[
            ['rainwaterHarvesting', 'Rainwater harvesting recharge pit'],
            ['solarPanels', 'Rooftop solar PV panels'],
            ['solarWaterHeater', 'Solar water heater system'],
            ['energyEfficientLighting', 'Sensor & LED energy fixtures'],
            ['sustainableMaterials', 'Low-embodied-carbon materials'],
            ['wheelchairEntrance', 'Wheelchair ramp & zero-threshold entry'],
          ].map(([k, lbl]) => (
            <label key={k} className="check-label !mb-0 text-[11px]">
              <input
                type="checkbox"
                checked={Boolean(config.sustainability[k as keyof StudioConfig['sustainability']])}
                onChange={(e) =>
                  onConfigChange({
                    ...config,
                    sustainability: { ...config.sustainability, [k]: e.target.checked },
                  })
                }
              />
              {lbl}
            </label>
          ))}
        </div>
      </AccordionSection>

      {/* 11. Construction Materials */}
      <AccordionSection
        id="materials"
        title="11. Construction Materials"
        icon={<Hammer size={13} />}
        count={1}
        open={openSec.materials}
        onToggle={() => toggleSec('materials')}
        onReset={() => onConfigChange({ ...config, materials: defaults.materials })}
      >
        <label className="block">
          Construction quality tier
          <select
            value={config.materials.quality}
            onChange={(e) =>
              onConfigChange({
                ...config,
                materials: { ...config.materials, quality: e.target.value as ConstructionQuality },
              })
            }
          >
            <option value="Economy">Economy (~₹1,650 / sq ft)</option>
            <option value="Standard">Standard (~₹2,150 / sq ft)</option>
            <option value="Premium">Premium (~₹2,850 / sq ft)</option>
            <option value="Luxury">Luxury (~₹3,750 / sq ft)</option>
            <option value="Custom">Custom (~₹2,500 / sq ft)</option>
          </select>
        </label>
        <div className="form-grid">
          <label>
            Brick / block type
            <select
              value={config.materials.brickType}
              onChange={(e) =>
                onConfigChange({
                  ...config,
                  materials: {
                    ...config.materials,
                    brickType: e.target.value as StudioConfig['materials']['brickType'],
                  },
                })
              }
            >
              <option>Red Clay Bricks</option>
              <option>Fly Ash Bricks</option>
              <option>AAC Blocks</option>
            </select>
          </label>
          <label>
            Cement grade
            <select
              value={config.materials.cementGrade}
              onChange={(e) =>
                onConfigChange({
                  ...config,
                  materials: {
                    ...config.materials,
                    cementGrade: e.target.value as StudioConfig['materials']['cementGrade'],
                  },
                })
              }
            >
              <option>OPC 53 Grade</option>
              <option>PPC Eco Blend</option>
            </select>
          </label>
          <label>
            Steel type
            <select
              value={config.materials.steelType}
              onChange={(e) =>
                onConfigChange({
                  ...config,
                  materials: {
                    ...config.materials,
                    steelType: e.target.value as StudioConfig['materials']['steelType'],
                  },
                })
              }
            >
              <option>Fe550D TMT</option>
              <option>Fe500 TMT</option>
            </select>
          </label>
          <label>
            Flooring material
            <select
              value={config.materials.flooringMaterial}
              onChange={(e) =>
                onConfigChange({
                  ...config,
                  materials: {
                    ...config.materials,
                    flooringMaterial: e.target
                      .value as StudioConfig['materials']['flooringMaterial'],
                  },
                })
              }
            >
              <option>Double-Charged Vitrified</option>
              <option>Italian Marble</option>
              <option>Natural Granite</option>
              <option>Teak &amp; Wood</option>
            </select>
          </label>
          <label>
            Doors
            <select
              value={config.materials.doorMaterial}
              onChange={(e) =>
                onConfigChange({
                  ...config,
                  materials: {
                    ...config.materials,
                    doorMaterial: e.target.value as StudioConfig['materials']['doorMaterial'],
                  },
                })
              }
            >
              <option>Burma Teak</option>
              <option>Engineered Flush + Veneer</option>
            </select>
          </label>
          <label>
            Windows
            <select
              value={config.materials.windowMaterial}
              onChange={(e) =>
                onConfigChange({
                  ...config,
                  materials: {
                    ...config.materials,
                    windowMaterial: e.target.value as StudioConfig['materials']['windowMaterial'],
                  },
                })
              }
            >
              <option>UPVC Double Glazed</option>
              <option>Anodized Aluminium</option>
            </select>
          </label>
        </div>
      </AccordionSection>

      {/* 12. Budget Preferences */}
      <AccordionSection
        id="budget"
        title="12. Budget Preferences"
        icon={<DollarSign size={13} />}
        count={budgetReport.isWithinMaxBudget ? 0 : 1}
        open={openSec.budget}
        onToggle={() => toggleSec('budget')}
        onReset={() => onConfigChange({ ...config, budget: defaults.budget })}
      >
        {!budgetReport.isWithinMaxBudget && (
          <div className="rounded-lg border border-[#DBB42C]/45 bg-[#DBB42C]/10 p-2 text-[11px] font-semibold text-[#1C1710]">
            Estimated cost ({formatInrShort(budgetReport.totalEstimatedBudgetInr)}) exceeds max budget ({formatInrShort(config.budget.maxBudgetInr)}).
          </div>
        )}
        <div className="form-grid">
          <label>
            Min budget (₹)
            <input
              type="number"
              step="100000"
              value={config.budget.minBudgetInr}
              onChange={(e) =>
                onConfigChange({
                  ...config,
                  budget: { ...config.budget, minBudgetInr: +e.target.value || 1500000 },
                })
              }
            />
          </label>
          <label>
            Max budget (₹)
            <input
              type="number"
              step="100000"
              value={config.budget.maxBudgetInr}
              onChange={(e) =>
                onConfigChange({
                  ...config,
                  budget: { ...config.budget, maxBudgetInr: +e.target.value || 3000000 },
                })
              }
            />
          </label>
          <label>
            Interior budget (₹)
            <input
              type="number"
              step="50000"
              value={config.budget.interiorBudgetInr}
              onChange={(e) =>
                onConfigChange({
                  ...config,
                  budget: { ...config.budget, interiorBudgetInr: +e.target.value || 300000 },
                })
              }
            />
          </label>
          <label>
            Contingency (%)
            <input
              type="number"
              min="2"
              max="15"
              value={config.budget.contingencyPct}
              onChange={(e) =>
                onConfigChange({
                  ...config,
                  budget: { ...config.budget, contingencyPct: +e.target.value || 5 },
                })
              }
            />
          </label>
          <label>
            Start date
            <input
              type="date"
              value={config.budget.startDate}
              onChange={(e) =>
                onConfigChange({
                  ...config,
                  budget: { ...config.budget, startDate: e.target.value },
                })
              }
            />
          </label>
          <label>
            Labour model
            <select
              value={config.budget.labourPreference}
              onChange={(e) =>
                onConfigChange({
                  ...config,
                  budget: {
                    ...config.budget,
                    labourPreference: e.target.value as StudioConfig['budget']['labourPreference'],
                  },
                })
              }
            >
              <option>Turnkey Contractor</option>
              <option>Item-Rate Crew</option>
              <option>Owner-Managed</option>
            </select>
          </label>
        </div>
      </AccordionSection>

      {/* 13. Advanced Requirements */}
      <AccordionSection
        id="advanced"
        title="13. Advanced Requirements"
        icon={<Sliders size={13} />}
        count={config.advancedNotes.trim() ? 1 : 0}
        open={openSec.advanced}
        onToggle={() => toggleSec('advanced')}
        onReset={() => onConfigChange({ ...config, advancedNotes: '' })}
      >
        <label className="block">
          Custom notes or site constraints
          <textarea
            rows={3}
            value={config.advancedNotes}
            onChange={(e) => onConfigChange({ ...config, advancedNotes: e.target.value })}
            placeholder="E.g. Need wheelchair ramp on east entry, provision for elevator shaft..."
          />
        </label>
      </AccordionSection>
          </div>

      {/* Section 13 Action Buttons */}
      <div className={sectionScope === 'extended' ? 'flex flex-wrap items-center justify-between gap-2 border-t border-[#E6DEC8] pt-4' : 'grid grid-cols-2 gap-2 border-t border-[#E6DEC8] pt-3'}>
        <div className={sectionScope === 'extended' ? 'flex flex-wrap items-center gap-2' : 'contents'}>
          <button
            type="button"
            onClick={onGenerateBuilding}
            className={sectionScope === 'extended' ? 'inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#926C15] px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#DBB42C]' : 'col-span-2 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#926C15] px-3 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#DBB42C]'}
          >
            <Wand2 size={14} /> Generate Building
          </button>
          <button
            type="button"
            onClick={onUpdateDesign}
            className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#926C15] bg-white px-3.5 py-2 text-xs font-semibold text-[#926C15] transition hover:bg-[#FFFFFF]"
          >
            Apply Requirements
          </button>
          <button
            type="button"
            onClick={onUpdateDesign}
            className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2 text-xs font-semibold text-[#1C1710] transition hover:border-[#926C15]"
          >
            Update Design
          </button>
        </div>
        <div className={sectionScope === 'extended' ? 'flex flex-wrap items-center gap-2' : 'contents'}>
          <button
            type="button"
            onClick={onOpenInteriorStudio}
            className={sectionScope === 'extended' ? 'inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#926C15] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#DBB42C]' : 'col-span-2 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#926C15] px-3 py-2 text-xs font-bold text-white transition hover:bg-[#DBB42C]'}
          >
            <Palette size={14} /> Open Interior Studio
          </button>
          <button
            type="button"
            onClick={onSaveToProjects}
            className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#E6DEC8] bg-[#FFFFFF] px-3.5 py-2 text-xs font-semibold text-[#1C1710] transition hover:border-[#926C15]"
          >
            <Bookmark size={12} /> Save to Projects
          </button>
          <button
            type="button"
            onClick={onResetRequirements}
            className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#E6DEC8] bg-white px-3.5 py-2 text-xs font-semibold text-[#6B5E48] transition hover:text-[#DBB42C]"
          >
            <RotateCcw size={12} /> Reset Requirements
          </button>
        </div>
      </div>
        </>
      )}
    </Wrapper>
  );
}
