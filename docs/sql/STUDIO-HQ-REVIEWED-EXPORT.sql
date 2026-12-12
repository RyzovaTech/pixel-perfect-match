-- Reviewed export candidate, run ONLY by an authorized internal database operator
-- on qualified Studio data. Read-only. Never expose studio_ops to API roles.
-- Select a reviewed batch of receipt UUIDs in the operator's own SQL client;
-- this sample intentionally selects zero until the operator supplies real reviewed IDs.
begin read only;
with reviewed_receipts(id) as (select null::uuid where false),
 selected as (
  select e.source_id,e.amount_cents,to_char(e.occurred_at at time zone 'UTC','YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') as occurred_at,e.event_type,e.order_id
  from studio_ops.hq_receipt_events e
  where split_part(e.source_id,':',3)::uuid in(select id from reviewed_receipts)
 )
select coalesce(jsonb_agg(to_jsonb(selected) order by occurred_at,source_id),'[]'::jsonb) as reviewed_export
from selected;
rollback;
