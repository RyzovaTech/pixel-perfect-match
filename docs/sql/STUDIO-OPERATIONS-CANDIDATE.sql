-- ST2.4/5 candidate: apply ONLY after the Studio schema on a disposable database.
-- Internal DB operator functions, not a seller RPC or production activation.
begin;
create schema studio_ops;
revoke all on schema studio_ops from public,anon,authenticated,service_role;
create table studio_ops.operators(
 user_id uuid primary key references auth.users(id) on delete restrict,
 active boolean not null default false
);
create table studio_ops.events(
 event_id uuid primary key default gen_random_uuid(),
 order_id uuid not null references studio.orders(id),
 actor uuid not null references studio_ops.operators(user_id),
 kind text not null,
 detail jsonb not null default '{}',
 at timestamptz not null default now()
);
alter table studio_ops.operators enable row level security;
alter table studio_ops.events enable row level security;
revoke all on all tables in schema studio_ops from public,anon,authenticated,service_role;
-- Internal SQL operators must be explicitly enrolled. These functions are invoker-only
-- and not granted to API roles. The trusted database caller supplies audited actor id.
create function studio_ops.require_operator(p_actor uuid) returns void language plpgsql security invoker set search_path='' as $$
begin
 if not exists(select 1 from studio_ops.operators where user_id=p_actor and active) then
  raise exception 'Studio operator required' using errcode='42501';
 end if;
end $$;
create function studio_ops.approve_request(p_actor uuid,p_request uuid,p_version text,p_scope jsonb,p_total integer,p_advance integer,p_monthly integer) returns uuid language plpgsql security invoker set search_path='' as $$
declare r studio.requests%rowtype; new_id uuid;
begin
 perform studio_ops.require_operator(p_actor);
 if p_version is null or length(trim(p_version)) not between 1 and 100 or p_scope is null or jsonb_typeof(p_scope)<>'object'
 or pg_column_size(p_scope)>65536 or p_total is null or p_total not between 1 and 100000000 or p_advance is null or p_advance not between 1 and p_total or p_monthly is null or p_monthly not between 0 and 100000000 then
  raise exception 'Invalid approved scope or price' using errcode='22023';
 end if;
 select * into strict r from studio.requests where id=p_request for update;
 if not exists(select 1 from studio.members where user_id=r.seller_id and active) then raise exception 'Seller inactive'; end if;
 insert into studio.orders(request_id,seller_id,scope_snapshot,catalogue_version,total_cents,advance_cents,monthly_cents)
 values(r.id,r.seller_id,p_scope,p_version,p_total,p_advance,p_monthly) returning id into new_id;
 insert into studio.invoices(order_id,seller_id,milestone,amount_cents) values(new_id,r.seller_id,'advance',p_advance);
 insert into studio_ops.events(order_id,actor,kind) values(new_id,p_actor,'scope-approved');
 return new_id;
end $$;
-- All payment writes and handoff actions serialize on the same order row.
create function studio_ops.settled(p_order uuid,p_milestone text) returns bigint language sql stable security invoker set search_path='' as $$
 select coalesce(sum(r.verified_cents),0)::bigint from studio.receipts r join studio.invoices i on i.id=r.invoice_id
 where i.order_id=p_order and i.milestone=p_milestone and r.reversed_at is null;
$$;
create function studio_ops.verify_receipt(p_actor uuid,p_invoice uuid,p_cents integer,p_ref text) returns uuid language plpgsql security invoker set search_path='' as $$
declare i studio.invoices%rowtype; o studio.orders%rowtype; existing studio.receipts%rowtype; rid uuid;
begin
 perform studio_ops.require_operator(p_actor);
 if p_cents is null or p_cents not between 1 and 100000000 or p_ref is null or length(trim(p_ref)) not between 1 and 200 then raise exception 'Invalid receipt'; end if;
 select * into strict i from studio.invoices where id=p_invoice;
 select * into strict o from studio.orders where id=i.order_id for update;
 select * into existing from studio.receipts where external_ref=trim(p_ref);
 if found then
  if existing.invoice_id=p_invoice and existing.verified_cents=p_cents and existing.reversed_at is null then return existing.id; end if;
  raise exception 'Conflicting or reversed receipt reference';
 end if;
 if o.hold or o.status in ('cancelled','delivered') then raise exception 'Order held or closed'; end if;
 if (i.milestone='advance' and o.status<>'awaiting-advance') or (i.milestone='final' and o.status<>'awaiting-final') then raise exception 'Invoice milestone not payable'; end if;
 if studio_ops.settled(o.id,i.milestone)+p_cents>i.amount_cents then raise exception 'Receipt exceeds invoice balance'; end if;
 insert into studio.receipts(invoice_id,verified_cents,external_ref,verified_by) values(p_invoice,p_cents,trim(p_ref),p_actor) returning id into rid;
 insert into studio_ops.events(order_id,actor,kind,detail) values(o.id,p_actor,'receipt-verified',jsonb_build_object('receipt_id',rid,'amount_cents',p_cents));
 if i.milestone='advance' and studio_ops.settled(o.id,'advance')=o.advance_cents then
  update studio.orders set status='development' where id=o.id;
 elsif i.milestone='final' and o.qa_passed and studio_ops.settled(o.id,'advance')=o.advance_cents and studio_ops.settled(o.id,'final')=o.total_cents-o.advance_cents then
  update studio.orders set status='handoff-ready' where id=o.id;
 end if;
 return rid;
