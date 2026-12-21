import type { StudioRoomItem } from './studio-architect';

export type InteriorStyle =
  | 'Modern'
  | 'Contemporary'
  | 'Traditional Indian'
  | 'South Indian traditional'
  | 'Minimalist'
  | 'Luxury'
  | 'Scandinavian'
  | 'Bohemian'
  | 'Industrial'
  | 'Coastal'
  | 'Rustic'
  | 'Classic'
  | 'Japandi';

export type MaterialOption =
  | 'Natural wood'
  | 'Oak'
  | 'Teak'
  | 'Walnut'
  | 'Marble'
  | 'Granite'
  | 'Glass'
  | 'Metal'
  | 'Ceramic'
  | 'Leather'
  | 'Fabric'
  | 'Velvet'
  | 'Laminate'
  | 'Concrete'
  | 'Natural stone'
  | 'Bamboo';

export type WallTreatment =
  | 'Solid wall color'
  | 'Wallpaper'
  | 'Textured walls'
  | 'Wooden wall panels'
  | 'Marble wall panels'
  | 'Stone cladding'
  | 'Decorative wall design';

export type FlooringOption =
  | 'Marble'
  | 'Granite'
  | 'Ceramic tiles'
  | 'Vitrified tiles'
  | 'Wooden flooring'
  | 'Oak flooring'
  | 'Laminate flooring'
  | 'Vinyl flooring'
  | 'Natural stone'
  | 'Carpet flooring';

export type FlooringFinish = 'Matte' | 'Glossy' | 'Textured';

export type FurnitureCategory =
  | 'Sofas'
  | 'Chairs'
  | 'Coffee tables'
  | 'Dining tables'
  | 'Beds'
  | 'Wardrobes'
  | 'TV units'
  | 'Bookshelves'
  | 'Study tables'
  | 'Office desks'
  | 'Kitchen cabinets'
  | 'Storage units'
  | 'Dressing tables'
  | 'Side tables'
  | 'Recliners';

export type SofaType =
  | 'Two-seater sofa'
  | 'Three-seater sofa'
  | 'L-shaped sofa'
  | 'U-shaped sofa'
  | 'Sectional sofa'
  | 'Recliner sofa'
  | 'Traditional wooden sofa';

export type CeilingType =
  | 'Plain ceiling'
  | 'False ceiling'
  | 'Wooden ceiling'
  | 'POP ceiling'
  | 'Gypsum ceiling'
  | 'Cove lighting'
  | 'Decorative ceiling';

export type LightingEnvironment =
  | 'Daylight'
  | 'Evening light'
  | 'Night lighting'
  | 'Warm lighting'
  | 'Cool lighting'
  | 'Natural lighting';

export type LightingFixture =
  | 'Ceiling lights'
  | 'Pendant lights'
  | 'Chandeliers'
  | 'LED strip lights'
  | 'Spotlights'
  | 'Wall lights'
  | 'Floor lamps'
  | 'Table lamps'
  | 'Decorative lights'
  | 'Natural daylight';

export interface FurniturePiece {
  id: string;
  category: FurnitureCategory;
  label: string;
  style: string;
  material: MaterialOption;
  color: string;
  customColor?: boolean;
  widthFt: number;
  depthFt: number;
  heightFt: number;
  xOffsetFt: number;
  zOffsetFt: number;
  rotationDeg: number;
  priceInr: number;
}

