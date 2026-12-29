import { z } from 'zod';

export type BuildingType = 'Residential' | 'Villa' | 'Apartment' | 'Commercial';
export type FacingDirection = 'North' | 'East' | 'South' | 'West';
export type BudgetTier = 'Economy' | 'Standard' | 'Premium';

export const projectDesignBriefSchema = z.object({
  projectName: z.string().trim().min(1, 'Enter a project name').max(120),
  location: z.string().trim().min(2, 'Enter a plot location').max(200),
  lengthFt: z.number().min(15).max(500),
  widthFt: z.number().min(15).max(500),
  totalAreaSqFt: z.number().min(225).max(250000),
  facing: z.enum(['North', 'East', 'South', 'West']),
  roadAccessFt: z.number().min(10).max(200),
  buildingType: z.enum(['Residential', 'Villa', 'Apartment', 'Commercial']),
  floors: z.number().int().min(1).max(5),
  budgetInr: z.number().min(500000).max(500000000),
  plotDimensionsConfirmed: z.boolean(),
  plotPhotoName: z.string().max(200).optional(),
  plotPhotoSummary: z.string().max(1000).optional(),
  layoutImageName: z.string().max(200).optional(),
  naturalPrompt: z.string().max(2000).default(''),
  bedrooms: z.number().int().min(0).max(12),
  bathrooms: z.number().int().min(1).max(14),
  livingRoom: z.boolean(),
  kitchenDining: z.boolean(),
  balcony: z.boolean(),
  parkingArea: z.boolean(),
  garden: z.boolean(),
  homeOffice: z.boolean(),
  interiorPreference: z.string().max(120),
  exteriorPreference: z.string().max(120),
  vastuPreference: z.string().max(120),
  colorPreference: z.string().max(120),
  customRequirements: z.string().max(1000).default(''),
});

export type ProjectDesignBrief = z.infer<typeof projectDesignBriefSchema>;

export const defaultDesignBrief: ProjectDesignBrief = {
  projectName: 'Telangana Courtyard Residence',
  location: 'Kokapet, Hyderabad, Telangana',
  lengthFt: 50,
  widthFt: 40,
  totalAreaSqFt: 2000,
  facing: 'East',
  roadAccessFt: 40,
  buildingType: 'Villa',
  floors: 2,
  budgetInr: 7500000,
  plotDimensionsConfirmed: false,
  naturalPrompt:
    'I want a modern two-floor building with three bedrooms, a spacious living room, car parking, a small garden, white exterior walls and a modern interior design.',
  bedrooms: 3,
  bathrooms: 3,
  livingRoom: true,
  kitchenDining: true,
  balcony: true,
  parkingArea: true,
  garden: true,
  homeOffice: false,
  interiorPreference: 'Modern Minimal',
  exteriorPreference: 'Contemporary Concrete & Louvers',
  vastuPreference: 'Vastu-aligned (NE entry / SE kitchen)',
  colorPreference: 'Warm White & Ocean Teal',
  customRequirements: '',
};

export type RoomKind =
  | 'living'
  | 'kitchen'
  | 'dining'
  | 'bedroom'
  | 'bathroom'
  | 'office'
  | 'staircase'
  | 'parking'
  | 'balcony'
  | 'garden'
  | 'commercial'
  | 'lobby';

export interface PlanOpening {
  id: string;
  kind: 'door' | 'window';
  wall: 'north' | 'south' | 'east' | 'west';
  offsetPct: number; // 0..1 along wall
  widthFt: number;
}

export interface PlanRoom {
  id: string;
  label: string;
  kind: RoomKind;
  floor: number; // 0-indexed
  xFt: number; // relative to plot origin (0..plotWidthFt)
  yFt: number; // relative to plot origin (0..plotLengthFt)
  widthFt: number;
  depthFt: number;
  flooring: string;
  wallColor: string;
  openings: PlanOpening[];
}

export interface GeneratedBuildingPlan {
  id: string;
  versionLabel: string;
  summary: string;
  buildingType: BuildingType;
  facing: FacingDirection;
  plotWidthFt: number;
  plotLengthFt: number;
  roadAccessFt: number;
  totalPlotAreaSqFt: number;
  footprintWidthFt: number;
  footprintDepthFt: number;
  footprintAreaSqFt: number;
  utilizedPlotPct: number;
  availableOpenAreaSqFt: number;
  builtUpAreaSqFt: number;
  floors: number;
  floorHeightFt: number;
  setbacksFt: { front: number; rear: number; left: number; right: number };
  style: {
    exteriorColor: string;
    accentColor: string;
    wallColor: string;
    interiorTheme: string;
    exteriorTheme: string;
    bedroomFlooring: string;
    livingFlooring: string;
    kitchenStyle: string;
    bathroomStyle: string;
    roofStyle: 'Flat Parapet' | 'Pergola Terrace' | 'Sloped Contemporary' | 'Solar Canopy';
    lightingMode: 'Daylight Natural' | 'Warm Evening';
    vastuNotes: string;
  };
  features: {
    parkingBays: number;
    gardenAreaSqFt: number;
    balconyFloors: number[];
    terraceGarden: boolean;
    rooftopSeating: boolean;
    penthouse: boolean;
    solarPanels: boolean;
    homeOffice: boolean;
  };
  entrance: { label: string; xFt: number; yFt: number; side: FacingDirection };
  exit: { label: string; xFt: number; yFt: number };
  rooms: PlanRoom[];
  aiNotes: string[];
  finalized: boolean;
  updatedAt: string;
}

const COLOR_MAP: Array<{ match: RegExp; exterior: string; accent: string; wall: string; label: string }> = [
  { match: /cream|beige|ivory|brown/i, exterior: '#F5EFE2', accent: '#7A543E', wall: '#FAF6EE', label: 'Cream & Brown' },
  { match: /white|minimal/i, exterior: '#F7F9F8', accent: '#2E4341', wall: '#FFFFFF', label: 'Crisp White & Slate' },
  { match: /teal|ocean|coastal/i, exterior: '#EAF4F2', accent: '#0E8C84', wall: '#F4FAF9', label: 'Mist & Ocean Teal' },
  { match: /terracotta|earth|clay|coral/i, exterior: '#EFE1D6', accent: '#C65D45', wall: '#FBF5F0', label: 'Sand & Terracotta' },
  { match: /charcoal|grey|gray|dark/i, exterior: '#DDE3E4', accent: '#333F42', wall: '#F2F4F5', label: 'Stone Grey & Charcoal' },
  { match: /sage|green|olive/i, exterior: '#E5ECE7', accent: '#486B5A', wall: '#F4F8F5', label: 'Sage & Natural Timber' },
];

export function resolveColorPalette(colorText: string) {
  for (const entry of COLOR_MAP) {
    if (entry.match.test(colorText)) return entry;
  }
  return { exterior: '#F5F7F6', accent: '#0E8C84', wall: '#FCFDFD', label: colorText || 'Warm White & Ocean Teal' };
}

