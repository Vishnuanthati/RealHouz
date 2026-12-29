begin;

create table if not exists public.ai_interior_designs (
  id uuid primary key default gen_random_uuid(),
  owner_id text not null,
  project_id text,
  name text not null,
  tool text not null,
  room_type text not null,
  style text not null,
  original_image_url text not null,
  generated_image_url text not null,
  variations jsonb not null default '[]',
  config jsonb not null,
  prompt_used text not null,
  edit_history jsonb not null default '[]',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_ai_interior_designs_owner_created
  on public.ai_interior_designs (owner_id, created_at desc);

alter table public.ai_interior_designs enable row level security;

create policy ai_interior_designs_owner
  on public.ai_interior_designs
  for all
  using (owner_id = auth.uid()::text)
  with check (owner_id = auth.uid()::text);

commit;