export interface RoomInteriorConfig {
  style: InteriorStyle;
  // Color customization (18 granular controls)
  wallColor: string;
  accentWallColor: string;
  backWallColor?: string;
  leftWallColor?: string;
  ceilingColor: string;
  floorColor: string;
  sofaColor: string;
  sofaCushionColor: string;
  sofaCushionPattern: 'Solid' | 'Geometric' | 'Ikat / Botanical' | 'Textured Weave';
  furnitureColor: string;
  curtainColor: string;
  carpetColor: string;
  bedColor: string;
  wardrobeColor: string;
  kitchenCabinetColor: string;
  kitchenCountertopColor: string;
  diningTableColor: string;
  chairColor: string;
  doorColor: string;
  windowFrameColor: string;
  decorColor: string;
  // Wall & Floor surfaces
  wallTreatment: WallTreatment;
  wallArt: boolean;
  tvWallUnit: boolean;
  wallMountedShelves: boolean;
  flooringMaterial: FlooringOption;
  tileSize: '2 × 2 ft' | '4 × 2 ft' | 'Large Slab' | 'Plank';
  flooringPattern: 'Straight Lay' | 'Herringbone' | 'Diagonal' | 'Bookmatch';
  floorFinish: FlooringFinish;
  // Sofa & room-specific options
  sofaType: SofaType;
  sofaUpholstery: MaterialOption;
  sofaWidthFt: number;
  bedType: 'King Upholstered' | 'Queen Teak' | 'Hydraulic Storage' | 'Platform Low';
  headboardDesign: 'Tufted Velvet' | 'Slatted Teak' | 'Cane Rattan' | 'Minimal Solid';
  wardrobeStyle: 'Floor-to-Ceiling Sliding' | 'Fluted Glass + Timber' | 'Hinged Classic';
  kitchenLayoutType: 'L-shaped modular' | 'U-shaped' | 'Island counter' | 'Parallel' | 'Straight';
  kitchenBacksplash: 'Subway Glazed' | 'Quartz Slab' | 'Handmade Pattern Tile' | 'Fluted Glass';
  hasIsland: boolean;
  hasChimney: boolean;
  sinkStyle: 'Undermount Quartz' | 'Farmhouse Apron' | 'Matte Steel';
  bathWallTiles: 'Travertine Matt' | 'Terrazzo Accent' | 'White Marble';
  vanityStyle: 'Floating Oak' | 'Stone Vessel' | 'Classic Cabinet';
  hasShowerEnclosure: boolean;
  hasBathtub: boolean;
  diningShape: 'Rectangular 6-Seater' | 'Round 4-Seater' | 'Marble 8-Seater';
  mandirDesign: 'Carved Burma Teak + Bell Canopy' | 'Backlit Onyx + Brass' | 'Stone Arch Niches';
  // Ceiling & lighting
  ceilingType: CeilingType;
  ceilingFan: boolean;
  coveLighting: boolean;
  lightingFixture: LightingFixture;
  lightIntensity: number;
  lightCount: number;
  lightTemperature: 'Warm (2700K)' | 'Neutral (4000K)' | 'Cool (6000K)';
  // Decor toggles
  decor: {
    indoorPlants: boolean;
    paintings: boolean;
    mirrors: boolean;
    curtains: boolean;
    rugs: boolean;
    lamps: boolean;
    cushions: boolean;
    photoFrames: boolean;
    showpieces: boolean;
    indianDecor: boolean;
  };
  furniture: FurniturePiece[];
}

export const INTERIOR_STYLES: Record<
  InteriorStyle,
  {
    summary: string;
    wallColor: string;
    accentWallColor: string;
    ceilingColor: string;
    floorColor: string;
    sofaColor: string;
    sofaCushionColor: string;
    furnitureColor: string;
    curtainColor: string;
    carpetColor: string;
    bedColor: string;
    wardrobeColor: string;
    cabinetColor: string;
    countertopColor: string;
    diningColor: string;
    chairColor: string;
    doorColor: string;
    windowFrameColor: string;
    decorColor: string;
    flooring: FlooringOption;
    woodMaterial: MaterialOption;
    rateMultiplier: number;
  }
