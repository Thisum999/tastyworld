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
