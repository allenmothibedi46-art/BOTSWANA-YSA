// Add a person / edit someone's details (organisers). Saves through the database functions add_person and
// update_person, which check the role and the values again. ?id=<uuid> edits; no id adds.
// &back=checkin returns to the check-in desk afterwards.
import { db } from "./supabase.js";
import { pageReady } from "./ui.js";
import { requireRole } from "./auth.js";
import { UNITS } from "./units.js";

const $ = (id) => document.getElementById(id);
await requireRole("organiser");

const FIELDS = ["full_name", "preferred_name", "gender", "stake", "branch_ward", "phone", "email",
  "emergency_name", "emergency_phone", "relationship", "allergy", "diet"];
const form = $("form");
const params = new URLSearchParams(location.search);
const id = params.get("id");
const backTo = params.get("back") === "checkin" ? "checkin" : "verify";
$("back").href = backTo;
$("back").setAttribute("aria-label", backTo === "checkin" ? "Back to the check-in desk" : "Back to Verified attendees");
$("units").replaceChildren(...UNITS.map((u) => { const o = document.createElement("option"); o.value = u.name; return o; }));
function setMsg(text, kind = "") { $("msg").textContent = text; $("msg").className = `small ${kind}`; }

let original = {};
if (id) {
  $("title").textContent = "Edit details";
  $("intro").textContent = "Changes save to the registration. Changing someone's gender takes them out of their room pair.";
  const { data, error } = await db.from("registrations")
    .select(`registration_number, gender_confirmed, ${FIELDS.join(", ")}`).eq("id", id).maybeSingle();
  delete document.documentElement.dataset.loading;
  if (error || !data) { setMsg(error ? `Could not load: ${error.message}` : "Not found.", "error"); throw error ?? new Error("not found"); }
  original = data;
  $("number").textContent = `Registration ${data.registration_number ?? ""}`;
  for (const f of FIELDS) form.elements[f].value = data[f] ?? "";
  form.elements.gender_confirmed.checked = data.gender_confirmed;
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const values = Object.fromEntries(FIELDS.map((f) => [f, form.elements[f].value.trim() || null]));
  values.gender_confirmed = form.elements.gender_confirmed.checked && !!values.gender;
  // Only send what changed, so an edit never overwrites a field nobody touched.
  const changes = id ? Object.fromEntries(Object.entries(values).filter(([k, v]) => (original[k] ?? null) !== v)) : values;
  if (id && !Object.keys(changes).length) { setMsg("Nothing changed.", "muted"); return; }
  if (id && "gender" in changes && original.gender && !confirm("Changing gender takes them out of their room pair. Continue?")) return;
  form.querySelector("button").disabled = true;
  setMsg("Saving…", "muted");
  const { data, error } = id
    ? await db.rpc("update_person", { registration_id: id, changes })
    : await db.rpc("add_person", { details: values });
  form.querySelector("button").disabled = false;
  if (error) { setMsg(`Could not save: ${error.message}`, "error"); return; }
  if (id) { original = { ...original, ...changes }; setMsg("Saved.", "ok"); return; }
  setMsg(`Added ${values.full_name}. They are on the verified list.`, "ok");
  form.reset();
  void data;
});
pageReady();
