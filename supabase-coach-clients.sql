-- Non Negotiables: coaches can build programs for any signed-up member. Run after supabase-programs.sql.
-- Paste all of this into Supabase > SQL Editor > New query, then click Run. Safe to run more than once.
--
-- "Pick people" now lists everyone with an account, not only people who bought Train.
-- Someone you pick sees that program (and the Train tab) even without buying Train.
-- "Everyone with Train" programs still go only to people with Train.

-- Is this person picked for an active program?
create or replace function public.nn_in_program(p_uid uuid)
returns boolean language sql stable security definer set search_path = public
as $$
  select exists (select 1 from nn_program_members m join nn_programs p on p.id = m.program_id
                 where m.user_id = p_uid and p.active)
$$;
revoke all on function public.nn_in_program(uuid) from public, anon;
grant execute on function public.nn_in_program(uuid) to authenticated;

create or replace function public.my_train_access()
returns boolean language sql stable security definer set search_path = public
as $$ select nn_has_train(auth.uid()) or nn_in_program(auth.uid()) $$;
revoke all on function public.my_train_access() from public, anon;
grant execute on function public.my_train_access() to authenticated;

create or replace function public.nn_can_see_program(p_program uuid, p_uid uuid)
returns boolean language sql stable security definer set search_path = public
as $$
  select nn_is_coach(p_uid) or exists (
    select 1 from nn_programs p
    where p.id = p_program and p.active
      and ((p.for_all and nn_has_train(p_uid))
           or exists (select 1 from nn_program_members m where m.program_id = p.id and m.user_id = p_uid)))
$$;
revoke all on function public.nn_can_see_program(uuid, uuid) from public, anon;
grant execute on function public.nn_can_see_program(uuid, uuid) to authenticated;

-- Everyone with an account (except you), with their name and whether they bought Train.
drop function if exists public.coach_train_members();
create function public.coach_train_members()
returns table (user_id uuid, display_name text, has_train boolean)
language sql stable security definer set search_path = public
as $$
  select u.id,
         coalesce(nullif(btrim(l.display_name), ''), nullif(btrim(u.raw_user_meta_data ->> 'display_name'), ''), 'Member ' || left(u.id::text, 4)),
         nn_has_train(u.id)
  from auth.users u left join streak_leaderboard l on l.user_id = u.id
  where nn_is_coach(auth.uid()) and u.id <> auth.uid()
  order by 2
  limit 2000
$$;
revoke all on function public.coach_train_members() from public, anon;
grant execute on function public.coach_train_members() to authenticated;
