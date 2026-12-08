/* ============================================================
   Tasty World — shared site engine
   Renders the header/footer and every public page from the content
   store (Supabase → content.json → built-in seed).
   ============================================================ */

const TW_KEY = "tw_content_v1";
const PUBLISHED_URL = "content.json";
const IMAGES = [
  "assets/img/hero.jpg",
  "assets/img/recipe-honey-garlic-chicken.jpg",
  "assets/img/recipe-tuscan-salmon.jpg",
  "assets/img/recipe-garlic-noodles.jpg",
  "assets/img/recipe-berry-smoothie.jpg",
  "assets/img/recipe-lemon-potatoes.jpg",
  "assets/img/article-meal-prep.jpg",
  "assets/img/product-air-fryer.jpg",
  "assets/img/product-cast-iron.jpg",
  "assets/img/product-ebook.jpg"
];

/* ---------------- content store ---------------- */
function twClone(obj) { return JSON.parse(JSON.stringify(obj)); }

function twFallback() {
  return twClone(window.TW_SEED || { site: {}, recipes: [], articles: [], products: [] });
}

async function twLoadPublished() {
  if (window.TW_STORE) {
    const doc = await window.TW_STORE.getContent();
    if (doc && Array.isArray(doc.recipes)) return doc;
  }
  try {
    const res = await fetch(PUBLISHED_URL + "?v=" + Date.now(), { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      if (data && Array.isArray(data.recipes)) return data;
    }
  } catch (e) {}
  return twFallback();
}

/* A recipe saved with a publishAt in the future is scheduled. It stays out of
   every public list and every "first recipe" fallback until that minute, then
   appears on its own — no admin, no deploy, no window to sit at. */
function twIsLive(item) {
  if (!item || !item.publishAt) return true;
  const at = Date.parse(item.publishAt);
  return isNaN(at) ? true : at <= Date.now();
}

function twLiveRecipes(list) {
  return (list || []).filter(twIsLive);
}

let twPublishedPromise = null;
function twPublished() {
  if (!twPublishedPromise) twPublishedPromise = twLoadPublished();
  return twPublishedPromise;
}

function twContent() {
  if (window.__twContent) return window.__twContent;
  return twFallback();
}

/* ---------------- helpers ---------------- */
function esc(str) {
  return String(str == null ? "" : str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function qs(name) {
  return new URLSearchParams(window.location.search).get(name);
}

function slugify(text) {
  return String(text).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 70);
}

function absoluteUrl(path) {
  try { return new URL(path, window.location.href).href; } catch (e) { return path; }
}

function pinLink(title, image, text) {
  return "https://pinterest.com/pin/create/button/?url=" + encodeURIComponent(window.location.href) +
    "&media=" + encodeURIComponent(absoluteUrl(image)) +
    "&description=" + encodeURIComponent(text || title);
}

function num(value) {
  const n = parseFloat(String(value == null ? "" : value).replace(/[^0-9.]/g, ""));
  return isFinite(n) ? n : null;
}

function savePercent(price, was) {
  const now = num(price), before = num(was);
  if (now == null || before == null || before <= now) return "";
  return "Save " + Math.round((1 - now / before) * 100) + "%";
}

function starsMarkup(rating) {
  const r = num(rating);
  if (r == null) return "";
  const full = Math.round(r);
  return Array.from({ length: 5 }, (_, i) => (i < full ? "★" : "☆")).join("");
}

const PIN_ICON = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2C6.5 2 2 6.5 2 12c0 4.2 2.6 7.8 6.3 9.2-.1-.8-.2-2 0-2.9l1.2-5.1s-.3-.6-.3-1.5c0-1.4.8-2.5 1.9-2.5.9 0 1.3.7 1.3 1.5 0 .9-.6 2.3-.9 3.6-.3 1.1.5 2 1.7 2 2 0 3.6-2.2 3.6-5.3 0-2.8-2-4.7-4.8-4.7-3.2 0-5.2 2.4-5.2 4.9 0 1 .4 2 .9 2.6.1.1.1.2.1.3l-.3 1.1c0 .2-.1.2-.3.1-1.3-.6-2.1-2.5-2.1-4 0-3.3 2.4-6.3 6.9-6.3 3.6 0 6.4 2.6 6.4 6 0 3.6-2.2 6.5-5.4 6.5-1 0-2-.5-2.4-1.2l-.7 2.5c-.2.9-.9 2-1.3 2.7.9.3 1.9.4 2.9.4 5.5 0 10-4.5 10-10S17.5 2 12 2z"/></svg>';

const ICONS = {
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>',
  truck: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 7h11v9H3z"/><path d="M14 10h4l3 3v3h-7z"/><circle cx="7" cy="18" r="1.6"/><circle cx="17" cy="18" r="1.6"/></svg>',
  zap: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 2 4 14h6l-1 8 9-12h-6z"/></svg>',
  heart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20s-7-4.4-7-9.3A3.9 3.9 0 0 1 12 8a3.9 3.9 0 0 1 7 2.7C19 15.6 12 20 12 20z"/></svg>',
  search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
  clock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>',
  lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>',
  sparkle: '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l1.9 5.6L19.5 9l-5.6 1.9L12 16.5l-1.9-5.6L4.5 9l5.6-1.4z"/><path d="M18.5 15l.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9z"/></svg>'
};

/* ---------------- layout ---------------- */
function renderHeader(active) {
  const c = twContent();
  const s = c.site || {};
  const nav = [
    ["Home", "index.html", "home"],
    ["Recipes", "recipes.html", "recipes"],
    ["Shop", "shop.html", "shop"],
    ["Journal", "articles.html", "articles"],
    ["About", "about.html", "about"]
  ];
  const links = nav.map(([label, href, key]) =>
    `<a href="${href}" class="${active === key ? "active" : ""}">${label}</a>`
  ).join("");

  return `
  <header class="site-header" id="siteHeader">
    <div class="wrap header-inner">
      <a class="brand" href="index.html" aria-label="${esc(s.brand || "Tasty World")} home">
        <img class="brand-logo" src="assets/img/logo.svg" alt="" width="46" height="46">
        <span class="brand-text">
          <span class="brand-name">${esc(s.brand || "Tasty World")}</span>
          <span class="brand-sub">Recipes &amp; kitchen finds</span>
        </span>
      </a>
      <nav class="nav" id="mainNav">
        ${links}
      </nav>
      <div class="header-cta">
        <a class="btn btn--join btn--sm" href="account.html?mode=signup" id="navAccount">Join free</a>
        <a class="btn btn--primary btn--sm" href="shop.html">Shop picks ${ICONS.arrow}</a>
        <button class="nav-toggle" id="navToggle" aria-label="Open menu" aria-expanded="false"><span></span></button>
      </div>
    </div>
  </header>`;
}

function renderFooter() {
  const c = twContent();
  const s = c.site || {};
  return `
  <footer class="site-footer">
    <div class="wrap">
      <div class="footer-grid">
        <div class="footer-about">
          <a class="brand" href="index.html">
            <img class="brand-logo" src="assets/img/logo.svg" alt="" width="42" height="42">
            <span class="brand-text">
              <span class="brand-name">${esc(s.brand || "Tasty World")}</span>
              <span class="brand-sub">Recipes &amp; kitchen finds</span>
            </span>
          </a>
          <p>${esc(s.tagline || "")} — tested in a normal kitchen, written for a normal week.</p>
          <div class="footer-badges">
            <span>USA · EU · AU · NZ</span>
            <span>Reader-supported</span>
          </div>
        </div>
        <div>
          <h4>Explore</h4>
          <ul>
            <li><a href="recipes.html">All recipes</a></li>
            <li><a href="articles.html">The journal</a></li>
            <li><a href="shop.html">Shop</a></li>
            <li><a href="about.html">About us</a></li>
          </ul>
        </div>
        <div>
          <h4>Categories</h4>
          <ul>
            <li><a href="recipes.html?cat=Dinner">Dinner</a></li>
            <li><a href="recipes.html?cat=Breakfast">Breakfast</a></li>
            <li><a href="recipes.html?cat=Weeknight">Weeknight</a></li>
            <li><a href="recipes.html?cat=Sides">Sides</a></li>
          </ul>
        </div>
        <div>
          <h4>Follow</h4>
          <ul>
            <li><a href="${esc(s.pinterest || "#")}" target="_blank" rel="noopener">Pinterest</a></li>
            <li><a href="${esc(s.instagram || "#")}" target="_blank" rel="noopener">Instagram</a></li>
            <li><a href="mailto:${esc(s.email || "")}">${esc(s.email || "Email")}</a></li>
            <li><a href="account.html">My account</a></li>
            <li><a href="admin.html">Admin login</a></li>
          </ul>
        </div>
      </div>
      <div class="footer-bottom">
        <p>© ${new Date().getFullYear()} ${esc(s.brand || "Tasty World")}. Recipe content is written, cooked and photographed by us.</p>
        <p><a href="about.html">About us</a> &nbsp;·&nbsp; <a href="mailto:${esc(s.email || "")}">Contact</a></p>
      </div>
    </div>
  </footer>`;
}

function mountLayout(active) {
  const h = document.getElementById("site-header");
  const f = document.getElementById("site-footer");
  if (h) h.innerHTML = renderHeader(active);
  if (f) f.innerHTML = renderFooter();

  const toggle = document.getElementById("navToggle");
  const nav = document.getElementById("mainNav");
  if (toggle && nav) {
    toggle.addEventListener("click", () => {
      const open = nav.classList.toggle("open");
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
    });
  }

  const header = document.getElementById("siteHeader");
  if (header) {
    const onScroll = () => header.classList.toggle("is-stuck", window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  observeReveals();
}

function observeReveals() {
  const items = document.querySelectorAll(".reveal:not(.in)");
  if (!items.length) return;
  if (!("IntersectionObserver" in window)) {
    items.forEach((el) => el.classList.add("in"));
    return;
  }
  const obs = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add("in"); obs.unobserve(e.target); }
    });
  }, { threshold: 0.06, rootMargin: "0px 0px -40px 0px" });
  items.forEach((el) => obs.observe(el));
}

