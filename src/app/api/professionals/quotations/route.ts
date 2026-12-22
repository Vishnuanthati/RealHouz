import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { getSessionUser } from '@/lib/auth-server';
import { sendQuotationRequestEmail, sendQuotationResponseEmail } from '@/lib/mailer';
import {
  createQuotationRequest,
  findProfessionalById,
  listQuotationsForCustomer,
  listQuotationsForProfessional,
  updateQuotationStatus,
} from '@/lib/professional-store';

const createQuoteSchema = z.object({
  professionalId: z.string().min(1, 'Select a professional.'),
  customerName: z.string().trim().min(2, 'Enter your name.').max(120),
  customerEmail: z.string().trim().email('Enter a valid email address.').max(180),
  customerPhone: z.string().trim().min(10, 'Enter a valid phone number.').max(20),
  projectRequirements: z.string().trim().min(10, 'Describe your project requirements.').max(2500),
  location: z.string().trim().min(2, 'Enter project location.').max(200),
  budget: z.string().trim().min(1, 'Enter estimated budget.').max(100),
  preferredTimeline: z.string().trim().min(1, 'Enter preferred timeline.').max(120),
});

const patchQuoteSchema = z.object({
  id: z.string().min(1),
  status: z.enum([
    'Pending',
    'Under Review',
    'Quotation Submitted',
    'Accepted',
    'Declined',
    'Cancelled',
  ]),
  quotedAmount: z.string().trim().max(120).optional(),
  quotationDetails: z.string().trim().max(2500).optional(),
  professionalNotes: z.string().trim().max(1500).optional(),
});

export async function GET(req: NextRequest) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: 'Authentication required.' }, { status: 401 });
  }

  if (session.role === 'professional') {
    const quotations = listQuotationsForProfessional(session.id);
    return NextResponse.json({ quotations });
  }

  const email = req.nextUrl.searchParams.get('email') || session.email;
  const quotations = listQuotationsForCustomer(email);
  return NextResponse.json({ quotations });
}

export async function POST(req: Request) {
  try {
    const session = await getSessionUser();
    const parsed = createQuoteSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid quotation request.' },
        { status: 400 }
      );
    }

    const quotation = createQuotationRequest({
      ...parsed.data,
      customerId: session?.id,
    });

    const pro = findProfessionalById(parsed.data.professionalId);
    if (pro) {
      await sendQuotationRequestEmail({
        to: pro.email,
        professionalName: pro.companyName || pro.fullName,
        customerName: quotation.customerName,
        customerEmail: quotation.customerEmail,
        customerPhone: quotation.customerPhone,
        location: quotation.location,
        budget: quotation.budget,
        timeline: quotation.preferredTimeline,
        requirements: quotation.projectRequirements,
        quotationId: quotation.id,
      }).catch(() => {});
    }

    return NextResponse.json({ ok: true, quotation }, { status: 201 });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to submit quotation request.';
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}

export async function PATCH(req: Request) {
  const session = await getSessionUser();
  if (!session || session.role !== 'professional') {
    return NextResponse.json({ error: 'Professional account required.' }, { status: 403 });
  }

  try {
    const parsed = patchQuoteSchema.safeParse(await req.json());
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid quotation update.' },
        { status: 400 }
      );
    }

    const updated = updateQuotationStatus({
      ...parsed.data,
      professionalId: session.id,
    });

    if (!updated) {
      return NextResponse.json({ error: 'Quotation request not found.' }, { status: 404 });
    }

    await sendQuotationResponseEmail({
      to: updated.customerEmail,
      customerName: updated.customerName,
      professionalName: updated.professionalName,
      quotationId: updated.id,
      status: updated.status,
      quotedAmount: updated.quotedAmount,
      details: updated.quotationDetails,
    }).catch(() => {});

    return NextResponse.json({ ok: true, quotation: updated });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unable to update quotation.';
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}
