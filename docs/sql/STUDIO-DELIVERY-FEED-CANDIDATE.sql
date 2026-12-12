-- ST2.5B/ST2.7B candidate. Disposable qualification only.
-- All new objects are isolated; do not apply to shared Core before approval.
begin;
create table studio.preview_reviews (
 id uuid primary key default gen_random_uuid(),
 order_id uuid not null,
 seller_id uuid not null,
 revision integer not null check(revision>0),
 digest text not null check(digest ~ '^[0-9a-f]{64}$'),
 summary text not null check(length(summary) between 10 and 2000),
 created_at timestamptz not null default now(),
 foreign key(order_id,seller_id) references studio.orders(id,seller_id),
 unique(order_id,revision),unique(id,seller_id)
);
create table studio.preview_acceptances (
 preview_id uuid primary key,
 seller_id uuid not null default auth.uid(),
 accepted_at timestamptz not null default now(),
 foreign key(preview_id,seller_id) references studio.preview_reviews(id,seller_id)
);
create table studio.source_artifacts (
 order_id uuid primary key,
 seller_id uuid not null,
 preview_id uuid not null unique,
 object_name text not null unique,
 sha256 text not null check(sha256 ~ '^[0-9a-f]{64}$'),
 byte_size bigint not null check(byte_size between 1 and 52428800),
 created_at timestamptz not null default now(),
 foreign key(order_id,seller_id) references studio.orders(id,seller_id),
 foreign key(preview_id,seller_id) references studio.preview_reviews(id,seller_id),
 check(object_name=order_id::text||'/'||sha256||'.zip')
);
alter table studio.preview_reviews enable row level security;
alter table studio.preview_acceptances enable row level security;
alter table studio.source_artifacts enable row level security;
revoke all on studio.preview_reviews,studio.preview_acceptances,studio.source_artifacts from public,anon,authenticated,service_role;
grant select on studio.preview_reviews,studio.preview_acceptances,studio.source_artifacts to authenticated;
grant insert(preview_id) on studio.preview_acceptances to authenticated;
create policy preview_own on studio.preview_reviews for select to authenticated
 using(seller_id=(select auth.uid()) and (select auth.jwt()->>'aal')='aal2'
 and exists(select 1 from studio.members m where m.user_id=(select auth.uid()) and m.active));
create policy acceptance_own on studio.preview_acceptances for select to authenticated
 using(seller_id=(select auth.uid()) and (select auth.jwt()->>'aal')='aal2'
 and exists(select 1 from studio.members m where m.user_id=(select auth.uid()) and m.active));
create policy acceptance_create on studio.preview_acceptances for insert to authenticated
 with check(seller_id=(select auth.uid()) and (select auth.jwt()->>'aal')='aal2'
 and exists(select 1 from studio.preview_reviews p join studio.orders o on o.id=p.order_id
 where p.id=preview_id and p.seller_id=(select auth.uid()) and not o.hold and o.status in ('development','qa')
 and not exists(select 1 from studio.preview_reviews newer where newer.order_id=p.order_id and newer.revision>p.revision)));
create policy artifact_own_paid on studio.source_artifacts for select to authenticated
 using(seller_id=(select auth.uid()) and (select auth.jwt()->>'aal')='aal2'
 and exists(select 1 from studio.orders o where o.id=order_id and o.seller_id=(select auth.uid()) and o.status='delivered' and o.qa_passed and not o.hold)
 and exists(select 1 from studio.preview_acceptances a where a.preview_id=source_artifacts.preview_id and a.seller_id=(select auth.uid())));
-- Operator uploads ZIP through an independently authorized storage workflow.
-- Register only a scanned, verified artifact; this metadata operation does not upload bytes.
create function studio_ops.register_source(p_actor uuid,p_order uuid,p_preview uuid,p_hash text,p_bytes bigint) returns void
 language plpgsql security invoker set search_path='' as $$
declare o studio.orders%rowtype; p studio.preview_reviews%rowtype;
begin
 perform studio_ops.require_operator(p_actor);
 select * into strict o from studio.orders where id=p_order for update;
 select * into strict p from studio.preview_reviews where id=p_preview and order_id=p_order;
 if o.status<>'handoff-ready' or o.hold or not o.qa_passed
 or not exists(select 1 from studio.members m where m.user_id=o.seller_id and m.active)
 or studio_ops.settled(o.id,'advance')<>o.advance_cents or studio_ops.settled(o.id,'final')<>o.total_cents-o.advance_cents
 or not exists(select 1 from studio.preview_acceptances a where a.preview_id=p.id and a.seller_id=o.seller_id)
 or exists(select 1 from studio.preview_reviews newer where newer.order_id=o.id and newer.revision>p.revision)
 then raise exception 'Source release locked'; end if;
 if p_hash is null or p_hash !~ '^[0-9a-f]{64}$' or p_bytes is null or p_bytes not between 1 and 52428800 then raise exception 'Invalid artifact manifest'; end if;
 insert into studio.source_artifacts(order_id,seller_id,preview_id,object_name,sha256,byte_size)
 values(o.id,o.seller_id,p.id,o.id::text||'/'||p_hash||'.zip',p_hash,p_bytes);
 perform studio_ops.record_handoff(p_actor,o.id,'Verified source archive registered');
end $$;
revoke all on function studio_ops.register_source(uuid,uuid,uuid,text,bigint) from public,anon,authenticated,service_role;

