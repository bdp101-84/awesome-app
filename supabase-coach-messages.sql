-- Non Negotiables: direct messages between the coach and the clients the coach picks.
-- Run after supabase-programs.sql. Paste into Supabase > SQL Editor > New query, then click Run. Safe to run more than once.
--
-- * Only clients the coach turns on can message the coach. Turning someone off hides the button; their
--   old messages stay for the coach. Nobody else can read a conversation.

create table if not exists public.nn_dm_allowed (
  user_id uuid primary key references auth.users (id) on delete cascade,
  coach_id uuid not null references auth.users (id) on delete cascade,
  added_at timestamptz not null default now()
);
create table if not exists public.nn_dm_messages (
  id bigint generated always as identity primary key,
  member_id uuid not null references auth.users (id) on delete cascade,   -- the client in the conversation
  coach_id uuid not null references auth.users (id) on delete cascade,
  from_coach boolean not null,
  body text not null check (char_length(btrim(body)) between 1 and 1000),
  created_at timestamptz not null default now(),
  read_at timestamptz
);
create index if not exists nn_dm_messages_member on public.nn_dm_messages (member_id, created_at);
alter table public.nn_dm_allowed enable row level security;
alter table public.nn_dm_messages enable row level security;
revoke all on public.nn_dm_allowed, public.nn_dm_messages from anon, authenticated;

create or replace function public.nn_display_name(p_uid uuid)
returns text language sql stable security definer set search_path = public
as $$
  select coalesce((select nullif(btrim(display_name), '') from streak_leaderboard where user_id = p_uid),
                  (select nullif(btrim(raw_user_meta_data ->> 'display_name'), '') from auth.users where id = p_uid),
                  'Member ' || left(p_uid::text, 4))
$$;
revoke all on function public.nn_display_name(uuid) from public, anon, authenticated;

-- ------------------------------------------------------------------ client
create or replace function public.my_dm()
returns json language sql stable security definer set search_path = public
as $$
  select case when a.user_id is null then json_build_object('allowed', false)
    else json_build_object('allowed', true,
      'unread', (select count(*) from nn_dm_messages m where m.member_id = auth.uid() and m.from_coach and m.read_at is null),
      'messages', (select coalesce(json_agg(json_build_object('id', m.id, 'from_coach', m.from_coach, 'body', m.body, 'at', m.created_at) order by m.id), '[]'::json)
                   from (select * from nn_dm_messages m where m.member_id = auth.uid() order by m.id desc limit 200) m))
  end
  from (select 1) x left join nn_dm_allowed a on a.user_id = auth.uid()
$$;
revoke all on function public.my_dm() from public, anon;
grant execute on function public.my_dm() to authenticated;

create or replace function public.send_dm(p_body text)
returns void language plpgsql security definer set search_path = public
as $$
declare c uuid;
begin
  select coach_id into c from nn_dm_allowed where user_id = auth.uid();
  if c is null then raise exception 'Messaging isn''t turned on for your account.'; end if;
  if (select count(*) from nn_dm_messages where member_id = auth.uid() and not from_coach and created_at > now() - interval '1 day') >= 50 then
    raise exception 'That''s a lot of messages today. Try again tomorrow.';
  end if;
  insert into nn_dm_messages (member_id, coach_id, from_coach, body) values (auth.uid(), c, false, btrim(p_body));
end $$;
revoke all on function public.send_dm(text) from public, anon;
grant execute on function public.send_dm(text) to authenticated;

create or replace function public.read_dm()
returns void language sql security definer set search_path = public
as $$ update nn_dm_messages set read_at = now() where member_id = auth.uid() and from_coach and read_at is null $$;
revoke all on function public.read_dm() from public, anon;
grant execute on function public.read_dm() to authenticated;

-- ------------------------------------------------------------------ coach
-- Members the coach could turn messaging on for (everyone with a name on the app), and who already can.
create or replace function public.coach_dm_people()
returns table (user_id uuid, display_name text, allowed boolean, unread int, last_at timestamptz, last_body text)
language sql stable security definer set search_path = public
as $$
  with people as (
    select l.user_id from streak_leaderboard l
    union select e.user_id from nn_entitlements e where e.product = 'member' and (e.active_until is null or e.active_until > now())
    union select a.user_id from nn_dm_allowed a
    union select m.member_id from nn_dm_messages m where m.coach_id = auth.uid()
  )
  select p.user_id, nn_display_name(p.user_id), exists (select 1 from nn_dm_allowed a where a.user_id = p.user_id),
         (select count(*) from nn_dm_messages m where m.member_id = p.user_id and not m.from_coach and m.read_at is null)::int,
         lm.created_at, lm.body
  from people p
  join auth.users u on u.id = p.user_id
  left join lateral (select created_at, body from nn_dm_messages m where m.member_id = p.user_id order by m.id desc limit 1) lm on true
  where nn_is_coach(auth.uid()) and p.user_id <> auth.uid()
  order by lm.created_at desc nulls last, 2
$$;
revoke all on function public.coach_dm_people() from public, anon;
grant execute on function public.coach_dm_people() to authenticated;

create or replace function public.coach_dm_allow(p_user uuid, p_on boolean)
returns void language plpgsql security definer set search_path = public
as $$
begin
  if not nn_is_coach(auth.uid()) then raise exception 'Only coaches can do this.'; end if;
  if p_on then insert into nn_dm_allowed (user_id, coach_id) values (p_user, auth.uid()) on conflict (user_id) do update set coach_id = auth.uid();
  else delete from nn_dm_allowed where user_id = p_user; end if;
end $$;
revoke all on function public.coach_dm_allow(uuid, boolean) from public, anon;
grant execute on function public.coach_dm_allow(uuid, boolean) to authenticated;

create or replace function public.coach_dm_thread(p_user uuid)
returns json language plpgsql security definer set search_path = public
as $$
begin
  if not nn_is_coach(auth.uid()) then return null; end if;
  update nn_dm_messages set read_at = now() where member_id = p_user and not from_coach and read_at is null;
  return (select coalesce(json_agg(json_build_object('id', m.id, 'from_coach', m.from_coach, 'body', m.body, 'at', m.created_at) order by m.id), '[]'::json)
          from (select * from nn_dm_messages m where m.member_id = p_user order by m.id desc limit 200) m);
end $$;
revoke all on function public.coach_dm_thread(uuid) from public, anon;
grant execute on function public.coach_dm_thread(uuid) to authenticated;

create or replace function public.coach_send_dm(p_user uuid, p_body text)
returns void language plpgsql security definer set search_path = public
as $$
begin
  if not nn_is_coach(auth.uid()) then raise exception 'Only coaches can do this.'; end if;
  if not exists (select 1 from nn_dm_allowed where user_id = p_user) then raise exception 'Turn on messaging for this member first.'; end if;
  insert into nn_dm_messages (member_id, coach_id, from_coach, body) values (p_user, auth.uid(), true, btrim(p_body));
end $$;
revoke all on function public.coach_send_dm(uuid, text) from public, anon;
grant execute on function public.coach_send_dm(uuid, text) to authenticated;

create or replace function public.coach_dm_unread()
returns int language sql stable security definer set search_path = public
as $$ select case when nn_is_coach(auth.uid()) then (select count(*) from nn_dm_messages where coach_id = auth.uid() and not from_coach and read_at is null)::int else 0 end $$;
revoke all on function public.coach_dm_unread() from public, anon;
grant execute on function public.coach_dm_unread() to authenticated;
