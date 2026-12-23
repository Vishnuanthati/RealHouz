import { calculate, type Design, type Feasibility, type Site } from './engine';
import type { BuildingType, FacingDirection, ProjectDesignBrief } from './design-studio';
import type { ConstructionMaterialRecord, LabourCategoryRecord } from './admin-types';
import {
  createDefaultRooms,
  createInitialStudioConfig,
  type ArchitecturalStyle,
  type StudioConfig,
} from './studio-architect';

export type MeasurementUnit = 'Feet' | 'Metres';
export type RoadFacingDirection = 'North' | 'South' | 'East' | 'West';
export type LandType = 'Residential' | 'Commercial' | 'Mixed Use';
export type LandLevel = 'Flat' | 'Sloped' | 'Uneven';
export type SoilType = 'Known' | 'Unknown';

export type EstimationBuildingType =
  | 'Independent House'
  | 'Villa'
  | 'Apartment'
  | 'Commercial Building'
  | 'Office'
  | 'Hotel'
  | 'Resort'
  | 'Hospital'
  | 'Custom Building';

export type DesignPreference =
  | 'Modern'
  | 'Contemporary'
  | 'Traditional'
  | 'Minimalist'
  | 'Luxury'
  | 'Industrial'
  | 'Custom';

export type ConstructionQuality = 'Basic' | 'Standard' | 'Premium' | 'Luxury';

export interface PlotInput {
  userTotalBudget: number;
  hasPlot: boolean;
  plotName: string;
  plotLocation: string;
  city: string;
  state: string;
  pinCode: string;
  plotLength: number;
  plotWidth: number;
  measurementUnit: MeasurementUnit;
  roadWidthFt: number;
  roadFacing: RoadFacingDirection;
  cornerPlot: boolean;
  roadFacingSides: number;
  landType: LandType;
  landLevel: LandLevel;
  soilType: SoilType;
  soilBearingCapacity?: string;
  waterAvailability: string;
  electricityAvailability: string;
  existingSiteConditions: string;
  // B. Plot Purchase & Land Cost
  plotPurchasePrice: number;
  pricePerSqYd?: number;
  registrationCharges: number;
  stampDuty: number;
  brokerageCharges: number;
  legalVerificationCharges: number;
  otherLandExpenses: number;
}

export interface ConstructionRequirementsInput {
  buildingType: EstimationBuildingType;
  constructionPurpose: string;
  floors: number;
  basementRequired: boolean;
  groundFloorConfig: string;
  firstFloorConfig: string;
  additionalFloorsConfig: string;
  // B. Room Requirements
  bedrooms: number;
  bathrooms: number;
  kitchens: number;
  livingRooms: number;
  diningRooms: number;
  poojaRoom: number;
  studyRoom: number;
  guestRoom: number;
  storeRoom: number;
  balconies: number;
  utilityArea: number;
  servantRoom: number;
  homeOffice: number;
  // C. Building Facilities
  carParkingSpaces: number;
  twoWheelerParking: number;
  liftRequired: boolean;
  staircaseType: 'Straight' | 'Dog-Legged' | 'Spiral' | 'U-Shaped';
  terraceConfig: 'Open Terrace' | 'Covered Pergola' | 'Solar + Garden Terrace';
  garden: boolean;
  swimmingPool: boolean;
  solarPanels: boolean;
  rainwaterHarvesting: boolean;
  cctvSecurity: boolean;
  smartHomeAutomation: boolean;
  // D, E, F, G
  designPreference: DesignPreference;
  constructionQuality: ConstructionQuality;
  totalConstructionBudget: number;
  preferredCostPerSqFt?: number;
  interiorBudget: number;
  materialQualityPreference: string;
  costOptimizationPreference: 'Balanced' | 'Cost-Optimized' | 'Quality-First';
  additionalRequirements: string;
}

export interface AdditionalExpenseItem {
  id: string;
  group:
    | 'Professional Fees'
    | 'Government & Legal Expenses'
    | 'Utility Expenses'
    | 'Special Installations'
    | 'Interior & External Expenses';
  name: string;
  enabled: boolean;
  amount: number;
  note?: string;
}

export interface FeasibilityReport {
  plotAreaSqFt: number;
  plotAreaSqYd: number;
  plotAreaSqM: number;
  widthFt: number;
  lengthFt: number;
  frontSetbackFt: number;
  rearSetbackFt: number;
  leftSetbackFt: number;
  rightSetbackFt: number;
  regulatorySource: 'verified-excerpt' | 'preliminary';
  regulatoryNotice: string;
  regulatoryClause?: string;
  groundCoveragePct: number;
  buildableFootprintSqFt: number;
  builtUpPerFloorSqFt: number;
  totalBuiltUpSqFt: number;
  openSpaceSqFt: number;
  estimatedPermissibleFloorsLabel: string;
  farUtilization: number;
  parkingFeasibility: string;
  roadAccessStatus: string;
  parkingAccessFeasibility: string;
  accessLimitations: string[];
  constraints: string[];
  missingInfo: string[];
  recommendations: string[];
}

export interface EstimationLineItem {
  id: string;
  stage:
    | 'Site Preparation & Groundwork'
    | 'Foundation & Substructure'
    | 'Civil & Structural Work'
    | 'Roofing & Waterproofing'
    | 'Finishing & Flooring'
    | 'Electrical & Plumbing'
    | 'Interior & Fixtures'
    | 'Other Structural & External Work';
  name: string;
  quantity: number;
  unit: string;
  materialRate: number;
  materialCost: number;
  labourRate: number;
  labourCost: number;
  totalCost: number;
  preliminaryAllowance: boolean;
}

export interface MaterialQuantitySummary {
  name: string;
  quantity: number;
  unit: string;
  rate: number;
  totalCost: number;
}

