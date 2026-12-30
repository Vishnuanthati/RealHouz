import { readFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { getDataRoot } from '../data-dir';
import { transaction } from '../agents/db';

export type Query = <T extends object>(sql: string, values?: (string | number | Buffer)[]) => Promise<T[]>;
const state = globalThis as typeof globalThis & { materialQueue?: Promise<unknown> };

// A dedicated database transaction covers stock, order snapshots and cart updates together.
export async function materialTransaction<T>(work: (query: Query) => Promise<T>): Promise<T> {
  if (process.env.DATABASE_URL && !process.env.REALHOUZ_DATA_DIR) {
    return transaction(async client => {
      const check = await client.query("select to_regclass('public.rh_materials') as tbl");
      if (!check.rows[0]?.tbl) {
        const schema = readFileSync(path.join(process.cwd(), 'supabase/migrations/013_material_marketplace.sql'), 'utf8');
        await client.query(schema);
      }
      const query: Query = async (sql, values = []) => {
        let index = 0;
        return (await client.query(sql.replace(/\?/g, () => '$' + ++index), values)).rows;
      };
      return work(query);
    });
  }
  if (process.env.VERCEL && !process.env.DATABASE_URL && !process.env.REALHOUZ_DATA_DIR)
    throw new Error('Set DATABASE_URL and apply marketplace migration 013 for production.');
  const run = async () => {
    const { DatabaseSync } = await import('node:sqlite');
    const root = getDataRoot();
    mkdirSync(root, { recursive: true });
    const db = new DatabaseSync(path.join(root, 'materials.sqlite'));
    try {
      db.exec('pragma busy_timeout=5000; pragma foreign_keys=on; begin immediate');
      if (!db.prepare("select 1 from sqlite_master where name='rh_materials'").get()) {
        const schema = readFileSync(path.join(process.cwd(), 'supabase/migrations/013_material_marketplace.sql'), 'utf8');
        db.exec(schema.split('alter table')[0]);
      }
      const query: Query = async <R extends object>(sql: string, values: (string | number | Buffer)[] = []) =>
        db.prepare(sql.replace(/ for update\b/gi, '')).all(...values) as R[];
      const result = await work(query);
      db.exec('commit');
      return result;
    } catch (error) {
      if (db.isTransaction) db.exec('rollback');
      throw error;
    } finally { db.close(); }
  };
  const result = (state.materialQueue ?? Promise.resolve()).then(run, run);
  state.materialQueue = result.catch(() => {});
  return result;
}
