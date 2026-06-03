# Manual Test Checklist — Login / Register System

Use this checklist before release or after auth/database changes.

**Prerequisites**

- [ ] `.env.local` has valid `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- [ ] `supabase/migrations/001_profiles.sql` applied (and `003_profiles_grants.sql` if you saw permission errors)
- [ ] Supabase **Confirm email** is **OFF** for dev testing (or SMTP configured)
- [ ] Redirect URLs include `http://localhost:3000/auth/callback`
- [ ] **Allow new users to sign up** is enabled
- [ ] App running: `npm run dev` → http://localhost:3000

**Test accounts**

| Label | Email (example) | Password |
|-------|-----------------|----------|
| User A | `user-a-test@yourmail.com` | `passwordA123` |
| User B | `user-b-test@yourmail.com` | `passwordB123` |

Use real inboxes you control, or plus-addressing (`you+a@gmail.com`, `you+b@gmail.com`). Do **not** use `@example.com`.

---

## 1. Register — valid data

| Step | Action | Expected result | Pass |
|------|--------|-----------------|------|
| 1.1 | Open `/register` | Register form: email, password, confirm password | [ ] |
| 1.2 | Enter valid email, password ≥ 8 chars, matching confirm | No client validation errors | [ ] |
| 1.3 | Submit **Create account** | Redirect to `/dashboard` (confirm email off) OR “Check your email” (confirm on) | [ ] |
| 1.4 | Supabase → **Authentication → Users** | New user listed | [ ] |
| 1.5 | Supabase → **Table Editor → profiles** | Row with `id` = user UUID; optional `full_name` | [ ] |

---

## 2. Register — weak password

| Step | Action | Expected result | Pass |
|------|--------|-----------------|------|
| 2.1 | `/register` — password `short`, confirm `short` | — | [ ] |
| 2.2 | Submit | Error: **Password must be at least 8 characters.** (no Supabase call / no account created) | [ ] |

---

## 3. Register — mismatched password

| Step | Action | Expected result | Pass |
|------|--------|-----------------|------|
| 3.1 | `/register` — password `password123`, confirm `password999` | — | [ ] |
| 3.2 | Submit | Error: **Passwords do not match.** | [ ] |

---

## 4. Login — valid credentials

| Step | Action | Expected result | Pass |
|------|--------|-----------------|------|
| 4.1 | Sign out if logged in | Lands on `/login` | [ ] |
| 4.2 | `/login` — valid email + password from §1 | — | [ ] |
| 4.3 | Submit **Sign in** | Redirect to `/dashboard`; nav shows Dashboard, Profile, Log out | [ ] |
| 4.4 | Open `/profile` | Profile loads; email shown | [ ] |

---

## 5. Login — invalid password

| Step | Action | Expected result | Pass |
|------|--------|-----------------|------|
| 5.1 | `/login` — correct email, wrong password | — | [ ] |
| 5.2 | Submit | Error: **Invalid email or password.** (generic; no stack trace in UI) | [ ] |
| 5.3 | Stay on `/login` | Not redirected to `/dashboard` | [ ] |

---

## 6. Access `/dashboard` without login

| Step | Action | Expected result | Pass |
|------|--------|-----------------|------|
| 6.1 | Sign out (or use incognito) | No session | [ ] |
| 6.2 | Navigate to `/dashboard` | Redirect to `/login` | [ ] |
| 6.3 | Dashboard content | Not visible while logged out | [ ] |

---

## 7. Access `/profile` without login

| Step | Action | Expected result | Pass |
|------|--------|-----------------|------|
| 7.1 | Logged out | — | [ ] |
| 7.2 | Navigate to `/profile` | Redirect to `/login` | [ ] |

---

## 8. Logout

| Step | Action | Expected result | Pass |
|------|--------|-----------------|------|
| 8.1 | Logged in → click **Log out** (nav or dashboard) | Button shows loading briefly | [ ] |
| 8.2 | After logout | Redirect to `/login` | [ ] |
| 8.3 | Visit `/dashboard` | Redirect to `/login` again | [ ] |
| 8.4 | Nav | Shows Sign in / Register (not Dashboard) | [ ] |

