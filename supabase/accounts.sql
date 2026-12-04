-- ============================================================
-- Tasty World — reader accounts, recipe submissions & email log
-- Run this once in the Supabase SQL Editor, AFTER supabase/schema.sql.
-- Safe to run again.
--
-- Adds:
--   public.readers            one row per registered reader (name, email, email prefs)
--   public.recipe_submissions recipes written by readers, waiting for your approval
--   public.email_log          a record of every email the site has sent
--   public.saved_items        recipes and products a reader saved to their account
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
-- The bookmark on a recipe or a product. One row per reader per item, so
-- clicking Save twice never duplicates anything.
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

-- After running this file you should see five tables and one trigger:
--   select table_name from information_schema.tables
--    where table_schema = 'public' order by table_name;
--   select tgname from pg_trigger where tgname = 'on_auth_user_created';
