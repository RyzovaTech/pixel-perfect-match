-- Synthetic seller authorization and revocation checks; no live Core writes.
begin;
insert into auth.users(id) values('00000000-0000-4000-8000-000000000061'),('00000000-0000-4000-8000-000000000062');
insert into studio.members(user_id,active) values('00000000-0000-4000-8000-000000000061',true),('00000000-0000-4000-8000-000000000062',true);
insert into auth.sessions(id,user_id) values('00000000-0000-4000-8000-000000000071','00000000-0000-4000-8000-000000000061'),('00000000-0000-4000-8000-000000000072','00000000-0000-4000-8000-000000000062');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000061',true);
select set_config('request.jwt.claims','{"is_anonymous":false,"aal":"aal1","session_id":"00000000-0000-4000-8000-000000000071"}',true);
do $test$ begin
 if exists(select 1 from studio.members) then raise exception 'AAL1 membership leak'; end if;
 begin insert into studio.requests(client_ref,package_id,brief) values('denied','business-website','Synthetic denied request');raise exception 'AAL1 mutation leak';exception when insufficient_privilege then null;end;
end $test$;
select set_config('request.jwt.claims','{"is_anonymous":false,"aal":"aal2","session_id":"00000000-0000-4000-8000-000000000072"}',true);
do $test$ begin if exists(select 1 from studio.members) then raise exception 'Other account session accepted';end if;end $test$;
select set_config('request.jwt.claims','{"is_anonymous":false,"aal":"aal2","session_id":"00000000-0000-4000-8000-000000000071"}',true);
insert into studio.requests(client_ref,package_id,brief) values('valid','business-website','Synthetic authorized request');
do $test$ begin if (select count(*) from studio.requests)<>1 then raise exception 'Valid elevated session denied';end if;end $test$;
reset role;
update auth.users set raw_app_meta_data='{}' where id='00000000-0000-4000-8000-000000000061';
set local role authenticated;
do $test$ begin if exists(select 1 from studio.requests) then raise exception 'Revoked app metadata still authorized';end if;end $test$;
reset role;
update auth.users set raw_app_meta_data='{"studio_reseller":"active"}' where id='00000000-0000-4000-8000-000000000061';
delete from auth.sessions where id='00000000-0000-4000-8000-000000000071';
set local role authenticated;
do $test$ begin if exists(select 1 from studio.requests) then raise exception 'Revoked session still authorized';end if;end $test$;
rollback;