export interface ConstructionEstimationBreakdown {
  items: EstimationLineItem[];
  materialSummary: MaterialQuantitySummary[];
  totals: {
    materialCost: number;
    labourCost: number;
    sitePrepCost: number;
    foundationCost: number;
    civilStructuralCost: number;
    roofingWaterproofingCost: number;
    finishingFlooringCost: number;
    electricalPlumbingCost: number;
    interiorFixturesCost: number;
    externalDevelopmentCost: number;
    baseConstructionTotal: number;
  };
}

export interface ConfigurableRateTable {
  materials: Record<string, number>;
  labour: Record<string, number>;
}

export const defaultPlotInput: PlotInput = {
  userTotalBudget: 6000000,
  hasPlot: true,
  plotName: '',
  plotLocation: '',
  city: '',
  state: 'Telangana',
  pinCode: '',
  plotLength: 50,
  plotWidth: 40,
  measurementUnit: 'Feet',
  roadWidthFt: 30,
  roadFacing: 'East',
  cornerPlot: false,
  roadFacingSides: 1,
  landType: 'Residential',
  landLevel: 'Flat',
  soilType: 'Unknown',
  soilBearingCapacity: '',
  waterAvailability: 'Municipal + Borewell',
  electricityAvailability: '3-Phase Grid Available',
  existingSiteConditions: 'Clear open plot',
  plotPurchasePrice: 0,
  pricePerSqYd: undefined,
  registrationCharges: 0,
  stampDuty: 0,
  brokerageCharges: 0,
  legalVerificationCharges: 0,
  otherLandExpenses: 0,
};

export const defaultRequirementsInput: ConstructionRequirementsInput = {
  buildingType: 'Independent House',
  constructionPurpose: 'Self-use Family Residence',
  floors: 2,
  basementRequired: false,
  groundFloorConfig: 'Parking + Living + Kitchen + 1 Bedroom',
  firstFloorConfig: '2 Bedrooms + Lounge + Balcony',
  additionalFloorsConfig: '',
  bedrooms: 3,
  bathrooms: 3,
  kitchens: 1,
  livingRooms: 1,
  diningRooms: 1,
  poojaRoom: 1,
  studyRoom: 0,
  guestRoom: 0,
  storeRoom: 1,
  balconies: 2,
  utilityArea: 1,
  servantRoom: 0,
  homeOffice: 0,
  carParkingSpaces: 1,
  twoWheelerParking: 2,
  liftRequired: false,
  staircaseType: 'Dog-Legged',
  terraceConfig: 'Open Terrace',
  garden: true,
  swimmingPool: false,
  solarPanels: false,
  rainwaterHarvesting: true,
  cctvSecurity: true,
  smartHomeAutomation: false,
  designPreference: 'Modern',
  constructionQuality: 'Standard',
  totalConstructionBudget: 5500000,
  preferredCostPerSqFt: undefined,
  interiorBudget: 600000,
  materialQualityPreference: 'ISI Certified Grade-A',
  costOptimizationPreference: 'Balanced',
  additionalRequirements: '',
};

export function computePlotMetrics(plot: PlotInput) {
  const factorFt = plot.measurementUnit === 'Metres' ? 3.28084 : 1;
  const lengthFt = Math.max(0, Number(plot.plotLength) || 0) * factorFt;
  const widthFt = Math.max(0, Number(plot.plotWidth) || 0) * factorFt;
  const areaSqFt = Number((lengthFt * widthFt).toFixed(2));
  const areaSqYd = Number((areaSqFt / 9).toFixed(2));
  const areaSqM = Number((areaSqFt * 0.092903).toFixed(2));
  const totalLandAcquisitionCost =
    (Number(plot.plotPurchasePrice) || 0) +
    (Number(plot.registrationCharges) || 0) +
    (Number(plot.stampDuty) || 0) +
    (Number(plot.brokerageCharges) || 0) +
    (Number(plot.legalVerificationCharges) || 0) +
    (Number(plot.otherLandExpenses) || 0);

  return {
    lengthFt,
    widthFt,
    areaSqFt,
    areaSqYd,
    areaSqM,
    totalLandAcquisitionCost,
  };
}

