-- Non Negotiables: Train promo codes. Run after supabase-train.sql.
-- Paste all of this into Supabase > SQL Editor > New query, then click Run. Safe to run more than once.
-- Train is $100/month. A code sets the monthly price; Stripe charges that price every month.
--   GOFMEMBER: 50% off, $50/month
--   GOFCLIENT: 75% off, $25/month
-- To turn a code off later: update public.nn_promo_codes set active = false where code = 'GOFCLIENT';

insert into public.nn_promo_codes (code, product, price_cents, note) values
  ('GOFMEMBER', 'programs', 5000, 'Gym members: Train 50% off ($50/month)'),
  ('GOFCLIENT', 'programs', 2500, 'Clients: Train 75% off ($25/month)')
on conflict (code) do update set product = excluded.product, price_cents = excluded.price_cents, note = excluded.note, active = true;
