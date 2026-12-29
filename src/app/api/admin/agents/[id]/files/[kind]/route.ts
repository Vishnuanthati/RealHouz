import { endpoint, reviewer, PartnerError } from '@/lib/agents/db';
import { getAgentFile } from '@/lib/agents/applications';
export async function GET(req: Request, ctx: { params: Promise<{ id: string; kind: string }> }) {
  return endpoint(async () => {
    const { id, kind } = await ctx.params;
    const download = new URL(req.url).searchParams.has('download');
    await reviewer(download ? 'documents:download' : 'documents:view');
    if (kind !== 'photo' && kind !== 'certificate')
      throw new PartnerError(404, 'File unavailable.');
    return getAgentFile(id, kind, true, download);
  });
}
