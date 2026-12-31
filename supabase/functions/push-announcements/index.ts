import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

// Called by the database scheduler. It takes no input: it only sends announcements that are
// already queued and due, and each one is handed out once, so an outside call can do nothing extra.
Deno.serve(async (req: Request) => {
  if (req.method !== "POST") return new Response(null, { status: 405 });
  const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: keys } = await db.rpc("push_keys_get_or_set");
  if (!keys) return new Response(null, { status: 503 });
  webpush.setVapidDetails("https://nsmessages.co.uk", keys.public, keys.private);
  const { data: due, error } = await db.rpc("push_announcements_claim");
  if (error) { console.error(error.message); return new Response(null, { status: 500 }); }
  for (const a of due || []) {
    const payload = JSON.stringify({ title: a.title, body: a.body, tag: "announcement-" + a.id });
    let sent = 0;
    await Promise.all(a.subs.map(async (s: { endpoint: string; p256dh: string; auth: string }) => {
      try {
        await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 21600, urgency: "high" });
        sent++;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode;
        console.error("push failed", code);
        if (code === 404 || code === 410) await db.rpc("push_drop", { p_endpoint: s.endpoint });
      }
    }));
    await db.rpc("push_announcement_done", { p_id: a.id, p_sent: sent });
  }
  return new Response("ok");
});
