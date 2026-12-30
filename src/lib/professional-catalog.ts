export type ProfessionalCategoryId =
  | 'builders'
  | 'architects'
  | 'interiors'
  | 'materials';

export type RegistrationType = 'Individual' | 'Company';

export type ProfessionalApprovalStatus =
  | 'Pending'
  | 'Under Review'
  | 'Approved'
  | 'Rejected'
  | 'Additional Documents Required';

export type ProfessionalAccountStatus =
  | 'Inactive'
  | 'Active'
  | 'Suspended'
  | 'Blocked';

export type ProfessionalDocReviewStatus =
  | 'Pending'
  | 'Reviewed'
  | 'Verified'
  | 'Invalid'
  | 'Replacement Requested';

export type QuotationStatus =
  | 'Pending'
  | 'Under Review'
  | 'Quotation Submitted'
  | 'Accepted'
  | 'Declined'
  | 'Cancelled';

export interface ProfessionalCategoryDef {
  id: ProfessionalCategoryId;
  label: string;
  shortLabel: string;
  emoji: string;
  description: string;
  subcategories: readonly string[];
}

export const PROFESSIONAL_CATEGORIES: readonly ProfessionalCategoryDef[] = [
  {
    id: 'builders',
    label: 'Builders & Construction Contractors',
    shortLabel: 'Builders & Contractors',
    emoji: '🏗️',
    description: 'Residential, commercial, villa, turnkey, civil, and renovation contractors.',
    subcategories: [
      'Residential Builders',
      'Commercial Builders',
      'Apartment Contractors',
      'Villa Contractors',
      'Turnkey Contractors',
      'Renovation Contractors',
      'Civil Contractors',
      'Waterproofing Contractors',
    ],
  },
  {
    id: 'architects',
    label: 'Architects & Engineering Professionals',
    shortLabel: 'Architects & Engineers',
    emoji: '📐',
    description: 'Licensed architects, structural & civil engineers, surveyors, and 3D experts.',
    subcategories: [
      'Architects',
      'Structural Engineers',
      'Civil Engineers',
      'Landscape Architects',
      'Surveyors',
      'Building Consultants',
      '3D Visualization Experts',
    ],
  },
  {
    id: 'interiors',
    label: 'Interior Designers & Decorators',
    shortLabel: 'Interior Designers',
    emoji: '🛋️',
    description: 'Residential & commercial interiors, modular kitchens, lighting, and decor.',
    subcategories: [
      'Residential Interior Designers',
      'Commercial Interior Designers',
      'Modular Kitchen Designers',
      'Furniture Designers',
      'Lighting Designers',
      'False Ceiling Specialists',
      'Home Decorators',
      'Space Planners',
    ],
  },
  {
    id: 'materials',
    label: 'Material Suppliers & Vendors',
    shortLabel: 'Material Suppliers',
    emoji: '🧱',
    description: 'Manufacturers, wholesalers, distributors, and retail material vendors.',
    subcategories: [
      'Cement Suppliers',
      'Steel Suppliers',
      'Sand Suppliers',
      'Brick Suppliers',
      'Tile Suppliers',
      'Granite & Marble Vendors',
      'Paint Dealers',
      'Electrical Vendors',
      'Plumbing Suppliers',
      'Door & Window Vendors',
      'Hardware Suppliers',
      'Roofing Material Suppliers',
      'Waterproofing Material Suppliers',
      'Construction Equipment Suppliers',
      'Other Material Suppliers',
    ],
  },
] as const;

export const EXCLUDED_LABOUR_CATEGORIES = new Set([
  'labourers',
  'labourers & skilled workers',
  'masons',
  'bar benders',
  'carpenters',
  'electricians',
  'plumbers',
  'painters',
  'tile workers',
  'welders',
  'shuttering workers',
  'general labourers',
  'waterproofing workers',
]);

