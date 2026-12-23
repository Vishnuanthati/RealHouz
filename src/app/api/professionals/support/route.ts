import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { NextResponse } from 'next/server';
import {
  addProfessionalReplyToTicket,
  createSupportTicket,
  listSupportTickets,
} from '@/lib/admin-store';
import {
  PROFESSIONAL_SUPPORT_CATEGORIES,
  type SupportTicketAttachment,
} from '@/lib/admin-types';
import { getSessionUser } from '@/lib/auth-server';
import {
  createProfessionalNotification,
  findProfessionalById,
} from '@/lib/professional-store';

const ALLOWED_MIME = new Set([
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/pdf',
]);
const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_FILES = 3;
const SUPPORT_ATTACH_ROOT = path.join(process.cwd(), '.data', 'documents', 'support');

function safeFilename(name: string): string {
  const base = path.basename(name).replace(/[^a-zA-Z0-9._-]/g, '_');
  return base || `attachment-${Date.now()}`;
}

export async function GET() {
  const session = await getSessionUser();
  if (!session || session.role !== 'professional') {
    return NextResponse.json({ error: 'Professional authentication required.' }, { status: 403 });
  }

  const pro = findProfessionalById(session.id);
  if (!pro || pro.status !== 'Approved' || pro.accountStatus !== 'Active') {
    return NextResponse.json({ error: 'Active approved professional account required.' }, { status: 403 });
  }

  const tickets = listSupportTickets().filter(
    (t) => t.requesterRole === 'professional' && t.requesterId === pro.id
  );

  return NextResponse.json({ tickets });
}

