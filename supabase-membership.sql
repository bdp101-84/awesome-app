-- Non Negotiables: membership access check and cloud backup. Run after supabase-stripe.sql.
-- Paste all of this into Supabase > SQL Editor > New snippet, then click Run. Safe to run more than once.

-- ------------------------------------------------------------------ access
-- One question the app asks after sign-in: may this account use the app, and has it had its free trial?
-- Members (paying, on trial, or given access by hand) and coaches get in.
create or replace function public.my_access()
returns json language sql stable security definer set search_path = public
as $$
  select json_build_object(
    'coach', nn_is_coach(auth.uid()),
    'member', nn_is_coach(auth.uid()) or exists (
      select 1 from nn_entitlements e
      where e.user_id = auth.uid() and e.product = 'member'
        and (e.active_until is null or e.active_until > now())),
    'had_trial', exists (
      select 1 from nn_entitlements e
      where e.user_id = auth.uid() and e.product = 'member' and e.stripe_subscription_id is not null))
$$;
revoke all on function public.my_access() from public, anon;
grant execute on function public.my_access() to authenticated;

-- ------------------------------------------------------------------ cloud backup
-- Each account's whole tracker (habits, streaks, workouts, body), so it follows them to any device.
create table if not exists public.nn_backups (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  data jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) < 2000000),
  updated_at timestamptz not null default now()
);
alter table public.nn_backups enable row level security;

create or replace function public.nn_backups_touch()
returns trigger language plpgsql set search_path = public
as $$ begin new.updated_at := clock_timestamp(); return new; end $$;
drop trigger if exists nn_backups_touch on public.nn_backups;
create trigger nn_backups_touch before insert or update on public.nn_backups
  for each row execute function public.nn_backups_touch();

drop policy if exists "backups: read own" on public.nn_backups;
create policy "backups: read own" on public.nn_backups for select to authenticated using (auth.uid() = user_id);
drop policy if exists "backups: add own" on public.nn_backups;
create policy "backups: add own" on public.nn_backups for insert to authenticated with check (auth.uid() = user_id);
drop policy if exists "backups: change own" on public.nn_backups;
create policy "backups: change own" on public.nn_backups for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
revoke all on public.nn_backups from anon;
grant select, insert, update on public.nn_backups to authenticated;

-- ------------------------------------------------------------------ for you
-- Give someone free membership (replace the email), then run just this line:
--   insert into public.nn_entitlements (user_id, product, note) select id, 'member', 'free by coach' from auth.users where email = 'person@example.com' on conflict do nothing;
