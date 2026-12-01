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
3. Left sidebar → **Authentication** → **Sign In / Providers** → turn
   **Allow new users to sign up** **off**. Only your account should exist.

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

**Everyone can still sign up** — turn off *Allow new users to sign up* in
Authentication → Sign In / Providers. Even then, RLS would reject their
writes, but closing signups keeps the user list clean.

## Page views (Traffic tab)

The admin console has a **Traffic** tab with views for today, 7 days,
30 days, 90 days, 12 months and all time, plus the most read pages,
where readers came from and mobile vs desktop.

1. Supabase → **SQL Editor** → paste everything from
   [`supabase/analytics.sql`](supabase/analytics.sql) and press **Run**.
2. Open the admin console and click **Traffic**.
3. Load any page of the public site once — a number appears within a
   refresh.

How it stays private: every public page inserts one anonymous row into
`page_views` (path, referring site, device type). No cookies, no IP
addresses, no visitor ids. Visitors can only insert; reading the log is
restricted to your signed-in admin account by row-level security, and the
Traffic tab reads it through the `page_view_report()` function.

| File | What it does |
| --- | --- |
| `supabase/analytics.sql` | page view table, insert-only policy, admin report function |
