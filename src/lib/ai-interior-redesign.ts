import { z } from 'zod';

export type AiDesignToolId =
  | 'ai-interior-redesign'
  | 'empty-room-furnishing'
  | 'virtual-furniture-staging'
  | 'furniture-replacement'
  | 'furniture-removal'
  | 'wall-colour-transformation'
  | 'flooring-transformation'
  | 'ceiling-redesign'
  | 'lighting-transformation'
  | 'kitchen-makeover'
  | 'bathroom-makeover';

export type AiRoomType =
  | 'Living Room'
  | 'Bedroom'
  | 'Master Bedroom'
  | 'Kids Bedroom'
  | 'Kitchen'
  | 'Dining Room'
  | 'Bathroom'
  | 'Home Office'
  | 'Pooja Room'
  | 'Balcony'
  | 'Study Room'
  | 'Commercial Space';

export type AiInteriorStyle =
  | 'Modern'
  | 'Contemporary'
  | 'Luxury'
  | 'Minimalist'
  | 'Traditional Indian'
  | 'Scandinavian'
  | 'Bohemian'
  | 'Industrial'
  | 'Rustic'
  | 'Classic'
  | 'Mediterranean'
  | 'Japandi'
  | 'Vintage'
  | 'AI Recommended';

export type CustomizationFieldKey =
  | 'style'
  | 'colorPalette'
  | 'customColor'
  | 'furniture'
  | 'flooring'
  | 'wallDesign'
  | 'ceilingDesign'
  | 'lighting'
  | 'decoration'
  | 'budgetInr'
  | 'creativity'
  | 'variations'
  | 'preservation'
  | 'additionalRequirements';

export interface AiDesignToolMeta {
  id: AiDesignToolId;
  label: string;
  shortDesc: string;
  relevantFields: CustomizationFieldKey[];
}

export const AI_DESIGN_TOOLS: AiDesignToolMeta[] = [
  {
    id: 'ai-interior-redesign',
    label: 'AI Interior Redesign',
    shortDesc: 'Complete room transformation preserving architecture',
    relevantFields: [
      'style',
      'colorPalette',
      'customColor',
      'furniture',
      'flooring',
      'wallDesign',
      'ceilingDesign',
      'lighting',
      'decoration',
      'budgetInr',
      'creativity',
      'variations',
      'preservation',
      'additionalRequirements',
    ],
  },
  {
    id: 'empty-room-furnishing',
    label: 'Empty Room Furnishing',
    shortDesc: 'Furnish a bare or under-construction room realistically',
    relevantFields: [
      'style',
      'colorPalette',
      'customColor',
      'furniture',
      'lighting',
      'decoration',
      'budgetInr',
      'creativity',
      'variations',
      'preservation',
      'additionalRequirements',
    ],
  },
  {
    id: 'virtual-furniture-staging',
    label: 'Virtual Furniture Staging',
    shortDesc: 'Stage property photos for buyers & walkthroughs',
    relevantFields: [
      'style',
      'colorPalette',
      'furniture',
      'decoration',
      'lighting',
      'budgetInr',
      'variations',
      'preservation',
      'additionalRequirements',
    ],
  },
  {
    id: 'furniture-replacement',
    label: 'Furniture Replacement',
    shortDesc: 'Swap existing furniture with curated pieces',
    relevantFields: [
      'style',
      'colorPalette',
      'customColor',
      'furniture',
      'decoration',
      'budgetInr',
      'creativity',
      'variations',
      'preservation',
      'additionalRequirements',
    ],
  },
  {
    id: 'furniture-removal',
    label: 'Furniture Removal',
    shortDesc: 'Declutter and clear furniture while keeping walls & floor',
    relevantFields: ['creativity', 'variations', 'preservation', 'additionalRequirements'],
  },
  {
    id: 'wall-colour-transformation',
    label: 'Wall Colour Transformation',
    shortDesc: 'Repaint or add wall paneling, limewash & textures',
    relevantFields: [
      'colorPalette',
      'customColor',
      'wallDesign',
      'lighting',
      'creativity',
      'variations',
      'preservation',
      'additionalRequirements',
    ],
  },
  {
    id: 'flooring-transformation',
    label: 'Flooring Transformation',
    shortDesc: 'Preview marble, hardwood, terrazzo or stone floors',
    relevantFields: [
      'style',
      'colorPalette',
      'flooring',
      'creativity',
      'variations',
      'preservation',
      'additionalRequirements',
    ],
  },
  {
    id: 'ceiling-redesign',
    label: 'Ceiling Redesign',
    shortDesc: 'Add false ceiling, cove lighting, beams or POP trays',
    relevantFields: [
      'style',
      'colorPalette',
      'ceilingDesign',
      'lighting',
      'creativity',
      'variations',
      'preservation',
      'additionalRequirements',
    ],
  },
  {
    id: 'lighting-transformation',
    label: 'Lighting Transformation',
    shortDesc: 'Transform ambiance with chandeliers, LEDs & warm glow',
    relevantFields: [
      'style',
      'lighting',
      'creativity',
      'variations',
      'preservation',
      'additionalRequirements',
    ],
  },
  {
    id: 'kitchen-makeover',
    label: 'Kitchen Makeover',
    shortDesc: 'Upgrade cabinetry, backsplash, island & countertops',
    relevantFields: [
      'style',
      'colorPalette',
      'customColor',
      'flooring',
      'wallDesign',
      'lighting',
      'budgetInr',
      'creativity',
      'variations',
      'preservation',
      'additionalRequirements',
    ],
  },
  {
    id: 'bathroom-makeover',
    label: 'Bathroom Makeover',
    shortDesc: 'Redesign vanity, tiles, fixtures & mirror lighting',
    relevantFields: [
      'style',
      'colorPalette',
      'customColor',
      'flooring',
      'wallDesign',
      'lighting',
      'budgetInr',
      'creativity',
      'variations',
      'preservation',
      'additionalRequirements',
    ],
  },
];

