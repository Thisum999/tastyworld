/* ============================================================
   Tasty World — page view counter
   One row per page load in public.page_views, read back in the admin
   console. Anonymous: path, referring site and a rough device type only.
   No cookies, no IP address, nothing that identifies a visitor.
   visitor_id is a random uuid generated per browser (localStorage) and
   reused across visits, so the admin report can count GENUINE visitors
   (unique people) rather than raw page loads.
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

  function getVisitorId() {
    var id = "";
    try { id = (localStorage.getItem("tw_visitor_id") || "").trim(); } catch (e) { id = ""; }
    if (!id) {
      try {
        if (window.crypto && typeof window.crypto.randomUUID === "function") {
          id = window.crypto.randomUUID();
        } else {
          id = "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
            var r = Math.random() * 16 | 0;
            return (c === "x" ? r : (r & 0x3) | 0x8).toString(16);
          });
        }
        localStorage.setItem("tw_visitor_id", id);
      } catch (e) { id = ""; }
    }
    return id;
  }

  function send() {
    try {
      if (!window.TW_STORE || typeof window.TW_STORE.trackView !== "function") return;
      if (document.body && document.body.dataset && document.body.dataset.page === "admin") return;
      var vid = getVisitorId();
      window.TW_VISITOR_ID = vid;
      window.TW_STORE.trackView(normalisePath(), vid);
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
