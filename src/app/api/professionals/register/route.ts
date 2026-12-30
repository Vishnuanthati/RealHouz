import { NextResponse } from 'next/server';
import { z } from 'zod';
import { validatePasswordStrength } from '@/lib/auth-server';
import { sendProfessionalAcknowledgementEmail } from '@/lib/mailer';
import {
  getCategoryDef,
  getDocumentRequirements,
  isExcludedLabourSelection,
  isValidCategoryId,
} from '@/lib/professional-catalog';
import {
  createProfessionalRegistration,
  updateProfessionalEmailNotification,
} from '@/lib/professional-store';
import { flushCloudSync, hydrateSharedFiles } from '@/lib/cloud-store';

const ALLOWED_MIME = new Set(['application/pdf', 'image/png', 'image/jpeg', 'image/jpg']);
const MAX_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

const registrationPayloadSchema = z.object({
  category: z.string().min(1, 'Select a professional category.'),
  primarySubcategory: z.string().trim().min(1, 'Select a primary subcategory.'),
  subcategories: z.array(z.string().trim().min(1)).min(1, 'Select at least one specialization.'),
  registrationType: z.enum(['Individual', 'Company']),

  fullName: z.string().trim().min(2, 'Enter your full name as mentioned on the identity document.').max(120),
  username: z.string().trim().min(3, 'Username must be at least 3 characters.').max(60).optional().or(z.literal('')),
  phone: z
    .string()
    .trim()
    .refine((val) => {
      const digits = val.replace(/\D/g, '');
      return digits.length >= 10 && digits.length <= 15;
    }, 'Enter a valid phone number (10–15 digits).'),
  altPhone: z.string().trim().max(20).optional().default(''),
  email: z.string().trim().email('Enter a valid email address.').max(180),
  password: z.string().min(8, 'Password must be at least 8 characters.').max(128),
  confirmPassword: z.string().min(8, 'Re-enter your password to confirm.').max(128),

  companyName: z.string().trim().max(160).optional().default(''),
  designation: z.string().trim().min(2, 'Enter your professional designation.').max(120),
  yearsOfExperience: z.coerce.number().min(0, 'Years of experience cannot be negative.').max(80),
  servicesProvided: z.array(z.string().trim().min(1)).min(1, 'Add at least one service provided.'),
  description: z.string().trim().min(20, 'Enter a short professional description (at least 20 characters).').max(2500),
  languagesKnown: z.array(z.string().trim().min(1)).min(1, 'Specify at least one language known.'),
  availabilityStatus: z.string().trim().min(2, 'Select your availability status.'),

  state: z.string().trim().min(2, 'Enter your state.'),
  district: z.string().trim().min(2, 'Select or enter your district.'),
  city: z.string().trim().min(2, 'Enter your city.'),
  locality: z.string().trim().min(2, 'Enter your locality.'),
  address: z.string().trim().min(5, 'Enter your complete business or professional address.').max(400),
  pinCode: z
    .string()
    .trim()
    .refine((val) => /^\d{6}$/.test(val), 'Enter a valid 6-digit PIN code.'),
  serviceLocations: z.array(z.string().trim().min(1)).min(1, 'Select at least one preferred service location.'),
  maxCoverageDistanceKm: z.coerce.number().min(1, 'Enter maximum service coverage distance.').max(2000),

  categoryDetails: z.record(z.string(), z.unknown()).optional().default({}),
  products: z.array(z.any()).optional().default([]),
  portfolioItems: z.array(z.any()).optional().default([]),
  acceptedTerms: z.literal(true, {
    error: 'You must accept the Terms and Conditions and Privacy Policy.',
  }),
});

