// Tests for migration 20261215065858 (D-034): changing someone's email puts them back in the pass email queue.
// LOCAL Supabase stack only, fake data. Never point it at the live project.
import { test, before } from "node:test";
import assert from "node:assert/strict";
import { execSync } from "node:child_process";

const status = JSON.parse(execSync("pnpm exec supabase status -o json", { encoding: "utf8" }));
const API = status.API_URL;
if (!/^http:\/\/(127\.0\.0\.1|localhost)/.test(API)) throw new Error("Local stack only: " + API);
const ANON = status.ANON_KEY;
const SERVICE = status.SERVICE_ROLE_KEY;
const PASSWORD = "test-password-123";

async function call(path, { key = ANON, token, method = "GET", body, prefer = "return=representation" } = {}) {
  const res = await fetch(API + path, {
    method,
    headers: { apikey: key, Authorization: `Bearer ${token ?? key}`, "Content-Type": "application/json", Prefer: prefer },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  return { status: res.status, data: text ? JSON.parse(text) : null };
}
const asService = (path, opts = {}) => call(path, { ...opts, key: SERVICE });
const rpc = (fn, body, token) => call(`/rest/v1/rpc/${fn}`, { method: "POST", body, token });

let org;
const ids = {};
before(async () => {
  execSync("pnpm exec supabase db reset", { stdio: "ignore" });
  await asService("/auth/v1/admin/users", { method: "POST", body: { email: "organiser@example.test", password: PASSWORD, email_confirm: true } });
  const s = await call("/auth/v1/token?grant_type=password", { method: "POST", body: { email: "organiser@example.test", password: PASSWORD } });
  org = s.data.access_token;
  assert.equal((await asService("/rest/v1/staff", { method: "POST", body: { user_id: s.data.user.id, role: "organiser" } })).status, 201);
  for (const n of ["A", "B", "C", "D", "E"]) {
    const r = await asService("/rest/v1/registrations", {
      method: "POST",
      body: { full_name: `Test Person ${n}`, registration_number: `YSA-2026-T00${n}`, phone: "+267 71 000 000",
        dob: "2000-01-01", email: `old-${n.toLowerCase()}@example.test`, payment_reference: "FAKE",
        branch_ward: "Test Ward", stake: "Test Stake", allergy: "None", diet: "None", verified: true },
    });
    assert.equal(r.status, 201, JSON.stringify(r.data));
    ids[n] = r.data[0].id;
  }
  // Everyone is sent their pass first (as the send-passes function does).
  const c = await rpc("claim_pass_emails", { batch: 25 }, SERVICE);
  assert.equal(c.data.length, 5);
});

const row = async (n) =>
  (await asService(`/rest/v1/registrations?id=eq.${ids[n]}&select=email,pass_emailed_at,pass_email_error,pass_token`)).data[0];
const edit = async (n, changes) => {
  const r = await rpc("update_person", { registration_id: ids[n], changes }, org);
  assert.ok(r.status < 300, JSON.stringify(r.data));
};

test("a new email puts the person back in the queue; the pass link stays the same", async () => {
  const before = await row("A");
  assert.ok(before.pass_emailed_at);
  await edit("A", { email: "new-a@example.test" });
  const after = await row("A");
  assert.equal(after.pass_emailed_at, null);
  assert.equal(after.pass_token, before.pass_token, "pass link unchanged");
  const got = (await rpc("pass_email_counts", {}, org)).data;
  const counts = Array.isArray(got) ? got[0] : got;
  assert.equal(Number(counts.not_sent), 1);
  const c = await rpc("claim_pass_emails", { batch: 25 }, SERVICE);
  assert.deepEqual(c.data.map((p) => p.email), ["new-a@example.test"], "next send goes to the new address only");
});

test("same email with other spaces or capitals does not re-send", async () => {
  await edit("B", { email: "  OLD-B@Example.test " });
  assert.ok((await row("B")).pass_emailed_at);
});

test("editing other details does not re-send", async () => {
  await edit("C", { phone: "+267 72 999 999", diet: "Vegetarian" });
  assert.ok((await row("C")).pass_emailed_at);
});

test("a failed send is cleared too, and an edit in the dashboard (direct update) counts", async () => {
  await asService(`/rest/v1/registrations?id=eq.${ids.D}`, { method: "PATCH", body: { pass_emailed_at: null, pass_email_error: "bounced" } });
  await asService(`/rest/v1/registrations?id=eq.${ids.D}`, { method: "PATCH", body: { email: "new-d@example.test" } });
  const d = await row("D");
  assert.equal(d.pass_emailed_at, null);
  assert.equal(d.pass_email_error, null);
});

test("clearing an email resets too, but nobody is sent without a valid address", async () => {
  await edit("E", { email: "" });
  assert.equal((await row("E")).pass_emailed_at, null);
  const c = await rpc("claim_pass_emails", { batch: 25 }, SERVICE);
  assert.deepEqual(c.data.map((p) => p.email), ["new-d@example.test"]);
});

test("visitors still cannot change anyone", async () => {
  const r = await rpc("update_person", { registration_id: ids.B, changes: { email: "x@example.test" } });
  assert.ok(r.status >= 400);
  assert.ok((await row("B")).pass_emailed_at);
});
