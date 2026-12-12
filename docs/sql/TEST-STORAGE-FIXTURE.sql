-- Synthetic storage schema and deliberately broad pre-existing policies.
-- Disposable PostgreSQL only, not the Supabase Storage API.
create schema storage;
create table storage.buckets(id text primary key,name text not null,public boolean not null,file_size_limit bigint,allowed_mime_types text[]);
create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text not null references storage.buckets(id),name text not null,unique(bucket_id,name));
alter table storage.objects enable row level security;
grant usage on schema storage to anon,authenticated;
grant select,insert,update,delete on storage.objects to anon,authenticated;
create policy existing_product_access on storage.objects for all to anon,authenticated using(true) with check(true);
insert into storage.buckets(id,name,public) values('other-product','other-product',false);
insert into storage.objects(bucket_id,name) values('other-product','existing-file');
