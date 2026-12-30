import { NextResponse } from 'next/server';
import {
  aiRedesignRequestSchema,
  buildInteriorRedesignPrompt,
  type AiInteriorRedesignConfig,
  type RoomAnalysisSummary,
} from '@/lib/ai-interior-redesign';
import {
  generateInteriorImagesFromApi,
  getImageGenerationProviderStatus,
} from '@/lib/ai-interior-server';

export async function GET() {
  return NextResponse.json(getImageGenerationProviderStatus());
}

export async function POST(req: Request) {
  try {
    const raw = await req.json();
    const parsed = aiRedesignRequestSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid AI interior redesign request.' },
        { status: 400 }
      );
    }

    const config = parsed.data.config as AiInteriorRedesignConfig;
    const analysis = parsed.data.roomAnalysis as Partial<RoomAnalysisSummary> | null | undefined;
    const promptUsed = buildInteriorRedesignPrompt(
      config,
      analysis,
      Boolean(parsed.data.inspirationImageDataUrl),
      parsed.data.dreamPrompt
    );

    const variations = await generateInteriorImagesFromApi({
      roomImageDataUrl: parsed.data.roomImageDataUrl,
      inspirationImageDataUrl: parsed.data.inspirationImageDataUrl,
      prompt: promptUsed,
      variations: config.variations,
    });

    return NextResponse.json({
      variations,
      promptUsed,
      provider: variations[0]?.provider ?? null,
    });
  } catch (err) {
    if (err instanceof Error && err.name === 'AiProviderNotConfiguredError') {
      return NextResponse.json(
        { error: err.message, code: 'AI_PROVIDER_UNCONFIGURED' },
        { status: 503 }
      );
    }
    const message =
      err instanceof Error ? err.message : 'Unable to generate AI interior design.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
