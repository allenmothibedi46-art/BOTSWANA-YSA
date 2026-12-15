// End-to-end check of the staff accounts + change-password pages, LOCAL stack, fake data only.
// Needs the local functions server too: pnpm exec supabase functions serve
// Not part of `pnpm test` (needs Docker + Chromium). Run: pnpm exec supabase start; node staff/tests/e2e-checkin.mjs
// Resets the local database. Serves staff/public with the real _headers CSP (Supabase host swapped for local).
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import assert from "node:assert/strict";

const REPO = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const ROOT = path.join(REPO, "staff/public");
const OUT = process.env.E2E_OUT ?? fs.mkdtempSync(path.join((await import("node:os")).tmpdir(), "ysa-e2e-"));
const st = JSON.parse(execSync("pnpm exec supabase status -o json", { cwd: REPO, encoding: "utf8" }));
const API = st.API_URL; assert.match(API, /^http:\/\/127\.0\.0\.1/);
const PUB = st.PUBLISHABLE_KEY, SERVICE = st.SERVICE_ROLE_KEY, ANON = st.ANON_KEY;
const PW = "test-password-123";

async function call(p, { key = ANON, token, method = "GET", body, prefer = "return=representation", headers = {} } = {}) {
  const r = await fetch(API + p, { method, headers: { apikey: key, Authorization: `Bearer ${token ?? key}`,
    "Content-Type": "application/json", Prefer: prefer, ...headers }, body: body === undefined ? undefined : (body instanceof Uint8Array ? body : JSON.stringify(body)) });
  const t = await r.text(); return { status: r.status, data: t ? JSON.parse(t) : null };
}
async function user(email) {
  const r = await call("/auth/v1/admin/users", { key: SERVICE, method: "POST", body: { email, password: PW, email_confirm: true } });
  return r.data.id;
}

// ---- fake data ----
execSync("pnpm exec supabase db reset", { cwd: REPO, stdio: "ignore" });
// The duplicate guard is NOT on live (user skipped it); load the draft locally so the page's
// duplicate handling (still in checkin.js, inactive without it) keeps being tested.
execSync("docker exec -i supabase_db_BOTSWANA-YSA psql -U postgres -v ON_ERROR_STOP=1 -q",
  { cwd: REPO, input: fs.readFileSync(path.join(REPO, "supabase/drafts/checkin_duplicate_guard.sql")) });
const orgId = await user("organiser@example.test");
const volId = await user("volunteer@example.test");
await call("/rest/v1/staff", { key: SERVICE, method: "POST", body: [{ user_id: orgId, role: "organiser" }, { user_id: volId, role: "volunteer" }] });
const people = [
  ["KAGISO MOLEFE", "Kags", "YSA-2026-000001"], ["Test Neo Dube", null, "YSA-2026-000002"],
  ["test neo  dube", null, "YSA-2026-000003"], ["Lesedi Phiri", null, "YSA-2026-000004"],
];
for (const [i, [full_name, preferred_name, registration_number]] of people.entries()) {
  const r = await call("/rest/v1/registrations", { key: SERVICE, method: "POST", prefer: "return=minimal", body: {
    full_name, preferred_name, registration_number, phone: `+267 71 000 00${i}`, dob: "2000-01-01",
    email: `p${i}@example.test`, payment_reference: "FAKE", branch_ward: "Test Ward", stake: "Gaborone Stake",
    allergy: i === 0 ? "Peanuts" : "None", diet: "None", emergency_name: "Test Parent", emergency_phone: "+267 72 000 000",
    relationship: "Mother", profile_photo_path: i === 0 ? "test/kagiso.png" : null, verified: true } });
  assert.equal(r.status, 201, JSON.stringify(r.data));
}
// fake photo
const photo = await fetch(`${API}/storage/v1/object/profile-photos/test/kagiso.png`, { method: "POST",
  headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, "Content-Type": "image/png" },
  body: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkqPcFAAH/AXvH0FkAAAAASUVORK5CYII=", "base64") });
console.log("photo upload", photo.status);
const regs = (await call("/rest/v1/registrations?select=full_name,pass_token&order=registration_number", { key: SERVICE })).data;

// ---- static server with the real _headers CSP, Supabase host swapped for the local one ----
const headers = Object.fromEntries(fs.readFileSync(path.join(ROOT, "_headers"), "utf8").split("\n\n")[0].split("\n").slice(1)
  .map((l) => l.trim()).filter(Boolean).map((l) => [l.slice(0, l.indexOf(":")), l.slice(l.indexOf(":") + 1).trim()]));
headers["Content-Security-Policy"] = headers["Content-Security-Policy"]
  .replaceAll("https://aqgwttwucetkpzceuitx.supabase.co", API).replaceAll("wss://aqgwttwucetkpzceuitx.supabase.co", "ws://127.0.0.1:54321");
const types = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".png": "image/png" };
const server = http.createServer((req, res) => {
  const u = new URL(req.url, "http://x");
  if (u.pathname === "/config.js") {
    res.writeHead(200, { "Content-Type": "text/javascript", ...headers });
    return res.end(`window.APP_CONFIG = { SUPABASE_URL: "${API}", SUPABASE_PUBLISHABLE_KEY: "${PUB}" };`);
  }
  let f = path.join(ROOT, u.pathname === "/" ? "index.html" : u.pathname);
  if (!path.extname(f)) f += ".html";
  if (!f.startsWith(ROOT) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { "Content-Type": types[path.extname(f)] ?? "application/octet-stream", ...headers });
  fs.createReadStream(f).pipe(res);
}).listen(8790);
const BASE = "http://localhost:8790";

