import { createCustomerRequest } from '@/lib/agents/directory';
import { endpoint } from '@/lib/agents/db';
export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return endpoint(async () =>
    Response.json(await createCustomerRequest((await ctx.params).id, await req.json()), {
      status: 201,
    }),
  );
}
