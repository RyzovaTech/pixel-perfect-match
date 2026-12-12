-- ST2.8A candidate, requires the existing HQ guard and Studio candidates.
-- No shared Auth settings or existing tables modified. Private helper checks
-- current membership and session for every seller RLS decision.
begin;
create schema studio_auth_guard;
revoke all on schema studio_auth_guard from public,anon,authenticated,service_role;
grant usage on schema studio_auth_guard to authenticated;
create function studio_auth_guard.seller_allowed() returns boolean
language sql stable security definer set search_path='' as $studio$
 select auth.uid() is not null
 and coalesce(auth.jwt()->>'aal','')='aal2'
 and coalesce(auth.jwt()->>'is_anonymous','true')='false'
 and exists(select 1 from studio.members m where m.user_id=auth.uid() and m.active)
 and exists(select 1 from auth.users u where u.id=auth.uid() and u.email_confirmed_at is not null and u.raw_app_meta_data->>'studio_reseller'='active')
 and exists(select 1 from auth.sessions s where s.id::text=auth.jwt()->>'session_id' and s.user_id=auth.uid() and (s.not_after is null or s.not_after>now()))
 and not exists(select 1 from hq.members h where h.user_id=auth.uid())
 and not exists(select 1 from studio_ops.operators o where o.user_id=auth.uid() and o.active)
$studio$;
revoke all on function studio_auth_guard.seller_allowed() from public,anon,authenticated,service_role;
grant execute on function studio_auth_guard.seller_allowed() to authenticated;
alter policy member_self on studio.members using(user_id=(select auth.uid()) and (select studio_auth_guard.seller_allowed()));
-- All seller data policies depend on member_self; additionally require the same
-- guard directly for preview, acceptance and artifact policies via member/order RLS.
-- HQ reader must be a current HQ member with active MFA session, not just an enrolled reader.
create function studio_auth_guard.reader_allowed() returns boolean
language sql stable security definer set search_path='' as $studio$
 select auth.uid() is not null and coalesce(auth.jwt()->>'is_anonymous','true')='false'
 and hq_guard.allowed()
 and exists(select 1 from studio.hq_receipt_readers r where r.user_id=auth.uid() and r.active)
 and not exists(select 1 from studio.members m where m.user_id=auth.uid() and m.active)
$studio$;
revoke all on function studio_auth_guard.reader_allowed() from public,anon,authenticated,service_role;
grant execute on function studio_auth_guard.reader_allowed() to authenticated;
alter policy hq_reader_self on studio.hq_receipt_readers using(user_id=(select auth.uid()) and (select studio_auth_guard.reader_allowed()));
commit;
