export type AdminRoleType =
  | 'super_admin'
  | 'verification_admin'
  | 'property_admin'
  | 'construction_admin'
  | 'support_admin'
  | 'content_admin'
  | 'finance_admin';

export const ADMIN_ROLE_LABELS: Record<AdminRoleType, string> = {
  super_admin: 'Super Admin',
  verification_admin: 'Verification Admin',
  property_admin: 'Property Admin',
  construction_admin: 'Construction Admin',
  support_admin: 'Support Admin',
  content_admin: 'Content Admin',
  finance_admin: 'Finance Admin',
};

export type AdminSectionId =
  | 'dashboard'
  | 'users'
  | 'sellers'
  | 'seller-approvals'
  | 'agents'
  | 'professionals'
  | 'properties'
  | 'property-approvals'
  | 'discounts'
  | 'documents'
  | 'studio'
  | 'projects'
  | 'construction'
  | 'builders'
  | 'materials'
  | 'labour'
  | 'visits'
  | 'bookings'
  | 'ai'
  | 'reviews'
  | 'reports'
  | 'support'
  | 'notifications'
  | 'cms'
  | 'activity-logs'
  | 'settings';

export type AdminPermission =
  | 'dashboard:view'
  | 'users:view'
  | 'users:manage'
  | 'users:sensitive'
  | 'sellers:view'
  | 'sellers:manage'
  | 'sellers:approve'
  | 'properties:view'
  | 'properties:manage'
  | 'properties:approve'
  | 'documents:view'
  | 'documents:verify'
  | 'documents:download'
  | 'studio:view'
  | 'studio:manage'
  | 'projects:view'
  | 'projects:manage'
  | 'construction:view'
  | 'construction:manage'
  | 'builders:view'
  | 'builders:manage'
  | 'materials:view'
  | 'materials:manage'
  | 'labour:view'
  | 'labour:manage'
  | 'visits:view'
  | 'visits:manage'
  | 'bookings:view'
  | 'bookings:manage'
  | 'bookings:refund'
  | 'ai:view'
  | 'ai:manage'
  | 'reviews:view'
  | 'reviews:moderate'
  | 'reports:view'
  | 'reports:export'
  | 'support:view'
  | 'support:manage'
  | 'notifications:view'
  | 'notifications:send'
  | 'cms:view'
  | 'cms:manage'
  | 'audit:view'
  | 'audit:export'
  | 'settings:view'
  | 'settings:manage'
  | 'admins:manage'
  | 'backups:manage'
  | 'fraud:manage';

