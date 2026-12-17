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

create table if not exists public.claude_chat_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  usage_date date not null default (pg_catalog.timezone('UTC', pg_catalog.now()))::date,
  request_count integer not null default 0 check (request_count >= 0),
  primary key (user_id, usage_date)
);

alter table public.claude_chat_usage enable row level security;
revoke all on public.claude_chat_usage from public, anon, authenticated, service_role;

create or replace function public.consume_claude_chat_quota(p_user_id uuid, p_daily_limit integer)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  used_requests integer;
begin
  insert into public.claude_chat_usage as current_usage (user_id, usage_date, request_count)
  values (p_user_id, (pg_catalog.timezone('UTC', pg_catalog.now()))::date, 1)
  on conflict (user_id, usage_date)
  do update set request_count = current_usage.request_count + 1
  where current_usage.request_count < p_daily_limit
  returning request_count into used_requests;

  if used_requests is null then
    raise exception 'claude_daily_limit_reached';
  end if;

  return used_requests;
end;
$$;

revoke all on function public.consume_claude_chat_quota(uuid, integer) from public, anon, authenticated;
grant execute on function public.consume_claude_chat_quota(uuid, integer) to service_role;