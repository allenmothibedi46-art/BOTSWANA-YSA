// Stress / speed test of the staff app on the LOCAL stack with FAKE data at conference scale
// (250 people, ~210 photos at phone-upload sizes), over a simulated slow network (hotel wifi / 3G).
// Measures page load and action times and counts network requests; checks double-taps and fast typing.
// Not part of `pnpm test`. Run: pnpm exec supabase start; node staff/tests/stress.mjs
//   NET=wifi|3g|none (default wifi)  PHOTOS=<dir with small.jpg, mid.jpg, phone.jpg> (else 1 tiny PNG)
// Resets the local database.
import { createRequire } from "node:module";
const { chromium } = createRequire(import.meta.url)("playwright");
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import assert from "node:assert/strict";

const REPO = path.resolve(path.dirname(new URL(import.meta.url).pathname), "../..");
const ROOT = process.env.ROOT ?? path.join(REPO, "staff/public");
const st = JSON.parse(execSync("pnpm exec supabase status -o json", { cwd: REPO, encoding: "utf8" }));
const API = st.API_URL; assert.match(API, /^http:\/\/127\.0\.0\.1/);
const PUB = st.PUBLISHABLE_KEY, SERVICE = st.SERVICE_ROLE_KEY;
const PW = "test-password-123";
const NETS = {
  none: null,
  wifi: { latency: 250, down: 2e6, up: 1e6 },    // busy hotel wifi, far from the Supabase region [assumption]
  "3g": { latency: 400, down: 1.2e6, up: 0.6e6 },  // mobile data fallback
};
const NET = NETS[process.env.NET ?? "wifi"];

async function call(p, { key = SERVICE, token, method = "GET", body, prefer = "return=representation", headers = {} } = {}) {
  const r = await fetch(API + p, { method, headers: { apikey: key, Authorization: `Bearer ${token ?? key}`,
    "Content-Type": "application/json", Prefer: prefer, ...headers }, body: body === undefined ? undefined : (body instanceof Uint8Array ? body : JSON.stringify(body)) });
  const t = await r.text(); return { status: r.status, data: t ? JSON.parse(t) : null };
}
async function user(email) {
  const r = await call("/auth/v1/admin/users", { method: "POST", body: { email, password: PW, email_confirm: true } });
  return r.data.id;
}

// ---------------------------------------------------------------- fake data at conference scale
execSync("pnpm exec supabase db reset", { cwd: REPO, stdio: "ignore" });
const orgId = await user("organiser@example.test");
const volId = await user("volunteer@example.test");
await call("/rest/v1/staff", { method: "POST", body: [{ user_id: orgId, role: "organiser" }, { user_id: volId, role: "volunteer" }] });
let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
const pick = (a) => a[Math.floor(rnd() * a.length)];
const FIRST = ["Kagiso", "Lesedi", "Neo", "Thato", "Boitumelo", "Onalenna", "Tumelo", "Kitso", "Masego", "Oratile", "Refilwe",
  "Tshepo", "Gaone", "Keabetswe", "Mpho", "Bonolo", "Amogelang", "Kelebogile", "Phenyo", "Tebogo"];
const LAST = ["Molefe", "Phiri", "Dube", "Kgosi", "Sebina", "Mothibi", "Seretse", "Ramotswe", "Modise", "Tau", "Mmusi",
  "Ntshole", "Kgotlaetsile", "Moabi", "Gaolathe", "Segokgo"];
