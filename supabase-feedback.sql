-- Non Negotiables: check-in feedback (day 1, 30, 90, 180, 365).
-- Paste all of this into Supabase > SQL Editor > New snippet, then click Run.
-- Safe to run more than once.

create table if not exists public.nn_feedback (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  milestone int not null check (milestone in (0, 30, 90, 180, 365)),
  ratings jsonb not null default '{}'::jsonb check (jsonb_typeof(ratings) = 'object'),
  answers jsonb not null default '[]'::jsonb check (jsonb_typeof(answers) = 'array'),
  feel text,
  expectations text,
  nps int check (nps between 0 and 10),
  worth_it text,
  story_ok boolean not null default false,
  habit_stats jsonb not null default '{}'::jsonb check (jsonb_typeof(habit_stats) = 'object'),
  created_at timestamptz not null default now(),
  unique (user_id, milestone),
  check (pg_column_size(ratings) + pg_column_size(answers) < 32000)
);

alter table public.nn_feedback add column if not exists habit_stats jsonb not null default '{}'::jsonb;

alter table public.nn_feedback enable row level security;

drop policy if exists "Users add their own feedback" on public.nn_feedback;
create policy "Users add their own feedback" on public.nn_feedback
  for insert to authenticated with check (user_id = auth.uid());

drop policy if exists "Users read their own feedback" on public.nn_feedback;
create policy "Users read their own feedback" on public.nn_feedback
  for select to authenticated using (user_id = auth.uid());

revoke all on public.nn_feedback from anon;
grant select, insert on public.nn_feedback to authenticated;

-- Progress summary: % of habits done (last 30 days) and average 1-5 life ratings at each check-in.
-- In the app, people only see their own rows. In the SQL Editor (as the owner) you see everyone.
drop view if exists public.nn_impact;
create view public.nn_impact with (security_invoker = true) as
select
  case milestone when 0 then 'Day 1' when 30 then '30 days' when 90 then '90 days'
                 when 180 then '6 months' else '1 year' end as checkin,
  milestone,
  count(*) as people,
  round(avg((habit_stats->>'overall')::numeric), 0) as pct_habits_done,
  round(avg((ratings->>'Energy')::numeric), 2)        as energy,
  round(avg((ratings->>'Sleep')::numeric), 2)         as sleep,
  round(avg((ratings->>'Mood')::numeric), 2)          as mood,
  round(avg((ratings->>'Confidence')::numeric), 2)    as confidence,
  round(avg((ratings->>'Calm')::numeric), 2)          as calm,
  round(avg((ratings->>'Fitness')::numeric), 2)       as fitness,
  round(avg((ratings->>'Focus')::numeric), 2)         as focus,
  round(avg((ratings->>'Relationships')::numeric), 2) as relationships,
  round(100.0 * avg(case when feel in ('A bit better', 'Much better') then 1 else 0 end) filter (where feel is not null), 0) as pct_feel_better,
  round(100.0 * avg(case when expectations in ('Exceeded them', 'Blew them away') then 1 else 0 end) filter (where expectations is not null), 0) as pct_exceeded,
  round(100.0 * (avg(case when nps >= 9 then 1 else 0 end) filter (where nps is not null)
               - avg(case when nps <= 6 then 1 else 0 end) filter (where nps is not null)), 0) as nps_score
from public.nn_feedback
group by milestone
order by milestone;

revoke all on public.nn_impact from anon;
grant select on public.nn_impact to authenticated;

-- HOW TO READ YOUR FEEDBACK (run these one at a time in the SQL Editor):
--
-- 1) Are habits sticking and lives changing? Averages at each check-in:
--      select * from nn_impact;
--
-- 2) Stories people said you can share:
--      select milestone, answers, created_at from nn_feedback where story_ok order by created_at desc;
--
-- 3) Everything, newest first:
--      select * from nn_feedback order by created_at desc;
