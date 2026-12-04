/* ============================================================
   Tasty World — admin: reader recipes, subscribers, promotion email
   Loaded after admin.js. Shares its helpers (esc, val, persist, uid,
   slugify, toast, adminContent) because both are classic scripts.
   ============================================================ */

/* ---------------- state ---------------- */
let subsFilter = "pending";
let subsCache = null;
let subsError = "";
let readersCache = null;
let readersError = "";
let mailLogCache = null;
let readersLoading = false;

/* Light query so the sidebar badge is right before you open the tab. */
function refreshPendingCount() {
  if (!window.TW_STORE || typeof TW_STORE.listSubmissions !== "function") return;
  TW_STORE.listSubmissions("pending")
    .then((rows) => {
      pendingSubs = (rows || []).length;
      const badge = document.getElementById("pendingCount");
      if (badge) { badge.textContent = pendingSubs; badge.hidden = !pendingSubs; }
      const dash = document.getElementById("dashPending");
      if (dash) {
        dash.textContent = pendingSubs
          ? pendingSubs + " reader recipe" + (pendingSubs === 1 ? "" : "s") + " waiting"
          : "Nothing waiting right now";
      }
    })
    .catch(() => { /* the badge simply stays as it is */ });
}

function statusPill(status) {
  const map = {
    pending: ["Waiting", "pending"],
    approved: ["Published", "approved"],
    rejected: ["Declined", "rejected"]
  };
  const [label, tone] = map[status] || map.pending;
  return `<span class="status-pill status-pill--${tone}">${label}</span>`;
}

function splitLines(text) {
  return String(text || "").split("\n").map((l) => l.trim()).filter(Boolean);
}

function shortDate(iso) {
  if (!iso) return "—";
  try { return new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }); }
  catch (e) { return "—"; }
}

/* ---------------- submissions ---------------- */
function submissionsView() {
  return `
  <div class="traffic-hero traffic-hero--readers">
    <div>
      <p class="eyebrow" style="color:#ffe08a">Reader recipes</p>
      <h2>Approve what goes live</h2>
      <p>Readers send recipes from their account page. Nothing appears on the site until you approve it here — approving turns it into a normal recipe you can edit, with credit to the reader.</p>
      <div class="traffic-hero__pills">
        <span class="traffic-chip">Waiting <b id="subsPending">—</b></span>
        <span class="traffic-chip">Published <b id="subsApproved">—</b></span>
        <span class="traffic-chip traffic-chip--gold">Declined <b id="subsRejected">—</b></span>
      </div>
    </div>
    <div class="traffic-hero__art" aria-hidden="true">
      <span class="blob blob--1"></span><span class="blob blob--2"></span><span class="blob blob--3"></span>
      <span class="traffic-hero__ring"></span>
    </div>
  </div>

  <div class="card-box card-box--glow">
    <div class="card-head">
      <div><h2>Submission queue</h2><p class="box-sub" style="margin:6px 0 0">Approve publishes it at the top of the recipe library and (optionally) emails subscribers.</p></div>
      <button class="icon-btn" data-subs-refresh>↻ Refresh</button>
    </div>
    <div class="period-bar" id="subsFilters">
      ${[["pending", "Waiting"], ["approved", "Published"], ["rejected", "Declined"], ["all", "Everything"]]
        .map(([key, label]) => `<button class="period-pill${subsFilter === key ? " active" : ""}" data-subs-filter="${key}">${label}</button>`)
        .join("")}
    </div>
    <div id="subsBody"><div class="views-skeleton"><span></span><span></span><span></span><span></span></div></div>
  </div>`;
}

function mountSubmissions() {
  const host = document.getElementById("adminBody");
  if (!host) return;
  host.querySelectorAll("[data-subs-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      subsFilter = btn.dataset.subsFilter;
      host.querySelectorAll("[data-subs-filter]").forEach((b) => b.classList.toggle("active", b === btn));
      const body = document.getElementById("subsBody");
      if (body) body.innerHTML = '<div class="views-skeleton"><span></span><span></span><span></span><span></span></div>';
      subsCache = null;
      loadSubmissions();
    });
  });
  const refresh = host.querySelector("[data-subs-refresh]");
  if (refresh) refresh.addEventListener("click", () => loadSubmissions(true));
  loadSubmissions();
}