> = {
  Modern: {
    summary: 'Warm cream walls, walnut credenzas & muted teal-charcoal accents',
    wallColor: '#F3EFE7',
    accentWallColor: '#0E8C84',
    ceilingColor: '#FFFFFF',
    floorColor: '#D6C7B2',
    sofaColor: '#4A5D5E',
    sofaCushionColor: '#E85D4A',
    furnitureColor: '#7A5438',
    curtainColor: '#DCE4E2',
    carpetColor: '#E5DDD0',
    bedColor: '#6C4B36',
    wardrobeColor: '#EAE4DA',
    cabinetColor: '#48605E',
    countertopColor: '#F8F7F4',
    diningColor: '#704D35',
    chairColor: '#3A4A48',
    doorColor: '#6A462F',
    windowFrameColor: '#2E3436',
    decorColor: '#0E8C84',
    flooring: 'Vitrified tiles',
    woodMaterial: 'Walnut',
    rateMultiplier: 1.0,
  },
  Contemporary: {
    summary: 'Travertine neutrals, fluted teak accents & plush upholstery',
    wallColor: '#EFE7DA',
    accentWallColor: '#C4B5A4',
    ceilingColor: '#FAF9F6',
    floorColor: '#CFC4B4',
    sofaColor: '#8B7968',
    sofaCushionColor: '#CFE3E0',
    furnitureColor: '#91633E',
    curtainColor: '#EAE2D6',
    carpetColor: '#DDD3C3',
    bedColor: '#7C573A',
    wardrobeColor: '#D7C8B5',
    cabinetColor: '#8A7968',
    countertopColor: '#F3EFE9',
    diningColor: '#865B3B',
    chairColor: '#5B4E44',
    doorColor: '#7A4F32',
    windowFrameColor: '#413D37',
    decorColor: '#A7543D',
    flooring: 'Marble',
    woodMaterial: 'Teak',
    rateMultiplier: 1.15,
  },
  'Traditional Indian': {
    summary: 'Handcrafted teak wood, warm sandstone, brass decor & terracotta warmth',
    wallColor: '#F7EBD7',
    accentWallColor: '#9B4834',
    ceilingColor: '#FFF9F0',
    floorColor: '#C9B294',
    sofaColor: '#8C432E',
    sofaCushionColor: '#D9A441',
    furnitureColor: '#6E3B1E',
    curtainColor: '#F0D9B5',
    carpetColor: '#B55B3D',
    bedColor: '#5C3118',
    wardrobeColor: '#7D4827',
    cabinetColor: '#8A4F2B',
    countertopColor: '#2B2B2B',
    diningColor: '#66381D',
    chairColor: '#7A4624',
    doorColor: '#592D14',
    windowFrameColor: '#592D14',
    decorColor: '#C58A2C',
    flooring: 'Natural stone',
    woodMaterial: 'Teak',
    rateMultiplier: 1.2,
  },
  'South Indian traditional': {
    summary: 'Athangudi hues, dark rosewood/teak pillars, ivory lime plaster & brass',
    wallColor: '#FAF2DF',
    accentWallColor: '#7D2E20',
    ceilingColor: '#FFFDF7',
    floorColor: '#B86748',
    sofaColor: '#6D3E24',
    sofaCushionColor: '#0E8C84',
    furnitureColor: '#5A301A',
    curtainColor: '#EFE0BE',
    carpetColor: '#9E4831',
    bedColor: '#542B16',
    wardrobeColor: '#6E3F23',
    cabinetColor: '#6E3F23',
    countertopColor: '#232629',
    diningColor: '#5A301A',
    chairColor: '#6D3E24',
    doorColor: '#4A2411',
    windowFrameColor: '#4A2411',
    decorColor: '#D49B35',
    flooring: 'Granite',
    woodMaterial: 'Teak',
    rateMultiplier: 1.22,
  },
  Minimalist: {
    summary: 'Crisp off-white planes, concealed storage & calm tonal woods',
    wallColor: '#F8F8F6',
    accentWallColor: '#CBD5D3',
    ceilingColor: '#FFFFFF',
    floorColor: '#DDD9D0',
    sofaColor: '#6E7474',
    sofaCushionColor: '#D8DFDE',
    furnitureColor: '#B89B7A',
    curtainColor: '#F1F0EC',
    carpetColor: '#E8E6E0',
    bedColor: '#A8947A',
    wardrobeColor: '#F0EFEA',
    cabinetColor: '#E2E0DA',
    countertopColor: '#FFFFFF',
    diningColor: '#9E876C',
    chairColor: '#595E5D',
    doorColor: '#C4B39D',
    windowFrameColor: '#2B2F30',
    decorColor: '#48605E',
    flooring: 'Vitrified tiles',
    woodMaterial: 'Oak',
    rateMultiplier: 0.95,
  },
  Luxury: {
    summary: 'Bookmatched Italian marble, velvet sofas, brass & cove glow',
    wallColor: '#EFE9DE',
    accentWallColor: '#2B010B',
    ceilingColor: '#FAF7F2',
    floorColor: '#E7E1D6',
    sofaColor: '#2B4C4A',
    sofaCushionColor: '#D9B675',
    furnitureColor: '#4E3728',
    curtainColor: '#D9CFBE',
    carpetColor: '#CFC2B0',
    bedColor: '#3C2D26',
    wardrobeColor: '#56473F',
    cabinetColor: '#352B26',
    countertopColor: '#F7F4EE',
    diningColor: '#4A3628',
    chairColor: '#2B4C4A',
    doorColor: '#3E2B20',
    windowFrameColor: '#8B7144',
    decorColor: '#C59E56',
    flooring: 'Marble',
    woodMaterial: 'Walnut',
    rateMultiplier: 1.45,
  },
  Scandinavian: {
    summary: 'Sunlit white walls, blonde oak planks & cozy soft textiles',
    wallColor: '#F5F4EF',
    accentWallColor: '#899A93',
    ceilingColor: '#FFFFFF',
    floorColor: '#D6B893',
    sofaColor: '#7C8C88',
    sofaCushionColor: '#E5B293',
    furnitureColor: '#C7A67B',
    curtainColor: '#F2F0EA',
    carpetColor: '#E3DFD7',
    bedColor: '#C7A67B',
    wardrobeColor: '#F4F2ED',
    cabinetColor: '#DDE2DF',
    countertopColor: '#FAF9F5',
    diningColor: '#C4A074',
    chairColor: '#6D7D77',
    doorColor: '#C8AE8A',
    windowFrameColor: '#5E6663',
    decorColor: '#0E8C84',
    flooring: 'Oak flooring',
    woodMaterial: 'Oak',
    rateMultiplier: 1.05,
  },
  Bohemian: {
    summary: 'Earthy terracotta, cane furniture, indoor botanicals & layered rugs',
    wallColor: '#F5ECDF',
    accentWallColor: '#C9684B',
    ceilingColor: '#FBF7F0',
    floorColor: '#C79F74',
    sofaColor: '#A85D43',
    sofaCushionColor: '#0E8C84',
    furnitureColor: '#8D5B34',
    curtainColor: '#EFE3CE',
    carpetColor: '#B85A3F',
    bedColor: '#8C5B35',
    wardrobeColor: '#C7A27C',
    cabinetColor: '#5C7C71',
    countertopColor: '#F3EAD8',
    diningColor: '#855632',
    chairColor: '#4E7065',
    doorColor: '#7A4B2A',
    windowFrameColor: '#623E24',
    decorColor: '#E85D4A',
    flooring: 'Wooden flooring',
    woodMaterial: 'Bamboo',
    rateMultiplier: 1.02,
  },
  Industrial: {
    summary: 'Exposed concrete finish, tan leather, matte steel frames & walnut',
    wallColor: '#DBD8D2',
    accentWallColor: '#4A4946',
    ceilingColor: '#EAE8E4',
    floorColor: '#A8A39A',
    sofaColor: '#7A492D',
    sofaCushionColor: '#373A3D',
    furnitureColor: '#593F2D',
    curtainColor: '#9DA19F',
    carpetColor: '#73706B',
    bedColor: '#3D3B38',
    wardrobeColor: '#4E4C49',
    cabinetColor: '#3D4245',
    countertopColor: '#2D2E30',
    diningColor: '#5C402C',
    chairColor: '#2E3033',
    doorColor: '#3A3A38',
    windowFrameColor: '#1E2022',
    decorColor: '#C96B40',
    flooring: 'Natural stone',
    woodMaterial: 'Metal',
    rateMultiplier: 1.08,
  },
  Coastal: {
    summary: 'Breezy ocean teal, sandy ivory, natural oak & linen drapes',
    wallColor: '#EAF4F2',
    accentWallColor: '#0E8C84',
    ceilingColor: '#FFFFFF',
    floorColor: '#D6BA96',
    sofaColor: '#306A72',
    sofaCushionColor: '#E85D4A',
    furnitureColor: '#B88B5D',
    curtainColor: '#F4F7F6',
    carpetColor: '#CFE3E0',
    bedColor: '#9E774E',
    wardrobeColor: '#DCEBE8',
    cabinetColor: '#0E8C84',
    countertopColor: '#FAF9F5',
    diningColor: '#AA7F54',
    chairColor: '#306A72',
    doorColor: '#9A7248',
    windowFrameColor: '#2F555B',
    decorColor: '#0E8C84',
    flooring: 'Oak flooring',
    woodMaterial: 'Natural wood',
    rateMultiplier: 1.0,
  },
  Rustic: {
    summary: 'Distressed walnut beams, natural slate stone & warm clay finishes',
    wallColor: '#EFE4D2',
    accentWallColor: '#7A543E',
    ceilingColor: '#F7F0E4',
    floorColor: '#9F8A73',
    sofaColor: '#694F3C',
    sofaCushionColor: '#B46949',
    furnitureColor: '#593B25',
    curtainColor: '#DFD2BD',
    carpetColor: '#8B745D',
    bedColor: '#543822',
    wardrobeColor: '#69472C',
    cabinetColor: '#6B4B33',
    countertopColor: '#4F4944',
    diningColor: '#5C3C24',
    chairColor: '#664B38',
    doorColor: '#4E311D',
    windowFrameColor: '#4E311D',
    decorColor: '#9B4D33',
    flooring: 'Natural stone',
    woodMaterial: 'Natural wood',
    rateMultiplier: 1.06,
  },
  Classic: {
    summary: 'Wainscoted ivory walls, rich mahogany, crystal pendant & silk tones',
    wallColor: '#F5EFE2',
    accentWallColor: '#3D524C',
    ceilingColor: '#FFFFFF',
    floorColor: '#DFD4C2',
    sofaColor: '#3F5852',
    sofaCushionColor: '#C59E56',
    furnitureColor: '#664028',
    curtainColor: '#EAE0CD',
    carpetColor: '#D4C5AF',
    bedColor: '#5E3B25',
    wardrobeColor: '#EFE7D6',
    cabinetColor: '#EAE1CF',
    countertopColor: '#F7F5F0',
    diningColor: '#5E3B25',
    chairColor: '#3D524C',
    doorColor: '#593620',
    windowFrameColor: '#593620',
    decorColor: '#B58D44',
    flooring: 'Marble',
    woodMaterial: 'Walnut',
    rateMultiplier: 1.25,
  },
  Japandi: {
    summary: 'Low-slung oak pieces, warm greige limewash & serene bamboo harmony',
    wallColor: '#ECE8DF',
    accentWallColor: '#7B7363',
    ceilingColor: '#F7F4ED',
    floorColor: '#CFAF86',
    sofaColor: '#8B8171',
    sofaCushionColor: '#596B63',
    furnitureColor: '#A9875D',
    curtainColor: '#E5DFD3',
    carpetColor: '#D7CFC0',
    bedColor: '#9E7E57',
    wardrobeColor: '#D5C7B2',
    cabinetColor: '#857762',
    countertopColor: '#F2EEE6',
    diningColor: '#9C7C55',
    chairColor: '#6E6659',
    doorColor: '#997A53',
    windowFrameColor: '#4A4338',
    decorColor: '#4D6158',
    flooring: 'Wooden flooring',
    woodMaterial: 'Bamboo',
    rateMultiplier: 1.12,
  },
};

