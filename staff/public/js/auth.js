// Sign-in state and role. The page only uses the role to decide what to show:
// the database enforces the real rules (RLS and functions, migration 20261213181341).
// The role is remembered for this browser tab (sessionStorage) so pages draw at once (js/role.js);
// it is re-checked with the database on every page load and the page reloads if it changed.
import { db } from "./supabase.js";

const KEY = "ysa-staff";
const read = () => { try { return JSON.parse(sessionStorage.getItem(KEY) || "null"); } catch { return null; } };
const write = (v) => { try { v ? sessionStorage.setItem(KEY, JSON.stringify(v)) : sessionStorage.removeItem(KEY); } catch { /* ignore */ } };

async function lookup(session) {
  const { data, error } = await db.from("staff").select("role").eq("user_id", session.user.id).maybeSingle();
  if (error) throw error;
  const staff = { id: session.user.id, email: session.user.email, role: data?.role ?? null };
  write(staff.role ? staff : null);
  return staff;
}

export async function currentStaff() {
  const { data: { session } } = await db.auth.getSession();
  if (!session) { write(null); return null; }
  const cached = read();
  if (cached && cached.id === session.user.id && cached.role) {
    // Use the remembered role now; confirm it in the background.
    lookup(session).then((fresh) => { if (fresh.role !== cached.role) location.reload(); }).catch(() => {});
    return { email: cached.email, role: cached.role };
  }
  const { email, role } = await lookup(session);
  return { email, role };
}

// Sends the visitor to the sign-in page unless they have one of the allowed roles.
export async function requireRole(...roles) {
  const staff = await currentStaff();
  if (!staff) {
    location.replace(`./?next=${encodeURIComponent(location.pathname)}`);
    return new Promise(() => {}); // page stops here while the browser navigates
  }
  if (!roles.includes(staff.role)) {
    const p = document.createElement("p");
    p.className = "card error";
    p.textContent = `This page is for: ${roles.join(", ")}. You are signed in as ${staff.email} (${staff.role ?? "no role"}).`;
    (document.querySelector("main") ?? document.body).replaceChildren(p);
    document.documentElement.dataset.auth = "ok";
    return new Promise(() => {});
  }
  const html = document.documentElement;
  html.dataset.role = staff.role;
  html.dataset.auth = "ok";
  fillShell(staff);
  return staff;
}

// Account menu and sidebar footer (present on every staff page except sign-in and tags).
export function fillShell(staff) {
  for (const n of document.querySelectorAll("[data-me-email]")) n.textContent = staff.email;
  for (const n of document.querySelectorAll("[data-me-initial]")) n.textContent = (staff.email || "?").charAt(0).toUpperCase();
  for (const b of document.querySelectorAll("[data-signout]")) b.addEventListener("click", signOut);
  const me = document.getElementById("me"), pop = document.getElementById("me-menu");
  if (me && pop) {
    me.addEventListener("click", (e) => { e.stopPropagation(); pop.classList.toggle("hidden"); me.setAttribute("aria-expanded", String(!pop.classList.contains("hidden"))); });
    document.addEventListener("click", (e) => { if (!pop.contains(e.target)) { pop.classList.add("hidden"); me.setAttribute("aria-expanded", "false"); } });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") pop.classList.add("hidden"); });
  }
}

export async function signOut() {
  write(null);
  try { sessionStorage.removeItem("ysa-tag-photos"); } catch { /* ignore */ } // photo links (tags.js)
  await db.auth.signOut();
  location.replace("./");
}
