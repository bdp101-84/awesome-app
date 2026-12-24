-- Non Negotiables: weekly training check-ins from the Train tab.
-- Run once in Supabase: SQL Editor -> New snippet -> paste -> Run.
-- You (the coach) read them in Table Editor -> nn_train_checkins.

create table if not exists public.nn_train_checkins (
  user_id uuid not null references auth.users (id) on delete cascade default auth.uid(),
  week_start date not null,
  rating int not null check (rating between 1 and 5),
  win text check (char_length(win) <= 200),
  next_focus text check (char_length(next_focus) <= 200),
  stats jsonb not null default '{}'::jsonb check (jsonb_typeof(stats) = 'object' and pg_column_size(stats) < 2000),
  created_at timestamptz not null default now(),
  primary key (user_id, week_start),
  check (extract(isodow from week_start) = 1)
);
alter table public.nn_train_checkins enable row level security;

drop policy if exists "train checkins: read own" on public.nn_train_checkins;
create policy "train checkins: read own" on public.nn_train_checkins
  for select to authenticated using (user_id = auth.uid());
drop policy if exists "train checkins: add own" on public.nn_train_checkins;
create policy "train checkins: add own" on public.nn_train_checkins
  for insert to authenticated with check (user_id = auth.uid() and week_start between current_date - 14 and current_date + 1);
drop policy if exists "train checkins: fix own" on public.nn_train_checkins;
create policy "train checkins: fix own" on public.nn_train_checkins
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid() and week_start between current_date - 14 and current_date + 1);

revoke all on public.nn_train_checkins from anon;
grant select, insert, update on public.nn_train_checkins to authenticated;
