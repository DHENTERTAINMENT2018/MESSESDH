import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const productionOrigin = "https://nsmessages.co.uk";
const allowedOrigins = new Set([productionOrigin, "https://messages.dhentertainment.co.uk", "https://www.nsmessages.co.uk", "http://localhost:5173"]);
const cors = (origin: string | null) => ({
  "access-control-allow-origin": origin && allowedOrigins.has(origin) ? origin : productionOrigin,
  "access-control-allow-headers": "authorization, apikey, content-type, x-client-info",
  "access-control-allow-methods": "POST, OPTIONS",
  "vary": "Origin",
});
const reply = (status: number, body: unknown, origin: string | null) => new Response(JSON.stringify(body), {
  status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...cors(origin) },
});
Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  if (origin && !allowedOrigins.has(origin)) return reply(403, { error: "Origin not allowed" }, null);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "POST") return reply(405, { error: "Method not allowed" }, origin);
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceKey) return reply(503, { error: "Signup service is not configured" }, origin);
  let body: { username?: string; password?: string; first_name?: string; date_of_birth?: string };
  try { body = await req.json(); } catch { return reply(400, { error: "Invalid JSON" }, origin); }
  const username = String(body.username || "").trim().toLowerCase();
  const password = String(body.password || "");
  const firstName = String(body.first_name || "").trim();
  if (username.length < 3 || username.length > 24 || !/^[a-z0-9_]+([.-][a-z0-9_]+)*$/.test(username)) return reply(400, { error: "Username must be 3-24 letters, numbers, underscores, dots or hyphens. Dots and hyphens can't start, end or repeat." }, origin);
  if (["admin", "administrator", "support", "security", "system", "dhentertainment"].includes(username.replace(/[._-]/g, ""))) return reply(400, { error: "That username is reserved." }, origin);
  if (!firstName || firstName.length > 40 || /[\s\p{Cc}]/u.test(firstName)) return reply(400, { error: "Enter just your first name (1–40 characters, no spaces)." }, origin);
  if (password.length < 12) return reply(400, { error: "Password must be at least 12 characters." }, origin);
  // Minimum age 13. The date of birth is only checked here and is not stored.
  const dob = String(body.date_of_birth || "");
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dob);
  const born = m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])) : null;
  if (!born || isNaN(born.getTime()) || born.getUTCDate() !== +m![3]) return reply(400, { error: "Enter your date of birth." }, origin);
  const now = new Date();
  let age = now.getUTCFullYear() - born.getUTCFullYear();
  if (now.getUTCMonth() < born.getUTCMonth() || (now.getUTCMonth() === born.getUTCMonth() && now.getUTCDate() < born.getUTCDate())) age--;
  if (age > 120 || age < 0) return reply(400, { error: "Enter a real date of birth." }, origin);
  if (age < 13) return reply(403, { error: "Sorry, you need to be 13 or older to use NS Messenger." }, origin);
  const ip = req.headers.get("cf-connecting-ip") || req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ip));
  const ipHash = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
  const headers = { apikey: serviceKey, authorization: "Bearer " + serviceKey, "content-type": "application/json" };
  const status = await fetch(supabaseUrl + "/rest/v1/rpc/get_maintenance_status", { method: "POST", headers, body: "{}" });
  if (!status.ok) return reply(503, { error: "Signup is temporarily unavailable." }, origin);
  if ((await status.json())?.signup_disabled) return reply(403, { error: "New sign-ups are currently turned off." }, origin);
  const limited = await fetch(supabaseUrl + "/rest/v1/rpc/consume_signup_rate_limit", {
    method: "POST", headers, body: JSON.stringify({ p_ip_hash: ipHash, p_username: username }),
  });
  if (!limited.ok) return reply(503, { error: "Signup protection is temporarily unavailable." }, origin);
  if (await limited.json() !== true) return reply(429, { error: "Too many signup attempts. Try again later." }, origin);
  const taken = await fetch(supabaseUrl + "/rest/v1/rpc/username_taken", { method: "POST", headers, body: JSON.stringify({ p_username: username }) });
  if (!taken.ok) return reply(503, { error: "Signup is temporarily unavailable." }, origin);
  if (await taken.json()) return reply(409, { error: "That username is already taken. Please choose another." }, origin);
  const email = username + "@users.dhmessenger.invalid";
  const created = await fetch(supabaseUrl + "/auth/v1/admin/users", {
    method: "POST", headers,
    body: JSON.stringify({ email, password, email_confirm: true, user_metadata: { username, display_name: username, first_name: firstName, age_13_plus_confirmed_at: new Date().toISOString() } }),
  });
  const result = await created.json();
  if (!created.ok) return reply(409, { error: result.msg || result.message || "That username is already taken." }, origin);
  return reply(201, { ok: true, username: result.user_metadata?.username || username }, origin);
});

