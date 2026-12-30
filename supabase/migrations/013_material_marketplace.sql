-- Server-only commerce tables. Professional and customer IDs come from RealHouz auth.
create table if not exists rh_materials (
 id text primary key, shop text not null, details text not null, stock integer not null check(stock >= 0),
 reserved integer not null default 0 check(reserved >= 0 and reserved <= stock), active integer not null default 1,
 revision integer not null default 1, deleted integer not null default 0
);
create index if not exists rh_materials_shop on rh_materials(shop);
create table if not exists rh_material_cart (
 customer text not null, product text not null references rh_materials(id), quantity integer not null check(quantity > 0),
 saved integer not null default 0, primary key(customer,product)
);
create table if not exists rh_material_orders (
 id text primary key, shop text not null, customer text not null, request text not null,
 created text not null, status text not null, payment text not null, details text not null, unique(customer,request,shop)
);
create index if not exists rh_material_orders_customer on rh_material_orders(customer);
create index if not exists rh_material_orders_shop on rh_material_orders(shop);
create table if not exists rh_material_quotes (
 id text primary key, shop text not null, customer text not null, status text not null, details text not null
);
create table if not exists rh_material_reviews (
 booking text not null references rh_material_orders(id), product text not null references rh_materials(id),
 rating integer not null check(rating between 1 and 5), comment text not null, primary key(booking, product)
);
create table if not exists rh_material_issues (
 booking text primary key references rh_material_orders(id), complaint text not null, resolution text not null default ''
);
create table if not exists rh_material_files (
 id text primary key, owner text not null, kind text not null, mime text not null, bytes bytea not null
);
create table if not exists rh_material_notifications (
 id text primary key, recipient text not null, title text not null, message text not null, created text not null, seen integer not null default 0
);
create index if not exists rh_material_notifications_recipient on rh_material_notifications(recipient,created);
alter table rh_material_notifications enable row level security;
alter table rh_materials enable row level security;
alter table rh_material_cart enable row level security;
alter table rh_material_orders enable row level security;
alter table rh_material_quotes enable row level security;
alter table rh_material_reviews enable row level security;
alter table rh_material_issues enable row level security;
alter table rh_material_files enable row level security;
