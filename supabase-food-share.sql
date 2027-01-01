-- Non Negotiables: the coach can see the food logs of clients the coach picks.
-- Run after supabase-nutrition.sql and supabase-coach-messages.sql. Paste into Supabase > SQL Editor > New query, then click Run.
-- Safe to run more than once.
--
-- * Food logs normally stay on the person's phone. Only for clients the coach turns on does the app copy each day's
--   foods here (last 30 days). The client is shown that their coach can see their log.
-- * Turning a client off deletes the copies.

create table if not exists public.nn_food_share (
  user_id uuid primary key references auth.users (id) on delete cascade,
  coach_id uuid not null references auth.users (id) on delete cascade,
  added_at timestamptz not null default now()
);
create table if not exists public.nn_food_logs (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  items jsonb not null default '[]',
  cal int not null default 0, p int not null default 0, c int not null default 0, f int not null default 0,
  goal_cal int, goal_p int,
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);
alter table public.nn_food_share enable row level security;
alter table public.nn_food_logs enable row level security;
revoke all on public.nn_food_share, public.nn_food_logs from anon, authenticated;

-- ------------------------------------------------------------------ client
create or replace function public.my_food_share()
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from nn_food_share where user_id = auth.uid()) $$;
revoke all on function public.my_food_share() from public, anon;
grant execute on function public.my_food_share() to authenticated;

-- One day's foods: [{name, portion, meal, cal, p, c, f}]. Ignored unless the coach turned sharing on for this person.
create or replace function public.sync_food_log(p_day date, p_items jsonb, p_goal_cal int, p_goal_p int)
returns void language plpgsql security definer set search_path = public
as $$
declare clean jsonb;
begin
  if not exists (select 1 from nn_food_share where user_id = auth.uid()) then return; end if;
  if p_day < current_date - 31 or p_day > current_date + 1 then return; end if;
  if jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) > 60 then raise exception 'Too many foods for one day.'; end if;
  select coalesce(jsonb_agg(jsonb_build_object(
           'name', left(coalesce(e ->> 'name', 'Food'), 60),
           'portion', left(coalesce(e ->> 'portion', ''), 60),
           'meal', left(coalesce(e ->> 'meal', ''), 20),
           'cal', least(greatest(coalesce((e ->> 'cal')::numeric, 0), 0), 9999)::int,
           'p', least(greatest(coalesce((e ->> 'p')::numeric, 0), 0), 999)::int,
           'c', least(greatest(coalesce((e ->> 'c')::numeric, 0), 0), 999)::int,
           'f', least(greatest(coalesce((e ->> 'f')::numeric, 0), 0), 999)::int)), '[]'::jsonb)
    into clean from jsonb_array_elements(p_items) e;
  insert into nn_food_logs (user_id, day, items, cal, p, c, f, goal_cal, goal_p, updated_at)
  select auth.uid(), p_day, clean,
         coalesce(sum((x ->> 'cal')::int), 0), coalesce(sum((x ->> 'p')::int), 0), coalesce(sum((x ->> 'c')::int), 0), coalesce(sum((x ->> 'f')::int), 0),
         nullif(least(greatest(coalesce(p_goal_cal, 0), 0), 20000), 0), nullif(least(greatest(coalesce(p_goal_p, 0), 0), 2000), 0), now()
  from jsonb_array_elements(clean) x
  on conflict (user_id, day) do update set items = excluded.items, cal = excluded.cal, p = excluded.p, c = excluded.c, f = excluded.f,
    goal_cal = excluded.goal_cal, goal_p = excluded.goal_p, updated_at = now();
  delete from nn_food_logs where user_id = auth.uid() and day < current_date - 31;
end $$;
revoke all on function public.sync_food_log(date, jsonb, int, int) from public, anon;
grant execute on function public.sync_food_log(date, jsonb, int, int) to authenticated;

-- ------------------------------------------------------------------ coach
create or replace function public.coach_food_people()
returns table (user_id uuid, display_name text, shared boolean, today_cal int, today_p int, goal_cal int, goal_p int, last_day date)
language sql stable security definer set search_path = public
as $$
  with people as (
    select l.user_id from streak_leaderboard l
    union select e.user_id from nn_entitlements e where e.product = 'member' and (e.active_until is null or e.active_until > now())
    union select s.user_id from nn_food_share s
  )
  select p.user_id, nn_display_name(p.user_id), exists (select 1 from nn_food_share s where s.user_id = p.user_id),
         t.cal, t.p, coalesce(t.goal_cal, lg.goal_cal), coalesce(t.goal_p, lg.goal_p), lg.day
  from people p
  join auth.users u on u.id = p.user_id
  left join lateral (select * from nn_food_logs x where x.user_id = p.user_id and x.day = current_date) t on true
  left join lateral (select * from nn_food_logs x where x.user_id = p.user_id order by x.day desc limit 1) lg on true
  where nn_is_coach(auth.uid()) and p.user_id <> auth.uid()
  order by 2
$$;
revoke all on function public.coach_food_people() from public, anon;
grant execute on function public.coach_food_people() to authenticated;

create or replace function public.coach_food_allow(p_user uuid, p_on boolean)
returns void language plpgsql security definer set search_path = public
as $$
begin
  if not nn_is_coach(auth.uid()) then raise exception 'Only coaches can do this.'; end if;
  if p_on then insert into nn_food_share (user_id, coach_id) values (p_user, auth.uid()) on conflict (user_id) do update set coach_id = auth.uid();
  else delete from nn_food_share where user_id = p_user; delete from nn_food_logs where user_id = p_user; end if;
end $$;
revoke all on function public.coach_food_allow(uuid, boolean) from public, anon;
grant execute on function public.coach_food_allow(uuid, boolean) to authenticated;

-- The last 30 days of one client's food log, newest first.
create or replace function public.coach_food_log(p_user uuid)
returns table (day date, items jsonb, cal int, p int, c int, f int, goal_cal int, goal_p int, updated_at timestamptz)
language sql stable security definer set search_path = public
as $$
  select l.day, l.items, l.cal, l.p, l.c, l.f, l.goal_cal, l.goal_p, l.updated_at
  from nn_food_logs l
  where nn_is_coach(auth.uid()) and l.user_id = p_user and exists (select 1 from nn_food_share s where s.user_id = p_user)
  order by l.day desc limit 31
$$;
revoke all on function public.coach_food_log(uuid) from public, anon;
grant execute on function public.coach_food_log(uuid) to authenticated;
