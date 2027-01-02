-- Non Negotiables: a monthly leaderboard of every member (fresh start on the 1st), plus all-time records.
-- Run after supabase-week.sql. Paste into Supabase > SQL Editor > New query, then click Run. Safe to run more than once.
--
-- * Every active member is on it automatically, shown by first name (or the nickname they set on the Ranks tab).
-- * The main board is this month's points. Monthly points count a streak only from the 1st of the month, so someone
--   who joins later can win a month. All-time points and the longest streak ever are kept as records.
-- * Numbers come from the server's verified check-ins.
-- * Anyone can hide themselves from it on the Ranks tab.

create table if not exists public.nn_board_hidden (
  user_id uuid primary key references auth.users (id) on delete cascade,
  hidden_at timestamptz not null default now()
);
alter table public.nn_board_hidden enable row level security;
revoke all on public.nn_board_hidden from anon, authenticated;

-- Same rules as nn_stats (supabase-week.sql), but points are counted for all time, plus this month's points.
drop function if exists public.nn_stats_all(uuid);
create or replace function public.nn_stats_all(p_user uuid)
returns table (streak int, best int, points int, month_points int)
language plpgsql stable security definer set search_path = public
as $$
declare
  d date; s int := 0; b int := 0; pts int := 0; cnt int; p int; x int; req smallint[];
  ms int := 0; mpts int := 0; m0 date := date_trunc('month', nn_day_max())::date;
  tmin date := nn_day_min(); tmax date := nn_day_max(); start_d date;
  badges int[] := array[1, 7, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330, 365];
begin
  select min(q.day) into start_d from (
    select c.day from checkins c where c.user_id = p_user
    union all select f.day from freeze_days f where f.user_id = p_user
  ) q;
  if start_d is null or start_d > tmax then
    return query select 0, 0, 0, 0; return;
  end if;
  for d in select g::date from generate_series(start_d, tmax, interval '1 day') g loop
    select count(*) into cnt from checkins c where c.user_id = p_user and c.day = d;
    p := cnt * 10;
    if cnt >= 8 then
      s := s + 1;
      p := p + 50 + least(150, 5 * (s - 1));
      if d >= m0 then ms := ms + 1; end if;
    else
      select w.days into req from nn_week_plan w
        where w.user_id = p_user and w.from_day <= d order by w.from_day desc limit 1;
      if d >= tmin
        or exists (select 1 from freeze_days f where f.user_id = p_user and f.day = d)
        or not (extract(dow from d)::smallint = any (coalesce(req, array[0, 1, 2, 3, 4, 5, 6]::smallint[]))) then
        null;
      else
        s := 0; ms := 0;
      end if;
    end if;
    if s > b then
      foreach x in array badges loop
        if x > b and x <= s then p := p + 250; end if;
      end loop;
      b := s;
    end if;
    pts := pts + p;
    -- This month: same points, but the streak bonus counts only days since the 1st, and no badge bonuses.
    if d >= m0 then mpts := mpts + cnt * 10 + case when cnt >= 8 then 50 + least(150, 5 * (ms - 1)) else 0 end; end if;
  end loop;
  return query select s, b, pts, mpts;
end $$;
revoke all on function public.nn_stats_all(uuid) from public, anon, authenticated;

-- First name only (coaches show their full name): the first word of the name they chose (Ranks tab) or signed up with. Never an email.
create or replace function public.nn_board_name(p_uid uuid)
returns text language sql stable security definer set search_path = public
as $$
  select coalesce(
    nullif(case when nn_is_coach(p_uid) then left(btrim(regexp_replace(n, '\s+', ' ', 'g')), 30)  -- coaches: full name
                else left(split_part(btrim(regexp_replace(n, '\s+', ' ', 'g')), ' ', 1), 20) end, ''),
    'Viking ' || upper(left(p_uid::text, 3)))
  from (select case when raw like '%@%' then null else raw end as n
        from (select coalesce((select nullif(btrim(display_name), '') from streak_leaderboard where user_id = p_uid),
                              (select nullif(btrim(raw_user_meta_data ->> 'display_name'), '') from auth.users where id = p_uid)) as raw) r) q
$$;
revoke all on function public.nn_board_name(uuid) from public, anon, authenticated;

drop function if exists public.get_alltime_board();
create or replace function public.get_alltime_board()
returns table (user_id uuid, display_name text, points int, streak_days int, best int, month_points int)
language sql stable security definer set search_path = public
as $$
  with members as (
    select distinct e.user_id from nn_entitlements e
    where e.product = 'member' and (e.active_until is null or e.active_until > now())
    union
    select c.user_id from nn_coaches c  -- coaches are members without paying, so they show up too
  )
  select m.user_id, nn_board_name(m.user_id), st.points, st.streak, st.best, st.month_points
  from members m
  join auth.users u on u.id = m.user_id
  cross join lateral nn_stats_all(m.user_id) st
  where not exists (select 1 from nn_board_hidden h where h.user_id = m.user_id)
  order by st.month_points desc, st.points desc, 2
  limit 200
$$;
revoke all on function public.get_alltime_board() from public, anon;
grant execute on function public.get_alltime_board() to authenticated;

create or replace function public.my_board_hidden()
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from nn_board_hidden where user_id = auth.uid()) $$;
revoke all on function public.my_board_hidden() from public, anon;
grant execute on function public.my_board_hidden() to authenticated;

create or replace function public.set_board_hidden(p_hidden boolean)
returns void language plpgsql security definer set search_path = public
as $$
begin
  if p_hidden then insert into nn_board_hidden (user_id) values (auth.uid()) on conflict do nothing;
  else delete from nn_board_hidden where user_id = auth.uid(); end if;
end $$;
revoke all on function public.set_board_hidden(boolean) from public, anon;
grant execute on function public.set_board_hidden(boolean) to authenticated;