export const MATERIAL_SWATCHES: Array<{
  name: MaterialOption;
  color: string;
  costFactor: number;
}> = [
  { name: 'Natural wood', color: '#B48252', costFactor: 1.05 },
  { name: 'Oak', color: '#C9A478', costFactor: 1.08 },
  { name: 'Teak', color: '#8C532B', costFactor: 1.24 },
  { name: 'Walnut', color: '#5E3D26', costFactor: 1.2 },
  { name: 'Marble', color: '#EDEAE2', costFactor: 1.32 },
  { name: 'Granite', color: '#56595D', costFactor: 1.1 },
  { name: 'Glass', color: '#A3C6CA', costFactor: 1.12 },
  { name: 'Metal', color: '#41464B', costFactor: 1.06 },
  { name: 'Ceramic', color: '#DFDBD2', costFactor: 0.92 },
  { name: 'Leather', color: '#78492C', costFactor: 1.25 },
  { name: 'Fabric', color: '#7D928F', costFactor: 1.0 },
  { name: 'Velvet', color: '#2F524F', costFactor: 1.18 },
  { name: 'Laminate', color: '#C9B39B', costFactor: 0.88 },
  { name: 'Concrete', color: '#ABA79E', costFactor: 0.96 },
  { name: 'Natural stone', color: '#B8AC99', costFactor: 1.14 },
  { name: 'Bamboo', color: '#C8AD76', costFactor: 1.02 },
];

