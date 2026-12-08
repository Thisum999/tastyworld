/* ============================================================
   Tasty World — admin console
   Content lives in Supabase: one row in public.site_content holding the
   whole document. Visitors can read it; only a signed-in admin can write,
   enforced by row-level security in the database.
   ============================================================ */

/* ---------------- content ---------------- */
async function adminLoadContent() {
  const live = await twPublished();
  window.__twPublished = twClone(live);
  window.__twContent = twClone(live);
  try { localStorage.removeItem(TW_KEY); } catch (e) {}
  return window.__twContent;
}

function adminContent() {
  if (window.__twContent) return window.__twContent;
  window.__twContent = twFallback();
  return window.__twContent;
}

let twFlash = null;
let lastSaved = null;
let dirty = false;
let currentEmail = "";

/* Writes the whole document to Supabase. Resolves true on success. */
async function persist() {
  setSaveState("busy", "Saving…");
  try {
    await TW_STORE.saveContent(window.__twContent);
    window.__twPublished = twClone(window.__twContent);
    lastSaved = new Date();
    dirty = false;
    setSaveState("saved", "Saved to Supabase");
    twFlash = "Saved — the live site shows this now.";
    return true;
  } catch (err) {
    setSaveState("dirty", "Not saved");
    twFlash = "Could not save: " + (err && err.message ? err.message : "unknown error") + ".";
    return false;
  }
}

function setSaveState(kind, text) {
  const el = document.getElementById("saveState");
  if (!el) return;
  el.className = "save-state" +
    (kind === "dirty" ? " save-state--dirty" : "") +
    (kind === "busy" ? " save-state--busy" : "");
  el.innerHTML = '<span class="dot"></span>' + esc(text);
}

function toast(msg, isError) {
  const el = document.getElementById("adminToast");
  if (!el) return;
  el.textContent = msg;
  el.className = "admin-toast show" + (isError ? " admin-toast--error" : "");
  clearTimeout(toast._t);
  toast._t = setTimeout(() => { el.className = "admin-toast" + (isError ? " admin-toast--error" : ""); }, 4600);
}

function esc(str) {
  return String(str == null ? "" : str)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function slugify(text) {
  return String(text).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 70);
}

function uid(prefix) {
  return prefix + "-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

function val(id) {
  const el = document.getElementById(id);
  return el ? el.value.trim() : "";
}

/* datetime-local wants "2026-12-12T18:00" in the browser's own time zone. */
function localDateTime(iso) {
  if (!iso) return "";
  const d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  const pad = (n) => String(n).padStart(2, "0");
  return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) +
    "T" + pad(d.getHours()) + ":" + pad(d.getMinutes());
}

function isScheduled(recipe) {
  if (!recipe || !recipe.publishAt) return false;
  const at = Date.parse(recipe.publishAt);
  return !isNaN(at) && at > Date.now();
}

function publishStatusText(recipe) {
  if (!recipe.publishAt) return "Live now — everyone can see it.";
  const at = new Date(recipe.publishAt);
  if (isNaN(at.getTime())) return "Live now — everyone can see it.";
  return isScheduled(recipe)
    ? "Scheduled for " + at.toLocaleString() + ". It stays hidden until then, then goes live by itself."
    : "Published on " + at.toLocaleString() + " — it is on the site now.";
}

function lines(id) {
  return val(id).split("\n").map((l) => l.trim()).filter(Boolean);
}

/* ---------------- gate ---------------- */
function initGate() {
  const gate = document.getElementById("gate");
  const shell = document.getElementById("adminShell");
  const form = document.getElementById("gateForm");
  const error = document.getElementById("gateError");
  const emailEl = document.getElementById("gateEmail");
  const passEl = document.getElementById("gatePass");
  const submit = document.getElementById("gateSubmit");

  const open = () => {
    gate.remove();
    shell.hidden = false;
    adminLoadContent().then(initAdmin);
  };
  const showError = (msg) => {
    error.textContent = msg;
    error.hidden = false;
  };

  if (!window.TW_STORE || !window.twConfigured()) {
    showError("Not connected to Supabase yet. Add your project URL and anon key in assets/js/config.js.");
    return;
  }

  /* Signing in is not enough. The database is asked whether this account is in
     site_admins, so a reader with a perfectly valid login never sees the
     console — and even if they did, every write is refused by row-level
     security. */
  const allowed = async () => {
    try {
      return typeof TW_STORE.isAdmin === "function" ? await TW_STORE.isAdmin() : false;
    } catch (e) {
      return false;
    }
  };

  const enter = async (email) => {
    if (!(await allowed())) {
      showError((email ? email + " is" : "This account is") + " not a site admin. Sign in with the admin email — a reader account can never open this console.");
      return false;
    }
    currentEmail = email || "";
    open();
    return true;
  };

  let bound = false;
  const bindForm = () => {
    if (bound) return;
    bound = true;
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      error.hidden = true;
      submit.disabled = true;
      submit.textContent = "Signing in…";
      const result = await TW_STORE.signIn(emailEl.value.trim(), passEl.value);
      submit.disabled = false;
      submit.textContent = "Sign in";
      if (result.error) {
        showError(result.error.message || "That email and password did not match.");
        return;
      }
      await enter(emailEl.value.trim());
    });
  };

  TW_STORE.session().then(async (session) => {
    if (session && session.user && await enter(session.user.email || "")) return;
    bindForm();
  });
}

/* ---------------- shell ---------------- */
const TABS = [
  ["dashboard", "Dashboard", "◉"],
  ["traffic", "Traffic", "📈"],
  ["submissions", "Submissions", "📝"],
  ["readers", "Subscribers", "✉"],
  ["recipes", "Recipes", "🍳"],
  ["articles", "Journal", "✎"],
  ["products", "Products", "🛍"],
  ["settings", "Site settings", "⚙"],
  ["backup", "Backup & data", "⤓"]
];

let currentTab = "dashboard";
let pendingSubs = 0;
let editing = { recipes: null, articles: null, products: null };
let filters = { recipes: "", articles: "", products: "" };

function initAdmin() {
  const c = adminContent();
  document.getElementById("adminBrand").textContent = (c.site && c.site.brand) || "Tasty World";
  if (currentEmail) {
    document.getElementById("adminEmail").textContent = currentEmail;
    document.getElementById("adminAvatar").textContent = currentEmail.slice(0, 1).toUpperCase();
  }
  const nav = document.getElementById("adminNav");
  nav.innerHTML = TABS.map(([key, label, icon]) => {
    const count = key === "recipes" ? (c.recipes || []).length
      : key === "articles" ? (c.articles || []).length
      : key === "products" ? (c.products || []).length : "";
    const badge = key === "submissions"
      ? `<span class="count count--alert" id="pendingCount" ${pendingSubs ? "" : "hidden"}>${pendingSubs || 0}</span>`
      : (count !== "" ? `<span class="count">${count}</span>` : "");
    return `<button data-tab="${key}" class="${key === currentTab ? "active" : ""}">
      <span class="ico">${icon}</span>${label}${badge}
    </button>`;
  }).join("");
  nav.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-tab]");
    if (!btn) return;
    currentTab = btn.dataset.tab;
    nav.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b === btn));
    render();
  });
  refreshPendingCount();
  document.getElementById("logoutBtn").addEventListener("click", async () => {
    await TW_STORE.signOut();
    location.reload();
  });
  document.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && String(e.key).toLowerCase() === "s") {
      e.preventDefault();
      const form = document.querySelector("#adminBody form[data-form]");
      if (form) form.requestSubmit();
    }
  });
  render();
  announceDueRecipes();
  /* Keep checking while the console is open. The site itself goes live at the
     scheduled minute regardless; this is what writes the reader notices. */
  if (!window.__twAnnounceTimer) {
    window.__twAnnounceTimer = setInterval(announceDueRecipes, 60000);
  }
}

/* Recipes with a date and time publish themselves: the public pages filter on
   publishAt, so nothing has to run at that minute. This sweep just tells the
   readers, once, the next time the console is open. */