function makeRoomSvgPreview(bg: string, accent: string, label: string, motif: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 150">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${bg}"/>
        <stop offset="100%" stop-color="#f7f3ea"/>
      </linearGradient>
    </defs>
    <rect width="240" height="150" fill="url(#g)"/>
    <path d="M0 108 L240 108 L240 150 L0 150 Z" fill="${accent}" fill-opacity="0.14"/>
    <rect x="24" y="22" width="66" height="52" rx="4" fill="#ffffff" fill-opacity="0.72" stroke="${accent}" stroke-opacity="0.35" stroke-width="1.5"/>
    <line x1="57" y1="22" x2="57" y2="74" stroke="${accent}" stroke-opacity="0.25" stroke-width="1.2"/>
    <circle cx="182" cy="40" r="14" fill="${accent}" fill-opacity="0.2"/>
    <rect x="108" y="68" width="96" height="40" rx="8" fill="${accent}" fill-opacity="0.28"/>
    <rect x="116" y="76" width="80" height="22" rx="5" fill="${accent}" fill-opacity="0.48"/>
    <text x="16" y="135" font-family="system-ui, sans-serif" font-size="11" font-weight="700" fill="#1c1710">${motif} · ${label}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export interface AiRoomTypeOption {
  id: AiRoomType;
  label: string;
  previewImage: string;
}

export const AI_ROOM_TYPES: AiRoomTypeOption[] = [
  { id: 'Living Room', label: 'Living Room', previewImage: '/images/ai-interior/rooms/living-room.jpg' },
  { id: 'Bedroom', label: 'Bedroom', previewImage: '/images/ai-interior/rooms/bedroom.jpg' },
  { id: 'Master Bedroom', label: 'Master Bedroom', previewImage: '/images/ai-interior/rooms/master-bedroom.jpg' },
  { id: 'Kids Bedroom', label: 'Kids Bedroom', previewImage: '/images/ai-interior/rooms/kids-bedroom.jpg' },
  { id: 'Kitchen', label: 'Kitchen', previewImage: '/images/ai-interior/rooms/kitchen.jpg' },
  { id: 'Dining Room', label: 'Dining Room', previewImage: '/images/ai-interior/rooms/dining-room.jpg' },
  { id: 'Bathroom', label: 'Bathroom', previewImage: '/images/ai-interior/rooms/bathroom.jpg' },
  { id: 'Home Office', label: 'Home Office', previewImage: '/images/ai-interior/rooms/home-office.jpg' },
  { id: 'Pooja Room', label: 'Pooja Room', previewImage: '/images/ai-interior/rooms/pooja-room.jpg' },
  { id: 'Balcony', label: 'Balcony', previewImage: '/images/ai-interior/rooms/balcony.jpg' },
  { id: 'Study Room', label: 'Study Room', previewImage: '/images/ai-interior/rooms/study-room.jpg' },
  { id: 'Commercial Space', label: 'Commercial Space', previewImage: '/images/ai-interior/rooms/commercial-space.jpg' },
];

export interface AiStyleOption {
  id: AiInteriorStyle;
  label: string;
  tagline: string;
  palette: [string, string, string];
  previewImage: string;
}

function makeStyleSvgPreview(c1: string, c2: string, c3: string, label: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 140">
    <rect width="240" height="140" fill="${c1}"/>
    <path d="M0 98 L240 98 L240 140 L0 140 Z" fill="${c2}" fill-opacity="0.22"/>
    <rect x="20" y="20" width="54" height="58" rx="4" fill="#ffffff" fill-opacity="0.65" stroke="${c2}" stroke-width="1.5"/>
    <rect x="92" y="54" width="124" height="44" rx="10" fill="${c2}"/>
    <rect x="102" y="42" width="104" height="22" rx="6" fill="${c3}"/>
    <circle cx="195" cy="24" r="10" fill="${c3}" fill-opacity="0.85"/>
    <rect x="18" y="110" width="16" height="16" rx="4" fill="${c1}" stroke="#1c1710" stroke-opacity="0.2"/>
    <rect x="38" y="110" width="16" height="16" rx="4" fill="${c2}"/>
    <rect x="58" y="110" width="16" height="16" rx="4" fill="${c3}"/>
    <text x="84" y="122" font-family="system-ui, sans-serif" font-size="11" font-weight="700" fill="#1c1710">${label}</text>
  </svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const AI_INTERIOR_STYLES: AiStyleOption[] = [
  { id: 'Modern', label: 'Modern', tagline: 'Clean lines & functional elegance', palette: ['#F4F1EA', '#2F2C27', '#926C15'], previewImage: '/images/ai-interior/styles/modern.jpg' },
  { id: 'Contemporary', label: 'Contemporary', tagline: 'Curated textures & warm neutrals', palette: ['#EFEAE1', '#5A4D3F', '#C59B43'], previewImage: '/images/ai-interior/styles/contemporary.jpg' },
  { id: 'Luxury', label: 'Luxury', tagline: 'Italian marble, brass & statement lighting', palette: ['#F6F0E4', '#1C1710', '#D4AF37'], previewImage: '/images/ai-interior/styles/luxury.jpg' },
  { id: 'Minimalist', label: 'Minimalist', tagline: 'Serene, clutter-free architectural calm', palette: ['#F8F8F6', '#8A857C', '#C7BEB0'], previewImage: '/images/ai-interior/styles/minimalist.jpg' },
  { id: 'Traditional Indian', label: 'Traditional Indian', tagline: 'Carved teak, brass & heritage textiles', palette: ['#F7EAD9', '#7A3E1D', '#C98A2C'], previewImage: '/images/ai-interior/styles/traditional-indian.jpg' },
  { id: 'Scandinavian', label: 'Scandinavian', tagline: 'Light oak, soft linen & airy daylight', palette: ['#F3F4F1', '#6D7A6E', '#C9A882'], previewImage: '/images/ai-interior/styles/scandinavian.jpg' },
  { id: 'Bohemian', label: 'Bohemian', tagline: 'Layered rugs, cane, plants & earthy hues', palette: ['#F6ECE0', '#A3583B', '#6A8363'], previewImage: '/images/ai-interior/styles/bohemian.jpg' },
  { id: 'Industrial', label: 'Industrial', tagline: 'Matte steel, exposed brick & warm Edison', palette: ['#EAE6E1', '#3E3C3A', '#9A6238'], previewImage: '/images/ai-interior/styles/industrial.jpg' },
  { id: 'Rustic', label: 'Rustic', tagline: 'Reclaimed timber, stone & organic warmth', palette: ['#EFE5D6', '#6F4E37', '#8F7B62'], previewImage: '/images/ai-interior/styles/rustic.jpg' },
  { id: 'Classic', label: 'Classic', tagline: 'Wainscoting, symmetry & timeless grace', palette: ['#F5F0E6', '#463C33', '#B69146'], previewImage: '/images/ai-interior/styles/classic.jpg' },
  { id: 'Mediterranean', label: 'Mediterranean', tagline: 'Limewash arches, terracotta & sunlit stone', palette: ['#F6EFE5', '#B96B45', '#5C7F89'], previewImage: '/images/ai-interior/styles/mediterranean.jpg' },
  { id: 'Japandi', label: 'Japandi', tagline: 'Japanese wabi-sabi meets Nordic warmth', palette: ['#F0ECE3', '#5C5346', '#A7967E'], previewImage: '/images/ai-interior/styles/japandi.jpg' },
  { id: 'Vintage', label: 'Vintage', tagline: 'Mid-century silhouettes & warm patina', palette: ['#F2E8D9', '#6B4226', '#C28E3B'], previewImage: '/images/ai-interior/styles/vintage.jpg' },
  { id: 'AI Recommended', label: 'AI Recommended', tagline: 'Tailored to your uploaded room geometry', palette: ['#F6F1E6', '#926C15', '#1C1710'], previewImage: '/images/ai-interior/styles/ai-recommended.jpg' },
];

export interface ColorPalettePreset {
  id: string;
  label: string;
  swatches: [string, string, string, string];
}

export const AI_COLOR_PALETTES: ColorPalettePreset[] = [
  { id: 'warm-ivory-teak', label: 'Warm Ivory & Teak', swatches: ['#F7F2E8', '#E4D5BE', '#926C15', '#3B2B1A'] },
  { id: 'terracotta-sandstone', label: 'Terracotta & Sandstone', swatches: ['#F6E6D8', '#D79E82', '#A8563C', '#4E392E'] },
  { id: 'sage-brass', label: 'Sage & Brushed Brass', swatches: ['#EFF2EC', '#B8C4B0', '#6E7F68', '#9B7B2F'] },
  { id: 'charcoal-marble', label: 'Charcoal & Marble', swatches: ['#F5F5F4', '#D4D0C8', '#4A4A48', '#1C1B1A'] },
  { id: 'coastal-linen', label: 'Coastal Linen', swatches: ['#F2F6F7', '#C9DCE0', '#5E848C', '#8C6E4A'] },
  { id: 'royal-heritage', label: 'Heritage Gold & Walnut', swatches: ['#F8EFE0', '#DFC69C', '#926C15', '#4E3119'] },
];

export const FURNITURE_PREFERENCE_OPTIONS = [
  'Low-profile modular sofa & sleek consoles',
  'Solid teakwood & cane craftsmanship',
  'Plush upholstered velvet & brass accents',
  'Minimalist platform & built-in storage',
  'Ergonomic workspace & floating shelves',
  'Compact space-saving multi-use furniture',
];

export const FLOORING_MATERIAL_OPTIONS = [
  'Italian Statuario marble',
  'Engineered warm oak hardwood',
  'Matte large-format vitrified tiles',
  'Herringbone walnut parquet',
  'Terrazzo with brass inlay',
  'Kota / natural honed stone',
];

export const WALL_DESIGN_OPTIONS = [
  'Smooth matte emulsion paint',
  'Fluted teakwood & marble accent wall',
  'Textured limewash / Venetian plaster',
  'Classic wainscoting & wall mouldings',
  'Subtle botanical / linen wallpaper',
  'Exposed warm brick accent wall',
];

export const CEILING_DESIGN_OPTIONS = [
  'Recessed perimeter cove false ceiling',
  'Minimalist flush ceiling with track lights',
  'Warm wooden rafter / beam ceiling',
  'Coffered gypsum ceiling with centre medallion',
  'Sleek magnetic track & recessed downlights',
];

export const LIGHTING_PREFERENCE_OPTIONS = [
  'Warm 3000K cove LEDs + floor lamps',
  'Bright natural daylight + sheer curtains',
  'Statement brass chandelier + wall sconces',
  'Architectural recessed spots & task lighting',
  'Moody evening accent & pendant lighting',
];

export const DECORATION_PREFERENCE_OPTIONS = [
  'Indoor plants, ceramic vases & woven rugs',
  'Large-scale framed abstract artwork',
  'Indian brass accents, handloom cushions & diyas',
  'Minimalist sculptural objects & books',
  'Layered mirrors & warm textured throws',
];

export const BUDGET_PRESETS_INR = [
  { label: '₹1.5L – ₹3L (Refresh)', value: 250000 },
  { label: '₹3L – ₹7L (Standard)', value: 500000 },
  { label: '₹7L – ₹15L (Premium)', value: 1100000 },
  { label: '₹15L+ (Luxury)', value: 2000000 },
];

export interface PreservationOptions {
  preserveExistingFurniture: boolean;
  preserveRoomLayout: boolean;
  preserveDoors: boolean;
  preserveWindows: boolean;
  preserveStructuralWalls: boolean;
}

export interface AiInteriorRedesignConfig {
  tool: AiDesignToolId;
  roomType: AiRoomType;
  style: AiInteriorStyle;
  colorPaletteId: string;
  customColor: string;
  furniturePreference: string;
  flooringMaterial: string;
  wallDesign: string;
  ceilingDesign: string;
  lightingPreference: string;
  decorationPreference: string;
  budgetInr: number;
  creativityLevel: 'low' | 'medium' | 'high';
  variations: number;
  additionalRequirements: string;
  preservation: PreservationOptions;
}

export const DEFAULT_AI_REDESIGN_CONFIG: AiInteriorRedesignConfig = {
  tool: 'ai-interior-redesign',
  roomType: 'Living Room',
  style: 'Modern',
  colorPaletteId: 'warm-ivory-teak',
  customColor: '#926C15',
  furniturePreference: FURNITURE_PREFERENCE_OPTIONS[0],
  flooringMaterial: FLOORING_MATERIAL_OPTIONS[0],
  wallDesign: WALL_DESIGN_OPTIONS[0],
  ceilingDesign: CEILING_DESIGN_OPTIONS[0],
  lightingPreference: LIGHTING_PREFERENCE_OPTIONS[0],
  decorationPreference: DECORATION_PREFERENCE_OPTIONS[0],
  budgetInr: 500000,
  creativityLevel: 'medium',
  variations: 2,
  additionalRequirements: '',
  preservation: {
    preserveExistingFurniture: false,
    preserveRoomLayout: true,
    preserveDoors: true,
    preserveWindows: true,
    preserveStructuralWalls: true,
  },
};

export interface RoomAnalysisSummary {
  detectedRoomType: AiRoomType;
  confidence: number;
  observedElements: string[];
  lightingCondition: string;
  perspectiveNotes: string;
}

export interface GeneratedDesignVariation {
  id: string;
  index: number;
  imageDataUrl: string;
  promptUsed: string;
  provider: string;
  model: string;
  createdAt: string;
}

export interface SavedAiInteriorDesign {
  id: string;
  ownerId: string;
  projectId?: string | null;
  name: string;
  tool: AiDesignToolId;
  roomType: AiRoomType;
  style: AiInteriorStyle;
  originalImageUrl: string;
  generatedImageUrl: string;
  variations: Array<{ id: string; imageUrl: string; promptUsed: string }>;
  config: AiInteriorRedesignConfig;
  promptUsed: string;
  editHistory: Array<{ instruction: string; imageUrl: string; createdAt: string }>;
  createdAt: string;
  updatedAt: string;
}

export const aiRedesignRequestSchema = z.object({
  roomImageDataUrl: z.string().min(30, 'Please upload a room image first.'),
  inspirationImageDataUrl: z.string().optional().nullable(),
  dreamPrompt: z.string().trim().max(2000).optional().nullable(),
  config: z.object({
    tool: z.string(),
    roomType: z.string(),
    style: z.string(),
    colorPaletteId: z.string(),
    customColor: z.string(),
    furniturePreference: z.string(),
    flooringMaterial: z.string(),
    wallDesign: z.string(),
    ceilingDesign: z.string(),
    lightingPreference: z.string(),
    decorationPreference: z.string(),
    budgetInr: z.number().min(25000).max(100000000),
    creativityLevel: z.enum(['low', 'medium', 'high']),
    variations: z.number().int().min(1).max(4),
    additionalRequirements: z.string().max(1500),
    preservation: z.object({
      preserveExistingFurniture: z.boolean(),
      preserveRoomLayout: z.boolean(),
      preserveDoors: z.boolean(),
      preserveWindows: z.boolean(),
      preserveStructuralWalls: z.boolean(),
    }),
  }),
  roomAnalysis: z
    .object({
      detectedRoomType: z.string().optional(),
      observedElements: z.array(z.string()).optional(),
      lightingCondition: z.string().optional(),
      perspectiveNotes: z.string().optional(),
    })
    .optional()
    .nullable(),
});

export const aiEditRequestSchema = z.object({
  currentImageDataUrl: z.string().min(30, 'A generated design image is required to edit.'),
  originalImageDataUrl: z.string().optional().nullable(),
  instruction: z.string().trim().min(2, 'Enter a customization instruction.').max(800),
  roomType: z.string().optional(),
  style: z.string().optional(),
  preservation: z
    .object({
      preserveExistingFurniture: z.boolean().optional(),
      preserveRoomLayout: z.boolean().optional(),
      preserveDoors: z.boolean().optional(),
      preserveWindows: z.boolean().optional(),
      preserveStructuralWalls: z.boolean().optional(),
    })
    .optional(),
});

export function buildInteriorRedesignPrompt(
  config: AiInteriorRedesignConfig,
  analysis?: Partial<RoomAnalysisSummary> | null,
  hasInspiration?: boolean,
  dreamPrompt?: string | null
): string {
  const toolMeta = AI_DESIGN_TOOLS.find((t) => t.id === config.tool) ?? AI_DESIGN_TOOLS[0];
  const palette = AI_COLOR_PALETTES.find((p) => p.id === config.colorPaletteId);
  const relevant = new Set(toolMeta.relevantFields);

  if (dreamPrompt && dreamPrompt.trim().length > 0) {
    const keep: string[] = [
      'exact camera perspective',
      'room proportions and dimensions',
      'structural walls',
      'all doors and door frames',
      'all windows and natural light openings',
    ];
    return [
      `Photorealistic architectural interior photograph transforming this ${config.roomType} according to the user's exact description: "${dreamPrompt.trim()}".`,
      hasInspiration
        ? 'Incorporate material, mood, and colour inspiration from the provided reference image.'
        : '',
      `CRITICAL PRESERVATION: Strictly preserve ${keep.join(', ')} from the original uploaded room image.`,
      'Render with realistic global illumination, physically accurate shadows, natural material textures, and zero architectural distortion.',
    ]
      .filter(Boolean)
      .join(' ');
  }

  const lines: string[] = [
    `Photorealistic architectural interior photograph executing "${toolMeta.label}" for a ${config.roomType}.`,
  ];

  if (relevant.has('style')) {
    lines.push(
      config.style === 'AI Recommended'
        ? 'Select the most harmonious luxury-practical interior style suited to the uploaded room geometry and daylight.'
        : `Interior design style: ${config.style}.`
    );
  }

  if (relevant.has('colorPalette')) {
    lines.push(
      `Colour palette: ${palette ? `${palette.label} (${palette.swatches.join(', ')})` : config.colorPaletteId}.`
    );
  }
  if (relevant.has('customColor') && config.customColor) {
    lines.push(`Primary accent colour hex: ${config.customColor}.`);
  }
  if (relevant.has('furniture')) {
    lines.push(`Furniture direction: ${config.furniturePreference}.`);
  }
  if (relevant.has('flooring')) {
    lines.push(`Flooring material: ${config.flooringMaterial}.`);
  }
  if (relevant.has('wallDesign')) {
    lines.push(`Wall finish & texture: ${config.wallDesign}.`);
  }
  if (relevant.has('ceilingDesign')) {
    lines.push(`Ceiling design: ${config.ceilingDesign}.`);
  }
  if (relevant.has('lighting')) {
    lines.push(`Lighting design: ${config.lightingPreference}.`);
  }
  if (relevant.has('decoration')) {
    lines.push(`Decor & styling: ${config.decorationPreference}.`);
  }
  if (relevant.has('budgetInr')) {
    const budgetLakhs = (config.budgetInr / 100000).toFixed(1);
    lines.push(`Material & finish tier calibrated to an Indian residential budget of approximately ₹${budgetLakhs} Lakhs.`);
  }

  if (config.tool === 'furniture-removal') {
    lines.push('Remove all movable furniture, clutter, and decor items cleanly while reconstructing the underlying floor and walls naturally.');
  }

  if (hasInspiration) {
    lines.push('Draw material, mood, and colour harmony inspiration from the provided reference image while keeping the uploaded room architecture.');
  }

  if (analysis?.observedElements?.length) {
    lines.push(`Detected existing room elements: ${analysis.observedElements.slice(0, 8).join(', ')}.`);
  }
  if (analysis?.perspectiveNotes) {
    lines.push(`Camera & perspective: ${analysis.perspectiveNotes}.`);
  }

  const keep: string[] = ['exact camera perspective', 'room proportions and dimensions'];
  if (config.preservation.preserveStructuralWalls) keep.push('structural walls');
  if (config.preservation.preserveDoors) keep.push('all doors and door frames');
  if (config.preservation.preserveWindows) keep.push('all windows and natural light openings');
  if (config.preservation.preserveRoomLayout) keep.push('overall spatial layout');
  if (config.preservation.preserveExistingFurniture) keep.push('existing furniture placement and silhouettes');
  lines.push(`CRITICAL PRESERVATION: Strictly preserve ${keep.join(', ')} from the original uploaded room image.`);

  if (config.creativityLevel === 'low') {
    lines.push('Transformation intensity: subtle and faithful to existing geometry.');
  } else if (config.creativityLevel === 'high') {
    lines.push('Transformation intensity: bold editorial makeover while keeping architectural openings intact.');
  }

  if (config.additionalRequirements.trim()) {
    lines.push(`User specific requirements: ${config.additionalRequirements.trim()}`);
  }

  lines.push('Render with realistic global illumination, physically accurate shadows, natural material textures, and zero distortion.');
  return lines.join(' ');
}

export function buildInteriorEditPrompt(params: {
  instruction: string;
  roomType?: string;
  style?: string;
  preservation?: Partial<PreservationOptions>;
}): string {
  const keep: string[] = [
    'all unmentioned furniture, lighting, perspective, room dimensions, structural walls, doors, and windows',
  ];
  if (params.preservation?.preserveDoors !== false) keep.push('doors');
  if (params.preservation?.preserveWindows !== false) keep.push('windows');
  if (params.preservation?.preserveStructuralWalls !== false) keep.push('structural walls');

  return [
    `Edit this ${params.roomType || 'interior'} photograph (${params.style || 'curated'} style) according to this exact user instruction: "${params.instruction.trim()}".`,
    `Preserve ${keep.join(', ')} identically to the input image.`,
    'Maintain photorealistic lighting, shadows, and reflections consistent with the existing room.',
  ].join(' ');
}
