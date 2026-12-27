-- Fix: "permission denied for table checkins" (and the same for freeze days, reward claims, week plan).
-- Row-level security still decides WHICH rows each person can see; this only lets signed-in users use the tables at all.
-- Safe to run more than once.
grant select, insert, delete on public.checkins to authenticated;
grant select, insert, delete on public.freeze_days to authenticated;
grant select, insert on public.reward_claims to authenticated;
grant select, insert, update, delete on public.nn_week_plan to authenticated;
grant select, insert, update, delete on public.checkins, public.freeze_days, public.reward_claims, public.nn_week_plan to service_role;
