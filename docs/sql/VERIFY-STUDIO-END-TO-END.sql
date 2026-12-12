-- ST2.8B: one synthetic order through public-facing DB roles and HQ RPCs.
-- Only fixture setup and independent assertions use the database owner.
\set ON_ERROR_STOP on
begin;
create schema studio_e2e_test;
grant usage on schema studio_e2e_test to authenticated,anon;
create function studio_e2e_test.assert_true(ok boolean,label text) returns void language plpgsql security invoker as $test$
begin if ok is distinct from true then raise exception 'E2E assertion failed: %',label;end if;end $test$;
create function studio_e2e_test.expect_denied(stmt text,expected_state text,expected_message text) returns void language plpgsql security invoker as $test$
declare actual_state text; actual_message text;
begin
 begin execute stmt;exception when others then get stacked diagnostics actual_state=returned_sqlstate,actual_message=message_text;end;
 if actual_state is distinct from expected_state or position(expected_message in coalesce(actual_message,''))=0 then
 raise exception 'Unexpected denial for %: % %',stmt,actual_state,actual_message;end if;
end $test$;
insert into auth.users(id) values
 ('00000000-0000-4000-8000-000000000081'),('00000000-0000-4000-8000-000000000082'),('00000000-0000-4000-8000-000000000083');
insert into studio.members(user_id,active) values('00000000-0000-4000-8000-000000000081',true),('00000000-0000-4000-8000-000000000082',true);
insert into hq.members values(1,'00000000-0000-4000-8000-000000000083');
insert into studio_ops.operators(user_id,active) values('00000000-0000-4000-8000-000000000083',true);
insert into studio.hq_receipt_readers(user_id,active) values('00000000-0000-4000-8000-000000000083',true);
insert into auth.sessions(id,user_id) values
 ('00000000-0000-4000-8000-000000000091','00000000-0000-4000-8000-000000000081'),
 ('00000000-0000-4000-8000-000000000092','00000000-0000-4000-8000-000000000082'),
 ('00000000-0000-4000-8000-000000000093','00000000-0000-4000-8000-000000000083');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000081',true);
