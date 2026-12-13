// The one shared Supabase client. Needs vendor/supabase-js UMD and config.js loaded first.
const { SUPABASE_URL: url, SUPABASE_PUBLISHABLE_KEY: key } = window.APP_CONFIG || {};
if (!url || !key || url.includes("YOUR-PROJECT-REF")) {
  throw new Error("Missing config.js: copy config.example.js and fill in the Supabase URL and publishable key.");
}
export const db = window.supabase.createClient(url, key);