export function computeFeasibilityReport(
  plot: PlotInput,
  req: ConstructionRequirementsInput
): FeasibilityReport {
  const metrics = computePlotMetrics(plot);
  const lengthFt = Math.max(1, metrics.lengthFt);
  const widthFt = Math.max(1, metrics.widthFt);
  const areaSqFt = Math.max(1, metrics.areaSqFt);
  const areaSqM = Math.max(1, metrics.areaSqM);
  const roadFt = Math.max(10, Number(plot.roadWidthFt) || 30);

  // Check if Telangana GO 168 excerpt applies (Independent residential, 100-300 sq.m, road 9-24m)
  const isRes = plot.landType === 'Residential' && (req.buildingType === 'Independent House' || req.buildingType === 'Villa');
  const siteForEngine: Site = {
    width: widthFt,
    depth: lengthFt,
    road: roadFt,
    roadOriginFeet: roadFt,
    unit: 'ft',
    zone: isRes ? 'R1' : 'Other',
    frontage: plot.roadFacing,
    use: isRes ? 'Independent residential' : 'Other',
    address: `${plot.plotLocation}, ${plot.city}, ${plot.state}`,
    survey: plot.plotName || 'MANUAL-PLOT',
    confirmed: true,
    sample: true,
  };
  const engineRes = calculate(siteForEngine, undefined, req.floors * 3.1);

  const M_TO_FT = 3.28084;
  let frontSetbackFt: number;
  let rearSetbackFt: number;
  let leftSetbackFt: number;
  let rightSetbackFt: number;
  let regulatorySource: 'verified-excerpt' | 'preliminary';
  let regulatoryNotice: string;
  let regulatoryClause: string | undefined;

  if (engineRes.status === 'Preliminary Feasibility' && engineRes.front !== undefined && engineRes.side !== undefined && engineRes.rear !== undefined) {
    regulatorySource = 'verified-excerpt';
    frontSetbackFt = Number((engineRes.front * M_TO_FT).toFixed(2));
    rearSetbackFt = Number((engineRes.rear * M_TO_FT).toFixed(2));
    leftSetbackFt = Number((engineRes.side * M_TO_FT).toFixed(2));
    rightSetbackFt = Number((engineRes.side * M_TO_FT).toFixed(2));
    regulatoryNotice =
      'Calculated using historical G.O.Ms.No.168 residential excerpt — subject to local municipal authority verification.';
    regulatoryClause = engineRes.clause;
  } else {
    regulatorySource = 'preliminary';
    frontSetbackFt = roadFt >= 40 ? 10 : 5;
    rearSetbackFt = 3.5;
    leftSetbackFt = 3.5;
    rightSetbackFt = plot.cornerPlot ? 5 : 3.5;
    regulatoryNotice =
      'Preliminary feasibility estimate – subject to local authority verification.';
  }

  const buildWidthFt = Math.max(8, widthFt - leftSetbackFt - rightSetbackFt);
  const buildLengthFt = Math.max(8, lengthFt - frontSetbackFt - rearSetbackFt);
  const buildableFootprintSqFt = Number((buildWidthFt * buildLengthFt).toFixed(0));
  const groundCoveragePct = Number(
    Math.min(85, Math.max(20, (buildableFootprintSqFt / areaSqFt) * 100)).toFixed(1)
  );
  const totalFloors = Math.max(1, req.floors + (req.basementRequired ? 1 : 0));
  const builtUpPerFloorSqFt = buildableFootprintSqFt;
  const totalBuiltUpSqFt = builtUpPerFloorSqFt * req.floors + (req.basementRequired ? Math.round(builtUpPerFloorSqFt * 0.85) : 0);
  const openSpaceSqFt = Math.max(0, Math.round(areaSqFt - buildableFootprintSqFt));
  const farUtilization = Number((totalBuiltUpSqFt / areaSqFt).toFixed(2));

  const estimatedPermissibleFloorsLabel =
    regulatorySource === 'verified-excerpt'
      ? `Up to ${engineRes.maxHeight || 10}m height (subject to local authority verification)`
      : 'Subject to local authority verification';

  const accessLimitations: string[] = [];
  if (roadFt < 20) {
    accessLimitations.push('Narrow road (<20 ft) may restrict heavy concrete mixer & crane access.');
  }
  if (plot.landLevel !== 'Flat') {
    accessLimitations.push(`${plot.landLevel} terrain requires retaining / levelling before foundation.`);
  }

  const constraints: string[] = [];
  if (plot.soilType === 'Unknown') {
    constraints.push('Soil bearing capacity is unknown — geotechnical soil test recommended before footing design.');
  }
  if (req.carParkingSpaces > 0 && buildWidthFt < 18) {
    constraints.push('Narrow buildable width may require stilt parking or tandem layout.');
  }
  if (req.basementRequired && metrics.areaSqYd < 200) {
    constraints.push('Basement excavation on smaller plots requires shoring to protect neighbouring foundations.');
  }

  const missingInfo: string[] = [];
  if (!plot.plotLocation.trim() || !plot.city.trim()) missingInfo.push('Exact plot locality / city');
  if (plot.soilType === 'Unknown') missingInfo.push('Geotechnical soil bearing capacity');
  if (regulatorySource === 'preliminary') missingInfo.push('Verified municipal zoning & local authority setback rules');

  const recommendations: string[] = [
    'Obtain a licensed structural engineer review and local municipal plan sanction before excavation.',
    req.rainwaterHarvesting
      ? 'Integrate a 3,000–5,000 L rainwater harvesting recharge pit in the front/side setback.'
      : 'Consider adding rainwater harvesting in the open setback area.',
  ];
  if (plot.cornerPlot) {
    recommendations.push('Leverage corner plot dual frontage for natural cross-ventilation and separate parking entry.');
  }

  return {
    plotAreaSqFt: metrics.areaSqFt,
    plotAreaSqYd: metrics.areaSqYd,
    plotAreaSqM: Number(areaSqM.toFixed(2)),
    widthFt: Number(widthFt.toFixed(2)),
    lengthFt: Number(lengthFt.toFixed(2)),
    frontSetbackFt,
    rearSetbackFt,
    leftSetbackFt,
    rightSetbackFt,
    regulatorySource,
    regulatoryNotice,
    regulatoryClause,
    groundCoveragePct,
    buildableFootprintSqFt,
    builtUpPerFloorSqFt,
    totalBuiltUpSqFt,
    openSpaceSqFt,
    estimatedPermissibleFloorsLabel,
    farUtilization,
    parkingFeasibility:
      req.carParkingSpaces <= 0
        ? 'No car parking requested'
        : buildWidthFt >= 16
          ? `Feasible for ${req.carParkingSpaces} car(s) + ${req.twoWheelerParking} two-wheeler(s)`
          : 'Tight turning radius — stilt parking recommended',
    roadAccessStatus:
      roadFt >= 30
        ? `Good access (${roadFt} ft abutting road)`
        : roadFt >= 20
          ? `Moderate access (${roadFt} ft road)`
          : `Restricted access (${roadFt} ft narrow road)`,
    parkingAccessFeasibility:
      roadFt >= 24 ? 'Smooth vehicle entry & exit' : 'Requires wider gate splay for vehicle entry',
    accessLimitations,
    constraints,
    missingInfo,
    recommendations,
  };
}

