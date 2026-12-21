import { type Design, type ScheduleInput, type Site, calculate, geometry, workingDate } from './engine';

export type BuildingType =
  | 'Independent house'
  | 'Residential villa'
  | 'Duplex house'
  | 'Triplex house'
  | 'Apartment building'
  | 'Farmhouse'
  | 'Traditional Indian house'
  | 'Commercial building'
  | 'Office building'
  | 'Mixed-use building';

export type ArchitecturalStyle =
  | 'Modern'
  | 'Contemporary'
  | 'Traditional Indian'
  | 'South Indian traditional'
  | 'Minimalist'
  | 'Luxury'
  | 'Colonial'
  | 'Mediterranean'
  | 'Tropical'
  | 'Industrial'
  | 'Scandinavian'
  | 'Eco-friendly';

export type ConstructionQuality = 'Economy' | 'Standard' | 'Premium' | 'Luxury' | 'Custom';

export type RoomCategory =
  | 'Living room'
  | 'Master bedroom'
  | 'Bedroom'
  | 'Guest bedroom'
  | 'Children bedroom'
  | 'Family lounge'
  | 'Dining room'
  | 'Kitchen'
  | 'Bathroom'
  | 'Attached bathroom'
  | 'Common bathroom'
  | 'Balcony'
  | 'Pooja room'
  | 'Study room'
  | 'Home office'
  | 'Home theatre'
  | 'Gym room'
  | 'Store room'
  | 'Utility room'
  | 'Laundry room'
  | 'Dressing room'
  | 'Servant room'
  | 'Walk-in wardrobe';

export interface StudioRoomItem {
  id: string;
  type: RoomCategory;
  label: string;
  floorIndex: number;
  widthFt: number;
  depthFt: number;
  preferredZone: 'Front' | 'Center' | 'Rear' | 'Corner' | 'North-East' | 'South-West' | 'South-East';
}

export interface PositionedRoom2D extends StudioRoomItem {
  xFt: number;
  yFt: number;
  areaSqFt: number;
  doors: number;
  windows: number;
}

export type KitchenLayout =
  | 'Open kitchen'
  | 'Closed kitchen'
  | 'Modular kitchen'
  | 'Island kitchen'
  | 'L-shaped kitchen'
  | 'U-shaped kitchen'
  | 'Parallel kitchen'
  | 'Straight kitchen';

export interface StudioConfig {
  plot: {
    location: string;
    width: number;
    depth: number;
    areaUnit: 'sq ft' | 'sq yd' | 'm²';
    plotShape: 'Rectangular' | 'Square' | 'L-shaped' | 'Irregular';
    facing: 'North' | 'East' | 'South' | 'West' | 'North-East' | 'North-West' | 'South-East' | 'South-West';
    roadWidthFt: number;
    roadSides: 1 | 2 | 3;
    cornerPlot: boolean;
    landType: 'Residential Approved' | 'Gated Community' | 'Converted NA' | 'Commercial Zone' | 'Mixed Use';
    groundSlope: 'Level' | 'Gentle Slope' | 'Stepped';
    soilType: 'Red Soil' | 'Black Cotton' | 'Hard Rock / Murram' | 'Unknown';
    setbackFrontFt: number;
    setbackRearFt: number;
    setbackLeftFt: number;
    setbackRightFt: number;
    useCustomSetbacks: boolean;
    linkedPropertyId?: string;
    linkedPropertyName?: string;
  };
  buildingType: BuildingType;
  floors: {
    preset: 'Ground floor only' | 'G+1' | 'G+2' | 'G+3' | 'G+4' | 'Custom';
    count: number;
    basement: boolean;
    stiltParking: boolean;
    terraceFloor: boolean;
    floorHeightFt: number;
    ceilingHeightFt: number;
    doubleHeightLiving: boolean;
    futureExpansion: boolean;
    perFloorFocus: string[];
  };
  rooms: StudioRoomItem[];
  kitchen: {
    layout: KitchenLayout;
    utilityArea: boolean;
    pantryRoom: boolean;
    breakfastCounter: boolean;
  };
  architecturalStyle: ArchitecturalStyle;
  exterior: {
    wallColor: string;
    material:
      | 'Stucco Plaster'
      | 'Exposed Brick'
      | 'Stone Cladding'
      | 'Timber Louvers'
      | 'Architectural Concrete'
      | 'Terracotta Cladding'
      | 'Travertine Marble'
      | 'Slate & Wood'
      | 'ACP & Glass Facade';
    facadeDesign: 'Clean Linear Cantilever' | 'Courtyard & Jali' | 'Colonnade Porch' | 'Stepped Balconies';
    roofType: 'Flat Parapet' | 'Sloped Mangalore Tile' | 'Pergola Terrace' | 'Courtyard Overhang';
    roofColor: string;
    mainEntranceDesign: 'Grand Double Portal' | 'Vastu Carved Veranda' | 'Recessed Glass Foyer' | 'Minimal Pivot';
    mainDoorStyle: 'Teak Carved' | 'Fluted Flush Timber' | 'Glass & Steel Pivot' | 'Brass Studded Traditional';
    windowStyle: 'Full-Height Sliding' | 'Casement Timber' | 'Corner Ribbon' | 'Arched Heritage';
    windowSize: 'Standard' | 'Large Panoramic' | 'Compact Slit';
    windowFrameColor: string;
    glassType: 'Clear Double Glazed' | 'Tinted Heat-Reflective' | 'Frosted Acoustic';
    balconyDesign: 'Cantilevered Deck' | 'Recessed Sit-out' | 'Wrap-around Veranda';
    balconyRailingMaterial: 'Toughened Glass' | 'Mild Steel & Wood' | 'Traditional Jali' | 'SS Wire Rail';
    exteriorLighting: 'Warm Wash + Soffit LED' | 'Minimal Bollards' | 'Facade Uplight';
    elevationDesign: 'Asymmetric Contemporary' | 'Symmetrical Classic' | 'Biophilic Terraced';
    decorativeWallPanels: 'Teak Slats' | 'Fluted Travertine' | 'Terracotta Breeze Block' | 'None';
    compoundWallDesign: 'Plastered + Lighting' | 'Exposed Brick & Grill' | 'Stone Plinth + Iron';
    entranceGateDesign: 'Automated Timber & Steel' | 'Classic Sliding Iron' | 'Pillared Arch Gate';
  };
  outdoor: {
    privateGarden: boolean;
    terraceGarden: boolean;
    swimmingPool: boolean;
    poolSizeFt: '12 × 24 ft' | '10 × 20 ft' | '15 × 30 ft';
    poolShape: 'Rectangular' | 'L-shaped' | 'Plunge Lap';
    poolDepthFt: number;
    poolLocation: 'Rear Lawn' | 'Side Courtyard' | 'Terrace Deck';
    childrensPlayArea: boolean;
    outdoorSeating: boolean;
    carParking: boolean;
    twoWheelerParking: boolean;
    parkingSpaces: number;
    garage: boolean;
    evCharging: boolean;
    securityCabin: boolean;
    lift: boolean;
    staircaseType: 'Dog-leg Internal' | 'Floating Timber' | 'Spiral Feature' | 'External Access';
    outdoorKitchen: boolean;
    outdoorDining: boolean;
    pergola: boolean;
    courtyard: boolean;
    waterFountain: boolean;
    petArea: boolean;
    boundaryWall: boolean;
  };
  vastu: {
    enabled: boolean;
    mainEntranceDir: 'East' | 'North' | 'North-East' | 'West' | 'South';
    kitchenDir: 'South-East' | 'North-West' | 'East';
    masterBedroomDir: 'South-West' | 'West' | 'North-West';
    poojaDir: 'North-East' | 'East' | 'North';
    staircasePlacement: 'South-West' | 'West' | 'South' | 'Center';
  };
  sustainability: {
    naturalLighting: 'High' | 'Balanced' | 'Shaded Cooling';
    crossVentilation: 'High' | 'Standard';
    windowOrientation: 'East-North Dominant' | 'All-Side Balanced';
    rainwaterHarvesting: boolean;
    solarPanels: boolean;
    solarWaterHeater: boolean;
    energyEfficientLighting: boolean;
    naturalVentilation: boolean;
    sustainableMaterials: boolean;
    accessibilityRequired: boolean;
    wheelchairEntrance: boolean;
  };
  materials: {
    quality: ConstructionQuality;
    brickType: 'Red Clay Bricks' | 'Fly Ash Bricks' | 'AAC Blocks';
    cementGrade: 'OPC 53 Grade' | 'PPC Eco Blend';
    concreteType: 'RMC M25 Ready-Mix' | 'Site-Mixed M20';
    steelType: 'Fe550D TMT' | 'Fe500 TMT';
    flooringMaterial: 'Italian Marble' | 'Double-Charged Vitrified' | 'Natural Granite' | 'Teak & Wood';
    roofingMaterial: 'Cool-Roof Waterproof RCC' | 'Clay Mangalore Tile';
    wallFinishing: 'Acrylic Putty + Royal Emulsion' | 'Textured Weathercoat';
    doorMaterial: 'Burma Teak' | 'Engineered Flush + Veneer';
    windowMaterial: 'UPVC Double Glazed' | 'Anodized Aluminium';
    insulationMaterial: 'AAC Thermal + Roof XPS' | 'Standard Brick Cavity';
    claddingMaterial: 'Natural Slate & Timber' | 'Brick Tile Cladding' | 'Plain Finish';
  };
  budget: {
    minBudgetInr: number;
    maxBudgetInr: number;
    startDate: string;
    expectedCompletionDate: string;
    preferredDurationMonths: number;
    labourPreference: 'Turnkey Contractor' | 'Item-Rate Crew' | 'Owner-Managed';
    builderPreference: 'Verified Turnkey Firm' | 'Local Boutique Builder' | 'Architect-Led';
    contingencyPct: number;
    interiorBudgetInr: number;
    landscapingBudgetInr: number;
  };
  advancedNotes: string;
}

