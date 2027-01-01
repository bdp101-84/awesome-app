// Non Negotiables: web push reminders for people using the website or the home-screen app.
// (The iPhone and Android apps schedule their own reminders on the phone.)
//
// Jobs:
//   "key":  the app asks for the public key it needs to turn on notifications. The key pair is made here the
//           first time and kept in nn_push_config, which only this function can read.
//   "test": a signed-in person just turned reminders on; send them a "Reminders are on" notification.
//   "run":  Supabase Cron calls this every 15 minutes (see supabase-push.sql). Anyone whose non-negotiables
//           aren't done gets a nudge at noon and 5 PM if behind pace, at their reminder time, 9:30 PM and 11 PM.
//
// Secrets: none new (APP_ORIGIN is shared with the other functions). Turn OFF "Verify JWT" for this function:
// the cron job can't sign in. Requests are checked below instead.

const REQUIRED = 8;
const env = (k: string) => (globalThis as any).Deno?.env.get(k) || "";
function supabaseKey(name: string, legacy: string) {
  const raw = env(name);
  if (raw) { try { const k = JSON.parse(raw); if (k && typeof k.default === "string") return k.default; } catch { /* fall through */ } }
  return env(legacy);
}
const origins = () => env("APP_ORIGIN").split(",").map((s: string) => s.trim().replace(/\/+$/, "")).filter(Boolean);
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
  return await r.json() as Record<string, any>[];
}
async function signedInUser(req: Request) {
  const token = req.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token) return null;
  const r = await fetch(`${env("SUPABASE_URL")}/auth/v1/user`, { headers: { apikey: supabaseKey("SUPABASE_PUBLISHABLE_KEYS", "SUPABASE_ANON_KEY"), Authorization: `Bearer ${token}` } });
  if (!r.ok) return null;
  const u = await r.json();
  return u?.id ? String(u.id) : null;
}

// ---------------------------------------------------------------- web push (RFC 8291 + VAPID, WebCrypto only)
const enc = new TextEncoder();
export const b64u = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
export const unb64u = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
const cat = (...parts: Uint8Array[]) => { const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0)); let i = 0; for (const p of parts) { out.set(p, i); i += p.length; } return out; };

export async function makeVapidKeys() {
  const kp = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]) as CryptoKeyPair;
  const pub = new Uint8Array(await crypto.subtle.exportKey("raw", kp.publicKey));
  const jwk = await crypto.subtle.exportKey("jwk", kp.privateKey);
  return { publicKey: b64u(pub), privateJwk: JSON.stringify({ kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y, d: jwk.d }) };
}

async function hkdf(salt: Uint8Array, ikm: Uint8Array, info: Uint8Array, bytes: number) {
  const key = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, key, bytes * 8));
}

// Encrypts one message for one browser subscription (aes128gcm content coding).
export async function encryptPayload(p256dh: string, authSecret: string, plaintext: Uint8Array) {
  const uaPub = unb64u(p256dh), auth = unb64u(authSecret);
  const eph = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]) as CryptoKeyPair;
  const asPub = new Uint8Array(await crypto.subtle.exportKey("raw", eph.publicKey));
  const uaKey = await crypto.subtle.importKey("raw", uaPub, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey } as any, eph.privateKey, 256));
  const ikm = await hkdf(auth, shared, cat(enc.encode("WebPush: info\0"), uaPub, asPub), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, enc.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, enc.encode("Content-Encoding: nonce\0"), 12);
  const aes = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, aes, cat(plaintext, new Uint8Array([2]))));
  const rs = new Uint8Array([0, 0, 16, 0]); // record size 4096
  return cat(salt, rs, new Uint8Array([asPub.length]), asPub, sealed);
}

export async function vapidHeader(endpoint: string, publicKey: string, privateJwk: string, now = Date.now()) {
  const key = await crypto.subtle.importKey("jwk", { ...JSON.parse(privateJwk), ext: true }, { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  const head = b64u(enc.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const body = b64u(enc.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: "mailto:hello@nonnegotiablesapp.com" })));
  const sig = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, key, enc.encode(`${head}.${body}`)));
  return `vapid t=${head}.${body}.${b64u(sig)}, k=${publicKey}`;
}

type Sub = { endpoint: string; p256dh: string; auth: string };
type Keys = { publicKey: string; privateJwk: string };
async function sendPush(sub: Sub, keys: Keys, msg: { title: string; body: string; tag?: string; url?: string }) {
  const payload = await encryptPayload(sub.p256dh, sub.auth, enc.encode(JSON.stringify(msg)));
  const r = await fetch(sub.endpoint, {
    method: "POST",
    headers: { Authorization: await vapidHeader(sub.endpoint, keys.publicKey, keys.privateJwk), TTL: "3600", Urgency: "high", "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream" },
    body: payload
  });
  await r.body?.cancel();
  return r.status;
}