function stagger(i) {
  return `style="transition-delay:${(i % 3) * 70}ms"`;
}

/* ---------------- save to my account ---------------- */
const SAVE_ICON = `<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6.5 4.5h11a1 1 0 0 1 1 1V20l-6.5-3.8L5.5 20V5.5a1 1 0 0 1 1-1z"/></svg>`;
const SAVE_STATE = { ready: false, signedIn: false, ids: new Set() };

function saveRef(type, id) { return String(type) + ":" + String(id); }

/* Attributes are built by hand: a recipe title can contain a quote. */
function saveAttr(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/* A bookmark button. opts.label === "" makes it the compact icon form used
   inside recipe and product cards. */
function saveButton(type, id, item, opts) {
  const o = opts || {};
  const label = o.label === undefined ? (type === "product" ? "Save" : "Save recipe") : o.label;
  const cls = "save-btn js-save" + (label ? "" : " save-btn--mini") + (o.cls ? " " + o.cls : "");
  return `<button type="button" class="${cls}" data-save-type="${saveAttr(type)}" data-save-id="${saveAttr(id)}" data-save-title="${saveAttr(item.title)}" data-save-image="${saveAttr(item.image)}" data-save-url="${saveAttr(item.url)}" aria-pressed="false" aria-label="Save ${saveAttr(item.title || "this")} to my account" title="Save to my account">${SAVE_ICON}${label ? `<span class="save-btn__label">${esc(label)}</span>` : ""}</button>`;
}

async function loadSaveState() {
  if (SAVE_STATE.ready) return SAVE_STATE;
  SAVE_STATE.ready = true;
  const T = window.TW_STORE;
  if (!T || typeof T.currentUser !== "function" || typeof T.listSaved !== "function") return SAVE_STATE;
  try { SAVE_STATE.signedIn = !!(await T.currentUser()); } catch (e) { SAVE_STATE.signedIn = false; }
  if (!SAVE_STATE.signedIn) return SAVE_STATE;
  try {
    const rows = await T.listSaved();
    (rows || []).forEach((row) => SAVE_STATE.ids.add(saveRef(row.item_type, row.item_id)));
  } catch (e) { /* the buttons still work; they just start unpressed */ }
  return SAVE_STATE;
}

function paintSaveButtons() {
  document.querySelectorAll(".js-save").forEach((btn) => {
    const on = SAVE_STATE.ids.has(saveRef(btn.dataset.saveType, btn.dataset.saveId));
    btn.classList.toggle("is-on", on);
    btn.setAttribute("aria-pressed", on ? "true" : "false");
    btn.title = on ? "Saved to your account — click to remove" : "Save to my account";
    const label = btn.querySelector(".save-btn__label");
    if (label) label.textContent = on ? "Saved" : (btn.dataset.saveType === "product" ? "Save" : "Save recipe");
  });
}

let savePaintQueued = false;
function queueSavePaint() {
  if (savePaintQueued) return;
  savePaintQueued = true;
  window.requestAnimationFrame(() => { savePaintQueued = false; paintSaveButtons(); });
}

async function mountSave() {
  await loadSaveState();
  paintSaveButtons();

  /* Lists redraw themselves (search, filters, surprise me), so repaint any
     bookmark that appears afterwards. */
  const page = document.getElementById("page");
  if (page && window.MutationObserver && !mountSave.observing) {
    mountSave.observing = true;
    new MutationObserver(queueSavePaint).observe(page, { childList: true, subtree: true });
  }

  if (mountSave.wired) return;
  mountSave.wired = true;
  document.addEventListener("click", async (e) => {
    const btn = e.target.closest(".js-save");
    if (!btn || btn.disabled) return;
    e.preventDefault();

    if (!SAVE_STATE.signedIn) {
      const here = (location.pathname.split("/").pop() || "index.html") + location.search;
      location.href = "account.html?mode=signup&next=" + encodeURIComponent(here);
      return;
    }

    btn.disabled = true;
    try {
      const saved = await window.TW_STORE.toggleSaved({
        type: btn.dataset.saveType,
        id: btn.dataset.saveId,
        title: btn.dataset.saveTitle,
        image: btn.dataset.saveImage,
        url: btn.dataset.saveUrl
      });
      const key = saveRef(btn.dataset.saveType, btn.dataset.saveId);
      if (saved) SAVE_STATE.ids.add(key); else SAVE_STATE.ids.delete(key);
      paintSaveButtons();
    } catch (err) {
      window.alert(err && err.message ? err.message : "That could not be saved. Try again.");
    } finally {
      btn.disabled = false;
    }
  });
}

/* ---------------- cards ---------------- */
function recipeCard(r, i) {
  const href = "recipe.html?slug=" + encodeURIComponent(r.slug || r.id);
  return `
  <article class="r-card reveal" ${stagger(i)}>
    <a class="r-card__media" href="${href}" aria-label="${esc(r.title)}">
      <img src="${esc(r.image)}" alt="${esc(r.title)}" width="640" height="736" loading="lazy" decoding="async">
      <span class="tag tag--cat">${esc(r.category)}</span>
      ${r.time ? `<span class="tag tag--time">${ICONS.clock}${esc(r.time)}</span>` : ""}
      <span class="r-card__cta"><span>View the recipe</span><span>→</span></span>
    </a>
    <div class="r-card__body">
      <h3><a href="${href}">${esc(r.title)}</a></h3>
      <p>${esc(r.excerpt || "")}</p>
      <div class="r-card__meta">
        <span>Serves ${esc(r.serves || "2")}</span>
        <span>·</span>
        <span>${esc(r.difficulty || "Easy")}</span>
        ${saveButton("recipe", r.slug || r.id, { title: r.title, image: r.image, url: href }, { label: "" })}
        <a class="pin" href="${pinLink(r.title, r.image, r.title + " — a Tasty World recipe")}" target="_blank" rel="noopener" aria-label="Save ${esc(r.title)} to Pinterest">${PIN_ICON}</a>
      </div>
    </div>
  </article>`;
}

function productCard(p, i, featured) {
  const cta = p.cta || "See today's price";
  const saving = savePercent(p.price, p.was);
  const rating = p.rating == null || p.rating === "" ? "4.8" : p.rating;
  return `
  <article class="p-card reveal${featured ? " p-card--featured" : ""}" ${stagger(i)}>
    <div class="p-card__media">
      <img src="${esc(p.image)}" alt="${esc(p.title)}" width="640" height="563" loading="lazy" decoding="async">
      <span class="tag tag--brand">${esc(p.brand)}</span>
      ${p.badge ? `<span class="tag tag--badge">${esc(p.badge)}</span>` : ""}
    </div>
    <div class="p-card__body">
      <span class="p-card__cat">${esc(p.category)}</span>
      <h3>${esc(p.title)}</h3>
      <div class="p-stars"><span class="stars">${starsMarkup(rating) || "★★★★★"}</span><b>${esc(rating)}</b>${p.reviews ? `<span>(${esc(p.reviews)} reviews)</span>` : ""}</div>
      <p>${esc(p.blurb)}</p>
      ${(p.bullets && p.bullets.length) ? `<ul class="ticks">${p.bullets.slice(0, 3).map((b) => `<li>${esc(b)}</li>`).join("")}</ul>` : ""}
      <div class="p-price">
        <span class="now">${esc(p.price)}</span>
        ${p.was ? `<span class="was">${esc(p.was)}</span>` : ""}
        ${saving ? `<span class="save">${saving}</span>` : ""}
      </div>
      <a class="btn btn--primary btn--block" href="${esc(p.url)}" target="_blank" rel="sponsored noopener">${esc(cta)} ${ICONS.arrow}</a>
      <div class="p-card__save">${saveButton("product", p.id, { title: p.title, image: p.image, url: p.url }, { label: "Save for later" })}</div>
      ${p.note ? `<span class="p-card__fine">${esc(p.note)}</span>` : ""}
    </div>
  </article>`;
}

function articleCard(a, i) {
  const href = "article.html?slug=" + encodeURIComponent(a.slug || a.id);
  return `
  <article class="a-card reveal" ${stagger(i)}>
    <a class="a-card__media" href="${href}" aria-label="${esc(a.title)}">
      <img src="${esc(a.image)}" alt="${esc(a.title)}" width="640" height="400" loading="lazy" decoding="async">
    </a>
    <div class="a-card__body">
      <span class="a-card__kicker">${esc(a.category)}${a.readTime ? " · " + esc(a.readTime) : ""}</span>
      <h3><a href="${href}">${esc(a.title)}</a></h3>
      <p>${esc(a.excerpt || "")}</p>
      <a class="a-card__more" href="${href}">Read the guide →</a>
    </div>
  </article>`;
}

/* ---------------- markdown-lite for articles ---------------- */
function renderArticleBody(blocks) {
  const out = [];
  (blocks || []).forEach((raw) => {
    const block = String(raw).trim();
    if (!block) return;
    if (block.startsWith("## ")) { out.push(`<h2>${esc(block.slice(3))}</h2>`); return; }
    if (block.startsWith("### ")) { out.push(`<h3>${esc(block.slice(4))}</h3>`); return; }
    if (block.startsWith("> ")) { out.push(`<blockquote>${esc(block.slice(2))}</blockquote>`); return; }
    const lines = block.split("\n").map((l) => l.trim());
    if (lines.every((l) => l.startsWith("- "))) {
      out.push("<ul>" + lines.map((l) => `<li>${esc(l.slice(2))}</li>`).join("") + "</ul>");
      return;
    }
    if (lines.every((l) => /^\d+\.\s/.test(l))) {
      out.push("<ol>" + lines.map((l) => `<li>${esc(l.replace(/^\d+\.\s/, ""))}</li>`).join("") + "</ol>");
      return;
    }
    out.push(`<p>${esc(block)}</p>`);
  });
  return out.join("\n");
}

function featuredProduct(c) {
  const products = c.products || [];
  const wanted = (c.site || {}).featuredProductId;
  return products.find((p) => p.id === wanted) || products[0] || null;
}

/* ---------------- page: home ---------------- */
function pageHome() {
  const c = twContent();
  const s = c.site || {};
  const recipes = twLiveRecipes(c.recipes);
  const trending = recipes.slice(0, 3);
  const products = (c.products || []).slice(0, 3);
  const articles = (c.articles || []).slice(0, 3);
  const cats = [...new Set(recipes.map((r) => r.category))].filter(Boolean);
  const hero = recipes[0] || {};
  const sub = recipes[1] || recipes[0] || {};
  const daily = recipes.length ? recipes[new Date().getDate() % recipes.length] : null;
  const promo = featuredProduct(c);
  const host = document.getElementById("page");

  host.innerHTML = `
  <section class="hero">
    <div class="hero__glow"></div>
    <div class="hero__glow hero__glow--2"></div>
    <div class="wrap hero__grid">
      <div class="hero__copy">
        <p class="eyebrow">${esc(s.heroKicker || "Real food, every day")}</p>
        <h1>${esc(s.heroTitle || "Simple recipes that make you feel like a good cook.")}</h1>
        <p class="lede">${esc(s.heroText || "")}</p>
        <div class="hero__actions">
          <a class="btn btn--primary btn--lg" href="recipes.html">Explore the recipes ${ICONS.arrow}</a>
          <a class="btn btn--ghost btn--lg" href="shop.html">Shop reader favourites</a>
        </div>
        <a class="hero__invite" href="account.html?mode=signup">
          <span class="hero__invite-ico" aria-hidden="true">${ICONS.sparkle}</span>
          <span class="hero__invite-text"><strong>Create a free account</strong><span>New recipes by email, plus send us one of your own. Takes 20 seconds.</span></span>
          <span class="hero__invite-arrow" aria-hidden="true">${ICONS.arrow}</span>
        </a>
        <div class="hero__proof">
          <span class="avatars" aria-hidden="true"><span>A</span><span>M</span><span>J</span><span>R</span></span>
          <span class="stars" style="color:var(--gold)">★★★★★</span>
          <span><strong>${esc(s.ratingScore || "4.9")}/5</strong> from ${esc(s.ratingCount || "2,400+")} home cooks</span>
        </div>
        <ul class="hero__stats">
          <li><b data-count="${esc(s.heroStat1 || "120+")}">${esc(s.heroStat1 || "120+")}</b><span>${esc(s.heroStat1Label || "Recipes")}</span></li>
          <li><b data-count="${esc(s.heroStat2 || "38k")}">${esc(s.heroStat2 || "38k")}</b><span>${esc(s.heroStat2Label || "Monthly readers")}</span></li>
          <li><b data-count="${esc(s.heroStat3 || "5 min")}">${esc(s.heroStat3 || "5 min")}</b><span>${esc(s.heroStat3Label || "Average prep")}</span></li>
        </ul>
      </div>
      <div class="hero__collage">
        <figure class="hero__shot hero__shot--main">
          <img src="${esc(s.heroImage || hero.image || "assets/img/hero.jpg")}" alt="${esc(hero.title || "Food from the Tasty World kitchen")}" width="760" height="893" fetchpriority="high" decoding="async">
        </figure>
        <figure class="hero__shot hero__shot--sub">
          <img src="${esc(sub.image || "assets/img/hero.jpg")}" alt="" width="380" height="380" loading="lazy" decoding="async">
        </figure>
        <div class="hero__card">
          <span class="dot">${ICONS.sparkle}</span>
          <span><strong>Tested twice</strong><span>Every recipe cooked before it goes live.</span></span>
        </div>
        <div class="hero__stamp"><span><b>${esc(String(recipes.length))}</b>recipes<br>inside</span></div>
      </div>
    </div>
  </section>

  <div class="trust">
    <div class="wrap trust__grid">
      <div class="trust__item">${ICONS.check}<div><strong>Tested in a home kitchen</strong><span>Cooked twice before publishing</span></div></div>
      <div class="trust__item">${ICONS.heart}<div><strong>Reader-supported</strong><span>Independent picks, no brand deals</span></div></div>
      <div class="trust__item">${ICONS.sparkle}<div><strong>Honest product picks</strong><span>Only gear we actually use</span></div></div>
    </div>
  </div>

  <section class="section">
    <div class="wrap">
      <div class="section-head">
        <div>
          <p class="eyebrow">Fresh from the kitchen</p>
          <h2>Recipes worth cooking tonight</h2>
          <p class="sub">Pick a mood — the grid updates right here, no page reload.</p>
        </div>
        <a class="link-more" href="recipes.html">All recipes</a>
      </div>
      <div class="filters" id="moodChips" style="margin-bottom:26px">
        <button class="chip-btn active" data-cat="All">All</button>
        ${cats.map((cat) => `<button class="chip-btn" data-cat="${esc(cat)}">${esc(cat)}</button>`).join("")}
        <button class="chip-btn chip-btn--gold" id="surpriseBtn">Surprise me ✦</button>
      </div>
      <div class="grid grid--3" id="trendingGrid">${trending.map(recipeCard).join("")}</div>
    </div>
  </section>

  ${promo ? `
  <section class="section section--flush-top">
    <div class="wrap">
      <div class="promo reveal">
        <div>
          <p class="eyebrow eyebrow--light">Reader favourite · From our partners</p>
          <h2>${esc(promo.title)}</h2>
          <p>${esc(promo.blurb)}</p>
          ${(promo.bullets && promo.bullets.length) ? `<ul class="promo__list">${promo.bullets.slice(0, 3).map((b) => `<li>${esc(b)}</li>`).join("")}</ul>` : ""}
        </div>
        <div class="promo__side">
          <div class="promo__price">
            <span class="now">${esc(promo.price)}</span>
            ${promo.was ? `<span class="was">${esc(promo.was)}</span>` : ""}
          </div>
          <a class="btn btn--gold" href="${esc(promo.url)}" target="_blank" rel="sponsored noopener">${esc(promo.cta || "See today's price")} ${ICONS.arrow}</a>
          <div class="promo__rating"><span class="stars">${starsMarkup(promo.rating || s.ratingScore || "4.9")}</span><b>${esc(promo.rating || s.ratingScore || "4.9")}</b><span>· ${esc(promo.reviews || s.ratingCount || "2,400+")} readers rate this pick</span></div>
        </div>
      </div>
    </div>
  </section>` : ""}

  ${daily ? `
  <section class="section">
    <div class="wrap">
      <div class="daily reveal">
        <div class="daily__media">
          <img src="${esc(daily.image)}" alt="${esc(daily.title)}" loading="lazy" decoding="async">
        </div>
        <div class="daily__body">
          <p class="eyebrow">Recipe of the day</p>
          <h2>${esc(daily.title)}</h2>
          <p>${esc(daily.excerpt || "")}</p>
          <div class="r-card__meta" style="border:0;padding:0;margin:14px 0 0">
            <span>${ICONS.clock} ${esc(daily.time || "")}</span><span>·</span><span>Serves ${esc(daily.serves || "2")}</span><span>·</span><span>${esc(daily.difficulty || "Easy")}</span>
          </div>
          <div class="hero__actions" style="margin:22px 0 0">
            <a class="btn btn--primary" href="recipe.html?slug=${encodeURIComponent(daily.slug || daily.id)}">Cook it tonight ${ICONS.arrow}</a>
            <a class="btn btn--ghost" href="${pinLink(daily.title, daily.image, daily.title + " — a Tasty World recipe")}" target="_blank" rel="noopener">Save for later</a>
          </div>
        </div>
      </div>
    </div>
  </section>` : ""}

  <section class="section tint">
    <div class="wrap">
      <div class="section-head">
        <div><p class="eyebrow">The shop</p><h2>Gear and guides we actually use</h2><p class="sub">Digital guides you get in seconds, and kitchen gear that earns its counter space.</p></div>
        <a class="link-more" href="shop.html">Visit the shop</a>
      </div>
      <div class="grid grid--3">${products.map((p, i) => productCard(p, i, i === 0)).join("")}</div>
    </div>
  </section>

  <section class="section">
    <div class="wrap">
      <div class="section-head">
        <div><p class="eyebrow">The journal</p><h2>Notes, tips &amp; kitchen shortcuts</h2></div>
        <a class="link-more" href="articles.html">Read the journal</a>
      </div>
      <div class="grid grid--3">${articles.map(articleCard).join("")}</div>
    </div>
  </section>

  <section class="section section--flush-top">
    <div class="wrap">
      <div class="cta-band reveal">
        <p class="eyebrow eyebrow--light" style="color:#ffe2b0">Never plan dinner again</p>
        <h2>One email a week. Five dinners, already decided.</h2>
        <p>New recipes, a printable shopping list and the one kitchen buy we are testing that week. Free, no spam, unsubscribe in a click.</p>
        <div class="cta-band__row">
          <a class="btn btn--light btn--lg" href="account.html?mode=signup">Create a free account</a>
          <a class="btn btn--ghost btn--lg" style="border-color:rgba(255,255,255,.5);color:#fff" href="recipes.html">Browse the library</a>
        </div>
      </div>
    </div>
  </section>`;

  /* inline mood filter */
  const grid = document.getElementById("trendingGrid");
  const chips = document.getElementById("moodChips");
  if (grid && chips) {
    const pool = recipes.length ? recipes : trending;
    chips.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-cat]");
      if (!btn) return;
      const cat = btn.dataset.cat;
      const list = (cat === "All" ? pool : pool.filter((r) => r.category === cat)).slice(0, 3);
      chips.querySelectorAll(".chip-btn").forEach((b) => b.classList.toggle("active", b === btn));
      grid.innerHTML = list.map(recipeCard).join("");
      grid.querySelectorAll(".reveal").forEach((el) => el.classList.add("in"));
    });
    const surprise = document.getElementById("surpriseBtn");
    if (surprise && pool.length) {
      surprise.addEventListener("click", () => {
        const pick = pool[Math.floor(Math.random() * pool.length)];
        chips.querySelectorAll(".chip-btn").forEach((b) => b.classList.remove("active"));
        surprise.classList.add("active");
        grid.innerHTML = recipeCard(pick, 0);
        grid.querySelectorAll(".reveal").forEach((el) => el.classList.add("in"));
      });
    }
  }

  countUpStats();
  observeReveals();
}

