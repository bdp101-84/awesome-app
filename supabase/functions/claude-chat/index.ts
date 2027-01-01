import { createClient } from "npm:@supabase/supabase-js@2";

const MODEL_IDS = new Set([
  "claude-opus-5-5",
  "claude-fable-5-2",
  "claude-sonnet-5-5",
  "claude-haiku-5-5",
  "claude-mythos-5-2",
  "claude-mythos-5-1",
  "claude-mythos-5",
  "claude-fable-5-1",
  "claude-fable-5",
  "claude-opus-5",
  "claude-opus-4-8",
  "claude-opus-4-7",
  "claude-opus-4-6",
  "claude-opus-4-5",
  "claude-sonnet-5",
  "claude-sonnet-4-6",
  "claude-haiku-4-5"
]);

const DAILY_MESSAGE_LIMIT = 50;
const MAX_MESSAGES = 20;
const MAX_MESSAGE_LENGTH = 4000;
const MAX_TOTAL_LENGTH = 20000;
const MAX_BODY_BYTES = 32000;
// Food photos (Nutrition tracker add-on): one small picture per request, read and never stored.
const FOOD_MAX_BODY_BYTES = 1500000;
const FOOD_DAILY_LIMIT = 25;
const FOOD_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const FOOD_PROMPT = `You estimate nutrition from a photo of food for a habit-tracking app.
List each food you can see with a realistic portion. Estimate calories and grams of protein, carbs and fat.
If the person added a note, trust it for what the food is and how much.
If the photo shows no food, return an empty list.
Reply with JSON only, no other text, in exactly this shape:
{"items":[{"name":"Grilled chicken breast","portion":"about 6 oz","calories":280,"protein":52,"carbs":0,"fat":6}],"note":"one short tip or caveat, or empty"}`;

function num(v: unknown) { const n = Math.round(Number(v)); return Number.isFinite(n) && n >= 0 && n < 10000 ? n : 0; }
function parseFoodReply(text: string) {
  const start = text.indexOf("{"), end = text.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    const raw = JSON.parse(text.slice(start, end + 1));
    if (!isRecord(raw) || !Array.isArray(raw.items)) return null;
    const items = raw.items.filter(isRecord).slice(0, 12).map((it) => ({
      name: String(it.name || "Food").slice(0, 60), portion: String(it.portion || "").slice(0, 40),
      calories: num(it.calories), protein: num(it.protein), carbs: num(it.carbs), fat: num(it.fat)
    }));
    return { items, note: typeof raw.note === "string" ? raw.note.slice(0, 200) : "" };
  } catch { return null; }
}

function getDefaultSupabaseKey(variableName: string, legacyVariableName: string) {
  const rawKeys = Deno.env.get(variableName);
  if (rawKeys) {
    try {
      const keys: unknown = JSON.parse(rawKeys);
      if (isRecord(keys) && typeof keys.default === "string") return keys.default;
    } catch {
      console.error(`${variableName} is not valid JSON.`);
    }
  }
  return Deno.env.get(legacyVariableName) || "";
}

type ChatMessage = {
  role: "user" | "assistant";
  content: string;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function corsHeaders(origin: string) {
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin"
  };
}

function jsonResponse(body: Record<string, unknown>, status: number, origin: string) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders(origin),
      "Content-Type": "application/json; charset=utf-8"
    }
  });
}

function validateMessages(value: unknown): ChatMessage[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > MAX_MESSAGES || value.length % 2 !== 1) {
    return null;
  }

  const messages: ChatMessage[] = [];
  let totalLength = 0;
  for (let index = 0; index < value.length; index += 1) {
    const message: unknown = value[index];
    const expectedRole: ChatMessage["role"] = index % 2 === 0 ? "user" : "assistant";
    if (
      !isRecord(message) ||
      message.role !== expectedRole ||
      typeof message.content !== "string"
    ) {
      return null;
    }

    const content = message.content.trim();
    if (!content || content.length > MAX_MESSAGE_LENGTH) return null;
    totalLength += content.length;
    if (totalLength > MAX_TOTAL_LENGTH) return null;
    messages.push({ role: expectedRole, content });
  }

  return messages;
}

