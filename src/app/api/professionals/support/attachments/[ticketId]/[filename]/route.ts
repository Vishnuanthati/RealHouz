import fs from 'node:fs';
import path from 'node:path';
import { NextResponse } from 'next/server';
import { getAuthenticatedAdmin, listSupportTickets } from '@/lib/admin-store';
import { hasAdminPermission } from '@/lib/admin-rbac';
import { getSessionUser } from '@/lib/auth-server';

const SUPPORT_ATTACH_ROOT = path.join(process.cwd(), '.data', 'documents', 'support');

export async function GET(
  _req: Request,
  context: { params: Promise<{ ticketId: string; filename: string }> }
) {
  const { ticketId, filename } = await context.params;
  const safeTicket = path.basename(decodeURIComponent(ticketId));
  const safeFile = path.basename(decodeURIComponent(filename));

  const admin = await getAuthenticatedAdmin();
  const session = await getSessionUser();

  const isAuthorizedAdmin = Boolean(admin && hasAdminPermission(admin, 'support:view'));
  let isTicketOwner = false;

  if (!isAuthorizedAdmin && session?.role === 'professional') {
    const ticket = listSupportTickets().find((t) => t.id === safeTicket);
    if (ticket && ticket.requesterId === session.id) {
      isTicketOwner = true;
    }
  }

  if (!isAuthorizedAdmin && !isTicketOwner) {
    return NextResponse.json({ error: 'Unauthorized to view this attachment.' }, { status: 403 });
  }

  const filePath = path.join(SUPPORT_ATTACH_ROOT, safeTicket, safeFile);
  if (!fs.existsSync(filePath)) {
    return NextResponse.json({ error: 'Attachment not found.' }, { status: 404 });
  }

  const ext = path.extname(safeFile).toLowerCase();
  const contentType =
    ext === '.pdf'
      ? 'application/pdf'
      : ext === '.png'
        ? 'image/png'
        : ext === '.webp'
          ? 'image/webp'
          : 'image/jpeg';

  const buf = fs.readFileSync(filePath);
  return new NextResponse(buf, {
    status: 200,
    headers: {
      'Content-Type': contentType,
      'Content-Disposition': `inline; filename="${safeFile}"`,
      'Cache-Control': 'private, max-age=300',
    },
  });
}
