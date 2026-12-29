import {
  hashPassword,
  verifyPassword,
  validatePasswordStrength,
  getAdminAccountInfo,
} from '@/lib/auth-server';
import { findUserByEmail } from '@/lib/user-store';
import { findSellerByEmailOrUsername } from '@/lib/seller-store';
import { findProfessionalByEmailOrUsername } from '@/lib/professional-store';
import { hydrateSharedFiles } from '@/lib/cloud-store';
import { findAdminAccountByIdentifier } from '@/lib/admin-store';
import { applicationFields, applicationSchema, maxUpload } from './shared';
import { db, transaction, PartnerError } from './db';

async function fileData(value: FormDataEntryValue | null, certificate: boolean) {
  if (!(value instanceof File) || !value.size) {
    if (certificate) throw new PartnerError(400, 'Upload your RERA certificate.');
    return null;
  }
  if (value.size > maxUpload) throw new PartnerError(413, 'Each file must be 5 MB or smaller.');
  const content = Buffer.from(await value.arrayBuffer());
  const jpeg = content.subarray(0, 3).equals(Buffer.from([255, 216, 255]));
  const png = content.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  const pdf = certificate && content.subarray(0, 5).toString() === '%PDF-';
  const mime = jpeg ? 'image/jpeg' : png ? 'image/png' : pdf ? 'application/pdf' : '';
  const extension = value.name.split('.').pop()?.toLowerCase();
  if (
    !mime ||
    mime !== value.type ||
    !(jpeg ? ['jpg', 'jpeg'] : png ? ['png'] : ['pdf']).includes(extension || '')
  )
    throw new PartnerError(
      400,
      'The file contents, extension and type must match an accepted format.',
    );
  return { mime, filename: value.name.replace(/[\x00-\x1f\\/]/g, '_').slice(-180), content };
}

export async function submitApplication(form: FormData) {
  const a = applicationSchema.parse(applicationFields(form));
  const strength = validatePasswordStrength(a.password);
  if (!strength.valid) throw new PartnerError(400, strength.error!);
  const files = {
    certificate: await fileData(form.get('certificate'), true),
    photo: await fileData(form.get('photo'), false),
  };
  await hydrateSharedFiles([
    'users.json',
    'seller-registrations.json',
    'professionals.json',
    'admin-accounts.json',
  ]);
  if (
    findAdminAccountByIdentifier(a.email) ||
    findUserByEmail(a.email) ||
    findSellerByEmailOrUsername(a.email) ||
    findProfessionalByEmailOrUsername(a.email) ||
    getAdminAccountInfo().adminEmail === a.email
  )
    throw new PartnerError(409, 'An account with this email already exists.');
  return transaction(async (client) => {
    const existing = (
      await client.query(
        `select a.id,a.status,c.password_hash from realhouz_partners.applications a
      join realhouz_partners.credentials c on c.agent_id=a.id where a.email=$1 for update of a`,
        [a.email],
      )
    ).rows[0];
    if (
      existing &&
      (existing.status !== 'REJECTED' || !verifyPassword(a.password, existing.password_hash))
    )
      throw new PartnerError(
        409,
        'This email is already registered. For corrections use your original email and password.',
      );
    const fields = [
      'name',
      'email',
      'mobile',
      'agent_type',
      'agency',
      'experience',
      'city',
      'locations',
      'languages',
      'specializations',
      'biography',
      'rera_id',
      'authority',
      'expiry',
    ] as const;
    const values = fields.map((key) => (key === 'expiry' ? a.expiry || null : a[key]));
    const placeholders = fields.map((_, i) => '$' + (i + 1));
    let id = existing?.id as string | undefined;
    if (id) {
      await client.query(
        `update realhouz_partners.applications set ${fields.map((key, i) => key + '=' + placeholders[i]).join(',')},
        status='PENDING',revision=revision+1,terms_accepted_at=now(),declared_at=now() where id=$${values.length + 1}`,
        [...values, id],
      );
    } else {
      // Supabase Auth shares the email namespace on hosted installations.
      if (
        (await client.query("select to_regclass('auth.users') as users")).rows[0].users &&
        (await client.query('select 1 from auth.users where lower(email)=$1 limit 1', [a.email]))
          .rowCount
      )
        throw new PartnerError(409, 'An account with this email already exists.');
      id = (
        await client.query(
          `insert into realhouz_partners.applications
        (${fields.join(',')},terms_accepted_at,declared_at) values (${placeholders.join(',')},now(),now()) returning id`,
          values,
        )
      ).rows[0].id as string;
      await client.query('insert into realhouz_partners.credentials values ($1,$2)', [
        id,
        hashPassword(a.password),
      ]);
    }
    await client.query('delete from realhouz_partners.files where agent_id=$1', [id]);
    for (const [kind, file] of Object.entries(files))
      if (file)
        await client.query(
          'insert into realhouz_partners.files(agent_id,kind,filename,mime,content) values ($1,$2,$3,$4,$5)',
          [id, kind, file.filename, file.mime, file.content],
        );
    await client.query(
      'insert into realhouz_partners.reviews(agent_id,actor,action) values ($1,$2,$3)',
      [id, a.email, existing ? 'Resubmitted' : 'Submitted'],
    );
    return { id, status: 'PENDING' };
  });
}

export async function applicantStatus(email: string, password: string) {
  const row = (
    await db().query(
      `select a.id,a.name,a.email,a.status,a.revision,a.approved_at::text approval,c.password_hash,
    (select reason from realhouz_partners.reviews where agent_id=a.id and action='REJECTED' order by id desc limit 1) as reason
    from realhouz_partners.applications a join realhouz_partners.credentials c on c.agent_id=a.id where a.email=$1`,
      [email.trim().toLowerCase()],
    )
  ).rows[0];
  if (!row || !verifyPassword(password, row.password_hash))
    throw new PartnerError(401, 'Invalid email or password.');
  return {
    id: String(row.id),
    name: String(row.name),
    email: String(row.email),
    status: String(row.status),
    approval: String(row.approval || ''),
    revision: Number(row.revision),
    reason: row.status === 'REJECTED' ? String(row.reason || '') : '',
  };
}

export async function getAgentFile(
  id: string,
  kind: 'photo' | 'certificate',
  admin: boolean,
  download: boolean,
) {
  const file = (
    await db().query(
      `select f.mime,f.filename,f.content from realhouz_partners.files f join realhouz_partners.applications a on a.id=f.agent_id
    where a.id=$1 and f.kind=$2 and ($3 or (a.status='APPROVED' and f.kind='photo'))`,
      [id, kind, admin],
    )
  ).rows[0];
  if (!file) throw new PartnerError(404, 'File unavailable.');
  return new Response(new Uint8Array(file.content), {
    headers: {
      'Content-Type': file.mime,
      'Cache-Control': 'private, no-store',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "sandbox; default-src 'none'",
      'Content-Disposition':
        (download ? 'attachment' : 'inline') +
        "; filename*=UTF-8''" +
        encodeURIComponent(file.filename),
    },
  });
}
