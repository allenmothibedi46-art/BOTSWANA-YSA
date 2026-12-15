// Small UI helpers shared by the staff pages (D-029 follow-up, stress test 2026-12-14).

// Changes a button's text but keeps its icon (svg) in front of it.
export function setLabel(btn, text) {
  const icon = btn.querySelector("svg");
  btn.replaceChildren(...(icon ? [icon, document.createTextNode(" ")] : []), document.createTextNode(text));
}

// Runs an action once at a time for this button: ignores taps while it runs (a double tap on a slow
// network would otherwise send the request twice), shows a spinner, and re-enables it afterwards.
export async function busy(btn, action) {
  if (btn.dataset.busy) return undefined;
  btn.dataset.busy = "1";
  btn.disabled = true;
  btn.setAttribute("aria-busy", "true");
  try {
    return await action();
  } finally {
    delete btn.dataset.busy;
    btn.disabled = false;
    btn.removeAttribute("aria-busy");
  }
}

// The page script has attached its form handlers: pass on a press that came before that (role.js).
export function pageReady() {
  document.documentElement.dataset.ready = "1";
  const held = window.ysaHeldSubmit;
  window.ysaHeldSubmit = null;
  if (!held) return;
  if (held.button) held.button.removeAttribute("aria-busy");
  held.form.requestSubmit(held.button && held.button.form === held.form ? held.button : undefined);
}
