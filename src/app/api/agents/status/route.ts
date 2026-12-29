import { z } from 'zod';
import { applicantStatus } from '@/lib/agents/applications';
import { endpoint } from '@/lib/agents/db';
export async function POST(req: Request) {
  return endpoint(async () => {
    const { email, password } = z
      .object({ email: z.email(), password: z.string().min(1).max(128) })
      .parse(await req.json());
    const { status, reason } = await applicantStatus(email, password);
    return Response.json({ status, reason }, { headers: { 'Cache-Control': 'no-store' } });
  });
}
