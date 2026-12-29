import { z } from 'zod';
import type { Listing } from './data';

export type PropertyKind = 'plot' | 'villa' | 'apartment' | 'office' | 'shop';
export type FacingDirection =
  | 'East'
  | 'West'
  | 'North'
  | 'South'
  | 'North-East'
  | 'North-West'
  | 'South-East'
  | 'South-West';

export type DocumentCheckStatus = 'Verified' | 'Pending' | 'Unknown';
export type ApprovalAuthority = 'HMDA' | 'GHMC' | 'DTCP' | 'Other' | 'Unknown';
export type LitigationStatus = 'No known disputes' | 'Disputed' | 'Unknown';
export type RiskLevel = 'Low' | 'Medium' | 'High' | 'Unknown';
export type AirQualityLevel = 'Good' | 'Moderate' | 'Poor' | 'Unknown';
export type LightingLevel = 'Low' | 'Moderate' | 'High' | 'Unknown';
export type VentilationLevel = 'Basic' | 'Moderate' | 'Excellent' | 'Unknown';
export type FutureExpansionOption = 'Yes' | 'No' | 'Unknown';
export type FeasibilityOption = 'Suitable' | 'Needs Review' | 'Unknown';

export type DiscoverProperty = Omit<Listing, 'kind' | 'facing' | 'construction' | 'sample'> & {
  kind: PropertyKind;
  listedAt?: string;
  sample: boolean;
  sampleLabel?: 'Sample Property' | 'Fictional Sample' | 'Verified Listing';
  purpose: 'Buy' | 'Rent';
  facing: FacingDirection;
  construction?: 'Ready to move' | 'Under construction' | 'Upcoming' | 'Ready' | 'Land / Plot';
  furnishing?: 'Fully furnished' | 'Semi-furnished' | 'Unfurnished' | 'Not Applicable';
  propertyAge?: 'New' | '1-5 years' | '5-10 years' | '10+ years' | 'Unknown';
  bathrooms?: number;
  balconies?: number;
  floors?: number;
  floorPreference?: 'Ground floor' | 'Lower floor' | 'Middle floor' | 'Higher floor' | 'Not Applicable';
  ownershipType: 'Freehold' | 'Leasehold' | 'Unknown';
  listedBy: 'Owner' | 'Builder' | 'Agent';
  parkingType?: 'Two-wheeler' | 'Car' | 'Covered' | 'Open' | 'None';
  parkingCapacity?: number;
  plotDimensionsLabel?: string;
  cornerPlot?: boolean;
  landUse?: 'Residential' | 'Commercial' | 'Mixed use';
  privateGarden?: boolean;
  privatePool?: boolean;
  liftAvailable?: boolean;
  gatedCommunity?: boolean;
  powerBackup?: boolean;
  seatingCapacity?: number;
  meetingRoomAvailable?: boolean;
  internetAvailable?: boolean;
  access24x7?: boolean;
  distanceWorkplaceKm?: number;
  distanceMetroKm?: number;
  distanceAirportKm?: number;
  commute: number;
  nearbySchools?: boolean;
  nearbyHospitals?: boolean;
  nearbyMalls?: boolean;
  publicTransport?: 'Metro & Bus' | 'Bus' | 'Auto / Cab Only' | 'Limited' | 'Unknown';
  waterSupply?: 'Municipal' | 'Borewell' | 'Both' | 'Tanker' | 'Unknown';
  approvalAuthority: ApprovalAuthority;
  reraRegistered?: boolean;
  buildingPermitStatus: DocumentCheckStatus;
  encumbranceStatus: DocumentCheckStatus;
  loanAvailable?: boolean;
  litigationStatus: LitigationStatus;
  sellerId?: string;
  sellerEmail?: string;
  verifiedSeller: boolean;
  verifiedSellerSource: 'admin-approved' | 'sample-demo' | 'unverified';
  vastuCompliant?: boolean;
  floodRisk: RiskLevel;
  noiseLevel: RiskLevel;
  airQuality: AirQualityLevel;
  naturalLighting: LightingLevel;
  ventilation: VentilationLevel;
  futureExpansion: FutureExpansionOption;
  monthlyMaintenance: number;
  estimatedRentalIncome: number;
  estimatedExtraCosts: number;
  totalOwnershipCost: number;
  pricePerSqFt: number;
  constructionFeasibility: FeasibilityOption;
  negotiable: boolean;
  virtualTourUrl?: string;
  tour?: string;
  floorPlan?: string;
  video?: string;
  builder?: string;
  parking?: number;
  taxes?: number;
  maintenance?: number;
  essentials?: string;
  amenities: string[];
  aiMatchScore?: number;
  matchReasons?: string[];
  subCategory?:
    | 'Plots / Land'
    | 'Villas'
    | 'Apartments / Flats'
    | 'Independent Houses'
    | 'Farm Houses'
    | 'Commercial Properties'
    | 'New Projects'
    | 'PG / Co-living Spaces'
    | 'Office Spaces'
    | 'Shops';
  securityDeposit?: number;
  availableFrom?: string;
  preferredTenant?:
    | 'Family'
    | 'Bachelors'
    | 'Family & Working Professionals'
    | 'Company Lease'
    | 'Any';
  featured?: boolean;
  isNewProject?: boolean;
  assignedAgentId?: string;
  activeDiscount?: {
    id: string;
    title: string;
    discountType: string;
    originalPrice: number;
    discountedPrice: number;
    discountPercentage: number;
    totalSavings: number;
    endDateTime: string;
  };
};

