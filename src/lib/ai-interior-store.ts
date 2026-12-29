import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  AiDesignToolId,
  AiInteriorRedesignConfig,
  AiInteriorStyle,
  AiRoomType,
  SavedAiInteriorDesign,
} from './ai-interior-redesign';
import { parseImageDataUrl } from './ai-interior-server';
import { getDataRoot } from './data-dir';
import { adminDb, hasSupabaseAdmin } from './supabase-admin';

const STORE_FILENAME = 'ai-interior-designs.json';
const STORAGE_BUCKET = 'ai-interior-designs';

function getStorePath(): string {
  return path.join(getDataRoot(), STORE_FILENAME);
}

function readLocalStore(): SavedAiInteriorDesign[] {
  try {
    const file = getStorePath();
    if (!fs.existsSync(file)) return [];
    const parsed = JSON.parse(fs.readFileSync(file, 'utf8'));
    return Array.isArray(parsed) ? (parsed as SavedAiInteriorDesign[]) : [];
  } catch {
    return [];
  }
}

function writeLocalStore(items: SavedAiInteriorDesign[]): void {
  const file = getStorePath();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${crypto.randomUUID()}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(items, null, 2), 'utf8');
  fs.renameSync(tmp, file);
}

function canUseSupabase(): boolean {
  if (process.env.VITEST || process.env.NODE_ENV === 'test' || process.env.REALHOUZ_DATA_DIR) {
    return false;
  }
  return hasSupabaseAdmin();
}

let bucketChecked = false;
async function ensureStorageBucket(): Promise<void> {
  if (bucketChecked || !canUseSupabase()) return;
  try {
    const db = adminDb();
    const { data } = await db.storage.getBucket(STORAGE_BUCKET);
    if (!data) {
      await db.storage.createBucket(STORAGE_BUCKET, { public: true });
    }
    bucketChecked = true;
  } catch {
    // Non-fatal: fallback to data URL if bucket creation is restricted
  }
}

async function persistImageToSupabaseStorage(
  ownerId: string,
  designId: string,
  slot: string,
  imageInput: string
): Promise<string> {
  if (!imageInput.startsWith('data:image/') || !canUseSupabase()) {
    return imageInput;
  }
  try {
    await ensureStorageBucket();
    const parsed = parseImageDataUrl(imageInput);
    const db = adminDb();
    const objectPath = `${ownerId.replace(/[^a-zA-Z0-9_-]/g, '_')}/${designId}/${slot}.${parsed.extension}`;
    const { error } = await db.storage.from(STORAGE_BUCKET).upload(objectPath, parsed.buffer, {
      contentType: parsed.mimeType,
      upsert: true,
    });
    if (error) return imageInput;
    const { data } = db.storage.from(STORAGE_BUCKET).getPublicUrl(objectPath);
    return data?.publicUrl || imageInput;
  } catch {
    return imageInput;
  }
}