export function applyPromptPreferencesToBrief(brief: ProjectDesignBrief): ProjectDesignBrief {
  const text = `${brief.naturalPrompt} ${brief.customRequirements}`.trim();
  if (!text) return brief;
  const next = { ...brief };

  const bedroomMatch = text.match(/(\d+|one|two|three|four|five|six)\s*(?:bhk|bed\s*rooms?|bedrooms?)/i);
  const wordNum: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6 };
  if (bedroomMatch) {
    const raw = bedroomMatch[1].toLowerCase();
    const val = wordNum[raw] ?? Number(raw);
    if (Number.isFinite(val) && val >= 1 && val <= 10) next.bedrooms = val;
  }

  const floorMatch = text.match(/(\d+|one|two|three|four|five)\s*(?:floor|floors|storey|storeys|story)/i);
  if (floorMatch) {
    const raw = floorMatch[1].toLowerCase();
    const val = wordNum[raw] ?? Number(raw);
    if (Number.isFinite(val) && val >= 1 && val <= 5) next.floors = val;
  }
  if (/\bg\s*\+\s*1\b/i.test(text)) next.floors = Math.max(next.floors, 2);
  if (/\bg\s*\+\s*2\b/i.test(text)) next.floors = Math.max(next.floors, 3);
  if (/parking|garage|car/i.test(text)) next.parkingArea = true;
  if (/garden|lawn|courtyard/i.test(text)) next.garden = true;
  if (/balcon/i.test(text)) next.balcony = true;
  if (/office|study|work from home/i.test(text)) next.homeOffice = true;
  if (/white/i.test(text) && !/cream|brown/i.test(text)) next.colorPreference = 'Crisp White & Slate';
  if (/cream|brown/i.test(text)) next.colorPreference = 'Cream & Brown';
  if (/modern/i.test(text)) next.interiorPreference = 'Modern Minimal';
  return next;
}