export const COLOR_SWATCHES = [
  '#EAF4F2',
  '#0E8C84',
  '#2B010B',
  '#E85D4A',
  '#F5EFE7',
  '#CFE3E0',
  '#D9B675',
  '#7A4F32',
  '#48605E',
  '#9E4B32',
  '#3A4A48',
  '#FFFFFF',
];

export const FURNITURE_CATALOG: Record<
  FurnitureCategory,
  { widthFt: number; depthFt: number; heightFt: number; basePriceInr: number }
> = {
  Sofas: { widthFt: 7.2, depthFt: 3.1, heightFt: 2.8, basePriceInr: 58000 },
  Chairs: { widthFt: 2.3, depthFt: 2.3, heightFt: 2.8, basePriceInr: 14500 },
  'Coffee tables': { widthFt: 4.0, depthFt: 2.4, heightFt: 1.4, basePriceInr: 19000 },
  'Dining tables': { widthFt: 6.2, depthFt: 3.4, heightFt: 2.5, basePriceInr: 52000 },
  Beds: { widthFt: 6.4, depthFt: 6.8, heightFt: 3.2, basePriceInr: 68000 },
  Wardrobes: { widthFt: 6.5, depthFt: 2.0, heightFt: 7.2, basePriceInr: 74000 },
  'TV units': { widthFt: 6.0, depthFt: 1.5, heightFt: 5.5, basePriceInr: 36000 },
  Bookshelves: { widthFt: 4.2, depthFt: 1.3, heightFt: 6.5, basePriceInr: 24000 },
  'Study tables': { widthFt: 4.5, depthFt: 2.1, heightFt: 2.5, basePriceInr: 22000 },
  'Office desks': { widthFt: 5.2, depthFt: 2.4, heightFt: 2.5, basePriceInr: 29000 },
  'Kitchen cabinets': { widthFt: 9.0, depthFt: 2.1, heightFt: 7.0, basePriceInr: 145000 },
  'Storage units': { widthFt: 4.0, depthFt: 1.6, heightFt: 4.5, basePriceInr: 26000 },
  'Dressing tables': { widthFt: 3.2, depthFt: 1.6, heightFt: 5.5, basePriceInr: 23000 },
  'Side tables': { widthFt: 1.6, depthFt: 1.5, heightFt: 1.8, basePriceInr: 9500 },
  Recliners: { widthFt: 3.1, depthFt: 3.2, heightFt: 3.3, basePriceInr: 38000 },
};

