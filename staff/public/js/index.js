import { db } from "./supabase.js";
import { currentStaff, signOut } from "./auth.js";

const $ = (id) => document.getElementById(id);

async function show() {
  const staff = await currentStaff();
  $("signin").classList.toggle("hidden", !!staff);
  $("menu").classList.toggle("hidden", !staff);
  if (!staff) return;
  $("who").textContent = staff.email;
  $("role").textContent = staff.role ?? "no role";
  $("no-role").classList.toggle("hidden", !!staff.role);
  for (const a of document.querySelectorAll(".organiser-only")) a.classList.toggle("hidden", staff.role !== "organiser");
  const next = new URLSearchParams(location.search).get("next");
  if (staff.role && next && /^\/[a-z-]*$/.test(next)) location.replace(next);
}

$("signin").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("signin-error").textContent = "";
  const { error } = await db.auth.signInWithPassword({ email: $("email").value.trim(), password: $("password").value });
  if (error) { $("signin-error").textContent = "Sign-in failed: check the email and password."; return; }
  $("password").value = "";
  show();
});
$("signout").addEventListener("click", signOut);
show();