---

## 9. User A cannot access User B profile

| Step | Action | Expected result | Pass |
|------|--------|-----------------|------|
| 9.1 | Register/login as **User A** | — | [ ] |
| 9.2 | `/profile` → set full name **Alice** → Save | Success message | [ ] |
| 9.3 | Log out | — | [ ] |
| 9.4 | Register/login as **User B** | — | [ ] |
| 9.5 | `/profile` | Shows **Bob’s** data only — **not** “Alice” | [ ] |
| 9.6 | Supabase Table Editor (service role view) | Two `profiles` rows with different `id` values | [ ] |

**Optional (browser):** While logged in as B, DevTools cannot be used to fetch A’s row via the app UI; any API call uses B’s JWT only.

---

## 10. RLS policy validation

Run in **Supabase → SQL Editor** (project owner; not the anon client).

### 10.1 Policies exist

```sql
select policyname, cmd, roles, qual, with_check
from pg_policies
where schemaname = 'public' and tablename = 'profiles'
order by policyname;
```

| Check | Expected | Pass |
|-------|----------|------|
| Row count | 3 policies (select, insert, update) | [ ] |
| `qual` / `with_check` | Reference `auth.uid() = id` | [ ] |
| Roles | Include `authenticated` | [ ] |

### 10.2 RLS enabled

```sql
select relname, relrowsecurity
from pg_class
join pg_namespace on pg_namespace.oid = pg_class.relnamespace
where nspname = 'public' and relname = 'profiles';
```

| Check | Expected | Pass |
|-------|----------|------|
| `relrowsecurity` | `true` | [ ] |

### 10.3 Table grants (fixes “permission denied”)

```sql
select grantee, privilege_type
from information_schema.role_table_grants
where table_schema = 'public' and table_name = 'profiles'
order by grantee, privilege_type;
```

| Check | Expected | Pass |
|-------|----------|------|
| `authenticated` | At least `SELECT`, `INSERT`, `UPDATE` | [ ] |

### 10.4 Manual RLS behavior (optional)

If you use [Supabase SQL tests with JWT](https://supabase.com/docs/guides/database/postgres/row-level-security#testing-policies), verify:

- Authenticated as A: `select * from profiles` returns only A’s row.
- Authenticated as A: `update profiles set full_name = 'X' where id = '<B uuid>'` affects **0 rows** or is denied.

---

## 11. Forgot / reset password

| Step | Action | Expected result | Pass |
|------|--------|-----------------|------|
| 11.1 | `/login` → **Forgot password?** | Opens `/forgot-password` | [ ] |
| 11.2 | Enter registered email → **Send reset link** | “Check your email” (same message even if email unknown) | [ ] |
| 11.3 | Open link in email | Lands via `/auth/callback` → `/reset-password` | [ ] |
| 11.4 | Set new password (≥ 8, matching confirm) → **Update password** | Redirect to `/dashboard` | [ ] |
| 11.5 | Log out → login with **new** password | Success | [ ] |
| 11.6 | Login with **old** password | **Invalid email or password.** | [ ] |

Requires SMTP / email delivery configured in Supabase for production.

---

## Regression quick pass

After any auth change, run in order:

1. [ ] §4 Login valid  
2. [ ] §6–7 Protected routes when logged out  
3. [ ] §8 Logout  
4. [ ] §9 A/B isolation  
5. [ ] §10.1–10.3 RLS + grants  
6. [ ] §11 Forgot / reset password (staging/production)  

---

## Sign-off

| Field | Value |
|-------|--------|
| Tester | |
| Date | |
| Environment | local / staging / production |
| Supabase project ref | |
| All critical tests passed | [ ] Yes [ ] No |

**Notes / failures:**

```
(attach screenshots, error messages, or PR links)
```
