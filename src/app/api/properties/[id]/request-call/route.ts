import { NextRequest } from 'next/server';
import { endpoint } from '@/lib/agents/db';
import { submitPropertyCallRequest } from '@/lib/agents/property-agent';

export const dynamic = 'force-dynamic';

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> },
) {
  return endpoint(async () => {
    const { id } = await context.params;
    const body = await request.json();
    const origin =
      process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
      request.headers.get('origin') ||
      request.nextUrl.origin;

    const result = await submitPropertyCallRequest({
      propertyId: id,
      input: body,
      origin,
    });

    return Response.json(result, { status: 201 });
  });
}
