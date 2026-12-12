-- ST2.2 candidate, NOT a deployed migration. Run in disposable Supabase first.
-- Explicitly expose studio only after review. No change to HQ or other products.
begin;
create schema studio;
revoke all on schema studio from public,anon,authenticated,service_role;
grant usage on schema studio to authenticated;

create table studio.members (
 user_id uuid primary key references auth.users(id) on delete restrict,
 active boolean not null default false,
 created_at timestamptz not null default now()
);
create table studio.catalogue (
 id text primary key check (id ~ '^[a-z0-9-]{1,64}$'),
 version integer not null check(version>0),
 title text not null,
 scope text not null,
 base_cents integer not null check(base_cents between 0 and 100000000),
 approved boolean not null default false
);
create table studio.requests (
 id uuid primary key default gen_random_uuid(),
 seller_id uuid not null default auth.uid() references studio.members(user_id),
 client_ref text not null check(length(client_ref) between 1 and 100),
 package_id text not null check(package_id in ('landing-page','business-website','ecommerce','web-app','mobile-app','custom')),
 brief text not null check(length(brief) between 20 and 2000),
 extra_pages integer not null default 0 check(extra_pages between 0 and 10),
 authentication boolean not null default false,
 database_module boolean not null default false,
 extra_revisions integer not null default 0 check(extra_revisions between 0 and 10),
 hosting boolean not null default false,
 maintenance boolean not null default false,
 created_at timestamptz not null default now(),
 unique(seller_id,client_ref),
 unique(id,seller_id)
);
-- Only approved operator actions may create or modify order financial state.
create table studio.orders (
 id uuid primary key default gen_random_uuid(),
 request_id uuid not null unique,
 seller_id uuid not null,
 foreign key(request_id,seller_id) references studio.requests(id,seller_id),
 scope_snapshot jsonb not null check(jsonb_typeof(scope_snapshot)='object'),
 catalogue_version text not null,
 total_cents integer not null check(total_cents between 1 and 100000000),
 advance_cents integer not null check(advance_cents between 1 and total_cents),
 monthly_cents integer not null default 0 check(monthly_cents>=0),
 status text not null default 'awaiting-advance' check(status in ('awaiting-advance','development','qa','awaiting-final','handoff-ready','delivered','cancelled')),
 qa_passed boolean not null default false,
 hold boolean not null default false,
 created_at timestamptz not null default now(),
 unique(id,seller_id)
);
create table studio.invoices (
 id uuid primary key default gen_random_uuid(),
 order_id uuid not null,
 seller_id uuid not null,
 foreign key(order_id,seller_id) references studio.orders(id,seller_id),
 milestone text not null check(milestone in ('advance','final')),
 amount_cents integer not null check(amount_cents between 1 and 100000000),
 currency text not null default 'USD' check(currency='USD'),
 issued_at timestamptz not null default now(),
 unique(order_id,milestone), unique(id,seller_id)
);
-- Receipt IDs and bank references are internal and not granted to sellers.
create table studio.receipts (
 id uuid primary key default gen_random_uuid(),
 invoice_id uuid not null references studio.invoices(id),
 verified_cents integer not null check(verified_cents between 1 and 100000000),
 external_ref text not null unique check(length(external_ref) between 1 and 200),
 verified_by uuid not null references auth.users(id),
 verified_at timestamptz not null default now(),
 reversed_at timestamptz
);
create table studio.changes (
 id uuid primary key default gen_random_uuid(),
 order_id uuid not null,
 seller_id uuid not null default auth.uid(),
 foreign key(order_id,seller_id) references studio.orders(id,seller_id),
 description text not null check(length(description) between 10 and 2000),
 status text not null default 'requested' check(status in ('requested','reviewed','declined')),
 created_at timestamptz not null default now()
);
create table studio.milestones (
 id uuid primary key default gen_random_uuid(),
 order_id uuid not null,
 seller_id uuid not null,
 foreign key(order_id,seller_id) references studio.orders(id,seller_id),
 label text not null check(length(label) between 1 and 200),
 completed_at timestamptz not null default now()
);
-- Delivery metadata only. Never store a bearer URL or a credential in this table.
create table studio.deliveries (
 order_id uuid primary key,
 seller_id uuid not null,
 foreign key(order_id,seller_id) references studio.orders(id,seller_id),
 description text not null check(length(description) between 1 and 500),
 released_at timestamptz not null default now()
);
-- Receipt totals are derived from verified, non-reversed events. No seller writes.
create view studio.invoice_settlement with (security_invoker=true) as
 select i.id,i.order_id,i.seller_id,i.milestone,i.amount_cents,
 coalesce(sum(r.verified_cents) filter(where r.reversed_at is null),0)::bigint as settled_cents
 from studio.invoices i left join studio.receipts r on r.invoice_id=i.id
 group by i.id,i.order_id,i.seller_id,i.milestone,i.amount_cents;
