'use client';

import dynamic from 'next/dynamic';
import {
  ArrowLeft,
  Check,
  Columns2,
  Expand,
  IndianRupee,
  Layers,
  Paintbrush,
  Plus,
  Redo2,
  RotateCcw,
  Save,
  Sparkles,
  Trash2,
  Undo2,
  X,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { Design } from '@/lib/engine';
import type { StudioConfig, StudioRoomItem } from '@/lib/studio-architect';
import {
  calculateInteriorCostEstimate,
  COLOR_SWATCHES,
  createRoomInteriorConfig,
  FURNITURE_CATALOG,
  INTERIOR_STYLES,
  MATERIAL_SWATCHES,
  type CeilingType,
  type FlooringFinish,
  type FlooringOption,
  type FurnitureCategory,
  type InteriorStyle,
  type LightingEnvironment,
  type LightingFixture,
  type MaterialOption,
  type RoomInteriorConfig,
  type SofaType,
  type WallTreatment,
} from '@/lib/interior-catalog';
import AiInteriorRedesignSection from './ai-interior-redesign-section';

const RoomView = dynamic(() => import('../room-view'), {
  ssr: false,
  loading: () => (
    <p role="status" className="room-canvas">
      Preparing the 3D interior preview…
    </p>
  ),
});

export const palettes = {
  Coastal: ['#dbeae8', '#76550F', '#bf926b'],
  Terracotta: ['#f6e2d1', '#a7543d', '#634c42'],
  Nordic: ['#edece6', '#6c7867', '#b69a76'],
} as const;

const wallColors: Record<'Ivory' | 'Clay' | 'Sage', string> = {
  Ivory: '#efe7d7',
  Clay: '#ce9983',
  Sage: '#b2baa4',
};

const formatInr = (n: number) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(Math.round(n));

type ColorTargetKey =
  | 'wallColor'
  | 'accentWallColor'
  | 'ceilingColor'
  | 'floorColor'
  | 'sofaColor'
  | 'sofaCushionColor'
  | 'furnitureColor'
  | 'curtainColor'
  | 'carpetColor'
  | 'bedColor'
  | 'wardrobeColor'
  | 'kitchenCabinetColor'
  | 'kitchenCountertopColor'
  | 'diningTableColor'
  | 'chairColor'
  | 'doorColor'
  | 'windowFrameColor'
  | 'decorColor';

const COLOR_TARGETS: Array<[ColorTargetKey, string]> = [
  ['sofaColor', 'Sofa color'],
  ['wallColor', 'Wall color'],
  ['accentWallColor', 'Accent wall color'],
  ['floorColor', 'Floor color'],
  ['ceilingColor', 'Ceiling color'],
  ['sofaCushionColor', 'Sofa cushion color'],
  ['furnitureColor', 'Furniture wood / frame'],
  ['curtainColor', 'Curtain color'],
  ['carpetColor', 'Carpet / rug color'],
  ['bedColor', 'Bed color'],
  ['wardrobeColor', 'Wardrobe color'],
  ['kitchenCabinetColor', 'Kitchen cabinet color'],
  ['kitchenCountertopColor', 'Kitchen countertop color'],
  ['diningTableColor', 'Dining table color'],
  ['chairColor', 'Chair color'],
  ['doorColor', 'Door color'],
  ['windowFrameColor', 'Window frame color'],
  ['decorColor', 'Decorative item color'],
];

function furnitureColorKey(category: FurnitureCategory): ColorTargetKey {
  switch (category) {
    case 'Sofas': case 'Recliners': return 'sofaColor';
    case 'Chairs': return 'chairColor';
    case 'Beds': return 'bedColor';
    case 'Wardrobes': return 'wardrobeColor';
    case 'Kitchen cabinets': return 'kitchenCabinetColor';
    case 'Dining tables': return 'diningTableColor';
    default: return 'furnitureColor';
  }
}

export default function InteriorStudioModal({
  open,
  mode = 'page',
  design,
  studioConfig,
  initialRoomConfigs,
  onDesignChange,
  onSaveInterior,
  onReturnToDesign,
  onCloseCancel,
  projectId,
  ownerId,
  showAiRedesign = true,
  onBackToSelection,
}: {
  open: boolean;
  mode?: 'page' | 'modal';
  design: Design;
  studioConfig: StudioConfig;
  initialRoomConfigs: Record<string, RoomInteriorConfig>;
  onDesignChange: (nextDesign: Design) => void;
  onSaveInterior: (configs: Record<string, RoomInteriorConfig>, totalInteriorCostInr: number) => void;
  onReturnToDesign: (configs: Record<string, RoomInteriorConfig>, totalInteriorCostInr: number) => void;
  onCloseCancel: () => void;
  projectId?: string | null;
  ownerId?: string;
  showAiRedesign?: boolean;
  onBackToSelection?: () => void;
}) {
  const buildInitialMap = (): Record<string, RoomInteriorConfig> => {
    const out: Record<string, RoomInteriorConfig> = { ...initialRoomConfigs };
    const defaultStyle: InteriorStyle =
      (studioConfig.architecturalStyle as InteriorStyle) in INTERIOR_STYLES
        ? (studioConfig.architecturalStyle as InteriorStyle)
        : 'Coastal';
    for (const rm of studioConfig.rooms) {
      const saved = out[rm.id];
      const base = createRoomInteriorConfig(rm, saved?.style ?? defaultStyle);
      const config = { ...base, ...saved, decor: { ...base.decor, ...saved?.decor } };
      // Older saves stored the room swatch separately from each item's original catalogue color.
      out[rm.id] = { ...config, furniture: config.furniture.map(piece => {
        const key = furnitureColorKey(piece.category);
        return !piece.customColor && piece.color === base[key] && config[key] !== base[key]
          ? { ...piece, color: config[key] } : piece;
      }) };
    }
    return out;
  };

  const [baseline] = useState(buildInitialMap);
  const [draftConfigs, setDraftConfigs] = useState<Record<string, RoomInteriorConfig>>(baseline);
  const [undoStack, setUndoStack] = useState<Array<Record<string, RoomInteriorConfig>>>([]);
  const [redoStack, setRedoStack] = useState<Array<Record<string, RoomInteriorConfig>>>([]);
  const [dirty, setDirty] = useState(false);

  const [level, setLevel] = useState(0);
  const [roomIdx, setRoomIdx] = useState(0);
  const [view, setView] = useState<'Floor plan' | '3D cutaway' | 'Eye level'>('Eye level');
  const [lightingVal, setLightingVal] = useState<string>('Daylight');
  const [beforeAfter, setBeforeAfter] = useState(false);
  const [fullscreenWindow, setFullscreenWindow] = useState(false);
  const [cameraResetToken, setCameraResetToken] = useState(0);

  const [colorTarget, setColorTarget] = useState<ColorTargetKey>('sofaColor');
  const [recentColors, setRecentColors] = useState<string[]>(['#926C15', '#DBB42C', '#F3EEE4']);
  const [selectedFurnitureId, setSelectedFurnitureId] = useState<string | null>(null);
  const [addFurnCat, setAddFurnCat] = useState<FurnitureCategory>('Chairs');

  const floorsTotal = Math.max(1, studioConfig.floors.count || design.floors);
  const floor = Math.min(level, floorsTotal - 1);
  const floorRooms: StudioRoomItem[] = useMemo(() => {
    const matching = studioConfig.rooms.filter((r) => r.floorIndex === floor);
    if (matching.length > 0) return matching;
    return [
      {
        id: `flex-floor-${floor}`,
        type: 'Family lounge',
        label: floor === 0 ? 'Living room' : `Floor ${floor} lounge`,
        floorIndex: floor,
        widthFt: 14,
        depthFt: 12,
        preferredZone: 'Center',
      },
    ];
  }, [studioConfig.rooms, floor]);

  const safeIdx = Math.min(roomIdx, floorRooms.length - 1);
  const activeRoom = floorRooms[safeIdx];
  const activeCfg: RoomInteriorConfig = useMemo(
    () => draftConfigs[activeRoom.id] ?? createRoomInteriorConfig(activeRoom, 'Coastal'),
    [draftConfigs, activeRoom]
  );

  const costReport = useMemo(
    () =>
      calculateInteriorCostEstimate(
        studioConfig.rooms,
        draftConfigs,
        studioConfig.budget.interiorBudgetInr
      ),
    [studioConfig.rooms, draftConfigs, studioConfig.budget.interiorBudgetInr]
  );

  if (!open) return null;

  const commitRoomUpdate = (updater: (cur: RoomInteriorConfig) => RoomInteriorConfig) => {
    setUndoStack((prev) => [...prev.slice(-19), draftConfigs]);
    setRedoStack([]);
    setDirty(true);
    setDraftConfigs((prev) => {
      const current = prev[activeRoom.id] ?? activeCfg;
      const next = updater(current);
      const furniture = next.furniture.map(piece => {
        const key = furnitureColorKey(piece.category);
        return next[key] !== current[key] ? { ...piece, color: next[key] } : piece;
      });
      return { ...prev, [activeRoom.id]: { ...next, furniture } };
    });
  };

  const handleUndo = () => {
    if (!undoStack.length) return;
    const prevSnap = undoStack[undoStack.length - 1];
    setRedoStack((r) => [...r, draftConfigs]);
    setUndoStack((u) => u.slice(0, -1));
    setDraftConfigs(prevSnap);
  };

  const handleRedo = () => {
    if (!redoStack.length) return;
    const nextSnap = redoStack[redoStack.length - 1];
    setUndoStack((u) => [...u, draftConfigs]);
    setRedoStack((r) => r.slice(0, -1));
    setDraftConfigs(nextSnap);
  };

  const handleResetRoom = () => {
    setUndoStack((prev) => [...prev.slice(-19), draftConfigs]);
    setDraftConfigs((prev) => ({
      ...prev,
      [activeRoom.id]: createRoomInteriorConfig(activeRoom, 'Coastal'),
    }));
  };

  const handleResetAll = () => {
    setUndoStack((prev) => [...prev.slice(-19), draftConfigs]);
    const resetMap: Record<string, RoomInteriorConfig> = {};
    for (const rm of studioConfig.rooms) {
      resetMap[rm.id] = createRoomInteriorConfig(rm, 'Coastal');
    }
    setDraftConfigs(resetMap);
    setDirty(false);
  };

  const handleCancelClick = () => {
    if (dirty) {
      const ok = window.confirm(
        'You have unsaved interior design changes. Discard them and return to Building Studio?'
      );
      if (!ok) return;
    }
    onCloseCancel();
  };

  const scheme = design.palette ?? 'Coastal';
  const colors = palettes[scheme];
  const wallFallback =
    design.wallFinish && design.wallFinish !== 'Palette'
      ? wallColors[design.wallFinish]
      : activeCfg.wallColor || colors[0];
  const widthM = activeRoom.widthFt * 0.3048;
  const depthM = activeRoom.depthFt * 0.3048;
  const floorName = (i: number) =>
    i === 0 && !studioConfig.floors.stiltParking
      ? 'Ground floor'
      : `Floor ${i + (studioConfig.floors.stiltParking ? 1 : 0)}`;

  const eveningBool = lightingVal === 'Evening' || lightingVal === 'Night lighting';
  const lightingEnv: LightingEnvironment =
    lightingVal === 'Evening' ? 'Evening light' : (lightingVal as LightingEnvironment);

  // Build normalized floor plan layout coordinates for 2D SVG
  const cols = floorRooms.length >= 4 ? 2 : 1;
  const rows = Math.ceil(floorRooms.length / cols);
  const svgRooms = floorRooms.map((r, i) => {
    const c = i % cols;
    const rw = 1 / cols;
    const rh = 1 / rows;
    const rowIdx = Math.floor(i / cols);
    return { name: r.label, x: c * rw, y: rowIdx * rh, w: rw, h: rh };
  });
  const planScale = 440 / Math.max(design.width, design.depth);
  const planW = design.width * planScale;
  const planD = design.depth * planScale;

  const lowerType = activeRoom.type.toLowerCase();
  const isLiving = lowerType.includes('living') || lowerType.includes('lounge');
  const isBedroom = lowerType.includes('bedroom') || lowerType.includes('master');
  const isKitchen = lowerType.includes('kitchen');
  const isBathroom = lowerType.includes('bathroom');
  const isDining = lowerType.includes('dining');
  const isPooja = lowerType.includes('pooja');

  const selectedPiece = activeCfg.furniture.find((f) => f.id === selectedFurnitureId) ?? null;
  const isPage = mode === 'page';

  const workspaceContent = (
    <section
      role={isPage ? undefined : 'dialog'}
      aria-modal={isPage ? undefined : true}
      aria-label="Interior Design Studio"
      className={
        isPage
          ? 'design-panel interior interior-workspace flex w-full flex-col gap-4 bg-[#FFFFFF] px-3 py-4 sm:px-[2.5%]'
          : `design-panel interior interior-workspace flex flex-col overflow-hidden border border-[#E6DEC8] bg-[#FFFFFF] shadow-2xl ${
              fullscreenWindow
                ? 'h-screen w-screen rounded-none'
                : 'max-h-[96vh] w-full max-w-[1440px] rounded-2xl'
            }`
      }
    >
      {/* TOP HEADER & ACTIONS */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 bg-white px-4 py-3 ${
          isPage
            ? 'rounded-2xl border border-[#E6DEC8] shadow-xs sm:px-5'
            : 'border-b border-[#E6DEC8]'
        }`}
      >
        <div className="flex items-center gap-2.5">
          {onBackToSelection && (
            <button
              type="button"
              onClick={onBackToSelection}
              className="inline-flex items-center gap-1 rounded-lg border border-[#E6DEC8] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1C1710] hover:border-[#926C15] hover:text-[#926C15]"
            >
              <ArrowLeft size={13} /> Back to Interior Design
            </button>
          )}
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#926C15] text-white">
            <Sparkles size={17} />
          </span>
          <div>
            <h1 className="!m-0 !text-base font-bold text-[#1C1710] sm:!text-xl">
              Interior Design Studio
            </h1>
            <p className="!m-0 text-[11px] text-[#6B5E48]">
              {studioConfig.buildingType} · {studioConfig.rooms.length} Configured Rooms ·{' '}
              {activeCfg.style} Theme
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleUndo}
            disabled={!undoStack.length}
            className="inline-flex items-center gap-1 rounded-lg border border-[#E6DEC8] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1C1710] disabled:opacity-40"
          >
            <Undo2 size={13} /> Undo
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={!redoStack.length}
            className="inline-flex items-center gap-1 rounded-lg border border-[#E6DEC8] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1C1710] disabled:opacity-40"
          >
            <Redo2 size={13} /> Redo
          </button>
          <button
            type="button"
            onClick={() => {
              onSaveInterior(draftConfigs, costReport.totalInteriorCostInr);
              setDirty(false);
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-[#926C15] bg-[#FFFFFF] px-2.5 py-1.5 text-xs font-semibold text-[#926C15] hover:bg-[#926C15] hover:text-white"
          >
            <Check size={13} /> Apply Changes
          </button>
          <button
            type="button"
            onClick={() => {
              onSaveInterior(draftConfigs, costReport.totalInteriorCostInr);
              setDirty(false);
            }}
            className="inline-flex items-center gap-1 rounded-lg bg-[#926C15] px-3 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-[#926C15]"
          >
            <Save size={13} /> Save Interior Design
          </button>
          <button
            type="button"
            onClick={() => {
              setDirty(false);
              onReturnToDesign(draftConfigs, costReport.totalInteriorCostInr);
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-[#1C1710] bg-[#926C15] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#DBB42C]"
          >
            Your design
          </button>
          <button
            type="button"
            onClick={handleCancelClick}
            aria-label="Cancel interior editing"
            className="inline-flex items-center gap-1 rounded-lg border border-[#E6DEC8] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#6B5E48] hover:text-[#DBB42C]"
          >
            <X size={13} /> Cancel
          </button>
        </div>
      </div>

      {/* 2-COLUMN SIDE-BY-SIDE SPLIT WORKSPACE (Matching Building Studio Proportions) */}
      <div
        className={`grid min-h-0 flex-1 grid-cols-1 items-start gap-5 ${
          fullscreenWindow ? 'lg:grid-cols-1' : 'lg:grid-cols-[minmax(430px,44%)_minmax(0,1fr)]'
        }`}
      >
        {/* LEFT PANE: SIDE-BY-SIDE INTERIOR REQUIREMENTS, ROOMS, FURNITURE & COST */}
        <aside
          className={`space-y-3 bg-white p-4 shadow-xs ${
            isPage
              ? 'rounded-2xl border border-[#E6DEC8] lg:sticky lg:top-16 lg:max-h-[calc(100vh-120px)] lg:overflow-y-auto'
              : 'border-b border-[#E6DEC8] lg:max-h-[78vh] lg:overflow-y-auto lg:border-b-0 lg:border-r'
          } ${fullscreenWindow ? 'hidden' : ''}`}
        >
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {/* 1. Floor & Room Selection (Full Left-Panel Width with Side-by-Side Dropdowns) */}
            <div className="space-y-2.5 rounded-xl border border-[#E6DEC8] bg-[#FFFFFF]/40 p-3 sm:col-span-2">
              <strong className="block text-xs font-bold uppercase tracking-wider text-[#926C15]">
                1. Floor &amp; Room Selection
              </strong>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="interior-floor-select" className="block text-xs font-semibold text-[#1C1710]">
                    Floor
                  </label>
                  <select
                    id="interior-floor-select"
                    aria-label="Floor"
                    value={floor}
                    onChange={(e) => {
                      setLevel(+e.target.value);
                      setRoomIdx(0);
                    }}
                  >
                    {Array.from({ length: floorsTotal }, (_, i) => (
                      <option key={i} value={i}>
                        {floorName(i)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="interior-room-select" className="block text-xs font-semibold text-[#1C1710]">
                    Room
                  </label>
                  <select
                    id="interior-room-select"
                    aria-label="Room"
                    value={safeIdx}
                    onChange={(e) => setRoomIdx(+e.target.value)}
                  >
                    {floorRooms.map((r, i) => (
                      <option key={r.id} value={i}>
                        {r.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Compact Wrapping Room Selector Pills */}
              <div className="flex flex-wrap gap-1.5">
                {floorRooms.map((r, i) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setRoomIdx(i)}
                    className={`rounded-lg border px-2.5 py-1.5 text-left text-[11px] transition ${
                      i === safeIdx
                        ? 'border-[#926C15] bg-[#926C15] font-bold text-white'
                        : 'border-[#E6DEC8] bg-white font-medium text-[#1C1710] hover:border-[#926C15]'
                    }`}
                  >
                    <span>{r.label}</span>{' '}
                    <span className={i === safeIdx ? 'text-white/80' : 'text-[#6B5E48]'}>
                      ({r.widthFt}×{r.depthFt}&apos;)
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* 2A. Design Finishes (Side by Side Left) */}
            <fieldset className="interior-finishes !m-0 !border-[#E6DEC8] !p-3">
              <legend className="px-1 text-xs font-bold text-[#926C15]">Design finishes</legend>
              <div className="form-grid !gap-2">
                <label>
                  Material palette
                  <select
                    value={scheme}
                    onChange={(e) => {
                      const nextP = e.target.value as NonNullable<Design['palette']>;
                      onDesignChange({ ...design, palette: nextP });
                      const pal = palettes[nextP];
                      commitRoomUpdate((cur) => ({
                        ...cur,
                        wallColor: pal[0],
                        accentWallColor: pal[1],
                        furnitureColor: pal[2],
                      }));
                    }}
                  >
                    {Object.keys(palettes).map((p) => (
                      <option key={p}>{p}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Wall colour
                  <select
                    value={design.wallFinish ?? 'Palette'}
                    onChange={(e) => {
                      const wf = e.target.value as NonNullable<Design['wallFinish']>;
                      onDesignChange({ ...design, wallFinish: wf });
                      commitRoomUpdate((cur) => ({
                        ...cur,
                        wallColor: wf === 'Palette' ? palettes[scheme][0] : wallColors[wf],
                      }));
                    }}
                  >
                    {(['Palette', 'Ivory', 'Clay', 'Sage'] as const).map((v) => (
                      <option key={v}>{v}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Floor finish
                  <select
                    value={design.floorFinish ?? 'Oak'}
                    onChange={(e) => {
                      const ff = e.target.value as NonNullable<Design['floorFinish']>;
                      onDesignChange({ ...design, floorFinish: ff });
                      commitRoomUpdate((cur) => ({
                        ...cur,
                        flooringMaterial: ff === 'Stone' ? 'Natural stone' : 'Oak flooring',
                        floorColor: ff === 'Stone' ? '#CFC4B4' : '#C69D76',
                      }));
                    }}
                  >
                    <option>Oak</option>
                    <option>Stone</option>
                  </select>
                </label>
                <label>
                  Furniture
                  <select
                    value={design.furnished === false ? 'Empty' : 'Furnished'}
                    onChange={(e) =>
                      onDesignChange({ ...design, furnished: e.target.value === 'Furnished' })
                    }
                  >
                    <option>Furnished</option>
                    <option>Empty</option>
                  </select>
                </label>
                <label className="span-two">
                  Living area layout
                  <select
                    value={design.openLiving === false ? 'compact' : 'open'}
                    onChange={(e) =>
                      onDesignChange({ ...design, openLiving: e.target.value === 'open' })
                    }
                  >
                    <option value="open">Open living</option>
                    <option value="compact">Compact living</option>
                  </select>
                </label>
              </div>
            </fieldset>

            {/* 2B. Interior Style & Targeted Colors (Side by Side Right) */}
            <div className="space-y-2.5 rounded-xl border border-[#E6DEC8] bg-[#FFFFFF]/40 p-3">
              <div className="space-y-1">
                <strong className="flex items-center gap-1 text-xs font-bold text-[#1C1710]">
                  <Layers size={13} className="text-[#926C15]" /> Interior Style (13)
                </strong>
                <select
                  aria-label="Interior theme style"
                  value={activeCfg.style}
                  onChange={(e) => {
                    const st = e.target.value as InteriorStyle;
                    const next = createRoomInteriorConfig(activeRoom, st);
                    commitRoomUpdate(() => next);
                  }}
                >
                  {(Object.keys(INTERIOR_STYLES) as InteriorStyle[]).map((st) => (
                    <option key={st}>{st}</option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5 border-t border-[#E6DEC8] pt-2">
                <strong className="flex items-center gap-1 text-xs font-bold text-[#1C1710]">
                  <Paintbrush size={13} className="text-[#926C15]" /> Targeted Object Colors
                </strong>
                <select
                  aria-label="Target color object"
                  value={colorTarget}
                  onChange={(e) => setColorTarget(e.target.value as ColorTargetKey)}
                >
                  {COLOR_TARGETS.map(([key, label]) => (
                    <option key={key} value={key}>
                      {label}
                    </option>
                  ))}
                </select>

                <div className="flex flex-wrap items-center gap-1">
                  {COLOR_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      aria-label={`Apply color ${hex}`}
                      onClick={() => {
                        commitRoomUpdate((cur) => ({ ...cur, [colorTarget]: hex }));
                        setRecentColors((rc) => [hex, ...rc.filter((x) => x !== hex)].slice(0, 5));
                      }}
                      className={`h-5 w-5 rounded-full border ${
                        activeCfg[colorTarget] === hex
                          ? 'scale-110 ring-2 ring-[#926C15]'
                          : 'border-black/15'
                      }`}
                      style={{ background: hex }}
                    />
                  ))}
                  <input
                    type="color"
                    aria-label="Custom HEX color picker"
                    value={(activeCfg[colorTarget] as string) || '#926C15'}
                    onChange={(e) => {
                      const hex = e.target.value;
                      commitRoomUpdate((cur) => ({ ...cur, [colorTarget]: hex }));
                    }}
                    className="!h-7 !w-8 !p-0.5"
                  />
                  <input
                    type="text"
                    aria-label="Custom HEX code"
                    value={(activeCfg[colorTarget] as string) || '#926C15'}
                    onChange={(e) =>
                      commitRoomUpdate((cur) => ({ ...cur, [colorTarget]: e.target.value }))
                    }
                    className="!w-20 !px-2 !py-0.5 text-[11px] font-mono"
                  />
                </div>

                {recentColors.length > 0 && (
                  <div className="flex items-center gap-1 text-[10px] text-[#6B5E48]">
                    <span>Recent:</span>
                    {recentColors.map((rc) => (
                      <button
                        key={rc}
                        type="button"
                        onClick={() => commitRoomUpdate((cur) => ({ ...cur, [colorTarget]: rc }))}
                        className="h-3.5 w-3.5 rounded-full border border-black/20"
                        style={{ background: rc }}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* 3. Room-Specific Options, Surfaces & Lighting (Full Left-Panel Width, Multi-Column) */}
            <div className="space-y-2.5 rounded-xl border border-[#E6DEC8] bg-white p-3 text-xs sm:col-span-2">
              <strong className="block text-[#926C15]">
                {activeRoom.type} Configuration, Surfaces &amp; Lighting
              </strong>

              {isLiving && (
                <div className="form-grid">
                  <label>
                    Sofa type
                    <select
                      value={activeCfg.sofaType}
                      onChange={(e) =>
                        commitRoomUpdate((cur) => ({ ...cur, sofaType: e.target.value as SofaType }))
                      }
                    >
                      {[
                        'Two-seater sofa',
                        'Three-seater sofa',
                        'L-shaped sofa',
                        'U-shaped sofa',
                        'Sectional sofa',
                        'Recliner sofa',
                        'Traditional wooden sofa',
                      ].map((s) => (
                        <option key={s}>{s}</option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Upholstery material
                    <select
                      value={activeCfg.sofaUpholstery}
                      onChange={(e) =>
                        commitRoomUpdate((cur) => ({
                          ...cur,
                          sofaUpholstery: e.target.value as MaterialOption,
                        }))
                      }
                    >
                      {MATERIAL_SWATCHES.map((m) => (
                        <option key={m.name}>{m.name}</option>
                      ))}
                    </select>
                  </label>
                  <label className="span-two check-label !mb-0">
                    <input
                      type="checkbox"
                      checked={activeCfg.tvWallUnit}
                      onChange={(e) =>
                        commitRoomUpdate((cur) => ({ ...cur, tvWallUnit: e.target.checked }))
                      }
                    />
                    Include TV feature wall unit
                  </label>
                </div>
              )}

              {isBedroom && (
                <div className="form-grid">
                  <label>
                    Bed type
                    <select
                      value={activeCfg.bedType}
                      onChange={(e) =>
                        commitRoomUpdate((cur) => ({
                          ...cur,
                          bedType: e.target.value as RoomInteriorConfig['bedType'],
                        }))
                      }
                    >
                      <option>King Upholstered</option>
                      <option>Queen Teak</option>
                      <option>Hydraulic Storage</option>
                      <option>Platform Low</option>
                    </select>
                  </label>
                  <label>
                    Wardrobe style
                    <select
                      value={activeCfg.wardrobeStyle}
                      onChange={(e) =>
                        commitRoomUpdate((cur) => ({
                          ...cur,
                          wardrobeStyle: e.target.value as RoomInteriorConfig['wardrobeStyle'],
                        }))
                      }
                    >
                      <option>Floor-to-Ceiling Sliding</option>
                      <option>Fluted Glass + Timber</option>
                      <option>Hinged Classic</option>
                    </select>
                  </label>
                </div>
              )}

              {isKitchen && (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <label>
                    Kitchen layout
                    <select
                      value={activeCfg.kitchenLayoutType}
                      onChange={(e) =>
                        commitRoomUpdate((cur) => ({
                          ...cur,
                          kitchenLayoutType: e.target
                            .value as RoomInteriorConfig['kitchenLayoutType'],
                        }))
                      }
                    >
                      <option>L-shaped modular</option>
                      <option>U-shaped</option>
                      <option>Island counter</option>
                      <option>Parallel</option>
                      <option>Straight</option>
                    </select>
                  </label>
                  <div className="space-y-1.5 pt-1">
                    <label className="check-label !mb-0">
                      <input
                        type="checkbox"
                        checked={activeCfg.hasIsland}
                        onChange={(e) =>
                          commitRoomUpdate((cur) => ({ ...cur, hasIsland: e.target.checked }))
                        }
                      />
                      Central Breakfast Island (+₹78k)
                    </label>
                    <label className="check-label !mb-0">
                      <input
                        type="checkbox"
                        checked={activeCfg.hasChimney}
                        onChange={(e) =>
                          commitRoomUpdate((cur) => ({ ...cur, hasChimney: e.target.checked }))
                        }
                      />
                      Auto-Clean Chimney &amp; Hob (+₹24k)
                    </label>
                  </div>
                </div>
              )}

              {isBathroom && (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <label>
                    Wall tiles
                    <select
                      value={activeCfg.bathWallTiles}
                      onChange={(e) =>
                        commitRoomUpdate((cur) => ({
                          ...cur,
                          bathWallTiles: e.target.value as RoomInteriorConfig['bathWallTiles'],
                        }))
                      }
                    >
                      <option>Travertine Matt</option>
                      <option>Terrazzo Accent</option>
                      <option>White Marble</option>
                    </select>
                  </label>
                  <div className="space-y-1.5 pt-1">
                    <label className="check-label !mb-0">
                      <input
                        type="checkbox"
                        checked={activeCfg.hasShowerEnclosure}
                        onChange={(e) =>
                          commitRoomUpdate((cur) => ({
                            ...cur,
                            hasShowerEnclosure: e.target.checked,
                          }))
                        }
                      />
                      Glass Shower Partition
                    </label>
                    <label className="check-label !mb-0">
                      <input
                        type="checkbox"
                        checked={activeCfg.hasBathtub}
                        onChange={(e) =>
                          commitRoomUpdate((cur) => ({ ...cur, hasBathtub: e.target.checked }))
                        }
                      />
                      Freestanding Alcove Bathtub
                    </label>
                  </div>
                </div>
              )}

              {isDining && (
                <label>
                  Dining table configuration
                  <select
                    value={activeCfg.diningShape}
                    onChange={(e) =>
                      commitRoomUpdate((cur) => ({
                        ...cur,
                        diningShape: e.target.value as RoomInteriorConfig['diningShape'],
                      }))
                    }
                  >
                    <option>Rectangular 6-Seater</option>
                    <option>Round 4-Seater</option>
                    <option>Marble 8-Seater</option>
                  </select>
                </label>
              )}

              {isPooja && (
                <label>
                  Mandir unit architecture
                  <select
                    value={activeCfg.mandirDesign}
                    onChange={(e) =>
                      commitRoomUpdate((cur) => ({
                        ...cur,
                        mandirDesign: e.target.value as RoomInteriorConfig['mandirDesign'],
                      }))
                    }
                  >
                    <option>Carved Burma Teak + Bell Canopy</option>
                    <option>Backlit Onyx + Brass</option>
                    <option>Stone Arch Niches</option>
                  </select>
                </label>
              )}

              <div className="grid grid-cols-2 gap-2 border-t border-[#E6DEC8] pt-2 sm:grid-cols-3">
                <label>
                  Wall finish
                  <select
                    value={activeCfg.wallTreatment}
                    onChange={(e) =>
                      commitRoomUpdate((cur) => ({
                        ...cur,
                        wallTreatment: e.target.value as WallTreatment,
                      }))
                    }
                  >
                    {[
                      'Solid wall color',
                      'Wallpaper',
                      'Textured walls',
                      'Wooden wall panels',
                      'Marble wall panels',
                      'Stone cladding',
                      'Decorative wall design',
                    ].map((wt) => (
                      <option key={wt}>{wt}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Flooring material
                  <select
                    value={activeCfg.flooringMaterial}
                    onChange={(e) =>
                      commitRoomUpdate((cur) => ({
                        ...cur,
                        flooringMaterial: e.target.value as FlooringOption,
                      }))
                    }
                  >
                    {[
                      'Marble',
                      'Granite',
                      'Ceramic tiles',
                      'Vitrified tiles',
                      'Wooden flooring',
                      'Oak flooring',
                      'Laminate flooring',
                      'Vinyl flooring',
                      'Natural stone',
                      'Carpet flooring',
                    ].map((fl) => (
                      <option key={fl}>{fl}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Surface finish
                  <select
                    aria-label="Surface finish"
                    value={activeCfg.floorFinish}
                    onChange={(e) =>
                      commitRoomUpdate((cur) => ({
                        ...cur,
                        floorFinish: e.target.value as FlooringFinish,
                      }))
                    }
                  >
                    <option>Matte</option>
                    <option>Glossy</option>
                    <option>Textured</option>
                  </select>
                </label>
                <div>
                  <label htmlFor="int-ceiling-type">Ceiling type</label>
                  <select
                    id="int-ceiling-type"
                    aria-label="Ceiling type"
                    value={activeCfg.ceilingType}
                    onChange={(e) =>
                      commitRoomUpdate((cur) => ({
                        ...cur,
                        ceilingType: e.target.value as CeilingType,
                      }))
                    }
                  >
                    {[
                      'Plain ceiling',
                      'False ceiling',
                      'Wooden ceiling',
                      'POP ceiling',
                      'Gypsum ceiling',
                      'Cove lighting',
                      'Decorative ceiling',
                    ].map((ct) => (
                      <option key={ct}>{ct}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="int-light-fixture">Primary light fixture</label>
                  <select
                    id="int-light-fixture"
                    aria-label="Primary light fixture"
                    value={activeCfg.lightingFixture}
                    onChange={(e) =>
                      commitRoomUpdate((cur) => ({
                        ...cur,
                        lightingFixture: e.target.value as LightingFixture,
                      }))
                    }
                  >
                    {[
                      'Ceiling lights',
                      'Pendant lights',
                      'Chandeliers',
                      'LED strip lights',
                      'Spotlights',
                      'Wall lights',
                      'Floor lamps',
                      'Table lamps',
                      'Decorative lights',
                      'Natural daylight',
                    ].map((lf) => (
                      <option key={lf}>{lf}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="int-light-temp">Light temp</label>
                  <select
                    id="int-light-temp"
                    aria-label="Light temp"
                    value={activeCfg.lightTemperature}
                    onChange={(e) =>
                      commitRoomUpdate((cur) => ({
                        ...cur,
                        lightTemperature: e.target.value as RoomInteriorConfig['lightTemperature'],
                      }))
                    }
                  >
                    <option>Warm (2700K)</option>
                    <option>Neutral (4000K)</option>
                    <option>Cool (6000K)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-1 pt-1 text-[11px] sm:grid-cols-6">
                {[
                  ['indoorPlants', 'Plants'],
                  ['paintings', 'Wall art'],
                  ['curtains', 'Curtains'],
                  ['rugs', 'Rugs'],
                  ['cushions', 'Cushions'],
                  ['ceilingFan', 'Ceiling fan'],
                ].map(([k, lbl]) => (
                  <label key={k} className="check-label !mb-0">
                    <input
                      type="checkbox"
                      checked={
                        k === 'ceilingFan'
                          ? activeCfg.ceilingFan
                          : activeCfg.decor[k as keyof RoomInteriorConfig['decor']]
                      }
                      onChange={(e) =>
                        commitRoomUpdate((cur) =>
                          k === 'ceilingFan'
                            ? { ...cur, ceilingFan: e.target.checked }
                            : { ...cur, decor: { ...cur.decor, [k]: e.target.checked } }
                        )
                      }
                    />
                    {lbl}
                  </label>
                ))}
              </div>
            </div>

            {/* 4A. Furniture Layout (Side by Side Left) */}
            <div className="space-y-2 rounded-xl border border-[#E6DEC8] bg-white p-3">
              <strong className="block text-[11px] font-bold uppercase tracking-wider text-[#6B5E48]">
                Furniture Layout ({activeCfg.furniture.length})
              </strong>
              <div className="flex gap-1.5">
                <select
                  aria-label="Add furniture item"
                  value={addFurnCat}
                  onChange={(e) => setAddFurnCat(e.target.value as FurnitureCategory)}
                  className="flex-1 text-xs"
                >
                  {(Object.keys(FURNITURE_CATALOG) as FurnitureCategory[]).map((fc) => (
                    <option key={fc}>{fc}</option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    const spec = FURNITURE_CATALOG[addFurnCat];
                    const id = `piece-${Date.now()}`;
                    commitRoomUpdate((cur) => ({
                      ...cur,
                      furniture: [
                        ...cur.furniture,
                        {
                          id,
                          category: addFurnCat,
                          label: addFurnCat.replace(/s$/, ''),
                          style: cur.style,
                          material: MATERIAL_SWATCHES[0].name,
                          color: cur[furnitureColorKey(addFurnCat)],
                          widthFt: spec.widthFt,
                          depthFt: spec.depthFt,
                          heightFt: spec.heightFt,
                          xOffsetFt: Number(((cur.furniture.length % 3) - 1) * 2.2),
                          zOffsetFt: 1.5,
                          rotationDeg: 0,
                          priceInr: spec.basePriceInr,
                        },
                      ],
                    }));
                    setSelectedFurnitureId(id);
                  }}
                  className="inline-flex items-center gap-1 rounded-lg bg-[#926C15] px-2.5 py-1 text-xs font-semibold text-white hover:bg-[#926C15]"
                >
                  <Plus size={12} /> Add
                </button>
              </div>

              <div className="max-h-36 space-y-1.5 overflow-y-auto pr-1">
                {activeCfg.furniture.map((fp) => (
                  <div
                    key={fp.id}
                    className={`rounded-lg border px-2 py-1.5 text-[11px] ${
                      fp.id === selectedFurnitureId
                        ? 'border-[#DBB42C] bg-[#DBB42C]/5'
                        : 'border-[#E6DEC8] bg-[#FFFFFF]/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <button
                        type="button"
                        onClick={() => setSelectedFurnitureId(fp.id)}
                        className="truncate text-left font-semibold text-[#1C1710] hover:text-[#926C15]"
                      >
                        {fp.label} · {formatInr(fp.priceInr)}
                      </button>
                      <button
                        type="button"
                        aria-label={`Remove ${fp.label}`}
                        onClick={() =>
                          commitRoomUpdate((cur) => ({
                            ...cur,
                            furniture: cur.furniture.filter((x) => x.id !== fp.id),
                          }))
                        }
                        className="text-[#6B5E48] hover:text-[#DBB42C]"
                      >
                        <Trash2 size={11} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {selectedPiece && (
                <div className="space-y-1.5 rounded-xl border border-[#926C15]/35 bg-[#FFFFFF] p-2 text-[11px]">
                  <strong className="block text-[#926C15]">
                    Selected: {selectedPiece.label}
                  </strong>
                  <div className="grid grid-cols-2 gap-1.5">
                    <label>
                      Move X (ft)
                      <input
                        type="number"
                        step=".5"
                        min="-8"
                        max="8"
                        value={selectedPiece.xOffsetFt}
                        onChange={(e) =>
                          commitRoomUpdate((cur) => ({
                            ...cur,
                            furniture: cur.furniture.map((x) =>
                              x.id === selectedPiece.id
                                ? { ...x, xOffsetFt: +e.target.value }
                                : x
                            ),
                          }))
                        }
                      />
                    </label>
                    <label>
                      Rotate (°)
                      <input
                        type="number"
                        step="45"
                        min="0"
                        max="315"
                        value={selectedPiece.rotationDeg}
                        onChange={(e) =>
                          commitRoomUpdate((cur) => ({
                            ...cur,
                            furniture: cur.furniture.map((x) =>
                              x.id === selectedPiece.id
                                ? { ...x, rotationDeg: +e.target.value }
                                : x
                            ),
                          }))
                        }
                      />
                    </label>
                    <label>
                      Move Z (ft)
                      <input type="number" step=".5" value={selectedPiece.zOffsetFt}
                        onChange={e => {
                          const zOffsetFt = Number(e.target.value);
                          commitRoomUpdate(cur => ({ ...cur, furniture: cur.furniture.map(piece =>
                            piece.id === selectedPiece.id ? { ...piece, zOffsetFt } : piece) }));
                        }} />
                    </label>
                    <label>
                      Width (ft)
                      <input
                        type="number"
                        step=".5"
                        min="1.5"
                        max="14"
                        value={selectedPiece.widthFt}
                        onChange={(e) =>
                          commitRoomUpdate((cur) => ({
                            ...cur,
                            furniture: cur.furniture.map((x) =>
                              x.id === selectedPiece.id
                                ? { ...x, widthFt: +e.target.value || 3 }
                                : x
                            ),
                          }))
                        }
                      />
                    </label>
                    <label>
                      Piece Color
                      <input
                        type="color"
                        value={selectedPiece.color}
                        onChange={(e) =>
                          commitRoomUpdate((cur) => ({
                            ...cur,
                            furniture: cur.furniture.map((x) =>
                                x.id === selectedPiece.id ? { ...x, color: e.target.value, customColor: true } : x
                            ),
                          }))
                        }
                        className="!h-7 !p-0.5"
                      />
                    </label>
                  </div>
                </div>
              )}
            </div>

            {/* 4B. Interior Cost Estimate (Side by Side Right) */}
            <div className="flex flex-col justify-between rounded-xl border border-[#926C15]/35 bg-[#FFFFFF] p-3 text-xs">
              <div>
                <div className="mb-2 flex items-center justify-between border-b border-[#E6DEC8] pb-2">
                  <strong className="flex items-center gap-1 text-[#926C15]">
                    <IndianRupee size={13} /> Interior Cost Estimate
                  </strong>
                  <strong className="text-sm text-[#1C1710]">
                    {formatInr(costReport.totalInteriorCostInr)}
                  </strong>
                </div>
                <dl className="grid grid-cols-2 gap-x-2 gap-y-1 text-[11px] text-[#6B5E48]">
                  <dt>Furniture ({studioConfig.rooms.length} rooms)</dt>
                  <dd className="text-right font-semibold text-[#1C1710]">
                    {formatInr(costReport.furnitureCostInr)}
                  </dd>
                  <dt>Flooring &amp; Finishes</dt>
                  <dd className="text-right font-semibold text-[#1C1710]">
                    {formatInr(costReport.flooringCostInr)}
                  </dd>
                  <dt>Wall &amp; Panelling</dt>
                  <dd className="text-right font-semibold text-[#1C1710]">
                    {formatInr(costReport.wallFinishingCostInr)}
                  </dd>
                  <dt>Ceiling &amp; Lighting</dt>
                  <dd className="text-right font-semibold text-[#1C1710]">
                    {formatInr(costReport.ceilingCostInr + costReport.lightingCostInr)}
                  </dd>
                  <dt>Kitchen &amp; Bath Fit-out</dt>
                  <dd className="text-right font-semibold text-[#1C1710]">
                    {formatInr(costReport.kitchenInteriorCostInr + costReport.bathroomInteriorCostInr)}
                  </dd>
                  <dt>Decor &amp; Installation (8%)</dt>
                  <dd className="text-right font-semibold text-[#1C1710]">
                    {formatInr(costReport.decorativeCostInr + costReport.installationCostInr)}
                  </dd>
                  <dt className="border-t border-[#E6DEC8] pt-1 font-bold text-[#1C1710]">
                    Selected ({activeRoom.label})
                  </dt>
                  <dd className="border-t border-[#E6DEC8] pt-1 text-right font-bold text-[#926C15]">
                    {formatInr(costReport.costPerRoom[activeRoom.id] ?? 0)}
                  </dd>
                </dl>
              </div>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={handleResetRoom}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#E6DEC8] bg-white px-2 py-1 text-[11px] font-semibold text-[#1C1710]"
                >
                  <RotateCcw size={11} /> Reset Room
                </button>
                <button
                  type="button"
                  onClick={handleResetAll}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#E6DEC8] bg-white px-2 py-1 text-[11px] font-semibold text-[#6B5E48]"
                >
                  Reset All Interior Changes
                </button>
              </div>
            </div>
          </div>
        </aside>

        {/* RIGHT PANE: LARGE INTERACTIVE 3D / EYE-LEVEL / 2D ROOM CANVAS */}
        <div
          className={`order-first flex min-w-0 flex-col justify-between gap-3 bg-white p-4 shadow-xs lg:order-none ${
            isPage ? 'rounded-2xl border border-[#E6DEC8]' : 'lg:overflow-y-auto'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="interior-toolbar !m-0" role="group" aria-label="Interior view">
              {(['Floor plan', '3D cutaway', 'Eye level'] as const).map((modeBtn) => (
                <button
                  key={modeBtn}
                  type="button"
                  aria-pressed={view === modeBtn}
                  onClick={() => setView(modeBtn)}
                >
                  {modeBtn}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <label className="!mb-0 inline-flex items-center gap-1.5 rounded-lg border border-[#E6DEC8] bg-white px-2.5 py-1 text-xs font-semibold text-[#1C1710]">
                Lighting
                <select
                  aria-label="Lighting"
                  value={lightingVal}
                  onChange={(e) => setLightingVal(e.target.value)}
                  className="!m-0 !min-h-0 !border-0 !bg-transparent !p-0 text-xs font-bold text-[#926C15]"
                >
                  <option value="Daylight">Daylight</option>
                  <option value="Evening">Evening light</option>
                  <option value="Night lighting">Night lighting</option>
                  <option value="Warm lighting">Warm lighting</option>
                  <option value="Cool lighting">Cool lighting</option>
                  <option value="Natural lighting">Natural lighting</option>
                </select>
              </label>

              <button
                type="button"
                onClick={() => setBeforeAfter((b) => !b)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition ${
                  beforeAfter
                    ? 'border-[#926C15] bg-[#926C15] text-white'
                    : 'border-[#E6DEC8] bg-white text-[#1C1710]'
                }`}
              >
                <Columns2 size={13} /> Compare Before &amp; After
              </button>

              <button
                type="button"
                onClick={() => setCameraResetToken((t) => t + 1)}
                className="rounded-lg border border-[#E6DEC8] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#1C1710] hover:border-[#926C15]"
              >
                Reset camera
              </button>

              <button
                type="button"
                aria-label="Expand preview canvas"
                onClick={() => setFullscreenWindow((f) => !f)}
                className="rounded-lg border border-[#E6DEC8] bg-white px-2 py-1.5 text-xs font-semibold text-[#1C1710] hover:border-[#926C15]"
              >
                <Expand size={13} />
              </button>
            </div>
          </div>

          <div className="interior-stage flex-1">
            {view === 'Floor plan' ? (
              <svg
                viewBox={`-4 -4 ${planW + 8} ${planD + 8}`}
                role="img"
                aria-label={'Concept room plan, ' + floorName(floor)}
                className="w-full"
              >
                {svgRooms.map((r, i) => (
                  <g
                    key={`${r.name}-${i}`}
                    onClick={() => setRoomIdx(i)}
                    style={{ cursor: 'pointer' }}
                  >
                    <rect
                      x={r.x * planW}
                      y={r.y * planD}
                      width={r.w * planW}
                      height={r.h * planD}
                      fill={i === safeIdx ? activeCfg.floorColor || colors[0] : '#faf7ef'}
                      stroke={colors[1]}
                      strokeWidth={i === safeIdx ? '2.5' : '1.5'}
                    />
                    <text
                      x={(r.x + r.w / 2) * planW}
                      y={(r.y + r.h / 2) * planD}
                      textAnchor="middle"
                      fontSize={Math.min(13, (r.w * planW) / 6, r.h * planD * 0.4)}
                      fontWeight="700"
                      fill="#1C1710"
                    >
                      {r.name}
                    </text>
                  </g>
                ))}
              </svg>
            ) : beforeAfter ? (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                <div>
                  <span className="mb-1 block text-center text-[11px] font-bold uppercase text-[#6B5E48]">
                    Baseline Concept
                  </span>
                  <RoomView
                    name={activeRoom.label}
                    width={widthM}
                    depth={depthM}
                    colors={palettes.Coastal}
                    wall="#dbeae8"
                    stone={false}
                    furnished={true}
                    roomConfig={baseline[activeRoom.id]}
                    evening={eveningBool}
                    lightingMode={lightingEnv}
                    cameraResetToken={cameraResetToken}
                    eyeLevel={view === 'Eye level'}
                  />
                </div>
                <div>
                  <span className="mb-1 block text-center text-[11px] font-bold uppercase text-[#926C15]">
                    Customized ({activeCfg.style})
                  </span>
                  <RoomView
                    name={activeRoom.label}
                    width={widthM}
                    depth={depthM}
                    colors={colors}
                    wall={wallFallback}
                    stone={design.floorFinish === 'Stone'}
                    furnished={design.furnished !== false}
                    evening={eveningBool}
                    eyeLevel={view === 'Eye level'}
                    roomConfig={activeCfg}
                    lightingMode={lightingEnv}
                    cameraResetToken={cameraResetToken}
                    selectedFurnitureId={selectedFurnitureId}
                    onSelectFurniture={setSelectedFurnitureId}
                  />
                </div>
              </div>
            ) : (
              <RoomView
                name={activeRoom.label}
                width={widthM}
                depth={depthM}
                colors={colors}
                wall={wallFallback}
                stone={design.floorFinish === 'Stone'}
                furnished={design.furnished !== false}
                evening={eveningBool}
                eyeLevel={view === 'Eye level'}
                roomConfig={activeCfg}
                lightingMode={lightingEnv}
                cameraResetToken={cameraResetToken}
                selectedFurnitureId={selectedFurnitureId}
                onSelectFurniture={setSelectedFurnitureId}
              />
            )}

            <div className="room-caption">
              <div>
                <strong>{activeRoom.label}</strong>
                <small>
                  {floorName(floor)} · {activeRoom.widthFt} × {activeRoom.depthFt} ft (
                  {widthM.toFixed(1)} × {depthM.toFixed(1)} m)
                </small>
                {view !== 'Floor plan' && <small>Drag to orbit · Scroll or pinch to zoom</small>}
              </div>
              <div className="flex items-center gap-1.5">
                {view !== 'Floor plan' && <a className="text-[11px] text-stone-600 underline" href="/models/interior-credits.txt" target="_blank" rel="noreferrer">Asset credits</a>}
                <button
                  type="button"
                  onClick={() => setRoomIdx((safeIdx + 1) % floorRooms.length)}
                  className="button secondary !px-2.5 !py-1.5 text-xs"
                >
                  Next room →
                </button>
              </div>
            </div>
          </div>

          {/* Summary KPI Strip Under Preview Stage */}
          <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-[#E6DEC8] bg-[#FFFFFF]/40 p-3 sm:grid-cols-4">
            <div>
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#6B5E48]">
                Active Room Area
              </span>
              <strong className="text-sm font-bold text-[#1C1710]">
                {Math.round(activeRoom.widthFt * activeRoom.depthFt)} sq ft
              </strong>
            </div>
            <div>
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#6B5E48]">
                Theme Style
              </span>
              <strong className="text-sm font-bold text-[#1C1710]">{activeCfg.style}</strong>
            </div>
            <div>
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#6B5E48]">
                Flooring / Wall
              </span>
              <strong className="truncate block text-sm font-bold text-[#1C1710]">
                {activeCfg.flooringMaterial}
              </strong>
            </div>
            <div>
              <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#926C15]">
                Total Interior Budget
              </span>
              <strong className="text-sm font-bold text-[#926C15]">
                {formatInr(costReport.totalInteriorCostInr)}
              </strong>
            </div>
          </div>
        </div>
      </div>

      {/* AI Interior Redesign Section */}
      {showAiRedesign && (
        <AiInteriorRedesignSection projectId={projectId} ownerId={ownerId} />
      )}
    </section>
  );

  if (isPage) return workspaceContent;

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center bg-[#76550F]/75 backdrop-blur-xs ${
        fullscreenWindow ? 'p-0' : 'p-1.5 sm:p-4'
      }`}
    >
      {workspaceContent}
    </div>
  );
}