export interface AdminAccountRecord {
  id: string;
  username: string;
  email: string;
  fullName: string;
  avatarUrl?: string;
  passwordHash: string;
  adminRole: AdminRoleType;
  customPermissions: AdminPermission[];
  status: 'Active' | 'Suspended' | 'Locked' | 'Deactivated';
  twoFactorEnabled: boolean;
  twoFactorSecret?: string;
  backupCodes?: string[];
  failedLoginAttempts: number;
  lockedUntil?: string;
  lastLoginAt?: string;
  lastActiveAt?: string;
  passwordChangedAt: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminAccountDTO {
  id: string;
  username: string;
  email: string;
  fullName: string;
  avatarUrl?: string;
  adminRole: AdminRoleType;
  roleLabel: string;
  permissions: AdminPermission[];
  status: AdminAccountRecord['status'];
  twoFactorEnabled: boolean;
  failedLoginAttempts: number;
  lockedUntil?: string;
  lastLoginAt?: string;
  lastActiveAt?: string;
  passwordChangedAt: string;
  createdAt: string;
}

export interface AdminLoginHistoryRecord {
  id: string;
  adminId?: string;
  adminName?: string;
  emailOrUsername: string;
  ipAddress: string;
  userAgent: string;
  status: 'Success' | 'Failed' | '2FA Required' | 'Locked' | 'Logged Out' | 'Session Expired';
  reason?: string;
  createdAt: string;
}

export type UserAccountStatus =
  | 'Active'
  | 'Deactivated'
  | 'Suspended'
  | 'Blocked'
  | 'Archived'
  | 'Deleted';

export interface AdminUserDTO {
  id: string;
  name: string;
  email: string;
  phone: string;
  avatarUrl?: string;
  provider: 'Email' | 'Google';
  registrationDate: string;
  lastLoginAt?: string;
  accountStatus: UserAccountStatus;
  statusReason?: string;
  emailVerified: boolean;
  savedPropertiesCount: number;
  savedPropertyIds: string[];
  comparedPropertiesCount: number;
  comparedPropertyIds: string[];
  scheduledVisitsCount: number;
  bookingsCount: number;
  savedDesignsCount: number;
  interiorProjectsCount: number;
  constructionProjectsCount: number;
  reportedIssuesCount: number;
  deletionRequested?: boolean;
  communicationPreferences: {
    transactional: boolean;
    promotional: boolean;
  };
  activityHistory: Array<{
    id: string;
    action: string;
    timestamp: string;
    detail?: string;
  }>;
}

export type SellerAccountStatus =
  | 'Pending'
  | 'Under Review'
  | 'Approved'
  | 'Rejected'
  | 'Additional Documents Required'
  | 'Active'
  | 'Deactivated'
  | 'Suspended'
  | 'Blocked'
  | 'Archived';

export interface SellerApprovalHistoryEntry {
  id: string;
  adminName: string;
  adminEmail: string;
  decision: string;
  remarks: string;
  timestamp: string;
}

export interface AdminSellerDTO {
  id: string;
  name: string;
  email: string;
  phone: string;
  location: string;
  avatarUrl?: string;
  registrationDate: string;
  approvalStatus: 'Pending' | 'Under Review' | 'Approved' | 'Rejected' | 'Additional Documents Required';
  accountStatus: 'Active' | 'Inactive' | 'Deactivated' | 'Suspended' | 'Blocked' | 'Archived';
  documentVerificationStatus: 'Pending' | 'Partially Verified' | 'Verified' | 'Issues Found';
  statusReason?: string;
  requestedCorrections?: string;
  totalListedProperties: number;
  approvedProperties: number;
  pendingProperties: number;
  rejectedProperties: number;
  soldProperties: number;
  activeProperties: number;
  customerEnquiries: number;
  scheduledVisits: number;
  rating: number;
  complaintsCount: number;
  lastLoginAt?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  approvalHistory: SellerApprovalHistoryEntry[];
  documents: Record<
    string,
    {
      key: string;
      label: string;
      originalName: string;
      mimeType: string;
      size: number;
      viewUrl: string;
      verificationStatus: 'Pending' | 'Reviewed' | 'Verified' | 'Invalid' | 'Replacement Requested';
      notes?: string;
    }
  >;
}

export type ExtendedPropertyCategory =
  | 'Residential Plot'
  | 'Commercial Plot'
  | 'Villa'
  | 'Independent House'
  | 'Apartment'
  | 'Commercial Building'
  | 'Office Space'
  | 'Agricultural Land'
  | 'Rental Property';

export interface AdminPropertyRecord {
  id: string;
  name: string;
  images: string[];
  category: ExtendedPropertyCategory;
  kind: 'plot' | 'villa' | 'apartment' | 'office' | 'shop';
  purpose: 'Buy' | 'Rent';
  sellerId?: string;
  sellerName: string;
  sellerEmail: string;
  assignedAgentId?: string;
  subCategory?: string;
  furnishing?: 'Fully furnished' | 'Semi-furnished' | 'Unfurnished' | 'Not Applicable';
  securityDeposit?: number;
  availableFrom?: string;
  preferredTenant?: string;
  locality: string;
  district: string;
  price: number;
  pricePerSqFt: number;
  plotAreaSqFt: number;
  builtUpAreaSqFt?: number;
  widthFt: number;
  depthFt: number;
  plotDimensions: string;
  facing: string;
  roadWidthFt: number;
  floors?: number;
  bedrooms?: number;
  bathrooms?: number;
  amenities: string[];
  description: string;
  approvalAuthority: string;
  reraNumber?: string;
  reraRegistered: boolean;
  buildingPermitStatus: 'Verified' | 'Pending' | 'Unknown';
  encumbranceStatus: 'Verified' | 'Pending' | 'Unknown';
  availabilityStatus: 'Available' | 'Reserved' | 'Sold' | 'Rented';
  publicationStatus: 'Draft' | 'Pending Review' | 'Published' | 'Unpublished' | 'Rejected' | 'Changes Requested' | 'Archived';
  verificationStatus: 'Pending' | 'Under Review' | 'Verified' | 'Rejected' | 'Corrections Needed';
  featured: boolean;
  sample: boolean;
  viewsCount: number;
  enquiriesCount: number;
  shortlistedCount: number;
  duplicateFlag?: boolean;
  pricingAlert?: string;
  reviewNotes?: string;
  rejectionReason?: string;
  listingDate: string;
  updatedAt: string;
}

export interface VerificationDocumentRecord {
  id: string;
  ownerType: 'seller' | 'property' | 'builder' | 'project';
  ownerId: string;
  ownerName: string;
  ownerEmail?: string;
  docKey: string;
  label: string;
  originalName: string;
  mimeType: string;
  size: number;
  viewUrl: string;
  maskedIdentifier?: string;
  status: 'Pending' | 'Under Review' | 'Verified' | 'Rejected' | 'Expired' | 'Missing' | 'Resubmitted';
  expiresAt?: string;
  ocrExtractedText: string;
  completenessScore: number;
  missingFields: string[];
  duplicateOfId?: string;
  identityConsistent: boolean;
  suspiciousIndicators: string[];
  checklist: {
    legible: boolean;
    nameMatchesAccount: boolean;
    authoritySealPresent: boolean;
    withinValidityPeriod: boolean;
    noTamperingDetected: boolean;
  };
  internalNotes: string;
  reviewedBy?: string;
  reviewedAt?: string;
  history: Array<{
    actor: string;
    action: string;
    note?: string;
    timestamp: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

export const CONSTRUCTION_STAGES_14 = [
  'Site survey',
  'Site preparation',
  'Excavation',
  'Foundation',
  'RCC structure',
  'Brickwork',
  'Roofing',
  'Electrical work',
  'Plumbing',
  'Flooring',
  'Painting',
  'Interior work',
  'Final inspection',
  'Handover',
] as const;

export type ConstructionStage14 = (typeof CONSTRUCTION_STAGES_14)[number];

export type ManagedProjectStatus =
  | 'Planning'
  | 'Design in Progress'
  | 'Awaiting Approval'
  | 'Ready for Construction'
  | 'Under Construction'
  | 'On Hold'
  | 'Delayed'
  | 'Completed'
  | 'Cancelled';

export interface ConstructionStageProgress {
  stage: ConstructionStage14;
  weightPct: number;
  estimatedDays: number;
  actualDays: number;
  plannedPct: number;
  actualPct: number;
  status: 'Completed' | 'In Progress' | 'Pending' | 'Overdue';
  verifiedOnSite: boolean;
  notes?: string;
}

export interface ManagedProjectRecord {
  id: string;
  name: string;
  userId: string;
  userName: string;
  userEmail: string;
  propertyId?: string;
  propertyLocation: string;
  assignedBuilderId?: string;
  assignedBuilderName?: string;
  assignedArchitect?: string;
  designId?: string;
  buildingType: string;
  architecturalStyle: string;
  plotDimensions: string;
  floors: number;
  builtUpAreaSqFt: number;
  estimatedBudgetInr: number;
  actualExpensesInr: number;
  plannedExpensesToDateInr: number;
  estimatedDurationDays: number;
  estimatedWorkingDays: number;
  estimatedCompletionDate: string;
  plannedProgressPct: number;
  actualProgressPct: number;
  projectStatus: ManagedProjectStatus;
  currentStage: ConstructionStage14;
  interiorStatus: 'Not Started' | 'Concept Ready' | 'In Execution' | 'Completed';
  delayDays: number;
  delayReason?: string;
  stages: ConstructionStageProgress[];
  materialRequirements: Array<{ category: string; required: string; delivered: string; shortage: boolean }>;
  labourRequirements: Array<{ category: string; requiredHeadcount: number; deployedHeadcount: number; shortage: boolean }>;
  sitePhotos: Array<{ id: string; url: string; caption: string; uploadedAt: string }>;
  documents: Array<{ id: string; title: string; type: string; uploadedAt: string }>;
  qualityReports: Array<{ id: string; stage: string; inspector: string; grade: 'Pass' | 'Observation' | 'Rework Required'; summary: string; date: string }>;
  issues: Array<{ id: string; title: string; severity: 'Low' | 'Medium' | 'High'; resolved: boolean; reportedAt: string; resolutionNote?: string }>;
  archived: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface BuilderRecord {
  id: string;
  companyName: string;
  roleType: 'Builder' | 'Architect' | 'Turnkey Contractor';
  contactPerson: string;
  email: string;
  phone: string;
  officeLocation: string;
  serviceLocations: string[];
  experienceYears: number;
  specializations: string[];
  registrationDetails: string;
  documents: Array<{ name: string; status: 'Verified' | 'Pending' | 'Rejected' }>;
  completedProjects: number;
  ongoingProjects: number;
  minRateSqFt: number;
  maxRateSqFt: number;
  rating: number;
  complaintsCount: number;
  verificationStatus: 'Pending' | 'Verified' | 'Rejected';
  accountStatus: 'Active' | 'Deactivated' | 'Suspended';
  recommendationEligible: boolean;
  quotationsCount: number;
  createdAt: string;
  updatedAt: string;
}

export const MATERIAL_CATEGORIES_18 = [
  'Cement',
  'Steel',
  'Bricks',
  'Sand',
  'Aggregates',
  'Concrete',
  'Flooring materials',
  'Roofing materials',
  'Paints',
  'Electrical materials',
  'Plumbing materials',
  'Doors',
  'Windows',
  'Glass',
  'Wood',
  'Insulation materials',
  'Interior materials',
  'Sustainable construction materials',
] as const;

export type MaterialCategory18 = (typeof MATERIAL_CATEGORIES_18)[number];

export interface ConstructionMaterialRecord {
  id: string;
  name: string;
  category: MaterialCategory18;
  brand: string;
  grade: string;
  qualityLevel: 'Economy' | 'Standard' | 'Premium' | 'Luxury';
  unit: string;
  pricePerUnit: number;
  supplierName: string;
  supplierPhone: string;
  availableLocations: string[];
  availability: 'In Stock' | 'Low Stock' | 'Out of Stock' | 'Seasonal';
  suitableBuildingTypes: string[];
  climateSuitability: string;
  recommendedAlternatives: string[];
  archived: boolean;
  lastPriceUpdate: string;
}

export const LABOUR_CATEGORIES_12 = [
  'Civil engineers',
  'Site supervisors',
  'Masons',
  'Carpenters',
  'Electricians',
  'Plumbers',
  'Painters',
  'General workers',
  'Steel workers',
  'Tile installation workers',
  'Equipment operators',
  'Interior installation workers',
] as const;

export type LabourCategory12 = (typeof LABOUR_CATEGORIES_12)[number];

export interface LabourCategoryRecord {
  id: string;
  category: LabourCategory12;
  dailyRateInr: number;
  hyderabadRateInr: number;
  districtRateInr: number;
  typicalCrewPer2000SqFt: number;
  estimatedWorkingDaysPer2000SqFt: number;
  productivityAssumption: string;
  availableWorkforcePool: number;
  primaryStages: ConstructionStage14[];
  complaintsCount: number;
  active: boolean;
  updatedAt: string;
}

export type VisitStatusType =
  | 'Requested'
  | 'Confirmed'
  | 'Rescheduled'
  | 'Completed'
  | 'Cancelled'
  | 'No Show';

export interface PropertyVisitRecord {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  userPhone: string;
  sellerId?: string;
  sellerName: string;
  sellerEmail: string;
  propertyId: string;
  propertyName: string;
  propertyLocality: string;
  scheduledDate: string;
  scheduledTime: string;
  visitType: 'Physical' | 'Virtual';
  status: VisitStatusType;
  notes?: string;
  sellerReply?: string;
  sellerResponseHours?: number;
  userFeedback?: string;
  complaintFlag?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface BookingTransactionRecord {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  sellerId?: string;
  sellerName: string;
  propertyId: string;
  propertyName: string;
  bookingAmountInr: number;
  transactionId: string;
  paymentDate: string;
  paymentMethod: 'NEFT / RTGS' | 'UPI Verified Ref' | 'Cheque / DD' | 'Escrow Milestone';
  paymentStatus: 'Completed' | 'Pending' | 'Failed' | 'Disputed' | 'Refunded';
  bookingStatus: 'Requested' | 'Reserved' | 'Confirmed' | 'Cancelled' | 'Completed';
  refundStatus: 'None' | 'Requested' | 'Approved' | 'Processed' | 'Rejected';
  milestoneStage?: string;
  invoiceNumber: string;
  disputeReason?: string;
  verifiedReference: boolean;
  createdAt: string;
  updatedAt: string;
}

export const AI_FEATURES_LIST = [
  { id: 'property_recommendations', label: 'AI Property Recommendations' },
  { id: 'nl_property_search', label: 'Natural Language Property Search' },
  { id: 'property_match_scores', label: 'AI Property Match Scores' },
  { id: 'architectural_design', label: 'AI Architectural Design Generation' },
  { id: 'interior_design', label: 'AI Interior Design' },
  { id: 'builder_recommendations', label: 'Builder Recommendations' },
  { id: 'material_recommendations', label: 'Material Recommendations' },
  { id: 'labour_estimation', label: 'Labour Estimation' },
  { id: 'budget_estimation', label: 'Construction Budget Estimation' },
  { id: 'timeline_estimation', label: 'Construction Timeline Estimation' },
  { id: 'document_analysis', label: 'Property Document Analysis' },
] as const;

export type AiFeatureId = (typeof AI_FEATURES_LIST)[number]['id'];

export interface AiFeatureConfig {
  id: AiFeatureId;
  label: string;
  enabled: boolean;
  dailyLimit: number;
  monthlyLimit: number;
  provider: 'Groq Cloud' | 'Deterministic Engine';
  model: string;
  fallbackMode: 'Deterministic Rules Engine' | 'Cached Baseline' | 'Strict Error';
  temperature: number;
}

export interface AiUsageLogRecord {
  id: string;
  featureId: AiFeatureId;
  featureLabel: string;
  provider: string;
  model: string;
  status: 'Success' | 'Fallback' | 'Failed' | 'Blocked';
  responseTimeMs: number;
  estimatedCostUsd: number;
  userId?: string;
  summary?: string;
  errorMessage?: string;
  userFeedback?: 'Helpful' | 'Inaccurate' | 'Flagged';
  createdAt: string;
}

export interface PlatformReviewRecord {
  id: string;
  userId: string;
  userName: string;
  entityType:
    | 'Property'
    | 'Seller'
    | 'Builder'
    | 'Contractor'
    | 'Construction Service'
    | 'Interior Design'
    | 'Platform';
  entityId: string;
  entityName: string;
  rating: number;
  content: string;
  submissionDate: string;
  reportStatus: 'None' | 'Reported' | 'Fake Rating Suspected';
  reportReason?: string;
  suspiciousPattern?: string;
  moderationStatus: 'Pending' | 'Approved' | 'Hidden' | 'Removed';
  moderationReason?: string;
  moderatedBy?: string;
  moderatedAt?: string;
}

export const COMPLAINT_CATEGORIES_14 = [
  'Fake property listing',
  'Seller-related issue',
  'Builder-related issue',
  'Property document issue',
  'Payment issue',
  'Booking issue',
  'Construction delay',
  'Incorrect property information',
  'AI generation issue',
  'Building Studio issue',
  'Interior Design Studio issue',
  'Login issue',
  'Technical issue',
  'General enquiry',
] as const;

export type ComplaintCategory14 = (typeof COMPLAINT_CATEGORIES_14)[number];

export const PROFESSIONAL_SUPPORT_CATEGORIES = [
  'Login & Authentication',
  'Profile Problems',
  'Document Upload Problems',
  'Service Listing Issues',
  'Quotation Requests',
  'Payment & Pricing',
  'Notifications & Emails',
  'Dashboard Errors',
  'Technical / Application Bugs',
  'Other',
] as const;

export type ProfessionalSupportCategory = (typeof PROFESSIONAL_SUPPORT_CATEGORIES)[number];

export type SupportTicketStatus =
  | 'Submitted'
  | 'Under Review'
  | 'Open'
  | 'In Progress'
  | 'Awaiting Response'
  | 'Waiting for Professional'
  | 'Resolved'
  | 'Rejected'
  | 'Closed'
  | 'Reopened';

export interface SupportTicketAttachment {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  url: string;
}

export interface SupportTicketRecord {
  id: string;
  requesterId: string;
  requesterName: string;
  requesterEmail: string;
  requesterRole: 'buyer' | 'seller' | 'professional' | 'guest';
  professionalRegistrationId?: string;
  firmName?: string;
  relatedModule?: string;
  additionalComments?: string;
  category: ComplaintCategory14 | ProfessionalSupportCategory;
  subject: string;
  description: string;
  evidenceFiles: string[];
  attachmentRefs?: SupportTicketAttachment[];
  priority: 'Low' | 'Medium' | 'High' | 'Critical';
  assignedAdmin?: string;
  status: SupportTicketStatus;
  escalated: boolean;
  conversation: Array<{
    id: string;
    senderName: string;
    senderRole: 'user' | 'professional' | 'admin';
    message: string;
    attachmentRefs?: SupportTicketAttachment[];
    timestamp: string;
  }>;
  internalNotes: Array<{
    id: string;
    adminName: string;
    note: string;
    timestamp: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

export interface PlatformNotificationRecord {
  id: string;
  audience:
    | 'All users'
    | 'All sellers'
    | 'Selected users'
    | 'Selected sellers'
    | 'Approved sellers'
    | 'Pending sellers'
    | 'Users with active projects'
    | 'Builders and contractors';
  targetEmails: string[];
  notificationType:
    | 'General announcements'
    | 'Seller approval updates'
    | 'Property approval updates'
    | 'Account warnings'
    | 'Property visit reminders'
    | 'Booking updates'
    | 'Construction progress updates'
    | 'Document expiry reminders'
    | 'New feature announcements'
    | 'Scheduled maintenance notices'
    | 'Support ticket updates';
  channels: Array<'in_app' | 'email' | 'sms'>;
  promotional: boolean;
  title: string;
  message: string;
  scheduledFor?: string;
  deliveryStatus: 'Sent' | 'Scheduled' | 'Failed' | 'Logged Outbox';
  recipientCount: number;
  readCount: number;
  unreadCount: number;
  errorMessage?: string;
  createdBy: string;
  createdAt: string;
}

export interface EmailTemplateRecord {
  id: string;
  slug: string;
  name: string;
  subject: string;
  bodyText: string;
  variables: string[];
  updatedBy: string;
  updatedAt: string;
}

export interface WebsiteCmsSectionRecord {
  key: string;
  title: string;
  category: 'Homepage' | 'Legal' | 'Banners' | 'FAQ' | 'Contact & Footer';
  status: 'Published' | 'Draft' | 'Unpublished';
  fields: Record<string, any>;
  versions: Array<{
    versionId: string;
    savedAt: string;
    savedBy: string;
    status: string;
    fields: Record<string, any>;
  }>;
  updatedBy: string;
  updatedAt: string;
}

export interface FraudAlertRecord {
  id: string;
  category:
    | 'Duplicate seller account'
    | 'Duplicate property listing'
    | 'Repeated document upload'
    | 'Unusual login attempts'
    | 'Suspicious property pricing'
    | 'Multiple complaints against seller'
    | 'Misleading property description'
    | 'Potentially manipulated document'
    | 'Abnormal review activity';
  severity: 'Low' | 'Medium' | 'High' | 'Critical';
  entityType: 'user' | 'seller' | 'property' | 'document' | 'review' | 'admin_auth';
  entityId: string;
  entityLabel: string;
  summary: string;
  indicators: string[];
  status: 'Pending Review' | 'Investigating' | 'Action Taken' | 'Dismissed';
  reviewedBy?: string;
  reviewNotes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface AdminActivityLogRecord {
  id: string;
  adminId: string;
  adminName: string;
  adminRole: string;
  action: string;
  module: string;
  targetType: string;
  targetId: string;
  targetLabel: string;
  previousValue?: unknown;
  updatedValue?: unknown;
  reason?: string;
  status: 'Success' | 'Denied' | 'Failed';
  requestId: string;
  createdAt: string;
}

export interface PlatformSettingsState {
  general: {
    appName: string;
    logoUrl: string;
    tagline: string;
    contactEmail: string;
    contactPhone: string;
    officeAddress: string;
    defaultLocation: string;
    timeZone: string;
    currency: string;
    dateFormat: string;
  };
  property: {
    categories: ExtendedPropertyCategory[];
    requireAdminApprovalBeforePublish: boolean;
    supportedLocations: string[];
    defaultExpirationDays: number;
    maxImagesPerListing: number;
    requiredDocuments: string[];
    supportedAmenities: string[];
  };
  studio: {
    supportedBuildingTypes: string[];
    architecturalStyles: string[];
    roomCategories: string[];
    furnitureModels: string[];
    interiorThemes: string[];
    colorPalettes: Array<{ name: string; primary: string; secondary: string; surface: string }>;
    qualityRatesPerSqFt: Record<'Economy' | 'Standard' | 'Premium' | 'Luxury', number>;
    locationMultipliers: Record<string, number>;
    defaultContingencyPct: number;
    cementBagsPerSqFt: number;
    steelKgPerSqFt: number;
    bricksPerSqFt: number;
    workingDaysPerMonth: number;
    templates: Array<{ id: string; name: string; plotSize: string; buildingType: string; floors: number; style: string; active: boolean }>;
  };
  ai: {
    globalEnabled: boolean;
    features: AiFeatureConfig[];
    matchScoreWeights: {
      budgetFit: number;
      locationConnectivity: number;
      legalVerification: number;
      vastuAndEnvironment: number;
    };
  };
  notifications: {
    senderName: string;
    senderEmail: string;
    enableInApp: boolean;
    enableEmail: boolean;
    enableSms: boolean;
    documentExpiryReminderDays: number;
    visitReminderHours: number;
    respectPromotionalOptOut: boolean;
  };
  security: {
    minPasswordLength: number;
    requireUppercaseAndNumber: boolean;
    requireSpecialChar: boolean;
    enforceTwoFactorForSuperAdmin: boolean;
    sessionInactivityTimeoutMinutes: number;
    maxFailedLoginAttempts: number;
    accountLockoutMinutes: number;
    auditRetentionDays: number;
  };
  dataRetention: {
    scheduledBackupFrequency: 'Daily' | 'Weekly' | 'Monthly';
    backupRetentionCount: number;
    archivedAccountRetentionDays: number;
    softDeleteDefault: boolean;
  };
}

export interface BackupRecord {
  id: string;
  backupType: 'Scheduled' | 'Manual' | 'Pre-Restore Snapshot';
  status: 'Completed' | 'Failed';
  sizeBytes: number;
  collectionsIncluded: string[];
  snapshotFile?: string;
  triggeredBy: string;
  notes?: string;
  createdAt: string;
}
