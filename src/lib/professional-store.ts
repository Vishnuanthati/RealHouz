import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  isExcludedLabourSelection,
  isValidCategoryId,
  type MaterialProductItem,
  type ProfessionalAccountStatus,
  type ProfessionalApprovalStatus,
  type ProfessionalCategoryId,
  type ProfessionalDocReviewStatus,
  type QuotationStatus,
  type RegistrationType,
} from './professional-catalog';
import { findSellerByEmail, type EmailNotificationMeta } from './seller-store';
import { hashPassword } from './auth-server';
import { syncJsonWriteToCloud, uploadBinaryToCloud } from './cloud-store';
import { getDataRoot } from './data-dir';

export interface StoredProfessionalDocument {
  key: string;
  label: string;
  originalName: string;
  storedFilename: string;
  mimeType: string;
  size: number;
  uploadedAt: string;
}

export interface ProfessionalDocReviewMeta {
  status: ProfessionalDocReviewStatus;
  notes?: string;
  reviewedBy?: string;
  reviewedAt?: string;
}

export interface ProfessionalApprovalHistoryItem {
  id: string;
  adminName: string;
  adminEmail: string;
  decision: string;
  remarks: string;
  timestamp: string;
}

export interface ProfessionalRecord {
  id: string;
  registrationId: string;
  category: ProfessionalCategoryId;
  primarySubcategory: string;
  subcategories: string[];
  registrationType: RegistrationType;

  // Personal Information
  fullName: string;
  username?: string;
  phone: string;
  altPhone?: string;
  email: string;
  passwordHash: string;

  // Common Professional Information
  companyName?: string;
  designation: string;
  yearsOfExperience: number;
  servicesProvided: string[];
  description: string;
  languagesKnown: string[];
  availabilityStatus: string;

  // Location Information
  state: string;
  district: string;
  city: string;
  locality: string;
  address: string;
  pinCode: string;
  serviceLocations: string[];
  maxCoverageDistanceKm: number;

  // Category-specific & Portfolio/Product details stored cleanly
  categoryDetails: Record<string, unknown>;
  products: MaterialProductItem[];
  portfolioItems: Array<{
    id: string;
    title: string;
    description?: string;
    location?: string;
    year?: string;
    imageName?: string;
  }>;

  // Documents
  documents: Record<string, StoredProfessionalDocument>;
  documentReviews: Record<string, ProfessionalDocReviewMeta>;

  // Approval & Governance
  status: ProfessionalApprovalStatus;
  accountStatus: ProfessionalAccountStatus;
  statusReason?: string;
  requestedCorrections?: string;
  verificationNotes?: string;
  resubmissionToken?: string;
  approvalHistory: ProfessionalApprovalHistoryItem[];

  // Metadata
  rating?: number;
  reviewCount?: number;
  lastLoginAt?: string;
  createdAt: string;
  updatedAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
  approvedAt?: string;
  approvedBy?: string;
  rejectedAt?: string;
  rejectedBy?: string;
  emailNotification?: EmailNotificationMeta;
}

export interface AdminProfessionalDTO {
  id: string;
  registrationId: string;
  category: ProfessionalCategoryId;
  primarySubcategory: string;
  subcategories: string[];
  registrationType: RegistrationType;
  fullName: string;
  username?: string;
  phone: string;
  altPhone?: string;
  email: string;
  companyName?: string;
  designation: string;
  yearsOfExperience: number;
  servicesProvided: string[];
  description: string;
  languagesKnown: string[];
  availabilityStatus: string;
  state: string;
  district: string;
  city: string;
  locality: string;
  address: string;
  pinCode: string;
  serviceLocations: string[];
  maxCoverageDistanceKm: number;
  categoryDetails: Record<string, unknown>;
  products: MaterialProductItem[];
  portfolioItems: ProfessionalRecord['portfolioItems'];
  documents: Array<{
    key: string;
    label: string;
    originalName: string;
    mimeType: string;
    size: number;
    uploadedAt: string;
    viewUrl: string;
    review?: ProfessionalDocReviewMeta;
  }>;
  status: ProfessionalApprovalStatus;
  accountStatus: ProfessionalAccountStatus;
  statusReason?: string;
  requestedCorrections?: string;
  verificationNotes?: string;
  approvalHistory: ProfessionalApprovalHistoryItem[];
  rating?: number;
  reviewCount?: number;
  lastLoginAt?: string;
  createdAt: string;
  updatedAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
  approvedAt?: string;
  approvedBy?: string;
  rejectedAt?: string;
  rejectedBy?: string;
  emailNotification?: EmailNotificationMeta;
}