export function buildRateLookupFromAdmin(
  materials: ConstructionMaterialRecord[],
  labour: LabourCategoryRecord[]
): ConfigurableRateTable {
  // Real-world Telangana / Indian residential market rates (normalized per unit)
  const matRates: Record<string, number> = {
    cement: 395, // per 50 kg bag
    steelTonne: 68500, // per Metric Tonne (1,000 kg)
    steel: 68.5, // per kg
    sand: 58, // per cu.ft
    aggregate: 44, // per cu.ft
    bricks: 9, // per standard red clay brick
    concrete: 5650, // per cu.m (M25 RMC)
    tiles: 85, // per sq.ft (Standard GVT vitrified baseline)
    marble: 280, // per sq.ft (Luxury Italian marble)
    paint: 380, // per litre
    elecPoint: 1850, // per electrical circuit/point
    plumbPoint: 4200, // per plumbing fixture point
  };

  for (const m of materials) {
    const n = m.name.toLowerCase();
    const u = (m.unit || '').toLowerCase();
    const cat = (m.category || '').toLowerCase();

    if ((cat === 'cement' || n.includes('cement')) && m.pricePerUnit >= 200 && m.pricePerUnit <= 800) {
      matRates.cement = m.pricePerUnit;
    } else if (cat === 'steel' || n.includes('steel') || n.includes('tmt')) {
      if (u.includes('tonne') || m.pricePerUnit > 2000) {
        matRates.steelTonne = m.pricePerUnit;
        matRates.steel = Number((m.pricePerUnit / 1000).toFixed(2));
      } else if (m.pricePerUnit > 30 && m.pricePerUnit <= 200) {
        matRates.steel = m.pricePerUnit;
        matRates.steelTonne = Math.round(m.pricePerUnit * 1000);
      }
    } else if ((cat === 'sand' || n.includes('sand')) && m.pricePerUnit >= 20 && m.pricePerUnit <= 150) {
      matRates.sand = m.pricePerUnit;
    } else if ((cat === 'aggregates' || n.includes('aggregate')) && m.pricePerUnit >= 20 && m.pricePerUnit <= 150) {
      matRates.aggregate = m.pricePerUnit;
    } else if ((cat === 'bricks' || n.includes('clay brick')) && !n.includes('aac') && m.pricePerUnit >= 5 && m.pricePerUnit <= 25) {
      matRates.bricks = m.pricePerUnit;
    } else if ((cat === 'concrete' || n.includes('ready-mix')) && m.pricePerUnit >= 3500 && m.pricePerUnit <= 9000) {
      matRates.concrete = m.pricePerUnit;
    } else if (n.includes('marble') && m.pricePerUnit >= 180 && m.pricePerUnit <= 600) {
      matRates.marble = m.pricePerUnit;
    } else if ((cat === 'paints' || n.includes('paint')) && m.pricePerUnit >= 180 && m.pricePerUnit <= 800) {
      matRates.paint = m.pricePerUnit;
    } else if (cat.includes('electrical') && u.includes('point') && m.pricePerUnit >= 800 && m.pricePerUnit <= 4000) {
      matRates.elecPoint = m.pricePerUnit;
    } else if (cat.includes('plumbing') && u.includes('point') && m.pricePerUnit >= 1500 && m.pricePerUnit <= 8500) {
      matRates.plumbPoint = m.pricePerUnit;
    }
  }

  const labRates: Record<string, number> = {
    mason: 950,
    helper: 650,
    barBender: 950,
    carpenter: 1000,
    electrician: 1000,
    plumber: 950,
    painter: 850,
    supervisor: 1200,
  };
  for (const l of labour) {
    const n = l.category.toLowerCase();
    if (n.includes('mason')) labRates.mason = l.dailyRateInr;
    else if (n.includes('helper')) labRates.helper = l.dailyRateInr;
    else if (n.includes('bar')) labRates.barBender = l.dailyRateInr;
    else if (n.includes('carpenter')) labRates.carpenter = l.dailyRateInr;
    else if (n.includes('electric')) labRates.electrician = l.dailyRateInr;
    else if (n.includes('plumb')) labRates.plumber = l.dailyRateInr;
    else if (n.includes('paint')) labRates.painter = l.dailyRateInr;
    else if (n.includes('supervis')) labRates.supervisor = l.dailyRateInr;
  }

  return { materials: matRates, labour: labRates };
}