export function createDefaultFurnitureForRoom(
  room: StudioRoomItem,
  style: InteriorStyle
): FurniturePiece[] {
  const palette = INTERIOR_STYLES[style];
  const makePiece = (
    suffix: string,
    category: FurnitureCategory,
    xOffsetFt: number,
    zOffsetFt: number,
    rotationDeg = 0,
    colorOverride?: string
  ): FurniturePiece => {
    const spec = FURNITURE_CATALOG[category];
    return {
      id: `${room.id}-${suffix}`,
      category,
      label: category.replace(/s$/, ''),
      style,
      material: palette.woodMaterial,
      color: colorOverride ?? palette.furnitureColor,
      widthFt: spec.widthFt,
      depthFt: spec.depthFt,
      heightFt: spec.heightFt,
      xOffsetFt,
      zOffsetFt,
      rotationDeg,
      priceInr: Math.round(spec.basePriceInr * palette.rateMultiplier),
    };
  };

  if (room.type === 'Living room' || room.type === 'Family lounge' || room.type === 'Home theatre') {
    return [
      makePiece('sofa', 'Sofas', 0, -room.depthFt / 2 + 2.1, 0, palette.sofaColor),
      makePiece('coffee', 'Coffee tables', 0, -room.depthFt / 2 + 6.1, 0, palette.furnitureColor),
      makePiece('tv', 'TV units', 0, room.depthFt / 2 - 1.05, 180, palette.furnitureColor),
      makePiece('chair', 'Chairs', -room.widthFt * 0.31, 0.8, 110, palette.chairColor),
    ];
  }
  if (
    room.type === 'Master bedroom' ||
    room.type === 'Bedroom' ||
    room.type === 'Guest bedroom' ||
    room.type === 'Children bedroom' ||
    room.type === 'Servant room'
  ) {
    return [
      makePiece('bed', 'Beds', -0.5, -room.depthFt / 2 + 3.65, 0, palette.bedColor),
      makePiece('side-l', 'Side tables', -4.6, -room.depthFt / 2 + 1.1, 0, palette.furnitureColor),
      makePiece('wardrobe', 'Wardrobes', room.widthFt / 2 - 1.15, 0, -90, palette.wardrobeColor),
      ...(room.type === 'Master bedroom'
        ? [makePiece('dresser', 'Dressing tables', -3.4, 2.8, 180, palette.furnitureColor)]
        : []),
    ];
  }
  if (room.type === 'Kitchen' || room.type === 'Utility room' || room.type === 'Laundry room') {
    return [
      makePiece('cab', 'Kitchen cabinets', 0, -room.depthFt / 2 + 1.23, 0, palette.cabinetColor),
      makePiece('store', 'Storage units', -3.2, 1.8, 90, palette.furnitureColor),
    ];
  }
  if (room.type === 'Dining room') {
    return [
      makePiece('dining', 'Dining tables', 0, 0, 0, palette.diningColor),
      makePiece('chair1', 'Chairs', -2.6, 0, 90, palette.chairColor),
      makePiece('chair2', 'Chairs', 2.6, 0, -90, palette.chairColor),
      makePiece('crockery', 'Storage units', 0, -3.5, 0, palette.furnitureColor),
    ];
  }
  if (room.type === 'Home office' || room.type === 'Study room') {
    return [
      makePiece('desk', 'Office desks', 0, -2.0, 0, palette.furnitureColor),
      makePiece('chair', 'Chairs', 0, 0.6, 180, palette.chairColor),
      makePiece('shelf', 'Bookshelves', -3.2, -3.2, 0, palette.furnitureColor),
    ];
  }
  if (/bathroom/i.test(room.type)) {
    return [makePiece('storage', 'Storage units', -room.widthFt * 0.16, -room.depthFt / 2 + 0.99)];
  }
  return [makePiece('storage', 'Storage units', 0, -room.depthFt / 2 + 0.99, 0, palette.furnitureColor)];
}

