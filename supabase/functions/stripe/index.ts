// Non Negotiables: Stripe payments.
// One function does three jobs:
//   1. "checkout": the signed-in app asks for a Stripe Checkout page for one product. Prices live here, not in the app.
//   2. "portal":   the signed-in app asks for the Stripe page where a member can cancel or change their card.
//   3. webhook:    Stripe tells us a subscription started, renewed or ended, and we unlock or lock that product.
// Secrets (Supabase > Edge Functions > Secrets): STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, APP_ORIGIN.
// Turn OFF "Verify JWT" for this function: Stripe can't sign in. The app requests are checked below instead.

const PRODUCTS: Record<string, { name: string; cents: number }> = {
  "member": { name: "Non Negotiables membership", cents: 999 },
  "coach-weekly": { name: "Weekly coach check-ins", cents: 500 },
  "consult-monthly": { name: "Monthly 1-on-1 consult", cents: 10000 },
  "programs": { name: "Workout programs + Train tab", cents: 10000 },
  "meals": { name: "Meal plans", cents: 10000 },
  "nutrition": { name: "Nutrition tracker", cents: 999 },
  "bundle": { name: "The full Viking bundle", cents: 20000 }
};
const ACTIVE = new Set(["active", "trialing", "past_due"]);
const TRIAL_DAYS = 7;
const GRACE_MS = 2 * 864e5; // keep access 2 days past the renewal date while Stripe retries a card

const env = (k: string) => Deno.env.get(k) || "";
function supabaseKey(name: string, legacy: string) {
  const raw = env(name);
  if (raw) { try { const k = JSON.parse(raw); if (k && typeof k.default === "string") return k.default; } catch { /* fall through */ } }
  return env(legacy);
}
const origins = () => env("APP_ORIGIN").split(",").map((s) => s.trim().replace(/\/+$/, "")).filter(Boolean);

function cors(origin: string) {
  return { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin" };
}
function json(body: unknown, status: number, origin = "") {
  return new Response(JSON.stringify(body), { status, headers: { ...(origin ? cors(origin) : {}), "Content-Type": "application/json; charset=utf-8" } });
}

// ---------------------------------------------------------------- Supabase (REST, with the server key)
function db(path: string, init: RequestInit = {}) {
  const key = supabaseKey("SUPABASE_SECRET_KEYS", "SUPABASE_SERVICE_ROLE_KEY");
  const headers: Record<string, string> = { apikey: key, "Content-Type": "application/json", ...(init.headers as Record<string, string> || {}) };
  if (!key.startsWith("sb_")) headers.Authorization = `Bearer ${key}`;
  return fetch(`${env("SUPABASE_URL")}/rest/v1/${path}`, { ...init, headers });
}
async function dbRows(path: string) {
  const r = await db(path);
  if (!r.ok) throw new Error(`db ${r.status} ${await r.text()}`);
  return await r.json() as Record<string, unknown>[];
}
async function signedInUser(req: Request) {
  const token = req.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return null;
  const r = await fetch(`${env("SUPABASE_URL")}/auth/v1/user`, { headers: { apikey: supabaseKey("SUPABASE_PUBLISHABLE_KEYS", "SUPABASE_ANON_KEY"), Authorization: `Bearer ${token}` } });
  if (!r.ok) return null;
  const u = await r.json();
  return u?.id ? { id: String(u.id), email: typeof u.email === "string" ? u.email : "" } : null;
}

// ---------------------------------------------------------------- Stripe (REST)
function form(obj: Record<string, unknown>, prefix = "", out = new URLSearchParams()) {
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null || v === "") continue;
    const key = prefix ? `${prefix}[${k}]` : k;
    if (typeof v === "object") form(v as Record<string, unknown>, key, out); else out.append(key, String(v));
  }
  return out;
}
async function stripe(method: string, path: string, params?: Record<string, unknown>) {
  const r = await fetch(`https://api.stripe.com/v1/${path}`, {
    method,
    headers: { Authorization: `Bearer ${env("STRIPE_SECRET_KEY")}`, ...(params ? { "Content-Type": "application/x-www-form-urlencoded" } : {}) },
    body: params ? form(params) : undefined
  });
  const data = await r.json();
  if (!r.ok) throw new Error(`stripe ${r.status} ${data?.error?.message || ""}`);
  return data;
}

async function verifyStripeSignature(payload: string, header: string, secret: string, now = Date.now()) {
  const parts = header.split(",").map((p) => p.split("=", 2));
  const t = parts.find(([k]) => k === "t")?.[1];
  const sigs = parts.filter(([k]) => k === "v1").map(([, v]) => v);
  if (!t || !sigs.length || Math.abs(now / 1000 - Number(t)) > 300) return false;
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const mac = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(`${t}.${payload}`)));
  const hex = [...mac].map((b) => b.toString(16).padStart(2, "0")).join("");
  return sigs.some((s) => s.length === hex.length && [...s].reduce((d, c, i) => d | (c.charCodeAt(0) ^ hex.charCodeAt(i)), 0) === 0);
}