export function computeConstructionEstimation(
  plot: PlotInput,
  req: ConstructionRequirementsInput,
  feasibility: FeasibilityReport,
  rates: ConfigurableRateTable
): ConstructionEstimationBreakdown {
  // Real-world quality multiplier calibrated to Telangana residential turnkey benchmarks:
  // Basic ~₹1,650/sqft | Standard ~₹2,000/sqft | Premium ~₹2,550/sqft | Luxury ~₹3,300/sqft
  const qualityMult =
    req.constructionQuality === 'Basic'
      ? 0.82
      : req.constructionQuality === 'Standard'
        ? 1.0
        : req.constructionQuality === 'Premium'
          ? 1.26
          : 1.62;

  const builtUp = Math.max(200, feasibility.totalBuiltUpSqFt);
  const footprint = Math.max(150, feasibility.buildableFootprintSqFt);
  const plotArea = Math.max(200, feasibility.plotAreaSqFt);
  const floors = Math.max(1, req.floors);
  const perimeterFt = Math.round(2 * (feasibility.widthFt + feasibility.lengthFt));

  // Realistic wall geometry: external + internal partition wall length * 10ft height minus 18% openings
  const bldgSideFt = Math.sqrt(footprint);
  const wallLengthPerFloorFt = bldgSideFt * 4 + bldgSideFt * 2.4;
  const netWallAreaSqFt = Math.round(wallLengthPerFloorFt * 10 * floors * 0.82);

  // Realistic material quantities based on Indian IS civil thumb-rules & dimensions
  const cementBags = Math.round(builtUp * 0.4 + (req.basementRequired ? footprint * 0.15 : 0));
  const steelKg = Math.round(builtUp * (floors >= 3 ? 4.2 : 3.7) + (req.basementRequired ? footprint * 1.4 : 0));
  const steelTonnes = Number((steelKg / 1000).toFixed(2));
  const sandCft = Math.round(builtUp * 1.8);
  const aggregateCft = Math.round(builtUp * 1.35);
  const bricksNos = Math.round(netWallAreaSqFt * 5.2); // ~9-inch external + 4.5-inch internal average
  const concreteM3 = Math.max(12, Math.round(builtUp * 0.036));
  const tilesSqFt = Math.round(builtUp * 0.88 + req.bathrooms * 140);
  const paintLitres = Math.max(35, Math.round(builtUp * 0.16));
  const electricalPoints = Math.max(28, Math.round(builtUp / 24) + req.bedrooms * 6);
  const plumbingPoints = Math.max(10, req.bathrooms * 7 + Math.max(1, req.kitchens) * 4);

  const m = rates.materials;
  const l = rates.labour;

  const tileUnitRate =
    req.constructionQuality === 'Luxury'
      ? m.marble || 280
      : req.constructionQuality === 'Premium'
        ? 140
        : req.constructionQuality === 'Basic'
          ? 62
          : m.tiles || 85;

  // Footing pit excavation (only isolated footing pits unless full basement is requested)
  const excavationCuFt = Math.round(footprint * (req.basementRequired ? 8.5 : 1.35));
  const doorWindowOpenings = Math.max(6, req.bedrooms * 2 + req.bathrooms + 4);
  const compoundWallRft = Math.max(40, perimeterFt - 14); // subtract main gate width

  const items: EstimationLineItem[] = [
    // A. Site Preparation & Groundwork
    {
      id: 'site-clear',
      stage: 'Site Preparation & Groundwork',
      name: 'Site clearing, marking & layout survey',
      quantity: Math.round(plotArea),
      unit: 'sq.ft',
      materialRate: 3,
      materialCost: Math.round(plotArea * 3),
      labourRate: 6,
      labourCost: Math.round(plotArea * 6),
      totalCost: 0,
      preliminaryAllowance: false,
    },
    {
      id: 'excavation',
      stage: 'Site Preparation & Groundwork',
      name: req.basementRequired
        ? `Basement & footing earthwork excavation (${plot.landLevel})`
        : `Footing pit excavation & backfilling (${plot.landLevel})`,
      quantity: excavationCuFt,
      unit: 'cu.ft',
      materialRate: plot.landLevel === 'Flat' ? 5 : 9,
      materialCost: Math.round(excavationCuFt * (plot.landLevel === 'Flat' ? 5 : 9)),
      labourRate: 14,
      labourCost: Math.round(excavationCuFt * 14),
      totalCost: 0,
      preliminaryAllowance: true,
    },
    // B. Foundation & Substructure
    {
      id: 'pcc-footings',
      stage: 'Foundation & Substructure',
      name: 'PCC bed, RCC footings, pedestal columns & plinth beams',
      quantity: Math.max(5, Math.round(concreteM3 * 0.32)),
      unit: 'cu.m',
      materialRate: m.concrete,
      materialCost: Math.round(Math.max(5, Math.round(concreteM3 * 0.32)) * m.concrete),
      labourRate: Math.round(l.mason * 2.2),
      labourCost: Math.round(Math.max(5, Math.round(concreteM3 * 0.32)) * l.mason * 2.2),
      totalCost: 0,
      preliminaryAllowance: true,
    },
    {
      id: 'substructure-steel',
      stage: 'Foundation & Substructure',
      name: 'Substructure Fe550D TMT steel & anti-termite damp-proofing',
      quantity: Math.round(steelKg * 0.28),
      unit: 'kg',
      materialRate: Math.round(m.steel),
      materialCost: Math.round(steelKg * 0.28 * m.steel),
      labourRate: 12,
      labourCost: Math.round(steelKg * 0.28 * 12),
      totalCost: 0,
      preliminaryAllowance: true,
    },
    // C. Civil & Structural Work
    {
      id: 'rcc-superstructure',
      stage: 'Civil & Structural Work',
      name: `RCC columns, beams, floor slabs & ${req.staircaseType} staircase`,
      quantity: Math.max(7, Math.round(concreteM3 * 0.68)),
      unit: 'cu.m',
      materialRate: m.concrete,
      materialCost: Math.round(Math.max(7, Math.round(concreteM3 * 0.68)) * m.concrete + cementBags * 0.45 * m.cement),
      labourRate: Math.round(l.mason * 3.4),
      labourCost: Math.round(builtUp * 115),
      totalCost: 0,
      preliminaryAllowance: true,
    },
    {
      id: 'superstructure-steel',
      stage: 'Civil & Structural Work',
      name: 'Superstructure Fe550D TMT reinforcement steel',
      quantity: Math.round(steelKg * 0.72),
      unit: 'kg',
      materialRate: Math.round(m.steel),
      materialCost: Math.round(steelKg * 0.72 * m.steel),
      labourRate: 13,
      labourCost: Math.round(steelKg * 0.72 * 13),
      totalCost: 0,
      preliminaryAllowance: true,
    },
    {
      id: 'masonry-bricks',
      stage: 'Civil & Structural Work',
      name: 'Red clay brickwork / masonry walls & mortar',
      quantity: bricksNos,
      unit: 'nos',
      materialRate: m.bricks,
      materialCost: Math.round(bricksNos * m.bricks + sandCft * 0.4 * m.sand + cementBags * 0.25 * m.cement),
      labourRate: 5,
      labourCost: Math.round(netWallAreaSqFt * 26),
      totalCost: 0,
      preliminaryAllowance: false,
    },
    // D. Roofing & Waterproofing
    {
      id: 'waterproofing',
      stage: 'Roofing & Waterproofing',
      name: `Terrace cool-roof screed & ${req.bathrooms} bathroom(s) waterproofing`,
      quantity: Math.round(footprint + req.bathrooms * 65),
      unit: 'sq.ft',
      materialRate: Math.round(52 * qualityMult),
      materialCost: Math.round((footprint + req.bathrooms * 65) * 52 * qualityMult),
      labourRate: 26,
      labourCost: Math.round((footprint + req.bathrooms * 65) * 26),
      totalCost: 0,
      preliminaryAllowance: false,
    },
    // E. Finishing & Flooring
    {
      id: 'plaster-paint',
      stage: 'Finishing & Flooring',
      name: 'Internal/external sponge plastering, wall putty, primer & emulsion paint',
      quantity: Math.round(netWallAreaSqFt * 2),
      unit: 'sq.ft',
      materialRate: Math.round(24 * qualityMult),
      materialCost: Math.round(paintLitres * m.paint * qualityMult + netWallAreaSqFt * 2 * 14),
      labourRate: 22,
      labourCost: Math.round(netWallAreaSqFt * 2 * 22),
      totalCost: 0,
      preliminaryAllowance: false,
    },
    {
      id: 'flooring-tiles',
      stage: 'Finishing & Flooring',
      name:
        req.constructionQuality === 'Luxury'
          ? 'Italian marble flooring, granite staircase & designer bath dado'
          : 'Vitrified floor tiles, anti-skid bath tiles & granite counter slabs',
      quantity: tilesSqFt,
      unit: 'sq.ft',
      materialRate: tileUnitRate,
      materialCost: Math.round(tilesSqFt * tileUnitRate),
      labourRate: req.constructionQuality === 'Luxury' ? 65 : 36,
      labourCost: Math.round(tilesSqFt * (req.constructionQuality === 'Luxury' ? 65 : 36)),
      totalCost: 0,
      preliminaryAllowance: false,
    },
    {
      id: 'doors-windows',
      stage: 'Finishing & Flooring',
      name: 'Teak main entrance door, flush internal doors & UPVC sliding windows',
      quantity: doorWindowOpenings,
      unit: 'openings',
      materialRate: Math.round(13500 * qualityMult),
      materialCost: Math.round(doorWindowOpenings * 13500 * qualityMult),
      labourRate: 2200,
      labourCost: Math.round(doorWindowOpenings * 2200),
      totalCost: 0,
      preliminaryAllowance: true,
    },
    // F. Electrical & Plumbing
    {
      id: 'electrical',
      stage: 'Electrical & Plumbing',
      name: 'Concealed FRLS copper wiring, modular switches, MCB DB & earthing',
      quantity: electricalPoints,
      unit: 'points',
      materialRate: Math.round(m.elecPoint * 0.72 * qualityMult),
      materialCost: Math.round(electricalPoints * m.elecPoint * 0.72 * qualityMult),
      labourRate: Math.round(l.electrician * 0.55),
      labourCost: Math.round(electricalPoints * l.electrician * 0.55),
      totalCost: 0,
      preliminaryAllowance: false,
    },
    {
      id: 'plumbing',
      stage: 'Electrical & Plumbing',
      name: 'CPVC/UPVC piping, sanitaryware, CP fittings & overhead water tank',
      quantity: plumbingPoints,
      unit: 'points',
      materialRate: Math.round(m.plumbPoint * 0.78 * qualityMult),
      materialCost: Math.round(plumbingPoints * m.plumbPoint * 0.78 * qualityMult + 22000),
      labourRate: Math.round(l.plumber * 1.15),
      labourCost: Math.round(plumbingPoints * l.plumber * 1.15),
      totalCost: 0,
      preliminaryAllowance: false,
    },
    // G. Interior & Fixtures
    {
      id: 'interior-fixtures',
      stage: 'Interior & Fixtures',
      name: 'Modular kitchen cabinetry, bedroom wardrobes & false ceiling allowance',
      quantity: Math.max(2, req.bedrooms + Math.max(1, req.kitchens)),
      unit: 'rooms',
      materialRate: Math.round(68000 * qualityMult),
      materialCost: Math.round((115000 + req.bedrooms * 52000) * qualityMult),
      labourRate: 16500,
      labourCost: Math.round(Math.max(2, req.bedrooms + 1) * 16500 * qualityMult),
      totalCost: 0,
      preliminaryAllowance: true,
    },
    // H. Other Structural & External Work
    {
      id: 'external-dev',
      stage: 'Other Structural & External Work',
      name: 'Boundary compound wall (5 ft), MS entrance gate & parking paving',
      quantity: compoundWallRft,
      unit: 'rft',
      materialRate: Math.round(680 * qualityMult),
      materialCost: Math.round(compoundWallRft * 680 * qualityMult + 38000),
      labourRate: 320,
      labourCost: Math.round(compoundWallRft * 320),
      totalCost: 0,
      preliminaryAllowance: true,
    },
  ];

  for (const item of items) {
    item.totalCost = item.materialCost + item.labourCost;
  }

  const sumStage = (stage: EstimationLineItem['stage']) =>
    items.filter((i) => i.stage === stage).reduce((s, i) => s + i.totalCost, 0);

  const materialCost = items.reduce((s, i) => s + i.materialCost, 0);
  const labourCost = items.reduce((s, i) => s + i.labourCost, 0);
  const sitePrepCost = sumStage('Site Preparation & Groundwork');
  const foundationCost = sumStage('Foundation & Substructure');
  const civilStructuralCost = sumStage('Civil & Structural Work');
  const roofingWaterproofingCost = sumStage('Roofing & Waterproofing');
  const finishingFlooringCost = sumStage('Finishing & Flooring');
  const electricalPlumbingCost = sumStage('Electrical & Plumbing');
  const interiorFixturesCost = sumStage('Interior & Fixtures');
  const externalDevelopmentCost = sumStage('Other Structural & External Work');
  const baseConstructionTotal = materialCost + labourCost;

  const materialSummary: MaterialQuantitySummary[] = [
    { name: 'Cement (OPC/PPC 50kg)', quantity: cementBags, unit: 'bags', rate: m.cement, totalCost: Math.round(cementBags * m.cement) },
    { name: 'TMT Steel (Fe550D)', quantity: steelTonnes, unit: 'Tonnes', rate: m.steelTonne, totalCost: Math.round(steelTonnes * m.steelTonne) },
    { name: 'River / M-Sand', quantity: sandCft, unit: 'cu.ft', rate: m.sand, totalCost: Math.round(sandCft * m.sand) },
    { name: 'Coarse Aggregates', quantity: aggregateCft, unit: 'cu.ft', rate: m.aggregate, totalCost: Math.round(aggregateCft * m.aggregate) },
    { name: 'Red Clay Bricks', quantity: bricksNos, unit: 'nos', rate: m.bricks, totalCost: Math.round(bricksNos * m.bricks) },
    { name: 'Ready-Mix Concrete (M25)', quantity: concreteM3, unit: 'cu.m', rate: m.concrete, totalCost: Math.round(concreteM3 * m.concrete) },
    { name: req.constructionQuality === 'Luxury' ? 'Marble & Wall Tiles' : 'Vitrified & Wall Tiles', quantity: tilesSqFt, unit: 'sq.ft', rate: tileUnitRate, totalCost: Math.round(tilesSqFt * tileUnitRate) },
    { name: 'Interior & Exterior Paint', quantity: paintLitres, unit: 'litres', rate: m.paint, totalCost: Math.round(paintLitres * m.paint) },
    { name: 'Electrical Wiring & DB', quantity: electricalPoints, unit: 'points', rate: Math.round(m.elecPoint * 0.72 * qualityMult), totalCost: Math.round(electricalPoints * m.elecPoint * 0.72 * qualityMult) },
    { name: 'Plumbing & Sanitary Kit', quantity: plumbingPoints, unit: 'points', rate: Math.round(m.plumbPoint * 0.78 * qualityMult), totalCost: Math.round(plumbingPoints * m.plumbPoint * 0.78 * qualityMult) },
  ];

  return {
    items,
    materialSummary,
    totals: {
      materialCost,
      labourCost,
      sitePrepCost,
      foundationCost,
      civilStructuralCost,
      roofingWaterproofingCost,
      finishingFlooringCost,
      electricalPlumbingCost,
      interiorFixturesCost,
      externalDevelopmentCost,
      baseConstructionTotal,
    },
  };
}