export function createRoomInteriorConfig(
  room: StudioRoomItem,
  style: InteriorStyle = 'Coastal'
): RoomInteriorConfig {
  const p = INTERIOR_STYLES[style];
  return {
    style,
    wallColor: p.wallColor,
    accentWallColor: p.accentWallColor,
    ceilingColor: p.ceilingColor,
    floorColor: p.floorColor,
    sofaColor: p.sofaColor,
    sofaCushionColor: p.sofaCushionColor,
    sofaCushionPattern: 'Textured Weave',
    furnitureColor: p.furnitureColor,
    curtainColor: p.curtainColor,
    carpetColor: p.carpetColor,
    bedColor: p.bedColor,
    wardrobeColor: p.wardrobeColor,
    kitchenCabinetColor: p.cabinetColor,
    kitchenCountertopColor: p.countertopColor,
    diningTableColor: p.diningColor,
    chairColor: p.chairColor,
    doorColor: p.doorColor,
    windowFrameColor: p.windowFrameColor,
    decorColor: p.decorColor,
    wallTreatment: 'Solid wall color',
    wallArt: true,
    tvWallUnit: room.type === 'Living room' || room.type === 'Family lounge',
    wallMountedShelves: false,
    flooringMaterial: p.flooring,
    tileSize: '4 × 2 ft',
    flooringPattern: 'Straight Lay',
    floorFinish: p.flooring.includes('Oak') || p.flooring.includes('Wooden') ? 'Textured' : 'Matte',
    sofaType: 'Three-seater sofa',
    sofaUpholstery: 'Fabric',
    sofaWidthFt: 7.2,
    bedType: 'Queen Teak',
    headboardDesign: 'Slatted Teak',
    wardrobeStyle: 'Floor-to-Ceiling Sliding',
    kitchenLayoutType: 'L-shaped modular',
    kitchenBacksplash: 'Quartz Slab',
    hasIsland: false,
    hasChimney: true,
    sinkStyle: 'Undermount Quartz',
    bathWallTiles: 'Travertine Matt',
    vanityStyle: 'Floating Oak',
    hasShowerEnclosure: true,
    hasBathtub: false,
    diningShape: 'Rectangular 6-Seater',
    mandirDesign: 'Carved Burma Teak + Bell Canopy',
    ceilingType: 'False ceiling',
    ceilingFan: true,
    coveLighting: true,
    lightingFixture: style === 'Luxury' ? 'Chandeliers' : 'Pendant lights',
    lightIntensity: 1.0,
    lightCount: 4,
    lightTemperature: 'Warm (2700K)',
    decor: {
      indoorPlants: true,
      paintings: true,
      mirrors: room.type.includes('bath') || room.type === 'Master bedroom',
      curtains: true,
      rugs: room.type === 'Living room' || room.type.includes('bed'),
      lamps: true,
      cushions: true,
      photoFrames: false,
      showpieces: true,
      indianDecor: style === 'Traditional Indian' || style === 'South Indian traditional' || room.type === 'Pooja room',
    },
    furniture: createDefaultFurnitureForRoom(room, style),
  };
}

export interface InteriorCostReport {
  furnitureCostInr: number;
  flooringCostInr: number;
  wallFinishingCostInr: number;
  lightingCostInr: number;
  ceilingCostInr: number;
  decorativeCostInr: number;
  kitchenInteriorCostInr: number;
  bathroomInteriorCostInr: number;
  installationCostInr: number;
  costPerRoom: Record<string, number>;
  totalInteriorCostInr: number;
  remainingInteriorBudgetInr: number;
}

