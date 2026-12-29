import { getAgentFile } from '@/lib/agents/applications';
import { endpoint } from '@/lib/agents/db';
export async function GET(_: Request, ctx: { params: Promise<{ id: string }> }) {
  return endpoint(async () => getAgentFile((await ctx.params).id, 'photo', false, false));
}
