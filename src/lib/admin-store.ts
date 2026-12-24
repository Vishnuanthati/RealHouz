import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  bumpSessionVersion,
  getAdminAccountInfo,
  getSessionUser,
  hashPassword,
  updateAdminPassword,
  verifyAdminCredentials,
  verifyPassword,
} from './auth-server';
import { listings } from './data';
import {
  DISCOVERY_EXTRA_URBAN_LISTINGS,
  SAMPLE_DISCOVER_PLOTS,
  SAMPLE_DISCOVER_VILLAS,
} from './discover-samples';
import {
  getDefaultBuilders,
  getDefaultCmsSections,
  getDefaultEmailTemplates,
  getDefaultLabourCategories,
  getDefaultMaterialsCatalog,
  getDefaultPlatformSettings,
} from './admin-defaults';
import {
  ADMIN_ROLE_LABELS,
  hasAdminPermission,
  resolveAdminPermissions,
} from './admin-rbac';
import {
  generateTotpSecret,
  inspectDocumentBuffer,
  verifyTotpCode,
} from './admin-totp';
import {
  CONSTRUCTION_STAGES_14,
  type AdminAccountDTO,
  type AdminAccountRecord,
  type AdminActivityLogRecord,
  type AdminLoginHistoryRecord,
  type AdminPermission,
  type AdminPropertyRecord,
  type AdminRoleType,
  type AdminSellerDTO,
  type AdminUserDTO,
  type AiFeatureId,
  type AiUsageLogRecord,
  type BackupRecord,
  type BookingTransactionRecord,
  type BuilderRecord,
  type ConstructionMaterialRecord,
  type ConstructionStage14,
  type ConstructionStageProgress,
  type EmailTemplateRecord,
  type ExtendedPropertyCategory,
  type FraudAlertRecord,
  type LabourCategoryRecord,
  type ManagedProjectRecord,
  type PlatformNotificationRecord,
  type PlatformReviewRecord,
  type PlatformSettingsState,
  type PropertyVisitRecord,
  type SupportTicketRecord,
  type VerificationDocumentRecord,
  type WebsiteCmsSectionRecord,
} from './admin-types';
import { getComparisonState, listStudioProjects } from './project-store';
import {
  findSellerById,
  listSellerRegistrations,
  readSellerDocument,
  SELLER_DOC_LABELS,
  type SellerDocKey,
  updateSellerAccountByAdmin,
} from './seller-store';
import { listAllLocalUsersSafe } from './user-store';
import { hydrateSharedFiles, syncJsonWriteToCloud } from './cloud-store';
import { getDataRoot, isSyntheticTestUser } from './data-dir';
import { listAllSupabaseUsers } from './supabase-admin';

const DATA_ROOT = getDataRoot();
const BACKUPS_DIR = path.join(DATA_ROOT, 'backups');

const FILES = {
  admins: path.join(DATA_ROOT, 'admin-accounts.json'),
  loginHistory: path.join(DATA_ROOT, 'admin-login-history.json'),
  properties: path.join(DATA_ROOT, 'admin-properties.json'),
  propertyOverrides: path.join(DATA_ROOT, 'admin-property-overrides.json'),
  documents: path.join(DATA_ROOT, 'admin-documents-meta.json'),
  projects: path.join(DATA_ROOT, 'admin-managed-projects.json'),
  builders: path.join(DATA_ROOT, 'admin-builders.json'),
  materials: path.join(DATA_ROOT, 'admin-materials.json'),
  labour: path.join(DATA_ROOT, 'admin-labour.json'),
  visits: path.join(DATA_ROOT, 'admin-visits.json'),
  bookings: path.join(DATA_ROOT, 'admin-bookings.json'),
  aiLogs: path.join(DATA_ROOT, 'admin-ai-logs.json'),
  reviews: path.join(DATA_ROOT, 'admin-reviews.json'),
  tickets: path.join(DATA_ROOT, 'admin-support-tickets.json'),
  notifications: path.join(DATA_ROOT, 'admin-notifications.json'),
  emailTemplates: path.join(DATA_ROOT, 'admin-email-templates.json'),
  cms: path.join(DATA_ROOT, 'admin-cms-sections.json'),
  fraud: path.join(DATA_ROOT, 'admin-fraud-alerts.json'),
  auditLogs: path.join(DATA_ROOT, 'admin-activity-logs.json'),
  settings: path.join(DATA_ROOT, 'admin-platform-settings.json'),
  backups: path.join(DATA_ROOT, 'admin-backups.json'),
  searchMetrics: path.join(DATA_ROOT, 'admin-search-metrics.json'),
};

function ensureDirs() {
  fs.mkdirSync(DATA_ROOT, { recursive: true });
  fs.mkdirSync(BACKUPS_DIR, { recursive: true });
}

function readJson<T>(filePath: string, fallbackFactory: () => T, persistIfMissing = false): T {
  ensureDirs();
  if (!fs.existsSync(filePath)) {
    const initial = fallbackFactory();
    if (persistIfMissing) {
      writeJson(filePath, initial);
    }
    return initial;
  }
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf8')) as T;
  } catch {
    return fallbackFactory();
  }
}

function writeJson(filePath: string, data: unknown) {
  ensureDirs();
  const serialized = JSON.stringify(data, null, 2);
  const tmp = `${filePath}.${crypto.randomUUID()}.tmp`;
  fs.writeFileSync(tmp, serialized, 'utf8');
  fs.renameSync(tmp, filePath);
  if (path.dirname(filePath) === DATA_ROOT && filePath.endsWith('.json')) {
    syncJsonWriteToCloud(path.basename(filePath), serialized);
  }
}

// ============================================================================
// 1. PLATFORM SETTINGS
// ============================================================================
export function getPlatformSettings(): PlatformSettingsState {
  const defaults = getDefaultPlatformSettings();
  const stored = readJson<Partial<PlatformSettingsState>>(FILES.settings, () => defaults, true);
  return {
    general: { ...defaults.general, ...(stored.general ?? {}) },
    property: { ...defaults.property, ...(stored.property ?? {}) },
    studio: { ...defaults.studio, ...(stored.studio ?? {}) },
    ai: { ...defaults.ai, ...(stored.ai ?? {}) },
    notifications: { ...defaults.notifications, ...(stored.notifications ?? {}) },
    security: { ...defaults.security, ...(stored.security ?? {}) },
    dataRetention: { ...defaults.dataRetention, ...(stored.dataRetention ?? {}) },
  };
}

export function savePlatformSettings(
  next: Partial<PlatformSettingsState>,
  actor: AdminAccountDTO,
  reason = 'Platform configuration update'
): PlatformSettingsState {
  const current = getPlatformSettings();
  const merged: PlatformSettingsState = {
    general: { ...current.general, ...(next.general ?? {}) },
    property: { ...current.property, ...(next.property ?? {}) },
    studio: { ...current.studio, ...(next.studio ?? {}) },
    ai: { ...current.ai, ...(next.ai ?? {}) },
    notifications: { ...current.notifications, ...(next.notifications ?? {}) },
    security: { ...current.security, ...(next.security ?? {}) },
    dataRetention: { ...current.dataRetention, ...(next.dataRetention ?? {}) },
  };
  writeJson(FILES.settings, merged);
  appendAdminActivityLog({
    admin: actor,
    action: 'Updated Platform Settings',
    module: 'Settings',
    targetType: 'settings',
    targetId: 'platform_settings',
    targetLabel: Object.keys(next).join(', ') || 'Platform Settings',
    previousValue: Object.keys(next).reduce((acc, k) => ({ ...acc, [k]: (current as any)[k] }), {}),
    updatedValue: next,
    reason,
  });
  return merged;
}

// ============================================================================
// 2. IMMUTABLE APPEND-ONLY ADMIN ACTIVITY AUDIT LOGS
// ============================================================================
function sanitizeAuditPayload(val: unknown): unknown {
  if (!val || typeof val !== 'object') return val;
  const clone = JSON.parse(JSON.stringify(val));
  const redactKeys = ['password', 'passwordHash', 'token', 'secret', 'twoFactorSecret', 'apiKey', 'googleSub'];
  function scrub(obj: any) {
    if (!obj || typeof obj !== 'object') return;
    for (const key of Object.keys(obj)) {
      if (redactKeys.some((rk) => key.toLowerCase().includes(rk.toLowerCase()))) {
        obj[key] = '[REDACTED]';
      } else if (typeof obj[key] === 'object') {
        scrub(obj[key]);
      }
    }
  }
  scrub(clone);
  return clone;
}

export function listAdminActivityLogs(): AdminActivityLogRecord[] {
  return readJson<AdminActivityLogRecord[]>(FILES.auditLogs, () => []);
}

