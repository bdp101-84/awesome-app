-- Non Negotiables: allow 2 required days a week (Beginner level).
-- Paste all of this into Supabase > SQL Editor > New query, then click Run. Safe to run more than once.
-- Before this, the minimum was 3 days. Levels in the app: Beginner 2-3 days, Intermediate 3-4, Advanced 5-6.

alter table public.nn_week_plan drop constraint if exists nn_week_days_valid;
alter table public.nn_week_plan add constraint nn_week_days_valid check (
  days <@ array[0, 1, 2, 3, 4, 5, 6]::smallint[]
  and public.nn_distinct_days(days) >= 2
);