const WARDS = ["Broadhurst Ward", "Mogoditshane Ward", "Gaborone 1st Ward", "Francistown Ward", "Kanye Branch", "Palapye Branch"];
const STAKES = ["Gaborone Botswana Stake", "Francistown Botswana District", "Kanye Botswana District", "Botswana/Namibia Mission", "District"];
const people = [];
for (let i = 0; i < 250; i++) {
  let full = `${pick(FIRST)} ${pick(FIRST)} ${pick(LAST)}`;
  if (i % 17 === 0) full = full.toUpperCase();
  if (i % 23 === 0) full = full.replace(" ", "  "); // double space, as some live rows have
  if (i === 5) full = "Oratilwe Kelebogile Gaolatlhe-Ntshole Ramotswe-Segokgo"; // very long
  people.push({ full_name: full, preferred_name: i % 9 === 0 ? pick(FIRST) : null,
    registration_number: `YSA-2026-${String(100000 + i)}`, phone: `+267 7${String(1000000 + i * 37).slice(0, 7)}`,
    dob: `${1994 + (i % 12)}-0${1 + (i % 9)}-1${i % 9}`, email: `p${i}@example.test`, payment_reference: "FAKE",
    branch_ward: pick(WARDS), stake: pick(STAKES), gender: i % 2 ? "Male" : "Female",
    allergy: i % 11 === 0 ? "Peanuts and shellfish, carries an EpiPen" : "None", diet: i % 13 === 0 ? "Vegetarian" : "None",
    emergency_name: "Test Parent", emergency_phone: "+267 72 000 000", relationship: "Mother",
    profile_photo_path: i % 6 === 5 ? null : `stress/p${i}.jpg`, verified: i % 25 !== 0 });
}
for (let i = 0; i < people.length; i += 100) {
  const r = await call("/rest/v1/registrations", { method: "POST", prefer: "return=minimal", body: people.slice(i, i + 100) });
  assert.equal(r.status, 201, JSON.stringify(r.data));
}
const PHOTOS = process.env.PHOTOS;
const tiny = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkqPcFAAH/AXvH0FkAAAAASUVORK5CYII=", "base64");
const files = PHOTOS ? { small: fs.readFileSync(path.join(PHOTOS, "small.jpg")), mid: fs.readFileSync(path.join(PHOTOS, "mid.jpg")),
  phone: fs.readFileSync(path.join(PHOTOS, "phone.jpg")) } : null;
let photoBytes = 0;
await Promise.all(people.map(async (p, i) => {
  if (!p.profile_photo_path) return;
  const body = files ? (i % 20 === 0 ? files.phone : i % 4 === 0 ? files.mid : files.small) : tiny;
  photoBytes += body.length;
  const r = await fetch(`${API}/storage/v1/object/profile-photos/${p.profile_photo_path}`, { method: "POST",
    headers: { apikey: SERVICE, Authorization: `Bearer ${SERVICE}`, "Content-Type": "image/jpeg" }, body });
  assert.equal(r.status, 200);
}));
const regs = (await call("/rest/v1/registrations?select=id,full_name,registration_number,pass_token,verified,profile_photo_path&order=registration_number")).data;
console.log(`seeded ${regs.length} people, ${(photoBytes / 1e6).toFixed(0)} MB of photos; network: ${process.env.NET ?? "wifi"}`, NET ?? "");

// ---------------------------------------------------------------- static server (real CSP)
// _headers rules as Cloudflare applies them: every matching block, in file order (path prefix match is enough here).
const rules = [];
for (const line of fs.readFileSync(path.join(ROOT, "_headers"), "utf8").split("\n")) {
  if (!line.trim() || line.trim().startsWith("#")) continue;
  if (!/^\s/.test(line)) { rules.push({ prefix: line.trim().replace(/\*$/, ""), h: {} }); continue; } // not indented: new rule
  const t = line.trim(); rules.at(-1).h[t.slice(0, t.indexOf(":"))] = t.slice(t.indexOf(":") + 1).trim();
}
const headersFor = (p) => {
  const out = { "Cache-Control": "public, max-age=0, must-revalidate" };
  for (const r of rules) if (p.startsWith(r.prefix)) Object.assign(out, r.h);
  if (out["Content-Security-Policy"]) out["Content-Security-Policy"] = out["Content-Security-Policy"]
    .replaceAll("https://aqgwttwucetkpzceuitx.supabase.co", API).replaceAll("wss://aqgwttwucetkpzceuitx.supabase.co", "ws://127.0.0.1:54321");
  return out;
};
const types = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".png": "image/png" };
const server = http.createServer((req, res) => {
  const u = new URL(req.url, "http://x");
  if (u.pathname === "/config.js") {
    res.writeHead(200, { "Content-Type": "text/javascript", ...headersFor("/config.js") });
    return res.end(`window.APP_CONFIG = { SUPABASE_URL: "${API}", SUPABASE_PUBLISHABLE_KEY: "${PUB}" };`);
  }
  let f = path.join(ROOT, u.pathname === "/" ? "index.html" : u.pathname);
  if (!path.extname(f)) f += ".html";
  if (!f.startsWith(ROOT) || !fs.existsSync(f)) { res.writeHead(404); return res.end(); }
  // ETag + 304, as Cloudflare does, so "check every time" costs a round trip but no download
  const stat = fs.statSync(f); const etag = `"${stat.size}-${stat.mtimeMs}"`;
  const h = { "Content-Type": types[path.extname(f)] ?? "application/octet-stream", ETag: etag, ...headersFor(u.pathname) };
  if (req.headers["if-none-match"] === etag) { res.writeHead(304, h); return res.end(); }
  res.writeHead(200, h);
  fs.createReadStream(f).pipe(res);
}).listen(8791);
const BASE = "http://localhost:8791";

