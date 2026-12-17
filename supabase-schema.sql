create table if not exists public.streak_leaderboard (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 32),
  streak_days integer not null default 0 check (streak_days >= 0),
  updated_at timestamptz not null default now()
);

alter table public.streak_leaderboard enable row level security;

grant select, insert, update, delete on public.streak_leaderboard to authenticated;
grant usage on schema public to authenticated;

drop policy if exists "Authenticated users can view leaderboard" on public.streak_leaderboard;
create policy "Authenticated users can view leaderboard"
  on public.streak_leaderboard
  for select
  to authenticated
  using (true);

drop policy if exists "Users can add their own leaderboard entry" on public.streak_leaderboard;
create policy "Users can add their own leaderboard entry"
  on public.streak_leaderboard
  for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can update their own leaderboard entry" on public.streak_leaderboard;
create policy "Users can update their own leaderboard entry"
  on public.streak_leaderboard
  for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users can remove their own leaderboard entry" on public.streak_leaderboard;
create policy "Users can remove their own leaderboard entry"
  on public.streak_leaderboard
  for delete
  to authenticated
  using ((select auth.uid()) = user_id);
