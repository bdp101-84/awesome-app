-- Non Negotiables: rewards + season points.
-- Run this once in Supabase: SQL Editor -> New query -> paste -> Run.
-- Safe to run more than once.

-- 1) Season points on the leaderboard (the app ranks by these).
alter table public.streak_leaderboard add column if not exists points integer not null default 0 check (points >= 0);
alter table public.streak_leaderboard add column if not exists season integer;
create index if not exists streak_leaderboard_season_points_idx on public.streak_leaderboard (season, points desc);

-- 2) Reward claims (shout-out at 30 days, sticker at 90, T-shirt at 180).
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
  for select to authenticated
  using (auth.uid() = user_id);

-- No update/delete policy: only you (from the dashboard) can approve or mark as sent.

-- NOTE: streaks and points are still counted on the phone, so they can be faked.
-- Before real prizes ship, check-ins should be recorded on the server (a
-- daily_checkins table written by an Edge Function) and rewards approved by hand.
