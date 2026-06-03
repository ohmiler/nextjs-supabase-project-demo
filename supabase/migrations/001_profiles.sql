-- =============================================================================
-- profiles table (secure defaults)
-- Run in Supabase SQL Editor on a new project, or after backing up existing data.
-- =============================================================================

-- Reset only if re-applying during development (remove these 3 lines in production
-- if the table already has data you need to keep).
drop trigger if exists on_auth_user_created on auth.users;
drop function if exists public.handle_new_user();
drop table if exists public.profiles;

-- -----------------------------------------------------------------------------
-- Table
-- -----------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text,
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.profiles is 'One row per auth user; id matches auth.users.id';

-- Table privileges (required for PostgREST / Supabase client; separate from RLS)
grant usage on schema public to anon, authenticated;

grant select, insert, update on table public.profiles to authenticated;

-- -----------------------------------------------------------------------------
-- Row Level Security
-- -----------------------------------------------------------------------------
-- RLS enforces access in the database. Even with the anon key, clients only see
-- rows allowed by policies below (JWT auth.uid() must match profiles.id).
alter table public.profiles enable row level security;

-- SELECT policy
-- Purpose: A user may read only their own profile row.
-- using (auth.uid() = id): the row is visible only when its primary key equals
-- the UUID from the signed-in user's JWT. Other users' rows are invisible.
create policy "Users can select own profile"
  on public.profiles
  for select
  to authenticated
  using (auth.uid() = id);

-- INSERT policy
-- Purpose: A user may create a profile only for themselves (not for another id).
-- with check (auth.uid() = id): new row's id must equal the inserter's auth.uid().
-- Prevents inserting a row with someone else's user id.
create policy "Users can insert own profile"
  on public.profiles
  for insert
  to authenticated
  with check (auth.uid() = id);

-- UPDATE policy
-- Purpose: A user may change only their own profile.
-- using: which existing rows can be targeted (own row only).
-- with check: after update, row must still belong to the same user (blocks
-- changing id to another user's UUID).
create policy "Users can update own profile"
  on public.profiles
  for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- No DELETE policy: deletes are denied by default under RLS.

-- -----------------------------------------------------------------------------
-- Auto-create profile on signup
-- -----------------------------------------------------------------------------
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name)
  values (
    new.id,
    new.raw_user_meta_data ->> 'full_name'
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();