export function generateBuildingPlan(
  rawBrief: ProjectDesignBrief,
  options?: { aiNotes?: string[]; livingScaleBoost?: number }
): GeneratedBuildingPlan {
  const brief = applyPromptPreferencesToBrief(rawBrief);
  const plotW = Math.max(18, brief.widthFt);
  const plotL = Math.max(20, brief.lengthFt);
  const totalPlotAreaSqFt = Math.round(brief.totalAreaSqFt || plotW * plotL);

  const frontSetback = brief.roadAccessFt >= 40 ? 6 : 5;
  const rearSetback = 4;
  const sideSetback = plotW >= 38 ? 4 : 3;

  const footprintW = Math.max(12, Number((plotW - sideSetback * 2).toFixed(1)));
  const parkingDepth = brief.parkingArea ? Math.min(11, Math.max(8, plotL * 0.18)) : 0;
  const gardenDepth = brief.garden ? Math.min(8, Math.max(5, plotL * 0.12)) : 0;
  const footprintD = Math.max(
    14,
    Number((plotL - frontSetback - rearSetback - Math.max(0, parkingDepth - frontSetback) * 0.4).toFixed(1))
  );

  const footprintAreaSqFt = Math.round(footprintW * footprintD);
  const builtUpAreaSqFt = Math.round(footprintAreaSqFt * brief.floors);
  const utilizedPlotPct = Math.min(92, Math.round((footprintAreaSqFt / totalPlotAreaSqFt) * 100));
  const availableOpenAreaSqFt = Math.max(0, totalPlotAreaSqFt - footprintAreaSqFt);

  const palette = resolveColorPalette(brief.colorPreference);
  const originX = sideSetback;
  const originY = rearSetback;

  const rooms: PlanRoom[] = [];
  const livingRatio = Math.min(0.62, 0.48 + (options?.livingScaleBoost ?? 0));

  // Distribute bedrooms across floors
  const bedroomsPerFloor: number[] = Array.from({ length: brief.floors }, () => 0);
  if (brief.buildingType !== 'Commercial') {
    for (let i = 0; i < brief.bedrooms; i++) {
      // Prefer placing 1st bedroom on ground floor and remaining upstairs when multi-floor
      const targetFloor = brief.floors === 1 ? 0 : i === 0 ? 0 : 1 + ((i - 1) % (brief.floors - 1));
      bedroomsPerFloor[targetFloor]++;
    }
  }

  for (let f = 0; f < brief.floors; f++) {
    const isGround = f === 0;
    const floorWall = palette.wall;

    // Staircase bay on right-center edge
    const stairW = Number(Math.max(6, footprintW * 0.18).toFixed(1));
    const stairD = Number(Math.max(8, footprintD * 0.24).toFixed(1));
    const stairX = Number((originX + footprintW - stairW).toFixed(1));
    const stairY = Number((originY + footprintD * 0.36).toFixed(1));

    if (brief.floors > 1) {
      rooms.push({
        id: `f${f}-stair`,
        label: isGround ? 'Staircase Up' : 'Staircase Landing',
        kind: 'staircase',
        floor: f,
        xFt: stairX,
        yFt: stairY,
        widthFt: stairW,
        depthFt: stairD,
        flooring: 'Granite Steps',
        wallColor: floorWall,
        openings: [{ id: `f${f}-st-w`, kind: 'window', wall: 'east', offsetPct: 0.5, widthFt: 3 }],
      });
    }

    if (brief.buildingType === 'Commercial') {
      const bayCount = isGround ? 2 : 3;
      const bayW = Number(((footprintW - (brief.floors > 1 ? stairW : 0)) / bayCount).toFixed(1));
      for (let b = 0; b < bayCount; b++) {
        rooms.push({
          id: `f${f}-comm-${b}`,
          label: isGround ? `Retail / Studio Bay ${b + 1}` : `Office Suite ${f}.${b + 1}`,
          kind: 'commercial',
          floor: f,
          xFt: Number((originX + b * bayW).toFixed(1)),
          yFt: originY,
          widthFt: bayW,
          depthFt: Number((footprintD * 0.72).toFixed(1)),
          flooring: 'Vitrified Tile',
          wallColor: floorWall,
          openings: [
            { id: `f${f}-cd-${b}`, kind: 'door', wall: 'south', offsetPct: 0.5, widthFt: 4 },
            { id: `f${f}-cw-${b}`, kind: 'window', wall: 'south', offsetPct: 0.2, widthFt: 5 },
          ],
        });
      }
      rooms.push({
        id: `f${f}-lobby`,
        label: isGround ? 'Reception & Lobby' : 'Conference & Pantry',
        kind: 'lobby',
        floor: f,
        xFt: originX,
        yFt: Number((originY + footprintD * 0.72).toFixed(1)),
        widthFt: footprintW,
        depthFt: Number((footprintD * 0.28).toFixed(1)),
        flooring: 'Polished Quartz',
        wallColor: floorWall,
        openings: [
          { id: `f${f}-ld`, kind: 'door', wall: 'south', offsetPct: 0.5, widthFt: 5 },
          { id: `f${f}-lw`, kind: 'window', wall: 'west', offsetPct: 0.5, widthFt: 4 },
        ],
      });
      continue;
    }

    // Residential / Villa / Apartment floor zoning
    const usableRightW = brief.floors > 1 ? footprintW - stairW : footprintW;
    const frontZoneD = Number((footprintD * livingRatio).toFixed(1));
    const rearZoneD = Number((footprintD - frontZoneD).toFixed(1));

    if (isGround) {
      // Front half: Living + Kitchen & Dining
      const livingW = brief.livingRoom ? Number((usableRightW * 0.62).toFixed(1)) : Number((usableRightW * 0.48).toFixed(1));
      const kitchenW = Number((usableRightW - livingW).toFixed(1));

      if (brief.livingRoom) {
        rooms.push({
          id: `f${f}-living`,
          label: 'Living & Lounge',
          kind: 'living',
          floor: f,
          xFt: originX,
          yFt: Number((originY + rearZoneD).toFixed(1)),
          widthFt: livingW,
          depthFt: frontZoneD,
          flooring: 'Italian Vitrified',
          wallColor: floorWall,
          openings: [
            { id: `f${f}-liv-door`, kind: 'door', wall: 'south', offsetPct: 0.45, widthFt: 4 },
            { id: `f${f}-liv-win`, kind: 'window', wall: 'west', offsetPct: 0.5, widthFt: 5 },
          ],
        });
      }

      if (brief.kitchenDining) {
        rooms.push({
          id: `f${f}-kitchen`,
          label: 'Kitchen & Dining',
          kind: 'kitchen',
          floor: f,
          xFt: Number((originX + livingW).toFixed(1)),
          yFt: Number((originY + rearZoneD).toFixed(1)),
          widthFt: kitchenW,
          depthFt: frontZoneD,
          flooring: 'Anti-Skid Matte Tile',
          wallColor: floorWall,
          openings: [
            { id: `f${f}-kit-win`, kind: 'window', wall: 'east', offsetPct: 0.45, widthFt: 4 },
            { id: `f${f}-kit-door`, kind: 'door', wall: 'west', offsetPct: 0.35, widthFt: 3.5 },
          ],
        });
      }
    } else {
      // Upper floor front half: Family Lounge + Study / Bedrooms / Balcony
      const loungeW = Number((usableRightW * 0.54).toFixed(1));
      rooms.push({
        id: `f${f}-lounge`,
        label: brief.homeOffice ? 'Family Lounge & Study' : 'Upper Family Lounge',
        kind: brief.homeOffice ? 'office' : 'living',
        floor: f,
        xFt: originX,
        yFt: Number((originY + rearZoneD).toFixed(1)),
        widthFt: loungeW,
        depthFt: frontZoneD,
        flooring: 'Italian Vitrified',
        wallColor: floorWall,
        openings: [
          { id: `f${f}-lng-w`, kind: 'window', wall: 'west', offsetPct: 0.5, widthFt: 4.5 },
          { id: `f${f}-lng-d`, kind: 'door', wall: 'south', offsetPct: 0.5, widthFt: 3.5 },
        ],
      });

      const extraZoneW = Number((usableRightW - loungeW).toFixed(1));
      rooms.push({
        id: `f${f}-utility`,
        label: brief.homeOffice ? 'Home Office Suite' : 'Multi-Use Terrace Bay',
        kind: brief.homeOffice ? 'office' : 'lobby',
        floor: f,
        xFt: Number((originX + loungeW).toFixed(1)),
        yFt: Number((originY + rearZoneD).toFixed(1)),
        widthFt: extraZoneW,
        depthFt: frontZoneD,
        flooring: 'Engineered Wood',
        wallColor: floorWall,
        openings: [{ id: `f${f}-ut-w`, kind: 'window', wall: 'south', offsetPct: 0.5, widthFt: 4 }],
      });
    }

    // Rear half: Bedrooms + Attached Bathrooms
    const bedCount = Math.max(0, bedroomsPerFloor[f]);
    const bathOnFloor = Math.max(1, Math.round(brief.bathrooms / brief.floors));
    const bathW = Number(Math.min(7.5, Math.max(5.5, footprintW * 0.16)).toFixed(1));
    const totalBedW = footprintW - bathW * Math.min(2, bathOnFloor);
    const singleBedW = bedCount > 0 ? Number((totalBedW / bedCount).toFixed(1)) : totalBedW;

    for (let b = 0; b < bedCount; b++) {
      const globalBedIdx =
        bedroomsPerFloor.slice(0, f).reduce((acc, n) => acc + n, 0) + b + 1;
      rooms.push({
        id: `f${f}-bed-${b}`,
        label: globalBedIdx === 1 ? 'Master Bedroom' : `Bedroom ${globalBedIdx}`,
        kind: 'bedroom',
        floor: f,
        xFt: Number((originX + b * singleBedW).toFixed(1)),
        yFt: originY,
        widthFt: singleBedW,
        depthFt: rearZoneD,
        flooring: 'Vitrified Tile',
        wallColor: floorWall,
        openings: [
          { id: `f${f}-bd-${b}`, kind: 'door', wall: 'south', offsetPct: 0.5, widthFt: 3 },
          { id: `f${f}-bw-${b}`, kind: 'window', wall: 'north', offsetPct: 0.5, widthFt: 4 },
        ],
      });
    }

    const bathCountRender = Math.min(2, bathOnFloor);
    const bathEachD = Number((rearZoneD / bathCountRender).toFixed(1));
    for (let bt = 0; bt < bathCountRender; bt++) {
      rooms.push({
        id: `f${f}-bath-${bt}`,
        label: bt === 0 ? 'Attached Bath' : 'Common Bath',
        kind: 'bathroom',
        floor: f,
        xFt: Number((originX + totalBedW).toFixed(1)),
        yFt: Number((originY + bt * bathEachD).toFixed(1)),
        widthFt: bathW,
        depthFt: bathEachD,
        flooring: 'Anti-Skid Ceramic',
        wallColor: floorWall,
        openings: [
          { id: `f${f}-btd-${bt}`, kind: 'door', wall: 'west', offsetPct: 0.5, widthFt: 2.5 },
          { id: `f${f}-btw-${bt}`, kind: 'window', wall: 'east', offsetPct: 0.5, widthFt: 2 },
        ],
      });
    }

    // Balcony strip on upper floors
    if (brief.balcony && f > 0) {
      rooms.push({
        id: `f${f}-balcony`,
        label: `Floor ${f + 1} Balcony`,
        kind: 'balcony',
        floor: f,
        xFt: originX,
        yFt: Number((originY + footprintD).toFixed(1)),
        widthFt: Number((footprintW * 0.56).toFixed(1)),
        depthFt: 4.5,
        flooring: 'Exterior Deck Tile',
        wallColor: palette.accent,
        openings: [],
      });
    }

    // Ground floor Parking & Garden zones outside main building footprint
    if (isGround && brief.parkingArea) {
      rooms.push({
        id: 'f0-parking',
        label: 'Car Parking Bay',
        kind: 'parking',
        floor: 0,
        xFt: originX,
        yFt: Number((originY + footprintD + 0.5).toFixed(1)),
        widthFt: Number(Math.min(18, footprintW * 0.52).toFixed(1)),
        depthFt: Number(Math.max(5.5, frontSetback + 1.5).toFixed(1)),
        flooring: 'Paver Blocks',
        wallColor: '#768482',
        openings: [],
      });
    }

    if (isGround && brief.garden) {
      rooms.push({
        id: 'f0-garden',
        label: 'Landscaped Garden',
        kind: 'garden',
        floor: 0,
        xFt: Number((originX + footprintW * 0.54).toFixed(1)),
        yFt: Number((originY + footprintD + 0.5).toFixed(1)),
        widthFt: Number((footprintW * 0.46).toFixed(1)),
        depthFt: Number(Math.max(5, frontSetback + 1).toFixed(1)),
        flooring: 'Natural Lawn',
        wallColor: '#6E9A74',
        openings: [],
      });
    }
  }

  return {
    id: crypto.randomUUID(),
    versionLabel: 'v1.0 · Initial AI Concept',
    summary: `${brief.floors}-floor ${brief.buildingType} concept (${footprintW} × ${footprintD} ft footprint, ${builtUpAreaSqFt.toLocaleString('en-IN')} sq ft built-up) tailored for a ${plotW} × ${plotL} ft ${brief.facing}-facing plot in ${brief.location}.`,
    buildingType: brief.buildingType,
    facing: brief.facing,
    plotWidthFt: plotW,
    plotLengthFt: plotL,
    roadAccessFt: brief.roadAccessFt,
    totalPlotAreaSqFt,
    footprintWidthFt: footprintW,
    footprintDepthFt: footprintD,
    footprintAreaSqFt,
    utilizedPlotPct,
    availableOpenAreaSqFt,
    builtUpAreaSqFt,
    floors: brief.floors,
    floorHeightFt: 10.2,
    setbacksFt: { front: frontSetback, rear: rearSetback, left: sideSetback, right: sideSetback },
    style: {
      exteriorColor: palette.exterior,
      accentColor: palette.accent,
      wallColor: palette.wall,
      interiorTheme: brief.interiorPreference,
      exteriorTheme: brief.exteriorPreference,
      bedroomFlooring: 'Vitrified Tile',
      livingFlooring: 'Italian Vitrified',
      kitchenStyle: 'Standard Countertop',
      bathroomStyle: 'Contemporary Ceramic',
      roofStyle: 'Flat Parapet',
      lightingMode: 'Daylight Natural',
      vastuNotes: brief.vastuPreference,
    },
    features: {
      parkingBays: brief.parkingArea ? (plotW >= 40 ? 2 : 1) : 0,
      gardenAreaSqFt: brief.garden ? Math.round(gardenDepth * footprintW * 0.45) : 0,
      balconyFloors: brief.balcony ? Array.from({ length: Math.max(0, brief.floors - 1) }, (_, i) => i + 1) : [],
      terraceGarden: false,
      rooftopSeating: false,
      penthouse: false,
      solarPanels: false,
      homeOffice: brief.homeOffice,
    },
    entrance: {
      label: 'Main Entrance',
      xFt: Number((originX + footprintW * 0.32).toFixed(1)),
      yFt: Number((originY + footprintD).toFixed(1)),
      side: brief.facing,
    },
    exit: {
      label: 'Rear Utility Exit',
      xFt: Number((originX + footprintW * 0.72).toFixed(1)),
      yFt: originY,
    },
    rooms,
    aiNotes: options?.aiNotes ?? [
      `Placed living & entrance toward the ${brief.facing} road frontage with ${frontSetback} ft setback.`,
      `Balanced ${brief.bedrooms} bedrooms across ${brief.floors} floor(s) with cross-ventilated window bays.`,
      'Conceptual plan only — confirm parcel survey boundaries & municipal setbacks with a licensed architect.',
    ],
    finalized: false,
    updatedAt: new Date().toISOString(),
  };
}