let announcing = false;
let announceWarned = false;
async function announceDueRecipes() {
  if (announcing) return;
  if (!window.TW_STORE || typeof TW_STORE.notifyReaders !== "function") return;
  const c = adminContent();
  const due = (c.recipes || []).filter((r) => r.publishAt && !r.announcedAt &&
    !isNaN(Date.parse(r.publishAt)) && Date.parse(r.publishAt) <= Date.now());
  if (!due.length) return;

  announcing = true;
  let failure = null;
  try {
    for (const r of due) {
      try {
        await TW_STORE.notifyReaders({
          kind: "recipe",
          title: r.title,
          body: r.excerpt || "",
          url: "recipe.html?slug=" + encodeURIComponent(r.slug || r.id),
          image: r.image || ""
        });
      } catch (err) {
        failure = err;
      }
      r.announcedAt = new Date().toISOString();
    }
    await persist();
    render();
    if (failure) {
      if (!announceWarned) {
        announceWarned = true;
        toast("Scheduled recipes went live, but the reader notification failed: " + (failure.message || "run supabase/accounts.sql"), true);
      }
    } else {
      toast("Scheduled recipe live: " + due.map((r) => r.title).join(", "));
    }
  } finally {
    announcing = false;
  }
}

function render() {
  const c = adminContent();
  const body = document.getElementById("adminBody");
  const meta = {
    dashboard: ["Dashboard", "Everything you publish, at a glance."],
    traffic: ["Traffic", "Unique visitors for any period — today, this week, this year or all time."],
    submissions: ["Recipe submissions", "Readers send recipes in; nothing goes live until you approve it here."],
    readers: ["Subscribers", "Everyone registered on the site, and the promotions you send them."],
    recipes: ["Recipes", "Photos, steps and the product you recommend with each dish."],
    articles: ["Journal", "Long-form guides that bring readers in from search and Pinterest."],
    products: ["Affiliate products", "What you promote, with prices, ratings and your partner links."],
    settings: ["Site settings", "Brand, hero copy, social proof and the offer featured on the home page."],
    backup: ["Backup & data", "Download a copy, import one, or start again from the starter content."]
  }[currentTab];
  document.getElementById("adminTitle").textContent = meta[0];
  document.getElementById("adminSub").textContent = meta[1];

  if (currentTab === "dashboard") body.innerHTML = dashboardView(c);
  if (currentTab === "traffic") body.innerHTML = trafficView(c);
  if (currentTab === "submissions") { body.innerHTML = submissionsView(); mountSubmissions(); }
  if (currentTab === "readers") { body.innerHTML = readersView(); mountReaders(); }
  if (currentTab === "recipes") body.innerHTML = recipesView(c);
  if (currentTab === "articles") body.innerHTML = articlesView(c);
  if (currentTab === "products") body.innerHTML = productsView(c);
  if (currentTab === "settings") body.innerHTML = settingsView(c);
  if (currentTab === "backup") body.innerHTML = backupView(c);

  setSaveState(dirty ? "dirty" : "saved", dirty ? "Unsaved changes" : (lastSaved ? "Saved " + lastSaved.toLocaleTimeString() : "Saved to Supabase"));
  bind();

  if (currentTab === "traffic" || currentTab === "dashboard") loadTraffic(currentTab === "traffic" ? viewsPeriod : 30);

  if (twFlash) {
    const msg = twFlash;
    twFlash = null;
    toast(msg, /Could not/.test(msg));
  }
}

/* ---------------- image picker ---------------- */
function imageOptions(selected) {
  return IMAGES.map((src) => `<option value="${src}" ${src === selected ? "selected" : ""}>${src.replace("assets/img/", "")}</option>`).join("");
}

function imageField(id, value, label, hint) {
  const preview = TW_MEDIA.resolveImageUrl(value) || IMAGES[0];
  return `
  <div class="field full">
    <label for="${id}">${label}</label>
    <div class="picker" data-picker="${id}">
      <div class="picker__preview" data-drop="${id}" title="Drop a photo here">
        <img id="${id}Preview" src="${esc(preview)}" alt="">
      </div>
      <div class="picker__body">
        <input id="${id}" value="${esc(value || "")}" placeholder="https://… or assets/img/photo.jpg" autocomplete="off">
        <div class="picker__actions">
          <button type="button" class="btn btn--ghost btn--sm" data-upload="${id}">Upload from computer</button>
          <select data-image-for="${id}" aria-label="Built-in photos" style="max-width:210px">
            <option value="">Built-in photos…</option>
            ${imageOptions(value)}
          </select>
        </div>
        <p class="picker__status" id="${id}Status">Drop a photo on the preview, upload one, or paste a Google Drive / image link.</p>
      </div>
    </div>
    <input type="file" accept="image/*" hidden data-file="${id}">
    <span class="hint">${hint || "Photos are resized to 1600px automatically. Google Drive links are converted for you."}</span>
  </div>`;
}

function setPickerStatus(id, message, tone) {
  const el = document.getElementById(id + "Status");
  if (!el) return;
  el.textContent = message;
  el.className = "picker__status" + (tone ? " " + tone : "");
}

function setPickerImage(id, value, message, tone) {
  const input = document.getElementById(id);
  const preview = document.getElementById(id + "Preview");
  const resolved = TW_MEDIA.resolveImageUrl(value);
  if (input) input.value = value || "";
  if (preview) {
    preview.src = resolved || IMAGES[0];
    preview.onerror = () => {
      const fallback = TW_MEDIA.resolveImageFallback(value);
      if (fallback && preview.src !== fallback) { preview.src = fallback; return; }
      preview.onerror = null;
      setPickerStatus(id, "That link did not load as an image. Check the file is shared publicly.", "warn");
    };
  }
  if (message) setPickerStatus(id, message, tone);
  dirty = true;
}

async function handleImageFile(id, file) {
  if (!file) return;
  try {
    if (file.size > 14 * 1024 * 1024) throw new Error("That photo is over 14 MB. Choose a smaller one.");
    setPickerStatus(id, "Resizing photo…");
    const result = await TW_MEDIA.compressFile(file, { maxSide: 1600, quality: 0.82 });
    let url = "";
    try {
      setPickerStatus(id, "Uploading to Supabase Storage…");
      url = await TW_STORE.uploadImage(result.blob, TW_MEDIA.fileNameFor(file));
      setPickerImage(id, url, "Uploaded to Supabase Storage · " + result.width + "×" + result.height + " · " + Math.round(result.blob.size / 1024) + " KB", "ok");
    } catch (err) {
      setPickerImage(id, result.dataUrl,
        "Storage is not set up, so this photo is saved inside your content (" + result.width + "×" + result.height +
        ", " + Math.round(result.dataUrl.length / 1024) + " KB). Run supabase/storage.sql to keep pages fast.", "warn");
    }
    toast("Photo ready.");
  } catch (err) {
    setPickerStatus(id, err.message || "That image could not be used.", "warn");
  }
}