export function calculateInteriorCostEstimate(
  rooms: StudioRoomItem[],
  roomConfigs: Record<string, RoomInteriorConfig>,
  interiorBudgetLimitInr: number
): InteriorCostReport {
  let furnitureCostInr = 0;
  let flooringCostInr = 0;
  let wallFinishingCostInr = 0;
  let lightingCostInr = 0;
  let ceilingCostInr = 0;
  let decorativeCostInr = 0;
  let kitchenInteriorCostInr = 0;
  let bathroomInteriorCostInr = 0;
  const costPerRoom: Record<string, number> = {};

  const flooringRates: Record<FlooringOption, number> = {
    Marble: 340,
    Granite: 210,
    'Ceramic tiles': 115,
    'Vitrified tiles': 145,
    'Wooden flooring': 260,
    'Oak flooring': 310,
    'Laminate flooring': 155,
    'Vinyl flooring': 95,
    'Natural stone': 225,
    'Carpet flooring': 130,
  };

  const wallRates: Record<WallTreatment, number> = {
    'Solid wall color': 42,
    Wallpaper: 95,
    'Textured walls': 110,
    'Wooden wall panels': 260,
    'Marble wall panels': 410,
    'Stone cladding': 240,
    'Decorative wall design': 195,
  };

  const ceilingRates: Record<CeilingType, number> = {
    'Plain ceiling': 35,
    'False ceiling': 125,
    'Wooden ceiling': 290,
    'POP ceiling': 105,
    'Gypsum ceiling': 135,
    'Cove lighting': 160,
    'Decorative ceiling': 210,
  };

  for (const room of rooms) {
    const cfg = roomConfigs[room.id] ?? createRoomInteriorConfig(room, 'Coastal');
    const areaSqFt = Math.max(25, room.widthFt * room.depthFt);
    const wallAreaSqFt = 2 * (room.widthFt + room.depthFt) * 9.5;
    const matFactor = MATERIAL_SWATCHES.find((m) => m.name === cfg.sofaUpholstery)?.costFactor ?? 1;

    const roomFurn = cfg.furniture.reduce(
      (sum, item) => sum + Math.round(item.priceInr * (item.category === 'Sofas' ? matFactor : 1)),
      0
    );
    const finishAdd = cfg.floorFinish === 'Glossy' ? 25 : cfg.floorFinish === 'Textured' ? 18 : 0;
    const roomFloor = Math.round(areaSqFt * (flooringRates[cfg.flooringMaterial] + finishAdd));
    const roomWall = Math.round(wallAreaSqFt * wallRates[cfg.wallTreatment]);
    const roomCeiling = Math.round(areaSqFt * ceilingRates[cfg.ceilingType]) + (cfg.ceilingFan ? 4800 : 0);

    const fixtureUnit = cfg.lightingFixture === 'Chandeliers' ? 24000 : cfg.lightingFixture === 'Pendant lights' ? 6500 : 3200;
    const roomLight = cfg.lightCount * fixtureUnit + (cfg.coveLighting ? 9500 : 0);

    const decorCount = Object.values(cfg.decor).filter(Boolean).length;
    const roomDecor = decorCount * 4200 + (cfg.wallArt ? 8500 : 0);

    let roomTotal = roomFurn + roomFloor + roomWall + roomCeiling + roomLight + roomDecor;

    if (room.type === 'Kitchen') {
      const kExtra =
        (cfg.hasIsland ? 78000 : 0) +
        (cfg.hasChimney ? 24000 : 0) +
        65000;
      kitchenInteriorCostInr += kExtra;
      roomTotal += kExtra;
    } else if (room.type.includes('bathroom') || room.type === 'Bathroom') {
      const bExtra =
        42000 +
        (cfg.hasShowerEnclosure ? 28000 : 0) +
        (cfg.hasBathtub ? 65000 : 0);
      bathroomInteriorCostInr += bExtra;
      roomTotal += bExtra;
    }

    furnitureCostInr += roomFurn;
    flooringCostInr += roomFloor;
    wallFinishingCostInr += roomWall;
    lightingCostInr += roomLight;
    ceilingCostInr += roomCeiling;
    decorativeCostInr += roomDecor;
    costPerRoom[room.id] = roomTotal;
  }

  const subTotal =
    furnitureCostInr +
    flooringCostInr +
    wallFinishingCostInr +
    lightingCostInr +
    ceilingCostInr +
    decorativeCostInr +
    kitchenInteriorCostInr +
    bathroomInteriorCostInr;

  const installationCostInr = Math.round(subTotal * 0.08);
  const totalInteriorCostInr = subTotal + installationCostInr;

  return {
    furnitureCostInr,
    flooringCostInr,
    wallFinishingCostInr,
    lightingCostInr,
    ceilingCostInr,
    decorativeCostInr,
    kitchenInteriorCostInr,
    bathroomInteriorCostInr,
    installationCostInr,
    costPerRoom,
    totalInteriorCostInr,
    remainingInteriorBudgetInr: interiorBudgetLimitInr - totalInteriorCostInr,
  };
}
