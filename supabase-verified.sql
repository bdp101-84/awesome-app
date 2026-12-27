-- Non Negotiables: verified streaks, points, freezes and rewards.
-- Run this once in Supabase: SQL Editor -> New query -> paste all of it -> Run.
-- Safe to run more than once. Includes everything from supabase-rewards.sql.
--
-- How it stops cheating:
--   * Check-ins are stored on the server, and only for a day that is "today"
--     somewhere on Earth right now, so nobody can fill in past days.
--   * Streaks and points are counted by the server from those check-ins.
--     The leaderboard shows only the server's numbers.
--   * Freeze days are capped at 30 per calendar year by the server.
--   * Reward claims are checked against the server's best streak.

-- ------------------------------------------------------------------ helpers
-- The earliest and latest calendar date anywhere on Earth right now (UTC-12 and UTC+14).
create or replace function public.nn_day_min() returns date language sql stable
as $$ select (now() at time zone 'Etc/GMT+12')::date $$;
create or replace function public.nn_day_max() returns date language sql stable
as $$ select (now() at time zone 'Etc/GMT-14')::date $$;

-- ------------------------------------------------------------------ check-ins
create table if not exists public.checkins (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day date not null,
  habit_id text not null check (habit_id in (
    'required-wake-up-early', 'required-drink-water', 'required-read', 'required-stretch',
    'required-be-active', 'required-positive-thing', 'required-meditate', 'required-reflect')),
  created_at timestamptz not null default now(),
  primary key (user_id, day, habit_id)
);
alter table public.checkins enable row level security;

drop policy if exists "checkins: read own" on public.checkins;
create policy "checkins: read own" on public.checkins
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "checkins: add today" on public.checkins;
create policy "checkins: add today" on public.checkins
  for insert to authenticated
  with check (auth.uid() = user_id and day between public.nn_day_min() and public.nn_day_max());

drop policy if exists "checkins: remove today" on public.checkins;
create policy "checkins: remove today" on public.checkins
  for delete to authenticated
  using (auth.uid() = user_id and day between public.nn_day_min() and public.nn_day_max());

-- The server sets the time, not the phone.
create or replace function public.nn_stamp_now() returns trigger language plpgsql
as $$ begin new.created_at := now(); return new; end $$;
drop trigger if exists checkins_stamp on public.checkins;
create trigger checkins_stamp before insert on public.checkins
  for each row execute function public.nn_stamp_now();

-- ------------------------------------------------------------------ freeze days
create table if not exists public.freeze_days (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  day date not null,
  kind text not null default 'planned' check (kind in ('planned', 'auto')),
  created_at timestamptz not null default now(),
  primary key (user_id, day)
);
alter table public.freeze_days enable row level security;

drop policy if exists "freezes: read own" on public.freeze_days;
create policy "freezes: read own" on public.freeze_days
  for select to authenticated using (auth.uid() = user_id);

-- Planned days must be today or later. Automatic freezes may cover the recent past (up to 31 days back).
drop policy if exists "freezes: add own" on public.freeze_days;
create policy "freezes: add own" on public.freeze_days
  for insert to authenticated
  with check (
    auth.uid() = user_id
    and day <= public.nn_day_max() + 400
    and (
      (kind = 'planned' and day >= public.nn_day_min())
      or (kind = 'auto' and day >= public.nn_day_min() - 31 and day < public.nn_day_max())
    )
  );

drop policy if exists "freezes: cancel future" on public.freeze_days;
create policy "freezes: cancel future" on public.freeze_days
  for delete to authenticated
  using (auth.uid() = user_id and day > public.nn_day_max());

create or replace function public.nn_freeze_limit() returns trigger language plpgsql
as $$
begin
  new.created_at := now();
  if (select count(*) from public.freeze_days f
      where f.user_id = new.user_id and extract(year from f.day) = extract(year from new.day)) >= 30 then
    raise exception 'All 30 freeze days for % are used.', extract(year from new.day);
  end if;
  return new;