export function applyNaturalLanguageEdit(
  plan: GeneratedBuildingPlan,
  rawCommand: string
): { plan: GeneratedBuildingPlan; changes: string[] } {
  const command = rawCommand.trim();
  if (!command) return { plan, changes: [] };

  let next: GeneratedBuildingPlan = JSON.parse(JSON.stringify(plan));
  const changes: string[] = [];

  // 1. Colour changes
  if (/colou?r|paint|wall|exterior|facade/i.test(command)) {
    const matched = COLOR_MAP.find((c) => c.match.test(command));
    if (matched) {
      next.style.exteriorColor = matched.exterior;
      next.style.accentColor = matched.accent;
      next.style.wallColor = matched.wall;
      next.rooms = next.rooms.map((r) =>
        r.kind === 'parking' || r.kind === 'garden' ? r : { ...r, wallColor: matched.wall }
      );
      changes.push(`Updated exterior and wall colours to ${matched.label}.`);
    }
  }

  // 2. Increase / enlarge living room
  if (/living|lounge/i.test(command) && /increase|bigger|expand|large|spacious/i.test(command)) {
    let adjusted = false;
    next.rooms = next.rooms.map((r) => {
      if (r.kind === 'living') {
        adjusted = true;
        return {
          ...r,
          widthFt: Number(Math.min(next.footprintWidthFt * 0.78, r.widthFt + 3).toFixed(1)),
          depthFt: Number(Math.min(next.footprintDepthFt * 0.65, r.depthFt + 2).toFixed(1)),
        };
      }
      return r;
    });
    if (adjusted) changes.push('Expanded living room dimensions in both 2D floor plan and 3D model.');
  }

  // 3. Modern interior design
  if (/modern interior|interior design|contemporary interior/i.test(command)) {
    next.style.interiorTheme = 'Modern Designer Interior';
    next.style.lightingMode = 'Warm Evening';
    changes.push('Applied Modern Designer Interior finish theme and warm architectural lighting.');
  }

  // 4. Modular kitchen
  if (/modular kitchen|kitchen/i.test(command)) {
    next.style.kitchenStyle = /island/i.test(command) ? 'Island Modular Kitchen' : 'Modular Kitchen';
    next.rooms = next.rooms.map((r) =>
      r.kind === 'kitchen' ? { ...r, label: 'Modular Kitchen & Dining' } : r
    );
    changes.push(`Upgraded kitchen specification to ${next.style.kitchenStyle}.`);
  }

  // 5. Wooden flooring in bedrooms
  if (/wood|timber|parquet/i.test(command) && /floor|bedroom/i.test(command)) {
    next.style.bedroomFlooring = 'Engineered Oak Wood';
    next.rooms = next.rooms.map((r) =>
      r.kind === 'bedroom' ? { ...r, flooring: 'Engineered Oak Wood' } : r
    );
    changes.push('Updated bedroom flooring to Engineered Oak Wood in 2D specs and 3D interiors.');
  }

  // 6. Add another bedroom
  if (/add.*bedroom|another bedroom|extra bedroom/i.test(command)) {
    const existingBeds = next.rooms.filter((r) => r.kind === 'bedroom');
    const targetFloor = next.floors > 1 ? next.floors - 1 : 0;
    const newBedIndex = existingBeds.length + 1;
    const newWidth = Number(Math.max(9.5, next.footprintWidthFt * 0.28).toFixed(1));
    const newDepth = Number(Math.max(10, next.footprintDepthFt * 0.34).toFixed(1));
    next.rooms.push({
      id: `f${targetFloor}-bed-extra-${Date.now()}`,
      label: `Bedroom ${newBedIndex}`,
      kind: 'bedroom',
      floor: targetFloor,
      xFt: Number((next.setbacksFt.left + (existingBeds.length % 2) * newWidth * 0.5).toFixed(1)),
      yFt: next.setbacksFt.rear,
      widthFt: newWidth,
      depthFt: newDepth,
      flooring: next.style.bedroomFlooring,
      wallColor: next.style.wallColor,
      openings: [
        { id: `extra-bd-${Date.now()}`, kind: 'door', wall: 'south', offsetPct: 0.5, widthFt: 3 },
        { id: `extra-bw-${Date.now()}`, kind: 'window', wall: 'north', offsetPct: 0.5, widthFt: 3.5 },
      ],
    });
    changes.push(`Added Bedroom ${newBedIndex} on Floor ${targetFloor + 1}.`);
  }

  // 7. Add balcony (e.g. first floor)
  if (/balcony/i.test(command)) {
    const targetFloor = /ground/i.test(command) ? 0 : Math.min(next.floors - 1, 1);
    if (!next.features.balconyFloors.includes(targetFloor)) {
      next.features.balconyFloors = [...next.features.balconyFloors, targetFloor].sort();
    }
    const alreadyHas = next.rooms.some((r) => r.kind === 'balcony' && r.floor === targetFloor);
    if (!alreadyHas) {
      next.rooms.push({
        id: `f${targetFloor}-balcony-${Date.now()}`,
        label: `Floor ${targetFloor + 1} Balcony`,
        kind: 'balcony',
        floor: targetFloor,
        xFt: next.setbacksFt.left,
        yFt: Number((next.setbacksFt.rear + next.footprintDepthFt).toFixed(1)),
        widthFt: Number((next.footprintWidthFt * 0.6).toFixed(1)),
        depthFt: 5,
        flooring: 'Exterior Deck Tile',
        wallColor: next.style.accentColor,
        openings: [],
      });
    }
    changes.push(`Added balcony deck to Floor ${targetFloor + 1}.`);
  }

  // 8. Add another floor
  if (/add.*floor|another floor|extra floor/i.test(command) && next.floors < 5) {
    const newFloor = next.floors;
    next.floors += 1;
    next.builtUpAreaSqFt = Math.round(next.footprintAreaSqFt * next.floors);
    next.rooms.push({
      id: `f${newFloor}-suite`,
      label: `Floor ${newFloor + 1} Penthouse Lounge`,
      kind: 'living',
      floor: newFloor,
      xFt: next.setbacksFt.left,
      yFt: next.setbacksFt.rear,
      widthFt: Number((next.footprintWidthFt * 0.65).toFixed(1)),
      depthFt: Number((next.footprintDepthFt * 0.65).toFixed(1)),
      flooring: next.style.livingFlooring,
      wallColor: next.style.wallColor,
      openings: [
        { id: `f${newFloor}-d`, kind: 'door', wall: 'south', offsetPct: 0.5, widthFt: 3.5 },
        { id: `f${newFloor}-w`, kind: 'window', wall: 'east', offsetPct: 0.5, widthFt: 5 },
      ],
    });
    changes.push(`Added Floor ${newFloor + 1} (${next.builtUpAreaSqFt.toLocaleString('en-IN')} sq ft total built-up).`);
  }

  // 9. Roof / Solar / Terrace garden / Garden / Parking
  if (/solar/i.test(command)) {
    next.features.solarPanels = true;
    next.style.roofStyle = 'Solar Canopy';
    changes.push('Added rooftop solar array to the 3D roof deck.');
  }
  if (/terrace garden|rooftop/i.test(command)) {
    next.features.terraceGarden = true;
    next.features.rooftopSeating = true;
    next.style.roofStyle = 'Pergola Terrace';
    changes.push('Added rooftop pergola seating and landscaped terrace planters.');
  }
  if (/parking/i.test(command)) {
    next.features.parkingBays = Math.min(4, next.features.parkingBays + 1);
    changes.push(`Expanded parking capacity to ${next.features.parkingBays} bays.`);
  }

  if (!changes.length) {
    next.aiNotes = [`Custom brief applied: "${command}"`, ...next.aiNotes.slice(0, 3)];
    changes.push(`Recorded design instruction: "${command}".`);
  } else {
    next.aiNotes = [changes.join(' '), ...next.aiNotes.slice(0, 3)];
  }

  next.updatedAt = new Date().toISOString();
  next.finalized = false;
  return { plan: next, changes };
}