export const ARCHITECTURAL_STYLE_PRESETS: Record<
  ArchitecturalStyle,
  {
    tagline: string;
    wallColor: string;
    roofColor: string;
    material: StudioConfig['exterior']['material'];
    roofType: StudioConfig['exterior']['roofType'];
    railing: StudioConfig['exterior']['balconyRailingMaterial'];
    doorStyle: StudioConfig['exterior']['mainDoorStyle'];
    windowStyle: StudioConfig['exterior']['windowStyle'];
    windowFrameColor: string;
  }
> = {
  Modern: {
    tagline: 'Clean cantilevers, deep glazing, warm plaster & bronze frames',
    wallColor: '#F3EEE4',
    roofColor: '#4A5156',
    material: 'Stucco Plaster',
    roofType: 'Flat Parapet',
    railing: 'Toughened Glass',
    doorStyle: 'Fluted Flush Timber',
    windowStyle: 'Full-Height Sliding',
    windowFrameColor: '#373C3F',
  },
  Contemporary: {
    tagline: 'Textured travertine bays paired with teak louvers and pergola decks',
    wallColor: '#EFE6D5',
    roofColor: '#635C52',
    material: 'Stone Cladding',
    roofType: 'Pergola Terrace',
    railing: 'Toughened Glass',
    doorStyle: 'Glass & Steel Pivot',
    windowStyle: 'Corner Ribbon',
    windowFrameColor: '#413D37',
  },
  'Traditional Indian': {
    tagline: 'Pillared veranda, terracotta tiles, carved teak & courtyard warmth',
    wallColor: '#F6E8D2',
    roofColor: '#9E4B32',
    material: 'Exposed Brick',
    roofType: 'Sloped Mangalore Tile',
    railing: 'Traditional Jali',
    doorStyle: 'Brass Studded Traditional',
    windowStyle: 'Casement Timber',
    windowFrameColor: '#5B3A24',
  },
  'South Indian traditional': {
    tagline: 'Athangudi & Chettinad courtyard hues with sloped clay roof overhangs',
    wallColor: '#FBF2DE',
    roofColor: '#A64A2B',
    material: 'Exposed Brick',
    roofType: 'Sloped Mangalore Tile',
    railing: 'Traditional Jali',
    doorStyle: 'Teak Carved',
    windowStyle: 'Casement Timber',
    windowFrameColor: '#6B3F22',
  },
  Minimalist: {
    tagline: 'Pure geometric white stucco volumes with slim matte charcoal frames',
    wallColor: '#F8F8F6',
    roofColor: '#393E41',
    material: 'Architectural Concrete',
    roofType: 'Flat Parapet',
    railing: 'SS Wire Rail',
    doorStyle: 'Fluted Flush Timber',
    windowStyle: 'Corner Ribbon',
    windowFrameColor: '#25292C',
  },
  Luxury: {
    tagline: 'Double-height travertine porticos, brass accents & backlit facade',
    wallColor: '#EDE4D3',
    roofColor: '#473D35',
    material: 'Stone Cladding',
    roofType: 'Flat Parapet',
    railing: 'Toughened Glass',
    doorStyle: 'Teak Carved',
    windowStyle: 'Full-Height Sliding',
    windowFrameColor: '#3B2F23',
  },
  Colonial: {
    tagline: 'Symmetrical columned porch, arched casements & crisp white trim',
    wallColor: '#FAF6EE',
    roofColor: '#6E493A',
    material: 'Stucco Plaster',
    roofType: 'Sloped Mangalore Tile',
    railing: 'Mild Steel & Wood',
    doorStyle: 'Teak Carved',
    windowStyle: 'Arched Heritage',
    windowFrameColor: '#495449',
  },
  Mediterranean: {
    tagline: 'Sunbaked cream stucco, arched loggias & warm clay terracotta roof',
    wallColor: '#F5E4C8',
    roofColor: '#B55B38',
    material: 'Stucco Plaster',
    roofType: 'Sloped Mangalore Tile',
    railing: 'Mild Steel & Wood',
    doorStyle: 'Teak Carved',
    windowStyle: 'Arched Heritage',
    windowFrameColor: '#5C4131',
  },
  Tropical: {
    tagline: 'Deep monsoon eaves, bamboo screens, courtyard greens & teak decks',
    wallColor: '#EAE4D5',
    roofColor: '#4F5A45',
    material: 'Timber Louvers',
    roofType: 'Courtyard Overhang',
    railing: 'Mild Steel & Wood',
    doorStyle: 'Fluted Flush Timber',
    windowStyle: 'Full-Height Sliding',
    windowFrameColor: '#4D3C2C',
  },
  Industrial: {
    tagline: 'Raw architectural concrete, exposed brick bays & steel mullions',
    wallColor: '#D6D3CE',
    roofColor: '#2D3032',
    material: 'Architectural Concrete',
    roofType: 'Flat Parapet',
    railing: 'SS Wire Rail',
    doorStyle: 'Glass & Steel Pivot',
    windowStyle: 'Corner Ribbon',
    windowFrameColor: '#1E2022',
  },
  Scandinavian: {
    tagline: 'Light Nordic birch, soft chalk facade & serene uncluttered glazing',
    wallColor: '#F2F0EA',
    roofColor: '#5B646B',
    material: 'Timber Louvers',
    roofType: 'Pergola Terrace',
    railing: 'SS Wire Rail',
    doorStyle: 'Fluted Flush Timber',
    windowStyle: 'Full-Height Sliding',
    windowFrameColor: '#5C5B55',
  },
  'Eco-friendly': {
    tagline: 'Earthy AAC + lime plaster, rooftop solar, bio-pergola & breeze blocks',
    wallColor: '#E8ECE3',
    roofColor: '#48605E',
    material: 'Exposed Brick',
    roofType: 'Pergola Terrace',
    railing: 'Traditional Jali',
    doorStyle: 'Fluted Flush Timber',
    windowStyle: 'Casement Timber',
    windowFrameColor: '#3E5449',
  },
};

