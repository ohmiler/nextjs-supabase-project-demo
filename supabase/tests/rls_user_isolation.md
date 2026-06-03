# RLS isolation test: User A cannot read User B's profile

Run after `001_profiles.sql` is applied and you have two test accounts (A and B).

## Manual test (recommended)

1. Register **user-a@test.com** and **user-b@test.com** in the app.
2. Sign in as **user A** → open **Profile** → note `full_name` (or set a unique value).
3. Sign out → sign in as **user B** → Profile must show only B's data, never A's name.
4. In Supabase **Table Editor → profiles** (service role view), note both rows' `id` values.

### Browser DevTools (optional)

While signed in as B, you cannot call the API with A's `id` successfully under RLS. Any app request uses B's JWT only.

## SQL policy sanity check (Dashboard)

In **SQL Editor**, as project owner:

```sql
select tablename, policyname, cmd, qual, with_check
from pg_policies
where schemaname = 'public' and tablename = 'profiles';
```

Expect three policies, each referencing `auth.uid() = id`.

## Expected results

| Action | As User A | As User B |
|--------|-----------|-----------|
| `SELECT` own row | Allowed | Allowed |
| `SELECT` other row | Denied (0 rows) | Denied (0 rows) |
| `UPDATE` other row | Denied | Denied |

If A sees B's `full_name` in the app, RLS is off, policies are missing, or the wrong migration was applied.
