-- 009_estimation_support_email_logs.sql
-- Additive schema for Smart Construction Estimation, Professional Support Center,
-- and Admin Email Delivery & Retry Tracking. Preserves all existing tables and records.

begin;

-- 1. Smart Construction Estimations
create table if not exists public.smart_estimations (
  id uuid primary key default gen_random_uuid(),
  owner_id text not null,
  plot_name text,
  city text,
  state text,
  state_json jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_smart_estimations_owner on public.smart_estimations (owner_id);

-- 2. Support Tickets & Messages (Professional <-> Admin)
create table if not exists public.support_tickets (
  id text primary key,
  requester_id text not null,
  requester_name text not null,
  requester_email text not null,
  requester_role text not null check (requester_role in ('buyer', 'seller', 'professional', 'guest')),
  professional_registration_id text,
  firm_name text,
  related_module text,
  category text not null,
  subject text not null,
  description text not null,
  priority text not null default 'Medium' check (priority in ('Low', 'Medium', 'High', 'Critical')),
  status text not null default 'Submitted',
  assigned_admin text,
  attachment_refs jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_support_tickets_requester on public.support_tickets (requester_id, requester_role);
create index if not exists idx_support_tickets_status on public.support_tickets (status);

create table if not exists public.support_ticket_messages (
  id uuid primary key default gen_random_uuid(),
  ticket_id text not null references public.support_tickets(id) on delete cascade,
  sender_id text not null,
  sender_role text not null check (sender_role in ('user', 'professional', 'admin')),
  sender_name text not null,
  message text not null,
  attachment_refs jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_support_messages_ticket on public.support_ticket_messages (ticket_id, created_at);

-- 3. Email Delivery & Retry Logs
create table if not exists public.email_delivery_logs (
  id text primary key,
  recipient_email text not null,
  subject text not null,
  template text not null,
  related_professional_id text,
  related_registration_id text,
  related_admin_action text,
  status text not null check (status in ('Pending', 'Accepted by provider', 'Failed', 'Retry Scheduled')),
  provider text not null,
  provider_message_id text,
  error_details text,
  retry_count integer not null default 0,
  sent_at timestamptz,
  last_attempt_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists idx_email_logs_pro on public.email_delivery_logs (related_professional_id);
create index if not exists idx_email_logs_status on public.email_delivery_logs (status);

commit;