export function buildDefaultAdditionalExpenses(
  req: ConstructionRequirementsInput,
  baseConstructionTotal: number
): AdditionalExpenseItem[] {
  return [
    {
      id: 'prof-architect',
      group: 'Professional Fees',
      name: 'Architect & Design Consultation Fees',
      enabled: true,
      amount: Math.round(baseConstructionTotal * 0.03),
      note: 'Concept, working drawings & 3D elevations',
    },
    {
      id: 'prof-structural',
      group: 'Professional Fees',
      name: 'Structural & Civil Engineering Supervision',
      enabled: true,
      amount: Math.round(baseConstructionTotal * 0.015),
    },
    {
      id: 'gov-approvals',
      group: 'Government & Legal Expenses',
      name: 'Building Permission, Plan Sanction & Statutory Fees',
      enabled: true,
      amount: 185000,
    },
    {
      id: 'util-connections',
      group: 'Utility Expenses',
      name: 'Electricity & Municipal Water Connections',
      enabled: true,
      amount: 95000,
    },
    {
      id: 'util-borewell',
      group: 'Utility Expenses',
      name: 'Borewell, Septic Tank & Rainwater Harvesting Pit',
      enabled: req.rainwaterHarvesting,
      amount: 135000,
    },
    {
      id: 'spec-lift',
      group: 'Special Installations',
      name: 'Passenger Lift Installation',
      enabled: req.liftRequired,
      amount: 650000,
    },
    {
      id: 'spec-solar',
      group: 'Special Installations',
      name: 'Rooftop Solar PV System',
      enabled: req.solarPanels,
      amount: 240000,
    },
    {
      id: 'spec-pool',
      group: 'Special Installations',
      name: 'Swimming Pool Construction & Filtration',
      enabled: req.swimmingPool,
      amount: 750000,
    },
    {
      id: 'spec-security',
      group: 'Special Installations',
      name: 'CCTV Security & Smart Home Automation',
      enabled: req.cctvSecurity || req.smartHomeAutomation,
      amount: req.smartHomeAutomation ? 180000 : 55000,
    },
    {
      id: 'ext-garden',
      group: 'Interior & External Expenses',
      name: 'Furniture, Appliances, Curtains & Garden Landscaping',
      enabled: req.garden || req.interiorBudget > 0,
      amount: Math.max(120000, Math.round((req.interiorBudget || 0) * 0.35)),
      note: 'Excludes modular kitchen & wardrobes already in Construction Estimation',
    },
  ];
}