export interface PublicProfessionalDTO {
  id: string;
  registrationId: string;
  category: ProfessionalCategoryId;
  primarySubcategory: string;
  subcategories: string[];
  registrationType: RegistrationType;
  displayName: string;
  fullName: string;
  companyName?: string;
  designation: string;
  yearsOfExperience: number;
  servicesProvided: string[];
  description: string;
  languagesKnown: string[];
  availabilityStatus: string;
  city: string;
  district: string;
  locality: string;
  state: string;
  serviceLocations: string[];
  maxCoverageDistanceKm: number;
  categoryDetails: Record<string, unknown>;
  products: MaterialProductItem[];
  portfolioItems: ProfessionalRecord['portfolioItems'];
  hasProfilePhoto: boolean;
  profilePhotoUrl?: string;
  verified: boolean;
  rating?: number;
  reviewCount?: number;
}

export interface QuotationRequestRecord {
  id: string;
  professionalId: string;
  professionalName: string;
  professionalCategory: ProfessionalCategoryId;
  subcategory: string;
  customerId?: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  projectRequirements: string;
  location: string;
  budget: string;
  preferredTimeline: string;
  status: QuotationStatus;
  quotedAmount?: string;
  quotationDetails?: string;
  professionalNotes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ProfessionalNotificationRecord {
  id: string;
  professionalId: string;
  title: string;
  message: string;
  type: 'info' | 'quotation' | 'approval' | 'system';
  read: boolean;
  createdAt: string;
}

const DATA_ROOT = getDataRoot();
const PRO_FILE = path.join(DATA_ROOT, 'professionals.json');
const QUOTES_FILE = path.join(DATA_ROOT, 'professional-quotations.json');
const NOTIFS_FILE = path.join(DATA_ROOT, 'professional-notifications.json');
const PRO_DOCS_ROOT = path.join(DATA_ROOT, 'documents', 'professionals');

function ensureDirs() {
  fs.mkdirSync(getDataRoot(), { recursive: true });
  fs.mkdirSync(path.join(getDataRoot(), 'documents', 'professionals'), { recursive: true });
}

function readJsonArray<T>(filePath: string): T[] {
  ensureDirs();
  const resolved = path.join(getDataRoot(), path.basename(filePath));
  if (!fs.existsSync(resolved)) return [];
  try {
    const raw = fs.readFileSync(resolved, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

function writeJsonArray<T>(filePath: string, records: T[]) {
  ensureDirs();
  const filename = path.basename(filePath);
  const resolved = path.join(getDataRoot(), filename);
  const serialized = JSON.stringify(records, null, 2);
  const tmpFile = `${resolved}.${crypto.randomUUID()}.tmp`;
  fs.writeFileSync(tmpFile, serialized, 'utf8');
  fs.renameSync(tmpFile, resolved);
  syncJsonWriteToCloud(filename, serialized);
}

function sanitizeFilename(name: string): string {
  const base = path.basename(name).replace(/[^a-zA-Z0-9._-]/g, '_');
  return base || 'document';
}

function generateUniqueRegistrationId(existing: ProfessionalRecord[]): string {
  const used = new Set(existing.map((r) => r.registrationId));
  for (let i = 0; i < 20; i++) {
    const code = Math.floor(100000 + Math.random() * 900000);
    const candidate = `PRO-RHZ-${code}`;
    if (!used.has(candidate)) return candidate;
  }
  return `PRO-RHZ-${Date.now().toString().slice(-6)}`;
}

export function findProfessionalByEmail(email: string): ProfessionalRecord | undefined {
  const normalized = email.trim().toLowerCase();
  return readJsonArray<ProfessionalRecord>(PRO_FILE).find(
    (r) => r.email.trim().toLowerCase() === normalized
  );
}

export function findProfessionalByEmailOrUsername(identifier: string): ProfessionalRecord | undefined {
  const normalized = identifier.trim().toLowerCase();
  if (!normalized) return undefined;
  return readJsonArray<ProfessionalRecord>(PRO_FILE).find(
    (r) =>
      r.email.trim().toLowerCase() === normalized ||
      (r.username ? r.username.trim().toLowerCase() === normalized : false)
  );
}

export function findProfessionalById(id: string): ProfessionalRecord | undefined {
  return readJsonArray<ProfessionalRecord>(PRO_FILE).find(
    (r) => r.id === id || r.registrationId === id
  );
}

export function toAdminProfessionalDTO(record: ProfessionalRecord): AdminProfessionalDTO {
  const docs = Object.values(record.documents || {}).map((doc) => ({
    key: doc.key,
    label: doc.label,
    originalName: doc.originalName,
    mimeType: doc.mimeType,
    size: doc.size,
    uploadedAt: doc.uploadedAt,
    viewUrl: `/api/admin/professionals/${encodeURIComponent(record.id)}/documents/${encodeURIComponent(doc.key)}`,
    review: record.documentReviews?.[doc.key],
  }));

  return {
    id: record.id,
    registrationId: record.registrationId,
    category: record.category,
    primarySubcategory: record.primarySubcategory,
    subcategories: record.subcategories,
    registrationType: record.registrationType,
    fullName: record.fullName,
    username: record.username,
    phone: record.phone,
    altPhone: record.altPhone,
    email: record.email,
    companyName: record.companyName,
    designation: record.designation,
    yearsOfExperience: record.yearsOfExperience,
    servicesProvided: record.servicesProvided,
    description: record.description,
    languagesKnown: record.languagesKnown,
    availabilityStatus: record.availabilityStatus,
    state: record.state,
    district: record.district,
    city: record.city,
    locality: record.locality,
    address: record.address,
    pinCode: record.pinCode,
    serviceLocations: record.serviceLocations,
    maxCoverageDistanceKm: record.maxCoverageDistanceKm,
    categoryDetails: record.categoryDetails || {},
    products: record.products || [],
    portfolioItems: record.portfolioItems || [],
    documents: docs,
    status: record.status,
    accountStatus: record.accountStatus,
    statusReason: record.statusReason,
    requestedCorrections: record.requestedCorrections,
    verificationNotes: record.verificationNotes,
    approvalHistory: record.approvalHistory || [],
    rating: record.rating,
    reviewCount: record.reviewCount,
    lastLoginAt: record.lastLoginAt,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    reviewedAt: record.reviewedAt,
    reviewedBy: record.reviewedBy,
    approvedAt: record.approvedAt,
    approvedBy: record.approvedBy,
    rejectedAt: record.rejectedAt,
    rejectedBy: record.rejectedBy,
    emailNotification: record.emailNotification,
  };
}

export function toPublicProfessionalDTO(record: ProfessionalRecord): PublicProfessionalDTO {
  const hasPhoto = Boolean(record.documents?.profilePhoto);
  return {
    id: record.id,
    registrationId: record.registrationId,
    category: record.category,
    primarySubcategory: record.primarySubcategory,
    subcategories: record.subcategories,
    registrationType: record.registrationType,
    displayName: record.companyName?.trim() || record.fullName,
    fullName: record.fullName,
    companyName: record.companyName,
    designation: record.designation,
    yearsOfExperience: record.yearsOfExperience,
    servicesProvided: record.servicesProvided,
    description: record.description,
    languagesKnown: record.languagesKnown,
    availabilityStatus: record.availabilityStatus,
    city: record.city,
    district: record.district,
    locality: record.locality,
    state: record.state,
    serviceLocations: record.serviceLocations,
    maxCoverageDistanceKm: record.maxCoverageDistanceKm,
    categoryDetails: record.categoryDetails || {},
    products: record.products || [],
    portfolioItems: record.portfolioItems || [],
    hasProfilePhoto: hasPhoto,
    profilePhotoUrl: hasPhoto
      ? `/api/public/professionals/${encodeURIComponent(record.id)}/photo`
      : undefined,
    verified: record.status === 'Approved' && record.accountStatus === 'Active',
    rating: record.rating,
    reviewCount: record.reviewCount,
  };
}

export async function saveProfessionalDocumentFile(
  professionalId: string,
  docKey: string,
  label: string,
  file: File
): Promise<StoredProfessionalDocument> {
  const dir = path.join(getDataRoot(), 'documents', 'professionals', professionalId);
  fs.mkdirSync(dir, { recursive: true });
  const storedFilename = `${docKey}-${Date.now()}-${sanitizeFilename(file.name)}`;
  const buf = Buffer.from(await file.arrayBuffer());
  fs.writeFileSync(path.join(dir, storedFilename), buf);
  await uploadBinaryToCloud(
    `documents/professionals/${professionalId}/${storedFilename}`,
    buf,
    file.type
  );
  return {
    key: docKey,
    label,
    originalName: file.name,
    storedFilename,
    mimeType: file.type,
    size: file.size,
    uploadedAt: new Date().toISOString(),
  };
}

export async function createProfessionalRegistration(input: {
  category: ProfessionalCategoryId;
  primarySubcategory: string;
  subcategories: string[];
  registrationType: RegistrationType;
  fullName: string;
  username?: string;
  phone: string;
  altPhone?: string;
  email: string;
  password: string;
  companyName?: string;
  designation: string;
  yearsOfExperience: number;
  servicesProvided: string[];
  description: string;
  languagesKnown: string[];
  availabilityStatus: string;
  state: string;
  district: string;
  city: string;
  locality: string;
  address: string;
  pinCode: string;
  serviceLocations: string[];
  maxCoverageDistanceKm: number;
  categoryDetails: Record<string, unknown>;
  products: MaterialProductItem[];
  portfolioItems: ProfessionalRecord['portfolioItems'];
  uploadedFiles: Array<{ key: string; label: string; file: File }>;
}): Promise<AdminProfessionalDTO> {
  if (!isValidCategoryId(input.category) || isExcludedLabourSelection(input.category, input.subcategories)) {
    throw new Error('Registration for Labourers & Skilled Workers is not permitted.');
  }

  const normalizedEmail = input.email.trim().toLowerCase();
  const existingPros = readJsonArray<ProfessionalRecord>(PRO_FILE);

  if (existingPros.some((r) => r.email.trim().toLowerCase() === normalizedEmail)) {
    throw new Error('A professional registration with this email address already exists.');
  }

  if (findSellerByEmail(normalizedEmail)) {
    throw new Error('An account with this email address already exists under Seller registrations.');
  }

  const id = `pro-${crypto.randomUUID()}`;
  const registrationId = generateUniqueRegistrationId(existingPros);
  const now = new Date().toISOString();

  const documents: Record<string, StoredProfessionalDocument> = {};
  for (const item of input.uploadedFiles) {
    documents[item.key] = await saveProfessionalDocumentFile(
      id,
      item.key,
      item.label,
      item.file
    );
  }

  const record: ProfessionalRecord = {
    id,
    registrationId,
    category: input.category,
    primarySubcategory: input.primarySubcategory,
    subcategories: input.subcategories,
    registrationType: input.registrationType,
    fullName: input.fullName.trim(),
    username: input.username?.trim() || undefined,
    phone: input.phone.trim(),
    altPhone: input.altPhone?.trim() || undefined,
    email: normalizedEmail,
    passwordHash: hashPassword(input.password),
    companyName: input.companyName?.trim() || undefined,
    designation: input.designation.trim(),
    yearsOfExperience: input.yearsOfExperience,
    servicesProvided: input.servicesProvided,
    description: input.description.trim(),
    languagesKnown: input.languagesKnown,
    availabilityStatus: input.availabilityStatus,
    state: input.state.trim(),
    district: input.district.trim(),
    city: input.city.trim(),
    locality: input.locality.trim(),
    address: input.address.trim(),
    pinCode: input.pinCode.trim(),
    serviceLocations: input.serviceLocations,
    maxCoverageDistanceKm: input.maxCoverageDistanceKm,
    categoryDetails: input.categoryDetails,
    products: input.products,
    portfolioItems: input.portfolioItems,
    documents,
    documentReviews: {},
    status: 'Pending',
    accountStatus: 'Inactive',
    approvalHistory: [
      {
        id: `hist-${crypto.randomUUID()}`,
        adminName: 'System',
        adminEmail: 'system@realhouz.in',
        decision: 'Pending',
        remarks: 'Professional registration submitted for admin verification.',
        timestamp: now,
      },
    ],
    createdAt: now,
    updatedAt: now,
  };

  existingPros.unshift(record);
  writeJsonArray(PRO_FILE, existingPros);

  return toAdminProfessionalDTO(record);
}

export function listAllProfessionalsForAdmin(): AdminProfessionalDTO[] {
  return readJsonArray<ProfessionalRecord>(PRO_FILE)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .map(toAdminProfessionalDTO);
}

export function getProfessionalStatistics() {
  const all = readJsonArray<ProfessionalRecord>(PRO_FILE);
  return {
    total: all.length,
    builders: all.filter((r) => r.category === 'builders').length,
    architects: all.filter((r) => r.category === 'architects').length,
    interiors: all.filter((r) => r.category === 'interiors').length,
    materials: all.filter((r) => r.category === 'materials').length,
    pending: all.filter((r) => r.status === 'Pending').length,
    underReview: all.filter((r) => r.status === 'Under Review').length,
    approved: all.filter((r) => r.status === 'Approved').length,
    rejected: all.filter((r) => r.status === 'Rejected').length,
    additionalDocs: all.filter((r) => r.status === 'Additional Documents Required').length,
    suspended: all.filter((r) => r.accountStatus === 'Suspended' || r.accountStatus === 'Blocked').length,
  };
}

export function listPublicApprovedProfessionals(filters?: {
  category?: ProfessionalCategoryId;
  subcategory?: string;
}): PublicProfessionalDTO[] {
  return readJsonArray<ProfessionalRecord>(PRO_FILE)
    .filter((r) => {
      if (r.status !== 'Approved' || r.accountStatus !== 'Active') return false;
      if (isExcludedLabourSelection(r.category, r.subcategories)) return false;
      if (filters?.category && r.category !== filters.category) return false;
      if (filters?.subcategory) {
        const target = filters.subcategory.trim().toLowerCase();
        const matchesPrimary = r.primarySubcategory.trim().toLowerCase() === target;
        const matchesAny = r.subcategories.some((s) => s.trim().toLowerCase() === target);
        if (!matchesPrimary && !matchesAny) return false;
      }
      return true;
    })
    .sort((a, b) => new Date(b.approvedAt || b.createdAt).getTime() - new Date(a.approvedAt || a.createdAt).getTime())
    .map(toPublicProfessionalDTO);
}

export function readProfessionalDocument(
  id: string,
  docKey: string
): { buffer: Buffer; mimeType: string; originalName: string } | null {
  const record = findProfessionalById(id);
  if (!record) return null;
  const doc = record.documents?.[docKey];
  if (!doc) return null;
  const filePath = path.join(PRO_DOCS_ROOT, record.id, doc.storedFilename);
  if (!fs.existsSync(filePath)) return null;
  return {
    buffer: fs.readFileSync(filePath),
    mimeType: doc.mimeType,
    originalName: doc.originalName,
  };
}

export function updateProfessionalEmailNotification(
  id: string,
  emailNotification: EmailNotificationMeta
) {
  const records = readJsonArray<ProfessionalRecord>(PRO_FILE);
  const idx = records.findIndex((r) => r.id === id);
  if (idx < 0) return;
  records[idx] = {
    ...records[idx],
    emailNotification,
    updatedAt: new Date().toISOString(),
  };
  writeJsonArray(PRO_FILE, records);
}

export function reviewProfessionalRegistration(input: {
  id: string;
  action:
    | 'Approve'
    | 'Reject'
    | 'Under Review'
    | 'Request Additional Documents'
    | 'Request Corrections'
    | 'Suspend'
    | 'Block'
    | 'Reactivate'
    | 'Add Note';
  adminName: string;
  adminEmail: string;
  reason?: string;
  requestedCorrections?: string;
  verificationNotes?: string;
}): AdminProfessionalDTO | null {
  const records = readJsonArray<ProfessionalRecord>(PRO_FILE);
  const idx = records.findIndex((r) => r.id === input.id || r.registrationId === input.id);
  if (idx < 0) return null;

  const existing = records[idx];
  const now = new Date().toISOString();
  let status = existing.status;
  let accountStatus = existing.accountStatus;
  let statusReason = existing.statusReason;
  let requestedCorrections = existing.requestedCorrections;
  let resubmissionToken = existing.resubmissionToken;
  let approvedAt = existing.approvedAt;
  let approvedBy = existing.approvedBy;
  let rejectedAt = existing.rejectedAt;
  let rejectedBy = existing.rejectedBy;

  switch (input.action) {
    case 'Approve':
      status = 'Approved';
      accountStatus = 'Active';
      statusReason = undefined;
      requestedCorrections = undefined;
      resubmissionToken = undefined;
      approvedAt = now;
      approvedBy = input.adminName;
      break;
    case 'Reject':
      status = 'Rejected';
      accountStatus = 'Inactive';
      statusReason = input.reason || 'Submitted details or documents could not be verified.';
      rejectedAt = now;
      rejectedBy = input.adminName;
      break;
    case 'Under Review':
      status = 'Under Review';
      break;
    case 'Request Additional Documents':
    case 'Request Corrections':
      status = 'Additional Documents Required';
      accountStatus = 'Inactive';
      requestedCorrections =
        input.requestedCorrections || input.reason || 'Please upload clear supporting documents.';
      resubmissionToken = resubmissionToken || crypto.randomBytes(16).toString('hex');
      break;
    case 'Suspend':
      accountStatus = 'Suspended';
      statusReason = input.reason || 'Account suspended by administrator.';
      break;
    case 'Block':
      accountStatus = 'Blocked';
      statusReason = input.reason || 'Account blocked by administrator.';
      break;
    case 'Reactivate':
      if (status === 'Approved') {
        accountStatus = 'Active';
        statusReason = undefined;
      }
      break;
    case 'Add Note':
      break;
  }

  const remarks =
    input.reason ||
    input.requestedCorrections ||
    input.verificationNotes ||
    `Admin action: ${input.action}`;

  records[idx] = {
    ...existing,
    status,
    accountStatus,
    statusReason,
    requestedCorrections,
    resubmissionToken,
    verificationNotes:
      input.verificationNotes !== undefined ? input.verificationNotes : existing.verificationNotes,
    reviewedAt: now,
    reviewedBy: input.adminName,
    approvedAt,
    approvedBy,
    rejectedAt,
    rejectedBy,
    updatedAt: now,
    approvalHistory: [
      {
        id: `hist-${crypto.randomUUID()}`,
        adminName: input.adminName,
        adminEmail: input.adminEmail,
        decision: input.action,
        remarks,
        timestamp: now,
      },
      ...(existing.approvalHistory || []),
    ],
  };

  writeJsonArray(PRO_FILE, records);

  if (input.action === 'Approve') {
    createProfessionalNotification({
      professionalId: existing.id,
      title: 'Registration Approved',
      message: 'Your professional profile is now live on BuildConnect!',
      type: 'approval',
    });
  } else if (input.action === 'Request Additional Documents') {
    createProfessionalNotification({
      professionalId: existing.id,
      title: 'Additional Documents Required',
      message: requestedCorrections || 'Administrator requested additional verification documents.',
      type: 'system',
    });
  } else if (input.action === 'Request Corrections') {
    createProfessionalNotification({
      professionalId: existing.id,
      title: 'Registration Corrections Required',
      message: requestedCorrections || 'Administrator requested corrections to your registration details.',
      type: 'system',
    });
  } else if (input.action === 'Reject') {
    createProfessionalNotification({
      professionalId: existing.id,
      title: 'Registration Update',
      message: `Your registration was declined: ${statusReason || 'Verification criteria not met.'}`,
      type: 'system',
    });
  }

  return toAdminProfessionalDTO(records[idx]);
}

export function updateProfessionalDocVerification(
  id: string,
  docKey: string,
  review: ProfessionalDocReviewMeta
): AdminProfessionalDTO | null {
  const records = readJsonArray<ProfessionalRecord>(PRO_FILE);
  const idx = records.findIndex((r) => r.id === id);
  if (idx < 0) return null;

  const now = new Date().toISOString();
  records[idx] = {
    ...records[idx],
    documentReviews: {
      ...(records[idx].documentReviews || {}),
      [docKey]: review,
    },
    updatedAt: now,
  };
  writeJsonArray(PRO_FILE, records);
  return toAdminProfessionalDTO(records[idx]);
}

export async function resubmitProfessionalDocuments(input: {
  email: string;
  registrationId: string;
  notes?: string;
  uploadedFiles: Array<{ key: string; label: string; file: File }>;
}): Promise<AdminProfessionalDTO> {
  const records = readJsonArray<ProfessionalRecord>(PRO_FILE);
  const normalizedEmail = input.email.trim().toLowerCase();
  const idx = records.findIndex(
    (r) =>
      r.email.trim().toLowerCase() === normalizedEmail &&
      r.registrationId.toUpperCase() === input.registrationId.trim().toUpperCase()
  );

  if (idx < 0) {
    throw new Error('No matching professional registration found for this email and Registration ID.');
  }

  const existing = records[idx];
  if (existing.status !== 'Additional Documents Required') {
    throw new Error('This registration is not currently awaiting additional documents.');
  }

  const updatedDocs = { ...(existing.documents || {}) };
  for (const item of input.uploadedFiles) {
    updatedDocs[item.key] = await saveProfessionalDocumentFile(
      existing.id,
      item.key,
      item.label,
      item.file
    );
  }

  const now = new Date().toISOString();
  records[idx] = {
    ...existing,
    documents: updatedDocs,
    status: 'Pending',
    updatedAt: now,
    approvalHistory: [
      {
        id: `hist-${crypto.randomUUID()}`,
        adminName: existing.fullName,
        adminEmail: existing.email,
        decision: 'Documents Resubmitted',
        remarks: input.notes?.trim() || 'Applicant resubmitted requested documents/corrections.',
        timestamp: now,
      },
      ...(existing.approvalHistory || []),
    ],
  };

  writeJsonArray(PRO_FILE, records);
  return toAdminProfessionalDTO(records[idx]);
}

export function recordProfessionalLogin(email: string) {
  const records = readJsonArray<ProfessionalRecord>(PRO_FILE);
  const normalized = email.trim().toLowerCase();
  const idx = records.findIndex((r) => r.email.trim().toLowerCase() === normalized);
  if (idx < 0) return;
  records[idx] = {
    ...records[idx],
    lastLoginAt: new Date().toISOString(),
  };
  writeJsonArray(PRO_FILE, records);
}

export function updateProfessionalPassword(email: string, newPassword: string): boolean {
  const records = readJsonArray<ProfessionalRecord>(PRO_FILE);
  const normalized = email.trim().toLowerCase();
  const idx = records.findIndex((r) => r.email.trim().toLowerCase() === normalized);
  if (idx < 0) return false;
  records[idx] = {
    ...records[idx],
    passwordHash: hashPassword(newPassword),
    updatedAt: new Date().toISOString(),
  };
  writeJsonArray(PRO_FILE, records);
  return true;
}

export function updateProfessionalProfile(
  id: string,
  patch: Partial<
    Pick<
      ProfessionalRecord,
      | 'servicesProvided'
      | 'description'
      | 'availabilityStatus'
      | 'serviceLocations'
      | 'maxCoverageDistanceKm'
      | 'categoryDetails'
      | 'products'
      | 'portfolioItems'
      | 'languagesKnown'
      | 'altPhone'
      | 'city'
      | 'locality'
    >
  >
): AdminProfessionalDTO | null {
  const records = readJsonArray<ProfessionalRecord>(PRO_FILE);
  const idx = records.findIndex((r) => r.id === id);
  if (idx < 0) return null;

  records[idx] = {
    ...records[idx],
    ...Object.fromEntries(Object.entries(patch).filter(([, value]) => value !== undefined)),
    updatedAt: new Date().toISOString(),
  };
  writeJsonArray(PRO_FILE, records);
  return toAdminProfessionalDTO(records[idx]);
}

// ---------------- QUOTATION REQUESTS ----------------

export function createQuotationRequest(input: {
  professionalId: string;
  customerId?: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  projectRequirements: string;
  location: string;
  budget: string;
  preferredTimeline: string;
}): QuotationRequestRecord {
  const pro = findProfessionalById(input.professionalId);
  if (!pro || pro.status !== 'Approved' || pro.accountStatus !== 'Active') {
    throw new Error('Selected professional is not currently available for quotations.');
  }

  const now = new Date().toISOString();
  const record: QuotationRequestRecord = {
    id: `QT-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
    professionalId: pro.id,
    professionalName: pro.companyName || pro.fullName,
    professionalCategory: pro.category,
    subcategory: pro.primarySubcategory,
    customerId: input.customerId,
    customerName: input.customerName.trim(),
    customerEmail: input.customerEmail.trim().toLowerCase(),
    customerPhone: input.customerPhone.trim(),
    projectRequirements: input.projectRequirements.trim(),
    location: input.location.trim(),
    budget: input.budget.trim(),
    preferredTimeline: input.preferredTimeline.trim(),
    status: 'Pending',
    createdAt: now,
    updatedAt: now,
  };

  const quotes = readJsonArray<QuotationRequestRecord>(QUOTES_FILE);
  quotes.unshift(record);
  writeJsonArray(QUOTES_FILE, quotes);

  createProfessionalNotification({
    professionalId: pro.id,
    title: 'New Quotation Request',
    message: `${record.customerName} requested a quote for ${record.subcategory} in ${record.location}.`,
    type: 'quotation',
  });

  return record;
}

export function listQuotationsForProfessional(professionalId: string): QuotationRequestRecord[] {
  return readJsonArray<QuotationRequestRecord>(QUOTES_FILE)
    .filter((q) => q.professionalId === professionalId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export function listQuotationsForCustomer(customerEmail: string): QuotationRequestRecord[] {
  const norm = customerEmail.trim().toLowerCase();
  return readJsonArray<QuotationRequestRecord>(QUOTES_FILE)
    .filter((q) => q.customerEmail.trim().toLowerCase() === norm)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export function updateQuotationStatus(input: {
  id: string;
  professionalId?: string;
  status: QuotationStatus;
  quotedAmount?: string;
  quotationDetails?: string;
  professionalNotes?: string;
}): QuotationRequestRecord | null {
  const quotes = readJsonArray<QuotationRequestRecord>(QUOTES_FILE);
  const idx = quotes.findIndex((q) => q.id === input.id);
  if (idx < 0) return null;
  if (input.professionalId && quotes[idx].professionalId !== input.professionalId) {
    return null;
  }

  quotes[idx] = {
    ...quotes[idx],
    status: input.status,
    quotedAmount: input.quotedAmount !== undefined ? input.quotedAmount : quotes[idx].quotedAmount,
    quotationDetails:
      input.quotationDetails !== undefined ? input.quotationDetails : quotes[idx].quotationDetails,
    professionalNotes:
      input.professionalNotes !== undefined ? input.professionalNotes : quotes[idx].professionalNotes,
    updatedAt: new Date().toISOString(),
  };

  writeJsonArray(QUOTES_FILE, quotes);
  return quotes[idx];
}

// ---------------- NOTIFICATIONS ----------------

export function createProfessionalNotification(input: {
  professionalId: string;
  title: string;
  message: string;
  type: ProfessionalNotificationRecord['type'];
}): ProfessionalNotificationRecord {
  const notifs = readJsonArray<ProfessionalNotificationRecord>(NOTIFS_FILE);
  const record: ProfessionalNotificationRecord = {
    id: `pnotif-${crypto.randomUUID()}`,
    professionalId: input.professionalId,
    title: input.title,
    message: input.message,
    type: input.type,
    read: false,
    createdAt: new Date().toISOString(),
  };
  notifs.unshift(record);
  writeJsonArray(NOTIFS_FILE, notifs.slice(0, 500));
  return record;
}

export function listProfessionalNotifications(professionalId: string): ProfessionalNotificationRecord[] {
  return readJsonArray<ProfessionalNotificationRecord>(NOTIFS_FILE)
    .filter((n) => n.professionalId === professionalId)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export function markProfessionalNotificationsRead(professionalId: string) {
  const notifs = readJsonArray<ProfessionalNotificationRecord>(NOTIFS_FILE);
  let changed = false;
  for (let i = 0; i < notifs.length; i++) {
    if (notifs[i].professionalId === professionalId && !notifs[i].read) {
      notifs[i] = { ...notifs[i], read: true };
      changed = true;
    }
  }
  if (changed) writeJsonArray(NOTIFS_FILE, notifs);
}
