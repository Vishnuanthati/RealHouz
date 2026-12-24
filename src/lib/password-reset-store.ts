import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { normalizeEmail } from '@/lib/user-store';
import { getDataRoot } from '@/lib/data-dir';

export type ResetAccountRole = 'buyer' | 'seller' | 'admin';

export interface PasswordResetRecord {
  id: string;
  email: string;
  role: ResetAccountRole;
  tokenHash: string;
  expiresAt: string;
  usedAt: string | null;
  createdAt: string;
}

interface RateLimitStore {
  emailCooldowns: Record<string, number>;
  ipRequests: Record<string, number[]>;
}

const DATA_ROOT = getDataRoot();
const RESET_FILE = path.join(DATA_ROOT, 'password-resets.json');
const RATE_LIMIT_FILE = path.join(DATA_ROOT, 'reset-rate-limits.json');
export const RESET_TOKEN_TTL_MS = 15 * 60 * 1000; // 15 minutes
export const RESET_COOLDOWN_SECONDS = 60;
const IP_WINDOW_MS = 15 * 60 * 1000;
const IP_MAX_REQUESTS = 25;

function ensureDir() {
  fs.mkdirSync(DATA_ROOT, { recursive: true });
}

function readResets(): PasswordResetRecord[] {
  ensureDir();
  if (!fs.existsSync(RESET_FILE)) return [];
  try {
    const raw = fs.readFileSync(RESET_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as PasswordResetRecord[]) : [];
  } catch {
    return [];
  }
}

function writeResets(records: PasswordResetRecord[]) {
  ensureDir();
  const tmpFile = `${RESET_FILE}.${crypto.randomUUID()}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(records.slice(0, 500), null, 2), 'utf8');
  fs.renameSync(tmpFile, RESET_FILE);
}

function readRateLimits(): RateLimitStore {
  ensureDir();
  if (!fs.existsSync(RATE_LIMIT_FILE)) return { emailCooldowns: {}, ipRequests: {} };
  try {
    const parsed = JSON.parse(fs.readFileSync(RATE_LIMIT_FILE, 'utf8')) as Partial<RateLimitStore>;
    return {
      emailCooldowns:
        parsed.emailCooldowns && typeof parsed.emailCooldowns === 'object'
          ? parsed.emailCooldowns
          : {},
      ipRequests:
        parsed.ipRequests && typeof parsed.ipRequests === 'object' ? parsed.ipRequests : {},
    };
  } catch {
    return { emailCooldowns: {}, ipRequests: {} };
  }
}

function writeRateLimits(store: RateLimitStore) {
  ensureDir();
  const tmpFile = `${RATE_LIMIT_FILE}.${crypto.randomUUID()}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tmpFile, RATE_LIMIT_FILE);
}

function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken, 'utf8').digest('hex');
}

export function checkResetRateLimit(params: {
  email: string;
  role: ResetAccountRole;
  ip: string;
}): { allowed: true } | { allowed: false; retryAfterSeconds: number; error: string } {
  const now = Date.now();
  const emailKey = `${params.role}:${normalizeEmail(params.email)}`;
  const ipKey = params.ip || 'unknown';
  const store = readRateLimits();

  const lastSentAt = store.emailCooldowns[emailKey];
  if (typeof lastSentAt === 'number') {
    const elapsedMs = now - lastSentAt;
    const cooldownMs = RESET_COOLDOWN_SECONDS * 1000;
    if (elapsedMs < cooldownMs) {
      const retryAfterSeconds = Math.max(1, Math.ceil((cooldownMs - elapsedMs) / 1000));
      return {
        allowed: false,
        retryAfterSeconds,
        error: `Please wait ${retryAfterSeconds} seconds before requesting another recovery email.`,
      };
    }
  }

  const recentHits = (store.ipRequests[ipKey] ?? []).filter((ts) => now - ts < IP_WINDOW_MS);
  if (recentHits.length >= IP_MAX_REQUESTS) {
    const oldest = recentHits[0] ?? now;
    const retryAfterSeconds = Math.max(1, Math.ceil((IP_WINDOW_MS - (now - oldest)) / 1000));
    return {
      allowed: false,
      retryAfterSeconds,
      error: `Too many password reset requests from this network. Please try again in ${retryAfterSeconds} seconds.`,
    };
  }

  return { allowed: true };
}

