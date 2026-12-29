begin;
-- Application sessions are issued by RealHouz. Only the server's SQL connection
-- accesses this schema. Supabase's public Data API never needs these records.
create schema realhouz_partners;
revoke all on schema realhouz_partners from public;
set local search_path = realhouz_partners, pg_catalog;

create table applications (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text unique check (email = lower(trim(email))),
  mobile text,
  agent_type text not null check (agent_type in ('Individual Broker','Agency')),
  agency text not null default '',
  experience integer not null check (experience between 0 and 80),
  city text not null,
  locations text[] not null,
  languages text[] not null,
  specializations text[] not null,
  biography text not null default '',
  rera_id text unique check (rera_id = upper(trim(rera_id))),
  authority text,
  expiry date,
  terms_accepted_at timestamptz,
  declared_at timestamptz,
  status text not null default 'PENDING' check (status in ('PENDING','APPROVED','REJECTED','SUSPENDED')),
  demo boolean not null default false,
  revision integer not null default 1,
  approved_by text,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  check (demo or (email is not null and mobile is not null and rera_id is not null
    and authority is not null and terms_accepted_at is not null and declared_at is not null)),
  check (demo or status <> 'APPROVED' or (approved_by is not null and approved_at is not null))
);
create index applications_status_idx on applications(status, created_at desc);
create unique index single_demo_agent on applications(demo) where demo;
create table credentials (
  agent_id uuid primary key references applications,
  password_hash text not null
);
-- Private binary storage keeps file replacement and application changes atomic.
create table files (
  agent_id uuid references applications,
  kind text check (kind in ('certificate','photo')),
  filename text not null,
  mime text not null check (mime in ('image/jpeg','image/png','application/pdf')),
  content bytea not null check (octet_length(content) between 1 and 5242880),
  primary key (agent_id,kind)
);
create table reviews (
  id bigint generated always as identity primary key,
  agent_id uuid not null references applications,
  actor text not null, action text not null, notes text not null default '',
  reason text not null default '', created_at timestamptz not null default now()
);
-- IDs can refer to either UUID Supabase listings or the seller catalogue's text IDs.
create table property_links (
  agent_id uuid references applications, property_id text not null,
  primary key(agent_id,property_id)
);
create table requests (
  id uuid primary key default gen_random_uuid(), agent_id uuid not null references applications,
  kind text not null check (kind in ('enquiry','appointment')), name text not null,
  email text not null, mobile text not null, requirements text, message text,
  preferred_date date, preferred_time time, purpose text, property_id text,
  created_at timestamptz not null default now(),
  check ((kind='enquiry' and message is not null and requirements is not null) or
         (kind='appointment' and preferred_date is not null and preferred_time is not null and purpose is not null))
);
create index requests_agent_idx on requests(agent_id,created_at desc);
create table notifications (
  id uuid primary key default gen_random_uuid(), agent_id uuid not null references applications,
  review_id bigint unique references reviews, recipient text not null, subject text not null,
  body text not null, html text not null,
  status text not null default 'queued' check (status in ('queued','sending','sent','failed','unconfigured')),
  provider text, provider_id text, attempted_at timestamptz
);
insert into applications(name,agent_type,agency,experience,city,locations,languages,specializations,biography,status,demo)
values ('Mira Varma','Individual Broker','Lake Court Realty (demo)',6,'Hyderabad',
  array['Kokapet','Narsingi'],array['Telugu','English'],array['Residential plots','Villas'],
  'A fictional profile illustrating how local partners can help buyers explore plots and villas in western Hyderabad.',
  'APPROVED',true);
commit;

