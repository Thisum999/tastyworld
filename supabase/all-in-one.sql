-- ============================================================
-- Tasty World — everything, in one run
--
-- Supabase → SQL Editor → New query → paste this whole file → Run.
--
-- It is exactly these four files, in the order they must run:
--   1. schema.sql     content table, admin allow-list, RLS
--   2. storage.sql    public site-images bucket + upload rules
--   3. analytics.sql  page_views + unique visitor report
--   4. accounts.sql   readers, recipe_submissions, email_log, trigger
--
-- Every statement is safe to run again, so re-running the whole file is fine.
-- Before you run it: create your own login in Authentication → Users and tick
-- "Auto Confirm User", then put that address in the site_admins line in
-- section 1 — only emails you add by hand can open the admin console.
-- ============================================================


-- ============================================================
-- 1. schema.sql
-- ============================================================
-- ============================================================
-- Tasty World — Supabase schema
-- Run this once in the Supabase SQL Editor (Dashboard → SQL Editor → New query).
-- Safe to run again: it drops and recreates the policies.
-- ============================================================

-- One row holding the whole site document: settings, recipes, articles, products.
create table if not exists public.site_content (
  id         text primary key,
  doc        jsonb not null,
  updated_at timestamptz not null default now()
);

alter table public.site_content enable row level security;

-- ---------- grants ----------
-- Supabase no longer exposes new tables in `public` to the Data API on their
-- own (default for new projects since 30 May 2026, applied to existing
-- projects on 30 Oct 2026). Without these GRANTs every read and write fails
-- with 42501 "permission denied for table site_content" *before* row-level
-- security is ever consulted, so policies alone are not enough.
-- What each role gets:
--   anon          → read the content (public pages)
--   authenticated → read, insert, update, delete (RLS then limits it to admins)
grant usage on schema public to anon, authenticated;
grant select on public.site_content to anon, authenticated;
grant insert, update, delete on public.site_content to authenticated;
-- public.site_admins deliberately gets no grant: only is_site_admin() reads it.

-- The allow-list of admin accounts. Only the SQL editor / service role can
-- read it, so it is never exposed through the public API.
create table if not exists public.site_admins (
  email text primary key
);

alter table public.site_admins enable row level security;

-- True only for the email addresses in site_admins.
-- security definer so it can read site_admins while the caller cannot.
create or replace function public.is_site_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.site_admins a
    where lower(a.email) = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;

-- The policies call this function, so the API roles need EXECUTE on it.
grant execute on function public.is_site_admin() to anon, authenticated;

-- ---------- policies ----------
drop policy if exists "public can read content" on public.site_content;
create policy "public can read content"
  on public.site_content
  for select
  to anon, authenticated
  using (true);

drop policy if exists "admin can insert content" on public.site_content;
create policy "admin can insert content"
  on public.site_content
  for insert
  to authenticated
  with check (public.is_site_admin());

drop policy if exists "admin can update content" on public.site_content;
create policy "admin can update content"
  on public.site_content
  for update
  to authenticated
  using (public.is_site_admin())
  with check (public.is_site_admin());

drop policy if exists "admin can delete content" on public.site_content;
create policy "admin can delete content"
  on public.site_content
  for delete
  to authenticated
  using (public.is_site_admin());

-- ---------- register your admin account ----------
-- Only the address you type here becomes an admin. Nothing is copied from the
-- user list, so there is no "first account wins" rule and a reader who signs
-- up can never become an admin by accident.
-- Run this once AFTER creating your user in Authentication → Users, with your
-- own email: edit the address, then run the statement on its own line.
-- insert into public.site_admins (email) values ('you@example.com')
--   on conflict (email) do nothing;

-- Add a second admin later, one at a time, in the SQL editor:
-- insert into public.site_admins (email) values ('second-admin@example.com');


-- ============================================================
-- 2. storage.sql
-- ============================================================
-- ============================================================
-- Tasty World — photo uploads (Supabase Storage)
-- Run once in the SQL Editor, after schema.sql.
--
-- Optional: without this the admin still works — a photo picked from
-- your computer is compressed and stored inside the content document
-- instead. With it, photos live in Storage, the document stays tiny and
-- pages load much faster.
-- ============================================================