export function appendAdminActivityLog(params: {
  admin: Pick<AdminAccountDTO, 'id' | 'fullName' | 'roleLabel'>;
  action: string;
  module: string;
  targetType: string;
  targetId: string;
  targetLabel: string;
  previousValue?: unknown;
  updatedValue?: unknown;
  reason?: string;
  status?: 'Success' | 'Denied' | 'Failed';
  requestId?: string;
}): AdminActivityLogRecord {
  const logs = listAdminActivityLogs();
  const entry: AdminActivityLogRecord = {
    id: `ACT-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
    adminId: params.admin.id,
    adminName: params.admin.fullName,
    adminRole: params.admin.roleLabel,
    action: params.action,
    module: params.module,
    targetType: params.targetType,
    targetId: params.targetId,
    targetLabel: params.targetLabel,
    previousValue: sanitizeAuditPayload(params.previousValue),
    updatedValue: sanitizeAuditPayload(params.updatedValue),
    reason: params.reason,
    status: params.status ?? 'Success',
    requestId: params.requestId || `req_${crypto.randomUUID().slice(0, 12)}`,
    createdAt: new Date().toISOString(),
  };
  logs.unshift(entry);
  writeJson(FILES.auditLogs, logs.slice(0, 2500));
  return entry;
}

// ============================================================================
// 3. ADMIN ACCOUNTS, RBAC, 2FA & LOGIN HISTORY
// ============================================================================
function ensureAdminAccounts(): AdminAccountRecord[] {
  const { adminEmail, adminName } = getAdminAccountInfo();
  const list = readJson<AdminAccountRecord[]>(FILES.admins, () => []);
  const primaryIdx = list.findIndex(
    (a) => a.id === 'admin-realhouz' || a.email.toLowerCase() === adminEmail.toLowerCase()
  );

  if (primaryIdx === -1) {
    const now = new Date().toISOString();
    const superRecord: AdminAccountRecord = {
      id: 'admin-realhouz',
      username: 'admin',
      email: adminEmail,
      fullName: adminName,
      passwordHash: hashPassword('BuildVista@Admin2026'),
      adminRole: 'super_admin',
      customPermissions: [],
      status: 'Active',
      twoFactorEnabled: false,
      failedLoginAttempts: 0,
      passwordChangedAt: now,
      createdAt: now,
      updatedAt: now,
    };
    list.unshift(superRecord);
    writeJson(FILES.admins, list);
  } else if (list[primaryIdx].email.toLowerCase() !== adminEmail.toLowerCase()) {
    list[primaryIdx] = { ...list[primaryIdx], email: adminEmail };
    writeJson(FILES.admins, list);
  }
  return list;
}

export function toAdminAccountDTO(rec: AdminAccountRecord): AdminAccountDTO {
  return {
    id: rec.id,
    username: rec.username,
    email: rec.email,
    fullName: rec.fullName,
    avatarUrl: rec.avatarUrl,
    adminRole: rec.adminRole,
    roleLabel: ADMIN_ROLE_LABELS[rec.adminRole] || 'Super Admin',
    permissions: resolveAdminPermissions(rec.adminRole, rec.customPermissions),
    status: rec.status,
    twoFactorEnabled: rec.twoFactorEnabled,
    failedLoginAttempts: rec.failedLoginAttempts,
    lockedUntil: rec.lockedUntil,
    lastLoginAt: rec.lastLoginAt,
    lastActiveAt: rec.lastActiveAt,
    passwordChangedAt: rec.passwordChangedAt,
    createdAt: rec.createdAt,
  };
}

export function listAdminAccounts(): AdminAccountDTO[] {
  return ensureAdminAccounts().map(toAdminAccountDTO);
}

export function findAdminAccountByIdentifier(identifier: string): AdminAccountRecord | undefined {
  const norm = identifier.trim().toLowerCase();
  return ensureAdminAccounts().find(
    (a) => a.email.toLowerCase() === norm || a.username.toLowerCase() === norm || a.id === identifier
  );
}

export function recordAdminLoginHistory(entry: Omit<AdminLoginHistoryRecord, 'id' | 'createdAt'>): AdminLoginHistoryRecord {
  const list = readJson<AdminLoginHistoryRecord[]>(FILES.loginHistory, () => []);
  const item: AdminLoginHistoryRecord = {
    ...entry,
    id: `LGN-${crypto.randomUUID().slice(0, 10).toUpperCase()}`,
    createdAt: new Date().toISOString(),
  };
  list.unshift(item);
  writeJson(FILES.loginHistory, list.slice(0, 500));
  return item;
}

export function listAdminLoginHistory(): AdminLoginHistoryRecord[] {
  return readJson<AdminLoginHistoryRecord[]>(FILES.loginHistory, () => []);
}

export function authenticateAdminAccount(params: {
  identifier: string;
  password: string;
  totpCode?: string;
  ipAddress?: string;
  userAgent?: string;
}):
  | { ok: true; account: AdminAccountDTO }
  | { ok: false; status: number; error: string; requiresTwoFactor?: boolean } {
  const settings = getPlatformSettings();
  const accounts = ensureAdminAccounts();
  const norm = params.identifier.trim().toLowerCase();
  const idx = accounts.findIndex(
    (a) => a.email.toLowerCase() === norm || a.username.toLowerCase() === norm
  );
  const ip = params.ipAddress || '127.0.0.1';
  const ua = (params.userAgent || 'Browser').slice(0, 180);

  if (idx === -1) {
    recordAdminLoginHistory({
      emailOrUsername: norm,
      ipAddress: ip,
      userAgent: ua,
      status: 'Failed',
      reason: 'Unknown administrator identifier',
    });
    return { ok: false, status: 401, error: 'Invalid administrator credentials.' };
  }

  const acc = accounts[idx];
  const now = new Date();

  if (acc.status === 'Suspended' || acc.status === 'Deactivated') {
    recordAdminLoginHistory({
      adminId: acc.id,
      adminName: acc.fullName,
      emailOrUsername: acc.email,
      ipAddress: ip,
      userAgent: ua,
      status: 'Failed',
      reason: `Account is ${acc.status}`,
    });
    return { ok: false, status: 403, error: `This administrator account is currently ${acc.status}.` };
  }

  if (acc.lockedUntil && new Date(acc.lockedUntil) > now) {
    const remainingMin = Math.max(1, Math.ceil((new Date(acc.lockedUntil).getTime() - now.getTime()) / 60000));
    recordAdminLoginHistory({
      adminId: acc.id,
      adminName: acc.fullName,
      emailOrUsername: acc.email,
      ipAddress: ip,
      userAgent: ua,
      status: 'Locked',
      reason: `Account locked (${remainingMin}m remaining)`,
    });
    return {
      ok: false,
      status: 423,
      error: `Account temporarily locked due to repeated failed attempts. Try again in ${remainingMin} minute(s).`,
    };
  }

  // Primary Super Admin delegates password check to verifyAdminCredentials so env overrides & password resets stay 100% synced
  let passwordValid = false;
  if (acc.id === 'admin-realhouz') {
    passwordValid = verifyAdminCredentials(acc.email, params.password).valid;
  } else {
    passwordValid = verifyPassword(params.password, acc.passwordHash);
  }

  if (!passwordValid) {
    const nextFails = (acc.failedLoginAttempts || 0) + 1;
    const maxAttempts = Math.max(3, settings.security.maxFailedLoginAttempts || 5);
    const shouldLock = nextFails >= maxAttempts;
    const lockUntil = shouldLock
      ? new Date(now.getTime() + (settings.security.accountLockoutMinutes || 15) * 60000).toISOString()
      : undefined;

    accounts[idx] = {
      ...acc,
      failedLoginAttempts: shouldLock ? 0 : nextFails,
      status: shouldLock ? 'Locked' : 'Active',
      lockedUntil: lockUntil,
      updatedAt: now.toISOString(),
    };
    writeJson(FILES.admins, accounts);

    recordAdminLoginHistory({
      adminId: acc.id,
      adminName: acc.fullName,
      emailOrUsername: acc.email,
      ipAddress: ip,
      userAgent: ua,
      status: shouldLock ? 'Locked' : 'Failed',
      reason: shouldLock
        ? `Locked after ${maxAttempts} failed login attempts`
        : `Invalid password (attempt ${nextFails}/${maxAttempts})`,
    });

    if (shouldLock) {
      createFraudAlert({
        category: 'Unusual login attempts',
        severity: 'High',
        entityType: 'admin_auth',
        entityId: acc.id,
        entityLabel: `${acc.fullName} (${acc.email})`,
        summary: `Administrator account locked after ${maxAttempts} consecutive failed sign-in attempts from ${ip}.`,
        indicators: [`IP: ${ip}`, `Attempts: ${maxAttempts}`, `User-Agent: ${ua}`],
      });
    }

    return { ok: false, status: 401, error: 'Invalid administrator credentials.' };
  }

  // Check Two-Factor Authentication if enabled
  if (acc.twoFactorEnabled && acc.twoFactorSecret) {
    if (!params.totpCode || !params.totpCode.trim()) {
      recordAdminLoginHistory({
        adminId: acc.id,
        adminName: acc.fullName,
        emailOrUsername: acc.email,
        ipAddress: ip,
        userAgent: ua,
        status: '2FA Required',
        reason: 'Password verified; awaiting 2FA code',
      });
      return {
        ok: false,
        status: 202,
        requiresTwoFactor: true,
        error: 'Enter your 6-digit authenticator code (or backup code) to complete sign in.',
      };
    }

    const codeTrim = params.totpCode.trim().toUpperCase();
    const validTotp = verifyTotpCode(acc.twoFactorSecret, codeTrim);
    const backupIdx = (acc.backupCodes ?? []).findIndex((c) => c.toUpperCase() === codeTrim);

    if (!validTotp && backupIdx === -1) {
      recordAdminLoginHistory({
        adminId: acc.id,
        adminName: acc.fullName,
        emailOrUsername: acc.email,
        ipAddress: ip,
        userAgent: ua,
        status: 'Failed',
        reason: 'Invalid 2FA verification code',
      });
      return {
        ok: false,
        status: 401,
        requiresTwoFactor: true,
        error: 'Invalid 2FA verification code. Please check your authenticator app.',
      };
    }

    if (backupIdx >= 0 && acc.backupCodes) {
      acc.backupCodes.splice(backupIdx, 1);
    }
  }

  const nowIso = now.toISOString();
  accounts[idx] = {
    ...acc,
    status: 'Active',
    failedLoginAttempts: 0,
    lockedUntil: undefined,
    lastLoginAt: nowIso,
    lastActiveAt: nowIso,
    updatedAt: nowIso,
  };
  writeJson(FILES.admins, accounts);

  recordAdminLoginHistory({
    adminId: acc.id,
    adminName: acc.fullName,
    emailOrUsername: acc.email,
    ipAddress: ip,
    userAgent: ua,
    status: 'Success',
    reason: 'Authenticated into Admin Control Centre',
  });

  return { ok: true, account: toAdminAccountDTO(accounts[idx]) };
}

export async function getAuthenticatedAdmin(options?: {
  touchActivity?: boolean;
}): Promise<AdminAccountDTO | null> {
  const session = await getSessionUser();
  if (!session || session.role !== 'admin') return null;

  const settings = getPlatformSettings();
  const accounts = ensureAdminAccounts();
  const idx = accounts.findIndex(
    (a) => a.id === session.id || a.email.toLowerCase() === session.email.toLowerCase()
  );

  if (idx === -1) return null;
  const acc = accounts[idx];
  if (acc.status === 'Suspended' || acc.status === 'Deactivated') return null;

  // Enforce server-side inactivity timeout if lastActiveAt was recorded during THIS session
  const timeoutMinutes = Math.max(5, settings.security.sessionInactivityTimeoutMinutes || 60);
  if (acc.lastActiveAt && session.iat) {
    const lastActiveMs = new Date(acc.lastActiveAt).getTime();
    const sessionIssuedMs = session.iat * 1000;
    // Only check inactivity against timestamps generated at or after this session was issued
    if (lastActiveMs >= sessionIssuedMs - 2000) {
      const idleMs = Date.now() - lastActiveMs;
      if (idleMs > timeoutMinutes * 60 * 1000) {
        recordAdminLoginHistory({
          adminId: acc.id,
          adminName: acc.fullName,
          emailOrUsername: acc.email,
          ipAddress: 'session-guard',
          userAgent: 'Inactivity Watcher',
          status: 'Session Expired',
          reason: `Inactive for > ${timeoutMinutes} minutes`,
        });
        return null;
      }
    }
  }

  if (options?.touchActivity !== false) {
    accounts[idx] = {
      ...acc,
      lastActiveAt: new Date().toISOString(),
    };
    writeJson(FILES.admins, accounts);
  }

  return toAdminAccountDTO(accounts[idx]);
}

export async function requireAdminPermission(permission: AdminPermission): Promise<
  | { ok: true; admin: AdminAccountDTO }
  | { ok: false; status: number; error: string }
> {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return { ok: false, status: 403, error: 'Authorized administrator session required.' };
  }
  if (!hasAdminPermission(admin, permission)) {
    appendAdminActivityLog({
      admin,
      action: `Permission Denied (${permission})`,
      module: 'Security & RBAC',
      targetType: 'permission',
      targetId: permission,
      targetLabel: permission,
      status: 'Denied',
      reason: `Role ${admin.roleLabel} lacks ${permission}`,
    });
    return {
      ok: false,
      status: 403,
      error: `Your role (${admin.roleLabel}) does not have permission (${permission}) for this action.`,
    };
  }
  return { ok: true, admin };
}

export function changeAdminAccountPassword(params: {
  adminId: string;
  currentPassword: string;
  newPassword: string;
}): { ok: true } | { ok: false; error: string } {
  const accounts = ensureAdminAccounts();
  const idx = accounts.findIndex((a) => a.id === params.adminId);
  if (idx === -1) return { ok: false, error: 'Administrator account not found.' };
  const acc = accounts[idx];

  const validCurrent =
    acc.id === 'admin-realhouz'
      ? verifyAdminCredentials(acc.email, params.currentPassword).valid
      : verifyPassword(params.currentPassword, acc.passwordHash);

  if (!validCurrent) {
    return { ok: false, error: 'Current password is incorrect.' };
  }

  const now = new Date().toISOString();
  const nextHash = hashPassword(params.newPassword);
  accounts[idx] = {
    ...acc,
    passwordHash: nextHash,
    passwordChangedAt: now,
    updatedAt: now,
  };
  writeJson(FILES.admins, accounts);

  if (acc.id === 'admin-realhouz') {
    updateAdminPassword(acc.email, params.newPassword);
  }
  bumpSessionVersion('admin', acc.email);
  return { ok: true };
}

export function configureAdminTwoFactor(
  adminId: string,
  action: 'setup' | 'enable' | 'disable',
  code?: string
): {
  ok: boolean;
  secret?: string;
  otpauthUrl?: string;
  backupCodes?: string[];
  error?: string;
} {
  const accounts = ensureAdminAccounts();
  const idx = accounts.findIndex((a) => a.id === adminId);
  if (idx === -1) return { ok: false, error: 'Admin account not found.' };
  const acc = accounts[idx];

  if (action === 'setup') {
    const { secret, backupCodes } = generateTotpSecret();
    accounts[idx] = {
      ...acc,
      twoFactorSecret: secret,
      backupCodes,
      updatedAt: new Date().toISOString(),
    };
    writeJson(FILES.admins, accounts);
    const otpauthUrl = `otpauth://totp/RealHouz:${encodeURIComponent(acc.email)}?secret=${secret}&issuer=RealHouz`;
    return { ok: true, secret, otpauthUrl, backupCodes };
  }

  if (action === 'enable') {
    if (!acc.twoFactorSecret) {
      return { ok: false, error: 'Generate a 2FA secret first.' };
    }
    if (!code || !verifyTotpCode(acc.twoFactorSecret, code)) {
      return { ok: false, error: 'Invalid 6-digit verification code.' };
    }
    accounts[idx] = {
      ...acc,
      twoFactorEnabled: true,
      updatedAt: new Date().toISOString(),
    };
    writeJson(FILES.admins, accounts);
    return { ok: true, backupCodes: acc.backupCodes };
  }

  accounts[idx] = {
    ...acc,
    twoFactorEnabled: false,
    twoFactorSecret: undefined,
    backupCodes: undefined,
    updatedAt: new Date().toISOString(),
  };
  writeJson(FILES.admins, accounts);
  return { ok: true };
}

export function upsertSubAdminAccount(
  input: {
    id?: string;
    username: string;
    email: string;
    fullName: string;
    password?: string;
    adminRole: AdminRoleType;
    customPermissions?: AdminPermission[];
    status?: AdminAccountRecord['status'];
  },
  actor: AdminAccountDTO
): AdminAccountDTO {
  const accounts = ensureAdminAccounts();
  const now = new Date().toISOString();
  const normEmail = input.email.trim().toLowerCase();
  const normUser = input.username.trim().toLowerCase();

  if (input.id) {
    const idx = accounts.findIndex((a) => a.id === input.id);
    if (idx === -1) throw new Error('Administrator account not found.');
    const prev = toAdminAccountDTO(accounts[idx]);
    accounts[idx] = {
      ...accounts[idx],
      username: normUser,
      email: normEmail,
      fullName: input.fullName.trim(),
      adminRole: accounts[idx].id === 'admin-realhouz' ? 'super_admin' : input.adminRole,
      customPermissions: input.customPermissions ?? accounts[idx].customPermissions,
      status: accounts[idx].id === 'admin-realhouz' ? 'Active' : (input.status ?? accounts[idx].status),
      ...(input.password ? { passwordHash: hashPassword(input.password), passwordChangedAt: now } : {}),
      updatedAt: now,
    };
    writeJson(FILES.admins, accounts);
    const dto = toAdminAccountDTO(accounts[idx]);
    appendAdminActivityLog({
      admin: actor,
      action: 'Updated Administrator Account',
      module: 'Roles & Permissions',
      targetType: 'admin_account',
      targetId: dto.id,
      targetLabel: `${dto.fullName} (${dto.roleLabel})`,
      previousValue: prev,
      updatedValue: dto,
    });
    return dto;
  }

  if (accounts.some((a) => a.email.toLowerCase() === normEmail || a.username.toLowerCase() === normUser)) {
    throw new Error('An administrator with that email or username already exists.');
  }
  if (!input.password || input.password.length < 8) {
    throw new Error('New administrator accounts require a strong password (min 8 characters).');
  }

  const created: AdminAccountRecord = {
    id: `adm-${crypto.randomUUID().slice(0, 8)}`,
    username: normUser,
    email: normEmail,
    fullName: input.fullName.trim(),
    passwordHash: hashPassword(input.password),
    adminRole: input.adminRole,
    customPermissions: input.customPermissions ?? [],
    status: input.status ?? 'Active',
    twoFactorEnabled: false,
    failedLoginAttempts: 0,
    passwordChangedAt: now,
    createdAt: now,
    updatedAt: now,
  };
  accounts.push(created);
  writeJson(FILES.admins, accounts);
  const dto = toAdminAccountDTO(created);
  appendAdminActivityLog({
    admin: actor,
    action: 'Created Administrator Account',
    module: 'Roles & Permissions',
    targetType: 'admin_account',
    targetId: dto.id,
    targetLabel: `${dto.fullName} (${dto.roleLabel})`,
    updatedValue: dto,
  });
  return dto;
}

// ============================================================================
// 4. PROPERTY REGISTRY, OVERRIDES & CATALOG SYNCHRONIZATION
// ============================================================================
export interface PropertyOverridePatch {
  name?: string;
  price?: number;
  locality?: string;
  district?: string;
  category?: ExtendedPropertyCategory;
  availabilityStatus?: AdminPropertyRecord['availabilityStatus'];
  publicationStatus?: AdminPropertyRecord['publicationStatus'];
  verificationStatus?: AdminPropertyRecord['verificationStatus'];
  featured?: boolean;
  amenities?: string[];
  description?: string;
  images?: string[];
  approvalAuthority?: string;
  reraRegistered?: boolean;
  reviewNotes?: string;
  rejectionReason?: string;
  updatedAt: string;
}

export function getPropertyOverridesMap(): Record<string, PropertyOverridePatch> {
  return readJson<Record<string, PropertyOverridePatch>>(FILES.propertyOverrides, () => ({}));
}

export function getAdminCustomProperties(): AdminPropertyRecord[] {
  return readJson<AdminPropertyRecord[]>(FILES.properties, () => []);
}

function inferExtendedCategory(kind: string, purpose?: string, landUse?: string): ExtendedPropertyCategory {
  if (purpose === 'Rent') return 'Rental Property';
  if (kind === 'plot') {
    return landUse === 'Commercial' ? 'Commercial Plot' : 'Residential Plot';
  }
  if (kind === 'villa') return 'Villa';
  if (kind === 'apartment') return 'Apartment';
  if (kind === 'office') return 'Office Space';
  if (kind === 'shop') return 'Commercial Building';
  return 'Residential Plot';
}