export interface MaterialItem {
  id: string;
  name: string;
  quantity: number;
  unit: string;
  unitPriceInr: number;
  totalCostInr: number;
  category: 'Structural' | 'MEP' | 'Finishing';
}

export interface WorkforceTrade {
  trade: string;
  phaseFocus: string;
  workers: number;
  workingDays: number;
  dailyWageInr: number;
  totalCostInr: number;
}

export interface ConstructionEstimate {
  tier: BudgetTier;
  builtUpAreaSqFt: number;
  priceSource: string;
  lastUpdated: string;
  assumptions: string[];
  workforce: WorkforceTrade[];
  totalLabourDays: number;
  totalLabourCostInr: number;
  materials: MaterialItem[];
  totalMaterialCostInr: number;
  interiorDesignCostInr: number;
  mepAndTransportCostInr: number;
  taxesAndContingencyInr: number;
  additionalExpensesInr: number;
  totalEstimatedCostInr: number;
  costPerSqFtInr: number;
  budgetTargetInr: number;
  budgetDeltaInr: number; // positive = remaining, negative = exceeded
}

const DEFAULT_MATERIAL_RATES: Record<BudgetTier, Record<string, number>> = {
  Economy: {
    cement: 365,
    sand: 58,
    steel: 64,
    bricks: 9,
    concrete: 4600,
    aggregates: 44,
    tiles: 52,
    paint: 240,
    electrical: 110,
    plumbing: 95,
    doorsWindows: 12500,
    wood: 1550,
    roofing: 75,
    interior: 260,
  },
  Standard: {
    cement: 395,
    sand: 66,
    steel: 70,
    bricks: 11,
    concrete: 5200,
    aggregates: 50,
    tiles: 85,
    paint: 330,
    electrical: 155,
    plumbing: 135,
    doorsWindows: 18500,
    wood: 2150,
    roofing: 105,
    interior: 440,
  },
  Premium: {
    cement: 430,
    sand: 75,
    steel: 76,
    bricks: 13,
    concrete: 5900,
    aggregates: 58,
    tiles: 155,
    paint: 460,
    electrical: 225,
    plumbing: 195,
    doorsWindows: 28000,
    wood: 3100,
    roofing: 155,
    interior: 780,
  },
};

