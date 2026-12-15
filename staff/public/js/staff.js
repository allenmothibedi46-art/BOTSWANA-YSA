// Staff accounts (organisers). Listing and role changes go through database functions (staff_list,
// set_staff_role); creating a sign-in goes through the Edge Function create-staff. The database decides.
import { db } from "./supabase.js";
import { requireRole } from "./auth.js";
import { busy, pageReady } from "./ui.js";
import { el } from "./text.js";

const $ = (id) => document.getElementById(id);
const me = await requireRole("organiser");

function setMsg(id, text, kind = "") { $(id).textContent = text; $(id).className = `small ${kind}`; }

// 12 characters from an alphabet without look-alikes (no 0/O, 1/l/I), from the browser's secure random.
function tempPassword() {
  const abc = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return Array.from(bytes, (b) => abc[b % abc.length]).join("");
}
$("generate").addEventListener("click", () => { $("password").value = tempPassword(); });
$("password").value = tempPassword();

const when = (ts) => (ts ? new Date(ts).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : "never");

async function load() {
  const { data, error } = await db.rpc("staff_list");
  if (error) { setMsg("list-msg", `Could not load: ${error.message}`, "error"); return; }
  setMsg("list-msg", `${data.length} people`, "muted");
  $("list").replaceChildren(...data.map((p) => {
    const li = el("li");
    li.append(el("span", "email", p.email));
    if (p.email.toLowerCase() === me.email.toLowerCase()) {
      li.append(el("span", "muted small", `${p.role} (you)`));
    } else {
      const sel = el("select");
      for (const r of ["volunteer", "organiser"]) {
        const o = el("option", "", r); o.value = r; o.selected = r === p.role; sel.append(o);
      }
      sel.addEventListener("change", () => { sel.disabled = true; setRole(p.email, sel.value); });
      const rm = el("button", "secondary", "Remove access");
      rm.type = "button";
      rm.addEventListener("click", () => busy(rm, async () => {
        if (confirm(`Remove access for ${p.email}? They can no longer use the staff pages.`)) await setRole(p.email, null);
      }));
      li.append(sel, rm);
    }
    li.append(el("span", "meta", `Added ${when(p.added_at)} · last sign-in ${when(p.last_sign_in_at)}`));
    return li;
  }));
}

async function setRole(email, role) {
  const { error } = await db.rpc("set_staff_role", { user_email: email, new_role: role });
  if (error) alert(`Could not change: ${error.message}`);
  await load();
}

$("add").addEventListener("submit", (e) => {
  e.preventDefault();
  busy($("add").querySelector("button[type=submit]"), () => addPerson());
});
pageReady();
async function addPerson() {
  const email = $("email").value.trim();
  const role = $("role").value;
  const password = $("password").value;
  setMsg("add-msg", "Adding…", "muted");
  const { data, error } = await db.functions.invoke("create-staff", { body: { email, role, password } });
  if (error) {
    let text = error.message;
    try { text = (await error.context.json()).error ?? text; } catch { /* keep the generic text */ }
    setMsg("add-msg", text, "error");
    return;
  }
  setMsg("add-msg", data.existed
    ? `${email} already had an account: role set to ${role}. Their password did not change.`
    : `Added ${email} as ${role}. Temporary password: ${password}. Tell them in person; they change it after signing in.`, "ok");
  $("email").value = "";
  $("password").value = tempPassword();
  load();
}

load();
