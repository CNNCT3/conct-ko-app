// Lets the CEO create staff and landlord logins, reset passwords and remove people,
// without relying on sign-in emails. Only callable by a signed-in CEO.
import { createClient } from "jsr:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Not allowed" }, 405);

  const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Who is calling, and are they the CEO?
  const token = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!token) return json({ error: "Please sign in again." }, 401);
  const { data: who, error: whoErr } = await admin.auth.getUser(token);
  if (whoErr || !who?.user) return json({ error: "Please sign in again." }, 401);
  const { data: me } = await admin.from("profiles").select("role").eq("id", who.user.id).maybeSingle();
  if (me?.role !== "ceo") return json({ error: "Only the CEO can manage the team." }, 403);

  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return json({ error: "Bad request" }, 400); }
  const action = String(body.action || "");
  const roles = ["employee", "landlord", "ceo"];

  if (action === "create") {
    const email = String(body.email || "").trim().toLowerCase();
    const password = String(body.password || "");
    const fullName = String(body.fullName || "").trim();
    const role = String(body.role || "");
    const landlordId = body.landlordId ? String(body.landlordId) : null;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: "Enter a valid email address." }, 400);
    if (password.length < 8) return json({ error: "The password needs at least 8 characters." }, 400);
    if (!roles.includes(role)) return json({ error: "Pick a role." }, 400);
    const { data: made, error } = await admin.auth.admin.createUser({
      email, password, email_confirm: true, user_metadata: { full_name: fullName },
    });
    if (error) {
      const msg = /already|registered|exists/i.test(error.message) ? "Someone with that email already has a login." : error.message;
      return json({ error: msg }, 400);
    }
    const { error: pErr } = await admin.from("profiles")
      .update({ role, full_name: fullName, landlord_id: role === "landlord" ? landlordId : null })
      .eq("id", made.user.id);
    if (pErr) return json({ error: pErr.message }, 400);
    return json({ ok: true, id: made.user.id });
  }

  if (action === "reset") {
    const id = String(body.userId || ""), password = String(body.password || "");
    if (password.length < 8) return json({ error: "The password needs at least 8 characters." }, 400);
    const { error } = await admin.auth.admin.updateUserById(id, { password });
    if (error) return json({ error: error.message }, 400);
    return json({ ok: true });
  }

  if (action === "remove") {
    const id = String(body.userId || "");
    if (id === who.user.id) return json({ error: "You can't remove yourself." }, 400);
    const { data: target } = await admin.from("profiles").select("role").eq("id", id).maybeSingle();
    if (target?.role === "ceo") return json({ error: "Change their role first; CEOs can't be removed here." }, 400);
    const { error } = await admin.auth.admin.deleteUser(id);
    if (error) return json({ error: error.message }, 400);
    return json({ ok: true });
  }

  return json({ error: "Unknown action" }, 400);
});
