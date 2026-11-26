-- Studio orders are server-only. Existing E-Pen tables are untouched.
create table if not exists public.studio_orders (
  id uuid primary key default gen_random_uuid(),
  submission_key text not null unique,
  brief_type text not null check (brief_type in ('project','problem')),
  customer_name text not null,
  customer_email text not null,
  selected_offer text not null default '',
  brief jsonb not null,
  customer_token_hash text not null,
  status text not null default 'pending_review'
    check (status in ('pending_review','quoted','deposit_pending','deposit_paid','building','preview_ready','final_pending','paid','delivered','needs_review','canceled')),
  quote_total_cents bigint check (quote_total_cents > 0),
  deposit_cents bigint generated always as ((quote_total_cents + 1) / 2) stored,
  quote_currency text not null default 'LKR' check (quote_currency in ('LKR','USD')),
  quote_description text,
  quote_expires_at timestamptz,
  quoted_at timestamptz,
  deposit_paid_at timestamptz,
  payhere_payment_id text unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists studio_orders_email_idx on public.studio_orders(customer_email);
create index if not exists studio_orders_status_idx on public.studio_orders(status);
create table if not exists public.studio_payment_events (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.studio_orders(id) on delete cascade,
  gateway text not null check (gateway in ('payhere')),
  payment_id text,
  event_status text not null,
  amount_cents bigint not null check (amount_cents > 0),
  currency text not null,
  received_at timestamptz not null default now(),
  unique (gateway, payment_id, event_status)
);
create index if not exists studio_payments_order_idx on public.studio_payment_events(order_id);
alter table public.studio_orders enable row level security;
alter table public.studio_payment_events enable row level security;
revoke all on public.studio_orders from anon, authenticated;
revoke all on public.studio_payment_events from anon, authenticated;
revoke all on sequence public.studio_payment_events_id_seq from anon, authenticated;
grant select, insert, update on public.studio_orders to service_role;
grant select, insert on public.studio_payment_events to service_role;
grant usage, select on sequence public.studio_payment_events_id_seq to service_role;
-- No anon/authenticated access policies: all operations must use a server-only key.