export interface DiscoverFilters {
  // Basic
  query: string;
  purpose: 'All' | 'Buy' | 'Rent';
  type: 'All' | PropertyKind;
  status: 'All' | 'Available' | 'Reserved' | 'Sold';
  minBudget: string;
  maxBudget: string;
  area: string;
  // Property Specifications
  facing: FacingDirection[];
  furnishing: Array<'Fully furnished' | 'Semi-furnished' | 'Unfurnished'>;
  constructionStatus: Array<'Ready to move' | 'Under construction' | 'Upcoming'>;
  propertyAge: Array<'New' | '1-5 years' | '5-10 years' | '10+ years'>;
  beds: string;
  bathrooms: string;
  balconies: string;
  floors: string;
  floorPreference: Array<'Ground floor' | 'Lower floor' | 'Middle floor' | 'Higher floor'>;
  ownershipType: Array<'Freehold' | 'Leasehold'>;
  listedBy: Array<'Owner' | 'Builder' | 'Agent'>;
  parkingType: Array<'Two-wheeler' | 'Car' | 'Covered' | 'Open'>;
  parkingCapacity: string;
  // Plot-specific
  plotDimensions: string;
  roadWidth: string;
  cornerPlot: 'All' | 'Yes' | 'No';
  landUse: Array<'Residential' | 'Commercial' | 'Mixed use'>;
  // Office / Commercial-specific
  minSeatingCapacity: string;
  meetingRoomAvailable: 'All' | 'Yes';
  internetAvailable: 'All' | 'Yes';
  access24x7: 'All' | 'Yes';
  // Location & Connectivity
  maxWorkplaceDistance: string;
  maxMetroDistance: string;
  maxAirportDistance: string;
  commute: string;
  nearbySchools: boolean;
  nearbyHospitals: boolean;
  nearbyMalls: boolean;
  publicTransport: 'All' | 'Metro & Bus' | 'Bus' | 'Auto / Cab Only' | 'Limited';
  waterSupply: Array<'Municipal' | 'Borewell' | 'Both' | 'Tanker'>;
  // Amenities & Facilities
  amenity: string;
  privateGarden: 'All' | 'Yes' | 'No';
  privatePool: 'All' | 'Yes' | 'No';
  liftAvailable: 'All' | 'Yes';
  gatedCommunity: 'All' | 'Yes';
  powerBackup: 'All' | 'Yes';
  // Legal & Verification
  verifiedSeller: 'All' | 'Yes';
  reraRegistered: 'All' | 'Registered';
  approvalType: Array<'HMDA' | 'GHMC' | 'DTCP' | 'Other'>;
  buildingPermitStatus: DocumentCheckStatus[];
  encumbranceStatus: DocumentCheckStatus[];
  loanAvailability: 'All' | 'Available' | 'Not available';
  litigationStatus: LitigationStatus[];
  // Environmental Factors
  floodRisk: RiskLevel[];
  noiseLevel: RiskLevel[];
  airQuality: AirQualityLevel[];
  naturalLighting: LightingLevel[];
  ventilation: VentilationLevel[];
  // AI Smart Filters
  vastuPreference: 'All' | 'Yes';
  futureExpansion: 'All' | FutureExpansionOption;
  minMaintenance: string;
  maxMaintenance: string;
  minRentalIncome: string;
  maxTotalOwnershipCost: string;
  minAiMatchScore: string;
  constructionFeasibility: FeasibilityOption[];
}