-- A public bucket for site photos: everyone can view, only you can write.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'site-images',
  'site-images',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update
  set public = true,
      file_size_limit = 5242880,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

-- ---------- policies on storage.objects ----------
drop policy if exists "site images are public" on storage.objects;
create policy "site images are public"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'site-images');

drop policy if exists "admin uploads site images" on storage.objects;
create policy "admin uploads site images"
  on storage.objects
  for insert
  to authenticated
  with check (bucket_id = 'site-images' and public.is_site_admin());

drop policy if exists "admin updates site images" on storage.objects;
create policy "admin updates site images"
  on storage.objects
  for update
  to authenticated
  using (bucket_id = 'site-images' and public.is_site_admin())
  with check (bucket_id = 'site-images' and public.is_site_admin());

drop policy if exists "admin deletes site images" on storage.objects;
create policy "admin deletes site images"
  on storage.objects
  for delete
  to authenticated
  using (bucket_id = 'site-images' and public.is_site_admin());

-- ---------- reader food photos ----------
-- Photos uploaded with a recipe submission. Public to read, writable only
-- inside the reader's own folder: <their user id>/<file name>.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'reader-photos',
  'reader-photos',
  true,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp', 'image/gif']
)
on conflict (id) do update
  set public = true,
      file_size_limit = 5242880,
      allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

drop policy if exists "reader photos are public" on storage.objects;
create policy "reader photos are public"
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'reader-photos');

