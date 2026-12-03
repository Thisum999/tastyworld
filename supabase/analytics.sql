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
