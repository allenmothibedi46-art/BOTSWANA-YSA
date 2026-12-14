// Runs before the page is drawn (classic script in <head>, no module), so pages never flash the wrong
// state while sign-in is checked. Reads the role remembered for this tab by auth.js. Only decides what
// is SHOWN: the database still enforces every rule (RLS and functions).
(function () {
  var html = document.documentElement;
  // A page that opens one record (?id=...) stays blank until the record is filled in (no empty-form flash).
  if (/[?&]id=/.test(location.search)) html.dataset.loading = "record";
  try {
    var s = JSON.parse(sessionStorage.getItem("ysa-staff") || "null");
    if (s && s.role) { html.dataset.role = s.role; html.dataset.initial = (s.email || "?").charAt(0).toUpperCase(); return; }
  } catch (e) { /* storage blocked: fall through */ }
  html.dataset.auth = "pending";
})();
