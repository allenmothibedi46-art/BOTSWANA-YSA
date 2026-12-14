// Send each participant their pass link (organisers only; plan item 5, D-023).
//   POST { mode: "test", to }   → one sample email with FAKE details (no participant data) to `to`
//   POST { mode: "batch", size } → the next `size` (max 25) registrations not yet emailed
// Each registration is claimed before sending (claim_pass_emails), so a double click or a re-run never
// sends twice. A failed send is released with the error, to retry later.
// Secrets (set by the user in Supabase, never in the repo): GMAIL_USER, GMAIL_APP_PASSWORD, PASS_BASE_URL.
// Local tests only: SMTP_HOST, SMTP_PORT, SMTP_TLS=false (Mailpit).
import { Smtp } from "./smtp.ts";
import { html, subject, text, type Person } from "./template.ts";

const ORIGINS = ["https://ysa-staff.jmoremong.workers.dev", "http://localhost:8789", "http://localhost:8790"];
const URL_ = Deno.env.get("SUPABASE_URL")!;
const ANON = Deno.env.get("SUPABASE_ANON_KEY")!;
const SERVICE = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const PASS_BASE = Deno.env.get("PASS_BASE_URL") ?? "https://ysa-staff.jmoremong.workers.dev/pass";
const FROM = Deno.env.get("GMAIL_USER") ?? "";
const smtpConfig = () => ({
  host: Deno.env.get("SMTP_HOST") ?? "smtp.gmail.com",
  port: Number(Deno.env.get("SMTP_PORT") ?? 465),
  tls: (Deno.env.get("SMTP_TLS") ?? "true") !== "false",
  user: FROM, pass: Deno.env.get("GMAIL_APP_PASSWORD") ?? "",
  from: FROM, fromName: "YSA Conference 2026",
});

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
  const res = await fetch(URL_ + path, { ...init, headers: { apikey: key, Authorization: `Bearer ${token}`, "Content-Type": "application/json" } });
  const t = await res.text();
  let body: any = null;
  try { body = t ? JSON.parse(t) : null; } catch { body = { message: t }; }
  return { status: res.status, body };
}
const tidy = (s: string) => {
  const t = String(s ?? "").trim().replace(/\s+/g, " ");
  if (t !== t.toUpperCase() && t !== t.toLowerCase()) return t;
  return t.toLowerCase().replace(/(^|[\s'-])(\p{L})/gu, (_m, p, c) => p + c.toUpperCase());
};
function person(r: { full_name: string; preferred_name: string | null; registration_number: string; pass_token: string }): Person {
  const full = tidy(r.full_name);
  const first = tidy(r.preferred_name ?? "").split(" ")[0] || full.split(" ")[0] || "";
  return { firstName: first, fullName: full, registrationNumber: r.registration_number ?? "", passUrl: `${PASS_BASE}?t=${r.pass_token}` };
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
  if (role.status !== 200 || role.body?.[0]?.role !== "organiser") return reply(403, { error: "Only organisers can send passes." });
  if (!FROM || (!Deno.env.get("GMAIL_APP_PASSWORD") && (Deno.env.get("SMTP_TLS") ?? "true") !== "false")) {
    return reply(500, { error: "Email is not set up yet (GMAIL_USER / GMAIL_APP_PASSWORD secrets)." });
  }

  let input: { mode?: string; to?: string; size?: number };
  try { input = await req.json(); } catch { return reply(400, { error: "Bad request." }); }

  const smtp = new Smtp(smtpConfig());
  try {
    if (input.mode === "test") {
      const to = String(input.to ?? "").trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return reply(400, { error: "Enter a valid test address." });
      const sample = person({ full_name: "Sample Participant", preferred_name: "Sample", registration_number: "YSA-2026-000000", pass_token: "0".repeat(32) });
      await smtp.open();
      await smtp.send({ to, subject: subject(sample), text: text(sample), html: html(sample) });
      return reply(200, { ok: true, sent: 1, failed: 0 });
    }
    if (input.mode !== "batch") return reply(400, { error: "mode must be test or batch" });

    const size = Math.min(Math.max(Number(input.size) || 10, 1), 25);
    const claimed = await api("/rest/v1/rpc/claim_pass_emails", SERVICE, { method: "POST", body: JSON.stringify({ batch: size }) }, SERVICE);
    if (claimed.status !== 200) return reply(500, { error: `Could not pick the next batch: ${claimed.body?.message ?? claimed.status}` });
    const rows = claimed.body as Array<{ id: string; full_name: string; preferred_name: string | null; email: string; registration_number: string; pass_token: string }>;
    if (!rows.length) return reply(200, { ok: true, sent: 0, failed: 0, done: true });

    let sent = 0, failed = 0;
    const release = (id: string, error: string) => api(`/rest/v1/registrations?id=eq.${id}`, SERVICE,
      { method: "PATCH", body: JSON.stringify({ pass_emailed_at: null, pass_email_error: error.slice(0, 300) }) }, SERVICE);
    try {
      await smtp.open();
    } catch (e) {
      for (const r of rows) await release(r.id, `connect: ${(e as Error).message}`);
      return reply(502, { error: `Could not connect to Gmail: ${(e as Error).message}` });
    }
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const p = person(r);
      try {
        await smtp.send({ to: r.email, subject: subject(p), text: text(p), html: html(p) });
        sent++;
      } catch (e) {
        failed++;
        await release(r.id, (e as Error).message);
        // A connection problem (not just one bad address): stop, and release everyone not tried yet.
        if (!/^SMTP RCPT/.test((e as Error).message)) {
          for (const rest of rows.slice(i + 1)) await release(rest.id, "not tried: batch stopped");
          break;
        }
      }
    }
    return reply(200, { ok: true, sent, failed });
  } catch (e) {
    return reply(502, { error: (e as Error).message });
  } finally {
    await smtp.close();
  }
});
