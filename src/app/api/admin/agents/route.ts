import { getAppOrigin } from '@/lib/auth-server';
import { z } from 'zod';
import { endpoint, reviewer } from '@/lib/agents/db';
import { adminApplications, deliverNotification, reviewApplication } from '@/lib/agents/reviews';
export async function GET() {
  return endpoint(async () => {
    await reviewer();
    return Response.json(await adminApplications(), { headers: { 'Cache-Control': 'no-store' } });
  });
}
export async function POST(req: Request) {
  return endpoint(async () => {
    const admin = await reviewer();
    const data = await req.json();
    if (data?.action === 'Retry email') {
      const { id, notification } = z.object({ id: z.uuid(), notification: z.uuid() }).parse(data);
      return Response.json({ emailStatus: await deliverNotification(notification, id) });
    }
    return Response.json(await reviewApplication(data, admin.email, getAppOrigin(req)));
  });
}
