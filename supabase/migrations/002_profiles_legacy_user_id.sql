-- Optional: run ONLY if you already applied an older migration that used user_id + email.
-- Migrates to the id-based schema without dropping auth users.

alter table public.profiles rename column user_id to id;

alter table public.profiles drop column if exists email;

alter table public.profiles add column if not exists avatar_url text;

-- Recreate policies if they still reference user_id (adjust names if policies exist)
drop policy if exists "Users can view own profile" on public.profiles;
drop policy if exists "Users can insert own profile" on public.profiles;
drop policy if exists "Users can update own profile" on public.profiles;
drop policy if exists "Users can select own profile" on public.profiles;

alter table public.profiles enable row level security;

create policy "Users can select own profile"
  on public.profiles for select to authenticated
  using (auth.uid() = id);

create policy "Users can insert own profile"
  on public.profiles for insert to authenticated
  with check (auth.uid() = id);

create policy "Users can update own profile"
  on public.profiles for update to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);
