-- ST2.7C candidate; requires qualified HQ5/HQ6 and Studio candidates.
-- Never expose studio_hq_guard or studio_ops through PostgREST.
begin;
create schema studio_hq_guard;
revoke all on schema studio_hq_guard from public,anon,authenticated,service_role;
grant usage on schema studio_hq_guard to authenticated;
create table studio_hq_guard.commands(
 actor uuid not null references auth.users(id),
 request_id uuid not null,
 action text not null,
 payload jsonb not null,
 result jsonb not null,
 created_at timestamptz not null default now(),
 primary key(actor,request_id)
);
alter table studio_hq_guard.commands enable row level security;
revoke all on studio_hq_guard.commands from public,anon,authenticated,service_role;
-- Elevated lookup is necessary for cross-seller internal operations; every entry
-- point independently requires the existing HQ guard and Studio operator role.
create function studio_hq_guard.require_actor() returns uuid
 language plpgsql security definer set search_path='' as $guard$
declare actor uuid:=auth.uid();
begin
 if actor is null or coalesce(auth.jwt()->>'is_anonymous','true')<>'false'
 or hq_guard.allowed() is distinct from true
 or not exists(select 1 from studio_ops.operators o where o.user_id=actor and o.active)
 or exists(select 1 from studio.members m where m.user_id=actor and m.active)
 then raise exception 'HQ Studio operator access required' using errcode='42501'; end if;
 return actor;
end $guard$;
revoke all on function studio_hq_guard.require_actor() from public,anon,authenticated,service_role;
create function studio_hq_guard.snapshot() returns jsonb
 language plpgsql security definer set search_path='' as $guard$
begin
 perform studio_hq_guard.require_actor();
 return jsonb_build_object(
 'requests',coalesce((select jsonb_agg(to_jsonb(x)) from (select r.id,r.client_ref,r.package_id,r.brief,r.created_at,r.extra_pages,r.authentication,r.database_module,r.extra_revisions,r.hosting,r.maintenance from studio.requests r where not exists(select 1 from studio.orders o where o.request_id=r.id) order by r.created_at desc limit 100)x),'[]'::jsonb),
 'orders',coalesce((select jsonb_agg(to_jsonb(x)) from (select id,request_id,status,total_cents,advance_cents,monthly_cents,qa_passed,hold,scope_snapshot,created_at from studio.orders order by created_at desc limit 100)x),'[]'::jsonb),
 'invoices',coalesce((select jsonb_agg(to_jsonb(x)) from (select id,order_id,milestone,amount_cents,settled_cents from studio.invoice_settlement order by order_id,milestone limit 200)x),'[]'::jsonb),
 'previews',coalesce((select jsonb_agg(to_jsonb(x)) from (select p.id,p.order_id,p.revision,p.digest,p.summary,exists(select 1 from studio.preview_acceptances a where a.preview_id=p.id) as accepted from studio.preview_reviews p order by p.created_at desc limit 100)x),'[]'::jsonb),
 'receipts',coalesce((select jsonb_agg(to_jsonb(x)) from (select r.id,i.order_id,r.invoice_id,r.verified_cents,r.verified_at,r.reversed_at from studio.receipts r join studio.invoices i on i.id=r.invoice_id order by r.verified_at desc limit 200)x),'[]'::jsonb));
end $guard$;
revoke all on function studio_hq_guard.snapshot() from public,anon,authenticated,service_role;
grant execute on function studio_hq_guard.snapshot() to authenticated;
create function studio_hq_guard.execute_command(p_request_id uuid,p_action text,p_payload jsonb) returns jsonb
 language plpgsql security definer set search_path='' as $guard$
