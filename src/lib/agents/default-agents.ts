import fs from 'node:fs';
import path from 'node:path';
import { hydrateSharedFiles, syncJsonWriteToCloud } from '@/lib/cloud-store';
import { getDataRoot } from '@/lib/data-dir';
import type { PublicAgent } from './shared';

const DEFAULT_AGENTS_FILE = 'default-agents.json';

export const SEED_DEFAULT_AGENTS: readonly PublicAgent[] = [
  {
    id: 'agent-default-01',
    name: 'Mira Varma',
    agent_type: 'Individual Broker',
    agency: 'Lake Court Realty (demo)',
    experience: 6,
    city: 'Hyderabad',
    locations: ['Kokapet', 'Narsingi'],
    languages: ['Telugu', 'English'],
    specializations: ['Residential plots', 'Villas'],
    biography:
      'A fictional profile illustrating how local partners can help buyers explore plots and villas in western Hyderabad.',
    demo: true,
    rera_id: null,
    authority: null,
    expiry: null,
    has_photo: false,
    listings: [],
  },
];

function getStorePath(): string {
  return path.join(getDataRoot(), DEFAULT_AGENTS_FILE);
}

export async function ensurePersistentDefaultAgents(): Promise<PublicAgent[]> {
  await hydrateSharedFiles([DEFAULT_AGENTS_FILE]);
  const filePath = getStorePath();

  const merged = [...SEED_DEFAULT_AGENTS];
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const raw = JSON.stringify(merged, null, 2);
  fs.writeFileSync(filePath, raw, 'utf8');
  syncJsonWriteToCloud(DEFAULT_AGENTS_FILE, raw);

  return merged;
}
