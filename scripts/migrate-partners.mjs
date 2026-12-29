import { readFile } from 'node:fs/promises';
import { Client } from 'pg';
import nextEnv from '@next/env';

nextEnv.loadEnvConfig(process.cwd());
if (!process.env.DATABASE_URL)
  throw new Error('Set DATABASE_URL before applying the partner migration.');
const client = new Client({
  connectionString: process.env.DATABASE_URL,
  ssl: /\.supabase\.(com|co)$/.test(new URL(process.env.DATABASE_URL).hostname)
    ? { ca: await readFile(new URL('../supabase/prod-ca-2021.crt', import.meta.url), 'utf8') }
    : undefined,
  connectionTimeoutMillis: 8000,
});
try {
  await client.connect();
  await client.query("select pg_advisory_lock(hashtext('realhouz_partners_011'))");
  const { rows } = await client.query(
    "select to_regclass('realhouz_partners.notifications') as installed",
  );
  if (rows[0].installed) console.log('Partner migration 011 is already installed.');
  else {
    await client.query(
      await readFile(
        new URL('../supabase/migrations/011_agent_partners.sql', import.meta.url),
        'utf8',
      ),
    );
    console.log('Applied partner migration 011.');
  }

  const { rows: colRows } = await client.query(
    `select 1 from information_schema.columns
     where table_schema = 'realhouz_partners' and table_name = 'requests' and column_name = 'property_title'`,
  );
  if (colRows.length > 0) {
    console.log('Partner migration 012 is already installed.');
  } else {
    await client.query(
      await readFile(
        new URL('../supabase/migrations/012_agent_call_requests.sql', import.meta.url),
        'utf8',
      ),
    );
    console.log('Applied partner migration 012.');
  }
} catch (error) {
  console.error('Partner migration failed.', error.code || error.name);
  process.exitCode = 1;
} finally {
  await client.end();
}
