// Pass emails (organisers). Sending happens in the Edge Function send-passes; this page only starts
// batches and shows progress. Counts come from the database function pass_email_counts.
import { db } from "./supabase.js";
import { requireRole } from "./auth.js";
import { busy, pageReady } from "./ui.js";

const $ = (id) => document.getElementById(id);
const me = await requireRole("organiser");
$("test-to").value = me.email;
const setMsg = (id, t, k = "") => { $(id).textContent = t; $(id).className = `small ${k}`; };

async function counts() {
  const { data, error } = await db.rpc("pass_email_counts");
  if (error) { setMsg("counts", `Could not load counts: ${error.message}`, "error"); return null; }
  setMsg("counts", `${data.sent} sent · ${data.not_sent} not sent yet` + (data.failed ? ` (${data.failed} failed earlier, will be retried)` : "")
    + ` · ${data.with_email} verified attendees with an email address`);
  return data;
}

async function call(body) {
  const { data, error } = await db.functions.invoke("send-passes", { body });
  if (!error) return data;
  let text = error.message;
  try { text = (await error.context.json()).error ?? text; } catch { /* keep generic */ }
  throw new Error(text);
}

$("test").addEventListener("submit", (e) => {
  e.preventDefault();
  busy($("test").querySelector("button[type=submit]"), async () => {
    setMsg("test-msg", "Sending…", "muted");
    try { await call({ mode: "test", to: $("test-to").value.trim() }); setMsg("test-msg", "Sent. Check that inbox (and spam).", "ok"); }
    catch (err) { setMsg("test-msg", err.message, "error"); }
  });
});

let stopping = false;
$("stop").addEventListener("click", () => { stopping = true; setMsg("send-msg", "Stopping after this batch…", "muted"); });
// The button shows it is working from the first press until sending ends, and further presses are
// ignored (user 2026-12-15: "nothing happens when I click ... asks for confirmation after a while").
$("send").addEventListener("submit", (e) => {
  e.preventDefault();
  busy($("send-btn"), sendPasses);
});
pageReady();

async function sendPasses() {
  setMsg("send-msg", "Checking who still needs a pass email…", "muted");
  const goal = Number($("how-many").value);
  const before = await counts();
  if (!before) { setMsg("send-msg", ""); return; }
  const n = Math.min(goal, before.not_sent);
  if (!n) { setMsg("send-msg", "Everyone with an email address has been sent their pass.", "ok"); return; }
  if (!confirm(`Send pass emails to ${n} participants now?`)) { setMsg("send-msg", "Nothing sent.", "muted"); return; }
  stopping = false;
  $("stop").classList.remove("hidden");
  setMsg("send-msg", `Sending to ${n}…`, "muted");
  let sent = 0, failed = 0;
  try {
    while (sent + failed < n && !stopping) {
      const r = await call({ mode: "batch", size: Math.min(20, n - sent - failed) });
      sent += r.sent; failed += r.failed;
      setMsg("send-msg", `Sent ${sent} of ${n}…` + (failed ? ` ${failed} failed.` : ""), "muted");
      await counts();
      if (r.done || r.sent + r.failed === 0) break;
      if (r.failed && !r.sent) break; // nothing is getting through: stop and show the error count
    }
    setMsg("send-msg", `Done: ${sent} sent` + (failed ? `, ${failed} failed (they stay in "not sent" to retry).` : "."), failed ? "error" : "ok");
  } catch (err) {
    setMsg("send-msg", `Stopped: ${err.message}. Sent ${sent} before that.`, "error");
  } finally {
    $("stop").classList.add("hidden");
    counts();
  }
}

counts();