export function listAllAdminProperties(): AdminPropertyRecord[] {
  const custom = getAdminCustomProperties();
  const overrides = getPropertyOverridesMap();
  const sellers = listSellerRegistrations();
  const suspendedSellerEmails = new Set(
    sellers
      .filter((s) => s.accountStatus === 'Suspended' || s.accountStatus === 'Blocked')
      .map((s) => s.email.toLowerCase())
  );

  const customIds = new Set(custom.map((c) => c.id));
  const catalogSources: any[] = [
    ...listings,
    ...SAMPLE_DISCOVER_PLOTS,
    ...SAMPLE_DISCOVER_VILLAS,
    ...DISCOVERY_EXTRA_URBAN_LISTINGS,
  ];

  const seen = new Set<string>();
  const catalogMapped: AdminPropertyRecord[] = [];

  for (const item of catalogSources) {
    if (seen.has(item.id) || customIds.has(item.id)) continue;
    seen.add(item.id);
    const ov = overrides[item.id];
    const area = Number(item.area || 1800);
    const price = ov?.price ?? Number(item.price || 0);
    const widthFt = Number(item.width || 40);
    const depthFt = Number(item.depth || 50);
    const sellerEmail = String(item.sellerEmail || 'demo-catalog@realhouz.in').toLowerCase();
    const isSellerRestricted = !item.sample && suspendedSellerEmails.has(sellerEmail);

    catalogMapped.push({
      id: item.id,
      name: ov?.name ?? item.name,
      images: ov?.images ?? [item.image || '/images/properties/plot-corner.jpg'],
      category: ov?.category ?? inferExtendedCategory(item.kind, item.purpose, item.landUse),
      kind: item.kind || 'plot',
      purpose: item.purpose || 'Buy',
      sellerId: item.sellerId,
      sellerName: item.sample ? 'RealHouz Sample Fixture' : (item.listedBy || 'Verified Seller'),
      sellerEmail,
      locality: ov?.locality ?? item.locality,
      district: ov?.district ?? item.district,
      price,
      pricePerSqFt: Math.round(price / Math.max(1, item.builtUpArea || area)),
      plotAreaSqFt: area,
      builtUpAreaSqFt: item.builtUpArea,
      widthFt,
      depthFt,
      plotDimensions: `${widthFt} × ${depthFt} ft`,
      facing: item.facing || 'East',
      roadWidthFt: Number(item.roadWidthFt || 30),
      floors: item.floors,
      bedrooms: item.bedrooms,
      bathrooms: item.bathrooms,
      amenities: ov?.amenities ?? (Array.isArray(item.amenities) ? item.amenities : []),
      description: ov?.description ?? item.description ?? '',
      approvalAuthority: ov?.approvalAuthority ?? item.approvalAuthority ?? 'HMDA',
      reraRegistered: ov?.reraRegistered ?? Boolean(item.reraRegistered),
      buildingPermitStatus: item.buildingPermitStatus || 'Verified',
      encumbranceStatus: item.encumbranceStatus || 'Verified',
      availabilityStatus: ov?.availabilityStatus ?? (item.status || 'Available'),
      publicationStatus: isSellerRestricted
        ? 'Unpublished'
        : (ov?.publicationStatus ?? 'Published'),
      verificationStatus: ov?.verificationStatus ?? (item.sample ? 'Verified' : 'Verified'),
      featured: ov?.featured ?? listings.some((b) => b.id === item.id),
      sample: Boolean(item.sample ?? true),
      viewsCount: 40 + ((item.id.charCodeAt(0) * 13) % 240),
      enquiriesCount: 0,
      shortlistedCount: 0,
      reviewNotes: ov?.reviewNotes,
      rejectionReason: ov?.rejectionReason,
      listingDate: '2026-11-15T10:00:00.000Z',
      updatedAt: ov?.updatedAt ?? '2026-12-01T10:00:00.000Z',
    });
  }

  // Enrich duplicate & pricing flags + real shortlist/visit counts
  const all = [
    ...custom.map((c) => {
      if (!c.sample && suspendedSellerEmails.has(c.sellerEmail.toLowerCase()) && c.publicationStatus === 'Published') {
        return { ...c, publicationStatus: 'Unpublished' as const };
      }
      return c;
    }),
    ...catalogMapped,
  ];

  // Real counts from visits & user comparisons/favorites
  const visits = listPropertyVisits();
  const users = listAllLocalUsersSafe();

  const nameLocCount = new Map<string, number>();
  for (const p of all) {
    const key = `${p.name.trim().toLowerCase()}|${p.locality.trim().toLowerCase()}`;
    nameLocCount.set(key, (nameLocCount.get(key) ?? 0) + 1);
  }

  return all.map((p) => {
    const key = `${p.name.trim().toLowerCase()}|${p.locality.trim().toLowerCase()}`;
    const isDup = (nameLocCount.get(key) ?? 0) > 1;
    const pricingAlert =
      p.purpose === 'Buy' && p.pricePerSqFt < 400
        ? 'Unusually low rate (< ₹400/sq.ft) — check for pricing typo or fraudulent bait'
        : p.purpose === 'Buy' && p.pricePerSqFt > 45000
          ? 'Unusually high rate (> ₹45,000/sq.ft) — verify unit accuracy'
          : undefined;
    const visitCount = visits.filter((v) => v.propertyId === p.id).length;
    const savedCount = users.filter((u) => (u.savedPropertyIds ?? []).includes(p.id)).length;

    return {
      ...p,
      duplicateFlag: isDup,
      pricingAlert,
      enquiriesCount: visitCount,
      shortlistedCount: savedCount,
    };
  });
}

export function createAdminOrSellerProperty(
  input: {
    name: string;
    category: ExtendedPropertyCategory;
    kind: AdminPropertyRecord['kind'];
    purpose?: 'Buy' | 'Rent';
    sellerId?: string;
    sellerName: string;
    sellerEmail: string;
    locality: string;
    district: string;
    price: number;
    plotAreaSqFt: number;
    builtUpAreaSqFt?: number;
    widthFt?: number;
    depthFt?: number;
    facing?: string;
    roadWidthFt?: number;
    floors?: number;
    bedrooms?: number;
    bathrooms?: number;
    amenities?: string[];
    description: string;
    images?: string[];
    approvalAuthority?: string;
    reraRegistered?: boolean;
    reraNumber?: string;
    featured?: boolean;
    sample?: boolean;
    submittedBySeller?: boolean;
  },
  actor?: AdminAccountDTO
): AdminPropertyRecord {
  const custom = getAdminCustomProperties();
  const now = new Date().toISOString();
  const width = Number(input.widthFt || 40);
  const depth = Number(input.depthFt || 50);
  const area = Math.max(100, Number(input.plotAreaSqFt || width * depth));
  const price = Math.max(0, Number(input.price || 0));
  const isSellerSubmission = Boolean(input.submittedBySeller);
  const settings = getPlatformSettings();
  const needsApproval = isSellerSubmission && settings.property.requireAdminApprovalBeforePublish;

  const created: AdminPropertyRecord = {
    id: `prop-${crypto.randomUUID().slice(0, 10)}`,
    name: input.name.trim(),
    images:
      input.images && input.images.length > 0
        ? input.images
        : [input.kind === 'villa' ? '/images/properties/courtyard-villa.jpg' : '/images/properties/plot-corner.jpg'],
    category: input.category,
    kind: input.kind,
    purpose: input.purpose || (input.category === 'Rental Property' ? 'Rent' : 'Buy'),
    sellerId: input.sellerId,
    sellerName: input.sellerName.trim(),
    sellerEmail: input.sellerEmail.trim().toLowerCase(),
    locality: input.locality.trim(),
    district: input.district.trim(),
    price,
    pricePerSqFt: Math.round(price / Math.max(1, input.builtUpAreaSqFt || area)),
    plotAreaSqFt: area,
    builtUpAreaSqFt: input.builtUpAreaSqFt,
    widthFt: width,
    depthFt: depth,
    plotDimensions: `${width} × ${depth} ft`,
    facing: input.facing || 'East',
    roadWidthFt: Number(input.roadWidthFt || 40),
    floors: input.floors,
    bedrooms: input.bedrooms,
    bathrooms: input.bathrooms,
    amenities: input.amenities ?? ['Paved 40 ft road', 'Municipal water connection'],
    description: input.description.trim(),
    approvalAuthority: input.approvalAuthority || 'HMDA',
    reraNumber: input.reraNumber,
    reraRegistered: Boolean(input.reraRegistered),
    buildingPermitStatus: isSellerSubmission ? 'Pending' : 'Verified',
    encumbranceStatus: isSellerSubmission ? 'Pending' : 'Verified',
    availabilityStatus: 'Available',
    publicationStatus: needsApproval ? 'Pending Review' : 'Published',
    verificationStatus: needsApproval ? 'Pending' : 'Verified',
    featured: Boolean(input.featured),
    sample: Boolean(input.sample ?? false),
    viewsCount: 0,
    enquiriesCount: 0,
    shortlistedCount: 0,
    listingDate: now,
    updatedAt: now,
  };

  custom.unshift(created);
  writeJson(FILES.properties, custom);

  if (actor) {
    appendAdminActivityLog({
      admin: actor,
      action: 'Created Property Listing',
      module: 'Property Management',
      targetType: 'property',
      targetId: created.id,
      targetLabel: `${created.name} (${created.locality})`,
      updatedValue: created,
    });
  }

  return created;
}

export function updateAdminProperty(
  propertyId: string,
  patch: Partial<AdminPropertyRecord>,
  actor: AdminAccountDTO,
  reason = 'Administrative property update'
): AdminPropertyRecord | null {
  const custom = getAdminCustomProperties();
  const customIdx = custom.findIndex((p) => p.id === propertyId);
  const now = new Date().toISOString();

  if (customIdx >= 0) {
    const prev = { ...custom[customIdx] };
    const nextPrice = patch.price !== undefined ? Number(patch.price) : prev.price;
    const nextArea = patch.plotAreaSqFt !== undefined ? Number(patch.plotAreaSqFt) : prev.plotAreaSqFt;
    const nextBuiltUp = patch.builtUpAreaSqFt !== undefined ? patch.builtUpAreaSqFt : prev.builtUpAreaSqFt;

    custom[customIdx] = {
      ...prev,
      ...patch,
      id: prev.id,
      price: nextPrice,
      plotAreaSqFt: nextArea,
      pricePerSqFt: Math.round(nextPrice / Math.max(1, nextBuiltUp || nextArea)),
      updatedAt: now,
    };
    writeJson(FILES.properties, custom);

    appendAdminActivityLog({
      admin: actor,
      action: patch.publicationStatus
        ? `Property Publication -> ${patch.publicationStatus}`
        : 'Modified Property Listing',
      module: 'Property Management',
      targetType: 'property',
      targetId: propertyId,
      targetLabel: custom[customIdx].name,
      previousValue: prev,
      updatedValue: patch,
      reason,
    });
    return custom[customIdx];
  }

  // Otherwise update override for base/sample catalog listing
  const all = listAllAdminProperties();
  const existing = all.find((p) => p.id === propertyId);
  if (!existing) return null;

  const overrides = getPropertyOverridesMap();
  overrides[propertyId] = {
    ...(overrides[propertyId] ?? {}),
    ...(patch.name !== undefined ? { name: patch.name } : {}),
    ...(patch.price !== undefined ? { price: Number(patch.price) } : {}),
    ...(patch.locality !== undefined ? { locality: patch.locality } : {}),
    ...(patch.district !== undefined ? { district: patch.district } : {}),
    ...(patch.category !== undefined ? { category: patch.category } : {}),
    ...(patch.availabilityStatus !== undefined ? { availabilityStatus: patch.availabilityStatus } : {}),
    ...(patch.publicationStatus !== undefined ? { publicationStatus: patch.publicationStatus } : {}),
    ...(patch.verificationStatus !== undefined ? { verificationStatus: patch.verificationStatus } : {}),
    ...(patch.featured !== undefined ? { featured: patch.featured } : {}),
    ...(patch.amenities !== undefined ? { amenities: patch.amenities } : {}),
    ...(patch.description !== undefined ? { description: patch.description } : {}),
    ...(patch.images !== undefined ? { images: patch.images } : {}),
    ...(patch.approvalAuthority !== undefined ? { approvalAuthority: patch.approvalAuthority } : {}),
    ...(patch.reraRegistered !== undefined ? { reraRegistered: patch.reraRegistered } : {}),
    ...(patch.reviewNotes !== undefined ? { reviewNotes: patch.reviewNotes } : {}),
    ...(patch.rejectionReason !== undefined ? { rejectionReason: patch.rejectionReason } : {}),
    updatedAt: now,
  };
  writeJson(FILES.propertyOverrides, overrides);

  const refreshed = listAllAdminProperties().find((p) => p.id === propertyId) ?? null;
  appendAdminActivityLog({
    admin: actor,
    action: patch.publicationStatus
      ? `Catalog Property Status -> ${patch.publicationStatus}`
      : 'Modified Catalog Property Override',
    module: 'Property Management',
    targetType: 'property',
    targetId: propertyId,
    targetLabel: existing.name,
    previousValue: existing,
    updatedValue: patch,
    reason,
  });
  return refreshed;
}

// ============================================================================
// 5. USERS & SELLERS AGGREGATED ADMIN VIEWS
// ============================================================================
export function listAdminUsers(): AdminUserDTO[] {
  const users = listAllLocalUsersSafe();
  const studioProjects = listStudioProjects();
  const managedProjects = listManagedProjects();
  const visits = listPropertyVisits();
  const bookings = listBookingsAndTransactions();
  const tickets = listSupportTickets();

  return users.map((u) => {
    const cmp = getComparisonState(u.id);
    const comparedIds = Array.from(new Set([...(cmp.plotIds ?? []), ...(cmp.villaIds ?? [])]));
    const savedIds = u.savedPropertyIds ?? [];
    const userDesigns = studioProjects.filter((p) => p.ownerId === u.id || p.ownerId === u.email);
    const userManaged = managedProjects.filter(
      (p) => p.userId === u.id || p.userEmail.toLowerCase() === u.email.toLowerCase()
    );
    const userVisits = visits.filter(
      (v) => v.userId === u.id || v.userEmail.toLowerCase() === u.email.toLowerCase()
    );
    const userBookings = bookings.filter(
      (b) => b.userId === u.id || b.userEmail.toLowerCase() === u.email.toLowerCase()
    );
    const userTickets = tickets.filter(
      (t) => t.requesterId === u.id || t.requesterEmail.toLowerCase() === u.email.toLowerCase()
    );

    return {
      id: u.id,
      name: u.name,
      email: u.email,
      phone: u.phone || 'Not provided',
      avatarUrl: u.avatarUrl,
      provider: u.provider === 'google' ? 'Google' : 'Email',
      registrationDate: u.createdAt,
      lastLoginAt: u.lastLoginAt || u.updatedAt,
      accountStatus: u.accountStatus || 'Active',
      statusReason: u.statusReason,
      emailVerified: Boolean(u.emailVerified ?? true),
      savedPropertiesCount: savedIds.length,
      savedPropertyIds: savedIds,
      comparedPropertiesCount: comparedIds.length,
      comparedPropertyIds: comparedIds,
      scheduledVisitsCount: userVisits.length,
      bookingsCount: userBookings.length,
      savedDesignsCount: userDesigns.length,
      interiorProjectsCount: userManaged.filter((m) => m.interiorStatus !== 'Not Started').length,
      constructionProjectsCount: userManaged.length,
      reportedIssuesCount: userTickets.length,
      deletionRequested: Boolean(u.deletionRequested),
      communicationPreferences: u.communicationPreferences ?? {
        transactional: true,
        promotional: true,
      },
      activityHistory: u.activityHistory ?? [],
    };
  });
}

export async function listMergedAdminUsers(): Promise<AdminUserDTO[]> {
  await hydrateSharedFiles([
    'users.json',
    'studio-projects.json',
    'comparisons.json',
    'admin-managed-projects.json',
    'admin-visits.json',
    'admin-bookings.json',
    'admin-support-tickets.json',
  ]);

  const localUsers = listAdminUsers().filter((u) => !isSyntheticTestUser(u.email, u.name));
  const seenEmails = new Set(localUsers.map((u) => u.email.trim().toLowerCase()));
  const supaUsers = await listAllSupabaseUsers();

  const mergedSupaUsers: AdminUserDTO[] = supaUsers
    .filter((su) => {
      const email = su.email?.trim().toLowerCase();
      if (!email || seenEmails.has(email)) return false;
      const metaName = String(
        su.user_metadata?.full_name || su.user_metadata?.name || ''
      ).trim();
      return !isSyntheticTestUser(email, metaName);
    })
    .map((su) => {
      const email = su.email!.trim().toLowerCase();
      seenEmails.add(email);
      const isGoogle = su.app_metadata?.provider === 'google';
      const metaName = String(
        su.user_metadata?.full_name || su.user_metadata?.name || ''
      ).trim();
      return {
        id: su.id,
        name: metaName || email.split('@')[0] || 'User',
        email,
        phone: su.phone || 'Not provided',
        avatarUrl: typeof su.user_metadata?.avatar_url === 'string' ? su.user_metadata.avatar_url : undefined,
        provider: isGoogle ? 'Google' : 'Email',
        registrationDate: su.created_at || new Date().toISOString(),
        lastLoginAt: su.last_sign_in_at || su.created_at || new Date().toISOString(),
        accountStatus: 'Active',
        statusReason: undefined,
        emailVerified: Boolean(su.email_confirmed_at),
        savedPropertiesCount: 0,
        savedPropertyIds: [],
        comparedPropertiesCount: 0,
        comparedPropertyIds: [],
        scheduledVisitsCount: 0,
        bookingsCount: 0,
        savedDesignsCount: 0,
        interiorProjectsCount: 0,
        constructionProjectsCount: 0,
        reportedIssuesCount: 0,
        deletionRequested: false,
        communicationPreferences: { transactional: true, promotional: true },
        activityHistory: [],
      };
    });

  return [...localUsers, ...mergedSupaUsers];
}