select set_config('request.jwt.claims','{"is_anonymous":false,"aal":"aal2","session_id":"00000000-0000-4000-8000-000000000091"}',true);
insert into studio.requests(client_ref,package_id,brief) values('e2e-website','business-website','Synthetic five page website project') returning id as request_id
\gset
select studio_e2e_test.assert_true((select count(*) from studio.orders)=0,'request is not a payable order');
select studio_e2e_test.expect_denied('select studio.hq_operator_snapshot()','42501','HQ Studio operator access required');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000083',true);
select set_config('request.jwt.claims','{"is_anonymous":false,"aal":"aal2","session_id":"00000000-0000-4000-8000-000000000093"}',true);
select studio.hq_operator_command(gen_random_uuid(),'approve',jsonb_build_object('request_id',:'request_id','scope','Synthetic approved five page website','version','e2e-draft','total_cents',25000,'advance_cents',12500,'monthly_cents',0))->>'order_id' as order_id
\gset
select x->>'id' as advance_id from jsonb_array_elements(studio.hq_operator_snapshot()->'invoices') x where x->>'milestone'='advance'
\gset
select studio_e2e_test.assert_true((select count(*) from studio.hq_receipt_feed)=0,'issued invoice is not cash income');
select studio_e2e_test.expect_denied(format('select studio.hq_operator_command(gen_random_uuid(),%L,%L::jsonb)','receipt',jsonb_build_object('invoice_id',:'advance_id','amount_cents',5000,'bank_reference','e2e-unverified','reconciled',false)),'P0001','Bank reconciliation required');
select gen_random_uuid() as partial_command
\gset
select studio.hq_operator_command(:'partial_command','receipt',jsonb_build_object('invoice_id',:'advance_id','amount_cents',5000,'bank_reference','e2e-partial','reconciled',true))->>'receipt_id' as first_receipt
\gset
select studio_e2e_test.assert_true((studio.hq_operator_command(:'partial_command','receipt',jsonb_build_object('invoice_id',:'advance_id','amount_cents',5000,'bank_reference','e2e-partial','reconciled',true))->>'receipt_id')=:'first_receipt','exact command replay');
select studio_e2e_test.assert_true((select count(*) from studio.hq_receipt_feed)=1,'replay does not duplicate cash');
select studio_e2e_test.assert_true((studio.hq_operator_snapshot()->'orders'->0->>'status')='awaiting-advance','partial funding cannot start development');
select studio.hq_operator_command(gen_random_uuid(),'receipt',jsonb_build_object('invoice_id',:'advance_id','amount_cents',7500,'bank_reference','e2e-advance-rest','reconciled',true));
select studio.hq_operator_command(gen_random_uuid(),'preview',jsonb_build_object('order_id',:'order_id','digest',repeat('a',64),'summary','Synthetic preview revision one'))->>'preview_id' as old_preview
\gset
select studio.hq_operator_command(gen_random_uuid(),'preview',jsonb_build_object('order_id',:'order_id','digest',repeat('b',64),'summary','Synthetic preview revision two'))->>'preview_id' as preview_id
\gset
select studio_e2e_test.expect_denied(format('select studio.hq_operator_command(gen_random_uuid(),%L,%L::jsonb)','qa',jsonb_build_object('order_id',:'order_id','evidence','Synthetic QA report')),'P0001','Latest preview acceptance required');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000082',true);
select set_config('request.jwt.claims','{"is_anonymous":false,"aal":"aal2","session_id":"00000000-0000-4000-8000-000000000092"}',true);
select studio_e2e_test.assert_true((select count(*) from studio.orders)=0 and (select count(*) from studio.invoices)=0 and (select count(*) from studio.preview_reviews)=0 and (select count(*) from studio.hq_receipt_feed)=0,'other seller cannot see order or finance data');
select studio_e2e_test.expect_denied(format('insert into studio.preview_acceptances(preview_id) values(%L)',:'preview_id'),'42501','row-level security');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000081',true);
select set_config('request.jwt.claims','{"is_anonymous":false,"aal":"aal2","session_id":"00000000-0000-4000-8000-000000000091"}',true);
select studio_e2e_test.expect_denied(format('insert into studio.preview_acceptances(preview_id) values(%L)',:'old_preview'),'42501','row-level security');
insert into studio.preview_acceptances(preview_id) values(:'preview_id');
select studio_e2e_test.assert_true((select count(*) from studio.source_artifacts)=0,'accepted preview is not source release');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000083',true);
select set_config('request.jwt.claims','{"is_anonymous":false,"aal":"aal2","session_id":"00000000-0000-4000-8000-000000000093"}',true);
select studio.hq_operator_command(gen_random_uuid(),'qa',jsonb_build_object('order_id',:'order_id','evidence','Synthetic QA report approved'));
select x->>'id' as final_id from jsonb_array_elements(studio.hq_operator_snapshot()->'invoices') x where x->>'milestone'='final'
\gset
select studio_e2e_test.expect_denied(format('select studio.hq_operator_command(gen_random_uuid(),%L,%L::jsonb)','release',jsonb_build_object('order_id',:'order_id','preview_id',:'preview_id','digest',repeat('c',64),'byte_size',100,'archive_reviewed',true)),'P0001','Source release locked');
select studio.hq_operator_command(gen_random_uuid(),'receipt',jsonb_build_object('invoice_id',:'final_id','amount_cents',12500,'bank_reference','e2e-final','reconciled',true))->>'receipt_id' as final_receipt
\gset
select studio_e2e_test.assert_true((select sum(amount_cents) from studio.hq_receipt_feed where event_type='income')=25000,'gross cash equals funded invoice total');
-- Seed a storage metadata row as the trusted uploader. No archive bytes are uploaded.
reset role;
insert into storage.objects(bucket_id,name) values('studio-source-private',:'order_id'||'/'||repeat('c',64)||'.zip');
set local role authenticated;
select studio.hq_operator_command(gen_random_uuid(),'release',jsonb_build_object('order_id',:'order_id','preview_id',:'preview_id','digest',repeat('c',64),'byte_size',100,'archive_reviewed',true));
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000081',true);
select set_config('request.jwt.claims','{"is_anonymous":false,"aal":"aal2","session_id":"00000000-0000-4000-8000-000000000091"}',true);
select studio_e2e_test.assert_true((select count(*) from studio.source_artifacts)=1 and (select count(*) from storage.objects where bucket_id='studio-source-private')=1,'paid owner sees release metadata');
select studio_e2e_test.expect_denied('insert into storage.objects(bucket_id,name) values(''studio-source-private'',''malicious.zip'')','42501','row-level security');
select studio_e2e_test.assert_true((select count(*) from storage.objects where bucket_id='other-product')=1,'existing product access preserved');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000082',true);
select set_config('request.jwt.claims','{"is_anonymous":false,"aal":"aal2","session_id":"00000000-0000-4000-8000-000000000092"}',true);
select studio_e2e_test.assert_true((select count(*) from storage.objects where bucket_id='studio-source-private')=0,'broad existing policy does not leak source');
set local role anon;
select studio_e2e_test.assert_true((select count(*) from storage.objects where bucket_id='studio-source-private')=0 and (select count(*) from storage.objects where bucket_id='other-product')=1,'anon denied Studio only');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000083',true);
select set_config('request.jwt.claims','{"is_anonymous":false,"aal":"aal2","session_id":"00000000-0000-4000-8000-000000000093"}',true);
select studio.hq_operator_command(gen_random_uuid(),'reverse',jsonb_build_object('receipt_id',:'final_receipt','reason','Synthetic verified bank reversal','reconciled',true));
select studio_e2e_test.assert_true((select count(*) from studio.hq_receipt_feed)=4 and (select sum(case when event_type='income' then amount_cents else -amount_cents end) from studio.hq_receipt_feed)=12500,'HQ receipt contract: 25000 income, 12500 reversal');
select studio_e2e_test.assert_true((select count(*) from studio.hq_receipt_feed where source_id='studio:reversal:'||:'final_receipt')=1,'stable reversal identifier');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000081',true);
select set_config('request.jwt.claims','{"is_anonymous":false,"aal":"aal2","session_id":"00000000-0000-4000-8000-000000000091"}',true);
select studio_e2e_test.assert_true((select count(*) from studio.source_artifacts)=0 and (select count(*) from storage.objects where bucket_id='studio-source-private')=0,'reversal locks future download');
rollback;
\echo ST2.8B synthetic order-to-reversal qualification passed
