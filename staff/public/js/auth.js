// Sign-in state and role. The page only uses the role to decide what to show:
// the database enforces the real rules (RLS and functions, migration 20261213200000).
import { db } from "./supabase.js";

export async function currentStaff() {
  const { data: { session } } = await db.auth.getSession();
  if (!session) return null;
  const { data, error } = await db.from("staff").select("role").eq("user_id", session.user.id).maybeSingle();
  if (error) throw error;
  return { email: session.user.email, role: data?.role ?? null };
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
    document.body.replaceChildren(p);
    return new Promise(() => {});
  }
  return staff;
}

export async function signOut() {
  await db.auth.signOut();
  location.replace("./");
}
