import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { syncJsonWriteToCloud } from './cloud-store';
import { getDataRoot } from './data-dir';

export type SellerDocKey = 'aadhaar' | 'pan' | 'buildingPermit' | 'encumbrance';
export type SellerRegistrationStatus =
  | 'Pending'
  | 'Under Review'
  | 'Accepted'
  | 'Declined'
  | 'Additional Documents Required';

export type SellerDocReviewStatus =
  | 'Pending'
  | 'Reviewed'
  | 'Verified'
  | 'Invalid'
  | 'Replacement Requested';

export interface SellerDocumentReviewMeta {
  status: SellerDocReviewStatus;
  notes?: string;
  reviewedBy?: string;
  reviewedAt?: string;
}

export interface SellerApprovalHistoryItem {
  id: string;
  adminName: string;
  adminEmail: string;
  decision: string;
  remarks: string;
  timestamp: string;
}

export const SELLER_DOC_LABELS: Record<SellerDocKey, string> = {
  aadhaar: 'Aadhaar Card',
  pan: 'PAN Card',
  buildingPermit: 'Building Permit Document',
  encumbrance: 'Statement of Encumbrance on Property',
};

export interface StoredSellerDocument {
  key: SellerDocKey;
  label: string;
  originalName: string;
  storedFilename: string;
  mimeType: string;
  size: number;
}

export interface EmailNotificationMeta {
  status: 'sent' | 'logged-local-outbox' | 'failed';
  provider: string;
  subject: string;
  sentAt: string;
  error?: string;
  messageId?: string;
  deliveryState?: 'Pending' | 'Accepted by provider' | 'Failed' | 'Retry Scheduled';
  retryCount?: number;
  logId?: string;
}

export interface SellerRegistrationRecord {
  id: string;
  name: string;
  username?: string;
  phone: string;
  email: string;
  passwordHash: string;
  location: string;
  documents: Record<SellerDocKey, StoredSellerDocument>;
  status: SellerRegistrationStatus;
  accountStatus?: 'Active' | 'Inactive' | 'Deactivated' | 'Suspended' | 'Blocked' | 'Archived';
  statusReason?: string;
  requestedCorrections?: string;
  lastLoginAt?: string;
  rating?: number;
  documentReviews?: Partial<Record<SellerDocKey, SellerDocumentReviewMeta>>;
  approvalHistory?: SellerApprovalHistoryItem[];
  createdAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
  emailNotification?: EmailNotificationMeta;
}

export interface AdminSellerRegistrationDTO {
  id: string;
  name: string;
  username?: string;
  phone: string;
  email: string;
  location: string;
  status: SellerRegistrationStatus;
  accountStatus: 'Active' | 'Inactive' | 'Deactivated' | 'Suspended' | 'Blocked' | 'Archived';
  statusReason?: string;
  requestedCorrections?: string;
  lastLoginAt?: string;
  rating?: number;
  documentReviews?: Partial<Record<SellerDocKey, SellerDocumentReviewMeta>>;
  approvalHistory: SellerApprovalHistoryItem[];
  createdAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
  emailNotification?: EmailNotificationMeta;
  documents: Record<
    SellerDocKey,
    {
      key: SellerDocKey;
      label: string;
      originalName: string;
      mimeType: string;
      size: number;
      viewUrl: string;
    }
  >;
}

function getStoreFile(): string {
  return path.join(getDataRoot(), 'seller-registrations.json');
}

function getDocsRoot(): string {
  return path.join(getDataRoot(), 'documents');
}

const DATA_ROOT = getDataRoot();
const DOCS_ROOT = path.join(DATA_ROOT, 'documents');

function ensureDirs() {
  fs.mkdirSync(getDataRoot(), { recursive: true });
  fs.mkdirSync(getDocsRoot(), { recursive: true });
}

function readAllRaw(): SellerRegistrationRecord[] {
  ensureDirs();
  const storeFile = getStoreFile();
  if (!fs.existsSync(storeFile)) return [];
  try {
    const raw = fs.readFileSync(storeFile, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SellerRegistrationRecord[]) : [];
  } catch {
    return [];
  }
}

function writeAllRaw(records: SellerRegistrationRecord[]) {
  ensureDirs();
  const storeFile = getStoreFile();
  const serialized = JSON.stringify(records, null, 2);
  const tmpFile = `${storeFile}.${crypto.randomUUID()}.tmp`;
  fs.writeFileSync(tmpFile, serialized, 'utf8');
  fs.renameSync(tmpFile, storeFile);
  syncJsonWriteToCloud('seller-registrations.json', serialized);
}