export function isExcludedLabourSelection(
  category?: string | null,
  subcategories?: string[] | null
): boolean {
  if (category && EXCLUDED_LABOUR_CATEGORIES.has(category.trim().toLowerCase())) {
    return true;
  }
  if (Array.isArray(subcategories)) {
    for (const sub of subcategories) {
      if (EXCLUDED_LABOUR_CATEGORIES.has(sub.trim().toLowerCase())) {
        return true;
      }
    }
  }
  return false;
}

export function getCategoryDef(id: ProfessionalCategoryId): ProfessionalCategoryDef {
  return PROFESSIONAL_CATEGORIES.find((c) => c.id === id) ?? PROFESSIONAL_CATEGORIES[0];
}

export function isValidCategoryId(value: string): value is ProfessionalCategoryId {
  return PROFESSIONAL_CATEGORIES.some((c) => c.id === value);
}

export interface DocumentRequirementDef {
  key: string;
  label: string;
  description: string;
  required: boolean;
}

export function getDocumentRequirements(
  category: ProfessionalCategoryId,
  subcategory: string,
  registrationType: RegistrationType
): DocumentRequirementDef[] {
  const isCompany = registrationType === 'Company';
  const common: DocumentRequirementDef[] = [
    {
      key: 'identityProof',
      label: 'Identity Proof (Masked Aadhaar / Govt ID)',
      description: 'Valid government-issued identity proof with masked Aadhaar or ID number.',
      required: true,
    },
    {
      key: 'panCard',
      label: 'PAN Card',
      description: 'Individual or company PAN card for tax & KYC verification.',
      required: true,
    },
    {
      key: 'addressProof',
      label: 'Address Proof',
      description: 'Utility bill, rental agreement, or official address proof.',
      required: true,
    },
    {
      key: 'profilePhoto',
      label: 'Profile Photograph / Logo',
      description: 'Clear portrait photo or official company logo (JPG/PNG).',
      required: true,
    },
  ];

  if (isCompany) {
    common.push({
      key: 'companyRegistration',
      label: 'Company Registration Certificate',
      description: 'Certificate of Incorporation, Partnership Deed, or MSME/Udyam registration.',
      required: true,
    });
  } else {
    common.push({
      key: 'companyRegistration',
      label: 'Business / Firm Registration (If Applicable)',
      description: 'Optional for individual practitioners.',
      required: false,
    });
  }

  if (category === 'builders') {
    const needsLicence = [
      'Commercial Builders',
      'Apartment Contractors',
      'Turnkey Contractors',
      'Civil Contractors',
    ].includes(subcategory);
    const needsRera = [
      'Residential Builders',
      'Commercial Builders',
      'Apartment Contractors',
      'Villa Contractors',
    ].includes(subcategory);

    return [
      ...common,
      {
        key: 'gstCertificate',
        label: 'GST Registration Certificate',
        description: isCompany ? 'Mandatory for registered construction companies.' : 'Upload if GST registered.',
        required: isCompany,
      },
      {
        key: 'contractorLicence',
        label: 'Contractor Licence',
        description: needsLicence
          ? `Required for ${subcategory}.`
          : 'Upload if applicable to your contracting scope.',
        required: needsLicence,
      },
      {
        key: 'reraDocuments',
        label: 'RERA Registration Documents',
        description: needsRera ? 'Applicable for RERA-regulated residential/commercial projects.' : 'Optional if not RERA-regulated.',
        required: false,
      },
      {
        key: 'professionalCertifications',
        label: 'Professional Certifications (Optional)',
        description: 'Safety, ISO, or technical certifications.',
        required: false,
      },
      {
        key: 'completionCertificates',
        label: 'Previous Project Completion Certificates (Optional)',
        description: 'Client handover or completion certificates.',
        required: false,
      },
      {
        key: 'supportingProjectDocs',
        label: 'Supporting Construction Project Documents (Optional)',
        description: 'Work orders, BOQ samples, or project brochures.',
        required: false,
      },
    ];
  }

  if (category === 'architects') {
    const isArchitect =
      subcategory === 'Architects' || subcategory === 'Landscape Architects';
    const isEngineer =
      subcategory === 'Structural Engineers' || subcategory === 'Civil Engineers';

    const specific: DocumentRequirementDef[] = [
      {
        key: 'educationalQualificationCert',
        label: 'Educational Qualification Certificates',
        description: 'B.Arch / M.Arch / B.Tech / M.Tech / Diploma degree certificate.',
        required: true,
      },
      {
        key: 'professionalRegCert',
        label: 'Professional Registration Certificate',
        description: 'Municipal / Town Planning / Engineering body registration if applicable.',
        required: isArchitect || isEngineer,
      },
    ];

    if (isArchitect) {
      specific.push({
        key: 'coaRegistrationCert',
        label: 'Council of Architecture (COA) Registration Certificate',
        description: 'Required for practising Architects.',
        required: subcategory === 'Architects',
      });
    }

    if (isEngineer) {
      specific.push({
        key: 'engineeringCertifications',
        label: 'Relevant Engineering Certifications',
        description: 'Structural/Civil engineering licences or chartered engineer certificates.',
        required: false,
      });
    }

    return [
      ...common,
      ...specific,
      {
        key: 'experienceCertificates',
        label: 'Experience Certificates (Optional)',
        description: 'Prior firm or project experience letters.',
        required: false,
      },
      {
        key: 'previousProjectDocs',
        label: 'Previous Project Documentation (Optional)',
        description: 'Sample drawings, structural reports, or survey sheets.',
        required: false,
      },
      {
        key: 'designPortfolioDoc',
        label: 'Professional Design Portfolio (PDF/Image)',
        description: 'Compiled portfolio of completed designs.',
        required: false,
      },
    ];
  }

  if (category === 'interiors') {
    return [
      ...common,
      {
        key: 'educationalQualificationCert',
        label: 'Educational Qualification Certificates (If Applicable)',
        description: 'Interior design degree, diploma, or certification.',
        required: false,
      },
      {
        key: 'designCertificates',
        label: 'Professional Design Certificates (Optional)',
        description: 'Specialized interior, lighting, or kitchen design credentials.',
        required: false,
      },
      {
        key: 'gstCertificate',
        label: 'GST Registration Certificate',
        description: isCompany ? 'Required for registered design studios.' : 'Upload if GST registered.',
        required: isCompany,
      },
      {
        key: 'experienceCertificates',
        label: 'Experience Certificates (Optional)',
        description: 'Client or studio experience letters.',
        required: false,
      },
      {
        key: 'previousProjectDocs',
        label: 'Previous Project Documents (Optional)',
        description: 'Sample moodboards, layouts, or execution specs.',
        required: false,
      },
      {
        key: 'designPortfolioDoc',
        label: 'Professional Interior Design Portfolio',
        description: 'Showcase of completed residential or commercial interiors.',
        required: false,
      },
    ];
  }

  // materials
  return [
    ...common,
    ...['shopExterior','shopInterior'].map((key,i)=>({key,label:i?'Shop interior photograph':'Shop exterior photograph',description:'Public storefront photo (JPG or PNG).',required:false})), 
    {
      key: 'businessRegistrationCert',
      label: 'Business Registration Certificate',
      description: 'Shop & Establishment, Trade, or MSME registration.',
      required: true,
    },
    {
      key: 'gstCertificate',
      label: 'GST Registration Certificate',
      description: 'Upload if the shop is GST registered.',
      required: false,
    },
    {
      key: 'tradeLicence',
      label: 'Trade Licence',
      description: 'Municipal or local authority trade licence where required.',
      required: false,
    },
    {
      key: 'dealershipCert',
      label: 'Dealership / Distributorship Certificate (Optional)',
      description: 'Authorized brand dealership or distributorship letter.',
      required: false,
    },
    {
      key: 'productQualityCerts',
      label: 'Product Quality Certificates (Optional)',
      description: 'ISI, BIS, ISO, or manufacturer test certificates.',
      required: false,
    },
    {
      key: 'productCatalogueDoc',
      label: 'Product Catalogue (PDF/Image)',
      description: 'Price list or product brochure.',
      required: false,
    },
    {
      key: 'supportingBusinessDocs',
      label: 'Supporting Business Documents (Optional)',
      description: 'Warehouse lease or additional compliance documents.',
      required: false,
    },
  ];
}

