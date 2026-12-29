import { z } from 'zod';

export const specialties = [
  'Residential plots',
  'Villas',
  'Apartments',
  'Commercial properties',
  'New sales',
  'Resale',
  'Rentals',
] as const;
export const statuses = ['PENDING', 'APPROVED', 'REJECTED', 'SUSPENDED'] as const;
export const successMessage =
  'Your partner application has been submitted successfully. Our team will verify your details and notify you through email once your application has been reviewed.';
export const maxUpload = 5 * 1024 * 1024;
const short = z.string().trim().min(1).max(160);
const email = z.string().trim().toLowerCase().email('Enter a valid email address.').max(254);
const mobile = z
  .string()
  .trim()
  .regex(/^(?:\+91[ -]?)?[6-9]\d{9}$/, 'Enter a valid Indian mobile number.');
const tags = z
  .string()
  .max(600)
  .transform((text) => [
    ...new Set(
      text
        .split(',')
        .map((v) => v.trim())
        .filter(Boolean),
    ),
  ])
  .pipe(z.array(short).min(1).max(30));
export const applicationSchema = z
  .object({
    name: short,
    email,
    mobile,
    password: z.string().min(8).max(128),
    confirmPassword: z.string(),
    agent_type: z.enum(['Individual Broker', 'Agency']),
    agency: z.string().trim().max(160),
    experience: z
      .string()
      .regex(/^\d{1,2}$/)
      .transform(Number)
      .pipe(z.number().max(80)),
    city: short,
    locations: tags,
    languages: tags,
    biography: z.string().trim().max(2500),
    specializations: z.array(z.enum(specialties)).min(1, 'Select at least one specialization.'),
    rera_id: short
      .toUpperCase()
      .regex(/^[A-Z0-9][A-Z0-9/.-]{2,99}$/, 'Enter a valid RERA registration ID.'),
    authority: short,
    expiry: z.union([z.literal(''), z.iso.date()]),
    declaration: z.literal('on', { error: 'Confirm your declaration.' }),
    terms: z.literal('on', { error: 'Accept the partner terms.' }),
  })
  .refine((v) => v.password === v.confirmPassword, 'The passwords must match.')
  .refine(
    (v) => /[a-z]/.test(v.password) && /[A-Z]/.test(v.password) && /[\d\W_]/.test(v.password),
    'Use uppercase, lowercase and a number or symbol in your password.',
  )
  .refine((v) => v.agent_type !== 'Agency' || v.agency.length > 0, 'Enter your agency name.');

export const profileSettingsSchema = z.strictObject({
  revision: z.number().int().positive(),
  city: short,
  locations: tags,
  languages: tags,
  mobile,
  biography: z.string().trim().max(2500),
  experience: z.number().int().min(0).max(80),
  specializations: z.array(z.enum(specialties)).min(1, 'Select at least one specialization.'),
});
export type ProfileSettings = z.output<typeof profileSettingsSchema>;

export function applicationFields(form: FormData) {
  return { ...Object.fromEntries(form), specializations: form.getAll('specializations') };
}
const customer = z.object({ name: short, email, mobile });
export const requestSchema = z.discriminatedUnion('kind', [
  customer.extend({
    kind: z.literal('enquiry'),
    requirements: z.string().trim().min(1).max(1500),
    message: z.string().trim().min(1).max(2500),
  }),
  customer.extend({
    kind: z.literal('appointment'),
    preferred_date: z.iso.date(),
    preferred_time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    purpose: z.string().trim().min(1).max(1000),
    property_id: z.string().max(160).optional(),
  }),
]);
export type AgentStatus = (typeof statuses)[number];
export type PublicAgent = {
  id: string;
  name: string;
  agent_type: string;
  agency: string;
  experience: number;
  city: string;
  locations: string[];
  languages: string[];
  specializations: string[];
  biography: string;
  demo: boolean;
  rera_id: string | null;
  authority: string | null;
  expiry: string | null;
  has_photo: boolean;
  listings: { id: string; name: string }[];
};
export type Review = {
  id: string;
  actor: string;
  action: string;
  notes: string;
  reason: string;
  created_at: string;
};
export type NotificationInfo = { id: string; status: string; subject: string };
export type AdminAgent = Omit<PublicAgent, 'listings'> & {
  email: string;
  mobile: string;
  status: AgentStatus;
  revision: number;
  created_at: string;
  approved_by: string | null;
  approved_at: string | null;
  terms_accepted_at: string;
  declared_at: string;
  reviews: Review[];
  notifications: NotificationInfo[];
  certificate_name: string;
  property_ids: string[];
};