export const DEFAULT_DISCOVER_FILTERS: DiscoverFilters = {
  query: '',
  purpose: 'All',
  type: 'All',
  status: 'All',
  minBudget: '',
  maxBudget: '',
  area: '',
  facing: [],
  furnishing: [],
  constructionStatus: [],
  propertyAge: [],
  beds: '',
  bathrooms: '',
  balconies: '',
  floors: '',
  floorPreference: [],
  ownershipType: [],
  listedBy: [],
  parkingType: [],
  parkingCapacity: '',
  plotDimensions: '',
  roadWidth: '',
  cornerPlot: 'All',
  landUse: [],
  minSeatingCapacity: '',
  meetingRoomAvailable: 'All',
  internetAvailable: 'All',
  access24x7: 'All',
  maxWorkplaceDistance: '',
  maxMetroDistance: '',
  maxAirportDistance: '',
  commute: '',
  nearbySchools: false,
  nearbyHospitals: false,
  nearbyMalls: false,
  publicTransport: 'All',
  waterSupply: [],
  amenity: '',
  privateGarden: 'All',
  privatePool: 'All',
  liftAvailable: 'All',
  gatedCommunity: 'All',
  powerBackup: 'All',
  verifiedSeller: 'All',
  reraRegistered: 'All',
  approvalType: [],
  buildingPermitStatus: [],
  encumbranceStatus: [],
  loanAvailability: 'All',
  litigationStatus: [],
  floodRisk: [],
  noiseLevel: [],
  airQuality: [],
  naturalLighting: [],
  ventilation: [],
  vastuPreference: 'All',
  futureExpansion: 'All',
  minMaintenance: '',
  maxMaintenance: '',
  minRentalIncome: '',
  maxTotalOwnershipCost: '',
  minAiMatchScore: '',
  constructionFeasibility: [],
};

