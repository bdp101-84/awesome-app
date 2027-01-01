-- Non Negotiables: Nutrition programming ($100/month add-on, product "meals"; the full bundle includes it).
-- Run after supabase-nutrition.sql and supabase-coach-habits.sql.
-- Paste all of this into Supabase > SQL Editor > New query, then click Run. Safe to run more than once.
--
-- * Coaches keep meal-plan templates and send each client a weekly plan with calorie and protein targets.
-- * Clients see the plan on Today, tap "Ate it", and send a weekly nutrition check-in.
-- * Each client's daily totals go to the server so their coach can see how the week went.

create or replace function public.nn_has_meals(p_uid uuid)
returns boolean language sql stable security definer set search_path = public
as $$
  select exists (select 1 from nn_entitlements e
    where e.user_id = p_uid and e.product in ('meals', 'bundle')
      and (e.active_until is null or e.active_until > now()))
$$;
revoke all on function public.nn_has_meals(uuid) from public, anon, authenticated;

-- ------------------------------------------------------------------ coach templates
create table if not exists public.nn_meal_templates (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 60),
  mode text not null default 'lose' check (mode in ('lose', 'maintain', 'gain')),
  cal int not null check (cal between 800 and 6000),
  protein int not null check (protein between 0 and 400),
  plan jsonb not null check (jsonb_typeof(plan) = 'object' and octet_length(plan::text) < 100000),
  updated_at timestamptz not null default now()
);
alter table public.nn_meal_templates enable row level security;
revoke all on public.nn_meal_templates from anon;
grant select, insert, update, delete on public.nn_meal_templates to authenticated;
drop policy if exists "meal templates: coach" on public.nn_meal_templates;
create policy "meal templates: coach" on public.nn_meal_templates for all to authenticated
  using (coach_id = auth.uid() and nn_is_coach(auth.uid()))
  with check (coach_id = auth.uid() and nn_is_coach(auth.uid()));

-- ------------------------------------------------------------------ each client's plan
create table if not exists public.nn_client_nutrition (
  user_id uuid primary key references auth.users (id) on delete cascade,
  coach_id uuid not null references auth.users (id) on delete cascade,
  plan_name text not null check (char_length(plan_name) <= 60),
  mode text not null check (mode in ('lose', 'maintain', 'gain')),
  cal int not null check (cal between 800 and 6000),
  protein int not null check (protein between 0 and 400),
  plan jsonb not null check (jsonb_typeof(plan) = 'object' and octet_length(plan::text) < 100000),
  note text check (char_length(note) <= 500),
  updated_at timestamptz not null default now()
);
alter table public.nn_client_nutrition enable row level security;
revoke all on public.nn_client_nutrition from anon, authenticated;

-- Daily totals a client sends, so the coach can see the week.
create table if not exists public.nn_nutrition_days (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  cal int not null default 0, p int not null default 0, c int not null default 0, f int not null default 0,
  planned int not null default 0,   -- planned meals marked "Ate it"
  logged int not null default 0,    -- foods logged in all
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);
alter table public.nn_nutrition_days enable row level security;
revoke all on public.nn_nutrition_days from anon, authenticated;

create table if not exists public.nn_nutrition_checkins (
  user_id uuid not null references auth.users (id) on delete cascade,
  week date not null,               -- the Monday of the week
  weight numeric(6, 1) check (weight is null or weight between 20 and 1000),
  unit text check (unit in ('lb', 'kg')),
  energy int check (energy between 1 and 5),
  hunger int check (hunger between 1 and 5),
  days_on_plan int check (days_on_plan between 0 and 7),
  note text check (char_length(note) <= 500),
  created_at timestamptz not null default now(),
  primary key (user_id, week)
);
alter table public.nn_nutrition_checkins enable row level security;
revoke all on public.nn_nutrition_checkins from anon, authenticated;

-- ------------------------------------------------------------------ client side
create or replace function public.my_nutrition_plan()
returns json language sql stable security definer set search_path = public
as $$
  select case when nn_has_meals(auth.uid()) or nn_is_coach(auth.uid()) then
    (select json_build_object('has', true, 'plan_name', n.plan_name, 'mode', n.mode, 'cal', n.cal, 'protein', n.protein,
                              'plan', n.plan, 'note', n.note, 'updated_at', n.updated_at,
                              'checked_in', exists (select 1 from nn_nutrition_checkins k where k.user_id = auth.uid()
                                                    and k.week = date_trunc('week', current_date)::date))
     from (select 1) x left join nn_client_nutrition n on n.user_id = auth.uid())
  else json_build_object('has', false) end
$$;
revoke all on function public.my_nutrition_plan() from public, anon;
grant execute on function public.my_nutrition_plan() to authenticated;

create or replace function public.sync_nutrition_day(p_day date, p_cal int, p_p int, p_c int, p_f int, p_planned int, p_logged int)
returns void language plpgsql security definer set search_path = public
as $$
begin
  if not (nn_has_meals(auth.uid()) or nn_is_coach(auth.uid())) then return; end if;
  if p_day < current_date - 8 or p_day > current_date + 1 then return; end if;
  insert into nn_nutrition_days (user_id, day, cal, p, c, f, planned, logged, updated_at)
  values (auth.uid(), p_day, least(greatest(p_cal, 0), 20000), least(greatest(p_p, 0), 2000), least(greatest(p_c, 0), 3000),
          least(greatest(p_f, 0), 2000), least(greatest(p_planned, 0), 20), least(greatest(p_logged, 0), 100), now())
  on conflict (user_id, day) do update set cal = excluded.cal, p = excluded.p, c = excluded.c, f = excluded.f,
    planned = excluded.planned, logged = excluded.logged, updated_at = now();