export const ROOM_DEFAULT_SIZES: Record<RoomCategory, { widthFt: number; depthFt: number }> = {
  'Living room': { widthFt: 16, depthFt: 14 },
  'Master bedroom': { widthFt: 14, depthFt: 13 },
  Bedroom: { widthFt: 12, depthFt: 11 },
  'Guest bedroom': { widthFt: 12, depthFt: 11 },
  'Children bedroom': { widthFt: 11, depthFt: 11 },
  'Family lounge': { widthFt: 14, depthFt: 12 },
  'Dining room': { widthFt: 12, depthFt: 11 },
  Kitchen: { widthFt: 11, depthFt: 10 },
  Bathroom: { widthFt: 7, depthFt: 6 },
  'Attached bathroom': { widthFt: 8, depthFt: 6 },
  'Common bathroom': { widthFt: 7, depthFt: 5.5 },
  Balcony: { widthFt: 11, depthFt: 5 },
  'Pooja room': { widthFt: 6, depthFt: 5.5 },
  'Study room': { widthFt: 10, depthFt: 9.5 },
  'Home office': { widthFt: 11, depthFt: 10 },
  'Home theatre': { widthFt: 15, depthFt: 13 },
  'Gym room': { widthFt: 12, depthFt: 11 },
  'Store room': { widthFt: 7, depthFt: 6 },
  'Utility room': { widthFt: 8, depthFt: 5 },
  'Laundry room': { widthFt: 7, depthFt: 5 },
  'Dressing room': { widthFt: 8, depthFt: 6.5 },
  'Servant room': { widthFt: 9, depthFt: 8 },
  'Walk-in wardrobe': { widthFt: 8, depthFt: 6 },
};

export function createDefaultRooms(floors: number, bedrooms: number): StudioRoomItem[] {
  const list: StudioRoomItem[] = [
    {
      id: 'room-living-0',
      type: 'Living room',
      label: 'Living room',
      floorIndex: 0,
      widthFt: 16,
      depthFt: 14,
      preferredZone: 'Front',
    },
    {
      id: 'room-kitchen-0',
      type: 'Kitchen',
      label: 'Kitchen',
      floorIndex: 0,
      widthFt: 11,
      depthFt: 10,
      preferredZone: 'South-East',
    },
    {
      id: 'room-dining-0',
      type: 'Dining room',
      label: 'Dining room',
      floorIndex: 0,
      widthFt: 12,
      depthFt: 11,
      preferredZone: 'Center',
    },
    {
      id: 'room-pooja-0',
      type: 'Pooja room',
      label: 'Pooja room',
      floorIndex: 0,
      widthFt: 6,
      depthFt: 5.5,
      preferredZone: 'North-East',
    },
    {
      id: 'room-bath-common-0',
      type: 'Common bathroom',
      label: 'Common bathroom',
      floorIndex: 0,
      widthFt: 7,
      depthFt: 5.5,
      preferredZone: 'Rear',
    },
  ];

  const count = Math.max(1, bedrooms);
  for (let i = 0; i < count; i++) {
    const fl = floors > 1 ? (i === 0 ? 0 : Math.min(floors - 1, Math.ceil(i / 2))) : 0;
    const isMaster = i === 0;
    const type: RoomCategory = isMaster
      ? 'Master bedroom'
      : i === count - 1 && count >= 3
        ? 'Guest bedroom'
        : 'Bedroom';
    list.push({
      id: `room-bed-${i + 1}`,
      type,
      label: isMaster ? 'Master bedroom' : `Bedroom ${i + 1}`,
      floorIndex: fl,
      widthFt: isMaster ? 14 : 12,
      depthFt: isMaster ? 13 : 11,
      preferredZone: isMaster ? 'South-West' : 'Rear',
    });
    list.push({
      id: `room-bath-${i + 1}`,
      type: 'Attached bathroom',
      label: `Bathroom ${i + 1}`,
      floorIndex: fl,
      widthFt: 7.5,
      depthFt: 5.5,
      preferredZone: 'Corner',
    });
  }

  if (floors >= 2) {
    list.push(
      {
        id: 'room-lounge-1',
        type: 'Family lounge',
        label: 'Family lounge',
        floorIndex: 1,
        widthFt: 14,
        depthFt: 12,
        preferredZone: 'Center',
      },
      {
        id: 'room-office-1',
        type: 'Home office',
        label: 'Home office',
        floorIndex: 1,
        widthFt: 11,
        depthFt: 10,
        preferredZone: 'Front',
      },
      {
        id: 'room-balcony-1',
        type: 'Balcony',
        label: 'Balcony deck',
        floorIndex: 1,
        widthFt: 12,
        depthFt: 5,
        preferredZone: 'Front',
      }
    );
  }

  if (floors >= 3) {
    list.push({
      id: 'room-theatre-2',
      type: 'Home theatre',
      label: 'Home theatre',
      floorIndex: 2,
      widthFt: 15,
      depthFt: 13,
      preferredZone: 'Center',
    });
  }

  return list;
}

