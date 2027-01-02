-- Non Negotiables: daily steps and the step leaderboard.
-- Run after supabase-ranks-alltime.sql. Paste into Supabase > SQL Editor > New query, then click Run. Safe to run more than once.
--
-- * The app sends each day's step total (typed in now; from Apple Health / Health Connect after the app rebuild).
-- * Leaderboard: steps today and steps this month, for every member not hidden from the leaderboard, first names only.

create table if not exists public.nn_steps (
  user_id uuid not null references auth.users (id) on delete cascade,
  day date not null,
  steps int not null check (steps between 0 and 100000),
  updated_at timestamptz not null default now(),
  primary key (user_id, day)
);
alter table public.nn_steps enable row level security;
revoke all on public.nn_steps from anon, authenticated;

create or replace function public.sync_steps(p_day date, p_steps int)
returns void language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is null then return; end if;
  -- Today or the last few days only (time zones differ), never the future.
  if p_day < current_date - 3 or p_day > current_date + 1 then return; end if;
  insert into nn_steps (user_id, day, steps) values (auth.uid(), p_day, least(greatest(coalesce(p_steps, 0), 0), 100000))
  on conflict (user_id, day) do update set steps = excluded.steps, updated_at = now();
end $$;
revoke all on function public.sync_steps(date, int) from public, anon;
grant execute on function public.sync_steps(date, int) to authenticated;

-- p_day is the person's own "today", so the board matches their time zone.
create or replace function public.get_steps_board(p_day date)
returns table (user_id uuid, display_name text, today_steps int, month_steps int, best_steps int, best_day date)
language sql stable security definer set search_path = public
as $$
  with members as (
    select distinct e.user_id from nn_entitlements e
    where e.product = 'member' and (e.active_until is null or e.active_until > now())
    union
    select c.user_id from nn_coaches c  -- coaches are members without paying, so they show up too
  )
  select m.user_id, nn_board_name(m.user_id),
         coalesce((select s.steps from nn_steps s where s.user_id = m.user_id and s.day = p_day), 0),
         coalesce((select sum(s.steps) from nn_steps s where s.user_id = m.user_id
                   and s.day >= date_trunc('month', p_day)::date and s.day <= p_day), 0)::int,
         b.steps, b.day
  from members m
  join auth.users u on u.id = m.user_id
  left join lateral (select s.steps, s.day from nn_steps s where s.user_id = m.user_id order by s.steps desc, s.day limit 1) b on true
  where not exists (select 1 from nn_board_hidden h where h.user_id = m.user_id)
    and p_day between current_date - 2 and current_date + 1
  order by 3 desc, 2
  limit 200
$$;
revoke all on function public.get_steps_board(date) from public, anon;
grant execute on function public.get_steps_board(date) to authenticated;
