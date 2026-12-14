import { db } from "./supabase.js";
import { requireRole } from "./auth.js";
import { tagName, tidyName, el } from "./text.js";
import { unitOf, unitRank, BLANK } from "./units.js";

const PER_SHEET = 4;
const $ = (id) => document.getElementById(id);

await requireRole("organiser");

const { data, error } = await db
  .from("registrations")
  .select("id, full_name, preferred_name, branch_ward, stake, registration_number")
  .order("full_name")
  .range(0, 1999);
if (error) {
  $("status").textContent = `Could not load registrations: ${error.message}`;
  $("status").classList.add("error");
  throw error;
}
$("status").remove();

const people = data.map((r) => ({ ...r, ...tagName(r.full_name, r.preferred_name), unit: unitOf(r.stake) }));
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
  const top = el("img", "cloud top"); top.src = "img/cloud.svg"; top.alt = "";
  const bottom = el("img", "cloud bottom"); bottom.src = "img/cloud.svg"; bottom.alt = "";
  const name = el("h2", "name");
  name.append(el("span", "", p.first));
  if (p.last) name.append(el("span", "", p.last));
  // No QR on the tag: it is worn in public, and the pass page will show room numbers.
  const ward = el("p", "ward", tidyName(p.branch_ward));
  const unit = el("p", p.unit === BLANK ? "unit blank" : "unit", p.unit);
  t.append(top, bottom, el("p", "event", "YSA Conference 2026"),
    el("p", "theme", "Known by Name, Refined for Purpose"), name, ward, unit,
    el("p", "number", p.registration_number ?? ""));
  return t;
}

// Shrink each name line until it fits the tag width.
function fitNames(root) {
  for (const span of root.querySelectorAll(".name span")) {
    let size = 40;
    span.style.fontSize = `${size}pt`;
    while (span.scrollWidth > span.parentElement.clientWidth && size > 14) {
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

$("sort").addEventListener("change", render);
$("filter").addEventListener("input", render);
$("unit-break").addEventListener("change", render);
$("print").addEventListener("click", () => window.print());
render();