export function listAdminSellers(): AdminSellerDTO[] {
  const regs = listSellerRegistrations();
  const properties = listAllAdminProperties().filter((p) => !p.sample);
  const visits = listPropertyVisits();
  const tickets = listSupportTickets();

  return regs.map((r) => {
    const sellerProps = properties.filter(
      (p) => p.sellerEmail.toLowerCase() === r.email.toLowerCase() || p.sellerId === r.id
    );
    const sellerVisits = visits.filter(
      (v) => v.sellerEmail.toLowerCase() === r.email.toLowerCase() || v.sellerId === r.id
    );
    const complaints = tickets.filter(
      (t) =>
        t.category === 'Seller-related issue' &&
        (t.description.toLowerCase().includes(r.email.toLowerCase()) ||
          t.description.toLowerCase().includes(r.name.toLowerCase()))
    );

    const approvalStatus: AdminSellerDTO['approvalStatus'] =
      r.status === 'Accepted'
        ? 'Approved'
        : r.status === 'Declined'
          ? 'Rejected'
          : r.status;

    const docEntries = Object.entries(r.documents);
    const reviewsMap = r.documentReviews ?? {};
    const verifiedCount = docEntries.filter(
      ([k]) =>
        reviewsMap[k as SellerDocKey]?.status === 'Verified' ||
        reviewsMap[k as SellerDocKey]?.status === 'Reviewed'
    ).length;
    const hasInvalid = docEntries.some(
      ([k]) =>
        reviewsMap[k as SellerDocKey]?.status === 'Invalid' ||
        reviewsMap[k as SellerDocKey]?.status === 'Replacement Requested'
    );

    const docStatus: AdminSellerDTO['documentVerificationStatus'] = hasInvalid
      ? 'Issues Found'
      : verifiedCount === docEntries.length && docEntries.length > 0
        ? 'Verified'
        : verifiedCount > 0
          ? 'Partially Verified'
          : r.status === 'Accepted'
            ? 'Verified'
            : 'Pending';

    const docsFormatted: AdminSellerDTO['documents'] = {};
    for (const [k, d] of docEntries) {
      const rev = reviewsMap[k as SellerDocKey];
      docsFormatted[k] = {
        ...d,
        verificationStatus: rev?.status ?? (r.status === 'Accepted' ? 'Verified' : 'Pending'),
        notes: rev?.notes,
      };
    }

    return {
      id: r.id,
      name: r.name,
      email: r.email,
      phone: r.phone,
      location: r.location,
      registrationDate: r.createdAt,
      approvalStatus,
      accountStatus: r.accountStatus,
      documentVerificationStatus: docStatus,
      statusReason: r.statusReason,
      requestedCorrections: r.requestedCorrections,
      totalListedProperties: sellerProps.length,
      approvedProperties: sellerProps.filter((p) => p.publicationStatus === 'Published').length,
      pendingProperties: sellerProps.filter((p) => p.publicationStatus === 'Pending Review').length,
      rejectedProperties: sellerProps.filter((p) => p.publicationStatus === 'Rejected').length,
      soldProperties: sellerProps.filter((p) => p.availabilityStatus === 'Sold').length,
      activeProperties: sellerProps.filter(
        (p) => p.publicationStatus === 'Published' && p.availabilityStatus === 'Available'
      ).length,
      customerEnquiries: sellerProps.reduce((s, p) => s + p.enquiriesCount, 0),
      scheduledVisits: sellerVisits.length,
      rating: r.rating ?? 4.6,
      complaintsCount: complaints.length,
      lastLoginAt: r.lastLoginAt,
      reviewedBy: r.reviewedBy,
      reviewedAt: r.reviewedAt,
      approvalHistory: r.approvalHistory ?? [],
      documents: docsFormatted,
    };
  });
}

// ============================================================================
// 6. CENTRALIZED DOCUMENT VERIFICATION & OCR / CONSISTENCY CHECKS
// ============================================================================
interface StoredDocMetaOverride {
  status?: VerificationDocumentRecord['status'];
  expiresAt?: string;
  checklist?: VerificationDocumentRecord['checklist'];
  internalNotes?: string;
  reviewedBy?: string;
  reviewedAt?: string;
  history?: VerificationDocumentRecord['history'];
}