export function computeConstructionEstimate(
  plan: GeneratedBuildingPlan,
  brief: ProjectDesignBrief,
  tier: BudgetTier,
  customUnitRates?: Record<string, number>
): ConstructionEstimate {
  const area = Math.max(400, plan.builtUpAreaSqFt);
  const floors = plan.floors;
  const locationFactor = /hyderabad|kokapet|jubilee|gandipet|narsingi|banjara/i.test(brief.location)
    ? 1.07
    : 1.0;
  const tierMult = tier === 'Economy' ? 0.85 : tier === 'Premium' ? 1.32 : 1.0;
  const baseRates = DEFAULT_MATERIAL_RATES[tier];
  const r = (key: string) => Math.max(1, customUnitRates?.[key] ?? Math.round(baseRates[key] * locationFactor));

  const doorWinCount = Math.max(
    10,
    plan.rooms.reduce((acc, rm) => acc + rm.openings.length, 0) + floors * 4
  );

  const materialsRaw: Array<Omit<MaterialItem, 'totalCostInr'>> = [
    { id: 'cement', name: 'Cement (OPC/PPC 50kg)', quantity: Math.round(area * 0.42), unit: 'bags', unitPriceInr: r('cement'), category: 'Structural' },
    { id: 'sand', name: 'River / M-Sand', quantity: Math.round(area * 1.85), unit: 'cu ft', unitPriceInr: r('sand'), category: 'Structural' },
    { id: 'steel', name: 'TMT Reinforcement Steel', quantity: Math.round(area * 4.1), unit: 'kg', unitPriceInr: r('steel'), category: 'Structural' },
    { id: 'bricks', name: 'AAC Blocks / Red Bricks', quantity: Math.round(area * 9.5), unit: 'nos', unitPriceInr: r('bricks'), category: 'Structural' },
    { id: 'concrete', name: 'Ready-Mix Concrete (M25)', quantity: Math.round(area * 0.042), unit: 'm³', unitPriceInr: r('concrete'), category: 'Structural' },
    { id: 'aggregates', name: 'Crushed Stone Aggregates', quantity: Math.round(area * 1.35), unit: 'cu ft', unitPriceInr: r('aggregates'), category: 'Structural' },
    { id: 'tiles', name: plan.style.bedroomFlooring.includes('Wood') ? 'Vitrified Tiles & Wood Flooring' : 'Floor & Wall Tiles', quantity: Math.round(area * 1.12), unit: 'sq ft', unitPriceInr: r('tiles'), category: 'Finishing' },
    { id: 'paint', name: 'Exterior & Interior Paint + Primer', quantity: Math.round(area * 0.22), unit: 'litres', unitPriceInr: r('paint'), category: 'Finishing' },
    { id: 'electrical', name: 'Electrical Conduits, Wiring & DB', quantity: Math.round(area), unit: 'sq ft eq.', unitPriceInr: r('electrical'), category: 'MEP' },
    { id: 'plumbing', name: 'CPVC/UPVC Plumbing & Sanitary', quantity: Math.round(area), unit: 'sq ft eq.', unitPriceInr: r('plumbing'), category: 'MEP' },
    { id: 'doorsWindows', name: 'Doors & UPVC/Timber Windows', quantity: doorWinCount, unit: 'units', unitPriceInr: r('doorsWindows'), category: 'Finishing' },
    { id: 'wood', name: 'Carpentry & Structural Timber', quantity: Math.round(area * 0.055), unit: 'cu ft', unitPriceInr: r('wood'), category: 'Finishing' },
    { id: 'roofing', name: plan.features.solarPanels ? 'Waterproofing, Roof & Solar Prep' : 'Roofing & Waterproofing', quantity: Math.round(plan.footprintAreaSqFt * (plan.features.solarPanels ? 1.35 : 1.05)), unit: 'sq ft', unitPriceInr: r('roofing'), category: 'Structural' },
    { id: 'interior', name: `${plan.style.kitchenStyle} & Wardrobe Package`, quantity: Math.round(area * 0.55), unit: 'sq ft', unitPriceInr: r('interior'), category: 'Finishing' },
  ];

  const materials: MaterialItem[] = materialsRaw.map((m) => ({
    ...m,
    totalCostInr: Math.round(m.quantity * m.unitPriceInr),
  }));

  const scale = Math.max(0.75, area / 1800);
  const floorFactor = 1 + (floors - 1) * 0.14;
  const workforceDefs: Array<[string, string, number, number, number]> = [
    ['Civil engineers', 'Foundation, Structural & QA', 1, Math.round(95 * scale), 1850],
    ['Site supervisors', 'Daily Site Coordination', 1, Math.round(180 * scale), 1250],
    ['Architects', 'Design Drawings & Inspections', 1, Math.round(32 * scale), 2600],
    ['Masons', 'Foundation, Masonry & Plaster', Math.max(4, Math.round(5 * scale)), Math.round(85 * floorFactor), 980],
    ['General labourers', 'Excavation, Curing & Shifting', Math.max(6, Math.round(8 * scale)), Math.round(115 * scale), 680],
    ['Steel workers', 'Bar Bending & Reinforcement', Math.max(2, Math.round(3 * scale)), Math.round(45 * floorFactor), 1020],
    ['Electricians', 'Conduiting, Wiring & Fixtures', Math.max(2, Math.round(2 * scale)), Math.round(40 * scale), 1050],
    ['Plumbers', 'Waterlines, Drainage & Sanitary', Math.max(2, Math.round(2 * scale)), Math.round(38 * scale), 1050],
    ['Carpenters', 'Formwork, Doors & Joinery', Math.max(2, Math.round(3 * scale)), Math.round(52 * scale * tierMult), 1080],
    ['Tile workers', 'Flooring & Bathroom Tiling', Math.max(2, Math.round(3 * scale)), Math.round(36 * scale), 1040],
    ['Painters', 'Putty, Primer & Exterior Coat', Math.max(2, Math.round(3 * scale)), Math.round(34 * scale), 920],
  ];

  const workforce: WorkforceTrade[] = workforceDefs.map(([trade, phaseFocus, workers, workingDays, wage]) => {
    const adjustedWage = Math.round(wage * locationFactor * (tier === 'Premium' ? 1.12 : 1));
    return {
      trade,
      phaseFocus,
      workers,
      workingDays,
      dailyWageInr: adjustedWage,
      totalCostInr: Math.round(workers * workingDays * adjustedWage),
    };
  });

  const totalLabourCostInr = workforce.reduce((s, w) => s + w.totalCostInr, 0);
  const totalLabourDays = workforce.reduce((s, w) => s + w.workers * w.workingDays, 0);

  const structuralMatCost = materials
    .filter((m) => m.category === 'Structural')
    .reduce((s, m) => s + m.totalCostInr, 0);
  const interiorItem = materials.find((m) => m.id === 'interior');
  const interiorDesignCostInr = interiorItem?.totalCostInr ?? 0;
  const mepMaterialsCost = materials
    .filter((m) => m.category === 'MEP')
    .reduce((s, m) => s + m.totalCostInr, 0);
  const finishingCoreCost = materials
    .filter((m) => m.category === 'Finishing' && m.id !== 'interior')
    .reduce((s, m) => s + m.totalCostInr, 0);

  const totalMaterialCostInr = structuralMatCost + finishingCoreCost;
  const transportCostInr = Math.round((totalMaterialCostInr + mepMaterialsCost) * 0.045);
  const mepAndTransportCostInr = mepMaterialsCost + transportCostInr;
  const subtotal = totalMaterialCostInr + totalLabourCostInr + interiorDesignCostInr + mepAndTransportCostInr;
  const taxesAndContingencyInr = Math.round(subtotal * 0.09);
  const additionalExpensesInr = mepAndTransportCostInr + taxesAndContingencyInr;
  const totalEstimatedCostInr = subtotal + taxesAndContingencyInr;
  const costPerSqFtInr = Math.round(totalEstimatedCostInr / area);

  return {
    tier,
    builtUpAreaSqFt: area,
    priceSource: 'Indicative Regional Cost Benchmarks (user-editable unit rates)',
    lastUpdated: '2026-12-01',
    assumptions: [
      `Built-up area: ${area.toLocaleString('en-IN')} sq ft across ${floors} floor(s); location multiplier ${locationFactor.toFixed(2)}×.`,
      'Indicative planning rates only — verify against live contractor BOQs, geotechnical soil reports, and municipal GST invoices.',
      'Taxes & contingency allowance (~9%) includes site logistics, permit prep, and material buffer.',
    ],
    workforce,
    totalLabourDays,
    totalLabourCostInr,
    materials,
    totalMaterialCostInr,
    interiorDesignCostInr,
    mepAndTransportCostInr,
    taxesAndContingencyInr,
    additionalExpensesInr,
    totalEstimatedCostInr,
    costPerSqFtInr,
    budgetTargetInr: brief.budgetInr,
    budgetDeltaInr: brief.budgetInr - totalEstimatedCostInr,
  };
}

export interface TimelinePhaseItem {
  id: string;
  order: number;
  name: string;
  durationDays: number;
  startOffsetDays: number;
  endOffsetDays: number;
  startDate: string;
  endDate: string;
  workforceCount: number;
  estimatedCostInr: number;
  dependencies: string[];
}

export interface ConstructionTimelineReport {
  startDate: string;
  completionDate: string;
  totalDurationDays: number;
  totalDurationMonths: number;
  weatherBufferDays: number;
  phases: TimelinePhaseItem[];
}

function addCalendarDays(startIso: string, offsetDays: number): string {
  const d = new Date(`${startIso}T00:00:00Z`);
  if (!Number.isFinite(d.getTime())) return startIso;
  d.setUTCDate(d.getUTCDate() + Math.max(0, Math.round(offsetDays)));
  return d.toISOString().slice(0, 10);
}