/* animated hero numbers: "120+" → counts to 120 */
function countUpStats() {
  const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (reduce) return;
  document.querySelectorAll("[data-count]").forEach((el) => {
    const raw = el.getAttribute("data-count") || "";
    const match = raw.match(/^(\d[\d,]*)(.*)$/);
    if (!match) return;
    const target = parseInt(match[1].replace(/,/g, ""), 10);
    const suffix = match[2] || "";
    if (!target || target > 100000) return;
    let frame = 0;
    const total = 34;
    const tick = () => {
      frame++;
      const value = Math.round(target * (1 - Math.pow(1 - frame / total, 3)));
      el.textContent = value.toLocaleString("en-US") + suffix;
      if (frame < total) requestAnimationFrame(tick);
      else el.textContent = raw;
    };
    el.textContent = "0" + suffix;
    requestAnimationFrame(tick);
  });
}

/* ---------------- page: recipes ---------------- */
function pageRecipes() {
  const c = twContent();
  const all = twLiveRecipes(c.recipes);
  const host = document.getElementById("page");
  const cats = ["All", ...new Set(all.map((r) => r.category).filter(Boolean))];
  const activeCat = qs("cat") || "All";

  host.innerHTML = `
  <section class="page-head">
    <div class="wrap">
      <div class="crumbs"><a href="index.html">Home</a><span>/</span>Recipes</div>
      <h1>The recipe library</h1>
      <p>Weeknight dinners, breakfasts and sides — sorted by what you feel like cooking, not by how impressive it looks. Timings are written for both °C and °F ovens.</p>
    </div>
  </section>

  <section class="section">
    <div class="wrap">
      <div class="toolbar">
        <div class="filters" id="catFilters">
          ${cats.map((cat) => `<button class="chip-btn ${cat === activeCat ? "active" : ""}" data-cat="${esc(cat)}">${esc(cat)}</button>`).join("")}
        </div>
        <div class="toolbar__right">
          <label class="search-box">
            ${ICONS.search}
            <input type="search" id="recipeSearch" placeholder="Search recipes, ingredients…" aria-label="Search recipes">
          </label>
        </div>
      </div>
      <p class="result-count" id="recipeCount"></p>
      <div class="grid grid--3" id="recipeGrid"></div>
      <div id="recipeEmpty" class="empty-state" hidden><strong>Nothing matched that</strong>Try a different word, or browse a category above.</div>
    </div>
  </section>`;

  const grid = document.getElementById("recipeGrid");
  const empty = document.getElementById("recipeEmpty");
  const count = document.getElementById("recipeCount");
  const search = document.getElementById("recipeSearch");
  let cat = activeCat;

  function draw() {
    const q = (search.value || "").toLowerCase().trim();
    const list = all.filter((r) => {
      const catOk = cat === "All" || r.category === cat;
      const hay = [r.title, r.excerpt, r.category, (r.ingredients || []).join(" ")].join(" ").toLowerCase();
      return catOk && (!q || hay.includes(q));
    });
    grid.innerHTML = list.map(recipeCard).join("");
    empty.hidden = list.length > 0;
    count.textContent = list.length + " recipe" + (list.length === 1 ? "" : "s") + (cat === "All" ? "" : " in " + cat);
    grid.querySelectorAll(".reveal").forEach((el) => el.classList.add("in"));
  }

  document.getElementById("catFilters").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-cat]");
    if (!btn) return;
    cat = btn.dataset.cat;
    document.querySelectorAll("#catFilters .chip-btn").forEach((b) => b.classList.toggle("active", b === btn));
    draw();
  });
  search.addEventListener("input", draw);
  draw();
}

