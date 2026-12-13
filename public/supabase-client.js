// Creates the shared Supabase client from window.APP_CONFIG (set in config.js).
// Loaded after the supabase-js CDN script and config.js, before page scripts.
/* global supabase */
const supabaseClient = (() => {
  const config = window.APP_CONFIG || {};
  const url = config.SUPABASE_URL;
  const key = config.SUPABASE_PUBLISHABLE_KEY;

  if (!url || !key || url.includes("YOUR-PROJECT-REF")) {
    const message =
      "Missing configuration: copy config.example.js to config.js and fill in the Supabase URL and publishable key.";
    console.error(message);
    document.addEventListener("DOMContentLoaded", () => {
      const banner = document.createElement("div");
      banner.textContent = message;
      banner.style.cssText =
        "background:#b00020;color:#fff;padding:12px;font:14px sans-serif;text-align:center";
      document.body.prepend(banner);
    });
    return null;
  }

  if (!key.startsWith("sb_publishable_")) {
    console.warn("SUPABASE_PUBLISHABLE_KEY does not look like a publishable key. Never use the secret key in the browser.");
  }

  return supabase.createClient(url, key);
})();
