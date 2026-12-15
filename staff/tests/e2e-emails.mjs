// End-to-end check of the pass emails page + send-passes function, LOCAL stack, fake data only.
// Emails go to the local Mailpit only. Needs: pnpm exec supabase functions serve --env-file <file> with
// GMAIL_USER=<any>, SMTP_HOST=supabase_inbucket_BOTSWANA-YSA, SMTP_PORT=1025, SMTP_TLS=false,
// PASS_BASE_URL=http://localhost:8790/pass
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
    relationship: "Mother", profile_photo_path: i === 0 ? "test/kagiso.png" : null, verified: i !== 2 } });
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

// ---- pass emails ----
const MAIL = st.MAILPIT_URL ?? "http://127.0.0.1:54324";
await fetch(`${MAIL}/api/v1/messages`, { method: "DELETE" });
const mails = async () => (await (await fetch(`${MAIL}/api/v1/messages?limit=50`)).json()).messages ?? [];
const o = await newPage({ width: 900, height: 1100 });
await signIn(o, "organiser@example.test");
await o.goto(`${BASE}/emails`);
await o.waitForFunction(() => /0 sent · 3 not sent yet/.test(document.getElementById("counts").textContent));
await o.click("#test button[type=submit]");
await o.waitForFunction(() => /Sent\. Check/.test(document.getElementById("test-msg").textContent), null, { timeout: 30000 });
let m = await mails();
assert.equal(m.length, 1);
assert.match(m[0].Subject, /Sample Participant/);
assert.equal(m[0].To[0].Address, "organiser@example.test");
assert.equal(await o.textContent("#counts").then((t) => /0 sent/.test(t)), true, "a test email does not count");

// Early click (user, 2026-12-15: "nothing happens when I click"): pages are drawn before their script is
// ready. A click on Send in that gap must not reload the page, and must still lead to one confirm box.
{
  let dialogs = 0;
  const onDialog = (d) => { dialogs++; d.dismiss(); };
  o.on("dialog", onDialog);
  await o.route("**/js/emails.js", async (route) => { await new Promise((r) => setTimeout(r, 1500)); await route.continue(); });
  await o.goto(`${BASE}/emails`, { waitUntil: "commit" });
  await o.waitForSelector("#send-btn", { state: "visible" });
  let loads = 0;
  const onLoad = () => loads++;
  o.on("framenavigated", onLoad);
  await o.click("#send-btn", { noWaitAfter: true });
  await o.waitForTimeout(3500);
  o.off("framenavigated", onLoad);
  o.off("dialog", onDialog);
  await o.unroute("**/js/emails.js");
  console.log(`early click: page reloaded ${loads} time(s), confirm boxes: ${dialogs}`);
  assert.equal(loads, 0, "an early click must not reload the page");
  assert.equal(dialogs, 1, "an early click still asks once");
  await o.waitForFunction(() => /0 sent · 3 not sent yet/.test(document.getElementById("counts").textContent));
}
o.once("dialog", (d) => d.accept());
await o.click("#send-btn");
await o.waitForFunction(() => /Done: 3 sent/.test(document.getElementById("send-msg").textContent), null, { timeout: 60000 });
await o.waitForFunction(() => /3 sent · 0 not sent yet/.test(document.getElementById("counts").textContent));
await o.screenshot({ path: path.join(OUT, "emails-page.png"), fullPage: true });
m = await mails();
assert.equal(m.length, 4, "the unverified person gets no email");
const toList = m.map((x) => x.To[0].Address).sort();
assert.deepEqual(toList, ["organiser@example.test", "p0@example.test", "p1@example.test", "p3@example.test"]);
// the email to Lesedi links to Lesedi's pass, and the link opens the pass page
const lesediMail = m.find((x) => x.To[0].Address === "p3@example.test");
assert.match(lesediMail.Subject, /Lesedi Phiri/);
const full = await (await fetch(`${MAIL}/api/v1/message/${lesediMail.ID}`)).json();
const lesediTok = regs.find((r) => r.full_name === "Lesedi Phiri").pass_token;
assert.ok(full.Text.includes(`/pass?t=${lesediTok}`), "text part has the right link");
assert.ok(full.HTML.includes(`/pass?t=${lesediTok}`), "html part has the right link");
const kagsMail = m.find((x) => x.To[0].Address === "p0@example.test");
const kags = await (await fetch(`${MAIL}/api/v1/message/${kagsMail.ID}`)).json();
assert.match(kags.Text, /^Dumela Kags,/, "preferred name used");
assert.match(kagsMail.Subject, /Kagiso Molefe/, "ALL-CAPS name tidied");
assert.match(kags.Text, /Your place at the conference is confirmed\./);
fs.writeFileSync(path.join(OUT, "email.html"), full.HTML);
fs.writeFileSync(path.join(OUT, "email.txt"), full.Text);
const pass = await newPage();
await pass.goto(full.Text.match(/http\S+pass\?t=[0-9a-f]{32}/)[0]);
await pass.waitForSelector("#pass:not(.hidden)");
assert.equal(await pass.textContent("#number"), "YSA-2026-000004");
const em = await newPage({ width: 600, height: 900 });
await em.setContent(full.HTML);
await em.screenshot({ path: path.join(OUT, "email.png"), fullPage: true });

// nobody gets a second email
o.once("dialog", (d) => d.accept());
await o.click("#send-btn");
await o.waitForFunction(() => /Everyone with an email address has been sent/.test(document.getElementById("send-msg").textContent));
const direct = await fetch(`${API}/functions/v1/send-passes`, { method: "POST", headers: { apikey: ANON,
  Authorization: `Bearer ${(await call("/auth/v1/token?grant_type=password", { method: "POST", body: { email: "organiser@example.test", password: PW } })).data.access_token}`,
  "Content-Type": "application/json" }, body: JSON.stringify({ mode: "batch", size: 25 }) });
assert.deepEqual(await direct.json(), { ok: true, sent: 0, failed: 0, done: true });
assert.equal((await mails()).length, 4, "still 4 emails");

// volunteers and visitors can't send
const volTok = (await call("/auth/v1/token?grant_type=password", { method: "POST", body: { email: "volunteer@example.test", password: PW } })).data.access_token;
for (const [who, token] of [["volunteer", volTok], ["visitor", ANON]]) {
  const r = await fetch(`${API}/functions/v1/send-passes`, { method: "POST", headers: { apikey: ANON, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ mode: "test", to: "x@example.test" }) });
  assert.ok([401, 403].includes(r.status), `${who}: ${r.status}`);
}
const claim = await call("/rest/v1/rpc/claim_pass_emails", { method: "POST", token: volTok, body: { batch: 5 } });
assert.ok(claim.status >= 400, "volunteer cannot claim");
assert.equal((await mails()).length, 4);

console.log("problems:", problems.length ? problems : "none");
await browser.close(); server.close();
