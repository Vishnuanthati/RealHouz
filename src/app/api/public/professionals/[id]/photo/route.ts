import { NextRequest, NextResponse } from 'next/server';
import { findProfessionalById, readProfessionalDocument } from '@/lib/professional-store';

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const pro = findProfessionalById(id);
  if (!pro || pro.status !== 'Approved' || pro.accountStatus !== 'Active') {
    return NextResponse.json({ error: 'Not found' }, { status: 404 });
  }

  const kind = new URL(_req.url).searchParams.get('kind');
  const key = pro.category==='materials' && (kind==='shopExterior'||kind==='shopInterior') ? kind : 'profilePhoto';
  const photo = readProfessionalDocument(pro.id, key);
  if (!photo || !photo.mimeType.startsWith('image/')) {
    return NextResponse.json({ error: 'Photo not found' }, { status: 404 });
  }

  return new NextResponse(new Uint8Array(photo.buffer), {
    status: 200,
    headers: {
      'Content-Type': photo.mimeType,
      'Cache-Control': 'private, max-age=0, must-revalidate',
      'X-Content-Type-Options':'nosniff',
    },
  });
}