function mapSupabaseRow(row: Record<string, unknown>): SavedAiInteriorDesign {
  return {
    id: String(row.id),
    ownerId: String(row.owner_id),
    projectId: row.project_id ? String(row.project_id) : null,
    name: String(row.name),
    tool: String(row.tool) as AiDesignToolId,
    roomType: String(row.room_type) as AiRoomType,
    style: String(row.style) as AiInteriorStyle,
    originalImageUrl: String(row.original_image_url),
    generatedImageUrl: String(row.generated_image_url),
    variations: Array.isArray(row.variations)
      ? (row.variations as SavedAiInteriorDesign['variations'])
      : [],
    config: row.config as AiInteriorRedesignConfig,
    promptUsed: String(row.prompt_used || ''),
    editHistory: Array.isArray(row.edit_history)
      ? (row.edit_history as SavedAiInteriorDesign['editHistory'])
      : [],
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

export async function listSavedAiDesigns(
  ownerId: string,
  projectId?: string | null
): Promise<SavedAiInteriorDesign[]> {
  if (canUseSupabase()) {
    try {
      const db = adminDb();
      let query = db
        .from('ai_interior_designs')
        .select('*')
        .eq('owner_id', ownerId)
        .order('created_at', { ascending: false })
        .limit(50);
      if (projectId) {
        query = query.eq('project_id', projectId);
      }
      const { data, error } = await query;
      if (!error && Array.isArray(data)) {
        return data.map((r) => mapSupabaseRow(r as Record<string, unknown>));
      }
    } catch {
      // Fall through to local store
    }
  }

  return readLocalStore()
    .filter((d) => d.ownerId === ownerId && (!projectId || d.projectId === projectId))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export async function createSavedAiDesign(input: {
  ownerId: string;
  projectId?: string | null;
  name: string;
  tool: AiDesignToolId;
  roomType: AiRoomType;
  style: AiInteriorStyle;
  originalImageDataUrl: string;
  generatedImageDataUrl: string;
  variations: Array<{ id: string; imageUrl: string; promptUsed: string }>;
  config: AiInteriorRedesignConfig;
  promptUsed: string;
  editHistory: Array<{ instruction: string; imageUrl: string; createdAt: string }>;
}): Promise<SavedAiInteriorDesign> {
  const id = crypto.randomUUID();
  const now = new Date().toISOString();

  const originalImageUrl = await persistImageToSupabaseStorage(
    input.ownerId,
    id,
    'original',
    input.originalImageDataUrl
  );
  const generatedImageUrl = await persistImageToSupabaseStorage(
    input.ownerId,
    id,
    'generated-main',
    input.generatedImageDataUrl
  );
  const variations = await Promise.all(
    input.variations.map(async (v, i) => ({
      ...v,
      imageUrl: await persistImageToSupabaseStorage(input.ownerId, id, `var-${i + 1}`, v.imageUrl),
    }))
  );

  const record: SavedAiInteriorDesign = {
    id,
    ownerId: input.ownerId,
    projectId: input.projectId ?? null,
    name: input.name.trim() || `${input.roomType} · ${input.style}`,
    tool: input.tool,
    roomType: input.roomType,
    style: input.style,
    originalImageUrl,
    generatedImageUrl,
    variations,
    config: input.config,
    promptUsed: input.promptUsed,
    editHistory: input.editHistory,
    createdAt: now,
    updatedAt: now,
  };

  if (canUseSupabase()) {
    try {
      const db = adminDb();
      const { data, error } = await db
        .from('ai_interior_designs')
        .insert({
          id: record.id,
          owner_id: record.ownerId,
          project_id: record.projectId,
          name: record.name,
          tool: record.tool,
          room_type: record.roomType,
          style: record.style,
          original_image_url: record.originalImageUrl,
          generated_image_url: record.generatedImageUrl,
          variations: record.variations,
          config: record.config,
          prompt_used: record.promptUsed,
          edit_history: record.editHistory,
          created_at: record.createdAt,
          updated_at: record.updatedAt,
        })
        .select('*')
        .single();
      if (!error && data) {
        return mapSupabaseRow(data as Record<string, unknown>);
      }
    } catch {
      // Fall through to local store
    }
  }

  const all = readLocalStore();
  all.unshift(record);
  writeLocalStore(all);
  return record;
}

export async function renameSavedAiDesign(
  id: string,
  ownerId: string,
  name: string
): Promise<SavedAiInteriorDesign | null> {
  const trimmed = name.trim();
  if (!trimmed) return null;
  const now = new Date().toISOString();

  if (canUseSupabase()) {
    try {
      const db = adminDb();
      const { data, error } = await db
        .from('ai_interior_designs')
        .update({ name: trimmed, updated_at: now })
        .eq('id', id)
        .eq('owner_id', ownerId)
        .select('*')
        .single();
      if (!error && data) {
        return mapSupabaseRow(data as Record<string, unknown>);
      }
    } catch {
      // Fall through
    }
  }

  const all = readLocalStore();
  const idx = all.findIndex((d) => d.id === id && d.ownerId === ownerId);
  if (idx === -1) return null;
  all[idx] = { ...all[idx], name: trimmed, updatedAt: now };
  writeLocalStore(all);
  return all[idx];
}

export async function deleteSavedAiDesign(id: string, ownerId: string): Promise<boolean> {
  if (canUseSupabase()) {
    try {
      const db = adminDb();
      const { error } = await db
        .from('ai_interior_designs')
        .delete()
        .eq('id', id)
        .eq('owner_id', ownerId);
      if (!error) return true;
    } catch {
      // Fall through
    }
  }

  const all = readLocalStore();
  const next = all.filter((d) => !(d.id === id && d.ownerId === ownerId));
  if (next.length === all.length) return false;
  writeLocalStore(next);
  return true;
}
