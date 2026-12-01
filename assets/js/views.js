/* ============================================================
   Tasty World — page view counter
   One row per page load in public.page_views, read back in the admin
   console. Anonymous: path, referring site and a rough device type only.
   No cookies, no IP address, nothing that identifies a visitor.
   ============================================================ */

(function () {
  "use strict";

  function normalisePath() {
    var path = String(location.pathname || "/");
    // "/index.html" and "/" are the same page.
    path = path.replace(/\/index\.html$/, "/");
    if (!path) path = "/";
    return path.slice(0, 300);
  }

  function send() {
    try {
      if (!window.TW_STORE || typeof window.TW_STORE.trackView !== "function") return;
      if (document.body && document.body.dataset && document.body.dataset.page === "admin") return;
      window.TW_STORE.trackView(normalisePath());
    } catch (e) {
      /* A failed count must never affect the page. */
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", send, { once: true });
  } else {
    send();
  }
})();
