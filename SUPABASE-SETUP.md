# Tasty World on Supabase

The site is still plain HTML/CSS/JS on Vercel. What changed is where the content
lives: instead of `content.json` + a browser draft, all of it is one row in
Supabase that visitors can read and only you can write.

```
site_content
  id          "main"
  doc         { site, recipes, articles, products }   ← the whole document
  updated_at  timestamp
```

## 1. Create the project

1. Go to <https://supabase.com/dashboard> → **New project**.
2. Name it, pick a region near you, set a database password and save that
   password in a password manager. The site never needs it.
3. Wait for the project to finish provisioning.

## 2. Create your admin login

1. Left sidebar → **Authentication** → **Users** → **Add user** →
   **Create new user**.
2. Enter your email and a strong password, and tick **Auto Confirm User**
   (otherwise the account cannot sign in until you confirm the email).
3. Left sidebar → **Authentication** → **Sign In / Providers** → leave
   **Allow new users to sign up** **on**. Readers register with it (section
   *Reader accounts* below). Being a user grants nothing by itself: admin
   rights come only from `site_admins`.

## 3. Run the schema

1. Left sidebar → **SQL Editor** → **New query**.
2. Paste everything from [`supabase/schema.sql`](supabase/schema.sql) and press
   **Run**.

That creates the table, the admin allow-list, the `grant`s the Data API needs
and the row-level-security policies:

| who | can do |
| --- | --- |
| anonymous visitor (`anon`) | read the content row |
| your admin account | read, insert, update, delete |
| anybody else | nothing |

The last statement in the file copies every email in `auth.users` into
`site_admins`. Run it **after** step 2, and re-run it if you ever add another
admin account.

### Optional but recommended: photo uploads

Run [`supabase/storage.sql`](supabase/storage.sql) in the same SQL Editor. It
creates a public `site-images` bucket that the admin uploads to, which keeps the
content document at a few kilobytes and pages fast.

Without it everything still works: a photo you pick from your computer is
compressed in the browser and stored inside the content document instead. Pages
then get heavier, so run the storage file once you can.

## 4. Connect the site

1. **Project Settings** → **API**.
2. Copy **Project URL** and the **anon / public** key.
3. Paste both into `assets/js/config.js`:

```js
window.TW_CONFIG = {
  supabaseUrl: "https://abcdefghijkl.supabase.co",
  supabaseAnonKey: "eyJhbGciOi...",
  table: "site_content",
  rowId: "main"
};
```

The anon key is meant to be public: it is shipped to every browser and RLS is
what protects your data. **Never** paste the `service_role` key or the database
password into this file or anywhere else in the project.

## 5. First save

1. Deploy to Vercel as usual (or open `admin.html` from a local server).
2. Open `admin.html`, sign in with the email and password from step 2.
3. Until the first save, the site falls back to `content.json`. Make any edit
   in the editor — for example open **Site settings** and press **Save
   settings** — and the whole document is written to Supabase.
4. Reload the public site: the content now comes from the database.

From then on every **Save**, **Delete**, **Import** or **Reset** in the editor
updates the live site immediately — no redeploy, no downloaded file.

## How the code fits together

| file | job |
| --- | --- |
| `assets/js/config.js` | your project URL + anon key |
| `assets/js/store.js` | reads the document, saves it, uploads photos, signs in/out |
| `assets/js/media.js` | resizes picked photos, converts Google Drive links |
| `assets/js/site.js` | public pages: fetch Supabase → fall back to `content.json` → seed |
| `assets/js/admin.js` | the console: gate, dashboard, editors, saves straight to Supabase |
| `assets/css/style.css` | the public design system |
| `assets/css/admin.css` | the admin console design |
| `supabase/schema.sql` | table, grants, policies, admin allow-list |
| `supabase/storage.sql` | photo bucket + upload policies (optional) |

`content.json` is kept only as a fallback for the very first visit before any
row exists, or if Supabase is unreachable. Once the row exists it is never
used.

