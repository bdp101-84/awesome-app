-- Non Negotiables: who can use the Train tab (workout programs add-on), and promo codes.
-- Paste all of this into Supabase > SQL Editor > New snippet, then click Run. Safe to run more than once.
--
-- * The app asks the server "does this account have Train?". Only you (in Supabase) can grant it,
--   until payments are connected; then the payment system will grant it the same way.
-- * Promo codes live only on the server, so nobody can read them from the app.

-- ------------------------------------------------------------------ access
create table if not exists public.nn_entitlements (
  user_id uuid not null references auth.users (id) on delete cascade,
  product text not null check (product in ('programs', 'bundle')),
  active_until timestamptz,             -- empty = no end date
  note text check (char_length(note) <= 200),
  created_at timestamptz not null default now(),
  primary key (user_id, product)
);
alter table public.nn_entitlements enable row level security;

-- People can see their own access, but can't give it to themselves (no insert/update policies).
drop policy if exists "entitlements: read own" on public.nn_entitlements;
create policy "entitlements: read own" on public.nn_entitlements
  for select to authenticated using (auth.uid() = user_id);
revoke all on public.nn_entitlements from anon;
revoke insert, update, delete on public.nn_entitlements from authenticated;
grant select on public.nn_entitlements to authenticated;

create or replace function public.my_train_access()
returns boolean language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from nn_entitlements e
    where e.user_id = auth.uid() and e.product in ('programs', 'bundle')
      and (e.active_until is null or e.active_until > now()))
$$;
revoke all on function public.my_train_access() from public, anon;
grant execute on function public.my_train_access() to authenticated;

-- ------------------------------------------------------------------ promo codes
create table if not exists public.nn_promo_codes (
  code text primary key check (code = upper(code)),
  product text not null check (product in ('programs', 'bundle')),
  price_cents int not null check (price_cents >= 0),
  active boolean not null default true,
  note text
);
alter table public.nn_promo_codes enable row level security;
-- No policies: the app can't read this table. It can only ask check_promo_code about one code.
revoke all on public.nn_promo_codes from anon, authenticated;

insert into public.nn_promo_codes (code, product, price_cents, note)
values ('GOFFAM', 'programs', 1000, 'Members: Train for $10/month on top of the app')
on conflict (code) do update set product = excluded.product, price_cents = excluded.price_cents, active = true;

create or replace function public.check_promo_code(p_code text, p_product text)
returns int language sql stable security definer set search_path = public
as $$
  select price_cents from nn_promo_codes
  where code = upper(trim(p_code)) and product = p_product and active
$$;
revoke all on function public.check_promo_code(text, text) from public, anon;
grant execute on function public.check_promo_code(text, text) to authenticated;

-- ------------------------------------------------------------------ how to give someone Train (including yourself)
-- Replace the email, then run just this line:
--   insert into public.nn_entitlements (user_id, product, note)
--   select id, 'programs', 'granted by hand' from auth.users where email = 'person@example.com'
--   on conflict do nothing;
-- To take it away:
--   delete from public.nn_entitlements where product = 'programs'
--     and user_id = (select id from auth.users where email = 'person@example.com');
