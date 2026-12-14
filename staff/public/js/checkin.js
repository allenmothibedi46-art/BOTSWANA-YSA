// Check-in desk (volunteers and organisers). Every rule is enforced by the database functions
// staff_find / check_in / checkin_counts / undo_check_in / checkin_duplicates; this page only
// decides what to show. Participant text goes in with textContent only.
import { db } from "./supabase.js";
import { requireRole, signOut } from "./auth.js";
import { tagName, tidyName, el } from "./text.js";
import { parseScan } from "./scan-text.js";
import { startScanner } from "./camera.js";

const $ = (id) => document.getElementById(id);
const staff = await requireRole("organiser", "volunteer");
const isOrganiser = staff.role === "organiser";
$("who").textContent = `${staff.email} (${staff.role})`;
$("signout").addEventListener("click", signOut);

// ---- Counter ----------------------------------------------------------------------------------
async function refreshCount() {
  const { data, error } = await db.rpc("checkin_counts");
  if (!error && data) $("counter").textContent = `${data.checked_in} / ${data.total} checked in`;
}
refreshCount();
setInterval(refreshCount, 30_000);

// ---- Helpers ----------------------------------------------------------------------------------
function when(ts) {
  if (!ts) return "";
  const d = new Date(ts);
  const time = d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  return d.toDateString() === new Date().toDateString()
    ? time : `${d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })} ${time}`;
}
const unitText = (c) => [tidyName(c.branch_ward), tidyName(c.stake)].filter(Boolean).join(" · ");
const orDash = (s) => (String(s ?? "").trim() || "—");
function setMsg(id, text, kind = "") {
  $(id).textContent = text;
  $(id).className = `small ${kind}`;
}

// ---- Search -----------------------------------------------------------------------------------
async function find(term, { openSingle = false } = {}) {
  setMsg("results-msg", "Searching…", "muted");
  $("results").replaceChildren();
  const { data, error } = await db.rpc("staff_find", { q: term });
  if (error) { setMsg("results-msg", `Search failed: ${error.message}`, "error"); return; }
  if (!data.length) { setMsg("results-msg", "No registration found. Try part of the name or the phone number.", "error"); return; }
  if (openSingle && data.length === 1) { setMsg("results-msg", ""); open(data[0]); return; }
  setMsg("results-msg", data.length === 20 ? "First 20 matches: type more to narrow down." : `${data.length} found`, "muted");
  for (const c of data) {
    const b = el("button", "result secondary");
    b.type = "button";
    b.append(el("strong", "", tidyName(c.full_name)), el("span", "muted", ` ${c.registration_number ?? ""}`),
      el("span", "unit", unitText(c)));
    if (c.checked_in) b.append(el("span", "badge", "checked in"));
    b.addEventListener("click", () => open(c));
    const li = el("li");
    li.append(b);
    $("results").append(li);
  }
}
$("search").addEventListener("submit", (e) => {
  e.preventDefault();
  const term = $("q").value.trim();
  if (term.length >= 3) find(term, { openSingle: true });
});

// ---- Camera -----------------------------------------------------------------------------------
let stopCamera = null;
function cameraOff() {
  stopCamera?.();
  stopCamera = null;
  $("video").classList.add("hidden");
  $("stop").classList.add("hidden");
  $("scan").classList.remove("hidden");
}
$("scan").addEventListener("click", async () => {
  setMsg("scan-msg", "Starting camera…", "muted");
  try {
    $("video").classList.remove("hidden");
    stopCamera = await startScanner($("video"), (text) => {
      const code = parseScan(text);
      if (!code) { setMsg("scan-msg", "That QR code is not a YSA pass. Search by name instead.", "error"); return; }
      cameraOff();
      setMsg("scan-msg", "");
      find(code.value, { openSingle: true });
    });
    $("scan").classList.add("hidden");
    $("stop").classList.remove("hidden");
    setMsg("scan-msg", "Point the camera at the QR code on the participant's phone.", "muted");
  } catch (err) {
    cameraOff();
    setMsg("scan-msg", err?.name === "NotAllowedError"
      ? "Camera permission was refused. Allow the camera for this site, or search by name."
      : `Camera not available (${err?.message ?? err}). Search by name instead.`, "error");
  }
});
$("stop").addEventListener("click", () => { cameraOff(); setMsg("scan-msg", ""); });

// ---- Person card ------------------------------------------------------------------------------
let current = null;
let duplicates = [];

