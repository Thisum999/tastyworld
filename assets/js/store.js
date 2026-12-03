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
     limited to the signed-in admin (see supabase/analytics.sql).
     visitorId lets the report count genuine unique visitors (people),
     not just raw page loads. */

  // Surfaces the last attempt on window.TW_VIEW_STATUS and in the console,
  // so a silent 0 is easy to diagnose from the browser dev tools.
  function trackNote(ok, message) {
    window.TW_VIEW_STATUS = { ok: !!ok, message: message, at: new Date().toISOString() };
    if (!ok) {
      try { console.warn("[TastyWorld] page view NOT counted — " + message); } catch (e) { /* ignore */ }
    }
  }

  async function trackView(path, visitorId) {
    const sb = getClient();
    if (!sb) {
      trackNote(false, "Supabase is not configured — assets/js/config.js still has placeholder values, or the supabase-js script is blocked.");
      return false;
    }
    try {
      let referrer = "";
      try {
        if (document.referrer) {
          referrer = new URL(document.referrer).hostname.replace(/^www\./, "");
        }
      } catch (e) { referrer = ""; }
      if (referrer === location.hostname.replace(/^www\./, "")) referrer = "";
      const device = window.matchMedia("(max-width: 760px)").matches ? "mobile" : "desktop";
      const row = {
        path: String(path || location.pathname || "/").slice(0, 300),
        referrer: referrer.slice(0, 120),
        device: device
      };
      const vid = visitorId || (window.TW_VISITOR_ID || "");
      if (vid) row.visitor_id = vid;
      const table = cfg.viewsTable || "page_views";
      let { error } = await sb.from(table).insert(row);

      // If visitor_id does not exist yet (analytics.sql not re-run), log the
      // view without it rather than losing the count entirely.
      if (error && row.visitor_id && /visitor_id/i.test(String(error.message || ""))) {
        const retry = await sb.from(table).insert({ path: row.path, referrer: row.referrer, device: row.device });
        error = retry.error;
      }

      if (error) {
        trackNote(false, String(error.message || "insert failed") + " (check supabase/check-analytics.sql)");
        return false;
      }
      trackNote(true, "view recorded");
      return true;
    } catch (e) {
      trackNote(false, (e && e.message) || "unexpected error");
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

  /* ---------- reader accounts ----------
     Sign-up and Google sign-in go through Supabase Auth. Email addresses are
     never touched by this file beyond handing them to Supabase. */

  function pageUrl(path) {
    try { return new URL(path || "account.html", location.href).href; } catch (e) { return undefined; }
  }

  function missingClient() {
    return { error: { message: "Supabase is not configured yet — add your URL and anon key in assets/js/config.js." } };
  }

  async function signUp(email, password, name) {
    const sb = getClient();
    if (!sb) return missingClient();
    const { data, error } = await sb.auth.signUp({
      email: email,
      password: password,
      options: {
        data: { full_name: name || "" },
        emailRedirectTo: pageUrl("account.html")
      }
    });
    return {
      user: data && data.user,
      session: data && data.session,
      needsConfirm: !!(data && data.user && !data.session),
      error: error
    };
  }

  /* Sends the confirmation email again, for a link that expired or was
     opened twice. Harmless for an address that is already confirmed. */
  async function resendConfirmation(email) {
    const sb = getClient();
    if (!sb) return missingClient();
    const { error } = await sb.auth.resend({
      type: "signup",
      email: email,
      options: { emailRedirectTo: pageUrl("account.html") }
    });
    return { error: error };
  }

  /* Which sign-in methods the project has switched on. The settings endpoint
     is public, and null means "could not tell", so a failed request never
     hides a provider that actually works. */
  async function authProviders() {
    if (!configured()) return null;
    try {
      const res = await fetch(cfg.supabaseUrl.replace(/\/+$/, "") + "/auth/v1/settings", {
        headers: { apikey: cfg.supabaseAnonKey, Authorization: "Bearer " + cfg.supabaseAnonKey }
      });
      if (!res.ok) return null;
      const data = await res.json();
      return data && data.external ? data.external : null;
    } catch (e) {
      return null;
    }
  }

  async function signInWithGoogle(next) {
    const sb = getClient();
    if (!sb) throw new Error("Supabase is not configured yet — add your URL and anon key in assets/js/config.js.");
    const providers = await authProviders();
    if (providers && providers.google === false) {
      throw new Error("Google sign-in is not switched on for this site yet. Use your email and password below — it takes 20 seconds.");
    }
    const { error } = await sb.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: pageUrl(next || "account.html"), queryParams: { prompt: "select_account" } }
    });
    if (error) {
      const message = String(error.message || "");
      throw new Error(/not enabled|unsupported provider/i.test(message)
        ? "Google sign-in is not switched on for this site yet. Use your email and password below — it takes 20 seconds."
        : (message || "Google sign-in could not start."));
    }
    return true;
  }

  async function currentUser() {
    const sb = getClient();
    if (!sb) return null;
    try {
      const { data } = await sb.auth.getUser();
      return data && data.user ? data.user : null;
    } catch (e) {
      return null;
    }
  }

  /* The reader's own row. Created by a database trigger on sign-up; if that
     trigger has not been installed yet this makes the row itself. */
  async function ensureReader() {
    const sb = getClient();
    if (!sb) return null;
    const user = await currentUser();
    if (!user) return null;
    const table = cfg.readersTable || "readers";
    const { data, error } = await sb.from(table).select("*").eq("id", user.id).maybeSingle();
    if (error) throw new Error(error.message);
    if (data) return data;
    const meta = user.user_metadata || {};
    const row = { id: user.id, email: user.email || "", name: meta.full_name || meta.name || "" };
    const { data: created, error: insertError } = await sb.from(table).insert(row).select("*").maybeSingle();
    if (insertError) throw new Error(insertError.message);
    return created || row;
  }

  async function saveReader(patch) {
    const sb = getClient();
    if (!sb) throw new Error("Supabase is not configured yet.");
    const user = await currentUser();
    if (!user) throw new Error("You are signed out.");
    const { error } = await sb
      .from(cfg.readersTable || "readers")
      .update(Object.assign({ updated_at: new Date().toISOString() }, patch))
      .eq("id", user.id);
    if (error) throw new Error(error.message);
    return true;
  }

  /* ---------- forgotten password ----------
     One email with a single-use recovery link; the reader picks the new
     password on reset-password.html. No password ever passes through us. */

  async function requestPasswordReset(email) {
    const sb = getClient();
    if (!sb) return missingClient();
    const { error } = await sb.auth.resetPasswordForEmail(email, {
      redirectTo: pageUrl("reset-password.html")
    });
    return { error: error };
  }

  async function updatePassword(password) {
    const sb = getClient();
    if (!sb) return missingClient();
    const { error } = await sb.auth.updateUser({ password: password });
    return { error: error };
  }

  async function mySubmissions() {
    const sb = getClient();
    if (!sb) return [];
    const user = await currentUser();
    if (!user) return [];
    const { data, error } = await sb
      .from(cfg.submissionsTable || "recipe_submissions")
      .select("id, title, status, admin_note, created_at, recipe_id")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return data || [];
  }

  async function submitRecipe(row) {
    const sb = getClient();
    if (!sb) throw new Error("Supabase is not configured yet.");
    const user = await currentUser();
    if (!user) throw new Error("Sign in to send us a recipe.");
    const payload = Object.assign({}, row, {
      user_id: user.id,
      author_email: user.email || row.author_email || "",
      status: "pending"
    });
    const { data, error } = await sb
      .from(cfg.submissionsTable || "recipe_submissions")
      .insert(payload)
      .select("id")
      .maybeSingle();
    if (error) throw new Error(error.message);
    return data || {};
  }

  /* ---------- admin: submissions, readers, email ---------- */

  async function listSubmissions(status) {
    const sb = getClient();
    if (!sb) throw new Error("Supabase is not configured yet.");
    let query = sb
      .from(cfg.submissionsTable || "recipe_submissions")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(200);
    if (status && status !== "all") query = query.eq("status", status);
    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return data || [];
  }

  async function reviewSubmission(id, status, note, recipeId) {
    const sb = getClient();
    if (!sb) throw new Error("Supabase is not configured yet.");
    const patch = { status: status, admin_note: note || null, reviewed_at: new Date().toISOString() };
    if (recipeId) patch.recipe_id = recipeId;
    const { error } = await sb
      .from(cfg.submissionsTable || "recipe_submissions")
      .update(patch)
      .eq("id", id);
    if (error) throw new Error(error.message);
    return true;
  }

  async function deleteSubmission(id) {
    const sb = getClient();
    if (!sb) throw new Error("Supabase is not configured yet.");
    const { error } = await sb.from(cfg.submissionsTable || "recipe_submissions").delete().eq("id", id);
    if (error) throw new Error(error.message);
    return true;
  }

  async function listReaders() {
    const sb = getClient();
    if (!sb) throw new Error("Supabase is not configured yet.");
    const { data, error } = await sb
      .from(cfg.readersTable || "readers")
      .select("id, email, name, notify_new_recipes, marketing_opt_in, created_at")
      .order("created_at", { ascending: false })
      .limit(2000);
    if (error) throw new Error(error.message);
    return data || [];
  }

  async function emailLog(limit) {
    const sb = getClient();
    if (!sb) return [];
    const { data, error } = await sb
      .from(cfg.emailLogTable || "email_log")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(limit || 8);
    if (error) throw new Error(error.message);
    return data || [];
  }

  async function sendMail(payload) {
    const sb = getClient();
    if (!sb) throw new Error("Supabase is not configured yet.");
    const { data, error } = await sb.functions.invoke(cfg.sendEmailFunction || "send-email", { body: payload });
    if (error) {
      let message = error.message || "the email function failed";
      try {
        if (error.context && typeof error.context.json === "function") {
          const body = await error.context.json();
          if (body && body.error) message = body.error;
        }
      } catch (e) { /* keep the original message */ }
      throw new Error(message);
    }
    if (data && data.error) throw new Error(data.error);
    return data || {};
  }

  async function unsubscribe(token) {
    const sb = getClient();
    if (!sb) throw new Error("Supabase is not configured yet.");
    const { data, error } = await sb.rpc("unsubscribe_reader", { p_token: token });
    if (error) throw new Error(error.message);
    return data === true;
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
    signUp: signUp,
    resendConfirmation: resendConfirmation,
    authProviders: authProviders,
    signInWithGoogle: signInWithGoogle,
    currentUser: currentUser,
    ensureReader: ensureReader,
    saveReader: saveReader,
    requestPasswordReset: requestPasswordReset,
    updatePassword: updatePassword,
    mySubmissions: mySubmissions,
    submitRecipe: submitRecipe,
    listSubmissions: listSubmissions,
    reviewSubmission: reviewSubmission,
    deleteSubmission: deleteSubmission,
    listReaders: listReaders,
    emailLog: emailLog,
    sendMail: sendMail,
    unsubscribe: unsubscribe,
    signOut: signOut
  };
})();
