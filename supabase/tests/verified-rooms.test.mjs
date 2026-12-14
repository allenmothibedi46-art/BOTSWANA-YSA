// Tests for migrations 20261214192654 (verified attendees) and 20261214192840 (room pairs).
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

async function makeUser(email) {
  await asService("/auth/v1/admin/users", { method: "POST", body: { email, password: PASSWORD, email_confirm: true } });
  const r = await call("/auth/v1/token?grant_type=password", { method: "POST", body: { email, password: PASSWORD } });
  assert.equal(r.status, 200, `sign in ${email}`);
  return r.data;
}

const tok = {};
const id = {}; // fake people by short name

before(async () => {
  execSync("pnpm exec supabase db reset", { stdio: "ignore" });
  const org = await makeUser("organiser@example.test");
  const vol = await makeUser("volunteer@example.test");
  tok.org = org.access_token;
  tok.vol = vol.access_token;
  await asService("/rest/v1/staff", { method: "POST", body: { user_id: org.user.id, role: "organiser" } });
  await asService("/rest/v1/staff", { method: "POST", body: { user_id: vol.user.id, role: "volunteer" } });
  const fake = [["w1", "Female"], ["w2", "Female"], ["w3", "Female"], ["m1", "Male"], ["m2", "Male"]];
  for (const [i, [short, gender]] of fake.entries()) {
    const r = await asService("/rest/v1/registrations", {
      method: "POST",
      body: { full_name: `Test ${short}`, registration_number: `YSA-2026-10000${i}`, gender, dob: "2000-01-01",
        email: `${short}@example.test`, branch_ward: "Test Ward", stake: "Test Stake" },
    });
    assert.equal(r.status, 201, JSON.stringify(r.data));
    id[short] = r.data[0].id;
  }
});

test("new registrations start unverified; only organisers can change it", async () => {
  const all = await asService("/rest/v1/registrations?select=verified");
  assert.ok(all.data.every((r) => r.verified === false));
  assert.equal((await rpc("set_verified", { registration_id: id.w1, value: true }, tok.vol)).status, 403);
  assert.equal((await rpc("set_verified", { registration_id: id.w1, value: true })).status, 401);
  const direct = await call(`/rest/v1/registrations?id=eq.${id.w1}`, { method: "PATCH", body: { verified: true }, token: tok.org });
  assert.ok(direct.status >= 400 || direct.data.length === 0, "no direct table update");
  for (const k of Object.keys(id)) {
    const r = await rpc("set_verified", { registration_id: id[k], value: true }, tok.org);
    assert.equal(r.status, 200, JSON.stringify(r.data));
  }
});

test("check-in refuses unverified people; the counter counts verified people", async () => {
  await rpc("set_verified", { registration_id: id.m2, value: false }, tok.org);
  const no = await rpc("check_in", { registration_id: id.m2 }, tok.vol);
  assert.equal(no.status, 400, JSON.stringify(no.data));
  assert.equal(no.data.hint, "not_verified");
  const found = await rpc("staff_find", { q: "Test m2" }, tok.vol);
  assert.equal(found.data[0].verified, false);
  const yes = await rpc("check_in", { registration_id: id.m1 }, tok.vol);
  assert.equal(yes.status, 200, JSON.stringify(yes.data));
  const counts = await rpc("checkin_counts", {}, tok.vol);
  assert.deepEqual(counts.data, { checked_in: 1, total: 4 });
  await rpc("set_verified", { registration_id: id.m2, value: true }, tok.org);
});

test("pairs: organisers only; no mixed genders; only verified; nobody twice", async () => {
  assert.equal((await rpc("save_room_pairs", { rooms: [[id.w1, id.w2]] }, tok.vol)).status, 403);
  assert.equal((await call("/rest/v1/room_members?select=*", { token: tok.vol })).data.length, 0, "volunteer sees no rooms");
  const mixed = await rpc("save_room_pairs", { rooms: [[id.w1, id.m1]] }, tok.org);
  assert.equal(mixed.status, 400);
  assert.match(mixed.data.message, /women share with women/);
  const twice = await rpc("save_room_pairs", { rooms: [[id.w1, id.w2], [id.w1]] }, tok.org);
  assert.equal(twice.status, 409);
  const three = await rpc("save_room_pairs", { rooms: [[id.w1, id.w2, id.w3]] }, tok.org);
  assert.equal(three.status, 400);
  const ok = await rpc("save_room_pairs", { rooms: [[id.w1, id.w2], [id.w3], [id.m1, id.m2]] }, tok.org);
  assert.equal(ok.status, 200, JSON.stringify(ok.data));
  assert.equal(ok.data, 3);
  const direct = await call("/rest/v1/room_members", { method: "POST", token: tok.org,
    body: { registration_id: id.w3, room_no: 99 } });
  assert.ok(direct.status >= 400, "no direct writes");
});

async function rooms() {
  const r = await call("/rest/v1/room_members?select=registration_id,room_no", { token: tok.org });
  return Object.fromEntries(r.data.map((m) => [Object.keys(id).find((k) => id[k] === m.registration_id), m.room_no]));
}

test("swap and move keep the rules", async () => {
  let r = await rooms();
  assert.equal((await rpc("swap_room_members", { a: id.w1, b: id.m1 }, tok.org)).status, 400, "no swap across genders");
  assert.equal((await rpc("swap_room_members", { a: id.w1, b: id.w3 }, tok.org)).status, 204);
  const after = await rooms();
  assert.equal(after.w1, r.w3);
  assert.equal(after.w3, r.w1);
  // Room of w1 now has only w1: w2 can move in; m1 cannot.
  assert.equal((await rpc("move_to_room", { person: id.m1, to_room: after.w1 }, tok.org)).status, 400);
  const mv = await rpc("move_to_room", { person: id.w2, to_room: after.w1 }, tok.org);
  assert.equal(mv.status, 200, JSON.stringify(mv.data));
  // That room is now full.
  assert.equal((await rpc("move_to_room", { person: id.w3, to_room: after.w1 }, tok.org)).status, 400);
  const alone = await rpc("move_to_room", { person: id.w3, to_room: null }, tok.org);
  assert.equal(alone.status, 200);
  r = await rooms();
  assert.equal(Object.values(r).filter((n) => n === alone.data).length, 1);
});

test("someone unverified leaves their room and cannot be placed again", async () => {
  await rpc("set_verified", { registration_id: id.m2, value: false }, tok.org);
  const r = await rooms();
  assert.equal(r.m2, undefined);
  assert.equal((await rpc("move_to_room", { person: id.m2, to_room: null }, tok.org)).status, 400);
});
