import { createClient } from '@supabase/supabase-js';

export function hasSupabaseEnv(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim()
  );
}

export function hasSupabaseAdmin(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
      process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  );
}

export function adminDb() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !serviceKey) {
    throw new Error('Supabase service role key is not configured on the server.');
  }
  return createClient(url, serviceKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

/**
 * Finds a Supabase Auth user by normalized email across all pages.
 */
export async function findSupabaseUserByEmail(email: string) {
  const normalized = email.trim().toLowerCase();
  if (!normalized || !hasSupabaseAdmin()) return null;

  const admin = adminDb();
  const perPage = 1000;
  for (let page = 1; page <= 20; page += 1) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage });
    if (error || !data?.users?.length) return null;

    const matched = data.users.find(
      (u) => (u.email || '').trim().toLowerCase() === normalized
    );
    if (matched) return matched;
    if (data.users.length < perPage) return null;
  }

  return null;
}

/**
 * Lists all Supabase Auth users across pages (safe fallback to empty array on error).
 */
export async function listAllSupabaseUsers() {
  if (!hasSupabaseAdmin()) return [];
  try {
    const admin = adminDb();
    const perPage = 1000;
    const all: Array<{
      id: string;
      email?: string;
      phone?: string;
      created_at?: string;
      last_sign_in_at?: string;
      email_confirmed_at?: string;
      app_metadata?: Record<string, unknown>;
      user_metadata?: Record<string, unknown>;
    }> = [];

    for (let page = 1; page <= 20; page += 1) {
      const { data, error } = await admin.auth.admin.listUsers({ page, perPage });
      if (error || !data?.users?.length) break;
      all.push(...data.users);
      if (data.users.length < perPage) break;
    }

    return all;
  } catch {
    return [];
  }
}
