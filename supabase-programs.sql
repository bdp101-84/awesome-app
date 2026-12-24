-- Non Negotiables: coach-written workout programs for the Train tab.
-- Paste all of this into Supabase > SQL Editor, then click Run. Safe to run more than once.
--
-- * Coaches (nn_coaches) write programs. Everyone else can only read the programs meant for them,
--   and only while they have Train (or the bundle).
-- * Members save their results; they and the coaches can read them.
--
-- Make yourself the coach (the very first account made in the app is you):
--   insert into public.nn_coaches (user_id)
--   select id from auth.users order by created_at limit 1
--   on conflict do nothing;

create table if not exists public.nn_coaches (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.nn_coaches enable row level security;
revoke all on public.nn_coaches from anon, authenticated;

create or replace function public.nn_is_coach(p_uid uuid)
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from nn_coaches where user_id = p_uid) $$;
revoke all on function public.nn_is_coach(uuid) from public, anon;
grant execute on function public.nn_is_coach(uuid) to authenticated;  -- used inside the rules below

create or replace function public.nn_has_train(p_uid uuid)
returns boolean language sql stable security definer set search_path = public
as $$
  select nn_is_coach(p_uid) or exists (
    select 1 from nn_entitlements e
    where e.user_id = p_uid and e.product in ('programs', 'bundle')
      and (e.active_until is null or e.active_until > now()))
$$;
revoke all on function public.nn_has_train(uuid) from public, anon;
grant execute on function public.nn_has_train(uuid) to authenticated;

-- Coaches always have Train.
create or replace function public.my_train_access()
returns boolean language sql stable security definer set search_path = public
as $$ select nn_has_train(auth.uid()) $$;
revoke all on function public.my_train_access() from public, anon;
grant execute on function public.my_train_access() to authenticated;

create or replace function public.my_is_coach()
returns boolean language sql stable security definer set search_path = public
as $$ select nn_is_coach(auth.uid()) $$;
revoke all on function public.my_is_coach() from public, anon;
grant execute on function public.my_is_coach() to authenticated;