// ---------------------------------------------------------------- browser helpers
const browser = await chromium.launch();
const problems = [];
const results = [];
async function newPage(viewport = { width: 390, height: 844 }) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, permissions: ["camera"] });
  const page = await ctx.newPage();
  if (NET) {
    const cdp = await ctx.newCDPSession(page);
    await cdp.send("Network.enable");
    await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: NET.latency,
      downloadThroughput: NET.down / 8, uploadThroughput: NET.up / 8 });
    page.cdp = cdp;
  }
  page.reqs = [];
  page.on("request", (r) => page.reqs.push(r.url().startsWith(API) ? "api:" + new URL(r.url()).pathname.replace(/\/[0-9a-f-]{36}|\/stress\/.*$/g, "/…") : "static"));
  page.on("console", (m) => { if (m.type() === "error") problems.push(`${page.url()}: ${m.text()}`); });
  page.on("pageerror", (e) => problems.push(`${page.url()}: ${e.message}`));
  page.on("response", (r) => { if (r.status() >= 400 || /octet-stream/.test(r.headers()["content-type"] ?? "")) problems.push(`HTTP ${r.status()} ${r.headers()["content-type"]} ${r.url()}`); });
  return page;
}
async function measure(page, label, action, ready, { timeout = 120000, soft = false } = {}) {
  page.reqs.length = 0;
  const t0 = Date.now();
  await action();
  const [fn, arg] = Array.isArray(ready) ? ready : [ready, null];
  try {
    await page.waitForFunction(fn, arg, { timeout, polling: 50 });
  } catch (e) {
    if (!soft || e.name !== "TimeoutError") throw e;
    results.push({ label, ms: null, note: `not finished after ${timeout / 60000} min` });
    console.log(`  >${timeout / 60000} min  ${label}  (NOT FINISHED)`);
    return null;
  }
  const ms = Date.now() - t0;
  const api = page.reqs.filter((r) => r.startsWith("api:"));
  const byPath = {};
  for (const r of api) byPath[r.slice(4)] = (byPath[r.slice(4)] ?? 0) + 1;
  results.push({ label, ms, api: api.length, static: page.reqs.length - api.length, top: Object.entries(byPath).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `${k}×${v}`).join(" ") });
  console.log(`${String(ms).padStart(6)} ms  api ${String(api.length).padStart(3)}  static ${String(page.reqs.length - api.length).padStart(2)}  ${label}`);
  return ms;
}
// "element id's text matches re" (CSP forbids string predicates, so these are functions + args)
const has = (id, re, extra = "") => [(a) => new RegExp(a.re).test(document.getElementById(a.id)?.textContent ?? "")
  && (a.extra !== "auth" || document.documentElement.dataset.auth === "ok"), { id, re: re.source, extra }];

// ---------------------------------------------------------------- 1. organiser: sign in + every page
const o = await newPage({ width: 390, height: 844 });
await measure(o, "sign-in page (cold, nothing cached)", () => o.goto(BASE + "/"), () => getComputedStyle(document.getElementById("signin-screen")).visibility === "visible" && document.getElementById("email").offsetParent !== null);
await o.fill("#email", "organiser@example.test"); await o.fill("#password", PW);
await measure(o, "sign in → home with counter", () => o.click("button[type=submit]"), has("home-in", /\d/));
await measure(o, "home (reload, role remembered)", () => o.reload(), has("home-in", /\d/, "auth"));
await measure(o, "check-in desk ready", () => o.goto(BASE + "/checkin"), has("counter", /checked in/));
if (process.env.PROFILE) console.log(await o.evaluate(() => performance.getEntriesByType("resource").concat(performance.getEntriesByType("navigation"))
  .map((e) => `${String(Math.round(e.startTime)).padStart(5)}–${String(Math.round(e.responseEnd)).padStart(5)} ${e.name.replace(/^https?:\/\/[^/]+/, "").slice(0, 70)}`).sort().join("\n")));
