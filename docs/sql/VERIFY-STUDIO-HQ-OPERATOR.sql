begin;
insert into auth.users(id) values('00000000-0000-4000-8000-000000000021'),('00000000-0000-4000-8000-000000000022'),('00000000-0000-4000-8000-000000000023');
insert into hq.members values(1,'00000000-0000-4000-8000-000000000021'),(2,'00000000-0000-4000-8000-000000000022');
insert into auth.sessions(id,user_id) values('00000000-0000-4000-8000-000000000031','00000000-0000-4000-8000-000000000021'),('00000000-0000-4000-8000-000000000032','00000000-0000-4000-8000-000000000022');
insert into studio_ops.operators(user_id,active) values('00000000-0000-4000-8000-000000000021',true);
insert into studio.members(user_id,active) values('00000000-0000-4000-8000-000000000023',true);
insert into studio.requests(id,seller_id,client_ref,package_id,brief) values('00000000-0000-4000-8000-000000000024','00000000-0000-4000-8000-000000000023','operator-fixture','business-website','Synthetic HQ operator test');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000023',true);
select set_config('request.jwt.claims','{"is_anonymous":false,"aal":"aal2"}',true);
do $test$ begin
 begin perform studio.hq_operator_snapshot(); raise exception 'Seller operator snapshot leak'; exception when insufficient_privilege then null; end;
 begin perform studio.hq_operator_command('00000000-0000-4000-8000-000000000025','qa','{}'); raise exception 'Seller operator mutation leak'; exception when insufficient_privilege then null; end;
end $test$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000022',true);
select set_config('request.jwt.claims','{"is_anonymous":false,"aal":"aal2","session_id":"00000000-0000-4000-8000-000000000032"}',true);
do $test$ begin begin perform studio.hq_operator_snapshot();raise exception 'HQ nonoperator leak';exception when insufficient_privilege then null;end;end $test$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000021',true);
select set_config('request.jwt.claims','{"is_anonymous":false,"aal":"aal1","session_id":"00000000-0000-4000-8000-000000000031"}',true);
do $test$ begin begin perform studio.hq_operator_snapshot();raise exception 'AAL1 leak';exception when insufficient_privilege then null;end;end $test$;
select set_config('request.jwt.claims','{"is_anonymous":false,"aal":"aal2","session_id":"00000000-0000-4000-8000-000000000031"}',true);
do $test$
declare rid uuid:='00000000-0000-4000-8000-000000000025'; payload jsonb:='{"request_id":"00000000-0000-4000-8000-000000000024","scope":"Synthetic approved project scope","version":"test-v1","total_cents":25000,"advance_cents":12500,"monthly_cents":0}'; a jsonb;b jsonb;
begin
 if jsonb_array_length(studio.hq_operator_snapshot()->'requests')<>1 then raise exception 'Operator snapshot missing';end if;
 a:=studio.hq_operator_command(rid,'approve',payload);
 b:=studio.hq_operator_command(rid,'approve',payload);
 if a is distinct from b or jsonb_array_length(studio.hq_operator_snapshot()->'orders')<>1 then raise exception 'Command replay failure';end if;
 begin perform studio.hq_operator_command(rid,'approve',payload||'{"total_cents":1}');raise exception 'Conflicting replay accepted';exception when invalid_parameter_value then null;end;
 begin perform studio.hq_operator_command(gen_random_uuid(),'approve',payload||'{"actor":"spoof"}');raise exception 'Actor spoof accepted';exception when invalid_parameter_value then null;end;
end $test$;
reset role;
delete from auth.sessions where id='00000000-0000-4000-8000-000000000031';
set local role authenticated;
do $test$ begin begin perform studio.hq_operator_snapshot();raise exception 'Revoked session leak';exception when insufficient_privilege then null;end;end $test$;
rollback;
