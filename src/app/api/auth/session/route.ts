import { NextResponse } from 'next/server';
import {
  getSessionCookieOptions,
  getSessionUser,
  SESSION_COOKIE_NAME,
} from '@/lib/auth-server';

export async function GET() {
  const user = await getSessionUser();
  if (user?.role === 'agent') {
    const {db} = await import('@/lib/agents/db');
    const active = await db().query("select 1 from realhouz_partners.applications where id=$1 and status='APPROVED' and approved_at=$2::timestamptz",[user.id,user.agentApproval]);
    if (!active.rowCount) return NextResponse.json({user:null});
  }
  return NextResponse.json({ user });
}

export async function DELETE(req: Request) {
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE_NAME, '', {
    ...getSessionCookieOptions(req),
    maxAge: 0,
  });
  return res;
}