## Common problems

**"permission denied for table site_content"** — the API role has no `grant`
on the table. Supabase stopped exposing new `public` tables automatically
(new projects since 30 May 2026, existing projects since 30 Oct 2026), so RLS
policies alone are not enough. Re-run `schema.sql` (it includes the grants),
or just run:

```sql
grant usage on schema public to anon, authenticated;
grant select on public.site_content to anon, authenticated;
grant insert, update, delete on public.site_content to authenticated;
grant execute on function public.is_site_admin() to anon, authenticated;
```

**"new row violates row-level security policy"** — the grant is fine, but you
are signed in with an account that is not in `site_admins`. Check the email in
Authentication → Users, then run the last statement of `schema.sql` again.

**"Invalid login credentials"** — wrong password, or the user was created
without **Auto Confirm**. Reset the password from Authentication → Users.

**"Storage is not set up, so this photo is saved inside your content"** — the
`site-images` bucket is missing. Run `supabase/storage.sql`. The photo still
works; pages are just heavier until you do.

**A Google Drive photo does not appear** — the file must be shared as
*Anyone with the link*. Right-click the file → Share → change access, then
paste the link again.

**The site still shows the old content** — the visitor's browser cached the
page, or the save failed and the toast said so. Hard-refresh (Ctrl/Cmd + Shift
+ R). Check the row in **Table Editor → site_content**.

**Everyone can still sign up** — that is expected: readers need accounts.
Signing up only creates a `readers` row; every admin write is still checked
against `site_admins`, so a registered reader cannot touch your content. To
accept no new readers at all, turn *Allow new users to sign up* off in
Authentication → Sign In / Providers and the register form stops working.

## Page views (Traffic tab)

The admin console has a **Traffic** tab with **unique visitors** (genuine
people) for today, 7 days, 30 days, 90 days, 12 months and all time, plus
the most read pages, where readers came from and mobile vs desktop.

1. Supabase → **SQL Editor** → paste everything from
   [`supabase/analytics.sql`](supabase/analytics.sql) and press **Run**.
2. Open the admin console and click **Traffic**.
3. Load any page of the public site once — a number appears within a
   refresh.

How it stays private: every public page inserts one anonymous row into
`page_views` (path, referring site, device type, plus a per-browser
`visitor_id` uuid from localStorage). No cookies, no IP addresses, no user
profiles. Visitors can only insert; reading the log is restricted to your
signed-in admin account by row-level security, and the Traffic tab reads it
through the `page_view_report()` function, which counts **distinct
visitors** per period.

### Count still shows 0?

Check these in order — each one alone is enough to stop counting:

1. **`assets/js/config.js` is filled in.** If `supabaseUrl` still says
   `YOUR-PROJECT-REF`, nothing is ever logged. The live deployment and your
   local copy must both have the real URL and anon key.
2. **`assets/js/views.js` is deployed.** View the live page source and search
   for `views.js`. If it is missing, the new files were not uploaded.
3. **`supabase/analytics.sql` was re-run after this update** (it adds the
   `visitor_id` column). The tracker still logs without that column, but the
   unique-visitor count needs it.
4. **Run `supabase/check-analytics.sql`** in the SQL editor — it lists the row
   count, the newest rows, the columns, the policies, the grants, your admin
   email, and it does a test insert.
5. **Open the site in a normal (not private/blocked) browser tab** and look at
   the dev-tools Console for a `[TastyWorld] page view NOT counted` warning —
   it prints the exact Supabase error. `window.TW_VIEW_STATUS` in the console
   shows the last attempt.
6. **Ad blockers can block `*.supabase.co`.** Test one visit with the blocker
   disabled; especially common on mobile Safari/Firefox with tracking
   protection on.
7. **Look at the right period.** “Today” uses UTC midnight, so a late-evening
   visit can land on the next UTC day.

| File | What it does |
| --- | --- |
| `supabase/analytics.sql` | page view table, insert-only policy, admin report function |
| `supabase/check-analytics.sql` | read-only diagnostics when the count stays 0 |