export function createInitialStudioConfig(site: Site, design: Design): StudioConfig {
  const widthFt = site.unit === 'm' ? Math.round(site.width / 0.3048) : Math.round(site.width);
  const depthFt = site.unit === 'm' ? Math.round(site.depth / 0.3048) : Math.round(site.depth);
  const roadFt = site.unit === 'm' ? Math.round(site.road / 0.3048) : Math.round(site.road);
  const preset = ARCHITECTURAL_STYLE_PRESETS.Contemporary;

  return {
    plot: {
      location: site.address,
      width: widthFt,
      depth: depthFt,
      areaUnit: site.unit === 'm' ? 'm²' : 'sq ft',
      plotShape: widthFt === depthFt ? 'Square' : 'Rectangular',
      facing: site.frontage,
      roadWidthFt: roadFt,
      roadSides: 1,
      cornerPlot: false,
      landType: 'Residential Approved',
      groundSlope: 'Level',
      soilType: 'Red Soil',
      setbackFrontFt: 10,
      setbackRearFt: 5,
      setbackLeftFt: 3.5,
      setbackRightFt: 3.5,
      useCustomSetbacks: false,
    },
    buildingType: design.floors >= 2 ? 'Residential villa' : 'Independent house',
    floors: {
      preset:
        design.floors === 1
          ? 'Ground floor only'
          : design.floors === 2
            ? 'G+1'
            : design.floors === 3
              ? 'G+2'
              : 'G+3',
      count: design.floors,
      basement: false,
      stiltParking: design.stilt,
      terraceFloor: true,
      floorHeightFt: 10.5,
      ceilingHeightFt: 10,
      doubleHeightLiving: false,
      futureExpansion: true,
      perFloorFocus: [
        'Living room, kitchen, dining, pooja & parking',
        'Bedrooms, attached bathrooms, family lounge & balcony',
        'Guest suite, home theatre & terrace garden',
      ],
    },
    rooms: createDefaultRooms(design.floors, design.bedrooms),
    kitchen: {
      layout: 'Modular kitchen',
      utilityArea: true,
      pantryRoom: false,
      breakfastCounter: true,
    },
    architecturalStyle: 'Contemporary',
    exterior: {
      wallColor: preset.wallColor,
      material: preset.material,
      facadeDesign: 'Clean Linear Cantilever',
      roofType: preset.roofType,
      roofColor: preset.roofColor,
      mainEntranceDesign: 'Grand Double Portal',
      mainDoorStyle: 'Fluted Flush Timber',
      windowStyle: preset.windowStyle,
      windowSize: 'Large Panoramic',
      windowFrameColor: preset.windowFrameColor,
      glassType: 'Clear Double Glazed',
      balconyDesign: 'Cantilevered Deck',
      balconyRailingMaterial: preset.railing,
      exteriorLighting: 'Warm Wash + Soffit LED',
      elevationDesign: 'Asymmetric Contemporary',
      decorativeWallPanels: 'Teak Slats',
      compoundWallDesign: 'Plastered + Lighting',
      entranceGateDesign: 'Automated Timber & Steel',
    },
    outdoor: {
      privateGarden: true,
      terraceGarden: false,
      swimmingPool: false,
      poolSizeFt: '12 × 24 ft',
      poolShape: 'Rectangular',
      poolDepthFt: 4.5,
      poolLocation: 'Rear Lawn',
      childrensPlayArea: false,
      outdoorSeating: true,
      carParking: true,
      twoWheelerParking: true,
      parkingSpaces: 2,
      garage: false,
      evCharging: true,
      securityCabin: false,
      lift: false,
      staircaseType: 'Dog-leg Internal',
      outdoorKitchen: false,
      outdoorDining: false,
      pergola: true,
      courtyard: design.style === 'courtyard',
      waterFountain: false,
      petArea: false,
      boundaryWall: true,
    },
    vastu: {
      enabled: true,
      mainEntranceDir: site.frontage === 'South' ? 'East' : site.frontage,
      kitchenDir: 'South-East',
      masterBedroomDir: 'South-West',
      poojaDir: 'North-East',
      staircasePlacement: 'South-West',
    },
    sustainability: {
      naturalLighting: 'High',
      crossVentilation: 'High',
      windowOrientation: 'East-North Dominant',
      rainwaterHarvesting: true,
      solarPanels: false,
      solarWaterHeater: true,
      energyEfficientLighting: true,
      naturalVentilation: true,
      sustainableMaterials: true,
      accessibilityRequired: false,
      wheelchairEntrance: false,
    },
    materials: {
      quality: 'Standard',
      brickType: 'AAC Blocks',
      cementGrade: 'PPC Eco Blend',
      concreteType: 'RMC M25 Ready-Mix',
      steelType: 'Fe550D TMT',
      flooringMaterial: 'Double-Charged Vitrified',
      roofingMaterial: 'Cool-Roof Waterproof RCC',
      wallFinishing: 'Acrylic Putty + Royal Emulsion',
      doorMaterial: 'Engineered Flush + Veneer',
      windowMaterial: 'UPVC Double Glazed',
      insulationMaterial: 'AAC Thermal + Roof XPS',
      claddingMaterial: 'Natural Slate & Timber',
    },
    budget: {
      minBudgetInr: 4500000,
      maxBudgetInr: 9500000,
      startDate: '2027-01-04',
      expectedCompletionDate: '2027-11-20',
      preferredDurationMonths: 11,
      labourPreference: 'Turnkey Contractor',
      builderPreference: 'Verified Turnkey Firm',
      contingencyPct: 5,
      interiorBudgetInr: 950000,
      landscapingBudgetInr: 180000,
    },
    advancedNotes: '',
  };
}

export function computePlotAndUsableMetrics(config: StudioConfig, site: Site) {
  const plotSqFt = Math.max(100, config.plot.width * config.plot.depth);
  const plotSqYd = plotSqFt / 9;
  const plotSqM = plotSqFt * 0.09290304;

  const statutory = calculate(site);
  const statutoryFrontFt = statutory.front ? statutory.front / 0.3048 : 8;
  const statutoryRearFt = statutory.rear ? statutory.rear / 0.3048 : 4;
  const statutorySideFt = statutory.side ? statutory.side / 0.3048 : 3.5;

  const frontFt = config.plot.useCustomSetbacks ? config.plot.setbackFrontFt : statutoryFrontFt;
  const rearFt = config.plot.useCustomSetbacks ? config.plot.setbackRearFt : statutoryRearFt;
  const leftFt = config.plot.useCustomSetbacks ? config.plot.setbackLeftFt : statutorySideFt;
  const rightFt = config.plot.useCustomSetbacks ? config.plot.setbackRightFt : statutorySideFt;

  const buildableW = Math.max(12, config.plot.width - leftFt - rightFt);
  const buildableD = Math.max(12, config.plot.depth - frontFt - rearFt);
  const usableFootprintSqFt = buildableW * buildableD;
  const floorCount = Math.max(1, config.floors.count);
  const basementSqFt = config.floors.basement ? usableFootprintSqFt * 0.85 : 0;
  const builtUpSqFt = usableFootprintSqFt * floorCount + basementSqFt;

  return {
    plotSqFt,
    plotSqYd,
    plotSqM,
    frontFt,
    rearFt,
    leftFt,
    rightFt,
    buildableW,
    buildableD,
    usableFootprintSqFt,
    builtUpSqFt,
  };
}

