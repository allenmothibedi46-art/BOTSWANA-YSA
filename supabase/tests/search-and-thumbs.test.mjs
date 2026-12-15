// Tests for migrations 20261215033426 (check-in search by part of a YSA number, double spaces) and
// 20261215033435 (organisers may add small photo copies under thumbs/, nothing else) (D-031).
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
const rpc = (fn, body, token) => call(`/rest/v1/rpc/${fn}`, { method: "POST", body, token });
const asService = (path, opts = {}) => call(path, { ...opts, key: SERVICE });
async function makeUser(email) {
  await asService("/auth/v1/admin/users", { method: "POST", body: { email, password: PASSWORD, email_confirm: true } });
  const r = await call("/auth/v1/token?grant_type=password", { method: "POST", body: { email, password: PASSWORD } });
  assert.equal(r.status, 200, `sign in ${email}`);
  return r.data;
}
const upload = (name, token, { upsert = false, method = "POST" } = {}) =>
  fetch(`${API}/storage/v1/object/profile-photos/${name}`, {
    method,
    headers: { apikey: ANON, Authorization: `Bearer ${token}`, "Content-Type": "image/jpeg", "x-upsert": String(upsert) },
    body: new Uint8Array([255, 216, 255, 217]),
  });

const tok = {};
before(async () => {
  execSync("pnpm exec supabase db reset", { stdio: "ignore" });
  const org = await makeUser("organiser@example.test");
  const vol = await makeUser("volunteer@example.test");
  tok.org = org.access_token;
  tok.vol = vol.access_token;
  assert.equal((await asService("/rest/v1/staff", { method: "POST", body: { user_id: org.user.id, role: "organiser" } })).status, 201);
  assert.equal((await rpc("set_staff_role", { user_email: "volunteer@example.test", new_role: "volunteer" }, tok.org)).status < 300, true);
  // Live-style numbers: A001… were added by organisers; phones chosen so "014" is in other people's phones.
  const people = [
    ["Test Kagiso Molefe", "YSA-2026-A014", "+267 71 111 111"],
    ["Test Neo  Dube", "YSA-2026-A004", "+267 71 014 222"], // double space, phone contains 014
    ["Test Lesedi Phiri", "YSA-2026-100140", "+267 72 014 333"],
    ["Test Mpho Sello", "YSA-2026-A140", "+267 73 444 444"],
  ];
  for (const [full_name, registration_number, phone] of people) {
    const r = await asService("/rest/v1/registrations", {
      method: "POST", prefer: "return=minimal",
      body: { full_name, registration_number, phone, dob: "2000-01-01", email: "x@example.test", payment_reference: "FAKE",
        branch_ward: "Test Ward", stake: "Test Stake", allergy: "None", diet: "None", verified: true },
    });
    assert.equal(r.status, 201, JSON.stringify(r.data));
  }
  // An original photo, put there as on the live project (service role, like the old registration form).
  const orig = await fetch(`${API}/storage/v1/object/profile-photos/YSA-2026-A014-1-x.jpg`, {
    method: "POST", headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, "Content-Type": "image/jpeg" },
    body: new Uint8Array([255, 216, 255, 217]),
  });
  assert.equal(orig.status, 200);
});

const find = async (q, token = tok.vol) => {
  const r = await rpc("staff_find", { q }, token);
  assert.equal(r.status, 200, JSON.stringify(r.data));
  return r.data.map((c) => c.registration_number).sort();
};

test("part of a YSA number finds that person, not phone look-alikes", async () => {
  assert.deepEqual(await find("A014"), ["YSA-2026-A014"]);
  assert.deepEqual(await find("a014"), ["YSA-2026-A014"]);
  assert.deepEqual(await find("YSA-2026-A014"), ["YSA-2026-A014"]);
  assert.deepEqual(await find(" ysa-2026-a014 "), ["YSA-2026-A014"]);
  assert.deepEqual(await find("A01"), ["YSA-2026-A014"]);
});

test("digits alone are still a phone search", async () => {
  assert.deepEqual(await find("014"), ["YSA-2026-100140", "YSA-2026-A004"]);
  assert.deepEqual(await find("2026"), [], "the year in every number does not match everyone");
});

test("names match whatever the spacing", async () => {
  assert.deepEqual(await find("neo dube"), ["YSA-2026-A004"]);
  assert.deepEqual(await find("NEO   DUBE"), ["YSA-2026-A004"]);
  assert.deepEqual(await find("%"), [], "a typed % is not a wildcard");
});

test("search is still staff only", async () => {
  const r = await rpc("staff_find", { q: "A014" });
  assert.ok(r.status >= 400);
});

test("organisers can add a copy under thumbs/, and nothing else", async () => {
  assert.equal((await upload("thumbs/YSA-2026-A014-1-x.jpg.jpg", tok.org)).status, 200, "organiser adds a copy");
  // cannot overwrite the copy or an original, cannot add outside thumbs/
  assert.ok((await upload("thumbs/YSA-2026-A014-1-x.jpg.jpg", tok.org, { upsert: true })).status >= 400, "no overwrite of a copy");
  assert.ok((await upload("YSA-2026-A014-1-x.jpg", tok.org, { upsert: true })).status >= 400, "no overwrite of an original");
  assert.ok((await upload("other.jpg", tok.org)).status >= 400, "no new file outside thumbs/");
  // volunteers and visitors cannot add copies
  assert.ok((await upload("thumbs/v.jpg", tok.vol)).status >= 400, "volunteer refused");
  assert.ok((await upload("thumbs/a.jpg", ANON)).status >= 400, "visitor refused");
  // nobody deletes from the browser
  await fetch(`${API}/storage/v1/object/profile-photos`, {
    method: "DELETE", headers: { apikey: ANON, Authorization: `Bearer ${tok.org}`, "Content-Type": "application/json" },
    body: JSON.stringify({ prefixes: ["YSA-2026-A014-1-x.jpg", "thumbs/YSA-2026-A014-1-x.jpg.jpg"] }),
  });
  const list = await fetch(`${API}/storage/v1/object/list/profile-photos`, {
    method: "POST", headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, "Content-Type": "application/json" },
    body: JSON.stringify({ prefix: "", limit: 100 }),
  }).then((r) => r.json());
  assert.ok(list.some((o) => o.name === "YSA-2026-A014-1-x.jpg"), "original still there after a delete attempt");
  const thumbs = await fetch(`${API}/storage/v1/object/list/profile-photos`, {
    method: "POST", headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, "Content-Type": "application/json" },
    body: JSON.stringify({ prefix: "thumbs/", limit: 100 }),
  }).then((r) => r.json());
  assert.equal(thumbs.length, 1, "copy still there after a delete attempt");
});

test("staff can sign links to copies; a missing copy is reported per file", async () => {
  const r = await fetch(`${API}/storage/v1/object/sign/profile-photos`, {
    method: "POST", headers: { apikey: ANON, Authorization: `Bearer ${tok.vol}`, "Content-Type": "application/json" },
    body: JSON.stringify({ expiresIn: 60, paths: ["thumbs/YSA-2026-A014-1-x.jpg.jpg", "thumbs/missing.jpg"] }),
  });
  assert.equal(r.status, 200);
  const items = await r.json();
  assert.ok(items[0].signedURL, "existing copy signed");
  assert.ok(!items[1].signedURL && items[1].error, "missing copy: no link, an error instead");
});