export function listVerificationDocuments(): VerificationDocumentRecord[] {
  const metaMap = readJson<Record<string, StoredDocMetaOverride>>(FILES.documents, () => ({}));
  const sellers = listSellerRegistrations();
  const customProps = getAdminCustomProperties().filter((p) => !p.sample);
  const hashRegistry = new Map<string, string>();
  const results: VerificationDocumentRecord[] = [];

  for (const seller of sellers) {
    for (const key of Object.keys(SELLER_DOC_LABELS) as SellerDocKey[]) {
      const doc = seller.documents[key];
      if (!doc) continue;
      const docId = `doc-seller-${seller.id}-${key}`;
      const rawFile = readSellerDocument(seller.id, key);
      const inspection = inspectDocumentBuffer({
        buffer: rawFile?.buffer ?? null,
        mimeType: doc.mimeType,
        originalName: doc.originalName,
        docKey: key,
        accountName: seller.name,
      });

      let duplicateOfId: string | undefined;
      if (inspection.contentHash) {
        const existingId = hashRegistry.get(inspection.contentHash);
        if (existingId && existingId !== docId) {
          duplicateOfId = existingId;
        } else {
          hashRegistry.set(inspection.contentHash, docId);
        }
      }

      const ov = metaMap[docId];
      const sellerDocRev = seller.documentReviews?.[key];
      const defaultStatus: VerificationDocumentRecord['status'] =
        ov?.status ??
        (sellerDocRev?.status === 'Verified' || sellerDocRev?.status === 'Reviewed'
          ? 'Verified'
          : sellerDocRev?.status === 'Invalid'
            ? 'Rejected'
            : sellerDocRev?.status === 'Replacement Requested'
              ? 'Missing'
              : seller.status === 'Accepted'
                ? 'Verified'
                : 'Pending');

      const expiresAt = ov?.expiresAt;
      const isExpired = expiresAt ? new Date(expiresAt) < new Date() : false;

      results.push({
        id: docId,
        ownerType: 'seller',
        ownerId: seller.id,
        ownerName: seller.name,
        ownerEmail: seller.email,
        docKey: key,
        label: doc.label,
        originalName: doc.originalName,
        mimeType: doc.mimeType,
        size: doc.size,
        viewUrl: doc.viewUrl,
        maskedIdentifier: inspection.maskedIdentifier,
        status: isExpired ? 'Expired' : defaultStatus,
        expiresAt,
        ocrExtractedText: inspection.ocrExtractedText,
        completenessScore: inspection.completenessScore,
        missingFields: inspection.missingFields,
        duplicateOfId,
        identityConsistent: inspection.identityConsistent,
        suspiciousIndicators: duplicateOfId
          ? [...inspection.suspiciousIndicators, `Identical binary hash already uploaded (${duplicateOfId})`]
          : inspection.suspiciousIndicators,
        checklist: ov?.checklist ?? {
          legible: true,
          nameMatchesAccount: inspection.identityConsistent,
          authoritySealPresent: seller.status === 'Accepted',
          withinValidityPeriod: !isExpired,
          noTamperingDetected: inspection.suspiciousIndicators.length === 0,
        },
        internalNotes: ov?.internalNotes ?? sellerDocRev?.notes ?? '',
        reviewedBy: ov?.reviewedBy ?? sellerDocRev?.reviewedBy ?? seller.reviewedBy,
        reviewedAt: ov?.reviewedAt ?? sellerDocRev?.reviewedAt ?? seller.reviewedAt,
        history: ov?.history ?? [
          {
            actor: seller.name,
            action: 'Uploaded with Seller Registration',
            timestamp: seller.createdAt,
          },
        ],
        createdAt: seller.createdAt,
        updatedAt: ov?.reviewedAt ?? seller.createdAt,
      });
    }
  }

  for (const prop of customProps) {
    const docId = `doc-prop-${prop.id}-ec`;
    const ov = metaMap[docId];
    results.push({
      id: docId,
      ownerType: 'property',
      ownerId: prop.id,
      ownerName: prop.name,
      ownerEmail: prop.sellerEmail,
      docKey: 'property_ec_permit',
      label: `Title & ${prop.approvalAuthority} Permit Declaration`,
      originalName: `${prop.id}-authority-record.pdf`,
      mimeType: 'application/pdf',
      size: 184320,
      viewUrl: '',
      maskedIdentifier: prop.reraNumber || `${prop.approvalAuthority}-VERIF`,
      status:
        ov?.status ??
        (prop.verificationStatus === 'Verified'
          ? 'Verified'
          : prop.verificationStatus === 'Rejected'
            ? 'Rejected'
            : 'Pending'),
      expiresAt: ov?.expiresAt,
      ocrExtractedText: `[Property Declaration · ${prop.name}]: Authority ${prop.approvalAuthority} · Locality ${prop.locality}, ${prop.district} · Plot ${prop.plotDimensions} (${prop.plotAreaSqFt} sq.ft). Assistive summary only; verify official Sub-Registrar & municipal records.`,
      completenessScore: prop.reraRegistered ? 96 : 82,
      missingFields: prop.reraRegistered ? [] : ['Optional RERA registration reference'],
      identityConsistent: true,
      suspiciousIndicators: prop.pricingAlert ? [prop.pricingAlert] : [],
      checklist: ov?.checklist ?? {
        legible: true,
        nameMatchesAccount: true,
        authoritySealPresent: prop.verificationStatus === 'Verified',
        withinValidityPeriod: true,
        noTamperingDetected: true,
      },
      internalNotes: ov?.internalNotes ?? prop.reviewNotes ?? '',
      reviewedBy: ov?.reviewedBy,
      reviewedAt: ov?.reviewedAt,
      history: ov?.history ?? [
        {
          actor: prop.sellerName,
          action: 'Submitted Property Verification Record',
          timestamp: prop.listingDate,
        },
      ],
      createdAt: prop.listingDate,
      updatedAt: prop.updatedAt,
    });
  }

  return results.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

export function updateVerificationDocument(
  docId: string,
  patch: {
    status?: VerificationDocumentRecord['status'];
    expiresAt?: string;
    checklist?: VerificationDocumentRecord['checklist'];
    internalNotes?: string;
  },
  actor: AdminAccountDTO
): VerificationDocumentRecord | null {
  const metaMap = readJson<Record<string, StoredDocMetaOverride>>(FILES.documents, () => ({}));
  const existing = metaMap[docId] ?? {};
  const now = new Date().toISOString();
  const nextHistory = [
    {
      actor: actor.fullName,
      action: patch.status ? `Status updated to ${patch.status}` : 'Updated checklist / notes',
      note: patch.internalNotes,
      timestamp: now,
    },
    ...(existing.history ?? []),
  ];

  metaMap[docId] = {
    ...existing,
    ...(patch.status !== undefined ? { status: patch.status } : {}),
    ...(patch.expiresAt !== undefined ? { expiresAt: patch.expiresAt } : {}),
    ...(patch.checklist !== undefined ? { checklist: patch.checklist } : {}),
    ...(patch.internalNotes !== undefined ? { internalNotes: patch.internalNotes } : {}),
    reviewedBy: actor.fullName,
    reviewedAt: now,
    history: nextHistory,
  };
  writeJson(FILES.documents, metaMap);

  appendAdminActivityLog({
    admin: actor,
    action: `Document Verification: ${patch.status || 'Notes Updated'}`,
    module: 'Document Verification',
    targetType: 'document',
    targetId: docId,
    targetLabel: docId,
    updatedValue: patch,
  });

  return listVerificationDocuments().find((d) => d.id === docId) ?? null;
}

// ============================================================================
// 7. PROJECTS, 14-STAGE CONSTRUCTION, BUILDERS, MATERIALS & LABOUR
// ============================================================================
export function createDefault14Stages(activeIdx = 0): ConstructionStageProgress[] {
  const weights = [3, 4, 5, 10, 22, 11, 7, 7, 6, 8, 5, 6, 3, 3];
  const estDays = [10, 12, 14, 28, 55, 28, 18, 20, 18, 22, 18, 24, 8, 7];
  return CONSTRUCTION_STAGES_14.map((stage, idx) => {
    const completed = idx < activeIdx;
    const inProg = idx === activeIdx;
    return {
      stage,
      weightPct: weights[idx],
      estimatedDays: estDays[idx],
      actualDays: completed ? estDays[idx] : inProg ? Math.round(estDays[idx] * 0.5) : 0,
      plannedPct: completed || inProg ? 100 : 0,
      actualPct: completed ? 100 : inProg ? 50 : 0,
      status: completed ? 'Completed' : inProg ? 'In Progress' : 'Pending',
      verifiedOnSite: completed,
    };
  });
}

export function listManagedProjects(): ManagedProjectRecord[] {
  const stored = readJson<ManagedProjectRecord[]>(FILES.projects, () => []);
  const studioSaved = listStudioProjects();
  const storedDesignIds = new Set(stored.map((p) => p.designId).filter(Boolean));
  const users = listAllLocalUsersSafe();

  // Auto-sync any saved studio design that doesn't yet have a managed project tracker entry
  let changed = false;
  for (const sp of studioSaved) {
    if (storedDesignIds.has(sp.id)) continue;
    const owner = users.find((u) => u.id === sp.ownerId || u.email === sp.ownerId);
    const created: ManagedProjectRecord = {
      id: `PRJ-${sp.id.slice(0, 8).toUpperCase()}`,
      name: sp.name,
      userId: sp.ownerId,
      userName: owner?.name || 'Registered Member',
      userEmail: owner?.email || 'member@realhouz.in',
      propertyLocation: sp.brief.location || 'Hyderabad, Telangana',
      designId: sp.id,
      buildingType: sp.brief.buildingType,
      architecturalStyle: sp.plan.style.exteriorTheme || 'Contemporary',
      plotDimensions: `${sp.brief.widthFt} × ${sp.brief.lengthFt} ft`,
      floors: sp.plan.floors,
      builtUpAreaSqFt: sp.plan.builtUpAreaSqFt,
      estimatedBudgetInr: sp.estimate.totalEstimatedCostInr,
      actualExpensesInr: 0,
      plannedExpensesToDateInr: 0,
      estimatedDurationDays: sp.timeline.totalDurationDays,
      estimatedWorkingDays: Math.round(sp.timeline.totalDurationMonths * 26),
      estimatedCompletionDate:
        sp.timeline.completionDate ||
        new Date(Date.now() + sp.timeline.totalDurationMonths * 30 * 86400000)
          .toISOString()
          .slice(0, 10),
      plannedProgressPct: 5,
      actualProgressPct: 3,
      projectStatus: 'Planning',
      currentStage: 'Site survey',
      interiorStatus: 'Concept Ready',
      delayDays: 0,
      stages: createDefault14Stages(0),
      materialRequirements: [
        { category: 'Cement', required: `${Math.round(sp.plan.builtUpAreaSqFt * 0.42)} Bags`, delivered: '0 Bags', shortage: false },
        { category: 'Steel', required: `${((sp.plan.builtUpAreaSqFt * 4.1) / 1000).toFixed(1)} Tonnes`, delivered: '0 Tonnes', shortage: false },
      ],
      labourRequirements: [
        { category: 'Civil engineers', requiredHeadcount: 1, deployedHeadcount: 1, shortage: false },
        { category: 'Masons', requiredHeadcount: 5, deployedHeadcount: 5, shortage: false },
      ],
      sitePhotos: [],
      documents: [{ id: `doc-${sp.id}`, title: 'Preliminary 2D/3D Studio Brief', type: 'Design Brief', uploadedAt: sp.createdAt }],
      qualityReports: [],
      issues: [],
      archived: false,
      createdAt: sp.createdAt,
      updatedAt: sp.updatedAt,
    };
    stored.unshift(created);
    changed = true;
  }

  if (changed) {
    writeJson(FILES.projects, stored);
  }
  return stored;
}

export function upsertManagedProject(
  input: Partial<ManagedProjectRecord> & { id?: string; name: string },
  actor: AdminAccountDTO,
  reason = 'Project management update'
): ManagedProjectRecord {
  const list = listManagedProjects();
  const now = new Date().toISOString();
  if (input.id) {
    const idx = list.findIndex((p) => p.id === input.id);
    if (idx >= 0) {
      const prev = { ...list[idx] };
      list[idx] = {
        ...prev,
        ...input,
        updatedAt: now,
      };
      writeJson(FILES.projects, list);
      appendAdminActivityLog({
        admin: actor,
        action: 'Updated Project / Construction Record',
        module: 'Project & Construction Management',
        targetType: 'project',
        targetId: list[idx].id,
        targetLabel: list[idx].name,
        previousValue: { status: prev.projectStatus, stage: prev.currentStage, progress: prev.actualProgressPct },
        updatedValue: input,
        reason,
      });
      return list[idx];
    }
  }

  const created: ManagedProjectRecord = {
    id: input.id || `PRJ-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
    name: input.name.trim(),
    userId: input.userId || 'admin-managed',
    userName: input.userName || 'Platform Client',
    userEmail: input.userEmail || 'client@realhouz.in',
    propertyId: input.propertyId,
    propertyLocation: input.propertyLocation || 'Kokapet, Rangareddy',
    assignedBuilderId: input.assignedBuilderId,
    assignedBuilderName: input.assignedBuilderName,
    assignedArchitect: input.assignedArchitect,
    buildingType: input.buildingType || 'Residential villa',
    architecturalStyle: input.architecturalStyle || 'Modern',
    plotDimensions: input.plotDimensions || '40 × 50 ft',
    floors: Number(input.floors || 2),
    builtUpAreaSqFt: Number(input.builtUpAreaSqFt || 2800),
    estimatedBudgetInr: Number(input.estimatedBudgetInr || 6800000),
    actualExpensesInr: Number(input.actualExpensesInr || 0),
    plannedExpensesToDateInr: Number(input.plannedExpensesToDateInr || 0),
    estimatedDurationDays: Number(input.estimatedDurationDays || 270),
    estimatedWorkingDays: Number(input.estimatedWorkingDays || 234),
    estimatedCompletionDate:
      input.estimatedCompletionDate ||
      new Date(Date.now() + 270 * 86400000).toISOString().slice(0, 10),
    plannedProgressPct: Number(input.plannedProgressPct || 10),
    actualProgressPct: Number(input.actualProgressPct || 10),
    projectStatus: input.projectStatus || 'Under Construction',
    currentStage: (input.currentStage as ConstructionStage14) || 'Foundation',
    interiorStatus: input.interiorStatus || 'Not Started',
    delayDays: Number(input.delayDays || 0),
    delayReason: input.delayReason,
    stages: input.stages ?? createDefault14Stages(3),
    materialRequirements: input.materialRequirements ?? [
      { category: 'Cement', required: '1,180 Bags', delivered: '420 Bags', shortage: false },
      { category: 'Steel', required: '11.5 Tonnes', delivered: '4.5 Tonnes', shortage: false },
    ],
    labourRequirements: input.labourRequirements ?? [
      { category: 'Civil engineers', requiredHeadcount: 1, deployedHeadcount: 1, shortage: false },
      { category: 'Masons', requiredHeadcount: 6, deployedHeadcount: 6, shortage: false },
      { category: 'General workers', requiredHeadcount: 10, deployedHeadcount: 10, shortage: false },
    ],
    sitePhotos: input.sitePhotos ?? [],
    documents: input.documents ?? [],
    qualityReports: input.qualityReports ?? [],
    issues: input.issues ?? [],
    archived: false,
    createdAt: now,
    updatedAt: now,
  };
  list.unshift(created);
  writeJson(FILES.projects, list);
  appendAdminActivityLog({
    admin: actor,
    action: 'Created Construction Project Tracker',
    module: 'Project & Construction Management',
    targetType: 'project',
    targetId: created.id,
    targetLabel: created.name,
    updatedValue: created,
    reason,
  });
  return created;
}

export function listBuilders(): BuilderRecord[] {
  return readJson<BuilderRecord[]>(FILES.builders, getDefaultBuilders, true);
}

export function upsertBuilder(
  input: Partial<BuilderRecord> & { companyName: string },
  actor: AdminAccountDTO,
  reason = 'Builder directory management'
): BuilderRecord {
  const list = listBuilders();
  const now = new Date().toISOString();
  if (input.id) {
    const idx = list.findIndex((b) => b.id === input.id);
    if (idx >= 0) {
      const prev = { ...list[idx] };
      list[idx] = { ...prev, ...input, updatedAt: now };
      writeJson(FILES.builders, list);
      appendAdminActivityLog({
        admin: actor,
        action: 'Updated Builder / Contractor',
        module: 'Builder Management',
        targetType: 'builder',
        targetId: list[idx].id,
        targetLabel: list[idx].companyName,
        previousValue: prev,
        updatedValue: input,
        reason,
      });
      return list[idx];
    }
  }
  const created: BuilderRecord = {
    id: `bld-${crypto.randomUUID().slice(0, 8)}`,
    companyName: input.companyName.trim(),
    roleType: input.roleType || 'Builder',
    contactPerson: input.contactPerson || 'Principal Engineer',
    email: (input.email || 'contact@builder.in').trim().toLowerCase(),
    phone: input.phone || '+91 98490 00000',
    officeLocation: input.officeLocation || 'Hyderabad, Telangana',
    serviceLocations: input.serviceLocations ?? ['Hyderabad', 'Rangareddy'],
    experienceYears: Number(input.experienceYears ?? 5),
    specializations: input.specializations ?? ['Independent Houses'],
    registrationDetails: input.registrationDetails || 'Pending License Verification',
    documents: input.documents ?? [{ name: 'Company Registration & GST', status: 'Pending' }],
    completedProjects: Number(input.completedProjects ?? 0),
    ongoingProjects: Number(input.ongoingProjects ?? 0),
    minRateSqFt: Number(input.minRateSqFt ?? 1750),
    maxRateSqFt: Number(input.maxRateSqFt ?? 2650),
    rating: Number(input.rating ?? 4.5),
    complaintsCount: 0,
    verificationStatus: input.verificationStatus || 'Pending',
    accountStatus: input.accountStatus || 'Active',
    recommendationEligible: Boolean(input.recommendationEligible ?? false),
    quotationsCount: 0,
    createdAt: now,
    updatedAt: now,
  };
  list.unshift(created);
  writeJson(FILES.builders, list);
  appendAdminActivityLog({
    admin: actor,
    action: 'Added Builder / Contractor',
    module: 'Builder Management',
    targetType: 'builder',
    targetId: created.id,
    targetLabel: created.companyName,
    updatedValue: created,
    reason,
  });
  return created;
}

export function listMaterials(): ConstructionMaterialRecord[] {
  return readJson<ConstructionMaterialRecord[]>(FILES.materials, getDefaultMaterialsCatalog, true);
}

export function upsertMaterial(
  input: Partial<ConstructionMaterialRecord> & { name: string },
  actor: AdminAccountDTO,
  reason = 'Material catalog & rate update'
): ConstructionMaterialRecord {
  const list = listMaterials();
  const now = new Date().toISOString();
  if (input.id) {
    const idx = list.findIndex((m) => m.id === input.id);
    if (idx >= 0) {
      const prev = { ...list[idx] };
      const priceChanged = input.pricePerUnit !== undefined && Number(input.pricePerUnit) !== prev.pricePerUnit;
      list[idx] = {
        ...prev,
        ...input,
        ...(input.pricePerUnit !== undefined ? { pricePerUnit: Number(input.pricePerUnit) } : {}),
        ...(priceChanged ? { lastPriceUpdate: now } : {}),
      };
      writeJson(FILES.materials, list);
      appendAdminActivityLog({
        admin: actor,
        action: priceChanged ? 'Updated Material Unit Price' : 'Updated Material Record',
        module: 'Material Management',
        targetType: 'material',
        targetId: list[idx].id,
        targetLabel: list[idx].name,
        previousValue: prev,
        updatedValue: input,
        reason,
      });
      return list[idx];
    }
  }

  const created: ConstructionMaterialRecord = {
    id: `mat-${crypto.randomUUID().slice(0, 8)}`,
    name: input.name.trim(),
    category: input.category || 'Cement',
    brand: input.brand || 'Verified Brand',
    grade: input.grade || 'IS Standard',
    qualityLevel: input.qualityLevel || 'Standard',
    unit: input.unit || 'Unit',
    pricePerUnit: Math.max(0, Number(input.pricePerUnit ?? 100)),
    supplierName: input.supplierName || 'Telangana Building Supplier',
    supplierPhone: input.supplierPhone || '+91 40 2300 0000',
    availableLocations: input.availableLocations ?? ['Hyderabad', 'Rangareddy'],
    availability: input.availability || 'In Stock',
    suitableBuildingTypes: input.suitableBuildingTypes ?? ['Independent house', 'Residential villa'],
    climateSuitability: input.climateSuitability || 'Telangana Semi-Arid Climate',
    recommendedAlternatives: input.recommendedAlternatives ?? [],
    archived: Boolean(input.archived ?? false),
    lastPriceUpdate: now,
  };
  list.unshift(created);
  writeJson(FILES.materials, list);
  appendAdminActivityLog({
    admin: actor,
    action: 'Added Construction Material',
    module: 'Material Management',
    targetType: 'material',
    targetId: created.id,
    targetLabel: created.name,
    updatedValue: created,
    reason,
  });
  return created;
}

export function listLabourCategories(): LabourCategoryRecord[] {
  return readJson<LabourCategoryRecord[]>(FILES.labour, getDefaultLabourCategories, true);
}

export function updateLabourCategory(
  id: string,
  patch: Partial<LabourCategoryRecord>,
  actor: AdminAccountDTO,
  reason = 'Indicative labour rate configuration update'
): LabourCategoryRecord | null {
  const list = listLabourCategories();
  const idx = list.findIndex((l) => l.id === id);
  if (idx < 0) return null;
  const prev = { ...list[idx] };
  list[idx] = {
    ...prev,
    ...patch,
    ...(patch.dailyRateInr !== undefined ? { dailyRateInr: Number(patch.dailyRateInr) } : {}),
    ...(patch.hyderabadRateInr !== undefined ? { hyderabadRateInr: Number(patch.hyderabadRateInr) } : {}),
    ...(patch.districtRateInr !== undefined ? { districtRateInr: Number(patch.districtRateInr) } : {}),
    updatedAt: new Date().toISOString(),
  };
  writeJson(FILES.labour, list);
  appendAdminActivityLog({
    admin: actor,
    action: 'Updated Labour Rate & Parameters',
    module: 'Labour Management',
    targetType: 'labour_category',
    targetId: id,
    targetLabel: list[idx].category,
    previousValue: prev,
    updatedValue: patch,
    reason,
  });
  return list[idx];
}

// ============================================================================
// 8. VISITS, BOOKINGS & TRANSACTIONS, AI LOGS, REVIEWS, SUPPORT, NOTIFICATIONS, CMS
// ============================================================================
export function listPropertyVisits(): PropertyVisitRecord[] {
  return readJson<PropertyVisitRecord[]>(FILES.visits, () => []);
}

export function upsertPropertyVisit(
  input: Partial<PropertyVisitRecord> & { propertyId: string; propertyName: string; userName: string },
  actor?: AdminAccountDTO
): PropertyVisitRecord {
  const list = listPropertyVisits();
  const now = new Date().toISOString();
  if (input.id) {
    const idx = list.findIndex((v) => v.id === input.id);
    if (idx >= 0) {
      const prev = { ...list[idx] };
      list[idx] = { ...prev, ...input, updatedAt: now };
      writeJson(FILES.visits, list);
      if (actor) {
        appendAdminActivityLog({
          admin: actor,
          action: `Updated Visit (${list[idx].status})`,
          module: 'Property Visits',
          targetType: 'visit',
          targetId: list[idx].id,
          targetLabel: `${list[idx].propertyName} · ${list[idx].userName}`,
          previousValue: prev,
          updatedValue: input,
        });
      }
      return list[idx];
    }
  }
  const created: PropertyVisitRecord = {
    id: `VST-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
    userId: input.userId || 'guest',
    userName: input.userName,
    userEmail: input.userEmail || 'user@realhouz.in',
    userPhone: input.userPhone || '+91 98000 00000',
    sellerId: input.sellerId,
    sellerName: input.sellerName || 'Assigned Seller',
    sellerEmail: input.sellerEmail || 'seller@realhouz.in',
    propertyId: input.propertyId,
    propertyName: input.propertyName,
    propertyLocality: input.propertyLocality || 'Telangana',
    scheduledDate: input.scheduledDate || now.slice(0, 10),
    scheduledTime: input.scheduledTime || '10:30 AM',
    visitType: input.visitType || 'Physical',
    status: input.status || 'Requested',
    notes: input.notes,
    sellerReply: input.sellerReply,
    sellerResponseHours: input.sellerResponseHours,
    userFeedback: input.userFeedback,
    createdAt: now,
    updatedAt: now,
  };
  list.unshift(created);
  writeJson(FILES.visits, list);
  return created;
}

export function listBookingsAndTransactions(): BookingTransactionRecord[] {
  return readJson<BookingTransactionRecord[]>(FILES.bookings, () => []);
}

export function upsertBookingRecord(
  input: Partial<BookingTransactionRecord> & { propertyId: string; propertyName: string; userName: string },
  actor: AdminAccountDTO,
  reason = 'Booking & transaction ledger update'
): BookingTransactionRecord {
  const list = listBookingsAndTransactions();
  const now = new Date().toISOString();
  if (input.id) {
    const idx = list.findIndex((b) => b.id === input.id);
    if (idx >= 0) {
      const prev = { ...list[idx] };
      list[idx] = { ...prev, ...input, updatedAt: now };
      writeJson(FILES.bookings, list);
      appendAdminActivityLog({
        admin: actor,
        action: `Updated Booking / Transaction (${list[idx].paymentStatus})`,
        module: 'Bookings & Transactions',
        targetType: 'booking',
        targetId: list[idx].id,
        targetLabel: `${list[idx].id} · ${list[idx].propertyName}`,
        previousValue: prev,
        updatedValue: input,
        reason,
      });
      return list[idx];
    }
  }
  const id = `BKG-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
  const created: BookingTransactionRecord = {
    id,
    userId: input.userId || 'buyer-record',
    userName: input.userName,
    userEmail: input.userEmail || 'buyer@realhouz.in',
    sellerId: input.sellerId,
    sellerName: input.sellerName || 'Verified Seller',
    propertyId: input.propertyId,
    propertyName: input.propertyName,
    bookingAmountInr: Math.max(0, Number(input.bookingAmountInr ?? 100000)),
    transactionId: input.transactionId || `TXN-RHZ-${Date.now().toString().slice(-8)}`,
    paymentDate: input.paymentDate || now,
    paymentMethod: input.paymentMethod || 'NEFT / RTGS',
    paymentStatus: input.paymentStatus || 'Pending',
    bookingStatus: input.bookingStatus || 'Reserved',
    refundStatus: input.refundStatus || 'None',
    milestoneStage: input.milestoneStage,
    invoiceNumber: `INV-RHZ-${new Date().getFullYear()}-${String(list.length + 1).padStart(4, '0')}`,
    disputeReason: input.disputeReason,
    verifiedReference: Boolean(input.verifiedReference ?? false),
    createdAt: now,
    updatedAt: now,
  };
  list.unshift(created);
  writeJson(FILES.bookings, list);
  appendAdminActivityLog({
    admin: actor,
    action: 'Recorded Property Booking Reference',
    module: 'Bookings & Transactions',
    targetType: 'booking',
    targetId: created.id,
    targetLabel: `${created.id} · ${created.propertyName}`,
    updatedValue: created,
    reason,
  });
  return created;
}

export function listAiUsageLogs(): AiUsageLogRecord[] {
  return readJson<AiUsageLogRecord[]>(FILES.aiLogs, () => []);
}

export function isAiFeatureEnabled(featureId: AiFeatureId): boolean {
  const settings = getPlatformSettings();
  if (!settings.ai.globalEnabled) return false;
  const cfg = settings.ai.features.find((f) => f.id === featureId);
  return cfg ? cfg.enabled : true;
}

export function recordAiUsageLog(entry: Omit<AiUsageLogRecord, 'id' | 'createdAt'>): AiUsageLogRecord {
  const list = listAiUsageLogs();
  const item: AiUsageLogRecord = {
    ...entry,
    id: `AI-${crypto.randomUUID().slice(0, 10).toUpperCase()}`,
    createdAt: new Date().toISOString(),
  };
  list.unshift(item);
  writeJson(FILES.aiLogs, list.slice(0, 1500));
  return item;
}

export function listPlatformReviews(): PlatformReviewRecord[] {
  return readJson<PlatformReviewRecord[]>(FILES.reviews, () => []);
}

export function createUserReview(input: {
  userId: string;
  userName: string;
  entityType: PlatformReviewRecord['entityType'];
  entityId: string;
  entityName: string;
  rating: number;
  content: string;
}): PlatformReviewRecord {
  const list = listPlatformReviews();
  const duplicateRecent = list.some(
    (r) => r.userId === input.userId && r.entityId === input.entityId
  );
  const created: PlatformReviewRecord = {
    id: `REV-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
    userId: input.userId,
    userName: input.userName,
    entityType: input.entityType,
    entityId: input.entityId,
    entityName: input.entityName,
    rating: Math.min(5, Math.max(1, Math.round(input.rating))),
    content: input.content.trim(),
    submissionDate: new Date().toISOString(),
    reportStatus: duplicateRecent ? 'Fake Rating Suspected' : 'None',
    suspiciousPattern: duplicateRecent ? 'Repeated rating submission by same user for same entity' : undefined,
    moderationStatus: 'Pending',
  };
  list.unshift(created);
  writeJson(FILES.reviews, list);
  return created;
}

