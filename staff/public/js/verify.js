// Verified attendees (organisers). Organisers can read registrations (RLS); the switch goes through the
// database function set_verified, which also checks the role. Participant text goes in with textContent.
import { db } from "./supabase.js";
import { requireRole } from "./auth.js";
import { tidyName, el } from "./text.js";
import { unitOf, BLANK } from "./units.js";

const $ = (id) => document.getElementById(id);
await requireRole("organiser");

const { data, error } = await db.from("registrations")
  .select("id, full_name, preferred_name, registration_number, branch_ward, stake, gender, gender_confirmed, source, verified, checked_in")
  .order("full_name").range(0, 1999);
if (error) { $("counts").textContent = `Could not load: ${error.message}`; $("counts").className = "small error"; throw error; }
const people = data.map((p) => ({ ...p, name: tidyName(p.full_name) }));

function counts() {
  const v = people.filter((p) => p.verified);
  const f = v.filter((p) => /^f/i.test(p.gender ?? "")).length;
  $("counts").textContent = `${v.length} verified of ${people.length} registered (${f} women, ${v.length - f} men)`;
}

function row(p) {
  const li = el("li");
  const box = el("input");
  box.type = "checkbox";
  box.checked = p.verified;
  box.id = `v-${p.id}`;
  box.addEventListener("change", async () => {
    const value = box.checked;
    if (!value && !confirm(`Remove ${p.name} from the verified list? No tag, room pair or check-in, and they leave their room pair.`)) {
      box.checked = true; return;
    }
    box.disabled = true;
    const { error: e } = await db.rpc("set_verified", { registration_id: p.id, value });
    box.disabled = false;
    if (e) { box.checked = !value; alert(`Could not change: ${e.message}`); return; }
    p.verified = value;
    counts();
  });
  const label = el("label", "email");
  label.htmlFor = box.id;
  label.append(el("span", "", p.name), el("span", "muted small", ` ${p.registration_number ?? ""}`));
  if (p.source === "organiser") label.append(el("span", "tag", "added by organisers"));
  if (!p.gender || !p.gender_confirmed) label.append(el("span", "tag", "gender not confirmed"));
  const unit = unitOf(p.stake);
  li.append(box, label, el("span", "meta",
    [tidyName(p.branch_ward), unit === BLANK ? "" : unit, p.gender, p.checked_in ? "checked in" : ""].filter(Boolean).join(" · ")));
  const edit = el("a", "meta", "Edit details");
  edit.href = `person?id=${encodeURIComponent(p.id)}`;
  li.append(edit);
  return li;
}

function show() {
  const q = $("q").value.trim().toLowerCase();
  const mode = $("show").value;
  const list = people.filter((p) =>
    (mode === "all" || (mode === "gender" ? !p.gender || !p.gender_confirmed : (mode === "yes") === p.verified)) &&
    (!q || p.name.toLowerCase().includes(q) || (p.preferred_name ?? "").toLowerCase().includes(q)
       || (p.registration_number ?? "").toLowerCase().includes(q)));
  $("list").replaceChildren(...list.map(row));
}
$("q").addEventListener("input", show);
$("show").addEventListener("change", show);
counts();
show();
