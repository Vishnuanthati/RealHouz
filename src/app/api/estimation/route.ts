import fs from 'node:fs';
import path from 'node:path';
import { NextResponse } from 'next/server';
import { getSessionUser } from '@/lib/auth-server';

const ESTIMATIONS_FILE = path.join(process.cwd(), '.data', 'estimations.json');

interface SavedEstimationRecord {
  ownerId: string;
  updatedAt: string;
  state: Record<string, unknown>;
}

function readAll(): SavedEstimationRecord[] {
  if (!fs.existsSync(ESTIMATIONS_FILE)) return [];
  try {
    const parsed = JSON.parse(fs.readFileSync(ESTIMATIONS_FILE, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeAll(records: SavedEstimationRecord[]) {
  fs.mkdirSync(path.dirname(ESTIMATIONS_FILE), { recursive: true });
  fs.writeFileSync(ESTIMATIONS_FILE, JSON.stringify(records.slice(0, 200), null, 2), 'utf8');
}

export async function GET() {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ saved: null });
  }
  const existing = readAll().find((r) => r.ownerId === session.id);
  return NextResponse.json({ saved: existing || null });
}

export async function POST(req: Request) {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json(
      { error: 'Sign in to save estimation progress to your account.' },
      { status: 401 }
    );
  }
  const body = (await req.json().catch(() => ({}))) as { state?: Record<string, unknown> };
  if (!body.state || typeof body.state !== 'object') {
    return NextResponse.json({ error: 'Invalid estimation state.' }, { status: 400 });
  }

  const all = readAll();
  const now = new Date().toISOString();
  const idx = all.findIndex((r) => r.ownerId === session.id);
  const record: SavedEstimationRecord = {
    ownerId: session.id,
    updatedAt: now,
    state: body.state,
  };
  if (idx >= 0) {
    all[idx] = record;
  } else {
    all.unshift(record);
  }
  writeAll(all);
  return NextResponse.json({ ok: true, updatedAt: now });
}
