# Claude chat setup

The browser calls the `claude-chat` Supabase Edge Function with the signed-in user's session. The function verifies the user, checks a 50-message daily quota, and calls Anthropic. Only the text submitted in chat is sent to Anthropic; the app does not attach habit or task data. The Anthropic key and Supabase secret key stay in the Edge Function environment; neither belongs in `index.html` or GitHub.

## 1. Set Edge Function secrets

In the Supabase Dashboard, open **Edge Functions → Secrets** and add:

- `ANTHROPIC_API_KEY`: your Anthropic API key.
- `APP_ORIGIN`: the exact HTTPS origin serving Non Negotiables Habit Tracker, with no path or trailing slash. For a GitHub Pages project site, this is usually `https://bdp101-84.github.io`; use your actual site origin if it differs.

Supabase provides the function with its project URL and publishable/secret API keys. The function supports both the current `SUPABASE_PUBLISHABLE_KEYS` / `SUPABASE_SECRET_KEYS` variables and the legacy anon/service-role variables. Never copy a Supabase secret/service-role key into the page.

## 2. Run the database setup

Run the full [`supabase-schema.sql`](../supabase-schema.sql) file in the Supabase SQL Editor. It creates the private usage table and quota function used by chat, in addition to the leaderboard schema. Only the server function can access usage records.

## 3. Deploy the Edge Function

Install and authenticate the Supabase CLI, then link this folder to your Supabase project. `supabase/config.toml` keeps JWT verification enabled for the function:

```sh
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase functions deploy claude-chat
```

Keep JWT verification enabled (the default). The function also verifies the user's session itself.

## 4. Configure the page and sign in

In `index.html`, replace `YOUR_SUPABASE_PROJECT_URL` and `YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY` with the project URL and publishable key from Supabase **Project Settings → API**. These are client-side values; do not use a secret/service-role key here.

Serve Non Negotiables Habit Tracker over HTTPS from the same origin configured in `APP_ORIGIN`. Create or sign into an account in the leaderboard section; joining the leaderboard is not required to chat. After confirming the account if email confirmation is enabled, choose a model and send a message.

Chat history is kept in page memory and clears when the page reloads. Messages are sent to Anthropic for a reply. The server allows up to 50 requests per signed-in user per UTC day and limits message size and conversation length. Configure any Anthropic spend controls available to your account as an additional safeguard.

# Stripe payments setup

The website sells the membership and add-ons through Stripe Checkout. The `stripe` Edge Function holds the prices, creates checkout and billing-portal pages for the signed-in user, and receives Stripe webhooks that unlock or lock products in `nn_entitlements`. The iPhone and Android apps don't show web checkout; anyone who paid on the web is unlocked there too.

1. Run [`supabase-stripe.sql`](../supabase-stripe.sql) in the SQL Editor.
2. Create the `stripe` Edge Function from `supabase/functions/stripe/index.ts` and turn **off** JWT verification for it (Stripe can't sign in; the function checks app users and Stripe signatures itself).
3. Add secrets: `STRIPE_SECRET_KEY` (Stripe → Developers → API keys) and, after step 4, `STRIPE_WEBHOOK_SECRET`. `APP_ORIGIN` may list several origins separated by commas (for example the GitHub Pages origin and your own domain).
4. In Stripe → Developers → Webhooks, add the endpoint `https://YOUR_PROJECT_REF.supabase.co/functions/v1/stripe` with the events `checkout.session.completed`, `customer.subscription.created`, `customer.subscription.updated`, `customer.subscription.deleted` and `invoice.paid`. Copy its signing secret into `STRIPE_WEBHOOK_SECRET`.
5. In Stripe → Settings → Billing → Customer portal, save the settings once so members can cancel and update cards.

Never put a Stripe secret key or webhook secret in `index.html` or GitHub.

# Accounts, free trial and cloud backup

Everyone signs up before using the app. New members start a 7-day free trial in Stripe Checkout (card taken now, $9.99/month after, one trial per account); coaches and members given access by hand skip it. The whole tracker is backed up to `nn_backups`, readable only by its owner.

1. Run [`supabase-membership.sql`](../supabase-membership.sql) in the SQL Editor (after `supabase-stripe.sql`).
2. Redeploy the `stripe` Edge Function with the latest `supabase/functions/stripe/index.ts`.
3. In Authentication → URL Configuration, set the Site URL to the app's address so confirmation and password-reset emails open the app.
4. Optional: in Stripe → Settings → Billing → Subscriptions and emails, turn on the reminder email before a free trial ends.

# Shout-outs and rewards

Run [`supabase-shoutouts.sql`](../supabase-shoutouts.sql) after `supabase-verified.sql` and `supabase-week.sql`.
Shout-outs are automatic at a 7-day streak, 30 days, then every 30 days; they appear on the Ranks tab wall.
The sticker pack (180-day streak, 20,000 points) and T-shirt (365-day streak, 40,000 points) are redeemed in the app with a shipping address.
Point costs and days live in `nn_reward_rule` (SQL) and `REWARDS` (js/app.js); keep them in step. The end of the SQL file has ready-made queries for the shout-out list and rewards to mail.

# Phone apps

- iPhone: `npm run ios`, then run in Xcode. Apple Health needs the HealthKit capability (already set in `ios/App/App/App.entitlements`).
- Android: `npm run android`, then run in Android Studio. Needs Node 24+ and Android Studio installed.
- Before the Play Store: the Health plugin adds Health Connect permissions on Android. Either add Health Connect support or remove those permissions, or Google will ask why they're there.

# Push reminders (website and home-screen app)

The iPhone and Android apps schedule reminders on the phone. On the website, and in the app added to an iPhone home screen (iOS 16.4+), the server sends them as web push notifications, so they arrive even when the app is closed.

1. Run [`supabase-push.sql`](../supabase-push.sql) in the SQL Editor. It turns on Cron, makes the private tables and runs the reminder job every 15 minutes.
2. Create the `push-reminders` Edge Function from `supabase/functions/push-reminders/index.ts` and turn **off** JWT verification (the cron job can't sign in; the function checks a private key from the database instead). No new secrets: it uses `APP_ORIGIN`, and makes its own push keys the first time.
3. In the app: Settings > Allow phone/desktop notifications. You should get a "Reminders are on" notification.