/* ---------------- dashboard ---------------- */
function dashboardView(c) {
  const recipes = c.recipes || [];
  const articles = c.articles || [];
  const products = c.products || [];
  const promo = featuredProduct(c);
  const sizeKb = Math.max(1, Math.round(JSON.stringify(c).length / 1024));

  return `
  <div class="stat-grid">
    <div class="stat-card stat-card--a"><span class="k">Visitors today</span><div class="v" id="viewTodayValue">${viewsNumber(viewsCache[30] && viewsCache[30].today)}</div><span class="s">Unique people who visited today</span></div>
    <div class="stat-card stat-card--b"><span class="k">Recipes</span><div class="v">${recipes.length}</div><span class="s">${recipes.filter((r) => r.productId).length} linked to a product</span></div>
    <div class="stat-card stat-card--c"><span class="k">Journal posts</span><div class="v">${articles.length}</div><span class="s">${articles[0] ? esc(articles[0].category || "Latest") : "Nothing yet"}</span></div>
    <div class="stat-card stat-card--d"><span class="k">Products</span><div class="v">${products.length}</div><span class="s">${products.filter((p) => /digistore|digital|guide|ebook/i.test((p.brand || "") + (p.category || ""))).length} digital guides</span></div>
    <div class="stat-card stat-card--soft"><span class="k">Content size</span><div class="v">${sizeKb}<span style="font-size:1rem"> KB</span></div><span class="s">One JSON document in Supabase</span></div>
  </div>

  <div class="dash-grid">
    <div>
      <div class="card-box card-box--glow">
        <div class="card-head"><h2>Quick actions</h2><span class="pill-note">Ctrl / ⌘ + S saves any form</span></div>
        <div class="quick-actions">
          <button class="quick" data-quick="recipe">+ New recipe<span>Photo, steps and a product recommendation</span></button>
          <button class="quick" data-quick="product">+ New product<span>Affiliate link, price, rating</span></button>
          <button class="quick" data-quick="article">+ New journal post<span>Long-form guide with headings</span></button>
          <button class="quick" data-quick="submissions">Review submissions<span id="dashPending">Reader recipes waiting for approval</span></button>
          <button class="quick" data-quick="readers">Email subscribers<span>Send a promotion to the list</span></button>
          <button class="quick" data-quick="backup">Download backup<span>Everything as one JSON file</span></button>
        </div>
      </div>

      <div class="card-box">
        <div class="card-head"><h2>Latest recipes</h2><button class="icon-btn" data-quick="recipes">Manage all →</button></div>
        <div class="mini-list">
          ${recipes.length ? recipes.slice(0, 4).map((r) => `
            <div class="mini-row">
              <img src="${esc(r.image)}" alt="">
              <div><strong>${esc(r.title)}</strong><span>${esc(r.category)} · ${esc(r.time || "")}</span></div>
              <button class="edit" data-edit-recipe="${esc(r.id)}">Edit</button>
            </div>`).join("") : '<p class="muted small">No recipes yet — add your first one.</p>'}
        </div>
      </div>
    </div>

    <div>
      <div class="card-box">
        <h2>Featured offer</h2>
        <p class="box-sub">Promoted on the home page and inside journal posts.</p>
        ${promo ? `
          <div class="mini-row" style="padding:0">
            <img src="${esc(promo.image)}" alt="" style="width:56px;height:56px">
            <div><strong>${esc(promo.title)}</strong><span>${esc(promo.price)}${promo.was ? " · was " + esc(promo.was) : ""}</span></div>
          </div>
          <button class="icon-btn" data-quick="settings" style="margin-top:14px">Change in settings</button>
        ` : '<p class="muted small">Add a product to feature one here.</p>'}
      </div>

      <div class="card-box">
        <h2>Connection</h2>
        <div class="kv">
          <div><div class="k">Database</div><div class="v">Supabase</div></div>
          <div><div class="k">Writes</div><div class="v">Admin only</div></div>
          <div><div class="k">Photos</div><div class="v">Storage bucket</div></div>
          <div><div class="k">Last save</div><div class="v">${lastSaved ? lastSaved.toLocaleTimeString() : "—"}</div></div>
        </div>
        <p class="hint" style="margin:12px 0 0;font-size:.73rem;color:var(--muted)">Visitors can read the content row and nothing else. Row-level security blocks every other write.</p>
      </div>
    </div>
  </div>`;
}

/* ---------------- traffic / page views ---------------- */
let viewsPeriod = 30;
const viewsCache = {};
const VIEW_PERIODS = [[1, "Today"], [7, "7 days"], [30, "30 days"], [90, "90 days"], [365, "12 months"], [0, "All time"]];

function viewsNumber(n) {
  return n == null ? "—" : Number(n).toLocaleString();
}

function trafficView() {
  const label = (VIEW_PERIODS.find((p) => p[0] === viewsPeriod) || [0, "All time"])[1];
  return `
  <div class="traffic-hero">
    <div>
      <p class="eyebrow" style="color:#ffe08a">Audience</p>
      <h2>Unique visitors, for any period</h2>
      <p>Counted once per person per period on the public site — genuine visitors, not raw page loads. No cookies, no profiles and no IP addresses are stored; the report keeps only the country each visit came from.</p>
      <div class="traffic-hero__pills">
        <span class="traffic-chip">Today <b id="chipToday">—</b></span>
        <span class="traffic-chip">7 days <b id="chipWeek">—</b></span>
        <span class="traffic-chip">30 days <b id="chipMonth">—</b></span>
        <span class="traffic-chip traffic-chip--gold">All time <b id="chipAll">—</b></span>
      </div>
      <p class="traffic-period-label">Showing: <b id="viewsPeriodLabel">${esc(label)}</b></p>
    </div>
    <div class="traffic-hero__art" aria-hidden="true">
      <span class="blob blob--1"></span><span class="blob blob--2"></span><span class="blob blob--3"></span>
      <span class="traffic-hero__ring"></span>
    </div>
  </div>

  <div class="card-box card-box--glow">
    <div class="card-head">
      <div><h2>Traffic report</h2><p class="box-sub" style="margin:6px 0 0">Switch the period — numbers, chart and pages update together. Times are UTC.</p></div>
      <button class="icon-btn" data-views-refresh>↻ Refresh</button>
    </div>
    <div class="period-bar">${VIEW_PERIODS.map(([d, text]) => `<button class="period-pill${d === viewsPeriod ? " active" : ""}" data-views-period="${d}">${text}</button>`).join("")}</div>
    <div id="viewsBody" class="views-body">${viewsSkeleton()}</div>
  </div>`;
}

function viewsSkeleton() {
  return '<div class="views-skeleton"><span></span><span></span><span></span><span></span></div>';
}

function viewsError(msg) {
  return `<div class="notice notice--warn"><strong>Page views are not connected yet.</strong><br>${esc(msg)}<br>Run <code>supabase/analytics.sql</code> once in the Supabase SQL editor and reload this page.</div>`;
}

/* ISO code → country name, in the reader's own language where the browser
   supports it ("LK" → "Sri Lanka"). Falls back to the code. */
let countryNames = null;
function countryLabel(code) {
  const cc = String(code || "").toUpperCase();
  if (!cc || cc === "??") return "Unknown";
  try {
    if (!countryNames && window.Intl && typeof Intl.DisplayNames === "function") {
      countryNames = new Intl.DisplayNames([document.documentElement.lang || "en"], { type: "region" });
    }
    return (countryNames && countryNames.of(cc)) || cc;
  } catch (e) {
    return cc;
  }
}