declare v_actor uuid; prior studio_hq_guard.commands%rowtype; result jsonb; keys text[]; expected text[];
begin
 v_actor:=studio_hq_guard.require_actor();
 -- Serialize commands per authorized operator, including retries.
 perform 1 from studio_ops.operators o where o.user_id=v_actor and o.active for update;
 if not found then raise exception 'Operator inactive' using errcode='42501'; end if;
 if p_request_id is null or p_action is null or p_payload is null or jsonb_typeof(p_payload)<>'object' or pg_column_size(p_payload)>8192 then raise exception 'Invalid command' using errcode='22023'; end if;
 select * into prior from studio_hq_guard.commands c where c.actor=v_actor and c.request_id=p_request_id;
 if found then
  if prior.action<>p_action or prior.payload<>p_payload then raise exception 'Conflicting command replay' using errcode='22023'; end if;
  return prior.result;
 end if;
 expected:=case p_action
  when 'approve' then array['advance_cents','monthly_cents','request_id','scope','total_cents','version']
  when 'receipt' then array['amount_cents','bank_reference','invoice_id','reconciled']
  when 'preview' then array['digest','order_id','summary']
  when 'qa' then array['evidence','order_id']
  when 'reverse' then array['reason','receipt_id','reconciled']
  when 'release' then array['archive_reviewed','byte_size','digest','order_id','preview_id']
  else null end;
 select array_agg(k order by k) into keys from jsonb_object_keys(p_payload) as k;
 if expected is null or keys is distinct from expected then raise exception 'Invalid command fields' using errcode='22023'; end if;
 case p_action
 when 'approve' then
  if jsonb_typeof(p_payload->'scope')<>'string' or length(trim(p_payload->>'scope')) not between 20 and 2000 then raise exception 'Approved scope required'; end if;
  result:=jsonb_build_object('order_id',studio_ops.approve_request(v_actor,(p_payload->>'request_id')::uuid,p_payload->>'version',jsonb_build_object('summary',p_payload->>'scope'),(p_payload->>'total_cents')::integer,(p_payload->>'advance_cents')::integer,(p_payload->>'monthly_cents')::integer));
 when 'receipt' then
  if p_payload->'reconciled' is distinct from 'true'::jsonb then raise exception 'Bank reconciliation required'; end if;
  result:=jsonb_build_object('receipt_id',studio_ops.verify_receipt(v_actor,(p_payload->>'invoice_id')::uuid,(p_payload->>'amount_cents')::integer,p_payload->>'bank_reference'));
 when 'preview' then
  result:=jsonb_build_object('preview_id',studio_ops.publish_preview(v_actor,(p_payload->>'order_id')::uuid,p_payload->>'digest',p_payload->>'summary'));
 when 'qa' then
  perform studio_ops.submit_qa(v_actor,(p_payload->>'order_id')::uuid,p_payload->>'evidence');result:='{"qa_recorded":true}'::jsonb;
 when 'reverse' then
  if p_payload->'reconciled' is distinct from 'true'::jsonb then raise exception 'Bank reconciliation required'; end if;
  perform studio_ops.reverse_receipt(v_actor,(p_payload->>'receipt_id')::uuid,p_payload->>'reason');result:='{"reversal_recorded":true}'::jsonb;
 when 'release' then
  -- This is registration of an externally verified upload, NOT upload or scanning.
  if p_payload->'archive_reviewed' is distinct from 'true'::jsonb then raise exception 'Archive review required'; end if;
  perform studio_ops.register_source(v_actor,(p_payload->>'order_id')::uuid,(p_payload->>'preview_id')::uuid,p_payload->>'digest',(p_payload->>'byte_size')::bigint);result:='{"manifest_registered":true}'::jsonb;
 end case;
 insert into studio_hq_guard.commands(actor,request_id,action,payload,result) values(v_actor,p_request_id,p_action,p_payload,result);
 return result;
end $guard$;
revoke all on function studio_hq_guard.execute_command(uuid,text,jsonb) from public,anon,authenticated,service_role;
grant execute on function studio_hq_guard.execute_command(uuid,text,jsonb) to authenticated;
-- API-visible wrappers are invoker-only; no caller-provided actor.
create function studio.hq_operator_snapshot() returns jsonb language sql security invoker set search_path='' as $guard$
 select studio_hq_guard.snapshot()
$guard$;
create function studio.hq_operator_command(p_request_id uuid,p_action text,p_payload jsonb) returns jsonb language sql security invoker set search_path='' as $guard$
 select studio_hq_guard.execute_command(p_request_id,p_action,p_payload)
$guard$;
revoke all on function studio.hq_operator_snapshot(),studio.hq_operator_command(uuid,text,jsonb) from public,anon,authenticated,service_role;
grant execute on function studio.hq_operator_snapshot(),studio.hq_operator_command(uuid,text,jsonb) to authenticated;
commit;