export function recordResetRequest(params: {
  email: string;
  role: ResetAccountRole;
  ip: string;
}) {
  const now = Date.now();
  const emailKey = `${params.role}:${normalizeEmail(params.email)}`;
  const ipKey = params.ip || 'unknown';
  const store = readRateLimits();

  // Prune stale cooldown entries older than 1 hour
  for (const [k, ts] of Object.entries(store.emailCooldowns)) {
    if (now - ts > 60 * 60 * 1000) delete store.emailCooldowns[k];
  }
  store.emailCooldowns[emailKey] = now;

  const recentHits = (store.ipRequests[ipKey] ?? []).filter((ts) => now - ts < IP_WINDOW_MS);
  recentHits.push(now);
  store.ipRequests[ipKey] = recentHits;

  writeRateLimits(store);
}

export function issuePasswordResetToken(
  email: string,
  roleOrTtl?: ResetAccountRole | number,
  maybeTtlMs?: number
): { rawToken: string; expiresAt: string } {
  const role: ResetAccountRole = typeof roleOrTtl === 'string' ? roleOrTtl : 'buyer';
  const ttlMs = typeof roleOrTtl === 'number' ? roleOrTtl : (maybeTtlMs ?? RESET_TOKEN_TTL_MS);

  const normalized = normalizeEmail(email);
  const now = new Date();
  const rawToken = crypto.randomBytes(32).toString('hex');
  const tokenHash = hashToken(rawToken);
  const expiresAt = new Date(now.getTime() + ttlMs).toISOString();

  // Invalidate any previous unused reset tokens for this role + email
  const existing = readResets().map((rec) =>
    normalizeEmail(rec.email) === normalized && (rec.role ?? 'buyer') === role && !rec.usedAt
      ? { ...rec, usedAt: now.toISOString() }
      : rec
  );

  existing.unshift({
    id: crypto.randomUUID(),
    email: normalized,
    role,
    tokenHash,
    expiresAt,
    usedAt: null,
    createdAt: now.toISOString(),
  });

  writeResets(existing);
  return { rawToken, expiresAt };
}

export function revokeUnusedResetTokens(email: string, role: ResetAccountRole = 'buyer') {
  const normalized = normalizeEmail(email);
  const nowIso = new Date().toISOString();
  const records = readResets().map((rec) =>
    normalizeEmail(rec.email) === normalized && (rec.role ?? 'buyer') === role && !rec.usedAt
      ? { ...rec, usedAt: nowIso }
      : rec
  );
  writeResets(records);
}

export function inspectPasswordResetToken(rawToken: string): {
  valid: boolean;
  email?: string;
  role?: ResetAccountRole;
  reason?: 'missing' | 'invalid' | 'expired' | 'used';
} {
  const trimmed = rawToken.trim();
  if (!trimmed) return { valid: false, reason: 'missing' };

  const targetHash = hashToken(trimmed);
  const record = readResets().find((r) => r.tokenHash === targetHash);
  if (!record) return { valid: false, reason: 'invalid' };
  if (record.usedAt) return { valid: false, reason: 'used' };
  if (new Date(record.expiresAt).getTime() <= Date.now()) {
    return { valid: false, reason: 'expired' };
  }

  return { valid: true, email: record.email, role: record.role ?? 'buyer' };
}

export function consumePasswordResetToken(rawToken: string): {
  valid: boolean;
  email?: string;
  role?: ResetAccountRole;
  reason?: 'missing' | 'invalid' | 'expired' | 'used';
} {
  const check = inspectPasswordResetToken(rawToken);
  if (!check.valid || !check.email) return check;

  const targetHash = hashToken(rawToken.trim());
  const role = check.role ?? 'buyer';
  const nowIso = new Date().toISOString();
  const records = readResets().map((r) => {
    if (
      r.tokenHash === targetHash ||
      (normalizeEmail(r.email) === normalizeEmail(check.email!) && (r.role ?? 'buyer') === role)
    ) {
      return { ...r, usedAt: r.usedAt ?? nowIso };
    }
    return r;
  });

  writeResets(records);
  return { valid: true, email: check.email, role };
}
