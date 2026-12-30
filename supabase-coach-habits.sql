-- Non Negotiables: coach habits. Run after supabase-programs.sql (it uses nn_is_coach).
-- Paste all of this into Supabase > SQL Editor > New query, then click Run. Safe to run more than once.
--
-- A coach sends a habit to a member. The member accepts or says no thanks.
-- Only after accepting does the coach see that member's progress, and only on that one habit.
-- Members can remove a coach habit anytime. Coaches never see anything else in a member's account.

create table if not exists public.nn_coach_habits (
  id uuid primary key default gen_random_uuid(),
  coach_id uuid not null references auth.users (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 40),
  category text not null default 'Health' check (category in ('Health', 'Success', 'Productivity')),
  note text check (char_length(note) <= 200),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined', 'removed')),
  created_at timestamptz not null default now(),
  responded_at timestamptz
);
create index if not exists nn_coach_habits_user on public.nn_coach_habits (user_id);
create index if not exists nn_coach_habits_coach on public.nn_coach_habits (coach_id);

create table if not exists public.nn_coach_habit_days (
  habit_id uuid not null references public.nn_coach_habits (id) on delete cascade,
  day date not null,
  primary key (habit_id, day)
);

alter table public.nn_coach_habits enable row level security;
alter table public.nn_coach_habit_days enable row level security;
revoke all on public.nn_coach_habits, public.nn_coach_habit_days from anon;
revoke insert, update, delete on public.nn_coach_habits from authenticated;
grant select on public.nn_coach_habits to authenticated;
grant select, insert, delete on public.nn_coach_habit_days to authenticated;

-- Members see habits sent to them. Coaches see the ones they sent.
drop policy if exists "coach habits: read" on public.nn_coach_habits;
create policy "coach habits: read" on public.nn_coach_habits for select to authenticated
  using (user_id = auth.uid() or coach_id = auth.uid());

-- Days: the member records their own days on habits they accepted (today or yesterday only).
-- The coach can read days only while the habit is accepted.
drop policy if exists "coach habit days: read" on public.nn_coach_habit_days;
create policy "coach habit days: read" on public.nn_coach_habit_days for select to authenticated
  using (exists (select 1 from nn_coach_habits h where h.id = habit_id
                 and (h.user_id = auth.uid() or (h.coach_id = auth.uid() and h.status = 'accepted'))));
drop policy if exists "coach habit days: add own" on public.nn_coach_habit_days;
create policy "coach habit days: add own" on public.nn_coach_habit_days for insert to authenticated
  with check (day between public.nn_day_min() - 1 and public.nn_day_max()
    and exists (select 1 from nn_coach_habits h where h.id = habit_id and h.user_id = auth.uid() and h.status = 'accepted'));
drop policy if exists "coach habit days: remove own" on public.nn_coach_habit_days;
create policy "coach habit days: remove own" on public.nn_coach_habit_days for delete to authenticated
  using (day between public.nn_day_min() - 1 and public.nn_day_max()
    and exists (select 1 from nn_coach_habits h where h.id = habit_id and h.user_id = auth.uid()));

-- Coach: send a habit.
create or replace function public.coach_send_habit(p_user uuid, p_name text, p_category text, p_note text)
returns uuid language plpgsql security definer set search_path = public
as $$
declare new_id uuid;
begin
  if not nn_is_coach(auth.uid()) then raise exception 'Only coaches can send habits.'; end if;
  if p_user = auth.uid() then raise exception 'Add your own habits on the Today tab.'; end if;
  if not exists (select 1 from auth.users where id = p_user) then raise exception 'Member not found.'; end if;
  if (select count(*) from nn_coach_habits where coach_id = auth.uid() and user_id = p_user and status in ('pending', 'accepted')) >= 10 then
    raise exception 'That member already has 10 coach habits.';
  end if;
  insert into nn_coach_habits (coach_id, user_id, name, category, note)
  values (auth.uid(), p_user, btrim(p_name), coalesce(nullif(p_category, ''), 'Health'), nullif(btrim(coalesce(p_note, '')), ''))
  returning id into new_id;
  return new_id;
