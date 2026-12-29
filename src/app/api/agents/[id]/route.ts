import { publicAgents } from '@/lib/agents/directory';
import { endpoint, PartnerError } from '@/lib/agents/db';
export async function GET(_: Request, ctx: { params: Promise<{ id: string }> }) {
  return endpoint(async () => {
    const [agent] = await publicAgents((await ctx.params).id);
    if (!agent) throw new PartnerError(404, 'Agent unavailable.');
    return Response.json(agent);
  });
}