export function computeConstructionTimeline(
  plan: GeneratedBuildingPlan,
  estimate: ConstructionEstimate,
  options?: { startDate?: string; weatherBufferDays?: number; workforceFactor?: number; materialDelayDays?: number }
): ConstructionTimelineReport {
  const startDate = options?.startDate || '2027-01-15';
  const weatherBufferDays = options?.weatherBufferDays ?? 12;
  const workforceFactor = options?.workforceFactor ?? 1.0;
  const materialDelayDays = options?.materialDelayDays ?? 0;

  const areaScale = Math.max(0.75, plan.builtUpAreaSqFt / 2000);
  const floorMult = 1 + (plan.floors - 1) * 0.22;
  const speed = 1 / Math.max(0.6, workforceFactor);
  const totalCost = estimate.totalEstimatedCostInr;

  const rawDefs: Array<{
    id: string;
    name: string;
    baseDays: number;
    workers: number;
    costShare: number;
    deps: string[];
  }> = [
    { id: 'planning', name: 'Planning and approvals', baseDays: 20, workers: 2, costShare: 0.03, deps: [] },
    { id: 'site-prep', name: 'Site preparation', baseDays: 7 + materialDelayDays, workers: 6, costShare: 0.02, deps: ['Planning and approvals'] },
    { id: 'excavation', name: 'Excavation', baseDays: Math.round(9 * areaScale), workers: 8, costShare: 0.03, deps: ['Site preparation'] },
    { id: 'foundation', name: 'Foundation construction', baseDays: Math.round(22 * areaScale * speed), workers: 11, costShare: 0.13, deps: ['Excavation'] },
    { id: 'structure', name: 'Structural construction', baseDays: Math.round(42 * areaScale * floorMult * speed), workers: 14, costShare: 0.24, deps: ['Foundation construction'] },
    { id: 'walls', name: 'Wall construction', baseDays: Math.round(26 * areaScale * floorMult * speed), workers: 10, costShare: 0.10, deps: ['Structural construction'] },
    { id: 'roofing', name: 'Roofing', baseDays: Math.round(16 * areaScale * speed) + Math.round(weatherBufferDays * 0.4), workers: 9, costShare: 0.07, deps: ['Wall construction'] },
    { id: 'electrical', name: 'Electrical work', baseDays: Math.round(24 * areaScale * speed), workers: 4, costShare: 0.06, deps: ['Wall construction'] },
    { id: 'plumbing', name: 'Plumbing work', baseDays: Math.round(22 * areaScale * speed), workers: 4, costShare: 0.06, deps: ['Wall construction'] },
    { id: 'flooring', name: 'Flooring', baseDays: Math.round(24 * areaScale * floorMult * speed), workers: 6, costShare: 0.09, deps: ['Roofing', 'Plumbing work'] },
    { id: 'interior', name: 'Interior work', baseDays: Math.round(28 * areaScale * speed), workers: 6, costShare: 0.09, deps: ['Electrical work', 'Flooring'] },
    { id: 'painting', name: 'Painting and finishing', baseDays: Math.round(20 * areaScale * speed) + Math.round(weatherBufferDays * 0.6), workers: 6, costShare: 0.05, deps: ['Interior work'] },
    { id: 'handover', name: 'Final inspection and handover', baseDays: 7, workers: 3, costShare: 0.03, deps: ['Painting and finishing'] },
  ];

  const byName = new Map<string, TimelinePhaseItem>();
  const phases: TimelinePhaseItem[] = [];

  rawDefs.forEach((def, idx) => {
    const startOffsetDays =
      def.deps.length === 0
        ? 0
        : Math.max(...def.deps.map((depName) => byName.get(depName)?.endOffsetDays ?? 0));
    const durationDays = Math.max(3, def.baseDays);
    const endOffsetDays = startOffsetDays + durationDays;
    const item: TimelinePhaseItem = {
      id: def.id,
      order: idx + 1,
      name: def.name,
      durationDays,
      startOffsetDays,
      endOffsetDays,
      startDate: addCalendarDays(startDate, startOffsetDays),
      endDate: addCalendarDays(startDate, Math.max(startOffsetDays, endOffsetDays - 1)),
      workforceCount: def.workers,
      estimatedCostInr: Math.round(totalCost * def.costShare),
      dependencies: def.deps,
    };
    byName.set(def.name, item);
    phases.push(item);
  });

  const totalDurationDays = Math.max(...phases.map((p) => p.endOffsetDays));
  const totalDurationMonths = Number((totalDurationDays / 30).toFixed(1));

  return {
    startDate,
    completionDate: addCalendarDays(startDate, totalDurationDays - 1),
    totalDurationDays,
    totalDurationMonths,
    weatherBufferDays,
    phases,
  };
}

export interface ExpansionOptions {
  addFloors: number;
  addRooms: number;
  extendBuildingSqFt: number;
  terraceGarden: boolean;
  rooftopSeating: boolean;
  penthouse: boolean;
  additionalBalconies: boolean;
  expandParking: boolean;
  solarPanels: boolean;
  existingStructure: {
    photoName?: string;
    floorPlanName?: string;
    foundationType: 'Isolated Footing' | 'Combined / Raft' | 'Pile Foundation' | 'Unknown';
    columnGrid: string;
    buildingAgeYears: number;
    loadBearingWall: boolean;
  };
}

export interface ExpansionReport {
  proposedPlan: GeneratedBuildingPlan;
  addedBuiltUpSqFt: number;
  additionalCostInr: number;
  additionalDays: number;
  additionalMonths: number;
  additionalWorkers: number;
  additionalMaterials: Array<{ name: string; quantity: number; unit: string }>;
  structuralIndicators: Array<{
    title: string;
    status: 'Requires Inspection' | 'Feasible Concept' | 'High Load Advisory';
    detail: string;
  }>;
  safetyDisclaimer: string;
}