end $$;
drop trigger if exists freeze_days_limit on public.freeze_days;
create trigger freeze_days_limit before insert on public.freeze_days
  for each row execute function public.nn_freeze_limit();

-- ------------------------------------------------------------------ stats (same rules as the app)
-- +10 per non-negotiable, +50 and a streak bonus (5 per day, up to 150) for a perfect day,
-- +250 per badge (1, 7, 30, 60 ... 330, 365 days). Frozen days keep a streak without adding to it.
-- A day that could still be "today" somewhere does not break a streak yet.
create or replace function public.nn_stats(p_user uuid, p_season int)
returns table (streak int, best int, season_points int)
language plpgsql stable security definer set search_path = public
as $$
declare
  d date; s int := 0; b int := 0; pts int := 0; cnt int; p int; x int;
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
    elsif exists (select 1 from freeze_days f where f.user_id = p_user and f.day = d) or d >= tmin then
      null;
    else
      s := 0;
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

-- Your own verified numbers.
create or replace function public.my_stats(p_season int)
returns table (streak int, best int, season_points int)
language sql stable security definer set search_path = public
as $$ select * from nn_stats(auth.uid(), p_season) $$;
revoke all on function public.my_stats(int) from public, anon;
grant execute on function public.my_stats(int) to authenticated;

-- ------------------------------------------------------------------ leaderboard
-- Uses only the display name from streak_leaderboard; the numbers come from the server.
create or replace function public.get_leaderboard(p_season int)
returns table (user_id uuid, display_name text, streak_days int, points int)
language sql stable security definer set search_path = public
as $$
  select l.user_id, l.display_name, st.streak, st.season_points
  from streak_leaderboard l cross join lateral nn_stats(l.user_id, p_season) st
  order by st.season_points desc, l.display_name
  limit 100
$$;
revoke all on function public.get_leaderboard(int) from public, anon;
grant execute on function public.get_leaderboard(int) to authenticated;

-- Old columns from supabase-rewards.sql, kept so older versions of the app don't break.
alter table public.streak_leaderboard add column if not exists points integer not null default 0 check (points >= 0);
alter table public.streak_leaderboard add column if not exists season integer;

-- ------------------------------------------------------------------ reward claims
create table if not exists public.reward_claims (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  reward text not null check (reward in ('shoutout', 'sticker', 'tshirt')),
  streak_days integer not null check (streak_days >= 0),
  status text not null default 'pending' check (status in ('pending', 'approved', 'sent', 'rejected')),
  created_at timestamptz not null default now(),
  unique (user_id, reward)
);
alter table public.reward_claims enable row level security;

drop policy if exists "claims: insert own" on public.reward_claims;
create policy "claims: insert own" on public.reward_claims
  for insert to authenticated
  with check (auth.uid() = user_id and status = 'pending');

drop policy if exists "claims: read own" on public.reward_claims;
create policy "claims: read own" on public.reward_claims
  for select to authenticated using (auth.uid() = user_id);

-- A claim is accepted only if the server's best streak reaches the reward.
create or replace function public.nn_check_claim() returns trigger
language plpgsql security definer set search_path = public
as $$
declare need int; got int;
begin
  need := case new.reward when 'shoutout' then 30 when 'sticker' then 90 when 'tshirt' then 180 end;
  select st.best into got from nn_stats(new.user_id, extract(year from now())::int) st;
  if coalesce(got, 0) < need then
    raise exception 'Verified streak is % days; this reward needs %.', coalesce(got, 0), need;
  end if;
  new.streak_days := got;
  new.status := 'pending';
  new.created_at := now();
  return new;
end $$;
drop trigger if exists reward_claims_check on public.reward_claims;
create trigger reward_claims_check before insert on public.reward_claims
  for each row execute function public.nn_check_claim();

grant select, insert, delete on public.checkins to authenticated;
grant select, insert, delete on public.freeze_days to authenticated;
grant select, insert on public.reward_claims to authenticated;