export function toAdminRegistrationDTO(
  record: SellerRegistrationRecord
): AdminSellerRegistrationDTO {
  const docs = {} as AdminSellerRegistrationDTO['documents'];
  (Object.keys(SELLER_DOC_LABELS) as SellerDocKey[]).forEach((key) => {
    const doc = record.documents[key];
    docs[key] = {
      key,
      label: doc.label,
      originalName: doc.originalName,
      mimeType: doc.mimeType,
      size: doc.size,
      viewUrl: `/api/admin/documents/${encodeURIComponent(record.id)}/${key}`,
    };
  });

  return {
    id: record.id,
    name: record.name,
    username: record.username,
    phone: record.phone,
    email: record.email,
    location: record.location,
    status: record.status,
    accountStatus:
      record.accountStatus ?? (record.status === 'Accepted' ? 'Active' : 'Inactive'),
    statusReason: record.statusReason,
    requestedCorrections: record.requestedCorrections,
    lastLoginAt: record.lastLoginAt,
    rating: record.rating ?? 4.6,
    documentReviews: record.documentReviews ?? {},
    approvalHistory: record.approvalHistory ?? [],
    createdAt: record.createdAt,
    reviewedAt: record.reviewedAt,
    reviewedBy: record.reviewedBy,
    emailNotification: record.emailNotification,
    documents: docs,
  };
}

export function listSellerRegistrations(): AdminSellerRegistrationDTO[] {
  return readAllRaw()
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
    .map(toAdminRegistrationDTO);
}

export function findSellerByEmail(email: string): SellerRegistrationRecord | undefined {
  const normalized = email.trim().toLowerCase();
  return readAllRaw().find((r) => r.email.toLowerCase() === normalized);
}

export function findSellerByEmailOrUsername(identifier: string): SellerRegistrationRecord | undefined {
  const normalized = identifier.trim().toLowerCase();
  if (!normalized) return undefined;
  return readAllRaw().find(
    (r) =>
      r.email.trim().toLowerCase() === normalized ||
      (r.username ? r.username.trim().toLowerCase() === normalized : false)
  );
}

export function findSellerById(id: string): SellerRegistrationRecord | undefined {
  return readAllRaw().find((r) => r.id === id);
}

export async function createSellerRegistration(input: {
  name: string;
  username?: string;
  phone: string;
  email: string;
  passwordHash: string;
  location: string;
  files: Record<SellerDocKey, File>;
}): Promise<AdminSellerRegistrationDTO> {
  const records = readAllRaw();
  const normalizedEmail = input.email.trim().toLowerCase();
  const existing = records.find((r) => r.email.toLowerCase() === normalizedEmail);
  if (existing) {
    if (existing.status === 'Pending') {
      throw new Error('A registration request with this email is already pending admin review.');
    }
    if (existing.status === 'Accepted') {
      throw new Error('A seller account with this email is already active. Please sign in.');
    }
    throw new Error('A registration request with this email already exists.');
  }

  const id = crypto.randomUUID();
  const sellerDocDir = path.join(DOCS_ROOT, id);
  fs.mkdirSync(sellerDocDir, { recursive: true });

  const documents = {} as Record<SellerDocKey, StoredSellerDocument>;
  const extFromMime: Record<string, string> = {
    'application/pdf': 'pdf',
    'image/png': 'png',
    'image/jpeg': 'jpg',
  };

  for (const key of Object.keys(SELLER_DOC_LABELS) as SellerDocKey[]) {
    const file = input.files[key];
    const ext = extFromMime[file.type] || 'bin';
    const storedFilename = `${key}-${crypto.randomUUID()}.${ext}`;
    const dest = path.join(sellerDocDir, storedFilename);
    const buffer = Buffer.from(await file.arrayBuffer());
    fs.writeFileSync(dest, buffer);

    documents[key] = {
      key,
      label: SELLER_DOC_LABELS[key],
      originalName: file.name.replace(/[^\w.\-() ]+/g, '_').slice(0, 120),
      storedFilename,
      mimeType: file.type,
      size: file.size,
    };
  }

  const record: SellerRegistrationRecord = {
    id,
    name: input.name.trim(),
    username: input.username?.trim() || undefined,
    phone: input.phone.trim(),
    email: normalizedEmail,
    passwordHash: input.passwordHash,
    location: input.location.trim(),
    documents,
    status: 'Pending',
    createdAt: new Date().toISOString(),
  };

  records.unshift(record);
  writeAllRaw(records);
  return toAdminRegistrationDTO(record);
}

