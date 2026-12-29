import { readFileSync } from 'node:fs';
import path from 'node:path';
import { Pool, type PoolClient } from 'pg';
import { ZodError } from 'zod';
import { getAuthenticatedAdmin } from '@/lib/admin-store';
import { hasAdminPermission } from '@/lib/admin-rbac';
import type { AdminPermission } from '@/lib/admin-types';

const state = globalThis as typeof globalThis & { partnerPool?: Pool };
export function db() {
  if (!process.env.DATABASE_URL)
    throw new PartnerError(503, 'The partner database is unavailable. Please try again later.');
  return (state.partnerPool ??= new Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: /\.supabase\.(com|co)$/.test(new URL(process.env.DATABASE_URL).hostname)
      ? { ca: readFileSync(path.join(process.cwd(), 'supabase/prod-ca-2021.crt'), 'utf8') }
      : undefined,
    max: 4,
    connectionTimeoutMillis: 5000,
    idleTimeoutMillis: 15000,
  }));
}
export async function transaction<T>(work: (client: PoolClient) => Promise<T>) {
  const client = await db().connect();
  try {
    await client.query('begin');
    const result = await work(client);
    await client.query('commit');
    return result;
  } catch (error) {
    await client.query('rollback');
    throw error;
  } finally {
    client.release();
  }
}
export class PartnerError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}
export async function reviewer(permission: AdminPermission = 'sellers:approve') {
  const admin = await getAuthenticatedAdmin();
  if (
    !hasAdminPermission(admin, permission) ||
    !hasAdminPermission(admin, 'sellers:approve') ||
    !admin
  )
    throw new PartnerError(403, 'Verification administrator access is required.');
  return admin;
}
export async function endpoint(work: () => Promise<Response>) {
  try {
    return await work();
  } catch (e) {
    if (e instanceof ZodError)
      return Response.json({ error: e.issues[0].message }, { status: 400 });
    if (e instanceof PartnerError) return Response.json({ error: e.message }, { status: e.status });
    if (e instanceof SyntaxError || (e as { code?: string })?.code === '22P02')
      return Response.json({ error: 'Invalid request.' }, { status: 400 });
    if ((e as { code?: string })?.code === '23505')
      return Response.json(
        { error: 'This email address or RERA ID is already registered.' },
        { status: 409 },
      );
    return Response.json(
      { error: 'Partner services are temporarily unavailable. Please try again.' },
      { status: 503 },
    );
  }
}
