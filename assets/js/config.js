/* ============================================================
   Tasty World — Supabase connection
   Paste the two values from your Supabase project:
   Dashboard → Project Settings → API.

   • Project URL      → https://<your-ref>.supabase.co
   • anon / public key → the "anon" (public) key, safe in a browser

   NEVER put the service_role key here. This file is downloaded by
   every visitor, and the service_role key would let anyone rewrite
   your database.
   ============================================================ */

window.TW_CONFIG = {
  supabaseUrl: "https://aspezlwttignhprwurzx.supabase.co/",
  supabaseAnonKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFzcGV6bHd0dGlnbmhwcnd1cnp4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYxMzA4MjMsImV4cCI6MjExMTcwNjgyM30.te9-wryAH6quAK4yXcP0uI-I2oSYRe9JX6NoGBEzQkA",
  table: "site_content",
  rowId: "main"
};