end $$;
revoke all on function public.sync_nutrition_day(date, int, int, int, int, int, int) from public, anon;
grant execute on function public.sync_nutrition_day(date, int, int, int, int, int, int) to authenticated;

create or replace function public.submit_nutrition_checkin(p_weight numeric, p_unit text, p_energy int, p_hunger int, p_days int, p_note text)
returns void language plpgsql security definer set search_path = public
as $$
begin
  if not (nn_has_meals(auth.uid()) or nn_is_coach(auth.uid())) then raise exception 'Weekly nutrition check-ins come with Nutrition programming.'; end if;
  insert into nn_nutrition_checkins (user_id, week, weight, unit, energy, hunger, days_on_plan, note)
  values (auth.uid(), date_trunc('week', current_date)::date, p_weight, nullif(p_unit, ''), p_energy, p_hunger, p_days,
          nullif(btrim(coalesce(p_note, '')), ''))
  on conflict (user_id, week) do update set weight = excluded.weight, unit = excluded.unit, energy = excluded.energy,
    hunger = excluded.hunger, days_on_plan = excluded.days_on_plan, note = excluded.note, created_at = now();
end $$;
revoke all on function public.submit_nutrition_checkin(numeric, text, int, int, int, text) from public, anon;
grant execute on function public.submit_nutrition_checkin(numeric, text, int, int, int, text) to authenticated;

-- ------------------------------------------------------------------ coach side
-- Everyone with Nutrition programming (plus anyone who already has a plan), with how their last 7 days went.
create or replace function public.coach_meal_clients()
returns table (user_id uuid, display_name text, plan_name text, cal int, protein int, updated_at timestamptz,
               days_logged int, avg_cal int, avg_protein int, planned_meals int,
               last_week date, last_weight numeric, last_unit text, last_energy int, last_hunger int, last_days int, last_note text)
language sql stable security definer set search_path = public
as $$
  with people as (
    select e.user_id from nn_entitlements e
    where e.product in ('meals', 'bundle') and (e.active_until is null or e.active_until > now())
    union select n.user_id from nn_client_nutrition n where n.coach_id = auth.uid()
  )
  select p.user_id,
         coalesce(nullif(btrim(l.display_name), ''), nullif(btrim(u.raw_user_meta_data ->> 'display_name'), ''), 'Member ' || left(p.user_id::text, 4)),
         n.plan_name, n.cal, n.protein, n.updated_at,
         (select count(*) from nn_nutrition_days d where d.user_id = p.user_id and d.day > current_date - 7 and d.logged > 0)::int,
         (select round(avg(d.cal)) from nn_nutrition_days d where d.user_id = p.user_id and d.day > current_date - 7 and d.logged > 0)::int,
         (select round(avg(d.p)) from nn_nutrition_days d where d.user_id = p.user_id and d.day > current_date - 7 and d.logged > 0)::int,
         (select coalesce(sum(d.planned), 0) from nn_nutrition_days d where d.user_id = p.user_id and d.day > current_date - 7)::int,
         k.week, k.weight, k.unit, k.energy, k.hunger, k.days_on_plan, k.note
  from people p
  join auth.users u on u.id = p.user_id
  left join streak_leaderboard l on l.user_id = p.user_id
  left join nn_client_nutrition n on n.user_id = p.user_id
  left join lateral (select * from nn_nutrition_checkins c where c.user_id = p.user_id order by c.week desc limit 1) k on true
  where nn_is_coach(auth.uid())
  order by 2
$$;
revoke all on function public.coach_meal_clients() from public, anon;
grant execute on function public.coach_meal_clients() to authenticated;

create or replace function public.coach_client_plan(p_user uuid)
returns json language sql stable security definer set search_path = public
as $$
  select case when nn_is_coach(auth.uid()) then json_build_object(
    'plan', (select row_to_json(n) from nn_client_nutrition n where n.user_id = p_user),
    'checkins', (select coalesce(json_agg(row_to_json(c) order by c.week desc), '[]'::json)
                 from (select * from nn_nutrition_checkins c where c.user_id = p_user order by c.week desc limit 6) c),
    'days', (select coalesce(json_agg(row_to_json(d) order by d.day desc), '[]'::json)
             from (select * from nn_nutrition_days d where d.user_id = p_user and d.day > current_date - 14) d))
  end
$$;
revoke all on function public.coach_client_plan(uuid) from public, anon;
grant execute on function public.coach_client_plan(uuid) to authenticated;

create or replace function public.coach_set_client_plan(p_user uuid, p_plan_name text, p_mode text, p_cal int, p_protein int, p_plan jsonb, p_note text)
returns void language plpgsql security definer set search_path = public
as $$
begin
  if not nn_is_coach(auth.uid()) then raise exception 'Only coaches can send meal plans.'; end if;
  if not exists (select 1 from auth.users where id = p_user) then raise exception 'Member not found.'; end if;
  insert into nn_client_nutrition (user_id, coach_id, plan_name, mode, cal, protein, plan, note, updated_at)
  values (p_user, auth.uid(), left(btrim(p_plan_name), 60), p_mode, p_cal, p_protein, p_plan, nullif(btrim(coalesce(p_note, '')), ''), now())
  on conflict (user_id) do update set coach_id = auth.uid(), plan_name = excluded.plan_name, mode = excluded.mode, cal = excluded.cal,
    protein = excluded.protein, plan = excluded.plan, note = excluded.note, updated_at = now();
end $$;
revoke all on function public.coach_set_client_plan(uuid, text, text, int, int, jsonb, text) from public, anon;
grant execute on function public.coach_set_client_plan(uuid, text, text, int, int, jsonb, text) to authenticated;
