-- Non Negotiables: web push reminders (website and home-screen app). Run after supabase-verified.sql.
-- Paste all of this into Supabase > SQL Editor > New query, then click Run. Safe to run more than once.
-- Then create the push-reminders Edge Function (supabase/functions/push-reminders/index.ts) with "Verify JWT" off.

create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

-- ------------------------------------------------------------------ one row per device that allowed notifications
create table if not exists public.nn_push_subs (
  endpoint text primary key check (endpoint like 'https://%' and char_length(endpoint) <= 1000),
  user_id uuid not null references auth.users (id) on delete cascade,
  p256dh text not null check (char_length(p256dh) <= 200),
  auth text not null check (char_length(auth) <= 100),
  tz text not null default 'America/New_York' check (char_length(tz) <= 64),
  remind_at text not null default '19:00' check (remind_at ~ '^[0-2][0-9]:[0-5][0-9]$'),
  enabled boolean not null default true,
  skip_days date[] not null default '{}',
  sent jsonb not null default '{}',
  updated_at timestamptz not null default now()
);
create index if not exists nn_push_subs_user on public.nn_push_subs (user_id);
alter table public.nn_push_subs enable row level security;
-- No policies: people change their own rows only through the two functions below.
revoke all on public.nn_push_subs from anon, authenticated;

-- Save or update this device. A device that was signed in as someone else moves to you.
create or replace function public.push_subscribe(p_endpoint text, p_p256dh text, p_auth text, p_tz text,
  p_remind_at text, p_enabled boolean, p_skip_days date[])
returns void language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is null then raise exception 'Sign in first.'; end if;
  if coalesce(array_length(p_skip_days, 1), 0) > 60 then raise exception 'Too many days.'; end if;
  delete from nn_push_subs where endpoint = p_endpoint and user_id <> auth.uid();
  insert into nn_push_subs (endpoint, user_id, p256dh, auth, tz, remind_at, enabled, skip_days, updated_at)
  values (p_endpoint, auth.uid(), p_p256dh, p_auth, coalesce(nullif(p_tz, ''), 'America/New_York'),
          coalesce(p_remind_at, '19:00'), coalesce(p_enabled, true), coalesce(p_skip_days, '{}'), now())
  on conflict (endpoint) do update set p256dh = excluded.p256dh, auth = excluded.auth, tz = excluded.tz,
    remind_at = excluded.remind_at, enabled = excluded.enabled, skip_days = excluded.skip_days, updated_at = now();
end $$;
revoke all on function public.push_subscribe(text, text, text, text, text, boolean, date[]) from public, anon;
grant execute on function public.push_subscribe(text, text, text, text, text, boolean, date[]) to authenticated;

create or replace function public.push_unsubscribe(p_endpoint text)
returns void language sql security definer set search_path = public
as $$ delete from nn_push_subs where endpoint = p_endpoint and user_id = auth.uid() $$;
revoke all on function public.push_unsubscribe(text) from public, anon;
grant execute on function public.push_unsubscribe(text) to authenticated;

-- ------------------------------------------------------------------ private settings (only the server function reads these)
create table if not exists public.nn_push_config (
  id int primary key default 1 check (id = 1),
  cron_key text not null,
  vapid_public text,
  vapid_private text
);
alter table public.nn_push_config enable row level security;
revoke all on public.nn_push_config from anon, authenticated;
insert into public.nn_push_config (id, cron_key)
values (1, replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''))
on conflict (id) do nothing;

-- ------------------------------------------------------------------ every 15 minutes, ask the function to send nudges
select cron.schedule('nn-push-reminders', '*/15 * * * *', $job$
  select net.http_post(
    url := 'https://pbshbjjqckdyaiucitph.supabase.co/functions/v1/push-reminders',
    headers := jsonb_build_object('Content-Type', 'application/json',
      'x-cron-key', (select cron_key from public.nn_push_config where id = 1)),
    body := '{"action":"run"}'::jsonb,
    timeout_milliseconds := 30000)
$job$);