export function reviewSellerRegistration(
  id: string,
  decision: SellerRegistrationStatus,
  reviewedBy: string,
  emailNotification?: EmailNotificationMeta,
  options?: {
    adminName?: string;
    remarks?: string;
    requestedCorrections?: string;
    allowReReview?: boolean;
  }
): AdminSellerRegistrationDTO {
  const records = readAllRaw();
  const idx = records.findIndex((r) => r.id === id);
  if (idx === -1) {
    throw new Error('Seller registration request not found.');
  }
  const current = records[idx];
  if (
    !options?.allowReReview &&
    current.status !== 'Pending' &&
    current.status !== 'Under Review' &&
    current.status !== 'Additional Documents Required'
  ) {
    throw new Error(`Registration request has already been ${current.status.toLowerCase()}.`);
  }

  const now = new Date().toISOString();
  const historyEntry: SellerApprovalHistoryItem = {
    id: crypto.randomUUID(),
    adminName: options?.adminName || 'RealHouz Admin',
    adminEmail: reviewedBy,
    decision,
    remarks:
      options?.remarks ||
      options?.requestedCorrections ||
      (decision === 'Accepted' ? 'Approved after identity & document verification' : decision),
    timestamp: now,
  };

  const nextAccountStatus =
    decision === 'Accepted'
      ? 'Active'
      : decision === 'Declined'
        ? 'Inactive'
        : current.accountStatus ?? 'Inactive';

  const updated: SellerRegistrationRecord = {
    ...current,
    status: decision,
    accountStatus: nextAccountStatus,
    statusReason: options?.remarks ?? current.statusReason,
    requestedCorrections:
      decision === 'Additional Documents Required'
        ? options?.requestedCorrections || options?.remarks || 'Please re-upload clearer verification documents.'
        : undefined,
    reviewedAt: now,
    reviewedBy,
    ...(emailNotification ? { emailNotification } : {}),
    approvalHistory: [historyEntry, ...(current.approvalHistory ?? [])],
  };
  records[idx] = updated;
  writeAllRaw(records);
  return toAdminRegistrationDTO(updated);
}

export function updateSellerAccountByAdmin(
  id: string,
  patch: {
    name?: string;
    phone?: string;
    location?: string;
    status?: SellerRegistrationStatus;
    accountStatus?: SellerRegistrationRecord['accountStatus'];
    statusReason?: string;
    requestedCorrections?: string;
    adminName?: string;
    adminEmail?: string;
    historyNote?: string;
  }
): AdminSellerRegistrationDTO | null {
  const records = readAllRaw();
  const idx = records.findIndex((r) => r.id === id);
  if (idx < 0) return null;
  const cur = records[idx];
  const now = new Date().toISOString();
  const nextHistory = patch.historyNote
    ? [
        {
          id: crypto.randomUUID(),
          adminName: patch.adminName || 'RealHouz Admin',
          adminEmail: patch.adminEmail || 'admin@realhouz.in',
          decision: patch.accountStatus || patch.status || 'Updated',
          remarks: patch.historyNote,
          timestamp: now,
        },
        ...(cur.approvalHistory ?? []),
      ]
    : cur.approvalHistory ?? [];

  records[idx] = {
    ...cur,
    ...(patch.name !== undefined ? { name: patch.name.trim() } : {}),
    ...(patch.phone !== undefined ? { phone: patch.phone.trim() } : {}),
    ...(patch.location !== undefined ? { location: patch.location.trim() } : {}),
    ...(patch.status !== undefined ? { status: patch.status } : {}),
    ...(patch.accountStatus !== undefined ? { accountStatus: patch.accountStatus } : {}),
    ...(patch.statusReason !== undefined ? { statusReason: patch.statusReason } : {}),
    ...(patch.requestedCorrections !== undefined
      ? { requestedCorrections: patch.requestedCorrections }
      : {}),
    approvalHistory: nextHistory,
  };
  writeAllRaw(records);
  return toAdminRegistrationDTO(records[idx]);
}

export function updateSellerDocVerification(
  sellerId: string,
  docKey: SellerDocKey,
  meta: SellerDocumentReviewMeta
): AdminSellerRegistrationDTO | null {
  const records = readAllRaw();
  const idx = records.findIndex((r) => r.id === sellerId);
  if (idx < 0) return null;
  const cur = records[idx];
  records[idx] = {
    ...cur,
    documentReviews: {
      ...(cur.documentReviews ?? {}),
      [docKey]: meta,
    },
  };
  writeAllRaw(records);
  return toAdminRegistrationDTO(records[idx]);
}

export function recordSellerLogin(email: string): void {
  const normalized = email.trim().toLowerCase();
  const records = readAllRaw();
  const idx = records.findIndex((r) => r.email.trim().toLowerCase() === normalized);
  if (idx < 0) return;
  records[idx] = {
    ...records[idx],
    lastLoginAt: new Date().toISOString(),
  };
  writeAllRaw(records);
}

export function readSellerDocument(
  id: string,
  docKey: SellerDocKey
): { buffer: Buffer; mimeType: string; originalName: string } | null {
  const record = findSellerById(id);
  if (!record) return null;
  const meta = record.documents[docKey];
  if (!meta) return null;

  const expectedDir = path.resolve(DOCS_ROOT, record.id);
  const filePath = path.resolve(expectedDir, meta.storedFilename);
  if (!filePath.startsWith(expectedDir + path.sep)) return null;
  if (!fs.existsSync(filePath)) return null;

  return {
    buffer: fs.readFileSync(filePath),
    mimeType: meta.mimeType,
    originalName: meta.originalName,
  };
}

export function updateSellerPassword(
  email: string,
  newPasswordHash: string
): SellerRegistrationRecord | null {
  const normalized = email.trim().toLowerCase();
  const records = readAllRaw();
  const idx = records.findIndex((r) => r.email.trim().toLowerCase() === normalized);
  if (idx < 0) return null;

  records[idx] = {
    ...records[idx],
    passwordHash: newPasswordHash,
  };
  writeAllRaw(records);
  return records[idx];
}