export const DiscoverFiltersSchema = z.object({
  query: z.string().max(120).default(''),
  purpose: z.enum(['All', 'Buy', 'Rent']).default('All'),
  type: z.enum(['All', 'plot', 'villa', 'apartment', 'office', 'shop']).default('All'),
  status: z.enum(['All', 'Available', 'Reserved', 'Sold']).default('All'),
  minBudget: z.string().default(''),
  maxBudget: z.string().default(''),
  area: z.string().default(''),
  facing: z
    .array(
      z.enum(['East', 'West', 'North', 'South', 'North-East', 'North-West', 'South-East', 'South-West'])
    )
    .default([]),
  furnishing: z.array(z.enum(['Fully furnished', 'Semi-furnished', 'Unfurnished'])).default([]),
  constructionStatus: z.array(z.enum(['Ready to move', 'Under construction', 'Upcoming'])).default([]),
  propertyAge: z.array(z.enum(['New', '1-5 years', '5-10 years', '10+ years'])).default([]),
  beds: z.string().default(''),
  bathrooms: z.string().default(''),
  balconies: z.string().default(''),
  floors: z.string().default(''),
  floorPreference: z
    .array(z.enum(['Ground floor', 'Lower floor', 'Middle floor', 'Higher floor']))
    .default([]),
  ownershipType: z.array(z.enum(['Freehold', 'Leasehold'])).default([]),
  listedBy: z.array(z.enum(['Owner', 'Builder', 'Agent'])).default([]),
  parkingType: z.array(z.enum(['Two-wheeler', 'Car', 'Covered', 'Open'])).default([]),
  parkingCapacity: z.string().default(''),
  plotDimensions: z.string().default(''),
  roadWidth: z.string().default(''),
  cornerPlot: z.enum(['All', 'Yes', 'No']).default('All'),
  landUse: z.array(z.enum(['Residential', 'Commercial', 'Mixed use'])).default([]),
  minSeatingCapacity: z.string().default(''),
  meetingRoomAvailable: z.enum(['All', 'Yes']).default('All'),
  internetAvailable: z.enum(['All', 'Yes']).default('All'),
  access24x7: z.enum(['All', 'Yes']).default('All'),
  maxWorkplaceDistance: z.string().default(''),
  maxMetroDistance: z.string().default(''),
  maxAirportDistance: z.string().default(''),
  commute: z.string().default(''),
  nearbySchools: z.boolean().default(false),
  nearbyHospitals: z.boolean().default(false),
  nearbyMalls: z.boolean().default(false),
  publicTransport: z
    .enum(['All', 'Metro & Bus', 'Bus', 'Auto / Cab Only', 'Limited'])
    .default('All'),
  waterSupply: z.array(z.enum(['Municipal', 'Borewell', 'Both', 'Tanker'])).default([]),
  amenity: z.string().max(120).default(''),
  privateGarden: z.enum(['All', 'Yes', 'No']).default('All'),
  privatePool: z.enum(['All', 'Yes', 'No']).default('All'),
  liftAvailable: z.enum(['All', 'Yes']).default('All'),
  gatedCommunity: z.enum(['All', 'Yes']).default('All'),
  powerBackup: z.enum(['All', 'Yes']).default('All'),
  verifiedSeller: z.enum(['All', 'Yes']).default('All'),
  reraRegistered: z.enum(['All', 'Registered']).default('All'),
  approvalType: z.array(z.enum(['HMDA', 'GHMC', 'DTCP', 'Other'])).default([]),
  buildingPermitStatus: z.array(z.enum(['Verified', 'Pending', 'Unknown'])).default([]),
  encumbranceStatus: z.array(z.enum(['Verified', 'Pending', 'Unknown'])).default([]),
  loanAvailability: z.enum(['All', 'Available', 'Not available']).default('All'),
  litigationStatus: z.array(z.enum(['No known disputes', 'Disputed', 'Unknown'])).default([]),
  floodRisk: z.array(z.enum(['Low', 'Medium', 'High', 'Unknown'])).default([]),
  noiseLevel: z.array(z.enum(['Low', 'Medium', 'High', 'Unknown'])).default([]),
  airQuality: z.array(z.enum(['Good', 'Moderate', 'Poor', 'Unknown'])).default([]),
  naturalLighting: z.array(z.enum(['Low', 'Moderate', 'High', 'Unknown'])).default([]),
  ventilation: z.array(z.enum(['Basic', 'Moderate', 'Excellent', 'Unknown'])).default([]),
  vastuPreference: z.enum(['All', 'Yes']).default('All'),
  futureExpansion: z.enum(['All', 'Yes', 'No', 'Unknown']).default('All'),
  minMaintenance: z.string().default(''),
  maxMaintenance: z.string().default(''),
  minRentalIncome: z.string().default(''),
  maxTotalOwnershipCost: z.string().default(''),
  minAiMatchScore: z.string().default(''),
  constructionFeasibility: z.array(z.enum(['Suitable', 'Needs Review', 'Unknown'])).default([]),
});

