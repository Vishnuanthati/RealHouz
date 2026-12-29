import { z } from 'zod';
import { endpoint } from '@/lib/agents/db';
import {
  callRequestStatuses,
  getAuthenticatedAgentDashboard,
  updateAuthenticatedAgentRequestStatus,
  type CallRequestStatus,
} from '@/lib/agents/property-agent';

export const dynamic = 'force-dynamic';

const patchSchema = z.object({
  requestId: z.string().trim().min(1, 'Request ID is required.'),
  status: z.enum(callRequestStatuses as [CallRequestStatus, ...CallRequestStatus[]]),
});

export async function GET() {
  return endpoint(async () => {
    const dashboard = await getAuthenticatedAgentDashboard();
    return Response.json(
      {
        name: dashboard.agent.name,
        ...dashboard,
      },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  });
}

export async function PATCH(request: Request) {
  return endpoint(async () => {
    const parsed = patchSchema.parse(await request.json());
    const updated = await updateAuthenticatedAgentRequestStatus(parsed.requestId, parsed.status);
    return Response.json(updated);
  });
}