async function open(card) {
  current = card;
  duplicates = [];
  cameraOff();
  const { first, last } = tagName(card.full_name, card.preferred_name);
  $("name").textContent = `${first} ${last}`.trim();
  $("full").textContent = tidyName(card.full_name);
  $("unit").textContent = unitText(card);
  $("number").textContent = card.registration_number ?? "";
  $("phone").textContent = orDash(card.phone);
  $("allergy").textContent = orDash(card.allergy);
  $("diet").textContent = orDash(card.diet);
  $("emergency").textContent = [card.emergency_name, card.relationship && `(${card.relationship})`, card.emergency_phone]
    .filter((s) => String(s ?? "").trim()).join(" ") || "—";
  setMsg("action-msg", "");
  $("photo").classList.add("hidden");
  $("photo").removeAttribute("src");
  $("dup").classList.add("hidden");
  $("find").classList.add("hidden");
  $("person").classList.remove("hidden");
  render();
  window.scrollTo(0, 0);

  const id = card.id;
  const [photo, dups] = await Promise.all([
    card.profile_photo_path
      ? db.storage.from("profile-photos").createSignedUrl(card.profile_photo_path, 300)
      : Promise.resolve({ data: null }),
    db.rpc("checkin_duplicates", { registration_id: id }),
  ]);
  if (current?.id !== id) return; // moved on to someone else meanwhile
  if (photo.data?.signedUrl) {
    $("photo").src = photo.data.signedUrl;
    $("photo").classList.remove("hidden");
  }
  // If the duplicate-guard migration is not applied yet, the function does not exist: no warning.
  duplicates = dups.error ? [] : dups.data;
  render();
}

function render() {
  const c = current;
  const st = $("state");
  st.textContent = c.checked_in ? `Checked in ${when(c.checked_in_at)}` : "Not checked in yet";
  st.className = `state ${c.checked_in ? "done" : ""}`;

  const dupBlocks = duplicates.length > 0 && !c.checked_in;
  $("dup").classList.toggle("hidden", duplicates.length === 0);
  $("dup-text").textContent = isOrganiser
    ? " Check which record is right before checking in."
    : " Do not check in: call an organiser.";
  $("dup-list").replaceChildren(...duplicates.map((d) => el("li", "",
    `${d.registration_number ?? "?"} · ${tidyName(d.full_name)} · ${orDash(d.phone)}${d.checked_in ? ` · checked in ${when(d.checked_in_at)}` : ""}`)));

  const btn = $("checkin");
  btn.classList.toggle("hidden", c.checked_in || (dupBlocks && !isOrganiser));
  btn.textContent = dupBlocks ? "Check in anyway" : "Check in";
  btn.disabled = false;
  $("undo").classList.toggle("hidden", !(isOrganiser && c.checked_in));
}

$("checkin").addEventListener("click", async () => {
  const btn = $("checkin");
  btn.disabled = true;
  setMsg("action-msg", "Checking in…", "muted");
  const { data, error } = await db.rpc("check_in", { registration_id: current.id });
  if (error) {
    btn.disabled = false;
    setMsg("action-msg", error.hint === "possible_duplicate"
      ? "Possible duplicate: an organiser must check this person in."
      : `Check-in failed: ${error.message}. Try again.`, "error");
    return;
  }
  const { card, already_checked_in } = data[0];
  current = { ...current, ...card };
  render();
  setMsg("action-msg", already_checked_in
    ? `Already checked in earlier (${when(card.checked_in_at)}). Nothing changed.`
    : "Checked in. Hand over the name tag.", already_checked_in ? "error" : "ok");
  refreshCount();
});

$("undo").addEventListener("click", async () => {
  if (!confirm(`Undo the check-in for ${tidyName(current.full_name)}?`)) return;
  const { error } = await db.rpc("undo_check_in", { registration_id: current.id });
  if (error) { setMsg("action-msg", `Undo failed: ${error.message}`, "error"); return; }
  current = { ...current, checked_in: false, checked_in_at: null };
  render();
  setMsg("action-msg", "Check-in undone.", "muted");
  refreshCount();
});

$("next").addEventListener("click", () => {
  current = null;
  $("person").classList.add("hidden");
  $("find").classList.remove("hidden");
  $("results").replaceChildren();
  setMsg("results-msg", "");
  $("q").value = "";
  $("q").focus();
});