async function loadSubmissions(force) {
  const body = document.getElementById("subsBody");
  if (!body) return;
  if (subsCache && !force) { paintSubmissions(subsCache); return; }
  if (!window.TW_STORE || typeof TW_STORE.listSubmissions !== "function") {
    body.innerHTML = subsErrorBox("Supabase is not configured yet.");
    return;
  }
  try {
    const rows = await TW_STORE.listSubmissions("all");
    subsCache = rows;
    subsError = "";
    paintSubmissions(rows);
  } catch (err) {
    subsError = err && err.message ? err.message : "unknown error";
    body.innerHTML = subsErrorBox(subsError);
  }
}

function subsErrorBox(message) {
  return `<div class="notice notice--warn">
    <strong>Reader recipes are not connected yet.</strong><br>${esc(message)}<br>
    Run <code>supabase/accounts.sql</code> in the Supabase SQL editor and reload this page.
  </div>`;
}

function paintSubmissions(rows) {
  const body = document.getElementById("subsBody");
  if (!body) return;

  const all = rows || [];
  const pending = all.filter((s) => s.status === "pending").length;
  const approved = all.filter((s) => s.status === "approved").length;
  const rejected = all.filter((s) => s.status === "rejected").length;
  pendingSubs = pending;

  const setText = (id, value) => { const el = document.getElementById(id); if (el) el.textContent = String(value); };
  setText("subsPending", pending);
  setText("subsApproved", approved);
  setText("subsRejected", rejected);
  const badge = document.getElementById("pendingCount");
  if (badge) { badge.textContent = pending; badge.hidden = !pending; }
  const dash = document.getElementById("dashPending");
  if (dash) dash.textContent = pending ? pending + " reader recipe" + (pending === 1 ? "" : "s") + " waiting" : "Nothing waiting right now";

  const list = subsFilter === "all" ? all : all.filter((s) => s.status === subsFilter);

  if (!list.length) {
    body.innerHTML = `<div class="empty-state" style="margin:0">
      <strong>${subsFilter === "pending" ? "Nothing waiting for review" : "Nothing here yet"}</strong>
      ${subsFilter === "pending"
        ? "When a reader sends a recipe it lands here. They can send one from any account page."
        : "Approve or decline a submission and it moves into this list."}
    </div>`;
    return;
  }

  body.innerHTML = `<div class="sub-cards">${list.map(subCard).join("")}</div>`;

  body.querySelectorAll("[data-sub-approve]").forEach((btn) =>
    btn.addEventListener("click", () => approveSubmission(btn.dataset.subApprove)));
  body.querySelectorAll("[data-sub-reject]").forEach((btn) =>
    btn.addEventListener("click", () => declineSubmission(btn.dataset.subReject)));
  body.querySelectorAll("[data-sub-delete]").forEach((btn) =>
    btn.addEventListener("click", () => removeSubmission(btn.dataset.subDelete)));
}

function subCard(s) {
  const ingredients = splitLines(s.ingredients);
  const steps = splitLines(s.steps);
  return `
  <article class="sub-card sub-card--${esc(s.status)}">
    <div class="sub-card__head">
      <div>
        <h3>${esc(s.title)}</h3>
        <p class="sub-card__meta">${esc(s.author_name || "A reader")}${s.author_email ? " · " + esc(s.author_email) : ""} · ${esc(shortDate(s.created_at))}</p>
      </div>
      ${statusPill(s.status)}
    </div>

    <div class="sub-card__facts">
      <span><b>${esc(s.category || "Dinner")}</b>category</span>
      <span><b>${esc(s.time || "—")}</b>time</span>
      <span><b>${esc(s.serves || "—")}</b>serves</span>
      <span><b>${esc(s.difficulty || "Easy")}</b>level</span>
    </div>

    ${s.excerpt ? `<p class="sub-card__excerpt">${esc(s.excerpt)}</p>` : ""}

    <details class="sub-card__details">
      <summary>Read the recipe (${ingredients.length} ingredients · ${steps.length} steps)</summary>
      <div class="sub-card__cols">
        <div><h4>Ingredients</h4><ul>${ingredients.map((i) => `<li>${esc(i)}</li>`).join("")}</ul></div>
        <div><h4>Method</h4><ol>${steps.map((i) => `<li>${esc(i)}</li>`).join("")}</ol></div>
      </div>
      ${s.notes ? `<p class="sub-card__notes"><b>From the reader:</b> ${esc(s.notes)}</p>` : ""}
      ${(s.photos && s.photos.length)
        ? `<div class="sub-card__photos">${s.photos.map((url, i) => `<a href="${esc(url)}" target="_blank" rel="noopener"><img src="${esc(url)}" alt="Reader photo ${i + 1}" loading="lazy"></a>`).join("")}</div>`
        : (s.image_url ? `<p class="sub-card__notes"><b>Photo:</b> <a href="${esc(s.image_url)}" target="_blank" rel="noopener">${esc(s.image_url)}</a></p>` : "")}
    </details>

    <div class="sub-card__actions">
      ${s.status !== "approved" ? `<button class="btn btn--primary btn--sm" data-sub-approve="${esc(s.id)}">Approve &amp; publish</button>` : ""}
      ${s.status !== "rejected" ? `<button class="btn btn--ghost btn--sm" data-sub-reject="${esc(s.id)}">Decline…</button>` : ""}
      ${s.recipe_id ? `<a class="icon-btn" href="recipe.html?slug=${encodeURIComponent(s.recipe_id)}" target="_blank" rel="noopener">View on site ↗</a>` : ""}
      <button class="icon-btn icon-btn--danger" data-sub-delete="${esc(s.id)}">Delete</button>
    </div>

    ${s.admin_note ? `<p class="sub-card__note">Your note: ${esc(s.admin_note)}</p>` : ""}
  </article>`;
}

