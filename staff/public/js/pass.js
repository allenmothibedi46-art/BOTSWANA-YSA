// Participant pass: /pass?t=<pass token>. No sign-in. The database function get_pass returns only
// name, registration number, ward/stake and checked-in for exactly this token (migration 20261213181341).
import { db } from "./supabase.js";
import { tagName, tidyName } from "./text.js";
import { qrSvg } from "./qr.js";
import { PASS_PREFIX, isPassToken } from "./scan-text.js";

const $ = (id) => document.getElementById(id);

function fail(message) {
  $("status").textContent = message;
  $("status").classList.add("error");
}

const token = (new URLSearchParams(location.search).get("t") ?? "").trim().toLowerCase();
if (!isPassToken(token)) {
  fail("This pass link is not complete. Open the link from your email again, or ask at the registration desk.");
} else {
  const { data, error } = await db.rpc("get_pass", { token });
  if (error) {
    fail("Could not load your pass right now. Check your internet connection and try again.");
  } else if (!data?.length) {
    fail("We could not find this pass. Open the link from your email again, or ask at the registration desk.");
  } else {
    const p = data[0];
    const { first, last } = tagName(p.full_name, p.preferred_name);
    $("first").textContent = first;
    $("last").textContent = last;
    $("full").textContent = tidyName(p.full_name);
    $("unit").textContent = [tidyName(p.branch_ward), tidyName(p.stake)].filter(Boolean).join(" · ");
    $("number").textContent = p.registration_number ?? "";
    $("qr").append(qrSvg(PASS_PREFIX + token, { margin: 2 }));
    $("state").textContent = p.checked_in ? "Checked in. Welcome!" : "Not checked in yet";
    $("state").classList.toggle("done", p.checked_in);
    $("status").remove();
    $("pass").classList.remove("hidden");
  }
}
