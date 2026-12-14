// Create a staff account with a temporary password (organisers only). User's choice, 2026-12-14:
// no invite emails (Supabase's built-in email only reaches project team members).
// No dependencies: plain calls to Supabase's own Auth and REST APIs.
// The caller's own token is used for every check and for set_staff_role, so the database rules apply;
// the service key is used only to create the sign-in. Existing accounts keep their password.

const ORIGINS = ["https://ysa-staff.jmoremong.workers.dev", "http://localhost:8789", "http://localhost:8790"];
const URL_ = Deno.env.get("SUPABASE_URL")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;

function cors(req: Request) {
  const origin = req.headers.get("Origin") ?? "";
  return {
    "Access-Control-Allow-Origin": ORIGINS.includes(origin) ? origin : ORIGINS[0],
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}

async function api(path: string, token: string, init: RequestInit = {}, key = ANON) {
  const res = await fetch(URL_ + path, {
    ...init,
    headers: { apikey: key, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
  });
  const text = await res.text();
  let body: any = null;
  try { body = text ? JSON.parse(text) : null; } catch { body = { message: text }; }
  return { status: res.status, body };
}

Deno.serve(async (req) => {
  const headers = { ...cors(req), "Content-Type": "application/json" };
  const reply = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (req.method !== "POST") return reply(405, { error: "POST only" });

  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const me = await api("/auth/v1/user", token);
  if (me.status !== 200 || !me.body?.id) return reply(401, { error: "Sign in first." });
  const role = await api(`/rest/v1/staff?select=role&user_id=eq.${me.body.id}`, token);
  if (role.status !== 200 || role.body?.[0]?.role !== "organiser") {
    return reply(403, { error: "Only organisers can add staff." });
  }

  let input: { email?: string; role?: string; password?: string };
  try { input = await req.json(); } catch { return reply(400, { error: "Bad request." }); }
  const email = String(input.email ?? "").trim().toLowerCase();
  const newRole = String(input.role ?? "");
  const password = String(input.password ?? "");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return reply(400, { error: "Enter a valid email address." });
  if (!["organiser", "volunteer"].includes(newRole)) return reply(400, { error: "Role must be organiser or volunteer." });
  if (password.length < 10) return reply(400, { error: "Temporary password: at least 10 characters." });

  const created = await api("/auth/v1/admin/users", SERVICE,
    { method: "POST", body: JSON.stringify({ email, password, email_confirm: true }) }, SERVICE);
  let existed = false;
  if (created.status >= 300) {
    if (created.body?.error_code === "email_exists" || /already/i.test(created.body?.msg ?? created.body?.message ?? "")) existed = true;
    else return reply(400, { error: `Could not create the account: ${created.body?.msg ?? created.body?.message ?? created.status}` });
  }
  const set = await api("/rest/v1/rpc/set_staff_role", token,
    { method: "POST", body: JSON.stringify({ user_email: email, new_role: newRole }) });
  if (set.status >= 300) return reply(400, { error: set.body?.message ?? "Could not set the role." });
  return reply(200, { ok: true, existed });
});