const browser = await chromium.launch();
const problems = [];
async function newPage(viewport = { width: 390, height: 844 }) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, permissions: ["camera"] });
  const page = await ctx.newPage();
  page.on("console", (m) => { if (m.type() === "error") problems.push(`${page.url()}: ${m.text()}`); });
  page.on("pageerror", (e) => problems.push(`${page.url()}: ${e.message}`));
  return page;
}
async function signIn(page, email) {
  await page.goto(`${BASE}/?next=/checkin`);
  await page.fill("#email", email); await page.fill("#password", PW);
  await page.click("button[type=submit]");
  await page.waitForURL((u) => u.pathname === "/checkin");
  await page.waitForFunction(() => /checked in/.test(document.getElementById("counter").textContent));
}

// ---- staff accounts ----
const o = await newPage({ width: 900, height: 1000 });
await signIn(o, "organiser@example.test");
await o.goto(`${BASE}/staff`);
await o.waitForFunction(() => /2 people/.test(document.getElementById("list-msg").textContent));
const temp = await o.inputValue("#password");
assert.match(temp, /^[a-zA-Z2-9]{12}$/);
await o.fill("#email", "New.Volunteer@example.test");
await o.click("#add button[type=submit]");
await o.waitForFunction(() => !/Adding/.test(document.getElementById("add-msg").textContent), null, { timeout: 30000 });
console.log("add:", await o.textContent("#add-msg"));
await o.waitForFunction(() => /3 people/.test(document.getElementById("list-msg").textContent));
await o.screenshot({ path: path.join(OUT, "staff.png"), fullPage: true });
// adding the same person again only changes the role
await o.fill("#email", "new.volunteer@example.test");
await o.selectOption("#role", "organiser");
await o.click("#add button[type=submit]");
await o.waitForFunction(() => /already had an account/.test(document.getElementById("add-msg").textContent), null, { timeout: 20000 });
await o.selectOption("#role", "volunteer");
await o.fill("#email", "new.volunteer@example.test");
await o.click("#add button[type=submit]");
await o.waitForFunction(() => /role set to volunteer/.test(document.getElementById("add-msg").textContent), null, { timeout: 20000 });

// the new volunteer signs in with the temporary password, changes it, can't open staff accounts
const v = await newPage();
await v.goto(`${BASE}/?next=/checkin`);
await v.fill("#email", "new.volunteer@example.test"); await v.fill("#password", temp);
await v.click("button[type=submit]");
await v.waitForURL((u) => u.pathname === "/checkin");
await v.goto(`${BASE}/staff`);
await v.waitForFunction(() => /This page is for: organiser/.test(document.body.textContent));
await v.goto(`${BASE}/account`);
await v.waitForFunction(() => document.getElementById("who").textContent.length > 0);
await v.fill("#pw1", "my-own-password-1"); await v.fill("#pw2", "my-own-password-1");
await v.click("#change button[type=submit]");
await v.waitForFunction(() => /Password changed/.test(document.getElementById("msg").textContent));
const relog = await call("/auth/v1/token?grant_type=password", { method: "POST", body: { email: "new.volunteer@example.test", password: "my-own-password-1" } });
assert.equal(relog.status, 200, "new password works");
const volTok = relog.data.access_token;

// direct calls: volunteer and visitor can't create accounts or list staff
const fn = (token, body) => fetch(`${API}/functions/v1/create-staff`, { method: "POST",
  headers: { apikey: ANON, Authorization: `Bearer ${token}`, "Content-Type": "application/json" }, body: JSON.stringify(body) });
const r1 = await fn(volTok, { email: "x@example.test", role: "organiser", password: "aaaaaaaaaaaa" });
assert.equal(r1.status, 403, await r1.text());
const r2 = await fn(ANON, { email: "x@example.test", role: "organiser", password: "aaaaaaaaaaaa" });
assert.ok([401, 403].includes(r2.status), `anon: ${r2.status}`);
const list = await call("/rest/v1/rpc/staff_list", { method: "POST", token: volTok, body: {} });
assert.equal(list.status, 403);
const users = await call("/auth/v1/admin/users", { key: SERVICE });
assert.ok(!users.data.users.some((u) => u.email === "x@example.test"), "no account was created");

// organiser removes access
o.once("dialog", (d) => d.accept());
await o.goto(`${BASE}/staff`);
await o.waitForFunction(() => /3 people/.test(document.getElementById("list-msg").textContent));
const row = o.locator("li", { hasText: "new.volunteer@example.test" });
await row.getByText("Remove access").click();
await o.waitForFunction(() => /2 people/.test(document.getElementById("list-msg").textContent));
const after = await call("/rest/v1/rpc/staff_find", { method: "POST", token: volTok, body: { q: "kagiso" } });
assert.equal(after.status, 403, "removed volunteer has no access");

console.log("problems:", problems.length ? problems : "none");
await browser.close(); server.close();