export async function POST(req: Request) {
  try {
    await hydrateSharedFiles(['professionals.json', 'seller-registrations.json']);
    const form = await req.formData();
    const rawPayload = form.get('payload');
    if (typeof rawPayload !== 'string' || !rawPayload.trim()) {
      return NextResponse.json({ error: 'Missing registration payload.' }, { status: 400 });
    }

    let jsonPayload: unknown;
    try {
      jsonPayload = JSON.parse(rawPayload);
    } catch {
      return NextResponse.json({ error: 'Invalid registration JSON payload.' }, { status: 400 });
    }

    const parsed = registrationPayloadSchema.safeParse(jsonPayload);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Please complete all mandatory fields.' },
        { status: 400 }
      );
    }

    const data = parsed.data;

    if (
      !isValidCategoryId(data.category) ||
      isExcludedLabourSelection(data.category, [data.primarySubcategory, ...data.subcategories])
    ) {
      return NextResponse.json(
        {
          error:
            'Registration for Labourers & Skilled Workers is not available. Only Builders & Contractors, Architects & Engineers, Interior Designers & Decorators, and Material Suppliers & Vendors can register.',
        },
        { status: 400 }
      );
    }

    if(data.category==='materials' && [data.primarySubcategory,...data.subcategories].some(c=>!getCategoryDef('materials').subcategories.includes(c))) return NextResponse.json({error:'Select a listed supplier category.'},{status:400});
    if (data.password !== data.confirmPassword) {
      return NextResponse.json(
        { error: 'Password and Re-enter password do not match.' },
        { status: 400 }
      );
    }

    const strength = validatePasswordStrength(data.password);
    if (!strength.valid) {
      return NextResponse.json(
        { error: strength.error || 'Password does not meet strength requirements.' },
        { status: 400 }
      );
    }

    if ((data.registrationType === 'Company' || data.category === 'materials') && !data.companyName.trim()) {
      return NextResponse.json(
        { error: 'Enter your company or business name for Company registration.' },
        { status: 400 }
      );
    }

    const docRequirements = getDocumentRequirements(
      data.category,
      data.primarySubcategory,
      data.registrationType
    );

    const uploadedFiles: Array<{ key: string; label: string; file: File }> = [];
    for (const reqDoc of docRequirements) {
      const entry = form.get(`doc_${reqDoc.key}`);
      if (entry instanceof File && entry.size > 0) {
        if (entry.size > MAX_FILE_BYTES) {
          return NextResponse.json(
            { error: `${reqDoc.label} exceeds the 10 MB size limit.` },
            { status: 400 }
          );
        }
        if (!ALLOWED_MIME.has(entry.type)) {
          return NextResponse.json(
            { error: `${reqDoc.label} must be a PDF, JPG, JPEG, or PNG file.` },
            { status: 400 }
          );
        }
        if(data.category==='materials') {
          const header=Buffer.from(await entry.slice(0,8).arrayBuffer());
          const png=header.toString('hex')==='89504e470d0a1a0a',jpeg=header.subarray(0,3).toString('hex')==='ffd8ff';
          const pdf=header.subarray(0,5).toString()==='%PDF-';
          const photo=['shopExterior','shopInterior','profilePhoto'].includes(reqDoc.key);
          const matches=(png && entry.type==='image/png')||(jpeg && ['image/jpeg','image/jpg'].includes(entry.type))||(!photo && pdf && entry.type==='application/pdf');
          if(!matches)return NextResponse.json({error:'Choose a valid '+(photo?'JPG or PNG photograph':'PDF, JPG or PNG document')+' for '+reqDoc.label+'.'},{status:400});
        }
        uploadedFiles.push({ key: reqDoc.key, label: reqDoc.label, file: entry });
      } else if (reqDoc.required) {
        return NextResponse.json(
          { error: `Please upload ${reqDoc.label}.` },
          { status: 400 }
        );
      }
    }

    const created = await createProfessionalRegistration({
      category: data.category,
      primarySubcategory: data.primarySubcategory,
      subcategories: data.subcategories,
      registrationType: data.registrationType,
      fullName: data.fullName,
      username: data.username || undefined,
      phone: data.phone,
      altPhone: data.altPhone || undefined,
      email: data.email,
      password: data.password,
      companyName: data.companyName || undefined,
      designation: data.designation,
      yearsOfExperience: data.yearsOfExperience,
      servicesProvided: data.servicesProvided,
      description: data.description,
      languagesKnown: data.languagesKnown,
      availabilityStatus: data.availabilityStatus,
      state: data.state,
      district: data.district,
      city: data.city,
      locality: data.locality,
      address: data.address,
      pinCode: data.pinCode,
      serviceLocations: data.serviceLocations,
      maxCoverageDistanceKm: data.maxCoverageDistanceKm,
      categoryDetails: data.categoryDetails,
      products: data.products,
      portfolioItems: data.portfolioItems,
      uploadedFiles,
    });

    const catDef = getCategoryDef(data.category);
    const emailMeta = await sendProfessionalAcknowledgementEmail({
      to: created.email,
      professionalName: created.fullName,
      categoryLabel: catDef.label,
      registrationId: created.registrationId,
    });
    updateProfessionalEmailNotification(created.id, emailMeta);
    await flushCloudSync('professionals.json');

    return NextResponse.json(
      {
        ok: true,
        registrationId: created.registrationId,
        message:
          'Your professional registration request has been submitted successfully. Our team will review your details and documents. You will receive an email once your registration has been approved.',
      },
      { status: 201 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Professional registration failed.';
    const status = /already exists/i.test(message) ? 409 : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
