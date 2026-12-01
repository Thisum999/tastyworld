/* ============================================================
   Tasty World — data layer
   One row in public.site_content holds the whole content document
   (site settings, recipes, articles, products).

   Reading is public. Writing needs a signed-in admin session and is
   enforced by row-level security in Supabase, not by this file.
   ============================================================ */

(function () {
  "use strict";

  const cfg = window.TW_CONFIG || {};
  let sbClient = null;

  function configured() {
    const url = String(cfg.supabaseUrl || "");
    const key = String(cfg.supabaseAnonKey || "");
    return (
      /^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(url) &&
      key.length > 20 &&
      !/YOUR-/.test(key)
    );
  }

  function getClient() {
    if (!configured() || !window.supabase) return null;
    if (!sbClient) {
      sbClient = window.supabase.createClient(cfg.supabaseUrl.replace(/\/+$/, ""), cfg.supabaseAnonKey, {
        auth: { persistSession: true, autoRefreshToken: true }
      });
    }
    return sbClient;
  }

  function looksLikeContent(doc) {
    return !!doc && typeof doc === "object" && Array.isArray(doc.recipes);
  }

  /* Public read. Returns null when there is no row yet or the network fails,
     so callers can fall back to content.json. */
  async function getContent() {
    const sb = getClient();
    if (!sb) return null;
    try {
      const { data, error } = await sb
        .from(cfg.table)
        .select("doc")
        .eq("id", cfg.rowId)
        .maybeSingle();
      if (error || !data) return null;
      return looksLikeContent(data.doc) ? data.doc : null;
    } catch (e) {
      return null;
    }
  }

  /* Writes the whole document. Resolves true on success, throws on failure
     (usually "row-level security" if you are not signed in as the admin). */
  async function saveContent(doc) {
    const sb = getClient();
    if (!sb) throw new Error("Supabase is not configured yet — add your URL and anon key in assets/js/config.js.");
    const { error } = await sb.from(cfg.table).upsert({
      id: cfg.rowId,
      doc: doc,
      updated_at: new Date().toISOString()
    });
    if (error) throw new Error(error.message);
    return true;
  }

  /* Uploads a compressed photo to the public bucket and returns its URL.
     Throws when Storage is not set up, so the admin can fall back to
     embedding a small version inside the content document. */
  async function uploadImage(blob, fileName) {
    const sb = getClient();
    if (!sb) throw new Error("Supabase is not configured, so the photo cannot be uploaded.");
    const bucket = cfg.bucket || "site-images";
    const path = "site/" + fileName;
    const { error } = await sb.storage.from(bucket).upload(path, blob, {
      contentType: blob.type || "image/jpeg",
      cacheControl: "31536000",
      upsert: false
    });
    if (error) throw new Error(error.message || "upload failed");
    const { data } = sb.storage.from(bucket).getPublicUrl(path);
    if (!data || !data.publicUrl) throw new Error("upload returned no public URL");
    return data.publicUrl;
  }

  /* ---------- page views ----------
     Logs one anonymous visit. Visitors may only insert; reading the log is
     limited to the signed-in admin (see supabase/analytics.sql). */
  async function trackView(path) {
    const sb = getClient();
    if (!sb) return false;
    try {
      let referrer = "";
      try {
        if (document.referrer) {
          referrer = new URL(document.referrer).hostname.replace(/^www\./, "");
        }
      } catch (e) { referrer = ""; }
      if (referrer === location.hostname.replace(/^www\./, "")) referrer = "";
      const device = window.matchMedia("(max-width: 760px)").matches ? "mobile" : "desktop";
      const { error } = await sb.from(cfg.viewsTable || "page_views").insert({
        path: String(path || location.pathname || "/").slice(0, 300),
        referrer: referrer.slice(0, 120),
        device: device
      });
      return !error;
    } catch (e) {
      return false;
    }
  }

  /* Full traffic report for one period: 1, 7, 30, 90, 365 or 0 (all time). */
  async function pageReport(days) {
    const sb = getClient();
    if (!sb) throw new Error("Supabase is not configured yet.");
    const { data, error } = await sb.rpc("page_view_report", { p_days: Number(days) || 0 });
    if (error) throw new Error(error.message);
    return data || {};
  }

  async function session() {
    const sb = getClient();
    if (!sb) return null;
    const { data } = await sb.auth.getSession();
    return data && data.session ? data.session : null;
  }

  async function signIn(email, password) {
    const sb = getClient();
    if (!sb) return { error: { message: "Supabase is not configured yet — add your URL and anon key in assets/js/config.js." } };
    const { data, error } = await sb.auth.signInWithPassword({ email: email, password: password });
    return { session: data && data.session, error: error };
  }

  async function signOut() {
    const sb = getClient();
    if (sb) await sb.auth.signOut();
  }

  window.twConfigured = configured;
  window.TW_STORE = {
    configured: configured,
    getContent: getContent,
    saveContent: saveContent,
    uploadImage: uploadImage,
    trackView: trackView,
    pageReport: pageReport,
    session: session,
    signIn: signIn,
    signOut: signOut
  };
})();
