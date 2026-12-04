/* ============================================================
   Tasty World — page view counter
   One row per page load in public.page_views, read back in the admin
   console. Anonymous: path, referring site, a rough device type and the
   country the visit came from — never the IP address itself.
   No cookies, nothing that identifies a visitor.
   visitor_id is a random uuid generated per browser (localStorage) and
   reused across visits, so the admin report can count GENUINE visitors
   (unique people) rather than raw page loads.

   Country: looked up once per browser session from a free IP-to-country
   service (ipwho.is, then api.country.is as a fallback) and cached in
   sessionStorage. If the lookup fails the view is still recorded, just
   without a country.
   ============================================================ */

(function () {
  "use strict";

  var GEO_KEY = "tw_geo_country";
  var GEO_URLS = ["https://ipwho.is/", "https://api.country.is/"];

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

  function cleanCode(value) {
    return String(value || "").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 2);
  }

  function cachedCountry() {
    try { return cleanCode(sessionStorage.getItem(GEO_KEY)); } catch (e) { return ""; }
  }

  function rememberCountry(code) {
    try { sessionStorage.setItem(GEO_KEY, code); } catch (e) { /* private mode */ }
    return code;
  }

  function codeFrom(url, data) {
    if (!data) return "";
    // api.country.is answers { country: "LK" }; ipwho.is answers
    // { country_code: "LK", country: "Sri Lanka" }.
    if (url.indexOf("country.is") !== -1) return cleanCode(data.country);
    return cleanCode(data.country_code || data.countryCode);
  }

  function lookupCountry(done) {
    var known = cachedCountry();
    if (known) { done(known); return; }

    var urls = (window.TW_CONFIG && window.TW_CONFIG.geoLookupUrls) || GEO_URLS;
    var i = 0;

    function next() {
      if (i >= urls.length) { done(""); return; }
      var url = urls[i++];
      var ctrl = window.AbortController ? new AbortController() : null;
      var slow = setTimeout(function () { if (ctrl) { try { ctrl.abort(); } catch (e) {} } }, 4000);

      fetch(url, ctrl ? { signal: ctrl.signal, cache: "no-store" } : { cache: "no-store" })
        .then(function (res) { return res.ok ? res.json() : null; })
        .then(function (data) {
          clearTimeout(slow);
          var code = codeFrom(url, data);
          if (code) done(rememberCountry(code));
          else next();
        })
        .catch(function () {
          clearTimeout(slow);
          next();
        });
    }

    next();
  }

  function send() {
    try {
      if (!window.TW_STORE || typeof window.TW_STORE.trackView !== "function") return;
      if (document.body && document.body.dataset && document.body.dataset.page === "admin") return;
      var vid = getVisitorId();
      window.TW_VISITOR_ID = vid;
      lookupCountry(function (country) {
        try { window.TW_STORE.trackView(normalisePath(), vid, country); } catch (e) { /* ignore */ }
      });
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