function prettyPath(path) {
  const p = String(path || "/");
  if (p === "/" || p === "/index.html") return "Home page";
  return p.replace(/^\//, "").replace(/\.html$/, "").replace(/[-_]/g, " ").replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function chartMarkup(rows) {
  const max = rows.reduce((m, r) => Math.max(m, Number(r.views) || 0), 0) || 1;
  const step = Math.max(1, Math.ceil(rows.length / 10));
  return `<div class="chart">${rows.map((r, i) => `
    <div class="chart__col" title="${esc(r.label)} · ${viewsNumber(r.views)} views">
      <div class="chart__plot"><div class="chart__bar" style="height:${Math.max(3, Math.round((Number(r.views) || 0) / max * 148))}px"></div></div>
      <span class="chart__label">${i % step === 0 ? esc(r.short) : ""}</span>
    </div>`).join("")}</div>`;
}

function dayRows(byDay) {
  return (byDay || []).map((d) => ({ label: d.day, short: String(d.day || "").slice(5), views: d.views }));
}

function hourRows(byHour) {
  const map = {};
  (byHour || []).forEach((h) => { map[Number(h.hour)] = Number(h.views) || 0; });
  return Array.from({ length: 24 }, (_, h) => ({
    label: String(h).padStart(2, "0") + ":00",
    short: h % 3 === 0 ? String(h).padStart(2, "0") : "",
    views: map[h] || 0
  }));
}

function rankMarkup(items, empty) {
  if (!items.length) return `<p class="views-empty">${esc(empty)}</p>`;
  const max = items.reduce((m, it) => Math.max(m, Number(it.views) || 0), 0) || 1;
  return `<ul class="views-list">${items.map((it, i) => `
    <li>
      <span class="rank rank--${(i % 4) + 1}">${i + 1}</span>
      <span class="views-list__name" title="${esc(it.name)}">${esc(it.name)}</span>
      <span class="views-list__bar"><i style="width:${Math.max(4, Math.round((Number(it.views) || 0) / max * 100))}%"></i></span>
      <b>${viewsNumber(it.views)}</b>
    </li>`).join("")}</ul>`;
}

function deviceMarkup(list) {
  if (!list.length) return '<p class="views-empty">No device data for this period.</p>';
  const sum = list.reduce((n, d) => n + (Number(d.views) || 0), 0) || 1;
  return `<div class="device-bar">${list.map((d, i) =>
    `<span class="device-bar__seg device-bar__seg--${(i % 3) + 1}" style="width:${((Number(d.views) || 0) / sum * 100).toFixed(1)}%" title="${esc(d.device)} · ${viewsNumber(d.views)}"></span>`).join("")}</div>
  <div class="device-legend">${list.map((d, i) =>
    `<span><i class="device-dot device-dot--${(i % 3) + 1}"></i>${esc(d.device)} <b>${viewsNumber(d.views)}</b> · ${Math.round((Number(d.views) || 0) / sum * 100)}%</span>`).join("")}</div>`;
}

function viewsMarkup(d, period) {
  const total = Number(d.total || 0);
  const label = (VIEW_PERIODS.find((p) => p[0] === period) || [0, "All time"])[1];
  const rows = period <= 1 ? hourRows(d.byHour) : dayRows(d.byDay);
  const peak = rows.reduce((m, r) => Math.max(m, Number(r.views) || 0), 0);
  return `
  <div class="views-grid">
    <div class="v-card v-card--1"><span class="k">Unique visitors in period</span><b>${viewsNumber(total)}</b><span class="s">${esc(label)}</span></div>
    <div class="v-card v-card--2"><span class="k">Today</span><b>${viewsNumber(d.today)}</b><span class="s">Since midnight UTC</span></div>
    <div class="v-card v-card--3"><span class="k">Last 7 days</span><b>${viewsNumber(d.last7)}</b><span class="s">Rolling week</span></div>
    <div class="v-card v-card--4"><span class="k">All time</span><b>${viewsNumber(d.allTime)}</b><span class="s">${d.firstSeen ? "Since " + new Date(d.firstSeen).toLocaleDateString() : "No visits yet"}</span></div>
  </div>

  <div class="views-panel">
    <div class="views-panel__head"><h3>${period <= 1 ? "Hour by hour" : "Day by day"}</h3>    <span class="pill-note">${total ? "Peak " + viewsNumber(peak) + " visitors" : "Nothing in this period"}</span></div>
    ${total ? chartMarkup(rows) : '<p class="views-empty">No visits in this period yet. Open the live site in another tab and press Refresh.</p>'}
  </div>

  <div class="views-split">
    <div class="views-panel">
      <div class="views-panel__head"><h3>Most read pages</h3></div>
      ${rankMarkup((d.byPath || []).map((p) => ({ name: prettyPath(p.path), views: p.views })), "No page views in this period.")}
    </div>
    <div class="views-panel">
      <div class="views-panel__head"><h3>Where readers come from</h3></div>
      ${rankMarkup((d.byReferrer || []).map((r) => ({ name: r.source === "direct" ? "Direct & bookmarks" : r.source, views: r.views })), "No referrers in this period.")}
    </div>
  </div>

  <div class="views-panel">
    <div class="views-panel__head"><h3>Devices</h3><span class="pill-note">Mobile vs desktop</span></div>
    ${deviceMarkup(d.byDevice || [])}
  </div>

  <div class="views-panel">
    <div class="views-panel__head"><h3>Viewer countries</h3><span class="pill-note">${d.countryCount ? viewsNumber(d.countryCount) + (Number(d.countryCount) === 1 ? " country" : " countries") : "No country data yet"}</span></div>
    ${rankMarkup((d.byCountry || []).map((x) => ({ name: countryLabel(x.country), views: x.views })), "No country data in this period. Countries fill in for visits recorded after you re-run supabase/analytics.sql.")}
  </div>`;
}

async function loadTraffic(days, force) {
  const period = days == null ? viewsPeriod : Number(days);
  const host = document.getElementById("viewsBody");
  if (!window.TW_STORE || typeof TW_STORE.pageReport !== "function") {
    if (host) host.innerHTML = viewsError("Supabase is not configured yet.");
    return;
  }
  if (host && !viewsCache[period]) host.innerHTML = viewsSkeleton();
  try {
    if (force) delete viewsCache[period];
    if (!viewsCache[period]) viewsCache[period] = await TW_STORE.pageReport(period);
    const d = viewsCache[period] || {};
    const today = document.getElementById("viewTodayValue");
    if (today) today.textContent = viewsNumber(d.today);
    [['chipToday', d.today], ['chipWeek', d.last7], ['chipMonth', d.last30], ['chipAll', d.allTime]].forEach(([id, v]) => {
      const el = document.getElementById(id);
      if (el) el.textContent = viewsNumber(v);
    });
    const label = document.getElementById("viewsPeriodLabel");
    if (label) label.textContent = (VIEW_PERIODS.find((p) => p[0] === period) || [0, "All time"])[1];
    if (host) host.innerHTML = viewsMarkup(d, period);
  } catch (err) {
    if (host) host.innerHTML = viewsError(err && err.message ? err.message : "unknown error");
  }
}

/* ---------------- recipes ---------------- */
function recipesView(c) {
  const list = c.recipes || [];
  const item = editing.recipes && editing.recipes !== "new" ? list.find((r) => r.id === editing.recipes) : null;
  const isOpen = editing.recipes !== null;
  const r = item || {
    title: "", category: "Dinner", time: "20 min", serves: "2", difficulty: "Easy",
    image: IMAGES[1], excerpt: "", ingredients: [], steps: [], tip: "", productId: ""
  };

  return `
  ${isOpen ? `
  <div class="card-box">
    <div class="card-head">
      <div><h2>${item ? "Edit recipe" : "New recipe"}</h2><p class="box-sub" style="margin:6px 0 0">${item ? esc(item.title) : "Everything saves straight to the live site."}</p></div>
      <button class="icon-btn" data-action="cancel-recipe">Close</button>
    </div>
    <form data-form="recipe">
      <input type="hidden" id="recipeId" value="${esc(r.id || "")}">
      <div class="form-grid">
        <div class="form-section">The basics</div>
        <div class="field full"><label for="recipeTitle">Recipe title</label><input id="recipeTitle" value="${esc(r.title)}" placeholder="Creamy lemon chicken orzo" required></div>
        <div class="field"><label for="recipeCat">Category</label><input id="recipeCat" value="${esc(r.category)}" list="catList" placeholder="Dinner">
          <datalist id="catList">${[...new Set(list.map((x) => x.category))].filter(Boolean).map((x) => `<option value="${esc(x)}">`).join("")}</datalist>
        </div>
        <div class="field"><label for="recipeTime">Total time</label><input id="recipeTime" value="${esc(r.time)}" placeholder="25 min"></div>
        <div class="field"><label for="recipeServes">Servings</label><input id="recipeServes" value="${esc(r.serves)}" placeholder="4"></div>
        <div class="field"><label for="recipeDiff">Difficulty</label>
          <select id="recipeDiff">${["Beginner", "Easy", "Medium", "Advanced"].map((d) => `<option ${d === r.difficulty ? "selected" : ""}>${d}</option>`).join("")}</select>
        </div>
        <div class="field full"><label for="recipeExcerpt">Short description</label><textarea id="recipeExcerpt" placeholder="One or two lines that make someone want to cook it.">${esc(r.excerpt)}</textarea></div>

        <div class="form-section">Photography</div>
        ${imageField("recipeImage", r.image, "Recipe photo", "Portrait (4:5) looks best in the grid. Upload from your computer or paste a Google Drive link.")}

        <div class="form-section">Recipe</div>
        <div class="field full"><label for="recipeIngredients">Ingredients — one per line</label><textarea id="recipeIngredients" rows="7">${esc((r.ingredients || []).join("\n"))}</textarea></div>
        <div class="field full"><label for="recipeSteps">Method — one step per line, format: Step title :: what to do</label>
          <textarea id="recipeSteps" rows="9">${esc((r.steps || []).map((s) => s.title + " :: " + s.text).join("\n"))}</textarea>
          <span class="hint">Example: Sear the chicken :: Heat the oil and cook skin-side down for 6 minutes.</span>
        </div>
        <div class="field full"><label for="recipeTip">Chef's note / tip</label><textarea id="recipeTip" rows="3">${esc(r.tip)}</textarea></div>

        <div class="form-section">Publishing</div>
        <div class="field">
          <label for="recipePublishAt">Publish at <span class="hint">optional</span></label>
          <input type="datetime-local" id="recipePublishAt" value="${esc(localDateTime(r.publishAt))}">
          <span class="hint">Leave it empty to publish now. With a date and time the recipe stays hidden from the site until that minute, then appears on its own — you do not need to be online.</span>
        </div>
        <div class="field">
          <label>Status</label>
          <span class="hint" style="margin-top:8px">${esc(publishStatusText(r))}</span>
        </div>

        <div class="form-section">Monetisation</div>
        <div class="field full"><label for="recipeProduct">Product to recommend on this recipe</label>
          <select id="recipeProduct">
            <option value="">— none —</option>
            ${(c.products || []).map((p) => `<option value="${esc(p.id)}" ${p.id === r.productId ? "selected" : ""}>${esc(p.title)} (${esc(p.brand)})</option>`).join("")}
          </select>
          <span class="hint">Shown as an “Our pick” card under the method, plus a sticky buy bar on mobile.</span>
        </div>
      </div>
      <div class="form-actions">
        <button class="btn btn--primary" type="submit">${item ? "Save changes" : "Publish recipe"}</button>
        <button class="btn btn--ghost" type="button" data-action="cancel-recipe">Cancel</button>
      </div>
    </form>
  </div>` : `
  <div class="card-box">
    <div class="card-head">
      <div><h2>${list.length} published recipe${list.length === 1 ? "" : "s"}</h2><p class="box-sub" style="margin:6px 0 0">Order here is the order readers see on the home page.</p></div>
      <button class="btn btn--primary btn--sm" data-action="new-recipe">+ New recipe</button>
    </div>
    <div class="admin-toolbar">
      <label class="admin-search">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
        <input type="search" id="listSearch" placeholder="Search recipes…" aria-label="Search recipes" value="${esc(filters.recipes)}">
      </label>
    </div>
    <div class="admin-list" id="adminList">
      ${list.length ? list.map((x, i) => `
        <div class="admin-row" data-search="${esc([x.title, x.category, x.excerpt].join(" ").toLowerCase())}">
          <img src="${esc(x.image)}" alt="">
          <div class="admin-row__main"><strong>${esc(x.title)}</strong><span>${esc(x.category)} · ${esc(x.time)} · ${esc(x.serves)} servings${x.productId ? " · product linked" : ""}</span></div>
          <div class="admin-row__actions">
            <button class="icon-btn icon-btn--move" data-move-recipe="${esc(x.id)}" data-dir="-1" ${i === 0 ? "disabled" : ""} aria-label="Move up">↑</button>
            <button class="icon-btn icon-btn--move" data-move-recipe="${esc(x.id)}" data-dir="1" ${i === list.length - 1 ? "disabled" : ""} aria-label="Move down">↓</button>
            ${isScheduled(x) ? `<span class="sched-tag">scheduled ${esc(new Date(x.publishAt).toLocaleString())}</span>` : ""}
            <button class="icon-btn" data-dup-recipe="${esc(x.id)}">Duplicate</button>
            <button class="icon-btn" data-edit-recipe="${esc(x.id)}">Edit</button>
            <button class="icon-btn icon-btn--danger" data-del-recipe="${esc(x.id)}">Delete</button>
          </div>
        </div>`).join("") : '<div class="empty-state"><strong>No recipes yet</strong>Add your first recipe — it appears on the site immediately.</div>'}
    </div>
  </div>`}`;
}

/* ---------------- articles ---------------- */
function articlesView(c) {
  const list = c.articles || [];
  const item = editing.articles && editing.articles !== "new" ? list.find((a) => a.id === editing.articles) : null;
  const isOpen = editing.articles !== null;
  const a = item || {
    title: "", category: "Kitchen Tips", readTime: "5 min read",
    date: new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }),
    image: IMAGES[0], excerpt: "", body: []
  };

  return `
  ${isOpen ? `
  <div class="card-box">
    <div class="card-head">
      <div><h2>${item ? "Edit post" : "New journal post"}</h2><p class="box-sub" style="margin:6px 0 0">${item ? esc(item.title) : "Markdown-lite headings, bullets and quotes are supported."}</p></div>
      <button class="icon-btn" data-action="cancel-article">Close</button>
    </div>
    <form data-form="article">
      <input type="hidden" id="articleId" value="${esc(a.id || "")}">
      <div class="form-grid">
        <div class="field full"><label for="articleTitle">Headline</label><input id="articleTitle" value="${esc(a.title)}" required></div>
        <div class="field"><label for="articleCat">Category</label><input id="articleCat" value="${esc(a.category)}"></div>
        <div class="field"><label for="articleRead">Read time</label><input id="articleRead" value="${esc(a.readTime)}" placeholder="6 min read"></div>
        <div class="field"><label for="articleDate">Date label</label><input id="articleDate" value="${esc(a.date)}"></div>
        <div class="field"><label for="articleExcerpt">Short summary</label><input id="articleExcerpt" value="${esc(a.excerpt)}"></div>
        ${imageField("articleImage", a.image, "Cover photo", "Landscape (16:9) works best.")}
        <div class="field full"><label for="articleBody">Body</label>
          <textarea id="articleBody" rows="18">${esc((a.body || []).join("\n\n"))}</textarea>
          <span class="hint">Blank line between blocks. Use <code>## Heading</code>, <code>- bullet</code>, <code>1. number</code> and <code>&gt; quote</code>.</span>
        </div>
      </div>
      <div class="form-actions">
        <button class="btn btn--primary" type="submit">${item ? "Save changes" : "Publish post"}</button>
        <button class="btn btn--ghost" type="button" data-action="cancel-article">Cancel</button>
      </div>
    </form>
  </div>` : `
  <div class="card-box">
    <div class="card-head">
      <div><h2>${list.length} journal post${list.length === 1 ? "" : "s"}</h2><p class="box-sub" style="margin:6px 0 0">Long-form content that brings search and Pinterest traffic.</p></div>
      <button class="btn btn--primary btn--sm" data-action="new-article">+ New post</button>
    </div>
    <div class="admin-toolbar">
      <label class="admin-search">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
        <input type="search" id="listSearch" placeholder="Search posts…" aria-label="Search posts" value="${esc(filters.articles)}">
      </label>
    </div>
    <div class="admin-list" id="adminList">
      ${list.length ? list.map((x) => `
        <div class="admin-row" data-search="${esc([x.title, x.category, x.excerpt].join(" ").toLowerCase())}">
          <img src="${esc(x.image)}" alt="">
          <div class="admin-row__main"><strong>${esc(x.title)}</strong><span>${esc(x.category)} · ${esc(x.date || "")} · ${esc(x.readTime || "")}</span></div>
          <div class="admin-row__actions">
            <button class="icon-btn" data-dup-article="${esc(x.id)}">Duplicate</button>
            <button class="icon-btn" data-edit-article="${esc(x.id)}">Edit</button>
            <button class="icon-btn icon-btn--danger" data-del-article="${esc(x.id)}">Delete</button>
          </div>
        </div>`).join("") : '<div class="empty-state"><strong>No posts yet</strong>Write a guide — headings and bullets are supported.</div>'}
    </div>
  </div>`}`;
}

