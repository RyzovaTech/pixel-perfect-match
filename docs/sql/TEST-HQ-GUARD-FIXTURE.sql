-- Disposable stand-in for the HQ6 authorization contract. No real users.
create schema hq;
create schema hq_guard;
create table hq.members(slot smallint primary key check(slot in (1,2)),user_id uuid unique not null references auth.users(id));
create table auth.sessions(id uuid primary key,user_id uuid not null references auth.users(id),not_after timestamptz);
create function hq_guard.allowed() returns boolean
language sql stable security definer set search_path='' as $fixture$
 select auth.uid() is not null and coalesce(auth.jwt()->>'aal','')='aal2'
 and exists(select 1 from hq.members m where m.user_id=auth.uid())
 and exists(select 1 from auth.sessions s where s.id::text=auth.jwt()->>'session_id' and s.user_id=auth.uid() and (s.not_after is null or s.not_after>now()))
$fixture$;
revoke all on function hq_guard.allowed() from public,anon,authenticated,service_role;