export function moderatePlatformReview(
  reviewId: string,
  decision: PlatformReviewRecord['moderationStatus'],
  reason: string,
  actor: AdminAccountDTO
): PlatformReviewRecord | null {
  // Strictly forbid fabricating reviews or modifying user rating/content
  const list = listPlatformReviews();
  const idx = list.findIndex((r) => r.id === reviewId);
  if (idx < 0) return null;
  const prev = { ...list[idx] };
  list[idx] = {
    ...prev,
    moderationStatus: decision,
    moderationReason: reason,
    moderatedBy: actor.fullName,
    moderatedAt: new Date().toISOString(),
  };
  writeJson(FILES.reviews, list);
  appendAdminActivityLog({
    admin: actor,
    action: `Moderated Review (${decision})`,
    module: 'Reviews & Ratings',
    targetType: 'review',
    targetId: reviewId,
    targetLabel: `${prev.entityName} (${prev.rating}★ by ${prev.userName})`,
    previousValue: { moderationStatus: prev.moderationStatus },
    updatedValue: { moderationStatus: decision },
    reason,
  });
  return list[idx];
}

export function listSupportTickets(): SupportTicketRecord[] {
  return readJson<SupportTicketRecord[]>(FILES.tickets, () => []);
}

export function createSupportTicket(input: {
  requesterId: string;
  requesterName: string;
  requesterEmail: string;
  requesterRole?: 'buyer' | 'seller' | 'professional' | 'guest';
  professionalRegistrationId?: string;
  firmName?: string;
  relatedModule?: string;
  additionalComments?: string;
  category: SupportTicketRecord['category'];
  subject: string;
  description: string;
  priority?: SupportTicketRecord['priority'];
  status?: SupportTicketRecord['status'];
  evidenceFiles?: string[];
  attachmentRefs?: SupportTicketRecord['attachmentRefs'];
}): SupportTicketRecord {
  const list = listSupportTickets();
  const now = new Date().toISOString();
  const isPro = input.requesterRole === 'professional';
  const ticket: SupportTicketRecord = {
    id: `TKT-${Date.now().toString(36).toUpperCase().slice(-5)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`,
    requesterId: input.requesterId,
    requesterName: input.requesterName.trim(),
    requesterEmail: input.requesterEmail.trim().toLowerCase(),
    requesterRole: input.requesterRole || 'buyer',
    ...(input.professionalRegistrationId ? { professionalRegistrationId: input.professionalRegistrationId } : {}),
    ...(input.firmName ? { firmName: input.firmName } : {}),
    ...(input.relatedModule ? { relatedModule: input.relatedModule } : {}),
    ...(input.additionalComments ? { additionalComments: input.additionalComments } : {}),
    category: input.category,
    subject: input.subject.trim(),
    description: input.description.trim(),
    evidenceFiles: input.evidenceFiles ?? [],
    attachmentRefs: input.attachmentRefs ?? [],
    priority:
      input.priority ||
      (input.category === 'Fake property listing' || input.category === 'Payment issue' ? 'High' : 'Medium'),
    status: input.status || (isPro ? 'Submitted' : 'Open'),
    escalated: false,
    conversation: [
      {
        id: crypto.randomUUID(),
        senderName: input.requesterName.trim(),
        senderRole: isPro ? 'professional' : 'user',
        message: input.additionalComments
          ? `${input.description.trim()}\n\nAdditional Comments: ${input.additionalComments.trim()}`
          : input.description.trim(),
        ...(input.attachmentRefs?.length ? { attachmentRefs: input.attachmentRefs } : {}),
        timestamp: now,
      },
    ],
    internalNotes: [],
    createdAt: now,
    updatedAt: now,
  };
  list.unshift(ticket);
  writeJson(FILES.tickets, list);
  return ticket;
}

export function addProfessionalReplyToTicket(input: {
  ticketId: string;
  professionalId: string;
  professionalName: string;
  message: string;
}): SupportTicketRecord | null {
  const list = listSupportTickets();
  const idx = list.findIndex(
    (t) => t.id === input.ticketId && t.requesterId === input.professionalId
  );
  if (idx < 0) return null;
  const cur = list[idx];
  const now = new Date().toISOString();
  const nextStatus: SupportTicketRecord['status'] =
    cur.status === 'Waiting for Professional' || cur.status === 'Awaiting Response'
      ? 'Under Review'
      : cur.status === 'Resolved' || cur.status === 'Closed'
        ? 'Reopened'
        : cur.status;
  list[idx] = {
    ...cur,
    status: nextStatus,
    conversation: [
      ...cur.conversation,
      {
        id: crypto.randomUUID(),
        senderName: input.professionalName,
        senderRole: 'professional',
        message: input.message.trim(),
        timestamp: now,
      },
    ],
    updatedAt: now,
  };
  writeJson(FILES.tickets, list);
  return list[idx];
}

export function updateSupportTicketByAdmin(
  ticketId: string,
  patch: {
    status?: SupportTicketRecord['status'];
    priority?: SupportTicketRecord['priority'];
    assignedAdmin?: string;
    escalated?: boolean;
    replyMessage?: string;
    internalNote?: string;
  },
  actor: AdminAccountDTO
): SupportTicketRecord | null {
  const list = listSupportTickets();
  const idx = list.findIndex((t) => t.id === ticketId);
  if (idx < 0) return null;
  const cur = list[idx];
  const now = new Date().toISOString();

  const nextConv = patch.replyMessage
    ? [
        ...cur.conversation,
        {
          id: crypto.randomUUID(),
          senderName: actor.fullName,
          senderRole: 'admin' as const,
          message: patch.replyMessage.trim(),
          timestamp: now,
        },
      ]
    : cur.conversation;

  const nextNotes = patch.internalNote
    ? [
        ...cur.internalNotes,
        {
          id: crypto.randomUUID(),
          adminName: actor.fullName,
          note: patch.internalNote.trim(),
          timestamp: now,
        },
      ]
    : cur.internalNotes;

  list[idx] = {
    ...cur,
    ...(patch.status !== undefined ? { status: patch.status } : {}),
    ...(patch.priority !== undefined ? { priority: patch.priority } : {}),
    ...(patch.assignedAdmin !== undefined ? { assignedAdmin: patch.assignedAdmin } : {}),
    ...(patch.escalated !== undefined ? { escalated: patch.escalated } : {}),
    conversation: nextConv,
    internalNotes: nextNotes,
    updatedAt: now,
  };
  writeJson(FILES.tickets, list);

  appendAdminActivityLog({
    admin: actor,
    action: patch.status ? `Ticket ${ticketId} -> ${patch.status}` : `Updated Support Ticket ${ticketId}`,
    module: 'Complaints & Support',
    targetType: 'support_ticket',
    targetId: ticketId,
    targetLabel: cur.subject,
    previousValue: { status: cur.status, priority: cur.priority },
    updatedValue: patch,
  });

  return list[idx];
}

export function listPlatformNotifications(): PlatformNotificationRecord[] {
  return readJson<PlatformNotificationRecord[]>(FILES.notifications, () => []);
}

export function createPlatformNotification(
  input: {
    audience: PlatformNotificationRecord['audience'];
    targetEmails?: string[];
    notificationType: PlatformNotificationRecord['notificationType'];
    channels: Array<'in_app' | 'email' | 'sms'>;
    promotional?: boolean;
    title: string;
    message: string;
    scheduledFor?: string;
    deliveryStatus?: PlatformNotificationRecord['deliveryStatus'];
    errorMessage?: string;
  },
  actor: AdminAccountDTO
): PlatformNotificationRecord {
  const list = listPlatformNotifications();
  const settings = getPlatformSettings();
  const users = listAllLocalUsersSafe();
  const sellers = listSellerRegistrations();
  const builders = listBuilders();

  let resolvedEmails: string[] = input.targetEmails ?? [];
  if (input.audience === 'All users') {
    resolvedEmails = users
      .filter((u) => !input.promotional || !settings.notifications.respectPromotionalOptOut || u.communicationPreferences?.promotional !== false)
      .map((u) => u.email);
  } else if (input.audience === 'All sellers') {
    resolvedEmails = sellers.map((s) => s.email);
  } else if (input.audience === 'Approved sellers') {
    resolvedEmails = sellers.filter((s) => s.status === 'Accepted').map((s) => s.email);
  } else if (input.audience === 'Pending sellers') {
    resolvedEmails = sellers.filter((s) => s.status === 'Pending').map((s) => s.email);
  } else if (input.audience === 'Users with active projects') {
    resolvedEmails = Array.from(new Set(listManagedProjects().map((p) => p.userEmail)));
  } else if (input.audience === 'Builders and contractors') {
    resolvedEmails = builders.map((b) => b.email);
  }

  const recipientCount = Math.max(1, resolvedEmails.length);
  const created: PlatformNotificationRecord = {
    id: `NTF-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
    audience: input.audience,
    targetEmails: resolvedEmails,
    notificationType: input.notificationType,
    channels: input.channels,
    promotional: Boolean(input.promotional),
    title: input.title.trim(),
    message: input.message.trim(),
    scheduledFor: input.scheduledFor,
    deliveryStatus:
      input.deliveryStatus ??
      (input.scheduledFor && new Date(input.scheduledFor) > new Date() ? 'Scheduled' : 'Sent'),
    recipientCount,
    readCount: 0,
    unreadCount: recipientCount,
    errorMessage: input.errorMessage,
    createdBy: actor.fullName,
    createdAt: new Date().toISOString(),
  };
  list.unshift(created);
  writeJson(FILES.notifications, list);

  appendAdminActivityLog({
    admin: actor,
    action: `Dispatched Notification (${created.audience})`,
    module: 'Notifications',
    targetType: 'notification',
    targetId: created.id,
    targetLabel: created.title,
    updatedValue: { audience: created.audience, channels: created.channels, recipients: recipientCount },
  });
  return created;
}

export function listEmailTemplates(): EmailTemplateRecord[] {
  return readJson<EmailTemplateRecord[]>(FILES.emailTemplates, getDefaultEmailTemplates, true);
}

export function updateEmailTemplate(
  idOrSlug: string,
  patch: { subject?: string; bodyText?: string },
  actor: AdminAccountDTO
): EmailTemplateRecord | null {
  const list = listEmailTemplates();
  const idx = list.findIndex((t) => t.id === idOrSlug || t.slug === idOrSlug);
  if (idx < 0) return null;
  const prev = { ...list[idx] };
  list[idx] = {
    ...prev,
    ...(patch.subject !== undefined ? { subject: patch.subject.trim() } : {}),
    ...(patch.bodyText !== undefined ? { bodyText: patch.bodyText } : {}),
    updatedBy: actor.fullName,
    updatedAt: new Date().toISOString(),
  };
  writeJson(FILES.emailTemplates, list);
  appendAdminActivityLog({
    admin: actor,
    action: 'Updated Automated Email Template',
    module: 'Email Templates',
    targetType: 'email_template',
    targetId: list[idx].slug,
    targetLabel: list[idx].name,
    previousValue: { subject: prev.subject },
    updatedValue: { subject: list[idx].subject },
  });
  return list[idx];
}

export function listCmsSections(): WebsiteCmsSectionRecord[] {
  return readJson<WebsiteCmsSectionRecord[]>(FILES.cms, getDefaultCmsSections, true);
}

export function updateCmsSection(
  key: string,
  patch: {
    status?: WebsiteCmsSectionRecord['status'];
    fields?: Record<string, any>;
    restoreVersionId?: string;
  },
  actor: AdminAccountDTO
): WebsiteCmsSectionRecord | null {
  const list = listCmsSections();
  const idx = list.findIndex((s) => s.key === key);
  if (idx < 0) return null;
  const cur = list[idx];
  const now = new Date().toISOString();

  if (patch.restoreVersionId) {
    const targetVer = cur.versions.find((v) => v.versionId === patch.restoreVersionId);
    if (!targetVer) return null;
    list[idx] = {
      ...cur,
      fields: targetVer.fields,
      status: 'Published',
      versions: [
        {
          versionId: `ver-${Date.now().toString(36)}`,
          savedAt: now,
          savedBy: actor.fullName,
          status: cur.status,
          fields: cur.fields,
        },
        ...cur.versions,
      ].slice(0, 20),
      updatedBy: actor.fullName,
      updatedAt: now,
    };
  } else {
    list[idx] = {
      ...cur,
      status: patch.status ?? cur.status,
      fields: patch.fields ? { ...cur.fields, ...patch.fields } : cur.fields,
      versions: [
        {
          versionId: `ver-${Date.now().toString(36)}`,
          savedAt: now,
          savedBy: actor.fullName,
          status: cur.status,
          fields: cur.fields,
        },
        ...cur.versions,
      ].slice(0, 20),
      updatedBy: actor.fullName,
      updatedAt: now,
    };
  }

  writeJson(FILES.cms, list);
  appendAdminActivityLog({
    admin: actor,
    action: patch.restoreVersionId
      ? `Restored CMS Version (${patch.restoreVersionId})`
      : `Updated Website Content (${list[idx].status})`,
    module: 'Website CMS',
    targetType: 'cms_section',
    targetId: key,
    targetLabel: cur.title,
    updatedValue: { status: list[idx].status },
  });
  return list[idx];
}

// ============================================================================
// 9. FRAUD & SUSPICIOUS ACTIVITY DETECTION QUEUE + SEARCH METRICS + BACKUPS
// ============================================================================
export function createFraudAlert(
  input: Omit<FraudAlertRecord, 'id' | 'status' | 'createdAt' | 'updatedAt'>
): FraudAlertRecord {
  const list = readJson<FraudAlertRecord[]>(FILES.fraud, () => []);
  const exists = list.find(
    (f) => f.entityId === input.entityId && f.category === input.category && f.status === 'Pending Review'
  );
  if (exists) return exists;
  const now = new Date().toISOString();
  const created: FraudAlertRecord = {
    ...input,
    id: `FRD-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
    status: 'Pending Review',
    createdAt: now,
    updatedAt: now,
  };
  list.unshift(created);
  writeJson(FILES.fraud, list);
  return created;
}

