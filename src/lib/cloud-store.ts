import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { getDataRoot } from './data-dir';
import { adminDb, hasSupabaseAdmin } from './supabase-admin';

const BUCKET = 'shared-app-store';
const SHARED_STORE_PREFIX = 'shared-store';
const SHARED_FILES_PREFIX = 'shared-files';
const HYDRATE_TTL_MS = 3000;

const lastHydratedAt = new Map<string, number>();
const pendingDownloads = new Map<string, Promise<void>>();
const pendingUploads = new Map<string, Promise<void>>();

function isCloudSyncEnabled(): boolean {
  if (process.env.VITEST || process.env.NODE_ENV === 'test' || process.env.REALHOUZ_DATA_DIR) {
    return false;
  }
  return hasSupabaseAdmin();
}

function writeAtomicLocal(filePath: string, content: string | Buffer) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmpFile = `${filePath}.${crypto.randomUUID()}.tmp`;
  fs.writeFileSync(tmpFile, content);
  fs.renameSync(tmpFile, filePath);
}

/**
 * Schedules an upload of a shared JSON store file to Supabase Storage so
 * all machines connected to the same Supabase project share identical state.
 */
export function syncJsonWriteToCloud(filename: string, rawJson: string): void {
  if (!isCloudSyncEnabled()) return;
  const key = `${SHARED_STORE_PREFIX}/${filename}`;
  lastHydratedAt.set(filename, Date.now());

  let task: Promise<void> | undefined;
  task = (async () => {
    try {
      const db = adminDb();
      await db.storage.from(BUCKET).upload(key, Buffer.from(rawJson, 'utf8'), {
        contentType: 'application/json',
        upsert: true,
      });
    } catch {
      // Best-effort cloud sync; local file remains intact
    } finally {
      if (task && pendingUploads.get(key) === task) {
        pendingUploads.delete(key);
      }
    }
  })();

  pendingUploads.set(key, task);
}

/**
 * Waits for any pending cloud uploads (all or for a specific filename).
 */
export async function flushCloudSync(filename?: string): Promise<void> {
  if (filename) {
    const key = `${SHARED_STORE_PREFIX}/${filename}`;
    const p = pendingUploads.get(key);
    if (p) await p;
    return;
  }
  const tasks = Array.from(pendingUploads.values());
  if (tasks.length > 0) {
    await Promise.allSettled(tasks);
  }
}

/**
 * Hydrates a single JSON file from Supabase Storage into the local `.data/` cache.
 * If the cloud object does not exist yet but a local file exists, seeds the cloud
 * object from local so existing records become available across all systems.
 */
export async function hydrateSharedFile(
  filename: string,
  options?: { force?: boolean }
): Promise<void> {
  if (!isCloudSyncEnabled()) return;

  const downloading = pendingDownloads.get(filename);
  if (downloading) return downloading;

  const now = Date.now();
  const prev = lastHydratedAt.get(filename) ?? 0;
  if (!options?.force && now - prev < HYDRATE_TTL_MS) {
    return;
  }
  const task = downloadSharedFile(filename);
  pendingDownloads.set(filename, task);
  try {
    await task;
  } finally {
    pendingDownloads.delete(filename);
  }
}

async function downloadSharedFile(filename: string): Promise<void> {
  const key = `${SHARED_STORE_PREFIX}/${filename}`;
  // Wait for any in-flight local write to finish uploading before downloading
  const inflight = pendingUploads.get(key);
  if (inflight) {
    await inflight;
    return;
  }

  const localPath = path.join(getDataRoot(), filename);
  const lastWriteOrRead = lastHydratedAt.get(filename);
  try {
    const db = adminDb();
    const { data, error } = await db.storage.from(BUCKET).download(key);
    if (!error && data) {
      const text = await data.text();
      if (lastHydratedAt.get(filename) !== lastWriteOrRead || pendingUploads.has(key)) return;
      if (text.trim().length > 0) {
        // Validate JSON before overwriting local cache
        JSON.parse(text);
        writeAtomicLocal(localPath, text);
        lastHydratedAt.set(filename, Date.now());
        return;
      }
    }

    // If cloud copy doesn't exist yet and local file exists, seed cloud from local
    const missing = error?.statusCode === '404' || error?.status === 404;
    if (missing && fs.existsSync(localPath)) {
      const localText = fs.readFileSync(localPath, 'utf8');
      if (localText.trim().length > 0) {
        await db.storage.from(BUCKET).upload(key, Buffer.from(localText, 'utf8'), {
          contentType: 'application/json',
          upsert: false,
        });
      }
    }
    if (missing) lastHydratedAt.set(filename, Date.now());
  } catch {
    // Keep local fallback if cloud is temporarily unreachable
  }
}

/**
 * Hydrates multiple shared JSON files in parallel.
 */
export async function hydrateSharedFiles(
  filenames: string[],
  options?: { force?: boolean }
): Promise<void> {
  if (!isCloudSyncEnabled() || filenames.length === 0) return;
  const unique = Array.from(new Set(filenames));
  await Promise.all(unique.map((f) => hydrateSharedFile(f, options)));
}

// The shared refresh may also serve other requests. Stop waiting for this login
// at its deadline without cancelling the refresh for those callers.
export async function hydrateSignInFiles(filenames: string[], signal: AbortSignal): Promise<void> {
  signal.throwIfAborted();
  let onTimeout: () => void;
  const timeout = new Promise<never>((_, reject) => {
    onTimeout = () => reject(signal.reason);
    signal.addEventListener('abort', onTimeout, { once: true });
  });
  try {
    await Promise.race([hydrateSharedFiles(filenames), timeout]);
  } finally {
    signal.removeEventListener('abort', onTimeout!);
  }
}

/**
 * Uploads a binary file (document or property media) to Supabase Storage.
 */
export async function uploadBinaryToCloud(
  relPath: string,
  buffer: Buffer,
  contentType: string
): Promise<void> {
  if (!isCloudSyncEnabled()) return;
  const normalized = relPath.replace(/\\/g, '/').replace(/^\/+/, '');
  const key = `${SHARED_FILES_PREFIX}/${normalized}`;
  try {
    const db = adminDb();
    await db.storage.from(BUCKET).upload(key, buffer, {
      contentType: contentType || 'application/octet-stream',
      upsert: true,
    });
  } catch {
    // Non-fatal
  }
}

/**
 * Downloads a binary file from Supabase Storage to local cache if missing locally.
 */
export async function ensureBinaryFromCloud(
  relPath: string,
  localAbsPath: string
): Promise<Buffer | null> {
  if (fs.existsSync(localAbsPath)) {
    return fs.readFileSync(localAbsPath);
  }
  if (!isCloudSyncEnabled()) return null;

  const normalized = relPath.replace(/\\/g, '/').replace(/^\/+/, '');
  const key = `${SHARED_FILES_PREFIX}/${normalized}`;
  try {
    const db = adminDb();
    const { data, error } = await db.storage.from(BUCKET).download(key);
    if (error || !data) return null;
    const arr = await data.arrayBuffer();
    const buf = Buffer.from(arr);
    writeAtomicLocal(localAbsPath, buf);
    return buf;
  } catch {
    return null;
  }
}
