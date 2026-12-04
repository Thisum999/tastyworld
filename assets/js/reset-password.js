/* ============================================================
   Tasty World — choose a new password
   The reset email from Supabase lands here with a one-time recovery
   session. If that session is missing or expired we ask for a fresh
   link instead of showing a form that cannot work.
   ============================================================ */

(function () {
  "use strict";

  const A = window.TW_AUTH;
  const T = window.TW_STORE || {};

  const host = document.getElementById("page");
  if (!host) return;

  function shell(inner) {
    host.innerHTML = `
    <section class="page-head auth-head">
      <div class="wrap">
        <div class="crumbs"><a href="index.html">Home</a><span>/</span>New password</div>
        <p class="eyebrow">Your account</p>
        <h1>Choose a new password</h1>
      </div>
    </section>
    <section class="section auth-section">
      <div class="wrap auth-narrow">
        <div class="auth-card">${inner}</div>
      </div>
    </section>`;
  }

  function expired(reason) {
    shell(`
      <h2 class="auth-panel-title">That link has expired</h2>
      <p class="auth-panel-lead">${A.esc(reason || "A reset link works once and only for about an hour.")} Ask for a fresh one and it will work.</p>
      <a class="btn btn--primary btn--block" href="account.html?mode=reset">Send a new link</a>
      <p class="auth-fine"><a href="account.html">Back to sign in</a></p>`);
  }

  async function start() {
    if (!window.twConfigured || !window.twConfigured()) {
      shell(`
        <div class="empty-state" style="margin:0">
          <strong>Accounts are not switched on yet</strong>
          Add your Supabase project URL and anon key to <code>assets/js/config.js</code>.
        </div>`);
      return;
    }

    let sess = null;
    try { sess = await T.session(); } catch (e) { sess = null; }

    if (!sess || !sess.user) {
      let reason = "";
      try {
        const hash = new URLSearchParams(String(window.location.hash || "").replace(/^#/, ""));
        reason = hash.get("error_description") || hash.get("error") || "";
      } catch (e) { reason = ""; }
      expired(reason.replace(/\+/g, " "));
      return;
    }

    shell(`
      <h2 class="auth-panel-title">New password for ${A.esc(sess.user.email || "your account")}</h2>
      <p class="auth-panel-lead">Use at least 8 characters. Once it is saved you can sign in with it straight away.</p>
      <form id="newPassForm" novalidate>
        <div class="field">
          <label for="newPass">New password</label>
          <input id="newPass" type="password" autocomplete="new-password" minlength="8" placeholder="At least 8 characters" required>
        </div>
        <div class="field">
          <label for="newPass2">Type it again</label>
          <input id="newPass2" type="password" autocomplete="new-password" minlength="8" placeholder="Same password" required>
        </div>
        <div class="auth-notice" id="passMsg" hidden></div>
        <button class="btn btn--primary btn--block auth-submit" type="submit" id="passSubmit">Save the new password</button>
      </form>`);

    const msg = document.getElementById("passMsg");
    const submit = document.getElementById("passSubmit");

    document.getElementById("newPassForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const first = document.getElementById("newPass").value;
      const second = document.getElementById("newPass2").value;
      A.clearNotice(msg);

      if (first.length < 8) { A.notice(msg, "Use at least 8 characters.", "warn"); return; }
      if (first !== second) { A.notice(msg, "The two passwords do not match.", "warn"); return; }

      A.busy(submit, "Saving…");
      try {
        const result = await T.updatePassword(first);
        if (result.error) {
          A.busy(submit, "");
          A.notice(msg, result.error.message || "Could not save the new password.", "warn");
          return;
        }
        try { await T.signOut(); } catch (err) { /* the new password is saved either way */ }
        shell(`
          <div class="auth-success">
            <span class="ico">✓</span>
            <h2 class="auth-panel-title">Password changed</h2>
            <p class="auth-panel-lead">Sign in with the new password and everything is where you left it.</p>
            <a class="btn btn--primary btn--block" href="account.html?mode=signin">Sign in</a>
          </div>`);
      } catch (err) {
        A.busy(submit, "");
        A.notice(msg, err.message || "Something went wrong. Try again.", "warn");
      }
    });
  }

  document.addEventListener("DOMContentLoaded", start);
})();