/* ---------------- products ---------------- */
function productsView(c) {
  const list = c.products || [];
  const item = editing.products && editing.products !== "new" ? list.find((p) => p.id === editing.products) : null;
  const isOpen = editing.products !== null;
  const p = item || {
    title: "", brand: "Digistore24", category: "Digital Guide", price: "", was: "", badge: "",
    image: IMAGES[9], blurb: "", bullets: [], url: "", rating: "4.9", reviews: "", cta: "", note: ""
  };

  return `
  ${isOpen ? `
  <div class="card-box">
    <div class="card-head">
      <div><h2>${item ? "Edit product" : "New product"}</h2><p class="box-sub" style="margin:6px 0 0">${item ? esc(item.title) : "Digital guide or kitchen gear."}</p></div>
      <button class="icon-btn" data-action="cancel-product">Close</button>
    </div>
    <form data-form="product">
      <input type="hidden" id="productId" value="${esc(p.id || "")}">
      <div class="form-grid">
        <div class="form-section">The offer</div>
        <div class="field full"><label for="productTitle">Product name</label><input id="productTitle" value="${esc(p.title)}" required></div>
        <div class="field"><label for="productBrand">Store</label>
          <input id="productBrand" value="${esc(p.brand)}" list="brandList" placeholder="Digistore24 / AliExpress / Amazon">
          <datalist id="brandList">${[...new Set(list.map((x) => x.brand))].filter(Boolean).map((b) => `<option value="${esc(b)}">`).join("")}</datalist>
        </div>
        <div class="field"><label for="productCat">Category label</label><input id="productCat" value="${esc(p.category)}" placeholder="Digital Meal Plan / Kitchen Gear"></div>
        <div class="field"><label for="productPrice">Price</label><input id="productPrice" value="${esc(p.price)}" placeholder="$17"></div>
        <div class="field"><label for="productWas">Compare-at price</label><input id="productWas" value="${esc(p.was)}" placeholder="$39"></div>
        <div class="field"><label for="productBadge">Badge</label><input id="productBadge" value="${esc(p.badge)}" placeholder="Best seller"></div>
        <div class="field"><label for="productRating">Star rating</label><input id="productRating" value="${esc(p.rating || "")}" placeholder="4.9"></div>
        <div class="field"><label for="productReviews">Review count</label><input id="productReviews" value="${esc(p.reviews || "")}" placeholder="2,400"></div>
        <div class="field full"><label for="productUrl">Affiliate link</label><input id="productUrl" value="${esc(p.url)}" placeholder="https://…" required></div>
        <div class="field full"><label for="productBlurb">Short pitch</label><textarea id="productBlurb" rows="3">${esc(p.blurb)}</textarea></div>
        <div class="field full"><label for="productBullets">Highlights — one per line (first three show on the card)</label><textarea id="productBullets" rows="4">${esc((p.bullets || []).join("\n"))}</textarea></div>

        <div class="form-section">Button &amp; photography</div>
        <div class="field"><label for="productCta">Button label</label><input id="productCta" value="${esc(p.cta || "")}" placeholder="Get instant access"></div>
        <div class="field"><label for="productNote">Small print under the button</label><input id="productNote" value="${esc(p.note || "")}" placeholder="Free returns · 30-day guarantee"></div>
        ${imageField("productImage", p.image, "Product photo", "Square (1:1) works best.")}
      </div>
      <div class="form-actions">
        <button class="btn btn--primary" type="submit">${item ? "Save changes" : "Add product"}</button>
        <button class="btn btn--ghost" type="button" data-action="cancel-product">Cancel</button>
      </div>
    </form>
  </div>` : `
  <div class="card-box">
    <div class="card-head">
      <div><h2>${list.length} product${list.length === 1 ? "" : "s"}</h2><p class="box-sub" style="margin:6px 0 0">The first three appear on the home page. Order matters.</p></div>
      <button class="btn btn--primary btn--sm" data-action="new-product">+ New product</button>
    </div>
    <div class="admin-toolbar">
      <label class="admin-search">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
        <input type="search" id="listSearch" placeholder="Search products…" aria-label="Search products" value="${esc(filters.products)}">
      </label>
    </div>
    <div class="admin-list" id="adminList">
      ${list.length ? list.map((x, i) => `
        <div class="admin-row" data-search="${esc([x.title, x.brand, x.category, x.blurb].join(" ").toLowerCase())}">
          <img src="${esc(x.image)}" alt="">
          <div class="admin-row__main"><strong>${esc(x.title)}</strong><span>${esc(x.brand)} · ${esc(x.category)} · ${esc(x.price)}${(c.site || {}).featuredProductId === x.id ? " · featured" : ""}</span></div>
          <div class="admin-row__actions">
            <button class="icon-btn icon-btn--move" data-move-product="${esc(x.id)}" data-dir="-1" ${i === 0 ? "disabled" : ""} aria-label="Move up">↑</button>
            <button class="icon-btn icon-btn--move" data-move-product="${esc(x.id)}" data-dir="1" ${i === list.length - 1 ? "disabled" : ""} aria-label="Move down">↓</button>
            <button class="icon-btn" data-dup-product="${esc(x.id)}">Duplicate</button>
            <button class="icon-btn" data-edit-product="${esc(x.id)}">Edit</button>
            <button class="icon-btn icon-btn--danger" data-del-product="${esc(x.id)}">Delete</button>
          </div>
        </div>`).join("") : '<div class="empty-state"><strong>No products yet</strong>Add an affiliate offer — it appears on the shop page immediately.</div>'}
    </div>
  </div>`}`;
}