-- ------------------------------------------------------------------ programs
create table if not exists public.nn_programs (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 1 and 60),
  notes text check (char_length(notes) <= 1000),
  start_day date not null check (extract(isodow from start_day) = 1),
  weeks int not null default 4 check (weeks between 1 and 52),
  for_all boolean not null default true,
  active boolean not null default true,
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  updated_at timestamptz not null default now()
);
create table if not exists public.nn_program_members (
  program_id uuid not null references public.nn_programs (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  primary key (program_id, user_id)
);
create table if not exists public.nn_program_workouts (
  id uuid primary key default gen_random_uuid(),
  program_id uuid not null references public.nn_programs (id) on delete cascade,
  day_num int not null check (day_num between 1 and 364),
  title text not null check (char_length(btrim(title)) between 1 and 60),
  notes text check (char_length(notes) <= 1000),
  items jsonb not null default '[]'::jsonb
    check (jsonb_typeof(items) = 'array' and jsonb_array_length(items) <= 30 and pg_column_size(items) < 30000),
  updated_at timestamptz not null default now(),
  unique (program_id, day_num)
);
create table if not exists public.nn_program_results (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  workout_id uuid not null references public.nn_program_workouts (id) on delete cascade,
  done_on date not null,
  results jsonb not null default '{}'::jsonb
    check (jsonb_typeof(results) = 'object' and pg_column_size(results) < 20000),
  note text check (char_length(note) <= 300),
  created_at timestamptz not null default now(),
  primary key (user_id, workout_id)
);

alter table public.nn_programs enable row level security;
alter table public.nn_program_members enable row level security;
alter table public.nn_program_workouts enable row level security;
alter table public.nn_program_results enable row level security;

-- Can this person see this program?
create or replace function public.nn_can_see_program(p_program uuid, p_uid uuid)
returns boolean language sql stable security definer set search_path = public
as $$
  select nn_is_coach(p_uid) or exists (
    select 1 from nn_programs p
    where p.id = p_program and p.active and nn_has_train(p_uid)
      and (p.for_all or exists (select 1 from nn_program_members m where m.program_id = p.id and m.user_id = p_uid)))
$$;
revoke all on function public.nn_can_see_program(uuid, uuid) from public, anon;
grant execute on function public.nn_can_see_program(uuid, uuid) to authenticated;

-- programs
drop policy if exists "programs: read" on public.nn_programs;
create policy "programs: read" on public.nn_programs for select to authenticated
  using (public.nn_can_see_program(id, auth.uid()));
drop policy if exists "programs: coach writes" on public.nn_programs;
create policy "programs: coach writes" on public.nn_programs for all to authenticated
  using (public.nn_is_coach(auth.uid())) with check (public.nn_is_coach(auth.uid()));

-- members of a program
drop policy if exists "program members: read" on public.nn_program_members;
create policy "program members: read" on public.nn_program_members for select to authenticated
  using (user_id = auth.uid() or public.nn_is_coach(auth.uid()));
drop policy if exists "program members: coach writes" on public.nn_program_members;
create policy "program members: coach writes" on public.nn_program_members for all to authenticated
  using (public.nn_is_coach(auth.uid())) with check (public.nn_is_coach(auth.uid()));

-- workouts
drop policy if exists "workouts: read" on public.nn_program_workouts;
create policy "workouts: read" on public.nn_program_workouts for select to authenticated
  using (public.nn_can_see_program(program_id, auth.uid()));
drop policy if exists "workouts: coach writes" on public.nn_program_workouts;
create policy "workouts: coach writes" on public.nn_program_workouts for all to authenticated
  using (public.nn_is_coach(auth.uid())) with check (public.nn_is_coach(auth.uid()));

-- results
drop policy if exists "results: read own or coach" on public.nn_program_results;
create policy "results: read own or coach" on public.nn_program_results for select to authenticated
  using (user_id = auth.uid() or public.nn_is_coach(auth.uid()));
drop policy if exists "results: add own" on public.nn_program_results;
create policy "results: add own" on public.nn_program_results for insert to authenticated
  with check (user_id = auth.uid() and done_on between current_date - 30 and current_date + 1
    and public.nn_can_see_program((select w.program_id from public.nn_program_workouts w where w.id = workout_id), auth.uid()));
drop policy if exists "results: fix own" on public.nn_program_results;
create policy "results: fix own" on public.nn_program_results for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid() and done_on between current_date - 30 and current_date + 1);
drop policy if exists "results: remove own" on public.nn_program_results;
create policy "results: remove own" on public.nn_program_results for delete to authenticated
  using (user_id = auth.uid());

revoke all on public.nn_programs, public.nn_program_members, public.nn_program_workouts, public.nn_program_results from anon;
grant select, insert, update, delete on public.nn_programs, public.nn_program_members, public.nn_program_workouts, public.nn_program_results to authenticated;

-- ------------------------------------------------------------------ coach views
-- Everyone who has Train, with their leaderboard name if they have one.
create or replace function public.coach_train_members()
returns table (user_id uuid, display_name text)
language sql stable security definer set search_path = public
as $$
  select u.id, coalesce(l.display_name, 'Member ' || left(u.id::text, 4))
  from auth.users u left join streak_leaderboard l on l.user_id = u.id
  where nn_is_coach(auth.uid()) and nn_has_train(u.id)
  order by 2
$$;
revoke all on function public.coach_train_members() from public, anon;
grant execute on function public.coach_train_members() to authenticated;

-- Latest results for one program, with names.
create or replace function public.coach_program_results(p_program uuid)
returns table (workout_id uuid, user_id uuid, display_name text, done_on date, results jsonb, note text)
language sql stable security definer set search_path = public
as $$
  select r.workout_id, r.user_id, coalesce(l.display_name, 'Member ' || left(r.user_id::text, 4)), r.done_on, r.results, r.note
  from nn_program_results r
  join nn_program_workouts w on w.id = r.workout_id
  left join streak_leaderboard l on l.user_id = r.user_id
  where nn_is_coach(auth.uid()) and w.program_id = p_program
  order by r.done_on desc, r.created_at desc
  limit 300
$$;
revoke all on function public.coach_program_results(uuid) from public, anon;
grant execute on function public.coach_program_results(uuid) to authenticated;
