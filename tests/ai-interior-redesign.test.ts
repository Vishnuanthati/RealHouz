import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, test } from 'vitest';
import {
  AI_DESIGN_TOOLS,
  AI_INTERIOR_STYLES,
  AI_ROOM_TYPES,
  buildInteriorEditPrompt,
  buildInteriorRedesignPrompt,
  DEFAULT_AI_REDESIGN_CONFIG,
} from '@/lib/ai-interior-redesign';
import {
  getImageGenerationProviderStatus,
  parseImageDataUrl,
} from '@/lib/ai-interior-server';
import {
  createSavedAiDesign,
  deleteSavedAiDesign,
  listSavedAiDesigns,
  renameSavedAiDesign,
} from '@/lib/ai-interior-store';

const SAMPLE_PNG_DATA_URL =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

describe('AI Interior Redesign Engine & Persistence', () => {
  const tempDirs: string[] = [];

  afterEach(() => {
    delete process.env.REALHOUZ_DATA_DIR;
    for (const dir of tempDirs.splice(0)) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  test('exposes all 11 AI design tools, 12 room types, and 14 interior styles', () => {
    expect(AI_DESIGN_TOOLS).toHaveLength(11);
    expect(AI_ROOM_TYPES).toHaveLength(12);
    expect(AI_INTERIOR_STYLES).toHaveLength(14);
    expect(AI_DESIGN_TOOLS.map((t) => t.label)).toContain('AI Interior Redesign');
    expect(AI_DESIGN_TOOLS.map((t) => t.label)).toContain('Empty Room Furnishing');
    expect(AI_DESIGN_TOOLS.map((t) => t.label)).toContain('Bathroom Makeover');
    expect(AI_ROOM_TYPES.map((r) => r.id)).toContain('Pooja Room');
    expect(AI_INTERIOR_STYLES.map((s) => s.id)).toContain('Traditional Indian');
    expect(AI_INTERIOR_STYLES.map((s) => s.id)).toContain('AI Recommended');
  });

  test('buildInteriorRedesignPrompt incorporates preferences, preservation rules, and analysis', () => {
    const prompt = buildInteriorRedesignPrompt(
      {
        ...DEFAULT_AI_REDESIGN_CONFIG,
        tool: 'ai-interior-redesign',
        roomType: 'Master Bedroom',
        style: 'Japandi',
        budgetInr: 750000,
        additionalRequirements: 'Add warm oak bedside pendants',
      },
      {
        detectedRoomType: 'Master Bedroom',
        observedElements: ['large balcony window', 'wooden door'],
        perspectiveNotes: 'wide corner view',
      },
      true
    );

    expect(prompt).toContain('Master Bedroom');
    expect(prompt).toContain('Japandi');
    expect(prompt).toContain('large balcony window');
    expect(prompt).toContain('structural walls');
    expect(prompt).toContain('all doors and door frames');
    expect(prompt).toContain('all windows and natural light openings');
    expect(prompt).toContain('Add warm oak bedside pendants');
    expect(prompt).toContain('reference image');
  });

  test('buildInteriorRedesignPrompt honors custom dreamPrompt while preserving structure', () => {
    const prompt = buildInteriorRedesignPrompt(
      DEFAULT_AI_REDESIGN_CONFIG,
      null,
      false,
      'Warm Japandi living room with oak wood slats, linen sofa, and paper pendant lamp'
    );
    expect(prompt).toContain('Warm Japandi living room with oak wood slats');
    expect(prompt).toContain('structural walls');
    expect(prompt).toContain('all doors and door frames');
    expect(prompt).toContain('all windows and natural light openings');
  });

  test('buildInteriorEditPrompt preserves unmentioned elements while applying user edit', () => {
    const prompt = buildInteriorEditPrompt({
      instruction: 'Change the sofa colour to blue',
      roomType: 'Living Room',
      style: 'Modern',
    });
    expect(prompt).toContain('Change the sofa colour to blue');
    expect(prompt).toContain('Preserve');
    expect(prompt).toContain('Living Room');
  });

  test('parseImageDataUrl validates allowed formats and rejects invalid payloads', () => {
    const parsed = parseImageDataUrl(SAMPLE_PNG_DATA_URL);
    expect(parsed.mimeType).toBe('image/png');
    expect(parsed.extension).toBe('png');
    expect(parsed.buffer.byteLength).toBeGreaterThan(0);

    expect(() => parseImageDataUrl('data:image/gif;base64,R0lGODlhAQABAAAAACw=')).toThrow();
    expect(() => parseImageDataUrl('not-an-image')).toThrow();
  });

  test('getImageGenerationProviderStatus reports unconfigured clearly when API keys are absent', () => {
    const prevGemini = process.env.GEMINI_API_KEY;
    const prevOpenAi = process.env.OPENAI_API_KEY;
    const prevRep = process.env.REPLICATE_API_TOKEN;
    delete process.env.GEMINI_API_KEY;
    delete process.env.OPENAI_API_KEY;
    delete process.env.REPLICATE_API_TOKEN;

    const status = getImageGenerationProviderStatus();
    expect(status.configured).toBe(false);
    expect(status.message).toContain('GEMINI_API_KEY');

    if (prevGemini !== undefined) process.env.GEMINI_API_KEY = prevGemini;
    if (prevOpenAi !== undefined) process.env.OPENAI_API_KEY = prevOpenAi;
    if (prevRep !== undefined) process.env.REPLICATE_API_TOKEN = prevRep;
  });

  test('saves, lists, renames, and deletes AI interior designs cleanly', async () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'realhouz-ai-interior-'));
    tempDirs.push(dir);
    process.env.REALHOUZ_DATA_DIR = dir;

    const created = await createSavedAiDesign({
      ownerId: 'user-test-1',
      projectId: 'proj-101',
      name: 'Living Room Modern Gold',
      tool: 'ai-interior-redesign',
      roomType: 'Living Room',
      style: 'Modern',
      originalImageDataUrl: SAMPLE_PNG_DATA_URL,
      generatedImageDataUrl: SAMPLE_PNG_DATA_URL,
      variations: [{ id: 'v1', imageUrl: SAMPLE_PNG_DATA_URL, promptUsed: 'prompt' }],
      config: DEFAULT_AI_REDESIGN_CONFIG,
      promptUsed: 'prompt',
      editHistory: [],
    });

    const list = await listSavedAiDesigns('user-test-1', 'proj-101');
    expect(list).toHaveLength(1);
    expect(list[0].name).toBe('Living Room Modern Gold');

    const renamed = await renameSavedAiDesign(created.id, 'user-test-1', 'Living Room Updated');
    expect(renamed?.name).toBe('Living Room Updated');

    const deleted = await deleteSavedAiDesign(created.id, 'user-test-1');
    expect(deleted).toBe(true);

    const afterDelete = await listSavedAiDesigns('user-test-1', 'proj-101');
    expect(afterDelete).toHaveLength(0);
  });
});
