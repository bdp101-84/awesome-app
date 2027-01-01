-- Non Negotiables: let the notifications function (push-reminders) read the tables it needs.
-- Newer Supabase projects don't give the server key these permissions automatically.
-- Paste into Supabase > SQL Editor > New query, then click Run. Safe to run more than once.
grant usage on schema public to service_role;
grant select, insert, update, delete on public.nn_push_subs, public.nn_push_config to service_role;
grant select on public.checkins, public.freeze_days, public.streak_leaderboard to service_role;
do $$ begin
  if to_regclass('public.nn_dm_messages') is not null then execute 'grant select on public.nn_dm_messages to service_role'; end if;
end $$;
