import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

export async function serverDb(deadline?: AbortSignal) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) throw new Error('Supabase not configured');
  const jar = await cookies();
  return createServerClient(url, key, {
    global: deadline ? {
      fetch: (input, init) => fetch(input, {
        ...init,
        signal: init?.signal ? AbortSignal.any([init.signal, deadline]) : deadline,
      }),
    } : undefined,
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (items) => {
        try {
          items.forEach(({ name, value, options }) => jar.set(name, value, options));
        } catch {
          // Server Components can read cookies but cannot write them.
        }
      },
    },
  });
}
