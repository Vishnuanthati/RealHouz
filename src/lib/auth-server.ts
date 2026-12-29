import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { cookies } from 'next/headers';
import { getDataRoot } from './data-dir';

export const SESSION_COOKIE_NAME = 'bv_session';
export const SIGN_IN_TIMEOUT_MS = 10_000;
export const SIGN_IN_TIMEOUT_MESSAGE = 'The account service is taking too long to respond. Please try signing in again.';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7; // 7 days

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: 'buyer' | 'seller' | 'professional' | 'admin' | 'agent';
  agentApproval?: string;
  professionalCategory?: 'builders' | 'architects' | 'interiors' | 'materials';
  professionalId?: string;
  adminRole?: string;
  iat?: number;
  rememberMe?: boolean;
  exp: number;
  sv?: number;
}

const DATA_DIR = getDataRoot();
const SECRET_FILE = path.join(DATA_DIR, '.session-secret');
const ADMIN_AUTH_FILE = path.join(DATA_DIR, 'admin-auth.json');
const SESSION_REVOCATIONS_FILE = path.join(DATA_DIR, 'session-revocations.json');

function getSessionSecret(): string {
  if (process.env.AUTH_SESSION_SECRET) {
    return process.env.AUTH_SESSION_SECRET;
  }
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    if (fs.existsSync(SECRET_FILE)) {
      const existing = fs.readFileSync(SECRET_FILE, 'utf8').trim();
      if (existing.length >= 32) return existing;
    }
    const generated = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(SECRET_FILE, generated, { mode: 0o600 });
    return generated;
  } catch {
    return crypto
      .createHash('sha256')
      .update(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'buildvista-local-session-secret')
      .digest('hex');
  }
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hexHash] = parts;
  const expectedBuf = Buffer.from(hexHash, 'hex');
  const actualBuf = crypto.scryptSync(password, salt, 64);
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

const DEFAULT_ADMIN_EMAIL = 'admin@realhouz.in';
let defaultAdminHash: string | undefined;

interface AdminAuthOverride {
  email: string;
  passwordHash: string;
  updatedAt: string;
}

function readAdminAuthOverride(): AdminAuthOverride | null {
  try {
    if (!fs.existsSync(ADMIN_AUTH_FILE)) return null;
    const parsed = JSON.parse(fs.readFileSync(ADMIN_AUTH_FILE, 'utf8')) as Partial<AdminAuthOverride>;
    if (typeof parsed.email === 'string' && typeof parsed.passwordHash === 'string') {
      return {
        email: parsed.email.trim().toLowerCase(),
        passwordHash: parsed.passwordHash,
        updatedAt: parsed.updatedAt || new Date().toISOString(),
      };
    }
  } catch {
    // Ignore malformed override file
  }
  return null;
}

export function getAdminAccountInfo(): { adminEmail: string; adminName: string } {
  const configuredEmail = (
    process.env.REALHOUZ_ADMIN_EMAIL ||
    process.env.BUILDVISTA_ADMIN_EMAIL ||
    process.env.ADMIN_EMAIL ||
    DEFAULT_ADMIN_EMAIL
  )
    .trim()
    .toLowerCase();
  return { adminEmail: configuredEmail, adminName: 'RealHouz Admin' };
}

export function updateAdminPassword(email: string, newPassword: string): boolean {
  const { adminEmail } = getAdminAccountInfo();
  const normalized = email.trim().toLowerCase();
  if (normalized !== adminEmail) return false;

  fs.mkdirSync(DATA_DIR, { recursive: true });
  const record: AdminAuthOverride = {
    email: adminEmail,
    passwordHash: hashPassword(newPassword),
    updatedAt: new Date().toISOString(),
  };
  const tmpFile = `${ADMIN_AUTH_FILE}.${crypto.randomUUID()}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(record, null, 2), 'utf8');
  fs.renameSync(tmpFile, ADMIN_AUTH_FILE);
  return true;
}

export function verifyAdminCredentials(email: string, password: string): {
  valid: boolean;
  adminEmail: string;
  adminName: string;
} {
  const { adminEmail: configuredEmail, adminName } = getAdminAccountInfo();
  const normalizedInput = email.trim().toLowerCase();

  if (normalizedInput !== configuredEmail) {
    return { valid: false, adminEmail: configuredEmail, adminName };
  }

  // Persisted password resets take precedence over initial static defaults/env passwords
  const override = readAdminAuthOverride();
  if (override && override.email === configuredEmail) {
    return {
      valid: verifyPassword(password, override.passwordHash),
      adminEmail: configuredEmail,
      adminName,
    };
  }

  const envHash = process.env.REALHOUZ_ADMIN_PASSWORD_HASH || process.env.BUILDVISTA_ADMIN_PASSWORD_HASH;
  if (envHash) {
    return {
      valid: verifyPassword(password, envHash),
      adminEmail: configuredEmail,
      adminName,
    };
  }

  const envPassword =
    process.env.REALHOUZ_ADMIN_PASSWORD ||
    process.env.BUILDVISTA_ADMIN_PASSWORD ||
    process.env.ADMIN_PASSWORD;
  if (envPassword) {
    const a = Buffer.from(password, 'utf8');
    const b = Buffer.from(envPassword, 'utf8');
    const match = a.length === b.length && crypto.timingSafeEqual(a, b);
    return { valid: match, adminEmail: configuredEmail, adminName };
  }

  defaultAdminHash ??= hashPassword('BuildVista@Admin2026');
  return {
    valid: verifyPassword(password, defaultAdminHash),
    adminEmail: configuredEmail,
    adminName,
  };
}

function revocationKey(role: SessionUser['role'], email: string): string {
  return `${role}:${email.trim().toLowerCase()}`;
}

function readRevocations(): Record<string, number> {
  try {
    if (!fs.existsSync(SESSION_REVOCATIONS_FILE)) return {};
    const parsed = JSON.parse(fs.readFileSync(SESSION_REVOCATIONS_FILE, 'utf8'));
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, number>) : {};
  } catch {
    return {};
  }
}

export function getSessionVersion(role: SessionUser['role'], email: string): number {
  const map = readRevocations();
  const value = map[revocationKey(role, email)];
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : 0;
}

export function bumpSessionVersion(role: SessionUser['role'], email: string): number {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const map = readRevocations();
  const key = revocationKey(role, email);
  const next = (typeof map[key] === 'number' && Number.isFinite(map[key]) ? map[key] : 0) + 1;
  map[key] = next;
  const tmpFile = `${SESSION_REVOCATIONS_FILE}.${crypto.randomUUID()}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(map, null, 2), 'utf8');
  fs.renameSync(tmpFile, SESSION_REVOCATIONS_FILE);
  return next;
}

