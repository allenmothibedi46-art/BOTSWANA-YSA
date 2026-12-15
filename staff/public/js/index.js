// Sign-in page and home menu in one page. js/role.js has already chosen which one to draw from the
// role remembered for this tab, so there is no flash; this script confirms it and fills in the details.
import { db } from "./supabase.js";
import { currentStaff, signOut, fillShell } from "./auth.js";
import { busy, pageReady } from "./ui.js";

const $ = (id) => document.getElementById(id);
const html = document.documentElement;

async function counts() {
  const { data, error } = await db.rpc("checkin_counts");
  if (error || !data) return;
  $("home-in").textContent = data.checked_in;
  $("home-total").textContent = data.total;
  $("home-bar").style.width = `${data.total ? Math.round((100 * data.checked_in) / data.total) : 0}%`;
}

let filled = false;
async function show() {
  const staff = await currentStaff();
  if (!staff) {
    delete html.dataset.role;
    html.dataset.auth = "signin";
    return;
  }
  html.dataset.role = staff.role ?? "none";
  html.dataset.auth = "ok";
  const next = new URLSearchParams(location.search).get("next");
  if (staff.role && next && /^\/[a-z-]*$/.test(next)) { location.replace(next); return; }
  $("who").textContent = staff.email;
  $("role").textContent = staff.role ?? "no role";
  $("no-role").classList.toggle("hidden", !!staff.role);
  if (!filled) { fillShell(staff); filled = true; }
  if (staff.role) counts();
}

$("signin").addEventListener("submit", (e) => {
  e.preventDefault();
  busy($("signin").querySelector("button[type=submit]"), async () => {
    $("signin-error").textContent = "";
    const { error } = await db.auth.signInWithPassword({ email: $("email").value.trim(), password: $("password").value });
    if (error) {
      $("signin-error").textContent = /fetch|network/i.test(error.message)
        ? "No connection to the server. Check the wifi and try again."
        : "Sign-in failed: check the email and password.";
      return;
    }
    $("password").value = "";
    await show();
  });
});
$("signout").addEventListener("click", signOut);
pageReady();
show();
