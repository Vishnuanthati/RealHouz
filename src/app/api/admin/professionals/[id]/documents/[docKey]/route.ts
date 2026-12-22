import { NextRequest, NextResponse } from 'next/server';
import { hasAdminPermission } from '@/lib/admin-rbac';
import { appendAdminActivityLog, getAuthenticatedAdmin } from '@/lib/admin-store';
import { readProfessionalDocument } from '@/lib/professional-store';

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string; docKey: string }> }
) {
  const isDownload = req.nextUrl.searchParams.get('download') === '1';
  const admin = await getAuthenticatedAdmin();

  if (!admin) {
    return NextResponse.json({ error: 'Authorized administrator required.' }, { status: 403 });
  }

  const authorized = isDownload
    ? hasAdminPermission(admin, 'documents:download')
    : hasAdminPermission(admin, 'documents:view') || hasAdminPermission(admin, 'sellers:view');

  if (!authorized) {
    return NextResponse.json({ error: 'Document permission required.' }, { status: 403 });
  }

  const { id, docKey } = await context.params;
  const doc = readProfessionalDocument(id, docKey);
  if (!doc) {
    return NextResponse.json({ error: 'Document not found.' }, { status: 404 });
  }

  appendAdminActivityLog({
    admin,
    action: isDownload
      ? 'Downloaded Professional Verification Document'
      : 'Previewed Professional Verification Document',
    module: 'BuildConnect Professionals',
    targetType: 'professional_document',
    targetId: `${id}:${docKey}`,
    targetLabel: `${docKey} (${doc.originalName})`,
  });

  return new NextResponse(new Uint8Array(doc.buffer), {
    status: 200,
    headers: {
      'Content-Type': doc.mimeType,
      'Content-Disposition': `${isDownload ? 'attachment' : 'inline'}; filename="${doc.originalName}"`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'no-store',
    },
  });
}