---

# Reader accounts, recipe submissions and email

Everything below is one extra step on top of the setup above. Nothing here
changes how the public pages read content.

## 1. Run the accounts schema

SQL Editor → New query → paste [`supabase/accounts.sql`](supabase/accounts.sql)
→ **Run** (after `schema.sql`).

> **One run instead of four:** [`supabase/all-in-one.sql`](supabase/all-in-one.sql)
is `schema.sql` + `storage.sql` + `analytics.sql` + `accounts.sql` in the right
order. Paste that whole file into the SQL Editor and press **Run** once — that
is the normal setup for a fresh project. The separate files are still there for
later single-purpose re-runs.

It adds:

| table | what it holds |
| --- | --- |
| `readers` | one row per registered reader: name, email, email preferences, unsubscribe token |
| `recipe_submissions` | recipes readers send in, with `status` = `pending` / `approved` / `rejected` |
| `email_log` | a record of every email the site sent, visible only to you |

It also installs a trigger so a `readers` row is created automatically for
every new account, and `unsubscribe_reader(token)` for one-click opt-outs.

## 2. Turn on sign-ups

**Authentication → Sign In / Providers → Email**

* Keep **Enable email provider** on.
* Leave **Confirm email** on for real traffic (Supabase emails the link), or
  turn it off while you are testing.
* Password sign-up is what the "enter details manually" form uses.

**Authentication → Sign In / Providers → Google**

Supabase stores the Google client for the whole project, so the provider will
not switch on until both fields are filled. Flipping **Enable Sign in with
Google** first shows `At least one Client ID is required when Google sign-in is
enabled.` — that message just means the two boxes below it are still empty.
Get the values first, then flip the toggle.

1. Open <https://console.cloud.google.com> and pick (or create) a project.
   The project name does not matter; it is only the holder of the OAuth client.
2. **APIs & Services → OAuth consent screen**: choose **External**, fill in the
   app name (Tasty World), your support email and your developer email, then
   save. While the app is in **Testing**, add your own Gmail address under
   **Test users**, otherwise Google answers with `access_denied`. Publishing the
   consent screen later removes the test-user list and the 100-user cap.
3. **APIs & Services → Credentials → Create credentials → OAuth client ID**:
   * Application type: **Web application**
   * Name: `Tasty World — Supabase`
   * **Authorised JavaScript origins**: `https://aspezlwttignhprwurzx.supabase.co`
     and your site's address (`https://tastyworldblog.vercel.app`)
   * **Authorised redirect URI** (this exact one, no trailing slash):
     `https://aspezlwttignhprwurzx.supabase.co/auth/v1/callback`
   * Create, then copy the **Client ID** and **Client secret**.
4. Back in Supabase → **Authentication → Sign In / Providers → Google**: paste
   the Client ID into **Client IDs** and the secret into **Client Secret**, then
   flip **Enable Sign in with Google** on and **Save**. The error disappears on
   save because both fields are now filled.
5. Nothing to change in the code. `account.html` checks
   `GET /auth/v1/settings` on load, so the Google button turns itself on the
   moment the provider is enabled (and stays greyed out with a short note while
   it is off).

If you do not want Google sign-in yet, keep the toggle **off** and leave the two
fields empty — email + password sign-up works on its own, and the button simply
stays disabled with "Google sign-in has not been switched on for this site yet."
**Authentication → URL Configuration**

This site currently lives at `https://tastyworldblog.vercel.app`, so use that
exact address everywhere below. A custom domain is not required for any of it.

* **Site URL**: `https://tastyworldblog.vercel.app` — not `localhost`, and write
  `https` even though the browser may show the site over `http`. Supabase sends
  every email link and every Google return here unless the exact page is listed
  below. **If this still says `http://localhost:3000`, signing in with Google
  finishes on `localhost:3000` and the browser shows "localhost refused to
  connect" — nothing is wrong with the site, the fallback address is.**