await measure(o, "verified attendees list", () => o.goto(BASE + "/verify"), () => document.querySelectorAll("#list li").length > 200);
await measure(o, "room pairs page", () => o.goto(BASE + "/rooms"), has("status", /^(?!Loading)./));
let dialogs = 0; o.on("dialog", (d) => { dialogs++; d.accept(); });
await measure(o, "make pairs (240 people)", () => o.click("#make"), has("status", /[1-9]\d* in \d+ rooms/));
await measure(o, "pass emails page", () => o.goto(BASE + "/emails"), has("counts", /sent/));
await measure(o, "staff accounts page", () => o.goto(BASE + "/staff"), () => document.querySelectorAll("#list li").length >= 2);
const someone = regs.find((r) => r.verified);
await measure(o, "edit details (one person)", () => o.goto(`${BASE}/person?id=${someone.id}`), () => document.querySelector("input[name=full_name]").value.length > 0 && !document.documentElement.dataset.loading);

// tags: laptop size, all photos
const t = await newPage({ width: 1280, height: 900 });
await t.goto(BASE + "/"); await t.fill("#email", "organiser@example.test"); await t.fill("#password", PW);
await t.click("button[type=submit]"); await t.waitForFunction(...has("home-in", /\d/));
await measure(t, "name tags: page shown (sheets drawn)", () => t.goto(BASE + "/tags"), () => document.querySelectorAll(".sheet .tag").length > 200, { timeout: 300000 });
const photoMB = () => t.evaluate(() => performance.getEntriesByType("resource").filter((e) => /profile-photos/.test(e.name)).reduce((s, e) => s + e.transferSize, 0) / 1e6);
const allPhotos = process.env.SKIP_PHOTOS ? null : await measure(t, "name tags: all photos loaded", async () => {}, has("status", /Photos: \d+ shown/), { timeout: 15 * 60000, soft: true });
console.log(`        tags page photo download: ${(await photoMB()).toFixed(1)} MB`);
if (allPhotos !== null) {
  await measure(t, "name tags reopened: all photos shown", () => t.goto(BASE + "/tags"), has("status", /Photos: \d+ shown/), { timeout: 15 * 60000, soft: true });
  console.log(`        reopened: photo download ${(await photoMB()).toFixed(1)} MB`);
}

