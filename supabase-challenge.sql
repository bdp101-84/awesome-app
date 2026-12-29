-- Non Negotiables: monthly 30-day challenge leaderboard. Run after supabase-verified.sql.
-- Paste all of this into Supabase > SQL Editor > New query, then click Run. Safe to run more than once.
--
-- * Each member can join each month's challenge once (challenge = 'YYYY-MM').
-- * Their 30 days start on start_day: the 1st, or the day they joined if later.
-- * The board counts verified days with all 8 non-negotiables checked in, inside each person's 30 days,
--   for people who joined the leaderboard (it uses their leaderboard display name).

create table if not exists public.nn_challenge_joins (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  challenge text not null check (challenge ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  start_day date not null,
  joined_at timestamptz not null default now(),
  primary key (user_id, challenge),
  check (start_day >= to_date(challenge || '-01', 'YYYY-MM-DD')
     and start_day < to_date(challenge || '-01', 'YYYY-MM-DD') + interval '1 month')
);
alter table public.nn_challenge_joins enable row level security;

drop policy if exists "challenge joins: read own" on public.nn_challenge_joins;
create policy "challenge joins: read own" on public.nn_challenge_joins
  for select to authenticated using (auth.uid() = user_id);

drop policy if exists "challenge joins: insert own" on public.nn_challenge_joins;
create policy "challenge joins: insert own" on public.nn_challenge_joins
  for insert to authenticated with check (auth.uid() = user_id);

drop policy if exists "challenge joins: delete own" on public.nn_challenge_joins;
create policy "challenge joins: delete own" on public.nn_challenge_joins
  for delete to authenticated using (auth.uid() = user_id);

grant select, insert, delete on public.nn_challenge_joins to authenticated;
grant select, insert, update, delete on public.nn_challenge_joins to service_role;

create or replace function public.challenge_board(p_challenge text)
returns table (user_id uuid, display_name text, kept int)
language sql stable security definer set search_path = public
as $$
  select j.user_id, l.display_name,
    (select count(*)::int from (
       select c.day from checkins c
       where c.user_id = j.user_id and c.day between j.start_day and j.start_day + 29
       group by c.day having count(*) >= 8) k) as kept
  from nn_challenge_joins j
  join streak_leaderboard l on l.user_id = j.user_id
  where j.challenge = p_challenge
  order by kept desc, l.display_name
  limit 100
$$;
revoke all on function public.challenge_board(text) from public, anon;
grant execute on function public.challenge_board(text) to authenticated;