* **Redirect URLs** (one per line):
  * `https://tastyworldblog.vercel.app/**`
  * `https://*.vercel.app/**` — covers the preview address Vercel gives each
    deployment
  * `http://localhost:3000/**` (only while testing on your own computer)

The site asks for `account.html` after Google/confirmations and
`reset-password.html` for password resets, so a `/**` entry covers both. A
`redirectTo` that is **not** in this list is silently ignored and Supabase falls
back to the Site URL — which is why the allow-list entries must match the domain
you actually browse.

Keep the Google Cloud **Authorised redirect URI** pointing at Supabase
(`https://aspezlwttignhprwurzx.supabase.co/auth/v1/callback`), not at your
Vercel address: Google returns to Supabase, and Supabase then bounces the reader
to `account.html` on your site.

## 3. Deliver real email

Supabase's built-in mailer is meant for testing (a few messages an hour).
Two things need a real provider: confirmation emails and the recipe/promotion
emails.

### If you have no domain yet (the case today)

`tastyworldblog.vercel.app` cannot be verified at Resend — the DNS records
belong to Vercel, not to you — so there are two honest choices:

1. **Launch on Supabase's own mailer (free, no domain).** Leave custom SMTP off.
   Confirmation and password-reset emails still arrive, sent from Supabase, at a
   few messages an hour — plenty while you are the only one signing up. The
   `send-email` function (section 4) stays undeployed, so recipe alerts and
   promotions stay silent; publishing a recipe still works and the admin toast
   says the function is not deployed.
2. **Buy the cheapest domain and keep hosting on Vercel.** A `.xyz`/`.site`/
   `.online` costs a few dollars a year, and you can either keep the Vercel
   address or add the domain to the Vercel project later. Only the domain's DNS
   is needed for email: add it in Resend → **Domains → Add domain**, paste the
   SPF/DKIM records at the registrar, wait for **Verified**, then follow the
   steps below. `MAIL_FROM` becomes `Tasty World <hello@your-domain>`.

Resend's `onboarding@resend.dev` works only for sending **to your own Resend
account address** — useful to watch one test email, never for readers.

### With a verified domain

1. Create a free account at <https://resend.com>, add and verify your sending
   domain, then create an **API key**.
2. **Project Settings → Authentication → SMTP Settings → Enable custom SMTP**:
   * Host `smtp.resend.com`, port `465`, username `resend`
   * Password: the Resend API key
   * Sender email: `hello@your-domain` (same verified domain), sender name:
     your site name
   Now confirmation and password emails come from your own domain.

## 4. Deploy the email function

The site is static, so the Resend key can never live in the browser. It goes in
a Supabase Edge Function instead.

1. **Edge Functions → Deploy a new function → Via Editor**, name it exactly
   `send-email`, and paste [`supabase/functions/send-email/index.ts`](supabase/functions/send-email/index.ts).
   (With the CLI: `supabase functions deploy send-email`.)
