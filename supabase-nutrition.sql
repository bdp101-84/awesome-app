-- Non Negotiables: Nutrition tracker add-on ($9.99/month). Run after supabase-stripe.sql and supabase-programs.sql.
-- Paste all of this into Supabase > SQL Editor > New query, then click Run. Safe to run more than once.
--
-- * New product "nutrition": the food tracker (snap a photo, AI estimates calories and macros) and
--   calorie / protein goals. Meal plans and the full bundle include it too. Coaches always have it.
-- * Food photos are read by the server and never stored. Each member can read up to 25 photos a day.

-- The product list gets "nutrition".
alter table public.nn_entitlements drop constraint if exists nn_entitlements_product_check;
alter table public.nn_entitlements add constraint nn_entitlements_product_check
  check (product in ('member', 'coach-weekly', 'consult-monthly', 'programs', 'meals', 'bundle', 'nutrition')) not valid;

-- Promo codes can be for nutrition and meal plans too.
alter table public.nn_promo_codes drop constraint if exists nn_promo_codes_product_check;
alter table public.nn_promo_codes add constraint nn_promo_codes_product_check
  check (product in ('member', 'coach-weekly', 'consult-monthly', 'programs', 'bundle', 'nutrition', 'meals')) not valid;

-- Does someone have the nutrition tracker?
create or replace function public.nn_has_nutrition(p_uid uuid)
returns boolean language sql stable security definer set search_path = public
as $$
  select nn_is_coach(p_uid) or exists (
    select 1 from nn_entitlements e
    where e.user_id = p_uid and e.product in ('nutrition', 'meals', 'bundle')
      and (e.active_until is null or e.active_until > now()))
$$;
revoke all on function public.nn_has_nutrition(uuid) from public, anon, authenticated;
grant execute on function public.nn_has_nutrition(uuid) to service_role;

create or replace function public.my_nutrition_access()
returns boolean language sql stable security definer set search_path = public
as $$ select nn_has_nutrition(auth.uid()) $$;
revoke all on function public.my_nutrition_access() from public, anon;
grant execute on function public.my_nutrition_access() to authenticated;

-- Daily photo limit, counted by the server only.
create table if not exists public.nn_food_photo_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  count int not null default 0,
  primary key (user_id, day)
);
alter table public.nn_food_photo_usage enable row level security;
revoke all on public.nn_food_photo_usage from anon, authenticated;

create or replace function public.consume_food_photo_quota(p_user_id uuid, p_daily_limit integer)
returns integer language plpgsql security definer set search_path = public
as $$
declare used integer;
begin
  insert into nn_food_photo_usage as u (user_id, day, count)
  values (p_user_id, (timezone('UTC', now()))::date, 1)
  on conflict (user_id, day) do update set count = u.count + 1
  where u.count < p_daily_limit
  returning count into used;
  if used is null then raise exception 'food_daily_limit_reached'; end if;
  return used;
end $$;
revoke all on function public.consume_food_photo_quota(uuid, integer) from public, anon, authenticated;
grant execute on function public.consume_food_photo_quota(uuid, integer) to service_role;

-- "Tell me when it's ready" from the phone apps can include the Nutrition tracker.
-- Skipped if that table was never set up.
do $$ begin
  if to_regclass('public.nn_interest') is not null then
    alter table public.nn_interest drop constraint if exists nn_interest_addon_check;
    alter table public.nn_interest add constraint nn_interest_addon_check
      check (addon in ('coach-weekly', 'consult-monthly', 'programs', 'meals', 'bundle', 'nutrition')) not valid;
  end if;
end $$;