function recipeFromSubmission(s) {
  const steps = splitLines(s.steps).map((text, i) => ({ title: "Step " + (i + 1), text: text }));
  const base = slugify(s.title) || "reader-recipe";
  const c = adminContent();
  const taken = new Set((c.recipes || []).map((r) => r.slug));
  let slug = base;
  let n = 2;
  while (taken.has(slug)) { slug = base + "-" + n; n += 1; }
  return {
    id: uid("r"),
    slug: slug,
    title: String(s.title || "Reader recipe").slice(0, 120),
    category: s.category || "Dinner",
    time: s.time || "30 min",
    serves: s.serves || "4",
    difficulty: s.difficulty || "Easy",
    image: (window.TW_MEDIA && TW_MEDIA.resolveImageUrl(s.image_url || "")) || IMAGES[1],
    excerpt: s.excerpt || "",
    ingredients: splitLines(s.ingredients),
    steps: steps,
    tip: "",
    productId: "",
    author: s.author_name || "a Tasty World reader"
  };
}

async function approveSubmission(id) {
  const s = (subsCache || []).find((row) => row.id === id);
  if (!s) return;
  const recipe = recipeFromSubmission(s);
  if (!confirm("Publish “" + recipe.title + "” on the live site now?\n\nIt is added to the top of the recipe library with credit to " + (s.author_name || "the reader") + ", and subscribers who asked for recipe alerts are emailed.")) return;

  const c = adminContent();
  c.recipes = c.recipes || [];
  c.recipes.unshift(recipe);

  const saved = await persist();
  if (!saved) {
    c.recipes = c.recipes.filter((r) => r.id !== recipe.id);
    toast("The recipe was not saved, so the submission is still waiting.", true);
    return;
  }

  try {
    await TW_STORE.reviewSubmission(id, "approved", "Published — thank you!", recipe.slug);
  } catch (err) {
    toast("Published, but the submission status did not update: " + err.message, true);
  }

  subsCache = null;
  readersCache = null;
  render();
  refreshPendingCount();
  emailNewRecipe(recipe);
  notifyReadersNew({
    kind: "recipe",
    title: recipe.title,
    body: recipe.excerpt || "",
    url: "recipe.html?slug=" + encodeURIComponent(recipe.slug),
    image: recipe.image || ""
  });
}

/* ---------------- in-account notification ----------------
   One row per reader, written by the notify_readers() function in
   supabase/accounts.sql. It is the account-page twin of the email above. */
async function notifyReadersNew(item) {
  if (!window.TW_STORE || typeof TW_STORE.notifyReaders !== "function") return;
  try {
    const sent = await TW_STORE.notifyReaders(item);
    if (sent) toast("Notification added to " + sent + (sent === 1 ? " reader's account." : " readers' accounts."));
  } catch (err) {
    toast("Published, but the account notification failed: " + (err.message || "run supabase/accounts.sql"), true);
  }
}

