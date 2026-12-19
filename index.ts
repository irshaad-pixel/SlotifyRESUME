// Admin API for the #admin-resume-portal page.
// Set the password as a secret (never put it in the website file):
//   supabase secrets set ADMIN_PASSWORD=choose-a-long-password
// Deploy: supabase functions deploy admin-portal --no-verify-jwt   (this function checks the admin password itself)
import { createClient } from "jsr:@supabase/supabase-js@2";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type" };
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "content-type": "application/json" } });
const same = (a: string, b: string) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; };

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const { password, action, id } = await req.json();
    const real = Deno.env.get("ADMIN_PASSWORD");
    if (!real) return json({ error: "ADMIN_PASSWORD secret is not set" }, 500);
    if (!same(String(password ?? ""), real)) {
      await new Promise((r) => setTimeout(r, 1000)); // slow down guessing
      return json({ error: "Wrong password" }, 401);
    }
    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}")["default"]);

    if (action === "list") {
      const { data: rows, count, error } = await sb.from("analyses").select("id,user_id,score,role,created_at", { count: "exact" }).order("created_at", { ascending: false }).limit(500);
      if (error) throw error;
      const { data: u } = await sb.auth.admin.listUsers({ perPage: 1000 });
      const email: Record<string, string> = {}, fullName: Record<string, string> = {};
      (u?.users ?? []).forEach((x) => { email[x.id] = x.email ?? ""; fullName[x.id] = [x.user_metadata?.first_name, x.user_metadata?.last_name].filter(Boolean).join(" "); });
      const list = (rows ?? []).map((r) => ({ ...r, email: email[r.user_id] ?? "unknown", name: fullName[r.user_id] ?? "" }));
      const week = Date.now() - 7 * 864e5;
      return json({ list, stats: {
        total: count ?? list.length,
        users: new Set(list.map((r) => r.user_id)).size,
        accounts: (u?.users ?? []).length,
        avg: list.length ? Math.round(list.reduce((s, r) => s + r.score, 0) / list.length) : 0,
        week: list.filter((r) => new Date(r.created_at).getTime() > week).length,
      } });
    }
    if (action === "traffic") {
      const { data, error } = await sb.rpc("app_stats");
      if (error) throw error;
      return json({ stats: data });
    }
    if (action === "view") {
      const { data, error } = await sb.from("analyses").select("*").eq("id", id).single();
      if (error) throw error;
      return json({ row: data });
    }
    if (action === "delete") {
      const { error } = await sb.from("analyses").delete().eq("id", id);
      if (error) throw error;
      return json({ ok: true });
    }
    return json({ error: "Unknown action" }, 400);
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : String(e) }, 500);
  }
});
