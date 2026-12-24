import { NextRequest, NextResponse } from 'next/server';
import {
  computeDashboardOverview,
  globalAdminSearch,
  requireAdminPermission,
} from '@/lib/admin-store';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const auth = await requireAdminPermission('dashboard:view');
  if (!auth.ok) {
    return NextResponse.json({ error: auth.error }, { status: auth.status });
  }

  const sp = req.nextUrl.searchParams;
  const searchQuery = sp.get('q');
  if (searchQuery !== null) {
    return NextResponse.json({
      results: globalAdminSearch(searchQuery),
    });
  }

  const range = (sp.get('range') as
    | 'today'
    | '7d'
    | '30d'
    | '3m'
    | '6m'
    | 'year'
    | 'custom'
    | null) || '30d';
  const from = sp.get('from') || undefined;
  const to = sp.get('to') || undefined;

  const overview = await computeDashboardOverview({ range, from, to });
  return NextResponse.json({
    admin: auth.admin,
    ...overview,
  });
}
