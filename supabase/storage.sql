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
