/* ============================================================
   Tasty World — send us your recipe
   Readers write the recipe; it waits in recipe_submissions as
   "pending" until the editor approves it in the admin console.
   ============================================================ */

(function () {
  "use strict";

  const A = window.TW_AUTH;
  const T = window.TW_STORE || {};
  const host = document.getElementById("page");
  if (!host) return;

  const CATEGORIES = ["Dinner", "Weeknight", "Breakfast", "Sides", "Dessert", "Baking", "Soup", "Salad"];

  function wall() {
    host.innerHTML = `
    <section class="page-head auth-head">
      <div class="wrap">
        <div class="crumbs"><a href="index.html">Home</a><span>/</span>Send a recipe</div>
        <p class="eyebrow">Reader recipes</p>
        <h1>Send us a recipe</h1>
        <p>One account, one form, and our editor cooks it before it goes live.</p>
      </div>
    </section>
    <section class="section">
      <div class="wrap">
        <div class="signin-wall">
          <h2>Sign in to send a recipe</h2>
          <p class="muted">We ask for an account so we can credit you, answer questions and let you know when your recipe is published.</p>
          <div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap;margin-top:22px">
            <a class="btn btn--primary" href="account.html?mode=signup&next=submit-recipe.html">Create a free account</a>
            <a class="btn btn--ghost" href="account.html?mode=signin&next=submit-recipe.html">I already have one</a>
          </div>
        </div>
      </div>
    </section>`;
  }

  function form(user, reader) {
    const name = (reader && reader.name) || (user.user_metadata || {}).full_name || "";
    host.innerHTML = `
    <section class="page-head auth-head">
      <div class="wrap">
        <div class="crumbs"><a href="index.html">Home</a><span>/</span>Send a recipe</div>
        <p class="eyebrow">Reader recipes</p>
        <h1>Send us a recipe</h1>
        <p>Write it the way you would tell a friend. The editor checks every submission before it appears — you keep the credit.</p>
      </div>
    </section>

    <section class="section">
      <div class="wrap submit-grid">
        <div class="auth-card">
          <form class="submit-form" id="recipeForm" novalidate>
            <div class="submit-row">
              <div class="field full">
                <label for="subTitle">Recipe name</label>
                <input id="subTitle" type="text" required placeholder="Nonna's lemon and ricotta cake">
              </div>
              <div class="field">
                <label for="subCategory">Category</label>
                <select id="subCategory">
                  ${CATEGORIES.map((c) => `<option ${c === "Dinner" ? "selected" : ""}>${c}</option>`).join("")}
                </select>
              </div>
              <div class="field">
                <label for="subTime">Total time</label>
                <input id="subTime" type="text" placeholder="45 min">
              </div>
              <div class="field">
                <label for="subServes">Serves</label>
                <input id="subServes" type="text" placeholder="4">
              </div>
              <div class="field">
                <label for="subDifficulty">Difficulty</label>
                <select id="subDifficulty">
                  ${["Beginner", "Easy", "Medium", "Advanced"].map((d) => `<option ${d === "Easy" ? "selected" : ""}>${d}</option>`).join("")}
                </select>
              </div>
              <div class="field">
                <label for="subAuthor">Credit as</label>
                <input id="subAuthor" type="text" value="${A.esc(name)}" placeholder="Your name">
              </div>
            </div>

            <div class="field">
              <label for="subExcerpt">One-line description</label>
              <input id="subExcerpt" type="text" maxlength="180" placeholder="A soft, lemony cake that takes one bowl and forty minutes.">
            </div>

            <div class="field">
              <label for="subPhoto">Your food photos <span class="hint">optional · up to 3</span></label>
              <input id="subPhoto" type="file" accept="image/*" multiple>
              <div class="photo-preview" id="subPhotoPreview"></div>
              <span class="hint">Straight from your phone is perfect — each photo is resized before it uploads. Photos are only shown if the recipe is published, and they stay yours.</span>
            </div>

            <div class="field">
              <label for="subImage">… or paste a photo link <span class="hint">optional</span></label>
              <input id="subImage" type="url" placeholder="https://… (a public Google Drive or image link)">
              <span class="hint">No photo at all? Leave it blank — we will photograph it ourselves if it gets published.</span>
            </div>

            <div class="field">
              <label for="subIngredients">Ingredients — one per line</label>
              <textarea id="subIngredients" class="tall" required placeholder="250 g ricotta&#10;2 lemons, zest and juice&#10;3 eggs, separated"></textarea>
            </div>

            <div class="field">
              <label for="subSteps">Method — one step per line</label>
              <textarea id="subSteps" class="tall" required placeholder="Heat the oven to 180°C / 350°F and line a 20 cm tin.&#10;Whisk the ricotta with the zest and yolks until smooth."></textarea>
              <span class="hint">Short, numbered-at-heart sentences work best.</span>
            </div>

            <div class="field">
              <label for="subNotes">Anything the editor should know <span class="hint">optional</span></label>
              <textarea id="subNotes" placeholder="A swap for people who cannot eat dairy, the pan you use, where the recipe came from…"></textarea>
            </div>

            <div class="auth-notice" id="subMsg" hidden></div>
            <div class="submit-actions">
              <button class="btn btn--primary" type="submit" id="subSubmit">Send to the editor</button>
              <a class="btn btn--ghost" href="account.html">My account</a>
            </div>
            <p class="auth-fine">By sending a recipe you confirm it is your own and let us edit and publish it with credit to you. Nothing appears on the site until the editor approves it.</p>
          </form>
        </div>

        <aside class="submit-side">
          <div class="auth-side__card">
            <h2>How review works</h2>
            <ul class="auth-list">
              <li><span class="ico">1</span><div><strong>You send it</strong><span>It goes straight to the editor's queue, marked as pending.</span></div></li>
              <li><span class="ico">2</span><div><strong>We cook it</strong><span>Usually within a week. Timings and quantities get checked.</span></div></li>
              <li><span class="ico">3</span><div><strong>You get the credit</strong><span>Published recipes show “Recipe by your name” on the page.</span></div></li>
            </ul>
          </div>
          <div class="acct-card" style="margin:0">
            <h2>Already sent one?</h2>
            <p class="small muted">Every submission and its status shows on your account page.</p>
            <a class="btn btn--ghost btn--sm" href="account.html" style="margin-top:8px">Check the status</a>
          </div>
        </aside>
      </div>
    </section>`;

    wireForm(user, name);
  }

  function wireForm(user, defaultName) {
    const form = document.getElementById("recipeForm");
    const msg = document.getElementById("subMsg");
    const submit = document.getElementById("subSubmit");
    const photoInput = document.getElementById("subPhoto");
    const photoPreview = document.getElementById("subPhotoPreview");
    let picked = [];

    function showPicked() {
      if (!photoPreview) return;
      photoPreview.innerHTML = picked.map((file, i) => `
        <figure class="photo-chip">
          <img src="${URL.createObjectURL(file)}" alt="Photo ${i + 1}">
          <button class="photo-chip__x" type="button" data-drop-photo="${i}" aria-label="Remove photo ${i + 1}">×</button>
        </figure>`).join("");
      photoPreview.querySelectorAll("[data-drop-photo]").forEach((btn) => {
        btn.addEventListener("click", () => {
          picked.splice(Number(btn.dataset.dropPhoto), 1);
          showPicked();
        });
      });
    }

    if (photoInput) {
      photoInput.addEventListener("change", () => {
        picked = Array.from(photoInput.files || []).slice(0, 3);
        showPicked();
      });
    }

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      A.clearNotice(msg);
      const title = document.getElementById("subTitle").value.trim();
      const ingredients = document.getElementById("subIngredients").value.trim();
      const steps = document.getElementById("subSteps").value.trim();

      if (title.length < 3) { A.notice(msg, "Give the recipe a name first.", "warn"); return; }
      if (ingredients.split("\n").filter((l) => l.trim()).length < 2) { A.notice(msg, "Add at least two ingredients, one per line.", "warn"); return; }
      if (steps.split("\n").filter((l) => l.trim()).length < 1) { A.notice(msg, "Add the method, one step per line.", "warn"); return; }

      const photos = [];
      if (picked.length) {
        try {
          if (typeof T.uploadReaderPhoto !== "function") {
            throw new Error("Photo upload is not available on this page — paste a photo link instead.");
          }
          for (let i = 0; i < picked.length; i++) {
            A.busy(submit, "Uploading photo " + (i + 1) + " of " + picked.length + "…");
            const url = await T.uploadReaderPhoto(picked[i]);
            if (url) photos.push(url);
          }
        } catch (err) {
          A.busy(submit, "");
          A.notice(msg, (err.message || "The photo could not be uploaded.") + " You can send the recipe without photos — or paste a link below.", "warn");
          return;
        }
      }

      A.busy(submit, "Sending…");
      try {
        const saved = await T.submitRecipe({
          title: title,
          category: document.getElementById("subCategory").value,
          time: document.getElementById("subTime").value.trim(),
          serves: document.getElementById("subServes").value.trim(),
          difficulty: document.getElementById("subDifficulty").value,
          excerpt: document.getElementById("subExcerpt").value.trim(),
          image_url: photos[0] || document.getElementById("subImage").value.trim(),
          photos: photos,
          ingredients: ingredients,
          steps: steps,
          notes: document.getElementById("subNotes").value.trim(),
          author_name: document.getElementById("subAuthor").value.trim() || defaultName || user.email
        });
        done(title, saved && saved.photosSkipped);
      } catch (err) {
        A.busy(submit, "");
        const text = String(err.message || "");
        A.notice(msg, /row-level security|permission/i.test(text)
          ? "The form could not save yet — run supabase/accounts.sql in the Supabase SQL editor, then try again."
          : text || "That did not send. Try again.", "warn");
      }
    });
  }

  function done(title, photosSkipped) {
    host.innerHTML = `
    <section class="section">
      <div class="wrap">
        <div class="done-panel">
          <div class="tick">✓</div>
          <h2>Thanks — “${A.esc(title)}” is with the editor</h2>
          <p>It is marked <strong>pending</strong> until it has been reviewed. You will see the status change on your account page, and you will get an email when it is published.</p>
          ${photosSkipped ? `<p class="small muted">Your recipe arrived, but the photos could not be attached yet. Run <code>supabase/accounts.sql</code> in Supabase and send the photos again next time.</p>` : ""}
          <div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap;margin-top:22px">
            <a class="btn btn--primary" href="account.html">See my submissions</a>
            <a class="btn btn--ghost" href="recipes.html">Browse recipes</a>
          </div>
        </div>
      </div>
    </section>`;
  }

  async function start() {
    if (!window.twConfigured || !window.twConfigured()) { wall(); return; }
    let user = null;
    try { user = await T.currentUser(); } catch (e) { user = null; }
    if (!user) { wall(); return; }
    let reader = null;
    try { reader = await T.ensureReader(); } catch (e) { reader = null; }
    form(user, reader);
  }

  document.addEventListener("DOMContentLoaded", start);
})();
