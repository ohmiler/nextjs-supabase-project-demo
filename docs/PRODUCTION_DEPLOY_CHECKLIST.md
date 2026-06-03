# Production Deploy Checklist

Use this before first deploy and for every production release.

---

## 1. Supabase (production project)

Create a **separate** Supabase project for production (do not reuse dev keys).

- [ ] Run `supabase/migrations/001_profiles.sql` on production database
- [ ] Run `supabase/migrations/003_profiles_grants.sql` if profiles queries fail with permission denied
- [ ] Confirm `profiles` has RLS enabled and 3 policies (`auth.uid() = id`)
- [ ] Signup trigger `on_auth_user_created` exists

### Authentication settings

- [ ] **Providers → Email**: enabled
- [ ] **Confirm email**: ON for production (recommended)
- [ ] **Custom SMTP** configured (Resend, SendGrid, etc.) — required if confirm email is ON
- [ ] **Allow new users to sign up**: ON (or OFF if invite-only)
- [ ] **URL Configuration**
  - [ ] Site URL: `https://your-production-domain.com`
  - [ ] Redirect URLs include:
    - `https://your-production-domain.com/auth/callback`
    - `https://your-production-domain.com/reset-password` (recommended fallback)
    - Or wildcard: `https://your-production-domain.com/**`
    - Do **not** rely on `?next=` query strings on callback URLs — they are often rejected

### Email templates (optional)

- [ ] Customize reset password / confirm signup templates in Authentication → Email Templates

---

## 2. Environment variables

### Local `.env.local` (development only)

```env
NEXT_PUBLIC_SUPABASE_URL=https://<dev-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<dev-anon-key>
```

### Hosting (e.g. Vercel → Production)

- [ ] `NEXT_PUBLIC_SUPABASE_URL` = production project URL
- [ ] `NEXT_PUBLIC_SUPABASE_ANON_KEY` = production **anon** key only
- [ ] **Never** set `SUPABASE_SERVICE_ROLE_KEY` as `NEXT_PUBLIC_*`
- [ ] Redeploy after changing env vars

---

## 3. Application smoke test (staging or preview URL)

Run [MANUAL_TEST_CHECKLIST.md](./MANUAL_TEST_CHECKLIST.md) against the **preview/production URL**, plus:

- [ ] **Forgot password**: request reset → receive email → set new password → login with new password
- [ ] **Register** with confirm email ON → “Check your email” → confirm → sign in
- [ ] **Logout** clears session; `/dashboard` redirects to `/login`

---

## 4. Deploy (Vercel example)

- [ ] Connect Git repository
- [ ] Set production branch (e.g. `main`)
- [ ] Add environment variables (§2)
- [ ] Deploy → note production URL
- [ ] Update Supabase redirect URLs with final production domain
- [ ] Re-run smoke test on production URL

---

## 5. Security final check

- [ ] No `service_role` key in client bundle or git
- [ ] `.env.local` not committed
- [ ] Middleware protects `/dashboard` and `/profile`
- [ ] Generic login error (no user enumeration)
- [ ] Forgot-password shows same message whether or not email exists
- [ ] RLS tested: User A cannot read User B profile (checklist §9)

---

## 6. Post-deploy monitoring

- [ ] Supabase → Logs → Auth errors reviewed after first 24h
- [ ] Rate limit / SMTP bounce issues documented
- [ ] Backup strategy noted (Supabase plan / PITR)

---

## Sign-off

| Field | Value |
|-------|--------|
| Production URL | |
| Supabase project ref | |
| Deploy date | |
| Tester | |
| All sections complete | [ ] |

**Notes:**

```
```
