// Change my password (any signed-in staff member).
import { db } from "./supabase.js";
import { requireRole } from "./auth.js";

const $ = (id) => document.getElementById(id);
const me = await requireRole("organiser", "volunteer");
$("who").textContent = me.email;

$("change").addEventListener("submit", async (e) => {
  e.preventDefault();
  const msg = (t, k) => { $("msg").textContent = t; $("msg").className = `small ${k}`; };
  if ($("pw1").value !== $("pw2").value) { msg("The two passwords are different.", "error"); return; }
  msg("Saving…", "muted");
  const { error } = await db.auth.updateUser({ password: $("pw1").value });
  if (error) { msg(`Could not change it: ${error.message}`, "error"); return; }
  $("pw1").value = ""; $("pw2").value = "";
  msg("Password changed. Use it next time you sign in.", "ok");
});
