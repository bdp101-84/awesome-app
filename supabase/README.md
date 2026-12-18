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
