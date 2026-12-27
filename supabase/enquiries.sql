-- ============================================================
-- Rental Era Ctown — Enquiries table
-- Run this in the Supabase SQL Editor (Dashboard → SQL → New query)
-- if the `enquiries` table is not already created.
-- ============================================================

create table if not exists public.enquiries (
  id uuid primary key default gen_random_uuid(),
  room_type text not null,
  budget text not null,
  iam text[] not null default '{}',
  move_in text not null,
  requirements text not null default '',
  status text not null default 'New',
  created_at timestamptz not null default now()
);

-- Row Level Security: the backend uses the service-role key, so RLS
-- can be left strict (no public anon role access). Keep it enabled.
alter table public.enquiries enable row level security;

-- Optional: a convenient index for ordering/filtering by creation time.
create index if not exists enquiries_created_at_idx on public.enquiries (created_at desc);
