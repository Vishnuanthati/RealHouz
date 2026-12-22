import { NextResponse } from 'next/server';
import { resubmitProfessionalDocuments } from '@/lib/professional-store';

const ALLOWED_MIME = new Set(['application/pdf', 'image/png', 'image/jpeg', 'image/jpg']);
const MAX_FILE_BYTES = 10 * 1024 * 1024;

export async function POST(req: Request) {
  try {
    const form = await req.formData();
    const email = String(form.get('email') ?? '').trim().toLowerCase();
    const registrationId = String(form.get('registrationId') ?? '').trim();
    const notes = String(form.get('notes') ?? '').trim();

    if (!email || !registrationId) {
      return NextResponse.json(
        { error: 'Enter your registered email address and Professional Registration ID.' },
        { status: 400 }
      );
    }

    const uploadedFiles: Array<{ key: string; label: string; file: File }> = [];
    for (const [fieldKey, value] of form.entries()) {
      if (fieldKey.startsWith('doc_') && value instanceof File && value.size > 0) {
        if (value.size > MAX_FILE_BYTES || !ALLOWED_MIME.has(value.type)) {
          return NextResponse.json(
            { error: `${value.name} must be a PDF, JPG, or PNG file under 10 MB.` },
            { status: 400 }
          );
        }
        const key = fieldKey.replace(/^doc_/, '');
        uploadedFiles.push({ key, label: key, file: value });
      }
    }

    if (uploadedFiles.length === 0 && !notes) {
      return NextResponse.json(
        { error: 'Upload at least one updated document or provide correction notes.' },
        { status: 400 }
      );
    }

    const updated = await resubmitProfessionalDocuments({
      email,
      registrationId,
      notes,
      uploadedFiles,
    });

    return NextResponse.json({
      ok: true,
      message:
        'Your updated documents and details have been resubmitted for administrator review.',
      registrationId: updated.registrationId,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to resubmit documents.';
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
