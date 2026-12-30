-- ============================================================
-- Rental Era Ctown — Row Level Security (RLS) policies
-- ------------------------------------------------------------
-- The backend talks to Supabase with the SERVICE_ROLE key, which
-- bypasses RLS. All public/frontend data access goes through the
-- Express API, so neither the `anon` nor the `authenticated`
-- Supabase roles need any access to these tables.
--
-- Run this ONCE in the Supabase SQL Editor
-- (Dashboard → SQL → New query → Run). Idempotent.
-- ============================================================

-- 1) Enable RLS on all three tables.
alter table public.properties enable row level security;
alter table public.enquiries enable row level security;
alter table public.admins enable row level security;

-- 2) Revoke ALL access from anon / authenticated roles so that
--    even a leaked anon key returns nothing and cannot write.
revoke all on public.properties from anon, authenticated;
revoke all on public.enquiries from anon, authenticated;
revoke all on public.admins from anon, authenticated;

-- 3) Keep full access for the service role (used by the backend).
grant all on public.properties to service_role;
grant all on public.enquiries to service_role;

-- 4) Explicit policies for the service role (belt-and-braces;
--    the service role bypasses RLS anyway).
create policy properties_service_role_all
  on public.properties for all to service_role
  using (true) with check (true);

create policy enquiries_service_role_all
  on public.enquiries for all to service_role
  using (true) with check (true);

create policy admins_service_role_all
  on public.admins for all to service_role
  using (true) with check (true);
