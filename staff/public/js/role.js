// Runs before the page is drawn (classic script in <head>, no module), so pages never flash the wrong
// state while sign-in is checked. Reads the role remembered for this tab by auth.js. Only decides what
// is SHOWN: the database still enforces every rule (RLS and functions).
(function () {
  var html = document.documentElement;
  // Forms: the page is drawn before its script is ready. A press in that gap made the browser reload the
  // page and the press was lost ("nothing happens when I click", user 2026-12-15). Now no form is ever
  // sent the browser's own way; a press before the page is ready is held (button shows it is working)
  // and passed on when the page script calls pageReady() (ui.js).
  document.addEventListener("submit", function (e) {
    e.preventDefault();
    if (html.dataset.ready) return;
    var b = e.submitter || e.target.querySelector("[type=submit]");
    window.ysaHeldSubmit = { form: e.target, button: b };
    if (b) b.setAttribute("aria-busy", "true");
  }, true);
  // A page that opens one record (?id=...) stays blank until the record is filled in (no empty-form flash).
  if (/[?&]id=/.test(location.search)) html.dataset.loading = "record";
  try {
    var s = JSON.parse(sessionStorage.getItem("ysa-staff") || "null");
    if (s && s.role) { html.dataset.role = s.role; html.dataset.initial = (s.email || "?").charAt(0).toUpperCase(); return; }
  } catch (e) { /* storage blocked: fall through */ }
  html.dataset.auth = "pending";
})();
