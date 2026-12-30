import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, test } from 'vitest';
import { ensurePersistentDefaultAgents, SEED_DEFAULT_AGENTS } from '@/lib/agents/default-agents';
import { publicAgents } from '@/lib/agents/directory';

describe('Agents Directory & Persistent Default Agents', () => {
  const tempDirs: string[] = [];

  afterEach(() => {
    delete process.env.REALHOUZ_DATA_DIR;
    for (const dir of tempDirs.splice(0)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  test('seeds original default agent idempotently without duplicates', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'realhouz-agents-'));
    tempDirs.push(dir);
    process.env.REALHOUZ_DATA_DIR = dir;

    const first = await ensurePersistentDefaultAgents();
    expect(first).toHaveLength(SEED_DEFAULT_AGENTS.length);

    const second = await ensurePersistentDefaultAgents();
    expect(second).toHaveLength(SEED_DEFAULT_AGENTS.length);

    const all = await publicAgents();
    expect(all).toHaveLength(1);
    expect(all[0].name).toBe('Mira Varma');
    expect(all[0].agency).toBe('Lake Court Realty (demo)');
  });
});
