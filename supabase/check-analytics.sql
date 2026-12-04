-- ============================================================
-- Tasty World — analytics health check
-- Run this in Supabase → SQL Editor when the visitor count stays 0.
-- Every query is read-only and safe. Run them one block at a time.
-- ============================================================

-- 1) Does the table exist, and how many rows are in it?
select count(*) as total_rows,
       count(distinct visitor_id) as unique_visitors,
       min(created_at) as first_row,
       max(created_at) as last_row
from public.page_views;

-- 2) Are visits actually arriving? (newest first)
select id, path, visitor_id, referrer, device, created_at
from public.page_views
order by created_at desc
limit 20;

-- 3) Does the table have the right columns (visitor_id must be there)?
select column_name, data_type
from information_schema.columns
where table_schema = 'public' and table_name = 'page_views'
order by ordinal_position;

-- 4) Are the policies in place? Expect:
--    "anyone can record a visit"  → INSERT → {anon, authenticated}
--    "admin can read visits"      → SELECT → {authenticated}
select policyname, cmd, roles::text, qual, with_check
from pg_policies
where schemaname = 'public' and tablename = 'page_views';

-- 5) Do anon and authenticated have INSERT permission?
select grantee, privilege_type
from information_schema.role_table_grants
where table_schema = 'public' and table_name = 'page_views'
order by grantee, privilege_type;

-- 6) Is your admin email registered? (needed for the report function)
select email, created_at from public.site_admins;

-- 7) Does the report function run? (run while signed in to the admin site
--    is not required here — the SQL editor runs as the database owner)
select public.page_view_report(0) as all_time_report;

-- 8) Manual test insert — proves the table accepts rows.
--    Comment it back out afterwards; it adds one fake visit.
insert into public.page_views (path, referrer, device)
values ('/sql-editor-test', '', 'desktop');

select count(*) as rows_after_test from public.page_views;
