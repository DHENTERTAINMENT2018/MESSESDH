import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const productionOrigin = "https://messages.dhentertainment.co.uk";
const allowedOrigins = new Set([productionOrigin, "https://dh-messenger.pages.dev", "http://localhost:5173"]);
const cors = (origin: string | null) => ({
  "access-control-allow-origin": origin && allowedOrigins.has(origin) ? origin : productionOrigin,
  "access-control-allow-headers": "authorization, apikey, content-type, x-client-info",
  "access-control-allow-methods": "POST, OPTIONS",
  "vary": "Origin",
});
const reply = (status: number, body: unknown, origin: string | null) => new Response(JSON.stringify(body), {
  status,
  headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...cors(origin) },
});

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  if (origin && !allowedOrigins.has(origin)) return reply(403, { error: "Origin not allowed" }, null);
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "POST") return reply(405, { error: "Method not allowed" }, origin);

  const url = Deno.env.get("SUPABASE_URL");
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  if (!url || !serviceKey || !anonKey) return reply(503, { error: "Password service is not configured" }, origin);

  const token = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) return reply(401, { error: "Sign in required" }, origin);

  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: { user: actor }, error: authError } = await admin.auth.getUser(token);
  if (authError || !actor) return reply(401, { error: "Invalid session" }, origin);

  const asActor = createClient(url, anonKey, {
    global: { headers: { Authorization: "Bearer " + token } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: allowed, error: permissionError } = await asActor.rpc("admin_panel_can", { p_perm: "view_users" });
  if (permissionError || allowed !== true) return reply(403, { error: "An unlocked admin account with user-management permission is required." }, origin);

  let body: { user_id?: string; password?: string; reason?: string };
  try { body = await req.json(); } catch { return reply(400, { error: "Invalid JSON" }, origin); }
  const targetId = String(body.user_id || "");
  const password = String(body.password || "");
  const reason = String(body.reason || "").trim().slice(0, 300);
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(targetId)) {
    return reply(400, { error: "Choose a valid member account." }, origin);
  }
  if (password.length < 12 || password.length > 128) return reply(400, { error: "Password must be between 12 and 128 characters." }, origin);
  if (reason.length < 3) return reply(400, { error: "A reason of at least 3 characters is required." }, origin);
  if (targetId === actor.id) return reply(400, { error: "Use the account password settings to change your own password." }, origin);

  const { data: target, error: targetError } = await admin.from("profiles").select("id,username,role").eq("id", targetId).maybeSingle();
  if (targetError) return reply(503, { error: "Could not verify the selected account." }, origin);
  if (!target) return reply(404, { error: "Member account not found." }, origin);
  if (target.role === "admin") return reply(403, { error: "Administrator accounts cannot be reset through member password management." }, origin);
  const { data: isStaff, error: staffError } = await admin.rpc("admin_is_staff", { p_uid: targetId });
  if (staffError) return reply(503, { error: "Could not verify the selected account permissions." }, origin);
  if (isStaff !== false) return reply(403, { error: "Staff accounts cannot be reset through member password management." }, origin);

  const { error: updateError } = await admin.auth.admin.updateUserById(targetId, { password });
  if (updateError) return reply(400, { error: "The new password was rejected. Check its length and try again." }, origin);

  const { error: auditError } = await admin.rpc("admin_write_activity", {
    p_actor: actor.id,
    p_action: "reset member password",
    p_detail: "Set a new sign-in password for @" + (target.username || "unknown") + ". Reason: " + reason,
  });
  if (auditError) {
    return reply(200, { ok: true, username: target.username, warning: "Password updated, but the activity log could not be written. Please notify the owner." }, origin);
  }
  return reply(200, { ok: true, username: target.username });
});