// ---------------------------------------------------------------- keys
async function config() {
  const rows = await dbRows("nn_push_config?id=eq.1&select=cron_key,vapid_public,vapid_private");
  if (!rows.length) throw new Error("Run supabase-push.sql first.");
  return rows[0];
}
async function keys(): Promise<Keys> {
  const c = await config();
  if (c.vapid_public && c.vapid_private) return { publicKey: c.vapid_public, privateJwk: c.vapid_private };
  const k = await makeVapidKeys();
  // Only fill an empty row, so two first visits at once can't leave mismatched keys.
  await db("nn_push_config?id=eq.1&vapid_public=is.null", { method: "PATCH", body: JSON.stringify({ vapid_public: k.publicKey, vapid_private: k.privateJwk }) });
  const again = await config();
  return { publicKey: again.vapid_public, privateJwk: again.vapid_private };
}

// ---------------------------------------------------------------- who gets a nudge, and when
export function localNow(tz: string, now: Date) {
  let parts: Record<string, string>;
  try {
    parts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: tz || "America/New_York", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now).map((p) => [p.type, p.value]));
  } catch { return localNow("America/New_York", now); }
  return { day: `${parts.year}-${parts.month}-${parts.day}`, minute: Number(parts.hour) * 60 + Number(parts.minute) };
}
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
function timeLeft(minute: number) {
  const m = 24 * 60 - minute;
  return m >= 120 ? `${Math.round(m / 60)} hours` : `${m} minutes`;
}
// The nudge (if any) to send now. Slots missed by more than 45 minutes are skipped, so turning reminders on
// at 8 PM doesn't send the noon one.
export function dueNudge(minute: number, done: number, remindAt: string, sent: string[]) {
  const [rh, rm] = (/^\d\d:\d\d$/.test(remindAt) ? remindAt : "19:00").split(":").map(Number), rt = rh * 60 + rm;
  const left = REQUIRED - done, slots: { key: string; at: number; title: string; body: string }[] = [];
  if (done < 3) slots.push({ key: "noon", at: 720, title: "You're falling behind", body: `${done} of ${REQUIRED} done, ${timeLeft(720)} left today. Knock out ${3 - done} more to get back on pace.` });
  if (done < 5) slots.push({ key: "afternoon", at: 1020, title: "You're falling behind", body: `${done} of ${REQUIRED} done, ${timeLeft(1020)} left today. Knock out ${5 - done} more to get back on pace.` });
  slots.push({ key: "reminder", at: rt, title: "Non Negotiables", body: `${plural(left, "non-negotiable")} left, ${timeLeft(rt)} to go. Your Viking is waiting.` });
  if (1290 > rt) slots.push({ key: "last", at: 1290, title: "Last call, Viking!", body: `${plural(left, "non-negotiable")} left and ${timeLeft(1290)} to go. Finish strong.` });
  if (1380 > rt) slots.push({ key: "final", at: 1380, title: "1 hour left!", body: `${plural(left, "non-negotiable")} still open. Finish now, or take a sick day to protect your streak.` });
  const due = slots.filter((s) => s.at <= minute && minute - s.at < 45 && !sent.includes(s.key)).sort((a, b) => a.at - b.at);
  return due.length ? { send: due[due.length - 1], mark: due.map((s) => s.key) } : null;
}

