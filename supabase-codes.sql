-- Non Negotiables: free membership codes (for testers, friends, giveaways). Run after supabase-membership.sql.
-- Paste all of this into Supabase > SQL Editor > New snippet, then click Run. Safe to run more than once.
-- A free code skips Stripe: no card. It gives membership for free_days days (empty = no end), to at most max_uses people.

-- The payment server (stripe Edge Function) needs these tables.
grant select, insert, update, delete on public.nn_entitlements to service_role;
grant select, insert, update, delete on public.nn_stripe_customers to service_role;
grant select on public.nn_promo_codes to service_role;

alter table public.nn_promo_codes drop constraint if exists nn_promo_codes_product_check;
alter table public.nn_promo_codes add constraint nn_promo_codes_product_check check (product in ('member', 'programs', 'bundle'));
alter table public.nn_promo_codes add column if not exists free_days int check (free_days > 0);
alter table public.nn_promo_codes add column if not exists max_uses int check (max_uses > 0);

create table if not exists public.nn_promo_redemptions (
  code text not null references public.nn_promo_codes (code) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  redeemed_at timestamptz not null default now(),
  primary key (code, user_id)
);
alter table public.nn_promo_redemptions enable row level security;
revoke all on public.nn_promo_redemptions from anon, authenticated;

-- The signed-in app sends a code; this checks it and gives membership. Nobody can read the list of codes.
create or replace function public.redeem_free_code(p_code text)
returns json language plpgsql security definer set search_path = public
as $$
declare c public.nn_promo_codes; me uuid := auth.uid(); used int; until timestamptz;
begin
  if me is null then return json_build_object('ok', false, 'error', 'Sign in first.'); end if;
  select * into c from nn_promo_codes
    where code = upper(trim(coalesce(p_code, ''))) and active and product = 'member' and price_cents = 0
    for update;
  if not found then return json_build_object('ok', false, 'error', 'That code isn''t valid.'); end if;
  if exists (select 1 from nn_promo_redemptions where code = c.code and user_id = me) then
    return json_build_object('ok', false, 'error', 'You already used this code.'); end if;
  if exists (select 1 from nn_entitlements where user_id = me and product = 'member'
             and (active_until is null or active_until > now())) then
    return json_build_object('ok', false, 'error', 'You already have a membership.'); end if;
  select count(*) into used from nn_promo_redemptions where code = c.code;
  if c.max_uses is not null and used >= c.max_uses then
    return json_build_object('ok', false, 'error', 'This code has been used up.'); end if;
  until := case when c.free_days is null then null else now() + make_interval(days => c.free_days) end;
  insert into nn_promo_redemptions (code, user_id) values (c.code, me);
  insert into nn_entitlements (user_id, product, active_until, note, stripe_subscription_id)
    values (me, 'member', until, 'free code ' || c.code, null)
    on conflict (user_id, product) do update
      set active_until = excluded.active_until, note = excluded.note, stripe_subscription_id = null;
  return json_build_object('ok', true, 'days', c.free_days);
end $$;
revoke all on function public.redeem_free_code(text) from public, anon;
grant execute on function public.redeem_free_code(text) to authenticated;

-- Your tester code: 30 days free, up to 25 people. Change the numbers and run again any time.
insert into public.nn_promo_codes (code, product, price_cents, free_days, max_uses, note)
values ('TESTRUN', 'member', 0, 30, 25, 'Testers: 30 days free, no card')
on conflict (code) do update set product = excluded.product, price_cents = 0,
  free_days = excluded.free_days, max_uses = excluded.max_uses, active = true;

-- Turn a code off:   update public.nn_promo_codes set active = false where code = 'TESTRUN';
-- See who used it:   select u.email, r.redeemed_at from public.nn_promo_redemptions r join auth.users u on u.id = r.user_id where r.code = 'TESTRUN';