export interface MaterialCategoryFieldDef {
  key: string;
  label: string;
  placeholder: string;
}

export const MATERIAL_CATEGORY_FIELDS: Record<string, MaterialCategoryFieldDef[]> = {
  'Cement Suppliers': [
    { key: 'cementBrand', label: 'Cement Brand', placeholder: 'e.g., UltraTech / ACC / Bharathi' },
    { key: 'grade', label: 'Cement Grade', placeholder: 'e.g., OPC 53 / PPC' },
    { key: 'bagWeight', label: 'Bag Weight', placeholder: 'e.g., 50 kg' },
    { key: 'pricePerBag', label: 'Price per Bag (INR)', placeholder: 'e.g., 390' },
  ],
  'Steel Suppliers': [
    { key: 'steelGrade', label: 'Steel Grade', placeholder: 'e.g., Fe 500D / Fe 550D' },
    { key: 'tmtDiameter', label: 'TMT Bar Diameter', placeholder: 'e.g., 8mm, 10mm, 12mm, 16mm' },
    { key: 'weight', label: 'Weight / Bundle', placeholder: 'e.g., Per Ton / Per Rod' },
    { key: 'pricePerKg', label: 'Price per Kilogram (INR)', placeholder: 'e.g., 64' },
  ],
  'Sand Suppliers': [
    { key: 'sandType', label: 'Sand Type', placeholder: 'e.g., River Sand / M-Sand / P-Sand' },
    { key: 'quantity', label: 'Quantity / Load', placeholder: 'e.g., 10 Tons / 1 Tipper' },
    { key: 'unit', label: 'Unit', placeholder: 'e.g., Cubic Feet / Ton' },
    { key: 'deliveryCharges', label: 'Delivery Charges (INR)', placeholder: 'e.g., 1500' },
  ],
  'Brick Suppliers': [
    { key: 'brickType', label: 'Brick Type', placeholder: 'e.g., Red Clay / Fly Ash / AAC Block' },
    { key: 'dimensions', label: 'Dimensions', placeholder: 'e.g., 230 x 110 x 75 mm' },
    { key: 'quantity', label: 'Minimum Lot Quantity', placeholder: 'e.g., 1000 bricks' },
    { key: 'pricePerBrick', label: 'Price per Brick (INR)', placeholder: 'e.g., 9' },
  ],
  'Tile Suppliers': [
    { key: 'tileType', label: 'Tile Type', placeholder: 'e.g., Vitrified / Ceramic / Porcelain' },
    { key: 'dimensions', label: 'Dimensions', placeholder: 'e.g., 2x2 ft / 4x2 ft' },
    { key: 'finish', label: 'Finish', placeholder: 'e.g., Glossy / Matte / Satin' },
    { key: 'brand', label: 'Brand', placeholder: 'e.g., Kajaria / Somany' },
    { key: 'pricePerSqFt', label: 'Price per Sq. Ft. (INR)', placeholder: 'e.g., 55' },
  ],
  'Granite & Marble Vendors': [
    { key: 'stoneType', label: 'Stone Type', placeholder: 'e.g., Black Galaxy Granite / Italian Marble' },
    { key: 'thickness', label: 'Thickness', placeholder: 'e.g., 18mm / 20mm' },
    { key: 'finish', label: 'Finish', placeholder: 'e.g., Polished / Leather / Flamed' },
    { key: 'dimensions', label: 'Slab Dimensions', placeholder: 'e.g., 9 x 3 ft' },
    { key: 'price', label: 'Price per Sq. Ft. (INR)', placeholder: 'e.g., 160' },
  ],
  'Paint Dealers': [
    { key: 'paintBrand', label: 'Paint Brand', placeholder: 'e.g., Asian Paints / Berger' },
    { key: 'productType', label: 'Product Type', placeholder: 'e.g., Exterior Emulsion / Primer' },
    { key: 'colorAvailability', label: 'Color Availability', placeholder: 'e.g., 1800+ Tinted Shades' },
    { key: 'containerSize', label: 'Container Size', placeholder: 'e.g., 1L / 4L / 10L / 20L' },
    { key: 'price', label: 'Price (INR)', placeholder: 'e.g., 3200' },
  ],
  'Electrical Vendors': [
    { key: 'productType', label: 'Product Type', placeholder: 'e.g., FR Cables / MCB / Modular Switches' },
    { key: 'brand', label: 'Brand', placeholder: 'e.g., Havells / Polycab / Schneider' },
    { key: 'specifications', label: 'Specifications', placeholder: 'e.g., 2.5 sqmm Copper 90m Coil' },
    { key: 'price', label: 'Price (INR)', placeholder: 'e.g., 2100' },
  ],
  'Plumbing Suppliers': [
    { key: 'productType', label: 'Product Type', placeholder: 'e.g., CPVC Pipes / Sanitaryware / Valves' },
    { key: 'material', label: 'Material', placeholder: 'e.g., CPVC / UPVC / Brass' },
    { key: 'dimensions', label: 'Dimensions', placeholder: 'e.g., 1 inch / 3m length' },
    { key: 'brand', label: 'Brand', placeholder: 'e.g., Astral / Ashirvad / Jaquar' },
    { key: 'price', label: 'Price (INR)', placeholder: 'e.g., 450' },
  ],
  'Door & Window Vendors': [
    { key: 'materialType', label: 'Material Type', placeholder: 'e.g., Teak Wood / UPVC / Aluminium' },
    { key: 'dimensions', label: 'Dimensions', placeholder: 'e.g., 7 x 3 ft' },
    { key: 'design', label: 'Design', placeholder: 'e.g., Panelled / Flush / Sliding' },
    { key: 'finish', label: 'Finish', placeholder: 'e.g., Natural Polish / Powder Coated' },
    { key: 'price', label: 'Price (INR)', placeholder: 'e.g., 14500' },
  ],
  'Hardware Suppliers': [
    { key: 'productCategory', label: 'Product Category', placeholder: 'e.g., Locks / Hinges / Fasteners' },
    { key: 'brand', label: 'Brand', placeholder: 'e.g., Godrej / Dorset / Hettich' },
    { key: 'dimensions', label: 'Dimensions', placeholder: 'e.g., 5 inch SS304' },
    { key: 'material', label: 'Material', placeholder: 'e.g., Stainless Steel 304 / Brass' },
    { key: 'price', label: 'Price (INR)', placeholder: 'e.g., 850' },
  ],
};

