import { db } from "./supabase.js";
import { requireRole } from "./auth.js";
import { tagName, tidyName, el } from "./text.js";
import { qrSvg } from "./qr.js";

const PER_SHEET = 4;
const PASS_PREFIX = "YSA26:"; // QR content = prefix + pass token; no personal data in the code.
const $ = (id) => document.getElementById(id);

await requireRole("organiser");

const { data, error } = await db
  .from("registrations")
  .select("id, full_name, preferred_name, branch_ward, stake, registration_number, pass_token")
  .order("full_name")
  .range(0, 1999);
if (error) {
  $("status").textContent = `Could not load registrations: ${error.message}`;
  $("status").classList.add("error");
  throw error;
}
$("status").remove();

const people = data.map((r) => ({ ...r, ...tagName(r.full_name, r.preferred_name) }));
const key = {
  surname: (p) => [p.last, p.first],
  stake: (p) => [tidyName(p.stake), p.last, p.first],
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
  const unit = el("p", "unit", [tidyName(p.branch_ward), tidyName(p.stake)].filter(Boolean).join(" · "));
  const qr = el("div", "qr");
  qr.append(qrSvg(PASS_PREFIX + p.pass_token, { margin: 2 })); // white quiet zone helps scanning
  t.append(top, bottom, el("p", "event", "YSA Conference 2026"), name, unit, qr,
    el("p", "number", p.registration_number ?? ""),
    el("p", "theme", "Known by Name, Refined for Purpose"));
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
  for (let i = 0; i < list.length; i += PER_SHEET) {
    const sheet = el("section", "sheet");
    for (const p of list.slice(i, i + PER_SHEET)) sheet.append(tag(p));
    sheets.append(sheet);
  }
  $("count").textContent = `${list.length} tags · ${Math.ceil(list.length / PER_SHEET)} sheets`;
  document.fonts.ready.then(() => fitNames(sheets));
}

$("sort").addEventListener("change", render);
$("filter").addEventListener("input", render);
$("print").addEventListener("click", () => window.print());
render();
