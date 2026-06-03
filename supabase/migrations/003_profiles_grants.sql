-- Fix: "permission denied for table profiles"
-- Run this in Supabase SQL Editor if profiles RLS exists but the app cannot read the table.

grant usage on schema public to anon, authenticated;

grant select, insert, update on table public.profiles to authenticated;

-- Ensure RLS stays enabled (safe to run if already on)
alter table public.profiles enable row level security;