// Make the database match one Stripe subscription.
async function syncSubscription(subId: string) {
  const sub = await stripe("GET", `subscriptions/${encodeURIComponent(subId)}`);
  const userId = sub?.metadata?.user_id, product = sub?.metadata?.product;
  if (!userId || !PRODUCTS[product]) return "skipped";
  if (ACTIVE.has(sub.status)) {
    const end = Number(sub.current_period_end || sub.items?.data?.[0]?.current_period_end || 0);
    const until = new Date((end ? end * 1000 : Date.now() + 31 * 864e5) + GRACE_MS).toISOString();
    const r = await db("nn_entitlements?on_conflict=user_id,product", {
      method: "POST", headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify({ user_id: userId, product, active_until: until, stripe_subscription_id: sub.id, note: "Stripe" })
    });
    if (!r.ok) throw new Error(`grant ${r.status} ${await r.text()}`);
    return "granted";
  }
  // Ended. Only lock access that came from this subscription, never a hand-given grant.
  const r = await db(`nn_entitlements?user_id=eq.${userId}&product=eq.${encodeURIComponent(product)}&stripe_subscription_id=eq.${encodeURIComponent(sub.id)}`, {
    method: "PATCH", headers: { Prefer: "return=minimal" }, body: JSON.stringify({ active_until: new Date().toISOString() })
  });
  if (!r.ok) throw new Error(`lock ${r.status} ${await r.text()}`);
  return "locked";
}

function subscriptionOf(event: { type: string; data: { object: Record<string, any> } }) {
  const o = event.data.object;
  if (event.type === "checkout.session.completed") return o.subscription;
  if (event.type.startsWith("customer.subscription.")) return o.id;
  if (event.type.startsWith("invoice.")) return o.subscription || o.parent?.subscription_details?.subscription;
  return null;
}

async function handleWebhook(req: Request) {
  const payload = await req.text();
  const ok = await verifyStripeSignature(payload, req.headers.get("stripe-signature") || "", env("STRIPE_WEBHOOK_SECRET"));
  if (!ok) return json({ error: "Bad signature" }, 400);
  const event = JSON.parse(payload);
  const subId = subscriptionOf(event);
  if (!subId || typeof subId !== "string") return json({ received: true }, 200);
  try { return json({ received: true, result: await syncSubscription(subId) }, 200); }
  catch (e) { console.error("Webhook sync failed:", e); return json({ error: "Sync failed" }, 500); } // Stripe will retry
}

// ---------------------------------------------------------------- app requests
async function customerFor(user: { id: string; email: string }) {
  const rows = await dbRows(`nn_stripe_customers?user_id=eq.${user.id}&select=customer_id`);
  if (rows[0]?.customer_id) return String(rows[0].customer_id);
  const c = await stripe("POST", "customers", { email: user.email, metadata: { user_id: user.id } });
  const r = await db("nn_stripe_customers?on_conflict=user_id", { method: "POST", headers: { Prefer: "resolution=ignore-duplicates,return=minimal" }, body: JSON.stringify({ user_id: user.id, customer_id: c.id }) });
  if (!r.ok) throw new Error(`customer save ${r.status}`);
  return String((await dbRows(`nn_stripe_customers?user_id=eq.${user.id}&select=customer_id`))[0]?.customer_id || c.id);
}

function safeReturn(url: unknown) {
  if (typeof url !== "string" || url.length > 500) return null;
  try { const u = new URL(url); return origins().includes(u.origin) && u.protocol === "https:" ? `${u.origin}${u.pathname}` : null; } catch { return null; }
}

