-- Non Negotiables: Stripe payments. Run after supabase-train.sql and supabase-programs.sql.
-- Paste all of this into Supabase > SQL Editor > New snippet, then click Run. Safe to run more than once.
-- Only the server (the "stripe" Edge Function) writes here. Members can read their own access, nothing else.

-- Every paid product can now be unlocked, not just Train.
alter table public.nn_entitlements drop constraint if exists nn_entitlements_product_check;
alter table public.nn_entitlements add constraint nn_entitlements_product_check
  check (product in ('member', 'coach-weekly', 'consult-monthly', 'programs', 'meals', 'bundle'));
alter table public.nn_entitlements add column if not exists stripe_subscription_id text;

-- Which Stripe customer belongs to which account. Private: no one but the server can read it.
create table if not exists public.nn_stripe_customers (
  user_id uuid primary key references auth.users (id) on delete cascade,
  customer_id text not null unique,
  created_at timestamptz not null default now()
);
alter table public.nn_stripe_customers enable row level security;
revoke all on public.nn_stripe_customers from anon, authenticated;

-- What this account has paid for (product names only), for the app's buttons.
create or replace function public.my_entitlements()
returns table (product text, active_until timestamptz, from_stripe boolean)
language sql stable security definer set search_path = public
as $$
  select e.product, e.active_until, e.stripe_subscription_id is not null
  from nn_entitlements e
  where e.user_id = auth.uid() and (e.active_until is null or e.active_until > now())
$$;
revoke all on function public.my_entitlements() from public, anon;
grant execute on function public.my_entitlements() to authenticated;

-- For you (the coach): who is paying for what. Run this line any time:
--   select u.email, e.product, e.active_until, e.note from nn_entitlements e join auth.users u on u.id = e.user_id order by e.created_at desc;

-- The payment server (stripe Edge Function) needs these tables.
grant select, insert, update, delete on public.nn_entitlements to service_role;
grant select, insert, update, delete on public.nn_stripe_customers to service_role;
grant select on public.nn_promo_codes to service_role;
