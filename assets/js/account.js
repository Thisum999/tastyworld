/* ============================================================
   Tasty World — register, sign in, my account
   Google sign-in and email + password both go through Supabase Auth.
   ============================================================ */

(function () {
  "use strict";

  const A = window.TW_AUTH;
  const T = window.TW_STORE || {};

  const host = document.getElementById("page");
  if (!host) return;

  let mode = "signup";
  let reader = null;
  let user = null;

  /* Supabase reports the result of an email link in the URL hash. Read it now,
     before the supabase-js client consumes it, so the page can say what
     happened instead of dropping the reader on a blank form. */
  function readLanding() {
    const p = new URLSearchParams(String(window.location.hash || "").replace(/^#/, ""));
    const q = new URLSearchParams(String(window.location.search || ""));
    const pick = (key) => p.get(key) || q.get(key) || "";
    return {
      error: pick("error_description") || pick("error") || "",
      type: pick("type"),
      hasToken: p.has("access_token") || p.has("code") || q.has("code")
    };
  }
  const landing = readLanding();

  function clearHash() {
    try { history.replaceState(null, "", location.pathname + location.search); } catch (e) { /* older browsers */ }
  }

  /* The client may still be reading the session out of the hash, so give it a
     moment before deciding the reader is signed out. */
  async function waitForUser() {
    for (let i = 0; i < 10; i++) {
      try {
        const sess = await T.session();
        if (sess && sess.user) return sess.user;
      } catch (e) { /* keep waiting */ }
      await new Promise((r) => setTimeout(r, 200));
    }
    try { return await T.currentUser(); } catch (e) { return null; }
  }

  /* ---------------- signed out ---------------- */
  function authShell() {
    const next = A.safeNext("account.html");
    host.innerHTML = `
    <section class="page-head auth-head">
      <div class="wrap">
        <div class="crumbs"><a href="index.html">Home</a><span>/</span>Account</div>
        <p class="eyebrow">Free account</p>
        <h1>Join the Tasty World kitchen</h1>
        <p>Every new recipe lands in your inbox the day it is published, and you can send us a recipe of your own for the editor to review.</p>
      </div>
    </section>

    <section class="section auth-section">
      <div class="wrap auth-grid">
        <div class="auth-card">
          <div class="auth-tabs" role="tablist">
            <button type="button" data-mode="signup" class="active" role="tab">Create account</button>
            <button type="button" data-mode="signin" role="tab">Sign in</button>
          </div>

          <button type="button" class="auth-google" id="googleBtn">
            <svg viewBox="0 0 48 48" width="19" height="19" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.5l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.8 6.1C12.3 13.2 17.6 9.5 24 9.5z"/><path fill="#4285F4" d="M46.1 24.6c0-1.6-.1-2.8-.4-4.1H24v7.8h12.5c-.3 2.1-1.6 5.2-4.6 7.3l7.6 5.9c4.5-4.1 6.6-10.2 6.6-16.9z"/><path fill="#FBBC05" d="M10.4 28.7A14.5 14.5 0 0 1 9.6 24c0-1.6.3-3.2.8-4.7l-7.8-6.1A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l7.8-6.1z"/><path fill="#34A853" d="M24 48c6.5 0 12-2.1 16-5.8l-7.6-5.9c-2 1.4-4.7 2.4-8.4 2.4-6.4 0-11.7-3.7-13.6-9.1l-7.8 6.1C6.5 42.6 14.6 48 24 48z"/></svg>
            Continue with Google
          </button>
          <p class="auth-google-hint" id="googleHint" hidden>Google sign-in has not been switched on for this site yet. Use your email below — it takes 20 seconds.</p>

          <div class="auth-or"><span>or use your email</span></div>

          <form id="authForm" novalidate>
            <div class="field" data-only="signup">
              <label for="authName">Your name</label>
              <input id="authName" type="text" autocomplete="name" placeholder="Alex Morgan">
            </div>
            <div class="field">
              <label for="authEmail">Email address</label>
              <input id="authEmail" type="email" autocomplete="email" placeholder="you@example.com" required>
            </div>
            <div class="field">
              <label for="authPass">Password</label>
              <input id="authPass" type="password" autocomplete="current-password" placeholder="At least 8 characters" minlength="8" required>
              <a class="auth-forgot" href="#" id="forgotLink">Forgot your password?</a>
            </div>

            <div class="auth-prefs" data-only="signup">
              <label class="check"><input type="checkbox" id="authNotify" checked><span>Email me whenever a new recipe is published</span></label>
              <label class="check"><input type="checkbox" id="authPromo" checked><span>Also send me occasional offers and kitchen deals</span></label>
            </div>

            <div class="auth-notice" id="authMsg" hidden></div>
            <button class="btn btn--primary btn--block auth-submit" type="submit" id="authSubmit">Create my account</button>
          </form>

          <p class="auth-fine">We store your name, email and password (handled by Supabase) and nothing else. Every email has a one-click unsubscribe link. <a href="about.html">About us</a></p>
        </div>

        <aside class="auth-side">
          <div class="auth-side__card">
            <h2>What you get</h2>
            <ul class="auth-list">
              <li><span class="ico">✉</span><div><strong>New recipes by email</strong><span>One note each time a recipe goes live — no daily digest, no noise.</span></div></li>
              <li><span class="ico">📝</span><div><strong>Send us your recipe</strong><span>Write it in your own words; the editor reviews it before it appears.</span></div></li>
              <li><span class="ico">🎁</span><div><strong>Reader-only offers</strong><span>Occasional deals on the gear and guides we actually use.</span></div></li>
              <li><span class="ico">🔓</span><div><strong>One click out</strong><span>Unsubscribe from any email, or turn alerts off in your account.</span></div></li>
            </ul>
          </div>
          <p class="auth-side__note">Already have an account? <a href="#authForm" data-mode-link="signin">Sign in instead</a></p>
        </aside>
      </div>
    </section>`;

    if (next !== "account.html") {
      const note = document.createElement("p");
      note.className = "auth-next-note";
      note.innerHTML = "Sign in to continue — you will land straight back where you were.";
      document.querySelector(".auth-card").insertBefore(note, document.querySelector(".auth-tabs"));
    }

    wireAuthForm();
    reflectGoogle();
    if (A.qs("mode") === "reset") resetPanel();
  }

  function setMode(next) {
    mode = next;
    document.querySelectorAll("[data-mode]").forEach((b) => b.classList.toggle("active", b.dataset.mode === mode));
    document.querySelectorAll("[data-only='signup']").forEach((el) => { el.hidden = mode !== "signup"; });
    const pass = document.getElementById("authPass");
    if (pass) pass.autocomplete = mode === "signup" ? "new-password" : "current-password";
    A.busy(document.getElementById("authSubmit"), "");
    document.getElementById("authSubmit").textContent = mode === "signup" ? "Create my account" : "Sign in";
    A.clearNotice(document.getElementById("authMsg"));
  }

  function wireAuthForm() {
    document.querySelectorAll("[data-mode]").forEach((btn) => btn.addEventListener("click", () => setMode(btn.dataset.mode)));
    document.querySelectorAll("[data-mode-link]").forEach((a) =>
      a.addEventListener("click", (e) => { e.preventDefault(); setMode(a.dataset.modeLink); }));
    setMode(String(A.qs("mode") || "signup") === "signin" ? "signin" : "signup");

    const forgot = document.getElementById("forgotLink");
    if (forgot) forgot.addEventListener("click", (e) => { e.preventDefault(); resetPanel(); });

    const googleBtn = document.getElementById("googleBtn");
    const googleMarkup = googleBtn.innerHTML;
    googleBtn.addEventListener("click", async (e) => {
      const btn = e.currentTarget;
      const msg = document.getElementById("authMsg");
      A.clearNotice(msg);
      btn.disabled = true;
      btn.innerHTML = "Opening Google…";
      try {
        await T.signInWithGoogle(A.safeNext("account.html"));
      } catch (err) {
        btn.disabled = false;
        btn.innerHTML = googleMarkup;
        A.notice(msg, err.message || "Google sign-in could not start. Use your email and password below.", "warn");
      }
    });

    const form = document.getElementById("authForm");
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const msg = document.getElementById("authMsg");
      const submit = document.getElementById("authSubmit");
      A.clearNotice(msg);
      const email = document.getElementById("authEmail").value.trim();
      const password = document.getElementById("authPass").value;
      const name = document.getElementById("authName").value.trim();

      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { A.notice(msg, "That email address does not look right.", "warn"); return; }
      if (password.length < 8) { A.notice(msg, "Use at least 8 characters for your password.", "warn"); return; }

      A.busy(submit, mode === "signup" ? "Creating your account…" : "Signing in…");
      try {
        if (mode === "signup") {
          const result = await T.signUp(email, password, name);
          if (result.error) {
            A.busy(submit, "");
            const text = String(result.error.message || "");
            A.notice(msg, /already/i.test(text) ? "That email already has an account — switch to Sign in." : text, "warn");
            return;
          }
          const notify = document.getElementById("authNotify").checked;
          const promo = document.getElementById("authPromo").checked;
          if (result.session) {
            try { await T.saveReader({ notify_new_recipes: notify, marketing_opt_in: promo, name: name || null }); } catch (err) { /* trigger defaults are fine */ }
            go(A.safeNext("account.html"));
            return;
          }
          A.busy(submit, "");
          A.notice(msg, "Almost there — we sent a confirmation link to " + email + ". Click it and your account is ready.", "ok");
          submit.textContent = "Confirmation email sent";
          submit.disabled = true;
          return;
        }

        const result = await T.signIn(email, password);
        if (result.error) {
          A.busy(submit, "");
          A.notice(msg, /invalid/i.test(String(result.error.message)) ? "That email and password did not match." : String(result.error.message || "Could not sign in."), "warn");
          return;
        }
        go(A.safeNext("account.html"));
      } catch (err) {
        A.busy(submit, "");
        A.notice(msg, err.message || "Something went wrong. Try again.", "warn");
      }
    });
  }

  /* ---------------- forgotten password ---------------- */
  function resetPanel() {
    const card = document.querySelector(".auth-card");
    if (!card) return;

    card.innerHTML = `
      <h2 class="auth-panel-title">Reset your password</h2>
      <p class="auth-panel-lead">Type the email you signed up with and we will send a link to set a new password. The link works once and expires after an hour.</p>
      <form id="resetForm" novalidate>
        <div class="field">
          <label for="resetEmail">Email address</label>
          <input id="resetEmail" type="email" autocomplete="email" placeholder="you@example.com" required>
        </div>
        <div class="auth-notice" id="resetMsg" hidden></div>
        <button class="btn btn--primary btn--block auth-submit" type="submit" id="resetSubmit">Email me a reset link</button>
      </form>
      <p class="auth-fine"><a href="#" id="backToAuth">Back to create account / sign in</a></p>`;

    const msg = document.getElementById("resetMsg");
    const submit = document.getElementById("resetSubmit");

    document.getElementById("backToAuth").addEventListener("click", (e) => {
      e.preventDefault();
      authShell();
    });

    document.getElementById("resetForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = document.getElementById("resetEmail").value.trim();
      A.clearNotice(msg);
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
        A.notice(msg, "That email address does not look right.", "warn");
        return;
      }
      A.busy(submit, "Sending…");
      try {
        const result = await T.requestPasswordReset(email);
        A.busy(submit, "");
        if (result.error) {
          A.notice(msg, result.error.message || "The email could not be sent.", "warn");
          return;
        }
        A.notice(msg, "If that address has an account, a reset link is on its way. Check the spam folder too.", "ok");
        submit.textContent = "Reset link sent";
        submit.disabled = true;
      } catch (err) {
        A.busy(submit, "");
        A.notice(msg, err.message || "Something went wrong. Try again.", "warn");
      }
    });
  }

  /* Hide the Google button when the provider is off, instead of letting the
     browser land on Supabase's raw "provider is not enabled" error page. */
  async function reflectGoogle() {
    const btn = document.getElementById("googleBtn");
    const hint = document.getElementById("googleHint");
    if (!btn || typeof T.authProviders !== "function") return;
    let providers = null;
    try { providers = await T.authProviders(); } catch (e) { providers = null; }
    if (!providers || providers.google !== false) return;
    btn.disabled = true;
    btn.classList.add("is-off");
    btn.innerHTML = "Google sign-in is not available yet";
    if (hint) hint.hidden = false;
  }

  function go(url) {
    if (url && url !== "account.html") { window.location.href = url; return; }
    window.location.reload();
  }

  /* ---------------- signed in ---------------- */
  function statusPill(status, note) {
    const map = {
      pending: ["Waiting for review", "pending"],
      approved: ["Published", "approved"],
      rejected: ["Not this time", "rejected"]
    };
    const [label, tone] = map[status] || map.pending;
    return `<span class="status-pill status-pill--${tone}" title="${A.esc(note || "")}">${label}</span>`;
  }

  /* The reader's bookmarks: recipes from the library, products from the shop. */
  function savedRow(row) {
    const isProduct = row.item_type === "product";
    const external = isProduct && /^https?:\/\//i.test(row.url || "");
    const href = isProduct ? (row.url || "shop.html") : "recipe.html?slug=" + encodeURIComponent(row.item_id);
    const linkAttrs = external ? ' target="_blank" rel="noopener sponsored"' : "";
    return `
    <div class="saved-row">
      ${row.image ? `<a class="saved-row__img" href="${A.esc(href)}"${linkAttrs}><img src="${A.esc(row.image)}" alt="" width="72" height="72" loading="lazy"></a>` : ""}
      <div class="saved-row__body">
        <span class="saved-row__kind">${isProduct ? "Product" : "Recipe"}</span>
        <a class="saved-row__title" href="${A.esc(href)}"${linkAttrs}>${A.esc(row.title || "Saved item")}</a>
      </div>
      <button class="saved-row__remove" type="button" data-unsave-type="${A.esc(row.item_type)}" data-unsave-id="${A.esc(row.item_id)}">Remove</button>
    </div>`;
  }

  function savedCard(saved) {
    const rows = saved || [];
    const count = rows.length ? rows.length + (rows.length === 1 ? " item" : " items") : "Nothing yet";
    return `
    <div class="acct-card">
      <div class="acct-card__head"><h2>Saved for later</h2><span class="acct-note" id="savedCount">${count}</span></div>
      ${rows.length ? `<div class="saved-list">${rows.map(savedRow).join("")}</div>` : `
      <div class="empty-state" style="margin:0">
        <strong>No saved recipes yet</strong>
        Tap <b>Save</b> on any recipe or shop pick and it waits here — no more hunting through the library.
      </div>`}
    </div>`;
  }

  function wireSaved() {
    document.querySelectorAll("[data-unsave-id]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        if (btn.disabled) return;
        btn.disabled = true;
        try {
          await T.toggleSaved({ type: btn.dataset.unsaveType, id: btn.dataset.unsaveId });
          const row = btn.closest(".saved-row");
          if (row) row.remove();
          const left = document.querySelectorAll(".saved-row").length;
          const count = document.getElementById("savedCount");
          if (count) count.textContent = left ? left + (left === 1 ? " item" : " items") : "Nothing yet";
        } catch (err) {
          btn.disabled = false;
          btn.textContent = "Try again";
        }
      });
    });
  }

  /* The reader's notices: one row per published recipe or shop pick, written
     by the admin console for every reader. Unread ones carry a dot. */
  function notifRow(n) {
    const href = n.url || "#";
    const external = /^https?:\/\//i.test(href);
    const attrs = external ? ' target="_blank" rel="noopener"' : "";
    const label = n.kind === "product" ? "New in the shop" : (n.kind === "note" ? "From the editor" : "New recipe");
    return `
    <a class="notif-row${n.read_at ? "" : " is-new"}" href="${A.esc(href)}"${attrs} data-notif-id="${A.esc(n.id)}">
      ${n.image
        ? `<img class="notif-row__img" src="${A.esc(n.image)}" alt="" width="56" height="56" loading="lazy">`
        : `<span class="notif-row__dot" aria-hidden="true"></span>`}
      <span class="notif-row__body">
        <span class="notif-row__kind">${label}</span>
        <strong>${A.esc(n.title || "")}</strong>
        ${n.body ? `<span class="notif-row__text">${A.esc(n.body)}</span>` : ""}
        <span class="notif-row__when" data-when="${A.esc(A.when(n.created_at))}">${A.esc(A.when(n.created_at))}${n.read_at ? "" : " · new"}</span>
      </span>
    </a>`;
  }

  function notifCard(notes) {
    /* Only the two newest — the card is a nudge, not a feed. */
    const rows = (notes || []).slice(0, 2);
    const unread = rows.filter((n) => !n.read_at).length;
    return `
    <div class="acct-card" id="notifCard">
      <div class="acct-card__head">
        <h2>Notifications${unread ? ` <span class="notif-badge">${unread}</span>` : ""}</h2>
        ${unread
          ? `<button class="btn btn--ghost btn--sm" type="button" id="notifReadAll">Mark all read</button>`
          : `<span class="acct-note">All caught up</span>`}
      </div>
      ${rows.length ? `<div class="notif-list">${rows.map(notifRow).join("")}</div>` : `
      <div class="empty-state" style="margin:0">
        <strong>No news yet</strong>
        Every new recipe and shop pick lands here the moment it is published — save the ones you like for later.
      </div>`}
    </div>`;
  }

  function wireNotifications() {
    const all = document.getElementById("notifReadAll");
    if (all) {
      all.addEventListener("click", async () => {
        all.disabled = true;
        all.textContent = "Marking…";
        try {
          await T.markNotificationsRead();
          document.querySelectorAll(".notif-row.is-new").forEach((row) => {
            row.classList.remove("is-new");
            const when = row.querySelector(".notif-row__when");
            if (when) when.textContent = when.dataset.when || when.textContent.replace(" · new", "");
          });
          const badge = document.querySelector("#notifCard .notif-badge");
          if (badge) badge.remove();
          all.textContent = "All read";
        } catch (err) {
          all.disabled = false;
          all.textContent = "Try again";
        }
      });
    }
    document.querySelectorAll("[data-notif-id]").forEach((row) => {
      row.addEventListener("click", () => {
        if (!row.classList.contains("is-new")) return;
        try { T.markNotificationsRead([row.dataset.notifId]); } catch (e) { /* the list still opens */ }
      });
    });
  }

  function accountShell(subs, flash, saved, notes) {
    const name = (reader && reader.name) || (user.user_metadata || {}).full_name || "";
    const email = (reader && reader.email) || user.email || "";
    const notify = reader ? reader.notify_new_recipes !== false : true;
    const promo = reader ? reader.marketing_opt_in !== false : true;
    const pending = subs.filter((s) => s.status === "pending").length;

    host.innerHTML = `
    <section class="page-head account-head">
      <div class="wrap">
        <div class="crumbs"><a href="index.html">Home</a><span>/</span>My account</div>
        <div class="account-hero">
          <span class="account-avatar">${A.esc(A.initials(name, email))}</span>
          <div>
            <p class="eyebrow">Signed in</p>
            <h1>Hi ${A.esc(A.firstName(name, email))}</h1>
            <p class="small muted">${A.esc(email)}${reader && reader.created_at ? " · member since " + A.esc(A.when(reader.created_at)) : ""}</p>
          </div>
        </div>
      </div>
    </section>

    <section class="section account-section">
      <div class="wrap account-grid">
        ${flash ? `<div class="auth-notice auth-notice--ok account-flash" role="status">${A.esc(flash)}</div>` : ""}
        <div>
          <div class="acct-card acct-prefbox">
            <div class="acct-card__head"><h2>Emails you get</h2><span class="acct-note">Changes save instantly</span></div>
            <label class="check check--row">
              <input type="checkbox" id="prefRecipes" ${notify ? "checked" : ""}>
              <span><strong>New recipe alerts</strong><small>One email each time a new recipe is published — that is the whole point of joining.</small></span>
            </label>
            <label class="check check--row">
              <input type="checkbox" id="prefPromo" ${promo ? "checked" : ""}>
              <span><strong>Promotions &amp; offers</strong><small>Seasonal deals on kitchen gear and our guides. Never more than a few a month.</small></span>
            </label>
            <p class="auth-fine" id="prefState" role="status">Your preferences are saved to your account.</p>
          </div>

          ${notifCard(notes)}

          ${savedCard(saved)}

          <div class="acct-card">
            <div class="acct-card__head">
              <h2>My recipes</h2>
              <a class="btn btn--primary btn--sm" href="submit-recipe.html">Send a recipe</a>
            </div>
            ${subs.length ? `
            <div class="sub-list">
              ${subs.map((s) => `
                <div class="sub-row">
                  <div>
                    <strong>${A.esc(s.title)}</strong>
                    <span>Sent ${A.esc(A.when(s.created_at))}${s.status === "approved" && s.recipe_id ? ` · <a href="recipe.html?slug=${encodeURIComponent(s.recipe_id)}">read it on the site</a>` : ""}</span>
                    ${s.admin_note ? `<span class="sub-row__note">Editor: ${A.esc(s.admin_note)}</span>` : ""}
                  </div>
                  ${statusPill(s.status, s.admin_note)}
                </div>`).join("")}
            </div>` : `
            <div class="empty-state" style="margin:0">
              <strong>Nothing sent in yet</strong>
              Got a family favourite? Write it out and the editor will take a look — you keep the credit.
            </div>`}
          </div>
        </div>

        <aside class="account-side">
          <div class="acct-card acct-card--glow">
            <h2>Quick links</h2>
            <div class="acct-actions">
              <a class="acct-quick" href="submit-recipe.html">Send a recipe<span>Ingredients and method, reviewed by the editor</span></a>
              <a class="acct-quick" href="recipes.html">Browse recipes<span>The full library, updated weekly</span></a>
              <a class="acct-quick" href="index.html">Back to the home page<span>Start where you left off</span></a>
            </div>
          </div>
          <div class="acct-card">
            <h2>Account</h2>
            <div class="acct-kv">
              <div><div class="k">Status</div><div class="v">${reader ? "Reader" : "Reader (profile pending)"}</div></div>
              <div><div class="k">Recipes sent</div><div class="v">${subs.length}</div></div>
              <div><div class="k">Awaiting review</div><div class="v">${pending}</div></div>
            </div>
            <button class="btn btn--ghost btn--block" id="signOutBtn" style="margin-top:16px">Sign out</button>
            <p class="auth-fine">Deleting your account removes your details and any recipes you sent. Email us and we will do it for you.</p>
          </div>
        </aside>
      </div>
    </section>`;

    wirePrefs();
    wireSaved();
    wireNotifications();
    document.getElementById("signOutBtn").addEventListener("click", async () => {
      await T.signOut();
      window.location.href = "index.html";
    });
  }

  function wirePrefs() {
    const state = document.getElementById("prefState");
    const recipes = document.getElementById("prefRecipes");
    const promo = document.getElementById("prefPromo");

    const save = async () => {
      state.textContent = "Saving…";
      state.className = "auth-fine";
      try {
        await T.saveReader({
          notify_new_recipes: recipes.checked,
          marketing_opt_in: promo.checked
        });
        state.textContent = recipes.checked
          ? "Saved. You will get an email when the next recipe is published."
          : "Saved. No email alerts — you can come back any time.";
      } catch (err) {
        state.textContent = "Could not save that: " + (err.message || "unknown error");
        state.className = "auth-fine auth-fine--warn";
      }
    };

    recipes.addEventListener("change", save);
    promo.addEventListener("change", save);
  }

  /* ---------------- a confirmation link that did not work ---------------- */
  function confirmProblem(reason) {
    const text = String(reason || "").replace(/\+/g, " ").trim();
    host.innerHTML = `
    <section class="page-head auth-head">
      <div class="wrap">
        <div class="crumbs"><a href="index.html">Home</a><span>/</span>Account</div>
        <p class="eyebrow">One more step</p>
        <h1>Let's get your email confirmed</h1>
        <p>Confirmation links only work once — and they expire after a while.</p>
      </div>
    </section>
    <section class="section auth-section">
      <div class="wrap auth-narrow">
        <div class="auth-card">
          <h2 class="auth-panel-title">That link did not work</h2>
          <p class="auth-panel-lead">${A.esc(text || "The link has already been used or it has expired.")} Type the email you signed up with and we will send a fresh confirmation link. If your email is already confirmed, just sign in — you are all set.</p>
          <form id="resendForm" novalidate>
            <div class="field">
              <label for="resendEmail">Email address</label>
              <input id="resendEmail" type="email" autocomplete="email" placeholder="you@example.com" required>
            </div>
            <div class="auth-notice" id="resendMsg" hidden></div>
            <button class="btn btn--primary btn--block auth-submit" type="submit" id="resendSubmit">Send a new confirmation link</button>
          </form>
          <p class="auth-fine"><a href="account.html?mode=signin">I am already confirmed — sign me in</a></p>
          <p class="auth-fine"><a href="account.html">Back to create account / sign in</a></p>
        </div>
      </div>
    </section>`;

    const msg = document.getElementById("resendMsg");
    const submit = document.getElementById("resendSubmit");

    document.getElementById("resendForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const email = document.getElementById("resendEmail").value.trim();
      A.clearNotice(msg);
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
        A.notice(msg, "That email address does not look right.", "warn");
        return;
      }
      A.busy(submit, "Sending…");
      try {
        const result = await T.resendConfirmation(email);
        A.busy(submit, "");
        if (result.error) {
          const problem = String(result.error.message || "");
          A.notice(msg, /already|confirmed/i.test(problem)
            ? "That address is already confirmed — sign in below and you are in."
            : (problem || "The email could not be sent."), "warn");
          return;
        }
        A.notice(msg, "A fresh link is on its way to " + email + ". Open it on this device and your account will be ready.", "ok");
        submit.textContent = "Fresh link sent";
        submit.disabled = true;
      } catch (err) {
        A.busy(submit, "");
        A.notice(msg, err.message || "Something went wrong. Try again.", "warn");
      }
    });
  }

  /* ---------------- boot ---------------- */
  async function start() {
    if (!window.twConfigured || !window.twConfigured()) {
      host.innerHTML = `
      <section class="section"><div class="wrap">
        <div class="empty-state" style="margin-top:40px">
          <strong>Accounts are not switched on yet</strong>
          Add your Supabase project URL and anon key to <code>assets/js/config.js</code>, then run <code>supabase/accounts.sql</code>.
        </div>
      </div></section>`;
      return;
    }

    // A link that came back with an error was already used, has expired, or was
    // opened by a mail scanner first. Say so, and offer a fresh link.
    if (landing.error && !landing.hasToken) {
      let sess = null;
      try { sess = await T.session(); } catch (e) { sess = null; }
      if (!sess || !sess.user) {
        confirmProblem(landing.error);
        return;
      }
      // Already signed in on this browser — an old link is just a nuisance.
      clearHash();
    }

    try {
      user = await T.currentUser();
    } catch (e) {
      user = null;
    }

    const fromEmailLink = !!(landing.hasToken || landing.type === "signup");
    if (!user && fromEmailLink) user = await waitForUser();
    if (fromEmailLink) clearHash();

    if (!user) { authShell(); return; }

    try {
      reader = await T.ensureReader();
    } catch (e) {
      reader = null;
    }

    let subs = [];
    try {
      subs = await T.mySubmissions();
    } catch (e) {
      subs = [];
    }
    let saved = [];
    try {
      saved = await T.listSaved();
    } catch (e) {
      saved = [];
    }
    let notes = [];
    try {
      notes = await T.listNotifications(2);
    } catch (e) {
      notes = [];
    }

    accountShell(subs, fromEmailLink
      ? "Your email is confirmed — welcome to the kitchen. Your account is ready and new recipes will land in your inbox."
      : "", saved, notes);
  }

  document.addEventListener("DOMContentLoaded", start);
})();
