import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { hashPassword, verifyPassword } from '@/lib/auth-server';
import { syncJsonWriteToCloud } from '@/lib/cloud-store';
import { getDataRoot, isSyntheticTestUser } from '@/lib/data-dir';

export interface LocalUserRecord {
  id: string;
  name: string;
  email: string;
  phone?: string;
  avatarUrl?: string;
  passwordHash: string;
  provider: 'local' | 'google';
  googleSub?: string;
  emailVerified?: boolean;
  accountStatus?: 'Active' | 'Deactivated' | 'Suspended' | 'Blocked' | 'Archived' | 'Deleted';
  statusReason?: string;
  lastLoginAt?: string;
  savedPropertyIds?: string[];
  deletionRequested?: boolean;
  communicationPreferences?: {
    transactional: boolean;
    promotional: boolean;
  };
  activityHistory?: Array<{
    id: string;
    action: string;
    timestamp: string;
    detail?: string;
  }>;
  passwordUpdatedAt?: string;
  createdAt: string;
  updatedAt: string;
}

function getUsersFile(): string {
  return path.join(getDataRoot(), 'users.json');
}

function ensureDir() {
  fs.mkdirSync(getDataRoot(), { recursive: true });
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function readUsers(): LocalUserRecord[] {
  ensureDir();
  const usersFile = getUsersFile();
  if (!fs.existsSync(usersFile)) return [];
  try {
    const raw = fs.readFileSync(usersFile, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as LocalUserRecord[]) : [];
  } catch {
    return [];
  }
}

function writeUsers(records: LocalUserRecord[]) {
  ensureDir();
  const usersFile = getUsersFile();
  const serialized = JSON.stringify(records, null, 2);
  const tmpFile = `${usersFile}.${crypto.randomUUID()}.tmp`;
  fs.writeFileSync(tmpFile, serialized, 'utf8');
  fs.renameSync(tmpFile, usersFile);
  syncJsonWriteToCloud('users.json', serialized);
}

export function findUserByEmail(email: string): LocalUserRecord | undefined {
  const normalized = normalizeEmail(email);
  return readUsers().find((u) => normalizeEmail(u.email) === normalized);
}

export function createLocalUser(input: {
  name: string;
  email: string;
  password: string;
}): LocalUserRecord {
  const normalized = normalizeEmail(input.email);
  const existing = findUserByEmail(normalized);
  if (existing) {
    throw new Error('An account with this email already exists. Please sign in instead.');
  }
  const now = new Date().toISOString();
  const record: LocalUserRecord = {
    id: `user-${crypto.randomUUID()}`,
    name: input.name.trim(),
    email: normalized,
    passwordHash: hashPassword(input.password),
    provider: 'local',
    emailVerified: true,
    accountStatus: 'Active',
    passwordUpdatedAt: now,
    createdAt: now,
    updatedAt: now,
  };
  const users = readUsers();
  users.push(record);
  writeUsers(users);
  return record;
}

export function verifyLocalUserCredentials(
  email: string,
  password: string
): LocalUserRecord | null {
  const user = findUserByEmail(email);
  if (!user || !user.passwordHash) return null;
  if (!verifyPassword(password, user.passwordHash)) return null;
  return user;
}

export function updateLocalUserPassword(email: string, newPassword: string): LocalUserRecord | null {
  const normalized = normalizeEmail(email);
  const users = readUsers();
  const idx = users.findIndex((u) => normalizeEmail(u.email) === normalized);
  const now = new Date().toISOString();
  if (idx < 0) return null;
  users[idx] = {
    ...users[idx],
    passwordHash: hashPassword(newPassword),
    passwordUpdatedAt: now,
    updatedAt: now,
  };
  writeUsers(users);
  return users[idx];
}

/**
 * Safely provisions or signs in a Google user without creating duplicate rows or
 * linking unverified / mismatched Google identities onto existing accounts.
 */
export function upsertGoogleUser(input: {
  name: string;
  email: string;
  googleSub?: string;
  emailVerified?: boolean;
}): LocalUserRecord {
  if (input.emailVerified === false) {
    throw new Error('Google account email is not verified. Verify your email with Google first.');
  }

  const normalized = normalizeEmail(input.email);
  const users = readUsers();
  const idx = users.findIndex((u) => normalizeEmail(u.email) === normalized);
  const now = new Date().toISOString();

  if (idx >= 0) {
    const existing = users[idx];
    if (existing.googleSub && input.googleSub && existing.googleSub !== input.googleSub) {
      throw new Error('Account identity mismatch detected for this email address.');
    }
    users[idx] = {
      ...existing,
      email: normalized,
      name: existing.name || input.name.trim() || normalized.split('@')[0] || 'User',
      googleSub: existing.googleSub ?? input.googleSub,
      emailVerified: true,
      updatedAt: now,
    };
    writeUsers(users);
    return users[idx];
  }

  const record: LocalUserRecord = {
    id: `google-${crypto.randomUUID()}`,
    name: input.name.trim() || normalized.split('@')[0] || 'User',
    email: normalized,
    passwordHash: '',
    provider: 'google',
    googleSub: input.googleSub,
    emailVerified: true,
    accountStatus: 'Active',
    createdAt: now,
    updatedAt: now,
  };
  users.push(record);
  writeUsers(users);
  return record;
}

export function syncPasswordAccountFromAuth(input: {
  id?: string;
  name: string;
  email: string;
  password: string;
}): LocalUserRecord {
  const normalized = normalizeEmail(input.email);
  const users = readUsers();
  const idx = users.findIndex((u) => normalizeEmail(u.email) === normalized);
  const now = new Date().toISOString();
  const hashed = hashPassword(input.password);

  if (idx >= 0) {
    users[idx] = {
      ...users[idx],
      email: normalized,
      name: users[idx].name || input.name.trim(),
      passwordHash: hashed,
      emailVerified: true,
      passwordUpdatedAt: now,
      updatedAt: now,
    };
    writeUsers(users);
    return users[idx];
  }

  const record: LocalUserRecord = {
    id: input.id || `user-${crypto.randomUUID()}`,
    name: input.name.trim() || normalized.split('@')[0] || 'User',
    email: normalized,
    passwordHash: hashed,
    provider: 'local',
    emailVerified: true,
    accountStatus: 'Active',
    passwordUpdatedAt: now,
    createdAt: now,
    updatedAt: now,
  };
  users.push(record);
  writeUsers(users);
  return record;
}

export function listAllLocalUsersSafe(): Array<Omit<LocalUserRecord, 'passwordHash' | 'googleSub'>> {
  return readUsers()
    .filter((u) => !isSyntheticTestUser(u.email, u.name))
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
    .map(({ passwordHash: _pw, googleSub: _sub, ...safe }) => ({
      ...safe,
      accountStatus: safe.accountStatus ?? 'Active',
      phone: safe.phone ?? '',
      communicationPreferences: safe.communicationPreferences ?? {
        transactional: true,
        promotional: true,
      },
      activityHistory: safe.activityHistory ?? [],
    }));
}

export function findLocalUserById(id: string): LocalUserRecord | undefined {
  return readUsers().find((u) => u.id === id);
}

export function recordLocalUserLogin(email: string, detail = 'Signed in to RealHouz'): void {
  const normalized = normalizeEmail(email);
  const users = readUsers();
  const idx = users.findIndex((u) => normalizeEmail(u.email) === normalized);
  if (idx < 0) return;
  const now = new Date().toISOString();
  const history = users[idx].activityHistory ?? [];
  users[idx] = {
    ...users[idx],
    lastLoginAt: now,
    updatedAt: now,
    activityHistory: [
      { id: crypto.randomUUID(), action: 'Login', timestamp: now, detail },
      ...history,
    ].slice(0, 50),
  };
  writeUsers(users);
}

export function updateLocalUserByAdmin(
  id: string,
  patch: {
    name?: string;
    phone?: string;
    accountStatus?: LocalUserRecord['accountStatus'];
    statusReason?: string;
    deletionRequested?: boolean;
    communicationPreferences?: { transactional: boolean; promotional: boolean };
    activityNote?: string;
  }
): Omit<LocalUserRecord, 'passwordHash' | 'googleSub'> | null {
  const users = readUsers();
  const idx = users.findIndex((u) => u.id === id);
  if (idx < 0) return null;
  const now = new Date().toISOString();
  const cur = users[idx];
  const history = cur.activityHistory ?? [];
  const nextHistory = patch.activityNote
    ? [
        { id: crypto.randomUUID(), action: 'Admin Action', timestamp: now, detail: patch.activityNote },
        ...history,
      ].slice(0, 50)
    : history;

  users[idx] = {
    ...cur,
    ...(patch.name !== undefined ? { name: patch.name.trim() } : {}),
    ...(patch.phone !== undefined ? { phone: patch.phone.trim() } : {}),
    ...(patch.accountStatus !== undefined ? { accountStatus: patch.accountStatus } : {}),
    ...(patch.statusReason !== undefined ? { statusReason: patch.statusReason } : {}),
    ...(patch.deletionRequested !== undefined ? { deletionRequested: patch.deletionRequested } : {}),
    ...(patch.communicationPreferences !== undefined
      ? { communicationPreferences: patch.communicationPreferences }
      : {}),
    activityHistory: nextHistory,
    updatedAt: now,
  };
  writeUsers(users);
  const { passwordHash: _pw, googleSub: _sub, ...safe } = users[idx];
  return safe;
}