if (process.env.COPIES) {
  // Small copies (D-031): made once on a good connection, then the tags page on venue wifi again.
  const setNet = (n) => t.cdp?.send("Network.emulateNetworkConditions", n
    ? { offline: false, latency: n.latency, downloadThroughput: n.down / 8, uploadThroughput: n.up / 8 }
    : { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  await setNet(null);
  await t.waitForFunction(() => !document.getElementById("make-copies").classList.contains("hidden"));
  console.log("        " + (await t.textContent("#copies-msg")));
  await measure(t, "make small copies (good connection)", () => t.click("#make-copies"), has("copies-msg", /^Made \d+/), { timeout: 15 * 60000 });
  console.log("        " + (await t.textContent("#copies-msg")));
  if (NET) await setNet(NET);
  await measure(t, "name tags with small copies: all photos shown", () => t.goto(BASE + "/tags"), has("status", /Photos: \d+ shown/), { timeout: 15 * 60000, soft: true });
  console.log("        copies used: " + await t.evaluate(() => [...document.querySelectorAll(".tag img")].filter((i) => /thumbs%2F|thumbs\//.test(i.src)).length
    + " of " + document.querySelectorAll(".tag img").length + " tag photos; strip hidden: " + document.getElementById("copies").classList.contains("hidden")));
}

// ---------------------------------------------------------------- 2. volunteer at the desk (phone)
const v = await newPage();
await v.goto(BASE + "/?next=/checkin"); await v.fill("#email", "volunteer@example.test"); await v.fill("#password", PW);
await v.click("button[type=submit]"); await v.waitForFunction(...has("counter", /checked in/));
const target = regs.find((r, i) => r.verified && r.profile_photo_path && i > 40);
const surname = target.full_name.trim().split(/\s+/).pop();
await measure(v, `search as you type "${surname.slice(0, 5)}" → results`, () => v.type("#q", surname.slice(0, 5), { delay: 120 }), () => document.querySelectorAll("#results li").length > 0);
await v.fill("#q", "");
await measure(v, `search by full YSA number → 1 result`, () => v.type("#q", target.registration_number, { delay: 80 }), () => document.querySelectorAll("#results li").length === 1);
await measure(v, "tap result → card with photo", () => v.click("#results .result"), () => !document.getElementById("photo").classList.contains("hidden") && !document.getElementById("checkin").classList.contains("hidden"));
// double tap on Check in
await measure(v, "tap Check in (double tap) → done", async () => { await v.click("#checkin"); await v.click("#checkin", { force: true, noWaitAfter: true }).catch(() => {}); }, has("action-msg", /Hand over|Already checked in/));
const ci = (await call(`/rest/v1/registrations?select=checked_in&id=eq.${target.id}`)).data[0];
assert.equal(ci.checked_in, true);
console.log(`        double tap result: "${await v.textContent("#action-msg")}"`);
await v.click("#next");

// fast typing: the results must belong to the last term typed
await v.type("#q", "Kag", { delay: 30 }); await v.waitForTimeout(150); await v.fill("#q", ""); await v.type("#q", "Phiri", { delay: 30 });
await v.waitForFunction(() => document.querySelectorAll("#results li").length > 0 || /No registration/.test(document.getElementById("results-msg").textContent), null, { timeout: 30000 });
await v.waitForTimeout(NET ? NET.latency * 4 : 500);
const wrong = await v.$$eval("#results .result strong", (els) => els.map((e) => e.textContent).filter((t) => !/phiri/i.test(t)));
console.log(`        fast typing: ${wrong.length ? "WRONG results shown: " + wrong.slice(0, 3).join(", ") : "results match the last search"}`);
if (wrong.length) problems.push("search race: stale results shown");

// scan path with a fake camera
const pass = await newPage();
const scanned = regs.filter((r) => r.verified)[60];
await pass.goto(`${BASE}/pass?t=${scanned.pass_token}`);
await pass.waitForSelector("#pass:not(.hidden)", { timeout: 15000 }).catch(async () => { console.log("PASS DEBUG", scanned.pass_token, await pass.textContent("#status").catch(() => "?"), JSON.stringify(problems)); throw new Error("pass page did not open"); });
await measure(pass, "pass page (participant opens link)", () => pass.reload(), () => !document.getElementById("pass").classList.contains("hidden"));
const qrPng = await pass.locator("#qr").screenshot();
await v.fill("#q", "");
await v.evaluate((src) => {
  window.__qr = src;
  navigator.mediaDevices.getUserMedia = async () => {
    const c = document.createElement("canvas"); c.width = 640; c.height = 480;
    const g = c.getContext("2d"); const img = new Image();
    setInterval(() => { if (img.src !== window.__qr) img.src = window.__qr; g.fillStyle = "#777"; g.fillRect(0, 0, 640, 480);
      if (img.complete && img.naturalWidth) g.drawImage(img, 170, 90, 300, 300); }, 50);
    return c.captureStream(15);
  };
}, "data:image/png;base64," + qrPng.toString("base64"));
await measure(v, "scan a pass → checked in (no tap)", () => v.click("#scan"), [(n) => document.getElementById("number").textContent === n && /Hand over/.test(document.getElementById("action-msg").textContent), scanned.registration_number]);
await measure(v, "counter updated after scan", async () => {}, has("counter", /^2 \//));

// undo double tap (organiser)
const o2 = o;
await o2.goto(BASE + "/checkin"); await o2.waitForFunction(...has("counter", /checked in/));
await o2.type("#q", scanned.registration_number, { delay: 50 });
await o2.waitForFunction(() => document.querySelectorAll("#results li").length === 1); await o2.click("#results .result");
await o2.waitForSelector("#undo:not(.hidden)");
dialogs = 0;
await measure(o2, "undo check-in (double tap)", async () => { await o2.click("#undo"); await o2.click("#undo", { force: true, noWaitAfter: true, timeout: 2000 }).catch(() => {}); }, has("action-msg", /undone|failed/));
await o2.waitForTimeout(1500);
console.log(`        undo double tap: ${dialogs} confirm dialog(s), message "${await o2.textContent("#action-msg")}"`);

// ---------------------------------------------------------------- report
console.log("\nproblems:", problems.length ? problems : "none");
fs.writeFileSync(process.env.OUT ?? "/dev/null", JSON.stringify({ net: process.env.NET ?? "wifi", results, problems }, null, 1));
await browser.close(); server.close();
