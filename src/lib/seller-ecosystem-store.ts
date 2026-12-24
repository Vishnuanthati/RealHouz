import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { syncJsonWriteToCloud } from './cloud-store';
import { getDataRoot } from './data-dir';

export type DiscountType =
  | 'Percentage Discount'
  | 'Fixed Amount Discount'
  | 'Price Crash'
  | 'Festival Offer'
  | 'Limited-Time Offer'
  | 'Special Launch Offer'
  | 'Early Booking Offer'
  | 'Negotiable Special Price';

export type DiscountStatus =
  | 'Draft'
  | 'Scheduled'
  | 'Active'
  | 'Paused'
  | 'Expired'
  | 'Cancelled';

export interface DiscountHistoryEntry {
  id: string;
  action: string;
  previousPrice?: number;
  newPrice?: number;
  discountPercentage?: number;
  actor: string;
  timestamp: string;
  note?: string;
}

export interface PropertyDiscountRecord {
  id: string;
  propertyId: string;
  propertyName: string;
  propertyType: 'plot' | 'villa';
  propertyLocation: string;
  propertyThumbnail?: string;
  sellerId: string;
  sellerName: string;
  sellerEmail: string;
  originalPrice: number;
  discountTitle: string;
  discountType: DiscountType;
  discountPercentage: number;
  discountAmount: number;
  finalDiscountedPrice: number;
  totalSavings: number;
  offerDescription: string;
  startDateTime: string;
  endDateTime: string;
  termsAndConditions?: string;
  promotionalImage?: string;
  status: DiscountStatus;
  enabled: boolean;
  adminPaused?: boolean;
  adminRemarks?: string;
  discountViewsCount: number;
  discountEnquiriesCount: number;
  history: DiscountHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface PropertyModificationEntry {
  id: string;
  field: string;
  previousValue: string;
  updatedValue: string;
  modifiedBy: string;
  modifiedAt: string;
  approvalStatus: 'Applied Immediately' | 'Pending Re-verification' | 'Approved' | 'Rejected';
}

export interface SellerPropertyMediaItem {
  id: string;
  kind: 'image' | 'video';
  categoryTag: string;
  filename: string;
  originalName: string;
  mimeType: string;
  size: number;
  url: string;
  isCover?: boolean;
  order: number;
  uploadedAt: string;
}

export interface SellerPropertyDocItem {
  key: string;
  label: string;
  filename: string;
  originalName: string;
  mimeType: string;
  size: number;
  uploadedAt: string;
}

export interface SellerPropertyExtras {
  propertyId: string;
  sellerEmail: string;
  isDraft: boolean;
  publishContactDetails: boolean;
  commonInfo: Record<string, unknown>;
  specs: Record<string, unknown>;
  amenities: string[];
  pricing: Record<string, unknown>;
  media: SellerPropertyMediaItem[];
  documents: Record<string, SellerPropertyDocItem>;
  modificationHistory: PropertyModificationEntry[];
  analytics: {
    views: number;
    uniqueVisitors: number;
    shortlisted: number;
    comparisons: number;
    enquiries: number;
    visits: number;
    offers: number;
    bookings: number;
  };
  updatedAt: string;
}

export type EnquiryStatus =
  | 'New'
  | 'Contacted'
  | 'Follow-up Required'
  | 'Interested'
  | 'Not Interested'
  | 'Converted'
  | 'Closed';

export interface SellerEnquiryRecord {
  id: string;
  propertyId: string;
  propertyName: string;
  sellerEmail: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  message: string;
  status: EnquiryStatus;
  sellerReply?: string;
  followUpDate?: string;
  archived?: boolean;
  createdAt: string;
  updatedAt: string;
}

export type VisitStatus =
  | 'Pending'
  | 'Accepted'
  | 'Declined'
  | 'Rescheduled'
  | 'Completed'
  | 'Cancelled';

export interface SellerVisitRecord {
  id: string;
  propertyId: string;
  propertyName: string;
  sellerEmail: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  requestedDate: string;
  requestedTime: string;
  visitType: 'Physical' | 'Virtual';
  message?: string;
  status: VisitStatus;
  feedback?: string;
  createdAt: string;
  updatedAt: string;
}

export type NegotiationStatus =
  | 'Pending'
  | 'Accepted'
  | 'Rejected'
  | 'Countered'
  | 'Closed';

export interface SellerOfferRecord {
  id: string;
  propertyId: string;
  propertyName: string;
  sellerEmail: string;
  listedPrice: number;
  proposedPrice: number;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  message?: string;
  status: NegotiationStatus;
  counterPrice?: number;
  sellerMessage?: string;
  history: Array<{
    id: string;
    actor: string;
    action: string;
    amount?: number;
    note?: string;
    timestamp: string;
  }>;
  createdAt: string;
  updatedAt: string;
}

export type BookingStatus = 'Requested' | 'Confirmed' | 'Declined' | 'Cancelled';

export interface SellerBookingRecord {
  id: string;
  propertyId: string;
  propertyName: string;
  sellerEmail: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  bookingAmount: number;
  paymentStatus: 'Pending' | 'Paid' | 'Refunded';
  bookingStatus: BookingStatus;
  createdAt: string;
  updatedAt: string;
}

export interface SellerNotificationRecord {
  id: string;
  sellerEmail: string;
  title: string;
  message: string;
  type: 'property' | 'discount' | 'enquiry' | 'visit' | 'offer' | 'booking' | 'admin';
  read: boolean;
  createdAt: string;
}

export interface SellerProfilePreferences {
  sellerEmail: string;
  businessName?: string;
  altPhone?: string;
  bio?: string;
  location?: string;
  preferredContactMethods: string[];
  emailNotifications: boolean;
  inAppNotifications: boolean;
  visitingSlots: string[];
  profilePhotoUrl?: string;
  updatedAt: string;
}

const DATA_ROOT = getDataRoot();
const EXTRAS_FILE = path.join(DATA_ROOT, 'seller-property-extras.json');
const DISCOUNTS_FILE = path.join(DATA_ROOT, 'property-discounts.json');
const ENQUIRIES_FILE = path.join(DATA_ROOT, 'seller-enquiries.json');
const VISITS_FILE = path.join(DATA_ROOT, 'seller-visits.json');
const OFFERS_FILE = path.join(DATA_ROOT, 'seller-offers.json');
const BOOKINGS_FILE = path.join(DATA_ROOT, 'seller-bookings.json');
const NOTIFS_FILE = path.join(DATA_ROOT, 'seller-notifications.json');
const PREFS_FILE = path.join(DATA_ROOT, 'seller-preferences.json');

export const PROPERTY_MEDIA_ROOT = path.join(DATA_ROOT, 'media', 'properties');
export const PROPERTY_DOCS_ROOT = path.join(DATA_ROOT, 'documents', 'seller-properties');

function ensureDirs() {
  fs.mkdirSync(DATA_ROOT, { recursive: true });
  fs.mkdirSync(PROPERTY_MEDIA_ROOT, { recursive: true });
  fs.mkdirSync(PROPERTY_DOCS_ROOT, { recursive: true });
}

function readJson<T>(filePath: string, fallback: T): T {
  ensureDirs();
  if (!fs.existsSync(filePath)) return fallback;
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8')) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(filePath: string, data: T) {
  ensureDirs();
  const serialized = JSON.stringify(data, null, 2);
  const tmp = `${filePath}.${crypto.randomUUID()}.tmp`;
  fs.writeFileSync(tmp, serialized, 'utf8');
  fs.renameSync(tmp, filePath);
  if (path.dirname(filePath) === DATA_ROOT && filePath.endsWith('.json')) {
    syncJsonWriteToCloud(path.basename(filePath), serialized);
  }
}

// ---------------- PROPERTY EXTRAS & MEDIA ----------------

export function getPropertyExtrasMap(): Record<string, SellerPropertyExtras> {
  return readJson<Record<string, SellerPropertyExtras>>(EXTRAS_FILE, {});
}

export function getPropertyExtras(propertyId: string): SellerPropertyExtras | null {
  const map = getPropertyExtrasMap();
  return map[propertyId] ?? null;
}

export function upsertPropertyExtras(
  propertyId: string,
  sellerEmail: string,
  patch: Partial<SellerPropertyExtras>
): SellerPropertyExtras {
  const map = getPropertyExtrasMap();
  const existing = map[propertyId];
  const next: SellerPropertyExtras = {
    propertyId,
    sellerEmail: sellerEmail.trim().toLowerCase(),
    isDraft: patch.isDraft ?? existing?.isDraft ?? false,
    publishContactDetails: patch.publishContactDetails ?? existing?.publishContactDetails ?? true,
    commonInfo: { ...(existing?.commonInfo || {}), ...(patch.commonInfo || {}) },
    specs: { ...(existing?.specs || {}), ...(patch.specs || {}) },
    amenities: patch.amenities ?? existing?.amenities ?? [],
    pricing: { ...(existing?.pricing || {}), ...(patch.pricing || {}) },
    media: patch.media ?? existing?.media ?? [],
    documents: { ...(existing?.documents || {}), ...(patch.documents || {}) },
    modificationHistory: patch.modificationHistory ?? existing?.modificationHistory ?? [],
    analytics: patch.analytics ?? existing?.analytics ?? {
      views: 0,
      uniqueVisitors: 0,
      shortlisted: 0,
      comparisons: 0,
      enquiries: 0,
      visits: 0,
      offers: 0,
      bookings: 0,
    },
    updatedAt: new Date().toISOString(),
  };
  map[propertyId] = next;
  writeJson(EXTRAS_FILE, map);
  return next;
}

export async function savePropertyMediaFile(
  propertyId: string,
  file: File,
  kind: 'image' | 'video',
  categoryTag: string,
  order: number,
  isCover = false
): Promise<SellerPropertyMediaItem> {
  const dir = path.join(PROPERTY_MEDIA_ROOT, propertyId);
  fs.mkdirSync(dir, { recursive: true });
  const safeBase = path.basename(file.name).replace(/[^a-zA-Z0-9._-]/g, '_') || 'media';
  const filename = `${kind}-${Date.now()}-${crypto.randomUUID().slice(0, 6)}-${safeBase}`;
  fs.writeFileSync(path.join(dir, filename), Buffer.from(await file.arrayBuffer()));
  return {
    id: `med-${crypto.randomUUID().slice(0, 8)}`,
    kind,
    categoryTag,
    filename,
    originalName: file.name,
    mimeType: file.type,
    size: file.size,
    url: `/api/public/property-media/${encodeURIComponent(propertyId)}/${encodeURIComponent(filename)}`,
    isCover,
    order,
    uploadedAt: new Date().toISOString(),
  };
}

export async function savePropertyPrivateDoc(
  propertyId: string,
  key: string,
  label: string,
  file: File
): Promise<SellerPropertyDocItem> {
  const dir = path.join(PROPERTY_DOCS_ROOT, propertyId);
  fs.mkdirSync(dir, { recursive: true });
  const safeBase = path.basename(file.name).replace(/[^a-zA-Z0-9._-]/g, '_') || 'doc';
  const filename = `${key}-${Date.now()}-${safeBase}`;
  fs.writeFileSync(path.join(dir, filename), Buffer.from(await file.arrayBuffer()));
  return {
    key,
    label,
    filename,
    originalName: file.name,
    mimeType: file.type,
    size: file.size,
    uploadedAt: new Date().toISOString(),
  };
}

export function incrementPropertyAnalytics(
  propertyId: string,
  field: keyof SellerPropertyExtras['analytics']
) {
  const map = getPropertyExtrasMap();
  const existing = map[propertyId];
  if (!existing) return;
  existing.analytics[field] = (existing.analytics[field] || 0) + 1;
  map[propertyId] = existing;
  writeJson(EXTRAS_FILE, map);
}

// ---------------- DISCOUNTS & PRICE CRASH ----------------

function evaluateDiscountLifecycle(d: PropertyDiscountRecord, nowMs: number): PropertyDiscountRecord {
  if (!d.enabled || d.adminPaused || d.status === 'Cancelled' || d.status === 'Draft' || d.status === 'Paused') {
    return d;
  }
  const startMs = new Date(d.startDateTime).getTime();
  const endMs = new Date(d.endDateTime).getTime();
  if (Number.isFinite(endMs) && nowMs > endMs && d.status !== 'Expired') {
    return {
      ...d,
      status: 'Expired',
      updatedAt: new Date(nowMs).toISOString(),
      history: [
        {
          id: `dh-${crypto.randomUUID().slice(0, 8)}`,
          action: 'Auto-Expired',
          previousPrice: d.finalDiscountedPrice,
          newPrice: d.originalPrice,
          discountPercentage: 0,
          actor: 'System Scheduler',
          timestamp: new Date(nowMs).toISOString(),
          note: 'Offer duration ended; regular price restored.',
        },
        ...d.history,
      ],
    };
  }
  if (Number.isFinite(startMs) && Number.isFinite(endMs) && nowMs >= startMs && nowMs <= endMs && d.status === 'Scheduled') {
    return {
      ...d,
      status: 'Active',
      updatedAt: new Date(nowMs).toISOString(),
      history: [
        {
          id: `dh-${crypto.randomUUID().slice(0, 8)}`,
          action: 'Auto-Activated',
          previousPrice: d.originalPrice,
          newPrice: d.finalDiscountedPrice,
          discountPercentage: d.discountPercentage,
          actor: 'System Scheduler',
          timestamp: new Date(nowMs).toISOString(),
          note: 'Scheduled offer start time reached.',
        },
        ...d.history,
      ],
    };
  }
  return d;
}

export function listAllDiscounts(): PropertyDiscountRecord[] {
  const list = readJson<PropertyDiscountRecord[]>(DISCOUNTS_FILE, []);
  const nowMs = Date.now();
  let changed = false;
  const evaluated = list.map((d) => {
    const next = evaluateDiscountLifecycle(d, nowMs);
    if (next !== d) changed = true;
    return next;
  });
  if (changed) writeJson(DISCOUNTS_FILE, evaluated);
  return evaluated.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export function listActivePublicDiscounts(): PropertyDiscountRecord[] {
  return listAllDiscounts().filter(
    (d) => d.status === 'Active' && d.enabled && !d.adminPaused
  );
}

export function getActiveDiscountForProperty(propertyId: string): PropertyDiscountRecord | null {
  return (
    listActivePublicDiscounts().find((d) => d.propertyId === propertyId) ?? null
  );
}

export function createPropertyDiscount(input: {
  propertyId: string;
  propertyName: string;
  propertyType: 'plot' | 'villa';
  propertyLocation: string;
  propertyThumbnail?: string;
  sellerId: string;
  sellerName: string;
  sellerEmail: string;
  originalPrice: number;
  discountTitle: string;
  discountType: DiscountType;
  discountPercentage?: number;
  discountAmount?: number;
  finalDiscountedPrice?: number;
  offerDescription: string;
  startDateTime: string;
  endDateTime: string;
  termsAndConditions?: string;
  promotionalImage?: string;
  enabled: boolean;
  isDraft?: boolean;
}): PropertyDiscountRecord {
  const orig = Number(input.originalPrice);
  if (!Number.isFinite(orig) || orig <= 0) {
    throw new Error('Invalid original property price.');
  }

  let discAmount = 0;
  let discPct = 0;
  let finalPrice = orig;

  if (input.finalDiscountedPrice !== undefined && input.finalDiscountedPrice > 0) {
    finalPrice = Math.round(input.finalDiscountedPrice);
    discAmount = orig - finalPrice;
    discPct = Number(((discAmount / orig) * 100).toFixed(2));
  } else if (input.discountAmount !== undefined && input.discountAmount > 0) {
    discAmount = Math.round(input.discountAmount);
    finalPrice = orig - discAmount;
    discPct = Number(((discAmount / orig) * 100).toFixed(2));
  } else if (input.discountPercentage !== undefined && input.discountPercentage > 0) {
    discPct = Number(input.discountPercentage);
    discAmount = Math.round((orig * discPct) / 100);
    finalPrice = orig - discAmount;
  } else {
    throw new Error('Specify a valid discount percentage, fixed amount, or discounted price.');
  }

  if (finalPrice <= 0 || finalPrice >= orig) {
    throw new Error('Discounted price must be greater than 0 and lower than the original price.');
  }
  if (discAmount >= orig) {
    throw new Error('Discount cannot exceed or equal the original property price.');
  }

  const startMs = new Date(input.startDateTime).getTime();
  const endMs = new Date(input.endDateTime).getTime();
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) {
    throw new Error('Offer end date/time must be after the start date/time.');
  }

  const all = listAllDiscounts();
  const conflicting = all.find(
    (d) =>
      d.propertyId === input.propertyId &&
      (d.status === 'Active' || d.status === 'Scheduled') &&
      d.enabled &&
      !d.adminPaused
  );
  if (conflicting && !input.isDraft && input.enabled) {
    throw new Error(
      `Property already has an ${conflicting.status.toLowerCase()} offer (${conflicting.id}). Pause or cancel it first.`
    );
  }

  const nowMs = Date.now();
  const now = new Date(nowMs).toISOString();
  let status: DiscountStatus = 'Draft';
  if (!input.isDraft) {
    if (!input.enabled) {
      status = 'Paused';
    } else if (nowMs < startMs) {
      status = 'Scheduled';
    } else if (nowMs <= endMs) {
      status = 'Active';
    } else {
      status = 'Expired';
    }
  }

  const record: PropertyDiscountRecord = {
    id: `DSC-${crypto.randomUUID().slice(0, 6).toUpperCase()}`,
    propertyId: input.propertyId,
    propertyName: input.propertyName,
    propertyType: input.propertyType,
    propertyLocation: input.propertyLocation,
    propertyThumbnail: input.propertyThumbnail,
    sellerId: input.sellerId,
    sellerName: input.sellerName,
    sellerEmail: input.sellerEmail.trim().toLowerCase(),
    originalPrice: orig,
    discountTitle: input.discountTitle.trim(),
    discountType: input.discountType,
    discountPercentage: discPct,
    discountAmount: discAmount,
    finalDiscountedPrice: finalPrice,
    totalSavings: discAmount,
    offerDescription: input.offerDescription.trim(),
    startDateTime: input.startDateTime,
    endDateTime: input.endDateTime,
    termsAndConditions: input.termsAndConditions?.trim(),
    promotionalImage: input.promotionalImage,
    status,
    enabled: input.enabled,
    discountViewsCount: 0,
    discountEnquiriesCount: 0,
    history: [
      {
        id: `dh-${crypto.randomUUID().slice(0, 8)}`,
        action: `Created (${status})`,
        previousPrice: orig,
        newPrice: finalPrice,
        discountPercentage: discPct,
        actor: input.sellerName,
        timestamp: now,
        note: `${input.discountType}: ${input.discountTitle}`,
      },
    ],
    createdAt: now,
    updatedAt: now,
  };

  all.unshift(record);
  writeJson(DISCOUNTS_FILE, all);
  return record;
}

export function updatePropertyDiscount(
  id: string,
  patch: Partial<PropertyDiscountRecord>,
  actorName: string,
  actionLabel = 'Updated'
): PropertyDiscountRecord | null {
  const all = listAllDiscounts();
  const idx = all.findIndex((d) => d.id === id);
  if (idx < 0) return null;

  const existing = all[idx];
  const now = new Date().toISOString();
  const next: PropertyDiscountRecord = {
    ...existing,
    ...patch,
    updatedAt: now,
    history: [
      {
        id: `dh-${crypto.randomUUID().slice(0, 8)}`,
        action: actionLabel,
        previousPrice: existing.finalDiscountedPrice,
        newPrice: patch.finalDiscountedPrice ?? existing.finalDiscountedPrice,
        discountPercentage: patch.discountPercentage ?? existing.discountPercentage,
        actor: actorName,
        timestamp: now,
        note: patch.adminRemarks,
      },
      ...existing.history,
    ],
  };

  all[idx] = next;
  writeJson(DISCOUNTS_FILE, all);
  return next;
}

export function deletePropertyDiscount(id: string): boolean {
  const all = listAllDiscounts();
  const next = all.filter((d) => d.id !== id);
  if (next.length === all.length) return false;
  writeJson(DISCOUNTS_FILE, next);
  return true;
}

// ---------------- ENQUIRIES, VISITS, OFFERS, BOOKINGS, NOTIFICATIONS ----------------

export function listSellerEnquiries(sellerEmail?: string): SellerEnquiryRecord[] {
  const list = readJson<SellerEnquiryRecord[]>(ENQUIRIES_FILE, []);
  if (!sellerEmail) return list;
  const norm = sellerEmail.trim().toLowerCase();
  return list.filter((e) => e.sellerEmail.trim().toLowerCase() === norm);
}

export function createSellerEnquiry(input: Omit<SellerEnquiryRecord, 'id' | 'status' | 'createdAt' | 'updatedAt'>): SellerEnquiryRecord {
  const list = readJson<SellerEnquiryRecord[]>(ENQUIRIES_FILE, []);
  const now = new Date().toISOString();
  const rec: SellerEnquiryRecord = {
    ...input,
    id: `ENQ-${crypto.randomUUID().slice(0, 6).toUpperCase()}`,
    status: 'New',
    createdAt: now,
    updatedAt: now,
  };
  list.unshift(rec);
  writeJson(ENQUIRIES_FILE, list);
  incrementPropertyAnalytics(input.propertyId, 'enquiries');
  createSellerNotification({
    sellerEmail: input.sellerEmail,
    title: 'New Property Enquiry',
    message: `${input.customerName} enquired about ${input.propertyName}.`,
    type: 'enquiry',
  });
  return rec;
}

export function updateSellerEnquiry(id: string, patch: Partial<SellerEnquiryRecord>): SellerEnquiryRecord | null {
  const list = readJson<SellerEnquiryRecord[]>(ENQUIRIES_FILE, []);
  const idx = list.findIndex((e) => e.id === id);
  if (idx < 0) return null;
  list[idx] = { ...list[idx], ...patch, updatedAt: new Date().toISOString() };
  writeJson(ENQUIRIES_FILE, list);
  return list[idx];
}

export function listSellerVisits(sellerEmail?: string): SellerVisitRecord[] {
  const list = readJson<SellerVisitRecord[]>(VISITS_FILE, []);
  if (!sellerEmail) return list;
  const norm = sellerEmail.trim().toLowerCase();
  return list.filter((v) => v.sellerEmail.trim().toLowerCase() === norm);
}

export function createSellerVisit(input: Omit<SellerVisitRecord, 'id' | 'status' | 'createdAt' | 'updatedAt'>): SellerVisitRecord {
  const list = readJson<SellerVisitRecord[]>(VISITS_FILE, []);
  const now = new Date().toISOString();
  const rec: SellerVisitRecord = {
    ...input,
    id: `VST-${crypto.randomUUID().slice(0, 6).toUpperCase()}`,
    status: 'Pending',
    createdAt: now,
    updatedAt: now,
  };
  list.unshift(rec);
  writeJson(VISITS_FILE, list);
  incrementPropertyAnalytics(input.propertyId, 'visits');
  createSellerNotification({
    sellerEmail: input.sellerEmail,
    title: 'New Property Visit Request',
    message: `${input.customerName} requested a ${input.visitType} visit for ${input.propertyName} on ${input.requestedDate}.`,
    type: 'visit',
  });
  return rec;
}

export function updateSellerVisit(id: string, patch: Partial<SellerVisitRecord>): SellerVisitRecord | null {
  const list = readJson<SellerVisitRecord[]>(VISITS_FILE, []);
  const idx = list.findIndex((v) => v.id === id);
  if (idx < 0) return null;
  list[idx] = { ...list[idx], ...patch, updatedAt: new Date().toISOString() };
  writeJson(VISITS_FILE, list);
  return list[idx];
}

export function listSellerOffers(sellerEmail?: string): SellerOfferRecord[] {
  const list = readJson<SellerOfferRecord[]>(OFFERS_FILE, []);
  if (!sellerEmail) return list;
  const norm = sellerEmail.trim().toLowerCase();
  return list.filter((o) => o.sellerEmail.trim().toLowerCase() === norm);
}

export function createSellerOffer(input: Omit<SellerOfferRecord, 'id' | 'status' | 'history' | 'createdAt' | 'updatedAt'>): SellerOfferRecord {
  const list = readJson<SellerOfferRecord[]>(OFFERS_FILE, []);
  const now = new Date().toISOString();
  const rec: SellerOfferRecord = {
    ...input,
    id: `OFR-${crypto.randomUUID().slice(0, 6).toUpperCase()}`,
    status: 'Pending',
    history: [
      {
        id: `oh-${crypto.randomUUID().slice(0, 8)}`,
        actor: input.customerName,
        action: 'Offer Submitted',
        amount: input.proposedPrice,
        note: input.message,
        timestamp: now,
      },
    ],
    createdAt: now,
    updatedAt: now,
  };
  list.unshift(rec);
  writeJson(OFFERS_FILE, list);
  incrementPropertyAnalytics(input.propertyId, 'offers');
  createSellerNotification({
    sellerEmail: input.sellerEmail,
    title: 'New Price Offer Received',
    message: `${input.customerName} offered ₹${input.proposedPrice.toLocaleString('en-IN')} for ${input.propertyName}.`,
    type: 'offer',
  });
  return rec;
}

export function updateSellerOffer(
  id: string,
  patch: Partial<SellerOfferRecord>,
  actorName: string,
  actionLabel: string
): SellerOfferRecord | null {
  const list = readJson<SellerOfferRecord[]>(OFFERS_FILE, []);
  const idx = list.findIndex((o) => o.id === id);
  if (idx < 0) return null;
  const existing = list[idx];
  const now = new Date().toISOString();
  list[idx] = {
    ...existing,
    ...patch,
    updatedAt: now,
    history: [
      {
        id: `oh-${crypto.randomUUID().slice(0, 8)}`,
        actor: actorName,
        action: actionLabel,
        amount: patch.counterPrice ?? existing.proposedPrice,
        note: patch.sellerMessage,
        timestamp: now,
      },
      ...existing.history,
    ],
  };
  writeJson(OFFERS_FILE, list);
  return list[idx];
}

export function listSellerBookings(sellerEmail?: string): SellerBookingRecord[] {
  const list = readJson<SellerBookingRecord[]>(BOOKINGS_FILE, []);
  if (!sellerEmail) return list;
  const norm = sellerEmail.trim().toLowerCase();
  return list.filter((b) => b.sellerEmail.trim().toLowerCase() === norm);
}

export function createSellerBooking(input: Omit<SellerBookingRecord, 'id' | 'paymentStatus' | 'bookingStatus' | 'createdAt' | 'updatedAt'>): SellerBookingRecord {
  const list = readJson<SellerBookingRecord[]>(BOOKINGS_FILE, []);
  const conflicting = list.find(
    (b) => b.propertyId === input.propertyId && b.bookingStatus === 'Confirmed'
  );
  if (conflicting) {
    throw new Error('This property already has a confirmed booking.');
  }
  const now = new Date().toISOString();
  const rec: SellerBookingRecord = {
    ...input,
    id: `BKG-${crypto.randomUUID().slice(0, 6).toUpperCase()}`,
    paymentStatus: 'Pending',
    bookingStatus: 'Requested',
    createdAt: now,
    updatedAt: now,
  };
  list.unshift(rec);
  writeJson(BOOKINGS_FILE, list);
  incrementPropertyAnalytics(input.propertyId, 'bookings');
  createSellerNotification({
    sellerEmail: input.sellerEmail,
    title: 'New Booking Request',
    message: `${input.customerName} submitted a booking request for ${input.propertyName}.`,
    type: 'booking',
  });
  return rec;
}

export function updateSellerBooking(id: string, patch: Partial<SellerBookingRecord>): SellerBookingRecord | null {
  const list = readJson<SellerBookingRecord[]>(BOOKINGS_FILE, []);
  const idx = list.findIndex((b) => b.id === id);
  if (idx < 0) return null;
  if (patch.bookingStatus === 'Confirmed') {
    const conflict = list.find(
      (b) => b.id !== id && b.propertyId === list[idx].propertyId && b.bookingStatus === 'Confirmed'
    );
    if (conflict) {
      throw new Error('Cannot confirm booking: property already has another confirmed booking.');
    }
  }
  list[idx] = { ...list[idx], ...patch, updatedAt: new Date().toISOString() };
  writeJson(BOOKINGS_FILE, list);
  return list[idx];
}

export function createSellerNotification(input: {
  sellerEmail: string;
  title: string;
  message: string;
  type: SellerNotificationRecord['type'];
}): SellerNotificationRecord {
  const list = readJson<SellerNotificationRecord[]>(NOTIFS_FILE, []);
  const rec: SellerNotificationRecord = {
    id: `snotif-${crypto.randomUUID().slice(0, 8)}`,
    sellerEmail: input.sellerEmail.trim().toLowerCase(),
    title: input.title,
    message: input.message,
    type: input.type,
    read: false,
    createdAt: new Date().toISOString(),
  };
  list.unshift(rec);
  writeJson(NOTIFS_FILE, list.slice(0, 500));
  return rec;
}

export function listSellerNotifications(sellerEmail: string): SellerNotificationRecord[] {
  const norm = sellerEmail.trim().toLowerCase();
  return readJson<SellerNotificationRecord[]>(NOTIFS_FILE, []).filter(
    (n) => n.sellerEmail.trim().toLowerCase() === norm
  );
}

export function markAllSellerNotificationsRead(sellerEmail: string) {
  const norm = sellerEmail.trim().toLowerCase();
  const list = readJson<SellerNotificationRecord[]>(NOTIFS_FILE, []);
  let changed = false;
  for (let i = 0; i < list.length; i++) {
    if (list[i].sellerEmail.trim().toLowerCase() === norm && !list[i].read) {
      list[i] = { ...list[i], read: true };
      changed = true;
    }
  }
  if (changed) writeJson(NOTIFS_FILE, list);
}

export function getSellerPreferences(sellerEmail: string): SellerProfilePreferences {
  const norm = sellerEmail.trim().toLowerCase();
  const map = readJson<Record<string, SellerProfilePreferences>>(PREFS_FILE, {});
  return (
    map[norm] ?? {
      sellerEmail: norm,
      preferredContactMethods: ['Phone', 'Email'],
      emailNotifications: true,
      inAppNotifications: true,
      visitingSlots: ['10:00 AM - 12:00 PM', '03:00 PM - 06:00 PM'],
      updatedAt: new Date().toISOString(),
    }
  );
}

export function saveSellerPreferences(
  sellerEmail: string,
  patch: Partial<SellerProfilePreferences>
): SellerProfilePreferences {
  const norm = sellerEmail.trim().toLowerCase();
  const map = readJson<Record<string, SellerProfilePreferences>>(PREFS_FILE, {});
  const current = getSellerPreferences(norm);
  const next: SellerProfilePreferences = {
    ...current,
    ...patch,
    sellerEmail: norm,
    updatedAt: new Date().toISOString(),
  };
  map[norm] = next;
  writeJson(PREFS_FILE, map);
  return next;
}