-- View intentionally internal: receipt rows never exposed to seller.
revoke all on studio.invoice_settlement from public,anon,authenticated,service_role;

alter table studio.members enable row level security;
alter table studio.catalogue enable row level security;
alter table studio.requests enable row level security;
alter table studio.orders enable row level security;
alter table studio.invoices enable row level security;
alter table studio.receipts enable row level security;
alter table studio.changes enable row level security;
alter table studio.milestones enable row level security;
alter table studio.deliveries enable row level security;
revoke all on all tables in schema studio from public,anon,authenticated,service_role;
grant select on studio.members,studio.catalogue,studio.requests,studio.orders,studio.invoices,studio.changes,studio.milestones to authenticated;
grant insert(client_ref,package_id,brief,extra_pages,authentication,database_module,extra_revisions,hosting,maintenance) on studio.requests to authenticated;
grant insert(order_id,description) on studio.changes to authenticated;
create policy member_self on studio.members for select to authenticated
 using(user_id=(select auth.uid()) and active and coalesce((select auth.jwt()->>'is_anonymous'),'true')='false');
create policy catalogue_read on studio.catalogue for select to authenticated
 using(approved and exists(select 1 from studio.members m where m.user_id=(select auth.uid()) and m.active));
create policy request_read on studio.requests for select to authenticated
 using(seller_id=(select auth.uid()) and exists(select 1 from studio.members m where m.user_id=(select auth.uid()) and m.active));
create policy request_create on studio.requests for insert to authenticated
 with check(seller_id=(select auth.uid()) and exists(select 1 from studio.members m where m.user_id=(select auth.uid()) and m.active));
create policy order_read on studio.orders for select to authenticated
 using(seller_id=(select auth.uid()) and exists(select 1 from studio.members m where m.user_id=(select auth.uid()) and m.active));
create policy invoice_read on studio.invoices for select to authenticated
 using(seller_id=(select auth.uid()) and exists(select 1 from studio.members m where m.user_id=(select auth.uid()) and m.active));
create policy changes_read on studio.changes for select to authenticated
 using(seller_id=(select auth.uid()) and exists(select 1 from studio.members m where m.user_id=(select auth.uid()) and m.active));
create policy changes_create on studio.changes for insert to authenticated
 with check(seller_id=(select auth.uid()) and exists(select 1 from studio.members m where m.user_id=(select auth.uid()) and m.active)
 and exists(select 1 from studio.orders o where o.id=order_id and o.seller_id=(select auth.uid()) and not o.hold and o.status in ('development','qa','awaiting-final')));
create policy milestone_read on studio.milestones for select to authenticated
 using(seller_id=(select auth.uid()) and exists(select 1 from studio.members m where m.user_id=(select auth.uid()) and m.active));
-- No delivery or receipt grant until transactional operator settlement/release RPC is qualified.
commit;