export function generateSynchronizedFloorPlan(
  config: StudioConfig,
  floorIndex: number,
  footprintWidthFt: number,
  footprintDepthFt: number
): {
  rooms2D: PositionedRoom2D[];
  totalAssignedSqFt: number;
  capacityWarning: string | null;
} {
  const floorRooms = config.rooms.filter((r) => r.floorIndex === floorIndex);
  const effectiveRooms =
    floorRooms.length > 0
      ? floorRooms
      : [
          {
            id: `flex-${floorIndex}`,
            type: 'Family lounge' as RoomCategory,
            label: floorIndex === 0 ? 'Open Living Hall' : `Floor ${floorIndex} Hall`,
            floorIndex,
            widthFt: Math.max(10, Number((footprintWidthFt * 0.8).toFixed(1))),
            depthFt: Math.max(10, Number((footprintDepthFt * 0.7).toFixed(1))),
            preferredZone: 'Center' as const,
          },
        ];

  const usableArea = Math.max(100, footprintWidthFt * footprintDepthFt);
  const totalAssignedSqFt = effectiveRooms.reduce(
    (sum, r) => sum + r.widthFt * r.depthFt,
    0
  );

  // Lay out rooms neatly onto normalized columns inside footprint bounds so 2D CAD remains legible
  const cols = effectiveRooms.length >= 5 ? 3 : 2;
  const rows = Math.ceil(effectiveRooms.length / cols);
  const cellW = footprintWidthFt / cols;
  const cellD = footprintDepthFt / rows;

  const rooms2D: PositionedRoom2D[] = effectiveRooms.map((rm, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    return {
      ...rm,
      xFt: Number((col * cellW).toFixed(2)),
      yFt: Number((row * cellD).toFixed(2)),
      widthFt: Number(Math.min(cellW, Math.max(6, rm.widthFt)).toFixed(1)),
      depthFt: Number(Math.min(cellD, Math.max(5.5, rm.depthFt)).toFixed(1)),
      areaSqFt: Math.round(rm.widthFt * rm.depthFt),
      doors: rm.type === 'Balcony' ? 1 : 1,
      windows: ['Living room', 'Master bedroom', 'Bedroom', 'Kitchen', 'Home office'].includes(
        rm.type
      )
        ? 2
        : 1,
    };
  });

  const capacityWarning =
    totalAssignedSqFt > usableArea * 1.06
      ? `Selected rooms on this floor total ${Math.round(totalAssignedSqFt)} sq ft, exceeding usable floor plate (${Math.round(usableArea)} sq ft). Increase plot size, add a floor, or reduce room sizes.`
      : null;

  return { rooms2D, totalAssignedSqFt, capacityWarning };
}

export interface BudgetCategoryLine {
  id: string;
  label: string;
  percentage: number;
  amountInr: number;
}

export interface ConstructionBudgetReport {
  totalEstimatedBudgetInr: number;
  baseConstructionCostInr: number;
  plotSqFt: number;
  builtUpSqFt: number;
  costPerSqFtInr: number;
  quality: ConstructionQuality;
  estimatedMaterialCostInr: number;
  estimatedLabourCostInr: number;
  estimatedAdditionalExpensesInr: number;
  contingencyAmountInr: number;
  interiorCostInr: number;
  landscapingCostInr: number;
  budgetDifferenceInr: number;
  isWithinMaxBudget: boolean;
  categories: BudgetCategoryLine[];
  materials: Array<{ name: string; quantity: string; unit: string; unitCostInr: number; totalInr: number }>;
  labour: Array<{ role: string; count: number; days: number; dailyWageInr: number; totalInr: number }>;
  rateDisclosure: string;
}

export interface StudioLiveRateOverrides {
  qualityRatesPerSqFt?: Partial<Record<'Economy' | 'Standard' | 'Premium' | 'Luxury', number>>;
  cementUnitPrice?: number;
  steelTonnePrice?: number;
  brickUnitPrice?: number;
  labourDailyRates?: Record<string, number>;
}