export interface MaterialProductItem {
  id: string;
  productName: string;
  materialCategory: string;
  brandName: string;
  qualityGrade: string;
  measurementUnit: string;
  unitPrice: string;
  availableQuantity: string;
  minOrderQuantity: string;
  description: string;
  imageName?: string;
  categorySpecificFields?: Record<string, string>;
}

export const TELANGANA_DISTRICTS = [
  'Hyderabad',
  'Rangareddy',
  'Medchal-Malkajgiri',
  'Sangareddy',
  'Vikarabad',
  'Medak',
  'Siddipet',
  'Yadadri Bhuvanagiri',
  'Nalgonda',
  'Suryapet',
  'Warangal',
  'Hanumakonda',
  'Karimnagar',
  'Nizamabad',
  'Khammam',
  'Mahabubnagar',
  'Other',
] as const;

export const TELANGANA_SERVICE_LOCATIONS = [
  'Hyderabad',
  'Gachibowli',
  'HITEC City',
  'Kokapet',
  'Jubilee Hills',
  'Banjara Hills',
  'Kondapur',
  'Madhapur',
  'Miyapur',
  'Kompally',
  'Uppal',
  'LB Nagar',
  'Shamshabad',
  'Narsingi',
  'Tellapur',
  'Secunderabad',
  'Warangal',
  'Karimnagar',
  'Nizamabad',
  'Khammam',
  'Pan-Telangana',
] as const;
