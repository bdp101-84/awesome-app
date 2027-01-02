-- Show coaches on the leaderboards.
-- Coaches get the membership for free (no payment row), so the Ranks and Step boards left them out.
-- Run once in Supabase → SQL Editor. Safe to run again.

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
