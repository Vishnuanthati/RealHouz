import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { hydrateSharedFile, hydrateSignInFiles } from '@/lib/cloud-store';

const storage = vi.hoisted(() => ({ download: vi.fn(), upload: vi.fn() }));
let directory: string;
vi.mock('@/lib/supabase-admin', () => ({
  hasSupabaseAdmin: () => true,
  adminDb: () => ({ storage: { from: () => storage } }),
}));
vi.mock('@/lib/data-dir', () => ({ getDataRoot: () => directory }));

beforeEach(() => {
  directory = fs.mkdtempSync(path.join(os.tmpdir(), 'realhouz-sync-'));
  vi.stubEnv('REALHOUZ_DATA_DIR', '');
  vi.stubEnv('VITEST', '');
  vi.stubEnv('NODE_ENV', 'production');
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
  fs.rmSync(directory, { recursive: true, force: true });
});

it('lets a sign-in time out while other callers share the same unfinished refresh', async () => {
  const { promise, resolve } = Promise.withResolvers<{ data: Blob; error: null }>();
  storage.download.mockReturnValue(promise);
  const filename = 'users.json';
  const refresh = hydrateSharedFile(filename);
  const deadline = new AbortController();
  const login = hydrateSignInFiles([filename], deadline.signal);
  deadline.abort(new DOMException('Timed out', 'TimeoutError'));
  await expect(login).rejects.toMatchObject({ name: 'TimeoutError' });
  expect(storage.download).toHaveBeenCalledTimes(1);
  resolve({ data: new Blob(['[]']), error: null });
  await refresh;
  expect(fs.readFileSync(path.join(directory, filename), 'utf8')).toBe('[]');
});

it('does not upload the local account file when a cloud read fails transiently', async () => {
  const filename = 'seller-registrations.json';
  fs.writeFileSync(path.join(directory, filename), '[]');
  storage.download.mockResolvedValue({ data: null, error: { status: 503 } });
  await hydrateSharedFile(filename);
  expect(storage.upload).not.toHaveBeenCalled();
});