export function calculateConstructionBudget(
  config: StudioConfig,
  site: Site,
  design: Design,
  syncedInteriorCostInr?: number,
  rateOverrides?: StudioLiveRateOverrides
): ConstructionBudgetReport {
  const plotSqFt = Math.max(200, config.plot.width * config.plot.depth);
  const g = geometry(calculate(site), design);
  const gBuiltUpSqFt = g.builtUp / 0.09290304;
  const metrics = computePlotAndUsableMetrics(config, site);
  const builtUpSqFt = Math.round(
    Math.max(metrics.usableFootprintSqFt * config.floors.count, gBuiltUpSqFt)
  );

  const qualityBaseRate: Record<ConstructionQuality, number> = {
    Economy: rateOverrides?.qualityRatesPerSqFt?.Economy ?? 1650,
    Standard: rateOverrides?.qualityRatesPerSqFt?.Standard ?? 2050,
    Premium: rateOverrides?.qualityRatesPerSqFt?.Premium ?? 2650,
    Luxury: rateOverrides?.qualityRatesPerSqFt?.Luxury ?? 3350,
    Custom: 2350,
  };

  let ratePerSqFt = qualityBaseRate[config.materials.quality] ?? 2050;
  if (config.architecturalStyle === 'Luxury' || config.architecturalStyle === 'Colonial') {
    ratePerSqFt += 180;
  } else if (config.architecturalStyle === 'Traditional Indian' || config.architecturalStyle === 'South Indian traditional') {
    ratePerSqFt += 120;
  }

  if (config.materials.brickType === 'Red Clay Bricks') ratePerSqFt += 35;
  if (config.materials.flooringMaterial === 'Italian Marble') ratePerSqFt += 160;
  else if (config.materials.flooringMaterial === 'Teak & Wood') ratePerSqFt += 130;
  if (config.materials.doorMaterial === 'Burma Teak') ratePerSqFt += 65;

  const outdoorAddOn =
    (config.outdoor.swimmingPool ? 680000 : 0) +
    (config.outdoor.lift ? 850000 : 0) +
    (config.outdoor.privateGarden || config.outdoor.terraceGarden ? config.budget.landscapingBudgetInr : 0) +
    (config.outdoor.evCharging ? 65000 : 0) +
    (config.sustainability.solarPanels ? 240000 : 0) +
    (config.sustainability.rainwaterHarvesting ? 75000 : 0) +
    (config.floors.basement ? 520000 : 0);

  const structuralSubTotal = Math.round(builtUpSqFt * ratePerSqFt);
  const effectiveInteriorInr =
    syncedInteriorCostInr !== undefined ? Math.round(syncedInteriorCostInr) : Math.round(config.budget.interiorBudgetInr);

  // Align percentages cleanly around the 11 reference categories while incorporating real interior/outdoor additions without double counting
  const baseWeights: Array<[string, string, number]> = [
    ['prep', 'Site Preparation and Excavation', config.floors.basement ? 7 : 5],
    ['rcc', 'Foundation and RCC Structure', config.floors.count >= 3 ? 32 : 30],
    ['brick', 'Brickwork and Wall Construction', 15],
    ['roof', 'Roofing and Waterproofing', config.exterior.roofType === 'Sloped Mangalore Tile' ? 10 : 8],
    ['electrical', 'Electrical Work', config.sustainability.solarPanels ? 7 : 6],
    ['plumbing', 'Plumbing and Sanitary Work', config.outdoor.swimmingPool ? 8 : 6],
    ['flooring', 'Flooring and Tiling', config.materials.flooringMaterial === 'Italian Marble' ? 10 : 8],
    ['doors', 'Doors and Windows', 7],
    ['painting', 'Painting and Finishing', 5],
    ['interior', 'Interior Work', 5],
    ['contingency', 'Contingency and Additional Fees', Math.max(2, Math.min(12, config.budget.contingencyPct || 5))],
  ];

  const weightSum = baseWeights.reduce((acc, [, , w]) => acc + w, 0);
  const rawStructuralPlusExtra = structuralSubTotal + outdoorAddOn;

  // Replace the default 5% interior share when explicit Interior Studio cost is saved, avoiding double-counting
  const nonInteriorBase = Math.round(rawStructuralPlusExtra * 0.95);
  const preContingencyTotal = nonInteriorBase + effectiveInteriorInr;
  const contingencyPct = Math.max(2, Math.min(15, config.budget.contingencyPct || 5));
  const contingencyAmountInr = Math.round((preContingencyTotal * contingencyPct) / 100);
  const totalEstimatedBudgetInr = preContingencyTotal + contingencyAmountInr;

  const categories: BudgetCategoryLine[] = baseWeights.map(([id, label, w]) => {
    if (id === 'interior') {
      return {
        id,
        label,
        percentage: Number(((effectiveInteriorInr / totalEstimatedBudgetInr) * 100).toFixed(1)),
        amountInr: effectiveInteriorInr,
      };
    }
    if (id === 'contingency') {
      return {
        id,
        label,
        percentage: Number(((contingencyAmountInr / totalEstimatedBudgetInr) * 100).toFixed(1)),
        amountInr: contingencyAmountInr,
      };
    }
    const nonContNonIntWeight = weightSum - baseWeights[9][2] - baseWeights[10][2];
    const amt = Math.round((w / nonContNonIntWeight) * nonInteriorBase);
    return {
      id,
      label,
      percentage: Number(((amt / totalEstimatedBudgetInr) * 100).toFixed(1)),
      amountInr: amt,
    };
  });

  const cementBags = Math.round(builtUpSqFt * 0.42);
  const steelKg = Math.round(builtUpSqFt * 4.1);
  const bricksCount = Math.round(builtUpSqFt * 9.5);
  const sandCft = Math.round(builtUpSqFt * 1.9);
  const aggregateCft = Math.round(builtUpSqFt * 1.45);
  const flooringSqFt = Math.round(builtUpSqFt * 1.08);
  const paintLitres = Math.round(builtUpSqFt * 0.19);
  const electricalPoints = Math.max(40, Math.round(builtUpSqFt / 22));
  const plumbingPoints = Math.max(12, config.rooms.filter((r) => r.type.includes('bathroom') || r.type === 'Kitchen').length * 6);

  const cementRate = rateOverrides?.cementUnitPrice ?? 395;
  const steelRate = rateOverrides?.steelTonnePrice ?? 68500;
  const brickRate = rateOverrides?.brickUnitPrice ?? 9;

  const materials = [
    { name: `Cement (${config.materials.cementGrade})`, quantity: cementBags.toLocaleString('en-IN'), unit: 'Bags (50 kg)', unitCostInr: cementRate, totalInr: cementBags * cementRate },
    { name: `Steel (${config.materials.steelType})`, quantity: (steelKg / 1000).toFixed(2), unit: 'Tonnes', unitCostInr: steelRate, totalInr: Math.round((steelKg / 1000) * steelRate) },
    { name: config.materials.brickType, quantity: bricksCount.toLocaleString('en-IN'), unit: 'Units', unitCostInr: brickRate, totalInr: bricksCount * brickRate },
    { name: 'River / M-Sand', quantity: sandCft.toLocaleString('en-IN'), unit: 'Cu.ft', unitCostInr: 58, totalInr: sandCft * 58 },
    { name: 'Crushed Aggregate (20mm / 12mm)', quantity: aggregateCft.toLocaleString('en-IN'), unit: 'Cu.ft', unitCostInr: 44, totalInr: aggregateCft * 44 },
    { name: `Flooring (${config.materials.flooringMaterial})`, quantity: flooringSqFt.toLocaleString('en-IN'), unit: 'Sq.ft', unitCostInr: config.materials.flooringMaterial === 'Italian Marble' ? 280 : 125, totalInr: flooringSqFt * (config.materials.flooringMaterial === 'Italian Marble' ? 280 : 125) },
    { name: 'Interior & Exterior Paint', quantity: paintLitres.toLocaleString('en-IN'), unit: 'Litres', unitCostInr: 460, totalInr: paintLitres * 460 },
    { name: 'Electrical Conduits, Wiring & DB', quantity: String(electricalPoints), unit: 'Circuits/Points', unitCostInr: 1850, totalInr: electricalPoints * 1850 },
    { name: 'Plumbing CPVC/UPVC & Sanitary', quantity: String(plumbingPoints), unit: 'Fixture Units', unitCostInr: 4200, totalInr: plumbingPoints * 4200 },
  ];

  const lw = (role: string, fallback: number) => rateOverrides?.labourDailyRates?.[role] ?? fallback;
  const durationScale = Math.max(0.75, builtUpSqFt / 2000);
  const labour = [
    { role: 'Civil engineers', count: 1, days: Math.round(120 * durationScale), dailyWageInr: lw('Civil engineers', 1900), totalInr: Math.round(120 * durationScale) * lw('Civil engineers', 1900) },
    { role: 'Site supervisors', count: 1, days: Math.round(210 * durationScale), dailyWageInr: lw('Site supervisors', 1200), totalInr: Math.round(210 * durationScale) * lw('Site supervisors', 1200) },
    { role: 'Masons', count: Math.max(4, Math.round(5 * durationScale)), days: Math.round(95 * durationScale), dailyWageInr: lw('Masons', 950), totalInr: Math.max(4, Math.round(5 * durationScale)) * Math.round(95 * durationScale) * lw('Masons', 950) },
    { role: 'Carpenters', count: Math.max(2, Math.round(3 * durationScale)), days: Math.round(55 * durationScale), dailyWageInr: lw('Carpenters', 980), totalInr: Math.max(2, Math.round(3 * durationScale)) * Math.round(55 * durationScale) * lw('Carpenters', 980) },
    { role: 'Electricians', count: 2, days: Math.round(38 * durationScale), dailyWageInr: lw('Electricians', 920), totalInr: 2 * Math.round(38 * durationScale) * lw('Electricians', 920) },
    { role: 'Plumbers', count: 2, days: Math.round(36 * durationScale), dailyWageInr: lw('Plumbers', 920), totalInr: 2 * Math.round(36 * durationScale) * lw('Plumbers', 920) },
    { role: 'Painters', count: Math.max(3, Math.round(4 * durationScale)), days: Math.round(32 * durationScale), dailyWageInr: lw('Painters', 820), totalInr: Math.max(3, Math.round(4 * durationScale)) * Math.round(32 * durationScale) * lw('Painters', 820) },
    { role: 'General construction workers', count: Math.max(6, Math.round(8 * durationScale)), days: Math.round(135 * durationScale), dailyWageInr: lw('General workers', 620), totalInr: Math.max(6, Math.round(8 * durationScale)) * Math.round(135 * durationScale) * lw('General workers', 620) },
    { role: 'Tile installation workers', count: Math.max(2, Math.round(3 * durationScale)), days: Math.round(28 * durationScale), dailyWageInr: lw('Tile installation workers', 960), totalInr: Math.max(2, Math.round(3 * durationScale)) * Math.round(28 * durationScale) * lw('Tile installation workers', 960) },
  ];

  const estimatedMaterialCostInr = materials.reduce((s, m) => s + m.totalInr, 0);
  const estimatedLabourCostInr = labour.reduce((s, l) => s + l.totalInr, 0);
  const estimatedAdditionalExpensesInr = Math.max(
    0,
    totalEstimatedBudgetInr -
      estimatedMaterialCostInr -
      estimatedLabourCostInr -
      contingencyAmountInr
  );

  const landscapingCostInr =
    config.outdoor.privateGarden || config.outdoor.terraceGarden
      ? config.budget.landscapingBudgetInr
      : 0;

  return {
    totalEstimatedBudgetInr,
    baseConstructionCostInr: structuralSubTotal,
    plotSqFt,
    builtUpSqFt,
    costPerSqFtInr: Math.round(totalEstimatedBudgetInr / Math.max(1, builtUpSqFt)),
    quality: config.materials.quality,
    estimatedMaterialCostInr,
    estimatedLabourCostInr,
    estimatedAdditionalExpensesInr,
    contingencyAmountInr,
    interiorCostInr: effectiveInteriorInr,
    landscapingCostInr,
    budgetDifferenceInr: config.budget.maxBudgetInr - totalEstimatedBudgetInr,
    isWithinMaxBudget: totalEstimatedBudgetInr <= config.budget.maxBudgetInr,
    categories,
    materials,
    labour,
    rateDisclosure:
      'Indicative planning estimate computed using configurable Telangana benchmark material and labour rates; obtain a BOQ quote from a licensed contractor before execution.',
  };
}

