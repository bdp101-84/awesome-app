-- Non Negotiables: required days of the week.
-- Run this in Supabase after supabase-verified.sql: SQL Editor -> New query -> paste all of it -> Run.
-- Safe to run more than once.
--
-- Rules (the app follows the same ones):
--   * Each person picks the days their non-negotiables are required (Mon-Fri by default, at least 3 days).
--     It repeats every week until they change it. Other days are optional: skipping one never breaks
--     a streak, and finishing all 8 still counts.
--   * A change to the week starts tomorrow, so nobody can switch off today after missing it.
--     The very first week starts the day it is set.
--   * Days off and travel use freeze days, as before.
--   * Days before someone's first week was saved count as "every day required", as before.

-- ------------------------------------------------------------------ required days
create or replace function public.nn_distinct_days(p smallint[]) returns int language sql immutable
as $$ select count(distinct x)::int from unnest(p) x $$;

create table if not exists public.nn_week_plan (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  from_day date not null,
  days smallint[] not null,
  created_at timestamptz not null default now(),
  primary key (user_id, from_day),
  -- 0 = Sunday ... 6 = Saturday, at least 3 different days
  constraint nn_week_days_valid check (
    days <@ array[0, 1, 2, 3, 4, 5, 6]::smallint[]
    and public.nn_distinct_days(days) >= 3
  )
);
alter table public.nn_week_plan enable row level security;

-- The first plan may start today; every later one starts tomorrow or after.
create or replace function public.nn_week_change_ok(p_from date) returns boolean
language sql stable security definer set search_path = public
as $$
  select p_from <= nn_day_max() + 400 and (
    p_from >= nn_day_max()
    or (p_from >= nn_day_min() and not exists (
      select 1 from nn_week_plan w where w.user_id = auth.uid() and w.from_day <> p_from))
  )
$$;
revoke all on function public.nn_week_change_ok(date) from public, anon;
grant execute on function public.nn_week_change_ok(date) to authenticated;

drop policy if exists "week: read own" on public.nn_week_plan;
create policy "week: read own" on public.nn_week_plan
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "week: add own" on public.nn_week_plan;
create policy "week: add own" on public.nn_week_plan
  for insert to authenticated
  with check (auth.uid() = user_id and public.nn_week_change_ok(from_day));

drop policy if exists "week: change future" on public.nn_week_plan;
create policy "week: change future" on public.nn_week_plan
  for update to authenticated
  using (auth.uid() = user_id and public.nn_week_change_ok(from_day))
  with check (auth.uid() = user_id and public.nn_week_change_ok(from_day));

drop policy if exists "week: cancel future" on public.nn_week_plan;
create policy "week: cancel future" on public.nn_week_plan
  for delete to authenticated
  using (auth.uid() = user_id and from_day >= public.nn_day_max());

drop trigger if exists week_plan_stamp on public.nn_week_plan;
create trigger week_plan_stamp before insert or update on public.nn_week_plan
  for each row execute function public.nn_stamp_now();

-- ------------------------------------------------------------------ stats (same rules as the app)
-- +10 per non-negotiable, +50 and a streak bonus (5 per day, up to 150) for a perfect day,
-- +250 per badge. Frozen days and optional days keep a streak without adding to it,
-- unless all 8 are done. A day that could still be "today" somewhere does not break a streak yet.
create or replace function public.nn_stats(p_user uuid, p_season int)
returns table (streak int, best int, season_points int)
language plpgsql stable security definer set search_path = public
as $$
declare
  d date; s int := 0; b int := 0; pts int := 0; cnt int; p int; x int; req smallint[];
  tmin date := nn_day_min(); tmax date := nn_day_max(); start_d date;
  badges int[] := array[1, 7, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330, 365];
begin
  select min(q.day) into start_d from (
    select c.day from checkins c where c.user_id = p_user
    union all select f.day from freeze_days f where f.user_id = p_user
  ) q;
  if start_d is null or start_d > tmax then
    return query select 0, 0, 0; return;
  end if;
  for d in select g::date from generate_series(start_d, tmax, interval '1 day') g loop
    select count(*) into cnt from checkins c where c.user_id = p_user and c.day = d;
    p := cnt * 10;
    if cnt >= 8 then
      s := s + 1;
      p := p + 50 + least(150, 5 * (s - 1));
    else
      select w.days into req from nn_week_plan w
        where w.user_id = p_user and w.from_day <= d order by w.from_day desc limit 1;
      if d >= tmin
        or exists (select 1 from freeze_days f where f.user_id = p_user and f.day = d)
        or not (extract(dow from d)::smallint = any (coalesce(req, array[0, 1, 2, 3, 4, 5, 6]::smallint[]))) then
        null;
      else
        s := 0;
      end if;
    end if;
    if s > b then
      foreach x in array badges loop
        if x > b and x <= s then p := p + 250; end if;
      end loop;
      b := s;
    end if;
    if extract(year from d) = p_season then pts := pts + p; end if;
  end loop;
  return query select s, b, pts;
end $$;
revoke all on function public.nn_stats(uuid, int) from public, anon, authenticated;

grant select, insert, update, delete on public.nn_week_plan to authenticated;
