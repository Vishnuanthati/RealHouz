import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  type AiDesignToolId,
  type AiInteriorRedesignConfig,
  type AiInteriorStyle,
  type AiRoomType,
} from '@/lib/ai-interior-redesign';
import { createSavedAiDesign, listSavedAiDesigns } from '@/lib/ai-interior-store';
import { getSessionUser } from '@/lib/auth-server';

const saveDesignSchema = z.object({
  projectId: z.string().optional().nullable(),
  name: z.string().trim().min(1, 'Enter a name for this design.').max(120),
  tool: z.string(),
  roomType: z.string(),
  style: z.string(),
  originalImageDataUrl: z.string().min(20),
  generatedImageDataUrl: z.string().min(20),
  variations: z
    .array(
      z.object({
        id: z.string(),
        imageUrl: z.string(),
        promptUsed: z.string(),
      })
    )
    .default([]),
  config: z.record(z.string(), z.unknown()),
  promptUsed: z.string().default(''),
  editHistory: z
    .array(
      z.object({
        instruction: z.string(),
        imageUrl: z.string(),
        createdAt: z.string(),
      })
    )
    .default([]),
});

async function resolveOwnerId(req?: Request): Promise<string> {
  const session = await getSessionUser();
  if (session?.id) return session.id;
  if (req) {
    const headerOwner = req.headers.get('x-realhouz-owner-id')?.trim();
    if (headerOwner) return headerOwner;
  }
  return 'guest-local';
}

export async function GET(req: Request) {
  try {
    const ownerId = await resolveOwnerId(req);
    const { searchParams } = new URL(req.url);
    const projectId = searchParams.get('projectId');
    const designs = await listSavedAiDesigns(ownerId, projectId);
    return NextResponse.json({ designs });
  } catch {
    return NextResponse.json({ error: 'Could not load saved AI designs.' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const ownerId = await resolveOwnerId(req);
    const raw = await req.json();
    const parsed = saveDesignSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid save payload.' },
        { status: 400 }
      );
    }

    const saved = await createSavedAiDesign({
      ownerId,
      projectId: parsed.data.projectId ?? null,
      name: parsed.data.name,
      tool: parsed.data.tool as AiDesignToolId,
      roomType: parsed.data.roomType as AiRoomType,
      style: parsed.data.style as AiInteriorStyle,
      originalImageDataUrl: parsed.data.originalImageDataUrl,
      generatedImageDataUrl: parsed.data.generatedImageDataUrl,
      variations: parsed.data.variations,
      config: parsed.data.config as unknown as AiInteriorRedesignConfig,
      promptUsed: parsed.data.promptUsed,
      editHistory: parsed.data.editHistory,
    });

    return NextResponse.json({ design: saved }, { status: 201 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Could not save AI design.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