/* ---------------- settings ---------------- */
function bundleSelect(id, ids, index, products) {
  const chosen = (ids || [])[index] || "";
  return `<select id="${id}">
    <option value="">— next product in the list —</option>
    ${products.map((p) => `<option value="${esc(p.id)}" ${p.id === chosen ? "selected" : ""}>${esc(p.title)} (${esc(p.price)})</option>`).join("")}
  </select>`;
}

function settingsView(c) {
  const s = c.site || {};
  const products = c.products || [];
  return `
  <div class="card-box">
    <h2>Brand &amp; contact</h2>
    <p class="box-sub">Used across the header, footer and page titles.</p>
    <form data-form="settings">
      <div class="form-grid">
        <div class="field"><label for="setBrand">Brand name</label><input id="setBrand" value="${esc(s.brand)}"></div>
        <div class="field"><label for="setTagline">Tagline</label><input id="setTagline" value="${esc(s.tagline)}"></div>
        <div class="field"><label for="setEmail">Contact email</label><input id="setEmail" value="${esc(s.email)}"></div>
        <div class="field"><label for="setInstagram">Instagram URL</label><input id="setInstagram" value="${esc(s.instagram)}"></div>
        <div class="field full"><label for="setPinterest">Pinterest URL</label><input id="setPinterest" value="${esc(s.pinterest)}"></div>

        <div class="form-section">Home page hero</div>
        <div class="field"><label for="setKicker">Small kicker</label><input id="setKicker" value="${esc(s.heroKicker)}"></div>
        <div class="field"><label for="setRating">Review score</label><input id="setRating" value="${esc(s.ratingScore)}" placeholder="4.9"></div>
        <div class="field full"><label for="setHeroTitle">Headline</label><input id="setHeroTitle" value="${esc(s.heroTitle)}"></div>
        <div class="field full"><label for="setHeroText">Intro paragraph</label><textarea id="setHeroText" rows="3">${esc(s.heroText)}</textarea></div>
        <div class="field"><label for="setRatingCount">Review count</label><input id="setRatingCount" value="${esc(s.ratingCount)}" placeholder="2,400+"></div>
        <div class="field"><label for="setHeroImage">Hero image path</label><input id="setHeroImage" value="${esc(s.heroImage || "")}" placeholder="assets/img/hero.jpg"></div>
        <div class="field"><label for="setStat1">Stat 1 value</label><input id="setStat1" value="${esc(s.heroStat1)}"></div>
        <div class="field"><label for="setStat1L">Stat 1 label</label><input id="setStat1L" value="${esc(s.heroStat1Label)}"></div>
        <div class="field"><label for="setStat2">Stat 2 value</label><input id="setStat2" value="${esc(s.heroStat2)}"></div>
        <div class="field"><label for="setStat2L">Stat 2 label</label><input id="setStat2L" value="${esc(s.heroStat2Label)}"></div>
        <div class="field"><label for="setStat3">Stat 3 value</label><input id="setStat3" value="${esc(s.heroStat3)}"></div>
        <div class="field"><label for="setStat3L">Stat 3 label</label><input id="setStat3L" value="${esc(s.heroStat3Label)}"></div>

        <div class="form-section">Featured offer</div>
        <div class="field full"><label for="setFeatured">Offer featured on the home page</label>
          <select id="setFeatured">
            <option value="">— first product in the list —</option>
            ${products.map((p) => `<option value="${esc(p.id)}" ${p.id === s.featuredProductId ? "selected" : ""}>${esc(p.title)} (${esc(p.price)})</option>`).join("")}
          </select>
          <span class="hint">Shown as the large offer band on the home page and at the end of journal posts.</span>
        </div>

        <div class="form-section">Better together bundle</div>
        <div class="field"><label for="setBundle1">Bundle pick 1</label>
          ${bundleSelect("setBundle1", s.bundleIds, 0, products)}
        </div>
        <div class="field"><label for="setBundle2">Bundle pick 2</label>
          ${bundleSelect("setBundle2", s.bundleIds, 1, products)}
        </div>
        <div class="field"><label for="setBundle3">Bundle pick 3</label>
          ${bundleSelect("setBundle3", s.bundleIds, 2, products)}
        </div>
        <div class="field full"><span class="hint" style="margin-top:2px">The three products listed under the main pick at the end of every recipe. Leave one empty and the next product in your list fills that slot; the main pick itself is never repeated.</span></div>
      </div>
      <div class="form-actions"><button class="btn btn--primary" type="submit">Save settings</button></div>
    </form>
  </div>`;
}

