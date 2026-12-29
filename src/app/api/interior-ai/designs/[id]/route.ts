import { NextResponse } from 'next/server';
import { z } from 'zod';
import { deleteSavedAiDesign, renameSavedAiDesign } from '@/lib/ai-interior-store';
import { getSessionUser } from '@/lib/auth-server';

const renameSchema = z.object({
  name: z.string().trim().min(1, 'Name cannot be empty.').max(120),
});

async function resolveOwnerId(req: Request): Promise<string> {
  const session = await getSessionUser();
  if (session?.id) return session.id;
  const headerOwner = req.headers.get('x-realhouz-owner-id')?.trim();
  return headerOwner || 'guest-local';
}

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const ownerId = await resolveOwnerId(req);
    const parsed = renameSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid design name.' },
        { status: 400 }
      );
    }

    const updated = await renameSavedAiDesign(id, ownerId, parsed.data.name);
    if (!updated) {
      return NextResponse.json({ error: 'Saved design not found.' }, { status: 404 });
    }
    return NextResponse.json({ design: updated });
  } catch {
    return NextResponse.json({ error: 'Could not rename saved design.' }, { status: 400 });
  }
}

export async function DELETE(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const ownerId = await resolveOwnerId(req);
    const deleted = await deleteSavedAiDesign(id, ownerId);
    if (!deleted) {
      return NextResponse.json({ error: 'Saved design not found.' }, { status: 404 });
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: 'Could not delete saved design.' }, { status: 400 });
  }
}