drop policy if exists "readers upload their own photos" on storage.objects;
create policy "readers upload their own photos"
  on storage.objects
  for insert
  to authenticated
  with check (
    bucket_id = 'reader-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "readers replace their own photos" on storage.objects;
create policy "readers replace their own photos"
  on storage.objects
  for update
  to authenticated
  using (
    bucket_id = 'reader-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'reader-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "readers delete their own photos" on storage.objects;
create policy "readers delete their own photos"
  on storage.objects
  for delete
  to authenticated
  using (
    bucket_id = 'reader-photos'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists "admin deletes reader photos" on storage.objects;
create policy "admin deletes reader photos"
  on storage.objects
  for delete
  to authenticated
  using (bucket_id = 'reader-photos' and public.is_site_admin());


-- ============================================================
-- 3. analytics.sql
-- ============================================================
-- ============================================================
-- Tasty World — page view counter
-- Run once in the Supabase SQL Editor, after schema.sql.
--
-- Every public page records one row when it loads. The rows are
-- anonymous on purpose: no cookies, no IP address, no user id — just
-- the path, the referring site and a rough device type. A per-browser
-- visitor_id (uuid from localStorage) lets the report count GENUINE
-- visitors — unique people — instead of raw page loads.
--
-- Visitors may only INSERT. Reading the log is limited to your signed-in
-- admin account, and the admin console reads it through the
-- page_view_report() function below (one round trip per period).
-- ============================================================

create table if not exists public.page_views (
  id         bigserial primary key,
  path       text not null default '/',
  referrer   text not null default '',
  device     text not null default 'desktop',
  created_at timestamptz not null default now(),
  constraint page_views_path_len check (char_length(path) between 1 and 300),
  constraint page_views_ref_len check (char_length(referrer) <= 120),
  constraint page_views_device_len check (char_length(device) <= 20)
);

create index if not exists page_views_created_at_idx on public.page_views (created_at desc);

-- Per-browser unique visitor id (uuid). One browser = one visitor; a
-- visitor with many page loads in a period still counts once.
alter table public.page_views add column if not exists visitor_id uuid;

alter table public.page_views enable row level security;

-- ---------- grants ----------
-- New Supabase projects do not expose `public` tables to the Data API
-- until they are granted, so these are required as well as the policies.
grant usage on schema public to anon, authenticated;
grant insert on public.page_views to anon, authenticated;
grant select on public.page_views to authenticated;
grant usage, select on sequence public.page_views_id_seq to anon, authenticated;

-- ---------- policies ----------
drop policy if exists "anyone can record a visit" on public.page_views;
create policy "anyone can record a visit"
  on public.page_views
  for insert
  to anon, authenticated
  with check (true);

drop policy if exists "admin can read visits" on public.page_views;
create policy "admin can read visits"
  on public.page_views
  for select
  to authenticated
  using (public.is_site_admin());

-- ---------- report ----------
-- One call returns everything the Traffic tab needs for a period:
-- p_days = 1 today, 7, 30, 90, 365, or 0 for all time.
create or replace function public.page_view_report(p_days integer default 30)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, pg_temp
as $$
declare
  v_since timestamptz;
  v_result jsonb;
begin
  if not public.is_site_admin() then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  v_since := case
    when coalesce(p_days, 0) <= 0 then '1970-01-01 00:00:00+00'::timestamptz
    else now() - make_interval(days => least(greatest(p_days, 1), 3650))
  end;

  select jsonb_build_object(
    'period', least(greatest(coalesce(p_days, 0), 0), 3650),
    'total',    (select count(distinct visitor_id) from public.page_views where created_at >= v_since),
    'today',    (select count(distinct visitor_id) from public.page_views where created_at >= date_trunc('day', now())),
    'last7',    (select count(distinct visitor_id) from public.page_views where created_at >= now() - interval '7 days'),
    'last30',   (select count(distinct visitor_id) from public.page_views where created_at >= now() - interval '30 days'),
    'allTime',  (select count(distinct visitor_id) from public.page_views),
    'firstSeen',(select min(created_at) from public.page_views),
    'lastSeen', (select max(created_at) from public.page_views),
    'byDay', coalesce((
      select jsonb_agg(jsonb_build_object('day', d, 'views', v) order by d)
      from (
        select to_char(date_trunc('day', created_at at time zone 'UTC'), 'YYYY-MM-DD') as d,
               count(distinct visitor_id)::int as v
        from public.page_views
        where created_at >= v_since
        group by 1
      ) z
    ), '[]'::jsonb),
    'byHour', coalesce((
      select jsonb_agg(jsonb_build_object('hour', h, 'views', v) order by h)
      from (
        select extract(hour from created_at at time zone 'UTC')::int as h, count(distinct visitor_id)::int as v
        from public.page_views
        where created_at >= v_since
        group by 1
      ) z
    ), '[]'::jsonb),
    'byPath', coalesce((
      select jsonb_agg(jsonb_build_object('path', p, 'views', v) order by v desc, p)
      from (
        select path as p, count(distinct visitor_id)::int as v
        from public.page_views
        where created_at >= v_since
        group by 1
        order by v desc
        limit 10
      ) z
    ), '[]'::jsonb),
    'byReferrer', coalesce((
      select jsonb_agg(jsonb_build_object('source', r, 'views', v) order by v desc, r)
      from (
        select coalesce(nullif(referrer, ''), 'direct') as r, count(distinct visitor_id)::int as v
        from public.page_views
        where created_at >= v_since
        group by 1
        order by v desc
        limit 8
      ) z
    ), '[]'::jsonb),
    'byDevice', coalesce((
      select jsonb_agg(jsonb_build_object('device', dv, 'views', v) order by v desc)
      from (
        select coalesce(nullif(device, ''), 'desktop') as dv, count(distinct visitor_id)::int as v
        from public.page_views
        where created_at >= v_since
        group by 1
      ) z
    ), '[]'::jsonb)
  ) into v_result;

  return v_result;
end;
$$;

grant execute on function public.page_view_report(integer) to authenticated;


-- ============================================================
-- 4. accounts.sql
-- ============================================================
-- ============================================================
-- Tasty World — reader accounts, recipe submissions & email log
-- Run this once in the Supabase SQL Editor, AFTER supabase/schema.sql.
-- Safe to run again.
--
-- Adds:
--   public.readers            one row per registered reader (name, email, email prefs)
--   public.recipe_submissions recipes written by readers, waiting for your approval
--   public.email_log          a record of every email the site has sent
--   public.unsubscribe_reader(token)  one-click unsubscribe, callable without signing in
-- ============================================================

-- ---------- 1. readers ----------
create table if not exists public.readers (
  id                 uuid primary key references auth.users(id) on delete cascade,
  email              text,
  name               text,
  notify_new_recipes boolean not null default true,
  marketing_opt_in   boolean not null default true,
  notify_token       uuid not null default gen_random_uuid(),
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

create index if not exists readers_created_idx on public.readers (created_at desc);

alter table public.readers enable row level security;

grant select, insert, update on public.readers to authenticated;
grant select, insert, update on public.readers to service_role;

drop policy if exists "readers read their own profile" on public.readers;
create policy "readers read their own profile"
  on public.readers
  for select
  to authenticated
  using (auth.uid() = id or public.is_site_admin());

drop policy if exists "readers create their own profile" on public.readers;
create policy "readers create their own profile"
  on public.readers
  for insert
  to authenticated
  with check (auth.uid() = id);

drop policy if exists "readers update their own profile" on public.readers;
create policy "readers update their own profile"
  on public.readers
  for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- Every new auth user (email/password or Google) gets a reader row here,
-- with the name Google or the sign-up form supplied.
create or replace function public.handle_new_reader()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  insert into public.readers (id, email, name)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(
      new.raw_user_meta_data ->> 'full_name',
      new.raw_user_meta_data ->> 'name',
      ''
    )
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_reader();

-- ---------- 2. recipe submissions ----------
create table if not exists public.recipe_submissions (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  author_name  text,
  author_email text,
  title        text not null,
  category     text,
  time         text,
  serves       text,
  difficulty   text,
  excerpt      text,
  image_url    text,
  photos       text[] not null default '{}',
  ingredients  text not null,
  steps        text not null,
  notes        text,
  status       text not null default 'pending'
               check (status in ('pending', 'approved', 'rejected')),
  admin_note   text,
  recipe_id    text,
  created_at   timestamptz not null default now(),
  reviewed_at  timestamptz
);

create index if not exists recipe_submissions_status_idx
  on public.recipe_submissions (status, created_at desc);
create index if not exists recipe_submissions_user_idx
  on public.recipe_submissions (user_id, created_at desc);

-- Reader food photos. "create table if not exists" above does nothing on a
-- table you made earlier, so this line is what actually adds the column to an
-- existing project. Safe to run again and again.
alter table public.recipe_submissions
  add column if not exists photos text[] not null default '{}';

alter table public.recipe_submissions enable row level security;

grant select, insert on public.recipe_submissions to authenticated;
grant select, insert, update, delete on public.recipe_submissions to service_role;
grant update on public.recipe_submissions to authenticated;

-- A reader may only file a pending submission as themselves.
drop policy if exists "readers submit their own recipe" on public.recipe_submissions;
create policy "readers submit their own recipe"
  on public.recipe_submissions
  for insert
  to authenticated
  with check (auth.uid() = user_id and status = 'pending');

-- A reader sees their own submissions; you see every one of them.
drop policy if exists "own submissions or admin" on public.recipe_submissions;
create policy "own submissions or admin"
  on public.recipe_submissions
  for select
  to authenticated
  using (auth.uid() = user_id or public.is_site_admin());

-- Only you can approve, reject or edit a submission.
drop policy if exists "admin reviews submissions" on public.recipe_submissions;
create policy "admin reviews submissions"
  on public.recipe_submissions
  for update
  to authenticated
  using (public.is_site_admin())
  with check (public.is_site_admin());

drop policy if exists "admin deletes submissions" on public.recipe_submissions;
create policy "admin deletes submissions"
  on public.recipe_submissions
  for delete
  to authenticated
  using (public.is_site_admin());

-- ---------- 3. email log ----------
create table if not exists public.email_log (
  id         uuid primary key default gen_random_uuid(),
  kind       text not null default 'promotion',
  subject    text not null,
  recipients integer not null default 0,
  failed     integer not null default 0,
  status     text not null default 'sent',
  detail     text,
  sent_by    text,
  created_at timestamptz not null default now()
);

create index if not exists email_log_created_idx on public.email_log (created_at desc);

alter table public.email_log enable row level security;

grant select on public.email_log to authenticated;
grant select, insert on public.email_log to service_role;

drop policy if exists "admin reads the email log" on public.email_log;
create policy "admin reads the email log"
  on public.email_log
  for select
  to authenticated
  using (public.is_site_admin());

-- ---------- 4. one-click unsubscribe ----------
-- Called by unsubscribe.html with the token from the email footer. Works
-- without signing in, and only ever turns email off.
create or replace function public.unsubscribe_reader(p_token uuid)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  changed integer;
begin
  update public.readers
     set notify_new_recipes = false,
         marketing_opt_in = false,
         updated_at = now()
   where notify_token = p_token;
  get diagnostics changed = row_count;
  return changed > 0;
end;
$$;

grant execute on function public.unsubscribe_reader(uuid) to anon, authenticated;

-- ---------- 5. saved recipes & products ----------
-- The bookmark on a recipe or a product: one row per reader per item.
create table if not exists public.saved_items (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  item_type  text not null check (item_type in ('recipe', 'product')),
  item_id    text not null,
  title      text,
  image      text,
  url        text,
  created_at timestamptz not null default now(),
  unique (user_id, item_type, item_id)
);

create index if not exists saved_items_user_idx
  on public.saved_items (user_id, created_at desc);

alter table public.saved_items enable row level security;

grant select, insert, delete on public.saved_items to authenticated;
grant select, insert, delete on public.saved_items to service_role;

drop policy if exists "readers read their saved items" on public.saved_items;
create policy "readers read their saved items"
  on public.saved_items
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "readers save their own items" on public.saved_items;
create policy "readers save their own items"
  on public.saved_items
  for insert
  to authenticated
  with check (auth.uid() = user_id);

drop policy if exists "readers remove their saved items" on public.saved_items;
create policy "readers remove their saved items"
  on public.saved_items
  for delete
  to authenticated
  using (auth.uid() = user_id);

-- ---------- 6. notifications ----------
-- A quiet feed on the reader's account page: every published recipe or shop
-- pick writes one row per reader. Readers only ever see and tick off their own
-- rows; only the site admin can write them.
create table if not exists public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  kind       text not null default 'recipe' check (kind in ('recipe', 'product', 'note')),
  title      text not null,
  body       text,
  url        text,
  image      text,
  read_at    timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists notifications_user_idx
  on public.notifications (user_id, created_at desc);

alter table public.notifications enable row level security;

grant select, update on public.notifications to authenticated;
grant select, insert, update, delete on public.notifications to service_role;

drop policy if exists "readers read their notifications" on public.notifications;
create policy "readers read their notifications"
  on public.notifications
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "readers tick off their notifications" on public.notifications;
create policy "readers tick off their notifications"
  on public.notifications
  for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Publishing a recipe or a product calls this once: it writes the same notice
-- to every reader's account. Security definer, because the admin's session has
-- to insert rows for other people — the admin check happens here.
create or replace function public.notify_readers(
  p_kind  text,
  p_title text,
  p_body  text default null,
  p_url   text default null,
  p_image text default null
) returns integer
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  sent integer := 0;
begin
  if not public.is_site_admin() then
    raise exception 'Only the site admin can send notifications';
  end if;
  if coalesce(btrim(p_title), '') = '' then
    return 0;
  end if;
  insert into public.notifications (user_id, kind, title, body, url, image)
  select r.id,
         case when p_kind in ('recipe', 'product', 'note') then p_kind else 'recipe' end,
         p_title, p_body, p_url, p_image
    from public.readers r;
  get diagnostics sent = row_count;
  return sent;
end;
$$;

grant execute on function public.notify_readers(text, text, text, text, text) to authenticated;

-- ---------- 7. quick check ----------
-- Make PostgREST notice the new tables and column straight away, otherwise the
-- API keeps answering "could not find the 'photos' column ... schema cache".
notify pgrst, 'reload schema';

-- After running this file you should see eight tables and one trigger:
--   select table_name from information_schema.tables
--    where table_schema = 'public' order by table_name;
--   select tgname from pg_trigger where tgname = 'on_auth_user_created';


-- ============================================================
-- Done. This last query shows what you should now have:
-- eight tables and the on_auth_user_created trigger.
-- ============================================================
select table_name
  from information_schema.tables
 where table_schema = 'public'
 order by table_name;

select tgname as trigger_name
  from pg_trigger
 where tgname = 'on_auth_user_created';
