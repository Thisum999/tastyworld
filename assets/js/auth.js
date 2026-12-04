/* ============================================================
   Tasty World — accounts
   The register / sign in / my account page, the recipe submission
   form and the unsubscribe page all use the helpers here.
   ============================================================ */

(function () {
  "use strict";

  const T = window.TW_STORE || {};

  function qs(name) {
    return new URLSearchParams(window.location.search).get(name);
  }

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  /* Only allow a plain page name, so ?next= can never point off-site. */
  function safeNext(fallback) {
    const raw = String(qs("next") || "");
    return /^[a-z0-9-]+\.html$/i.test(raw) ? raw : (fallback || "account.html");
  }

  function initials(name, email) {
    const source = String(name || email || "?").trim();
    const parts = source.split(/[\s@._-]+/).filter(Boolean);
    return (parts[0] || "?").slice(0, 1).toUpperCase() + (parts[1] ? parts[1].slice(0, 1).toLowerCase() : "");
  }

  function firstName(name, email) {
    const source = String(name || "").trim();
    if (source) return source.split(/\s+/)[0];
    return String(email || "").split("@")[0] || "there";
  }

  function when(iso) {
    if (!iso) return "";
    try {
      return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" });
    } catch (e) {
      return "";
    }
  }

  function notice(el, message, tone) {
    if (!el) return;
    el.textContent = message;
    el.hidden = false;
    el.className = "auth-notice" + (tone ? " auth-notice--" + tone : "");
  }

  function clearNotice(el) {
    if (!el) return;
    el.hidden = true;
    el.textContent = "";
  }

  function busy(button, text) {
    if (!button) return;
    if (text) {
      button.dataset.label = button.dataset.label || button.textContent;
      button.textContent = text;
      button.disabled = true;
    } else {
      button.textContent = button.dataset.label || button.textContent;
      button.disabled = false;
    }
  }

  /* Keep the header button honest: "Join free" until the reader signs in,
     then their first name links through to their account. */
  async function paintHeader() {
    const link = document.getElementById("navAccount");
    if (!link) return;
    try {
      // getSession() reads the saved session locally — no extra request per page.
      const sess = typeof T.session === "function" ? await T.session() : null;
      const user = sess && sess.user;
      if (user) {
        link.textContent = firstName((user.user_metadata || {}).full_name, user.email);
        link.href = "account.html";
        link.title = "My account";
      } else {
        link.textContent = "Join free";
        link.href = "account.html?mode=signup";
        link.title = "Create a free account";
      }
      link.dataset.signedIn = user ? "yes" : "no";
    } catch (e) { /* header stays as "Join free" */ }
  }

  window.TW_AUTH = {
    qs: qs,
    esc: esc,
    safeNext: safeNext,
    initials: initials,
    firstName: firstName,
    when: when,
    notice: notice,
    clearNotice: clearNotice,
    busy: busy,
    paintHeader: paintHeader
  };

  document.addEventListener("tw:ready", paintHeader);
  document.addEventListener("DOMContentLoaded", () => setTimeout(paintHeader, 400));
})();