export function normalizeDiscoverFilters(input: Partial<DiscoverFilters> | undefined): DiscoverFilters {
  const merged = { ...DEFAULT_DISCOVER_FILTERS, ...(input ?? {}) };
  const parsed = DiscoverFiltersSchema.safeParse(merged);
  return parsed.success ? parsed.data : { ...DEFAULT_DISCOVER_FILTERS };
}

/**
 * Clears property-type-specific filter selections that are incompatible with nextType
 * so stale filters never silently hide results after switching Property Type.
 */
export function clearIncompatibleFilters(
  prev: DiscoverFilters,
  nextType: DiscoverFilters['type']
): DiscoverFilters {
  const next: DiscoverFilters = { ...prev, type: nextType };
  if (nextType === 'plot') {
    next.furnishing = [];
    next.constructionStatus = [];
    next.propertyAge = [];
    next.beds = '';
    next.bathrooms = '';
    next.balconies = '';
    next.floors = '';
    next.floorPreference = [];
    next.parkingType = [];
    next.parkingCapacity = '';
    next.privateGarden = 'All';
    next.privatePool = 'All';
    next.liftAvailable = 'All';
    next.powerBackup = 'All';
    next.minSeatingCapacity = '';
    next.meetingRoomAvailable = 'All';
    next.internetAvailable = 'All';
    next.access24x7 = 'All';
    if (next.purpose === 'Rent') {
      next.purpose = 'All';
    }
  } else if (nextType === 'villa') {
    next.plotDimensions = '';
    next.cornerPlot = 'All';
    next.landUse = [];
    next.constructionFeasibility = [];
    next.floorPreference = [];
    next.liftAvailable = 'All';
    next.minSeatingCapacity = '';
    next.meetingRoomAvailable = 'All';
    next.internetAvailable = 'All';
    next.access24x7 = 'All';
  } else if (nextType === 'apartment') {
    next.plotDimensions = '';
    next.cornerPlot = 'All';
    next.landUse = [];
    next.constructionFeasibility = [];
    next.futureExpansion = 'All';
    next.floors = '';
    next.privateGarden = 'All';
    next.privatePool = 'All';
    next.minSeatingCapacity = '';
    next.meetingRoomAvailable = 'All';
    next.internetAvailable = 'All';
    next.access24x7 = 'All';
  } else if (nextType === 'office' || nextType === 'shop') {
    next.plotDimensions = '';
    next.cornerPlot = 'All';
    next.landUse = [];
    next.constructionFeasibility = [];
    next.beds = '';
    next.balconies = '';
    next.floors = '';
    next.privateGarden = 'All';
    next.privatePool = 'All';
    next.gatedCommunity = 'All';
    next.vastuPreference = 'All';
  }
  return next;
}

export function validateBudgetBounds(
  minStr: string,
  maxStr: string
): { valid: boolean; message?: string; min?: number; max?: number } {
  const min = minStr.trim() ? Number(minStr) : undefined;
  const max = maxStr.trim() ? Number(maxStr) : undefined;
  if (min !== undefined && (!Number.isFinite(min) || min < 0)) {
    return { valid: false, message: 'Minimum budget must be a non-negative number.' };
  }
  if (max !== undefined && (!Number.isFinite(max) || max < 0)) {
    return { valid: false, message: 'Maximum budget must be a non-negative number.' };
  }
  if (min !== undefined && max !== undefined && min > max) {
    return { valid: false, message: 'Minimum budget cannot exceed maximum budget.' };
  }
  return { valid: true, min, max };
}
