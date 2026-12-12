-- Disposable-only synthetic user/role tests. No storage object bytes are written.
begin;
insert into auth.users(id) values('00000000-0000-4000-8000-000000000011'),('00000000-0000-4000-8000-000000000012'),('00000000-0000-4000-8000-000000000013');
insert into studio.members(user_id,active) values('00000000-0000-4000-8000-000000000011',true),('00000000-0000-4000-8000-000000000012',true);
insert into studio_ops.operators(user_id,active) values('00000000-0000-4000-8000-000000000013',true);
insert into hq.members(slot,user_id) values(1,'00000000-0000-4000-8000-000000000013');
insert into auth.sessions(id,user_id) values('00000000-0000-4000-8000-000000000051','00000000-0000-4000-8000-000000000011'),('00000000-0000-4000-8000-000000000052','00000000-0000-4000-8000-000000000012'),('00000000-0000-4000-8000-000000000053','00000000-0000-4000-8000-000000000013');
insert into studio.hq_receipt_readers(user_id,active) values('00000000-0000-4000-8000-000000000013',true);
insert into studio.requests(id,seller_id,client_ref,package_id,brief) values('00000000-0000-4000-8000-000000000014','00000000-0000-4000-8000-000000000011','delivery','business-website','Synthetic delivery qualification');
do $$
declare op uuid:='00000000-0000-4000-8000-000000000013'; oid uuid; inv uuid; pid uuid; blocked boolean:=false;
begin
 oid:=studio_ops.approve_request(op,'00000000-0000-4000-8000-000000000014','test','{}',25000,12500,0);
 select id into strict inv from studio.invoices where order_id=oid;
 perform studio_ops.verify_receipt(op,inv,12500,'delivery-test-advance');
 pid:=studio_ops.publish_preview(op,oid,repeat('a',64),'Synthetic preview one');
 -- Fixed synthetic IDs make subsequent RLS fixtures reproducible.
 update studio.preview_reviews set id='00000000-0000-4000-8000-000000000015' where id=pid;
 pid:=studio_ops.publish_preview(op,oid,repeat('b',64),'Synthetic preview two');
 update studio.preview_reviews set id='00000000-0000-4000-8000-000000000016' where id=pid;
 begin perform studio_ops.submit_qa(op,oid,'Synthetic QA evidence'); exception when others then blocked:=true; end;
 if not blocked then raise exception 'QA without seller acceptance'; end if;
end $$;
set local role authenticated;
select set_config('request.jwt.claims','{"is_anonymous":false,"aal":"aal2"}',true);
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000012',true);
select set_config('request.jwt.claims','{"is_anonymous":false,"aal":"aal2","session_id":"00000000-0000-4000-8000-000000000052"}',true);
do $$ begin
 if exists(select 1 from studio.preview_reviews) or exists(select 1 from studio.hq_receipt_feed) then raise exception 'Seller cross-tenant leak'; end if;
 begin insert into studio.preview_acceptances(preview_id) values('00000000-0000-4000-8000-000000000016'); raise exception 'Foreign preview accepted'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000011',true);
select set_config('request.jwt.claims','{"is_anonymous":false,"aal":"aal2","session_id":"00000000-0000-4000-8000-000000000051"}',true);
do $$ begin
 begin insert into studio.preview_acceptances(preview_id) values('00000000-0000-4000-8000-000000000015'); raise exception 'Stale preview accepted'; exception when insufficient_privilege then null; end;
end $$;
insert into studio.preview_acceptances(preview_id) values('00000000-0000-4000-8000-000000000016');
reset role;
do $$
declare op uuid:='00000000-0000-4000-8000-000000000013'; oid uuid; inv uuid; denied boolean:=false;
begin
 select id into strict oid from studio.orders where request_id='00000000-0000-4000-8000-000000000014';
 begin perform studio_ops.register_source(op,oid,'00000000-0000-4000-8000-000000000016',repeat('c',64),100); exception when others then denied:=true; end;
 if not denied then raise exception 'Early source release'; end if;
 perform studio_ops.submit_qa(op,oid,'Synthetic QA evidence');
 denied:=false;
 begin perform studio_ops.publish_preview(op,oid,repeat('d',64),'Unexpected new preview'); exception when others then denied:=true; end;
 if not denied then raise exception 'Preview published after QA'; end if;
 select id into strict inv from studio.invoices where order_id=oid and milestone='final';
 perform studio_ops.verify_receipt(op,inv,12500,'delivery-test-final');
 perform studio_ops.register_source(op,oid,'00000000-0000-4000-8000-000000000016',repeat('c',64),100);
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000011',true);
select set_config('request.jwt.claims','{"is_anonymous":false,"aal":"aal2","session_id":"00000000-0000-4000-8000-000000000051"}',true);
do $$ begin if (select count(*) from studio.source_artifacts)<>1 then raise exception 'Paid artifact unavailable'; end if; end $$;
select set_config('request.jwt.claims','{"is_anonymous":false,"aal":"aal1"}',true);
do $$ begin if exists(select 1 from studio.source_artifacts) then raise exception 'AAL1 artifact leak'; end if; end $$;
select set_config('request.jwt.claims','{"is_anonymous":false,"aal":"aal2"}',true);
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000012',true);
select set_config('request.jwt.claims','{"is_anonymous":false,"aal":"aal2","session_id":"00000000-0000-4000-8000-000000000052"}',true);
do $$ begin if exists(select 1 from studio.source_artifacts) then raise exception 'Foreign artifact leak'; end if; end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000013',true);
select set_config('request.jwt.claims','{"is_anonymous":false,"aal":"aal2","session_id":"00000000-0000-4000-8000-000000000053"}',true);
do $$ begin if (select count(*) from studio.hq_receipt_feed)<>2 then raise exception 'HQ feed unavailable'; end if; end $$;
reset role;
select studio_ops.reverse_receipt('00000000-0000-4000-8000-000000000013',(select id from studio.receipts where external_ref='delivery-test-final'),'Synthetic reversal after release');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000011',true);
select set_config('request.jwt.claims','{"is_anonymous":false,"aal":"aal2","session_id":"00000000-0000-4000-8000-000000000051"}',true);
do $$ begin if exists(select 1 from studio.source_artifacts) then raise exception 'Reversed artifact still accessible'; end if; end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000013',true);
select set_config('request.jwt.claims','{"is_anonymous":false,"aal":"aal2","session_id":"00000000-0000-4000-8000-000000000053"}',true);
do $$ begin if (select count(*) from studio.hq_receipt_feed)<>3 then raise exception 'Missing reversal feed event'; end if; end $$;
rollback;