async function declineSubmission(id) {
  const s = (subsCache || []).find((row) => row.id === id);
  if (!s) return;
  const note = prompt("Why is “" + s.title + "” not going up? The reader sees this note.", "Thanks for sending this — we are not able to publish it right now.");
  if (note === null) return;
  try {
    await TW_STORE.reviewSubmission(id, "rejected", note, null);
    toast("Declined — the reader will see your note.");
    subsCache = null;
    render();
    refreshPendingCount();
  } catch (err) {
    toast("Could not update that submission: " + err.message, true);
  }
}

async function removeSubmission(id) {
  if (!confirm("Delete this submission permanently? The reader's copy goes with it.")) return;
  try {
    await TW_STORE.deleteSubmission(id);
    subsCache = null;
    render();
    refreshPendingCount();
    toast("Submission deleted.");
  } catch (err) {
    toast("Could not delete that: " + err.message, true);
  }
}

/* ---------------- email a new recipe ---------------- */
async function emailNewRecipe(recipe) {
  if (!window.TW_STORE || typeof TW_STORE.sendMail !== "function") return;
  const c = adminContent();
  const brand = (c.site && c.site.brand) || "Tasty World";
  const facts = [recipe.time ? "Ready in " + recipe.time : "", recipe.serves ? "Serves " + recipe.serves : "", recipe.difficulty || ""]
    .filter(Boolean).join(" · ");
  toast("Emailing subscribers about “" + recipe.title + "”…");
  try {
    const result = await TW_STORE.sendMail({
      kind: "new-recipe",
      audience: "recipes",
      brand: brand,
      subject: "New recipe: " + recipe.title,
      heading: recipe.title,
      message: (recipe.excerpt || "A new recipe just went live in the " + brand + " kitchen.") + (facts ? "\n\n" + facts + "." : ""),
      ctaLabel: "Read the recipe",
      ctaUrl: new URL("recipe.html?slug=" + encodeURIComponent(recipe.slug || recipe.id), location.href).href
    });
    if (result.sent) toast("Recipe emailed to " + result.sent + " subscriber" + (result.sent === 1 ? "" : "s") + ".");
    else toast("Recipe is live. " + (result.note || "Nobody is subscribed to recipe alerts yet."));
  } catch (err) {
    toast("Recipe is live, but the email did not send: " + (err.message || "unknown error"), true);
  }
}

/* ---------------- subscribers ---------------- */
function readersView() {
  return `
  <div class="traffic-hero traffic-hero--readers">
    <div>
      <p class="eyebrow" style="color:#ffe08a">Your list</p>
      <h2>Subscribers &amp; email</h2>
      <p>Everyone who registered with Google or an email address. New-recipe alerts go out automatically when you publish; promotions you send by hand, whenever you want.</p>
      <div class="traffic-hero__pills">
        <span class="traffic-chip">Registered <b id="listTotal">—</b></span>
        <span class="traffic-chip">Promotions <b id="listPromo">—</b></span>
        <span class="traffic-chip traffic-chip--gold">Recipe alerts <b id="listRecipes">—</b></span>
      </div>
    </div>
    <div class="traffic-hero__art" aria-hidden="true">
      <span class="blob blob--1"></span><span class="blob blob--2"></span><span class="blob blob--3"></span>
      <span class="traffic-hero__ring"></span>
    </div>
  </div>

  <div class="dash-grid">
    <div>
      <div class="card-box card-box--glow">
        <div class="card-head">
          <div><h2>Send a promotion</h2><p class="box-sub" style="margin:6px 0 0">Written here, delivered by the send-email function through Resend. Every email carries a one-click unsubscribe.</p></div>
          <button class="icon-btn" data-readers-refresh>↻ Refresh</button>
        </div>
        <form id="promoForm" class="mail-form">
          <div class="field">
            <label for="promoSubject">Subject line</label>
            <input id="promoSubject" maxlength="140" placeholder="This week: the pan we keep reaching for (20% off)">
          </div>
          <div class="field">
            <label for="promoMessage">Message</label>
            <textarea id="promoMessage" rows="7" placeholder="Tell readers what the offer is, why it is worth it and until when.&#10;&#10;A blank line starts a new paragraph."></textarea>
            <span class="hint">Plain text. The email is wrapped in the Tasty World template automatically.</span>
          </div>
          <div class="form-grid">
            <div class="field">
              <label for="promoAudience">Send to</label>
              <select id="promoAudience">
                <option value="all">Everyone on the list</option>
                <option value="promotions">Only readers who opted into promotions</option>
                <option value="recipes">Only readers who want recipe alerts</option>
              </select>
            </div>
            <div class="field">
              <label for="promoCtaUrl">Button link (optional)</label>
              <input id="promoCtaUrl" type="url" placeholder="https://…">
            </div>
            <div class="field full">
              <label for="promoTest">Send one test first (optional)</label>
              <input id="promoTest" type="email" placeholder="you@example.com">
              <span class="hint">Fill this in to email only that address, so you can check it before the real send.</span>
            </div>
          </div>
          <div class="form-actions">
            <button class="btn btn--primary" type="submit" id="promoSend">Send email</button>
            <span class="hint">Sending to a lot of people takes about a second per email.</span>
          </div>
        </form>
      </div>

      <div class="card-box">
        <div class="card-head"><h2>The list</h2><span class="pill-note" id="readersCountNote">Loading…</span></div>
        <div id="readersBody"><div class="views-skeleton"><span></span><span></span><span></span><span></span></div></div>
      </div>
    </div>

    <div>
      <div class="card-box">
        <h2>Recent email</h2>
        <p class="box-sub">The last few sends, newest first.</p>
        <div id="mailLog"><p class="muted small">Nothing sent yet.</p></div>
      </div>
      <div class="card-box">
        <h2>Setup check</h2>
        <div class="kv">
          <div><div class="k">Auth</div><div class="v">Supabase</div></div>
          <div><div class="k">Email</div><div class="v">Edge Function</div></div>
          <div><div class="k">Provider</div><div class="v">Resend</div></div>
          <div><div class="k">Unsubscribe</div><div class="v">One click</div></div>
        </div>
        <p class="hint" style="margin:12px 0 0;font-size:.73rem;color:var(--muted)">
          If sending fails with “Email is not configured yet”, add <code>RESEND_API_KEY</code> and <code>MAIL_FROM</code> to the
          <code>send-email</code> function's secrets in Supabase.
        </p>
      </div>
    </div>
  </div>`;
}

