-- Non Negotiables: automatic shout-outs and point-redeemed rewards. Run after supabase-verified.sql.
-- Paste all of this into Supabase > SQL Editor > New snippet, then click Run. Safe to run more than once.
--
-- Shout-outs: automatic at a 7-day streak, 30 days, then every 30 days (60, 90, 120...).
--   The app records them by itself and shows them on the Ranks tab. Nobody has to claim anything.
-- Sticker: 180-day streak, redeemed with points. T-shirt: 365-day streak, redeemed with points.
--   Streaks and points are checked on the server from saved check-ins, so they can't be faked.

-- ------------------------------------------------------------------ lifetime points (all seasons)
create or replace function public.nn_lifetime_points(p_user uuid)
returns int language plpgsql stable security definer set search_path = public
as $$
declare y int; first_y int; total int := 0; pts int;
begin
  select extract(year from min(c.day))::int into first_y from checkins c where c.user_id = p_user;
  if first_y is null then return 0; end if;
  for y in first_y .. extract(year from now())::int loop
    select st.season_points into pts from nn_stats(p_user, y) st;
    total := total + coalesce(pts, 0);
  end loop;
  return total;
end $$;
revoke all on function public.nn_lifetime_points(uuid) from public, anon, authenticated;

-- ------------------------------------------------------------------ shout-outs
create table if not exists public.nn_shoutouts (
  user_id uuid not null references auth.users (id) on delete cascade,
  days int not null check (days > 0),
  created_at timestamptz not null default now(),
  posted boolean not null default false,   -- tick this once you've posted it on socials
  primary key (user_id, days)
);
alter table public.nn_shoutouts enable row level security;
revoke all on public.nn_shoutouts from anon, authenticated;

-- The app calls this after syncing check-ins. It records every shout-out the verified best streak has reached.
create or replace function public.claim_shoutouts()
returns int[] language plpgsql security definer set search_path = public
as $$
declare me uuid := auth.uid(); got int; m int; added int[] := '{}';
begin
  if me is null then return added; end if;
  select st.best into got from nn_stats(me, extract(year from now())::int) st;
  got := coalesce(got, 0);
  if got >= 7 then
    insert into nn_shoutouts (user_id, days) values (me, 7) on conflict do nothing;
    if found then added := added || 7; end if;
  end if;
  m := 30;
  while m <= got loop
    insert into nn_shoutouts (user_id, days) values (me, m) on conflict do nothing;
    if found then added := added || m; end if;
    m := m + 30;
  end loop;
  return added;
end $$;
revoke all on function public.claim_shoutouts() from public, anon;
grant execute on function public.claim_shoutouts() to authenticated;

-- The Ranks tab wall: display name and milestone only (each person's latest), for people on the leaderboard.
create or replace function public.recent_shoutouts()
returns table (display_name text, days int, created_at timestamptz)
language sql stable security definer set search_path = public
as $$
  select l.display_name, s.days, s.created_at
  from (select distinct on (user_id) user_id, days, created_at from nn_shoutouts order by user_id, days desc) s
  join streak_leaderboard l on l.user_id = s.user_id
  where s.created_at > now() - interval '45 days'
  order by s.created_at desc
  limit 30
$$;
revoke all on function public.recent_shoutouts() from public, anon;
grant execute on function public.recent_shoutouts() to authenticated;

-- ------------------------------------------------------------------ sticker and T-shirt, paid with points
alter table public.reward_claims add column if not exists points_spent int not null default 0 check (points_spent >= 0);
alter table public.reward_claims add column if not exists ship_name text check (char_length(ship_name) <= 100);
alter table public.reward_claims add column if not exists ship_address text check (char_length(ship_address) <= 400);

create or replace function public.nn_reward_rule(p_reward text, out need_days int, out cost int)
language sql immutable as $$
  select case p_reward when 'sticker' then 180 when 'tshirt' then 365 when 'shoutout' then 30 end,
         case p_reward when 'sticker' then 20000 when 'tshirt' then 40000 else 0 end
$$;

create or replace function public.nn_check_claim() returns trigger
language plpgsql security definer set search_path = public
as $$
declare r record; got int; earned int; spent int;
begin
  select * into r from nn_reward_rule(new.reward);
  if r.need_days is null then raise exception 'Unknown reward.'; end if;
  select st.best into got from nn_stats(new.user_id, extract(year from now())::int) st;
  if coalesce(got, 0) < r.need_days then
    raise exception 'Verified streak is % days; this reward needs %.', coalesce(got, 0), r.need_days;
  end if;
  earned := nn_lifetime_points(new.user_id);
  select coalesce(sum(points_spent), 0) into spent from reward_claims where user_id = new.user_id and status <> 'rejected';
  if earned - spent < r.cost then
    raise exception 'Not enough points: you have %, this reward costs %.', earned - spent, r.cost;
  end if;
  if new.reward <> 'shoutout' and (coalesce(trim(new.ship_name), '') = '' or coalesce(trim(new.ship_address), '') = '') then
    raise exception 'Add your name and shipping address.';
  end if;
  new.streak_days := got;
  new.points_spent := r.cost;
  new.status := 'pending';
  new.created_at := now();
  return new;
end $$;
drop trigger if exists reward_claims_check on public.reward_claims;
create trigger reward_claims_check before insert on public.reward_claims
  for each row execute function public.nn_check_claim();

-- What the Rewards tab shows: verified best streak, points earned, spent and left to spend.
create or replace function public.my_reward_balance()
returns json language plpgsql stable security definer set search_path = public
as $$
declare me uuid := auth.uid(); got int; earned int; spent int;
begin
  if me is null then return null; end if;
  select st.best into got from nn_stats(me, extract(year from now())::int) st;
  earned := nn_lifetime_points(me);
  select coalesce(sum(points_spent), 0) into spent from reward_claims where user_id = me and status <> 'rejected';
  return json_build_object('best', coalesce(got, 0), 'earned', earned, 'spent', spent, 'balance', earned - spent);
end $$;
revoke all on function public.my_reward_balance() from public, anon;
grant execute on function public.my_reward_balance() to authenticated;

-- ------------------------------------------------------------------ for you (run these lines on their own)
-- Shout-outs to post on socials:
--   select l.display_name, s.days, s.created_at from public.nn_shoutouts s
--   left join public.streak_leaderboard l on l.user_id = s.user_id where not s.posted order by s.created_at;
-- Mark them posted:   update public.nn_shoutouts set posted = true where not posted;
-- Rewards to mail:
--   select u.email, c.reward, c.ship_name, c.ship_address, c.created_at from public.reward_claims c
--   join auth.users u on u.id = c.user_id where c.status = 'pending' and c.reward in ('sticker', 'tshirt');
-- Mark one sent:      update public.reward_claims set status = 'sent' where id = 123;
