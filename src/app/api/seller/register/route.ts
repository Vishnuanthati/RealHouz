import { NextResponse } from 'next/server';
import { z } from 'zod';
import { hashPassword } from '@/lib/auth-server';
import { createSellerRegistration, type SellerDocKey } from '@/lib/seller-store';

const ALLOWED_MIME = new Set(['application/pdf', 'image/png', 'image/jpeg']);
const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

const registerSchema = z
  .object({
    name: z.string().trim().min(2, 'Enter your full name as mentioned on the Aadhaar card.').max(120),
    username: z.string().trim().min(3, 'Username must be at least 3 characters.').max(60).optional().or(z.literal('')),
    phone: z
      .string()
      .trim()
      .refine((val) => val.replace(/\D/g, '').length >= 10 && val.replace(/\D/g, '').length <= 15, {
        message: 'Enter a valid Aadhaar-linked phone number (10–15 digits).',
      }),
    email: z.string().trim().email('Enter a valid email address.').max(180),
    password: z.string().min(8, 'Password must be at least 8 characters.').max(128),
    confirmPassword: z.string().min(8, 'Re-enter your password to confirm.').max(128),
    location: z.string().trim().min(3, 'Enter the property location.').max(300),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match.',
    path: ['confirmPassword'],
  });

const DOC_FIELDS: { key: SellerDocKey; label: string }[] = [
  { key: 'aadhaar', label: 'Aadhaar Card' },
  { key: 'pan', label: 'PAN Card' },
  { key: 'buildingPermit', label: 'Building Permit Document' },
  { key: 'encumbrance', label: 'Statement of Encumbrance on Property' },
];

export async function POST(req: Request) {
  try {
    const form = await req.formData();

    const parsed = registerSchema.safeParse({
      name: String(form.get('name') ?? ''),
      username: String(form.get('username') ?? ''),
      phone: String(form.get('phone') ?? ''),
      email: String(form.get('email') ?? ''),
      password: String(form.get('password') ?? ''),
      confirmPassword: String(form.get('confirmPassword') ?? ''),
      location: String(form.get('location') ?? ''),
    });

    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0]?.message || 'Please complete all mandatory fields.';
      return NextResponse.json({ error: firstIssue }, { status: 400 });
    }

    const files = {} as Record<SellerDocKey, File>;
    for (const field of DOC_FIELDS) {
      const entry = form.get(field.key);
      if (!(entry instanceof File) || entry.size === 0) {
        return NextResponse.json(
          { error: `Please upload your ${field.label}.` },
          { status: 400 }
        );
      }
      if (entry.size > MAX_FILE_BYTES) {
        return NextResponse.json(
          { error: `${field.label} exceeds the 10 MB limit.` },
          { status: 400 }
        );
      }
      if (!ALLOWED_MIME.has(entry.type)) {
        return NextResponse.json(
          { error: `${field.label} must be a PDF, PNG, or JPG file.` },
          { status: 400 }
        );
      }
      files[field.key] = entry;
    }

    const passwordHash = hashPassword(parsed.data.password);
    const registration = await createSellerRegistration({
      name: parsed.data.name,
      username: parsed.data.username || undefined,
      phone: parsed.data.phone,
      email: parsed.data.email,
      passwordHash,
      location: parsed.data.location,
      files,
    });

    return NextResponse.json(
      {
        message:
          'Your registration request has been submitted successfully. Please wait for admin approval. You will receive an email once your request has been reviewed.',
        registration,
      },
      { status: 201 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Registration submission failed.';
    const status = /already/i.test(message) ? 409 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