/* ---------------- backup ---------------- */
function backupView(c) {
  const sizeKb = Math.max(1, Math.round(JSON.stringify(c).length / 1024));
  return `
  <div class="card-box">
    <h2>Where your content lives</h2>
    <p class="box-sub">Every save writes the whole document to Supabase. There is no publish step and no redeploy.</p>
    <div class="notice">Visitors read the <code>site_content</code> row. Only your signed-in admin account can write to it — row-level security enforces that in the database, not in this page.</div>
    <div class="kv" style="margin-top:14px">
      <div><div class="k">Recipes</div><div class="v">${(c.recipes || []).length}</div></div>
      <div><div class="k">Journal posts</div><div class="v">${(c.articles || []).length}</div></div>
      <div><div class="k">Products</div><div class="v">${(c.products || []).length}</div></div>
      <div><div class="k">Document size</div><div class="v">${sizeKb} KB</div></div>
    </div>
    <div class="form-actions">
      <a class="btn btn--ghost" href="index.html" target="_blank" rel="noopener">Open the live site</a>
    </div>
  </div>

  <div class="card-box">
    <h2>Backup &amp; import</h2>
    <p class="box-sub">A backup downloads one JSON file with everything. Keep it somewhere safe before big changes — the database keeps no history.</p>
    <div class="form-actions">
      <button class="btn btn--primary" data-action="export">Download backup</button>
      <label class="btn btn--ghost" style="cursor:pointer">Import backup<input type="file" id="importFile" accept="application/json" hidden></label>
    </div>
    <div class="form-actions" style="margin-top:12px">
      <button class="btn btn--ghost" data-action="reset" style="border-color:#e3b7a6;color:#9a4426">Reset to starter content</button>
    </div>
  </div>

  <div class="card-box">
    <h2>Good to know</h2>
    <ul class="ticks" style="gap:9px">
      <li>Photos uploaded from your computer go to the <code>site-images</code> bucket. Run <code>supabase/storage.sql</code> once to enable it; until then they are stored inside the document instead.</li>
      <li>Google Drive links are converted automatically — the file must be shared “anyone with the link”.</li>
      <li>The Free Supabase plan pauses a project after a week without traffic. Visit the site occasionally.</li>
      <li>Only your admin account can save. The service_role key and database password are never used by this site.</li>
    </ul>
  </div>`;
}

/* ---------------- events ---------------- */
function bind() {
  const host = document.getElementById("adminBody");
  if (!host) return;

  /* traffic period switcher */
  host.querySelectorAll("[data-views-period]").forEach((btn) => {
    btn.addEventListener("click", () => {
      viewsPeriod = Number(btn.dataset.viewsPeriod);
      host.querySelectorAll("[data-views-period]").forEach((b) => b.classList.toggle("active", b === btn));
      loadTraffic(viewsPeriod, true);
    });
  });
  const viewsRefresh = host.querySelector("[data-views-refresh]");
  if (viewsRefresh) viewsRefresh.addEventListener("click", () => loadTraffic(currentTab === "traffic" ? viewsPeriod : 30, true));

  /* search filter (keeps input focus) */
  const search = document.getElementById("listSearch");
  if (search) {
    if (currentTab === "recipes") filters.recipes = search.value;
    if (currentTab === "articles") filters.articles = search.value;
    if (currentTab === "products") filters.products = search.value;
    const apply = () => {
      const q = search.value.toLowerCase().trim();
      host.querySelectorAll("#adminList .admin-row").forEach((row) => {
        row.hidden = !!q && !(row.dataset.search || "").includes(q);
      });
    };
    search.addEventListener("input", apply);
    apply();
  }

  /* image pickers */
  host.querySelectorAll("[data-upload]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const input = host.querySelector('[data-file="' + btn.dataset.upload + '"]');
      if (input) input.click();
    });
  });
  host.querySelectorAll("[data-file]").forEach((input) => {
    input.addEventListener("change", (e) => {
      const file = e.target.files && e.target.files[0];
      handleImageFile(input.dataset.file, file);
    });
  });
  host.querySelectorAll("[data-image-for]").forEach((sel) => {
    sel.addEventListener("change", () => {
      if (!sel.value) return;
      setPickerImage(sel.dataset.imageFor, sel.value, "Using a built-in photo.", "ok");
    });
  });
  host.querySelectorAll("[data-picker]").forEach((picker) => {
    const id = picker.dataset.picker;
    const input = document.getElementById(id);
    const drop = picker.querySelector("[data-drop]");
    if (input) {
      input.addEventListener("change", () => {
        const v = input.value.trim();
        setPickerImage(id, v, v ? TW_MEDIA.shortLabel(v) : "No photo — the built-in default will be used.", v ? "ok" : "");
      });
    }
    if (drop) {
      ["dragenter", "dragover"].forEach((ev) => drop.addEventListener(ev, (e) => {
        e.preventDefault(); picker.classList.add("picker--drop");
      }));
      ["dragleave", "drop"].forEach((ev) => drop.addEventListener(ev, (e) => {
        e.preventDefault(); picker.classList.remove("picker--drop");
      }));
      drop.addEventListener("drop", (e) => {
        const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (file) handleImageFile(id, file);
      });
    }
  });

  /* generic actions */
  host.querySelectorAll("[data-action]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const a = btn.dataset.action;
      if (a === "new-recipe") { editing.recipes = "new"; render(); }
      if (a === "new-article") { editing.articles = "new"; render(); }
      if (a === "new-product") { editing.products = "new"; render(); }
      if (a === "cancel-recipe") { editing.recipes = null; render(); }
      if (a === "cancel-article") { editing.articles = null; render(); }
      if (a === "cancel-product") { editing.products = null; render(); }
      if (a === "export") exportData();
      if (a === "reset") resetData();
    });
  });

  /* dashboard shortcuts */
  host.querySelectorAll("[data-quick]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const q = btn.dataset.quick;
      currentTab = q === "recipe" ? "recipes" : q === "article" ? "articles" : q === "product" ? "products" : q;
      if (q === "recipe") editing.recipes = "new";
      if (q === "article") editing.articles = "new";
      if (q === "product") editing.products = "new";
      if (q === "backup") { currentTab = "backup"; }
      syncNav();
      render();
    });
  });

  host.querySelectorAll("[data-edit-recipe]").forEach((b) => b.addEventListener("click", () => openEditor("recipes", b.dataset.editRecipe)));
  host.querySelectorAll("[data-edit-article]").forEach((b) => b.addEventListener("click", () => openEditor("articles", b.dataset.editArticle)));
  host.querySelectorAll("[data-edit-product]").forEach((b) => b.addEventListener("click", () => openEditor("products", b.dataset.editProduct)));

  host.querySelectorAll("[data-del-recipe]").forEach((b) => b.addEventListener("click", () => deleteItem("recipes", b.dataset.delRecipe)));
  host.querySelectorAll("[data-del-article]").forEach((b) => b.addEventListener("click", () => deleteItem("articles", b.dataset.delArticle)));
  host.querySelectorAll("[data-del-product]").forEach((b) => b.addEventListener("click", () => deleteItem("products", b.dataset.delProduct)));

  host.querySelectorAll("[data-dup-recipe]").forEach((b) => b.addEventListener("click", () => duplicateItem("recipes", b.dataset.dupRecipe)));
  host.querySelectorAll("[data-dup-article]").forEach((b) => b.addEventListener("click", () => duplicateItem("articles", b.dataset.dupArticle)));
  host.querySelectorAll("[data-dup-product]").forEach((b) => b.addEventListener("click", () => duplicateItem("products", b.dataset.dupProduct)));

  host.querySelectorAll("[data-move-recipe]").forEach((b) => b.addEventListener("click", () => moveItem("recipes", b.dataset.moveRecipe, Number(b.dataset.dir))));
  host.querySelectorAll("[data-move-product]").forEach((b) => b.addEventListener("click", () => moveItem("products", b.dataset.moveProduct, Number(b.dataset.dir))));

  const importFile = document.getElementById("importFile");
  if (importFile) importFile.addEventListener("change", importData);

  host.querySelectorAll("form[data-form]").forEach((form) => {
    form.addEventListener("input", () => { dirty = true; setSaveState("dirty", "Unsaved changes"); });
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const type = form.dataset.form;
      if (type === "recipe") saveRecipe();
      if (type === "article") saveArticle();
      if (type === "product") saveProduct();
      if (type === "settings") saveSettings();
    });
  });
}

function syncNav() {
  document.querySelectorAll("#adminNav button").forEach((b) => b.classList.toggle("active", b.dataset.tab === currentTab));
}

