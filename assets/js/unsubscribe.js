/* ============================================================
   Tasty World — one-click unsubscribe
   The token in the email footer turns every Tasty World email off
   for that reader, without signing in.
   ============================================================ */

(function () {
  "use strict";

  const A = window.TW_AUTH;
  const T = window.TW_STORE || {};
  const host = document.getElementById("page");
  if (!host) return;

  const token = String(A.qs("token") || "");

  function shell(inner, tone) {
    host.innerHTML = `
    <section class="section">
      <div class="wrap">
        <div class="${tone === "ok" ? "done-panel" : "signin-wall"}">
          ${tone === "ok" ? '<div class="tick">✓</div>' : ""}
          ${inner}
          <div style="margin-top:22px"><a class="btn btn--ghost" href="index.html">Back to the site</a></div>
        </div>
      </div>
    </section>`;
  }

  function invalid() {
    shell(`
      <h2>That link is incomplete</h2>
      <p class="muted">The unsubscribe link needs its full token. Open the link from the bottom of one of our emails, or manage your emails from your account page.</p>
      <p style="margin-top:18px"><a class="btn btn--primary" href="account.html">Manage my emails</a></p>`, "warn");
  }

  async function start() {
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(token)) { invalid(); return; }
    shell("<h2>Updating your email settings…</h2><p class=\"muted\">One moment.</p>", "wait");

    try {
      const changed = await T.unsubscribe(token);
      if (changed) {
        shell(`
          <h2>You are unsubscribed</h2>
          <p>No more recipe alerts or promotions — we have turned both off for this address. Your account and any recipes you sent are untouched.</p>
          <p style="margin-top:14px"><a class="btn btn--primary" href="account.html">Turn emails back on</a></p>`, "ok");
      } else {
        shell(`
          <h2>This link has already been used</h2>
          <p class="muted">Emails are off for this address, or the link is older than the account it belonged to. Nothing else needed.</p>
          <p style="margin-top:14px"><a class="btn btn--primary" href="account.html">Manage my emails</a></p>`, "ok");
      }
    } catch (err) {
      shell(`
        <h2>That did not work</h2>
        <p class="muted">${A.esc(err.message || "Unknown error")}</p>
        <p style="margin-top:14px"><a class="btn btn--primary" href="account.html">Manage my emails instead</a></p>`, "warn");
    }
  }

  document.addEventListener("DOMContentLoaded", start);
})();