export function listFraudAlerts(): FraudAlertRecord[] {
  // Dynamically scan real records for suspicious indicators without auto-banning anyone
  const sellers = listSellerRegistrations();
  const phoneMap = new Map<string, string[]>();
  for (const s of sellers) {
    const cleanPhone = s.phone.replace(/\D/g, '');
    if (!cleanPhone) continue;
    phoneMap.set(cleanPhone, [...(phoneMap.get(cleanPhone) ?? []), `${s.name} (${s.email})`]);
  }
  for (const [phone, names] of phoneMap.entries()) {
    if (names.length > 1) {
      createFraudAlert({
        category: 'Duplicate seller account',
        severity: 'Medium',
        entityType: 'seller',
        entityId: phone,
        entityLabel: names.join(', '),
        summary: `Multiple seller registrations share phone number ${phone}. Manual review required.`,
        indicators: names,
      });
    }
  }

  const properties = listAllAdminProperties();
  for (const p of properties) {
    if (p.duplicateFlag && !p.sample) {
      createFraudAlert({
        category: 'Duplicate property listing',
        severity: 'Medium',
        entityType: 'property',
        entityId: p.id,
        entityLabel: `${p.name} (${p.locality})`,
        summary: 'Multiple listings share the exact property title and locality.',
        indicators: [`Seller: ${p.sellerEmail}`, `Price: ₹${p.price.toLocaleString('en-IN')}`],
      });
    }
    if (p.pricingAlert && !p.sample) {
      createFraudAlert({
        category: 'Suspicious property pricing',
        severity: 'High',
        entityType: 'property',
        entityId: p.id,
        entityLabel: `${p.name} (₹${p.pricePerSqFt}/sq.ft)`,
        summary: p.pricingAlert,
        indicators: [`Listed Price: ₹${p.price}`, `Area: ${p.plotAreaSqFt} sq.ft`],
      });
    }
  }

  const docs = listVerificationDocuments();
  for (const d of docs) {
    if (d.duplicateOfId) {
      createFraudAlert({
        category: 'Repeated document upload',
        severity: 'High',
        entityType: 'document',
        entityId: d.id,
        entityLabel: `${d.ownerName} · ${d.label}`,
        summary: `Uploaded document hash matches existing document ${d.duplicateOfId}.`,
        indicators: d.suspiciousIndicators,
      });
    } else if (d.suspiciousIndicators.length > 0 && d.ownerType === 'seller') {
      createFraudAlert({
        category: 'Potentially manipulated document',
        severity: 'Medium',
        entityType: 'document',
        entityId: d.id,
        entityLabel: `${d.ownerName} · ${d.label}`,
        summary: 'Assistive document inspection flagged file signature or metadata anomalies.',
        indicators: d.suspiciousIndicators,
      });
    }
  }

  return readJson<FraudAlertRecord[]>(FILES.fraud, () => []);
}

export function reviewFraudAlert(
  alertId: string,
  status: FraudAlertRecord['status'],
  notes: string,
  actor: AdminAccountDTO
): FraudAlertRecord | null {
  const list = readJson<FraudAlertRecord[]>(FILES.fraud, () => []);
  const idx = list.findIndex((f) => f.id === alertId);
  if (idx < 0) return null;
  list[idx] = {
    ...list[idx],
    status,
    reviewedBy: actor.fullName,
    reviewNotes: notes,
    updatedAt: new Date().toISOString(),
  };
  writeJson(FILES.fraud, list);
  appendAdminActivityLog({
    admin: actor,
    action: `Reviewed Fraud Alert (${status})`,
    module: 'Fraud Detection',
    targetType: 'fraud_alert',
    targetId: alertId,
    targetLabel: list[idx].entityLabel,
    updatedValue: { status, notes },
    reason: notes,
  });
  return list[idx];
}

export interface SearchTelemetryRecord {
  locations: Record<string, number>;
  propertyTypes: Record<string, number>;
  budgetRanges: Record<string, number>;
}

export function recordDiscoverSearchTelemetry(params: {
  query?: string;
  type?: string;
  maxBudget?: number;
}) {
  const current = readJson<SearchTelemetryRecord>(FILES.searchMetrics, () => ({
    locations: {},
    propertyTypes: {},
    budgetRanges: {},
  }));
  if (params.query && params.query.trim().length >= 2) {
    const key = params.query.trim();
    current.locations[key] = (current.locations[key] ?? 0) + 1;
  }
  if (params.type && params.type !== 'All') {
    current.propertyTypes[params.type] = (current.propertyTypes[params.type] ?? 0) + 1;
  }
  if (params.maxBudget && params.maxBudget > 0) {
    const label =
      params.maxBudget <= 5_000_000
        ? 'Under ₹50 L'
        : params.maxBudget <= 10_000_000
          ? '₹50 L – ₹1 Cr'
          : params.maxBudget <= 20_000_000
            ? '₹1 Cr – ₹2 Cr'
            : 'Above ₹2 Cr';
    current.budgetRanges[label] = (current.budgetRanges[label] ?? 0) + 1;
  }
  writeJson(FILES.searchMetrics, current);
}

export function listBackups(): BackupRecord[] {
  return readJson<BackupRecord[]>(FILES.backups, () => []);
}

export function createDatabaseBackup(
  actor: AdminAccountDTO,
  backupType: BackupRecord['backupType'] = 'Manual',
  notes = 'Full RealHouz operational data snapshot'
): BackupRecord {
  ensureDirs();
  const id = `BKP-${new Date().toISOString().replace(/[:.]/g, '-')}`;
  const snapshotPayload: Record<string, unknown> = {};
  const dataFiles = fs
    .readdirSync(DATA_ROOT)
    .filter((f) => f.endsWith('.json'));

  for (const f of dataFiles) {
    try {
      snapshotPayload[f] = JSON.parse(fs.readFileSync(path.join(DATA_ROOT, f), 'utf8'));
    } catch {
      // skip unreadable temp file
    }
  }

  const serialized = JSON.stringify(snapshotPayload, null, 2);
  const snapshotFilename = `${id}.json`;
  fs.writeFileSync(path.join(BACKUPS_DIR, snapshotFilename), serialized, 'utf8');

  const record: BackupRecord = {
    id,
    backupType,
    status: 'Completed',
    sizeBytes: Buffer.byteLength(serialized, 'utf8'),
    collectionsIncluded: dataFiles,
    snapshotFile: snapshotFilename,
    triggeredBy: actor.fullName,
    notes,
    createdAt: new Date().toISOString(),
  };

  const list = listBackups();
  list.unshift(record);
  writeJson(FILES.backups, list);

  appendAdminActivityLog({
    admin: actor,
    action: `Created Database Backup (${id})`,
    module: 'Backup & Recovery',
    targetType: 'backup',
    targetId: id,
    targetLabel: `${dataFiles.length} collections (${(record.sizeBytes / 1024).toFixed(1)} KB)`,
    reason: notes,
  });
  return record;
}

export function restoreDatabaseBackup(
  backupId: string,
  actor: AdminAccountDTO,
  reason: string
): { ok: boolean; restoredCollections: number; error?: string } {
  const backups = listBackups();
  const target = backups.find((b) => b.id === backupId);
  if (!target || !target.snapshotFile) {
    return { ok: false, restoredCollections: 0, error: 'Backup snapshot record not found.' };
  }
  const snapPath = path.resolve(BACKUPS_DIR, target.snapshotFile);
  if (!snapPath.startsWith(path.resolve(BACKUPS_DIR)) || !fs.existsSync(snapPath)) {
    return { ok: false, restoredCollections: 0, error: 'Backup snapshot file missing on disk.' };
  }

  // Create pre-restore safety snapshot automatically
  createDatabaseBackup(actor, 'Pre-Restore Snapshot', `Automatic safety snapshot prior to restoring ${backupId}`);

  const parsed = JSON.parse(fs.readFileSync(snapPath, 'utf8')) as Record<string, unknown>;
  let count = 0;
  for (const [filename, content] of Object.entries(parsed)) {
    // Never overwrite immutable audit logs or backups index during restore
    if (filename === 'admin-activity-logs.json' || filename === 'admin-backups.json') continue;
    if (!filename.endsWith('.json') || filename.includes('/') || filename.includes('\\')) continue;
    writeJson(path.join(DATA_ROOT, filename), content);
    count++;
  }

  appendAdminActivityLog({
    admin: actor,
    action: `Restored Database Snapshot (${backupId})`,
    module: 'Backup & Recovery',
    targetType: 'backup',
    targetId: backupId,
    targetLabel: `${count} collections restored`,
    reason,
  });

  return { ok: true, restoredCollections: count };
}

