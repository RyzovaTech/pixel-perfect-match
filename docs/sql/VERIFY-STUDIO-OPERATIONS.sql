-- Disposable qualification fixture; UUIDs are synthetic.
begin;
insert into auth.users(id) values('00000000-0000-4000-8000-000000000001'),('00000000-0000-4000-8000-000000000002'),('00000000-0000-4000-8000-000000000003');
insert into studio.members(user_id,active) values('00000000-0000-4000-8000-000000000001',true),('00000000-0000-4000-8000-000000000002',true);
insert into studio_ops.operators(user_id,active) values('00000000-0000-4000-8000-000000000003',true);
insert into auth.sessions(id,user_id) values('00000000-0000-4000-8000-000000000041','00000000-0000-4000-8000-000000000001'),('00000000-0000-4000-8000-000000000042','00000000-0000-4000-8000-000000000002');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claims','{"is_anonymous":false,"aal":"aal2","session_id":"00000000-0000-4000-8000-000000000041"}',true);
insert into studio.requests(client_ref,package_id,brief) values('A','business-website','A test website for a business');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
select set_config('request.jwt.claims','{"is_anonymous":false,"aal":"aal2","session_id":"00000000-0000-4000-8000-000000000042"}',true);
insert into studio.requests(client_ref,package_id,brief) values('B','business-website','B test website for a business');
do $$ begin
 if (select count(*) from studio.requests)<>1 or exists(select 1 from studio.requests where client_ref='A') then raise exception 'Cross-tenant read'; end if;
 if has_table_privilege(current_user,'studio.receipts','INSERT') or has_schema_privilege(current_user,'studio_ops','USAGE') then raise exception 'Financial privilege leak'; end if;
end $$;
reset role;
do $$
declare op uuid:='00000000-0000-4000-8000-000000000003'; req uuid; oid uuid; inv uuid; rid uuid; finalinv uuid; finalrid uuid; pid uuid; blocked boolean;
begin
 select id into strict req from studio.requests where client_ref='A';
 oid:=studio_ops.approve_request(op,req,'approved-test-v1','{"scope":"test only"}',25000,12500,0);
 select id into strict inv from studio.invoices where order_id=oid and milestone='advance';
 blocked:=false; begin perform studio_ops.record_handoff(op,oid,'premature'); exception when others then blocked:=true; end;
 if not blocked then raise exception 'Unfunded handoff permitted'; end if;
 rid:=studio_ops.verify_receipt(op,inv,5000,'bank-test-1');
 if studio_ops.verify_receipt(op,inv,5000,'bank-test-1')<>rid then raise exception 'Idempotency failure'; end if;
 if (select status from studio.orders where id=oid)<>'awaiting-advance' then raise exception 'Partial funding advanced'; end if;
 perform studio_ops.verify_receipt(op,inv,7500,'bank-test-2');
 if (select status from studio.orders where id=oid)<>'development' then raise exception 'Advance failed'; end if;
 blocked:=false; begin perform studio_ops.submit_qa(op,oid,'Disposable QA evidence'); exception when others then blocked:=true; end;
 if not blocked then raise exception 'QA without preview acceptance'; end if;
 pid:=studio_ops.publish_preview(op,oid,repeat('a',64),'Disposable preview evidence');
 -- This operator-side fixture creates acceptance only to exercise financial transitions;
 -- seller RLS and stale revision rejection are independently tested in delivery fixture.
 insert into studio.preview_acceptances(preview_id,seller_id) values(pid,'00000000-0000-4000-8000-000000000001');
 perform studio_ops.submit_qa(op,oid,'Disposable QA evidence');
 select id into strict finalinv from studio.invoices where order_id=oid and milestone='final';
 finalrid:=studio_ops.verify_receipt(op,finalinv,12500,'bank-test-3');
 if (select status from studio.orders where id=oid)<>'handoff-ready' then raise exception 'Final funding gate failed'; end if;
 perform studio_ops.reverse_receipt(op,finalrid,'Disposable reversal test');
 blocked:=false; begin perform studio_ops.record_handoff(op,oid,'reversed'); exception when others then blocked:=true; end;
 if not blocked or not (select hold from studio.orders where id=oid) then raise exception 'Reversal gate failed'; end if;
 if (select count(*) from studio_ops.hq_receipt_events where order_id=oid)<>4 then raise exception 'Receipt event projection failed'; end if;
end $$;
rollback;