Deno.serve(async request => {
  const origin = request.headers.get("origin") || "";
  // APP_ORIGIN may list several web addresses separated by commas (e.g. the custom domain and github.io).
  const webOrigins = (Deno.env.get("APP_ORIGIN") || "").split(",").map((s) => s.trim().replace(/\/+$/, "")).filter(Boolean);
  const allowedOrigin = webOrigins[0];
  // The website, plus the iPhone app (capacitor://localhost) and the Android app (https://localhost).
  // Sign-in and the daily message limit below still apply to every request.
  const allowedOrigins = new Set([...webOrigins, "capacitor://localhost", "https://localhost"]);
  if (!allowedOrigin || !allowedOrigins.has(origin)) {
    return new Response(JSON.stringify({ error: "This app origin is not allowed." }), {
      status: 403,
      headers: { "Content-Type": "application/json; charset=utf-8" }
    });
  }

  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders(origin) });
  }
  if (request.method !== "POST") {
    return jsonResponse({ error: "Use POST to send a message." }, 405, origin);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const supabasePublishableKey = getDefaultSupabaseKey("SUPABASE_PUBLISHABLE_KEYS", "SUPABASE_ANON_KEY");
  const supabaseSecretKey = getDefaultSupabaseKey("SUPABASE_SECRET_KEYS", "SUPABASE_SERVICE_ROLE_KEY");
  const anthropicApiKey = Deno.env.get("ANTHROPIC_API_KEY");
  if (!supabaseUrl || !supabasePublishableKey || !supabaseSecretKey || !anthropicApiKey) {
    return jsonResponse({ error: "Server setup is incomplete. Check the Claude function secrets." }, 503, origin);
  }

  const bearer = request.headers.get("authorization")?.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!bearer) {
    return jsonResponse({ error: "Sign in before sending messages to Claude." }, 401, origin);
  }

  const authClient = createClient(supabaseUrl, supabasePublishableKey, {
    auth: { autoRefreshToken: false, persistSession: false }
  });
  const adminClient = createClient(supabaseUrl, supabaseSecretKey, {
    auth: { autoRefreshToken: false, persistSession: false }
  });

  let userId: string;
  try {
    const { data, error } = await authClient.auth.getUser(bearer);
    if (error || !data.user) {
      return jsonResponse({ error: "Your sign-in has expired. Sign in again to continue." }, 401, origin);
    }
    userId = data.user.id;
  } catch (error) {
    console.error("Could not verify Claude chat user:", error);
    return jsonResponse({ error: "Could not verify your sign-in. Try again later." }, 503, origin);
  }

  const contentLength = Number(request.headers.get("content-length") || 0);
  if (contentLength > FOOD_MAX_BODY_BYTES) {
    return jsonResponse({ error: "That request is too large. Shorten the conversation and try again." }, 413, origin);
  }

  let body: unknown;
  try {
    const rawBody = await request.text();
    const size = new TextEncoder().encode(rawBody).byteLength;
    if (size > FOOD_MAX_BODY_BYTES) {
      return jsonResponse({ error: "That request is too large. Shorten the conversation and try again." }, 413, origin);
    }
    body = JSON.parse(rawBody);
    if (!(isRecord(body) && body.action === "food") && size > MAX_BODY_BYTES) {
      return jsonResponse({ error: "That request is too large. Shorten the conversation and try again." }, 413, origin);
    }
  } catch {
    return jsonResponse({ error: "The request body must be valid JSON." }, 400, origin);
  }

  if (!isRecord(body)) {
    return jsonResponse({ error: "The request body is invalid." }, 400, origin);
  }

  if (typeof body.model !== "string" || !MODEL_IDS.has(body.model)) {
    return jsonResponse({ error: "Choose a supported Claude model." }, 400, origin);
  }

  // ---- Food photo: Nutrition tracker members (and coaches) only.
  if (body.action === "food") {
    const image = isRecord(body.image) ? body.image : null;
    const mediaType = typeof image?.type === "string" ? image.type : "";
    const data = typeof image?.data === "string" ? image.data : "";
    if (!FOOD_IMAGE_TYPES.has(mediaType) || !data || !/^[A-Za-z0-9+/=]+$/.test(data)) {
      return jsonResponse({ error: "That photo couldn't be read. Try another one." }, 400, origin);
    }
    const hint = typeof body.hint === "string" ? body.hint.slice(0, 300) : "";
    try {
      const { data: allowed, error: accessError } = await adminClient.rpc("nn_has_nutrition", { p_uid: userId });
      if (accessError) return jsonResponse({ error: "Nutrition tracking isn't set up yet." }, 503, origin);
      if (!allowed) return jsonResponse({ error: "Food photos are part of the Nutrition tracker add-on." }, 403, origin);
      const { error: quotaError } = await adminClient.rpc("consume_food_photo_quota", { p_user_id: userId, p_daily_limit: FOOD_DAILY_LIMIT });
      if (quotaError) {
        if (quotaError.message.includes("food_daily_limit_reached")) return jsonResponse({ error: `You've used all ${FOOD_DAILY_LIMIT} food photos for today. You can still add food by hand.` }, 429, origin);
        return jsonResponse({ error: "Could not check your photo limit. Try again later." }, 503, origin);
      }
      const r = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "content-type": "application/json", "anthropic-version": "2023-06-01", "x-api-key": anthropicApiKey },
        body: JSON.stringify({
          model: body.model, max_tokens: 800,
          messages: [{ role: "user", content: [
            { type: "image", source: { type: "base64", media_type: mediaType, data } },
            { type: "text", text: FOOD_PROMPT + (hint ? `\n\nThe person's note: ${hint}` : "") }
          ] }]
        }),
        signal: AbortSignal.timeout(60000)
      });
      if (!r.ok) {
        console.error("Food photo: Anthropic status", r.status);
        return jsonResponse({ error: "Couldn't read that photo right now. Try again, or add it by hand." }, 502, origin);
      }
      const result: unknown = await r.json();
      const text = (isRecord(result) && Array.isArray(result.content) ? result.content : [])
        .filter((b): b is { type: string; text: string } => isRecord(b) && b.type === "text" && typeof b.text === "string")
        .map((b) => b.text).join("\n");
      const parsed = parseFoodReply(text);
      if (!parsed) return jsonResponse({ error: "Couldn't read that photo. Try again, or add it by hand." }, 502, origin);
      return jsonResponse(parsed, 200, origin);
    } catch (error) {
      console.error("Food photo failed:", error);
      return jsonResponse({ error: "Couldn't read that photo right now. Try again, or add it by hand." }, 502, origin);
    }
  }

  const messages = validateMessages(body.messages);
  if (!messages) {
    return jsonResponse({ error: "Messages must alternate between you and Claude and fit within the request limits." }, 400, origin);
  }

  try {
    const { data: usedRequests, error: quotaError } = await adminClient.rpc("consume_claude_chat_quota", {
      p_user_id: userId,
      p_daily_limit: DAILY_MESSAGE_LIMIT
    });
    if (quotaError) {
      if (quotaError.message.includes("claude_daily_limit_reached")) {
        return jsonResponse({ error: `You have reached the limit of ${DAILY_MESSAGE_LIMIT} messages for today. Try again tomorrow.` }, 429, origin);
      }
      console.error("Could not check Claude usage quota:", quotaError.message);
      return jsonResponse({ error: "Could not check your Claude usage limit. Try again later." }, 503, origin);
    }

    const claudeResponse = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "anthropic-version": "2023-06-01",
        "x-api-key": anthropicApiKey
      },
      body: JSON.stringify({
        model: body.model,
        max_tokens: 1024,
        messages
      }),
      signal: AbortSignal.timeout(60000)
    });

    if (!claudeResponse.ok) {
      if (claudeResponse.status === 429) {
        return jsonResponse({ error: "Claude is busy or the Anthropic account has reached its limit. Try again later." }, 429, origin);
      }
      if (claudeResponse.status === 401) {
        console.error("Anthropic rejected the server API key.");
        return jsonResponse({ error: "The server's Claude API key was rejected. Check the function secret." }, 502, origin);
      }
      if (claudeResponse.status === 400) {
        return jsonResponse({ error: "Claude rejected this model or request. Check that the selected model is available to your Anthropic account." }, 400, origin);
      }
      console.error("Anthropic API returned status:", claudeResponse.status);
      return jsonResponse({ error: "Claude is temporarily unavailable. Try again later." }, 502, origin);
    }

    const result: unknown = await claudeResponse.json();
    const content = isRecord(result) && Array.isArray(result.content) ? result.content : [];
    const reply = content
      .filter((block): block is { type: string; text: string } =>
        isRecord(block) && block.type === "text" && typeof block.text === "string")
      .map(block => block.text)
      .join("\n")
      .trim();
    if (!reply) {
      return jsonResponse({ error: "Claude returned no text. Try sending your message again." }, 502, origin);
    }

    return jsonResponse({
      reply,
      remaining: Math.max(0, DAILY_MESSAGE_LIMIT - Number(usedRequests))
    }, 200, origin);
  } catch (error) {
    console.error("Claude chat request failed:", error);
    const timedOut = error instanceof DOMException && error.name === "TimeoutError";
    return jsonResponse({
      error: timedOut ? "Claude took too long to respond. Try again." : "Could not contact Claude. Try again later."
    }, timedOut ? 504 : 500, origin);
  }
});