async function handleApp(req: Request, origin: string) {
  if (!env("STRIPE_SECRET_KEY") || !env("SUPABASE_URL")) return json({ error: "Payments aren't set up yet." }, 503, origin);
  const user = await signedInUser(req);
  if (!user) return json({ error: "Sign in first." }, 401, origin);
  let body: Record<string, unknown>;
  try { body = JSON.parse((await req.text()).slice(0, 4000)); } catch { return json({ error: "Bad request." }, 400, origin); }
  // Delete my account (Apple requires this): stop any Stripe subscriptions so nobody is billed again,
  // then delete the sign-in. All their app data is removed with it (every table cascades on delete).
  if (body.action === "delete_account") {
    if ((await dbRows(`nn_coaches?user_id=eq.${user.id}&select=user_id`))[0]) return json({ error: "The coach account can't be deleted from the app." }, 403, origin);
    const rows = await dbRows(`nn_stripe_customers?user_id=eq.${user.id}&select=customer_id`);
    for (const row of rows) {
      const list = await stripe("GET", `subscriptions?customer=${encodeURIComponent(String(row.customer_id))}&status=all&limit=100`);
      for (const sub of list?.data || []) if (ACTIVE.has(sub.status) || sub.status === "incomplete" || sub.status === "unpaid") await stripe("DELETE", `subscriptions/${sub.id}`);
    }
    const key = supabaseKey("SUPABASE_SECRET_KEYS", "SUPABASE_SERVICE_ROLE_KEY");
    const r = await fetch(`${env("SUPABASE_URL")}/auth/v1/admin/users/${user.id}`, { method: "DELETE", headers: { apikey: key, ...(key.startsWith("sb_") ? {} : { Authorization: `Bearer ${key}` }) } });
    if (!r.ok) { console.error("delete user", r.status, await r.text()); return json({ error: "Couldn't delete the account. Try again in a minute." }, 500, origin); }
    return json({ deleted: true }, 200, origin);
  }

  const back = safeReturn(body.return_url);
  if (!back) return json({ error: "Bad return address." }, 400, origin);

  if (body.action === "portal") {
    const rows = await dbRows(`nn_stripe_customers?user_id=eq.${user.id}&select=customer_id`);
    if (!rows[0]) return json({ error: "No subscriptions on this account yet." }, 404, origin);
    const s = await stripe("POST", "billing_portal/sessions", { customer: rows[0].customer_id, return_url: back });
    return json({ url: s.url }, 200, origin);
  }

  // Ask Stripe directly for this person's subscriptions (doesn't wait for the webhook).
  if (body.action === "sync") {
    const rows = await dbRows(`nn_stripe_customers?user_id=eq.${user.id}&select=customer_id`);
    if (!rows[0]) return json({ synced: 0 }, 200, origin);
    const list = await stripe("GET", `subscriptions?customer=${encodeURIComponent(String(rows[0].customer_id))}&status=all&limit=20`);
    let synced = 0;
    for (const sub of list?.data || []) if (sub?.metadata?.user_id === user.id) { await syncSubscription(sub.id); synced++; }
    return json({ synced }, 200, origin);
  }

  if (body.action !== "checkout") return json({ error: "Unknown action." }, 400, origin);
  const product = String(body.product || ""), item = PRODUCTS[product];
  if (!item) return json({ error: "Unknown product." }, 400, origin);
  const now = new Date().toISOString();
  const owned = await dbRows(`nn_entitlements?user_id=eq.${user.id}&product=eq.${encodeURIComponent(product)}&or=(active_until.is.null,active_until.gt.${now})&select=product`);
  if (owned.length) return json({ error: "You already have this.", owned: true }, 409, origin);

  let cents = item.cents, promo = "";
  if (typeof body.promo === "string" && body.promo.trim()) {
    promo = body.promo.trim().toUpperCase().slice(0, 40);
    const p = await dbRows(`nn_promo_codes?code=eq.${encodeURIComponent(promo)}&product=eq.${encodeURIComponent(product)}&active=is.true&select=price_cents`);
    if (!p.length) return json({ error: "That code isn't valid." }, 400, origin);
    cents = Number(p[0].price_cents);
  }
  // Membership: 7 days free the first time, card taken now, then monthly. One trial per account.
  let trial: Record<string, unknown> | undefined;
  if (product === "member") {
    const before = await dbRows(`nn_entitlements?user_id=eq.${user.id}&product=eq.member&stripe_subscription_id=not.is.null&select=product`);
    if (!before.length) trial = { trial_period_days: TRIAL_DAYS, trial_settings: { end_behavior: { missing_payment_method: "cancel" } } };
  }
  const meta = { user_id: user.id, product, promo };
  const session = await stripe("POST", "checkout/sessions", {
    payment_method_collection: "always",
    mode: "subscription",
    customer: await customerFor(user),
    client_reference_id: user.id,
    line_items: { 0: { quantity: 1, price_data: { currency: "usd", unit_amount: cents, recurring: { interval: "month" }, product_data: { name: promo ? `${item.name} (${promo})` : item.name } } } },
    subscription_data: { metadata: meta, ...(trial || {}) },
    metadata: meta,
    success_url: `${back}?paid=${encodeURIComponent(product)}`,
    cancel_url: `${back}?checkout=cancelled`
  });
  return json({ url: session.url }, 200, origin);
}

export async function handler(req: Request) {
  if (req.headers.get("stripe-signature")) {
    if (req.method !== "POST") return json({ error: "Use POST." }, 405);
    return handleWebhook(req);
  }
  const origin = req.headers.get("origin") || "";
  // The iPhone app runs at capacitor://localhost and the Android app at https://localhost. They can't buy here
  // (checkout needs a website return address), but they can sync and delete the account.
  if (!origins().includes(origin) && !["capacitor://localhost", "https://localhost"].includes(origin)) return json({ error: "This app origin is not allowed." }, 403);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "POST") return json({ error: "Use POST." }, 405, origin);
  try { return await handleApp(req, origin); }
  catch (e) { console.error("Payment request failed:", e); return json({ error: "Payments are busy. Try again in a minute." }, 502, origin); }
}

Deno.serve(handler);