function mountReaders() {
  const host = document.getElementById("adminBody");
  if (!host) return;
  const refresh = host.querySelector("[data-readers-refresh]");
  if (refresh) refresh.addEventListener("click", () => { readersCache = null; loadReaders(true); });
  const form = document.getElementById("promoForm");
  if (form) form.addEventListener("submit", (e) => { e.preventDefault(); sendPromotion(); });
  loadReaders();
  loadMailLog();
}

async function loadReaders(force) {
  const body = document.getElementById("readersBody");
  if (!body) return;
  if (readersCache && !force) { paintReaders(readersCache); return; }
  if (!window.TW_STORE || typeof TW_STORE.listReaders !== "function") {
    body.innerHTML = subsErrorBox("Supabase is not configured yet.");
    return;
  }
  readersLoading = true;
  try {
    const rows = await TW_STORE.listReaders();
    readersCache = rows;
    readersError = "";
    paintReaders(rows);
    loadMailLog();
  } catch (err) {
    readersError = err && err.message ? err.message : "unknown error";
    body.innerHTML = subsErrorBox(readersError);
  } finally {
    readersLoading = false;
  }
}

function paintReaders(rows) {
  const body = document.getElementById("readersBody");
  if (!body) return;
  const list = rows || [];
  const promos = list.filter((r) => r.marketing_opt_in !== false).length;
  const alerts = list.filter((r) => r.notify_new_recipes !== false).length;
  const setText = (id, value) => { const el = document.getElementById(id); if (el) el.textContent = String(value); };
  setText("listTotal", list.length);
  setText("listPromo", promos);
  setText("listRecipes", alerts);
  const note = document.getElementById("readersCountNote");
  if (note) note.textContent = list.length ? list.length + " reader" + (list.length === 1 ? "" : "s") : "Nobody yet";

  if (!list.length) {
    body.innerHTML = `<div class="empty-state" style="margin:0">
      <strong>No readers have registered yet</strong>
      Share the account page — “Get recipes by email” in the footer and on the home page both lead there.
    </div>`;
    return;
  }

  body.innerHTML = `
  <div class="reader-tools">
    <button class="icon-btn" data-copy-emails>Copy all emails</button>
    <button class="icon-btn" data-export-emails>Download CSV</button>
  </div>
  <div class="reader-list">
    ${list.map((r) => `
      <div class="reader-row">
        <span class="reader-avatar">${esc((r.name || r.email || "?").slice(0, 1).toUpperCase())}</span>
        <div class="reader-main">
          <strong>${esc(r.name || "Reader")}</strong>
          <span>${esc(r.email || "no email")}</span>
        </div>
        <div class="reader-flags">
          <span class="tag-flag ${r.notify_new_recipes !== false ? "tag-flag--on" : ""}">Recipes</span>
          <span class="tag-flag ${r.marketing_opt_in !== false ? "tag-flag--on" : ""}">Promotions</span>
        </div>
        <span class="reader-when">${esc(shortDate(r.created_at))}</span>
      </div>`).join("")}
  </div>`;

  body.querySelectorAll("[data-copy-emails]").forEach((btn) => btn.addEventListener("click", async () => {
    const emails = list.map((r) => r.email).filter(Boolean).join(", ");
    try {
      await navigator.clipboard.writeText(emails);
      toast("Copied " + list.length + " email addresses.");
    } catch (err) {
      toast("The browser blocked the clipboard. Use Download CSV instead.", true);
    }
  }));

  body.querySelectorAll("[data-export-emails]").forEach((btn) => btn.addEventListener("click", () => {
    const rows = [["Name", "Email", "New recipes", "Promotions", "Joined"]].concat(
      list.map((r) => [r.name || "", r.email || "", r.notify_new_recipes !== false ? "yes" : "no", r.marketing_opt_in !== false ? "yes" : "no", r.created_at || ""])
    );
    const csv = rows.map((cells) => cells.map((cell) => '"' + String(cell).replace(/"/g, '""') + '"').join(",")).join("\n");
    const blob = new Blob([csv + "\n"], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "tastyworld-subscribers.csv";
    a.click();
    URL.revokeObjectURL(a.href);
  }));
}

async function loadMailLog() {
  const host = document.getElementById("mailLog");
  if (!host) return;
  try {
    const rows = mailLogCache || (await TW_STORE.emailLog(6));
    mailLogCache = rows;
    if (!rows.length) { host.innerHTML = '<p class="muted small">Nothing sent yet.</p>'; return; }
    host.innerHTML = `<div class="mini-list">${rows.map((row) => `
      <div class="mini-row mini-row--flat">
        <div><strong>${esc(row.subject)}</strong><span>${esc(shortDate(row.created_at))} · ${esc(row.kind === "new-recipe" ? "Recipe alert" : "Promotion")} · ${row.recipients} sent${row.failed ? " · " + row.failed + " failed" : ""}</span></div>
      </div>`).join("")}</div>`;
  } catch (err) {
    host.innerHTML = '<p class="muted small">Run <code>supabase/accounts.sql</code> to keep a log of sent email.</p>';
  }
}

async function sendPromotion() {
  const subject = val("promoSubject");
  const message = val("promoMessage");
  const audience = val("promoAudience") || "all";
  const test = val("promoTest");
  const ctaUrl = val("promoCtaUrl");

  if (subject.length < 3) { toast("Give the email a subject line.", true); return; }
  if (message.length < 10) { toast("Write a little more in the message.", true); return; }

  const target = test
    ? test
    : audience === "promotions" ? "readers who opted into promotions"
    : audience === "recipes" ? "readers who want recipe alerts"
    : "everyone on your list";

  if (!confirm("Send “" + subject + "” to " + target + "?")) return;

  const button = document.getElementById("promoSend");
  if (button) { button.disabled = true; button.textContent = test ? "Sending test…" : "Sending…"; }
  toast("Sending to " + target + "…");

  try {
    const c = adminContent();
    const result = await TW_STORE.sendMail({
      kind: "promotion",
      audience: audience,
      brand: (c.site && c.site.brand) || "Tasty World",
      subject: subject,
      heading: subject,
      message: message,
      ctaLabel: ctaUrl ? "See the offer" : "",
      ctaUrl: ctaUrl,
      test: test || ""
    });

    if (result.sent) {
      toast("Sent to " + result.sent + " reader" + (result.sent === 1 ? "" : "s") + (result.failed ? " · " + result.failed + " failed" : "") + ".");
      if (!test) {
        const box = document.getElementById("promoMessage");
        if (box) box.value = "";
        mailLogCache = null;
        loadMailLog();
      }
    } else {
      toast(result.note || "Nothing was sent.", true);
    }
    if (result.detail) toast("Provider said: " + result.detail, true);
  } catch (err) {
    toast(err.message || "The email did not send.", true);
  } finally {
    if (button) { button.disabled = false; button.textContent = "Send email"; }
  }
}
