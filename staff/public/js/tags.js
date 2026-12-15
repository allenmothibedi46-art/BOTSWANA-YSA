import { db } from "./supabase.js";
import { requireRole } from "./auth.js";
import { tagName, tidyName, el } from "./text.js";
import { unitOf, unitRank, BLANK } from "./units.js";
import { signPhotos, makeCopies } from "./photos.js";
import { busy } from "./ui.js";

const PER_SHEET = 4;
const $ = (id) => document.getElementById(id);

await requireRole("organiser");

const { data, error } = await db
  .from("registrations")
  .select("id, full_name, preferred_name, branch_ward, stake, registration_number, profile_photo_path")
  .eq("verified", true) // only verified attendees get a tag (user, 2026-12-14)
  .order("full_name")
  .range(0, 1999);
if (error) {
  $("status").textContent = `Could not load registrations: ${error.message}`;
  $("status").classList.add("error");
  throw error;
}
$("status").textContent = "Loading photos…";

const people = data.map((r) => ({ ...r, ...tagName(r.full_name, r.preferred_name), unit: unitOf(r.stake) }));

// Photos (user, 2026-12-14: the form asked for a badge photo). Short-lived signed links, organisers only
// (storage policy organiser/staff read). iPhone HEIC files don't display in Chrome/Edge: they get the
// initials circle and are listed so someone can deal with them before printing.
const photoUrl = new Map();
const photoState = new Map(); // path -> "ok" | "failed"
const paths = people.map((p) => p.profile_photo_path).filter(Boolean);
// The photos are big (~190 MB in all) and the browser may keep them for an hour (storage sends
// max-age=3600), but only under the same link. So this tab reuses its links for 50 minutes: reopening
// the page then shows the photos from the browser's cache instead of downloading them all again.
// sessionStorage ends with the tab; the links expire after 4 hours anyway.
const CACHE = "ysa-tag-photos";
let cachedAt = Date.now();
let missing = []; // photos without a small copy yet (D-031)
try {
  const c = JSON.parse(sessionStorage.getItem(CACHE) ?? "null");
  if (c && Date.now() - c.at < 50 * 60 * 1000 && paths.every((p) => c.urls.some(([k]) => k === p))) {
    cachedAt = c.at;
    for (const [k, v] of c.urls) photoUrl.set(k, v);
    missing = c.missing ?? [];
  }
} catch { /* ignore a damaged cache */ }
if (!photoUrl.size && paths.length) {
  try {
    const signed = await signPhotos(paths, 4 * 3600);
    for (const [k, v] of signed.urls) photoUrl.set(k, v);
    missing = signed.missing;
    try { sessionStorage.setItem(CACHE, JSON.stringify({ at: cachedAt, urls: [...photoUrl], missing })); } catch { /* full: skip */ }
  } catch (e) {
    $("status").textContent = `Could not load photos: ${e.message}`;
    $("status").classList.add("error");
  }
}

// Small copies (D-031): made once in this browser, then every page loads ~50 KB photos instead of ~1 MB.
// Originals stay untouched. HEIC photos can only be read by Safari: run it there to convert those too.
function copiesStatus(text) {
  $("copies").classList.toggle("hidden", !missing.length && !text);
  $("copies-msg").textContent = text ?? `${missing.length} of ${paths.length} photos have no small copy yet, so this page `
    + "downloads the full-size photos (slow on venue wifi). Making the copies takes a few minutes once, on a good connection.";
  $("make-copies").classList.toggle("hidden", !missing.length);
}
$("make-copies").addEventListener("click", () => busy($("make-copies"), async () => {
  const total = missing.length;
  const { made, failed } = await makeCopies(missing, photoUrl, (ok, bad) =>
    copiesStatus(`Making small copies: ${ok + bad} of ${total}… keep this page open.`));
  sessionStorage.removeItem(CACHE); // the links change to the copies
  const heic = failed.filter((f) => /\.hei[cf]$/i.test(f.path)).length;
  missing = failed.map((f) => f.path);
  copiesStatus(`Made ${made} small copies.` + (failed.length ? ` ${failed.length} not made`
    + (heic ? ` (${heic} iPhone HEIC: open this page in Safari and press the button again)` : "")
    + `: ${failed.map((f) => f.reason).filter((r, i, a) => a.indexOf(r) === i).join("; ")}.` : "")
    + " Reload the page to use them.");
}));
copiesStatus();

function photoStatus() {
  const ok = [...photoState.values()].filter((v) => v === "ok").length;
  const failed = people.filter((p) => photoState.get(p.profile_photo_path) === "failed");
  const none = people.filter((p) => !p.profile_photo_path).length;
  const pending = paths.length - ok - failed.length;
  $("status").textContent = (pending > 0 ? `Loading photos: ${ok} of ${paths.length}… wait before printing. ` : `Photos: ${ok} shown. `)
    + `${none} people sent no photo (initials instead).`
    + (failed.length ? ` ${failed.length} photo(s) can't be shown in this browser (often iPhone HEIC; try Safari): `
      + failed.map((p) => `${tidyName(p.full_name)} (${p.registration_number ?? "?"})`).join(", ") + "." : "");
  $("status").classList.toggle("warn", pending > 0 || failed.length > 0);
}

