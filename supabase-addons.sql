-- Non Negotiables: "Level up" add-on interest (coach check-ins, consults, workout programs, meal plans).
-- Paste all of this into Supabase > SQL Editor > New snippet, then click Run.
-- Safe to run more than once. Nobody is charged: this only records who is interested and what they'd pay.

create table if not exists public.nn_interest (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  addon text not null,
  price text check (char_length(price) <= 40),
  note text check (char_length(note) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, addon)
);

-- Which add-ons exist (re-run safely when this list changes).
alter table public.nn_interest drop constraint if exists nn_interest_addon_check;
alter table public.nn_interest add constraint nn_interest_addon_check
  check (addon in ('coach-weekly', 'consult-monthly', 'programs', 'meals', 'bundle'));

alter table public.nn_interest enable row level security;

drop policy if exists "Users add their own interest" on public.nn_interest;
create policy "Users add their own interest" on public.nn_interest
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "Users change their own interest" on public.nn_interest;
create policy "Users change their own interest" on public.nn_interest
  for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

drop policy if exists "Users read their own interest" on public.nn_interest;
create policy "Users read their own interest" on public.nn_interest
  for select to authenticated using (user_id = auth.uid());

drop policy if exists "Users remove their own interest" on public.nn_interest;
create policy "Users remove their own interest" on public.nn_interest
  for delete to authenticated using (user_id = auth.uid());

revoke all on public.nn_interest from anon;
grant select, insert, update, delete on public.nn_interest to authenticated;

-- Summary: how many people want each add-on, and whether they'd pay the price.
drop view if exists public.nn_interest_summary;
create view public.nn_interest_summary with (security_invoker = true) as
select
  case addon when 'coach-weekly' then 'Weekly coach check-ins' when 'consult-monthly' then 'Monthly 1-on-1 consult'
             when 'programs' then 'Workout programs' when 'meals' then 'Meal plans' else 'Full bundle' end as add_on,
  count(*) as people,
  coalesce(price, 'No answer') as would_pay
from public.nn_interest
group by addon, coalesce(price, 'No answer')
order by addon, people desc;

revoke all on public.nn_interest_summary from anon;
grant select on public.nn_interest_summary to authenticated;

-- HOW TO READ IT (run in the SQL Editor):
--   select * from nn_interest_summary;
--   select addon, price, note, updated_at from nn_interest where note is not null order by updated_at desc;
