// Screenshots of every staff page (phone 390px + laptop 1280px) with FAKE data on the LOCAL stack, plus a
// check that no page scrolls sideways on a phone (prints OVERFLOW). Resets the local database.
// Run: pnpm exec supabase start; node staff/tests/screenshots.mjs   (OUT=<dir>, ROOT=<other staff/public>, TAGS_ONLY=1)
// Not part of `pnpm test`. Serves staff/public with the real _headers CSP (Supabase host swapped for local).
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import assert from "node:assert/strict";

const REPO = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const ROOT = process.env.ROOT ?? path.join(REPO, "staff/public");
const OUT = process.env.OUT ?? fs.mkdtempSync(path.join((await import("node:os")).tmpdir(), "ysa-shots-"));
console.log("screenshots in", OUT);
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
const regs = (await call("/rest/v1/registrations?select=id,full_name,pass_token&order=registration_number", { key: SERVICE })).data;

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
// add more fake people so lists look real
for (let i = 5; i < 14; i++) await call("/rest/v1/registrations", { key: SERVICE, method: "POST", prefer: "return=minimal", body: {
  full_name: `Fake Person ${i}`, registration_number: `YSA-2026-0000${10+i}`, phone: "+267 71 000 000", dob: "1999-01-01",
  email: `f${i}@example.test`, payment_reference: "FAKE", branch_ward: i%2 ? "Mogoditshane Ward" : "Broadhurst Ward",
  stake: i%3 ? "Gaborone Botswana Stake" : "Francistown District", gender: i%2 ? "Male" : "Female", verified: true } });
const page = await newPage();
await page.goto(BASE + "/"); await page.waitForTimeout(800); await page.screenshot({ path: path.join(OUT, "00-signin.png"), fullPage: true });
await page.fill("#email", "organiser@example.test"); await page.fill("#password", PW);
await page.click("button[type=submit]"); await page.waitForTimeout(2500);
if (!process.env.TAGS_ONLY) {
  await page.screenshot({ path: path.join(OUT, "01-home.png"), fullPage: true });
  for (const p of ["checkin", "verify", "rooms", "emails", "staff", "account", "tags"]) {
    await page.goto(`${BASE}/${p}`); await page.waitForTimeout(2000);
    const wide = await page.evaluate(() => { const W = document.documentElement.clientWidth; return [document.documentElement.scrollWidth, ...[...document.querySelectorAll("body *")].filter((e) => e.getBoundingClientRect().right > W + 1 && e.getClientRects().length).slice(0, 4).map((e) => e.tagName + "#" + e.id + "." + e.className)]; });
    if (wide[0] > 390) console.log("OVERFLOW", p, wide);
    await page.screenshot({ path: path.join(OUT, `02-${p}.png`), fullPage: true });
  }
  await page.goto(`${BASE}/checkin`); await page.waitForTimeout(1500);
  await page.fill("#q", "Kag"); await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(OUT, "03-checkin-search.png"), fullPage: true });
  await page.click(".result"); await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(OUT, "04-checkin-card.png"), fullPage: true });
  const pass = await newPage();
  await pass.goto(`${BASE}/pass?t=${regs[0].pass_token}`); await pass.waitForTimeout(1500);
  await pass.screenshot({ path: path.join(OUT, "05-pass.png"), fullPage: true });
  const d = await newPage({ width: 1280, height: 800 });
  await d.goto(BASE + "/"); await d.waitForTimeout(800); await d.screenshot({ path: path.join(OUT, "10-desk-signin.png") });
  await d.fill("#email", "organiser@example.test"); await d.fill("#password", PW);
  await d.click("button[type=submit]"); await d.waitForTimeout(2500);
  await d.screenshot({ path: path.join(OUT, "11-desk-home.png") });
  for (const p of ["verify", "rooms", "checkin", "person?id=" + regs[0].id, "tags"]) {
    await d.goto(`${BASE}/${p}`); await d.waitForTimeout(2500);
    await d.screenshot({ path: path.join(OUT, `12-desk-${p.split("?")[0]}.png`) });
  }
}
const t = await newPage({ width: 1280, height: 1400 });
await t.goto(BASE + "/"); await t.fill("#email", "organiser@example.test"); await t.fill("#password", PW);
await t.click("button[type=submit]"); await t.waitForTimeout(2000);
await t.goto(`${BASE}/tags`); await t.waitForSelector(".sheet .tag"); await t.waitForTimeout(3000);
console.log("MEASURE", JSON.stringify(await t.evaluate(() => { const g = (sel) => { const e = document.querySelector(sel); const c = getComputedStyle(e); const r = e.getBoundingClientRect(); return [sel, Math.round(r.top), Math.round(r.height), c.marginTop, c.marginBottom, c.lineHeight, c.fontSize, c.fontFamily.slice(0,12)]; }; return [".tag .photo", ".tag .name", ".tag .name span", ".tag .ward", ".tag .unit"].map(g); })));
await (await t.$(".sheet")).screenshot({ path: path.join(OUT, "tag-sheet.png") });
console.log("problems", problems);
await browser.close(); server.close();