async function run() {
  const k = await keys(), now = new Date();
  const subs = await dbRows("nn_push_subs?enabled=is.true&select=endpoint,user_id,p256dh,auth,tz,remind_at,skip_days,sent&limit=5000");
  const plans = subs.map((s) => ({ s, ...localNow(s.tz, now) })).filter((p) => !(p.s.skip_days || []).includes(p.day));
  if (!plans.length) return { checked: subs.length, sent: 0 };
  const users = [...new Set(plans.map((p) => p.s.user_id))], days = [...new Set(plans.map((p) => p.day))];
  const inList = (a: string[]) => `(${a.map((x) => `"${x}"`).join(",")})`;
  const counts = new Map<string, number>(), frozen = new Set<string>();
  for (let i = 0; i < users.length; i += 200) {
    const u = inList(users.slice(i, i + 200)), d = inList(days);
    for (const c of await dbRows(`checkins?select=user_id,day&user_id=in.${u}&day=in.${d}&limit=100000`)) counts.set(`${c.user_id}|${c.day}`, (counts.get(`${c.user_id}|${c.day}`) || 0) + 1);
    for (const f of await dbRows(`freeze_days?select=user_id,day&user_id=in.${u}&day=in.${d}`)) frozen.add(`${f.user_id}|${f.day}`);
  }
  let sent = 0;
  for (const p of plans) {
    const id = `${p.s.user_id}|${p.day}`, done = counts.get(id) || 0;
    if (done >= REQUIRED || frozen.has(id)) continue;
    const already = p.s.sent?.day === p.day ? (p.s.sent.keys || []) : [];
    const n = dueNudge(p.minute, done, p.s.remind_at, already);
    if (!n) continue;
    const ep = encodeURIComponent(p.s.endpoint);
    await db(`nn_push_subs?endpoint=eq.${ep}`, { method: "PATCH", body: JSON.stringify({ sent: { day: p.day, keys: [...already, ...n.mark] } }) });
    try {
      const status = await sendPush(p.s as Sub, k, { title: n.send.title, body: n.send.body, tag: "daily-reminder" });
      if (status === 404 || status === 410) await db(`nn_push_subs?endpoint=eq.${ep}`, { method: "DELETE" });
      else if (status < 300) sent++;
      else console.warn("Push refused", status, new URL(p.s.endpoint).host);
    } catch (e) { console.warn("Push failed", e); }
  }
  return { checked: subs.length, sent };
}

export async function handler(req: Request) {
  if (req.headers.get("x-cron-key")) {
    try {
      const c = await config();
      if (req.headers.get("x-cron-key") !== c.cron_key) return json({ error: "Not allowed." }, 403);
      return json(await run(), 200);
    } catch (e) { console.error("Reminder run failed:", e); return json({ error: "Run failed." }, 500); }
  }
  const origin = req.headers.get("origin") || "";
  if (!origins().includes(origin)) return json({ error: "This app origin is not allowed." }, 403);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "POST") return json({ error: "Use POST." }, 405, origin);
  try {
    const body = await req.json().catch(() => ({}));
    if (body.action === "key") return json({ publicKey: (await keys()).publicKey }, 200, origin);
    if (body.action === "test") {
      const user = await signedInUser(req);
      if (!user) return json({ error: "Sign in first." }, 401, origin);
      const k = await keys();
      const subs = await dbRows(`nn_push_subs?user_id=eq.${user}&select=endpoint,p256dh,auth`);
      let ok = 0;
      for (const s of subs) { const st = await sendPush(s as Sub, k, { title: "Reminders are on ✅", body: "We'll nudge you if your non-negotiables aren't done. Skål!", tag: "welcome" }); if (st < 300) ok++; }
      return json({ sent: ok }, 200, origin);
    }
    if (body.action === "dm") {
      // Someone just sent a direct message: notify the other person. Only the newest message from this sender,
      // sent in the last 2 minutes, counts, so this can't be used to send anything else.
      const user = await signedInUser(req);
      if (!user) return json({ error: "Sign in first." }, 401, origin);
      const since = new Date(Date.now() - 120000).toISOString();
      const rows = await dbRows(`nn_dm_messages?or=(and(member_id.eq.${user},from_coach.is.false),and(coach_id.eq.${user},from_coach.is.true))&created_at=gt.${since}&order=id.desc&limit=1&select=id,member_id,coach_id,from_coach,body`);
      const m = rows[0]; if (!m) return json({ sent: 0 }, 200, origin);
      const to = m.from_coach ? m.member_id : m.coach_id;
      let title = "💬 COACH replied";
      if (!m.from_coach) {
        const n = await dbRows(`streak_leaderboard?user_id=eq.${m.member_id}&select=display_name`).catch(() => []);
        title = `💬 New message from ${(n[0]?.display_name || "a client").slice(0, 40)}`;
      }
      const text = String(m.body || ""), preview = text.length > 120 ? `${text.slice(0, 117)}…` : text;
      const k = await keys();
      const subs = await dbRows(`nn_push_subs?user_id=eq.${to}&enabled=is.true&select=endpoint,p256dh,auth`);
      let ok = 0;
      for (const sub of subs) { const st = await sendPush(sub as Sub, k, { title, body: preview, tag: `dm-${m.member_id}`, url: m.from_coach ? "./#coach" : "./#train" }); if (st < 300) ok++; }
      return json({ sent: ok }, 200, origin);
    }
    return json({ error: "Unknown action." }, 400, origin);
  } catch (e) { console.error("Push request failed:", e); return json({ error: "Reminders are busy. Try again in a minute." }, 502, origin); }
}

if ((globalThis as any).Deno?.serve) (globalThis as any).Deno.serve(handler);