export function mapEstimationToDesignBrief(
  plot: PlotInput,
  req: ConstructionRequirementsInput,
  feasibility: FeasibilityReport
): ProjectDesignBrief {
  const buildingTypeMap: Record<EstimationBuildingType, BuildingType> = {
    'Independent House': 'Residential',
    Villa: 'Villa',
    Apartment: 'Apartment',
    'Commercial Building': 'Commercial',
    Office: 'Commercial',
    Hotel: 'Commercial',
    Resort: 'Villa',
    Hospital: 'Commercial',
    'Custom Building': 'Residential',
  };

  return {
    projectName: plot.plotName.trim() || 'RealHouz Estimated Project',
    location: [plot.plotLocation, plot.city, plot.state].filter(Boolean).join(', ') || 'Hyderabad, Telangana',
    lengthFt: Math.min(500, Math.max(15, Math.round(feasibility.lengthFt))),
    widthFt: Math.min(500, Math.max(15, Math.round(feasibility.widthFt))),
    totalAreaSqFt: Math.max(225, Math.round(feasibility.plotAreaSqFt)),
    facing: plot.roadFacing as FacingDirection,
    roadAccessFt: Math.min(200, Math.max(10, Math.round(plot.roadWidthFt))),
    buildingType: buildingTypeMap[req.buildingType] || 'Residential',
    floors: Math.min(5, Math.max(1, req.floors)),
    budgetInr: Math.max(500000, req.totalConstructionBudget || 5000000),
    plotDimensionsConfirmed: true,
    naturalPrompt: `${req.designPreference} ${req.floors}-floor ${req.buildingType} with ${req.bedrooms} bedrooms, ${req.bathrooms} bathrooms${req.garden ? ', garden' : ''}${req.carParkingSpaces > 0 ? ', car parking' : ''}. ${req.additionalRequirements}`,
    bedrooms: Math.min(12, Math.max(0, req.bedrooms)),
    bathrooms: Math.min(14, Math.max(1, req.bathrooms)),
    livingRoom: req.livingRooms > 0,
    kitchenDining: req.kitchens > 0 || req.diningRooms > 0,
    balcony: req.balconies > 0,
    parkingArea: req.carParkingSpaces > 0 || req.twoWheelerParking > 0,
    garden: req.garden,
    homeOffice: req.homeOffice > 0 || req.studyRoom > 0,
    interiorPreference: `${req.designPreference} ${req.constructionQuality}`,
    exteriorPreference: req.designPreference,
    vastuPreference: 'Standard Orientation',
    colorPreference: 'Cream & Brown RealHouz Palette',
    customRequirements: req.additionalRequirements,
  };
}

