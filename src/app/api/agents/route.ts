import { publicAgents } from '@/lib/agents/directory';
import { endpoint } from '@/lib/agents/db';
export async function GET() {
  return endpoint(async () => Response.json(await publicAgents()));
}
