import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const site = "https://nsmessages.co.uk";
const allowed = new Set([site, "https://messages.dhentertainment.co.uk", "https://www.nsmessages.co.uk", "https://dh-messenger.pages.dev", "http://localhost:5173"]);
const cors = (o: string | null) => ({
  "access-control-allow-origin": o && allowed.has(o) ? o : site,
  "access-control-allow-headers": "authorization, apikey, content-type, x-client-info",
  "access-control-allow-methods": "POST, OPTIONS",
  "vary": "Origin",
});

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin");
  const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", ...cors(origin) } });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors(origin) });
  if (req.method !== "POST" || (origin && !allowed.has(origin))) return reply(403, { error: "Not allowed" });
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: { user } } = await db.auth.getUser((req.headers.get("authorization") || "").replace(/^Bearer\s+/i, ""));
  if (!user) return reply(401, { error: "Sign in required" });
  let body: { action?: string; kind?: string; conversation_id?: string; group_id?: string; as_admin?: boolean };
  try { body = await req.json(); } catch { return reply(400, { error: "Invalid request" }); }

  // Keys are created on first use and only ever stored in the database.
  let { data: keys } = await db.rpc("push_keys_get_or_set");
  if (!keys) {
    const made = webpush.generateVAPIDKeys();
    ({ data: keys } = await db.rpc("push_keys_get_or_set", { p_public: made.publicKey, p_private: made.privateKey }));
  }
  if (!keys) return reply(503, { error: "Notifications are not available" });
  if (body.action === "key") return reply(200, { key: keys.public });

  const events: Record<string, string> = { friend_request: " added you as a friend", friend_accept: " accepted your friend request", group_add: " added you to ", game: " made a move. Open Games" };
  const event = !!body.kind && Object.hasOwn(events, body.kind);
  const { data: target, error } = event
    ? await db.rpc("push_event_targets", { p_sender: user.id, p_kind: body.kind, p_id: body.conversation_id || null, p_group: body.group_id || null })
    : await db.rpc("push_targets", { p_sender: user.id, p_kind: body.kind, p_conversation: body.conversation_id || null, p_group: body.group_id || null });
  if (error) return reply(400, { error: "Could not notify" });
  if (!target) return reply(200, { sent: 0 });
  webpush.setVapidDetails(site, keys.public, keys.private);
  const asAdmin = body.as_admin === true && (await db.rpc("is_staff_member", { p_user: user.id })).data === true;
  const who = asAdmin ? "Admin Team" : "@" + target.username;
  const text = event
    ? who + events[body.kind!] + (body.kind === "group_add" ? target.group : "")
    : body.kind === "typing"
    ? who + " is typing" + (target.group ? " in " + target.group : "") + "…"
    : who + (target.group ? " sent a message in " + target.group : " sent you a message");
  const payload = JSON.stringify({ title: "NS Messenger", body: text, tag: body.conversation_id || body.group_id, chat: body.kind === "message" || body.kind === "typing" ? body.conversation_id || body.group_id : null });
  let sent = 0;
  await Promise.all(target.subs.map(async (s: { endpoint: string; p256dh: string; auth: string }) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: body.kind === "typing" ? 30 : 3600, urgency: "high" });
      sent++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await db.rpc("push_drop", { p_endpoint: s.endpoint });
    }
  }));
  return reply(200, { sent });
});