2. **Edge Functions → Secrets** (or `supabase secrets set`) add:

   | secret | value |
   | --- | --- |
   | `RESEND_API_KEY` | your Resend API key |
   | `MAIL_FROM` | `Tasty World <hello@your-domain>` — the address must sit on the domain verified in Resend, not a Gmail address |
   | `SITE_URL` | `https://tastyworldblog.vercel.app` — used for links and the unsubscribe URL |

   `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are provided by Supabase
   automatically; never copy them into the project.
3. Redeploy the function after adding secrets.

The function checks that the caller is a signed-in admin before sending
anything, and it only ever emails people in `public.readers`.

**`Failed to send a request to the Edge Function`** in the admin console means
the browser could not reach the function at all — almost always because it has
not been deployed yet, or because its name is not exactly `send-email`. The
recipe or promotion is still saved; only the email is missing. Check, in order:

1. **Edge Functions** lists `send-email` with a green **Deployed** state.
2. The name matches `sendEmailFunction` in `assets/js/config.js` (default
   `send-email`), no spaces or capitals.
3. **Verify JWT** stays **on** — the admin console sends the signed-in session
   token automatically, so this is safe and keeps strangers out.
4. The function has `RESEND_API_KEY` and `MAIL_FROM` in **Edge Functions →
   Secrets**, then redeploy so the new values are picked up.
5. An ad-blocker or privacy extension can also block `*.supabase.co/functions/`;
   try the admin in a private window with extensions off.

When the function is deployed but Resend refuses the mail, the console shows
Resend's own message (for example an unverified sending domain) instead.

## 5. What sends what

| moment | who gets it |
| --- | --- |
| You publish a new recipe (or approve a reader's) | everyone with *New recipe alerts* on |
| You press **Send email** in **Subscribers** | the audience you pick — everyone, promotions-only or recipe-alerts-only |
| Anyone clicks *Unsubscribe* in a footer | both email types are switched off for that address |

A reader can turn either type off, or back on, from their account page.

## 6. Approving a reader's recipe

1. A reader signs in, opens **Send a recipe**, fills the form → the row is
   saved with `status = 'pending'`.
2. In the admin console, open **Submissions**. The sidebar shows a count of
   what is waiting.
3. **Approve & publish** adds it to the top of the recipe library with
   "Recipe by <their name>" on the page, marks the submission approved and
   emails subscribers. **Decline…** asks for a short note, which the reader
   sees on their account page.

Approved recipes are ordinary recipes — edit or delete them under **Recipes**
like any other.

## 7. Files added for this

| file | job |
| --- | --- |
| `account.html` | register with Google or email, sign in, email preferences, my submissions |
| `submit-recipe.html` | the reader's recipe form |
| `unsubscribe.html` | one-click opt-out target for every email |
| `assets/js/auth.js` | shared account helpers + the header "Sign in" label |
| `assets/js/account.js` | register / sign in / account page |
| `assets/js/submit.js` | recipe submission form |
| `assets/js/unsubscribe.js` | the unsubscribe page |
| `assets/js/admin-readers.js` | admin Submissions and Subscribers tabs |
| `assets/css/auth.css`, `assets/css/admin-readers.css` | their styles |
| `supabase/accounts.sql` | tables, trigger, RLS, unsubscribe RPC |
| `supabase/functions/send-email/index.ts` | the Resend email function |
| `supabase/all-in-one.sql` | every SQL file above, in order, for a single **Run** |
| `reset-password.html` | the page the reset email link opens |
| `assets/js/reset-password.js` | sets the new password on that page |

## 8. If something does not work

| symptom | cause |
| --- | --- |
| "Continue with Google" returns to a blank page | redirect URL missing in Supabase → URL Configuration |
| Google shows `400 … provider is not enabled` | the Google provider toggle is off → Authentication → Sign In / Providers → Google |
| After picking a Google account the browser says **localhost refused to connect** | Supabase → Authentication → URL Configuration still has `http://localhost:3000` as Site URL, or your real domain is missing from Redirect URLs (see section 2) |
| Publishing a recipe shows `Failed to send a request to the Edge Function` | `send-email` is not deployed (or named differently) — Edge Functions → Deploy a new function (section 4). The recipe itself saved |
| Supabase says `At least one Client ID is required when Google sign-in is enabled` | Client ID / Client Secret boxes are empty — create an OAuth client in Google Cloud Console and paste both before enabling (see section 2) |
| Google page shows `Error 400: redirect_uri_mismatch` | the redirect URI in Google must be exactly `https://aspezlwttignhprwurzx.supabase.co/auth/v1/callback` |
| Google page shows `Access blocked … access_denied` | app is still in Testing → add your Gmail under OAuth consent screen → Test users |
| Confirmation link verifies the user but shows "Email link is invalid or has expired" | the link was opened twice or a mail scanner opened it first; the page now offers a fresh link |
| Confirmation link lands on `localhost` or a browser error | the deployed domain is missing from **Redirect URLs**, or **Site URL** still points at localhost |
| "Accounts are not switched on yet" | `assets/js/config.js` still has placeholder values |
| "The form could not save yet" on submit | `supabase/accounts.sql` has not been run |
| Admin → Submissions is empty but a reader sent one | the reader is signed in under a different email; check `select * from public.recipe_submissions;` |
| Send email says "not configured yet" | `RESEND_API_KEY` / `MAIL_FROM` missing from the function's secrets |
| Send email says "not a site admin" | your account is in `site_admins`? Check `select * from public.site_admins;` |
| Emails arrive in spam | verify the sending domain in Resend and keep custom SMTP enabled |

