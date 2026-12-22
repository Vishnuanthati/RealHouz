import fs from 'node:fs';
import path from 'node:path';
import { NextRequest, NextResponse } from 'next/server';
import { PROPERTY_MEDIA_ROOT } from '@/lib/seller-ecosystem-store';

const MIME_BY_EXT: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mov': 'video/quicktime',
};

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ propertyId: string; filename: string }> }
) {
  const { propertyId, filename } = await context.params;
  const safeProp = path.basename(propertyId);
  const safeFile = path.basename(filename);
  const fullPath = path.join(PROPERTY_MEDIA_ROOT, safeProp, safeFile);

  if (!fs.existsSync(fullPath)) {
    return NextResponse.json({ error: 'Media not found.' }, { status: 404 });
  }

  const ext = path.extname(safeFile).toLowerCase();
  const contentType = MIME_BY_EXT[ext] || 'application/octet-stream';
  const buffer = fs.readFileSync(fullPath);

  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      'Content-Type': contentType,
      'Cache-Control': 'public, max-age=300',
    },
  });
}
