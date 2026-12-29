begin;
set local search_path = realhouz_partners, pg_catalog;

alter table requests
  add column if not exists status text not null default 'Pending'
    check (status in ('Pending', 'Contacted', 'Completed', 'Cancelled')),
  add column if not exists property_title text,
  add column if not exists property_type text,
  add column if not exists property_location text,
  add column if not exists property_price text,
  add column if not exists agent_name text,
  add column if not exists agent_email text,
  add column if not exists updated_at timestamptz not null default now();

alter table requests drop constraint if exists requests_kind_check;
alter table requests drop constraint if exists requests_check;

alter table requests
  add constraint requests_kind_check
    check (kind in ('enquiry', 'appointment', 'callback'));

alter table requests
  add constraint requests_check
    check (
      (kind = 'enquiry' and message is not null and requirements is not null) or
      (kind = 'appointment' and preferred_date is not null and preferred_time is not null and purpose is not null) or
      (kind = 'callback' and property_id is not null)
    );

create index if not exists property_links_property_idx on property_links(property_id);
commit;