---

## 9. Forgotten passwords

A reader who forgets the password resets it themselves — no email to you.

1. On `account.html` there is a **Forgot your password?** link under the
   password field (and `account.html?mode=reset` opens it directly).
2. They type their email. Supabase sends a **Reset Password** email with a
   one-time link that lands on `reset-password.html`.
3. There they type a new password twice; it is saved and they sign in again.

What has to be true for that to work:

* **Authentication → URL Configuration → Redirect URLs** includes
  `https://tastyworldblog.vercel.app/**` (and `http://localhost:3000/**` while
  testing). If the link returns to the wrong page, this is the cause.
* Email delivery is arranged as in section 3. Supabase's built-in mailer is fine
  without a domain, but sends only a handful of messages an hour.
* The **Reset Password** template exists under Authentication → Email
  Templates; the default one is fine. Keep `{{ .ConfirmationURL }}` in it.

Clicking the same link twice shows "That link has expired" — that is correct,
the page asks for a fresh link instead.

## 10. Confirming a new account

1. The reader signs up on `account.html`; Supabase sends the **Confirm signup**
   email. The site says "Almost there — check your inbox" on screen.
2. The link returns to `account.html` with a one-time session in the URL. The
   page waits for that session, then shows the signed-in account with a green
   **"Your email is confirmed"** banner. No second sign-in needed.
3. A link that was already used, has expired, or was pre-opened by a mail
   scanner comes back with an error. The page no longer shows a blank form: it
   explains that, and has a **Send a new confirmation link** box so the reader
   can get a fresh one without signing up again.

If step 2 lands on the wrong page or a browser error, fix **Site URL** and
**Redirect URLs** as described in section 2 — that is the only cause.

## 11. Saved recipes, products and reader photos

Two reader features ship with the site and both need SQL you may not have run
since they were added.

**Save to my account.** Every recipe card, recipe page and shop card has a
**Save** button. Signed out, it sends the reader to create an account and then
straight back to the page they were on. Signed in, it writes one row to
`public.saved_items` and the bookmark fills in. `account.html` lists them under
**Saved for later**, with a **Remove** button and a link back to the item.

**Food photos with a submission.** `submit-recipe.html` now takes up to three
photos from the reader's phone (resized in the browser to 1600px, roughly
200 KB each). They upload to the public `reader-photos` bucket inside a folder
named after the reader's user id, so nobody can write into someone else's
folder. The submission keeps them in `recipe_submissions.photos`, and the admin
console shows the thumbnails in the submission card — approving it uses the
first photo as the published recipe's image.

To switch both on, run these once in the SQL editor (or re-run the whole
`supabase/all-in-one.sql`, which now includes them):

* `supabase/storage.sql` — adds the `reader-photos` bucket and its policies
* `supabase/accounts.sql` — adds `saved_items`, the `photos` column and its
  policies

**If you see “could not find the 'photos' column of 'recipe_submissions' in the schema cache”**, the column is missing: `create table if not exists` in the SQL file does nothing to a table you already had. Run this short block in the SQL editor — it adds the column and makes the API pick it up immediately:

```sql
alter table public.recipe_submissions
  add column if not exists photos text[] not null default '{}';

notify pgrst, 'reload schema';
```

Re-running `supabase/accounts.sql` (or `supabase/all-in-one.sql`) does the same thing now, because the file includes that line.

