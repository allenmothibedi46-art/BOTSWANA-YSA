// Tests for migration 20261214240000 (people added by organisers, editing details).
// LOCAL Supabase stack only, fake data only (CLAUDE.md §5).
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
const rpc = (fn, body, token) => call(`/rest/v1/rpc/${fn}`, { method: "POST", body, token });
const asService = (path, opts = {}) => call(path, { ...opts, key: SERVICE });
const row = async (id) => (await asService(`/rest/v1/registrations?id=eq.${id}&select=*`)).data[0];

async function makeUser(email) {
  await asService("/auth/v1/admin/users", { method: "POST", body: { email, password: PASSWORD, email_confirm: true } });
  const r = await call("/auth/v1/token?grant_type=password", { method: "POST", body: { email, password: PASSWORD } });
  return r.data;
}
const tok = {};
before(async () => {
  execSync("pnpm exec supabase db reset", { stdio: "ignore" });
  const org = await makeUser("organiser@example.test");
  const vol = await makeUser("volunteer@example.test");
  tok.org = org.access_token;
  tok.vol = vol.access_token;
  await asService("/rest/v1/staff", { method: "POST", body: [{ user_id: org.user.id, role: "organiser" }, { user_id: vol.user.id, role: "volunteer" }] });
});

test("organiser adds a person: verified, numbered A001/A002, gender not confirmed by default", async () => {
  assert.equal((await rpc("add_person", { details: { full_name: "Test Walk In" } }, tok.vol)).status, 403);
  assert.equal((await rpc("add_person", { details: { full_name: "  " } }, tok.org)).status, 400);
  const a = await rpc("add_person", { details: { full_name: " Test Walk In ", gender: "Female", stake: "Kanye Botswana District" } }, tok.org);
  assert.equal(a.status, 200, JSON.stringify(a.data));
  const b = await rpc("add_person", { details: { full_name: "Test Second", gender: "Male", gender_confirmed: true } }, tok.org);
  const ra = await row(a.data), rb = await row(b.data);
  assert.equal(ra.full_name, "Test Walk In");
  assert.equal(ra.registration_number, "YSA-2026-A001");
  assert.equal(rb.registration_number, "YSA-2026-A002");
  assert.equal(ra.verified, true);
  assert.equal(ra.source, "organiser");
  assert.equal(ra.gender_confirmed, false);
  assert.equal(rb.gender_confirmed, true);
  assert.match(ra.pass_token, /^[0-9a-f]{32}$/);
  // the desk sees that details are missing
  const card = (await rpc("staff_find", { q: "Test Walk" }, tok.vol)).data[0];
  assert.equal(card.needs_details, true);
  assert.equal(card.verified, true);
});

test("update_person: organisers only, only allowed fields, empty text clears, bad values refused", async () => {
  const id = (await rpc("add_person", { details: { full_name: "Test Edit Me", gender: "Female" } }, tok.org)).data;
  assert.equal((await rpc("update_person", { registration_id: id, changes: { phone: "1" } }, tok.vol)).status, 403);
  assert.equal((await rpc("update_person", { registration_id: id, changes: { verified: false } }, tok.org)).status, 400);
  assert.equal((await rpc("update_person", { registration_id: id, changes: { gender: "Other" } }, tok.org)).status, 400);
  assert.equal((await rpc("update_person", { registration_id: id, changes: { full_name: "" } }, tok.org)).status, 400);
  const ok = await rpc("update_person", { registration_id: id, changes: {
    full_name: "Test Edited", phone: " +267 71 000 111 ", emergency_phone: "+267 72 000 222", gender_confirmed: true, allergy: "" } }, tok.org);
  assert.equal(ok.status, 204, JSON.stringify(ok.data));
  const r = await row(id);
  assert.equal(r.full_name, "Test Edited");
  assert.equal(r.phone, "+267 71 000 111");
  assert.equal(r.allergy, null);
  assert.equal(r.gender_confirmed, true);
  const card = (await rpc("staff_find", { q: "Test Edited" }, tok.vol)).data[0];
  assert.equal(card.needs_details, false);
});

test("changing gender takes someone out of their room", async () => {
  const w1 = (await rpc("add_person", { details: { full_name: "Test Room One", gender: "Female", gender_confirmed: true } }, tok.org)).data;
  const w2 = (await rpc("add_person", { details: { full_name: "Test Room Two", gender: "Female" } }, tok.org)).data;
  assert.equal((await rpc("save_room_pairs", { rooms: [[w1, w2]] }, tok.org)).status, 200);
  await rpc("update_person", { registration_id: w2, changes: { gender_confirmed: true } }, tok.org);
  let rooms = (await call("/rest/v1/room_members?select=registration_id", { token: tok.org })).data;
  assert.equal(rooms.length, 2, "confirming the same gender keeps the room");
  await rpc("update_person", { registration_id: w2, changes: { gender: "Male" } }, tok.org);
  rooms = (await call("/rest/v1/room_members?select=registration_id", { token: tok.org })).data;
  assert.deepEqual(rooms.map((m) => m.registration_id), [w1]);
});
