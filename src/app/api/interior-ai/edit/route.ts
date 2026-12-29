import { NextResponse } from 'next/server';
import { aiEditRequestSchema, buildInteriorEditPrompt } from '@/lib/ai-interior-redesign';
import { generateInteriorImagesFromApi } from '@/lib/ai-interior-server';

export async function POST(req: Request) {
  try {
    const raw = await req.json();
    const parsed = aiEditRequestSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid design edit request.' },
        { status: 400 }
      );
    }

    const promptUsed = buildInteriorEditPrompt({
      instruction: parsed.data.instruction,
      roomType: parsed.data.roomType,
      style: parsed.data.style,
      preservation: parsed.data.preservation,
    });

    const variations = await generateInteriorImagesFromApi({
      roomImageDataUrl: parsed.data.currentImageDataUrl,
      prompt: promptUsed,
      variations: 1,
    });

    return NextResponse.json({
      updatedDesign: variations[0],
      promptUsed,
    });
  } catch (err) {
    if (err instanceof Error && err.name === 'AiProviderNotConfiguredError') {
      return NextResponse.json(
        { error: err.message, code: 'AI_PROVIDER_UNCONFIGURED' },
        { status: 503 }
      );
    }
    const message =
      err instanceof Error ? err.message : 'Unable to customize the generated design.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
