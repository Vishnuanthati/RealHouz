import { NextResponse } from 'next/server';
import { z } from 'zod';
import { detectRoomFromImage } from '@/lib/ai-interior-server';

const detectSchema = z.object({
  roomImageDataUrl: z.string().min(30, 'Upload a valid room image first.'),
});

export async function POST(req: Request) {
  try {
    const raw = await req.json();
    const parsed = detectSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid room image payload.' },
        { status: 400 }
      );
    }

    const { analysis, provider } = await detectRoomFromImage(parsed.data.roomImageDataUrl);
    return NextResponse.json({
      analysis,
      provider,
      detected: Boolean(analysis),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to analyze room image.';
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
