-- Candidate ONLY. Apply to a disposable Supabase stack after the delivery SQL.
-- No bucket or policy exists in production as a result of this file.
begin;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('studio-source-private','studio-source-private',false,52428800,array['application/zip']);
-- Restrictive policy prevents unrelated permissive policies from granting access
-- to this bucket. For all other buckets the predicate is true.
create policy studio_source_read_boundary on storage.objects as restrictive for select to authenticated
 using(bucket_id<>'studio-source-private' or
 (coalesce((select auth.jwt()->>'aal'),'')='aal2' and exists(
 select 1 from studio.source_artifacts a where a.object_name=storage.objects.name and a.seller_id=(select auth.uid())
 )));
create policy studio_source_no_anon_read on storage.objects as restrictive for select to anon using(bucket_id<>'studio-source-private');
create policy studio_source_download on storage.objects for select to authenticated
 using(bucket_id='studio-source-private' and exists(
 select 1 from studio.source_artifacts a where a.object_name=storage.objects.name and a.seller_id=(select auth.uid())
 ));
create policy studio_source_no_client_insert on storage.objects as restrictive for insert to anon,authenticated
 with check(bucket_id<>'studio-source-private');
create policy studio_source_no_client_update on storage.objects as restrictive for update to anon,authenticated
 using(bucket_id<>'studio-source-private') with check(bucket_id<>'studio-source-private');
create policy studio_source_no_client_delete on storage.objects as restrictive for delete to anon,authenticated
 using(bucket_id<>'studio-source-private');
commit;