export function signSessionToken(
  payload: Omit<SessionUser, 'exp' | 'sv'>,
  customTtlSeconds?: number
): string {
  const ttl =
    typeof customTtlSeconds === 'number' && customTtlSeconds > 0
      ? customTtlSeconds
      : SESSION_TTL_SECONDS;
  const nowSec = Math.floor(Date.now() / 1000);
  const session: SessionUser = {
    ...payload,
    iat: payload.iat ?? nowSec,
    exp: nowSec + ttl,
    sv: getSessionVersion(payload.role, payload.email),
  };
  const encoded = Buffer.from(JSON.stringify(session), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string | undefined): SessionUser | null {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');

  const a = Buffer.from(sig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionUser;
    if (!parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) return null;
    if (
      parsed.role !== 'buyer' &&
      parsed.role !== 'seller' &&
      parsed.role !== 'professional' &&
      parsed.role !== 'agent' &&
      parsed.role !== 'admin'
    )
      return null;
    const minVersion = getSessionVersion(parsed.role, parsed.email);
    if ((parsed.sv ?? 0) < minVersion) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export function getSessionCookieOptions(req: Request) {
  const origin = getAppOrigin(req);
  const isHttps = origin.startsWith('https://');
  return {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: isHttps,
    path: '/',
    maxAge: SESSION_TTL_SECONDS,
  };
}

export function getAppOrigin(req: Request): string {
  const configuredSite = (
    process.env.NEXT_PUBLIC_SITE_URL ||
    process.env.SITE_URL ||
    process.env.APP_URL ||
    ''
  )
    .trim()
    .replace(/\/+$/, '');

  const forwardedHost = req.headers.get('x-forwarded-host')?.split(',')[0]?.trim();
  const forwardedProto = req.headers.get('x-forwarded-proto')?.split(',')[0]?.trim();
  const hostHeader = req.headers.get('host')?.trim();

  if (configuredSite) {
    try {
      const parsed = new URL(configuredSite);
      // Ignore localhost override in configuredSite if an actual non-local host header is serving production traffic
      const reqHost = forwardedHost || hostHeader || '';
      const isReqLocal =
        !reqHost || reqHost.startsWith('localhost') || reqHost.startsWith('127.0.0.1');
      const isCfgLocal =
        parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
      if (!isCfgLocal || isReqLocal) {
        return parsed.origin;
      }
    } catch {
      // Ignore malformed env URL
    }
  }

  if (forwardedHost) {
    const proto = forwardedProto || (req.url.startsWith('https://') ? 'https' : 'http');
    return `${proto}://${forwardedHost}`;
  }

  if (hostHeader) {
    const proto =
      forwardedProto ||
      (req.url.startsWith('https://') && !hostHeader.startsWith('localhost') && !hostHeader.startsWith('127.0.0.1')
        ? 'https'
        : 'http');
    return `${proto}://${hostHeader}`;
  }

  return new URL(req.url).origin;
}

export function validatePasswordStrength(password: string): {
  valid: boolean;
  error?: string;
} {
  if (password.length < 8) {
    return { valid: false, error: 'Password must be at least 8 characters long.' };
  }
  if (!/[a-z]/.test(password) || !/[A-Z]/.test(password)) {
    return {
      valid: false,
      error: 'Password must include both uppercase and lowercase letters.',
    };
  }
  if (!/[0-9!@#$%^&*(),.?":{}|<>_\-+=]/.test(password)) {
    return {
      valid: false,
      error: 'Password must include at least one number or special character.',
    };
  }
  return { valid: true };
}