Check that it worked:

```sql
select table_name from information_schema.tables
 where table_schema = 'public' and table_name in ('saved_items', 'recipe_submissions');

select id, public from storage.buckets where id in ('site-images', 'reader-photos');
```

Notes:

* A saved item stores its own title, image and link, so renaming a recipe later
  does not empty the reader's list.
* The `reader-photos` bucket is public for **reading** (a published recipe has
  to show its photo). Writing is limited to the signed-in reader's own folder,
  and you can delete anything there as the admin.
* Without `storage.sql` the form still works — the reader sees
  "Photo uploads are not switched on yet" and can paste a photo link instead.
* Without `saved_items`, the Save button reports that it could not save; run
  `accounts.sql` and reload.

## 12. Notifications on the reader's account

Every time a recipe or a product is published, the reader now sees it in their
account as well as in their inbox. Nothing is emailed from this — it is the
in-account bell.

* **Where it shows.** `account.html` has a **Notifications** card at the top of
  the main column, with an unread count, the item's photo and title, a
  **Mark all read** button, and a link straight to the recipe or the shop.
  Clicking a notice marks that one read.
* **When it is written.** Publishing a reader's submission from **Readers →
  approve** writes one notice per reader. Adding a **new recipe** or a **new
  product** in the admin console does the same. Editing an existing one does
  not, so readers are not told about a typo fix.
* **Who can write them.** Only the admin. The `notify_readers()` function is
  `security definer` with an `is_site_admin()` check inside, and readers can
  only select and tick off rows where `user_id = auth.uid()`.

Run `supabase/accounts.sql` once (or the whole `supabase/all-in-one.sql`): it
adds `public.notifications` and the `notify_readers()` function.

Check that it worked:

```sql
select count(*) from public.notifications;

select proname from pg_proc where proname = 'notify_readers';
```

Notes:

* A reader who signs up after a recipe was published does not get the old
  notices — only the ones written while their account exists.
* If the table is missing the site still works: the Notifications card simply
  shows "No news yet", and the admin sees a toast telling them to run
  `supabase/accounts.sql`.
* Emails are separate. A reader with **New recipe alerts** switched off still
  gets the in-account notice; that is deliberate, so nothing is lost.

## 13. Scheduling a recipe, and who can open the admin console

**Schedule a recipe.** In **Recipes → New/Edit recipe**, the *Publish at* field
takes a date and a time. Leave it empty and the recipe publishes immediately;
fill it in and the recipe is saved but hidden until that minute.

* The public pages filter on `publishAt`, so the recipe appears **by itself** at
  the scheduled time — the browser does the check, so nobody has to be online
  and there is nothing to deploy.
* A scheduled recipe is left out of the home page, the library, search, the
  related lists and the "recipe by slug" fallback. Opening its link early shows
  "Not published yet".
* The admin list marks it **scheduled 12/12/2026, 6:00 pm**.
* When the minute passes, the console writes the reader notifications
  (`notifications` table) the next time it is open — the same sweep runs once a
  minute while the console tab is open. Readers' account pages then show the
  new recipe like any other publish.
* Editing the date re-arms the announcement, so moving a recipe does not notify
  twice; editing the text without touching the date does not notify at all.

**Only an admin can open the console.** `admin.html` asks the database
(`is_site_admin()`) after sign-in and refuses everyone else, even with a valid
reader login:

* `public.site_admins` holds the allow-list. It has no grants and no insert
  policy, so the browser cannot add to it — only the SQL editor (or the service
  role) can.
* The SQL files no longer copy the user list into `site_admins`. To make an
  account an admin, add that one email by hand:

```sql
insert into public.site_admins (email) values ('you@example.com')
on conflict (email) do nothing;
```

* Readers registering through `account.html` are only ever readers: their row
  goes to `public.readers`, and every write to `site_content` is refused by
  row-level security.
* `admin.html` is `noindex, nofollow` and is not linked from the site, but the
  gate + RLS are what actually protect it.