export async function POST(req: Request) {
  const session = await getSessionUser();
  if (!session || session.role !== 'professional') {
    return NextResponse.json({ error: 'Professional authentication required.' }, { status: 403 });
  }

  const pro = findProfessionalById(session.id);
  if (!pro || pro.status !== 'Approved' || pro.accountStatus !== 'Active') {
    return NextResponse.json({ error: 'Active approved professional account required.' }, { status: 403 });
  }

  try {
    const contentType = req.headers.get('content-type') || '';
    let subject = '';
    let category = '';
    let description = '';
    let priority: 'Low' | 'Medium' | 'High' | 'Critical' = 'Medium';
    let relatedModule = '';
    let additionalComments = '';
    const uploadedFiles: File[] = [];

    if (contentType.includes('multipart/form-data')) {
      const form = await req.formData();
      subject = String(form.get('subject') || '').trim();
      category = String(form.get('category') || '').trim();
      description = String(form.get('description') || '').trim();
      const rawPriority = String(form.get('priority') || 'Medium').trim();
      if (['Low', 'Medium', 'High', 'Critical'].includes(rawPriority)) {
        priority = rawPriority as typeof priority;
      }
      relatedModule = String(form.get('relatedModule') || '').trim();
      additionalComments = String(form.get('additionalComments') || '').trim();

      for (const entry of form.getAll('attachments')) {
        if (entry instanceof File && entry.size > 0) {
          uploadedFiles.push(entry);
        }
      }
    } else {
      const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
      subject = String(body.subject || '').trim();
      category = String(body.category || '').trim();
      description = String(body.description || '').trim();
      const rawPriority = String(body.priority || 'Medium').trim();
      if (['Low', 'Medium', 'High', 'Critical'].includes(rawPriority)) {
        priority = rawPriority as typeof priority;
      }
      relatedModule = String(body.relatedModule || '').trim();
      additionalComments = String(body.additionalComments || '').trim();
    }

    if (subject.length < 3 || subject.length > 180) {
      return NextResponse.json(
        { error: 'Ticket subject must be between 3 and 180 characters.' },
        { status: 400 }
      );
    }
    if (!PROFESSIONAL_SUPPORT_CATEGORIES.includes(category as (typeof PROFESSIONAL_SUPPORT_CATEGORIES)[number])) {
      return NextResponse.json({ error: 'Select a valid issue category.' }, { status: 400 });
    }
    if (description.length < 10 || description.length > 4000) {
      return NextResponse.json(
        { error: 'Issue description must be between 10 and 4000 characters.' },
        { status: 400 }
      );
    }
    if (uploadedFiles.length > MAX_FILES) {
      return NextResponse.json(
        { error: `Maximum ${MAX_FILES} attachments allowed per ticket.` },
        { status: 400 }
      );
    }
    for (const f of uploadedFiles) {
      if (!ALLOWED_MIME.has(f.type)) {
        return NextResponse.json(
          { error: `Unsupported file type (${f.name}). Allowed: PNG, JPG, WEBP, PDF.` },
          { status: 400 }
        );
      }
      if (f.size > MAX_FILE_BYTES) {
        return NextResponse.json(
          { error: `File ${f.name} exceeds the 5 MB limit.` },
          { status: 400 }
        );
      }
    }

    const ticket = createSupportTicket({
      requesterId: pro.id,
      requesterName: pro.fullName,
      requesterEmail: pro.email,
      requesterRole: 'professional',
      professionalRegistrationId: pro.registrationId,
      firmName: pro.companyName || pro.fullName,
      relatedModule: relatedModule || undefined,
      additionalComments: additionalComments || undefined,
      category: category as (typeof PROFESSIONAL_SUPPORT_CATEGORIES)[number],
      subject,
      description,
      priority,
      status: 'Submitted',
    });

    const attachmentRefs: SupportTicketAttachment[] = [];
    if (uploadedFiles.length > 0) {
      const dir = path.join(SUPPORT_ATTACH_ROOT, ticket.id);
      fs.mkdirSync(dir, { recursive: true });
      for (const f of uploadedFiles) {
        const stored = `${crypto.randomBytes(4).toString('hex')}-${safeFilename(f.name)}`;
        const buf = Buffer.from(await f.arrayBuffer());
        fs.writeFileSync(path.join(dir, stored), buf);
        attachmentRefs.push({
          id: crypto.randomUUID(),
          name: f.name,
          mimeType: f.type,
          size: f.size,
          url: `/api/professionals/support/attachments/${encodeURIComponent(ticket.id)}/${encodeURIComponent(stored)}`,
        });
      }
      // Persist attachment references onto the created ticket
      const { listSupportTickets: _list, ..._rest } = await import('@/lib/admin-store');
      void _list;
      void _rest;
      const ticketsFile = path.join(process.cwd(), '.data', 'admin-support-tickets.json');
      const allTickets = JSON.parse(fs.readFileSync(ticketsFile, 'utf8'));
      const idx = allTickets.findIndex((t: { id: string }) => t.id === ticket.id);
      if (idx >= 0) {
        allTickets[idx].attachmentRefs = attachmentRefs;
        allTickets[idx].evidenceFiles = attachmentRefs.map((a) => a.name);
        if (allTickets[idx].conversation?.[0]) {
          allTickets[idx].conversation[0].attachmentRefs = attachmentRefs;
        }
        fs.writeFileSync(ticketsFile, JSON.stringify(allTickets, null, 2), 'utf8');
        ticket.attachmentRefs = attachmentRefs;
        ticket.evidenceFiles = attachmentRefs.map((a) => a.name);
      }
    }

    createProfessionalNotification({
      professionalId: pro.id,
      title: `Support Ticket Received (${ticket.id})`,
      message: `We have received your support ticket "${ticket.subject}". Our administration team will review it shortly.`,
      type: 'system',
    });

    return NextResponse.json({ ok: true, ticket }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to submit support ticket.';
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  const session = await getSessionUser();
  if (!session || session.role !== 'professional') {
    return NextResponse.json({ error: 'Professional authentication required.' }, { status: 403 });
  }

  const pro = findProfessionalById(session.id);
  if (!pro || pro.status !== 'Approved' || pro.accountStatus !== 'Active') {
    return NextResponse.json({ error: 'Active approved professional account required.' }, { status: 403 });
  }

  const body = (await req.json().catch(() => ({}))) as {
    ticketId?: string;
    message?: string;
  };
  if (!body.ticketId || !body.message?.trim()) {
    return NextResponse.json({ error: 'ticketId and reply message are required.' }, { status: 400 });
  }

  const updated = addProfessionalReplyToTicket({
    ticketId: body.ticketId,
    professionalId: pro.id,
    professionalName: pro.companyName || pro.fullName,
    message: body.message,
  });

  if (!updated) {
    return NextResponse.json({ error: 'Support ticket not found.' }, { status: 404 });
  }

  return NextResponse.json({ ok: true, ticket: updated });
}