-- Separate read-only HQ feed membership, never inferred from seller status.
create table studio.hq_receipt_readers (
 user_id uuid primary key references auth.users(id) on delete restrict,
 active boolean not null default false
);
create table studio.hq_receipt_feed (
 source_id text primary key,
 amount_cents integer not null check(amount_cents>0),
 occurred_at text not null,
 event_type text not null check(event_type in ('income','reversal')),
 order_id uuid not null references studio.orders(id)
);
alter table studio.hq_receipt_readers enable row level security;
alter table studio.hq_receipt_feed enable row level security;
revoke all on studio.hq_receipt_readers,studio.hq_receipt_feed from public,anon,authenticated,service_role;
grant select on studio.hq_receipt_readers,studio.hq_receipt_feed to authenticated;
create policy hq_reader_self on studio.hq_receipt_readers for select to authenticated
 using(user_id=(select auth.uid()) and active and (select auth.jwt()->>'aal')='aal2' and coalesce((select auth.jwt()->>'is_anonymous'),'true')='false');
create policy hq_feed_read on studio.hq_receipt_feed for select to authenticated
 using(exists(select 1 from studio.hq_receipt_readers r where r.user_id=(select auth.uid()) and r.active));
create function studio_ops.project_receipt_event() returns trigger language plpgsql security invoker set search_path='' as $$
declare oid uuid;
begin
 select i.order_id into strict oid from studio.invoices i where i.id=new.invoice_id;
 if tg_op='INSERT' then
 insert into studio.hq_receipt_feed values('studio:receipt:'||new.id::text,new.verified_cents,to_char(new.verified_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),'income',oid);
 elsif old.reversed_at is null and new.reversed_at is not null then
 insert into studio.hq_receipt_feed values('studio:reversal:'||new.id::text,new.verified_cents,to_char(new.reversed_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),'reversal',oid);
 end if;
 return new;
end $$;
revoke all on function studio_ops.project_receipt_event() from public,anon,authenticated,service_role;
create trigger studio_receipt_feed after insert or update of reversed_at on studio.receipts
 for each row execute function studio_ops.project_receipt_event();
-- Backfill pre-existing candidate receipts transactionally without changing original rows.
insert into studio.hq_receipt_feed
select source_id,amount_cents,to_char(occurred_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),event_type,order_id
from studio_ops.hq_receipt_events;
-- Publish only while funded development remains open; serialize revision creation
-- and QA completion on the same order lock.
create function studio_ops.publish_preview(p_actor uuid,p_order uuid,p_digest text,p_summary text) returns uuid
 language plpgsql security invoker set search_path='' as $studio$
declare o studio.orders%rowtype; next_revision integer; pid uuid;
begin
 perform studio_ops.require_operator(p_actor);
 select * into strict o from studio.orders where id=p_order for update;
 if o.status<>'development' or o.hold or studio_ops.settled(o.id,'advance')<>o.advance_cents
 or not exists(select 1 from studio.members m where m.user_id=o.seller_id and m.active)
 then raise exception 'Preview publication locked'; end if;
 if p_digest is null or p_digest !~ '^[0-9a-f]{64}$' or p_summary is null or length(trim(p_summary)) not between 10 and 2000 then raise exception 'Invalid preview evidence'; end if;
 select coalesce(max(revision),0)+1 into next_revision from studio.preview_reviews where order_id=o.id;
 insert into studio.preview_reviews(order_id,seller_id,revision,digest,summary)
 values(o.id,o.seller_id,next_revision,p_digest,trim(p_summary)) returning id into pid;
 insert into studio_ops.events(order_id,actor,kind,detail) values(o.id,p_actor,'preview-published',jsonb_build_object('preview_id',pid,'revision',next_revision));
 return pid;
end $studio$;
revoke all on function studio_ops.publish_preview(uuid,uuid,text,text) from public,anon,authenticated,service_role;
create or replace function studio_ops.submit_qa(p_actor uuid,p_order uuid,p_evidence text) returns void
 language plpgsql security invoker set search_path='' as $studio$
declare o studio.orders%rowtype; p studio.preview_reviews%rowtype;
begin
 perform studio_ops.require_operator(p_actor);
 select * into strict o from studio.orders where id=p_order for update;
 if o.status<>'development' or o.hold or studio_ops.settled(o.id,'advance')<>o.advance_cents or p_evidence is null or length(trim(p_evidence)) not between 10 and 2000 then raise exception 'QA gate not satisfied'; end if;
 select * into p from studio.preview_reviews where order_id=o.id order by revision desc limit 1;
 if not found or not exists(select 1 from studio.preview_acceptances a where a.preview_id=p.id and a.seller_id=o.seller_id) then raise exception 'Latest preview acceptance required'; end if;
 if not exists(select 1 from studio.members m where m.user_id=o.seller_id and m.active) then raise exception 'Seller inactive'; end if;
 insert into studio.milestones(order_id,seller_id,label) values(o.id,o.seller_id,'QA passed');
 insert into studio_ops.events(order_id,actor,kind,detail) values(o.id,p_actor,'qa-passed',jsonb_build_object('evidence',p_evidence,'preview_id',p.id,'digest',p.digest));
 if o.total_cents=o.advance_cents then
  update studio.orders set qa_passed=true,status='handoff-ready' where id=o.id;
 else
  insert into studio.invoices(order_id,seller_id,milestone,amount_cents) values(o.id,o.seller_id,'final',o.total_cents-o.advance_cents);
  update studio.orders set qa_passed=true,status='awaiting-final' where id=o.id;
 end if;
end $studio$;
revoke all on function studio_ops.submit_qa(uuid,uuid,text) from public,anon,authenticated,service_role;

commit;