export function computeExpansionPlan(
  basePlan: GeneratedBuildingPlan,
  brief: ProjectDesignBrief,
  tier: BudgetTier,
  opts: ExpansionOptions
): ExpansionReport {
  const proposed: GeneratedBuildingPlan = JSON.parse(JSON.stringify(basePlan));
  const totalAddedFloors = Math.max(0, opts.addFloors + (opts.penthouse ? 1 : 0));
  const startFloors = basePlan.floors;

  if (opts.extendBuildingSqFt > 0) {
    const extraW = Number(Math.min(8, Math.sqrt(opts.extendBuildingSqFt) * 0.45).toFixed(1));
    proposed.footprintWidthFt = Number(
      Math.min(proposed.plotWidthFt - 4, proposed.footprintWidthFt + extraW).toFixed(1)
    );
    proposed.footprintAreaSqFt = Math.round(proposed.footprintWidthFt * proposed.footprintDepthFt);
    proposed.rooms.push({
      id: `exp-ext-${Date.now()}`,
      label: 'Ground Wing Extension',
      kind: 'living',
      floor: 0,
      xFt: proposed.setbacksFt.left,
      yFt: Number((proposed.setbacksFt.rear + proposed.footprintDepthFt * 0.65).toFixed(1)),
      widthFt: Number(Math.max(10, extraW + 6).toFixed(1)),
      depthFt: Number((proposed.footprintDepthFt * 0.35).toFixed(1)),
      flooring: proposed.style.livingFlooring,
      wallColor: proposed.style.wallColor,
      openings: [{ id: `exp-ext-w`, kind: 'window', wall: 'east', offsetPct: 0.5, widthFt: 4 }],
    });
  }

  for (let i = 0; i < totalAddedFloors; i++) {
    const f = startFloors + i;
    const isPenthouse = opts.penthouse && i === totalAddedFloors - 1;
    const scale = isPenthouse ? 0.68 : 0.92;
    proposed.rooms.push({
      id: `exp-floor-${f}`,
      label: isPenthouse ? 'Penthouse Pavilion & Deck' : `Expanded Floor ${f + 1} Suite`,
      kind: 'bedroom',
      floor: f,
      xFt: proposed.setbacksFt.left,
      yFt: proposed.setbacksFt.rear,
      widthFt: Number((proposed.footprintWidthFt * scale).toFixed(1)),
      depthFt: Number((proposed.footprintDepthFt * scale).toFixed(1)),
      flooring: proposed.style.bedroomFlooring,
      wallColor: proposed.style.wallColor,
      openings: [
        { id: `exp-fd-${f}`, kind: 'door', wall: 'south', offsetPct: 0.5, widthFt: 3.5 },
        { id: `exp-fw-${f}`, kind: 'window', wall: 'east', offsetPct: 0.5, widthFt: 5 },
      ],
    });
  }

  for (let r = 0; r < opts.addRooms; r++) {
    const targetF = Math.max(0, startFloors + totalAddedFloors - 1);
    proposed.rooms.push({
      id: `exp-room-${r}-${Date.now()}`,
      label: `Added Room ${r + 1}`,
      kind: 'bedroom',
      floor: targetF,
      xFt: Number((proposed.setbacksFt.left + (r % 2) * 10).toFixed(1)),
      yFt: Number((proposed.setbacksFt.rear + 10).toFixed(1)),
      widthFt: 11,
      depthFt: 11,
      flooring: proposed.style.bedroomFlooring,
      wallColor: proposed.style.wallColor,
      openings: [{ id: `exp-rm-w-${r}`, kind: 'window', wall: 'north', offsetPct: 0.5, widthFt: 3.5 }],
    });
  }

  if (opts.additionalBalconies) {
    const targetF = Math.max(1, startFloors + totalAddedFloors - 1);
    if (!proposed.features.balconyFloors.includes(targetF)) {
      proposed.features.balconyFloors.push(targetF);
    }
    proposed.rooms.push({
      id: `exp-bal-${Date.now()}`,
      label: `Expansion Balcony`,
      kind: 'balcony',
      floor: targetF,
      xFt: proposed.setbacksFt.left,
      yFt: Number((proposed.setbacksFt.rear + proposed.footprintDepthFt).toFixed(1)),
      widthFt: Number((proposed.footprintWidthFt * 0.58).toFixed(1)),
      depthFt: 5,
      flooring: 'Exterior Deck Tile',
      wallColor: proposed.style.accentColor,
      openings: [],
    });
  }

  if (opts.expandParking) {
    proposed.features.parkingBays = Math.min(5, proposed.features.parkingBays + 1);
  }
  proposed.features.terraceGarden = proposed.features.terraceGarden || opts.terraceGarden;
  proposed.features.rooftopSeating = proposed.features.rooftopSeating || opts.rooftopSeating;
  proposed.features.penthouse = proposed.features.penthouse || opts.penthouse;
  proposed.features.solarPanels = proposed.features.solarPanels || opts.solarPanels;
  if (opts.solarPanels) proposed.style.roofStyle = 'Solar Canopy';
  else if (opts.terraceGarden || opts.rooftopSeating) proposed.style.roofStyle = 'Pergola Terrace';

  proposed.floors = Math.min(6, startFloors + totalAddedFloors);
  const addedBuiltUpSqFt =
    totalAddedFloors * Math.round(proposed.footprintAreaSqFt * (opts.penthouse ? 0.78 : 0.94)) +
    opts.addRooms * 130 +
    opts.extendBuildingSqFt;
  proposed.builtUpAreaSqFt = basePlan.builtUpAreaSqFt + addedBuiltUpSqFt;
  proposed.versionLabel = 'Proposed Future Expansion';

  const baseEst = computeConstructionEstimate(basePlan, brief, tier);
  const expCostFactor = tier === 'Economy' ? 1780 : tier === 'Premium' ? 2850 : 2250;
  const featureAddOn =
    (opts.terraceGarden ? 185000 : 0) +
    (opts.rooftopSeating ? 140000 : 0) +
    (opts.solarPanels ? 260000 : 0) +
    (opts.expandParking ? 125000 : 0) +
    (opts.additionalBalconies ? 145000 : 0);

  const additionalCostInr = Math.max(
    featureAddOn,
    Math.round(addedBuiltUpSqFt * expCostFactor + featureAddOn + (totalAddedFloors > 0 ? baseEst.costPerSqFtInr * 45 : 0))
  );
  const additionalDays = Math.max(
    18,
    Math.round(addedBuiltUpSqFt / 22) + totalAddedFloors * 28 + (opts.solarPanels ? 7 : 0)
  );
  const additionalWorkers = Math.max(4, Math.round(addedBuiltUpSqFt / 160) + totalAddedFloors * 3);

  const additionalMaterials = [
    { name: 'Cement (50kg bags)', quantity: Math.max(20, Math.round(addedBuiltUpSqFt * 0.42)), unit: 'bags' },
    { name: 'TMT Steel Reinforcement', quantity: Math.max(150, Math.round(addedBuiltUpSqFt * 4.2)), unit: 'kg' },
    { name: 'AAC Blocks / Masonry', quantity: Math.max(250, Math.round(addedBuiltUpSqFt * 9.0)), unit: 'nos' },
    { name: 'Waterproofing & Roof Screed', quantity: opts.terraceGarden || opts.rooftopSeating ? Math.round(proposed.footprintAreaSqFt) : Math.round(addedBuiltUpSqFt * 0.3), unit: 'sq ft' },
  ];

  const structuralIndicators: ExpansionReport['structuralIndicators'] = [
    {
      title: 'Foundation Capacity & Soil Bearing',
      status: opts.existingStructure.foundationType === 'Unknown' || totalAddedFloors >= 1 ? 'Requires Inspection' : 'Feasible Concept',
      detail:
        opts.existingStructure.foundationType === 'Unknown'
          ? 'Existing foundation depth and reinforcement are unverified. Core testing and trial pit inspection are required before vertical extension.'
          : `${opts.existingStructure.foundationType} declared. Structural engineer must verify safe bearing capacity for +${totalAddedFloors} floor(s).`,
    },
    {
      title: 'Column Grid & Vertical Continuity',
      status: opts.existingStructure.loadBearingWall && totalAddedFloors > 0 ? 'High Load Advisory' : 'Requires Inspection',
      detail: opts.existingStructure.loadBearingWall
        ? 'Load-bearing masonry walls generally cannot safely carry full extra concrete storeys without independent RCC jacketing or steel framing.'
        : `Declared grid (${opts.existingStructure.columnGrid || 'standard RCC'}). Non-destructive rebound hammer / rebar scan needed on existing columns.`,
    },
    {
      title: 'Age, Slab Thickness & Waterproofing',
      status: opts.existingStructure.buildingAgeYears > 15 ? 'High Load Advisory' : 'Feasible Concept',
      detail: `Declared building age: ${opts.existingStructure.buildingAgeYears} year(s). Terrace gardens and seating require root-barrier waterproofing and drainage slope checks.`,
    },
  ];

  return {
    proposedPlan: proposed,
    addedBuiltUpSqFt,
    additionalCostInr,
    additionalDays,
    additionalMonths: Number((additionalDays / 30).toFixed(1)),
    additionalWorkers,
    additionalMaterials,
    structuralIndicators,
    safetyDisclaimer:
      'Conceptual visualization & preliminary indicators only. Do NOT begin vertical or structural expansion based on a photograph alone — a licensed structural engineer and architect must inspect foundations, columns, soil capacity, and municipal height/FSI rules prior to construction.',
  };
}