export function mapEstimationToStudioScene(
  plot: PlotInput,
  req: ConstructionRequirementsInput,
  feasibility: FeasibilityReport
): {
  site: Site;
  design: Design;
  result: Feasibility;
  studioConfig: StudioConfig;
} {
  const widthFt = Math.min(240, Math.max(20, Number(feasibility.widthFt) || 40));
  const depthFt = Math.min(240, Math.max(24, Number(feasibility.lengthFt) || 50));
  const roadFt = Math.min(150, Math.max(15, Number(plot.roadWidthFt) || 30));
  const floors = Math.min(5, Math.max(1, Math.round(req.floors) || 2));
  const bedrooms = Math.min(8, Math.max(1, Math.round(req.bedrooms) || 3));

  const site: Site = {
    width: widthFt,
    depth: depthFt,
    road: roadFt,
    roadOriginFeet: roadFt,
    unit: 'ft',
    zone: 'R1',
    frontage: plot.roadFacing,
    use: 'Independent residential',
    address: [plot.plotLocation, plot.city, plot.state].filter(Boolean).join(', ') || 'Hyderabad, Telangana',
    survey: plot.plotName.trim() || 'EST-PLOT',
    confirmed: true,
    sample: true,
  };

  // Compute realistic building footprint in metres fitting comfortably inside plot setbacks
  const plotWM = widthFt * 0.3048;
  const plotDM = depthFt * 0.3048;
  const setbackSideM = Math.max(1.0, feasibility.leftSetbackFt * 0.3048);
  const setbackFrontM = Math.max(1.5, feasibility.frontSetbackFt * 0.3048);
  const setbackRearM = Math.max(1.0, feasibility.rearSetbackFt * 0.3048);

  const bldgWidthM = Number(Math.min(28, Math.max(5.4, plotWM - setbackSideM * 2 - 0.3)).toFixed(2));
  const bldgDepthM = Number(Math.min(32, Math.max(6.2, plotDM - setbackFrontM - setbackRearM - 0.3)).toFixed(2));

  const design: Design = {
    name: plot.plotName.trim() || `${floors}-Floor ${bedrooms} BHK Residence`,
    width: bldgWidthM,
    depth: bldgDepthM,
    floors,
    bedrooms,
    stilt: req.carParkingSpaces > 0 && floors >= 2 && widthFt < 36,
    facadeVariant: req.constructionQuality === 'Luxury' ? 2 : req.constructionQuality === 'Premium' ? 1 : 0,
    rotation: 0,
    x: 0,
    y: 0,
    palette:
      req.designPreference === 'Traditional'
        ? 'Terracotta'
        : req.designPreference === 'Minimalist'
          ? 'Nordic'
          : 'Coastal',
    openLiving: true,
    wallFinish: req.constructionQuality === 'Luxury' ? 'Ivory' : 'Palette',
    floorFinish: req.constructionQuality === 'Luxury' || req.constructionQuality === 'Premium' ? 'Stone' : 'Oak',
    furnished: true,
    style: req.buildingType === 'Villa' || widthFt >= 42 ? 'courtyard' : 'linear',
  };

  // Ensure realistic envelope dimensions on result even for plots outside historical GO-168 100-300 m² range
  const rawResult = calculate(site, undefined, floors * 3.1 + 0.9);
  const result: Feasibility =
    rawResult.buildWidth !== undefined && rawResult.buildDepth !== undefined
      ? rawResult
      : {
          ...rawResult,
          front: setbackFrontM,
          rear: setbackRearM,
          side: setbackSideM,
          buildWidth: Math.max(5, plotWM - setbackSideM * 2),
          buildDepth: Math.max(6, plotDM - setbackFrontM - setbackRearM),
          footprint: Math.max(30, (plotWM - setbackSideM * 2) * (plotDM - setbackFrontM - setbackRearM)),
          maxHeight: Math.max(10, floors * 3.3 + 2),
        };

  const styleMap: Record<DesignPreference, ArchitecturalStyle> = {
    Modern: 'Modern',
    Contemporary: 'Contemporary',
    Traditional: 'South Indian traditional',
    Minimalist: 'Minimalist',
    Luxury: 'Luxury',
    Industrial: 'Industrial',
    Custom: 'Contemporary',
  };

  const baseConfig = createInitialStudioConfig(site, design);
  const studioConfig: StudioConfig = {
    ...baseConfig,
    architecturalStyle: styleMap[req.designPreference] || 'Contemporary',
    floors: {
      ...baseConfig.floors,
      count: floors,
      basement: req.basementRequired,
      stiltParking: design.stilt,
    },
    rooms: createDefaultRooms(floors, bedrooms),
    outdoor: {
      ...baseConfig.outdoor,
      carParking: req.carParkingSpaces > 0,
      parkingSpaces: Math.max(0, req.carParkingSpaces),
      privateGarden: req.garden,
      swimmingPool: req.swimmingPool,
      lift: req.liftRequired,
      boundaryWall: true,
    },
    materials: {
      ...baseConfig.materials,
      quality: req.constructionQuality === 'Basic' ? 'Economy' : req.constructionQuality,
      flooringMaterial:
        req.constructionQuality === 'Luxury' ? 'Italian Marble' : 'Double-Charged Vitrified',
    },
  };

  return { site, design, result, studioConfig };
}