end $$;
revoke all on function public.coach_send_habit(uuid, text, text, text) from public, anon;
grant execute on function public.coach_send_habit(uuid, text, text, text) to authenticated;

-- Coach: take a habit back (pending or accepted).
create or replace function public.coach_remove_habit(p_id uuid)
returns void language sql security definer set search_path = public
as $$ update nn_coach_habits set status = 'removed', responded_at = now()
      where id = p_id and coach_id = auth.uid() and status in ('pending', 'accepted') $$;
revoke all on function public.coach_remove_habit(uuid) from public, anon;
grant execute on function public.coach_remove_habit(uuid) to authenticated;

-- Member: accept, say no thanks, or remove later.
create or replace function public.respond_coach_habit(p_id uuid, p_status text)
returns void language plpgsql security definer set search_path = public
as $$
begin
  if p_status not in ('accepted', 'declined', 'removed') then raise exception 'Unknown answer.'; end if;
  update nn_coach_habits set status = p_status, responded_at = now()
  where id = p_id and user_id = auth.uid()
    and (status = 'pending' or (status = 'accepted' and p_status = 'removed'));
end $$;
revoke all on function public.respond_coach_habit(uuid, text) from public, anon;
grant execute on function public.respond_coach_habit(uuid, text) to authenticated;

-- Coach: every habit they sent, with the member's name and progress (accepted habits only).
create or replace function public.coach_habit_progress()
returns table (id uuid, user_id uuid, display_name text, name text, category text, status text, created_at timestamptz,
               last7 int, last30 int, total int)
language sql stable security definer set search_path = public
as $$
  select h.id, h.user_id,
         coalesce(nullif(btrim(l.display_name), ''), nullif(btrim(u.raw_user_meta_data ->> 'display_name'), ''), 'Member ' || left(h.user_id::text, 4)),
         h.name, h.category, h.status, h.created_at,
         case when h.status = 'accepted' then (select count(*) from nn_coach_habit_days d where d.habit_id = h.id and d.day > current_date - 7)::int else 0 end,
         case when h.status = 'accepted' then (select count(*) from nn_coach_habit_days d where d.habit_id = h.id and d.day > current_date - 30)::int else 0 end,
         case when h.status = 'accepted' then (select count(*) from nn_coach_habit_days d where d.habit_id = h.id)::int else 0 end
  from nn_coach_habits h
  join auth.users u on u.id = h.user_id
  left join streak_leaderboard l on l.user_id = h.user_id
  where h.coach_id = auth.uid() and nn_is_coach(auth.uid()) and h.status <> 'removed'
  order by 3, h.created_at desc
$$;
revoke all on function public.coach_habit_progress() from public, anon;
grant execute on function public.coach_habit_progress() to authenticated;

-- Member: habits a coach sent me, with the coach's name (pending, accepted, and recently taken back).
create or replace function public.my_coach_habits()
returns table (id uuid, name text, category text, note text, status text, coach_name text)
language sql stable security definer set search_path = public
as $$
  select h.id, h.name, h.category, h.note, h.status,
         coalesce(nullif(btrim(l.display_name), ''), nullif(btrim(u.raw_user_meta_data ->> 'display_name'), ''), 'your coach')
  from nn_coach_habits h
  join auth.users u on u.id = h.coach_id
  left join streak_leaderboard l on l.user_id = h.coach_id
  where h.user_id = auth.uid()
    and (h.status in ('pending', 'accepted') or (h.status = 'removed' and h.responded_at > now() - interval '60 days'))
  order by h.created_at
$$;
revoke all on function public.my_coach_habits() from public, anon;
grant execute on function public.my_coach_habits() to authenticated;