end $$;
create function studio_ops.submit_qa(p_actor uuid,p_order uuid,p_evidence text) returns void language plpgsql security invoker set search_path='' as $$
declare o studio.orders%rowtype;
begin
 perform studio_ops.require_operator(p_actor);
 select * into strict o from studio.orders where id=p_order for update;
 if o.status<>'development' or o.hold or studio_ops.settled(o.id,'advance')<>o.advance_cents or p_evidence is null or length(trim(p_evidence)) not between 10 and 2000 then raise exception 'QA gate not satisfied'; end if;
 insert into studio.milestones(order_id,seller_id,label) values(o.id,o.seller_id,'QA passed');
 insert into studio_ops.events(order_id,actor,kind,detail) values(o.id,p_actor,'qa-passed',jsonb_build_object('evidence',p_evidence));
 if o.total_cents=o.advance_cents then
  update studio.orders set qa_passed=true,status='handoff-ready' where id=o.id;
 else
  insert into studio.invoices(order_id,seller_id,milestone,amount_cents) values(o.id,o.seller_id,'final',o.total_cents-o.advance_cents);
  update studio.orders set qa_passed=true,status='awaiting-final' where id=o.id;
 end if;
end $$;
create function studio_ops.reverse_receipt(p_actor uuid,p_receipt uuid,p_reason text) returns void language plpgsql security invoker set search_path='' as $$
declare oid uuid; r studio.receipts%rowtype;
begin
 perform studio_ops.require_operator(p_actor);
 if p_reason is null or length(trim(p_reason)) not between 10 and 1000 then raise exception 'Reversal reason required'; end if;
 select i.order_id into strict oid from studio.receipts r1 join studio.invoices i on i.id=r1.invoice_id where r1.id=p_receipt;
 perform 1 from studio.orders where id=oid for update;
 select * into strict r from studio.receipts where id=p_receipt for update;
 if r.reversed_at is not null then return; end if;
 update studio.receipts set reversed_at=now() where id=p_receipt;
 update studio.orders set hold=true where id=oid;
 insert into studio_ops.events(order_id,actor,kind,detail) values(oid,p_actor,'receipt-reversed',jsonb_build_object('receipt_id',p_receipt,'reason',p_reason,'amount_cents',r.verified_cents));
end $$;
-- Record a manually completed handoff; does not grant repository access or deliver bytes.
create function studio_ops.record_handoff(p_actor uuid,p_order uuid,p_description text) returns void language plpgsql security invoker set search_path='' as $$
declare o studio.orders%rowtype;
begin
 perform studio_ops.require_operator(p_actor);
 select * into strict o from studio.orders where id=p_order for update;
 if o.status<>'handoff-ready' or o.hold or not o.qa_passed or studio_ops.settled(o.id,'advance')<>o.advance_cents or studio_ops.settled(o.id,'final')<>o.total_cents-o.advance_cents then raise exception 'Handoff locked'; end if;
 if p_description is null or length(trim(p_description)) not between 1 and 500 then raise exception 'Delivery evidence required'; end if;
 insert into studio.deliveries(order_id,seller_id,description) values(o.id,o.seller_id,p_description);
 update studio.orders set status='delivered' where id=o.id;
 insert into studio_ops.events(order_id,actor,kind) values(o.id,p_actor,'handoff-recorded');
end $$;
revoke all on all functions in schema studio_ops from public,anon,authenticated,service_role;
-- Finance events only accessible to trusted database operators; not an exposed API view.
create view studio_ops.hq_receipt_events with (security_invoker=true) as
 select 'studio:receipt:'||r.id::text as source_id,r.verified_cents as amount_cents,r.verified_at as occurred_at,'income'::text as event_type,i.order_id
 from studio.receipts r join studio.invoices i on i.id=r.invoice_id
 union all
 select 'studio:reversal:'||r.id::text,r.verified_cents,r.reversed_at,'reversal',i.order_id
 from studio.receipts r join studio.invoices i on i.id=r.invoice_id where r.reversed_at is not null;
revoke all on studio_ops.hq_receipt_events from public,anon,authenticated,service_role;
commit;