export interface TimelineStage11 {
  id: string;
  name: string;
  days: number;
  weightPct: number;
  cumulativePct: number;
  startDayOffset: number;
  startDate: string;
  endDate: string;
  labourCount: number;
  estimatedCostInr: number;
  dependencies: string[];
  details: string;
}

export function calculateConstructionTimeline11(
  config: StudioConfig,
  scheduleInput: ScheduleInput,
  budgetReport: ConstructionBudgetReport
): {
  totalDays: number;
  totalMonths: number;
  startDate: string;
  completionDate: string;
  stages: TimelineStage11[];
} {
  const areaFactor = Math.max(0.75, Math.min(2.2, budgetReport.builtUpSqFt / 2200));
  const floorFactor = 1 + Math.max(0, config.floors.count - 2) * 0.18;
  const methodFactor = scheduleInput.method === 'Precast' ? 0.78 : 1;

  const baseDefs: Array<{
    id: string;
    name: string;
    baseDays: number;
    weightPct: number;
    overlapShift: number;
    labourCount: number;
    deps: string[];
    details: string;
  }> = [
    { id: 'survey', name: 'Site Survey and Planning', baseDays: 15, weightPct: 3, overlapShift: 0, labourCount: 3, deps: [], details: 'Boundary demarcation, soil testing, architectural working drawings & municipal permit filing.' },
    { id: 'prep', name: 'Site Preparation and Excavation', baseDays: config.floors.basement ? 24 : 15, weightPct: 5, overlapShift: 0, labourCount: 8, deps: ['Site Survey and Planning'], details: 'Clearing, layout marking, earth excavation & anti-termite soil treatment.' },
    { id: 'foundation', name: 'Foundation Construction', baseDays: config.floors.basement ? 42 : 30, weightPct: 12, overlapShift: 0, labourCount: 12, deps: ['Site Preparation and Excavation'], details: 'PCC bed, footing steel reinforcement, plinth beams and curing.' },
    { id: 'rcc', name: 'RCC Structure and Slabs', baseDays: Math.round(60 * floorFactor * methodFactor), weightPct: 25, overlapShift: 0, labourCount: 16, deps: ['Foundation Construction'], details: 'Columns, lintels, beams, roof slabs and staircase formwork across all storeys.' },
    { id: 'brickwork', name: 'Brickwork and Walls', baseDays: Math.round(35 * areaFactor), weightPct: 12, overlapShift: -10, labourCount: 10, deps: ['RCC Structure and Slabs'], details: 'External and internal partition masonry using selected wall blocks and curing.' },
    { id: 'roofing', name: 'Roofing and Waterproofing', baseDays: 20, weightPct: 8, overlapShift: -5, labourCount: 7, deps: ['Brickwork and Walls'], details: 'Parapet/sloped roof finish, terrace screed, cool-roof coat & sunken slab waterproofing.' },
    { id: 'mep', name: 'Electrical and Plumbing', baseDays: Math.round(30 * areaFactor), weightPct: 10, overlapShift: -12, labourCount: 6, deps: ['Brickwork and Walls'], details: 'Concealed conduits, CPVC/UPVC lines, drainage stacks, solar conduits & pressure testing.' },
    { id: 'flooring', name: 'Flooring and Tiling', baseDays: Math.round(25 * areaFactor), weightPct: 8, overlapShift: -5, labourCount: 6, deps: ['Electrical and Plumbing', 'Roofing and Waterproofing'], details: 'Screed leveling, selected stone/vitrified flooring, skirting & bathroom wall dadoing.' },
    { id: 'doors', name: 'Doors and Windows', baseDays: 15, weightPct: 5, overlapShift: -5, labourCount: 5, deps: ['Brickwork and Walls'], details: 'Frame alignment, shutters, UPVC/aluminium glazing & main entrance hardware fitting.' },
    { id: 'finishing', name: 'Painting and Interior Finishing', baseDays: Math.round(30 * areaFactor), weightPct: 8, overlapShift: -4, labourCount: 9, deps: ['Flooring and Tiling', 'Doors and Windows'], details: 'Two-coat wall putty, primer, emulsion coats, cabinetry, lighting & interior fixtures.' },
    { id: 'handover', name: 'Final Inspection and Handover', baseDays: 10, weightPct: 4, overlapShift: 0, labourCount: 4, deps: ['Painting and Interior Finishing'], details: 'Snag checklist, electrical earthing/load test, rainwater pit test & key handover.' },
  ];

  const weightSum = baseDefs.reduce((s, d) => s + d.weightPct, 0);
  let cumulativePct = 0;
  const endDayByName = new Map<string, number>();

  const stages: TimelineStage11[] = baseDefs.map((def) => {
    const days = Math.max(5, def.baseDays);
    const depEnd = def.deps.length
      ? Math.max(...def.deps.map((name) => endDayByName.get(name) ?? 0))
      : 0;
    const startOffset = Math.max(0, depEnd + def.overlapShift);
    const finishOffset = startOffset + days;
    endDayByName.set(def.name, finishOffset);

    cumulativePct = Math.min(100, cumulativePct + def.weightPct);
    const startDate = workingDate(scheduleInput.start, startOffset, scheduleInput);
    const endDate = workingDate(scheduleInput.start, Math.max(startOffset, finishOffset - 1), scheduleInput);

    return {
      id: def.id,
      name: def.name,
      days,
      weightPct: Math.round((def.weightPct / weightSum) * 100),
      cumulativePct,
      startDayOffset: startOffset,
      startDate,
      endDate,
      labourCount: def.labourCount,
      estimatedCostInr: Math.round((def.weightPct / weightSum) * budgetReport.totalEstimatedBudgetInr),
      dependencies: def.deps,
      details: def.details,
    };
  });

  const totalDays = Math.max(...stages.map((s) => s.startDayOffset + s.days));
  const totalMonths = Number((totalDays / 26).toFixed(1));
  const completionDate = workingDate(scheduleInput.start, totalDays - 1, scheduleInput);

  return {
    totalDays,
    totalMonths,
    startDate: scheduleInput.start,
    completionDate,
    stages,
  };
}