function openEditor(kind, id) {
  editing[kind] = id;
  currentTab = kind;
  syncNav();
  render();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

/* ---------------- saving ---------------- */

/* A published recipe or product also lands on every reader's account page.
   The database does the fan-out through notify_readers() (see accounts.sql). */
function notifyReadersNew(item) {
  if (!window.TW_STORE || typeof TW_STORE.notifyReaders !== "function") return;
  TW_STORE.notifyReaders(item).then((sent) => {
    if (sent) toast("Added to " + sent + (sent === 1 ? " reader's notifications." : " readers' notifications."));
  }).catch((err) => {
    toast("Saved, but the account notification failed: " + (err.message || "run supabase/accounts.sql"), true);
  });
}

function saveRecipe() {
  const c = adminContent();
  const id = val("recipeId");
  const steps = lines("recipeSteps").map((line) => {
    const parts = line.split(/\s*::\s*/);
    return parts.length > 1 ? { title: parts[0], text: parts.slice(1).join(" — ") } : { title: "Step", text: line };
  });
  const publishRaw = val("recipePublishAt");
  const publishAt = publishRaw ? new Date(publishRaw).toISOString() : "";
  const data = {
    id: id || uid("r"),
    slug: slugify(val("recipeTitle")),
    title: val("recipeTitle"),
    category: val("recipeCat") || "Dinner",
    time: val("recipeTime") || "20 min",
    serves: val("recipeServes") || "2",
    difficulty: val("recipeDiff") || "Easy",
    image: TW_MEDIA.resolveImageUrl(val("recipeImage")) || IMAGES[1],
    excerpt: val("recipeExcerpt"),
    ingredients: lines("recipeIngredients"),
    steps: steps,
    tip: val("recipeTip"),
    productId: val("recipeProduct"),
    publishAt: publishAt
  };
  if (!data.title) { toast("Give the recipe a title first.", true); return; }
  const list = c.recipes || (c.recipes = []);
  const idx = list.findIndex((r) => r.id === data.id);
  const previous = idx >= 0 ? list[idx] : null;
  /* Moving the date re-arms the announcement, so readers hear about it once at
     the new time instead of twice. */
  data.announcedAt = previous && previous.publishAt === publishAt ? (previous.announcedAt || "") : "";
  if (idx >= 0) list[idx] = Object.assign({}, list[idx], data);
  else list.push(data);
  const isNew = idx < 0;
  editing.recipes = null;
  persist().then((ok) => {
    render();
    if (!ok) return;
    if (isScheduled(data)) {
      toast("Saved. “" + data.title + "” goes live on " + new Date(publishAt).toLocaleString() + " — readers are told then, even if this tab is closed.");
      return;
    }
    if (!isNew) return;
    notifyReadersNew({
      kind: "recipe",
      title: data.title,
      body: data.excerpt || "",
      url: "recipe.html?slug=" + encodeURIComponent(data.slug),
      image: data.image || ""
    });
    if (confirm("“" + data.title + "” is live. Email every subscriber about the new recipe?")) {
      emailNewRecipe(data);
    }
  });
}

function saveArticle() {
  const c = adminContent();
  const id = val("articleId");
  const data = {
    id: id || uid("a"),
    slug: slugify(val("articleTitle")),
    title: val("articleTitle"),
    category: val("articleCat") || "Kitchen Tips",
    date: val("articleDate"),
    readTime: val("articleRead") || "5 min read",
    image: TW_MEDIA.resolveImageUrl(val("articleImage")) || IMAGES[0],
    excerpt: val("articleExcerpt"),
    body: val("articleBody").split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean)
  };
  if (!data.title) { toast("Give the post a headline first.", true); return; }
  const list = c.articles || (c.articles = []);
  const idx = list.findIndex((a) => a.id === data.id);
  if (idx >= 0) list[idx] = Object.assign({}, list[idx], data);
  else list.push(data);
  editing.articles = null;
  persist().then(render);
}

function saveProduct() {
  const c = adminContent();
  const id = val("productId");
  const data = {
    id: id || uid("p"),
    title: val("productTitle"),
    brand: val("productBrand") || "Digistore24",
    category: val("productCat") || "Kitchen Gear",
    price: val("productPrice"),
    was: val("productWas"),
    badge: val("productBadge"),
    rating: val("productRating"),
    reviews: val("productReviews"),
    image: TW_MEDIA.resolveImageUrl(val("productImage")) || IMAGES[9],
    blurb: val("productBlurb"),
    bullets: lines("productBullets"),
    url: val("productUrl"),
    cta: val("productCta"),
    note: val("productNote")
  };
  if (!data.title || !data.url) { toast("A product needs a name and an affiliate link.", true); return; }
  const list = c.products || (c.products = []);
  const idx = list.findIndex((p) => p.id === data.id);
  if (idx >= 0) list[idx] = Object.assign({}, list[idx], data);
  else list.push(data);
  const isNew = idx < 0;
  editing.products = null;
  persist().then((ok) => {
    render();
    if (!ok || !isNew) return;
    notifyReadersNew({
      kind: "product",
      title: data.title,
      body: data.blurb || data.price || "",
      url: "shop.html",
      image: data.image || ""
    });
  });
}

function saveSettings() {
  const c = adminContent();
  const previous = c.site || {};
  c.site = Object.assign({}, previous, {
    brand: val("setBrand") || "Tasty World",
    tagline: val("setTagline"),
    pinterest: val("setPinterest"),
    instagram: val("setInstagram"),
    email: val("setEmail"),
    heroKicker: val("setKicker"),
    heroTitle: val("setHeroTitle"),
    heroText: val("setHeroText"),
    heroImage: val("setHeroImage"),
    ratingScore: val("setRating"),
    ratingCount: val("setRatingCount"),
    featuredProductId: val("setFeatured"),
    bundleIds: [val("setBundle1"), val("setBundle2"), val("setBundle3")].filter(Boolean),
    heroStat1: val("setStat1"), heroStat1Label: val("setStat1L"),
    heroStat2: val("setStat2"), heroStat2Label: val("setStat2L"),
    heroStat3: val("setStat3"), heroStat3Label: val("setStat3L")
  });
  document.getElementById("adminBrand").textContent = c.site.brand;
  persist().then(render);
}

/* ---------------- list utilities ---------------- */
function deleteItem(kind, id) {
  const c = adminContent();
  if (!confirm("Delete this permanently? This cannot be undone.")) return;
  c[kind] = (c[kind] || []).filter((x) => x.id !== id);
  editing[kind] = null;
  if (kind === "products" && c.site && c.site.featuredProductId === id) c.site.featuredProductId = "";
  persist().then(render);
}

function duplicateItem(kind, id) {
  const c = adminContent();
  const list = c[kind] || [];
  const index = list.findIndex((x) => x.id === id);
  if (index < 0) return;
  const copy = twClone(list[index]);
  copy.id = uid(kind === "recipes" ? "r" : kind === "articles" ? "a" : "p");
  copy.title = copy.title + " (copy)";
  if (copy.slug) copy.slug = copy.slug + "-copy";
  list.splice(index + 1, 0, copy);
  persist().then(render);
}

function moveItem(kind, id, dir) {
  const c = adminContent();
  const list = c[kind] || [];
  const i = list.findIndex((x) => x.id === id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= list.length) return;
  const tmp = list[i];
  list[i] = list[j];
  list[j] = tmp;
  persist().then(render);
}

/* ---------------- import / export ---------------- */
function downloadJson(data, filename) {
  const blob = new Blob([JSON.stringify(data, null, 2) + "\n"], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  URL.revokeObjectURL(a.href);
}

function exportData() {
  downloadJson(adminContent(), "tastyworld-content.json");
  toast("Backup downloaded.");
}

function importData(e) {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);
      if (!data || !Array.isArray(data.recipes)) throw new Error("bad file");
      window.__twContent = data;
      dirty = true;
      persist().then(render);
    } catch (err) {
      toast("That file is not a Tasty World backup.", true);
    }
  };
  reader.readAsText(file);
}

function resetData() {
  if (!confirm("Reset everything to the starter recipes, articles and products? Your additions will be lost.")) return;
  window.__twContent = twFallback();
  dirty = true;
  persist().then(render);
}

/* ---------------- boot ---------------- */
document.addEventListener("DOMContentLoaded", initGate);

window.addEventListener("beforeunload", (e) => {
  if (!dirty) return;
  e.preventDefault();
  e.returnValue = "";
});
