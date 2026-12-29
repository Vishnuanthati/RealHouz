import Link from 'next/link';
import AgentDashboardClient from '@/components/agents/agent-dashboard-client';
import { PartnerError } from '@/lib/agents/db';
import { getAuthenticatedAgentDashboard } from '@/lib/agents/property-agent';

export const dynamic = 'force-dynamic';

export default async function Page() {
  let dashboard;
  try {
    dashboard = await getAuthenticatedAgentDashboard();
  } catch (e) {
    return (
      <main className="rh-page rh-dashboard">
        <h1>Agent dashboard</h1>
        <p>
          {e instanceof PartnerError ? e.message : 'The agent inbox is temporarily unavailable.'}
        </p>
        <Link className="rh-link" href="/?signin=1&role=agent">
          Sign in to RealHouz
        </Link>
      </main>
    );
  }

  return <AgentDashboardClient initialData={dashboard} />;
}