export const REDESIGN_VARIANT_LABELS = [
  'Cantilevered Portal Pavilion',
  'Mirrored Courtyard Wing',
  'Stepped Veranda Terrace',
  'Twin-Bay Grand Portico',
  'Floating Upper Plinth',
  'Biophilic Split-Volume Loggia',
] as const;

export function generateFilterAwareRedesign(
  site: Site,
  design: Design,
  config: StudioConfig,
): {
  design: Design;
  config: StudioConfig;
  variantIndex: number;
  variantLabel: string;
} {
  const nextVariant = ((design.facadeVariant ?? 0) + 1) % REDESIGN_VARIANT_LABELS.length;
  const archStyle = config.architecturalStyle;
  const preset = ARCHITECTURAL_STYLE_PRESETS[archStyle];
  const isHeritage = [
    'Traditional Indian',
    'South Indian traditional',
    'Colonial',
    'Mediterranean',
  ].includes(archStyle);
  const isMinimalOrIndustrial = ['Minimalist', 'Industrial', 'Scandinavian'].includes(archStyle);
  const isBiophilic = ['Tropical', 'Eco-friendly'].includes(archStyle);

  // Preserve the user's exact requested dimensions, floors, bedrooms, and stilt setting
  const syncedFloors = Math.max(1, Math.min(5, config.floors.count || design.floors));
  const bedroomCount = Math.max(
    1,
    Math.min(
      8,
      config.rooms.filter((rm) => rm.type.toLowerCase().includes('bedroom')).length || design.bedrooms,
    ),
  );

  // Filter-coherent facade, balcony, panel, and roof refinements within the selected architectural style
  const facadeChoices: StudioConfig['exterior']['facadeDesign'][] = isHeritage
    ? ['Courtyard & Jali', 'Colonnade Porch', 'Stepped Balconies', 'Colonnade Porch', 'Courtyard & Jali', 'Stepped Balconies']
    : isMinimalOrIndustrial
      ? ['Clean Linear Cantilever', 'Stepped Balconies', 'Clean Linear Cantilever', 'Colonnade Porch', 'Stepped Balconies', 'Clean Linear Cantilever']
      : ['Clean Linear Cantilever', 'Courtyard & Jali', 'Stepped Balconies', 'Colonnade Porch', 'Clean Linear Cantilever', 'Stepped Balconies'];

  const balconyChoices: StudioConfig['exterior']['balconyDesign'][] = isHeritage
    ? ['Wrap-around Veranda', 'Recessed Sit-out', 'Wrap-around Veranda', 'Recessed Sit-out', 'Cantilevered Deck', 'Wrap-around Veranda']
    : ['Cantilevered Deck', 'Recessed Sit-out', 'Wrap-around Veranda', 'Cantilevered Deck', 'Recessed Sit-out', 'Cantilevered Deck'];

  const panelChoices: StudioConfig['exterior']['decorativeWallPanels'][] = isMinimalOrIndustrial
    ? ['None', 'Fluted Travertine', 'Teak Slats', 'None', 'Fluted Travertine', 'Teak Slats']
    : isHeritage
      ? ['Terracotta Breeze Block', 'Teak Slats', 'Terracotta Breeze Block', 'Fluted Travertine', 'Teak Slats', 'Terracotta Breeze Block']
      : ['Teak Slats', 'Fluted Travertine', 'Terracotta Breeze Block', 'Teak Slats', 'Fluted Travertine', 'Teak Slats'];

  const roofChoices: StudioConfig['exterior']['roofType'][] = isHeritage
    ? [preset.roofType, 'Sloped Mangalore Tile', 'Courtyard Overhang', 'Sloped Mangalore Tile', 'Courtyard Overhang', preset.roofType]
    : isBiophilic
      ? ['Courtyard Overhang', 'Pergola Terrace', 'Courtyard Overhang', 'Pergola Terrace', 'Flat Parapet', 'Pergola Terrace']
      : [preset.roofType, 'Pergola Terrace', 'Flat Parapet', 'Courtyard Overhang', 'Pergola Terrace', 'Flat Parapet'];

  const windowSizes: StudioConfig['exterior']['windowSize'][] = isMinimalOrIndustrial
    ? ['Large Panoramic', 'Standard', 'Large Panoramic', 'Compact Slit', 'Large Panoramic', 'Standard']
    : isHeritage
      ? ['Standard', 'Standard', 'Large Panoramic', 'Standard', 'Compact Slit', 'Standard']
      : ['Large Panoramic', 'Standard', 'Large Panoramic', 'Large Panoramic', 'Standard', 'Large Panoramic'];

  const nextMassingStyle: Design['style'] =
    nextVariant % 2 === 1 ? 'linear' : 'courtyard';

  const nextDesign: Design = {
    ...design,
    floors: syncedFloors,
    bedrooms: bedroomCount,
    stilt: config.floors.stiltParking,
    style: nextMassingStyle,
    facadeVariant: nextVariant,
  };

  const nextConfig: StudioConfig = {
    ...config,
    exterior: {
      ...config.exterior,
      facadeDesign: facadeChoices[nextVariant],
      balconyDesign: balconyChoices[nextVariant],
      decorativeWallPanels: panelChoices[nextVariant],
      roofType: roofChoices[nextVariant],
      windowSize: windowSizes[nextVariant],
      elevationDesign:
        nextVariant % 3 === 0
          ? 'Asymmetric Contemporary'
          : nextVariant % 3 === 1
            ? 'Symmetrical Classic'
            : 'Biophilic Terraced',
    },
  };

  return {
    design: nextDesign,
    config: nextConfig,
    variantIndex: nextVariant,
    variantLabel: REDESIGN_VARIANT_LABELS[nextVariant],
  };
}
