// Copy this file to config.js and fill in the values (config.js is git-ignored).
// Supabase dashboard → Project Settings → API Keys.
// Use the PUBLISHABLE key only (starts with sb_publishable_). It is safe in a browser
// because Row Level Security (RLS) decides what it can do.
// NEVER put the secret / service_role key here: it bypasses RLS.
window.APP_CONFIG = {
  SUPABASE_URL: "https://YOUR-PROJECT-REF.supabase.co",
  SUPABASE_PUBLISHABLE_KEY: "sb_publishable_..."
};
