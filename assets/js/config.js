/* ============================================================
   Tasty World — Supabase connection
   Dashboard → Project Settings → API.

   • Project URL      → https://<your-ref>.supabase.co
   • anon / public key → the "anon" (public) key, safe in a browser

   NEVER put the service_role key here. This file is downloaded by
   every visitor, and the service_role key would let anyone rewrite
   your database.
   ============================================================ */

window.TW_CONFIG = {
  supabaseUrl: "https://aspezlwttignhprwurzx.supabase.co",
  supabaseAnonKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImFzcGV6bHd0dGlnbmhwcnd1cnp4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYxMzA4MjMsImV4cCI6MjExMTcwNjgyM30.te9-wryAH6quAK4yXcP0uI-I2oSYRe9JX6NoGBEzQkA",
  table: "site_content",
  rowId: "main",

  // Optional: where photos uploaded from the admin are stored.
  // Create the bucket by running supabase/storage.sql once.
  bucket: "site-images",

  // Optional: page view log used by the Traffic tab in the admin.
  // Create the table by running supabase/analytics.sql once.
  viewsTable: "page_views",

  // Where the visitor's country comes from in the Traffic tab. Both are free,
  // need no API key and are tried in order; the IP itself is never stored.
  // Set to [] to turn country tracking off.
  geoLookupUrls: ["https://ipwho.is/", "https://api.country.is/"],

  // Reader accounts, the recipes they send in, and the email log.
  // Create them by running supabase/accounts.sql once.
  readersTable: "readers",
  submissionsTable: "recipe_submissions",
  emailLogTable: "email_log",

  // Recipes and products a reader bookmarked. Run accounts.sql once.
  savedTable: "saved_items",
  // In-account "new recipe / new product" notices. Same file.
  notificationsTable: "notifications",
  // Photos uploaded with a recipe submission. Run storage.sql once.
  readerPhotoBucket: "reader-photos",

  // The Edge Function that sends recipe alerts and promotions.
  // Deploy supabase/functions/send-email once (see SUPABASE-SETUP.md).
  sendEmailFunction: "send-email"
};