// ============================================================================
// 10. REAL DATABASE OVERVIEW METRICS, CHARTS, RECENT ACTIVITIES & HEALTH
// ============================================================================
export async function computeDashboardOverview(params?: {
  range?: 'today' | '7d' | '30d' | '3m' | '6m' | 'year' | 'custom';
  from?: string;
  to?: string;
}) {
  await hydrateSharedFiles([
    'users.json',
    'seller-registrations.json',
    'professionals.json',
    'admin-properties.json',
    'admin-property-overrides.json',
    'admin-managed-projects.json',
    'admin-visits.json',
    'admin-bookings.json',
    'admin-support-tickets.json',
    'admin-ai-logs.json',
    'admin-activity-logs.json',
    'admin-documents-meta.json',
    'admin-fraud-alerts.json',
    'admin-notifications.json',
    'studio-projects.json',
    'comparisons.json',
  ]);

  const now = new Date();
  const range = params?.range || '30d';
  let startMs = now.getTime() - 30 * 86400000;
  let endMs = now.getTime();

  if (range === 'today') startMs = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  else if (range === '7d') startMs = now.getTime() - 7 * 86400000;
  else if (range === '30d') startMs = now.getTime() - 30 * 86400000;
  else if (range === '3m') startMs = now.getTime() - 90 * 86400000;
  else if (range === '6m') startMs = now.getTime() - 180 * 86400000;
  else if (range === 'year') startMs = new Date(now.getFullYear(), 0, 1).getTime();
  else if (range === 'custom' && params?.from) {
    startMs = new Date(params.from).getTime();
    if (params.to) endMs = new Date(params.to).getTime() + 86399999;
  }

  const periodDuration = Math.max(86400000, endMs - startMs);
  const prevStartMs = startMs - periodDuration;

  const pctDelta = (curr: number, prev: number) => {
    if (prev === 0) return curr > 0 ? 100 : 0;
    return Math.round(((curr - prev) / prev) * 100);
  };

  const users = await listMergedAdminUsers();
  const sellers = listAdminSellers();
  const properties = listAllAdminProperties();
  const studioDesigns = listStudioProjects();
  const projects = listManagedProjects();
  const visits = listPropertyVisits();
  const bookings = listBookingsAndTransactions();
  const tickets = listSupportTickets();
  const aiLogs = listAiUsageLogs();
  const auditLogs = listAdminActivityLogs();
  const docs = listVerificationDocuments();
  const fraudAlerts = listFraudAlerts();

  const usersCurr = users.filter((u) => {
    const t = new Date(u.registrationDate).getTime();
    return t >= startMs && t <= endMs;
  }).length;
  const usersPrev = users.filter((u) => {
    const t = new Date(u.registrationDate).getTime();
    return t >= prevStartMs && t < startMs;
  }).length;

  const sellersCurr = sellers.filter((s) => {
    const t = new Date(s.registrationDate).getTime();
    return t >= startMs && t <= endMs;
  }).length;
  const sellersPrev = sellers.filter((s) => {
    const t = new Date(s.registrationDate).getTime();
    return t >= prevStartMs && t < startMs;
  }).length;

  const blockedAccounts =
    users.filter((u) => u.accountStatus === 'Blocked' || u.accountStatus === 'Suspended').length +
    sellers.filter((s) => s.accountStatus === 'Blocked' || s.accountStatus === 'Suspended').length;

  const summary = {
    totalRegisteredUsers: { count: users.length, changePct: pctDelta(usersCurr, usersPrev) },
    totalActiveUsers: {
      count: users.filter((u) => u.accountStatus === 'Active').length,
      changePct: pctDelta(usersCurr, usersPrev),
    },
    totalSellers: { count: sellers.length, changePct: pctDelta(sellersCurr, sellersPrev) },
    approvedSellers: {
      count: sellers.filter((s) => s.approvalStatus === 'Approved').length,
      changePct: 0,
    },
    pendingSellerRequests: {
      count: sellers.filter((s) => s.approvalStatus === 'Pending' || s.approvalStatus === 'Under Review').length,
      changePct: 0,
    },
    rejectedSellerRequests: {
      count: sellers.filter((s) => s.approvalStatus === 'Rejected').length,
      changePct: 0,
    },
    blockedAccounts: { count: blockedAccounts, changePct: 0 },
    totalPropertyListings: { count: properties.length, changePct: 0 },
    totalPlots: { count: properties.filter((p) => p.kind === 'plot').length, changePct: 0 },
    totalVillas: { count: properties.filter((p) => p.kind === 'villa').length, changePct: 0 },
    totalApartments: { count: properties.filter((p) => p.kind === 'apartment').length, changePct: 0 },
    totalCommercial: {
      count: properties.filter((p) => p.kind === 'office' || p.kind === 'shop' || p.category.includes('Commercial')).length,
      changePct: 0,
    },
    availableProperties: {
      count: properties.filter((p) => p.availabilityStatus === 'Available').length,
      changePct: 0,
    },
    soldProperties: {
      count: properties.filter((p) => p.availabilityStatus === 'Sold').length,
      changePct: 0,
    },
    rentedProperties: {
      count: properties.filter((p) => p.purpose === 'Rent' || p.availabilityStatus === 'Rented').length,
      changePct: 0,
    },
    pendingPropertyApprovals: {
      count: properties.filter((p) => p.publicationStatus === 'Pending Review').length,
      changePct: 0,
    },
    totalBuildingDesigns: { count: studioDesigns.length, changePct: 0 },
    totalSavedProjects: { count: projects.length, changePct: 0 },
    activeConstructionProjects: {
      count: projects.filter((p) => p.projectStatus === 'Under Construction' || p.projectStatus === 'Delayed').length,
      changePct: 0,
    },
    completedConstructionProjects: {
      count: projects.filter((p) => p.projectStatus === 'Completed').length,
      changePct: 0,
    },
    scheduledPropertyVisits: { count: visits.length, changePct: 0 },
    totalBookings: { count: bookings.length, changePct: 0 },
    totalTransactions: {
      count: bookings.filter((b) => b.paymentStatus === 'Completed').length,
      changePct: 0,
    },
    pendingComplaints: {
      count: tickets.filter((t) => t.status === 'Open' || t.status === 'In Progress' || t.status === 'Reopened').length,
      changePct: 0,
    },
  };

  // Real time-series buckets (6 intervals across selected date range)
  const bucketCount = 6;
  const stepMs = Math.max(3600000, Math.floor((endMs - startMs) / bucketCount));
  const registrationSeries = Array.from({ length: bucketCount }, (_, i) => {
    const bStart = startMs + i * stepMs;
    const bEnd = i === bucketCount - 1 ? endMs + 1 : bStart + stepMs;
    const label = new Date(bStart).toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
    return {
      label,
      users: users.filter((u) => {
        const t = new Date(u.registrationDate).getTime();
        return t >= bStart && t < bEnd;
      }).length,
      sellers: sellers.filter((s) => {
        const t = new Date(s.registrationDate).getTime();
        return t >= bStart && t < bEnd;
      }).length,
      properties: properties.filter((p) => {
        const t = new Date(p.listingDate).getTime();
        return t >= bStart && t < bEnd;
      }).length,
      designs: studioDesigns.filter((d) => {
        const t = new Date(d.createdAt).getTime();
        return t >= bStart && t < bEnd;
      }).length,
      visits: visits.filter((v) => {
        const t = new Date(v.createdAt).getTime();
        return t >= bStart && t < bEnd;
      }).length,
      bookings: bookings.filter((b) => {
        const t = new Date(b.createdAt).getTime();
        return t >= bStart && t < bEnd;
      }).length,
    };
  });

  // Property distribution by category (from real catalog + custom records)
  const categoryCounts: Record<string, number> = {};
  const locationCounts: Record<string, number> = {};
  const budgetBuckets: Record<string, number> = {
    'Under ₹50 L': 0,
    '₹50 L – ₹1 Cr': 0,
    '₹1 Cr – ₹2 Cr': 0,
    'Above ₹2 Cr': 0,
  };

  for (const p of properties) {
    categoryCounts[p.category] = (categoryCounts[p.category] ?? 0) + 1;
    locationCounts[p.locality] = (locationCounts[p.locality] ?? 0) + 1;
    if (p.purpose === 'Buy') {
      if (p.price <= 5_000_000) budgetBuckets['Under ₹50 L']++;
      else if (p.price <= 10_000_000) budgetBuckets['₹50 L – ₹1 Cr']++;
      else if (p.price <= 20_000_000) budgetBuckets['₹1 Cr – ₹2 Cr']++;
      else budgetBuckets['Above ₹2 Cr']++;
    }
  }

  const searchTelemetry = readJson<SearchTelemetryRecord>(FILES.searchMetrics, () => ({
    locations: {},
    propertyTypes: {},
    budgetRanges: {},
  }));

  const topLocations =
    Object.keys(searchTelemetry.locations).length > 0
      ? Object.entries(searchTelemetry.locations)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 6)
          .map(([label, value]) => ({ label, value }))
      : Object.entries(locationCounts)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 6)
          .map(([label, value]) => ({ label, value }));

  const preferredTypes =
    Object.keys(searchTelemetry.propertyTypes).length > 0
      ? Object.entries(searchTelemetry.propertyTypes).map(([label, value]) => ({ label, value }))
      : Object.entries(categoryCounts).map(([label, value]) => ({ label, value }));

  const popularBudgets =
    Object.keys(searchTelemetry.budgetRanges).length > 0
      ? Object.entries(searchTelemetry.budgetRanges).map(([label, value]) => ({ label, value }))
      : Object.entries(budgetBuckets).map(([label, value]) => ({ label, value }));

  // Recent real activities feed
  const recentActivities: Array<{
    id: string;
    category: string;
    title: string;
    subtitle: string;
    timestamp: string;
    section: string;
  }> = [
    ...users.slice(0, 5).map((u) => ({
      id: `act-u-${u.id}`,
      category: 'User Registration',
      title: `${u.name} joined RealHouz`,
      subtitle: `${u.email} · ${u.provider} Auth`,
      timestamp: u.registrationDate,
      section: 'users',
    })),
    ...sellers.slice(0, 5).map((s) => ({
      id: `act-s-${s.id}`,
      category: s.approvalStatus === 'Pending' ? 'Seller Approval Request' : 'Seller Registration',
      title: `${s.name} (${s.approvalStatus})`,
      subtitle: `${s.location} · ${s.email}`,
      timestamp: s.registrationDate,
      section: s.approvalStatus === 'Pending' ? 'seller-approvals' : 'sellers',
    })),
    ...getAdminCustomProperties().slice(0, 5).map((p) => ({
      id: `act-p-${p.id}`,
      category: p.publicationStatus === 'Pending Review' ? 'Property Approval Request' : 'Property Listing',
      title: `${p.name} (${p.publicationStatus})`,
      subtitle: `${p.locality}, ${p.district} · ₹${p.price.toLocaleString('en-IN')}`,
      timestamp: p.listingDate,
      section: p.publicationStatus === 'Pending Review' ? 'property-approvals' : 'properties',
    })),
    ...studioDesigns.slice(0, 4).map((d) => ({
      id: `act-d-${d.id}`,
      category: 'Saved Building Design',
      title: d.name,
      subtitle: `${d.brief.widthFt}×${d.brief.lengthFt} ft · ${d.plan.floors} flr`,
      timestamp: d.createdAt,
      section: 'studio',
    })),
    ...projects.slice(0, 4).map((pr) => ({
      id: `act-pr-${pr.id}`,
      category: 'Construction Project',
      title: `${pr.name} (${pr.projectStatus})`,
      subtitle: `Stage: ${pr.currentStage} · ${pr.actualProgressPct}% verified`,
      timestamp: pr.updatedAt,
      section: 'construction',
    })),
    ...visits.slice(0, 4).map((v) => ({
      id: `act-v-${v.id}`,
      category: 'Property Visit',
      title: `${v.propertyName} (${v.status})`,
      subtitle: `${v.userName} · ${v.scheduledDate}`,
      timestamp: v.createdAt,
      section: 'visits',
    })),
    ...tickets.slice(0, 4).map((t) => ({
      id: `act-t-${t.id}`,
      category: 'Support Ticket',
      title: `${t.subject} [${t.priority}]`,
      subtitle: `${t.requesterName} · ${t.status}`,
      timestamp: t.createdAt,
      section: 'support',
    })),
    ...auditLogs.slice(0, 6).map((a) => ({
      id: `act-a-${a.id}`,
      category: 'Admin Action',
      title: `${a.action} — ${a.targetLabel}`,
      subtitle: `${a.adminName} (${a.adminRole})`,
      timestamp: a.createdAt,
      section: 'activity-logs',
    })),
  ]
    .sort((a, b) => (a.timestamp < b.timestamp ? 1 : -1))
    .slice(0, 18);

  // Operational Admin Alerts & Platform Health
  const alerts: Array<{
    id: string;
    severity: 'critical' | 'warning' | 'info';
    title: string;
    detail: string;
    section: string;
  }> = [];

  if (summary.pendingSellerRequests.count > 0) {
    alerts.push({
      id: 'al-seller-pend',
      severity: 'warning',
      title: `${summary.pendingSellerRequests.count} Seller Approval Request(s) Pending`,
      detail: 'Identity and encumbrance documents await Verification Admin review.',
      section: 'seller-approvals',
    });
  }
  if (summary.pendingPropertyApprovals.count > 0) {
    alerts.push({
      id: 'al-prop-pend',
      severity: 'warning',
      title: `${summary.pendingPropertyApprovals.count} Property Listing(s) Awaiting Publication`,
      detail: 'Submitted seller listings require compliance & duplicate verification.',
      section: 'property-approvals',
    });
  }
  const expiringDocs = docs.filter((d) => d.status === 'Expired');
  if (expiringDocs.length > 0) {
    alerts.push({
      id: 'al-doc-exp',
      severity: 'critical',
      title: `${expiringDocs.length} Verification Document(s) Expired`,
      detail: 'Send renewal reminders or restrict listing verification badges.',
      section: 'documents',
    });
  }
  const activeFraud = fraudAlerts.filter((f) => f.status === 'Pending Review');
  if (activeFraud.length > 0) {
    alerts.push({
      id: 'al-fraud',
      severity: 'warning',
      title: `${activeFraud.length} Item(s) in Fraud & Anomaly Review Queue`,
      detail: 'Duplicate listings, pricing outliers, or login anomalies detected.',
      section: 'settings',
    });
  }
  const delayedProjects = projects.filter((p) => p.projectStatus === 'Delayed' || p.delayDays > 0);
  if (delayedProjects.length > 0) {
    alerts.push({
      id: 'al-delay',
      severity: 'warning',
      title: `${delayedProjects.length} Construction Project(s) Delayed`,
      detail: 'Site progress lags behind planned construction schedule.',
      section: 'construction',
    });
  }
  const overBudgetProjects = projects.filter((p) => p.actualExpensesInr > p.estimatedBudgetInr);
  if (overBudgetProjects.length > 0) {
    alerts.push({
      id: 'al-budget',
      severity: 'critical',
      title: `${overBudgetProjects.length} Project(s) Exceeding Estimated Budget`,
      detail: 'Actual recorded expenses surpass initial estimate.',
      section: 'projects',
    });
  }
  const criticalTickets = tickets.filter(
    (t) => t.priority === 'Critical' && t.status !== 'Resolved' && t.status !== 'Closed'
  );
  if (criticalTickets.length > 0) {
    alerts.push({
      id: 'al-crit-tkt',
      severity: 'critical',
      title: `${criticalTickets.length} Unresolved Critical Complaint(s)`,
      detail: 'Immediate support escalation required.',
      section: 'support',
    });
  }

  // Storage & Platform Health
  let storageBytes = 0;
  try {
    const walk = (dir: string) => {
      if (!fs.existsSync(dir)) return;
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else storageBytes += fs.statSync(full).size;
      }
    };
    walk(DATA_ROOT);
  } catch {
    storageBytes = 0;
  }

  const supabaseConfigured = Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
  const mailerConfigured = Boolean(
    process.env.RESEND_API_KEY || process.env.SMTP_URL || process.env.SMTP_HOST
  );
  const groqConfigured = Boolean(process.env.GROQ_API_KEY);
  const publicImagesPresent = fs.existsSync(path.join(process.cwd(), 'public', 'images', 'realhouz-icon.svg'));

  const health = {
    backendApi: 'Operational',
    databaseConnectivity: supabaseConfigured
      ? 'Supabase PostgreSQL + Local Vault Active'
      : 'Local Transactional Vault Active (Supabase Optional)',
    authService: 'Operational (HMAC-SHA256 + Scrypt + TOTP 2FA)',
    emailService: mailerConfigured
      ? 'Live SMTP / Resend Active'
      : 'Local Outbox Active (Configure SMTP/Resend for Live Delivery)',
    aiService: groqConfigured
      ? 'Groq Cloud LLM + Deterministic Fallback Active'
      : 'Deterministic Architectural Engine Active (GROQ_API_KEY Optional)',
    storageUsageBytes: storageBytes,
    imageAssetsHealthy: publicImagesPresent,
    threeDStudioEngine: 'Three.js / React Three Fiber WebGL Ready',
    failedAiRequests: aiLogs.filter((l) => l.status === 'Failed').length,
    failedNotifications: listPlatformNotifications().filter((n) => n.deliveryStatus === 'Failed').length,
  };

  return {
    summary,
    charts: {
      registrationSeries,
      sellerDecisions: [
        { label: 'Approved', value: summary.approvedSellers.count },
        { label: 'Pending', value: summary.pendingSellerRequests.count },
        { label: 'Rejected', value: summary.rejectedSellerRequests.count },
      ],
      propertyByCategory: Object.entries(categoryCounts).map(([label, value]) => ({ label, value })),
      propertyByLocation: Object.entries(locationCounts)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 8)
        .map(([label, value]) => ({ label, value })),
      soldVsAvailable: [
        { label: 'Available', value: summary.availableProperties.count },
        { label: 'Reserved', value: properties.filter((p) => p.availabilityStatus === 'Reserved').length },
        { label: 'Sold', value: summary.soldProperties.count },
        { label: 'Rented', value: summary.rentedProperties.count },
      ],
      engagementBreakdown: [
        { label: 'Saved Properties', value: users.reduce((s, u) => s + u.savedPropertiesCount, 0) },
        { label: 'Comparisons', value: users.reduce((s, u) => s + u.comparedPropertiesCount, 0) },
        { label: '3D Designs', value: studioDesigns.length },
        { label: 'Site Visits', value: visits.length },
        { label: 'Bookings', value: bookings.length },
      ],
      constructionCompletion: projects.slice(0, 8).map((p) => ({
        label: p.name.slice(0, 20),
        planned: p.plannedProgressPct,
        actual: p.actualProgressPct,
      })),
      visitStatuses: ['Requested', 'Confirmed', 'Rescheduled', 'Completed', 'Cancelled', 'No Show'].map(
        (st) => ({
          label: st,
          value: visits.filter((v) => v.status === st).length,
        })
      ),
      topLocations,
      preferredTypes,
      popularBudgets,
    },
    recentActivities,
    alerts,
    health,
  };
}

// ============================================================================
// 11. GLOBAL GROUPED SEARCH
// ============================================================================
export function globalAdminSearch(query: string) {
  const q = query.trim().toLowerCase();
  if (!q) {
    return {
      users: [],
      sellers: [],
      properties: [],
      documents: [],
      projects: [],
      builders: [],
      bookings: [],
      tickets: [],
    };
  }

  return {
    users: listAdminUsers()
      .filter((u) => `${u.id} ${u.name} ${u.email} ${u.phone}`.toLowerCase().includes(q))
      .slice(0, 6),
    sellers: listAdminSellers()
      .filter((s) => `${s.id} ${s.name} ${s.email} ${s.phone} ${s.location}`.toLowerCase().includes(q))
      .slice(0, 6),
    properties: listAllAdminProperties()
      .filter((p) => `${p.id} ${p.name} ${p.locality} ${p.district} ${p.sellerName}`.toLowerCase().includes(q))
      .slice(0, 8),
    documents: listVerificationDocuments()
      .filter((d) => `${d.id} ${d.ownerName} ${d.label} ${d.originalName}`.toLowerCase().includes(q))
      .slice(0, 6),
    projects: listManagedProjects()
      .filter((p) => `${p.id} ${p.name} ${p.userName} ${p.propertyLocation}`.toLowerCase().includes(q))
      .slice(0, 6),
    builders: listBuilders()
      .filter((b) => `${b.id} ${b.companyName} ${b.contactPerson} ${b.officeLocation}`.toLowerCase().includes(q))
      .slice(0, 6),
    bookings: listBookingsAndTransactions()
      .filter((b) => `${b.id} ${b.transactionId} ${b.userName} ${b.propertyName}`.toLowerCase().includes(q))
      .slice(0, 6),
    tickets: listSupportTickets()
      .filter((t) => `${t.id} ${t.subject} ${t.requesterName} ${t.category}`.toLowerCase().includes(q))
      .slice(0, 6),
  };
}