/* ---------------- page: single recipe ---------------- */
function pageRecipe() {
  const c = twContent();
  const slug = qs("slug");
  const live = twLiveRecipes(c.recipes);
  /* A scheduled recipe has a slug and a real page, but it is not live yet. */
  const asked = (c.recipes || []).find((x) => x.slug === slug);
  const r = live.find((x) => x.slug === slug) || (asked ? null : live[0]);
  const host = document.getElementById("page");
  if (!r) {
    host.innerHTML = asked
      ? '<div class="wrap section"><h1>Not published yet</h1><p>This recipe is scheduled for later — it appears here on its own once the day arrives.</p><p style="margin-top:18px"><a class="btn btn--ghost" href="recipes.html">Browse the library</a></p></div>'
      : '<div class="wrap section"><h1>Recipe not found</h1><p style="margin-top:18px"><a class="btn btn--ghost" href="recipes.html">Browse the library</a></p></div>';
    return;
  }

  const product = (c.products || []).find((p) => p.id === r.productId);
  /* The three picks that ride along under the main one. The admin chooses them
     in Settings → Better together bundle; any slot left empty (or already shown
     as the main pick) is topped up from the rest of the product list. */
  const allProducts = c.products || [];
  const picked = ((c.site || {}).bundleIds || [])
    .map((id) => allProducts.find((p) => p.id === id))
    .filter(Boolean);
  const extras = product
    ? picked.concat(allProducts.filter((x) => !picked.some((y) => y.id === x.id)))
        .filter((x) => x.id !== product.id)
        .slice(0, 3)
    : [];
  const more = live.filter((x) => x.id !== r.id).slice(0, 3);
  document.title = r.title + " | " + (c.site.brand || "Tasty World");

  host.innerHTML = `
  <div class="wrap">
    <div class="crumbs" style="padding-top:26px"><a href="index.html">Home</a><span>/</span><a href="recipes.html">Recipes</a><span>/</span>${esc(r.category)}</div>
  </div>

  <section class="recipe-hero">
    <div class="wrap recipe-hero-grid">
      <div class="recipe-hero-media"><img src="${esc(r.image)}" alt="${esc(r.title)}" width="760" height="836" fetchpriority="high" decoding="async"></div>
      <div class="recipe-intro">
        <p class="eyebrow">${esc(r.category)}</p>
        <h1>${esc(r.title)}</h1>
        ${r.author ? `<p class="small muted" style="margin:-10px 0 18px">Recipe by ${esc(r.author)}</p>` : ""}
        <p class="lede">${esc(r.excerpt || "")}</p>
        <ul class="recipe-facts">
          <li><span class="lbl">Total time</span><span class="val">${esc(r.time)}</span></li>
          <li><span class="lbl">Serves</span><span class="val">${esc(r.serves)}</span></li>
          <li><span class="lbl">Level</span><span class="val">${esc(r.difficulty)}</span></li>
        </ul>
        <div class="share-row">
          <a class="btn btn--clay" href="${pinLink(r.title, r.image, r.title + " — a Tasty World recipe")}" target="_blank" rel="noopener">Save to Pinterest</a>
          <button class="btn btn--ghost" id="printBtn">Print recipe</button>
          ${saveButton("recipe", r.slug || r.id, { title: r.title, image: r.image, url: "recipe.html?slug=" + encodeURIComponent(r.slug || r.id) }, { label: "Save recipe" })}
        </div>
      </div>
    </div>
  </section>

  <section>
    <div class="wrap recipe-body-grid">
      <aside class="panel panel--sticky">
        <h2>Ingredients</h2>
        <ul class="ing-list">
          ${(r.ingredients || []).map((ing, i) => `<li><label><input type="checkbox" id="ing-${i}"><span>${esc(ing)}</span></label></li>`).join("")}
        </ul>
        <p class="small muted" style="margin:16px 0 0">Tick things off as you go · serves ${esc(r.serves)}</p>
      </aside>
      <div>
        <h2>Method</h2>
        <ol class="steps">
          ${(r.steps || []).map((st) => `<li><strong>${esc(st.title)}</strong><p>${esc(st.text)}</p></li>`).join("")}
        </ol>
        ${r.tip ? `<div class="tip-box"><strong>Chef's note</strong><p>${esc(r.tip)}</p></div>` : ""}
        ${product ? `
        <div class="shop-this">
          <img src="${esc(product.image)}" alt="${esc(product.title)}" width="116" height="116" loading="lazy" decoding="async">
          <div>
            <p class="eyebrow" style="margin-bottom:6px">Our pick</p>
            <h3>${esc(product.title)}</h3>
            <div class="p-stars"><span class="stars">${starsMarkup(product.rating) || "★★★★★"}</span><b>${esc(product.rating || "4.8")}</b>${product.reviews ? `<span>(${esc(product.reviews)})</span>` : ""}</div>
            <p class="small muted" style="margin:8px 0">${esc(product.blurb)}</p>
            <div class="p-price"><span class="now">${esc(product.price)}</span>${product.was ? `<span class="was">${esc(product.was)}</span>` : ""}${savePercent(product.price, product.was) ? `<span class="save">${savePercent(product.price, product.was)}</span>` : ""}</div>
            <a class="btn btn--primary btn--sm" href="${esc(product.url)}" target="_blank" rel="sponsored noopener" style="margin-top:10px">${esc(product.cta || "View the offer")} ${ICONS.arrow}</a>
          </div>
        </div>
        ${extras.length ? `
        <div class="shop-more">
          <div class="shop-more__head">
            <p class="eyebrow" style="margin-bottom:4px">Better together</p>
            <p class="small muted" style="margin:0">Explore more picks from the shop</p>
          </div>
          <ul class="shop-more__list">
            ${extras.map((x) => `
            <li>
              <img src="${esc(x.image)}" alt="${esc(x.title)}" width="64" height="64" loading="lazy" decoding="async">
              <div class="shop-more__info">
                <strong>${esc(x.title)}</strong>
                <span class="shop-more__price">${esc(x.price)}${x.was ? ` <s>${esc(x.was)}</s>` : ""}</span>
              </div>
              <a class="btn btn--ghost btn--sm" href="${esc(x.url || "shop.html")}" target="_blank" rel="sponsored noopener">View</a>
            </li>`).join("")}
          </ul>
          <a class="link-more link-more--arrow" href="shop.html">All shop picks ${ICONS.arrow}</a>
        </div>` : ""}` : ""}
      </div>
    </div>
  </section>

  <section class="section tint">
    <div class="wrap">
      <div class="section-head"><div><p class="eyebrow">Keep cooking</p><h2>More from the kitchen</h2></div><a class="link-more" href="recipes.html">All recipes</a></div>
      <div class="grid grid--3">${more.map(recipeCard).join("")}</div>
    </div>
  </section>`;

  if (product) {
    const bar = document.createElement("div");
    bar.className = "buy-bar";
    bar.innerHTML = `
      <div class="buy-bar__info"><strong>${esc(product.title)}</strong><span>${esc(product.price)}${product.was ? " · was " + esc(product.was) : ""}</span></div>
      <a class="btn btn--primary btn--sm" href="${esc(product.url)}" target="_blank" rel="sponsored noopener">${esc(product.cta || "View deal")}</a>`;
    document.body.appendChild(bar);
    document.body.classList.add("has-buy-bar");
    const show = () => bar.classList.toggle("show", window.scrollY > 520);
    window.addEventListener("scroll", show, { passive: true });
    show();
  }

  document.querySelectorAll(".reveal").forEach((el) => el.classList.add("in"));
  const printBtn = document.getElementById("printBtn");
  if (printBtn) printBtn.addEventListener("click", () => window.print());
  observeReveals();
}

/* ---------------- page: shop ---------------- */
function pageShop() {
  const c = twContent();
  const all = c.products || [];
  const host = document.getElementById("page");
  const brands = [...new Set(all.map((p) => p.brand).filter(Boolean))];

  host.innerHTML = `
  <section class="page-head">
    <div class="wrap">
      <div class="crumbs"><a href="index.html">Home</a><span>/</span>Shop</div>
      <h1>The Tasty World shop</h1>
      <p>Two kinds of picks: instant digital guides from our partner store, and kitchen gear worth the counter space. Digital guides arrive by email in seconds; gear ships from the supplier.</p>
    </div>
  </section>

  <section class="section">
    <div class="wrap">
      <div class="toolbar">
        <div class="filters" id="brandFilters">
          <button class="chip-btn active" data-brand="All">All picks</button>
          ${brands.map((b) => `<button class="chip-btn" data-brand="${esc(b)}">${esc(b)}</button>`).join("")}
        </div>
        <div class="toolbar__right">
          <label class="search-box">
            ${ICONS.search}
            <input type="search" id="productSearch" placeholder="Search the shop…" aria-label="Search products">
          </label>
          <select class="select-box" id="productSort" aria-label="Sort products">
            <option value="featured">Sort: featured</option>
            <option value="price-asc">Price: low to high</option>
            <option value="price-desc">Price: high to low</option>
            <option value="rating">Top rated</option>
          </select>
        </div>
      </div>

      <p class="result-count" id="productCount"></p>
      <div class="grid grid--3" id="productGrid"></div>
      <div id="productEmpty" class="empty-state" hidden><strong>Nothing here yet</strong>Add products in the admin page and they appear instantly.</div>

      <div class="promo reveal" style="margin-top:56px">
        <div>
          <p class="eyebrow eyebrow--light">How it works</p>
          <h2>Digital guides arrive instantly. Gear ships from the supplier.</h2>
          <p>Digital products are delivered by email seconds after checkout, with a 30-day money-back guarantee. Physical items ship directly from the seller with tracking to the USA, EU, Australia and New Zealand. Nothing is stored on this site.</p>
        </div>
        <div class="promo__side">
          <a class="btn btn--gold" href="about.html">More about us</a>
        </div>
      </div>
    </div>
  </section>`;

  const grid = document.getElementById("productGrid");
  const empty = document.getElementById("productEmpty");
  const count = document.getElementById("productCount");
  const search = document.getElementById("productSearch");
  const sort = document.getElementById("productSort");
  let brand = "All";

  function draw() {
    const q = (search.value || "").toLowerCase().trim();
    let list = all.filter((p) => {
      const brandOk = brand === "All" || p.brand === brand;
      const hay = [p.title, p.blurb, p.category, p.brand, (p.bullets || []).join(" ")].join(" ").toLowerCase();
      return brandOk && (!q || hay.includes(q));
    });
    if (sort.value === "price-asc") list = list.slice().sort((a, b) => (num(a.price) || 0) - (num(b.price) || 0));
    if (sort.value === "price-desc") list = list.slice().sort((a, b) => (num(b.price) || 0) - (num(a.price) || 0));
    if (sort.value === "rating") list = list.slice().sort((a, b) => (num(b.rating) || 0) - (num(a.rating) || 0));

    grid.innerHTML = list.map((p, i) => productCard(p, i, i === 0 && list.length > 2)).join("");
    empty.hidden = list.length > 0;
    count.textContent = list.length + " pick" + (list.length === 1 ? "" : "s") + (brand === "All" ? "" : " in " + brand);
    grid.querySelectorAll(".reveal").forEach((el) => el.classList.add("in"));
  }

  document.getElementById("brandFilters").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-brand]");
    if (!btn) return;
    brand = btn.dataset.brand;
    document.querySelectorAll("#brandFilters .chip-btn").forEach((b) => b.classList.toggle("active", b === btn));
    draw();
  });
  search.addEventListener("input", draw);
  sort.addEventListener("change", draw);
  draw();
  observeReveals();
}

/* ---------------- page: articles index ---------------- */
function pageArticles() {
  const c = twContent();
  const all = c.articles || [];
  const host = document.getElementById("page");
  const cats = [...new Set(all.map((a) => a.category).filter(Boolean))];

  host.innerHTML = `
  <section class="page-head">
    <div class="wrap">
      <div class="crumbs"><a href="index.html">Home</a><span>/</span>Journal</div>
      <h1>The journal</h1>
      <p>Kitchen notes, meal-prep systems and the small habits that make cooking easier than ordering.</p>
    </div>
  </section>
  <section class="section">
    <div class="wrap">
      <div class="filters" id="articleFilters" style="margin-bottom:30px">
        <button class="chip-btn active" data-cat="All">All notes</button>
        ${cats.map((cat) => `<button class="chip-btn" data-cat="${esc(cat)}">${esc(cat)}</button>`).join("")}
      </div>
      <div class="grid grid--3" id="articleGrid">${all.map(articleCard).join("")}</div>
    </div>
  </section>`;

  const grid = document.getElementById("articleGrid");
  document.getElementById("articleFilters").addEventListener("click", (e) => {
    const btn = e.target.closest("[data-cat]");
    if (!btn) return;
    document.querySelectorAll("#articleFilters .chip-btn").forEach((b) => b.classList.toggle("active", b === btn));
    const list = btn.dataset.cat === "All" ? all : all.filter((a) => a.category === btn.dataset.cat);
    grid.innerHTML = list.map(articleCard).join("");
    grid.querySelectorAll(".reveal").forEach((el) => el.classList.add("in"));
  });
  document.querySelectorAll(".reveal").forEach((el) => el.classList.add("in"));
}

/* ---------------- page: single article ---------------- */
function pageArticle() {
  const c = twContent();
  const slug = qs("slug");
  const a = (c.articles || []).find((x) => x.slug === slug) || (c.articles || [])[0];
  const host = document.getElementById("page");
  if (!a) { host.innerHTML = '<div class="wrap section"><h1>Article not found</h1></div>'; return; }
  document.title = a.title + " | " + (c.site.brand || "Tasty World");
  const related = twLiveRecipes(c.recipes).slice(0, 3);
  const promo = featuredProduct(c);

  host.innerHTML = `
  <div class="read-progress" id="readProgress"></div>
  <article class="section">
    <div class="wrap article-wrap">
      <div class="crumbs"><a href="index.html">Home</a><span>/</span><a href="articles.html">Journal</a><span>/</span>${esc(a.category)}</div>
      <p class="eyebrow">${esc(a.category)}</p>
      <h1 style="font-size:clamp(1.95rem,4vw,3rem)">${esc(a.title)}</h1>
      <div class="article-meta">
        <span>${esc(a.date || "")}</span><span class="dot">·</span><span>${esc(a.readTime || "")}</span><span class="dot">·</span><span>By the Tasty World kitchen</span>
      </div>
      <div class="article-cover"><img src="${esc(a.image)}" alt="${esc(a.title)}" width="1200" height="675" fetchpriority="high" decoding="async"></div>
      <div class="article-body">${renderArticleBody(a.body)}</div>
      ${promo ? `
      <div class="article-aside">
        <strong>${esc(promo.title)}</strong>
        <p>${esc(promo.blurb)}</p>
        <a class="btn btn--primary btn--sm" href="${esc(promo.url)}" target="_blank" rel="sponsored noopener">${esc(promo.cta || "Get instant access")} · ${esc(promo.price)}</a>
      </div>` : ""}
      <div class="share-row" style="margin-top:34px">
        <a class="btn btn--clay" href="${pinLink(a.title, a.image, a.title)}" target="_blank" rel="noopener">Save to Pinterest</a>
        <a class="btn btn--ghost" href="recipes.html">Browse recipes</a>
      </div>
    </div>
  </article>
  <section class="section tint">
    <div class="wrap">
      <div class="section-head"><div><p class="eyebrow">Cook something</p><h2>Recipes to go with this</h2></div><a class="link-more" href="recipes.html">All recipes</a></div>
      <div class="grid grid--3">${related.map(recipeCard).join("")}</div>
    </div>
  </section>`;

  const bar = document.getElementById("readProgress");
  if (bar) {
    const update = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      bar.style.width = (max > 0 ? Math.min(100, (window.scrollY / max) * 100) : 0) + "%";
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
  }
  document.querySelectorAll(".reveal").forEach((el) => el.classList.add("in"));
}

/* ---------------- page: about ---------------- */
function pageAbout() {
  const c = twContent();
  const s = c.site || {};
  const host = document.getElementById("page");
  const hero = twLiveRecipes(c.recipes)[0];

  host.innerHTML = `
  <section class="page-head">
    <div class="wrap">
      <div class="crumbs"><a href="index.html">Home</a><span>/</span>About</div>
      <h1>About Tasty World</h1>
      <p>A small food publication about cooking properly without making it a whole personality.</p>
    </div>
  </section>

  <section class="section">
    <div class="wrap about-grid">
      <div class="article-body" style="max-width:none">
        <h2 style="margin-top:0">Why this exists</h2>
        <p>Most recipe sites are built for search engines. This one is built for a Tuesday: you get home late, open the fridge, and want something good in half an hour. Every recipe here is written to be cooked once, exactly as written, before it is published.</p>

        <h2>How we test</h2>
        <ul>
          <li>Each recipe is cooked at least twice in an ordinary home kitchen.</li>
          <li>Timings assume a standard hob and oven, with °C and °F both given where it matters.</li>
          <li>Ingredient lists use things you can buy in a normal supermarket in the US, UK, EU, Australia or New Zealand.</li>
          <li>If a shortcut makes it worse, we say so instead of pretending it is fine.</li>
        </ul>

        <h2 id="orders">Orders &amp; delivery</h2>
        <p>Digital guides are sold and delivered by our partner store. Physical kitchen gear ships directly from the seller, with their own shipping, tracking and returns — usually to the USA, EU, Australia and New Zealand. We do not process payments or store your card details anywhere on this site.</p>

        <h2>Editorial independence</h2>
        <p>A brand cannot pay to be featured in a recipe, and a sponsored placement is always labelled as one. If we stop recommending something, we remove it.</p>

        <h2>Say hello</h2>
        <p>Questions, corrections, or a recipe you want tested? Email <a href="mailto:${esc(s.email || "")}">${esc(s.email || "")}</a>.</p>
      </div>
      <aside>
        ${hero ? `<div class="split__media" style="aspect-ratio:4/4.4"><img src="${esc(hero.image)}" alt="${esc(hero.title)}" loading="lazy" decoding="async"></div>` : ""}
        <ul class="fact-list" style="margin-top:22px">
          <li>Every recipe cooked twice before publishing</li>
          <li>Every guide built and photographed in-house</li>
          <li>Digital guides delivered instantly, 30-day guarantee</li>
          <li>Gear picked for normal kitchens, not show kitchens</li>
          <li>Written for readers in the US, EU, AU &amp; NZ</li>
        </ul>
      </aside>
    </div>
  </section>

  <section class="section tint">
    <div class="wrap">
      <div class="cta-band reveal">
        <p class="eyebrow eyebrow--light" style="color:#ffe0cf">Weekly</p>
        <h2>New recipes land every week.</h2>
        <p>Follow on Pinterest to get them in your feed, or browse the library anytime.</p>
        <div class="cta-band__row">
          <a class="btn btn--light" href="${esc(s.pinterest || "#")}" target="_blank" rel="noopener">Follow on Pinterest</a>
          <a class="btn btn--ghost" style="border-color:rgba(255,255,255,.5);color:#fff" href="recipes.html">Browse recipes</a>
        </div>
      </div>
    </div>
  </section>`;

  observeReveals();
}

/* ---------------- boot ---------------- */
document.addEventListener("DOMContentLoaded", async () => {
  const page = document.body.dataset.page;
  const map = {
    home: [pageHome, "home"],
    recipes: [pageRecipes, "recipes"],
    recipe: [pageRecipe, "recipes"],
    shop: [pageShop, "shop"],
    articles: [pageArticles, "articles"],
    article: [pageArticle, "articles"],
    about: [pageAbout, "about"]
  };
  const entry = map[page];
  const published = await twPublished();
  window.__twContent = published;
  mountLayout(entry ? entry[1] : null);
  if (entry) entry[0]();
  mountSave();
  document.dispatchEvent(new CustomEvent("tw:ready", { detail: { page: page } }));
  const brand = (twContent().site || {}).brand || "Tasty World";
  if (!document.title || document.title === document.body.dataset.defaultTitle) {
    document.title = brand;
  }
});