function photo(p) {
  const box = el("div", "photo");
  const initials = el("span", "initials", `${p.first[0] ?? ""}${p.last[0] ?? ""}`.toUpperCase());
  box.append(initials);
  const url = photoUrl.get(p.profile_photo_path);
  if (url) {
    const img = el("img");
    img.alt = "";
    img.decoding = "async";
    img.addEventListener("load", () => { photoState.set(p.profile_photo_path, "ok"); box.classList.add("has-photo"); photoStatus(); });
    img.addEventListener("error", () => { photoState.set(p.profile_photo_path, "failed"); img.remove(); photoStatus(); });
    img.src = url;
    box.append(img);
  }
  return box;
}
const key = {
  surname: (p) => [p.last, p.first],
  unit: (p) => [unitRank(p.unit), p.unit, tidyName(p.branch_ward), p.last, p.first], // unit → ward → surname (user)
  number: (p) => [p.registration_number ?? ""],
};
const compare = (a, b) => {
  for (let i = 0; i < a.length; i++) {
    const c = String(a[i]).localeCompare(String(b[i]), "en", { sensitivity: "base", numeric: true });
    if (c) return c;
  }
  return 0;
};

function tag(p) {
  const t = el("article", "tag");
  // Conference logo artwork (D-035), cut out of the organisers' image.
  const logo = el("img", "logo"); logo.src = "img/logo.png"; logo.alt = "Botswana YSA Conference: Known by Name, Refined for Purpose";
  const name = el("h2", "name");
  name.append(el("span", "first", p.first));
  if (p.last) name.append(el("span", "last", p.last));
  // No QR on the tag: it is worn in public, and the pass page will show room numbers (D-017).
  const ward = el("p", "ward", tidyName(p.branch_ward));
  const unit = el("p", p.unit === BLANK ? "unit blank" : "unit", p.unit);
  const foot = el("div", "foot");
  const bar = el("p");
  bar.append(el("b", "", "Botswana YSA Conference 2026"), el("span", "number", p.registration_number ?? ""));
  foot.append(bar);
  t.append(logo, photo(p), name, ward, unit, foot);
  return t;
}

// Shrink each name line until it fits the tag width.
function fitNames(root) {
  for (const span of root.querySelectorAll(".name span")) {
    let size = span.classList.contains("last") ? 15 : 32;
    span.style.fontSize = `${size}pt`;
    while (span.scrollWidth > span.parentElement.clientWidth && size > 11) {
      size -= 1;
      span.style.fontSize = `${size}pt`;
    }
  }
}

function render() {
  const terms = $("filter").value.split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  const list = people
    .filter((p) => !terms.length || terms.some((t) =>
      (p.registration_number ?? "").toLowerCase() === t || p.full_name.toLowerCase().includes(t)))
    .sort((a, b) => compare(key[$("sort").value](a), key[$("sort").value](b)));
  const sheets = $("sheets");
  sheets.replaceChildren();
  // Group into piles: one per unit when sorting by unit with "new sheet per unit" on.
  const byUnit = $("sort").value === "unit" && $("unit-break").checked;
  const piles = [];
  // Pile key = unit rank: each official unit has its own pile; all units from outside Botswana share
  // one pile (1-2 people each); write-in tags are the last pile.
  for (const p of list) {
    const last = piles[piles.length - 1];
    const pile = unitRank(p.unit);
    if (last && (!byUnit || last.pile === pile)) last.people.push(p);
    else piles.push({ pile, people: [p] });
  }
  let sheetCount = 0;
  for (const pile of piles) {
    for (let i = 0; i < pile.people.length; i += PER_SHEET) {
      const sheet = el("section", "sheet");
      for (const p of pile.people.slice(i, i + PER_SHEET)) sheet.append(tag(p));
      sheets.append(sheet);
      sheetCount++;
    }
  }
  const blanks = list.filter((p) => p.unit === BLANK).length;
  $("count").textContent = `${list.length} tags · ${sheetCount} sheets` + (blanks ? ` · ${blanks} with a write-in unit line` : "");
  document.fonts.ready.then(() => fitNames(sheets));
}

// Tag size (D-035): the holders are said to be A6, unconfirmed. Print one test sheet first.
const SIZE = "ysa-tag-size";
$("size").value = localStorage.getItem(SIZE) === "a6" ? "a6" : "100";
const applySize = () => { $("sheets").classList.toggle("a6", $("size").value === "a6"); localStorage.setItem(SIZE, $("size").value); };
applySize();
$("size").addEventListener("change", () => { applySize(); document.fonts.ready.then(() => fitNames($("sheets"))); });
$("sort").addEventListener("change", render);
$("filter").addEventListener("input", render);
$("unit-break").addEventListener("change", render);
$("print").addEventListener("click", () => {
  const pending = paths.length - photoState.size;
  if (pending > 0 && !confirm(`${pending} photos are still loading and would print as initials. Print anyway?`)) return;
  window.print();
});
render();
photoStatus();
